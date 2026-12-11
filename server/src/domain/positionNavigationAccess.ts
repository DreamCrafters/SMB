import { assignmentInboxNavigationItem, assignmentInboxSourceOptions, assignmentRegistries, directorAssignmentAccessOptions } from "../contracts/directorAssignments.js";
import { collegiumInitiativeAccessOptions, initiativeContours, initiativeNavigationItems } from "../contracts/collegiumInitiatives.js";
import { productWarehouseAccessOptions, productWarehouseNavigationItem } from "../contracts/productWarehouse.js";
import type { PositionNavigationAccessChange } from "../repositories/accountsRepository.js";
import { isNavigationAccessLevel, nonAdminNavigationItems, type NavigationAccessLevel } from "./accountAccessConfiguration.js";
import type { AuditEventDraft } from "./audit.js";
import { isAccountNavigationItem, type AccountNavigationItem } from "./auth.js";
import { isInstanceNavigationItem, type InstanceNavigation } from "./instanceAccess.js";
import { notificationTypes, type NotificationType } from "./notificationSettings.js";

/**
 * Выдача рабочей вкладки должностям («Доступ по вкладке») и разрешение рассылки
 * должности: проверка запроса и события журнала действий. Общий код HTTP API и
 * консольной команды сервера `positions:set-tab`, чтобы оба пути проверяли и
 * записывали изменение одинаково.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Короткая подпись уровня для журнала действий; UI держит свои формулировки. */
export function readNavigationAccessLevelLabel(
  navigationItem: AccountNavigationItem,
  level: NavigationAccessLevel,
): string {
  if (Array.isArray(level)) {
    return (level as string[])
      .map((role) => readNavigationAccessLevelLabel(navigationItem, role as NavigationAccessLevel))
      .join(", ");
  }
  const labels: Record<string, string> = {
    "business.board_assignments:view": "Только просмотр",
    "business.board_assignments:create": "Создание поручений",
    "business.board_assignments:review": "Приёмка",
    "business.railway_wagons:view": "Только просмотр",
    "business.railway_wagons:sales": "Менеджер по продажам",
    "business.railway_wagons:carrier": "Сотрудник по работе с РЖД",
    "business.railway_wagons:logistics": "Директор по логистике",
    "business.railway_wagons:dispatcher": "Диспетчер",
    ...Object.fromEntries(productWarehouseAccessOptions.map(({ id, label }) => [`${productWarehouseNavigationItem}:${id}`, label])),
    ...Object.fromEntries(assignmentInboxSourceOptions.map(({ id, label }) => [`${assignmentInboxNavigationItem}:${id}`, label])),
    ...Object.fromEntries(directorAssignmentAccessOptions.map(({ id, label }) => [`${assignmentRegistries.director.navigationItem}:${id}`, label])),
    ...Object.fromEntries(initiativeNavigationItems.flatMap((initiativeItem) => collegiumInitiativeAccessOptions.map(({ id, label }) => [`${initiativeItem}:${id}`, label]))),
  };

  return labels[`${navigationItem}:${level}`] ?? level;
}

export function readNavigationItemLabel(item: AccountNavigationItem) {
  const labels: Record<AccountNavigationItem, string> = {
    "admin.account_preview": "Предпросмотр",
    "admin.accounts": "Учётные записи",
    "admin.navigation": "Вкладки",
    "admin.database": "БД",
    "admin.user_actions": "Действия пользователей",
    "business.overview": "Обзор",
    "business.dispatcher": "Диспетчерская",
    "business.production": "Производство",
    "business.work": "Работа",
    "business.user_actions": "Действия пользователей",
    "business.production_plan": "План выработки",
    "business.refractory_shop": "Огнеупорный цех",
    "business.laboratory_results": "Результаты испытаний",
    "business.laboratory_review": "Лаборатория",
    "business.assignments": "Поручения",
    "business.board_assignments": "Поручения Совета директоров",
    "business.director_assignments": "Поручения генерального директора",
    "business.collegium_assignments": "Поручения Коллегии",
    "business.collegium_initiatives": initiativeContours.collegium.title,
    "business.manager_initiatives": initiativeContours.managers.title,
    "business.personnel": "Сотрудники",
    "business.warehouse_1c": "Склад 1С",
    "business.railway_wagons": "ЖД Вагоны",
    "business.product_warehouse": "Оперативный складской учёт",
    "business.nomenclature": "Номенклатура",
    "business.settings": "Настройки",
    "business.dispatcher_form": "Форма",
  };

  return labels[item];
}

export function validatePositionNavigationAccessRequest(input: unknown, instance?: InstanceNavigation):
  | {
      ok: true;
      value: {
        navigationItem: AccountNavigationItem;
        positionIds: string[];
        enabled: boolean;
        accessLevel?: NavigationAccessLevel;
      };
    }
  | { ok: false; errors: string[] } {
  if (!isRecord(input) || Array.isArray(input)) {
    return { ok: false, errors: ["Payload must be a JSON object."] };
  }

  const unknownFields = Object.keys(input).filter(
    (key) =>
      key !== "navigationItem" &&
      key !== "positionIds" &&
      key !== "enabled" &&
      key !== "accessLevel",
  );
  const navigationItem = input.navigationItem;
  const positionIds = Array.isArray(input.positionIds)
    ? input.positionIds
    : [];
  const errors: string[] = [];

  if (unknownFields.length > 0) {
    errors.push("Запрос содержит неизвестные поля.");
  }
  if (
    !isAccountNavigationItem(navigationItem) ||
    !nonAdminNavigationItems.includes(navigationItem)
  ) {
    errors.push("Выберите рабочую вкладку.");
  }
  if (
    positionIds.length === 0 ||
    !positionIds.every(
      (id) => typeof id === "string" && id.trim().length > 0,
    )
  ) {
    errors.push("Выберите хотя бы одну должность.");
  } else if (new Set(positionIds).size !== positionIds.length) {
    errors.push("Каждая должность должна встречаться в списке один раз.");
  }
  if (typeof input.enabled !== "boolean") {
    errors.push("enabled must be a boolean.");
  }
  // Уровень имеет смысл только вместе с выданной вкладкой и только у вкладок,
  // где доступ вообще делится на уровни.
  if (
    input.accessLevel !== undefined &&
    (input.enabled !== true ||
      !isAccountNavigationItem(navigationItem) ||
      !isNavigationAccessLevel(navigationItem, input.accessLevel))
  ) {
    errors.push("Выберите уровень доступа, доступный этой вкладке.");
  }
  if (isAccountNavigationItem(navigationItem) && !isInstanceNavigationItem(instance, navigationItem)) {
    errors.push("Такого раздела нет в этом экземпляре.");
  }
  if (
    errors.length > 0 ||
    !isAccountNavigationItem(navigationItem) ||
    !nonAdminNavigationItems.includes(navigationItem) ||
    typeof input.enabled !== "boolean"
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      navigationItem,
      positionIds: positionIds as string[],
      enabled: input.enabled,
      ...(isNavigationAccessLevel(navigationItem, input.accessLevel)
        ? { accessLevel: input.accessLevel }
        : {}),
    },
  };
}

export function readNotificationTypeLabel(type: NotificationType) {
  return notificationTypes.find(({ id }) => id === type)?.label ?? type;
}

/** Событие журнала о выдаче, снятии вкладки или смене уровня; без изменённых должностей события нет. */
export function buildPositionNavigationAccessAuditEvent(
  actor: AuditEventDraft["actor"],
  updated: PositionNavigationAccessChange | undefined,
): AuditEventDraft | undefined {
  if (updated === undefined || updated.positions.length === 0) {
    return undefined;
  }
  const navigationLabel = readNavigationItemLabel(updated.navigationItem);
  const levelLabel = updated.accessLevel === undefined
    ? undefined
    : readNavigationAccessLevelLabel(updated.navigationItem, updated.accessLevel);

  return {
    actor,
    category: "administration",
    action: "admin.position_navigation_access_update",
    summary: levelLabel === undefined
      ? `${updated.enabled ? "Включён" : "Отключён"} доступ к вкладке «${navigationLabel}»`
      : `Назначен уровень «${levelLabel}» на вкладке «${navigationLabel}»`,
    details: [
      { label: "Вкладка", value: navigationLabel },
      { label: "Доступ", value: updated.enabled ? "Включён" : "Отключён" },
      ...(levelLabel === undefined ? [] : [{ label: "Уровень", value: levelLabel }]),
      {
        label: "Должности",
        value: updated.positions.map((position) => position.displayName).join(", "),
      },
    ],
    targetType: "account_position",
  };
}

/** Событие журнала о разрешении рассылки должности; ненайденная должность события не даёт. */
export function buildPositionNotificationPermissionAuditEvent(
  actor: AuditEventDraft["actor"],
  input: { position: string; type: NotificationType; adminEnabled: boolean },
  result: { positionDisplayName: string } | undefined,
): AuditEventDraft | undefined {
  if (result === undefined) {
    return undefined;
  }

  return {
    actor,
    category: "administration",
    action: "admin.position_notification_permission_update",
    summary: `Изменено разрешение рассылки для должности «${result.positionDisplayName}»`,
    details: [
      { label: "Должность", value: result.positionDisplayName },
      { label: "Рассылка", value: readNotificationTypeLabel(input.type) },
      { label: "Доступ должности", value: input.adminEnabled ? "Включён" : "Выключен" },
    ],
    targetType: "account_position",
    targetId: input.position,
  };
}
