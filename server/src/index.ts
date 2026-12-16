import { createDirectorAssignmentReminderRunner, startDirectorAssignmentReminders } from "./integrations/directorAssignmentReminders.js";
import { createCollegiumReminderRunner, startCollegiumReminders } from "./integrations/collegiumReminders.js";
import { createEmailNotificationService } from "./integrations/emailNotifications.js";
import { createMaxNotificationService } from "./integrations/maxNotifications.js";
import { createDirectorAssignmentsService } from "./domain/directorAssignmentsService.js";
import { createDirectorAssignmentsRepository } from "./repositories/directorAssignmentsRepository.js";
import { createCollegiumInitiativesService } from "./domain/collegiumInitiativesService.js";
import { createCollegiumMeetingsService } from "./domain/collegiumMeetingsService.js";
import { createCollegiumInitiativesRepository } from "./repositories/collegiumInitiativesRepository.js";
import { createCollegiumSettingsRepository } from "./repositories/collegiumSettingsRepository.js";
import { createCollegiumEffectGroupsRepository } from "./repositories/collegiumEffectGroupsRepository.js";
import { createCollegiumSettingsService } from "./domain/collegiumSettingsService.js";
import { initiativeContourIds, initiativeContours, readInitiativeContourByAssignmentRegistry } from "./contracts/collegiumInitiatives.js";
import type { InitiativeModules } from "./http/app.js";
import { createTableLayoutsRepository } from "./repositories/tableLayoutsRepository.js";
import { createIncidentLocationsRepository } from "./repositories/incidentLocationsRepository.js";
import { createDispatcherEquipmentRepository } from "./repositories/dispatcherEquipmentRepository.js";
import { createWarehouse1cBrandMatchRepository } from "./repositories/warehouse1cBrandMatchRepository.js";
import { createProductWarehouseRepository } from "./repositories/productWarehouseRepository.js";
import { readServerConfig } from "./config/env.js";
import { runMigrations } from "./db/migrations.js";
import {
  createDatabasePool,
  createDatabaseSnapshotPool,
} from "./db/pool.js";
import {
  createDatabaseTransactionContext,
  runWithDatabaseMutationLock,
} from "./db/transactionContext.js";
import {
  createProductionDatabaseSnapshotService,
  testDatabaseMutationLockName,
} from "./db/productionSnapshot.js";
import { createApiServer } from "./http/app.js";
import { createAdminDatabaseRepository } from "./repositories/adminDatabaseRepository.js";
import { createAccountsRepository } from "./repositories/accountsRepository.js";
import { createAuthSessionService } from "./repositories/authRepository.js";
import { createDispatcherSubmissionsRepository } from "./repositories/dispatcherSubmissionsRepository.js";
import { createDispatcherSpreadsheetImportRepository } from "./repositories/dispatcherSpreadsheetImportRepository.js";
import { createAuditRepository } from "./repositories/auditRepository.js";
import { createProductionPlansRepository } from "./repositories/productionPlansRepository.js";
import { createProductBrandsRepository } from "./repositories/productBrandsRepository.js";
import { createRawMaterialNomenclatureRepository } from "./repositories/rawMaterialNomenclatureRepository.js";
import { createRefractoryReportsRepository } from "./repositories/refractoryReportsRepository.js";
import { createRefractoryWagonsRepository } from "./repositories/refractoryWagonsRepository.js";
import { createRefractoryWagonInspectionsRepository } from "./repositories/refractoryWagonInspectionsRepository.js";
import { createLaboratoryResultsRepository } from "./repositories/laboratoryResultsRepository.js";
import { createLaboratoryBankAssignmentsRepository } from "./repositories/laboratoryBankAssignmentsRepository.js";
import { createRotaryKiln2FiringJournalRepository } from "./repositories/rotaryKiln2FiringJournalRepository.js";
import { createLaboratorySampleRegistrationJournalRepository } from "./repositories/laboratorySampleRegistrationJournalRepository.js";
import { createLaboratoryChemicalAnalysisJournalRepository } from "./repositories/laboratoryChemicalAnalysisJournalRepository.js";
import { createLaboratoryUnshapedProductSampleJournalRepository } from "./repositories/laboratoryUnshapedProductSampleJournalRepository.js";
import { createLaboratoryFormedProductSampleJournalRepository } from "./repositories/laboratoryFormedProductSampleJournalRepository.js";
import { createLaboratoryVerificationJournalRepository } from "./repositories/laboratoryVerificationJournalRepository.js";
import { createLaboratoryRawMaterialQualityJournalRepository } from "./repositories/laboratoryRawMaterialQualityJournalRepository.js";
import { createLaboratoryRawMaterialWarehouseRepository } from "./repositories/laboratoryRawMaterialWarehouseRepository.js";
import { createLaboratoryGreenProductQualityJournalRepository } from "./repositories/laboratoryGreenProductQualityJournalRepository.js";
import { createBoardAssignmentsRepository } from "./repositories/boardAssignmentsRepository.js";
import { createWarehouse1cRepository } from "./repositories/warehouse1cRepository.js";
import { createRailwayWagonsRepository } from "./repositories/railwayWagonsRepository.js";
import { createRailwayReferenceRepository } from "./repositories/railwayReferenceRepository.js";
import { createNotificationSettingsRepository } from "./repositories/notificationSettingsRepository.js";
import { readInstanceNotificationTypes } from "./domain/notificationSettings.js";
import { hasInstanceNavigationItem } from "./domain/instanceAccess.js";
import { createNavigationOrderRepository } from "./repositories/navigationOrderRepository.js";
import { createDispatcherSpreadsheetImportService } from "./integrations/dispatcherSpreadsheetImport.js";
import {
  createWarehouse1cReportsFolderReader,
  startWarehouse1cReportsFolderReader,
} from "./integrations/warehouse1cReportsFolder.js";
import {
  createDatabaseBackupLock,
  createDatabaseBackupRunner,
  createDatabaseDump,
  startDatabaseBackups,
} from "./integrations/databaseBackups.js";

const config = readServerConfig();
const applicationPool = createDatabasePool(config.databaseUrl);
const productionPool = config.productionSnapshot.enabled
  ? createDatabaseSnapshotPool(config.productionSnapshot.sourceDatabaseUrl)
  : undefined;
const testSnapshotPool = config.productionSnapshot.enabled
  ? createDatabaseSnapshotPool(config.databaseUrl)
  : undefined;
const productionSnapshot = productionPool === undefined
  ? undefined
  : createProductionDatabaseSnapshotService({
      sourcePool: productionPool,
      targetPool: testSnapshotPool!,
    });
const database = createDatabaseTransactionContext(
  applicationPool,
  config.productionSnapshot.enabled
    ? { mutationLockName: testDatabaseMutationLockName }
    : {},
);
const pool = database.pool;
/**
 * Тестовая среда читает остатки 1С из основной базы под read-only
 * пользователем: один поток выгрузок вместо двух, и тест зависит от
 * production, а не наоборот.
 */
const warehouse1cReadOnlyPool =
  config.warehouse1cIntegration.readOnlySourceDatabaseUrl === undefined
    ? undefined
    : createDatabaseSnapshotPool(
        config.warehouse1cIntegration.readOnlySourceDatabaseUrl,
      );
const dispatcherSpreadsheetImportRepository =
  createDispatcherSpreadsheetImportRepository(pool);
const productBrands = createProductBrandsRepository(pool, {
  referenceLockPool: applicationPool,
});
const refractoryReports = createRefractoryReportsRepository(pool, {
  readProductBrandMergeAliases: () => productBrands.listMergeAliases(),
});
const refractoryWagons = createRefractoryWagonsRepository(pool);
const laboratorySampleRegistrationJournal =
  createLaboratorySampleRegistrationJournalRepository(pool);
const claimSampleRegistrationTransmission =
  laboratorySampleRegistrationJournal.claimTransmission;

if (config.runMigrationsOnStart) {
  if (config.productionSnapshot.enabled) {
    await runWithDatabaseMutationLock({
      pool: applicationPool,
      lockName: testDatabaseMutationLockName,
      operation: () => runMigrations(applicationPool),
    });
  } else {
    await runMigrations(pool);
  }
}

const emailNotifications = createEmailNotificationService(config.emailNotifications, {}, config.appEnv);
const maxNotifications = createMaxNotificationService(config.maxNotifications, {}, config.appEnv);
const directorAssignmentsRepository = createDirectorAssignmentsRepository(pool, "director");
const collegiumAssignmentsRepository = createDirectorAssignmentsRepository(pool, "collegium");
// Задачи 135, 153: у каждого контура инициатив свои сервисы и репозитории; инициативы читают
// поручения своего реестра, а реестр проверяет инициативу своего контура.
const assignmentRepositories = { director: directorAssignmentsRepository, collegium: collegiumAssignmentsRepository };
const initiativeModules: InitiativeModules = Object.fromEntries(initiativeContourIds.map((contourId) => {
  const settings = createCollegiumSettingsRepository(pool, contourId);
  return [contourId, {
    initiatives: createCollegiumInitiativesService({
      repository: createCollegiumInitiativesRepository(pool, contourId),
      assignments: assignmentRepositories[initiativeContours[contourId].assignmentRegistryId],
      settings,
      effectGroups: createCollegiumEffectGroupsRepository(pool, contourId),
      transaction: database.transaction,
      audit: createAuditRepository(pool),
    }),
    meetings: createCollegiumMeetingsService({ repository: createCollegiumInitiativesRepository(pool, contourId), settings, transaction: database.transaction, audit: createAuditRepository(pool) }),
    settings: createCollegiumSettingsService({ repository: createCollegiumSettingsRepository(pool, contourId), transaction: database.transaction, audit: createAuditRepository(pool) }),
  }];
}));
const initiativeLinksOf = (registryId: keyof typeof assignmentRepositories) => {
  const contour = readInitiativeContourByAssignmentRegistry(registryId);
  return contour === undefined ? undefined : initiativeModules[contour.id]?.initiatives?.assignmentLinks;
};
const warehouse1c = warehouse1cReadOnlyPool === undefined
  ? createWarehouse1cRepository(pool)
  : createWarehouse1cRepository(warehouse1cReadOnlyPool, { isReadOnly: true });
const instanceNavigation = config.instance?.navigation;
// Папку отчётов 1С читает только сайт, который сам хранит остатки, и только если в экземпляре есть раздел «Склад 1С».
const warehouse1cReportsFolder = config.warehouse1cIntegration.reportsDirectory !== undefined
  && !warehouse1c.isReadOnly
  && hasInstanceNavigationItem(instanceNavigation, ["business.warehouse_1c"])
  ? createWarehouse1cReportsFolderReader({
      directory: config.warehouse1cIntegration.reportsDirectory,
      repository: warehouse1c,
      databaseTransaction: database.transaction,
    })
  : undefined;
const notificationSettings = createNotificationSettingsRepository(pool, readInstanceNotificationTypes(config.instance?.navigation));
const server = createApiServer({
  config,
  emailNotificationService: emailNotifications,
  maxNotificationService: maxNotifications,
  adminDatabase: createAdminDatabaseRepository(pool),
  accounts: createAccountsRepository(pool),
  authService: createAuthSessionService(pool, {
    sessionTtlHours: config.session.ttlHours,
  }),
  dispatcherSubmissions: createDispatcherSubmissionsRepository(pool),
  productionPlans: createProductionPlansRepository(pool),
  productionBrands: productBrands,
  productBrandJournal: productBrands,
  rawMaterialNomenclature: createRawMaterialNomenclatureRepository(pool),
  refractoryReports,
  refractoryWagons,
  refractoryWagonInspections: createRefractoryWagonInspectionsRepository(pool),
  laboratoryResults: createLaboratoryResultsRepository(pool),
  laboratoryBankAssignments: createLaboratoryBankAssignmentsRepository(pool),
  rotaryKiln2FiringJournal:
    createRotaryKiln2FiringJournalRepository(pool),
  laboratorySampleRegistrationJournal,
  laboratoryChemicalAnalysisJournal:
    createLaboratoryChemicalAnalysisJournalRepository(pool),
  laboratoryUnshapedProductSampleJournal:
    createLaboratoryUnshapedProductSampleJournalRepository(pool, {
      claimSampleRegistrationTransmission,
    }),
  laboratoryFormedProductSampleJournal:
    createLaboratoryFormedProductSampleJournalRepository(pool, {
      refractoryWagons,
      claimSampleRegistrationTransmission,
    }),
  laboratoryVerificationJournal:
    createLaboratoryVerificationJournalRepository(pool, {
      claimSampleRegistrationTransmission,
    }),
  laboratoryRawMaterialQualityJournal:
    createLaboratoryRawMaterialQualityJournalRepository(pool, {
      claimSampleRegistrationTransmission,
    }),
  laboratoryRawMaterialWarehouse:
    createLaboratoryRawMaterialWarehouseRepository(pool),
  laboratoryGreenProductQualityJournal:
    createLaboratoryGreenProductQualityJournalRepository(pool, {
      claimSampleRegistrationTransmission,
    }),
  directorAssignments: createDirectorAssignmentsService({ repository: directorAssignmentsRepository, boardAssignments: createBoardAssignmentsRepository(pool), initiativeLinks: initiativeLinksOf("director"), transaction: database.transaction, audit: createAuditRepository(pool) }),
  collegiumAssignments: createDirectorAssignmentsService({ repository: collegiumAssignmentsRepository, initiativeLinks: initiativeLinksOf("collegium"), transaction: database.transaction, audit: createAuditRepository(pool) }),
  initiativeModules,
  boardAssignments: createBoardAssignmentsRepository(pool),
  warehouse1c,
  ...(warehouse1cReportsFolder === undefined ? {} : { warehouse1cReportsFolder }),
  railwayWagons: createRailwayWagonsRepository(pool),
  railwayReference: createRailwayReferenceRepository(pool),
  notificationSettings,
  navigationOrder: createNavigationOrderRepository(pool),
  tableLayouts: createTableLayoutsRepository(pool),
  incidentLocations: createIncidentLocationsRepository(pool),
  dispatcherEquipment: createDispatcherEquipmentRepository(pool),
  // Журнал сопоставлений и склад — в базе самого экземпляра, даже когда остатки 1С читаются из основной.
  warehouse1cBrandMatches: createWarehouse1cBrandMatchRepository(pool),
  productWarehouse: createProductWarehouseRepository(pool),
  audit: createAuditRepository(pool),
  databaseTransaction: database.transaction,
  productionSnapshot,
  dispatcherSpreadsheetImport: createDispatcherSpreadsheetImportService(
    config.googleSheetsReference,
    dispatcherSpreadsheetImportRepository,
  ),
});

server.listen(config.port, "0.0.0.0", () => {
  console.log(`SMB Monitor API listening on http://127.0.0.1:${config.port}`);
});

// Задача 147: a background process runs only where the instance has the section it serves.
const reminderStops: Array<() => Promise<void>> = config.directorAssignmentRemindersEnabled
  ? [
      ...(hasInstanceNavigationItem(instanceNavigation, ["business.director_assignments", "business.assignments"]) ? [directorAssignmentsRepository] : []),
      ...(hasInstanceNavigationItem(instanceNavigation, ["business.collegium_assignments", "business.assignments"]) ? [collegiumAssignmentsRepository] : []),
    ].map(repository => startDirectorAssignmentReminders(createDirectorAssignmentReminderRunner({
      repository,
      notificationSettings,
      ...(config.emailNotifications.enabled ? { sendEmail: (recipient, subject, text) => emailNotifications.sendTextNotification!([recipient], subject, text) } : {}),
      ...(config.maxNotifications.enabled ? { sendMax: (recipient, _subject, text, signal) => maxNotifications.sendTextNotification!([recipient], text, signal) } : {}),
    })))
  : [];
// Задача 153: напоминания инициатив — на каждый контур, чей раздел есть в экземпляре, с поручениями его реестра.
if (config.collegiumRemindersEnabled) {
  for (const contourId of initiativeContourIds) {
    const contour = initiativeContours[contourId];
    if (!hasInstanceNavigationItem(instanceNavigation, [contour.navigationItem])) continue;
    reminderStops.push(startCollegiumReminders(createCollegiumReminderRunner({
      repository: createCollegiumInitiativesRepository(pool, contourId),
      assignments: assignmentRepositories[contour.assignmentRegistryId],
      notificationSettings,
      ...(config.emailNotifications.enabled ? { sendEmail: (recipient, subject, text) => emailNotifications.sendTextNotification!([recipient], subject, text) } : {}),
      ...(config.maxNotifications.enabled ? { sendMax: (recipient, subject, text, signal) => maxNotifications.sendTextNotification!([recipient], `${subject}\n${text}`, signal) } : {}),
    })));
  }
}
if (warehouse1cReportsFolder !== undefined) reminderStops.push(startWarehouse1cReportsFolderReader(warehouse1cReportsFolder));
// Задача 158: каждый экземпляр сам делает ежедневную копию своей БД.
if (config.databaseBackup.enabled) {
  reminderStops.push(startDatabaseBackups(createDatabaseBackupRunner({
    directory: config.databaseBackup.directory,
    database: config.databaseBackup.database,
    keepDays: config.databaseBackup.keepDays,
    dump: createDatabaseDump(config.databaseUrl),
    acquireLock: createDatabaseBackupLock(applicationPool, config.databaseBackup.database),
  })));
}
const stopReminders = async () => { await Promise.all(reminderStops.map(stop => stop())); };

async function shutdown() {
  await stopReminders();
  server.close(() => {
    void Promise.all([
      applicationPool.end(),
      productionPool?.end() ?? Promise.resolve(),
      testSnapshotPool?.end() ?? Promise.resolve(),
      warehouse1cReadOnlyPool?.end() ?? Promise.resolve(),
    ]).then(() => {
        process.exit(0);
      });
  });
}

process.on("SIGINT", () => {
  void shutdown();
});

process.on("SIGTERM", () => {
  void shutdown();
});
