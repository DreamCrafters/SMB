import type { RowDataPacket } from "mysql2/promise";
import { warehouse1cNameKey } from "../contracts/warehouse1cComparison.js";
import type { DatabasePool } from "../db/pool.js";
import { toSqlDateTime } from "../db/sqlDateTime.js";
import type {
  Warehouse1cBrandRef,
  Warehouse1cExplicitMatch,
  Warehouse1cOperationalItem,
  Warehouse1cOperationalReservation,
} from "../domain/warehouse1cComparison.js";

/** Марки нет в Журнале марок или она уже в архиве. */
export class Warehouse1cBrandMatchBrandNotFoundError extends Error {
  constructor() {
    super("Марки уже нет в журнале. Обновите список.");
    this.name = "Warehouse1cBrandMatchBrandNotFoundError";
  }
}

/** Наименование 1С уже выбрано для другой марки. */
export class Warehouse1cBrandMatchTakenError extends Error {
  constructor(readonly brandName: string) {
    super(`Это наименование 1С уже сопоставлено с маркой «${brandName}».`);
    this.name = "Warehouse1cBrandMatchTakenError";
  }
}

type Actor = { userId: string; displayName: string };

export type Warehouse1cOperationalSnapshot = {
  items: Warehouse1cOperationalItem[];
  reservations: Warehouse1cOperationalReservation[];
};

export type Warehouse1cBrandMatchRepository = {
  /** Действующие марки Журнала марок; архивные в сопоставлении не участвуют. */
  listBrands: () => Promise<Warehouse1cBrandRef[]>;
  /** Явные записи журнала по действующим маркам. */
  listExplicitMatches: () => Promise<Warehouse1cExplicitMatch[]>;
  /**
   * Must run inside the same database transaction as the audit write. Сохраняет
   * явную пару марки; `null` — «не сопоставлено». `before` — прежняя явная запись
   * (`undefined`, если марка ещё не была в журнале).
   */
  setMatch: (input: {
    brandId: string;
    nomenclature: string | null;
    actor: Actor;
  }) => Promise<{ brand: Warehouse1cBrandRef; before: string | null | undefined; after: string | null }>;
  /** Оперативный учёт на момент `cutoff` (не включая его): остатки по реестру движений и брони. */
  readOperationalAt: (cutoff: Date) => Promise<Warehouse1cOperationalSnapshot>;
};

type BrandRow = RowDataPacket & { id: string; name: string };
type MatchRow = RowDataPacket & { brand_id: string; nomenclature: string | null };
type ItemRow = RowDataPacket & {
  id: string;
  product_brand: string;
  normative_document: string | null;
  release_date: Date | string;
  pieces_per_pallet: number | null;
  pallet_weight: string | number | null;
  stock_pieces: number | string;
};
type ReservationRow = RowDataPacket & {
  item_id: string;
  quantity_pieces: number | string;
  status: string;
  has_cancel_request: number | string;
  is_closed_before: number | string;
  shipped_pieces: number | string;
};

/**
 * Журнал сопоставлений и оперативный учёт читаются из базы самого экземпляра
 * (`pool`): в тестовой среде остатки 1С приходят из основной базы под read-only
 * пользователем, но журнал и склад у теста свои, поэтому писать сюда можно и
 * при `isReadOnly` у хранилища 1С.
 */
export function createWarehouse1cBrandMatchRepository(
  pool: DatabasePool,
  now: () => Date = () => new Date(),
): Warehouse1cBrandMatchRepository {
  async function listBrands() {
    const [rows] = await pool.query<BrandRow[]>(
      "select id, name from product_brands where deleted_at is null order by name, id",
    );
    return rows.map((row) => ({ id: row.id, name: row.name }));
  }

  return {
    listBrands,

    async listExplicitMatches() {
      const [rows] = await pool.query<MatchRow[]>(
        `select matches.brand_id, matches.nomenclature
        from warehouse_1c_brand_matches matches
        join product_brands brands on brands.id = matches.brand_id and brands.deleted_at is null`,
      );
      return rows.map((row) => ({ brandId: row.brand_id, nomenclature: row.nomenclature }));
    },

    async setMatch({ brandId, nomenclature, actor }) {
      const brands = await listBrands();
      const brand = brands.find((candidate) => candidate.id === brandId);
      if (brand === undefined) throw new Warehouse1cBrandMatchBrandNotFoundError();

      // Блокирует журнал: два администратора, выбирающие одно имя, получают один ответ.
      const [rows] = await pool.query<MatchRow[]>(
        "select brand_id, nomenclature from warehouse_1c_brand_matches for update",
      );
      const activeById = new Map(brands.map((candidate) => [candidate.id, candidate]));
      const key = nomenclature === null ? undefined : warehouse1cNameKey(nomenclature);
      for (const row of rows) {
        if (row.brand_id === brandId) continue;
        const owner = activeById.get(row.brand_id);
        if (owner === undefined) {
          // Марку убрали из журнала: её запись не должна держать наименование.
          if (key !== undefined && row.nomenclature !== null && warehouse1cNameKey(row.nomenclature) === key) {
            await pool.query("delete from warehouse_1c_brand_matches where brand_id = ?", [row.brand_id]);
          }
          continue;
        }
        if (key !== undefined && row.nomenclature !== null && warehouse1cNameKey(row.nomenclature) === key) {
          throw new Warehouse1cBrandMatchTakenError(owner.name);
        }
      }

      const previous = rows.find((row) => row.brand_id === brandId);
      try {
        await pool.query(
          `insert into warehouse_1c_brand_matches
            (brand_id, nomenclature, updated_by_user_id, updated_by_display_name, updated_at)
          values (?, ?, ?, ?, ?)
          on duplicate key update nomenclature = values(nomenclature),
            updated_by_user_id = values(updated_by_user_id),
            updated_by_display_name = values(updated_by_display_name),
            updated_at = values(updated_at)`,
          [brandId, nomenclature, actor.userId, actor.displayName, toSqlDateTime(now())],
        );
      } catch (error) {
        // Страховка уникального ключа БД, если запись появилась между чтением и вставкой.
        if (error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY") {
          throw new Warehouse1cBrandMatchTakenError("другой марки");
        }
        throw error;
      }
      return {
        brand,
        before: previous === undefined ? undefined : previous.nomenclature,
        after: nomenclature,
      };
    },

    async readOperationalAt(cutoff) {
      const boundary = toSqlDateTime(cutoff);
      // Остаток на дату — сумма движений до конца дня: реестр хранит каждое изменение.
      const [itemRows] = await pool.query<ItemRow[]>(
        `select items.id, items.product_brand, items.normative_document, items.release_date,
          items.pieces_per_pallet, items.pallet_weight, stock.stock_pieces
        from product_warehouse_items items
        join (
          select item_id, sum(change_pieces) as stock_pieces
          from product_warehouse_movements
          where created_at < ?
          group by item_id
          having sum(change_pieces) > 0
        ) stock on stock.item_id = items.id
        order by items.product_brand, items.release_date, items.id`,
        [boundary],
      );
      const [reservationRows] = await pool.query<ReservationRow[]>(
        `select reservations.item_id, reservations.quantity_pieces, reservations.status,
          reservations.cancel_requested_at is not null as has_cancel_request,
          coalesce(reservations.closed_at < ?, 0) as is_closed_before,
          coalesce(shipments.shipped_pieces, 0) as shipped_pieces
        from product_warehouse_reservations reservations
        left join (
          select reservation_id, -sum(change_pieces) as shipped_pieces
          from product_warehouse_movements
          where kind = 'shipment' and reservation_id is not null and created_at < ?
          group by reservation_id
        ) shipments on shipments.reservation_id = reservations.id
        where reservations.decided_at is not null and reservations.decided_at < ?`,
        [boundary, boundary, boundary],
      );
      return {
        items: itemRows.map((row) => ({
          id: row.id,
          productBrand: row.product_brand,
          normativeDocument: row.normative_document ?? "",
          releaseDate: toCalendarDate(row.release_date),
          piecesPerPallet: row.pieces_per_pallet === null ? null : Number(row.pieces_per_pallet),
          palletWeight: row.pallet_weight === null ? null : String(row.pallet_weight),
          stockPieces: Number(row.stock_pieces),
        })),
        reservations: reservationRows.map((row) => ({
          itemId: row.item_id,
          quantityPieces: Number(row.quantity_pieces),
          status: row.status,
          hasCancelRequest: Number(row.has_cancel_request) === 1,
          isClosedBefore: Number(row.is_closed_before) === 1,
          shippedPieces: Number(row.shipped_pieces),
        })),
      };
    },
  };
}

function toCalendarDate(value: Date | string) {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}
