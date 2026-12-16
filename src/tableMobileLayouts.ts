import type { TableColumnId, TableId } from "../server/src/contracts/tableLayouts";

/**
 * Как таблица читается на телефоне — когда область содержимого не шире 590 px
 * (медиазапросы `[data-mobile-layout]` в `styles.css`).
 *
 * - `cards` — список записей (реестры, журналы, истории событий): каждая строка
 *   становится карточкой «подпись — значение», а её заголовком — колонка `title`
 *   (по умолчанию первая, кроме флажка выбора и действий).
 * - `table` — сравнение по колонкам и ввод в сетку (планы, отчёты по банкам,
 *   формы выпуска, история показателей по датам): таблица остаётся таблицей,
 *   первая колонка закрепляется слева и сужается, остальное прокручивается вбок.
 *
 * Новая таблица обязана выбрать вид здесь: реестр типизирован по всем `TableId`.
 */
export type TableMobileLayout<T extends TableId = TableId> =
  | { mode: "cards"; title?: TableColumnId<T> }
  | { mode: "table" };

/** Колонки, которые не годятся в заголовок карточки: в них нет имени записи. */
export const tableMobileServiceColumns: readonly string[] = ["select", "actions"];

const cards = { mode: "cards" } as const;
const table = { mode: "table" } as const;

export const tableMobileLayouts: { [T in TableId]: TableMobileLayout<T> } = {
  "board.delegations": { mode: "cards", title: "assignment" },
  "assignments.inbox": { mode: "cards", title: "summary" },
  "director.assignments": { mode: "cards", title: "summary" },
  "collegium.assignments": { mode: "cards", title: "summary" },
  "collegium.initiatives": { mode: "cards", title: "title" },
  "collegium.meetings": cards,
  "collegium.initiativeAssignments": { mode: "cards", title: "summary" },
  "collegium.initiativeRevisions": cards,
  "collegium.dashboardStatuses": table,
  "collegium.dashboardEffect": table,
  "collegium.dashboardTopEffect": cards,
  "collegium.dashboardRisks": cards,
  "collegium.effectControl": cards,
  "collegium.reference": cards,
  "director.personnel": cards,
  "production.plan": table,
  "production.banks": table,
  "production.brands": table,
  "production.granulation": table,
  "dashboard.brands": table,
  "dashboard.banks": table,
  "dashboard.granulation": table,
  "dispatcher.equipment": cards,
  "dispatcher.equipmentHistory": cards,
  "dispatcher.incidents": cards,
  "dispatcher.visitors": cards,
  "admin.audit": { mode: "cards", title: "action" },
  "admin.database": table,
  "admin.accounts": { mode: "cards", title: "name" },
  "admin.positions": { mode: "cards", title: "position" },
  "admin.navigationAccess": table,
  "board.history": { mode: "cards", title: "description" },
  "board.assignments": { mode: "cards", title: "description" },
  "laboratory.banks": cards,
  "laboratory.samples": cards,
  "laboratory.analyses": cards,
  "laboratory.unshaped": cards,
  "laboratory.formed": cards,
  "laboratory.verification": cards,
  "laboratory.rawQuality": cards,
  "laboratory.measurements": table,
  "laboratory.measurementForm": table,
  "laboratory.greenQuality": cards,
  "laboratory.rotaryKiln": cards,
  "laboratory.warehouse": { mode: "cards", title: "material" },
  "laboratory.results": { mode: "cards", title: "object" },
  "notifications.personal": table,
  "notifications.positions": table,
  "notifications.permissions": table,
  "notifications.channels": table,
  "catalog.brands": cards,
  "catalog.materials": cards,
  "railway.cargo": table,
  "railway.orders": { mode: "cards", title: "contract" },
  "refractory.banks": table,
  "refractory.cosh": table,
  "refractory.equipment": table,
  "refractory.unformed": table,
  "refractory.firing": table,
  "refractory.catalog": cards,
  "refractory.inspections": cards,
  "refractory.wagons": cards,
  "warehouse.sheet": table,
  "warehouse.uploads": cards,
  "warehouse.stock": { mode: "cards", title: "nomenclature" },
  "warehouse.brandMatches": cards,
  "warehouse.comparison": cards,
  "warehouse.comparisonPositions": cards,
  "warehouse.comparisonLines": cards,
  "productWarehouse.items": cards,
  "productWarehouse.clients": cards,
  "productWarehouse.reservations": { mode: "cards", title: "brand" },
  "productWarehouse.movements": cards,
};
