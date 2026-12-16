import assert from "node:assert/strict";
import test from "node:test";
import type { Warehouse1cStockBalance } from "../contracts/warehouse1c.js";
import {
  buildWarehouse1cBrandMatchRows,
  buildWarehouse1cComparison,
  convertPiecesToMilliTonnes,
  formatMilliTonnes,
  heldReservedPieces,
  parseMilliTonnes,
  resolveWarehouse1cBrandMatches,
  warehouse1cComparisonCutoff,
  type Warehouse1cOperationalItem,
  type Warehouse1cOperationalReservation,
} from "./warehouse1cComparison.js";

const brand = (id: string, name: string) => ({ id, name });

test("tonnes are parsed and printed in thousandths without float errors", () => {
  assert.equal(parseMilliTonnes("12.5"), 12_500n);
  assert.equal(parseMilliTonnes("-0.001"), -1n);
  assert.equal(parseMilliTonnes("3"), 3_000n);
  assert.equal(parseMilliTonnes(""), undefined);
  assert.equal(parseMilliTonnes("1,5"), undefined);
  assert.equal(formatMilliTonnes(12_500n), "12.5");
  assert.equal(formatMilliTonnes(-1n), "-0.001");
  assert.equal(formatMilliTonnes(0n), "0");
  assert.equal(formatMilliTonnes(3_000n), "3");
  assert.equal(formatMilliTonnes(-1_250n), "-1.25");
});

test("pieces become tonnes per position and round to 0.001 t, half up", () => {
  // 3 шт × 1,28 т / 100 шт = 0,0384 т → 0,038.
  assert.equal(convertPiecesToMilliTonnes(3, "1.280", 100), 38n);
  // 1 × 1,000 / 3 = 0,3333 → 0,333; 2 × 1,000 / 3 = 0,6667 → 0,667.
  assert.equal(convertPiecesToMilliTonnes(1, "1.000", 3), 333n);
  assert.equal(convertPiecesToMilliTonnes(2, "1.000", 3), 667n);
  // Ровно половина тысячной округляется вверх: 1 × 0,001 / 2 = 0,0005 → 0,001.
  assert.equal(convertPiecesToMilliTonnes(1, "0.001", 2), 1n);
  assert.equal(convertPiecesToMilliTonnes(1000, "1.280", 1000), 1_280n);
  // Без веса или количества на поддоне перевести нельзя.
  assert.equal(convertPiecesToMilliTonnes(10, null, 100), undefined);
  assert.equal(convertPiecesToMilliTonnes(10, "1.2", null), undefined);
  assert.equal(convertPiecesToMilliTonnes(10, "0", 100), undefined);
  assert.equal(convertPiecesToMilliTonnes(10, "1.2", 0), undefined);
});

test("the comparison date ends at midnight Moscow time, 21:00 UTC", () => {
  assert.equal(warehouse1cComparisonCutoff("2026-12-15").toISOString(), "2026-12-15T21:00:00.000Z");
  assert.equal(warehouse1cComparisonCutoff("2026-12-31").toISOString(), "2026-12-31T21:00:00.000Z");
});

test("a reservation holds stock only while confirmed and not closed by the end of the day", () => {
  const base: Warehouse1cOperationalReservation = {
    itemId: "i", quantityPieces: 100, status: "confirmed", hasCancelRequest: false, isClosedBefore: false, shippedPieces: 0,
  };
  assert.equal(heldReservedPieces(base), 100);
  assert.equal(heldReservedPieces({ ...base, status: "partially_shipped", shippedPieces: 30 }), 70);
  // Закрыта позже даты отчёта: на дату ещё держала остаток за вычетом отгруженного к этой дате.
  assert.equal(heldReservedPieces({ ...base, status: "closed", shippedPieces: 40 }), 60);
  assert.equal(heldReservedPieces({ ...base, status: "closed", isClosedBefore: true, shippedPieces: 100 }), 0);
  // Отменена по запросу автора после подтверждения: держала до отмены.
  assert.equal(heldReservedPieces({ ...base, status: "cancelled", hasCancelRequest: true }), 100);
  assert.equal(heldReservedPieces({ ...base, status: "cancelled", hasCancelRequest: true, isClosedBefore: true }), 0);
  // Отозванная заявка и отклонённая остатка не занимали.
  assert.equal(heldReservedPieces({ ...base, status: "cancelled", hasCancelRequest: false }), 0);
  assert.equal(heldReservedPieces({ ...base, status: "rejected" }), 0);
  assert.equal(heldReservedPieces({ ...base, status: "pending" }), 0);
});

test("a brand is matched automatically by the normalized name, with the unit suffix removed", () => {
  const brands = [
    brand("b1", "ША-17 (вес 1,28), т"),
    brand("b2", "ШЦУ-4 (по ТУ1508)"),
    brand("b3", "ША-5"),
    brand("b4", "ША-9, шт"),
    brand("b5", "Ёлочка, шт"),
    brand("b6", "ША-10 т"),
  ];
  const nomenclatures = ["ША-17 (вес 1,28)", "шцу-4  (по ТУ1508)", "ША-5 (вес 1,33)", "ША-9", "елочка", "ША-10"];
  const resolved = resolveWarehouse1cBrandMatches({ brands, explicit: [], nomenclatures });
  assert.deepEqual(resolved.get("b1"), { nomenclature: "ША-17 (вес 1,28)", isAutomatic: true });
  assert.deepEqual(resolved.get("b2"), { nomenclature: "шцу-4  (по ТУ1508)", isAutomatic: true });
  // «ША-5» не равно «ША-5 (вес 1,33)».
  assert.deepEqual(resolved.get("b3"), { nomenclature: null, isAutomatic: false });
  assert.deepEqual(resolved.get("b4"), { nomenclature: "ША-9", isAutomatic: true });
  assert.deepEqual(resolved.get("b5"), { nomenclature: "елочка", isAutomatic: true });
  assert.deepEqual(resolved.get("b6"), { nomenclature: "ША-10", isAutomatic: true });
});

test("an explicit row wins, an explicit null disables auto-matching and a chosen name leaves the others", () => {
  const brands = [brand("b1", "ША-8"), brand("b2", "ША-8, т"), brand("b3", "ШБ-5"), brand("b4", "ШБ-6")];
  const nomenclatures = ["ША-8", "ШБ-5", "ШБ-6"];
  // Без явных записей оба претендента на «ША-8» остаются без пары: тонны не задвоятся.
  const ambiguous = resolveWarehouse1cBrandMatches({ brands, explicit: [], nomenclatures });
  assert.equal(ambiguous.get("b1")?.nomenclature, null);
  assert.equal(ambiguous.get("b2")?.nomenclature, null);
  assert.equal(ambiguous.get("b3")?.nomenclature, "ШБ-5");

  const resolved = resolveWarehouse1cBrandMatches({
    brands,
    explicit: [
      { brandId: "b2", nomenclature: "ША-8" },
      { brandId: "b3", nomenclature: null },
      { brandId: "b4", nomenclature: "ШБ-5" },
    ],
    nomenclatures,
  });
  // Явное значение сильнее; чужой явный выбор «ША-8» исключает его из автоподбора марки b1.
  assert.deepEqual(resolved.get("b2"), { nomenclature: "ША-8", isAutomatic: false });
  assert.deepEqual(resolved.get("b1"), { nomenclature: null, isAutomatic: false });
  // Явное «не сопоставлено» выключает подбор.
  assert.deepEqual(resolved.get("b3"), { nomenclature: null, isAutomatic: false });
  assert.deepEqual(resolved.get("b4"), { nomenclature: "ШБ-5", isAutomatic: false });
});

test("the journal rows are sorted by brand name and show the effective value", () => {
  const rows = buildWarehouse1cBrandMatchRows({
    brands: [brand("b2", "ШБ-5"), brand("b1", "ША-8")],
    explicit: [{ brandId: "b2", nomenclature: "ШБ-5 (вес 2)" }],
    nomenclatures: ["ША-8", "ШБ-5 (вес 2)"],
  });
  assert.deepEqual(rows, [
    { brandId: "b1", brandName: "ША-8", nomenclature: "ША-8", isAutomatic: true },
    { brandId: "b2", brandName: "ШБ-5", nomenclature: "ШБ-5 (вес 2)", isAutomatic: false },
  ]);
});

const balance = (nomenclature: string, closingQuantity: string, warehouse = "Центральный склад"): Warehouse1cStockBalance => ({
  nomenclature, warehouse, openingBalance: "", closingBalance: "", openingQuantity: "", closingQuantity,
});
const item = (id: string, productBrand: string, stockPieces: number, extra: Partial<Warehouse1cOperationalItem> = {}): Warehouse1cOperationalItem => ({
  id, productBrand, normativeDocument: "ГОСТ", releaseDate: "2026-12-01", piecesPerPallet: 100, palletWeight: "1.280", stockPieces, ...extra,
});

test("the comparison sums 1C lines, converts positions and lists what is not converted", () => {
  const { rows, isQuantityMissing } = buildWarehouse1cComparison({
    brands: [brand("b1", "ША-8"), brand("b2", "ШБ-5"), brand("b3", "ШП-1")],
    explicit: [],
    nomenclatures: ["ША-8", "ШБ-5", "Прочее", "ШП-1"],
    balances: [
      balance("ША-8", "10.5", "Центральный склад"),
      balance("ША-8", "4.25", "Склад 2"),
      balance("ШБ-5", "0"),
      balance("Прочее", "3.5"),
      balance("Нулевое", "0"),
    ],
    items: [
      item("i1", "ША-8", 1000),
      item("i2", "ША-8", 50, { releaseDate: "2026-11-20", palletWeight: null }),
      item("i3", "ШБ-5", 100, { piecesPerPallet: null }),
    ],
    reservations: [
      { itemId: "i1", quantityPieces: 300, status: "confirmed", hasCancelRequest: false, isClosedBefore: false, shippedPieces: 100 },
      { itemId: "i1", quantityPieces: 50, status: "rejected", hasCancelRequest: false, isClosedBefore: false, shippedPieces: 0 },
    ],
  });
  assert.equal(isQuantityMissing, false);
  // ШП-1: нет ни остатка, ни количества — строки нет; «Нулевое» без марки и с нулём не показывается.
  assert.deepEqual(rows.map((row) => row.key), ["brand:b1", "brand:b2", "1c:прочее"]);

  const [a8, b5, other] = rows;
  assert.equal(a8?.nomenclature, "ША-8");
  assert.equal(a8?.oneCTonnes, "14.75");
  // 1000 шт × 1,28 / 100 = 12,8 т; позиция без веса в тонны не входит.
  assert.equal(a8?.operationalTonnes, "12.8");
  assert.equal(a8?.differenceTonnes, "1.95");
  assert.equal(a8?.unweightedPieces, 50);
  assert.deepEqual(a8?.oneCLines.map((line) => [line.warehouse, line.quantity]), [["Центральный склад", "10.5"], ["Склад 2", "4.25"]]);
  assert.deepEqual(a8?.positions.map((position) => [position.itemId, position.stockPieces, position.reservedPieces, position.tonnes]), [
    ["i1", 1000, 200, "12.8"],
    ["i2", 50, 0, null],
  ]);

  // Строка 1С с нулём и остаток без веса: марка попадает по остатку, 1С — «0», разница по переведённым.
  assert.equal(b5?.oneCTonnes, "0");
  assert.equal(b5?.operationalTonnes, "0");
  assert.equal(b5?.differenceTonnes, "0");
  assert.equal(b5?.unweightedPieces, 100);

  // Строка 1С без марки.
  assert.equal(other?.brandName, null);
  assert.equal(other?.nomenclature, "Прочее");
  assert.equal(other?.oneCTonnes, "3.5");
  assert.equal(other?.differenceTonnes, null);
  assert.deepEqual(other?.positions, []);
});

test("a brand without a 1C line has no difference and a position of an unknown brand stays visible", () => {
  const { rows } = buildWarehouse1cComparison({
    brands: [brand("b1", "ША-8")],
    explicit: [],
    nomenclatures: [],
    balances: [balance("Чужое", "1")],
    items: [item("i1", "ША-8", 100), item("i2", "Архивная марка", 10)],
    reservations: [],
  });
  assert.deepEqual(rows.map((row) => [row.brandName, row.brandId, row.oneCTonnes, row.differenceTonnes]), [
    ["Архивная марка", null, null, null],
    ["ША-8", "b1", null, null],
    [null, null, "1", null],
  ]);
});

test("a report without quantities is not compared", () => {
  const { rows, isQuantityMissing } = buildWarehouse1cComparison({
    brands: [brand("b1", "ША-8")],
    explicit: [],
    nomenclatures: ["ША-8"],
    balances: [balance("ША-8", "")],
    items: [],
    reservations: [],
  });
  assert.equal(isQuantityMissing, true);
  assert.deepEqual(rows, []);
});
