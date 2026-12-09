import type { DispatcherProductionBankContent } from "./laboratoryBanks.js";

export type DataEntryStatus =
  | "draft"
  | "submitted"
  | "needs_correction"
  | "confirmed"
  | "rejected";

export type ConfirmationStatus =
  | "waiting"
  | "approved"
  | "rejected"
  | "needs_correction";

export type DispatcherSubmissionStatus =
  | "received"
  | "queued"
  | "accepted"
  | "rejected";

export type DispatcherFormId =
  | "equipment"
  | "production"
  | "incident"
  | "incident_close"
  | "visitor"
  | "visitor_exit"
  | "gas_oc"
  | "gas_cosh";

export type DispatcherFormFieldType =
  | "text"
  | "number"
  | "signed-number"
  | "integer"
  | "date"
  | "month"
  | "datetime-local"
  | "select"
  | "textarea";

export type DispatcherFormField = {
  name: string;
  label: string;
  type: DispatcherFormFieldType;
  required: boolean;
  options?: string[];
  maxLength?: number;
};

export type DispatcherFormDefinition = {
  id: DispatcherFormId;
  title: string;
  sheetName: string;
  fields: DispatcherFormField[];
};

export type DispatcherSubmissionPayload = Record<string, string>;

export type DispatcherSubmissionDraft = {
  formId: DispatcherFormId;
  payload: DispatcherSubmissionPayload;
};

export type DispatcherSubmission = {
  id: string;
  formId: DispatcherFormId;
  formTitle: string;
  payload: DispatcherSubmissionPayload;
  summary: string;
  status: DispatcherSubmissionStatus;
  submittedByAccountId: string;
  submittedAt: string;
  receivedAt: string;
};

export type DispatcherFormsResponse = {
  forms: DispatcherFormDefinition[];
};

export type DispatcherSubmissionResponse = {
  submission: DispatcherSubmission;
};

export type DispatcherEquipmentReportResponse = {
  submissions: DispatcherSubmission[];
  reportStatus: "created" | "updated";
};

export type DispatcherFeedSummaryItem = {
  formId: DispatcherFormId;
  formTitle: string;
  count: number;
};

export type DispatcherFeedSummary = {
  total: number;
  byForm: DispatcherFeedSummaryItem[];
};

export type ProductionReportBaseRow = {
  reportId: string;
  reportDate: string;
  receivedAt: string;
};

export type ProductionMetricRow = ProductionReportBaseRow & {
  brand?: string;
  dayPlan?: number;
  dayFact?: number;
  monthPlan?: number;
  monthFact?: number;
  deviation?: number;
  yearDeviation?: number;
  /** С какого дня считается `yearDeviation` (`YYYY-MM-01`), задаёт сервер. */
  yearDeviationStartDate?: string;
};

export type ProductionBrandFact = {
  brand: string;
  value: number;
  monthValue: number;
};

export type ProductionBrandCategoryRow = ProductionMetricRow & {
  facts: ProductionBrandFact[];
};

export type ProductionJarMeasurementRow = ProductionReportBaseRow & {
  jarNumber: number;
  start?: number;
  end?: number;
  consumption?: number;
  shipmentStart?: number;
  shipmentEnd?: number;
  shipmentConsumption?: number;
};

export type ProductionGranulationRow = ProductionReportBaseRow & {
  platesInOperation?: number;
  millHours?: number;
  fraction1630Day?: number;
  fraction1630Month?: number;
  fraction1218Day?: number;
  fraction1218Month?: number;
};

export type ProductionReportTables = {
  forming: ProductionBrandCategoryRow[];
  sorting: ProductionBrandCategoryRow[];
  unformed: ProductionBrandCategoryRow[];
  chamotte: ProductionBrandCategoryRow[];
  jars: ProductionJarMeasurementRow[];
  granulation: ProductionGranulationRow[];
};

export type ProductionBrandCategoryTotals = {
  rowCount: number;
  dayPlan?: number;
  dayFact?: number;
  monthPlan?: number;
  monthFact?: number;
  deviation?: number;
  yearDeviation?: number;
};

export type ProductionJarMeasurementTotals = {
  rowCount: number;
  start?: number;
  end?: number;
  consumption?: number;
  shipmentStart?: number;
  shipmentEnd?: number;
  shipmentConsumption?: number;
};

export type ProductionGranulationTotals = {
  rowCount: number;
  platesInOperation?: number;
  millHours?: number;
  fraction1630Day?: number;
  fraction1630Month?: number;
  fraction1218Day?: number;
  fraction1218Month?: number;
};

export type ProductionReportTableTotals = {
  forming: ProductionBrandCategoryTotals;
  sorting: ProductionBrandCategoryTotals;
  unformed: ProductionBrandCategoryTotals;
  chamotte: ProductionBrandCategoryTotals;
  jars: ProductionJarMeasurementTotals;
  granulation: ProductionGranulationTotals;
};

export type ProductionMonthOverview = {
  month: string;
  totalFact: number;
  forming: ProductionCategoryOverviewValue;
  sorting: ProductionCategoryOverviewValue;
  unformed: ProductionCategoryOverviewValue;
  chamotte: ProductionCategoryOverviewValue;
  granulation: ProductionOverviewValue;
};

export type ProductionOverviewValue = {
  monthFact: number;
  todayFact: number;
};

/**
 * Задача 150: `monthlyPlan` — план категории на весь текущий месяц (не
 * накопление на дату, как `monthPlan` строки). `null` — план не задан;
 * поля нет в локальном тестовом режиме, где планов экономиста нет вовсе.
 */
export type ProductionCategoryOverviewValue = ProductionOverviewValue & {
  monthlyPlan?: number | null;
};

export type OpenIncidentSummary = {
  incidentNumber: string;
  openedAt: string;
  location?: string;
  incidentType?: string;
  criticality?: string;
  description?: string;
};

export type DispatcherFeedResponse = {
  submissions: DispatcherSubmission[];
  productionReportTables: ProductionReportTables;
  productionReportTableTotals: ProductionReportTableTotals;
  productionMonthOverview: ProductionMonthOverview | null;
  openIncidents: OpenIncidentSummary[];
  /** Текущее содержимое банок, назначенное Лабораторией. */
  bankContents: DispatcherProductionBankContent[];
  receivedAt: string;
  summary: DispatcherFeedSummary;
};
