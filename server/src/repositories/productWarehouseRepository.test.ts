import assert from "node:assert/strict";
import test from "node:test";
import type { DatabasePool } from "../db/pool.js";
import type {
  ValidatedProductWarehouseItem,
  ValidatedProductWarehouseReservationRequest,
} from "../contracts/productWarehouse.js";
import {
  ProductWarehouseConflictError,
  ProductWarehouseForbiddenError,
  ProductWarehouseItemNotFoundError,
  ProductWarehouseReservationNotFoundError,
  ProductWarehouseShortageError,
  createProductWarehouseRepository,
} from "./productWarehouseRepository.js";

type ItemRecord = {
  id: string;
  product_brand: string;
  normative_document: string | null;
  stock_pieces: number;
  reserved_pieces: number;
  release_date: string;
  chamotte: string | null;
  mechanical_damage: string;
  has_meltdowns: number;
  mechanical_strength: string | null;
  pieces_per_pallet: number | null;
  pallet_weight: string | null;
  storage_location: string | null;
  created_by_display_name: string;
  created_at: string;
  updated_by_display_name: string;
  updated_at: string;
};

type ReservationRecord = {
  id: string;
  item_id: string;
  company_id: string;
  quantity_pieces: number;
  shipped_pieces: number;
  status: string;
  request_number: string | null;
  desired_shipment_date: string | null;
  is_urgent: number;
  comment: string | null;
  requested_by_user_id: string;
  requested_by_display_name: string;
  requested_at: string;
  submitted_at: string;
  resubmitted_at: string | null;
  decided_by_display_name: string | null;
  decided_at: string | null;
  decision_comment: string | null;
  cancel_requested_by_display_name: string | null;
  cancel_requested_at: string | null;
  cancel_request_comment: string | null;
  closed_by_display_name: string | null;
  closed_at: string | null;
};

type MovementRecord = {
  id: string;
  item_id: string;
  kind: string;
  change_pieces: number;
  stock_after_pieces: number;
  reservation_id: string | null;
  company_id: string | null;
  reservation_remaining_pieces: number | null;
  document_number: string | null;
  document_date: string | null;
  comment: string | null;
  product_brand: string;
  normative_document: string | null;
  release_date: string;
  created_by_display_name: string;
  created_at: string;
};

/**
 * In-memory stand-in for the four warehouse tables: it answers exactly the
 * statements of the repository and enforces the database check «reserved never
 * exceeds the stock», so the rules run against real state instead of scripted rows.
 */
function createMemoryPool({ warehouseUserIds = [] as string[] } = {}) {
  const items: ItemRecord[] = [];
  const reservations: ReservationRecord[] = [];
  const companies: Array<{ id: string; name: string; name_key: string }> = [];
  const movements: MovementRecord[] = [];
  const lockedItems: string[] = [];
  const warehouseQueries: unknown[][] = [];
  const findItem = (id: unknown) => {
    const item = items.find((entry) => entry.id === id);
    if (item === undefined) throw new Error(`Unknown item ${String(id)}`);
    return item;
  };
  const findReservation = (id: unknown) => {
    const reservation = reservations.find((entry) => entry.id === id);
    if (reservation === undefined) throw new Error(`Unknown reservation ${String(id)}`);
    return reservation;
  };
  const checkItem = (item: ItemRecord) => {
    if (item.reserved_pieces < 0 || item.reserved_pieces > item.stock_pieces) {
      throw new Error("CONSTRAINT chk_product_warehouse_item_reserved failed");
    }
  };
  const companyName = (id: string | null) => companies.find((entry) => entry.id === id)?.name ?? null;
  const itemRow = (item: ItemRecord) => ({
    ...item,
    pending_pieces: String(reservations
      .filter((reservation) => reservation.item_id === item.id && reservation.status === "pending")
      .reduce((total, reservation) => total + reservation.quantity_pieces, 0)),
  });
  const reservationRow = (reservation: ReservationRecord) => {
    const item = findItem(reservation.item_id);
    return {
      ...reservation,
      company_name: companyName(reservation.company_id),
      product_brand: item.product_brand,
      normative_document: item.normative_document,
      release_date: item.release_date,
    };
  };
  const movementRow = (movement: MovementRecord) => ({ ...movement, company_name: companyName(movement.company_id) });

  async function query(sql: string, parameters: unknown[] = []): Promise<[unknown, unknown]> {
    const text = sql.replace(/\s+/gu, " ").trim();
    const p = parameters;
    const ok = (affectedRows = 1): [unknown, unknown] => [{ affectedRows }, []];

    if (text.startsWith("select items.id")) {
      return [text.includes("where items.id = ?")
        ? items.filter((item) => item.id === p[0]).map(itemRow)
        : items.map(itemRow), []];
    }
    if (text.startsWith("select reservations.id")) {
      const rows = text.includes("where reservations.id = ?")
        ? reservations.filter((reservation) => reservation.id === p[0])
        : text.includes("where reservations.requested_by_user_id = ?")
          ? [...reservations].reverse().filter((reservation) => reservation.requested_by_user_id === p[0])
          : [...reservations].reverse();
      return [rows.map(reservationRow), []];
    }
    if (text.startsWith("select movements.id")) {
      if (text.includes("where movements.id = ?")) {
        return [movements.filter((movement) => movement.id === p[0]).map(movementRow), []];
      }
      const rows = text.includes("where reservations.requested_by_user_id = ?")
        ? movements.filter((movement) => reservations.some((reservation) =>
          reservation.id === movement.reservation_id && reservation.requested_by_user_id === p[0]))
        : movements;
      return [[...rows].reverse().map(movementRow), []];
    }
    if (text.startsWith("select id, stock_pieces, reserved_pieces, product_brand")) {
      assert.ok(text.endsWith("for update"));
      lockedItems.push(String(p[0]));
      return [items.filter((item) => item.id === p[0]), []];
    }
    if (/^select item_id(?:, submitted_at)? from product_warehouse_reservations/u.test(text)) {
      return [reservations.filter((reservation) => reservation.id === p[0]), []];
    }
    if (text.startsWith("select company_id, status, quantity_pieces, shipped_pieces")) {
      assert.ok(text.endsWith("for update"));
      return [reservations.filter((reservation) => reservation.id === p[0]), []];
    }
    if (text.startsWith("select id from product_warehouse_companies where name_key = ?")) {
      return [companies.filter((company) => company.name_key === p[0]), []];
    }
    if (text.startsWith("select id, name from product_warehouse_companies")) {
      return [[...companies].sort((left, right) => left.name.localeCompare(right.name)), []];
    }
    if (text.startsWith("select distinct companies.id, companies.name")) {
      return [companies
        .filter((company) => reservations.some((reservation) =>
          reservation.company_id === company.id && reservation.requested_by_user_id === p[0]))
        .sort((left, right) => left.name.localeCompare(right.name)), []];
    }
    if (text.startsWith("select name, normative_document from product_brands")) {
      return [[{ name: "ШСУ-35", normative_document: "ГОСТ 390-96" }, { name: "МКРП-45", normative_document: null }], []];
    }
    if (text.startsWith("select distinct users.id as user_id")) {
      warehouseQueries.push(p);
      return [warehouseUserIds.map((user_id) => ({ user_id })), []];
    }
    if (text.startsWith("select count(*) as active_count from product_warehouse_reservations")) {
      return [[{ active_count: reservations.filter((reservation) => reservation.item_id === p[0] &&
        ["pending", "confirmed", "partially_shipped"].includes(reservation.status)).length }], []];
    }
    if (text.startsWith("insert into product_warehouse_companies")) {
      assert.ok(text.includes("on duplicate key update"));
      if (!companies.some((company) => company.name_key === p[2])) {
        companies.push({ id: String(p[0]), name: String(p[1]), name_key: String(p[2]) });
      }
      return ok();
    }
    if (text.startsWith("insert into product_warehouse_items")) {
      items.push({
        id: String(p[0]),
        product_brand: String(p[1]),
        normative_document: p[2] as string | null,
        release_date: String(p[3]),
        chamotte: p[4] === null ? null : String(p[4]),
        mechanical_damage: String(p[5]),
        has_meltdowns: Number(p[6]),
        mechanical_strength: p[7] === null ? null : `${String(p[7])}.00`,
        pieces_per_pallet: p[8] as number | null,
        pallet_weight: p[9] === null ? null : String(p[9]),
        storage_location: p[10] as string | null,
        stock_pieces: Number(p[11]),
        reserved_pieces: 0,
        created_by_display_name: String(p[13]),
        created_at: String(p[14]),
        updated_by_display_name: String(p[16]),
        updated_at: String(p[17]),
      });
      return ok();
    }
    if (text.startsWith("insert into product_warehouse_movements")) {
      movements.push({
        id: String(p[0]), item_id: String(p[1]), kind: String(p[2]), change_pieces: Number(p[3]),
        stock_after_pieces: Number(p[4]), reservation_id: p[5] as string | null, company_id: p[6] as string | null,
        reservation_remaining_pieces: p[7] as number | null, document_number: p[8] as string | null,
        document_date: p[9] as string | null, comment: p[10] as string | null, product_brand: String(p[11]),
        normative_document: p[12] as string | null, release_date: String(p[13]),
        created_by_display_name: String(p[15]), created_at: String(p[16]),
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_items set product_brand = ?")) {
      Object.assign(findItem(p[13]), {
        product_brand: p[0], normative_document: p[1], release_date: p[2], chamotte: p[3],
        mechanical_damage: p[4], has_meltdowns: p[5], mechanical_strength: p[6], pieces_per_pallet: p[7],
        pallet_weight: p[8], storage_location: p[9], updated_by_display_name: p[11], updated_at: p[12],
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_items set storage_location = ?")) {
      Object.assign(findItem(p[4]), { storage_location: p[0], updated_by_display_name: p[2], updated_at: p[3] });
      return ok();
    }
    if (text.startsWith("update product_warehouse_items set stock_pieces = ?, reserved_pieces = reserved_pieces - ?")) {
      const item = findItem(p[5]);
      Object.assign(item, { stock_pieces: Number(p[0]), reserved_pieces: item.reserved_pieces - Number(p[1]) });
      checkItem(item);
      return ok();
    }
    if (text.startsWith("update product_warehouse_items set stock_pieces = ?")) {
      const item = findItem(p[4]);
      item.stock_pieces = Number(p[0]);
      checkItem(item);
      return ok();
    }
    const counter = /^update product_warehouse_items set reserved_pieces = reserved_pieces ([+-]) \?/u.exec(text);
    if (counter !== null) {
      const item = findItem(p[1]);
      item.reserved_pieces += counter[1] === "+" ? Number(p[0]) : -Number(p[0]);
      checkItem(item);
      return ok();
    }
    if (text.startsWith("insert into product_warehouse_reservations")) {
      reservations.push({
        id: String(p[0]), item_id: String(p[1]), company_id: String(p[2]), quantity_pieces: Number(p[3]),
        shipped_pieces: 0, status: "pending", request_number: p[4] as string | null,
        desired_shipment_date: p[5] as string | null, is_urgent: Number(p[6]), comment: p[7] as string | null,
        requested_by_user_id: String(p[8]), requested_by_display_name: String(p[9]),
        requested_at: String(p[10]), submitted_at: String(p[11]), resubmitted_at: null,
        decided_by_display_name: null, decided_at: null, decision_comment: null,
        cancel_requested_by_display_name: null, cancel_requested_at: null, cancel_request_comment: null,
        closed_by_display_name: null, closed_at: null,
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_reservations set company_id = ?")) {
      Object.assign(findReservation(p[8]), {
        company_id: p[0], quantity_pieces: p[1], status: "pending", request_number: p[2],
        desired_shipment_date: p[3], is_urgent: p[4], comment: p[5], submitted_at: p[6], resubmitted_at: p[7],
        decided_by_display_name: null, decided_at: null, decision_comment: null,
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_reservations set status = 'cancelled', cancel_request_comment = ?")) {
      Object.assign(findReservation(p[4]), {
        status: "cancelled", cancel_request_comment: p[0], closed_by_display_name: p[2], closed_at: p[3],
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_reservations set status = 'cancelled', closed_by_user_id = ?")) {
      Object.assign(findReservation(p[3]), { status: "cancelled", closed_by_display_name: p[1], closed_at: p[2] });
      return ok();
    }
    if (text.startsWith("update product_warehouse_reservations set cancel_requested_by_user_id = null")) {
      Object.assign(findReservation(p[1]), {
        cancel_requested_by_display_name: null, cancel_requested_at: null, cancel_request_comment: null,
        decision_comment: p[0],
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_reservations set cancel_requested_by_user_id = ?")) {
      Object.assign(findReservation(p[4]), {
        cancel_requested_by_display_name: p[1], cancel_requested_at: p[2], cancel_request_comment: p[3],
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_reservations set status = ?, decided_by_user_id = ?")) {
      Object.assign(findReservation(p[5]), {
        status: p[0], decided_by_display_name: p[2], decided_at: p[3], decision_comment: p[4],
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_reservations set shipped_pieces = shipped_pieces + ?, status = 'closed'")) {
      const reservation = findReservation(p[4]);
      Object.assign(reservation, {
        shipped_pieces: reservation.shipped_pieces + Number(p[0]), status: "closed",
        closed_by_display_name: p[2], closed_at: p[3],
      });
      return ok();
    }
    if (text.startsWith("update product_warehouse_reservations set shipped_pieces = shipped_pieces + ?, status = 'partially_shipped'")) {
      const reservation = findReservation(p[1]);
      Object.assign(reservation, {
        shipped_pieces: reservation.shipped_pieces + Number(p[0]), status: "partially_shipped",
      });
      return ok();
    }
    throw new Error(`Unexpected SQL: ${text}`);
  }

  return {
    pool: { query } as unknown as DatabasePool,
    items,
    reservations,
    companies,
    movements,
    lockedItems,
    warehouseQueries,
  };
}

const otk = { userId: "user-otk", displayName: "Контролёр ОТК" };
const storekeeper = { userId: "user-store", displayName: "Кладовщик" };
const sales = { userId: "user-sales", displayName: "Менеджер" };
const otherSales = { userId: "user-sales-2", displayName: "Второй менеджер" };

const item: ValidatedProductWarehouseItem = {
  productBrand: "ШСУ-35",
  normativeDocument: "ГОСТ 390-96",
  releaseDate: "2026-12-01",
  chamotte: "ШГР-35",
  mechanicalDamage: "Нет",
  hasMeltdowns: false,
  mechanicalStrength: "35",
  piecesPerPallet: 240,
  palletWeight: "1.25",
  storageLocation: null,
};

function request(
  lines: ValidatedProductWarehouseReservationRequest["lines"],
  companyName = "ООО «Огнеупор»",
): ValidatedProductWarehouseReservationRequest {
  return { lines, companyName, requestNumber: "З-17", desiredShipmentDate: "2026-12-20", isUrgent: false, comment: null };
}

const shipment = (quantityPieces: number) => ({
  quantityPieces,
  documentNumber: "ТН-101",
  documentDate: "2026-12-09",
  comment: null,
});

function setup(options?: { warehouseUserIds?: string[] }) {
  const memory = createMemoryPool(options);
  let id = 0;
  const repository = createProductWarehouseRepository(memory.pool, {
    createId: () => `id-${String(id += 1).padStart(3, "0")}`,
    now: () => new Date("2026-12-09T08:00:00.000Z"),
  });
  return { memory, repository };
}

test("the OTK output becomes the stock and the first «receipt» row of the register", async () => {
  const { memory, repository } = setup({ warehouseUserIds: ["user-store"] });
  const { item: created, movement } = await repository.createItem({ item, stockPieces: 100, actor: otk });
  assert.equal(created.stockPieces, 100);
  assert.equal(created.availablePieces, 100);
  assert.equal(created.mechanicalStrength, "35");
  assert.equal(created.createdByDisplayName, "Контролёр ОТК");
  assert.deepEqual(
    [movement.kind, movement.changePieces, movement.stockAfterPieces, movement.productBrand, movement.createdByDisplayName],
    ["receipt", 100, 100, "ШСУ-35", "Контролёр ОТК"],
  );
  assert.deepEqual(await repository.listBrandOptions(), [
    { name: "ШСУ-35", normativeDocument: "ГОСТ 390-96" },
    { name: "МКРП-45", normativeDocument: "" },
  ]);
  // Warehouse recipients are chosen by the tab and the warehouse capability, not by names.
  assert.deepEqual(await repository.listWarehouseUserIds(), ["user-store"]);
  assert.deepEqual(memory.warehouseQueries, [["business.product_warehouse", "business.process_product_warehouse_reservations"]]);
});

test("an item of an instance without chamotte keeps the field empty through the output and an edit", async () => {
  const { repository } = setup();
  const { item: created } = await repository.createItem({ item: { ...item, chamotte: null }, stockPieces: 10, actor: otk });
  assert.equal(created.chamotte, null);
  const { after } = await repository.updateItem({
    id: created.id,
    item: { ...item, chamotte: null, mechanicalDamage: "Сколы" },
    actor: otk,
  });
  assert.deepEqual([after.chamotte, after.mechanicalDamage], [null, "Сколы"]);
});

test("each line of a request is its own pending reservation; pending requests do not hold the quantity", async () => {
  const { memory, repository } = setup();
  const { item: first } = await repository.createItem({ item, stockPieces: 100, actor: otk });
  const { item: second } = await repository.createItem({ item: { ...item, releaseDate: "2026-12-02" }, stockPieces: 50, actor: otk });

  const created = await repository.createReservations({
    request: request([{ itemId: second.id, quantityPieces: 50 }, { itemId: first.id, quantityPieces: 60 }]),
    actor: sales,
  });
  assert.equal(created.isNewCompany, true);
  assert.deepEqual(created.records.map(({ reservation }) => [reservation.itemId, reservation.quantityPieces, reservation.status]), [
    [second.id, 50, "pending"],
    [first.id, 60, "pending"],
  ]);
  assert.deepEqual(created.records.map(({ requestedByUserId }) => requestedByUserId), ["user-sales", "user-sales"]);
  assert.equal(created.records[0]?.reservation.requestNumber, "З-17");
  assert.equal(created.records[0]?.reservation.desiredShipmentDate, "2026-12-20");
  // Items are locked in one order (by id) whatever the order of the lines.
  assert.deepEqual(memory.lockedItems.slice(-2), [first.id, second.id]);

  // Available = stock − confirmed: another manager may still ask for the same 100.
  const competing = await repository.createReservations({
    request: request([{ itemId: first.id, quantityPieces: 100 }], "  ооо  «огнеупор» "),
    actor: otherSales,
  });
  assert.equal(competing.isNewCompany, false);
  assert.equal(memory.companies.length, 1);
  await assert.rejects(
    repository.createReservations({ request: request([{ itemId: first.id, quantityPieces: 101 }]), actor: sales }),
    (error) => error instanceof ProductWarehouseConflictError && /только 100 шт/u.test(error.message),
  );
  await assert.rejects(
    repository.createReservations({ request: request([{ itemId: "missing", quantityPieces: 1 }]), actor: sales }),
    ProductWarehouseItemNotFoundError,
  );

  const state = await repository.read({ userId: sales.userId, dealsVisibility: "all" });
  const firstState = state.items.find((entry) => entry.id === first.id);
  assert.equal(firstState?.pendingPieces, 160);
  assert.equal(firstState?.reservedPieces, 0);
  assert.equal(firstState?.availablePieces, 100);
});

test("the warehouse confirms only what is still free; a rejected request is fixed and resubmitted by its author", async () => {
  const { memory, repository } = setup();
  const { item: created } = await repository.createItem({ item, stockPieces: 100, actor: otk });
  const [own] = (await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces: 60 }]), actor: sales,
  })).records;
  const [foreign] = (await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces: 60 }], "ЗАО Металл"), actor: otherSales,
  })).records;
  assert.ok(own !== undefined && foreign !== undefined);

  // A position combining sales and the warehouse cannot confirm its own request (п. 6.8).
  await assert.rejects(
    repository.decideReservation({ id: own.reservation.id, decision: "confirm", comment: null, actor: sales }),
    ProductWarehouseForbiddenError,
  );
  const confirmed = await repository.decideReservation({
    id: own.reservation.id, decision: "confirm", comment: null, actor: storekeeper,
  });
  assert.equal(confirmed.reservation.status, "confirmed");
  assert.equal(confirmed.reservation.decidedByDisplayName, "Кладовщик");
  assert.equal(confirmed.requestedByUserId, "user-sales");
  assert.equal(memory.items[0]?.reserved_pieces, 60);
  await assert.rejects(
    repository.decideReservation({ id: own.reservation.id, decision: "reject", comment: "поздно", actor: storekeeper }),
    ProductWarehouseConflictError,
  );
  // Only 40 are free now: the second request of 60 cannot be confirmed.
  await assert.rejects(
    repository.decideReservation({ id: foreign.reservation.id, decision: "confirm", comment: null, actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /доступно 40 шт/u.test(error.message),
  );
  const rejected = await repository.decideReservation({
    id: foreign.reservation.id, decision: "reject", comment: "свободно только 40", actor: storekeeper,
  });
  assert.equal(rejected.reservation.status, "rejected");
  assert.equal(rejected.reservation.decisionComment, "свободно только 40");

  const fix = { quantityPieces: 40, companyName: "ЗАО Металл", requestNumber: null, desiredShipmentDate: null, isUrgent: true, comment: "уменьшили" };
  await assert.rejects(
    repository.resubmitReservation({ id: foreign.reservation.id, resubmission: fix, actor: sales }),
    ProductWarehouseForbiddenError,
  );
  await assert.rejects(
    repository.resubmitReservation({ id: foreign.reservation.id, resubmission: { ...fix, quantityPieces: 41 }, actor: otherSales }),
    (error) => error instanceof ProductWarehouseConflictError && /только 40 шт/u.test(error.message),
  );
  const resubmitted = await repository.resubmitReservation({ id: foreign.reservation.id, resubmission: fix, actor: otherSales });
  assert.equal(resubmitted.previousDecisionComment, "свободно только 40");
  assert.deepEqual(
    [resubmitted.record.reservation.status, resubmitted.record.reservation.quantityPieces, resubmitted.record.reservation.isUrgent],
    ["pending", 40, true],
  );
  assert.equal(resubmitted.record.reservation.isResubmitted, true);
  assert.equal(resubmitted.record.reservation.decisionComment, "");
  await assert.rejects(
    repository.resubmitReservation({ id: foreign.reservation.id, resubmission: fix, actor: otherSales }),
    ProductWarehouseConflictError,
  );
  const second = await repository.decideReservation({
    id: foreign.reservation.id, decision: "confirm", comment: null, actor: storekeeper,
  });
  assert.equal(second.reservation.status, "confirmed");
  assert.equal(memory.items[0]?.reserved_pieces, 100);
});

test("«Подтвердить выбранные» confirms the ticked requests under the item locks and names a position that does not fit", async () => {
  const { memory, repository } = setup();
  const { item: first } = await repository.createItem({ item, stockPieces: 100, actor: otk });
  const { item: second } = await repository.createItem({ item: { ...item, releaseDate: "2026-12-02" }, stockPieces: 50, actor: otk });
  const [onSecond, onFirst] = (await repository.createReservations({
    request: request([{ itemId: second.id, quantityPieces: 50 }, { itemId: first.id, quantityPieces: 60 }]),
    actor: sales,
  })).records;
  const [competing] = (await repository.createReservations({
    request: request([{ itemId: first.id, quantityPieces: 60 }], "ЗАО Металл"), actor: otherSales,
  })).records;
  assert.ok(onSecond !== undefined && onFirst !== undefined && competing !== undefined);

  // The author does not confirm own requests in a batch either (п. 6.8); the error names the position.
  await assert.rejects(
    repository.confirmReservations({ ids: [onFirst.reservation.id], actor: sales }),
    (error) => error instanceof ProductWarehouseForbiddenError &&
      /^ШСУ-35, выпуск 01\.12\.2026: Свою заявку/u.test(error.message),
  );

  const confirmed = await repository.confirmReservations({
    ids: [onSecond.reservation.id, onFirst.reservation.id], actor: storekeeper,
  });
  // The answer keeps the order of the request; the locks follow the item order of every other change.
  assert.deepEqual(confirmed.map(({ reservation }) => [reservation.id, reservation.status, reservation.decidedByDisplayName]), [
    [onSecond.reservation.id, "confirmed", "Кладовщик"],
    [onFirst.reservation.id, "confirmed", "Кладовщик"],
  ]);
  assert.deepEqual(confirmed.map(({ requestedByUserId }) => requestedByUserId), ["user-sales", "user-sales"]);
  assert.deepEqual(memory.lockedItems.slice(-2), [first.id, second.id]);
  assert.deepEqual(memory.items.map(({ reserved_pieces }) => reserved_pieces), [60, 50]);

  // 40 are free on the first item now: the competing 60 do not fit.
  await assert.rejects(
    repository.confirmReservations({ ids: [competing.reservation.id], actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError &&
      /^ШСУ-35, выпуск 01\.12\.2026: Свободного остатка не хватает: доступно 40 шт/u.test(error.message),
  );
  await assert.rejects(
    repository.confirmReservations({ ids: [onFirst.reservation.id], actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /уже принято/u.test(error.message),
  );
  await assert.rejects(
    repository.confirmReservations({ ids: ["missing"], actor: storekeeper }),
    ProductWarehouseReservationNotFoundError,
  );
});

test("a batch checks every ticked request against what the earlier ones of the same batch already took", async () => {
  const { repository } = setup();
  const { item: created } = await repository.createItem({ item, stockPieces: 100, actor: otk });
  const lines = await Promise.all([sales, otherSales].map(async (actor) => (await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces: 60 }]), actor,
  })).records[0]?.reservation.id ?? ""));
  // Each request alone fits the 100 free pieces, both together do not.
  await assert.rejects(
    repository.confirmReservations({ ids: lines, actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /доступно 40 шт/u.test(error.message),
  );
});

test("a shortage names the request with its numbers; of two requests for one item the earlier takes the free stock", async () => {
  const memory = createMemoryPool();
  // Later rows get smaller ids, so only the time of sending can put the earlier request first.
  let id = 900;
  let minute = 0;
  const repository = createProductWarehouseRepository(memory.pool, {
    createId: () => `id-${String(id -= 1)}`,
    now: () => new Date(Date.UTC(2026, 11, 22, 8, minute += 1)),
  });
  const { item: created } = await repository.createItem({ item, stockPieces: 400, actor: otk });
  const send = async (quantityPieces: number) => (await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces }]), actor: sales,
  })).records[0]?.reservation.id ?? "";
  const earlier = await send(300);
  const later = await send(200);
  assert.ok(later < earlier);
  await assert.rejects(
    repository.confirmReservations({ ids: [later, earlier], actor: storekeeper }),
    (error) => {
      assert.ok(error instanceof ProductWarehouseShortageError);
      assert.deepEqual(error.shortage, { reservationId: later, quantityPieces: 200, availablePieces: 100 });
      assert.match(error.message, /^ШСУ-35, выпуск 01\.12\.2026: Свободного остатка не хватает: доступно 100 шт/u);
      return true;
    },
  );
});

test("a client shipment writes one document for several reservations, all or nothing, and lowers what is reserved", async () => {
  const { memory, repository } = setup();
  const { item: first } = await repository.createItem({ item, stockPieces: 500, actor: otk });
  const { item: second } = await repository.createItem({ item: { ...item, releaseDate: "2026-12-02" }, stockPieces: 200, actor: otk });
  const [onSecond, onFirst] = (await repository.createReservations({
    request: request([{ itemId: second.id, quantityPieces: 200 }, { itemId: first.id, quantityPieces: 450 }]),
    actor: sales,
  })).records.map(({ reservation }) => reservation.id);
  assert.ok(onSecond !== undefined && onFirst !== undefined);
  const document = { documentNumber: "ТН-205", documentDate: "2026-12-22" };

  // Only a confirmed reservation is shipped, and never above its remainder; the error names the position.
  await assert.rejects(
    repository.shipReservations({ shipment: { lines: [{ reservationId: onFirst, quantityPieces: 1 }], ...document }, actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /^ШСУ-35, выпуск 01\.12\.2026: Отгрузить можно только/u.test(error.message),
  );
  await repository.confirmReservations({ ids: [onSecond, onFirst], actor: storekeeper });
  await assert.rejects(
    repository.shipReservations({ shipment: { lines: [{ reservationId: onSecond, quantityPieces: 201 }], ...document }, actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /^ШСУ-35, выпуск 02\.12\.2026: .*200 шт/u.test(error.message),
  );
  assert.deepEqual(memory.items.map(({ reserved_pieces }) => reserved_pieces), [450, 200]);

  const shipped = await repository.shipReservations({
    shipment: {
      lines: [{ reservationId: onSecond, quantityPieces: 200 }, { reservationId: onFirst, quantityPieces: 380 }],
      ...document,
    },
    actor: storekeeper,
  });
  assert.deepEqual(
    shipped.map(({ record: { reservation }, movement }) =>
      [reservation.id, reservation.status, reservation.remainingPieces, movement.changePieces, movement.documentNumber]),
    [[onSecond, "closed", 0, -200, "ТН-205"], [onFirst, "partially_shipped", 70, -380, "ТН-205"]],
  );
  // The reserved quantity falls by what was actually shipped, together with the stock.
  assert.deepEqual(memory.items.map((entry) => [entry.stock_pieces, entry.reserved_pieces]), [[120, 70], [0, 0]]);
  assert.deepEqual(memory.lockedItems.slice(-2), [first.id, second.id]);
});

test("the storage location comes with the output and is changed by the warehouse without touching the rest", async () => {
  const { repository } = setup();
  const { item: created } = await repository.createItem({ item: { ...item, storageLocation: "Склад 1" }, stockPieces: 10, actor: otk });
  assert.equal(created.storageLocation, "Склад 1");
  const moved = await repository.moveItem({ id: created.id, storageLocation: "Навес 3", actor: storekeeper });
  assert.deepEqual([moved.before.storageLocation, moved.after.storageLocation], ["Склад 1", "Навес 3"]);
  assert.deepEqual([moved.after.stockPieces, moved.after.updatedByDisplayName], [10, "Кладовщик"]);
  const cleared = await repository.moveItem({ id: created.id, storageLocation: null, actor: storekeeper });
  assert.equal(cleared.after.storageLocation, "");
  const edited = await repository.updateItem({ id: created.id, item: { ...item, storageLocation: "Склад 2" }, actor: otk });
  assert.equal(edited.after.storageLocation, "Склад 2");
  await assert.rejects(
    repository.moveItem({ id: "missing", storageLocation: "Склад 1", actor: storekeeper }),
    ProductWarehouseItemNotFoundError,
  );
});

test("partial and full shipments lower the stock and the reservation and write the register", async () => {
  const { memory, repository } = setup();
  const { item: created } = await repository.createItem({ item, stockPieces: 6500, actor: otk });
  const [record] = (await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces: 6500 }]), actor: sales,
  })).records;
  assert.ok(record !== undefined);
  await assert.rejects(
    repository.shipReservation({ id: record.reservation.id, shipment: shipment(1), actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /подтверждённую/u.test(error.message),
  );
  await repository.decideReservation({ id: record.reservation.id, decision: "confirm", comment: null, actor: storekeeper });

  // The example of the regulation: 20 pallets paid, 16 fit into the truck.
  const partial = await repository.shipReservation({ id: record.reservation.id, shipment: shipment(5200), actor: storekeeper });
  assert.deepEqual(
    [partial.record.reservation.status, partial.record.reservation.shippedPieces, partial.record.reservation.remainingPieces],
    ["partially_shipped", 5200, 1300],
  );
  assert.deepEqual(
    [partial.movement.kind, partial.movement.changePieces, partial.movement.stockAfterPieces, partial.movement.reservationRemainingPieces],
    ["shipment", -5200, 1300, 1300],
  );
  assert.deepEqual(
    [partial.movement.companyName, partial.movement.documentNumber, partial.movement.documentDate],
    ["ООО «Огнеупор»", "ТН-101", "2026-12-09"],
  );
  assert.deepEqual([memory.items[0]?.stock_pieces, memory.items[0]?.reserved_pieces], [1300, 1300]);
  await assert.rejects(
    repository.shipReservation({ id: record.reservation.id, shipment: shipment(1301), actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /1300 шт/u.test(error.message),
  );

  const full = await repository.shipReservation({ id: record.reservation.id, shipment: shipment(1300), actor: storekeeper });
  assert.equal(full.record.reservation.status, "closed");
  assert.equal(full.record.reservation.closedByDisplayName, "Кладовщик");
  assert.deepEqual([memory.items[0]?.stock_pieces, memory.items[0]?.reserved_pieces], [0, 0]);
  await assert.rejects(
    repository.shipReservation({ id: record.reservation.id, shipment: shipment(1), actor: storekeeper }),
    ProductWarehouseConflictError,
  );
  assert.deepEqual(memory.movements.map(({ kind, change_pieces }) => [kind, change_pieces]), [
    ["receipt", 6500],
    ["shipment", -5200],
    ["shipment", -1300],
  ]);
});

test("a manager withdraws own requests at once; a confirmed reservation is cancelled only with the warehouse", async () => {
  const { memory, repository } = setup();
  const { item: created } = await repository.createItem({ item, stockPieces: 100, actor: otk });
  const [pending, confirmed] = (await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces: 10 }]), actor: sales,
  })).records.concat((await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces: 30 }]), actor: sales,
  })).records);
  assert.ok(pending !== undefined && confirmed !== undefined);
  await repository.decideReservation({ id: confirmed.reservation.id, decision: "confirm", comment: null, actor: storekeeper });

  await assert.rejects(
    repository.cancelReservation({ id: pending.reservation.id, comment: null, actor: otherSales }),
    ProductWarehouseForbiddenError,
  );
  const withdrawn = await repository.cancelReservation({ id: pending.reservation.id, comment: "клиент передумал", actor: sales });
  assert.equal(withdrawn.outcome, "withdrawn");
  assert.equal(withdrawn.record.reservation.status, "cancelled");
  await assert.rejects(repository.cancelReservation({ id: pending.reservation.id, comment: null, actor: sales }), ProductWarehouseConflictError);

  await assert.rejects(
    repository.decideCancellation({ id: confirmed.reservation.id, decision: "confirm", comment: null, actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /не запрошена/u.test(error.message),
  );
  const requested = await repository.cancelReservation({ id: confirmed.reservation.id, comment: "перенос", actor: sales });
  assert.equal(requested.outcome, "cancel_requested");
  assert.equal(requested.record.reservation.status, "confirmed");
  assert.equal(requested.record.reservation.cancelRequestComment, "перенос");
  assert.equal(memory.items[0]?.reserved_pieces, 30);
  await assert.rejects(repository.cancelReservation({ id: confirmed.reservation.id, comment: null, actor: sales }), ProductWarehouseConflictError);

  // The warehouse may refuse: the reservation keeps holding and the author may ask again.
  const declined = await repository.decideCancellation({
    id: confirmed.reservation.id, decision: "reject", comment: "машина уже загружена", actor: storekeeper,
  });
  assert.deepEqual(
    [declined.reservation.status, declined.reservation.cancelRequestedAt, declined.reservation.decisionComment],
    ["confirmed", null, "машина уже загружена"],
  );
  assert.equal(memory.items[0]?.reserved_pieces, 30);
  await repository.cancelReservation({ id: confirmed.reservation.id, comment: "всё же перенос", actor: sales });

  // Part was shipped before the cancellation: only the rest returns to the free stock.
  await repository.shipReservation({ id: confirmed.reservation.id, shipment: shipment(5), actor: storekeeper });
  const cancelled = await repository.decideCancellation({
    id: confirmed.reservation.id, decision: "confirm", comment: null, actor: storekeeper,
  });
  assert.equal(cancelled.reservation.status, "cancelled");
  assert.equal(cancelled.reservation.shippedPieces, 5);
  assert.equal(cancelled.requestedByUserId, "user-sales");
  assert.deepEqual([memory.items[0]?.stock_pieces, memory.items[0]?.reserved_pieces], [95, 0]);
});

test("corrections keep the stock above the reserved quantity; the identity of an item is frozen by open reservations", async () => {
  const { memory, repository } = setup();
  const { item: created } = await repository.createItem({ item, stockPieces: 100, actor: otk });
  const [record] = (await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces: 70 }]), actor: sales,
  })).records;
  assert.ok(record !== undefined);
  await repository.decideReservation({ id: record.reservation.id, decision: "confirm", comment: null, actor: storekeeper });

  await assert.rejects(
    repository.correctStock({ id: created.id, correction: { changePieces: -31, comment: "бой" }, actor: storekeeper }),
    (error) => error instanceof ProductWarehouseConflictError && /70 шт/u.test(error.message),
  );
  const corrected = await repository.correctStock({ id: created.id, correction: { changePieces: -30, comment: "бой при погрузке" }, actor: storekeeper });
  assert.equal(corrected.item.stockPieces, 70);
  assert.equal(corrected.item.availablePieces, 0);
  assert.deepEqual([corrected.movement.kind, corrected.movement.changePieces, corrected.movement.comment], ["correction", -30, "бой при погрузке"]);

  await assert.rejects(
    repository.updateItem({ id: created.id, item: { ...item, productBrand: "МКРП-45" }, actor: otk }),
    (error) => error instanceof ProductWarehouseConflictError && /Марку, норматив и дату выпуска/u.test(error.message),
  );
  const updated = await repository.updateItem({ id: created.id, item: { ...item, mechanicalDamage: "Сколы" }, actor: otk });
  assert.equal(updated.before.mechanicalDamage, "Нет");
  assert.equal(updated.after.mechanicalDamage, "Сколы");
  assert.equal(updated.after.stockPieces, 70);

  await repository.shipReservation({ id: record.reservation.id, shipment: shipment(70), actor: storekeeper });
  const renamed = await repository.updateItem({ id: created.id, item: { ...item, productBrand: "МКРП-45" }, actor: otk });
  assert.equal(renamed.after.productBrand, "МКРП-45");
  // The register keeps the position as it was at the moment of each operation.
  assert.deepEqual(memory.movements.map(({ product_brand }) => product_brand), ["ШСУ-35", "ШСУ-35", "ШСУ-35"]);
  await assert.rejects(
    repository.correctStock({ id: "missing", correction: { changePieces: 1, comment: "x" }, actor: otk }),
    ProductWarehouseItemNotFoundError,
  );
});

test("a sales manager sees only own reservations, their companies and their shipments", async () => {
  const { repository } = setup();
  const { item: created } = await repository.createItem({ item, stockPieces: 100, actor: otk });
  const [own] = (await repository.createReservations({ request: request([{ itemId: created.id, quantityPieces: 10 }]), actor: sales })).records;
  const [foreign] = (await repository.createReservations({
    request: request([{ itemId: created.id, quantityPieces: 20 }], "ЗАО Металл"), actor: otherSales,
  })).records;
  assert.ok(own !== undefined && foreign !== undefined);
  for (const record of [own, foreign]) {
    await repository.decideReservation({ id: record.reservation.id, decision: "confirm", comment: null, actor: storekeeper });
    await repository.shipReservation({ id: record.reservation.id, shipment: shipment(5), actor: storekeeper });
  }

  const ownView = await repository.read({ userId: sales.userId, dealsVisibility: "own" });
  assert.deepEqual(ownView.reservations.map(({ id }) => id), [own.reservation.id]);
  assert.deepEqual(ownView.companies.map(({ name }) => name), ["ООО «Огнеупор»"]);
  assert.deepEqual(ownView.movements.map(({ reservationId }) => reservationId), [own.reservation.id]);
  // The stock table itself is shared: the totals include every manager.
  assert.equal(ownView.items[0]?.reservedPieces, 20);

  const fullView = await repository.read({ userId: sales.userId, dealsVisibility: "all" });
  assert.equal(fullView.reservations.length, 2);
  assert.equal(fullView.companies.length, 2);
  assert.deepEqual(fullView.movements.map(({ kind }) => kind), ["shipment", "shipment", "receipt"]);
  assert.deepEqual(fullView.reservations.map(({ isOwn }) => isOwn), [false, true]);
});
