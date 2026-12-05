import { readFile } from "node:fs/promises";
import {
  applyDispatcherEquipmentImport,
  readDispatcherEquipmentImportList,
} from "../integrations/dispatcherEquipmentImport.js";
import { readServerConfig } from "../config/env.js";
import { createDatabasePool } from "./pool.js";
import { createDatabaseTransactionContext, runWithDatabaseMutationLock } from "./transactionContext.js";
import { testDatabaseMutationLockName } from "./productionSnapshot.js";
import { createAuditRepository } from "../repositories/auditRepository.js";
import { createDispatcherEquipmentRepository } from "../repositories/dispatcherEquipmentRepository.js";

/**
 * Шаг выкатки экземпляров НМОУ: начальный список оборудования дневного отчёта.
 * Без `--apply` только показывает план; у экземпляра, где список уже был, ничего
 * не меняет.
 */
const sourceFile = new URL("../../assets/dispatcher-equipment/nmou.json", import.meta.url);
const actor = { userId: "system-dispatcher-equipment", accountId: "system-dispatcher-equipment", displayName: "Перенос списка оборудования" };

async function main() {
  const names = readDispatcherEquipmentImportList(JSON.parse(await readFile(sourceFile, "utf8")));
  const config = readServerConfig();
  const pool = createDatabasePool(config.databaseUrl);
  const database = createDatabaseTransactionContext(pool);
  const repository = createDispatcherEquipmentRepository(database.pool);
  const audit = createAuditRepository(database.pool);
  try {
    if (!process.argv.includes("--apply")) {
      const alreadyStarted = await repository.hasAnyRows();
      console.log(JSON.stringify({ environment: config.appEnv, equipment: names.length, wouldImport: alreadyStarted ? 0 : names.length }));
      return;
    }
    const apply = () => database.transaction.run(async () => {
      const result = await applyDispatcherEquipmentImport({ repository, audit, names, actor });
      console.log(JSON.stringify({ environment: config.appEnv, equipment: names.length, ...result }));
    });
    if (config.productionSnapshot.enabled) await runWithDatabaseMutationLock({ pool, lockName: testDatabaseMutationLockName, operation: apply });
    else await apply();
  } finally { await pool.end(); }
}

main().catch(() => {
  console.error("Список оборудования не перенесён. Проверьте файл списка, применение миграций и доступность БД.");
  process.exitCode = 1;
});
