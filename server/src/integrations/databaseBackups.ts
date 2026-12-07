import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { createWriteStream } from "node:fs";
import { chmod, mkdir, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Transform, type Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";
import type { RowDataPacket } from "mysql2/promise";
import { buildDatabasePoolOptions, type DatabasePool } from "../db/pool.js";
import {
  buildDatabaseBackupFileName,
  buildDatabaseBackupPartialFileName,
  databaseBackupPollMs,
  databaseBackupRetryMs,
  isDatabaseBackupDue,
  isDatabaseBackupPartialFile,
  readDatabaseBackupFile,
  selectExpiredDatabaseBackups,
  type DatabaseBackupFile,
} from "../domain/databaseBackups.js";

/** Пишет сжатую выгрузку БД в `output`; отказ — копия не годится. */
export type DumpDatabase = (output: Writable, signal: AbortSignal) => Promise<void>;

/** Блокировка копии на всю БД; `undefined` — копию уже делает другой процесс. */
export type AcquireDatabaseBackupLock = () => Promise<
  (() => Promise<void>) | undefined
>;

type Log = (message: string, detail?: unknown) => void;

/** Причина неудачи, которую можно показать в логе: без пароля и строки подключения. */
export class DatabaseBackupError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DatabaseBackupError";
  }
}

/** Файл с причиной последней неудачи рядом с копиями; удаляется после успешной копии. */
export const databaseBackupFailureFileName = "last-failure.json";

const dumpBinaries = ["mariadb-dump", "mysqldump"];
/** Последняя строка штатной выгрузки: без неё файл оборван. */
const dumpCompletedMarker = "-- Dump completed";
const dumpTailLength = 256;
const maxErrorMessageLength = 300;

/**
 * Аргументы выгрузки по `DATABASE_URL`: одна транзакция только на чтение, без
 * блокировки таблиц сайта. Пароль идёт процессу через `MYSQL_PWD`, а не в
 * аргументах, которые видны в списке процессов.
 */
export function buildDatabaseDumpCommand(databaseUrl: string) {
  const options = buildDatabasePoolOptions(databaseUrl);
  const args = [
    "--single-transaction",
    "--quick",
    "--skip-lock-tables",
    "--no-tablespaces",
    "--hex-blob",
    "--default-character-set=utf8mb4",
    `--user=${options.user}`,
    ...(options.socketPath === undefined
      ? [`--host=${options.host}`, `--port=${options.port}`]
      : [`--socket=${options.socketPath}`]),
    String(options.database),
  ];

  return { args, password: options.password ?? "" };
}

/**
 * Выгрузка внешней программой `mariadb-dump` (или `mysqldump`, если первой
 * нет), сжатая gzip. Удачей считается код 0 и штатная последняя строка.
 */
export function createDatabaseDump(
  databaseUrl: string,
  binaries: readonly string[] = dumpBinaries,
): DumpDatabase {
  const command = buildDatabaseDumpCommand(databaseUrl);

  return async (output, signal) => {
    for (const [index, binary] of binaries.entries()) {
      try {
        await runDump(binary, command, output, signal);
        return;
      } catch (error) {
        const notFound = error instanceof DatabaseBackupError &&
          error.code === "dump_binary_missing";

        if (!notFound || index === binaries.length - 1) throw error;
      }
    }
  };
}

async function runDump(
  binary: string,
  command: ReturnType<typeof buildDatabaseDumpCommand>,
  output: Writable,
  signal: AbortSignal,
) {
  // Только нужное программе: остальные секреты сайта из окружения ей не передаются.
  const child = spawn(binary, command.args, {
    env: {
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      ...(process.env.HOME === undefined ? {} : { HOME: process.env.HOME }),
      ...(command.password.length > 0 ? { MYSQL_PWD: command.password } : {}),
    },
    stdio: ["ignore", "pipe", "pipe"],
    signal,
  });
  // Ошибку запуска и завершение слушаем сразу, чтобы ни одно событие не потерялось.
  const exit = new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code));
  });

  try {
    await new Promise<void>((resolve, reject) => {
      child.once("spawn", resolve);
      exit.catch(reject);
    });
  } catch (error) {
    // Программы нет: выход ещё не тронут, можно попробовать следующую.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new DatabaseBackupError("dump_binary_missing", `${binary} not found`);
    }

    throw error;
  }

  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    if (stderr.length < maxErrorMessageLength) stderr += chunk;
  });

  let tail = "";
  const watchTail = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      tail = (tail + chunk.toString("latin1")).slice(-dumpTailLength);
      callback(null, chunk);
    },
  });

  let code: number | null;

  try {
    [code] = await Promise.all([
      exit,
      pipeline(child.stdout, watchTail, createGzip(), output, { signal }),
    ]);
  } finally {
    // Запись оборвалась (например, кончилось место): выгрузка дальше не нужна.
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }

  if (code !== 0) {
    throw new DatabaseBackupError(
      "dump_failed",
      `${binary} exited with code ${code}: ${readFirstLine(stderr)}`,
    );
  }

  if (!tail.includes(dumpCompletedMarker)) {
    throw new DatabaseBackupError(
      "dump_incomplete",
      `${binary} output has no completion marker`,
    );
  }
}

/**
 * Блокировка на соединении БД: если процесс умрёт посреди копии, сервер БД
 * сам её снимет. Имена блокировок общие для всего сервера MariaDB (на Jino на
 * нём лежат БД всех экземпляров), поэтому имя включает хеш имени БД и
 * укладывается в 64 символа.
 */
export function createDatabaseBackupLock(
  pool: DatabasePool,
  database: string,
): AcquireDatabaseBackupLock {
  const lockName = `smb:database_backup:${createHash("sha256").update(database).digest("hex").slice(0, 32)}`;

  return async () => {
    const connection = await pool.getConnection();

    try {
      const [rows] = await connection.query<RowDataPacket[]>(
        "select get_lock(?, 0) as acquired",
        [lockName],
      );

      if (Number(rows[0]?.acquired) !== 1) {
        connection.release();
        return undefined;
      }
    } catch (error) {
      connection.release();
      throw error;
    }

    return async () => {
      try {
        await connection.query("select release_lock(?)", [lockName]);
      } finally {
        connection.release();
      }
    };
  };
}

/**
 * Ежедневная копия БД в `directory` (каталог `0700`, файлы `0600`). Копия
 * пишется во временный файл и получает своё имя только после удачной
 * выгрузки, поэтому в каталоге не бывает оборванных копий под видом готовых.
 * После новой копии удаляются копии старше `keepDays` дней.
 *
 * Если процесс сайта ночью не работал, копия делается при первом его запуске
 * после начала дня копий. Ошибка процесс не роняет: она уходит в `warn` и в
 * `last-failure.json` в каталоге копий, а следующая попытка будет не раньше
 * чем через `retryMs`.
 */
export function createDatabaseBackupRunner({
  directory,
  database,
  keepDays,
  dump,
  acquireLock,
  now = () => new Date(),
  retryMs = databaseBackupRetryMs,
  log = (message, detail) => console.log(message, detail),
  warn = (message, detail) => console.warn(message, detail),
}: {
  directory: string;
  database: string;
  keepDays: number;
  dump: DumpDatabase;
  acquireLock: AcquireDatabaseBackupLock;
  now?: () => Date;
  retryMs?: number;
  log?: Log;
  warn?: Log;
}) {
  const controller = new AbortController();
  let running: Promise<void> | undefined;
  let lastFailureAt: number | undefined;

  async function listDirectory() {
    const names = await readdir(directory);
    const backups = names
      .map((name) => readDatabaseBackupFile(database, name))
      .filter((backup): backup is DatabaseBackupFile => backup !== undefined);

    return {
      backups,
      partials: names.filter((name) => isDatabaseBackupPartialFile(database, name)),
    };
  }

  async function recordFailure(error: unknown) {
    lastFailureAt = now().getTime();
    const failure = {
      at: now().toISOString(),
      code: error instanceof DatabaseBackupError ? error.code : readErrorCode(error),
      message: readErrorMessage(error),
    };

    warn("database_backup.failed", failure);
    await writeFile(
      join(directory, databaseBackupFailureFileName),
      `${JSON.stringify(failure, null, 2)}\n`,
      { mode: 0o600 },
    ).catch(() => undefined);
  }

  async function backUp(backups: readonly DatabaseBackupFile[], partials: readonly string[]) {
    // Остатки прерванной выгрузки: под блокировкой их никто не пишет.
    for (const name of partials) await rm(join(directory, name), { force: true });

    const startedAt = now();
    const fileName = buildDatabaseBackupFileName(database, startedAt);
    const partialPath = join(directory, buildDatabaseBackupPartialFileName(fileName));
    const filePath = join(directory, fileName);

    const output = createWriteStream(partialPath, { flags: "wx", mode: 0o600 });
    // Ошибку записи сообщает отказ выгрузки; запоздавшее событие после закрытия
    // файла без слушателя уронило бы весь процесс сайта.
    output.on("error", () => undefined);

    try {
      await once(output, "ready");
      await dump(output, controller.signal);
      await rename(partialPath, filePath);
    } finally {
      // Выгрузка могла не начаться: файл закрывается на любом исходе.
      output.destroy();
      await rm(partialPath, { force: true }).catch(() => undefined);
    }

    // Копия готова: сбой уборки ниже — не провал копии.
    lastFailureAt = undefined;

    try {
      const { size } = await stat(filePath);
      await rm(join(directory, databaseBackupFailureFileName), { force: true });
      log("database_backup.completed", { file: fileName, bytes: size });

      const created = readDatabaseBackupFile(database, fileName)!;
      for (const expired of selectExpiredDatabaseBackups(now(), [...backups, created], keepDays)) {
        await rm(join(directory, expired.name), { force: true });
      }
    } catch (error) {
      warn("database_backup.cleanup_failed", readErrorCode(error));
    }
  }

  async function pass() {
    if (lastFailureAt !== undefined && now().getTime() - lastFailureAt < retryMs) return;

    try {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      // Каталог мог быть создан раньше с другими правами; файлы копий закрыты и без этого.
      await chmod(directory, 0o700).catch(() => undefined);

      if (!isDatabaseBackupDue(now(), (await listDirectory()).backups)) return;

      const release = await acquireLock();
      if (release === undefined) return;

      try {
        // Пока ждали блокировку, копию мог сделать другой процесс сайта.
        const { backups, partials } = await listDirectory();
        if (isDatabaseBackupDue(now(), backups)) await backUp(backups, partials);
      } finally {
        await release().catch(() => undefined);
      }
    } catch (error) {
      if (!controller.signal.aborted) await recordFailure(error);
    }
  }

  return {
    /** Одна проверка; пока идёт предыдущая, вторая не стартует. */
    run() {
      if (controller.signal.aborted) return Promise.resolve();

      running ??= pass().finally(() => {
        running = undefined;
      });

      return running;
    },
    /** Прерывает идущую выгрузку (её временный файл удаляется) и дожидается её. */
    async stop() {
      controller.abort();
      await running;
    },
  };
}

export type DatabaseBackupRunner = ReturnType<typeof createDatabaseBackupRunner>;

/**
 * Проверки по таймеру: первая сразу, дальше через `pollMs` после завершения
 * предыдущей. Возвращённая функция останавливает таймер и идущую выгрузку.
 */
export function startDatabaseBackups(
  runner: Pick<DatabaseBackupRunner, "run" | "stop">,
  pollMs = databaseBackupPollMs,
) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Promise<void> | undefined;

  function tick() {
    pending = runner.run().finally(() => {
      if (!stopped) {
        timer = setTimeout(tick, pollMs);
        timer.unref();
      }
    });
  }

  tick();

  return async () => {
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
    await runner.stop();
    await pending;
  };
}

function readFirstLine(text: string) {
  return text.trim().split(/\r?\n/u)[0]?.slice(0, maxErrorMessageLength) ?? "";
}

function readErrorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : error instanceof Error
      ? error.name
      : "unknown";
}

function readErrorMessage(error: unknown) {
  return readFirstLine(error instanceof Error ? error.message : String(error));
}
