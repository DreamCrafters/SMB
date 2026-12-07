import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDatabaseBackupFileName,
  buildDatabaseBackupPartialFileName,
  isDatabaseBackupDue,
  isDatabaseBackupPartialFile,
  readDatabaseBackupFile,
  selectExpiredDatabaseBackups,
  type DatabaseBackupFile,
} from "./databaseBackups.js";

const database = "j53403317_bot1";

function backupOn(day: string, time = "033000"): DatabaseBackupFile {
  return { name: `${database}_${day}_${time}.sql.gz`, day };
}

test("a backup file is named after the database and the Moscow time it was made", () => {
  assert.equal(
    buildDatabaseBackupFileName(database, new Date("2026-12-07T00:30:05Z")),
    "j53403317_bot1_2026-12-07_033005.sql.gz",
  );
  // 21:30 UTC is already the next day in Moscow.
  assert.equal(
    buildDatabaseBackupFileName(database, new Date("2026-12-07T21:30:00Z")),
    "j53403317_bot1_2026-12-08_003000.sql.gz",
  );
  assert.equal(
    buildDatabaseBackupFileName("odd.name/../db", new Date("2026-12-07T00:30:05Z")),
    "odd_name____db_2026-12-07_033005.sql.gz",
  );
});

test("only finished copies of this database count as backups", () => {
  assert.deepEqual(
    readDatabaseBackupFile(database, "j53403317_bot1_2026-12-07_033005.sql.gz"),
    { name: "j53403317_bot1_2026-12-07_033005.sql.gz", day: "2026-12-07" },
  );

  for (const name of [
    "j53403317_bot1_2026-12-07_033005.sql.gz.partial",
    "j53403317_bot2_2026-12-07_033005.sql.gz",
    "j53403317_bot1_test_2026-12-07_033005.sql.gz",
    "j53403317_bot1_2026-12-07.sql.gz",
    "j53403317_bot1_2026-12-07_033005.sql",
    "last-failure.json",
  ]) {
    assert.equal(readDatabaseBackupFile(database, name), undefined, name);
  }
});

test("a leftover of an interrupted dump is recognised only for this database", () => {
  const partial = buildDatabaseBackupPartialFileName("j53403317_bot1_2026-12-07_033005.sql.gz");

  assert.equal(isDatabaseBackupPartialFile(database, partial), true);
  assert.equal(isDatabaseBackupPartialFile("other", partial), false);
  assert.equal(isDatabaseBackupPartialFile(database, "j53403317_bot1_2026-12-07_033005.sql.gz"), false);
  assert.equal(isDatabaseBackupPartialFile(database, "notes.partial"), false);
});

test("a copy is due once a Moscow day after 03:00 until that day has one", () => {
  // 02:59 Moscow.
  assert.equal(isDatabaseBackupDue(new Date("2026-12-06T23:59:59Z"), []), false);
  // 03:00 Moscow.
  assert.equal(isDatabaseBackupDue(new Date("2026-12-07T00:00:00Z"), []), true);
  assert.equal(
    isDatabaseBackupDue(new Date("2026-12-07T12:00:00Z"), [backupOn("2026-12-06")]),
    true,
  );
  assert.equal(
    isDatabaseBackupDue(new Date("2026-12-07T12:00:00Z"), [backupOn("2026-12-07")]),
    false,
  );
  // 00:30 Moscow on 08.12: the new day has not reached its hour yet.
  assert.equal(
    isDatabaseBackupDue(new Date("2026-12-07T21:30:00Z"), [backupOn("2026-12-07")]),
    false,
  );
});

test("copies older than the retention period expire, the newest copy never does", () => {
  const now = new Date("2027-01-06T09:00:00Z");
  const backups = [
    backupOn("2026-12-06"),
    backupOn("2026-12-07"),
    backupOn("2026-12-08"),
    backupOn("2027-01-06"),
  ];

  assert.deepEqual(
    selectExpiredDatabaseBackups(now, backups, 30).map((backup) => backup.day),
    ["2026-12-06", "2026-12-07"],
  );
  assert.deepEqual(selectExpiredDatabaseBackups(now, backups, 400), []);

  // Copies stopped long ago: the last one stays.
  const stale = [backupOn("2026-01-01", "033000"), backupOn("2026-01-02", "033000")];
  assert.deepEqual(
    selectExpiredDatabaseBackups(now, stale, 1).map((backup) => backup.day),
    ["2026-01-01"],
  );
  assert.deepEqual(selectExpiredDatabaseBackups(now, [backupOn("2026-01-01")], 1), []);
});
