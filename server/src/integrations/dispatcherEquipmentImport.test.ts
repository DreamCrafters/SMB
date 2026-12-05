import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { AuditRepository } from "../repositories/auditRepository.js";
import type { AuditEventDraft } from "../domain/audit.js";
import type { DispatcherEquipmentRepository } from "../repositories/dispatcherEquipmentRepository.js";
import type { DispatcherSubmission } from "../domain/dispatcherSubmission.js";
import {
  applyDispatcherEquipmentImport,
  readDispatcherEquipmentImportList,
} from "./dispatcherEquipmentImport.js";
import { sortEquipmentSubmissionsByList } from "./dispatcherNotifications.js";

const actor = { userId: "system-dispatcher-equipment", accountId: "system-dispatcher-equipment", displayName: "Перенос списка оборудования" };

test("the NMOU equipment list keeps the former 16 items and adds presses 7-8 and ball mills 3-4 in place", () => {
  const source = JSON.parse(readFileSync(new URL("../../assets/dispatcher-equipment/nmou.json", import.meta.url), "utf8"));
  assert.deepEqual(readDispatcherEquipmentImportList(source), [
    "Пресс №1", "Пресс №2", "Пресс №3", "Пресс №4", "Пресс №5", "Пресс №6", "Пресс №7", "Пресс №8",
    "Бегуны №1", "Бегуны №2", "Бегуны №3", "Бегуны №4", "Бегуны №5", "Бегуны №6",
    "Дезинтегратор №2", "Сушильный №2", "Шаровая №1", "Шаровая №2", "Шаровая №3", "Шаровая №4",
  ]);
});

test("an equipment list with an empty, invalid or repeated item is refused", () => {
  for (const source of [{}, { equipment: [] }, { equipment: ["Пресс №1", "  "] }, { equipment: ["Пресс №1", " пресс  №1"] }, ["Пресс №1"]]) {
    assert.throws(() => readDispatcherEquipmentImportList(source), JSON.stringify(source));
  }
});

test("the first list is imported with one audit event; a started list is left alone", async () => {
  const events: AuditEventDraft[] = [];
  const audit = { async record(event: AuditEventDraft) { events.push(event); }, async listReport() { throw new Error("unused"); } } as AuditRepository;
  let hasRows = false;
  const imported: string[] = [];
  const repository = {
    async importInitial({ names }: { names: readonly string[] }) {
      if (hasRows) return { imported: 0 };
      imported.push(...names);
      hasRows = true;
      return { imported: names.length };
    },
  } as unknown as DispatcherEquipmentRepository;

  assert.deepEqual(await applyDispatcherEquipmentImport({ repository, audit, names: ["Пресс №1", "Пресс №2"], actor }), { imported: 2 });
  assert.deepEqual(imported, ["Пресс №1", "Пресс №2"]);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.action, "data.import");
  assert.equal(events[0]?.targetId, "dispatcher_equipment");
  assert.equal(events[0]?.actor.userId, "system-dispatcher-equipment");

  assert.deepEqual(await applyDispatcherEquipmentImport({ repository, audit, names: ["Пресс №1", "Пресс №2"], actor }), { imported: 0 });
  assert.equal(events.length, 1);
});

test("the daily report mailing follows the stored equipment order, unknown items last", () => {
  const submission = (equipment: string) => ({ id: equipment, payload: { equipment } }) as unknown as DispatcherSubmission;
  const sorted = sortEquipmentSubmissionsByList(
    [submission("Шаровая №3"), submission("Старый пресс"), submission("Пресс №7"), submission("Пресс №1")],
    ["Пресс №1", "Пресс №7", "Шаровая №3"],
  );
  assert.deepEqual(sorted.map((item) => item.payload.equipment), ["Пресс №1", "Пресс №7", "Шаровая №3", "Старый пресс"]);
});
