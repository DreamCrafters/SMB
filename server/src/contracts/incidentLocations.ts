/**
 * Места инцидента (30.11.2026): варианты поля «Место (цех/участок)» анкеты
 * «Открытие инцидента». Основной список читается из колонки Google-таблицы,
 * держатели раздела «Учётные записи» дополняют его на сайте.
 */
export const incidentLocationNameMaxLength = 120;

export type IncidentLocation =
  | { source: "google_sheets"; name: string }
  | {
      source: "site";
      id: string;
      name: string;
      addedByDisplayName: string;
      addedAt: string;
    };

export type IncidentLocationsResponse = {
  locations: IncidentLocation[];
  /** Google-таблицу сейчас не прочитать: в списке только места сайта. */
  isSheetUnavailable?: true;
};

export function normalizeIncidentLocationName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Одно место в разном регистре, с разными пробелами или через «ё»/«е» — одно и то
 * же место; уникальный ключ БД (`utf8mb4_unicode_ci`) тоже не различает «ё» и «е».
 */
export function incidentLocationKey(value: string) {
  return normalizeIncidentLocationName(value).toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
}

export function validateIncidentLocationName(
  value: unknown,
): { ok: true; value: string } | { ok: false; message: string } {
  if (typeof value !== "string") {
    return { ok: false, message: "Укажите название места." };
  }
  const name = normalizeIncidentLocationName(value);
  if (name.length === 0) {
    return { ok: false, message: "Укажите название места." };
  }
  if (name.length > incidentLocationNameMaxLength) {
    return {
      ok: false,
      message: `Название места — не длиннее ${incidentLocationNameMaxLength} символов.`,
    };
  }
  return { ok: true, value: name };
}

export function readIncidentLocationsResponse(
  payload: unknown,
): IncidentLocationsResponse | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.locations)) return undefined;
  const locations: IncidentLocation[] = [];
  for (const item of payload.locations) {
    const location = readIncidentLocation(item);
    if (location === undefined) return undefined;
    locations.push(location);
  }
  return payload.isSheetUnavailable === true ? { locations, isSheetUnavailable: true } : { locations };
}

function readIncidentLocation(value: unknown): IncidentLocation | undefined {
  if (!isRecord(value) || typeof value.name !== "string") return undefined;
  if (value.source === "google_sheets") {
    return { source: "google_sheets", name: value.name };
  }
  if (
    value.source === "site" &&
    typeof value.id === "string" &&
    typeof value.addedByDisplayName === "string" &&
    typeof value.addedAt === "string"
  ) {
    return {
      source: "site",
      id: value.id,
      name: value.name,
      addedByDisplayName: value.addedByDisplayName,
      addedAt: value.addedAt,
    };
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
