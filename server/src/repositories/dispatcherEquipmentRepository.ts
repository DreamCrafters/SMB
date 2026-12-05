import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  dispatcherEquipmentKey,
  type DispatcherEquipmentItem,
} from "../contracts/dispatcherEquipment.js";
import type { DatabasePool } from "../db/pool.js";
import { toSqlDateTime } from "../db/sqlDateTime.js";

export class DispatcherEquipmentAlreadyExistsError extends Error {
  constructor() {
    super("Такое оборудование уже есть в списке.");
    this.name = "DispatcherEquipmentAlreadyExistsError";
  }
}

export class DispatcherEquipmentPlacementError extends Error {
  constructor() {
    super("Позиции, после которой нужно поставить оборудование, уже нет в списке. Обновите список.");
    this.name = "DispatcherEquipmentPlacementError";
  }
}

type Actor = { userId: string; displayName: string };

export type DispatcherEquipmentRepository = {
  /** Действующие позиции в порядке анкеты. */
  list: () => Promise<DispatcherEquipmentItem[]>;
  /**
   * Must run inside the same database transaction as the audit write. Убранная
   * раньше позиция с тем же названием возвращается на выбранное место.
   */
  add: (input: { name: string; afterId?: string | null; actor: Actor }) => Promise<DispatcherEquipmentItem>;
  /** Must run inside the same database transaction as the audit write; `undefined` when the item is already gone. */
  remove: (input: { id: string; actor: Actor }) => Promise<DispatcherEquipmentItem | undefined>;
  /** Были ли у экземпляра позиции вообще, включая убранные. */
  hasAnyRows: () => Promise<boolean>;
  /**
   * Первый список экземпляра. Если в таблице уже есть строки (в том числе
   * убранные), ничего не делает: список дальше ведут на сайте.
   */
  importInitial: (input: { names: readonly string[]; actor: Actor }) => Promise<{ imported: number }>;
};

type EquipmentRow = RowDataPacket & {
  id: string;
  name: string;
  sort_order: number;
  added_at: Date | string;
  added_by_display_name: string | null;
};

// The current name of the account wins; the stored one covers test sessions without an account row.
const equipmentSelect = `select equipment.id, equipment.name, equipment.sort_order, equipment.added_at,
    coalesce(users.display_name, equipment.added_by_display_name) as added_by_display_name
  from dispatcher_equipment equipment
  left join app_users users on users.id = equipment.added_by_user_id`;

export function createDispatcherEquipmentRepository(
  pool: DatabasePool,
  now: () => Date = () => new Date(),
): DispatcherEquipmentRepository {
  async function read(id: string) {
    const [rows] = await pool.query<EquipmentRow[]>(`${equipmentSelect} where equipment.id = ?`, [id]);
    return rows[0] === undefined ? undefined : toItem(rows[0]);
  }

  /** Renumbers the active list 1..n in the given order, touching only rows whose position changed. */
  async function writeOrder(ids: readonly string[], current: ReadonlyMap<string, number>) {
    for (const [index, id] of ids.entries()) {
      const sortOrder = index + 1;
      if (current.get(id) === sortOrder) continue;
      await pool.query("update dispatcher_equipment set sort_order = ? where id = ?", [sortOrder, id]);
    }
  }

  return {
    async list() {
      const [rows] = await pool.query<EquipmentRow[]>(
        `${equipmentSelect} where equipment.removed_at is null order by equipment.sort_order, equipment.name`,
      );
      return rows.map(toItem);
    },

    async add({ name, afterId, actor }) {
      const key = dispatcherEquipmentKey(name);
      // Locks the active list: two administrators adding at once get one consistent order.
      const [activeRows] = await pool.query<(RowDataPacket & { id: string; sort_order: number })[]>(
        `select id, sort_order from dispatcher_equipment
          where removed_at is null order by sort_order, name for update`,
      );
      const [sameNameRows] = await pool.query<(RowDataPacket & { id: string; removed_at: Date | string | null })[]>(
        "select id, removed_at from dispatcher_equipment where name_key = ? for update",
        [key],
      );
      const sameName = sameNameRows[0];
      if (sameName !== undefined && sameName.removed_at === null) {
        throw new DispatcherEquipmentAlreadyExistsError();
      }

      const order = activeRows.map((row) => row.id);
      const position = afterId === undefined
        ? order.length
        : afterId === null
          ? 0
          : order.indexOf(afterId) + 1;
      if (position === 0 && afterId !== null && afterId !== undefined) {
        throw new DispatcherEquipmentPlacementError();
      }

      const addedAt = toSqlDateTime(now());
      let id: string;
      if (sameName === undefined) {
        id = randomUUID();
        try {
          await pool.query(
            `insert into dispatcher_equipment
              (id, name, name_key, sort_order, added_by_user_id, added_by_display_name, added_at)
            values (?, ?, ?, ?, ?, ?, ?)`,
            [id, name, key, position + 1, actor.userId, actor.displayName, addedAt],
          );
        } catch (error) {
          if (isDuplicateEntryError(error)) throw new DispatcherEquipmentAlreadyExistsError();
          throw error;
        }
      } else {
        id = sameName.id;
        await pool.query(
          `update dispatcher_equipment
            set name = ?, removed_at = null, removed_by_user_id = null,
                added_by_user_id = ?, added_by_display_name = ?, added_at = ?, sort_order = ?
            where id = ?`,
          [name, actor.userId, actor.displayName, addedAt, position + 1, id],
        );
      }

      await writeOrder(
        [...order.slice(0, position), id, ...order.slice(position)],
        new Map([...activeRows.map((row) => [row.id, Number(row.sort_order)] as const), [id, position + 1]]),
      );
      const added = await read(id);
      if (added === undefined) throw new Error("The added dispatcher equipment is missing.");
      return added;
    },

    async remove({ id, actor }) {
      const item = await read(id);
      if (item === undefined) return undefined;
      const [result] = await pool.query<ResultSetHeader>(
        `update dispatcher_equipment set removed_at = ?, removed_by_user_id = ?
          where id = ? and removed_at is null`,
        [toSqlDateTime(now()), actor.userId, id],
      );
      // Already removed (or concurrently removed): nothing was changed by this request.
      return result.affectedRows === 0 ? undefined : item;
    },

    async hasAnyRows() {
      const [rows] = await pool.query<RowDataPacket[]>("select 1 from dispatcher_equipment limit 1");
      return rows.length > 0;
    },

    async importInitial({ names, actor }) {
      const [existing] = await pool.query<RowDataPacket[]>(
        "select 1 from dispatcher_equipment limit 1 for update",
      );
      if (existing.length > 0) return { imported: 0 };
      const addedAt = toSqlDateTime(now());
      for (const [index, name] of names.entries()) {
        await pool.query(
          `insert into dispatcher_equipment
            (id, name, name_key, sort_order, added_by_user_id, added_by_display_name, added_at)
          values (?, ?, ?, ?, ?, ?, ?)`,
          [randomUUID(), name, dispatcherEquipmentKey(name), index + 1, actor.userId, actor.displayName, addedAt],
        );
      }
      return { imported: names.length };
    },
  };
}

function toItem(row: EquipmentRow): DispatcherEquipmentItem {
  return {
    id: row.id,
    name: row.name,
    addedByDisplayName: row.added_by_display_name ?? "",
    addedAt: row.added_at instanceof Date ? row.added_at.toISOString() : String(row.added_at),
  };
}

function isDuplicateEntryError(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY";
}
