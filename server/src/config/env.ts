import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { config as loadDotenv } from "dotenv";
import type { AccountNavigationItem } from "../domain/auth.js";
import { hasInstanceNavigationItem, readInstanceNavigation, type InstanceNavigation } from "../domain/instanceAccess.js";
import { defaultDatabaseBackupKeepDays, maxDatabaseBackupKeepDays, readDatabaseBackupName } from "../domain/databaseBackups.js";

const serverEnvFile = process.env.SMB_SERVER_ENV_FILE?.trim();

loadDotenv({
  path:
    serverEnvFile === undefined || serverEnvFile.length === 0
      ? new URL("../../.env", import.meta.url)
      : resolve(serverEnvFile),
});

export type ServerConfig = {
  /** Задача 147: working sections of this instance; absent — every section (the NMOU instance). */
  instance?: { navigation: InstanceNavigation };
  appEnv: SmbAppEnv;
  directorAssignmentRemindersEnabled: boolean;
  collegiumRemindersEnabled: boolean;
  port: number;
  databaseUrl: string;
  productionSnapshot: ProductionSnapshotConfig;
  corsOrigins: string[];
  runMigrationsOnStart: boolean;
  devAccessEnabled: boolean;
  session: SessionConfig;
  googleSheetsReference: GoogleSheetsReferenceConfig;
  emailNotifications: EmailNotificationConfig;
  maxNotifications: MaxNotificationConfig;
  warehouse1cIntegration: Warehouse1cIntegrationConfig;
  databaseBackup: DatabaseBackupConfig;
};

/**
 * Задача 158: ежедневная копия своей БД в каталог на сервере. По умолчанию
 * включена в production каждого экземпляра и выключена в test: там копия
 * production, которую заменяет синхронизация.
 */
export type DatabaseBackupConfig =
  | { enabled: false }
  | {
      enabled: true;
      /** Абсолютный путь; по умолчанию `~/database-backups/<имя БД>`. */
      directory: string;
      /** Имя БД из `DATABASE_URL` — начало имени каждого файла копии. */
      database: string;
      keepDays: number;
    };

/**
 * Интеграция с 1С: служба 1С сама кладёт файлы отчётов в папку на сервере, а
 * сайт читает их оттуда. `reportsDirectory` — абсолютный путь к этой папке;
 * без него чтение папки выключено. `ONEC_UPLOAD_USER` и `ONEC_UPLOAD_PASSWORD`
 * включают приёмник `POST /api/upload-report`, который кладёт присланный файл в
 * эту же папку.
 *
 * `readOnlySourceDatabaseUrl` включает режим чтения: тестовая среда показывает
 * остатки из основной базы и сама отчёты не читает. Так поток из 1С остаётся
 * один, а зависимость идёт в правильную сторону — тест зависит от production,
 * а не наоборот. В production такой источник запрещён.
 */
export type Warehouse1cIntegrationConfig = {
  reportsDirectory?: string;
  /**
   * Учётные данные Basic Auth, по которым служба 1С может прислать файл запросом.
   * Приёмник только кладёт файл в `reportsDirectory`: разбор и журнал ведёт
   * читатель папки, поэтому без папки эти данные не задаются.
   */
  upload?: { user: string; password: string };
  readOnlySourceDatabaseUrl?: string;
};

export type ProductionSnapshotConfig =
  | {
      enabled: false;
    }
  | {
      enabled: true;
      sourceDatabaseUrl: string;
      expectedTargetDatabase: string;
    };

export type SmbAppEnv = "test" | "production";

export type SessionConfig = {
  cookieName: string;
  ttlHours: number;
};

export type GoogleSheetsReferenceConfig = {
  /**
   * Задача 147: `false` stops every read of the reference workbook. The default URL is the
   * NMOU workbook, so another organization's instance switches the source off explicitly.
   */
  enabled?: boolean;
  url: string;
  responsibleColumn: string;
  locationColumn: string;
  notificationEmailColumns: readonly string[];
  maxUserIdColumns: readonly string[];
  visitorNotificationEmailColumns: readonly string[];
  visitorMaxUserIdColumns: readonly string[];
  refractoryNotificationEmailColumns?: readonly string[];
  refractoryMaxUserIdColumns?: readonly string[];
  refractoryReviewNotificationEmailColumns?: readonly string[];
  refractoryReviewMaxUserIdColumns?: readonly string[];
  cacheTtlMs: number;
  authMode: GoogleSheetsAuthMode;
  serviceAccountKeyFile?: string;
};

export type GoogleSheetsAuthMode = "public_csv" | "service_account";

export type EmailNotificationConfig = {
  enabled: boolean;
  from: string;
  subjectPrefix: string;
  smtpHost?: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser?: string;
  smtpPass?: string;
};

export type MaxNotificationConfig = {
  enabled: boolean;
  botToken?: string;
  apiBaseUrl: string;
  recipientIdType: "user_id" | "chat_id";
  subjectPrefix: string;
  caCertFile?: string;
};

/** Sections whose forms and journals read the reference workbook. */
const googleSheetsReferenceSections: AccountNavigationItem[] = [
  "business.dispatcher_form",
  "business.dispatcher",
  "business.overview",
  "business.work",
  "business.laboratory_results",
  "business.laboratory_review",
  "business.refractory_shop",
];

const defaultGoogleSheetsReferenceUrl =
  "https://docs.google.com/spreadsheets/d/1JYz_03AW4j9VXNfdNSBFfdFyxq0Dun_0QnYGvVesGyg/edit?gid=981703922#gid=981703922";
const defaultResponsibleColumn = "Ответственный за регистрацию";
const defaultLocationColumn = "Места (цех/участок)";
const defaultNotificationEmailColumns = [
  "Адресаты по инцидентам и оборуджованию (емейлы)",
  "Адресаты по инцидентам и оборудованию (емейлы)",
] as const;
const defaultMaxUserIdColumns = [
  "Чаты пользователей",
  "ТОКЕН МАКС и Чаты пользователей",
  "Адресаты по инцидентам и оборуджованию (MAX ID)",
  "Адресаты по инцидентам и оборудованию (MAX ID)",
] as const;
const defaultVisitorNotificationEmailColumns = [
  "Адресаты по посетителям (емейлы)",
] as const;
const defaultVisitorMaxUserIdColumns = [
  "Адресаты по посетителям (МАКС)",
] as const;
const defaultRefractoryNotificationEmailColumns = [
  "Адресаты ОЦ (емейлы)",
] as const;
const defaultRefractoryMaxUserIdColumns = ["Адресаты ОЦ (МАКС)"] as const;
const defaultRefractoryReviewNotificationEmailColumns = [
  "Адресаты Диспетчеры (емейлы)",
] as const;
const defaultRefractoryReviewMaxUserIdColumns = [
  "Адресаты Диспетчеры (МАКС)",
] as const;
const defaultGoogleSheetsCacheTtlMs = 0;
const defaultEmailSubjectPrefix = "НМОУ Вектор";
const defaultMaxApiBaseUrl = "https://platform-api2.max.ru";
const defaultMaxSubjectPrefix = "НМОУ Вектор";

export function readServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const appEnv = readAppEnv(env.SMB_APP_ENV);
  const databaseUrl = readRequired(env, "DATABASE_URL");
  const instanceNavigation = readInstanceNavigation(env.SMB_INSTANCE_NAVIGATION);

  return {
    instance: { navigation: instanceNavigation },
    appEnv,
    directorAssignmentRemindersEnabled: env.DIRECTOR_ASSIGNMENT_REMINDERS_ENABLED === undefined ? appEnv === "production" : env.DIRECTOR_ASSIGNMENT_REMINDERS_ENABLED === "true",
    // A test copy of production holds real contacts: reminders stay off there unless enabled explicitly.
    collegiumRemindersEnabled: env.COLLEGIUM_REMINDERS_ENABLED === undefined ? appEnv === "production" : env.COLLEGIUM_REMINDERS_ENABLED === "true",
    port: readPort(env.PORT),
    databaseUrl,
    productionSnapshot: readProductionSnapshotConfig(
      env,
      appEnv,
      databaseUrl,
    ),
    corsOrigins: readList(env.CORS_ORIGIN),
    warehouse1cIntegration: readWarehouse1cIntegrationConfig(env, appEnv),
    databaseBackup: readDatabaseBackupConfig(env, appEnv, databaseUrl),
    runMigrationsOnStart: env.RUN_MIGRATIONS_ON_START === "true",
    devAccessEnabled: readDevAccessEnabled(env.DEV_ACCESS_ENABLED, appEnv),
    session: {
      cookieName: readCookieName(env.SESSION_COOKIE_NAME, appEnv),
      ttlHours: readSessionTtlHours(env.SESSION_TTL_HOURS),
    },
    googleSheetsReference: {
      // The default workbook is NMOU's: an instance without any section that reads it never contacts it.
      enabled: env.GOOGLE_SHEETS_REFERENCE_ENABLED?.trim().toLowerCase() !== "false" &&
        hasInstanceNavigationItem(instanceNavigation, googleSheetsReferenceSections),
      url:
        readOptional(env.GOOGLE_SHEETS_REFERENCE_URL) ??
        defaultGoogleSheetsReferenceUrl,
      responsibleColumn:
        readOptional(env.GOOGLE_SHEETS_RESPONSIBLE_COLUMN) ??
        defaultResponsibleColumn,
      locationColumn:
        readOptional(env.GOOGLE_SHEETS_INCIDENT_LOCATION_COLUMN) ??
        defaultLocationColumn,
      notificationEmailColumns:
        readList(env.GOOGLE_SHEETS_NOTIFICATION_EMAILS_COLUMN).length > 0
          ? readList(env.GOOGLE_SHEETS_NOTIFICATION_EMAILS_COLUMN)
          : defaultNotificationEmailColumns,
      maxUserIdColumns:
        readList(env.GOOGLE_SHEETS_MAX_USER_IDS_COLUMN).length > 0
          ? readList(env.GOOGLE_SHEETS_MAX_USER_IDS_COLUMN)
          : defaultMaxUserIdColumns,
      visitorNotificationEmailColumns:
        readList(env.GOOGLE_SHEETS_VISITOR_NOTIFICATION_EMAILS_COLUMN).length > 0
          ? readList(env.GOOGLE_SHEETS_VISITOR_NOTIFICATION_EMAILS_COLUMN)
          : defaultVisitorNotificationEmailColumns,
      visitorMaxUserIdColumns:
        readList(env.GOOGLE_SHEETS_VISITOR_MAX_USER_IDS_COLUMN).length > 0
          ? readList(env.GOOGLE_SHEETS_VISITOR_MAX_USER_IDS_COLUMN)
          : defaultVisitorMaxUserIdColumns,
      refractoryNotificationEmailColumns:
        readList(env.GOOGLE_SHEETS_REFRACTORY_NOTIFICATION_EMAILS_COLUMN)
          .length > 0
          ? readList(env.GOOGLE_SHEETS_REFRACTORY_NOTIFICATION_EMAILS_COLUMN)
          : defaultRefractoryNotificationEmailColumns,
      refractoryMaxUserIdColumns:
        readList(env.GOOGLE_SHEETS_REFRACTORY_MAX_USER_IDS_COLUMN).length > 0
          ? readList(env.GOOGLE_SHEETS_REFRACTORY_MAX_USER_IDS_COLUMN)
          : defaultRefractoryMaxUserIdColumns,
      refractoryReviewNotificationEmailColumns:
        readList(
          env.GOOGLE_SHEETS_REFRACTORY_REVIEW_NOTIFICATION_EMAILS_COLUMN,
        ).length > 0
          ? readList(
              env.GOOGLE_SHEETS_REFRACTORY_REVIEW_NOTIFICATION_EMAILS_COLUMN,
            )
          : defaultRefractoryReviewNotificationEmailColumns,
      refractoryReviewMaxUserIdColumns:
        readList(env.GOOGLE_SHEETS_REFRACTORY_REVIEW_MAX_USER_IDS_COLUMN)
          .length > 0
          ? readList(env.GOOGLE_SHEETS_REFRACTORY_REVIEW_MAX_USER_IDS_COLUMN)
          : defaultRefractoryReviewMaxUserIdColumns,
      cacheTtlMs: readNonNegativeInteger(
        env.GOOGLE_SHEETS_CACHE_TTL_MS,
        defaultGoogleSheetsCacheTtlMs,
      ),
      authMode: readGoogleSheetsAuthMode(env.GOOGLE_SHEETS_AUTH),
      serviceAccountKeyFile: readOptional(env.GOOGLE_SERVICE_ACCOUNT_KEY_FILE),
    },
    emailNotifications: readEmailNotificationConfig(env),
    maxNotifications: readMaxNotificationConfig(env),
  };
}

function readProductionSnapshotConfig(
  env: NodeJS.ProcessEnv,
  appEnv: SmbAppEnv,
  targetDatabaseUrl: string,
): ProductionSnapshotConfig {
  const enabledValue = readOptional(env.PRODUCTION_SNAPSHOT_ENABLED);

  if (
    enabledValue !== undefined &&
    enabledValue !== "true" &&
    enabledValue !== "false"
  ) {
    throw new Error("PRODUCTION_SNAPSHOT_ENABLED must be true or false.");
  }

  if (enabledValue !== "true") {
    return { enabled: false };
  }

  if (appEnv !== "test") {
    throw new Error(
      "PRODUCTION_SNAPSHOT_ENABLED must not be true in production.",
    );
  }

  const sourceDatabaseUrl = readRequired(env, "PRODUCTION_DATABASE_URL");
  const expectedTargetDatabase = readRequired(
    env,
    "PRODUCTION_SNAPSHOT_TARGET_DATABASE",
  );
  const actualTargetDatabase = readDatabaseName(
    targetDatabaseUrl,
    "DATABASE_URL",
  );
  const sourceDatabase = readDatabaseName(
    sourceDatabaseUrl,
    "PRODUCTION_DATABASE_URL",
  );

  if (actualTargetDatabase !== expectedTargetDatabase) {
    throw new Error(
      "PRODUCTION_SNAPSHOT_TARGET_DATABASE must exactly match the DATABASE_URL database name.",
    );
  }

  if (sourceDatabase === actualTargetDatabase) {
    throw new Error(
      "PRODUCTION_DATABASE_URL and DATABASE_URL must use different database names.",
    );
  }

  return {
    enabled: true,
    sourceDatabaseUrl,
    expectedTargetDatabase,
  };
}

function readDatabaseName(value: string, key: string) {
  let parsed: URL;

  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${key} must be a valid URL.`);
  }

  if (parsed.protocol !== "mysql:" && parsed.protocol !== "mariadb:") {
    throw new Error(`${key} must use mysql:// or mariadb://.`);
  }

  const databaseName = decodeURIComponent(parsed.pathname.slice(1));

  if (databaseName.length === 0 || databaseName.includes("/")) {
    throw new Error(`${key} must include exactly one database name.`);
  }

  return databaseName;
}

function readAppEnv(value: string | undefined): SmbAppEnv {
  const normalized = value?.trim().toLowerCase();

  if (normalized === undefined || normalized.length === 0) {
    return "test";
  }

  if (normalized === "test" || normalized === "production") {
    return normalized;
  }

  throw new Error("SMB_APP_ENV must be either test or production.");
}

function readDevAccessEnabled(
  value: string | undefined,
  appEnv: SmbAppEnv,
) {
  const normalized = value?.trim().toLowerCase();

  if (appEnv === "production") {
    if (normalized === "true") {
      throw new Error("DEV_ACCESS_ENABLED must not be true in production.");
    }

    return false;
  }

  if (normalized === undefined || normalized.length === 0) {
    return true;
  }

  if (normalized === "true") {
    return true;
  }

  if (normalized === "false") {
    return false;
  }

  throw new Error("DEV_ACCESS_ENABLED must be true or false.");
}

function readCookieName(value: string | undefined, appEnv: SmbAppEnv) {
  const fallback =
    appEnv === "production" ? "smb_session" : "smb_test_session";
  const normalized = readOptional(value) ?? fallback;

  if (!/^[A-Za-z0-9_-]{1,80}$/.test(normalized)) {
    throw new Error(
      "SESSION_COOKIE_NAME must contain only letters, numbers, underscores or dashes.",
    );
  }

  return normalized;
}

function readSessionTtlHours(value: string | undefined) {
  if (value === undefined || value.trim().length === 0) {
    return 12;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 720) {
    throw new Error("SESSION_TTL_HOURS must be an integer from 1 to 720.");
  }

  return parsed;
}

function readRequired(env: NodeJS.ProcessEnv, key: string) {
  const value = env[key]?.trim();

  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required env variable: ${key}`);
  }

  return value;
}

function readDatabaseBackupConfig(
  env: NodeJS.ProcessEnv,
  appEnv: SmbAppEnv,
  databaseUrl: string,
): DatabaseBackupConfig {
  const flag = readOptional(env.DATABASE_BACKUP_ENABLED)?.toLowerCase();

  if (flag !== undefined && flag !== "true" && flag !== "false") {
    throw new Error("DATABASE_BACKUP_ENABLED must be either true or false.");
  }

  if (!(flag === undefined ? appEnv === "production" : flag === "true")) {
    return { enabled: false };
  }

  const database = readDatabaseName(databaseUrl, "DATABASE_URL");
  const directory = readOptional(env.DATABASE_BACKUP_DIR) ??
    join(homedir(), "database-backups", readDatabaseBackupName(database));

  if (!isAbsolute(directory)) {
    throw new Error("DATABASE_BACKUP_DIR must be an absolute path.");
  }

  return {
    enabled: true,
    directory,
    database,
    keepDays: readDatabaseBackupKeepDays(env.DATABASE_BACKUP_KEEP_DAYS),
  };
}

function readDatabaseBackupKeepDays(value: string | undefined) {
  const trimmed = readOptional(value);

  if (trimmed === undefined) return defaultDatabaseBackupKeepDays;

  const days = Number(trimmed);

  if (!Number.isInteger(days) || days < 1 || days > maxDatabaseBackupKeepDays) {
    throw new Error(
      `DATABASE_BACKUP_KEEP_DAYS must be an integer from 1 to ${maxDatabaseBackupKeepDays}.`,
    );
  }

  return days;
}

function readWarehouse1cIntegrationConfig(
  env: NodeJS.ProcessEnv,
  appEnv: SmbAppEnv,
): Warehouse1cIntegrationConfig {
  /**
   * Переменная с общим ключом прежнего приёмника (до Basic Auth) может остаться в
   * чьём-то `.env`: сайт её не читает и стартует как обычно.
   */
  const reportsDirectory = readWarehouse1cReportsDirectory(
    env.ONEC_REPORTS_DIR,
  );
  const upload = readWarehouse1cUploadCredentials(env, reportsDirectory);
  const readOnlySourceDatabaseUrl = readOptional(
    env.ONEC_READ_ONLY_DATABASE_URL,
  );

  if (readOnlySourceDatabaseUrl === undefined) {
    return {
      ...(reportsDirectory === undefined ? {} : { reportsDirectory }),
      ...(upload === undefined ? {} : { upload }),
    };
  }

  if (appEnv === "production") {
    throw new Error(
      "ONEC_READ_ONLY_DATABASE_URL must not be set in production.",
    );
  }

  if (reportsDirectory !== undefined) {
    throw new Error(
      "ONEC_REPORTS_DIR must not be set together with ONEC_READ_ONLY_DATABASE_URL.",
    );
  }

  return { readOnlySourceDatabaseUrl };
}

const minWarehouse1cUploadPasswordLength = 16;

function readWarehouse1cUploadCredentials(
  env: NodeJS.ProcessEnv,
  reportsDirectory: string | undefined,
) {
  const user = readOptional(env.ONEC_UPLOAD_USER);
  // Пароль не обрезается: сравнивается ровно то, что задано.
  const password = env.ONEC_UPLOAD_PASSWORD === ""
    ? undefined
    : env.ONEC_UPLOAD_PASSWORD;

  if (user === undefined && password === undefined) return undefined;

  if (user === undefined || password === undefined) {
    throw new Error(
      "ONEC_UPLOAD_USER and ONEC_UPLOAD_PASSWORD must be set together",
    );
  }

  if (user.includes(":")) {
    throw new Error("ONEC_UPLOAD_USER must not contain a colon");
  }

  if (password.length < minWarehouse1cUploadPasswordLength) {
    throw new Error(
      `ONEC_UPLOAD_PASSWORD must be at least ${minWarehouse1cUploadPasswordLength} characters long`,
    );
  }

  if (reportsDirectory === undefined) {
    throw new Error(
      "ONEC_UPLOAD_USER and ONEC_UPLOAD_PASSWORD require ONEC_REPORTS_DIR",
    );
  }

  return { user, password };
}

function readWarehouse1cReportsDirectory(value: string | undefined) {
  const directory = readOptional(value);

  if (directory !== undefined && !isAbsolute(directory)) {
    throw new Error("ONEC_REPORTS_DIR must be an absolute path");
  }

  return directory;
}

function readOptional(value: string | undefined) {
  const trimmed = value?.trim();

  return trimmed === undefined || trimmed.length === 0 ? undefined : trimmed;
}

function readPort(value: string | undefined) {
  if (value === undefined || value.trim().length === 0) {
    return 3000;
  }

  return readPortNumber(value, "PORT");
}

function readSmtpPort(value: string | undefined) {
  if (value === undefined || value.trim().length === 0) {
    return 587;
  }

  return readPortNumber(value, "SMTP_PORT");
}

function readPortNumber(value: string, key: string) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`${key} must be an integer between 1 and 65535.`);
  }

  return parsed;
}

function readNonNegativeInteger(value: string | undefined, fallback: number) {
  if (value === undefined || value.trim().length === 0) {
    return fallback;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(
      "GOOGLE_SHEETS_CACHE_TTL_MS must be a non-negative integer.",
    );
  }

  return parsed;
}

function readGoogleSheetsAuthMode(value: string | undefined): GoogleSheetsAuthMode {
  const authMode = readOptional(value) ?? "public_csv";

  if (authMode === "public_csv" || authMode === "service_account") {
    return authMode;
  }

  throw new Error("GOOGLE_SHEETS_AUTH must be public_csv or service_account.");
}

function readEmailNotificationConfig(env: NodeJS.ProcessEnv): EmailNotificationConfig {
  const enabled = env.EMAIL_NOTIFICATIONS_ENABLED === "true";
  const from = readOptional(env.EMAIL_FROM);
  const smtpHost = readOptional(env.SMTP_HOST);
  const smtpUser = readOptional(env.SMTP_USER);
  const smtpPass = readOptional(env.SMTP_PASS);

  if (enabled && from === undefined) {
    throw new Error("EMAIL_FROM is required when EMAIL_NOTIFICATIONS_ENABLED=true.");
  }

  if (enabled && smtpHost === undefined) {
    throw new Error("SMTP_HOST is required when EMAIL_NOTIFICATIONS_ENABLED=true.");
  }

  if (
    enabled &&
    ((smtpUser === undefined && smtpPass !== undefined) ||
      (smtpUser !== undefined && smtpPass === undefined))
  ) {
    throw new Error("SMTP_USER and SMTP_PASS must be set together.");
  }

  return {
    enabled,
    from: from ?? "",
    subjectPrefix: env.EMAIL_SUBJECT_PREFIX?.trim() ?? defaultEmailSubjectPrefix,
    smtpHost,
    smtpPort: readSmtpPort(env.SMTP_PORT),
    smtpSecure: env.SMTP_SECURE === "true",
    smtpUser,
    smtpPass,
  };
}

function readMaxNotificationConfig(env: NodeJS.ProcessEnv): MaxNotificationConfig {
  const enabled = env.MAX_NOTIFICATIONS_ENABLED === "true";
  const botToken = readOptional(env.MAX_BOT_TOKEN);

  if (enabled && botToken === undefined) {
    throw new Error("MAX_BOT_TOKEN is required when MAX_NOTIFICATIONS_ENABLED=true.");
  }

  return {
    enabled,
    botToken,
    apiBaseUrl: readUrl(
      readOptional(env.MAX_API_BASE_URL) ?? defaultMaxApiBaseUrl,
      "MAX_API_BASE_URL",
    ),
    recipientIdType: readMaxRecipientIdType(env.MAX_RECIPIENT_ID_TYPE),
    subjectPrefix: env.MAX_SUBJECT_PREFIX?.trim() ?? defaultMaxSubjectPrefix,
    caCertFile: readOptional(env.MAX_CA_CERT_FILE),
  };
}

function readMaxRecipientIdType(value: string | undefined) {
  const recipientIdType = readOptional(value) ?? "user_id";

  if (recipientIdType === "user_id" || recipientIdType === "chat_id") {
    return recipientIdType;
  }

  throw new Error("MAX_RECIPIENT_ID_TYPE must be user_id or chat_id.");
}

function readUrl(value: string, key: string) {
  try {
    return new URL(value).toString().replace(/\/$/u, "");
  } catch {
    throw new Error(`${key} must be a valid URL.`);
  }
}

function readList(value: string | undefined) {
  return (
    value
      ?.split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0) ?? []
  );
}
