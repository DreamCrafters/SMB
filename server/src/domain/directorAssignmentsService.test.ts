import type { BoardAssignment, BoardAssignmentsRepository } from "../repositories/boardAssignmentsRepository.js";
import assert from "node:assert/strict";
import test from "node:test";
import type { AssignmentRegistryId, DirectorAssignment, DirectorAssignmentInput, PersonnelEmployee } from "../contracts/directorAssignments.js";
import type { DirectorAssignmentsRepository } from "../repositories/directorAssignmentsRepository.js";
import type { ServerUserProfile } from "./auth.js";
import { createDirectorAssignmentsService, type AssignmentInitiativeLinks } from "./directorAssignmentsService.js";
import { resolveInitiativeCapabilities, type CollegiumInitiative, type InitiativeContourId } from "../contracts/collegiumInitiatives.js";
import { createCollegiumInitiativesService } from "./collegiumInitiativesService.js";
import { createCollegiumMemoryRepository } from "./testing/collegiumMemoryRepository.js";

function fixture(registryId: AssignmentRegistryId = "director", initiativeLinks?: AssignmentInitiativeLinks, events: string[] = []) {
  let records = new Map<string, DirectorAssignment>();
  let completions: DirectorAssignment[] = [];
  let revisions: DirectorAssignment[] = [];
  let boardLocks = 0;
  const board = { id: "board-parent", summary: "Исходное поручение", details: "Полное содержание поручения", status: "in_progress", recurrence: "once", activeFrom: "2026-09-01", activeTo: "2026-09-01", currentOccurrenceDate: "2026-09-01", responsibleUserId: "sender", responsibleDisplayName: "Отправитель" } as BoardAssignment;
  let auditFails = false;
  const employee: PersonnelEmployee = { id: "account:worker", revision: 1, fullName: "Исполнитель", position: "Инженер", department: "", category: "ИТР", userId: "worker", active: true, canReceive: true };
  const repository = {
    registryId,
    list: async () => structuredClone([...records.values()]),
    listByBoardAssignment: async (id: string) => structuredClone([...records.values()].filter(record => record.sourceBoardAssignmentId === id)),
    listBoardAssignmentRevisions: async (id: string) => structuredClone(revisions.filter(record => record.sourceBoardAssignmentId === id)),
    read: async (id: string) => structuredClone(records.get(id)),
    listEmployees: async () => [structuredClone(employee)],
    listAssignableEmployees: async () => [structuredClone(employee)],
    readAssignableEmployee: async (id: string) => { events.push("lock-employee"); return id && employee.active && employee.userId ? structuredClone(employee) : undefined; },
    readEmployee: async (id: string) => id ? structuredClone(employee) : undefined,
    create: async (record: DirectorAssignment) => { events.push("create"); record.number = "1"; records.set(record.id, structuredClone(record)); return structuredClone(record); },
    update: async (record: DirectorAssignment, previous: DirectorAssignment) => { revisions.push(structuredClone(previous)); records.set(record.id, structuredClone(record)); return structuredClone(record); },
    addCompletion: async (record: DirectorAssignment) => { completions.push(structuredClone(record)); },
    listCompletions: async () => completions.map((assignment, index) => ({ id: String(index), assignment: structuredClone(assignment) })),
    readDocument: async (_id: string, documentId: string) => ({ id: documentId, fileName: "Документ.pdf", pdf: Buffer.from("%PDF-1.4") }),
  } as unknown as DirectorAssignmentsRepository;
  const service = createDirectorAssignmentsService({
    repository,
    initiativeLinks,
    boardAssignments: {
      readById: async (id: string) => id === board.id ? structuredClone(board) : undefined,
      readByIdForUpdate: async (id: string) => { boardLocks++; return id === board.id ? structuredClone(board) : undefined; },
    } as unknown as BoardAssignmentsRepository,
    now: () => new Date("2026-09-14T10:00:00Z"),
    transaction: { async run(operation) { const before = structuredClone(records); const oldCompletions = structuredClone(completions); const oldRevisions = structuredClone(revisions); try { return await operation(); } catch (error) { records = before; completions = oldCompletions; revisions = oldRevisions; throw error; } } },
    audit: { async record() { if (auditFails) throw new Error("audit unavailable"); }, async listReport() { throw new Error("unused"); } },
  });
  const profile = (userId: string, manager = false): ServerUserProfile => ({
    userId, displayName: userId, accountType: "business_owner", receivedAt: "2026-09-14T00:00:00Z",
    activeAccess: { accountId: userId, accountType: "business_owner", position: "worker", positionDisplayName: "Сотрудник", displayName: userId, scope: { kind: "organization" }, issuedAt: "2026-09-14T00:00:00Z",
      // A controller sends from the registry tab; an executor receives through «Поручения».
      navigationItems: [manager ? (registryId === "collegium" ? "business.collegium_assignments" : "business.director_assignments") : "business.assignments"],
      capabilities: registryId === "collegium"
        ? ["business.view_collegium_assignments", manager ? "business.manage_collegium_assignments" as const : "business.execute_collegium_assignments" as const]
        : ["business.view_director_assignments", manager ? "business.manage_director_assignments" as const : "business.execute_director_assignments" as const] },
  });
  const input: DirectorAssignmentInput = { assignedOn: "2026-09-01", kind: "Поручение", summary: "Представить отчёт", department: "", project: "", responsibleId: employee.id, coExecutorIds: [], recurrence: "monthly", activeFrom: "2026-09-01", activeTo: "2026-12-31", urgency: "", importance: "", note: "", progress: "", incomingNumber: "", sourceBoardAssignmentId: null,
    ...(registryId === "collegium" ? { meetingDate: "2026-09-10", protocolNumber: "7", decisionNumber: "2.1" } : {}) };
  return { service, employee, profile, input, board, boardLocks: () => boardLocks, markUnclear(id: string) { records.get(id)!.needsClarification = true; }, makeLegacy(id: string) { records.get(id)!.responsibleId = "person-legacy"; }, dropInitiativeLink(id: string) { delete records.get(id)!.sourceInitiativeId; }, unassign(id: string) { records.get(id)!.responsibleId = ""; }, failAudit() { auditFails = true; } };
}

async function submitAndAccept(service: ReturnType<typeof fixture>["service"], manager: ServerUserProfile, executor: ServerUserProfile, record: DirectorAssignment, comment = "Принято") {
  const review = await service.action(executor, record.id, { action: "submit_for_review", comment: "Готово", revision: record.revision });
  return service.action(manager, record.id, { action: "complete", comment, revision: review.revision });
}

test("executor submits a one-time assignment and the controller accepts it with an immutable history entry", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: { ...input, recurrence: "once", activeTo: input.activeFrom }, comment: "Создано" });
  const review = await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "  Выполнено  ", revision: 1 });
  assert.equal(review.status, "under_review");
  assert.equal(review.comments.at(-1)?.text, "Выполнено");
  const completed = await service.action(manager, record.id, { action: "complete", comment: "Принято", revision: review.revision });
  assert.equal(completed.status, "completed");
  assert.equal(completed.completedOn, "2026-09-14");
  assert.equal(completed.revision, 3);
  assert.deepEqual(completed.comments.at(-1), { id: completed.comments.at(-1)!.id, userId: "director", author: "director", text: "Принято", status: "completed", createdAt: "2026-09-14T10:00:00.000Z" });
  const snapshot = (await service.completions(manager))[0].assignment;
  assert.equal(snapshot.status, "completed");
  assert.equal(snapshot.completedOn, "2026-09-14");
  assert.deepEqual(snapshot.comments, completed.comments);
  assert.equal(snapshot.currentOccurrenceDate, "2026-09-01");
  assert.equal((await service.list(profile("worker"))).assignments.length, 0);
});

test("overview summary counts accepted periods for managers and is hidden from executors", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  await submitAndAccept(service, manager, profile("worker"), record);
  await service.save(manager, { assignment: { ...input, activeFrom: "2026-09-10", activeTo: "2026-09-10", recurrence: "once" }, comment: "Создано" });

  assert.deepEqual(await service.overviewSummary(manager, { monthStart: "2026-09-01", today: "2026-09-14" }), {
    total: 3,
    completed: 1,
    overdue: 1,
    month: { total: 2, completed: 1, overdue: 1 },
  });
  assert.equal(await service.overviewSummary(profile("worker"), { monthStart: "2026-09-01", today: "2026-09-14" }), undefined);
});

test("the registry view level reads the whole registry, history and PDF without control (задача 146)", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const executor = profile("worker");
  const viewer = profile("board-member");
  viewer.activeAccess.navigationItems = ["business.director_assignments"];
  viewer.activeAccess.capabilities = ["business.view_director_assignments", "business.view_director_assignment_registry"];
  const accepted = await service.save(manager, { assignment: input, comment: "Создано" });
  await submitAndAccept(service, manager, executor, accepted);
  const pending = await service.save(manager, { assignment: { ...input, recurrence: "once", activeFrom: "2026-09-10", activeTo: "2026-09-10" }, comment: "Создано" });
  const submitted = await service.action(executor, pending.id, { action: "submit_for_review", comment: "Готово", revision: pending.revision });

  const list = await service.list(viewer);
  assert.deepEqual(list.assignments.map(item => item.id).sort(), [accepted.id, pending.id].sort());
  assert.deepEqual(list.permissions, { canView: true, canViewRegistry: true, canManage: false, canExecute: false, canManagePersonnel: false });
  assert.deepEqual(list.ownAssignmentIds, []);
  assert.deepEqual(list.employees, []);
  assert.equal((await service.read(viewer, pending.id)).id, pending.id);
  const history = await service.completions(viewer);
  assert.equal(history.length, 1);
  assert.equal((await service.exportSelection(viewer, { mode: "register", source: "history", entries: [{ id: history[0].id, revision: history[0].assignment.revision }] })).assignments.length, 1);
  assert.notEqual(await service.overviewSummary(viewer, { monthStart: "2026-09-01", today: "2026-09-14" }), undefined);

  await assert.rejects(service.save(viewer, { assignment: input, comment: "Создано" }), /прав/u);
  await assert.rejects(service.save(viewer, { assignment: input, comment: "Правка", revision: submitted.revision }, pending.id), /прав/u);
  for (const action of ["complete", "return_for_revision"]) {
    await assert.rejects(service.action(viewer, pending.id, { action, comment: "Решение", revision: submitted.revision }), /недоступно для исполнения/u);
  }
  await assert.rejects(service.action(viewer, accepted.id, { action: "close", comment: "Закрыто", completedOn: "2026-09-14", revision: (await service.read(viewer, accepted.id)).revision }), /недоступно для исполнения/u);
  await assert.rejects(service.changeDocument(viewer, pending.id, { fileName: "a.pdf", pdf: Buffer.from("%PDF-1.4") }), /прав/u);
  // A document removed from the live card stays readable for the whole-registry view (history snapshots), not for the executor.
  assert.equal((await service.document(viewer, pending.id, "removed-document")).fileName, "Документ.pdf");
  await assert.rejects(service.document(executor, pending.id, "removed-document"), /Документ недоступен/u);
  assert.equal((await service.read(manager, pending.id)).status, "under_review");

  // The tab's view right alone (an executor's «Поручения» source) still shows only own assignments.
  const inboxOnly = profile("other");
  assert.deepEqual((await service.list(inboxOnly)).assignments, []);
  await assert.rejects(service.completions(inboxOnly), /прав/u);
  await assert.rejects(service.read(inboxOnly, pending.id), /недоступно/u);
});

test("the director registry view level does not open the collegium registry", async () => {
  const { service, profile, input } = fixture("collegium");
  await service.save(profile("chair", true), { assignment: input, comment: "Создано" });
  const viewer = profile("board-member");
  viewer.activeAccess.navigationItems = ["business.collegium_assignments"];
  viewer.activeAccess.capabilities = ["business.view_collegium_assignments", "business.view_director_assignment_registry"];
  const list = await service.list(viewer);
  assert.equal(list.permissions.canViewRegistry, false);
  assert.deepEqual(list.assignments, []);
  await assert.rejects(service.completions(viewer), /прав/u);
});

for (const actor of ["director", "assistant"]) {
  for (const resubmitted of [false, true]) {
    test(`${actor} accepts a ${resubmitted ? "resubmitted" : "submitted"} result and advances a recurring assignment once`, async () => {
      const { service, profile, input } = fixture();
      const manager = profile(actor, true);
      const worker = profile("worker");
      let record = await service.save(manager, { assignment: input, comment: "Создано" });
      record = await service.action(worker, record.id, { action: "submit_for_review", comment: "Проверить", revision: record.revision });
      if (resubmitted) {
        record = await service.action(manager, record.id, { action: "return_for_revision", comment: "Исправить", revision: record.revision });
        assert.equal(record.status, "revision_requested");
        record = await service.action(worker, record.id, { action: "submit_for_review", comment: "Исправлено", revision: record.revision });
      }
      const completed = await service.action(manager, record.id, { action: "complete", comment: "Готово", revision: record.revision });
      assert.equal(completed.status, "in_progress");
      assert.equal(completed.currentOccurrenceDate, "2026-10-01");
      assert.equal(completed.completedOn, "");
      assert.equal((await service.list(worker)).assignments.length, 1);
      // The next period opens for early reporting right away.
      assert.deepEqual((await service.list(worker)).executableAssignmentIds, [record.id]);
      const history = await service.completions(manager);
      assert.equal(history.length, 1);
      assert.equal(history[0].assignment.status, "completed");
      assert.equal(history[0].assignment.currentOccurrenceDate, "2026-09-01");
      assert.equal(history[0].assignment.comments.at(-1)?.userId, actor);
      await assert.rejects(service.action(manager, record.id, { action: "complete", comment: "Повтор", revision: record.revision }), /изменено/u);
      assert.equal((await service.completions(manager)).length, 1);
    });
  }
}

for (const status of ["in_progress", "revision_requested"] as const) {
  test(`controller cannot accept or return an assignment that is ${status} without a submitted result`, async () => {
    const { service, profile, input } = fixture();
    const manager = profile("director", true);
    let record = await service.save(manager, { assignment: input, comment: "Создано" });
    if (status === "revision_requested") {
      record = await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Проверить", revision: record.revision });
      record = await service.action(manager, record.id, { action: "return_for_revision", comment: "Исправить", revision: record.revision });
    }
    for (const action of ["complete", "return_for_revision"]) {
      await assert.rejects(service.action(manager, record.id, { action, comment: "Решение", revision: record.revision }), /на проверке/u);
    }
    assert.equal((await service.read(manager, record.id)).status, status);
    assert.equal((await service.completions(manager)).length, 0);
  });
}

for (const status of ["in_progress", "revision_requested"] as const) {
  test(`controller closes an assignment that is ${status} without a submitted result on the actual completion date`, async () => {
    const { service, profile, input } = fixture();
    const manager = profile("assistant", true);
    let record = await service.save(manager, { assignment: { ...input, recurrence: "once", activeFrom: "2026-09-30", activeTo: "2026-09-30" }, comment: "Создано" });
    if (status === "revision_requested") {
      record = await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Проверить", revision: record.revision });
      record = await service.action(manager, record.id, { action: "return_for_revision", comment: "Исправить", revision: record.revision });
    }
    const closed = await service.action(manager, record.id, { action: "close", comment: "  Выполнено, отчёт получен устно  ", completedOn: "2026-09-10", revision: record.revision });
    assert.equal(closed.status, "completed");
    assert.equal(closed.completedOn, "2026-09-10");
    assert.deepEqual(closed.comments.at(-1), { id: closed.comments.at(-1)!.id, userId: "assistant", author: "assistant", text: "Выполнено, отчёт получен устно", status: "completed", createdAt: "2026-09-14T10:00:00.000Z" });
    const history = await service.completions(manager);
    assert.equal(history.length, 1);
    assert.equal(history[0].assignment.completedOn, "2026-09-10");
    assert.equal(history[0].assignment.currentOccurrenceDate, "2026-09-30");
    assert.equal((await service.list(profile("worker"))).assignments.length, 0);
  });
}

test("closing without review advances a recurring assignment past the closed period", async () => {
  const { service, profile, input, markUnclear } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  // Imported records needing clarification cannot be executed, but the controller may close them.
  markUnclear(record.id);
  const closed = await service.action(manager, record.id, { action: "close", comment: "Сентябрь выполнен", completedOn: "2026-09-01", revision: record.revision });
  assert.equal(closed.status, "in_progress");
  assert.equal(closed.currentOccurrenceDate, "2026-10-01");
  assert.equal(closed.completedOn, "");
  const history = await service.completions(manager);
  assert.deepEqual(history.map(item => [item.assignment.currentOccurrenceDate, item.assignment.completedOn, item.assignment.needsClarification]), [["2026-09-01", "2026-09-01", false]]);
});

test("closing without review checks the date, comment, status, role and registry without partial writes", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: { ...input, assignedOn: "2026-09-05" }, comment: "Создано" });
  const close = { action: "close", comment: "Выполнено", completedOn: "2026-09-14", revision: record.revision };
  for (const completedOn of ["2026-09-15", "2026-09-04", "2026-02-30", "14.09.2026", "", null, undefined]) {
    await assert.rejects(service.action(manager, record.id, { ...close, completedOn }), /дату исполнения/u);
  }
  for (const comment of ["", "  ", null, "а".repeat(4001)]) await assert.rejects(service.action(manager, record.id, { ...close, comment }), /Комментарий/u);
  await assert.rejects(service.action(manager, record.id, { ...close, revision: 0 }), /изменено/u);
  await assert.rejects(service.action(profile("worker"), record.id, close), /руководитель/u);
  const review = await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: record.revision });
  // A submitted result is accepted or returned through the review decision.
  await assert.rejects(service.action(manager, record.id, { ...close, revision: review.revision }), /в работе или на доработке/u);
  assert.equal((await service.read(manager, record.id)).status, "under_review");
  assert.equal((await service.completions(manager)).length, 0);

  // Решение 11.12.2026: in the ГД registry a controller closes an assignment where they are the responsible too.
  const own = profile("worker", true);
  own.activeAccess.capabilities.push("business.execute_director_assignments");
  const ownRecord = await service.save(own, { assignment: input, comment: "Создано" });
  await service.action(own, ownRecord.id, { ...close, revision: ownRecord.revision });
  assert.ok((await service.completions(manager)).some(item => item.assignment.id === ownRecord.id));

  const collegium = fixture("collegium");
  const chair = collegium.profile("chair", true);
  const collegiumRecord = await collegium.service.save(chair, { assignment: collegium.input, comment: "Создано" });
  await assert.rejects(collegium.service.action(chair, collegiumRecord.id, { ...close, revision: collegiumRecord.revision }), /действие/u);
  assert.equal((await collegium.service.completions(chair)).length, 0);
});

test("closing without review rolls back when audit fails", async () => {
  const { service, profile, input, failAudit } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  failAudit();
  await assert.rejects(service.action(manager, record.id, { action: "close", comment: "Выполнено", completedOn: "2026-09-14", revision: record.revision }), /audit/u);
  assert.equal((await service.read(manager, record.id)).status, "in_progress");
  assert.equal((await service.completions(manager)).length, 0);
});

test("executor only reports: completing, returning and unknown actions are rejected", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  for (const action of ["complete", "return_for_revision"]) {
    await assert.rejects(service.action(profile("worker"), record.id, { action, comment: "Готово", revision: 1 }), /руководитель/u);
  }
  await assert.rejects(service.action(profile("worker"), record.id, { action: "archive", comment: "Готово", revision: 1 }), /действие/u);
  const review = await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 });
  await assert.rejects(service.action(profile("worker"), record.id, { action: "complete", comment: "Готово", revision: review.revision }), /недоступно/u);
  assert.equal((await service.completions(manager)).length, 0);
});

test("early submission and acceptance advance past the accepted occurrence without duplicating a period", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  const first = await submitAndAccept(service, manager, profile("worker"), record, "Сентябрь готов");
  assert.equal(first.currentOccurrenceDate, "2026-10-01");
  const early = await submitAndAccept(service, manager, profile("worker"), first, "Октябрь готов досрочно");
  assert.equal(early.currentOccurrenceDate, "2026-11-01");
  const history = await service.completions(manager);
  assert.deepEqual(history.map(item => item.assignment.currentOccurrenceDate), ["2026-09-01", "2026-10-01"]);
  assert.deepEqual(history.map(item => item.assignment.completedOn), ["2026-09-14", "2026-09-14"]);
  const edited = await service.save(manager, { assignment: { ...input, activeTo: "2027-01-01" }, comment: "Продлить период", revision: early.revision }, record.id);
  assert.equal(edited.currentOccurrenceDate, "2026-11-01");
  assert.deepEqual(await service.completions(manager), history);
});

test("a one-time assignment can be reported before its deadline but not before it is assigned", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const due = await service.save(manager, { assignment: { ...input, recurrence: "once", activeFrom: "2026-09-30", activeTo: "2026-09-30" }, comment: "Создано" });
  assert.deepEqual((await service.list(profile("worker"))).executableAssignmentIds, [due.id]);
  const review = await service.action(profile("worker"), due.id, { action: "submit_for_review", comment: "Сделано раньше срока", revision: 1 });
  const accepted = await service.action(manager, due.id, { action: "complete", comment: "Принято", revision: review.revision });
  assert.equal(accepted.status, "completed");
  assert.equal(accepted.completedOn, "2026-09-14");
  const future = await service.save(manager, { assignment: { ...input, assignedOn: "2026-09-20", recurrence: "once", activeFrom: "2026-09-30", activeTo: "2026-09-30" }, comment: "Создано" });
  await assert.rejects(service.action(profile("worker"), future.id, { action: "submit_for_review", comment: "Готово", revision: 1 }), /недоступно/u);
});

test("the responsible account must be able to receive assignments of this registry", async () => {
  const { service, profile, input, employee } = fixture();
  const manager = profile("director", true);
  employee.canReceive = false;
  await assert.rejects(service.save(manager, { assignment: input, comment: "Создано" }), /нет вкладки «Поручения» с реестром «Поручения генерального директора»/u);
  employee.canReceive = true;
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  employee.canReceive = false;
  // Editing other fields keeps an existing responsible; reassignment is checked again.
  const edited = await service.save(manager, { assignment: { ...input, note: "Уточнение" }, comment: "Поправка", revision: record.revision }, record.id);
  assert.equal(edited.note, "Уточнение");
});

test("a Collegium controller cannot accept or return an assignment where they are the responsible executor", async () => {
  const { service, profile, input } = fixture("collegium");
  const own = profile("worker", true);
  own.activeAccess.capabilities.push("business.execute_collegium_assignments");
  const record = await service.save(own, { assignment: input, comment: "Создано" });
  const review = await service.action(own, record.id, { action: "submit_for_review", comment: "Готово", revision: record.revision });
  for (const action of ["complete", "return_for_revision"]) {
    await assert.rejects(service.action(own, record.id, { action, comment: "Сам принял", revision: review.revision }), /другой руководитель/u);
  }
  const accepted = await service.action(profile("chair", true), record.id, { action: "complete", comment: "Принято", revision: review.revision });
  assert.ok(accepted.revision > review.revision);
});

test("a ГД controller decides on an assignment where they are the responsible executor (decision of 11.12.2026)", async () => {
  const { service, profile, input } = fixture();
  const own = profile("worker", true);
  own.activeAccess.capabilities.push("business.execute_director_assignments");
  const record = await service.save(own, { assignment: input, comment: "Создано" });
  const review = await service.action(own, record.id, { action: "submit_for_review", comment: "Готово", revision: record.revision });
  const accepted = await service.action(own, record.id, { action: "complete", comment: "Принято самим", revision: review.revision });
  assert.equal(accepted.currentOccurrenceDate, "2026-10-01");
  // The executor role alone still only reports: deciding needs the registry's manage right.
  const executor = profile("worker");
  executor.activeAccess.capabilities.push("business.execute_director_assignments");
  const resubmitted = await service.action(own, record.id, { action: "submit_for_review", comment: "Снова готово", revision: accepted.revision });
  await assert.rejects(service.action(executor, record.id, { action: "complete", comment: "Сам принял", revision: resubmitted.revision }), /руководитель|недоступно/u);
});

test("review actions enforce visibility, active account links, comments and revision without partial writes", async () => {
  const { service, profile, input, employee } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: { ...input, recurrence: "once", activeTo: input.activeFrom }, comment: "Создано" });
  const action = { action: "submit_for_review", comment: "Готово", revision: 1 };
  await assert.rejects(service.action(profile("other"), record.id, action), /недоступно/u);
  const noAccess = profile("director", true);
  noAccess.activeAccess.capabilities = [];
  await assert.rejects(service.action(noAccess, record.id, action), /прав/u);
  for (const comment of ["", "  ", null, 42, "а".repeat(4001)]) await assert.rejects(service.action(profile("worker"), record.id, { ...action, comment }), /Комментарий/u);
  await assert.rejects(service.action(profile("worker"), record.id, { ...action, revision: 0 }), /изменено/u);
  employee.active = false;
  await assert.rejects(service.action(profile("worker"), record.id, action), /недоступно/u);
  employee.active = true;
  assert.equal((await service.read(manager, record.id)).revision, 1);
  const review = await service.action(profile("worker"), record.id, action);
  for (const comment of ["", "  "]) await assert.rejects(service.action(manager, record.id, { action: "complete", comment, revision: review.revision }), /Комментарий/u);
  assert.equal((await service.completions(manager)).length, 0);
  const completed = await service.action(manager, record.id, { action: "complete", comment: "Принято", revision: review.revision });
  await assert.rejects(service.action(manager, record.id, { action: "complete", comment: "Повтор", revision: completed.revision }), /уже завершено/u);
  assert.equal((await service.completions(manager)).length, 1);
});

test("executor cannot submit an assignment dated in the future or one already submitted for review", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const future = await service.save(manager, { assignment: { ...input, assignedOn: "2026-10-01", activeFrom: "2026-10-01" }, comment: "Создано" });
  await assert.rejects(service.action(profile("worker"), future.id, { action: "submit_for_review", comment: "Готово", revision: 1 }), /недоступно/u);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Проверить", revision: 1 });
  await assert.rejects(service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Ещё раз", revision: 2 }), /недоступно/u);
  assert.equal((await service.completions(manager)).length, 0);
});

test("submission rolls back when audit fails", async () => {
  const { service, profile, input, failAudit } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  failAudit();
  await assert.rejects(service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 }), /audit/u);
  assert.equal((await service.read(manager, record.id)).revision, 1);
  assert.equal((await service.read(manager, record.id)).status, "in_progress");
});

test("own assignment remains visible after submission; another employee cannot read or mutate it", async () => {
  const { service, profile, input } = fixture();
  const record = await service.save(profile("director", true), { assignment: input, comment: "Создано" });
  assert.equal((await service.list(profile("worker"))).assignments.length, 1);
  assert.equal((await service.list(profile("other"))).assignments.length, 0);
  await assert.rejects(service.read(profile("other"), record.id), /недоступно/u);
  await assert.rejects(service.action(profile("other"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 }), /недоступно/u);
  await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 });
  assert.equal((await service.list(profile("worker"))).assignments.length, 1);
  assert.equal((await service.read(profile("worker"), record.id)).status, "under_review");
  assert.deepEqual((await service.list(profile("worker"))).executableAssignmentIds, []);
});

test("assignment directly addressed to an account survives linking that account to personnel", async () => {
  const { service, profile, input, employee } = fixture();
  employee.id = "account:worker";
  const record = await service.save(profile("sender", true), { assignment: { ...input, responsibleId: employee.id }, comment: "Создано" });
  employee.id = "new-personnel-entry";
  assert.equal((await service.list(profile("worker"))).assignments[0]?.id, record.id);
  assert.equal((await service.list(profile("other"))).assignments.length, 0);
  await service.action(profile("worker"), record.id, { action: "submit_for_review", revision: record.revision, comment: "Готово" });
});

test("the responsible account cannot also be a co-executor", async () => {
  const { service, profile, input } = fixture();
  await assert.rejects(service.save(profile("sender", true), { assignment: { ...input, coExecutorIds: ["account:worker"] }, comment: "Создано" }), /уже участвует/u);
});

test("accepted period is immutable and editing the next period does not rewind the schedule", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 });
  const accepted = await service.action(manager, record.id, { action: "complete", comment: "Принято", revision: 2 });
  assert.equal(accepted.currentOccurrenceDate, "2026-10-01");
  const updated = await service.save(manager, { assignment: { ...input, note: "Уточнение" }, comment: "Поправка", revision: 3 }, record.id);
  assert.equal(updated.currentOccurrenceDate, "2026-10-01");
  const history = await service.completions(manager);
  assert.equal(history.length, 1);
  assert.equal(history[0].assignment.note, "");
  assert.equal(history[0].assignment.currentOccurrenceDate, "2026-09-01");
  assert.equal((await service.list(profile("worker"))).assignments.length, 1);
  assert.deepEqual((await service.list(profile("worker"))).executableAssignmentIds, [record.id]);
  await assert.rejects(service.action(manager, record.id, { action: "complete", comment: "Повтор", revision: 2 }), /изменено/u);
});

test("personnel relinking immediately revokes the former executor's access", async () => {
  const { service, profile, input, employee, makeLegacy } = fixture();
  const record = await service.save(profile("director", true), { assignment: input, comment: "Создано" });
  makeLegacy(record.id);
  employee.userId = "replacement";
  await assert.rejects(service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 }), /недоступно/u);
  assert.equal((await service.list(profile("replacement"))).assignments.length, 1);
});

test("audit failure rolls back the assignment and completion changes", async () => {
  const { service, profile, input, failAudit } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 });
  failAudit();
  await assert.rejects(service.action(manager, record.id, { action: "complete", comment: "Принято", revision: 2 }), /audit/u);
  assert.equal((await service.read(manager, record.id)).status, "under_review");
  assert.equal((await service.completions(manager)).length, 0);
});

test("multiple delegations retain independent execution histories under one board assignment", async () => {
  const { service, profile, input, board, boardLocks } = fixture();
  const sender = profile("sender", true);
  sender.activeAccess.capabilities.push("business.view_board_assignments", "business.execute_board_assignments");
  const childInput = { ...input, recurrence: "once", activeTo: input.activeFrom, sourceBoardAssignmentId: board.id };
  const first = await service.save(sender, { assignment: { ...childInput, summary: "Отредактированное содержание" }, comment: "Назначено первое" });
  const second = await service.save(sender, { assignment: childInput, comment: "Назначено второе" });
  assert.notEqual(first.id, second.id);
  assert.equal(boardLocks(), 2);
  await service.action(profile("worker"), first.id, { action: "submit_for_review", revision: 1, comment: "Готово" });
  await service.action(sender, first.id, { action: "return_for_revision", revision: 2, comment: "Дополнить" });
  await service.action(profile("worker"), first.id, { action: "submit_for_review", revision: 3, comment: "Исправлено" });
  await service.action(sender, first.id, { action: "complete", revision: 4, comment: "Принято" });
  const observer = profile("board-viewer");
  observer.activeAccess.capabilities = ["business.view_board_assignments"];
  const history = await service.delegations(observer, board.id);
  assert.equal(history.canAssign, false);
  assert.deepEqual(history.employees, []);
  assert.equal(history.assignments.length, 2);
  assert.deepEqual(history.assignments.find(row => row.id === first.id)?.comments.map(comment => comment.status), ["in_progress", "under_review", "revision_requested", "under_review", "completed"]);
  assert.equal(history.assignments.find(row => row.id === second.id)?.status, "in_progress");
  assert.equal(board.status, "in_progress");
  assert.equal(board.details, "Полное содержание поручения");
});

test("delegation history respects source visibility and the original link cannot be changed", async () => {
  const { service, profile, input, board } = fixture();
  const sender = profile("sender", true);
  sender.activeAccess.capabilities.push("business.view_board_assignments", "business.execute_board_assignments");
  const assignment = { ...input, sourceBoardAssignmentId: board.id };
  const child = await service.save(sender, { assignment, comment: "Назначено" });
  await assert.rejects(service.delegations(profile("worker"), board.id), /прав/u);
  await assert.rejects(service.delegations(sender, "unknown"), /недоступно/u);
  // Задача 139: an executor who is not the responsible does not reach the source.
  const otherExecutor = profile("other-executor", true);
  otherExecutor.activeAccess.capabilities.push("business.view_board_assignments", "business.execute_board_assignments");
  await assert.rejects(service.delegations(otherExecutor, board.id), /недоступно/u);
  await assert.rejects(service.save(sender, { assignment: { ...assignment, sourceBoardAssignmentId: null }, revision: 1, comment: "Удалить связь" }, child.id), /Нельзя изменить/u);
  board.status = "under_review";
  await assert.rejects(service.delegations(sender, board.id), /недоступно/u);
  await assert.rejects(service.save(sender, { assignment, comment: "Ещё одно" }), /недоступно/u);
  // An existing child's work remains independent after the parent leaves the executor's queue.
  await service.save(sender, { assignment: { ...assignment, note: "Уточнение" }, revision: 1, comment: "Уточнено" }, child.id);
  board.status = "completed";
  sender.activeAccess.capabilities = sender.activeAccess.capabilities.filter(capability => capability !== "business.execute_board_assignments");
  assert.equal((await service.delegations(sender, board.id)).canAssign, false);
  await assert.rejects(service.save(sender, { assignment, comment: "Новое" }), /Завершённое/u);
});

test("delegation history preserves the responsible name at the time of assignment", async () => {
  const { service, profile, input, board, employee } = fixture();
  const sender = profile("sender", true);
  sender.activeAccess.capabilities.push("business.view_board_assignments");
  const assignment = { ...input, sourceBoardAssignmentId: board.id };
  const child = await service.save(sender, { assignment, comment: "Назначено" });
  employee.fullName = "Новое имя сотрудника";
  await service.save(sender, { assignment, revision: 1, comment: "Уточнены сведения" }, child.id);
  const history = await service.delegations(sender, board.id);
  assert.deepEqual(history.assignments[0].comments.map(comment => comment.responsibleDisplayName), ["Исполнитель", "Новое имя сотрудника"]);
});

 test("new assignments reject personnel IDs for responsible and coexecutors", async () => {
  const { service, profile, input } = fixture();
  const sender = profile("sender", true);
  await assert.rejects(service.save(sender, { assignment: { ...input, responsibleId: "person-imported" }, comment: "Назначено" }), /учётную запись/u);
  await assert.rejects(service.save(sender, { assignment: { ...input, coExecutorIds: ["person-imported"] }, comment: "Назначено" }), /учётную запись/u);
 });

test("PDF selection preserves requested rows and rejects stale or inaccessible assignments", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const first = await service.save(manager, { assignment: input, comment: "Создано" });
  const second = await service.save(manager, { assignment: { ...input, summary: "Второе поручение" }, comment: "Создано" });
  const request = { mode: "register", source: "current", entries: [{ id: second.id, revision: 1 }] };
  assert.deepEqual((await service.exportSelection(manager, request)).assignments.map(row => row.summary), ["Второе поручение"]);
  await assert.rejects(service.exportSelection(profile("other"), request), /недоступно/u);
  await assert.rejects(service.exportSelection(manager, { ...request, entries: [{ id: first.id, revision: 2 }] }), /Обновите/u);
  await assert.rejects(service.exportSelection(manager, { ...request, entries: [] }), /выбор/u);
  await assert.rejects(service.exportSelection(manager, { ...request, summary: "Подмена" }), /поля/u);
});

test("PDF history uses completion IDs and immutable data after the next occurrence changes", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  const review = await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 });
  await service.action(manager, record.id, { action: "complete", comment: "Принято", revision: review.revision });
  const [snapshot] = await service.completions(manager);
  const current = await service.read(manager, record.id);
  await service.save(manager, { assignment: { ...input, summary: "Изменённое поручение" }, revision: current.revision, comment: "Изменено" }, record.id);
  const request = { mode: "assignment", source: "history", entries: [{ id: snapshot.id, revision: snapshot.assignment.revision }] };
  const printed = await service.exportSelection(manager, request);
  assert.equal(printed.assignments[0].summary, "Представить отчёт");
  assert.equal(printed.assignments[0].status, "completed");
  await assert.rejects(service.exportSelection(profile("worker"), request), /прав/u);
  await assert.rejects(service.exportSelection(manager, { ...request, entries: [{ id: record.id, revision: 1 }] }), /недоступно/u);
  await assert.rejects(service.exportSelection(manager, { ...request, entries: [...request.entries, ...request.entries] }), /выбор/u);
});

for (const recurring of [false, true]) {
  test(`acceptance clears clarification in the accepted snapshot (recurring: ${recurring})`, async () => {
    const { service, profile, input, markUnclear } = fixture();
    const manager = profile("director", true);
    const record = await service.save(manager, { assignment: recurring ? input : { ...input, recurrence: "once", activeTo: input.activeFrom }, comment: "Создано" });
    const review = await service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 });
    markUnclear(record.id);
    const result = await service.action(manager, record.id, { action: "complete", comment: "Выполнено", revision: review.revision });
    assert.equal((await service.completions(manager))[0].assignment.needsClarification, false);
    assert.equal(result.needsClarification, recurring);
    assert.equal(result.status, recurring ? "in_progress" : "completed");
  });
}

test("combined mode executes own assignments without allowing execution for others", async () => {
  const { service, profile, input } = fixture();
  const manager = profile("worker", true);
  manager.activeAccess.capabilities.push("business.execute_director_assignments");
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  const list = await service.list(manager);
  assert.equal(list.permissions.canManage, true);
  assert.equal(list.permissions.canExecute, true);
  assert.deepEqual(list.executableAssignmentIds, [record.id]);
  assert.deepEqual(list.ownAssignmentIds, [record.id]);
  const outsider = profile("other", true);
  outsider.activeAccess.capabilities.push("business.execute_director_assignments");
  assert.deepEqual((await service.list(outsider)).executableAssignmentIds, []);
  assert.deepEqual((await service.list(outsider)).ownAssignmentIds, []);
  await assert.rejects(service.action(outsider, record.id, { action: "record_progress", comment: "Результат", revision: 1 }));
  await assert.rejects(service.action(profile("worker", true), record.id, { action: "record_progress", comment: "Результат", revision: 1 }));
  await service.action(manager, record.id, { action: "record_progress", comment: "Результат", revision: 1 });
  const submitted = await service.action(manager, record.id, { action: "submit_for_review", comment: "Готово", revision: 2 });
  assert.equal(submitted.status, "under_review");
});

test("responsible account sees an assignment dated in the future without receiving execution rights yet", async () => {
  const { service, profile, input } = fixture();
  const assignment = { ...input, assignedOn: "2026-09-20", recurrence: "once", activeFrom: "2026-09-25", activeTo: "2026-09-25" } as DirectorAssignmentInput;
  const record = await service.save(profile("director", true), { assignment, comment: "Назначено" });
  const list = await service.list(profile("worker"));
  assert.deepEqual(list.assignments.map(item => item.id), [record.id]);
  assert.deepEqual(list.ownAssignmentIds, [record.id]);
  assert.deepEqual(list.executableAssignmentIds, []);
  assert.equal((await service.read(profile("worker"), record.id)).id, record.id);
  assert.deepEqual((await service.list(profile("other"))).assignments, []);
  await assert.rejects(service.read(profile("other"), record.id), /недоступно/u);
  await assert.rejects(service.action(profile("worker"), record.id, { action: "record_progress", comment: "Готово", revision: 1 }));
});

test("clarification does not hide an explicitly assigned task or allow execution", async () => {
  const { service, profile, input, markUnclear, employee } = fixture();
  const record = await service.save(profile("director", true), { assignment: input, comment: "Назначено" });
  markUnclear(record.id);
  const list = await service.list(profile("worker"));
  assert.equal(list.assignments[0].needsClarification, true);
  assert.deepEqual(list.executableAssignmentIds, []);
  await assert.rejects(service.action(profile("worker"), record.id, { action: "submit_for_review", comment: "Готово", revision: 1 }));
  employee.active = false;
  assert.deepEqual((await service.list(profile("worker"))).assignments, []);
  await assert.rejects(service.read(profile("worker"), record.id), /недоступно/u);
});

test("responsible account badges use live links rather than the saved name or user ID", async () => {
  const { service, profile, input, employee, makeLegacy, unassign } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  const badge = async () => (await service.list(manager)).responsibleAccountLinks[record.id];
  assert.equal(await badge(), "linked");
  employee.active = false;
  assert.equal(await badge(), "unavailable");
  employee.active = true;
  makeLegacy(record.id);
  assert.equal(await badge(), "linked");
  employee.userId = null;
  assert.equal(await badge(), "unlinked");
  assert.deepEqual((await service.list(profile("worker"))).assignments, []);
  unassign(record.id);
  assert.equal(await badge(), "unlinked");
});

test("an unlinked named responsible gains visibility only after an explicit account assignment", async () => {
  const { service, profile, input, unassign, markUnclear } = fixture();
  const manager = profile("director", true);
  const record = await service.save(manager, { assignment: input, comment: "Создано" });
  unassign(record.id);
  markUnclear(record.id);
  assert.deepEqual((await service.list(profile("worker"))).assignments, []);
  assert.equal((await service.list(manager)).responsibleAccountLinks[record.id], "unlinked");
  await service.save(manager, { assignment: input, revision: 1, comment: "Выбран аккаунт ответственного" }, record.id);
  const received = await service.list(profile("worker"));
  assert.deepEqual(received.assignments.map(item => item.id), [record.id]);
  assert.equal(received.responsibleAccountLinks[record.id], "linked");
  assert.equal(received.assignments[0].needsClarification, false);
});

test("previewed permissions do not turn another account's tasks into the administrator's own tasks", async () => {
  const { applyAccountPreviewAccess } = await import("./accountPreview.js");
  const { service, profile, input } = fixture();
  const record = await service.save(profile("director", true), { assignment: input, comment: "Назначено" });
  const preview = applyAccountPreviewAccess(profile("admin"), {
    position: "worker", positionDisplayName: "Исполнитель",
    navigationItems: ["business.director_assignments"],
    capabilities: ["business.view_director_assignments", "business.manage_director_assignments", "business.execute_director_assignments"],
  });
  const result = await service.list(preview);
  assert.deepEqual(result.assignments.map(item => item.id), [record.id]);
  assert.deepEqual(result.ownAssignmentIds, []);
  assert.deepEqual(result.executableAssignmentIds, []);
});

test("collegium registry runs the same review cycle with its own capabilities and protocol fields", async () => {
  const { service, profile, input } = fixture("collegium");
  const chair = profile("chair", true);
  const record = await service.save(chair, { assignment: input, comment: "Создано" });
  assert.deepEqual([record.meetingDate, record.protocolNumber, record.decisionNumber], ["2026-09-10", "7", "2.1"]);
  assert.equal((await service.list(profile("worker"))).assignments.length, 1);
  const accepted = await submitAndAccept(service, chair, profile("worker"), record);
  assert.equal(accepted.currentOccurrenceDate, "2026-10-01");
  assert.equal((await service.completions(chair))[0].assignment.protocolNumber, "7");
  await assert.rejects(service.save(chair, { assignment: { ...input, meetingDate: "10.09.2026" }, comment: "Создано" }), /заседания/u);
});

test("registries do not share permissions or board links", async () => {
  const collegium = fixture("collegium");
  const director = fixture("director");
  // A director-assignment controller has no rights in the collegium registry, and vice versa.
  await assert.rejects(collegium.service.list(director.profile("director", true)), /прав/u);
  await assert.rejects(director.service.list(collegium.profile("chair", true)), /прав/u);
  const chair = collegium.profile("chair", true);
  chair.activeAccess.capabilities.push("business.view_board_assignments");
  await assert.rejects(collegium.service.save(chair, { assignment: { ...collegium.input, sourceBoardAssignmentId: collegium.board.id }, comment: "Создано" }), /Совета директоров/u);
  await assert.rejects(collegium.service.delegations(chair, collegium.board.id), /недоступно/u);
  const { meetingDate: _meetingDate, protocolNumber: _protocolNumber, decisionNumber: _decisionNumber, ...collegiumFields } = collegium.input;
  await assert.rejects(director.service.save(director.profile("director", true), { assignment: { ...director.input, protocolNumber: "7" }, comment: "Создано" }), /Неизвестные поля/u);
  await assert.rejects(collegium.service.save(chair, { assignment: collegiumFields, comment: "Создано" }), /заполнение/u);
});

test("collegium assignments link an initiative once, after locking it before the accounts", async () => {
  const events: string[] = [];
  const links: AssignmentInitiativeLinks = {
    async lockForAssignment(_profile, initiativeId) {
      events.push(`lock-initiative:${initiativeId}`);
      if (initiativeId === "draft-initiative") throw new Error("Инициатива не одобрена");
    },
    async recordAssignmentCreated(_profile, initiativeId, assignment) {
      events.push(`created:${initiativeId}:${assignment.number}`);
    },
  };
  const { service, profile, input, dropInitiativeLink } = fixture("collegium", links, events);
  const chair = profile("chair", true);

  const linked = await service.save(chair, { assignment: { ...input, sourceInitiativeId: "initiative-1" }, comment: "По инициативе" });
  assert.equal(linked.sourceInitiativeId, "initiative-1");
  assert.deepEqual(events, ["lock-initiative:initiative-1", "lock-employee", "create", "created:initiative-1:1"]);

  await assert.rejects(
    service.save(chair, { assignment: { ...input, sourceInitiativeId: "draft-initiative" }, comment: "x" }),
    /не одобрена/u,
  );
  // The link is immutable in both directions.
  await assert.rejects(
    service.save(chair, { assignment: { ...input, sourceInitiativeId: "initiative-2" }, comment: "x", revision: linked.revision }, linked.id),
    /инициативу/u,
  );
  await assert.rejects(
    service.save(chair, { assignment: { ...input, sourceInitiativeId: null }, comment: "x", revision: linked.revision }, linked.id),
    /инициативу/u,
  );

  // Older assignments stored without the field stay editable without a link.
  events.length = 0;
  const plain = await service.save(chair, { assignment: input, comment: "Без инициативы" });
  assert.equal(plain.sourceInitiativeId, null);
  dropInitiativeLink(plain.id);
  const edited = await service.save(chair, { assignment: { ...input, summary: "Уточнено" }, comment: "Правка", revision: plain.revision }, plain.id);
  assert.equal(edited.summary, "Уточнено");
  assert.equal(events.some((event) => event.startsWith("lock-initiative")), false);
});

test("both registries accept an initiative link only through their own contour port (задача 153)", async () => {
  // Without the port of the registry's contour the link is refused, in either registry.
  for (const registry of ["director", "collegium"] as const) {
    const bare = fixture(registry);
    await assert.rejects(
      bare.service.save(bare.profile(registry === "director" ? "director" : "chair", true), { assignment: { ...bare.input, sourceInitiativeId: "initiative-1" }, comment: "x" }),
      /недоступна/u,
    );
  }
});

test("director assignments link an initiative of the managers contour once, without protocol fields (задача 153)", async () => {
  const events: string[] = [];
  const links: AssignmentInitiativeLinks = {
    async lockForAssignment(_profile, initiativeId) { events.push(`lock-initiative:${initiativeId}`); },
    async recordAssignmentCreated(_profile, initiativeId, assignment) { events.push(`created:${initiativeId}:${assignment.number}`); },
  };
  const { service, profile, input } = fixture("director", links, events);
  const manager = profile("director", true);
  const linked = await service.save(manager, { assignment: { ...input, sourceInitiativeId: "initiative-1" }, comment: "По инициативе Управленцев" });
  assert.equal(linked.sourceInitiativeId, "initiative-1");
  assert.equal(linked.protocolNumber, undefined);
  assert.deepEqual(events, ["lock-initiative:initiative-1", "lock-employee", "create", "created:initiative-1:1"]);
  // The link is immutable, and the protocol fields stay unknown in the director registry.
  await assert.rejects(
    service.save(manager, { assignment: { ...input, sourceInitiativeId: "initiative-2" }, comment: "x", revision: linked.revision }, linked.id),
    /инициативу/u,
  );
  await assert.rejects(service.save(manager, { assignment: { ...input, protocolNumber: "7" }, comment: "x" }), /Неизвестные поля/u);
  // The link of the board assignment stays independent of the initiative link.
  assert.equal(linked.sourceBoardAssignmentId, null);
});

/** Real initiatives service of one contour over memory storage; the assignment registry links through its port. */
function initiativesOf(contourId: InitiativeContourId, status: CollegiumInitiative["status"]) {
  const memory = createCollegiumMemoryRepository({ contourId, reference: { direction: [], effect_type: [], risk_level: [], site: [], kpi: [] }, people: [] });
  const audit: string[] = [];
  const service = createCollegiumInitiativesService({
    repository: memory.repository,
    transaction: { async run(operation) { return operation(); } },
    audit: { async record(event) { audit.push(`${event.action}:${event.targetType}`); }, async listReport() { throw new Error("unused"); } },
    now: () => new Date("2026-09-14T10:00:00Z"),
  });
  const initiative = {
    id: "initiative-1", number: "ИУ-2026-0001", status, revision: 1, createdByUserId: "author", createdAt: "2026-09-01T00:00:00.000Z", updatedAt: "2026-09-01T00:00:00.000Z",
    card: { title: "Идея", initiatorId: "", ownerId: "", executorId: "", executionControllerId: "", effectControllerId: "", risks: [] } as unknown as CollegiumInitiative["card"],
    workflow: { submittedAt: "2026-09-02T00:00:00.000Z" },
  } as CollegiumInitiative;
  memory.initiatives.set(initiative.id, initiative);
  return { service, memory, audit };
}

test("an assignment of the director registry starts an initiative of the managers contour; the collegium registry refuses it (задача 153)", async () => {
  const managers = initiativesOf("managers", "approved_implementation");
  const collegium = initiativesOf("collegium", "approved_implementation");
  collegium.memory.initiatives.clear();
  const director = fixture("director", managers.service.assignmentLinks);
  const collegiumRegistry = fixture("collegium", collegium.service.assignmentLinks);

  const manager = director.profile("director", true);
  manager.activeAccess.navigationItems.push("business.manager_initiatives");
  manager.activeAccess.capabilities.push(...resolveInitiativeCapabilities("managers", "view"));
  const linked = await director.service.save(manager, { assignment: { ...director.input, sourceInitiativeId: "initiative-1" }, comment: "По инициативе Управленцев" });
  assert.equal(linked.sourceInitiativeId, "initiative-1");
  // The first assignment moves the initiative to «В реализации»; the contour's own audit codes are written.
  assert.equal(managers.memory.initiatives.get("initiative-1")?.status, "in_progress");
  assert.deepEqual(managers.audit, ["manager_initiative.transition:manager_initiative"]);

  // The same id does not exist in the collegium contour: its registry never reaches the managers' data.
  const chair = collegiumRegistry.profile("chair", true);
  chair.activeAccess.navigationItems.push("business.collegium_initiatives");
  chair.activeAccess.capabilities.push(...resolveInitiativeCapabilities("collegium", "view"));
  await assert.rejects(
    collegiumRegistry.service.save(chair, { assignment: { ...collegiumRegistry.input, sourceInitiativeId: "initiative-1" }, comment: "x" }),
    (error: Error & { status?: number }) => error.status === 404 && /недоступна/u.test(error.message),
  );
  // Collegium rights do not open the managers' link either.
  const outsider = director.profile("director", true);
  outsider.activeAccess.navigationItems.push("business.collegium_initiatives");
  outsider.activeAccess.capabilities.push(...resolveInitiativeCapabilities("collegium", "chair"));
  await assert.rejects(
    director.service.save(outsider, { assignment: { ...director.input, sourceInitiativeId: "initiative-1" }, comment: "x" }),
    (error: Error & { status?: number }) => error.status === 403 && /Инициативы Управленцев недоступны/u.test(error.message),
  );
});

test("the chair takes an idea into work without a meeting by its first assignment, in both contours (задача 154)", async () => {
  for (const [contourId, registryId] of [["managers", "director"], ["collegium", "collegium"]] as const) {
    const initiatives = initiativesOf(contourId, "preliminary_review");
    const stored = () => initiatives.memory.initiatives.get("initiative-1")!;
    const registry = fixture(registryId, initiatives.service.assignmentLinks);
    const tab = contourId === "managers" ? "business.manager_initiatives" : "business.collegium_initiatives";
    const sender = (userId: string, level: "secretary" | "chair") => {
      const profile = registry.profile(userId, true);
      profile.activeAccess.navigationItems.push(tab);
      profile.activeAccess.capabilities.push(...resolveInitiativeCapabilities(contourId, level));
      return profile;
    };
    const chair = sender("chair", "chair");
    const secretary = sender("secretary", "secretary");
    const assignment = { ...registry.input, sourceInitiativeId: "initiative-1" };
    const refused = (status: number, message: RegExp) =>
      (error: Error & { status?: number }) => error.status === status && message.test(error.message);

    // Without the explicit decision an idea that has no decision yet gets no assignment, even from the chair.
    await assert.rejects(registry.service.save(chair, { assignment, comment: "x" }), refused(409, /одобренным/u));
    // The chair decides on the card he has seen; only the chair decides.
    await assert.rejects(
      registry.service.save(chair, { assignment, comment: "x", initiativeAcceptance: { revision: 2 } }),
      refused(409, /уже изменена/u),
    );
    await assert.rejects(
      registry.service.save(secretary, { assignment, comment: "x", initiativeAcceptance: { revision: 1 } }),
      refused(403, /только председатель/u),
    );
    // The chair of the other contour has no say here, with or without the decision marker.
    const stranger = registry.profile("stranger", true);
    const otherContour = contourId === "managers" ? "collegium" : "managers";
    stranger.activeAccess.navigationItems.push(otherContour === "managers" ? "business.manager_initiatives" : "business.collegium_initiatives");
    stranger.activeAccess.capabilities.push(...resolveInitiativeCapabilities(otherContour, "chair"));
    await assert.rejects(
      registry.service.save(stranger, { assignment, comment: "x", initiativeAcceptance: { revision: 1 } }),
      refused(403, /недоступны/u),
    );
    // A temporary role of the initiative gives a participant's rights in it, never the chair's decision.
    stored().card.ownerId = "account:holder";
    await assert.rejects(
      registry.service.save(registry.profile("holder", true), { assignment, comment: "x", initiativeAcceptance: { revision: 1 } }),
      refused(403, /недоступны/u),
    );
    stored().card.ownerId = "";
    // Once a meeting has decided on the idea, even to send it back, it returns to a meeting.
    stored().workflow.lastDecision = { meetingId: "m", meetingNumber: "1", meetingDate: "2026-09-03", protocolNumber: "1", itemOrder: 1, decision: "return_for_rework" };
    await assert.rejects(
      registry.service.save(chair, { assignment, comment: "x", initiativeAcceptance: { revision: 1 } }),
      refused(409, /ещё не рассматривали на заседании/u),
    );
    delete stored().workflow.lastDecision;
    assert.equal(stored().status, "preliminary_review");
    assert.equal(stored().revision, 1);
    assert.deepEqual(initiatives.audit, []);

    const created = await registry.service.save(chair, { assignment, comment: "Принято", initiativeAcceptance: { revision: 1 } });
    assert.equal(created.sourceInitiativeId, "initiative-1");
    assert.equal(stored().status, "in_progress");
    assert.equal(stored().revision, 3);
    assert.deepEqual(stored().workflow.directAcceptance, {
      acceptedByDisplayName: "chair", acceptedOn: "2026-09-14", assignmentNumber: created.number,
    });
    // The history keeps both steps: the decision, then the start of the work.
    assert.deepEqual(
      initiatives.memory.revisions.map(({ revision }) => [revision.event, revision.reason]),
      [
        [{ action: "direct_acceptance", fromStatus: "preliminary_review", toStatus: "approved_implementation" }, "Принята председателем без заседания"],
        [{ action: "assignment_created", fromStatus: "approved_implementation", toStatus: "in_progress" }, `Создано поручение ${created.number}`],
      ],
    );
    const transition = contourId === "managers" ? "manager_initiative.transition:manager_initiative" : "collegium_initiative.transition:collegium_initiative";
    assert.deepEqual(initiatives.audit, [transition, transition]);

    // Further assignments are ordinary; the decision cannot be taken twice, neither by
    // repeating the same request nor with the new revision.
    await registry.service.save(secretary, { assignment, comment: "Ещё одно" });
    assert.equal(stored().revision, 3);
    await assert.rejects(
      registry.service.save(chair, { assignment, comment: "Принято", initiativeAcceptance: { revision: 1 } }),
      refused(409, /уже изменена/u),
    );
    await assert.rejects(
      registry.service.save(chair, { assignment, comment: "x", initiativeAcceptance: { revision: 3 } }),
      refused(409, /ещё не рассматривали на заседании/u),
    );
    assert.equal(stored().revision, 3);
  }
});

test("a decision without a meeting is taken only before the body decides and outside the agenda (задача 154)", async () => {
  // «Требуется дополнительная проработка» is itself a decision of a meeting.
  for (const status of ["draft", "on_agenda", "in_discussion", "needs_elaboration", "suspended", "board_referral", "approved_pilot", "rejected", "closed"] as const) {
    const initiatives = initiativesOf("managers", status);
    const registry = fixture("director", initiatives.service.assignmentLinks);
    const chair = registry.profile("chair", true);
    chair.activeAccess.navigationItems.push("business.manager_initiatives");
    chair.activeAccess.capabilities.push(...resolveInitiativeCapabilities("managers", "chair"));
    await assert.rejects(
      registry.service.save(chair, { assignment: { ...registry.input, sourceInitiativeId: "initiative-1" }, comment: "x", initiativeAcceptance: { revision: 1 } }),
      (error: Error & { status?: number }) => error.status === 409 && /ещё не рассматривали на заседании/u.test(error.message),
      status,
    );
    assert.equal(initiatives.memory.initiatives.get("initiative-1")?.status, status);
  }
  for (const status of ["rework", "ready"] as const) {
    const initiatives = initiativesOf("managers", status);
    const registry = fixture("director", initiatives.service.assignmentLinks);
    const chair = registry.profile("chair", true);
    chair.activeAccess.navigationItems.push("business.manager_initiatives");
    chair.activeAccess.capabilities.push(...resolveInitiativeCapabilities("managers", "chair"));
    await registry.service.save(chair, { assignment: { ...registry.input, sourceInitiativeId: "initiative-1" }, comment: "Принято", initiativeAcceptance: { revision: 1 } });
    assert.equal(initiatives.memory.initiatives.get("initiative-1")?.status, "in_progress", status);
  }
});

test("the decision marker travels to both port calls and is refused outside a new linked assignment (задача 154)", async () => {
  const events: string[] = [];
  const links: AssignmentInitiativeLinks = {
    async lockForAssignment(_profile, initiativeId, acceptance) { events.push(`lock:${initiativeId}:${acceptance?.revision}`); },
    async recordAssignmentCreated(_profile, initiativeId, _assignment, acceptance) { events.push(`created:${initiativeId}:${acceptance?.revision}`); },
  };
  const { service, profile, input } = fixture("director", links, events);
  const manager = profile("director", true);
  const linked = await service.save(manager, { assignment: { ...input, sourceInitiativeId: "initiative-1" }, comment: "Принято", initiativeAcceptance: { revision: 4 } });
  assert.deepEqual(events, ["lock:initiative-1:4", "lock-employee", "create", "created:initiative-1:4"]);

  events.length = 0;
  const badRequest = (message: RegExp) => (error: Error & { status?: number }) => error.status === 400 && message.test(error.message);
  for (const initiativeAcceptance of [{ revision: 0 }, { revision: 1.5 }, { revision: "1" }, { revision: 1, extra: true }, 1, null, []]) {
    await assert.rejects(
      service.save(manager, { assignment: { ...input, sourceInitiativeId: "initiative-1" }, comment: "x", initiativeAcceptance }),
      badRequest(/ревизию карточки|поля формы/u),
      JSON.stringify(initiativeAcceptance),
    );
  }
  // Not for an assignment without an initiative and not for an edit.
  await assert.rejects(
    service.save(manager, { assignment: input, comment: "x", initiativeAcceptance: { revision: 1 } }),
    badRequest(/только новым поручением/u),
  );
  await assert.rejects(
    service.save(manager, { assignment: { ...input, sourceInitiativeId: "initiative-1" }, comment: "x", revision: linked.revision, initiativeAcceptance: { revision: 1 } }, linked.id),
    badRequest(/только новым поручением/u),
  );
  assert.deepEqual(events, []);
});
