import assert from "node:assert/strict";
import test from "node:test";
import type { AuditEventDraft } from "./audit.js";
import {
  applyPositionAccess,
  planPositionAccess,
  positionAccessConsoleActor,
  PositionAccessConsoleError,
  type PositionAccessConsoleDependencies,
} from "./positionAccessConsole.js";

type StoredPosition = {
  id: string;
  displayName: string;
  accountType: string;
  navigationItems: string[];
  allowedNotifications: string[];
};

function fixture({ failAudit = false, positionsChanged = false } = {}) {
  const positions: StoredPosition[] = [
    { id: "administrator", displayName: "Администратор", accountType: "admin", navigationItems: ["admin.accounts"], allowedNotifications: [] },
    { id: "director", displayName: "Директор", accountType: "business_owner", navigationItems: ["business.settings"], allowedNotifications: ["manager_initiatives"] },
    { id: "engineer", displayName: "Инженер", accountType: "worker", navigationItems: [], allowedNotifications: [] },
  ];
  const events: AuditEventDraft[] = [];
  const accessCalls: unknown[][] = [];
  const permissionCalls: unknown[] = [];
  let transactions = 0;
  let committed = 0;
  const dependencies = {
    accounts: {
      async listPositions() {
        return positions.map(({ id, displayName, accountType, navigationItems }) => ({ id, displayName, accountType, navigationItems }));
      },
      async setPositionNavigationAccess(input: { positionIds: string[] }, actor: unknown) {
        accessCalls.push([input, actor]);
        if (positionsChanged) return undefined;
        return {
          ...input,
          positions: input.positionIds.map((id) => ({ id, displayName: positions.find((position) => position.id === id)!.displayName })),
        };
      },
    },
    notificationSettings: {
      async listPositions() {
        return positions.map((position) => ({
          position: position.id,
          positionDisplayName: position.displayName,
          permissions: position.allowedNotifications.map((type) => ({ type, label: type, adminEnabled: true })),
          accounts: [],
        }));
      },
      async setPositionPermission(input: { position: string }) {
        permissionCalls.push(input);
        const position = positions.find((item) => item.id === input.position);
        return position === undefined ? undefined : { position: position.id, positionDisplayName: position.displayName, permissions: [], accounts: [] };
      },
    },
    audit: {
      async record(event: AuditEventDraft) {
        if (failAudit) throw new Error("audit unavailable");
        events.push(event);
      },
    },
    transaction: {
      async run<T>(operation: () => Promise<T>) {
        transactions += 1;
        const result = await operation();
        committed += 1;
        return result;
      },
    },
  } as unknown as PositionAccessConsoleDependencies;

  return { dependencies, events, accessCalls, permissionCalls, transactions: () => transactions, committed: () => committed };
}

const grant = {
  navigationItem: "business.manager_initiatives",
  positionIds: "all" as const,
  enabled: true,
  accessLevel: "participant",
  notificationType: "manager_initiatives",
};

test("the console plan covers every position except the system administrator and changes nothing", async () => {
  const state = fixture();

  const plan = await planPositionAccess(grant, state.dependencies);

  assert.deepEqual(plan.value, {
    navigationItem: "business.manager_initiatives",
    positionIds: ["director", "engineer"],
    enabled: true,
    accessLevel: "participant",
  });
  assert.deepEqual(plan.positions, [
    { id: "director", displayName: "Директор", hasTab: false, notificationAllowed: true },
    { id: "engineer", displayName: "Инженер", hasTab: false, notificationAllowed: false },
  ]);
  assert.equal(state.accessCalls.length, 0);
  assert.equal(state.transactions(), 0);
  assert.equal(state.events.length, 0);
});

test("the console grant uses the site mutation with console authority and audits each change in one transaction", async () => {
  const state = fixture();

  const result = await applyPositionAccess(grant, state.dependencies);

  assert.deepEqual(result, { changedPositions: ["Директор", "Инженер"], notificationAllowed: ["Инженер"] });
  assert.equal(state.transactions(), 1);
  assert.equal(state.committed(), 1);
  assert.deepEqual(state.accessCalls, [[
    { navigationItem: "business.manager_initiatives", positionIds: ["director", "engineer"], enabled: true, accessLevel: "participant" },
    { userId: "system-server-console", isDevRootAdmin: false, isServerConsole: true },
  ]]);
  // An already allowed mailing is left alone: saving a permission resets personal channels.
  assert.deepEqual(state.permissionCalls, [{ position: "engineer", type: "manager_initiatives", adminEnabled: true }]);
  assert.deepEqual(state.events.map(({ action, actor }) => [action, actor]), [
    ["admin.position_navigation_access_update", positionAccessConsoleActor],
    ["admin.position_notification_permission_update", positionAccessConsoleActor],
  ]);
  assert.equal(state.events[0]?.summary, "Назначен уровень «Участник: идеи и комментарии» на вкладке «Инициативы Управленцев»");
  assert.deepEqual(state.events[0]?.details?.at(-1), { label: "Должности", value: "Директор, Инженер" });
  assert.equal(state.events[1]?.targetId, "engineer");
});

test("the console grants combined roles of the product warehouse as one set (задача 161)", async () => {
  const state = fixture();

  const result = await applyPositionAccess(
    { navigationItem: "business.product_warehouse", positionIds: ["director"], enabled: true, accessLevel: ["output", "warehouse"] },
    state.dependencies,
  );

  assert.deepEqual(result, { changedPositions: ["Директор"], notificationAllowed: [] });
  assert.deepEqual(state.accessCalls[0]?.[0], {
    navigationItem: "business.product_warehouse",
    positionIds: ["director"],
    enabled: true,
    accessLevel: ["output", "warehouse"],
  });
  assert.equal(
    state.events[0]?.summary,
    "Назначен уровень «Внесение выпуска (ОТК), Подтверждение броней и отгрузка (склад)» на вкладке «Оперативный складской учёт»",
  );
  await assert.rejects(
    applyPositionAccess(
      { navigationItem: "business.product_warehouse", positionIds: ["director"], enabled: true, accessLevel: ["output", "keeper"] },
      state.dependencies,
    ),
    PositionAccessConsoleError,
  );
});

test("the console grants the nomenclature tab without a level and refuses one (brand journal)", async () => {
  const state = fixture();

  const result = await applyPositionAccess(
    { navigationItem: "business.nomenclature", positionIds: ["director"], enabled: true },
    state.dependencies,
  );

  assert.deepEqual(result, { changedPositions: ["Директор"], notificationAllowed: [] });
  assert.deepEqual(state.accessCalls[0]?.[0], {
    navigationItem: "business.nomenclature",
    positionIds: ["director"],
    enabled: true,
  });
  assert.match(state.events[0]?.summary ?? "", /Номенклатура/u);
  await assert.rejects(
    applyPositionAccess(
      { navigationItem: "business.nomenclature", positionIds: ["director"], enabled: true, accessLevel: "view" },
      state.dependencies,
    ),
    PositionAccessConsoleError,
  );
  // An instance lists the tab to give it; one without the section has none.
  const other = fixture();
  await assert.rejects(
    applyPositionAccess(
      { navigationItem: "business.nomenclature", positionIds: ["director"], enabled: true },
      { ...other.dependencies, instance: ["business.settings"] },
    ),
    PositionAccessConsoleError,
  );
  await applyPositionAccess(
    { navigationItem: "business.nomenclature", positionIds: ["director"], enabled: true },
    { ...other.dependencies, instance: ["business.settings", "business.nomenclature"] },
  );
  assert.equal(other.accessCalls.length, 1);
});

test("the console grant rolls back when the journal cannot be written", async () => {
  const state = fixture({ failAudit: true });

  await assert.rejects(applyPositionAccess(grant, state.dependencies), /audit unavailable/u);

  assert.equal(state.transactions(), 1);
  assert.equal(state.committed(), 0);
});

test("the console grant stops when the positions changed under it", async () => {
  const state = fixture({ positionsChanged: true });

  await assert.rejects(applyPositionAccess(grant, state.dependencies), PositionAccessConsoleError);

  assert.equal(state.committed(), 0);
  assert.equal(state.events.length, 0);
  assert.equal(state.permissionCalls.length, 0);
});

test("the console refuses what the site would refuse", async () => {
  const state = fixture();
  const rejected = [
    { ...grant, navigationItem: "admin.accounts" },
    { ...grant, navigationItem: "business.unknown" },
    { ...grant, accessLevel: "sales" },
    { ...grant, positionIds: ["administrator"] },
    { ...grant, positionIds: ["missing"] },
    { ...grant, positionIds: [] },
    { ...grant, positionIds: ["engineer", "engineer"] },
    { ...grant, notificationType: "unknown_mailing" },
    { navigationItem: grant.navigationItem, positionIds: ["engineer"], enabled: false, notificationType: grant.notificationType },
    { navigationItem: grant.navigationItem, positionIds: ["engineer"], enabled: false, accessLevel: "participant" },
  ];

  for (const input of rejected) {
    await assert.rejects(applyPositionAccess(input, state.dependencies), PositionAccessConsoleError, JSON.stringify(input));
  }
  assert.equal(state.accessCalls.length, 0);
  assert.equal(state.events.length, 0);
});

test("a section missing from this instance cannot be granted from the console", async () => {
  const state = fixture();

  await assert.rejects(
    applyPositionAccess(grant, { ...state.dependencies, instance: ["business.settings"] }),
    /нет в этом экземпляре/u,
  );
  await assert.rejects(
    applyPositionAccess(
      { ...grant, navigationItem: "business.settings", accessLevel: undefined as never },
      { ...state.dependencies, instance: ["business.settings"] },
    ),
    /Рассылка не найдена/u,
  );
  assert.equal(state.accessCalls.length, 0);
});

test("the console removes a tab without touching mailings", async () => {
  const state = fixture();

  const result = await applyPositionAccess(
    { navigationItem: "business.settings", positionIds: ["director"], enabled: false },
    state.dependencies,
  );

  assert.deepEqual(result, { changedPositions: ["Директор"], notificationAllowed: [] });
  assert.equal(state.permissionCalls.length, 0);
  assert.equal(state.events[0]?.summary, "Отключён доступ к вкладке «Настройки»");
});
