import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { defaultNavigationOrder } from "../.test-build/src/content.js";

const DOM_GLOBAL_NAMES = [
  "document",
  "Element",
  "Event",
  "FormData",
  "HTMLElement",
  "HTMLInputElement",
  "MouseEvent",
  "navigator",
  "Node",
  "window",
  "IS_REACT_ACT_ENVIRONMENT",
];

test("admin preview separates account types, created accounts, and working tabs", async () => {
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div></body></html>',
    { url: "http://127.0.0.1:5173/" },
  );
  dom.window.matchMedia = () => ({
    matches: false,
    media: "",
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() { return false; },
  });
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const previousRemoteApiUrl = process.env.VITE_SMB_REMOTE_API_URL;
  process.env.VITE_SMB_REMOTE_API_URL = "http://127.0.0.1:5173";
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });

  const ownReportTargets = [];
  const auditViews = [];
  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      if (url.pathname === "/api/navigation-order") {
        return jsonResponse({ navigationOrder: defaultNavigationOrder });
      }
      const method = init.method ?? "GET";
      if (url.pathname === "/api/refractory-reports/own") {
        ownReportTargets.push(init.headers?.["X-SMB-Account-Preview"]);
        return jsonResponse({ reports: [] });
      }

      if (url.pathname === "/api/access/profile") {
        if (init.headers?.["X-SMB-Account-Preview"] === "account:created-access") {
          const account = buildCreatedAccount();
          return jsonResponse({ profile: { userId: account.userId, displayName: account.userDisplayName, accountType: account.accountType,
            activeAccess: { accountId: account.accessId, accountType: account.accountType, position: account.position, positionDisplayName: account.positionDisplayName,
              displayName: account.accessDisplayName, scope: account.scope, capabilities: account.capabilities, navigationItems: account.navigationItems, issuedAt: account.createdAt },
            receivedAt: account.createdAt } });
        }
        return jsonResponse({ profile: buildAdminProfile() });
      }
      if (url.pathname === "/api/admin/accounts" && method === "GET") {
        return jsonResponse({
          accounts: [buildCreatedAccount()],
          canManageProtectedAccounts: true,
        });
      }
      if (url.pathname === "/api/admin/positions" && method === "GET") {
        return jsonResponse({
          positions: [buildPosition(), buildDelegatedAdminPosition()],
          canAssignAdminNavigation: true,
          canManageProtectedPositions: true,
        });
      }
      if (url.pathname === "/api/audit/events" && method === "POST") {
        auditViews.push({ target: init.headers?.["X-SMB-Account-Preview"], ...JSON.parse(init.body) });
        return jsonResponse({ ok: true });
      }
      if (url.pathname === "/api/admin/audit-events" && method === "GET") {
        assert.equal(url.searchParams.get("scope"), "organization");
        return jsonResponse(buildEmptyAuditReport());
      }

      throw new Error(`Unexpected request: ${method} ${url.pathname}`);
    };

    const { default: App, buildAdminPreviewProfile } =
      await vite.ssrLoadModule("/src/App.tsx");
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    // Предпросмотр показывает раздел так же, как его видит сотрудник, поэтому
    // права должности берутся целиком, а не урезаются до чтения.
    const previewProfile = buildAdminPreviewProfile({
      ...buildCreatedAccount(),
      capabilities: [
        "business.manage_production_plan",
        "business.view_board_assignments",
      ],
      navigationItems: [
        "business.production_plan",
        "business.board_assignments",
      ],
    });
    assert.deepEqual(previewProfile.activeAccess.capabilities, [
      "business.manage_production_plan",
      "business.view_board_assignments",
    ]);

    await React.act(async () => root.render(React.createElement(App)));
    await waitFor(
      React,
      () => rootElement.querySelector('[role="tablist"][aria-label="Разделы предпросмотра"]') !== null,
    );

    assert.match(rootElement.textContent, /Предпросмотр/);
    assert.doesNotMatch(rootElement.textContent, /Просмотр аккаунта/);
    const previewTabs = Array.from(
      rootElement.querySelectorAll(
        '[role="tablist"][aria-label="Разделы предпросмотра"] [role="tab"]',
      ),
      (tab) => tab.textContent?.trim(),
    );
    assert.deepEqual(previewTabs, [
      "Типы аккаунтов",
      "Созданные аккаунты",
      "Вкладки",
    ]);
    assert.ok(findButton(rootElement, "Руководитель производства"));
    assert.equal(findButtonContaining(rootElement, "Созданный руководитель"), undefined);

    await React.act(async () => {
      findButton(rootElement, "Созданные аккаунты")?.click();
    });
    assert.ok(findButtonContaining(rootElement, "Созданный руководитель"));
    assert.equal(findButton(rootElement, "Руководитель производства"), undefined);
    await React.act(async () => findButtonContaining(rootElement, "Созданный руководитель").click());
    await waitFor(React, () => rootElement.querySelector('[aria-label="Рабочие данные"]') !== null);
    assert.equal(dom.window.sessionStorage.getItem("smb.accountPreviewTarget"), "account:created-access");
    assert.ok(ownReportTargets.includes("account:created-access"));
    assert.match(rootElement.querySelector(".admin-preview-mode-badge").title, /Созданный руководитель/u);
    const createdAccountsButton = findNavigationButton(rootElement, "Учётные записи");
    // Предпросмотр созданного аккаунта открывает его админский раздел.
    assert.equal(createdAccountsButton?.disabled, false);
    assert.ok(createdAccountsButton.classList.contains("nav-item-admin"));
    await React.act(async () => createdAccountsButton.click());
    await waitFor(React, () => rootElement.querySelector('[aria-label="Учётные записи"]') !== null || rootElement.textContent.includes("Создать учётную запись"));
    assert.ok(rootElement.querySelector(".admin-preview-mode-badge"));
    assert.equal(dom.window.sessionStorage.getItem("smb.accountPreviewTarget"), "account:created-access");
    assert.deepEqual(auditViews.at(-1), { target: "account:created-access", screenId: "admin.accounts" });
    await React.act(async () => findButton(rootElement, "Выйти из превью мода").click());
    await waitFor(React, () => rootElement.querySelector('[role="tablist"][aria-label="Разделы предпросмотра"]') !== null);
    assert.equal(dom.window.sessionStorage.getItem("smb.accountPreviewTarget"), null);

    // Типовой предпросмотр не получает админских прав должности, но выданный
    // раздел виден в меню неактивным и помеченным.
    await React.act(async () => findButton(rootElement, "Типы аккаунтов")?.click());
    await React.act(async () => findButton(rootElement, "Делегированный администратор")?.click());
    await waitFor(React, () => rootElement.querySelector('[aria-label="Рабочие данные"]') !== null);
    assert.equal(dom.window.sessionStorage.getItem("smb.accountPreviewTarget"), "position:delegated-admin");
    const lockedAccountsButton = findNavigationButton(rootElement, "Учётные записи");
    assert.equal(lockedAccountsButton?.disabled, true);
    assert.ok(lockedAccountsButton.classList.contains("nav-item-locked"));
    assert.ok(lockedAccountsButton.classList.contains("nav-item-admin"));
    assert.match(lockedAccountsButton.textContent, /Открывается только в предпросмотре аккаунта/u);
    assert.equal(findNavigationButton(rootElement, "Работа")?.disabled, false);
    await React.act(async () => findButton(rootElement, "Выйти из превью мода").click());
    await waitFor(React, () => rootElement.querySelector('[role="tablist"][aria-label="Разделы предпросмотра"]') !== null);

    await React.act(async () => {
      findButton(rootElement, "Вкладки")?.click();
    });
    const workPreviewButton = findButtonContaining(rootElement, "Работа");
    assert.ok(workPreviewButton);

    await React.act(async () => {
      workPreviewButton.click();
    });
    await waitFor(
      React,
      () => rootElement.querySelector('[aria-label="Рабочие данные"]') !== null,
    );

    assert.match(rootElement.textContent, /АДМИН ПРЕВЬЮ МОД/);
    assert.ok(findButtonContaining(rootElement, "Работа"));
    assert.equal(findButtonContaining(rootElement, "Обзор"), undefined);

    await React.act(async () => {
      findButton(rootElement, "Выйти из превью мода")?.click();
    });
    await waitFor(
      React,
      () => rootElement.querySelector('[role="tablist"][aria-label="Разделы предпросмотра"]') !== null,
    );
    await React.act(async () => {
      findButton(rootElement, "Вкладки")?.click();
    });
    await React.act(async () => {
      findButtonContaining(rootElement, "Действия пользователей")?.click();
    });
    await waitFor(
      React,
      () => Array.from(rootElement.querySelectorAll("h2")).some(
        (heading) => heading.textContent?.trim() === "Действия пользователей",
      ),
    );
    assert.doesNotMatch(
      rootElement.textContent,
      /Отчёт доступен после входа в учётную запись руководителя/,
    );

    await React.act(async () => root.unmount());
  } finally {
    globalThis.fetch = previousFetch;
    if (previousRemoteApiUrl === undefined) {
      delete process.env.VITE_SMB_REMOTE_API_URL;
    } else {
      process.env.VITE_SMB_REMOTE_API_URL = previousRemoteApiUrl;
    }
    await vite.close();
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

function buildAdminProfile() {
  return {
    userId: "admin-user",
    displayName: "admin",
    accountType: "admin",
    activeAccess: {
      accountId: "admin-access",
      accountType: "admin",
      position: "administrator",
      positionDisplayName: "Администратор",
      displayName: "admin",
      scope: { kind: "platform" },
      capabilities: [],
      navigationItems: ["admin.account_preview"],
      issuedAt: "2026-08-10T08:00:00.000Z",
    },
    receivedAt: "2026-08-10T08:00:00.000Z",
  };
}

function buildCreatedAccount() {
  return {
    accessId: "created-access",
    userId: "created-user",
    login: "CREATED",
    userDisplayName: "Созданный руководитель",
    userStatus: "active",
    isProtected: false,
    isProtectedByAdminRights: false,
    accessDisplayName: "Созданный руководитель",
    accountType: "business_owner",
    position: "production-owner",
    positionDisplayName: "Руководитель производства",
    scope: { kind: "organization" },
    capabilities: ["business.view_own_submissions", "business.submit_refractory_reports", "platform.manage_users", "platform.manage_access"],
    navigationItems: ["business.work", "admin.accounts"],
    createdAt: "2026-08-10T08:00:00.000Z",
  };
}

function buildPosition() {
  return {
    id: "production-owner",
    displayName: "Руководитель производства",
    accountType: "business_owner",
    navigationItems: ["business.work"],
    capabilities: ["business.view_own_submissions"],
    boardAssignmentAccess: "none",
    railwayWagonAccess: "none",
    assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none",
    showOverviewVisitors: true,
    isProtected: false,
    hasAdminRights: false,
    usageCount: 1,
    createdAt: "2026-08-10T08:00:00.000Z",
  };
}

function buildDelegatedAdminPosition() {
  return {
    ...buildPosition(),
    id: "delegated-admin",
    displayName: "Делегированный администратор",
    navigationItems: ["business.work", "admin.accounts"],
    capabilities: ["business.view_own_submissions", "platform.manage_users", "platform.manage_access"],
    isProtected: true,
    hasAdminRights: true,
    adminNavigationItems: ["admin.accounts"],
    usageCount: 0,
  };
}

function buildEmptyAuditReport() {
  return {
    events: [],
    actors: [],
    summary: { total: 0, byCategory: [] },
    window: {
      from: "2026-05-10T00:00:00.000Z",
      to: "2026-08-11T00:00:00.000Z",
    },
    limit: 50,
    offset: 0,
  };
}

function findButton(rootElement, label) {
  return Array.from(rootElement.querySelectorAll("button")).find(
    (button) => button.textContent?.trim() === label,
  );
}

function findNavigationButton(rootElement, label) {
  return Array.from(rootElement.querySelectorAll(".primary-nav .nav-item")).find(
    (button) => button.querySelector("span")?.textContent === label,
  );
}

function findButtonContaining(rootElement, label) {
  return Array.from(rootElement.querySelectorAll("button")).find(
    (button) => button.textContent?.includes(label),
  );
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function waitFor(React, predicate) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (predicate()) return;
    await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  }
  assert.fail("Timed out waiting for admin preview.");
}

function captureDomGlobals() {
  return Object.fromEntries(
    DOM_GLOBAL_NAMES.map((name) => [
      name,
      Object.getOwnPropertyDescriptor(globalThis, name),
    ]),
  );
}

function installDomGlobals(window) {
  const domGlobals = {
    document: window.document,
    Element: window.Element,
    Event: window.Event,
    FormData: window.FormData,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    MouseEvent: window.MouseEvent,
    navigator: window.navigator,
    Node: window.Node,
    window,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of Object.entries(domGlobals)) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      enumerable: true,
      value,
      writable: true,
    });
  }
}

function restoreDomGlobals(previousGlobals) {
  for (const [name, descriptor] of Object.entries(previousGlobals)) {
    if (descriptor === undefined) delete globalThis[name];
    else Object.defineProperty(globalThis, name, descriptor);
  }
}

test("preview target address follows the picked account and clears on exit", async () => {
  const stored = new Map();
  const previousWindow = globalThis.window;
  globalThis.window = {
    sessionStorage: {
      getItem: (key) => (stored.has(key) ? stored.get(key) : null),
      setItem: (key, value) => stored.set(key, value),
      removeItem: (key) => stored.delete(key),
    },
  };

  try {
    const {
      buildDevAccessHeaders,
      clearStoredAccountPreviewTarget,
      readStoredAccountPreviewTarget,
      storeAccountPreviewTarget,
    } = await import(
      "../.test-build/src/services/devAccessSessionStorage.js"
    );

    assert.deepEqual(buildDevAccessHeaders({ Accept: "application/json" }), {
      Accept: "application/json",
    });

    storeAccountPreviewTarget("position:position-dispatcher");
    assert.equal(
      readStoredAccountPreviewTarget(),
      "position:position-dispatcher",
    );
    assert.deepEqual(buildDevAccessHeaders({ Accept: "application/json" }), {
      Accept: "application/json",
      "X-SMB-Account-Preview": "position:position-dispatcher",
    });

    clearStoredAccountPreviewTarget();
    assert.equal(readStoredAccountPreviewTarget(), undefined);
    assert.deepEqual(buildDevAccessHeaders({ Accept: "application/json" }), {
      Accept: "application/json",
    });
  } finally {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  }
});

test("tab preview offers switching between the levels of that tab", async () => {
  const appSource = await readFile(
    new URL("../src/App.tsx", import.meta.url),
    "utf8",
  );
  const stylesSource = await readFile(
    new URL("../src/styles.css", import.meta.url),
    "utf8",
  );

  // Переключатель стоит рядом с плашкой режима, а не спрятан в выборе цели.
  assert.match(appSource, /className="admin-preview-mode-level"/u);
  assert.match(appSource, /onChangePreviewLevel\(event\.currentTarget\.value\)/u);
  // Первым пунктом идёт вкладка целиком, поэтому пустой уровень не уходит в адрес.
  assert.match(
    appSource,
    /level === undefined \|\| level === adminPreviewAllLevelsId\s*\?\s*`navigation:\$\{navigationItem\}`/u,
  );
  assert.match(appSource, /label: "Все сразу"/u);
  // У предпросмотра должности переключателя нет: роль задаёт сама должность.
  assert.match(
    appSource,
    /if \(!account\.accessId\.startsWith\(adminPreviewNavigationAccessPrefix\)\) \{\s*return undefined;/u,
  );
  // Смена уровня перемонтирует раздел, иначе на экране останется прошлый ответ.
  assert.match(
    appSource,
    /setWorkspaceNavigationVersion\(\(version\) => version \+ 1\)/u,
  );
  // Нативный select на macOS периодически отрисовывался с глянцевыми
  // артефактами, поэтому переключатель использует тот же стабильный chevron.
  const previewLevelSelectStyles = stylesSource.match(
    /\.admin-preview-mode-level select \{([^}]*)\}/u,
  )?.[1];
  assert.match(previewLevelSelectStyles ?? "", /-webkit-appearance: none;/u);
  assert.match(previewLevelSelectStyles ?? "", /appearance: none;/u);
  assert.match(previewLevelSelectStyles ?? "", /background-image: url\(/u);
});
