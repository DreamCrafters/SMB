import type {
  AccountAccessErrorCode,
  AdminAccountSummary,
  AdminPositionSummary,
  AdminPositionsListResponse,
  AdminAccountsListResponse,
  CreateAdminAccountRequest,
  CreateAdminAccountResponse,
  ResetAdminAccountPasswordRequest,
  SaveAdminPositionOrderRequest,
  SaveAdminPositionRequest,
  SaveAdminPositionResponse,
  SetAdminAccountLoginEnabledRequest,
  SetAdminAccountLoginEnabledResponse,
  SetAdminAccountProtectedRequest,
  SetAdminAccountProtectedResponse,
  SetAdminPositionAdminNavigationRequest,
  SetAdminPositionAdminNavigationResponse,
  SetAdminPositionNavigationAccessRequest,
  SetAdminAccountPositionRequest,
  SetAdminAccountPositionResponse,
  SetAdminAccountNavigationRequest,
  SetAdminAccountNavigationResponse,
} from "../contracts";
import { boardAssignmentAccessLevels } from "../contracts/accounts.js";
import { isCollegiumInitiativeAccess } from "../contracts/collegiumInitiatives.js";
import { isRailwayWagonAccess } from "../contracts/railwayWagons.js";
import { isProductWarehouseAccess } from "../contracts/productWarehouse.js";
import { buildDevAccessHeaders } from "./devAccessSessionStorage.js";
import {
  describeRemoteNetworkFailure,
  resolveApiEndpoint,
  type RemoteServerErrorCode,
} from "./remoteServer.js";

const ADMIN_ACCOUNTS_PATH = "/api/admin/accounts";
const ADMIN_ACCOUNTS_RESET_PASSWORD_PATH = "/api/admin/accounts/reset-password";
const ADMIN_POSITIONS_PATH = "/api/admin/positions";

export type AdminAccountsErrorState = {
  status: "error";
  message: string;
  code?: AccountAccessErrorCode | RemoteServerErrorCode;
  statusCode?: number;
};

export type AdminAccountsListResult =
  | {
      status: "ready";
      accounts: AdminAccountSummary[];
      canManageProtectedAccounts: boolean;
    }
  | AdminAccountsErrorState;

export type CreateAdminAccountResult =
  | {
      status: "ready";
      account: AdminAccountSummary;
    }
  | AdminAccountsErrorState;

export type ResetAdminAccountPasswordResult =
  | {
      status: "ready";
    }
  | AdminAccountsErrorState;

export type SetAdminAccountLoginEnabledResult =
  | {
      status: "ready";
      userId: string;
      userStatus: "active" | "suspended";
    }
  | AdminAccountsErrorState;
export type SetAdminAccountProtectedResult =
  | {
      status: "ready";
      userId: string;
      isProtected: boolean;
    }
  | AdminAccountsErrorState;
export type SetAdminAccountPositionResult =
  | { status: "ready"; account: AdminAccountSummary }
  | AdminAccountsErrorState;
export type DeleteAdminAccountResult =
  | { status: "ready" }
  | AdminAccountsErrorState;

export type SetAdminAccountNavigationResult =
  | { status: "ready"; account: AdminAccountSummary }
  | AdminAccountsErrorState;

export type AdminPositionsResult =
  | {
      status: "ready";
      positions: AdminPositionSummary[];
      canAssignAdminNavigation: boolean;
      canManageProtectedPositions: boolean;
    }
  | AdminAccountsErrorState;
export type SaveAdminPositionResult =
  | { status: "ready"; position: AdminPositionSummary }
  | AdminAccountsErrorState;
export type DeleteAdminPositionResult =
  | { status: "ready" }
  | AdminAccountsErrorState;
export type SetAdminPositionAdminNavigationResult =
  | ({ status: "ready" } & SetAdminPositionAdminNavigationResponse)
  | AdminAccountsErrorState;

export function canDeleteAdminPosition(position: AdminPositionSummary) {
  return (
    position.accountType !== "admin" &&
    position.usageCount === 0
  );
}

export async function requestAdminPositions(
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<AdminPositionsResult> {
  return requestPositions("GET", undefined, { baseUrl, signal });
}

export async function createAdminPosition(
  value: SaveAdminPositionRequest,
  options: AdminAccountsRequestOptions = {},
): Promise<SaveAdminPositionResult> {
  return requestPositionSave(ADMIN_POSITIONS_PATH, "POST", value, options);
}

export async function updateAdminPosition(
  id: string,
  value: SaveAdminPositionRequest,
  options: AdminAccountsRequestOptions = {},
): Promise<SaveAdminPositionResult> {
  return requestPositionSave(`${ADMIN_POSITIONS_PATH}/${encodeURIComponent(id)}`, "PATCH", value, options);
}

export async function saveAdminPositionOrder(
  positionIds: SaveAdminPositionOrderRequest["positionIds"],
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<AdminPositionsResult> {
  const path = `${ADMIN_POSITIONS_PATH}/order`;
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });
  try {
    const response = await fetch(endpoint, {
      method: "PUT",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify({ positionIds }),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      return readRemoteError(
        payload,
        response.status,
        "Не удалось сохранить порядок должностей.",
      );
    }
    if (isAdminPositionsListResponse(payload)) {
      return {
        status: "ready",
        positions: payload.positions,
        canAssignAdminNavigation: payload.canAssignAdminNavigation,
        canManageProtectedPositions: payload.canManageProtectedPositions,
      };
    }
    return {
      status: "error",
      message: "Сервер вернул порядок должностей в неподдерживаемом формате.",
      code: "invalid_response",
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "error",
        message: "Сохранение порядка должностей отменено.",
      };
    }
    return {
      status: "error",
      message: describeRemoteNetworkFailure(
        "Не удалось сохранить порядок должностей.",
        { baseUrl },
      ),
      code: "network_error",
    };
  }
}

export async function setAdminPositionNavigationAccess(
  value: SetAdminPositionNavigationAccessRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<AdminPositionsResult> {
  const path = `${ADMIN_POSITIONS_PATH}/navigation-access`;
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });
  try {
    const response = await fetch(endpoint, {
      method: "PUT",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify(value),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      return readRemoteError(
        payload,
        response.status,
        "Не удалось изменить доступ к вкладке.",
      );
    }
    if (isAdminPositionsListResponse(payload)) {
      return {
        status: "ready",
        positions: payload.positions,
        canAssignAdminNavigation: payload.canAssignAdminNavigation,
        canManageProtectedPositions: payload.canManageProtectedPositions,
      };
    }
    return {
      status: "error",
      message: "Сервер вернул доступы в неподдерживаемом формате.",
      code: "invalid_response",
    };
  } catch (error) {
    if (isAbortError(error)) {
      return { status: "error", message: "Изменение доступа отменено." };
    }
    return {
      status: "error",
      message: describeRemoteNetworkFailure(
        "Не удалось изменить доступ к вкладке.",
        { baseUrl },
      ),
      code: "network_error",
    };
  }
}

export async function deleteAdminPosition(
  id: string,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<DeleteAdminPositionResult> {
  const path = `${ADMIN_POSITIONS_PATH}/${encodeURIComponent(id)}`;
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });
  try {
    const response = await fetch(endpoint, {
      method: "DELETE",
      headers: buildDevAccessHeaders({ Accept: "application/json" }),
      credentials: "include",
      signal,
    });
    const payload = await readJson(response);
    if (!response.ok) {
      return readRemoteError(payload, response.status, "Не удалось удалить должность.");
    }
    if (isOkResponse(payload)) {
      return { status: "ready" };
    }
    return { status: "error", message: "Сервер вернул неподдерживаемый ответ удаления.", code: "invalid_response" };
  } catch (error) {
    if (isAbortError(error)) return { status: "error", message: "Удаление должности отменено." };
    return { status: "error", message: describeRemoteNetworkFailure("Не удалось удалить должность.", { baseUrl }), code: "network_error" };
  }
}

export async function setAdminPositionAdminNavigation(
  value: SetAdminPositionAdminNavigationRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<SetAdminPositionAdminNavigationResult> {
  const path = `${ADMIN_POSITIONS_PATH}/${encodeURIComponent(value.id)}/protection`;
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });
  try {
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify({ adminNavigationItems: value.adminNavigationItems }),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      return readRemoteError(
        payload,
        response.status,
        "Не удалось изменить права администратора.",
      );
    }
    if (isSetAdminPositionAdminNavigationResponse(payload)) {
      return { status: "ready", ...payload };
    }
    return {
      status: "error",
      message: "Сервер вернул права администратора в неподдерживаемом формате.",
      code: "invalid_response",
    };
  } catch (error) {
    if (isAbortError(error)) {
      return { status: "error", message: "Изменение прав администратора отменено." };
    }
    return {
      status: "error",
      message: describeRemoteNetworkFailure(
        "Не удалось изменить права администратора.",
        { baseUrl },
      ),
      code: "network_error",
    };
  }
}

async function requestPositions(
  method: "GET",
  body: undefined,
  { baseUrl, signal }: AdminAccountsRequestOptions,
): Promise<AdminPositionsResult> {
  const endpoint = resolveApiEndpoint(ADMIN_POSITIONS_PATH, ADMIN_POSITIONS_PATH, { baseUrl });
  try {
    const response = await fetch(endpoint, { method, headers: buildDevAccessHeaders({ Accept: "application/json" }), credentials: "include", signal });
    const payload = await readJson(response);
    if (!response.ok) return readRemoteError(payload, response.status, "Не удалось загрузить должности.");
    if (isAdminPositionsListResponse(payload)) {
      return {
        status: "ready",
        positions: payload.positions,
        canAssignAdminNavigation: payload.canAssignAdminNavigation,
        canManageProtectedPositions: payload.canManageProtectedPositions,
      };
    }
    return { status: "error", message: "Сервер вернул должности в неподдерживаемом формате.", code: "invalid_response" };
  } catch (error) {
    if (isAbortError(error)) return { status: "error", message: "Запрос должностей отменён." };
    return { status: "error", message: describeRemoteNetworkFailure("Не удалось загрузить должности.", { baseUrl }), code: "network_error" };
  }
}

async function requestPositionSave(
  path: string,
  method: "POST" | "PATCH",
  value: SaveAdminPositionRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions,
): Promise<SaveAdminPositionResult> {
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });
  try {
    const response = await fetch(endpoint, {
      method,
      headers: buildDevAccessHeaders({ Accept: "application/json", "Content-Type": "application/json" }),
      credentials: "include",
      signal,
      body: JSON.stringify(value),
    });
    const payload = await readJson(response);
    if (!response.ok) return readRemoteError(payload, response.status, "Не удалось сохранить должность.");
    if (isSaveAdminPositionResponse(payload)) return { status: "ready", position: payload.position };
    return { status: "error", message: "Сервер вернул должность в неподдерживаемом формате.", code: "invalid_response" };
  } catch (error) {
    if (isAbortError(error)) return { status: "error", message: "Запрос должности отменён." };
    return { status: "error", message: describeRemoteNetworkFailure("Не удалось сохранить должность.", { baseUrl }), code: "network_error" };
  }
}

export function hasAdminAccountLogin(
  accounts: AdminAccountSummary[],
  login: string,
) {
  const normalizedLogin = login.trim().toLowerCase();

  return accounts.some(
    (account) => account.login.trim().toLowerCase() === normalizedLogin,
  );
}

type AdminAccountsRequestOptions = {
  baseUrl?: string;
  signal?: AbortSignal;
};

export async function requestAdminAccounts({
  baseUrl,
  signal,
}: AdminAccountsRequestOptions = {}): Promise<AdminAccountsListResult> {
  const endpoint = resolveApiEndpoint(ADMIN_ACCOUNTS_PATH, ADMIN_ACCOUNTS_PATH, {
    baseUrl,
  });
  try {
    const response = await fetch(endpoint, {
      method: "GET",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
      }),
      credentials: "include",
      signal,
    });
    const payload = await readJson(response);

    if (!response.ok) {
      return readRemoteError(payload, response.status, "Сервер отклонил запрос учётных записей.");
    }

    if (isAdminAccountsListResponse(payload)) {
      return {
        status: "ready",
        accounts: payload.accounts,
        canManageProtectedAccounts: payload.canManageProtectedAccounts,
      };
    }

    return {
      status: "error",
      message: "Сервер вернул список учётных записей в неподдерживаемом формате.",
      code: "invalid_response",
      statusCode: response.status,
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "error",
        message: "Запрос учётных записей отменён.",
      };
    }

    return {
      status: "error",
      message: describeRemoteNetworkFailure("Не удалось запросить учётные записи.", {
        baseUrl,
      }),
      code: "network_error",
    };
  }
}

export async function deleteAdminAccount(
  userId: string,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<DeleteAdminAccountResult> {
  const path = `${ADMIN_ACCOUNTS_PATH}/${encodeURIComponent(userId)}`;
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });
  try {
    const response = await fetch(endpoint, {
      method: "DELETE",
      headers: buildDevAccessHeaders({ Accept: "application/json" }),
      credentials: "include",
      signal,
    });
    const payload = await readJson(response);
    if (!response.ok) {
      return readRemoteError(payload, response.status, "Не удалось удалить учётную запись.");
    }
    if (isOkResponse(payload)) return { status: "ready" };
    return { status: "error", message: "Сервер вернул неподдерживаемый ответ удаления.", code: "invalid_response" };
  } catch (error) {
    if (isAbortError(error)) return { status: "error", message: "Удаление учётной записи отменено." };
    return { status: "error", message: describeRemoteNetworkFailure("Не удалось удалить учётную запись.", { baseUrl }), code: "network_error" };
  }
}

export async function createAdminAccount(
  value: CreateAdminAccountRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<CreateAdminAccountResult> {
  const endpoint = resolveApiEndpoint(ADMIN_ACCOUNTS_PATH, ADMIN_ACCOUNTS_PATH, {
    baseUrl,
  });

  const positions = value.positions ?? (value.position === undefined ? [] : [value.position]);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify({
        login: value.login,
        password: value.password,
        displayName: value.displayName,
        email: value.email,
        maxUserId: value.maxUserId,
        ...(value.positions === undefined
          ? { position: positions[0] }
          : { positions, position: positions[0] }),
      }),
    });
    const payload = await readJson(response);

    if (!response.ok) {
      return readRemoteError(payload, response.status, "Сервер отклонил создание учётной записи.");
    }

    if (isCreateAdminAccountResponse(payload)) {
      return {
        status: "ready",
        account: payload.account,
      };
    }

    return {
      status: "error",
      message: "Сервер вернул созданную учётную запись в неподдерживаемом формате.",
      code: "invalid_response",
      statusCode: response.status,
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "error",
        message: "Запрос создания учётной записи отменён.",
      };
    }

    return {
      status: "error",
      message: describeRemoteNetworkFailure("Не удалось создать учётную запись.", {
        baseUrl,
      }),
      code: "network_error",
    };
  }
}

export async function setAdminAccountLoginEnabled(
  value: SetAdminAccountLoginEnabledRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<SetAdminAccountLoginEnabledResult> {
  const endpoint = resolveApiEndpoint(ADMIN_ACCOUNTS_PATH, ADMIN_ACCOUNTS_PATH, {
    baseUrl,
  });

  try {
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify(value),
    });
    const payload = await readJson(response);

    if (!response.ok) {
      return readRemoteError(
        payload,
        response.status,
        "Сервер отклонил изменение доступа.",
      );
    }

    if (isSetAdminAccountLoginEnabledResponse(payload)) {
      return {
        status: "ready",
        userId: payload.userId,
        userStatus: payload.userStatus,
      };
    }

    return {
      status: "error",
      message: "Сервер вернул статус доступа в неподдерживаемом формате.",
      code: "invalid_response",
      statusCode: response.status,
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "error",
        message: "Запрос изменения доступа отменён.",
      };
    }

    return {
      status: "error",
      message: describeRemoteNetworkFailure("Не удалось изменить доступ.", {
        baseUrl,
      }),
      code: "network_error",
    };
  }
}

export async function setAdminAccountProtected(
  value: SetAdminAccountProtectedRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<SetAdminAccountProtectedResult> {
  const path = `${ADMIN_ACCOUNTS_PATH}/${encodeURIComponent(value.userId)}/protection`;
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });

  try {
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify({ isProtected: value.isProtected }),
    });
    const payload = await readJson(response);

    if (!response.ok) {
      return readRemoteError(
        payload,
        response.status,
        "Сервер отклонил изменение защиты учётной записи.",
      );
    }
    if (isSetAdminAccountProtectedResponse(payload)) {
      return { status: "ready", ...payload };
    }
    return {
      status: "error",
      message: "Сервер вернул защиту учётной записи в неподдерживаемом формате.",
      code: "invalid_response",
      statusCode: response.status,
    };
  } catch (error) {
    if (isAbortError(error)) {
      return { status: "error", message: "Изменение защиты отменено." };
    }
    return {
      status: "error",
      message: describeRemoteNetworkFailure(
        "Не удалось изменить защиту учётной записи.",
        { baseUrl },
      ),
      code: "network_error",
    };
  }
}

export async function setAdminAccountPosition(
  value: SetAdminAccountPositionRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<SetAdminAccountPositionResult> {
  const path = `${ADMIN_ACCOUNTS_PATH}/${encodeURIComponent(value.accessId)}/position`;
  const endpoint = resolveApiEndpoint(path, path, { baseUrl });

  try {
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify(value.positions === undefined
        ? { position: value.position }
        : { positions: value.positions }),
    });
    const payload = await readJson(response);

    if (!response.ok) {
      return readRemoteError(
        payload,
        response.status,
        "Сервер отклонил смену должности.",
      );
    }

    if (isSetAdminAccountPositionResponse(payload)) {
      return { status: "ready", account: payload.account };
    }

    return {
      status: "error",
      message: "Сервер вернул учётную запись в неподдерживаемом формате.",
      code: "invalid_response",
      statusCode: response.status,
    };
  } catch (error) {
    if (isAbortError(error)) {
      return { status: "error", message: "Смена должности отменена." };
    }

    return {
      status: "error",
      message: describeRemoteNetworkFailure("Не удалось изменить должность.", {
        baseUrl,
      }),
      code: "network_error",
    };
  }
}

export async function setAdminAccountNavigation(
  value: SetAdminAccountNavigationRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<SetAdminAccountNavigationResult> {
  const endpoint = resolveApiEndpoint(ADMIN_ACCOUNTS_PATH, ADMIN_ACCOUNTS_PATH, {
    baseUrl,
  });

  try {
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify(value),
    });
    const payload = await readJson(response);

    if (!response.ok) {
      return readRemoteError(payload, response.status, "Сервер отклонил изменение вкладок.");
    }

    if (isSetAdminAccountNavigationResponse(payload)) {
      return { status: "ready", account: payload.account };
    }

    return { status: "error", message: "Сервер вернул доступы в неподдерживаемом формате.", code: "invalid_response" };
  } catch (error) {
    if (isAbortError(error)) return { status: "error", message: "Запрос отменён." };
    return { status: "error", message: describeRemoteNetworkFailure("Не удалось изменить вкладки.", { baseUrl }), code: "network_error" };
  }
}

export async function resetAdminAccountPassword(
  value: ResetAdminAccountPasswordRequest,
  { baseUrl, signal }: AdminAccountsRequestOptions = {},
): Promise<ResetAdminAccountPasswordResult> {
  const endpoint = resolveApiEndpoint(
    ADMIN_ACCOUNTS_RESET_PASSWORD_PATH,
    ADMIN_ACCOUNTS_RESET_PASSWORD_PATH,
    { baseUrl },
  );

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      credentials: "include",
      signal,
      body: JSON.stringify(value),
    });
    const payload = await readJson(response);

    if (!response.ok) {
      return readRemoteError(payload, response.status, "Сервер отклонил сброс пароля.");
    }

    if (isOkResponse(payload)) {
      return { status: "ready" };
    }

    return {
      status: "error",
      message: "Сервер вернул сброс пароля в неподдерживаемом формате.",
      code: "invalid_response",
      statusCode: response.status,
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "error",
        message: "Запрос сброса пароля отменён.",
      };
    }

    return {
      status: "error",
      message: describeRemoteNetworkFailure("Не удалось сбросить пароль.", {
        baseUrl,
      }),
      code: "network_error",
    };
  }
}

async function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";

  if (!contentType.includes("application/json")) {
    return null;
  }

  try {
    return await response.json();
  } catch {
    return null;
  }
}

function readRemoteError(
  payload: unknown,
  statusCode: number,
  fallback: string,
): AdminAccountsErrorState {
  return {
    status: "error",
    message: readErrorMessage(payload, fallback),
    code: readErrorCode(payload),
    statusCode,
  };
}

function readErrorMessage(payload: unknown, fallback: string) {
  if (
    isRecord(payload) &&
    isRecord(payload.error) &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }

  return fallback;
}

function readErrorCode(payload: unknown) {
  if (
    isRecord(payload) &&
    isRecord(payload.error) &&
    isKnownErrorCode(payload.error.code)
  ) {
    return payload.error.code;
  }

  return undefined;
}

function isAdminAccountsListResponse(
  value: unknown,
): value is AdminAccountsListResponse {
  return (
    isRecord(value) &&
    Array.isArray(value.accounts) &&
    value.accounts.every(isAdminAccountSummary) &&
    typeof value.canManageProtectedAccounts === "boolean"
  );
}

function isAdminPositionsListResponse(value: unknown): value is AdminPositionsListResponse {
  return (
    isRecord(value) &&
    Array.isArray(value.positions) &&
    value.positions.every(isAdminPositionSummary) &&
    typeof value.canAssignAdminNavigation === "boolean" &&
    typeof value.canManageProtectedPositions === "boolean"
  );
}

function isSaveAdminPositionResponse(value: unknown): value is SaveAdminPositionResponse {
  return isRecord(value) && isAdminPositionSummary(value.position);
}

function isAdminPositionSummary(value: unknown): value is AdminPositionSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.displayName === "string" &&
    typeof value.accountType === "string" &&
    Array.isArray(value.navigationItems) &&
    Array.isArray(value.capabilities) &&
    typeof value.boardAssignmentAccess === "string" &&
    boardAssignmentAccessLevels.includes(
      value.boardAssignmentAccess as (typeof boardAssignmentAccessLevels)[number],
    ) &&
    isRailwayWagonAccess(value.railwayWagonAccess) &&
    (value.productWarehouseAccess === undefined ||
      isProductWarehouseAccess(value.productWarehouseAccess)) &&
    isCollegiumInitiativeAccess(value.collegiumInitiativeAccess) &&
    isCollegiumInitiativeAccess(value.managerInitiativeAccess) &&
    typeof value.showOverviewVisitors === "boolean" &&
    typeof value.isProtected === "boolean" &&
    typeof value.hasAdminRights === "boolean" &&
    (value.adminNavigationItems === undefined ||
      (Array.isArray(value.adminNavigationItems) &&
        value.adminNavigationItems.every((item) => typeof item === "string"))) &&
    typeof value.usageCount === "number" &&
    typeof value.createdAt === "string"
  );
}

function isSetAdminPositionAdminNavigationResponse(
  value: unknown,
): value is SetAdminPositionAdminNavigationResponse {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    Array.isArray(value.adminNavigationItems) &&
    value.adminNavigationItems.every((item) => typeof item === "string")
  );
}

function isCreateAdminAccountResponse(
  value: unknown,
): value is CreateAdminAccountResponse {
  return isRecord(value) && isAdminAccountSummary(value.account);
}

function isSetAdminAccountLoginEnabledResponse(
  value: unknown,
): value is SetAdminAccountLoginEnabledResponse {
  return (
    isRecord(value) &&
    typeof value.userId === "string" &&
    (value.userStatus === "active" || value.userStatus === "suspended")
  );
}

function isSetAdminAccountProtectedResponse(
  value: unknown,
): value is SetAdminAccountProtectedResponse {
  return (
    isRecord(value) &&
    typeof value.userId === "string" &&
    typeof value.isProtected === "boolean"
  );
}

function isSetAdminAccountPositionResponse(
  value: unknown,
): value is SetAdminAccountPositionResponse {
  return isRecord(value) && isAdminAccountSummary(value.account);
}

function isSetAdminAccountNavigationResponse(
  value: unknown,
): value is SetAdminAccountNavigationResponse {
  return isRecord(value) && isAdminAccountSummary(value.account);
}

function isAdminAccountSummary(value: unknown): value is AdminAccountSummary {
  return (
    isRecord(value) &&
    typeof value.accessId === "string" &&
    typeof value.userId === "string" &&
    typeof value.login === "string" &&
    typeof value.userDisplayName === "string" &&
    (value.email === undefined || typeof value.email === "string") &&
    (value.maxUserId === undefined || typeof value.maxUserId === "string") &&
    typeof value.userStatus === "string" &&
    typeof value.isProtected === "boolean" &&
    typeof value.isProtectedByAdminRights === "boolean" &&
    (value.isRootAdmin === undefined || typeof value.isRootAdmin === "boolean") &&
    typeof value.accessDisplayName === "string" &&
    typeof value.accountType === "string" &&
    typeof value.position === "string" &&
    (value.positions === undefined || (
      Array.isArray(value.positions) &&
      value.positions.every((position) => typeof position === "string")
    )) &&
    typeof value.positionDisplayName === "string" &&
    isRecord(value.scope) &&
    Array.isArray(value.capabilities) &&
    Array.isArray(value.navigationItems) &&
    typeof value.createdAt === "string"
  );
}

function isOkResponse(value: unknown) {
  return isRecord(value) && value.ok === true;
}

function isKnownErrorCode(
  value: unknown,
): value is AccountAccessErrorCode | RemoteServerErrorCode {
  return (
    value === "server_not_configured" ||
    value === "network_error" ||
    value === "invalid_response" ||
    value === "access_denied" ||
    value === "not_found" ||
    value === "server_error"
  );
}

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
