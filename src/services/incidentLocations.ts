import {
  readIncidentLocationsResponse,
  type IncidentLocation,
} from "../../server/src/contracts/incidentLocations.js";
import { buildDevAccessHeaders } from "./devAccessSessionStorage.js";
import {
  describeRemoteNetworkFailure,
  resolveApiEndpoint,
} from "./remoteServer.js";

type RequestOptions = { baseUrl?: string; signal?: AbortSignal };

export type IncidentLocationsResult =
  | { status: "ready"; locations: IncidentLocation[]; isSheetUnavailable: boolean }
  | { status: "error"; message: string };

const incidentLocationsPath = "/api/dispatcher/incident-locations";

export function requestIncidentLocations(options: RequestOptions = {}) {
  return requestLocations(incidentLocationsPath, "GET", undefined, options);
}

export function addIncidentLocation(name: string, options: RequestOptions = {}) {
  return requestLocations(incidentLocationsPath, "POST", { name }, options);
}

export function deleteIncidentLocation(id: string, options: RequestOptions = {}) {
  return requestLocations(
    `${incidentLocationsPath}/${encodeURIComponent(id)}`,
    "DELETE",
    undefined,
    options,
  );
}

async function requestLocations(
  path: string,
  method: "GET" | "POST" | "DELETE",
  body: unknown,
  { baseUrl, signal }: RequestOptions,
): Promise<IncidentLocationsResult> {
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method,
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      }),
      credentials: "include",
      signal,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    return {
      status: "error",
      message: describeRemoteNetworkFailure("Не удалось связаться с сервером.", { baseUrl }),
    };
  }
  const payload: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    return {
      status: "error",
      message: readErrorMessage(payload) ?? "Не удалось обновить список мест.",
    };
  }
  const parsed = readIncidentLocationsResponse(payload);
  return parsed === undefined
    ? { status: "error", message: "Не удалось прочитать список мест." }
    : { status: "ready", locations: parsed.locations, isSheetUnavailable: parsed.isSheetUnavailable === true };
}

function readErrorMessage(payload: unknown) {
  if (typeof payload !== "object" || payload === null || !("error" in payload)) return undefined;
  const error = payload.error;
  return typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
    ? error.message
    : undefined;
}
