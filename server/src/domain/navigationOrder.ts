import {
  accountNavigationItems,
  isAccountNavigationItem,
  type AccountNavigationItem,
} from "./auth.js";

export const defaultNavigationOrder: AccountNavigationItem[] = [
  "business.overview",
  "business.dispatcher",
  "business.production",
  "business.work",
  "business.production_plan",
  "business.refractory_shop",
  "business.laboratory_results",
  "business.laboratory_review",
  "business.assignments",
  "business.director_assignments",
  "business.personnel",
  "business.board_assignments",
  "business.collegium_assignments",
  "business.collegium_initiatives",
  "business.manager_initiatives",
  "business.warehouse_1c",
  "business.railway_wagons",
  "business.product_warehouse",
  "business.nomenclature",
  "business.settings",
  "business.user_actions",
  "business.dispatcher_form",
  "admin.account_preview",
  "admin.accounts",
  "admin.navigation",
  "admin.user_actions",
  "admin.database",
];

/**
 * Названия разделов левой панели переименовываются администратором. Хранится
 * только отличие от названия по умолчанию: пустая строка возвращает раздел к
 * исходному имени, поэтому сброс не требует отдельной операции.
 */
export type NavigationLabels = Partial<Record<AccountNavigationItem, string>>;

export const navigationLabelMaxLength = 60;

/** `catalog` — the sections of this instance (задача 147); by default every section of the code base. */
export function validateNavigationSettings(value: unknown, catalog: readonly AccountNavigationItem[] = accountNavigationItems):
  | { ok: true; value: { navigationOrder: AccountNavigationItem[]; navigationLabels: NavigationLabels } }
  | { ok: false; errors: string[] } {
  const order = validateNavigationOrder(value, catalog);

  if (!order.ok) return order;

  const rawLabels = typeof value === "object" && value !== null &&
      "navigationLabels" in value
    ? value.navigationLabels
    : undefined;

  if (rawLabels !== undefined && !isPlainRecord(rawLabels)) {
    return { ok: false, errors: ["Передайте названия вкладок объектом."] };
  }

  const labels: NavigationLabels = {};

  for (const [item, label] of Object.entries(rawLabels ?? {})) {
    if (!isAccountNavigationItem(item) || !catalog.includes(item)) {
      return { ok: false, errors: ["Название задано для неизвестной вкладки."] };
    }

    if (typeof label !== "string") {
      return { ok: false, errors: ["Название вкладки должно быть строкой."] };
    }

    const trimmed = label.trim().replace(/\s+/gu, " ");

    if (trimmed.length > navigationLabelMaxLength) {
      return {
        ok: false,
        errors: [
          `Название вкладки должно быть не длиннее ${navigationLabelMaxLength} символов.`,
        ],
      };
    }

    if (trimmed.length > 0) labels[item] = trimmed;
  }

  return {
    ok: true,
    value: { navigationOrder: order.value, navigationLabels: labels },
  };
}

export function reconcileNavigationLabels(value: unknown): NavigationLabels {
  if (!isPlainRecord(value)) return {};

  const labels: NavigationLabels = {};

  for (const [item, label] of Object.entries(value)) {
    if (!isAccountNavigationItem(item) || typeof label !== "string") continue;

    const trimmed = label.trim();

    if (trimmed.length > 0 && trimmed.length <= navigationLabelMaxLength) {
      labels[item] = trimmed;
    }
  }

  return labels;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateNavigationOrder(value: unknown, catalog: readonly AccountNavigationItem[] = accountNavigationItems):
  | { ok: true; value: AccountNavigationItem[] }
  | { ok: false; errors: string[] } {
  if (
    typeof value !== "object" ||
    value === null ||
    !("navigationOrder" in value) ||
    !Array.isArray(value.navigationOrder)
  ) {
    return { ok: false, errors: ["Передайте полный порядок вкладок."] };
  }

  const order = value.navigationOrder;
  if (
    order.length !== catalog.length ||
    !order.every((item) => isAccountNavigationItem(item) && catalog.includes(item)) ||
    new Set(order).size !== order.length
  ) {
    return {
      ok: false,
      errors: ["Порядок должен содержать каждую доступную вкладку ровно один раз."],
    };
  }

  return { ok: true, value: [...order] };
}

export function reconcileNavigationOrder(value: unknown) {
  const stored = Array.isArray(value) ? value : [];
  const seen = new Set<AccountNavigationItem>();
  const knownStoredItems = stored.flatMap((item) => {
    if (!isAccountNavigationItem(item) || seen.has(item)) return [];
    seen.add(item);
    return [item];
  });

  // Новый пункт каталога встаёт за ближайшим предшественником из порядка по умолчанию,
  // уже стоящим в последовательности, а не в конец меню; первый пункт каталога,
  // у которого предшественника нет, — в начало.
  const order = [...knownStoredItems];
  defaultNavigationOrder.forEach((item, index) => {
    if (seen.has(item)) return;
    const predecessorPosition = defaultNavigationOrder
      .slice(0, index)
      .reverse()
      .map((candidate) => order.indexOf(candidate))
      .find((position) => position >= 0);
    order.splice(predecessorPosition === undefined ? 0 : predecessorPosition + 1, 0, item);
  });

  return order;
}
