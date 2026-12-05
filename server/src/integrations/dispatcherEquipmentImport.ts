import {
  dispatcherEquipmentKey,
  validateDispatcherEquipmentName,
} from "../contracts/dispatcherEquipment.js";
import type { AuditRepository } from "../repositories/auditRepository.js";
import type { DispatcherEquipmentRepository } from "../repositories/dispatcherEquipmentRepository.js";

/**
 * Начальный список оборудования дневного отчёта организации (05.12.2026): файл
 * `server/assets/dispatcher-equipment/<организация>.json` с полем `equipment` —
 * названиями в порядке анкеты. Загружается один раз: если у экземпляра уже были
 * позиции (в том числе убранные), список ведут на сайте и файл не применяется.
 */
export type DispatcherEquipmentImportActor = {
  userId: string;
  accountId: string;
  displayName: string;
};

export function readDispatcherEquipmentImportList(source: unknown): string[] {
  const equipment = typeof source === "object" && source !== null && !Array.isArray(source)
    ? (source as Record<string, unknown>).equipment
    : undefined;
  if (!Array.isArray(equipment) || equipment.length === 0) {
    throw new Error("The equipment list must be a non-empty `equipment` array.");
  }
  const seen = new Set<string>();
  return equipment.map((value, index) => {
    const validation = validateDispatcherEquipmentName(value);
    if (!validation.ok) throw new Error(`equipment[${index}]: ${validation.message}`);
    const key = dispatcherEquipmentKey(validation.value);
    if (seen.has(key)) throw new Error(`equipment[${index}] repeats «${validation.value}».`);
    seen.add(key);
    return validation.value;
  });
}

/** Must run inside one database transaction: the list and its audit event commit together. */
export async function applyDispatcherEquipmentImport({
  repository,
  audit,
  names,
  actor,
}: {
  repository: DispatcherEquipmentRepository;
  audit: AuditRepository;
  names: readonly string[];
  actor: DispatcherEquipmentImportActor;
}) {
  const result = await repository.importInitial({
    names,
    actor: { userId: actor.userId, displayName: actor.displayName },
  });
  if (result.imported > 0) {
    await audit.record({
      actor: { ...actor, positionDisplayName: "Администратор" },
      category: "administration",
      action: "data.import",
      targetType: "database_section",
      targetId: "dispatcher_equipment",
      summary: `Перенесён список оборудования дневного отчёта: ${result.imported} позиций.`,
    });
  }
  return result;
}
