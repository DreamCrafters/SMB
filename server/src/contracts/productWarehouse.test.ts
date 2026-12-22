import assert from "node:assert/strict";
import test from "node:test";
import {
  buildProductWarehouseShortageComment,
  canCorrectProductWarehouseStock,
  canReserveProductWarehouse,
  formatProductWarehouseAccess,
  isProductWarehouseAccess,
  productWarehouseCompanyKey,
  productWarehouseLimits,
  readProductWarehouseAccessRoles,
  readProductWarehouseDealsVisibility,
  readProductWarehouseDecimal,
  readProductWarehouseResponse,
  readProductWarehouseShortage,
  resolveProductWarehouseRoles,
  validateProductWarehouseCancellation,
  validateProductWarehouseClientShipment,
  validateProductWarehouseConfirmation,
  validateProductWarehouseCorrection,
  validateProductWarehouseDecision,
  validateProductWarehouseItemSubmission,
  validateProductWarehouseReservationRequest,
  validateProductWarehouseResubmission,
  validateProductWarehouseShipment,
  validateProductWarehouseStorageLocation,
} from "./productWarehouse.js";

const characteristics = {
  productBrand: "  ШСУ-35  ",
  normativeDocument: " ГОСТ 390-96 ",
  releaseDate: "2026-12-01",
  chamotte: "ШГР-35",
  mechanicalDamage: "Сколы",
  hasMeltdowns: true,
  mechanicalStrength: "35,50",
  piecesPerPallet: "240",
  palletWeight: "1,2",
  storageLocation: "  Склад 2,   ряд 5 ",
};
const output = { ...characteristics, stockPieces: "1 200" };

test("an OTK output keeps every field of appendix A in its canonical form", () => {
  const result = validateProductWarehouseItemSubmission(output, "create", true);
  assert.deepEqual(result.ok ? result.value : result.errors, {
    productBrand: "ШСУ-35",
    normativeDocument: "ГОСТ 390-96",
    stockPieces: 1200,
    releaseDate: "2026-12-01",
    chamotte: "ШГР-35",
    mechanicalDamage: "Сколы",
    hasMeltdowns: true,
    mechanicalStrength: "35.5",
    piecesPerPallet: 240,
    palletWeight: "1.2",
    storageLocation: "Склад 2, ряд 5",
  });
  // After the output the stock changes only through the register, so an edit carries no quantity.
  const edit = validateProductWarehouseItemSubmission(characteristics, "update", true);
  assert.equal(edit.ok && !("stockPieces" in edit.value), true);
  assert.equal(validateProductWarehouseItemSubmission(output, "update", true).ok, false);
  assert.equal(validateProductWarehouseItemSubmission(characteristics, "create", true).ok, false);
});

test("optional item fields may stay empty; the lists, the quantity and the date may not", () => {
  const empty = validateProductWarehouseItemSubmission({
    ...output,
    normativeDocument: "",
    mechanicalStrength: "",
    piecesPerPallet: "",
    palletWeight: "",
    storageLocation: " ",
  }, "create", true);
  assert.deepEqual(
    empty.ok
      ? [empty.value.normativeDocument, empty.value.mechanicalStrength, empty.value.piecesPerPallet, empty.value.palletWeight, empty.value.storageLocation]
      : empty.errors,
    [null, null, null, null, null],
  );

  for (const [field, value] of [
    ["productBrand", " "],
    ["productBrand", "М".repeat(121)],
    ["stockPieces", ""],
    ["stockPieces", "0"],
    ["stockPieces", "-1"],
    ["stockPieces", "1.5"],
    ["stockPieces", "10000000"],
    ["releaseDate", ""],
    ["releaseDate", "2026-02-30"],
    ["releaseDate", "1999-12-31"],
    ["chamotte", ""],
    ["chamotte", "ШГР-40"],
    ["mechanicalDamage", "нет"],
    ["hasMeltdowns", "да"],
    ["mechanicalStrength", "1,234"],
    ["mechanicalStrength", "-3"],
    ["piecesPerPallet", "0"],
    ["piecesPerPallet", "2,5"],
    ["palletWeight", "0"],
    ["palletWeight", "1,2345"],
    ["palletWeight", "1000"],
    ["normativeDocument", "Г".repeat(256)],
    ["storageLocation", "М".repeat(121)],
    ["storageLocation", 5],
  ] as const) {
    assert.equal(
      validateProductWarehouseItemSubmission({ ...output, [field]: value }, "create", true).ok,
      false,
      `${field}=${String(value)}`,
    );
  }
  assert.equal(validateProductWarehouseItemSubmission({ ...output, extra: 1 }, "create", true).ok, false);
  assert.equal(validateProductWarehouseItemSubmission(null, "create", true).ok, false);
});

test("without chamotte the field stays empty and is stored as null", () => {
  const { chamotte: _chamotte, ...withoutField } = output;
  const { chamotte: _unused, ...characteristicsWithoutField } = characteristics;
  for (const value of [withoutField, { ...output, chamotte: "" }, { ...output, chamotte: null }]) {
    const result = validateProductWarehouseItemSubmission(value, "create", false);
    assert.equal(result.ok && result.value.chamotte, null);
  }
  const edit = validateProductWarehouseItemSubmission(characteristicsWithoutField, "update", false);
  assert.equal(edit.ok && edit.value.chamotte, null);
  // A value for a field the instance does not keep is refused, not silently dropped.
  for (const chamotte of ["ШГР-35", "ШГР-40", " ", 5]) {
    assert.equal(validateProductWarehouseItemSubmission({ ...output, chamotte }, "create", false).ok, false, String(chamotte));
  }
  assert.equal(validateProductWarehouseItemSubmission({ ...output, chamotte: "" }, "create", true).ok, false);
});

test("decimals accept a comma, drop trailing zeros and respect the precision and the limit", () => {
  assert.equal(readProductWarehouseDecimal("0045,500", 3, 1000), "45.5");
  assert.equal(readProductWarehouseDecimal("12", 2, 1000), "12");
  assert.equal(readProductWarehouseDecimal("12.00", 2, 1000), "12");
  assert.equal(readProductWarehouseDecimal(" ", 2, 1000), null);
  assert.equal(readProductWarehouseDecimal("1001", 2, 1000), undefined);
  assert.equal(readProductWarehouseDecimal("1e3", 2, 10000), undefined);
  assert.equal(readProductWarehouseDecimal(2.5, 2, 1000), "2.5");
});

const requestDetails = {
  companyName: "  ООО   «Огнеупор»  ",
  requestNumber: " З-17 ",
  desiredShipmentDate: "2026-12-20",
  isUrgent: true,
  comment: "  к договору 5 ",
};

test("a reservation request is the form of appendix B with one line per stock row", () => {
  const result = validateProductWarehouseReservationRequest({
    ...requestDetails,
    lines: [{ itemId: "item-1", quantityPieces: "120" }, { itemId: "item-2", quantityPieces: 5 }],
  });
  assert.deepEqual(result.ok ? result.value : result.errors, {
    companyName: "ООО «Огнеупор»",
    requestNumber: "З-17",
    desiredShipmentDate: "2026-12-20",
    isUrgent: true,
    comment: "к договору 5",
    lines: [{ itemId: "item-1", quantityPieces: 120 }, { itemId: "item-2", quantityPieces: 5 }],
  });
  const minimal = validateProductWarehouseReservationRequest({
    companyName: "ООО",
    lines: [{ itemId: "item-1", quantityPieces: "1" }],
  });
  assert.deepEqual(minimal.ok ? minimal.value : minimal.errors, {
    companyName: "ООО",
    requestNumber: null,
    desiredShipmentDate: null,
    isUrgent: false,
    comment: null,
    lines: [{ itemId: "item-1", quantityPieces: 1 }],
  });
  for (const patch of [
    { lines: [] },
    { lines: [{ itemId: "", quantityPieces: "1" }] },
    { lines: [{ itemId: "item-1", quantityPieces: "0" }] },
    { lines: [{ itemId: "item-1", quantityPieces: "1,5" }] },
    { lines: [{ itemId: "item-1", quantityPieces: "1" }, { itemId: "item-1", quantityPieces: "2" }] },
    { lines: [{ itemId: "item-1", quantityPieces: "1", status: "confirmed" }] },
    { lines: Array.from({ length: 51 }, (_, index) => ({ itemId: `item-${index}`, quantityPieces: "1" })) },
    { companyName: "  " },
    { requestNumber: "№".repeat(101) },
    { desiredShipmentDate: "2026-13-01" },
    { isUrgent: "да" },
    { comment: "к".repeat(1001) },
    { status: "confirmed" },
  ]) {
    assert.equal(
      validateProductWarehouseReservationRequest({
        companyName: "ООО",
        lines: [{ itemId: "item-1", quantityPieces: "5" }],
        ...patch,
      }).ok,
      false,
      JSON.stringify(patch).slice(0, 80),
    );
  }
});

test("a resubmission carries one quantity and the same details", () => {
  const result = validateProductWarehouseResubmission({ ...requestDetails, quantityPieces: "40" });
  assert.equal(result.ok && result.value.quantityPieces, 40);
  assert.equal(validateProductWarehouseResubmission({ ...requestDetails, quantityPieces: "0" }).ok, false);
  assert.equal(validateProductWarehouseResubmission({ ...requestDetails, quantityPieces: "4", lines: [] }).ok, false);
});

test("a rejection needs a comment, a confirmation does not", () => {
  assert.deepEqual(validateProductWarehouseDecision({ decision: "confirm" }), {
    ok: true,
    value: { decision: "confirm", comment: null },
  });
  assert.equal(validateProductWarehouseDecision({ decision: "reject", comment: "  " }).ok, false);
  assert.deepEqual(validateProductWarehouseDecision({ decision: "reject", comment: " нет оплаты " }), {
    ok: true,
    value: { decision: "reject", comment: "нет оплаты" },
  });
  assert.equal(validateProductWarehouseDecision({ decision: "approve" }).ok, false);
  assert.equal(validateProductWarehouseDecision({ decision: "confirm", extra: true }).ok, false);
  assert.deepEqual(validateProductWarehouseCancellation(undefined), { ok: true, value: { comment: null } });
  assert.deepEqual(validateProductWarehouseCancellation({ comment: " перенос " }), { ok: true, value: { comment: "перенос" } });
  assert.equal(validateProductWarehouseCancellation({ reason: "x" }).ok, false);
});

test("«Подтвердить выбранные» takes a non-empty list of distinct reservations", () => {
  assert.deepEqual(validateProductWarehouseConfirmation({ reservationIds: [" r-1 ", "r-2"] }), {
    ok: true,
    value: { reservationIds: ["r-1", "r-2"] },
  });
  for (const input of [
    undefined,
    {},
    { reservationIds: [] },
    { reservationIds: "r-1" },
    { reservationIds: ["r-1", " "] },
    { reservationIds: ["r-1", 2] },
    { reservationIds: ["r-1", " r-1"] },
    { reservationIds: ["r-1"], decision: "confirm" },
    { reservationIds: Array.from({ length: productWarehouseLimits.maxConfirmations + 1 }, (_, index) => `r-${index}`) },
  ]) {
    assert.equal(validateProductWarehouseConfirmation(input).ok, false, JSON.stringify(input)?.slice(0, 80));
  }
});

test("a shipment needs the quantity and the shipping document; a correction needs a sign and a reason", () => {
  assert.deepEqual(
    validateProductWarehouseShipment({ quantityPieces: "5 200", documentNumber: " ТН 101 ", documentDate: "2026-12-09", comment: "" }),
    { ok: true, value: { quantityPieces: 5200, documentNumber: "ТН 101", documentDate: "2026-12-09", comment: null } },
  );
  for (const patch of [{ quantityPieces: "0" }, { documentNumber: " " }, { documentDate: "" }, { documentDate: "09.12.2026" }]) {
    assert.equal(
      validateProductWarehouseShipment({ quantityPieces: "1", documentNumber: "1", documentDate: "2026-12-09", ...patch }).ok,
      false,
      JSON.stringify(patch),
    );
  }
  assert.deepEqual(validateProductWarehouseCorrection({ changePieces: "−30", comment: " бой " }), {
    ok: true,
    value: { changePieces: -30, comment: "бой" },
  });
  assert.equal(validateProductWarehouseCorrection({ changePieces: "+5", comment: "пересчёт" }).ok && true, true);
  assert.equal(validateProductWarehouseCorrection({ changePieces: "5", comment: "пересчёт" }).ok, true);
  for (const value of [{ changePieces: "0", comment: "x" }, { changePieces: "1,5", comment: "x" }, { changePieces: "5", comment: " " }]) {
    assert.equal(validateProductWarehouseCorrection(value).ok, false, JSON.stringify(value));
  }
});

test("a client shipment is one document for several reservations with the actually shipped quantities", () => {
  assert.deepEqual(
    validateProductWarehouseClientShipment({
      lines: [{ reservationId: " r-1 ", quantityPieces: "5 200" }, { reservationId: "r-2", quantityPieces: 30 }],
      documentNumber: " ТН 101 ",
      documentDate: "2026-12-22",
    }),
    {
      ok: true,
      value: {
        lines: [{ reservationId: "r-1", quantityPieces: 5200 }, { reservationId: "r-2", quantityPieces: 30 }],
        documentNumber: "ТН 101",
        documentDate: "2026-12-22",
      },
    },
  );
  const line = { reservationId: "r-1", quantityPieces: "1" };
  for (const patch of [
    { lines: [] },
    { lines: "r-1" },
    { lines: [{ reservationId: " ", quantityPieces: "1" }] },
    { lines: [{ ...line, quantityPieces: "0" }] },
    { lines: [{ ...line, quantityPieces: "" }] },
    { lines: [{ ...line, quantityPieces: "1,5" }] },
    { lines: [{ ...line, status: "closed" }] },
    { lines: [line, line] },
    { lines: Array.from({ length: productWarehouseLimits.maxShipmentLines + 1 }, (_, index) => ({ ...line, reservationId: `r-${index}` })) },
    { documentNumber: " " },
    { documentDate: "22.12.2026" },
    { comment: "x" },
  ]) {
    assert.equal(
      validateProductWarehouseClientShipment({ lines: [line], documentNumber: "1", documentDate: "2026-12-22", ...patch }).ok,
      false,
      JSON.stringify(patch).slice(0, 80),
    );
  }
  assert.equal(validateProductWarehouseClientShipment(undefined).ok, false);
});

test("a shortage carries the numbers of the ready comment; a refusal for another reason carries none", () => {
  const shortage = { reservationId: "r-1", quantityPieces: 450, availablePieces: 380 };
  assert.equal(
    buildProductWarehouseShortageComment(shortage),
    "Забронировано 450 шт., доступно на складе 380 шт., измените бронь",
  );
  // The comment is accepted by the ordinary rejection.
  assert.equal(
    validateProductWarehouseDecision({ decision: "reject", comment: buildProductWarehouseShortageComment(shortage) }).ok,
    true,
  );
  assert.deepEqual(readProductWarehouseShortage(shortage), shortage);
  for (const value of [undefined, null, {}, { ...shortage, availablePieces: -1 }, { ...shortage, quantityPieces: "450" }]) {
    assert.equal(readProductWarehouseShortage(value), undefined, JSON.stringify(value));
  }
});

test("the warehouse sets only the storage location; an empty one clears it", () => {
  assert.deepEqual(validateProductWarehouseStorageLocation({ storageLocation: "  Навес   3 " }), {
    ok: true,
    value: { storageLocation: "Навес 3" },
  });
  assert.deepEqual(validateProductWarehouseStorageLocation({ storageLocation: "" }), { ok: true, value: { storageLocation: null } });
  for (const input of [undefined, { storageLocation: 5 }, { storageLocation: "М".repeat(121) }, { storageLocation: "А", productBrand: "ШСУ-35" }]) {
    assert.equal(validateProductWarehouseStorageLocation(input).ok, false, JSON.stringify(input)?.slice(0, 60));
  }
});

test("roles are read back from capabilities; a sales manager alone sees only own deals", () => {
  assert.deepEqual(resolveProductWarehouseRoles([
    "business.view_product_warehouse",
    "business.process_product_warehouse_reservations",
    "business.enter_product_warehouse_output",
  ]), ["output", "warehouse"]);
  assert.deepEqual(readProductWarehouseAccessRoles(["warehouse", "sales"]), ["sales", "warehouse"]);
  assert.deepEqual(readProductWarehouseAccessRoles("view"), []);
  for (const value of ["none", "view", "output", ["sales"], ["output", "sales", "director", "warehouse"]]) {
    assert.equal(isProductWarehouseAccess(value), true, JSON.stringify(value));
  }
  for (const value of [[], ["sales", "sales"], ["view", "sales"], ["keeper"], "sales,output", null, {}]) {
    assert.equal(isProductWarehouseAccess(value), false, JSON.stringify(value));
  }
  assert.equal(formatProductWarehouseAccess("view"), "Только просмотр");
  assert.equal(
    formatProductWarehouseAccess(["warehouse", "output"]),
    "Внесение выпуска (ОТК), Подтверждение броней и отгрузка (склад)",
  );

  assert.equal(readProductWarehouseDealsVisibility(["sales"]), "own");
  assert.equal(readProductWarehouseDealsVisibility([]), "all");
  assert.equal(readProductWarehouseDealsVisibility(["director"]), "all");
  assert.equal(readProductWarehouseDealsVisibility(["sales", "warehouse"]), "all");
  assert.equal(canReserveProductWarehouse(["director"]), true);
  assert.equal(canReserveProductWarehouse(["warehouse"]), false);
  assert.equal(canCorrectProductWarehouseStock(["warehouse"]), true);
  assert.equal(canCorrectProductWarehouseStock(["sales", "director"]), false);
});

test("one company in another case, spacing or with «ё» is the same company", () => {
  assert.equal(productWarehouseCompanyKey("  ООО  «Огнеупор Ёлка» "), productWarehouseCompanyKey("ооо «огнеупор елка»"));
});

test("the client reads only a well-formed state", () => {
  const state = {
    chamotteEnabled: true,
    roles: ["sales"],
    dealsVisibility: "own",
    items: [{
      id: "item-1", productBrand: "ШСУ-35", normativeDocument: "", stockPieces: 10, reservedPieces: 2,
      pendingPieces: 3, availablePieces: 8, releaseDate: "2026-12-01", chamotte: "Лом", mechanicalDamage: "Нет",
      hasMeltdowns: false, mechanicalStrength: null, piecesPerPallet: null, palletWeight: "1.2",
      storageLocation: "",
      createdByDisplayName: "ОТК", createdAt: "2026-12-09T09:00:00.000Z",
      updatedByDisplayName: "ОТК", updatedAt: "2026-12-09T10:00:00.000Z",
    }],
    reservations: [],
    companies: [{ id: "company-1", name: "ООО" }],
    movements: [{
      id: "movement-1", itemId: "item-1", kind: "correction", changePieces: -2, stockAfterPieces: 10,
      reservationId: null, companyName: "", reservationRemainingPieces: null, documentNumber: "",
      documentDate: null, comment: "бой", productBrand: "ШСУ-35", normativeDocument: "", releaseDate: "2026-12-01",
      createdByDisplayName: "Кладовщик", createdAt: "2026-12-09T11:00:00.000Z",
    }],
    brandOptions: [],
  };
  assert.deepEqual(readProductWarehouseResponse(state), state);
  assert.equal(readProductWarehouseResponse({ ...state, roles: ["keeper"] }), undefined);
  assert.equal(readProductWarehouseResponse({ ...state, dealsVisibility: "mine" }), undefined);
  assert.equal(
    readProductWarehouseResponse({ ...state, items: [{ ...state.items[0], chamotte: "ШГР-40" }] }),
    undefined,
  );
  // Без шамота позиция хранит null. Строка со старым значением (данные из другого режима) не ломает весь ответ:
  // показывать ли поле, решает `chamotteEnabled`, а не отдельная строка.
  const withoutChamotte = { ...state, chamotteEnabled: false, items: [{ ...state.items[0], chamotte: null }] };
  assert.deepEqual(readProductWarehouseResponse(withoutChamotte), withoutChamotte);
  assert.deepEqual(readProductWarehouseResponse({ ...withoutChamotte, items: state.items }), { ...withoutChamotte, items: state.items });
  assert.deepEqual(readProductWarehouseResponse({ ...state, items: withoutChamotte.items }), { ...state, items: withoutChamotte.items });
  assert.equal(readProductWarehouseResponse({ ...state, chamotteEnabled: undefined }), undefined);
  assert.equal(readProductWarehouseResponse({ ...state, movements: [{ ...state.movements[0], kind: "transfer" }] }), undefined);
  assert.equal(readProductWarehouseResponse({ ...state, brandOptions: undefined }), undefined);
});
