import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

const DOM_GLOBAL_NAMES = [
  "document",
  "Element",
  "Event",
  "HTMLElement",
  "HTMLInputElement",
  "MouseEvent",
  "navigator",
  "Node",
  "window",
  "IS_REACT_ACT_ENVIRONMENT",
];

const REMOTE_API_URL = "http://127.0.0.1:3000";
const viteServers = new Map();

async function loadViteServer(appEnv) {
  const cached = viteServers.get(appEnv);

  if (cached !== undefined) {
    return cached;
  }

  const previousAppEnv = process.env.VITE_SMB_APP_ENV;
  const previousRemoteApiUrl = process.env.VITE_SMB_REMOTE_API_URL;

  process.env.VITE_SMB_APP_ENV = appEnv;
  process.env.VITE_SMB_REMOTE_API_URL = REMOTE_API_URL;

  try {
    const server = await createServer({
      appType: "custom",
      logLevel: "silent",
      server: { middlewareMode: true },
    });

    viteServers.set(appEnv, server);

    return server;
  } finally {
    restoreEnv("VITE_SMB_APP_ENV", previousAppEnv);
    restoreEnv("VITE_SMB_REMOTE_API_URL", previousRemoteApiUrl);
  }
}

const vite = await loadViteServer("test");

test.after(async () => {
  for (const server of viteServers.values()) {
    await server.close();
  }
});

test("production submission payload keeps dynamic fields for every category", async () => {
  const { readDispatcherSubmissionPayload } = await vite.ssrLoadModule(
    "/src/App.tsx",
  );
  const formData = new FormData();

  formData.set("reportDate", "2026-07-22");
  formData.set("formingBrand1", "  МКР-1  ");
  formData.set("formingFact1", "12,5");
  formData.set("sortingBrand2", "ПБ   5");
  formData.set("sortingFact2", "7,25");
  formData.set("unformedBrand3", "НФ-1");
  formData.set("unformedFact3", "4");
  formData.set("chamotteBrand4", "Ш-1");
  formData.set("chamotteFact4", "3");
  formData.set("jarMeasurement1_1", "2,25");
  formData.set("jarLoaded1", "4,5");
  formData.set("jarShipped1", "1,25");
  formData.set("coshMaster", "  Сидоров С.С.  ");

  assert.deepEqual(
    readDispatcherSubmissionPayload(formData, buildProductionFormDefinition()),
    {
      reportDate: "2026-07-22",
      formingBrand1: "МКР-1",
      formingFact1: "12.5",
      sortingBrand2: "ПБ 5",
      sortingFact2: "7.25",
      unformedBrand3: "НФ-1",
      unformedFact3: "4",
      chamotteBrand4: "Ш-1",
      chamotteFact4: "3",
      jarMeasurement1_1: "2.25",
      jarLoaded1: "4.5",
      jarShipped1: "1.25",
      coshMaster: "Сидоров С.С.",
    },
  );
});

test("forming and sorting facts switch focus on the first mouse press", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();

  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  try {
    const { ProductionCategoryTable } = await vite.ssrLoadModule("/src/App.tsx");
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    await React.act(async () => {
      root.render(
        React.createElement(
          React.Fragment,
          null,
          React.createElement(ProductionCategoryTable, {
            brandLabels: [],
            prefix: "forming",
          }),
          React.createElement(ProductionCategoryTable, {
            brandLabels: [],
            prefix: "sorting",
          }),
        ),
      );
    });

    let previousInput;

    for (const name of ["formingFact1", "sortingFact1"]) {
      const input = dom.window.document.querySelector(`input[name="${name}"]`);

      assert.ok(input instanceof dom.window.HTMLInputElement);
      let firstPressWasNotCancelled;

      await React.act(async () => {
        firstPressWasNotCancelled = input.dispatchEvent(
          new dom.window.MouseEvent("mousedown", {
            bubbles: true,
            button: 0,
            cancelable: true,
          }),
        );
      });

      assert.equal(firstPressWasNotCancelled, false);
      assert.equal(dom.window.document.activeElement, input);
      if (previousInput !== undefined) {
        assert.notEqual(dom.window.document.activeElement, previousInput);
      }

      let repeatedPressWasNotCancelled;

      await React.act(async () => {
        repeatedPressWasNotCancelled = input.dispatchEvent(
          new dom.window.MouseEvent("mousedown", {
            bubbles: true,
            button: 0,
            cancelable: true,
          }),
        );
      });

      assert.equal(repeatedPressWasNotCancelled, true);
      assert.equal(dom.window.document.activeElement, input);
      previousInput = input;
    }

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("production dashboard selects the first section that receives live rows", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();

  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const emptyTables = {
    forming: [],
    sorting: [],
    unformed: [],
    chamotte: [],
    jars: [],
    granulation: [],
  };

  try {
    const { ProductionReportSummaryTable } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    await React.act(async () => {
      root.render(
        React.createElement(ProductionReportSummaryTable, {
          form: undefined,
          submissions: [],
          bankContents: [],
          tables: emptyTables,
          totals: emptyProductionTableTotals(),
        }),
      );
    });

    await React.act(async () => {
      root.render(
        React.createElement(ProductionReportSummaryTable, {
          form: undefined,
          submissions: [],
          bankContents: [],
          tables: {
            ...emptyTables,
            unformed: [
              {
                reportId: "production-today",
                reportDate: "2026-07-18",
                receivedAt: "2026-07-18T18:00:00.000Z",
                facts: [
                  { brand: "ПБ-5", value: 12, monthValue: 12 },
                ],
                dayFact: 12,
                monthFact: 12,
              },
            ],
          },
          totals: {
            ...emptyProductionTableTotals(),
            unformed: { rowCount: 1, dayFact: 12, monthFact: 12 },
          },
        }),
      );
    });

    const activeSection = dom.window.document.querySelector(
      '[aria-label="Таблицы выработки"] button[aria-pressed="true"]',
    );

    assert.equal(activeSection?.textContent, "Неформованная продукция");
    assert.doesNotMatch(
      rootElement.textContent ?? "",
      /Нет данных для выбранной таблицы и периода/u,
    );

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("production dashboard shows visible row count and column totals below section buttons", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();

  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  try {
    const { ProductionReportSummaryTable } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    await React.act(async () => {
      root.render(
        React.createElement(ProductionReportSummaryTable, {
          form: undefined,
          submissions: [],
          bankContents: [],
          tables: {
            forming: [
              {
                reportId: "production-older",
                reportDate: "2026-07-06",
                receivedAt: "2026-07-06T18:00:00.000Z",
                facts: [{ brand: "ШБ-5", value: 93.37, monthValue: 311.73 }],
                dayPlan: 95,
                dayFact: 93.37,
                monthPlan: 380,
                monthFact: 311.73,
                deviation: -68.27,
                yearDeviation: -268.27,
                yearDeviationStartDate: "2026-06-01",
              },
              {
                reportId: "production-latest",
                reportDate: "2026-07-12",
                receivedAt: "2026-07-12T18:00:00.000Z",
                facts: [{ brand: "ШБ-5", value: 0, monthValue: 568.41 }],
                dayFact: 0,
                monthPlan: 760,
                monthFact: 568.41,
                deviation: -191.59,
                yearDeviation: -391.59,
                yearDeviationStartDate: "2026-06-01",
              },
              {
                reportId: "production-middle",
                reportDate: "2026-07-10",
                receivedAt: "2026-07-10T18:00:00.000Z",
                facts: [{ brand: "ШБ-5", value: 82.16, monthValue: 568.41 }],
                dayPlan: 95,
                dayFact: 82.16,
                monthPlan: 760,
                monthFact: 568.41,
                deviation: -191.59,
                yearDeviation: -391.59,
              },
            ],
            sorting: [],
            unformed: [],
            chamotte: [],
            jars: [],
            granulation: [],
          },
          totals: {
            ...emptyProductionTableTotals(),
            forming: {
              rowCount: 3,
              dayPlan: 190,
              dayFact: 175.53,
              monthPlan: 760,
              monthFact: 568.41,
              deviation: -191.59,
              yearDeviation: -391.59,
            },
          },
        }),
      );
    });

    const sectionTabs = dom.window.document.querySelector(
      '[aria-label="Таблицы выработки"]',
    );
    const rowCount = dom.window.document.querySelector(
      ".production-dashboard-row-count",
    );
    const brandFilter = dom.window.document.querySelector(
      ".production-dashboard-brand-filter",
    );
    const totalCells = [
      ...dom.window.document.querySelectorAll(
        ".production-dashboard-totals-row > *",
      ),
    ].map((cell) => cell.textContent);

    assert.equal(rowCount?.textContent, "Строк в таблице: 3");
    assert.equal(sectionTabs?.nextElementSibling, brandFilter);
    assert.equal(brandFilter?.nextElementSibling, rowCount);
    assert.deepEqual(totalCells, [
      "Итого:",
      "—",
      "190",
      "175,53",
      "760",
      "568,41",
      "-191,59",
      "-391,59",
    ]);
    const headings = [
      ...dom.window.document.querySelectorAll(
        ".production-dashboard-headings-row > *",
      ),
    ].map((cell) => cell.textContent);
    assert.equal(headings.at(-2), "Разница");
    // Начало учёта приходит с сервера, а не пишется как «с начала года».
    assert.equal(headings.at(-1), "Разница с\u00a01\u00a0июня");
    const firstRowCells = [
      ...dom.window.document.querySelectorAll("tbody tr:first-child > *"),
    ].map((cell) => cell.textContent);
    assert.equal(firstRowCells.at(-1), "-268,27");

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("forming dashboard filters report rows by product brand", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();
  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  try {
    const { ProductionReportSummaryTable } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    await React.act(async () => {
      root.render(React.createElement(ProductionReportSummaryTable, {
        form: undefined,
        submissions: [],
        bankContents: [],
        tables: {
          forming: [
            {
              reportId: "forming-1",
              reportDate: "2026-08-01",
              receivedAt: "2026-08-01T18:00:00.000Z",
              facts: [{ brand: "МКР-1", value: 5, monthValue: 5 }],
              dayFact: 5,
              monthFact: 5,
            },
            {
              reportId: "forming-2",
              reportDate: "2026-08-02",
              receivedAt: "2026-08-02T18:00:00.000Z",
              facts: [{ brand: "МКР-2", value: 7, monthValue: 7 }],
              dayFact: 7,
              monthFact: 12,
              deviation: -3,
              yearDeviation: -33,
            },
          ],
          sorting: [],
          unformed: [],
          chamotte: [],
          jars: [],
          granulation: [],
        },
        totals: {
          ...emptyProductionTableTotals(),
          forming: {
            rowCount: 2,
            dayFact: 12,
            monthFact: 12,
            deviation: -3,
            yearDeviation: -33,
          },
        },
      }));
    });

    const readLastCells = () => [
      ...rootElement.querySelectorAll(
        ".production-dashboard-totals-row > *:last-child, tbody tr:last-child > *:last-child",
      ),
    ].map((cell) => cell.textContent);
    assert.deepEqual(readLastCells(), ["-33", "-33"]);

    const brandFilter = rootElement.querySelector(
      'input[aria-label="Фильтр по марке"]',
    );
    assert.ok(brandFilter instanceof dom.window.HTMLInputElement);

    await React.act(async () => {
      setNativeInputValue(brandFilter, " мкр-2 ");
      brandFilter.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });

    assert.equal(
      rootElement.querySelector(".production-dashboard-row-count")?.textContent,
      "Строк в таблице: 1",
    );
    assert.match(rootElement.textContent ?? "", /МКР-2/u);
    assert.doesNotMatch(rootElement.textContent ?? "", /МКР-1/u);
    // План по маркам не распределяется: годовая разница скрыта вместе с обычной.
    assert.deepEqual(readLastCells(), ["—", "—"]);

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("sorting dashboard filters report rows by product brand", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();
  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  try {
    const { ProductionReportSummaryTable } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    await React.act(async () => {
      root.render(React.createElement(ProductionReportSummaryTable, {
        form: undefined,
        submissions: [],
        bankContents: [],
        tables: {
          forming: [],
          sorting: [
            {
              reportId: "sorting-1",
              reportDate: "2026-08-01",
              receivedAt: "2026-08-01T18:00:00.000Z",
              facts: [{ brand: "МКР-1", value: 5, monthValue: 5 }],
              dayFact: 5,
              monthFact: 5,
            },
            {
              reportId: "sorting-2",
              reportDate: "2026-08-02",
              receivedAt: "2026-08-02T18:00:00.000Z",
              facts: [{ brand: "МКР-2", value: 7, monthValue: 7 }],
              dayFact: 7,
              monthFact: 12,
            },
          ],
          unformed: [],
          chamotte: [],
          jars: [],
          granulation: [],
        },
        totals: {
          ...emptyProductionTableTotals(),
          sorting: { rowCount: 2, dayFact: 12, monthFact: 12 },
        },
      }));
    });

    const brandFilter = rootElement.querySelector(
      'input[aria-label="Фильтр по марке"]',
    );
    assert.ok(brandFilter instanceof dom.window.HTMLInputElement);

    await React.act(async () => {
      setNativeInputValue(brandFilter, " мкр-2 ");
      brandFilter.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });

    assert.equal(
      rootElement.querySelector(".production-dashboard-row-count")?.textContent,
      "Строк в таблице: 1",
    );
    assert.match(rootElement.textContent ?? "", /МКР-2/u);
    assert.doesNotMatch(rootElement.textContent ?? "", /МКР-1/u);

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("brand dashboards show the current-month plan in the header", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();
  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  try {
    const { ProductionReportSummaryTable } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);
    const buildRow = (reportId, brand) => ({
      reportId,
      reportDate: "2026-11-12",
      receivedAt: "2026-11-12T18:00:00.000Z",
      facts: [{ brand, value: 5, monthValue: 5 }],
      dayPlan: 98,
      dayFact: 5,
      monthPlan: 784,
      monthFact: 5,
      deviation: -779,
    });
    const render = (section, monthOverview) => React.act(async () => {
      root.render(React.createElement(ProductionReportSummaryTable, {
        form: undefined,
        submissions: [],
        bankContents: [],
        section,
        onSectionChange() {},
        monthOverview,
        tables: {
          forming: [buildRow("forming-1", "МКР-1")],
          sorting: [buildRow("sorting-1", "ШБ-5")],
          unformed: [buildRow("unformed-1", "Бетон БТ-1")],
          chamotte: [buildRow("chamotte-1", "ШГР-28")],
          jars: [],
          granulation: [],
        },
        totals: emptyProductionTableTotals(),
      }));
    });
    const readMonthPlanHeader = () => Array.from(
      rootElement.querySelectorAll(".production-dashboard-headings-row th"),
    ).find((header) => header.textContent.startsWith("Месяц, план"));
    const monthOverview = {
      month: "2026-11",
      totalFact: 20,
      forming: { monthFact: 5, todayFact: 5, monthlyPlan: 2940.5 },
      sorting: { monthFact: 5, todayFact: 5, monthlyPlan: 1800 },
      unformed: { monthFact: 5, todayFact: 5, monthlyPlan: null },
      // Локальный тестовый режим планов не знает и поле не присылает.
      chamotte: { monthFact: 5, todayFact: 5 },
      granulation: { monthFact: 0, todayFact: 0 },
    };

    await render("forming", monthOverview);
    assert.equal(
      readMonthPlanHeader().querySelector(".production-dashboard-month-plan")
        ?.textContent.replace(/\s/gu, " "),
      "на ноябрь: 2 940,5",
    );
    // Подпись колонки для «Настроить колонки» остаётся прежней.
    assert.equal(
      readMonthPlanHeader().dataset.tableColumnLabel,
      "Месяц, план",
    );

    // План категории по маркам не распределяется: при фильтре подписи нет.
    const brandFilter = rootElement.querySelector(
      'input[aria-label="Фильтр по марке"]',
    );
    await React.act(async () => {
      setNativeInputValue(brandFilter, "мкр");
      brandFilter.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.equal(
      rootElement.querySelector(".production-dashboard-month-plan"),
      null,
    );

    await render("sorting", monthOverview);
    assert.equal(
      rootElement.querySelector(".production-dashboard-month-plan")
        ?.textContent.replace(/\s/gu, " "),
      "на ноябрь: 1 800",
    );
    await render("unformed", monthOverview);
    assert.equal(
      rootElement.querySelector(".production-dashboard-month-plan")?.textContent,
      "на ноябрь: не задан",
    );
    await render("chamotte", monthOverview);
    assert.equal(
      rootElement.querySelector(".production-dashboard-month-plan"),
      null,
    );
    await render("sorting", undefined);
    assert.equal(
      rootElement.querySelector(".production-dashboard-month-plan"),
      null,
    );
    assert.equal(readMonthPlanHeader().textContent, "Месяц, план");

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("production dashboard totals follow the selected jars and granulation table", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();

  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  try {
    const { ProductionReportSummaryTable } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    // Задача 99: раздел выбирается снаружи, поэтому тест повторяет поведение
    // реального родителя — хранит выбор и возвращает его в таблицу.
    function ProductionReportSummaryHost(props) {
      const [section, setSection] = React.useState(undefined);

      return React.createElement(ProductionReportSummaryTable, {
        ...props,
        section,
        onSectionChange: setSection,
      });
    }

    await React.act(async () => {
      root.render(
        React.createElement(ProductionReportSummaryHost, {
          form: undefined,
          submissions: [],
          bankContents: [{ bankNumber: 1, materialLabel: "ШКИ" }],
          tables: {
            forming: [],
            sorting: [],
            unformed: [],
            chamotte: [],
            jars: [
              {
                reportId: "production-jars",
                reportDate: "2026-07-18",
                receivedAt: "2026-07-18T18:00:00.000Z",
                jarNumber: 1,
                start: 120,
                end: 100,
                consumption: 20,
                shipmentStart: 118.5,
                shipmentEnd: 94,
                shipmentConsumption: 24.5,
              },
              {
                reportId: "production-jars",
                reportDate: "2026-07-18",
                receivedAt: "2026-07-18T18:00:00.000Z",
                jarNumber: 2,
                start: 80,
                end: 60,
                consumption: 20,
                shipmentStart: 70,
                shipmentEnd: 55,
                shipmentConsumption: 15,
              },
            ],
            granulation: [
              {
                reportId: "production-granulation-older",
                reportDate: "2026-07-17",
                receivedAt: "2026-07-17T18:00:00.000Z",
                platesInOperation: 2,
                millHours: 3.5,
                fraction1630Day: 1.2,
                fraction1630Month: 4.2,
                fraction1218Day: 0.8,
                fraction1218Month: 2.8,
              },
              {
                reportId: "production-granulation-latest",
                reportDate: "2026-07-18",
                receivedAt: "2026-07-18T18:00:00.000Z",
                platesInOperation: 3,
                millHours: 4.5,
                fraction1630Day: 1.3,
                fraction1630Month: 5.5,
                fraction1218Day: 1.2,
                fraction1218Month: 4,
              },
            ],
          },
          totals: {
            ...emptyProductionTableTotals(),
            jars: {
              rowCount: 2,
              start: 200,
              end: 160,
              consumption: 40,
              shipmentStart: 188.5,
              shipmentEnd: 149,
              shipmentConsumption: 39.5,
            },
            granulation: {
              rowCount: 2,
              platesInOperation: 5,
              millHours: 8,
              fraction1630Day: 2.5,
              fraction1630Month: 5.5,
              fraction1218Day: 2,
              fraction1218Month: 4,
            },
          },
        }),
      );
    });

    const readTotals = () => [
      ...dom.window.document.querySelectorAll(
        ".production-dashboard-totals-row > *",
      ),
    ].map((cell) => cell.textContent);

    assert.equal(
      dom.window.document.querySelector(".production-dashboard-row-count")
        ?.textContent,
      "Строк в таблице: 2",
    );
    assert.deepEqual(readTotals(), [
      "Итого:",
      "—",
      "—",
      "200",
      "188,5",
      "160",
      "149",
      "40",
      "39,5",
    ]);

    const granulationButton = [...dom.window.document.querySelectorAll(
      '[aria-label="Таблицы выработки"] button',
    )].find((button) => button.textContent === "Участок грануляции");

    assert.ok(granulationButton instanceof dom.window.HTMLElement);

    await React.act(async () => {
      granulationButton.click();
    });

    assert.equal(
      dom.window.document.querySelector(".production-dashboard-row-count")
        ?.textContent,
      "Строк в таблице: 2",
    );
    assert.deepEqual(readTotals(), [
      "Итого:",
      "5",
      "8",
      "2,5",
      "5,5",
      "2",
      "4",
    ]);

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("jar dashboard table shows the current bank content next to the number", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();

  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  try {
    const { ProductionReportSummaryTable } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);

    await React.act(async () => {
      root.render(
        React.createElement(ProductionReportSummaryTable, {
          form: undefined,
          submissions: [],
          bankContents: [{ bankNumber: 1, materialLabel: "ШКИ" }],
          tables: {
            forming: [],
            sorting: [],
            unformed: [],
            chamotte: [],
            jars: [
              {
                reportId: "production-today",
                reportDate: "2026-07-18",
                receivedAt: "2026-07-18T18:00:00.000Z",
                jarNumber: 1,
                start: 120,
                end: 100,
                consumption: 20,
                shipmentStart: 118.5,
                shipmentEnd: 94,
                shipmentConsumption: 24.5,
              },
              {
                reportId: "production-today",
                reportDate: "2026-07-18",
                receivedAt: "2026-07-18T18:00:00.000Z",
                jarNumber: 2,
                start: 80,
                end: 60,
                consumption: 20,
              },
            ],
            granulation: [],
          },
          totals: {
            ...emptyProductionTableTotals(),
            jars: {
              rowCount: 2,
              start: 200,
              end: 160,
              consumption: 40,
              shipmentStart: 118.5,
              shipmentEnd: 94,
              shipmentConsumption: 24.5,
            },
          },
        }),
      );
    });

    const headers = [
      ...dom.window.document.querySelectorAll(
        ".production-dashboard-headings-row th",
      ),
    ].map((cell) => cell.textContent);
    const firstRow = [
      ...dom.window.document.querySelectorAll(
        ".production-dashboard-table tbody tr:first-child td",
      ),
    ].map((cell) => cell.textContent);
    const secondRow = [
      ...dom.window.document.querySelectorAll(
        ".production-dashboard-table tbody tr:nth-child(2) td",
      ),
    ].map((cell) => cell.textContent);

    assert.deepEqual(headers, [
      "Дата",
      "Банка",
      "Содержимое",
      "Начало по замерам",
      "Начало по отгрузкам",
      "Конец по замерам",
      "Конец по отгрузкам",
      "Расход по замерам",
      "Расход по отгрузкам",
    ]);
    assert.equal(firstRow[1], "1");
    assert.equal(firstRow[2], "ШКИ");
    assert.deepEqual(firstRow.slice(3), [
      "120",
      "118,5",
      "100",
      "94",
      "20",
      "24,5",
    ]);
    assert.equal(secondRow[1], "2");
    assert.equal(secondRow[2], "Не назначено");

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

for (const { label, appEnv, expectedCreateButtons } of [
  {
    label: "test dispatcher mode",
    appEnv: "test",
    expectedCreateButtons: 0,
  },
  {
    label: "production dispatcher mode",
    appEnv: "production",
    expectedCreateButtons: 0,
  },
  // Предпросмотр админа больше не отдельный режим формы: он работает так же,
  // как боевой диспетчерский, поэтому отдельного сценария у формы нет.
]) {
test(`production form loads all saved data by date in ${label}`, async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const initialDateRequestStarted = createDeferred();
  const initialDateResponseRelease = createDeferred();
  const selectedDateRequestStarted = createDeferred();
  const selectedDateResponseRelease = createDeferred();
  const emptyDateRequestStarted = createDeferred();
  const emptyDateResponseRelease = createDeferred();
  const requestedUrls = [];

  installDomGlobals(dom.window);
  globalThis.fetch = async (endpoint) => {
    const url = String(endpoint);
    requestedUrls.push(url);

    if (url.includes("/api/production-brands")) {
      return jsonResponse({
        labels: ["МКР-1", "ПБ-5"],
      });
    }

    if (url.includes("/api/dispatcher/production-bank-contents")) {
      const bankReportDate =
        new URL(url).searchParams.get("date") ?? "2026-07-18";
      const previousBankDate = new Date(`${bankReportDate}T00:00:00.000Z`);
      previousBankDate.setUTCDate(previousBankDate.getUTCDate() - 1);
      return jsonResponse({
        reportDate: bankReportDate,
        previousReportDate: previousBankDate.toISOString().slice(0, 10),
        bankContents: [
          { bankNumber: 1, materialLabel: "ШКИ-66" },
          { bankNumber: 2, materialLabel: "ШГР-1" },
        ],
        bankMeasurements: bankReportDate === "2026-07-18"
          ? [
              {
                bankNumber: 1,
                start: 105,
                shipmentStart: 108,
                end: 110,
                shipmentEnd: 120,
              },
              {
                bankNumber: 2,
                start: 205,
                shipmentStart: 208,
                end: 210,
                shipmentEnd: 220,
              },
              {
                bankNumber: 3,
                start: 305,
                shipmentStart: 308,
                end: 310,
                shipmentEnd: 320,
              },
            ]
          : [
              { bankNumber: 1 },
              { bankNumber: 2 },
              { bankNumber: 3 },
            ],
        bankInput: {
          currentAssignments: [
            {
              assignmentId: "assignment-1",
              bankNumber: 1,
              materialLabel: "ШКИ-66",
              bulkDensityTonsPerCubicMeter: 1.1,
              bulkDensitySource: "rotary_kiln_2_journal",
              bulkDensityLatestRecordDate: "2026-07-17",
              assignedAt: "2026-07-17T08:00:00.000Z",
            },
            {
              assignmentId: "assignment-2",
              bankNumber: 2,
              materialLabel: "ШГР-1",
              bulkDensityTonsPerCubicMeter: 2,
              bulkDensitySource: "rotary_kiln_2_journal",
              assignedAt: "2026-07-17T08:00:00.000Z",
            },
          ],
          volumeReference: {
            points: [
              { heightMeters: 0, volumeCubicMeters: 0 },
              { heightMeters: 2, volumeCubicMeters: 90 },
              { heightMeters: 4, volumeCubicMeters: 110 },
            ],
          },
          coshMasterOptions: ["Сидоров С.С."],
          previousShipments: [
            {
              bankNumber: 1,
              materialLabel: "ШКИ-66",
              shipmentMassTons: 118.5,
            },
          ],
        },
        bankReport: bankReportDate === "2026-07-18"
          ? {
              reportDate: "2026-07-18",
              shiftNumber: 2,
              coshMaster: "Сидоров С.С.",
              banks: [
                {
                  bankNumber: 1,
                  materialLabel: "ШКИ-66",
                  measurements: [2, 2.2, 2.1, 2.3],
                  averageHeightMeters: 2.15,
                  bulkDensityTonsPerCubicMeter: 1.1,
                  bulkDensityLatestRecordDate: "2026-07-17",
                  volumeCubicMeters: 100,
                  materialMassTons: 110,
                  loadedTons: 15,
                  shippedTons: 5,
                  shipmentMassTons: 120,
                },
                {
                  bankNumber: 2,
                  materialLabel: "ШГР-1",
                  measurements: [3],
                  averageHeightMeters: 3,
                  bulkDensityTonsPerCubicMeter: 2,
                  volumeCubicMeters: 105,
                  materialMassTons: 210,
                  shipmentMassTons: 220,
                },
                {
                  bankNumber: 3,
                  measurements: [4],
                  averageHeightMeters: 4,
                  volumeCubicMeters: 110,
                  materialMassTons: 310,
                  shipmentMassTons: 320,
                },
              ],
            }
          : undefined,
      });
    }

    if (url.includes("/api/production-plans/daily")) {
      return jsonResponse({
        plan: {
          date: "2026-07-18",
          values: {
            forming: 8,
            sorting: 7,
            unformed: 6,
            chamotte: 5,
          },
          monthToDate: {
            forming: { monthPlan: 160, monthFactBeforeDay: 120 },
            sorting: { monthPlan: 130, monthFactBeforeDay: 119 },
            unformed: { monthPlan: 90, monthFactBeforeDay: 85 },
            chamotte: { monthPlan: 70, monthFactBeforeDay: 70 },
          },
        },
      });
    }

    if (
      url.includes("/api/dispatcher/submissions") &&
      url.includes("formId=production") &&
      url.includes("reportDate=2026-07-18")
    ) {
      selectedDateRequestStarted.resolve();
      await selectedDateResponseRelease.promise;
      return jsonResponse({
        submissions: [
          {
            id: "production-2026-07-18-latest",
            formId: "production",
            formTitle: "Выработка",
            payload: {
              reportDate: "18.07.2026",
              formingDay: "12.5",
              formingProductBrand: "МКР-1",
              sortingDay: "3",
              sortingProductBrand: "ПБ-5",
              unformedBrand3: "ПБ-5",
              unformedFact3: "4",
              unformedBrand4: "МКР-1",
              unformedFact4: "1.5",
              chamotteBrand1: "МКР-1",
              chamotteFact1: "2",
              chamotteBrand2: "ПБ-5",
              chamotteFact2: "3.5",
              jarStart1: "10",
              jarShipmentStart1: "118.5",
              jarShipmentEnd1: "94",
              granulationFraction1630Day: "2",
            },
            summary: "Выработка за 18.07.2026",
            status: "received",
            submittedByAccountId: "dispatcher-1",
            submittedAt: "2026-07-18T18:00:00.000Z",
            receivedAt: "2026-07-18T18:00:01.000Z",
          },
        ],
        productionReportTables: emptyProductionTables(),
        productionReportTableTotals: emptyProductionTableTotals(),
        productionMonthOverview: null,
        openIncidents: [],
        bankContents: [],
        receivedAt: "2026-07-18T18:00:02.000Z",
        summary: {
          total: 1,
          byForm: [
            { formId: "production", formTitle: "Выработка", count: 1 },
          ],
        },
      });
    }

    if (
      url.includes("/api/dispatcher/submissions") &&
      url.includes("reportDate=2026-07-17")
    ) {
      emptyDateRequestStarted.resolve();
      await emptyDateResponseRelease.promise;
      return jsonResponse({
        submissions: [],
        productionReportTables: emptyProductionTables(),
        productionReportTableTotals: emptyProductionTableTotals(),
        productionMonthOverview: null,
        openIncidents: [],
        bankContents: [],
        receivedAt: "2026-07-17T00:00:00.000Z",
        summary: { total: 0, byForm: [] },
      });
    }

    if (url.includes("/api/dispatcher/submissions")) {
      initialDateRequestStarted.resolve();
      await initialDateResponseRelease.promise;
      return jsonResponse({
        submissions: [],
        productionReportTables: emptyProductionTables(),
        productionReportTableTotals: emptyProductionTableTotals(),
        productionMonthOverview: null,
        openIncidents: [],
        bankContents: [],
        receivedAt: "2026-07-19T00:00:00.000Z",
        summary: { total: 0, byForm: [] },
      });
    }

    throw new Error(`Unexpected request: ${url}`);
  };

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  let root;

  try {
    const vite = await loadViteServer(appEnv);
    const { DispatcherProductionReportFormBody } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    root = createRoot(rootElement);
    const form = buildProductionFormDefinition();

    await React.act(async () => {
      root.render(
        React.createElement(
          "form",
          null,
          React.createElement(DispatcherProductionReportFormBody, {
            form,
            isSubmitting: false,
            onResetStatus: () => undefined,
            status: "",
          }),
        ),
      );
    });
    await waitForSignal(
      initialDateRequestStarted.promise,
      "The initial production report request did not start",
    );
    await React.act(async () => {
      initialDateResponseRelease.resolve();
      await initialDateResponseRelease.promise;
    });

    const reportDateInput = rootElement.querySelector(
      'input[name="reportDate"]',
    );

    await React.act(async () => {
      setNativeInputValue(reportDateInput, "2026-07-18");
      reportDateInput.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
    });
    await waitForSignal(
      selectedDateRequestStarted.promise,
      "The saved production report request did not start",
    );
    assert.ok(
      requestedUrls.some(
        (url) =>
          url.includes("formId=production") &&
          url.includes("reportDate=2026-07-18"),
      ),
      "The saved production report was not requested for the selected date",
    );
    await React.act(async () => {
      selectedDateResponseRelease.resolve();
      await selectedDateResponseRelease.promise;
    });

    assert.equal(
      rootElement.querySelector('input[name="formingFact1"]')?.value,
      "12.5",
    );
    assert.equal(
      rootElement.querySelector('input[name="formingBrand1"]')?.value,
      "МКР-1",
    );
    assert.equal(
      rootElement.querySelector('input[name="unformedBrand3"]')?.value,
      "ПБ-5",
    );
    assert.equal(
      rootElement.querySelector('input[name="unformedFact3"]')?.value,
      "4",
    );
    assert.equal(
      rootElement.querySelector('input[name="jarStart1"]')?.value,
      "10",
    );
    assert.equal(
      rootElement.querySelector('input[name="jarEnd1"]')?.value,
      "100.65",
    );
    assert.equal(
      rootElement.querySelector('input[name="jarShipmentStart1"]')?.value,
      "118.5",
    );
    assert.equal(
      rootElement.querySelector('input[name="jarShipmentEnd1"]')?.value,
      "128.5",
    );
    assert.equal(
      rootElement.querySelector('input[name="jarStart1"]')?.type,
      "hidden",
    );
    assert.equal(
      rootElement.querySelector('input[name="jarShipmentStart1"]')?.type,
      "hidden",
    );
    const bankTable = rootElement.querySelector(
      ".dispatcher-bank-detail-table",
    );
    assert.ok(bankTable);
    const bankInputs = Array.from(
      bankTable.querySelectorAll(
        'tbody input:not([type="hidden"]):not([type="checkbox"])',
      ),
    );
    assert.equal(bankInputs.length, 19);
    assert.equal(
      bankInputs.every((input) => !input.disabled && !input.readOnly),
      true,
    );
    // Задача 103: пустая банка отмечается галочкой, по одной на банку.
    const emptyBankToggles = Array.from(
      bankTable.querySelectorAll('tbody input[type="checkbox"]'),
    );
    assert.equal(emptyBankToggles.length, 3);
    assert.equal(
      emptyBankToggles.every((input) => !input.disabled),
      true,
    );
    assert.equal(
      bankTable.querySelector('input[name="jarMeasurement1_1"]')?.value,
      "2",
    );
    assert.equal(
      bankTable.querySelector('input[name="jarLoaded1"]')?.value,
      "15",
    );
    assert.equal(
      bankTable.querySelector('input[name="coshMaster"]')?.value,
      "Сидоров С.С.",
    );
    assert.equal(
      bankTable.querySelector('input[name="jarMeasurement1_1"]')?.required,
      true,
    );
    assert.equal(
      bankTable.querySelector('input[name="coshMaster"]')?.required,
      true,
    );
    assert.deepEqual(
      Array.from(bankTable.querySelectorAll("thead th"), (cell) =>
        cell.textContent.trim().replace(/\s+/gu, " "),
      ),
      ["Показатель", "Банка I ШКИ-66", "Банка II ШГР-1", "Банка III Не назначено"],
    );
    assert.deepEqual(
      Array.from(bankTable.querySelectorAll("tbody th"), (cell) =>
        cell.textContent.trim().replace(/\s+/gu, " "),
      ),
      [
        // Задача 103: отметка пустой банки стоит перед замерами.
        "Банка пустая",
        "Замер 1, м",
        "Замер 2, м",
        "Замер 3, м",
        "Замер 4, м",
        "Среднее значение, м",
        "Насыпная плотность, т/м³",
        "Объём по замерам, м³",
        "Расчётный вес по замерам, т",
        "Засыпали, т",
        "Отгрузили, т",
        "Расчётный вес по отгрузкам, т",
        "Отображение в отчётах, т",
        "Мастер ЦОШ",
      ],
    );
    assert.match(
      bankTable.textContent ?? "",
      /100,65.*128,5/u,
    );
    assert.equal(
      rootElement.querySelector(
        'input[name="granulationFraction1630Day"]',
      )?.value,
      "2",
    );
    assert.match(rootElement.textContent ?? "", /Внести изменения/u);
    assert.ok(
      requestedUrls.some((url) => url.includes("/api/production-plans/daily")),
    );
    assert.ok(
      requestedUrls.some(
        (url) =>
          url.includes("/api/dispatcher/production-bank-contents") &&
          url.includes("date=2026-07-18"),
      ),
    );
    assert.match(
      rootElement.querySelector(
        ".production-report-split-bottom .production-report-section-note",
      )?.textContent ?? "",
      /Сводка ЦОШ за 18\.07\.2026, смена 2/u,
    );
    {
      const firstBankMeasurement = bankTable.querySelector(
        'input[name="jarMeasurement1_1"]',
      );
      assert.ok(firstBankMeasurement);
      await React.act(async () => {
        setNativeInputValue(firstBankMeasurement, "1,5");
        firstBankMeasurement.dispatchEvent(
          new dom.window.Event("input", { bubbles: true }),
        );
      });
      assert.equal(firstBankMeasurement.value, "1.5");

      const bankMeasurementInputs = [1, 2, 3, 4].map((index) =>
        rootElement.querySelector(`input[name="jarMeasurement1_${index}"]`),
      );
      const readBankMeasurements = () =>
        bankMeasurementInputs.map((input) => input?.value);
      const savedMeasurements = readBankMeasurements();

      await React.act(async () => emptyBankToggles[0].click());

      // Задача 103: пустая банка — самый глубокий замер по справочнику, а не ноль.
      assert.deepEqual(readBankMeasurements(), ["4", "4", "4", "4"]);
      assert.equal(emptyBankToggles[0].checked, true);

      await React.act(async () => emptyBankToggles[0].click());

      assert.deepEqual(readBankMeasurements(), ["", "", "", ""]);

      // Возвращаем форму в исходное состояние для остальных проверок.
      await React.act(async () => {
        for (const [index, input] of bankMeasurementInputs.entries()) {
          if (input === null) continue;
          setNativeInputValue(input, savedMeasurements[index] ?? "");
          input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
        }
      });
      assert.deepEqual(readBankMeasurements(), savedMeasurements);
    }
    assert.ok(
      requestedUrls.some((url) => url.includes("/api/production-brands")),
    );
    assert.match(
      rootElement.querySelector(".production-report-daily-plan")?.textContent ?? "",
      /Формовка8.*Сортировка7.*Неформованная продукция, контейнеры6.*Цех обжига шамота5/u,
    );
    for (const [label, monthPlan, monthFact, deviation] of [
      ["Формовка", "160", "132,5", "-27,5"],
      ["Сортировка", "130", "122", "-8"],
      ["Неформованная продукция, контейнеры", "90", "90,5", "0,5"],
      ["Цех обжига шамота", "70", "75,5", "5,5"],
    ]) {
      const monthPlanOutput = rootElement.querySelector(
        `output[aria-label="${label}: план за месяц"]`,
      );
      const deviationOutput = rootElement.querySelector(
        `output[aria-label="${label}: отклонение"]`,
      );
      const monthFactOutput = rootElement.querySelector(
        `output[aria-label="${label}: факт за месяц"]`,
      );

      assert.equal(monthPlanOutput?.textContent, monthPlan);
      assert.equal(monthFactOutput?.textContent, monthFact);
      assert.equal(deviationOutput?.textContent, deviation);
      assert.equal(monthPlanOutput?.hasAttribute("name"), false);
      assert.equal(monthFactOutput?.hasAttribute("name"), false);
      assert.equal(deviationOutput?.hasAttribute("name"), false);
    }

    assert.equal(
      rootElement.querySelectorAll('input[placeholder="Факт за сутки"]').length,
      6,
    );

    const formingFactInput = rootElement.querySelector(
      'input[name="formingFact1"]',
    );
    const chamotteFactInput = rootElement.querySelector(
      'input[name="chamotteFact1"]',
    );

    await React.act(async () => {
      setNativeInputValue(formingFactInput, "");
      formingFactInput.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
    });

    assert.equal(formingFactInput.required, false);
    assert.equal(rootElement.querySelector("form")?.checkValidity(), true);

    await React.act(async () => {
      setNativeInputValue(formingFactInput, "20");
      formingFactInput.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
      setNativeInputValue(chamotteFactInput, "4");
      chamotteFactInput.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
    });

    assert.equal(
      rootElement.querySelector(
        'output[aria-label="Формовка: факт за месяц"]',
      )?.textContent,
      "140",
    );
    assert.equal(
      rootElement.querySelector(
        'output[aria-label="Формовка: отклонение"]',
      )?.textContent,
      "-20",
    );
    assert.equal(
      rootElement.querySelector(
        'output[aria-label="Цех обжига шамота: отклонение"]',
      )?.textContent,
      "7,5",
    );
    const addBrandButtons = rootElement.querySelectorAll(
      'button[aria-label="Добавить новую марку"]',
    );
    assert.equal(addBrandButtons.length, expectedCreateButtons);

    await React.act(async () => {
      setNativeInputValue(reportDateInput, "2026-07-17");
      reportDateInput.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
    });
    await waitForSignal(
      emptyDateRequestStarted.promise,
      "The empty production report request did not start",
    );
    assert.ok(
      requestedUrls.some((url) => url.includes("reportDate=2026-07-17")),
      "The empty production report was not requested for the selected date",
    );
    await React.act(async () => {
      emptyDateResponseRelease.resolve();
      await emptyDateResponseRelease.promise;
    });

    assert.equal(
      rootElement.querySelector('input[name="formingFact1"]')?.value,
      "",
    );
    assert.equal(
      rootElement.querySelector('input[name="jarStart1"]')?.value,
      "",
    );
    assert.doesNotMatch(rootElement.textContent ?? "", /Внести изменения/u);
    assert.match(
      rootElement.textContent ?? "",
      /За выбранную дату данные ещё не внесены/u,
    );

    await React.act(async () => root.unmount());
    root = undefined;
  } finally {
    initialDateResponseRelease.resolve();
    selectedDateResponseRelease.resolve();
    emptyDateResponseRelease.resolve();
    if (root !== undefined) {
      await React.act(async () => root.unmount());
    }
    globalThis.fetch = previousFetch;
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});
}

test("production monthly plan input accepts comma and dot with two decimal places", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  const requestsStarted = createDeferred();
  const responsesRelease = createDeferred();
  const requestedKinds = new Set();

  installDomGlobals(dom.window);
  globalThis.fetch = async (endpoint, init) => {
    const url = String(endpoint);

    if (url.includes("/api/production-plans/preview")) {
      requestedKinds.add("preview");
      if (requestedKinds.size === 2) requestsStarted.resolve();
      await responsesRelease.promise;
      const month = JSON.parse(String(init?.body)).month;

      return jsonResponse({
        month,
        allDates: [`${month}-01`],
        weekdayDates: [`${month}-01`],
      });
    }

    if (url.includes("/api/production-plans?month=")) {
      requestedKinds.add("plan");
      if (requestedKinds.size === 2) requestsStarted.resolve();
      await responsesRelease.promise;
      return jsonResponse({ plan: null });
    }

    throw new Error(`Unexpected request: ${url}`);
  };

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  let root;

  try {
    const vite = await loadViteServer("test");
    const { ProductionPlanWorkspace } = await vite.ssrLoadModule(
      "/src/App.tsx",
    );
    const rootElement = dom.window.document.getElementById("root");
    root = createRoot(rootElement);

    await React.act(async () => {
      root.render(
        React.createElement(ProductionPlanWorkspace, {
          onShowToast: () => undefined,
        }),
      );
    });
    await waitForSignal(
      requestsStarted.promise,
      "The production plan requests did not start",
    );
    await React.act(async () => {
      responsesRelease.resolve();
      await responsesRelease.promise;
    });

    const planInput = rootElement.querySelector('input[inputmode="decimal"]');

    assert.ok(planInput instanceof dom.window.HTMLInputElement);
    assert.equal(planInput.disabled, false);
    await React.act(async () => {
      setNativeInputValue(planInput, "12abc,5");
      planInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.equal(planInput.value, "12.5");

    await React.act(async () => {
      setNativeInputValue(planInput, "12.756");
      planInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.equal(planInput.value, "12.75");

    await React.act(async () => root.unmount());
    root = undefined;
  } finally {
    responsesRelease.resolve();
    if (root !== undefined) {
      await React.act(async () => root.unmount());
    }
    globalThis.fetch = previousFetch;
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

test("DOM globals replace and restore a getter-only navigator", () => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const dom = new JSDOM("<!doctype html><html><body></body></html>");

  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    enumerable: true,
    get: () => ({ userAgent: "Node.js" }),
  });
  const previousGlobals = captureDomGlobals();

  try {
    installDomGlobals(dom.window);
    assert.equal(globalThis.navigator, dom.window.navigator);

    restoreDomGlobals(previousGlobals);
    assert.deepEqual(
      Object.getOwnPropertyDescriptor(globalThis, "navigator"),
      previousGlobals.navigator,
    );
  } finally {
    dom.window.close();
    restoreGlobal("navigator", originalNavigator);
  }
});

test("overview bank tile opens the jar measurements table", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();

  installDomGlobals(dom.window);

  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  try {
    const { OwnerOverviewPanel } = await vite.ssrLoadModule("/src/App.tsx");
    const rootElement = dom.window.document.getElementById("root");
    const root = createRoot(rootElement);
    const navigations = [];

    await React.act(async () => {
      root.render(
        React.createElement(OwnerOverviewPanel, {
          businessOverview: { status: "loading", message: "Загружаем" },
          dispatcherFeed: {
            status: "ready",
            source: "remote",
            submissions: [],
            summary: { total: 0, byForm: {} },
            receivedAt: "2026-08-19T12:00:00.000Z",
          },
          dispatcherOverview: {
            banks: [
              { bankNumber: 1, materialLabel: "ШКИ", measuredTons: 685.4 },
              { bankNumber: 2 },
              { bankNumber: 3 },
            ],
            visitors: { count: 0, hosts: [], openCount: 0 },
          },
          onNavigateToDispatcherGroup: (group, productionSection) => {
            navigations.push([group, productionSection]);
          },
        }),
      );
    });

    const tile = dom.window.document.querySelector(
      'section[aria-label="Банки"]',
    );

    assert.ok(tile instanceof dom.window.HTMLElement);

    await React.act(async () => {
      tile.click();
    });

    // Задача 99: плитка ведёт прямо в «Замеры банок», а не просто в «Выработку».
    assert.deepEqual(navigations, [["production", "jars"]]);

    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    restoreDomGlobals(previousGlobals);
  }
});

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
    restoreGlobal(name, descriptor);
  }
}

function jsonResponse(payload) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function emptyProductionTables() {
  return {
    forming: [],
    sorting: [],
    unformed: [],
    chamotte: [],
    jars: [],
    granulation: [],
  };
}

function emptyProductionTableTotals() {
  return {
    forming: { rowCount: 0 },
    sorting: { rowCount: 0 },
    unformed: { rowCount: 0 },
    chamotte: { rowCount: 0 },
    jars: { rowCount: 0 },
    granulation: { rowCount: 0 },
  };
}

function buildProductionFormDefinition() {
  const numberField = (name, label = name) => ({
    name,
    label,
    type: "number",
    required: false,
  });

  return {
    id: "production",
    title: "Выработка",
    description: "",
    fields: [
      { name: "reportDate", label: "Дата отчета", type: "date", required: true },
      numberField("formingDay"),
      numberField("sortingDay"),
      numberField("jarStart1"),
      numberField("jarShipmentStart1"),
      numberField("jarEnd1"),
      numberField("jarShipmentEnd1"),
      numberField("jarStart2"),
      numberField("jarShipmentStart2"),
      numberField("jarEnd2"),
      numberField("jarShipmentEnd2"),
      numberField("jarStart3"),
      numberField("jarShipmentStart3"),
      numberField("jarEnd3"),
      numberField("jarShipmentEnd3"),
      ...[1, 2, 3].flatMap((bankNumber) => [
        ...[1, 2, 3, 4].map((measurementNumber) =>
          numberField(`jarMeasurement${bankNumber}_${measurementNumber}`)
        ),
        numberField(`jarLoaded${bankNumber}`),
        numberField(`jarShipped${bankNumber}`),
      ]),
      {
        name: "coshMaster",
        label: "Мастер ЦОШ",
        type: "text",
        required: true,
      },
      numberField("granulationPlatesInOperation"),
      numberField("granulationMillHours"),
      numberField("granulationFraction1630Day"),
      numberField("granulationFraction1218Day"),
    ],
  };
}

function setNativeInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(
    input.ownerDocument.defaultView.HTMLInputElement.prototype,
    "value",
  )?.set;

  setter.call(input, value);
}

function createDeferred() {
  let resolve;
  const promise = new Promise((promiseResolve) => {
    resolve = promiseResolve;
  });

  return { promise, resolve };
}

async function waitForSignal(signal, failureMessage) {
  let timeoutId;

  try {
    await Promise.race([
      signal,
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(failureMessage)), 20_000);
      }),
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
}

function restoreEnv(name, value) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

function restoreGlobal(name, descriptor) {
  if (descriptor === undefined) {
    delete globalThis[name];
  } else {
    Object.defineProperty(globalThis, name, descriptor);
  }
}
