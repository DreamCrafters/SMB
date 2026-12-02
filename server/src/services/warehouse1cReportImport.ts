import { createHash } from "node:crypto";
import type { DatabaseTransactionRunner } from "../db/transactionContext.js";
import {
  parseWarehouse1cStockReport,
  type ParsedWarehouse1cStockReport,
} from "../domain/warehouse1cStockReport.js";
import {
  readXlsxWorkbook,
  XlsxFormatError,
} from "../integrations/xlsxWorkbook.js";
import type {
  Warehouse1cRepository,
  Warehouse1cUploadRecord,
} from "../repositories/warehouse1cRepository.js";

/** Выгрузка остатков — это несколько сотен строк, мегабайты не нужны. */
export const maxWarehouse1cReportBytes = 20_000_000;

const maxFileNameLength = 255;

type ImportRepository = Pick<
  Warehouse1cRepository,
  "recordUpload" | "saveStockReport"
>;

export type Warehouse1cSavedReport = {
  accountCode: string;
  rows: number;
  replaced: boolean;
};

/**
 * Файл отчёта 1С, который сайт собирается принять. `source` и `sentAt`
 * сохраняются как есть: у файла из папки отчётов это её название и время
 * изменения файла.
 */
export type Warehouse1cReportFile = {
  fileName: string;
  /** Настоящий размер файла: у слишком большого содержимое не читается. */
  fileSize: number;
  /** Не нужно, если файл больше предела: тогда его не читают вовсе. */
  content?: Buffer;
  source?: string;
  sentAt?: string;
};

export type Warehouse1cReportImportOutcome = {
  /** 200 — принят, 413 — слишком большой, 415 — не `.xlsx`. */
  statusCode: 200 | 413 | 415;
  /** Остатки разобраны и сохранены; иначе файл только лежит в журнале. */
  parsed: boolean;
  message: string;
  reportDate?: string;
  reports?: Warehouse1cSavedReport[];
  rows?: number;
  skippedDuplicates?: number;
};

/**
 * Сводная выгрузка держит несколько счетов, и каждый сохраняется отдельным
 * отчётом. Всё одной транзакцией: половина загруженных счетов хуже, чем
 * отклонённый файл.
 */
export async function saveWarehouse1cStockReports({
  repository,
  databaseTransaction,
  report,
  file,
}: {
  repository: Pick<Warehouse1cRepository, "saveStockReport">;
  databaseTransaction: DatabaseTransactionRunner;
  report: ParsedWarehouse1cStockReport;
  file: {
    fileName: string;
    fileChecksum: string;
    fileSize: number;
    source?: string;
    sentAt?: string;
  };
}): Promise<Warehouse1cSavedReport[]> {
  return databaseTransaction.run(async () => {
    const results: Warehouse1cSavedReport[] = [];

    for (const account of report.accounts) {
      const result = await repository.saveStockReport({
        accountCode: account.accountCode,
        accountLabel: account.accountLabel,
        reportDate: report.reportDate,
        fileName: file.fileName,
        fileChecksum: file.fileChecksum,
        fileSize: file.fileSize,
        ...(file.source === undefined ? {} : { source: file.source }),
        ...(file.sentAt === undefined ? {} : { sentAt: file.sentAt }),
        balances: account.balances,
      });

      results.push({
        accountCode: account.accountCode,
        rows: result.rowCount,
        replaced: result.isReplaced,
      });
    }

    return results;
  });
}

/**
 * Разбор файла отчёта 1С, сохранение остатков по счетам и запись журнала —
 * одним вызовом. Читатель папки отчётов вызывает его на каждый новый файл.
 *
 * 1С меняет структуру отчёта, и отказ на нераспознанный файл терял его целиком.
 * Такой файл принимается и сохраняется: остатки не обновляются, но выгрузку
 * видно в журнале и можно открыть как есть. Причина хранится там же, поэтому
 * «принят» не значит «разобран». Сбой записи в базу остатков выбрасывается
 * наружу: файл не считается прочитанным, и вызывающий повторит его позже.
 */
export async function importWarehouse1cReport({
  repository,
  databaseTransaction,
  file,
  maxBytes = maxWarehouse1cReportBytes,
}: {
  repository: ImportRepository;
  databaseTransaction: DatabaseTransactionRunner;
  file: Warehouse1cReportFile;
  /** Предел размера файла; параметром он нужен только проверкам. */
  maxBytes?: number;
}): Promise<Warehouse1cReportImportOutcome> {
  const fileName = file.fileName.slice(0, maxFileNameLength);
  const sender = {
    ...(file.source === undefined || file.source === ""
      ? {}
      : { source: file.source }),
    ...(file.sentAt === undefined || file.sentAt === ""
      ? {}
      : { sentAt: file.sentAt }),
  };

  if (file.fileSize > maxBytes) {
    const message = "Файл отчёта больше 20 МБ.";

    // Содержимое не читается и не хранится: в журнал идут имя и размер.
    await recordJournal(repository, {
      outcome: "rejected",
      statusCode: 413,
      fileName,
      fileSize: file.fileSize,
      ...sender,
      errorMessage: message,
    });

    return { statusCode: 413, parsed: false, message };
  }

  const content = file.content ?? Buffer.alloc(0);
  const fileChecksum = createHash("sha256").update(content).digest("hex");
  const stored = {
    fileName,
    fileSize: content.length,
    fileChecksum,
    fileContent: content,
    ...sender,
  };

  if (!/\.xlsx$/iu.test(file.fileName)) {
    const message = "Отчёт принимается только в формате .xlsx.";

    await recordJournal(repository, {
      outcome: "rejected",
      statusCode: 415,
      ...stored,
      errorMessage: message,
    });

    return { statusCode: 415, parsed: false, message };
  }

  let parsed;

  try {
    parsed = parseWarehouse1cStockReport(readXlsxWorkbook(content));
  } catch (error) {
    if (!(error instanceof XlsxFormatError)) throw error;

    return storeUnparsed(repository, stored, error.message);
  }

  if (!parsed.ok) {
    return storeUnparsed(repository, stored, parsed.errors.join(" "));
  }

  const report = parsed.value;
  const saved = await saveWarehouse1cStockReports({
    repository,
    databaseTransaction,
    report,
    file: {
      fileName,
      fileChecksum,
      fileSize: content.length,
      source: file.source ?? "",
      sentAt: file.sentAt ?? "",
    },
  });
  const rows = saved.reduce((total, item) => total + item.rows, 0);

  await recordJournal(repository, {
    outcome: "accepted",
    statusCode: 200,
    ...stored,
    reportDate: report.reportDate,
    accounts: saved.map((item) => item.accountCode).join(", ").slice(0, 255),
    rowCount: rows,
  });

  return {
    statusCode: 200,
    parsed: true,
    message: `Остатки за ${report.reportDate}: ${
      saved
        .map((item) => `счёт ${item.accountCode} — ${item.rows} строк`)
        .join(", ")
    }.`,
    reportDate: report.reportDate,
    reports: saved,
    rows,
    skippedDuplicates: report.skippedDuplicates,
  };
}

async function storeUnparsed(
  repository: ImportRepository,
  stored: Omit<Warehouse1cUploadRecord, "outcome" | "statusCode">,
  reason: string,
): Promise<Warehouse1cReportImportOutcome> {
  await recordJournal(repository, {
    outcome: "accepted",
    statusCode: 200,
    ...stored,
    errorMessage: reason,
  });

  return {
    statusCode: 200,
    parsed: false,
    message: `Файл принят и сохранён, но остатки из него не разобраны: ${reason}`,
  };
}

/**
 * Запись журнала не должна ломать сам импорт: остатки уже сохранены, и
 * падение журнала — не повод считать принятый файл непрочитанным.
 */
async function recordJournal(
  repository: ImportRepository,
  record: Warehouse1cUploadRecord,
) {
  try {
    await repository.recordUpload(record);
  } catch (error) {
    console.warn("warehouse_1c_upload.journal_write_failed", error);
  }
}
