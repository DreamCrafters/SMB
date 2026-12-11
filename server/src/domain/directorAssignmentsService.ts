import { randomUUID } from "node:crypto";
import { assignmentRegistries, readAssignmentRegistry, type AssignmentRegistryId, type BoardAssignmentDelegationsResponse, type DirectorAssignment, type DirectorAssignmentPdfRequest, type DirectorAssignmentPermissions, type DirectorAssignmentAccountLink, type PersonnelEmployee } from "../contracts/directorAssignments.js";
import type { DirectorAssignmentsRepository } from "../repositories/directorAssignmentsRepository.js";
import type { BoardAssignmentsRepository } from "../repositories/boardAssignmentsRepository.js";
import type { AuditRepository } from "../repositories/auditRepository.js";
import type { DatabaseTransactionRunner } from "../db/transactionContext.js";
import { hasProfileCapability, type ServerUserProfile } from "./auth.js";
import { canViewDirectorAssignment, canExecuteDirectorAssignment, directorWorkdays, DirectorAssignmentError, readDirectorAssignmentClosing, readDirectorAssignmentInput, readDirectorInitiativeAcceptance, readDirectorRecord, readDirectorText } from "./directorAssignment.js";
import { buildAssignmentOverviewSummary } from "./assignmentOverview.js";
import { getBoardAssignmentOccurrenceOnOrAfter, getBoardAssignmentPermissions, getNextBoardAssignmentOccurrenceDate, isBoardAssignmentActiveOn, isBoardAssignmentAssignedTo, isBoardAssignmentExecutorOnly, validateBoardAssignmentAction } from "./boardAssignment.js";

export function directorAssignmentPermissions(profile: ServerUserProfile, registryId: AssignmentRegistryId = "director"): DirectorAssignmentPermissions {
  const registry = assignmentRegistries[registryId];
  const canView = hasProfileCapability(profile, registry.viewCapability);
  const canManage = hasProfileCapability(profile, registry.manageCapability);
  return {
    canView,
    // Задача 146: control includes the whole registry; the view level gives only that.
    canViewRegistry: canView && (canManage || (registry.registryViewCapability !== null && hasProfileCapability(profile, registry.registryViewCapability))),
    canManage,
    // Execution comes only from a «Поручения» source; the registry tab is sending and control.
    canExecute: canView && hasProfileCapability(profile, registry.executeCapability),
    canManagePersonnel: hasProfileCapability(profile, "business.manage_personnel"),
  };
}

export const directorAssignmentActions = ["record_progress", "submit_for_review", "return_for_revision", "complete", "close"] as const;

/**
 * Задача 135: порт модуля инициатив. `lockForAssignment` проверяет доступ и
 * статус инициативы под блокировкой до блокировки аккаунтов, а
 * `recordAssignmentCreated` в той же транзакции переводит её в реализацию.
 * `acceptance` (задача 154) — решение председателя принять идею без заседания
 * с ожидаемой ревизией карточки; оба вызова получают одно и то же значение.
 */
export type AssignmentInitiativeAcceptance = { revision: number };
export type AssignmentInitiativeLinks = {
  lockForAssignment: (
    profile: ServerUserProfile,
    initiativeId: string,
    acceptance?: AssignmentInitiativeAcceptance,
  ) => Promise<void>;
  recordAssignmentCreated: (
    profile: ServerUserProfile,
    initiativeId: string,
    assignment: Pick<DirectorAssignment, "id" | "number">,
    acceptance?: AssignmentInitiativeAcceptance,
  ) => Promise<void>;
};

export function createDirectorAssignmentsService({ repository, boardAssignments, initiativeLinks, transaction, audit, now = () => new Date() }: {
  repository: DirectorAssignmentsRepository;
  boardAssignments?: BoardAssignmentsRepository;
  initiativeLinks?: AssignmentInitiativeLinks;
  transaction: DatabaseTransactionRunner;
  audit: AuditRepository;
  now?: () => Date;
}) {
  const { registryId } = repository;
  const registry = readAssignmentRegistry(registryId);
  const permissionsOf = (profile: ServerUserProfile) => directorAssignmentPermissions(profile, registryId);
  const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(now());
  const requirePermission = (allowed: boolean) => { if (!allowed) throw new DirectorAssignmentError("Недостаточно прав.", 403); };
  async function requireBoardSource(profile: ServerUserProfile, id: string, lock = false) {
    if (!registry.canLinkBoardAssignment) throw new DirectorAssignmentError("Исходное поручение недоступно.", 404);
    requirePermission(hasProfileCapability(profile, "business.view_board_assignments"));
    const source = lock ? await boardAssignments?.readByIdForUpdate(id) : await boardAssignments?.readById(id);
    if (!source || (isBoardAssignmentExecutorOnly(getBoardAssignmentPermissions(profile)) && !(isBoardAssignmentActiveOn(source, today()) && isBoardAssignmentAssignedTo(source, profile.userId)))) throw new DirectorAssignmentError("Исходное поручение недоступно.", 404);
    return source;
  }
  const recordAudit = (profile: ServerUserProfile, summary: string, targetId: string) => audit.record({
    actor: { userId: profile.userId, accountId: profile.activeAccess.accountId, displayName: profile.displayName, positionDisplayName: profile.activeAccess.positionDisplayName },
    category: "data_change", action: "data.update", targetType: "database_row", targetId, summary,
  });
  async function effectiveAssignment(assignment: DirectorAssignment, lock = true) {
    // Account links are read live; renaming or relinking personnel never grants access by name.
    const employee = await repository.readAssignableEmployee(assignment.responsibleId, lock);
    return { ...assignment, responsible: employee?.active ? employee : null };
  }
  async function requireAssignment(profile: ServerUserProfile, id: string, lock = false) {
    const permissions = permissionsOf(profile);
    requirePermission(permissions.canView);
    const assignment = await repository.read(id, lock);
    if (!assignment || (!permissions.canViewRegistry && !canViewDirectorAssignment(await effectiveAssignment(assignment), profile.userId))) {
      throw new DirectorAssignmentError("Поручение недоступно.", 404);
    }
    return assignment;
  }
  function comment(profile: ServerUserProfile, text: string, status: DirectorAssignment["status"]) {
    return { id: randomUUID(), userId: profile.userId, author: profile.displayName, text, status, createdAt: now().toISOString() };
  }
  async function resolveEmployees(responsibleId: string, coExecutorIds: string[], requireReceiver: boolean) {
    const ids = [...new Set([responsibleId, ...coExecutorIds])].sort();
    const found = new Map<string, PersonnelEmployee>();
    for (const id of ids) {
      if (!id.startsWith("account:")) throw new DirectorAssignmentError("Выберите действующую учётную запись сотрудника.");
      const employee = await repository.readAssignableEmployee(id, true);
      if (!employee?.active || !employee.userId) throw new DirectorAssignmentError("Выберите действующую учётную запись сотрудника.");
      found.set(id, employee);
    }
    const assignedUsers = [...found.values()].flatMap(employee => employee.userId ? [employee.userId] : []);
    if (new Set(assignedUsers).size !== assignedUsers.length) throw new DirectorAssignmentError("Один сотрудник не может быть указан среди исполнителей дважды.");
    // Only a controller can close an assignment after review, so the responsible must be able to submit it.
    if (requireReceiver && !found.get(responsibleId)!.canReceive) throw new DirectorAssignmentError(`У ответственного нет вкладки «Поручения» с реестром «${registry.title}».`);
    return { responsible: found.get(responsibleId)!, coExecutors: coExecutorIds.map(id => found.get(id)!) };
  }
  return {
    async delegations(profile: ServerUserProfile, boardAssignmentId: string): Promise<BoardAssignmentDelegationsResponse> {
      const source = await requireBoardSource(profile, boardAssignmentId);
      const permissions = permissionsOf(profile);
      const canAssign = permissions.canView && permissions.canManage && source.status !== "completed";
      const linkedAssignments = await repository.listByBoardAssignment(boardAssignmentId);
      const responsibleByComment = new Map<string, string>();
      for (const revision of await repository.listBoardAssignmentRevisions(boardAssignmentId)) {
        for (const comment of revision.comments) {
          if (!responsibleByComment.has(comment.id)) responsibleByComment.set(comment.id, revision.responsible?.fullName ?? "Не указан");
        }
      }
      const assignments = linkedAssignments.map(assignment => ({
        id: assignment.id, number: assignment.number, summary: assignment.summary,
        responsible: assignment.responsible, coExecutors: assignment.coExecutors,
        currentOccurrenceDate: assignment.currentOccurrenceDate, status: assignment.status,
        createdAt: assignment.createdAt, updatedAt: assignment.updatedAt,
        comments: assignment.comments.map(comment => ({ ...comment, responsibleDisplayName: responsibleByComment.get(comment.id) ?? assignment.responsible?.fullName ?? "Не указан" })),
      }));
      return { assignments, canAssign, employees: canAssign ? await repository.listAssignableEmployees() : [], today: today() };
    },
    async list(profile: ServerUserProfile) {
      const permissions = permissionsOf(profile);
      requirePermission(permissions.canView);
      const employees = await repository.listAssignableEmployees();
      const assignments: DirectorAssignment[] = [];
      const executableAssignmentIds: string[] = [];
      const ownAssignmentIds: string[] = [];
      const responsibleAccountLinks: Record<string, DirectorAssignmentAccountLink> = {};
      const responsibleAccounts = new Map<string, { employee: PersonnelEmployee | null; link: DirectorAssignmentAccountLink }>();
      for (const assignment of await repository.list()) {
        let account = responsibleAccounts.get(assignment.responsibleId);
        if (!account) {
          const effective = await effectiveAssignment(assignment, false);
          const legacy = !effective.responsible && assignment.responsibleId && !assignment.responsibleId.startsWith("account:")
            ? await repository.readEmployee(assignment.responsibleId) : undefined;
          account = {
            employee: effective.responsible,
            link: effective.responsible?.userId ? "linked"
              : assignment.responsibleId.startsWith("account:") || legacy?.userId ? "unavailable" : "unlinked",
          };
          responsibleAccounts.set(assignment.responsibleId, account);
        }
        const effective = { ...assignment, responsible: account.employee };
        if (permissions.canExecute && canExecuteDirectorAssignment(effective, profile.userId, today())) executableAssignmentIds.push(assignment.id);
        const isOwn = canViewDirectorAssignment(effective, profile.userId);
        if (isOwn) ownAssignmentIds.push(assignment.id);
        if (permissions.canViewRegistry || isOwn) {
          assignments.push(assignment);
          responsibleAccountLinks[assignment.id] = account.link;
        }
      }
      const enriched = assignments.map(assignment => ({ ...assignment, durationWorkdays: directorWorkdays(assignment.assignedOn, assignment.currentOccurrenceDate), remainingWorkdays: directorWorkdays(assignment.completedOn || today(), assignment.currentOccurrenceDate) }));
      return { assignments: enriched, ownAssignmentIds, executableAssignmentIds, responsibleAccountLinks, permissions, today: today(), employees: permissions.canManage ? employees.filter(e => e.active) : [] };
    },
    async exportSelection(profile: ServerUserProfile, value: unknown): Promise<{ mode: DirectorAssignmentPdfRequest["mode"]; assignments: DirectorAssignment[] }> {
      const permissions = permissionsOf(profile);
      requirePermission(permissions.canView);
      const request = readDirectorRecord(value);
      if (Object.keys(request).some(key => !["mode", "source", "entries"].includes(key))) throw new DirectorAssignmentError("Неизвестные поля выгрузки.");
      if ((request.mode !== "register" && request.mode !== "assignment") || (request.source !== "current" && request.source !== "history")) throw new DirectorAssignmentError("Проверьте формат выгрузки.");
      if (!Array.isArray(request.entries) || !request.entries.length || (request.mode === "assignment" && request.entries.length !== 1)) throw new DirectorAssignmentError("Проверьте выбор поручений.");
      const entries = request.entries.map(value => {
        const entry = readDirectorRecord(value);
        if (Object.keys(entry).some(key => !["id", "revision"].includes(key)) || typeof entry.id !== "string" || !/^[a-zA-Z0-9-]{1,100}$/u.test(entry.id) || !Number.isSafeInteger(entry.revision) || Number(entry.revision) < 1) throw new DirectorAssignmentError("Проверьте выбор поручений.");
        return { id: entry.id, revision: entry.revision };
      });
      if (new Set(entries.map(entry => entry.id)).size !== entries.length) throw new DirectorAssignmentError("Проверьте выбор поручений.");
      if (request.source === "history") requirePermission(permissions.canViewRegistry);
      const snapshots = request.source === "history" ? new Map((await repository.listCompletions()).map(item => [item.id, item.assignment])) : null;
      const assignments: DirectorAssignment[] = [];
      for (const entry of entries) {
        const assignment = snapshots ? snapshots.get(entry.id) : await requireAssignment(profile, entry.id);
        if (!assignment) throw new DirectorAssignmentError("Поручение недоступно.", 404);
        if (assignment.revision !== entry.revision) throw new DirectorAssignmentError("Поручение изменилось. Обновите список перед выгрузкой.", 409);
        assignments.push(assignment);
      }
      return { mode: request.mode, assignments };
    },
    async personnel(profile: ServerUserProfile) {
      requirePermission(permissionsOf(profile).canManagePersonnel);
      return { employees: await repository.listEmployees(), users: await repository.listUserOptions() };
    },
    async saveEmployee(profile: ServerUserProfile, value: unknown, id?: string) {
      requirePermission(permissionsOf(profile).canManagePersonnel);
      const row = readDirectorRecord(value);
      if (Object.keys(row).some(key => !["revision", "fullName", "position", "department", "category", "userId", "active"].includes(key))) throw new DirectorAssignmentError("Неизвестные поля сотрудника.");
      if (!["АУП", "ИТР"].includes(String(row.category)) || typeof row.active !== "boolean") throw new DirectorAssignmentError("Проверьте категорию и состояние сотрудника.");
      return transaction.run(async () => {
        const previous = id ? await repository.readEmployee(id, true) : undefined;
        if (id && (!previous || previous.revision !== row.revision)) throw new DirectorAssignmentError("Сотрудник уже изменён. Обновите список.", 409);
        const employee: PersonnelEmployee = {
          id: id ?? randomUUID(), revision: (previous?.revision ?? 0) + 1,
          fullName: readDirectorText(row.fullName, true), position: readDirectorText(row.position, true),
          department: readDirectorText(row.department), category: row.category as PersonnelEmployee["category"],
          userId: row.userId === null ? null : readDirectorText(row.userId, true, 100), active: row.active as boolean,
        };
        try { await repository.saveEmployee(employee, !id); } catch (error) {
          if (typeof error === "object" && error !== null && "code" in error && error.code === "ER_DUP_ENTRY") throw new DirectorAssignmentError("Учётная запись уже связана с другим сотрудником.", 409);
          throw error;
        }
        await recordAudit(profile, "Изменён кадровый справочник", employee.id);
        return employee;
      });
    },
    read: requireAssignment,
    async save(profile: ServerUserProfile, value: unknown, id?: string) {
      const permissions = permissionsOf(profile);
      requirePermission(permissions.canView && permissions.canManage);
      const envelope = readDirectorRecord(value);
      const input = readDirectorAssignmentInput(envelope.assignment, registryId);
      const changeComment = readDirectorText(envelope.comment, true, 4000);
      const initiativeAcceptance = readDirectorInitiativeAcceptance(envelope.initiativeAcceptance);
      if (initiativeAcceptance !== undefined && (id !== undefined || (input.sourceInitiativeId ?? null) === null)) {
        throw new DirectorAssignmentError("Принять инициативу без заседания можно только новым поручением по ней.");
      }
      return transaction.run(async () => {
        const previous = id ? await requireAssignment(profile, id, true) : undefined;
        if (previous && (previous.status === "completed" || previous.revision !== envelope.revision)) throw new DirectorAssignmentError("Поручение завершено или уже изменено. Обновите список.", 409);
        if (previous && previous.sourceBoardAssignmentId !== input.sourceBoardAssignmentId) {
          throw new DirectorAssignmentError("Нельзя изменить исходное поручение СД у созданного перепоручения.", 409);
        }
        if (!previous && input.sourceBoardAssignmentId) {
          const source = await requireBoardSource(profile, input.sourceBoardAssignmentId, true);
          if (source.status === "completed") throw new DirectorAssignmentError("Завершённое поручение СД нельзя перепоручить.", 409);
        }
        // `?? null`: older collegium assignments have no field and must stay editable.
        if (previous && (previous.sourceInitiativeId ?? null) !== (input.sourceInitiativeId ?? null)) {
          throw new DirectorAssignmentError("Нельзя изменить инициативу у созданного поручения.", 409);
        }
        const sourceInitiativeId = previous ? null : input.sourceInitiativeId ?? null;
        if (sourceInitiativeId !== null) {
          if (!registry.canLinkInitiative || initiativeLinks === undefined) {
            throw new DirectorAssignmentError("Связь с инициативой здесь недоступна.", 404);
          }
          await initiativeLinks.lockForAssignment(profile, sourceInitiativeId, initiativeAcceptance);
        }
        const people = await resolveEmployees(input.responsibleId, input.coExecutorIds, previous?.responsibleId !== input.responsibleId);
        const scheduleUnchanged = previous && previous.recurrence === input.recurrence && previous.activeFrom === input.activeFrom && previous.activeTo === input.activeTo;
        const accepted = previous ? (await repository.listCompletions()).filter(item => item.assignment.id === previous.id) : [];
        const lastAcceptedOn = accepted.flatMap(item => [item.assignment.completedOn, item.assignment.currentOccurrenceDate]).sort().at(-1);
        const afterLastAccepted = lastAcceptedOn ? new Date(Date.parse(`${lastAcceptedOn}T00:00:00Z`) + 86400000).toISOString().slice(0, 10) : input.activeFrom;
        const currentOccurrenceDate = getBoardAssignmentOccurrenceOnOrAfter({ ...input, targetDate: scheduleUnchanged ? previous.currentOccurrenceDate : afterLastAccepted });
        if (!currentOccurrenceDate) throw new DirectorAssignmentError("Период не содержит текущего или будущего исполнения.");
        const assignment: DirectorAssignment = {
          ...input, ...people, id: previous?.id ?? randomUUID(), number: previous?.number ?? "",
          revision: (previous?.revision ?? 0) + 1, status: previous?.status ?? "in_progress",
          currentOccurrenceDate, completedOn: previous?.completedOn ?? "",
          comments: [...(previous?.comments ?? []), comment(profile, changeComment, previous?.status ?? "in_progress")],
          documents: previous?.documents ?? [], createdAt: previous?.createdAt ?? now().toISOString(), updatedAt: now().toISOString(),
          postponedUntil: previous && previous.currentOccurrenceDate !== currentOccurrenceDate ? currentOccurrenceDate : previous?.postponedUntil ?? "",
          needsClarification: false, source: previous?.source ?? null,
        };
        const saved = previous ? await repository.update(assignment, previous) : await repository.create(assignment);
        if (sourceInitiativeId !== null) {
          await initiativeLinks!.recordAssignmentCreated(profile, sourceInitiativeId, saved, initiativeAcceptance);
        }
        await recordAudit(profile, previous ? `Изменено поручение ${registry.ownerGenitive}` : `Создано поручение ${registry.ownerGenitive}`, saved.id);
        return saved;
      });
    },
    async action(profile: ServerUserProfile, id: string, value: unknown) {
      return transaction.run(async () => {
        const previous = await requireAssignment(profile, id, true);
        const permissions = permissionsOf(profile);
        const row = readDirectorRecord(value);
        if (row.revision !== previous.revision) throw new DirectorAssignmentError("Поручение уже изменено. Обновите список.", 409);
        const canExecute = permissions.canExecute && canExecuteDirectorAssignment(await effectiveAssignment(previous), profile.userId, today());
        if (!permissions.canManage && !canExecute) throw new DirectorAssignmentError("Поручение недоступно для исполнения.", 403);
        if (!directorAssignmentActions.includes(row.action as (typeof directorAssignmentActions)[number])
          || (row.action === "close" && !registry.canCloseWithoutReview)) throw new DirectorAssignmentError("Выберите допустимое действие.");
        // Same cycle as board assignments: the executor reports, only the controller decides.
        if (row.action === "record_progress" || row.action === "submit_for_review") {
          if (!canExecute) throw new DirectorAssignmentError("Поручение недоступно для исполнения.", 403);
        } else if (!permissions.canManage) {
          throw new DirectorAssignmentError("Принять исполнение или вернуть поручение может только руководитель.", 403);
        } else if (!registry.canDecideOwn && (await effectiveAssignment(previous)).responsible?.userId === profile.userId) {
          throw new DirectorAssignmentError("Своё поручение принимает другой руководитель.", 403);
        }
        if (row.action === "record_progress") {
          const text = readDirectorText(row.comment, true, 4000);
          const assignment = { ...previous, progress: text, revision: previous.revision + 1, updatedAt: now().toISOString(), comments: [...previous.comments, comment(profile, text, previous.status)] };
          await repository.update(assignment, previous);
          await recordAudit(profile, `Сохранён промежуточный результат поручения ${registry.ownerGenitive}`, id);
          return assignment;
        }
        if (previous.status === "completed") throw new DirectorAssignmentError("Поручение уже завершено.", 409);
        let status: DirectorAssignment["status"] = "completed";
        let actionComment: string;
        let completedOn = today();
        if (row.action === "close") {
          ({ comment: actionComment, completedOn } = readDirectorAssignmentClosing(row, previous, today()));
        } else {
          const validation = validateBoardAssignmentAction({ action: row.action, comment: row.comment }, previous.status, {
            canView: true, canCreate: permissions.canManage, canReview: permissions.canManage, canExecute,
          });
          if (!validation.ok) throw new DirectorAssignmentError(validation.errors.join(" "));
          ({ status, comment: actionComment } = validation.value);
        }
        const assignment = { ...previous, status, revision: previous.revision + 1, updatedAt: now().toISOString(),
          comments: [...previous.comments, comment(profile, actionComment, status)] };
        if (status === "completed") {
          assignment.completedOn = completedOn;
          assignment.needsClarification = false;
          await repository.addCompletion(assignment);
          // An early completion must advance beyond that occurrence, not only beyond today.
          const completedThrough = assignment.currentOccurrenceDate > assignment.completedOn ? assignment.currentOccurrenceDate : assignment.completedOn;
          const next = getNextBoardAssignmentOccurrenceDate({ ...assignment, completedOn: completedThrough });
          if (next) { assignment.needsClarification = previous.needsClarification; assignment.status = "in_progress"; assignment.currentOccurrenceDate = next; assignment.completedOn = ""; }
        }
        await repository.update(assignment, previous);
        await recordAudit(profile, row.action === "close" ? `Поручение ${registry.ownerGenitive} закрыто без проверки` : `Изменён статус поручения ${registry.ownerGenitive}`, id);
        return assignment;
      });
    },
    /** Controllers of this registry who receive the "submitted for review" signal. */
    reviewerUserIds: () => repository.listManagerUserIds(),
    async completions(profile: ServerUserProfile) {
      requirePermission(permissionsOf(profile).canViewRegistry);
      return (await repository.listCompletions()).map(item => ({ ...item, assignment: { ...item.assignment,
        durationWorkdays: directorWorkdays(item.assignment.assignedOn, item.assignment.currentOccurrenceDate),
        remainingWorkdays: directorWorkdays(item.assignment.completedOn, item.assignment.currentOccurrenceDate),
      } }));
    },
    /** Registry-wide counts only for users who see the whole registry; otherwise undefined. */
    async overviewSummary(profile: ServerUserProfile, period: { monthStart: string; today: string }) {
      if (!permissionsOf(profile).canViewRegistry) return undefined;
      const [assignments, completions] = await Promise.all([repository.list(), repository.listCompletions()]);
      return buildAssignmentOverviewSummary({
        liveRows: assignments,
        completions: completions.map(({ assignment }) => ({ assignmentId: assignment.id, occurrenceDate: assignment.currentOccurrenceDate })),
        period,
      });
    },
    async document(profile: ServerUserProfile, id: string, documentId: string) {
      const assignment = await requireAssignment(profile, id);
      // Documents removed from the live card stay readable from the history snapshots.
      if (!permissionsOf(profile).canViewRegistry && !assignment.documents.some(document => document.id === documentId)) throw new DirectorAssignmentError("Документ недоступен.", 404);
      const document = await repository.readDocument(id, documentId);
      if (!document) throw new DirectorAssignmentError("Документ не найден.", 404);
      return document;
    },
    async changeDocument(profile: ServerUserProfile, id: string, document: { fileName: string; pdf: Buffer } | { removeId: string }) {
      const permissions = permissionsOf(profile);
      requirePermission(permissions.canManage && permissions.canView);
      return transaction.run(async () => {
        const previous = await requireAssignment(profile, id, true);
        if (previous.status === "completed") throw new DirectorAssignmentError("Завершённое поручение нельзя менять.", 409);
        const assignment = { ...previous, documents: [...previous.documents], revision: previous.revision + 1, updatedAt: now().toISOString() };
        if ("removeId" in document) {
          if (!assignment.documents.some(item => item.id === document.removeId)) throw new DirectorAssignmentError("Документ не найден.", 404);
          assignment.documents = assignment.documents.filter(item => item.id !== document.removeId);
        } else {
          if (!document.fileName.toLowerCase().endsWith(".pdf") || document.fileName.length > 255 || /[\\/\r\n\u0000]/u.test(document.fileName) || document.pdf.length < 5 || document.pdf.length > 10_000_000 || document.pdf.subarray(0, 5).toString("ascii") !== "%PDF-") throw new DirectorAssignmentError("Выберите PDF размером до 10 МБ.");
          if (assignment.documents.length >= 5) throw new DirectorAssignmentError("Разрешено не более пяти PDF.");
          const documentId = randomUUID();
          await repository.addDocument(id, documentId, document.fileName, document.pdf);
          assignment.documents.push({ id: documentId, fileName: document.fileName, sizeBytes: document.pdf.length });
        }
        await repository.update(assignment, previous);
        await recordAudit(profile, `Изменены документы поручения ${registry.ownerGenitive}`, id);
        return assignment;
      });
    },
  };
}

export type DirectorAssignmentsService = ReturnType<typeof createDirectorAssignmentsService>;
