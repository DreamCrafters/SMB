import assert from "node:assert/strict";
import test from "node:test";
import {
  isDispatcherEquipmentListChanged,
  readShortUserMessage,
} from "../.test-build/src/services/userFacingMessages.js";

test("a daily report refused for a changed equipment list is recognised, other refusals are not", () => {
  assert.equal(isDispatcherEquipmentListChanged("equipment report must include all equipment. Missing: Пресс №7."), true);
  assert.equal(isDispatcherEquipmentListChanged("items[3] is invalid: equipment must be one of the supported options."), true);
  assert.equal(isDispatcherEquipmentListChanged("items[3] is invalid: downtimeReason must be one of the supported options."), false);
  assert.equal(isDispatcherEquipmentListChanged("equipment report contains duplicates: Пресс №1."), false);
});

test("readShortUserMessage hides technical network details", () => {
  assert.equal(
    readShortUserMessage(
      "Не удалось отправить данные. Проверьте /health и CORS_ORIGIN backend.",
      "Не удалось отправить. Попробуйте ещё раз.",
    ),
    "Не удалось отправить. Попробуйте ещё раз.",
  );
});

test("readShortUserMessage translates known domain errors", () => {
  assert.equal(
    readShortUserMessage(
      "incident closure requires an open incident.",
      "Не удалось отправить.",
    ),
    "Выберите незакрытый инцидент.",
  );
});

test("readShortUserMessage keeps clear user copy", () => {
  assert.equal(
    readShortUserMessage("Выберите незакрытый инцидент.", "Не удалось отправить."),
    "Выберите незакрытый инцидент.",
  );
});
