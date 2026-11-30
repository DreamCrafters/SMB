import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { incidentLocationKey } from "../contracts/incidentLocations.js";
import type { DatabasePool } from "../db/pool.js";
import { toSqlDateTime } from "../db/sqlDateTime.js";
import type { SiteIncidentLocation } from "../domain/incidentLocations.js";

export class IncidentLocationAlreadyExistsError extends Error {
  constructor() {
    super("Такое место уже есть в списке.");
    this.name = "IncidentLocationAlreadyExistsError";
  }
}

export type IncidentLocationsRepository = {
  list: () => Promise<SiteIncidentLocation[]>;
  /** Must run inside the same database transaction as the audit write. */
  create: (input: {
    name: string;
    addedByUserId: string;
    addedByDisplayName: string;
  }) => Promise<SiteIncidentLocation>;
  /** Must run inside the same database transaction as the audit write; `undefined` when the place is already gone. */
  delete: (id: string) => Promise<SiteIncidentLocation | undefined>;
};

type LocationRow = RowDataPacket & {
  id: string;
  name: string;
  created_at: Date | string;
  added_by_display_name: string | null;
};

// The current name of the account wins; the stored one covers test sessions without an account row.
const locationSelect = `select locations.id, locations.name, locations.created_at,
    coalesce(users.display_name, locations.created_by_display_name) as added_by_display_name
  from dispatcher_incident_locations locations
  left join app_users users on users.id = locations.created_by_user_id`;

export function createIncidentLocationsRepository(
  pool: DatabasePool,
  now: () => Date = () => new Date(),
): IncidentLocationsRepository {
  async function read(id: string) {
    const [rows] = await pool.query<LocationRow[]>(`${locationSelect} where locations.id = ?`, [id]);
    return rows[0] === undefined ? undefined : toLocation(rows[0]);
  }

  return {
    async list() {
      const [rows] = await pool.query<LocationRow[]>(`${locationSelect} order by locations.name`);
      return rows.map(toLocation);
    },

    async create({ name, addedByUserId, addedByDisplayName }) {
      const id = randomUUID();
      try {
        await pool.query(
          `insert into dispatcher_incident_locations
            (id, name, name_key, created_by_user_id, created_by_display_name, created_at)
          values (?, ?, ?, ?, ?, ?)`,
          [id, name, incidentLocationKey(name), addedByUserId, addedByDisplayName, toSqlDateTime(now())],
        );
      } catch (error) {
        if (isDuplicateEntryError(error)) throw new IncidentLocationAlreadyExistsError();
        throw error;
      }
      const created = await read(id);
      if (created === undefined) throw new Error("The added incident location is missing.");
      return created;
    },

    async delete(id) {
      const location = await read(id);
      if (location === undefined) return undefined;
      const [result] = await pool.query<ResultSetHeader>(
        "delete from dispatcher_incident_locations where id = ?",
        [id],
      );
      // A concurrent removal already took it: nothing was deleted by this request.
      return result.affectedRows === 0 ? undefined : location;
    },
  };
}

function toLocation(row: LocationRow): SiteIncidentLocation {
  return {
    source: "site",
    id: row.id,
    name: row.name,
    addedByDisplayName: row.added_by_display_name ?? "",
    addedAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

function isDuplicateEntryError(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ER_DUP_ENTRY";
}
