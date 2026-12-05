import assert from "node:assert/strict";
import test from "node:test";
import {
  dispatcherEquipmentKey,
  readDispatcherEquipmentResponse,
  suggestDispatcherEquipmentAfterId,
  validateDispatcherEquipmentAddRequest,
  validateDispatcherEquipmentName,
} from "./dispatcherEquipment.js";

test("equipment names are trimmed, single-spaced and compared without case, spaces or ё/е", () => {
  assert.deepEqual(validateDispatcherEquipmentName("  Пресс   №7 "), { ok: true, value: "Пресс №7" });
  assert.equal(validateDispatcherEquipmentName("   ").ok, false);
  assert.equal(validateDispatcherEquipmentName(7).ok, false);
  assert.equal(validateDispatcherEquipmentName("п".repeat(121)).ok, false);
  assert.equal(dispatcherEquipmentKey(" ПРЁСС  №7"), dispatcherEquipmentKey("пресс №7"));
});

test("an add request places equipment at the end, at the start or after a given item", () => {
  assert.deepEqual(validateDispatcherEquipmentAddRequest({ name: "Пресс №7" }), { ok: true, value: { name: "Пресс №7" } });
  assert.deepEqual(validateDispatcherEquipmentAddRequest({ name: "Пресс №7", afterId: null }), { ok: true, value: { name: "Пресс №7", afterId: null } });
  assert.deepEqual(validateDispatcherEquipmentAddRequest({ name: "Пресс №7", afterId: "a" }), { ok: true, value: { name: "Пресс №7", afterId: "a" } });
  for (const value of [null, [], { name: "Пресс №7", afterId: "" }, { name: "Пресс №7", afterId: 3 }, { afterId: "a" }]) {
    assert.equal(validateDispatcherEquipmentAddRequest(value).ok, false, JSON.stringify(value));
  }
});

test("a new item is suggested right after the last item of its group, otherwise at the end", () => {
  const list = [
    { id: "p1", name: "Пресс №1" },
    { id: "p6", name: "Пресс №6" },
    { id: "b1", name: "Бегуны №1" },
    { id: "s2", name: "Шаровая №2" },
  ];
  assert.equal(suggestDispatcherEquipmentAfterId(list, "Пресс №7"), "p6");
  assert.equal(suggestDispatcherEquipmentAfterId(list, " шаровая  №3"), "s2");
  assert.equal(suggestDispatcherEquipmentAfterId(list, "Дробилка №1"), undefined);
  assert.equal(suggestDispatcherEquipmentAfterId(list, ""), undefined);
});

test("the equipment response is read only when every item is complete", () => {
  const item = { id: "a", name: "Пресс №1", addedByDisplayName: "Админ", addedAt: "2026-12-05T08:00:00.000Z" };
  assert.deepEqual(readDispatcherEquipmentResponse({ equipment: [item] }), { equipment: [item] });
  assert.equal(readDispatcherEquipmentResponse({ equipment: [{ ...item, name: 1 }] }), undefined);
  assert.equal(readDispatcherEquipmentResponse({}), undefined);
});
