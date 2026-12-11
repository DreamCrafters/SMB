import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

const vite = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
test.after(() => vite.close());

const DOM_GLOBAL_NAMES = [
  "document", "Element", "Event", "FormData", "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement",
  "MouseEvent", "navigator", "Node", "window", "IS_REACT_ACT_ENVIRONMENT",
];

const record = {
  id: "brand-1", name: "ША-8", description: "", productClass: "Формованный", applicationIndustry: "",
  normativeDocument: "ГОСТ 390-2018", geometry: "", al2o3: "", fe2o3: "", strength: "",
  createdAt: "2026-08-07T08:00:00.000Z", updatedAt: "2026-08-07T08:00:00.000Z",
};

test("the «Номенклатура» tab shows only the brand journal and reads it from the brand API", async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://127.0.0.1:5173/" });
  const previousGlobals = Object.fromEntries(
    DOM_GLOBAL_NAMES.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
  const previousFetch = globalThis.fetch;
  const window = dom.window;
  const domGlobals = {
    document: window.document, Element: window.Element, Event: window.Event, FormData: window.FormData,
    HTMLElement: window.HTMLElement, HTMLInputElement: window.HTMLInputElement,
    HTMLTextAreaElement: window.HTMLTextAreaElement, MouseEvent: window.MouseEvent,
    navigator: window.navigator, Node: window.Node, window, IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of Object.entries(domGlobals)) {
    Object.defineProperty(globalThis, name, { configurable: true, enumerable: true, value, writable: true });
  }
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const requested = [];
  globalThis.fetch = async (input) => {
    const url = new URL(String(input), "http://127.0.0.1:5173/");
    requested.push(url.pathname);
    return new Response(JSON.stringify({ records: [record] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const { ProductNomenclatureWorkspace } = await vite.ssrLoadModule("/src/ProductBrandJournal.tsx");
  const container = window.document.querySelector("#root");
  const root = createRoot(container);
  try {
    await React.act(async () => {
      root.render(React.createElement(ProductNomenclatureWorkspace, { onShowToast: () => {} }));
    });
    for (let attempt = 0; attempt < 30 && container.querySelector("tbody tr") === null; attempt += 1) {
      await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    }
    // One title: the journal's own heading, not a second page header above it.
    assert.equal(container.querySelectorAll(".eyebrow")[0].textContent, "Номенклатура");
    assert.equal(container.querySelector("h2").textContent, "Журнал марок");
    assert.equal(container.querySelector("h1"), null);
    assert.match(container.querySelector("tbody tr").textContent, /ША-8/u);
    // No laboratory tabs and no other laboratory request: the tab carries the journal alone.
    assert.equal(container.querySelector('[role="tablist"]'), null);
    assert.doesNotMatch(container.textContent, /Сырьё|Банки|ЦЗЛ/u);
    assert.deepEqual([...new Set(requested)], ["/api/laboratory/product-brands"]);
  } finally {
    await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    for (const [name, descriptor] of Object.entries(previousGlobals)) {
      if (descriptor === undefined) delete globalThis[name];
      else Object.defineProperty(globalThis, name, descriptor);
    }
    window.close();
  }
});
