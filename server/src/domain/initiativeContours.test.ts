import assert from "node:assert/strict";
import test from "node:test";
import {
  collegiumInitiativeAccessLevels,
  initiativeContourIds,
  initiativeContourLabels,
  initiativeContours,
  initiativeNavigationItems,
  readInitiativeAccess,
  readInitiativeAssignmentRegistry,
  readInitiativeContour,
  readInitiativeContourByAssignmentRegistry,
  readInitiativeContourByNavigationItem,
  readInitiativePositionAccess,
  resolveInitiativeCapabilities,
  type CollegiumInitiativeAccess,
  type CollegiumPerson,
  type CollegiumReference,
  type InitiativeContourId,
} from "../contracts/collegiumInitiatives.js";
import { assignmentRegistries } from "../contracts/directorAssignments.js";
import { auditEventActions, auditTargetTypes, type AuditEventDraft } from "./audit.js";
import { accountCapabilities, accountNavigationItems, type ServerUserProfile } from "./auth.js";
import {
  navigationAccessLevelsByItem,
  nonAdminNavigationItems,
  resolveCapabilitiesForNavigation,
  resolveCapabilitiesForNavigationLevel,
  resolveCapabilitiesForPosition,
  resolveMaximumCapabilitiesForNavigation,
} from "./accountAccessConfiguration.js";
import { defaultNavigationOrder } from "./navigationOrder.js";
import { notificationTypes, readInstanceNotificationTypes } from "./notificationSettings.js";
import { isInstanceApiPath } from "./instanceAccess.js";
import { initiativeTables } from "../repositories/initiativeTables.js";
import {
  CollegiumInitiativeError,
  canViewCollegiumInitiative,
  collegiumInitiativePermissions,
  resolveCollegiumInitiativeAccess,
} from "./collegiumInitiative.js";
import { listCollegiumAdmissionGaps } from "./collegiumInitiativeWorkflow.js";
import {
  buildAgendaNotification,
  buildAssignmentCreatedNotification,
  buildProtocolNotifications,
  buildSubmittedNotification,
} from "./collegiumNotifications.js";
import { buildCollegiumProtocolDraft, readCollegiumItemDecision } from "./collegiumMeeting.js";
import { listCollegiumReminders } from "./collegiumReminders.js";
import { createCollegiumInitiativesService } from "./collegiumInitiativesService.js";
import { createCollegiumMeetingsService } from "./collegiumMeetingsService.js";
import { createCollegiumSettingsService } from "./collegiumSettingsService.js";
import { createCollegiumMemoryRepository } from "./testing/collegiumMemoryRepository.js";
import { deliverCollegiumNotifications } from "../integrations/collegiumNotificationDelivery.js";
import { createCollegiumReminderRunner } from "../integrations/collegiumReminders.js";
import {
  buildCollegiumRegistryXlsx,
  renderCollegiumProtocolPdf,
} from "../integrations/collegiumInitiativesExport.js";
import { readXlsxWorkbook } from "../integrations/xlsxWorkbook.js";
import type { CollegiumInitiative, CollegiumMeeting } from "../contracts/collegiumInitiatives.js";

const contours = initiativeContourIds.map((id) => initiativeContours[id]);

test("contour descriptors are distinct and agree with the catalogs they feed", () => {
  assert.deepEqual(initiativeContourIds, ["collegium", "managers"]);
  const unique = (values: readonly string[]) => assert.equal(new Set(values).size, values.length, values.join(", "));
  unique(contours.map(({ navigationItem }) => navigationItem));
  unique(contours.map(({ positionAccessField }) => positionAccessField));
  unique(contours.flatMap(({ capabilities }) => Object.values(capabilities)));
  unique(contours.flatMap(({ apiPaths }) => Object.values(apiPaths)));
  unique(contours.map(({ notificationType }) => notificationType));
  unique(contours.map(({ assignmentRegistryId }) => assignmentRegistryId));
  unique(contours.flatMap(({ auditPrefixes }) => Object.values(auditPrefixes)));
  unique(contours.flatMap(({ numberPrefixes }) => Object.values(numberPrefixes)));
  unique(contours.map(({ title }) => title));

  // No API path of one contour is a path prefix of another: routing never picks the wrong module.
  const paths = contours.flatMap(({ apiPaths }) => Object.values(apiPaths));
  for (const path of paths) {
    for (const other of paths.filter((candidate) => candidate !== path)) {
      assert.equal(other.startsWith(`${path}/`) || other === path, false, `${other} under ${path}`);
    }
  }

  for (const contour of contours) {
    // The tab, the capabilities and the mailing type exist in the access and notification catalogs.
    assert.ok((accountNavigationItems as readonly string[]).includes(contour.navigationItem));
    assert.ok((nonAdminNavigationItems as readonly string[]).includes(contour.navigationItem));
    assert.ok(defaultNavigationOrder.includes(contour.navigationItem));
    for (const capability of Object.values(contour.capabilities)) {
      assert.ok((accountCapabilities as readonly string[]).includes(capability), capability);
    }
    assert.ok(notificationTypes.some(({ id }) => id === contour.notificationType));
    assert.deepEqual(navigationAccessLevelsByItem[contour.navigationItem], collegiumInitiativeAccessLevels);
    // The registry of the contour exists, can link initiatives and serves this contour alone.
    const registry = readInitiativeAssignmentRegistry(contour.id);
    assert.equal(registry.id, contour.assignmentRegistryId);
    assert.equal(registry.canLinkInitiative, true);
    assert.equal(readInitiativeContourByAssignmentRegistry(registry.id)?.id, contour.id);
    assert.equal(readInitiativeContourByNavigationItem(contour.navigationItem)?.id, contour.id);
    // Every journal code and target type the services write is registered.
    const { initiative, meeting, settings, reference } = contour.auditPrefixes;
    for (const suffix of ["create", "update", "transition", "comment", "comment_resolve", "attachment_add", "attachment_delete"]) {
      assert.ok((auditEventActions as readonly string[]).includes(`${initiative}.${suffix}`), `${initiative}.${suffix}`);
    }
    for (const suffix of ["create", "update", "agenda", "decision", "protocol_update", "protocol_approve", "cancel", "attachment_add", "attachment_delete"]) {
      assert.ok((auditEventActions as readonly string[]).includes(`${meeting}.${suffix}`), `${meeting}.${suffix}`);
    }
    assert.ok((auditEventActions as readonly string[]).includes(`${settings}.update`));
    for (const suffix of ["create", "update"]) assert.ok((auditEventActions as readonly string[]).includes(`${reference}.${suffix}`));
    for (const target of [initiative, meeting, settings]) assert.ok((auditTargetTypes as readonly string[]).includes(target), target);
    // The tables of the contour are listed and distinct from the other contour's.
    assert.equal(Object.keys(initiativeTables[contour.id]).length, 12);
  }
  assert.deepEqual(initiativeNavigationItems, ["business.collegium_initiatives", "business.manager_initiatives"]);
  assert.equal(new Set(Object.values(initiativeTables).flatMap((tables) => Object.values(tables))).size, 24);
  assert.throws(() => readInitiativeContour("board"), /Unknown initiative contour/u);
  assert.equal(readInitiativeContourByNavigationItem("business.overview"), undefined);
  // The registry of the managers is the director registry; the collegium registry stays its own.
  assert.equal(assignmentRegistries[initiativeContours.managers.assignmentRegistryId].ownerGenitive, "генерального директора");
});

test("the managers section sits right after the collegium section in the default and in a stored menu order", async () => {
  const { reconcileNavigationOrder } = await import("./navigationOrder.js");
  const index = defaultNavigationOrder.indexOf("business.collegium_initiatives");
  assert.equal(defaultNavigationOrder[index + 1], "business.manager_initiatives");
  // A menu order saved before the contour existed gains the section after its default neighbour, not at the end.
  const saved = defaultNavigationOrder.filter((item) => item !== "business.manager_initiatives").reverse();
  const reconciled = reconcileNavigationOrder(saved);
  assert.equal(reconciled.length, defaultNavigationOrder.length);
  const position = reconciled.indexOf("business.manager_initiatives");
  assert.equal(reconciled[position - 1], "business.collegium_initiatives");
  assert.equal(reconciled.indexOf("business.collegium_initiatives") + 1, position);
});

test("subtitles name the body of the contour; the collegium texts stay exactly as before", () => {
  const collegium = initiativeContourLabels.collegium;
  assert.equal(collegium.statuses.on_agenda, "В повестке Коллегии");
  assert.equal(collegium.fields.requestedDecision, "Что требуется от Коллегии");
  assert.equal(collegium.passportFields.draftDecision, "Проект решения Коллегии или Совета директоров");
  assert.equal(collegium.agendaEvents.meeting_decision, "Решение Коллегии по протоколу");
  assert.equal(collegium.agendaEvents.assignment_created, "Создано поручение Коллегии");
  assert.equal(collegium.stages.collegium, "Рассмотрение Коллегией и СД");

  const managers = initiativeContourLabels.managers;
  assert.equal(managers.statuses.on_agenda, "В повестке Управленцев");
  assert.equal(managers.fields.requestedDecision, "Что требуется от Управленцев");
  assert.equal(managers.passportFields.draftDecision, "Проект решения Управленцев или Совета директоров");
  assert.equal(managers.agendaEvents.meeting_decision, "Решение Управленцев по протоколу");
  assert.equal(managers.agendaEvents.assignment_created, "Создано поручение генерального директора");
  // Задача 154: the chair's decision without a meeting names no body, so both contours share it.
  assert.equal(managers.agendaEvents.direct_acceptance, "Принята председателем без заседания");
  assert.equal(collegium.agendaEvents.direct_acceptance, managers.agendaEvents.direct_acceptance);
  assert.equal(managers.stages.collegium, "Рассмотрение Управленцами и СД");
  // Everything not naming the body is shared.
  assert.equal(managers.statuses.draft, collegium.statuses.draft);
});

function profileOf(userId: string, contourId: InitiativeContourId, level: CollegiumInitiativeAccess): ServerUserProfile {
  const contour = initiativeContours[contourId];
  return {
    userId,
    displayName: `Пользователь ${userId}`,
    accountType: "business_owner",
    activeAccess: {
      accountId: `access-${userId}`,
      accountType: "business_owner",
      position: "custom",
      positionDisplayName: "Должность",
      displayName: `Пользователь ${userId}`,
      scope: { kind: "organization" },
      capabilities: level === "none" ? [] : resolveInitiativeCapabilities(contourId, level),
      navigationItems: level === "none" ? [] : [contour.navigationItem],
      issuedAt: "2026-10-05T00:00:00.000Z",
    },
    receivedAt: "2026-10-05T00:00:00.000Z",
  };
}

test("capabilities of one contour grant nothing in the other (pure checks)", () => {
  const none = { canView: false, canParticipate: false, canManage: false, canApprove: false };
  const everything = { canView: true, canParticipate: true, canManage: true, canApprove: true };
  assert.deepEqual(collegiumInitiativePermissions("managers", profileOf("u", "collegium", "chair")), none);
  assert.deepEqual(collegiumInitiativePermissions("collegium", profileOf("u", "managers", "chair")), none);
  assert.deepEqual(collegiumInitiativePermissions("collegium", profileOf("u", "collegium", "chair")), everything);
  assert.deepEqual(collegiumInitiativePermissions("managers", profileOf("u", "managers", "chair")), everything);
  assert.deepEqual(collegiumInitiativePermissions("managers", profileOf("u", "managers", "participant")), { ...none, canView: true, canParticipate: true });

  const submitted = { createdByUserId: "author", card: { initiatorId: "", ownerId: "" }, workflow: { submittedAt: "2026-10-01T00:00:00.000Z" }, status: "ready" } as unknown as CollegiumInitiative;
  assert.equal(canViewCollegiumInitiative("managers", submitted, profileOf("u", "collegium", "chair")), false);
  assert.equal(canViewCollegiumInitiative("managers", submitted, profileOf("u", "managers", "view")), true);
  assert.equal(resolveCollegiumInitiativeAccess("collegium", submitted, profileOf("u", "managers", "chair")).visible, false);
  // The tab is the contour's own: a tab and capabilities of the other contour change nothing either way.
  const both = profileOf("u", "collegium", "view");
  both.activeAccess.capabilities.push(...resolveInitiativeCapabilities("managers", "chair"));
  both.activeAccess.navigationItems.push("business.manager_initiatives");
  assert.equal(readInitiativeAccess("collegium", both.activeAccess.capabilities, both.activeAccess.navigationItems), "view");
  assert.equal(readInitiativeAccess("managers", both.activeAccess.capabilities, both.activeAccess.navigationItems), "chair");
});

test("position levels are cumulative per contour, mandatory and independent of each other", () => {
  const tabs = ["business.collegium_initiatives", "business.manager_initiatives"] as const;
  const levels: CollegiumInitiativeAccess[] = ["view", "participant", "secretary", "chair"];
  for (const managerLevel of levels) {
    for (const collegiumLevel of levels) {
      const capabilities = resolveCapabilitiesForPosition("custom", [...tabs], "none", {
        collegiumInitiativeAccess: collegiumLevel,
        managerInitiativeAccess: managerLevel,
        directorAssignmentAccess: "none",
      });
      // Reading the stored capabilities back gives the same levels: nothing is demoted by an edit.
      assert.deepEqual(readInitiativePositionAccess(capabilities, tabs), {
        collegiumInitiativeAccess: collegiumLevel,
        managerInitiativeAccess: managerLevel,
      });
    }
  }
  const managersOnly = resolveCapabilitiesForPosition("custom", ["business.manager_initiatives"], "none", {
    collegiumInitiativeAccess: "chair",
    managerInitiativeAccess: "secretary",
    directorAssignmentAccess: "none",
  });
  assert.deepEqual(managersOnly, [
    "business.view_manager_initiatives",
    "business.participate_manager_initiatives",
    "business.manage_manager_initiatives",
  ]);
  // A bare tab never grants less than view; a level without the tab grants nothing.
  assert.deepEqual(resolveCapabilitiesForPosition("custom", ["business.manager_initiatives"], "none", {
    collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none",
  }), ["business.view_manager_initiatives"]);
  assert.deepEqual(resolveCapabilitiesForPosition("custom", [], "none", {
    collegiumInitiativeAccess: "none", managerInitiativeAccess: "chair", directorAssignmentAccess: "none",
  }), []);
  assert.deepEqual(readInitiativePositionAccess([], []), { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none" });
  // The tab, the maximum preview and the per-level preview all use the contour's own capabilities.
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.manager_initiatives"]), ["business.view_manager_initiatives"]);
  assert.deepEqual(resolveMaximumCapabilitiesForNavigation("business.manager_initiatives"), resolveInitiativeCapabilities("managers", "chair"));
  assert.deepEqual(resolveCapabilitiesForNavigationLevel("business.manager_initiatives", "participant"), resolveInitiativeCapabilities("managers", "participant"));
});

test("the managers mailing type belongs to the managers section only", () => {
  const instance = ["business.manager_initiatives"] as const;
  assert.deepEqual(readInstanceNotificationTypes(instance).map(({ id }) => id), ["manager_initiatives"]);
  assert.deepEqual(readInstanceNotificationTypes(["business.collegium_initiatives"]).map(({ id }) => id), ["collegium_initiatives"]);
  // The API of a contour exists only where its own section is present (задача 147 gate).
  const paths = initiativeContours.managers.apiPaths;
  for (const path of Object.values(paths)) {
    assert.equal(isInstanceApiPath(instance, `${path}/x`), true, path);
    assert.equal(isInstanceApiPath(["business.collegium_initiatives"], `${path}/x`), false, path);
  }
  for (const path of Object.values(initiativeContours.collegium.apiPaths)) {
    assert.equal(isInstanceApiPath(instance, path), false, path);
    assert.equal(isInstanceApiPath(["business.collegium_initiatives"], path), true, path);
  }
  assert.equal(isInstanceApiPath(["business.overview"], paths.initiatives), false);
});

const reference: CollegiumReference = {
  direction: [{ code: "production", label: "Производство" }],
  effect_type: [{ code: "cost_saving", label: "Экономия затрат" }],
  risk_level: [{ code: "medium", label: "Средний", significant: false }],
  site: [],
  kpi: [],
};

function harness(contourId: InitiativeContourId) {
  const people: CollegiumPerson[] = ["author", "owner", "secretary", "chair"].map((userId) => ({
    id: `account:${userId}`, displayName: userId, position: "Участник", hasInitiativesTab: true,
  }));
  const memory = createCollegiumMemoryRepository({ contourId, reference, people });
  const auditEvents: AuditEventDraft[] = [];
  const shared = {
    repository: memory.repository,
    transaction: { async run<T>(operation: () => Promise<T>) { return operation(); } },
    audit: { async record(event: AuditEventDraft) { auditEvents.push(event); }, async listReport() { throw new Error("not used"); } },
    now: () => new Date("2026-10-05T09:00:00.000Z"),
  };
  return {
    memory,
    auditEvents,
    shared,
    initiatives: createCollegiumInitiativesService(shared),
    meetings: createCollegiumMeetingsService(shared),
  };
}

const rejects403 = (error: unknown) => error instanceof CollegiumInitiativeError && error.status === 403;

test("each contour service checks only its own capabilities, numbers its own series and audits under its own codes", async () => {
  const collegium = harness("collegium");
  const managers = harness("managers");
  assert.equal(collegium.initiatives.contourId, "collegium");
  assert.equal(managers.initiatives.contourId, "managers");

  // Collegium rights do nothing in the managers service, and the other way round.
  await assert.rejects(managers.initiatives.list(profileOf("author", "collegium", "chair")), (error) => rejects403(error) && /Инициативы Управленцев недоступны\./u.test((error as Error).message));
  await assert.rejects(collegium.initiatives.list(profileOf("author", "managers", "chair")), (error) => rejects403(error) && /Инициативы Коллегии недоступны\./u.test((error as Error).message));
  await assert.rejects(managers.initiatives.create(profileOf("author", "collegium", "chair"), { card: { title: "Идея" } }), rejects403);
  await assert.rejects(managers.meetings.list(profileOf("author", "collegium", "chair")), (error) => rejects403(error) && /Заседания Управленцев недоступны\./u.test((error as Error).message));
  await assert.rejects(collegium.meetings.list(profileOf("author", "managers", "chair")), (error) => rejects403(error) && /Заседания Коллегии недоступны\./u.test((error as Error).message));
  await assert.rejects(managers.initiatives.create(profileOf("author", "managers", "view"), { card: { title: "Идея" } }), (error) => rejects403(error) && /участник Инициатив Управленцев/u.test((error as Error).message));
  await assert.rejects(collegium.initiatives.create(profileOf("author", "collegium", "view"), { card: { title: "Идея" } }), (error) => rejects403(error) && /участник Коллегии/u.test((error as Error).message));

  const first = await managers.initiatives.create(profileOf("author", "managers", "participant"), { card: { title: "Идея Управленцев" } });
  const second = await managers.initiatives.create(profileOf("author", "managers", "participant"), { card: { title: "Вторая" } });
  const other = await collegium.initiatives.create(profileOf("author", "collegium", "participant"), { card: { title: "Идея Коллегии" } });
  assert.deepEqual([first.number, second.number, other.number], ["ИУ-2026-0001", "ИУ-2026-0002", "И-2026-0001"]);
  assert.equal(managers.auditEvents[0].action, "manager_initiative.create");
  assert.equal(managers.auditEvents[0].targetType, "manager_initiative");
  assert.equal(collegium.auditEvents[0].action, "collegium_initiative.create");
  assert.equal(collegium.auditEvents[0].targetType, "collegium_initiative");

  // The data of the contours never mix: a read by id of the other contour is not found.
  assert.equal((await managers.initiatives.list(profileOf("author", "managers", "participant"))).initiatives.length, 2);
  assert.equal((await collegium.initiatives.list(profileOf("author", "collegium", "participant"))).initiatives.length, 1);
  await assert.rejects(
    managers.initiatives.read(profileOf("author", "managers", "participant"), other.id),
    (error) => error instanceof CollegiumInitiativeError && error.status === 404,
  );

  // Meetings: own number series (УЗ- / КЗ-) and own audit codes.
  const meetingInput = { meetingDate: "2026-10-12", meetingTime: "10:00", format: "mixed", location: "Зал", participantIds: [], absentIds: [], quorumNote: "" };
  const managerMeeting = await managers.meetings.create(profileOf("secretary", "managers", "secretary"), meetingInput);
  const collegiumMeeting = await collegium.meetings.create(profileOf("secretary", "collegium", "secretary"), meetingInput);
  assert.deepEqual([managerMeeting.number, collegiumMeeting.number], ["УЗ-2026-01", "КЗ-2026-01"]);
  assert.equal(managers.auditEvents.at(-1)?.action, "manager_initiative_meeting.create");
  assert.equal(managers.auditEvents.at(-1)?.targetType, "manager_initiative_meeting");
  assert.equal(collegium.auditEvents.at(-1)?.action, "collegium_meeting.create");
  await assert.rejects(managers.meetings.read(profileOf("secretary", "managers", "secretary"), collegiumMeeting.id), (error) => (error as { status?: number }).status === 404);
  await assert.rejects(managers.meetings.cancel(profileOf("author", "managers", "participant"), managerMeeting.id, { revision: 1, comment: "Отмена" }), (error) => rejects403(error) && /секретарь или председатель Управленцев\./u.test((error as Error).message));
  await assert.rejects(managers.meetings.approveProtocol(profileOf("secretary", "managers", "secretary"), managerMeeting.id, { revision: 1 }), (error) => rejects403(error) && /Протокол утверждает председатель Управленцев\./u.test((error as Error).message));
});

test("settings and reference of a contour write their own audit codes and speak of their own body", async () => {
  const audits: AuditEventDraft[] = [];
  const stored = { revision: 1, updatedByDisplayName: "", updatedAt: "" };
  const make = (contourId: InitiativeContourId) => createCollegiumSettingsService({
    repository: {
      contourId,
      async listReference() { return reference; },
      async readSettings() { return { oneTimeCostThreshold: "", capexThreshold: "", paybackNormMonths: "", discountRatePercent: "", criticalImportance: [], ...stored }; },
      async updateSettings() { return true; },
      async insertReference() {},
      async updateReference() {},
      async reorderReference() {},
    } as never,
    transaction: { async run<T>(operation: () => Promise<T>) { return operation(); } },
    audit: { async record(event: AuditEventDraft) { audits.push(event); }, async listReport() { throw new Error("not used"); } },
  });
  const managers = make("managers");
  await assert.rejects(managers.read(profileOf("u", "collegium", "chair")), (error) => rejects403(error) && /Настройки Управленцев доступны секретарю и председателю\./u.test((error as Error).message));
  await assert.rejects(managers.updateSettings(profileOf("u", "managers", "secretary"), { revision: 1, settings: {} }), (error) => rejects403(error) && /председатель Управленцев\./u.test((error as Error).message));
  await managers.createReference(profileOf("u", "managers", "secretary"), { kind: "direction", label: "Новое" });
  await managers.updateSettings(profileOf("u", "managers", "chair"), { revision: 1, settings: { paybackNormMonths: "12" } });
  assert.deepEqual(audits.map(({ action, targetType, summary }) => [action, targetType, summary]), [
    ["manager_initiative_reference.create", "manager_initiative_settings", "Добавлено значение справочника Управленцев"],
    ["manager_initiative_settings.update", "manager_initiative_settings", "Изменены настройки Инициатив Управленцев"],
  ]);
  audits.length = 0;
  await make("collegium").createReference(profileOf("u", "collegium", "secretary"), { kind: "direction", label: "Новое" });
  assert.deepEqual(audits.map(({ action, targetType, summary }) => [action, targetType, summary]), [
    ["collegium_reference.create", "collegium_settings", "Добавлено значение справочника Коллегии"],
  ]);
});

const meetingFixture = {
  id: "m", number: "УЗ-2026-01", status: "planned", revision: 1, meetingDate: "2026-10-12", meetingTime: "10:00",
  format: "in_person", location: "", participantIds: [], absentIds: [], quorumNote: "", items: [],
  protocol: { text: "" }, createdByDisplayName: "x", createdAt: "", updatedAt: "",
} as unknown as CollegiumMeeting;

test("protocol, decision, notification and reminder texts follow the contour", async () => {
  assert.match(buildCollegiumProtocolDraft("managers", meetingFixture, () => "").split("\n")[0], /^ПРОТОКОЛ заседания Управленцев № УЗ-2026-01$/u);
  assert.match(buildCollegiumProtocolDraft("collegium", { ...meetingFixture, number: "КЗ-2026-01" }, () => "").split("\n")[0], /^ПРОТОКОЛ заседания Коллегии № КЗ-2026-01$/u);
  assert.throws(() => readCollegiumItemDecision("managers", { decision: "none" }, "2026-10-05"), /Выберите решение Управленцев\./u);
  assert.throws(() => readCollegiumItemDecision("collegium", { decision: "none" }, "2026-10-05"), /Выберите решение Коллегии\./u);

  const initiative = {
    id: "i-1", number: "ИУ-2026-0001", status: "ready", revision: 1, createdByUserId: "a",
    card: { title: "Идея", initiatorId: "account:author", ownerId: "account:owner", executorId: "", risks: [], requestedDecision: "" },
    workflow: {},
  } as unknown as CollegiumInitiative;
  assert.equal(buildSubmittedNotification("managers", initiative, "a").audienceCapability, "business.manage_manager_initiatives");
  assert.equal(buildSubmittedNotification("collegium", initiative, "a").audienceCapability, "business.manage_collegium_initiatives");
  assert.match(buildAgendaNotification("managers", initiative, meetingFixture, "", "a").lines[1], /^Включена в повестку заседания Управленцев УЗ-2026-01 12\.10\.2026 в 10:00\.$/u);
  assert.match(buildAgendaNotification("collegium", initiative, meetingFixture, "", "a").lines[1], /заседания Коллегии /u);
  assert.equal(buildAssignmentCreatedNotification("managers", initiative, "ГД-5", "a").lines[1], "По инициативе создано поручение генерального директора ГД-5.");
  assert.equal(buildAssignmentCreatedNotification("collegium", initiative, "К-5", "a").lines[1], "По инициативе создано поручение Коллегии К-5.");
  const approved = { ...meetingFixture, participantIds: ["account:chair"], items: [{ order: 1, initiativeNumber: "ИУ-2026-0001", initiativeId: "i-1", speakerId: "", snapshot: { card: initiative.card }, decision: { decision: "pilot", responsibleIds: [] } }] } as unknown as CollegiumMeeting;
  assert.equal(buildProtocolNotifications("managers", approved, "a")[0].subject, "Утверждён протокол заседания Управленцев УЗ-2026-01");

  // Reminders escalate to the chair of their own contour.
  const reminders = listCollegiumReminders({
    contourId: "managers", today: "2026-10-12",
    initiatives: [{ ...initiative, status: "in_progress" } as CollegiumInitiative], meetings: [],
    assignments: [{ id: "a-1", number: "ГД-1", status: "in_progress", currentOccurrenceDate: "2026-10-09", sourceInitiativeId: "i-1" } as never],
  });
  assert.deepEqual(reminders.map(({ kind, audienceCapability }) => [kind, audienceCapability]), [["escalation", "business.approve_manager_initiatives"]]);

  // The admission gaps name the body of the contour.
  assert.ok(listCollegiumAdmissionGaps("managers", initiative.card as never, new Map()).includes("Что требуется от Управленцев"));
  assert.ok(listCollegiumAdmissionGaps("collegium", initiative.card as never, new Map()).includes("Что требуется от Коллегии"));
});

test("exports are titled with the body of the contour", async () => {
  const subject = {
    id: "i-1", number: "ИУ-2026-0001", status: "on_agenda", revision: 1, createdByUserId: "a", createdAt: "2026-10-05T09:00:00.000Z", updatedAt: "2026-10-05T09:00:00.000Z",
    card: { title: "Идея", directionLabel: "", effectTypeLabels: [], initiatorId: "", ownerId: "", executorId: "", executionControllerId: "", effectControllerId: "", risks: [], expectedEffectAmount: "", oneTimeCostAmount: "", recurringCostAmount: "", capexAmount: "" },
    workflow: {},
  } as unknown as CollegiumInitiative;
  const read = (contourId: InitiativeContourId) => readXlsxWorkbook(buildCollegiumRegistryXlsx(contourId, [subject], () => "", new Set()))[0];
  const managers = read("managers");
  assert.equal(managers.name, "Инициативы Управленцев");
  assert.ok(managers.rows[0].some((cell) => cell?.text === "Решение Управленцев"));
  assert.equal(managers.rows[1][managers.rows[0].findIndex((cell) => cell?.text === "Статус")]?.text, "В повестке Управленцев");
  const collegium = read("collegium");
  assert.equal(collegium.name, "Инициативы Коллегии");
  assert.ok(collegium.rows[0].some((cell) => cell?.text === "Решение Коллегии"));
  assert.equal(collegium.rows[1][collegium.rows[0].findIndex((cell) => cell?.text === "Статус")]?.text, "В повестке Коллегии");
  const pdf = await renderCollegiumProtocolPdf("managers", meetingFixture);
  assert.equal(pdf.subarray(0, 5).toString("latin1"), "%PDF-");
});

test("delivery and reminders use the viewers, chairs and mailing type of their contour", async () => {
  const asked: string[] = [];
  const sent: string[] = [];
  await deliverCollegiumNotifications({
    contourId: "managers",
    notifications: [{ subject: "ИУ-1: на оценке", lines: ["Оценка"], userIds: [], audienceCapability: "business.manage_manager_initiatives", actorUserId: "author" }],
    people: { async listUserIdsWithCapability(capability) { asked.push(capability); return ["secretary"]; } },
    notificationSettings: {
      async listDeliveryRecipients(type) {
        asked.push(type);
        return [{ userId: "secretary", position: "p", email: "secretary@example.com" }];
      },
    },
    emailService: { async sendTextNotification(to, subject) { sent.push(`${to[0]}:${subject}`); } },
    maxService: { async sendTextNotification() {} },
  });
  assert.deepEqual(asked, ["business.view_manager_initiatives", "manager_initiatives", "business.manage_manager_initiatives"]);
  assert.deepEqual(sent, ["secretary@example.com:ИУ-1: на оценке"]);

  const runnerAsked: string[] = [];
  const initiative = { id: "i-1", number: "ИУ-1", status: "in_progress", card: { title: "Идея", ownerId: "account:owner" }, workflow: {} } as unknown as CollegiumInitiative;
  const runner = createCollegiumReminderRunner({
    repository: {
      contourId: "managers",
      async list() { return [initiative]; },
      async listMeetings() { return []; },
      async listUserIdsWithCapability(capability: string) { runnerAsked.push(capability); return ["owner", "chair"]; },
      async claimReminder() { return true; },
      async completeReminder() {},
    },
    assignments: { async listWithInitiativeLink() { return [{ id: "a-1", number: "ГД-1", status: "in_progress", currentOccurrenceDate: "2026-10-09", sourceInitiativeId: "i-1" } as never]; } },
    notificationSettings: { async listDeliveryRecipients(type) { runnerAsked.push(type); return [{ userId: "chair", position: "p", email: "chair@example.com" }]; } },
    sendEmail: async (recipient) => { sent.push(`reminder:${recipient}`); },
    now: () => new Date("2026-10-12T07:00:00.000Z"),
  });
  await runner.run();
  assert.deepEqual(runnerAsked, ["business.view_manager_initiatives", "manager_initiatives", "business.approve_manager_initiatives"]);
  assert.ok(sent.includes("reminder:chair@example.com"));
});

test("service sources of another contour are rejected when the service is built", async () => {
  const { assertInitiativeContourSources } = await import("./collegiumInitiative.js");

  assert.doesNotThrow(() => assertInitiativeContourSources("managers", {
    settings: { contourId: "managers" },
    effectGroups: { contourId: "managers" },
    assignments: { registryId: "director" },
  }));
  // Test doubles without an owner are not checked.
  assert.doesNotThrow(() => assertInitiativeContourSources("managers", { settings: {}, assignments: {} }));
  assert.throws(() => assertInitiativeContourSources("managers", { settings: { contourId: "collegium" } }));
  assert.throws(() => assertInitiativeContourSources("collegium", { effectGroups: { contourId: "managers" } }));
  // Initiatives of the managers contour create assignments only in the director registry.
  assert.throws(() => assertInitiativeContourSources("managers", { assignments: { registryId: "collegium" } }));
  assert.throws(() => assertInitiativeContourSources("collegium", { assignments: { registryId: "director" } }));
});
