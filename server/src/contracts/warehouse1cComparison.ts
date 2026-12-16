/**
 * Задача 162: сравнение остатков 1С (счёт 43, тонны) с оперативным складским
 * учётом (штуки). Журнал сопоставлений связывает марку Журнала марок с
 * наименованием номенклатуры 1С; сравнение читает его на каждой выгрузке, поэтому
 * по выгрузке никто ничего не подтверждает. Количества передаются десятичными
 * строками, как остатки 1С: числа с плавающей точкой в контракте не ходят.
 */

/** Счёт, который сравнивается с оперативным учётом: готовая продукция. */
export const warehouse1cComparisonAccountCode = "43";

/** Подпись марки без пары в 1С и строки 1С без марки. */
export const warehouse1cUnmatchedLabel = "Не сопоставлено";

export const warehouse1cNomenclatureMaxLength = 255;

/** Марка Журнала марок и наименование 1С, с которым она сравнивается. */
export type Warehouse1cBrandMatch = {
  brandId: string;
  brandName: string;
  /** Действующее значение: выбранное человеком или подобранное по имени; `null` — пары нет. */
  nomenclature: string | null;
  /** Значение подобрано автоматически по совпадению имени, а не выбрано человеком. */
  isAutomatic: boolean;
};

export type Warehouse1cBrandMatchesResponse = {
  brands: Warehouse1cBrandMatch[];
  /** Наименования счёта 43 из всех загруженных отчётов, по алфавиту. */
  nomenclatures: string[];
};

/** `null` — явное «не сопоставлено»: автоподбор для марки выключается. */
export type Warehouse1cBrandMatchRequest = {
  nomenclature: string | null;
};

/** Одна строка 1С, из которых сложено количество марки. */
export type Warehouse1cComparisonOneCLine = {
  warehouse: string;
  nomenclature: string;
  /** Тонны. */
  quantity: string;
};

/** Позиция оперативного учёта на конец дня выгрузки. */
export type Warehouse1cComparisonPosition = {
  itemId: string;
  releaseDate: string;
  normativeDocument: string;
  stockPieces: number;
  reservedPieces: number;
  /** Вес поддона в тоннах; `null` — не указан. */
  palletWeight: string | null;
  piecesPerPallet: number | null;
  /** Остаток в тоннах; `null` — перевести нельзя, нет веса или количества на поддоне. */
  tonnes: string | null;
};

export type Warehouse1cComparisonRow = {
  /** Стабильный ключ строки: марка или наименование 1С без марки. */
  key: string;
  /** `null` — строка 1С, не сопоставленная ни с одной маркой. */
  brandId: string | null;
  brandName: string | null;
  /** Наименование 1С, с которым сравнивается марка. */
  nomenclature: string | null;
  /** Тонны по 1С; `null` — строк 1С у марки нет. */
  oneCTonnes: string | null;
  /** Тонны по оперативному учёту только по позициям, которые удалось перевести. */
  operationalTonnes: string;
  /** 1С минус оперативный учёт; `null` — строк 1С нет или у строки 1С нет марки. */
  differenceTonnes: string | null;
  /** Штуки позиций, которые в тонны не переведены. */
  unweightedPieces: number;
  oneCLines: Warehouse1cComparisonOneCLine[];
  positions: Warehouse1cComparisonPosition[];
};

export type Warehouse1cComparisonResponse = {
  /** Даты отчётов 1С по счёту 43, свежие сверху. */
  availableDates: string[];
  reportDate?: string;
  fileName?: string;
  /** Момент, на который взят оперативный учёт: конец дня выгрузки по Москве. */
  operationalAsOf?: string;
  /** В отчёте нет количества (старая плоская структура): сравнивать нечего. */
  isQuantityMissing?: boolean;
  rows: Warehouse1cComparisonRow[];
  /** Тестовая среда берёт остатки 1С из основной базы. */
  isReadOnlySource?: boolean;
};

export function normalizeWarehouse1cName(value: string) {
  return value.trim().replace(/\s+/gu, " ");
}

/**
 * Ключ сравнения наименований: без регистра, лишних пробелов и «ё». Тот же ключ
 * ведёт уникальность и автоподбор, поэтому «ША-17» и «ша-17 » — одно имя.
 */
export function warehouse1cNameKey(value: string) {
  return normalizeWarehouse1cName(value).toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
}

export function validateWarehouse1cBrandMatchRequest(
  value: unknown,
): { ok: true; value: Warehouse1cBrandMatchRequest } | { ok: false; message: string } {
  if (!isRecord(value) || !("nomenclature" in value)) {
    return { ok: false, message: "Выберите наименование 1С или «Не сопоставлено»." };
  }
  if (value.nomenclature === null) return { ok: true, value: { nomenclature: null } };
  if (typeof value.nomenclature !== "string") {
    return { ok: false, message: "Выберите наименование 1С или «Не сопоставлено»." };
  }
  const nomenclature = normalizeWarehouse1cName(value.nomenclature);
  if (nomenclature.length === 0) {
    return { ok: false, message: "Выберите наименование 1С или «Не сопоставлено»." };
  }
  if (nomenclature.length > warehouse1cNomenclatureMaxLength) {
    return {
      ok: false,
      message: `Наименование 1С — не длиннее ${warehouse1cNomenclatureMaxLength} символов.`,
    };
  }
  return { ok: true, value: { nomenclature } };
}

/** Дата отчёта запроса: `гггг-мм-дд` существующего дня; пустое значение — «последний отчёт». */
export function readWarehouse1cComparisonDate(
  value: string | null,
): { ok: true; value: string | undefined } | { ok: false; message: string } {
  const text = (value ?? "").trim();
  if (text === "") return { ok: true, value: undefined };
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(text);
  if (match !== null) {
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (date.toISOString().slice(0, 10) === text) return { ok: true, value: text };
  }
  return { ok: false, message: "Дата отчёта указана неверно." };
}

export function readWarehouse1cBrandMatchesResponse(
  payload: unknown,
): Warehouse1cBrandMatchesResponse | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.brands) || !Array.isArray(payload.nomenclatures)) {
    return undefined;
  }
  if (!payload.nomenclatures.every((name) => typeof name === "string")) return undefined;
  const brands: Warehouse1cBrandMatch[] = [];
  for (const brand of payload.brands) {
    if (
      !isRecord(brand) ||
      typeof brand.brandId !== "string" ||
      typeof brand.brandName !== "string" ||
      !(brand.nomenclature === null || typeof brand.nomenclature === "string") ||
      typeof brand.isAutomatic !== "boolean"
    ) {
      return undefined;
    }
    brands.push({
      brandId: brand.brandId,
      brandName: brand.brandName,
      nomenclature: brand.nomenclature,
      isAutomatic: brand.isAutomatic,
    });
  }
  return { brands, nomenclatures: payload.nomenclatures as string[] };
}

export function readWarehouse1cComparisonResponse(
  payload: unknown,
): Warehouse1cComparisonResponse | undefined {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.availableDates) ||
    !payload.availableDates.every((date) => typeof date === "string") ||
    !Array.isArray(payload.rows) ||
    !isOptional(payload.reportDate, "string") ||
    !isOptional(payload.fileName, "string") ||
    !isOptional(payload.operationalAsOf, "string") ||
    !isOptional(payload.isQuantityMissing, "boolean") ||
    !isOptional(payload.isReadOnlySource, "boolean")
  ) {
    return undefined;
  }
  const rows: Warehouse1cComparisonRow[] = [];
  for (const row of payload.rows) {
    const parsed = readRow(row);
    if (parsed === undefined) return undefined;
    rows.push(parsed);
  }
  return {
    availableDates: payload.availableDates as string[],
    rows,
    ...(payload.reportDate === undefined ? {} : { reportDate: payload.reportDate as string }),
    ...(payload.fileName === undefined ? {} : { fileName: payload.fileName as string }),
    ...(payload.operationalAsOf === undefined ? {} : { operationalAsOf: payload.operationalAsOf as string }),
    ...(payload.isQuantityMissing === undefined ? {} : { isQuantityMissing: payload.isQuantityMissing as boolean }),
    ...(payload.isReadOnlySource === undefined ? {} : { isReadOnlySource: payload.isReadOnlySource as boolean }),
  };
}

function readRow(value: unknown): Warehouse1cComparisonRow | undefined {
  if (
    !isRecord(value) ||
    typeof value.key !== "string" ||
    !isNullableString(value.brandId) ||
    !isNullableString(value.brandName) ||
    !isNullableString(value.nomenclature) ||
    !isNullableString(value.oneCTonnes) ||
    typeof value.operationalTonnes !== "string" ||
    !isNullableString(value.differenceTonnes) ||
    typeof value.unweightedPieces !== "number" ||
    !Array.isArray(value.oneCLines) ||
    !Array.isArray(value.positions)
  ) {
    return undefined;
  }
  const oneCLines: Warehouse1cComparisonOneCLine[] = [];
  for (const line of value.oneCLines) {
    if (
      !isRecord(line) ||
      typeof line.warehouse !== "string" ||
      typeof line.nomenclature !== "string" ||
      typeof line.quantity !== "string"
    ) {
      return undefined;
    }
    oneCLines.push({ warehouse: line.warehouse, nomenclature: line.nomenclature, quantity: line.quantity });
  }
  const positions: Warehouse1cComparisonPosition[] = [];
  for (const position of value.positions) {
    if (
      !isRecord(position) ||
      typeof position.itemId !== "string" ||
      typeof position.releaseDate !== "string" ||
      typeof position.normativeDocument !== "string" ||
      typeof position.stockPieces !== "number" ||
      typeof position.reservedPieces !== "number" ||
      !isNullableString(position.palletWeight) ||
      !(position.piecesPerPallet === null || typeof position.piecesPerPallet === "number") ||
      !isNullableString(position.tonnes)
    ) {
      return undefined;
    }
    positions.push({
      itemId: position.itemId,
      releaseDate: position.releaseDate,
      normativeDocument: position.normativeDocument,
      stockPieces: position.stockPieces,
      reservedPieces: position.reservedPieces,
      palletWeight: position.palletWeight,
      piecesPerPallet: position.piecesPerPallet,
      tonnes: position.tonnes,
    });
  }
  return {
    key: value.key,
    brandId: value.brandId,
    brandName: value.brandName,
    nomenclature: value.nomenclature,
    oneCTonnes: value.oneCTonnes,
    operationalTonnes: value.operationalTonnes,
    differenceTonnes: value.differenceTonnes,
    unweightedPieces: value.unweightedPieces,
    oneCLines,
    positions,
  };
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isOptional(value: unknown, type: "string" | "boolean") {
  return value === undefined || typeof value === type;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
