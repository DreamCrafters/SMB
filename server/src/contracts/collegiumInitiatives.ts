/**
 * Задача 135: модуль «Инициативы Коллегии». Проектная основа и решения —
 * `docs/collegium-initiatives.md`.
 */

import { assignmentRegistries, type AssignmentRegistryId } from "./directorAssignments.js";

/**
 * Уровень вкладки — одно иерархическое значение, как у поручений СД:
 * старший уровень включает права младших, поэтому объединение должностей
 * даёт максимум, а уровень читается обратно по старшей capability. Шкала
 * общая для всех контуров.
 */
export const collegiumInitiativeAccessLevels = [
  "none",
  "view",
  "participant",
  "secretary",
  "chair",
] as const;

export type CollegiumInitiativeAccess =
  (typeof collegiumInitiativeAccessLevels)[number];

/** Подписи уровней для формы должности и журнала действий. */
export const collegiumInitiativeAccessOptions: ReadonlyArray<{
  id: Exclude<CollegiumInitiativeAccess, "none">;
  label: string;
}> = [
  { id: "view", label: "Только просмотр" },
  { id: "participant", label: "Участник: идеи и комментарии" },
  { id: "secretary", label: "Секретарь: оценка, повестка, протокол" },
  { id: "chair", label: "Председатель: допуск и утверждение протокола" },
];

/**
 * Задача 153: контуры инициатив — параллельные экземпляры одного модуля.
 * Маршрут, карточка, шкала уровней и правила общие; у каждого контура свои
 * таблицы, вкладка должности, capability, API, тип рассылки, серии номеров,
 * коды журнала действий и реестр поручений. Данные и права контуров не
 * смешиваются: различия — только значения этого описателя, копии кода нет.
 * Новый контур добавлять сюда, в таблицы репозитория и миграцией.
 */
export const initiativeContours = {
  collegium: {
    id: "collegium",
    navigationItem: "business.collegium_initiatives",
    /** Поле уровня вкладки в контракте должности (API и форма должности). */
    positionAccessField: "collegiumInitiativeAccess",
    /** Capability по уровням вкладки; уровень включает все младшие. */
    capabilities: {
      view: "business.view_collegium_initiatives",
      participant: "business.participate_collegium_initiatives",
      secretary: "business.manage_collegium_initiatives",
      chair: "business.approve_collegium_initiatives",
    },
    apiPaths: {
      initiatives: "/api/collegium-initiatives",
      meetings: "/api/collegium-meetings",
      settings: "/api/collegium-settings",
      effectGroups: "/api/collegium-effect-groups",
    },
    notificationType: "collegium_initiatives",
    /** Реестр, в котором создаются поручения из инициатив контура. */
    assignmentRegistryId: "collegium",
    /** Префиксы кодов действий и типов объектов журнала действий. */
    auditPrefixes: {
      initiative: "collegium_initiative",
      meeting: "collegium_meeting",
      settings: "collegium_settings",
      reference: "collegium_reference",
    },
    /** Серии номеров: инициатива `И-ГГГГ-NNNN`, заседание `КЗ-ГГГГ-NN`. */
    numberPrefixes: { initiative: "И", meeting: "КЗ" },
    title: "Инициативы Коллегии",
    terms: {
      body: "Коллегия",
      bodyGenitive: "Коллегии",
      bodyInstrumental: "Коллегией",
      /** «Вынести (куда)»: для вынесения на Коллегию. */
      submitTarget: "на Коллегию",
      /** Кто раздаёт роли: обладатель уровня участника и выше. */
      member: "член Коллегии",
      participant: "участник Коллегии",
      /** Подпись выбора уровня в форме должности. */
      levelTitle: "Роль в Коллегии",
    },
  },
  managers: {
    id: "managers",
    navigationItem: "business.manager_initiatives",
    positionAccessField: "managerInitiativeAccess",
    capabilities: {
      view: "business.view_manager_initiatives",
      participant: "business.participate_manager_initiatives",
      secretary: "business.manage_manager_initiatives",
      chair: "business.approve_manager_initiatives",
    },
    apiPaths: {
      initiatives: "/api/manager-initiatives",
      meetings: "/api/manager-initiative-meetings",
      settings: "/api/manager-initiative-settings",
      effectGroups: "/api/manager-initiative-effect-groups",
    },
    notificationType: "manager_initiatives",
    assignmentRegistryId: "director",
    auditPrefixes: {
      initiative: "manager_initiative",
      meeting: "manager_initiative_meeting",
      settings: "manager_initiative_settings",
      reference: "manager_initiative_reference",
    },
    numberPrefixes: { initiative: "ИУ", meeting: "УЗ" },
    title: "Инициативы Управленцев",
    terms: {
      body: "Управленцы",
      bodyGenitive: "Управленцев",
      bodyInstrumental: "Управленцами",
      submitTarget: "на заседание Управленцев",
      member: "участник Инициатив Управленцев",
      participant: "участник Инициатив Управленцев",
      levelTitle: "Роль в Инициативах Управленцев",
    },
  },
} as const satisfies Record<string, {
  id: string;
  navigationItem: string;
  positionAccessField: string;
  capabilities: Record<Exclude<CollegiumInitiativeAccess, "none">, string>;
  apiPaths: Record<"initiatives" | "meetings" | "settings" | "effectGroups", string>;
  notificationType: string;
  assignmentRegistryId: AssignmentRegistryId;
  auditPrefixes: Record<"initiative" | "meeting" | "settings" | "reference", string>;
  numberPrefixes: Record<"initiative" | "meeting", string>;
  title: string;
  terms: Record<"body" | "bodyGenitive" | "bodyInstrumental" | "submitTarget" | "member" | "participant" | "levelTitle", string>;
}>;

export type InitiativeContourId = keyof typeof initiativeContours;
export type InitiativeContour = (typeof initiativeContours)[InitiativeContourId];
export const initiativeContourIds = Object.keys(initiativeContours) as InitiativeContourId[];

/** Неизвестный контур — ошибка, а не молчаливый переход к данным другого контура. */
export function readInitiativeContour(contourId: unknown): InitiativeContour {
  if (!initiativeContourIds.includes(contourId as InitiativeContourId)) {
    throw new Error("Unknown initiative contour.");
  }
  return initiativeContours[contourId as InitiativeContourId];
}

export type InitiativeNavigationItem = InitiativeContour["navigationItem"];
export const initiativeNavigationItems = initiativeContourIds.map(
  (id) => initiativeContours[id].navigationItem,
) as InitiativeNavigationItem[];

/** Контур вкладки должности; у остальных вкладок контура нет. */
export function readInitiativeContourByNavigationItem(
  navigationItem: string,
): InitiativeContour | undefined {
  return initiativeContourIds
    .map((id) => initiativeContours[id])
    .find((contour) => contour.navigationItem === navigationItem);
}

/** Контур, инициативы которого создают поручения в этом реестре. */
export function readInitiativeContourByAssignmentRegistry(
  registryId: AssignmentRegistryId,
): InitiativeContour | undefined {
  return initiativeContourIds
    .map((id) => initiativeContours[id])
    .find((contour) => contour.assignmentRegistryId === registryId);
}

/** Реестр поручений контура: его название и родительный падеж идут в тексты. */
export function readInitiativeAssignmentRegistry(contourId: InitiativeContourId) {
  return assignmentRegistries[initiativeContours[contourId].assignmentRegistryId];
}

export type CollegiumInitiativeCapability =
  InitiativeContour["capabilities"][Exclude<CollegiumInitiativeAccess, "none">];

export const collegiumInitiativeCapabilities = initiativeContourIds.flatMap(
  (id) => Object.values(initiativeContours[id].capabilities),
) as CollegiumInitiativeCapability[];

const rankedLevels = ["view", "participant", "secretary", "chair"] as const;

export function isCollegiumInitiativeAccess(
  value: unknown,
): value is CollegiumInitiativeAccess {
  return collegiumInitiativeAccessLevels.includes(
    value as CollegiumInitiativeAccess,
  );
}

/** Кумулятивный набор capability уровня контура: `chair` включает все младшие. */
export function resolveInitiativeCapabilities(
  contourId: InitiativeContourId,
  access: CollegiumInitiativeAccess,
): CollegiumInitiativeCapability[] {
  if (access === "none") return [];
  const { capabilities } = initiativeContours[contourId];
  const rank = rankedLevels.indexOf(access);
  return rankedLevels
    .slice(0, rank + 1)
    .map((level) => capabilities[level]);
}

/** Уровень контура читается по старшей capability; без вкладки уровня нет. */
export function readInitiativeAccess(
  contourId: InitiativeContourId,
  capabilities: readonly string[],
  navigationItems: readonly string[],
): CollegiumInitiativeAccess {
  const contour = initiativeContours[contourId];
  if (!navigationItems.includes(contour.navigationItem)) {
    return "none";
  }
  for (const level of [...rankedLevels].reverse()) {
    if (capabilities.includes(contour.capabilities[level])) return level;
  }
  return "view";
}

/** Поле уровня вкладки контура в записи должности и в теле запроса формы должности. */
export type InitiativePositionAccessField = InitiativeContour["positionAccessField"];

/** Уровни всех контуров у должности; поле каждого контура обязательно. */
export type InitiativePositionAccess = Record<InitiativePositionAccessField, CollegiumInitiativeAccess>;

/** Уровни всех контуров читаются обратно по capability и вкладкам должности. */
export function readInitiativePositionAccess(
  capabilities: readonly string[],
  navigationItems: readonly string[],
): InitiativePositionAccess {
  return Object.fromEntries(initiativeContourIds.map((id) => [
    initiativeContours[id].positionAccessField,
    readInitiativeAccess(id, capabilities, navigationItems),
  ])) as InitiativePositionAccess;
}

export const collegiumInitiativeStatuses = [
  "draft",
  "preliminary_review",
  "rework",
  "ready",
  "on_agenda",
  "in_discussion",
  "needs_elaboration",
  "approved_pilot",
  "approved_implementation",
  "board_referral",
  "in_progress",
  "result_confirmation",
  "done_confirmed",
  "done_unconfirmed",
  "suspended",
  "rejected",
  "closed",
] as const;

export type CollegiumInitiativeStatus =
  (typeof collegiumInitiativeStatuses)[number];

/**
 * Подписи статусов, одинаковые во всех контурах. Статус «В повестке …» называет
 * орган контура: полный набор — `initiativeContourLabels[контур].statuses`.
 */
export const collegiumInitiativeStatusLabels: Record<
  Exclude<CollegiumInitiativeStatus, "on_agenda">,
  string
> = {
  draft: "Черновик",
  preliminary_review: "На предварительной оценке",
  rework: "На доработке",
  ready: "Готова к рассмотрению",
  in_discussion: "На обсуждении",
  needs_elaboration: "Требуется дополнительная проработка",
  approved_pilot: "Одобрена к пилоту",
  approved_implementation: "Одобрена к внедрению",
  board_referral: "Подлежит вынесению на СД",
  in_progress: "В реализации",
  result_confirmation: "На подтверждении результата",
  done_confirmed: "Реализована с подтверждённым эффектом",
  done_unconfirmed: "Реализована без подтверждённого эффекта",
  suspended: "Приостановлена",
  rejected: "Отклонена",
  closed: "Закрыта",
};

/** Стандартные решения на контрольных точках (ТЗ 5.2). */
export const collegiumDecisions = [
  "accept_elaboration",
  "return_for_rework",
  "pilot",
  "implement",
  "create_assignments",
  "suspend",
  "reject",
  "board_materials",
  "confirm_effect",
  "effect_unconfirmed",
  "close",
] as const;

export type CollegiumDecision = (typeof collegiumDecisions)[number];

export const collegiumDecisionLabels: Record<CollegiumDecision, string> = {
  accept_elaboration: "Принять к дальнейшей проработке",
  return_for_rework: "Вернуть на доработку",
  pilot: "Провести пилот",
  implement: "Утвердить внедрение",
  create_assignments: "Создать поручения",
  suspend: "Приостановить",
  reject: "Отклонить",
  board_materials: "Подготовить материалы для Совета директоров",
  confirm_effect: "Подтвердить эффект",
  effect_unconfirmed: "Признать эффект неподтверждённым",
  close: "Закрыть инициативу",
};

/** Что инициатор может запросить у Коллегии в карточке. */
export const collegiumRequestedDecisions = [
  "accept_elaboration",
  "pilot",
  "implement",
  "create_assignments",
  "board_materials",
] as const satisfies readonly CollegiumDecision[];

export type CollegiumRequestedDecision =
  (typeof collegiumRequestedDecisions)[number];

export const collegiumReferenceKinds = ["direction", "effect_type", "risk_level", "site", "kpi"] as const;
export type CollegiumReferenceKind = (typeof collegiumReferenceKinds)[number];

export const collegiumReferenceKindLabels: Record<CollegiumReferenceKind, string> = {
  direction: "Направления",
  effect_type: "Типы эффекта",
  risk_level: "Уровни риска",
  site: "Участки",
  kpi: "KPI и единицы измерения",
};

/**
 * Значение справочника. Архивное не предлагается в новых правках, но остаётся
 * в старых карточках; значимость — только у уровней риска, единица — у KPI.
 */
export type CollegiumReferenceOption = {
  code: string;
  label: string;
  archived?: boolean;
  significant?: boolean;
  unit?: string;
};

export type CollegiumReference = Record<
  CollegiumReferenceKind,
  CollegiumReferenceOption[]
>;

export const collegiumCostVatOptions = ["with_vat", "without_vat"] as const;
export type CollegiumCostVat = (typeof collegiumCostVatOptions)[number];
export const collegiumCostVatLabels: Record<CollegiumCostVat, string> = {
  with_vat: "с НДС",
  without_vat: "без НДС",
};

export const collegiumRecurringPeriods = ["month", "year"] as const;
export type CollegiumRecurringPeriod =
  (typeof collegiumRecurringPeriods)[number];
export const collegiumRecurringPeriodLabels: Record<
  CollegiumRecurringPeriod,
  string
> = {
  month: "в месяц",
  year: "в год",
};

export const collegiumInitiativeRoleFields = [
  "ownerId",
  "executorId",
  "executionControllerId",
  "effectControllerId",
] as const;

export type CollegiumInitiativeRoleField =
  (typeof collegiumInitiativeRoleFields)[number];

export const maxCollegiumInitiativeRisks = 3;

/** Период ожидаемого эффекта; прежний свободный текст остаётся только для показа. */
export const collegiumEffectPeriods = ["month", "quarter", "year", "one_time"] as const;
export type CollegiumEffectPeriod = (typeof collegiumEffectPeriods)[number];
export const collegiumEffectPeriodLabels: Record<CollegiumEffectPeriod, string> = {
  month: "в месяц",
  quarter: "в квартал",
  year: "в год",
  one_time: "разово",
};

export const collegiumYesNoOptions = ["yes", "no"] as const;
export type CollegiumYesNo = (typeof collegiumYesNoOptions)[number];
export const collegiumYesNoLabels: Record<CollegiumYesNo, string> = { yes: "да", no: "нет" };

/** Риск с уровнем из справочника `risk_level`; старые записи — без уровня. */
export type CollegiumRiskInput = { text: string; levelCode: string };
export type CollegiumRisk = CollegiumRiskInput & { levelLabel: string };

/**
 * Редактируемые поля экспресс-карты (ТЗ 6.2). Суммы — канонический текст
 * `1234.50` или пустая строка; люди — `account:<userId>` или пустая строка.
 */
export type CollegiumInitiativeCardInput = {
  title: string;
  initiatorId: string;
  directionCode: string;
  effectTypeCodes: string[];
  problem: string;
  baselineValue: string;
  baselinePeriod: string;
  baselineSource: string;
  solution: string;
  changeScope: string;
  expectedEffectAmount: string;
  /** Код `CollegiumEffectPeriod`; в старых карточках — свободный текст. */
  expectedEffectPeriod: string;
  expectedEffectKind: string;
  effectMethod: string;
  oneTimeCostAmount: string;
  oneTimeCostVat: CollegiumCostVat | "";
  oneTimeCostSource: string;
  recurringCostAmount: string;
  recurringCostPeriod: CollegiumRecurringPeriod | "";
  capexAmount: string;
  internalResources: string;
  ownerId: string;
  executorId: string;
  executionControllerId: string;
  effectControllerId: string;
  plannedStart: string;
  plannedResult: string;
  kpiCriterion: string;
  kpiSource: string;
  risks: CollegiumRiskInput[];
  requestedDecision: CollegiumRequestedDecision | "";
  /** Входы ТЗ 7.2: меняется технология, рецептура, спецификация или контроль качества. */
  changesTechnology: CollegiumYesNo | "";
  /** Новый продукт, рынок или ключевой клиент. */
  newProductOrMarket: CollegiumYesNo | "";
  boardDecisionRequired: CollegiumYesNo | "";
};

/** Текстовые разделы полного паспорта (ТЗ 6.3). */
export const collegiumPassportTextFields = [
  "alternatives",
  "requirements",
  "impacts",
  "dependencies",
  "pilotPlan",
  "pilotStopConditions",
  "requiredAssignments",
  "ceoPosition",
  "draftDecision",
] as const;
export type CollegiumPassportTextField = (typeof collegiumPassportTextFields)[number];

/** Неотрицательные суммы паспорта, ₽; прогноз и постоянные OPEX — в год. */
export const collegiumPassportAmountFields = [
  "revenueForecast",
  "marginalIncomeForecast",
  "costSavingForecast",
  "preventedLossForecast",
  "capex",
  "oneTimeOpex",
  "recurringOpex",
  "internalCosts",
  "workingCapital",
] as const;
export type CollegiumPassportAmountField = (typeof collegiumPassportAmountFields)[number];

/** Сценарии — чистый годовой эффект со знаком, ₽. */
export const collegiumPassportScenarioFields = [
  "scenarioConservative",
  "scenarioBase",
  "scenarioOptimistic",
] as const;
export type CollegiumPassportScenarioField = (typeof collegiumPassportScenarioFields)[number];

/** Показатели ТЗ 11.3, которые можно заменить ручным значением с пояснением. */
export const collegiumEconomicsOverrideFields = ["netAnnualEffect", "paybackMonths", "roiPercent", "npv"] as const;
export type CollegiumEconomicsOverrideField = (typeof collegiumEconomicsOverrideFields)[number];

export const collegiumEconomicsOverrideLabels: Record<CollegiumEconomicsOverrideField, string> = {
  netAnnualEffect: "Чистый годовой эффект, ₽",
  paybackMonths: "Срок окупаемости, мес.",
  roiPercent: "ROI, %",
  npv: "NPV, ₽",
};

export const maxCollegiumScheduleRows = 60;
export const maxCollegiumMilestones = 20;

export type CollegiumPassportScheduleRow = {
  /** `ГГГГ-ММ`. */
  month: string;
  /** Затраты месяца, ₽. */
  cost: string;
  /** Эффект месяца, ₽. */
  effect: string;
};

export const collegiumConfirmationPeriods = ["week", "month", "quarter", "other"] as const;
export type CollegiumConfirmationPeriod = (typeof collegiumConfirmationPeriods)[number];
export const collegiumConfirmationPeriodLabels: Record<CollegiumConfirmationPeriod, string> = {
  week: "неделя",
  month: "месяц",
  quarter: "квартал",
  other: "иной период",
};

export const maxCollegiumPlannedEffects = 10;

/**
 * Плановый эффект (ТЗ 11.1–11.2). ID выдаёт сервер и сохраняет между ревизиями;
 * справочные значения хранятся кодом и подписью.
 */
export type CollegiumPlannedEffectInput = {
  /** Пусто — новый эффект, сервер выдаст ID. */
  id: string;
  effectTypeCode: string;
  directionCode: string;
  kpiCode: string;
  siteCode: string;
  baselineValue: string;
  baselinePeriod: string;
  targetValue: string;
  /** Плановый эффект, ₽ в год. */
  annualAmount: string;
  method: string;
  measurementStart: string;
  /** Пусто — без даты окончания. */
  measurementEnd: string;
  confirmationPeriod: CollegiumConfirmationPeriod | "";
  confirmationPeriodNote: string;
  /** Пояснение «это не дубль» к найденному похожему эффекту. */
  notDuplicateExplanation: string;
};

export type CollegiumPlannedEffect = CollegiumPlannedEffectInput & {
  effectTypeLabel: string;
  directionLabel: string;
  kpiLabel: string;
  kpiUnit: string;
  siteLabel: string;
};

/** Похожий эффект другой инициативы (ТЗ 11.2): направление, KPI, участок, вид, период. */
export type CollegiumEffectDuplicate = {
  effectId: string;
  initiativeId: string;
  initiativeNumber: string;
  initiativeTitle: string;
  otherEffectId: string;
};

export type CollegiumPassport = Record<CollegiumPassportTextField, string> &
  Record<CollegiumPassportAmountField, string> &
  Record<CollegiumPassportScenarioField, string> & {
    schedule: CollegiumPassportScheduleRow[];
    milestones: Array<{ date: string; text: string }>;
    /** Плановые эффекты; без них эффект экспресс-карты — неявный эффект `main`. */
    effects: CollegiumPlannedEffect[];
    overrides: Partial<Record<CollegiumEconomicsOverrideField, { value: string; explanation: string }>>;
  };

export type CollegiumPassportLabelField =
  CollegiumPassportTextField | CollegiumPassportAmountField | CollegiumPassportScenarioField | "schedule" | "milestones";

/** Без «Проекта решения …»: он называет орган контура, см. `initiativeContourLabels`. */
export const collegiumPassportFieldLabels: Record<
  Exclude<CollegiumPassportLabelField, "draftDecision">,
  string
> = {
  alternatives: "Альтернативы, включая «ничего не делать»",
  requirements: "Договоры, закупки, согласования, разрешения, сертификация, испытания",
  impacts: "Влияние на ТБ, промышленную безопасность, экологию и качество",
  dependencies: "Зависимости от поставщиков, клиентов, оборудования, персонала, финансирования",
  pilotPlan: "План пилота",
  pilotStopConditions: "Стоп-условия пилота",
  requiredAssignments: "Необходимые поручения",
  ceoPosition: "Позиция генерального директора",
  revenueForecast: "Прогноз выручки в год, ₽",
  marginalIncomeForecast: "Дополнительный маржинальный доход в год, ₽",
  costSavingForecast: "Экономия затрат в год, ₽",
  preventedLossForecast: "Предотвращённые потери в год, ₽",
  capex: "CAPEX, ₽",
  oneTimeOpex: "Разовые OPEX, ₽",
  recurringOpex: "Постоянные OPEX в год, ₽",
  internalCosts: "Внутренние затраты, ₽",
  workingCapital: "Потребность в оборотном капитале, ₽",
  scenarioConservative: "Консервативный сценарий: чистый эффект в год, ₽",
  scenarioBase: "Базовый сценарий: чистый эффект в год, ₽",
  scenarioOptimistic: "Оптимистичный сценарий: чистый эффект в год, ₽",
  schedule: "График затрат и эффекта по месяцам",
  milestones: "План внедрения с контрольными точками",
};

export type CollegiumPassportSaveRequest = {
  revision: number;
  passport: Omit<CollegiumPassport, "effects"> & { effects: CollegiumPlannedEffectInput[] };
  reason?: string;
  comment?: string;
};

/** Снимок хранит и код, и подпись справочника, чтобы история не менялась. */
export type CollegiumInitiativeCard = Omit<CollegiumInitiativeCardInput, "risks"> & {
  directionLabel: string;
  effectTypeLabels: string[];
  risks: CollegiumRisk[];
  /** Полный паспорт (ТЗ 6.3); сохраняется отдельным запросом. */
  passport?: CollegiumPassport;
};

export type CollegiumPerson = {
  id: string;
  displayName: string;
  position: string;
  /** Действующий аккаунт с вкладкой инициатив. */
  hasInitiativesTab: boolean;
};

export type CollegiumInitiative = {
  id: string;
  number: string;
  status: CollegiumInitiativeStatus;
  revision: number;
  card: CollegiumInitiativeCard;
  workflow: CollegiumInitiativeWorkflow;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
};

export type CollegiumInitiativeRevision = {
  revision: number;
  createdAt: string;
  authorDisplayName: string;
  status: CollegiumInitiativeStatus;
  /** `passport` — изменён полный паспорт. */
  changedFields: Array<keyof CollegiumInitiativeCardInput | "passport">;
  reason: string;
  comment: string;
  card: CollegiumInitiativeCard;
  /** Смена статуса; правка карточки события не имеет. */
  event?: CollegiumInitiativeEvent;
  /** Контроль эффекта на момент ревизии; в ревизиях до среза 10 отсутствует. */
  effectSnapshot?: CollegiumEffectSnapshot;
};

export type CollegiumInitiativePermissions = {
  canView: boolean;
  canParticipate: boolean;
  canManage: boolean;
  canApprove: boolean;
};

export type CollegiumInitiativeListResponse = {
  initiatives: CollegiumInitiative[];
  people: CollegiumPerson[];
  reference: CollegiumReference;
  permissions: CollegiumInitiativePermissions;
  /** Заседания для фильтра «Заседание Коллегии». */
  meetings: Array<{ id: string; number: string; meetingDate: string }>;
  /** Инициативы с просроченными связанными поручениями. */
  overdueIds: string[];
  /** Инициативы, которым по ТЗ 7.2 нужен полный паспорт. */
  passportRequiredIds: string[];
};

/**
 * Расчёт по экспресс-карте (ТЗ 11.3). Суммы — рубли `1234.50` в год (чистый
 * эффект со знаком), пустая строка — не определено (нет периода или затрат).
 */
export type CollegiumEconomics = {
  annualEffect: string;
  annualRecurringCost: string;
  netAnnualEffect: string;
  oneTimeCosts: string;
  /** `not_paying` — чистый эффект ≤ 0 при разовых затратах; `none` — не определено. */
  paybackStatus: "payback" | "not_paying" | "none";
  /** Месяцев, один знак после запятой. */
  paybackMonths: string;
  /** Процентов, один знак после запятой, со знаком. */
  roiPercent: string;
  /** Расчёт по полному паспорту, если в нём есть прогноз эффекта. */
  source: "express" | "passport";
  /** NPV, ₽; пусто — не требуется или не задана ставка. */
  npv: string;
  /** Срок реализации или график длиннее 12 месяцев. */
  npvRequired: boolean;
  /** Ручные значения паспорта с пояснением; расчётные остаются выше. */
  overrides: CollegiumPassport["overrides"];
};

export const collegiumPassportReasonCodes = [
  "one_time_cost",
  "capex",
  "technology",
  "new_product",
  "significant_risk",
  "payback",
  "board_decision",
  "status",
] as const;
export type CollegiumPassportReasonCode = (typeof collegiumPassportReasonCodes)[number];

/** Причина, по которой инициативе нужен полный паспорт (ТЗ 7.2). */
export type CollegiumPassportReason = { code: CollegiumPassportReasonCode; label: string };

export type CollegiumInitiativeDetailResponse = {
  initiative: CollegiumInitiative;
  revisions: CollegiumInitiativeRevision[];
  comments: CollegiumInitiativeComment[];
  attachments: CollegiumAttachment[];
  canEdit: boolean;
  canAttach: boolean;
  canComment: boolean;
  canResolveComments: boolean;
  /** Действия маршрута, доступные этому пользователю сейчас. */
  actions: CollegiumInitiativeAction[];
  /** Подписи незаполненных полей фильтра допуска; пусто — карточка готова. */
  missingAdmissionFields: string[];
  linkedAssignments: CollegiumLinkedAssignment[];
  summaryStatus: CollegiumSummaryStatus;
  /** Право отправки реестра Коллегии и подходящий статус инициативы. */
  canCreateAssignments: boolean;
  /**
   * Задача 154: председатель с правом отправки реестра может принять идею без
   * заседания — первое поручение сразу переводит её «В реализации».
   */
  canAcceptDirectly: boolean;
  canRecordResult: boolean;
  economics: CollegiumEconomics;
  /** Пусто — полный паспорт не требуется. */
  passportReasons: CollegiumPassportReason[];
  /** Незаполненные разделы паспорта по причинам; пусто — паспорт достаточен. */
  passportGaps: string[];
  canEditPassport: boolean;
  /** Похожие эффекты видимых инициатив. */
  effectDuplicates: CollegiumEffectDuplicate[];
  effectControl: CollegiumEffectControl;
  effectGroups: CollegiumEffectGroupView[];
  /** Роли, которые этот пользователь может сейчас назначить или заменить. */
  assignableRoles: CollegiumAssignableRole[];
};

export type CollegiumInitiativeSaveRequest = {
  card: CollegiumInitiativeCardInput;
  /** Ожидаемая ревизия при правке; без неё создаётся новая инициатива. */
  revision?: number;
  reason?: string;
  comment?: string;
};

/**
 * Подписи полей для формы, истории правок и списка незаполненных. Без «Что
 * требуется от …»: подпись называет орган контура, см. `initiativeContourLabels`.
 */
export const collegiumInitiativeFieldLabels: Record<
  Exclude<keyof CollegiumInitiativeCardInput, "requestedDecision">,
  string
> = {
  title: "Наименование идеи",
  initiatorId: "Инициатор",
  directionCode: "Направление",
  effectTypeCodes: "Тип эффекта",
  problem: "Описание проблемы / возможности",
  baselineValue: "Текущее состояние / базовая линия",
  baselinePeriod: "Период базовой линии",
  baselineSource: "Источник подтверждения",
  solution: "Предлагаемое решение",
  changeScope: "Что меняется",
  expectedEffectAmount: "Ожидаемый эффект, ₽",
  expectedEffectPeriod: "Период эффекта",
  expectedEffectKind: "Вид эффекта",
  effectMethod: "Методика расчёта",
  oneTimeCostAmount: "Разовые затраты, ₽",
  oneTimeCostVat: "НДС разовых затрат",
  oneTimeCostSource: "Источник финансирования",
  recurringCostAmount: "Постоянные затраты, ₽",
  recurringCostPeriod: "Период постоянных затрат",
  capexAmount: "CAPEX, ₽",
  internalResources: "Требуемые внутренние ресурсы",
  ownerId: "Владелец результата",
  executorId: "Предлагаемый исполнитель",
  executionControllerId: "Контролёр исполнения",
  effectControllerId: "Контролёр эффекта",
  plannedStart: "Плановая дата начала",
  plannedResult: "Плановая дата результата",
  kpiCriterion: "Критерий успеха",
  kpiSource: "Источник KPI",
  risks: "Топ-3 риска",
  changesTechnology: "Меняется технология, рецептура, спецификация или контроль качества",
  newProductOrMarket: "Новый продукт, рынок или ключевой клиент",
  boardDecisionRequired: "Требуется решение Совета директоров",
};

/** Действия маршрута среза 2; решения Коллегии применяются протоколом. */
export const collegiumInitiativeActions = [
  "submit_for_review",
  "admit",
  "return_for_rework",
  "suspend",
  "resume",
  "withdraw",
  "board_approve",
  "board_suspend",
  "board_reject",
  "complete_work",
  "confirm_effect",
  "reject_effect",
  "close",
  "reopen_effect",
] as const;

export type CollegiumInitiativeAction =
  (typeof collegiumInitiativeActions)[number];

export const collegiumInitiativeActionLabels: Record<
  CollegiumInitiativeAction,
  string
> = {
  submit_for_review: "Отправить на оценку",
  admit: "Допустить к рассмотрению",
  return_for_rework: "Вернуть на доработку",
  suspend: "Приостановить",
  resume: "Возобновить",
  withdraw: "Отозвать черновик",
  board_approve: "СД одобрил внедрение",
  board_suspend: "СД приостановил",
  board_reject: "СД отклонил",
  complete_work: "Работы завершены",
  confirm_effect: "Подтвердить эффект",
  reject_effect: "Эффект не подтверждён",
  close: "Закрыть инициативу",
  reopen_effect: "Корректировка эффекта",
};

/** Действия, для которых комментарий обязателен (ТЗ 5.2). */
export const collegiumActionsRequiringComment: readonly CollegiumInitiativeAction[] = [
  "return_for_rework",
  "suspend",
  "withdraw",
  "board_suspend",
  "board_reject",
  "reject_effect",
  "reopen_effect",
];

export type CollegiumReworkRequest = {
  remarks: string[];
  responsibleId: string;
  dueDate: string;
  readinessCriterion: string;
};

export type CollegiumInitiativeActionRequest = {
  action: CollegiumInitiativeAction;
  revision: number;
  comment?: string;
  rework?: CollegiumReworkRequest;
};

/** Служебное состояние маршрута, которое не входит в карточку. */
export type CollegiumInitiativeWorkflow = {
  /**
   * Первая отправка на оценку. До неё инициатива — личный черновик автора,
   * даже если её приостановили или отозвали.
   */
  submittedAt?: string;
  suspendedFrom?: CollegiumInitiativeStatus;
  result?: CollegiumInitiativeResult;
  /** Снимок фактического результата на момент подтверждения эффекта. */
  effectConfirmation?: {
    confirmedByDisplayName: string;
    confirmedAt: string;
    result: CollegiumInitiativeResult;
    /** Срез 10: подтверждённые эффекты; без него — прежняя сумма `result`. */
    effects?: CollegiumConfirmedEffect[];
  };
  /** Итог проверки эффекта; остаётся после закрытия для корректировки. */
  effectOutcome?: "confirmed" | "unconfirmed";
  /** Технический и финансовый верификаторы (`account:<userId>`). */
  verifiers?: CollegiumVerifiers;
  /** Заключения верификаторов. */
  verification?: Partial<Record<CollegiumVerifierRole, CollegiumSignature & { text: string }>>;
  /** Факты по ID планового эффекта. */
  effectFacts?: Record<string, CollegiumEffectFact>;
  /** Участие эффектов в совместных группах: копия доли из таблиц групп. */
  effectShares?: Record<string, { groupId: string; shareBp: number }>;
  /** Текущий вопрос повестки, пока инициатива `on_agenda`/`in_discussion`. */
  agenda?: { meetingId: string; meetingNumber: string; itemId: string };
  lastDecision?: CollegiumInitiativeLastDecision;
  /**
   * Задача 154: идею принял председатель без заседания и протокола, создав
   * поручение. Возможно, только пока нет `lastDecision`, поэтому вместе они не
   * встречаются и поручения по такой инициативе на протокол не ссылаются.
   */
  directAcceptance?: CollegiumDirectAcceptance;
  rework?: CollegiumReworkRequest & {
    requestedByDisplayName: string;
    requestedAt: string;
  };
};

export const collegiumVerifierRoles = ["technical", "financial"] as const;
export type CollegiumVerifierRole = (typeof collegiumVerifierRoles)[number];
export const collegiumVerifierRoleLabels: Record<CollegiumVerifierRole, string> = {
  technical: "Технический верификатор",
  financial: "Финансовый верификатор",
};

/**
 * Временные роли одной инициативы: член Коллегии назначает их любому
 * действующему сотруднику (`POST /:id/roles`), права действуют только на эту
 * инициативу, пока роль не заменена и инициатива не закрыта.
 */
export const collegiumAssignableRoles = [
  ...collegiumInitiativeRoleFields,
  "technicalId",
  "financialId",
] as const;
export type CollegiumAssignableRole = (typeof collegiumAssignableRoles)[number];

export const collegiumAssignableRoleLabels: Record<CollegiumAssignableRole, string> = {
  ownerId: collegiumInitiativeFieldLabels.ownerId,
  executorId: collegiumInitiativeFieldLabels.executorId,
  executionControllerId: collegiumInitiativeFieldLabels.executionControllerId,
  effectControllerId: collegiumInitiativeFieldLabels.effectControllerId,
  technicalId: collegiumVerifierRoleLabels.technical,
  financialId: collegiumVerifierRoleLabels.financial,
};

/** Тело `POST /:id/roles`: передаются только изменяемые роли. */
export type CollegiumRoleAssignmentRequest = {
  revision: number;
  reason: string;
} & Partial<Record<CollegiumAssignableRole, string>>;

export type CollegiumVerifiers = {
  technicalId: string;
  financialId: string;
  assignedByDisplayName: string;
  assignedAt: string;
};

export type CollegiumSignature = {
  byAccountId: string;
  byDisplayName: string;
  at: string;
};

/** Подписи эффекта: контролёр эффекта и финансовый верификатор. */
export const collegiumSignerRoles = ["controller", "financial"] as const;
export type CollegiumSignerRole = (typeof collegiumSignerRoles)[number];
export const collegiumSignerRoleLabels: Record<CollegiumSignerRole, string> = {
  controller: "Контролёр эффекта",
  financial: "Финансовый верификатор",
};

export type CollegiumVerdict = CollegiumSignature & {
  verdict: "confirmed" | "not_confirmed";
  comment: string;
  /** Версия факта, которую видел подписавший. */
  factVersion: number;
};

export type CollegiumEffectFactInput = {
  /** Фактический эффект, ₽ в год. */
  actualAmount: string;
  period: string;
  sources: string;
  calculation: string;
};

export type CollegiumEffectFact = CollegiumEffectFactInput & {
  version: number;
  recordedByUserId: string;
  recordedByDisplayName: string;
  recordedAt: string;
  verdicts: Partial<Record<CollegiumSignerRole, CollegiumVerdict>>;
};

export const collegiumEffectStatuses = ["not_checked", "in_review", "confirmed", "not_confirmed"] as const;
export type CollegiumEffectStatus = (typeof collegiumEffectStatuses)[number];
export const collegiumEffectStatusLabels: Record<CollegiumEffectStatus, string> = {
  not_checked: "Не проверено",
  in_review: "На проверке",
  confirmed: "Подтверждено",
  not_confirmed: "Не подтверждено",
};

/** Эффект в снимке подтверждения: план и факт ₽ в год, доля в базисных пунктах. */
export type CollegiumConfirmedEffect = {
  effectId: string;
  label: string;
  plannedAnnual: string;
  actualAmount: string;
  status: "confirmed" | "not_confirmed";
  shareBp: number;
  verdicts: Partial<Record<CollegiumSignerRole, CollegiumVerdict>>;
};

/** Строка контроля эффекта в карточке (ТЗ 11.1), считается сервером. */
export type CollegiumEffectControlRow = {
  effectId: string;
  label: string;
  plannedAnnual: string;
  fact?: CollegiumEffectFact;
  status: CollegiumEffectStatus;
  /** Отклонение факта от плана, ₽ и % (один знак), пусто — нет факта или плана. */
  deviationAmount: string;
  deviationPercent: string;
};

export type CollegiumEffectControl = {
  rows: CollegiumEffectControlRow[];
  canRecordFacts: boolean;
  /** Роль, в которой текущий пользователь может подписать, если может. */
  signerRole?: CollegiumSignerRole;
  /** Объединение эффектов в совместный: секретарь или финансовый верификатор с вкладкой. */
  canGroupEffects: boolean;
  /** Роль верификатора текущего пользователя для заключения. */
  verifierRole?: CollegiumVerifierRole;
};

/** Снимок контроля эффекта в ревизии события (ТЗ 16). */
export type CollegiumEffectSnapshot = Pick<
  CollegiumInitiativeWorkflow,
  "effectFacts" | "verifiers" | "verification" | "effectConfirmation" | "effectOutcome" | "effectShares"
>;

/** Единственный факт совместного эффекта; участникам копируется в `effectFacts`. */
export type CollegiumEffectGroupFact = CollegiumEffectFactInput & {
  version: number;
  recordedByUserId: string;
  recordedByDisplayName: string;
  recordedAt: string;
};

/** Совместный эффект в карточке участника (ТЗ 11.2). */
export type CollegiumEffectGroupView = {
  id: string;
  revision: number;
  fact?: CollegiumEffectGroupFact;
  members: Array<{
    initiativeId: string;
    /** Пусто, если инициатива участника не видна пользователю. */
    number: string;
    title: string;
    effectId: string;
    effectLabel: string;
    shareBp: number;
  }>;
  canEditShares: boolean;
  canRecordFact: boolean;
};

export type CollegiumEffectGroupSaveRequest = {
  /** Пусто — новая группа. */
  groupId?: string;
  revision?: number;
  /** Пустой список распускает группу. */
  members: Array<{ initiativeId: string; effectId: string; sharePercent: string }>;
};

export type CollegiumInitiativeEvent = {
  action: CollegiumInitiativeAction | CollegiumAgendaEvent;
  fromStatus: CollegiumInitiativeStatus;
  toStatus: CollegiumInitiativeStatus;
};

export const collegiumCommentKinds = ["comment", "question", "remark"] as const;
export type CollegiumCommentKind = (typeof collegiumCommentKinds)[number];
export const collegiumCommentKindLabels: Record<CollegiumCommentKind, string> = {
  comment: "Комментарий",
  question: "Вопрос автору",
  remark: "Замечание",
};

export type CollegiumInitiativeComment = {
  id: string;
  kind: CollegiumCommentKind;
  text: string;
  authorUserId: string;
  authorDisplayName: string;
  createdAt: string;
  resolvedAt?: string;
  resolvedByDisplayName?: string;
};

export const collegiumAttachmentLimits = {
  /**
   * mysql2 передаёт файл в SQL шестнадцатеричной строкой вдвое длиннее
   * содержимого: 7 МБ гарантированно укладываются в стандартный
   * `max_allowed_packet` MariaDB 16 МБ при записи и в синхронизации БД.
   */
  maxFileBytes: 7 * 1024 * 1024,
  maxOwnerBytes: 50 * 1024 * 1024,
  maxOwnerItems: 20,
  maxUrlLength: 2000,
  maxLabelLength: 250,
} as const;

export const collegiumAttachmentFileTypes = {
  pdf: { extensions: [".pdf"], contentType: "application/pdf", label: "PDF" },
  docx: {
    extensions: [".docx"],
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    label: "DOCX",
  },
  xlsx: {
    extensions: [".xlsx"],
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    label: "XLSX",
  },
  png: { extensions: [".png"], contentType: "image/png", label: "PNG" },
  jpeg: { extensions: [".jpg", ".jpeg"], contentType: "image/jpeg", label: "JPEG" },
} as const;

export type CollegiumAttachmentFileType = keyof typeof collegiumAttachmentFileTypes;

export type CollegiumAttachment = {
  id: string;
  kind: "file" | "link";
  label: string;
  fileName?: string;
  fileType?: CollegiumAttachmentFileType;
  sizeBytes?: number;
  url?: string;
  createdByDisplayName: string;
  createdAt: string;
};

/** События повестки в истории инициативы (срез 3). */
export const collegiumAgendaEvents = [
  "add_to_agenda",
  "remove_from_agenda",
  "start_discussion",
  "meeting_decision",
  "meeting_cancelled",
  "assignment_created",
  // Не повестка: решение председателя без заседания (задача 154).
  "direct_acceptance",
] as const;

export type CollegiumAgendaEvent = (typeof collegiumAgendaEvents)[number];

/** Без событий, называющих орган и реестр контура: см. `initiativeContourLabels`. */
export const collegiumAgendaEventLabels: Record<
  Exclude<CollegiumAgendaEvent, "meeting_decision" | "assignment_created">,
  string
> = {
  add_to_agenda: "Включена в повестку",
  remove_from_agenda: "Снята с повестки",
  start_discussion: "Начато обсуждение",
  direct_acceptance: "Принята председателем без заседания",
  meeting_cancelled: "Заседание отменено",
};

/** Решения, которые Коллегия принимает по вопросу повестки. */
export const collegiumMeetingDecisions = [
  "accept_elaboration",
  "return_for_rework",
  "pilot",
  "implement",
  "board_materials",
  "suspend",
  "reject",
] as const satisfies readonly CollegiumDecision[];

export type CollegiumMeetingDecision = (typeof collegiumMeetingDecisions)[number];

export const collegiumMeetingDecisionStatuses: Record<
  CollegiumMeetingDecision,
  CollegiumInitiativeStatus
> = {
  accept_elaboration: "needs_elaboration",
  return_for_rework: "rework",
  pilot: "approved_pilot",
  implement: "approved_implementation",
  board_materials: "board_referral",
  suspend: "suspended",
  reject: "rejected",
};

export const collegiumMeetingDecisionsRequiringComment: readonly CollegiumMeetingDecision[] = [
  "return_for_rework",
  "suspend",
  "reject",
];

export const collegiumMeetingFormats = ["in_person", "video", "mixed"] as const;
export type CollegiumMeetingFormat = (typeof collegiumMeetingFormats)[number];
export const collegiumMeetingFormatLabels: Record<CollegiumMeetingFormat, string> = {
  in_person: "Очно",
  video: "ВКС",
  mixed: "Смешанно",
};

export const collegiumMeetingStatuses = ["planned", "approved", "cancelled"] as const;
export type CollegiumMeetingStatus = (typeof collegiumMeetingStatuses)[number];
export const collegiumMeetingStatusLabels: Record<CollegiumMeetingStatus, string> = {
  planned: "Запланировано",
  approved: "Протокол утверждён",
  cancelled: "Отменено",
};

export type CollegiumMeetingDetailsInput = {
  meetingDate: string;
  meetingTime: string;
  format: CollegiumMeetingFormat;
  location: string;
  participantIds: string[];
  absentIds: string[];
  quorumNote: string;
};

export type CollegiumItemDecision = {
  decision: CollegiumMeetingDecision;
  comment: string;
  responsibleIds: string[];
  dueDate: string;
  kpi: string;
  dissent: string;
  rework?: CollegiumReworkRequest;
};

export type CollegiumMeetingItem = {
  id: string;
  order: number;
  initiativeId: string;
  initiativeNumber: string;
  /** «Версия для заседания»: карточка на момент включения в повестку. */
  snapshot: { revision: number; card: CollegiumInitiativeCard };
  speakerId: string;
  participantIds: string[];
  durationMinutes: number;
  discussionStartedAt?: string;
  decision?: CollegiumItemDecision;
  removedAt?: string;
  removedByDisplayName?: string;
};

export type CollegiumProtocol = {
  text: string;
  /** Версия повестки, по которой сформирован проект; утверждается только актуальный. */
  agendaVersion?: number;
  /** Номер протокола равен номеру заседания; присваивается при утверждении. */
  number?: string;
  approvedAt?: string;
  approvedByDisplayName?: string;
};

export type CollegiumMeeting = CollegiumMeetingDetailsInput & {
  id: string;
  number: string;
  status: CollegiumMeetingStatus;
  revision: number;
  items: CollegiumMeetingItem[];
  /** Растёт при любом изменении реквизитов, повестки или решений. */
  agendaVersion?: number;
  protocol: CollegiumProtocol;
  cancelComment?: string;
  createdByDisplayName: string;
  createdAt: string;
  updatedAt: string;
};

export type CollegiumMeetingListResponse = {
  meetings: Array<Pick<
    CollegiumMeeting,
    "id" | "number" | "status" | "meetingDate" | "meetingTime" | "format" | "updatedAt"
  > & { itemCount: number }>;
  permissions: CollegiumInitiativePermissions;
};

export type CollegiumMeetingDetailResponse = {
  meeting: CollegiumMeeting;
  attachments: CollegiumAttachment[];
  people: CollegiumPerson[];
  /** Инициативы, которые секретарь может включить в повестку. */
  readyInitiatives: Array<Pick<CollegiumInitiative, "id" | "number" | "revision"> & { title: string }>;
  canManage: boolean;
  canApprove: boolean;
};

/** Решение председателя без заседания (задача 154); дата — по Москве. */
export type CollegiumDirectAcceptance = {
  acceptedByDisplayName: string;
  acceptedOn: string;
  /** Поручение, которым идея принята в работу. */
  assignmentNumber: string;
};

/** Последнее решение Коллегии в инициативе — для предзаполнения поручений. */
export type CollegiumInitiativeLastDecision = {
  meetingId: string;
  meetingNumber: string;
  meetingDate: string;
  protocolNumber: string;
  itemOrder: number;
  decision: CollegiumMeetingDecision;
};

/**
 * Настройки модуля (ТЗ 14). Пустая строка или пустой список — «не задано»:
 * условие полного паспорта не срабатывает, NPV не считается, в отчёт СД идут
 * все просроченные поручения.
 */
export type CollegiumSettingsInput = {
  /** Порог разовых затрат для полного паспорта, ₽ (`1234.50`). */
  oneTimeCostThreshold: string;
  /** Порог CAPEX для полного паспорта, ₽. */
  capexThreshold: string;
  /** Норматив срока окупаемости, месяцев (`18` или `18.5`). */
  paybackNormMonths: string;
  /** Ставка дисконтирования для NPV, % годовых. */
  discountRatePercent: string;
  /** Значения «Важности» поручения, считающиеся критическими. */
  criticalImportance: string[];
};

export type CollegiumSettings = CollegiumSettingsInput & {
  revision: number;
  updatedByDisplayName: string;
  updatedAt: string;
};

export type CollegiumSettingsResponse = {
  settings: CollegiumSettings;
  /** Все значения, включая архивные. */
  reference: CollegiumReference;
  canEditReference: boolean;
  canEditSettings: boolean;
};

export type CollegiumReferenceCreateInput = {
  kind: CollegiumReferenceKind;
  label: string;
  unit?: string;
};

export type CollegiumReferenceUpdateInput = {
  label?: string;
  unit?: string;
  archived?: boolean;
  /** Сдвиг на одну позицию. */
  move?: "up" | "down";
  /** Значимость уровня риска; меняет только председатель. */
  significant?: boolean;
};

export const collegiumResultConclusions = ["achieved", "partial", "not_achieved"] as const;
export type CollegiumResultConclusion = (typeof collegiumResultConclusions)[number];
export const collegiumResultConclusionLabels: Record<CollegiumResultConclusion, string> = {
  achieved: "Достигнут",
  partial: "Частично достигнут",
  not_achieved: "Не достигнут",
};

export type CollegiumInitiativeResultInput = {
  description: string;
  actualEffectAmount: string;
  source: string;
  conclusion: CollegiumResultConclusion | "";
};

export type CollegiumInitiativeResult = CollegiumInitiativeResultInput & {
  recordedByDisplayName: string;
  recordedAt: string;
};

/** Поручение реестра Коллегии, созданное из инициативы (обратная связь, ТЗ 10.4). */
export type CollegiumLinkedAssignment = {
  id: string;
  number: string;
  summary: string;
  status: string;
  deadline: string;
  completedOn: string;
  responsibleName: string;
  isOverdue: boolean;
};

/** Сводный статус исполнения инициативы (ТЗ 10.4). */
export const collegiumSummaryStatuses = [
  "not_started",
  "in_preparation",
  "in_pilot",
  "in_implementation",
  "overdue",
  "awaiting_confirmation",
  "effect_confirmed",
  "effect_unconfirmed",
  "suspended",
  "closed",
] as const;
export type CollegiumSummaryStatus = (typeof collegiumSummaryStatuses)[number];
export const collegiumSummaryStatusLabels: Record<CollegiumSummaryStatus, string> = {
  not_started: "Не начата",
  in_preparation: "В подготовке",
  in_pilot: "В пилоте",
  in_implementation: "В реализации",
  overdue: "Просрочена",
  awaiting_confirmation: "Ожидает подтверждения",
  effect_confirmed: "Эффект подтверждён",
  effect_unconfirmed: "Эффект не подтверждён",
  suspended: "Приостановлена",
  closed: "Закрыта",
};

/** Стадии реестра (ТЗ 13.2): группы статусов для фильтра. */
export const collegiumInitiativeStages = [
  "preparation",
  "collegium",
  "implementation",
  "result",
  "suspended",
  "closed",
] as const;
export type CollegiumInitiativeStage = (typeof collegiumInitiativeStages)[number];
/** Без стадии рассмотрения: она называет орган контура, см. `initiativeContourLabels`. */
export const collegiumInitiativeStageLabels: Record<Exclude<CollegiumInitiativeStage, "collegium">, string> = {
  preparation: "Подготовка",
  implementation: "Пилот и внедрение",
  result: "Подтверждение результата",
  suspended: "Приостановлены",
  closed: "Отклонены и закрыты",
};
export const collegiumInitiativeStageStatuses: Record<
  CollegiumInitiativeStage,
  readonly CollegiumInitiativeStatus[]
> = {
  preparation: ["draft", "preliminary_review", "rework", "ready", "needs_elaboration"],
  collegium: ["on_agenda", "in_discussion", "board_referral"],
  implementation: ["approved_pilot", "approved_implementation", "in_progress"],
  result: ["result_confirmation", "done_confirmed", "done_unconfirmed"],
  suspended: ["suspended"],
  closed: ["rejected", "closed"],
};

/**
 * Фильтры реестра (ТЗ 13.2). Даты — `YYYY-MM-DD` по дате создания; суммы —
 * канонические рубли; люди — `account:<userId>`. Срок окупаемости и уровни
 * риска появятся с полным паспортом (очередь 3).
 */
export type CollegiumInitiativeFilters = {
  query?: string;
  createdFrom?: string;
  createdTo?: string;
  initiatorId?: string;
  ownerId?: string;
  executorId?: string;
  controllerId?: string;
  directionCode?: string;
  status?: CollegiumInitiativeStatus;
  stage?: CollegiumInitiativeStage;
  effectTypeCode?: string;
  costMin?: string;
  costMax?: string;
  plannedEffectMin?: string;
  plannedEffectMax?: string;
  actualEffectMin?: string;
  actualEffectMax?: string;
  meetingId?: string;
  boardDecision?: "yes";
  overdue?: "yes";
  risk?: string;
  riskLevelCode?: string;
  /** Окупаемость не больше N месяцев (неокупаемые и неопределённые не входят). */
  paybackMax?: string;
  passportRequired?: "yes";
  /** Где пользователь автор или в любой роли карточки. */
  mine?: "yes";
};

export const collegiumInitiativeFilterKeys = [
  "query",
  "createdFrom",
  "createdTo",
  "initiatorId",
  "ownerId",
  "executorId",
  "controllerId",
  "directionCode",
  "status",
  "stage",
  "effectTypeCode",
  "costMin",
  "costMax",
  "plannedEffectMin",
  "plannedEffectMax",
  "actualEffectMin",
  "actualEffectMax",
  "meetingId",
  "boardDecision",
  "overdue",
  "risk",
  "riskLevelCode",
  "paybackMax",
  "passportRequired",
  "mine",
] as const satisfies readonly (keyof CollegiumInitiativeFilters)[];

/** Пункт списка «Требует моего действия» (уведомление в интерфейсе, ТЗ 12.1). */
export type CollegiumAttentionItem = {
  initiativeId: string;
  number: string;
  title: string;
  reason: string;
};

type CollegiumInitiativeRef = { id: string; number: string; title: string };

/** Дашборд Коллегии (ТЗ 13.1); суммы — канонические рубли `1234.50`. */
export type CollegiumDashboard = {
  generatedOn: string;
  total: number;
  statusCounts: Array<{ status: CollegiumInitiativeStatus; count: number }>;
  awaitingReview: number;
  rework: number;
  reworkOverdue: number;
  inPilot: number;
  inImplementation: number;
  overdueAssignments: number;
  plannedEffect: string;
  confirmedEffect: string;
  effectByDirection: Array<{ directionCode: string; directionLabel: string; planned: string; confirmed: string }>;
  nextMeeting?: {
    id: string;
    number: string;
    meetingDate: string;
    meetingTime: string;
    items: CollegiumInitiativeRef[];
  };
  unconfirmed: CollegiumInitiativeRef[];
  boardDecisions: CollegiumInitiativeRef[];
  topByEffect: Array<CollegiumInitiativeRef & { expectedEffect: string; status: CollegiumInitiativeStatus }>;
  topRisks: Array<CollegiumInitiativeRef & { risk: string; levelCode: string; levelLabel: string; expectedEffect: string }>;
};

/** Квартальный отчёт для Совета директоров (ТЗ 13.3); суммы — рубли `1234.50`. */
export type CollegiumBoardReport = {
  /** `ГГГГ-QN`. */
  quarter: string;
  from: string;
  to: string;
  generatedOn: string;
  /** Состояние на конец квартала (или на сегодня для текущего). */
  asOf: string;
  total: number;
  approved: number;
  implemented: number;
  rejected: number;
  suspended: number;
  plannedEffect: string;
  confirmedEffect: string;
  keyImplemented: Array<CollegiumInitiativeRef & { confirmedEffect: string }>;
  deviations: Array<CollegiumInitiativeRef & {
    effectLabel: string;
    plannedAnnual: string;
    actualAmount: string;
    deviationAmount: string;
    deviationPercent: string;
  }>;
  boardDecisions: CollegiumInitiativeRef[];
  keyRisks: Array<CollegiumInitiativeRef & { risk: string; levelLabel: string }>;
  /** Просроченные поручения по инициативам; `critical` — по настройке «Важности». */
  overdueAssignments: Array<{
    initiativeNumber: string;
    number: string;
    summary: string;
    deadline: string;
    importance: string;
    critical: boolean;
  }>;
};

/**
 * Задача 153: подписи, в которых назван орган или реестр поручений контура.
 * Полные наборы читать только отсюда: общие записи выше этих ключей не
 * содержат, поэтому поиск подписи по произвольному ключу без контура не
 * компилируется.
 */
export type InitiativeContourLabels = {
  statuses: Record<CollegiumInitiativeStatus, string>;
  fields: Record<keyof CollegiumInitiativeCardInput, string>;
  passportFields: Record<CollegiumPassportLabelField, string>;
  agendaEvents: Record<CollegiumAgendaEvent, string>;
  stages: Record<CollegiumInitiativeStage, string>;
};

function buildInitiativeContourLabels(contour: InitiativeContour): InitiativeContourLabels {
  const { bodyGenitive, bodyInstrumental } = contour.terms;
  const registry = assignmentRegistries[contour.assignmentRegistryId];
  return {
    statuses: { ...collegiumInitiativeStatusLabels, on_agenda: `В повестке ${bodyGenitive}` },
    fields: { ...collegiumInitiativeFieldLabels, requestedDecision: `Что требуется от ${bodyGenitive}` },
    passportFields: {
      ...collegiumPassportFieldLabels,
      draftDecision: `Проект решения ${bodyGenitive} или Совета директоров`,
    },
    agendaEvents: {
      ...collegiumAgendaEventLabels,
      meeting_decision: `Решение ${bodyGenitive} по протоколу`,
      assignment_created: `Создано поручение ${registry.ownerGenitive}`,
    },
    stages: { ...collegiumInitiativeStageLabels, collegium: `Рассмотрение ${bodyInstrumental} и СД` },
  };
}

export const initiativeContourLabels = Object.fromEntries(
  initiativeContourIds.map((id) => [id, buildInitiativeContourLabels(initiativeContours[id])]),
) as Record<InitiativeContourId, InitiativeContourLabels>;
