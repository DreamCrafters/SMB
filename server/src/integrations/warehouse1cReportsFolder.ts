import { lstat, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  warehouse1cReportsFolderSource,
  type Warehouse1cReportsFolderStatus,
} from "../contracts/warehouse1c.js";
import type { DatabaseTransactionRunner } from "../db/transactionContext.js";
import type { Warehouse1cRepository } from "../repositories/warehouse1cRepository.js";
import {
  importWarehouse1cReport,
  maxWarehouse1cReportBytes,
} from "../services/warehouse1cReportImport.js";

/** Как часто сайт заглядывает в папку отчётов. */
export const warehouse1cReportsFolderPollMs = 30_000;

/**
 * Файл, изменённый позже этого срока назад, ещё может загружаться по FTP:
 * читать его рано, он дождётся следующего прохода.
 */
export const warehouse1cReportMinAgeMs = 10_000;

/** Длина имени в журнале (колонка `file_name`); ключ файла сравнивает так же. */
const maxFileNameLength = 255;

type FolderRepository = Pick<
  Warehouse1cRepository,
  "recordUpload" | "saveStockReport" | "hasUpload"
>;

type LogWarning = (message: string, detail?: unknown) => void;

/**
 * Читатель папки, в которую 1С по FTP кладёт файлы отчётов. Папка только
 * читается: файлы не удаляются, не переносятся и не переименовываются. Какой
 * файл уже прочитан, определяет ключ «имя + размер + время изменения»: он
 * хранится в памяти, а после перезапуска проверяется по журналу. Файл,
 * перезаписанный под тем же именем, получает новый ключ и читается заново, а
 * повторный импорт тех же данных безопасен — отчёт за дату и счёт заменяется
 * целиком.
 *
 * Исключение из прохода процесс не роняет: ошибки уходят в `warn` без
 * содержимого файлов и повторяются в логе не чаще раза на файл или на смену
 * состояния папки.
 */
export function createWarehouse1cReportsFolderReader({
  directory,
  repository,
  databaseTransaction,
  now = () => new Date(),
  minAgeMs = warehouse1cReportMinAgeMs,
  maxFileBytes = maxWarehouse1cReportBytes,
  warn = (message, detail) =>
    detail === undefined ? console.warn(message) : console.warn(message, detail),
}: {
  directory: string;
  repository: FolderRepository;
  databaseTransaction: DatabaseTransactionRunner;
  now?: () => Date;
  minAgeMs?: number;
  maxFileBytes?: number;
  warn?: LogWarning;
}) {
  const processed = new Set<string>();
  const warned = new Set<string>();
  let status: Warehouse1cReportsFolderStatus = { state: "waiting" };
  let running: Promise<void> | undefined;
  let stopped = false;

  async function listFiles() {
    const entries = await readdir(directory, { withFileTypes: true });
    const files: { name: string; size: number; modifiedMs: number }[] = [];

    for (const entry of entries) {
      // Подпапки, символические ссылки и скрытые файлы в отчёты не берутся.
      if (!entry.isFile() || entry.name.startsWith(".")) continue;

      try {
        const stats = await lstat(join(directory, entry.name));

        if (!stats.isFile()) continue;

        files.push({
          name: entry.name,
          size: stats.size,
          modifiedMs: Math.trunc(stats.mtimeMs),
        });
      } catch (error) {
        // Файл исчез между чтением папки и `stat`: молча пропускаем.
        if (readErrorCode(error) === "ENOENT") continue;
        throw error;
      }
    }

    // Более поздний файл за ту же дату должен заменить более ранний.
    return files.sort((left, right) =>
      left.modifiedMs - right.modifiedMs ||
      (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
  }

  async function processFile(file: {
    name: string;
    size: number;
    modifiedMs: number;
  }) {
    const key = readFileKey(file);

    if (processed.has(key)) return;
    // Файл мог ещё загружаться по FTP: дождёмся, пока он «устоится».
    if (now().getTime() - file.modifiedMs < minAgeMs) return;

    const journalKey = {
      source: warehouse1cReportsFolderSource,
      fileName: file.name.slice(0, maxFileNameLength),
      fileSize: file.size,
      sentAt: new Date(file.modifiedMs).toISOString(),
    };

    try {
      // К базе обращаемся только для ключа, которого нет в памяти (после
      // перезапуска): записанный в журнале файл повторно не читается.
      if (await repository.hasUpload(journalKey)) {
        processed.add(key);
        return;
      }

      let content: Buffer | undefined;

      if (file.size <= maxFileBytes) {
        try {
          content = await readFile(join(directory, file.name));
        } catch (error) {
          // Файл исчез между `stat` и чтением: молча пропускаем.
          if (readErrorCode(error) === "ENOENT") return;
          throw error;
        }

        // Размер изменился после `stat`: файл дописывается, возьмём его позже.
        if (content.length !== file.size) return;
      }

      await importWarehouse1cReport({
        repository,
        databaseTransaction,
        maxBytes: maxFileBytes,
        file: {
          fileName: file.name,
          fileSize: file.size,
          ...(content === undefined ? {} : { content }),
          source: warehouse1cReportsFolderSource,
          sentAt: journalKey.sentAt,
        },
      });
      processed.add(key);
      warned.delete(key);
    } catch (error) {
      // Сбой чтения или базы: файл не считается прочитанным и повторится.
      if (!warned.has(key)) {
        warned.add(key);
        warn("warehouse_1c_reports_folder.file_failed", readErrorCode(error));
      }
    }
  }

  async function pass() {
    let files: Awaited<ReturnType<typeof listFiles>>;

    try {
      files = await listFiles();
    } catch (error) {
      // Предупреждение — один раз на смену состояния, а не каждые 30 секунд.
      if (status.state !== "unavailable") {
        warn("warehouse_1c_reports_folder.unavailable", readErrorCode(error));
      }
      status = { state: "unavailable", checkedAt: now().toISOString() };
      return;
    }

    if (status.state === "unavailable") {
      warn("warehouse_1c_reports_folder.available");
    }

    // Ключи исчезнувших файлов не копим: вернувшийся файл проверит журнал.
    const present = new Set(files.map(readFileKey));

    for (const key of processed) if (!present.has(key)) processed.delete(key);
    for (const key of warned) if (!present.has(key)) warned.delete(key);

    for (const file of files) {
      if (stopped) break;
      await processFile(file);
    }

    status = {
      state: "ok",
      checkedAt: now().toISOString(),
      fileCount: files.length,
    };
  }

  return {
    readStatus: (): Warehouse1cReportsFolderStatus => status,
    /** Один проход; пока идёт предыдущий, второй не стартует. */
    run() {
      if (stopped) return Promise.resolve();

      running ??= pass()
        .catch((error) => {
          warn("warehouse_1c_reports_folder.pass_failed", readErrorCode(error));
        })
        .finally(() => {
          running = undefined;
        });

      return running;
    },
    async stop() {
      stopped = true;
      await running;
    },
  };
}

export type Warehouse1cReportsFolderReader = ReturnType<
  typeof createWarehouse1cReportsFolderReader
>;

/**
 * Запускает проходы по таймеру: первый сразу, дальше через `pollMs` после
 * завершения предыдущего, поэтому проходы не накладываются. Возвращённая
 * функция останавливает таймер и дожидается текущего прохода.
 */
export function startWarehouse1cReportsFolderReader(
  reader: Pick<Warehouse1cReportsFolderReader, "run" | "stop">,
  pollMs = warehouse1cReportsFolderPollMs,
) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Promise<void> | undefined;

  function tick() {
    pending = reader.run().finally(() => {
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
    await reader.stop();
    await pending;
  };
}

function readFileKey(file: { name: string; size: number; modifiedMs: number }) {
  return `${file.name}\u0000${file.size}\u0000${file.modifiedMs}`;
}

/** В лог идёт только код ошибки: ни содержимого файлов, ни текста запросов. */
function readErrorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : error instanceof Error
      ? error.name
      : "unknown";
}
