import assert from "node:assert/strict";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import test, { type TestContext } from "node:test";
import { gunzipSync } from "node:zlib";
import type { DatabasePool } from "../db/pool.js";
import {
  buildDatabaseDumpCommand,
  createDatabaseBackupLock,
  createDatabaseBackupRunner,
  createDatabaseDump,
  databaseBackupFailureFileName,
  DatabaseBackupError,
  startDatabaseBackups,
  type AcquireDatabaseBackupLock,
  type DumpDatabase,
} from "./databaseBackups.js";

const database = "j53403317_bot1";
const hourMs = 3_600_000;
/** 04:00 по Москве 07.12.2026. */
const morning = Date.parse("2026-12-07T01:00:00Z");

function setup(
  t: TestContext,
  { dump, acquireLock }: { dump?: DumpDatabase; acquireLock?: AcquireDatabaseBackupLock } = {},
) {
  const root = mkdtempSync(join(tmpdir(), "smb-database-backups-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = join(root, "backups");
  const clock = { now: morning };
  const state = { dumps: 0, locks: 0, releases: 0, logs: [] as string[], warned: [] as string[], warnings: [] as unknown[] };
  const runner = createDatabaseBackupRunner({
    directory,
    database,
    keepDays: 30,
    dump: async (output, signal) => {
      state.dumps += 1;
      await (dump ?? writeDump("-- data\n"))(output, signal);
    },
    acquireLock: acquireLock ?? (async () => {
      state.locks += 1;
      return async () => {
        state.releases += 1;
      };
    }),
    now: () => new Date(clock.now),
    log: (message) => state.logs.push(message),
    warn: (message, detail) => {
      state.warned.push(message);
      state.warnings.push(detail);
    },
  });

  return {
    root,
    directory,
    clock,
    state,
    runner,
    files: () => readdirSync(directory).sort(),
  };
}

function writeDump(content: string): DumpDatabase {
  return async (output) => {
    output.end(content);
    await once(output, "finish");
  };
}

test("today's copy is made once, privately, under the database lock", async (t) => {
  const backups = setup(t);

  await backups.runner.run();
  await backups.runner.run();

  assert.deepEqual(backups.files(), ["j53403317_bot1_2026-12-07_040000.sql.gz"]);
  const file = join(backups.directory, "j53403317_bot1_2026-12-07_040000.sql.gz");
  assert.equal(readFileSync(file, "utf8"), "-- data\n");
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal(statSync(backups.directory).mode & 0o777, 0o700);
  // The second check sees the copy before asking for the lock.
  assert.deepEqual([backups.state.dumps, backups.state.locks, backups.state.releases], [1, 1, 1]);
  assert.deepEqual(backups.state.logs, ["database_backup.completed"]);
  assert.deepEqual(backups.state.warnings, []);
});

test("no copy is made before 03:00 Moscow time", async (t) => {
  const backups = setup(t);
  backups.clock.now = Date.parse("2026-12-06T23:30:00Z");

  await backups.runner.run();

  assert.deepEqual(backups.files(), []);
  assert.deepEqual([backups.state.dumps, backups.state.locks], [0, 0]);
});

test("another process of the site holding the lock makes the copy instead", async (t) => {
  const backups = setup(t, { acquireLock: async () => undefined });

  await backups.runner.run();

  assert.deepEqual(backups.files(), []);
  assert.equal(backups.state.dumps, 0);
  assert.deepEqual(backups.state.warnings, []);
});

test("a copy finished by another process while waiting for the lock is not repeated", async (t) => {
  let directory = "";
  const backups = setup(t, {
    acquireLock: async () => {
      writeFileSync(join(directory, "j53403317_bot1_2026-12-07_035959.sql.gz"), "other");
      return async () => undefined;
    },
  });
  directory = backups.directory;

  await backups.runner.run();

  assert.deepEqual(backups.files(), ["j53403317_bot1_2026-12-07_035959.sql.gz"]);
  assert.equal(backups.state.dumps, 0);
});

test("a failed dump leaves no copy, records the reason and is retried an hour later", async (t) => {
  let fail = true;
  const backups = setup(t, {
    dump: async (output, signal) => {
      if (!fail) return writeDump("-- data\n")(output, signal);
      output.write("partial");
      throw new DatabaseBackupError(
        "dump_failed",
        "mariadb-dump exited with code 2: Got error: 1045: Access denied",
      );
    },
  });

  await backups.runner.run();

  assert.deepEqual(backups.files(), [databaseBackupFailureFileName]);
  const failure = JSON.parse(readFileSync(join(backups.directory, databaseBackupFailureFileName), "utf8"));
  assert.equal(failure.code, "dump_failed");
  assert.match(failure.message, /Access denied/u);
  assert.equal(statSync(join(backups.directory, databaseBackupFailureFileName)).mode & 0o777, 0o600);
  assert.equal(backups.state.warnings.length, 1);
  assert.equal(backups.state.releases, 1);

  fail = false;
  backups.clock.now += hourMs / 2;
  await backups.runner.run();
  assert.equal(backups.state.dumps, 1);

  backups.clock.now += hourMs / 2;
  await backups.runner.run();
  assert.equal(backups.state.dumps, 2);
  assert.deepEqual(backups.files(), ["j53403317_bot1_2026-12-07_050000.sql.gz"]);
});

test("a new copy removes expired copies and leftovers, and nothing else", async (t) => {
  const backups = setup(t);
  mkdirSync(backups.directory);
  for (const name of [
    "j53403317_bot1_2026-11-01_033000.sql.gz",
    "j53403317_bot1_2026-11-07_033000.sql.gz",
    "j53403317_bot1_2026-11-08_033000.sql.gz",
    "j53403317_bot1_2026-12-06_033000.sql.gz.partial",
    "other_2026-01-01_033000.sql.gz",
    "notes.txt",
  ]) {
    writeFileSync(join(backups.directory, name), "x");
  }

  await backups.runner.run();

  assert.deepEqual(backups.files(), [
    "j53403317_bot1_2026-11-08_033000.sql.gz",
    "j53403317_bot1_2026-12-07_040000.sql.gz",
    "notes.txt",
    "other_2026-01-01_033000.sql.gz",
  ]);
});

test("a failure to tidy up after a finished copy does not count as a failed copy", async (t) => {
  const backups = setup(t);
  // An "expired copy" that cannot be removed without recursion.
  mkdirSync(join(backups.directory, "j53403317_bot1_2026-11-01_033000.sql.gz"), { recursive: true });
  writeFileSync(join(backups.directory, "j53403317_bot1_2026-11-01_033000.sql.gz", "inside"), "x");

  await backups.runner.run();

  assert.ok(backups.files().includes("j53403317_bot1_2026-12-07_040000.sql.gz"));
  assert.ok(!backups.files().includes(databaseBackupFailureFileName));
  assert.deepEqual(backups.state.warned, ["database_backup.cleanup_failed"]);

  backups.clock.now += 10 * 60_000;
  await backups.runner.run();
  assert.equal(backups.state.dumps, 1);
});

test("stopping the site aborts a running dump and removes its temporary file", async (t) => {
  let started!: () => void;
  const dumpStarted = new Promise<void>((resolve) => {
    started = resolve;
  });
  const backups = setup(t, {
    dump: async (output, signal) => {
      output.write("partial");
      started();
      await once(signal, "abort");
      throw signal.reason;
    },
  });

  const running = backups.runner.run();
  await dumpStarted;
  assert.equal(backups.files().length, 1);
  await backups.runner.stop();
  await running;
  await backups.runner.run();

  assert.deepEqual(backups.files(), []);
  assert.deepEqual(backups.state.warnings, []);
  assert.equal(backups.state.releases, 1);
});

test("the timer checks right away and stops together with the runner", async () => {
  let runs = 0;
  let stops = 0;
  const stop = startDatabaseBackups({
    run: async () => {
      runs += 1;
    },
    stop: async () => {
      stops += 1;
    },
  }, 60_000);

  await stop();

  assert.deepEqual([runs, stops], [1, 1]);
});

test("the dump command keeps the password out of the arguments", () => {
  const tcp = buildDatabaseDumpCommand("mysql://robot%40nmou:p%40ss%3Aword@localhost:3307/j_db");

  assert.equal(tcp.password, "p@ss:word");
  assert.deepEqual(tcp.args.slice(-4), ["--user=robot@nmou", "--host=localhost", "--port=3307", "j_db"]);
  assert.ok(tcp.args.includes("--single-transaction"));
  assert.ok(tcp.args.every((arg) => !arg.includes("p@ss")));

  const socket = buildDatabaseDumpCommand("mysql://robot:secret@localhost/j_db?socketPath=/var/lib/mysql/mysql.sock");
  assert.deepEqual(socket.args.slice(-3), ["--user=robot", "--socket=/var/lib/mysql/mysql.sock", "j_db"]);
});

function fakeDumpBinaries(scripts: Record<string, string>) {
  // Not in tmpdir(): on Jino /tmp is mounted noexec, so a program there fails
  // to start with EACCES. The folder of the built test allows running programs.
  const directory = mkdtempSync(fileURLToPath(new URL("./.fake-dump-", import.meta.url)));
  const paths = Object.fromEntries(Object.entries(scripts).map(([name, body]) => {
    const path = join(directory, name);
    writeFileSync(path, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    return [name, path];
  }));

  return { directory, paths, missing: join(directory, "missing-dump") };
}

function collect() {
  const chunks: Buffer[] = [];
  const output = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      chunks.push(chunk);
      callback();
    },
  });

  return { output, text: () => gunzipSync(Buffer.concat(chunks)).toString("utf8") };
}

const databaseUrl = "mysql://robot:secret@localhost:3306/j_db";
const dumpWithMarker = 'printf -- \'-- args: %s\\nCREATE TABLE t (id int);\\n-- Dump completed on 2026-12-07\\n\' "$*"';

test("the dump is gzipped, gets the password from the environment and falls back to mysqldump", async (t) => {
  const fake = fakeDumpBinaries({
    dump: `[ "$MYSQL_PWD" = "secret" ] || exit 9\n${dumpWithMarker}`,
  });
  t.after(() => rmSync(fake.directory, { recursive: true, force: true }));
  const result = collect();

  await createDatabaseDump(databaseUrl, [fake.missing, fake.paths.dump!])(result.output, new AbortController().signal);

  assert.match(result.text(), /^-- args: .*--single-transaction.*--user=robot --host=localhost --port=3306 j_db\n/u);
  assert.match(result.text(), /-- Dump completed on 2026-12-07\n$/u);
});

test("a dump that fails or stops early is rejected with its reason", async (t) => {
  const fake = fakeDumpBinaries({
    denied: "echo 'mariadb-dump: Got error: 1045: Access denied for user' >&2\nexit 2",
    truncated: "printf 'CREATE TABLE t (id int);\\n'",
  });
  t.after(() => rmSync(fake.directory, { recursive: true, force: true }));
  const signal = new AbortController().signal;

  await assert.rejects(
    createDatabaseDump(databaseUrl, [fake.paths.denied!])(collect().output, signal),
    (error: unknown) =>
      error instanceof DatabaseBackupError &&
      error.code === "dump_failed" &&
      /code 2: mariadb-dump: Got error: 1045: Access denied/u.test(error.message),
  );
  await assert.rejects(
    createDatabaseDump(databaseUrl, [fake.paths.truncated!])(collect().output, signal),
    (error: unknown) => error instanceof DatabaseBackupError && error.code === "dump_incomplete",
  );
  await assert.rejects(
    createDatabaseDump(databaseUrl, [fake.missing])(collect().output, signal),
    (error: unknown) => error instanceof DatabaseBackupError && error.code === "dump_binary_missing",
  );
});

test("the backup lock is scoped to the database and released with its connection", async () => {
  const calls: Array<[string, unknown]> = [];
  let acquired = 1;
  let released = 0;
  const pool = {
    async getConnection() {
      return {
        async query(sql: string, values: unknown[]) {
          calls.push([sql, values[0]]);
          return [[{ acquired }]];
        },
        release() {
          released += 1;
        },
      };
    },
  } as unknown as DatabasePool;

  const release = await createDatabaseBackupLock(pool, database)();
  assert.ok(release);
  await release();
  acquired = 0;
  assert.equal(await createDatabaseBackupLock(pool, database)(), undefined);
  await createDatabaseBackupLock(pool, "j53403317_demetra")();

  const names = calls.map(([, name]) => String(name));
  assert.equal(calls[1]![0], "select release_lock(?)");
  assert.equal(names[0], names[1]);
  assert.equal(names[0], names[2]);
  assert.notEqual(names[0], names[3]);
  assert.ok(names.every((name) => name.length <= 64));
  assert.equal(released, 3);
});

test("a missing backup directory is created on the first check", async (t) => {
  const backups = setup(t);
  backups.clock.now = Date.parse("2026-12-06T22:00:00Z");

  await backups.runner.run();

  assert.equal(existsSync(backups.directory), true);
});

test("the dump program gets no other secrets of the site from the environment", async (t) => {
  const fake = fakeDumpBinaries({
    dump: `[ -z "$SMB_BACKUP_TEST_CANARY" ] || exit 9\n[ "$MYSQL_PWD" = "secret" ] || exit 8\n${dumpWithMarker}`,
  });
  process.env.SMB_BACKUP_TEST_CANARY = "smtp-password";
  t.after(() => {
    delete process.env.SMB_BACKUP_TEST_CANARY;
    rmSync(fake.directory, { recursive: true, force: true });
  });

  await createDatabaseDump(databaseUrl, [fake.paths.dump!])(collect().output, new AbortController().signal);
});

test("a write failure stops the dump program instead of leaving it running", async (t) => {
  const fake = fakeDumpBinaries({
    slow: `trap 'echo stopped > "$0.stopped"; exit 1' TERM\nprintf 'CREATE TABLE t (id int);\\n'\nsleep 10 &\nwait`,
  });
  t.after(() => rmSync(fake.directory, { recursive: true, force: true }));
  const failing = new Writable({
    write(_chunk, _encoding, callback) {
      callback(Object.assign(new Error("no space left on device"), { code: "ENOSPC" }));
    },
  });

  await assert.rejects(
    createDatabaseDump(databaseUrl, [fake.paths.slow!])(failing, new AbortController().signal),
    /no space left on device/u,
  );

  for (let attempt = 0; attempt < 50 && !existsSync(`${fake.paths.slow}.stopped`); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.equal(existsSync(`${fake.paths.slow}.stopped`), true);
});
