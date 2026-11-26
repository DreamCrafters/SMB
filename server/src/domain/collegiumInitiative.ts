import {
  collegiumCostVatOptions,
  collegiumEffectPeriods,
  collegiumInitiativeRoleFields,
  collegiumRecurringPeriods,
  collegiumRequestedDecisions,
  collegiumYesNoOptions,
  maxCollegiumInitiativeRisks,
  readInitiativeContour,
  type InitiativeContourId,
  type CollegiumInitiative,
  type CollegiumInitiativeCard,
  type CollegiumInitiativeCardInput,
  type CollegiumInitiativePermissions,
  type CollegiumInitiativeStatus,
  type CollegiumReference,
  type CollegiumRisk,
  type CollegiumYesNo,
} from "../contracts/collegiumInitiatives.js";
import { hasProfileCapability, type ServerUserProfile } from "./auth.js";

export class CollegiumInitiativeError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "CollegiumInitiativeError";
  }
}

const maxTitleLength = 250;
const maxShortTextLength = 250;
const maxLongTextLength = 4000;
const maxAmountIntegerDigits = 13;

const shortTextFields = [
  "baselineValue",
  "baselinePeriod",
  "baselineSource",
  "expectedEffectKind",
  "oneTimeCostSource",
  "kpiSource",
] as const satisfies readonly (keyof CollegiumInitiativeCardInput)[];

const longTextFields = [
  "problem",
  "solution",
  "changeScope",
  "effectMethod",
  "internalResources",
  "kpiCriterion",
] as const satisfies readonly (keyof CollegiumInitiativeCardInput)[];

const amountFields = [
  "expectedEffectAmount",
  "oneTimeCostAmount",
  "recurringCostAmount",
  "capexAmount",
] as const satisfies readonly (keyof CollegiumInitiativeCardInput)[];

const dateFields = [
  "plannedStart",
  "plannedResult",
] as const satisfies readonly (keyof CollegiumInitiativeCardInput)[];

const yesNoFields = [
  "changesTechnology",
  "newProductOrMarket",
  "boardDecisionRequired",
] as const satisfies readonly (keyof CollegiumInitiativeCardInput)[];

const cardInputFields = [
  "title",
  "initiatorId",
  "directionCode",
  "effectTypeCodes",
  "expectedEffectPeriod",
  ...shortTextFields,
  ...longTextFields,
  ...amountFields,
  "oneTimeCostVat",
  "recurringCostPeriod",
  ...collegiumInitiativeRoleFields,
  ...dateFields,
  "risks",
  "requestedDecision",
  ...yesNoFields,
] as const satisfies readonly (keyof CollegiumInitiativeCardInput)[];

/** Статусы, в которых участник правит свою или назначенную инициативу. */
const participantEditableStatuses: readonly CollegiumInitiativeStatus[] = [
  "draft",
  "rework",
  "needs_elaboration",
];

/** Секретарь правит карточку до вынесения её в повестку. */
const managerEditableStatuses: readonly CollegiumInitiativeStatus[] = [
  "draft",
  "preliminary_review",
  "rework",
  "ready",
  "needs_elaboration",
];

/**
 * Права профиля в контуре. Контур обязателен без значения по умолчанию: пропуск
 * молча проверил бы права другого контура (задача 153).
 */
export function collegiumInitiativePermissions(
  contourId: InitiativeContourId,
  profile: ServerUserProfile,
): CollegiumInitiativePermissions {
  const { capabilities } = readInitiativeContour(contourId);
  return {
    canView: hasProfileCapability(profile, capabilities.view),
    canParticipate: hasProfileCapability(profile, capabilities.participant),
    canManage: hasProfileCapability(profile, capabilities.secretary),
    canApprove: hasProfileCapability(profile, capabilities.chair),
  };
}

/**
 * Настройки, группы эффектов и реестр поручений передаются сервису контура
 * отдельно от репозитория. Источник другого контура смешал бы данные молча,
 * поэтому несовпадение — ошибка сборки сервиса, а не рабочий режим.
 */
export function assertInitiativeContourSources(
  contourId: InitiativeContourId,
  sources: {
    settings?: { contourId?: InitiativeContourId } | undefined;
    effectGroups?: { contourId?: InitiativeContourId } | undefined;
    assignments?: { registryId?: string } | undefined;
  },
) {
  const contour = readInitiativeContour(contourId);
  for (const source of [sources.settings, sources.effectGroups]) {
    if (source?.contourId !== undefined && source.contourId !== contourId) {
      throw new Error("Initiative contour sources do not match the repository contour.");
    }
  }
  if (
    sources.assignments?.registryId !== undefined &&
    sources.assignments.registryId !== contour.assignmentRegistryId
  ) {
    throw new Error("Assignment registry does not belong to the initiative contour.");
  }
}

export function collegiumAccountId(userId: string) {
  return `account:${userId}`;
}

/** Автор, инициатор и владелец считаются своими для инициативы. */
export function isOwnCollegiumInitiative(
  initiative: CollegiumInitiative,
  userId: string,
) {
  const accountId = collegiumAccountId(userId);
  return initiative.createdByUserId === userId ||
    initiative.card.initiatorId === accountId ||
    initiative.card.ownerId === accountId;
}

/** Шесть ролей карточки, которые участник контура (член органа) выдаёт на одну инициативу. */
export function listCollegiumRoleHolderIds(initiative: CollegiumInitiative) {
  // Неполные снимки (старые фикстуры, частичные карточки) не должны ронять чтение.
  return [
    ...collegiumInitiativeRoleFields.map((field) => initiative.card[field]),
    initiative.workflow.verifiers?.technicalId ?? "",
    initiative.workflow.verifiers?.financialId ?? "",
  ].filter((accountId): accountId is string => typeof accountId === "string" && accountId !== "");
}

/**
 * Временная роль действует, пока аккаунт назначен в карточке и инициатива не
 * закрыта: замена роли или закрытие снимают права без отдельного отзыва.
 */
export function isActiveCollegiumRoleHolder(
  initiative: CollegiumInitiative,
  userId: string,
) {
  return initiative.status !== "closed" &&
    listCollegiumRoleHolderIds(initiative).includes(collegiumAccountId(userId));
}

/**
 * Права на одну инициативу: уровень вкладки, расширенный ролью в этой
 * карточке до участника. Результат нельзя переносить на другую инициативу;
 * назначение ролей, заседания и сводные отчёты читают только `global`.
 * Никогда не отправлявшуюся инициативу видят только автор, инициатор,
 * владелец и секретарь — в том числе после её отзыва.
 */
export function resolveCollegiumInitiativeAccess(
  contourId: InitiativeContourId,
  initiative: CollegiumInitiative,
  profile: ServerUserProfile,
) {
  const global = collegiumInitiativePermissions(contourId, profile);
  const isRoleHolder = isActiveCollegiumRoleHolder(initiative, profile.userId);
  const permissions: CollegiumInitiativePermissions = {
    canView: global.canView || isRoleHolder,
    canParticipate: global.canParticipate || isRoleHolder,
    canManage: global.canManage,
    canApprove: global.canApprove,
  };
  const visible = permissions.canView && (
    initiative.workflow.submittedAt !== undefined ||
    permissions.canManage ||
    isOwnCollegiumInitiative(initiative, profile.userId)
  );
  return { visible, permissions, global };
}

export function canViewCollegiumInitiative(
  contourId: InitiativeContourId,
  initiative: CollegiumInitiative,
  profile: ServerUserProfile,
) {
  return resolveCollegiumInitiativeAccess(contourId, initiative, profile).visible;
}

/** Права передаёт вызывающий: их считает контур запроса, а не значение по умолчанию. */
export function canEditCollegiumInitiative(
  initiative: CollegiumInitiative,
  profile: ServerUserProfile,
  permissions: CollegiumInitiativePermissions,
) {
  if (permissions.canManage) {
    return managerEditableStatuses.includes(initiative.status);
  }
  return permissions.canParticipate &&
    participantEditableStatuses.includes(initiative.status) &&
    isOwnCollegiumInitiative(initiative, profile.userId);
}

/**
 * Проверяет форму и приводит её к каноническому виду. Обязательность полей
 * для допуска к рассмотрению проверяет отдельный фильтр; черновик требует только
 * наименование.
 */
export function readCollegiumInitiativeCardInput(
  contourId: InitiativeContourId,
  input: unknown,
  reference: CollegiumReference,
  /** Сохранённая карточка: её архивные значения справочников остаются допустимыми. */
  previous?: CollegiumInitiativeCardInput,
): CollegiumInitiativeCard {
  if (!isRecord(input)) {
    throw new CollegiumInitiativeError("Передайте карточку инициативы.");
  }
  const unknownField = Object.keys(input).find(
    (key) => !(cardInputFields as readonly string[]).includes(key),
  );
  if (unknownField !== undefined) {
    throw new CollegiumInitiativeError("Карточка содержит неизвестные поля.");
  }

  const text = (field: keyof CollegiumInitiativeCardInput, maxLength: number) => {
    const value = input[field] ?? "";
    if (typeof value !== "string") {
      throw new CollegiumInitiativeError("Проверьте текстовые поля карточки.");
    }
    const trimmed = value.trim();
    if (trimmed.length > maxLength) {
      throw new CollegiumInitiativeError(
        `Поле слишком длинное: не больше ${maxLength} символов.`,
      );
    }
    return trimmed;
  };

  const title = text("title", maxTitleLength);
  if (title === "") {
    throw new CollegiumInitiativeError("Укажите наименование идеи.");
  }

  const directionCode = text("directionCode", maxShortTextLength);
  const direction = reference.direction.find(({ code }) => code === directionCode);
  if (
    directionCode !== "" &&
    (direction === undefined || (direction.archived === true && previous?.directionCode !== directionCode))
  ) {
    throw new CollegiumInitiativeError("Выберите направление из справочника.");
  }

  const rawEffectTypes = input.effectTypeCodes ?? [];
  if (
    !Array.isArray(rawEffectTypes) ||
    !rawEffectTypes.every((code) => typeof code === "string") ||
    new Set(rawEffectTypes).size !== rawEffectTypes.length
  ) {
    throw new CollegiumInitiativeError("Проверьте типы эффекта.");
  }
  const effectTypes = (rawEffectTypes as string[]).map((code) => {
    const option = reference.effect_type.find((item) => item.code === code);
    if (option === undefined || (option.archived === true && !previous?.effectTypeCodes.includes(code))) {
      throw new CollegiumInitiativeError("Выберите типы эффекта из справочника.");
    }
    return option;
  });

  // A risk arrives as an object with its level; a bare string is a risk without one.
  const rawRisks = input.risks ?? [];
  if (!Array.isArray(rawRisks)) {
    throw new CollegiumInitiativeError("Проверьте риски.");
  }
  const risks: CollegiumRisk[] = [];
  for (const raw of rawRisks as unknown[]) {
    const item = typeof raw === "string" ? { text: raw, levelCode: "" } : isRecord(raw) ? raw : undefined;
    if (
      item === undefined ||
      typeof item.text !== "string" ||
      (item.levelCode !== undefined && typeof item.levelCode !== "string")
    ) {
      throw new CollegiumInitiativeError("Проверьте риски.");
    }
    const riskText = item.text.trim();
    if (riskText === "") continue;
    if (riskText.length > maxShortTextLength) {
      throw new CollegiumInitiativeError(
        `Риск не должен быть длиннее ${maxShortTextLength} символов.`,
      );
    }
    const levelCode = typeof item.levelCode === "string" ? item.levelCode.trim() : "";
    const level = reference.risk_level.find(({ code }) => code === levelCode);
    if (
      levelCode !== "" &&
      (level === undefined ||
        (level.archived === true && !previous?.risks.some((risk) => risk.levelCode === levelCode)))
    ) {
      throw new CollegiumInitiativeError("Выберите уровень риска из справочника.");
    }
    risks.push({ text: riskText, levelCode, levelLabel: level?.label ?? "" });
  }
  if (risks.length > maxCollegiumInitiativeRisks) {
    throw new CollegiumInitiativeError("Укажите не больше трёх рисков.");
  }

  // Old cards keep their free-text period until someone picks one from the list.
  const expectedEffectPeriod = text("expectedEffectPeriod", maxShortTextLength);
  if (
    expectedEffectPeriod !== "" &&
    !(collegiumEffectPeriods as readonly string[]).includes(expectedEffectPeriod) &&
    expectedEffectPeriod !== previous?.expectedEffectPeriod
  ) {
    throw new CollegiumInitiativeError("Выберите период эффекта из списка.");
  }

  const flags = Object.fromEntries(yesNoFields.map((field) => {
    const value = text(field, 10);
    if (value !== "" && !(collegiumYesNoOptions as readonly string[]).includes(value)) {
      throw new CollegiumInitiativeError("Ответьте «да» или «нет».");
    }
    return [field, value];
  })) as Record<(typeof yesNoFields)[number], CollegiumYesNo | "">;

  const oneTimeCostVat = text("oneTimeCostVat", maxShortTextLength);
  if (
    oneTimeCostVat !== "" &&
    !(collegiumCostVatOptions as readonly string[]).includes(oneTimeCostVat)
  ) {
    throw new CollegiumInitiativeError("Укажите НДС разовых затрат.");
  }
  const recurringCostPeriod = text("recurringCostPeriod", maxShortTextLength);
  if (
    recurringCostPeriod !== "" &&
    !(collegiumRecurringPeriods as readonly string[]).includes(recurringCostPeriod)
  ) {
    throw new CollegiumInitiativeError("Укажите период постоянных затрат.");
  }
  const requestedDecision = text("requestedDecision", maxShortTextLength);
  if (
    requestedDecision !== "" &&
    !(collegiumRequestedDecisions as readonly string[]).includes(requestedDecision)
  ) {
    throw new CollegiumInitiativeError(
      `Выберите решение, которое требуется от ${readInitiativeContour(contourId).terms.bodyGenitive}.`,
    );
  }

  const people = Object.fromEntries(
    [...collegiumInitiativeRoleFields, "initiatorId" as const].map((field) => {
      const value = text(field, maxShortTextLength);
      if (value !== "" && !/^account:[A-Za-z0-9_-]{1,100}$/u.test(value)) {
        throw new CollegiumInitiativeError("Выберите действующую учётную запись.");
      }
      return [field, value];
    }),
  ) as Record<(typeof collegiumInitiativeRoleFields)[number] | "initiatorId", string>;

  const dates = Object.fromEntries(dateFields.map((field) => {
    const value = text(field, 10);
    if (value !== "" && !isCalendarDate(value)) {
      throw new CollegiumInitiativeError("Проверьте плановые даты.");
    }
    return [field, value];
  })) as Record<(typeof dateFields)[number], string>;
  if (
    dates.plannedStart !== "" &&
    dates.plannedResult !== "" &&
    dates.plannedResult < dates.plannedStart
  ) {
    throw new CollegiumInitiativeError(
      "Плановая дата результата не может быть раньше даты начала.",
    );
  }

  const amounts = Object.fromEntries(amountFields.map((field) => [
    field,
    readCollegiumAmount(text(field, 40)),
  ])) as Record<(typeof amountFields)[number], string>;

  return {
    title,
    initiatorId: people.initiatorId,
    directionCode,
    directionLabel: direction?.label ?? "",
    effectTypeCodes: effectTypes.map(({ code }) => code),
    effectTypeLabels: effectTypes.map(({ label }) => label),
    expectedEffectPeriod,
    ...Object.fromEntries(
      shortTextFields.map((field) => [field, text(field, maxShortTextLength)]),
    ) as Record<(typeof shortTextFields)[number], string>,
    ...Object.fromEntries(
      longTextFields.map((field) => [field, text(field, maxLongTextLength)]),
    ) as Record<(typeof longTextFields)[number], string>,
    ...amounts,
    oneTimeCostVat: oneTimeCostVat as CollegiumInitiativeCard["oneTimeCostVat"],
    recurringCostPeriod:
      recurringCostPeriod as CollegiumInitiativeCard["recurringCostPeriod"],
    ownerId: people.ownerId,
    executorId: people.executorId,
    executionControllerId: people.executionControllerId,
    effectControllerId: people.effectControllerId,
    ...dates,
    risks,
    requestedDecision:
      requestedDecision as CollegiumInitiativeCard["requestedDecision"],
    ...flags,
  };
}

function readStoredText(value: unknown) {
  return typeof value === "string" ? value : "";
}

/**
 * Карточка, сохранённая до новых полей: риски-строки становятся рисками без
 * уровня, отсутствующие поля — незаполненными. Применяется ко всем читателям
 * (инициативы, ревизии, снимки повестки).
 */
export function normalizeCollegiumCard(card: CollegiumInitiativeCard): CollegiumInitiativeCard {
  const raw = card as unknown as Record<string, unknown>;
  const flag = (value: unknown) =>
    (collegiumYesNoOptions as readonly unknown[]).includes(value) ? value as CollegiumYesNo : "";
  return {
    ...card,
    capexAmount: readStoredText(raw.capexAmount),
    changesTechnology: flag(raw.changesTechnology),
    newProductOrMarket: flag(raw.newProductOrMarket),
    boardDecisionRequired: flag(raw.boardDecisionRequired),
    // Passports saved before planned effects existed have none.
    ...(card.passport === undefined ? {} : { passport: { ...card.passport, effects: card.passport.effects ?? [] } }),
    risks: Array.isArray(raw.risks)
      ? raw.risks.flatMap((risk: unknown): CollegiumRisk[] => {
          if (typeof risk === "string") return [{ text: risk, levelCode: "", levelLabel: "" }];
          if (!isRecord(risk) || typeof risk.text !== "string") return [];
          return [{ text: risk.text, levelCode: readStoredText(risk.levelCode), levelLabel: readStoredText(risk.levelLabel) }];
        })
      : [],
  };
}

/**
 * Сумма вводится с пробелами и запятой, хранится канонически `1234.50`.
 * Явный ноль — заполненное значение, пустая строка — незаполненное.
 */
export function readCollegiumAmount(value: string) {
  const normalized = value.replace(/[\s ]/gu, "").replace(",", ".");
  if (normalized === "") return "";
  const match = new RegExp(
    `^(\\d{1,${maxAmountIntegerDigits}})(?:\\.(\\d{1,2}))?$`,
    "u",
  ).exec(normalized);
  if (match === null) {
    throw new CollegiumInitiativeError(
      "Сумма должна быть неотрицательным числом с не более чем двумя знаками после запятой.",
    );
  }
  const integer = match[1].replace(/^0+(?=\d)/u, "");
  return `${integer}.${(match[2] ?? "").padEnd(2, "0")}`;
}

export function listChangedCollegiumFields(
  before: CollegiumInitiativeCard,
  after: CollegiumInitiativeCard,
): Array<keyof CollegiumInitiativeCardInput> {
  // A renamed risk level changes the label, not the card.
  const comparable = (card: CollegiumInitiativeCard, field: keyof CollegiumInitiativeCardInput) =>
    field === "risks"
      ? JSON.stringify(card.risks.map(({ text, levelCode }) => ({ text, levelCode })))
      : JSON.stringify(card[field]);
  return cardInputFields.filter((field) => comparable(before, field) !== comparable(after, field));
}

export function readCollegiumOptionalText(
  value: unknown,
  maxLength: number,
  label: string,
) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new CollegiumInitiativeError(`Проверьте поле «${label}».`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new CollegiumInitiativeError(
      `Поле «${label}» не должно быть длиннее ${maxLength} символов.`,
    );
  }
  return trimmed;
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
