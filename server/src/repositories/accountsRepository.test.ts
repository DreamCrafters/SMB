import assert from "node:assert/strict";
import test from "node:test";
import type { DatabasePool } from "../db/pool.js";
import {
  RootAdminMutationRequiredError,
  ProtectedAccountMutationError,
} from "../domain/adminAccountProtection.js";
import {
  AdministratorPositionProtectionError,
  ProtectedPositionMutationError,
} from "../domain/adminPositionProtection.js";
import {
  ArchivedAccountLoginStatusError,
  AccountLoginAlreadyExistsError,
  createAccountsRepository,
  SystemAdministratorPositionAssignmentError,
} from "./accountsRepository.js";

test("listAccounts follows the server-owned position order and sorts names within each group", async () => {
  let selectSql = "";
  const pool = {
    async query(sql: string) {
      selectSql = sql.replace(/\s+/g, " ").trim();
      return [[], []];
    },
  } as unknown as DatabasePool;

  await createAccountsRepository(pool).listAccounts();

  assert.match(
    selectSql,
    /order by positions\.sort_order asc, users\.display_name asc/,
  );
  assert.match(
    selectSql,
    /protected_accesses\.user_id = users\.id.*protected_accesses\.is_active = 1.*protected_positions\.is_admin_protected = 1.*as is_protected/u,
  );
  assert.match(
    selectSql,
    /protected_positions\.is_admin_protected = 1.*as is_protected_by_admin_rights/u,
  );
});

test("listPositions follows the server-owned position order", async () => {
  let selectSql = "";
  const pool = {
    async query(sql: string) {
      selectSql = sql.replace(/\s+/g, " ").trim();
      return [[], []];
    },
  } as unknown as DatabasePool;

  await createAccountsRepository(pool).listPositions();

  assert.match(
    selectSql,
    /order by positions\.sort_order asc, positions\.display_name asc/,
  );
});

test("setPositionOrder atomically assigns every current position its requested order", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  let didCommit = false;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });
      if (normalized.startsWith("select id, is_admin_protected from account_positions")) {
        return [[
          { id: "administrator", is_admin_protected: 0 },
          { id: "dispatcher", is_admin_protected: 0 },
          { id: "general_director", is_admin_protected: 0 },
        ], []];
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const didUpdate = await createAccountsRepository(pool).setPositionOrder([
    "general_director",
    "administrator",
    "dispatcher",
  ]);

  assert.equal(didUpdate, true);
  assert.equal(didCommit, true);
  const update = queries.find((query) =>
    query.sql.startsWith("update account_positions set sort_order")
  );
  assert.deepEqual(update?.params, [
    "general_director", 0,
    "administrator", 1,
    "dispatcher", 2,
    "general_director",
    "administrator",
    "dispatcher",
  ]);
  const primaryUpdate = queries.find((query) => query.sql.startsWith("update account_accesses"));
  assert.ok(primaryUpdate);
  assert.match(primaryUpdate.sql, /set position_code =/u);
  assert.match(primaryUpdate.sql, /order by positions.sort_order asc, positions.display_name asc, positions.id asc limit 1/u);
  assert.doesNotMatch(primaryUpdate.sql, /capabilities|navigation_items|auth_sessions|position_codes =/u);

});

test("setPositionOrder rejects an incomplete position list without writing", async () => {
  let didUpdate = false;
  let didRollback = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() { didRollback = true; },
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select id, is_admin_protected from account_positions")) {
        return [[
          { id: "administrator", is_admin_protected: 1 },
          { id: "dispatcher", is_admin_protected: 0 },
        ], []];
      }
      if (normalized.startsWith("update account_positions")) {
        didUpdate = true;
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).setPositionOrder([
    "administrator",
  ]);

  assert.equal(result, false);
  assert.equal(didUpdate, false);
  assert.equal(didRollback, true);
});

test("setPositionOrder rejects moving a protected position for a delegated manager", async () => {
  let didUpdate = false;
  let didRollback = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() { didRollback = true; },
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select id, is_admin_protected from account_positions")) {
        return [[
          { id: "position-protected", is_admin_protected: 1 },
          { id: "position-ordinary", is_admin_protected: 0 },
        ], []];
      }
      if (normalized.startsWith("update account_positions")) didUpdate = true;
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).setPositionOrder([
      "position-ordinary",
      "position-protected",
    ], false),
    ProtectedPositionMutationError,
  );
  assert.equal(didUpdate, false);
  assert.equal(didRollback, true);
});

test("setPositionNavigationAccess atomically updates selected working tabs and linked sessions", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  let didCommit = false;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "renamed-root", is_root_admin: 1, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[
          {
            id: "position-director",
            display_name: "Генеральный директор",
            account_type: "business_owner",
            navigation_items: JSON.stringify(["business.overview"]),
            capabilities: JSON.stringify([
              "business.view_all_statistics",
              "business.view_notifications",
              "business.view_dispatcher_feed",
            ]),
            is_protected: 1,
            is_admin_protected: 0,
            created_at: "2026-08-10T00:00:00.000Z",
            usage_count: 1,
          },
          {
            id: "position-manager",
            display_name: "Начальник производства",
            account_type: "business_owner",
            navigation_items: JSON.stringify([
              "business.dispatcher",
              "business.settings",
            ]),
            capabilities: JSON.stringify([
              "business.view_dispatcher_feed",
              "business.manage_notification_settings",
            ]),
            is_protected: 0,
            is_admin_protected: 0,
            created_at: "2026-08-10T00:00:00.000Z",
            usage_count: 2,
          },
        ], []];
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).setPositionNavigationAccess({
    navigationItem: "business.settings",
    positionIds: ["position-director", "position-manager"],
    enabled: true,
  }, {
    userId: "root-admin-user",
    isDevRootAdmin: false,
  });

  assert.equal(didCommit, true);
  assert.deepEqual(result, {
    navigationItem: "business.settings",
    enabled: true,
    positions: [
      { id: "position-director", displayName: "Генеральный директор" },
    ],
  });
  assert.deepEqual(queries[0]?.params, ["root-admin-user"]);
  assert.match(
    queries.find((query) =>
      query.sql.startsWith("select positions.id, positions.display_name")
    )?.sql ?? "",
    /order by positions\.id for update$/u,
  );
  assert.deepEqual(
    queries.find((query) =>
      query.sql.startsWith("update account_positions set navigation_items")
    )?.params,
    [
      JSON.stringify(["business.overview", "business.settings"]),
      JSON.stringify([
        "business.view_all_statistics",
        "business.view_notifications",
        "business.view_dispatcher_feed",
        "business.manage_notification_settings",
      ]),
      "position-director",
    ],
  );
  assert.equal(
    queries.some((query) =>
      query.sql.startsWith("update account_accesses accesses") &&
      query.params?.at(-1) === "position-director"
    ),
    true,
  );
  assert.equal(
    queries.some((query) =>
      query.sql.startsWith("delete sessions from auth_sessions sessions") &&
      query.params?.at(-1) === "position-director"
    ),
    true,
  );
});

test("setPositionNavigationAccess clears the last working tab of an ordinary position", async () => {
  const updates: unknown[][] = [];
  let didCommit = false;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "renamed-root", is_root_admin: 1, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "position-only-settings",
          display_name: "Главный бухгалтер",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["business.settings"]),
          capabilities: JSON.stringify([
            "business.manage_notification_settings",
          ]),
          is_protected: 0,
          is_admin_protected: 0,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_positions")) {
        updates.push(params ?? []);
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const change = await createAccountsRepository(pool)
    .setPositionNavigationAccess({
      navigationItem: "business.settings",
      positionIds: ["position-only-settings"],
      enabled: false,
    }, {
      userId: "root-admin-user",
      isDevRootAdmin: false,
    });

  assert.deepEqual(change?.positions, [
    { id: "position-only-settings", displayName: "Главный бухгалтер" },
  ]);
  assert.deepEqual(updates, [[
    JSON.stringify([]),
    JSON.stringify([]),
    "position-only-settings",
  ]]);
  assert.equal(didCommit, true);
});

test("setPositionNavigationAccess preserves warehouse review assignment across a disabled tab", async () => {
  let navigationItems = ["business.laboratory_results"];
  let capabilities = ["business.review_raw_material_warehouse"];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "renamed-root", is_root_admin: 1, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "warehouse-keeper",
          display_name: "Кладовщик",
          account_type: "business_owner",
          navigation_items: JSON.stringify(navigationItems),
          capabilities: JSON.stringify(capabilities),
          is_protected: 0,
          is_admin_protected: 0,
          can_review_raw_material_warehouse: 1,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_positions set navigation_items")) {
        navigationItems = JSON.parse(String(params?.[0]));
        capabilities = JSON.parse(String(params?.[1]));
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;
  const repository = createAccountsRepository(pool);
  const actor = {
    userId: "root-admin-user",
    isDevRootAdmin: false,
  };

  await repository.setPositionNavigationAccess({
    navigationItem: "business.laboratory_results",
    positionIds: ["warehouse-keeper"],
    enabled: false,
  }, actor);
  assert.deepEqual(navigationItems, []);
  assert.deepEqual(capabilities, []);

  await repository.setPositionNavigationAccess({
    navigationItem: "business.laboratory_results",
    positionIds: ["warehouse-keeper"],
    enabled: true,
  }, actor);
  assert.deepEqual(navigationItems, ["business.laboratory_results"]);
  assert.deepEqual(capabilities, ["business.review_raw_material_warehouse"]);
});

test("setPositionNavigationAccess lets synthetic dev admin clear an admin-rights position", async () => {
  let didUpdate = false;
  let didCommit = false;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        throw new Error("Synthetic dev admin must not require an app_users row.");
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "position-admin-rights",
          display_name: "Администратор подразделения",
          account_type: "business_owner",
          navigation_items: JSON.stringify([
            "business.overview",
            "admin.accounts",
          ]),
          capabilities: JSON.stringify([
            "business.view_all_statistics",
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
          ]),
          is_protected: 0,
          is_admin_protected: 1,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_positions")) {
        didUpdate = true;
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).setPositionNavigationAccess({
    navigationItem: "business.overview",
    positionIds: ["position-admin-rights"],
    enabled: false,
  }, {
    userId: "dev-user-admin",
    isDevRootAdmin: true,
  });

  assert.equal(didUpdate, true);
  assert.equal(didCommit, true);
  assert.deepEqual(result?.positions, [{
    id: "position-admin-rights",
    displayName: "Администратор подразделения",
  }]);
});

test("setPositionNavigationAccess trusts the server console without an app_users row", async () => {
  const writes: string[] = [];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        throw new Error("The server console is not an account and must not be looked up.");
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "position-manager",
          display_name: "Руководитель",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["business.settings"]),
          capabilities: JSON.stringify(["business.manage_notification_settings"]),
          is_protected: 0,
          is_admin_protected: 0,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (!normalized.startsWith("select")) {
        writes.push(normalized.split(" ").slice(0, 3).join(" "));
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).setPositionNavigationAccess({
    navigationItem: "business.manager_initiatives",
    positionIds: ["position-manager"],
    enabled: true,
    accessLevel: "participant",
  }, {
    userId: "system-server-console",
    isDevRootAdmin: false,
    isServerConsole: true,
  });

  assert.deepEqual(result?.positions, [{ id: "position-manager", displayName: "Руководитель" }]);
  assert.equal(result?.accessLevel, "participant");
  // The same writes as on the site: the position, its accesses and the revoked sessions.
  assert.ok(writes.includes("update account_positions set"));
  assert.ok(writes.includes("update account_accesses accesses"));
  assert.ok(writes.some((write) => write.startsWith("delete sessions from")));
});

test("setPositionNavigationAccess rechecks the original admin under lock", async () => {
  let didReadPositions = false;
  let didRollback = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() { didRollback = true; },
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "admin", is_root_admin: 0, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        didReadPositions = true;
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).setPositionNavigationAccess({
      navigationItem: "business.settings",
      positionIds: ["position-manager"],
      enabled: true,
    }, {
      userId: "delegated-user",
      isDevRootAdmin: false,
    }),
    RootAdminMutationRequiredError,
  );

  assert.equal(didReadPositions, false);
  assert.equal(didRollback, true);
});

const rootActor = { userId: "root-user", isDevRootAdmin: true };

test("setPositionAdminNavigation atomically grants the chosen admin sections and revokes linked sessions", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  let didCommit = false;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });
      if (normalized.startsWith("select id, display_name, account_type, navigation_items")) {
        return [[{
          id: "position-selected",
          display_name: "Выбранная должность",
          account_type: "business_owner",
          is_admin_protected: 0,
          admin_navigation_items: JSON.stringify([]),
          navigation_items: JSON.stringify(["business.overview"]),
          capabilities: JSON.stringify([
            "business.view_all_statistics",
            "business.view_notifications",
            "business.view_dispatcher_feed",
          ]),
        }], []];
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).setPositionAdminNavigation({
    id: "position-selected",
    adminNavigationItems: ["admin.database", "admin.accounts"],
  }, rootActor);

  assert.deepEqual(result, {
    id: "position-selected",
    displayName: "Выбранная должность",
    adminNavigationItems: ["admin.accounts", "admin.database"],
    previousAdminNavigationItems: [],
  });
  assert.equal(didCommit, true);
  assert.match(queries[0]?.sql ?? "", /for update$/u);
  assert.deepEqual(
    queries.find((query) =>
      query.sql.startsWith("update account_positions set admin_navigation_items")
    )?.params,
    [
      JSON.stringify(["admin.accounts", "admin.database"]),
      1,
      JSON.stringify(["business.overview", "admin.accounts", "admin.database"]),
      JSON.stringify([
        "business.view_all_statistics",
        "business.view_notifications",
        "business.view_dispatcher_feed",
        "platform.manage_users",
        "platform.manage_access",
        "platform.manage_table_layouts",
        "platform.manage_incident_locations",
        "platform.manage_dispatcher_equipment",
        "platform.manage_warehouse_1c_brand_matches",
        "platform.manage_analytics_database",
      ]),
      "position-selected",
    ],
  );
  assert.equal(
    queries.some((query) =>
      query.sql.startsWith("update account_accesses accesses") &&
      query.sql.includes("where accesses.position_code = ?")
    ),
    true,
  );
  assert.equal(
    queries.some((query) =>
      query.sql.startsWith("delete sessions from auth_sessions sessions")
    ),
    true,
  );
});

test("setPositionAdminNavigation re-checks the root admin under lock and rolls back otherwise", async () => {
  let didReadPosition = false;
  let didRollback = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() { didRollback = true; },
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ is_root_admin: 0, status: "active" }], []];
      }
      didReadPosition = true;
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).setPositionAdminNavigation(
      { id: "position-selected", adminNavigationItems: ["admin.database"] },
      { userId: "delegated-user", isDevRootAdmin: false },
    ),
    RootAdminMutationRequiredError,
  );
  assert.equal(didReadPosition, false);
  assert.equal(didRollback, true);
});

test("setPositionAdminNavigation never changes the system administrator position", async () => {
  const updates: string[] = [];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select id, display_name, account_type, navigation_items")) {
        return [[{
          id: "administrator",
          display_name: "Администратор",
          account_type: "admin",
          is_admin_protected: 1,
          admin_navigation_items: JSON.stringify(["admin.accounts"]),
          navigation_items: JSON.stringify(["admin.accounts", "admin.database"]),
          capabilities: JSON.stringify(["platform.manage_users"]),
        }], []];
      }
      if (normalized.startsWith("update")) updates.push(normalized);
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).setPositionAdminNavigation(
      { id: "administrator", adminNavigationItems: [] },
      rootActor,
    ),
    AdministratorPositionProtectionError,
  );
  assert.deepEqual(updates, []);
});

test("setPositionAdminNavigation removes every section from a position without working tabs", async () => {
  const updates: unknown[][] = [];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select id, display_name, account_type, navigation_items")) {
        return [[{
          id: "delegated_administrator",
          display_name: "Делегированный администратор сайта",
          account_type: "business_owner",
          is_admin_protected: 1,
          admin_navigation_items: JSON.stringify(["admin.accounts"]),
          navigation_items: JSON.stringify(["admin.accounts"]),
          capabilities: JSON.stringify([
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
          ]),
        }], []];
      }
      if (normalized.startsWith("update account_positions")) {
        updates.push(params ?? []);
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).setPositionAdminNavigation({
    id: "delegated_administrator",
    adminNavigationItems: [],
  }, rootActor);

  assert.deepEqual(result?.previousAdminNavigationItems, ["admin.accounts"]);
  assert.deepEqual(updates, [[
    JSON.stringify([]),
    0,
    JSON.stringify([]),
    JSON.stringify([]),
    "delegated_administrator",
  ]]);
});

test("createPosition appends a new position after the current order", async () => {
  let insertSql = "";
  const pool = {
    async query(sql: string) {
      insertSql = sql.replace(/\s+/g, " ").trim();
      return [[], []];
    },
  } as unknown as DatabasePool;

  await createAccountsRepository(pool, {
    createId: () => "chief-engineer",
  }).createPosition({
    displayName: "Главный инженер",
    navigationItems: ["business.overview"],
    capabilities: ["business.view_all_statistics"],
  });

  assert.match(
    insertSql,
    /coalesce\(max\(sort_order\), -1\) \+ 1 from account_positions/u,
  );
});

test("updatePosition preserves the technical account type and refreshes linked sessions", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  let didCommit = false;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });
      if (normalized.includes("from account_positions positions where positions.id")) {
        return [[{
          id: "position-manager",
          display_name: "Руководитель участка",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["business.overview"]),
          capabilities: JSON.stringify(["business.view_all_statistics"]),
          is_protected: 0,
          created_at: "2026-07-12T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("select accesses.id as access_id")) {
        return [[{
          access_id: "access-manager",
          user_id: "user-manager",
        }], []];
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;
  const repository = createAccountsRepository(pool);

  const result = await repository.updatePosition({
    id: "position-manager",
    displayName: "Диспетчер участка",
    navigationItems: ["business.dispatcher_form", "business.railway_wagons", "business.board_assignments"],
    capabilities: ["business.submit_dispatcher_forms", "business.view_dispatcher_feed",
      "business.view_railway_wagons", "business.manage_railway_wagon_orders",
      "business.manage_railway_wagon_carriage", "business.view_board_assignments",
      "business.create_board_assignments"],
  });

  assert.equal(didCommit, true);
  assert.equal(result?.accountType, "business_owner");
  assert.deepEqual(result?.railwayWagonAccess, ["sales", "carrier"]);
  assert.equal(result?.boardAssignmentAccess, "create");
  assert.ok(result?.capabilities.includes("business.manage_railway_wagon_orders"));
  assert.ok(result?.capabilities.includes("business.manage_railway_wagon_carriage"));
  assert.ok(queries.some(({ sql }) => sql.startsWith("delete sessions from auth_sessions")));
  const accessUpdate = queries.find(({ sql }) => sql.startsWith("update account_accesses accesses"));
  assert.deepEqual(JSON.parse(String(accessUpdate?.params?.[1])), result?.capabilities);
  assert.equal(
    queries.some((query) => query.sql.startsWith("update account_accesses set account_type")),
    false,
  );
  assert.deepEqual(
    queries.find((query) => query.sql.startsWith("update account_positions set display_name"))?.params?.slice(0, 1),
    ["Диспетчер участка"],
  );
});

test("updatePosition rejects a protected position for a delegated manager inside the lock", async () => {
  let didUpdate = false;
  let didRollback = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() { didRollback = true; },
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.includes("from account_positions positions where positions.id")) {
        return [[{
          id: "position-protected",
          display_name: "Защищённая должность",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["business.overview"]),
          capabilities: JSON.stringify(["business.view_all_statistics"]),
          is_protected: 0,
          is_admin_protected: 1,
          created_at: "2026-08-07T00:00:00.000Z",
          usage_count: 0,
        }], []];
      }
      if (normalized.startsWith("update account_positions")) didUpdate = true;
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).updatePosition({
      id: "position-protected",
      displayName: "Изменённая должность",
      navigationItems: ["business.overview"],
      capabilities: ["business.view_all_statistics"],
    }, false),
    ProtectedPositionMutationError,
  );
  assert.equal(didUpdate, false);
  assert.equal(didRollback, true);
});

test("updatePosition preserves delegated admin access when original admin edits working tabs", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });
      if (normalized.includes("from account_positions positions where positions.id")) {
        return [[{
          id: "position-admin-manager",
          display_name: "Администратор подразделения",
          account_type: "business_owner",
          navigation_items: JSON.stringify([
            "business.overview",
            "admin.accounts",
          ]),
          capabilities: JSON.stringify([
            "business.view_all_statistics",
            "business.view_notifications",
            "business.view_dispatcher_feed",
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
          ]),
          is_protected: 0,
          is_admin_protected: 1,
          admin_navigation_items: JSON.stringify(["admin.accounts"]),
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).updatePosition({
    id: "position-admin-manager",
    displayName: "Администратор производства",
    navigationItems: ["business.dispatcher"],
    capabilities: ["business.view_dispatcher_feed"],
  }, true);

  const update = queries.find((query) =>
    query.sql.startsWith("update account_positions set display_name")
  );
  assert.deepEqual(update?.params, [
    "Администратор производства",
    JSON.stringify(["business.dispatcher", "admin.accounts"]),
    JSON.stringify([
      "business.view_dispatcher_feed",
      "platform.manage_users",
      "platform.manage_access",
      "platform.manage_table_layouts",
      "platform.manage_incident_locations",
      "platform.manage_dispatcher_equipment",
      "platform.manage_warehouse_1c_brand_matches",
    ]),
    "position-admin-manager",
  ]);
  assert.equal(result?.hasAdminRights, true);
  assert.deepEqual(result?.navigationItems, [
    "business.dispatcher",
    "admin.accounts",
  ]);
});

test("setAccountPosition applies position access and revokes user sessions", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  let didCommit = false;
  let accountReadCount = 0;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });

      if (normalized.startsWith("select accesses.id as access_id, accesses.user_id")) {
        return [[{
          access_id: "access-dispatcher",
          user_id: "user-dispatcher",
        }], []];
      }

      if (normalized.startsWith("select users.status, greatest(")) {
        return [[{ status: "active", is_admin_protected: 0 }], []];
      }

      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "business_owner",
          display_name: "Владелец бизнеса",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["business.overview"]),
          capabilities: JSON.stringify(["business.view_all_statistics"]),
          is_protected: 1,
          created_at: "2026-07-12T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }

      if (normalized.startsWith("select accesses.id as access_id") && normalized.includes("where accesses.id")) {
        const isUpdated = accountReadCount > 0;
        accountReadCount += 1;
        return [[{
          access_id: "access-dispatcher",
          user_id: "user-dispatcher",
          login: "dispatcher-1",
          user_display_name: "Диспетчер Один",
          user_status: "active",
          access_display_name: "Диспетчер Один access",
          account_type: isUpdated ? "business_owner" : "dispatcher",
          position_code: isUpdated ? "business_owner" : "dispatcher",
          position_display_name: isUpdated ? "Владелец бизнеса" : "Диспетчер",
          scope_kind: "organization",
          capabilities: JSON.stringify(isUpdated
            ? ["business.view_all_statistics"]
            : ["business.submit_dispatcher_forms"]),
          navigation_items: JSON.stringify(isUpdated
            ? ["business.overview"]
            : ["business.dispatcher_form"]),
          created_at: "2026-07-10T00:00:00.000Z",
        }], []];
      }

      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;
  const repository = createAccountsRepository(pool);

  const result = await repository.setAccountPosition({
    accessId: "access-dispatcher",
    position: "business_owner",
  });

  assert.equal(didCommit, true);
  assert.equal(result?.previous.position, "dispatcher");
  assert.equal(result?.updated.position, "business_owner");
  assert.deepEqual(
    queries.find((query) =>
      query.sql.startsWith("update account_accesses set account_type"),
    )?.params,
    [
      "business_owner",
      "business_owner",
      JSON.stringify(["business_owner"]),
      "organization",
      JSON.stringify(["business.view_all_statistics"]),
      JSON.stringify(["business.overview"]),
      "access-dispatcher",
    ],
  );
  assert.deepEqual(
    queries.find((query) =>
      query.sql.startsWith("delete from auth_sessions"),
    )?.params,
    ["user-dispatcher"],
  );
});

test("setAccountPosition chooses the highest catalog position regardless of selection order", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  let didCommit = false;
  let accountReadCount = 0;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });

      if (normalized.startsWith("select accesses.id as access_id, accesses.user_id")) {
        return [[{
          access_id: "access-dispatcher",
          user_id: "user-dispatcher",
        }], []];
      }

      if (normalized.startsWith("select users.status, greatest(")) {
        return [[{ status: "active", is_admin_protected: 0 }], []];
      }

      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "dispatcher",
          display_name: "Диспетчер",
          account_type: "dispatcher",
          navigation_items: JSON.stringify(["business.dispatcher_form"]),
          capabilities: JSON.stringify(["business.submit_dispatcher_forms"]),
          is_protected: 0,
          created_at: "2026-07-12T00:00:00.000Z",
          usage_count: 1,
        }, {
          id: "business_owner",
          display_name: "Владелец бизнеса",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["business.overview"]),
          capabilities: JSON.stringify(["business.view_all_statistics"]),
          is_protected: 1,
          created_at: "2026-07-12T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }

      if (normalized.startsWith("select accesses.id as access_id") && normalized.includes("where accesses.id")) {
        const isUpdated = accountReadCount > 0;
        accountReadCount += 1;
        return [[{
          access_id: "access-dispatcher",
          user_id: "user-dispatcher",
          login: "dispatcher-1",
          user_display_name: "Диспетчер Один",
          user_status: "active",
          access_display_name: "Диспетчер Один access",
          account_type: isUpdated ? "business_owner" : "dispatcher",
          position_code: "dispatcher",
          position_codes: JSON.stringify(isUpdated ? ["dispatcher", "business_owner"] : ["dispatcher"]),
          position_display_name: isUpdated ? "Владелец бизнеса" : "Диспетчер",
          scope_kind: "organization",
          capabilities: JSON.stringify(isUpdated
            ? ["business.view_all_statistics"]
            : ["business.submit_dispatcher_forms"]),
          navigation_items: JSON.stringify(isUpdated
            ? ["business.overview"]
            : ["business.dispatcher_form"]),
          created_at: "2026-07-10T00:00:00.000Z",
        }], []];
      }

      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;
  const repository = createAccountsRepository(pool);

  const result = await repository.setAccountPosition({
    accessId: "access-dispatcher",
    position: "business_owner",
    positions: ["business_owner", "dispatcher"],
  });

  assert.equal(didCommit, true);
  assert.equal(result?.previous.position, "dispatcher");
  assert.deepEqual(result?.updated.positions, ["dispatcher", "business_owner"]);
  assert.deepEqual(
    queries.find((query) =>
      query.sql.startsWith("update account_accesses set account_type"),
    )?.params,
    [
      "dispatcher",
      "dispatcher",
      JSON.stringify(["dispatcher", "business_owner"]),
      "organization",
      JSON.stringify(["business.submit_dispatcher_forms", "business.view_all_statistics"]),
      JSON.stringify(["business.dispatcher_form", "business.overview"]),
      "access-dispatcher",
    ],
  );
  assert.deepEqual(
    queries.find((query) =>
      query.sql.startsWith("delete from auth_sessions"),
    )?.params,
    ["user-dispatcher"],
  );
});

test("setAccountPosition rejects a target position with admin rights inside the lock", async () => {
  let didUpdate = false;
  let didRollback = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() { didRollback = true; },
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select accesses.id as access_id, accesses.user_id")) {
        return [[{ access_id: "access-worker", user_id: "user-worker" }], []];
      }
      if (normalized.startsWith("select users.status, greatest(")) {
        return [[{ status: "active", is_admin_protected: 0 }], []];
      }
      if (normalized.startsWith("select accesses.id as access_id")) {
        return [[{
          access_id: "access-worker",
          user_id: "user-worker",
          login: "worker",
          user_display_name: "Работник",
          user_status: "active",
          is_protected: 0,
          access_display_name: "Работник access",
          account_type: "worker",
          position_code: "worker",
          position_display_name: "Работник",
          scope_kind: "organization",
          capabilities: "[]",
          navigation_items: "[]",
          created_at: "2026-08-10T00:00:00.000Z",
        }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "position-admin-manager",
          display_name: "Администратор подразделения",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["admin.accounts"]),
          capabilities: JSON.stringify([
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
          ]),
          is_protected: 0,
          is_admin_protected: 1,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_accesses")) {
        didUpdate = true;
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).setAccountPosition({
      accessId: "access-worker",
      position: "position-admin-manager",
    }),
    ProtectedPositionMutationError,
  );
  assert.equal(didUpdate, false);
  assert.equal(didRollback, true);
});

test("setAccountPosition rejects admin rights in the second selected position inside the lock", async () => {
  let didUpdate = false;
  let didRollback = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() { didRollback = true; },
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select accesses.id as access_id, accesses.user_id")) {
        return [[{ access_id: "access-worker", user_id: "user-worker" }], []];
      }
      if (normalized.startsWith("select users.status, greatest(")) {
        return [[{ status: "active", is_admin_protected: 0 }], []];
      }
      if (normalized.startsWith("select accesses.id as access_id")) {
        return [[{
          access_id: "access-worker",
          user_id: "user-worker",
          login: "worker",
          user_display_name: "Работник",
          user_status: "active",
          is_protected: 0,
          access_display_name: "Работник access",
          account_type: "worker",
          position_code: "worker",
          position_display_name: "Работник",
          scope_kind: "organization",
          capabilities: "[]",
          navigation_items: "[]",
          created_at: "2026-08-10T00:00:00.000Z",
        }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "worker",
          display_name: "Работник",
          account_type: "worker",
          navigation_items: "[]",
          capabilities: "[]",
          is_admin_protected: 0,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }, {
          id: "position-admin-manager",
          display_name: "Администратор подразделения",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["admin.accounts"]),
          capabilities: JSON.stringify([
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
          ]),
          is_protected: 0,
          is_admin_protected: 1,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_accesses")) {
        didUpdate = true;
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).setAccountPosition({
      accessId: "access-worker",
      position: "worker",
      positions: ["worker", "position-admin-manager"],
    }),
    ProtectedPositionMutationError,
  );
  assert.equal(didUpdate, false);
  assert.equal(didRollback, true);
});

test("setAccountPosition keeps the system administrator position exclusive to admin", async () => {
  let didUpdate = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select accesses.id as access_id, accesses.user_id")) {
        return [[{
          access_id: "access-worker",
          user_id: "user-worker",
          login: "worker",
        }], []];
      }
      if (normalized.startsWith("select users.status, greatest(")) {
        return [[{ status: "active", is_admin_protected: 0 }], []];
      }
      if (normalized.startsWith("select protected_positions.is_admin_protected")) {
        return [[], []];
      }
      if (normalized.startsWith("select accesses.id as access_id")) {
        return [[{
          access_id: "access-worker",
          user_id: "user-worker",
          login: "worker",
          user_display_name: "Работник",
          user_status: "active",
          is_protected: 0,
          is_protected_by_admin_rights: 0,
          access_display_name: "Работник access",
          account_type: "worker",
          position_code: "worker",
          position_display_name: "Работник",
          scope_kind: "organization",
          capabilities: "[]",
          navigation_items: "[]",
          created_at: "2026-08-10T00:00:00.000Z",
        }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "administrator",
          display_name: "Администратор",
          account_type: "admin",
          navigation_items: JSON.stringify([
            "admin.accounts",
            "admin.account_preview",
            "admin.database",
            "admin.user_actions",
          ]),
          capabilities: JSON.stringify([
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
            "platform.manage_analytics_database",
          ]),
          is_protected: 1,
          is_admin_protected: 1,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_accesses")) {
        didUpdate = true;
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).setAccountPosition({
      accessId: "access-worker",
      position: "administrator",
    }, true),
    SystemAdministratorPositionAssignmentError,
  );
  assert.equal(didUpdate, false);
});

test("setAccountPosition treats the same locked position set in a different order as a no-op", async () => {
  const queries: string[] = [];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push(normalized);

      if (normalized.startsWith("select accesses.id as access_id, accesses.user_id")) {
        return [[{
          access_id: "access-owner",
          user_id: "user-owner",
        }], []];
      }

      if (normalized.startsWith("select users.status, greatest(")) {
        return [[{ status: "active", is_admin_protected: 0 }], []];
      }

      if (normalized.startsWith("select accesses.id as access_id")) {
        return [[{
          access_id: "access-owner",
          user_id: "user-owner",
          login: "owner-1",
          user_display_name: "Владелец Один",
          user_status: "active",
          access_display_name: "Владелец Один access",
          account_type: "business_owner",
          position_code: "business_owner",
          position_codes: JSON.stringify(["business_owner", "dispatcher"]),
          position_display_name: "Владелец бизнеса",
          scope_kind: "organization",
          capabilities: JSON.stringify(["business.view_all_statistics"]),
          navigation_items: JSON.stringify(["business.overview"]),
          created_at: "2026-07-10T00:00:00.000Z",
        }], []];
      }

      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).setAccountPosition({
    accessId: "access-owner",
    position: "dispatcher",
    positions: ["dispatcher", "business_owner"],
  });

  assert.equal(result?.previous.position, "business_owner");
  assert.equal(result?.updated.position, "business_owner");
  assert.equal(
    queries.some((sql) => sql.startsWith("update account_accesses")),
    false,
  );
  assert.equal(
    queries.some((sql) => sql.startsWith("delete from auth_sessions")),
    false,
  );
});

test("setAccountPosition creates organization scope when an administrator becomes dispatcher", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  let accountReadCount = 0;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });

      if (normalized.startsWith("select accesses.id as access_id, accesses.user_id")) {
        return [[{
          access_id: "access-admin",
          user_id: "user-admin",
        }], []];
      }

      if (normalized.startsWith("select users.status, greatest(")) {
        return [[{ status: "active", is_admin_protected: 0 }], []];
      }

      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "dispatcher",
          display_name: "Диспетчер",
          account_type: "dispatcher",
          navigation_items: JSON.stringify(["business.dispatcher_form"]),
          capabilities: JSON.stringify(["business.submit_dispatcher_forms"]),
          is_protected: 1,
          created_at: "2026-07-12T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }

      if (normalized.startsWith("select accesses.id as access_id") && normalized.includes("where accesses.id")) {
        const isUpdated = accountReadCount > 0;
        accountReadCount += 1;
        return [[{
          access_id: "access-admin",
          user_id: "user-admin",
          login: "dispatcher-new",
          user_display_name: "Новый диспетчер",
          user_status: "active",
          access_display_name: "Новый диспетчер access",
          account_type: isUpdated ? "dispatcher" : "admin",
          position_code: isUpdated ? "dispatcher" : "admin",
          position_display_name: isUpdated ? "Диспетчер" : "Администратор",
          scope_kind: isUpdated ? "organization" : "platform",
          capabilities: JSON.stringify(isUpdated
            ? ["business.submit_dispatcher_forms"]
            : ["platform.manage_access"]),
          navigation_items: JSON.stringify(isUpdated
            ? ["business.dispatcher_form"]
            : ["admin.accounts"]),
          created_at: "2026-07-10T00:00:00.000Z",
        }], []];
      }

      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).setAccountPosition({
    accessId: "access-admin",
    position: "dispatcher",
  });

  assert.deepEqual(result?.updated.scope, { kind: "organization" });
  assert.equal(
    queries.some((query) => query.sql.startsWith("insert into business_accounts")),
    false,
  );
  assert.equal(
    queries.some((query) => query.sql.startsWith("insert into departments")),
    false,
  );
});

test("deletePosition deletes only an unused custom position", async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  let didCommit = false;
  const connection = {
    async beginTransaction() {},
    async commit() { didCommit = true; },
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      queries.push({ sql: normalized, params });
      if (normalized.startsWith("select positions.account_type")) {
        return [[{ account_type: "worker", is_protected: 0, usage_count: 0 }], []];
      }
      return [[], []];
    },
  };
  const pool = { async getConnection() { return connection; } } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).deletePosition("position-unused");

  assert.equal(result, "deleted");
  assert.equal(didCommit, true);
  assert.deepEqual(
    queries.find((query) => query.sql.startsWith("delete from account_positions"))?.params,
    ["position-unused"],
  );
});

test("deletePosition rejects a protected position for a delegated manager inside the lock", async () => {
  let didDelete = false;
  let didRollback = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() { didRollback = true; },
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select positions.account_type")) {
        return [[{
          account_type: "business_owner",
          is_admin_protected: 1,
          usage_count: 0,
        }], []];
      }
      if (normalized.startsWith("delete from account_positions")) didDelete = true;
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).deletePosition("position-protected", false),
    ProtectedPositionMutationError,
  );
  assert.equal(didDelete, false);
  assert.equal(didRollback, true);
});

test("deletePosition deletes an unused program-created non-admin position", async () => {
  let didDelete = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select positions.account_type")) {
        return [[{
          account_type: "business_owner",
          is_protected: 1,
          usage_count: 0,
        }], []];
      }
      if (normalized.startsWith("delete from account_positions")) {
        didDelete = true;
      }
      return [[], []];
    },
  };
  const pool = { async getConnection() { return connection; } } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).deletePosition(
    "board_assignment_reviewer",
  );

  assert.equal(result, "deleted");
  assert.equal(didDelete, true);
});

test("deletePosition keeps the administrator system position", async () => {
  let didDelete = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select positions.account_type")) {
        return [[{ account_type: "admin", is_protected: 1, usage_count: 0 }], []];
      }
      if (normalized.startsWith("delete from account_positions")) {
        didDelete = true;
      }
      return [[], []];
    },
  };
  const pool = { async getConnection() { return connection; } } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).deletePosition("administrator");

  assert.equal(result, "protected");
  assert.equal(didDelete, false);
});

test("deletePosition keeps an assigned program-created position", async () => {
  let didDelete = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select positions.account_type")) {
        return [[{
          account_type: "business_owner",
          is_protected: 1,
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("delete from account_positions")) {
        didDelete = true;
      }
      return [[], []];
    },
  };
  const pool = { async getConnection() { return connection; } } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).deletePosition(
    "board_assignment_reviewer",
  );

  assert.equal(result, "in_use");
  assert.equal(didDelete, false);
});

test("deletePosition keeps a position assigned to accounts", async () => {
  let didDelete = false;
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select positions.account_type")) {
        return [[{ account_type: "worker", is_protected: 0, usage_count: 2 }], []];
      }
      if (normalized.startsWith("delete from account_positions")) didDelete = true;
      return [[], []];
    },
  };
  const pool = { async getConnection() { return connection; } } as unknown as DatabasePool;

  const result = await createAccountsRepository(pool).deletePosition("position-used");

  assert.equal(result, "in_use");
  assert.equal(didDelete, false);
});

test("createAccount generates worker ids and commits all rows together", async () => {
  const ids = ["worker-user-id", "worker-access-id"];
  const database = buildFakeDatabase({
    accountRow: {
      access_id: "worker-access-id",
      user_id: "worker-user-id",
      login: "worker-1",
      user_display_name: "Работник Один",
      email: "worker@example.com",
      max_user_id: "101",
      user_status: "active",
      is_protected: 0,
      access_display_name: "Работник Один access",
      account_type: "worker",
      scope_kind: "organization",
      capabilities: JSON.stringify(["business.submit_forms"]),
      created_at: "2026-07-11T00:00:00.000Z",
    },
  });
  const repository = createAccountsRepository(database.pool, {
    createId: () => {
      const id = ids.shift();

      if (id === undefined) {
        throw new Error("Unexpected ID request.");
      }

      return id;
    },
  });

  const account = await repository.createAccount({
    login: "worker-1",
    password: "supersecret1",
    displayName: "Работник Один",
    email: "worker@example.com",
    maxUserId: "101",
    accountType: "worker",
    capabilities: ["business.submit_forms"],
  });

  assert.equal(database.didBegin, true);
  assert.equal(database.didCommit, true);
  assert.equal(database.didRollback, false);
  assert.equal(database.didRelease, true);
  assert.equal(ids.length, 0);
  assert.deepEqual(account.scope, { kind: "organization" });
  assert.equal(account.email, "worker@example.com");
  assert.equal(account.maxUserId, "101");
  const userInsert = database.queries.find((query) =>
    query.sql.includes("insert into app_users"),
  );
  const accessInsert = database.queries.find((query) =>
    query.sql.includes("insert into account_accesses"),
  );

  assert.deepEqual(userInsert?.params, [
    "worker-user-id",
    "worker-1",
    "Работник Один",
    "worker@example.com",
    "101",
  ]);
  assert.equal(userInsert?.sql.includes("on duplicate key update"), false);
  assert.deepEqual(accessInsert?.params?.slice(0, 6), [
    "worker-access-id",
    "worker-user-id",
    "worker",
    "worker",
    JSON.stringify(["worker"]),
    "Работник Один access",
  ]);
  assert.equal(accessInsert?.params?.[6], "organization");
  assert.equal(accessInsert?.sql.includes("on duplicate key update"), false);
});

test("createAccount rejects an existing login before changing related rows", async () => {
  let didCreateId = false;
  const database = buildFakeDatabase({ existingUserId: "existing-user" });
  const repository = createAccountsRepository(database.pool, {
    createId: () => {
      didCreateId = true;
      return "unused";
    },
  });

  await assert.rejects(
    repository.createAccount({
      login: "shared-login",
      password: "supersecret1",
      displayName: "Другой пользователь",
      accountType: "dispatcher",
      capabilities: ["business.submit_dispatcher_forms"],
    }),
    AccountLoginAlreadyExistsError,
  );

  assert.equal(didCreateId, false);
  assert.equal(database.didCommit, false);
  assert.equal(database.didRollback, true);
  assert.equal(database.didRelease, true);
  assert.equal(
    database.queries.some((query) => query.sql.includes("insert into")),
    false,
  );
});

test("createAccount rejects a position with admin rights inside the lock", async () => {
  let didInsert = false;
  const ids = ["new-user", "new-access"];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select id from app_users")) {
        return [[], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "position-admin-manager",
          display_name: "Администратор подразделения",
          account_type: "business_owner",
          navigation_items: JSON.stringify(["admin.accounts"]),
          capabilities: JSON.stringify([
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
          ]),
          is_protected: 0,
          is_admin_protected: 1,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 0,
        }], []];
      }
      if (normalized.startsWith("insert into")) {
        didInsert = true;
      }
      if (normalized.startsWith("select accesses.id as access_id")) {
        return [[{
          access_id: "new-access",
          user_id: "new-user",
          login: "new-admin",
          user_display_name: "Новый администратор",
          user_status: "active",
          is_protected: 1,
          access_display_name: "Новый администратор access",
          account_type: "business_owner",
          position_code: "position-admin-manager",
          position_display_name: "Администратор подразделения",
          scope_kind: "organization",
          capabilities: JSON.stringify([
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
          ]),
          navigation_items: JSON.stringify(["admin.accounts"]),
          created_at: "2026-08-10T00:00:00.000Z",
        }], []];
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool, {
      createId: () => ids.shift() ?? "unexpected-id",
    }).createAccount({
      login: "admin",
      password: "supersecret1",
      displayName: "Новый администратор",
      accountType: "business_owner",
      position: "position-admin-manager",
      capabilities: ["platform.manage_users", "platform.manage_access"],
      navigationItems: ["admin.accounts"],
    }),
    ProtectedPositionMutationError,
  );
  assert.equal(didInsert, false);
});

test("createAccount cannot gain the system administrator position just by choosing login admin", async () => {
  let didInsert = false;
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select id from app_users")) {
        return [[], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "administrator",
          display_name: "Администратор",
          account_type: "admin",
          navigation_items: JSON.stringify([
            "admin.accounts",
            "admin.account_preview",
            "admin.database",
            "admin.user_actions",
          ]),
          capabilities: JSON.stringify([
            "platform.manage_users",
            "platform.manage_access",
            "platform.manage_table_layouts",
            "platform.manage_incident_locations",
            "platform.manage_dispatcher_equipment",
            "platform.manage_warehouse_1c_brand_matches",
            "platform.manage_analytics_database",
          ]),
          is_protected: 1,
          is_admin_protected: 1,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("insert into")) {
        didInsert = true;
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await assert.rejects(
    createAccountsRepository(pool).createAccount({
      login: "admin",
      password: "supersecret1",
      displayName: "Новый администратор",
      accountType: "admin",
      position: "administrator",
      capabilities: ["platform.manage_users", "platform.manage_access"],
      navigationItems: ["admin.accounts"],
    }, true),
    SystemAdministratorPositionAssignmentError,
  );
  assert.equal(didInsert, false);
});

test("createAccount rolls back partial provisioning when a write fails", async () => {
  const ids = ["owner-user-id"];
  const database = buildFakeDatabase({ failOn: "auth_password_credentials" });
  const repository = createAccountsRepository(database.pool, {
    createId: () => ids.shift() ?? "unexpected-id",
  });

  await assert.rejects(
    repository.createAccount({
      login: "owner-1",
      password: "supersecret1",
      displayName: "Владелец Один",
      accountType: "business_owner",
      capabilities: ["business.view_all_statistics"],
    }),
    /simulated database failure/,
  );

  assert.equal(database.didCommit, false);
  assert.equal(database.didRollback, true);
  assert.equal(database.didRelease, true);
  assert.equal(
    database.queries.some((query) =>
      query.sql.includes("insert into business_accounts"),
    ),
    false,
  );
  assert.equal(
    database.queries.some((query) => query.sql.includes("insert into app_users")),
    true,
  );
});

test("setAccountLoginEnabled suspends login and deletes existing sessions", async () => {
  const database = buildFakeDatabase({ userStatus: "active" });
  const repository = createAccountsRepository(database.pool);

  const result = await repository.setAccountLoginEnabled({
    userId: "dispatcher-user-id",
    isEnabled: false,
  });

  assert.deepEqual(result, {
    userId: "dispatcher-user-id",
    userStatus: "suspended",
  });
  assert.equal(database.didBegin, true);
  assert.equal(database.didCommit, true);
  assert.equal(database.didRollback, false);
  assert.equal(database.didRelease, true);
  assert.deepEqual(
    database.queries.find((query) =>
      query.sql.startsWith("update app_users set status"),
    )?.params,
    ["suspended", "dispatcher-user-id"],
  );
  assert.deepEqual(
    database.queries.find((query) =>
      query.sql.startsWith("delete from auth_sessions"),
    )?.params,
    ["dispatcher-user-id"],
  );
});

test("setAccountLoginEnabled locks and rejects an account protected by admin rights", async () => {
  const database = buildFakeDatabase({
    userStatus: "active",
    hasAdminRightsAccess: true,
  });
  const repository = createAccountsRepository(database.pool);

  await assert.rejects(
    repository.setAccountLoginEnabled({
      userId: "protected-user-id",
      isEnabled: false,
    }),
    ProtectedAccountMutationError,
  );

  assert.equal(database.didCommit, false);
  assert.equal(database.didRollback, true);
  assert.match(
    database.queries[1]?.sql ?? "",
    /select protected_positions\.is_admin_protected.*protected_accesses\.is_active = 1.*for update/u,
  );
  assert.equal(
    database.queries.some((query) =>
      query.sql.startsWith("update app_users set status"),
    ),
    false,
  );
});

test("setAccountLoginEnabled lets original admin change a protected account", async () => {
  const database = buildFakeDatabase({
    userStatus: "active",
    isProtected: true,
  });
  const repository = createAccountsRepository(database.pool);

  const result = await repository.setAccountLoginEnabled(
    { userId: "protected-user-id", isEnabled: false },
    true,
  );

  assert.deepEqual(result, {
    userId: "protected-user-id",
    userStatus: "suspended",
  });
  assert.equal(database.didCommit, true);
});

test("deleteAccount archives identity, disables accesses, and revokes sessions", async () => {
  const database = buildFakeDatabase({ userStatus: "active" });
  const repository = createAccountsRepository(database.pool);

  const result = await repository.deleteAccount("worker-user-id");

  assert.equal(result, true);
  assert.equal(database.didCommit, true);
  assert.deepEqual(
    database.queries.find((query) => query.sql.startsWith("update app_users set status = 'archived'"))?.params,
    ["worker-user-id"],
  );
  assert.deepEqual(
    database.queries.find((query) => query.sql.startsWith("update account_accesses set is_active = 0"))?.params,
    ["worker-user-id"],
  );
  assert.deepEqual(
    database.queries.find((query) => query.sql.startsWith("delete from auth_sessions"))?.params,
    ["worker-user-id"],
  );
});

test("setAccountLoginEnabled enables login without reviving old sessions", async () => {
  const database = buildFakeDatabase({ userStatus: "suspended" });
  const repository = createAccountsRepository(database.pool);

  const result = await repository.setAccountLoginEnabled({
    userId: "dispatcher-user-id",
    isEnabled: true,
  });

  assert.deepEqual(result, {
    userId: "dispatcher-user-id",
    userStatus: "active",
  });
  assert.deepEqual(
    database.queries.find((query) =>
      query.sql.startsWith("update app_users set status"),
    )?.params,
    ["active", "dispatcher-user-id"],
  );
  assert.equal(
    database.queries.some((query) =>
      query.sql.startsWith("delete from auth_sessions"),
    ),
    false,
  );
});

test("setAccountLoginEnabled returns undefined for a missing user", async () => {
  const database = buildFakeDatabase();
  const repository = createAccountsRepository(database.pool);

  const result = await repository.setAccountLoginEnabled({
    userId: "missing-user-id",
    isEnabled: false,
  });

  assert.equal(result, undefined);
  assert.equal(database.didCommit, false);
  assert.equal(database.didRollback, true);
  assert.equal(database.didRelease, true);
  assert.equal(
    database.queries.some((query) =>
      query.sql.startsWith("update app_users set status"),
    ),
    false,
  );
});

test("setAccountLoginEnabled rejects archived users without changing them", async () => {
  const database = buildFakeDatabase({ userStatus: "archived" });
  const repository = createAccountsRepository(database.pool);

  await assert.rejects(
    repository.setAccountLoginEnabled({
      userId: "archived-user-id",
      isEnabled: true,
    }),
    ArchivedAccountLoginStatusError,
  );

  assert.equal(database.didCommit, false);
  assert.equal(database.didRollback, true);
  assert.equal(database.didRelease, true);
  assert.equal(
    database.queries.some((query) =>
      query.sql.startsWith("update app_users set status"),
    ),
    false,
  );
});

test("setAccountLoginEnabled rolls back when session revocation fails", async () => {
  const database = buildFakeDatabase({
    userStatus: "active",
    failOn: "delete from auth_sessions",
  });
  const repository = createAccountsRepository(database.pool);

  await assert.rejects(
    repository.setAccountLoginEnabled({
      userId: "dispatcher-user-id",
      isEnabled: false,
    }),
    /simulated database failure/,
  );

  assert.equal(database.didCommit, false);
  assert.equal(database.didRollback, true);
  assert.equal(database.didRelease, true);
});

type FakeAccountRow = {
  access_id: string;
  user_id: string;
  login: string;
  user_display_name: string;
  email?: string | null;
  max_user_id?: string | null;
  user_status: string;
  is_protected: number | boolean;
  access_display_name: string;
  account_type: string;
  scope_kind: string;
  capabilities: unknown;
  created_at: string;
};

function buildFakeDatabase({
  existingUserId,
  accountRow,
  failOn,
  isProtected = false,
  hasAdminRightsAccess = false,
  userStatus,
}: {
  existingUserId?: string;
  accountRow?: FakeAccountRow;
  failOn?: string;
  isProtected?: boolean;
  hasAdminRightsAccess?: boolean;
  userStatus?: string;
} = {}) {
  const state = {
    didBegin: false,
    didCommit: false,
    didRollback: false,
    didRelease: false,
    queries: [] as Array<{ sql: string; params?: unknown[] }>,
  };
  const connection = {
    async beginTransaction() {
      state.didBegin = true;
    },
    async commit() {
      state.didCommit = true;
    },
    async rollback() {
      state.didRollback = true;
    },
    release() {
      state.didRelease = true;
    },
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();

      state.queries.push({ sql: normalized, params });

      if (failOn !== undefined && normalized.includes(failOn)) {
        throw new Error("simulated database failure");
      }

      if (normalized.startsWith("select id from app_users")) {
        return [existingUserId === undefined ? [] : [{ id: existingUserId }], []];
      }

      if (normalized.startsWith("select positions.id, positions.display_name")) {
        const positionId = String(params?.[0] ?? "worker");
        const accountType =
          positionId === "business_owner" ? "business_owner" :
            positionId === "dispatcher" ? "dispatcher" : "worker";
        const navigationItems =
          accountType === "business_owner" ? ["business.overview"] :
            accountType === "dispatcher" ? ["business.dispatcher_form"] : [];
        const capabilities =
          accountType === "business_owner" ? ["business.view_all_statistics"] :
            accountType === "dispatcher"
              ? ["business.submit_dispatcher_forms"]
              : ["business.submit_forms"];
        return [[{
          id: positionId,
          display_name: positionId,
          account_type: accountType,
          navigation_items: JSON.stringify(navigationItems),
          capabilities: JSON.stringify(capabilities),
          is_protected: 0,
          is_admin_protected: 0,
          created_at: "2026-08-10T00:00:00.000Z",
          usage_count: 0,
        }], []];
      }

      if (
        normalized.startsWith("select status, is_admin_protected from app_users") ||
        normalized.startsWith("select users.status, greatest(")
      ) {
        return [
          userStatus === undefined
            ? []
            : [{ status: userStatus, is_admin_protected: isProtected ? 1 : 0 }],
          [],
        ];
      }

      if (normalized.startsWith("select protected_positions.is_admin_protected")) {
        return [
          hasAdminRightsAccess ? [{ is_admin_protected: 1 }] : [],
          [],
        ];
      }

      if (
        normalized.startsWith("select accesses.id as access_id") &&
        accountRow !== undefined
      ) {
        return [[accountRow], []];
      }

      return [[], []];
    },
  };
  const pool = {
    async getConnection() {
      return connection;
    },
  } as unknown as DatabasePool;

  return {
    pool,
    get didBegin() {
      return state.didBegin;
    },
    get didCommit() {
      return state.didCommit;
    },
    get didRollback() {
      return state.didRollback;
    },
    get didRelease() {
      return state.didRelease;
    },
    queries: state.queries,
  };
}

test("setPositionNavigationAccess keeps combined railway roles and board access when another tab is toggled", async () => {
  let navigationItems = [
    "business.railway_wagons",
    "business.laboratory_results",
    "business.board_assignments",
  ];
  let capabilities = [
    "business.view_railway_wagons",
    "business.manage_railway_wagon_carriage",
    "business.manage_laboratory_results",
    "business.manage_railway_wagon_orders",
    "business.view_board_assignments",
    "business.create_board_assignments",
  ];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "renamed-root", is_root_admin: 1, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "railway-carrier",
          display_name: "Сотрудник по работе с РЖД",
          account_type: "business_owner",
          navigation_items: JSON.stringify(navigationItems),
          capabilities: JSON.stringify(capabilities),
          is_protected: 0,
          is_admin_protected: 0,
          can_review_raw_material_warehouse: 0,
          created_at: "2026-09-07T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_positions set navigation_items")) {
        navigationItems = JSON.parse(String(params?.[0]));
        capabilities = JSON.parse(String(params?.[1]));
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;
  const repository = createAccountsRepository(pool);
  const actor = {
    userId: "root-admin-user",
    isDevRootAdmin: false,
  };

  await repository.setPositionNavigationAccess({
    navigationItem: "business.laboratory_results",
    positionIds: ["railway-carrier"],
    enabled: false,
  }, actor);

  assert.deepEqual(navigationItems, ["business.railway_wagons", "business.board_assignments"]);
  assert.ok(capabilities.includes("business.manage_railway_wagon_carriage"));
  assert.ok(capabilities.includes("business.manage_railway_wagon_orders"));
  assert.ok(capabilities.includes("business.create_board_assignments"));
  assert.ok(!capabilities.includes("business.manage_laboratory_results"));

  await repository.setPositionNavigationAccess({
    navigationItem: "business.railway_wagons", positionIds: ["railway-carrier"], enabled: true,
  }, actor);
  assert.ok(capabilities.includes("business.manage_railway_wagon_carriage"));
  assert.ok(capabilities.includes("business.manage_railway_wagon_orders"));

  await repository.setPositionNavigationAccess({
    navigationItem: "business.railway_wagons", positionIds: ["railway-carrier"], enabled: true,
    accessLevel: ["carrier", "logistics"],
  }, actor);
  assert.ok(!capabilities.includes("business.manage_railway_wagon_orders"));
  assert.ok(capabilities.includes("business.manage_railway_wagon_carriage"));
  assert.ok(capabilities.includes("business.approve_railway_wagon_logistics"));
  assert.ok(capabilities.includes("business.create_board_assignments"));

  await repository.setPositionNavigationAccess({
    navigationItem: "business.railway_wagons", positionIds: ["railway-carrier"], enabled: false,
  }, actor);
  assert.deepEqual(navigationItems, ["business.board_assignments"]);
  assert.deepEqual(capabilities, ["business.view_board_assignments", "business.create_board_assignments"]);
});

test("setPositionNavigationAccess grants the railway tab as view only", async () => {
  let navigationItems = ["business.laboratory_results"];
  let capabilities = ["business.manage_laboratory_results"];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "renamed-root", is_root_admin: 1, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "observer",
          display_name: "Наблюдатель",
          account_type: "business_owner",
          navigation_items: JSON.stringify(navigationItems),
          capabilities: JSON.stringify(capabilities),
          is_protected: 0,
          is_admin_protected: 0,
          can_review_raw_material_warehouse: 0,
          created_at: "2026-09-07T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_positions set navigation_items")) {
        navigationItems = JSON.parse(String(params?.[0]));
        capabilities = JSON.parse(String(params?.[1]));
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;
  const repository = createAccountsRepository(pool);

  await repository.setPositionNavigationAccess({
    navigationItem: "business.railway_wagons",
    positionIds: ["observer"],
    enabled: true,
  }, {
    userId: "root-admin-user",
    isDevRootAdmin: false,
  });

  assert.ok(navigationItems.includes("business.railway_wagons"));
  assert.ok(capabilities.includes("business.view_railway_wagons"));
  assert.ok(!capabilities.some((capability) => (
    capability === "business.manage_railway_wagon_orders" ||
    capability === "business.manage_railway_wagon_carriage" ||
    capability === "business.approve_railway_wagon_logistics" ||
    capability === "business.confirm_railway_wagon_movement"
  )));
});

test("setPositionAdminNavigation keeps combined railway roles when admin sections change", async () => {
  let navigationItems = ["business.railway_wagons"];
  let capabilities = [
    "business.view_railway_wagons",
    "business.manage_railway_wagon_orders",
    "business.manage_railway_wagon_carriage",
  ];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select id, display_name, account_type")) {
        return [[{
          id: "sales-manager",
          display_name: "Менеджер по продажам",
          account_type: "business_owner",
          navigation_items: JSON.stringify(navigationItems),
          capabilities: JSON.stringify(capabilities),
          is_admin_protected: 0,
          can_review_raw_material_warehouse: 0,
        }], []];
      }
      if (normalized.startsWith("update account_positions set admin_navigation_items")) {
        navigationItems = JSON.parse(String(params?.[2]));
        capabilities = JSON.parse(String(params?.[3]));
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await createAccountsRepository(pool).setPositionAdminNavigation({
    id: "sales-manager",
    adminNavigationItems: ["admin.accounts"],
  }, rootActor);

  assert.ok(navigationItems.includes("business.railway_wagons"));
  assert.ok(capabilities.includes("business.manage_railway_wagon_orders"));
  assert.ok(capabilities.includes("business.manage_railway_wagon_carriage"));
});

test("setPositionNavigationAccess assigns the level of an already granted tab", async () => {
  let navigationItems = ["business.railway_wagons"];
  let capabilities = ["business.view_railway_wagons"];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "renamed-root", is_root_admin: 1, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "railway-logistics",
          display_name: "Директор по логистике",
          account_type: "business_owner",
          navigation_items: JSON.stringify(navigationItems),
          capabilities: JSON.stringify(capabilities),
          is_protected: 0,
          is_admin_protected: 0,
          can_review_raw_material_warehouse: 0,
          created_at: "2026-09-07T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_positions set navigation_items")) {
        navigationItems = JSON.parse(String(params?.[0]));
        capabilities = JSON.parse(String(params?.[1]));
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  const change = await createAccountsRepository(pool)
    .setPositionNavigationAccess({
      navigationItem: "business.railway_wagons",
      positionIds: ["railway-logistics"],
      enabled: true,
      accessLevel: "logistics",
    }, {
      userId: "root-admin-user",
      isDevRootAdmin: false,
    });

  // Список вкладок не изменился, поэтому запись обязана опираться на capability.
  assert.deepEqual(navigationItems, ["business.railway_wagons"]);
  assert.ok(capabilities.includes("business.approve_railway_wagon_logistics"));
  assert.deepEqual(change?.positions, [
    { id: "railway-logistics", displayName: "Директор по логистике" },
  ]);
  assert.equal(change?.accessLevel, "logistics");
});

test("setPositionNavigationAccess replaces the previously assigned level", async () => {
  let navigationItems = ["business.board_assignments"];
  let capabilities = [
    "business.view_board_assignments",
    "business.execute_board_assignments",
  ];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "renamed-root", is_root_admin: 1, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name")) {
        return [[{
          id: "board-member",
          display_name: "Член совета директоров",
          account_type: "business_owner",
          navigation_items: JSON.stringify(navigationItems),
          capabilities: JSON.stringify(capabilities),
          is_protected: 0,
          is_admin_protected: 0,
          can_review_raw_material_warehouse: 0,
          created_at: "2026-09-07T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_positions set navigation_items")) {
        navigationItems = JSON.parse(String(params?.[0]));
        capabilities = JSON.parse(String(params?.[1]));
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;

  await createAccountsRepository(pool).setPositionNavigationAccess({
    navigationItem: "business.board_assignments",
    positionIds: ["board-member"],
    enabled: true,
    accessLevel: "review",
  }, {
    userId: "root-admin-user",
    isDevRootAdmin: false,
  });

  assert.ok(capabilities.includes("business.review_board_assignments"));
  assert.ok(!capabilities.includes("business.execute_board_assignments"));
});

test("server bootstrap creates the first root with an arbitrary login and cannot create a second root", async () => {
  let rootId: string | undefined;
  let createdUserId: string | undefined;
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async query(sql: string, parameters: unknown[] = []) {
      const normalized = sql.replace(/\s+/gu, " ").trim();
      if (normalized.startsWith("select id from app_users where is_root_admin")) return [rootId ? [{ id: rootId }] : [], []];
      if (normalized.startsWith("select id from app_users")) return [[], []];
      if (normalized.startsWith("select positions.id")) return [[{
        id: "administrator", display_name: "Администратор", account_type: "admin", navigation_items: '["admin.accounts"]', capabilities: '["platform.manage_access"]',
        is_protected: 1, is_admin_protected: 1, usage_count: 0, created_at: "2026-09-23T00:00:00Z",
      }], []];
      if (normalized.startsWith("insert into app_users")) createdUserId = String(parameters[0]);
      if (normalized.startsWith("update app_users set is_root_admin")) rootId = String(parameters[0]);
      if (normalized.startsWith("select") && normalized.includes("users.login,")) return [[{
        access_id: "access", user_id: createdUserId, login: "initial-owner", user_display_name: "Root", user_status: "active", is_root_admin: 1, is_protected: 1,
        is_protected_by_admin_rights: 1, access_display_name: "Root", account_type: "admin", position_code: "administrator", position_display_name: "Администратор",
        scope_kind: "platform", capabilities: '["platform.manage_access"]', navigation_items: '["admin.accounts"]', created_at: "2026-09-23T00:00:00Z",
      }], []];
      return [[], []];
    },
  };
  const pool = { async getConnection() { return connection; } } as unknown as DatabasePool;
  const repository = createAccountsRepository(pool);
  const input = { login: "initial-owner", password: "bootstrap-password", displayName: "Root", accountType: "admin" as const, capabilities: [] };
  const account = await repository.createAccount(input, false, true);
  assert.equal(account.isRootAdmin, true);
  assert.equal(account.login, "initial-owner");
  const firstRoot = rootId;
  await assert.rejects(repository.createAccount({ ...input, login: "another" }, false, true), /уже создан/u);
  assert.equal(rootId, firstRoot);
});

test("root account protection cannot be removed under the repository lock after renaming", async () => {
  let updated = false;
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async query(sql: string) {
      if (sql.startsWith("select status, is_root_admin")) return [[{ status: "active", is_root_admin: 1 }], []];
      updated = true;
      return [[], []];
    },
  };
  const repository = createAccountsRepository({ async getConnection() { return connection; } } as unknown as DatabasePool);
  await assert.rejects(repository.setAccountProtected({ userId: "renamed-user", isProtected: false }), /нельзя отключить/u);
  assert.equal(updated, false);
});

test("collegium chair level survives admin rights and other tab toggles", async () => {
  const chairCapabilities = [
    "business.view_collegium_initiatives",
    "business.participate_collegium_initiatives",
    "business.manage_collegium_initiatives",
    "business.approve_collegium_initiatives",
  ];
  let navigationItems = ["business.collegium_initiatives"];
  let capabilities = [...chairCapabilities];
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ login: "root", is_root_admin: 1, status: "active" }], []];
      }
      if (
        normalized.startsWith("select id, display_name, account_type") ||
        normalized.startsWith("select positions.id, positions.display_name")
      ) {
        return [[{
          id: "collegium-chair",
          display_name: "Председатель Коллегии",
          account_type: "business_owner",
          navigation_items: JSON.stringify(navigationItems),
          capabilities: JSON.stringify(capabilities),
          is_protected: 0,
          is_admin_protected: 0,
          can_review_raw_material_warehouse: 0,
          created_at: "2026-10-05T00:00:00.000Z",
          usage_count: 1,
        }], []];
      }
      if (normalized.startsWith("update account_positions set admin_navigation_items")) {
        navigationItems = JSON.parse(String(params?.[2]));
        capabilities = JSON.parse(String(params?.[3]));
      }
      if (normalized.startsWith("update account_positions set navigation_items")) {
        navigationItems = JSON.parse(String(params?.[0]));
        capabilities = JSON.parse(String(params?.[1]));
      }
      return [[], []];
    },
  };
  const pool = {
    async getConnection() { return connection; },
  } as unknown as DatabasePool;
  const repository = createAccountsRepository(pool);

  await repository.setPositionAdminNavigation(
    { id: "collegium-chair", adminNavigationItems: ["admin.accounts"] },
    { userId: "root-admin-user", isDevRootAdmin: false },
  );
  assert.deepEqual(
    chairCapabilities.filter((capability) => !capabilities.includes(capability)),
    [],
  );

  await repository.setPositionNavigationAccess({
    navigationItem: "business.settings",
    positionIds: ["collegium-chair"],
    enabled: true,
  }, { userId: "root-admin-user", isDevRootAdmin: false });
  assert.ok(navigationItems.includes("business.settings"));
  assert.deepEqual(
    chairCapabilities.filter((capability) => !capabilities.includes(capability)),
    [],
  );

  await repository.setPositionNavigationAccess({
    navigationItem: "business.collegium_initiatives",
    positionIds: ["collegium-chair"],
    enabled: true,
    accessLevel: "participant",
  }, { userId: "root-admin-user", isDevRootAdmin: false });
  assert.ok(capabilities.includes("business.participate_collegium_initiatives"));
  assert.equal(capabilities.includes("business.manage_collegium_initiatives"), false);
});

test("director registry level survives other position mutations and changes only by its own level (задача 146)", async () => {
  // Stored before the level existed: control without the registry view right.
  let navigationItems = ["business.director_assignments", "business.settings"];
  let capabilities = ["business.view_director_assignments", "business.manage_director_assignments", "business.manage_notification_settings"];
  const positionRow = () => ({
    id: "assistant", display_name: "Помощник генерального директора", account_type: "business_owner",
    navigation_items: JSON.stringify(navigationItems), capabilities: JSON.stringify(capabilities),
    is_protected: 0, is_admin_protected: 0, admin_navigation_items: "[]",
    can_review_raw_material_warehouse: 0, created_at: "2026-11-11T00:00:00.000Z", usage_count: 1,
  });
  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) {
        return [[{ is_root_admin: 1, status: "active" }], []];
      }
      if (normalized.startsWith("select positions.id, positions.display_name") || normalized.startsWith("select id, display_name, account_type")) {
        return [[positionRow()], []];
      }
      if (normalized.startsWith("update account_positions set navigation_items")) {
        navigationItems = JSON.parse(String(params?.[0]));
        capabilities = JSON.parse(String(params?.[1]));
      }
      if (normalized.startsWith("update account_positions set admin_navigation_items")) {
        navigationItems = JSON.parse(String(params?.[2]));
        capabilities = JSON.parse(String(params?.[3]));
      }
      return [[], []];
    },
  };
  const repository = createAccountsRepository({ async getConnection() { return connection; } } as unknown as DatabasePool);
  const actor = { userId: "root-admin-user", isDevRootAdmin: false };
  const hasControl = () => capabilities.includes("business.manage_director_assignments");

  await repository.setPositionNavigationAccess({ navigationItem: "business.settings", positionIds: ["assistant"], enabled: false }, actor);
  assert.ok(hasControl());
  assert.ok(capabilities.includes("business.view_director_assignment_registry"));
  await repository.setPositionAdminNavigation({ id: "assistant", adminNavigationItems: ["admin.accounts"] }, actor);
  assert.ok(hasControl());
  await repository.setPositionNavigationAccess({ navigationItem: "business.director_assignments", positionIds: ["assistant"], enabled: true }, actor);
  assert.ok(hasControl(), "a bare checkbox keeps the stored level");

  await repository.setPositionNavigationAccess({ navigationItem: "business.director_assignments", positionIds: ["assistant"], enabled: true, accessLevel: "view" }, actor);
  assert.ok(!hasControl());
  assert.ok(capabilities.includes("business.view_director_assignment_registry"));
  await repository.setPositionAdminNavigation({ id: "assistant", adminNavigationItems: [] }, actor);
  assert.ok(!hasControl(), "admin sections do not widen the view level");

  await repository.setPositionNavigationAccess({ navigationItem: "business.director_assignments", positionIds: ["assistant"], enabled: false }, actor);
  assert.ok(!capabilities.some((capability) => capability.includes("director_assignment")));
  await repository.setPositionNavigationAccess({ navigationItem: "business.director_assignments", positionIds: ["assistant"], enabled: true }, actor);
  assert.deepEqual(capabilities.filter((capability) => capability.includes("director_assignment")), [
    "business.view_director_assignments", "business.view_director_assignment_registry",
  ], "a newly enabled tab starts from view");
  await repository.setPositionNavigationAccess({ navigationItem: "business.director_assignments", positionIds: ["assistant"], enabled: true, accessLevel: "manage" }, actor);
  assert.ok(hasControl());
});

test("each initiative contour level survives other position mutations and changes only by its own tab (задача 153)", async () => {
  // A position holding the collegium chair level and the managers secretary level.
  let navigationItems = ["business.collegium_initiatives", "business.manager_initiatives", "business.settings"];
  let capabilities = [
    "business.view_collegium_initiatives", "business.participate_collegium_initiatives", "business.manage_collegium_initiatives", "business.approve_collegium_initiatives",
    "business.view_manager_initiatives", "business.participate_manager_initiatives", "business.manage_manager_initiatives",
    "business.manage_notification_settings",
  ];
  const positionRow = () => ({
    id: "initiatives", display_name: "Инициативы", account_type: "business_owner",
    navigation_items: JSON.stringify(navigationItems), capabilities: JSON.stringify(capabilities),
    is_protected: 0, is_admin_protected: 0, admin_navigation_items: "[]",
    can_review_raw_material_warehouse: 0, created_at: "2026-11-26T00:00:00.000Z", usage_count: 1,
  });
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async query(sql: string, params?: unknown[]) {
      const normalized = sql.replace(/\s+/g, " ").trim();
      if (normalized.startsWith("select is_root_admin, status from app_users")) return [[{ is_root_admin: 1, status: "active" }], []];
      if (normalized.startsWith("select positions.id, positions.display_name") || normalized.startsWith("select id, display_name, account_type")) return [[positionRow()], []];
      if (normalized.startsWith("update account_positions set navigation_items")) {
        navigationItems = JSON.parse(String(params?.[0]));
        capabilities = JSON.parse(String(params?.[1]));
      }
      if (normalized.startsWith("update account_positions set admin_navigation_items")) {
        navigationItems = JSON.parse(String(params?.[2]));
        capabilities = JSON.parse(String(params?.[3]));
      }
      return [[], []];
    },
  };
  const repository = createAccountsRepository({ async getConnection() { return connection; } } as unknown as DatabasePool);
  const actor = { userId: "root-admin-user", isDevRootAdmin: false };
  const levels = () => ({
    collegium: capabilities.filter((capability) => capability.endsWith("_collegium_initiatives")).length,
    managers: capabilities.filter((capability) => capability.endsWith("_manager_initiatives")).length,
  });
  assert.deepEqual(levels(), { collegium: 4, managers: 3 });

  // Unrelated mutations demote neither contour.
  await repository.setPositionNavigationAccess({ navigationItem: "business.settings", positionIds: ["initiatives"], enabled: false }, actor);
  await repository.setPositionAdminNavigation({ id: "initiatives", adminNavigationItems: ["admin.accounts"] }, actor);
  assert.deepEqual(levels(), { collegium: 4, managers: 3 });
  // A bare checkbox keeps the stored level of its own contour and leaves the other one alone.
  await repository.setPositionNavigationAccess({ navigationItem: "business.manager_initiatives", positionIds: ["initiatives"], enabled: true }, actor);
  assert.deepEqual(levels(), { collegium: 4, managers: 3 });
  // The chosen level changes only the contour of the tab.
  await repository.setPositionNavigationAccess({ navigationItem: "business.manager_initiatives", positionIds: ["initiatives"], enabled: true, accessLevel: "view" }, actor);
  assert.deepEqual(levels(), { collegium: 4, managers: 1 });
  await repository.setPositionNavigationAccess({ navigationItem: "business.collegium_initiatives", positionIds: ["initiatives"], enabled: true, accessLevel: "participant" }, actor);
  assert.deepEqual(levels(), { collegium: 2, managers: 1 });
  await repository.setPositionNavigationAccess({ navigationItem: "business.manager_initiatives", positionIds: ["initiatives"], enabled: true, accessLevel: "chair" }, actor);
  assert.deepEqual(levels(), { collegium: 2, managers: 4 });
  // Switching a tab off drops only its contour; switching it on again starts from view.
  await repository.setPositionNavigationAccess({ navigationItem: "business.manager_initiatives", positionIds: ["initiatives"], enabled: false }, actor);
  assert.deepEqual(levels(), { collegium: 2, managers: 0 });
  await repository.setPositionNavigationAccess({ navigationItem: "business.manager_initiatives", positionIds: ["initiatives"], enabled: true }, actor);
  assert.deepEqual(levels(), { collegium: 2, managers: 1 });
});
