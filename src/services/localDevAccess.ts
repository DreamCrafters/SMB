import {
  accountCapabilities,
  accountNavigationItems,
  type AccountCapability,
  type AccountNavigationItem,
  type AccountType,
  type DevAccessOption,
} from "../contracts/accounts.js";
import type { ServerUserProfile } from "../contracts/organization.js";
import { navigationItemsByAccountType } from "../content.js";
import { getNextMoscowDispatcherLogoutAt } from "./dispatcherSessionExpiry.js";
import { resolveLocalBoardAssignmentCapabilities } from "./boardAssignmentAccess.js";

const LOCAL_DEV_ACCESS_SESSION_STORAGE_KEY =
  "smb.localDevAccessSession.v1";

type LocalDevAccessSession = {
  sessionId: string;
  option: DevAccessOption;
  createdAt: string;
};

const accountCapabilitiesByType: Record<AccountType, AccountCapability[]> = {
  admin: [
    "platform.manage_users",
    "platform.manage_access",
    "platform.manage_navigation_order",
    "platform.manage_table_layouts",
    "platform.manage_incident_locations",
    "platform.manage_dispatcher_equipment",
    "platform.manage_warehouse_1c_brand_matches",
    "platform.manage_analytics_database",
    "platform.manage_integrations",
    "platform.view_audit",
    "platform.view_logs",
    "platform.use_debug_tools",
    "business.view_all_statistics",
    "business.view_notifications",
    "business.submit_forms",
    "business.submit_dispatcher_forms",
    "business.view_dispatcher_feed",
    "business.view_own_submissions",
    "business.manage_production_plan",
    "business.submit_refractory_reports",
    "business.review_refractory_reports",
    "business.manage_laboratory_results",
    "business.view_board_assignments",
    "business.view_production",
    "business.view_warehouse_1c",
    "business.view_railway_wagons",
    "business.manage_railway_wagon_orders",
    "business.view_product_warehouse",
    "business.manage_product_brands",
  ],
  business_owner: [
    "business.view_all_statistics",
    "business.view_notifications",
    "business.view_dispatcher_feed",
    "business.submit_forms",
    "business.view_own_submissions",
    "business.view_production",
    "business.view_warehouse_1c",
    "business.view_railway_wagons",
    "business.manage_railway_wagon_orders",
    "business.view_product_warehouse",
    "business.manage_product_brands",
  ],
  worker: [],
  dispatcher: [
    "business.submit_dispatcher_forms",
    "business.review_refractory_reports",
  ],
};

const defaultPositionDefinitions: Array<{
  position: string;
  positionDisplayName: string;
  accountType: AccountType;
}> = [
  { position: "administrator", positionDisplayName: "Администратор", accountType: "admin" },
  { position: "business_owner", positionDisplayName: "Владелец бизнеса", accountType: "business_owner" },
  { position: "board_chair", positionDisplayName: "Председатель совета директоров", accountType: "business_owner" },
  { position: "board_deputy_chair", positionDisplayName: "Заместитель председателя Совета директоров", accountType: "business_owner" },
  { position: "board_assignment_reviewer", positionDisplayName: "Член Совета директоров с правом приёмки поручений", accountType: "business_owner" },
  { position: "board_member", positionDisplayName: "Член совета директоров", accountType: "business_owner" },
  { position: "general_director", positionDisplayName: "Генеральный директор", accountType: "business_owner" },
  { position: "economist", positionDisplayName: "Экономист", accountType: "business_owner" },
  { position: "laboratory_assistant", positionDisplayName: "Лаборант", accountType: "business_owner" },
  { position: "worker", positionDisplayName: "Работник", accountType: "worker" },
  { position: "dispatcher", positionDisplayName: "Диспетчер", accountType: "dispatcher" },
];

export const localDevAccessOptions: DevAccessOption[] =
  defaultPositionDefinitions.map((definition) =>
    definition.position === "economist"
      ? {
          ...definition,
          navigationItems: ["business.production_plan"],
          capabilities: ["business.manage_production_plan"],
        }
      : definition.position === "laboratory_assistant"
        ? {
            ...definition,
            navigationItems: ["business.laboratory_results"],
            capabilities: ["business.manage_laboratory_results"],
          }
      : (
          definition.position === "board_chair" ||
          definition.position === "board_deputy_chair" ||
          definition.position === "board_assignment_reviewer" ||
          definition.position === "board_member" ||
          definition.position === "general_director"
        )
        ? {
            ...definition,
            navigationItems: navigationItemsByAccountType.business_owner
              .map(({ id }) => id)
              .filter(
              (id) =>
                id !== "business.user_actions" &&
                id !== "business.production_plan" &&
                id !== "business.laboratory_results" &&
                id !== "business.collegium_assignments" &&
                // The general director executes board assignments from «Поручения»;
                // the board creates in its tab and views the register in «Поручения».
                (definition.position !== "general_director" || id !== "business.board_assignments"),
            ),
            capabilities: [
              ...resolveLocalBoardAssignmentCapabilities(
                definition.position,
                accountCapabilitiesByType.business_owner,
              ),
              "business.view_laboratory_results",
            ],
          }
      : {
          ...definition,
          navigationItems: navigationItemsByAccountType[definition.accountType]
            .filter(
              ({ id }) =>
                id !== "business.user_actions" &&
                id !== "business.production_plan" &&
                id !== "business.laboratory_results" &&
                id !== "business.laboratory_review" &&
                id !== "business.board_assignments" &&
                id !== "business.assignments" &&
                id !== "business.collegium_assignments",
            )
            .map(({ id }) => id),
          capabilities: [...accountCapabilitiesByType[definition.accountType]],
        },
  );

export function createLocalDevAccessSession(
  selection: AccountType | DevAccessOption,
): string | undefined {
  const storage = readSessionStorage();
  const option = typeof selection === "string"
    ? localDevAccessOptions.find((item) => item.accountType === selection)
    : selection;

  if (storage === undefined || option === undefined) {
    return undefined;
  }

  const session: LocalDevAccessSession = {
    sessionId: createSessionId(option.accountType),
    option,
    createdAt: new Date().toISOString(),
  };

  try {
    storage.setItem(
      LOCAL_DEV_ACCESS_SESSION_STORAGE_KEY,
      JSON.stringify(session),
    );

    return session.sessionId;
  } catch {
    return undefined;
  }
}

export function clearLocalDevAccessSession() {
  const storage = readSessionStorage();

  try {
    storage?.removeItem(LOCAL_DEV_ACCESS_SESSION_STORAGE_KEY);
  } catch {
    // Ignore unavailable storage; this fallback is only for local UI tests.
  }
}

export function readLocalDevAccessProfile(): ServerUserProfile | null {
  const session = readLocalDevAccessSession();

  if (session === null) {
    return null;
  }

  return buildLocalDevProfile(session.option, session.createdAt);
}

function readLocalDevAccessSession(): LocalDevAccessSession | null {
  const storage = readSessionStorage();

  try {
    const rawValue = storage?.getItem(LOCAL_DEV_ACCESS_SESSION_STORAGE_KEY);

    if (rawValue === undefined || rawValue === null) {
      return null;
    }

    const value: unknown = JSON.parse(rawValue);

    if (
      isRecord(value) &&
      typeof value.sessionId === "string" &&
      typeof value.createdAt === "string"
    ) {
      const option = readStoredDevAccessOption(value);

      if (option === undefined) {
        return null;
      }

      if (
        option.accountType === "dispatcher" &&
        getNextMoscowDispatcherLogoutAt(new Date(value.createdAt)).getTime() <=
          Date.now()
      ) {
        clearLocalDevAccessSession();
        return null;
      }

      return {
        sessionId: value.sessionId,
        option,
        createdAt: value.createdAt,
      };
    }

    return null;
  } catch {
    return null;
  }
}

function buildLocalDevProfile(
  option: DevAccessOption,
  issuedAt: string,
): ServerUserProfile {
  const { accountType } = option;
  const receivedAt = new Date().toISOString();
  const capabilities = option.capabilities;
  if (accountType === "admin") {
    return {
      userId: "local-dev-user-admin",
      displayName: "Local test administrator",
      accountType,
      activeAccess: {
        accountId: "local-dev-access-admin",
        accountType,
        position: option.position,
        positionDisplayName: option.positionDisplayName,
        displayName: "Local test admin access",
        scope: {
          kind: "platform",
        },
        capabilities,
        navigationItems: option.navigationItems,
        issuedAt,
      },
      receivedAt,
    };
  }

  if (accountType === "business_owner") {
    return {
      userId: "local-dev-user-owner",
      displayName: "Local test business owner",
      accountType,
      activeAccess: {
        accountId: "local-dev-access-owner",
        accountType,
        position: option.position,
        positionDisplayName: option.positionDisplayName,
        displayName: "Local test business owner access",
        scope: {
          kind: "organization",
        },
        capabilities,
        navigationItems: option.navigationItems,
        issuedAt,
      },
      receivedAt,
    };
  }

  if (accountType === "dispatcher") {
    const expiresAt = getNextMoscowDispatcherLogoutAt(
      new Date(issuedAt),
    ).toISOString();

    return {
      userId: "local-dev-user-dispatcher",
      displayName: "Local test dispatcher",
      accountType,
      activeAccess: {
        accountId: "local-dev-access-dispatcher",
        accountType,
        position: option.position,
        positionDisplayName: option.positionDisplayName,
        displayName: "Local test dispatcher access",
        scope: {
          kind: "organization",
        },
        capabilities,
        navigationItems: option.navigationItems,
        issuedAt,
        expiresAt,
      },
      receivedAt,
    };
  }

  return {
    userId: "local-dev-user-worker",
    displayName: "Local test worker",
    accountType,
    activeAccess: {
      accountId: "local-dev-access-worker",
      accountType,
      position: option.position,
      positionDisplayName: option.positionDisplayName,
      displayName: "Local test worker access",
      scope: {
        kind: "organization",
      },
      capabilities,
      navigationItems: option.navigationItems,
      issuedAt,
    },
    receivedAt,
  };
}

function createSessionId(accountType: AccountType) {
  const entropy = Math.random().toString(36).slice(2, 10);
  const timestamp = Date.now().toString(36);

  return `local-${accountType}-${timestamp}-${entropy}`;
}

function readSessionStorage() {
  return typeof window === "undefined" ? undefined : window.sessionStorage;
}

function readStoredDevAccessOption(
  value: Record<string, unknown>,
): DevAccessOption | undefined {
  if (isDevAccessOption(value.option)) {
    return value.option;
  }

  if (isAccountType(value.accountType)) {
    return localDevAccessOptions.find(
      (option) => option.accountType === value.accountType,
    );
  }

  return undefined;
}

function isDevAccessOption(value: unknown): value is DevAccessOption {
  return (
    isRecord(value) &&
    typeof value.position === "string" &&
    typeof value.positionDisplayName === "string" &&
    isAccountType(value.accountType) &&
    Array.isArray(value.navigationItems) &&
    value.navigationItems.every(isAccountNavigationItem) &&
    Array.isArray(value.capabilities) &&
    value.capabilities.every(isAccountCapability)
  );
}

function isAccountNavigationItem(value: unknown): value is AccountNavigationItem {
  return accountNavigationItems.some((item) => item === value);
}

function isAccountCapability(value: unknown): value is AccountCapability {
  return accountCapabilities.some((capability) => capability === value);
}

function isAccountType(value: unknown): value is AccountType {
  return (
    value === "admin" ||
    value === "business_owner" ||
    value === "worker" ||
    value === "dispatcher"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
