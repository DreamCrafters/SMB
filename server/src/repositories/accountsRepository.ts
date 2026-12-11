import { assignmentInboxNavigationItem, assignmentRegistries, readAssignmentInboxAccess, readDirectorAssignmentAccess, type AssignmentInboxAccess, type DirectorAssignmentAccess } from "../contracts/directorAssignments.js";
import { randomUUID } from "node:crypto";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import type { DatabasePool } from "../db/pool.js";
import { resolveAccountProvisioningScope } from "../domain/accountProvisioning.js";
import {
  RootAdminMutationRequiredError,
  assertProtectedAccountMutationAllowed,
} from "../domain/adminAccountProtection.js";
import {
  AdministratorPositionProtectionError,
  assertProtectedPositionMutationAllowed,
} from "../domain/adminPositionProtection.js";
import {
  defaultPositionByAccountType,
  navigationItemsByAccountType,
  nonAdminNavigationItems,
  readBoardAssignmentAccess,
  readOverviewVisitorsAccess,
  combinePositionAccessDefinitions,
  readProductWarehouseAccess,
  readRailwayWagonAccess,
  resolveCapabilitiesForPosition,
  resolveNavigationForPosition,
  delegableAdminNavigationItems,
  readAdminNavigationItems,
  type BoardAssignmentAccess,
  type NavigationAccessLevel,
} from "../domain/accountAccessConfiguration.js";
import type { RailwayWagonAccess } from "../contracts/railwayWagons.js";
import {
  productWarehouseNavigationItem,
  type ProductWarehouseAccess,
} from "../contracts/productWarehouse.js";
import {
  readInitiativeContourByNavigationItem,
  readInitiativePositionAccess,
  type CollegiumInitiativeAccess,
  type InitiativePositionAccess,
} from "../contracts/collegiumInitiatives.js";
import {
  hashPassword,
  isAccountNavigationItem,
  isAccountPosition,
  type AccountCapability,
  type AccountNavigationItem,
  type AccountPosition,
  type AccountScope,
  type AccountType,
} from "../domain/auth.js";

export type AdminAccountSummary = {
  accessId: string;
  userId: string;
  login: string;
  userDisplayName: string;
  email?: string;
  maxUserId?: string;
  userStatus: AdminUserStatus;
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

/** Уровни вкладок контуров инициатив (`collegiumInitiativeAccess`, `managerInitiativeAccess`) обязательны. */
export type AdminPositionSummary = InitiativePositionAccess & {
  id: string;
  displayName: string;
  accountType: AccountType;
  navigationItems: AccountNavigationItem[];
  capabilities: AccountCapability[];
  boardAssignmentAccess: BoardAssignmentAccess;
  railwayWagonAccess: RailwayWagonAccess;
  /** Задача 161: роли «Оперативного склада»; хранилище заполняет всегда. */
  productWarehouseAccess?: ProductWarehouseAccess;
  assignmentInboxAccess: AssignmentInboxAccess;
  showOverviewVisitors: boolean;
  isProtected: boolean;
  hasAdminRights?: boolean;
  /** Админские разделы, выданные главным администратором (нет поля или пусто — нет). */
  adminNavigationItems?: AccountNavigationItem[];
  usageCount: number;
  createdAt: string;
};

export type CreatePositionInput = {
  displayName: string;
  navigationItems: AccountNavigationItem[];
  capabilities: AccountCapability[];
};

export type UpdatePositionInput = {
  id: string;
  displayName: string;
  navigationItems: AccountNavigationItem[];
  capabilities: AccountCapability[];
};

export type SetPositionAdminNavigationInput = {
  id: string;
  adminNavigationItems: AccountNavigationItem[];
};

export type SetPositionNavigationAccessInput = {
  navigationItem: AccountNavigationItem;
  positionIds: string[];
  enabled: boolean;
  /** Уровень внутри вкладки; без него у должности сохраняется текущий. */
  accessLevel?: NavigationAccessLevel;
};

export type PositionNavigationAccessActor = {
  userId: string;
  /** Trusted server decision; never read from a request payload. */
  isDevRootAdmin: boolean;
  /**
   * Консоль сервера (`positions:set-tab`): действие выполняет не аккаунт, поэтому
   * сохранённый root-признак не перечитывается. Только из CLI, никогда из запроса.
   */
  isServerConsole?: boolean;
};

export type PositionNavigationAccessChange = {
  navigationItem: AccountNavigationItem;
  enabled: boolean;
  accessLevel?: NavigationAccessLevel;
  positions: Array<{ id: string; displayName: string }>;
};

export type PositionAdminNavigationChange = SetPositionAdminNavigationInput & {
  displayName: string;
  previousAdminNavigationItems: AccountNavigationItem[];
};

export type CreateAccountInput = {
  login: string;
  password: string;
  displayName: string;
  email?: string;
  maxUserId?: string;
  accountType: AccountType;
  position?: AccountPosition;
  positions?: AccountPosition[];
  capabilities: AccountCapability[];
  navigationItems?: AccountNavigationItem[];
  accessDisplayName?: string;
};

export type ResetPasswordInput = {
  login: string;
  password: string;
};

export type AdminUserStatus = "active" | "suspended" | "archived";

export type SetAccountLoginEnabledInput = {
  userId: string;
  isEnabled: boolean;
};

export type SetAccountProtectedInput = {
  userId: string;
  isProtected: boolean;
};

export type AccountProtection = SetAccountProtectedInput;

export type SetAccountNavigationInput = {
  accessId: string;
  navigationItems: AccountNavigationItem[];
  capabilities: AccountCapability[];
};

export type SetAccountPositionInput = {
  accessId: string;
  position: AccountPosition;
  positions?: AccountPosition[];
};

export type AccountPositionChange = {
  previous: AdminAccountSummary;
  updated: AdminAccountSummary;
};

export type AccountLoginStatus = {
  userId: string;
  userStatus: "active" | "suspended";
};

export type DeletePositionResult = "deleted" | "not_found" | "protected" | "in_use";

export type AccountsRepository = {
  listAccounts: () => Promise<AdminAccountSummary[]>;
  createAccount: (
    input: CreateAccountInput,
    allowProtected?: boolean,
    bootstrapRootAdmin?: boolean,
  ) => Promise<AdminAccountSummary>;
  recoverRootPassword: (input: ResetPasswordInput) => Promise<string | undefined>;
  resetPassword: (
    input: ResetPasswordInput,
    allowProtected?: boolean,
  ) => Promise<boolean>;
  setAccountLoginEnabled: (
    input: SetAccountLoginEnabledInput,
    allowProtected?: boolean,
  ) => Promise<AccountLoginStatus | undefined>;
  setAccountProtected: (
    input: SetAccountProtectedInput,
  ) => Promise<AccountProtection | undefined>;
  deleteAccount: (userId: string, allowProtected?: boolean) => Promise<boolean>;
  setAccountNavigation: (
    input: SetAccountNavigationInput,
  ) => Promise<AdminAccountSummary | undefined>;
  setAccountPosition: (
    input: SetAccountPositionInput,
    allowProtected?: boolean,
  ) => Promise<AccountPositionChange | undefined>;
  listPositions: () => Promise<AdminPositionSummary[]>;
  createPosition: (input: CreatePositionInput) => Promise<AdminPositionSummary>;
  updatePosition: (
    input: UpdatePositionInput,
    allowProtected?: boolean,
  ) => Promise<AdminPositionSummary | undefined>;
  deletePosition: (
    id: string,
    allowProtected?: boolean,
  ) => Promise<DeletePositionResult>;
  setPositionOrder: (
    positionIds: string[],
    allowProtected?: boolean,
  ) => Promise<boolean>;
  setPositionAdminNavigation: (
    input: SetPositionAdminNavigationInput,
    actor: PositionNavigationAccessActor,
  ) => Promise<PositionAdminNavigationChange | undefined>;
  setPositionNavigationAccess: (
    input: SetPositionNavigationAccessInput,
    actor: PositionNavigationAccessActor,
  ) => Promise<PositionNavigationAccessChange | undefined>;
};

export class AccountLoginAlreadyExistsError extends Error {
  constructor() {
    super("Учётная запись с таким логином уже существует.");
    this.name = "AccountLoginAlreadyExistsError";
  }
}

export class ArchivedAccountLoginStatusError extends Error {
  constructor() {
    super("Архивную учётную запись нельзя включить или отключить.");
    this.name = "ArchivedAccountLoginStatusError";
  }
}

export class SystemAdministratorPositionAssignmentError extends Error {
  constructor() {
    super("Системная должность администратора доступна только корневому администратору.");
    this.name = "SystemAdministratorPositionAssignmentError";
  }
}

type AccountsRepositoryOptions = {
  createId?: () => string;
};

type AccountRow = RowDataPacket & {
  access_id: string;
  user_id: string;
  login: string;
  user_display_name: string;
  email: string | null;
  max_user_id: string | null;
  user_status: string;
  is_root_admin: number | boolean;
  is_protected: number | boolean;
  is_protected_by_admin_rights: number | boolean;
  access_display_name: string;
  account_type: string;
  position_code: string;
  position_codes: unknown;
  position_display_name: string;
  scope_kind: string;
  capabilities: unknown;
  navigation_items: unknown;
  created_at: Date | string;
};

type PositionRow = RowDataPacket & {
  id: string;
  display_name: string;
  account_type: string;
  navigation_items: unknown;
  capabilities: unknown;
  is_protected: number | boolean;
  is_admin_protected: number | boolean;
  admin_navigation_items?: unknown;
  can_review_raw_material_warehouse: number | boolean;
  created_at: Date | string;
  usage_count: number | string;
};

type AccountPositionAssignmentRow = RowDataPacket & {
  is_root_admin: number | boolean;
  access_id: string;
  user_id: string;
  login: string;
};

type CombinedAccessRow = RowDataPacket & {
  id: string;
  user_id: string;
  position_code: string;
  position_codes: unknown;
};

type DeletePositionRow = RowDataPacket & {
  account_type: string;
  is_admin_protected: number | boolean;
  usage_count: number | string;
};

type PositionOrderRow = RowDataPacket & {
  id: string;
  is_admin_protected: number | boolean;
};

type AdminRightsAccessRow = RowDataPacket & {
  is_admin_protected: number | boolean;
};

type IdRow = RowDataPacket & {
  id: string;
};

type PositionProtectionRow = RowDataPacket & {
  id: string;
  display_name: string;
  account_type: string;
  navigation_items: unknown;
  capabilities: unknown;
  is_admin_protected: number | boolean;
  admin_navigation_items: unknown;
  can_review_raw_material_warehouse: number | boolean;
};

type UserStatusRow = RowDataPacket & {
  is_root_admin: number | boolean;
  status: string;
  is_admin_protected: number | boolean;
};

type RootAdminMutationActorRow = RowDataPacket & {
  is_root_admin: number | boolean;
  status: string;
};

type UserMutationRow = UserStatusRow & {
  id: string;
};

const adminRightsAccessProtectionExpression = `
  exists (
    select 1
    from account_accesses protected_accesses
    join account_positions protected_positions
      on json_contains(
        coalesce(
          protected_accesses.position_codes,
          json_array(protected_accesses.position_code)
        ),
        json_quote(protected_positions.id)
      )
    where protected_accesses.user_id = users.id
      and protected_accesses.is_active = 1
      and protected_positions.is_admin_protected = 1
  )
`;

/** Эффективная защита аккаунта (`users` — алиас `app_users`): root, явная или через должность с админ-разделами. */
export const effectiveAccountProtectionExpression = `
  greatest(users.is_root_admin, users.is_admin_protected, ${adminRightsAccessProtectionExpression})
`;

const accountRowSelect = `
  select
    accesses.id as access_id,
    users.id as user_id,
    users.login,
    users.is_root_admin,
    users.display_name as user_display_name,
    users.email,
    users.max_user_id,
    users.status as user_status,
    ${effectiveAccountProtectionExpression} as is_protected,
    ${adminRightsAccessProtectionExpression} as is_protected_by_admin_rights,
    accesses.display_name as access_display_name,
    accesses.account_type,
    accesses.position_code,
    positions.display_name as position_display_name,
    accesses.position_codes,
    accesses.scope_kind,
    accesses.capabilities,
    accesses.navigation_items,
    accesses.created_at
  from account_accesses as accesses
  join app_users as users on users.id = accesses.user_id
  join account_positions as positions on positions.id = accesses.position_code
`;

const effectiveAccountProtectionSelect = `
  ${effectiveAccountProtectionExpression} as is_admin_protected
`;

export function createAccountsRepository(
  pool: DatabasePool,
  { createId = randomUUID }: AccountsRepositoryOptions = {},
): AccountsRepository {
  async function listAccounts() {
    const [rows] = await pool.query<AccountRow[]>(`
      ${accountRowSelect}
      where accesses.is_active = 1
      order by positions.sort_order asc, users.display_name asc,
        accesses.created_at desc, accesses.id desc
    `);

    return rows.map(mapAccountRow);
  }

  async function listPositions() {
    const [rows] = await pool.query<PositionRow[]>(`
      select positions.id, positions.display_name, positions.account_type,
        positions.navigation_items, positions.capabilities, positions.is_protected,
        positions.is_admin_protected, positions.admin_navigation_items,
        positions.can_review_raw_material_warehouse,
        positions.created_at,
        (select count(*) from account_accesses accesses
          where json_contains(
            coalesce(accesses.position_codes, json_array(accesses.position_code)),
            json_quote(positions.id)
          )) as usage_count
      from account_positions positions
      order by positions.sort_order asc, positions.display_name asc, positions.id asc
    `);
    return rows.map(mapPositionRow);
  }

  async function createPosition(input: CreatePositionInput) {
    const id = `position-${createId()}`;
    const accountType = "business_owner" as const;
    await pool.query(
      `insert into account_positions (
        id, display_name, account_type, navigation_items, admin_navigation_items,
        capabilities, is_protected, sort_order
      )
      select ?, ?, ?, ?, json_array(), ?, 0, coalesce(max(sort_order), -1) + 1
      from account_positions`,
      [id, input.displayName, accountType,
        JSON.stringify(input.navigationItems), JSON.stringify(input.capabilities)],
    );
    return {
      id,
      ...input,
      accountType,
      boardAssignmentAccess: readBoardAssignmentAccess(
        input.capabilities,
        input.navigationItems,
      ),
      railwayWagonAccess: readRailwayWagonAccess(
        input.capabilities,
        input.navigationItems,
      ),
      productWarehouseAccess: readProductWarehouseAccess(
        input.capabilities,
        input.navigationItems,
      ),
      assignmentInboxAccess: readAssignmentInboxAccess(input.capabilities, input.navigationItems),
      ...readInitiativePositionAccess(input.capabilities, input.navigationItems),
      showOverviewVisitors: readOverviewVisitorsAccess(input.capabilities),
      isProtected: false,
      hasAdminRights: false,
      adminNavigationItems: [],
      usageCount: 0,
      createdAt: new Date().toISOString(),
    };
  }

  async function updatePosition(
    input: UpdatePositionInput,
    allowProtected = false,
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<PositionRow[]>(`
        select positions.id, positions.display_name, positions.account_type,
          positions.navigation_items, positions.capabilities, positions.is_protected,
          positions.is_admin_protected, positions.admin_navigation_items,
          positions.can_review_raw_material_warehouse,
          positions.created_at,
          (select count(*) from account_accesses accesses
            where json_contains(
              coalesce(accesses.position_codes, json_array(accesses.position_code)),
              json_quote(positions.id)
            )) as usage_count
        from account_positions positions where positions.id = ? limit 1 for update
      `, [input.id]);
      const current = rows[0];
      if (current === undefined) {
        await connection.rollback();
        return undefined;
      }
      assertProtectedPositionMutationAllowed({
        isProtected:
          current.is_admin_protected === true ||
          current.is_admin_protected === 1,
        allowProtected,
      });
      // Набор админских разделов меняет только главный админ отдельным действием.
      const adminNavigationItems = readAdminNavigationItems(current.admin_navigation_items);
      const boardAssignmentAccess = readBoardAssignmentAccess(
        input.capabilities,
        input.navigationItems,
      );
      const railwayWagonAccess = readRailwayWagonAccess(
        input.capabilities,
        input.navigationItems,
      );
      const productWarehouseAccess = readProductWarehouseAccess(
        input.capabilities,
        input.navigationItems,
      );
      const showOverviewVisitors = readOverviewVisitorsAccess(
        input.capabilities,
      );
      const navigationItems = resolveNavigationForPosition(
        input.navigationItems,
        adminNavigationItems,
      );
      const capabilities = resolveCapabilitiesForPosition(
        input.id,
        navigationItems,
        readAssignmentInboxAccess(input.capabilities, input.navigationItems),
        {
          ...readInitiativePositionAccess(input.capabilities, input.navigationItems),
          directorAssignmentAccess: readDirectorAssignmentAccess(
            input.capabilities,
            input.navigationItems,
          ),
          boardAssignmentAccess,
          adminNavigationItems,
          showOverviewVisitors,
          canReviewRawMaterialWarehouse:
            current.can_review_raw_material_warehouse === true ||
            current.can_review_raw_material_warehouse === 1,
          railwayWagonAccess,
          productWarehouseAccess,
        },
      );
      await connection.query(
        `update account_positions
         set display_name = ?, navigation_items = ?, capabilities = ?
         where id = ?`,
        [
          input.displayName,
          JSON.stringify(navigationItems),
          JSON.stringify(capabilities),
          input.id,
        ],
      );
      await connection.query(
        `update account_accesses accesses
         set accesses.navigation_items = ?, accesses.capabilities = ?
         where accesses.position_code = ?
           and json_length(coalesce(accesses.position_codes, json_array(accesses.position_code))) = 1`,
        [JSON.stringify(navigationItems), JSON.stringify(capabilities), input.id],
      );
      await refreshCombinedAccessesForPosition(connection, input.id);
      await connection.query(
        `delete sessions from auth_sessions sessions
         join account_accesses accesses on accesses.user_id = sessions.user_id
         where json_contains(
           coalesce(accesses.position_codes, json_array(accesses.position_code)),
           json_quote(?)
         )`,
        [input.id],
      );
      await connection.commit();
      return {
        ...mapPositionRow(current),
        displayName: input.displayName,
        navigationItems,
        capabilities,
        boardAssignmentAccess: readBoardAssignmentAccess(
          capabilities,
          navigationItems,
        ),
        railwayWagonAccess: readRailwayWagonAccess(capabilities, navigationItems),
        productWarehouseAccess: readProductWarehouseAccess(capabilities, navigationItems),
        assignmentInboxAccess: readAssignmentInboxAccess(capabilities, navigationItems),
        ...readInitiativePositionAccess(capabilities, navigationItems),
        showOverviewVisitors: readOverviewVisitorsAccess(capabilities),
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function deletePosition(
    id: string,
    allowProtected = false,
  ): Promise<DeletePositionResult> {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<DeletePositionRow[]>(
        `select positions.account_type, positions.is_admin_protected, positions.admin_navigation_items,
          (select count(*) from account_accesses accesses
            where json_contains(
              coalesce(accesses.position_codes, json_array(accesses.position_code)),
              json_quote(positions.id)
            )) as usage_count
         from account_positions positions
         where positions.id = ?
         limit 1 for update`,
        [id],
      );
      const position = rows[0];
      if (position === undefined) {
        await connection.rollback();
        return "not_found";
      }
      assertProtectedPositionMutationAllowed({
        isProtected:
          position.is_admin_protected === true ||
          position.is_admin_protected === 1,
        allowProtected,
      });
      if (position.account_type === "admin") {
        await connection.rollback();
        return "protected";
      }
      if (Number(position.usage_count) > 0) {
        await connection.rollback();
        return "in_use";
      }

      await connection.query("delete from account_positions where id = ?", [id]);
      await connection.commit();
      return "deleted";
    } catch (error) {
      await connection.rollback();
      if (isForeignKeyReferenceError(error)) {
        return "in_use";
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  async function setPositionOrder(
    positionIds: string[],
    allowProtected = false,
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<PositionOrderRow[]>(
        `select id, is_admin_protected
         from account_positions
         order by sort_order asc, display_name asc
         for update`,
      );
      const currentIds = rows.map((row) => row.id);
      const requestedIds = new Set(positionIds);
      if (
        positionIds.length !== currentIds.length ||
        requestedIds.size !== positionIds.length ||
        currentIds.some((id) => !requestedIds.has(id))
      ) {
        await connection.rollback();
        return false;
      }
      if (!allowProtected) {
        const requestedIndexById = new Map(
          positionIds.map((id, index) => [id, index]),
        );
        const movesProtectedPosition = rows.some(
          (row, currentIndex) =>
            (row.is_admin_protected === true ||
              row.is_admin_protected === 1) &&
            requestedIndexById.get(row.id) !== currentIndex,
        );
        assertProtectedPositionMutationAllowed({
          isProtected: movesProtectedPosition,
          allowProtected,
        });
      }

      const orderCases = positionIds.map(() => "when ? then ?").join(" ");
      const placeholders = positionIds.map(() => "?").join(", ");
      await connection.query(
        `update account_positions
         set sort_order = case id ${orderCases} else sort_order end
         where id in (${placeholders})`,
        [
          ...positionIds.flatMap((id, index) => [id, index]),
          ...positionIds,
        ],
      );
      await connection.query(`
        update account_accesses accesses
        set position_code = (
          select positions.id from account_positions positions
          where json_contains(accesses.position_codes, json_quote(positions.id))
          order by positions.sort_order asc, positions.display_name asc, positions.id asc
          limit 1
        )
        where json_length(accesses.position_codes) > 1
      `);
      await connection.commit();
      return true;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * Набор админских разделов должности меняет только главный админ: признак
   * root перепроверяется под блокировкой в той же транзакции. Защита должности
   * (`is_admin_protected`) выводится из набора: любой раздел защищает должность
   * и её аккаунты от других администраторов.
   */
  async function setPositionAdminNavigation(
    input: SetPositionAdminNavigationInput,
    actor: PositionNavigationAccessActor,
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      if (!actor.isDevRootAdmin) {
        const [actorRows] = await connection.query<RootAdminMutationActorRow[]>(
          `select is_root_admin, status
           from app_users
           where id = ?
           limit 1
           for update`,
          [actor.userId],
        );
        const storedActor = actorRows[0];
        if (
          storedActor === undefined ||
          storedActor.status !== "active" ||
          !(storedActor.is_root_admin === true || storedActor.is_root_admin === 1)
        ) {
          throw new RootAdminMutationRequiredError();
        }
      }
      const [rows] = await connection.query<PositionProtectionRow[]>(
        `select id, display_name, account_type, navigation_items,
          capabilities, is_admin_protected, admin_navigation_items,
          can_review_raw_material_warehouse
         from account_positions
         where id = ?
         limit 1
         for update`,
        [input.id],
      );
      const position = rows[0];
      if (position === undefined) {
        await connection.rollback();
        return undefined;
      }
      const accountType = position.account_type as AccountType;
      const previousAdminNavigationItems = readAdminNavigationItems(position.admin_navigation_items);
      const adminNavigationItems = readAdminNavigationItems(input.adminNavigationItems);
      // Системный администратор владеет всеми разделами, его набор не меняется.
      if (accountType === "admin") {
        throw new AdministratorPositionProtectionError();
      }
      const storedNavigationItems = readNavigationItems(
        position.navigation_items,
        accountType,
      );
      const storedCapabilities = readCapabilities(position.capabilities);
      const navigationItems = resolveNavigationForPosition(
        storedNavigationItems,
        adminNavigationItems,
      );
      const capabilities = resolveCapabilitiesForPosition(
        position.id,
        navigationItems,
        readAssignmentInboxAccess(storedCapabilities, storedNavigationItems),
        {
          ...readInitiativePositionAccess(storedCapabilities, storedNavigationItems),
          directorAssignmentAccess: readDirectorAssignmentAccess(
            storedCapabilities,
            storedNavigationItems,
          ),
          boardAssignmentAccess: readBoardAssignmentAccess(
            storedCapabilities,
            storedNavigationItems,
          ),
          adminNavigationItems,
          showOverviewVisitors: readOverviewVisitorsAccess(storedCapabilities),
          canReviewRawMaterialWarehouse:
            position.can_review_raw_material_warehouse === true ||
            position.can_review_raw_material_warehouse === 1,
          railwayWagonAccess: readRailwayWagonAccess(
            storedCapabilities,
            storedNavigationItems,
          ),
          productWarehouseAccess: readProductWarehouseAccess(
            storedCapabilities,
            storedNavigationItems,
          ),
        },
      );
      await connection.query(
        `update account_positions
         set admin_navigation_items = ?, is_admin_protected = ?,
           navigation_items = ?, capabilities = ?
         where id = ?`,
        [
          JSON.stringify(adminNavigationItems),
          adminNavigationItems.length > 0 ? 1 : 0,
          JSON.stringify(navigationItems),
          JSON.stringify(capabilities),
          input.id,
        ],
      );
      await connection.query(
        `update account_accesses accesses
         set accesses.navigation_items = ?, accesses.capabilities = ?
         where accesses.position_code = ?
           and json_length(coalesce(accesses.position_codes, json_array(accesses.position_code))) = 1`,
        [JSON.stringify(navigationItems), JSON.stringify(capabilities), input.id],
      );
      await refreshCombinedAccessesForPosition(connection, input.id);
      await connection.query(
        `delete sessions from auth_sessions sessions
         join account_accesses accesses on accesses.user_id = sessions.user_id
         where json_contains(
           coalesce(accesses.position_codes, json_array(accesses.position_code)),
           json_quote(?)
         )`,
        [input.id],
      );
      await connection.commit();
      return {
        id: input.id,
        displayName: position.display_name,
        adminNavigationItems,
        previousAdminNavigationItems,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function setPositionNavigationAccess({
    navigationItem,
    positionIds,
    enabled,
    accessLevel,
  }: SetPositionNavigationAccessInput, actor: PositionNavigationAccessActor) {
    if (
      positionIds.length === 0 ||
      new Set(positionIds).size !== positionIds.length ||
      !nonAdminNavigationItems.includes(navigationItem)
    ) {
      return undefined;
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const hasTrustedRootAuthority = actor.isDevRootAdmin || actor.isServerConsole === true;
      if (!hasTrustedRootAuthority) {
        const [actorRows] = await connection.query<
          RootAdminMutationActorRow[]
        >(
          `select is_root_admin, status
           from app_users
           where id = ?
           limit 1
           for update`,
          [actor.userId],
        );
        const storedActor = actorRows[0];
        if (
          storedActor === undefined ||
          storedActor.status !== "active" ||
          !(storedActor.is_root_admin === true || storedActor.is_root_admin === 1)
        ) {
          throw new RootAdminMutationRequiredError();
        }
      }
      const placeholders = positionIds.map(() => "?").join(", ");
      const [rows] = await connection.query<PositionRow[]>(
        `select positions.id, positions.display_name, positions.account_type,
          positions.navigation_items, positions.capabilities,
          positions.is_protected, positions.is_admin_protected, positions.admin_navigation_items,
          positions.can_review_raw_material_warehouse,
          positions.created_at,
          (select count(*) from account_accesses accesses
            where json_contains(
              coalesce(accesses.position_codes, json_array(accesses.position_code)),
              json_quote(positions.id)
            )) as usage_count
         from account_positions positions
         where positions.id in (${placeholders})
         order by positions.id
         for update`,
        positionIds,
      );
      if (
        rows.length !== positionIds.length ||
        rows.some((row) => row.account_type === "admin")
      ) {
        await connection.rollback();
        return undefined;
      }

      const changedPositions: PositionNavigationAccessChange["positions"] = [];
      for (const row of rows) {
        const accountType = row.account_type as AccountType;
        const currentNavigationItems = readNavigationItems(
          row.navigation_items,
          accountType,
        );
        const adminNavigationItems = readAdminNavigationItems(row.admin_navigation_items);
        const workingNavigationItems = resolveNavigationForPosition(
          currentNavigationItems,
          [],
        );
        const nextWorkingNavigationItems = enabled
          ? Array.from(new Set([...workingNavigationItems, navigationItem]))
          : workingNavigationItems.filter((item) => item !== navigationItem);
        const navigationItems = resolveNavigationForPosition(
          nextWorkingNavigationItems,
          adminNavigationItems,
        );
        const storedCapabilities = readCapabilities(row.capabilities);
        const storedBoardAssignmentAccess = readBoardAssignmentAccess(
          storedCapabilities,
          currentNavigationItems,
        );
        const storedRailwayWagonAccess = readRailwayWagonAccess(
          storedCapabilities,
          currentNavigationItems,
        );
        const storedProductWarehouseAccess = readProductWarehouseAccess(
          storedCapabilities,
          currentNavigationItems,
        );
        const nextBoardAssignmentAccess = navigationItem === "business.board_assignments" &&
            accessLevel !== undefined
          ? accessLevel as BoardAssignmentAccess
          : storedBoardAssignmentAccess;
        const storedAssignmentInboxAccess = readAssignmentInboxAccess(storedCapabilities, currentNavigationItems);
        // A bare checkbox keeps the stored sources: the tab alone grants no execution.
        const nextAssignmentInboxAccess: AssignmentInboxAccess = navigationItem !== assignmentInboxNavigationItem
          ? storedAssignmentInboxAccess
          : accessLevel !== undefined
            ? accessLevel as AssignmentInboxAccess
            : storedAssignmentInboxAccess;
        const storedInitiativeAccess = readInitiativePositionAccess(
          storedCapabilities,
          currentNavigationItems,
        );
        // Выбранный уровень относится только к контуру этой вкладки, остальные не меняются.
        const initiativeContour = readInitiativeContourByNavigationItem(navigationItem);
        // A bare checkbox keeps the stored level; a new director tab starts from view.
        const nextDirectorAssignmentAccess: DirectorAssignmentAccess =
          navigationItem === assignmentRegistries.director.navigationItem && accessLevel !== undefined
            ? accessLevel as DirectorAssignmentAccess
            : readDirectorAssignmentAccess(storedCapabilities, currentNavigationItems);
        const capabilities = resolveCapabilitiesForPosition(
          row.id,
          navigationItems,
          nextAssignmentInboxAccess,
          {
            // A bare checkbox keeps the stored level, a new tab starts from view.
            ...storedInitiativeAccess,
            ...(initiativeContour !== undefined && accessLevel !== undefined
              ? { [initiativeContour.positionAccessField]: accessLevel as CollegiumInitiativeAccess }
              : {}),
            directorAssignmentAccess: nextDirectorAssignmentAccess,
            boardAssignmentAccess: nextBoardAssignmentAccess,
            adminNavigationItems,
            showOverviewVisitors: readOverviewVisitorsAccess(storedCapabilities),
            canReviewRawMaterialWarehouse:
              row.can_review_raw_material_warehouse === true ||
              row.can_review_raw_material_warehouse === 1,
            railwayWagonAccess:
              navigationItem === "business.railway_wagons" &&
                accessLevel !== undefined
                ? accessLevel as RailwayWagonAccess
                : storedRailwayWagonAccess,
            productWarehouseAccess:
              navigationItem === productWarehouseNavigationItem &&
                accessLevel !== undefined
                ? accessLevel as ProductWarehouseAccess
                : storedProductWarehouseAccess,
          },
        );
        // Уровень внутри вкладки меняется без изменения списка вкладок,
        // поэтому одного сравнения вкладок мало.
        if (
          navigationItems.length === currentNavigationItems.length &&
          navigationItems.every((item, index) => item === currentNavigationItems[index]) &&
          capabilities.length === storedCapabilities.length &&
          capabilities.every((capability) => storedCapabilities.includes(capability))
        ) {
          continue;
        }
        await connection.query(
          `update account_positions
           set navigation_items = ?, capabilities = ?
           where id = ?`,
          [
            JSON.stringify(navigationItems),
            JSON.stringify(capabilities),
            row.id,
          ],
        );
        await connection.query(
          `update account_accesses accesses
           set accesses.navigation_items = ?, accesses.capabilities = ?
           where accesses.position_code = ?
             and json_length(coalesce(accesses.position_codes, json_array(accesses.position_code))) = 1`,
          [
            JSON.stringify(navigationItems),
            JSON.stringify(capabilities),
            row.id,
          ],
        );
        await refreshCombinedAccessesForPosition(connection, row.id);
        await connection.query(
          `delete sessions from auth_sessions sessions
           join account_accesses accesses on accesses.user_id = sessions.user_id
           where json_contains(
             coalesce(accesses.position_codes, json_array(accesses.position_code)),
             json_quote(?)
           )`,
          [row.id],
        );
        changedPositions.push({ id: row.id, displayName: row.display_name });
      }

      await connection.commit();
      return {
        navigationItem,
        enabled,
        ...(accessLevel === undefined ? {} : { accessLevel }),
        positions: changedPositions,
      } satisfies PositionNavigationAccessChange;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  async function createAccount(
    input: CreateAccountInput,
    allowProtected = false,
    bootstrapRootAdmin = false,
  ) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      if (
        (await readUserIdByLoginInTransaction(connection, input.login)) !==
        undefined
      ) {
        throw new AccountLoginAlreadyExistsError();
      }

      const positionIds = input.positions?.length
        ? [...new Set(input.positions)]
        : [input.position ?? defaultPositionByAccountType[input.accountType]];
      const positionPlaceholders = positionIds.map(() => "?").join(", ");
      const [positionRows] = await connection.query<PositionRow[]>(
        `select positions.id, positions.display_name, positions.account_type,
          positions.navigation_items, positions.capabilities,
          positions.is_protected, positions.is_admin_protected, positions.admin_navigation_items,
          positions.can_review_raw_material_warehouse,
          positions.created_at,
          (select count(*) from account_accesses accesses
            where json_contains(
              coalesce(accesses.position_codes, json_array(accesses.position_code)),
              json_quote(positions.id)
            )) as usage_count
         from account_positions positions
         where positions.id in (${positionPlaceholders})
         order by positions.sort_order asc, positions.display_name asc, positions.id asc
         for update`,
        positionIds,
      );
      const positionById = new Map(positionRows.map((row) => [row.id, row]));
      if (
        positionRows.length !== positionIds.length ||
        positionIds.some((positionId) => !positionById.has(positionId))
      ) {
        throw new Error("Выбранная должность не найдена.");
      }
      if (bootstrapRootAdmin) {
        if (!positionRows.some(row => row.account_type === "admin")) throw new SystemAdministratorPositionAssignmentError();
        // The selected administrator position is already locked, serializing bootstrap attempts.
        const [roots] = await connection.query<IdRow[]>("select id from app_users where is_root_admin = 1 limit 1 for update");
        if (roots.length > 0) throw new Error("Корневой администратор уже создан. Используйте восстановление пароля.");
      }
      const targetPositionRows = positionRows;
      for (const targetPositionRow of targetPositionRows) {
        assertProtectedPositionMutationAllowed({
          isProtected:
            targetPositionRow.is_admin_protected === true ||
            targetPositionRow.is_admin_protected === 1,
          allowProtected: allowProtected || bootstrapRootAdmin,
        });
      }
      const targetPositions = targetPositionRows.map(mapPositionRow);
      if (
        targetPositions.some(({ accountType }) => accountType === "admin") &&
        !bootstrapRootAdmin
      ) {
        throw new SystemAdministratorPositionAssignmentError();
      }

      const combinedAccess = combinePositionAccessDefinitions(targetPositions);

      const scope = resolveAccountProvisioningScope({
        accountType: combinedAccess.accountType,
      });

      const userId = createId();

      try {
        await connection.query(
          `
            insert into app_users (
              id, login, display_name, email, max_user_id, status
            )
            values (?, ?, ?, ?, ?, 'active')
          `,
          [
            userId,
            input.login,
            input.displayName,
            input.email ?? null,
            input.maxUserId ?? null,
          ],
        );
      } catch (error) {
        if (isDuplicateEntryError(error)) {
          throw new AccountLoginAlreadyExistsError();
        }

        throw error;
      }

      if (bootstrapRootAdmin) {
        await connection.query("update app_users set is_root_admin = 1, is_admin_protected = 1 where id = ?", [userId]);
      }
      await connection.query(
        `
          insert into auth_password_credentials (user_id, password_hash)
          values (?, ?)
        `,
        [userId, await hashPassword(input.password)],
      );

      const accessId = createId();

      await connection.query(
        `
          insert into account_accesses (
            id,
            user_id,
            account_type,
            position_code,
            position_codes,
            display_name,
            scope_kind,
            capabilities,
            navigation_items,
            is_active
          )
          values (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `,
        [
          accessId,
          userId,
          combinedAccess.accountType,
          targetPositions[0].id,
          JSON.stringify(targetPositions.map(({ id }) => id)),
          input.accessDisplayName ?? `${input.displayName} access`,
          scope.scopeKind,
          JSON.stringify(combinedAccess.capabilities),
          JSON.stringify(combinedAccess.navigationItems),
        ],
      );

      const created = await readAccountByAccessId(connection, accessId);

      if (created === undefined) {
        throw new Error("Created account access was not returned by database.");
      }

      await connection.commit();

      return created;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function changePassword(
    { login, password }: ResetPasswordInput,
    allowProtected = false,
    rootOnly = false,
  ) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<UserMutationRow[]>(
        `select users.id, users.status, users.is_root_admin, ${effectiveAccountProtectionSelect}
         from app_users users
         where users.login = ?
         limit 1 for update`,
        [login],
      );
      const user = rows[0];

      if (user === undefined || user.status === "archived" || (rootOnly && (user.status !== "active" || !(user.is_root_admin === true || user.is_root_admin === 1)))) {
        await connection.rollback();
        return undefined;
      }
      assertProtectedAccountMutationAllowed({
        isProtected: await readEffectiveAccountProtectionForUpdate(
          connection,
          user.id,
          user.is_admin_protected === true || user.is_admin_protected === 1,
        ),
        allowProtected,
      });

      await connection.query(
        `insert into auth_password_credentials (user_id, password_hash)
         values (?, ?)
         on duplicate key update password_hash = values(password_hash)`,
        [user.id, await hashPassword(password)],
      );
      await connection.query("delete from auth_sessions where user_id = ?", [user.id]);
      await connection.commit();
      return user.id;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function setAccountLoginEnabled({
    userId,
    isEnabled,
  }: SetAccountLoginEnabledInput, allowProtected = false) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [rows] = await connection.query<UserStatusRow[]>(
        `
          select users.status, ${effectiveAccountProtectionSelect}
          from app_users users
          where users.id = ?
          limit 1
          for update
        `,
        [userId],
      );
      const currentStatus = rows[0]?.status;

      if (currentStatus === undefined) {
        await connection.rollback();
        return undefined;
      }

      if (currentStatus === "archived") {
        throw new ArchivedAccountLoginStatusError();
      }

      if (currentStatus !== "active" && currentStatus !== "suspended") {
        throw new Error("Stored user status is not supported.");
      }
      assertProtectedAccountMutationAllowed({
        isProtected: await readEffectiveAccountProtectionForUpdate(
          connection,
          userId,
          rows[0]?.is_admin_protected === true ||
            rows[0]?.is_admin_protected === 1,
        ),
        allowProtected,
      });

      const userStatus = isEnabled ? "active" : "suspended";

      await connection.query(
        "update app_users set status = ? where id = ?",
        [userStatus, userId],
      );

      if (!isEnabled) {
        await connection.query(
          "delete from auth_sessions where user_id = ?",
          [userId],
        );
      }

      await connection.commit();

      return {
        userId,
        userStatus,
      } satisfies AccountLoginStatus;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function setAccountProtected({
    userId,
    isProtected,
  }: SetAccountProtectedInput) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<UserStatusRow[]>(
        `select status, is_root_admin from app_users where id = ? limit 1 for update`,
        [userId],
      );
      const currentStatus = rows[0]?.status;

      if (currentStatus === undefined || currentStatus === "archived") {
        await connection.rollback();
        return undefined;
      }

      if (!isProtected && (rows[0]?.is_root_admin === true || rows[0]?.is_root_admin === 1)) {
        throw new Error("Защиту корневого администратора нельзя отключить.");
      }
      await connection.query(
        "update app_users set is_admin_protected = ? where id = ?",
        [isProtected ? 1 : 0, userId],
      );
      await connection.commit();
      return { userId, isProtected };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function deleteAccount(userId: string, allowProtected = false) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<UserStatusRow[]>(
        `select users.status, ${effectiveAccountProtectionSelect}
         from app_users users
         where users.id = ?
         limit 1 for update`,
        [userId],
      );
      const currentStatus = rows[0]?.status;
      if (currentStatus === undefined || currentStatus === "archived") {
        await connection.rollback();
        return false;
      }
      assertProtectedAccountMutationAllowed({
        isProtected: await readEffectiveAccountProtectionForUpdate(
          connection,
          userId,
          rows[0]?.is_admin_protected === true ||
            rows[0]?.is_admin_protected === 1,
        ),
        allowProtected,
      });

      await connection.query("update app_users set status = 'archived' where id = ?", [userId]);
      await connection.query("update account_accesses set is_active = 0 where user_id = ?", [userId]);
      await connection.query("delete from auth_sessions where user_id = ?", [userId]);
      await connection.commit();
      return true;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function setAccountNavigation({
    accessId,
    navigationItems,
    capabilities,
  }: SetAccountNavigationInput) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      const existing = await readAccountByAccessId(connection, accessId);

      if (existing === undefined) {
        await connection.rollback();
        return undefined;
      }

      await connection.query(
        `update account_accesses
         set capabilities = ?, navigation_items = ?
         where id = ? and is_active = 1`,
        [
          JSON.stringify(capabilities),
          JSON.stringify(navigationItems),
          accessId,
        ],
      );
      await connection.query("delete from auth_sessions where user_id = ?", [
        existing.userId,
      ]);

      const updated = await readAccountByAccessId(connection, accessId);
      await connection.commit();
      return updated;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function setAccountPosition({
    accessId,
    position,
    positions,
  }: SetAccountPositionInput, allowProtected = false) {
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [accessRows] = await connection.query<
        AccountPositionAssignmentRow[]
      >(
        `select accesses.id as access_id, accesses.user_id, users.login, users.is_root_admin
         from account_accesses accesses
         join app_users users on users.id = accesses.user_id
         where accesses.id = ? and accesses.is_active = 1
         limit 1 for update`,
        [accessId],
      );
      const existing = accessRows[0];

      if (existing === undefined) {
        await connection.rollback();
        return undefined;
      }

      const [userRows] = await connection.query<UserStatusRow[]>(
        `select users.status, ${effectiveAccountProtectionSelect}
         from app_users users
         where users.id = ?
         limit 1 for update`,
        [existing.user_id],
      );
      if (userRows[0] === undefined || userRows[0].status === "archived") {
        await connection.rollback();
        return undefined;
      }
      assertProtectedAccountMutationAllowed({
        isProtected: await readEffectiveAccountProtectionForUpdate(
          connection,
          existing.user_id,
          userRows[0].is_admin_protected === true ||
            userRows[0].is_admin_protected === 1,
        ),
        allowProtected,
      });

      const previous = await readAccountByAccessId(connection, accessId);

      if (previous === undefined) {
        throw new Error("Current account access was not returned by database.");
      }

      const positionIds = positions ?? [position];
      if (positionIds.length === 0 || new Set(positionIds).size !== positionIds.length) {
        throw new Error("Выберите одну или несколько разных должностей.");
      }
      const previousPositions = previous.positions ?? [previous.position];
      if (previousPositions.length === positionIds.length &&
          previousPositions.every((id) => positionIds.includes(id))) {
        await connection.commit();
        return { previous, updated: previous };
      }

      const [positionRows] = await connection.query<PositionRow[]>(
        `select positions.id, positions.display_name, positions.account_type,
          positions.navigation_items, positions.capabilities,
          positions.is_protected, positions.is_admin_protected, positions.admin_navigation_items,
          positions.can_review_raw_material_warehouse,
          positions.created_at,
          (select count(*) from account_accesses accesses
            where json_contains(
              coalesce(accesses.position_codes, json_array(accesses.position_code)),
              json_quote(positions.id)
            )) as usage_count
         from account_positions positions
         where positions.id in (${positionIds.map(() => "?").join(", ")})
         order by positions.sort_order asc, positions.display_name asc, positions.id asc
         for update`,
        positionIds,
      );
      const positionById = new Map(positionRows.map((row) => [row.id, row]));
      if (positionRows.length !== positionIds.length || positionIds.some((id) => !positionById.has(id))) {
        await connection.rollback();
        return undefined;
      }
      for (const targetPositionRow of positionRows) {
        assertProtectedPositionMutationAllowed({
          isProtected:
            targetPositionRow.is_admin_protected === true ||
            targetPositionRow.is_admin_protected === 1,
          allowProtected,
        });
        if (
          targetPositionRow.account_type === "admin" &&
          !(existing.is_root_admin === true || existing.is_root_admin === 1)
        ) {
          throw new SystemAdministratorPositionAssignmentError();
        }
      }
      const targetPositions = positionRows.map(mapPositionRow);
      const targetPosition = combinePositionAccessDefinitions(targetPositions);
      const scope = resolveAccountProvisioningScope({
        accountType: targetPosition.accountType,
      });

      await connection.query(
        `update account_accesses
         set account_type = ?, position_code = ?, position_codes = ?, scope_kind = ?,
           capabilities = ?, navigation_items = ?
         where id = ? and is_active = 1`,
        [
          targetPosition.accountType,
          targetPositions[0].id,
          JSON.stringify(targetPositions.map(({ id }) => id)),
          scope.scopeKind,
          JSON.stringify(targetPosition.capabilities),
          JSON.stringify(targetPosition.navigationItems),
          accessId,
        ],
      );
      await connection.query("delete from auth_sessions where user_id = ?", [
        existing.user_id,
      ]);

      const updated = await readAccountByAccessId(connection, accessId);

      if (updated === undefined) {
        throw new Error("Updated account access was not returned by database.");
      }

      await connection.commit();
      return { previous, updated };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function readAccountByAccessId(
    connection: PoolConnection,
    accessId: string,
  ) {
    const [rows] = await connection.query<AccountRow[]>(
      `
        ${accountRowSelect}
        where accesses.id = ?
        limit 1
      `,
      [accessId],
    );
    const row = rows[0];

    return row === undefined ? undefined : mapAccountRow(row);
  }

  return {
    listAccounts,
    createAccount,
    resetPassword: async (input, allowProtected = false) => (await changePassword(input, allowProtected)) !== undefined,
    recoverRootPassword: input => changePassword(input, true, true),
    setAccountLoginEnabled,
    setAccountProtected,
    deleteAccount,
    setAccountNavigation,
    setAccountPosition,
    listPositions,
    createPosition,
    updatePosition,
    deletePosition,
    setPositionOrder,
    setPositionAdminNavigation,
    setPositionNavigationAccess,
  };
}

async function readEffectiveAccountProtectionForUpdate(
  connection: PoolConnection,
  userId: string,
  isExplicitlyProtected: boolean,
) {
  const [rows] = await connection.query<AdminRightsAccessRow[]>(
    `select protected_positions.is_admin_protected
     from account_accesses protected_accesses
     join account_positions protected_positions
       on json_contains(
         coalesce(
           protected_accesses.position_codes,
           json_array(protected_accesses.position_code)
         ),
         json_quote(protected_positions.id)
       )
     where protected_accesses.user_id = ?
       and protected_accesses.is_active = 1
     order by protected_accesses.id, protected_positions.id
     for update`,
    [userId],
  );

  return isExplicitlyProtected || rows.some(
    (row) =>
      row.is_admin_protected === true || row.is_admin_protected === 1,
  );
}

async function refreshCombinedAccessesForPosition(
  connection: PoolConnection,
  positionId: string,
) {
  const [accessRows] = await connection.query<CombinedAccessRow[]>(
    `select id, user_id, position_code, position_codes
     from account_accesses
     where is_active = 1
       and json_contains(
         coalesce(position_codes, json_array(position_code)),
         json_quote(?)
       )
     for update`,
    [positionId],
  );

  for (const access of accessRows) {
    const positionIds = readPositionCodes(
      access.position_codes,
      access.position_code,
    );
    if (positionIds.length < 2) {
      continue;
    }

    const placeholders = positionIds.map(() => "?").join(", ");
    const [positionRows] = await connection.query<PositionRow[]>(
      `select positions.id, positions.display_name, positions.account_type,
        positions.navigation_items, positions.capabilities,
        positions.is_protected, positions.is_admin_protected, positions.admin_navigation_items,
        positions.can_review_raw_material_warehouse,
        positions.created_at, 0 as usage_count
       from account_positions positions
       where positions.id in (${placeholders})
       order by positions.sort_order asc, positions.display_name asc, positions.id asc
       for update`,
      positionIds,
    );
    const positionById = new Map(positionRows.map((row) => [row.id, row]));
    const selectedRows = positionIds.map((id) => positionById.get(id));
    if (selectedRows.some((row) => row === undefined)) {
      throw new Error("Selected account position was not found.");
    }

    const selectedPositions = positionRows.map(mapPositionRow);
    const combinedAccess = combinePositionAccessDefinitions(selectedPositions);
    const scope = resolveAccountProvisioningScope({
      accountType: combinedAccess.accountType,
    });
    await connection.query(
      `update account_accesses
       set account_type = ?, position_code = ?, scope_kind = ?,
         capabilities = ?, navigation_items = ?
       where id = ? and is_active = 1`,
      [
        combinedAccess.accountType,
        selectedPositions[0].id,
        scope.scopeKind,
        JSON.stringify(combinedAccess.capabilities),
        JSON.stringify(combinedAccess.navigationItems),
        access.id,
      ],
    );
    await connection.query("delete from auth_sessions where user_id = ?", [
      access.user_id,
    ]);
  }
}

async function readUserIdByLoginInTransaction(
  connection: PoolConnection,
  login: string,
) {
  const [rows] = await connection.query<IdRow[]>(
    "select id from app_users where login = ? limit 1",
    [login],
  );

  return rows[0]?.id;
}

function mapAccountRow(row: AccountRow): AdminAccountSummary {
  const positions = readPositionCodes(row.position_codes, row.position_code);
  const accountType = row.account_type as AccountType;
  return {
    accessId: row.access_id,
    userId: row.user_id,
    login: row.login,
    userDisplayName: row.user_display_name,
    ...optionalText("email", row.email),
    ...optionalText("maxUserId", row.max_user_id),
    userStatus: readAdminUserStatus(row.user_status),
    isRootAdmin: row.is_root_admin === true || row.is_root_admin === 1,
    isProtected: row.is_protected === true || row.is_protected === 1,
    isProtectedByAdminRights:
      row.is_protected_by_admin_rights === true ||
      row.is_protected_by_admin_rights === 1,
    accessDisplayName: row.access_display_name,
    accountType,
    position: readPosition(row.position_code, accountType),
    positions,
    positionDisplayName: row.position_display_name,
    scope: buildScope(row),
    capabilities: readCapabilities(row.capabilities),
    navigationItems: readNavigationItems(row.navigation_items, row.account_type as AccountType),
    createdAt: toDate(row.created_at).toISOString(),
  };
}

function readPositionCodes(value: unknown, fallback: string): AccountPosition[] {
  const parsed = typeof value === "string" ? safelyParseJson(value) : value;
  if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(isAccountPosition)) {
    return [...new Set(parsed)];
  }
  return [fallback];
}

function mapPositionRow(row: PositionRow): AdminPositionSummary {
  const accountType = row.account_type as AccountType;
  const navigationItems = readNavigationItems(row.navigation_items, accountType);
  const capabilities = readCapabilities(row.capabilities);
  return {
    id: row.id,
    displayName: row.display_name,
    accountType,
    navigationItems,
    capabilities,
    boardAssignmentAccess: readBoardAssignmentAccess(
      capabilities,
      navigationItems,
    ),
    railwayWagonAccess: readRailwayWagonAccess(capabilities, navigationItems),
    productWarehouseAccess: readProductWarehouseAccess(capabilities, navigationItems),
    assignmentInboxAccess: readAssignmentInboxAccess(capabilities, navigationItems),
    ...readInitiativePositionAccess(capabilities, navigationItems),
    showOverviewVisitors: readOverviewVisitorsAccess(capabilities),
    isProtected: row.is_protected === true || row.is_protected === 1,
    hasAdminRights:
      row.is_admin_protected === true || row.is_admin_protected === 1,
    // Системный администратор владеет всеми разделами без отдельной выдачи.
    adminNavigationItems: accountType === "admin"
      ? [...delegableAdminNavigationItems]
      : readAdminNavigationItems(row.admin_navigation_items),
    usageCount: Number(row.usage_count ?? 0),
    createdAt: toDate(row.created_at).toISOString(),
  };
}

function readPosition(value: unknown, accountType: AccountType): AccountPosition {
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }

  return defaultPositionByAccountType[accountType];
}

function readNavigationItems(
  value: unknown,
  accountType: AccountType,
): AccountNavigationItem[] {
  if (value === undefined || value === null) {
    return navigationItemsByAccountType[accountType];
  }
  const parsed = typeof value === "string" ? JSON.parse(value) : value;

  if (!Array.isArray(parsed) || !parsed.every(isAccountNavigationItem)) {
    throw new Error("Stored navigation items are not supported.");
  }

  return parsed;
}

function readAdminUserStatus(value: string): AdminUserStatus {
  if (value === "active" || value === "suspended" || value === "archived") {
    return value;
  }

  throw new Error("Stored user status is not supported.");
}

function buildScope(row: AccountRow): AccountScope {
  if (row.scope_kind === "platform") {
    return { kind: "platform" };
  }

  if (row.scope_kind === "organization") {
    return { kind: "organization" };
  }

  throw new Error("Stored account scope is not supported.");
}

function readCapabilities(value: unknown): AccountCapability[] {
  const parsed = typeof value === "string" ? safelyParseJson(value) : value;

  return Array.isArray(parsed) ? (parsed as AccountCapability[]) : [];
}

function optionalText<Key extends "email" | "maxUserId">(
  key: Key,
  value: string | null,
): Partial<Record<Key, string>> {
  const normalized = value?.trim();

  return normalized === undefined || normalized.length === 0
    ? {}
    : { [key]: normalized } as Record<Key, string>;
}

function safelyParseJson(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function toDate(value: Date | string) {
  return value instanceof Date ? value : new Date(value);
}

function isDuplicateEntryError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ER_DUP_ENTRY"
  );
}

function isForeignKeyReferenceError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error.code === "ER_ROW_IS_REFERENCED_2" || error.code === "ER_ROW_IS_REFERENCED")
  );
}
