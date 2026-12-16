import {
  warehouse1cNameKey,
  type Warehouse1cBrandMatch,
  type Warehouse1cComparisonOneCLine,
  type Warehouse1cComparisonPosition,
  type Warehouse1cComparisonRow,
} from "../contracts/warehouse1cComparison.js";
import type { Warehouse1cStockBalance } from "../contracts/warehouse1c.js";

/**
 * Задача 162: сопоставление марок с 1С и сравнение остатков. Здесь только
 * расчёт: чтение базы — в `warehouse1cBrandMatchRepository`, чтение отчёта 1С — в
 * `warehouse1cRepository`.
 */

export type Warehouse1cBrandRef = { id: string; name: string };

/** Явная запись журнала: `null` — «не сопоставлено», автоподбор выключен. */
export type Warehouse1cExplicitMatch = { brandId: string; nomenclature: string | null };

export type Warehouse1cResolvedMatch = { nomenclature: string | null; isAutomatic: boolean };

/** Позиция оперативного учёта, как её читает репозиторий на конец дня. */
export type Warehouse1cOperationalItem = {
  id: string;
  productBrand: string;
  normativeDocument: string;
  releaseDate: string;
  piecesPerPallet: number | null;
  /** Тонны, десятичная строка из БД. */
  palletWeight: string | null;
  /** Остаток на конец дня по реестру движений; всегда больше нуля. */
  stockPieces: number;
};

/** Бронь на конец дня; признаки считает запрос, решение о «держит остаток» — `heldReservedPieces`. */
export type Warehouse1cOperationalReservation = {
  itemId: string;
  quantityPieces: number;
  status: string;
  hasCancelRequest: boolean;
  /** Бронь закрыта или отменена до конца дня. */
  isClosedBefore: boolean;
  /** Отгружено по ней до конца дня. */
  shippedPieces: number;
};

const confirmedStatuses = new Set(["confirmed", "partially_shipped", "closed"]);

/**
 * Количество, которое бронь держала на конец дня. Держит подтверждённая бронь
 * (и подтверждённая, отменённая по запросу — отклонённая или отозванная заявка
 * остатка не занимала), пока её не закрыли или не отменили, за вычетом уже
 * отгруженного.
 */
export function heldReservedPieces(reservation: Warehouse1cOperationalReservation) {
  const wasConfirmed = confirmedStatuses.has(reservation.status) ||
    (reservation.status === "cancelled" && reservation.hasCancelRequest);
  if (!wasConfirmed || reservation.isClosedBefore) return 0;
  return Math.max(reservation.quantityPieces - reservation.shippedPieces, 0);
}

/** Конец дня выгрузки по Москве (UTC+3, без перевода часов): 21:00 UTC этого же дня. */
export function warehouse1cComparisonCutoff(reportDate: string) {
  const [year = 0, month = 1, day = 1] = reportDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 21, 0, 0));
}

/**
 * Марка в 1С часто записана с единицей («ША-17 (вес 1,28), т»), а наименование
 * номенклатуры — без неё. Лишняя единица в конце имени марки не мешает подбору.
 */
function stripBrandUnitSuffix(key: string) {
  return key.replace(/(?:\s*,\s*(?:т|шт)|\s+т)\.?$/u, "").trim();
}

/**
 * Действующее сопоставление каждой марки. Явная запись всегда сильнее: её
 * значение берётся как есть, а `null` отключает подбор. Остальным марка получает
 * наименование 1С, которое после нормализации равно её имени (без единицы в
 * конце) и единственно. Наименование, выбранное для одной марки явно, другим
 * марками не подбирается; имя, на которое одновременно претендуют две марки без
 * явной записи, не достаётся ни одной — тонны не должны попасть в сравнение дважды.
 */
export function resolveWarehouse1cBrandMatches(input: {
  brands: readonly Warehouse1cBrandRef[];
  explicit: readonly Warehouse1cExplicitMatch[];
  nomenclatures: readonly string[];
}): Map<string, Warehouse1cResolvedMatch> {
  const nameByKey = new Map<string, string>();
  for (const name of input.nomenclatures) {
    const key = warehouse1cNameKey(name);
    if (key !== "" && !nameByKey.has(key)) nameByKey.set(key, name);
  }
  const explicitByBrand = new Map(input.explicit.map((match) => [match.brandId, match.nomenclature]));
  const explicitKeys = new Set<string>();
  for (const match of input.explicit) {
    if (match.nomenclature !== null) explicitKeys.add(warehouse1cNameKey(match.nomenclature));
  }

  const candidateByBrand = new Map<string, string>();
  const claims = new Map<string, number>();
  for (const brand of input.brands) {
    if (explicitByBrand.has(brand.id)) continue;
    const full = warehouse1cNameKey(brand.name);
    const candidates = new Set<string>();
    for (const key of [full, stripBrandUnitSuffix(full)]) {
      if (nameByKey.has(key) && !explicitKeys.has(key)) candidates.add(key);
    }
    if (candidates.size !== 1) continue;
    const [key = ""] = candidates;
    candidateByBrand.set(brand.id, key);
    claims.set(key, (claims.get(key) ?? 0) + 1);
  }

  const resolved = new Map<string, Warehouse1cResolvedMatch>();
  for (const brand of input.brands) {
    if (explicitByBrand.has(brand.id)) {
      resolved.set(brand.id, { nomenclature: explicitByBrand.get(brand.id) ?? null, isAutomatic: false });
      continue;
    }
    const key = candidateByBrand.get(brand.id);
    const isUnique = key !== undefined && claims.get(key) === 1;
    resolved.set(brand.id, {
      nomenclature: isUnique ? nameByKey.get(key) ?? null : null,
      isAutomatic: isUnique,
    });
  }
  return resolved;
}

/** Строки журнала сопоставлений для админского экрана: каждая активная марка с действующей парой. */
export function buildWarehouse1cBrandMatchRows(input: {
  brands: readonly Warehouse1cBrandRef[];
  explicit: readonly Warehouse1cExplicitMatch[];
  nomenclatures: readonly string[];
}): Warehouse1cBrandMatch[] {
  const resolved = resolveWarehouse1cBrandMatches(input);
  return [...input.brands]
    .sort((left, right) => left.name.localeCompare(right.name, "ru") || left.id.localeCompare(right.id))
    .map((brand) => ({
      brandId: brand.id,
      brandName: brand.name,
      nomenclature: resolved.get(brand.id)?.nomenclature ?? null,
      isAutomatic: resolved.get(brand.id)?.isAutomatic ?? false,
    }));
}

/** Десятичная строка тонн → тысячные доли тонны; `undefined` — не число. */
export function parseMilliTonnes(value: string | null | undefined): bigint | undefined {
  if (value === null || value === undefined) return undefined;
  const match = /^(-?)(\d+)(?:\.(\d+))?$/u.exec(value.trim());
  if (match === null) return undefined;
  const fraction = (match[3] ?? "").padEnd(3, "0");
  // Ровно три знака: колонки 1С и вес поддона хранятся с тремя; лишние отбрасываются.
  const milli = BigInt(match[2] ?? "0") * 1000n + BigInt(fraction.slice(0, 3));
  return match[1] === "-" ? -milli : milli;
}

/** Тысячные доли тонны → десятичная строка без хвостовых нулей, как остатки 1С. */
export function formatMilliTonnes(value: bigint) {
  const sign = value < 0n ? "-" : "";
  const absolute = value < 0n ? -value : value;
  const integer = absolute / 1000n;
  const fraction = String(absolute % 1000n).padStart(3, "0").replace(/0+$/u, "");
  return `${sign}${integer}${fraction === "" ? "" : `.${fraction}`}`;
}

/**
 * Штуки → тысячные доли тонны одной позиции: штуки × вес поддона / штук на
 * поддоне, с округлением до 0,001 т (половина — вверх). Без веса или количества
 * на поддоне перевести нельзя.
 */
export function convertPiecesToMilliTonnes(
  pieces: number,
  palletWeight: string | null,
  piecesPerPallet: number | null,
): bigint | undefined {
  if (piecesPerPallet === null || piecesPerPallet <= 0) return undefined;
  const weight = parseMilliTonnes(palletWeight);
  if (weight === undefined || weight <= 0n) return undefined;
  const numerator = BigInt(pieces) * weight;
  const denominator = BigInt(piecesPerPallet);
  return (2n * numerator + denominator) / (2n * denominator);
}

type OrphanBrand = Warehouse1cBrandRef;

/**
 * Сравнение на одну дату: тонны 1С по счёту 43 и позиции оперативного учёта на
 * конец того же дня, сведённые к маркам. Марка попадает в таблицу, если у неё есть
 * остаток на дату или ненулевое количество в сопоставленных строках 1С; строки 1С
 * без марки идут отдельными строками «Не сопоставлено».
 */
export function buildWarehouse1cComparison(input: {
  brands: readonly Warehouse1cBrandRef[];
  explicit: readonly Warehouse1cExplicitMatch[];
  /** Все наименования счёта 43 из загруженных отчётов: от них зависит автоподбор. */
  nomenclatures: readonly string[];
  balances: readonly Warehouse1cStockBalance[];
  items: readonly Warehouse1cOperationalItem[];
  reservations: readonly Warehouse1cOperationalReservation[];
}): { rows: Warehouse1cComparisonRow[]; isQuantityMissing: boolean } {
  // Позиция, чьей марки уже нет в журнале, всё равно остаётся в сравнении под своим именем.
  const brandIdByKey = new Map(input.brands.map((brand) => [warehouse1cNameKey(brand.name), brand.id]));
  const orphans = new Map<string, OrphanBrand>();
  for (const item of input.items) {
    const key = warehouse1cNameKey(item.productBrand);
    if (!brandIdByKey.has(key) && !orphans.has(key)) {
      orphans.set(key, { id: `unlisted:${key}`, name: item.productBrand });
    }
  }
  const brands = [...input.brands, ...orphans.values()];
  const resolved = resolveWarehouse1cBrandMatches({
    brands,
    explicit: input.explicit,
    nomenclatures: input.nomenclatures,
  });

  const reservedByItem = new Map<string, number>();
  for (const reservation of input.reservations) {
    reservedByItem.set(
      reservation.itemId,
      (reservedByItem.get(reservation.itemId) ?? 0) + heldReservedPieces(reservation),
    );
  }

  type BrandAccumulator = {
    positions: Warehouse1cComparisonPosition[];
    milli: bigint;
    unweightedPieces: number;
  };
  const operationalByBrand = new Map<string, BrandAccumulator>();
  for (const item of input.items) {
    const key = warehouse1cNameKey(item.productBrand);
    const brandId = brandIdByKey.get(key) ?? orphans.get(key)?.id;
    if (brandId === undefined) continue;
    const accumulator = operationalByBrand.get(brandId) ??
      { positions: [], milli: 0n, unweightedPieces: 0 };
    const milli = convertPiecesToMilliTonnes(item.stockPieces, item.palletWeight, item.piecesPerPallet);
    const palletWeightMilli = parseMilliTonnes(item.palletWeight);
    if (milli === undefined) accumulator.unweightedPieces += item.stockPieces;
    else accumulator.milli += milli;
    accumulator.positions.push({
      itemId: item.id,
      releaseDate: item.releaseDate,
      normativeDocument: item.normativeDocument,
      stockPieces: item.stockPieces,
      reservedPieces: Math.min(reservedByItem.get(item.id) ?? 0, item.stockPieces),
      palletWeight: palletWeightMilli === undefined ? null : formatMilliTonnes(palletWeightMilli),
      piecesPerPallet: item.piecesPerPallet,
      tonnes: milli === undefined ? null : formatMilliTonnes(milli),
    });
    operationalByBrand.set(brandId, accumulator);
  }

  // Строки 1С с количеством; склады одной номенклатуры складываются.
  type LineGroup = { name: string; milli: bigint; lines: Warehouse1cComparisonOneCLine[] };
  const groups = new Map<string, LineGroup>();
  let hasBalances = false;
  let hasQuantity = false;
  for (const balance of input.balances) {
    hasBalances = true;
    const milli = parseMilliTonnes(balance.closingQuantity);
    if (milli === undefined) continue;
    hasQuantity = true;
    const key = warehouse1cNameKey(balance.nomenclature);
    const group = groups.get(key) ?? { name: balance.nomenclature, milli: 0n, lines: [] };
    group.milli += milli;
    group.lines.push({
      warehouse: balance.warehouse ?? "",
      nomenclature: balance.nomenclature,
      quantity: formatMilliTonnes(milli),
    });
    groups.set(key, group);
  }

  const rows: Warehouse1cComparisonRow[] = [];
  const usedGroupKeys = new Set<string>();
  const sortedBrands = [...brands].sort(
    (left, right) => left.name.localeCompare(right.name, "ru") || left.id.localeCompare(right.id),
  );
  for (const brand of sortedBrands) {
    const nomenclature = resolved.get(brand.id)?.nomenclature ?? null;
    const group = nomenclature === null ? undefined : groups.get(warehouse1cNameKey(nomenclature));
    if (group !== undefined) usedGroupKeys.add(warehouse1cNameKey(group.name));
    const operational = operationalByBrand.get(brand.id);
    const hasOneC = group !== undefined;
    if (operational === undefined && (!hasOneC || group.milli === 0n)) continue;
    const operationalMilli = operational?.milli ?? 0n;
    rows.push({
      key: `brand:${brand.id}`,
      brandId: brand.id.startsWith("unlisted:") ? null : brand.id,
      brandName: brand.name,
      nomenclature,
      oneCTonnes: hasOneC ? formatMilliTonnes(group.milli) : null,
      operationalTonnes: formatMilliTonnes(operationalMilli),
      differenceTonnes: hasOneC ? formatMilliTonnes(group.milli - operationalMilli) : null,
      unweightedPieces: operational?.unweightedPieces ?? 0,
      oneCLines: hasOneC ? group.lines : [],
      positions: operational?.positions ?? [],
    });
  }

  const unmatched = [...groups.entries()]
    .filter(([key, group]) => !usedGroupKeys.has(key) && group.milli !== 0n)
    .sort(([, left], [, right]) => left.name.localeCompare(right.name, "ru"));
  for (const [key, group] of unmatched) {
    rows.push({
      key: `1c:${key}`,
      brandId: null,
      brandName: null,
      nomenclature: group.name,
      oneCTonnes: formatMilliTonnes(group.milli),
      operationalTonnes: "0",
      // Без марки сравнивать не с чем: разница не считается.
      differenceTonnes: null,
      unweightedPieces: 0,
      oneCLines: group.lines,
      positions: [],
    });
  }

  return { rows, isQuantityMissing: hasBalances && !hasQuantity };
}
