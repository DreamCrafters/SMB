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
  "document",
  "Element",
  "Event",
  "FormData",
  "HTMLElement",
  "HTMLInputElement",
  "KeyboardEvent",
  "MouseEvent",
  "navigator",
  "Node",
  "window",
  "IS_REACT_ACT_ENVIRONMENT",
];

const comparisonPayload = (reportDate = "2026-12-15") => ({
  availableDates: ["2026-12-15", "2026-12-14"],
  reportDate,
  fileName: "Остатки.xlsx",
  operationalAsOf: "2026-12-15T21:00:00.000Z",
  isReadOnlySource: true,
  rows: [
    {
      key: "brand:b1",
      brandId: "b1",
      brandName: "ША-8",
      nomenclature: "ША-8",
      oneCTonnes: "14750.5",
      operationalTonnes: "12.8",
      differenceTonnes: "14737.7",
      unweightedPieces: 50,
      oneCLines: [
        { warehouse: "Центральный склад", nomenclature: "ША-8", quantity: "10.5" },
        { warehouse: "Склад 2", nomenclature: "ША-8", quantity: "4.25" },
      ],
      positions: [
        { itemId: "i1", releaseDate: "2026-12-01", normativeDocument: "ГОСТ 1", stockPieces: 1000, reservedPieces: 200, palletWeight: "1.28", piecesPerPallet: 100, tonnes: "12.8" },
        { itemId: "i2", releaseDate: "2026-11-20", normativeDocument: "", stockPieces: 50, reservedPieces: 0, palletWeight: null, piecesPerPallet: null, tonnes: null },
      ],
    },
    {
      key: "brand:b2",
      brandId: "b2",
      brandName: "ШБ-5",
      nomenclature: null,
      oneCTonnes: null,
      operationalTonnes: "3",
      differenceTonnes: null,
      unweightedPieces: 0,
      oneCLines: [],
      positions: [
        { itemId: "i3", releaseDate: "2026-12-02", normativeDocument: "ТУ", stockPieces: 300, reservedPieces: 0, palletWeight: "1", piecesPerPallet: 100, tonnes: "3" },
      ],
    },
    {
      key: "1c:прочее",
      brandId: null,
      brandName: null,
      nomenclature: "Прочее",
      oneCTonnes: "2",
      operationalTonnes: "0",
      differenceTonnes: null,
      unweightedPieces: 0,
      oneCLines: [{ warehouse: "Склад 2", nomenclature: "Прочее", quantity: "2" }],
      positions: [],
    },
  ],
});

test("the comparison subtab shows brand rows and opens what each quantity consists of", async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: "http://127.0.0.1:5173/",
  });
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const requests = [];
  let root;
  try {
    const { Warehouse1cWorkspace } = await vite.ssrLoadModule("/src/Warehouse1c.tsx");
    globalThis.fetch = async (input) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      if (url.pathname === "/api/warehouse-1c/comparison") {
        requests.push(url.searchParams.get("reportDate"));
        return jsonResponse(comparisonPayload(url.searchParams.get("reportDate") ?? undefined));
      }
      if (url.pathname === "/api/warehouse-1c/stock-balances") {
        return jsonResponse({ accounts: [], accountCode: "43", availableDates: [] });
      }
      throw new Error(`Unexpected request: ${url.pathname}`);
    };

    const container = dom.window.document.querySelector("#root");
    root = createRoot(container);
    await React.act(async () => {
      root.render(React.createElement(Warehouse1cWorkspace));
    });
    const tab = Array.from(container.querySelectorAll(".laboratory-section-tabs button"))
      .find((button) => button.textContent === "Сравнение с оперативным учётом");
    assert.ok(tab, "Expected the comparison subtab");
    await React.act(async () => tab.click());
    await waitFor(React, () => container.querySelector(".warehouse-1c-comparison-table tbody tr") !== null);

    // Первый запрос без даты: сервер сам берёт последнюю выгрузку.
    assert.deepEqual(requests, [null]);
    assert.deepEqual(
      Array.from(container.querySelectorAll("thead th")).map((cell) => cell.textContent),
      ["Марка", "Наименование в 1С", "1С, т", "Оперативный учёт, т", "Разница, т", "Без веса, шт"],
    );
    assert.deepEqual(readTableRows(container), [
      ["ША-8", "ША-8", "14\u00a0750,5", "12,8", "14\u00a0737,7", "50"],
      ["ШБ-5", "—", "—", "3", "—", "—"],
      ["Не сопоставлено", "Прочее", "2", "—", "—", "—"],
    ]);
    assert.match(container.textContent, /Данные 1С — основной базы/u);

    // Количество оперативного учёта открывает позиции с остатком и бронью на дату.
    const operational = container.querySelector('button[aria-label="Из чего состоит оперативный остаток: ША-8"]');
    assert.ok(operational);
    await React.act(async () => operational.click());
    const dialog = dom.window.document.body.querySelector('[role="dialog"]');
    assert.ok(dialog, "Expected the operational breakdown");
    assert.deepEqual(
      Array.from(dialog.querySelectorAll("thead th")).map((cell) => cell.textContent),
      ["Дата выпуска", "Норматив", "Остаток на дату, шт", "Забронировано на дату, шт", "Вес, т"],
    );
    assert.deepEqual(readTableRows(dialog), [
      ["01.12.2026", "ГОСТ 1", "1\u00a0000", "200", "12,8"],
      ["20.11.2026", "—", "50", "0", "без веса"],
    ]);
    assert.match(dialog.textContent, /без веса поддона ещё 50 шт/u);

    // Клик по фону закрывает окно, клик внутри — нет.
    await React.act(async () => {
      dialog.dispatchEvent(new dom.window.MouseEvent("mousedown", { bubbles: true }));
    });
    assert.ok(dom.window.document.body.querySelector('[role="dialog"]'));
    await React.act(async () => {
      dom.window.document.body.querySelector(".admin-db-modal-backdrop")
        .dispatchEvent(new dom.window.MouseEvent("mousedown", { bubbles: true }));
    });
    assert.equal(dom.window.document.body.querySelector('[role="dialog"]'), null);

    // Количество 1С открывает строки по складам.
    const oneC = container.querySelector('button[aria-label="Из чего состоит остаток 1С: ША-8"]');
    await React.act(async () => oneC.click());
    const oneCDialog = dom.window.document.body.querySelector('[role="dialog"]');
    assert.deepEqual(readTableRows(oneCDialog), [
      ["Центральный склад", "ША-8", "10,5"],
      ["Склад 2", "ША-8", "4,25"],
    ]);
    await React.act(async () => {
      dom.window.document.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    assert.equal(dom.window.document.body.querySelector('[role="dialog"]'), null);

    // Строка без марки и строка без позиций кликабельных количеств не имеют.
    assert.equal(container.querySelector('button[aria-label^="Из чего состоит оперативный остаток: ШБ-5"]') !== null, true);
    assert.equal(container.querySelector('button[aria-label="Из чего состоит оперативный остаток: "]'), null);

    // Дата сравнения выбирается из выгрузок; поиск работает по марке и наименованию.
    const dateSelect = findSelectByLabel(container, "Дата выгрузки");
    assert.deepEqual(Array.from(dateSelect.options).map((option) => option.textContent), ["15.12.2026", "14.12.2026"]);
    await React.act(async () => selectOption(dom.window, dateSelect, "2026-12-14"));
    await waitFor(React, () => requests.length === 2);
    assert.equal(requests[1], "2026-12-14");

    const search = container.querySelector('input[type="search"]');
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(search, "проч");
      search.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.deepEqual(readTableRows(container).map((row) => row[0]), ["Не сопоставлено"]);
  } finally {
    if (root) await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    restoreDomGlobals(previousGlobals);
    dom.window.close();
  }
});

test("the comparison explains an empty store and a report without quantities", async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: "http://127.0.0.1:5173/",
  });
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  let root;
  try {
    const { Warehouse1cWorkspace } = await vite.ssrLoadModule("/src/Warehouse1c.tsx");
    let payload = { availableDates: [], rows: [] };
    globalThis.fetch = async () => jsonResponse(payload);
    const container = dom.window.document.querySelector("#root");
    root = createRoot(container);
    await React.act(async () => {
      root.render(React.createElement(Warehouse1cWorkspace));
    });
    const tab = Array.from(container.querySelectorAll(".laboratory-section-tabs button"))
      .find((button) => button.textContent === "Сравнение с оперативным учётом");
    await React.act(async () => tab.click());
    await waitFor(React, () => /ещё не загружены/u.test(container.textContent));
    assert.equal(container.querySelector("table"), null);

    payload = { availableDates: ["2026-12-15"], reportDate: "2026-12-15", fileName: "Остатки.xlsx", isQuantityMissing: true, rows: [] };
    const refresh = Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Обновить");
    await React.act(async () => refresh.click());
    await waitFor(React, () => /нет количества/u.test(container.textContent));

    payload = { availableDates: ["2026-12-15"], reportDate: "2026-12-15", fileName: "Остатки.xlsx", rows: [] };
    await React.act(async () => refresh.click());
    await waitFor(React, () => /нет ни остатков в оперативном учёте/u.test(container.textContent));
  } finally {
    if (root) await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    restoreDomGlobals(previousGlobals);
    dom.window.close();
  }
});

test("the brand match journal saves a choice at once, marks automatic values and shows a refusal", async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: "http://127.0.0.1:5173/",
  });
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const calls = [];
  const toasts = [];
  let root;
  try {
    const { Warehouse1cBrandMatchesWorkspace } = await vite.ssrLoadModule("/src/Warehouse1cBrandMatches.tsx");
    const nomenclatures = ["ША-8", "ШБ-5", "ШП-1"];
    let state = [
      { brandId: "b1", brandName: "ША-8, т", nomenclature: "ША-8", isAutomatic: true },
      { brandId: "b2", brandName: "ШБ-5", nomenclature: null, isAutomatic: false },
      { brandId: "b3", brandName: "ШП-1", nomenclature: "ШП-1", isAutomatic: false },
    ];
    globalThis.fetch = async (input, init = {}) => {
      const url = new URL(String(input), "http://127.0.0.1:5173/");
      calls.push(`${init.method ?? "GET"} ${url.pathname} ${init.body ?? ""}`);
      if (init.method === "PUT") {
        const brandId = url.pathname.split("/").at(-1);
        const { nomenclature } = JSON.parse(init.body);
        if (brandId === "b2" && nomenclature === "ШП-1") {
          return jsonResponse({ error: { code: "conflict", message: "Это наименование 1С уже сопоставлено с маркой «ШП-1»." } }, 409);
        }
        state = state.map((brand) => brand.brandId === brandId ? { ...brand, nomenclature, isAutomatic: false } : brand);
      }
      return jsonResponse({ brands: state, nomenclatures });
    };

    const container = dom.window.document.querySelector("#root");
    root = createRoot(container);
    await React.act(async () => {
      root.render(React.createElement(Warehouse1cBrandMatchesWorkspace, {
        onShowToast: (title, message, tone) => toasts.push([title, message, tone]),
      }));
    });
    await waitFor(React, () => container.querySelector("tbody tr") !== null);

    // Ровно две колонки; у каждой марки список наименований 1С и пункт «Не сопоставлено».
    assert.deepEqual(
      Array.from(container.querySelectorAll("thead th")).map((cell) => cell.textContent),
      ["Марка в оперативном учёте", "Наименование в 1С"],
    );
    const selects = Array.from(container.querySelectorAll("tbody select"));
    assert.deepEqual(
      Array.from(selects[0].options).map((option) => option.textContent),
      ["Не сопоставлено", "ША-8", "ШБ-5", "ШП-1"],
    );
    assert.deepEqual(selects.map((select) => select.value), ["ША-8", "", "ШП-1"]);
    // Подобранное автоматически помечено, выбранное человеком — нет.
    const rows = Array.from(container.querySelectorAll("tbody tr"));
    assert.match(rows[0].textContent, /подобрано автоматически/u);
    assert.doesNotMatch(rows[2].textContent, /подобрано автоматически/u);

    // Выбор сохраняется сразу и подтверждается тостом.
    await React.act(async () => selectOption(dom.window, selects[1], "ШБ-5"));
    await waitFor(React, () => toasts.length === 1);
    assert.equal(calls.at(-1), 'PUT /api/warehouse-1c/brand-matches/b2 {"nomenclature":"ШБ-5"}');
    assert.deepEqual(toasts[0], ["Сопоставление сохранено", "«ШБ-5» сравнивается с «ШБ-5».", "success"]);
    assert.equal(container.querySelectorAll("tbody select")[1].value, "ШБ-5");

    // «Не сопоставлено» уходит как null.
    await React.act(async () => selectOption(dom.window, container.querySelectorAll("tbody select")[0], ""));
    await waitFor(React, () => toasts.length === 2);
    assert.equal(calls.at(-1), 'PUT /api/warehouse-1c/brand-matches/b1 {"nomenclature":null}');
    assert.equal(container.querySelectorAll("tbody select")[0].value, "");

    // Отказ сервера возвращает прежнее значение и показывает причину.
    await React.act(async () => selectOption(dom.window, container.querySelectorAll("tbody select")[1], "ШП-1"));
    await waitFor(React, () => toasts.length === 3);
    assert.deepEqual(toasts[2], ["Сопоставление не сохранено", "Это наименование 1С уже сопоставлено с маркой «ШП-1».", "warning"]);
    assert.equal(container.querySelectorAll("tbody select")[1].value, "ШБ-5");

    // Поиск по марке.
    const search = container.querySelector('input[type="search"]');
    await React.act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set.call(search, "шп");
      search.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.deepEqual(Array.from(container.querySelectorAll("tbody tr")).map((row) => row.querySelector("td").textContent), ["ШП-1"]);
  } finally {
    if (root) await React.act(async () => root.unmount());
    globalThis.fetch = previousFetch;
    restoreDomGlobals(previousGlobals);
    dom.window.close();
  }
});

function readTableRows(root) {
  return Array.from(root.querySelectorAll("tbody tr")).map((row) =>
    Array.from(row.querySelectorAll("td")).map((cell) => cell.textContent));
}

function findSelectByLabel(root, labelText) {
  const label = Array.from(root.querySelectorAll("label")).find(
    (item) => item.querySelector(":scope > span")?.textContent === labelText,
  );
  const select = label?.querySelector("select");
  assert.ok(select, `Expected select labelled ${labelText}`);
  return select;
}

function selectOption(window, select, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;

  setter.call(select, value);
  select.dispatchEvent(new window.Event("change", { bubbles: true }));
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
  assert.fail("Timed out waiting for the comparison state.");
}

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
    KeyboardEvent: window.KeyboardEvent,
    MouseEvent: window.MouseEvent,
    navigator: window.navigator,
    Node: window.Node,
    window,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of Object.entries(domGlobals)) {
    Object.defineProperty(globalThis, name, { configurable: true, enumerable: true, value, writable: true });
  }
}

function restoreDomGlobals(previousGlobals) {
  for (const [name, descriptor] of Object.entries(previousGlobals)) {
    if (descriptor === undefined) delete globalThis[name];
    else Object.defineProperty(globalThis, name, descriptor);
  }
}
