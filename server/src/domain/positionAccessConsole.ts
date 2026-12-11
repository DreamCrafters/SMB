import type { DatabaseTransactionRunner } from "../db/transactionContext.js";
import type { AccountsRepository } from "../repositories/accountsRepository.js";
import type { AuditRepository } from "../repositories/auditRepository.js";
import type { NotificationSettingsRepository } from "../repositories/notificationSettingsRepository.js";
import type { AuditEventDraft } from "./audit.js";
import type { InstanceNavigation } from "./instanceAccess.js";
import { isInstanceNotificationType, isNotificationType, type NotificationType } from "./notificationSettings.js";
import {
  buildPositionNavigationAccessAuditEvent,
  buildPositionNotificationPermissionAuditEvent,
  validatePositionNavigationAccessRequest,
} from "./positionNavigationAccess.js";

/**
 * Выдача рабочей вкладки должностям и разрешения рассылки из консоли сервера
 * (`positions:set-tab`). Так настройку доступа, проверенную на test, повторяют
 * в production, где у запускающего нет входа на сайт.
 *
 * Server-console authority only: полномочия даёт доступ к консоли сервера, а не
 * аккаунт. Эту операцию нельзя открывать как HTTP-маршрут.
 */

export const positionAccessConsoleActor: AuditEventDraft["actor"] = {
  userId: "system-server-console",
  accountId: "system-server-console",
  displayName: "Консоль сервера",
  positionDisplayName: "Настройка доступа",
};

/** Ошибка с текстом, который можно показать в консоли: без параметров БД. */
export class PositionAccessConsoleError extends Error {}

export type PositionAccessConsoleInput = {
  navigationItem: string;
  /** Коды должностей или `"all"` — все должности, кроме системного администратора. */
  positionIds: string[] | "all";
  enabled: boolean;
  /**
   * Уровень внутри вкладки; без него у должности сохраняется текущий. Набор —
   * для вкладок, где роли совмещаются («ЖД Вагоны», «Оперативный склад»).
   */
  accessLevel?: string | string[];
  /** Тип рассылки, который разрешается этим же должностям. */
  notificationType?: string;
};

export type PositionAccessConsoleDependencies = {
  accounts: Pick<AccountsRepository, "listPositions" | "setPositionNavigationAccess">;
  notificationSettings: Pick<NotificationSettingsRepository, "listPositions" | "setPositionPermission">;
  audit: Pick<AuditRepository, "record">;
  transaction: DatabaseTransactionRunner;
  instance?: InstanceNavigation;
};

export type PositionAccessConsolePlan = Awaited<ReturnType<typeof planPositionAccess>>;

/** Проверяет запрос теми же правилами, что и сайт, и показывает текущее состояние должностей. */
export async function planPositionAccess(
  input: PositionAccessConsoleInput,
  dependencies: Pick<PositionAccessConsoleDependencies, "accounts" | "notificationSettings" | "instance">,
) {
  const storedPositions = await dependencies.accounts.listPositions();
  const assignable = storedPositions.filter((position) => position.accountType !== "admin");
  const positionIds = input.positionIds === "all"
    ? assignable.map((position) => position.id)
    : input.positionIds;
  const validation = validatePositionNavigationAccessRequest(
    {
      navigationItem: input.navigationItem,
      positionIds,
      enabled: input.enabled,
      ...(input.accessLevel === undefined ? {} : { accessLevel: input.accessLevel }),
    },
    dependencies.instance,
  );
  if (!validation.ok) {
    throw new PositionAccessConsoleError(validation.errors.join(" "));
  }

  const unknown = positionIds.filter((id) => !assignable.some((position) => position.id === id));
  if (unknown.length > 0) {
    throw new PositionAccessConsoleError(
      `Должность не найдена или системная: ${unknown.join(", ")}. Вкладки системного администратора не меняются.`,
    );
  }

  let notificationType: NotificationType | undefined;
  if (input.notificationType !== undefined) {
    if (!input.enabled) {
      throw new PositionAccessConsoleError("Разрешение рассылки задаётся только вместе с выдачей вкладки.");
    }
    if (
      !isNotificationType(input.notificationType) ||
      !isInstanceNotificationType(dependencies.instance, input.notificationType)
    ) {
      throw new PositionAccessConsoleError("Рассылка не найдена.");
    }
    notificationType = input.notificationType;
  }
  const notificationPositions = notificationType === undefined
    ? []
    : await dependencies.notificationSettings.listPositions();

  return {
    value: validation.value,
    ...(notificationType === undefined ? {} : { notificationType }),
    positions: validation.value.positionIds.map((id) => {
      const position = assignable.find((item) => item.id === id)!;

      return {
        id,
        displayName: position.displayName,
        hasTab: position.navigationItems.includes(validation.value.navigationItem),
        ...(notificationType === undefined
          ? {}
          : {
              notificationAllowed: notificationPositions
                .find((item) => item.position === id)
                ?.permissions.some((permission) => permission.type === notificationType && permission.adminEnabled) ?? false,
            }),
      };
    }),
  };
}

/**
 * Выполняет план одной транзакцией: вкладка и уровень, отзыв сессий, разрешения
 * рассылки и события журнала либо сохраняются вместе, либо откатываются вместе.
 */
export async function applyPositionAccess(
  input: PositionAccessConsoleInput,
  dependencies: PositionAccessConsoleDependencies,
) {
  const plan = await planPositionAccess(input, dependencies);

  return dependencies.transaction.run(async () => {
    const updated = await dependencies.accounts.setPositionNavigationAccess(plan.value, {
      userId: positionAccessConsoleActor.userId,
      isDevRootAdmin: false,
      isServerConsole: true,
    });
    if (updated === undefined) {
      throw new PositionAccessConsoleError("Список должностей изменился. Повторите запуск.");
    }
    const accessEvent = buildPositionNavigationAccessAuditEvent(positionAccessConsoleActor, updated);
    if (accessEvent !== undefined) {
      await dependencies.audit.record(accessEvent);
    }

    const notificationAllowed: string[] = [];
    const notificationType = plan.notificationType;
    if (notificationType !== undefined) {
      for (const position of plan.positions) {
        // Сохранение разрешения сбрасывает личные каналы должности, поэтому уже
        // разрешённую рассылку повторный запуск не трогает.
        if (position.notificationAllowed === true) {
          continue;
        }
        const permission = { position: position.id, type: notificationType, adminEnabled: true };
        const result = await dependencies.notificationSettings.setPositionPermission(permission);
        const event = buildPositionNotificationPermissionAuditEvent(positionAccessConsoleActor, permission, result);
        if (event === undefined) {
          throw new PositionAccessConsoleError("Список должностей изменился. Повторите запуск.");
        }
        await dependencies.audit.record(event);
        notificationAllowed.push(position.displayName);
      }
    }

    return {
      changedPositions: updated.positions.map((position) => position.displayName),
      notificationAllowed,
    };
  });
}
