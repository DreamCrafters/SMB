import {
  readInitiativeAssignmentRegistry,
  readInitiativeContour,
  type InitiativeContourId,
  type CollegiumAttachment,
  type CollegiumAttentionItem,
  type CollegiumRoleAssignmentRequest,
  type CollegiumDashboard,
  type CollegiumEffectFactInput,
  type CollegiumEffectGroupSaveRequest,
  type CollegiumVerifierRole,
  type CollegiumPassportSaveRequest,
  type CollegiumReference,
  type CollegiumReferenceCreateInput,
  type CollegiumReferenceKind,
  type CollegiumReferenceUpdateInput,
  type CollegiumSettings,
  type CollegiumSettingsInput,
  type CollegiumSettingsResponse,
  type CollegiumCommentKind,
  type CollegiumInitiative,
  type CollegiumInitiativeActionRequest,
  type CollegiumInitiativeComment,
  type CollegiumInitiativeDetailResponse,
  type CollegiumInitiativeFilters,
  type CollegiumInitiativeListResponse,
  type CollegiumInitiativeResultInput,
  type CollegiumInitiativeSaveRequest,
  type CollegiumMeeting,
  type CollegiumMeetingDetailResponse,
  type CollegiumMeetingListResponse,
} from "../contracts/collegiumInitiatives.js";
import {
  type DirectorAssignment,
  type DirectorAssignmentInput,
} from "../../server/src/contracts/directorAssignments.js";
import { buildDevAccessHeaders } from "./devAccessSessionStorage.js";
import { describeRemoteNetworkFailure, resolveApiEndpoint } from "./remoteServer.js";

/** Граница запросов модуля инициатив (все контуры): данные и права — только с сервера. */
export class CollegiumInitiativesRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "CollegiumInitiativesRequestError";
  }
}

async function request<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(resolveApiEndpoint(path, path, {}), {
      method,
      credentials: "include",
      signal,
      headers: buildDevAccessHeaders({
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      }),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new CollegiumInitiativesRequestError(
      describeRemoteNetworkFailure("Не удалось связаться с сервером.", {}),
      0,
    );
  }
  const payload: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const message = isRecord(payload) && isRecord(payload.error) &&
        typeof payload.error.message === "string"
      ? payload.error.message
      : "Не удалось выполнить действие.";
    throw new CollegiumInitiativesRequestError(message, response.status);
  }
  return payload as T;
}

/** Фильтры реестра применяет сервер; пустые значения не передаются. */
export function buildCollegiumFilterQuery(filters: CollegiumInitiativeFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (typeof value === "string" && value.trim() !== "") params.set(key, value.trim());
  }
  const query = params.toString();
  return query === "" ? "" : `?${query}`;
}

/** Выгрузка или печатная форма: файл отдаёт сервер по тем же правам и фильтрам. */
export async function downloadCollegiumFile(path: string) {
  const response = await fetch(resolveApiEndpoint(path, path, {}), {
    credentials: "include",
    headers: buildDevAccessHeaders({}),
  });
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => undefined);
    throw readRequestError(payload, response.status, "Не удалось сформировать файл.");
  }
  return response.blob();
}

/** Вложения инициативы или заседания: владелец задаётся базовым путём API. */
export type CollegiumAttachmentsApi = {
  upload: (file: File) => Promise<CollegiumAttachment>;
  addLink: (link: { url: string; label: string }) => Promise<CollegiumAttachment>;
  download: (attachmentId: string) => Promise<Blob>;
  remove: (attachmentId: string) => Promise<void>;
};

export function createCollegiumAttachmentsApi(ownerPath: string): CollegiumAttachmentsApi {
  const base = `${ownerPath}/attachments`;
  const itemPath = (attachmentId: string) => `${base}/${encodeURIComponent(attachmentId)}`;
  return {
    async upload(file) {
      const path = `${base}?fileName=${encodeURIComponent(file.name)}`;
      let response: Response;
      try {
        response = await fetch(resolveApiEndpoint(path, path, {}), {
          method: "POST",
          credentials: "include",
          headers: buildDevAccessHeaders({
            Accept: "application/json",
            "Content-Type": "application/octet-stream",
          }),
          body: file,
        });
      } catch {
        throw new CollegiumInitiativesRequestError(
          describeRemoteNetworkFailure("Не удалось связаться с сервером.", {}),
          0,
        );
      }
      const payload: unknown = await response.json().catch(() => undefined);
      if (!response.ok) throw readRequestError(payload, response.status, "Не удалось загрузить файл.");
      return (payload as { attachment: CollegiumAttachment }).attachment;
    },
    async addLink(link) {
      const result = await request<{ attachment: CollegiumAttachment }>(`${base}/links`, "POST", link);
      return result.attachment;
    },
    async download(attachmentId) {
      const path = itemPath(attachmentId);
      const response = await fetch(resolveApiEndpoint(path, path, {}), {
        credentials: "include",
        headers: buildDevAccessHeaders({}),
      });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => undefined);
        throw readRequestError(payload, response.status, "Не удалось открыть файл.");
      }
      return response.blob();
    },
    async remove(attachmentId) {
      await request<{ ok: true }>(itemPath(attachmentId), "DELETE");
    },
  };
}

/**
 * Клиент API одного контура: все пути берутся из его описателя, поэтому запросы
 * контуров не пересекаются. Права и данные приходят только с сервера.
 */
export function createInitiativesApi(contourId: InitiativeContourId) {
  const { apiPaths } = readInitiativeContour(contourId);
  const initiativesPath = apiPaths.initiatives;
  const meetingsPath = apiPaths.meetings;
  const settingsPath = apiPaths.settings;
  const effectGroupsPath = apiPaths.effectGroups;
  const initiativePath = (id: string) => `${initiativesPath}/${encodeURIComponent(id)}`;

  async function postInitiativeChange(id: string, path: string, body: unknown) {
    const result = await request<{ initiative: CollegiumInitiative }>(
      `${initiativePath(id)}/${path}`,
      "POST",
      body,
    );
    return result.initiative;
  }

  return {
    contourId,

    requestCollegiumInitiatives(signal?: AbortSignal, filters: CollegiumInitiativeFilters = {}) {
      return request<CollegiumInitiativeListResponse>(
        `${initiativesPath}${buildCollegiumFilterQuery(filters)}`,
        "GET",
        undefined,
        signal,
      );
    },

    async requestCollegiumAttention(signal?: AbortSignal) {
      const result = await request<{ items: CollegiumAttentionItem[] }>(
        `${initiativesPath}/attention`,
        "GET",
        undefined,
        signal,
      );
      return result.items;
    },

    async requestCollegiumDashboard(signal?: AbortSignal) {
      const result = await request<{ dashboard: CollegiumDashboard }>(
        `${initiativesPath}/dashboard`,
        "GET",
        undefined,
        signal,
      );
      return result.dashboard;
    },

    collegiumDashboardPdfPath: `${initiativesPath}/dashboard.pdf`,

    collegiumBoardReportPath(kind: "pdf" | "xlsx", quarter: string) {
      return `${initiativesPath}/board-report.${kind}?quarter=${encodeURIComponent(quarter)}`;
    },

    collegiumBoardMaterialsPath(id: string) {
      return `${initiativePath(id)}/board-materials.pdf`;
    },

    collegiumRegistryExportPath(kind: "xlsx" | "pdf", filters: CollegiumInitiativeFilters) {
      return `${initiativesPath}/export.${kind}${buildCollegiumFilterQuery(filters)}`;
    },

    collegiumInitiativeCardPdfPath(id: string) {
      return `${initiativePath(id)}/card.pdf`;
    },

    collegiumProtocolPdfPath(meetingId: string) {
      return `${meetingsPath}/${encodeURIComponent(meetingId)}/protocol.pdf`;
    },

    requestCollegiumInitiative(id: string, signal?: AbortSignal) {
      return request<CollegiumInitiativeDetailResponse>(initiativePath(id), "GET", undefined, signal);
    },

    async saveCollegiumInitiative(id: string | undefined, body: CollegiumInitiativeSaveRequest) {
      const result = await request<{ initiative: CollegiumInitiative }>(
        id === undefined ? initiativesPath : initiativePath(id),
        id === undefined ? "POST" : "PATCH",
        body,
      );
      return result.initiative;
    },

    async saveCollegiumPassport(id: string, body: CollegiumPassportSaveRequest) {
      const result = await request<{ initiative: CollegiumInitiative }>(
        `${initiativePath(id)}/passport`,
        "PUT",
        body,
      );
      return result.initiative;
    },

    assignCollegiumRoles(id: string, body: CollegiumRoleAssignmentRequest) {
      return postInitiativeChange(id, "roles", body);
    },

    recordCollegiumConclusion(id: string, body: { revision: number; role: CollegiumVerifierRole; text: string }) {
      return postInitiativeChange(id, "verification", body);
    },

    recordCollegiumEffectFact(id: string, effectId: string, body: CollegiumEffectFactInput & { revision: number }) {
      return postInitiativeChange(id, `effects/${encodeURIComponent(effectId)}/fact`, body);
    },

    recordCollegiumEffectVerdict(
      id: string,
      effectId: string,
      body: { revision: number; factVersion: number; verdict: "confirmed" | "not_confirmed"; comment: string },
    ) {
      return postInitiativeChange(id, `effects/${encodeURIComponent(effectId)}/verdict`, body);
    },

    saveCollegiumEffectGroup(body: CollegiumEffectGroupSaveRequest) {
      return request<{ groupId: string }>(effectGroupsPath, "PUT", body);
    },

    recordCollegiumEffectGroupFact(groupId: string, body: CollegiumEffectFactInput & { revision: number }) {
      return request<{ groupId: string }>(`${effectGroupsPath}/${encodeURIComponent(groupId)}/fact`, "POST", body);
    },

    async actOnCollegiumInitiative(id: string, body: CollegiumInitiativeActionRequest) {
      const result = await request<{ initiative: CollegiumInitiative }>(
        `${initiativePath(id)}/actions`,
        "POST",
        body,
      );
      return result.initiative;
    },

    async commentCollegiumInitiative(id: string, body: { kind: CollegiumCommentKind; text: string }) {
      const result = await request<{ comment: CollegiumInitiativeComment }>(
        `${initiativePath(id)}/comments`,
        "POST",
        body,
      );
      return result.comment;
    },

    async resolveCollegiumInitiativeComment(id: string, commentId: string) {
      const result = await request<{ comment: CollegiumInitiativeComment }>(
        `${initiativePath(id)}/comments/${encodeURIComponent(commentId)}/resolve`,
        "POST",
        {},
      );
      return result.comment;
    },

    collegiumInitiativeAttachmentsApi(id: string) {
      return createCollegiumAttachmentsApi(initiativePath(id));
    },

    collegiumMeetingAttachmentsApi(id: string) {
      return createCollegiumAttachmentsApi(`${meetingsPath}/${encodeURIComponent(id)}`);
    },

    requestCollegiumMeetings(signal?: AbortSignal) {
      return request<CollegiumMeetingListResponse>(meetingsPath, "GET", undefined, signal);
    },

    requestCollegiumMeeting(id: string, signal?: AbortSignal) {
      return request<CollegiumMeetingDetailResponse>(
        `${meetingsPath}/${encodeURIComponent(id)}`,
        "GET",
        undefined,
        signal,
      );
    },

    /** Изменение заседания: путь действия относительно заседания и тело с ревизией. */
    async sendCollegiumMeetingRequest(
      id: string | undefined,
      action: string,
      method: "POST" | "PATCH",
      body: unknown,
    ) {
      const base = id === undefined ? meetingsPath : `${meetingsPath}/${encodeURIComponent(id)}`;
      const result = await request<{ meeting: CollegiumMeeting }>(
        action === "" ? base : `${base}/${action}`,
        method,
        body,
      );
      return result.meeting;
    },

    async recordCollegiumInitiativeResult(
      id: string,
      body: CollegiumInitiativeResultInput & { revision: number },
    ) {
      const result = await request<{ initiative: CollegiumInitiative }>(
        `${initiativePath(id)}/result`,
        "POST",
        body,
      );
      return result.initiative;
    },

    /**
     * Поручение создаётся в реестре контура; сервер связывает его с инициативой.
     * `acceptedRevision` — решение председателя принять идею без заседания
     * (задача 154): ревизия карточки, которую он видел.
     */
    async createAssignmentFromInitiative(
      assignment: DirectorAssignmentInput,
      comment: string,
      acceptedRevision?: number,
    ) {
      const result = await request<{ assignment: DirectorAssignment }>(
        readInitiativeAssignmentRegistry(contourId).apiPath,
        "POST",
        {
          assignment,
          comment,
          ...(acceptedRevision === undefined ? {} : { initiativeAcceptance: { revision: acceptedRevision } }),
        },
      );
      return result.assignment;
    },

    requestCollegiumSettings(signal?: AbortSignal) {
      return request<CollegiumSettingsResponse>(settingsPath, "GET", undefined, signal);
    },

    async saveCollegiumSettings(revision: number, settings: CollegiumSettingsInput) {
      const result = await request<{ settings: CollegiumSettings }>(settingsPath, "PUT", { revision, settings });
      return result.settings;
    },

    async createCollegiumReference(input: CollegiumReferenceCreateInput) {
      const result = await request<{ reference: CollegiumReference }>(
        `${settingsPath}/reference`,
        "POST",
        input,
      );
      return result.reference;
    },

    async updateCollegiumReference(
      kind: CollegiumReferenceKind,
      code: string,
      input: CollegiumReferenceUpdateInput,
    ) {
      const result = await request<{ reference: CollegiumReference }>(
        `${settingsPath}/reference/${encodeURIComponent(kind)}/${encodeURIComponent(code)}`,
        "PATCH",
        input,
      );
      return result.reference;
    },
  };
}

export type InitiativesApi = ReturnType<typeof createInitiativesApi>;

const initiativesApis = new Map<InitiativeContourId, InitiativesApi>();

/** Один клиент на контур за сеанс страницы: идентичность стабильна для эффектов. */
export function getInitiativesApi(contourId: InitiativeContourId): InitiativesApi {
  let api = initiativesApis.get(contourId);
  if (api === undefined) {
    api = createInitiativesApi(contourId);
    initiativesApis.set(contourId, api);
  }
  return api;
}

function readRequestError(payload: unknown, status: number, fallback: string) {
  return new CollegiumInitiativesRequestError(
    isRecord(payload) && isRecord(payload.error) && typeof payload.error.message === "string"
      ? payload.error.message
      : fallback,
    status,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
