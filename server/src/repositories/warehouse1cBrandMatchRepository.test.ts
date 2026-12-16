import assert from "node:assert/strict";
import test from "node:test";
import type { DatabasePool } from "../db/pool.js";
import {
  Warehouse1cBrandMatchBrandNotFoundError,
  Warehouse1cBrandMatchTakenError,
  createWarehouse1cBrandMatchRepository,
} from "./warehouse1cBrandMatchRepository.js";

const actor = { userId: "user-1", displayName: "Администратор" };

/** In-memory stand-in for the brand journal and the match table: it answers exactly the repository statements. */
function createMemoryPool(brands: Array<{ id: string; name: string; deleted: boolean }>) {
  const matches = new Map<string, { nomenclature: string | null; updatedBy: string }>();
  const queries: Array<{ sql: string; parameters: unknown[] }> = [];
  const operational = { items: [] as unknown[], reservations: [] as unknown[] };
  const pool = {
    async query(sql: string, parameters: unknown[] = []) {
      queries.push({ sql, parameters });
      const text = sql.replace(/\s+/gu, " ");
      if (/from product_brands where deleted_at is null/u.test(text)) {
        return [brands.filter((brand) => !brand.deleted).map(({ id, name }) => ({ id, name })), []];
      }
      if (/from warehouse_1c_brand_matches matches join product_brands/u.test(text)) {
        const active = new Set(brands.filter((brand) => !brand.deleted).map((brand) => brand.id));
        return [[...matches].filter(([id]) => active.has(id)).map(([brand_id, row]) => ({ brand_id, nomenclature: row.nomenclature })), []];
      }
      if (/select brand_id, nomenclature from warehouse_1c_brand_matches for update/u.test(text)) {
        return [[...matches].map(([brand_id, row]) => ({ brand_id, nomenclature: row.nomenclature })), []];
      }
      if (/delete from warehouse_1c_brand_matches where brand_id = \?/u.test(text)) {
        matches.delete(String(parameters[0]));
        return [{ affectedRows: 1 }, []];
      }
      if (/insert into warehouse_1c_brand_matches/u.test(text)) {
        const [brandId, nomenclature, userId] = parameters as [string, string | null, string];
        // The unique key of the table compares names without case, like utf8mb4_unicode_ci.
        const duplicate = nomenclature !== null && [...matches].some(([id, row]) =>
          id !== brandId && row.nomenclature?.toLowerCase() === nomenclature.toLowerCase());
        if (duplicate) throw Object.assign(new Error("duplicate"), { code: "ER_DUP_ENTRY" });
        matches.set(brandId, { nomenclature, updatedBy: userId });
        return [{ affectedRows: 1 }, []];
      }
      if (/from product_warehouse_items items join/u.test(text)) return [operational.items, []];
      if (/from product_warehouse_reservations reservations/u.test(text)) return [operational.reservations, []];
      throw new Error(`Unexpected statement: ${text}`);
    },
  } as unknown as DatabasePool;
  return { pool, matches, queries, operational };
}

const brands = [
  { id: "b1", name: "ША-8", deleted: false },
  { id: "b2", name: "ШБ-5", deleted: false },
  { id: "b3", name: "Старая", deleted: true },
];

test("an explicit match is saved per brand and reports what it replaced", async () => {
  const { pool, matches } = createMemoryPool(brands);
  const repository = createWarehouse1cBrandMatchRepository(pool, () => new Date("2026-12-16T09:00:00.000Z"));

  assert.deepEqual(await repository.setMatch({ brandId: "b1", nomenclature: "ША-8 (вес 1)", actor }), {
    brand: { id: "b1", name: "ША-8" },
    before: undefined,
    after: "ША-8 (вес 1)",
  });
  assert.deepEqual(await repository.setMatch({ brandId: "b1", nomenclature: null, actor }), {
    brand: { id: "b1", name: "ША-8" },
    before: "ША-8 (вес 1)",
    after: null,
  });
  // An explicit «not matched» is a row with null: it switches the automatic match of this brand off.
  assert.deepEqual(matches.get("b1"), { nomenclature: null, updatedBy: "user-1" });
  assert.deepEqual(await repository.listExplicitMatches(), [{ brandId: "b1", nomenclature: null }]);
});

test("a 1C name chosen for one brand is refused for another and names the owner", async () => {
  const { pool } = createMemoryPool(brands);
  const repository = createWarehouse1cBrandMatchRepository(pool);
  await repository.setMatch({ brandId: "b1", nomenclature: "ША-8", actor });

  await assert.rejects(
    repository.setMatch({ brandId: "b2", nomenclature: " ша-8", actor }),
    (error: unknown) => error instanceof Warehouse1cBrandMatchTakenError &&
      error.brandName === "ША-8" && /«ША-8»/u.test(error.message),
  );
  // The same brand may save its own name again, and «not matched» is never a conflict.
  await repository.setMatch({ brandId: "b1", nomenclature: "ША-8", actor });
  await repository.setMatch({ brandId: "b2", nomenclature: null, actor });
});

test("a database duplicate under a race is reported as taken", async () => {
  const { pool, matches } = createMemoryPool(brands);
  const original = pool.query.bind(pool);
  const racing = {
    async query(sql: string, parameters?: unknown[]) {
      // The other administrator's row appears after the lock read but before the insert.
      if (/insert into warehouse_1c_brand_matches/u.test(sql)) {
        matches.set("b1", { nomenclature: "ША-8", updatedBy: "other" });
      }
      return original(sql, parameters);
    },
  } as unknown as DatabasePool;
  await assert.rejects(
    createWarehouse1cBrandMatchRepository(racing).setMatch({ brandId: "b2", nomenclature: "ША-8", actor }),
    Warehouse1cBrandMatchTakenError,
  );
});

test("an unknown or archived brand cannot be matched, and an archived brand does not hold a name", async () => {
  const { pool, matches } = createMemoryPool(brands);
  const repository = createWarehouse1cBrandMatchRepository(pool);

  await assert.rejects(repository.setMatch({ brandId: "b3", nomenclature: "ША-8", actor }), Warehouse1cBrandMatchBrandNotFoundError);
  await assert.rejects(repository.setMatch({ brandId: "nope", nomenclature: null, actor }), Warehouse1cBrandMatchBrandNotFoundError);

  // The brand was archived after it took the name: the stale row is dropped and the name is free again.
  matches.set("b3", { nomenclature: "Старая марка", updatedBy: "x" });
  await repository.setMatch({ brandId: "b1", nomenclature: "Старая марка", actor });
  assert.equal(matches.has("b3"), false);
  assert.equal(matches.get("b1")?.nomenclature, "Старая марка");
  // Archived brands are not part of the journal.
  assert.deepEqual(await repository.listBrands(), [{ id: "b1", name: "ША-8" }, { id: "b2", name: "ШБ-5" }]);
  assert.deepEqual(await repository.listExplicitMatches(), [{ brandId: "b1", nomenclature: "Старая марка" }]);
});

test("the operational snapshot is cut at the given moment and maps rows to numbers and tonnes strings", async () => {
  const { pool, queries, operational } = createMemoryPool(brands);
  operational.items = [{
    id: "i1", product_brand: "ША-8", normative_document: null, release_date: new Date("2026-12-01T00:00:00.000Z"),
    pieces_per_pallet: 100, pallet_weight: "1.280", stock_pieces: "1000",
  }, {
    id: "i2", product_brand: "ШБ-5", normative_document: "ГОСТ", release_date: "2026-11-20",
    pieces_per_pallet: null, pallet_weight: null, stock_pieces: 5,
  }];
  operational.reservations = [{
    item_id: "i1", quantity_pieces: 300, status: "partially_shipped", has_cancel_request: 0, is_closed_before: "0", shipped_pieces: "100",
  }, {
    item_id: "i1", quantity_pieces: 50, status: "cancelled", has_cancel_request: 1, is_closed_before: 1, shipped_pieces: 0,
  }];
  const snapshot = await createWarehouse1cBrandMatchRepository(pool)
    .readOperationalAt(new Date("2026-12-15T21:00:00.000Z"));

  assert.deepEqual(snapshot.items, [
    { id: "i1", productBrand: "ША-8", normativeDocument: "", releaseDate: "2026-12-01", piecesPerPallet: 100, palletWeight: "1.280", stockPieces: 1000 },
    { id: "i2", productBrand: "ШБ-5", normativeDocument: "ГОСТ", releaseDate: "2026-11-20", piecesPerPallet: null, palletWeight: null, stockPieces: 5 },
  ]);
  assert.deepEqual(snapshot.reservations, [
    { itemId: "i1", quantityPieces: 300, status: "partially_shipped", hasCancelRequest: false, isClosedBefore: false, shippedPieces: 100 },
    { itemId: "i1", quantityPieces: 50, status: "cancelled", hasCancelRequest: true, isClosedBefore: true, shippedPieces: 0 },
  ]);
  // Stock is the sum of the movement register before the cut, and every filter uses the same cut.
  assert.match(queries[0]?.sql ?? "", /sum\(change_pieces\)[\s\S]*created_at < \?[\s\S]*having sum\(change_pieces\) > 0/u);
  assert.deepEqual(queries[0]?.parameters, ["2026-12-15 21:00:00.000"]);
  assert.match(queries[1]?.sql ?? "", /kind = 'shipment'[\s\S]*decided_at < \?/u);
  assert.deepEqual(queries[1]?.parameters, ["2026-12-15 21:00:00.000", "2026-12-15 21:00:00.000", "2026-12-15 21:00:00.000"]);
});
