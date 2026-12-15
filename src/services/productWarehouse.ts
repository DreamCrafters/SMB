import {
  readProductWarehouseResponse,
  type ProductWarehouseCorrectionSubmission,
  type ProductWarehouseDecision,
  type ProductWarehouseItemSubmission,
  type ProductWarehouseReservationRequest,
  type ProductWarehouseResponse,
  type ProductWarehouseResubmission,
  type ProductWarehouseShipmentSubmission,
} from "../contracts/productWarehouse.js";
import { buildDevAccessHeaders } from "./devAccessSessionStorage.js";
import {
  describeRemoteNetworkFailure,
  resolveApiEndpoint,
} from "./remoteServer.js";

type RequestOptions = { baseUrl?: string; signal?: AbortSignal };

/** Ответ на чтение и на любое изменение — полное актуальное состояние раздела. */
export type ProductWarehouseResult =
  | ({ status: "ready" } & ProductWarehouseResponse)
  | { status: "error"; message: string; httpStatus?: number };

const basePath = "/api/product-warehouse";

const itemPath = (id: string) => `${basePath}/items/${encodeURIComponent(id)}`;
const reservationPath = (id: string, action: string) =>
  `${basePath}/reservations/${encodeURIComponent(id)}/${action}`;

export function requestProductWarehouse(options: RequestOptions = {}) {
  return requestState(basePath, "GET", undefined, options);
}

/** Выпуск ОТК: позиция с количеством, которое становится остатком. */
export function createProductWarehouseItem(
  submission: ProductWarehouseItemSubmission,
  options: RequestOptions = {},
) {
  return requestState(`${basePath}/items`, "POST", submission, options);
}

export function updateProductWarehouseItem(
  id: string,
  submission: Omit<ProductWarehouseItemSubmission, "stockPieces">,
  options: RequestOptions = {},
) {
  return requestState(itemPath(id), "PATCH", submission, options);
}

export function correctProductWarehouseStock(
  id: string,
  correction: ProductWarehouseCorrectionSubmission,
  options: RequestOptions = {},
) {
  return requestState(`${itemPath(id)}/corrections`, "POST", correction, options);
}

export function createProductWarehouseReservations(
  request: ProductWarehouseReservationRequest,
  options: RequestOptions = {},
) {
  return requestState(`${basePath}/reservations`, "POST", request, options);
}

export function resubmitProductWarehouseReservation(
  id: string,
  resubmission: ProductWarehouseResubmission,
  options: RequestOptions = {},
) {
  return requestState(reservationPath(id, "resubmit"), "POST", resubmission, options);
}

/** Своя заявка отзывается сразу; отмену подтверждённой брони подтверждает склад. */
export function cancelProductWarehouseReservation(
  id: string,
  comment: string,
  options: RequestOptions = {},
) {
  return requestState(reservationPath(id, "cancel"), "POST", { comment }, options);
}

export function decideProductWarehouseReservation(
  id: string,
  decision: { decision: ProductWarehouseDecision; comment: string },
  options: RequestOptions = {},
) {
  return requestState(reservationPath(id, "decision"), "POST", decision, options);
}

/** «Подтвердить выбранные»: склад подтверждает отмеченные заявки одним запросом. */
export function confirmProductWarehouseReservations(reservationIds: readonly string[], options: RequestOptions = {}) {
  return requestState(`${basePath}/reservations/confirmations`, "POST", { reservationIds }, options);
}

/** Решение склада по запросу отмены: подтвердить или отказать с комментарием. */
export function decideProductWarehouseCancellation(
  id: string,
  decision: { decision: ProductWarehouseDecision; comment: string },
  options: RequestOptions = {},
) {
  return requestState(reservationPath(id, "cancellation"), "POST", decision, options);
}

export function shipProductWarehouseReservation(
  id: string,
  shipment: ProductWarehouseShipmentSubmission,
  options: RequestOptions = {},
) {
  return requestState(reservationPath(id, "shipments"), "POST", shipment, options);
}

async function requestState(
  path: string,
  method: "GET" | "POST" | "PATCH",
  body: unknown,
  { baseUrl, signal }: RequestOptions,
): Promise<ProductWarehouseResult> {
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
      message: readErrorMessage(payload) ??
        (method === "GET" ? "Не удалось загрузить склад." : "Не удалось сохранить изменение."),
      httpStatus: response.status,
    };
  }
  const parsed = readProductWarehouseResponse(payload);
  return parsed === undefined
    ? { status: "error", message: "Не удалось прочитать данные склада." }
    : { status: "ready", ...parsed };
}

function readErrorMessage(payload: unknown) {
  if (typeof payload !== "object" || payload === null || !("error" in payload)) return undefined;
  const error = payload.error;
  return typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
    ? error.message
    : undefined;
}
