import { laboratorySampleRegistrationFields } from "./laboratorySampleRegistrationJournal.js";
import { laboratoryChemicalAnalysisFields } from "./laboratoryChemicalAnalysisJournal.js";
import { laboratoryUnshapedProductSampleFields } from "./laboratoryUnshapedProductSampleJournal.js";
import { laboratoryFormedProductSampleFields } from "./laboratoryFormedProductSampleJournal.js";
import { laboratoryVerificationFields } from "./laboratoryVerificationJournal.js";
import { laboratoryClayMeasurementFields, laboratoryTemperMeasurementFields, laboratorySlipMeasurementFields, laboratoryRunnerMeasurementFields } from "./laboratoryRawMaterialQualityJournal.js";
import { laboratoryGreenProductQualityGeneralFields, laboratoryGreenProductQualityMeasurementFields } from "./laboratoryGreenProductQualityJournal.js";
import { productBrandFields } from "./productBrands.js";
import { rawMaterialNomenclatureFields } from "./rawMaterialNomenclature.js";
import { railwayWagonStageFields } from "./railwayWagons.js";

export const tableLayoutLimits = {
  minWidth: 64, maxWidth: 960, defaultWidth: 160,
  maxColumns: 512, textLines: 4, keyboardStep: 8,
} as const;

function defineTable<const Columns extends readonly string[]>(label: string, columns: Columns) {
  return { label, columns };
}
const chemicalColumns = laboratoryChemicalAnalysisFields.map(({ id }) => `analysis.${id}` as const);
const measurementColumns = [...new Set([
  ...laboratoryClayMeasurementFields, ...laboratoryTemperMeasurementFields,
  ...laboratorySlipMeasurementFields, ...laboratoryRunnerMeasurementFields,
  ...laboratoryGreenProductQualityMeasurementFields,
].map(({ id }) => id))];

/** Stable semantic column IDs; labels, filtering and optional columns never address stored widths. */
export const tableDefinitions = {
  "board.delegations": defineTable("Перепоручения по поручению СД", ["createdAt", "assignment", "responsible", "deadline", "status", "history"]),
  "assignments.inbox": defineTable("Поручения", ["source", "number", "summary", "assignedOn", "deadline", "status", "progress"]),
  "director.assignments": defineTable("Поручения генерального директора", ["number", "assignedOn", "summary", "department", "project", "responsible", "coExecutors", "deadline", "urgency", "importance", "progress", "completedOn", "note", "status", "incomingNumber", "durationWorkdays", "remainingWorkdays", "postponedUntil"]),
  "collegium.assignments": defineTable("Поручения Коллегии", ["number", "assignedOn", "summary", "meetingDate", "protocolNumber", "decisionNumber", "department", "project", "responsible", "coExecutors", "deadline", "urgency", "importance", "progress", "completedOn", "note", "status", "incomingNumber", "durationWorkdays", "remainingWorkdays", "postponedUntil"]),
  "collegium.initiatives": defineTable("Инициативы Коллегии", ["number", "title", "status", "direction", "initiator", "owner", "expectedEffect", "plannedResult", "updatedAt"]),
  "collegium.meetings": defineTable("Заседания Коллегии", ["number", "meetingDate", "format", "status", "items"]),
  "collegium.initiativeAssignments": defineTable("Поручения по инициативе", ["number", "summary", "responsible", "deadline", "status"]),
  "collegium.initiativeRevisions": defineTable("Ревизии инициативы", ["revision", "createdAt", "author", "status", "changedFields", "reason", "comment"]),
  "collegium.dashboardStatuses": defineTable("Дашборд Коллегии: статусы", ["status", "scale", "count"]),
  "collegium.dashboardEffect": defineTable("Дашборд Коллегии: эффект по направлениям", ["direction", "scale", "planned", "confirmed"]),
  "collegium.dashboardTopEffect": defineTable("Дашборд Коллегии: топ по эффекту", ["initiative", "status", "expectedEffect"]),
  "collegium.dashboardRisks": defineTable("Дашборд Коллегии: топ рисков", ["initiative", "level", "risk"]),
  "collegium.effectControl": defineTable("Контроль эффекта", ["effect", "planned", "actual", "deviation", "status", "signatures", "actions"]),
  "collegium.reference": defineTable("Справочник Коллегии", ["label", "unit", "significant", "state", "actions"]),
  "director.personnel": defineTable("Сотрудники", ["fullName", "position", "department", "category", "user", "status"]),
  "production.plan": defineTable("План выработки", ["date", "forming", "sorting", "unformed", "chamotte"]),
  "production.banks": defineTable("Банки: отчёт", ["metric", "bank.1", "bank.2", "bank.3", "bank.4"]),
  "production.brands": defineTable("Выработка по маркам", ["dayPlan", "monthPlan", "monthFact", "deviation"]),
  "production.granulation": defineTable("Грануляция: ввод", ["plates", "millHours", "fraction1630", "fraction1218"]),
  "dashboard.brands": defineTable("Выработка по маркам: история", ["date", "brand", "dayPlan", "dayFact", "monthPlan", "monthFact", "deviation", "yearDeviation"]),
  "dashboard.banks": defineTable("Банки: история", ["date", "bank", "material", "startMeasured", "startShipped", "endMeasured", "endShipped", "usedMeasured", "usedShipped"]),
  "dashboard.granulation": defineTable("Грануляция: история", ["date", "plates", "millHours", "day1630", "month1630", "day1218", "month1218"]),
  "dispatcher.equipment": defineTable("Оборудование", ["equipment", "production", "downtime", "reasons"]),
  "dispatcher.equipmentHistory": defineTable("История оборудования", ["date", "production", "downtime", "reasons", "note", "updatedAt"]),
  "dispatcher.incidents": defineTable("Инциденты", ["number", "status", "openedAt", "closedAt", "description"]),
  "dispatcher.visitors": defineTable("Посетители", ["visitor", "organization", "host", "enteredAt", "leftAt"]),
  "admin.audit": defineTable("Журнал действий", ["occurredAt", "actor", "action"]),
  "admin.database": defineTable("База данных", ["actions"]),
  "admin.accounts": defineTable("Учётные записи", ["position", "name", "login", "protection", "password", "navigation", "status"]),
  "admin.positions": defineTable("Должности", ["order", "position", "adminRights", "navigation", "accounts", "actions"]),
  "admin.navigationAccess": defineTable("Доступ к вкладке", ["position", "access", "level"]),
  "board.history": defineTable("История исполнения поручения", ["acceptedAt", "description", "responsible", "completedAt", "acceptedBy", "status", "meetingDate", "coExecutors", "deadline", "protocolNumber", "decisionNumber", "recurrence", "activeFrom", "activeTo", "createdBy", "updatedAt"]),
  "board.assignments": defineTable("Поручения Совета директоров", ["meetingDate", "description", "responsible", "coExecutors", "deadline", "status", "protocolNumber", "decisionNumber", "recurrence", "activeFrom", "activeTo", "createdBy", "updatedAt"]),
  "laboratory.banks": defineTable("Назначения банок", ["date", "bank", "material", "weightBasis", "bulkDensity", "assistant"]),
  "laboratory.samples": defineTable("Регистрация проб", [...laboratorySampleRegistrationFields.map(({ id }) => id), ...chemicalColumns]),
  "laboratory.analyses": defineTable("Химические анализы", ["sampleCode", "sampleNumber", "sampleName", ...laboratoryChemicalAnalysisFields.map(({ id }) => id)]),
  "laboratory.unshaped": defineTable("Неформованная продукция", [...laboratoryUnshapedProductSampleFields.filter(({ id }) => id !== "chemicalAnalysisNumber").map(({ id }) => id), ...chemicalColumns]),
  "laboratory.formed": defineTable("Формованная продукция", [...laboratoryFormedProductSampleFields.map(({ id }) => id), ...chemicalColumns]),
  "laboratory.verification": defineTable("Верификация", [...laboratoryVerificationFields.map(({ id }) => id), ...chemicalColumns]),
  "laboratory.rawQuality": defineTable("Качество сырья", ["date", "assistant", "master", "shift", "sampleCode", ...chemicalColumns, "measurements"]),
  "laboratory.measurements": defineTable("Замеры: история", ["counter", ...measurementColumns]),
  "laboratory.measurementForm": defineTable("Замеры: ввод", ["counter", ...measurementColumns, "actions"]),
  "laboratory.greenQuality": defineTable("Качество сырцовой продукции", [...laboratoryGreenProductQualityGeneralFields.map(({ id }) => id), "sampleCode", ...chemicalColumns, "measurements"]),
  "laboratory.rotaryKiln": defineTable("Вращающаяся печь № 2", ["date", "time", "material", "waterAbsorption", "temperatureBeforeCyclone", "temperatureBeforeFilter", "temperatureInFieldChamber", "temperatureAtRollback", "gasConsumptionPerHour", "vacuum", "pressure", "master", "firingOperator", "assistant", "sievePass05", "bulkDensity", "kilnLoadBucketsPerHour", "note"]),
  "laboratory.warehouse": defineTable("Склад сырья", ["date", "material", "location", "received", "supplier", "shipped", "recipient", "status", "actor", "actions"]),
  "laboratory.results": defineTable("Результаты испытаний", ["date", "section", "object", "identifier", "assistant", "protocol", "indicator.al2o3", "indicator.fe2o3", "indicator.sio2", "indicator.cao2", "indicator.p2o5", "indicator.loss_on_ignition", "indicator.moisture", "indicator.bulk_density", "indicator.water_absorption", "indicator.strength", "indicator.grain_composition"]),
  "notifications.personal": defineTable("Личные уведомления", ["notification", "email", "max"]),
  "notifications.positions": defineTable("Должности: уведомления", ["position", "accounts"]),
  "notifications.permissions": defineTable("Разрешения рассылок", ["notification", "enabled"]),
  "notifications.channels": defineTable("Каналы аккаунта", ["notification", "email", "max"]),
  "catalog.brands": defineTable("Марки", [...productBrandFields.map(({ id }) => id), "actions"]),
  "catalog.materials": defineTable("Номенклатура сырья", rawMaterialNomenclatureFields.map(({ id }) => id)),
  "railway.cargo": defineTable("Грузы заявки", ["name", "code", "palletCount", "palletWeight", "totalWeight", "dimensions", "fastening", "fasteningWeight", "actions"]),
  "railway.orders": defineTable("Заявки на вагоны", ["actions", "status", "declineComment", "contract", "direction", "station", "wagonType", "requiredDate", "cargo", "totalWeight", "rent", "tariff", "penalty", "carrier", "wagonNumber", "arrivalDate", "location", ...railwayWagonStageFields]),
  "refractory.banks": defineTable("Банки: ввод", ["metric", "bank.1", "bank.2", "bank.3", "bank.4"]),
  "refractory.cosh": defineTable("Выпуск ЦОШ", ["brand", "output", "actions"]),
  "refractory.equipment": defineTable("Выпуск формованных огнеупоров", ["equipment", "productBrand", "outputNorm", "actualPieces", "actualTons", "workedHours", "totalDowntimeHours", "mechanicalRepairHours", "electricalRepairHours", "carriageReplacementHours", "brandReplacementHours", "moldReplacementHours", "reserveHours", "workerAbsenceHours", "rawMaterialAbsenceHours", "note"]),
  "refractory.unformed": defineTable("Выпуск неформованных огнеупоров", ["brand", "norm", "actualContainers", "actualTons"]),
  "refractory.firing": defineTable("Обжиг", ["firingDate", "firingOperator", "wagons", "sortingDate", "sorter", "quantityPieces", "palletCount", "goodTonsAverageWeight", "goodTonsWeighed", "rejectTotalPieces", "rejectUnderburnPieces", "rejectCracksPieces", "rejectFusionPieces", "rejectChipsPieces", "note"]),
  "refractory.catalog": defineTable("Каталог вагонов", ["number", "onBoardDate", "capitalRepairPeriod", "load", "firingCount", "state"]),
  "refractory.inspections": defineTable("Осмотры вагонов", ["number", "sortingDate", "state", "inspectionDate", "inspector"]),
  "refractory.wagons": defineTable("Вагоны огнеупорного цеха", ["number", "settingDate", "brand", "pressDate", "pieces", "setter", "pressOperator", "inspectionDate", "firingOperator", "firingDates", "sorter", "sortingDate", "state", "checkedAt"]),
  "warehouse.sheet": defineTable("Исходный лист 1С", ["rowNumber"]),
  "warehouse.uploads": defineTable("Журнал приёма 1С", ["receivedAt", "file", "result", "summary"]),
  "warehouse.stock": defineTable("Остатки 1С", ["warehouse", "nomenclature", "openingBalance", "openingQuantity", "closingBalance", "closingQuantity"]),
  "warehouse.brandMatches": defineTable("Сопоставление марок с 1С", ["brand", "nomenclature"]),
  "warehouse.comparison": defineTable("Сравнение остатков 1С с оперативным учётом", ["brand", "nomenclature", "oneC", "operational", "difference", "unweighted"]),
  "warehouse.comparisonPositions": defineTable("Сравнение остатков: позиции оперативного учёта", ["releaseDate", "normative", "stock", "reserved", "weight"]),
  "warehouse.comparisonLines": defineTable("Сравнение остатков: строки 1С", ["warehouse", "nomenclature", "quantity"]),
  "productWarehouse.items": defineTable("Оперативный складской учёт: остатки", ["select", "brand", "normative", "stock", "reserved", "pending", "available", "releaseDate", "storageLocation", "chamotte", "damage", "meltdowns", "strength", "palletPieces", "palletWeight"]),
  "productWarehouse.clients": defineTable("Оперативный складской учёт: бронирование", ["company", "pending", "reserved", "open", "nearestShipment", "managers", "lastRequestedAt"]),
  "productWarehouse.reservations": defineTable("Оперативный складской учёт: брони", ["select", "ship", "requestedAt", "company", "brand", "releaseDate", "quantity", "shipped", "remaining", "status", "desiredShipmentDate", "requestNumber", "requestedBy", "comment"]),
  "productWarehouse.movements": defineTable("Оперативный складской учёт: движение по складу", ["createdAt", "kind", "brand", "releaseDate", "company", "change", "stockAfter", "reservationRemaining", "document", "createdBy", "comment"]),
} as const;

export type TableId = keyof typeof tableDefinitions;
export type TableColumnId<T extends TableId> = (typeof tableDefinitions)[T]["columns"][number]
  | (T extends "production.brands" ? `brand.${number}` : never)
  | (T extends "warehouse.sheet" ? `column.${number}` : never)
  | (T extends "admin.database" ? `field.${string}.${string}` : never);
export type TableWidths = Record<string, number>;
export type TableLayout = { tableId: TableId; revision: number; widths: TableWidths };
export type TableLayoutsResponse = { layouts: TableLayout[]; canManage: boolean };

export function isTableId(value: unknown): value is TableId {
  return typeof value === "string" && Object.hasOwn(tableDefinitions, value);
}

export function isTableColumnId<T extends TableId>(tableId: T, value: string): value is TableColumnId<T> {
  if ((tableDefinitions[tableId].columns as readonly string[]).includes(value)) return true;
  if (tableId === "production.brands") return /^brand\.([1-9]|[1-4]\d|50)$/u.test(value);
  if (tableId === "warehouse.sheet") return /^column\.\d{1,3}$/u.test(value) && Number(value.slice(7)) < tableLayoutLimits.maxColumns;
  if (tableId === "admin.database") return /^field\.[a-z][a-z0-9_]{0,63}\.[a-z][a-z0-9_]{0,63}$/u.test(value);
  return false;
}

export function getTableColumnWidth(tableId: TableId, columnId: string) {
  if (tableId === "admin.positions") {
    const widths: Record<string, number> = { order: 150, position: 180, adminRights: 120, navigation: 260, accounts: 84, actions: 180 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (tableId === "warehouse.stock") return columnId === "warehouse" || columnId === "nomenclature" ? 180 : 140;
  if (tableId === "warehouse.brandMatches") return columnId === "brand" ? 260 : 380;
  if (tableId === "warehouse.comparison") {
    const widths: Record<string, number> = { brand: 180, nomenclature: 185, oneC: 105, operational: 150, difference: 115, unweighted: 110 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (tableId === "warehouse.comparisonPositions") {
    const widths: Record<string, number> = { releaseDate: 130, normative: 170, stock: 150, reserved: 190, weight: 130 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (tableId === "warehouse.comparisonLines") return columnId === "quantity" ? 120 : 220;
  if (tableId === "dashboard.brands") {
    // Числовые колонки узкие, чтобы обе разницы — за месяц и накопленная за год — помещались
    // в окно 1280 px рядом с левым меню без прокрутки.
    const widths: Record<string, number> = { date: 110, brand: 190, dayPlan: 95, dayFact: 95, monthPlan: 130, monthFact: 105, deviation: 100, yearDeviation: 125 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (tableId === "productWarehouse.items") {
    const widths: Record<string, number> = { select: 130, brand: 160, normative: 150, stock: 100, reserved: 160, pending: 150, available: 110, releaseDate: 115, storageLocation: 150, chamotte: 110, damage: 140, meltdowns: 100, strength: 150, palletPieces: 125, palletWeight: 120 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (tableId === "productWarehouse.clients") {
    const widths: Record<string, number> = { company: 240, pending: 170, reserved: 160, open: 110, nearestShipment: 150, managers: 200, lastRequestedAt: 160 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (tableId === "productWarehouse.reservations") {
    const widths: Record<string, number> = { select: 120, ship: 125, requestedAt: 160, company: 200, brand: 160, releaseDate: 115, quantity: 130, shipped: 125, remaining: 140, status: 160, desiredShipmentDate: 140, requestNumber: 130, requestedBy: 170, comment: 240 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (tableId === "productWarehouse.movements") {
    const widths: Record<string, number> = { createdAt: 160, kind: 150, brand: 160, releaseDate: 115, company: 200, change: 120, stockAfter: 120, reservationRemaining: 140, document: 170, createdBy: 170, comment: 240 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (tableId === "refractory.catalog") {
    const widths: Record<string, number> = { number: 110, onBoardDate: 130, capitalRepairPeriod: 130, load: 140, firingCount: 130, state: 200 };
    return widths[columnId] ?? tableLayoutLimits.defaultWidth;
  }
  if (columnId === "actions" || columnId === "counter" || columnId === "rowNumber") return 96;
  if (/description|note|summary|reasons|navigation|actor|action|nomenclature/iu.test(columnId)) return 240;
  return tableLayoutLimits.defaultWidth;
}

export function clampTableColumnWidth(width: number) {
  return Math.min(tableLayoutLimits.maxWidth, Math.max(tableLayoutLimits.minWidth, Math.round(width)));
}

export function reconcileTableWidths(tableId: TableId, value: unknown): TableWidths {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => {
    const [key, width] = entry;
    return isTableColumnId(tableId, key) && typeof width === "number" && Number.isInteger(width)
    && width >= tableLayoutLimits.minWidth && width <= tableLayoutLimits.maxWidth;
  }));
}

export function validateTableLayout(value: unknown):
  | { ok: true; value: TableLayout } | { ok: false; message: string } {
  if (!isRecord(value) || !isTableId(value.tableId) || !Number.isSafeInteger(value.revision)
    || (value.revision as number) < 0 || !isRecord(value.widths)
    || Object.keys(value.widths).length > tableLayoutLimits.maxColumns) {
    return { ok: false, message: "Передайте известную таблицу, версию и допустимые ширины колонок." };
  }
  const widths = reconcileTableWidths(value.tableId, value.widths);
  if (Object.keys(widths).length !== Object.keys(value.widths).length) {
    return { ok: false, message: `Ширина известной колонки должна быть целым числом от ${tableLayoutLimits.minWidth} до ${tableLayoutLimits.maxWidth} пикселей.` };
  }
  return { ok: true, value: { tableId: value.tableId, revision: value.revision as number, widths } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
