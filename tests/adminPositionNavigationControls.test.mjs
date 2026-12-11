import assert from "node:assert/strict";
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
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "IS_REACT_ACT_ENVIRONMENT",
];

let sharedVite;
async function getVite() {
  sharedVite ??= await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  return sharedVite;
}
test.after(async () => sharedVite?.close());

test("delegated manager edits working tabs and combines railway roles without losing board access", async () => {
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
    dispatchEvent() {
      return false;
    },
  });
  dom.window.requestAnimationFrame = (callback) =>
    setTimeout(() => callback(Date.now()), 0);
  dom.window.cancelAnimationFrame = (frameId) => clearTimeout(frameId);
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const previousRemoteApiUrl = process.env.VITE_SMB_REMOTE_API_URL;
  process.env.VITE_SMB_REMOTE_API_URL = "http://127.0.0.1:5173";
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const vite = await getVite();
  const position = buildHybridPosition();
  let savedPosition;

  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      if (url.pathname === "/api/navigation-order") {
        return jsonResponse({ navigationOrder: defaultNavigationOrder });
      }
      const method = init.method ?? "GET";

      if (url.pathname === "/api/access/profile") {
        return jsonResponse({ profile: buildDelegatedProfile() });
      }
      if (url.pathname === "/api/admin/accounts" && method === "GET") {
        return jsonResponse({
          accounts: [],
          canManageProtectedAccounts: false,
        });
      }
      if (url.pathname === "/api/admin/positions" && method === "GET") {
        return jsonResponse({
          positions: [buildAdministratorPosition(), position],
          canAssignAdminNavigation: false,
          canManageProtectedPositions: false,
        });
      }
      if (
        url.pathname === "/api/admin/positions/hybrid-position" &&
        method === "PATCH"
      ) {
        savedPosition = JSON.parse(String(init.body));
        Object.assign(position, savedPosition);
        return jsonResponse({
          position: {
            ...position,
            ...savedPosition,
            capabilities: [
              "business.view_all_statistics",
              "business.view_dispatcher_feed",
              "platform.manage_analytics_database",
            ],
          },
        });
      }
      if (url.pathname === "/api/audit/events" && method === "POST") {
        return jsonResponse({ ok: true });
      }

      throw new Error(`Unexpected request: ${method} ${url.pathname}`);
    };

    const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    await React.act(async () => {
      root.render(React.createElement(App));
    });
    await waitFor(
      React,
      () => rootElement.querySelector(".admin-accounts-table tbody tr") !== null,
    );
    await React.act(async () => {
      rootElement.querySelector(
        'button[role="tab"][aria-controls="admin-accounts-panel-positions"]',
      )?.click();
    });
    await waitFor(
      React,
      () => rootElement.querySelector(".admin-positions-table tbody tr") !== null,
    );
    assert.equal(
      Array.from(rootElement.querySelectorAll("button")).some(
        (button) => button.textContent?.trim() === "Доступ по вкладке",
      ),
      false,
    );

    const positionRow = Array.from(
      rootElement.querySelectorAll(".admin-positions-table tbody tr"),
    ).find((row) => row.textContent?.includes("Руководитель с БД"));
    assert.ok(positionRow);
    const editButton = Array.from(positionRow.querySelectorAll("button")).find(
      (button) => button.textContent?.trim() === "Изменить",
    );
    assert.ok(editButton);

    await React.act(async () => editButton.click());

    const dialog = rootElement.querySelector('[role="dialog"]');
    assert.ok(dialog);
    const databaseToggle = findCheckbox(dialog, "БД (");
    const dispatcherToggle = findCheckbox(dialog, "Диспетчерская (");
    const settingsToggle = findCheckbox(dialog, "Настройки (");
    const navigationFieldsets = Array.from(dialog.querySelectorAll("fieldset"));
    const businessFieldset = navigationFieldsets.find(
      (fieldset) => fieldset.querySelector("legend")?.textContent === "Рабочие вкладки",
    );
    assert.equal(findCheckbox(dialog, "Админ"), undefined);
    assert.equal(databaseToggle, undefined);
    assert.ok(dispatcherToggle);
    assert.equal(dispatcherToggle.checked, false);
    assert.equal(dispatcherToggle.disabled, false);
    assert.ok(settingsToggle);
    assert.equal(settingsToggle.checked, false);
    assert.equal(settingsToggle.disabled, false);
    assert.ok(businessFieldset);
    assert.equal(businessFieldset.contains(dispatcherToggle), true);
    assert.deepEqual(
      Array.from(dialog.querySelectorAll("fieldset legend"), (legend) =>
        legend.textContent?.trim()
      ),
      ["Рабочие вкладки"],
    );

    await React.act(async () => dispatcherToggle.click());
    assert.equal(dispatcherToggle.checked, true);
    await React.act(async () => settingsToggle.click());
    assert.equal(settingsToggle.checked, true);

    const roles = dialog.querySelector('[role="group"][aria-label="Роли в разделе ЖД Вагоны"]');
    assert.ok(roles);
    const sales = findCheckbox(roles, "Менеджер по продажам");
    const carrier = findCheckbox(roles, "Сотрудник по работе с РЖД");
    const view = findCheckbox(roles, "Только просмотр");
    assert.equal(carrier.checked, true);
    assert.equal(sales.checked, false);
    await React.act(async () => sales.click());
    assert.equal(sales.checked, true);
    assert.equal(carrier.checked, true);
    assert.equal(view.checked, false);
    await React.act(async () => carrier.click());
    assert.equal(carrier.checked, false);
    assert.equal(sales.checked, true);
    await React.act(async () => sales.click());
    assert.equal(view.checked, true);
    await React.act(async () => sales.click());
    await React.act(async () => carrier.click());
    await React.act(async () => view.click());
    assert.equal(sales.checked, false);
    assert.equal(carrier.checked, false);
    await React.act(async () => sales.click());
    await React.act(async () => carrier.click());

    const saveButton = dialog.querySelector('button[type="submit"]');
    assert.ok(saveButton);
    await React.act(async () => saveButton.click());
    await waitFor(React, () => savedPosition !== undefined);

    assert.deepEqual(savedPosition, {
      displayName: "Руководитель с БД",
      navigationItems: [
        "business.overview",
        "business.board_assignments",
        "business.railway_wagons",
        "business.dispatcher",
        "business.settings",
      ],
      assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none",
      directorAssignmentAccess: "none",
      boardAssignmentAccess: "create",
      railwayWagonAccess: ["sales", "carrier"],
      productWarehouseAccess: "none",
      showOverviewVisitors: true,
    });

    const updatedRow = Array.from(rootElement.querySelectorAll(".admin-positions-table tbody tr"))
      .find((row) => row.textContent?.includes("Руководитель с БД"));
    assert.match(updatedRow.textContent, /Менеджер по продажам, Сотрудник по работе с РЖД/u);
    await React.act(async () => Array.from(updatedRow.querySelectorAll("button"))
      .find((button) => button.textContent?.trim() === "Изменить").click());
    const reopenedRoles = rootElement.querySelector('[role="group"][aria-label="Роли в разделе ЖД Вагоны"]');
    assert.equal(findCheckbox(reopenedRoles, "Менеджер по продажам").checked, true);
    assert.equal(findCheckbox(reopenedRoles, "Сотрудник по работе с РЖД").checked, true);
    assert.equal(findPositionCopySelect(rootElement.querySelector('[role="dialog"]')), undefined);
    await React.act(async () => Array.from(rootElement.querySelectorAll('[role="dialog"] button'))
      .find((button) => button.textContent?.trim() === "Отмена").click());

    const createPositionButton = Array.from(
      rootElement.querySelectorAll("button"),
    ).find((button) => button.textContent?.trim() === "Новая должность");
    assert.ok(createPositionButton);
    await React.act(async () => createPositionButton.click());

    const createDialog = rootElement.querySelector('[role="dialog"]');
    assert.ok(createDialog);
    assert.equal(
      createDialog.querySelector("#admin-position-title")?.textContent,
      "Новая должность",
    );
    assert.equal(findCheckbox(createDialog, "Админ"), undefined);
    assert.deepEqual(
      Array.from(createDialog.querySelectorAll("fieldset legend"), (legend) =>
        legend.textContent?.trim(),
      ),
      ["Рабочие вкладки"],
    );
    const checkedByDefault = Array.from(
      createDialog.querySelectorAll('.admin-account-navigation-option input[type="checkbox"]'),
    )
      .filter((input) => input.checked)
      .map((input) => input.closest("label")?.textContent?.trim());
    assert.equal(checkedByDefault.length, 1);
    assert.match(checkedByDefault[0], /^Настройки/u);

    const nameInput = createDialog.querySelector("input:not([type])");
    assert.ok(nameInput);
    await React.act(async () => {
      setNativeInputValue(nameInput, "Копия руководителя");
      nameInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    const copySelect = findPositionCopySelect(createDialog);
    assert.ok(copySelect);
    assert.deepEqual(
      Array.from(copySelect.options, (option) => option.textContent),
      ["Не копировать", "Руководитель с БД"],
    );
    await React.act(async () => {
      copySelect.value = "hybrid-position";
      copySelect.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    assert.equal(nameInput.value, "Копия руководителя");
    assert.equal(findCheckbox(createDialog, "Диспетчерская (").checked, true);
    assert.equal(findCheckbox(createDialog, "Настройки (").checked, true);
    const copiedRoles = createDialog.querySelector('[role="group"][aria-label="Роли в разделе ЖД Вагоны"]');
    assert.equal(findCheckbox(copiedRoles, "Менеджер по продажам").checked, true);
    assert.equal(findCheckbox(copiedRoles, "Сотрудник по работе с РЖД").checked, true);
    assert.equal(
      findCheckbox(createDialog, "Показывать «Посетители»").checked,
      true,
    );
    await React.act(async () => {
      copySelect.value = "";
      copySelect.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    assert.equal(nameInput.value, "Копия руководителя");
    assert.deepEqual(
      Array.from(
        createDialog.querySelectorAll('.admin-account-navigation-option input[type="checkbox"]'),
      )
        .filter((input) => input.checked)
        .map((input) => input.closest("label")?.textContent?.trim().replace(/ \(.*$/u, "")),
      ["Настройки"],
    );
    await React.act(async () => Array.from(createDialog.querySelectorAll("button"))
      .find((button) => button.textContent?.trim() === "Отмена")?.click());

    await React.act(async () => {
      rootElement.querySelector(
        'button[role="tab"][aria-controls="admin-accounts-panel-accounts"]',
      )?.click();
    });
    const createAccountButton = Array.from(rootElement.querySelectorAll("button"))
      .find((button) => button.textContent?.trim() === "Новая учётная запись");
    assert.ok(createAccountButton);
    await React.act(async () => createAccountButton.click());
    const accountDialog = rootElement.querySelector("#admin-account-create-dialog");
    assert.ok(accountDialog);
    const positionPicker = accountDialog.querySelector(
      ".admin-account-position-picker-trigger",
    );
    assert.ok(positionPicker);
    await React.act(async () => positionPicker.click());
    const positionOptions = dom.window.document.body.querySelector(
      "#admin-account-position-picker-options",
    );
    assert.ok(positionOptions);
    assert.equal(
      positionOptions.querySelectorAll('input[type="checkbox"]').length,
      2,
    );
    assert.match(positionOptions.textContent ?? "", /Администратор/u);
    const administratorCheckbox = Array.from(
      positionOptions.querySelectorAll("label"),
    ).find((label) => label.textContent?.includes("Администратор"))
      ?.querySelector('input[type="checkbox"]');
    assert.ok(administratorCheckbox);
    assert.equal(administratorCheckbox.disabled, true);
    const selectedPositionCheckbox = Array.from(
      positionOptions.querySelectorAll("label"),
    ).find((label) => label.textContent?.includes("Руководитель с БД"))
      ?.querySelector('input[type="checkbox"]');
    assert.ok(selectedPositionCheckbox?.checked);
    assert.equal(
      selectedPositionCheckbox?.nextElementSibling?.className,
      "admin-account-position-picker-checkbox",
    );
    await React.act(async () => positionPicker.click());
    assert.equal(
      dom.window.document.body.querySelector(
        "#admin-account-position-picker-options",
      ),
      null,
    );

    await React.act(async () => root.unmount());
  } finally {
    globalThis.fetch = previousFetch;
    if (previousRemoteApiUrl === undefined) {
      delete process.env.VITE_SMB_REMOTE_API_URL;
    } else {
      process.env.VITE_SMB_REMOTE_API_URL = previousRemoteApiUrl;
    }
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("position form grants the director registry as view only and changes it only by its level (задача 146)", async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://127.0.0.1:5173/" });
  dom.window.matchMedia = () => ({ matches: false, media: "", onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
  dom.window.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
  dom.window.cancelAnimationFrame = (frameId) => clearTimeout(frameId);
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const previousRemoteApiUrl = process.env.VITE_SMB_REMOTE_API_URL;
  process.env.VITE_SMB_REMOTE_API_URL = "http://127.0.0.1:5173";
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const vite = await getVite();
  const position = {
    ...buildHybridPosition(),
    id: "board-member",
    displayName: "Член совета директоров",
    navigationItems: ["business.board_assignments", "business.settings"],
    capabilities: ["business.view_board_assignments", "business.create_board_assignments", "business.manage_notification_settings"],
    railwayWagonAccess: "none",
  };
  const saved = [];
  let root;

  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      const method = init.method ?? "GET";
      if (url.pathname === "/api/navigation-order") return jsonResponse({ navigationOrder: defaultNavigationOrder });
      if (url.pathname === "/api/access/profile") return jsonResponse({ profile: buildDelegatedProfile() });
      if (url.pathname === "/api/admin/accounts" && method === "GET") return jsonResponse({ accounts: [], canManageProtectedAccounts: false });
      if (url.pathname === "/api/admin/positions" && method === "GET") {
        return jsonResponse({ positions: [buildAdministratorPosition(), position], canAssignAdminNavigation: false, canManageProtectedPositions: false });
      }
      if (url.pathname === "/api/admin/positions/board-member" && method === "PATCH") {
        const body = JSON.parse(String(init.body));
        saved.push(body);
        // The server stores the level in the capabilities; the form reads it back from there.
        const director = body.directorAssignmentAccess === "none" ? [] : [
          "business.view_director_assignments", "business.view_director_assignment_registry",
          ...(body.directorAssignmentAccess === "manage" ? ["business.manage_director_assignments"] : []),
        ];
        Object.assign(position, { navigationItems: body.navigationItems, capabilities: [...position.capabilities.filter((capability) => !capability.includes("director_assignment")), ...director] });
        return jsonResponse({ position });
      }
      if (url.pathname === "/api/audit/events" && method === "POST") return jsonResponse({ ok: true });
      throw new Error(`Unexpected request: ${method} ${url.pathname}`);
    };

    const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
    const rootElement = dom.window.document.getElementById("root");
    root = createRoot(rootElement);
    await React.act(async () => root.render(React.createElement(App)));
    await waitFor(React, () => rootElement.querySelector(".admin-accounts-table tbody tr") !== null);
    await React.act(async () => rootElement.querySelector('button[role="tab"][aria-controls="admin-accounts-panel-positions"]')?.click());
    await waitFor(React, () => rootElement.querySelector(".admin-positions-table tbody tr") !== null);
    const positionRow = () => Array.from(rootElement.querySelectorAll(".admin-positions-table tbody tr"))
      .find((row) => row.textContent?.includes("Член совета директоров"));
    const openForm = async () => {
      await React.act(async () => Array.from(positionRow().querySelectorAll("button")).find((button) => button.textContent?.trim() === "Изменить").click());
      return rootElement.querySelector('[role="dialog"]');
    };
    const directorRow = (dialog) => findCheckbox(dialog, "Поручения генерального директора (").closest(".admin-account-navigation-row");
    const save = async (dialog) => {
      const count = saved.length;
      await React.act(async () => dialog.querySelector('button[type="submit"]').click());
      await waitFor(React, () => saved.length > count);
    };

    let dialog = await openForm();
    let level = directorRow(dialog).querySelector("select");
    assert.ok(level);
    assert.equal(level.disabled, true);
    assert.deepEqual(Array.from(level.options, (option) => option.textContent), ["Только просмотр", "Постановка, приёмка и закрытие поручений"]);
    await React.act(async () => findCheckbox(dialog, "Поручения генерального директора (").click());
    assert.equal(level.disabled, false);
    assert.equal(level.value, "view");
    await save(dialog);
    assert.equal(saved.at(-1).directorAssignmentAccess, "view");
    assert.ok(saved.at(-1).navigationItems.includes("business.director_assignments"));
    await waitFor(React, () => /Поручения генерального директора — Только просмотр/u.test(positionRow()?.textContent ?? ""));

    dialog = await openForm();
    level = directorRow(dialog).querySelector("select");
    assert.equal(level.value, "view");
    await React.act(async () => {
      level.value = "manage";
      level.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    await save(dialog);
    assert.equal(saved.at(-1).directorAssignmentAccess, "manage");
    await waitFor(React, () => /Поручения генерального директора — Постановка, приёмка и закрытие поручений/u.test(positionRow()?.textContent ?? ""));

    dialog = await openForm();
    assert.equal(directorRow(dialog).querySelector("select").value, "manage");
    await React.act(async () => findCheckbox(dialog, "Поручения генерального директора (").click());
    await save(dialog);
    assert.equal(saved.at(-1).directorAssignmentAccess, "none");
    assert.equal(saved.at(-1).navigationItems.includes("business.director_assignments"), false);
  } finally {
    if (root) await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    if (previousRemoteApiUrl === undefined) delete process.env.VITE_SMB_REMOTE_API_URL;
    else process.env.VITE_SMB_REMOTE_API_URL = previousRemoteApiUrl;
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("position form grants the managers initiative contour by its own level without touching the collegium one (задача 153)", async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://127.0.0.1:5173/" });
  dom.window.matchMedia = () => ({ matches: false, media: "", onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
  dom.window.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
  dom.window.cancelAnimationFrame = (frameId) => clearTimeout(frameId);
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const previousRemoteApiUrl = process.env.VITE_SMB_REMOTE_API_URL;
  process.env.VITE_SMB_REMOTE_API_URL = "http://127.0.0.1:5173";
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const vite = await getVite();
  const position = {
    ...buildHybridPosition(),
    id: "board-member",
    displayName: "Член совета директоров",
    navigationItems: ["business.collegium_initiatives", "business.settings"],
    capabilities: [
      "business.view_collegium_initiatives", "business.participate_collegium_initiatives",
      "business.manage_collegium_initiatives", "business.manage_notification_settings",
    ],
    railwayWagonAccess: "none",
    boardAssignmentAccess: "none",
    collegiumInitiativeAccess: "secretary",
    managerInitiativeAccess: "none",
  };
  const saved = [];
  let root;

  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      const method = init.method ?? "GET";
      if (url.pathname === "/api/navigation-order") return jsonResponse({ navigationOrder: defaultNavigationOrder });
      if (url.pathname === "/api/access/profile") return jsonResponse({ profile: buildDelegatedProfile() });
      if (url.pathname === "/api/admin/accounts" && method === "GET") return jsonResponse({ accounts: [], canManageProtectedAccounts: false });
      if (url.pathname === "/api/admin/positions" && method === "GET") {
        return jsonResponse({ positions: [buildAdministratorPosition(), position], canAssignAdminNavigation: false, canManageProtectedPositions: false });
      }
      if (url.pathname === "/api/admin/positions/board-member" && method === "PATCH") {
        const body = JSON.parse(String(init.body));
        saved.push(body);
        Object.assign(position, {
          navigationItems: body.navigationItems,
          collegiumInitiativeAccess: body.collegiumInitiativeAccess,
          managerInitiativeAccess: body.managerInitiativeAccess,
        });
        return jsonResponse({ position });
      }
      if (url.pathname === "/api/audit/events" && method === "POST") return jsonResponse({ ok: true });
      throw new Error(`Unexpected request: ${method} ${url.pathname}`);
    };

    const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
    const rootElement = dom.window.document.getElementById("root");
    root = createRoot(rootElement);
    await React.act(async () => root.render(React.createElement(App)));
    await waitFor(React, () => rootElement.querySelector(".admin-accounts-table tbody tr") !== null);
    await React.act(async () => rootElement.querySelector('button[role="tab"][aria-controls="admin-accounts-panel-positions"]')?.click());
    await waitFor(React, () => rootElement.querySelector(".admin-positions-table tbody tr") !== null);
    const positionRow = () => Array.from(rootElement.querySelectorAll(".admin-positions-table tbody tr"))
      .find((row) => row.textContent?.includes("Член совета директоров"));
    await React.act(async () => Array.from(positionRow().querySelectorAll("button")).find((button) => button.textContent?.trim() === "Изменить").click());
    const dialog = rootElement.querySelector('[role="dialog"]');
    const row = (label) => findCheckbox(dialog, `${label} (`).closest(".admin-account-navigation-row");

    const managersLevel = row("Инициативы Управленцев").querySelector("select");
    const collegiumLevel = row("Инициативы Коллегии").querySelector("select");
    assert.equal(row("Инициативы Управленцев").textContent.includes("Роль в Инициативах Управленцев"), true);
    assert.equal(row("Инициативы Коллегии").textContent.includes("Роль в Коллегии"), true);
    assert.equal(managersLevel.disabled, true);
    assert.equal(collegiumLevel.value, "secretary");
    await React.act(async () => findCheckbox(dialog, "Инициативы Управленцев (").click());
    assert.equal(managersLevel.disabled, false);
    assert.equal(managersLevel.value, "view");
    await React.act(async () => {
      managersLevel.value = "participant";
      managersLevel.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    assert.equal(collegiumLevel.value, "secretary", "choosing the managers level leaves the collegium one alone");
    await React.act(async () => dialog.querySelector('button[type="submit"]').click());
    await waitFor(React, () => saved.length === 1);
    assert.equal(saved[0].managerInitiativeAccess, "participant");
    assert.equal(saved[0].collegiumInitiativeAccess, "secretary");
    assert.ok(saved[0].navigationItems.includes("business.manager_initiatives"));
    assert.ok(saved[0].navigationItems.includes("business.collegium_initiatives"));
    await waitFor(React, () => /Инициативы Управленцев — Участник: идеи и комментарии/u.test(positionRow()?.textContent ?? ""));
    assert.match(positionRow().textContent, /Инициативы Коллегии — Секретарь: оценка, повестка, протокол/u);

    // Switching the managers tab off clears only its own level.
    await React.act(async () => Array.from(positionRow().querySelectorAll("button")).find((button) => button.textContent?.trim() === "Изменить").click());
    const reopened = rootElement.querySelector('[role="dialog"]');
    await React.act(async () => findCheckbox(reopened, "Инициативы Управленцев (").click());
    await React.act(async () => reopened.querySelector('button[type="submit"]').click());
    await waitFor(React, () => saved.length === 2);
    assert.equal(saved[1].managerInitiativeAccess, "none");
    assert.equal(saved[1].collegiumInitiativeAccess, "secretary");
    assert.equal(saved[1].navigationItems.includes("business.manager_initiatives"), false);
  } finally {
    if (root) await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    if (previousRemoteApiUrl === undefined) delete process.env.VITE_SMB_REMOTE_API_URL;
    else process.env.VITE_SMB_REMOTE_API_URL = previousRemoteApiUrl;
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("the position form lists only the sections the server reports for this instance (задача 147)", async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://127.0.0.1:5173/" });
  dom.window.matchMedia = () => ({ matches: false, media: "", onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } });
  dom.window.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
  dom.window.cancelAnimationFrame = (frameId) => clearTimeout(frameId);
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const previousRemoteApiUrl = process.env.VITE_SMB_REMOTE_API_URL;
  process.env.VITE_SMB_REMOTE_API_URL = "http://127.0.0.1:5173";
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const vite = await getVite();
  // The instance of another organization: assignments, settings and the administrative sections.
  const instanceOrder = ["business.assignments", "business.director_assignments", "business.board_assignments", "business.collegium_assignments",
    "business.settings", "admin.account_preview", "admin.accounts", "admin.navigation", "admin.user_actions", "admin.database"];
  let root;

  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      const method = init.method ?? "GET";
      if (url.pathname === "/api/navigation-order") return jsonResponse({ navigationOrder: instanceOrder });
      if (url.pathname === "/api/access/profile") return jsonResponse({ profile: buildDelegatedProfile() });
      if (url.pathname === "/api/admin/accounts" && method === "GET") return jsonResponse({ accounts: [], canManageProtectedAccounts: false });
      if (url.pathname === "/api/admin/positions" && method === "GET") {
        return jsonResponse({ positions: [buildAdministratorPosition()], canAssignAdminNavigation: false, canManageProtectedPositions: false });
      }
      if (url.pathname === "/api/audit/events" && method === "POST") return jsonResponse({ ok: true });
      throw new Error(`Unexpected request: ${method} ${url.pathname}`);
    };

    const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
    const rootElement = dom.window.document.getElementById("root");
    root = createRoot(rootElement);
    await React.act(async () => root.render(React.createElement(App)));
    await waitFor(React, () => rootElement.querySelector(".admin-accounts-table tbody tr") !== null);
    await React.act(async () => rootElement.querySelector('button[role="tab"][aria-controls="admin-accounts-panel-positions"]')?.click());
    await waitFor(React, () => rootElement.querySelector(".admin-positions-table tbody tr") !== null);
    await React.act(async () => Array.from(rootElement.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Новая должность").click());
    const dialog = rootElement.querySelector('[role="dialog"]');
    const options = Array.from(dialog.querySelectorAll('.admin-account-navigation-option input[type="checkbox"]'));
    assert.deepEqual(
      options.map((input) => input.closest("label")?.textContent?.trim().replace(/ \(.*$/u, "")),
      ["Поручения", "Поручения генерального директора", "Поручения Совета директоров", "Поручения Коллегии", "Настройки"],
    );
    assert.doesNotMatch(dialog.textContent, /Лаборатория|ЖД Вагоны|Огнеупорный цех|Диспетчерская|Обзор|Склад 1С|Производство|План выработки/u);
    assert.deepEqual(options.filter((input) => input.checked).map((input) => input.closest("label")?.textContent?.trim().replace(/ \(.*$/u, "")), ["Настройки"]);
  } finally {
    if (root) await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    if (previousRemoteApiUrl === undefined) delete process.env.VITE_SMB_REMOTE_API_URL;
    else process.env.VITE_SMB_REMOTE_API_URL = previousRemoteApiUrl;
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("tab access matrix saves multiple railway roles and keeps them when enabling all", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://127.0.0.1:5173/" });
  dom.window.matchMedia = () => ({
    matches: false, addEventListener() {}, removeEventListener() {},
  });
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const previousRemoteApiUrl = process.env.VITE_SMB_REMOTE_API_URL;
  process.env.VITE_SMB_REMOTE_API_URL = "http://127.0.0.1:5173";
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const vite = await getVite();
  const position = buildHybridPosition();
  position.navigationItems = position.navigationItems.filter((id) => id !== "admin.database");
  position.railwayWagonAccess = ["sales", "carrier"];
  const writes = [];
  const positionsResponse = () => jsonResponse({
    positions: [position], canAssignAdminNavigation: true, canManageProtectedPositions: true,
  });
  const rootElement = dom.window.document.getElementById("root");
  const root = createRoot(rootElement);
  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      const method = init.method ?? "GET";
      if (url.pathname === "/api/navigation-order") {
        return jsonResponse({ navigationOrder: defaultNavigationOrder });
      }
      if (url.pathname === "/api/access/profile") {
        const profile = buildDelegatedProfile();
        profile.accountType = profile.activeAccess.accountType = "admin";
        profile.activeAccess.position = "administrator";
        return jsonResponse({ profile });
      }
      if (url.pathname === "/api/admin/accounts") {
        return jsonResponse({ accounts: [], canManageProtectedAccounts: true });
      }
      if (url.pathname === "/api/admin/positions") return positionsResponse();
      if (url.pathname === "/api/admin/positions/navigation-access" && method === "PUT") {
        const body = JSON.parse(String(init.body));
        writes.push(body);
        if (!body.enabled) {
          position.navigationItems = position.navigationItems.filter((id) => id !== body.navigationItem);
          position.railwayWagonAccess = "none";
        } else {
          position.navigationItems = [...new Set([...position.navigationItems, body.navigationItem])];
          position.railwayWagonAccess = body.accessLevel ??
            (position.railwayWagonAccess === "none" ? "view" : position.railwayWagonAccess);
        }
        return positionsResponse();
      }
      if (url.pathname === "/api/audit/events" && method === "POST") return jsonResponse({ ok: true });
      throw new Error(`Unexpected request: ${method} ${url.pathname}`);
    };
    const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
    await React.act(async () => root.render(React.createElement(App)));
    await waitFor(React, () => rootElement.querySelector(".admin-accounts-table tbody tr") !== null);
    await React.act(async () => rootElement.querySelector(
      'button[role="tab"][aria-controls="admin-accounts-panel-positions"]',
    ).click());
    await waitFor(React, () => rootElement.querySelector(".admin-positions-table tbody tr") !== null);
    await React.act(async () => Array.from(rootElement.querySelectorAll("button"))
      .find((button) => button.textContent?.trim() === "Доступ по вкладке").click());
    const dialog = rootElement.querySelector('[role="dialog"]');
    const tabSelect = dialog.querySelector(".admin-position-navigation-access-toolbar select");
    await React.act(async () => {
      tabSelect.value = "business.railway_wagons";
      tabSelect.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    const roles = dialog.querySelector('[role="group"]');
    const sales = findCheckbox(roles, "Менеджер по продажам");
    const carrier = findCheckbox(roles, "Сотрудник по работе с РЖД");
    const logistics = findCheckbox(roles, "Директор по логистике");
    assert.equal(sales.checked, true);
    assert.equal(carrier.checked, true);
    await React.act(async () => logistics.click());
    assert.deepEqual(writes.at(-1), {
      navigationItem: "business.railway_wagons", positionIds: [position.id], enabled: true,
      accessLevel: ["sales", "carrier", "logistics"],
    });
    assert.equal(sales.checked, true);
    assert.equal(carrier.checked, true);
    assert.equal(logistics.checked, true);
    await React.act(async () => sales.click());
    assert.deepEqual(writes.at(-1).accessLevel, ["carrier", "logistics"]);
    await React.act(async () => Array.from(dialog.querySelectorAll("button"))
      .find((button) => button.textContent?.trim() === "Вкл. все").click());
    assert.equal("accessLevel" in writes.at(-1), false);
    assert.equal(carrier.checked, true);
    assert.equal(logistics.checked, true);
    const access = dialog.querySelector('input[aria-label^="Доступ к вкладке для должности"]');
    await React.act(async () => access.click());
    assert.equal(writes.at(-1).enabled, false);
    assert.equal(carrier.disabled, true);
    assert.equal(carrier.checked, false);
    await React.act(async () => access.click());
    assert.equal(carrier.disabled, false);
    assert.equal(carrier.checked, false);
    assert.equal(findCheckbox(roles, "Только просмотр").checked, true);
    assert.equal(position.boardAssignmentAccess, "create");
  } finally {
    await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    if (previousRemoteApiUrl === undefined) delete process.env.VITE_SMB_REMOTE_API_URL;
    else process.env.VITE_SMB_REMOTE_API_URL = previousRemoteApiUrl;
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

function findCheckbox(rootElement, labelPrefix) {
  return Array.from(rootElement.querySelectorAll("label")).find((label) =>
    label.textContent?.trim().startsWith(labelPrefix)
  )?.querySelector('input[type="checkbox"]');
}

function findPositionCopySelect(rootElement) {
  return Array.from(rootElement.querySelectorAll("label")).find((label) =>
    label.querySelector("span")?.textContent === "Скопировать доступы из должности"
  )?.querySelector("select");
}

function setNativeInputValue(input, value) {
  const descriptor = Object.getOwnPropertyDescriptor(
    input.constructor.prototype,
    "value",
  );
  descriptor?.set?.call(input, value);
}

function buildDelegatedProfile() {
  return {
    userId: "delegated-user",
    displayName: "Менеджер аккаунтов",
    accountType: "business_owner",
    activeAccess: {
      accountId: "delegated-access",
      accountType: "business_owner",
      position: "accounts-manager",
      positionDisplayName: "Менеджер аккаунтов",
      displayName: "Менеджер аккаунтов",
      scope: { kind: "organization" },
      capabilities: ["platform.manage_users", "platform.manage_access"],
      navigationItems: ["admin.accounts"],
      issuedAt: "2026-08-03T08:00:00.000Z",
    },
    receivedAt: "2026-08-03T08:00:00.000Z",
  };
}

function buildHybridPosition() {
  return {
    id: "hybrid-position",
    displayName: "Руководитель с БД",
    accountType: "business_owner",
    navigationItems: ["business.overview", "admin.database", "business.board_assignments", "business.railway_wagons"],
    capabilities: [
      "business.view_all_statistics",
      "platform.manage_analytics_database",
      "business.view_board_assignments",
      "business.create_board_assignments",
      "business.view_railway_wagons",
      "business.manage_railway_wagon_carriage",
    ],
    boardAssignmentAccess: "create",
    railwayWagonAccess: "carrier",
    assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none",
    showOverviewVisitors: true,
    isProtected: false,
    hasAdminRights: false,
    usageCount: 1,
    createdAt: "2026-08-03T08:00:00.000Z",
  };
}

function buildAdministratorPosition() {
  return {
    id: "administrator",
    displayName: "Администратор",
    accountType: "admin",
    navigationItems: ["admin.accounts"],
    capabilities: ["platform.manage_users", "platform.manage_access"],
    boardAssignmentAccess: "none",
    railwayWagonAccess: "none",
    assignmentInboxAccess: "none", collegiumInitiativeAccess: "none", managerInitiativeAccess: "none",
    showOverviewVisitors: false,
    isProtected: true,
    hasAdminRights: true,
    usageCount: 1,
    createdAt: "2026-08-03T08:00:00.000Z",
  };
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
  assert.fail("Timed out waiting for admin position controls.");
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
    requestAnimationFrame: (callback) => setTimeout(() => callback(Date.now()), 0),
    cancelAnimationFrame: (frameId) => clearTimeout(frameId),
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

test("tab access matrix sets the managers initiative level and shows it apart from the collegium one (задача 153)", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://127.0.0.1:5173/" });
  dom.window.matchMedia = () => ({
    matches: false, addEventListener() {}, removeEventListener() {},
  });
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const previousRemoteApiUrl = process.env.VITE_SMB_REMOTE_API_URL;
  process.env.VITE_SMB_REMOTE_API_URL = "http://127.0.0.1:5173";
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const vite = await getVite();
  const position = {
    ...buildHybridPosition(),
    navigationItems: ["business.collegium_initiatives", "business.manager_initiatives"],
    collegiumInitiativeAccess: "chair",
    managerInitiativeAccess: "participant",
  };
  const writes = [];
  const positionsResponse = () => jsonResponse({
    positions: [position], canAssignAdminNavigation: true, canManageProtectedPositions: true,
  });
  const rootElement = dom.window.document.getElementById("root");
  const root = createRoot(rootElement);
  try {
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      const method = init.method ?? "GET";
      if (url.pathname === "/api/navigation-order") return jsonResponse({ navigationOrder: defaultNavigationOrder });
      if (url.pathname === "/api/access/profile") {
        const profile = buildDelegatedProfile();
        profile.accountType = profile.activeAccess.accountType = "admin";
        profile.activeAccess.position = "administrator";
        return jsonResponse({ profile });
      }
      if (url.pathname === "/api/admin/accounts") return jsonResponse({ accounts: [], canManageProtectedAccounts: true });
      if (url.pathname === "/api/admin/positions") return positionsResponse();
      if (url.pathname === "/api/admin/positions/navigation-access" && method === "PUT") {
        const body = JSON.parse(String(init.body));
        writes.push(body);
        position.managerInitiativeAccess = body.accessLevel;
        return positionsResponse();
      }
      if (url.pathname === "/api/audit/events" && method === "POST") return jsonResponse({ ok: true });
      throw new Error(`Unexpected request: ${method} ${url.pathname}`);
    };
    const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
    await React.act(async () => root.render(React.createElement(App)));
    await waitFor(React, () => rootElement.querySelector(".admin-accounts-table tbody tr") !== null);
    await React.act(async () => rootElement.querySelector(
      'button[role="tab"][aria-controls="admin-accounts-panel-positions"]',
    ).click());
    await waitFor(React, () => rootElement.querySelector(".admin-positions-table tbody tr") !== null);
    await React.act(async () => Array.from(rootElement.querySelectorAll("button"))
      .find((button) => button.textContent?.trim() === "Доступ по вкладке").click());
    const dialog = rootElement.querySelector('[role="dialog"]');
    const tabSelect = dialog.querySelector(".admin-position-navigation-access-toolbar select");
    const levelSelect = () => dialog.querySelector("select.admin-position-navigation-access-level");

    await React.act(async () => {
      tabSelect.value = "business.manager_initiatives";
      tabSelect.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    assert.equal(levelSelect().value, "participant");
    assert.match(levelSelect().getAttribute("aria-label"), /Роль в Инициативах Управленцев/u);
    await React.act(async () => {
      levelSelect().value = "chair";
      levelSelect().dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    assert.deepEqual(writes, [{
      navigationItem: "business.manager_initiatives", positionIds: [position.id], enabled: true, accessLevel: "chair",
    }]);

    await React.act(async () => {
      tabSelect.value = "business.collegium_initiatives";
      tabSelect.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    assert.equal(levelSelect().value, "chair");
    assert.equal(position.collegiumInitiativeAccess, "chair");
  } finally {
    await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    if (previousRemoteApiUrl === undefined) delete process.env.VITE_SMB_REMOTE_API_URL;
    else process.env.VITE_SMB_REMOTE_API_URL = previousRemoteApiUrl;
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("assignment source checkboxes combine registries and may all be cleared", async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://127.0.0.1:5173/" });
  const previousGlobals = captureDomGlobals();
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { AssignmentInboxSourcePicker } = await (await getVite()).ssrLoadModule("/src/AssignmentInboxSourcePicker.tsx");
  const root = createRoot(dom.window.document.getElementById("root"));
  let selected;
  function Harness() {
    const [value, setValue] = React.useState(["director"]);
    selected = value;
    return React.createElement(AssignmentInboxSourcePicker, { value, disabled: false, label: "Реестры", onChange: setValue });
  }
  try {
    await React.act(async () => root.render(React.createElement(Harness)));
    const director = findCheckbox(dom.window.document, "Поручения генерального директора");
    const collegium = findCheckbox(dom.window.document, "Поручения Коллегии");
    const board = findCheckbox(dom.window.document, "Поручения Совета директоров");
    assert.equal(director.checked, true);
    assert.equal(director.disabled, false);
    await React.act(async () => board.click());
    await React.act(async () => collegium.click());
    // Stored in catalog order regardless of the click order.
    assert.deepEqual(selected, ["director", "collegium", "board"]);
    await React.act(async () => director.click());
    await React.act(async () => board.click());
    assert.deepEqual(selected, ["collegium"]);
    // Задача 131: the tab may stay without receiving, showing only controlled registers.
    await React.act(async () => collegium.click());
    assert.equal(selected, "none");
  } finally {
    await React.act(async () => root.unmount());
    restoreDomGlobals(previousGlobals);
    dom.window.close();
  }
});
