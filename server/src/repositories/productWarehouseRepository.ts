import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import {
  productWarehouseCompanyKey,
  productWarehouseLimits,
  productWarehouseNavigationItem,
  productWarehouseRoleCapabilities,
  readProductWarehouseDecimal,
  type ProductWarehouseBrandOption,
  type ProductWarehouseChamotte,
  type ProductWarehouseCompany,
  type ProductWarehouseDamage,
  type ProductWarehouseDealsVisibility,
  type ProductWarehouseDecision,
  type ProductWarehouseItem,
  type ProductWarehouseMovement,
  type ProductWarehouseMovementKind,
  type ProductWarehouseReservation,
  type ProductWarehouseReservationStatus,
  type ProductWarehouseShortage,
  type ValidatedProductWarehouseClientShipment,
  type ValidatedProductWarehouseCorrection,
  type ValidatedProductWarehouseItem,
  type ValidatedProductWarehouseReservationRequest,
  type ValidatedProductWarehouseResubmission,
  type ValidatedProductWarehouseShipment,
} from "../contracts/productWarehouse.js";
import type { DatabasePool } from "../db/pool.js";
import { toSqlDateTime } from "../db/sqlDateTime.js";

/** Позиции нет (не существовала или ссылка устарела). */
export class ProductWarehouseItemNotFoundError extends Error {
  constructor() {
    super("Позиции нет на складе. Обновите список.");
    this.name = "ProductWarehouseItemNotFoundError";
  }
}

/** Брони нет. */
export class ProductWarehouseReservationNotFoundError extends Error {
  constructor() {
    super("Бронь не найдена. Обновите список.");
    this.name = "ProductWarehouseReservationNotFoundError";
  }
}

/** Действие не подходит текущему состоянию записи — её успели изменить. */
export class ProductWarehouseConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductWarehouseConflictError";
  }
}

/** Свободного остатка не хватает на подтверждаемую заявку: склад отклоняет её с комментарием. */
export class ProductWarehouseShortageError extends ProductWarehouseConflictError {
  constructor(readonly shortage: ProductWarehouseShortage) {
    super(`Свободного остатка не хватает: доступно ${shortage.availablePieces} шт. Отклоните заявку с комментарием.`);
    this.name = "ProductWarehouseShortageError";
  }
}

/** Исправить, отозвать или отменить можно только свою заявку. */
export class ProductWarehouseForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductWarehouseForbiddenError";
  }
}

export type ProductWarehouseActor = { userId: string; displayName: string };

export type ProductWarehouseViewer = {
  userId: string;
  dealsVisibility: ProductWarehouseDealsVisibility;
};

export type ProductWarehouseSnapshot = {
  items: ProductWarehouseItem[];
  reservations: ProductWarehouseReservation[];
  companies: ProductWarehouseCompany[];
  movements: ProductWarehouseMovement[];
};

/** Бронь глазами исполнителя действия и автор заявки — адресат уведомления. */
export type ProductWarehouseReservationRecord = {
  reservation: ProductWarehouseReservation;
  requestedByUserId: string;
};

export type ProductWarehouseShipmentRecord = {
  record: ProductWarehouseReservationRecord;
  movement: ProductWarehouseMovement;
};

export type ProductWarehouseRepository = {
  /** Позиции, брони (свежие сверху), компании и реестр «Движение по складу». */
  read: (viewer: ProductWarehouseViewer) => Promise<ProductWarehouseSnapshot>;
  /** Марки Журнала марок с нормативом — для заполнения позиции. */
  listBrandOptions: () => Promise<ProductWarehouseBrandOption[]>;
  /** Активные пользователи, чья должность открывает раздел и подтверждает брони (склад). */
  listWarehouseUserIds: () => Promise<string[]>;
  /** Must run inside the same database transaction as the audit write; выпуск ОТК — строка «Поступление». */
  createItem: (input: {
    item: ValidatedProductWarehouseItem;
    stockPieces: number;
    actor: ProductWarehouseActor;
  }) => Promise<{ item: ProductWarehouseItem; movement: ProductWarehouseMovement }>;
  /**
   * Must run inside the same database transaction as the audit write. Меняет
   * характеристики; марку, норматив и дату выпуска — только без действующих заявок.
   */
  updateItem: (input: {
    id: string;
    item: ValidatedProductWarehouseItem;
    actor: ProductWarehouseActor;
  }) => Promise<{ before: ProductWarehouseItem; after: ProductWarehouseItem }>;
  /** Must run inside the same database transaction as the audit write; место хранения меняет и склад (задача 163). */
  moveItem: (input: {
    id: string;
    storageLocation: string | null;
    actor: ProductWarehouseActor;
  }) => Promise<{ before: ProductWarehouseItem; after: ProductWarehouseItem }>;
  /** Must run inside the same database transaction as the audit write; остаток не меньше забронированного. */
  correctStock: (input: {
    id: string;
    correction: ValidatedProductWarehouseCorrection;
    actor: ProductWarehouseActor;
  }) => Promise<{ item: ProductWarehouseItem; movement: ProductWarehouseMovement }>;
  /**
   * Must run inside the same database transaction as the audit write. Каждая
   * строка заявки — отдельная бронь «На подтверждении», не больше доступного;
   * компания находится по названию без учёта регистра или добавляется в список.
   */
  createReservations: (input: {
    request: ValidatedProductWarehouseReservationRequest;
    actor: ProductWarehouseActor;
  }) => Promise<{ records: ProductWarehouseReservationRecord[]; isNewCompany: boolean }>;
  /** Must run inside the same database transaction as the audit write; своя отклонённая заявка снова уходит складу. */
  resubmitReservation: (input: {
    id: string;
    resubmission: ValidatedProductWarehouseResubmission;
    actor: ProductWarehouseActor;
  }) => Promise<{ previousDecisionComment: string; record: ProductWarehouseReservationRecord; isNewCompany: boolean }>;
  /**
   * Must run inside the same database transaction as the audit write. Своя
   * заявка на подтверждении или отклонённая отзывается сразу; отмену
   * подтверждённой брони подтверждает склад (п. 7.4 Положения).
   */
  cancelReservation: (input: {
    id: string;
    comment: string | null;
    actor: ProductWarehouseActor;
  }) => Promise<{ record: ProductWarehouseReservationRecord; outcome: "withdrawn" | "cancel_requested" }>;
  /**
   * Must run inside the same database transaction as the audit write; только
   * заявка на подтверждении и только чужая (п. 6.8 Положения: подтверждает склад).
   */
  decideReservation: (input: {
    id: string;
    decision: ProductWarehouseDecision;
    comment: string | null;
    actor: ProductWarehouseActor;
  }) => Promise<ProductWarehouseReservationRecord>;
  /**
   * Must run inside the same database transaction as the audit writes.
   * «Подтвердить выбранные»: те же правила, что у решения по одной заявке, для
   * каждой отмеченной; первая неподходящая отменяет всё (ошибка называет позицию).
   */
  confirmReservations: (input: {
    ids: readonly string[];
    actor: ProductWarehouseActor;
  }) => Promise<ProductWarehouseReservationRecord[]>;
  /**
   * Must run inside the same database transaction as the audit write. Решение
   * склада по запросу отмены: подтверждение возвращает неотгруженное в доступный
   * остаток, отказ (комментарий обязателен) оставляет бронь действующей.
   */
  decideCancellation: (input: {
    id: string;
    decision: ProductWarehouseDecision;
    comment: string | null;
    actor: ProductWarehouseActor;
  }) => Promise<ProductWarehouseReservationRecord>;
  /**
   * Must run inside the same database transaction as the audit write. Полная
   * или частичная отгрузка подтверждённой брони: остаток и забронированное
   * уменьшаются на отгруженное, в реестр пишется строка «Отгрузка».
   */
  shipReservation: (input: {
    id: string;
    shipment: ValidatedProductWarehouseShipment;
    actor: ProductWarehouseActor;
  }) => Promise<ProductWarehouseShipmentRecord>;
  /**
   * Must run inside the same database transaction as the audit writes. Отгрузка
   * нескольких броней по одному документу: те же правила для каждой, первая
   * неподходящая отменяет всё (ошибка называет позицию).
   */
  shipReservations: (input: {
    shipment: ValidatedProductWarehouseClientShipment;
    actor: ProductWarehouseActor;
  }) => Promise<ProductWarehouseShipmentRecord[]>;
};

type ItemRow = RowDataPacket & {
  id: string;
  product_brand: string;
  normative_document: string | null;
  stock_pieces: number | string;
  reserved_pieces: number | string;
  pending_pieces: number | string | null;
  release_date: Date | string;
  chamotte: string | null;
  mechanical_damage: string;
  has_meltdowns: number | boolean;
  mechanical_strength: string | number | null;
  pieces_per_pallet: number | string | null;
  pallet_weight: string | number | null;
  storage_location: string | null;
  created_by_display_name: string;
  created_at: Date | string;
  updated_by_display_name: string;
  updated_at: Date | string;
};

type ReservationRow = RowDataPacket & {
  id: string;
  item_id: string;
  company_id: string;
  company_name: string;
  product_brand: string;
  normative_document: string | null;
  release_date: Date | string;
  quantity_pieces: number | string;
  shipped_pieces: number | string;
  status: string;
  request_number: string | null;
  desired_shipment_date: Date | string | null;
  is_urgent: number | boolean;
  comment: string | null;
  requested_by_user_id: string;
  requested_by_display_name: string;
  requested_at: Date | string;
  submitted_at: Date | string;
  resubmitted_at: Date | string | null;
  decided_by_display_name: string | null;
  decided_at: Date | string | null;
  decision_comment: string | null;
  cancel_requested_by_display_name: string | null;
  cancel_requested_at: Date | string | null;
  cancel_request_comment: string | null;
  closed_by_display_name: string | null;
  closed_at: Date | string | null;
};

type MovementRow = RowDataPacket & {
  id: string;
  item_id: string;
  kind: string;
  change_pieces: number | string;
  stock_after_pieces: number | string;
  reservation_id: string | null;
  company_name: string | null;
  reservation_remaining_pieces: number | string | null;
  document_number: string | null;
  document_date: Date | string | null;
  comment: string | null;
  product_brand: string;
  normative_document: string | null;
  release_date: Date | string;
  created_by_display_name: string;
  created_at: Date | string;
};

/** Заявки на подтверждении — для показа; решения опираются только на счётчик позиции. */
const itemSelect = `select items.id, items.product_brand, items.normative_document, items.stock_pieces,
    items.reserved_pieces, items.release_date, items.chamotte, items.mechanical_damage,
    items.has_meltdowns, items.mechanical_strength, items.pieces_per_pallet, items.pallet_weight,
    items.storage_location,
    items.created_by_display_name, items.created_at, items.updated_by_display_name, items.updated_at,
    (select coalesce(sum(reservations.quantity_pieces), 0) from product_warehouse_reservations reservations
      where reservations.item_id = items.id and reservations.status = 'pending') as pending_pieces
  from product_warehouse_items items`;

const reservationSelect = `select reservations.id, reservations.item_id, reservations.company_id,
    companies.name as company_name, items.product_brand, items.normative_document, items.release_date,
    reservations.quantity_pieces, reservations.shipped_pieces, reservations.status,
    reservations.request_number, reservations.desired_shipment_date, reservations.is_urgent,
    reservations.comment, reservations.requested_by_user_id, reservations.requested_by_display_name,
    reservations.requested_at, reservations.submitted_at, reservations.resubmitted_at,
    reservations.decided_by_display_name, reservations.decided_at, reservations.decision_comment,
    reservations.cancel_requested_by_display_name, reservations.cancel_requested_at,
    reservations.cancel_request_comment, reservations.closed_by_display_name, reservations.closed_at
  from product_warehouse_reservations reservations
  join product_warehouse_items items on items.id = reservations.item_id
  join product_warehouse_companies companies on companies.id = reservations.company_id`;

const movementSelect = `select movements.id, movements.item_id, movements.kind, movements.change_pieces,
    movements.stock_after_pieces, movements.reservation_id, companies.name as company_name,
    movements.reservation_remaining_pieces, movements.document_number, movements.document_date,
    movements.comment, movements.product_brand, movements.normative_document, movements.release_date,
    movements.created_by_display_name, movements.created_at
  from product_warehouse_movements movements
  left join product_warehouse_companies companies on companies.id = movements.company_id`;

type LockedItem = {
  id: string;
  stockPieces: number;
  reservedPieces: number;
  productBrand: string;
  normativeDocument: string | null;
  releaseDate: string;
};

type LockedReservation = {
  id: string;
  item: LockedItem;
  companyId: string;
  status: ProductWarehouseReservationStatus;
  quantityPieces: number;
  shippedPieces: number;
  requestedByUserId: string;
  cancelRequestedAt: Date | string | null;
  decisionComment: string;
};

export function createProductWarehouseRepository(
  pool: DatabasePool,
  {
    createId = randomUUID,
    now = () => new Date(),
  }: { createId?: () => string; now?: () => Date } = {},
): ProductWarehouseRepository {
  async function readItem(id: string) {
    const [rows] = await pool.query<ItemRow[]>(`${itemSelect} where items.id = ?`, [id]);
    if (rows[0] === undefined) throw new ProductWarehouseItemNotFoundError();
    return toItem(rows[0]);
  }

  async function readRecord(id: string, viewerUserId: string): Promise<ProductWarehouseReservationRecord> {
    const [rows] = await pool.query<ReservationRow[]>(`${reservationSelect} where reservations.id = ?`, [id]);
    const row = rows[0];
    if (row === undefined) throw new ProductWarehouseReservationNotFoundError();
    return { reservation: toReservation(row, viewerUserId), requestedByUserId: row.requested_by_user_id };
  }

  async function readMovement(id: string) {
    const [rows] = await pool.query<MovementRow[]>(`${movementSelect} where movements.id = ?`, [id]);
    if (rows[0] === undefined) throw new Error("The recorded warehouse movement is missing.");
    return toMovement(rows[0]);
  }

  /**
   * Locks the item row. Every change of stock or reservations takes this lock
   * first, and the reserved counter lives in the same row, so a locking read
   * always sees the latest committed quantities (no stale transaction snapshot).
   */
  async function lockItem(id: string): Promise<LockedItem> {
    const [rows] = await pool.query<(RowDataPacket & {
      id: string;
      stock_pieces: number | string;
      reserved_pieces: number | string;
      product_brand: string;
      normative_document: string | null;
      release_date: Date | string;
    })[]>(
      `select id, stock_pieces, reserved_pieces, product_brand, normative_document, release_date
        from product_warehouse_items where id = ? for update`,
      [id],
    );
    const row = rows[0];
    if (row === undefined) throw new ProductWarehouseItemNotFoundError();
    return {
      id: row.id,
      stockPieces: Number(row.stock_pieces),
      reservedPieces: Number(row.reserved_pieces),
      productBrand: row.product_brand,
      normativeDocument: row.normative_document,
      releaseDate: toCalendarDate(row.release_date),
    };
  }

  /** Locks a reservation after its item (one lock order for every request). */
  async function lockReservation(id: string): Promise<LockedReservation> {
    // The item of a reservation never changes, so a plain read is enough to find it.
    const [itemRows] = await pool.query<(RowDataPacket & { item_id: string })[]>(
      "select item_id from product_warehouse_reservations where id = ?",
      [id],
    );
    const itemId = itemRows[0]?.item_id;
    if (itemId === undefined) throw new ProductWarehouseReservationNotFoundError();
    const item = await lockItem(itemId);
    const [rows] = await pool.query<(RowDataPacket & {
      company_id: string;
      status: string;
      quantity_pieces: number | string;
      shipped_pieces: number | string;
      requested_by_user_id: string;
      cancel_requested_at: Date | string | null;
      decision_comment: string | null;
    })[]>(
      `select company_id, status, quantity_pieces, shipped_pieces, requested_by_user_id, cancel_requested_at,
          decision_comment
        from product_warehouse_reservations where id = ? for update`,
      [id],
    );
    const row = rows[0];
    if (row === undefined) throw new ProductWarehouseReservationNotFoundError();
    return {
      id,
      item,
      companyId: row.company_id,
      status: row.status as ProductWarehouseReservationStatus,
      quantityPieces: Number(row.quantity_pieces),
      shippedPieces: Number(row.shipped_pieces),
      requestedByUserId: row.requested_by_user_id,
      cancelRequestedAt: row.cancel_requested_at,
      decisionComment: row.decision_comment ?? "",
    };
  }

  /**
   * Решение склада по заявке, уже заблокированной вместе с позицией: только
   * заявка на подтверждении и только чужая (п. 6.8 Положения); подтверждение
   * берёт количество из свободного остатка, прочитанного под блокировкой.
   */
  async function decideLockedReservation(
    locked: LockedReservation,
    decision: ProductWarehouseDecision,
    comment: string | null,
    actor: ProductWarehouseActor,
  ) {
    if (locked.status !== "pending") {
      throw new ProductWarehouseConflictError("Решение по этой заявке уже принято. Обновите список.");
    }
    if (locked.requestedByUserId === actor.userId) {
      throw new ProductWarehouseForbiddenError("Свою заявку подтверждает или отклоняет другой сотрудник склада.");
    }
    const timestamp = toSqlDateTime(now());
    if (decision === "confirm") {
      const available = locked.item.stockPieces - locked.item.reservedPieces;
      if (locked.quantityPieces > available) {
        throw new ProductWarehouseShortageError({
          reservationId: locked.id,
          quantityPieces: locked.quantityPieces,
          availablePieces: available,
        });
      }
      await pool.query(
        "update product_warehouse_items set reserved_pieces = reserved_pieces + ? where id = ?",
        [locked.quantityPieces, locked.item.id],
      );
    }
    await pool.query(
      `update product_warehouse_reservations
        set status = ?, decided_by_user_id = ?, decided_by_display_name = ?, decided_at = ?,
          decision_comment = ?
        where id = ?`,
      [decision === "confirm" ? "confirmed" : "rejected", actor.userId, actor.displayName, timestamp, comment, locked.id],
    );
    return readRecord(locked.id, actor.userId);
  }

  /**
   * Отгрузка по брони, уже заблокированной вместе с позицией: остаток и
   * забронированное уменьшаются на фактически отгруженное.
   */
  async function shipLockedReservation(
    locked: LockedReservation,
    shipment: ValidatedProductWarehouseShipment,
    actor: ProductWarehouseActor,
  ) {
    if (locked.status !== "confirmed" && locked.status !== "partially_shipped") {
      throw new ProductWarehouseConflictError(
        locked.status === "pending"
          ? "Отгрузить можно только подтверждённую бронь."
          : "Бронь уже закрыта. Обновите список.",
      );
    }
    const remaining = locked.quantityPieces - locked.shippedPieces;
    if (shipment.quantityPieces > remaining) {
      throw new ProductWarehouseConflictError(
        `Отгрузить можно не больше остатка брони: ${remaining} шт. Сверх брони — только по новой подтверждённой брони.`,
      );
    }
    // The reserved counter never exceeds the stock, so neither value goes below zero here.
    const stockAfter = locked.item.stockPieces - shipment.quantityPieces;
    const remainingAfter = remaining - shipment.quantityPieces;
    const timestamp = toSqlDateTime(now());
    await pool.query(
      `update product_warehouse_items
        set stock_pieces = ?, reserved_pieces = reserved_pieces - ?,
          updated_by_user_id = ?, updated_by_display_name = ?, updated_at = ?
        where id = ?`,
      [stockAfter, shipment.quantityPieces, actor.userId, actor.displayName, timestamp, locked.item.id],
    );
    await pool.query(
      remainingAfter === 0
        ? `update product_warehouse_reservations
            set shipped_pieces = shipped_pieces + ?, status = 'closed',
              closed_by_user_id = ?, closed_by_display_name = ?, closed_at = ?
            where id = ?`
        : `update product_warehouse_reservations
            set shipped_pieces = shipped_pieces + ?, status = 'partially_shipped'
            where id = ?`,
      remainingAfter === 0
        ? [shipment.quantityPieces, actor.userId, actor.displayName, timestamp, locked.id]
        : [shipment.quantityPieces, locked.id],
    );
    const movement = await insertMovement({
      item: locked.item,
      kind: "shipment",
      changePieces: -shipment.quantityPieces,
      stockAfterPieces: stockAfter,
      reservationId: locked.id,
      companyId: locked.companyId,
      reservationRemainingPieces: remainingAfter,
      documentNumber: shipment.documentNumber,
      documentDate: shipment.documentDate,
      comment: shipment.comment,
      actor,
      timestamp,
    });
    return { record: await readRecord(locked.id, actor.userId), movement };
  }

  /**
   * Одно действие склада над несколькими бронями: всё или ничего. Позиции
   * блокируются в порядке ID, как при любом другом изменении, поэтому пачки не
   * ждут друг друга по кругу; заявки одной позиции идут по времени отправки —
   * свободный остаток достаётся более ранней. Ошибка называет позицию.
   */
  async function applyToReservations<Result>(
    ids: readonly string[],
    apply: (locked: LockedReservation) => Promise<Result>,
  ): Promise<Result[]> {
    const targets: { id: string; itemId: string; submittedAt: string }[] = [];
    for (const id of ids) {
      const [rows] = await pool.query<(RowDataPacket & { item_id: string; submitted_at: Date | string })[]>(
        "select item_id, submitted_at from product_warehouse_reservations where id = ?",
        [id],
      );
      const row = rows[0];
      if (row === undefined) throw new ProductWarehouseReservationNotFoundError();
      targets.push({ id, itemId: row.item_id, submittedAt: toIsoString(row.submitted_at) });
    }
    targets.sort((left, right) =>
      left.itemId.localeCompare(right.itemId) ||
      left.submittedAt.localeCompare(right.submittedAt) ||
      left.id.localeCompare(right.id));
    const results = new Map<string, Result>();
    for (const { id } of targets) {
      // Each check reads the item under its lock after the previous changes of this batch.
      const locked = await lockReservation(id);
      try {
        results.set(id, await apply(locked));
      } catch (error) {
        if (error instanceof ProductWarehouseConflictError || error instanceof ProductWarehouseForbiddenError) {
          error.message = `${describeLockedItem(locked.item)}: ${error.message}`;
        }
        throw error;
      }
    }
    // The answer keeps the order of the request, not the order of the locks.
    return ids.map((id) => {
      const result = results.get(id);
      if (result === undefined) throw new Error(`The reservation ${id} was not read back.`);
      return result;
    });
  }

  /**
   * Finds the company by its case-insensitive key or adds it. A concurrent
   * request adding the same new company waits on the unique key instead of
   * deadlocking: no gap lock is taken before the insert.
   */
  async function findOrCreateCompany(name: string, actor: ProductWarehouseActor) {
    const key = productWarehouseCompanyKey(name);
    const [found] = await pool.query<(RowDataPacket & { id: string })[]>(
      "select id from product_warehouse_companies where name_key = ?",
      [key],
    );
    if (found[0] !== undefined) return { id: found[0].id, isNew: false };
    const id = createId();
    await pool.query(
      `insert into product_warehouse_companies
        (id, name, name_key, created_by_user_id, created_by_display_name, created_at)
      values (?, ?, ?, ?, ?, ?)
      on duplicate key update name_key = name_key`,
      [id, name, key, actor.userId, actor.displayName, toSqlDateTime(now())],
    );
    // A locking read sees the row committed by a concurrent request as well as our own.
    const [rows] = await pool.query<(RowDataPacket & { id: string })[]>(
      "select id from product_warehouse_companies where name_key = ? for update",
      [key],
    );
    const companyId = rows[0]?.id;
    if (companyId === undefined) throw new Error("The warehouse company is missing after insert.");
    return { id: companyId, isNew: companyId === id };
  }

  async function insertMovement(movement: {
    item: LockedItem;
    kind: ProductWarehouseMovementKind;
    changePieces: number;
    stockAfterPieces: number;
    reservationId?: string;
    companyId?: string;
    reservationRemainingPieces?: number;
    documentNumber?: string;
    documentDate?: string;
    comment: string | null;
    actor: ProductWarehouseActor;
    timestamp: string;
  }) {
    const id = createId();
    await pool.query(
      `insert into product_warehouse_movements (
        id, item_id, kind, change_pieces, stock_after_pieces, reservation_id, company_id,
        reservation_remaining_pieces, document_number, document_date, comment,
        product_brand, normative_document, release_date,
        created_by_user_id, created_by_display_name, created_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        movement.item.id,
        movement.kind,
        movement.changePieces,
        movement.stockAfterPieces,
        movement.reservationId ?? null,
        movement.companyId ?? null,
        movement.reservationRemainingPieces ?? null,
        movement.documentNumber ?? null,
        movement.documentDate ?? null,
        movement.comment,
        movement.item.productBrand,
        movement.item.normativeDocument,
        movement.item.releaseDate,
        movement.actor.userId,
        movement.actor.displayName,
        movement.timestamp,
      ],
    );
    return readMovement(id);
  }

  function characteristicValues(item: ValidatedProductWarehouseItem) {
    return [
      item.productBrand,
      item.normativeDocument,
      item.releaseDate,
      item.chamotte,
      item.mechanicalDamage,
      item.hasMeltdowns ? 1 : 0,
      item.mechanicalStrength,
      item.piecesPerPallet,
      item.palletWeight,
      item.storageLocation,
    ];
  }

  function requireAvailable(item: LockedItem, quantityPieces: number) {
    const available = item.stockPieces - item.reservedPieces;
    if (quantityPieces <= available) return;
    throw new ProductWarehouseConflictError(
      available > 0
        ? `${item.productBrand}: доступно для брони только ${available} шт. Обновите список.`
        : `${item.productBrand}: нет количества, доступного для брони.`,
    );
  }

  return {
    async read({ userId, dealsVisibility }) {
      const own = dealsVisibility === "own";
      const [itemRows] = await pool.query<ItemRow[]>(
        `${itemSelect} order by items.product_brand, items.release_date desc, items.id`,
      );
      const [reservationRows] = await pool.query<ReservationRow[]>(
        `${reservationSelect}
          ${own ? "where reservations.requested_by_user_id = ?" : ""}
          order by reservations.requested_at desc, reservations.id`,
        own ? [userId] : [],
      );
      const [companyRows] = await pool.query<(RowDataPacket & { id: string; name: string })[]>(
        own
          ? `select distinct companies.id, companies.name from product_warehouse_companies companies
              join product_warehouse_reservations reservations on reservations.company_id = companies.id
              where reservations.requested_by_user_id = ?
              order by companies.name, companies.id`
          : "select id, name from product_warehouse_companies order by name, id",
        own ? [userId] : [],
      );
      // A sales manager sees only shipments of his own reservations («свои сделки»).
      const [movementRows] = await pool.query<MovementRow[]>(
        own
          ? `${movementSelect}
              join product_warehouse_reservations reservations on reservations.id = movements.reservation_id
              where reservations.requested_by_user_id = ?
              order by movements.created_at desc, movements.id`
          : `${movementSelect} order by movements.created_at desc, movements.id`,
        own ? [userId] : [],
      );
      return {
        items: itemRows.map(toItem),
        reservations: reservationRows.map((row) => toReservation(row, userId)),
        companies: companyRows.map((row) => ({ id: row.id, name: row.name })),
        movements: movementRows.map(toMovement),
      };
    },

    async listBrandOptions() {
      const [rows] = await pool.query<(RowDataPacket & {
        name: string;
        normative_document: string | null;
      })[]>(
        `select name, normative_document from product_brands
          where deleted_at is null order by name asc`,
      );
      return rows.map((row) => ({
        name: row.name,
        normativeDocument: row.normative_document ?? "",
      }));
    },

    async listWarehouseUserIds() {
      const [rows] = await pool.query<(RowDataPacket & { user_id: string })[]>(
        `select distinct users.id as user_id
          from app_users users
          join account_accesses accesses on accesses.user_id = users.id
          join account_positions positions
            on json_contains(coalesce(accesses.position_codes, json_array(accesses.position_code)), json_quote(positions.id))
          where users.status = 'active' and accesses.is_active = 1
            and json_contains(positions.navigation_items, json_quote(?))
            and json_contains(positions.capabilities, json_quote(?))`,
        [productWarehouseNavigationItem, productWarehouseRoleCapabilities.warehouse],
      );
      return rows.map((row) => row.user_id);
    },

    async createItem({ item, stockPieces, actor }) {
      const id = createId();
      const timestamp = toSqlDateTime(now());
      await pool.query(
        `insert into product_warehouse_items (
          id, product_brand, normative_document, release_date, chamotte, mechanical_damage,
          has_meltdowns, mechanical_strength, pieces_per_pallet, pallet_weight, storage_location,
          stock_pieces, reserved_pieces,
          created_by_user_id, created_by_display_name, created_at,
          updated_by_user_id, updated_by_display_name, updated_at
        ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          ...characteristicValues(item),
          stockPieces,
          actor.userId,
          actor.displayName,
          timestamp,
          actor.userId,
          actor.displayName,
          timestamp,
        ],
      );
      const locked = await lockItem(id);
      const movement = await insertMovement({
        item: locked,
        kind: "receipt",
        changePieces: stockPieces,
        stockAfterPieces: stockPieces,
        comment: null,
        actor,
        timestamp,
      });
      return { item: await readItem(id), movement };
    },

    async updateItem({ id, item, actor }) {
      const locked = await lockItem(id);
      const identityChanged =
        locked.productBrand !== item.productBrand ||
        (locked.normativeDocument ?? null) !== item.normativeDocument ||
        locked.releaseDate !== item.releaseDate;
      if (identityChanged) {
        // Read after the item lock: every new or confirmed reservation of the item needs that lock.
        const [active] = await pool.query<(RowDataPacket & { active_count: number | string })[]>(
          `select count(*) as active_count from product_warehouse_reservations
            where item_id = ? and status in ('pending', 'confirmed', 'partially_shipped')`,
          [id],
        );
        if (Number(active[0]?.active_count ?? 0) > 0) {
          throw new ProductWarehouseConflictError(
            "Марку, норматив и дату выпуска нельзя менять, пока по позиции есть заявки на подтверждении или брони.",
          );
        }
      }
      const before = await readItem(id);
      await pool.query(
        `update product_warehouse_items
          set product_brand = ?, normative_document = ?, release_date = ?, chamotte = ?,
            mechanical_damage = ?, has_meltdowns = ?, mechanical_strength = ?,
            pieces_per_pallet = ?, pallet_weight = ?, storage_location = ?,
            updated_by_user_id = ?, updated_by_display_name = ?, updated_at = ?
          where id = ?`,
        [...characteristicValues(item), actor.userId, actor.displayName, toSqlDateTime(now()), id],
      );
      return { before, after: await readItem(id) };
    },

    async moveItem({ id, storageLocation, actor }) {
      await lockItem(id);
      const before = await readItem(id);
      await pool.query(
        `update product_warehouse_items
          set storage_location = ?, updated_by_user_id = ?, updated_by_display_name = ?, updated_at = ?
          where id = ?`,
        [storageLocation, actor.userId, actor.displayName, toSqlDateTime(now()), id],
      );
      return { before, after: await readItem(id) };
    },

    async correctStock({ id, correction, actor }) {
      const locked = await lockItem(id);
      const stockAfter = locked.stockPieces + correction.changePieces;
      if (stockAfter < locked.reservedPieces) {
        throw new ProductWarehouseConflictError(
          `Остаток не может стать меньше забронированного: ${locked.reservedPieces} шт.`,
        );
      }
      if (stockAfter > productWarehouseLimits.maxPieces) {
        throw new ProductWarehouseConflictError("Остаток получится слишком большим.");
      }
      const timestamp = toSqlDateTime(now());
      await pool.query(
        `update product_warehouse_items
          set stock_pieces = ?, updated_by_user_id = ?, updated_by_display_name = ?, updated_at = ?
          where id = ?`,
        [stockAfter, actor.userId, actor.displayName, timestamp, id],
      );
      const movement = await insertMovement({
        item: locked,
        kind: "correction",
        changePieces: correction.changePieces,
        stockAfterPieces: stockAfter,
        comment: correction.comment,
        actor,
        timestamp,
      });
      return { item: await readItem(id), movement };
    },

    async createReservations({ request, actor }) {
      // Items are locked in one order so that two requests never wait for each other.
      const lines = [...request.lines].sort((left, right) => left.itemId.localeCompare(right.itemId));
      for (const line of lines) requireAvailable(await lockItem(line.itemId), line.quantityPieces);
      const company = await findOrCreateCompany(request.companyName, actor);
      const timestamp = toSqlDateTime(now());
      const ids: string[] = [];
      for (const line of request.lines) {
        const id = createId();
        ids.push(id);
        await pool.query(
          `insert into product_warehouse_reservations (
            id, item_id, company_id, quantity_pieces, shipped_pieces, status, request_number,
            desired_shipment_date, is_urgent, comment,
            requested_by_user_id, requested_by_display_name, requested_at, submitted_at
          ) values (?, ?, ?, ?, 0, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            line.itemId,
            company.id,
            line.quantityPieces,
            request.requestNumber,
            request.desiredShipmentDate,
            request.isUrgent ? 1 : 0,
            request.comment,
            actor.userId,
            actor.displayName,
            timestamp,
            timestamp,
          ],
        );
      }
      const records: ProductWarehouseReservationRecord[] = [];
      for (const id of ids) records.push(await readRecord(id, actor.userId));
      return { records, isNewCompany: company.isNew };
    },

    async resubmitReservation({ id, resubmission, actor }) {
      const locked = await lockReservation(id);
      if (locked.requestedByUserId !== actor.userId) {
        throw new ProductWarehouseForbiddenError("Исправить и отправить повторно можно только свою заявку.");
      }
      if (locked.status !== "rejected") {
        throw new ProductWarehouseConflictError("Повторно отправить можно только отклонённую заявку. Обновите список.");
      }
      requireAvailable(locked.item, resubmission.quantityPieces);
      const company = await findOrCreateCompany(resubmission.companyName, actor);
      const timestamp = toSqlDateTime(now());
      await pool.query(
        `update product_warehouse_reservations
          set company_id = ?, quantity_pieces = ?, status = 'pending', request_number = ?,
            desired_shipment_date = ?, is_urgent = ?, comment = ?, submitted_at = ?, resubmitted_at = ?,
            decided_by_user_id = null, decided_by_display_name = null, decided_at = null,
            decision_comment = null
          where id = ?`,
        [
          company.id,
          resubmission.quantityPieces,
          resubmission.requestNumber,
          resubmission.desiredShipmentDate,
          resubmission.isUrgent ? 1 : 0,
          resubmission.comment,
          timestamp,
          timestamp,
          id,
        ],
      );
      return {
        previousDecisionComment: locked.decisionComment,
        record: await readRecord(id, actor.userId),
        isNewCompany: company.isNew,
      };
    },

    async cancelReservation({ id, comment, actor }) {
      const locked = await lockReservation(id);
      if (locked.requestedByUserId !== actor.userId) {
        throw new ProductWarehouseForbiddenError("Отозвать или отменить можно только свою заявку.");
      }
      const timestamp = toSqlDateTime(now());
      if (locked.status === "pending" || locked.status === "rejected") {
        await pool.query(
          `update product_warehouse_reservations
            set status = 'cancelled', cancel_request_comment = ?,
              closed_by_user_id = ?, closed_by_display_name = ?, closed_at = ?
            where id = ?`,
          [comment, actor.userId, actor.displayName, timestamp, id],
        );
        return { record: await readRecord(id, actor.userId), outcome: "withdrawn" };
      }
      if (locked.status === "confirmed" || locked.status === "partially_shipped") {
        if (locked.cancelRequestedAt !== null) {
          throw new ProductWarehouseConflictError("Отмена этой брони уже запрошена и ждёт склада.");
        }
        await pool.query(
          `update product_warehouse_reservations
            set cancel_requested_by_user_id = ?, cancel_requested_by_display_name = ?,
              cancel_requested_at = ?, cancel_request_comment = ?
            where id = ?`,
          [actor.userId, actor.displayName, timestamp, comment, id],
        );
        return { record: await readRecord(id, actor.userId), outcome: "cancel_requested" };
      }
      throw new ProductWarehouseConflictError("Бронь уже закрыта. Обновите список.");
    },

    async decideReservation({ id, decision, comment, actor }) {
      return decideLockedReservation(await lockReservation(id), decision, comment, actor);
    },

    async confirmReservations({ ids, actor }) {
      return applyToReservations(ids, (locked) => decideLockedReservation(locked, "confirm", null, actor));
    },

    async decideCancellation({ id, decision, comment, actor }) {
      const locked = await lockReservation(id);
      if (
        (locked.status !== "confirmed" && locked.status !== "partially_shipped") ||
        locked.cancelRequestedAt === null
      ) {
        throw new ProductWarehouseConflictError("Отмена этой брони не запрошена или бронь уже закрыта. Обновите список.");
      }
      if (decision === "reject") {
        await pool.query(
          `update product_warehouse_reservations
            set cancel_requested_by_user_id = null, cancel_requested_by_display_name = null,
              cancel_requested_at = null, cancel_request_comment = null, decision_comment = ?
            where id = ?`,
          [comment, id],
        );
        return readRecord(id, actor.userId);
      }
      const remaining = locked.quantityPieces - locked.shippedPieces;
      const timestamp = toSqlDateTime(now());
      await pool.query(
        "update product_warehouse_items set reserved_pieces = reserved_pieces - ? where id = ?",
        [remaining, locked.item.id],
      );
      await pool.query(
        `update product_warehouse_reservations
          set status = 'cancelled', closed_by_user_id = ?, closed_by_display_name = ?, closed_at = ?
          where id = ?`,
        [actor.userId, actor.displayName, timestamp, id],
      );
      return readRecord(id, actor.userId);
    },

    async shipReservation({ id, shipment, actor }) {
      return shipLockedReservation(await lockReservation(id), shipment, actor);
    },

    async shipReservations({ shipment: { lines, documentNumber, documentDate }, actor }) {
      const quantities = new Map(lines.map(({ reservationId, quantityPieces }) => [reservationId, quantityPieces]));
      return applyToReservations(lines.map(({ reservationId }) => reservationId), (locked) => shipLockedReservation(
        locked,
        { quantityPieces: quantities.get(locked.id) ?? 0, documentNumber, documentDate, comment: null },
        actor,
      ));
    },
  };
}

function toItem(row: ItemRow): ProductWarehouseItem {
  const stockPieces = Number(row.stock_pieces);
  const reservedPieces = Number(row.reserved_pieces);
  return {
    id: row.id,
    productBrand: row.product_brand,
    normativeDocument: row.normative_document ?? "",
    stockPieces,
    reservedPieces,
    pendingPieces: Number(row.pending_pieces ?? 0),
    availablePieces: Math.max(0, stockPieces - reservedPieces),
    releaseDate: toCalendarDate(row.release_date),
    chamotte: row.chamotte as ProductWarehouseChamotte | null,
    mechanicalDamage: row.mechanical_damage as ProductWarehouseDamage,
    hasMeltdowns: row.has_meltdowns === true || Number(row.has_meltdowns) === 1,
    mechanicalStrength: readStoredDecimal(
      row.mechanical_strength,
      productWarehouseLimits.strengthDecimals,
      productWarehouseLimits.maxStrength,
    ),
    piecesPerPallet: row.pieces_per_pallet === null ? null : Number(row.pieces_per_pallet),
    palletWeight: readStoredDecimal(
      row.pallet_weight,
      productWarehouseLimits.palletWeightDecimals,
      productWarehouseLimits.maxPalletWeight,
    ),
    storageLocation: row.storage_location ?? "",
    createdByDisplayName: row.created_by_display_name,
    createdAt: toIsoString(row.created_at),
    updatedByDisplayName: row.updated_by_display_name,
    updatedAt: toIsoString(row.updated_at),
  };
}

function toReservation(row: ReservationRow, viewerUserId: string): ProductWarehouseReservation {
  const quantityPieces = Number(row.quantity_pieces);
  const shippedPieces = Number(row.shipped_pieces);
  return {
    id: row.id,
    itemId: row.item_id,
    companyId: row.company_id,
    companyName: row.company_name,
    productBrand: row.product_brand,
    normativeDocument: row.normative_document ?? "",
    releaseDate: toCalendarDate(row.release_date),
    quantityPieces,
    shippedPieces,
    remainingPieces: quantityPieces - shippedPieces,
    status: row.status as ProductWarehouseReservationStatus,
    requestNumber: row.request_number ?? "",
    desiredShipmentDate: row.desired_shipment_date === null ? null : toCalendarDate(row.desired_shipment_date),
    isUrgent: row.is_urgent === true || Number(row.is_urgent) === 1,
    comment: row.comment ?? "",
    isOwn: row.requested_by_user_id === viewerUserId,
    requestedByDisplayName: row.requested_by_display_name,
    requestedAt: toIsoString(row.requested_at),
    submittedAt: toIsoString(row.submitted_at),
    isResubmitted: row.resubmitted_at !== null,
    decidedByDisplayName: row.decided_by_display_name,
    decidedAt: row.decided_at === null ? null : toIsoString(row.decided_at),
    decisionComment: row.decision_comment ?? "",
    cancelRequestedByDisplayName: row.cancel_requested_by_display_name,
    cancelRequestedAt: row.cancel_requested_at === null ? null : toIsoString(row.cancel_requested_at),
    cancelRequestComment: row.cancel_request_comment ?? "",
    closedByDisplayName: row.closed_by_display_name,
    closedAt: row.closed_at === null ? null : toIsoString(row.closed_at),
  };
}

function toMovement(row: MovementRow): ProductWarehouseMovement {
  return {
    id: row.id,
    itemId: row.item_id,
    kind: row.kind as ProductWarehouseMovementKind,
    changePieces: Number(row.change_pieces),
    stockAfterPieces: Number(row.stock_after_pieces),
    reservationId: row.reservation_id,
    companyName: row.company_name ?? "",
    reservationRemainingPieces: row.reservation_remaining_pieces === null
      ? null
      : Number(row.reservation_remaining_pieces),
    documentNumber: row.document_number ?? "",
    documentDate: row.document_date === null ? null : toCalendarDate(row.document_date),
    comment: row.comment ?? "",
    productBrand: row.product_brand,
    normativeDocument: row.normative_document ?? "",
    releaseDate: toCalendarDate(row.release_date),
    createdByDisplayName: row.created_by_display_name,
    createdAt: toIsoString(row.created_at),
  };
}

/** DECIMAL arrives as a string («45.50»); the contract keeps the canonical form («45.5»). */
function readStoredDecimal(value: string | number | null, decimals: number, max: number) {
  if (value === null) return null;
  return readProductWarehouseDecimal(String(value), decimals, max) ?? String(value);
}

function toCalendarDate(value: Date | string) {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

function toIsoString(value: Date | string) {
  return value instanceof Date ? value.toISOString() : String(value);
}

/** «ШП-30, выпуск 01.12.2026»: позиция в ошибке действия над несколькими бронями. */
function describeLockedItem(item: LockedItem) {
  const [year, month, day] = item.releaseDate.split("-");
  const releaseDate = year === undefined || month === undefined || day === undefined
    ? item.releaseDate
    : `${day}.${month}.${year}`;
  return `${item.productBrand}, выпуск ${releaseDate}`;
}
