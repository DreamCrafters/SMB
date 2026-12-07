/**
 * Задача 158: ежедневная резервная копия БД экземпляра. Здесь только правила —
 * когда копия нужна, как называется файл и какие копии устарели; файлы и
 * процесс выгрузки — в `integrations/databaseBackups.ts`.
 */

/** Как часто процесс проверяет, есть ли копия за сегодня. */
export const databaseBackupPollMs = 15 * 60_000;

/** Копия дня делается с этого часа по Москве: ночью на сайте почти не работают. */
export const databaseBackupStartHour = 3;

/** После неудачи следующая попытка — не раньше чем через этот срок. */
export const databaseBackupRetryMs = 60 * 60_000;

export const defaultDatabaseBackupKeepDays = 30;
export const maxDatabaseBackupKeepDays = 3650;

const backupTimeZone = "Europe/Moscow";
const backupFileSuffix = ".sql.gz";
const partialFileSuffix = ".partial";
const dayMs = 86_400_000;

export type DatabaseBackupFile = {
  name: string;
  /** Московская дата копии `YYYY-MM-DD`. */
  day: string;
};

const backupClockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: backupTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function readBackupClock(now: Date) {
  const parts = Object.fromEntries(
    backupClockFormat.formatToParts(now).map((part) => [part.type, part.value]),
  );

  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    time: `${parts.hour}${parts.minute}${parts.second}`,
  };
}

/** Имя БД в имени файла и каталога: только латиница, цифры, `_` и `-`. */
export function readDatabaseBackupName(database: string) {
  return database.replace(/[^A-Za-z0-9_-]/gu, "_");
}

export function buildDatabaseBackupFileName(database: string, now: Date) {
  const clock = readBackupClock(now);

  return `${readDatabaseBackupName(database)}_${clock.day}_${clock.time}${backupFileSuffix}`;
}

export function buildDatabaseBackupPartialFileName(fileName: string) {
  return `${fileName}${partialFileSuffix}`;
}

/** Готовая копия этой БД или `undefined` для любого другого файла в каталоге. */
export function readDatabaseBackupFile(
  database: string,
  name: string,
): DatabaseBackupFile | undefined {
  const prefix = `${readDatabaseBackupName(database)}_`;

  if (!name.startsWith(prefix) || !name.endsWith(backupFileSuffix)) {
    return undefined;
  }

  const stamp = name.slice(prefix.length, -backupFileSuffix.length);
  const match = /^(\d{4}-\d{2}-\d{2})_\d{6}$/u.exec(stamp);

  return match === null ? undefined : { name, day: match[1]! };
}

/** Недописанная копия, оставшаяся от прерванной выгрузки. */
export function isDatabaseBackupPartialFile(database: string, name: string) {
  return name.endsWith(partialFileSuffix) &&
    readDatabaseBackupFile(database, name.slice(0, -partialFileSuffix.length)) !== undefined;
}

/** Копия нужна, если за сегодняшний московский день её ещё нет и час уже наступил. */
export function isDatabaseBackupDue(
  now: Date,
  backups: readonly DatabaseBackupFile[],
) {
  const clock = readBackupClock(now);

  return clock.hour >= databaseBackupStartHour &&
    !backups.some((backup) => backup.day === clock.day);
}

/**
 * Копии старше `keepDays` дней: копия от 07.12 при сроке 30 дней удаляется
 * 06.01. Самая свежая копия не удаляется никогда, даже если новые давно не
 * создаются.
 */
export function selectExpiredDatabaseBackups(
  now: Date,
  backups: readonly DatabaseBackupFile[],
  keepDays: number,
) {
  const today = readBackupClock(now).day;
  const lastExpiredDay = new Date(Date.parse(`${today}T00:00:00Z`) - keepDays * dayMs)
    .toISOString()
    .slice(0, 10);
  const newest = backups.reduce<DatabaseBackupFile | undefined>(
    (latest, backup) =>
      latest === undefined || backup.name > latest.name ? backup : latest,
    undefined,
  );

  return backups.filter((backup) =>
    backup !== newest && backup.day <= lastExpiredDay);
}
