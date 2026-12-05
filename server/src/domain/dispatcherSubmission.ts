import { createHash } from "node:crypto";
import {
  getDispatcherFormDefinition,
  getDispatcherFormTitle,
  isDispatcherFormId,
  type DispatcherFormDefinition,
  type DispatcherFormField,
  type DispatcherFormId,
} from "./dispatcherForms.js";
import {
  normalizeProductionBrandLookupLabel,
} from "./productionBrand.js";

export type DispatcherSubmissionStatus =
  | "received"
  | "queued"
  | "accepted"
  | "rejected";

export type DispatcherSubmissionPayload = Record<string, string>;

export type ProductionSubmissionBrandReference = {
  fieldName: string;
  label: string;
};

const equipmentReserveDowntimeReason = "Резерв";

export type DispatcherSubmissionDraft = {
  formId: DispatcherFormId;
  payload: DispatcherSubmissionPayload;
};

export type ValidatedDispatcherSubmissionDraft = {
  draft: DispatcherSubmissionDraft;
  summary: string;
};

export type DispatcherSubmission = {
  id: string;
  formId: DispatcherFormId;
  formTitle: string;
  payload: DispatcherSubmissionPayload;
  summary: string;
  status: DispatcherSubmissionStatus;
  submittedByAccountId: string;
  submittedAt: string;
  receivedAt: string;
};

export type DispatcherSubmissionRow = {
  id: string;
  form_id: string;
  payload: unknown;
  summary: string;
  status: DispatcherSubmissionStatus;
  submitted_by_account_id: string;
  submitted_at: Date | string;
  received_at: Date | string;
};

export type ValidationResult =
  | {
      ok: true;
      value: ValidatedDispatcherSubmissionDraft;
    }
  | {
      ok: false;
      errors: string[];
    };

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const monthPattern = /^\d{4}-\d{2}$/;
const dateTimeLocalPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const numberPattern = /^\d+(?:\.\d+)?$/;
const signedNumberPattern = /^-?\d+(?:\.\d+)?$/;
const integerPattern = /^\d+$/;
const defaultTextMaxLength = 240;
const summaryFallback = "Запись без краткого описания";

/**
 * Правка через `Админ → БД` — ремонт уже сохранённой записи, а не новая
 * отправка формы: администратор должен иметь возможность оставить любой пункт
 * пустым. Поэтому обязательность полей и требующие заполнения правила формы
 * отключаются флагом; разбор значений, нормализация и запрет неизвестных полей
 * остаются в силе.
 */
export type DispatcherSubmissionValidationOptions = {
  requireValues?: boolean;
  /**
   * Варианты полей, которые живут в БД, а не в определении формы: сейчас это
   * оборудование дневного отчёта. Без них такое поле не примет ни одного значения.
   */
  fieldOptions?: Readonly<Record<string, readonly string[]>>;
};

export function validateDispatcherSubmissionDraft(
  input: unknown,
  { requireValues = true, fieldOptions }: DispatcherSubmissionValidationOptions = {},
): ValidationResult {
  if (!isRecord(input) || Array.isArray(input)) {
    return {
      ok: false,
      errors: ["Payload must be a JSON object."],
    };
  }

  const errors: string[] = [];
  const formId = readFormId(input.formId, errors);
  const definition =
    formId === undefined ? undefined : getDispatcherFormDefinition(formId);
  const form =
    definition === undefined || fieldOptions === undefined
      ? definition
      : withFieldOptions(definition, fieldOptions);

  if (formId !== undefined && form === undefined) {
    errors.push("formId must be an active dispatcher form id.");
  }

  const rawPayload = readPayload(input.payload, form, errors, requireValues);
  const payload =
    form === undefined
      ? rawPayload
      : applyDispatcherFormScriptRules(form, rawPayload, errors, requireValues);

  if (errors.length > 0 || formId === undefined || form === undefined) {
    return {
      ok: false,
      errors,
    };
  }

  const draft = {
    formId,
    payload,
  };

  return {
    ok: true,
    value: {
      draft,
      summary: buildDispatcherSubmissionSummary(form, payload),
    },
  };
}

function withFieldOptions(
  form: DispatcherFormDefinition,
  fieldOptions: Readonly<Record<string, readonly string[]>>,
): DispatcherFormDefinition {
  return {
    ...form,
    fields: form.fields.map((field) => {
      const options = Object.hasOwn(fieldOptions, field.name) ? fieldOptions[field.name] : undefined;
      return options === undefined ? field : { ...field, options };
    }),
  };
}

export function mapDispatcherSubmissionRow(
  row: DispatcherSubmissionRow,
): DispatcherSubmission {
  const formId = isDispatcherFormId(row.form_id) ? row.form_id : "equipment";
  const payload = readRowPayload(row.payload);
  const form = getDispatcherFormDefinition(formId);
  const summary =
    row.summary.trim().length > 0
      ? row.summary
      : form === undefined
        ? summaryFallback
        : buildDispatcherSubmissionSummary(form, payload);

  return {
    id: row.id,
    formId,
    formTitle: getDispatcherFormTitle(formId),
    payload,
    summary,
    status: row.status,
    submittedByAccountId: row.submitted_by_account_id,
    submittedAt: toIsoString(row.submitted_at),
    receivedAt: toIsoString(row.received_at),
  };
}

export function buildDispatcherSubmissionDedupeKey(
  draft: DispatcherSubmissionDraft,
) {
  const contentKey = buildDispatcherSubmissionContentKey(
    draft.formId,
    draft.payload,
  );

  if (contentKey === null) {
    return null;
  }

  return contentKey.startsWith("equipment:")
    ? contentKey
    : `dispatcher:${contentKey}`;
}

export function buildDispatcherSubmissionContentKey(
  formId: DispatcherFormId,
  payload: DispatcherSubmissionPayload,
) {
  const identity = readDispatcherSubmissionIdentity(formId, payload);

  if (identity === undefined) {
    return null;
  }

  if (formId === "equipment") {
    return `equipment:${identity.join(":")}`;
  }

  const hash = createHash("sha256")
    .update(JSON.stringify(identity.map(normalizeDedupePart)))
    .digest("hex");

  return `${formId}:${hash}`;
}

function readDispatcherSubmissionIdentity(
  formId: DispatcherFormId,
  payload: DispatcherSubmissionPayload,
) {
  if (formId === "equipment") {
    return readDedupeIdentity(payload.reportDate, payload.equipment);
  }

  if (formId === "incident") {
    return readDedupeIdentity(payload.incidentNumber);
  }

  if (formId === "incident_close") {
    return readDedupeIdentity(
      payload.incidentNumber,
      payload.closureDateTime,
    );
  }

  if (formId === "visitor") {
    return readDedupeIdentity(
      payload.entryAt,
      payload.fio,
      payload.organization ?? "",
    );
  }

  if (formId === "visitor_exit") {
    return readDedupeIdentity(
      payload.exitAt,
      payload.fio,
      payload.organization ?? "",
    );
  }

  return undefined;
}

function readDedupeIdentity(...values: Array<string | undefined>) {
  if (
    values.some(
      (value, index) =>
        index < 2 && (value === undefined || value.trim().length === 0),
    )
  ) {
    return undefined;
  }

  return values.map((value) => value?.trim() ?? "");
}

function normalizeDedupePart(value: string) {
  return value.trim().replace(/\s+/gu, " ").toLocaleLowerCase("ru-RU");
}

function readFormId(value: unknown, errors: string[]) {
  if (!isDispatcherFormId(value)) {
    errors.push("formId must be a supported dispatcher form id.");
    return undefined;
  }

  return value;
}

function readPayload(
  value: unknown,
  form: DispatcherFormDefinition | undefined,
  errors: string[],
  requireValues: boolean,
): DispatcherSubmissionPayload {
  if (!isRecord(value) || Array.isArray(value)) {
    errors.push("payload must be a JSON object.");
    return {};
  }

  if (form === undefined) {
    return {};
  }

  const allowedFieldNames = new Set(form.fields.map((field) => field.name));
  const unknownFieldNames = Object.keys(value).filter(
    (fieldName) =>
      !allowedFieldNames.has(fieldName) &&
      !(form.id === "production" && isDynamicProductionFieldName(fieldName)),
  );

  if (unknownFieldNames.length > 0) {
    errors.push(`payload contains unsupported fields: ${unknownFieldNames.join(", ")}.`);
  }

  const payload: DispatcherSubmissionPayload = {};

  for (const field of form.fields) {
    const fieldValue = readFieldValue(
      value[field.name],
      field,
      errors,
      requireValues,
    );

    if (fieldValue !== undefined) {
      payload[field.name] = fieldValue;
    }
  }

  if (form.id === "production") {
    for (const [fieldName, rawValue] of Object.entries(value)) {
      const dynamicField = readDynamicProductionField(fieldName);

      if (dynamicField === undefined) {
        continue;
      }

      const fieldValue = readFieldValue(
        rawValue,
        dynamicField,
        errors,
        requireValues,
      );

      if (fieldValue !== undefined) {
        payload[fieldName] = fieldValue;
      }
    }
  }

  return payload;
}

function applyDispatcherFormScriptRules(
  form: DispatcherFormDefinition,
  payload: DispatcherSubmissionPayload,
  errors: string[],
  requireValues: boolean,
): DispatcherSubmissionPayload {
  const nextPayload = { ...payload };

  if (form.id === "equipment") {
    if (requireValues) {
      const hasReportData = [
        nextPayload.productionTons,
        nextPayload.downtimeReason,
        nextPayload.downtimeHours,
        nextPayload.note,
      ].some((value) => value !== undefined && value.trim().length > 0);

      if (!hasReportData) {
        errors.push(
          "equipment report requires production, downtime reason, downtime hours, or note.",
        );
      }

      const downtimeReason = nextPayload.downtimeReason?.trim() ?? "";
      const downtimeHours = readPayloadNumber(nextPayload.downtimeHours);

      if (
        downtimeReason.length > 0 &&
        (downtimeHours === undefined || downtimeHours <= 0)
      ) {
        errors.push(
          "equipment downtime hours must be greater than zero when downtime reason is selected.",
        );
      }

      if (
        downtimeHours !== undefined &&
        downtimeHours > 0 &&
        downtimeReason.length === 0
      ) {
        errors.push(
          "equipment downtime reason is required when downtime hours are greater than zero.",
        );
      }

      if (
        downtimeReason === equipmentReserveDowntimeReason &&
        downtimeHours !== undefined &&
        downtimeHours !== 8
      ) {
        errors.push(
          "equipment reserve downtime requires exactly 8 downtime hours.",
        );
      }

      if (downtimeHours !== undefined && downtimeHours > 8) {
        errors.push("equipment downtime hours must be 8 hours or less.");
      }

      if (downtimeHours !== undefined && downtimeHours < 8) {
        const productionTons = readPayloadNumber(nextPayload.productionTons);

        if (productionTons === undefined || productionTons <= 0) {
          errors.push(
            "equipment production must be greater than zero when downtime is less than 8 hours.",
          );
        }
      }
    }

    if (nextPayload.reportDate !== undefined) {
      nextPayload.reportMonth = nextPayload.reportDate.slice(0, 7);
      nextPayload.reportDate = formatScriptDate(nextPayload.reportDate);
    }
  }

  if (form.id === "production") {
    omitBlankWeekendFormingFacts(nextPayload);

    if (requireValues) {
      validateProductionBrandFacts(nextPayload, errors);
      const hasProductionData = Object.entries(nextPayload).some(
        ([fieldName, value]) =>
          fieldName !== "reportDate" &&
          fieldName !== "reportMonth" &&
          !fieldName.endsWith("Brand") &&
          !/Brand\d+$/u.test(fieldName) &&
          value.trim().length > 0,
      );

      if (!hasProductionData) {
        errors.push("production report requires at least one indicator.");
      }
    }

    if (nextPayload.reportDate !== undefined) {
      nextPayload.reportMonth = nextPayload.reportDate.slice(0, 7);
      nextPayload.reportDate = formatScriptDate(nextPayload.reportDate);
    }
  }

  if (form.id === "incident") {
    if (nextPayload.datetime !== undefined) {
      nextPayload.datetime = formatScriptDateTime(nextPayload.datetime);
    }

    nextPayload.incidentStatus = "Новый";
  }

  if (form.id === "incident_close") {
    if (nextPayload.closureDateTime !== undefined) {
      nextPayload.closureDateTime = formatScriptDateTime(
        nextPayload.closureDateTime,
      );
    }

    nextPayload.costs = nextPayload.costs ?? "0";
    nextPayload.incidentStatus = "Закрыт";

    if (
      nextPayload.closureDateTime !== undefined &&
      nextPayload.approvedBy !== undefined
    ) {
      const note =
        nextPayload.closureNote === undefined
          ? ""
          : ` (${nextPayload.closureNote})`;
      nextPayload.closeRecord = `Закрыт ${nextPayload.closureDateTime}, утвердил ${nextPayload.approvedBy}${note}`;
    }
  }

  if (form.id === "visitor" || form.id === "visitor_exit") {
    const timestampField = form.id === "visitor" ? "entryAt" : "exitAt";

    nextPayload[timestampField] = formatScriptDateTimeFromDate(new Date());
  }

  return nextPayload;
}

function omitBlankWeekendFormingFacts(
  payload: DispatcherSubmissionPayload,
) {
  if (!isWeekendReportDate(payload.reportDate)) {
    return;
  }

  if ((payload.formingDay?.trim().length ?? 0) === 0) {
    delete payload.formingProductBrand;
  }

  for (let index = 1; index <= 50; index += 1) {
    const factField = `formingFact${index}`;

    if ((payload[factField]?.trim().length ?? 0) === 0) {
      delete payload[`formingBrand${index}`];
    }
  }
}

function isWeekendReportDate(value: string | undefined) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value ?? "");

  if (match === null) {
    return false;
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, monthIndex, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== monthIndex ||
    date.getUTCDate() !== day
  ) {
    return false;
  }

  const weekday = date.getUTCDay();

  return weekday === 0 || weekday === 6;
}

export function readProductionSubmissionBrandReferences(
  payload: DispatcherSubmissionPayload,
): ProductionSubmissionBrandReference[] {
  const references: ProductionSubmissionBrandReference[] = [];

  for (const fieldName of ["formingProductBrand", "sortingProductBrand"] as const) {
    const label = payload[fieldName];

    if (label !== undefined) {
      references.push({ fieldName, label });
    }
  }

  for (const [fieldName, label] of Object.entries(payload)) {
    const match = /^(forming|sorting|unformed|chamotte)Brand([1-9]\d?)$/u.exec(
      fieldName,
    );

    if (match !== null && Number(match[2]) <= 50) {
      references.push({
        fieldName,
        label,
      });
    }
  }

  return references;
}

function validateProductionBrandFacts(
  payload: DispatcherSubmissionPayload,
  errors: string[],
) {
  for (const prefix of ["forming", "sorting"] as const) {
    const factField = `${prefix}Day`;
    const brandField = `${prefix}ProductBrand`;
    const hasFact = payload[factField] !== undefined;
    const hasBrand = payload[brandField] !== undefined;

    if (hasFact && !hasBrand) {
      errors.push(`${brandField} is required when ${factField} is filled.`);
    }

    if (hasBrand && !hasFact) {
      errors.push(`${factField} is required when ${brandField} is selected.`);
    }
  }

  for (const prefix of [
    "forming",
    "sorting",
    "unformed",
    "chamotte",
  ] as const) {
    const indexes = new Set<number>();

    for (const fieldName of Object.keys(payload)) {
      const match = new RegExp(`^${prefix}(?:Brand|Fact)([1-9]\\d?)$`, "u").exec(
        fieldName,
      );

      if (match !== null) {
        indexes.add(Number(match[1]));
      }
    }

    const usedBrands = new Set<string>();

    for (const index of [...indexes].sort((left, right) => left - right)) {
      const brandField = `${prefix}Brand${index}`;
      const factField = `${prefix}Fact${index}`;
      const brand = payload[brandField];
      const fact = payload[factField];

      if (fact !== undefined && brand === undefined) {
        errors.push(`${brandField} is required when ${factField} is filled.`);
        continue;
      }

      if (brand !== undefined && fact === undefined) {
        errors.push(`${factField} is required when ${brandField} is selected.`);
        continue;
      }

      if (brand === undefined) {
        continue;
      }

      const normalizedBrand = normalizeProductionBrandLookupLabel(brand);

      if (usedBrands.has(normalizedBrand)) {
        errors.push(`${prefix} brands must not repeat in one report.`);
      }

      usedBrands.add(normalizedBrand);
    }
  }
}

function isDynamicProductionFieldName(fieldName: string) {
  return readDynamicProductionField(fieldName) !== undefined;
}

function readDynamicProductionField(
  fieldName: string,
): DispatcherFormField | undefined {
  const match = /^(forming|sorting|unformed|chamotte)(Brand|Fact)([1-9]\d?)$/u.exec(
    fieldName,
  );

  if (match === null || Number(match[3]) > 50) {
    return undefined;
  }

  return match[2] === "Brand"
    ? {
        name: fieldName,
        label: "Марка продукции",
        type: "text",
        required: false,
        maxLength: 120,
      }
    : {
        name: fieldName,
        label: "Факт по марке",
        type: "number",
        required: false,
      };
}

function readFieldValue(
  value: unknown,
  field: DispatcherFormField,
  errors: string[],
  requireValues: boolean,
) {
  if (value === undefined || value === null) {
    if (field.required && requireValues) {
      errors.push(`${field.name} is required.`);
    }

    return undefined;
  }

  if (typeof value !== "string") {
    errors.push(`${field.name} must be a string.`);
    return undefined;
  }

  const trimmed = value.trim();

  if (trimmed.length === 0) {
    if (field.required && requireValues) {
      errors.push(`${field.name} is required.`);
    }

    return undefined;
  }

  const normalized = normalizeFieldValue(trimmed, field);
  const maxLength = field.maxLength ?? defaultTextMaxLength;

  if (normalized.length > maxLength) {
    errors.push(`${field.name} must be ${maxLength} characters or less.`);
    return undefined;
  }

  if (normalized.length === 0) {
    if (field.required && requireValues) {
      errors.push(`${field.name} is required.`);
    } else if (field.type === "number" || field.type === "signed-number") {
      errors.push(`${field.name} must be a number.`);
    }

    return undefined;
  }

  if (field.type === "select") {
    if (field.options === undefined || !field.options.includes(normalized)) {
      errors.push(`${field.name} must be one of the supported options.`);
      return undefined;
    }
  }

  if (field.type === "date" && !datePattern.test(normalized)) {
    errors.push(`${field.name} must use YYYY-MM-DD format.`);
    return undefined;
  }

  if (field.type === "month" && !monthPattern.test(normalized)) {
    errors.push(`${field.name} must use YYYY-MM format.`);
    return undefined;
  }

  if (
    field.type === "datetime-local" &&
    !dateTimeLocalPattern.test(normalized)
  ) {
    errors.push(`${field.name} must use YYYY-MM-DDTHH:mm format.`);
    return undefined;
  }

  if (field.type === "number" && !numberPattern.test(normalized)) {
    errors.push(`${field.name} must be a number.`);
    return undefined;
  }

  if (
    field.type === "signed-number" &&
    !signedNumberPattern.test(normalized)
  ) {
    errors.push(`${field.name} must be a signed number.`);
    return undefined;
  }

  if (field.type === "integer" && !integerPattern.test(normalized)) {
    errors.push(`${field.name} must be an integer.`);
    return undefined;
  }

  return normalized;
}

function normalizeFieldValue(value: string, field: DispatcherFormField) {
  if (field.type === "month") {
    return normalizeMonthValue(value);
  }

  if (field.type === "number") {
    return normalizeNumberValue(value);
  }

  if (field.type === "signed-number") {
    return normalizeSignedNumberValue(value);
  }

  if (field.type === "integer") {
    return normalizeIntegerValue(value);
  }

  return value;
}

function normalizeNumberValue(value: string) {
  if (!/\d/.test(value)) {
    return "";
  }

  let result = "";
  let hasDecimalSeparator = false;

  for (const character of value.replace(/,/g, ".")) {
    if (character >= "0" && character <= "9") {
      result += character;
      continue;
    }

    if (character === "." && !hasDecimalSeparator) {
      hasDecimalSeparator = true;
      result += result.length === 0 ? "0." : ".";
    }
  }

  return result.endsWith(".") ? result.slice(0, -1) : result;
}

function normalizeSignedNumberValue(value: string) {
  const isNegative = value.trimStart().startsWith("-");
  const normalized = normalizeNumberValue(value);

  return isNegative && normalized.length > 0 ? `-${normalized}` : normalized;
}

function normalizeIntegerValue(value: string) {
  const digits = value.replace(/\D/g, "");

  return digits.length > 0 ? String(parseInt(digits, 10)) : "";
}

function normalizeMonthValue(value: string) {
  const trimmed = value.trim();
  const isoDateMatch = /^(\d{4})-(\d{1,2})-\d{1,2}$/.exec(trimmed);
  const isoMonthMatch = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  const monthYearMatch = /^(\d{1,2})[./-](\d{4})$/.exec(trimmed);
  const yearMonthMatch = /^(\d{4})[./](\d{1,2})$/.exec(trimmed);
  const match = isoDateMatch ?? isoMonthMatch ?? monthYearMatch ?? yearMonthMatch;

  if (match === null) {
    return trimmed;
  }

  const year =
    match === monthYearMatch ? readYear(match[2]) : readYear(match[1]);
  const month =
    match === monthYearMatch ? readMonth(match[1]) : readMonth(match[2]);

  if (year === undefined || month === undefined) {
    return trimmed;
  }

  return `${year}-${String(month).padStart(2, "0")}`;
}

function readPayloadNumber(value: string | undefined) {
  if (value === undefined || value.trim().length === 0) {
    return undefined;
  }

  const numberValue = Number(value);

  return Number.isFinite(numberValue) ? numberValue : undefined;
}

function readYear(value: string | undefined) {
  return value !== undefined && /^\d{4}$/.test(value) ? value : undefined;
}

function readMonth(value: string | undefined) {
  if (value === undefined || !/^\d{1,2}$/.test(value)) {
    return undefined;
  }

  const month = Number(value);

  return month >= 1 && month <= 12 ? month : undefined;
}

export function buildDispatcherSubmissionSummary(
  form: DispatcherFormDefinition,
  payload: DispatcherSubmissionPayload,
) {
  const values = form.summaryFields
    .map((fieldName) => {
      const field = form.fields.find((item) => item.name === fieldName);
      const value = payload[fieldName];

      if (value === undefined) {
        return undefined;
      }

      return field === undefined ? value : `${field.label}: ${value}`;
    })
    .filter((value): value is string => value !== undefined);

  if (values.length === 0) {
    return summaryFallback;
  }

  return values.join(" · ");
}

function formatScriptDate(value: string) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (parts === null) {
    return value;
  }

  return `${parts[3]}.${parts[2]}.${parts[1]}`;
}

function formatScriptDateTime(value: string) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);

  if (parts === null) {
    return value;
  }

  return `${parts[3]}.${parts[2]}.${parts[1]} ${parts[4]}:${parts[5]}`;
}

function formatScriptDateTimeFromDate(value: Date) {
  return `${String(value.getDate()).padStart(2, "0")}.${String(
    value.getMonth() + 1,
  ).padStart(2, "0")}.${value.getFullYear()} ${String(
    value.getHours(),
  ).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
}

function readRequiredString(
  value: unknown,
  fieldName: string,
  maxLength: number,
  errors: string[],
) {
  if (typeof value !== "string") {
    errors.push(`${fieldName} must be a string.`);
    return undefined;
  }

  const trimmed = value.trim();

  if (trimmed.length === 0) {
    errors.push(`${fieldName} is required.`);
    return undefined;
  }

  if (trimmed.length > maxLength) {
    errors.push(`${fieldName} must be ${maxLength} characters or less.`);
    return undefined;
  }

  return trimmed;
}

function readRowPayload(value: unknown): DispatcherSubmissionPayload {
  if (typeof value === "string") {
    try {
      return readRowPayload(JSON.parse(value) as unknown);
    } catch {
      return {};
    }
  }

  if (!isRecord(value) || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

function toIsoString(value: Date | string) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  const timestamp = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(value)
    ? `${value.replace(" ", "T")}Z`
    : value;

  return new Date(timestamp).toISOString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
