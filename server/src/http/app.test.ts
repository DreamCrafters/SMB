import { TableLayoutConflictError, type TableLayoutsRepository } from "../repositories/tableLayoutsRepository.js";
import { IncidentLocationAlreadyExistsError, type IncidentLocationsRepository } from "../repositories/incidentLocationsRepository.js";
import type { SiteIncidentLocation } from "../domain/incidentLocations.js";
import {
  DispatcherEquipmentAlreadyExistsError,
  DispatcherEquipmentPlacementError,
  type DispatcherEquipmentRepository,
} from "../repositories/dispatcherEquipmentRepository.js";
import { dispatcherEquipmentKey, type DispatcherEquipmentItem } from "../contracts/dispatcherEquipment.js";
import {
  ProductWarehouseConflictError,
  ProductWarehouseForbiddenError,
  ProductWarehouseItemNotFoundError,
  ProductWarehouseShortageError,
  type ProductWarehouseRepository,
} from "../repositories/productWarehouseRepository.js";
import type {
  ProductWarehouseItem,
  ProductWarehouseMovement,
  ProductWarehouseReservation,
  ProductWarehouseResponse,
} from "../contracts/productWarehouse.js";
import type { TableLayout } from "../contracts/tableLayouts.js";
import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";
import type { ServerConfig } from "../config/env.js";
import type {
  AccountType,
  AuthSessionService,
  ServerUserProfile,
} from "../domain/auth.js";
import { defaultCapabilitiesByAccountType } from "../domain/auth.js";
import { resolveCapabilitiesForPosition } from "../domain/accountAccessConfiguration.js";
import { RootAdminMutationRequiredError } from "../domain/adminAccountProtection.js";
import type { DispatcherSubmissionsRepository } from "../repositories/dispatcherSubmissionsRepository.js";
import type { AdminDatabaseRepository } from "../repositories/adminDatabaseRepository.js";
import { AdminDatabaseRowMutationError } from "../repositories/adminDatabaseRepository.js";
import {
  ArchivedAccountLoginStatusError,
  AccountLoginAlreadyExistsError,
  type AccountsRepository,
} from "../repositories/accountsRepository.js";
import type {
  DispatcherSubmission,
  ValidatedDispatcherSubmissionDraft,
} from "../domain/dispatcherSubmission.js";
import type {
  DispatcherReferenceDataSource,
  BankVolumeReferenceDataSource,
  LaboratoryReferenceDataSource,
  NotificationRecipients,
} from "../integrations/googleSheetsReference.js";
import type { ProductionBrandsDataSource } from "../domain/productionBrandsDataSource.js";
import type { EmailNotificationService } from "../integrations/emailNotifications.js";
import type { MaxNotificationService } from "../integrations/maxNotifications.js";
import { buildDispatcherNotificationText } from "../integrations/dispatcherNotifications.js";
import type { DispatcherSpreadsheetImportService } from "../integrations/dispatcherSpreadsheetImport.js";
import type { AuditRepository } from "../repositories/auditRepository.js";
import type { ProductBrandsRepository } from "../repositories/productBrandsRepository.js";
import type { DatabaseTransactionRunner } from "../db/transactionContext.js";
import {
  productionSnapshotConfirmation,
  type ProductionDatabaseSnapshotService,
} from "../db/productionSnapshot.js";
import type {
  ProductionPlanRevision,
  ProductionPlansRepository,
} from "../repositories/productionPlansRepository.js";
import type {
  RefractoryReportRevision,
  RefractoryReportsRepository,
} from "../repositories/refractoryReportsRepository.js";
import type { RefractoryFiringPayload } from "../domain/refractoryReport.js";
import {
  RefractoryWagonNumberAlreadyExistsError,
  type RefractoryWagonsRepository,
} from "../repositories/refractoryWagonsRepository.js";
import type { RefractoryWagonRecord } from "../contracts/refractoryWagons.js";
import {
  RefractoryWagonInspectionNotAllowedError,
  type RefractoryWagonInspectionsRepository,
} from "../repositories/refractoryWagonInspectionsRepository.js";
import type { LaboratoryResultsRepository } from "../repositories/laboratoryResultsRepository.js";
import type { LaboratoryBankAssignmentsRepository } from "../repositories/laboratoryBankAssignmentsRepository.js";
import type { RotaryKiln2FiringJournalRepository } from "../repositories/rotaryKiln2FiringJournalRepository.js";
import type { LaboratorySampleRegistrationJournalRepository } from "../repositories/laboratorySampleRegistrationJournalRepository.js";
import { LaboratorySampleRegistrationTransmissionUnavailableError } from "../repositories/laboratorySampleRegistrationJournalRepository.js";
import {
  LaboratoryChemicalAnalysisSampleUnavailableError,
  type LaboratoryChemicalAnalysisJournalRepository,
} from "../repositories/laboratoryChemicalAnalysisJournalRepository.js";
import type { LaboratoryChemicalAnalysisSampleOption } from "../contracts/laboratoryChemicalAnalysisJournal.js";
import type { LaboratoryUnshapedProductSampleJournalRepository } from "../repositories/laboratoryUnshapedProductSampleJournalRepository.js";
import type { LaboratoryRawMaterialQualityJournalRepository } from "../repositories/laboratoryRawMaterialQualityJournalRepository.js";
import type { LaboratoryRawMaterialWarehouseRepository } from "../repositories/laboratoryRawMaterialWarehouseRepository.js";
import type { RawMaterialNomenclatureRepository } from "../repositories/rawMaterialNomenclatureRepository.js";
import type { RawMaterialNomenclatureRecord } from "../contracts/rawMaterialNomenclature.js";
import {
  LaboratoryGreenProductQualityWagonBrandMismatchError,
  LaboratoryGreenProductQualityWagonUnavailableError,
  type LaboratoryGreenProductQualityJournalRepository,
} from "../repositories/laboratoryGreenProductQualityJournalRepository.js";
import type {
  BoardAssignment,
  BoardAssignmentCompletion,
  BoardAssignmentCompletionSummary,
  BoardAssignmentFilters,
  BoardAssignmentsRepository,
} from "../repositories/boardAssignmentsRepository.js";
import type { NotificationSettingsRepository } from "../repositories/notificationSettingsRepository.js";
import type { DirectorAssignment } from "../contracts/directorAssignments.js";
import type {
  NavigationOrderRepository,
  NavigationSettings,
} from "../repositories/navigationOrderRepository.js";
import { defaultNavigationOrder } from "../domain/navigationOrder.js";
import type { RefractoryCoshPayload } from "../domain/refractoryReport.js";
import type {
  Warehouse1cRepository,
  Warehouse1cStockReportImport,
  Warehouse1cUploadRecord,
} from "../repositories/warehouse1cRepository.js";
import {
  buildStockReportWorkbookFile,
  buildUnknownStructureWorkbookFile,
} from "../integrations/warehouse1cReportFixtures.js";
import { createWarehouse1cReportsFolderReader } from "../integrations/warehouse1cReportsFolder.js";
import { maxWarehouse1cReportBytes } from "../services/warehouse1cReportImport.js";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RailwayWagonsRepository } from "../repositories/railwayWagonsRepository.js";
import type { RailwayReferenceRepository } from "../repositories/railwayReferenceRepository.js";
import type { RailwayWagonOrder } from "../contracts/railwayWagons.js";
import { createApiServer } from "./app.js";
import {
  Warehouse1cBrandMatchBrandNotFoundError,
  Warehouse1cBrandMatchTakenError,
  type Warehouse1cBrandMatchRepository,
} from "../repositories/warehouse1cBrandMatchRepository.js";
import type {
  Warehouse1cBrandMatchesResponse,
  Warehouse1cComparisonResponse,
} from "../contracts/warehouse1cComparison.js";
import { createDirectorAssignmentsService } from "../domain/directorAssignmentsService.js";
import type { CollegiumInitiativesService } from "../domain/collegiumInitiativesService.js";
import type { CollegiumMeetingsService } from "../domain/collegiumMeetingsService.js";
import type { CollegiumSettingsService } from "../domain/collegiumSettingsService.js";
import { CollegiumInitiativeError } from "../domain/collegiumInitiative.js";
import { createCollegiumInitiativesService } from "../domain/collegiumInitiativesService.js";
import { createCollegiumMeetingsService } from "../domain/collegiumMeetingsService.js";
import { createCollegiumSettingsService } from "../domain/collegiumSettingsService.js";
import { createCollegiumMemoryRepository } from "../domain/testing/collegiumMemoryRepository.js";
import { initiativeContours, resolveInitiativeCapabilities, type InitiativeContourId } from "../contracts/collegiumInitiatives.js";
import type { InitiativeModules } from "./app.js";
import { buildCollegiumDashboard } from "../domain/collegiumDashboard.js";
import type { DirectorAssignmentsRepository } from "../repositories/directorAssignmentsRepository.js";


const config: ServerConfig = {
  directorAssignmentRemindersEnabled: false,
  collegiumRemindersEnabled: false,
  appEnv: "test",
  port: 0,
  databaseUrl: "mysql://unused:unused@127.0.0.1:3306/unused",
  productionSnapshot: {
    enabled: false,
  },
  corsOrigins: [
    "http://frontend.test",
    "https://smb-*-artemi-z-s-projects.vercel.app",
  ],
  runMigrationsOnStart: false,
  devAccessEnabled: true,
  warehouse1cIntegration: {},
  databaseBackup: { enabled: false },
  session: {
    cookieName: "smb_test_session",
    ttlHours: 12,
  },
  googleSheetsReference: {
    url: "https://docs.google.com/spreadsheets/d/test/edit?gid=0#gid=0",
    responsibleColumn: "Ответственный за регистрацию",
    locationColumn: "Места (цех/участок)",
    notificationEmailColumns: [
      "Адресаты по инцидентам и оборуджованию (емейлы)",
    ],
    maxUserIdColumns: [
      "Чаты пользователей",
    ],
    visitorNotificationEmailColumns: [
      "Адресаты по посетителям (емейлы)",
    ],
    visitorMaxUserIdColumns: [
      "Адресаты по посетителям (МАКС)",
    ],
    cacheTtlMs: 300_000,
    authMode: "public_csv",
  },
  emailNotifications: {
    enabled: false,
    from: "",
    subjectPrefix: "SMB Monitor",
    smtpPort: 587,
    smtpSecure: false,
  },
  maxNotifications: {
    enabled: false,
    apiBaseUrl: "https://platform-api2.max.ru",
    recipientIdType: "user_id",
    subjectPrefix: "SMB Monitor",
  },
};

const productionConfig: ServerConfig = {
  ...config,
  appEnv: "production",
  devAccessEnabled: false,
  corsOrigins: ["https://smb.aonmou.ru"],
  session: {
    cookieName: "smb_session",
    ttlHours: 12,
  },
};

const dispatcherSubmissions: DispatcherSubmissionsRepository = {
  async create(value, submittedByAccountId) {
    return {
      id: "submission-id",
      formId: value.draft.formId,
      formTitle: "Оборудование",
      payload: value.draft.payload,
      summary: value.summary,
      status: "received",
      submittedByAccountId,
      submittedAt: "2026-06-18T00:00:00.000Z",
      receivedAt: "2026-06-18T00:00:01.000Z",
    };
  },
  async recordEquipmentReportRevision() {
    // The default test repository does not need revision assertions.
  },
  async listLatest() {
    return [];
  },
  async readSummary() {
    return {
      total: 0,
      byForm: [],
    };
  },
};

test("dispatcher feed revalidates unchanged data but detects edits with the same ID", async () => {
  type FeedPayload = { submissions: { payload: { productionTons: string } }[] };
  const submission = await dispatcherSubmissions.create({
    draft: { formId: "equipment", payload: { productionTons: "12" } },
    summary: "Equipment report",
  }, "test-access");
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async listLatest(filters) {
      return filters?.formId === undefined ? [submission] : [];
    },
    async readSummary() {
      return { total: 1, byForm: [] };
    },
  };
  await withApiServer(async (baseUrl) => {
    const session = await createDevSession(baseUrl, "business_owner");
    const headers = { "X-SMB-Dev-Session": session };
    const url = `${baseUrl}/api/dispatcher/submissions`;
    const first = await fetch(url, { headers });
    assert.equal(first.status, 200);
    const etag = first.headers.get("etag");
    assert.ok(etag);
    const firstPayload = await first.json() as FeedPayload;
    assert.equal(firstPayload.submissions[0]!.payload.productionTons, "12");
    const repeated = await fetch(url, { headers: { ...headers, "If-None-Match": etag } });
    assert.equal(repeated.status, 304);
    assert.equal(await repeated.text(), "");
    const filtered = await fetch(`${url}?formId=incident`, {
      headers: { ...headers, "If-None-Match": etag },
    });
    assert.equal(filtered.status, 200);
    const filteredPayload = await filtered.json() as FeedPayload;
    assert.equal(filteredPayload.submissions.length, 0);
    submission.payload.productionTons = "19";
    const updated = await fetch(url, { headers: { ...headers, "If-None-Match": etag } });
    assert.equal(updated.status, 200);
    assert.notEqual(updated.headers.get("etag"), etag);
    const updatedPayload = await updated.json() as FeedPayload;
    assert.equal(updatedPayload.submissions[0]!.payload.productionTons, "19");
    const denied = await fetch(url, { headers: { "If-None-Match": etag } });
    assert.equal(denied.status, 401);
    const forbiddenSession = await createDevSession(baseUrl, "worker");
    const forbidden = await fetch(url, {
      headers: { "X-SMB-Dev-Session": forbiddenSession, "If-None-Match": etag },
    });
    assert.equal(forbidden.status, 403);
  }, repository);
});

const adminDatabaseTable = {
  name: "dispatcher_submissions",
  label: "Диспетчерские записи",
  rowCount: 1,
  primaryKey: ["id"],
  canDelete: true,
  canClear: true,
  canMerge: false,
  controls: {},
  columns: [
    {
      name: "summary",
      label: "Краткое описание",
      format: "text" as const,
      editable: true,
      multiline: true,
      nullable: false,
    },
  ],
};

const adminDatabase: AdminDatabaseRepository = {
  async listTables() {
    return [adminDatabaseTable];
  },
  async listRows() {
    return {
      table: adminDatabaseTable,
      rows: [
        {
          primaryKey: {
            id: "row-id",
          },
          values: {
            id: "row-id",
            summary: "saved",
          },
          editorFields: [
            {
              name: "summary",
              label: "Краткое описание",
              inputType: "textarea",
              required: true,
              options: [],
              value: "saved",
            },
          ],
        },
      ],
      mergeTargets: [],
      limit: 100,
      offset: 0,
    };
  },
  async updateRow() {
    // The default test repository does not need mutation assertions.
  },
  async mergeRows() {
    return {
      sourceLabel: "Исходная",
      targetLabel: "Целевая",
      updatedSubmissions: 0,
      combinedFacts: 0,
    };
  },
  async deleteRow() {
    // The default test repository does not need mutation assertions.
  },
  async clearTable() {
    return 0;
  },
};

const emptyReferenceDataSource: DispatcherReferenceDataSource = {
  async read() {
    return {
      incidentLocationOptions: [],
      incidentResponsibleOptions: [],
      notificationRecipients: {
        incidentAndEquipment: [],
        mechanicalDowntime: [],
        electricalDowntime: [],
        visitors: [],
      },
      maxNotificationRecipients: {
        incidentAndEquipment: [],
        mechanicalDowntime: [],
        electricalDowntime: [],
        visitors: [],
      },
      refractoryNotificationRecipients: [],
      refractoryMaxNotificationRecipients: [],
      refractoryReviewNotificationRecipients: [],
      refractoryReviewMaxNotificationRecipients: [],
    };
  },
};

const passthroughProductionBrands: ProductionBrandsDataSource = {
  async list() {
    return [];
  },
  async resolveReferences(references) {
    return { ok: true, references };
  },
};

const emptyRefractoryWagonFleet: Pick<
  RefractoryWagonsRepository,
  "listFleet" | "readFleetState" | "readLatestFleetAsOf" | "saveFleetRecord"
> = {
  async listFleet() {
    return [];
  },
  async readFleetState() {
    return undefined;
  },
  async readLatestFleetAsOf() {
    return null;
  },
  async saveFleetRecord() {
    return "wagon-fleet";
  },
};

const emptyRefractoryReports: RefractoryReportsRepository = {
  async submit() { throw new Error("not used"); },
  async listLatestForShift() { return []; },
  async listLatestApprovedCoshForDates() { return []; },
  async findLatestApprovedCoshBefore() { return undefined; },
  async listCoshMasterOptions() { return []; },
  async listPending() { return []; },
  async listRecentForSubmitter() { return []; },
  async review() { throw new Error("not used"); },
};

/** Оборудование тестового экземпляра: в коде списка нет, его отдаёт хранилище. */
const equipmentOptions = [
  "Пресс №1", "Пресс №2", "Пресс №3", "Пресс №4", "Пресс №5", "Пресс №6",
  "Бегуны №1", "Бегуны №2", "Бегуны №3", "Бегуны №4", "Бегуны №5", "Бегуны №6",
  "Дезинтегратор №2", "Сушильный №2", "Шаровая №1", "Шаровая №2",
];

/** In-memory list with the repository's placement and duplicate rules. */
function createTestDispatcherEquipment(
  names: readonly string[] = equipmentOptions,
  onChange: () => void = () => {},
): DispatcherEquipmentRepository & {
  items: () => DispatcherEquipmentItem[];
  restore: (snapshot: DispatcherEquipmentItem[]) => void;
} {
  let items: DispatcherEquipmentItem[] = names.map((name, index) => ({
    id: `equipment-${index + 1}`,
    name,
    addedByDisplayName: "Перенос списка оборудования",
    addedAt: "2026-12-05T08:00:00.000Z",
  }));
  let nextId = items.length + 1;
  return {
    items: () => items,
    restore: (snapshot) => { items = snapshot; },
    async list() { return items; },
    async add({ name, afterId, actor }) {
      onChange();
      if (items.some((item) => dispatcherEquipmentKey(item.name) === dispatcherEquipmentKey(name))) {
        throw new DispatcherEquipmentAlreadyExistsError();
      }
      const position = afterId === undefined
        ? items.length
        : afterId === null ? 0 : items.findIndex((item) => item.id === afterId) + 1;
      if (position === 0 && typeof afterId === "string") throw new DispatcherEquipmentPlacementError();
      const added = { id: `equipment-${nextId++}`, name, addedByDisplayName: actor.displayName, addedAt: "2026-12-05T09:00:00.000Z" };
      items = [...items.slice(0, position), added, ...items.slice(position)];
      return added;
    },
    async remove({ id }) {
      onChange();
      const found = items.find((item) => item.id === id);
      items = items.filter((item) => item.id !== id);
      return found;
    },
    async hasAnyRows() { return true; },
    async importInitial() { return { imported: 0 }; },
  };
}

function buildCompleteEquipmentReport(
  overrides: Record<string, Record<string, string>> = {},
) {
  return equipmentOptions.map((equipment, index) => ({
    reportDate: "2026-06-18",
    equipment,
    productionTons: String(index + 1),
    ...overrides[equipment],
  }));
}

const today = new Date();

const openVisitorSubmission = {
  id: "visitor-entry-id",
  formId: "visitor" as const,
  formTitle: "Вход посетителя",
  payload: {
    fio: "Visitor Name",
    organization: "External Org",
    entryAt: formatScriptDateTime(today),
  },
  summary: "Visitor Name",
  status: "received" as const,
  submittedByAccountId: "dispatcher-account",
  submittedAt: today.toISOString(),
  receivedAt: today.toISOString(),
};

const openIncidentSubmission = {
  id: "incident-id",
  formId: "incident" as const,
  formTitle: "Открытие инцидента",
  payload: {
    incidentNumber: "INC-2026-1",
    datetime: formatScriptDateTime(today),
    location: "Цех 1",
    incidentType: "Травма",
    criticality: "Высокий",
    description: "Повреждение ограждения",
  },
  summary: "INC-2026-1",
  status: "received" as const,
  submittedByAccountId: "dispatcher-account",
  submittedAt: today.toISOString(),
  receivedAt: today.toISOString(),
};

test("remote API returns an empty access profile without a dev session", async () => {
  await withApiServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/access/profile`, {
      headers: {
        Origin: "http://frontend.test",
      },
    });

    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      "http://frontend.test",
    );
    assert.deepEqual(await response.json(), { profile: null });
  });
});

test("remote API allows configured Vercel preview origin patterns", async () => {
  await withApiServer(async (baseUrl) => {
    const origin = "https://smb-14uw5huc0-artemi-z-s-projects.vercel.app";
    const response = await fetch(`${baseUrl}/health`, {
      headers: { Origin: origin },
    });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
  });
});

test("remote API does not allow unrelated Vercel origins", async () => {
  await withApiServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "https://other-project.vercel.app" },
    });

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  });
});

test("remote API allows dev access session DELETE preflight", async () => {
  await withApiServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/dev/access-session`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://frontend.test",
        "Access-Control-Request-Method": "DELETE",
        "Access-Control-Request-Headers": "Accept,X-SMB-Dev-Session",
      },
    });

    assert.equal(response.status, 204);
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      "http://frontend.test",
    );
    assert.match(
      response.headers.get("access-control-allow-methods") ?? "",
      /\bDELETE\b/,
    );
    assert.match(
      response.headers.get("access-control-allow-headers") ?? "",
      /\bX-SMB-Dev-Session\b/,
    );
    assert.match(
      response.headers.get("access-control-allow-headers") ?? "",
      /\bX-SMB-Account-Preview\b/,
    );
  });
});

test("business overview returns server-owned incident and laboratory counts", async () => {
  const history: DispatcherSubmission[] = [
    {
      id: "incident-1",
      formId: "incident" as const,
      formTitle: "Открытие инцидента",
      payload: {
        incidentNumber: "INC-2026-1",
        datetime: "03.07.2026 08:30",
      },
      summary: "INC-2026-1",
      status: "received" as const,
      submittedByAccountId: "dispatcher",
      submittedAt: "2026-07-03T05:30:00.000Z",
      receivedAt: "2026-07-03T05:30:00.000Z",
    },
    {
      id: "incident-close-1",
      formId: "incident_close" as const,
      formTitle: "Закрытие инцидента",
      payload: {
        incidentNumber: "INC-2026-1",
        closureDateTime: "04.07.2026 14:00",
      },
      summary: "INC-2026-1",
      status: "received" as const,
      submittedByAccountId: "dispatcher",
      submittedAt: "2026-07-04T11:00:00.000Z",
      receivedAt: "2026-07-04T11:00:00.000Z",
    },
    {
      id: "incident-2",
      formId: "incident" as const,
      formTitle: "Открытие инцидента",
      payload: {
        incidentNumber: "INC-2026-2",
        datetime: "23.07.2026 11:45",
      },
      summary: "INC-2026-2",
      status: "received" as const,
      submittedByAccountId: "dispatcher",
      submittedAt: "2026-07-23T08:45:00.000Z",
      receivedAt: "2026-07-23T08:45:00.000Z",
    },
  ];
  const overviewRepository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async listLatest(filters) {
      return history.filter((submission) =>
        filters?.formId === undefined || submission.formId === filters.formId
      );
    },
  };
  let requestedLaboratoryPeriod:
    | { monthStart: string; today: string }
    | undefined;
  const laboratoryResults: LaboratoryResultsRepository = {
    async create() {
      throw new Error("not used");
    },
    async list() {
      return [];
    },
    async readOverviewSummary(period) {
      requestedLaboratoryPeriod = period;
      return {
        monthTotal: 7,
        todayTotal: 2,
        sampled: { monthTotal: 11, todayTotal: 3 },
        chemicalAnalyses: { monthTotal: 9, todayTotal: 1 },
        rotaryKiln2Readings: { monthTotal: 24, todayTotal: 4 },
      };
    },
    async findById() {
      return undefined;
    },
  };
  const profile = buildProductionProfile("business_owner");

  await withApiServer(
    async (baseUrl) => {
      const unauthenticatedResponse = await fetch(
        `${baseUrl}/api/business/overview`,
      );
      const response = await fetch(`${baseUrl}/api/business/overview`, {
        headers: { Cookie: "smb_session=prod-session" },
      });

      assert.equal(unauthenticatedResponse.status, 401);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        period: {
          monthStart: "2026-07-01",
          today: "2026-07-23",
        },
        incidents: {
          monthTotal: 2,
          monthClosed: 1,
          todayTotal: 1,
          openNow: 1,
        },
        laboratory: {
          monthTotal: 7,
          todayTotal: 2,
          sampled: { monthTotal: 11, todayTotal: 3 },
          chemicalAnalyses: { monthTotal: 9, todayTotal: 1 },
          rotaryKiln2Readings: { monthTotal: 24, todayTotal: 4 },
        },
        receivedAt: "2026-07-23T12:00:00.000Z",
      });
      assert.deepEqual(requestedLaboratoryPeriod, {
        monthStart: "2026-07-01",
        today: "2026-07-23",
      });
    },
    overviewRepository,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    undefined,
    undefined,
    laboratoryResults,
    undefined,
    undefined,
    () => new Date("2026-07-23T12:00:00.000Z"),
  );
});

test("business overview adds assignment summaries only for full register readers", async () => {
  const laboratoryResults = {
    async readOverviewSummary() {
      return {
        monthTotal: 0,
        todayTotal: 0,
        sampled: { monthTotal: 0, todayTotal: 0 },
        chemicalAnalyses: { monthTotal: 0, todayTotal: 0 },
        rotaryKiln2Readings: { monthTotal: 0, todayTotal: 0 },
      };
    },
  } as unknown as LaboratoryResultsRepository;
  const boardAssignments = {
    async list() {
      return [
        { id: "board-1", status: "completed", currentOccurrenceDate: "2026-09-02" },
        { id: "board-2", status: "in_progress", currentOccurrenceDate: "2026-08-20" },
        { id: "board-3", status: "in_progress", currentOccurrenceDate: "2026-09-28" },
      ];
    },
    async listCompletions() {
      return [
        { assignmentId: "board-1", occurrenceDate: "2026-09-02" },
        { assignmentId: "board-3", occurrenceDate: "2026-08-25" },
      ];
    },
  } as unknown as BoardAssignmentsRepository;
  const directorPeriods: unknown[] = [];
  const directorAssignments = {
    async overviewSummary(
      _profile: ServerUserProfile,
      period: { monthStart: string; today: string },
    ) {
      directorPeriods.push(period);
      return { total: 5, completed: 3, overdue: 1, month: { total: 2, completed: 1, overdue: 0 } };
    },
  } as unknown as ReturnType<typeof createDirectorAssignmentsService>;
  const readOverview = async (capabilities: ServerUserProfile["activeAccess"]["capabilities"]) => {
    const baseProfile = buildProductionProfile("business_owner");
    const server = createApiServer({
      config: productionConfig,
      dispatcherSubmissions,
      referenceDataSource: emptyReferenceDataSource,
      productionBrands: passthroughProductionBrands,
      authService: buildAuthService({
        profile: {
          ...baseProfile,
          activeAccess: { ...baseProfile.activeAccess, capabilities },
        },
      }),
      laboratoryResults,
      boardAssignments,
      directorAssignments,
      audit: { async record() {}, async listReport() { throw new Error("not used"); } },
      databaseTransaction: { async run(operation) { return operation(); } },
      now: () => new Date("2026-09-28T09:00:00.000Z"),
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      const response = await fetch(
        `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/business/overview`,
        { headers: { Cookie: "smb_session=prod-session" } },
      );
      assert.equal(response.status, 200);
      return await response.json() as Record<string, unknown>;
    } finally {
      server.close();
      await once(server, "close");
    }
  };

  const fullReader = await readOverview([
    "business.view_all_statistics",
    "business.view_board_assignments",
    "business.view_director_assignments",
    "business.manage_director_assignments",
  ]);
  assert.deepEqual(fullReader.boardAssignments, {
    total: 4,
    completed: 2,
    overdue: 1,
    month: { total: 2, completed: 1, overdue: 0 },
  });
  assert.deepEqual(fullReader.directorAssignments, {
    total: 5,
    completed: 3,
    overdue: 1,
    month: { total: 2, completed: 1, overdue: 0 },
  });
  assert.deepEqual(directorPeriods, [{ monthStart: "2026-09-01", today: "2026-09-28" }]);

  const boardExecutor = await readOverview([
    "business.view_all_statistics",
    "business.view_board_assignments",
    "business.execute_board_assignments",
  ]);
  assert.equal("boardAssignments" in boardExecutor, false);
});

test("laboratory API reads the live matrix and saves the session-authored result", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Иванова Анна",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "laboratory_assistant",
      positionDisplayName: "Лаборант",
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  let referenceMutationLockHeld = false;
  const referenceMutationLockEvents: string[] = [];
  const productionBrands: ProductionBrandsDataSource = {
    async acquireReferenceMutationLock() {
      assert.equal(referenceMutationLockHeld, false);
      referenceMutationLockHeld = true;
      referenceMutationLockEvents.push("acquired");
      return async () => {
        assert.equal(referenceMutationLockHeld, true);
        referenceMutationLockHeld = false;
        referenceMutationLockEvents.push("released");
      };
    },
    async list() {
      return [];
    },
    async resolveReferences(references) {
      assert.equal(referenceMutationLockHeld, true);
      return { ok: true, references };
    },
  };
  const laboratoryReferenceDataSource: LaboratoryReferenceDataSource = {
    async read() {
      return {
        indicators: [
          { id: "al2o3", label: "Al2O3", standard: "ГОСТ 1" },
          { id: "bulk_density", label: "Насыпной вес" },
        ],
        incomingTestProfiles: [],
        finishedProductTypes: [{
          label: "Неформованные изделия",
          indicatorIds: ["al2o3", "bulk_density"],
        }],
      };
    },
  };
  let savedInput: Parameters<LaboratoryResultsRepository["create"]>[0] | undefined;
  const laboratoryResultFilters: Parameters<
    LaboratoryResultsRepository["list"]
  >[0][] = [];
  const laboratoryResults: LaboratoryResultsRepository = {
    async create(input) {
      savedInput = input;
      return {
        id: "laboratory-result-1",
        ...input.result,
        laboratoryAssistantDisplayName: input.laboratoryAssistantDisplayName,
        createdAt: "2026-07-22T08:30:00.000Z",
      };
    },
    async list(filters) {
      laboratoryResultFilters.push(filters);
      return savedInput === undefined ||
          (filters?.section !== undefined &&
            filters.section !== savedInput.result.section)
        ? []
        : [{
            id: "laboratory-result-1",
            ...savedInput.result,
            laboratoryAssistantDisplayName:
              savedInput.laboratoryAssistantDisplayName,
            createdAt: "2026-07-22T08:30:00.000Z",
          }];
    },
    async readOverviewSummary() {
      return {
        monthTotal: savedInput === undefined ? 0 : 1,
        todayTotal: savedInput?.result.analysisDate === "2026-07-22" ? 1 : 0,
        sampled: { monthTotal: 0, todayTotal: 0 },
        chemicalAnalyses: { monthTotal: 0, todayTotal: 0 },
        rotaryKiln2Readings: { monthTotal: 0, todayTotal: 0 },
      };
    },
    async findById() {
      return savedInput === undefined
        ? undefined
        : {
            id: "laboratory-result-1",
            ...savedInput.result,
            protocolReference: savedInput.protocolReference,
            laboratoryAssistantDisplayName:
              savedInput.laboratoryAssistantDisplayName,
            createdAt: "2026-07-22T08:30:00.000Z",
          };
    },
  };
  let currentBankAssignments: Awaited<ReturnType<
    LaboratoryBankAssignmentsRepository["listCurrent"]
  >> = [];
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign(input) {
      assert.equal(referenceMutationLockHeld, true);
      const assignment = {
        assignmentId: "bank-assignment-1",
        bankNumber: input.bankNumber,
        materialLabel: input.materialLabel,
        bulkDensityTonsPerCubicMeter: input.bulkDensityTonsPerCubicMeter,
        bulkDensitySource: input.bulkDensitySource,
        bulkDensitySampleCount: input.bulkDensitySampleCount,
        assignedByDisplayName: input.assignedByDisplayName,
        assignedAt: "2026-07-22T09:00:00.000Z",
      };
      currentBankAssignments = [assignment];
      return assignment;
    },
    async listCurrent() {
      return currentBankAssignments;
    },
    async listHistory() {
      return currentBankAssignments;
    },
  };
  const kilnMaterialFilters: Parameters<
    RotaryKiln2FiringJournalRepository["listMaterialBulkDensities"]
  >[0][] = [];
  const kilnJournal: RotaryKiln2FiringJournalRepository = {
    async create() {
      throw new Error("The bank flow must not create kiln records.");
    },
    async update() {
      throw new Error("The bank flow must not correct kiln records.");
    },
    async list() {
      return { records: [], averageBulkDensity: null };
    },
    async findLatestCreated() {
      return undefined;
    },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities(filters) {
      if (filters?.material !== undefined) {
        assert.equal(referenceMutationLockHeld, true);
      }
      kilnMaterialFilters.push(filters);
      const materials = [{
        material: "ШКИ-66",
        averageBulkDensityTonsPerCubicMeter: 1.16,
        sampleCount: 10,
        latestRecordDate: "2026-07-30",
      }];
      return filters?.material === undefined
        ? materials
        : materials.filter((item) => item.material === filters.material);
    },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return { points: [
        { heightMeters: 0, volumeCubicMeters: 988.5 },
        { heightMeters: 15, volumeCubicMeters: 0 },
      ] };
    },
  };
  await withApiServer(async (baseUrl) => {
    const headers = {
        "Content-Type": "application/json",
        Cookie: "smb_session=prod-session",
      };
      const referenceResponse = await fetch(
        `${baseUrl}/api/laboratory/reference`,
        { headers },
      );
      const createResponse = await fetch(
        `${baseUrl}/api/laboratory/results`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            section: "finished_product",
            analysisDate: "2026-07-22",
            materialLabel: "Неформованные изделия",
            productBrand: "ШКИ-66",
            purpose: "Определение химического состава",
            protocolNote: "Соответствует требованиям.",
            laboratoryAssistantDisplayName: "Подмена с клиента",
            values: { al2o3: "31,4", bulk_density: "1,16" },
          }),
        },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/results?section=finished_product&dateFrom=2026-07-01`,
        { headers },
      );
      const protocolResponse = await fetch(
        `${baseUrl}/api/laboratory/results/laboratory-result-1/protocol.pdf`,
        { headers },
      );
      const protocol = Buffer.from(await protocolResponse.arrayBuffer());
      const assignBankResponse = await fetch(
        `${baseUrl}/api/laboratory/banks`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ bankNumber: 1, material: "ШКИ-66" }),
        },
      );
      const unknownMaterialResponse = await fetch(
        `${baseUrl}/api/laboratory/banks`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ bankNumber: 1, material: "ШГР-28" }),
        },
      );
      const banksResponse = await fetch(`${baseUrl}/api/laboratory/banks`, {
        headers,
      });
      const banksPayload = await banksResponse.json();

      assert.equal(referenceResponse.status, 200);
      assert.equal(createResponse.status, 201);
      assert.equal(listResponse.status, 200);
      assert.equal(protocolResponse.status, 200);
      assert.equal(protocolResponse.headers.get("content-type"), "application/pdf");
      assert.equal(protocol.subarray(0, 5).toString("ascii"), "%PDF-");
      assert.equal(assignBankResponse.status, 201);
      assert.equal(unknownMaterialResponse.status, 400);
      assert.equal(banksResponse.status, 200);
      assert.equal(
        isRecord(banksPayload) && Array.isArray(banksPayload.currentAssignments)
          ? banksPayload.currentAssignments[0]?.materialLabel
          : undefined,
        "ШКИ-66",
      );
      assert.deepEqual(
        isRecord(banksPayload) && Array.isArray(banksPayload.availableMaterials)
          ? banksPayload.availableMaterials
          : undefined,
        [{
          material: "ШКИ-66",
          averageBulkDensityTonsPerCubicMeter: 1.16,
          sampleCount: 10,
          latestRecordDate: "2026-07-30",
        }],
      );
      assert.deepEqual(kilnMaterialFilters, [
        { material: "ШКИ-66" },
        { material: "ШГР-28" },
        undefined,
      ]);
      assert.equal(currentBankAssignments[0]?.bulkDensityTonsPerCubicMeter, 1.16);
      assert.equal(
        currentBankAssignments[0]?.bulkDensitySource,
        "rotary_kiln_2_journal",
      );
      assert.equal(currentBankAssignments[0]?.bulkDensitySampleCount, 10);
      assert.ok(laboratoryResultFilters.every((filters) =>
        filters?.limit === undefined
      ));
      assert.equal(savedInput?.laboratoryAssistantDisplayName, "Иванова Анна");
      assert.deepEqual(savedInput?.protocolReference, {
        indicators: [
          { id: "al2o3", label: "Al2O3", standard: "ГОСТ 1" },
          { id: "bulk_density", label: "Насыпной вес" },
        ],
        incomingTestProfiles: [],
        finishedProductTypes: [{
          label: "Неформованные изделия",
          indicatorIds: ["al2o3", "bulk_density"],
        }],
      });
      assert.equal(savedInput?.result.materialLabel, "Неформованные изделия");
      assert.equal(savedInput?.submittedByUserId, profile.userId);
      assert.equal(savedInput?.submittedByAccountId, profile.activeAccess.accountId);
      assert.equal(referenceMutationLockHeld, false);
      assert.deepEqual(referenceMutationLockEvents, [
        "acquired",
        "released",
        "acquired",
        "released",
        "acquired",
        "released",
      ]);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    undefined,
    undefined,
    productionBrands,
    undefined,
    undefined,
    laboratoryReferenceDataSource,
    laboratoryResults,
    laboratoryBankAssignments,
    bankVolumeReferenceDataSource,
    undefined,
    kilnJournal,
  );
});

test("laboratory review access reads every journal by name but cannot change laboratory data", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Петров Пётр",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "general_director",
      positionDisplayName: "Генеральный директор",
      navigationItems: ["business.laboratory_review"],
      capabilities: ["business.view_laboratory_results"],
    },
  };
  const storedResult = {
    id: "laboratory-result-1",
    section: "finished_product" as const,
    analysisDate: "2026-07-22",
    materialLabel: "Неформованные изделия",
    productBrand: "ШКИ-66",
    purpose: "Определение химического состава",
    protocolNote: "Соответствует требованиям.",
    values: { al2o3: "31,4" },
    laboratoryAssistantDisplayName: "Иванова Анна",
    createdAt: "2026-07-22T08:30:00.000Z",
  };
  const laboratoryReferenceDataSource: LaboratoryReferenceDataSource = {
    async read() {
      return {
        indicators: [{ id: "al2o3", label: "Al2O3", standard: "ГОСТ 1" }],
        incomingTestProfiles: [],
        finishedProductTypes: [{
          label: "Неформованные изделия",
          indicatorIds: ["al2o3"],
        }],
      };
    },
  };
  const laboratoryResultFilters: Parameters<
    LaboratoryResultsRepository["list"]
  >[0][] = [];
  const laboratoryResults: LaboratoryResultsRepository = {
    async create() {
      throw new Error("Laboratory review access must not create results.");
    },
    async list(filters) {
      laboratoryResultFilters.push(filters);
      return [storedResult];
    },
    async readOverviewSummary() {
      return {
        monthTotal: 1,
        todayTotal: 0,
        sampled: { monthTotal: 0, todayTotal: 0 },
        chemicalAnalyses: { monthTotal: 0, todayTotal: 0 },
        rotaryKiln2Readings: { monthTotal: 0, todayTotal: 0 },
      };
    },
    async findById() {
      return storedResult;
    },
  };
  const kilnJournalFilters: Parameters<
    RotaryKiln2FiringJournalRepository["list"]
  >[0][] = [];
  const kilnJournal: RotaryKiln2FiringJournalRepository = {
    async create() {
      throw new Error("Laboratory review access must not create kiln records.");
    },
    async update() {
      throw new Error("Laboratory review access must not correct kiln records.");
    },
    async list(filters) {
      kilnJournalFilters.push(filters);
      return { records: [], averageBulkDensity: null };
    },
    async findLatestCreated() {
      throw new Error("Laboratory review access must not load form drafts.");
    },
    async listPersonnelOptions() {
      throw new Error("Laboratory review access must not list form options.");
    },
    async listMaterialBulkDensities() {
      return [];
    },
  };
  const sampleRegistrationFilters: Parameters<
    LaboratorySampleRegistrationJournalRepository["list"]
  >[0][] = [];
  const pendingTransmissionRequests: Parameters<
    LaboratorySampleRegistrationJournalRepository["listPendingTransmissions"]
  >[] = [];
  const sampleRegistrationJournal: LaboratorySampleRegistrationJournalRepository = {
    async create() {
      throw new Error("Laboratory review access must not create samples.");
    },
    async update() {
      throw new Error("Laboratory review access must not correct samples.");
    },
    async list(filters) {
      sampleRegistrationFilters.push(filters);
      return [];
    },
    async getNextSampleNumber() {
      throw new Error("Laboratory review access must not load form drafts.");
    },
    async listSamplingLocations() {
      throw new Error("Laboratory review access must not list form options.");
    },
    async listLaboratoryAssistants() {
      throw new Error("Laboratory review access must not list form options.");
    },
    async listOptions() {
      return [];
    },
    async findOptionById() {
      return undefined;
    },
    async listPendingTransmissions(...input) {
      pendingTransmissionRequests.push(input);
      return [];
    },
    async claimTransmission() {
      throw new Error("Laboratory review access must not claim transmissions.");
    },
  };
  const chemicalAnalysisFilters: Parameters<
    LaboratoryChemicalAnalysisJournalRepository["list"]
  >[0][] = [];
  const chemicalAnalysisJournal: LaboratoryChemicalAnalysisJournalRepository = {
    async create() {
      throw new Error("Laboratory review access must not create analyses.");
    },
    async update() {
      throw new Error("Laboratory review access must not correct analyses.");
    },
    async list(filters) {
      chemicalAnalysisFilters.push(filters);
      return [{
        id: "chemical-analysis-review-1",
        sampleSource: "sample_registration",
        sampleId: "sample-registration-review-1",
        laboratorySampleCode: "ЛП-2026-017",
        sampleNumber: "17-А",
        sampleName: "Шамот молотый",
        sampleDate: "2026-07-29",
        registrationDate: "2026-07-30",
        chemicalAnalysisDate: "2026-07-30",
        batchNumber: "П-42",
        al2o3: "31,4",
        createdAt: "2026-07-30T08:30:00.000Z",
      }];
    },
    async listAvailableSampleOptions() {
      throw new Error("Laboratory review access must not load form options.");
    },
    async findSampleOption() {
      throw new Error("Laboratory review access must not resolve form options.");
    },
    async getNextLaboratoryAnalysisNumber() {
      throw new Error("Laboratory review access must not load form drafts.");
    },
    async listLaboratoryAssistants() {
      throw new Error("Laboratory review access must not list form options.");
    },
  };
  const unshapedProductSampleFilters: Parameters<
    LaboratoryUnshapedProductSampleJournalRepository["list"]
  >[0][] = [];
  const unshapedProductSampleJournal: LaboratoryUnshapedProductSampleJournalRepository = {
    async create() {
      throw new Error("Laboratory review access must not create unshaped samples.");
    },
    async update() {
      throw new Error("Laboratory review access must not correct unshaped samples.");
    },
    async list(filters) {
      unshapedProductSampleFilters.push(filters);
      return [];
    },
    async getNextSampleNumber() {
      throw new Error("Laboratory review access must not load unshaped sample drafts.");
    },
    async getLastSampledBy() {
      throw new Error("Laboratory review access must not load unshaped sample drafts.");
    },
  };
  const rawMaterialQualityFilters: Parameters<
    LaboratoryRawMaterialQualityJournalRepository["list"]
  >[0][] = [];
  const rawMaterialQualityJournal: LaboratoryRawMaterialQualityJournalRepository = {
    async create() {
      throw new Error("Laboratory review access must not create quality records.");
    },
    async update() {
      throw new Error("Laboratory review access must not correct quality records.");
    },
    async list(filters) {
      rawMaterialQualityFilters.push(filters);
      return [];
    },
    async listOptions() {
      throw new Error("Laboratory review access must not list form options.");
    },
  };
  const greenProductQualityFilters: Parameters<
    LaboratoryGreenProductQualityJournalRepository["list"]
  >[0][] = [];
  const greenProductQualityJournal: LaboratoryGreenProductQualityJournalRepository = {
    async create() {
      throw new Error("Laboratory review access must not create green quality records.");
    },
    async update() {
      throw new Error("Laboratory review access must not correct green quality records.");
    },
    async list(filters) {
      greenProductQualityFilters.push(filters);
      return [];
    },
    async listOptions() {
      throw new Error("Laboratory review access must not list green quality options.");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = {
        "Content-Type": "application/json",
        Cookie: "smb_session=prod-session",
      };
      const referenceResponse = await fetch(
        `${baseUrl}/api/laboratory/reference`,
        { headers },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/results?name=%D0%A8%D0%9A%D0%98&dateFrom=2026-07-01`,
        { headers },
      );
      const protocolResponse = await fetch(
        `${baseUrl}/api/laboratory/results/laboratory-result-1/protocol.pdf`,
        { headers },
      );
      const createResponse = await fetch(`${baseUrl}/api/laboratory/results`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          section: "finished_product",
          analysisDate: "2026-07-22",
          materialLabel: "Неформованные изделия",
          productBrand: "ШКИ-66",
          purpose: "Определение химического состава",
          protocolNote: "Соответствует требованиям.",
          values: { al2o3: "31,4" },
        }),
      });
      const banksResponse = await fetch(`${baseUrl}/api/laboratory/banks`, {
        headers,
      });
      const productBrandJournalResponse = await fetch(
        `${baseUrl}/api/laboratory/product-brands`,
        { headers },
      );
      const kilnJournalResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-journal?dateFrom=2026-07-01`,
        { headers },
      );
      const kilnJournalCorrectionResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-journal/kiln-record-1`,
        { method: "PATCH", headers, body: JSON.stringify({}) },
      );
      const kilnPersonnelOptionsResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-personnel-options`,
        { headers },
      );
      const kilnDraftResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-draft`,
        { headers },
      );
      const sampleRegistrationResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-journal?name=%D0%A8%D0%9A%D0%98`,
        { headers },
      );
      const sampleRegistrationCorrectionResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-journal/sample-registration-1`,
        { method: "PATCH", headers, body: JSON.stringify({}) },
      );
      const sampleRegistrationLocationsResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-locations`,
        { headers },
      );
      const sampleRegistrationDraftResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-draft`,
        { headers },
      );
      const pendingTransmissionsResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-pending-transmissions?target=unshaped_product_sample&dateFrom=2026-07-01&name=%D0%A8%D0%9A%D0%98`,
        { headers },
      );
      const pendingTransmissionsPostResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-pending-transmissions?target=unshaped_product_sample`,
        { method: "POST", headers, body: JSON.stringify({}) },
      );
      const chemicalAnalysisResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal?name=%D0%A8%D0%9A%D0%98`,
        { headers },
      );
      const chemicalAnalysisDraftResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-draft`,
        { headers },
      );
      const chemicalAnalysisProtocolResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal/protocol.pdf?dateFrom=2026-07-01&query=%D0%9F-42`,
        { headers },
      );
      const chemicalAnalysisCorrectionResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal/chemical-analysis-1`,
        { method: "PATCH", headers, body: JSON.stringify({}) },
      );
      const unshapedProductSampleResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal?name=%D0%A8%D0%9A%D0%98`,
        { headers },
      );
      const unshapedProductSampleDraftResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-draft`,
        { headers },
      );
      const unshapedProductSampleCorrectionResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal/unshaped-sample-1`,
        { method: "PATCH", headers, body: JSON.stringify({}) },
      );
      const unshapedProductSampleCreateResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal`,
        { method: "POST", headers, body: JSON.stringify({}) },
      );
      const rawMaterialQualityResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-journal?name=%D0%A8%D0%B0%D0%BC%D0%BE%D1%82`,
        { headers },
      );
      const rawMaterialQualityDraftResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-draft`,
        { headers },
      );
      const rawMaterialQualityOptionsResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-options`,
        { headers },
      );
      const rawMaterialQualityCorrectionResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-journal/raw-quality-1`,
        { method: "PATCH", headers, body: JSON.stringify({}) },
      );
      const rawMaterialQualityCreateResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-journal`,
        { method: "POST", headers, body: JSON.stringify({}) },
      );
      const greenProductQualityResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal?name=%D0%A8%D0%9A%D0%A3`,
        { headers },
      );
      const greenProductQualityDraftResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-draft`,
        { headers },
      );
      const greenProductQualityOptionsResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-options`,
        { headers },
      );
      const greenProductQualityCorrectionResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal/green-quality-1`,
        { method: "PATCH", headers, body: JSON.stringify({}) },
      );
      const greenProductQualityCreateResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal`,
        { method: "POST", headers, body: JSON.stringify({}) },
      );
      const kilnJournalCreateResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-journal`,
        { method: "POST", headers, body: JSON.stringify({}) },
      );

      assert.equal(referenceResponse.status, 200);
      assert.equal(listResponse.status, 200);
      assert.equal(protocolResponse.status, 200);
      assert.equal(
        protocolResponse.headers.get("content-type"),
        "application/pdf",
      );
      assert.equal(createResponse.status, 403);
      assert.equal(banksResponse.status, 403);
      assert.equal(productBrandJournalResponse.status, 403);
      assert.equal(kilnJournalResponse.status, 200);
      assert.equal(kilnJournalCorrectionResponse.status, 403);
      assert.equal(kilnPersonnelOptionsResponse.status, 403);
      assert.equal(kilnDraftResponse.status, 403);
      assert.equal(sampleRegistrationResponse.status, 200);
      assert.equal(sampleRegistrationCorrectionResponse.status, 403);
      assert.equal(sampleRegistrationLocationsResponse.status, 403);
      assert.equal(sampleRegistrationDraftResponse.status, 403);
      assert.equal(pendingTransmissionsResponse.status, 200);
      assert.deepEqual(await pendingTransmissionsResponse.json(), {
        options: [],
      });
      assert.equal(pendingTransmissionsPostResponse.status, 403);
      assert.equal(chemicalAnalysisResponse.status, 200);
      assert.equal(chemicalAnalysisDraftResponse.status, 403);
      assert.equal(chemicalAnalysisProtocolResponse.status, 200);
      assert.equal(
        chemicalAnalysisProtocolResponse.headers.get("content-type"),
        "application/pdf",
      );
      assert.equal(chemicalAnalysisCorrectionResponse.status, 403);
      assert.equal(unshapedProductSampleResponse.status, 200);
      assert.equal(unshapedProductSampleDraftResponse.status, 403);
      assert.equal(unshapedProductSampleCorrectionResponse.status, 403);
      assert.equal(unshapedProductSampleCreateResponse.status, 403);
      assert.equal(rawMaterialQualityResponse.status, 200);
      assert.equal(rawMaterialQualityDraftResponse.status, 403);
      assert.equal(rawMaterialQualityOptionsResponse.status, 403);
      assert.equal(rawMaterialQualityCorrectionResponse.status, 403);
      assert.equal(rawMaterialQualityCreateResponse.status, 403);
      assert.equal(greenProductQualityResponse.status, 200);
      assert.equal(greenProductQualityDraftResponse.status, 403);
      assert.equal(greenProductQualityOptionsResponse.status, 403);
      assert.equal(greenProductQualityCorrectionResponse.status, 403);
      assert.equal(greenProductQualityCreateResponse.status, 403);
      assert.equal(kilnJournalCreateResponse.status, 403);
      assert.deepEqual(laboratoryResultFilters, [{
        dateFrom: "2026-07-01",
        nameQuery: "ШКИ",
      }]);
      assert.deepEqual(kilnJournalFilters, [{ dateFrom: "2026-07-01" }]);
      assert.deepEqual(sampleRegistrationFilters, [{ nameQuery: "ШКИ" }]);
      assert.deepEqual(pendingTransmissionRequests, [[
        "unshaped_product_sample",
        { dateFrom: "2026-07-01", nameQuery: "ШКИ" },
      ]]);
      assert.deepEqual(chemicalAnalysisFilters, [
        { nameQuery: "ШКИ" },
        { dateFrom: "2026-07-01", query: "П-42" },
      ]);
      assert.deepEqual(unshapedProductSampleFilters, [{ nameQuery: "ШКИ" }]);
      assert.deepEqual(rawMaterialQualityFilters, [{ nameQuery: "Шамот" }]);
      assert.deepEqual(greenProductQualityFilters, [{ nameQuery: "ШКУ" }]);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    undefined,
    laboratoryReferenceDataSource,
    laboratoryResults,
    undefined,
    undefined,
    undefined,
    kilnJournal,
    sampleRegistrationJournal,
    chemicalAnalysisJournal,
    unshapedProductSampleJournal,
    rawMaterialQualityJournal,
    greenProductQualityJournal,
  );
});

test("rotary kiln 2 firing journal saves, filters, and averages records", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Иванова Анна",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "laboratory_assistant",
      positionDisplayName: "Лаборант",
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  let savedInput:
    | Parameters<RotaryKiln2FiringJournalRepository["create"]>[0]
    | undefined;
  let correctedInput:
    | Parameters<RotaryKiln2FiringJournalRepository["update"]>[0]
    | undefined;
  let requestedFilters:
    | Parameters<RotaryKiln2FiringJournalRepository["list"]>[0]
    | undefined;
  const journal: RotaryKiln2FiringJournalRepository = {
    async create(input) {
      savedInput = input;
      return {
        id: "kiln-record-1",
        ...input.record,
        createdAt: "2026-07-29T08:30:00.000Z",
      };
    },
    async update(input) {
      correctedInput = input;
      return savedInput === undefined
        ? undefined
        : {
            before: {
              id: "kiln-record-1",
              ...savedInput.record,
              createdAt: "2026-07-29T08:30:00.000Z",
            },
            record: {
              id: "kiln-record-1",
              ...input.record,
              createdAt: "2026-07-29T08:30:00.000Z",
            },
          };
    },
    async list(filters) {
      requestedFilters = filters;
      return {
        records: savedInput === undefined
          ? []
          : [{
              id: "kiln-record-1",
              ...savedInput.record,
              createdAt: "2026-07-29T08:30:00.000Z",
            }],
        averageBulkDensity: savedInput?.record.bulkDensity ?? null,
      };
    },
    async findLatestCreated() {
      return savedInput === undefined
        ? undefined
        : {
            id: "kiln-record-1",
            ...savedInput.record,
            createdAt: "2026-07-29T08:30:00.000Z",
          };
    },
    async listPersonnelOptions() {
      return {
        shiftSupervisors: ["Петров П.П.", "Кузнецов К.К."],
        burnerOperators: ["Сидоров С.С.", "Смирнов С.С."],
      };
    },
    async listMaterialBulkDensities() {
      return savedInput === undefined ? [] : [{
        material: savedInput.record.producedMaterial,
        averageBulkDensityTonsPerCubicMeter: savedInput.record.bulkDensity,
        sampleCount: 1,
        latestRecordDate: savedInput.record.recordDate,
      }];
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const audit: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };
  const record = {
    recordDate: "2026-07-29",
    recordTime: "08:05",
    producedMaterial: "ШКИ-66",
    waterAbsorption: 4.2,
    temperatureBeforeCyclone: 850,
    temperatureBeforeFilter: 210.5,
    temperatureAtRollback: 96,
    gasConsumptionPerHour: 320.4,
    vacuum: 14.5,
    pressure: 1.8,
    shiftSupervisor: "Петров П.П.",
    burnerOperator: "Сидоров С.С.",
    laboratoryAssistant: "Иванова А.А.",
    bulkDensity: 1.16,
    note: "Краткая остановка для осмотра.",
  };
  const correction = {
    ...record,
    recordTime: "09:15",
    producedMaterial: "ША-22",
    bulkDensity: 1.2,
    note: "Исправлено по журналу.",
  };

  await withApiServer(
    async (baseUrl) => {
      const createResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(record),
        },
      );
      const correctionResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-journal/kiln-record-1`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify(correction),
        },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-journal?dateFrom=2026-07-01&dateTo=2026-07-31&query=Петров`,
        { headers },
      );
      const personnelOptionsResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-personnel-options`,
        { headers },
      );
      const draftResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-draft`,
        { headers },
      );
      const invalidFilterResponse = await fetch(
        `${baseUrl}/api/laboratory/rotary-kiln-2-journal?dateFrom=2026-02-30`,
        { headers },
      );

      assert.equal(createResponse.status, 201);
      assert.equal(correctionResponse.status, 200);
      assert.deepEqual(await correctionResponse.json(), {
        record: {
          id: "kiln-record-1",
          ...correction,
          createdAt: "2026-07-29T08:30:00.000Z",
        },
      });
      assert.equal(listResponse.status, 200);
      assert.equal(personnelOptionsResponse.status, 200);
      assert.equal(draftResponse.status, 200);
      assert.deepEqual(await draftResponse.json(), {
        previousRecord: {
          id: "kiln-record-1",
          ...record,
          createdAt: "2026-07-29T08:30:00.000Z",
        },
      });
      assert.deepEqual(await personnelOptionsResponse.json(), {
        shiftSupervisors: ["Петров П.П.", "Кузнецов К.К."],
        burnerOperators: ["Сидоров С.С.", "Смирнов С.С."],
      });
      assert.deepEqual(await listResponse.json(), {
        records: [{
          id: "kiln-record-1",
          ...record,
          createdAt: "2026-07-29T08:30:00.000Z",
        }],
        averageBulkDensity: 1.16,
      });
      assert.equal(invalidFilterResponse.status, 400);
      assert.deepEqual(requestedFilters, {
        dateFrom: "2026-07-01",
        dateTo: "2026-07-31",
        query: "Петров",
      });
      assert.equal(savedInput?.submittedByUserId, profile.userId);
      assert.equal(savedInput?.submittedByAccountId, profile.activeAccess.accountId);
      assert.equal(auditEvents[0]?.action, "rotary_kiln_2_firing_record.submit");
      assert.equal(auditEvents[0]?.targetType, "rotary_kiln_2_firing_record");
      assert.equal(auditEvents[0]?.targetId, "kiln-record-1");
      assert.equal(savedInput?.record.producedMaterial, "ШКИ-66");
      assert.equal(correctedInput?.id, "kiln-record-1");
      assert.equal(correctedInput?.correctedByUserId, profile.userId);
      assert.equal(
        correctedInput?.correctedByAccountId,
        profile.activeAccess.accountId,
      );
      assert.equal(correctedInput?.correctedByDisplayName, profile.displayName);
      assert.deepEqual(correctedInput?.record, correction);
      assert.equal(
        auditEvents[1]?.action,
        "rotary_kiln_2_firing_record.correct",
      );
      assert.ok(auditEvents[0]?.details?.some((detail) =>
        detail.label === "Производимый материал" && detail.value === "ШКИ-66"
      ));
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    audit,
    undefined,
    passthroughProductionBrands,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    journal,
  );
});

test("transmission to journals fully known from the registration creates their record at once", async () => {
  const base = buildProductionProfile("business_owner");
  const profile: ServerUserProfile = {
    ...base,
    activeAccess: {
      ...base.activeAccess,
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  const calls: Array<[string, unknown]> = [];
  const auditActions: string[] = [];
  let createdRegistrations = 0;
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    audit: {
      async record(event) { auditActions.push(event.action); },
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
    // «Верификации» берут наименование из Номенклатуры → Сырьё (решение 08.10.2026).
    rawMaterialNomenclature: {
      async resolveLabel(label: string) {
        return label === "глина сувор" ? "Глина Сувор" : undefined;
      },
    } as unknown as RawMaterialNomenclatureRepository,
    laboratorySampleRegistrationJournal: {
      async create(input: { record: Record<string, unknown> }) {
        createdRegistrations += 1;
        return { id: `reg-${createdRegistrations}`, ...input.record, createdAt: "2026-10-07T08:00:00.000Z" };
      },
      async update(input: { id: string; record: Record<string, unknown> }) {
        if (input.id === "reg-used" && input.record.transmitToJournal !== "verification") {
          throw new LaboratorySampleRegistrationTransmissionUnavailableError();
        }
        return {
          before: input.record,
          record: { id: input.id, ...input.record, createdAt: "2026-10-07T08:00:00.000Z" },
          transmissionClaimed: input.id === "reg-used",
        };
      },
    } as unknown as LaboratorySampleRegistrationJournalRepository,
    laboratoryVerificationJournal: {
      async create(input: { record: Record<string, unknown> }) {
        calls.push(["verification", input.record]);
        return { id: "ver-1", ...input.record, createdAt: "2026-10-07T08:00:00.000Z" };
      },
    } as never,
    laboratoryFormedProductSampleJournal: {
      async create(input: { record: Record<string, unknown> }) {
        calls.push(["formed", input.record]);
        return { id: "formed-1", ...input.record, wagonNumber: null, moldingDate: null, createdAt: "2026-10-07T08:00:00.000Z" };
      },
    } as never,
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const submit = async (transmitToJournal: string, sampleName = "глина сувор", path = "", method = "POST", status = 201) => {
    const response = await fetch(`${baseUrl}/api/laboratory/sample-registration-journal${path}`, {
      method,
      headers: { "Content-Type": "application/json", Cookie: `${productionConfig.session.cookieName}=prod-session` },
      body: JSON.stringify({
        sampleNumber: "1690",
        laboratorySampleCode: "26.1690",
        samplingDate: "2026-10-06",
        samplingLaboratoryAssistant: "Иванова А.А.",
        sampleName,
        registrationDate: "2026-10-07",
        samplingLocation: "Склад готовой продукции",
        transmitToJournal,
      }),
    });
    assert.equal(response.status, status);
    return (await response.json()) as { transmittedTo?: string; transmissionSkippedReason?: string };
  };
  try {
    // Verification: every required field comes from the registration, the name is canonicalized.
    assert.equal((await submit("verification")).transmittedTo, "verification");
    assert.deepEqual(calls.at(-1), ["verification", {
      verificationDate: "2026-10-06",
      productName: "Глина Сувор",
      samplingLocation: "Склад готовой продукции",
      sampleCode: "26.1690",
      sourceSampleRegistrationId: "reg-1",
    }]);
    assert.deepEqual(auditActions.slice(-2), ["laboratory_sample_registration.submit", "laboratory_verification.submit"]);
    // Formed product: sorting date and brand come from the sampling date and the sample name.
    assert.equal((await submit("formed_product_sample", "ША-10")).transmittedTo, "formed_product_sample");
    assert.deepEqual(calls.at(-1), ["formed", {
      sortingDate: "2026-10-06",
      sampleCode: "26.1690",
      productBrand: "ША-10",
      sourceSampleRegistrationId: "reg-2",
    }]);
    // An unknown raw material keeps the waiting row and says why; other journals still need the lab assistant.
    calls.length = 0;
    const unknown = await submit("verification", "Неизвестное сырьё");
    assert.equal(unknown.transmittedTo, undefined);
    assert.equal(unknown.transmissionSkippedReason, "unknown_raw_material");
    assert.equal((await submit("unshaped_product_sample")).transmittedTo, undefined);
    assert.deepEqual(calls, []);
    // A correction of a free sample creates the record; a used sample keeps its record.
    assert.equal((await submit("verification", "глина сувор", "/reg-free", "PATCH", 200)).transmittedTo, "verification");
    assert.equal(calls.length, 1);
    assert.equal((await submit("verification", "глина сувор", "/reg-used", "PATCH", 200)).transmittedTo, undefined);
    assert.equal(calls.length, 1);
    // Moving a used sample to another journal would lose it, so it is refused.
    await submit("formed_product_sample", "глина сувор", "/reg-used", "PATCH", 409);
    assert.equal(calls.length, 1);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("sample registration journal saves and filters registration records", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Иванова Анна",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "laboratory_assistant",
      positionDisplayName: "Лаборант",
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  let savedInput:
    | Parameters<LaboratorySampleRegistrationJournalRepository["create"]>[0]
    | undefined;
  let correctedInput:
    | Parameters<LaboratorySampleRegistrationJournalRepository["update"]>[0]
    | undefined;
  let requestedFilters:
    | Parameters<LaboratorySampleRegistrationJournalRepository["list"]>[0]
    | undefined;
  const pendingTransmissionRequests: Parameters<
    LaboratorySampleRegistrationJournalRepository["listPendingTransmissions"]
  >[] = [];
  const journal: LaboratorySampleRegistrationJournalRepository = {
    async create(input) {
      savedInput = input;
      return {
        id: "sample-registration-1",
        ...input.record,
        createdAt: "2026-07-30T08:30:00.000Z",
      };
    },
    async update(input) {
      correctedInput = input;
      return {
        before: savedInput?.record ?? input.record,
        record: {
          id: input.id,
          ...input.record,
          createdAt: "2026-07-30T08:30:00.000Z",
        },
        transmissionClaimed: false,
      };
    },
    async list(filters) {
      requestedFilters = filters;
      return savedInput === undefined
        ? []
        : [{
            id: "sample-registration-1",
            ...savedInput.record,
            createdAt: "2026-07-30T08:30:00.000Z",
          }];
    },
    async getNextSampleNumber() {
      return "19";
    },
    async listSamplingLocations() {
      return ["Пункт контроля № 2"];
    },
    async listLaboratoryAssistants() {
      return ["Петрова П.П.", "Иванова А.А."];
    },
    async listOptions() {
      return [];
    },
    async findOptionById() {
      return undefined;
    },
    async listPendingTransmissions(...input) {
      pendingTransmissionRequests.push(input);
      return [];
    },
    async claimTransmission() {
      return { ok: true };
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const audit: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };
  const record = {
    sampleNumber: "17-А",
    laboratorySampleCode: "ЛП-2026-017",
    samplingDate: "2026-07-29",
    samplingLaboratoryAssistant: "Иванова А.А.",
    sampleName: "Шамот молотый",
    registrationDate: "2026-07-29",
    samplingLocation: "Склад сырья",
    waterAbsorption: "4,6",
  };
  const { waterAbsorption: _waterAbsorption, ...recordWithoutWater } = record;
  const correctedRecord = {
    ...recordWithoutWater,
    sampleNumber: "19",
    laboratorySampleCode: ".19",
    sampleName: "Шамот исправленный",
  };

  await withApiServer(
    async (baseUrl) => {
      const createResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(record),
        },
      );
      const correctionResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-journal/sample-registration-1`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify(correctedRecord),
        },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-journal?dateFrom=2026-07-01&dateTo=2026-07-31&query=ЛП-2026-017`,
        { headers },
      );
      const locationsResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-locations`,
        { headers },
      );
      const draftResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-draft`,
        { headers },
      );
      const invalidFilterResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-journal?dateTo=2026-02-30`,
        { headers },
      );
      const pendingTransmissionsResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-pending-transmissions?target=verification&dateFrom=2026-07-01&dateTo=2026-07-31&query=17`,
        { headers },
      );
      const invalidPendingTransmissionsResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-pending-transmissions?target=verification&dateFrom=2026-08-01&dateTo=2026-07-31`,
        { headers },
      );
      const unknownPendingTargetResponse = await fetch(
        `${baseUrl}/api/laboratory/sample-registration-pending-transmissions?target=unknown`,
        { headers },
      );

      assert.equal(createResponse.status, 201);
      assert.equal(correctionResponse.status, 200);
      assert.deepEqual(await correctionResponse.json(), {
        record: {
          id: "sample-registration-1",
          ...correctedRecord,
          createdAt: "2026-07-30T08:30:00.000Z",
        },
      });
      assert.equal(listResponse.status, 200);
      assert.deepEqual(await listResponse.json(), {
        records: [{
          id: "sample-registration-1",
          ...record,
          createdAt: "2026-07-30T08:30:00.000Z",
        }],
      });
      assert.equal(locationsResponse.status, 200);
      assert.deepEqual(await locationsResponse.json(), {
        samplingLocations: ["Пункт контроля № 2"],
        laboratoryAssistants: ["Петрова П.П.", "Иванова А.А."],
      });
      assert.equal(draftResponse.status, 200);
      assert.deepEqual(await draftResponse.json(), {
        sampleNumber: "19",
        currentYear: 2026,
        laboratorySampleCode: "26.19",
      });
      assert.equal(invalidFilterResponse.status, 400);
      assert.deepEqual(requestedFilters, {
        dateFrom: "2026-07-01",
        dateTo: "2026-07-31",
        query: "ЛП-2026-017",
      });
      assert.equal(pendingTransmissionsResponse.status, 200);
      assert.equal(invalidPendingTransmissionsResponse.status, 400);
      assert.equal(unknownPendingTargetResponse.status, 400);
      assert.deepEqual(pendingTransmissionRequests, [[
        "verification",
        { dateFrom: "2026-07-01", dateTo: "2026-07-31", query: "17" },
      ]]);
      assert.equal(savedInput?.submittedByUserId, profile.userId);
      assert.equal(savedInput?.submittedByAccountId, profile.activeAccess.accountId);
      assert.equal(
        auditEvents[0]?.action,
        "laboratory_sample_registration.submit",
      );
      assert.equal(
        auditEvents[0]?.targetType,
        "laboratory_sample_registration",
      );
      assert.equal(auditEvents[0]?.targetId, "sample-registration-1");
      assert.equal(correctedInput?.id, "sample-registration-1");
      assert.equal(correctedInput?.correctedByUserId, profile.userId);
      assert.equal(
        correctedInput?.correctedByAccountId,
        profile.activeAccess.accountId,
      );
      assert.equal(correctedInput?.correctedByDisplayName, profile.displayName);
      assert.deepEqual(correctedInput?.record, correctedRecord);
      assert.equal(
        auditEvents[1]?.action,
        "laboratory_sample_registration.correct",
      );
      assert.ok(auditEvents[0]?.details?.some(
        (detail) => detail.label === "Водопоглощение" && detail.value === "4,6",
      ));
      assert.ok(auditEvents[1]?.details?.some(
        (detail) =>
          detail.label === "Водопоглощение" && detail.value === "4,6 → —",
      ));
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    audit,
    undefined,
    passthroughProductionBrands,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    journal,
  );
});

test("unshaped product sample journal drafts, saves, corrects, and filters records", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Иванова Анна",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "laboratory_assistant",
      positionDisplayName: "Лаборант",
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  let savedInput:
    | Parameters<LaboratoryUnshapedProductSampleJournalRepository["create"]>[0]
    | undefined;
  let correctedInput:
    | Parameters<LaboratoryUnshapedProductSampleJournalRepository["update"]>[0]
    | undefined;
  let requestedFilters:
    | Parameters<LaboratoryUnshapedProductSampleJournalRepository["list"]>[0]
    | undefined;
  let createCalls = 0;
  let updateCalls = 0;
  let insideTransaction = false;
  const journal: LaboratoryUnshapedProductSampleJournalRepository = {
    async create(input) {
      createCalls += 1;
      savedInput = input;
      return {
        id: "unshaped-sample-1",
        ...input.record,
        createdAt: "2026-08-05T08:30:00.000Z",
      };
    },
    async update(input) {
      updateCalls += 1;
      correctedInput = input;
      return {
        before: savedInput?.record ?? input.record,
        record: {
          id: input.id,
          ...input.record,
          createdAt: "2026-08-05T08:30:00.000Z",
        },
      };
    },
    async list(filters) {
      requestedFilters = filters;
      return savedInput === undefined
        ? []
        : [{
            id: "unshaped-sample-1",
            ...savedInput.record,
            createdAt: "2026-08-05T08:30:00.000Z",
          }];
    },
    async getNextSampleNumber() {
      return "18";
    },
    async getLastSampledBy() {
      return "Иванова А.А.";
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const audit: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const transaction: DatabaseTransactionRunner = {
    async run(operation) {
      insideTransaction = true;

      try {
        return await operation();
      } finally {
        insideTransaction = false;
      }
    },
  };
  const productionBrands: ProductionBrandsDataSource = {
    async list() {
      return ["Шамот молотый"];
    },
    async resolveReferences(references) {
      assert.equal(insideTransaction, false);
      const reference = references[0];
      assert.ok(reference);

      if (reference.label === "Неизвестная продукция") {
        return { ok: false, missing: reference };
      }
      if (reference.label === "Источник недоступен") {
        throw new Error("Product brand journal is unavailable");
      }

      return {
        ok: true,
        references: [{
          fieldName: reference.fieldName,
          label: "Шамот молотый",
        }],
      };
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };
  const record = {
    sampleNumber: "17",
    sampleDate: "2026-08-05",
    sampledBy: "Иванова А.А.",
    batchNumber: "55",
    sampleCode: ".17",
    productName: " шамот МОЛОТЫЙ ",
    batchMass: "20 т",
    moisture: "0,8",
    grainComposition: "0–3 мм",
    fireResistance: "1710 °C",
    suitability: "yes",
    notes: "Без замечаний",
  };
  const correctedRecord = {
    ...record,
    productName: "ШАМОТ МОЛОТЫЙ",
    suitability: "maybe",
  };

  await withApiServer(
    async (baseUrl) => {
      const draftResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-draft`,
        { headers },
      );
      const createResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal`,
        { method: "POST", headers, body: JSON.stringify(record) },
      );
      const correctionResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal/unshaped-sample-1`,
        { method: "PATCH", headers, body: JSON.stringify(correctedRecord) },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal?dateFrom=2026-08-01&dateTo=2026-08-31&query=.17&name=Шамот`,
        { headers },
      );
      const invalidFilterResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal?dateTo=2026-02-30`,
        { headers },
      );
      const unknownProductResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...record,
            productName: "Неизвестная продукция",
          }),
        },
      );
      const unavailableProductSourceResponse = await fetch(
        `${baseUrl}/api/laboratory/unshaped-product-sample-journal/unshaped-sample-1`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            ...correctedRecord,
            productName: "Источник недоступен",
          }),
        },
      );

      assert.equal(draftResponse.status, 200);
      assert.deepEqual(await draftResponse.json(), {
        sampleNumber: "18",
        currentYear: 2026,
        sampleCode: "26.18",
        sampleDate: "2026-08-05",
        sampledBy: "Иванова А.А.",
      });
      assert.equal(createResponse.status, 201);
      assert.equal(correctionResponse.status, 200);
      assert.equal(listResponse.status, 200);
      assert.equal(invalidFilterResponse.status, 400);
      assert.equal(unknownProductResponse.status, 400);
      assert.equal(unavailableProductSourceResponse.status, 502);
      assert.deepEqual(requestedFilters, {
        dateFrom: "2026-08-01",
        dateTo: "2026-08-31",
        query: ".17",
        nameQuery: "Шамот",
      });
      assert.equal(savedInput?.submittedByUserId, profile.userId);
      assert.equal(savedInput?.submittedByAccountId, profile.activeAccess.accountId);
      assert.equal(savedInput?.record.productName, "Шамот молотый");
      assert.equal(correctedInput?.correctedByDisplayName, profile.displayName);
      assert.deepEqual(correctedInput?.record, {
        ...correctedRecord,
        productName: "Шамот молотый",
      });
      assert.equal(createCalls, 1);
      assert.equal(updateCalls, 1);
      assert.equal(
        auditEvents[0]?.action,
        "laboratory_unshaped_product_sample.submit",
      );
      assert.equal(
        auditEvents[1]?.action,
        "laboratory_unshaped_product_sample.correct",
      );
      assert.ok(auditEvents[0]?.details?.some(
        (detail) => detail.label === "Пригодность" && detail.value === "Да",
      ));
      assert.ok(auditEvents[1]?.details?.some(
        (detail) =>
          detail.label === "Пригодность" && detail.value === "Да → м.б.",
      ));
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    audit,
    transaction,
    productionBrands,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    () => new Date("2026-08-04T22:30:00.000Z"),
    undefined,
    undefined,
    undefined,
    journal,
  );
});

test("raw material quality journal drafts, lists options, saves, corrects, and filters records", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Иванова Анна",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "laboratory_assistant",
      positionDisplayName: "Лаборант",
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  type Submission = Parameters<
    LaboratoryRawMaterialQualityJournalRepository["create"]
  >[0]["record"];
  const record: Submission = {
    recordDate: "2026-08-05",
    laboratoryAssistant: "Иванова А.А.",
    shiftSupervisor: "Петров П.П.",
    shift: "day",
    clayMeasurements: [
      {
        measurementNumber: 1,
        clayBrand: "Глина ДН-2",
        disintegratorNumber: "1",
        moisture: "8,4",
        sieveResidue3: "0,2",
        sievePass05: "97,5",
      },
    ],
    temperMeasurements: [
      {
        measurementNumber: 1,
        temperBrand: "Шамот ШКИ-44",
        ballMillNumber: "2",
        sieveResidue3: "0,5",
        sieveResidue2: "0,3",
        sieveResidue1: "0,1",
        sievePass05: "12,6",
      },
    ],
    slipMeasurements: [
      { measurementNumber: 1, mixerNumber: "3", temperature: "28", density: "1,64" },
    ],
    runnerMeasurements: [
      {
        runnerNumber: "2",
        chamottePercentage: "70",
        clayPercentage: "30",
        residue0063: "4,1",
        moisture: "6,8",
        isReserve: false,
      },
    ],
    elutriationCoefficient: "0,83",
    recommendationRecipient: "batch_operator",
    recommendationText: "Снизить подачу глины.",
  };
  let savedInput:
    | Parameters<LaboratoryRawMaterialQualityJournalRepository["create"]>[0]
    | undefined;
  let correctedInput:
    | Parameters<LaboratoryRawMaterialQualityJournalRepository["update"]>[0]
    | undefined;
  let requestedFilters:
    | Parameters<LaboratoryRawMaterialQualityJournalRepository["list"]>[0]
    | undefined;
  const journal: LaboratoryRawMaterialQualityJournalRepository = {
    async create(input) {
      savedInput = input;
      return {
        id: "raw-quality-1",
        ...input.record,
        createdAt: "2026-08-05T08:30:00.000Z",
      };
    },
    async update(input) {
      correctedInput = input;
      return {
        before: record,
        record: {
          id: input.id,
          ...input.record,
          createdAt: "2026-08-05T08:30:00.000Z",
        },
      };
    },
    async list(filters) {
      requestedFilters = filters;
      return [{
        id: "raw-quality-1",
        ...record,
        createdAt: "2026-08-05T08:30:00.000Z",
      }];
    },
    async listOptions() {
      return {
        laboratoryAssistants: ["Иванова А.А."],
        shiftSupervisors: ["Петров П.П."],
        clayBrands: ["Глина ДН-2"],
        temperBrands: ["Шамот ШКИ-44"],
      };
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const audit: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };

  await withApiServer(
    async (baseUrl) => {
      const draftResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-draft`,
        { headers },
      );
      const optionsResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-options`,
        { headers },
      );
      const createResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-journal`,
        { method: "POST", headers, body: JSON.stringify(record) },
      );
      const correctionResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-journal/raw-quality-1`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            ...record,
            recommendationText: "Увеличить время перемешивания.",
          }),
        },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-journal?dateFrom=2026-08-01&dateTo=2026-08-31&query=Петров&name=Шамот`,
        { headers },
      );
      const invalidFilterResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-quality-journal?dateTo=2026-02-30`,
        { headers },
      );

      assert.equal(draftResponse.status, 200);
      assert.deepEqual(await draftResponse.json(), {
        recordDate: "2026-08-05",
      });
      assert.equal(optionsResponse.status, 200);
      assert.deepEqual(await optionsResponse.json(), {
        options: await journal.listOptions(),
      });
      assert.equal(createResponse.status, 201);
      assert.equal(correctionResponse.status, 200);
      assert.equal(listResponse.status, 200);
      assert.equal(invalidFilterResponse.status, 400);
      assert.deepEqual(requestedFilters, {
        dateFrom: "2026-08-01",
        dateTo: "2026-08-31",
        query: "Петров",
        nameQuery: "Шамот",
      });
      assert.equal(savedInput?.submittedByUserId, profile.userId);
      assert.equal(savedInput?.submittedByAccountId, profile.activeAccess.accountId);
      assert.equal(correctedInput?.id, "raw-quality-1");
      assert.equal(correctedInput?.correctedByDisplayName, profile.displayName);
      assert.equal(auditEvents[0]?.action, "laboratory_raw_material_quality.submit");
      assert.equal(auditEvents[1]?.action, "laboratory_raw_material_quality.correct");
      assert.equal(
        auditEvents[0]?.details?.find(
          (detail) => detail.label === "Адрес рекомендации",
        )?.value,
        "Шихтовщик",
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    audit,
    undefined,
    passthroughProductionBrands,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    () => new Date("2026-08-04T22:30:00.000Z"),
    undefined,
    undefined,
    undefined,
    undefined,
    journal,
  );
});

test("green product quality journal canonicalizes brands, saves wagon links, corrects, and filters records", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Иванова Анна",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "laboratory_assistant",
      positionDisplayName: "Лаборант",
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  type Submission = Parameters<
    LaboratoryGreenProductQualityJournalRepository["create"]
  >[0]["record"];
  const record: Submission = {
    recordDate: "2026-08-05",
    pressNumber: "3",
    productBrand: "ШКУ-32",
    pressDate: "2026-08-04",
    setter: "Иванов И.И.",
    pressOperator: "Петров П.П.",
    loadingDate: "2026-08-05",
    pieceCount: 480,
    wagonIds: ["wagon-2", "wagon-1"],
    measurements: [
      {
        measurementNumber: 1,
        lengthFirst: "230,5",
        lengthSecond: "231",
        widthFirst: "114",
        widthSecond: "114",
        heightFirst: "64",
        heightSecond: "63,8",
        weight: "3,4",
        mechanicalStrength: "42.5",
        density: "2,11",
        openPorosity: "18,4",
      },
    ],
    pressOperatorRecommendations: "Проверить давление прессования.",
  };
  const wagons = [
    { id: "wagon-2", number: "В-02" },
    { id: "wagon-1", number: "В-01" },
  ];
  const availableWagons = wagons.map((wagon, index) => ({
    ...wagon,
    loadingDate: `2026-08-0${5 - index}`,
    productBrand: "ШКУ-32",
    pressDate: `2026-08-0${4 - index}`,
    pieceCount: 480,
    setter: "Иванов И.И.",
    pressOperator: "Петров П.П.",
  }));
  let savedInput:
    | Parameters<LaboratoryGreenProductQualityJournalRepository["create"]>[0]
    | undefined;
  let correctedInput:
    | Parameters<LaboratoryGreenProductQualityJournalRepository["update"]>[0]
    | undefined;
  let requestedFilters:
    | Parameters<LaboratoryGreenProductQualityJournalRepository["list"]>[0]
    | undefined;
  const journal: LaboratoryGreenProductQualityJournalRepository = {
    async create(input) {
      if (input.record.wagonIds.includes("missing-wagon")) {
        throw new LaboratoryGreenProductQualityWagonUnavailableError();
      }
      if (input.record.wagonIds.includes("different-brand-wagon")) {
        throw new LaboratoryGreenProductQualityWagonBrandMismatchError();
      }
      savedInput = input;
      return {
        id: "green-quality-1",
        ...input.record,
        wagons,
        createdAt: "2026-08-05T08:30:00.000Z",
      };
    },
    async update(input) {
      correctedInput = input;
      return {
        before: { ...record, wagons },
        record: {
          id: input.id,
          ...input.record,
          wagons,
          createdAt: "2026-08-05T08:30:00.000Z",
        },
      };
    },
    async list(filters) {
      requestedFilters = filters;
      return [{
        id: "green-quality-1",
        ...record,
        wagons,
        createdAt: "2026-08-05T08:30:00.000Z",
      }];
    },
    async listOptions() {
      return {
        setters: ["Иванов И.И."],
        pressOperators: ["Петров П.П."],
        wagons: availableWagons,
      };
    },
  };
  const productionBrands: ProductionBrandsDataSource = {
    async list() {
      return ["ШКУ-32"];
    },
    async resolveReferences(references) {
      return {
        ok: true,
        references: references.map((reference) => ({
          ...reference,
          label: "ШКУ-32",
        })),
      };
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const audit: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };

  await withApiServer(
    async (baseUrl) => {
      const draftResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-draft`,
        { headers },
      );
      const optionsResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-options`,
        { headers },
      );
      const createResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ ...record, productBrand: " шку-32 " }),
        },
      );
      const correctionResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal/green-quality-1`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            ...record,
            productBrand: "шку-32",
            measurements: [{ ...record.measurements[0], lengthSecond: "232" }],
          }),
        },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal?dateFrom=2026-08-01&dateTo=2026-08-31&query=Петров&name=ШКУ`,
        { headers },
      );
      const invalidResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ ...record, pressNumber: "9" }),
        },
      );
      const missingWagonResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ ...record, wagonIds: ["missing-wagon"] }),
        },
      );
      const differentBrandResponse = await fetch(
        `${baseUrl}/api/laboratory/green-product-quality-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...record,
            wagonIds: ["wagon-1", "different-brand-wagon"],
          }),
        },
      );

      assert.equal(draftResponse.status, 200);
      assert.deepEqual(await draftResponse.json(), { recordDate: "2026-08-05" });
      assert.equal(optionsResponse.status, 200);
      assert.deepEqual(await optionsResponse.json(), {
        options: await journal.listOptions(),
      });
      assert.equal(createResponse.status, 201);
      assert.equal(correctionResponse.status, 200);
      assert.equal(listResponse.status, 200);
      assert.equal(invalidResponse.status, 400);
      assert.equal(missingWagonResponse.status, 400);
      assert.deepEqual(await missingWagonResponse.json(), {
        error: {
          code: "invalid_response",
          message: "Один или несколько выбранных вагонов отсутствуют в журнале оборота вагонов.",
        },
      });
      assert.equal(differentBrandResponse.status, 400);
      assert.deepEqual(await differentBrandResponse.json(), {
        error: {
          code: "invalid_response",
          message: "Выбраны вагоны с разными марками, выберите с одинаковыми.",
        },
      });
      assert.equal(savedInput?.record.productBrand, "ШКУ-32");
      assert.equal(correctedInput?.record.productBrand, "ШКУ-32");
      assert.equal(correctedInput?.correctedByDisplayName, profile.displayName);
      assert.deepEqual(requestedFilters, {
        dateFrom: "2026-08-01",
        dateTo: "2026-08-31",
        query: "Петров",
        nameQuery: "ШКУ",
      });
      assert.equal(auditEvents[0]?.action, "laboratory_green_product_quality.submit");
      assert.equal(auditEvents[1]?.action, "laboratory_green_product_quality.correct");
      assert.equal(auditEvents.length, 2);
      assert.equal(
        auditEvents[0]?.details?.find((detail) => detail.label === "№№ вагонов")?.value,
        "В-02; В-01",
      );
      assert.match(
        auditEvents[0]?.details?.find(
          (detail) => detail.label === "Линейные размеры и показатели качества",
        )?.value ?? "",
        /Плотность: 2,11, Открытая пористость: 18,4\)$/u,
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    audit,
    undefined,
    productionBrands,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    () => new Date("2026-08-04T22:30:00.000Z"),
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    journal,
  );
});

test("refractory wagon journal creates real wagon options for green product quality control", async () => {
  const profile = buildProductionProfile("worker");
  profile.activeAccess.capabilities = ["business.submit_refractory_reports"];
  profile.activeAccess.navigationItems = ["business.refractory_shop"];
  const initialRecord = {
    id: "wagon-16",
    number: "В-16",
    loadingDate: "2026-08-05",
    productBrand: "ШКУ-32",
    pressDate: "2026-08-04",
    pieceCount: 480,
    setter: "Иванов И.И.",
    pressOperator: "Петров П.П.",
    rawControlDate: null,
    firingOperator: null,
    firingDates: ["2026-08-06"],
    sorter: null,
    sortingDate: null,
    postFiringCondition: null,
    serviceApprovalDate: null,
    createdAt: "2026-08-05T08:00:00.000Z",
  };
  let savedInput: Parameters<RefractoryWagonsRepository["create"]>[0] | undefined;
  let correctedInput: Parameters<RefractoryWagonsRepository["update"]>[0] | undefined;
  const fleetRecord = {
    number: "В-16",
    onBoardDate: null,
    capitalRepairPeriod: "до 12.2024",
    load: "ШБ 5б/к",
    asOfDate: "2026-10-28",
  };
  const refractoryWagons: RefractoryWagonsRepository = {
    async list() {
      return [initialRecord];
    },
    async listFleet() {
      return [fleetRecord];
    },
    async readFleetState() {
      return undefined;
    },
    async readLatestFleetAsOf() {
      return fleetRecord.asOfDate;
    },
    async saveFleetRecord() {
      return "wagon-16";
    },
    async findByIds(ids) {
      return [initialRecord]
        .filter((wagon) => ids.includes(wagon.id))
        .map(({ id, number, productBrand }) => ({ id, number, productBrand }));
    },
    async findBySortingDate() {
      return undefined;
    },
    async replaceReportLifecycle() {},
    async create(input) {
      if (input.wagon.number === "В-16") {
        throw new RefractoryWagonNumberAlreadyExistsError();
      }
      savedInput = input;
      return {
        id: "wagon-17",
        ...input.wagon,
        rawControlDate: null,
        firingOperator: null,
        firingDates: [],
        sorter: null,
        sortingDate: null,
        postFiringCondition: null,
        serviceApprovalDate: null,
        createdAt: "2026-08-06T08:30:00.000Z",
      };
    },
    async update(input) {
      correctedInput = input;
      if (input.id !== initialRecord.id) return undefined;
      return {
        before: initialRecord,
        record: {
          ...initialRecord,
          ...input.wagon,
        },
      };
    },
  };
  const productionBrands: ProductionBrandsDataSource = {
    async list() {
      return ["ШКУ-32"];
    },
    async resolveReferences(references) {
      return {
        ok: true,
        references: references.map((reference) => ({
          ...reference,
          label: "ШКУ-32",
        })),
      };
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const audit: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };

  await withApiServer(
    async (baseUrl) => {
      const listResponse = await fetch(`${baseUrl}/api/refractory-wagons`, {
        headers,
      });
      const createResponse = await fetch(`${baseUrl}/api/refractory-wagons`, {
        method: "POST",
        headers,
        body: JSON.stringify({ number: " В-17 " }),
      });
      const correctionResponse = await fetch(
        `${baseUrl}/api/refractory-wagons/wagon-16`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            number: "В-16А",
            loadingDate: "2026-08-04",
            productBrand: " шку-32 ",
            pressDate: null,
            pieceCount: null,
            setter: " Иванов И.И. ",
            pressOperator: " Петров П.П. ",
          }),
        },
      );
      const duplicateResponse = await fetch(`${baseUrl}/api/refractory-wagons`, {
        method: "POST",
        headers,
        body: JSON.stringify({ number: "В-16" }),
      });

      assert.equal(listResponse.status, 200);
      assert.deepEqual(await listResponse.json(), {
        wagons: [initialRecord],
        fleet: [fleetRecord],
      });
      assert.equal(createResponse.status, 201);
      assert.equal(correctionResponse.status, 200);
      assert.equal(duplicateResponse.status, 409);
      // Каталог вагонов регистрирует только номер; остальные поля заполняет
      // журнал "Оборот вагонов" исправлением.
      assert.equal(savedInput?.wagon.number, "В-17");
      assert.equal(savedInput?.wagon.loadingDate, null);
      assert.equal(savedInput?.wagon.productBrand, null);
      assert.equal(savedInput?.wagon.pressDate, null);
      assert.equal(savedInput?.wagon.pieceCount, null);
      assert.equal(savedInput?.wagon.setter, null);
      assert.equal(savedInput?.wagon.pressOperator, null);
      assert.equal(savedInput?.submittedByUserId, profile.userId);
      assert.equal(
        savedInput?.submittedByAccountId,
        profile.activeAccess.accountId,
      );
      assert.equal(correctedInput?.wagon.productBrand, "ШКУ-32");
      assert.equal(correctedInput?.correctedByUserId, profile.userId);
      assert.equal(correctedInput?.correctedByDisplayName, profile.displayName);
      assert.equal(auditEvents.length, 2);
      assert.equal(auditEvents[0]?.action, "refractory_wagon.create");
      assert.deepEqual(auditEvents[0]?.details, [
        { label: "№ вагона", value: "В-17" },
        { label: "Дата садки", value: "—" },
        { label: "Марка", value: "—" },
        { label: "Дата пресса", value: "—" },
        { label: "Кол-во шт.", value: "—" },
        { label: "Садчик", value: "—" },
        { label: "Прессовщик", value: "—" },
      ]);
      assert.equal(auditEvents[1]?.action, "refractory_wagon.correct");
      assert.deepEqual(auditEvents[1]?.details, [
        { label: "№ вагона", value: "В-16 → В-16А" },
        { label: "Дата садки", value: "2026-08-05 → 2026-08-04" },
        { label: "Марка", value: "ШКУ-32 → ШКУ-32" },
        { label: "Дата пресса", value: "2026-08-04 → —" },
        { label: "Кол-во шт.", value: "480 → —" },
        { label: "Садчик", value: "Иванов И.И. → Иванов И.И." },
        { label: "Прессовщик", value: "Петров П.П. → Петров П.П." },
      ]);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    audit,
    undefined,
    productionBrands,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    refractoryWagons,
  );
});

test("wagon inspection endpoint writes the verdict with an audit event", async () => {
  const profile = buildProductionProfile("worker");
  profile.activeAccess.capabilities = ["business.submit_refractory_reports"];
  profile.activeAccess.navigationItems = ["business.refractory_shop"];
  const inspectionRecord = {
    id: "inspection-1",
    wagonId: "wagon-16",
    wagonNumber: "В-16",
    sortingDate: "2026-08-11",
    condition: "Можно эксплуатировать" as const,
    approvalDate: "2026-08-12",
    inspectedByDisplayName: profile.displayName,
    createdAt: "2026-08-12T09:00:00.000Z",
  };
  let savedInput:
    | Parameters<RefractoryWagonInspectionsRepository["create"]>[0]
    | undefined;
  const refractoryWagonInspections: RefractoryWagonInspectionsRepository = {
    async list() {
      return [inspectionRecord];
    },
    async create(input) {
      savedInput = input;
      if (input.inspection.wagonId === "missing-wagon") return undefined;
      if (input.inspection.wagonId === "approved-wagon") {
        throw new RefractoryWagonInspectionNotAllowedError();
      }
      return { ...inspectionRecord, condition: input.inspection.condition };
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const audit: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };
  const inspect = (baseUrl: string, wagonId: string) =>
    fetch(`${baseUrl}/api/refractory-wagon-inspections`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        wagonId,
        condition: "Можно эксплуатировать",
        approvalDate: "2026-08-12",
      }),
    });

  await withApiServer(
    async (baseUrl) => {
      const listResponse = await fetch(
        `${baseUrl}/api/refractory-wagon-inspections`,
        { headers },
      );
      const createResponse = await inspect(baseUrl, "wagon-16");
      const missingResponse = await inspect(baseUrl, "missing-wagon");
      const notAwaitingResponse = await inspect(baseUrl, "approved-wagon");
      const invalidResponse = await fetch(
        `${baseUrl}/api/refractory-wagon-inspections`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            wagonId: "wagon-16",
            condition: "Требуется ремонт футеровки",
            approvalDate: "2026-08-12",
          }),
        },
      );

      assert.equal(listResponse.status, 200);
      assert.deepEqual(await listResponse.json(), {
        inspections: [inspectionRecord],
      });
      assert.equal(createResponse.status, 201);
      assert.equal(missingResponse.status, 404);
      assert.equal(notAwaitingResponse.status, 409);
      assert.equal(invalidResponse.status, 400);
      assert.equal(savedInput?.inspectedByUserId, profile.userId);
      assert.equal(savedInput?.inspectedByDisplayName, profile.displayName);
      assert.equal(auditEvents.length, 1);
      assert.equal(auditEvents[0]?.action, "refractory_wagon.inspect");
      assert.deepEqual(auditEvents[0]?.details, [
        { label: "№ вагона", value: "В-16" },
        { label: "Дата сортировки", value: "2026-08-11" },
        {
          label: "Состояние вагона после обжига",
          value: "Можно эксплуатировать",
        },
        {
          label: "Дата осмотра",
          value: "2026-08-12",
        },
      ]);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    audit,
    undefined,
    passthroughProductionBrands,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    refractoryWagonInspections,
  );
});

test("laboratory assistant operates refractory wagons and only the firing shift report", async () => {
  const profile = buildProductionProfile("worker");
  profile.activeAccess.position = "laboratory_assistant";
  profile.activeAccess.navigationItems = ["business.laboratory_results"];
  profile.activeAccess.capabilities = ["business.manage_laboratory_results"];
  const shiftReport = (
    id: string,
    reportType: RefractoryReportRevision["reportType"],
  ): RefractoryReportRevision => ({
    id,
    reportType,
    reportDate: "2026-07-20",
    shiftNumber: 1,
    payload: {},
    totals: {},
    revisionNumber: 1,
    status: "approved",
    submittedByUserId: "operator-user",
    submittedByAccountId: "operator-access",
    masterDisplayName: "Мастер ОЦ",
    submittedAt: "2026-07-20T08:00:00.000Z",
  } as RefractoryReportRevision);
  const submittedReportTypes: string[] = [];
  const reports: RefractoryReportsRepository = {
    ...emptyRefractoryReports,
    async listLatestForShift() {
      return [shiftReport("cosh-1", "cosh"), shiftReport("firing-1", "firing")];
    },
    async listRecentForSubmitter() {
      return [shiftReport("cosh-1", "cosh"), shiftReport("firing-1", "firing")];
    },
    async submit(input) {
      submittedReportTypes.push(input.report.reportType);
      return {
        ...shiftReport("firing-2", input.report.reportType),
        ...input.report,
        status: "pending",
      } as RefractoryReportRevision;
    },
  };
  const createdWagonNumbers: string[] = [];
  const refractoryWagons: RefractoryWagonsRepository = {
    ...emptyRefractoryWagonFleet,
    async create(input) {
      createdWagonNumbers.push(input.wagon.number);
      return {
        id: "wagon-20",
        number: input.wagon.number,
        loadingDate: null,
        productBrand: null,
        pressDate: null,
        pieceCount: null,
        setter: null,
        pressOperator: null,
        rawControlDate: null,
        firingOperator: null,
        firingDates: [],
        sorter: null,
        sortingDate: null,
        postFiringCondition: null,
        serviceApprovalDate: null,
        createdAt: "2026-07-20T08:00:00.000Z",
      };
    },
    async list() {
      return [];
    },
    async findByIds(ids) {
      return ids.includes("wagon-17")
        ? [{ id: "wagon-17", number: "В-17", productBrand: "ША" }]
        : [];
    },
    async findBySortingDate() {
      return undefined;
    },
    async replaceReportLifecycle() {},
    async update() {
      return undefined;
    },
  };
  const refractoryWagonInspections: RefractoryWagonInspectionsRepository = {
    async list() {
      return [];
    },
    async create() {
      return undefined;
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };
  const postReport = (baseUrl: string, body: unknown) =>
    fetch(`${baseUrl}/api/refractory-reports`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

  await withApiServer(
    async (baseUrl) => {
      const wagonsResponse = await fetch(`${baseUrl}/api/refractory-wagons`, {
        headers,
      });
      const createWagonResponse = await fetch(
        `${baseUrl}/api/refractory-wagons`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            number: "В-20",
            loadingDate: null,
            productBrand: null,
            pressDate: null,
            pieceCount: null,
            setter: null,
            pressOperator: null,
          }),
        },
      );
      const inspectResponse = await fetch(
        `${baseUrl}/api/refractory-wagon-inspections`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            wagonId: "missing-wagon",
            condition: "Можно эксплуатировать",
            approvalDate: "2026-07-20",
          }),
        },
      );
      const pendingResponse = await fetch(
        `${baseUrl}/api/refractory-reports/pending`,
        { headers },
      );
      const decisionResponse = await fetch(
        `${baseUrl}/api/refractory-reports/firing-1/decision`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ decision: "approve" }),
        },
      );
      const inspectionsResponse = await fetch(
        `${baseUrl}/api/refractory-wagon-inspections`,
        { headers },
      );
      const banksResponse = await fetch(
        `${baseUrl}/api/refractory-reports/banks?date=2026-07-20&shift=1`,
        { headers },
      );
      const ownResponse = await fetch(`${baseUrl}/api/refractory-reports/own`, {
        headers,
      });
      const shiftResponse = await fetch(
        `${baseUrl}/api/refractory-reports?date=2026-07-20&shift=1`,
        { headers },
      );
      const coshResponse = await postReport(baseUrl, {
        reportType: "cosh",
        reportDate: "2026-07-20",
        shiftNumber: 1,
        payload: {},
      });
      const firingResponse = await postReport(baseUrl, {
        reportType: "firing",
        reportDate: "2026-07-20",
        shiftNumber: 1,
        payload: {
          rows: [{ sortingWagons: [{ id: "wagon-17" }], quantityPieces: 10 }],
        },
      });

      assert.equal(wagonsResponse.status, 200);
      assert.equal(createWagonResponse.status, 201);
      assert.deepEqual(createdWagonNumbers, ["В-20"]);
      assert.equal(inspectionsResponse.status, 200);
      // Проверка прав пройдена: репозиторий не нашёл вагон.
      assert.equal(inspectResponse.status, 404);
      assert.equal(banksResponse.status, 403);
      assert.equal(pendingResponse.status, 403);
      assert.equal(decisionResponse.status, 403);
      assert.equal(ownResponse.status, 200);
      const ownPayload = await ownResponse.json() as {
        reports: Array<{ id: string }>;
      };
      assert.deepEqual(
        ownPayload.reports.map((report) => report.id),
        ["firing-1"],
      );
      assert.equal(shiftResponse.status, 200);
      const shiftPayload = await shiftResponse.json() as {
        reports: Array<{ id: string }>;
      };
      assert.deepEqual(
        shiftPayload.reports.map((report) => report.id),
        ["firing-1"],
      );
      assert.equal(coshResponse.status, 403);
      assert.equal(firingResponse.status, 201);
      assert.deepEqual(submittedReportTypes, ["firing"]);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    reports,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    refractoryWagons,
    refractoryWagonInspections,
  );

  // Лаборант-диспетчер видит всю смену и тоже отправляет `Обжиг/Сортировка`.
  const reviewerProfile = buildProductionProfile("worker");
  reviewerProfile.activeAccess.capabilities = [
    "business.manage_laboratory_results",
    "business.review_refractory_reports",
  ];
  submittedReportTypes.length = 0;
  await withApiServer(
    async (baseUrl) => {
      const shiftResponse = await fetch(
        `${baseUrl}/api/refractory-reports?date=2026-07-20&shift=1`,
        { headers },
      );
      const coshResponse = await postReport(baseUrl, {
        reportType: "cosh",
        reportDate: "2026-07-20",
        shiftNumber: 1,
        payload: {},
      });
      const firingResponse = await postReport(baseUrl, {
        reportType: "firing",
        reportDate: "2026-07-20",
        shiftNumber: 1,
        payload: {
          rows: [{ sortingWagons: [{ id: "wagon-17" }], quantityPieces: 10 }],
        },
      });

      const shiftPayload = await shiftResponse.json() as {
        reports: Array<{ id: string }>;
      };
      assert.deepEqual(
        shiftPayload.reports.map((report) => report.id),
        ["cosh-1", "firing-1"],
      );
      assert.equal(coshResponse.status, 403);
      assert.equal(firingResponse.status, 201);
      assert.deepEqual(submittedReportTypes, ["firing"]);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile: reviewerProfile }),
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    reports,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    refractoryWagons,
    refractoryWagonInspections,
  );
});

test("refractory wagon journals stay closed without shop or laboratory capability", async () => {
  for (const capability of [
    "business.view_laboratory_results",
    "business.review_raw_material_warehouse",
  ] as const) {
    const profile = buildProductionProfile("worker");
    profile.activeAccess.capabilities = [capability];

    await withApiServer(
      async (baseUrl) => {
        for (const path of [
          "/api/refractory-wagons",
          "/api/refractory-wagon-inspections",
          "/api/refractory-reports?date=2026-07-20&shift=1",
          "/api/refractory-reports/own",
        ]) {
          const response = await fetch(`${baseUrl}${path}`, {
            headers: { Cookie: "smb_session=prod-session" },
          });
          assert.equal(response.status, 403, `${capability} ${path}`);
        }
      },
      dispatcherSubmissions,
      emptyReferenceDataSource,
      undefined,
      undefined,
      adminDatabase,
      productionConfig,
      buildAuthService({ profile }),
    );
  }
});

test("production section reads the wagon catalog and changes nothing", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["business.production"];
  profile.activeAccess.capabilities = ["business.view_production"];
  const wagon: RefractoryWagonRecord = {
    id: "wagon-17",
    number: "В-17",
    loadingDate: "2026-07-20",
    productBrand: "ША",
    pressDate: null,
    pieceCount: null,
    setter: null,
    pressOperator: null,
    rawControlDate: null,
    firingOperator: null,
    firingDates: ["2026-07-22"],
    sorter: null,
    sortingDate: null,
    postFiringCondition: "Можно эксплуатировать",
    serviceApprovalDate: null,
    createdAt: "2026-07-20T08:00:00.000Z",
  };
  const fleetRecord = {
    number: "В-17",
    onBoardDate: "2020-05-01",
    capitalRepairPeriod: "до 12.2024",
    load: "ША",
    asOfDate: "2026-10-28",
  };
  const mutations: string[] = [];
  const refractoryWagons: RefractoryWagonsRepository = {
    ...emptyRefractoryWagonFleet,
    async listFleet() {
      return [fleetRecord];
    },
    async create() {
      mutations.push("create");
      throw new Error("not used");
    },
    async list() {
      return [wagon];
    },
    async findByIds() {
      return [];
    },
    async findBySortingDate() {
      return undefined;
    },
    async replaceReportLifecycle() {
      mutations.push("lifecycle");
    },
    async update() {
      mutations.push("update");
      return undefined;
    },
  };
  const refractoryWagonInspections: RefractoryWagonInspectionsRepository = {
    async list() {
      mutations.push("inspections.list");
      return [];
    },
    async create() {
      mutations.push("inspections.create");
      return undefined;
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };
  const wagonBody = JSON.stringify({
    number: "В-20",
    loadingDate: null,
    productBrand: null,
    pressDate: null,
    pieceCount: null,
    setter: null,
    pressOperator: null,
  });

  await withApiServer(
    async (baseUrl) => {
      const listResponse = await fetch(`${baseUrl}/api/refractory-wagons`, {
        headers,
      });
      assert.equal(listResponse.status, 200);
      assert.deepEqual(await listResponse.json(), {
        wagons: [wagon],
        fleet: [fleetRecord],
      });

      for (const [method, path, body] of [
        ["POST", "/api/refractory-wagons", wagonBody],
        ["PATCH", "/api/refractory-wagons/wagon-17", wagonBody],
        ["GET", "/api/refractory-wagons/wagon-17", undefined],
        ["GET", "/api/refractory-wagon-inspections", undefined],
        [
          "POST",
          "/api/refractory-wagon-inspections",
          JSON.stringify({
            wagonId: "wagon-17",
            condition: "В ремонт",
            approvalDate: "2026-07-20",
          }),
        ],
        ["GET", "/api/refractory-reports?date=2026-07-20&shift=1", undefined],
        ["GET", "/api/refractory-reports/own", undefined],
      ] as const) {
        const response = await fetch(`${baseUrl}${path}`, {
          method,
          headers,
          body,
        });
        assert.equal(response.status, 403, `${method} ${path}`);
      }
      assert.deepEqual(mutations, []);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    emptyRefractoryReports,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    refractoryWagons,
    refractoryWagonInspections,
  );
});

test("chemical analysis journal links available samples from both source journals", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Иванова Анна",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "laboratory_assistant",
      positionDisplayName: "Лаборант",
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  const registeredSampleOption: LaboratoryChemicalAnalysisSampleOption = {
    sampleSource: "sample_registration" as const,
    sampleId: "sample-registration-1",
    laboratorySampleCode: "ЛП-2026-017",
    sampleNumber: "17-А",
    sampleName: "Шамот молотый",
    sampleDate: "2026-07-29",
    registrationDate: "2026-07-30",
  };
  const unshapedSampleOption: LaboratoryChemicalAnalysisSampleOption = {
    sampleSource: "unshaped_product" as const,
    sampleId: "unshaped-product-sample-18",
    laboratorySampleCode: ".18",
    sampleNumber: "18",
    sampleName: "Мертель МШ-28",
    sampleDate: "2026-08-04",
  };
  const contestedSampleOption: LaboratoryChemicalAnalysisSampleOption = {
    ...registeredSampleOption,
    sampleId: "sample-registration-contested",
    laboratorySampleCode: "ЛП-2026-018",
    sampleNumber: "18-А",
  };
  const sampleJournal: LaboratorySampleRegistrationJournalRepository = {
    async create() {
      throw new Error("not used");
    },
    async update() {
      throw new Error("not used");
    },
    async list() {
      return [];
    },
    async getNextSampleNumber() {
      throw new Error("not used");
    },
    async listSamplingLocations() {
      return [];
    },
    async listLaboratoryAssistants() {
      return [];
    },
    async listOptions(filters) {
      return [];
    },
    async findOptionById() {
      return undefined;
    },
    async listPendingTransmissions() {
      return [];
    },
    async claimTransmission() {
      throw new Error("not used");
    },
  };
  let savedInput:
    | Parameters<LaboratoryChemicalAnalysisJournalRepository["create"]>[0]
    | undefined;
  let requestedFilters:
    | Parameters<LaboratoryChemicalAnalysisJournalRepository["list"]>[0]
    | undefined;
  let correctedInput:
    | Parameters<LaboratoryChemicalAnalysisJournalRepository["update"]>[0]
    | undefined;
  let requestedSampleFilters:
    | Parameters<
      LaboratoryChemicalAnalysisJournalRepository["listAvailableSampleOptions"]
    >[0]
    | undefined;
  const chemicalJournal: LaboratoryChemicalAnalysisJournalRepository = {
    async create(input) {
      if (input.analysis.sampleId === contestedSampleOption.sampleId) {
        throw new LaboratoryChemicalAnalysisSampleUnavailableError();
      }
      savedInput = input;
      const selectedSample = input.analysis.sampleSource === "unshaped_product"
        ? unshapedSampleOption
        : registeredSampleOption;
      return {
        id: "chemical-analysis-1",
        ...input.analysis,
        laboratorySampleCode: selectedSample.laboratorySampleCode,
        sampleNumber: selectedSample.sampleNumber,
        sampleName: selectedSample.sampleName,
        sampleDate: selectedSample.sampleDate,
        ...(selectedSample.registrationDate === undefined
          ? {}
          : { registrationDate: selectedSample.registrationDate }),
        createdAt: "2026-07-30T08:30:00.000Z",
      };
    },
    async update(input) {
      correctedInput = input;
      const beforeAnalysis = savedInput?.analysis ?? analysis;
      const beforeSample = beforeAnalysis.sampleSource === "unshaped_product"
        ? unshapedSampleOption
        : registeredSampleOption;
      const selectedSample = input.analysis.sampleSource === "unshaped_product"
        ? unshapedSampleOption
        : registeredSampleOption;
      return {
        before: {
          id: input.id,
          ...beforeAnalysis,
          laboratorySampleCode: beforeSample.laboratorySampleCode,
          sampleNumber: beforeSample.sampleNumber,
          sampleName: beforeSample.sampleName,
          sampleDate: beforeSample.sampleDate,
          ...(beforeSample.registrationDate === undefined
            ? {}
            : { registrationDate: beforeSample.registrationDate }),
          createdAt: "2026-07-30T08:30:00.000Z",
        },
        record: {
          id: input.id,
          ...input.analysis,
          laboratorySampleCode: selectedSample.laboratorySampleCode,
          sampleNumber: selectedSample.sampleNumber,
          sampleName: selectedSample.sampleName,
          sampleDate: selectedSample.sampleDate,
          ...(selectedSample.registrationDate === undefined
            ? {}
            : { registrationDate: selectedSample.registrationDate }),
          createdAt: "2026-07-30T08:30:00.000Z",
        },
      };
    },
    async list(filters) {
      requestedFilters = filters;
      return savedInput === undefined
        ? []
        : [{
            id: "chemical-analysis-1",
            ...savedInput.analysis,
            laboratorySampleCode: unshapedSampleOption.laboratorySampleCode,
            sampleNumber: unshapedSampleOption.sampleNumber,
            sampleName: unshapedSampleOption.sampleName,
            sampleDate: unshapedSampleOption.sampleDate,
            createdAt: "2026-07-30T08:30:00.000Z",
          }];
    },
    async listAvailableSampleOptions(filters) {
      requestedSampleFilters = filters;
      return [registeredSampleOption, unshapedSampleOption];
    },
    async findSampleOption(reference, options) {
      if (options?.excludeAnalysisId !== undefined) return undefined;
      return [
        registeredSampleOption,
        unshapedSampleOption,
        contestedSampleOption,
      ].find(
        (sample) =>
          sample.sampleSource === reference.sampleSource &&
          sample.sampleId === reference.sampleId,
      );
    },
    async getNextLaboratoryAnalysisNumber() {
      return "44";
    },
    async listLaboratoryAssistants() {
      return ["Петрова П.П.", "Иванова А.А."];
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const audit: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const headers = {
    "Content-Type": "application/json",
    Cookie: "smb_session=prod-session",
  };
  const analysis = {
    sampleSource: "unshaped_product" as const,
    sampleId: "unshaped-product-sample-18",
  };

  await withApiServer(
    async (baseUrl) => {
      const draftResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-draft`,
        { headers },
      );
      const invalidProtocolResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal/protocol.pdf?dateFrom=2026-02-30`,
        { headers },
      );
      const emptyProtocolResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal/protocol.pdf?query=missing`,
        { headers },
      );
      const createResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(analysis),
        },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal?dateFrom=2026-07-01&dateTo=2026-07-31&query=ЛП-2026-017&sampleQuery=Шамот`,
        { headers },
      );
      const protocolResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal/protocol.pdf?dateFrom=2026-07-01&dateTo=2026-07-31&query=ЛП-2026-017`,
        { headers },
      );
      const unknownSampleResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...analysis,
            sampleId: "missing-sample",
          }),
        },
      );
      const contestedSampleResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            sampleSource: contestedSampleOption.sampleSource,
            sampleId: contestedSampleOption.sampleId,
          }),
        },
      );
      const correction = {
        sampleSource: "sample_registration" as const,
        sampleId: "sample-registration-1",
        laboratoryAnalysisNumber: "45",
        batchNumber: "П-44",
        chemicalAnalysisDate: "2026-08-04",
        al2o3: "31,8",
      };
      const correctionResponse = await fetch(
        `${baseUrl}/api/laboratory/chemical-analysis-journal/chemical-analysis-1`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify(correction),
        },
      );

      assert.equal(draftResponse.status, 200);
      assert.deepEqual(await draftResponse.json(), {
        laboratoryAnalysisNumber: "44",
        laboratoryAssistants: ["Петрова П.П.", "Иванова А.А."],
      });
      assert.equal(invalidProtocolResponse.status, 400);
      assert.equal(emptyProtocolResponse.status, 404);
      assert.deepEqual(await emptyProtocolResponse.json(), {
        error: {
          code: "not_found",
          message: "По выбранным фильтрам нет химических анализов для протокола.",
        },
      });
      assert.equal(createResponse.status, 201);
      assert.equal(listResponse.status, 200);
      assert.equal(protocolResponse.status, 200);
      assert.equal(
        protocolResponse.headers.get("content-type"),
        "application/pdf",
      );
      assert.match(
        protocolResponse.headers.get("content-disposition") ?? "",
        /filename\*=UTF-8''%D0%9F%D1%80%D0%BE%D1%82%D0%BE%D0%BA%D0%BE%D0%BB%20%D0%BE%D1%82%D0%B1%D0%BE%D1%80%D0%B0%20%D0%BF%D1%80%D0%BE%D0%B1\.pdf/u,
      );
      assert.equal(
        Buffer.from(await protocolResponse.arrayBuffer()).subarray(0, 5).toString("ascii"),
        "%PDF-",
      );
      assert.deepEqual(await listResponse.json(), {
        records: [{
          id: "chemical-analysis-1",
          ...analysis,
          laboratorySampleCode: ".18",
          sampleNumber: "18",
          sampleName: "Мертель МШ-28",
          sampleDate: "2026-08-04",
          createdAt: "2026-07-30T08:30:00.000Z",
        }],
        sampleOptions: [registeredSampleOption, unshapedSampleOption],
      });
      assert.equal(unknownSampleResponse.status, 400);
      assert.equal(contestedSampleResponse.status, 409);
      assert.deepEqual(await contestedSampleResponse.json(), {
        error: {
          code: "invalid_response",
          message: "Для выбранной пробы уже сохранён химический анализ.",
        },
      });
      assert.equal(correctionResponse.status, 200);
      assert.deepEqual(await correctionResponse.json(), {
        record: {
          id: "chemical-analysis-1",
          ...correction,
          laboratorySampleCode: "ЛП-2026-017",
          sampleNumber: "17-А",
          sampleName: "Шамот молотый",
          sampleDate: "2026-07-29",
          registrationDate: "2026-07-30",
          createdAt: "2026-07-30T08:30:00.000Z",
        },
      });
      assert.deepEqual(requestedFilters, {
        dateFrom: "2026-07-01",
        dateTo: "2026-07-31",
        query: "ЛП-2026-017",
      });
      assert.deepEqual(requestedSampleFilters, { query: "Шамот" });
      assert.equal(savedInput?.submittedByUserId, profile.userId);
      assert.equal(savedInput?.submittedByAccountId, profile.activeAccess.accountId);
      assert.deepEqual(correctedInput, {
        id: "chemical-analysis-1",
        analysis: correction,
        correctedByUserId: profile.userId,
        correctedByAccountId: profile.activeAccess.accountId,
        correctedByDisplayName: profile.displayName,
      });
      assert.equal(
        auditEvents[0]?.action,
        "laboratory_chemical_analysis.submit",
      );
      assert.equal(
        auditEvents[0]?.targetType,
        "laboratory_chemical_analysis",
      );
      assert.equal(auditEvents[0]?.targetId, "chemical-analysis-1");
      assert.deepEqual(auditEvents[0]?.details, [
        {
          label: "Код лабораторной пробы",
          value: ".18",
        },
      ]);
      assert.equal(
        auditEvents[1]?.action,
        "laboratory_chemical_analysis.correct",
      );
      assert.equal(auditEvents[1]?.targetId, "chemical-analysis-1");
      assert.deepEqual(auditEvents[1]?.details, [
        {
          label: "Код лабораторной пробы",
          value: ".18 → ЛП-2026-017",
        },
        {
          label: "Номер лабораторного анализа",
          value: "— → 45",
        },
        {
          label: "Дата хим. анализа",
          value: "— → 2026-08-04",
        },
        {
          label: "Номер партии",
          value: "— → П-44",
        },
      ]);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    audit,
    undefined,
    passthroughProductionBrands,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    sampleJournal,
    chemicalJournal,
  );
});

test("laboratory PDF protocols require an authenticated laboratory access", async () => {
  await withApiServer(
    async (baseUrl) => {
      const responses = await Promise.all([
        fetch(`${baseUrl}/api/laboratory/results/laboratory-result-1/protocol.pdf`),
        fetch(`${baseUrl}/api/laboratory/chemical-analysis-journal/protocol.pdf`),
      ]);

      for (const response of responses) {
        assert.equal(response.status, 401);
        assert.match(
          response.headers.get("content-type") ?? "",
          /application\/json/u,
        );
      }
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
  );
});

test("dispatcher reads current bank materials and manual calculation data by date", async () => {
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() {
      throw new Error("Assignments are not created through the dispatcher endpoint.");
    },
    async listCurrent() {
      return [
        buildLaboratoryBankAssignment(1, "ШКИ-66", 1.16),
        buildLaboratoryBankAssignment(3, "ШГР-1", 1.24),
      ];
    },
    async listHistory() {
      throw new Error("Dispatcher bank contents must not expose assignment history.");
    },
  };
  const requestedReportDates: string[][] = [];
  const refractoryReports: RefractoryReportsRepository = {
    async submit() { throw new Error("not used"); },
    async listLatestForShift() { return []; },
    async findLatestApprovedCoshBefore() { return undefined; },
    async listLatestApprovedCoshForDates(input) {
      requestedReportDates.push([...input.reportDates]);
      return [
        buildApprovedCoshReport({
          id: "cosh-previous",
          reportDate: "2026-07-22",
          shiftNumber: 2,
          measurements: [1.25, 1.5, 1.75],
        }),
        buildApprovedCoshReport({
          id: "cosh-current",
          reportDate: "2026-07-23",
          shiftNumber: 1,
          measurements: [1.1, 1.4, 1.6],
        }),
      ];
    },
    async listCoshMasterOptions() { return ["Сидоров С.С."]; },
    async listPending() { return []; },
    async listRecentForSubmitter() { return []; },
    async review() { throw new Error("not used"); },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return {
        points: [
          { heightMeters: 0, volumeCubicMeters: 0 },
          { heightMeters: 4, volumeCubicMeters: 100 },
        ],
      };
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() { throw new Error("not used"); },
    async update() { throw new Error("not used"); },
    async list() { return { records: [], averageBulkDensity: null }; },
    async findLatestCreated() { return undefined; },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities() {
      return [
        {
          material: "ШКИ-66",
          averageBulkDensityTonsPerCubicMeter: 1.16,
          sampleCount: 10,
          latestRecordDate: "2026-07-23",
        },
        {
          material: "ШГР-1",
          averageBulkDensityTonsPerCubicMeter: 1.24,
          sampleCount: 10,
          latestRecordDate: "2026-07-22",
        },
      ];
    },
  };
  const repository = buildRepositoryWithHistory([
    {
      id: "dispatcher-production-with-master",
      formId: "production",
      formTitle: "Выработка",
      payload: {
        reportDate: "22.07.2026",
        coshMaster: "Новый мастер ЦОШ",
        jarMaterial1: "ШКИ-66",
        jarShipmentEnd1: "16",
        jarMaterial3: "ШГР-1",
        jarShipmentEnd3: "53",
      },
      summary: "Выработка за 22.07.2026",
      status: "received",
      submittedByAccountId: "dispatcher-1",
      submittedAt: "2026-07-22T18:00:00.000Z",
      receivedAt: "2026-07-22T18:00:01.000Z",
    },
  ]);

  await withApiServer(
    async (baseUrl) => {
      const unauthorizedResponse = await fetch(
        `${baseUrl}/api/dispatcher/production-bank-contents?date=2026-07-23`,
      );
      const headers = await createDispatcherHeaders(baseUrl);
      const missingDateResponse = await fetch(
        `${baseUrl}/api/dispatcher/production-bank-contents`,
        { headers },
      );
      const response = await fetch(
        `${baseUrl}/api/dispatcher/production-bank-contents?date=2026-07-23`,
        { headers },
      );

      assert.equal(unauthorizedResponse.status, 401);
      assert.equal(missingDateResponse.status, 400);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        reportDate: "2026-07-23",
        previousReportDate: "2026-07-22",
        bankContents: [
          { bankNumber: 1, materialLabel: "ШКИ-66" },
          { bankNumber: 3, materialLabel: "ШГР-1" },
        ],
        bankMeasurements: [
          {
            bankNumber: 1,
            start: 12.5,
            shipmentStart: 17.5,
            end: 11,
            shipmentEnd: 16,
          },
          {
            bankNumber: 2,
            start: 30,
            shipmentStart: 35,
            end: 28,
            shipmentEnd: 33,
          },
          {
            bankNumber: 3,
            start: 52.5,
            shipmentStart: 57.5,
            end: 48,
            shipmentEnd: 53,
          },
        ],
        bankInput: {
          currentAssignments: [
            {
              assignmentId: "assignment-1",
              bankNumber: 1,
              materialLabel: "ШКИ-66",
              bulkDensityTonsPerCubicMeter: 1.16,
              bulkDensitySource: "rotary_kiln_2_journal",
              bulkDensitySampleCount: 10,
              bulkDensityLatestRecordDate: "2026-07-23",
              assignedAt: "2026-07-23T08:00:00.000Z",
            },
            {
              assignmentId: "assignment-3",
              bankNumber: 3,
              materialLabel: "ШГР-1",
              bulkDensityTonsPerCubicMeter: 1.24,
              bulkDensitySource: "rotary_kiln_2_journal",
              bulkDensitySampleCount: 10,
              bulkDensityLatestRecordDate: "2026-07-22",
              assignedAt: "2026-07-23T08:00:00.000Z",
            },
          ],
          volumeReference: {
            points: [
              { heightMeters: 0, volumeCubicMeters: 0 },
              { heightMeters: 4, volumeCubicMeters: 100 },
            ],
          },
          coshMasterOptions: ["Новый мастер ЦОШ", "Сидоров С.С."],
          previousShipments: [
            { bankNumber: 1, materialLabel: "ШКИ-66", shipmentMassTons: 16 },
            { bankNumber: 3, materialLabel: "ШГР-1", shipmentMassTons: 53 },
          ],
        },
        bankReport: {
          reportDate: "2026-07-23",
          shiftNumber: 1,
          coshMaster: "Мастер ЦОШ",
          banks: [
            {
              bankNumber: 1,
              materialLabel: "Материал 1",
              measurements: [1.1, 1.1],
              averageHeightMeters: 1.1,
              bulkDensityTonsPerCubicMeter: 1,
              bulkDensityLatestRecordDate: "2026-07-23",
              volumeCubicMeters: 11,
              materialMassTons: 11,
              loadedTons: 10,
              shippedTons: 5,
              shipmentMassTons: 16,
            },
            {
              bankNumber: 2,
              materialLabel: "Материал 2",
              measurements: [1.4, 1.4],
              averageHeightMeters: 1.4,
              bulkDensityTonsPerCubicMeter: 2,
              bulkDensityLatestRecordDate: "2026-07-23",
              volumeCubicMeters: 14,
              materialMassTons: 28,
              loadedTons: 10,
              shippedTons: 5,
              shipmentMassTons: 33,
            },
            {
              bankNumber: 3,
              materialLabel: "Материал 3",
              measurements: [1.6, 1.6],
              averageHeightMeters: 1.6,
              bulkDensityTonsPerCubicMeter: 3,
              bulkDensityLatestRecordDate: "2026-07-23",
              volumeCubicMeters: 16,
              materialMassTons: 48,
              loadedTons: 10,
              shippedTons: 5,
              shipmentMassTons: 53,
            },
          ],
        },
      });
      assert.deepEqual(requestedReportDates, [
        ["2026-07-22", "2026-07-23"],
      ]);
    },
    repository,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    refractoryReports,
    undefined,
    undefined,
    laboratoryBankAssignments,
    bankVolumeReferenceDataSource,
    undefined,
    rotaryKiln2FiringJournal,
  );
});

test("production submission calculates dispatcher-entered bank measurements", async () => {
  let createdDraft: ValidatedDispatcherSubmissionDraft | undefined;
  const repository = buildRepositoryWithHistory([
    {
      id: "production-previous-day",
      formId: "production",
      formTitle: "Выработка",
      payload: {
        reportDate: "22.07.2026",
        jarMaterial1: "ШКИ",
        jarEnd1: "9",
        jarShipmentEnd1: "11",
        jarMaterial2: "ШКИ-66",
        jarEnd2: "29",
        jarShipmentEnd2: "31",
        jarMaterial3: "ШГР-1",
        jarEnd3: "59",
        jarShipmentEnd3: "61",
      },
      summary: "Выработка за 22.07.2026",
      status: "received",
      submittedByAccountId: "dispatcher-1",
      submittedAt: "2026-07-22T18:00:00.000Z",
      receivedAt: "2026-07-22T18:00:01.000Z",
    },
  ], (draft) => {
    createdDraft = draft;
  });
  const assignments = [
    buildLaboratoryBankAssignment(1, "ШКИ", 1),
    buildLaboratoryBankAssignment(2, "ШКИ-66", 2),
    buildLaboratoryBankAssignment(3, "ШГР-28", 3),
  ];
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() { throw new Error("not used"); },
    async listCurrent() { return assignments; },
    async listHistory() { return assignments; },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return { points: [
        { heightMeters: 0, volumeCubicMeters: 0 },
        { heightMeters: 1, volumeCubicMeters: 10 },
        { heightMeters: 2, volumeCubicMeters: 20 },
        { heightMeters: 3, volumeCubicMeters: 30 },
      ] };
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() { throw new Error("not used"); },
    async update() { throw new Error("not used"); },
    async list() { return { records: [], averageBulkDensity: null }; },
    async findLatestCreated() { return undefined; },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities() {
      return assignments.map((assignment) => ({
        material: assignment.materialLabel,
        averageBulkDensityTonsPerCubicMeter:
          assignment.bulkDensityTonsPerCubicMeter,
        sampleCount: 10,
        latestRecordDate: "2026-07-23",
      }));
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = await createDispatcherHeaders(baseUrl);
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          formId: "production",
          payload: {
            reportDate: "2026-07-23",
            granulationPlatesInOperation: "2",
            jarMeasurement1_1: "1",
            jarMeasurement1_2: "1",
            jarLoaded1: "5",
            jarShipped1: "2",
            jarMeasurement2_1: "1.5",
            jarMeasurement3_1: "2",
            jarLoaded3: "5",
            coshMaster: "Сидоров С.С.",
          },
        }),
      });

      assert.equal(response.status, 201);
      const excessiveShipmentResponse = await fetch(
        `${baseUrl}/api/dispatcher/submissions`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            formId: "production",
            payload: {
              reportDate: "2026-07-23",
              granulationPlatesInOperation: "2",
              jarMeasurement1_1: "1",
              jarLoaded1: "5",
              jarShipped1: "20",
              jarMeasurement2_1: "1.5",
              jarMeasurement3_1: "2",
              coshMaster: "Сидоров С.С.",
            },
          }),
        },
      );
      assert.equal(excessiveShipmentResponse.status, 400);
      assert.match(
        JSON.stringify(await excessiveShipmentResponse.json()),
        /Отгрузили больше расчётного остатка/u,
      );
      assert.deepEqual(createdDraft?.draft.payload, {
        reportDate: "23.07.2026",
        reportMonth: "2026-07",
        granulationPlatesInOperation: "2",
        jarMeasurement1_1: "1",
        jarMeasurement1_2: "1",
        jarLoaded1: "5",
        jarShipped1: "2",
        jarMeasurement2_1: "1.5",
        jarMeasurement3_1: "2",
        jarLoaded3: "5",
        coshMaster: "Сидоров С.С.",
        jarMaterial1: "ШКИ",
        jarAverage1: "1",
        jarBulkDensity1: "1",
        jarBulkDensityDate1: "2026-07-23",
        jarVolume1: "10",
        jarCalculatedWeight1: "10",
        jarShipmentCalculatedWeight1: "14",
        jarStart1: "9",
        jarShipmentStart1: "11",
        jarEnd1: "10",
        jarShipmentEnd1: "14",
        jarMaterial2: "ШКИ-66",
        jarAverage2: "1.5",
        jarBulkDensity2: "2",
        jarBulkDensityDate2: "2026-07-23",
        jarVolume2: "15",
        jarCalculatedWeight2: "30",
        jarShipmentCalculatedWeight2: "31",
        jarStart2: "29",
        jarShipmentStart2: "31",
        jarEnd2: "30",
        jarShipmentEnd2: "31",
        jarMaterial3: "ШГР-28",
        jarAverage3: "2",
        jarBulkDensity3: "3",
        jarBulkDensityDate3: "2026-07-23",
        jarVolume3: "20",
        jarCalculatedWeight3: "60",
        jarShipmentCalculatedWeight3: "5",
        jarStart3: "59",
        jarShipmentStart3: "0",
        jarEnd3: "60",
        jarShipmentEnd3: "5",
      });
    },
    repository,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    emptyRefractoryReports,
    undefined,
    undefined,
    laboratoryBankAssignments,
    bankVolumeReferenceDataSource,
    undefined,
    rotaryKiln2FiringJournal,
  );
});

test("production correction notifies with the corrected mark and the full report", async () => {
  const existingReport = {
    id: "production-2026-07-23",
    formId: "production" as const,
    formTitle: "Выработка",
    payload: {
      reportDate: "23.07.2026",
      jarMaterial1: "ШКИ",
      jarShipmentEnd1: "11",
    },
    summary: "Выработка за 23.07.2026",
    status: "received" as const,
    submittedByAccountId: "dispatcher-1",
    submittedAt: "2026-07-23T18:00:00.000Z",
    receivedAt: "2026-07-23T18:00:01.000Z",
  };
  const repository = buildRepositoryWithHistory([existingReport]);
  const assignments = [
    buildLaboratoryBankAssignment(1, "ШКИ", 1),
    buildLaboratoryBankAssignment(2, "ШКИ-66", 2),
    buildLaboratoryBankAssignment(3, "ШГР-28", 3),
  ];
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() { throw new Error("not used"); },
    async listCurrent() { return assignments; },
    async listHistory() { return assignments; },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return { points: [
        { heightMeters: 0, volumeCubicMeters: 0 },
        { heightMeters: 1, volumeCubicMeters: 10 },
      ] };
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() { throw new Error("not used"); },
    async update() { throw new Error("not used"); },
    async list() { return { records: [], averageBulkDensity: null }; },
    async findLatestCreated() { return undefined; },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities() {
      return assignments.map((assignment) => ({
        material: assignment.materialLabel,
        averageBulkDensityTonsPerCubicMeter:
          assignment.bulkDensityTonsPerCubicMeter,
        sampleCount: 10,
        latestRecordDate: "2026-07-23",
      }));
    },
  };
  const kinds: Array<string | undefined> = [];
  let emailText: string | undefined;
  const emailNotificationService: EmailNotificationService = {
    async sendDispatcherSubmissionNotification(
      submission,
      _recipients,
      bankContents,
      kind,
    ) {
      kinds.push(kind);
      emailText = buildDispatcherNotificationText(submission, bankContents, kind);
    },
    async sendEquipmentReportNotification() {
      throw new Error("Unexpected equipment report notification.");
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };
  const maxNotificationService: MaxNotificationService = {
    async sendDispatcherSubmissionNotification(_submission, _recipients, _bank, kind) {
      kinds.push(kind);
    },
    async sendEquipmentReportNotification() {
      throw new Error("Unexpected equipment report notification.");
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = await createDispatcherHeaders(baseUrl);
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          formId: "production",
          payload: {
            reportDate: "2026-07-23",
            jarMeasurement1_1: "1",
            jarMeasurement2_1: "1",
            jarMeasurement3_1: "1",
            coshMaster: "Сидоров С.С.",
          },
        }),
      });

      assert.equal(response.status, 201);
      // Задача 101: сводка за эту дату уже была, значит это исправление.
      assert.deepEqual(kinds, ["corrected", "corrected"]);
      assert.match(
        emailText ?? "",
        /^Внесены корректировки\. Ниже полный текст обновлённого отчёта\./u,
      );
      // Полный текст отчёта остаётся на месте, а не заменяется пометкой.
      assert.match(emailText ?? "", /^Данные:$/mu);
      assert.match(emailText ?? "", /^Дата отчета: 23\.07\.2026$/mu);
      assert.match(emailText ?? "", /^Содержимое банок:$/mu);
      assert.match(emailText ?? "", /^Мастер ЦОШ: Сидоров С\.С\.$/mu);
    },
    repository,
    emptyReferenceDataSource,
    emailNotificationService,
    maxNotificationService,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    emptyRefractoryReports,
    undefined,
    undefined,
    laboratoryBankAssignments,
    bankVolumeReferenceDataSource,
    undefined,
    rotaryKiln2FiringJournal,
  );
});

test("production submission keeps the shipment chain across a missing report day", async () => {
  let createdDraft: ValidatedDispatcherSubmissionDraft | undefined;
  // Последняя сводка — за 20.07, отчёт сохраняется за 23.07: два дня пропущено.
  const repository = buildRepositoryWithHistory([
    {
      id: "production-2026-07-20",
      formId: "production",
      formTitle: "Выработка",
      payload: {
        reportDate: "20.07.2026",
        jarMaterial1: "ШКИ",
        jarEnd1: "9",
        jarShipmentEnd1: "11",
        jarMaterial2: "ШКИ-66",
        jarEnd2: "29",
        jarShipmentEnd2: "31",
        jarMaterial3: "ШГР-28",
        jarEnd3: "59",
        jarShipmentEnd3: "61",
      },
      summary: "Выработка за 20.07.2026",
      status: "received",
      submittedByAccountId: "dispatcher-1",
      submittedAt: "2026-07-20T18:00:00.000Z",
      receivedAt: "2026-07-20T18:00:01.000Z",
    },
  ], (draft) => {
    createdDraft = draft;
  });
  const assignments = [
    buildLaboratoryBankAssignment(1, "ШКИ", 1),
    buildLaboratoryBankAssignment(2, "ШКИ-66", 2),
    buildLaboratoryBankAssignment(3, "ШГР-28", 3),
  ];
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() { throw new Error("not used"); },
    async listCurrent() { return assignments; },
    async listHistory() { return assignments; },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return { points: [
        { heightMeters: 0, volumeCubicMeters: 0 },
        { heightMeters: 1, volumeCubicMeters: 10 },
        { heightMeters: 2, volumeCubicMeters: 20 },
        { heightMeters: 3, volumeCubicMeters: 30 },
      ] };
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() { throw new Error("not used"); },
    async update() { throw new Error("not used"); },
    async list() { return { records: [], averageBulkDensity: null }; },
    async findLatestCreated() { return undefined; },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities() {
      return assignments.map((assignment) => ({
        material: assignment.materialLabel,
        averageBulkDensityTonsPerCubicMeter:
          assignment.bulkDensityTonsPerCubicMeter,
        sampleCount: 10,
        latestRecordDate: "2026-07-23",
      }));
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = await createDispatcherHeaders(baseUrl);
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          formId: "production",
          payload: {
            reportDate: "2026-07-23",
            jarMeasurement1_1: "1",
            jarLoaded1: "5",
            jarShipped1: "3",
            jarMeasurement2_1: "1",
            jarMeasurement3_1: "1",
            coshMaster: "Сидоров С.С.",
          },
        }),
      });

      assert.equal(response.status, 201);
      // Цепочка по отгрузкам продолжается от сводки за 20.07.
      assert.deepEqual(
        {
          shipmentStart: createdDraft?.draft.payload.jarShipmentStart1,
          shipmentEnd: createdDraft?.draft.payload.jarShipmentEnd1,
          shipmentStart2: createdDraft?.draft.payload.jarShipmentStart2,
          shipmentEnd2: createdDraft?.draft.payload.jarShipmentEnd2,
        },
        {
          shipmentStart: "11",
          shipmentEnd: "13",
          shipmentStart2: "31",
          shipmentEnd2: "31",
        },
      );
      // Начало дня по замерам остаётся привязанным к 22.07, сводки за которое
      // нет, поэтому значение не подставляется.
      assert.equal(createdDraft?.draft.payload.jarStart1, undefined);
      assert.equal(createdDraft?.draft.payload.jarEnd1, "10");
    },
    repository,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    emptyRefractoryReports,
    undefined,
    undefined,
    laboratoryBankAssignments,
    bankVolumeReferenceDataSource,
    undefined,
    rotaryKiln2FiringJournal,
  );
});

test("production submission requires raw bank measurements and COSH master", async () => {
  await withApiServer(
    async (baseUrl) => {
      const headers = await createDispatcherHeaders(baseUrl);
      const responses = await Promise.all([
        fetch(`${baseUrl}/api/dispatcher/submissions`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            formId: "production",
            payload: {
              reportDate: "2026-07-23",
              granulationPlatesInOperation: "2",
              jarEnd1: "999",
            },
          }),
        }),
        fetch(`${baseUrl}/api/dispatcher/submissions`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            formId: "production",
            payload: {
              reportDate: "2026-07-23",
              granulationPlatesInOperation: "2",
              jarMeasurement1_1: "1",
              jarMeasurement2_1: "1",
              jarMeasurement3_1: "1",
            },
          }),
        }),
      ]);

      assert.deepEqual(
        responses.map((response) => response.status),
        [400, 400],
      );
    },
  );
});

test("production submission notifications receive current bank contents for the message", async () => {
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() {
      throw new Error("Assignments are not created through the dispatcher endpoint.");
    },
    async listCurrent() {
      return [
        buildLaboratoryBankAssignment(1, "ША-22", 1.16),
        buildLaboratoryBankAssignment(2, "ШКИ-66", 1.2),
        buildLaboratoryBankAssignment(3, "ШГР-28", 1.3),
      ];
    },
    async listHistory() {
      throw new Error("Dispatcher notifications must not expose assignment history.");
    },
  };
  let emailText: string | undefined;
  let maxText: string | undefined;
  const emailNotificationService: EmailNotificationService = {
    async sendDispatcherSubmissionNotification(submission, _recipients, bankContents) {
      emailText = buildDispatcherNotificationText(submission, bankContents);
    },
    async sendEquipmentReportNotification() {
      throw new Error("Unexpected equipment report notification.");
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };
  const maxNotificationService: MaxNotificationService = {
    async sendDispatcherSubmissionNotification(submission, _recipients, bankContents) {
      maxText = buildDispatcherNotificationText(submission, bankContents);
    },
    async sendEquipmentReportNotification() {
      throw new Error("Unexpected equipment report notification.");
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };
  const refractoryReports: RefractoryReportsRepository = {
    ...emptyRefractoryReports,
    async listLatestApprovedCoshForDates() {
      return [
        buildApprovedCoshReport({
          id: "cosh-notification-previous",
          reportDate: "2026-07-22",
          shiftNumber: 2,
          measurements: [1.25, 1.5, 1.75],
        }),
        buildApprovedCoshReport({
          id: "cosh-notification-current",
          reportDate: "2026-07-23",
          shiftNumber: 2,
          measurements: [1.1, 1.4, 1.6],
        }),
      ];
    },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return {
        points: [
          { heightMeters: 0, volumeCubicMeters: 0 },
          { heightMeters: 3, volumeCubicMeters: 30 },
        ],
      };
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() { throw new Error("not used"); },
    async update() { throw new Error("not used"); },
    async list() { return { records: [], averageBulkDensity: null }; },
    async findLatestCreated() { return undefined; },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities() {
      return [
        {
          material: "ША-22",
          averageBulkDensityTonsPerCubicMeter: 1.16,
          sampleCount: 10,
          latestRecordDate: "2026-07-23",
        },
        {
          material: "ШКИ-66",
          averageBulkDensityTonsPerCubicMeter: 1.2,
          sampleCount: 10,
          latestRecordDate: "2026-07-23",
        },
        {
          material: "ШГР-28",
          averageBulkDensityTonsPerCubicMeter: 1.3,
          sampleCount: 10,
          latestRecordDate: "2026-07-23",
        },
      ];
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = await createDispatcherHeaders(baseUrl);
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          formId: "production",
          payload: {
            reportDate: "2026-07-23",
            granulationPlatesInOperation: "2",
            jarMeasurement1_1: "1",
            jarMeasurement2_1: "1.5",
            jarMeasurement3_1: "2",
            coshMaster: "Сидоров С.С.",
          },
        }),
      });

      assert.equal(response.status, 201);
      // Задача 100: банки уходят одним блоком, сырые поля замеров — нет.
      for (const text of [emailText, maxText]) {
        assert.match(text ?? "", /^Содержимое банок:$/mu);
        assert.match(
          text ?? "",
          /^- Банка 1 \(ША-22\), начало дня, по отгрузкам: /mu,
        );
        assert.match(
          text ?? "",
          /^- Банка 2 \(ШКИ-66\), начало дня, по отгрузкам: /mu,
        );
        assert.match(
          text ?? "",
          /^- Банка 3 \(ШГР-28\), начало дня, по отгрузкам: /mu,
        );
        assert.match(text ?? "", /^Мастер ЦОШ: Сидоров С\.С\.$/mu);
        assert.doesNotMatch(text ?? "", /Замеры банок —/u);
      }
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    emailNotificationService,
    maxNotificationService,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    refractoryReports,
    undefined,
    undefined,
    laboratoryBankAssignments,
    bankVolumeReferenceDataSource,
    undefined,
    rotaryKiln2FiringJournal,
  );
});

test("COSH API calculates and snapshots all three current bank assignments", async () => {
  const profile = buildProductionProfile("worker");
  profile.displayName = "Мастер ОЦ";
  profile.activeAccess.navigationItems = ["business.refractory_shop"];
  profile.activeAccess.capabilities = ["business.submit_refractory_reports"];
  let stored: RefractoryReportRevision | undefined;
  const refractoryReports: RefractoryReportsRepository = {
    async submit(input) {
      stored = {
        id: "cosh-report-1",
        ...input.report,
        revisionNumber: 1,
        status: "pending",
        submittedByUserId: input.submittedByUserId,
        submittedByAccountId: input.submittedByAccountId,
        masterDisplayName: input.masterDisplayName,
        submittedAt: "2026-07-23T10:00:00.000Z",
      };
      return stored;
    },
    async listLatestForShift() { return []; },
    async listLatestApprovedCoshForDates() { return []; },
    async findLatestApprovedCoshBefore() { return undefined; },
    async listCoshMasterOptions() { return ["Мастер ЦОШ"]; },
    async listPending() { return []; },
    async listRecentForSubmitter() { return []; },
    async review() { throw new Error("not used"); },
  };
  const assignments = [
    buildLaboratoryBankAssignment(1, "ШКИ", 1),
    buildLaboratoryBankAssignment(2, "ШКИ-66", 2),
    buildLaboratoryBankAssignment(3, "ШГР-28", 3),
  ];
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() { throw new Error("not used"); },
    async listCurrent() { return assignments; },
    async listHistory() { return assignments; },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return { points: [
        { heightMeters: 0, volumeCubicMeters: 100 },
        { heightMeters: 1, volumeCubicMeters: 80 },
        { heightMeters: 2, volumeCubicMeters: 40 },
        { heightMeters: 3, volumeCubicMeters: 0 },
      ] };
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() { throw new Error("not used"); },
    async update() { throw new Error("not used"); },
    async list() { return { records: [], averageBulkDensity: null }; },
    async findLatestCreated() { return undefined; },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities() {
      return [
        {
          material: "ШКИ",
          averageBulkDensityTonsPerCubicMeter: 1,
          sampleCount: 10,
          latestRecordDate: "2026-07-23",
        },
        {
          material: "ШКИ-66",
          averageBulkDensityTonsPerCubicMeter: 2,
          sampleCount: 10,
          latestRecordDate: "2026-07-23",
        },
        {
          material: "ШГР-28",
          averageBulkDensityTonsPerCubicMeter: 3,
          sampleCount: 10,
          latestRecordDate: "2026-07-23",
        },
      ];
    },
  };
  const productionBrands: ProductionBrandsDataSource = {
    async list() { return ["ШБО-69"]; },
    async resolveReferences(references) {
      const missing = references.find(
        (reference) =>
          reference.label.trim().toLocaleLowerCase("ru-RU") !== "шбо-69",
      );

      return missing === undefined
        ? {
            ok: true,
            references: references.map((reference) => ({
              fieldName: reference.fieldName,
              label: "ШБО-69",
            })),
          }
        : { ok: false, missing };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const bankContextResponse = await fetch(
        `${baseUrl}/api/refractory-reports/banks`,
        { headers: { Cookie: "smb_session=prod-session" } },
      );
      const bankContext = await bankContextResponse.json();

      assert.equal(bankContextResponse.status, 200);
      assert.deepEqual(
        isRecord(bankContext) ? bankContext.coshMasterOptions : undefined,
        ["Мастер ЦОШ"],
      );
      assert.deepEqual(
        isRecord(bankContext) && Array.isArray(bankContext.currentAssignments)
          ? bankContext.currentAssignments.map((assignment) =>
              isRecord(assignment)
                ? {
                    density: assignment.bulkDensityTonsPerCubicMeter,
                    latestDate: assignment.bulkDensityLatestRecordDate,
                  }
                : undefined
            )
          : undefined,
        [
          { density: 1, latestDate: "2026-07-23" },
          { density: 2, latestDate: "2026-07-23" },
          { density: 3, latestDate: "2026-07-23" },
        ],
      );

      const invalidResponse = await fetch(
        `${baseUrl}/api/refractory-reports`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: "smb_session=prod-session",
          },
          body: JSON.stringify({
            reportType: "cosh",
            reportDate: "2026-07-23",
            shiftNumber: 1,
            payload: {
              coshMaster: "Сидоров С.С.",
              chamotteOutputRows: [
                { productBrand: "ШБО", quantityTons: 2.5 },
              ],
              jarMeasurements: [
                { jarNumber: 1, values: [1, 1] },
                { jarNumber: 2, values: [2] },
                { jarNumber: 3, values: [3] },
              ],
            },
          }),
        },
      );
      const invalidPayload = await invalidResponse.json();

      assert.equal(invalidResponse.status, 400);
      assert.deepEqual(
        isRecord(invalidPayload) && isRecord(invalidPayload.error)
          ? invalidPayload.error
          : undefined,
        {
          code: "invalid_response",
          message:
            "Выпуск шамота, строка 1, поле «Марка изделия»: значение «ШБО» отсутствует в номенклатуре. Выберите марку из списка.",
          details: [{
            fieldPath: "chamotteOutputRows.0.productBrand",
            message:
              "Выпуск шамота, строка 1, поле «Марка изделия»: значение «ШБО» отсутствует в номенклатуре. Выберите марку из списка.",
          }],
        },
      );

      const excessiveShipmentResponse = await fetch(
        `${baseUrl}/api/refractory-reports`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: "smb_session=prod-session",
          },
          body: JSON.stringify({
            reportType: "cosh",
            reportDate: "2026-07-23",
            shiftNumber: 1,
            payload: {
              coshMaster: "Сидоров С.С.",
              jarMeasurements: [
                { jarNumber: 1, values: [1], shippedTons: 1_000 },
                { jarNumber: 2, values: [2] },
                { jarNumber: 3, values: [3] },
              ],
            },
          }),
        },
      );
      const excessiveShipmentPayload = await excessiveShipmentResponse.json();

      assert.equal(excessiveShipmentResponse.status, 400);
      assert.deepEqual(
        isRecord(excessiveShipmentPayload) &&
          isRecord(excessiveShipmentPayload.error)
          ? excessiveShipmentPayload.error.details
          : undefined,
        [{
          fieldPath: "jarMeasurements.0.shippedTons",
          message:
            "Банка I: Отгрузили больше расчётного остатка с учётом засыпки.",
        }],
      );

      const response = await fetch(`${baseUrl}/api/refractory-reports`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: "smb_session=prod-session",
        },
        body: JSON.stringify({
          reportType: "cosh",
          reportDate: "2026-07-23",
          shiftNumber: 1,
          payload: {
            coshMaster: "Сидоров С.С.",
            chamotteOutputRows: [
              { productBrand: " шбо-69 ", quantityTons: 2.5 },
            ],
            jarMeasurements: [
              { jarNumber: 1, values: [1, 1], loadedTons: 10, shippedTons: 5 },
              { jarNumber: 2, values: [2], loadedTons: 4, shippedTons: 3 },
              { jarNumber: 3, values: [3], loadedTons: 0, shippedTons: 0 },
            ],
          },
        }),
      });

      assert.equal(response.status, 201);
      assert.equal(stored?.reportType, "cosh");
      if (stored?.reportType !== "cosh") return;
      const rows = (stored.payload as {
        jarMeasurements?: Array<{ material?: string; materialMassTons?: number }>;
      }).jarMeasurements;
      const totals = stored.totals as {
        jarMaterialMassTons?: number;
        jarShipmentMassTons?: number;
      };
      assert.equal(rows?.[0]?.material, "ШКИ");
      assert.equal(rows?.[1]?.materialMassTons, 80);
      assert.equal(rows?.[2]?.materialMassTons, 0);
      assert.equal(totals.jarMaterialMassTons, 160);
      // Подтверждённой сводки раньше нет, поэтому цепочка по отгрузкам стартует
      // с нуля и складывается только из движений: (10 − 5) + (4 − 3) + 0.
      assert.equal(totals.jarShipmentMassTons, 6);
      assert.equal((stored.payload as RefractoryCoshPayload).coshMaster, "Сидоров С.С.");
      assert.deepEqual(
        (stored.payload as RefractoryCoshPayload).jarMeasurements?.map((row) => ({
          loadedTons: row.loadedTons,
          shippedTons: row.shippedTons,
          shipmentMassTons: row.shipmentMassTons,
          bulkDensityLatestRecordDate: row.bulkDensityLatestRecordDate,
        })),
        [
          {
            loadedTons: 10,
            shippedTons: 5,
            shipmentMassTons: 5,
            bulkDensityLatestRecordDate: "2026-07-23",
          },
          {
            loadedTons: 4,
            shippedTons: 3,
            shipmentMassTons: 1,
            bulkDensityLatestRecordDate: "2026-07-23",
          },
          {
            loadedTons: 0,
            shippedTons: 0,
            shipmentMassTons: 0,
            bulkDensityLatestRecordDate: "2026-07-23",
          },
        ],
      );
      assert.deepEqual((stored.payload as RefractoryCoshPayload).chamotteOutputRows, [
        { productBrand: "ШБО-69", quantityTons: 2.5 },
      ]);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    undefined,
    undefined,
    productionBrands,
    undefined,
    refractoryReports,
    undefined,
    undefined,
    laboratoryBankAssignments,
    bankVolumeReferenceDataSource,
    undefined,
    rotaryKiln2FiringJournal,
  );
});

test("COSH API continues the shipment chain until the bank material changes", async () => {
  const profile = buildProductionProfile("worker");
  profile.displayName = "Мастер ОЦ";
  profile.activeAccess.navigationItems = ["business.refractory_shop"];
  profile.activeAccess.capabilities = ["business.submit_refractory_reports"];
  let requestedPrevious: { reportDate: string; shiftNumber: 1 | 2 } | undefined;
  let stored: RefractoryReportRevision | undefined;
  const refractoryReports: RefractoryReportsRepository = {
    ...emptyRefractoryReports,
    async submit(input) {
      stored = {
        id: "cosh-report-chain",
        ...input.report,
        revisionNumber: 1,
        status: "pending",
        submittedByUserId: input.submittedByUserId,
        submittedByAccountId: input.submittedByAccountId,
        masterDisplayName: input.masterDisplayName,
        submittedAt: "2026-07-23T10:00:00.000Z",
      };
      return stored;
    },
    async findLatestApprovedCoshBefore(input) {
      requestedPrevious = input;
      return buildApprovedCoshReport({
        id: "cosh-chain-previous",
        reportDate: "2026-07-22",
        shiftNumber: 2,
        measurements: [1.25, 1.5, 1.75],
        materials: ["ШКИ", "ШКИ-66", "ШГР-1"],
      });
    },
  };
  const assignments = [
    buildLaboratoryBankAssignment(1, "ШКИ", 1),
    buildLaboratoryBankAssignment(2, "ШКИ-66", 2),
    buildLaboratoryBankAssignment(3, "ШГР-28", 3),
  ];
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() { throw new Error("not used"); },
    async listCurrent() { return assignments; },
    async listHistory() { return assignments; },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return { points: [
        { heightMeters: 0, volumeCubicMeters: 100 },
        { heightMeters: 1, volumeCubicMeters: 80 },
        { heightMeters: 2, volumeCubicMeters: 40 },
        { heightMeters: 3, volumeCubicMeters: 0 },
      ] };
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() { throw new Error("not used"); },
    async update() { throw new Error("not used"); },
    async list() { return { records: [], averageBulkDensity: null }; },
    async findLatestCreated() { return undefined; },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities() {
      return assignments.map((assignment) => ({
        material: assignment.materialLabel,
        averageBulkDensityTonsPerCubicMeter:
          assignment.bulkDensityTonsPerCubicMeter,
        sampleCount: 10,
        latestRecordDate: "2026-07-23",
      }));
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const bankContextResponse = await fetch(
        `${baseUrl}/api/refractory-reports/banks?date=2026-07-23&shift=1`,
        { headers: { Cookie: "smb_session=prod-session" } },
      );
      const bankContext = await bankContextResponse.json();

      assert.equal(bankContextResponse.status, 200);
      assert.deepEqual(
        isRecord(bankContext) ? bankContext.previousShipments : undefined,
        [
          { bankNumber: 1, materialLabel: "ШКИ", shipmentMassTons: 17.5 },
          { bankNumber: 2, materialLabel: "ШКИ-66", shipmentMassTons: 35 },
          { bankNumber: 3, materialLabel: "ШГР-1", shipmentMassTons: 57.5 },
        ],
      );

      const response = await fetch(`${baseUrl}/api/refractory-reports`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: "smb_session=prod-session",
        },
        body: JSON.stringify({
          reportType: "cosh",
          reportDate: "2026-07-23",
          shiftNumber: 1,
          payload: {
            coshMaster: "Сидоров С.С.",
            jarMeasurements: [
              { jarNumber: 1, values: [1, 1], loadedTons: 10, shippedTons: 5 },
              { jarNumber: 2, values: [2], loadedTons: 4, shippedTons: 3 },
              { jarNumber: 3, values: [2], loadedTons: 6, shippedTons: 0 },
            ],
          },
        }),
      });

      assert.equal(response.status, 201);
      assert.deepEqual(requestedPrevious, {
        reportDate: "2026-07-23",
        shiftNumber: 1,
      });
      assert.equal(stored?.reportType, "cosh");
      if (stored?.reportType !== "cosh") return;
      assert.deepEqual(
        (stored.payload as RefractoryCoshPayload).jarMeasurements?.map((row) => [
          row.materialMassTons,
          row.shipmentBaseTons,
          row.shipmentMassTons,
        ]),
        // Банка III сменила содержимое, поэтому её цепочка стартует с нуля и
        // не наследует ни прошлый баланс, ни собственный вес по замерам.
        [[80, 17.5, 22.5], [80, 35, 36], [120, 0, 6]],
      );
      assert.deepEqual(
        {
          material: (stored.totals as { jarMaterialMassTons?: number })
            .jarMaterialMassTons,
          shipment: (stored.totals as { jarShipmentMassTons?: number })
            .jarShipmentMassTons,
        },
        { material: 280, shipment: 64.5 },
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    refractoryReports,
    undefined,
    undefined,
    laboratoryBankAssignments,
    bankVolumeReferenceDataSource,
    undefined,
    rotaryKiln2FiringJournal,
  );
});

test("remote API creates and reads dev access sessions by header", async () => {
  await withApiServer(async (baseUrl) => {
    const sessionResponse = await fetch(`${baseUrl}/api/dev/access-session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ accountType: "dispatcher" }),
    });
    const sessionPayload = await sessionResponse.json();

    assert.equal(sessionResponse.status, 200);
    assert.equal(isRecord(sessionPayload) ? sessionPayload.ok : undefined, true);
    assert.equal(
      isRecord(sessionPayload) ? typeof sessionPayload.sessionId : undefined,
      "string",
    );

    if (!isRecord(sessionPayload) || typeof sessionPayload.sessionId !== "string") {
      throw new Error("Expected dev access session id.");
    }

    const profileResponse = await fetch(`${baseUrl}/api/access/profile`, {
      headers: {
        "X-SMB-Dev-Session": sessionPayload.sessionId,
      },
    });
    const profilePayload = await profileResponse.json();

    assert.equal(profileResponse.status, 200);
    assert.equal(readProfileAccountType(profilePayload), "dispatcher");
    assert.deepEqual(readProfileCapabilities(profilePayload), [
      "business.submit_dispatcher_forms",
      "business.view_dispatcher_feed",
      "business.review_refractory_reports",
    ]);
  });
});

test("remote dev worker profile has no navigation or capabilities", async () => {
  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "worker");
    const response = await fetch(`${baseUrl}/api/access/profile`, {
      headers: { "X-SMB-Dev-Session": sessionId },
    });
    const payload = await response.json();
    const profile = isRecord(payload) && isRecord(payload.profile) ? payload.profile : undefined;
    const access = profile !== undefined && isRecord(profile.activeAccess)
      ? profile.activeAccess
      : undefined;

    assert.equal(response.status, 200);
    assert.deepEqual(access?.navigationItems, []);
    assert.deepEqual(access?.capabilities, []);
  });
});

test("admin database API rejects non-admin dev sessions", async () => {
  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "dispatcher");
    const response = await fetch(`${baseUrl}/api/admin/database`, {
      headers: {
        "X-SMB-Dev-Session": sessionId,
      },
    });
    const payload = await response.json();

    assert.equal(response.status, 403);
    assert.equal(
      isRecord(payload) && isRecord(payload.error)
        ? payload.error.code
        : undefined,
      "access_denied",
    );
  });
});

test("admin database API lists tables for admin dev sessions", async () => {
  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/database`, {
      headers: {
        "X-SMB-Dev-Session": sessionId,
      },
    });
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.equal(
      isRecord(payload) &&
        Array.isArray(payload.tables) &&
        isRecord(payload.tables[0])
        ? payload.tables[0].name
        : undefined,
      "dispatcher_submissions",
    );
  });
});

test("test admin can fully replace the test database with a production snapshot", async () => {
  let replaceCalls = 0;
  const snapshotService: ProductionDatabaseSnapshotService = {
    isRunning() {
      return false;
    },
    async replaceTestDatabase() {
      replaceCalls += 1;
      return {
        tableCount: 12,
        rowCount: 345,
        authSessionsCleared: true,
      };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const headers = {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": sessionId,
      };
      const statusResponse = await fetch(
        `${baseUrl}/api/admin/database/production-snapshot`,
        { headers },
      );
      const statusPayload = await statusResponse.json();

      assert.equal(statusResponse.status, 200);
      assert.equal(
        isRecord(statusPayload) ? statusPayload.available : undefined,
        true,
      );
      assert.equal(
        isRecord(statusPayload) ? statusPayload.confirmationPhrase : undefined,
        productionSnapshotConfirmation,
      );

      const rejectedResponse = await fetch(
        `${baseUrl}/api/admin/database/production-snapshot`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ confirmation: "неверно" }),
        },
      );
      assert.equal(rejectedResponse.status, 400);
      assert.equal(replaceCalls, 0);

      const response = await fetch(
        `${baseUrl}/api/admin/database/production-snapshot`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            confirmation: productionSnapshotConfirmation,
          }),
        },
      );
      const payload = await response.json();

      assert.equal(response.status, 200);
      assert.equal(isRecord(payload) ? payload.tableCount : undefined, 12);
      assert.equal(isRecord(payload) ? payload.rowCount : undefined, 345);
      assert.equal(replaceCalls, 1);

      const staleProfileResponse = await fetch(
        `${baseUrl}/api/access/profile`,
        { headers },
      );
      const staleProfilePayload = await staleProfileResponse.json();
      assert.equal(staleProfileResponse.status, 200);
      assert.equal(
        isRecord(staleProfilePayload)
          ? staleProfilePayload.profile
          : undefined,
        null,
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    snapshotService,
  );
});

test("admin audit API returns a per-account report limited by the server", async () => {
  let receivedFilters: Parameters<AuditRepository["listReport"]>[0];
  const auditRepository: AuditRepository = {
    async record() {},
    async listReport(filters) {
      receivedFilters = filters;
      return {
        events: [],
        actors: [],
        summary: {
          total: 0,
          byCategory: [
            { category: "authentication", count: 0 },
            { category: "navigation", count: 0 },
            { category: "form_submission", count: 0 },
            { category: "data_change", count: 0 },
            { category: "administration", count: 0 },
          ],
        },
        window: {
          from: "2026-04-16T00:00:00.000Z",
          to: "2026-07-16T00:00:00.000Z",
        },
        limit: filters?.limit ?? 50,
        offset: filters?.offset ?? 0,
      };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const adminSessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(
        `${baseUrl}/api/admin/audit-events?actorAccountId=access-1&category=navigation&limit=25&offset=50`,
        { headers: { "X-SMB-Dev-Session": adminSessionId } },
      );

      assert.equal(response.status, 200);
      assert.deepEqual(receivedFilters, {
        actorAccountId: "access-1",
        category: "navigation",
        limit: 25,
        offset: 50,
      });
      assert.equal(isRecord(await response.json()), true);

      const previewResponse = await fetch(
        `${baseUrl}/api/admin/audit-events?scope=organization`,
        { headers: { "X-SMB-Dev-Session": adminSessionId } },
      );

      assert.equal(previewResponse.status, 200);
      assert.deepEqual(receivedFilters, { organizationOnly: true });
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    auditRepository,
  );
});

test("admin audit API rejects accounts without the audit capability", async () => {
  const auditRepository: AuditRepository = {
    async record() {},
    async listReport() {
      throw new Error("must not be called");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const dispatcherSessionId = await createDevSession(baseUrl, "dispatcher");
      const response = await fetch(`${baseUrl}/api/admin/audit-events`, {
        headers: { "X-SMB-Dev-Session": dispatcherSessionId },
      });

      assert.equal(response.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    auditRepository,
  );
});

test("manager audit API is scoped to the organization", async () => {
  let receivedFilters: Parameters<AuditRepository["listReport"]>[0];
  const auditRepository: AuditRepository = {
    async record() {},
    async listReport(filters) {
      receivedFilters = filters;
      return {
        events: [],
        actors: [],
        summary: {
          total: 0,
          byCategory: [
            { category: "authentication", count: 0 },
            { category: "navigation", count: 0 },
            { category: "form_submission", count: 0 },
            { category: "data_change", count: 0 },
            { category: "administration", count: 0 },
          ],
        },
        window: {
          from: "2026-04-16T00:00:00.000Z",
          to: "2026-07-16T00:00:00.000Z",
        },
        limit: filters?.limit ?? 50,
        offset: filters?.offset ?? 0,
      };
    },
  };
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems.push("business.user_actions");
  profile.activeAccess.capabilities.push("business.view_user_actions");
  const authService = buildAuthService({ profile });

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/admin/audit-events?category=navigation`,
        { headers: { Cookie: "smb_session=prod-session" } },
      );

      assert.equal(response.status, 200);
      assert.deepEqual(receivedFilters, {
        organizationOnly: true,
        category: "navigation",
      });
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    authService,
    undefined,
    undefined,
    auditRepository,
  );
});

test("screen view API derives the actor from the session and allows known screens only", async () => {
  const recorded: Parameters<AuditRepository["record"]>[0][] = [];
  const auditRepository: AuditRepository = {
    async record(event) {
      recorded.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const dispatcherSessionId = await createDevSession(baseUrl, "dispatcher");
      const headers = {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": dispatcherSessionId,
      };
      const response = await fetch(`${baseUrl}/api/audit/events`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          screenId: "business.dispatcher_form",
          actorAccountId: "forged-account",
          summary: "forged summary",
        }),
      });
      const invalidResponse = await fetch(`${baseUrl}/api/audit/events`, {
        method: "POST",
        headers,
        body: JSON.stringify({ screenId: "admin.secret-screen" }),
      });
      const forbiddenResponse = await fetch(`${baseUrl}/api/audit/events`, {
        method: "POST",
        headers,
        body: JSON.stringify({ screenId: "admin.database" }),
      });

      assert.equal(response.status, 201);
      assert.equal(invalidResponse.status, 400);
      assert.equal(forbiddenResponse.status, 403);
      const viewEvents = recorded.filter((event) => event.action === "view.screen");
      assert.equal(viewEvents.length, 1);
      assert.equal(viewEvents[0]?.actor.accountId, "dev-access-dispatcher");
      assert.equal(viewEvents[0]?.summary, "Открыт экран «Выбор диспетчерской формы»");
      assert.equal(viewEvents[0]?.targetId, "business.dispatcher_form");
      assert.doesNotMatch(JSON.stringify(viewEvents), /forged/u);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    auditRepository,
  );
});

test("admin dispatcher import API previews and executes for admin sessions", async () => {
  let submittedByAccountId = "";
  let previewCalls = 0;
  const importService: DispatcherSpreadsheetImportService = {
    async preview() {
      previewCalls += 1;
      return {
        previewToken: "a".repeat(64),
        totalRecords: 5,
        newRecords: 5,
        existingRecords: 0,
        sheets: [],
        warnings: [],
      };
    },
    async execute(value) {
      submittedByAccountId = value.submittedByAccountId;
      return { totalRecords: 5, inserted: 5, skipped: 0 };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const headers = {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": sessionId,
      };
      const previewResponse = await fetch(
        `${baseUrl}/api/admin/database/imports/dispatcher/preview`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            spreadsheetUrl:
              "https://docs.google.com/spreadsheets/d/source_sheet_123/edit",
          }),
        },
      );
      const executeResponse = await fetch(
        `${baseUrl}/api/admin/database/imports/dispatcher/execute`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            spreadsheetUrl:
              "https://docs.google.com/spreadsheets/d/source_sheet_123/edit",
            previewToken: "a".repeat(64),
          }),
        },
      );
      assert.equal(previewResponse.status, 200);
      assert.equal(executeResponse.status, 200);
      assert.equal(previewCalls, 1);
      assert.equal(submittedByAccountId, "dev-access-administrator");
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    importService,
  );
});

test("admin dispatcher import API rejects dispatcher sessions", async () => {
  const importService: DispatcherSpreadsheetImportService = {
    async preview() {
      throw new Error("must not be called");
    },
    async execute() {
      throw new Error("must not be called");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "dispatcher");
      const response = await fetch(
        `${baseUrl}/api/admin/database/imports/dispatcher`,
        { headers: { "X-SMB-Dev-Session": sessionId } },
      );

      assert.equal(response.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    importService,
  );
});

test("admin database API forwards update and delete mutations for admin sessions", async () => {
  let updatePayload:
    | Parameters<AdminDatabaseRepository["updateRow"]>[0]
    | undefined;
  let deletePayload:
    | Parameters<AdminDatabaseRepository["deleteRow"]>[0]
    | undefined;
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async updateRow(value) {
      updatePayload = value;
    },
    async deleteRow(value) {
      deletePayload = value;
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const auditRepository: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const headers = {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": sessionId,
      };
      const updateResponse = await fetch(
        `${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            primaryKey: {
              id: "row-id",
            },
            values: {
              summary: "updated",
            },
          }),
        },
      );
      const deleteResponse = await fetch(
        `${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows`,
        {
          method: "DELETE",
          headers,
          body: JSON.stringify({
            primaryKey: {
              id: "row-id",
            },
            values: {},
          }),
        },
      );

      assert.equal(updateResponse.status, 200);
      assert.equal(deleteResponse.status, 200);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
    config,
    undefined,
    undefined,
    undefined,
    auditRepository,
  );

  assert.deepEqual(updatePayload, {
    tableName: "dispatcher_submissions",
    primaryKey: {
      id: "row-id",
    },
    values: {
      summary: "updated",
    },
    changedByAccountId: "dev-access-administrator",
    allowProtectedAccounts: false,
  });
  assert.deepEqual(deletePayload, {
    tableName: "dispatcher_submissions",
    primaryKey: {
      id: "row-id",
    },
  });
  assert.deepEqual(
    auditEvents.find((event) => event.action === "data.delete")?.details,
    [],
  );
});

test("admin database rows endpoint forwards a bounded search term", async () => {
  const listed: Array<{ limit?: number; offset?: number; search?: string }> = [];
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async listRows(_tableName, options) {
      listed.push({ ...options });
      return {
        table: adminDatabaseTable,
        rows: [],
        mergeTargets: [],
        limit: 100,
        offset: 0,
      };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = {
        "X-SMB-Dev-Session": await createDevSession(baseUrl, "admin"),
      };
      const rowsEndpoint =
        `${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows`;
      const searchResponse = await fetch(
        `${rowsEndpoint}?search=${encodeURIComponent("  INC-2026-51  ")}`,
        { headers },
      );
      const blankResponse = await fetch(`${rowsEndpoint}?search=%20%20`, { headers });
      const longResponse = await fetch(
        `${rowsEndpoint}?search=${"и".repeat(121)}`,
        { headers },
      );

      assert.equal(searchResponse.status, 200);
      assert.equal(blankResponse.status, 200);
      assert.equal(longResponse.status, 400);
      assert.equal(listed[0]?.search, "INC-2026-51");
      assert.equal(listed[1]?.search, undefined);
      assert.equal(listed.length, 2);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
  );
});

test("rejected admin row edit answers with the reason instead of a server error", async () => {
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async updateRow() {
      throw new AdminDatabaseRowMutationError(
        "equipment reserve downtime requires exactly 8 downtime hours.",
      );
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(
        `${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-SMB-Dev-Session": sessionId,
          },
          body: JSON.stringify({
            primaryKey: { id: "equipment-row" },
            values: { "payload.productionTons": "12" },
          }),
        },
      );
      const payload = await response.json();

      // Причину отказа администратор должен увидеть, а не «Internal server error».
      assert.equal(response.status, 400);
      assert.match(
        JSON.stringify(payload),
        /reserve downtime requires exactly 8/u,
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
  );
});

test("admin dispatcher editor uses and enforces the shared production brands", async () => {
  let updatedValues: Record<string, string | null> | undefined;
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async listRows() {
      return {
        table: adminDatabaseTable,
        rows: [{
          primaryKey: { id: "production-row" },
          values: {
            id: "production-row",
            "payload.formingProductBrand": "Старая марка",
          },
          editorFields: [{
            name: "payload.formingProductBrand",
            label: "Марка изделия",
            inputType: "text",
            required: false,
            options: [],
            value: "Старая марка",
          }],
        }],
        mergeTargets: [],
        limit: 100,
        offset: 0,
      };
    },
    async updateRow(value) {
      updatedValues = value.values;
    },
  };
  const productionBrands: ProductionBrandsDataSource = {
    async list() {
      return ["ФЛ-1", "ША-22"];
    },
    async resolveReferences(references) {
      return {
        ok: true,
        references: references.map((reference) => ({
          ...reference,
          label: reference.label.trim().toLocaleLowerCase("ru-RU") === "фл-1"
            ? "ФЛ-1"
            : reference.label,
        })),
      };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const headers = {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": sessionId,
      };
      const rowsResponse = await fetch(
        `${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows`,
        { headers },
      );
      const rowsPayload = await rowsResponse.json();
      const firstField = isRecord(rowsPayload) && Array.isArray(rowsPayload.rows) &&
          isRecord(rowsPayload.rows[0]) && Array.isArray(rowsPayload.rows[0].editorFields)
        ? rowsPayload.rows[0].editorFields[0]
        : undefined;

      assert.equal(rowsResponse.status, 200);
      assert.equal(isRecord(firstField) ? firstField.inputType : undefined, "production_brand");
      assert.deepEqual(isRecord(firstField) ? firstField.options : undefined, [
        { value: "ФЛ-1", label: "ФЛ-1" },
        { value: "ША-22", label: "ША-22" },
      ]);

      const updateResponse = await fetch(
        `${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            primaryKey: { id: "production-row" },
            values: { "payload.formingProductBrand": " фл-1 " },
          }),
        },
      );

      assert.equal(updateResponse.status, 200);
      assert.equal(updatedValues?.["payload.formingProductBrand"], "ФЛ-1");
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
    config,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    productionBrands,
  );
});

test("admin database API merges two rows through an audited server action", async () => {
  let mergePayload:
    | Parameters<AdminDatabaseRepository["mergeRows"]>[0]
    | undefined;
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async mergeRows(value) {
      mergePayload = value;
      return {
        sourceLabel: "ША-1",
        targetLabel: "ША-2",
        updatedSubmissions: 3,
        combinedFacts: 1,
      };
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const auditRepository: AuditRepository = {
    async record(event) {
      auditEvents.push(event);
    },
    async listReport() {
      throw new Error("not used");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(
        `${baseUrl}/api/admin/database/tables/production_chamotte_brands/rows/merge`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-SMB-Dev-Session": sessionId,
          },
          body: JSON.stringify({
            sourcePrimaryKey: { id: "brand-source" },
            targetPrimaryKey: { id: "brand-target" },
          }),
        },
      );

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ok: true });
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
    config,
    undefined,
    undefined,
    undefined,
    auditRepository,
  );

  assert.deepEqual(mergePayload, {
    tableName: "production_chamotte_brands",
    sourcePrimaryKey: { id: "brand-source" },
    targetPrimaryKey: { id: "brand-target" },
  });
  assert.deepEqual(
    auditEvents.find((event) => event.action === "data.update"),
    {
      actor: {
        accountId: "dev-access-administrator",
        userId: "dev-user-administrator",
        displayName: "Dev: Администратор",
        positionDisplayName: "Администратор",
      },
      category: "data_change",
      action: "data.update",
      summary: "Марка «ША-1» слита в «ША-2»",
      details: [
        { label: "Исходная марка", value: "ША-1" },
        { label: "Целевая марка", value: "ША-2" },
        { label: "Обновлено отчётов", value: "3" },
        { label: "Объединено фактов", value: "1" },
      ],
      targetType: "production_brand",
      targetId: "production_chamotte_brands",
    },
  );
});

test("admin database mutations require the capability of the affected admin area", async () => {
  let didUpdate = false;
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async updateRow() {
      didUpdate = true;
    },
  };
  const profile = buildProductionProfile("admin");
  profile.activeAccess.capabilities = ["platform.manage_analytics_database"];

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/admin/database/tables/app_users/rows`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `${productionConfig.session.cookieName}=prod-session`,
          },
          body: JSON.stringify({
            primaryKey: { id: "another-user" },
            values: { status: "suspended" },
          }),
        },
      );

      assert.equal(response.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
    productionConfig,
    buildAuthService({ profile }),
  );

  assert.equal(didUpdate, false);
});

test("admin database API does not disable the current administrator", async () => {
  let didUpdate = false;
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async updateRow() {
      didUpdate = true;
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(
        `${baseUrl}/api/admin/database/tables/app_users/rows`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-SMB-Dev-Session": sessionId,
          },
          body: JSON.stringify({
            primaryKey: { id: "dev-user-administrator" },
            values: { status: "suspended" },
          }),
        },
      );

      assert.equal(response.status, 400);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
  );

  assert.equal(didUpdate, false);
});

test("delegated database admin cannot edit a protected account", async () => {
  let didUpdate = false;
  const databaseRepository: AdminDatabaseRepository = {
    ...adminDatabase,
    async updateRow() {
      didUpdate = true;
    },
  };
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.database"];
  profile.activeAccess.capabilities = [
    "platform.manage_analytics_database",
    "platform.manage_users",
    "platform.manage_access",
  ];
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "database-manager",
    accountType: profile.accountType,
    position: profile.activeAccess.position,
    positionDisplayName: profile.activeAccess.positionDisplayName,
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const protectedAccount = {
    ...adminAccount,
    accessId: "protected-access-id",
    userId: "protected-user-id",
    login: "protected-admin",
    isProtected: true,
  };
  const accountRepository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount, protectedAccount];
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/admin/database/tables/app_users/rows`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `${productionConfig.session.cookieName}=prod-session`,
          },
          body: JSON.stringify({
            primaryKey: { id: protectedAccount.userId },
            values: { display_name: "Новое имя" },
          }),
        },
      );

      assert.equal(response.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    databaseRepository,
    productionConfig,
    buildAuthService({ profile }),
    accountRepository,
  );

  assert.equal(didUpdate, false);
});

test("admin mutation rolls back when its audit event cannot be persisted", async () => {
  let updatePersisted = false;
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async updateRow() {
      updatePersisted = true;
    },
  };
  const auditRepository: AuditRepository = {
    async record(event) {
      if (event.action === "data.update") {
        throw new Error("audit unavailable");
      }
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const databaseTransaction: DatabaseTransactionRunner = {
    async run(operation) {
      const previousValue = updatePersisted;

      try {
        return await operation();
      } catch (error) {
        updatePersisted = previousValue;
        throw error;
      }
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(
        `${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-SMB-Dev-Session": sessionId,
          },
          body: JSON.stringify({
            primaryKey: { id: "row-id" },
            values: { summary: "updated" },
          }),
        },
      );

      assert.equal(response.status, 400);
      assert.match(JSON.stringify(await response.json()), /audit unavailable/u);
      assert.equal(updatePersisted, false);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
    config,
    undefined,
    undefined,
    undefined,
    auditRepository,
    databaseTransaction,
  );
});

test("admin database API clears a section only after exact confirmation", async () => {
  const clearedTables: string[] = [];
  const repository: AdminDatabaseRepository = {
    ...adminDatabase,
    async clearTable(tableName) {
      clearedTables.push(tableName);
      return 582;
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const adminSessionId = await createDevSession(baseUrl, "admin");
      const dispatcherSessionId = await createDevSession(baseUrl, "dispatcher");
      const endpoint =
        `${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows/all`;
      const validResponse = await fetch(endpoint, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": adminSessionId,
        },
        body: JSON.stringify({ confirmation: "dispatcher_submissions" }),
      });
      const validPayload = await validResponse.json();
      const invalidConfirmationResponse = await fetch(endpoint, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": adminSessionId,
        },
        body: JSON.stringify({ confirmation: "wrong_table" }),
      });
      const forbiddenResponse = await fetch(endpoint, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": dispatcherSessionId,
        },
        body: JSON.stringify({ confirmation: "dispatcher_submissions" }),
      });

      assert.equal(validResponse.status, 200);
      assert.deepEqual(validPayload, { ok: true, deleted: 582 });
      assert.equal(invalidConfirmationResponse.status, 400);
      assert.equal(forbiddenResponse.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    repository,
  );

  assert.deepEqual(clearedTables, ["dispatcher_submissions"]);
});

const adminAccount = {
  accessId: "access-id",
  userId: "user-id",
  login: "dispatcher-1",
  userDisplayName: "Диспетчер Один",
  userStatus: "active" as const,
  isProtected: false,
  isProtectedByAdminRights: false,
  accessDisplayName: "Диспетчер Один access",
  accountType: "dispatcher" as AccountType,
  position: "dispatcher" as const,
  positionDisplayName: "Диспетчер",
  scope: { kind: "organization" as const },
  capabilities: ["business.submit_dispatcher_forms" as const],
  navigationItems: ["business.dispatcher_form" as const],
  createdAt: "2026-07-10T00:00:00.000Z",
};

const accounts: AccountsRepository = {
  async recoverRootPassword() { return "root-user"; },
  async listAccounts() {
    return [adminAccount];
  },
  async createAccount() {
    return adminAccount;
  },
  async resetPassword() {
    return true;
  },
  async setAccountLoginEnabled({ userId, isEnabled }) {
    return {
      userId,
      userStatus: isEnabled ? "active" : "suspended",
    };
  },
  async setAccountProtected({ userId, isProtected }) {
    return { userId, isProtected };
  },
  async deleteAccount() {
    return true;
  },
  async setAccountNavigation() {
    return adminAccount;
  },
  async setAccountPosition() {
    return { previous: adminAccount, updated: adminAccount };
  },
  async listPositions() {
    return [
      {
        id: "dispatcher",
        displayName: "Диспетчер",
        accountType: "dispatcher",
        navigationItems: ["business.dispatcher", "business.dispatcher_form"],
        capabilities: ["business.submit_dispatcher_forms", "business.view_dispatcher_feed"],
        boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true,
        isProtected: true,
        usageCount: 1,
        createdAt: "2026-07-10T00:00:00.000Z",
      },
      {
        id: "business_owner",
        displayName: "Владелец бизнеса",
        accountType: "business_owner",
        navigationItems: ["business.overview", "business.dispatcher"],
        capabilities: ["business.view_all_statistics", "business.view_dispatcher_feed"],
        boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true,
        isProtected: true,
        usageCount: 0,
        createdAt: "2026-07-10T00:00:00.000Z",
      },
    ];
  },
  async createPosition(input) {
    return { id: "created-position", accountType: "business_owner", ...input, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true, isProtected: false, usageCount: 0, createdAt: "2026-07-10T00:00:00.000Z" };
  },
  async updatePosition(input) {
    return { id: input.id, displayName: input.displayName, accountType: "dispatcher", navigationItems: input.navigationItems, capabilities: input.capabilities, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true, isProtected: false, usageCount: 1, createdAt: "2026-07-10T00:00:00.000Z" };
  },
  async deletePosition() {
    return "deleted";
  },
  async setPositionOrder() {
    return true;
  },
  async setPositionAdminNavigation({ id, adminNavigationItems }) {
    return {
      id,
      adminNavigationItems,
      displayName: "Должность",
      previousAdminNavigationItems: [],
    };
  },
  async setPositionNavigationAccess({ navigationItem, enabled }) {
    return { navigationItem, enabled, positions: [] };
  },
};

test("dev access options list current positions and open the selected cabinet", async () => {
  await withApiServer(
    async (baseUrl) => {
      const optionsResponse = await fetch(`${baseUrl}/api/dev/access-session`);
      const optionsPayload = await optionsResponse.json();

      assert.equal(optionsResponse.status, 200);
      assert.equal(
        isRecord(optionsPayload) &&
          Array.isArray(optionsPayload.options) &&
          isRecord(optionsPayload.options[0])
          ? optionsPayload.options[0].position
          : undefined,
        "dispatcher",
      );

      const sessionResponse = await fetch(`${baseUrl}/api/dev/access-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ position: "business_owner" }),
      });
      const sessionPayload = await sessionResponse.json();
      const sessionId = isRecord(sessionPayload) && typeof sessionPayload.sessionId === "string"
        ? sessionPayload.sessionId
        : "";
      const profileResponse = await fetch(`${baseUrl}/api/access/profile`, {
        headers: { "X-SMB-Dev-Session": sessionId },
      });
      const profilePayload = await profileResponse.json();

      assert.equal(sessionResponse.status, 200);
      assert.equal(profileResponse.status, 200);
      assert.equal(
        isRecord(profilePayload) &&
          isRecord(profilePayload.profile) &&
          isRecord(profilePayload.profile.activeAccess)
          ? profilePayload.profile.activeAccess.positionDisplayName
          : undefined,
        "Владелец бизнеса",
      );
      assert.deepEqual(
        isRecord(profilePayload) &&
          isRecord(profilePayload.profile) &&
          isRecord(profilePayload.profile.activeAccess)
          ? profilePayload.profile.activeAccess.navigationItems
          : undefined,
        ["business.overview", "business.dispatcher"],
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    accounts,
  );
});

test("admin accounts API rejects non-admin dev sessions", async () => {
  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "dispatcher");
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        headers: {
          "X-SMB-Dev-Session": sessionId,
        },
      });
      const payload = await response.json();

      assert.equal(response.status, 403);
      assert.equal(
        isRecord(payload) && isRecord(payload.error)
          ? payload.error.code
          : undefined,
        "access_denied",
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    accounts,
  );
});

test("admin accounts API lists accounts for admin dev sessions", async () => {
  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        headers: {
          "X-SMB-Dev-Session": sessionId,
        },
      });
      const payload = await response.json();

      assert.equal(response.status, 200);
      assert.equal(
        isRecord(payload) &&
          Array.isArray(payload.accounts) &&
          isRecord(payload.accounts[0])
          ? payload.accounts[0].login
          : undefined,
        "dispatcher-1",
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    accounts,
  );
});

test("account preview navigation grants reads without business mutations", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.account_preview"];
  profile.activeAccess.capabilities = resolveCapabilitiesForPosition(
    "preview-only",
    profile.activeAccess.navigationItems,
    "none",
    { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none" },
  );
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [{
        ...adminAccount,
        accessId: profile.activeAccess.accountId,
        userId: profile.userId,
        login: "account-preview-user",
        capabilities: [],
        navigationItems: ["admin.account_preview"],
      }];
    },
  };
  const authService = buildAuthService({ profile });
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() {
      throw new Error("Account preview must not assign laboratory banks.");
    },
    async listCurrent() {
      return [];
    },
    async listHistory() {
      return [];
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() {
      throw new Error("Account preview must not create kiln records.");
    },
    async update() {
      throw new Error("Account preview must not correct kiln records.");
    },
    async list() {
      return { records: [], averageBulkDensity: null };
    },
    async findLatestCreated() {
      throw new Error("Account preview must not load kiln form drafts.");
    },
    async listPersonnelOptions() {
      throw new Error("Account preview must not list kiln form options.");
    },
    async listMaterialBulkDensities() {
      return [];
    },
  };
  const sampleRegistrationJournal: LaboratorySampleRegistrationJournalRepository = {
    async create() {
      throw new Error("Account preview must not create samples.");
    },
    async update() {
      throw new Error("Account preview must not correct samples.");
    },
    async list() {
      return [];
    },
    async getNextSampleNumber() {
      throw new Error("Account preview must not load form drafts.");
    },
    async listSamplingLocations() {
      throw new Error("Account preview must not list form options.");
    },
    async listLaboratoryAssistants() {
      throw new Error("Account preview must not list form options.");
    },
    async listOptions() {
      return [];
    },
    async findOptionById() {
      return undefined;
    },
    async listPendingTransmissions() {
      throw new Error("Account preview must not list pending transmissions.");
    },
    async claimTransmission() {
      throw new Error("Account preview must not claim transmissions.");
    },
  };

  const unshapedProductSampleJournal: LaboratoryUnshapedProductSampleJournalRepository = {
    async create() {
      throw new Error("Account preview must not create unshaped samples.");
    },
    async update() {
      throw new Error("Account preview must not correct unshaped samples.");
    },
    async list() {
      return [];
    },
    async getNextSampleNumber() {
      throw new Error("Account preview must not load unshaped sample drafts.");
    },
    async getLastSampledBy() {
      throw new Error("Account preview must not load unshaped sample drafts.");
    },
  };

  await withApiServer(async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: `${productionConfig.session.cookieName}=prod-session`,
    };
    const accountsResponse = await fetch(`${baseUrl}/api/admin/accounts`, {
      headers,
    });
    const positionsResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      headers,
    });
    const dispatcherFeedResponse = await fetch(
      `${baseUrl}/api/dispatcher/submissions`,
      { headers },
    );
    const productionBrandsResponse = await fetch(
      `${baseUrl}/api/production-brands`,
      { headers },
    );
    const laboratoryBanksResponse = await fetch(
      `${baseUrl}/api/laboratory/banks`,
      { headers },
    );
    const sampleRegistrationDraftResponse = await fetch(
      `${baseUrl}/api/laboratory/sample-registration-draft`,
      { headers },
    );
    const unshapedProductSampleDraftResponse = await fetch(
      `${baseUrl}/api/laboratory/unshaped-product-sample-draft`,
      { headers },
    );
    const kilnPersonnelOptionsResponse = await fetch(
      `${baseUrl}/api/laboratory/rotary-kiln-2-personnel-options`,
      { headers },
    );
    const kilnDraftResponse = await fetch(
      `${baseUrl}/api/laboratory/rotary-kiln-2-draft`,
      { headers },
    );
    const submitDispatcherResponse = await fetch(
      `${baseUrl}/api/dispatcher/submissions`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({}),
      },
    );
    const createProductionBrandResponse = await fetch(
      `${baseUrl}/api/production-brands`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ label: "Недопустимая марка" }),
      },
    );
    const assignLaboratoryBankResponse = await fetch(
      `${baseUrl}/api/laboratory/banks`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ bankNumber: 1, material: "ШКИ-66" }),
      },
    );
    const additionalBusinessMutationResponses = await Promise.all(
      [
        "/api/dispatcher/equipment-report",
        "/api/production-plans",
        "/api/production-plans/preview",
        "/api/refractory-reports",
        "/api/refractory-reports/report-1/decision",
        "/api/laboratory/results",
        "/api/laboratory/rotary-kiln-2-journal",
        "/api/laboratory/sample-registration-journal",
        "/api/laboratory/chemical-analysis-journal",
        "/api/laboratory/unshaped-product-sample-journal",
        "/api/board-assignments",
      ].map((pathname) =>
        fetch(`${baseUrl}${pathname}`, {
          method: "POST",
          headers,
          body: JSON.stringify({}),
        })
      ),
    );
    const laboratoryCorrectionResponses = await Promise.all(
      [
        "/api/laboratory/rotary-kiln-2-journal/kiln-record-1",
        "/api/laboratory/sample-registration-journal/sample-registration-1",
        "/api/laboratory/chemical-analysis-journal/chemical-analysis-1",
        "/api/laboratory/unshaped-product-sample-journal/unshaped-sample-1",
      ].map((pathname) =>
        fetch(`${baseUrl}${pathname}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({}),
        })
      ),
    );
    const createAccountResponse = await fetch(`${baseUrl}/api/admin/accounts`, {
      method: "POST",
      headers,
      body: JSON.stringify({}),
    });
    const updateAccountResponse = await fetch(`${baseUrl}/api/admin/accounts`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({}),
    });
    const createPositionResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers,
      body: JSON.stringify({}),
    });
    const updatePositionResponse = await fetch(
      `${baseUrl}/api/admin/positions/dispatcher`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({}),
      },
    );

    assert.equal(accountsResponse.status, 200);
    assert.equal(positionsResponse.status, 200);
    assert.equal(dispatcherFeedResponse.status, 200);
    assert.equal(productionBrandsResponse.status, 200);
    assert.equal(laboratoryBanksResponse.status, 200);
    assert.equal(sampleRegistrationDraftResponse.status, 403);
    assert.equal(unshapedProductSampleDraftResponse.status, 403);
    assert.equal(kilnPersonnelOptionsResponse.status, 403);
    assert.equal(kilnDraftResponse.status, 403);
    assert.equal(submitDispatcherResponse.status, 403);
    assert.equal(createProductionBrandResponse.status, 403);
    assert.equal(assignLaboratoryBankResponse.status, 403);
    assert.deepEqual(
      additionalBusinessMutationResponses.map((response) => response.status),
      Array(additionalBusinessMutationResponses.length).fill(403),
    );
    assert.deepEqual(
      laboratoryCorrectionResponses.map((response) => response.status),
      Array(laboratoryCorrectionResponses.length).fill(403),
    );
    assert.equal(createAccountResponse.status, 403);
    assert.equal(updateAccountResponse.status, 403);
    assert.equal(createPositionResponse.status, 403);
    assert.equal(updatePositionResponse.status, 403);
  },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    authService,
    repository,
    undefined,
    undefined,
    undefined,
    passthroughProductionBrands,
    undefined,
    emptyRefractoryReports,
    undefined,
    undefined,
    laboratoryBankAssignments,
    undefined,
    undefined,
    rotaryKiln2FiringJournal,
    sampleRegistrationJournal,
    undefined,
    unshapedProductSampleJournal,
  );
});

test("admin access levels API is removed", async () => {
  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(`${baseUrl}/api/admin/access-levels`, {
        headers: { "X-SMB-Dev-Session": sessionId },
      });

      assert.equal(response.status, 404);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    accounts,
  );
});

test("admin positions API creates a position with tabs from the unified workspace", async () => {
  let createdInput: Parameters<AccountsRepository["createPosition"]>[0] | undefined;
  const repository: AccountsRepository = {
    ...accounts,
    async createPosition(input) {
      createdInput = input;
      return { id: "position-chief", accountType: "business_owner", ...input, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true, isProtected: false, usageCount: 0, createdAt: "2026-07-12T00:00:00.000Z" };
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId },
      body: JSON.stringify({
        displayName: "Главный инженер",
        navigationItems: ["business.overview", "business.dispatcher_form"],
      }),
    });

    assert.equal(response.status, 201);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.deepEqual(createdInput?.navigationItems, [
    "business.overview",
    "business.dispatcher_form",
  ]);
  assert.equal(
    createdInput?.capabilities.includes("business.manage_notification_settings"),
    false,
  );
  assert.equal(createdInput?.capabilities.includes("business.view_dispatcher_feed"), true);
});

test("admin positions API validates and applies the level of each initiative contour separately (задача 153)", async () => {
  const created: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async createPosition(input) {
      created.push(input);
      return { id: "position-initiatives", accountType: "business_owner", ...input, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true, isProtected: false, usageCount: 0, createdAt: "2026-11-26T00:00:00.000Z" };
    },
  };

  await withApiServer(async (baseUrl) => {
    const headers = { "Content-Type": "application/json", "X-SMB-Dev-Session": await createDevSession(baseUrl, "admin") };
    const create = (body: Record<string, unknown>) => fetch(`${baseUrl}/api/admin/positions`, { method: "POST", headers, body: JSON.stringify({ displayName: "Инициативы", ...body }) });
    const tabs = ["business.collegium_initiatives", "business.manager_initiatives"];

    // Levels are chosen per contour; each cumulative set belongs to its own contour.
    assert.equal((await create({ navigationItems: tabs, collegiumInitiativeAccess: "view", managerInitiativeAccess: "chair" })).status, 201);
    assert.deepEqual(created[0].capabilities.filter((capability) => /initiatives$/u.test(capability)), [
      "business.view_collegium_initiatives",
      "business.view_manager_initiatives",
      "business.participate_manager_initiatives",
      "business.manage_manager_initiatives",
      "business.approve_manager_initiatives",
    ]);
    // A missing level of a selected tab is view; the contour without its tab stays at none.
    assert.equal((await create({ navigationItems: ["business.manager_initiatives"] })).status, 201);
    assert.deepEqual(created[1].capabilities.filter((capability) => /initiatives$/u.test(capability)), ["business.view_manager_initiatives"]);

    for (const [body, pattern] of [
      [{ navigationItems: ["business.collegium_initiatives"], managerInitiativeAccess: "chair" }, /Уровень доступа к инициативам Управленцев не соответствует выбранным вкладкам\./u],
      [{ navigationItems: ["business.manager_initiatives"], collegiumInitiativeAccess: "view" }, /Уровень доступа к инициативам Коллегии не соответствует выбранным вкладкам\./u],
      [{ navigationItems: ["business.manager_initiatives"], managerInitiativeAccess: "none" }, /Уровень доступа к инициативам Управленцев не соответствует выбранным вкладкам\./u],
      [{ navigationItems: ["business.manager_initiatives"], managerInitiativeAccess: "owner" }, /Выберите поддерживаемый уровень доступа к инициативам Управленцев\./u],
    ] as const) {
      const response = await create(body);
      assert.equal(response.status, 400, JSON.stringify(body));
      assert.match(JSON.stringify(await response.json()), pattern);
    }
    assert.equal(created.length, 2);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("admin positions API saves the complete order and rejects a stale catalog", async () => {
  const requestedOrders: string[][] = [];
  let shouldAccept = true;
  const repository: AccountsRepository = {
    ...accounts,
    async setPositionOrder(positionIds) {
      requestedOrders.push(positionIds);
      return shouldAccept;
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const headers = {
      "Content-Type": "application/json",
      "X-SMB-Dev-Session": sessionId,
    };
    const response = await fetch(`${baseUrl}/api/admin/positions/order`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        positionIds: ["business_owner", "dispatcher"],
      }),
    });
    shouldAccept = false;
    const staleResponse = await fetch(`${baseUrl}/api/admin/positions/order`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        positionIds: ["dispatcher"],
      }),
    });

    assert.equal(response.status, 200);
    assert.equal(staleResponse.status, 409);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.deepEqual(requestedOrders, [
    ["business_owner", "dispatcher"],
    ["dispatcher"],
  ]);
});

test("admin positions order API rejects duplicate ids before writing", async () => {
  let didWrite = false;
  const repository: AccountsRepository = {
    ...accounts,
    async setPositionOrder() {
      didWrite = true;
      return true;
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/positions/order`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": sessionId,
      },
      body: JSON.stringify({
        positionIds: ["dispatcher", "dispatcher"],
      }),
    });

    assert.equal(response.status, 400);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.equal(didWrite, false);
});

test("only original admin can change a working tab for multiple positions", async () => {
  const changes: Array<
    Parameters<AccountsRepository["setPositionNavigationAccess"]>[0]
  > = [];
  const actors: Array<
    Parameters<AccountsRepository["setPositionNavigationAccess"]>[1]
  > = [];
  let shouldDeadlock = true;
  let transactionRuns = 0;
  const auditActions: string[] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async setPositionNavigationAccess(input, actor) {
      actors.push(actor);
      if (shouldDeadlock) {
        shouldDeadlock = false;
        throw Object.assign(new Error("deadlock"), {
          code: "ER_LOCK_DEADLOCK",
        });
      }
      changes.push(input);
      return {
        navigationItem: input.navigationItem,
        enabled: input.enabled,
        positions: [
          { id: "business_owner", displayName: "Владелец бизнеса" },
          { id: "dispatcher", displayName: "Диспетчер" },
        ],
      };
    },
  };
  const auditRepository: AuditRepository = {
    async record(event) { auditActions.push(event.action); },
    async listReport() { throw new Error("not used"); },
  };
  const retryingTransaction: DatabaseTransactionRunner = {
    async run(operation) {
      transactionRuns += 1;
      return operation();
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(
      `${baseUrl}/api/admin/positions/navigation-access`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify({
          navigationItem: "business.settings",
          positionIds: ["business_owner", "dispatcher"],
          enabled: true,
        }),
      },
    );
    const payload = await response.json() as {
      canAssignAdminNavigation?: boolean;
    };

    assert.equal(response.status, 200);
    assert.equal(payload.canAssignAdminNavigation, true);

    const invalidPayloads = [
      {
        navigationItem: "business.settings",
        positionIds: ["business_owner"],
        enabled: true,
        unexpected: true,
      },
      {
        navigationItem: "admin.database",
        positionIds: ["business_owner"],
        enabled: true,
      },
      {
        navigationItem: "business.settings",
        positionIds: ["business_owner", "business_owner"],
        enabled: true,
      },
      {
        navigationItem: "business.settings",
        positionIds: ["business_owner"],
        enabled: "true",
      },
    ];
    for (const invalidPayload of invalidPayloads) {
      const invalidResponse = await fetch(
        `${baseUrl}/api/admin/positions/navigation-access`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-SMB-Dev-Session": sessionId,
          },
          body: JSON.stringify(invalidPayload),
        },
      );
      assert.equal(invalidResponse.status, 400);
    }
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository, undefined, auditRepository, retryingTransaction);

  const delegatedProfile = buildProductionProfile("business_owner");
  delegatedProfile.activeAccess.navigationItems = ["admin.accounts"];
  delegatedProfile.activeAccess.capabilities = [
    "platform.manage_users",
    "platform.manage_access",
  ];
  const delegatedRepository: AccountsRepository = {
    ...repository,
    async listAccounts() {
      return [{
        ...adminAccount,
        accessId: delegatedProfile.activeAccess.accountId,
        userId: delegatedProfile.userId,
        login: "accounts-manager",
        accountType: delegatedProfile.accountType,
        position: "accounts-manager",
        capabilities: delegatedProfile.activeAccess.capabilities,
        navigationItems: delegatedProfile.activeAccess.navigationItems,
      }];
    },
  };

  await withApiServer(async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/admin/positions/navigation-access`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
        body: JSON.stringify({
          navigationItem: "business.settings",
          positionIds: ["business_owner"],
          enabled: false,
        }),
      },
    );

    assert.equal(response.status, 403);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, productionConfig, buildAuthService({ profile: delegatedProfile }), delegatedRepository);

  assert.deepEqual(changes, [{
    navigationItem: "business.settings",
    positionIds: ["business_owner", "dispatcher"],
    enabled: true,
  }]);
  assert.deepEqual(actors, [
    {
      userId: "dev-user-administrator",
      isDevRootAdmin: true,
    },
    {
      userId: "dev-user-administrator",
      isDevRootAdmin: true,
    },
  ]);
  assert.equal(transactionRuns, 2);
  assert.equal(
    auditActions.includes("admin.position_navigation_access_update"),
    true,
  );
});

test("working-tab mutation returns 403 when original admin status changes under lock", async () => {
  const repository: AccountsRepository = {
    ...accounts,
    async setPositionNavigationAccess() {
      throw new RootAdminMutationRequiredError();
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(
      `${baseUrl}/api/admin/positions/navigation-access`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify({
          navigationItem: "business.settings",
          positionIds: ["business_owner"],
          enabled: true,
        }),
      },
    );

    assert.equal(response.status, 403);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("working tab API carries the access level only where the tab has levels", async () => {
  const changes: Array<
    Parameters<AccountsRepository["setPositionNavigationAccess"]>[0]
  > = [];
  const repository: AccountsRepository = {
    ...accounts,
    async setPositionNavigationAccess(input) {
      changes.push(input);
      return {
        navigationItem: input.navigationItem,
        enabled: input.enabled,
        ...(input.accessLevel === undefined
          ? {}
          : { accessLevel: input.accessLevel }),
        positions: [{ id: "business_owner", displayName: "Владелец бизнеса" }],
      };
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const send = (body: unknown) => fetch(
      `${baseUrl}/api/admin/positions/navigation-access`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify(body),
      },
    );

    const accepted = await send({
      navigationItem: "business.railway_wagons",
      positionIds: ["business_owner"],
      enabled: true,
      accessLevel: "carrier",
    });
    assert.equal(accepted.status, 200);

    const combined = await send({
      navigationItem: "business.railway_wagons",
      positionIds: ["business_owner"],
      enabled: true,
      accessLevel: ["sales", "carrier"],
    });
    assert.equal(combined.status, 200);
    for (const accessLevel of [[], ["sales", "sales"], ["view", "carrier"], ["sales", "review"], [null]]) {
      assert.equal((await send({
        navigationItem: "business.railway_wagons",
        positionIds: ["business_owner"], enabled: true, accessLevel,
      })).status, 400);
    }
    assert.equal((await send({
      navigationItem: "business.board_assignments",
      positionIds: ["business_owner"], enabled: true, accessLevel: ["sales", "carrier"],
    })).status, 400);
    assert.equal((await send({
      navigationItem: "business.railway_wagons",
      positionIds: ["business_owner"], enabled: false, accessLevel: ["sales", "carrier"],
    })).status, 400);

    // Уровень чужой вкладки не принимается.
    const foreignLevel = await send({
      navigationItem: "business.railway_wagons",
      positionIds: ["business_owner"],
      enabled: true,
      accessLevel: "review",
    });
    assert.equal(foreignLevel.status, 400);

    // У вкладки без уровней уровня быть не может.
    const levelless = await send({
      navigationItem: "business.settings",
      positionIds: ["business_owner"],
      enabled: true,
      accessLevel: "view",
    });
    assert.equal(levelless.status, 400);

    // Уровень вместе с отключением вкладки бессмыслен.
    const disabled = await send({
      navigationItem: "business.railway_wagons",
      positionIds: ["business_owner"],
      enabled: false,
      accessLevel: "carrier",
    });
    assert.equal(disabled.status, 400);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.deepEqual(changes, [{
    navigationItem: "business.railway_wagons",
    positionIds: ["business_owner"],
    enabled: true,
    accessLevel: "carrier",
  }, {
    navigationItem: "business.railway_wagons",
    positionIds: ["business_owner"],
    enabled: true,
    accessLevel: ["sales", "carrier"],
  }]);
});

test("position create and update accept combined railway roles with independent board access", async () => {
  const writes: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  let stored: Awaited<ReturnType<AccountsRepository["createPosition"]>> | undefined;
  const save: AccountsRepository["createPosition"] = async (input) => {
    writes.push(input);
    stored = {
      ...input, id: "mixed-position", accountType: "business_owner",
      boardAssignmentAccess: "create", railwayWagonAccess: ["sales", "carrier"], assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none",
      showOverviewVisitors: false, isProtected: false, usageCount: 0,
      createdAt: "2026-09-11T00:00:00.000Z",
    };
    return stored;
  };
  const repository: AccountsRepository = {
    ...accounts, createPosition: save, updatePosition: save,
    async listPositions() {
      return [...await accounts.listPositions(), ...(stored === undefined ? [] : [stored])];
    },
  };
  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const body = {
      displayName: "Совмещённая должность",
      navigationItems: ["business.board_assignments", "business.railway_wagons"],
      boardAssignmentAccess: "create", railwayWagonAccess: ["carrier", "sales"],
    };
    for (const method of ["POST", "PATCH"]) {
      const send = (payload: unknown) => fetch(
        `${baseUrl}/api/admin/positions${method === "PATCH" ? "/mixed-position" : ""}`,
        { method, headers: { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId },
          body: JSON.stringify(payload) },
      );
      const response = await send(body);
      assert.equal(response.status, method === "POST" ? 201 : 200);
      const payload = await response.json() as { position: { capabilities: string[] } };
      assert.deepEqual(payload.position.capabilities, [
        "business.view_board_assignments", "business.view_railway_wagons",
        "business.create_board_assignments", "business.manage_railway_wagon_orders",
        "business.manage_railway_wagon_carriage",
      ]);
      for (const railwayWagonAccess of [[], ["sales", "sales"], ["sales", "review"], ["view", "sales"], "none"]) {
        assert.equal((await send({ ...body, railwayWagonAccess })).status, 400);
      }
      assert.equal((await send({ ...body, navigationItems: ["business.board_assignments"] })).status, 400);
    }
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
  assert.equal(writes.length, 2);
});

test("admin preview grants the previewed position and refuses everyone else", async () => {
  const repository: AccountsRepository = {
    ...accounts,
    async listPositions() {
      // Список должностей питает и dev-сессии, поэтому базовые остаются.
      return [
        ...(await accounts.listPositions()),
        {
          id: "position-railway-carrier",
          displayName: "Сотрудник по работе с РЖД",
          accountType: "business_owner",
          navigationItems: ["business.railway_wagons"],
          capabilities: [
            "business.view_railway_wagons",
            "business.manage_railway_wagon_carriage",
          ],
          boardAssignmentAccess: "none",
          railwayWagonAccess: "carrier",
          showOverviewVisitors: false,
          isProtected: false,
          usageCount: 1,
          createdAt: "2026-09-07T00:00:00.000Z",
        },
      ] as Awaited<ReturnType<AccountsRepository["listPositions"]>>;
    },
  };

  await withApiServer(async (baseUrl) => {
    const adminSession = await createDevSession(baseUrl, "admin");
    const workerSession = await createDevSession(baseUrl, "worker");
    const read = (sessionId: string, preview?: string) => fetch(
      `${baseUrl}/api/railway-wagons`,
      {
        headers: {
          "X-SMB-Dev-Session": sessionId,
          ...(preview === undefined
            ? {}
            : { "X-SMB-Account-Preview": preview }),
        },
      },
    );

    // Админ без предпросмотра права раздела не имеет.
    const withoutPreview = await read(adminSession);
    assert.equal(withoutPreview.status, 403);

    // 503 значит, что гейт пройден и запрос дошёл до хранилища раздела.
    const previewed = await read(adminSession, "position:position-railway-carrier");
    assert.equal(previewed.status, 503);

    // Заголовок без вкладки «Предпросмотр» не даёт ничего.
    const foreign = await read(workerSession, "position:position-railway-carrier");
    assert.equal(foreign.status, 403);

    // Несуществующая должность оставляет админа с его собственными правами.
    const unknown = await read(adminSession, "position:position-missing");
    assert.equal(unknown.status, 403);

    // Предпросмотр одной вкладки показывает её целиком.
    const byTab = await read(adminSession, "navigation:business.railway_wagons");
    assert.equal(byTab.status, 503);

    // Ту же вкладку можно смотреть глазами одной роли.
    const byRole = await read(
      adminSession,
      "navigation:business.railway_wagons:carrier",
    );
    assert.equal(byRole.status, 503);

    // Испорченный уровень не проходит и не превращается в «вкладку целиком».
    const brokenRole = await read(
      adminSession,
      "navigation:business.railway_wagons:carrier 1",
    );
    assert.equal(brokenRole.status, 403);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("navigation order API stores a complete catalog and rejects unauthorized or stale writes", async () => {
  let stored: NavigationSettings = {
    navigationOrder: [...defaultNavigationOrder],
    navigationLabels: {},
  };
  const writes: NavigationSettings[] = [];
  const auditActions: string[] = [];
  const navigationOrder: NavigationOrderRepository = {
    async read() {
      return {
        navigationOrder: [...stored.navigationOrder],
        navigationLabels: { ...stored.navigationLabels },
      };
    },
    async set(settings) {
      const previous = stored;
      stored = {
        navigationOrder: [...settings.navigationOrder],
        navigationLabels: { ...settings.navigationLabels },
      };
      writes.push(stored);
      return { previous, updated: stored };
    },
  };
  const audit: AuditRepository = {
    async record(event) {
      auditActions.push(event.action);
    },
    async listReport() {
      throw new Error("Audit report is not used by this test.");
    },
  };

  await withNavigationApiServer(async (baseUrl) => {
    const adminSessionId = await createDevSession(baseUrl, "admin");
    const headers = {
      "Content-Type": "application/json",
      "X-SMB-Dev-Session": adminSessionId,
    };
    const requestedOrder = [...defaultNavigationOrder];
    const databaseIndex = requestedOrder.indexOf("admin.database");
    requestedOrder.splice(databaseIndex, 1);
    requestedOrder.splice(databaseIndex - 1, 0, "admin.database");

    const readResponse = await fetch(`${baseUrl}/api/navigation-order`, {
      headers,
    });
    const saveResponse = await fetch(`${baseUrl}/api/admin/navigation-order`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        navigationOrder: requestedOrder,
        // Переименование раздела сохраняется вместе с порядком.
        navigationLabels: { "business.work": "  Смена   мастера " },
      }),
    });
    const invalidResponse = await fetch(`${baseUrl}/api/admin/navigation-order`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ navigationOrder: requestedOrder.slice(1) }),
    });
    const businessSessionId = await createDevSession(baseUrl, "business_owner");
    const forbiddenResponse = await fetch(`${baseUrl}/api/admin/navigation-order`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": businessSessionId,
      },
      body: JSON.stringify({ navigationOrder: requestedOrder }),
    });

    assert.equal(readResponse.status, 200);
    assert.deepEqual(await readResponse.json(), {
      navigationOrder: defaultNavigationOrder,
      navigationLabels: {},
    });
    assert.equal(saveResponse.status, 200);
    assert.deepEqual(await saveResponse.json(), {
      navigationOrder: requestedOrder,
      navigationLabels: { "business.work": "Смена мастера" },
    });
    assert.equal(invalidResponse.status, 400);
    assert.equal(forbiddenResponse.status, 403);
  }, navigationOrder, audit);

  assert.deepEqual(writes, [stored]);
  assert.ok(auditActions.includes("admin.navigation_order_update"));
});

test("admin positions API stores the selected board assignment access variant", async () => {
  const created: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async createPosition(input) {
      created.push(input);
      return {
        id: "position-board-reviewer",
        accountType: "business_owner",
        ...input,
        boardAssignmentAccess: "review", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true,
        isProtected: false,
        usageCount: 0,
        createdAt: "2026-07-27T00:00:00.000Z",
      };
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const headers = {
      "Content-Type": "application/json",
      "X-SMB-Dev-Session": sessionId,
    };
    const response = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        displayName: "Проверяющий поручений",
        navigationItems: ["business.board_assignments"],
        boardAssignmentAccess: "review", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true,
      }),
    });
    const invalidResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        displayName: "Несогласованная должность",
        navigationItems: ["business.overview"],
        boardAssignmentAccess: "execute", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true,
      }),
    });

    assert.equal(response.status, 201);
    assert.equal(invalidResponse.status, 400);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.deepEqual(created[0]?.capabilities, [
    "business.view_board_assignments",
    "business.create_board_assignments",
    "business.review_board_assignments",
  ]);
});

test("admin positions API allows an empty tab set and rejects the removed base cabinet field", async () => {
  const created: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async createPosition(input) {
      created.push(input);
      return { id: "position-worker", accountType: "business_owner", ...input, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true, isProtected: false, usageCount: 0, createdAt: "2026-07-12T00:00:00.000Z" };
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const headers = { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId };
    const emptyResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ displayName: "Работник склада", navigationItems: [] }),
    });
    const legacyBaseResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ displayName: "Работник с обзором", accountType: "worker", navigationItems: ["business.overview"] }),
    });

    assert.equal(emptyResponse.status, 201);
    assert.equal(legacyBaseResponse.status, 400);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.deepEqual(created, [{
    displayName: "Работник склада",
    navigationItems: [],
    capabilities: [],
  }]);
});

test("primary admin cannot assign root admin panels directly to a custom position", async () => {
  const created: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async createPosition(input) {
      created.push(input);
      return { id: "position-shared", accountType: "business_owner", ...input, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true, isProtected: false, usageCount: 0, createdAt: "2026-07-12T00:00:00.000Z" };
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const headers = { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId };
    const businessResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        displayName: "Универсальная должность",
        navigationItems: [
          "business.overview",
          "business.dispatcher",
          "business.work",
          "business.user_actions",
          "business.production_plan",
          "business.refractory_shop",
          "business.dispatcher_form",
        ],
      }),
    });
    const adminResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        displayName: "Руководитель с админской БД",
        navigationItems: [
          "business.overview",
          "admin.database",
          "business.settings",
        ],
      }),
    });

    assert.equal(businessResponse.status, 201);
    assert.equal(adminResponse.status, 400);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.equal(created.length, 1);
  assert.equal(created[0]?.navigationItems.includes("admin.database"), false);
});

test("renamed production root cannot assign root panels to a custom position", async () => {
  const profile = buildProductionProfile("admin");
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "renamed-root",
    isRootAdmin: true,
    accountType: profile.accountType,
    position: profile.activeAccess.position,
    positionDisplayName: profile.activeAccess.positionDisplayName,
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const created: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount];
    },
    async createPosition(input) {
      created.push(input);
      return {
        id: "position-production-hybrid",
        accountType: "business_owner",
        ...input,
        boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true,
        isProtected: false,
        usageCount: 0,
        createdAt: "2026-07-12T00:00:00.000Z",
      };
    },
  };
  const authService = buildAuthService({ profile });

  await withApiServer(async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: `${productionConfig.session.cookieName}=prod-session`,
    };
    const positionsResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      headers,
    });
    const positionsPayload = await positionsResponse.json();
    const createResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        displayName: "Руководитель с админской БД",
        navigationItems: ["business.overview", "admin.database"],
      }),
    });

    assert.equal(positionsResponse.status, 200);
    assert.equal(
      isRecord(positionsPayload)
        ? positionsPayload.canAssignAdminNavigation
        : undefined,
      true,
    );
    assert.equal(createResponse.status, 400);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, productionConfig, authService, repository);

  assert.equal(created.length, 0);
});

test("delegated account manager changes working tabs but cannot add root admin panels", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.accounts"];
  profile.activeAccess.capabilities = [
    "platform.manage_users",
    "platform.manage_access",
  ];
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "accounts-manager",
    accountType: profile.accountType,
    position: "position-accounts-manager",
    positionDisplayName: "Менеджер учётных записей",
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const existingPosition = {
    id: "position-hybrid",
    displayName: "Руководитель",
    accountType: "business_owner" as const,
    navigationItems: ["business.overview" as const],
    capabilities: [
      "business.view_all_statistics" as const,
      "business.view_notifications" as const,
      "business.view_dispatcher_feed" as const,
    ],
    boardAssignmentAccess: "none" as const, railwayWagonAccess: "none" as const, assignmentInboxAccess: "none" as const, collegiumInitiativeAccess: "none" as const, managerInitiativeAccess: "none" as const, showOverviewVisitors: true,
    isProtected: false,
    usageCount: 1,
    createdAt: "2026-07-12T00:00:00.000Z",
  };
  const updates: Parameters<AccountsRepository["updatePosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount];
    },
    async listPositions() {
      return [existingPosition];
    },
    async updatePosition(input) {
      updates.push(input);
      return { ...existingPosition, ...input };
    },
  };
  const authService = buildAuthService({ profile });

  await withApiServer(async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: `${productionConfig.session.cookieName}=prod-session`,
    };
    const listResponse = await fetch(`${baseUrl}/api/admin/positions`, {
      headers,
    });
    const listPayload = await listResponse.json();
    const workingTabsResponse = await fetch(
      `${baseUrl}/api/admin/positions/${existingPosition.id}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          displayName: "Руководитель с диспетчерской",
          navigationItems: [
            "business.overview",
            "business.dispatcher",
          ],
        }),
      },
    );
    const rootPanelResponse = await fetch(
      `${baseUrl}/api/admin/positions/${existingPosition.id}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          displayName: existingPosition.displayName,
          navigationItems: ["business.overview", "admin.database"],
        }),
      },
    );

    assert.equal(listResponse.status, 200);
    assert.equal(
      isRecord(listPayload) ? listPayload.canAssignAdminNavigation : undefined,
      false,
    );
    assert.equal(workingTabsResponse.status, 200);
    assert.equal(rootPanelResponse.status, 400);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, productionConfig, authService, repository);

  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0]?.navigationItems, [
    "business.overview",
    "business.dispatcher",
  ]);
});

test("delegated account manager cannot mutate or unprotect a protected position", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.accounts"];
  profile.activeAccess.capabilities = [
    "platform.manage_users",
    "platform.manage_access",
  ];
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "accounts-manager",
    accountType: profile.accountType,
    position: "position-accounts-manager",
    positionDisplayName: "Менеджер учётных записей",
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const protectedPosition = {
    id: "position-protected",
    displayName: "Защищённая должность",
    accountType: "business_owner" as const,
    navigationItems: ["business.overview" as const],
    capabilities: ["business.view_all_statistics" as const],
    boardAssignmentAccess: "none" as const, railwayWagonAccess: "none" as const, assignmentInboxAccess: "none" as const, collegiumInitiativeAccess: "none" as const, managerInitiativeAccess: "none" as const, showOverviewVisitors: true,
    isProtected: false,
    hasAdminRights: true,
    usageCount: 0,
    createdAt: "2026-08-07T00:00:00.000Z",
  };
  let mutationCount = 0;
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount];
    },
    async listPositions() {
      return [protectedPosition];
    },
    async updatePosition() {
      mutationCount += 1;
      return protectedPosition;
    },
    async deletePosition() {
      mutationCount += 1;
      return "deleted";
    },
    async setPositionAdminNavigation() {
      mutationCount += 1;
      return {
        id: protectedPosition.id,
        adminNavigationItems: [],
        displayName: protectedPosition.displayName,
        previousAdminNavigationItems: ["admin.accounts"],
      };
    },
  };
  const authService = buildAuthService({ profile });

  await withApiServer(async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: `${productionConfig.session.cookieName}=prod-session`,
    };
    const updateResponse = await fetch(
      `${baseUrl}/api/admin/positions/${protectedPosition.id}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          displayName: "Изменённая должность",
          navigationItems: ["business.overview"],
        }),
      },
    );
    const deleteResponse = await fetch(
      `${baseUrl}/api/admin/positions/${protectedPosition.id}`,
      { method: "DELETE", headers },
    );
    const protectionResponse = await fetch(
      `${baseUrl}/api/admin/positions/${protectedPosition.id}/protection`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ adminNavigationItems: [] }),
      },
    );

    assert.equal(updateResponse.status, 403);
    assert.equal(deleteResponse.status, 403);
    assert.equal(protectionResponse.status, 403);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, productionConfig, authService, repository);

  assert.equal(mutationCount, 0);
});

test("delegated account manager cannot assign a position with admin rights", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.accounts"];
  profile.activeAccess.capabilities = [
    "platform.manage_users",
    "platform.manage_access",
  ];
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "accounts-manager",
    accountType: profile.accountType,
    position: "position-accounts-manager",
    positionDisplayName: "Менеджер учётных записей",
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const targetAccount = {
    ...adminAccount,
    accessId: "target-access",
    userId: "target-user",
    login: "target-user",
  };
  const privilegedPosition = {
    id: "position-hybrid",
    displayName: "Руководитель с правами админа",
    accountType: "business_owner" as const,
    navigationItems: [
      "business.overview" as const,
      "admin.accounts" as const,
    ],
    capabilities: [
      "business.view_all_statistics" as const,
      "business.view_notifications" as const,
      "business.view_dispatcher_feed" as const,
      "platform.manage_users" as const,
      "platform.manage_access" as const,
    ],
    boardAssignmentAccess: "none" as const, railwayWagonAccess: "none" as const, assignmentInboxAccess: "none" as const, collegiumInitiativeAccess: "none" as const, managerInitiativeAccess: "none" as const, showOverviewVisitors: true,
    isProtected: false,
    hasAdminRights: true,
    usageCount: 0,
    createdAt: "2026-07-12T00:00:00.000Z",
  };
  let createCount = 0;
  let positionChangeCount = 0;
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount, targetAccount];
    },
    async listPositions() {
      return [privilegedPosition];
    },
    async createAccount() {
      createCount += 1;
      return targetAccount;
    },
    async setAccountPosition() {
      positionChangeCount += 1;
      return { previous: targetAccount, updated: targetAccount };
    },
  };
  const authService = buildAuthService({ profile });

  await withApiServer(async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: `${productionConfig.session.cookieName}=prod-session`,
    };
    const createResponse = await fetch(`${baseUrl}/api/admin/accounts`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        login: "new-user",
        password: "supersecret1",
        displayName: "Новый пользователь",
        position: privilegedPosition.id,
      }),
    });
    const positionResponse = await fetch(
      `${baseUrl}/api/admin/accounts/${targetAccount.accessId}/position`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ position: privilegedPosition.id }),
      },
    );

    assert.equal(createResponse.status, 403);
    assert.equal(positionResponse.status, 403);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, productionConfig, authService, repository);

  assert.equal(createCount, 0);
  assert.equal(positionChangeCount, 0);
});

test("original admin can keep an admin-rights position without working tabs", async () => {
  let updateInput: Parameters<AccountsRepository["updatePosition"]>[0] | undefined;
  let allowedProtectedMutation = false;
  const existingPosition = {
    id: "position-custom",
    displayName: "Начальник смены",
    accountType: "dispatcher" as const,
    navigationItems: ["business.dispatcher_form" as const],
    capabilities: ["business.submit_dispatcher_forms" as const],
    boardAssignmentAccess: "none" as const, railwayWagonAccess: "none" as const, assignmentInboxAccess: "none" as const, collegiumInitiativeAccess: "none" as const, managerInitiativeAccess: "none" as const, showOverviewVisitors: true,
    isProtected: true,
    hasAdminRights: true,
    usageCount: 2,
    createdAt: "2026-07-12T00:00:00.000Z",
  };
  const repository: AccountsRepository = {
    ...accounts,
    async listPositions() { return [existingPosition]; },
    async updatePosition(input, allowProtected) {
      updateInput = input;
      allowedProtectedMutation = allowProtected === true;
      return { ...existingPosition, ...input };
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/positions/position-custom`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId },
      body: JSON.stringify({
        displayName: "Диспетчер смены",
        navigationItems: [],
      }),
    });

    assert.equal(response.status, 200);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.deepEqual(updateInput?.navigationItems, []);
  assert.deepEqual(updateInput?.capabilities, []);
  assert.equal(allowedProtectedMutation, true);
});

test("type preview never opens administrative sections or platform rights", async () => {
  const repository: AccountsRepository = {
    ...accounts,
    async listPositions() {
      return [{
        id: "position-delegated",
        displayName: "Делегированный админ",
        accountType: "business_owner",
        navigationItems: ["business.overview", "admin.database"],
        capabilities: ["business.view_all_statistics", "platform.manage_analytics_database"],
        boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: false,
        isProtected: false,
        hasAdminRights: true,
        adminNavigationItems: ["admin.database"],
        usageCount: 0,
        createdAt: "2026-10-08T00:00:00.000Z",
      }];
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const profileFor = (target: string) => fetch(`${baseUrl}/api/access/profile`, {
      headers: { "X-SMB-Dev-Session": sessionId, "X-SMB-Account-Preview": target },
    });
    // An admin tab as a preview target would hand its rights (e.g. the database) to any preview holder.
    assert.equal((await profileFor("navigation:admin.database")).status, 403);
    const positionPreview = await profileFor("position:position-delegated");
    assert.equal(positionPreview.status, 200);
    const profile = ((await positionPreview.json()) as { profile: ServerUserProfile }).profile;
    assert.deepEqual(profile.activeAccess.navigationItems, ["business.overview"]);
    assert.deepEqual(profile.activeAccess.capabilities, ["business.view_all_statistics"]);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("original admin grants a chosen set of admin sections to a selected position", async () => {
  const position = {
    id: "position-selected",
    displayName: "Выбранная должность",
    accountType: "business_owner" as const,
    navigationItems: ["business.overview" as const],
    capabilities: ["business.view_all_statistics" as const],
    boardAssignmentAccess: "none" as const, railwayWagonAccess: "none" as const, assignmentInboxAccess: "none" as const, collegiumInitiativeAccess: "none" as const, managerInitiativeAccess: "none" as const, showOverviewVisitors: true,
    isProtected: false,
    hasAdminRights: false,
    usageCount: 0,
    createdAt: "2026-08-07T00:00:00.000Z",
  };
  let adminInput:
    | Parameters<AccountsRepository["setPositionAdminNavigation"]>
    | undefined;
  const recorded: Parameters<AuditRepository["record"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async listPositions() {
      return [position];
    },
    async setPositionAdminNavigation(...input) {
      adminInput = input;
      return {
        ...input[0],
        displayName: position.displayName,
        previousAdminNavigationItems: ["admin.accounts"],
      };
    },
  };
  const auditRepository: AuditRepository = {
    async record(event) { recorded.push(event); },
    async listReport() { throw new Error("not used"); },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const send = (body: unknown) => fetch(
      `${baseUrl}/api/admin/positions/${position.id}/protection`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify(body),
      },
    );
    // Unknown sections, repeats and business tabs are refused before any change.
    assert.equal((await send({ adminNavigationItems: ["business.overview"] })).status, 400);
    assert.equal((await send({ adminNavigationItems: ["admin.database", "admin.database"] })).status, 400);
    assert.equal((await send({ isProtected: true })).status, 400);

    const response = await send({ adminNavigationItems: ["admin.database", "admin.accounts", "admin.account_preview"] });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      id: position.id,
      adminNavigationItems: ["admin.accounts", "admin.account_preview", "admin.database"],
    });
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository, undefined, auditRepository);

  assert.deepEqual(adminInput?.[0], {
    id: position.id,
    adminNavigationItems: ["admin.accounts", "admin.account_preview", "admin.database"],
  });
  // The repository re-checks the trusted actor under lock.
  assert.equal(adminInput?.[1].isDevRootAdmin, true);
  const adminAudit = recorded.filter((event) => event.action === "admin.position_admin_navigation_update");
  assert.equal(adminAudit.length, 1);
  assert.deepEqual(adminAudit[0]?.details, [
    { label: "Должность", value: position.displayName },
    { label: "Права администратора", value: "Учётные записи → Учётные записи, Предпросмотр, БД" },
  ]);
});

test("admin positions API keeps the administrator outside the unified workspace", async () => {
  let didUpdate = false;
  let didDelete = false;
  const repository: AccountsRepository = {
    ...accounts,
    async listPositions() {
      return [{
        id: "administrator",
        displayName: "Администратор",
        accountType: "admin",
        navigationItems: ["admin.accounts"],
        capabilities: ["platform.manage_users", "platform.manage_access"],
        boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true,
        isProtected: true,
        usageCount: 1,
        createdAt: "2026-07-12T00:00:00.000Z",
      }];
    },
    async updatePosition() {
      didUpdate = true;
      return undefined;
    },
    async deletePosition() {
      didDelete = true;
      return "deleted";
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/positions/administrator`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId },
      body: JSON.stringify({
        displayName: "Администратор",
        navigationItems: ["business.overview"],
      }),
    });

    assert.equal(response.status, 409);
    assert.equal(didUpdate, false);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/positions/administrator`, {
      method: "DELETE",
      headers: { "X-SMB-Dev-Session": sessionId },
    });

    assert.equal(response.status, 409);
    assert.equal(didDelete, false);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("admin positions API deletes only an unused position", async () => {
  const unusedPosition = {
    id: "position-unused",
    displayName: "Временная должность",
    accountType: "worker" as const,
    navigationItems: [],
    capabilities: [],
    boardAssignmentAccess: "none" as const, railwayWagonAccess: "none" as const, assignmentInboxAccess: "none" as const, collegiumInitiativeAccess: "none" as const, managerInitiativeAccess: "none" as const, showOverviewVisitors: true,
    isProtected: false,
    usageCount: 0,
    createdAt: "2026-07-12T00:00:00.000Z",
  };
  const unusedRepository: AccountsRepository = {
    ...accounts,
    async listPositions() { return [unusedPosition]; },
    async deletePosition() { return "deleted"; },
  };
  const usedRepository: AccountsRepository = {
    ...unusedRepository,
    async listPositions() { return [{ ...unusedPosition, usageCount: 1 }]; },
    async deletePosition() { return "in_use"; },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/positions/position-unused`, {
      method: "DELETE",
      headers: { "X-SMB-Dev-Session": sessionId },
    });
    assert.equal(response.status, 200);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, unusedRepository);

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/positions/position-unused`, {
      method: "DELETE",
      headers: { "X-SMB-Dev-Session": sessionId },
    });
    assert.equal(response.status, 409);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, usedRepository);
});

test("admin positions API deletes an unused laboratory system position", async () => {
  const laboratoryPosition = {
    id: "laboratory_assistant",
    displayName: "Лаборант",
    accountType: "business_owner" as const,
    navigationItems: ["business.laboratory_results" as const],
    capabilities: ["business.manage_laboratory_results" as const],
    boardAssignmentAccess: "none" as const, railwayWagonAccess: "none" as const, assignmentInboxAccess: "none" as const, collegiumInitiativeAccess: "none" as const, managerInitiativeAccess: "none" as const, showOverviewVisitors: true,
    isProtected: true,
    usageCount: 0,
    createdAt: "2026-07-22T00:00:00.000Z",
  };
  const repository: AccountsRepository = {
    ...accounts,
    async listPositions() { return [laboratoryPosition]; },
    async deletePosition() { return "deleted"; },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(`${baseUrl}/api/admin/positions/laboratory_assistant`, {
      method: "DELETE",
      headers: { "X-SMB-Dev-Session": sessionId },
    });

    assert.equal(response.status, 200);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("admin positions API deletes an unused program-created non-admin position", async () => {
  let didDelete = false;
  const reviewerPosition = {
    id: "board_assignment_reviewer",
    displayName: "Член Совета директоров с правом приёмки поручений",
    accountType: "business_owner" as const,
    navigationItems: ["business.board_assignments" as const],
    capabilities: [
      "business.view_board_assignments" as const,
      "business.review_board_assignments" as const,
    ],
    boardAssignmentAccess: "review" as const, railwayWagonAccess: "none" as const, assignmentInboxAccess: "none" as const, collegiumInitiativeAccess: "none" as const, managerInitiativeAccess: "none" as const, showOverviewVisitors: true,
    isProtected: true,
    usageCount: 0,
    createdAt: "2026-07-10T00:00:00.000Z",
  };
  const repository: AccountsRepository = {
    ...accounts,
    async listPositions() { return [reviewerPosition]; },
    async deletePosition() {
      didDelete = true;
      return "deleted";
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const response = await fetch(
      `${baseUrl}/api/admin/positions/board_assignment_reviewer`,
      {
        method: "DELETE",
        headers: { "X-SMB-Dev-Session": sessionId },
      },
    );

    assert.equal(response.status, 200);
    assert.equal(didDelete, true);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("admin accounts API creates accounts and resets passwords for admin sessions", async () => {
  let createInput: Parameters<AccountsRepository["createAccount"]>[0] | undefined;
  let resetInput: Parameters<AccountsRepository["resetPassword"]>[0] | undefined;
  const recorded: Parameters<AuditRepository["record"]>[0][] = [];
  const auditRepository: AuditRepository = {
    async record(event) { recorded.push(event); },
    async listReport() { throw new Error("not used"); },
  };
  const repository: AccountsRepository = {
    ...accounts,
    async createAccount(input) {
      createInput = input;

      return adminAccount;
    },
    async resetPassword(input) {
      resetInput = input;

      return true;
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const headers = {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": sessionId,
      };

      const createResponse = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          login: "dispatcher-1",
          password: "supersecret1",
          displayName: "Диспетчер Один",
          positions: ["dispatcher", "business_owner"],
        }),
      });
      const resetResponse = await fetch(
        `${baseUrl}/api/admin/accounts/reset-password`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            login: "dispatcher-1",
            password: "newsecret1",
          }),
        },
      );

      assert.equal(createResponse.status, 201);
      assert.equal(resetResponse.status, 200);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    repository,
    undefined,
    auditRepository,
  );

  assert.equal(createInput?.login, "dispatcher-1");
  assert.equal(createInput?.password, "supersecret1");
  assert.deepEqual(createInput?.positions, ["dispatcher", "business_owner"]);
  assert.equal(createInput?.accountType, "dispatcher");
  assert.deepEqual(
    createInput?.capabilities,
    [
      "business.submit_dispatcher_forms",
      "business.view_dispatcher_feed",
      "business.view_all_statistics",
    ],
  );
  assert.deepEqual(resetInput, {
    login: "dispatcher-1",
    password: "newsecret1",
  });
  assert.deepEqual(
    recorded
      .filter((event) => event.category === "administration")
      .map((event) => event.action),
    ["admin.account_create", "admin.account_password_reset"],
  );
  assert.match(JSON.stringify(recorded), /dispatcher-1/u);
  assert.doesNotMatch(JSON.stringify(recorded), /supersecret1|newsecret1/u);
});

test("delegated account manager cannot reset a protected account password", async () => {
  let didReset = false;
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.accounts"];
  profile.activeAccess.capabilities = [
    "platform.manage_users",
    "platform.manage_access",
  ];
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "accounts-manager",
    accountType: profile.accountType,
    position: profile.activeAccess.position,
    positionDisplayName: profile.activeAccess.positionDisplayName,
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const protectedAccount = {
    ...adminAccount,
    accessId: "protected-access-id",
    userId: "protected-user-id",
    login: "protected-admin",
    isProtected: true,
  };
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount, protectedAccount];
    },
    async resetPassword() {
      didReset = true;
      return true;
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/admin/accounts/reset-password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `${productionConfig.session.cookieName}=prod-session`,
          },
          body: JSON.stringify({
            login: protectedAccount.login,
            password: "newsecret1",
          }),
        },
      );

      assert.equal(response.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    repository,
  );

  assert.equal(didReset, false);
});

test("delegated account manager cannot disable a protected account", async () => {
  let didUpdate = false;
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.accounts"];
  profile.activeAccess.capabilities = [
    "platform.manage_users",
    "platform.manage_access",
  ];
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "accounts-manager",
    accountType: profile.accountType,
    position: profile.activeAccess.position,
    positionDisplayName: profile.activeAccess.positionDisplayName,
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const protectedAccount = {
    ...adminAccount,
    accessId: "protected-access-id",
    userId: "protected-user-id",
    login: "protected-admin",
    isProtected: true,
  };
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount, protectedAccount];
    },
    async setAccountLoginEnabled() {
      didUpdate = true;
      return {
        userId: protectedAccount.userId,
        userStatus: "suspended",
      };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
        body: JSON.stringify({
          userId: protectedAccount.userId,
          isEnabled: false,
        }),
      });

      assert.equal(response.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    repository,
  );

  assert.equal(didUpdate, false);
});

test("delegated account manager cannot change a protected account position", async () => {
  let didUpdate = false;
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.accounts"];
  profile.activeAccess.capabilities = [
    "platform.manage_users",
    "platform.manage_access",
  ];
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "accounts-manager",
    accountType: profile.accountType,
    position: profile.activeAccess.position,
    positionDisplayName: profile.activeAccess.positionDisplayName,
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const protectedAccount = {
    ...adminAccount,
    accessId: "protected-access-id",
    userId: "protected-user-id",
    login: "protected-admin",
    isProtected: true,
  };
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount, protectedAccount];
    },
    async setAccountPosition() {
      didUpdate = true;
      return { previous: protectedAccount, updated: protectedAccount };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/admin/accounts/${protectedAccount.accessId}/position`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `${productionConfig.session.cookieName}=prod-session`,
          },
          body: JSON.stringify({ position: "business_owner" }),
        },
      );

      assert.equal(response.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    repository,
  );

  assert.equal(didUpdate, false);
});

test("delegated account manager cannot delete a protected account", async () => {
  let didDelete = false;
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["admin.accounts"];
  profile.activeAccess.capabilities = [
    "platform.manage_users",
    "platform.manage_access",
  ];
  const actorAccount = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "accounts-manager",
    accountType: profile.accountType,
    position: profile.activeAccess.position,
    positionDisplayName: profile.activeAccess.positionDisplayName,
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
  };
  const protectedAccount = {
    ...adminAccount,
    accessId: "protected-access-id",
    userId: "protected-user-id",
    login: "protected-admin",
    isProtected: true,
  };
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [actorAccount, protectedAccount];
    },
    async deleteAccount() {
      didDelete = true;
      return true;
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/admin/accounts/${protectedAccount.userId}`,
        {
          method: "DELETE",
          headers: {
            Cookie: `${productionConfig.session.cookieName}=prod-session`,
          },
        },
      );

      assert.equal(response.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    repository,
  );

  assert.equal(didDelete, false);
});

test("original admin can protect another account", async () => {
  let protectionInput:
    | { userId: string; isProtected: boolean }
    | undefined;
  const repository = {
    ...accounts,
    async setAccountProtected(input: { userId: string; isProtected: boolean }) {
      protectionInput = input;
      return input;
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(
        `${baseUrl}/api/admin/accounts/${adminAccount.userId}/protection`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-SMB-Dev-Session": sessionId,
          },
          body: JSON.stringify({ isProtected: true }),
        },
      );

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        userId: adminAccount.userId,
        isProtected: true,
      });
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    repository,
  );

  assert.deepEqual(protectionInput, {
    userId: adminAccount.userId,
    isProtected: true,
  });
});

test("original admin account protection cannot be removed", async () => {
  let didUpdate = false;
  const profile = buildProductionProfile("admin");
  const originalAdmin = {
    ...adminAccount,
    accessId: profile.activeAccess.accountId,
    userId: profile.userId,
    login: "renamed-root",
    isRootAdmin: true,
    accountType: profile.accountType,
    position: profile.activeAccess.position,
    positionDisplayName: profile.activeAccess.positionDisplayName,
    capabilities: profile.activeAccess.capabilities,
    navigationItems: profile.activeAccess.navigationItems,
    isProtected: true,
  };
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [originalAdmin];
    },
    async setAccountProtected() {
      didUpdate = true;
      return { userId: originalAdmin.userId, isProtected: false };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/admin/accounts/${originalAdmin.userId}/protection`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `${productionConfig.session.cookieName}=prod-session`,
          },
          body: JSON.stringify({ isProtected: false }),
        },
      );

      assert.equal(response.status, 409);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    repository,
  );

  assert.equal(didUpdate, false);
});

test("admin accounts API suspends another user login", async () => {
  let updateInput:
    | Parameters<AccountsRepository["setAccountLoginEnabled"]>[0]
    | undefined;
  const repository: AccountsRepository = {
    ...accounts,
    async setAccountLoginEnabled(input) {
      updateInput = input;

      return {
        userId: input.userId,
        userStatus: input.isEnabled ? "active" : "suspended",
      };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify({
          userId: "dispatcher-user-id",
          isEnabled: false,
        }),
      });

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        userId: "dispatcher-user-id",
        userStatus: "suspended",
      });
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    repository,
  );

  assert.deepEqual(updateInput, {
    userId: "dispatcher-user-id",
    isEnabled: false,
  });
});

test("admin accounts API changes an existing account position and audits access", async () => {
  let updateInput:
    | Parameters<AccountsRepository["setAccountPosition"]>[0]
    | undefined;
  const recorded: Parameters<AuditRepository["record"]>[0][] = [];
  const updatedAccount = {
    ...adminAccount,
    accountType: "business_owner" as const,
    position: "business_owner" as const,
    positionDisplayName: "Владелец бизнеса",
    scope: { kind: "organization" as const },
    capabilities: ["business.view_all_statistics" as const],
    navigationItems: ["business.overview" as const],
  };
  const lockedPreviousAccount = {
    ...adminAccount,
    position: "worker" as const,
    positionDisplayName: "Работник",
  };
  const repository: AccountsRepository = {
    ...accounts,
    async setAccountPosition(input) {
      updateInput = input;
      return {
        previous: lockedPreviousAccount,
        updated: updatedAccount,
      };
    },
  };
  const auditRepository: AuditRepository = {
    async record(event) { recorded.push(event); },
    async listReport() { throw new Error("not used"); },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(
        `${baseUrl}/api/admin/accounts/access-id/position`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-SMB-Dev-Session": sessionId,
          },
          body: JSON.stringify({ position: "business_owner" }),
        },
      );
      const payload = await response.json();

      assert.equal(response.status, 200);
      assert.equal(
        isRecord(payload) && isRecord(payload.account)
          ? payload.account.position
          : undefined,
        "business_owner",
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    repository,
    undefined,
    auditRepository,
  );

  assert.deepEqual(updateInput, {
    accessId: "access-id",
    position: "business_owner",
  });
  assert.deepEqual(
    recorded
      .filter((event) => event.category === "administration")
      .map((event) => event.action),
    ["admin.account_position_update"],
  );
  const positionAudit = recorded.find(
    (event) => event.action === "admin.account_position_update",
  );
  assert.deepEqual(positionAudit?.details?.slice(-2), [
    { label: "Прежняя должность", value: "Работник (worker)" },
    {
      label: "Новая должность",
      value: "Владелец бизнеса (business_owner)",
    },
  ]);
});

test("admin accounts API changes secondary positions and audits the full set", async () => {
  let updateInput:
    | Parameters<AccountsRepository["setAccountPosition"]>[0]
    | undefined;
  const recorded: Parameters<AuditRepository["record"]>[0][] = [];
  const updatedAccount = {
    ...adminAccount,
    accountType: "business_owner" as const,
    position: "dispatcher" as const,
    positions: ["dispatcher", "business_owner"],
    positionDisplayName: "Владелец бизнеса",
    scope: { kind: "organization" as const },
    capabilities: ["business.view_all_statistics" as const],
    navigationItems: ["business.overview" as const],
  };
  const lockedPreviousAccount = {
    ...adminAccount,
    position: "dispatcher" as const,
    positionDisplayName: "Диспетчер",
  };
  const repository: AccountsRepository = {
    ...accounts,
    async setAccountPosition(input) {
      updateInput = input;
      return {
        previous: lockedPreviousAccount,
        updated: updatedAccount,
      };
    },
  };
  const auditRepository: AuditRepository = {
    async record(event) { recorded.push(event); },
    async listReport() { throw new Error("not used"); },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(
        `${baseUrl}/api/admin/accounts/access-id/position`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-SMB-Dev-Session": sessionId,
          },
          body: JSON.stringify({ positions: ["dispatcher", "business_owner"] }),
        },
      );
      const payload = await response.json();

      assert.equal(response.status, 200);
      assert.equal(
        isRecord(payload) && isRecord(payload.account)
          ? payload.account.position
          : undefined,
        "dispatcher",
      );
      for (const positions of [[], ["dispatcher", "dispatcher"], ["dispatcher", "unknown-position"], "dispatcher", ["dispatcher", 123]]) {
        const invalid = await fetch(`${baseUrl}/api/admin/accounts/access-id/position`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId },
          body: JSON.stringify({ positions }),
        });
        assert.equal(invalid.status, 400);
      }
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    repository,
    undefined,
    auditRepository,
  );

  assert.deepEqual(updateInput, {
    accessId: "access-id",
    position: "dispatcher",
    positions: ["dispatcher", "business_owner"],
  });
  assert.deepEqual(
    recorded
      .filter((event) => event.category === "administration")
      .map((event) => event.action),
    ["admin.account_position_update"],
  );
  const positionAudit = recorded.find(
    (event) => event.action === "admin.account_position_update",
  );
  assert.deepEqual(positionAudit?.details?.slice(-2), [
    { label: "Прежняя должность", value: "Диспетчер (dispatcher)" },
    {
      label: "Новая должность",
      value: "Владелец бизнеса (dispatcher, business_owner)",
    },
  ]);
});

test("admin accounts API does not change another access of the current login", async () => {
  let didUpdate = false;
  const profile = buildProductionProfile("admin");
  const repository: AccountsRepository = {
    ...accounts,
    async listAccounts() {
      return [{
        ...adminAccount,
        accessId: "current-user-secondary-access",
        userId: profile.userId,
      }];
    },
    async setAccountPosition() {
      didUpdate = true;
      return { previous: adminAccount, updated: adminAccount };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/admin/accounts/current-user-secondary-access/position`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `${productionConfig.session.cookieName}=prod-session`,
          },
          body: JSON.stringify({ position: "business_owner" }),
        },
      );

      assert.equal(response.status, 409);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    repository,
  );

  assert.equal(didUpdate, false);
});

test("admin accounts API deletes another account but not the current account", async () => {
  const deletedUserIds: string[] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async deleteAccount(userId) {
      deletedUserIds.push(userId);
      return true;
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const deletedResponse = await fetch(`${baseUrl}/api/admin/accounts/target-user`, {
      method: "DELETE",
      headers: { "X-SMB-Dev-Session": sessionId },
    });
    const selfResponse = await fetch(`${baseUrl}/api/admin/accounts/dev-user-administrator`, {
      method: "DELETE",
      headers: { "X-SMB-Dev-Session": sessionId },
    });

    assert.equal(deletedResponse.status, 200);
    assert.equal(selfResponse.status, 409);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);

  assert.deepEqual(deletedUserIds, ["target-user"]);
});

test("admin accounts API rejects individual navigation changes", async () => {
  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify({
          accessId: adminAccount.accessId,
          navigationItems: ["business.dispatcher_form"],
        }),
      });

      assert.equal(response.status, 400);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    accounts,
  );
});

test("admin accounts API requires manage_access to change login or position", async () => {
  let didLoginUpdate = false;
  let didPositionUpdate = false;
  const repository: AccountsRepository = {
    ...accounts,
    async setAccountLoginEnabled() {
      didLoginUpdate = true;
      return {
        userId: "dispatcher-user-id",
        userStatus: "suspended",
      };
    },
    async setAccountPosition() {
      didPositionUpdate = true;
      return { previous: adminAccount, updated: adminAccount };
    },
  };
  const profile = buildProductionProfile("admin");

  profile.activeAccess.capabilities = ["platform.manage_users"];

  await withApiServer(
    async (baseUrl) => {
      const loginResponse = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
        body: JSON.stringify({
          userId: "dispatcher-user-id",
          isEnabled: false,
        }),
      });
      const positionResponse = await fetch(
        `${baseUrl}/api/admin/accounts/${adminAccount.accessId}/position`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `${productionConfig.session.cookieName}=prod-session`,
          },
          body: JSON.stringify({ position: "business_owner" }),
        },
      );

      assert.equal(loginResponse.status, 403);
      assert.equal(positionResponse.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    repository,
  );

  assert.equal(didLoginUpdate, false);
  assert.equal(didPositionUpdate, false);
});

test("admin accounts API rejects disabling the current login", async () => {
  let didUpdate = false;
  const repository: AccountsRepository = {
    ...accounts,
    async setAccountLoginEnabled() {
      didUpdate = true;
      return {
        userId: "prod-user-admin",
        userStatus: "suspended",
      };
    },
  };
  const profile = buildProductionProfile("admin");

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
        body: JSON.stringify({
          userId: profile.userId,
          isEnabled: false,
        }),
      });
      const payload = await response.json();

      assert.equal(response.status, 409);
      assert.equal(
        isRecord(payload) && isRecord(payload.error)
          ? payload.error.message
          : undefined,
        "Нельзя отключить вход для текущей учётной записи.",
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    repository,
  );

  assert.equal(didUpdate, false);
});

test("admin accounts API validates login status updates", async () => {
  let didUpdate = false;
  const repository: AccountsRepository = {
    ...accounts,
    async setAccountLoginEnabled() {
      didUpdate = true;
      return {
        userId: "dispatcher-user-id",
        userStatus: "suspended",
      };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify({
          userId: "",
          isEnabled: "false",
        }),
      });
      const payload = await response.json();
      const message =
        isRecord(payload) && isRecord(payload.error)
          ? String(payload.error.message)
          : "";

      assert.equal(response.status, 400);
      assert.match(message, /userId is required/);
      assert.match(message, /isEnabled must be a boolean/);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    repository,
  );

  assert.equal(didUpdate, false);
});

test("admin accounts API reports missing and archived login identities", async () => {
  let updateCount = 0;
  const missingRepository: AccountsRepository = {
    ...accounts,
    async setAccountLoginEnabled() {
      updateCount += 1;
      return undefined;
    },
  };
  const archivedRepository: AccountsRepository = {
    ...accounts,
    async setAccountLoginEnabled() {
      updateCount += 1;
      throw new ArchivedAccountLoginStatusError();
    },
  };

  async function requestUpdate(
    baseUrl: string,
    repositorySessionId: string,
  ) {
    return fetch(`${baseUrl}/api/admin/accounts`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": repositorySessionId,
      },
      body: JSON.stringify({
        userId: "target-user-id",
        isEnabled: true,
      }),
    });
  }

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await requestUpdate(baseUrl, sessionId);

      assert.equal(response.status, 404);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    missingRepository,
  );

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await requestUpdate(baseUrl, sessionId);

      assert.equal(response.status, 409);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    archivedRepository,
  );

  assert.equal(updateCount, 2);
});

test("admin accounts API rejects client-managed provisioning fields", async () => {
  let didCreateAccount = false;
  const repository: AccountsRepository = {
    ...accounts,
    async createAccount() {
      didCreateAccount = true;
      return adminAccount;
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify({
          login: "worker-1",
          password: "supersecret1",
          displayName: "Работник Один",
          accountType: "worker",
          departmentId: "client-department",
          accessDisplayName: "Privileged access",
          accessLevelId: "removed-level",
          capabilities: ["platform.manage_users"],
          departmentDisplayName: "Клиентское подразделение",
        }),
      });
      const payload = await response.json();
      const message =
        isRecord(payload) && isRecord(payload.error)
          ? String(payload.error.message)
          : "";

      assert.equal(response.status, 400);
      assert.equal(didCreateAccount, false);
      assert.match(message, /accessDisplayName is not supported/);
      assert.match(message, /accessLevelId is not supported/);
      assert.match(message, /capabilities is not supported/);
      assert.match(message, /departmentDisplayName is not supported/);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    repository,
  );
});

test("admin accounts API reports duplicate logins as conflict", async () => {
  const repository: AccountsRepository = {
    ...accounts,
    async createAccount() {
      throw new AccountLoginAlreadyExistsError();
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify({
          login: "owner-1",
          password: "supersecret1",
          displayName: "Владелец Один",
          position: "business_owner",
        }),
      });
      const payload = await response.json();

      assert.equal(response.status, 409);
      assert.equal(
        isRecord(payload) && isRecord(payload.error)
          ? payload.error.code
          : undefined,
        "invalid_response",
      );
      assert.equal(
        isRecord(payload) && isRecord(payload.error)
          ? payload.error.message
          : undefined,
        "Учётная запись с таким логином уже существует.",
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    repository,
  );
});

test("admin accounts API rejects a short password", async () => {
  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "admin");
      const response = await fetch(`${baseUrl}/api/admin/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
        },
        body: JSON.stringify({
          login: "dispatcher-1",
          password: "short",
          displayName: "Диспетчер Один",
          position: "administrator",
          navigationItems: ["admin.accounts"],
        }),
      });
      const payload = await response.json();

      assert.equal(response.status, 400);
      assert.equal(
        isRecord(payload) && isRecord(payload.error)
          ? payload.error.code
          : undefined,
        "invalid_response",
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    accounts,
  );
});

test("production API rejects dev access sessions", async () => {
  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/dev/access-session`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ accountType: "dispatcher" }),
      });

      assert.equal(response.status, 404);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
  );
});

test("production API logs in and clears auth sessions", async () => {
  let deletedSessionId: string | undefined;
  const recorded: Parameters<AuditRepository["record"]>[0][] = [];
  const auditRepository: AuditRepository = {
    async record(event) { recorded.push(event); },
    async listReport() { throw new Error("not used"); },
  };
  const authService = buildAuthService({
    loginSessionId: "prod-session",
    profile: buildProductionProfile("dispatcher"),
    onDeleteSession(sessionId) {
      deletedSessionId = sessionId;
    },
  });

  await withApiServer(
    async (baseUrl) => {
      const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          login: "dispatcher",
          password: "secret",
        }),
      });
      const setCookie = loginResponse.headers.get("set-cookie") ?? "";
      const profileResponse = await fetch(`${baseUrl}/api/access/profile`, {
        headers: {
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
      });
      const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: {
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
      });

      assert.equal(loginResponse.status, 200);
      assert.match(setCookie, /smb_session=prod-session/);
      assert.match(setCookie, /HttpOnly/);
      assert.match(setCookie, /Secure/);
      assert.equal(profileResponse.status, 200);
      assert.equal(readProfileAccountType(await profileResponse.json()), "dispatcher");
      assert.equal(logoutResponse.status, 200);
      assert.equal(deletedSessionId, "prod-session");
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    authService,
    undefined,
    undefined,
    auditRepository,
  );

  assert.deepEqual(recorded.map((event) => event.action), [
    "auth.login",
    "auth.logout",
  ]);
  assert.equal(recorded[0]?.actor.login, "dispatcher");
  assert.doesNotMatch(JSON.stringify(recorded), /secret|prod-session/u);
});

test("production API rejects unauthenticated dispatcher submissions and admin database", async () => {
  await withApiServer(
    async (baseUrl) => {
      const submissionResponse = await fetch(
        `${baseUrl}/api/dispatcher/submissions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            formId: "visitor",
            payload: {
              fio: "Visitor Name",
            },
          }),
        },
      );
      const adminResponse = await fetch(`${baseUrl}/api/admin/database`);

      assert.equal(submissionResponse.status, 401);
      assert.equal(adminResponse.status, 401);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile: buildProductionProfile("dispatcher") }),
  );
});

test("production API lets dispatcher submit in the organization scope", async () => {
  let created:
    | {
        value: ValidatedDispatcherSubmissionDraft;
        submittedByAccountId: string;
      }
    | undefined;
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async create(value, submittedByAccountId) {
      created = {
        value,
        submittedByAccountId,
      };

      return dispatcherSubmissions.create(value, submittedByAccountId);
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
          "X-SMB-Account-Id": "client-forged-access",
        },
        body: JSON.stringify({
          formId: "visitor",
          payload: {
            fio: "Visitor Name",
          },
        }),
      });

      assert.equal(response.status, 201);
      assert.equal(created?.submittedByAccountId, "prod-access-dispatcher");
    },
    repository,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile: buildProductionProfile("dispatcher") }),
  );
});

test("production API lets owner read feed but not submit dispatcher forms", async () => {
  const listCalls: Parameters<
    DispatcherSubmissionsRepository["listLatest"]
  >[0][] = [];
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async listLatest(filters) {
      listCalls.push(filters);
      return [];
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = {
        Cookie: `${productionConfig.session.cookieName}=prod-session`,
      };
      const feedResponse = await fetch(
        `${baseUrl}/api/dispatcher/submissions?limit=25`,
        { headers },
      );
      const submitResponse = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          formId: "visitor",
          payload: {
            fio: "Visitor Name",
          },
        }),
      });

      assert.equal(feedResponse.status, 200);
      assert.deepEqual(
        listCalls.find((filters) => filters?.limit === 25),
        { limit: 25 },
      );
      assert.equal(submitResponse.status, 403);
    },
    repository,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile: buildProductionProfile("business_owner") }),
  );
});

test("production plan API saves independent category schedules with audit", async () => {
  const profile = buildProductionProfile("business_owner");
  let latest: ProductionPlanRevision | undefined;
  let insideTransaction = false;
  const recorded: Parameters<AuditRepository["record"]>[0][] = [];
  const productionPlans: ProductionPlansRepository = {
    async readLatest(month) {
      return latest?.month === month ? latest : undefined;
    },
    async readLatestForUpdate(month) {
      assert.equal(insideTransaction, true);
      return latest?.month === month ? latest : undefined;
    },
    async saveRevision(input) {
      latest = {
        ...input.plan,
        revisionId: "revision-1",
        createdByUserId: input.createdByUserId,
        createdAt: "2026-07-17T10:00:00.000Z",
      };
      return latest;
    },
  };
  const directTransaction: DatabaseTransactionRunner = {
    async run(operation) {
      insideTransaction = true;

      try {
        return await operation();
      } finally {
        insideTransaction = false;
      }
    },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    productionPlans,
    referenceDataSource: emptyReferenceDataSource,
    audit: {
      async record(event) {
        recorded.push(event);
      },
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: directTransaction,
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const forbidden = await fetch(`${baseUrl}/api/production-plans?month=2026-07`, {
      headers,
    });
    assert.equal(forbidden.status, 403);

    profile.activeAccess.position = "economist";
    profile.activeAccess.positionDisplayName = "Экономист";
    profile.activeAccess.navigationItems = ["business.production_plan"];
    profile.activeAccess.capabilities = ["business.manage_production_plan"];

    const previewResponse = await fetch(`${baseUrl}/api/production-plans/preview`, {
      method: "POST",
      headers,
      body: JSON.stringify({ month: "2026-07" }),
    });
    const preview = await previewResponse.json();
    assert.equal(previewResponse.status, 200);
    assert.equal(
      isRecord(preview) && Array.isArray(preview.weekdayDates)
        ? preview.weekdayDates.length
        : undefined,
      23,
    );
    assert.equal(
      isRecord(preview) && Array.isArray(preview.allDates)
        ? preview.allDates.length
        : undefined,
      31,
    );

    const saveResponse = await fetch(`${baseUrl}/api/production-plans`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        month: "2026-07",
        category: "forming",
        schedule: {
          monthlyPlan: 1_000.25,
          workingDates: ["2026-07-01", "2026-07-02", "2026-07-03"],
        },
      }),
    });
    const saved = await saveResponse.json();
    assert.equal(saveResponse.status, 201);
    assert.deepEqual(
      isRecord(saved) && isRecord(saved.plan) && isRecord(saved.plan.schedules)
        ? saved.plan.schedules.forming
        : undefined,
      {
        monthlyPlan: 1_000.25,
        workingDayCount: 3,
        dailyPlans: [
          { date: "2026-07-01", value: 334 },
          { date: "2026-07-02", value: 334 },
          { date: "2026-07-03", value: 332.25 },
        ],
      },
    );

    const partialDailyResponse = await fetch(
      `${baseUrl}/api/production-plans/daily?date=2026-07-01`,
      { headers },
    );
    const partialDaily = await partialDailyResponse.json();

    assert.equal(partialDailyResponse.status, 200);
    assert.deepEqual(isRecord(partialDaily) ? partialDaily.plan : undefined, {
      date: "2026-07-01",
      values: { forming: 334 },
      monthToDate: {
        forming: { monthPlan: 334, monthFactBeforeDay: 0 },
        sorting: { monthFactBeforeDay: 0 },
        unformed: { monthFactBeforeDay: 0 },
        chamotte: { monthFactBeforeDay: 0 },
      },
    });

    for (const [category, schedule] of Object.entries({
      sorting: {
        monthlyPlan: 800,
        workingDates: ["2026-07-01", "2026-07-02"],
      },
      unformed: {
        monthlyPlan: 500,
        workingDates: ["2026-07-04"],
      },
      chamotte: {
        monthlyPlan: 200,
        workingDates: ["2026-07-02", "2026-07-04"],
      },
    })) {
      const categoryResponse = await fetch(`${baseUrl}/api/production-plans`, {
        method: "POST",
        headers,
        body: JSON.stringify({ month: "2026-07", category, schedule }),
      });
      const categoryResult = await categoryResponse.json();

      assert.equal(categoryResponse.status, 201);
      assert.equal(
        isRecord(categoryResult) &&
          isRecord(categoryResult.plan) &&
          isRecord(categoryResult.plan.schedules) &&
          isRecord(categoryResult.plan.schedules.forming)
          ? categoryResult.plan.schedules.forming.monthlyPlan
          : undefined,
        1_000.25,
      );
    }

    assert.equal(latest?.createdByUserId, profile.userId);
    assert.equal(recorded.at(-1)?.action, "production_plan.save");

    for (const capability of [
      "business.submit_dispatcher_forms",
      "business.view_dispatcher_feed",
    ] as const) {
      profile.activeAccess.capabilities = [capability];
      const dailyResponse = await fetch(
        `${baseUrl}/api/production-plans/daily?date=2026-07-01`,
        { headers },
      );
      const daily = await dailyResponse.json();
      assert.equal(dailyResponse.status, 200);
      assert.deepEqual(
        isRecord(daily) ? daily.plan : undefined,
        {
          date: "2026-07-01",
          values: { forming: 334, sorting: 400 },
          monthToDate: {
            forming: { monthPlan: 334, monthFactBeforeDay: 0 },
            sorting: { monthPlan: 400, monthFactBeforeDay: 0 },
            unformed: { monthPlan: 0, monthFactBeforeDay: 0 },
            chamotte: { monthPlan: 0, monthFactBeforeDay: 0 },
          },
        },
      );
    }

    const fourthDayResponse = await fetch(
      `${baseUrl}/api/production-plans/daily?date=2026-07-04`,
      { headers },
    );
    const fourthDay = await fourthDayResponse.json();
    assert.equal(fourthDayResponse.status, 200);
    assert.deepEqual(isRecord(fourthDay) ? fourthDay.plan : undefined, {
      date: "2026-07-04",
      values: { unformed: 500, chamotte: 100 },
      monthToDate: {
        forming: { monthPlan: 1_000.25, monthFactBeforeDay: 0 },
        sorting: { monthPlan: 800, monthFactBeforeDay: 0 },
        unformed: { monthPlan: 500, monthFactBeforeDay: 0 },
        chamotte: { monthPlan: 200, monthFactBeforeDay: 0 },
      },
    });

    const missingDailyResponse = await fetch(
      `${baseUrl}/api/production-plans/daily?date=2026-07-05`,
      { headers },
    );
    const missingDaily = await missingDailyResponse.json();
    assert.equal(missingDailyResponse.status, 200);
    assert.deepEqual(isRecord(missingDaily) ? missingDaily.plan : undefined, {
      date: "2026-07-05",
      values: {},
      monthToDate: {
        forming: { monthPlan: 1_000.25, monthFactBeforeDay: 0 },
        sorting: { monthPlan: 800, monthFactBeforeDay: 0 },
        unformed: { monthPlan: 500, monthFactBeforeDay: 0 },
        chamotte: { monthPlan: 200, monthFactBeforeDay: 0 },
      },
    });

    const forbiddenSaveResponse = await fetch(`${baseUrl}/api/production-plans`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        month: "2026-07",
        schedules: {
          forming: { monthlyPlan: 1_000, workingDates: ["2026-07-01"] },
          sorting: { monthlyPlan: 800, workingDates: ["2026-07-01"] },
          unformed: { monthlyPlan: 500, workingDates: ["2026-07-01"] },
          chamotte: { monthlyPlan: 200, workingDates: ["2026-07-01"] },
        },
      }),
    });
    assert.equal(forbiddenSaveResponse.status, 403);

    profile.activeAccess.capabilities = ["business.manage_production_plan"];
    const readResponse = await fetch(`${baseUrl}/api/production-plans?month=2026-07`, {
      headers,
    });
    const read = await readResponse.json();
    assert.equal(readResponse.status, 200);
    assert.deepEqual(
      isRecord(read) && isRecord(read.plan) && isRecord(read.plan.schedules)
        && isRecord(read.plan.schedules.sorting)
        ? read.plan.schedules.sorting.dailyPlans
        : undefined,
      [
        { date: "2026-07-01", value: 400 },
        { date: "2026-07-02", value: 400 },
      ],
    );
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("dispatcher daily plan excludes the selected-day fact from the live deviation baseline", async () => {
  const profile = buildProductionProfile("dispatcher");
  const productionReports = [
    {
      id: "production-2026-07-01",
      formId: "production" as const,
      formTitle: "Выработка",
      payload: {
        reportDate: "01.07.2026",
        formingDay: "8",
        sortingDay: "5",
        unformedBrand1: "ПБ-5",
        unformedFact1: "2",
        chamotteBrand1: "Ш-1",
        chamotteFact1: "3",
      },
      summary: "Выработка за 01.07.2026",
      status: "received" as const,
      submittedByAccountId: "dispatcher-access-id",
      submittedAt: "2026-07-01T18:00:00.000Z",
      receivedAt: "2026-07-10T18:00:01.000Z",
    },
    {
      id: "production-2026-07-02",
      formId: "production" as const,
      formTitle: "Выработка",
      payload: {
        reportDate: "02.07.2026",
        formingDay: "11",
        sortingDay: "7",
        unformedBrand1: "ПБ-5",
        unformedFact1: "5",
        chamotteBrand1: "Ш-1",
        chamotteFact1: "5",
      },
      summary: "Выработка за 02.07.2026",
      status: "received" as const,
      submittedByAccountId: "dispatcher-access-id",
      submittedAt: "2026-07-02T18:00:00.000Z",
      receivedAt: "2026-07-02T18:00:01.000Z",
    },
    {
      id: "production-2026-07-03",
      formId: "production" as const,
      formTitle: "Выработка",
      payload: {
        reportDate: "03.07.2026",
        formingDay: "4",
        sortingDay: "3",
        unformedBrand1: "ПБ-5",
        unformedFact1: "1",
        chamotteBrand1: "Ш-1",
        chamotteFact1: "2",
      },
      summary: "Выработка за 03.07.2026",
      status: "received" as const,
      submittedByAccountId: "dispatcher-access-id",
      submittedAt: "2026-07-03T18:00:00.000Z",
      receivedAt: "2026-07-03T18:00:01.000Z",
    },
  ];
  let productionFilters:
    | Parameters<DispatcherSubmissionsRepository["listLatest"]>[0]
    | undefined;
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async listLatest(filters) {
      productionFilters = filters;
      return filters?.formId === "production" ? productionReports : [];
    },
  };
  const revision: ProductionPlanRevision = {
    revisionId: "revision-1",
    month: "2026-07",
    schedules: {
      forming: {
        monthlyPlan: 30,
        workingDayCount: 3,
        dailyPlans: [
          { date: "2026-07-01", value: 10 },
          { date: "2026-07-02", value: 10 },
          { date: "2026-07-03", value: 10 },
        ],
      },
      sorting: {
        monthlyPlan: 18,
        workingDayCount: 3,
        dailyPlans: [
          { date: "2026-07-01", value: 6 },
          { date: "2026-07-02", value: 6 },
          { date: "2026-07-03", value: 6 },
        ],
      },
      unformed: {
        monthlyPlan: 21,
        workingDayCount: 3,
        dailyPlans: [
          { date: "2026-07-01", value: 7 },
          { date: "2026-07-02", value: 7 },
          { date: "2026-07-03", value: 7 },
        ],
      },
      chamotte: {
        monthlyPlan: 12,
        workingDayCount: 2,
        dailyPlans: [
          { date: "2026-07-02", value: 6 },
          { date: "2026-07-03", value: 6 },
        ],
      },
    },
    createdByUserId: "economist-user-id",
    createdAt: "2026-07-01T08:00:00.000Z",
  };
  const productionPlans: ProductionPlansRepository = {
    async readLatest(month) {
      return month === revision.month ? revision : undefined;
    },
    async readLatestForUpdate() {
      throw new Error("not used");
    },
    async saveRevision() {
      throw new Error("not used");
    },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions: repository,
    authService: buildAuthService({ profile }),
    productionPlans,
    referenceDataSource: emptyReferenceDataSource,
    audit: {
      async record() {},
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;

  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/production-plans/daily?date=2026-07-03`,
      {
        headers: {
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
      },
    );
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(productionFilters, {
      formId: "production",
      reportMonth: "2026-07",
      limit: 2_000,
      offset: 0,
    });
    assert.deepEqual(isRecord(payload) ? payload.plan : undefined, {
      date: "2026-07-03",
      values: {
        forming: 10,
        sorting: 6,
        unformed: 7,
        chamotte: 6,
      },
      monthToDate: {
        forming: { monthPlan: 30, monthFactBeforeDay: 19 },
        sorting: { monthPlan: 18, monthFactBeforeDay: 12 },
        unformed: { monthPlan: 21, monthFactBeforeDay: 7 },
        chamotte: { monthPlan: 12, monthFactBeforeDay: 8 },
      },
    });
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("dispatcher feed returns the full plan of the current month before its first report", async () => {
  const profile = buildProductionProfile("business_owner");
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async listLatest(filters) {
      return filters?.formId === "production"
        ? [{
            id: "production-2026-07-31",
            formId: "production" as const,
            formTitle: "Выработка",
            payload: {
              reportDate: "31.07.2026",
              formingBrand1: "ША-8",
              formingFact1: "8",
            },
            summary: "Выработка за 31.07.2026",
            status: "received" as const,
            submittedByAccountId: "dispatcher-access-id",
            submittedAt: "2026-07-31T18:00:00.000Z",
            receivedAt: "2026-07-31T18:00:01.000Z",
          }]
        : [];
    },
  };
  const requestedMonths: string[] = [];
  const augustRevision: ProductionPlanRevision = {
    revisionId: "revision-august",
    month: "2026-08",
    schedules: {
      forming: {
        monthlyPlan: 900,
        workingDayCount: 1,
        dailyPlans: [{ date: "2026-08-03", value: 900 }],
      },
    },
    createdByUserId: "economist-user-id",
    createdAt: "2026-08-01T08:00:00.000Z",
  };
  const productionPlans: ProductionPlansRepository = {
    async readLatest(month) {
      requestedMonths.push(month);
      return month === augustRevision.month ? augustRevision : undefined;
    },
    async readLatestForUpdate() {
      throw new Error("not used");
    },
    async saveRevision() {
      throw new Error("not used");
    },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions: repository,
    authService: buildAuthService({ profile }),
    productionPlans,
    referenceDataSource: emptyReferenceDataSource,
    audit: {
      async record() {},
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
    // Вечер 31 июля по UTC — уже 1 августа по Москве: отчётов за август нет.
    now: () => new Date("2026-07-31T22:30:00.000Z"),
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;

  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/dispatcher/submissions`,
      {
        headers: {
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
      },
    );
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(requestedMonths, ["2026-07", "2026-08"]);
    assert.deepEqual(
      isRecord(payload) ? payload.productionMonthOverview : undefined,
      {
        month: "2026-08",
        totalFact: 0,
        forming: { monthFact: 0, todayFact: 0, monthlyPlan: 900 },
        sorting: { monthFact: 0, todayFact: 0, monthlyPlan: null },
        unformed: { monthFact: 0, todayFact: 0, monthlyPlan: null },
        chamotte: { monthFact: 0, todayFact: 0, monthlyPlan: null },
        granulation: { monthFact: 0, todayFact: 0 },
      },
    );
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("product brand journal is the managed source for the journal and every brand selector", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    displayName: "Иванова Анна",
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "laboratory_assistant",
      positionDisplayName: "Лаборант",
      navigationItems: ["business.laboratory_results"],
      capabilities: ["business.manage_laboratory_results"],
    },
  };
  const baseRecord = {
    name: "ША-8",
    description: "Шамотное изделие",
    productClass: "Формованный",
    applicationIndustry: "Металлургия",
    normativeDocument: "ГОСТ 390-2018",
    geometry: "230×114×65",
    al2o3: "30 %",
    fe2o3: "3 %",
    strength: "20 Н/мм²",
  };
  let requestedFilters: Parameters<ProductBrandsRepository["listRecords"]>[0];
  let createdInput: Parameters<ProductBrandsRepository["createRecord"]>[0] | undefined;
  let updatedInput: Parameters<ProductBrandsRepository["updateRecord"]>[0] | undefined;
  let deletedInput: Parameters<ProductBrandsRepository["deleteRecord"]>[0] | undefined;
  const referenceMutationLockEvents: string[] = [];
  const productBrands: ProductBrandsRepository = {
    async acquireReferenceMutationLock() {
      referenceMutationLockEvents.push("acquired");
      return async () => {
        referenceMutationLockEvents.push("released");
      };
    },
    async list() {
      return ["ША-8"];
    },
    async resolveReferences(references) {
      return { ok: true, references };
    },
    async listRecords(filters) {
      requestedFilters = filters;
      return [{
        id: "brand-1",
        ...baseRecord,
        createdAt: "2026-08-07T08:00:00.000Z",
        updatedAt: "2026-08-07T08:00:00.000Z",
      }];
    },
    async createRecord(input) {
      createdInput = input;
      return {
        id: "brand-1",
        ...baseRecord,
        createdAt: "2026-08-07T08:00:00.000Z",
        updatedAt: "2026-08-07T08:00:00.000Z",
      };
    },
    async updateRecord(input) {
      updatedInput = input;
      return {
        before: {
          id: "brand-1",
          ...baseRecord,
          createdAt: "2026-08-07T08:00:00.000Z",
          updatedAt: "2026-08-07T08:00:00.000Z",
        },
        record: {
          id: "brand-1",
          ...baseRecord,
          description: input.record.description,
          createdAt: "2026-08-07T08:00:00.000Z",
          updatedAt: "2026-08-07T09:00:00.000Z",
        },
      };
    },
    async readDeletionImpact() {
      return { usageCount: 3 };
    },
    async listMergeAliases() {
      return [];
    },
    async deleteRecord(input) {
      deletedInput = input;
      return {
        sourceId: "brand-1",
        sourceName: baseRecord.name,
        replacementId: "brand-2",
        replacementName: "ШБ-5",
        updatedRecords: 3,
      };
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    adminDatabase,
    authService: buildAuthService({ profile }),
    productionBrands: productBrands,
    productBrandJournal: productBrands,
    audit: {
      async record(event) {
        auditEvents.push(event);
      },
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const listResponse = await fetch(
      `${baseUrl}/api/laboratory/product-brands?query=%D0%A8%D0%90`,
      { headers },
    );
    const createResponse = await fetch(
      `${baseUrl}/api/laboratory/product-brands`,
      { method: "POST", headers, body: JSON.stringify(baseRecord) },
    );
    const updateResponse = await fetch(
      `${baseUrl}/api/laboratory/product-brands/brand-1`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          ...baseRecord,
          description: "Исправленное описание",
        }),
      },
    );
    const impactResponse = await fetch(
      `${baseUrl}/api/laboratory/product-brands/brand-1/deletion-impact`,
      { headers },
    );
    const deleteResponse = await fetch(
      `${baseUrl}/api/laboratory/product-brands/brand-1`,
      {
        method: "DELETE",
        headers,
        body: JSON.stringify({ replacementId: "brand-2" }),
      },
    );
    const selectorResponse = await fetch(`${baseUrl}/api/production-brands`, {
      headers,
    });
    const legacyCreateResponse = await fetch(
      `${baseUrl}/api/production-brands`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({ label: "Новая марка" }),
      },
    );

    assert.equal(listResponse.status, 200);
    assert.equal(createResponse.status, 201);
    assert.equal(updateResponse.status, 200);
    assert.equal(impactResponse.status, 200);
    assert.deepEqual(await impactResponse.json(), { impact: { usageCount: 3 } });
    assert.equal(deleteResponse.status, 200);
    assert.deepEqual(await deleteResponse.json(), {
      deletion: {
        sourceId: "brand-1",
        sourceName: "ША-8",
        replacementId: "brand-2",
        replacementName: "ШБ-5",
        updatedRecords: 3,
      },
    });
    assert.equal(selectorResponse.status, 200);
    assert.deepEqual(await selectorResponse.json(), { labels: ["ША-8"] });
    assert.equal(legacyCreateResponse.status, 405);
    assert.deepEqual(requestedFilters, { query: "ША" });
    assert.equal(createdInput?.record.normalizedName, "ша-8");
    assert.equal(createdInput?.submittedByUserId, profile.userId);
    assert.equal(updatedInput?.record.description, "Исправленное описание");
    assert.equal(updatedInput?.correctedByDisplayName, "Иванова Анна");
    assert.deepEqual(deletedInput, {
      id: "brand-1",
      replacementId: "brand-2",
      deletedByUserId: profile.userId,
      deletedByAccountId: profile.activeAccess.accountId,
      deletedByDisplayName: profile.displayName,
    });
    assert.deepEqual(referenceMutationLockEvents, ["acquired", "released"]);
    assert.deepEqual(
      auditEvents.map((event) => event.action),
      [
        "production_brand.create",
        "production_brand.correct",
        "production_brand.merge",
      ],
    );
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("the «Номенклатура» tab manages the brand journal and no other laboratory endpoint", async () => {
  const record = {
    id: "brand-1", name: "ША-8", description: "", productClass: "", applicationIndustry: "",
    normativeDocument: "", geometry: "", al2o3: "", fe2o3: "", strength: "",
    createdAt: "2026-08-07T08:00:00.000Z", updatedAt: "2026-08-07T08:00:00.000Z",
  };
  const productBrands = {
    async acquireReferenceMutationLock() { return async () => undefined; },
    async list() { return ["ША-8"]; },
    async resolveReferences(references: unknown) { return { ok: true, references }; },
    async listRecords() { return [record]; },
    async createRecord() { return record; },
    async updateRecord() { return { before: record, record }; },
    async readDeletionImpact() { return { usageCount: 0 }; },
    async listMergeAliases() { return []; },
    async deleteRecord() {
      return { sourceId: "brand-1", sourceName: "ША-8", replacementId: "brand-2", replacementName: "ШБ-5", updatedRecords: 0 };
    },
  } as unknown as ProductBrandsRepository;
  const body = JSON.stringify({
    name: "ША-8", description: "", productClass: "", applicationIndustry: "",
    normativeDocument: "", geometry: "", al2o3: "", fe2o3: "", strength: "",
  });
  const brandCalls = (baseUrl: string, headers: Record<string, string>) => [
    ["GET", "/api/laboratory/product-brands", undefined],
    ["POST", "/api/laboratory/product-brands", body],
    ["PATCH", "/api/laboratory/product-brands/brand-1", body],
    ["GET", "/api/laboratory/product-brands/brand-1/deletion-impact", undefined],
    ["DELETE", "/api/laboratory/product-brands/brand-1", JSON.stringify({ replacementId: "brand-2" })],
  ].map(async ([method, path, payload]) => (await fetch(`${baseUrl}${path}`, {
    method, headers, ...(payload === undefined ? {} : { body: payload }),
  })).status);
  const otherLaboratoryPaths = [
    "/api/laboratory/results", "/api/laboratory/verification-journal",
    "/api/laboratory/raw-material-nomenclature", "/api/laboratory/raw-material-warehouse",
  ];

  const run = async (
    capabilities: ServerUserProfile["activeAccess"]["capabilities"],
    navigationItems: ServerUserProfile["activeAccess"]["navigationItems"],
    check: (baseUrl: string, headers: Record<string, string>) => Promise<void>,
    instance?: ServerConfig["instance"],
  ) => {
    const base = buildProductionProfile("business_owner");
    const profile: ServerUserProfile = { ...base, activeAccess: { ...base.activeAccess, capabilities, navigationItems } };
    const server = createApiServer({
      config: { ...productionConfig, ...(instance === undefined ? {} : { instance }) },
      dispatcherSubmissions,
      authService: buildAuthService({ profile }),
      productionBrands: productBrands,
      productBrandJournal: productBrands,
      audit: { async record() {}, async listReport() { throw new Error("not used"); } },
      databaseTransaction: { async run(operation) { return operation(); } },
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      await check(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, {
        "Content-Type": "application/json",
        Cookie: `${productionConfig.session.cookieName}=prod-session`,
      });
    } finally {
      server.close();
      await once(server, "close");
    }
  };

  // The tab alone keeps the journal: every brand endpoint answers, every other laboratory one refuses.
  await run(["business.manage_product_brands"], ["business.nomenclature"], async (baseUrl, headers) => {
    assert.deepEqual(await Promise.all(brandCalls(baseUrl, headers)), [200, 201, 200, 200, 200]);
    for (const path of otherLaboratoryPaths) {
      assert.equal((await fetch(`${baseUrl}${path}`, { headers })).status, 403, path);
    }
  });
  // Without the capability the journal stays closed to a position that has no laboratory right either.
  await run(["business.view_notifications"], ["business.nomenclature"], async (baseUrl, headers) => {
    assert.deepEqual(await Promise.all(brandCalls(baseUrl, headers)), [403, 403, 403, 403, 403]);
  });
  // A viewer of laboratory results never had the journal, and the new tab does not change that.
  await run(["business.view_laboratory_results"], ["business.laboratory_results"], async (baseUrl, headers) => {
    assert.deepEqual(await Promise.all(brandCalls(baseUrl, headers)), [403, 403, 403, 403, 403]);
  });
  // The laboratory right keeps working as before.
  await run(["business.manage_laboratory_results"], ["business.laboratory_results"], async (baseUrl, headers) => {
    assert.deepEqual(await Promise.all(brandCalls(baseUrl, headers)), [200, 201, 200, 200, 200]);
  });

  // An instance with only «Номенклатура» reaches the brand journal and no other laboratory address.
  const nomenclatureOnly = { navigation: ["business.nomenclature", "business.settings"] } as ServerConfig["instance"];
  await run(["business.manage_product_brands"], ["business.nomenclature"], async (baseUrl, headers) => {
    assert.deepEqual(await Promise.all(brandCalls(baseUrl, headers)), [200, 201, 200, 200, 200]);
    for (const path of otherLaboratoryPaths) {
      assert.equal((await fetch(`${baseUrl}${path}`, { headers })).status, 404, path);
    }
  }, nomenclatureOnly);
  // An instance without the section has no brand journal at all.
  await run(["business.manage_product_brands"], ["business.nomenclature"], async (baseUrl, headers) => {
    assert.deepEqual(await Promise.all(brandCalls(baseUrl, headers)), [404, 404, 404, 404, 404]);
  }, { navigation: ["business.settings"] } as ServerConfig["instance"]);
});

test("production brand selector API is read-only outside the laboratory journal", async () => {
  const profile = buildProductionProfile("dispatcher");
  const productionBrands: ProductionBrandsDataSource = {
    async list() {
      return ["ША-22"];
    },
    async resolveReferences(references) {
      return { ok: true, references };
    },
  };
  await withApiServer(async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: `${productionConfig.session.cookieName}=prod-session`,
    };
    const listResponse = await fetch(`${baseUrl}/api/production-brands`, {
      headers,
    });
    assert.equal(listResponse.status, 200);
    assert.deepEqual(await listResponse.json(), { labels: ["ША-22"] });

    const createResponse = await fetch(`${baseUrl}/api/production-brands`, {
      method: "POST",
      headers,
      body: JSON.stringify({ label: "Ш-1" }),
    });
    assert.equal(createResponse.status, 405);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined,
  adminDatabase, productionConfig, buildAuthService({ profile }), undefined,
  undefined, undefined, undefined, productionBrands);
});

test("production submission accepts only brands from the shared nomenclature", async () => {
  const profile = buildProductionProfile("dispatcher");
  let createdDraft: ValidatedDispatcherSubmissionDraft | undefined;
  let insideTransaction = false;
  let referenceMutationLockHeld = false;
  const referenceMutationLockEvents: string[] = [];
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async create(value, submittedByAccountId) {
      assert.equal(referenceMutationLockHeld, true);
      createdDraft = value;
      return dispatcherSubmissions.create(value, submittedByAccountId);
    },
  };
  const productionBrands: ProductionBrandsDataSource = {
    async acquireReferenceMutationLock() {
      assert.equal(referenceMutationLockHeld, false);
      referenceMutationLockHeld = true;
      referenceMutationLockEvents.push("acquired");
      return async () => {
        assert.equal(referenceMutationLockHeld, true);
        referenceMutationLockHeld = false;
        referenceMutationLockEvents.push("released");
      };
    },
    async list() {
      return ["ФЛ-1", "ПБ-5"];
    },
    async resolveReferences(references) {
      assert.equal(insideTransaction, false);
      assert.equal(referenceMutationLockHeld, true);
      const labels = await this.list();
      const resolved = references.map((reference) => ({
        reference,
        saved: labels.find(
          (label) =>
            label.toLocaleLowerCase("ru-RU") ===
              reference.label.trim().toLocaleLowerCase("ru-RU"),
        ),
      }));
      const missing = resolved.find((item) => item.saved === undefined)?.reference;

      return missing === undefined
        ? {
            ok: true,
            references: resolved.map((item) => ({
              fieldName: item.reference.fieldName,
              label: item.saved ?? item.reference.label,
            })),
          }
        : { ok: false, missing };
    },
  };
  const transaction: DatabaseTransactionRunner = {
    async run(operation) {
      insideTransaction = true;

      try {
        return await operation();
      } finally {
        insideTransaction = false;
      }
    },
  };
  const assignments = [
    buildLaboratoryBankAssignment(1, "ША-22", 1.1),
    buildLaboratoryBankAssignment(2, "ШКИ-66", 1.2),
    buildLaboratoryBankAssignment(3, "ШГР-28", 1.3),
  ];
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() { throw new Error("not used"); },
    async listCurrent() { return assignments; },
    async listHistory() { return assignments; },
  };
  const bankVolumeReferenceDataSource: BankVolumeReferenceDataSource = {
    async read() {
      return {
        points: [
          { heightMeters: 0, volumeCubicMeters: 0 },
          { heightMeters: 3, volumeCubicMeters: 30 },
        ],
      };
    },
  };
  const rotaryKiln2FiringJournal: RotaryKiln2FiringJournalRepository = {
    async create() { throw new Error("not used"); },
    async update() { throw new Error("not used"); },
    async list() { return { records: [], averageBulkDensity: null }; },
    async findLatestCreated() { return undefined; },
    async listPersonnelOptions() {
      return { shiftSupervisors: [], burnerOperators: [] };
    },
    async listMaterialBulkDensities() {
      return assignments.map((assignment) => ({
        material: assignment.materialLabel,
        averageBulkDensityTonsPerCubicMeter:
          assignment.bulkDensityTonsPerCubicMeter,
        sampleCount: 10,
        latestRecordDate: "2026-07-17",
      }));
    },
  };
  await withApiServer(async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: `${productionConfig.session.cookieName}=prod-session`,
    };
    const accepted = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        formId: "production",
        payload: {
          reportDate: "2026-07-17",
          jarMeasurement1_1: "1",
          jarMeasurement2_1: "1.5",
          jarMeasurement3_1: "2",
          coshMaster: "Сидоров С.С.",
          formingFact1: "7",
          formingBrand1: " фл-1 ",
          formingFact2: "5",
          formingBrand2: "ПБ-5",
          unformedBrand3: "ПБ-5",
          unformedFact3: "8",
        },
      }),
    });

    assert.equal(accepted.status, 201);
    assert.equal(createdDraft?.draft.payload.formingBrand1, "ФЛ-1");
    assert.equal(createdDraft?.draft.payload.formingBrand2, "ПБ-5");
    assert.equal(createdDraft?.draft.payload.unformedBrand3, "ПБ-5");

    createdDraft = undefined;
    const rejected = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        formId: "production",
        payload: {
          reportDate: "2026-07-17",
          jarMeasurement1_1: "1",
          jarMeasurement2_1: "1.5",
          jarMeasurement3_1: "2",
          coshMaster: "Сидоров С.С.",
          chamotteBrand1: "Ш-404",
          chamotteFact1: "3",
        },
      }),
    });

    assert.equal(rejected.status, 400);
    assert.equal(createdDraft, undefined);
    assert.equal(referenceMutationLockHeld, false);
    assert.deepEqual(referenceMutationLockEvents, [
      "acquired",
      "released",
      "acquired",
      "released",
    ]);
  }, repository, emptyReferenceDataSource, undefined, undefined, adminDatabase,
  productionConfig, buildAuthService({ profile }), undefined, undefined,
  undefined, transaction, productionBrands, undefined, emptyRefractoryReports,
  undefined, undefined, laboratoryBankAssignments,
  bankVolumeReferenceDataSource, undefined, rotaryKiln2FiringJournal);
});

test("production API keeps admin database gated by admin capability", async () => {
  await withApiServer(
    async (baseUrl) => {
      const ownerResponse = await fetch(`${baseUrl}/api/admin/database`, {
        headers: {
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
      });

      assert.equal(ownerResponse.status, 403);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile: buildProductionProfile("business_owner") }),
  );

  await withApiServer(
    async (baseUrl) => {
      const adminResponse = await fetch(`${baseUrl}/api/admin/database`, {
        headers: {
          Cookie: `${productionConfig.session.cookieName}=prod-session`,
        },
      });

      assert.equal(adminResponse.status, 200);
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile: buildProductionProfile("admin") }),
  );
});

test("remote API returns dispatcher form definitions", async () => {
  await withApiServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/dispatcher/forms`);
    const payload = await response.json();
    const forms =
      isRecord(payload) && Array.isArray(payload.forms) ? payload.forms : [];
    const productionForm = forms.find(
      (form) => isRecord(form) && form.id === "production",
    );
    const productionFieldNames =
      isRecord(productionForm) && Array.isArray(productionForm.fields)
        ? productionForm.fields.flatMap((field) =>
            isRecord(field) && typeof field.name === "string"
              ? [field.name]
              : [],
          )
        : [];

    assert.equal(response.status, 200);
    assert.equal(Array.isArray(isRecord(payload) ? payload.forms : undefined), true);
    assert.equal(
      forms.some((form) => isRecord(form) && form.id === "equipment"),
      true,
    );
    assert.equal(productionForm !== undefined, true);
    assert.equal(productionFieldNames.includes("formingMonth"), false);
    assert.equal(productionFieldNames.includes("unformedDeviation1"), false);
    assert.equal(productionFieldNames.includes("jarStart1"), true);
    assert.equal(productionFieldNames.includes("jarShipmentStart1"), true);
    assert.equal(productionFieldNames.includes("jarEnd1"), true);
    assert.equal(productionFieldNames.includes("jarShipmentEnd1"), true);
    assert.equal(
      productionFieldNames.includes("granulationFraction1630Day"),
      true,
    );
    assert.equal(
      productionFieldNames.includes("granulationFraction1218Day"),
      true,
    );
  });
});

test("remote API passes equipment reportDate feed filters to repository", async () => {
  const listCalls: Parameters<
    DispatcherSubmissionsRepository["listLatest"]
  >[0][] = [];
  let summaryFilters:
    | Parameters<DispatcherSubmissionsRepository["readSummary"]>[0]
    | undefined;
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async listLatest(filters) {
      listCalls.push(filters);
      return [];
    },
    async readSummary(filters) {
      summaryFilters = filters;
      return {
        total: 0,
        byForm: [],
      };
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "business_owner");
    const response = await fetch(
      `${baseUrl}/api/dispatcher/submissions?formId=equipment&reportDate=2026-07-09&limit=500&offset=250`,
      {
        headers: {
          "X-SMB-Dev-Session": sessionId,
        },
      },
    );

    const feedFilters = listCalls.find((filters) => filters?.offset === 250);

    assert.equal(response.status, 200);
    assert.deepEqual(feedFilters, {
      formId: "equipment",
      reportDate: "2026-07-09",
      limit: 500,
      offset: 250,
    });
    assert.deepEqual(summaryFilters, feedFilters);
  }, repository);
});

test("remote API returns server-calculated production report tables", async () => {
  const productionOffsets: number[] = [];
  const firstProductionSubmission = {
    id: "production-2026-07-01",
    formId: "production" as const,
    formTitle: "Выработка",
    payload: {
      reportDate: "01.07.2026",
      formingPlan: "10",
      formingDay: "8",
    },
    summary: "Выработка за 01.07.2026",
    status: "received" as const,
    submittedByAccountId: "dispatcher-access-id",
    submittedAt: "2026-07-01T18:00:00.000Z",
    receivedAt: "2026-07-01T18:00:01.000Z",
  };
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async listLatest(filters) {
      if (filters?.formId !== "production") {
        return [];
      }

      productionOffsets.push(filters.offset ?? 0);

      if ((filters.offset ?? 0) === 0) {
        return Array.from({ length: 2_000 }, () => firstProductionSubmission);
      }

      return [
        {
          id: "production-2026-07-02",
          formId: "production",
          formTitle: "Выработка",
          payload: {
            reportDate: "02.07.2026",
            formingPlan: "10",
            formingDay: "12",
          },
          summary: "Выработка за 02.07.2026",
          status: "received",
          submittedByAccountId: "dispatcher-access-id",
          submittedAt: "2026-07-02T18:00:00.000Z",
          receivedAt: "2026-07-02T18:00:01.000Z",
        },
      ];
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "business_owner");
    const response = await fetch(
      `${baseUrl}/api/dispatcher/submissions?productionDateFrom=2026-07-02&productionDateTo=2026-07-02`,
      {
        headers: {
          "X-SMB-Dev-Session": sessionId,
        },
      },
    );
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(productionOffsets, [0, 2_000]);
    assert.equal(
      isRecord(payload) && "productionMonthOverview" in payload,
      true,
    );
    assert.deepEqual(
      isRecord(payload) && isRecord(payload.productionReportTables)
        ? payload.productionReportTables.forming
        : undefined,
      // История отдаётся от свежих строк к старым при неизменных
      // накопительных месячных значениях.
      [
        {
          reportId: "production-2026-07-02",
          reportDate: "2026-07-02",
          facts: [],
          dayPlan: 10,
          dayFact: 12,
          monthPlan: 20,
          monthFact: 20,
          deviation: 0,
          yearDeviation: 0,
          yearDeviationStartDate: "2026-07-01",
          receivedAt: "2026-07-02T18:00:01.000Z",
        },
        {
          reportId: "production-2026-07-01",
          reportDate: "2026-07-01",
          facts: [],
          dayPlan: 10,
          dayFact: 8,
          monthPlan: 10,
          monthFact: 8,
          deviation: -2,
          yearDeviation: -2,
          yearDeviationStartDate: "2026-07-01",
          receivedAt: "2026-07-01T18:00:01.000Z",
        },
      ],
    );
    assert.deepEqual(
      isRecord(payload) && isRecord(payload.productionReportTableTotals)
        ? payload.productionReportTableTotals.forming
        : undefined,
      {
        rowCount: 1,
        dayPlan: 10,
        dayFact: 12,
        monthPlan: 20,
        monthFact: 20,
        deviation: 0,
        yearDeviation: 0,
      },
    );
  }, repository);
});

test("remote API returns the current bank contents with the dispatcher feed", async () => {
  const assignments = [
    buildLaboratoryBankAssignment(1, "ШКИ", 1.16),
    buildLaboratoryBankAssignment(3, "ШГР-28", 1.09),
  ];
  const laboratoryBankAssignments: LaboratoryBankAssignmentsRepository = {
    async assign() { throw new Error("not used"); },
    async listCurrent() { return assignments; },
    async listHistory() { return assignments; },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "business_owner");
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        headers: {
          "X-SMB-Dev-Session": sessionId,
        },
      });
      const payload = await response.json();

      assert.equal(response.status, 200);
      assert.deepEqual(
        isRecord(payload) ? payload.bankContents : undefined,
        [
          { bankNumber: 1, materialLabel: "ШКИ" },
          { bankNumber: 3, materialLabel: "ШГР-28" },
        ],
      );
    },
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    laboratoryBankAssignments,
  );
});

test("remote API returns every unclosed incident with a filtered feed page", async () => {
  const openedIncident = {
    id: "incident-old-open",
    formId: "incident" as const,
    formTitle: "Открытие инцидента",
    payload: {
      incidentNumber: "INC-2026-1",
      datetime: "28.06.2026 10:00",
      location: "ЦОШ (Цех обжига шамота)",
    },
    summary: "INC-2026-1",
    status: "received" as const,
    submittedByAccountId: "dispatcher-access-id",
    submittedAt: "2026-06-28T07:00:00.000Z",
    receivedAt: "2026-06-28T07:00:00.000Z",
  };
  const closedIncident = {
    ...openedIncident,
    id: "incident-closed",
    payload: {
      incidentNumber: "INC-2026-2",
      datetime: "03.07.2026 08:30",
    },
    summary: "INC-2026-2",
    submittedAt: "2026-07-03T05:30:00.000Z",
    receivedAt: "2026-07-03T05:30:00.000Z",
  };
  const incidentClosure = {
    ...openedIncident,
    id: "incident-closure",
    formId: "incident_close" as const,
    formTitle: "Закрытие инцидента",
    payload: {
      incidentNumber: "INC-2026-2",
      closureDateTime: "04.07.2026 14:00",
    },
    summary: "INC-2026-2",
    submittedAt: "2026-07-04T11:00:00.000Z",
    receivedAt: "2026-07-04T11:00:00.000Z",
  };
  const repository: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async listLatest(filters) {
      if (filters?.formId === "incident") {
        return [closedIncident, openedIncident];
      }

      if (filters?.formId === "incident_close") {
        return [incidentClosure];
      }

      return [];
    },
  };

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "business_owner");
    const response = await fetch(
      `${baseUrl}/api/dispatcher/submissions?dateFrom=2026-07-20&dateTo=2026-07-23`,
      {
        headers: {
          "X-SMB-Dev-Session": sessionId,
        },
      },
    );
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(
      isRecord(payload) ? payload.openIncidents : undefined,
      [
        {
          incidentNumber: "INC-2026-1",
          openedAt: "28.06.2026 10:00",
          location: "ЦОШ (Цех обжига шамота)",
        },
      ],
    );
  }, repository);
});

test("remote API validates dispatcher feed offsets", async () => {
  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "business_owner");
    const request = (offset: string) =>
      fetch(`${baseUrl}/api/dispatcher/submissions?offset=${offset}`, {
        headers: {
          "X-SMB-Dev-Session": sessionId,
        },
      });

    assert.equal((await request("0")).status, 200);
    assert.equal((await request("-1")).status, 400);
    assert.equal((await request("1.5")).status, 400);
    assert.equal((await request("not-a-number")).status, 400);
  });
});

test("remote API enriches incident location and responsible options from reference data", async () => {
  const referenceDataSource: DispatcherReferenceDataSource = {
    async read() {
      return {
        incidentLocationOptions: ["Цех №1", "Участок №2"],
        incidentResponsibleOptions: ["Иван Иванов", "Пётр Петров"],
        notificationRecipients: {
          incidentAndEquipment: [],
          mechanicalDowntime: [],
          electricalDowntime: [],
          visitors: [],
        },
        maxNotificationRecipients: {
          incidentAndEquipment: [],
          mechanicalDowntime: [],
          electricalDowntime: [],
          visitors: [],
        },
        refractoryNotificationRecipients: [],
        refractoryMaxNotificationRecipients: [],
        refractoryReviewNotificationRecipients: [],
        refractoryReviewMaxNotificationRecipients: [],
      };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/dispatcher/forms`);
      const payload = await response.json();
      const incidentForm =
        isRecord(payload) && Array.isArray(payload.forms)
          ? payload.forms.find(
              (form) => isRecord(form) && form.id === "incident",
            )
          : undefined;
      const locationField =
        isRecord(incidentForm) && Array.isArray(incidentForm.fields)
          ? incidentForm.fields.find(
              (field) => isRecord(field) && field.name === "location",
            )
          : undefined;
      const responsibleField =
        isRecord(incidentForm) && Array.isArray(incidentForm.fields)
          ? incidentForm.fields.find(
              (field) => isRecord(field) && field.name === "responsible",
            )
          : undefined;

      assert.equal(response.status, 200);
      assert.equal(
        isRecord(locationField) ? locationField.type : undefined,
        "select",
      );
      assert.deepEqual(
        isRecord(locationField) ? locationField.options : undefined,
        ["Цех №1", "Участок №2"],
      );
      assert.equal(
        isRecord(responsibleField) ? responsibleField.type : undefined,
        "select",
      );
      assert.deepEqual(
        isRecord(responsibleField) ? responsibleField.options : undefined,
        ["Иван Иванов", "Пётр Петров"],
      );
    },
    dispatcherSubmissions,
    referenceDataSource,
  );
});

test("remote API creates dispatcher submissions with form payload", async () => {
  const recorded: Parameters<AuditRepository["record"]>[0][] = [];
  const auditRepository: AuditRepository = {
    async record(event) { recorded.push(event); },
    async listReport() { throw new Error("not used"); },
  };

  await withApiServer(
    async (baseUrl) => {
      const sessionId = await createDevSession(baseUrl, "dispatcher");
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SMB-Dev-Session": sessionId,
          "X-SMB-Account-Id": "dispatcher-account",
        },
        body: JSON.stringify({
          formId: "equipment",
          payload: {
            reportDate: "2026-06-18",
            equipment: "Пресс №1",
            productionTons: "42",
          },
        }),
      });
      const payload = await response.json();

      assert.equal(response.status, 201);
      assert.equal(
        isRecord(payload) && isRecord(payload.submission)
          ? payload.submission.formId
          : undefined,
        "equipment",
      );
      assert.equal(
        isRecord(payload) && isRecord(payload.submission)
          ? payload.submission.submittedByAccountId
          : undefined,
        "dispatcher-account",
      );
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    config,
    undefined,
    undefined,
    undefined,
    auditRepository,
  );

  const formEvent = recorded.find((event) => event.action === "form.submit");
  assert.equal(formEvent?.actor.accountId, "dev-access-dispatcher");
  assert.deepEqual(formEvent?.details, [
    { label: "Дата отчета", value: "18.06.2026" },
    { label: "Оборудование", value: "Пресс №1" },
    { label: "Выработка, тонн", value: "42" },
  ]);
});

test("remote API notifies recipients after successful incident submission", async () => {
  let notifiedSubmissionId: string | undefined;
  let notifiedRecipients: NotificationRecipients | undefined;
  let maxNotifiedSubmissionId: string | undefined;
  let maxNotifiedRecipients: NotificationRecipients | undefined;
  const referenceDataSource: DispatcherReferenceDataSource = {
    async read() {
      return {
        incidentLocationOptions: [],
        incidentResponsibleOptions: [],
        notificationRecipients: {
          incidentAndEquipment: ["common@example.com"],
          mechanicalDowntime: ["mechanic@example.com"],
          electricalDowntime: [],
          visitors: [],
        },
        maxNotificationRecipients: {
          incidentAndEquipment: ["1001"],
          mechanicalDowntime: ["2001"],
          electricalDowntime: [],
          visitors: [],
        },
        refractoryNotificationRecipients: [],
        refractoryMaxNotificationRecipients: [],
        refractoryReviewNotificationRecipients: [],
        refractoryReviewMaxNotificationRecipients: [],
      };
    },
  };
  const emailNotificationService: EmailNotificationService = {
    async sendDispatcherSubmissionNotification(submission, recipients) {
      notifiedSubmissionId = submission.id;
      notifiedRecipients = recipients;
    },
    async sendEquipmentReportNotification() {
      throw new Error("Unexpected equipment report notification.");
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };
  const maxNotificationService: MaxNotificationService = {
    async sendDispatcherSubmissionNotification(submission, recipients) {
      maxNotifiedSubmissionId = submission.id;
      maxNotifiedRecipients = recipients;
    },
    async sendEquipmentReportNotification() {
      throw new Error("Unexpected equipment report notification.");
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = await createDispatcherHeaders(baseUrl);
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          formId: "incident",
          payload: {
            datetime: "2026-06-18T10:30",
            location: "Цех №1",
            incidentType: "Поломка оборудования по мех. части",
            description: "Поломка",
            criticality: "Средний",
            responsible: "Диспетчер",
            immediateActions: "Остановили участок",
          },
        }),
      });

      assert.equal(response.status, 201);
      assert.equal(notifiedSubmissionId, "submission-id");
      assert.deepEqual(notifiedRecipients, {
        incidentAndEquipment: ["common@example.com"],
        mechanicalDowntime: ["mechanic@example.com"],
        electricalDowntime: [],
        visitors: [],
      });
      assert.equal(maxNotifiedSubmissionId, "submission-id");
      assert.deepEqual(maxNotifiedRecipients, {
        incidentAndEquipment: ["1001"],
        mechanicalDowntime: ["2001"],
        electricalDowntime: [],
        visitors: [],
      });
    },
    dispatcherSubmissions,
    referenceDataSource,
    emailNotificationService,
    maxNotificationService,
  );
});

test("dispatcher notifications use the per-user server settings instead of sheet recipients", async () => {
  let requestedType: string | undefined;
  let emailRecipients: NotificationRecipients | undefined;
  let maxRecipients: NotificationRecipients | undefined;
  const notificationSettings = {
    async listDeliveryRecipients(type: string) {
      requestedType = type;
      return [{
        userId: "manager-user",
        position: "business_owner",
        email: "manager@example.com",
        maxUserId: "501",
      }];
    },
  } as NotificationSettingsRepository;
  const emailNotificationService = {
    async sendDispatcherSubmissionNotification(_submission, recipients) {
      emailRecipients = recipients;
    },
    async sendEquipmentReportNotification() {},
    async sendRefractoryReportNotification() {},
  } satisfies EmailNotificationService;
  const maxNotificationService = {
    async sendDispatcherSubmissionNotification(_submission, recipients) {
      maxRecipients = recipients;
    },
    async sendEquipmentReportNotification() {},
    async sendRefractoryReportNotification() {},
  } satisfies MaxNotificationService;
  const server = createApiServer({
    config,
    dispatcherSubmissions,
    referenceDataSource: {
      async read() {
        throw new Error("Google Sheets recipients must not be read.");
      },
    },
    notificationSettings,
    emailNotificationService,
    maxNotificationService,
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: {
      async run(operation) { return operation(); },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const headers = await createDispatcherHeaders(baseUrl);
    const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        formId: "incident",
        payload: {
          datetime: "2026-06-18T10:30",
          location: "Цех №1",
          incidentType: "Поломка оборудования по мех. части",
          description: "Поломка",
          criticality: "Средний",
          responsible: "Диспетчер",
          immediateActions: "Остановили участок",
        },
      }),
    });

    assert.equal(response.status, 201);
    assert.equal(requestedType, "incidents");
    assert.deepEqual(emailRecipients, {
      incidentAndEquipment: ["manager@example.com"],
      mechanicalDowntime: [],
      electricalDowntime: [],
      visitors: ["manager@example.com"],
    });
    assert.deepEqual(maxRecipients, {
      incidentAndEquipment: ["501"],
      mechanicalDowntime: [],
      electricalDowntime: [],
      visitors: ["501"],
    });
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("remote API notifies visitor recipients after successful visitor submission", async () => {
  let notifiedSubmissionId: string | undefined;
  let notifiedRecipients: NotificationRecipients | undefined;
  let maxNotifiedSubmissionId: string | undefined;
  let maxNotifiedRecipients: NotificationRecipients | undefined;
  const referenceDataSource: DispatcherReferenceDataSource = {
    async read() {
      return {
        incidentLocationOptions: [],
        incidentResponsibleOptions: [],
        notificationRecipients: {
          incidentAndEquipment: [],
          mechanicalDowntime: [],
          electricalDowntime: [],
          visitors: ["visitors@example.com"],
        },
        maxNotificationRecipients: {
          incidentAndEquipment: [],
          mechanicalDowntime: [],
          electricalDowntime: [],
          visitors: ["4001"],
        },
        refractoryNotificationRecipients: [],
        refractoryMaxNotificationRecipients: [],
        refractoryReviewNotificationRecipients: [],
        refractoryReviewMaxNotificationRecipients: [],
      };
    },
  };
  const emailNotificationService: EmailNotificationService = {
    async sendDispatcherSubmissionNotification(submission, recipients) {
      notifiedSubmissionId = submission.id;
      notifiedRecipients = recipients;
    },
    async sendEquipmentReportNotification() {
      throw new Error("Unexpected equipment report notification.");
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };
  const maxNotificationService: MaxNotificationService = {
    async sendDispatcherSubmissionNotification(submission, recipients) {
      maxNotifiedSubmissionId = submission.id;
      maxNotifiedRecipients = recipients;
    },
    async sendEquipmentReportNotification() {
      throw new Error("Unexpected equipment report notification.");
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = await createDispatcherHeaders(baseUrl);
      const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          formId: "visitor",
          payload: {
            fio: "Иван Иванов",
            organization: "ООО Ромашка",
            whom: "Склад",
          },
        }),
      });

      assert.equal(response.status, 201);
      assert.equal(notifiedSubmissionId, "submission-id");
      assert.deepEqual(notifiedRecipients, {
        incidentAndEquipment: [],
        mechanicalDowntime: [],
        electricalDowntime: [],
        visitors: ["visitors@example.com"],
      });
      assert.equal(maxNotifiedSubmissionId, "submission-id");
      assert.deepEqual(maxNotifiedRecipients, {
        incidentAndEquipment: [],
        mechanicalDowntime: [],
        electricalDowntime: [],
        visitors: ["4001"],
      });
    },
    dispatcherSubmissions,
    referenceDataSource,
    emailNotificationService,
    maxNotificationService,
  );
});

test("remote API sends one notification for a complete batched equipment report", async () => {
  let notifiedCount = 0;
  let notifiedStatus: "created" | "updated" | undefined;
  let maxNotifiedCount = 0;
  let maxNotifiedStatus: "created" | "updated" | undefined;
  const referenceDataSource: DispatcherReferenceDataSource = {
    async read() {
      return {
        incidentLocationOptions: [],
        incidentResponsibleOptions: [],
        notificationRecipients: {
          incidentAndEquipment: ["common@example.com"],
          mechanicalDowntime: ["mechanic@example.com"],
          electricalDowntime: [],
          visitors: [],
        },
        maxNotificationRecipients: {
          incidentAndEquipment: ["1001"],
          mechanicalDowntime: ["2001"],
          electricalDowntime: [],
          visitors: [],
        },
        refractoryNotificationRecipients: [],
        refractoryMaxNotificationRecipients: [],
        refractoryReviewNotificationRecipients: [],
        refractoryReviewMaxNotificationRecipients: [],
      };
    },
  };
  const emailNotificationService: EmailNotificationService = {
    async sendDispatcherSubmissionNotification() {
      throw new Error("Unexpected single submission notification.");
    },
    async sendEquipmentReportNotification(submissions, _recipients, status) {
      notifiedCount = submissions.length;
      notifiedStatus = status;
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };
  const maxNotificationService: MaxNotificationService = {
    async sendDispatcherSubmissionNotification() {
      throw new Error("Unexpected single submission notification.");
    },
    async sendEquipmentReportNotification(submissions, _recipients, status) {
      maxNotifiedCount = submissions.length;
      maxNotifiedStatus = status;
    },
    async sendRefractoryReportNotification() {
      throw new Error("Unexpected refractory report notification.");
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const headers = await createDispatcherHeaders(baseUrl);
      const response = await fetch(
        `${baseUrl}/api/dispatcher/equipment-report`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            items: buildCompleteEquipmentReport({
              "Пресс №1": {
                productionTons: "42",
              },
              "Пресс №2": {
                productionTons: "12",
                downtimeReason: "Простой по мех, эл. части",
                downtimeHours: "8",
              },
            }),
          }),
        },
      );
      const payload = await response.json();

      assert.equal(response.status, 201);
      assert.equal(
        isRecord(payload) && Array.isArray(payload.submissions)
          ? payload.submissions.length
          : undefined,
        equipmentOptions.length,
      );
      assert.equal(
        isRecord(payload) ? payload.reportStatus : undefined,
        "created",
      );
      assert.equal(notifiedCount, equipmentOptions.length);
      assert.equal(notifiedStatus, "created");
      assert.equal(maxNotifiedCount, equipmentOptions.length);
      assert.equal(maxNotifiedStatus, "created");
    },
    dispatcherSubmissions,
    referenceDataSource,
    emailNotificationService,
    maxNotificationService,
  );
});

test("remote API rejects incomplete equipment reports", async () => {
  await withApiServer(async (baseUrl) => {
    const headers = await createDispatcherHeaders(baseUrl);
    const response = await fetch(`${baseUrl}/api/dispatcher/equipment-report`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        items: [
          {
            reportDate: "2026-06-18",
            equipment: "Пресс №1",
            productionTons: "42",
          },
        ],
      }),
    });
    const payload = await response.json();

    assert.equal(response.status, 400);
    assert.match(
      isRecord(payload) && isRecord(payload.error)
        ? String(payload.error.message)
        : "",
      /must include all equipment/,
    );
  });
});

test("remote API records a revision when a batched equipment report changes", async () => {
  let revision:
    | Parameters<
        DispatcherSubmissionsRepository["recordEquipmentReportRevision"]
      >[0]
    | undefined;
  const repository = buildRepositoryWithHistory(
    [
      {
        id: "existing-submission-id",
        formId: "equipment",
        formTitle: "Оборудование",
        payload: {
          reportDate: "18.06.2026",
          equipment: "Пресс №1",
          productionTons: "40",
        },
        summary: "Оборудование: Пресс №1",
        status: "received",
        submittedByAccountId: "dispatcher-access-id",
        submittedAt: "2026-06-18T00:00:00.000Z",
        receivedAt: "2026-06-18T00:00:01.000Z",
      },
    ],
    undefined,
    (value) => {
      revision = value;
    },
  );

  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "dispatcher");
    const response = await fetch(`${baseUrl}/api/dispatcher/equipment-report`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SMB-Dev-Session": sessionId,
        "X-SMB-Account-Id": "dispatcher-access-id",
      },
      body: JSON.stringify({
        items: buildCompleteEquipmentReport({
          "Пресс №1": {
            productionTons: "42",
          },
        }),
      }),
    });
    const payload = await response.json();

    assert.equal(response.status, 201);
    assert.equal(isRecord(payload) ? payload.reportStatus : undefined, "updated");
    assert.equal(revision?.reportDate, "18.06.2026");
    assert.equal(revision?.status, "updated");
    assert.equal(revision?.submittedByAccountId, "dispatcher-access-id");
    assert.equal(revision?.submissions.length, equipmentOptions.length);
    assert.equal(revision?.submissions[0].payload.productionTons, "42");
  }, repository);
});

test("remote API rejects visitor entry when the visitor is already inside", async () => {
  await withApiServer(async (baseUrl) => {
    const headers = await createDispatcherHeaders(baseUrl);
    const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        formId: "visitor",
        payload: {
          fio: "Visitor Name",
          organization: "External Org",
        },
      }),
    });
    const payload = await response.json();

    assert.equal(response.status, 400);
    assert.match(
      isRecord(payload) && isRecord(payload.error)
        ? String(payload.error.message)
        : "",
      /already inside/,
    );
  }, buildRepositoryWithHistory([openVisitorSubmission]));
});

test("remote API enriches visitor exit from an open visitor entry", async () => {
  let createdPayload: Record<string, string> | undefined;
  const repository = buildRepositoryWithHistory([openVisitorSubmission], (value) => {
    createdPayload = value.draft.payload;
  });

  await withApiServer(async (baseUrl) => {
    const headers = await createDispatcherHeaders(baseUrl);
    const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        formId: "visitor_exit",
        payload: {
          visitorEntryId: "visitor-entry-id",
        },
      }),
    });
    const payload = await response.json();

    assert.equal(response.status, 201);
    assert.equal(
      isRecord(payload) && isRecord(payload.submission)
        ? payload.submission.formId
        : undefined,
      "visitor_exit",
    );
    assert.equal(createdPayload?.fio, "Visitor Name");
    assert.equal(createdPayload?.organization, "External Org");
  }, repository);
});

test("remote API rejects incident close when the incident is not open", async () => {
  await withApiServer(async (baseUrl) => {
    const headers = await createDispatcherHeaders(baseUrl);
    const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        formId: "incident_close",
        payload: {
          incidentNumber: "INC-2026-404",
          rootCauses: "Root cause",
          preventiveMeasures: "Preventive measures",
          closureDateTime: "2026-06-18T12:00",
          approvedBy: "Approver",
        },
      }),
    });
    const payload = await response.json();

    assert.equal(response.status, 400);
    assert.match(
      isRecord(payload) && isRecord(payload.error)
        ? String(payload.error.message)
        : "",
      /open incident/,
    );
  }, buildRepositoryWithHistory([]));
});

test("remote API accepts incident close for an earlier-day open incident", async () => {
  let createdPayload: Record<string, string> | undefined;
  const earlierOpenIncidentSubmission = {
    ...openIncidentSubmission,
    payload: {
      ...openIncidentSubmission.payload,
      datetime: "04.07.2026 10:00",
    },
    submittedAt: "2026-07-04T05:00:00.000Z",
    receivedAt: "2026-07-04T05:00:00.000Z",
  };
  const repository = buildRepositoryWithHistory(
    [earlierOpenIncidentSubmission],
    (value) => {
      createdPayload = value.draft.payload;
    },
  );

  await withApiServer(async (baseUrl) => {
    const headers = await createDispatcherHeaders(baseUrl);
    const response = await fetch(`${baseUrl}/api/dispatcher/submissions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        formId: "incident_close",
        payload: {
          incidentNumber: "INC-2026-1",
          rootCauses: "Root cause",
          preventiveMeasures: "Preventive measures",
          closureDateTime: "2026-07-07T12:00",
          approvedBy: "Approver",
        },
      }),
    });
    const payload = await response.json();

    assert.equal(response.status, 201);
    assert.equal(
      isRecord(payload) && isRecord(payload.submission)
        ? payload.submission.formId
        : undefined,
      "incident_close",
    );
    assert.equal(createdPayload?.incidentNumber, "INC-2026-1");
    assert.equal(createdPayload?.datetime, "04.07.2026 10:00");
    assert.equal(createdPayload?.location, "Цех 1");
    assert.equal(createdPayload?.incidentType, "Травма");
    assert.equal(createdPayload?.criticality, "Высокий");
    assert.equal(createdPayload?.description, "Повреждение ограждения");
    assert.equal(createdPayload?.incidentStatus, "Закрыт");
  }, repository);
});

test("refractory user reads the same shared production brand list", async () => {
  const profile = buildProductionProfile("worker");
  profile.activeAccess.capabilities = ["business.submit_refractory_reports"];
  profile.activeAccess.navigationItems = ["business.refractory_shop"];
  const productionBrands: ProductionBrandsDataSource = {
    async list() {
      return ["ША-22", "Смесь МК", "Гранулы 0-5"];
    },
    async resolveReferences(references) {
      return { ok: true, references };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const response = await fetch(
        `${baseUrl}/api/production-brands`,
        { headers: { Cookie: "smb_session=prod-session" } },
      );

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        labels: ["ША-22", "Смесь МК", "Гранулы 0-5"],
      });
    },
    dispatcherSubmissions,
    emptyReferenceDataSource,
    undefined,
    undefined,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile }),
    undefined,
    undefined,
    undefined,
    undefined,
    productionBrands,
  );
});

test("refractory reports are submitted and reviewed independently through protected API", async () => {
  let stored: RefractoryReportRevision | undefined;
  let listedForAccountId = "";
  let emailedRefractoryReportId = "";
  let emailedRefractoryRecipients: readonly string[] = [];
  let maxedRefractoryReportId = "";
  let maxedRefractoryRecipients: readonly string[] = [];
  let emailedReviewRequestReportId = "";
  let emailedReviewRequestRecipients: readonly string[] = [];
  let maxedReviewRequestReportId = "";
  let maxedReviewRequestRecipients: readonly string[] = [];
  let refractoryEmailAttemptCount = 0;
  let refractoryMaxAttemptCount = 0;
  let refractoryReviewEmailAttemptCount = 0;
  let refractoryReviewMaxAttemptCount = 0;
  let refractoryMutationCommitted = false;
  let savedLifecycle: Parameters<
    RefractoryWagonsRepository["replaceReportLifecycle"]
  >[0] | undefined;
  const lifecycleWagonRecord: RefractoryWagonRecord = {
    id: "wagon-17",
    number: "В-17",
    loadingDate: "2026-07-19",
    productBrand: "ША",
    pressDate: null,
    pieceCount: null,
    setter: "Иванов И.И.",
    pressOperator: "Петров П.П.",
    rawControlDate: "2026-07-19",
    firingOperator: null,
    firingDates: [],
    sorter: null,
    sortingDate: null,
    postFiringCondition: null,
    serviceApprovalDate: null,
    createdAt: "2026-07-19T08:00:00.000Z",
  };
  const otherBrandWagonRecord: RefractoryWagonRecord = {
    ...lifecycleWagonRecord,
    id: "wagon-18",
    number: "В-18",
    productBrand: "ША-22",
  };
  const lifecycleWagons: RefractoryWagonsRepository = {
    ...emptyRefractoryWagonFleet,
    async create() {
      throw new Error("not used");
    },
    async list() {
      return [lifecycleWagonRecord, otherBrandWagonRecord];
    },
    async findByIds(ids) {
      return [lifecycleWagonRecord, otherBrandWagonRecord]
        .filter((wagon) => ids.includes(wagon.id))
        .map((wagon) => ({
          id: wagon.id,
          number: wagon.number,
          productBrand: wagon.productBrand,
        }));
    },
    async findBySortingDate() {
      return undefined;
    },
    async replaceReportLifecycle(input) {
      savedLifecycle = input;
    },
    async update() {
      return undefined;
    },
  };
  const repository: RefractoryReportsRepository = {
    async submit(input) {
      stored = {
        id: "refractory-1",
        ...input.report,
        revisionNumber: 1,
        status: "pending",
        submittedByUserId: input.submittedByUserId,
        submittedByAccountId: input.submittedByAccountId,
        masterDisplayName: input.masterDisplayName,
        submittedAt: "2026-07-20T20:30:00.000Z",
      };
      return stored;
    },
    async listLatestForShift() {
      return stored === undefined ? [] : [stored];
    },
    async listLatestApprovedCoshForDates() {
      return [];
    },
    async findLatestApprovedCoshBefore() {
      return undefined;
    },
    async listCoshMasterOptions() {
      return ["Мастер ЦОШ"];
    },
    async listPending() {
      return stored?.status === "pending" ? [stored] : [];
    },
    async listRecentForSubmitter(input) {
      listedForAccountId = input.submittedByAccountId;
      return stored === undefined ? [] : [stored];
    },
    async review(input) {
      assert.equal(input.reviewerAccountId, "prod-access-dispatcher");
      stored = input.decision.decision === "approve"
        ? {
            ...stored!,
            status: "approved",
            reviewerDisplayName: input.reviewerDisplayName,
            reviewedAt: "2026-07-20T20:35:00.000Z",
          }
        : {
            ...stored!,
            status: "rejected",
            reviewerDisplayName: input.reviewerDisplayName,
            reviewedAt: "2026-07-20T20:40:00.000Z",
            rejectionComment: input.decision.comment,
          };
      return stored;
    },
  };
  const refractoryReferenceDataSource: DispatcherReferenceDataSource = {
    async read() {
      return {
        incidentLocationOptions: [],
        incidentResponsibleOptions: [],
        notificationRecipients: {
          incidentAndEquipment: [],
          mechanicalDowntime: [],
          electricalDowntime: [],
          visitors: [],
        },
        maxNotificationRecipients: {
          incidentAndEquipment: [],
          mechanicalDowntime: [],
          electricalDowntime: [],
          visitors: [],
        },
        refractoryNotificationRecipients: ["oc@example.com"],
        refractoryMaxNotificationRecipients: ["5001"],
        refractoryReviewNotificationRecipients: ["dispatcher@example.com"],
        refractoryReviewMaxNotificationRecipients: ["6001"],
      };
    },
  };
  const refractoryEmailNotificationService: EmailNotificationService = {
    async sendDispatcherSubmissionNotification() {},
    async sendEquipmentReportNotification() {},
    async sendRefractoryReportNotification(report, recipients, notificationKind) {
      assert.equal(refractoryMutationCommitted, true);
      if (notificationKind === "approved") {
        refractoryEmailAttemptCount += 1;
        emailedRefractoryReportId = report.reportId;
        emailedRefractoryRecipients = recipients;
      } else {
        refractoryReviewEmailAttemptCount += 1;
        emailedReviewRequestReportId = report.reportId;
        emailedReviewRequestRecipients = recipients;
      }
      throw new Error("SMTP is temporarily unavailable");
    },
  };
  const refractoryMaxNotificationService: MaxNotificationService = {
    async sendDispatcherSubmissionNotification() {},
    async sendEquipmentReportNotification() {},
    async sendRefractoryReportNotification(report, recipients, notificationKind) {
      assert.equal(refractoryMutationCommitted, true);
      if (notificationKind === "approved") {
        refractoryMaxAttemptCount += 1;
        maxedRefractoryReportId = report.reportId;
        maxedRefractoryRecipients = recipients;
      } else {
        refractoryReviewMaxAttemptCount += 1;
        maxedReviewRequestReportId = report.reportId;
        maxedReviewRequestRecipients = recipients;
      }
      throw new Error("MAX is temporarily unavailable");
    },
  };
  const refractoryMutationTransaction: DatabaseTransactionRunner = {
    async run(operation) {
      refractoryMutationCommitted = false;
      const result = await operation();

      refractoryMutationCommitted = true;
      return result;
    },
  };
  const operatorProfile = buildProductionProfile("worker");
  operatorProfile.displayName = "Мастер ОЦ";
  operatorProfile.activeAccess.navigationItems = ["business.refractory_shop"];
  operatorProfile.activeAccess.capabilities = [
    "business.submit_refractory_reports",
  ];
  const productionBrands: ProductionBrandsDataSource = {
    async list() {
      return ["ША", "ША-22"];
    },
    async resolveReferences(references) {
      const canonical = new Map([
        ["ша", "ША"],
        ["ша-22", "ША-22"],
      ]);
      const missing = references.find((reference) =>
        !canonical.has(reference.label.trim().toLocaleLowerCase("ru-RU")));

      return missing === undefined
        ? {
            ok: true,
            references: references.map((reference) => ({
              fieldName: reference.fieldName,
              label: canonical.get(
                reference.label.trim().toLocaleLowerCase("ru-RU"),
              )!,
            })),
          }
        : { ok: false, missing };
    },
  };

  await withApiServer(
    async (baseUrl) => {
      const invalidResponse = await fetch(
        `${baseUrl}/api/refractory-reports`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: "smb_session=prod-session",
          },
          body: JSON.stringify({
            reportType: "equipment",
            reportDate: "2026-07-20",
            shiftNumber: 2,
            payload: {
              formedRows: [{
                equipment: "Пресс СМ-1085 №1",
                workedHours: 42,
              }],
              unformedRows: [],
            },
          }),
        },
      );
      const invalidPayload = await invalidResponse.json();

      assert.equal(invalidResponse.status, 400);
      assert.deepEqual(
        isRecord(invalidPayload) && isRecord(invalidPayload.error)
          ? invalidPayload.error.details
          : undefined,
        [{
          fieldPath: "formed.0.workedHours",
          message: "Строка 1, «Отработано, ч»: укажите число от 0 до 24.",
        }],
      );

      const mismatchedWagonResponse = await fetch(
        `${baseUrl}/api/refractory-reports`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: "smb_session=prod-session",
          },
          body: JSON.stringify({
            reportType: "firing",
            reportDate: "2026-07-19",
            shiftNumber: 1,
            payload: {
              rows: [{
                sortingWagons: [{ id: "wagon-17" }, { id: "wagon-18" }],
                quantityPieces: 10,
              }],
            },
          }),
        },
      );
      assert.equal(mismatchedWagonResponse.status, 400);
      assert.match(
        JSON.stringify(await mismatchedWagonResponse.json()),
        /Марка вагона В-18 отличается от марки других вагонов этой строки/u,
      );

      const response = await fetch(`${baseUrl}/api/refractory-reports`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: "smb_session=prod-session",
        },
        body: JSON.stringify({
          reportType: "firing",
          reportDate: "2026-07-20",
          shiftNumber: 2,
          payload: {
            rows: [{
              sortingWagons: [{ id: "wagon-17", number: "подмена" }],
              quantityPieces: 100,
              rejectCracksPieces: 2,
            }],
          },
        }),
      });
      const payload = await response.json();

      assert.equal(response.status, 201);
      assert.equal(stored?.masterDisplayName, "Мастер ОЦ");
      assert.deepEqual(
        (stored?.payload as RefractoryFiringPayload | undefined)
          ?.rows[0]?.sortingWagons,
        [{ id: "wagon-17", number: "В-17", productBrand: "ША" }],
      );
      assert.equal(
        (stored?.totals as { rejectTotalPieces?: number } | undefined)
          ?.rejectTotalPieces,
        2,
      );
      assert.equal(
        isRecord(payload) && isRecord(payload.report)
          ? "submittedByAccountId" in payload.report
          : true,
        false,
      );
      const ownResponse = await fetch(
        `${baseUrl}/api/refractory-reports/own`,
        { headers: { Cookie: "smb_session=prod-session" } },
      );
      const ownPayload = await ownResponse.json();

      assert.equal(ownResponse.status, 200);
      assert.equal(listedForAccountId, "prod-access-worker");
      assert.equal(
        isRecord(ownPayload) && Array.isArray(ownPayload.reports)
          ? ownPayload.reports.length
          : 0,
        1,
      );
    },
    dispatcherSubmissions,
    refractoryReferenceDataSource,
    refractoryEmailNotificationService,
    refractoryMaxNotificationService,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile: operatorProfile }),
    undefined,
    undefined,
    undefined,
    refractoryMutationTransaction,
    productionBrands,
    undefined,
    repository,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    lifecycleWagons,
  );

  assert.equal(refractoryReviewEmailAttemptCount, 1);
  assert.equal(emailedReviewRequestReportId, "refractory-1");
  assert.deepEqual(emailedReviewRequestRecipients, ["dispatcher@example.com"]);
  assert.equal(refractoryReviewMaxAttemptCount, 1);
  assert.equal(maxedReviewRequestReportId, "refractory-1");
  assert.deepEqual(maxedReviewRequestRecipients, ["6001"]);

  const dispatcherProfile = buildProductionProfile("dispatcher");
  await withApiServer(
    async (baseUrl) => {
      const headers = {
        "Content-Type": "application/json",
        Cookie: "smb_session=prod-session",
      };
      const pendingResponse = await fetch(
        `${baseUrl}/api/refractory-reports/pending`,
        { headers },
      );
      const invalidRejectResponse = await fetch(
        `${baseUrl}/api/refractory-reports/refractory-1/decision`,
        { method: "POST", headers, body: JSON.stringify({ decision: "reject" }) },
      );
      const approvalResponse = await fetch(
        `${baseUrl}/api/refractory-reports/refractory-1/decision`,
        { method: "POST", headers, body: JSON.stringify({ decision: "approve" }) },
      );

      assert.equal(pendingResponse.status, 200);
      assert.equal(invalidRejectResponse.status, 400);
      assert.equal(approvalResponse.status, 200);
      assert.equal(stored?.status, "approved");
      assert.deepEqual(savedLifecycle, {
        sourceReportId: "refractory-1",
        reportDate: "2026-07-20",
        shiftNumber: 2,
        firingWagonIds: ["wagon-17"],
        sortingWagonIds: ["wagon-17"],
        wagonProductBrands: { "wagon-17": "ША" },
        firingOperators: { "wagon-17": null },
        sorters: { "wagon-17": null },
        firingDates: { "wagon-17": null },
        sortingDates: { "wagon-17": null },
      });
      assert.equal(refractoryEmailAttemptCount, 1);
      assert.equal(emailedRefractoryReportId, "refractory-1");
      assert.deepEqual(emailedRefractoryRecipients, ["oc@example.com"]);
      assert.equal(refractoryMaxAttemptCount, 1);
      assert.equal(maxedRefractoryReportId, "refractory-1");
      assert.deepEqual(maxedRefractoryRecipients, ["5001"]);

      const {
        reviewerDisplayName: _reviewerDisplayName,
        reviewedAt: _reviewedAt,
        rejectionComment: _rejectionComment,
        ...storedReport
      } = stored!;
      stored = {
        ...storedReport,
        id: "refractory-2",
        status: "pending",
      };
      const rejectionResponse = await fetch(
        `${baseUrl}/api/refractory-reports/refractory-2/decision`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            decision: "reject",
            comment: "Уточните замеры.",
          }),
        },
      );

      assert.equal(rejectionResponse.status, 200);
      assert.equal(stored.status, "rejected");
      assert.equal(stored.rejectionComment, "Уточните замеры.");
      assert.equal(refractoryEmailAttemptCount, 1);
      assert.equal(refractoryMaxAttemptCount, 1);
    },
    dispatcherSubmissions,
    refractoryReferenceDataSource,
    refractoryEmailNotificationService,
    refractoryMaxNotificationService,
    adminDatabase,
    productionConfig,
    buildAuthService({ profile: dispatcherProfile }),
    undefined,
    undefined,
    undefined,
    refractoryMutationTransaction,
    undefined,
    undefined,
    repository,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    lifecycleWagons,
  );
});

test("board assignment API enforces creation, execution and review capabilities", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.position = "board_member";
  profile.activeAccess.positionDisplayName = "Член Совета директоров";
  profile.activeAccess.navigationItems = ["business.board_assignments"];
  profile.activeAccess.capabilities = [
    "business.view_board_assignments",
    "business.create_board_assignments",
  ];
  let current: BoardAssignment = {
    id: "assignment-1",
    meetingDate: "2026-07-10",
    protocolNumber: "369",
    decisionNumber: "2.3",
    summary: "Подготовить анализ причин невыполнения плана",
    details: "Представить Совету директоров письменный анализ.",
    coExecutors: ["Экономист"],
    responsibleUserId: "user-gd",
    responsibleDisplayName: "Гендиректор",
    dueDate: "До 24.07.2026",
    recurrence: "daily",
    activeFrom: "2026-07-10",
    activeTo: "2026-07-31",
    currentOccurrenceDate: "2026-07-10",
    status: "in_progress",
    createdByDisplayName: profile.displayName,
    createdAt: "2026-07-10T08:00:00.000Z",
    updatedAt: "2026-07-10T08:00:00.000Z",
    documents: [],
    comments: [],
  };
  let listFilters: BoardAssignmentFilters | undefined;
  let listOptions: { activeOn?: string; assignedTo?: string } | undefined;
  let completedOccurrenceDate: string | undefined;
  const candidates = [
    { userId: "user-gd", fullName: "Гендиректор", position: "Генеральный директор", canReceive: true },
    { userId: "user-no-access", fullName: "Без права", position: "Экономист", canReceive: false },
  ];
  const repository: BoardAssignmentsRepository = {
    async list(filters, options) {
      listFilters = filters;
      listOptions = options;
      return [current];
    },
    async listResponsibleCandidates() {
      return candidates;
    },
    async readResponsibleCandidate(userId) {
      return candidates.find((candidate) => candidate.userId === userId);
    },
    async readLatestResponsibleUserId() {
      return "user-gd";
    },
    async readById() {
      return current;
    },
    async readByIdForUpdate() {
      return current;
    },
    async create(input) {
      current = {
        ...current,
        ...input.assignment,
        dueDate: "Каждый день, с 10.07.2026 по 31.07.2026",
        currentOccurrenceDate: input.assignment.activeFrom,
        createdByDisplayName: input.actor.displayName,
        comments: input.assignment.comment === undefined
          ? []
          : [{
              id: "comment-create",
              authorDisplayName: input.actor.displayName,
              comment: input.assignment.comment,
              statusAfter: "in_progress",
              createdAt: "2026-07-10T08:00:00.000Z",
            }],
      };
      return current;
    },
    async update(input) {
      current = {
        ...current,
        ...input.assignment,
        currentOccurrenceDate: input.currentOccurrenceDate,
      };
      return current;
    },
    async applyAction(input) {
      completedOccurrenceDate = input.completedOccurrenceDate;
      current = {
        ...current,
        status: input.status,
        currentOccurrenceDate: input.currentOccurrenceDate,
        comments: [
          ...current.comments,
          {
            id: `comment-${current.comments.length + 1}`,
            authorDisplayName: input.actor.displayName,
            comment: input.comment,
            statusAfter: input.commentStatus,
            createdAt: "2026-07-20T10:00:00.000Z",
          },
        ],
      };
      return current;
    },
    async listCompletions() {
      return [];
    },
    async readCompletionById() {
      return undefined;
    },
    async addDocument() {
      return { kind: "not_found" };
    },
    async removeDocument() {
      return { kind: "not_found" };
    },
    async readDocument() {
      return undefined;
    },
  };
  const events: Parameters<AuditRepository["record"]>[0][] = [];
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    boardAssignments: repository,
    referenceDataSource: emptyReferenceDataSource,
    audit: {
      async record(event) {
        events.push(event);
      },
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
    now: () => new Date("2026-07-20T10:00:00.000Z"),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const pdfUrl = `${baseUrl}/api/board-assignments/export.pdf`;
    const pdfRequest = { mode: "register", source: "current", entries: [{ id: current.id, expectedUpdatedAt: current.updatedAt }] };
    assert.equal((await fetch(pdfUrl, { method: "POST", body: JSON.stringify(pdfRequest) })).status, 401);
    const savedCapabilities = profile.activeAccess.capabilities;
    profile.activeAccess.capabilities = [];
    assert.equal((await fetch(pdfUrl, { method: "POST", headers, body: JSON.stringify(pdfRequest) })).status, 403);
    profile.activeAccess.capabilities = savedCapabilities;
    assert.equal((await fetch(pdfUrl, { method: "POST", headers, body: JSON.stringify({ ...pdfRequest, entries: [] }) })).status, 400);
    assert.equal((await fetch(pdfUrl, { method: "POST", headers, body: JSON.stringify({ ...pdfRequest, entries: [{ id: current.id, expectedUpdatedAt: "stale" }] }) })).status, 409);
    for (const mode of ["register", "assignment"]) {
      const response = await fetch(pdfUrl, { method: "POST", headers, body: JSON.stringify({ ...pdfRequest, mode }) });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "application/pdf");
      assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
    }

    const listResponse = await fetch(
      `${baseUrl}/api/board-assignments?status=in_progress&meetingDateFrom=2026-07-01&query=анализ`,
      { headers },
    );
    assert.equal(listResponse.status, 200);
    // Задача 139: the creator's register carries only accounts that can execute.
    const listPayload = await listResponse.json() as { responsibleCandidates?: unknown; defaultResponsibleUserId?: string };
    assert.deepEqual(listPayload.responsibleCandidates, [
      { userId: "user-gd", fullName: "Гендиректор", position: "Генеральный директор" },
    ]);
    assert.equal(listPayload.defaultResponsibleUserId, "user-gd");
    assert.deepEqual(listFilters, {
      status: "in_progress",
      meetingDateFrom: "2026-07-01",
      query: "анализ",
    });
    const materialResponse = await fetch(
      `${baseUrl}/api/board-assignment-materials/protocol-369-2026-07-10`,
      { headers },
    );
    assert.equal(materialResponse.status, 200);
    assert.equal(materialResponse.headers.get("content-type"), "application/pdf");
    assert.ok((await materialResponse.arrayBuffer()).byteLength > 1_000_000);

    const createResponse = await fetch(`${baseUrl}/api/board-assignments`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        meetingDate: "2026-07-10",
        protocolNumber: "369",
        decisionNumber: "2.3",
        summary: "Подготовить анализ причин невыполнения плана",
        details: "Представить Совету директоров письменный анализ.",
        coExecutors: ["Экономист"],
        responsibleUserId: "user-no-access",
        recurrence: "daily",
        activeFrom: "2026-07-10",
        activeTo: "2026-07-31",
        comment: "Внесено по протоколу.",
      }),
    });
    assert.equal(createResponse.status, 400);
    assert.match(((await createResponse.json()) as { error: { message: string } }).error.message, /нет вкладки «Поручения»/u);
    const createAssignedResponse = await fetch(`${baseUrl}/api/board-assignments`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        meetingDate: "2026-07-10",
        protocolNumber: "369",
        decisionNumber: "2.3",
        summary: "Подготовить анализ причин невыполнения плана",
        details: "Представить Совету директоров письменный анализ.",
        coExecutors: ["Экономист"],
        responsibleUserId: "user-gd",
        recurrence: "daily",
        activeFrom: "2026-07-10",
        activeTo: "2026-07-31",
        comment: "Внесено по протоколу.",
      }),
    });
    assert.equal(createAssignedResponse.status, 201);
    assert.ok(events[0]?.details?.some((detail) => detail.label === "Ответственный"));

    profile.activeAccess.position = "general_director";
    profile.activeAccess.positionDisplayName = "Генеральный директор";
    profile.activeAccess.capabilities = [
      "business.view_board_assignments",
      "business.execute_board_assignments",
    ];
    const activeListResponse = await fetch(
      `${baseUrl}/api/board-assignments`,
      { headers },
    );
    assert.equal(activeListResponse.status, 200);
    const activeListPayload = await activeListResponse.json() as {
      assignments: Array<{ isOverdue: boolean }>;
    };
    assert.equal(activeListPayload.assignments[0]?.isOverdue, true);
    assert.deepEqual(listOptions, { activeOn: "2026-07-20", assignedTo: profile.userId });
    // Задача 131: execution combined with review keeps the whole register readable,
    // while «Поручения мне» still asks for assignments to execute only.
    profile.activeAccess.capabilities = [
      "business.view_board_assignments",
      "business.execute_board_assignments",
      "business.review_board_assignments",
    ];
    assert.equal((await fetch(`${baseUrl}/api/board-assignments`, { headers })).status, 200);
    assert.equal(listOptions, undefined);
    const inboxResponse = await fetch(`${baseUrl}/api/board-assignments?executionOnly=1`, { headers });
    assert.equal(inboxResponse.status, 200);
    assert.deepEqual(listOptions, { activeOn: "2026-07-20", assignedTo: profile.userId });
    assert.equal(((await inboxResponse.json()) as { responsibleCandidates?: unknown }).responsibleCandidates, undefined);
    current.currentOccurrenceDate = "2026-07-21";
    assert.equal((await fetch(`${baseUrl}/api/board-assignments/assignment-1`, { headers })).status, 200);
    current.currentOccurrenceDate = "2026-07-10";
    profile.activeAccess.capabilities = [
      "business.view_board_assignments",
      "business.execute_board_assignments",
    ];
    current.currentOccurrenceDate = "2026-07-21";
    const inactiveDetailResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-1`,
      { headers },
    );
    assert.equal(inactiveDetailResponse.status, 404);
    current.currentOccurrenceDate = "2026-07-10";
    // Another executor neither reads nor submits the GD's assignment.
    assert.equal((await fetch(`${baseUrl}/api/board-assignments/assignment-1`, { headers })).status, 404);
    const foreignSubmitResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-1/action`,
      { method: "POST", headers, body: JSON.stringify({ action: "submit_for_review", comment: "Чужое." }) },
    );
    assert.equal(foreignSubmitResponse.status, 400);
    assert.match(((await foreignSubmitResponse.json()) as { error: { message: string } }).error.message, /только ответственный/u);
    const executorUserId = profile.userId;
    profile.userId = "user-gd";
    assert.equal((await fetch(`${baseUrl}/api/board-assignments/assignment-1`, { headers })).status, 200);
    const submitResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-1/action`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "submit_for_review",
          comment: "Работа выполнена.",
        }),
      },
    );
    assert.equal(submitResponse.status, 200);
    assert.equal(current.status, "under_review");

    profile.activeAccess.position = "board_chair";
    profile.activeAccess.positionDisplayName = "Председатель Совета директоров";
    profile.activeAccess.capabilities = [
      "business.view_board_assignments",
      "business.create_board_assignments",
      "business.review_board_assignments",
    ];
    // The responsible never accepts the own assignment.
    const selfReviewResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-1/action`,
      { method: "POST", headers, body: JSON.stringify({ action: "complete", comment: "Сам себе." }) },
    );
    assert.equal(selfReviewResponse.status, 400);
    profile.userId = executorUserId;
    const completeResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-1/action`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "complete",
          comment: "Поручение принято.",
        }),
      },
    );
    assert.equal(completeResponse.status, 200);
    assert.equal(current.status, "in_progress");
    assert.equal(current.currentOccurrenceDate, "2026-07-21");
    assert.equal(completedOccurrenceDate, "2026-07-10");
    assert.equal(current.comments.at(-1)?.statusAfter, "completed");
    assert.deepEqual(
      events.map((event) => event.action),
      [
        "board_assignment.create",
        "board_assignment.submit_for_review",
        "board_assignment.complete",
      ],
    );
    assert.deepEqual(events.at(-1)?.details, [
      { label: "Результат", value: "Завершено" },
      { label: "Следующая дата исполнения", value: "2026-07-21" },
      { label: "Протокол", value: "369" },
      { label: "Пункт решения", value: "2.3" },
    ]);

    profile.activeAccess.position = "administrator";
    profile.activeAccess.positionDisplayName = "Администратор";
    profile.activeAccess.capabilities = [
      "business.view_board_assignments",
    ];
    const forbiddenAdminCreateResponse = await fetch(
      `${baseUrl}/api/board-assignments`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          meetingDate: "2026-07-10",
          protocolNumber: "369",
          decisionNumber: "9.1",
          summary: "Недоступное администратору поручение",
          details: "Администратор не должен создавать поручения.",
          coExecutors: [],
          recurrence: "once",
          activeFrom: "2026-07-10",
          activeTo: "2026-07-31",
        }),
      },
    );
    const forbiddenAdminActionResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-1/action`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "return_for_revision",
          comment: "Администратор не должен менять статус.",
        }),
      },
    );

    assert.equal(forbiddenAdminCreateResponse.status, 403);
    assert.equal(forbiddenAdminActionResponse.status, 403);
    assert.equal(events.length, 3);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("board assignment API lets creators upload and remove up to five protected PDFs", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.position = "board_member";
  profile.activeAccess.positionDisplayName = "Член Совета директоров";
  profile.activeAccess.navigationItems = ["business.board_assignments"];
  profile.activeAccess.capabilities = [
    "business.view_board_assignments",
    "business.create_board_assignments",
  ];
  const initialDocuments = Array.from({ length: 4 }, (_, index) => ({
    id: `document-${index + 1}`,
    fileName: `Приложение ${index + 1}.pdf`,
    sizeBytes: 100,
    uploadedAt: "2026-07-10T08:00:00.000Z",
  }));
  const storedPdf = Buffer.from("%PDF-1.7\nprotected");
  let documents = [...initialDocuments];
  let uploadedFileName = "";
  let uploadedPdf: Uint8Array = new Uint8Array();
  const assignment: BoardAssignment = {
    id: "assignment-documents",
    meetingDate: "2026-07-10",
    protocolNumber: "369",
    decisionNumber: "2.3",
    summary: "Поручение с приложениями",
    details: "К поручению можно приложить до пяти PDF.",
    coExecutors: [],
    responsibleUserId: null,
    responsibleDisplayName: "",
    dueDate: "Один раз, 10.07.2026",
    recurrence: "once",
    activeFrom: "2026-07-10",
    activeTo: "2026-07-10",
    currentOccurrenceDate: "2026-07-10",
    status: "in_progress",
    createdByDisplayName: profile.displayName,
    createdAt: "2026-07-10T08:00:00.000Z",
    updatedAt: "2026-07-10T08:00:00.000Z",
    documents,
    comments: [],
  };
  const repository: BoardAssignmentsRepository = {
    async list() { return [assignment]; },
    async listResponsibleCandidates() { return []; },
    async readResponsibleCandidate() { return undefined; },
    async readLatestResponsibleUserId() { return undefined; },
    async readById() {
      assignment.documents = documents;
      return assignment;
    },
    async readByIdForUpdate() {
      assignment.documents = documents;
      return assignment;
    },
    async create() { return assignment; },
    async update() { return assignment; },
    async applyAction() { return assignment; },
    async listCompletions() { return []; },
    async readCompletionById() { return undefined; },
    async addDocument(input) {
      if (assignment.status === "completed") {
        return { kind: "immutable" };
      }
      if (documents.length >= 5) {
        return { kind: "limit_reached" };
      }
      uploadedFileName = input.fileName;
      uploadedPdf = input.pdf;
      const document = {
        id: "document-5",
        fileName: input.fileName,
        sizeBytes: input.pdf.length,
        uploadedAt: "2026-07-28T14:00:00.000Z",
      };
      documents = [...documents, document];
      return { kind: "saved", document };
    },
    async removeDocument(input) {
      const document = documents.find(({ id }) => id === input.documentId);
      if (document === undefined) {
        return { kind: "not_found" };
      }
      documents = documents.filter(({ id }) => id !== input.documentId);
      return { kind: "removed", document };
    },
    async readDocument(id) {
      const document = [...documents, {
        id: "document-5",
        fileName: uploadedFileName,
        sizeBytes: uploadedPdf.length,
        uploadedAt: "2026-07-28T14:00:00.000Z",
      }].find((item) => item.id === id);
      return document === undefined
        ? undefined
        : { ...document, pdf: storedPdf };
    },
  };
  const events: Parameters<AuditRepository["record"]>[0][] = [];
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    boardAssignments: repository,
    referenceDataSource: emptyReferenceDataSource,
    audit: {
      async record(event) { events.push(event); },
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: {
      async run(operation) { return operation(); },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const cookie = `${productionConfig.session.cookieName}=prod-session`;
  const uploadUrl =
    `${baseUrl}/api/board-assignments/${assignment.id}/documents?` +
    new URLSearchParams({ fileName: "Финансовое приложение.pdf" });

  try {
    const uploadResponse = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/pdf",
        Cookie: cookie,
      },
      body: storedPdf,
    });
    const uploadPayload = await uploadResponse.json();
    const uploadedDocument = isRecord(uploadPayload) &&
        isRecord(uploadPayload.document)
      ? uploadPayload.document
      : undefined;

    assert.equal(uploadResponse.status, 201);
    assert.equal(uploadedDocument?.fileName, "Финансовое приложение.pdf");
    assert.equal(uploadedFileName, "Финансовое приложение.pdf");
    assert.deepEqual(uploadedPdf, storedPdf);

    const limitResponse = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/pdf",
        Cookie: cookie,
      },
      body: storedPdf,
    });
    assert.equal(limitResponse.status, 409);
    assert.match(JSON.stringify(await limitResponse.json()), /пяти/u);

    const materialResponse = await fetch(
      `${baseUrl}/api/board-assignment-materials/document-5`,
      { headers: { Cookie: cookie } },
    );
    assert.equal(materialResponse.status, 200);
    assert.equal(materialResponse.headers.get("content-type"), "application/pdf");
    assert.deepEqual(Buffer.from(await materialResponse.arrayBuffer()), storedPdf);

    const deleteResponse = await fetch(
      `${baseUrl}/api/board-assignments/${assignment.id}/documents/document-5`,
      {
        method: "DELETE",
        headers: { Cookie: cookie },
      },
    );
    assert.equal(deleteResponse.status, 200);
    assert.equal(documents.length, 4);
    assert.deepEqual(
      events.map(({ action }) => action),
      ["board_assignment.document_upload", "board_assignment.document_delete"],
    );

    const invalidResponse = await fetch(
      `${baseUrl}/api/board-assignments/${assignment.id}/documents?` +
        new URLSearchParams({ fileName: "Не PDF.pdf" }),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/pdf",
          Cookie: cookie,
        },
        body: Buffer.from("not a pdf"),
      },
    );
    assert.equal(invalidResponse.status, 400);

    profile.activeAccess.capabilities = ["business.view_board_assignments"];
    const forbiddenResponse = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/pdf",
        Cookie: cookie,
      },
      body: storedPdf,
    });
    assert.equal(forbiddenResponse.status, 403);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("board assignment API lets any creator edit a live assignment but keeps a completed one immutable", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.position = "board_member";
  profile.activeAccess.positionDisplayName = "Член Совета директоров";
  profile.activeAccess.navigationItems = ["business.board_assignments"];
  profile.activeAccess.capabilities = [
    "business.view_board_assignments",
    "business.create_board_assignments",
  ];
  let current: BoardAssignment = {
    id: "assignment-edit",
    meetingDate: "2026-07-10",
    protocolNumber: "369",
    decisionNumber: "2.3",
    summary: "Первоначальное содержание",
    details: "Первоначальное полное содержание.",
    coExecutors: ["Экономист"],
    responsibleUserId: null,
    responsibleDisplayName: "",
    dueDate: "Каждый месяц, с 10.07.2026 по 31.12.2026",
    recurrence: "monthly",
    activeFrom: "2026-07-10",
    activeTo: "2026-12-31",
    currentOccurrenceDate: "2026-08-10",
    status: "under_review",
    createdByDisplayName: "Белов Ю.И.",
    createdAt: "2026-07-10T08:00:00.000Z",
    updatedAt: "2026-07-20T08:00:00.000Z",
    documents: [],
    comments: [],
  };
  let updateInput: Record<string, unknown> | undefined;
  const lockOrder: string[] = [];
  const candidate = { userId: "user-gd", fullName: "Гендиректор", position: "Генеральный директор", canReceive: true };
  const repository = {
    async list() {
      return [current];
    },
    async readById() {
      return current;
    },
    async readByIdForUpdate() {
      lockOrder.push("assignment");
      return current;
    },
    async readResponsibleCandidate(userId: string, lock: boolean) {
      if (lock) lockOrder.push("account");
      return userId === candidate.userId ? candidate : undefined;
    },
    async create() {
      return current;
    },
    async applyAction() {
      return current;
    },
    async update(input: Record<string, unknown>) {
      updateInput = input;
      const assignment = input.assignment as Record<string, unknown>;
      current = {
        ...current,
        ...assignment,
        responsibleDisplayName: "Гендиректор",
        dueDate: "Каждую неделю, с 15.07.2026 по 31.12.2026",
        updatedAt: "2026-07-28T10:00:00.000Z",
      };
      return current;
    },
  } as unknown as BoardAssignmentsRepository;
  const events: Parameters<AuditRepository["record"]>[0][] = [];
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    boardAssignments: repository,
    referenceDataSource: emptyReferenceDataSource,
    audit: {
      async record(event) {
        events.push(event);
      },
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
    now: () => new Date("2026-07-28T10:00:00.000Z"),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };
  const updateBody = {
    meetingDate: "2026-07-12",
    protocolNumber: "370",
    decisionNumber: "3.1",
    summary: "Уточнённое содержание",
    details: "Уточнённое полное содержание.",
    coExecutors: ["Экономист", "Главный инженер"],
    responsibleUserId: "user-gd",
    recurrence: "weekly",
    activeFrom: "2026-07-15",
    activeTo: "2026-12-31",
    comment: "Исправлены сроки и содержание.",
    expectedUpdatedAt: "2026-07-20T08:00:00.000Z",
  };
  const { expectedUpdatedAt, ...assignmentUpdateBody } = updateBody;

  try {
    const updateResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-edit`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify(updateBody),
      },
    );

    assert.equal(updateResponse.status, 200);
    assert.deepEqual(
      updateInput === undefined
        ? undefined
        : {
            assignmentId: updateInput.assignmentId,
            expectedUpdatedAt: updateInput.expectedUpdatedAt,
            assignment: updateInput.assignment,
            actor: updateInput.actor,
          },
      {
        assignmentId: "assignment-edit",
        expectedUpdatedAt,
        assignment: assignmentUpdateBody,
        actor: {
          userId: profile.userId,
          accountId: profile.activeAccess.accountId,
          displayName: profile.displayName,
        },
      },
    );
    assert.equal(events.at(-1)?.action, "board_assignment.update");
    // Задача 139: the first assignment is checked after the assignment row is locked.
    assert.deepEqual(lockOrder, ["assignment", "account"]);
    assert.ok(events.at(-1)?.details?.some((detail) =>
      detail.label === "Ответственный" && detail.value === "Не назначен → Гендиректор"));

    // A kept responsible who has lost execution does not block other edits.
    candidate.canReceive = false;
    lockOrder.length = 0;
    const keptResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-edit`,
      { method: "PATCH", headers, body: JSON.stringify({ ...updateBody, expectedUpdatedAt: current.updatedAt }) },
    );
    assert.equal(keptResponse.status, 200);
    assert.deepEqual(lockOrder, ["assignment"]);
    current.responsibleUserId = null;
    const lostResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-edit`,
      { method: "PATCH", headers, body: JSON.stringify({ ...updateBody, expectedUpdatedAt: current.updatedAt }) },
    );
    assert.equal(lostResponse.status, 400);

    current.status = "completed";
    updateInput = undefined;
    const completedResponse = await fetch(
      `${baseUrl}/api/board-assignments/assignment-edit`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify(updateBody),
      },
    );

    assert.equal(completedResponse.status, 409);
    assert.equal(updateInput, undefined);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("board assignment completion history returns immutable accepted snapshots", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.navigationItems = ["business.board_assignments"];
  profile.activeAccess.capabilities = ["business.view_board_assignments"];
  const assignment: BoardAssignment = {
    id: "assignment-history",
    meetingDate: "2026-07-10",
    protocolNumber: "369",
    decisionNumber: "2.4",
    summary: "Состояние поручения на момент приёмки",
    details: "Это содержание не меняется после завершения периода.",
    coExecutors: ["Экономист"],
    responsibleUserId: "user-gd",
    responsibleDisplayName: "Гендиректор",
    dueDate: "Каждый месяц, с 10.07.2026 по 31.12.2026",
    recurrence: "monthly",
    activeFrom: "2026-07-10",
    activeTo: "2026-12-31",
    currentOccurrenceDate: "2026-07-10",
    status: "completed",
    createdByDisplayName: "Белов Ю.И.",
    createdAt: "2026-07-10T08:00:00.000Z",
    updatedAt: "2026-07-28T12:00:00.000Z",
    documents: [],
    comments: [{
      id: "completion-comment",
      authorDisplayName: "Лариков А.Т.",
      comment: "Исполнение принято.",
      statusAfter: "completed",
      createdAt: "2026-07-28T12:00:00.000Z",
    }],
  };
  const completion: BoardAssignmentCompletion = {
    id: "completion-1",
    assignmentId: assignment.id,
    occurrenceDate: "2026-07-10",
    completedByDisplayName: "Лариков А.Т.",
    completedAt: "2026-07-28T12:00:00.000Z",
    assignment,
  };
  const completionSummary: BoardAssignmentCompletionSummary = {
    ...completion,
    assignment: {
      id: assignment.id,
      meetingDate: assignment.meetingDate,
      protocolNumber: assignment.protocolNumber,
      decisionNumber: assignment.decisionNumber,
      summary: assignment.summary,
      coExecutors: assignment.coExecutors,
      responsibleUserId: assignment.responsibleUserId,
      responsibleDisplayName: assignment.responsibleDisplayName,
      dueDate: assignment.dueDate,
      recurrence: assignment.recurrence,
      activeFrom: assignment.activeFrom,
      activeTo: assignment.activeTo,
      currentOccurrenceDate: assignment.currentOccurrenceDate,
      status: assignment.status,
      createdByDisplayName: assignment.createdByDisplayName,
      createdAt: assignment.createdAt,
      updatedAt: assignment.updatedAt,
    },
  };
  let historyFilters: Omit<BoardAssignmentFilters, "status"> | undefined;
  const repository = {
    async list() {
      return [];
    },
    async readById() {
      return undefined;
    },
    async readByIdForUpdate() {
      return undefined;
    },
    async create() {
      throw new Error("not used");
    },
    async update() {
      throw new Error("not used");
    },
    async applyAction() {
      throw new Error("not used");
    },
    async listCompletions(filters: Omit<BoardAssignmentFilters, "status">) {
      historyFilters = filters;
      return [completionSummary];
    },
    async readCompletionById(id: string) {
      return id === completion.id ? completion : undefined;
    },
  } as unknown as BoardAssignmentsRepository;
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    boardAssignments: repository,
    referenceDataSource: emptyReferenceDataSource,
    audit: {
      async record() {},
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const headers = {
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const listResponse = await fetch(
      `${baseUrl}/api/board-assignment-completions?meetingDateFrom=2026-07-01&query=состояние`,
      { headers },
    );
    assert.equal(listResponse.status, 200);
    assert.deepEqual(historyFilters, {
      meetingDateFrom: "2026-07-01",
      query: "состояние",
    });
    const listPayload = await listResponse.json() as {
      completions: BoardAssignmentCompletionSummary[];
    };
    assert.equal(listPayload.completions[0]?.id, "completion-1");

    const detailResponse = await fetch(
      `${baseUrl}/api/board-assignment-completions/completion-1`,
      { headers },
    );
    assert.equal(detailResponse.status, 200);
    const detailPayload = await detailResponse.json() as {
      completion: BoardAssignmentCompletion;
    };
    assert.equal(detailPayload.completion.assignment.status, "completed");
    assert.equal(
      detailPayload.completion.assignment.comments.at(-1)?.comment,
      "Исполнение принято.",
    );
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("notification settings API returns login reminders and persists server-owned notification choices", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.userId = "director-user";
  profile.activeAccess.position = "general_director";
  profile.activeAccess.positionDisplayName = "Генеральный директор";
  profile.activeAccess.navigationItems = [
    "business.board_assignments",
    "business.settings",
  ];
  profile.activeAccess.capabilities = [
    "business.view_board_assignments",
    "business.manage_notification_settings",
  ];
  const setting = {
    type: "board_assignments" as const,
    label: "Поручения Совета директоров",
    adminEnabled: true,
    emailEnabled: true,
    maxEnabled: true,
  };
  const userSettings = {
    userId: profile.userId,
    displayName: profile.displayName,
    position: "general_director" as const,
    positionDisplayName: "Генеральный директор",
    isProtected: false,
    email: "director@example.com",
    maxUserId: "101",
    settings: [setting],
  };
  const ownUpdates: unknown[] = [];
  const adminUpdates: unknown[] = [];
  const positionSettings = {
    position: "general_director" as const,
    positionDisplayName: "Генеральный директор",
    permissions: [{
      type: setting.type,
      label: setting.label,
      adminEnabled: setting.adminEnabled,
    }],
    accounts: [{
      userId: profile.userId,
      displayName: profile.displayName,
      login: "director",
      email: "director@example.com",
      maxUserId: "101",
      channels: [{
        type: setting.type,
        emailEnabled: setting.emailEnabled,
        maxEnabled: setting.maxEnabled,
      }],
    }],
  };
  let hasClaimedLoginDelivery = false;
  const notificationSettings: NotificationSettingsRepository = {
    async listPositions() {
      return [positionSettings];
    },
    async readUserSettings() {
      return userSettings;
    },
    async setPositionPermission(input) {
      adminUpdates.push(input);
      return positionSettings;
    },
    async setUserChannels(input) {
      ownUpdates.push(input);
    },
    async updateContacts() {
      return true;
    },
    async updateEmail() {
      return { previousEmail: "director@example.com" };
    },
    async listDeliveryRecipients() {
      return [{
        userId: profile.userId,
        position: "general_director",
        email: "director@example.com",
        maxUserId: "101",
      }];
    },
    async claimLoginDelivery() {
      if (hasClaimedLoginDelivery) return false;
      hasClaimedLoginDelivery = true;
      return true;
    },
  };
  const boardAssignments = {
    async list() {
      return [
        {
          id: "assignment-1",
          meetingDate: "2026-07-10",
          protocolNumber: "369",
          decisionNumber: "2.3",
          summary: "Подготовить анализ",
          coExecutors: [],
          dueDate: "07.08.2026",
          recurrence: "once",
          activeFrom: "2026-07-10",
          activeTo: "2026-08-31",
          currentOccurrenceDate: "2026-08-07",
          status: "in_progress",
          createdByDisplayName: "Лариков А.Т.",
          createdAt: "2026-07-10T08:00:00.000Z",
          updatedAt: "2026-07-10T08:00:00.000Z",
        },
        {
          id: "assignment-2",
          meetingDate: "2026-07-15",
          protocolNumber: "370",
          decisionNumber: "1.1",
          summary: "Согласовать бюджет",
          coExecutors: [],
          dueDate: "06.08.2026",
          recurrence: "once",
          activeFrom: "2026-07-15",
          activeTo: "2026-08-31",
          currentOccurrenceDate: "2026-08-06",
          status: "in_progress",
          createdByDisplayName: "Лариков А.Т.",
          createdAt: "2026-07-15T08:00:00.000Z",
          updatedAt: "2026-07-15T08:00:00.000Z",
        },
      ];
    },
  } as unknown as BoardAssignmentsRepository;
  const sentEmail: string[] = [];
  const sentMax: string[] = [];
  const sentMaxMessages: string[] = [];
  const auditActions: string[] = [];
  const auditDetailValues: string[] = [];
  const emailNotificationService = {
    async sendTextNotification(recipients: readonly string[]) {
      sentEmail.push(...recipients);
    },
    async sendDispatcherSubmissionNotification() {},
    async sendEquipmentReportNotification() {},
    async sendRefractoryReportNotification() {},
  } satisfies EmailNotificationService;
  const maxNotificationService = {
    async sendTextNotification(recipients: readonly string[], text: string) {
      sentMax.push(...recipients);
      sentMaxMessages.push(text);
    },
    async sendDispatcherSubmissionNotification() {},
    async sendEquipmentReportNotification() {},
    async sendRefractoryReportNotification() {},
  } satisfies MaxNotificationService;
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    notificationSettings,
    boardAssignments,
    emailNotificationService,
    maxNotificationService,
    audit: {
      async record(event) {
        auditActions.push(event.action);
        auditDetailValues.push(
          ...(event.details ?? []).map(({ value }) => value),
        );
      },
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
    now: () => new Date("2026-08-08T08:00:00.000Z"),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const loginResponse = await fetch(`${baseUrl}/api/login-notifications`, {
      method: "POST",
      headers,
      body: "{}",
    });
    const loginPayload = await loginResponse.json() as {
      notifications: Array<{
        title: string;
        message: string;
        tone: string;
      }>;
    };
    assert.equal(loginResponse.status, 200);
    assert.deepEqual(loginPayload.notifications.map(({ title }) => title), [
      "Совет директоров",
      "Просрочено поручение",
    ]);
    assert.deepEqual(loginPayload.notifications.map(({ tone }) => tone), [
      "suggestion",
      "warning",
    ]);
    assert.equal(
      loginPayload.notifications[1]?.message,
      "Просрочено поручений: 2",
    );
    assert.deepEqual(sentEmail, []);
    assert.deepEqual(sentMax, ["101"]);
    assert.deepEqual(sentMaxMessages, ["Просрочено поручений: 2"]);

    const assignmentsResponse = await fetch(
      `${baseUrl}/api/board-assignments`,
      { headers },
    );
    const assignmentsPayload = await assignmentsResponse.json() as {
      boardMeetingReminder?: string;
    };
    assert.equal(assignmentsResponse.status, 200);
    assert.equal(
      assignmentsPayload.boardMeetingReminder,
      "Необходимо подготовиться к Совету директоров на 15 число",
    );

    const repeatedLoginResponse = await fetch(
      `${baseUrl}/api/login-notifications`,
      { method: "POST", headers, body: "{}" },
    );
    assert.equal(repeatedLoginResponse.status, 200);
    assert.deepEqual(sentMax, ["101"]);

    const getResponse = await fetch(`${baseUrl}/api/notification-settings`, {
      headers,
    });
    assert.equal(getResponse.status, 200);

    const patchResponse = await fetch(
      `${baseUrl}/api/notification-settings/board_assignments`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ emailEnabled: false, maxEnabled: true }),
      },
    );
    assert.equal(patchResponse.status, 200);
    assert.deepEqual(ownUpdates, [{
      userId: profile.userId,
      type: "board_assignments",
      emailEnabled: false,
      maxEnabled: true,
    }]);
    assert.ok(auditActions.includes("account.notification_settings_update"));

    profile.activeAccess.navigationItems = ["admin.accounts"];
    profile.activeAccess.capabilities = ["platform.manage_users"];
    const adminListResponse = await fetch(
      `${baseUrl}/api/admin/notification-settings`,
      { headers },
    );
    assert.equal(adminListResponse.status, 200);
    const adminListPayload = await adminListResponse.json() as {
      positions: Array<{ position: string }>;
    };
    assert.deepEqual(
      adminListPayload.positions.map(({ position }) => position),
      ["general_director"],
    );
    const adminPatchResponse = await fetch(
      `${baseUrl}/api/admin/notification-settings/positions/general_director/board_assignments`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ adminEnabled: true }),
      },
    );
    assert.equal(adminPatchResponse.status, 200);
    assert.deepEqual(adminUpdates, [{
      position: "general_director",
      type: "board_assignments",
      adminEnabled: true,
    }]);
    const legacyUserPatchResponse = await fetch(
      `${baseUrl}/api/admin/notification-settings/${profile.userId}/board_assignments`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ adminEnabled: true }),
      },
    );
    assert.equal(legacyUserPatchResponse.status, 404);
    assert.equal(adminUpdates.length, 1);

    const adminChannelsResponse = await fetch(
      `${baseUrl}/api/admin/notification-settings/accounts/${profile.userId}/channels/board_assignments`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ emailEnabled: true, maxEnabled: false }),
      },
    );
    assert.equal(adminChannelsResponse.status, 200);
    assert.deepEqual(ownUpdates.at(-1), {
      userId: profile.userId,
      type: "board_assignments",
      emailEnabled: true,
      maxEnabled: false,
    });
    assert.ok(
      auditActions.includes("admin.account_notification_channels_update"),
    );
    assert.ok(auditDetailValues.includes("Поручения Совета директоров"));
    assert.ok(auditDetailValues.includes("Генеральный директор"));
    assert.ok(auditDetailValues.includes("Включён"));
    assert.equal(auditDetailValues.includes("board_assignments"), false);
    assert.equal(auditDetailValues.includes(profile.userId), false);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("settings tab changes the account's own notification email", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.userId = "dispatcher-user";
  profile.activeAccess.position = "dispatcher";
  profile.activeAccess.positionDisplayName = "Диспетчер";
  profile.activeAccess.navigationItems = [
    "business.dispatcher_form",
    "business.settings",
  ];
  profile.activeAccess.capabilities = [
    "business.manage_notification_settings",
  ];
  const profileWithoutSettings = buildProductionProfile("business_owner");
  profileWithoutSettings.userId = "operator-user";
  profileWithoutSettings.activeAccess.navigationItems = [
    "business.dispatcher_form",
  ];
  profileWithoutSettings.activeAccess.capabilities = [];
  let storedEmail: string | undefined;
  const emailUpdates: unknown[] = [];
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const notificationSettings: NotificationSettingsRepository = {
    async listPositions() {
      throw new Error("not used");
    },
    async readUserSettings() {
      throw new Error("not used");
    },
    async setPositionPermission() {
      throw new Error("not used");
    },
    async setUserChannels() {
      throw new Error("not used");
    },
    async updateContacts() {
      throw new Error("not used");
    },
    async updateEmail(input) {
      emailUpdates.push(input);
      const previousEmail = storedEmail;
      storedEmail = input.email;
      return previousEmail === undefined ? {} : { previousEmail };
    },
    async listDeliveryRecipients() {
      return [];
    },
    async claimLoginDelivery() {
      return false;
    },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: {
      ...buildAuthService({ profile }),
      async readSession(sessionId: string) {
        const expiresAt = "2026-07-10T00:00:00.000Z";
        if (sessionId === "prod-session") {
          return { sessionId, expiresAt, profile };
        }
        if (sessionId === "no-settings-session") {
          return { sessionId, expiresAt, profile: profileWithoutSettings };
        }
        return undefined;
      },
    },
    notificationSettings,
    audit: {
      async record(event) {
        auditEvents.push(event);
      },
      async listReport() {
        throw new Error("not used");
      },
    },
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const anonymousResponse = await fetch(`${baseUrl}/api/notification-email`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@example.com" }),
    });
    assert.equal(anonymousResponse.status, 401);
    const withoutSettingsResponse = await fetch(
      `${baseUrl}/api/notification-email`,
      {
        method: "PATCH",
        headers: {
          ...headers,
          Cookie: `${productionConfig.session.cookieName}=no-settings-session`,
        },
        body: JSON.stringify({ email: "a@example.com" }),
      },
    );
    assert.equal(withoutSettingsResponse.status, 403);
    const getResponse = await fetch(`${baseUrl}/api/notification-email`, {
      headers,
    });
    assert.equal(getResponse.status, 405);

    const invalidResponse = await fetch(`${baseUrl}/api/notification-email`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ email: "не адрес" }),
    });
    assert.equal(invalidResponse.status, 400);
    const emptyEmailResponse = await fetch(`${baseUrl}/api/notification-email`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ email: "  " }),
    });
    assert.equal(emptyEmailResponse.status, 400);
    const extraFieldResponse = await fetch(`${baseUrl}/api/notification-email`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ email: "a@example.com", maxUserId: "1" }),
    });
    assert.equal(extraFieldResponse.status, 400);
    assert.deepEqual(emailUpdates, []);

    const createResponse = await fetch(`${baseUrl}/api/notification-email`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ email: " dispatcher@example.com " }),
    });
    assert.equal(createResponse.status, 200);
    assert.deepEqual(await createResponse.json(), {
      email: "dispatcher@example.com",
    });
    const changeResponse = await fetch(`${baseUrl}/api/notification-email`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ email: "shift@example.com" }),
    });
    assert.equal(changeResponse.status, 200);
    const unchangedResponse = await fetch(`${baseUrl}/api/notification-email`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ email: "shift@example.com" }),
    });
    assert.equal(unchangedResponse.status, 200);
    assert.equal(storedEmail, "shift@example.com");
    assert.deepEqual(emailUpdates, [
      { userId: profile.userId, email: "dispatcher@example.com" },
      { userId: profile.userId, email: "shift@example.com" },
      { userId: profile.userId, email: "shift@example.com" },
    ]);
    assert.deepEqual(
      auditEvents.map(({ action, summary, targetId }) => ({
        action,
        summary,
        targetId,
      })),
      [
        {
          action: "account.notification_email_update",
          summary: "Добавлен Email для рассылок",
          targetId: profile.userId,
        },
        {
          action: "account.notification_email_update",
          summary: "Изменён Email для рассылок",
          targetId: profile.userId,
        },
      ],
    );
    assert.equal(
      JSON.stringify(auditEvents).includes("@example.com"),
      false,
      "The address itself must not be copied into the audit log.",
    );
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("raw material warehouse API keeps movements pending until a warehouse keeper reviews them", async () => {
  const auditActions: string[] = [];
  let stored: Awaited<ReturnType<
    LaboratoryRawMaterialWarehouseRepository["submit"]
  >> | undefined;
  const repository: LaboratoryRawMaterialWarehouseRepository = {
    async submit(input) {
      stored = {
        id: "warehouse-entry-1",
        revisionNumber: 1,
        status: "pending",
        ...input.record,
        submittedByDisplayName: input.submittedByDisplayName,
        submittedAt: "2026-08-18T08:00:00.000Z",
      };
      return stored;
    },
    async review(input) {
      if (stored === undefined || stored.id !== input.id) return undefined;
      const before = stored;
      stored = {
        ...stored,
        ...(input.record ?? {}),
        revisionNumber: stored.revisionNumber + 1,
        status: input.action === "approve" ? "approved" : "corrected",
        warehouseKeeperDisplayName: input.reviewerDisplayName,
        reviewedAt: "2026-08-18T09:00:00.000Z",
      };
      return { before, record: stored };
    },
    async list() {
      const records = stored === undefined || stored.status === "pending"
        ? []
        : [stored];
      const receivedTons = records[0]?.receivedTons ?? "0";
      const shippedTons = records[0]?.shippedTons ?? "0";
      return {
        records,
        totals: {
          recordCount: records.length,
          receivedTons,
          shippedTons,
          balanceTons: String(Number(receivedTons) - Number(shippedTons)),
        },
      };
    },
    async listPending() {
      return stored?.status === "pending" ? [stored] : [];
    },
    async listOptions() {
      return {
        stackLocations: ["Штабель 4"],
        suppliers: ["ООО Поставщик"],
        recipients: ["Цех формовки"],
      };
    },
  };
  const audit: AuditRepository = {
    async record(event) {
      auditActions.push(event.action);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const laboratoryProfile = buildProductionProfile("business_owner");
  laboratoryProfile.displayName = "Иванова Анна";
  laboratoryProfile.activeAccess.position = "laboratory_assistant";
  laboratoryProfile.activeAccess.positionDisplayName = "Лаборант";
  laboratoryProfile.activeAccess.navigationItems = ["business.laboratory_results"];
  laboratoryProfile.activeAccess.capabilities = [
    "business.manage_laboratory_results",
  ];

  await withRawMaterialWarehouseApiServer({
    profile: laboratoryProfile,
    repository,
    audit,
  }, async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: "smb_session=prod-session",
    };
    const rejectedCreateResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          movementDate: "2026-08-18",
          materialLabel: "Новое сырьё вне номенклатуры",
          stackLocation: "Штабель 4",
          receivedTons: "12,5",
          supplier: "ООО Поставщик",
          shippedTons: "0",
          recipient: "",
        }),
      },
    );
    const createResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          movementDate: "2026-08-18",
          materialLabel: " глина бр-1 ",
          stackLocation: "Штабель 4",
          receivedTons: "12,5",
          supplier: "ООО Поставщик",
          shippedTons: "0",
          recipient: "",
        }),
      },
    );
    const listResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse`,
      { headers },
    );
    const listPayload = await listResponse.json() as {
      records: unknown[];
      pendingRecords: Array<{ materialLabel: string }>;
      options: { materials: string[] };
      permissions: { canSubmit: boolean; canReview: boolean };
    };
    const forbiddenReviewResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse/warehouse-entry-1/review`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ action: "approve" }),
      },
    );

    assert.equal(rejectedCreateResponse.status, 400);
    assert.equal(createResponse.status, 201);
    assert.equal(listResponse.status, 200);
    assert.deepEqual(listPayload.records, []);
    assert.deepEqual(listPayload.options.materials, [
      "Глина БР-1",
      "Кварцевая мука R10 EW",
    ]);
    assert.equal(listPayload.pendingRecords[0]?.materialLabel, "Глина БР-1");
    assert.deepEqual(listPayload.permissions, {
      canSubmit: true,
      canReview: false,
    });
    assert.equal(forbiddenReviewResponse.status, 403);
  });

  // Должность, созданная администратором, получает id `position-<uuid>`:
  // право на заявку обязано идти от capability, а не от кода должности.
  const customLaboratoryProfile = buildProductionProfile("business_owner");
  customLaboratoryProfile.displayName = "Сидорова Мария";
  customLaboratoryProfile.activeAccess.position = "position-8f21c0d4";
  customLaboratoryProfile.activeAccess.positionDisplayName = "Лаборант ЦЗЛ";
  customLaboratoryProfile.activeAccess.navigationItems = [
    "business.laboratory_results",
  ];
  customLaboratoryProfile.activeAccess.capabilities = [
    "business.manage_laboratory_results",
  ];

  await withRawMaterialWarehouseApiServer({
    profile: customLaboratoryProfile,
    repository,
    audit,
  }, async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: "smb_session=prod-session",
    };
    const listResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse`,
      { headers },
    );
    const listPayload = await listResponse.json() as {
      permissions: { canSubmit: boolean; canReview: boolean };
    };

    assert.deepEqual(listPayload.permissions, {
      canSubmit: true,
      canReview: false,
    });
  });

  const warehouseProfile = buildProductionProfile("business_owner");
  warehouseProfile.displayName = "Петров Пётр";
  warehouseProfile.activeAccess.positionDisplayName = "Старший кладовщик";
  warehouseProfile.activeAccess.navigationItems = ["business.laboratory_results"];
  warehouseProfile.activeAccess.capabilities = [
    "business.review_raw_material_warehouse",
  ];

  await withRawMaterialWarehouseApiServer({
    profile: warehouseProfile,
    repository,
    audit,
  }, async (baseUrl) => {
    const headers = {
      "Content-Type": "application/json",
      Cookie: "smb_session=prod-session",
    };
    const approveResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse/warehouse-entry-1/review`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ action: "approve" }),
      },
    );
    const forbiddenCreateResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          movementDate: "2026-08-18",
          materialLabel: "Глина огнеупорная",
          stackLocation: "Штабель 4",
          receivedTons: "1",
          supplier: "ООО Поставщик",
          shippedTons: "0",
          recipient: "",
        }),
      },
    );
    const forbiddenOtherJournalResponse = await fetch(
      `${baseUrl}/api/laboratory/rotary-kiln-2-journal`,
      { headers },
    );
    const brandSelectorResponse = await fetch(
      `${baseUrl}/api/production-brands`,
      { headers },
    );
    const rejectedCorrectionResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse/warehouse-entry-1/review`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          action: "correct",
          record: {
            movementDate: "2026-08-18",
            materialLabel: "Новое сырьё вне номенклатуры",
            stackLocation: "Штабель 4",
            receivedTons: "12.5",
            supplier: "ООО Поставщик",
            shippedTons: "2",
            recipient: "Цех формовки",
          },
        }),
      },
    );
    const correctionResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse/warehouse-entry-1/review`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          action: "correct",
          record: {
            movementDate: "2026-08-18",
            materialLabel: "Глина БР-1",
            stackLocation: "Штабель 4",
            receivedTons: "12.5",
            supplier: "ООО Поставщик",
            shippedTons: "2",
            recipient: "Цех формовки",
          },
        }),
      },
    );
    const listResponse = await fetch(
      `${baseUrl}/api/laboratory/raw-material-warehouse?query=формовки`,
      { headers },
    );
    const listPayload = await listResponse.json() as {
      records: Array<{
        status: string;
        warehouseKeeperDisplayName: string;
      }>;
      totals: { balanceTons: string };
      permissions: { canSubmit: boolean; canReview: boolean };
    };

    assert.equal(approveResponse.status, 200);
    assert.equal(forbiddenCreateResponse.status, 403);
    assert.equal(forbiddenOtherJournalResponse.status, 403);
    assert.equal(brandSelectorResponse.status, 200);
    assert.equal(rejectedCorrectionResponse.status, 400);
    assert.equal(correctionResponse.status, 200);
    assert.equal(listResponse.status, 200);
    assert.equal(listPayload.records[0]?.status, "corrected");
    assert.equal(
      listPayload.records[0]?.warehouseKeeperDisplayName,
      "Петров Пётр",
    );
    assert.equal(listPayload.totals.balanceTons, "10.5");
    assert.deepEqual(listPayload.permissions, {
      canSubmit: false,
      canReview: true,
    });
  });

  assert.deepEqual(auditActions, [
    "laboratory_raw_material_warehouse.submit",
    "laboratory_raw_material_warehouse.approve",
    "laboratory_raw_material_warehouse.correct",
  ]);
});

test("raw material nomenclature API keeps the journal server-owned", async () => {
  const records: RawMaterialNomenclatureRecord[] = [];
  const auditActions: string[] = [];
  const repository: RawMaterialNomenclatureRepository = {
    async listLabels() {
      return records.map((record) => record.name);
    },
    async resolveLabel(label) {
      return records.find((record) => record.name.toLocaleLowerCase("ru-RU") === label.trim().toLocaleLowerCase("ru-RU"))?.name;
    },
    async listRecords() {
      return records;
    },
    async createRecord(input) {
      const { normalizedName: _normalizedName, ...submission } = input.record;
      const record = {
        id: "raw-material-1",
        ...submission,
        createdAt: "2026-08-23T08:00:00.000Z",
        updatedAt: "2026-08-23T08:00:00.000Z",
      };
      records.push(record);
      return record;
    },
    async updateRecord(input) {
      const before = records[0];
      if (before === undefined) return undefined;
      const { normalizedName: _normalizedName, ...submission } = input.record;
      const record = { ...before, ...submission, updatedAt: "2026-08-23T09:00:00.000Z" };
      records[0] = record;
      return { before, record };
    },
  };
  const audit: AuditRepository = {
    async record(event) {
      auditActions.push(event.action);
    },
    async listReport() {
      throw new Error("not used");
    },
  };
  const laboratoryProfile = buildProductionProfile("business_owner");
  laboratoryProfile.activeAccess.navigationItems = ["business.laboratory_results"];
  laboratoryProfile.activeAccess.capabilities = [
    "business.manage_laboratory_results",
  ];

  await withRawMaterialNomenclatureApiServer(
    { profile: laboratoryProfile, repository, audit },
    async (baseUrl) => {
      const headers = {
        "Content-Type": "application/json",
        Cookie: "smb_session=prod-session",
      };
      const createResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-nomenclature`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            name: "  глина   огнеупорная  ",
            description: "Сырьё для шамота",
            productClass: "Сырьё",
            applicationIndustry: "Металлургия",
            normativeDocument: "ГОСТ 1234",
            al2o3: "28 %",
            fe2o3: "2 %",
          }),
        },
      );
      const createPayload = await createResponse.json() as {
        record: RawMaterialNomenclatureRecord;
      };
      // Геометрия и прочность к сырью не относятся и отклоняются как чужие поля.
      const rejectedResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-nomenclature`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ name: "Кварцит", geometry: "230×114×65" }),
        },
      );
      const correctionResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-nomenclature/raw-material-1`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            name: "Глина огнеупорная",
            description: "Исправленное описание",
            productClass: "Сырьё",
            applicationIndustry: "Металлургия",
            normativeDocument: "ГОСТ 1234",
            al2o3: "28 %",
            fe2o3: "2 %",
          }),
        },
      );
      const listResponse = await fetch(
        `${baseUrl}/api/laboratory/raw-material-nomenclature`,
        { headers },
      );
      const listPayload = await listResponse.json() as {
        records: RawMaterialNomenclatureRecord[];
      };

      assert.equal(createResponse.status, 201);
      assert.equal(createPayload.record.name, "глина огнеупорная");
      assert.equal(rejectedResponse.status, 400);
      assert.equal(correctionResponse.status, 200);
      assert.equal(listResponse.status, 200);
      assert.equal(listPayload.records[0]?.description, "Исправленное описание");
      assert.deepEqual(auditActions, [
        "raw_material_nomenclature.create",
        "raw_material_nomenclature.correct",
      ]);
    },
  );

  const warehouseKeeperProfile = buildProductionProfile("business_owner");
  warehouseKeeperProfile.activeAccess.navigationItems = [
    "business.laboratory_results",
  ];
  warehouseKeeperProfile.activeAccess.capabilities = [
    "business.review_raw_material_warehouse",
  ];

  await withRawMaterialNomenclatureApiServer(
    { profile: warehouseKeeperProfile, repository, audit },
    async (baseUrl) => {
      // Кладовщик видит только склад: номенклатура ему недоступна.
      const response = await fetch(
        `${baseUrl}/api/laboratory/raw-material-nomenclature`,
        { headers: { Cookie: "smb_session=prod-session" } },
      );

      assert.equal(response.status, 403);
    },
  );
});

async function withRawMaterialNomenclatureApiServer(
  dependencies: {
    profile: ServerUserProfile;
    repository: RawMaterialNomenclatureRepository;
    audit: AuditRepository;
  },
  callback: (baseUrl: string) => Promise<void>,
) {
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile: dependencies.profile }),
    rawMaterialNomenclature: dependencies.repository,
    audit: dependencies.audit,
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
    now: () => new Date("2026-08-23T10:00:00.000Z"),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

async function withRawMaterialWarehouseApiServer(
  dependencies: {
    profile: ServerUserProfile;
    repository: LaboratoryRawMaterialWarehouseRepository;
    audit: AuditRepository;
  },
  callback: (baseUrl: string) => Promise<void>,
) {
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile: dependencies.profile }),
    productionBrands: {
      async list() {
        return ["Глина огнеупорная"];
      },
      async resolveReferences(references) {
        return {
          ok: true,
          references: references.map((reference) => ({
            ...reference,
            label: "Глина огнеупорная",
          })),
        };
      },
    } satisfies ProductionBrandsDataSource,
    rawMaterialNomenclature: {
      async listLabels() {
        return ["Глина БР-1", "Кварцевая мука R10 EW"];
      },
      async resolveLabel(label) {
        return ["Глина БР-1", "Кварцевая мука R10 EW"].find((name) => name === label);
      },
      async listRecords() {
        throw new Error("not used");
      },
      async createRecord() {
        throw new Error("not used");
      },
      async updateRecord() {
        throw new Error("not used");
      },
    } satisfies RawMaterialNomenclatureRepository,
    laboratoryRawMaterialWarehouse: dependencies.repository,
    audit: dependencies.audit,
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
    now: () => new Date("2026-08-18T10:00:00.000Z"),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

async function withApiServer(
  callback: (baseUrl: string) => Promise<void>,
  repository = dispatcherSubmissions,
  referenceDataSource: DispatcherReferenceDataSource = emptyReferenceDataSource,
  emailNotificationService?: EmailNotificationService,
  maxNotificationService?: MaxNotificationService,
  adminDatabaseRepository: AdminDatabaseRepository = adminDatabase,
  serverConfig: ServerConfig = config,
  authService?: AuthSessionService,
  accountsRepository?: AccountsRepository,
  dispatcherSpreadsheetImport?: DispatcherSpreadsheetImportService,
  audit?: AuditRepository,
  databaseTransaction?: DatabaseTransactionRunner,
  productionBrands: ProductionBrandsDataSource = passthroughProductionBrands,
  productionSnapshot?: ProductionDatabaseSnapshotService,
  refractoryReports: RefractoryReportsRepository = emptyRefractoryReports,
  laboratoryReferenceDataSource?: LaboratoryReferenceDataSource,
  laboratoryResults?: LaboratoryResultsRepository,
  laboratoryBankAssignments?: LaboratoryBankAssignmentsRepository,
  bankVolumeReferenceDataSource?: BankVolumeReferenceDataSource,
  now?: () => Date,
  rotaryKiln2FiringJournal?: RotaryKiln2FiringJournalRepository,
  laboratorySampleRegistrationJournal?:
    LaboratorySampleRegistrationJournalRepository,
  laboratoryChemicalAnalysisJournal?:
    LaboratoryChemicalAnalysisJournalRepository,
  laboratoryUnshapedProductSampleJournal?:
    LaboratoryUnshapedProductSampleJournalRepository,
  laboratoryRawMaterialQualityJournal?:
    LaboratoryRawMaterialQualityJournalRepository,
  laboratoryGreenProductQualityJournal?:
    LaboratoryGreenProductQualityJournalRepository,
  refractoryWagons?: RefractoryWagonsRepository,
  refractoryWagonInspections?: RefractoryWagonInspectionsRepository,
) {
  const directTransaction: DatabaseTransactionRunner = {
    async run(operation) {
      return operation();
    },
  };
  const fallbackAudit: AuditRepository = {
    async record() {},
    async listReport() {
      throw new Error("Audit report repository is not configured for this test.");
    },
  };
  const server = createApiServer({
    config: serverConfig,
    dispatcherSubmissions: repository,
    dispatcherEquipment: createTestDispatcherEquipment(),
    adminDatabase: adminDatabaseRepository,
    accounts: accountsRepository,
    authService,
    referenceDataSource,
    emailNotificationService,
    maxNotificationService,
    dispatcherSpreadsheetImport,
    productionBrands,
    refractoryReports,
    laboratoryReferenceDataSource,
    laboratoryResults,
    laboratoryBankAssignments,
    rotaryKiln2FiringJournal,
    laboratorySampleRegistrationJournal,
    laboratoryChemicalAnalysisJournal,
    laboratoryUnshapedProductSampleJournal,
    laboratoryRawMaterialQualityJournal,
    laboratoryGreenProductQualityJournal,
    refractoryWagons,
    refractoryWagonInspections,
    bankVolumeReferenceDataSource,
    audit: audit ?? fallbackAudit,
    databaseTransaction: databaseTransaction ?? directTransaction,
    productionSnapshot,
    now,
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address() as AddressInfo;

  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

async function withNavigationApiServer(
  callback: (baseUrl: string) => Promise<void>,
  navigationOrder: NavigationOrderRepository,
  audit: AuditRepository,
) {
  const server = createApiServer({
    config,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    productionBrands: passthroughProductionBrands,
    navigationOrder,
    audit,
    databaseTransaction: {
      async run(operation) {
        return operation();
      },
    },
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;

  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    server.close();
    await once(server, "close");
  }
}

function buildLaboratoryBankAssignment(
  bankNumber: 1 | 2 | 3,
  materialLabel: string,
  bulkDensityTonsPerCubicMeter: number,
) {
  return {
    assignmentId: `assignment-${bankNumber}`,
    bankNumber,
    materialLabel,
    bulkDensityTonsPerCubicMeter,
    bulkDensitySource: "rotary_kiln_2_journal" as const,
    bulkDensitySampleCount: 10,
    assignedByDisplayName: "Лаборант",
    assignedAt: "2026-07-23T08:00:00.000Z",
  };
}

function buildApprovedCoshReport({
  id,
  reportDate,
  shiftNumber,
  measurements,
  materials = ["Материал 1", "Материал 2", "Материал 3"],
}: {
  id: string;
  reportDate: string;
  shiftNumber: 1 | 2;
  measurements: readonly [number, number, number];
  materials?: readonly [string, string, string];
}): RefractoryReportRevision {
  return {
    id,
    reportType: "cosh",
    reportDate,
    shiftNumber,
    revisionNumber: 1,
    status: "approved",
    payload: {
      coshMaster: "Мастер ЦОШ",
      jarMeasurements: measurements.map((averageHeightMeters, index) => {
        const volumeCubicMeters = Number((averageHeightMeters * 10).toFixed(3));
        const materialMassTons = Number(
          (volumeCubicMeters * (index + 1)).toFixed(3),
        );
        return {
          jarNumber: (index + 1) as 1 | 2 | 3,
          values: [averageHeightMeters, averageHeightMeters],
          material: materials[index]!,
          averageHeightMeters,
          bulkDensityTonsPerCubicMeter: index + 1,
          bulkDensityLatestRecordDate: reportDate,
          volumeCubicMeters,
          materialMassTons,
          loadedTons: 10,
          shippedTons: 5,
          shipmentMassTons: materialMassTons + 5,
        };
      }),
    },
    totals: {
      chamotteOutputTons: 0,
      bunkerFillTons: 0,
      chamotteSupplyTons: 0,
      baggingTons: 0,
      scrapRemovalTons: 0,
    },
    submittedByUserId: "oc-user",
    submittedByAccountId: "oc-access",
    masterDisplayName: "Мастер ОЦ",
    submittedAt: `${reportDate}T17:00:00.000Z`,
    reviewerDisplayName: "Диспетчер",
    reviewedAt: `${reportDate}T17:05:00.000Z`,
  };
}

async function createDispatcherHeaders(baseUrl: string) {
  const sessionId = await createDevSession(baseUrl, "dispatcher");

  return {
    "Content-Type": "application/json",
    "X-SMB-Dev-Session": sessionId,
  };
}

function buildRepositoryWithHistory(
  history: Awaited<ReturnType<DispatcherSubmissionsRepository["listLatest"]>>,
  onCreate?: (value: ValidatedDispatcherSubmissionDraft) => void,
  onRevision?: (
    value: Parameters<
      DispatcherSubmissionsRepository["recordEquipmentReportRevision"]
    >[0],
  ) => void,
): DispatcherSubmissionsRepository {
  return {
    async create(value, submittedByAccountId) {
      onCreate?.(value);

      return {
        id: "submission-id",
        formId: value.draft.formId,
        formTitle: value.draft.formId,
        payload: value.draft.payload,
        summary: value.summary,
        status: "received",
        submittedByAccountId,
        submittedAt: "2026-06-18T00:00:00.000Z",
        receivedAt: "2026-06-18T00:00:01.000Z",
      };
    },
    async recordEquipmentReportRevision(value) {
      onRevision?.(value);
    },
    async listLatest() {
      return history;
    },
    async findLatestProductionBefore(reportDate) {
      return history
        .flatMap((submission) => {
          const date = submission.formId === "production"
            ? readIsoTestReportDate(submission.payload.reportDate)
            : undefined;
          return date === undefined || date >= reportDate
            ? []
            : [{ submission, date }];
        })
        .sort((left, right) => right.date.localeCompare(left.date))[0]
        ?.submission;
    },
    async listProductionCoshMasterOptions() {
      return history.flatMap((submission) => {
        const value = submission.formId === "production"
          ? submission.payload.coshMaster?.trim()
          : undefined;
        return value === undefined || value.length === 0 ? [] : [value];
      });
    },
    async readSummary() {
      return {
        total: history.length,
        byForm: [],
      };
    },
  };
}

/** Даты отчётов в фикстурах встречаются и в `DD.MM.YYYY`, и в `YYYY-MM-DD`. */
function readIsoTestReportDate(value: string | undefined) {
  const russian = /^(\d{2})\.(\d{2})\.(\d{4})$/u.exec(value?.trim() ?? "");

  if (russian !== null) {
    return `${russian[3]}-${russian[2]}-${russian[1]}`;
  }

  return /^\d{4}-\d{2}-\d{2}$/u.test(value?.trim() ?? "")
    ? value!.trim()
    : undefined;
}

const uploadCredentials = { user: "1c-reports", password: "0123456789abcdef" };

function buildUploadWarehouse(options: { isReadOnly?: boolean } = {}) {
  const journal: Warehouse1cUploadRecord[] = [];
  const saved: Warehouse1cStockReportImport[] = [];
  const warehouse1c: Warehouse1cRepository = {
    isReadOnly: options.isReadOnly === true,
    async recordUpload(input) { journal.push(input); },
    async hasUpload(key) {
      return journal.some((entry) =>
        entry.source === key.source && entry.fileName === key.fileName &&
        entry.fileSize === key.fileSize && entry.sentAt === key.sentAt);
    },
    async markUploadParsed() {},
    async listUploads() { return []; },
    async readUploadFile() { return undefined; },
    async listAccounts() { return []; },
    async listReportDates() { return []; },
    async listNomenclatures() { return []; },
    async readStockReport() { return undefined; },
    async saveStockReport(input) {
      saved.push(input);
      return { reportId: "report-1", rowCount: input.balances.length, isReplaced: false };
    },
  };

  return { warehouse1c, journal, saved };
}

/** Поднимает сайт с приёмником отчётов 1С и временной папкой отчётов. */
async function withUploadServer(
  options: {
    isReadOnly?: boolean;
    configure?: (directory: string) => ServerConfig["warehouse1cIntegration"];
  },
  run: (context: {
    url: string;
    directory: string;
    journal: Warehouse1cUploadRecord[];
    saved: Warehouse1cStockReportImport[];
    port: number;
    warehouse1c: Warehouse1cRepository;
  }) => Promise<void>,
) {
  const directory = mkdtempSync(join(tmpdir(), "smb-1c-upload-"));
  const { warehouse1c, journal, saved } = buildUploadWarehouse(options);
  const server = createApiServer({
    config: {
      ...config,
      warehouse1cIntegration: options.configure?.(directory) ?? {
        reportsDirectory: directory,
        upload: uploadCredentials,
      },
    },
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    warehouse1c,
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = (server.address() as AddressInfo).port;
  const originalWarn = console.warn;
  console.warn = () => {};

  try {
    await run({
      url: `http://127.0.0.1:${port}/api/upload-report`,
      directory,
      journal,
      saved,
      port,
      warehouse1c,
    });
  } finally {
    console.warn = originalWarn;
    server.close();
    await once(server, "close");
    rmSync(directory, { recursive: true, force: true });
  }
}

function basicAuth(user = uploadCredentials.user, password = uploadCredentials.password) {
  return `Basic ${Buffer.from(`${user}:${password}`, "utf8").toString("base64")}`;
}

/** Тело в стиле PowerShell 7: параметры в кавычках, граница без кавычек. */
function buildUploadBody(
  boundary: string,
  disposition: string,
  content: Buffer,
) {
  return Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: ${disposition}\r\n` +
        "Content-Type: application/octet-stream\r\n\r\n",
      "utf8",
    ),
    content,
    Buffer.from(`\r\n--${boundary}--\r\n`, "utf8"),
  ]);
}

async function postReport(
  url: string,
  body: Buffer | string,
  headers: Record<string, string> = {},
) {
  return fetch(url, {
    method: "POST",
    headers: {
      Authorization: basicAuth(),
      "Content-Type": "multipart/form-data; boundary=----smb1cBoundary",
      ...headers,
    },
    body,
  });
}

test("1C upload endpoint refuses other methods, read-only sites and unconfigured sites", async () => {
  await withUploadServer({}, async ({ url }) => {
    const response = await fetch(url, { headers: { Authorization: basicAuth() } });

    assert.equal(response.status, 405);
  });
  // Режим чтения проверяется до доступа: верные данные ничего не меняют.
  await withUploadServer(
    { isReadOnly: true },
    async ({ url, directory }) => {
      const response = await postReport(url, "x");
      const withoutAuth = await postReport(url, "x", { Authorization: "" });

      assert.equal(response.status, 409);
      assert.equal(withoutAuth.status, 409);
      assert.deepEqual(readdirSync(directory), []);
    },
  );
  for (const configure of [
    () => ({}),
    (directory: string) => ({ reportsDirectory: directory }),
  ]) {
    await withUploadServer({ configure }, async ({ url }) => {
      const response = await postReport(url, "x");
      const payload = await response.json();

      assert.equal(response.status, 503);
      assert.equal(
        isRecord(payload) && isRecord(payload.error) ? payload.error.message : "",
        "Приём отчётов 1С не настроен.",
      );
    });
  }
});

test("1C upload endpoint demands Basic Auth with the configured name and password", async () => {
  await withUploadServer({}, async ({ url, directory }) => {
    const body = buildUploadBody(
      "----smb1cBoundary",
      'form-data; name="file"; filename="report.xlsx"',
      buildStockReportWorkbookFile(),
    );
    const wrong = [
      "",
      basicAuth(uploadCredentials.user, "wrong-password-value"),
      basicAuth("other-user", uploadCredentials.password),
      basicAuth(uploadCredentials.user, `${uploadCredentials.password}x`),
      `Bearer ${Buffer.from("1c-reports:0123456789abcdef").toString("base64")}`,
      "Basic !!!not-base64!!!",
      `Basic ${Buffer.from("no-colon-here").toString("base64")}`,
    ];

    for (const authorization of wrong) {
      const response = await postReport(url, body, { Authorization: authorization });

      assert.equal(response.status, 401, authorization);
      assert.equal(
        response.headers.get("www-authenticate"),
        'Basic realm="1C reports", charset="UTF-8"',
      );
    }

    const withoutHeader = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "multipart/form-data; boundary=----smb1cBoundary" },
      body,
    });

    assert.equal(withoutHeader.status, 401);
    assert.deepEqual(readdirSync(directory), []);
  });
});

test("1C upload endpoint checks the request before it writes a file", async () => {
  await withUploadServer({}, async ({ url, directory }) => {
    const content = buildStockReportWorkbookFile();
    const send = (disposition: string, file = content) =>
      postReport(url, buildUploadBody("----smb1cBoundary", disposition, file));

    // Не multipart.
    const notMultipart = await fetch(url, {
      method: "POST",
      headers: { Authorization: basicAuth(), "Content-Type": "application/json" },
      body: "{}",
    });

    assert.equal(notMultipart.status, 415);

    // Нет файла: в теле одно текстовое поле.
    const noFile = await postReport(
      url,
      buildUploadBody("----smb1cBoundary", 'form-data; name="note"', Buffer.from("x")),
    );

    assert.equal(noFile.status, 400);

    for (const fileName of [
      "../x.xlsx",
      ".hidden.xlsx",
      "a\\b.xlsx",
      "a/b.xlsx",
      "   ",
      "bad\u0001name.xlsx",
      `${"я".repeat(101)}.xlsx`,
    ]) {
      const response = await send(`form-data; name="file"; filename="${fileName}"`);

      assert.equal(response.status, 400, JSON.stringify(fileName));
    }

    const notXlsx = await send('form-data; name="file"; filename="notes.txt"');

    assert.equal(notXlsx.status, 415);
    assert.deepEqual(readdirSync(directory), []);
  });
});

test("1C upload endpoint refuses a body over the size limit without reading it", async () => {
  await withUploadServer({}, async ({ port, directory }) => {
    // Предел срабатывает по `Content-Length`, поэтому 20 МБ в память не нужны.
    const status = await new Promise<number>((resolve, reject) => {
      const request = httpRequest(
        {
          host: "127.0.0.1",
          port,
          path: "/api/upload-report",
          method: "POST",
          headers: {
            Authorization: basicAuth(),
            "Content-Type": "multipart/form-data; boundary=----smb1cBoundary",
            "Content-Length": String(maxWarehouse1cReportBytes + 1),
          },
        },
        (response) => {
          resolve(response.statusCode ?? 0);
          request.destroy();
        },
      );

      request.on("error", (error) => {
        if ((error as NodeJS.ErrnoException).code !== "ECONNRESET") reject(error);
      });
      request.write("x");
    });

    assert.equal(status, 413);
    assert.deepEqual(readdirSync(directory), []);
  });
});

test("1C upload endpoint saves the file byte for byte and overwrites the same name", async () => {
  await withUploadServer({}, async ({ url, directory, journal, saved }) => {
    const first = buildStockReportWorkbookFile();
    const second = buildUnknownStructureWorkbookFile();
    const send = (content: Buffer) =>
      postReport(
        url,
        buildUploadBody(
          "----smb1cBoundary",
          'form-data; name="file"; filename="report.xlsx"',
          content,
        ),
      );

    const response = await send(first);
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(payload, {
      success: true,
      saved: true,
      filename: "report.xlsx",
      size: first.length,
      message: "Файл сохранён в папку отчётов. Сайт прочитает его в течение минуты.",
    });
    assert.deepEqual(readdirSync(directory), ["report.xlsx"]);
    assert.ok(readFileSync(join(directory, "report.xlsx")).equals(first));

    // Повторная отправка того же имени заменяет файл, временных файлов не остаётся.
    assert.equal((await send(second)).status, 200);
    assert.deepEqual(readdirSync(directory), ["report.xlsx"]);
    assert.ok(readFileSync(join(directory, "report.xlsx")).equals(second));

    // Приёмник только кладёт файл: ни разбора, ни журнала.
    assert.equal(journal.length, 0);
    assert.equal(saved.length, 0);
  });
});

test("1C upload endpoint accepts the Windows PowerShell 5.1 request", async () => {
  await withUploadServer({}, async ({ url, directory }) => {
    const content = buildStockReportWorkbookFile();
    // .NET HttpClient: граница в кавычках, параметры без кавычек, `filename*`.
    const dotNet = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: basicAuth(),
        "Content-Type": 'multipart/form-data; boundary="0d9f7b4e-5c0f"',
      },
      body: buildUploadBody(
        "0d9f7b4e-5c0f",
        "form-data; name=file; filename=report.xlsx; filename*=utf-8''report.xlsx",
        content,
      ),
    });

    assert.equal(dotNet.status, 200);

    // Кириллическое имя приходит только через `filename*`.
    const cyrillic = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: basicAuth(),
        "Content-Type": 'multipart/form-data; boundary="0d9f7b4e-5c0f"',
      },
      body: buildUploadBody(
        "0d9f7b4e-5c0f",
        `form-data; name=file; filename*=utf-8''${encodeURIComponent("Остатки декабрь.xlsx")}`,
        content,
      ),
    });
    const payload = await cyrillic.json();

    assert.equal(cyrillic.status, 200);
    assert.equal(isRecord(payload) ? payload.filename : undefined, "Остатки декабрь.xlsx");
    assert.deepEqual(readdirSync(directory).sort(), ["report.xlsx", "Остатки декабрь.xlsx"].sort());
    assert.ok(readFileSync(join(directory, "Остатки декабрь.xlsx")).equals(content));
  });
});

test("1C upload endpoint answers 503 when the reports folder cannot be written", async () => {
  await withUploadServer(
    {
      configure: (directory) => ({
        reportsDirectory: join(directory, "missing"),
        upload: uploadCredentials,
      }),
    },
    async ({ url }) => {
      const response = await postReport(
        url,
        buildUploadBody(
          "----smb1cBoundary",
          'form-data; name="file"; filename="report.xlsx"',
          buildStockReportWorkbookFile(),
        ),
      );
      const payload = await response.json();

      assert.equal(response.status, 503);
      assert.equal(
        isRecord(payload) && isRecord(payload.error) ? payload.error.message : "",
        "Папка отчётов недоступна.",
      );
    },
  );
});

test("a file sent to the endpoint reaches the journal only through the folder reader", async () => {
  await withUploadServer({}, async ({ url, directory, journal, saved, warehouse1c }) => {
    const response = await postReport(
      url,
      buildUploadBody(
        "----smb1cBoundary",
        'form-data; name="file"; filename="report.xlsx"',
        buildStockReportWorkbookFile(),
      ),
    );

    assert.equal(response.status, 200);
    assert.equal(journal.length, 0);

    const reader = createWarehouse1cReportsFolderReader({
      directory,
      repository: warehouse1c,
      databaseTransaction: { async run(operation) { return operation(); } },
      // Файл только что записан: читатель ждёт, пока он «устоится».
      now: () => new Date(Date.now() + 60_000),
    });

    await reader.run();
    await reader.run();

    assert.equal(journal.length, 1);
    assert.equal(journal[0]?.source, "Папка отчётов");
    assert.equal(journal[0]?.outcome, "accepted");
    assert.equal(journal[0]?.fileName, "report.xlsx");
    assert.equal(journal[0]?.reportDate, "2026-08-23");
    assert.equal(journal[0]?.accounts, "43, 10.01");
    assert.equal(saved.length, 2);
  });
});

test("1C stock balances open only for the warehouse tab capability", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "general_director",
      positionDisplayName: "Генеральный директор",
      navigationItems: ["business.overview"],
      capabilities: ["business.view_all_statistics"],
    },
  };
  const requestedDates: string[] = [];
  const uploadJournal: Warehouse1cUploadRecord[] = [];
  const warehouse1c: Warehouse1cRepository = {
    isReadOnly: false,
    async recordUpload(input) { uploadJournal.push(input); },
    async hasUpload() { return false; },
    async markUploadParsed() {},
    async listUploads() { return []; },
    async readUploadFile() { return undefined; },
    async listAccounts() {
      return [
        { code: "10.01", label: "Счёт 10.01 (Материалы)" },
        { code: "43", label: "Счёт 43 (Готовая продукция)" },
      ];
    },
    async listReportDates() { return ["2026-08-23", "2026-08-22"]; },
    async listNomenclatures() { return []; },
    async readStockReport(input) {
      requestedDates.push(input.reportDate ?? "latest");
      return {
        accountCode: input.accountCode,
        accountLabel: `Счёт ${input.accountCode}`,
        reportDate: input.reportDate ?? "2026-08-23",
        fileName: "Остатки.xlsx",
        importedAt: "2026-08-23T06:30:00.000Z",
        balances: [
          {
            nomenclature: "ША-8",
            openingBalance: "12.5",
            closingBalance: "10",
            openingQuantity: "1.5",
            closingQuantity: "1",
          },
        ],
      };
    },
    async saveStockReport() { throw new Error("not used"); },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    warehouse1c,
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/warehouse-1c/stock-balances`;
  const headers = {
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const forbidden = await fetch(baseUrl, { headers });
    assert.equal(forbidden.status, 403);

    profile.activeAccess.navigationItems = ["business.warehouse_1c"];
    profile.activeAccess.capabilities = ["business.view_warehouse_1c"];

    const response = await fetch(baseUrl, { headers });
    const payload = await response.json();

    assert.equal(response.status, 200);
    // Подписи счетов приходят из выгрузки, а «10.01» сортируется перед «43».
    assert.deepEqual(isRecord(payload) ? payload.accounts : undefined, [
      { code: "10.01", label: "Счёт 10.01 (Материалы)" },
      { code: "43", label: "Счёт 43 (Готовая продукция)" },
    ]);
    // По умолчанию открывается готовая продукция, а не первый счёт списка.
    assert.equal(isRecord(payload) ? payload.accountCode : undefined, "43");
    assert.deepEqual(isRecord(payload) ? payload.availableDates : undefined, [
      "2026-08-23",
      "2026-08-22",
    ]);

    // Неизвестная дата не подставляется в запрос, показывается последняя.
    await fetch(`${baseUrl}?reportDate=2026-01-01`, { headers });
    await fetch(`${baseUrl}?reportDate=2026-08-22`, { headers });
    assert.deepEqual(requestedDates, ["latest", "latest", "2026-08-22"]);
  } finally {
    server.close();
    await once(server, "close");
  }
});

/**
 * Задача 162. Тестовая среда читает 1С из основной базы (только чтение), а журнал сопоставлений и склад
 * у неё свои: запись сопоставления проходит при `isReadOnly` у хранилища 1С и не трогает его.
 */
test("1C comparison and brand matches: access, read-only 1C source, audit and instance gate", async () => {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.capabilities = [];
  profile.activeAccess.navigationItems = ["business.warehouse_1c"];
  const cutoffs: string[] = [];
  const storedMatches = new Map<string, string | null>();
  const brands = [{ id: "b1", name: "ША-8, т" }, { id: "b2", name: "ШБ-5" }, { id: "b3", name: "ШП-1" }];
  const events: string[] = [];
  let inTransaction = false;
  let auditFails = false;
  const warehouse1c: Warehouse1cRepository = {
    isReadOnly: true,
    async recordUpload() { throw new Error("read-only source is never written"); },
    async hasUpload() { return false; },
    async markUploadParsed() { throw new Error("read-only source is never written"); },
    async listUploads() { return []; },
    async readUploadFile() { return undefined; },
    async listAccounts() { return [{ code: "43", label: "Счёт 43 (Готовая продукция)" }]; },
    async listReportDates() { return ["2026-12-15", "2026-12-14"]; },
    async listNomenclatures() { return ["Прочее", "ША-8", "ШБ-5", "ШП-1"]; },
    async readStockReport(input) {
      return {
        accountCode: input.accountCode,
        accountLabel: "Счёт 43 (Готовая продукция)",
        reportDate: input.reportDate ?? "2026-12-15",
        fileName: "Остатки.xlsx",
        importedAt: "2026-12-15T06:30:00.000Z",
        balances: [
          { nomenclature: "ША-8", warehouse: "Центральный склад", openingBalance: "", closingBalance: "", openingQuantity: "", closingQuantity: "10.5" },
          { nomenclature: "Прочее", warehouse: "Склад 2", openingBalance: "", closingBalance: "", openingQuantity: "", closingQuantity: "2" },
        ],
      };
    },
    async saveStockReport() { throw new Error("read-only source is never written"); },
  };
  const brandMatches: Warehouse1cBrandMatchRepository = {
    async listBrands() { return brands; },
    async listExplicitMatches() {
      return [...storedMatches].map(([brandId, nomenclature]) => ({ brandId, nomenclature }));
    },
    async setMatch({ brandId, nomenclature }) {
      assert.equal(inTransaction, true);
      const brand = brands.find((candidate) => candidate.id === brandId);
      if (brand === undefined) throw new Warehouse1cBrandMatchBrandNotFoundError();
      for (const [otherId, value] of storedMatches) {
        if (otherId !== brandId && value !== null && value === nomenclature) {
          throw new Warehouse1cBrandMatchTakenError(brands.find((candidate) => candidate.id === otherId)?.name ?? "");
        }
      }
      const before = storedMatches.has(brandId) ? storedMatches.get(brandId) ?? null : undefined;
      storedMatches.set(brandId, nomenclature);
      return { brand, before, after: nomenclature };
    },
    async readOperationalAt(cutoff) {
      cutoffs.push(cutoff.toISOString());
      return {
        items: [{
          id: "i1", productBrand: "ША-8, т", normativeDocument: "ГОСТ", releaseDate: "2026-12-01",
          piecesPerPallet: 100, palletWeight: "1.280", stockPieces: 500,
        }],
        reservations: [],
      };
    },
  };
  const run = async (
    instance: ServerConfig["instance"],
    check: (baseUrl: string, headers: Record<string, string>) => Promise<void>,
  ) => {
    const server = createApiServer({
      config: { ...productionConfig, ...(instance === undefined ? {} : { instance }) },
      dispatcherSubmissions,
      referenceDataSource: emptyReferenceDataSource,
      authService: buildAuthService({ profile }),
      warehouse1c,
      warehouse1cBrandMatches: brandMatches,
      audit: {
        async record(event) {
          assert.equal(inTransaction, true);
          if (auditFails) throw new Error("audit unavailable");
          events.push(`${event.action}:${event.targetType}:${event.targetId}:${event.details?.map((detail) => detail.value).join("|")}`);
        },
        async listReport() { throw new Error("unused"); },
      },
      databaseTransaction: {
        async run(operation) {
          const before = new Map(storedMatches);
          inTransaction = true;
          try { return await operation(); }
          catch (error) {
            storedMatches.clear();
            for (const [key, value] of before) storedMatches.set(key, value);
            throw error;
          } finally { inTransaction = false; }
        },
      },
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      await check(
        `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
        { "Content-Type": "application/json", Cookie: `${productionConfig.session.cookieName}=prod-session` },
      );
    } finally {
      server.close();
      await once(server, "close");
    }
  };

  await run(undefined, async (baseUrl, headers) => {
    const comparison = `${baseUrl}/api/warehouse-1c/comparison`;
    const matches = `${baseUrl}/api/warehouse-1c/brand-matches`;
    assert.equal((await fetch(comparison)).status, 401);
    assert.equal((await fetch(matches)).status, 401);
    assert.equal((await fetch(comparison, { headers })).status, 403);
    assert.equal((await fetch(matches, { headers })).status, 403);

    // The tab alone shows the comparison and never the journal.
    profile.activeAccess.capabilities = ["business.view_warehouse_1c"];
    assert.equal((await fetch(matches, { headers })).status, 403);
    assert.equal((await fetch(`${matches}/b1`, { method: "PUT", headers, body: JSON.stringify({ nomenclature: null }) })).status, 403);
    assert.equal((await fetch(comparison, { method: "POST", headers })).status, 405);
    for (const date of ["15.12.2026", "2026-02-30", "x"]) {
      assert.equal((await fetch(`${comparison}?reportDate=${date}`, { headers })).status, 400, date);
    }
    assert.deepEqual(cutoffs, []);

    const latest = await (await fetch(comparison, { headers })).json() as Warehouse1cComparisonResponse;
    // Operational stock is taken at the end of the report day in Moscow time: 21:00 UTC.
    assert.deepEqual(cutoffs, ["2026-12-15T21:00:00.000Z"]);
    assert.equal(latest.reportDate, "2026-12-15");
    assert.equal(latest.isReadOnlySource, true);
    assert.equal(latest.operationalAsOf, "2026-12-15T21:00:00.000Z");
    // «ША-8, т» is matched to «ША-8» automatically; the other 1C line stays without a brand.
    assert.deepEqual(latest.rows.map((row) => [row.brandName, row.nomenclature, row.oneCTonnes, row.operationalTonnes, row.differenceTonnes]), [
      ["ША-8, т", "ША-8", "10.5", "6.4", "4.1"],
      [null, "Прочее", "2", "0", null],
    ]);
    // A date without a report falls back to the latest one; an existing older one is read as asked.
    assert.equal(((await (await fetch(`${comparison}?reportDate=2026-01-01`, { headers })).json()) as Warehouse1cComparisonResponse).reportDate, "2026-12-15");
    await fetch(`${comparison}?reportDate=2026-12-14`, { headers });
    assert.equal(cutoffs.at(-1), "2026-12-14T21:00:00.000Z");

    // The journal belongs to the administrator right.
    profile.activeAccess.capabilities = ["platform.manage_warehouse_1c_brand_matches"];
    assert.equal((await fetch(comparison, { headers })).status, 403);
    const initial = await (await fetch(matches, { headers })).json() as Warehouse1cBrandMatchesResponse;
    assert.deepEqual(initial.nomenclatures, ["ША-8", "Прочее", "ШБ-5", "ШП-1"].sort((left, right) => left.localeCompare(right, "ru")));
    assert.deepEqual(initial.brands.map((brand) => [brand.brandName, brand.nomenclature, brand.isAutomatic]), [
      ["ША-8, т", "ША-8", true],
      ["ШБ-5", "ШБ-5", true],
      ["ШП-1", "ШП-1", true],
    ]);
    assert.equal((await fetch(matches, { method: "POST", headers, body: "{}" })).status, 405);
    assert.equal((await fetch(`${matches}/b1`, { headers })).status, 405);

    const put = (brandId: string, body: unknown) =>
      fetch(`${matches}/${brandId}`, { method: "PUT", headers, body: JSON.stringify(body) });
    for (const body of [{}, { nomenclature: "" }, { nomenclature: 5 }]) {
      assert.equal((await put("b1", body)).status, 400, JSON.stringify(body));
    }
    // Only a name that 1C really sent can be chosen.
    assert.equal((await put("b1", { nomenclature: "Выдуманное" })).status, 400);
    assert.equal((await put("nope", { nomenclature: null })).status, 404);
    assert.deepEqual(events, []);

    // The write goes to the instance's own database although the 1C source is read-only, and it is audited.
    const saved = await put("b2", { nomenclature: "  шб-5 " });
    assert.equal(saved.status, 200);
    assert.deepEqual([...storedMatches], [["b2", "ШБ-5"]]);
    assert.deepEqual(events, ["admin.warehouse_1c_brand_match_update:warehouse_1c_brand_match:b2:ШБ-5|не задано|ШБ-5"]);
    const afterSave = await saved.json() as Warehouse1cBrandMatchesResponse;
    assert.deepEqual(afterSave.brands.find((brand) => brand.brandId === "b2"), {
      brandId: "b2", brandName: "ШБ-5", nomenclature: "ШБ-5", isAutomatic: false,
    });

    // One 1C name belongs to one brand.
    const taken = await put("b3", { nomenclature: "ШБ-5" });
    assert.equal(taken.status, 409);
    assert.match(((await taken.json()) as { error: { message: string } }).error.message, /«ШБ-5»/u);

    // A failed audit rolls the match back.
    auditFails = true;
    assert.equal((await put("b3", { nomenclature: null })).status, 500);
    assert.equal(storedMatches.has("b3"), false);
    auditFails = false;
    assert.equal((await put("b3", { nomenclature: null })).status, 200);
    assert.equal(storedMatches.get("b3"), null);
    assert.equal(events.at(-1), "admin.warehouse_1c_brand_match_update:warehouse_1c_brand_match:b3:ШП-1|не задано|Не сопоставлено");
  });

  // An instance without «Склад 1С» has neither the comparison nor the journal, whatever rights the profile lists.
  profile.activeAccess.capabilities = ["business.view_warehouse_1c", "platform.manage_warehouse_1c_brand_matches"];
  await run({ navigation: ["business.settings"] } as ServerConfig["instance"], async (baseUrl, headers) => {
    for (const path of ["/api/warehouse-1c/comparison", "/api/warehouse-1c/brand-matches", "/api/warehouse-1c/brand-matches/b1"]) {
      assert.equal((await fetch(`${baseUrl}${path}`, { headers })).status, 404, path);
    }
  });
  await run({ navigation: ["business.warehouse_1c"] } as ServerConfig["instance"], async (baseUrl, headers) => {
    assert.equal((await fetch(`${baseUrl}/api/warehouse-1c/comparison`, { headers })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/warehouse-1c/brand-matches`, { headers })).status, 200);
  });
});

test("1C stored upload is parsed again on demand", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      navigationItems: ["business.warehouse_1c"],
      capabilities: ["business.view_warehouse_1c"],
    },
  };
  const saved: Warehouse1cStockReportImport[] = [];
  const marked: unknown[] = [];
  const warehouse1c: Warehouse1cRepository = {
    isReadOnly: false,
    async recordUpload() {},
    async hasUpload() { return false; },
    async markUploadParsed(id, input) { marked.push({ id, ...input }); },
    async listUploads() { return []; },
    async readUploadFile(id) {
      return id === "upload-1"
        ? {
            fileName: "report_20260909.xlsx",
            content: buildUnknownStructureWorkbookFile(),
          }
        : undefined;
    },
    async listAccounts() { return []; },
    async listReportDates() { return []; },
    async listNomenclatures() { return []; },
    async readStockReport() { return undefined; },
    async saveStockReport(input) {
      saved.push(input);
      return {
        reportId: "report-1",
        rowCount: input.balances.length,
        isReplaced: true,
      };
    },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    warehouse1c,
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/warehouse-1c/uploads`;
  const headers = {
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const response = await fetch(`${baseUrl}/upload-1/parse`, {
      method: "POST",
      headers,
    });
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.equal(
      isRecord(payload) ? payload.reportDate : undefined,
      "2026-09-09",
    );
    assert.equal(isRecord(payload) ? payload.rows : undefined, 1);
    // Разбор идёт в момент приёма, поэтому файл со старой структурой остаётся
    // без остатков — повторный разбор берёт сохранённый оригинал.
    assert.deepEqual(saved.map((report) => report.balances), [[
      {
        nomenclature: "Шамот бокситовый 69",
        warehouse: "Центральный Склад",
        openingBalance: "0",
        closingBalance: "1257929.75",
        openingQuantity: "0",
        closingQuantity: "69.89",
      },
    ]]);
    // Запись журнала перестаёт быть неразобранной.
    assert.deepEqual(marked, [
      { id: "upload-1", reportDate: "2026-09-09", accounts: "43", rowCount: 1 },
    ]);

    // Записи без файла разбирать нечего.
    const missing = await fetch(`${baseUrl}/upload-2/parse`, {
      method: "POST",
      headers,
    });

    assert.equal(missing.status, 404);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("1C upload journal and its files open only for the warehouse tab capability", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      position: "general_director",
      positionDisplayName: "Генеральный директор",
      navigationItems: ["business.overview"],
      capabilities: ["business.view_all_statistics"],
    },
  };
  const requestedLimits: number[] = [];
  const uploadJournal: Warehouse1cUploadRecord[] = [];
  const warehouse1c: Warehouse1cRepository = {
    isReadOnly: false,
    async recordUpload(input) { uploadJournal.push(input); },
    async hasUpload() { return false; },
    async markUploadParsed() {},
    async listUploads(limit) {
      requestedLimits.push(limit);
      return [
        {
          id: "upload-1",
          receivedAt: "2026-09-08T09:20:00.000Z",
          outcome: "rejected",
          statusCode: 422,
          fileName: "report_20260908.xlsx",
          fileSize: 2048,
          hasFile: true,
          errorMessage: "В шапке отчёта нет даты.",
        },
      ];
    },
    async readUploadFile(id) {
      if (id === "upload-1") {
        return {
          fileName: "report_20260908.xlsx",
          content: Buffer.from("xlsx-bytes", "utf8"),
        };
      }

      return id === "upload-3"
        ? {
            fileName: "report_20260909.xlsx",
            content: buildUnknownStructureWorkbookFile(),
          }
        : undefined;
    },
    async listAccounts() { return []; },
    async listReportDates() { return []; },
    async listNomenclatures() { return []; },
    async readStockReport() { return undefined; },
    async saveStockReport() { throw new Error("not used"); },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    warehouse1c,
    warehouse1cReportsFolder: {
      readStatus: () => ({
        state: "ok",
        checkedAt: "2026-09-09T07:40:00.000Z",
        fileCount: 3,
      }),
    },
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/warehouse-1c`;
  const headers = {
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const forbidden = await fetch(`${baseUrl}/uploads`, { headers });
    assert.equal(forbidden.status, 403);

    profile.activeAccess.navigationItems = ["business.warehouse_1c"];
    profile.activeAccess.capabilities = ["business.view_warehouse_1c"];

    const response = await fetch(`${baseUrl}/uploads`, { headers });
    const payload = await response.json();

    assert.equal(response.status, 200);
    // Код ответа и текст ошибки видны в журнале: по ним ищут причину отказа.
    assert.deepEqual(isRecord(payload) ? payload.uploads : undefined, [
      {
        id: "upload-1",
        receivedAt: "2026-09-08T09:20:00.000Z",
        outcome: "rejected",
        statusCode: 422,
        fileName: "report_20260908.xlsx",
        fileSize: 2048,
        hasFile: true,
        errorMessage: "В шапке отчёта нет даты.",
      },
    ]);
    assert.deepEqual(requestedLimits, [50]);
    // Состояние папки отчётов приходит без пути к ней.
    assert.deepEqual(isRecord(payload) ? payload.reportsFolder : undefined, {
      state: "ok",
      checkedAt: "2026-09-09T07:40:00.000Z",
      fileCount: 3,
    });

    // Оригинал отдаётся файлом на скачивание, а не открывается в браузере.
    const file = await fetch(`${baseUrl}/uploads/upload-1/file`, { headers });

    assert.equal(file.status, 200);
    assert.match(
      file.headers.get("content-disposition") ?? "",
      /^attachment;/u,
    );
    assert.equal(await file.text(), "xlsx-bytes");

    // Запись без сохранённого файла не должна выглядеть как пустой файл.
    const missing = await fetch(`${baseUrl}/uploads/upload-2/file`, { headers });

    assert.equal(missing.status, 404);

    // Лист отдаётся как он составлен, без сведения к номенклатуре и остаткам.
    const sheet = await fetch(`${baseUrl}/uploads/upload-3/sheet`, { headers });
    const sheetPayload = await sheet.json();

    assert.equal(sheet.status, 200);
    assert.equal(
      isRecord(sheetPayload) ? sheetPayload.fileName : undefined,
      "report_20260909.xlsx",
    );
    const sheets = isRecord(sheetPayload) && Array.isArray(sheetPayload.sheets)
      ? sheetPayload.sheets
      : [];
    const firstSheet = isRecord(sheets[0]) ? sheets[0] : undefined;

    assert.equal(firstSheet?.name, "Лист_1");
    assert.equal(firstSheet?.isTruncated, false);
    // Объединения доезжают до браузера: иначе шапка разъедется по колонкам.
    assert.deepEqual(firstSheet?.merges, [
      { row: 5, column: 2, rowSpan: 1, columnSpan: 2 },
      { row: 5, column: 0, rowSpan: 2, columnSpan: 1 },
    ]);
    // Шапка новой структуры доезжает до браузера в исходном виде.
    assert.deepEqual(
      Array.isArray(firstSheet?.rows) ? firstSheet.rows[5] : undefined,
      [
        "Счет / Склад / Номенклатура", "Показатели",
        "Сальдо на начало периода", "", "Обороты за период", "",
        "Сальдо на конец периода", "",
      ],
    );
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("1C upload journal reports an unconfigured reports folder as disabled", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      navigationItems: ["business.warehouse_1c"],
      capabilities: ["business.view_warehouse_1c"],
    },
  };
  const warehouse1c: Warehouse1cRepository = {
    isReadOnly: false,
    async recordUpload() {},
    async hasUpload() { return false; },
    async markUploadParsed() {},
    async listUploads() { return []; },
    async readUploadFile() { return undefined; },
    async listAccounts() { return []; },
    async listReportDates() { return []; },
    async listNomenclatures() { return []; },
    async readStockReport() { return undefined; },
    async saveStockReport() { throw new Error("not used"); },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    warehouse1c,
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;

  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/warehouse-1c/uploads`,
      { headers: { Cookie: `${productionConfig.session.cookieName}=prod-session` } },
    );
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(isRecord(payload) ? payload.reportsFolder : undefined, {
      state: "disabled",
    });
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("read-only warehouse source serves balances and the journal without a reports folder", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      navigationItems: ["business.warehouse_1c"],
      capabilities: ["business.view_warehouse_1c"],
    },
  };
  const uploadJournal: Warehouse1cUploadRecord[] = [];
  const warehouse1c: Warehouse1cRepository = {
    isReadOnly: true,
    async recordUpload(input) { uploadJournal.push(input); },
    async hasUpload() { return false; },
    async markUploadParsed() {},
    async listUploads() { return []; },
    async readUploadFile() { return undefined; },
    async listAccounts() {
      return [{ code: "43", label: "Счёт 43 (Готовая продукция)" }];
    },
    async listReportDates() { return ["2026-08-23"]; },
    async listNomenclatures() { return []; },
    async readStockReport(input) {
      return {
        accountCode: input.accountCode,
        accountLabel: "Счёт 43 (Готовая продукция)",
        reportDate: "2026-08-23",
        fileName: "Остатки.xlsx",
        importedAt: "2026-08-23T06:30:00.000Z",
        balances: [
          {
            nomenclature: "ША-8",
            openingBalance: "12.5",
            closingBalance: "10",
            openingQuantity: "1.5",
            closingQuantity: "1",
          },
        ],
      };
    },
    async saveStockReport() {
      throw new Error("Read-only source must never be written to.");
    },
  };
  const server = createApiServer({
    config,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    warehouse1c,
    warehouse1cReportsFolder: {
      // Даже если бы папка была настроена, среда с чужой базой её состояние не отдаёт.
      readStatus: () => ({ state: "waiting" }),
    },
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const response = await fetch(
      `${baseUrl}/api/warehouse-1c/stock-balances`,
      { headers: { Cookie: `${config.session.cookieName}=prod-session` } },
    );
    const payload = await response.json();

    assert.equal(response.status, 200);
    // Клиент должен знать, что смотрит на основную базу.
    assert.equal(
      isRecord(payload) ? payload.isReadOnlySource : undefined,
      true,
    );
    assert.equal(
      isRecord(payload) && isRecord(payload.report)
        ? payload.report.reportDate
        : undefined,
      "2026-08-23",
    );

    const journal = await fetch(`${baseUrl}/api/warehouse-1c/uploads`, {
      headers: { Cookie: `${config.session.cookieName}=prod-session` },
    });
    const journalPayload = await journal.json();

    assert.equal(journal.status, 200);
    assert.equal(
      isRecord(journalPayload) ? journalPayload.isReadOnlySource : undefined,
      true,
    );
    assert.equal(
      isRecord(journalPayload) ? "reportsFolder" in journalPayload : undefined,
      false,
    );
    assert.equal(uploadJournal.length, 0);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("railway wagon section gates each stage by the position role", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      navigationItems: ["business.railway_wagons"],
      capabilities: [
        "business.view_railway_wagons",
        "business.manage_railway_wagon_orders",
      ],
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const stageCalls: unknown[] = [];
  const savedOrders: unknown[] = [];
  const order = buildRailwayOrderFixture();
  const railwayWagons: RailwayWagonsRepository = {
    async list() { return [order]; },
    async read() { return order; },
    async listCarrierOptions() { return ["ПГК"]; },
    async createOrder(input) {
      savedOrders.push(input.order);
      return order;
    },
    async correctOrder() { return { before: order, record: order }; },
    async applyStage(input) {
      stageCalls.push(input);
      return { before: order, record: order };
    },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    railwayWagons,
    railwayReference: buildRailwayReferenceFixture(),
    audit: {
      async record(event) { auditEvents.push(event); },
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/railway-wagons`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const listResponse = await fetch(baseUrl, { headers });
    const listPayload = await listResponse.json();

    assert.equal(listResponse.status, 200);
    assert.deepEqual(
      isRecord(listPayload) ? listPayload.roles : undefined,
      ["sales"],
    );
    assert.deepEqual(
      isRecord(listPayload) ? listPayload.carrierOptions : undefined,
      ["ПГК"],
    );

    const created = await fetch(baseUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        contractReference: "12/2026",
        movementDirection: "На погрузку",
        destinationStation: "Абагур-Лесной",
        requiredDate: "2026-09-20",
        wagonType: "Любой (КР или ПВ)",
        cargoLines: [
          { cargoName: "ШБ-5", etsngCode: "01000", securingMethod: "Растяжки" },
        ],
      }),
    });

    assert.equal(created.status, 201);
    // Дорога и наименование груза берутся из справочника, а не из запроса.
    const savedOrder = savedOrders[0] as {
      destinationStationRoad: string | null;
      cargoLines: { etsngName: string | null }[];
    };
    assert.equal(Reflect.get(savedOrder, "requiredDate"), "2026-09-20");
    assert.equal(Reflect.get(savedOrder, "wagonType"), "Любой (КР или ПВ)");
    assert.equal(savedOrder.destinationStationRoad, "З-Сиб");
    assert.equal(savedOrder.cargoLines[0].etsngName, "Зерновые культуры");
    assert.equal(auditEvents[0]?.action, "railway_wagon.create");

    // Право на этап решает репозиторий под блокировкой строки, поэтому маршрут
    // передаёт ему роли вызывающего как есть, вместе с разобранными полями.
    const stage = await fetch(`${baseUrl}/order-1/stage`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        stageId: "carriage_terms",
        rentCost: "120000",
        tariffCost: "85000,50",
        demurragePenalty: "3 000 руб.",
        carrier: "ПГК",
      }),
    });
    assert.equal(stage.status, 200);
    assert.equal(stageCalls.length, 1);
    assert.deepEqual(stageCalls[0], {
      orderId: "order-1",
      stageId: "carriage_terms",
      roles: ["sales"],
      fields: {
        rentCost: 120000,
        tariffCost: 85000.5,
        demurragePenalty: "3 000 руб.",
        carrier: "ПГК",
      },
      actor: {
        userId: profile.userId,
        accountId: profile.activeAccess.accountId,
        displayName: profile.displayName ?? null,
      },
    });
    assert.equal(auditEvents[1]?.action, "railway_wagon.stage");

    const unknownStage = await fetch(`${baseUrl}/order-1/stage`, {
      method: "POST",
      headers,
      body: JSON.stringify({ stageId: "нет такого этапа" }),
    });
    assert.equal(unknownStage.status, 400);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("railway wagon approval carries the decision and the location stays in the reference", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      navigationItems: ["business.railway_wagons"],
      capabilities: [
        "business.view_railway_wagons",
        "business.manage_railway_wagon_carriage",
        "business.approve_railway_wagon_logistics",
      ],
    },
  };
  const auditEvents: Parameters<AuditRepository["record"]>[0][] = [];
  const stageCalls: Record<string, unknown>[] = [];
  const order = buildRailwayOrderFixture();
  const railwayWagons: RailwayWagonsRepository = {
    async list() { return [order]; },
    async read() { return order; },
    async listCarrierOptions() { return []; },
    async createOrder() { return order; },
    async correctOrder() { return { before: order, record: order }; },
    async applyStage(input) {
      stageCalls.push(input as unknown as Record<string, unknown>);
      return { before: order, record: order };
    },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    railwayWagons,
    railwayReference: buildRailwayReferenceFixture(),
    audit: {
      async record(event) { auditEvents.push(event); },
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/railway-wagons`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const declined = await fetch(`${baseUrl}/order-1/stage`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        stageId: "logistics_approval",
        decision: "decline",
        declineComment: " Дорого, пересогласуйте тариф ",
      }),
    });

    assert.equal(declined.status, 200);
    assert.equal(stageCalls[0]?.decision, "decline");
    assert.equal(stageCalls[0]?.declineComment, "Дорого, пересогласуйте тариф");
    assert.match(String(auditEvents[0]?.summary), /отклонён/u);

    // Отклонение без комментария не сохраняется: причину возврата читает
    // сотрудник по работе с РЖД.
    const withoutComment = await fetch(`${baseUrl}/order-1/stage`, {
      method: "POST",
      headers,
      body: JSON.stringify({ stageId: "logistics_approval", decision: "decline" }),
    });
    assert.equal(withoutComment.status, 400);

    const withoutDecision = await fetch(`${baseUrl}/order-1/stage`, {
      method: "POST",
      headers,
      body: JSON.stringify({ stageId: "logistics_approval" }),
    });
    assert.equal(withoutDecision.status, 400);

    // Местонахождение приводится к справочной подписи станции.
    const dispatched = await fetch(`${baseUrl}/order-1/stage`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        stageId: "dispatch",
        expectedArrivalDate: "2026-09-15",
        currentLocation: "Абагур-Лесной",
      }),
    });
    assert.equal(dispatched.status, 200);
    assert.deepEqual(stageCalls.at(-1)?.fields, {
      expectedArrivalDate: "2026-09-15",
      currentLocation: "Абагур-Лесной",
    });
    assert.equal(stageCalls.at(-1)?.decision, undefined);

    const unknownStation = await fetch(`${baseUrl}/order-1/stage`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        stageId: "location",
        currentLocation: "Платформа без справочника",
      }),
    });
    assert.equal(unknownStation.status, 409);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("railway wagon order is refused when the station is outside the reference", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      navigationItems: ["business.railway_wagons"],
      capabilities: [
        "business.view_railway_wagons",
        "business.manage_railway_wagon_orders",
      ],
    },
  };
  const order = buildRailwayOrderFixture();
  const railwayWagons: RailwayWagonsRepository = {
    async list() { return [order]; },
    async read() { return order; },
    async listCarrierOptions() { return []; },
    async createOrder() { return order; },
    async correctOrder() { return { before: order, record: order }; },
    async applyStage() { return { before: order, record: order }; },
  };
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    railwayWagons,
    railwayReference: buildRailwayReferenceFixture(),
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api/railway-wagons`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    const unknownStation = await fetch(baseUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        contractReference: "12/2026",
        movementDirection: "На погрузку",
        destinationStation: "Станция без справочника",
        requiredDate: "2026-09-20",
        wagonType: "КР (крытый)",
        cargoLines: [{ cargoName: "ШБ-5" }],
      }),
    });
    assert.equal(unknownStation.status, 409);

    const unknownCode = await fetch(baseUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        contractReference: "12/2026",
        movementDirection: "На погрузку",
        destinationStation: "Абагур-Лесной",
        requiredDate: "2026-09-20",
        wagonType: "КР (крытый)",
        cargoLines: [{ cargoName: "ШБ-5", etsngCode: "99999" }],
      }),
    });
    assert.equal(unknownCode.status, 409);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("railway wagon section and reference stay closed without the capability", async () => {
  const profile: ServerUserProfile = {
    ...buildProductionProfile("business_owner"),
    activeAccess: {
      ...buildProductionProfile("business_owner").activeAccess,
      navigationItems: ["business.overview"],
      capabilities: ["business.view_all_statistics"],
    },
  };
  const order = buildRailwayOrderFixture();
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource,
    authService: buildAuthService({ profile }),
    railwayWagons: {
      async list() { return [order]; },
      async read() { return order; },
      async listCarrierOptions() { return []; },
      async createOrder() { return order; },
      async correctOrder() { return { before: order, record: order }; },
      async applyStage() { return { before: order, record: order }; },
    },
    railwayReference: buildRailwayReferenceFixture(),
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${address.port}`;
  const headers = {
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    assert.equal((await fetch(`${origin}/api/railway-wagons`, { headers })).status, 403);
    assert.equal(
      (await fetch(`${origin}/api/railway-reference/stations?query=Аб`, { headers })).status,
      403,
    );

    profile.activeAccess.navigationItems = ["business.railway_wagons"];
    profile.activeAccess.capabilities = ["business.view_railway_wagons"];

    const stations = await fetch(
      `${origin}/api/railway-reference/stations?query=Аб`,
      { headers },
    );
    const payload = await stations.json();

    assert.equal(stations.status, 200);
    assert.deepEqual(isRecord(payload) ? payload.stations : undefined, [
      { name: "Абагур-Лесной", road: "З-Сиб" },
    ]);

    const unknownReference = await fetch(
      `${origin}/api/railway-reference/couplings`,
      { headers },
    );
    assert.equal(unknownReference.status, 404);

    // Просмотр без роли не даёт создавать заявку.
    const forbiddenCreate = await fetch(`${origin}/api/railway-wagons`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(forbiddenCreate.status, 403);
  } finally {
    server.close();
    await once(server, "close");
  }
});

function buildRailwayOrderFixture(): RailwayWagonOrder {
  return {
    id: "order-1",
    contractReference: "12/2026",
    movementDirection: "На погрузку",
    destinationStation: "Абагур-Лесной",
    destinationStationRoad: "З-Сиб",
    requiredDate: "2026-09-20",
    wagonType: "КР (крытый)",
    rentCost: null,
    tariffCost: null,
    demurragePenalty: null,
    carrier: null,
    wagonNumber: null,
    expectedArrivalDate: null,
    currentLocation: null,
    declineComment: null,
    declineStageId: null,
    replacedByOrderId: null,
    cargoLines: [],
    createdAt: "2026-09-07T08:00:00.000Z",
    orderedAt: "2026-09-07T08:00:00.000Z",
    pricingStartedAt: null,
    logisticsApprovedAt: null,
    managerApprovedAt: null,
    specificationSignedAt: null,
    enRouteAt: null,
    atLoadingStationAt: null,
    rejectedAt: null,
    atShipperTrackAt: null,
    atLoadingAt: null,
    loadedAt: null,
    acceptedForCarriageAt: null,
    deliveredAt: null,
    unloadedAt: null,
    releasedAt: null,
  };
}

function buildRailwayReferenceFixture(): RailwayReferenceRepository {
  return {
    async searchStations() {
      return [{ name: "Абагур-Лесной", road: "З-Сиб" }];
    },
    async searchEtsngCodes() {
      return [{ code: "01000", name: "Зерновые культуры" }];
    },
    async listSecuringMethods() {
      return [{ name: "Растяжки", description: null }];
    },
    async resolveStation(name) {
      return name === "Абагур-Лесной"
        ? { name: "Абагур-Лесной", road: "З-Сиб" }
        : undefined;
    },
    async resolveEtsngCodes(codes) {
      const resolved = new Map<string, { code: string; name: string }>();
      if (codes.includes("01000")) {
        resolved.set("01000", { code: "01000", name: "Зерновые культуры" });
      }
      return resolved;
    },
    async resolveSecuringMethods(names) {
      return new Set(names.filter((name) => name === "Растяжки"));
    },
  };
}

function buildAuthService({
  loginSessionId = "prod-session",
  profile,
  onDeleteSession,
}: {
  loginSessionId?: string;
  profile: ServerUserProfile;
  onDeleteSession?: (sessionId: string) => void;
}): AuthSessionService {
  return {
    async login(credentials) {
      if (credentials.login === "bad" || credentials.password === "bad") {
        return { ok: false };
      }

      return {
        ok: true,
        session: {
          sessionId: loginSessionId,
          expiresAt: "2026-07-10T00:00:00.000Z",
          profile,
        },
      };
    },
    async readSession(sessionId) {
      if (sessionId !== loginSessionId) {
        return undefined;
      }

      return {
        sessionId,
        expiresAt: "2026-07-10T00:00:00.000Z",
        profile,
      };
    },
    async deleteSession(sessionId) {
      onDeleteSession?.(sessionId);
    },
  };
}

function buildProductionProfile(accountType: AccountType): ServerUserProfile {
  const scope = accountType === "admin"
    ? { kind: "platform" as const }
    : { kind: "organization" as const };

  return {
    userId: `prod-user-${accountType}`,
    displayName: `Production ${accountType}`,
    accountType,
    activeAccess: {
      accountId: `prod-access-${accountType}`,
      accountType,
      position:
        accountType === "admin"
          ? "administrator"
          : accountType === "business_owner"
            ? "business_owner"
            : accountType,
      positionDisplayName: accountType === "admin" ? "Администратор" : accountType,
      displayName: `Production ${accountType} access`,
      scope,
      capabilities: [...defaultCapabilitiesByAccountType[accountType]],
      navigationItems:
        accountType === "admin"
          ? ["admin.account_preview", "admin.accounts", "admin.database"]
          : accountType === "business_owner"
            ? ["business.overview", "business.dispatcher"]
            : accountType === "dispatcher"
              ? ["business.dispatcher_form"]
              : ["business.work"],
      issuedAt: "2026-07-09T00:00:00.000Z",
      expiresAt: "2026-07-10T00:00:00.000Z",
    },
    receivedAt: "2026-07-09T00:00:00.000Z",
  };
}

async function createDevSession(
  baseUrl: string,
  accountType: "admin" | "business_owner" | "worker" | "dispatcher",
) {
  const response = await fetch(`${baseUrl}/api/dev/access-session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ accountType }),
  });
  const payload = await response.json();

  if (!isRecord(payload) || typeof payload.sessionId !== "string") {
    throw new Error("Expected dev access session id.");
  }

  return payload.sessionId;
}

function readProfileAccountType(payload: unknown) {
  if (
    isRecord(payload) &&
    isRecord(payload.profile) &&
    typeof payload.profile.accountType === "string"
  ) {
    return payload.profile.accountType;
  }

  return undefined;
}

function readProfileCapabilities(payload: unknown) {
  if (
    isRecord(payload) &&
    isRecord(payload.profile) &&
    isRecord(payload.profile.activeAccess) &&
    Array.isArray(payload.profile.activeAccess.capabilities)
  ) {
    return payload.profile.activeAccess.capabilities;
  }

  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function formatScriptDateTime(value: Date) {
  return `${String(value.getDate()).padStart(2, "0")}.${String(
    value.getMonth() + 1,
  ).padStart(2, "0")}.${value.getFullYear()} ${String(
    value.getHours(),
  ).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
}


test("table layout API uses signed-in admin rights, versions and transactional audit", async () => {
  let stored: TableLayout = { tableId: "warehouse.stock", revision: 0, widths: {} };
  let inTransaction = false;
  let auditFails = false;
  const actions: string[] = [];
  const layouts: TableLayoutsRepository = {
    async read() { return [stored]; },
    async set(layout) {
      assert.equal(inTransaction, true);
      if (layout.revision !== stored.revision) throw new TableLayoutConflictError();
      const previous = stored;
      stored = { ...layout, revision: layout.revision + 1 };
      return { previous, updated: stored };
    },
  };
  const server = createApiServer({
    config, dispatcherSubmissions, referenceDataSource: emptyReferenceDataSource,
    productionBrands: passthroughProductionBrands, tableLayouts: layouts,
    audit: {
      async record(event) {
        if (event.action !== "admin.table_layout_update") return;
        assert.equal(inTransaction, true);
        if (auditFails) throw new Error("audit unavailable");
        actions.push(event.action);
        assert.equal(event.targetId, "warehouse.stock");
      },
      async listReport() { throw new Error("unused"); },
    },
    databaseTransaction: {
      async run(operation) {
        const before = stored;
        inTransaction = true;
        try { return await operation(); }
        catch (error) { stored = before; throw error; }
        finally { inTransaction = false; }
      },
    },
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const url = `${baseUrl}/api/table-layouts`;
    assert.equal((await fetch(url)).status, 401);
    const admin = await createDevSession(baseUrl, "admin");
    const worker = await createDevSession(baseUrl, "worker");
    const headers = { "Content-Type": "application/json", "X-SMB-Dev-Session": admin,
      "X-SMB-Account-Preview": "navigation:business.warehouse_1c" };
    const workerHeaders = { ...headers, "X-SMB-Dev-Session": worker, "X-SMB-Account-Preview": "position:administrator" };
    const body = JSON.stringify({ tableId: "warehouse.stock", revision: 0, widths: { nomenclature: 240 } });
    assert.equal((await fetch(url, { method: "PUT", headers: workerHeaders, body })).status, 403);
    const workerRead = await fetch(url, { headers: workerHeaders });
    assert.equal(workerRead.status, 200);
    const workerPayload: unknown = await workerRead.json();
    assert.ok(isRecord(workerPayload));
    assert.equal(workerPayload.canManage, false);
    assert.equal((await fetch(url, { method: "PUT", headers, body: JSON.stringify({ tableId: "unknown", revision: 0, widths: {} }) })).status, 400);
    assert.equal((await fetch(url, { method: "PUT", headers, body: JSON.stringify({ tableId: "admin.database", revision: 0, widths: { "field.unknown.secret": 100 } }) })).status, 400);
    assert.equal((await fetch(url, { method: "PUT", headers, body })).status, 200);
    assert.equal((await fetch(url, { method: "PUT", headers, body })).status, 409);
    assert.deepEqual(stored.widths, { nomenclature: 240 });
    assert.deepEqual(actions, ["admin.table_layout_update"]);
    auditFails = true;
    assert.equal((await fetch(url, { method: "PUT", headers, body: JSON.stringify({ ...stored, widths: {} }) })).status, 500);
    assert.deepEqual(stored.widths, { nomenclature: 240 });
    assert.equal(stored.revision, 1);
  } finally { server.close(); await once(server, "close"); }
});

test("incident places: the «Учётные записи» right adds and removes site places with audit, dispatchers get one merged dropdown", async () => {
  let stored: SiteIncidentLocation[] = [];
  let inTransaction = false;
  let auditFails = false;
  const actions: string[] = [];
  const incidentLocations: IncidentLocationsRepository = {
    async list() { return stored; },
    async create({ name, addedByDisplayName }) {
      assert.equal(inTransaction, true);
      if (stored.some((location) => location.name.toLocaleLowerCase("ru-RU") === name.toLocaleLowerCase("ru-RU"))) {
        throw new IncidentLocationAlreadyExistsError();
      }
      const created: SiteIncidentLocation = { source: "site", id: `place-${stored.length + 1}`, name, addedByDisplayName, addedAt: "2026-11-30T08:00:00.000Z" };
      stored = [...stored, created];
      return created;
    },
    async delete(id) {
      assert.equal(inTransaction, true);
      const found = stored.find((location) => location.id === id);
      stored = stored.filter((location) => location.id !== id);
      return found;
    },
  };
  let sheetFails = false;
  const referenceDataSource: DispatcherReferenceDataSource = {
    async read() {
      return sheetFails
        ? { ...(await emptyReferenceDataSource.read()), isUnavailable: true }
        : { ...(await emptyReferenceDataSource.read()), incidentLocationOptions: ["Цех №1"] };
    },
  };
  const server = createApiServer({
    config, dispatcherSubmissions, referenceDataSource, productionBrands: passthroughProductionBrands, incidentLocations,
    audit: {
      async record(event) {
        if (!event.action.startsWith("admin.incident_location")) return;
        assert.equal(inTransaction, true);
        if (auditFails) throw new Error("audit unavailable");
        actions.push(`${event.action}:${event.targetId}`);
      },
      async listReport() { throw new Error("unused"); },
    },
    databaseTransaction: {
      async run(operation) {
        const before = stored;
        inTransaction = true;
        try { return await operation(); }
        catch (error) { stored = before; throw error; }
        finally { inTransaction = false; }
      },
    },
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const locationOptions = async () => {
    const { forms } = await (await fetch(`${baseUrl}/api/dispatcher/forms`)).json() as { forms: Array<{ id: string; fields: Array<{ name: string; type: string; options?: string[] }> }> };
    const field = forms.find((form) => form.id === "incident")?.fields.find((item) => item.name === "location");
    return [field?.type, field?.options];
  };
  try {
    const url = `${baseUrl}/api/dispatcher/incident-locations`;
    assert.equal((await fetch(url)).status, 401);
    const dispatcher = { "Content-Type": "application/json", "X-SMB-Dev-Session": await createDevSession(baseUrl, "dispatcher") };
    assert.equal((await fetch(url, { headers: dispatcher })).status, 403);
    assert.equal((await fetch(url, { method: "POST", headers: dispatcher, body: JSON.stringify({ name: "Склад" }) })).status, 403);
    const admin = { "Content-Type": "application/json", "X-SMB-Dev-Session": await createDevSession(baseUrl, "admin") };
    assert.equal((await fetch(url, { method: "PUT", headers: admin })).status, 405);
    assert.deepEqual(await (await fetch(url, { headers: admin })).json(), { locations: [{ source: "google_sheets", name: "Цех №1" }] });

    const add = (body: unknown) => fetch(url, { method: "POST", headers: admin, body: JSON.stringify(body) });
    for (const body of [{}, { name: "   " }, { name: 12 }, { name: "ц".repeat(121) }]) {
      assert.equal((await add(body)).status, 400, JSON.stringify(body));
    }
    // The sheet already has the place, whatever its case and spaces.
    assert.equal((await add({ name: " цех   №1 " })).status, 409);
    const created = await add({ name: "  Склад   ГСМ " });
    assert.equal(created.status, 201);
    const createdList = await created.json() as { locations: Array<{ source: string; name: string }> };
    assert.deepEqual(createdList.locations.map(({ source, name }) => [source, name]), [["google_sheets", "Цех №1"], ["site", "Склад ГСМ"]]);
    assert.equal((await add({ name: "склад гсм" })).status, 409);
    assert.deepEqual(actions, ["admin.incident_location_create:place-1"]);
    assert.deepEqual(await locationOptions(), ["select", ["Цех №1", "Склад ГСМ"]]);
    // An unreadable book keeps the free-text place instead of a dropdown of the site's places alone.
    sheetFails = true;
    assert.deepEqual(await locationOptions(), ["text", undefined]);
    const outage = await (await fetch(url, { headers: admin })).json() as { locations: unknown[]; isSheetUnavailable?: boolean };
    assert.equal(outage.isSheetUnavailable, true);
    assert.equal(outage.locations.length, 1);
    sheetFails = false;

    assert.equal((await fetch(`${url}/place-404`, { method: "DELETE", headers: admin })).status, 404);
    assert.equal((await fetch(`${url}/place-1`, { method: "GET", headers: admin })).status, 405);
    assert.equal((await fetch(`${url}/place-1`, { method: "DELETE", headers: dispatcher })).status, 403);
    auditFails = true;
    assert.equal((await fetch(`${url}/place-1`, { method: "DELETE", headers: admin })).status, 500);
    assert.equal(stored.length, 1);
    auditFails = false;
    const removed = await fetch(`${url}/place-1`, { method: "DELETE", headers: admin });
    assert.equal(removed.status, 200);
    assert.deepEqual(await removed.json(), { locations: [{ source: "google_sheets", name: "Цех №1" }] });
    assert.deepEqual(actions, ["admin.incident_location_create:place-1", "admin.incident_location_delete:place-1"]);
    assert.deepEqual(await locationOptions(), ["select", ["Цех №1"]]);
  } finally { server.close(); await once(server, "close"); }
});

test("dispatcher equipment: the «Учётные записи» right adds, places and removes equipment with audit; forms and daily reports follow the stored list", async () => {
  let inTransaction = false;
  let auditFails = false;
  const actions: string[] = [];
  const equipment = createTestDispatcherEquipment(["Пресс №1", "Пресс №2", "Шаровая №1"], () => {
    assert.equal(inTransaction, true);
  });
  const created: DispatcherSubmission[] = [];
  const submissions: DispatcherSubmissionsRepository = {
    ...dispatcherSubmissions,
    async create(item) {
      const submission: DispatcherSubmission = {
        id: `submission-${created.length + 1}`,
        formId: item.draft.formId,
        formTitle: "Оборудование",
        payload: item.draft.payload,
        summary: item.summary,
        status: "received",
        submittedByAccountId: "dispatcher",
        submittedAt: "2026-12-05T10:00:00.000Z",
        receivedAt: "2026-12-05T10:00:00.000Z",
      };
      created.push(submission);
      return submission;
    },
    async listLatest() { return []; },
  };
  const server = createApiServer({
    config, dispatcherSubmissions: submissions, referenceDataSource: emptyReferenceDataSource,
    productionBrands: passthroughProductionBrands, dispatcherEquipment: equipment,
    audit: {
      async record(event) {
        if (!event.action.startsWith("admin.dispatcher_equipment")) return;
        assert.equal(inTransaction, true);
        if (auditFails) throw new Error("audit unavailable");
        actions.push(`${event.action}:${event.targetId}`);
      },
      async listReport() { throw new Error("unused"); },
    },
    databaseTransaction: {
      async run(operation) {
        const before = equipment.items();
        inTransaction = true;
        try { return await operation(); }
        // The in-memory list has no real transaction: a failed operation is rolled back here.
        catch (error) { equipment.restore(before); throw error; }
        finally { inTransaction = false; }
      },
    },
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const names = async (headers: Record<string, string>) =>
    ((await (await fetch(`${baseUrl}/api/dispatcher/equipment`, { headers })).json()) as { equipment: DispatcherEquipmentItem[] })
      .equipment.map((item) => item.name);
  const formOptions = async () => {
    const { forms } = await (await fetch(`${baseUrl}/api/dispatcher/forms`)).json() as { forms: Array<{ id: string; fields: Array<{ name: string; options?: string[] }> }> };
    return forms.find((form) => form.id === "equipment")?.fields.find((field) => field.name === "equipment")?.options;
  };
  try {
    const url = `${baseUrl}/api/dispatcher/equipment`;
    assert.equal((await fetch(url)).status, 401);
    const dispatcher = { "Content-Type": "application/json", "X-SMB-Dev-Session": await createDevSession(baseUrl, "dispatcher") };
    assert.equal((await fetch(url, { headers: dispatcher })).status, 403);
    assert.equal((await fetch(url, { method: "POST", headers: dispatcher, body: JSON.stringify({ name: "Пресс №3" }) })).status, 403);
    const admin = { "Content-Type": "application/json", "X-SMB-Dev-Session": await createDevSession(baseUrl, "admin") };
    assert.equal((await fetch(url, { method: "PUT", headers: admin })).status, 405);
    assert.deepEqual(await names(admin), ["Пресс №1", "Пресс №2", "Шаровая №1"]);

    const add = (body: unknown) => fetch(url, { method: "POST", headers: admin, body: JSON.stringify(body) });
    for (const body of [{}, { name: "   " }, { name: 12 }, { name: "п".repeat(121) }, { name: "Пресс №3", afterId: "" }, { name: "Пресс №3", afterId: 5 }]) {
      assert.equal((await add(body)).status, 400, JSON.stringify(body));
    }
    assert.equal((await add({ name: " пресс   №2 " })).status, 409);
    assert.equal((await add({ name: "Пресс №3", afterId: "equipment-404" })).status, 409);
    const afterPress = await add({ name: "  Пресс   №3 ", afterId: "equipment-2" });
    assert.equal(afterPress.status, 201);
    assert.deepEqual(
      ((await afterPress.json()) as { equipment: DispatcherEquipmentItem[] }).equipment.map((item) => item.name),
      ["Пресс №1", "Пресс №2", "Пресс №3", "Шаровая №1"],
    );
    assert.equal((await add({ name: "Шаровая №2" })).status, 201);
    assert.equal((await add({ name: "Бегуны №1", afterId: null })).status, 201);
    assert.deepEqual(await names(admin), ["Бегуны №1", "Пресс №1", "Пресс №2", "Пресс №3", "Шаровая №1", "Шаровая №2"]);
    assert.deepEqual(actions, [
      "admin.dispatcher_equipment_create:equipment-4",
      "admin.dispatcher_equipment_create:equipment-5",
      "admin.dispatcher_equipment_create:equipment-6",
    ]);
    assert.deepEqual(await formOptions(), ["Бегуны №1", "Пресс №1", "Пресс №2", "Пресс №3", "Шаровая №1", "Шаровая №2"]);

    // The daily report must contain exactly the stored list.
    const report = (list: readonly string[]) => fetch(`${baseUrl}/api/dispatcher/equipment-report`, {
      method: "POST",
      headers: dispatcher,
      body: JSON.stringify({ items: list.map((name) => ({ reportDate: "2026-12-05", equipment: name, productionTons: "3" })) }),
    });
    const incomplete = await report(["Бегуны №1", "Пресс №1", "Пресс №2", "Шаровая №1", "Шаровая №2"]);
    assert.equal(incomplete.status, 400);
    assert.match(((await incomplete.json()) as { error: { message: string } }).error.message, /Missing: Пресс №3/u);
    const unknown = await report(["Бегуны №1", "Пресс №1", "Пресс №2", "Пресс №3", "Шаровая №1", "Шаровая №2", "Пресс №9"]);
    assert.equal(unknown.status, 400);
    assert.equal(created.length, 0);
    assert.equal((await report(["Шаровая №2", "Пресс №3", "Бегуны №1", "Пресс №1", "Пресс №2", "Шаровая №1"])).status, 201);
    assert.equal(created.length, 6);

    assert.equal((await fetch(`${url}/equipment-404`, { method: "DELETE", headers: admin })).status, 404);
    assert.equal((await fetch(`${url}/equipment-4`, { method: "GET", headers: admin })).status, 405);
    assert.equal((await fetch(`${url}/equipment-4`, { method: "DELETE", headers: dispatcher })).status, 403);
    auditFails = true;
    assert.equal((await fetch(`${url}/equipment-4`, { method: "DELETE", headers: admin })).status, 500);
    assert.equal((await names(admin)).includes("Пресс №3"), true);
    auditFails = false;
    const removed = await fetch(`${url}/equipment-4`, { method: "DELETE", headers: admin });
    assert.equal(removed.status, 200);
    assert.deepEqual(
      ((await removed.json()) as { equipment: DispatcherEquipmentItem[] }).equipment.map((item) => item.name),
      ["Бегуны №1", "Пресс №1", "Пресс №2", "Шаровая №1", "Шаровая №2"],
    );
    assert.equal((await fetch(`${url}/equipment-4`, { method: "DELETE", headers: admin })).status, 404);
    assert.deepEqual(actions.slice(-1), ["admin.dispatcher_equipment_delete:equipment-4"]);
    // A removed item is no longer required in the daily report.
    assert.equal((await report(["Бегуны №1", "Пресс №1", "Пресс №2", "Шаровая №1", "Шаровая №2"])).status, 201);
  } finally { server.close(); await once(server, "close"); }
});

test("director endpoints authenticate and reject personnel access and forged preview from an ordinary account", async () => {
  const profile = buildProductionProfile("worker");
  profile.activeAccess.capabilities = [];
  const audit: AuditRepository = { async record() {}, async listReport() { throw new Error("unused"); } };
  const transaction: DatabaseTransactionRunner = { async run(operation) { return operation(); } };
  const repository = { registryId: "director", async list() { return []; }, async listEmployees() { return []; }, async listAssignableEmployees() { return []; }, async listByBoardAssignment() { return []; }, async listBoardAssignmentRevisions() { return []; } } as unknown as DirectorAssignmentsRepository;
  const server = createApiServer({ config: productionConfig, dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource, authService: buildAuthService({ profile }), audit, databaseTransaction: transaction,
    directorAssignments: createDirectorAssignmentsService({ repository, transaction, audit, boardAssignments: { async readById(id: string) { return id === "source" ? { id, status: "in_progress" } as BoardAssignment : undefined; } } as unknown as BoardAssignmentsRepository }),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = { Cookie: `${productionConfig.session.cookieName}=prod-session`, "Content-Type": "application/json" };
  try {
    assert.equal((await fetch(`${baseUrl}/api/director-assignments`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/director-assignments`, { headers })).status, 403);
    profile.activeAccess.capabilities = ["business.view_director_assignments"];
    assert.equal((await fetch(`${baseUrl}/api/director-assignments`, { headers })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/personnel`, { headers })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/director-assignments`, { method: "POST", headers, body: "{}" })).status, 403);
    const forged = await fetch(`${baseUrl}/api/personnel`, { method: "POST", headers: { ...headers, "x-smb-account-preview": "navigation:business.personnel" }, body: "{}" });
    assert.equal(forged.status, 403);
    assert.equal((await fetch(`${baseUrl}/api/board-assignments/source/delegations`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/board-assignments/source/delegations`, { headers })).status, 403);
    profile.activeAccess.capabilities = ["business.view_board_assignments"];
    const history = await fetch(`${baseUrl}/api/board-assignments/source/delegations`, { headers });
    assert.equal(history.status, 200);
    const historyBody: unknown = await history.json();
    assert.ok(isRecord(historyBody));
    assert.equal(historyBody.canAssign, false);
    assert.equal((await fetch(`${baseUrl}/api/board-assignments/unknown/delegations`, { headers })).status, 404);
  } finally { server.close(); await once(server, "close"); }
});

test("position API gives registry tabs sending and «Поручения» sources execution, independently of the title", async () => {
  const created: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async createPosition(input) {
      created.push(input);
      return { id: "position-mode", accountType: "business_owner", ...input, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true, isProtected: false, usageCount: 0, createdAt: "2026-09-15T00:00:00Z" };
    },
  };
  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const headers = { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId };
    const create = (body: Record<string, unknown>) => fetch(`${baseUrl}/api/admin/positions`, { method: "POST", headers, body: JSON.stringify({ displayName: "Произвольная должность", ...body }) });
    assert.equal((await create({ navigationItems: ["business.director_assignments"], directorAssignmentAccess: "manage" })).status, 201);
    assert.deepEqual(created.at(-1)?.capabilities, ["business.view_director_assignments", "business.view_director_assignment_registry", "business.manage_director_assignments"]);
    // Задача 146: the view level shows the whole registry without control.
    assert.equal((await create({ navigationItems: ["business.director_assignments"], directorAssignmentAccess: "view" })).status, 201);
    assert.deepEqual(created.at(-1)?.capabilities, ["business.view_director_assignments", "business.view_director_assignment_registry"]);
    assert.equal((await create({ navigationItems: ["business.assignments"], assignmentInboxAccess: ["director"] })).status, 201);
    assert.equal((await create({ navigationItems: ["business.director_assignments", "business.assignments"], assignmentInboxAccess: ["director"], directorAssignmentAccess: "manage" })).status, 201);
    // The tab used to mean control, so a missing level is refused instead of guessed.
    const createdCount = created.length;
    assert.equal((await create({ navigationItems: ["business.director_assignments"] })).status, 400);
    assert.equal((await create({ navigationItems: ["business.settings"], directorAssignmentAccess: "view" })).status, 400);
    assert.equal((await create({ navigationItems: ["business.director_assignments"], directorAssignmentAccess: "none" })).status, 400);
    assert.equal(created.length, createdCount);
    // Editing goes through the same validation before the repository is touched.
    const edit = (body: Record<string, unknown>) => fetch(`${baseUrl}/api/admin/positions/dispatcher`, { method: "PATCH", headers, body: JSON.stringify({ displayName: "Произвольная должность", ...body }) });
    assert.equal((await edit({ navigationItems: ["business.director_assignments"] })).status, 400);
    assert.equal((await edit({ navigationItems: ["business.director_assignments"], directorAssignmentAccess: "receive" })).status, 400);
    // The old receive modes and a tab without sources are refused.
    assert.equal((await create({ navigationItems: ["business.director_assignments"], directorAssignmentAccess: "receive" })).status, 400);
    // Задача 131: «Поручения» alone shows the controlled registers, without receiving.
    assert.equal((await create({ navigationItems: ["business.assignments"] })).status, 201);
    assert.equal((await create({ navigationItems: ["business.assignments"], assignmentInboxAccess: [] })).status, 400);
    assert.equal((await create({ navigationItems: [], assignmentInboxAccess: ["director"] })).status, 400);
    assert.equal((await create({ navigationItems: ["business.assignments"], assignmentInboxAccess: ["send"] })).status, 400);
    // Board execution may join board creation or review in one position.
    assert.equal((await create({ navigationItems: ["business.assignments", "business.board_assignments"], assignmentInboxAccess: ["board"], boardAssignmentAccess: "review" })).status, 201);
    assert.equal((await create({ navigationItems: ["business.board_assignments"], boardAssignmentAccess: "execute" })).status, 400);
    assert.equal((await create({ navigationItems: ["business.assignments"], assignmentInboxAccess: ["board"] })).status, 201);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
  assert.deepEqual(created.map(position => position.capabilities), [
    ["business.view_director_assignments", "business.view_director_assignment_registry", "business.manage_director_assignments"],
    ["business.view_director_assignments", "business.view_director_assignment_registry"],
    ["business.view_director_assignments", "business.execute_director_assignments"],
    ["business.view_director_assignments", "business.view_director_assignment_registry", "business.manage_director_assignments", "business.execute_director_assignments"],
    [],
    ["business.view_board_assignments", "business.create_board_assignments", "business.review_board_assignments", "business.execute_board_assignments"],
    ["business.view_board_assignments", "business.execute_board_assignments"],
  ]);
});

test("collegium endpoints use their own registry, capabilities and review signal recipients", async () => {
  const profile = buildProductionProfile("worker");
  profile.activeAccess.capabilities = ["business.view_director_assignments", "business.manage_director_assignments"];
  const audit: AuditRepository = { async record() {}, async listReport() { throw new Error("unused"); } };
  const transaction: DatabaseTransactionRunner = { async run(operation) { return operation(); } };
  const executor = { id: `account:${profile.userId}`, revision: 0, fullName: "Исполнитель коллегии", position: "Инженер", department: "", category: "", userId: profile.userId, active: true };
  let assignment = {
    id: "collegium-1", number: "К-1", revision: 1, kind: "Поручение", assignedOn: "2026-09-01", summary: "Подготовить справку",
    department: "", project: "", responsibleId: executor.id, responsible: executor, coExecutorIds: [], coExecutors: [],
    recurrence: "once", activeFrom: "2026-09-01", activeTo: "2026-09-01", currentOccurrenceDate: "2026-09-01",
    urgency: "", importance: "", note: "", progress: "", incomingNumber: "", sourceBoardAssignmentId: null,
    meetingDate: "2026-08-28", protocolNumber: "12", decisionNumber: "3", status: "in_progress", completedOn: "",
    comments: [], documents: [], createdAt: "2026-09-01T00:00:00Z", updatedAt: "2026-09-01T00:00:00Z", needsClarification: false, postponedUntil: "", source: null,
  } as DirectorAssignment;
  const repository = {
    registryId: "collegium",
    async list() { return [assignment]; }, async listAssignableEmployees() { return [executor]; },
    async read(id: string) { return id === assignment.id ? structuredClone(assignment) : undefined; },
    async readAssignableEmployee(id: string) { return id === executor.id ? executor : undefined; },
    async update(next: DirectorAssignment) { assignment = next; return next; },
    async listManagerUserIds() { return ["collegium-chair"]; },
  } as unknown as DirectorAssignmentsRepository;
  const deliveryTypes: string[] = [];
  const notificationSettings = {
    async listDeliveryRecipients(type: string) {
      deliveryTypes.push(type);
      return [
        { userId: "collegium-chair", position: "position-chair", email: "chair@example.com", maxUserId: "201" },
        { userId: profile.userId, position: "position-worker", email: "worker@example.com", maxUserId: "202" },
      ];
    },
  } as unknown as NotificationSettingsRepository;
  const sentEmail: string[] = [];
  const sentSubjects: string[] = [];
  const sentMax: string[] = [];
  const emailNotificationService = {
    async sendTextNotification(recipients: readonly string[], subject: string) { sentEmail.push(...recipients); sentSubjects.push(subject); },
    async sendDispatcherSubmissionNotification() {}, async sendEquipmentReportNotification() {}, async sendRefractoryReportNotification() {},
  } satisfies EmailNotificationService;
  const maxNotificationService = {
    async sendTextNotification(recipients: readonly string[]) { sentMax.push(...recipients); },
    async sendDispatcherSubmissionNotification() {}, async sendEquipmentReportNotification() {}, async sendRefractoryReportNotification() {},
  } satisfies MaxNotificationService;
  const server = createApiServer({ config: productionConfig, dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource, authService: buildAuthService({ profile }), audit, databaseTransaction: transaction,
    notificationSettings, emailNotificationService, maxNotificationService,
    collegiumAssignments: createDirectorAssignmentsService({ repository, transaction, audit, now: () => new Date("2026-09-14T10:00:00Z") }),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = { Cookie: `${productionConfig.session.cookieName}=prod-session`, "Content-Type": "application/json" };
  try {
    assert.equal((await fetch(`${baseUrl}/api/collegium-assignments`)).status, 401);
    // Director rights never open the collegium registry.
    assert.equal((await fetch(`${baseUrl}/api/collegium-assignments`, { headers })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/director-assignments`, { headers })).status, 503);
    profile.activeAccess.capabilities = ["business.view_collegium_assignments", "business.execute_collegium_assignments"];
    const list = await fetch(`${baseUrl}/api/collegium-assignments`, { headers });
    assert.equal(list.status, 200);
    const body: unknown = await list.json();
    assert.ok(isRecord(body) && Array.isArray(body.executableAssignmentIds));
    assert.deepEqual(body.executableAssignmentIds, ["collegium-1"]);
    assert.equal((await fetch(`${baseUrl}/api/collegium-assignments/collegium-1/action`, { method: "POST", headers, body: JSON.stringify({ action: "complete", comment: "Сам закрыл", revision: 1 }) })).status, 403);
    assert.equal(sentEmail.length + sentMax.length, 0);
    const submitted = await fetch(`${baseUrl}/api/collegium-assignments/collegium-1/action`, { method: "POST", headers, body: JSON.stringify({ action: "submit_for_review", comment: "Справка готова", revision: 1 }) });
    assert.equal(submitted.status, 200);
    assert.equal(assignment.status, "under_review");
    assert.deepEqual(deliveryTypes, ["collegium_assignments"]);
    assert.deepEqual(sentEmail, ["chair@example.com"]);
    assert.deepEqual(sentMax, ["201"]);
    assert.match(sentSubjects[0] ?? "", /Коллегии №К-1 передано на проверку/u);
    assert.equal((await fetch(`${baseUrl}/api/collegium-assignments/collegium-1/action`, { method: "POST", headers, body: JSON.stringify({ action: "record_progress", comment: "Ещё", revision: 2 }) })).status, 403);
    assert.equal(sentEmail.length, 1);
  } finally { server.close(); await once(server, "close"); }
});

test("position API keeps collegium and director sources separate", async () => {
  const created: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async createPosition(input) {
      created.push(input);
      return { id: "position-mode", accountType: "business_owner", ...input, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: true, isProtected: false, usageCount: 0, createdAt: "2026-09-15T00:00:00Z" };
    },
  };
  await withApiServer(async (baseUrl) => {
    const sessionId = await createDevSession(baseUrl, "admin");
    const headers = { "Content-Type": "application/json", "X-SMB-Dev-Session": sessionId };
    const create = (body: Record<string, unknown>) => fetch(`${baseUrl}/api/admin/positions`, { method: "POST", headers, body: JSON.stringify({ displayName: "Председатель Коллегии", ...body }) });
    assert.equal((await create({ navigationItems: ["business.collegium_assignments"] })).status, 201);
    assert.equal((await create({ navigationItems: ["business.collegium_assignments", "business.assignments"], assignmentInboxAccess: ["collegium", "director"] })).status, 201);
    assert.equal((await create({ navigationItems: ["business.collegium_assignments"], collegiumAssignmentAccess: "send" })).status, 400);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
  assert.deepEqual(created.map(position => position.capabilities), [
    ["business.view_collegium_assignments", "business.manage_collegium_assignments"],
    ["business.view_collegium_assignments", "business.manage_collegium_assignments", "business.execute_collegium_assignments", "business.view_director_assignments", "business.execute_director_assignments"],
  ]);
});

test("director PDF endpoint authenticates, validates revisions and streams an actual PDF", async () => {
  const profile = buildProductionProfile("worker");
  profile.activeAccess.capabilities = [];
  const assignment = {
    id: "print-1", number: "ГД-116", revision: 1, kind: "Поручение", assignedOn: "2026-09-19",
    summary: "Проверить план", project: "Производство", responsibleId: "account:worker", responsible: null,
    coExecutors: [], source: null, currentOccurrenceDate: "2026-09-30", status: "in_progress", progress: "", completedOn: "",
  };
  const audit: AuditRepository = { async record() {}, async listReport() { throw new Error("unused"); } };
  const transaction: DatabaseTransactionRunner = { async run(operation) { return operation(); } };
  const repository = { registryId: "director", async read(id: string) { return id === assignment.id ? assignment : undefined; } } as unknown as DirectorAssignmentsRepository;
  const server = createApiServer({ config: productionConfig, dispatcherSubmissions,
    referenceDataSource: emptyReferenceDataSource, authService: buildAuthService({ profile }), audit, databaseTransaction: transaction,
    directorAssignments: createDirectorAssignmentsService({ repository, transaction, audit }),
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/director-assignments/export.pdf`;
  const headers = { Cookie: `${productionConfig.session.cookieName}=prod-session`, "Content-Type": "application/json" };
  const request = { mode: "assignment", source: "current", entries: [{ id: assignment.id, revision: 1 }] };
  try {
    assert.equal((await fetch(url, { method: "POST", body: JSON.stringify(request) })).status, 401);
    assert.equal((await fetch(url, { method: "POST", headers: { ...headers, "x-smb-account-preview": "navigation:business.director_assignments" }, body: JSON.stringify(request) })).status, 403);
    profile.activeAccess.capabilities = ["business.view_director_assignments", "business.manage_director_assignments"];
    assert.equal((await fetch(url, { headers })).status, 405);
    assert.equal((await fetch(url, { method: "POST", headers, body: JSON.stringify({ ...request, entries: [] }) })).status, 400);
    assert.equal((await fetch(url, { method: "POST", headers, body: JSON.stringify({ ...request, entries: [{ id: assignment.id, revision: 2 }] }) })).status, 409);
    for (const mode of ["register", "assignment"]) {
      const response = await fetch(url, { method: "POST", headers, body: JSON.stringify({ ...request, mode }) });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "application/pdf");
      assert.match(response.headers.get("content-disposition") ?? "", /filename\*=UTF-8''/u);
      assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
    }
  } finally { server.close(); await once(server, "close"); }
});

for (const isRootAdmin of [false, true]) {
  test(`production root authority is read from the database flag (${isRootAdmin}) rather than login or client headers`, async () => {
    const profile = buildProductionProfile("admin");
    const actor = { ...adminAccount, userId: profile.userId, accessId: profile.activeAccess.accountId,
      login: isRootAdmin ? "renamed-root" : "admin", isRootAdmin };
    let changed = false;
    const repository: AccountsRepository = { ...accounts,
      async listAccounts() { return [actor, { ...adminAccount, userId: "target-user", accessId: "target-access", login: "target", isRootAdmin: false }]; },
      async setAccountProtected(input) { changed = true; return input; },
    };
    await withApiServer(async baseUrl => {
      const headers = { "Content-Type": "application/json", Cookie: `${productionConfig.session.cookieName}=prod-session`, "X-SMB-Is-Root-Admin": "true" };
      const list = await fetch(`${baseUrl}/api/admin/accounts`, { headers });
      assert.equal(list.status, 200);
      assert.equal(((await list.json()) as { canManageProtectedAccounts: boolean }).canManageProtectedAccounts, isRootAdmin);
      const mutation = await fetch(`${baseUrl}/api/admin/accounts/target-user/protection`, { method: "PATCH", headers, body: JSON.stringify({ isProtected: true }) });
      assert.equal(mutation.status, isRootAdmin ? 200 : 403);
    }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, productionConfig, buildAuthService({ profile }), repository);
    assert.equal(changed, isRootAdmin);
  });
}

test("delegated dev session cannot inherit root from a colliding production user ID", async () => {
  const repository: AccountsRepository = { ...accounts,
    async listPositions() { return [{ id: "delegated-dev", displayName: "Управление аккаунтами", accountType: "business_owner", navigationItems: ["admin.accounts"], capabilities: ["platform.manage_users", "platform.manage_access"], boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: false, isProtected: false, hasAdminRights: true, usageCount: 0, createdAt: "2026-09-23T00:00:00Z" }]; },
    async listAccounts() { return [{ ...adminAccount, userId: "dev-user-delegated-dev", isRootAdmin: true }]; },
  };
  await withApiServer(async baseUrl => {
    const sessionResponse = await fetch(`${baseUrl}/api/dev/access-session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ position: "delegated-dev" }) });
    assert.equal(sessionResponse.status, 200);
    const { sessionId } = await sessionResponse.json() as { sessionId: string };
    const response = await fetch(`${baseUrl}/api/admin/accounts`, { headers: { "X-SMB-Dev-Session": sessionId } });
    assert.equal(response.status, 200);
    assert.equal((await response.json() as { canManageProtectedAccounts: boolean }).canManageProtectedAccounts, false);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("concrete account preview uses live target identity, permissions and administrator audit", async () => {
  const { createAuditRepository } = await import("../repositories/auditRepository.js");
  const actor = buildProductionProfile("admin");
  const target: Awaited<ReturnType<AccountsRepository["listAccounts"]>>[number] = {
    ...adminAccount, accessId: "target-access", userId: "target-user", login: "target", userDisplayName: "Получатель",
    accountType: "worker", capabilities: ["business.view_director_assignments", "business.execute_director_assignments"], navigationItems: ["business.assignments"],
  };
  const rootAccount = { ...adminAccount, userId: actor.userId, accessId: actor.activeAccess.accountId, isRootAdmin: true };
  const accountRepository: AccountsRepository = { ...accounts, async listAccounts() { return [rootAccount, target]; } };
  const auditRows: unknown[][] = [];
  const audit = createAuditRepository({ async query(_sql: string, values: unknown[]) { auditRows.push(values); return [[], []]; } } as unknown as Parameters<typeof createAuditRepository>[0]);
  const transaction: DatabaseTransactionRunner = { async run(operation) { return operation(); } };
  const assignment = {
    id: "own-task", revision: 1, number: "1", summary: "Личное поручение", responsibleId: "account:target-user",
    responsible: { id: "account:target-user", userId: target.userId, active: true, fullName: target.userDisplayName },
    coExecutors: [], comments: [], documents: [], status: "in_progress", needsClarification: false,
    assignedOn: "2026-09-01", currentOccurrenceDate: "2026-09-24", activeFrom: "2026-09-24", activeTo: "2026-09-24", recurrence: "once", progress: "", completedOn: "",
  };
  const repository = {
    registryId: "director",
    async list() { return [assignment]; }, async listAssignableEmployees() { return [assignment.responsible]; },
    async readAssignableEmployee() { return assignment.responsible; }, async read() { return assignment; },
    async update(record: typeof assignment) { Object.assign(assignment, record); return assignment; },
  } as unknown as DirectorAssignmentsRepository;
  const server = createApiServer({ config: productionConfig, dispatcherSubmissions, referenceDataSource: emptyReferenceDataSource,
    accounts: accountRepository, authService: buildAuthService({ profile: actor }), audit, databaseTransaction: transaction,
    directorAssignments: createDirectorAssignmentsService({ repository, audit, transaction, now: () => new Date("2026-09-24T10:00:00Z") }),
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = { Cookie: `${productionConfig.session.cookieName}=prod-session`, "X-SMB-Account-Preview": "account:target-access", "Content-Type": "application/json" };
  try {
    const profileResponse = await fetch(`${url}/api/access/profile`, { headers });
    assert.equal(profileResponse.status, 200);
    const payload = await profileResponse.json() as { profile: ServerUserProfile };
    assert.equal(payload.profile.userId, target.userId);
    assert.deepEqual(payload.profile.activeAccess.capabilities, target.capabilities);
    assert.equal((await fetch(`${url}/api/admin/accounts`, { headers })).status, 403);
    const list = await (await fetch(`${url}/api/director-assignments`, { headers })).json() as { ownAssignmentIds: string[] };
    assert.deepEqual(list.ownAssignmentIds, [assignment.id]);
    const changed = await fetch(`${url}/api/director-assignments/${assignment.id}/action`, { method: "POST", headers, body: JSON.stringify({ action: "record_progress", revision: 1, comment: "Проверено администратором" }) });
    assert.equal(changed.status, 200);
    assert.equal(auditRows.at(-1)?.[1], actor.userId);
    assert.match(String(auditRows.at(-1)?.[10]), /target-user/u);
    assert.equal(assignment.comments.length, 1);
    target.capabilities = [];
    assert.equal((await fetch(`${url}/api/director-assignments`, { headers })).status, 403);
    target.userStatus = "suspended";
    assert.equal((await fetch(`${url}/api/access/profile`, { headers })).status, 403);
    target.userStatus = "active";
    assert.equal((await fetch(`${url}/api/access/profile`, { headers: { ...headers, "X-SMB-Account-Preview": "account:missing" } })).status, 403);
    // A delegated «Предпросмотр» (not root) may act as an unprotected account,
    // without the target's administrative sections or platform capabilities...
    rootAccount.isRootAdmin = false;
    target.navigationItems = ["business.assignments", "admin.database"];
    target.capabilities = ["business.view_director_assignments", "platform.manage_analytics_database"];
    const delegated = await fetch(`${url}/api/access/profile`, { headers });
    assert.equal(delegated.status, 200);
    const delegatedProfile = ((await delegated.json()) as { profile: ServerUserProfile }).profile;
    assert.deepEqual(delegatedProfile.activeAccess.navigationItems, ["business.assignments"]);
    assert.deepEqual(delegatedProfile.activeAccess.capabilities, ["business.view_director_assignments"]);
    // ...but never as a protected account or the root admin.
    target.isProtected = true;
    assert.equal((await fetch(`${url}/api/access/profile`, { headers })).status, 403);
    target.isProtected = false;
    target.isRootAdmin = true;
    assert.equal((await fetch(`${url}/api/access/profile`, { headers })).status, 403);
    target.isRootAdmin = false;
    rootAccount.isRootAdmin = true;
    actor.activeAccess.navigationItems = ["business.director_assignments"];
    assert.equal((await fetch(`${url}/api/access/profile`, { headers })).status, 403);
    const original = await (await fetch(`${url}/api/access/profile`, { headers: { Cookie: headers.Cookie } })).json() as { profile: ServerUserProfile };
    assert.equal(original.profile.userId, actor.userId);
  } finally { server.close(); await once(server, "close"); }
});

test("a delegated dev preview cannot inherit impersonation from a colliding production root ID", async () => {
  const repository: AccountsRepository = { ...accounts,
    async listPositions() { return [{ id: "delegated-preview", displayName: "Предпросмотр", accountType: "business_owner", navigationItems: ["admin.account_preview"], capabilities: [], boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: false, isProtected: false, hasAdminRights: false, usageCount: 0, createdAt: "2026-09-24T00:00:00Z" }]; },
    async listAccounts() { return [{ ...adminAccount, userId: "dev-user-delegated-preview", isRootAdmin: true }]; },
  };
  await withApiServer(async baseUrl => {
    const session = await fetch(`${baseUrl}/api/dev/access-session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ position: "delegated-preview" }) });
    assert.equal(session.status, 200);
    const { sessionId } = await session.json() as { sessionId: string };
    const response = await fetch(`${baseUrl}/api/access/profile`, { headers: { "X-SMB-Dev-Session": sessionId, "X-SMB-Account-Preview": "account:access-id" } });
    assert.equal(response.status, 403);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

test("access profile shows the initiatives section to a temporary role holder without the tab", async () => {
  const base = buildProductionProfile("business_owner");
  const profile: ServerUserProfile = {
    ...base,
    activeAccess: {
      ...base.activeAccess,
      navigationItems: base.activeAccess.navigationItems.filter((item) => item !== "business.collegium_initiatives"),
    },
  };
  let failure: Error | undefined;
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    initiativeModules: {
      collegium: {
        initiatives: {
          async hasAssignedInitiatives() {
            if (failure !== undefined) throw failure;
            return true;
          },
        } as unknown as CollegiumInitiativesService,
      },
    },
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: {
      async run(operation) { return operation(); },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = { Cookie: `${productionConfig.session.cookieName}=prod-session` };
  const readItems = async () => {
    const response = await fetch(`${baseUrl}/api/access/profile`, { headers });
    assert.equal(response.status, 200);
    return ((await response.json()) as { profile: ServerUserProfile }).profile.activeAccess.navigationItems;
  };
  try {
    assert.ok((await readItems()).includes("business.collegium_initiatives"));
    // A module failure never breaks loading the profile.
    failure = new Error("db down");
    assert.ok(!(await readItems()).includes("business.collegium_initiatives"));
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("collegium initiatives API routes requests and maps module errors", async () => {
  const profile = buildProductionProfile("business_owner");
  const calls: string[] = [];
  const collegiumInitiatives = {
    async list() {
      calls.push("list");
      return { initiatives: [], people: [], reference: { direction: [], effect_type: [] }, permissions: { canView: true, canParticipate: false, canManage: false, canApprove: false } };
    },
    async read(_profile: ServerUserProfile, id: string) {
      calls.push(`read:${id}`);
      throw new CollegiumInitiativeError("Инициатива недоступна.", 404);
    },
    async create(_profile: ServerUserProfile, body: unknown) {
      calls.push(`create:${JSON.stringify(body)}`);
      throw new CollegiumInitiativeError("Создавать инициативы может участник Коллегии.", 403);
    },
    async update(_profile: ServerUserProfile, id: string) {
      calls.push(`update:${id}`);
      if (id === "locked") throw Object.assign(new Error("Deadlock found"), { code: "ER_LOCK_DEADLOCK" });
      throw new CollegiumInitiativeError("Инициатива уже изменена. Обновите карточку.", 409);
    },
    async prepareFileUpload(_profile: ServerUserProfile, id: string, fileName: string | null) {
      calls.push(`prepare:${id}:${fileName}`);
      if (id === "foreign") throw new CollegiumInitiativeError("Прикладывать материалы к этой инициативе нельзя.", 403);
      return fileName ?? "";
    },
    async addFile(_profile: ServerUserProfile, id: string, fileName: string, content: Buffer) {
      calls.push(`add:${id}:${fileName}:${content.length}`);
      return { id: "file-1", kind: "file", label: fileName, fileName, fileType: "pdf", sizeBytes: content.length, createdByDisplayName: "x", createdAt: "2026-10-05T09:00:00.000Z" };
    },
    async assignRoles(_profile: ServerUserProfile, id: string) {
      calls.push(`roles:${id}`);
      return { id };
    },
    async recordConclusion(_profile: ServerUserProfile, id: string) {
      calls.push(`conclusion:${id}`);
      return { id };
    },
    async recordEffectFact(_profile: ServerUserProfile, id: string, effectId: string) {
      calls.push(`fact:${id}:${effectId}`);
      return { id };
    },
    async recordEffectVerdict(_profile: ServerUserProfile, id: string, effectId: string) {
      calls.push(`verdict:${id}:${effectId}`);
      throw new CollegiumInitiativeError("Факт изменён. Обновите карточку и проверьте новую версию.", 409);
    },
    async boardReport(_profile: ServerUserProfile, quarter: string | null) {
      calls.push(`board-report:${quarter}`);
      if (quarter === "bad") throw new CollegiumInitiativeError("Квартал указывается как ГГГГ-QN, например 2026-Q4.");
      return {
        quarter: "2026-Q4", from: "2026-10-01", to: "2026-12-31", generatedOn: "2026-10-06", asOf: "2026-10-06",
        total: 0, approved: 0, implemented: 0, rejected: 0, suspended: 0, plannedEffect: "0.00", confirmedEffect: "0.00",
        keyImplemented: [], deviations: [], boardDecisions: [], keyRisks: [], overdueAssignments: [],
      };
    },
    async saveEffectGroup(_profile: ServerUserProfile, body: { members?: unknown[] }) {
      calls.push(`group:${body.members?.length ?? 0}`);
      if (body.members?.length === 3) throw Object.assign(new Error("Duplicate entry"), { code: "ER_DUP_ENTRY" });
      return { groupId: "g-1" };
    },
    async recordEffectGroupFact(_profile: ServerUserProfile, groupId: string) {
      calls.push(`group-fact:${groupId}`);
      return { groupId };
    },
    async savePassport(_profile: ServerUserProfile, id: string, body: unknown) {
      calls.push(`passport:${id}:${Buffer.byteLength(JSON.stringify(body)) > 100_000 ? "large" : "small"}`);
      return { id };
    },
    async dashboard() {
      calls.push("dashboard");
      return buildCollegiumDashboard({
        today: "2026-10-05", initiatives: [], meetings: [], assignments: [],
        reference: { direction: [], effect_type: [], risk_level: [], site: [], kpi: [] },
      });
    },
    async exportRegistry(_profile: ServerUserProfile, filters: unknown) {
      calls.push(`export:${JSON.stringify(filters)}`);
      return { initiatives: [], name: () => "", overdueIds: new Set<string>() };
    },
    async readFile(_profile: ServerUserProfile, id: string, attachmentId: string) {
      calls.push(`read-file:${id}:${attachmentId}`);
      return { fileName: "Расчёт эффекта.pdf", contentType: "application/pdf", content: Buffer.from("%PDF-1.7") };
    },
  } as unknown as CollegiumInitiativesService;
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    initiativeModules: { collegium: { initiatives: collegiumInitiatives, settings: {
      async read() {
        calls.push("settings:read");
        throw new CollegiumInitiativeError("Настройки Коллегии доступны секретарю и председателю.", 403);
      },
      async updateSettings(_profile: ServerUserProfile, body: unknown) {
        calls.push(`settings:update:${JSON.stringify(body)}`);
        throw new CollegiumInitiativeError("Настройки уже изменены. Обновите страницу.", 409);
      },
      async createReference(_profile: ServerUserProfile, body: unknown) {
        calls.push(`reference:create:${JSON.stringify(body)}`);
        return { direction: [], effect_type: [], risk_level: [], site: [], kpi: [] };
      },
      async updateReference(_profile: ServerUserProfile, kind: string, code: string, body: unknown) {
        calls.push(`reference:update:${kind}:${code}:${JSON.stringify(body)}`);
        return { direction: [], effect_type: [], risk_level: [], site: [], kpi: [] };
      },
    } as unknown as CollegiumSettingsService } },
    audit: {
      async record() {},
      async listReport() { throw new Error("not used"); },
    },
    databaseTransaction: {
      async run(operation) { return operation(); },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };

  try {
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives`, { headers })).status, 200);
    const created = await fetch(`${baseUrl}/api/collegium-initiatives`, {
      method: "POST", headers, body: JSON.stringify({ card: { title: "Идея" } }),
    });
    assert.equal(created.status, 403);
    assert.equal(((await created.json()) as { error: { code: string } }).error.code, "access_denied");
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/abc-1`, { headers })).status, 404);
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/abc-1`, {
      method: "PATCH", headers, body: JSON.stringify({ card: {}, revision: 1 }),
    })).status, 409);
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/abc-1`, { method: "DELETE", headers })).status, 405);
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/a/b`, { headers })).status, 404);
    assert.deepEqual(calls, ["list", 'create:{"card":{"title":"Идея"}}', "read:abc-1", "update:abc-1"]);
    // A concurrent write is a conflict, not a server failure.
    const locked = await fetch(`${baseUrl}/api/collegium-initiatives/locked`, {
      method: "PATCH", headers, body: JSON.stringify({ card: {}, revision: 1 }),
    });
    assert.equal(locked.status, 409);
    assert.doesNotMatch(JSON.stringify(await locked.json()), /Deadlock/u);
    calls.length = 0;

    const xlsx = await fetch(`${baseUrl}/api/collegium-initiatives/export.xlsx?stage=implementation`, { headers });
    assert.equal(xlsx.status, 200);
    assert.equal(xlsx.headers.get("content-type"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.equal(Buffer.from(await xlsx.arrayBuffer()).subarray(0, 2).toString("latin1"), "PK");
    const pdf = await fetch(`${baseUrl}/api/collegium-initiatives/export.pdf`, { headers });
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/export.xlsx?stage=all`, { headers })).status, 400);
    assert.deepEqual(calls, ['export:{"stage":"implementation"}', "export:{}"]);
    calls.length = 0;

    const dashboard = await fetch(`${baseUrl}/api/collegium-initiatives/dashboard`, { headers });
    assert.equal(dashboard.status, 200);
    assert.equal((await dashboard.json() as { dashboard: { plannedEffect: string } }).dashboard.plannedEffect, "0.00");
    const summary = await fetch(`${baseUrl}/api/collegium-initiatives/dashboard.pdf`, { headers });
    assert.equal(summary.headers.get("content-type"), "application/pdf");
    assert.deepEqual(calls, ["dashboard", "dashboard"]);
    calls.length = 0;

    for (const path of ["roles", "verification", "effects/main/fact"]) {
      assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/abc-1/${path}`, { method: "POST", headers, body: "{}" })).status, 200);
    }
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/abc-1/effects/main/verdict`, { method: "POST", headers, body: "{}" })).status, 409);
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/abc-1/effects/main/resolve`, { method: "POST", headers, body: "{}" })).status, 405);
    assert.deepEqual(calls, ["roles:abc-1", "conclusion:abc-1", "fact:abc-1:main", "verdict:abc-1:main"]);
    calls.length = 0;

    const boardPdf = await fetch(`${baseUrl}/api/collegium-initiatives/board-report.pdf?quarter=2026-Q4`, { headers });
    assert.equal(boardPdf.headers.get("content-type"), "application/pdf");
    const boardXlsx = await fetch(`${baseUrl}/api/collegium-initiatives/board-report.xlsx`, { headers });
    assert.equal(Buffer.from(await boardXlsx.arrayBuffer()).subarray(0, 2).toString("latin1"), "PK");
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/board-report.pdf?quarter=bad`, { headers })).status, 400);
    assert.deepEqual(calls, ["board-report:2026-Q4", "board-report:null", "board-report:bad"]);
    calls.length = 0;

    const put = (members: unknown[]) => fetch(`${baseUrl}/api/collegium-effect-groups`, { method: "PUT", headers, body: JSON.stringify({ members }) });
    assert.equal((await put([1, 2])).status, 200);
    // A race on the unique (initiative, effect) key is a conflict, not a server error.
    assert.equal((await put([1, 2, 3])).status, 409);
    assert.equal((await fetch(`${baseUrl}/api/collegium-effect-groups/g-1/fact`, { method: "POST", headers, body: "{}" })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/collegium-effect-groups/g-1`, { headers })).status, 404);
    assert.deepEqual(calls, ["group:2", "group:3", "group-fact:g-1"]);
    calls.length = 0;

    // The passport has its own body budget above the common 100 KB.
    const largePassport = JSON.stringify({ revision: 2, passport: { alternatives: "а".repeat(60_000) } });
    assert.equal((await fetch(`${baseUrl}/api/collegium-initiatives/abc-1/passport`, {
      method: "PUT", headers, body: largePassport,
    })).status, 200);
    const oversizedPassport = await fetch(`${baseUrl}/api/collegium-initiatives/abc-1/passport`, {
      method: "PUT", headers, body: JSON.stringify({ passport: { alternatives: "а".repeat(250_000) } }),
    });
    assert.equal(oversizedPassport.status, 413);
    assert.deepEqual(calls, ["passport:abc-1:large"]);
    calls.length = 0;

    assert.equal((await fetch(`${baseUrl}/api/collegium-settings`, { headers })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/collegium-settings`, {
      method: "PUT", headers, body: JSON.stringify({ revision: 1 }),
    })).status, 409);
    assert.equal((await fetch(`${baseUrl}/api/collegium-settings/reference`, {
      method: "POST", headers, body: JSON.stringify({ kind: "site", label: "Цех 1" }),
    })).status, 201);
    assert.equal((await fetch(`${baseUrl}/api/collegium-settings/reference/risk_level/high`, {
      method: "PATCH", headers, body: JSON.stringify({ move: "up" }),
    })).status, 200);
    assert.equal((await fetch(`${baseUrl}/api/collegium-settings/reference/Bad/x`, { method: "PATCH", headers, body: "{}" })).status, 404);
    assert.deepEqual(calls, [
      "settings:read",
      'settings:update:{"revision":1}',
      'reference:create:{"kind":"site","label":"Цех 1"}',
      'reference:update:risk_level:high:{"move":"up"}',
    ]);
    calls.length = 0;

    const binaryHeaders = { Cookie: headers.Cookie, "Content-Type": "application/octet-stream" };
    const denied = await fetch(`${baseUrl}/api/collegium-initiatives/foreign/attachments?fileName=a.pdf`, {
      method: "POST", headers: binaryHeaders, body: Buffer.from("%PDF-1.7"),
    });
    assert.equal(denied.status, 403);
    const tooLarge = await fetch(`${baseUrl}/api/collegium-initiatives/abc-1/attachments?fileName=a.pdf`, {
      method: "POST", headers: binaryHeaders, body: Buffer.alloc(10 * 1024 * 1024 + 1),
    });
    assert.equal(tooLarge.status, 413);
    const uploaded = await fetch(`${baseUrl}/api/collegium-initiatives/abc-1/attachments?fileName=a.pdf`, {
      method: "POST", headers: binaryHeaders, body: Buffer.from("%PDF-1.7"),
    });
    assert.equal(uploaded.status, 201);
    // Rejected uploads never reach the write.
    assert.deepEqual(calls, [
      "prepare:foreign:a.pdf",
      "prepare:abc-1:a.pdf",
      "prepare:abc-1:a.pdf",
      "add:abc-1:a.pdf:8",
    ]);

    const download = await fetch(`${baseUrl}/api/collegium-initiatives/abc-1/attachments/file-1`, { headers });
    assert.equal(download.status, 200);
    assert.equal(download.headers.get("content-type"), "application/pdf");
    assert.equal(download.headers.get("x-content-type-options"), "nosniff");
    assert.match(download.headers.get("content-disposition") ?? "", /^attachment; filename="attachment\.pdf"; /u);
    assert.match(download.headers.get("content-disposition") ?? "", /filename\*=UTF-8''%D0%A0/u);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("collegium meetings API routes every meeting action to the service", async () => {
  const profile = buildProductionProfile("business_owner");
  const calls: string[] = [];
  const meeting = { id: "m-1" };
  const record = (name: string) => async (..._args: unknown[]) => {
    calls.push(name);
    return meeting;
  };
  const collegiumMeetings = {
    list: record("list"),
    create: record("create"),
    read: record("read"),
    updateDetails: record("update"),
    addItem: record("add-item"),
    removeItem: record("remove"),
    startDiscussion: record("discussion"),
    setDecision: record("decision"),
    generateProtocol: record("protocol-draft"),
    updateProtocol: record("protocol-update"),
    approveProtocol: async () => {
      calls.push("approve");
      throw new CollegiumInitiativeError("Протокол утверждает председатель Коллегии.", 403);
    },
    cancel: record("cancel"),
  } as unknown as CollegiumMeetingsService;
  const server = createApiServer({
    config: productionConfig,
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    initiativeModules: { collegium: { meetings: collegiumMeetings } },
    audit: { async record() {}, async listReport() { throw new Error("not used"); } },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/collegium-meetings`;
  const headers = {
    "Content-Type": "application/json",
    Cookie: `${productionConfig.session.cookieName}=prod-session`,
  };
  const send = (path: string, method = "POST") =>
    fetch(`${baseUrl}${path}`, { method, headers, ...(method === "GET" || method === "DELETE" ? {} : { body: "{}" }) });

  try {
    assert.equal((await fetch(baseUrl)).status, 401);
    const statuses = [
      (await send("", "GET")).status,
      (await send("")).status,
      (await send("/m-1", "GET")).status,
      (await send("/m-1", "PATCH")).status,
      (await send("/m-1/items")).status,
      (await send("/m-1/items/i-1/remove")).status,
      (await send("/m-1/items/i-1/discussion")).status,
      (await send("/m-1/items/i-1/decision")).status,
      (await send("/m-1/protocol/draft")).status,
      (await send("/m-1/protocol", "PATCH")).status,
      (await send("/m-1/protocol/approve")).status,
      (await send("/m-1/cancel")).status,
      (await send("/m-1/items/i-1/delete")).status,
      (await send("/m-1/protocol", "DELETE")).status,
    ];
    assert.deepEqual(statuses, [200, 201, 200, 200, 200, 200, 200, 200, 200, 200, 403, 200, 404, 405]);
    assert.deepEqual(calls, [
      "list", "create", "read", "update", "add-item", "remove", "discussion",
      "decision", "protocol-draft", "protocol-update", "approve", "cancel",
    ]);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("another organization's instance has no NMOU sections in profiles, catalogs or API (задача 147)", async () => {
  const instanceConfig: ServerConfig = {
    ...config,
    instance: { navigation: ["business.assignments", "business.director_assignments", "business.board_assignments", "business.collegium_assignments", "business.settings", "business.user_actions"] },
  };
  const created: Parameters<AccountsRepository["createPosition"]>[0][] = [];
  const repository: AccountsRepository = {
    ...accounts,
    async createPosition(input) {
      created.push(input);
      return { id: "position-instance", accountType: "business_owner", ...input, boardAssignmentAccess: "none", railwayWagonAccess: "none", assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", showOverviewVisitors: false, isProtected: false, usageCount: 0, createdAt: "2026-11-12T00:00:00Z" };
    },
  };
  await withApiServer(async (baseUrl) => {
    // A stored position still lists «Обзор» and «Диспетчерская»: the session gets neither them nor their rights.
    const owner = { "X-SMB-Dev-Session": await createDevSession(baseUrl, "business_owner") };
    const { profile } = await (await fetch(`${baseUrl}/api/access/profile`, { headers: owner })).json() as { profile: ServerUserProfile };
    for (const absent of ["business.overview", "business.dispatcher", "business.work"] as const) {
      assert.equal(profile.activeAccess.navigationItems.includes(absent), false, absent);
    }
    for (const absent of ["business.view_all_statistics", "business.view_dispatcher_feed", "business.submit_forms"] as const) {
      assert.equal(profile.activeAccess.capabilities.includes(absent), false, absent);
    }
    // The API of an absent module answers as a missing address, before any right is checked.
    for (const path of ["/api/business/overview", "/api/dispatcher/submissions", "/api/laboratory/results", "/api/laboratory/product-brands", "/api/refractory-wagons", "/api/railway-wagons", "/api/manager-initiatives", "/api/manager-initiative-meetings", "/api/manager-initiative-settings", "/api/manager-initiative-effect-groups/x", "/api/collegium-initiatives"]) {
      assert.equal((await fetch(`${baseUrl}${path}`, { headers: owner })).status, 404, path);
    }

    const admin = { "Content-Type": "application/json", "X-SMB-Dev-Session": await createDevSession(baseUrl, "admin") };
    const order = await (await fetch(`${baseUrl}/api/navigation-order`, { headers: admin })).json() as { navigationOrder: string[] };
    assert.deepEqual(order.navigationOrder, ["business.assignments", "business.director_assignments", "business.board_assignments", "business.collegium_assignments",
      "business.settings", "business.user_actions", "admin.account_preview", "admin.accounts", "admin.navigation", "admin.user_actions", "admin.database"]);

    const create = (body: Record<string, unknown>) => fetch(`${baseUrl}/api/admin/positions`, { method: "POST", headers: admin, body: JSON.stringify({ displayName: "Должность", ...body }) });
    for (const absent of ["business.laboratory_results", "business.railway_wagons", "business.refractory_shop", "business.overview", "business.production"]) {
      assert.equal((await create({ navigationItems: [absent, "business.settings"] })).status, 400, absent);
    }
    assert.equal(created.length, 0);
    assert.equal((await create({ navigationItems: ["business.settings", "business.assignments"], assignmentInboxAccess: ["director"] })).status, 201);
    const matrix = (navigationItem: string) => fetch(`${baseUrl}/api/admin/positions/navigation-access`, { method: "PUT", headers: admin, body: JSON.stringify({ navigationItem, positionIds: ["dispatcher"], enabled: true }) });
    assert.equal((await matrix("business.railway_wagons")).status, 400);

    const positions = await (await fetch(`${baseUrl}/api/admin/positions`, { headers: admin })).json() as { positions: Array<{ navigationItems: string[] }> };
    assert.equal(positions.positions.some(({ navigationItems }) => navigationItems.some((item) => ["business.dispatcher", "business.dispatcher_form", "business.overview"].includes(item))), false);

    // Not even the administrator's preview right reads an absent module.
    for (const path of ["/api/business/overview", "/api/laboratory/results", "/api/admin/database/imports/dispatcher/preview"]) {
      assert.equal((await fetch(`${baseUrl}${path}`, { headers: admin })).status, 404, path);
    }
    // Incident places belong to the dispatcher module: no right and no address without it.
    const adminProfile = await (await fetch(`${baseUrl}/api/access/profile`, { headers: admin })).json() as { profile: ServerUserProfile };
    assert.equal(adminProfile.profile.activeAccess.capabilities.includes("platform.manage_incident_locations"), false);
    assert.equal((await fetch(`${baseUrl}/api/dispatcher/incident-locations`, { headers: admin })).status, 404);
    // «БД» keeps no dispatcher records where there are no dispatcher sections.
    assert.deepEqual((await (await fetch(`${baseUrl}/api/admin/database`, { headers: admin })).json() as { tables: unknown[] }).tables, []);
    assert.equal((await fetch(`${baseUrl}/api/admin/database/tables/dispatcher_submissions/rows`, { headers: admin })).status, 404);
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, instanceConfig, undefined, repository);

  // The unrestricted NMOU instance is unchanged.
  await withApiServer(async (baseUrl) => {
    const owner = { "X-SMB-Dev-Session": await createDevSession(baseUrl, "business_owner") };
    const { profile } = await (await fetch(`${baseUrl}/api/access/profile`, { headers: owner })).json() as { profile: ServerUserProfile };
    assert.ok(profile.activeAccess.navigationItems.includes("business.overview"));
    const admin = { "X-SMB-Dev-Session": await createDevSession(baseUrl, "admin") };
    assert.equal((await (await fetch(`${baseUrl}/api/navigation-order`, { headers: admin })).json() as { navigationOrder: string[] }).navigationOrder.length, 27);
    assert.equal((await (await fetch(`${baseUrl}/api/admin/database`, { headers: admin })).json() as { tables: unknown[] }).tables.length, 1);
    const adminProfile = await (await fetch(`${baseUrl}/api/access/profile`, { headers: admin })).json() as { profile: ServerUserProfile };
    assert.ok(adminProfile.profile.activeAccess.capabilities.includes("platform.manage_incident_locations"));
  }, dispatcherSubmissions, emptyReferenceDataSource, undefined, undefined, adminDatabase, config, undefined, repository);
});

type InitiativeContourHarness = {
  modules: InitiativeModules;
  settingsCalls: string[];
};

/** Real initiative, meeting and settings services of both contours over memory storage; the settings repository records its reads. */
function buildInitiativeModules(contours: readonly InitiativeContourId[] = ["collegium", "managers"]): InitiativeContourHarness {
  const settingsCalls: string[] = [];
  const modules: InitiativeModules = {};
  for (const contourId of contours) {
    const memory = createCollegiumMemoryRepository({
      contourId,
      reference: { direction: [], effect_type: [], risk_level: [], site: [], kpi: [] },
      people: [{ id: "account:prod-user-business_owner", displayName: "Production business_owner", position: "Участник", hasInitiativesTab: true }],
    });
    const shared = {
      repository: memory.repository,
      transaction: { async run<T>(operation: () => Promise<T>) { return operation(); } },
      audit: { async record() {}, async listReport() { throw new Error("not used"); } },
      now: () => new Date("2026-10-05T09:00:00.000Z"),
    };
    modules[contourId] = {
      initiatives: createCollegiumInitiativesService(shared),
      meetings: createCollegiumMeetingsService(shared),
      settings: createCollegiumSettingsService({
        repository: {
          contourId,
          async listReference() { return { direction: [], effect_type: [], risk_level: [], site: [], kpi: [] }; },
          async readSettings() {
            settingsCalls.push(`${contourId}:read`);
            return { oneTimeCostThreshold: "", capexThreshold: "", paybackNormMonths: "", discountRatePercent: "", criticalImportance: [], revision: 1, updatedByDisplayName: "", updatedAt: "" };
          },
        } as never,
        transaction: shared.transaction,
        audit: shared.audit,
      }),
    };
  }
  return { modules, settingsCalls };
}

function buildInitiativeProfile(contourId: InitiativeContourId, level: "view" | "participant" | "secretary" | "chair"): ServerUserProfile {
  const profile = buildProductionProfile("business_owner");
  profile.activeAccess.capabilities = resolveInitiativeCapabilities(contourId, level);
  profile.activeAccess.navigationItems = [initiativeContours[contourId].navigationItem];
  return profile;
}

async function withInitiativeApi(
  profile: ServerUserProfile,
  initiativeModules: InitiativeModules | undefined,
  run: (call: (path: string, init?: RequestInit) => Promise<Response>) => Promise<void>,
  instanceNavigation?: ServerConfig["instance"],
) {
  const server = createApiServer({
    config: { ...productionConfig, ...(instanceNavigation === undefined ? {} : { instance: instanceNavigation }) },
    dispatcherSubmissions,
    authService: buildAuthService({ profile }),
    ...(initiativeModules === undefined ? {} : { initiativeModules }),
    audit: { async record() {}, async listReport() { throw new Error("not used"); } },
    databaseTransaction: { async run(operation) { return operation(); } },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const headers = { "Content-Type": "application/json", Cookie: `${productionConfig.session.cookieName}=prod-session` };
  try {
    await run((path, init) => fetch(`${baseUrl}${path}`, { ...init, headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) } }));
  } finally {
    server.close();
    await once(server, "close");
  }
}

test("manager initiatives routes serve the managers module; a collegium-only account gets 403 and the other way round (задача 153)", async () => {
  const { modules, settingsCalls } = buildInitiativeModules();
  const messageOf = async (response: Response) => ((await response.json()) as { error: { message: string } }).error.message;

  await withInitiativeApi(buildInitiativeProfile("managers", "chair"), modules, async (call) => {
    const created = await call("/api/manager-initiatives", { method: "POST", body: JSON.stringify({ card: { title: "Идея Управленцев" } }) });
    assert.equal(created.status, 201);
    const { initiative } = await created.json() as { initiative: { id: string; number: string } };
    assert.match(initiative.number, /^ИУ-2026-0001$/u);
    const list = await (await call("/api/manager-initiatives")).json() as { initiatives: Array<{ id: string }>; permissions: { canApprove: boolean } };
    assert.deepEqual(list.initiatives.map(({ id }) => id), [initiative.id]);
    assert.equal(list.permissions.canApprove, true);
    assert.equal((await call(`/api/manager-initiatives/${initiative.id}`)).status, 200);
    const meeting = await call("/api/manager-initiative-meetings", {
      method: "POST",
      body: JSON.stringify({ meetingDate: "2026-10-12", meetingTime: "10:00", format: "mixed", location: "", participantIds: [], absentIds: [], quorumNote: "" }),
    });
    assert.equal(meeting.status, 201);
    assert.equal(((await meeting.json()) as { meeting: { number: string } }).meeting.number, "УЗ-2026-01");
    assert.equal((await call("/api/manager-initiative-settings")).status, 200);
    assert.deepEqual(settingsCalls, ["managers:read"]);
    // Exports name the managers; the contour's data never answers on the collegium paths.
    const xlsx = await call("/api/manager-initiatives/export.xlsx");
    assert.equal(xlsx.status, 200);
    assert.match(decodeURIComponent(xlsx.headers.get("content-disposition") ?? ""), /Реестр инициатив Управленцев\.xlsx/u);
    assert.match(decodeURIComponent((await call("/api/manager-initiatives/dashboard.pdf")).headers.get("content-disposition") ?? ""), /Сводка инициатив Управленцев\.pdf/u);
    assert.equal((await call("/api/manager-initiative-effect-groups/g/unknown")).status, 404);
    // The capabilities of the managers contour open nothing in the collegium contour.
    for (const path of ["/api/collegium-initiatives", "/api/collegium-meetings", "/api/collegium-settings"]) {
      const response = await call(path);
      assert.equal(response.status, 403, path);
    }
    assert.match(await messageOf(await call("/api/collegium-initiatives")), /Инициативы Коллегии недоступны\./u);
  });

  await withInitiativeApi(buildInitiativeProfile("collegium", "chair"), modules, async (call) => {
    assert.equal((await call("/api/collegium-initiatives")).status, 200);
    for (const path of ["/api/manager-initiatives", "/api/manager-initiative-meetings", "/api/manager-initiative-settings"]) {
      const response = await call(path);
      assert.equal(response.status, 403, path);
      // The initiatives and meetings services name the section; the settings service names the settings.
      assert.match(await messageOf(response), /Управленцев (недоступны|доступны секретарю)/u, path);
    }
    assert.equal((await call("/api/manager-initiatives", { method: "POST", body: JSON.stringify({ card: { title: "x" } }) })).status, 403);
    // The list of the managers contour never shows what the collegium contour holds.
    const list = await (await call("/api/collegium-initiatives")).json() as { initiatives: unknown[] };
    assert.equal(list.initiatives.length, 0);
  });
});

test("a contour without a module answers as an unavailable module", async () => {
  const { modules } = buildInitiativeModules(["collegium"]);
  await withInitiativeApi(buildInitiativeProfile("managers", "chair"), modules, async (call) => {
    for (const path of ["/api/manager-initiatives", "/api/manager-initiative-meetings", "/api/manager-initiative-settings", "/api/manager-initiative-effect-groups"]) {
      assert.equal((await call(path)).status, 503, path);
    }
  });
  await withInitiativeApi(buildInitiativeProfile("managers", "chair"), undefined, async (call) => {
    assert.equal((await call("/api/manager-initiatives")).status, 503);
  });
});

test("an instance without the managers section has no managers API; a collegium-only instance keeps its own (задача 153)", async () => {
  const { modules } = buildInitiativeModules();
  const collegiumOnly = { navigation: ["business.collegium_initiatives" as const] };
  await withInitiativeApi(buildInitiativeProfile("collegium", "chair"), modules, async (call) => {
    assert.equal((await call("/api/collegium-initiatives")).status, 200);
    for (const path of ["/api/manager-initiatives", "/api/manager-initiative-meetings", "/api/manager-initiative-settings", "/api/manager-initiative-effect-groups"]) {
      assert.equal((await call(path)).status, 404, path);
    }
  }, collegiumOnly);
  await withInitiativeApi(buildInitiativeProfile("managers", "chair"), modules, async (call) => {
    assert.equal((await call("/api/manager-initiatives")).status, 200);
    assert.equal((await call("/api/collegium-initiatives")).status, 404);
  }, { navigation: ["business.manager_initiatives" as const] });
});

test("access profile adds the section of the contour where the account holds a temporary role, per contour (задача 153)", async () => {
  const base = buildProductionProfile("business_owner");
  const profile: ServerUserProfile = { ...base, activeAccess: { ...base.activeAccess, navigationItems: ["business.overview"] } };
  const holdsRole = (contourId: InitiativeContourId, fails = false) => ({
    initiatives: { async hasAssignedInitiatives() { if (fails) throw new Error("db down"); return contourId === "managers"; } } as unknown as CollegiumInitiativesService,
  });
  const readItems = async (modules: InitiativeModules) => {
    let items: string[] = [];
    await withInitiativeApi(profile, modules, async (call) => {
      items = ((await (await call("/api/access/profile")).json()) as { profile: ServerUserProfile }).profile.activeAccess.navigationItems;
    });
    return items;
  };
  // A role in the managers contour adds only the managers section.
  const items = await readItems({ collegium: holdsRole("collegium"), managers: holdsRole("managers") });
  assert.ok(items.includes("business.manager_initiatives"));
  assert.ok(!items.includes("business.collegium_initiatives"));
  // A failing contour never breaks the profile or the other contour.
  const survived = await readItems({ collegium: holdsRole("collegium", true), managers: holdsRole("managers") });
  assert.ok(survived.includes("business.manager_initiatives"));
  assert.ok(!(await readItems({ managers: holdsRole("collegium") })).includes("business.manager_initiatives"));
});


test("product warehouse: roles of the regulation gate output, reservations and warehouse actions; changes are audited in their transaction and notify after it (задача 161)", async () => {
  const sessionProfile = (userId: string, capabilities: ServerUserProfile["activeAccess"]["capabilities"], navigationItems: ServerUserProfile["activeAccess"]["navigationItems"] = ["business.product_warehouse"]): ServerUserProfile => {
    const profile = buildProductionProfile("business_owner");
    return {
      ...profile,
      userId,
      displayName: `Сотрудник ${userId}`,
      activeAccess: { ...profile.activeAccess, accountId: `access-${userId}`, capabilities, navigationItems },
    };
  };
  const view = "business.view_product_warehouse" as const;
  const profiles = new Map<string, ServerUserProfile>([
    ["viewer", sessionProfile("viewer", [view])],
    ["otk", sessionProfile("otk", [view, "business.enter_product_warehouse_output"])],
    ["sales", sessionProfile("sales", [view, "business.reserve_product_warehouse"])],
    ["director", sessionProfile("director", [view, "business.reserve_product_warehouse_all"])],
    ["store", sessionProfile("store", [view, "business.process_product_warehouse_reservations"])],
    ["stranger", sessionProfile("stranger", [], ["business.settings"])],
  ]);
  const authService: AuthSessionService = {
    async login() { return { ok: false }; },
    async readSession(sessionId) {
      const profile = profiles.get(sessionId);
      return profile === undefined ? undefined : { sessionId, expiresAt: "2099-01-01T00:00:00.000Z", profile };
    },
    async deleteSession() {},
  };

  const item: ProductWarehouseItem = {
    id: "item-1", productBrand: "ШСУ-35", normativeDocument: "ГОСТ 390-96", stockPieces: 100,
    reservedPieces: 0, pendingPieces: 0, availablePieces: 100, releaseDate: "2026-12-01", chamotte: "ШГР-35",
    mechanicalDamage: "Нет", hasMeltdowns: false, mechanicalStrength: "35", piecesPerPallet: 240,
    palletWeight: "1.25", storageLocation: "", createdByDisplayName: "ОТК", createdAt: "2026-12-09T08:00:00.000Z",
    updatedByDisplayName: "ОТК", updatedAt: "2026-12-09T08:00:00.000Z",
  };
  const reservation: ProductWarehouseReservation = {
    id: "reservation-1", itemId: "item-1", companyId: "company-1", companyName: "ООО «Огнеупор»",
    productBrand: "ШСУ-35", normativeDocument: "ГОСТ 390-96", releaseDate: "2026-12-01", quantityPieces: 40,
    shippedPieces: 0, remainingPieces: 40, status: "pending", requestNumber: "З-17", desiredShipmentDate: null,
    isUrgent: true, comment: "", isOwn: true, requestedByDisplayName: "Менеджер",
    requestedAt: "2026-12-09T08:00:00.000Z", submittedAt: "2026-12-09T08:00:00.000Z", isResubmitted: false,
    decidedByDisplayName: null, decidedAt: null, decisionComment: "", cancelRequestedByDisplayName: null,
    cancelRequestedAt: null, cancelRequestComment: "", closedByDisplayName: null, closedAt: null,
  };
  const movement: ProductWarehouseMovement = {
    id: "movement-1", itemId: "item-1", kind: "shipment", changePieces: -10, stockAfterPieces: 90,
    reservationId: "reservation-1", companyName: "ООО «Огнеупор»", reservationRemainingPieces: 30,
    documentNumber: "ТН-1", documentDate: "2026-12-09", comment: "", productBrand: "ШСУ-35",
    normativeDocument: "ГОСТ 390-96", releaseDate: "2026-12-01", createdByDisplayName: "Кладовщик",
    createdAt: "2026-12-09T09:00:00.000Z",
  };
  const record = (patch: Partial<ProductWarehouseReservation> = {}) => ({
    reservation: { ...reservation, ...patch },
    requestedByUserId: "sales",
  });
  let inTransaction = false;
  let auditFails = false;
  const calls: string[] = [];
  const audited: string[] = [];
  const sent: string[] = [];
  const texts: string[] = [];
  const inside = (call: string) => {
    assert.equal(inTransaction, true, call);
    calls.push(call);
  };
  const repository: ProductWarehouseRepository = {
    async read(viewer) {
      calls.push(`read:${viewer.userId}:${viewer.dealsVisibility}`);
      return { items: [item], reservations: [reservation], companies: [{ id: "company-1", name: "ООО «Огнеупор»" }], movements: [movement] };
    },
    async listBrandOptions() { return [{ name: "ШСУ-35", normativeDocument: "ГОСТ 390-96" }]; },
    async listWarehouseUserIds() { return ["store"]; },
    async createItem({ item: created, stockPieces, actor }) {
      inside(`create:${created.productBrand}:${stockPieces}:${actor.userId}`);
      return { item: { ...item, id: "item-2", productBrand: created.productBrand }, movement: { ...movement, kind: "receipt" } };
    },
    async updateItem({ id, item: next }) {
      if (id === "missing") throw new ProductWarehouseItemNotFoundError();
      if (next.productBrand !== item.productBrand) throw new ProductWarehouseConflictError("Марку, норматив и дату выпуска нельзя менять.");
      inside(`update:${id}:${next.mechanicalDamage}`);
      return { before: item, after: { ...item, mechanicalDamage: next.mechanicalDamage } };
    },
    async moveItem({ id, storageLocation, actor }) {
      if (id === "missing") throw new ProductWarehouseItemNotFoundError();
      inside(`move:${id}:${storageLocation ?? ""}:${actor.userId}`);
      return { before: item, after: { ...item, storageLocation: storageLocation ?? "" } };
    },
    async correctStock({ id, correction }) {
      if (correction.changePieces < -60) throw new ProductWarehouseConflictError("Остаток не может стать меньше забронированного: 40 шт.");
      inside(`correct:${id}:${correction.changePieces}:${correction.comment}`);
      return { item, movement: { ...movement, kind: "correction", changePieces: correction.changePieces } };
    },
    async createReservations({ request, actor }) {
      inside(`reserve:${request.lines.map((line) => `${line.itemId}=${line.quantityPieces}`).join(",")}:${request.companyName}:${actor.userId}`);
      return { records: [record()], isNewCompany: true };
    },
    async resubmitReservation({ id, resubmission }) {
      inside(`resubmit:${id}:${resubmission.quantityPieces}`);
      return { previousDecisionComment: "мало", record: record({ isResubmitted: true }), isNewCompany: false };
    },
    async cancelReservation({ id, actor }) {
      if (actor.userId !== "sales") throw new ProductWarehouseForbiddenError("Отозвать или отменить можно только свою заявку.");
      inside(`cancel:${id}`);
      return { record: record({ status: "confirmed", cancelRequestedAt: "2026-12-09T10:00:00.000Z" }), outcome: "cancel_requested" };
    },
    async decideReservation({ id, decision, comment }) {
      inside(`decide:${id}:${decision}:${comment ?? ""}`);
      return record({ status: decision === "confirm" ? "confirmed" : "rejected", decisionComment: comment ?? "" });
    },
    async confirmReservations({ ids, actor }) {
      if (ids.includes("taken")) {
        throw new ProductWarehouseConflictError("ШСУ-35, выпуск 01.12.2026: Решение по этой заявке уже принято. Обновите список.");
      }
      if (ids.includes("short")) {
        throw new ProductWarehouseShortageError({ reservationId: "short", quantityPieces: 450, availablePieces: 380 });
      }
      inside(`confirm:${ids.join(",")}:${actor.userId}`);
      return ids.map((id) => record({ id, status: "confirmed", decidedByDisplayName: "Кладовщик" }));
    },
    async decideCancellation({ id, decision, comment }) {
      inside(`cancellation:${id}:${decision}:${comment ?? ""}`);
      return decision === "confirm"
        ? record({ status: "cancelled" })
        : record({ status: "confirmed", decisionComment: comment ?? "" });
    },
    async shipReservation({ id, shipment }) {
      inside(`ship:${id}:${shipment.quantityPieces}:${shipment.documentNumber}`);
      return { record: record({ status: "partially_shipped", shippedPieces: 10, remainingPieces: 30 }), movement };
    },
    async shipReservations({ shipment: { lines, documentNumber }, actor }) {
      if (lines.some(({ quantityPieces }) => quantityPieces > 40)) {
        throw new ProductWarehouseConflictError("ШСУ-35, выпуск 01.12.2026: Отгрузить можно не больше остатка брони: 40 шт.");
      }
      inside(`ship-client:${lines.map((line) => `${line.reservationId}=${line.quantityPieces}`).join(",")}:${documentNumber}:${actor.userId}`);
      return lines.map(({ reservationId, quantityPieces }) => ({
        record: record({
          id: reservationId, shippedPieces: quantityPieces, remainingPieces: 40 - quantityPieces,
          status: quantityPieces === 40 ? "closed" : "partially_shipped",
        }),
        movement: { ...movement, reservationId, changePieces: -quantityPieces },
      }));
    },
  };
  const notificationSettings = {
    async listDeliveryRecipients(type: string) {
      assert.equal(type, "product_warehouse");
      return [
        { userId: "store", position: "storekeeper", email: "store@example.com" },
        { userId: "sales", position: "sales", maxUserId: "701" },
        { userId: "viewer", position: "viewer", email: "viewer@example.com" },
      ];
    },
  } as unknown as NotificationSettingsRepository;
  const emailNotificationService = {
    async sendTextNotification(recipients: readonly string[], subject: string) {
      assert.equal(inTransaction, false, "notifications go after the commit");
      if (recipients.length > 0) sent.push(`email:${recipients.join(",")}:${subject}`);
    },
    async sendDispatcherSubmissionNotification() {},
    async sendEquipmentReportNotification() {},
    async sendRefractoryReportNotification() {},
  } satisfies EmailNotificationService;
  const maxNotificationService = {
    async sendTextNotification(recipients: readonly string[], text: string) {
      if (recipients.length > 0) sent.push(`max:${recipients.join(",")}:${text.split("\n")[0]}`);
      texts.push(text);
    },
    async sendDispatcherSubmissionNotification() {},
    async sendEquipmentReportNotification() {},
    async sendRefractoryReportNotification() {},
  } satisfies MaxNotificationService;
  const server = createApiServer({
    config: productionConfig, dispatcherSubmissions, referenceDataSource: emptyReferenceDataSource, authService,
    productWarehouse: repository,
    notificationSettings,
    emailNotificationService,
    maxNotificationService,
    productionBrands: {
      async list() { return ["ШСУ-35"]; },
      async resolveReferences(references) {
        const missing = references.find((reference) => reference.label.toLocaleLowerCase("ru-RU") !== "шсу-35");
        return missing === undefined
          ? { ok: true, references: references.map((reference) => ({ ...reference, label: "ШСУ-35" })) }
          : { ok: false, missing };
      },
    },
    audit: {
      async record(event) {
        assert.equal(inTransaction, true);
        if (auditFails) throw new Error("audit unavailable");
        audited.push(`${event.action}:${event.targetId}`);
      },
      async listReport() { throw new Error("unused"); },
    },
    databaseTransaction: {
      async run(operation) {
        inTransaction = true;
        try { return await operation(); } finally { inTransaction = false; }
      },
    },
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/product-warehouse`;
  const send = (session: string | undefined, path: string, method = "GET", body?: unknown) => fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(session === undefined ? {} : { Cookie: `${productionConfig.session.cookieName}=${session}` }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const characteristics = {
    productBrand: "шсу-35", normativeDocument: "ГОСТ 390-96", releaseDate: "2026-12-01",
    chamotte: "ШГР-35", mechanicalDamage: "Нет", hasMeltdowns: false, mechanicalStrength: "35",
    piecesPerPallet: "240", palletWeight: "1,25",
  };
  const output = { ...characteristics, stockPieces: "100" };
  const reservationRequest = { companyName: "ООО «Огнеупор»", isUrgent: true, lines: [{ itemId: "item-1", quantityPieces: "40" }] };
  const shipment = { quantityPieces: "10", documentNumber: "ТН-1", documentDate: "2026-12-09", comment: "" };
  const clientShipment = {
    lines: [{ reservationId: "reservation-2", quantityPieces: "40" }, { reservationId: "reservation-3", quantityPieces: "15" }],
    documentNumber: "ТН-2",
    documentDate: "2026-12-22",
  };
  try {
    assert.equal((await send(undefined, "")).status, 401);
    assert.equal((await send("stranger", "")).status, 403);

    const viewerBody = await (await send("viewer", "")).json() as ProductWarehouseResponse;
    assert.deepEqual([viewerBody.roles, viewerBody.dealsVisibility, viewerBody.brandOptions], [[], "all", []]);
    assert.equal(viewerBody.movements[0]?.id, "movement-1");
    // The NMOU instance keeps chamotte: the state says so and an output without it is refused.
    assert.equal(viewerBody.chamotteEnabled, true);
    assert.ok(calls.includes("read:viewer:all"));
    for (const [path, method, body] of [
      ["/items", "POST", output],
      ["/items/item-1", "PATCH", characteristics],
      ["/items/item-1/corrections", "POST", { changePieces: "-1", comment: "бой" }],
      ["/items/item-1/storage-location", "PATCH", { storageLocation: "Склад 1" }],
      ["/reservations", "POST", reservationRequest],
      ["/reservations/reservation-1/resubmit", "POST", { companyName: "ООО", quantityPieces: "1" }],
      ["/reservations/reservation-1/cancel", "POST", {}],
      ["/reservations/reservation-1/decision", "POST", { decision: "confirm" }],
      ["/reservations/confirmations", "POST", { reservationIds: ["reservation-1"] }],
      ["/reservations/reservation-1/cancellation", "POST", { decision: "confirm" }],
      ["/reservations/reservation-1/shipments", "POST", shipment],
      ["/reservations/shipments", "POST", clientShipment],
    ] as const) {
      assert.equal((await send("viewer", path, method, body)).status, 403, `${method} ${path}`);
    }
    assert.equal((await send("viewer", "", "POST", {})).status, 405);
    assert.equal((await send("viewer", "/items", "GET")).status, 405);
    assert.equal((await send("viewer", "/items/item-1", "DELETE")).status, 405);
    assert.equal((await send("viewer", "/reservations/reservation-1/ship", "POST", {})).status, 404);
    assert.equal((await send("viewer", "/unknown")).status, 404);

    // ОТК: output with its quantity, characteristics, corrections.
    const otkState = await (await send("otk", "")).json() as ProductWarehouseResponse;
    assert.deepEqual(otkState.roles, ["output"]);
    assert.equal(otkState.brandOptions.length, 1);
    assert.equal((await send("otk", "/items", "POST", { ...output, chamotte: "ШГР-40" })).status, 400);
    assert.equal((await send("otk", "/items", "POST", characteristics)).status, 400);
    const unknownBrand = await send("otk", "/items", "POST", { ...output, productBrand: "Нет такой" });
    assert.equal(unknownBrand.status, 400);
    assert.match(((await unknownBrand.json()) as { error: { message: string } }).error.message, /Журнал марок/u);
    assert.equal((await send("otk", "/items", "POST", output)).status, 201);
    // The brand is stored as the journal writes it, not as typed.
    assert.ok(calls.includes("create:ШСУ-35:100:otk"));
    assert.equal((await send("otk", "/items/item-1", "PATCH", output)).status, 400);
    assert.equal((await send("otk", "/items/missing", "PATCH", characteristics)).status, 404);
    assert.equal((await send("otk", "/items/item-1", "PATCH", { ...characteristics, mechanicalDamage: "Сколы" })).status, 200);
    assert.equal((await send("otk", "/items/item-1/corrections", "POST", { changePieces: "-5", comment: " " })).status, 400);
    assert.equal((await send("otk", "/items/item-1/corrections", "POST", { changePieces: "-61", comment: "бой" })).status, 409);
    assert.equal((await send("otk", "/items/item-1/corrections", "POST", { changePieces: "-5", comment: "бой" })).status, 200);
    assert.equal((await send("otk", "/reservations", "POST", reservationRequest)).status, 403);

    // A sales manager alone sees own deals; the warehouse is notified of a new request after the commit.
    const salesState = await (await send("sales", "")).json() as ProductWarehouseResponse;
    assert.equal(salesState.dealsVisibility, "own");
    assert.ok(calls.includes("read:sales:own"));
    assert.equal((await send("sales", "/reservations", "POST", { ...reservationRequest, companyName: " " })).status, 400);
    assert.equal((await send("sales", "/reservations", "POST", reservationRequest)).status, 201);
    assert.ok(calls.includes("reserve:item-1=40:ООО «Огнеупор»:sales"));
    assert.deepEqual(sent.splice(0), ["email:store@example.com:Новая заявка на бронирование — срочно: ООО «Огнеупор»"]);
    assert.equal((await send("sales", "/reservations/reservation-1/decision", "POST", { decision: "confirm" })).status, 403);
    assert.equal((await send("sales", "/reservations/confirmations", "POST", { reservationIds: ["reservation-1"] })).status, 403);
    assert.equal((await send("sales", "/items/item-1/corrections", "POST", { changePieces: "1", comment: "x" })).status, 403);

    // The general director reserves too and sees every deal, but confirms nothing.
    assert.equal((await (await send("director", "")).json() as ProductWarehouseResponse).dealsVisibility, "all");
    assert.equal((await send("director", "/reservations", "POST", reservationRequest)).status, 201);
    sent.splice(0);
    assert.equal((await send("director", "/reservations/reservation-1/decision", "POST", { decision: "confirm" })).status, 403);
    // Only the author cancels; the repository refuses another user.
    assert.equal((await send("director", "/reservations/reservation-1/cancel", "POST", {})).status, 403);

    // The warehouse confirms or rejects (with a comment); the author is notified.
    assert.equal((await send("store", "/reservations", "POST", reservationRequest)).status, 403);
    assert.equal((await send("store", "/reservations/reservation-1/decision", "POST", { decision: "reject" })).status, 400);
    assert.equal((await send("store", "/reservations/reservation-1/decision", "POST", { decision: "reject", comment: "мало" })).status, 200);
    assert.deepEqual(sent.splice(0), ["max:701:Склад отклонил заявку на бронирование. Исправьте её и при необходимости отправьте повторно."]);
    assert.equal((await send("sales", "/reservations/reservation-1/resubmit", "POST", { companyName: "ООО", quantityPieces: "30" })).status, 200);
    assert.deepEqual(sent.splice(0), ["email:store@example.com:Исправленная заявка на бронирование отправлена повторно — срочно: ООО «Огнеупор»"]);
    assert.equal((await send("store", "/reservations/reservation-1/decision", "POST", { decision: "confirm" })).status, 200);
    assert.deepEqual(sent.splice(0), ["max:701:Склад подтвердил бронь: количество забронировано за клиентом."]);
    // «Подтвердить выбранные»: ticked reservations in one request, one message to the author per client.
    assert.equal((await send("store", "/reservations/confirmations", "GET")).status, 405);
    assert.equal((await send("store", "/reservations/confirmations", "POST", { reservationIds: [] })).status, 400);
    assert.equal((await send("store", "/reservations/confirmations", "POST", { reservationIds: ["reservation-2", "reservation-2"] })).status, 400);
    const taken = await send("store", "/reservations/confirmations", "POST", { reservationIds: ["reservation-2", "taken"] });
    assert.equal(taken.status, 409);
    assert.match(((await taken.json()) as { error: { message: string } }).error.message, /^ШСУ-35, выпуск 01\.12\.2026: /u);
    assert.equal((await send("store", "/reservations/confirmations", "POST", { reservationIds: ["reservation-2", "reservation-3"] })).status, 200);
    assert.ok(calls.includes("confirm:reservation-2,reservation-3:store"));
    assert.deepEqual(sent.splice(0), ["max:701:Склад подтвердил брони: количество забронировано за клиентом."]);
    // Not enough free stock: the answer names the request and the numbers for «Отклонить с комментарием».
    const short = await send("store", "/reservations/confirmations", "POST", { reservationIds: ["reservation-2", "short"] });
    assert.equal(short.status, 409);
    assert.deepEqual(((await short.json()) as { error: { shortage?: unknown } }).error.shortage, {
      reservationId: "short", quantityPieces: 450, availablePieces: 380,
    });
    assert.equal((await send("store", "/reservations/reservation-1/shipments", "POST", { ...shipment, documentNumber: "" })).status, 400);
    assert.equal((await send("store", "/reservations/reservation-1/shipments", "POST", shipment)).status, 200);
    assert.ok(calls.includes("ship:reservation-1:10:ТН-1"));
    assert.deepEqual(sent.splice(0), ["max:701:Склад отгрузил часть брони, остаток брони сохраняется за клиентом."]);
    // Shipment in the client card: one document for several reservations, one message to the author.
    assert.equal((await send("sales", "/reservations/shipments", "POST", clientShipment)).status, 403);
    assert.equal((await send("store", "/reservations/shipments", "GET")).status, 405);
    assert.equal((await send("store", "/reservations/shipments", "POST", { ...clientShipment, documentNumber: " " })).status, 400);
    const tooMuch = await send("store", "/reservations/shipments", "POST", {
      ...clientShipment, lines: [{ reservationId: "reservation-2", quantityPieces: "41" }],
    });
    assert.equal(tooMuch.status, 409);
    assert.equal("shortage" in ((await tooMuch.json()) as { error: object }).error, false);
    assert.deepEqual(sent, []);
    assert.equal((await send("store", "/reservations/shipments", "POST", clientShipment)).status, 200);
    assert.ok(calls.includes("ship-client:reservation-2=40,reservation-3=15:ТН-2:store"));
    assert.deepEqual(sent.splice(0), ["max:701:Склад отгрузил продукцию по броням клиента."]);
    assert.match(texts.at(-1) ?? "", /отгружено 40 шт\., бронь закрыта\n.*отгружено 15 шт\., остаток брони 25 шт\./u);
    // The warehouse sets where the item is stored; its other characteristics stay with OTK.
    assert.equal((await send("otk", "/items/item-1/storage-location", "PATCH", { storageLocation: "Склад 1" })).status, 403);
    assert.equal((await send("store", "/items/item-1", "PATCH", characteristics)).status, 403);
    assert.equal((await send("store", "/items/item-1/storage-location", "PATCH", { storageLocation: "С".repeat(121) })).status, 400);
    assert.equal((await send("store", "/items/missing/storage-location", "PATCH", { storageLocation: "Склад 1" })).status, 404);
    assert.equal((await send("store", "/items/item-1/storage-location", "PATCH", { storageLocation: " Склад 1 " })).status, 200);
    assert.ok(calls.includes("move:item-1:Склад 1:store"));
    assert.equal((await send("sales", "/reservations/reservation-1/cancel", "POST", { comment: "перенос" })).status, 200);
    assert.deepEqual(sent.splice(0), ["email:store@example.com:Запрошена отмена брони: ООО «Огнеупор»"]);
    assert.equal((await send("store", "/reservations/reservation-1/cancellation", "POST", {})).status, 400);
    assert.equal((await send("store", "/reservations/reservation-1/cancellation", "POST", { decision: "reject" })).status, 400);
    assert.equal((await send("store", "/reservations/reservation-1/cancellation", "POST", { decision: "reject", comment: "загружено" })).status, 200);
    assert.deepEqual(sent.splice(0), ["max:701:Склад не подтвердил отмену брони: бронь действует."]);
    assert.equal((await send("store", "/reservations/reservation-1/cancellation", "POST", { decision: "confirm" })).status, 200);
    assert.deepEqual(sent.splice(0), ["max:701:Склад подтвердил отмену брони, неотгруженное количество вернулось в доступный остаток."]);
    assert.equal((await send("store", "/items/item-1/corrections", "POST", { changePieces: "+2", comment: "пересчёт" })).status, 200);

    assert.deepEqual(audited, [
      "product_warehouse.item_create:item-2",
      "product_warehouse.item_update:item-1",
      "product_warehouse.stock_correct:item-1",
      "product_warehouse.reservation_create:reservation-1",
      "product_warehouse.reservation_create:reservation-1",
      "product_warehouse.reservation_reject:reservation-1",
      "product_warehouse.reservation_resubmit:reservation-1",
      "product_warehouse.reservation_confirm:reservation-1",
      "product_warehouse.reservation_confirm:reservation-2",
      "product_warehouse.reservation_confirm:reservation-3",
      "product_warehouse.reservation_ship:reservation-1",
      "product_warehouse.reservation_ship:reservation-2",
      "product_warehouse.reservation_ship:reservation-3",
      "product_warehouse.item_update:item-1",
      "product_warehouse.reservation_cancel_request:reservation-1",
      "product_warehouse.reservation_cancel_decline:reservation-1",
      "product_warehouse.reservation_cancel:reservation-1",
      "product_warehouse.stock_correct:item-1",
    ]);
    // A failed audit write fails the change and sends nothing: both run in one transaction.
    auditFails = true;
    assert.equal((await send("store", "/reservations/reservation-1/shipments", "POST", shipment)).status, 500);
    assert.deepEqual(sent, []);
  } finally {
    server.close();
    await once(server, "close");
  }
});

test("product warehouse: chamotte is kept only in the NMOU instance and stays empty in another organization's one (задача 161)", async () => {
  const profile = buildProductionProfile("business_owner");
  const otk: ServerUserProfile = {
    ...profile,
    activeAccess: {
      ...profile.activeAccess,
      capabilities: ["business.view_product_warehouse", "business.enter_product_warehouse_output"],
      navigationItems: ["business.product_warehouse"],
    },
  };
  const authService: AuthSessionService = {
    async login() { return { ok: false }; },
    async readSession(sessionId) {
      return { sessionId, expiresAt: "2099-01-01T00:00:00.000Z", profile: otk };
    },
    async deleteSession() {},
  };
  const stored: Array<string | null> = [];
  const item = (chamotte: ProductWarehouseItem["chamotte"]): ProductWarehouseItem => ({
    id: "item-1", productBrand: "ШСУ-35", normativeDocument: "", stockPieces: 100, reservedPieces: 0,
    pendingPieces: 0, availablePieces: 100, releaseDate: "2026-12-01", chamotte, mechanicalDamage: "Нет",
    hasMeltdowns: false, mechanicalStrength: null, piecesPerPallet: null, palletWeight: null,
    storageLocation: "", createdByDisplayName: "ОТК", createdAt: "2026-12-09T08:00:00.000Z",
    updatedByDisplayName: "ОТК", updatedAt: "2026-12-09T08:00:00.000Z",
  });
  const movement: ProductWarehouseMovement = {
    id: "movement-1", itemId: "item-1", kind: "receipt", changePieces: 100, stockAfterPieces: 100,
    reservationId: null, companyName: "", reservationRemainingPieces: null, documentNumber: "",
    documentDate: null, comment: "", productBrand: "ШСУ-35", normativeDocument: "", releaseDate: "2026-12-01",
    createdByDisplayName: "ОТК", createdAt: "2026-12-09T09:00:00.000Z",
  };
  const repository = {
    async read() {
      return { items: [item(stored.at(-1) as ProductWarehouseItem["chamotte"] ?? null)], reservations: [], companies: [], movements: [] };
    },
    async listBrandOptions() { return []; },
    async createItem({ item: created }: { item: { chamotte: string | null } }) {
      stored.push(created.chamotte);
      return { item: item(created.chamotte as ProductWarehouseItem["chamotte"]), movement };
    },
  } as unknown as ProductWarehouseRepository;
  const output = {
    productBrand: "ШСУ-35", normativeDocument: "", stockPieces: "100", releaseDate: "2026-12-01",
    mechanicalDamage: "Нет", hasMeltdowns: false, mechanicalStrength: "", piecesPerPallet: "", palletWeight: "",
  };
  const run = async (
    instance: ServerConfig["instance"],
    check: (send: (body: unknown, method?: string) => Promise<Response>) => Promise<void>,
  ) => {
    const server = createApiServer({
      config: { ...productionConfig, ...(instance === undefined ? {} : { instance }) },
      dispatcherSubmissions, referenceDataSource: emptyReferenceDataSource, authService,
      productWarehouse: repository,
      productionBrands: {
        async list() { return ["ШСУ-35"]; },
        async resolveReferences(references) { return { ok: true, references }; },
      },
      audit: { async record() {}, async listReport() { throw new Error("unused"); } },
      databaseTransaction: { async run(operation) { return operation(); } },
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/product-warehouse`;
    try {
      await check((body, method = "POST") => fetch(method === "GET" ? baseUrl : `${baseUrl}/items`, {
        method,
        headers: { "Content-Type": "application/json", Cookie: `${productionConfig.session.cookieName}=otk` },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }));
    } finally {
      server.close();
      await once(server, "close");
    }
  };

  // NMOU: chamotte is required, as before.
  await run(undefined, async (send) => {
    assert.equal(((await (await send(undefined, "GET")).json()) as ProductWarehouseResponse).chamotteEnabled, true);
    assert.equal((await send(output)).status, 400);
    assert.equal((await send({ ...output, chamotte: "ШГР-35" })).status, 201);
  });
  assert.deepEqual(stored, ["ШГР-35"]);

  // Another organization's instance: no chamotte in the state, an empty field is stored as null, a value is refused.
  stored.length = 0;
  await run({ navigation: ["business.product_warehouse"] } as ServerConfig["instance"], async (send) => {
    const state = (await (await send(undefined, "GET")).json()) as ProductWarehouseResponse;
    assert.equal(state.chamotteEnabled, false);
    assert.equal(state.items[0]?.chamotte, null);
    assert.equal((await send(output)).status, 201);
    assert.equal((await send({ ...output, chamotte: "" })).status, 201);
    assert.equal((await send({ ...output, chamotte: "ШГР-35" })).status, 400);
    assert.equal((await send({ ...output, chamotte: "Лом" })).status, 400);
  });
  assert.deepEqual(stored, [null, null]);
});
