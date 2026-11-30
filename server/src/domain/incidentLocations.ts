import {
  incidentLocationKey,
  type IncidentLocation,
} from "../contracts/incidentLocations.js";

export type SiteIncidentLocation = Extract<IncidentLocation, { source: "site" }>;

/**
 * Полный список мест для администратора: сначала колонка Google-таблицы в её
 * порядке, затем добавленные на сайте по алфавиту.
 */
export function listIncidentLocations(
  sheetOptions: readonly string[],
  siteLocations: readonly SiteIncidentLocation[],
): IncidentLocation[] {
  return [
    ...sheetOptions.map((name) => ({ source: "google_sheets" as const, name })),
    ...sortByName(siteLocations),
  ];
}

/**
 * Варианты выпадающего списка анкеты: те же места без повторов. Место,
 * добавленное на сайте раньше, чем в таблицу, показывается один раз.
 */
export function mergeIncidentLocationOptions(
  sheetOptions: readonly string[],
  siteLocations: readonly Pick<SiteIncidentLocation, "name">[],
): string[] {
  const seen = new Set<string>();
  const options: string[] = [];
  for (const name of [...sheetOptions, ...sortByName(siteLocations).map((location) => location.name)]) {
    const key = incidentLocationKey(name);
    if (key.length === 0 || seen.has(key)) continue;
    seen.add(key);
    options.push(name);
  }
  return options;
}

export function hasIncidentLocation(
  locations: readonly Pick<IncidentLocation, "name">[],
  name: string,
) {
  const key = incidentLocationKey(name);
  return locations.some((location) => incidentLocationKey(location.name) === key);
}

function sortByName<Location extends Pick<SiteIncidentLocation, "name">>(
  locations: readonly Location[],
) {
  return [...locations].sort((left, right) => left.name.localeCompare(right.name, "ru-RU", { numeric: true }));
}
