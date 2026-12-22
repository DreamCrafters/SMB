/**
 * Задача 161 и «Положение о ведении оперативного складского учёта готовой продукции»
 * (приказ ГД № 195 от 08.12.2026): раздел «Оперативный складской учёт».
 *
 * Позиция — партия готовой продукции одной марки с её характеристиками; ОТК вносит
 * выпуск. Менеджер по продажам (и генеральный директор) отправляет заявку на
 * бронирование, склад подтверждает или отклоняет её и вносит отгрузки, в том числе
 * частичные. «Забронировано» — подтверждённое складом и ещё не отгруженное
 * количество; «доступно» — остаток минус забронированное. Остаток меняется только
 * операциями реестра «Движение по складу»: поступлением, отгрузкой и корректировкой
 * с обязательным комментарием; строки реестра не удаляются.
 */

export const productWarehouseNavigationItem = "business.product_warehouse";

export const productWarehouseViewCapability = "business.view_product_warehouse";

/** Роли раздела. Должность может совмещать несколько ролей. */
export const productWarehouseRoles = ["output", "sales", "director", "warehouse"] as const;

export type ProductWarehouseRole = (typeof productWarehouseRoles)[number];

/**
 * Уровень доступа должности к вкладке. Как у «ЖД Вагонов», уровень отдельной
 * колонкой не хранится, а выводится из набора capability должности.
 */
export const productWarehouseAccessLevels = [
  "none",
  "view",
  "output",
  "sales",
  "director",
  "warehouse",
] as const;

export type ProductWarehouseAccessLevel = (typeof productWarehouseAccessLevels)[number];
export type ProductWarehouseAccess = ProductWarehouseAccessLevel | ProductWarehouseRole[];

export const productWarehouseRoleCapabilities = {
  output: "business.enter_product_warehouse_output",
  sales: "business.reserve_product_warehouse",
  director: "business.reserve_product_warehouse_all",
  warehouse: "business.process_product_warehouse_reservations",
} as const satisfies Record<ProductWarehouseRole, string>;

/** Подписи ролей для настройки должности, журнала действий и самого раздела. */
export const productWarehouseAccessOptions: ReadonlyArray<{
  id: Exclude<ProductWarehouseAccessLevel, "none">;
  label: string;
}> = [
  { id: "view", label: "Только просмотр" },
  { id: "output", label: "Внесение выпуска (ОТК)" },
  { id: "sales", label: "Бронирование, только свои брони (менеджер по продажам)" },
  { id: "director", label: "Бронирование, все брони (генеральный директор)" },
  { id: "warehouse", label: "Подтверждение броней и отгрузка (склад)" },
];

export function isProductWarehouseRole(value: unknown): value is ProductWarehouseRole {
  return (productWarehouseRoles as readonly unknown[]).includes(value);
}

export function isProductWarehouseAccess(value: unknown): value is ProductWarehouseAccess {
  return Array.isArray(value)
    ? value.length > 0 &&
        value.length <= productWarehouseRoles.length &&
        value.every(isProductWarehouseRole) &&
        new Set(value).size === value.length
    : (productWarehouseAccessLevels as readonly unknown[]).includes(value);
}

/** Канонический порядок ролей; одиночное значение и набор читаются одинаково. */
export function readProductWarehouseAccessRoles(
  access: ProductWarehouseAccess,
): ProductWarehouseRole[] {
  const selected: readonly string[] = Array.isArray(access) ? access : [access];
  return productWarehouseRoles.filter((role) => selected.includes(role));
}

/** Роли выводятся из capability, поэтому сервер и браузер читают их одинаково. */
export function resolveProductWarehouseRoles(
  capabilities: readonly string[],
): ProductWarehouseRole[] {
  return productWarehouseRoles.filter((role) =>
    capabilities.includes(productWarehouseRoleCapabilities[role]),
  );
}

export function formatProductWarehouseAccess(access: ProductWarehouseAccess) {
  const roles = readProductWarehouseAccessRoles(access);
  return productWarehouseAccessOptions
    .filter(({ id }) => id === "view" ? roles.length === 0 : roles.includes(id))
    .map(({ label }) => label)
    .join(", ");
}

/** Бронь создаёт менеджер по продажам; генеральный директор — тоже (п. 6.8 Положения). */
export function canReserveProductWarehouse(roles: readonly ProductWarehouseRole[]) {
  return roles.includes("sales") || roles.includes("director");
}

/** Расхождения устраняют корректировкой ОТК и склад (п. 11.1 Положения). */
export function canCorrectProductWarehouseStock(roles: readonly ProductWarehouseRole[]) {
  return roles.includes("output") || roles.includes("warehouse");
}

/**
 * Менеджер по продажам видит только свои брони и свои отгрузки (матрица прав,
 * приложение В); любая другая роль и просмотр раздела показывают все сделки.
 */
export function readProductWarehouseDealsVisibility(
  roles: readonly ProductWarehouseRole[],
): ProductWarehouseDealsVisibility {
  return roles.includes("sales") && roles.every((role) => role === "sales") ? "own" : "all";
}

export type ProductWarehouseDealsVisibility = "all" | "own";

/**
 * Шамот в составе изделия — список из задачи 161. Поле есть только в экземпляре НМОУ
 * (`!isInstanceRestricted(SMB_INSTANCE_NAVIGATION)`); в остальных экземплярах оно пустое.
 */
export const productWarehouseChamotteOptions = ["ШГР-28", "ШГР-35", "ШГР-К", "Лом"] as const;
export type ProductWarehouseChamotte = (typeof productWarehouseChamotteOptions)[number];

export const productWarehouseDamageOptions = ["Нет", "Сколы", "Трещины"] as const;
export type ProductWarehouseDamage = (typeof productWarehouseDamageOptions)[number];

export const productWarehouseLimits = {
  brandMaxLength: 120,
  normativeMaxLength: 255,
  companyMaxLength: 255,
  storageLocationMaxLength: 120,
  commentMaxLength: 1000,
  requestNumberMaxLength: 100,
  documentNumberMaxLength: 100,
  maxPieces: 9_999_999,
  maxPiecesPerPallet: 99_999,
  maxStrength: 99_999.99,
  strengthDecimals: 2,
  maxPalletWeight: 999.999,
  palletWeightDecimals: 3,
  maxReservationLines: 50,
  /** Сколько броней склад подтверждает одним нажатием «Подтвердить выбранные». */
  maxConfirmations: 200,
  /** Сколько броней клиента склад отгружает по одному отгрузочному документу. */
  maxShipmentLines: 200,
  minDate: "2000-01-01",
  maxDate: "2100-12-31",
} as const;

export type ProductWarehouseItem = {
  id: string;
  productBrand: string;
  /** Пустая строка, если норматив не указан. */
  normativeDocument: string;
  stockPieces: number;
  /** Подтверждено складом и ещё не отгружено. */
  reservedPieces: number;
  /** Заявки на подтверждении: ещё не забронированы. */
  pendingPieces: number;
  /** Остаток минус забронированное. */
  availablePieces: number;
  releaseDate: string;
  /** `null` в экземпляре без шамота (`chamotteEnabled: false`). */
  chamotte: ProductWarehouseChamotte | null;
  mechanicalDamage: ProductWarehouseDamage;
  hasMeltdowns: boolean;
  /** Н/мм² (МПа); десятичная строка с точкой, без лишних нулей. */
  mechanicalStrength: string | null;
  piecesPerPallet: number | null;
  /** Тонны; десятичная строка с точкой, без лишних нулей. */
  palletWeight: string | null;
  /** Место хранения (задача 163); пустая строка, если не указано. */
  storageLocation: string;
  createdByDisplayName: string;
  createdAt: string;
  updatedByDisplayName: string;
  updatedAt: string;
};

export const productWarehouseReservationStatuses = [
  "pending",
  "confirmed",
  "partially_shipped",
  "rejected",
  "closed",
  "cancelled",
] as const;

export type ProductWarehouseReservationStatus =
  (typeof productWarehouseReservationStatuses)[number];

export const productWarehouseReservationStatusLabels: Record<
  ProductWarehouseReservationStatus,
  string
> = {
  pending: "На подтверждении",
  confirmed: "Подтверждена",
  partially_shipped: "Частично отгружена",
  rejected: "Отклонена",
  closed: "Закрыта",
  cancelled: "Отменена",
};

/** Подтверждённая бронь держит неотгруженное количество за клиентом. */
export function isHoldingProductWarehouseReservation(
  status: ProductWarehouseReservationStatus,
) {
  return status === "confirmed" || status === "partially_shipped";
}

/** Заявка ещё в работе: ждёт склада, держит количество или ждёт исправления менеджером. */
export function isOpenProductWarehouseReservation(status: ProductWarehouseReservationStatus) {
  return status !== "closed" && status !== "cancelled";
}

export type ProductWarehouseReservation = {
  id: string;
  itemId: string;
  companyId: string;
  companyName: string;
  productBrand: string;
  normativeDocument: string;
  releaseDate: string;
  quantityPieces: number;
  shippedPieces: number;
  /** Количество брони минус отгруженное. */
  remainingPieces: number;
  status: ProductWarehouseReservationStatus;
  /** Номер заявки или договора; пустая строка, если не указан. */
  requestNumber: string;
  desiredShipmentDate: string | null;
  isUrgent: boolean;
  comment: string;
  /** Заявку создал текущий пользователь: исправить, отозвать и отменить можно только свою. */
  isOwn: boolean;
  requestedByDisplayName: string;
  requestedAt: string;
  /** Последняя отправка складу: при повторной отправке после исправления — её время. */
  submittedAt: string;
  isResubmitted: boolean;
  decidedByDisplayName: string | null;
  decidedAt: string | null;
  decisionComment: string;
  cancelRequestedByDisplayName: string | null;
  cancelRequestedAt: string | null;
  cancelRequestComment: string;
  closedByDisplayName: string | null;
  closedAt: string | null;
};

export const productWarehouseMovementKinds = ["receipt", "shipment", "correction"] as const;
export type ProductWarehouseMovementKind = (typeof productWarehouseMovementKinds)[number];

export const productWarehouseMovementKindLabels: Record<ProductWarehouseMovementKind, string> = {
  receipt: "Поступление",
  shipment: "Отгрузка",
  correction: "Корректировка",
};

/** Строка реестра «Движение по складу» (приложение Г Положения). */
export type ProductWarehouseMovement = {
  id: string;
  itemId: string;
  kind: ProductWarehouseMovementKind;
  /** Изменение остатка: поступление — плюс, отгрузка — минус, корректировка — со знаком. */
  changePieces: number;
  stockAfterPieces: number;
  reservationId: string | null;
  companyName: string;
  /** Остаток брони после отгрузки. */
  reservationRemainingPieces: number | null;
  documentNumber: string;
  documentDate: string | null;
  comment: string;
  /** Позиция на момент операции. */
  productBrand: string;
  normativeDocument: string;
  releaseDate: string;
  createdByDisplayName: string;
  createdAt: string;
};

export type ProductWarehouseCompany = {
  id: string;
  name: string;
};

/** Марка из Журнала марок и её норматив — для заполнения позиции. */
export type ProductWarehouseBrandOption = {
  name: string;
  normativeDocument: string;
};

export type ProductWarehouseResponse = {
  /** Поле «Шамот в составе» ведётся только в экземпляре НМОУ; решает сервер. */
  chamotteEnabled: boolean;
  roles: ProductWarehouseRole[];
  /** `own` — менеджер видит только свои брони и отгрузки по ним. */
  dealsVisibility: ProductWarehouseDealsVisibility;
  items: ProductWarehouseItem[];
  reservations: ProductWarehouseReservation[];
  companies: ProductWarehouseCompany[];
  movements: ProductWarehouseMovement[];
  /** Только ОТК (роль «Внесение выпуска»); остальным — пустой список. */
  brandOptions: ProductWarehouseBrandOption[];
};

export type ProductWarehouseItemSubmission = {
  productBrand: string;
  normativeDocument: string;
  /** Только при внесении выпуска: потом остаток меняют операции реестра. */
  stockPieces?: string;
  releaseDate: string;
  /** В экземпляре без шамота не отправляется (или пусто). */
  chamotte?: string | null;
  mechanicalDamage: string;
  hasMeltdowns: boolean;
  mechanicalStrength: string;
  piecesPerPallet: string;
  palletWeight: string;
  storageLocation: string;
};

export type ValidatedProductWarehouseItem = {
  productBrand: string;
  normativeDocument: string | null;
  releaseDate: string;
  chamotte: ProductWarehouseChamotte | null;
  mechanicalDamage: ProductWarehouseDamage;
  hasMeltdowns: boolean;
  mechanicalStrength: string | null;
  piecesPerPallet: number | null;
  palletWeight: string | null;
  storageLocation: string | null;
};

/** Заявка менеджера (приложение Б): одна строка остатков — одна бронь. */
export type ProductWarehouseReservationRequest = {
  lines: { itemId: string; quantityPieces: string }[];
  companyName: string;
  requestNumber: string;
  desiredShipmentDate: string;
  isUrgent: boolean;
  comment: string;
};

export type ValidatedProductWarehouseReservationDetails = {
  companyName: string;
  requestNumber: string | null;
  desiredShipmentDate: string | null;
  isUrgent: boolean;
  comment: string | null;
};

export type ValidatedProductWarehouseReservationRequest = ValidatedProductWarehouseReservationDetails & {
  lines: { itemId: string; quantityPieces: number }[];
};

/** Исправленная после отклонения заявка. */
export type ProductWarehouseResubmission = Omit<ProductWarehouseReservationRequest, "lines"> & {
  quantityPieces: string;
};

export type ValidatedProductWarehouseResubmission = ValidatedProductWarehouseReservationDetails & {
  quantityPieces: number;
};

export const productWarehouseDecisions = ["confirm", "reject"] as const;
export type ProductWarehouseDecision = (typeof productWarehouseDecisions)[number];

export type ValidatedProductWarehouseDecision = {
  decision: ProductWarehouseDecision;
  comment: string | null;
};

/**
 * Подтверждению не хватило свободного остатка (доработка задачи 161): сервер
 * называет заявку и числа, а склад тут же отклоняет её с готовым комментарием.
 */
export type ProductWarehouseShortage = {
  reservationId: string;
  quantityPieces: number;
  /** Свободно под эту заявку; в пачке — после отмеченных вместе с ней более ранних заявок. */
  availablePieces: number;
};

export type ProductWarehouseShipmentSubmission = {
  quantityPieces: string;
  documentNumber: string;
  documentDate: string;
  comment: string;
};

export type ValidatedProductWarehouseShipment = {
  quantityPieces: number;
  documentNumber: string;
  documentDate: string;
  comment: string | null;
};

/** Отгрузка клиенту: несколько его броней по одному отгрузочному документу. */
export type ProductWarehouseClientShipmentSubmission = {
  lines: { reservationId: string; quantityPieces: string }[];
  documentNumber: string;
  documentDate: string;
};

export type ValidatedProductWarehouseClientShipment = {
  lines: { reservationId: string; quantityPieces: number }[];
  documentNumber: string;
  documentDate: string;
};

export type ProductWarehouseCorrectionSubmission = {
  changePieces: string;
  comment: string;
};

export type ValidatedProductWarehouseCorrection = {
  changePieces: number;
  comment: string;
};

type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export function normalizeProductWarehouseText(value: string) {
  return value.trim().replace(/\s+/gu, " ");
}

/**
 * Одна компания в разном регистре, с разными пробелами или через «ё»/«е» — одна
 * и та же; уникальный ключ БД (`utf8mb4_unicode_ci`) тоже их не различает.
 */
export function productWarehouseCompanyKey(value: string) {
  return normalizeProductWarehouseText(value).toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
}

const itemFields = [
  "productBrand",
  "normativeDocument",
  "releaseDate",
  "chamotte",
  "mechanicalDamage",
  "hasMeltdowns",
  "mechanicalStrength",
  "piecesPerPallet",
  "palletWeight",
  "storageLocation",
] as const satisfies readonly (keyof ProductWarehouseItemSubmission)[];

/**
 * Характеристики позиции. При внесении выпуска (`create`) обязательно ещё и
 * количество — оно становится остатком и первой строкой реестра.
 */
export function validateProductWarehouseItemSubmission(
  input: unknown,
  mode: "create",
  chamotteEnabled: boolean,
): Validation<ValidatedProductWarehouseItem & { stockPieces: number }>;
export function validateProductWarehouseItemSubmission(
  input: unknown,
  mode: "update",
  chamotteEnabled: boolean,
): Validation<ValidatedProductWarehouseItem>;
export function validateProductWarehouseItemSubmission(
  input: unknown,
  mode: "create" | "update",
  chamotteEnabled: boolean,
): Validation<ValidatedProductWarehouseItem & { stockPieces?: number }>;
export function validateProductWarehouseItemSubmission(
  input: unknown,
  mode: "create" | "update",
  chamotteEnabled: boolean,
): Validation<ValidatedProductWarehouseItem & { stockPieces?: number }> {
  if (!isRecord(input)) return { ok: false, errors: ["Заполните позицию склада."] };
  const errors: string[] = [];
  const allowed: readonly string[] = mode === "create" ? [...itemFields, "stockPieces"] : itemFields;
  if (Object.keys(input).some((key) => !allowed.includes(key))) {
    errors.push("Запрос содержит неизвестные поля.");
  }

  const productBrand = typeof input.productBrand === "string"
    ? normalizeProductWarehouseText(input.productBrand)
    : "";
  if (productBrand.length === 0) {
    errors.push("Выберите марку.");
  } else if (productBrand.length > productWarehouseLimits.brandMaxLength) {
    errors.push(`Марка — не длиннее ${productWarehouseLimits.brandMaxLength} символов.`);
  }

  const normativeDocument = readOptionalText(input.normativeDocument);
  if (normativeDocument === undefined) {
    errors.push("Проверьте норматив (ГОСТ, ТУ).");
  } else if ((normativeDocument ?? "").length > productWarehouseLimits.normativeMaxLength) {
    errors.push(`Норматив (ГОСТ, ТУ) — не длиннее ${productWarehouseLimits.normativeMaxLength} символов.`);
  }

  let stockPieces: number | undefined;
  if (mode === "create") {
    const value = readWholeNumber(input.stockPieces);
    if (value === undefined || value === null || value < 1 || value > productWarehouseLimits.maxPieces) {
      errors.push("Укажите количество целым числом штук больше нуля.");
    } else {
      stockPieces = value;
    }
  }

  const releaseDate = typeof input.releaseDate === "string" ? readDate(input.releaseDate) : undefined;
  if (releaseDate === undefined) {
    errors.push("Укажите дату выпуска.");
  }

  // Без шамота поле пустое: непустое значение отклоняется, в базе остаётся null.
  let chamotte: ProductWarehouseChamotte | null | undefined;
  if (chamotteEnabled) {
    chamotte = (productWarehouseChamotteOptions as readonly unknown[]).includes(input.chamotte)
      ? input.chamotte as ProductWarehouseChamotte
      : undefined;
    if (chamotte === undefined) errors.push("Выберите шамот в составе.");
  } else if (input.chamotte === undefined || input.chamotte === null || input.chamotte === "") {
    chamotte = null;
  } else {
    errors.push("Шамот в составе здесь не ведётся.");
  }

  const mechanicalDamage = (productWarehouseDamageOptions as readonly unknown[]).includes(input.mechanicalDamage)
    ? input.mechanicalDamage as ProductWarehouseDamage
    : undefined;
  if (mechanicalDamage === undefined) errors.push("Выберите механические повреждения.");

  if (typeof input.hasMeltdowns !== "boolean") errors.push("Укажите, есть ли выплавки.");

  const mechanicalStrength = readDecimal(
    input.mechanicalStrength,
    productWarehouseLimits.strengthDecimals,
    productWarehouseLimits.maxStrength,
  );
  if (mechanicalStrength === undefined) {
    errors.push("Механическая прочность — неотрицательное число, не больше двух знаков после запятой.");
  }

  const piecesPerPallet = readWholeNumber(input.piecesPerPallet);
  if (
    piecesPerPallet === undefined ||
    (piecesPerPallet !== null &&
      (piecesPerPallet < 1 || piecesPerPallet > productWarehouseLimits.maxPiecesPerPallet))
  ) {
    errors.push("Количество на поддоне — целое число штук больше нуля.");
  }

  const palletWeight = readDecimal(
    input.palletWeight,
    productWarehouseLimits.palletWeightDecimals,
    productWarehouseLimits.maxPalletWeight,
  );
  if (palletWeight === undefined || palletWeight === "0") {
    errors.push("Вес на поддоне — число тонн больше нуля, не больше трёх знаков после запятой.");
  }

  const storageLocation = readStorageLocation(input.storageLocation, errors);

  if (
    errors.length > 0 ||
    normativeDocument === undefined ||
    releaseDate === undefined ||
    chamotte === undefined ||
    mechanicalDamage === undefined ||
    typeof input.hasMeltdowns !== "boolean" ||
    mechanicalStrength === undefined ||
    piecesPerPallet === undefined ||
    palletWeight === undefined ||
    storageLocation === undefined
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      productBrand,
      normativeDocument,
      ...(stockPieces === undefined ? {} : { stockPieces }),
      releaseDate,
      chamotte,
      mechanicalDamage,
      hasMeltdowns: input.hasMeltdowns,
      mechanicalStrength,
      piecesPerPallet,
      palletWeight,
      storageLocation,
    },
  };
}

/** Склад меняет только место хранения: характеристики партии ведёт ОТК. */
export function validateProductWarehouseStorageLocation(
  input: unknown,
): Validation<{ storageLocation: string | null }> {
  if (!isRecord(input)) return { ok: false, errors: ["Укажите место хранения."] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => key !== "storageLocation")) errors.push("Запрос содержит неизвестные поля.");
  const storageLocation = readStorageLocation(input.storageLocation, errors);
  if (errors.length > 0 || storageLocation === undefined) return { ok: false, errors };
  return { ok: true, value: { storageLocation } };
}

function readStorageLocation(value: unknown, errors: string[]) {
  const storageLocation = readOptionalText(value);
  if (
    storageLocation === undefined ||
    (storageLocation ?? "").length > productWarehouseLimits.storageLocationMaxLength
  ) {
    errors.push(`Место хранения — не длиннее ${productWarehouseLimits.storageLocationMaxLength} символов.`);
    return undefined;
  }
  return storageLocation;
}

const reservationDetailFields = [
  "companyName",
  "requestNumber",
  "desiredShipmentDate",
  "isUrgent",
  "comment",
] as const;

function readReservationDetails(
  input: Record<string, unknown>,
  errors: string[],
): ValidatedProductWarehouseReservationDetails | undefined {
  const companyName = typeof input.companyName === "string"
    ? normalizeProductWarehouseText(input.companyName)
    : "";
  if (companyName.length === 0) {
    errors.push("Укажите название клиента.");
  } else if (companyName.length > productWarehouseLimits.companyMaxLength) {
    errors.push(`Название клиента — не длиннее ${productWarehouseLimits.companyMaxLength} символов.`);
  }

  const requestNumber = readOptionalText(input.requestNumber ?? "");
  if (
    requestNumber === undefined ||
    (requestNumber ?? "").length > productWarehouseLimits.requestNumberMaxLength
  ) {
    errors.push(`Номер заявки или договора — не длиннее ${productWarehouseLimits.requestNumberMaxLength} символов.`);
  }

  const desiredShipmentDate = input.desiredShipmentDate === undefined ||
      input.desiredShipmentDate === null ||
      input.desiredShipmentDate === ""
    ? null
    : typeof input.desiredShipmentDate === "string"
      ? readDate(input.desiredShipmentDate)
      : undefined;
  if (desiredShipmentDate === undefined) errors.push("Проверьте желаемый срок отгрузки.");

  const isUrgent = input.isUrgent ?? false;
  if (typeof isUrgent !== "boolean") errors.push("Укажите, срочная ли заявка.");

  const comment = readComment(input.comment, errors);

  if (
    companyName.length === 0 ||
    requestNumber === undefined ||
    desiredShipmentDate === undefined ||
    typeof isUrgent !== "boolean" ||
    comment === undefined
  ) {
    return undefined;
  }
  return { companyName, requestNumber, desiredShipmentDate, isUrgent, comment };
}

export function validateProductWarehouseReservationRequest(
  input: unknown,
): Validation<ValidatedProductWarehouseReservationRequest> {
  if (!isRecord(input)) return { ok: false, errors: ["Заполните заявку на бронирование."] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => key !== "lines" && !(reservationDetailFields as readonly string[]).includes(key))) {
    errors.push("Запрос содержит неизвестные поля.");
  }

  const lines: { itemId: string; quantityPieces: number }[] = [];
  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    errors.push("Отметьте строки остатков, из которых бронируете.");
  } else if (input.lines.length > productWarehouseLimits.maxReservationLines) {
    errors.push(`В одной заявке — не больше ${productWarehouseLimits.maxReservationLines} строк.`);
  } else {
    let hasInvalidQuantity = false;
    for (const line of input.lines) {
      const itemId = isRecord(line) && typeof line.itemId === "string" ? line.itemId.trim() : "";
      const quantityPieces = isRecord(line) ? readWholeNumber(line.quantityPieces) : undefined;
      if (
        !isRecord(line) ||
        Object.keys(line).some((key) => key !== "itemId" && key !== "quantityPieces") ||
        itemId.length === 0
      ) {
        errors.push("Проверьте строки заявки.");
        break;
      }
      if (
        quantityPieces === undefined ||
        quantityPieces === null ||
        quantityPieces < 1 ||
        quantityPieces > productWarehouseLimits.maxPieces
      ) {
        hasInvalidQuantity = true;
        continue;
      }
      lines.push({ itemId, quantityPieces });
    }
    if (hasInvalidQuantity) errors.push("Укажите количество каждой строки целым числом штук больше нуля.");
    if (new Set(lines.map(({ itemId }) => itemId)).size !== lines.length) {
      errors.push("Каждая строка остатков — в заявке один раз.");
    }
  }

  const details = readReservationDetails(input, errors);
  if (errors.length > 0 || details === undefined) return { ok: false, errors };
  return { ok: true, value: { ...details, lines } };
}

export function validateProductWarehouseResubmission(
  input: unknown,
): Validation<ValidatedProductWarehouseResubmission> {
  if (!isRecord(input)) return { ok: false, errors: ["Заполните исправленную заявку."] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => key !== "quantityPieces" && !(reservationDetailFields as readonly string[]).includes(key))) {
    errors.push("Запрос содержит неизвестные поля.");
  }
  const quantityPieces = readWholeNumber(input.quantityPieces);
  if (
    quantityPieces === undefined ||
    quantityPieces === null ||
    quantityPieces < 1 ||
    quantityPieces > productWarehouseLimits.maxPieces
  ) {
    errors.push("Укажите количество целым числом штук больше нуля.");
  }
  const details = readReservationDetails(input, errors);
  if (errors.length > 0 || details === undefined || quantityPieces === undefined || quantityPieces === null) {
    return { ok: false, errors };
  }
  return { ok: true, value: { ...details, quantityPieces } };
}

export function validateProductWarehouseDecision(
  input: unknown,
): Validation<ValidatedProductWarehouseDecision> {
  if (!isRecord(input)) return { ok: false, errors: ["Выберите решение по заявке."] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => key !== "decision" && key !== "comment")) {
    errors.push("Запрос содержит неизвестные поля.");
  }
  const decision = (productWarehouseDecisions as readonly unknown[]).includes(input.decision)
    ? input.decision as ProductWarehouseDecision
    : undefined;
  if (decision === undefined) errors.push("Выберите решение по заявке.");
  const comment = readComment(input.comment, errors);
  if (decision === "reject" && comment === null) {
    errors.push("При отклонении комментарий обязателен.");
  }
  if (errors.length > 0 || decision === undefined || comment === undefined) {
    return { ok: false, errors };
  }
  return { ok: true, value: { decision, comment } };
}

/**
 * «Подтвердить выбранные» в карточке клиента (доработка задачи 161): склад
 * отмечает заявки на подтверждении галочками и подтверждает их одним запросом.
 */
export function validateProductWarehouseConfirmation(
  input: unknown,
): Validation<{ reservationIds: string[] }> {
  if (!isRecord(input)) return { ok: false, errors: ["Отметьте брони для подтверждения."] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => key !== "reservationIds")) errors.push("Запрос содержит неизвестные поля.");
  const reservationIds: string[] = [];
  if (!Array.isArray(input.reservationIds) || input.reservationIds.length === 0) {
    errors.push("Отметьте брони для подтверждения.");
  } else if (input.reservationIds.length > productWarehouseLimits.maxConfirmations) {
    errors.push(`За один раз — не больше ${productWarehouseLimits.maxConfirmations} броней.`);
  } else {
    for (const id of input.reservationIds) {
      const reservationId = typeof id === "string" ? id.trim() : "";
      if (reservationId.length === 0) {
        errors.push("Проверьте отмеченные брони.");
        break;
      }
      reservationIds.push(reservationId);
    }
    if (new Set(reservationIds).size !== reservationIds.length) errors.push("Каждая бронь отмечается один раз.");
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { reservationIds } };
}

/** Комментарий склада при отклонении из-за нехватки остатка: текст задан задачей 161. */
export function buildProductWarehouseShortageComment(
  { quantityPieces, availablePieces }: Pick<ProductWarehouseShortage, "quantityPieces" | "availablePieces">,
) {
  return `Забронировано ${quantityPieces.toLocaleString("ru-RU")} шт., доступно на складе ${availablePieces.toLocaleString("ru-RU")} шт., измените бронь`;
}

/** Нехватка остатка из ответа сервера на подтверждение; `undefined` — отказ по другой причине. */
export function readProductWarehouseShortage(value: unknown): ProductWarehouseShortage | undefined {
  return isRecord(value) &&
      typeof value.reservationId === "string" &&
      isCount(value.quantityPieces) &&
      isCount(value.availablePieces)
    ? {
        reservationId: value.reservationId,
        quantityPieces: value.quantityPieces,
        availablePieces: value.availablePieces,
      }
    : undefined;
}

/** Отзыв заявки или запрос отмены брони: комментарий по желанию. */
export function validateProductWarehouseCancellation(
  input: unknown,
): Validation<{ comment: string | null }> {
  if (input !== undefined && input !== null && !isRecord(input)) {
    return { ok: false, errors: ["Проверьте запрос отмены."] };
  }
  const record = isRecord(input) ? input : {};
  const errors: string[] = [];
  if (Object.keys(record).some((key) => key !== "comment")) errors.push("Запрос содержит неизвестные поля.");
  const comment = readComment(record.comment, errors);
  if (errors.length > 0 || comment === undefined) return { ok: false, errors };
  return { ok: true, value: { comment } };
}

export function validateProductWarehouseShipment(
  input: unknown,
): Validation<ValidatedProductWarehouseShipment> {
  if (!isRecord(input)) return { ok: false, errors: ["Заполните отгрузку."] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => !["quantityPieces", "documentNumber", "documentDate", "comment"].includes(key))) {
    errors.push("Запрос содержит неизвестные поля.");
  }
  const quantityPieces = readWholeNumber(input.quantityPieces);
  if (
    quantityPieces === undefined ||
    quantityPieces === null ||
    quantityPieces < 1 ||
    quantityPieces > productWarehouseLimits.maxPieces
  ) {
    errors.push("Укажите отгруженное количество целым числом штук больше нуля.");
  }
  const { documentNumber, documentDate } = readShippingDocument(input, errors);
  const comment = readComment(input.comment, errors);
  if (
    errors.length > 0 ||
    quantityPieces === undefined ||
    quantityPieces === null ||
    documentDate === undefined ||
    comment === undefined
  ) {
    return { ok: false, errors };
  }
  return { ok: true, value: { quantityPieces, documentNumber, documentDate, comment } };
}

/**
 * Отгрузка в карточке клиента (доработка задачи 161): склад вписывает фактически
 * отгруженное напротив каждой брони, документ — один на все строки.
 */
export function validateProductWarehouseClientShipment(
  input: unknown,
): Validation<ValidatedProductWarehouseClientShipment> {
  if (!isRecord(input)) return { ok: false, errors: ["Заполните отгрузку."] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => !["lines", "documentNumber", "documentDate"].includes(key))) {
    errors.push("Запрос содержит неизвестные поля.");
  }
  const lines: { reservationId: string; quantityPieces: number }[] = [];
  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    errors.push("Впишите отгруженное количество.");
  } else if (input.lines.length > productWarehouseLimits.maxShipmentLines) {
    errors.push(`По одному документу — не больше ${productWarehouseLimits.maxShipmentLines} броней.`);
  } else {
    let hasInvalidQuantity = false;
    for (const line of input.lines) {
      const reservationId = isRecord(line) && typeof line.reservationId === "string" ? line.reservationId.trim() : "";
      if (
        !isRecord(line) ||
        Object.keys(line).some((key) => key !== "reservationId" && key !== "quantityPieces") ||
        reservationId.length === 0
      ) {
        errors.push("Проверьте строки отгрузки.");
        break;
      }
      const quantityPieces = readWholeNumber(line.quantityPieces);
      if (
        quantityPieces === undefined ||
        quantityPieces === null ||
        quantityPieces < 1 ||
        quantityPieces > productWarehouseLimits.maxPieces
      ) {
        hasInvalidQuantity = true;
        continue;
      }
      lines.push({ reservationId, quantityPieces });
    }
    if (hasInvalidQuantity) errors.push("Укажите отгруженное количество целым числом штук больше нуля.");
    if (new Set(lines.map(({ reservationId }) => reservationId)).size !== lines.length) {
      errors.push("Каждая бронь — в отгрузке один раз.");
    }
  }
  const { documentNumber, documentDate } = readShippingDocument(input, errors);
  if (errors.length > 0 || documentDate === undefined) return { ok: false, errors };
  return { ok: true, value: { lines, documentNumber, documentDate } };
}

/** Номер и дата отгрузочного документа обязательны для любой отгрузки. */
function readShippingDocument(input: Record<string, unknown>, errors: string[]) {
  const documentNumber = typeof input.documentNumber === "string"
    ? normalizeProductWarehouseText(input.documentNumber)
    : "";
  if (documentNumber.length === 0) {
    errors.push("Укажите номер отгрузочного документа.");
  } else if (documentNumber.length > productWarehouseLimits.documentNumberMaxLength) {
    errors.push(`Номер отгрузочного документа — не длиннее ${productWarehouseLimits.documentNumberMaxLength} символов.`);
  }
  const documentDate = typeof input.documentDate === "string" ? readDate(input.documentDate) : undefined;
  if (documentDate === undefined) errors.push("Укажите дату отгрузочного документа.");
  return { documentNumber, documentDate };
}

export function validateProductWarehouseCorrection(
  input: unknown,
): Validation<ValidatedProductWarehouseCorrection> {
  if (!isRecord(input)) return { ok: false, errors: ["Заполните корректировку."] };
  const errors: string[] = [];
  if (Object.keys(input).some((key) => key !== "changePieces" && key !== "comment")) {
    errors.push("Запрос содержит неизвестные поля.");
  }
  const changePieces = readSignedWholeNumber(input.changePieces);
  if (
    changePieces === undefined ||
    changePieces === 0 ||
    Math.abs(changePieces) > productWarehouseLimits.maxPieces
  ) {
    errors.push("Укажите изменение остатка целым числом штук: «+» — добавить, «−» — убрать.");
  }
  const comment = readComment(input.comment, errors);
  if (comment === null) errors.push("Укажите причину корректировки.");
  if (errors.length > 0 || changePieces === undefined || comment === undefined || comment === null) {
    return { ok: false, errors };
  }
  return { ok: true, value: { changePieces, comment } };
}

function readComment(value: unknown, errors: string[]) {
  const comment = readOptionalText(value ?? "", true);
  if (comment === undefined || (comment ?? "").length > productWarehouseLimits.commentMaxLength) {
    errors.push(`Комментарий — не длиннее ${productWarehouseLimits.commentMaxLength} символов.`);
    return undefined;
  }
  return comment;
}

/** Целое число из поля ввода или JSON; `null` — пустое поле, `undefined` — ошибка. */
function readWholeNumber(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= 0 ? value : undefined;
  }
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/gu, "");
  if (text.length === 0) return null;
  if (!/^\d{1,9}$/u.test(text)) return undefined;
  return Number(text);
}

/** Целое число со знаком: «+5», «-5», «−5» или число JSON; иначе `undefined`. */
function readSignedWholeNumber(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isSafeInteger(value) ? value : undefined;
  if (typeof value !== "string") return undefined;
  const match = /^([+\-−–])?(\d{1,9})$/u.exec(value.trim().replace(/\s+/gu, ""));
  if (match === null) return undefined;
  const magnitude = Number(match[2]);
  return match[1] === undefined || match[1] === "+" ? magnitude : -magnitude;
}

/**
 * Десятичное число из поля ввода: запятая или точка, не больше `decimals` знаков
 * после разделителя. Возвращает каноническую строку без лишних нулей;
 * `null` — пустое поле, `undefined` — ошибка.
 */
export function readProductWarehouseDecimal(
  value: unknown,
  decimals: number,
  max: number,
): string | null | undefined {
  return readDecimal(value, decimals, max);
}

function readDecimal(value: unknown, decimals: number, max: number): string | null | undefined {
  if (value === null || value === undefined) return null;
  const text = typeof value === "number"
    ? Number.isFinite(value) ? String(value) : ""
    : typeof value === "string"
      ? value.trim().replace(/\s+/gu, "").replace(",", ".")
      : undefined;
  if (text === undefined) return undefined;
  if (text.length === 0) return typeof value === "number" ? undefined : null;
  const match = new RegExp(`^(\\d{1,9})(?:\\.(\\d{1,${decimals}}))?$`, "u").exec(text);
  if (match === null) return undefined;
  const integer = match[1].replace(/^0+(?=\d)/u, "");
  const fraction = (match[2] ?? "").replace(/0+$/u, "");
  const canonical = fraction.length === 0 ? integer : `${integer}.${fraction}`;
  return Number(canonical) > max ? undefined : canonical;
}

/** Строка без лишних пробелов; пустая — `null`, не строка — `undefined`. */
function readOptionalText(value: unknown, multiline = false): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  const text = multiline
    ? value.replace(/\r\n?/gu, "\n").trim()
    : normalizeProductWarehouseText(value);
  return text.length === 0 ? null : text;
}

function readDate(value: string) {
  const text = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(text)) return undefined;
  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return undefined;
  }
  return text >= productWarehouseLimits.minDate && text <= productWarehouseLimits.maxDate
    ? text
    : undefined;
}

export function readProductWarehouseResponse(
  payload: unknown,
): ProductWarehouseResponse | undefined {
  if (
    !isRecord(payload) ||
    typeof payload.chamotteEnabled !== "boolean" ||
    !Array.isArray(payload.roles) ||
    (payload.dealsVisibility !== "all" && payload.dealsVisibility !== "own") ||
    !Array.isArray(payload.items) ||
    !Array.isArray(payload.reservations) ||
    !Array.isArray(payload.companies) ||
    !Array.isArray(payload.movements) ||
    !Array.isArray(payload.brandOptions) ||
    !payload.roles.every(isProductWarehouseRole) ||
    !payload.items.every(isItem) ||
    !payload.reservations.every(isReservation) ||
    !payload.companies.every(isCompany) ||
    !payload.movements.every(isMovement) ||
    !payload.brandOptions.every(isBrandOption)
  ) {
    return undefined;
  }
  return {
    chamotteEnabled: payload.chamotteEnabled,
    roles: payload.roles,
    dealsVisibility: payload.dealsVisibility,
    items: payload.items,
    reservations: payload.reservations,
    companies: payload.companies,
    movements: payload.movements,
    brandOptions: payload.brandOptions,
  };
}

function isItem(value: unknown): value is ProductWarehouseItem {
  return isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.productBrand === "string" &&
    typeof value.normativeDocument === "string" &&
    isCount(value.stockPieces) &&
    isCount(value.reservedPieces) &&
    isCount(value.pendingPieces) &&
    isCount(value.availablePieces) &&
    typeof value.releaseDate === "string" &&
    // Stored rows may hold either form: whether the field is shown is decided by `chamotteEnabled`, not per row.
    (value.chamotte === null || (productWarehouseChamotteOptions as readonly unknown[]).includes(value.chamotte)) &&
    (productWarehouseDamageOptions as readonly unknown[]).includes(value.mechanicalDamage) &&
    typeof value.hasMeltdowns === "boolean" &&
    isNullableString(value.mechanicalStrength) &&
    (value.piecesPerPallet === null || isCount(value.piecesPerPallet)) &&
    isNullableString(value.palletWeight) &&
    typeof value.storageLocation === "string" &&
    typeof value.createdByDisplayName === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedByDisplayName === "string" &&
    typeof value.updatedAt === "string";
}

function isReservation(value: unknown): value is ProductWarehouseReservation {
  return isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.itemId === "string" &&
    typeof value.companyId === "string" &&
    typeof value.companyName === "string" &&
    typeof value.productBrand === "string" &&
    typeof value.normativeDocument === "string" &&
    typeof value.releaseDate === "string" &&
    isCount(value.quantityPieces) &&
    isCount(value.shippedPieces) &&
    isCount(value.remainingPieces) &&
    (productWarehouseReservationStatuses as readonly unknown[]).includes(value.status) &&
    typeof value.requestNumber === "string" &&
    isNullableString(value.desiredShipmentDate) &&
    typeof value.isUrgent === "boolean" &&
    typeof value.comment === "string" &&
    typeof value.isOwn === "boolean" &&
    typeof value.requestedByDisplayName === "string" &&
    typeof value.requestedAt === "string" &&
    typeof value.submittedAt === "string" &&
    typeof value.isResubmitted === "boolean" &&
    isNullableString(value.decidedByDisplayName) &&
    isNullableString(value.decidedAt) &&
    typeof value.decisionComment === "string" &&
    isNullableString(value.cancelRequestedByDisplayName) &&
    isNullableString(value.cancelRequestedAt) &&
    typeof value.cancelRequestComment === "string" &&
    isNullableString(value.closedByDisplayName) &&
    isNullableString(value.closedAt);
}

function isMovement(value: unknown): value is ProductWarehouseMovement {
  return isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.itemId === "string" &&
    (productWarehouseMovementKinds as readonly unknown[]).includes(value.kind) &&
    typeof value.changePieces === "number" &&
    Number.isSafeInteger(value.changePieces) &&
    isCount(value.stockAfterPieces) &&
    isNullableString(value.reservationId) &&
    typeof value.companyName === "string" &&
    (value.reservationRemainingPieces === null || isCount(value.reservationRemainingPieces)) &&
    typeof value.documentNumber === "string" &&
    isNullableString(value.documentDate) &&
    typeof value.comment === "string" &&
    typeof value.productBrand === "string" &&
    typeof value.normativeDocument === "string" &&
    typeof value.releaseDate === "string" &&
    typeof value.createdByDisplayName === "string" &&
    typeof value.createdAt === "string";
}

function isCompany(value: unknown): value is ProductWarehouseCompany {
  return isRecord(value) && typeof value.id === "string" && typeof value.name === "string";
}

function isBrandOption(value: unknown): value is ProductWarehouseBrandOption {
  return isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.normativeDocument === "string";
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
