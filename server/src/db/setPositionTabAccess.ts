import { readServerConfig } from "../config/env.js";
import { createDatabasePool } from "./pool.js";
import { createDatabaseTransactionContext, runWithDatabaseMutationLock } from "./transactionContext.js";
import { testDatabaseMutationLockName } from "./productionSnapshot.js";
import { createAccountsRepository } from "../repositories/accountsRepository.js";
import { createAuditRepository } from "../repositories/auditRepository.js";
import { createNotificationSettingsRepository } from "../repositories/notificationSettingsRepository.js";
import {
  applyPositionAccess,
  planPositionAccess,
  PositionAccessConsoleError,
  type PositionAccessConsoleInput,
} from "../domain/positionAccessConsole.js";

const usage = `Выдача рабочей вкладки должностям из консоли сервера (то же, что «Доступ по вкладке» на сайте).
Запуск: npm --workspace server run positions:set-tab -- --tab <вкладка> (--positions <код,код> | --all-positions)
        [--level <уровень>] [--notification <тип рассылки>] [--disable] [--apply]
  --tab            рабочая вкладка, например business.manager_initiatives
  --positions      коды должностей через запятую
  --all-positions  все должности, кроме системного администратора
  --level          уровень внутри вкладки; без него у должности сохраняется текущий.
                   Совмещаемые роли — через запятую: --level output,warehouse
  --notification   разрешить этим должностям тип рассылки (личные каналы включает сам сотрудник)
  --disable        снять вкладку вместо выдачи
  --apply          выполнить; без него команда только показывает, что изменится
Сессии аккаунтов изменённых должностей отзываются, как при изменении на сайте.`;

function readArguments(argv: string[]): { input: PositionAccessConsoleInput; apply: boolean } {
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index]!;
    if (name === "--all-positions" || name === "--disable" || name === "--apply") {
      flags.add(name);
    } else if (name === "--tab" || name === "--positions" || name === "--level" || name === "--notification") {
      const value = argv[index + 1];
      if (value === undefined || value.startsWith("--") || values.has(name)) {
        throw new PositionAccessConsoleError(`Укажите одно значение для ${name}.`);
      }
      values.set(name, value);
      index += 1;
    } else {
      throw new PositionAccessConsoleError(`Неизвестный аргумент: ${name}.`);
    }
  }

  const navigationItem = values.get("--tab");
  const positions = values.get("--positions");
  if (navigationItem === undefined) {
    throw new PositionAccessConsoleError("Укажите вкладку: --tab.");
  }
  if ((positions === undefined) === !flags.has("--all-positions")) {
    throw new PositionAccessConsoleError("Укажите должности: либо --positions, либо --all-positions.");
  }
  const level = values.get("--level");
  // Roles that combine («ЖД Вагоны», «Оперативный склад») are given as one comma list.
  const accessLevel = level?.includes(",")
    ? level.split(",").map((role) => role.trim()).filter((role) => role.length > 0)
    : level;
  const notificationType = values.get("--notification");

  return {
    apply: flags.has("--apply"),
    input: {
      navigationItem,
      positionIds: positions === undefined
        ? "all"
        : positions.split(",").map((id) => id.trim()).filter((id) => id.length > 0),
      enabled: !flags.has("--disable"),
      ...(accessLevel === undefined ? {} : { accessLevel }),
      ...(notificationType === undefined ? {} : { notificationType }),
    },
  };
}

async function main() {
  if (process.argv.includes("--help")) {
    console.log(usage);
    return;
  }
  const { input, apply } = readArguments(process.argv.slice(2));
  const config = readServerConfig();
  const pool = createDatabasePool(config.databaseUrl);
  const database = createDatabaseTransactionContext(pool);
  const dependencies = {
    accounts: createAccountsRepository(database.pool),
    notificationSettings: createNotificationSettingsRepository(database.pool),
    audit: createAuditRepository(database.pool),
    transaction: database.transaction,
    instance: config.instance?.navigation,
  };
  try {
    if (!apply) {
      const plan = await planPositionAccess(input, dependencies);
      console.log(JSON.stringify({
        environment: config.appEnv,
        applied: false,
        tab: plan.value.navigationItem,
        enabled: plan.value.enabled,
        level: plan.value.accessLevel ?? null,
        notification: plan.notificationType ?? null,
        positions: plan.positions.map(({ displayName, hasTab, notificationAllowed }) => ({
          displayName,
          hasTab,
          ...(notificationAllowed === undefined ? {} : { notificationAllowed }),
        })),
      }));
      return;
    }
    const run = async () => {
      const result = await applyPositionAccess(input, dependencies);
      console.log(JSON.stringify({ environment: config.appEnv, applied: true, ...result }));
    };
    // The test backend serializes every writer with the production snapshot.
    if (config.productionSnapshot.enabled) {
      await runWithDatabaseMutationLock({ pool, lockName: testDatabaseMutationLockName, operation: run });
    } else {
      await run();
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  // Database errors can contain parameters; only this command's own messages are printed.
  console.error(error instanceof PositionAccessConsoleError
    ? `${error.message}\n\n${usage}`
    : "Доступ не изменён: проверьте применение миграций и доступность БД. Изменения откатились.");
  process.exitCode = 1;
});
