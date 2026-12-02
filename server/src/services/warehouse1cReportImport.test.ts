import assert from "node:assert/strict";
import test from "node:test";
import {
  buildStockReportWorkbookFile,
  buildUnknownStructureWorkbookFile,
  buildUnreadableWorkbookFile,
} from "../integrations/warehouse1cReportFixtures.js";
import type {
  Warehouse1cRepository,
  Warehouse1cStockReportImport,
  Warehouse1cUploadRecord,
} from "../repositories/warehouse1cRepository.js";
import {
  importWarehouse1cReport,
  maxWarehouse1cReportBytes,
} from "./warehouse1cReportImport.js";

const transaction = { async run<T>(operation: () => Promise<T>) { return operation(); } };

function buildRepository(options: { failJournal?: boolean } = {}) {
  const saved: Warehouse1cStockReportImport[] = [];
  const journal: Warehouse1cUploadRecord[] = [];
  const repository: Pick<Warehouse1cRepository, "recordUpload" | "saveStockReport"> = {
    async recordUpload(input) {
      if (options.failJournal === true) throw new Error("journal down");
      journal.push(input);
    },
    async saveStockReport(input) {
      saved.push(input);
      return {
        reportId: `report-${input.accountCode}`,
        rowCount: input.balances.length,
        isReplaced: false,
      };
    },
  };

  return { repository, saved, journal };
}

test("1C import of a summary file saves one report per account and journals it", async () => {
  const { repository, saved, journal } = buildRepository();
  const content = buildStockReportWorkbookFile();
  const outcome = await importWarehouse1cReport({
    repository,
    databaseTransaction: transaction,
    file: {
      fileName: "Остатки.xlsx",
      fileSize: content.length,
      content,
      source: "1С:Предприятие",
      sentAt: "2026-08-23T06:29:00",
    },
  });

  assert.equal(outcome.statusCode, 200);
  assert.equal(outcome.parsed, true);
  // Дата и счета приходят из файла, а не из запроса.
  assert.equal(outcome.reportDate, "2026-08-23");
  assert.equal(outcome.rows, 3);
  assert.deepEqual(outcome.reports, [
    { accountCode: "43", rows: 2, replaced: false },
    { accountCode: "10.01", rows: 1, replaced: false },
  ]);
  // Сводная выгрузка сохраняется отдельным отчётом на каждый счёт.
  assert.deepEqual(
    saved.map((report) => ({
      accountCode: report.accountCode,
      accountLabel: report.accountLabel,
      reportDate: report.reportDate,
      source: report.source,
      sentAt: report.sentAt,
      balances: report.balances,
    })),
    [
      {
        accountCode: "43",
        accountLabel: "Счёт 43 (Готовая продукция)",
        reportDate: "2026-08-23",
        source: "1С:Предприятие",
        sentAt: "2026-08-23T06:29:00",
        balances: [
          {
            nomenclature: "ШБ-15 кер",
            openingBalance: "594262.58",
            closingBalance: "594262.58",
            openingQuantity: "",
            closingQuantity: "",
          },
          {
            nomenclature: "ША-22 (вес 1,32)",
            openingBalance: "-2045.53",
            closingBalance: "-2045.53",
            openingQuantity: "",
            closingQuantity: "",
          },
        ],
      },
      {
        accountCode: "10.01",
        accountLabel: "Счёт 10.01 (Материалы)",
        reportDate: "2026-08-23",
        source: "1С:Предприятие",
        sentAt: "2026-08-23T06:29:00",
        balances: [
          {
            nomenclature: "ГАС-порошок",
            openingBalance: "277693.47",
            closingBalance: "277693.47",
            openingQuantity: "",
            closingQuantity: "",
          },
        ],
      },
    ],
  );
  assert.equal(journal.length, 1);
  assert.equal(journal[0]?.outcome, "accepted");
  assert.equal(journal[0]?.statusCode, 200);
  assert.equal(journal[0]?.fileName, "Остатки.xlsx");
  assert.equal(journal[0]?.reportDate, "2026-08-23");
  assert.equal(journal[0]?.accounts, "43, 10.01");
  assert.equal(journal[0]?.rowCount, 3);
  assert.equal(journal[0]?.source, "1С:Предприятие");
  assert.equal(journal[0]?.sentAt, "2026-08-23T06:29:00");
  // Оригинал ложится в журнал целиком: выгрузку можно скачать и открыть.
  assert.equal(journal[0]?.fileContent?.length, journal[0]?.fileSize);
  assert.equal(journal[0]?.fileChecksum?.length, 64);
  assert.equal(journal[0]?.errorMessage, undefined);
});

test("1C import of the hierarchical report saves amounts and quantities", async () => {
  const { repository, saved, journal } = buildRepository();
  const content = buildUnknownStructureWorkbookFile();
  const outcome = await importWarehouse1cReport({
    repository,
    databaseTransaction: transaction,
    file: { fileName: "report_20260909.xlsx", fileSize: content.length, content },
  });

  assert.equal(outcome.statusCode, 200);
  assert.equal(outcome.parsed, true);
  // Дата берётся из конца периода отчёта.
  assert.equal(outcome.reportDate, "2026-09-09");
  // Итог по счёту и строка склада в разрез не идут — только номенклатура.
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
  assert.equal(journal[0]?.outcome, "accepted");
  assert.equal(journal[0]?.reportDate, "2026-09-09");
});

test("1C import of an unknown structure is stored instead of refused", async () => {
  const { repository, saved, journal } = buildRepository();
  const content = buildUnreadableWorkbookFile();
  const outcome = await importWarehouse1cReport({
    repository,
    databaseTransaction: transaction,
    file: { fileName: "report.xlsx", fileSize: content.length, content },
  });

  // Незнакомая структура не теряет файл: он принимается без разбора.
  assert.equal(outcome.statusCode, 200);
  assert.equal(outcome.parsed, false);
  assert.match(outcome.message, /не разобраны/u);
  // Остатки при этом не трогаются: разбирать было нечего.
  assert.equal(saved.length, 0);
  // В журнале выгрузка принята, но без разбора — с причиной и с файлом.
  assert.equal(journal.length, 1);
  assert.equal(journal[0]?.outcome, "accepted");
  assert.equal(journal[0]?.statusCode, 200);
  assert.equal(journal[0]?.reportDate, undefined);
  assert.match(journal[0]?.errorMessage ?? "", /Не нашли шапку таблицы/u);
  assert.ok((journal[0]?.fileContent?.length ?? 0) > 0);
});

test("1C import refuses a file that is not xlsx", async () => {
  const { repository, saved, journal } = buildRepository();
  const content = Buffer.from("not a workbook", "utf8");
  const outcome = await importWarehouse1cReport({
    repository,
    databaseTransaction: transaction,
    file: { fileName: "report.xls", fileSize: content.length, content },
  });

  assert.equal(outcome.statusCode, 415);
  assert.equal(outcome.message, "Отчёт принимается только в формате .xlsx.");
  assert.equal(saved.length, 0);
  assert.equal(journal[0]?.outcome, "rejected");
  assert.equal(journal[0]?.statusCode, 415);
  assert.equal(journal[0]?.errorMessage, "Отчёт принимается только в формате .xlsx.");
  assert.equal(journal[0]?.fileName, "report.xls");
});

test("1C import refuses a file over the size limit without reading it", async () => {
  const { repository, saved, journal } = buildRepository();
  const outcome = await importWarehouse1cReport({
    repository,
    databaseTransaction: transaction,
    file: {
      fileName: "huge.xlsx",
      fileSize: maxWarehouse1cReportBytes + 1,
      // Даже если содержимое передали, у слишком большого файла оно не хранится.
      content: buildStockReportWorkbookFile(),
    },
  });

  assert.equal(outcome.statusCode, 413);
  assert.equal(outcome.message, "Файл отчёта больше 20 МБ.");
  assert.equal(saved.length, 0);
  assert.equal(journal[0]?.outcome, "rejected");
  assert.equal(journal[0]?.statusCode, 413);
  assert.equal(journal[0]?.fileName, "huge.xlsx");
  assert.equal(journal[0]?.fileSize, maxWarehouse1cReportBytes + 1);
  assert.equal(journal[0]?.fileContent, undefined);
  assert.equal(journal[0]?.fileChecksum, undefined);
});

test("1C import survives a journal failure", async () => {
  const { repository, saved } = buildRepository({ failJournal: true });
  const content = buildStockReportWorkbookFile();
  const originalWarn = console.warn;
  console.warn = () => {};

  try {
    const outcome = await importWarehouse1cReport({
      repository,
      databaseTransaction: transaction,
      file: { fileName: "Остатки.xlsx", fileSize: content.length, content },
    });

    // Остатки уже сохранены: сбой журнала не делает файл непрочитанным.
    assert.equal(outcome.parsed, true);
    assert.equal(saved.length, 2);
  } finally {
    console.warn = originalWarn;
  }
});
