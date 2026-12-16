import {
  readWarehouse1cBrandMatchesResponse,
  readWarehouse1cComparisonResponse,
  type Warehouse1cBrandMatchRequest,
  type Warehouse1cBrandMatchesResponse,
  type Warehouse1cComparisonResponse,
} from "../contracts/warehouse1cComparison.js";
import { buildDevAccessHeaders } from "./devAccessSessionStorage.js";
import {
  describeRemoteNetworkFailure,
  resolveApiEndpoint,
} from "./remoteServer.js";

type RequestOptions = { baseUrl?: string; signal?: AbortSignal };

export type Warehouse1cComparisonResult =
  | ({ status: "ready" } & Warehouse1cComparisonResponse)
  | { status: "error"; message: string };

export type Warehouse1cBrandMatchesResult =
  | ({ status: "ready" } & Warehouse1cBrandMatchesResponse)
  | { status: "error"; message: string };

const comparisonPath = "/api/warehouse-1c/comparison";
const brandMatchesPath = "/api/warehouse-1c/brand-matches";

/** Сравнение остатков 1С с оперативным учётом; без даты сервер берёт последний отчёт. */
export async function requestWarehouse1cComparison(
  reportDate: string | undefined,
  options: RequestOptions = {},
): Promise<Warehouse1cComparisonResult> {
  const path = reportDate === undefined
    ? comparisonPath
    : `${comparisonPath}?${new URLSearchParams({ reportDate }).toString()}`;
  const result = await requestJson(path, "GET", undefined, options, "Не удалось загрузить сравнение остатков.");

  if (result.status === "error") return result;

  const parsed = readWarehouse1cComparisonResponse(result.payload);

  return parsed === undefined
    ? { status: "error", message: "Сервер вернул сравнение остатков в неподдерживаемом формате." }
    : { status: "ready", ...parsed };
}

export function requestWarehouse1cBrandMatches(options: RequestOptions = {}) {
  return requestBrandMatches(brandMatchesPath, "GET", undefined, options);
}

/** Выбор пары марки; ответ — актуальный журнал целиком, потому что автоподбор других марок мог измениться. */
export function saveWarehouse1cBrandMatch(
  brandId: string,
  request: Warehouse1cBrandMatchRequest,
  options: RequestOptions = {},
) {
  return requestBrandMatches(`${brandMatchesPath}/${encodeURIComponent(brandId)}`, "PUT", request, options);
}

async function requestBrandMatches(
  path: string,
  method: "GET" | "PUT",
  body: unknown,
  options: RequestOptions,
): Promise<Warehouse1cBrandMatchesResult> {
  const result = await requestJson(path, method, body, options, "Не удалось обновить журнал сопоставлений.");

  if (result.status === "error") return result;

  const parsed = readWarehouse1cBrandMatchesResponse(result.payload);

  return parsed === undefined
    ? { status: "error", message: "Не удалось прочитать журнал сопоставлений." }
    : { status: "ready", ...parsed };
}

async function requestJson(
  path: string,
  method: "GET" | "PUT",
  body: unknown,
  { baseUrl, signal }: RequestOptions,
  fallbackMessage: string,
): Promise<{ status: "ok"; payload: unknown } | { status: "error"; message: string }> {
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
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { status: "error", message: "Запрос отменён." };
    }

    return {
      status: "error",
      message: describeRemoteNetworkFailure("Не удалось связаться с сервером.", { baseUrl }),
    };
  }

  const payload: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    return { status: "error", message: readErrorMessage(payload) ?? fallbackMessage };
  }

  return { status: "ok", payload };
}

function readErrorMessage(payload: unknown) {
  if (typeof payload !== "object" || payload === null || !("error" in payload)) return undefined;

  const error = payload.error;

  return typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
    ? error.message
    : undefined;
}
