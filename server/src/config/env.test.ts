import assert from "node:assert/strict";
import { homedir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readServerConfig } from "./env.js";

const baseEnv: NodeJS.ProcessEnv = {
  SMB_APP_ENV: "test",
  DATABASE_URL: "mysql://test:test@localhost/smb_test",
};

test("1C read-only source switches the warehouse tab to reading production", () => {
  const config = readServerConfig({
    ...baseEnv,
    ONEC_READ_ONLY_DATABASE_URL:
      "mysql://readonly:secret@localhost/smb_production",
  });

  assert.deepEqual(config.warehouse1cIntegration, {
    readOnlySourceDatabaseUrl:
      "mysql://readonly:secret@localhost/smb_production",
  });
});

test("production must never read 1C balances from another database", () => {
  assert.throws(
    () =>
      readServerConfig({
        ...baseEnv,
        SMB_APP_ENV: "production",
        ONEC_READ_ONLY_DATABASE_URL:
          "mysql://readonly:secret@localhost/smb_production",
      }),
    /ONEC_READ_ONLY_DATABASE_URL must not be set in production/u,
  );
});

test("1C reports folder is off until its absolute path is configured", () => {
  assert.deepEqual(readServerConfig(baseEnv).warehouse1cIntegration, {});
  assert.deepEqual(
    readServerConfig({ ...baseEnv, ONEC_REPORTS_DIR: "   " })
      .warehouse1cIntegration,
    {},
  );
  assert.deepEqual(
    readServerConfig({ ...baseEnv, ONEC_REPORTS_DIR: " /srv/1c-reports " })
      .warehouse1cIntegration,
    { reportsDirectory: "/srv/1c-reports" },
  );
  assert.deepEqual(
    readServerConfig({
      ...baseEnv,
      SMB_APP_ENV: "production",
      ONEC_REPORTS_DIR: "/srv/1c-reports",
    }).warehouse1cIntegration,
    { reportsDirectory: "/srv/1c-reports" },
  );
});

test("1C reports folder must be an absolute path", () => {
  assert.throws(
    () => readServerConfig({ ...baseEnv, ONEC_REPORTS_DIR: "reports/1c" }),
    /ONEC_REPORTS_DIR must be an absolute path/u,
  );
});

test("a site that reads the production 1C database does not read the folder itself", () => {
  assert.throws(
    () =>
      readServerConfig({
        ...baseEnv,
        ONEC_REPORTS_DIR: "/srv/1c-reports",
        ONEC_READ_ONLY_DATABASE_URL:
          "mysql://readonly:secret@localhost/smb_production",
      }),
    /ONEC_REPORTS_DIR must not be set together with ONEC_READ_ONLY_DATABASE_URL/u,
  );
});

test("1C upload credentials come as a pair, strong enough, and only with a reports folder", () => {
  const upload = {
    ONEC_REPORTS_DIR: "/srv/1c-reports",
    ONEC_UPLOAD_USER: "1c-reports",
    ONEC_UPLOAD_PASSWORD: "0123456789abcdef",
  };

  assert.deepEqual(
    readServerConfig({ ...baseEnv, ...upload }).warehouse1cIntegration,
    {
      reportsDirectory: "/srv/1c-reports",
      upload: { user: "1c-reports", password: "0123456789abcdef" },
    },
  );
  // Пустые значения — то же, что «не задано».
  assert.deepEqual(
    readServerConfig({
      ...baseEnv,
      ONEC_UPLOAD_USER: " ",
      ONEC_UPLOAD_PASSWORD: "",
    }).warehouse1cIntegration,
    {},
  );

  for (const missing of ["ONEC_UPLOAD_USER", "ONEC_UPLOAD_PASSWORD"] as const) {
    const env = { ...baseEnv, ...upload };

    delete env[missing];
    assert.throws(
      () => readServerConfig(env),
      /ONEC_UPLOAD_USER and ONEC_UPLOAD_PASSWORD must be set together/u,
    );
  }

  assert.throws(
    () =>
      readServerConfig({ ...baseEnv, ...upload, ONEC_UPLOAD_PASSWORD: "short" }),
    /ONEC_UPLOAD_PASSWORD must be at least 16 characters long/u,
  );
  assert.throws(
    () =>
      readServerConfig({ ...baseEnv, ...upload, ONEC_UPLOAD_USER: "a:b" }),
    /ONEC_UPLOAD_USER must not contain a colon/u,
  );
  assert.throws(
    () =>
      readServerConfig({
        ...baseEnv,
        ONEC_UPLOAD_USER: "1c-reports",
        ONEC_UPLOAD_PASSWORD: "0123456789abcdef",
      }),
    /ONEC_UPLOAD_USER and ONEC_UPLOAD_PASSWORD require ONEC_REPORTS_DIR/u,
  );
});

test("a site that reads the production 1C database cannot take uploads either", () => {
  assert.throws(
    () =>
      readServerConfig({
        ...baseEnv,
        ONEC_UPLOAD_USER: "1c-reports",
        ONEC_UPLOAD_PASSWORD: "0123456789abcdef",
        ONEC_READ_ONLY_DATABASE_URL:
          "mysql://readonly:secret@localhost/smb_production",
      }),
    /require ONEC_REPORTS_DIR/u,
  );
});

test("the retired 1C upload key left in the environment is ignored", () => {
  const config = readServerConfig({
    ...baseEnv,
    ONEC_UPLOAD_API_KEY: "short",
  });

  assert.deepEqual(config.warehouse1cIntegration, {});
  assert.equal("uploadApiKey" in config.warehouse1cIntegration, false);
  assert.equal("upload" in config.warehouse1cIntegration, false);
});

test("production snapshot stays disabled unless explicitly configured", () => {
  const config = readServerConfig(baseEnv);

  assert.deepEqual(config.productionSnapshot, { enabled: false });
});

test("another organization switches the NMOU reference workbook off explicitly (задача 147)", () => {
  const base = { DATABASE_URL: "mysql://user:secret@127.0.0.1:3306/smb" };
  assert.equal(readServerConfig(base).googleSheetsReference.enabled, true);
  assert.equal(readServerConfig({ ...base, GOOGLE_SHEETS_REFERENCE_ENABLED: "true" }).googleSheetsReference.enabled, true);
  assert.equal(readServerConfig({ ...base, GOOGLE_SHEETS_REFERENCE_ENABLED: " FALSE " }).googleSheetsReference.enabled, false);
});

test("the instance section list switches off what depends on absent sections (задача 147)", () => {
  const base = { DATABASE_URL: "mysql://user:secret@127.0.0.1:3306/smb" };
  assert.equal(readServerConfig(base).instance?.navigation, undefined);
  const foundation = readServerConfig({ ...base, SMB_INSTANCE_NAVIGATION: "business.assignments,business.settings" });
  assert.deepEqual(foundation.instance?.navigation, ["business.assignments", "business.settings"]);
  // No section reads the NMOU workbook, so it is off even without the explicit switch.
  assert.equal(foundation.googleSheetsReference.enabled, false);
  assert.equal(readServerConfig({ ...base, SMB_INSTANCE_NAVIGATION: "business.dispatcher_form" }).googleSheetsReference.enabled, true);
  assert.throws(() => readServerConfig({ ...base, SMB_INSTANCE_NAVIGATION: "business.unknown" }), /SMB_INSTANCE_NAVIGATION/u);
});

test("google sheets reference uses the OC recipient column names by default", () => {
  const config = readServerConfig(baseEnv);

  assert.deepEqual(
    config.googleSheetsReference.refractoryNotificationEmailColumns,
    ["Адресаты ОЦ (емейлы)"],
  );
  assert.deepEqual(config.googleSheetsReference.refractoryMaxUserIdColumns, [
    "Адресаты ОЦ (МАКС)",
  ]);
  assert.deepEqual(
    config.googleSheetsReference.refractoryReviewNotificationEmailColumns,
    ["Адресаты Диспетчеры (емейлы)"],
  );
  assert.deepEqual(
    config.googleSheetsReference.refractoryReviewMaxUserIdColumns,
    ["Адресаты Диспетчеры (МАКС)"],
  );
});

test("production snapshot requires an exact test target database guard", () => {
  const config = readServerConfig({
    ...baseEnv,
    PRODUCTION_SNAPSHOT_ENABLED: "true",
    PRODUCTION_DATABASE_URL: "mysql://readonly:secret@localhost/smb_production",
    PRODUCTION_SNAPSHOT_TARGET_DATABASE: "smb_test",
  });

  assert.deepEqual(config.productionSnapshot, {
    enabled: true,
    sourceDatabaseUrl:
      "mysql://readonly:secret@localhost/smb_production",
    expectedTargetDatabase: "smb_test",
  });
});

test("production snapshot cannot be enabled by a production runtime", () => {
  assert.throws(
    () =>
      readServerConfig({
        ...baseEnv,
        SMB_APP_ENV: "production",
        PRODUCTION_SNAPSHOT_ENABLED: "true",
        PRODUCTION_DATABASE_URL:
          "mysql://readonly:secret@localhost/smb_production",
        PRODUCTION_SNAPSHOT_TARGET_DATABASE: "smb_test",
      }),
    /must not be true in production/u,
  );
});

test("production snapshot refuses to point source and target at the same database", () => {
  assert.throws(
    () =>
      readServerConfig({
        ...baseEnv,
        PRODUCTION_SNAPSHOT_ENABLED: "true",
        PRODUCTION_DATABASE_URL: "mysql://readonly:secret@localhost/smb_test",
        PRODUCTION_SNAPSHOT_TARGET_DATABASE: "smb_test",
      }),
    /must use different database names/u,
  );
});

test("director reminders default to production only and allow an explicit switch", () => {
  assert.equal(readServerConfig(baseEnv).directorAssignmentRemindersEnabled, false);
  assert.equal(readServerConfig({ ...baseEnv, SMB_APP_ENV: "production" }).directorAssignmentRemindersEnabled, true);
  assert.equal(readServerConfig({ ...baseEnv, DIRECTOR_ASSIGNMENT_REMINDERS_ENABLED: "true" }).directorAssignmentRemindersEnabled, true);
  assert.equal(readServerConfig({ ...baseEnv, SMB_APP_ENV: "production", DIRECTOR_ASSIGNMENT_REMINDERS_ENABLED: "false" }).directorAssignmentRemindersEnabled, false);
});

test("collegium reminders default to production only and allow an explicit switch", () => {
  assert.equal(readServerConfig(baseEnv).collegiumRemindersEnabled, false);
  assert.equal(readServerConfig({ ...baseEnv, SMB_APP_ENV: "production" }).collegiumRemindersEnabled, true);
  assert.equal(readServerConfig({ ...baseEnv, COLLEGIUM_REMINDERS_ENABLED: "true" }).collegiumRemindersEnabled, true);
  assert.equal(readServerConfig({ ...baseEnv, SMB_APP_ENV: "production", COLLEGIUM_REMINDERS_ENABLED: "false" }).collegiumRemindersEnabled, false);
});

test("database backups are on in production by default and kept 30 days in the home directory (задача 158)", () => {
  assert.deepEqual(readServerConfig({ ...baseEnv, SMB_APP_ENV: "production" }).databaseBackup, {
    enabled: true,
    directory: join(homedir(), "database-backups", "smb_test"),
    database: "smb_test",
    keepDays: 30,
  });
  // A test site holds a copy of production that the sync replaces.
  assert.deepEqual(readServerConfig(baseEnv).databaseBackup, { enabled: false });
});

test("database backups allow an explicit switch, directory and retention", () => {
  assert.deepEqual(
    readServerConfig({
      ...baseEnv,
      DATABASE_BACKUP_ENABLED: "TRUE",
      DATABASE_BACKUP_DIR: "/srv/backups/smb",
      DATABASE_BACKUP_KEEP_DAYS: "14",
    }).databaseBackup,
    { enabled: true, directory: "/srv/backups/smb", database: "smb_test", keepDays: 14 },
  );
  assert.deepEqual(
    readServerConfig({ ...baseEnv, SMB_APP_ENV: "production", DATABASE_BACKUP_ENABLED: "false" }).databaseBackup,
    { enabled: false },
  );
});

test("database backup settings reject values that would silently change the schedule", () => {
  const production = { ...baseEnv, SMB_APP_ENV: "production" };

  assert.throws(() => readServerConfig({ ...production, DATABASE_BACKUP_ENABLED: "yes" }), /DATABASE_BACKUP_ENABLED/u);
  assert.throws(() => readServerConfig({ ...production, DATABASE_BACKUP_DIR: "backups" }), /DATABASE_BACKUP_DIR must be an absolute path/u);
  for (const value of ["0", "1.5", "abc", "3651"]) {
    assert.throws(() => readServerConfig({ ...production, DATABASE_BACKUP_KEEP_DAYS: value }), /DATABASE_BACKUP_KEEP_DAYS/u, value);
  }
  // A switched-off backup does not validate the rest.
  assert.deepEqual(readServerConfig({ ...baseEnv, DATABASE_BACKUP_DIR: "backups" }).databaseBackup, { enabled: false });
});
