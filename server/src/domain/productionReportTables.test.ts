import assert from "node:assert/strict";
import test from "node:test";
import type { DispatcherSubmission } from "./dispatcherSubmission.js";
import type { ProductionPlan } from "./productionPlan.js";
import {
  buildProductionMonthOverview,
  buildProductionMonthToDate,
  buildProductionReportTableTotals,
  buildProductionReportTables,
  createProductionReportTablesCache,
} from "./productionReportTables.js";

test("production tables cache reuses unchanged data and detects edits without new IDs", () => {
  const read = createProductionReportTablesCache();
  const submissions = [buildSubmission("same-id", {
    reportDate: "01.07.2026", formingBrand1: "ФЛ-1", formingFact1: "8",
  })];
  const plan = structuredClone(productionPlan);
  const first = read(submissions, [plan]);
  assert.equal(read(structuredClone(submissions), [structuredClone(plan)]), first);
  submissions[0]!.payload.formingFact1 = "11";
  const edited = read(submissions, [plan]);
  assert.equal(edited.forming[0]!.dayFact, 11);
  assert.notEqual(edited, first);
  plan.schedules.forming!.dailyPlans[0]!.value = 17;
  const replanned = read(submissions, [plan]);
  assert.equal(replanned.forming[0]!.dayPlan, 17);
  assert.notEqual(replanned, edited);
  assert.equal(read([], [plan]).forming.length, 0);
  assert.equal(read(submissions, [plan]).forming[0]!.dayFact, 11);
});

test("buildProductionReportTables calculates server-owned production analytics", () => {
  const tables = buildProductionReportTables([
    buildSubmission("day-1", {
      reportDate: "01.07.2026",
      formingBrand1: "ФЛ-1",
      formingFact1: "8",
      sortingBrand1: "СО-1",
      sortingFact1: "5",
      unformedBrand1: "ПБ-5",
      unformedFact1: "2",
      chamotteBrand1: "Ш-1",
      chamotteFact1: "3",
      granulationFraction1600Day: "1.5",
      granulationSamplesDay: "2",
    }),
    buildSubmission("day-2", {
      reportDate: "02.07.2026",
      formingBrand1: "ФЛ-2",
      formingFact1: "6",
      formingBrand2: "ФЛ-3",
      formingFact2: "5",
      sortingBrand1: "СО-1",
      sortingFact1: "3",
      sortingBrand2: "СО-2",
      sortingFact2: "4",
      unformedBrand1: " пб-5 ",
      unformedFact1: "4",
      unformedBrand2: "ПБ-6",
      unformedFact2: "1",
      chamotteBrand1: "Ш-1",
      chamotteFact1: "5",
      jarStart1: "120",
      jarEnd1: "95",
      granulationPlatesInOperation: "2",
      granulationMillHours: "7.5",
      granulationFraction1630Day: "2.5",
      granulationFraction1218Day: "3",
    }),
  ], [productionPlan]);

  // История отсортирована от свежих к старым, поэтому второй день сверху.
  assert.deepEqual(tables.forming[0], {
    reportId: "day-2",
    reportDate: "2026-07-02",
    facts: [
      { brand: "ФЛ-2", value: 6, monthValue: 6 },
      { brand: "ФЛ-3", value: 5, monthValue: 5 },
    ],
    dayPlan: 10,
    dayFact: 11,
    monthPlan: 20,
    monthFact: 19,
    deviation: -1,
    yearDeviation: -1,
    yearDeviationStartDate: "2026-07-01",
    receivedAt: "2026-07-02T18:00:00.000Z",
  });
  assert.deepEqual(tables.sorting[0], {
    reportId: "day-2",
    reportDate: "2026-07-02",
    facts: [
      { brand: "СО-1", value: 3, monthValue: 8 },
      { brand: "СО-2", value: 4, monthValue: 4 },
    ],
    dayPlan: 6,
    dayFact: 7,
    monthPlan: 12,
    monthFact: 12,
    deviation: 0,
    yearDeviation: 0,
    yearDeviationStartDate: "2026-07-01",
    receivedAt: "2026-07-02T18:00:00.000Z",
  });
  assert.deepEqual(tables.unformed[0], {
    reportId: "day-2",
    reportDate: "2026-07-02",
    facts: [
      { brand: "ПБ-5", value: 4, monthValue: 6 },
      { brand: "ПБ-6", value: 1, monthValue: 1 },
    ],
    dayPlan: 7,
    dayFact: 5,
    monthPlan: 14,
    monthFact: 7,
    deviation: -7,
    yearDeviation: -7,
    yearDeviationStartDate: "2026-07-01",
    receivedAt: "2026-07-02T18:00:00.000Z",
  });
  assert.equal(tables.chamotte[0]?.monthFact, 8);
  assert.equal(tables.jars[0]?.consumption, 25);
  assert.deepEqual(tables.granulation[0], {
    reportId: "day-2",
    reportDate: "2026-07-02",
    platesInOperation: 2,
    millHours: 7.5,
    fraction1630Day: 2.5,
    fraction1630Month: 4,
    fraction1218Day: 3,
    fraction1218Month: 5,
    receivedAt: "2026-07-02T18:00:00.000Z",
  });
});

test("buildProductionReportTables keeps jar history from shipment-based values", () => {
  const tables = buildProductionReportTables([
    buildSubmission("august-shipment", {
      reportDate: "05.08.2026",
      jarShipmentStart1: "118.5",
      jarShipmentEnd1: "94",
    }),
  ]);

  assert.deepEqual(tables.jars, [
    {
      reportId: "august-shipment",
      reportDate: "2026-08-05",
      jarNumber: 1,
      start: undefined,
      end: undefined,
      consumption: undefined,
      shipmentStart: 118.5,
      shipmentEnd: 94,
      shipmentConsumption: 24.5,
      receivedAt: "2026-07-02T18:00:00.000Z",
    },
  ]);
  assert.deepEqual(buildProductionReportTableTotals(tables).jars, {
    rowCount: 1,
    start: undefined,
    end: undefined,
    consumption: undefined,
    shipmentStart: 118.5,
    shipmentEnd: 94,
    shipmentConsumption: 24.5,
  });
});

test("buildProductionReportTables sorts jar history by report date descending", () => {
  const tables = buildProductionReportTables([
    buildSubmission("august", {
      reportDate: "05.08.2026",
      jarShipmentStart1: "118.5",
      jarShipmentEnd1: "94",
    }),
    buildSubmission("july", {
      reportDate: "31.07.2026",
      jarStart1: "120",
      jarEnd1: "95",
    }),
  ]);

  assert.deepEqual(
    tables.jars.map((row) => row.reportDate),
    ["2026-08-05", "2026-07-31"],
  );
});

test("buildProductionReportTables sorts brand and granulation history newest first", () => {
  const tables = buildProductionReportTables([
    buildSubmission("july-31", {
      reportDate: "31.07.2026",
      formingBrand1: "ФЛ-1",
      formingFact1: "8",
      granulationFraction1630Day: "2",
    }, "2026-07-31T18:00:00.000Z"),
    buildSubmission("august-1", {
      reportDate: "01.08.2026",
      formingBrand1: "ФЛ-1",
      formingFact1: "6",
      granulationFraction1630Day: "3",
    }, "2026-08-01T18:00:00.000Z"),
    buildSubmission("august-2", {
      reportDate: "02.08.2026",
      formingBrand1: "ФЛ-1",
      formingFact1: "4",
      granulationFraction1630Day: "1",
    }, "2026-08-02T18:00:00.000Z"),
  ]);

  assert.deepEqual(
    tables.forming.map((row) => row.reportDate),
    ["2026-08-02", "2026-08-01", "2026-07-31"],
  );
  assert.deepEqual(
    tables.granulation.map((row) => row.reportDate),
    ["2026-08-02", "2026-08-01", "2026-07-31"],
  );
  // Накопительные месячные значения по-прежнему считаются по хронологии.
  assert.deepEqual(
    tables.forming.map((row) => row.monthFact),
    [10, 6, 8],
  );
  assert.deepEqual(
    tables.granulation.map((row) => row.fraction1630Month),
    [4, 3, 2],
  );
});

test("buildProductionMonthToDate returns cumulative plan and fact before the edited day", () => {
  const values = buildProductionMonthToDate([
    buildSubmission("day-1", {
      reportDate: "01.07.2026",
      formingBrand1: "ФЛ-1",
      formingFact1: "8",
    }),
    buildSubmission("day-2", {
      reportDate: "02.07.2026",
      formingBrand1: "ФЛ-1",
      formingFact1: "11",
    }),
  ], productionPlan, "2026-07-02");

  assert.deepEqual(values.forming, {
    monthPlan: 20,
    monthFactBeforeDay: 8,
  });
});

test("buildProductionMonthToDate keeps monthly fact available without a plan", () => {
  const values = buildProductionMonthToDate([
    buildSubmission("day-1", {
      reportDate: "01.07.2026",
      unformedBrand1: "ПБ-5",
      unformedFact1: "5",
    }),
  ], undefined, "2026-07-02");

  assert.deepEqual(values.unformed, { monthFactBeforeDay: 5 });
});

test("buildProductionReportTables uses only the latest report for each date", () => {
  const tables = buildProductionReportTables([
    buildSubmission(
      "stale",
      { reportDate: "02.07.2026", formingDay: "100" },
      "2026-07-02T17:00:00.000Z",
    ),
    buildSubmission(
      "latest",
      { reportDate: "02.07.2026", formingDay: "11" },
      "2026-07-02T18:00:00.000Z",
    ),
  ], [productionPlan]);

  assert.equal(tables.forming.length, 1);
  assert.equal(tables.forming[0]?.reportId, "latest");
  assert.equal(tables.forming[0]?.monthFact, 11);
});

test("buildProductionMonthOverview returns month and today values for every overview category", () => {
  const tables = buildProductionReportTables([
    buildSubmission("june", {
      reportDate: "30.06.2026",
      formingDay: "100",
      sortingDay: "100",
    }),
    buildSubmission("day-1", {
      reportDate: "01.07.2026",
      formingDay: "8",
      sortingDay: "5",
      unformedBrand1: "ПБ-5",
      unformedFact1: "2",
      chamotteBrand1: "Ш-1",
      chamotteFact1: "3",
      granulationFraction1630Day: "50",
    }),
    buildSubmission("day-2", {
      reportDate: "02.07.2026",
      formingDay: "11",
      sortingDay: "7",
      unformedBrand1: "ПБ-5",
      unformedFact1: "5",
      chamotteBrand1: "Ш-1",
      chamotteFact1: "5",
      granulationFraction1630Day: "70",
    }),
  ]);

  assert.deepEqual(
    buildProductionMonthOverview(
      tables,
      [],
      new Date("2026-07-02T12:00:00.000Z"),
    ),
    {
      month: "2026-07",
      totalFact: 46,
      forming: { monthFact: 19, todayFact: 11, monthlyPlan: null },
      sorting: { monthFact: 12, todayFact: 7, monthlyPlan: null },
      unformed: { monthFact: 7, todayFact: 5, monthlyPlan: null },
      chamotte: { monthFact: 8, todayFact: 5, monthlyPlan: null },
      granulation: { monthFact: 120, todayFact: 70 },
    },
  );
});

test("buildProductionMonthOverview returns the full plan of the current Moscow month", () => {
  const { sorting: _sorting, ...schedulesWithoutSorting } =
    productionPlan.schedules;
  const julyPlan: ProductionPlan = {
    month: "2026-07",
    schedules: schedulesWithoutSorting,
  };
  const augustPlan: ProductionPlan = {
    month: "2026-08",
    schedules: {
      forming: { monthlyPlan: 900, workingDayCount: 0, dailyPlans: [] },
    },
  };
  const tables = buildProductionReportTables([], [julyPlan, augustPlan]);

  // План есть и без единого отчёта за месяц; категория без плана — `null`.
  const july = buildProductionMonthOverview(
    tables,
    [julyPlan, augustPlan],
    new Date("2026-07-02T12:00:00.000Z"),
  );
  assert.deepEqual(
    [july.forming, july.sorting, july.unformed, july.chamotte],
    [
      { monthFact: 0, todayFact: 0, monthlyPlan: 30 },
      { monthFact: 0, todayFact: 0, monthlyPlan: null },
      { monthFact: 0, todayFact: 0, monthlyPlan: 21 },
      { monthFact: 0, todayFact: 0, monthlyPlan: 12 },
    ],
  );
  assert.equal("monthlyPlan" in july.granulation, false);

  // Вечер 31 июля по UTC — уже август по Москве: берётся план августа.
  const august = buildProductionMonthOverview(
    tables,
    [julyPlan, augustPlan],
    new Date("2026-07-31T22:30:00.000Z"),
  );
  assert.equal(august.month, "2026-08");
  assert.equal(august.forming.monthlyPlan, 900);
  assert.equal(august.unformed.monthlyPlan, null);
});

test("buildProductionMonthOverview starts a new Moscow month with zero values", () => {
  const tables = buildProductionReportTables([
    buildSubmission("july", {
      reportDate: "31.07.2026",
      formingDay: "8",
    }),
  ]);

  assert.deepEqual(
    buildProductionMonthOverview(
      tables,
      [],
      new Date("2026-07-31T22:30:00.000Z"),
    ),
    {
      month: "2026-08",
      totalFact: 0,
      forming: { monthFact: 0, todayFact: 0, monthlyPlan: null },
      sorting: { monthFact: 0, todayFact: 0, monthlyPlan: null },
      unformed: { monthFact: 0, todayFact: 0, monthlyPlan: null },
      chamotte: { monthFact: 0, todayFact: 0, monthlyPlan: null },
      granulation: { monthFact: 0, todayFact: 0 },
    },
  );
});

test("buildProductionMonthOverview uses the Moscow day after UTC evening", () => {
  const tables = buildProductionReportTables([
    buildSubmission("july-3", {
      reportDate: "03.07.2026",
      formingDay: "9",
    }),
  ]);

  assert.equal(
    buildProductionMonthOverview(
      tables,
      [],
      new Date("2026-07-02T22:30:00.000Z"),
    )?.forming.todayFact,
    9,
  );
});

test("buildProductionReportTableTotals returns server-owned totals for the visible report-date range", () => {
  const tables = buildProductionReportTables([
    buildSubmission("day-1", {
      reportDate: "01.07.2026",
      formingBrand1: "ФЛ-1",
      formingFact1: "8",
      granulationFraction1630Day: "1.5",
      granulationFraction1218Day: "2",
    }),
    buildSubmission("day-2", {
      reportDate: "02.07.2026",
      formingBrand1: "ФЛ-1",
      formingFact1: "11",
      jarStart1: "100",
      jarEnd1: "80",
      granulationPlatesInOperation: "2",
      granulationMillHours: "7.5",
      granulationFraction1630Day: "2.5",
      granulationFraction1218Day: "3",
    }),
    buildSubmission(
      "day-3",
      {
        reportDate: "03.07.2026",
        formingBrand1: "ФЛ-1",
        formingFact1: "7",
        jarStart1: "80",
        jarEnd1: "60",
        granulationPlatesInOperation: "3",
        granulationMillHours: "8",
        granulationFraction1630Day: "1",
        granulationFraction1218Day: "4",
      },
      "2026-07-03T18:00:00.000Z",
    ),
  ], [productionPlan]);

  const totals = buildProductionReportTableTotals(tables, {
    dateFrom: "2026-07-02",
    dateTo: "2026-07-03",
  });

  assert.deepEqual(totals.forming, {
    rowCount: 2,
    dayPlan: 20,
    dayFact: 18,
    monthPlan: 30,
    monthFact: 26,
    deviation: -4,
    yearDeviation: -4,
  });
  assert.deepEqual(totals.jars, {
    rowCount: 2,
    start: 180,
    end: 140,
    consumption: 40,
  });
  assert.deepEqual(totals.granulation, {
    rowCount: 2,
    platesInOperation: 5,
    millHours: 15.5,
    fraction1630Day: 3.5,
    fraction1630Month: 5,
    fraction1218Day: 7,
    fraction1218Month: 9,
  });
});

function buildMonthPlan(month: string, dates: string[], value: number): ProductionPlan {
  return {
    month,
    schedules: {
      forming: {
        monthlyPlan: value * dates.length,
        workingDayCount: dates.length,
        dailyPlans: dates.map((date) => ({ date, value })),
      },
    },
  };
}

test("production tables accumulate the deviation from the start of the year", () => {
  const tables = buildProductionReportTables([
    // Июнь без отчётов: его план не должен попасть в годовое отставание.
    buildSubmission("jul-1", { reportDate: "01.07.2026", formingBrand1: "ФЛ-1", formingFact1: "8" }),
    buildSubmission("jul-2", { reportDate: "02.07.2026", formingBrand1: "ФЛ-1", formingFact1: "15" }),
    buildSubmission("aug-1", { reportDate: "01.08.2026", formingBrand1: "ФЛ-1", formingFact1: "7" }),
    // Сентябрь без плана: свой месяц ничего не вносит.
    buildSubmission("sep-1", { reportDate: "01.09.2026", formingBrand1: "ФЛ-1", formingFact1: "4" }),
    buildSubmission("oct-1", { reportDate: "01.10.2026", formingBrand1: "ФЛ-1", formingFact1: "12" }),
  ], [
    buildMonthPlan("2026-06", ["2026-06-30"], 100),
    buildMonthPlan("2026-07", ["2026-07-01", "2026-07-02"], 10),
    buildMonthPlan("2026-08", ["2026-08-01"], 10),
    buildMonthPlan("2026-10", ["2026-10-01"], 10),
  ]);
  const byId = new Map(tables.forming.map((row) => [row.reportId, row]));

  // Июль: -2 за первый день, +3 за второй; итог месяца +3.
  assert.equal(byId.get("jul-1")?.yearDeviation, -2);
  assert.equal(byId.get("jul-2")?.deviation, 3);
  assert.equal(byId.get("jul-2")?.yearDeviation, 3);
  // Август: итог июля +3 и собственное -3.
  assert.equal(byId.get("aug-1")?.deviation, -3);
  assert.equal(byId.get("aug-1")?.yearDeviation, 0);
  // Месяц без плана: отклонения нет, годовое равно накопленному.
  assert.equal(byId.get("sep-1")?.deviation, undefined);
  assert.equal(byId.get("sep-1")?.yearDeviation, 0);
  // Октябрь: итоги июля +3 и августа -3, сентябрь ничего не вносит, собственное +2.
  assert.equal(byId.get("oct-1")?.yearDeviation, 2);
  // Учёт начат в июле: июньский план без отчётов начало не сдвигает.
  for (const reportId of ["jul-1", "jul-2", "aug-1", "sep-1", "oct-1"]) {
    assert.equal(byId.get(reportId)?.yearDeviationStartDate, "2026-07-01");
  }

  const totals = buildProductionReportTableTotals(tables, {
    dateFrom: "2026-08-01",
    dateTo: "2026-09-30",
  });
  assert.equal(totals.forming.deviation, undefined);
  assert.equal(totals.forming.yearDeviation, 0);
  assert.equal(
    buildProductionReportTableTotals(tables, { dateFrom: "2026-10-01" })
      .forming.yearDeviation,
    2,
  );
});

test("production year deviation restarts in January and stays empty without any plan", () => {
  const tables = buildProductionReportTables([
    buildSubmission("dec-1", { reportDate: "31.12.2026", formingBrand1: "ФЛ-1", formingFact1: "4" }),
    buildSubmission("jan-1", { reportDate: "11.01.2027", formingBrand1: "ФЛ-1", formingFact1: "13" }),
    buildSubmission("sorting-1", { reportDate: "12.01.2027", sortingBrand1: "СО-1", sortingFact1: "5" }),
  ], [
    buildMonthPlan("2026-12", ["2026-12-31"], 10),
    buildMonthPlan("2027-01", ["2027-01-11"], 10),
  ]);
  const byId = new Map(tables.forming.map((row) => [row.reportId, row]));

  assert.equal(byId.get("dec-1")?.yearDeviation, -6);
  assert.equal(byId.get("jan-1")?.deviation, 3);
  assert.equal(byId.get("jan-1")?.yearDeviation, 3);
  assert.equal(byId.get("dec-1")?.yearDeviationStartDate, "2026-12-01");
  assert.equal(byId.get("jan-1")?.yearDeviationStartDate, "2027-01-01");
  // Сортировка без плана: ни отклонения, ни годового отклонения, ни его начала.
  assert.equal(tables.sorting[0]?.deviation, undefined);
  assert.equal(tables.sorting[0]?.yearDeviation, undefined);
  assert.equal("yearDeviationStartDate" in (tables.sorting[0] ?? {}), false);
});

const productionPlan: ProductionPlan = {
  month: "2026-07",
  schedules: {
    forming: {
      monthlyPlan: 30,
      workingDayCount: 3,
      dailyPlans: [
        { date: "2026-07-01", value: 10 },
        { date: "2026-07-02", value: 10 },
        { date: "2026-07-03", value: 10 },
      ],
    },
    sorting: {
      monthlyPlan: 18,
      workingDayCount: 3,
      dailyPlans: [
        { date: "2026-07-01", value: 6 },
        { date: "2026-07-02", value: 6 },
        { date: "2026-07-03", value: 6 },
      ],
    },
    unformed: {
      monthlyPlan: 21,
      workingDayCount: 3,
      dailyPlans: [
        { date: "2026-07-01", value: 7 },
        { date: "2026-07-02", value: 7 },
        { date: "2026-07-03", value: 7 },
      ],
    },
    chamotte: {
      monthlyPlan: 12,
      workingDayCount: 2,
      dailyPlans: [
        { date: "2026-07-02", value: 6 },
        { date: "2026-07-03", value: 6 },
      ],
    },
  },
};

function buildSubmission(
  id: string,
  payload: Record<string, string>,
  receivedAt = id === "day-1"
    ? "2026-07-01T18:00:00.000Z"
    : "2026-07-02T18:00:00.000Z",
): DispatcherSubmission {
  return {
    id,
    formId: "production",
    formTitle: "Выработка",
    payload,
    summary: id,
    status: "received",
    submittedByAccountId: "dispatcher",
    submittedAt: receivedAt,
    receivedAt,
  };
}
