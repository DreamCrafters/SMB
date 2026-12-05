/**
 * Оборудование дневного диспетчерского отчёта (05.12.2026): позиции анкеты
 * «Оборудование» хранятся в БД экземпляра, а не в коде. Список пополняют и
 * сокращают держатели раздела «Учётные записи»; порядок списка — порядок анкеты,
 * дневного отчёта и его рассылки.
 */
export const dispatcherEquipmentNameMaxLength = 120;

export type DispatcherEquipmentItem = {
  id: string;
  name: string;
  addedByDisplayName: string;
  addedAt: string;
};

export type DispatcherEquipmentResponse = {
  equipment: DispatcherEquipmentItem[];
};

/**
 * Куда поставить новую позицию: после позиции с этим ID, в начало списка
 * (`null`) или в конец (поле не передано).
 */
export type DispatcherEquipmentAddRequest = {
  name: string;
  afterId?: string | null;
};

export function normalizeDispatcherEquipmentName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Одна позиция в разном регистре, с разными пробелами или через «ё»/«е» — одна и
 * та же; уникальный ключ БД (`utf8mb4_unicode_ci`) тоже не различает «ё» и «е».
 */
export function dispatcherEquipmentKey(value: string) {
  return normalizeDispatcherEquipmentName(value).toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
}

export function validateDispatcherEquipmentName(
  value: unknown,
): { ok: true; value: string } | { ok: false; message: string } {
  if (typeof value !== "string") {
    return { ok: false, message: "Укажите название оборудования." };
  }
  const name = normalizeDispatcherEquipmentName(value);
  if (name.length === 0) {
    return { ok: false, message: "Укажите название оборудования." };
  }
  if (name.length > dispatcherEquipmentNameMaxLength) {
    return {
      ok: false,
      message: `Название оборудования — не длиннее ${dispatcherEquipmentNameMaxLength} символов.`,
    };
  }
  return { ok: true, value: name };
}

export function validateDispatcherEquipmentAddRequest(
  value: unknown,
): { ok: true; value: DispatcherEquipmentAddRequest } | { ok: false; message: string } {
  if (!isRecord(value)) return { ok: false, message: "Укажите название оборудования." };
  const name = validateDispatcherEquipmentName(value.name);
  if (!name.ok) return name;
  if (value.afterId === undefined) return { ok: true, value: { name: name.value } };
  if (value.afterId === null) return { ok: true, value: { name: name.value, afterId: null } };
  if (typeof value.afterId !== "string" || value.afterId.trim().length === 0) {
    return { ok: false, message: "Выберите, после какой позиции поставить оборудование." };
  }
  return { ok: true, value: { name: name.value, afterId: value.afterId } };
}

/**
 * Группа позиции — название без номера: «Пресс №7» относится к «Пресс». По ней
 * интерфейс предлагает место новой позиции, а сводка «Обзора» считает работающие.
 */
export function readDispatcherEquipmentGroup(name: string) {
  return dispatcherEquipmentKey(name.replace(/\s*№.*$/u, ""));
}

/**
 * Предлагаемое место новой позиции: сразу за последней позицией той же группы,
 * а если такой группы нет — в конце списка (`undefined`).
 */
export function suggestDispatcherEquipmentAfterId(
  equipment: readonly Pick<DispatcherEquipmentItem, "id" | "name">[],
  name: string,
) {
  const group = readDispatcherEquipmentGroup(name);
  if (group.length === 0) return undefined;
  const sameGroup = equipment.filter((item) => readDispatcherEquipmentGroup(item.name) === group);
  return sameGroup.at(-1)?.id;
}

export function readDispatcherEquipmentResponse(
  payload: unknown,
): DispatcherEquipmentResponse | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.equipment)) return undefined;
  const equipment: DispatcherEquipmentItem[] = [];
  for (const item of payload.equipment) {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      typeof item.name !== "string" ||
      typeof item.addedByDisplayName !== "string" ||
      typeof item.addedAt !== "string"
    ) {
      return undefined;
    }
    equipment.push({
      id: item.id,
      name: item.name,
      addedByDisplayName: item.addedByDisplayName,
      addedAt: item.addedAt,
    });
  }
  return { equipment };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
