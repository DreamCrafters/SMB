import type { AssignmentInboxAccess, DirectorAssignmentAccess } from "../../server/src/contracts/directorAssignments.js";
import type {
  AccountCapability,
  BoardAssignmentAccess,
  AccountNavigationItem,
  AccountPosition,
  AccountScope,
  AccountType,
} from "./accounts";
import type { RailwayWagonAccess } from "./railwayWagons";
import type { ProductWarehouseAccess } from "./productWarehouse";
import type { CollegiumInitiativeAccess } from "./collegiumInitiatives";

export type AdminAccountSummary = {
  accessId: string;
  userId: string;
  login: string;
  userDisplayName: string;
  email?: string;
  maxUserId?: string;
  userStatus: string;
  isRootAdmin?: boolean;
  isProtected: boolean;
  isProtectedByAdminRights: boolean;
  accessDisplayName: string;
  accountType: AccountType;
  position: AccountPosition;
  positions?: AccountPosition[];
  positionDisplayName: string;
  scope: AccountScope;
  capabilities: AccountCapability[];
  navigationItems: AccountNavigationItem[];
  createdAt: string;
};

export type AdminAccountsListResponse = {
  accounts: AdminAccountSummary[];
  canManageProtectedAccounts: boolean;
};

export type CreateAdminAccountRequest = {
  login: string;
  password: string;
  displayName: string;
  email?: string;
  maxUserId?: string;
  positions?: AccountPosition[];
  /** Legacy single-position payload accepted by older callers. */
  position?: AccountPosition;
};

export type UpdateAdminAccountContactsRequest = {
  userId: string;
  email: string;
  maxUserId: string;
};

export type UpdateAdminAccountContactsResponse = {
  account: AdminAccountSummary;
};

export type AdminPositionSummary = {
  id: AccountPosition;
  displayName: string;
  accountType: AccountType;
  navigationItems: AccountNavigationItem[];
  capabilities: AccountCapability[];
  boardAssignmentAccess: BoardAssignmentAccess;
  railwayWagonAccess: RailwayWagonAccess;
  /** Задача 161: роли «Оперативного склада»; нет поля — вкладки нет. */
  productWarehouseAccess?: ProductWarehouseAccess;
  assignmentInboxAccess: AssignmentInboxAccess;
  collegiumInitiativeAccess: CollegiumInitiativeAccess;
  /** Задача 153: уровень вкладки второго контура инициатив (Управленцы). */
  managerInitiativeAccess: CollegiumInitiativeAccess;
  showOverviewVisitors: boolean;
  isProtected: boolean;
  hasAdminRights: boolean;
  /** Админские разделы, выданные главным администратором; нет поля — нет разделов. */
  adminNavigationItems?: AccountNavigationItem[];
  usageCount: number;
  createdAt: string;
};

export type AdminPositionsListResponse = {
  positions: AdminPositionSummary[];
  canAssignAdminNavigation: boolean;
  canManageProtectedPositions: boolean;
};
export type SaveAdminPositionOrderRequest = { positionIds: AccountPosition[] };
export type SaveAdminPositionRequest = {
  assignmentInboxAccess?: AssignmentInboxAccess;
  displayName: string;
  navigationItems: AccountNavigationItem[];
  /** Без вкладки реестра ГД — `none`; с ней сервер не угадывает уровень: прежде вкладка означала управление. */
  directorAssignmentAccess: DirectorAssignmentAccess;
  boardAssignmentAccess: BoardAssignmentAccess;
  railwayWagonAccess: RailwayWagonAccess;
  productWarehouseAccess: ProductWarehouseAccess;
  collegiumInitiativeAccess: CollegiumInitiativeAccess;
  managerInitiativeAccess: CollegiumInitiativeAccess;
  showOverviewVisitors: boolean;
};
export type SaveAdminPositionResponse = { position: AdminPositionSummary };

export type SetAdminPositionNavigationAccessRequest = {
  navigationItem: AccountNavigationItem;
  positionIds: AccountPosition[];
  enabled: boolean;
  /** Уровень внутри вкладки; без него у должности сохраняется текущий. */
  accessLevel?: BoardAssignmentAccess | DirectorAssignmentAccess | RailwayWagonAccess | ProductWarehouseAccess | AssignmentInboxAccess | CollegiumInitiativeAccess;
};

/** Набор админских разделов должности; меняет только главный администратор. */
export type SetAdminPositionAdminNavigationRequest = {
  id: AccountPosition;
  adminNavigationItems: AccountNavigationItem[];
};

export type SetAdminPositionAdminNavigationResponse =
  SetAdminPositionAdminNavigationRequest;

export type SetAdminAccountNavigationRequest = {
  accessId: string;
  navigationItems: AccountNavigationItem[];
};

export type SetAdminAccountNavigationResponse = {
  account: AdminAccountSummary;
};

export type CreateAdminAccountResponse = {
  account: AdminAccountSummary;
};

export type ResetAdminAccountPasswordRequest = {
  login: string;
  password: string;
};

export type SetAdminAccountLoginEnabledRequest = {
  userId: string;
  isEnabled: boolean;
};

export type SetAdminAccountLoginEnabledResponse = {
  userId: string;
  userStatus: "active" | "suspended";
};

export type SetAdminAccountProtectedRequest = {
  userId: string;
  isProtected: boolean;
};

export type SetAdminAccountProtectedResponse = SetAdminAccountProtectedRequest;

export type SetAdminAccountPositionRequest = {
  accessId: string;
} & (
  | { position: AccountPosition; positions?: never }
  | { position?: never; positions: AccountPosition[] }
);

export type SetAdminAccountPositionResponse = {
  account: AdminAccountSummary;
};
