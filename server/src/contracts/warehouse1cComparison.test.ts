import assert from "node:assert/strict";
import test from "node:test";
import {
  readWarehouse1cBrandMatchesResponse,
  readWarehouse1cComparisonDate,
  readWarehouse1cComparisonResponse,
  validateWarehouse1cBrandMatchRequest,
  warehouse1cNameKey,
} from "./warehouse1cComparison.js";

test("1C names are compared without case, extra spaces and ё/е", () => {
  assert.equal(warehouse1cNameKey("  ША-17   (вес 1,28) "), warehouse1cNameKey("ша-17 (вес 1,28)"));
  assert.equal(warehouse1cNameKey("Ёлка"), warehouse1cNameKey("елка"));
  assert.notEqual(warehouse1cNameKey("ША-5"), warehouse1cNameKey("ША-5 (вес 1,33)"));
});

test("a brand match request carries a trimmed 1C name or an explicit null", () => {
  assert.deepEqual(validateWarehouse1cBrandMatchRequest({ nomenclature: "  ША-17   (вес 1,28) " }), {
    ok: true,
    value: { nomenclature: "ША-17 (вес 1,28)" },
  });
  assert.deepEqual(validateWarehouse1cBrandMatchRequest({ nomenclature: null }), {
    ok: true,
    value: { nomenclature: null },
  });
  for (const value of [null, [], {}, { nomenclature: "" }, { nomenclature: "   " }, { nomenclature: 7 }, { nomenclature: "ш".repeat(256) }]) {
    assert.equal(validateWarehouse1cBrandMatchRequest(value).ok, false, JSON.stringify(value));
  }
});

test("the comparison date is an existing calendar day or empty for the latest report", () => {
  assert.deepEqual(readWarehouse1cComparisonDate(null), { ok: true, value: undefined });
  assert.deepEqual(readWarehouse1cComparisonDate(" "), { ok: true, value: undefined });
  assert.deepEqual(readWarehouse1cComparisonDate("2026-12-15"), { ok: true, value: "2026-12-15" });
  for (const value of ["15.12.2026", "2026-13-01", "2026-02-30", "2026-1-1", "abc"]) {
    assert.equal(readWarehouse1cComparisonDate(value).ok, false, value);
  }
});

test("responses are checked field by field before the client uses them", () => {
  const brands = {
    brands: [{ brandId: "b1", brandName: "ША-8", nomenclature: null, isAutomatic: false }],
    nomenclatures: ["ША-8"],
  };
  assert.deepEqual(readWarehouse1cBrandMatchesResponse(brands), brands);
  assert.equal(readWarehouse1cBrandMatchesResponse({ ...brands, nomenclatures: [1] }), undefined);
  assert.equal(readWarehouse1cBrandMatchesResponse({ brands: [{ brandId: "b1" }], nomenclatures: [] }), undefined);

  const row = {
    key: "brand:b1",
    brandId: "b1",
    brandName: "ША-8",
    nomenclature: "ША-8",
    oneCTonnes: "10.5",
    operationalTonnes: "9",
    differenceTonnes: "1.5",
    unweightedPieces: 4,
    oneCLines: [{ warehouse: "Центральный", nomenclature: "ША-8", quantity: "10.5" }],
    positions: [{
      itemId: "i1", releaseDate: "2026-12-01", normativeDocument: "ГОСТ", stockPieces: 10, reservedPieces: 2,
      palletWeight: "1.2", piecesPerPallet: 100, tonnes: null,
    }],
  };
  const comparison = { availableDates: ["2026-12-15"], reportDate: "2026-12-15", rows: [row] };
  assert.deepEqual(readWarehouse1cComparisonResponse(comparison), comparison);
  assert.deepEqual(readWarehouse1cComparisonResponse({ availableDates: [], rows: [] }), { availableDates: [], rows: [] });
  assert.equal(readWarehouse1cComparisonResponse({ ...comparison, rows: [{ ...row, oneCTonnes: 10 }] }), undefined);
  assert.equal(readWarehouse1cComparisonResponse({ ...comparison, rows: [{ ...row, positions: [{ itemId: "i1" }] }] }), undefined);
  assert.equal(readWarehouse1cComparisonResponse({ ...comparison, reportDate: 1 }), undefined);
});
