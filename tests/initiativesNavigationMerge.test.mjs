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
  "IS_REACT_ACT_ENVIRONMENT",
];

// One Vite SSR server per file: managed Jino kills files that keep several.
let sharedVite;
async function loadAppModule() {
  sharedVite ??= await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  return sharedVite.ssrLoadModule("/src/App.tsx");
}

test.after(async () => {
  await sharedVite?.close();
});

function buildProfile(navigationItems) {
  return {
    userId: "user-1",
    displayName: "Иванов Иван Иванович",
    accountType: "business_owner",
    activeAccess: {
      accountId: "access-1",
      accountType: "business_owner",
      position: "manager",
      positionDisplayName: "Руководитель",
      displayName: "Руководитель",
      scope: { kind: "organization" },
      capabilities: [],
      navigationItems,
      issuedAt: "2026-11-20T08:00:00.000Z",
    },
    receivedAt: "2026-11-20T08:00:00.000Z",
  };
}

async function renderRail(navigationItems, navigationOrder = defaultNavigationOrder, navigationLabels = {}) {
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div></body></html>',
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { SideRail } = await loadAppModule();
  const container = dom.window.document.getElementById("root");
  const root = createRoot(container);
  const changes = [];
  const render = (ownerTab) => React.act(async () => {
    root.render(React.createElement(SideRail, {
      profile: buildProfile(navigationItems),
      signedInDisplayName: "Иванов Иван Иванович",
      isAdminPreviewMode: false,
      isMobile: false,
      isOpen: true,
      onToggle() {},
      onRequestClose() {},
      onClearSession() {},
      isSessionLoading: false,
      ownerTab,
      workspaceKind: "business",
      onOwnerTabChange: (tab) => changes.push(tab),
      adminTab: "account_preview",
      onAdminTabChange() {},
      navigationOrder,
      navigationLabels,
      pendingRefractoryCount: 0,
      returnedRefractoryCount: 0,
      returnedRefractoryShifts: [],
    }));
  });
  await render("overview");
  return {
    React,
    changes,
    render,
    labels: () => Array.from(container.querySelectorAll(".primary-nav button"), (button) => button.querySelector("span").textContent),
    button: (label) => Array.from(container.querySelectorAll(".primary-nav button")).find((item) => item.querySelector("span").textContent === label),
    async cleanup() {
      await React.act(async () => root.unmount());
      dom.window.close();
      restoreDomGlobals(previousGlobals);
    },
  };
}

test("both initiative tabs collapse into one menu item at the first server position", async () => {
  const navigationItems = ["business.overview", "business.collegium_initiatives", "business.manager_initiatives", "business.settings"];
  // The server order puts the managers tab before the collegium one.
  const navigationOrder = [
    "business.overview",
    "business.manager_initiatives",
    "business.settings",
    "business.collegium_initiatives",
  ];
  const rail = await renderRail(navigationItems, navigationOrder);
  try {
    const labels = rail.labels();
    assert.equal(labels.filter((label) => label === "Инициативы").length, 1);
    assert.equal(labels.some((label) => /Инициативы (Коллегии|Управленцев)/u.test(label)), false);
    // The merged item stands where the first of the two stood: between overview and settings.
    const mergedIndex = labels.indexOf("Инициативы");
    assert.equal(labels.length, 3);
    assert.ok(mergedIndex > 0 && mergedIndex < labels.length - 1, labels.join(" | "));

    // By default it opens the contour of the first item.
    await rail.React.act(async () => rail.button("Инициативы").click());
    assert.deepEqual(rail.changes, ["manager_initiatives"]);
  } finally {
    await rail.cleanup();
  }
});

test("the merged item is active on either tab and opens the contour opened last", async () => {
  const navigationItems = ["business.overview", "business.collegium_initiatives", "business.manager_initiatives"];
  const rail = await renderRail(navigationItems);
  try {
    assert.equal(rail.button("Инициативы").getAttribute("aria-current"), null);
    await rail.React.act(async () => rail.button("Инициативы").click());
    // Collegium comes first in the default server order.
    assert.deepEqual(rail.changes, ["collegium_initiatives"]);

    await rail.render("manager_initiatives");
    assert.equal(rail.button("Инициативы").getAttribute("aria-current"), "page");
    await rail.render("collegium_initiatives");
    assert.equal(rail.button("Инициативы").getAttribute("aria-current"), "page");
    await rail.render("manager_initiatives");
    await rail.render("overview");
    assert.equal(rail.button("Инициативы").getAttribute("aria-current"), null);
    rail.changes.length = 0;
    await rail.React.act(async () => rail.button("Инициативы").click());
    assert.deepEqual(rail.changes, ["manager_initiatives"], "the contour opened last in this page session");
  } finally {
    await rail.cleanup();
  }
});

test("a single initiative contour keeps its ordinary server-named menu item", async () => {
  const rail = await renderRail(["business.overview", "business.manager_initiatives"]);
  try {
    assert.equal(rail.button("Инициативы"), undefined);
    assert.ok(rail.button("Инициативы Управленцев"));
    await rail.React.act(async () => rail.button("Инициативы Управленцев").click());
    assert.deepEqual(rail.changes, ["manager_initiatives"]);
  } finally {
    await rail.cleanup();
  }

  const collegium = await renderRail(
    ["business.overview", "business.collegium_initiatives"],
    defaultNavigationOrder,
    { "business.collegium_initiatives": "Коллегия: идеи" },
  );
  try {
    assert.ok(collegium.button("Коллегия: идеи"), "an admin-renamed single item keeps its server name");
  } finally {
    await collegium.cleanup();
  }
});

test("merging leaves unrelated and locked items untouched", async () => {
  const { mergeInitiativeNavigationItems } = await loadAppModule();
  const item = (id, state = "pending") => ({ id, label: id, description: "", state });
  const items = [
    item("business.overview"),
    item("business.manager_initiatives"),
    item("business.settings"),
    item("business.collegium_initiatives", "active"),
  ];
  const merged = mergeInitiativeNavigationItems(items);
  assert.deepEqual(merged.map(({ id }) => id), ["business.overview", "business.manager_initiatives", "business.settings"]);
  assert.equal(merged[1].state, "active");
  assert.equal(merged[1].label, "Инициативы");
  assert.equal(mergeInitiativeNavigationItems(items, "business.collegium_initiatives")[1].id, "business.collegium_initiatives");

  const single = items.slice(0, 3);
  assert.deepEqual(mergeInitiativeNavigationItems(single), single);
  const locked = [item("business.manager_initiatives", "locked"), item("business.collegium_initiatives")];
  assert.deepEqual(mergeInitiativeNavigationItems(locked), locked);
});

function captureDomGlobals() {
  return Object.fromEntries(
    DOM_GLOBAL_NAMES.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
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
