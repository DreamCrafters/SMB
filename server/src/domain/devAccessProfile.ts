import type {
  AccountCapability,
  AccountNavigationItem,
  AccountPosition,
  AccountType,
} from "./auth.js";
import { getNextMoscowDispatcherLogoutAt } from "./auth.js";
import { resolveCapabilitiesForPosition } from "./accountAccessConfiguration.js";

export type DevAccessOption = {
  position: AccountPosition;
  positionDisplayName: string;
  accountType: AccountType;
  navigationItems: AccountNavigationItem[];
  capabilities: AccountCapability[];
};

export type DevAccessSession = {
  option: DevAccessOption;
  createdAt: string;
};

const navigationItemsByAccountType = {
  admin: [
    "admin.account_preview",
    "admin.accounts",
    "admin.navigation",
    "admin.database",
    "admin.user_actions",
  ],
  business_owner: ["business.overview", "business.dispatcher", "business.work"],
  worker: [],
  dispatcher: ["business.dispatcher_form"],
} as const;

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
  ],
  business_owner: [
    "business.view_all_statistics",
    "business.view_notifications",
    "business.view_dispatcher_feed",
    "business.submit_forms",
    "business.view_own_submissions",
  ],
  worker: [],
  dispatcher: [
    "business.submit_dispatcher_forms",
    "business.view_dispatcher_feed",
    "business.review_refractory_reports",
  ],
};

const defaultPositionDefinitions: Array<{
  position: AccountPosition;
  positionDisplayName: string;
  accountType: AccountType;
}> = [
  { position: "administrator", positionDisplayName: "Администратор", accountType: "admin" },
  { position: "business_owner", positionDisplayName: "Владелец бизнеса", accountType: "business_owner" },
  { position: "board_chair", positionDisplayName: "Председатель совета директоров", accountType: "business_owner" },
  { position: "board_deputy_chair", positionDisplayName: "Заместитель председателя совета директоров", accountType: "business_owner" },
  { position: "board_assignment_reviewer", positionDisplayName: "Член совета директоров с правом приёмки поручений", accountType: "business_owner" },
  { position: "board_member", positionDisplayName: "Член совета директоров", accountType: "business_owner" },
  { position: "general_director", positionDisplayName: "Генеральный директор", accountType: "business_owner" },
  { position: "economist", positionDisplayName: "Экономист", accountType: "business_owner" },
  { position: "laboratory_assistant", positionDisplayName: "Лаборант", accountType: "business_owner" },
  { position: "worker", positionDisplayName: "Работник", accountType: "worker" },
  { position: "dispatcher", positionDisplayName: "Диспетчер", accountType: "dispatcher" },
];

/**
 * The general director executes board assignments from «Поручения»; the board
 * creates in its tab and views the register in «Поручения» (задача 131).
 */
function buildBoardDevAccessOption(definition: (typeof defaultPositionDefinitions)[number]): DevAccessOption {
  const isExecutor = definition.position === "general_director";
  const navigationItems: AccountNavigationItem[] = [
    ...navigationItemsByAccountType.business_owner,
    "business.laboratory_review",
    "business.assignments",
    ...(isExecutor ? [] : ["business.board_assignments" as const]),
  ];
  return {
    ...definition,
    navigationItems,
    capabilities: resolveCapabilitiesForPosition(definition.position, navigationItems, isExecutor ? ["board"] : "none", { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none" }),
  };
}

export function buildDefaultDevAccessOptions(): DevAccessOption[] {
  return defaultPositionDefinitions.map((definition) =>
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
        ? buildBoardDevAccessOption(definition)
      : {
          ...definition,
          navigationItems: [...navigationItemsByAccountType[definition.accountType]],
          capabilities: [...accountCapabilitiesByType[definition.accountType]],
        },
  );
}

export function buildDevProfile(option: DevAccessOption, issuedAt: string) {
  const { accountType } = option;
  // Each chosen position is its own test person: rules such as "another
  // employee confirms your request" must hold in test as they do in production.
  const userId = `dev-user-${option.position}`;
  const displayName = `Dev: ${option.positionDisplayName}`;
  const accountId = `dev-access-${option.position}`;
  const receivedAt = new Date().toISOString();
  const capabilities = option.capabilities;

  if (accountType === "admin") {
    return {
      userId,
      displayName,
      accountType,
      activeAccess: {
        accountId,
        accountType,
        position: option.position,
        positionDisplayName: option.positionDisplayName,
        displayName: "Dev admin access",
        scope: {
          kind: "platform",
        },
        capabilities,
        navigationItems: [...option.navigationItems],
        issuedAt,
      },
      receivedAt,
    };
  }

  if (accountType === "business_owner") {
    return {
      userId,
      displayName,
      accountType,
      activeAccess: {
        accountId,
        accountType,
        position: option.position,
        positionDisplayName: option.positionDisplayName,
        displayName: "Dev business owner access",
        scope: {
          kind: "organization",
        },
        capabilities,
        navigationItems: [...option.navigationItems],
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
      userId,
      displayName,
      accountType,
      activeAccess: {
        accountId,
        accountType,
        position: option.position,
        positionDisplayName: option.positionDisplayName,
        displayName: "Dev dispatcher access",
        scope: {
          kind: "organization",
        },
        capabilities,
        navigationItems: [...option.navigationItems],
        issuedAt,
        expiresAt,
      },
      receivedAt,
    };
  }

  return {
    userId,
    displayName,
    accountType,
    activeAccess: {
      accountId,
      accountType,
      position: option.position,
      positionDisplayName: option.positionDisplayName,
      displayName: "Dev worker access",
      scope: {
        kind: "organization",
      },
      capabilities,
      navigationItems: [...option.navigationItems],
      issuedAt,
    },
    receivedAt,
  };
}

export function isDevAccessSessionExpired(
  session: DevAccessSession,
  now = new Date(),
) {
  return (
    session.option.accountType === "dispatcher" &&
    getNextMoscowDispatcherLogoutAt(new Date(session.createdAt)).getTime() <=
      now.getTime()
  );
}

export function createDevSessionId(accountType: AccountType) {
  return [
    accountType,
    Date.now().toString(36),
    Math.random().toString(36).slice(2),
  ].join(".");
}

export function isAccountType(value: unknown): value is AccountType {
  return (
    value === "admin" ||
    value === "business_owner" ||
    value === "worker" ||
    value === "dispatcher"
  );
}
