import {
  readDispatcherEquipmentResponse,
  type DispatcherEquipmentAddRequest,
  type DispatcherEquipmentItem,
} from "../../server/src/contracts/dispatcherEquipment.js";
import { buildDevAccessHeaders } from "./devAccessSessionStorage.js";
import {
  describeRemoteNetworkFailure,
  resolveApiEndpoint,
} from "./remoteServer.js";

type RequestOptions = { baseUrl?: string; signal?: AbortSignal };

export type DispatcherEquipmentResult =
  | { status: "ready"; equipment: DispatcherEquipmentItem[] }
  | { status: "error"; message: string };

const dispatcherEquipmentPath = "/api/dispatcher/equipment";

export function requestDispatcherEquipment(options: RequestOptions = {}) {
  return requestEquipment(dispatcherEquipmentPath, "GET", undefined, options);
}

export function addDispatcherEquipment(
  request: DispatcherEquipmentAddRequest,
  options: RequestOptions = {},
) {
  return requestEquipment(dispatcherEquipmentPath, "POST", request, options);
}

export function removeDispatcherEquipment(id: string, options: RequestOptions = {}) {
  return requestEquipment(
    `${dispatcherEquipmentPath}/${encodeURIComponent(id)}`,
    "DELETE",
    undefined,
    options,
  );
}

async function requestEquipment(
  path: string,
  method: "GET" | "POST" | "DELETE",
  body: unknown,
  { baseUrl, signal }: RequestOptions,
): Promise<DispatcherEquipmentResult> {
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
      message: readErrorMessage(payload) ?? "Не удалось обновить список оборудования.",
    };
  }
  const parsed = readDispatcherEquipmentResponse(payload);
  return parsed === undefined
    ? { status: "error", message: "Не удалось прочитать список оборудования." }
    : { status: "ready", equipment: parsed.equipment };
}

function readErrorMessage(payload: unknown) {
  if (typeof payload !== "object" || payload === null || !("error" in payload)) return undefined;
  const error = payload.error;
  return typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
    ? error.message
    : undefined;
}
