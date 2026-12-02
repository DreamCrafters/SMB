import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { warehouse1cReportsFolderSource } from "../contracts/warehouse1c.js";
import type {
  Warehouse1cRepository,
  Warehouse1cStockReportImport,
  Warehouse1cUploadRecord,
} from "../repositories/warehouse1cRepository.js";
import {
  buildStockReportWorkbookFile,
  buildUnknownStructureWorkbookFile,
  buildUnreadableWorkbookFile,
} from "./warehouse1cReportFixtures.js";
import {
  createWarehouse1cReportsFolderReader,
  startWarehouse1cReportsFolderReader,
  warehouse1cReportMinAgeMs,
} from "./warehouse1cReportsFolder.js";

/** Целая секунда: время изменения файла записывается без дробной части. */
const baseTime = Date.parse("2026-09-09T10:00:00.000Z");

type Folder = ReturnType<typeof setupFolder>;

function setupFolder() {
  const directory = mkdtempSync(join(tmpdir(), "smb-1c-reports-"));
  let current = baseTime;
  const saved: Warehouse1cStockReportImport[] = [];
  const journal: Warehouse1cUploadRecord[] = [];
  const state = { lookups: 0, failSaves: 0 };
  const warnings: string[] = [];
  const repository: Pick<
    Warehouse1cRepository,
    "recordUpload" | "saveStockReport" | "hasUpload"
  > = {
    async recordUpload(input) {
      journal.push(input);
    },
    async hasUpload(key) {
      state.lookups += 1;

      return journal.some((entry) =>
        entry.source === key.source &&
        entry.fileName === key.fileName &&
        entry.fileSize === key.fileSize &&
        entry.sentAt === key.sentAt);
    },
    async saveStockReport(input) {
      if (state.failSaves > 0) {
        state.failSaves -= 1;
        throw new Error("database is down");
      }

      saved.push(input);

      return {
        reportId: `report-${saved.length}`,
        rowCount: input.balances.length,
        isReplaced: false,
      };
    },
  };

  function createReader(
    options: { directory?: string; maxFileBytes?: number } = {},
  ) {
    return createWarehouse1cReportsFolderReader({
      directory: options.directory ?? directory,
      repository,
      databaseTransaction: { async run(operation) { return operation(); } },
      now: () => new Date(current),
      warn: (message) => warnings.push(message),
      ...(options.maxFileBytes === undefined
        ? {}
        : { maxFileBytes: options.maxFileBytes }),
    });
  }

  return {
    directory,
    saved,
    journal,
    state,
    warnings,
    createReader,
    setNow(value: number) { current = value; },
    /** Кладёт файл так, как его положила бы 1С: с заданным временем изменения. */
    writeFile(name: string, content: Buffer | string, modifiedMs = baseTime - 60_000) {
      const path = join(directory, name);

      writeFileSync(path, content);
      utimesSync(path, new Date(modifiedMs), new Date(modifiedMs));
    },
    cleanup() {
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

async function withFolder(run: (folder: Folder) => Promise<void>) {
  const folder = setupFolder();

  try {
    await run(folder);
  } finally {
    folder.cleanup();
  }
}

test("reports folder imports a valid file once and leaves the file in place", async () => {
  await withFolder(async (folder) => {
    const modifiedMs = baseTime - 60_000;

    folder.writeFile("report_20260823.xlsx", buildStockReportWorkbookFile(), modifiedMs);
    const reader = folder.createReader();

    assert.deepEqual(reader.readStatus(), { state: "waiting" });
    await reader.run();

    assert.equal(folder.saved.length, 2);
    assert.equal(folder.journal.length, 1);
    assert.equal(folder.journal[0]?.outcome, "accepted");
    assert.equal(folder.journal[0]?.reportDate, "2026-08-23");
    assert.equal(folder.journal[0]?.accounts, "43, 10.01");
    assert.equal(folder.journal[0]?.fileName, "report_20260823.xlsx");
    // Источник и время изменения файла пишутся как есть, а не через SQL-время.
    assert.equal(folder.journal[0]?.source, warehouse1cReportsFolderSource);
    assert.equal(folder.journal[0]?.sentAt, new Date(modifiedMs).toISOString());
    assert.equal(folder.saved[0]?.source, warehouse1cReportsFolderSource);
    assert.deepEqual(reader.readStatus(), {
      state: "ok",
      checkedAt: new Date(baseTime).toISOString(),
      fileCount: 1,
    });

    // Второй проход ничего не добавляет и в базу за ключом не ходит.
    const lookups = folder.state.lookups;

    await reader.run();
    assert.equal(folder.saved.length, 2);
    assert.equal(folder.journal.length, 1);
    assert.equal(folder.state.lookups, lookups);
    // Папка только читается: файл остаётся на месте.
    assert.equal(existsSync(join(folder.directory, "report_20260823.xlsx")), true);
  });
});

test("reports folder accepts a file with an unknown structure without parsing it", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("report.xlsx", buildUnreadableWorkbookFile());
    await folder.createReader().run();

    assert.equal(folder.saved.length, 0);
    assert.equal(folder.journal.length, 1);
    assert.equal(folder.journal[0]?.outcome, "accepted");
    assert.equal(folder.journal[0]?.reportDate, undefined);
    assert.match(folder.journal[0]?.errorMessage ?? "", /Не нашли шапку таблицы/u);
    assert.ok((folder.journal[0]?.fileContent?.length ?? 0) > 0);
  });
});

test("reports folder parses the hierarchical report", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("report_20260909.xlsx", buildUnknownStructureWorkbookFile());
    await folder.createReader().run();

    assert.equal(folder.journal[0]?.reportDate, "2026-09-09");
    assert.equal(folder.saved[0]?.balances[0]?.nomenclature, "Шамот бокситовый 69");
  });
});

test("reports folder rejects a file that is not xlsx once", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("notes.txt", "hello");
    const reader = folder.createReader();

    await reader.run();
    await reader.run();

    assert.equal(folder.journal.length, 1);
    assert.equal(folder.journal[0]?.outcome, "rejected");
    assert.equal(folder.journal[0]?.statusCode, 415);
    assert.equal(folder.journal[0]?.errorMessage, "Отчёт принимается только в формате .xlsx.");
    assert.equal(folder.saved.length, 0);
  });
});

test("reports folder rejects an oversized file without reading its content", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("big.xlsx", Buffer.alloc(64, 1));
    const reader = folder.createReader({ maxFileBytes: 32 });

    await reader.run();
    await reader.run();

    assert.equal(folder.journal.length, 1);
    assert.equal(folder.journal[0]?.outcome, "rejected");
    assert.equal(folder.journal[0]?.statusCode, 413);
    assert.equal(folder.journal[0]?.errorMessage, "Файл отчёта больше 20 МБ.");
    assert.equal(folder.journal[0]?.fileSize, 64);
    assert.equal(folder.journal[0]?.fileContent, undefined);
    assert.equal(folder.saved.length, 0);
  });
});

test("reports folder waits for a file that may still be uploading", async () => {
  await withFolder(async (folder) => {
    folder.writeFile(
      "report.xlsx",
      buildStockReportWorkbookFile(),
      baseTime - warehouse1cReportMinAgeMs + 2_000,
    );
    const reader = folder.createReader();

    await reader.run();

    // Файл виден в папке, но ещё не читается.
    assert.equal(folder.journal.length, 0);
    assert.deepEqual(reader.readStatus(), {
      state: "ok",
      checkedAt: new Date(baseTime).toISOString(),
      fileCount: 1,
    });

    folder.setNow(baseTime + 5_000);
    await reader.run();

    assert.equal(folder.journal.length, 1);
    assert.equal(folder.saved.length, 2);
  });
});

test("reports folder reads a file again when it is overwritten under the same name", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("report.xlsx", buildStockReportWorkbookFile(), baseTime - 120_000);
    const reader = folder.createReader();

    await reader.run();
    assert.equal(folder.journal.length, 1);

    // Тот же размер, новое время изменения.
    folder.writeFile("report.xlsx", buildStockReportWorkbookFile(), baseTime - 30_000);
    await reader.run();
    assert.equal(folder.journal.length, 2);

    // Новый размер при том же времени изменения.
    folder.writeFile("report.xlsx", buildUnknownStructureWorkbookFile(), baseTime - 30_000);
    await reader.run();
    assert.equal(folder.journal.length, 3);
    assert.equal(folder.journal[2]?.reportDate, "2026-09-09");
  });
});

test("reports folder skips a file the journal already knows after a restart", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("report.xlsx", buildStockReportWorkbookFile());
    await folder.createReader().run();
    assert.equal(folder.journal.length, 1);

    // Новый читатель — память пуста, но журнал помнит ключ файла.
    const restarted = folder.createReader();
    const lookups = folder.state.lookups;

    await restarted.run();
    await restarted.run();

    assert.equal(folder.journal.length, 1);
    assert.equal(folder.saved.length, 2);
    // В базу за ключом файл сходил один раз, а не на каждом проходе.
    assert.equal(folder.state.lookups, lookups + 1);
  });
});

test("reports folder ignores subfolders, hidden files and symbolic links", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("report.xlsx", buildStockReportWorkbookFile());
    folder.writeFile(".hidden.xlsx", buildStockReportWorkbookFile());
    folder.writeFile(".~lock.report.xlsx#", "lock");
    mkdirSync(join(folder.directory, "archive"));
    writeFileSync(
      join(folder.directory, "archive", "old.xlsx"),
      buildStockReportWorkbookFile(),
    );
    symlinkSync(
      join(folder.directory, "report.xlsx"),
      join(folder.directory, "link.xlsx"),
    );
    const reader = folder.createReader();

    await reader.run();

    assert.deepEqual(folder.journal.map((entry) => entry.fileName), ["report.xlsx"]);
    assert.deepEqual(reader.readStatus(), {
      state: "ok",
      checkedAt: new Date(baseTime).toISOString(),
      fileCount: 1,
    });
  });
});

test("reports folder reads files in the order of their modification time", async () => {
  await withFolder(async (folder) => {
    // По имени «a» идёт раньше «b», но «b» изменён раньше: за ту же дату
    // заменять отчёт должен более поздний файл, то есть «a».
    folder.writeFile("a.xlsx", buildStockReportWorkbookFile(), baseTime - 30_000);
    folder.writeFile("b.xlsx", buildStockReportWorkbookFile(), baseTime - 90_000);
    folder.writeFile("c.xlsx", buildStockReportWorkbookFile(), baseTime - 30_000);

    await folder.createReader().run();

    assert.deepEqual(
      folder.journal.map((entry) => entry.fileName),
      ["b.xlsx", "a.xlsx", "c.xlsx"],
    );
  });
});

test("reports folder reports a missing folder as unavailable and warns once", async () => {
  await withFolder(async (folder) => {
    const missing = join(folder.directory, "not-created");
    const reader = folder.createReader({ directory: missing });

    await reader.run();
    await reader.run();

    assert.deepEqual(reader.readStatus(), {
      state: "unavailable",
      checkedAt: new Date(baseTime).toISOString(),
    });
    // Предупреждение — на смену состояния, а не на каждый проход.
    assert.deepEqual(folder.warnings, ["warehouse_1c_reports_folder.unavailable"]);

    mkdirSync(missing);
    writeFileSync(join(missing, "notes.txt"), "x");
    utimesSync(join(missing, "notes.txt"), new Date(baseTime - 60_000), new Date(baseTime - 60_000));
    await reader.run();

    assert.equal(reader.readStatus().state, "ok");
    assert.equal(folder.journal.length, 1);
    assert.deepEqual(folder.warnings, [
      "warehouse_1c_reports_folder.unavailable",
      "warehouse_1c_reports_folder.available",
    ]);
  });
});

test("reports folder retries a file when the database fails during import", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("report.xlsx", buildStockReportWorkbookFile());
    folder.state.failSaves = 2;
    const reader = folder.createReader();

    await reader.run();
    await reader.run();

    // Ключ не помечен прочитанным: журнала нет, предупреждение — одно на файл.
    assert.equal(folder.journal.length, 0);
    assert.deepEqual(folder.warnings, ["warehouse_1c_reports_folder.file_failed"]);

    await reader.run();

    assert.equal(folder.journal.length, 1);
    assert.equal(folder.saved.length, 2);
    assert.equal(reader.readStatus().state, "ok");
  });
});

test("reports folder goes on with the other files after one of them fails", async () => {
  await withFolder(async (folder) => {
    // Первый по времени файл падает на базе, второй всё равно импортируется.
    folder.writeFile("a.xlsx", buildStockReportWorkbookFile(), baseTime - 90_000);
    folder.writeFile("b.xlsx", buildStockReportWorkbookFile(), baseTime - 60_000);
    folder.state.failSaves = 1;

    await folder.createReader().run();

    assert.deepEqual(folder.journal.map((entry) => entry.fileName), ["b.xlsx"]);
    assert.deepEqual(folder.warnings, ["warehouse_1c_reports_folder.file_failed"]);
  });
});

test("reports folder never starts a second pass while one is running", async () => {
  await withFolder(async (folder) => {
    folder.writeFile("report.xlsx", buildStockReportWorkbookFile());
    const reader = folder.createReader();

    await Promise.all([reader.run(), reader.run(), reader.run()]);

    assert.equal(folder.journal.length, 1);
    assert.equal(folder.saved.length, 2);
  });
});

test("reports folder timer runs passes without overlap and stop waits for the current one", async () => {
  let started = 0;
  let finished = 0;
  let release: () => void = () => {};
  const reader = {
    run() {
      started += 1;

      return new Promise<void>((resolve) => {
        release = () => {
          finished += 1;
          resolve();
        };
      });
    },
    async stop() {},
  };
  const stop = startWarehouse1cReportsFolderReader(reader, 5);

  // Первый проход идёт сразу и пока не закончен — второй не стартует.
  assert.equal(started, 1);
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(started, 1);

  release();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(started, 2);

  let stopped = false;
  const stopping = stop().then(() => { stopped = true; });

  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(stopped, false);

  release();
  await stopping;
  assert.equal(stopped, true);
  assert.equal(finished, 2);

  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(started, 2);
});
