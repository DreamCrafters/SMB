import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { DatabasePool } from "../db/pool.js";
import { assertProtectedAccountMutationAllowed } from "../domain/adminAccountProtection.js";
import { effectiveAccountProtectionExpression } from "./accountsRepository.js";
import {
  getDispatcherFormDefinition,
  isDispatcherFormId,
  type DispatcherFormField,
} from "../domain/dispatcherForms.js";
import {
  buildDispatcherSubmissionDedupeKey,
  buildDispatcherSubmissionSummary,
  validateDispatcherSubmissionDraft,
  type DispatcherSubmissionPayload,
  type DispatcherSubmissionStatus,
} from "../domain/dispatcherSubmission.js";
import { readIncidentOpeningContext } from "../domain/dispatcherIncidentState.js";
import {
  buildDispatcherLegacyValues,
  recordEquipmentReportRevisionForDate,
} from "./dispatcherSubmissionsRepository.js";

export type AdminDatabaseValueFormat =
  | "text"
  | "status"
  | "date"
  | "date_time"
  | "number";

export type AdminDatabaseEditorInputType =
  | "text"
  | "textarea"
  | "select"
  | "number"
  | "date"
  | "month"
  | "datetime-local"
  | "production_brand";

export type AdminDatabaseEditorOption = {
  value: string;
  label: string;
};

export type AdminDatabaseColumn = {
  name: string;
  label: string;
  format: AdminDatabaseValueFormat;
  editable: boolean;
  multiline: boolean;
  nullable: boolean;
};

/**
 * Правка строки отклонена введёнными данными, а не сбоем сервера: администратор
 * может исправить значение и повторить. Такие ошибки уходят клиенту как `400`
 * с текстом причины, а не как общий `500`.
 */
export class AdminDatabaseRowMutationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminDatabaseRowMutationError";
  }
}

export type AdminDatabaseFilterOption = {
  value: string;
  label: string;
};

/**
 * Фильтры и сортировки, которые раздел поддерживает на сервере. Клиент рисует
 * только объявленные здесь элементы и не изобретает своих.
 */
export type AdminDatabaseTableControls = {
  section?: { label: string; options: AdminDatabaseFilterOption[] };
  eventDate?: { label: string };
  sort?: { label: string; options: AdminDatabaseFilterOption[] };
};

export type AdminDatabaseTable = {
  name: string;
  label: string;
  rowCount: number | null;
  columns: AdminDatabaseColumn[];
  primaryKey: string[];
  canDelete: boolean;
  canClear: boolean;
  canMerge: boolean;
  controls: AdminDatabaseTableControls;
};

export type AdminDatabaseCellValue = string | null;

export type AdminDatabaseEditorField = {
  name: string;
  label: string;
  inputType: AdminDatabaseEditorInputType;
  required: boolean;
  options: AdminDatabaseEditorOption[];
  value: AdminDatabaseCellValue;
};

export type AdminDatabaseRow = {
  primaryKey: Record<string, AdminDatabaseCellValue>;
  values: Record<string, AdminDatabaseCellValue>;
  editorFields: AdminDatabaseEditorField[];
  /**
   * Строки одной отправки: у дневного отчёта оборудования на каждую единицу
   * заводится своя запись, а показывать их нужно одной группой с правкой
   * каждой единицы по отдельности.
   */
  group?: { key: string; label: string };
};

export type AdminDatabaseTableRows = {
  table: AdminDatabaseTable;
  rows: AdminDatabaseRow[];
  mergeTargets: AdminDatabaseMergeTarget[];
  limit: number;
  offset: number;
};

export type AdminDatabaseMergeTarget = {
  primaryKey: Record<string, AdminDatabaseCellValue>;
  label: string;
};

export type AdminDatabaseUpdate = {
  tableName: string;
  primaryKey: Record<string, AdminDatabaseCellValue>;
  values: Record<string, AdminDatabaseCellValue>;
  changedByAccountId?: string;
  allowProtectedAccounts?: boolean;
};

export type AdminDatabaseDelete = {
  tableName: string;
  primaryKey: Record<string, AdminDatabaseCellValue>;
};

export type AdminDatabaseMerge = {
  tableName: string;
  sourcePrimaryKey: Record<string, AdminDatabaseCellValue>;
  targetPrimaryKey: Record<string, AdminDatabaseCellValue>;
};

export type AdminDatabaseMergeResult = {
  sourceLabel: string;
  targetLabel: string;
  updatedSubmissions: number;
  combinedFacts: number;
};

export type AdminDatabaseRepository = {
  listTables: () => Promise<AdminDatabaseTable[]>;
  listRows: (
    tableName: string,
    options?: AdminDatabaseListOptions,
  ) => Promise<AdminDatabaseTableRows>;
  updateRow: (value: AdminDatabaseUpdate) => Promise<void>;
  mergeRows: (value: AdminDatabaseMerge) => Promise<AdminDatabaseMergeResult>;
  deleteRow: (value: AdminDatabaseDelete) => Promise<void>;
  clearTable: (tableName: string) => Promise<number>;
};

export type AdminDatabaseListOptions = {
  limit?: number;
  offset?: number;
  search?: string;
  section?: string;
  dateFrom?: string;
  dateTo?: string;
  sort?: string;
};

type RawDatabaseRow = RowDataPacket & Record<string, unknown>;

type AdminDatabaseViewColumn = AdminDatabaseColumn & {
  selectExpression: string;
  sourceColumn?: string;
  inputType: AdminDatabaseEditorInputType;
  options: readonly AdminDatabaseEditorOption[];
  maxLength?: number;
  writeValue?: (value: string) => unknown;
};

type AdminDatabasePrimaryKey = {
  name: string;
  selectExpression: string;
};

type AdminDatabaseContextColumn = {
  name: string;
  selectExpression: string;
};

type AdminDatabaseViewSortOption = AdminDatabaseFilterOption & {
  orderBy: string;
};

type AdminDatabaseViewSection = {
  label: string;
  valueExpression: string;
  options: readonly AdminDatabaseFilterOption[];
};

type AdminDatabaseViewGroup = {
  keyExpression: string;
  labelExpression: string;
};

/** Нормализованная дата события для фильтра по периоду и сортировки. */
type AdminDatabaseViewEventDate = {
  label: string;
  expression: string;
};

type AdminDatabaseView = {
  name: string;
  label: string;
  fromClause: string;
  whereClause?: string;
  orderBy: string;
  columns: AdminDatabaseViewColumn[];
  primaryKey: AdminDatabasePrimaryKey[];
  contextColumns?: AdminDatabaseContextColumn[];
  canDelete: boolean;
  canClear?: boolean;
  section?: AdminDatabaseViewSection;
  eventDate?: AdminDatabaseViewEventDate;
  group?: AdminDatabaseViewGroup;
  sort?: { label: string; options: readonly AdminDatabaseViewSortOption[] };
};

type DispatcherEditorRow = RowDataPacket & {
  form_id: string;
  payload: unknown;
  summary: string;
  status: string;
  period: string;
};

type AdminDatabaseRowFilter = {
  clause: string;
  values: string[];
};

type IncidentClosureRow = RowDataPacket & {
  id: string;
  payload: unknown;
  summary: string;
  period: string;
};

const identifierPattern = /^[A-Za-z0-9_]+$/;
const primaryKeyAliasPrefix = "__admin_primary_key_";
const groupKeyAlias = "__admin_group_key";
const groupLabelAlias = "__admin_group_label";
const contextAliasPrefix = "__admin_context_";
const userStatusOptions = options([
  ["active", "Активен"],
  ["suspended", "Вход отключён"],
]);
const dispatcherFormFilterOptions = options([
  ["equipment", "Оборудование"],
  ["production", "Выработка"],
  ["incident", "Открытие инцидента"],
  ["incident_close", "Закрытие инцидента"],
  ["visitor", "Вход посетителя"],
  ["visitor_exit", "Выход посетителя"],
]);
const submissionStatusOptions = options([
  ["received", "Получено"],
  ["queued", "В очереди"],
  ["accepted", "Принято"],
  ["rejected", "Отклонено"],
]);

// Only user-facing, safely editable projections belong here. Authentication
// internals and append-only history stay in the database but are not shown.
const databaseViews: AdminDatabaseView[] = [
  {
    name: "app_users",
    label: "Пользователи",
    fromClause: "app_users users",
    whereClause: "users.status <> 'archived'",
    orderBy: "users.display_name asc, users.login asc",
    columns: [
      viewColumn("display_name", "Имя", "users.display_name", {
        editable: true,
        sourceColumn: "display_name",
        maxLength: 255,
      }),
      viewColumn("login", "Логин", "users.login", {
        editable: true,
        sourceColumn: "login",
        maxLength: 190,
      }),
      viewColumn("status", "Статус", "users.status", {
        editable: true,
        sourceColumn: "status",
        format: "status",
        inputType: "select",
        options: userStatusOptions,
      }),
      viewColumn("created_at", "Создан", "users.created_at", { format: "date_time" }),
      viewColumn("updated_at", "Изменён", "users.updated_at", { format: "date_time" }),
    ],
    primaryKey: [{ name: "id", selectExpression: "users.id" }],
    canDelete: false,
  },
  {
    name: "dispatcher_submissions",
    label: "Диспетчерские записи",
    fromClause: `
      dispatcher_submissions submissions
      left join account_accesses accesses
        on accesses.id = submissions.submitted_by_account_id
      left join app_users users on users.id = accesses.user_id
      left join account_positions positions on positions.id = accesses.position_code
    `,
    orderBy: `${dispatcherSortableEventDateExpression()} desc, ` +
      "submissions.received_at desc, submissions.id desc",
    section: {
      label: "Раздел",
      valueExpression: "submissions.form_id",
      options: dispatcherFormFilterOptions,
    },
    eventDate: {
      label: "Дата события",
      expression: dispatcherSortableEventDateExpression(),
    },
    group: {
      keyExpression: dispatcherGroupKeyExpression(),
      labelExpression: dispatcherGroupLabelExpression(),
    },
    sort: {
      label: "Сортировка",
      options: [
        {
          value: "event_date_desc",
          label: "Дата события: сначала новые",
          orderBy: `${dispatcherSortableEventDateExpression()} desc, ` +
            "submissions.received_at desc, submissions.id desc",
        },
        {
          value: "event_date_asc",
          label: "Дата события: сначала старые",
          orderBy: `${dispatcherSortableEventDateExpression()} asc, ` +
            "submissions.received_at asc, submissions.id asc",
        },
      ],
    },
    columns: [
      viewColumn("form", "Раздел", dispatcherFormLabelExpression("submissions.form_id")),
      viewColumn(
        "incident_number",
        "№ инцидента",
        "json_unquote(json_extract(submissions.payload, '$.incidentNumber'))",
        { nullable: true },
      ),
      viewColumn("event_date", "Дата события", dispatcherEventDateExpression(), { format: "date" }),
      viewColumn("summary", "Краткое описание", "submissions.summary", { multiline: true }),
      viewColumn("status", "Статус", "submissions.status", {
        editable: true,
        sourceColumn: "status",
        format: "status",
        inputType: "select",
        options: submissionStatusOptions,
      }),
      viewColumn(
        "source",
        "Источник",
        "case when submissions.import_source_key is null then 'Форма' else 'Импорт' end",
      ),
      viewColumn("submitted_by", "Отправитель", "users.display_name", { nullable: true }),
      viewColumn("position", "Должность", "positions.display_name", { nullable: true }),
      viewColumn("submitted_at", "Отправлено", "submissions.submitted_at", { format: "date_time" }),
      viewColumn("received_at", "Получено", "submissions.received_at", { format: "date_time" }),
    ],
    primaryKey: [{ name: "id", selectExpression: "submissions.id" }],
    contextColumns: [
      { name: "form_id", selectExpression: "submissions.form_id" },
      { name: "payload", selectExpression: "submissions.payload" },
      { name: "status", selectExpression: "submissions.status" },
    ],
    canDelete: false,
    canClear: false,
  },
];

const databaseViewByName = new Map(databaseViews.map((view) => [view.name, view]));

/** Layout settings may name only columns already exposed by the database editor. */
export function isAdminDatabaseLayoutColumn(columnId: string) {
  if (columnId === "actions") return true;
  const [prefix, tableName, columnName, extra] = columnId.split(".");
  return prefix === "field" && extra === undefined
    && databaseViewByName.get(tableName)?.columns.some((column) => column.name === columnName) === true;
}

export function createAdminDatabaseRepository(pool: DatabasePool): AdminDatabaseRepository {
  async function listTables() {
    return Promise.all(databaseViews.map((view) => readPublicTable(view)));
  }

  async function listRows(
    tableName: string,
    options: AdminDatabaseListOptions = {},
  ) {
    const { limit = 100, offset = 0 } = options;
    const view = readView(tableName);
    const filters = buildRowFilters(view, options);
    const table = await readPublicTable(view, filters);
    const safeLimit = Math.min(Math.max(limit, 1), 500);
    const safeOffset = Math.max(offset, 0);
    const selectColumns = [
      ...view.primaryKey.map(
        (column) => `${column.selectExpression} as ${quoteIdentifier(primaryKeyAlias(column.name))}`,
      ),
      ...view.columns.map(
        (column) => `${column.selectExpression} as ${quoteIdentifier(column.name)}`,
      ),
      ...(view.contextColumns ?? []).map(
        (column) => `${column.selectExpression} as ${quoteIdentifier(contextAlias(column.name))}`,
      ),
      ...(view.group === undefined
        ? []
        : [
            `${view.group.keyExpression} as ${quoteIdentifier(groupKeyAlias)}`,
            `${view.group.labelExpression} as ${quoteIdentifier(groupLabelAlias)}`,
          ]),
    ];
    const [rows] = await pool.query<RawDatabaseRow[]>(
      `
        select ${selectColumns.join(",\n          ")}
        from ${view.fromClause}
        ${buildWhereClause(view, filters)}
        order by ${readOrderBy(view, options.sort)}
        limit ?
        offset ?
      `,
      [...readFilterValues(filters), safeLimit, safeOffset],
    );

    return {
      table,
      rows: rows.map((row) => mapDatabaseRow(row, view)),
      mergeTargets: [],
      limit: safeLimit,
      offset: safeOffset,
    };
  }

  async function updateRow(value: AdminDatabaseUpdate) {
    const view = readView(value.tableName);
    assertPrimaryKey(view, value.primaryKey);

    if (view.name === "dispatcher_submissions") {
      await updateDispatcherSubmission(pool, value);
      return;
    }

    if (view.name === "app_users") {
      await assertUserIsEditable(
        pool,
        value.primaryKey.id,
        value.allowProtectedAccounts === true,
      );
    }

    const columnByName = new Map(view.columns.map((column) => [column.name, column]));
    const updateEntries = Object.entries(value.values).filter(([, rawValue]) => rawValue !== undefined);

    if (updateEntries.length === 0) {
      throw new AdminDatabaseRowMutationError(
        "No editable values were provided.",
      );
    }

    const assignments: string[] = [];
    const assignmentValues: unknown[] = [];

    for (const [columnName, rawValue] of updateEntries) {
      const column = columnByName.get(columnName);

      if (!column?.editable || column.sourceColumn === undefined) {
        throw new AdminDatabaseRowMutationError(
          `Column is not editable: ${columnName}`,
        );
      }

      assignments.push(`${quoteIdentifier(column.sourceColumn)} = ?`);
      assignmentValues.push(normalizeDatabaseValue(rawValue, column));
    }

    await pool.query(
      `update ${quoteIdentifier(view.name)}
       set ${assignments.join(", ")}
       where ${buildPrimaryKeyWhereClause(view)}`,
      [...assignmentValues, ...readPrimaryKeyValues(view, value.primaryKey)],
    );

    const id = value.primaryKey.id;

    if (typeof id === "string" && view.name === "app_users") {
      await pool.query("delete from auth_sessions where user_id = ?", [id]);
    }

  }

  async function mergeRows(
    value: AdminDatabaseMerge,
  ): Promise<AdminDatabaseMergeResult> {
    readView(value.tableName);
    throw new Error("Selected table does not allow merging rows.");
  }

  async function deleteRow(value: AdminDatabaseDelete) {
    const view = readView(value.tableName);

    if (!view.canDelete) {
      throw new Error(`Selected table does not allow deletion: ${view.name}`);
    }

    assertPrimaryKey(view, value.primaryKey);
    await pool.query(
      `delete from ${quoteIdentifier(view.name)}
       where ${buildPrimaryKeyWhereClause(view)}
       limit 1`,
      readPrimaryKeyValues(view, value.primaryKey),
    );
  }

  async function clearTable(tableName: string) {
    const view = readView(tableName);

    if (view.canClear !== true) {
      throw new Error(`Selected table does not allow clearing: ${view.name}`);
    }

    const [result] = await pool.query<ResultSetHeader>(`delete from ${quoteIdentifier(view.name)}`);
    return result.affectedRows;
  }

  async function readPublicTable(
    view: AdminDatabaseView,
    filters: readonly AdminDatabaseRowFilter[] = [],
  ) {
    const [rows] = await pool.query<Array<RowDataPacket & { row_count: number | string }>>(
      `select count(*) as row_count from ${view.fromClause}
       ${buildWhereClause(view, filters)}`,
      readFilterValues(filters),
    );

    return buildPublicTable(view, Number(rows[0]?.row_count ?? 0));
  }

  return { listTables, listRows, updateRow, mergeRows, deleteRow, clearTable };
}

async function assertUserIsEditable(
  pool: DatabasePool,
  id: AdminDatabaseCellValue | undefined,
  allowProtected: boolean,
) {
  if (typeof id !== "string" || id.length === 0) {
    throw new Error("Primary key value is missing.");
  }

  const [rows] = await pool.query<Array<RowDataPacket & {
    status: string;
    is_admin_protected: number | boolean;
  }>>(
    // Та же эффективная защита, что в учётных записях: должность с любым
    // админским разделом защищает и аккаунт (раздел «БД» выдаётся делегатам).
    `select users.status, ${effectiveAccountProtectionExpression} as is_admin_protected
     from app_users users where users.id = ? limit 1 for update`,
    [id],
  );
  const status = rows[0]?.status;

  if (status === undefined) {
    throw new Error("User was not found.");
  }

  if (status === "archived") {
    throw new Error("Archived user cannot be changed from the database editor.");
  }

  assertProtectedAccountMutationAllowed({
    isProtected:
      rows[0]?.is_admin_protected === true ||
      rows[0]?.is_admin_protected === 1,
    allowProtected,
  });
}

async function updateDispatcherSubmission(
  pool: DatabasePool,
  value: AdminDatabaseUpdate,
) {
  const id = value.primaryKey.id;

  if (typeof id !== "string" || id.length === 0) {
    throw new Error("Primary key value is missing.");
  }

  const [rows] = await pool.query<DispatcherEditorRow[]>(
    `select form_id, payload, summary, status, period
     from dispatcher_submissions
     where id = ?
     limit 1`,
    [id],
  );
  const current = rows[0];

  if (current === undefined) {
    throw new AdminDatabaseRowMutationError(
      "Dispatcher submission was not found.",
    );
  }

  const form = isDispatcherFormId(current.form_id)
    ? getDispatcherFormDefinition(current.form_id)
    : undefined;
  const existingPayload = readDispatcherPayload(current.payload);
  const allowedPayloadNames = new Set(
    form?.fields
      .filter((field) => isEditableDispatcherPayloadField(form.id, field.name))
      .map((field) => `payload.${field.name}`) ?? [],
  );

  if (form?.id === "visitor_exit") {
    allowedPayloadNames.add("payload.fio");
    allowedPayloadNames.add("payload.organization");
    allowedPayloadNames.add("payload.note");
  }

  const entries = Object.entries(value.values).filter(([, rawValue]) => rawValue !== undefined);

  if (entries.length === 0) {
    throw new AdminDatabaseRowMutationError(
      "No editable values were provided.",
    );
  }

  for (const [name] of entries) {
    if (name !== "status" && !allowedPayloadNames.has(name)) {
      throw new AdminDatabaseRowMutationError(`Column is not editable: ${name}`);
    }
  }

  const requestedStatus = value.values.status;
  const status = requestedStatus === undefined
    ? readSubmissionStatus(current.status)
    : readOptionValue(requestedStatus, submissionStatusOptions, "status");
  const hasPayloadChanges = entries.some(([name]) => name.startsWith("payload."));
  let nextPayload = { ...existingPayload };

  if (hasPayloadChanges) {
    if (form === undefined) {
      throw new AdminDatabaseRowMutationError(
        "Stored dispatcher form is not editable.",
      );
    }

    const editablePayload = Object.fromEntries(
      form.fields.flatMap((field) => {
        const raw = value.values[`payload.${field.name}`];
        const currentValue = toDispatcherEditorValue(existingPayload[field.name], field);
        const nextValue = raw === undefined ? currentValue : raw;

        return typeof nextValue === "string" && nextValue.trim().length > 0
          ? [[field.name, nextValue] as const]
          : [];
      }),
    );
    /*
     * Правка через БД — ремонт сохранённой записи, поэтому обязательность полей
     * и требующие заполнения правила формы здесь не применяются: администратор
     * может оставить любой пункт пустым. Разбор значений, нормализация и запрет
     * неизвестных полей остаются.
     */
    // Оборудование записи — её связующая идентичность и в редакторе не меняется,
    // поэтому допустимо только сохранённое название, даже если позицию уже убрали
    // из списка дневного отчёта.
    const storedEquipment = existingPayload.equipment?.trim();
    const validation = validateDispatcherSubmissionDraft(
      { formId: form.id, payload: editablePayload },
      {
        requireValues: false,
        ...(form.id === "equipment" && storedEquipment !== undefined && storedEquipment.length > 0
          ? { fieldOptions: { equipment: [storedEquipment] } }
          : {}),
      },
    );

    if (!validation.ok) {
      throw new AdminDatabaseRowMutationError(validation.errors.join(" "));
    }

    for (const field of form.fields) {
      delete nextPayload[field.name];
    }

    nextPayload = { ...nextPayload, ...validation.value.draft.payload };

    if (form.id === "visitor" && existingPayload.entryAt !== undefined) {
      nextPayload.entryAt = existingPayload.entryAt;
    }

    if (form.id === "visitor_exit" && existingPayload.exitAt !== undefined) {
      nextPayload.exitAt = existingPayload.exitAt;
    }

    if (form.id === "visitor_exit") {
      for (const name of ["fio", "organization", "note"] as const) {
        const raw = value.values[`payload.${name}`];

        if (raw === undefined) continue;
        if (raw === null || raw.trim().length === 0) delete nextPayload[name];
        else if (raw.trim().length > (name === "note" ? 2_000 : 240)) {
          throw new AdminDatabaseRowMutationError(`${name} is too long.`);
        } else nextPayload[name] = raw.trim();
      }
    }
  }

  const summary = form === undefined
    ? current.summary
    : buildDispatcherSubmissionSummary(form, nextPayload);
  const dedupeKey = isDispatcherFormId(current.form_id)
    ? buildDispatcherSubmissionDedupeKey({
        formId: current.form_id,
        payload: nextPayload,
      })
    : null;
  const legacy = buildDispatcherLegacyValues(
    nextPayload,
    current.form_id,
    summary,
    current.period,
  );

  await pool.query(
    `update dispatcher_submissions
     set period = ?, metric_code = ?, raw_value = ?, comment = ?,
       payload = ?, summary = ?, dedupe_key = ?, status = ?
     where id = ?`,
    [
      legacy.period,
      legacy.metricCode,
      legacy.rawValue,
      legacy.comment,
      JSON.stringify(nextPayload),
      summary,
      dedupeKey,
      status,
      id,
    ],
  );

  if (form?.id === "incident" && hasPayloadChanges) {
    await syncIncidentClosureContext(pool, nextPayload);
  }

  if (form?.id === "equipment" && hasPayloadChanges) {
    const reportDate = nextPayload.reportDate?.trim();
    const submittedByAccountId = value.changedByAccountId?.trim();

    if (reportDate === undefined || reportDate.length === 0) {
      throw new Error("Equipment report date is missing.");
    }
    if (submittedByAccountId === undefined || submittedByAccountId.length === 0) {
      throw new Error("Equipment report editor account is missing.");
    }

    await recordEquipmentReportRevisionForDate(pool, {
      reportDate,
      submittedByAccountId,
    });
  }
}

// A closure stores its own copy of the opening date, place, type, criticality
// and description, so correcting an opening has to refresh that copy as well.
async function syncIncidentClosureContext(
  pool: DatabasePool,
  openingPayload: DispatcherSubmissionPayload,
) {
  const incidentNumber = openingPayload.incidentNumber?.trim();

  if (incidentNumber === undefined || incidentNumber.length === 0) {
    return;
  }

  const [rows] = await pool.query<IncidentClosureRow[]>(
    `select id, payload, summary, period
     from dispatcher_submissions
     where form_id = 'incident_close'
       and json_unquote(json_extract(payload, '$.incidentNumber')) = ?`,
    [incidentNumber],
  );
  const context = readIncidentOpeningContext(openingPayload);

  for (const row of rows) {
    const payload = { ...readDispatcherPayload(row.payload), ...context };
    const legacy = buildDispatcherLegacyValues(
      payload,
      "incident_close",
      row.summary,
      row.period,
    );

    await pool.query(
      `update dispatcher_submissions
       set period = ?, raw_value = ?, comment = ?, payload = ?
       where id = ?`,
      [
        legacy.period,
        legacy.rawValue,
        legacy.comment,
        JSON.stringify(payload),
        row.id,
      ],
    );
  }
}

function buildPublicTable(view: AdminDatabaseView, rowCount: number | null) {
  return {
    name: view.name,
    label: view.label,
    rowCount,
    columns: view.columns.map(
      ({ name, label, format, editable, multiline, nullable }) => ({
        name, label, format, editable, multiline, nullable,
      }),
    ),
    primaryKey: view.primaryKey.map((column) => column.name),
    canDelete: view.canDelete,
    canClear: view.canClear === true,
    canMerge: false,
    controls: {
      ...(view.section === undefined
        ? {}
        : {
            section: {
              label: view.section.label,
              options: [...view.section.options],
            },
          }),
      ...(view.eventDate === undefined
        ? {}
        : { eventDate: { label: view.eventDate.label } }),
      ...(view.sort === undefined
        ? {}
        : {
            sort: {
              label: view.sort.label,
              options: view.sort.options.map(({ value, label }) => ({
                value,
                label,
              })),
            },
          }),
    },
  } satisfies AdminDatabaseTable;
}

function mapDatabaseRow(row: RawDatabaseRow, view: AdminDatabaseView): AdminDatabaseRow {
  return {
    primaryKey: Object.fromEntries(
      view.primaryKey.map((column) => [
        column.name,
        serializeDatabaseValue(row[primaryKeyAlias(column.name)]),
      ]),
    ),
    values: Object.fromEntries(
      view.columns.map((column) => [column.name, serializeDatabaseValue(row[column.name])]),
    ),
    editorFields: view.name === "dispatcher_submissions"
      ? buildDispatcherEditorFields(row)
      : view.columns
          .filter((column) => column.editable)
          .map((column) => ({
            name: column.name,
            label: column.label,
            inputType: column.inputType,
            required: !column.nullable,
            options: [...column.options],
            value: serializeDatabaseValue(row[column.name]),
          })),
    ...readDatabaseRowGroup(row, view),
  };
}

function readDatabaseRowGroup(row: RawDatabaseRow, view: AdminDatabaseView) {
  if (view.group === undefined) return {};

  const key = serializeDatabaseValue(row[groupKeyAlias]);
  const label = serializeDatabaseValue(row[groupLabelAlias]);

  return key === null || label === null ? {} : { group: { key, label } };
}

function buildDispatcherEditorFields(row: RawDatabaseRow): AdminDatabaseEditorField[] {
  const formIdValue = row[contextAlias("form_id")];
  const formId = isDispatcherFormId(formIdValue) ? formIdValue : undefined;
  const form = formId === undefined ? undefined : getDispatcherFormDefinition(formId);
  const payload = readDispatcherPayload(row[contextAlias("payload")]);
  const fields = form?.id === "visitor_exit"
    ? [
        dispatcherEditorField("fio", "ФИО посетителя", "text", false, payload.fio),
        dispatcherEditorField("organization", "Организация", "text", false, payload.organization),
        dispatcherEditorField("note", "Примечание", "textarea", false, payload.note),
      ]
    : (form?.fields ?? [])
      .filter((field) => isEditableDispatcherPayloadField(form?.id, field.name))
      .map((field) => ({
        name: `payload.${field.name}`,
        label: field.label,
        inputType: toAdminEditorInputType(field),
        // Обязательных пунктов в правке через БД нет.
        required: false,
        options: (field.options ?? []).map((item) => ({ value: item, label: item })),
        value: toDispatcherEditorValue(payload[field.name], field),
      }));

  return [
    ...fields,
    {
      name: "status",
      label: "Статус записи",
      inputType: "select",
      required: true,
      options: [...submissionStatusOptions],
      value: serializeDatabaseValue(row[contextAlias("status")]),
    },
  ];
}

function isEditableDispatcherPayloadField(
  formId: string | undefined,
  fieldName: string,
) {
  if (formId === "equipment") {
    return fieldName !== "reportDate" && fieldName !== "equipment";
  }

  if (formId === "incident_close") {
    return fieldName !== "incidentNumber";
  }

  return formId !== "visitor_exit" || fieldName !== "visitorEntryId";
}

function dispatcherEditorField(
  name: string,
  label: string,
  inputType: AdminDatabaseEditorInputType,
  required: boolean,
  value: string | undefined,
): AdminDatabaseEditorField {
  return {
    name: `payload.${name}`,
    label,
    inputType,
    required,
    options: [],
    value: value ?? null,
  };
}

function viewColumn(
  name: string,
  label: string,
  selectExpression: string,
  optionsValue: Partial<Pick<
    AdminDatabaseViewColumn,
    | "format"
    | "editable"
    | "multiline"
    | "nullable"
    | "sourceColumn"
    | "inputType"
    | "options"
    | "maxLength"
    | "writeValue"
  >> = {},
): AdminDatabaseViewColumn {
  return {
    name,
    label,
    selectExpression,
    format: optionsValue.format ?? "text",
    editable: optionsValue.editable ?? false,
    multiline: optionsValue.multiline ?? false,
    nullable: optionsValue.nullable ?? false,
    sourceColumn: optionsValue.sourceColumn,
    inputType: optionsValue.inputType ?? (optionsValue.multiline ? "textarea" : "text"),
    options: optionsValue.options ?? [],
    maxLength: optionsValue.maxLength,
    writeValue: optionsValue.writeValue,
  };
}

// Search matches the values the administrator actually sees in the table, so a
// status is compared by its Russian label and a timestamp also by its printed
// day. Every column of the shown projection takes part, and nothing hidden does.
/**
 * Собирает все условия раздела: общий поиск, фильтр по разделу и период по
 * дате события. Пустой список условий означает выборку без `where`.
 */
function buildRowFilters(
  view: AdminDatabaseView,
  options: AdminDatabaseListOptions,
): AdminDatabaseRowFilter[] {
  const filters: AdminDatabaseRowFilter[] = [];
  const search = buildSearchFilter(view, options.search ?? "");

  if (search !== undefined) filters.push(search);

  const section = options.section?.trim();

  if (
    view.section !== undefined &&
    section !== undefined &&
    section.length > 0 &&
    view.section.options.some((option) => option.value === section)
  ) {
    filters.push({
      clause: `${view.section.valueExpression} = ?`,
      values: [section],
    });
  }

  if (view.eventDate !== undefined) {
    const dateFrom = options.dateFrom?.trim();
    const dateTo = options.dateTo?.trim();

    if (dateFrom !== undefined && dateFrom.length > 0) {
      filters.push({
        clause: `${view.eventDate.expression} >= cast(? as date)`,
        values: [dateFrom],
      });
    }

    if (dateTo !== undefined && dateTo.length > 0) {
      filters.push({
        clause:
          `${view.eventDate.expression} < date_add(cast(? as date), interval 1 day)`,
        values: [dateTo],
      });
    }
  }

  return filters;
}

function readOrderBy(view: AdminDatabaseView, sort: string | undefined) {
  const selected = view.sort?.options.find(
    (option) => option.value === sort?.trim(),
  );

  return selected?.orderBy ?? view.orderBy;
}

function buildSearchFilter(
  view: AdminDatabaseView,
  search: string,
): AdminDatabaseRowFilter | undefined {
  const term = search.trim();

  if (term.length === 0) {
    return undefined;
  }

  const expressions = view.columns.flatMap(buildSearchableExpressions);

  if (expressions.length === 0) {
    return undefined;
  }

  const pattern = `%${escapeLikePattern(term)}%`;

  return {
    clause: `(${expressions
      .map((expression) => `${expression} like ? escape '\\\\'`)
      .join(" or ")})`,
    values: expressions.map(() => pattern),
  };
}

function buildSearchableExpressions(column: AdminDatabaseViewColumn) {
  if (column.format === "status" && column.options.length > 0) {
    const branches = column.options
      .map((option) => `when ${quoteSqlString(option.value)} then ${quoteSqlString(option.label)}`)
      .join(" ");

    return [`case ${column.selectExpression} ${branches} else ${column.selectExpression} end`];
  }

  if (column.format === "date_time" || column.format === "date") {
    return [
      column.selectExpression,
      `date_format(${column.selectExpression}, '%d.%m.%Y')`,
    ];
  }

  return [column.selectExpression];
}

function buildWhereClause(
  view: AdminDatabaseView,
  filters: readonly AdminDatabaseRowFilter[],
) {
  const clauses = [
    view.whereClause,
    ...filters.map((filter) => filter.clause),
  ].filter((clause): clause is string => clause !== undefined);

  return clauses.length === 0 ? "" : `where ${clauses.join(" and ")}`;
}

function readFilterValues(filters: readonly AdminDatabaseRowFilter[]) {
  return filters.flatMap((filter) => filter.values);
}

function escapeLikePattern(value: string) {
  return value.replace(/[\\%_]/gu, (character) => `\\${character}`);
}

function quoteSqlString(value: string) {
  if (/['\\]/u.test(value)) throw new Error("Unsafe database literal.");
  return `'${value}'`;
}

function readView(tableName: string) {
  const view = databaseViewByName.get(tableName);
  if (view === undefined) throw new Error("Unknown database view.");
  return view;
}

function serializeDatabaseValue(value: unknown): AdminDatabaseCellValue {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function normalizeDatabaseValue(
  value: AdminDatabaseCellValue,
  column: AdminDatabaseViewColumn,
) {
  if (value === null || value.trim().length === 0) {
    if (!column.nullable) throw new Error(`${column.name} cannot be empty.`);
    return null;
  }

  const normalized = value.trim();
  if (column.maxLength !== undefined && normalized.length > column.maxLength) {
    throw new Error(`${column.name} is too long.`);
  }
  if (column.options.length > 0) {
    readOptionValue(normalized, column.options, column.name);
  }

  return column.writeValue?.(normalized) ?? normalized;
}

function readOptionValue(
  value: AdminDatabaseCellValue,
  allowed: readonly AdminDatabaseEditorOption[],
  name: string,
) {
  if (typeof value !== "string" || !allowed.some((option) => option.value === value)) {
    throw new Error(`${name} has an unsupported value.`);
  }
  return value;
}

function assertPrimaryKey(
  view: AdminDatabaseView,
  primaryKey: Record<string, AdminDatabaseCellValue>,
) {
  if (view.primaryKey.length === 0) throw new Error("Selected table does not allow row mutations.");
  for (const column of view.primaryKey) {
    const value = primaryKey[column.name];
    if (value === undefined || value === null || value.length === 0) {
      throw new Error("Primary key value is missing.");
    }
  }
}

function buildPrimaryKeyWhereClause(view: AdminDatabaseView) {
  return view.primaryKey.map((column) => `${quoteIdentifier(column.name)} = ?`).join(" and ");
}

function readPrimaryKeyValues(
  view: AdminDatabaseView,
  primaryKey: Record<string, AdminDatabaseCellValue>,
) {
  return view.primaryKey.map((column) => primaryKey[column.name]);
}

function primaryKeyAlias(columnName: string) {
  return `${primaryKeyAliasPrefix}${columnName}`;
}

function contextAlias(columnName: string) {
  return `${contextAliasPrefix}${columnName}`;
}

function quoteIdentifier(value: string) {
  if (!identifierPattern.test(value)) throw new Error("Unsafe database identifier.");
  return `\`${value}\``;
}

function options(values: ReadonlyArray<readonly [string, string]>): AdminDatabaseEditorOption[] {
  return values.map(([value, label]) => ({ value, label }));
}

function readDispatcherPayload(value: unknown): DispatcherSubmissionPayload {
  if (typeof value === "string") {
    try {
      return readDispatcherPayload(JSON.parse(value) as unknown);
    } catch {
      return {};
    }
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}

function toAdminEditorInputType(field: DispatcherFormField): AdminDatabaseEditorInputType {
  if (field.type === "integer" || field.type === "signed-number") return "number";
  return field.type;
}

function toDispatcherEditorValue(
  value: string | undefined,
  field: DispatcherFormField,
): AdminDatabaseCellValue {
  if (value === undefined) return null;
  if (field.type === "date") return toIsoDate(value);
  if (field.type === "datetime-local") return toIsoDateTime(value);
  return value;
}

function toIsoDate(value: string) {
  const parts = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);
  return parts === null ? value : `${parts[3]}-${parts[2]}-${parts[1]}`;
}

function toIsoDateTime(value: string) {
  const parts = /^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2})$/.exec(value);
  return parts === null ? value : `${parts[3]}-${parts[2]}-${parts[1]}T${parts[4]}:${parts[5]}`;
}

function readSubmissionStatus(value: string): DispatcherSubmissionStatus {
  return readOptionValue(value, submissionStatusOptions, "status") as DispatcherSubmissionStatus;
}

function dispatcherFormLabelExpression(column: string) {
  return `case ${column}
    when 'equipment' then 'Оборудование'
    when 'production' then 'Выработка'
    when 'incident' then 'Открытие инцидента'
    when 'incident_close' then 'Закрытие инцидента'
    when 'visitor' then 'Вход посетителя'
    when 'visitor_exit' then 'Выход посетителя'
    else ${column}
  end`;
}

/**
 * Дата события хранится в payload в разных формах: `DD.MM.YYYY`,
 * `DD.MM.YYYY HH:mm`, ISO у legacy-импорта и `YYYY-MM` у старого поля периода.
 * Для сортировки и фильтра по периоду все они приводятся к datetime, а
 * нераспознанное значение даёт `null` и уходит в конец выборки.
 */
function dispatcherSortableEventDateExpression() {
  const raw = dispatcherEventDateExpression();

  return `case
    when ${raw} like '__.__.____ __:__' then str_to_date(${raw}, '%d.%m.%Y %H:%i')
    when ${raw} like '__.__.____' then str_to_date(${raw}, '%d.%m.%Y')
    when ${raw} like '____-__-__T%' then str_to_date(left(${raw}, 19), '%Y-%m-%dT%H:%i:%s')
    when ${raw} like '____-__-__' then str_to_date(${raw}, '%Y-%m-%d')
    when ${raw} like '____-__' then str_to_date(concat(${raw}, '-01'), '%Y-%m-%d')
    else null
  end`;
}

/**
 * Дневной отчёт оборудования отправляется одной операцией, но сохраняется по
 * записи на единицу оборудования. Ключ группы объединяет их по дате отчёта;
 * остальные формы отправляются по одной и группы не получают.
 */
function dispatcherGroupKeyExpression() {
  return `case when submissions.form_id = 'equipment'
    then concat(
      'equipment:',
      coalesce(json_unquote(json_extract(submissions.payload, '$.reportDate')), '')
    )
    else null
  end`;
}

function dispatcherGroupLabelExpression() {
  return `case when submissions.form_id = 'equipment'
    then concat(
      'Оборудование · отправка за ',
      coalesce(
        json_unquote(json_extract(submissions.payload, '$.reportDate')),
        'без даты'
      )
    )
    else null
  end`;
}

function dispatcherEventDateExpression() {
  return `coalesce(
    json_unquote(json_extract(submissions.payload, '$.reportDate')),
    json_unquote(json_extract(submissions.payload, '$.datetime')),
    json_unquote(json_extract(submissions.payload, '$.entryAt')),
    json_unquote(json_extract(submissions.payload, '$.exitAt')),
    submissions.period
  )`;
}
