import assert from "node:assert/strict";
import test from "node:test";
import {
  incidentLocationNameMaxLength,
  readIncidentLocationsResponse,
  validateIncidentLocationName,
} from "../contracts/incidentLocations.js";
import {
  hasIncidentLocation,
  listIncidentLocations,
  mergeIncidentLocationOptions,
  type SiteIncidentLocation,
} from "./incidentLocations.js";

const site = (name: string, id = name): SiteIncidentLocation => ({
  source: "site",
  id,
  name,
  addedByDisplayName: "Администратор",
  addedAt: "2026-11-30T08:00:00.000Z",
});

test("a place name is trimmed, keeps one space between words and has a length limit", () => {
  assert.deepEqual(validateIncidentLocationName("  Цех   обжига\tшамота "), { ok: true, value: "Цех обжига шамота" });
  for (const value of [undefined, null, 5, "", "   \n "]) {
    assert.equal(validateIncidentLocationName(value).ok, false, String(value));
  }
  assert.equal(validateIncidentLocationName("ц".repeat(incidentLocationNameMaxLength)).ok, true);
  assert.equal(validateIncidentLocationName("ц".repeat(incidentLocationNameMaxLength + 1)).ok, false);
});

test("the dropdown keeps the sheet order and adds site places once, by name", () => {
  assert.deepEqual(
    mergeIncidentLocationOptions(
      ["Цех №2", "Склад"],
      [site("Участок 10"), site("участок 2"), site("СКЛАД"), site("Гараж")],
    ),
    // A site place that the sheet also has is not repeated; numbers sort as numbers.
    ["Цех №2", "Склад", "Гараж", "участок 2", "Участок 10"],
  );
  assert.deepEqual(mergeIncidentLocationOptions([], []), []);
  assert.deepEqual(mergeIncidentLocationOptions([], [site("Гараж")]), ["Гараж"]);
});

test("the administrator list shows where every place comes from", () => {
  const list = listIncidentLocations(["Цех №1"], [site("Склад", "b"), site("Гараж", "a")]);
  assert.deepEqual(list.map((location) => [location.source, location.name]), [
    ["google_sheets", "Цех №1"],
    ["site", "Гараж"],
    ["site", "Склад"],
  ]);
  assert.equal(hasIncidentLocation(list, " цех   №1 "), true);
  assert.equal(hasIncidentLocation(list, "Цех №10"), false);
  // «ё» and «е» are one letter here, as for the unique key of the database.
  assert.equal(hasIncidentLocation(listIncidentLocations(["Цех ёмкостей"], []), "цех емкостей"), true);
  assert.deepEqual(mergeIncidentLocationOptions(["Цех ёмкостей"], [site("Цех емкостей")]), ["Цех ёмкостей"]);
});

test("the client accepts only a well-formed list", () => {
  const locations = listIncidentLocations(["Цех №1"], [site("Гараж")]);
  assert.deepEqual(readIncidentLocationsResponse({ locations }), { locations });
  for (const payload of [
    null,
    {},
    { locations: "Цех" },
    { locations: [{ source: "site", name: "Гараж" }] },
    { locations: [{ source: "manual", name: "Гараж" }] },
  ]) {
    assert.equal(readIncidentLocationsResponse(payload), undefined, JSON.stringify(payload));
  }
});
