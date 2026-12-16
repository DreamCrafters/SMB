import { AssignmentInboxSourcePicker } from "./AssignmentInboxSourcePicker";
import { RowDragHandle } from "./RowDragHandle";
import type { AssignmentsSectionId } from "./AssignmentsInbox";
import { assignmentInboxSourceOptions, assignmentRegistries, directorAssignmentAccessOptions, hasAssignmentsSection, isAssignmentRegistryNavigationItem, readDirectorAssignmentAccess, readSectionNavigationItems, type AssignmentInboxAccess, type DirectorAssignmentAccess } from "../server/src/contracts/directorAssignments.js";
import { WorkspaceBoundary } from "./WorkspaceBoundary";
import { TableLayoutProvider } from "./TableLayoutProvider";
import { ProductWarehouseAccessPicker, RailwayWagonAccessPicker } from "./RailwayWagonAccessPicker";
import { ManagedTable } from "./ManagedTable";
import { TableHeader, TableCell, AriaTableCell } from "./TableCell";
import {
  createContext,
  lazy,
  useContext,
  useId,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  clearStoredAccountPreviewTarget,
  storeAccountPreviewTarget,
} from "./services/devAccessSessionStorage";
import {
  accountCapabilities,
  productionCategories,
  type AccountCapability,
  navigationLabelMaxLength,
  type AccountNavigationItem,
  type NavigationLabels,
  type AccountPosition,
  type AccountType,
  type BoardAssignmentAccess,
  type RailwayWagonAccess,
  type ProductWarehouseAccess,
  formatProductWarehouseAccess,
  type CollegiumInitiativeAccess,
  collegiumInitiativeAccessOptions,
  initiativeContourIds,
  initiativeContours,
  initiativeNavigationItems,
  readInitiativeContourByNavigationItem,
  type InitiativeContourId,
  type AdminAccountSummary,
  type AdminPositionSummary,
  type AdminDatabaseCellValue,
  type AdminDatabaseColumn,
  type AdminDatabaseMergeTarget,
  type AdminDatabaseRow,
  type AdminDatabaseTable,
  type AdminDispatcherImportPreviewResponse,
  type AuditEventCategory,
  type DispatcherFormDefinition,
  type DispatcherFormField,
  type DispatcherFormId,
  type DispatcherProductionBankContent,
  type DispatcherProductionBankReportRow,
  type DispatcherSubmission,
  type DispatcherSubmissionPayload,
  type ProductionBrandCategoryRow,
  type ProductionBrandCategoryTotals,
  type ProductionBrandLabel,
  type ProductionCategory,
  type ProductionCategoryPlans,
  type ProductionDailyPlan,
  type ProductionGranulationRow,
  type ProductionGranulationTotals,
  type ProductionJarMeasurementRow,
  type ProductionJarMeasurementTotals,
  type ProductionMetricRow,
  type ProductionMonthOverview,
  type ProductionMonthToDateValue,
  type ProductionReportBaseRow,
  type ProductionReportTableTotals,
  type ProductionReportTables,
  type ProductionPlanRevision,
  type ProductionPlanPreviewResponse,
  type RefractoryReportRevision,
  type DevAccessOption,
  type ServerUserProfile,
  type UserActivityActor,
  type UserActivityEvent,
} from "./contracts";
import { createPortal } from "react-dom";
import {
  accountPositionLabels,
  authOptions,
  boardAssignmentAccessOptions,
  navigationAccessLevels,
  formatRailwayWagonAccess,
  defaultNavigationOrder,
  initiativesMergedNavigation,
  navigationItemsByAccountType,
  nonAdminNavigationItems,
  shellCopy,
  type NavigationItem,
} from "./content";
import {
  clearDevAccessSession,
  requestDevAccessOptions,
  selectDevAccessSession,
  type DevAccessOptionsResult,
  type DevAccessSessionResult,
} from "./services/devAccessSession";
import {
  loginWithPassword,
  logoutAuthSession,
  type AuthSessionResult,
} from "./services/authSession";
import { readDispatcherAutoLogoutAt } from "./services/dispatcherSessionExpiry";
import { isProductionAppEnv } from "./services/appEnvironment";
import {
  requestAccessProfile,
  type AccessProfileLoadState,
} from "./services/accessProfile";
import {
  requestNavigationOrder,
  saveNavigationOrder,
} from "./services/navigationOrder";
import {
  dispatcherFeedPageLimit,
  mergeDispatcherFeedSubmissions,
  requestDispatcherForms,
  requestCompleteDispatcherFeed,
  requestDispatcherFeed,
  submitDispatcherEquipmentReport,
  submitDispatcherSubmission,
  type DispatcherFeedCache,
  type DispatcherFeedResult,
  type DispatcherFormsResult,
} from "./services/dispatcherSubmissions";
import {
  isProductionBrandColumnFieldName,
  isWeekendReportDate,
  validateDispatcherPayloadForSubmit,
} from "./services/dispatcherPayloadValidation";
import {
  buildIncidentResponsibleInput,
  decimalNumberInputPattern,
  decimalNumberInputTitle,
  integerInputPattern,
  integerInputTitle,
  normalizeDecimalNumberForPayload,
  normalizeDecimalNumberInput,
  normalizeIntegerForPayload,
  normalizeIntegerInput,
  normalizeSignedDecimalNumberForPayload,
  normalizeSignedDecimalNumberInput,
  signedDecimalNumberInputPattern,
  signedDecimalNumberInputTitle,
} from "./services/dispatcherFormInput";
import {
  initialIncidentCloseSelectionState,
  reduceIncidentCloseSelection,
} from "./services/dispatcherIncidentClose";
import {
  buildEquipmentCompletionMap,
  buildEquipmentFormPayload,
  buildEquipmentReportPayloads,
  formatReportDateForDisplay,
  hasEquipmentReportData,
  isEquipmentReportEntryDirty,
  readEquipmentDraftPayload,
  readEquipmentOptions,
  readLastEquipmentOption,
  readEquipmentReportEntryPayload,
  writeEquipmentReportEntryPayload,
  writeEquipmentDraftPayload,
  writeLastEquipmentOption,
  type DispatcherEquipmentDraftStorage,
} from "./services/dispatcherEquipmentReports";
import {
  canRequestDispatcherForms,
  canManageAnalyticsDatabase,
  canManageUsers,
  canSubmitDispatcherForms,
  hasCapability,
  isAdminNavigationItem,
  resolveAllowedNavigationTab,
  resolveAllowedWorkspaceKind,
  type WorkspaceKind,
} from "./services/accessGuards";
import {
  clearAdminDatabaseTable,
  deleteAdminDatabaseRow,
  mergeAdminDatabaseRows,
  replaceTestDatabaseWithProductionSnapshot,
  requestAdminDatabaseRows,
  requestAdminDatabaseTables,
  requestProductionSnapshotStatus,
  updateAdminDatabaseRow,
  type AdminDatabaseRowsResult,
  type AdminDatabaseTablesResult,
  type ProductionSnapshotStatusResult,
} from "./services/adminDatabase";
import {
  formatAdminDatabaseCellValue,
  hasAdminDatabaseRowActions,
} from "./services/adminDatabasePresentation";
import {
  executeAdminDispatcherImport,
  previewAdminDispatcherImport,
} from "./services/adminDispatcherImport";
import {
  canDeleteAdminPosition,
  createAdminAccount,
  createAdminPosition,
  deleteAdminPosition,
  deleteAdminAccount,
  hasAdminAccountLogin,
  requestAdminAccounts,
  requestAdminPositions,
  resetAdminAccountPassword,
  saveAdminPositionOrder,
  setAdminPositionNavigationAccess,
  setAdminAccountLoginEnabled,
  setAdminAccountProtected,
  setAdminAccountPosition,
  setAdminPositionAdminNavigation,
  updateAdminPosition,
  type AdminAccountsListResult,
  type AdminPositionsResult,
} from "./services/adminAccounts";
import {
  recordAuditScreenView,
  requestAdminAuditReport,
  type AdminAuditReportResult,
} from "./services/adminAudit";
import {
  buildDispatcherFeedDateRange,
  buildEquipmentDetailRows,
  buildEquipmentSummaryRows,
  buildIncidentSummaryRows,
  buildOwnerDispatcherOverview,
  buildOpenIncidentOptions,
  buildOpenIncidentRows,
  buildOpenVisitorOptions,
  buildProductionBrandCategoryTotals,
  filterProductionBrandCategoryRows,
  filterProductionReportTables,
  formatProductionYearDeviationHeading,
  buildVisitorVisitRows,
  type DispatcherFeedGroup,
  type DispatcherFeedPeriod,
  type OwnerDispatcherOverview,
} from "./services/dispatcherFeedViews";
import {
  requestBusinessOverview,
  type BusinessOverviewResult,
} from "./services/businessOverview";
import type { AssignmentOverviewSummary } from "./contracts/businessOverview";
import {
  isDispatcherEquipmentListChanged,
  readShortUserMessage,
} from "./services/userFacingMessages";
import {
  requestProductionDailyPlan,
  requestProductionPlan,
  requestProductionPlanPreview,
  saveProductionPlan,
} from "./services/productionPlans";
import {
  requestDispatcherProductionBankContents,
  type DispatcherProductionBankContentsResult,
} from "./services/dispatcherBankContents";
import {
  calculateBankMeasurement,
  type BankMeasurementCalculation,
  type BankNumber,
} from "./services/bankMeasurements";
import { ProductBrandPicker } from "./ProductBrandPicker";
import { LoadingIndicator } from "./LoadingIndicator";
import { useProductionBrands } from "./useProductionBrands";
import { formatUserShortName } from "./services/userDisplayName";
import {
  markToastExiting,
  prependToast,
  removeToast,
  shouldToastAutoDismiss,
  type AppToast,
  type ShowToast,
} from "./services/toastStack";
import type { NotificationTone } from "./contracts/notifications";
import {
  RefractoryReviewQueue,
  RefractoryShopWorkspace,
} from "./RefractoryReports";
import {
  buildRefractoryDecisionNotifications,
  buildRefractoryStatusMap,
  countReturnedRefractoryReportsByType,
  emptyReturnedRefractoryReportCounts,
  listReturnedRefractoryShifts,
  requestOwnRefractoryReports,
  requestPendingRefractoryReports,
  type ReturnedRefractoryShift,
} from "./services/refractoryReports";
import { requestLoginNotifications } from "./services/notificationSettings";

const AssignmentsSection = lazy(() =>
  import("./AssignmentsInbox").then((module) => ({ default: module.AssignmentsSection })),
);
const PersonnelWorkspace = lazy(() =>
  import("./DirectorAssignments").then((module) => ({ default: module.PersonnelWorkspace })),
);
const LaboratoryResultsWorkspace = lazy(() =>
  import("./LaboratoryResults").then((module) => ({ default: module.LaboratoryResultsWorkspace })),
);
const LaboratoryReviewWorkspace = lazy(() =>
  import("./LaboratoryReview").then((module) => ({ default: module.LaboratoryReviewWorkspace })),
);
const ProductionWorkspace = lazy(() =>
  import("./Production").then((module) => ({ default: module.ProductionWorkspace })),
);
const Warehouse1cWorkspace = lazy(() =>
  import("./Warehouse1c").then((module) => ({ default: module.Warehouse1cWorkspace })),
);
const CollegiumInitiativesWorkspace = lazy(() =>
  import("./CollegiumInitiatives").then((module) => ({ default: module.CollegiumInitiativesWorkspace })),
);
const RailwayWagonsWorkspace = lazy(() =>
  import("./RailwayWagons").then((module) => ({ default: module.RailwayWagonsWorkspace })),
);
const ProductWarehouseWorkspace = lazy(() =>
  import("./ProductWarehouse").then((module) => ({ default: module.ProductWarehouseWorkspace })),
);
const ProductNomenclatureWorkspace = lazy(() =>
  import("./ProductBrandJournal").then((module) => ({ default: module.ProductNomenclatureWorkspace })),
);
const AdminNotificationSettingsWorkspace = lazy(() =>
  import("./NotificationSettings").then((module) => ({ default: module.AdminNotificationSettingsWorkspace })),
);
const IncidentLocationsWorkspace = lazy(() =>
  import("./IncidentLocations").then((module) => ({ default: module.IncidentLocationsWorkspace })),
);
const DispatcherEquipmentWorkspace = lazy(() =>
  import("./DispatcherEquipment").then((module) => ({ default: module.DispatcherEquipmentWorkspace })),
);
const Warehouse1cBrandMatchesWorkspace = lazy(() =>
  import("./Warehouse1cBrandMatches").then((module) => ({ default: module.Warehouse1cBrandMatchesWorkspace })),
);
const NotificationSettingsWorkspace = lazy(() =>
  import("./NotificationSettings").then((module) => ({ default: module.NotificationSettingsWorkspace })),
);

type BusinessTab =
  | "overview"
  | "dispatcher"
  | "production"
  | "work"
  | "production_plan"
  | "refractory_shop"
  | "laboratory_results"
  | "laboratory_review"
  | "assignments"
  | "collegium_initiatives"
  | "manager_initiatives"
  | "personnel"
  | "warehouse_1c"
  | "railway_wagons"
  | "product_warehouse"
  | "nomenclature"
  | "settings"
  | "user_actions"
  | "dispatcher_form";
type AdminTab =
  | "account_preview"
  | "accounts"
  | "navigation"
  | "database"
  | "user_actions";

const navigationByBusinessTab: Record<BusinessTab, AccountNavigationItem> = {
  overview: "business.overview",
  dispatcher: "business.dispatcher",
  production: "business.production",
  work: "business.work",
  production_plan: "business.production_plan",
  refractory_shop: "business.refractory_shop",
  laboratory_results: "business.laboratory_results",
  laboratory_review: "business.laboratory_review",
  assignments: "business.assignments",
  collegium_initiatives: "business.collegium_initiatives",
  manager_initiatives: "business.manager_initiatives",
  personnel: "business.personnel",
  warehouse_1c: "business.warehouse_1c",
  railway_wagons: "business.railway_wagons",
  product_warehouse: "business.product_warehouse",
  nomenclature: "business.nomenclature",
  settings: "business.settings",
  user_actions: "business.user_actions",
  dispatcher_form: "business.dispatcher_form",
};

/** Вкладка раздела по контуру инициатив; запись по всем контурам не даёт забыть новый. */
const businessTabByInitiativeContour = {
  collegium: "collegium_initiatives",
  managers: "manager_initiatives",
} as const satisfies Record<InitiativeContourId, BusinessTab>;

function readInitiativeContourIdByTab(tab: BusinessTab): InitiativeContourId | undefined {
  return initiativeContourIds.find((contourId) => businessTabByInitiativeContour[contourId] === tab);
}

const navigationByAdminTab: Record<AdminTab, AccountNavigationItem> = {
  account_preview: "admin.account_preview",
  accounts: "admin.accounts",
  navigation: "admin.navigation",
  database: "admin.database",
  user_actions: "admin.user_actions",
};

type DataEntrySubmitStateControls = {
  setStatus: (message: string) => void;
  setIsSubmitting: (isSubmitting: boolean) => void;
};

type DataEntrySubmitCallbacks = {
  onSuccess?: (message: string) => void;
};

type DataEntrySubmitHandler = (
  event: FormEvent<HTMLFormElement>,
  actingProfile?: ServerUserProfile,
  controls?: DataEntrySubmitStateControls,
  callbacks?: DataEntrySubmitCallbacks,
) => void;

type SessionRequestState =
  | {
      status: "idle";
    }
  | {
      status: "loading";
      position?: AccountPosition;
    }
  | {
      status: "error";
      message: string;
    };

type NavigationOrderLoadState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; message: string };

type DispatcherFeedLoadState =
  | {
      status: "loading";
      message: string;
    }
  | DispatcherFeedResult;

type DispatcherIncidentLoginPromptState = "idle" | "pending" | "open";

type BusinessOverviewLoadState =
  | {
      status: "loading";
      message: string;
    }
  | BusinessOverviewResult;

type DispatcherFormsLoadState =
  | {
      status: "loading";
      message: string;
    }
  | DispatcherFormsResult;

type AdminDatabaseTablesLoadState =
  | {
      status: "loading";
      message: string;
    }
  | AdminDatabaseTablesResult;

type AdminDatabaseRowsLoadState =
  | {
      status: "idle" | "loading";
      message: string;
    }
  | AdminDatabaseRowsResult;

type AdminAccountsLoadState =
  | {
      status: "loading";
      message: string;
    }
  | AdminAccountsListResult;

type AdminPositionsLoadState =
  | {
      status: "loading";
      message: string;
    }
  | AdminPositionsResult;

type AdminAuditLoadState =
  | {
      status: "loading";
      message: string;
    }
  | AdminAuditReportResult;

type DevAccessOptionsLoadState =
  | { status: "loading"; message: string }
  | DevAccessOptionsResult;

type DispatcherFeedFilterState = {
  group: DispatcherFeedGroup;
  period: DispatcherFeedPeriod;
  dateFrom: string;
  dateTo: string;
  incidentView: "period" | "all_open";
  /**
   * Задача 99: выбранный раздел `Выработки` живёт в фильтрах, а не в локальном
   * состоянии таблицы, чтобы плитка `Обзора` могла открыть `Замеры банок`
   * сразу. Пока раздел не выбран, показывается первый непустой.
   */
  productionSection?: ProductionReportSection;
};

type ProductionReportSection = keyof ProductionReportTables;

type DispatcherFormChoiceGroupId =
  | "production"
  | "equipment"
  | "incidents"
  | "visitors";

type EquipmentLocalStatusTone = "info" | "error";

type DispatcherFormChoiceGroup = {
  id: DispatcherFormChoiceGroupId;
  title: string;
  description: string;
  forms: DispatcherFormDefinition[];
};

type FormLeaveGuard = (continueAfterDiscard: () => void) => boolean;

const successToastVisibleDurationMs = 4_000;
const toastExitDurationMs = 260;
const toastShiftDurationMs = 220;
const authScrollRestoreGuardDurationMs = 1_000;
const mobileNavigationMediaQuery = "(max-width: 820px)";

const initialAccessProfileState: AccessProfileLoadState = {
  status: "loading",
  message: "Загружаем профиль.",
};

const initialSessionRequestState: SessionRequestState = {
  status: "idle",
};

const initialDispatcherFeedState: DispatcherFeedLoadState = {
  status: "loading",
  message: "Загружаем историю.",
};

const initialBusinessOverviewState: BusinessOverviewLoadState = {
  status: "loading",
  message: "Загружаем обзор.",
};

const emptyProductionReportTables: ProductionReportTables = {
  forming: [],
  sorting: [],
  unformed: [],
  chamotte: [],
  jars: [],
  granulation: [],
};

const emptyProductionReportTableTotals: ProductionReportTableTotals = {
  forming: { rowCount: 0 },
  sorting: { rowCount: 0 },
  unformed: { rowCount: 0 },
  chamotte: { rowCount: 0 },
  jars: { rowCount: 0 },
  granulation: { rowCount: 0 },
};

const initialDispatcherFormsState: DispatcherFormsLoadState = {
  status: "loading",
  message: "Загружаем формы.",
};

const initialDispatcherFeedFilters: DispatcherFeedFilterState = {
  group: "equipment",
  period: "custom",
  dateFrom: "",
  dateTo: "",
  incidentView: "period",
};

const dispatcherFeedPeriodOptions: readonly {
  id: DispatcherFeedPeriod;
  label: string;
}[] = [
  { id: "today", label: "Сегодня" },
  { id: "current_month", label: "Текущий месяц" },
  { id: "current_year", label: "Текущий год" },
  { id: "custom", label: "Своё" },
];

const monthDisplayInputPattern = "(0[1-9]|1[0-2])\\.[0-9]{4}";
const monthDisplayInputTitle = "Введите месяц в формате ММ.ГГГГ, например 06.2026.";
const isProductionApp = isProductionAppEnv();
const isLocalTestFallbackEnabled = !isProductionApp;
/**
 * Переименованные разделы: server-owned название заменяет исходное во всех
 * списках вкладок, чтобы левая панель и админские экраны говорили одинаково.
 */
function applyNavigationLabels(
  items: readonly NavigationItem[],
  navigationLabels: NavigationLabels,
): NavigationItem[] {
  return items.map((item) => {
    const label = navigationLabels[item.id];

    return label === undefined || label.trim().length === 0
      ? item
      : { ...item, label };
  });
}

/**
 * Задача 147: разделы этого экземпляра сайта. Сервер отдаёт порядок меню только из
 * них, поэтому списки разделов в админке строятся по ответу сервера, а не по полному
 * каталогу кода. Пока порядок не загружен, действует полный каталог: сервер всё
 * равно отклоняет раздел, которого в экземпляре нет.
 */
const InstanceNavigationContext = createContext<ReadonlySet<AccountNavigationItem> | undefined>(undefined);

function useWorkingNavigationItems(): readonly NavigationItem[] {
  const available = useContext(InstanceNavigationContext);

  return useMemo(
    () => available === undefined
      ? nonAdminNavigationItems
      : nonAdminNavigationItems.filter(({ id }) => available.has(id)),
    [available],
  );
}

function buildVisibleNavigationItems(
  allowedNavigationItems: readonly AccountNavigationItem[],
  navigationOrder: readonly AccountNavigationItem[],
  navigationLabels: NavigationLabels = {},
): NavigationItem[] {
  const orderById = new Map(
    navigationOrder.map((item, index) => [item, index]),
  );

  const sections = readSectionNavigationItems(allowedNavigationItems);

  return applyNavigationLabels(
    [...nonAdminNavigationItems, ...navigationItemsByAccountType.admin],
    navigationLabels,
  )
    .filter((item) => sections.includes(item.id))
    .sort(
      (left, right) =>
        (orderById.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
        (orderById.get(right.id) ?? Number.MAX_SAFE_INTEGER),
    );
}

/**
 * `lockedNavigationItems` — разделы, которые панель показывает, но не открывает:
 * типовой предпросмотр должности не передаёт её админских разделов, но должен
 * показать, что они выданы.
 */
function buildNavigationItems(
  profile: ServerUserProfile,
  businessTab: BusinessTab,
  adminTab: AdminTab,
  workspaceKind: WorkspaceKind,
  navigationOrder: readonly AccountNavigationItem[],
  navigationLabels: NavigationLabels = {},
  lockedNavigationItems: readonly AccountNavigationItem[] = [],
): NavigationItem[] {
  const onlyLockedItems = new Set(
    lockedNavigationItems.filter(
      (item) => !profile.activeAccess.navigationItems.includes(item),
    ),
  );
  const navigationItems = buildVisibleNavigationItems(
    [...profile.activeAccess.navigationItems, ...onlyLockedItems],
    navigationOrder,
    navigationLabels,
  );
  const effectiveWorkspaceKind = resolveAllowedWorkspaceKind(
    workspaceKind,
    profile.activeAccess.navigationItems,
  );
  const effectiveBusinessTab = resolveAllowedNavigationTab(
    businessTab,
    navigationByBusinessTab,
    profile.activeAccess.navigationItems,
  );
  const effectiveAdminTab = resolveAllowedNavigationTab(
    adminTab,
    navigationByAdminTab,
    profile.activeAccess.navigationItems,
  );

  return navigationItems
    .map((item) => {
      if (onlyLockedItems.has(item.id)) {
        return { ...item, state: "locked" };
      }

      const businessTarget = getBusinessTabForNavigationItem(item);
      const adminTarget = getAdminTabForNavigationItem(item);
      const isActive = effectiveWorkspaceKind === "business"
        ? businessTarget === effectiveBusinessTab
        : effectiveWorkspaceKind === "admin"
          ? adminTarget === effectiveAdminTab
          : false;

      return {
        ...item,
        state: isActive ? "active" : "pending",
      };
    });
}

/**
 * Задача 153: когда доступны оба контура инициатив, панель показывает один пункт
 * «Инициативы» на месте первого из них по серверному порядку. Он активен, пока
 * открыта любая из двух вкладок, и ведёт в контур, открытый последним
 * (`lastOpenedItemId`), иначе в контур первого пункта. Вкладки, экраны и права
 * остаются раздельными: сливается только отображение. Заблокированные пункты
 * (типовой предпросмотр) не участвуют.
 */
export function mergeInitiativeNavigationItems(
  items: readonly NavigationItem[],
  lastOpenedItemId?: AccountNavigationItem,
): NavigationItem[] {
  const contourItems = items.filter(
    (item) =>
      item.state !== "locked" &&
      (initiativeNavigationItems as readonly string[]).includes(item.id),
  );
  if (contourItems.length < 2) {
    return [...items];
  }

  const [first] = contourItems;
  const target = contourItems.find((item) => item.id === lastOpenedItemId) ?? first;
  const merged: NavigationItem = {
    ...first,
    id: target.id,
    label: initiativesMergedNavigation.label,
    description: initiativesMergedNavigation.description,
    state: contourItems.some((item) => item.state === "active") ? "active" : "pending",
  };

  return items.flatMap((item) =>
    item === first ? [merged] : contourItems.includes(item) ? [] : [item],
  );
}

function getBusinessTabForNavigationItem(item: NavigationItem): BusinessTab | undefined {
  switch (item.id) {
    case "business.overview":
      return "overview";
    case "business.dispatcher":
      return "dispatcher";
    case "business.production":
      return "production";
    case "business.work":
      return "work";
    case "business.production_plan":
      return "production_plan";
    case "business.refractory_shop":
      return "refractory_shop";
    case "business.laboratory_results":
      return "laboratory_results";
    case "business.laboratory_review":
      return "laboratory_review";
    case "business.assignments": return "assignments";
    case "business.collegium_initiatives": return "collegium_initiatives";
    case "business.manager_initiatives": return "manager_initiatives";
    case "business.personnel": return "personnel";
    case "business.warehouse_1c":
      return "warehouse_1c";
    case "business.railway_wagons":
      return "railway_wagons";
    case "business.product_warehouse":
      return "product_warehouse";
    case "business.nomenclature":
      return "nomenclature";
    case "business.settings":
      return "settings";
    case "business.user_actions":
      return "user_actions";
    case "business.dispatcher_form":
      return "dispatcher_form";
    default:
      return undefined;
  }
}

function getAdminTabForNavigationItem(item: NavigationItem): AdminTab | undefined {
  switch (item.id) {
    case "admin.account_preview":
      return "account_preview";
    case "admin.accounts":
      return "accounts";
    case "admin.navigation":
      return "navigation";
    case "admin.database":
      return "database";
    case "admin.user_actions":
      return "user_actions";
    default:
      return undefined;
  }
}

function getAdminNavigationItem(tab: AdminTab): AccountNavigationItem {
  return navigationByAdminTab[tab];
}

function hasAdminAccountPreviewAccess(profile: ServerUserProfile) {
  return profile.activeAccess.navigationItems.includes("admin.account_preview");
}

function getBusinessAuditScreenId(
  activeTab: BusinessTab,
): AccountNavigationItem | undefined {
  return navigationByBusinessTab[activeTab];
}

let hasClearedStartupAccountPreview = false;

export default function App() {
  // Цель предпросмотра лежит в sessionStorage, а сам предпросмотр — в состоянии
  // React, которое перезагрузка сбрасывает. Чистим адрес до первого запроса,
  // иначе после обновления страницы админ продолжил бы ходить с правами
  // должности, не видя предпросмотра.
  if (typeof window !== "undefined" && !hasClearedStartupAccountPreview) {
    hasClearedStartupAccountPreview = true;
    clearStoredAccountPreviewTarget();
  }

  const [accessProfile, setAccessProfile] = useState<AccessProfileLoadState>(
    initialAccessProfileState,
  );
  const [sessionRequest, setSessionRequest] = useState<SessionRequestState>(
    initialSessionRequestState,
  );
  const [requestVersion, setRequestVersion] = useState(0);
  const [dataEntryStatus, setDataEntryStatus] = useState("");
  const [isDataEntrySubmitting, setIsDataEntrySubmitting] = useState(false);
  const [ownerTab, setOwnerTab] = useState<BusinessTab>("overview");
  const [adminTab, setAdminTab] = useState<AdminTab>("account_preview");
  const [navigationOrder, setNavigationOrder] =
    useState<AccountNavigationItem[]>([...defaultNavigationOrder]);
  const [navigationLabels, setNavigationLabels] = useState<NavigationLabels>({});
  const instanceNavigationItems = useMemo(() => new Set(navigationOrder), [navigationOrder]);
  const [navigationOrderLoadState, setNavigationOrderLoadState] =
    useState<NavigationOrderLoadState>({ status: "loading" });
  const [navigationOrderRequestVersion, setNavigationOrderRequestVersion] =
    useState(0);
  const navigationOrderRequestIdRef = useRef(0);
  const [workspaceKind, setWorkspaceKind] = useState<WorkspaceKind>("business");
  const [workspaceNavigationVersion, setWorkspaceNavigationVersion] =
    useState(0);
  const [adminViewedAccount, setAdminViewedAccount] =
    useState<AdminAccountSummary>();
  const [concretePreviewProfile, setConcretePreviewProfile] = useState<ServerUserProfile>();
  const [isStartingAccountPreview, setIsStartingAccountPreview] = useState(false);
  const accountPreviewRequest = useRef(0);
  const effectiveRequestProfile = concretePreviewProfile ?? (accessProfile.status === "ready" ? accessProfile.profile : undefined);
  const [adminViewedOwnerTab, setAdminViewedOwnerTab] =
    useState<BusinessTab>("overview");
  /** Уровень, глазами которого показывается предпросмотр вкладки. */
  const [adminViewedNavigationLevel, setAdminViewedNavigationLevel] =
    useState<string>();
  const [adminViewedDataEntryStatus, setAdminViewedDataEntryStatus] =
    useState("");
  const [
    isAdminViewedDataEntrySubmitting,
    setIsAdminViewedDataEntrySubmitting,
  ] = useState(false);
  const [dispatcherFeed, setDispatcherFeed] = useState<DispatcherFeedLoadState>(
    initialDispatcherFeedState,
  );
  const [businessOverview, setBusinessOverview] =
    useState<BusinessOverviewLoadState>(initialBusinessOverviewState);
  const [dispatcherForms, setDispatcherForms] =
    useState<DispatcherFormsLoadState>(initialDispatcherFormsState);
  const [pendingRefractoryReports, setPendingRefractoryReports] = useState<
    RefractoryReportRevision[]
  >([]);
  const [refractoryQueueError, setRefractoryQueueError] = useState("");
  const knownPendingRefractoryIdsRef = useRef<Set<string>>(new Set());
  const hasLoadedPendingRefractoryRef = useRef(false);
  const knownOwnRefractoryStatusesRef = useRef<
    Map<string, RefractoryReportRevision["status"]>
  >(new Map());
  const hasLoadedOwnRefractoryRef = useRef(false);
  const [returnedRefractoryCounts, setReturnedRefractoryCounts] = useState(
    emptyReturnedRefractoryReportCounts,
  );
  const [returnedRefractoryShifts, setReturnedRefractoryShifts] = useState<
    ReturnedRefractoryShift[]
  >([]);
  const returnedRefractoryCount = Object.values(
    returnedRefractoryCounts,
  ).reduce((total, count) => total + count, 0);
  const [refractoryDecisionVersion, setRefractoryDecisionVersion] = useState(0);
  const [dispatcherSubmissionVersion, setDispatcherSubmissionVersion] = useState(0);
  const [dispatcherFeedFilters, setDispatcherFeedFilters] =
    useState<DispatcherFeedFilterState>(initialDispatcherFeedFilters);
  const [adminViewedDispatcherFeedFilters, setAdminViewedDispatcherFeedFilters] =
    useState<DispatcherFeedFilterState>(initialDispatcherFeedFilters);
  const [isWelcomePending, setIsWelcomePending] = useState(false);
  const [dispatcherIncidentLoginPrompt, setDispatcherIncidentLoginPrompt] =
    useState<DispatcherIncidentLoginPromptState>("idle");
  const [isFirstNavigationPending, setIsFirstNavigationPending] =
    useState(true);
  const [requestedDispatcherFormId, setRequestedDispatcherFormId] =
    useState<DispatcherFormId>();
  const [requestedLaboratoryReviewDateFrom, setRequestedLaboratoryReviewDateFrom] =
    useState<string>();
  const [requestedAssignmentsSection, setRequestedAssignmentsSection] =
    useState<OverviewAssignmentsSection>();
  const [isMobileNavigation, setIsMobileNavigation] = useState(() =>
    window.matchMedia(mobileNavigationMediaQuery).matches,
  );
  const [isNavigationOpen, setIsNavigationOpen] = useState(() =>
    !window.matchMedia(mobileNavigationMediaQuery).matches,
  );
  const [toasts, setToasts] = useState<AppToast[]>([]);
  const nextToastIdRef = useRef(0);
  const toastTimeoutIdsRef = useRef<Set<number>>(new Set());
  const toastAutoDismissTimeoutIdsRef = useRef<Map<number, number>>(new Map());
  const exitingToastIdsRef = useRef<Set<number>>(new Set());
  const loginNotificationRequestIdRef = useRef(0);
  const lastRecordedScreenRef = useRef("");

  useEffect(() => {
    const visibleOverviewNavigationItems =
      adminViewedAccount === undefined
        ? accessProfile.status === "ready"
          ? accessProfile.profile.activeAccess.navigationItems
          : []
        : adminViewedAccount.navigationItems;
    const visibleOverviewTab = resolveAllowedNavigationTab(
      adminViewedAccount === undefined ? ownerTab : adminViewedOwnerTab,
      navigationByBusinessTab,
      visibleOverviewNavigationItems,
    );

    if (
      accessProfile.status !== "ready" ||
      (
        !hasCapability(accessProfile.profile, "business.view_all_statistics") &&
        !(
          adminViewedAccount !== undefined &&
          hasAdminAccountPreviewAccess(accessProfile.profile)
        )
      ) ||
      visibleOverviewTab !== "overview"
    ) {
      setBusinessOverview(initialBusinessOverviewState);
      return;
    }

    let isActive = true;
    let isLoading = false;
    let currentController: AbortController | undefined;

    async function loadBusinessOverview() {
      if (isLoading) return;

      isLoading = true;
      currentController?.abort();
      currentController = new AbortController();

      setBusinessOverview((current) =>
        current.status === "ready"
          ? current
          : initialBusinessOverviewState,
      );
      try {
        const result = await requestBusinessOverview({
          signal: currentController.signal,
        });

        if (isActive) {
          setBusinessOverview(result);
        }
      } finally {
        isLoading = false;
      }
    }

    loadBusinessOverview();
    const intervalId = window.setInterval(loadBusinessOverview, 5_000);

    return () => {
      isActive = false;
      currentController?.abort();
      window.clearInterval(intervalId);
    };
  }, [
    accessProfile,
    adminViewedAccount,
    adminViewedOwnerTab,
    ownerTab,
    dispatcherSubmissionVersion,
  ]);

  useEffect(() => {
    const timeoutIds = toastTimeoutIdsRef.current;

    return () => {
      loginNotificationRequestIdRef.current += 1;
      timeoutIds.forEach((timeoutId) => window.clearTimeout(timeoutId));
      timeoutIds.clear();
      toastAutoDismissTimeoutIdsRef.current.clear();
      exitingToastIdsRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia(mobileNavigationMediaQuery);

    function handleViewportChange(event: MediaQueryListEvent) {
      setIsMobileNavigation(event.matches);
      setIsNavigationOpen(!event.matches);
    }

    mediaQuery.addEventListener("change", handleViewportChange);

    return () => mediaQuery.removeEventListener("change", handleViewportChange);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    setAccessProfile({
      status: "loading",
      message: "Загружаем профиль.",
    });

    requestAccessProfile({
      localDevFallback: isLocalTestFallbackEnabled,
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) {
        setAccessProfile(result);
      }
    });

    return () => {
      controller.abort();
    };
  }, [requestVersion]);

  useEffect(() => {
    if (accessProfile.status !== "ready") return;

    const controller = new AbortController();
    const requestId = navigationOrderRequestIdRef.current + 1;
    navigationOrderRequestIdRef.current = requestId;
    setNavigationOrderLoadState({ status: "loading" });
    void requestNavigationOrder({ signal: controller.signal }).then((result) => {
      if (
        controller.signal.aborted ||
        navigationOrderRequestIdRef.current !== requestId
      ) return;

      if (result.status === "ready") {
        setNavigationOrder(result.navigationOrder);
        setNavigationLabels(result.navigationLabels);
        setNavigationOrderLoadState({ status: "ready" });
      } else {
        setNavigationOrderLoadState({
          status: "error",
          message: result.message,
        });
      }
    });

    return () => controller.abort();
  }, [accessProfile, navigationOrderRequestVersion]);

  function handleNavigationOrderChange(
    order: AccountNavigationItem[],
    labels: NavigationLabels,
  ) {
    navigationOrderRequestIdRef.current += 1;
    setNavigationOrder(order);
    setNavigationLabels(labels);
    setNavigationOrderLoadState({ status: "ready" });
  }

  useEffect(() => {
    const visibleDispatcherNavigationItems =
      adminViewedAccount === undefined
        ? accessProfile.status === "ready"
          ? accessProfile.profile.activeAccess.navigationItems
          : []
        : adminViewedAccount.navigationItems;
    const visibleDispatcherTab = resolveAllowedNavigationTab(
      adminViewedAccount === undefined ? ownerTab : adminViewedOwnerTab,
      navigationByBusinessTab,
      visibleDispatcherNavigationItems,
    );
    const isAdminViewedFeed =
      accessProfile.status === "ready" &&
      accessProfile.profile.activeAccess.navigationItems.includes(
        "admin.account_preview",
      ) &&
      adminViewedAccount !== undefined;
    const activeDispatcherFeedFilters = isAdminViewedFeed
      ? adminViewedDispatcherFeedFilters
      : dispatcherFeedFilters;
    const productionDateFrom =
      activeDispatcherFeedFilters.group === "production"
        ? activeDispatcherFeedFilters.dateFrom || undefined
        : undefined;
    const productionDateTo =
      activeDispatcherFeedFilters.group === "production"
        ? activeDispatcherFeedFilters.dateTo || undefined
        : undefined;

    if (
      accessProfile.status !== "ready" ||
      (
        !hasCapability(accessProfile.profile, "business.view_dispatcher_feed") &&
        !isAdminViewedFeed
      ) ||
      (
        visibleDispatcherTab !== "dispatcher" &&
        visibleDispatcherTab !== "overview" &&
        visibleDispatcherTab !== "dispatcher_form"
      )
    ) {
      setDispatcherFeed(initialDispatcherFeedState);
      return;
    }

    let isActive = true;
    let isLoading = false;
    let currentController: AbortController | undefined;
    let completeHistory: DispatcherSubmission[] | undefined;
    const feedCache: DispatcherFeedCache = {};
    let previousPage: DispatcherFeedResult | undefined;
    let reloadTimeoutId: number | undefined;

    async function loadDispatcherFeed() {
      if (isLoading) {
        return;
      }

      isLoading = true;
      currentController?.abort();
      currentController = new AbortController();

      setDispatcherFeed((current) =>
        current.status === "ready"
          ? current
          : {
              status: "loading",
              message: "Загружаем историю.",
            },
      );

      try {
        const request = completeHistory === undefined
          ? requestCompleteDispatcherFeed
          : requestDispatcherFeed;
        const result = await request({
          signal: currentController.signal,
          localFallback: isLocalTestFallbackEnabled,
          limit: dispatcherFeedPageLimit,
          offset: 0,
          cache: feedCache,
          productionDateFrom,
          productionDateTo,
        });

        if (!isActive) {
          return;
        }

        if (result.status !== "ready") {
          setDispatcherFeed(result);
          return;
        }

        if (result === previousPage && completeHistory !== undefined) {
          const submissions = completeHistory;
          setDispatcherFeed((current) =>
            current.status === "ready" ? current : { ...result, submissions },
          );
          return;
        }
        previousPage = result;

        if (completeHistory === undefined) {
          completeHistory = result.submissions;
          setDispatcherFeed(result);
          return;
        }

        const mergedSubmissions = mergeDispatcherFeedSubmissions(
          completeHistory,
          result.submissions,
        );

        if (mergedSubmissions.length !== result.summary.total) {
          completeHistory = undefined;
          reloadTimeoutId = window.setTimeout(loadDispatcherFeed, 0);
          return;
        }

        completeHistory = mergedSubmissions;
        setDispatcherFeed({
          ...result,
          submissions: mergedSubmissions,
        });
      } finally {
        isLoading = false;
      }
    }

    loadDispatcherFeed();
    const intervalId = window.setInterval(loadDispatcherFeed, 5_000);

    return () => {
      isActive = false;
      currentController?.abort();
      window.clearInterval(intervalId);
      if (reloadTimeoutId !== undefined) {
        window.clearTimeout(reloadTimeoutId);
      }
    };
  }, [
    accessProfile,
    adminTab,
    adminViewedAccount,
    adminViewedDispatcherFeedFilters.group,
    adminViewedDispatcherFeedFilters.dateFrom,
    adminViewedDispatcherFeedFilters.dateTo,
    adminViewedOwnerTab,
    dispatcherFeedFilters.group,
    dispatcherFeedFilters.dateFrom,
    dispatcherFeedFilters.dateTo,
    ownerTab,
    dispatcherSubmissionVersion,
  ]);

  useEffect(() => {
    if (
      accessProfile.status !== "ready" ||
      (
        !canRequestDispatcherForms(accessProfile.profile) &&
        !(
          adminViewedAccount !== undefined &&
          hasAdminAccountPreviewAccess(accessProfile.profile)
        )
      )
    ) {
      setDispatcherForms(initialDispatcherFormsState);
      return;
    }

    const controller = new AbortController();

    setDispatcherForms({
      status: "loading",
      message: "Загружаем формы.",
    });

    requestDispatcherForms({
      localFallback: isLocalTestFallbackEnabled,
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) {
        setDispatcherForms(result);
      }
    });

    return () => {
      controller.abort();
    };
  }, [accessProfile, adminViewedAccount]);

  useEffect(() => {
    knownOwnRefractoryStatusesRef.current = new Map();
    hasLoadedOwnRefractoryRef.current = false;
    setReturnedRefractoryCounts(emptyReturnedRefractoryReportCounts);
    setReturnedRefractoryShifts([]);
    // Задача 133: лаборант тоже отправляет `Обжиг/Сортировка` из раздела
    // `Вагоны` и должен узнавать о подтверждении или возврате таблицы.
    if (
      effectiveRequestProfile === undefined ||
      (!hasCapability(
        effectiveRequestProfile,
        "business.submit_refractory_reports",
      ) &&
        !hasCapability(
          effectiveRequestProfile,
          "business.manage_laboratory_results",
        ))
    ) {
      return;
    }

    let isActive = true;
    let isLoading = false;
    let controller: AbortController | undefined;

    async function loadOwnRefractoryReports() {
      if (isLoading) return;
      isLoading = true;
      controller?.abort();
      controller = new AbortController();
      const result = await requestOwnRefractoryReports({
        signal: controller.signal,
      });
      isLoading = false;
      if (!isActive || controller.signal.aborted || result.status === "error") {
        return;
      }

      if (hasLoadedOwnRefractoryRef.current) {
        const notifications = buildRefractoryDecisionNotifications(
          knownOwnRefractoryStatusesRef.current,
          result.reports,
        );
        for (const notification of notifications) {
          handleShowToast(
            notification.title,
            notification.message,
            notification.tone,
          );
        }
        if (notifications.length > 0) {
          setRefractoryDecisionVersion((value) => value + 1);
        }
      }

      knownOwnRefractoryStatusesRef.current = buildRefractoryStatusMap(
        result.reports,
      );
      setReturnedRefractoryCounts(
        countReturnedRefractoryReportsByType(result.reports),
      );
      setReturnedRefractoryShifts(
        listReturnedRefractoryShifts(result.reports),
      );
      hasLoadedOwnRefractoryRef.current = true;
    }

    void loadOwnRefractoryReports();
    const intervalId = window.setInterval(loadOwnRefractoryReports, 5_000);
    return () => {
      isActive = false;
      controller?.abort();
      window.clearInterval(intervalId);
    };
  }, [effectiveRequestProfile]);

  useEffect(() => {
    setPendingRefractoryReports([]);
    setRefractoryQueueError("");
    knownPendingRefractoryIdsRef.current = new Set();
    hasLoadedPendingRefractoryRef.current = false;
    if (
      effectiveRequestProfile === undefined ||
      !hasCapability(
        effectiveRequestProfile,
        "business.review_refractory_reports",
      )
    ) {
      return;
    }

    let isActive = true;
    let isLoading = false;
    let controller: AbortController | undefined;

    async function loadPendingReports() {
      if (isLoading) return;
      isLoading = true;
      controller?.abort();
      controller = new AbortController();
      const result = await requestPendingRefractoryReports({
        signal: controller.signal,
      });
      isLoading = false;
      if (!isActive || controller.signal.aborted) return;

      if (result.status === "error") {
        setRefractoryQueueError(
          readShortUserMessage(
            result.message,
            "Не удалось проверить таблицы ОЦ.",
          ),
        );
        return;
      }

      const nextIds = new Set(result.reports.map((report) => report.id));
      const newReports = result.reports.filter(
        (report) => !knownPendingRefractoryIdsRef.current.has(report.id),
      );

      if (!hasLoadedPendingRefractoryRef.current && result.reports.length > 0) {
        handleShowToast(
          "Ожидают подтверждения",
          `Таблицы огнеупорного цеха: ${result.reports.length}.`,
          "suggestion",
        );
      } else if (newReports.length > 0) {
        handleShowToast(
          "Новая таблица ОЦ",
          newReports.length === 1
            ? "Поступила таблица на подтверждение."
            : `Поступило таблиц: ${newReports.length}.`,
          "suggestion",
        );
      }

      hasLoadedPendingRefractoryRef.current = true;
      knownPendingRefractoryIdsRef.current = nextIds;
      setRefractoryQueueError("");
      setPendingRefractoryReports(result.reports);
    }

    void loadPendingReports();
    const intervalId = window.setInterval(loadPendingReports, 5_000);
    return () => {
      isActive = false;
      controller?.abort();
      window.clearInterval(intervalId);
    };
  }, [effectiveRequestProfile]);

  useEffect(() => {
    if (
      accessProfile.status !== "ready" ||
      !accessProfile.profile.activeAccess.navigationItems.includes(
        "admin.account_preview",
      ) ||
      (adminTab !== "account_preview" && concretePreviewProfile === undefined)
    ) {
      accountPreviewRequest.current++;
      clearStoredAccountPreviewTarget();
      setAdminViewedAccount(undefined);
      setConcretePreviewProfile(undefined);
      setIsStartingAccountPreview(false);
    }
  }, [accessProfile, adminTab, concretePreviewProfile]);

  useEffect(() => {
    if (accessProfile.status !== "ready") {
      return;
    }

    const logoutAt = readDispatcherAutoLogoutAt(accessProfile.profile);

    if (logoutAt === undefined) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void handleAutomaticDispatcherLogout();
    }, Math.max(0, logoutAt.getTime() - Date.now()));

    return () => window.clearTimeout(timeoutId);
  }, [accessProfile]);

  useEffect(() => {
    if (!isWelcomePending || accessProfile.status !== "ready") {
      return;
    }

    const shortName = formatUserShortName(accessProfile.profile.displayName);
    const requestId = loginNotificationRequestIdRef.current + 1;
    loginNotificationRequestIdRef.current = requestId;

    handleShowToast(
      "Добро пожаловать",
      shortName.length > 0 ? `Здравствуйте, ${shortName}!` : "Здравствуйте!",
      "success",
    );
    setIsWelcomePending(false);
    void requestLoginNotifications().then((result) => {
      if (
        loginNotificationRequestIdRef.current !== requestId ||
        result.status !== "ready"
      ) return;
      result.notifications.forEach(({ title, message, tone }) => {
        handleShowToast(title, message, tone);
      });
    });
  }, [accessProfile, isWelcomePending]);

  useEffect(() => {
    if (
      !isFirstNavigationPending ||
      accessProfile.status !== "ready" ||
      navigationOrderLoadState.status === "loading"
    ) {
      return;
    }

    setIsFirstNavigationPending(false);
    const [firstItem] = buildVisibleNavigationItems(
      accessProfile.profile.activeAccess.navigationItems,
      navigationOrder,
    );

    if (firstItem === undefined) {
      return;
    }

    const firstBusinessTab = getBusinessTabForNavigationItem(firstItem);

    if (firstBusinessTab !== undefined) {
      setWorkspaceKind("business");
      setOwnerTab(firstBusinessTab);
      setRequestedAssignmentsSection(undefined);
      return;
    }

    const firstAdminTab = getAdminTabForNavigationItem(firstItem);

    if (firstAdminTab !== undefined) {
      setWorkspaceKind("admin");
      setAdminTab(firstAdminTab);
    }
  }, [
    accessProfile,
    isFirstNavigationPending,
    navigationOrder,
    navigationOrderLoadState.status,
  ]);

  useEffect(() => {
    if (
      dispatcherIncidentLoginPrompt !== "pending" ||
      accessProfile.status !== "ready"
    ) {
      return;
    }

    if (
      !accessProfile.profile.activeAccess.navigationItems.includes(
        "business.dispatcher_form",
      )
    ) {
      setDispatcherIncidentLoginPrompt("idle");
      return;
    }

    if (dispatcherFeed.status !== "ready") {
      return;
    }

    const hasOpenWork =
      dispatcherFeed.openIncidents.length > 0 ||
      buildOpenVisitorOptions(dispatcherFeed.submissions).length > 0;

    setDispatcherIncidentLoginPrompt(hasOpenWork ? "open" : "idle");
  }, [accessProfile, dispatcherFeed, dispatcherIncidentLoginPrompt]);

  useEffect(() => {
    if (effectiveRequestProfile === undefined || isStartingAccountPreview) {
      return;
    }

    const profile = effectiveRequestProfile;
    const previewTab = adminViewedAccount === undefined
      ? undefined
      : resolveAllowedNavigationTab(
          adminViewedOwnerTab,
          navigationByBusinessTab,
          adminViewedAccount.navigationItems,
        );
    const activeBusinessTab = resolveAllowedNavigationTab(
      ownerTab,
      navigationByBusinessTab,
      profile.activeAccess.navigationItems,
    );
    const activeAdminTab = resolveAllowedNavigationTab(
      adminTab,
      navigationByAdminTab,
      profile.activeAccess.navigationItems,
    );
    const activeWorkspaceKind = resolveAllowedWorkspaceKind(
      workspaceKind,
      profile.activeAccess.navigationItems,
    );
    const visibleBusinessTab = previewTab ?? activeBusinessTab;
    const screenId = concretePreviewProfile === undefined && adminViewedAccount !== undefined && previewTab !== undefined
      ? getBusinessAuditScreenId(previewTab)
      : activeWorkspaceKind === "admin" && activeAdminTab !== undefined
        ? getAdminNavigationItem(activeAdminTab)
        : visibleBusinessTab === undefined
          ? undefined
          : getBusinessAuditScreenId(visibleBusinessTab);

    if (screenId === undefined) {
      return;
    }

    const screenKey = `${profile.activeAccess.accountId}:${screenId}`;

    if (lastRecordedScreenRef.current === screenKey) {
      return;
    }

    lastRecordedScreenRef.current = screenKey;
    void recordAuditScreenView(screenId);
  }, [
    effectiveRequestProfile,
    concretePreviewProfile,
    isStartingAccountPreview,
    adminTab,
    adminViewedAccount,
    adminViewedOwnerTab,
    ownerTab,
    workspaceKind,
  ]);

  function scheduleToastTimeout(callback: () => void, delayMs: number) {
    const timeoutId = window.setTimeout(() => {
      toastTimeoutIdsRef.current.delete(timeoutId);
      callback();
    }, delayMs);

    toastTimeoutIdsRef.current.add(timeoutId);
    return timeoutId;
  }

  function cancelToastTimeout(timeoutId: number) {
    window.clearTimeout(timeoutId);
    toastTimeoutIdsRef.current.delete(timeoutId);
  }

  function handleShowToast(
    title: string,
    message: string,
    tone: NotificationTone,
  ) {
    const toastId = nextToastIdRef.current + 1;
    nextToastIdRef.current = toastId;

    setToasts((current) =>
      prependToast(current, {
        id: toastId,
        title,
        message,
        tone,
        state: "visible",
      }),
    );

    if (shouldToastAutoDismiss(tone)) {
      const timeoutId = scheduleToastTimeout(() => {
        toastAutoDismissTimeoutIdsRef.current.delete(toastId);
        handleDismissToast(toastId);
      }, successToastVisibleDurationMs);
      toastAutoDismissTimeoutIdsRef.current.set(toastId, timeoutId);
    }
  }

  function handleDismissToast(toastId: number) {
    const autoDismissTimeoutId =
      toastAutoDismissTimeoutIdsRef.current.get(toastId);
    if (autoDismissTimeoutId !== undefined) {
      cancelToastTimeout(autoDismissTimeoutId);
      toastAutoDismissTimeoutIdsRef.current.delete(toastId);
    }
    if (exitingToastIdsRef.current.has(toastId)) {
      return;
    }

    exitingToastIdsRef.current.add(toastId);
    setToasts((current) => markToastExiting(current, toastId));
    scheduleToastTimeout(() => {
      setToasts((current) => removeToast(current, toastId));
      exitingToastIdsRef.current.delete(toastId);
    }, toastExitDurationMs);
  }

  function clearToastStack() {
    toastTimeoutIdsRef.current.forEach((timeoutId) =>
      window.clearTimeout(timeoutId),
    );
    toastTimeoutIdsRef.current.clear();
    toastAutoDismissTimeoutIdsRef.current.clear();
    exitingToastIdsRef.current.clear();
    setToasts([]);
  }

  async function handleSelectAccount(option: DevAccessOption) {
    setSessionRequest({
      status: "loading",
      position: option.position,
    });

    const result = await selectDevAccessSession(option, {
      localDevFallback: isLocalTestFallbackEnabled,
    });
    handleSessionResult(result, "login");
  }

  async function handlePasswordLogin(credentials: {
    login: string;
    password: string;
  }) {
    setSessionRequest({
      status: "loading",
    });

    const result = await loginWithPassword(credentials);
    handleSessionResult(result, "login");
  }

  async function handleClearSession() {
    loginNotificationRequestIdRef.current += 1;
    setIsWelcomePending(false);
    setDispatcherIncidentLoginPrompt("idle");
    setRequestedDispatcherFormId(undefined);
    clearToastStack();
    setSessionRequest({
      status: "loading",
    });

    const result = isProductionApp
      ? await logoutAuthSession()
      : await clearDevAccessSession({
          localDevFallback: isLocalTestFallbackEnabled,
        });
    handleSessionResult(result, "logout");
  }

  async function handleAutomaticDispatcherLogout() {
    loginNotificationRequestIdRef.current += 1;
    setIsWelcomePending(false);
    setDispatcherIncidentLoginPrompt("idle");
    setRequestedDispatcherFormId(undefined);
    setIsNavigationOpen(false);
    clearToastStack();
    setSessionRequest({
      status: "loading",
    });

    if (isProductionApp) {
      await logoutAuthSession();
    } else {
      await clearDevAccessSession({
        localDevFallback: isLocalTestFallbackEnabled,
      });
    }

    setSessionRequest(initialSessionRequestState);
    setRequestVersion((version) => version + 1);
  }

  function handleSessionResult(
    result: DevAccessSessionResult | AuthSessionResult,
    action: "login" | "logout",
  ) {
    if (result.status === "ready") {
      setIsWelcomePending(action === "login");
      setIsFirstNavigationPending(true);
      setDispatcherIncidentLoginPrompt(
        action === "login" ? "pending" : "idle",
      );
      setRequestedDispatcherFormId(undefined);
      setIsNavigationOpen(action === "login" && !isMobileNavigation);
      setSessionRequest(initialSessionRequestState);
      setRequestVersion((version) => version + 1);
      return;
    }

    setSessionRequest({
      status: "error",
      message: readShortUserMessage(
        result.message,
        "Не удалось войти. Попробуйте ещё раз.",
      ),
    });
  }

  function handleRetryProfile() {
    setRequestVersion((version) => version + 1);
  }

  function handleDispatcherFeedFiltersChange(
    patch: Partial<DispatcherFeedFilterState>,
  ) {
    setDispatcherFeedFilters((current) => ({
      ...current,
      ...patch,
    }));
  }

  function handleAdminViewedDispatcherFeedFiltersChange(
    patch: Partial<DispatcherFeedFilterState>,
  ) {
    setAdminViewedDispatcherFeedFilters((current) => ({
      ...current,
      ...patch,
    }));
  }

  function handleOwnerTabNavigation(tab: BusinessTab) {
    setIsFirstNavigationPending(false);
    setRequestedAssignmentsSection(undefined);
    setWorkspaceKind("business");
    setOwnerTab(tab);
    if (tab === "dispatcher") {
      setDispatcherFeedFilters(initialDispatcherFeedFilters);
    }
    if (tab === "dispatcher_form") {
      setDataEntryStatus("");
    }
    setWorkspaceNavigationVersion((version) => version + 1);
  }

  function handleAdminViewedOwnerTabNavigation(tab: BusinessTab) {
    setRequestedAssignmentsSection(undefined);
    setWorkspaceKind("business");
    setAdminViewedOwnerTab(tab);
    if (tab === "dispatcher") {
      setAdminViewedDispatcherFeedFilters(initialDispatcherFeedFilters);
    }
    if (tab === "dispatcher_form") {
      setAdminViewedDataEntryStatus("");
    }
    setWorkspaceNavigationVersion((version) => version + 1);
  }

  function handleAdminTabNavigation(tab: AdminTab) {
    setIsFirstNavigationPending(false);
    setWorkspaceKind("admin");
    setAdminTab(tab);
    setWorkspaceNavigationVersion((version) => version + 1);
  }

  /** Обзор → блок «Диспетчерской»: переключает раздел и фильтр одной операцией. */
  function navigateOverviewToDispatcherGroup(
    group: DispatcherFeedGroup,
    navigateTab: (tab: BusinessTab) => void,
    changeFilters: (patch: Partial<DispatcherFeedFilterState>) => void,
    productionSection?: ProductionReportSection,
  ) {
    navigateTab("dispatcher");
    const range = buildDispatcherFeedDateRange("current_month");
    changeFilters({
      group,
      period: "current_month",
      dateFrom: range.dateFrom ?? "",
      dateTo: range.dateTo ?? "",
      incidentView: "period",
      ...(productionSection === undefined ? {} : { productionSection }),
    });
  }

  function handleOverviewDispatcherNavigate(
    group: DispatcherFeedGroup,
    productionSection?: ProductionReportSection,
  ) {
    navigateOverviewToDispatcherGroup(
      group,
      handleOwnerTabNavigation,
      handleDispatcherFeedFiltersChange,
      productionSection,
    );
  }

  function handleAdminViewedOverviewDispatcherNavigate(
    group: DispatcherFeedGroup,
    productionSection?: ProductionReportSection,
  ) {
    navigateOverviewToDispatcherGroup(
      group,
      handleAdminViewedOwnerTabNavigation,
      handleAdminViewedDispatcherFeedFiltersChange,
      productionSection,
    );
  }

  function handleOverviewLaboratoryNavigate() {
    setRequestedLaboratoryReviewDateFrom(
      buildDispatcherFeedDateRange("current_month").dateFrom,
    );
    handleOwnerTabNavigation("laboratory_review");
  }

  function handleAdminViewedOverviewLaboratoryNavigate() {
    setRequestedLaboratoryReviewDateFrom(
      buildDispatcherFeedDateRange("current_month").dateFrom,
    );
    handleAdminViewedOwnerTabNavigation("laboratory_review");
  }

  /** Обзор → плашка поручений: вкладка «Поручения» сразу на реестре плашки. */
  function handleOverviewAssignmentsNavigate(section: OverviewAssignmentsSection) {
    handleOwnerTabNavigation("assignments");
    setRequestedAssignmentsSection(section);
  }

  function handleAdminViewedOverviewAssignmentsNavigate(section: OverviewAssignmentsSection) {
    handleAdminViewedOwnerTabNavigation("assignments");
    setRequestedAssignmentsSection(section);
  }

  function handleOpenIncidentClosingFromLoginPrompt() {
    setDispatcherIncidentLoginPrompt("idle");
    setRequestedDispatcherFormId("incident_close");
    handleOwnerTabNavigation("dispatcher_form");
  }

  function handleOpenVisitorExitFromLoginPrompt() {
    setDispatcherIncidentLoginPrompt("idle");
    setRequestedDispatcherFormId("visitor_exit");
    handleOwnerTabNavigation("dispatcher_form");
  }

  function handleRefractoryReportResolved(reportId: string) {
    knownPendingRefractoryIdsRef.current.delete(reportId);
    setPendingRefractoryReports((current) =>
      current.filter((report) => report.id !== reportId),
    );
  }

  async function handleStartAdminAccountView(account: AdminAccountSummary) {
    const request = ++accountPreviewRequest.current;
    setAdminViewedAccount(undefined);
    setWorkspaceKind("admin");
    setAdminTab("account_preview");
    storeAccountPreviewTarget(readAdminPreviewTargetAddress(account));
    setConcretePreviewProfile(undefined);
    if (isConcretePreviewAccount(account)) {
      setIsStartingAccountPreview(true);
      const result = await requestAccessProfile({ localDevFallback: false });
      if (request !== accountPreviewRequest.current) return;
      setIsStartingAccountPreview(false);
      if (result.status !== "ready" || result.profile.activeAccess.accountId !== account.accessId) {
        clearStoredAccountPreviewTarget();
        handleShowToast("Просмотр аккаунта", "Не удалось открыть выбранный аккаунт. Обновите список и повторите.", "warning");
        return;
      }
      setConcretePreviewProfile(result.profile);
      account = { ...account, userDisplayName: result.profile.displayName, navigationItems: result.profile.activeAccess.navigationItems, capabilities: result.profile.activeAccess.capabilities };
    }
    setAdminViewedNavigationLevel(undefined);
    setWorkspaceKind("business");
    setAdminViewedAccount(account);
    setAdminViewedOwnerTab("overview");
    setRequestedAssignmentsSection(undefined);
    setAdminViewedDataEntryStatus("");
    setIsAdminViewedDataEntrySubmitting(false);
    setAdminViewedDispatcherFeedFilters(initialDispatcherFeedFilters);
  }

  function handleChangeAdminPreviewLevel(level: string) {
    if (adminViewedAccount === undefined) {
      return;
    }

    storeAccountPreviewTarget(
      readAdminPreviewTargetAddress(adminViewedAccount, level),
    );
    setAdminViewedNavigationLevel(
      level === adminPreviewAllLevelsId ? undefined : level,
    );
    // Права приходят с сервера вместе с данными, поэтому раздел нужно
    // перемонтировать: иначе он оставит на экране ответ прошлой роли.
    setWorkspaceNavigationVersion((version) => version + 1);
  }

  function handleStopAdminAccountView() {
    accountPreviewRequest.current++;
    setIsStartingAccountPreview(false);
    setConcretePreviewProfile(undefined);
    setAdminTab("account_preview");
    clearStoredAccountPreviewTarget();
    setAdminViewedNavigationLevel(undefined);
    setWorkspaceKind("admin");
    setAdminViewedAccount(undefined);
    setAdminViewedDataEntryStatus("");
    setIsAdminViewedDataEntrySubmitting(false);
  }

  async function handleDataEntrySubmit(
    event: FormEvent<HTMLFormElement>,
    actingProfile?: ServerUserProfile,
    controls: DataEntrySubmitStateControls = {
      setStatus: setDataEntryStatus,
      setIsSubmitting: setIsDataEntrySubmitting,
    },
    callbacks: DataEntrySubmitCallbacks = {},
  ) {
    event.preventDefault();

    const submitProfile =
      actingProfile ??
      (accessProfile.status === "ready" ? accessProfile.profile : undefined);

    if (submitProfile === undefined) {
      controls.setStatus("Войдите в аккаунт и повторите.");
      return;
    }

    if (
      !canSubmitDispatcherForms(submitProfile)
    ) {
      controls.setStatus("Нет права отправки.");
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const formId = String(formData.get("formId") ?? "");
    const formDefinition =
      dispatcherForms.status === "ready"
        ? dispatcherForms.forms.find((item) => item.id === formId)
        : undefined;

    if (dispatcherForms.status !== "ready") {
      controls.setStatus("Формы ещё загружаются.");
      return;
    }

    if (formDefinition === undefined) {
      controls.setStatus("Выберите форму заново.");
      return;
    }

    const payload = readDispatcherSubmissionPayload(formData, formDefinition);

    if (formDefinition.id === "equipment") {
      const equipmentOptions = readEquipmentOptions(formDefinition);
      const equipmentReportPayloads = buildEquipmentReportPayloads({
        equipmentOptions,
        form: formDefinition,
        reportDate: payload.reportDate ?? getTodayDateValue(),
        storage: readBrowserEquipmentDraftStorage(),
      });

      if (equipmentReportPayloads.length !== equipmentOptions.length) {
        controls.setStatus(
          `Внесите данные по всем позициям оборудования: ${equipmentReportPayloads.length}/${equipmentOptions.length}.`,
        );
        return;
      }

      for (const equipmentPayload of equipmentReportPayloads) {
        const validationMessage = validateDispatcherPayloadForSubmit(
          formDefinition,
          equipmentPayload,
        );

        if (validationMessage !== undefined) {
          controls.setStatus(
            `${equipmentPayload.equipment ?? "Оборудование"}: ${validationMessage}`,
          );
          return;
        }
      }

      controls.setIsSubmitting(true);
      controls.setStatus("Сохраняем отчёт.");

      const result = await submitDispatcherEquipmentReport(
        {
          items: equipmentReportPayloads,
        },
        {
          localFallback: isLocalTestFallbackEnabled,
        },
      );

      controls.setIsSubmitting(false);

      if (result.status === "ready") {
        const successMessage = readEquipmentReportSuccessMessage(result);

        controls.setStatus(successMessage);
        setDispatcherSubmissionVersion((version) => version + 1);
        callbacks.onSuccess?.(successMessage);
        return;
      }

      // Список оборудования изменили, пока анкета была открыта: сервер требует
      // текущий список, поэтому анкету перечитываем и просим дозаполнить.
      if (isDispatcherEquipmentListChanged(result.message)) {
        const refreshedForms = await requestDispatcherForms({
          localFallback: isLocalTestFallbackEnabled,
        });

        if (refreshedForms.status === "ready") {
          setDispatcherForms(refreshedForms);
        }

        controls.setStatus(
          "Список оборудования изменился. Заполните новые позиции и отправьте отчёт ещё раз.",
        );
        return;
      }

      controls.setStatus(
        readShortUserMessage(
          result.message,
          "Не удалось отправить отчёт. Проверьте данные и повторите.",
        ),
      );
      return;
    }

    const validationMessage = validateDispatcherPayloadForSubmit(
      formDefinition,
      payload,
    );

    if (validationMessage !== undefined) {
      controls.setStatus(validationMessage);
      return;
    }

    controls.setIsSubmitting(true);
    controls.setStatus("Отправляем данные.");

    const result = await submitDispatcherSubmission(
      {
        formId: formDefinition.id,
        payload,
      },
      {
        localFallback: isLocalTestFallbackEnabled,
      },
    );

    controls.setIsSubmitting(false);

    if (result.status === "ready") {
      const successMessage = readSubmissionSuccessMessage(result);

      controls.setStatus(successMessage);
      setDispatcherSubmissionVersion((version) => version + 1);
      resetDispatcherForm(form, formDefinition.id);
      callbacks.onSuccess?.(successMessage);

      return;
    }

    controls.setStatus(
      readShortUserMessage(
        result.message,
        "Не удалось отправить. Проверьте данные и повторите.",
      ),
    );
  }

  if (accessProfile.status !== "ready") {
    return (
      <AuthScreen
        accessProfile={accessProfile}
        sessionRequest={sessionRequest}
        onRetry={handleRetryProfile}
        onSelectAccount={handleSelectAccount}
        onLogin={handlePasswordLogin}
        mode={isProductionApp ? "production" : "test"}
      />
    );
  }

  const profile = accessProfile.profile;
  const viewedProfile =
    profile.activeAccess.navigationItems.includes("admin.account_preview") &&
    adminViewedAccount !== undefined
      ? concretePreviewProfile ?? buildAdminPreviewProfile(adminViewedAccount)
      : undefined;
  const isAdminPreviewMode = viewedProfile !== undefined;
  const visibleProfile = viewedProfile ?? profile;
  const visibleWorkspaceKind = resolveAllowedWorkspaceKind(
    viewedProfile === undefined || concretePreviewProfile !== undefined ? workspaceKind : "business",
    visibleProfile.activeAccess.navigationItems,
  ) ?? workspaceKind;
  const hasVisibleNavigationAccess =
    visibleProfile.activeAccess.navigationItems.length > 0;
  const visibleOwnerTab = viewedProfile !== undefined ? adminViewedOwnerTab : ownerTab;
  const visibleDispatcherFeedFilters =
    viewedProfile === undefined
      ? dispatcherFeedFilters
      : adminViewedDispatcherFeedFilters;
  const visibleDataEntryStatus =
    viewedProfile !== undefined
      ? adminViewedDataEntryStatus
      : dataEntryStatus;
  const isVisibleDataEntrySubmitting =
    viewedProfile !== undefined
      ? isAdminViewedDataEntrySubmitting
      : isDataEntrySubmitting;

  const handleVisibleDataEntrySubmit: DataEntrySubmitHandler = (
    event,
    actingProfile,
    controls,
    callbacks,
  ) => {
    if (viewedProfile !== undefined) {
      handleDataEntrySubmit(
        event,
        viewedProfile,
        {
          setStatus: setAdminViewedDataEntryStatus,
          setIsSubmitting: setIsAdminViewedDataEntrySubmitting,
        },
        callbacks,
      );
      return;
    }

    handleDataEntrySubmit(event, actingProfile, controls, callbacks);
  };

  return (
    <InstanceNavigationContext.Provider value={instanceNavigationItems}>
    <TableLayoutProvider key={visibleProfile.activeAccess.accountId} canConfigure={hasCapability(concretePreviewProfile ?? profile, "platform.manage_table_layouts")}>
    <main
      className={`ops-shell ${
        isNavigationOpen
          ? "ops-shell-navigation-open"
          : "ops-shell-navigation-collapsed"
      } ${isAdminPreviewMode ? "ops-shell-admin-preview" : ""}`}
    >
      <SideRail
        profile={visibleProfile}
        signedInDisplayName={concretePreviewProfile?.displayName ?? profile.displayName}
        isAdminPreviewMode={isAdminPreviewMode}
        previewLevel={adminViewedNavigationLevel}
        previewLevels={
          adminViewedAccount === undefined
            ? undefined
            : readAdminPreviewNavigationLevels(adminViewedAccount)
        }
        onChangePreviewLevel={handleChangeAdminPreviewLevel}
        isMobile={isMobileNavigation}
        isOpen={isNavigationOpen}
        onToggle={() => setIsNavigationOpen((current) => !current)}
        onRequestClose={() => setIsNavigationOpen(false)}
        onClearSession={
          viewedProfile === undefined ? handleClearSession : handleStopAdminAccountView
        }
        isSessionLoading={
          viewedProfile === undefined && sessionRequest.status === "loading"
        }
        sessionError={
          viewedProfile === undefined && sessionRequest.status === "error"
            ? sessionRequest.message
            : undefined
        }
        ownerTab={visibleOwnerTab}
        workspaceKind={visibleWorkspaceKind}
        onOwnerTabChange={
          viewedProfile !== undefined
            ? handleAdminViewedOwnerTabNavigation
            : handleOwnerTabNavigation
        }
        adminTab={adminTab}
        navigationOrder={navigationOrder}
        navigationLabels={navigationLabels}
        navigationOrderLoadState={navigationOrderLoadState}
        onNavigationOrderRetry={() =>
          setNavigationOrderRequestVersion((version) => version + 1)
        }
        onAdminTabChange={handleAdminTabNavigation}
        lockedNavigationItems={
          // Сервер не передаёт типовому предпросмотру админских прав, но выданные
          // должности разделы видны в меню неактивными.
          isAdminPreviewMode && concretePreviewProfile === undefined
            ? adminViewedAccount?.navigationItems.filter(isAdminNavigationItem)
            : undefined
        }
        pendingRefractoryCount={
          pendingRefractoryReports.length
        }
        returnedRefractoryCount={
          returnedRefractoryCount
        }
        returnedRefractoryShifts={
          returnedRefractoryShifts
        }
      />

      {isMobileNavigation && isNavigationOpen ? (
        <button
          aria-label="Закрыть меню"
          className="rail-backdrop"
          type="button"
          onClick={() => setIsNavigationOpen(false)}
        />
      ) : null}

      <ToastViewport toasts={toasts} onDismiss={handleDismissToast} />

      {dispatcherIncidentLoginPrompt === "open" &&
      dispatcherFeed.status === "ready" ? (
        <DispatcherLoginPrompt
          openIncidentCount={dispatcherFeed.openIncidents.length}
          openVisitorCount={
            buildOpenVisitorOptions(dispatcherFeed.submissions).length
          }
          onContinue={() => setDispatcherIncidentLoginPrompt("idle")}
          onOpenIncidentClosing={handleOpenIncidentClosingFromLoginPrompt}
          onOpenVisitorExit={handleOpenVisitorExitFromLoginPrompt}
        />
      ) : null}

      {isStartingAccountPreview ? <div className="app-session-loading"><LoadingIndicator label="Открываем аккаунт…" variant="inline" /></div> : null}
      {viewedProfile === undefined && sessionRequest.status === "loading" ? (
        <div className="app-session-loading">
          <LoadingIndicator label="Выходим из аккаунта…" variant="inline" />
        </div>
      ) : null}

      <section
        className={`workspace${
          hasVisibleNavigationAccess ? "" : " workspace-empty"
        }`}
        aria-label="Рабочая область"
      >
        <WorkspaceBoundary key={`${visibleProfile.activeAccess.accountId}:${workspaceNavigationVersion}:${visibleWorkspaceKind}:${visibleOwnerTab}:${adminTab}`}>
          <RoleWorkspace
            key={`${visibleProfile.activeAccess.accountId}:${workspaceNavigationVersion}`}
            profile={visibleProfile}
            dataEntryStatus={visibleDataEntryStatus}
            isDataEntrySubmitting={isVisibleDataEntrySubmitting}
            onDataEntrySubmit={handleVisibleDataEntrySubmit}
            ownerTab={visibleOwnerTab}
            onOwnerTabChange={
              viewedProfile !== undefined
                ? handleAdminViewedOwnerTabNavigation
                : handleOwnerTabNavigation
            }
            adminTab={adminTab}
            workspaceKind={visibleWorkspaceKind}
            dispatcherFeed={dispatcherFeed}
            businessOverview={businessOverview}
            dispatcherForms={dispatcherForms}
            dispatcherSubmissionVersion={dispatcherSubmissionVersion}
            dispatcherFeedFilters={visibleDispatcherFeedFilters}
            onDispatcherFeedFiltersChange={
              viewedProfile === undefined
                ? handleDispatcherFeedFiltersChange
                : handleAdminViewedDispatcherFeedFiltersChange
            }
            onDataEntryStatusReset={
              viewedProfile !== undefined
                ? () => setAdminViewedDataEntryStatus("")
                : () => setDataEntryStatus("")
            }
            onShowToast={handleShowToast}
            onProductionSnapshotSynchronized={() => {
              void handleClearSession();
            }}
            onSelectAdminAccountView={handleStartAdminAccountView}
            navigationOrder={navigationOrder}
            navigationLabels={navigationLabels}
            navigationOrderLoadState={navigationOrderLoadState}
            onNavigationOrderChange={handleNavigationOrderChange}
            onNavigationOrderRetry={() =>
              setNavigationOrderRequestVersion((version) => version + 1)
            }
            pendingRefractoryReports={pendingRefractoryReports}
            refractoryQueueError={refractoryQueueError}
            refractoryDecisionVersion={refractoryDecisionVersion}
            onRefractoryReportResolved={handleRefractoryReportResolved}
            requestedDispatcherFormId={
              viewedProfile === undefined ? requestedDispatcherFormId : undefined
            }
            onRequestedDispatcherFormHandled={() =>
              setRequestedDispatcherFormId(undefined)
            }
            requestedLaboratoryReviewDateFrom={requestedLaboratoryReviewDateFrom}
            onOverviewNavigateToDispatcherGroup={
              viewedProfile === undefined
                ? handleOverviewDispatcherNavigate
                : handleAdminViewedOverviewDispatcherNavigate
            }
            onOverviewNavigateToLaboratoryReview={
              viewedProfile === undefined
                ? handleOverviewLaboratoryNavigate
                : handleAdminViewedOverviewLaboratoryNavigate
            }
            requestedAssignmentsSection={requestedAssignmentsSection}
            onOverviewNavigateToAssignments={
              viewedProfile === undefined
                ? handleOverviewAssignmentsNavigate
                : handleAdminViewedOverviewAssignmentsNavigate
            }
          />
        </WorkspaceBoundary>
      </section>
    </main>
    </TableLayoutProvider>
    </InstanceNavigationContext.Provider>
  );
}

function AuthScreen({
  accessProfile,
  sessionRequest,
  onRetry,
  onSelectAccount,
  onLogin,
  mode,
}: {
  accessProfile: AccessProfileLoadState;
  sessionRequest: SessionRequestState;
  onRetry: () => void;
  onSelectAccount: (option: DevAccessOption) => void;
  onLogin: (credentials: { login: string; password: string }) => void;
  mode: "test" | "production";
}) {
  const authShellRef = useRef<HTMLElement>(null);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [devAccessOptions, setDevAccessOptions] =
    useState<DevAccessOptionsLoadState>({
      status: "loading",
      message: "Загружаем тестовые аккаунты.",
    });
  useLayoutEffect(() => {
    const authShell = authShellRef.current;
    if (authShell === null) {
      return;
    }
    const authScrollContainer = authShell;

    let resetFrameId = 0;
    let restoreGuardTimerId = 0;
    let isRestoreGuardActive = false;
    const previousScrollRestoration = window.history.scrollRestoration;
    const canUseAnimationFrame =
      typeof window.requestAnimationFrame === "function" &&
      typeof window.cancelAnimationFrame === "function";
    const scheduleReset = canUseAnimationFrame
      ? window.requestAnimationFrame.bind(window)
      : (callback: FrameRequestCallback) =>
          window.setTimeout(() => callback(window.performance.now()), 0);
    const cancelScheduledReset = canUseAnimationFrame
      ? window.cancelAnimationFrame.bind(window)
      : window.clearTimeout.bind(window);

    function resetAuthScroll() {
      authScrollContainer.scrollTop = 0;
      authScrollContainer.scrollLeft = 0;
    }

    function releaseRestoreGuard() {
      isRestoreGuardActive = false;
      window.clearTimeout(restoreGuardTimerId);
    }

    function keepRestoredPageAtTop() {
      if (isRestoreGuardActive) {
        resetAuthScroll();
      }
    }

    function resetAuthScrollAfterPageRestore() {
      isRestoreGuardActive = true;
      resetAuthScroll();
      cancelScheduledReset(resetFrameId);
      resetFrameId = scheduleReset(resetAuthScroll);
      window.clearTimeout(restoreGuardTimerId);
      restoreGuardTimerId = window.setTimeout(
        releaseRestoreGuard,
        authScrollRestoreGuardDurationMs,
      );
    }

    window.history.scrollRestoration = "manual";
    resetAuthScrollAfterPageRestore();
    window.addEventListener("pageshow", resetAuthScrollAfterPageRestore);
    window.addEventListener("pagehide", resetAuthScroll);
    authScrollContainer.addEventListener("scroll", keepRestoredPageAtTop);
    authScrollContainer.addEventListener("wheel", releaseRestoreGuard, {
      passive: true,
    });
    authScrollContainer.addEventListener("touchstart", releaseRestoreGuard, {
      passive: true,
    });
    authScrollContainer.addEventListener("pointerdown", releaseRestoreGuard);
    authScrollContainer.addEventListener("keydown", releaseRestoreGuard);

    return () => {
      releaseRestoreGuard();
      cancelScheduledReset(resetFrameId);
      window.history.scrollRestoration = previousScrollRestoration;
      window.removeEventListener("pageshow", resetAuthScrollAfterPageRestore);
      window.removeEventListener("pagehide", resetAuthScroll);
      authScrollContainer.removeEventListener("scroll", keepRestoredPageAtTop);
      authScrollContainer.removeEventListener("wheel", releaseRestoreGuard);
      authScrollContainer.removeEventListener("touchstart", releaseRestoreGuard);
      authScrollContainer.removeEventListener(
        "pointerdown",
        releaseRestoreGuard,
      );
      authScrollContainer.removeEventListener("keydown", releaseRestoreGuard);
    };
  }, [accessProfile.status, devAccessOptions.status, mode]);
  useEffect(() => {
    if (mode === "production") {
      return;
    }

    const controller = new AbortController();

    requestDevAccessOptions({
      localDevFallback: isLocalTestFallbackEnabled,
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) {
        setDevAccessOptions(result);
      }
    });

    return () => controller.abort();
  }, [mode]);
  const isBusy =
    accessProfile.status === "loading" ||
    sessionRequest.status === "loading" ||
    (mode === "test" && devAccessOptions.status === "loading");
  const statusMessage =
    sessionRequest.status === "error"
      ? readShortUserMessage(
          sessionRequest.message,
          "Не удалось войти. Попробуйте ещё раз.",
        )
      : accessProfile.status === "loading"
        ? shellCopy.authLoading
        : mode === "test" && devAccessOptions.status === "loading"
          ? devAccessOptions.message
          : mode === "test" && devAccessOptions.status === "error"
            ? readShortUserMessage(
                devAccessOptions.message,
                "Не удалось загрузить тестовые аккаунты.",
              )
        : accessProfile.status === "error"
          ? readShortUserMessage(
              accessProfile.message,
              "Не удалось загрузить профиль.",
            )
          : mode === "production"
            ? "Введите логин и пароль."
            : "Выберите должность для входа.";

  function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    onLogin({
      login,
      password,
    });
  }

  return (
    <main className="auth-shell" ref={authShellRef}>
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="brand-mark" aria-hidden="true">
          <img alt="" src="/nmou-vector-icon.png" />
        </div>
        <div className="auth-copy">
          <p className="eyebrow"></p>
          <h1 id="auth-title">
            {mode === "production" ? `Вход в ${shellCopy.productName}` : shellCopy.authTitle}
          </h1>
          <p>
            {mode === "production"
              ? "Войдите в рабочий аккаунт."
              : shellCopy.authLead}
          </p>
        </div>

        {mode === "production" ? (
          <form className="auth-login-form" onSubmit={handleLoginSubmit}>
            <label>
              <span>Логин</span>
              <input
                autoComplete="username"
                disabled={isBusy}
                name="login"
                onChange={(event) => setLogin(event.target.value)}
                required
                type="text"
                value={login}
              />
            </label>
            <label>
              <span>Пароль</span>
              <input
                autoComplete="current-password"
                disabled={isBusy}
                name="password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type={isPasswordVisible ? "text" : "password"}
                value={password}
              />
            </label>
            <label className="auth-password-visibility">
              <input
                checked={isPasswordVisible}
                disabled={isBusy}
                name="show-password"
                onChange={(event) => {
                  const isChecked = event.currentTarget.checked;
                  setIsPasswordVisible(isChecked);
                }}
                type="checkbox"
              />
              <span>Посмотреть пароль</span>
            </label>
            <button className="auth-login-button" disabled={isBusy} type="submit">
              {sessionRequest.status === "loading" ? (
                <LoadingIndicator
                  label="Входим…"
                  variant="button"
                />
              ) : "Войти"}
            </button>
          </form>
        ) : (
          <div className="auth-options" aria-label="Выбор должности">
            {(devAccessOptions.status === "ready"
              ? devAccessOptions.options
              : []).map((option) => {
              const copy = authOptions.find(
                (item) => item.accountType === option.accountType,
              );
              const isSelecting =
                sessionRequest.status === "loading" &&
                sessionRequest.position === option.position;

              return (
                <button
                  className={`auth-option auth-option-${option.accountType}`}
                  type="button"
                  disabled={isBusy}
                  key={option.position}
                  onClick={() => onSelectAccount(option)}
                >
                  <span>{copy?.scope ?? "test access"}</span>
                  <strong>{option.positionDisplayName}</strong>
                  <small>
                    {isSelecting ? (
                      <LoadingIndicator
                        label="Входим…"
                        variant="button"
                      />
                    ) : copy?.description}
                  </small>
                </button>
              );
            })}
          </div>
        )}

        <div className={`auth-status auth-status-${accessProfile.status}`}>
          {isBusy ? (
            <LoadingIndicator label={statusMessage} variant="inline" />
          ) : (
            <>
              <span
                className={`status-dot status-dot-${accessProfile.status}`}
                aria-hidden="true"
              />
              <p>{statusMessage}</p>
            </>
          )}
          {accessProfile.status === "error" ? (
            <button className="retry-button" type="button" onClick={onRetry}>
              Повторить
            </button>
          ) : null}
        </div>
      </section>
    </main>
  );
}

function DispatcherLoginPrompt({
  openIncidentCount,
  openVisitorCount,
  onContinue,
  onOpenIncidentClosing,
  onOpenVisitorExit,
}: {
  openIncidentCount: number;
  openVisitorCount: number;
  onContinue: () => void;
  onOpenIncidentClosing: () => void;
  onOpenVisitorExit: () => void;
}) {
  return (
    <div
      className="admin-db-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onContinue();
        }
      }}
    >
      <section
        aria-labelledby="dispatcher-login-prompt-title"
        aria-modal="true"
        className="admin-db-editor admin-db-clear-dialog dispatcher-login-prompt-dialog"
        role="dialog"
      >
        <div className="admin-db-clear-copy">
          <span>Диспетчерская</span>
          <strong id="dispatcher-login-prompt-title">Требуют внимания</strong>
          {openIncidentCount > 0 ? (
            <p>Незакрытых инцидентов: {openIncidentCount}</p>
          ) : null}
          {openVisitorCount > 0 ? (
            <p>Посетителей без отметки выхода: {openVisitorCount}</p>
          ) : null}
          <p>Вы можете сразу перейти к ним или продолжить работу.</p>
        </div>
        <div className="admin-db-actions dispatcher-login-prompt-actions">
          {openIncidentCount > 0 ? (
            <button
              autoFocus
              className="primary-button"
              type="button"
              onClick={onOpenIncidentClosing}
            >
              Перейти к закрытию инцидентов
            </button>
          ) : null}
          {openVisitorCount > 0 ? (
            <button
              autoFocus={openIncidentCount === 0}
              className="primary-button"
              type="button"
              onClick={onOpenVisitorExit}
            >
              Перейти к отметке выхода
            </button>
          ) : null}
          <button
            className="secondary-button"
            type="button"
            onClick={onContinue}
          >
            Продолжить работу
          </button>
        </div>
      </section>
    </div>
  );
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: readonly AppToast[];
  onDismiss: (toastId: number) => void;
}) {
  const toastElementsRef = useRef(new Map<number, HTMLDivElement>());
  const previousPositionsRef = useRef(new Map<number, number>());
  const shiftAnimationsRef = useRef(new Map<number, Animation>());

  useLayoutEffect(() => {
    const nextPositions = new Map<number, number>();
    const activeToastIds = new Set(toasts.map((toast) => toast.id));
    const shouldReduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    toasts.forEach((toast) => {
      const element = toastElementsRef.current.get(toast.id);

      if (element !== undefined) {
        nextPositions.set(toast.id, element.getBoundingClientRect().top);
      }
    });

    shiftAnimationsRef.current.forEach((animation, toastId) => {
      if (!activeToastIds.has(toastId) || shouldReduceMotion) {
        animation.cancel();
        shiftAnimationsRef.current.delete(toastId);
      }
    });

    if (!shouldReduceMotion) {
      toasts.forEach((toast) => {
        const element = toastElementsRef.current.get(toast.id);
        const previousTop = previousPositionsRef.current.get(toast.id);
        const nextTop = nextPositions.get(toast.id);

        if (
          element === undefined ||
          previousTop === undefined ||
          nextTop === undefined ||
          previousTop === nextTop
        ) {
          return;
        }

        shiftAnimationsRef.current.get(toast.id)?.cancel();

        const animation = element.animate(
          [
            { translate: `0 ${previousTop - nextTop}px` },
            { translate: "0 0" },
          ],
          {
            duration: toastShiftDurationMs,
            easing: "ease-out",
          },
        );

        shiftAnimationsRef.current.set(toast.id, animation);
        animation.onfinish = () => {
          if (shiftAnimationsRef.current.get(toast.id) === animation) {
            shiftAnimationsRef.current.delete(toast.id);
          }
        };
      });
    }

    previousPositionsRef.current = nextPositions;
  }, [toasts]);

  useEffect(() => {
    const shiftAnimations = shiftAnimationsRef.current;

    return () => {
      shiftAnimations.forEach((animation) => animation.cancel());
      shiftAnimations.clear();
    };
  }, []);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-atomic="false"
      aria-live="polite"
      aria-relevant="additions text"
      className="toast-viewport"
      role="status"
    >
      {toasts.map((toast) => (
        <div
          className={`app-toast app-toast-${toast.tone} app-toast-${toast.state}`}
          key={toast.id}
          ref={(element) => {
            if (element === null) {
              toastElementsRef.current.delete(toast.id);
              return;
            }

            toastElementsRef.current.set(toast.id, element);
          }}
        >
          <strong>{toast.title}</strong>
          <span>{toast.message}</span>
          <button
            aria-label={`Закрыть уведомление «${toast.title}»`}
            className="app-toast-close"
            disabled={toast.state === "exiting"}
            type="button"
            onClick={() => onDismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

export function SideRail({
  profile,
  signedInDisplayName,
  isAdminPreviewMode,
  previewLevel,
  previewLevels,
  onChangePreviewLevel = () => undefined,
  isMobile,
  isOpen,
  onToggle,
  onRequestClose,
  onClearSession,
  isSessionLoading,
  sessionError,
  ownerTab,
  workspaceKind,
  onOwnerTabChange,
  adminTab,
  navigationOrder = defaultNavigationOrder,
  navigationLabels = {},
  navigationOrderLoadState = { status: "ready" },
  onNavigationOrderRetry = () => undefined,
  onAdminTabChange,
  lockedNavigationItems = [],
  pendingRefractoryCount,
  returnedRefractoryCount,
  returnedRefractoryShifts,
}: {
  profile: ServerUserProfile;
  signedInDisplayName: string;
  isAdminPreviewMode: boolean;
  previewLevel?: string;
  previewLevels?: {
    title: string;
    options: ReadonlyArray<{ id: string; label: string }>;
  };
  onChangePreviewLevel?: (level: string) => void;
  isMobile: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onRequestClose: () => void;
  onClearSession: () => void;
  isSessionLoading: boolean;
  sessionError?: string;
  ownerTab: BusinessTab;
  workspaceKind: WorkspaceKind;
  onOwnerTabChange: (tab: BusinessTab) => void;
  adminTab: AdminTab;
  navigationOrder?: readonly AccountNavigationItem[];
  navigationLabels?: NavigationLabels;
  navigationOrderLoadState?: NavigationOrderLoadState;
  onNavigationOrderRetry?: () => void;
  onAdminTabChange: (tab: AdminTab) => void;
  lockedNavigationItems?: readonly AccountNavigationItem[];
  pendingRefractoryCount: number;
  returnedRefractoryCount: number;
  returnedRefractoryShifts: readonly ReturnedRefractoryShift[];
}) {
  const railRef = useRef<HTMLElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerMenuButtonRef = useRef<HTMLButtonElement>(null);
  // Контур инициатив, открытый последним: слитый пункт меню ведёт в него.
  const lastInitiativeItemRef = useRef<AccountNavigationItem | undefined>(undefined);
  if (workspaceKind === "business") {
    const openedItem = navigationByBusinessTab[ownerTab];
    if ((initiativeNavigationItems as readonly string[]).includes(openedItem)) {
      lastInitiativeItemRef.current = openedItem;
    }
  }
  const navigationItems = navigationOrderLoadState.status === "ready"
    ? mergeInitiativeNavigationItems(
        buildNavigationItems(
          profile,
          ownerTab,
          adminTab,
          workspaceKind,
          navigationOrder,
          navigationLabels,
          lockedNavigationItems,
        ),
        lastInitiativeItemRef.current,
      )
    : [];

  useEffect(() => {
    if (!isMobile || !isOpen) {
      return;
    }

    const rail = railRef.current;
    const previouslyFocusedElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : undefined;
    const focusFrame = window.requestAnimationFrame(() => {
      drawerMenuButtonRef.current?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onRequestClose();
        return;
      }

      if (event.key !== "Tab" || rail === null) {
        return;
      }

      const focusableElements = Array.from(
        rail.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      const firstElement = focusableElements[0];
      const lastElement = focusableElements.at(-1);

      if (firstElement === undefined || lastElement === undefined) {
        return;
      }

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown);

      if (previouslyFocusedElement?.isConnected) {
        window.requestAnimationFrame(() => previouslyFocusedElement.focus());
      } else {
        window.requestAnimationFrame(() => mobileMenuButtonRef.current?.focus());
      }
    };
  }, [isMobile, isOpen]);

  return (
    <>
      <header className="mobile-navigation-bar">
        <div className="brand-mark" aria-hidden="true">
          <img alt="" src="/nmou-vector-icon.png" />
        </div>
        <button
          aria-controls="primary-navigation"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Закрыть меню" : "Открыть меню"}
          className="rail-menu-toggle"
          ref={mobileMenuButtonRef}
          type="button"
          onClick={onToggle}
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
      </header>

      <aside
        aria-hidden={isMobile && !isOpen ? true : undefined}
        aria-label="Основная навигация"
        aria-modal={isMobile && isOpen ? true : undefined}
        className={`side-rail side-rail-${isOpen ? "open" : "collapsed"}`}
        ref={railRef}
        role={isMobile && isOpen ? "dialog" : undefined}
      >
        <div className="rail-brand-row">
          <span className="brand-mark" aria-hidden="true">
            <img alt="" src="/nmou-vector-icon.png" />
          </span>
          {isAdminPreviewMode ? (
            <div className="admin-preview-mode-panel">
              <div
                className="admin-preview-mode-badge"
                role="status"
                title={`Просмотр: ${profile.displayName}, ${profile.activeAccess.positionDisplayName}. Действия сохраняются и отправляют уведомления. В журнале отмечается администратор, выполнивший действие.`}
              >
                АДМИН ПРЕВЬЮ МОД
              </div>
              {previewLevels === undefined ? null : (
                <label className="admin-preview-mode-level">
                  <span>{previewLevels.title}</span>
                  <select
                    value={previewLevel ?? ""}
                    onChange={(event) => {
                      onChangePreviewLevel(event.currentTarget.value);
                    }}
                  >
                    {previewLevels.options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          ) : null}
          {isMobile ? (
            <button
              aria-controls="primary-navigation"
              aria-expanded={isOpen}
              aria-label="Закрыть меню"
              className="rail-menu-toggle"
              ref={drawerMenuButtonRef}
              type="button"
              onClick={onToggle}
            >
              <span aria-hidden="true" />
              <span aria-hidden="true" />
              <span aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div className="rail-product-copy">
          <p className="eyebrow">платформа</p>
          <h1>{shellCopy.productName}</h1>
          <p className="rail-user-name">
            {formatUserShortName(signedInDisplayName)}
          </p>
        </div>
        <nav className="primary-nav" id="primary-navigation">
          {navigationOrderLoadState.status === "loading" ? (
            <div className="rail-navigation-status">
              <LoadingIndicator
                announce={false}
                label="Загружаем вкладки…"
                variant="inline"
              />
            </div>
          ) : navigationOrderLoadState.status === "error" ? (
            <div className="rail-navigation-status">
              <small>{navigationOrderLoadState.message}</small>
              <button
                className="rail-navigation-retry"
                type="button"
                onClick={onNavigationOrderRetry}
              >
                Повторить
              </button>
            </div>
          ) : null}
          {navigationItems.map((item) => {
            const ownerTarget = getBusinessTabForNavigationItem(item);
            const adminTarget = getAdminTabForNavigationItem(item);
            const isAdminSection = isAdminNavigationItem(item.id);
            const isLocked = item.state === "locked";
            const notificationCount =
              item.id === "business.dispatcher_form"
                ? pendingRefractoryCount
                : item.id === "business.refractory_shop"
                  ? returnedRefractoryCount
                  : 0;

            return (
              <button
                className={`nav-item nav-item-${item.state}${
                  isAdminSection ? " nav-item-admin" : ""
                }`}
                type="button"
                aria-current={item.state === "active" ? "page" : undefined}
                disabled={
                  isLocked ||
                  (ownerTarget === undefined && adminTarget === undefined)
                }
                key={item.id}
                onClick={() => {
                  if (ownerTarget !== undefined) {
                    onOwnerTabChange(ownerTarget);
                  }
                  if (adminTarget !== undefined) {
                    onAdminTabChange(adminTarget);
                  }
                  if (isMobile) {
                    onRequestClose();
                  }
                }}
              >
                <span>
                  {item.label}
                  {notificationCount > 0 ? (
                    <b className="nav-notification-count">
                      {notificationCount}
                    </b>
                  ) : null}
                </span>
                {isAdminSection ? <b className="nav-item-kind">Админ</b> : null}
                <small>
                  {isLocked
                    ? "Открывается только в предпросмотре аккаунта"
                    : item.description}
                </small>
                {item.id === "business.refractory_shop"
                  ? returnedRefractoryShifts.map((shift) => (
                      <small
                        className="nav-notification-detail"
                        key={`${shift.reportDate}:${shift.shiftNumber}`}
                      >
                        Исправить за {formatDateOnly(shift.reportDate)} · смена{" "}
                        {shift.shiftNumber}
                      </small>
                    ))
                  : null}
              </button>
            );
          })}
        </nav>
        <div className="rail-note">
          <span>доступ</span>
          <strong>{profile.activeAccess.positionDisplayName}</strong>
          <button
            className="rail-logout-button"
            type="button"
            disabled={isSessionLoading}
            onClick={() => {
              onClearSession();
              if (isMobile && isAdminPreviewMode) {
                onRequestClose();
              }
            }}
          >
            {isAdminPreviewMode
              ? "Выйти из превью мода"
              : isSessionLoading
                ? (
                    <LoadingIndicator
                      announce={false}
                      label="Выходим…"
                      variant="button"
                    />
                  )
                : "Выйти из аккаунта"}
          </button>
          {sessionError === undefined ? null : (
            <small className="rail-session-error">{sessionError}</small>
          )}
        </div>
      </aside>
    </>
  );
}

function RoleWorkspace({
  profile,
  dataEntryStatus,
  isDataEntrySubmitting,
  onDataEntrySubmit,
  ownerTab,
  onOwnerTabChange,
  adminTab,
  workspaceKind,
  dispatcherFeed,
  businessOverview,
  dispatcherForms,
  dispatcherSubmissionVersion,
  dispatcherFeedFilters,
  onDispatcherFeedFiltersChange,
  onDataEntryStatusReset,
  onShowToast,
  onProductionSnapshotSynchronized,
  onSelectAdminAccountView,
  navigationOrder,
  navigationLabels,
  navigationOrderLoadState,
  onNavigationOrderChange,
  onNavigationOrderRetry,
  pendingRefractoryReports,
  refractoryQueueError,
  refractoryDecisionVersion,
  onRefractoryReportResolved,
  requestedDispatcherFormId,
  onRequestedDispatcherFormHandled,
  requestedLaboratoryReviewDateFrom,
  requestedAssignmentsSection,
  onOverviewNavigateToDispatcherGroup,
  onOverviewNavigateToLaboratoryReview,
  onOverviewNavigateToAssignments,
}: {
  profile: ServerUserProfile;
  dataEntryStatus: string;
  isDataEntrySubmitting: boolean;
  onDataEntrySubmit: DataEntrySubmitHandler;
  ownerTab: BusinessTab;
  onOwnerTabChange: (tab: BusinessTab) => void;
  adminTab: AdminTab;
  workspaceKind: WorkspaceKind;
  dispatcherFeed: DispatcherFeedLoadState;
  businessOverview: BusinessOverviewLoadState;
  dispatcherForms: DispatcherFormsLoadState;
  dispatcherSubmissionVersion: number;
  dispatcherFeedFilters: DispatcherFeedFilterState;
  onDispatcherFeedFiltersChange: (
    patch: Partial<DispatcherFeedFilterState>,
  ) => void;
  onDataEntryStatusReset: () => void;
  onShowToast: ShowToast;
  onProductionSnapshotSynchronized: () => void;
  onSelectAdminAccountView: (account: AdminAccountSummary) => void;
  navigationOrder: AccountNavigationItem[];
  navigationLabels: NavigationLabels;
  navigationOrderLoadState: NavigationOrderLoadState;
  onNavigationOrderChange: (
    order: AccountNavigationItem[],
    labels: NavigationLabels,
  ) => void;
  onNavigationOrderRetry: () => void;
  pendingRefractoryReports: RefractoryReportRevision[];
  refractoryQueueError: string;
  refractoryDecisionVersion: number;
  onRefractoryReportResolved: (reportId: string) => void;
  requestedDispatcherFormId?: DispatcherFormId;
  onRequestedDispatcherFormHandled: () => void;
  requestedLaboratoryReviewDateFrom?: string;
  requestedAssignmentsSection?: OverviewAssignmentsSection;
  onOverviewNavigateToDispatcherGroup: (
    group: DispatcherFeedGroup,
    productionSection?: ProductionReportSection,
  ) => void;
  onOverviewNavigateToLaboratoryReview: () => void;
  onOverviewNavigateToAssignments: (section: OverviewAssignmentsSection) => void;
}) {
  const effectiveOwnerTab = resolveAllowedNavigationTab(
    ownerTab,
    navigationByBusinessTab,
    profile.activeAccess.navigationItems,
  );
  const effectiveAdminTab = resolveAllowedNavigationTab(
    adminTab,
    navigationByAdminTab,
    profile.activeAccess.navigationItems,
  );
  const effectiveWorkspaceKind = resolveAllowedWorkspaceKind(
    workspaceKind,
    profile.activeAccess.navigationItems,
  );

  if (effectiveWorkspaceKind === "admin" && effectiveAdminTab !== undefined) {
    return (
      <AdminWorkspace
        profile={profile}
        activeTab={effectiveAdminTab}
        onShowToast={onShowToast}
        onProductionSnapshotSynchronized={
          onProductionSnapshotSynchronized
        }
        onSelectAccountView={onSelectAdminAccountView}
        navigationOrder={navigationOrder}
        navigationLabels={navigationLabels}
        navigationOrderLoadState={navigationOrderLoadState}
        onNavigationOrderChange={onNavigationOrderChange}
        onNavigationOrderRetry={onNavigationOrderRetry}
      />
    );
  }

  if (effectiveOwnerTab === undefined) return null;
  if (effectiveOwnerTab === "work") return <WorkerWorkspace />;
  if (effectiveOwnerTab === "production_plan") {
    return (
      <ProductionPlanWorkspace
        onShowToast={onShowToast}
      />
    );
  }
  if (effectiveOwnerTab === "refractory_shop") {
    return (
      <RefractoryShopWorkspace
        profile={profile}
        onShowToast={onShowToast}
        decisionRefreshVersion={refractoryDecisionVersion}
      />
    );
  }
  if (effectiveOwnerTab === "laboratory_results") {
    return (
      <LaboratoryResultsWorkspace
        profile={profile}
        onShowToast={onShowToast}
        refractoryDecisionRefreshVersion={refractoryDecisionVersion}
      />
    );
  }
  if (effectiveOwnerTab === "laboratory_review") {
    return (
      <LaboratoryReviewWorkspace
        onShowToast={onShowToast}
        initialDateFrom={requestedLaboratoryReviewDateFrom}
      />
    );
  }
  // Viewing and creating every registry live in «Поручения»; registry tabs only carry the rights.
  if (effectiveOwnerTab === "assignments") return <AssignmentsSection profile={profile} onShowToast={onShowToast} requestedSection={requestedAssignmentsSection} />;
  if (effectiveOwnerTab === "collegium_initiatives" || effectiveOwnerTab === "manager_initiatives") {
    const initiativeContourId = readInitiativeContourIdByTab(effectiveOwnerTab);
    if (initiativeContourId === undefined) return null;
    // Переключатель контуров виден только тому, кому доступны оба; он меняет вкладку раздела.
    const availableContourIds = initiativeContourIds.filter((contourId) =>
      profile.activeAccess.navigationItems.includes(initiativeContours[contourId].navigationItem));
    return (
      <CollegiumInitiativesWorkspace
        contourId={initiativeContourId}
        contourIds={availableContourIds}
        profile={profile}
        onContourChange={(contourId) => onOwnerTabChange(businessTabByInitiativeContour[contourId])}
        onShowToast={onShowToast}
      />
    );
  }
  if (effectiveOwnerTab === "personnel") return <PersonnelWorkspace onShowToast={onShowToast} />;
  if (effectiveOwnerTab === "production") {
    return <ProductionWorkspace onShowToast={onShowToast} />;
  }
  if (effectiveOwnerTab === "warehouse_1c") {
    return <Warehouse1cWorkspace />;
  }
  if (effectiveOwnerTab === "railway_wagons") {
    return (
      <RailwayWagonsWorkspace
        onShowToast={onShowToast}
      />
    );
  }
  if (effectiveOwnerTab === "product_warehouse") {
    return <ProductWarehouseWorkspace onShowToast={onShowToast} />;
  }
  if (effectiveOwnerTab === "nomenclature") {
    return <ProductNomenclatureWorkspace onShowToast={onShowToast} />;
  }
  if (effectiveOwnerTab === "settings") {
    return (
      <NotificationSettingsWorkspace
        onShowToast={onShowToast}
      />
    );
  }
  if (effectiveOwnerTab === "user_actions") {
    return (
      <UserActionsWorkspace
        profile={profile}
        organizationOnly={false}
      />
    );
  }
  if (effectiveOwnerTab === "dispatcher_form") {
    return (
      <DataEntryWorkspace
        ariaLabel="Диспетчерская отправка"
        status={dataEntryStatus}
        isSubmitting={isDataEntrySubmitting}
        onSubmit={onDataEntrySubmit}
        dispatcherForms={dispatcherForms}
        dispatcherFeed={dispatcherFeed}
        dispatcherFeedFilters={dispatcherFeedFilters}
        onDispatcherFeedFiltersChange={onDispatcherFeedFiltersChange}
        currentUserDisplayName={profile.displayName}
        refreshVersion={dispatcherSubmissionVersion}
        onResetStatus={onDataEntryStatusReset}
        onShowToast={onShowToast}
        pendingRefractoryReports={
          pendingRefractoryReports
        }
        refractoryQueueError={
          refractoryQueueError
        }
        onRefractoryReportResolved={onRefractoryReportResolved}
        requestedFormId={requestedDispatcherFormId}
        onRequestedFormHandled={onRequestedDispatcherFormHandled}
      />
    );
  }
  return (
    <OwnerWorkspace
      activeTab={effectiveOwnerTab}
      dispatcherFeed={dispatcherFeed}
      businessOverview={businessOverview}
      dispatcherForms={dispatcherForms}
      dispatcherFeedFilters={dispatcherFeedFilters}
      onDispatcherFeedFiltersChange={onDispatcherFeedFiltersChange}
      onNavigateToDispatcherGroup={onOverviewNavigateToDispatcherGroup}
      onNavigateToLaboratoryReview={onOverviewNavigateToLaboratoryReview}
      // The tiles open the register inside «Поручения», so they need that section.
      onNavigateToAssignments={hasAssignmentsSection(profile.activeAccess.navigationItems)
        ? onOverviewNavigateToAssignments
        : undefined}
      canViewVisitors={hasCapability(
        profile,
        "business.view_overview_visitors",
      )}
    />
  );
}

function OwnerWorkspace({
  activeTab,
  dispatcherFeed,
  businessOverview,
  dispatcherForms,
  dispatcherFeedFilters,
  onDispatcherFeedFiltersChange,
  onNavigateToDispatcherGroup,
  onNavigateToLaboratoryReview,
  onNavigateToAssignments,
  canViewVisitors,
}: {
  activeTab: Extract<BusinessTab, "overview" | "dispatcher">;
  dispatcherFeed: DispatcherFeedLoadState;
  businessOverview: BusinessOverviewLoadState;
  dispatcherForms: DispatcherFormsLoadState;
  dispatcherFeedFilters: DispatcherFeedFilterState;
  onDispatcherFeedFiltersChange: (
    patch: Partial<DispatcherFeedFilterState>,
  ) => void;
  onNavigateToDispatcherGroup: (
    group: DispatcherFeedGroup,
    productionSection?: ProductionReportSection,
  ) => void;
  onNavigateToLaboratoryReview: () => void;
  onNavigateToAssignments?: (section: OverviewAssignmentsSection) => void;
  canViewVisitors: boolean;
}) {
  if (activeTab === "overview") {
    const dispatcherOverview = buildOwnerDispatcherOverview(
      dispatcherFeed.status === "ready" ? dispatcherFeed.submissions : [],
      dispatcherFeed.status === "ready"
        ? dispatcherFeed.productionMonthOverview ?? undefined
        : undefined,
      dispatcherFeed.status === "ready"
        ? dispatcherFeed.productionReportTables.jars
        : [],
      dispatcherFeed.status === "ready" ? dispatcherFeed.bankContents : [],
    );

    return (
      <OwnerOverviewPanel
        businessOverview={businessOverview}
        dispatcherFeed={dispatcherFeed}
        dispatcherOverview={dispatcherOverview}
        onNavigateToDispatcherGroup={onNavigateToDispatcherGroup}
        onNavigateToLaboratoryReview={onNavigateToLaboratoryReview}
        onNavigateToAssignments={onNavigateToAssignments}
        canViewVisitors={canViewVisitors}
      />
    );
  }

  return (
    <DispatcherFeedPanel
      dispatcherFeed={dispatcherFeed}
      dispatcherForms={dispatcherForms}
      filters={dispatcherFeedFilters}
      onFiltersChange={onDispatcherFeedFiltersChange}
      canViewVisitors={canViewVisitors}
    />
  );
}

export function OwnerOverviewPanel({
  businessOverview,
  dispatcherFeed,
  dispatcherOverview,
  onNavigateToDispatcherGroup,
  onNavigateToLaboratoryReview,
  onNavigateToAssignments,
  canViewVisitors,
}: {
  businessOverview: BusinessOverviewLoadState;
  dispatcherFeed: DispatcherFeedLoadState;
  dispatcherOverview: OwnerDispatcherOverview;
  onNavigateToDispatcherGroup?: (
    group: DispatcherFeedGroup,
    productionSection?: ProductionReportSection,
  ) => void;
  onNavigateToLaboratoryReview?: () => void;
  onNavigateToAssignments?: (section: OverviewAssignmentsSection) => void;
  canViewVisitors?: boolean;
}) {
  const isLocalTestMode =
    dispatcherFeed.status === "ready" && dispatcherFeed.source === "local_test";

  return (
    <section className="owner-overview" aria-label="Обзор">
      <div className="owner-overview-header">
        <div>
          <h2>Коротко с начала месяца</h2>
          {businessOverview.status === "ready" ? (
            <p>
              С {formatDateOnly(businessOverview.overview.period.monthStart)} по{" "}
              {formatDateOnly(businessOverview.overview.period.today)}
            </p>
          ) : null}
        </div>
        {businessOverview.status === "ready" ? (
          <span>
            Обновлено: {formatDateTime(businessOverview.overview.receivedAt)}
          </span>
        ) : null}
      </div>
      {businessOverview.status === "loading" ? (
        <LoadingIndicator
          className="owner-overview-loading"
          label={businessOverview.message}
          variant="panel"
        />
      ) : null}
      {businessOverview.status === "error" ? (
        <p className="owner-overview-status owner-overview-status-error">
          {readShortUserMessage(
            businessOverview.message,
            "Не удалось загрузить инциденты и лабораторию.",
          )}
        </p>
      ) : null}
      {dispatcherFeed.status === "loading" ? (
        <LoadingIndicator
          className="owner-overview-loading"
          label={dispatcherFeed.message}
          variant="panel"
        />
      ) : null}
      {dispatcherFeed.status === "error" ? (
        <p className="owner-overview-status owner-overview-status-error">
          {readShortUserMessage(
            dispatcherFeed.message,
            "Не удалось загрузить остальные разделы обзора.",
          )}
        </p>
      ) : null}
      {isLocalTestMode ? (
        <p className="owner-overview-status owner-overview-status-local">
          Тестовый режим: диспетчерские данные только на этом устройстве.
        </p>
      ) : null}
      {(
        businessOverview.status === "ready" ||
        dispatcherFeed.status === "ready"
      ) ? (
        <div className="owner-overview-stack">
          {dispatcherFeed.status === "ready" ? (
            <>
              <OwnerProductionOverviewBlock
                overview={dispatcherOverview}
                onNavigate={onNavigateToDispatcherGroup === undefined
                  ? undefined
                  : () => onNavigateToDispatcherGroup("production")}
              />
              <OwnerEquipmentOverviewBlock
                overview={dispatcherOverview}
                onNavigate={onNavigateToDispatcherGroup === undefined
                  ? undefined
                  : () => onNavigateToDispatcherGroup("equipment")}
              />
            </>
          ) : null}
          {businessOverview.status === "ready" ? (
            <>
              <OwnerOverviewMetrics
                title="Лаборатория"
                onNavigate={onNavigateToLaboratoryReview}
                metrics={[
                  {
                    label: "Отобранных проб за месяц",
                    value:
                      businessOverview.overview.laboratory.sampled.monthTotal,
                  },
                  {
                    label: "Отобранных проб сегодня",
                    value:
                      businessOverview.overview.laboratory.sampled.todayTotal,
                  },
                  {
                    label: "Химанализов за месяц",
                    value: businessOverview.overview.laboratory
                      .chemicalAnalyses.monthTotal,
                  },
                  {
                    label: "Химанализов сегодня",
                    value: businessOverview.overview.laboratory
                      .chemicalAnalyses.todayTotal,
                  },
                  {
                    label: "Показаний печи 2 за месяц",
                    value: businessOverview.overview.laboratory
                      .rotaryKiln2Readings.monthTotal,
                  },
                  {
                    label: "Показаний печи 2 сегодня",
                    value: businessOverview.overview.laboratory
                      .rotaryKiln2Readings.todayTotal,
                  },
                ]}
              />
              <OwnerOverviewMetrics
                title="Инциденты"
                onNavigate={onNavigateToDispatcherGroup === undefined
                  ? undefined
                  : () => onNavigateToDispatcherGroup("incidents")}
                metrics={[
                  {
                    label: "Всего за месяц",
                    value: businessOverview.overview.incidents.monthTotal,
                  },
                  {
                    label: "Закрыто из них",
                    value: businessOverview.overview.incidents.monthClosed,
                  },
                  {
                    label: "Сегодня",
                    value: businessOverview.overview.incidents.todayTotal,
                  },
                  {
                    label: "Не закрыто сейчас",
                    value: businessOverview.overview.incidents.openNow,
                    tone: businessOverview.overview.incidents.openNow > 0
                      ? "attention"
                      : undefined,
                  },
                ]}
              />
              {businessOverview.overview.directorAssignments === undefined
                ? null
                : (
                    <OwnerAssignmentsOverviewBlock
                      title="Поручения ГД"
                      summary={businessOverview.overview.directorAssignments}
                      onNavigate={onNavigateToAssignments === undefined
                        ? undefined
                        : () => onNavigateToAssignments("director")}
                    />
                  )}
              {businessOverview.overview.boardAssignments === undefined
                ? null
                : (
                    <OwnerAssignmentsOverviewBlock
                      title="Поручения СД → ГД"
                      summary={businessOverview.overview.boardAssignments}
                      onNavigate={onNavigateToAssignments === undefined
                        ? undefined
                        : () => onNavigateToAssignments("board")}
                    />
                  )}
            </>
          ) : null}
          {dispatcherFeed.status === "ready" ? (
            <OwnerBanksOverviewBlock
              overview={dispatcherOverview}
              onNavigate={onNavigateToDispatcherGroup === undefined
                ? undefined
                : () => onNavigateToDispatcherGroup("production", "jars")}
            />
          ) : null}
          {dispatcherFeed.status === "ready" && canViewVisitors !== false ? (
            <OwnerVisitorsOverviewBlock
              overview={dispatcherOverview}
              onNavigate={onNavigateToDispatcherGroup === undefined
                ? undefined
                : () => onNavigateToDispatcherGroup("visitors")}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** Общая оболочка плитки Обзора: заголовок, кликабельность и подпись снизу. */
function OwnerOverviewCard({
  title,
  headingMeta,
  note,
  onNavigate,
  children,
}: {
  title: string;
  headingMeta?: {
    label: string;
    value: string;
  };
  note?: string;
  onNavigate?: () => void;
  children: ReactNode;
}) {
  return (
    <section
      className={`owner-overview-block${
        onNavigate === undefined ? "" : " owner-overview-block-clickable"
      }`}
      aria-label={title}
      {...(onNavigate === undefined
        ? {}
        : {
            role: "button",
            tabIndex: 0,
            onClick: onNavigate,
            onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              onNavigate();
            },
          })}
    >
      <div className="owner-overview-block-header">
        <h3>{title}</h3>
        {headingMeta === undefined ? null : (
          <p className="owner-overview-heading-meta">
            <span>{headingMeta.label}</span>
            <strong>{headingMeta.value}</strong>
          </p>
        )}
      </div>
      {children}
      {note === undefined ? null : (
        <p className="owner-overview-note">{note}</p>
      )}
    </section>
  );
}

function OwnerOverviewMetrics({
  title,
  headingMeta,
  metrics,
  note,
  onNavigate,
}: {
  title: string;
  headingMeta?: {
    label: string;
    value: string;
  };
  metrics: Array<{
    label: string;
    value: number | string;
    tone?: "attention";
  }>;
  note?: string;
  onNavigate?: () => void;
}) {
  return (
    <OwnerOverviewCard
      title={title}
      headingMeta={headingMeta}
      note={note}
      onNavigate={onNavigate}
    >
      <dl className="owner-overview-metrics">
        {metrics.map((metric) => (
          <div
            className={
              metric.tone === undefined
                ? undefined
                : `owner-overview-metric-${metric.tone}`
            }
            key={metric.label}
          >
            <dt>{metric.label}</dt>
            <dd
              className={
                typeof metric.value === "string"
                  ? "owner-overview-metric-value-text"
                  : undefined
              }
            >
              {typeof metric.value === "number"
                ? formatNumber(metric.value)
                : metric.value}
            </dd>
          </div>
        ))}
      </dl>
    </OwnerOverviewCard>
  );
}

type OverviewAssignmentsSection = Extract<AssignmentsSectionId, "director" | "board">;

function OwnerAssignmentsOverviewBlock({
  title,
  summary,
  onNavigate,
}: {
  title: string;
  summary: AssignmentOverviewSummary;
  onNavigate?: () => void;
}) {
  return (
    <OwnerOverviewMetrics
      title={title}
      onNavigate={onNavigate}
      metrics={[
        { label: "Всего поручений", value: summary.total },
        { label: "Выполнено", value: summary.completed },
        {
          label: "Просрочено",
          value: summary.overdue,
          tone: summary.overdue > 0 ? "attention" : undefined,
        },
        { label: "Всего с начала месяца", value: summary.month.total },
        { label: "Выполнено с начала месяца", value: summary.month.completed },
        {
          label: "Просрочено с начала месяца",
          value: summary.month.overdue,
          tone: summary.month.overdue > 0 ? "attention" : undefined,
        },
      ]}
    />
  );
}

function OwnerEquipmentOverviewBlock({
  overview,
  onNavigate,
}: {
  overview: OwnerDispatcherOverview;
  onNavigate?: () => void;
}) {
  const equipment = overview.equipment;

  return (
    <OwnerOverviewMetrics
      title="Оборудование"
      headingMeta={{
        label: "Последний отчёт",
        value:
          equipment === undefined
            ? "—"
            : formatDateOnly(equipment.reportDate ?? equipment.updatedAt),
      }}
      metrics={[
        ...(equipment?.workingCounts.map((item) => ({
          label: `Работало ${item.label.toLocaleLowerCase("ru-RU")}`,
          value: item.count,
        })) ?? []),
      ]}
      note={
        equipment === undefined
          ? "Отчётов пока нет."
          : `Обновлено: ${formatDateTime(equipment.updatedAt)}`
      }
      onNavigate={onNavigate}
    />
  );
}

function OwnerProductionOverviewBlock({
  overview,
  onNavigate,
}: {
  overview: OwnerDispatcherOverview;
  onNavigate?: () => void;
}) {
  return (
    <OwnerOverviewMetrics
      title="Выработка"
      onNavigate={onNavigate}
      metrics={[
        {
          label: "Отформовано с начала месяца, т",
          value: overview.production?.forming.monthFact ?? "—",
        },
        {
          label: "Отформовано сегодня, т",
          value: overview.production?.forming.todayFact ?? "—",
        },
        {
          label: "Отсортировано с начала месяца, т",
          value: overview.production?.sorting.monthFact ?? "—",
        },
        {
          label: "Отсортировано сегодня, т",
          value: overview.production?.sorting.todayFact ?? "—",
        },
        {
          label: "Неформованной продукции с начала месяца, т",
          value: overview.production?.unformed.monthFact ?? "—",
        },
        {
          label: "Неформованной продукции сегодня, т",
          value: overview.production?.unformed.todayFact ?? "—",
        },
        {
          label: "Шамота с начала месяца, т",
          value: overview.production?.chamotte.monthFact ?? "—",
        },
        {
          label: "Шамота сегодня, т",
          value: overview.production?.chamotte.todayFact ?? "—",
        },
        {
          label: "Гранулировано с начала месяца, т",
          value: overview.production?.granulation.monthFact ?? "—",
        },
        {
          label: "Гранулировано сегодня, т",
          value: overview.production?.granulation.todayFact ?? "—",
        },
      ]}
      note={
        overview.production === undefined
          ? "Отчётов за текущий месяц пока нет."
          : undefined
      }
    />
  );
}

/**
 * Задача 99: плитка «Банки» показывает содержимое и текущий остаток трёх банок
 * в ряд и открывает `Диспетчерская → Выработка → Замеры банок`. Доступ у всех,
 * у кого есть `Диспетчерская`: отдельным тумблером посетителей она не
 * ограничена.
 */
function OwnerBanksOverviewBlock({
  overview,
  onNavigate,
}: {
  overview: OwnerDispatcherOverview;
  onNavigate?: () => void;
}) {
  const latestReportDate = overview.banks
    .flatMap((bank) => (bank.reportDate === undefined ? [] : [bank.reportDate]))
    .sort((left, right) => right.localeCompare(left))[0];

  return (
    <OwnerOverviewCard
      title="Банки"
      onNavigate={onNavigate}
      headingMeta={{
        label: "Последний отчёт",
        value: latestReportDate === undefined
          ? "—"
          : formatDateOnly(latestReportDate),
      }}
      note={latestReportDate === undefined
        ? "Замеров банок пока нет."
        : undefined}
    >
      <ul className="owner-overview-banks">
        {overview.banks.map((bank) => (
          <li className="owner-overview-bank" key={bank.bankNumber}>
            <span className="owner-overview-bank-title">
              Банка {bank.bankNumber}
            </span>
            <strong className="owner-overview-bank-material">
              {bank.materialLabel ?? "Не назначено"}
            </strong>
            <dl className="owner-overview-bank-values">
              <div>
                <dt>Остаток по замерам, т</dt>
                <dd>
                  {bank.measuredTons === undefined
                    ? "—"
                    : formatNumber(bank.measuredTons)}
                </dd>
              </div>
              <div>
                <dt>Остаток по отгрузкам, т</dt>
                <dd>
                  {bank.shipmentTons === undefined
                    ? "—"
                    : formatNumber(bank.shipmentTons)}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </OwnerOverviewCard>
  );
}

function OwnerVisitorsOverviewBlock({
  overview,
  onNavigate,
}: {
  overview: OwnerDispatcherOverview;
  onNavigate?: () => void;
}) {
  const visitors = overview.visitors;
  const visitorHosts =
    visitors.hosts.length === 0
      ? "не указано"
      : visitors.hosts.join(", ");

  return (
    <OwnerOverviewMetrics
      title="Посетители"
      onNavigate={onNavigate}
      headingMeta={{
        label: "Последний день посещений",
        value:
          visitors.latestDate === undefined
            ? "—"
            : formatDateOnly(visitors.latestDate),
      }}
      metrics={[
        {
          label: "Посетителей в этот день",
          value: visitors.count,
        },
        {
          label: "Не вышли сейчас",
          value: visitors.openCount,
          tone: visitors.openCount > 0 ? "attention" : undefined,
        },
      ]}
      note={
        visitors.latestDate === undefined
          ? "Посещений пока нет."
          : `К кому приходили: ${visitorHosts}`
      }
    />
  );
}

function WorkerWorkspace() {
  return <section className="owner-empty-view" aria-label="Рабочие данные" />;
}

type ProductionPlanLoadState =
  | { status: "loading"; message: string }
  | { status: "ready"; plan?: ProductionPlanRevision }
  | { status: "error"; message: string };

const productionCategoryLabels: Record<ProductionCategory, string> = {
  forming: "Формовка",
  sorting: "Сортировка",
  unformed: "Неформованная продукция, контейнеры",
  chamotte: "Цех обжига шамота",
};

const productionPlanMonthLabels = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
] as const;
const productionPlanYearOptions = Array.from(
  { length: 101 },
  (_, index) => 2000 + index,
);
const productionPlanDecimalInputPattern = "[0-9]+([.][0-9]{0,2})?";
const productionPlanDecimalInputTitle =
  "Введите положительное число максимум с двумя знаками после запятой.";

function createEmptyProductionPlanInputs(): Record<ProductionCategory, string> {
  return {
    forming: "",
    sorting: "",
    unformed: "",
    chamotte: "",
  };
}

function createEmptyProductionPlanDateSelections(): Record<
  ProductionCategory,
  string[]
> {
  return {
    forming: [],
    sorting: [],
    unformed: [],
    chamotte: [],
  };
}

export function ProductionPlanWorkspace({
  onShowToast,
}: {
  onShowToast: ShowToast;
}) {
  const [month, setMonth] = useState(readCurrentMonthInputValue);
  const [monthlyPlanInputs, setMonthlyPlanInputs] = useState(
    createEmptyProductionPlanInputs,
  );
  const [loadState, setLoadState] = useState<ProductionPlanLoadState>({
    status: "loading",
    message: "Загружаем план.",
  });
  const [datePresets, setDatePresets] =
    useState<ProductionPlanPreviewResponse>();
  const [selectedWorkingDates, setSelectedWorkingDates] = useState(
    createEmptyProductionPlanDateSelections,
  );
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [status, setStatus] = useState("");
  const [isLoadingPresets, setIsLoadingPresets] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDatePresets(undefined);
    setSelectedWorkingDates(createEmptyProductionPlanDateSelections());
    setActiveCategoryIndex(0);
    setStatus("");
    setMonthlyPlanInputs(createEmptyProductionPlanInputs());

    const controller = new AbortController();

    setLoadState({ status: "loading", message: "Загружаем план." });
    setIsLoadingPresets(true);
    Promise.all([
      requestProductionPlan(month, { signal: controller.signal }),
      requestProductionPlanPreview({ month }, { signal: controller.signal }),
    ]).then(([planResult, presetsResult]) => {
      if (controller.signal.aborted) {
        return;
      }

      setIsLoadingPresets(false);

      if (presetsResult.status === "error") {
        setStatus(
          readShortUserMessage(
            presetsResult.message,
            "Не удалось загрузить календарь.",
          ),
        );
      } else {
        setDatePresets({
          month: presetsResult.month,
          allDates: presetsResult.allDates,
          weekdayDates: presetsResult.weekdayDates,
        });
      setSelectedWorkingDates(
        Object.fromEntries(
          productionCategories.map((category) => [
            category,
              planResult.status === "ready" &&
                planResult.plan?.schedules[category] !== undefined
                ? planResult.plan.schedules[category]!.dailyPlans.map(
                    (item) => item.date,
                  )
                : presetsResult.weekdayDates,
            ]),
          ) as Record<ProductionCategory, string[]>,
        );
      }

      if (planResult.status === "ready") {
        setLoadState({ status: "ready", plan: planResult.plan });
        setMonthlyPlanInputs(
          planResult.plan === undefined
            ? createEmptyProductionPlanInputs()
            : Object.fromEntries(
                productionCategories.map((category) => [
                  category,
                  planResult.plan!.schedules[category] === undefined
                    ? ""
                    : String(planResult.plan!.schedules[category]!.monthlyPlan),
                ]),
              ) as Record<ProductionCategory, string>,
        );
        return;
      }

      setLoadState({
        status: "error",
        message: readShortUserMessage(
          planResult.message,
          "Не удалось загрузить план.",
        ),
      });
    });

    return () => controller.abort();
  }, [month]);

  function handleMonthPartChange(
    part: "month" | "year",
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    const nextValue = Number(event.currentTarget.value);
    const current = readProductionPlanMonthParts(month);
    const nextMonth = part === "month"
      ? formatProductionPlanMonthValue(current.year, nextValue)
      : formatProductionPlanMonthValue(nextValue, current.month);

    setMonth(nextMonth);
  }

  function handleMonthShift(offset: -1 | 1) {
    setMonth((current) => shiftProductionPlanMonth(current, offset));
  }

  function handleMonthlyPlanChange(
    category: ProductionCategory,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const nextValue = normalizeProductionPlanInput(event.currentTarget.value);

    setMonthlyPlanInputs((current) => ({
      ...current,
      [category]: nextValue,
    }));
    setStatus("");
  }

  async function handleSaveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const category = productionCategories[activeCategoryIndex];
    const monthlyPlan = readPositiveDecimalInput(monthlyPlanInputs[category]);

    if (monthlyPlan === undefined) {
      setStatus(
        `Введите месячный план больше нуля, максимум с двумя знаками после запятой для категории «${productionCategoryLabels[category]}».`,
      );
      return;
    }

    if (selectedWorkingDates[category].length === 0) {
      setStatus(
        `Выберите хотя бы один день для категории «${productionCategoryLabels[category]}».`,
      );
      return;
    }

    setIsSaving(true);
    setStatus("Сохраняем план.");
    const result = await saveProductionPlan({
      month,
      category,
      schedule: {
        monthlyPlan,
        workingDates: selectedWorkingDates[category],
      },
    });
    setIsSaving(false);

    if (result.status === "error") {
      setStatus(readShortUserMessage(result.message, "Не удалось сохранить план."));
      return;
    }

    setLoadState({ status: "ready", plan: result.plan });
    setStatus("");
    onShowToast(
      "План сохранён",
      `${productionCategoryLabels[category]} · ${formatProductionPlanMonth(month)}`,
      "success",
    );
  }

  function handleWorkingDateChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const date = event.currentTarget.value;
    const isChecked = event.currentTarget.checked;
    const category = productionCategories[activeCategoryIndex];

    setSelectedWorkingDates((current) => ({
      ...current,
      [category]: isChecked
        ? Array.from(new Set([...current[category], date])).sort()
        : current[category].filter((item) => item !== date),
    }));
    setStatus("");
  }

  function handleApplyPreset(preset: "all" | "weekdays") {
    if (datePresets === undefined) {
      return;
    }

    const category = productionCategories[activeCategoryIndex];
    const dates = preset === "all"
      ? datePresets.allDates
      : datePresets.weekdayDates;

    setSelectedWorkingDates((current) => ({
      ...current,
      [category]: dates,
    }));
    setStatus("");
  }

  const activeCategory = productionCategories[activeCategoryIndex];
  const monthParts = readProductionPlanMonthParts(month);
  const monthDates = datePresets?.month === month
    ? buildProductionPlanMonthDates(month)
    : [];
  const activeWorkingDates = selectedWorkingDates[activeCategory];
  const selectedWorkingDateSet = new Set(activeWorkingDates);
  const isAllDatesPreset = datePresets !== undefined &&
    areSameProductionPlanDates(activeWorkingDates, datePresets.allDates);
  const isWeekdaysPreset = datePresets !== undefined &&
    areSameProductionPlanDates(activeWorkingDates, datePresets.weekdayDates);

  return (
    <section className="production-plan-workspace" aria-label="План выработки">
      <header className="production-plan-header">
        <div>
          <span>Работа экономиста</span>
          <h2>План выработки</h2>
        </div>
        <p>
          Выберите месяц и любую категорию. У каждой категории свой план и
          собственное расписание.
        </p>
      </header>

      <ol className="production-plan-steps" aria-label="Категории плана">
        {productionCategories.map((category, index) => {
          const isSaved = loadState.status === "ready" &&
            loadState.plan?.schedules[category] !== undefined;

          return (
            <li
              className={`${index === activeCategoryIndex ? "is-active" : ""} ${
                isSaved ? "is-complete" : ""
              }`}
              key={category}
            >
              <button
                aria-pressed={index === activeCategoryIndex}
                disabled={isSaving}
                type="button"
                onClick={() => {
                  setActiveCategoryIndex(index);
                  setStatus("");
                }}
              >
                <span>{index + 1}</span>
                <strong>{productionCategoryLabels[category]}</strong>
              </button>
            </li>
          );
        })}
      </ol>

      <form className="production-plan-form" onSubmit={handleSaveCategory}>
        <div className="production-plan-month-field">
          <span>Месяц</span>
          <div className="production-plan-month-picker">
            <button
              aria-label="Предыдущий месяц"
              disabled={
                isSaving ||
                (monthParts.year === 2000 && monthParts.month === 1)
              }
              type="button"
              onClick={() => handleMonthShift(-1)}
            >
              ←
            </button>
            <select
              aria-label="Месяц плана"
              disabled={isSaving}
              value={monthParts.month}
              onChange={(event) => handleMonthPartChange("month", event)}
            >
              {productionPlanMonthLabels.map((label, index) => (
                <option key={label} value={index + 1}>{label}</option>
              ))}
            </select>
            <select
              aria-label="Год плана"
              disabled={isSaving}
              value={monthParts.year}
              onChange={(event) => handleMonthPartChange("year", event)}
            >
              {productionPlanYearOptions.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            <button
              aria-label="Следующий месяц"
              disabled={
                isSaving ||
                (monthParts.year === 2100 && monthParts.month === 12)
              }
              type="button"
              onClick={() => handleMonthShift(1)}
            >
              →
            </button>
          </div>
        </div>
        <label>
          <span>Месячный план · {productionCategoryLabels[activeCategory]}</span>
          <input
            disabled={isLoadingPresets || isSaving}
            inputMode="decimal"
            pattern={productionPlanDecimalInputPattern}
            required
            title={productionPlanDecimalInputTitle}
            type="text"
            value={monthlyPlanInputs[activeCategory]}
            onChange={(event) => handleMonthlyPlanChange(activeCategory, event)}
          />
        </label>

        {datePresets !== undefined ? (
          <section
            className="production-plan-confirmation"
            aria-label={`Расписание — ${productionCategoryLabels[activeCategory]}`}
          >
            <div className="production-plan-confirmation-head">
              <div>
                <span>Расписание категории</span>
                <strong>{activeWorkingDates.length} дней</strong>
              </div>
              <p>
                Выберите готовое расписание, затем при необходимости добавьте
                или снимите отдельные дни.
              </p>
            </div>
            <div
              className="production-plan-presets"
              aria-label="Пресеты расписания"
            >
              <button
                aria-pressed={isAllDatesPreset}
                className={isAllDatesPreset ? "is-active" : undefined}
                disabled={isSaving}
                type="button"
                onClick={() => handleApplyPreset("all")}
              >
                Все дни
              </button>
              <button
                aria-pressed={isWeekdaysPreset}
                className={isWeekdaysPreset ? "is-active" : undefined}
                disabled={isSaving}
                type="button"
                onClick={() => handleApplyPreset("weekdays")}
              >
                Только рабочие
              </button>
            </div>
            <div
              className="production-plan-calendar"
              role="group"
              aria-label="Дни месяца"
            >
              {monthDates.map((item) => {
                const isChecked = selectedWorkingDateSet.has(item.date);

                return (
                  <label
                    className={`production-plan-day ${
                      isChecked ? "is-working" : ""
                    } ${item.isWeekend ? "is-weekend" : ""}`}
                    key={item.date}
                    style={
                      item.dayNumber === 1
                        ? { gridColumnStart: item.calendarColumn }
                        : undefined
                    }
                  >
                    <input
                      checked={isChecked}
                      disabled={isSaving}
                      type="checkbox"
                      value={item.date}
                      onChange={handleWorkingDateChange}
                    />
                    <span>{item.weekdayLabel}</span>
                    <strong>{item.dayNumber}</strong>
                  </label>
                );
              })}
            </div>
          </section>
        ) : (
          isLoadingPresets ? (
            <LoadingIndicator
              className="production-plan-load-state"
              label="Загружаем календарь."
              variant="panel"
            />
          ) : (
            <p className="production-plan-load-state">Календарь недоступен.</p>
          )
        )}

        <div className="production-plan-actions">
          <button
            className="production-plan-primary-button"
            disabled={
              isLoadingPresets ||
              isSaving ||
              activeWorkingDates.length === 0
            }
            type="submit"
          >
            {isSaving ? (
              <LoadingIndicator
                label="Сохраняем…"
                variant="button"
              />
            ) : `Сохранить · ${productionCategoryLabels[activeCategory]}`}
          </button>
        </div>
      </form>

      {status ? <p className="form-status" role="status">{status}</p> : null}

      <ProductionPlanSavedPanel state={loadState} />
    </section>
  );
}

function ProductionPlanSavedPanel({ state }: { state: ProductionPlanLoadState }) {
  if (state.status === "loading") {
    return (
      <LoadingIndicator
        className="production-plan-load-state"
        label={state.message}
        variant="panel"
      />
    );
  }

  if (state.status === "error") {
    return <p className="production-plan-load-state">{state.message}</p>;
  }

  if (state.plan === undefined) {
    return <p className="production-plan-load-state">На этот месяц план ещё не сохранён.</p>;
  }

  const plan = state.plan;
  const savedCategoryCount = productionCategories.filter(
    (category) => plan.schedules[category] !== undefined,
  ).length;

  return (
    <section className="production-plan-saved" aria-label="Сохранённый ежедневный план">
      <div className="production-plan-saved-head">
        <div>
          <span>Сохранённый план · {formatProductionPlanMonth(plan.month)}</span>
          <strong>Сохранено {savedCategoryCount} из 4</strong>
        </div>
        <p>
          Обновлено {formatDateTime(plan.createdAt)}
        </p>
      </div>
      <dl className="production-plan-category-summary">
        {productionCategories.map((category) => {
          const schedule = plan.schedules[category];

          return (
            <div key={category}>
              <dt>{productionCategoryLabels[category]}</dt>
              <dd>
                {schedule === undefined
                  ? "Не задан"
                  : formatNumber(schedule.monthlyPlan)}
              </dd>
              <span>
                {schedule === undefined
                  ? "Можно заполнить отдельно"
                  : `${schedule.workingDayCount} дней`}
              </span>
            </div>
          );
        })}
      </dl>
      <div className="production-plan-table-wrap">
        <ManagedTable tableId="production.plan" className="production-plan-table">
          <thead>
            <tr>
              <TableHeader scope="col">Дата</TableHeader>
              {productionCategories.map((category) => (
                <TableHeader scope="col" key={category}>
                  {productionCategoryLabels[category]}
                </TableHeader>
              ))}
            </tr>
          </thead>
          <tbody>
            {readProductionPlanScheduleDates(plan).map((date) => (
              <tr key={date}>
                <TableCell>{formatDateOnly(date)}</TableCell>
                {productionCategories.map((category) => {
                  const schedule = plan.schedules[category];
                  const dailyPlan = schedule?.dailyPlans.find(
                    (item) => item.date === date,
                  );
                  const isRemainder = dailyPlan !== undefined &&
                    schedule?.dailyPlans.at(-1)?.date === date;

                  return (
                    <TableCell
                      className={isRemainder ? "is-remainder" : undefined}
                      key={category}
                    >
                      {dailyPlan === undefined ? "—" : formatNumber(dailyPlan.value)}
                    </TableCell>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </ManagedTable>
      </div>
      <p className="production-plan-formula-note">
        До предпоследнего рабочего дня используется округление вверх; последний день — остаток.
      </p>
    </section>
  );
}

function readDispatcherFormChoiceGroups(
  forms: DispatcherFormDefinition[],
): DispatcherFormChoiceGroup[] {
  const groups: DispatcherFormChoiceGroup[] = [
    {
      id: "production",
      title: "Производство",
      description: "Сводка по выработке",
      forms: readDispatcherFormsByIds(forms, ["production"]),
    },
    {
      id: "equipment",
      title: "Оборудование",
      description: "Ежедневная отметка",
      forms: readDispatcherFormsByIds(forms, ["equipment"]),
    },
    {
      id: "incidents",
      title: "Инциденты",
      description: "Регистрация и закрытие",
      forms: readDispatcherFormsByIds(forms, ["incident", "incident_close"]),
    },
    {
      id: "visitors",
      title: "Посетители",
      description: "Вход и выход",
      forms: readDispatcherFormsByIds(forms, ["visitor", "visitor_exit"]),
    },
  ];

  return groups.filter((group) => group.forms.length > 0);
}

function readDispatcherFormsByIds(
  forms: DispatcherFormDefinition[],
  formIds: readonly DispatcherFormId[],
) {
  return formIds
    .map((formId) => forms.find((form) => form.id === formId))
    .filter((form): form is DispatcherFormDefinition => form !== undefined);
}

function readDispatcherFieldsByVisualSize(
  fields: readonly DispatcherFormField[],
) {
  return [
    ...fields.filter((field) => field.type !== "textarea"),
    ...fields.filter((field) => field.type === "textarea"),
  ];
}

export function DataEntryWorkspace({
  ariaLabel,
  status,
  isSubmitting,
  onSubmit,
  dispatcherForms,
  dispatcherFeed,
  dispatcherFeedFilters,
  onDispatcherFeedFiltersChange,
  currentUserDisplayName,
  refreshVersion,
  onResetStatus,
  onShowToast,
  pendingRefractoryReports,
  refractoryQueueError,
  onRefractoryReportResolved,
  requestedFormId,
  onRequestedFormHandled,
}: {
  ariaLabel: string;
  status: string;
  isSubmitting: boolean;
  onSubmit: DataEntrySubmitHandler;
  dispatcherForms: DispatcherFormsLoadState;
  dispatcherFeed: DispatcherFeedLoadState;
  dispatcherFeedFilters: DispatcherFeedFilterState;
  onDispatcherFeedFiltersChange: (
    patch: Partial<DispatcherFeedFilterState>,
  ) => void;
  currentUserDisplayName: string;
  refreshVersion: number;
  onResetStatus: () => void;
  onShowToast: ShowToast;
  pendingRefractoryReports: RefractoryReportRevision[];
  refractoryQueueError: string;
  onRefractoryReportResolved: (reportId: string) => void;
  requestedFormId?: DispatcherFormId;
  onRequestedFormHandled?: () => void;
}) {
  const forms = dispatcherForms.status === "ready" ? dispatcherForms.forms : [];
  const [selectedFormId, setSelectedFormId] = useState("");
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isRefractoryReviewOpen, setIsRefractoryReviewOpen] = useState(false);
  const formLeaveGuardRef = useRef<FormLeaveGuard | undefined>(undefined);
  const currentForm = forms.find((form) => form.id === selectedFormId);
  const isLocalTestMode =
    dispatcherForms.status === "ready" && dispatcherForms.source === "local_test";
  const formsStatusMessage =
    dispatcherForms.status === "ready"
      ? "Формы пока недоступны."
      : dispatcherForms.status === "error"
        ? readShortUserMessage(
            dispatcherForms.message,
            "Не удалось загрузить формы.",
          )
        : dispatcherForms.message;
  const localTestModeMessage =
    "Тестовый режим: данные сохраняются только на этом устройстве.";
  const reviewQueue = (
    <RefractoryReviewQueue
      reports={pendingRefractoryReports}
      errorMessage={
        refractoryQueueError.length > 0 ? refractoryQueueError : undefined
      }
      onResolved={onRefractoryReportResolved}
      onShowToast={onShowToast}
    />
  );

  useEffect(() => {
    if (
      selectedFormId.length > 0 &&
      !forms.some((form) => form.id === selectedFormId)
    ) {
      formLeaveGuardRef.current = undefined;
      setIsHistoryOpen(false);
      setSelectedFormId("");
    }
  }, [forms, selectedFormId]);

  useEffect(() => {
    if (
      requestedFormId === undefined ||
      !forms.some((form) => form.id === requestedFormId)
    ) {
      return;
    }

    formLeaveGuardRef.current = undefined;
    onResetStatus();
    setIsHistoryOpen(false);
    setIsRefractoryReviewOpen(false);
    setSelectedFormId(requestedFormId);
    void recordAuditScreenView(`dispatcher.form.${requestedFormId}`);
    onRequestedFormHandled?.();
  }, [forms, onRequestedFormHandled, onResetStatus, requestedFormId]);

  function handleSelectForm(formId: string) {
    const continueSelection = () => {
      formLeaveGuardRef.current = undefined;
      onResetStatus();
      setIsHistoryOpen(false);
      setIsRefractoryReviewOpen(false);
      setSelectedFormId(formId);
      if (formId.length > 0) {
        void recordAuditScreenView(`dispatcher.form.${formId}`);
      }
    };

    if (
      formLeaveGuardRef.current !== undefined &&
      !formLeaveGuardRef.current(continueSelection)
    ) {
      return;
    }

    continueSelection();
  }

  function handleSuccessfulSubmit(message: string) {
    formLeaveGuardRef.current = undefined;
    setIsHistoryOpen(false);
    onShowToast("Отправлено", message, "success");
    setSelectedFormId("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    onSubmit(event, undefined, undefined, {
      onSuccess: handleSuccessfulSubmit,
    });
  }

  function handleOpenRefractoryReview() {
    formLeaveGuardRef.current = undefined;
    onResetStatus();
    setSelectedFormId("");
    setIsRefractoryReviewOpen(true);
    void recordAuditScreenView("dispatcher.refractory_review");
  }

  function handleOpenHistory() {
    const groupByForm: Partial<Record<DispatcherFormId, DispatcherFeedGroup>> = {
      production: "production",
      equipment: "equipment",
      incident: "incidents",
      incident_close: "incidents",
      visitor: "visitors",
      visitor_exit: "visitors",
    };

    onDispatcherFeedFiltersChange({
      group:
        groupByForm[currentForm?.id ?? "production"] ??
        dispatcherFeedFilters.group,
    });
    setIsHistoryOpen(true);
  }

  if (isRefractoryReviewOpen) {
    return (
      <section className="data-entry-surface" aria-label={ariaLabel}>
        <div className="dispatcher-form-toolbar">
          <strong>Таблицы огнеупорного цеха</strong>
          <button
            className="secondary-button"
            type="button"
            onClick={() => setIsRefractoryReviewOpen(false)}
          >
            К выбору формы
          </button>
        </div>
        {reviewQueue}
      </section>
    );
  }

  if (dispatcherForms.status !== "ready" || forms.length === 0) {
    return (
      <section className="data-entry-surface" aria-label={ariaLabel}>
        <div className="dispatcher-form-choice" aria-label="Выбор формы">
          <RefractoryReviewChoice
            hasError={refractoryQueueError.length > 0}
            pendingCount={pendingRefractoryReports.length}
            onOpen={handleOpenRefractoryReview}
          />
        </div>
        {dispatcherForms.status === "loading" ? (
          <LoadingIndicator label={formsStatusMessage} variant="page" />
        ) : (
          <p className="form-status">{formsStatusMessage}</p>
        )}
      </section>
    );
  }

  if (currentForm === undefined) {
    const choiceGroups = readDispatcherFormChoiceGroups(forms);

    return (
      <section className="data-entry-surface" aria-label={ariaLabel}>
        {isLocalTestMode ? (
          <p className="form-status form-status-local">{localTestModeMessage}</p>
        ) : null}
        <div className="dispatcher-form-choice" aria-label="Выбор формы">
          <RefractoryReviewChoice
            hasError={refractoryQueueError.length > 0}
            pendingCount={pendingRefractoryReports.length}
            onOpen={handleOpenRefractoryReview}
          />
          {choiceGroups.map((group) => (
            <section
              className={`dispatcher-form-choice-group dispatcher-form-choice-group-${group.id}`}
              aria-labelledby={`dispatcher-form-choice-${group.id}`}
              key={group.id}
            >
              <div className="dispatcher-form-choice-group-header">
                <span id={`dispatcher-form-choice-${group.id}`}>
                  {group.title}
                </span>
                <small>{group.description}</small>
              </div>
              <div className="dispatcher-form-choice-buttons">
                {group.forms.map((form) => (
                  <button
                    className="dispatcher-form-choice-button"
                    type="button"
                    key={form.id}
                    onClick={() => handleSelectForm(form.id)}
                  >
                    <span>{form.title}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="data-entry-surface" aria-label={ariaLabel}>
      {isHistoryOpen ? (
        <div className="dispatcher-form-history">
          <div className="dispatcher-form-toolbar">
            <strong>История диспетчерских форм</strong>
            <div className="dispatcher-form-toolbar-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => setIsHistoryOpen(false)}
              >
                Вернуться к форме
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={() => handleSelectForm("")}
              >
                К выбору формы
              </button>
            </div>
          </div>
          <DispatcherFeedPanel
            dispatcherFeed={dispatcherFeed}
            dispatcherForms={dispatcherForms}
            filters={dispatcherFeedFilters}
            onFiltersChange={onDispatcherFeedFiltersChange}
          />
        </div>
      ) : null}
      <form
        className="data-entry-form"
        hidden={isHistoryOpen}
        onSubmit={handleSubmit}
      >
        <input name="formId" type="hidden" value={currentForm.id} readOnly />
        {isLocalTestMode ? (
          <p className="form-status form-status-local">{localTestModeMessage}</p>
        ) : null}
        <div className="dispatcher-form-toolbar">
          <div className="dispatcher-form-toolbar-leading">
            <strong>{currentForm.title}</strong>
            <button
              className="secondary-button"
              type="button"
              onClick={handleOpenHistory}
            >
              Посмотреть историю
            </button>
          </div>
          <button
            className="secondary-button"
            type="button"
            onClick={() => handleSelectForm("")}
          >
            К выбору формы
          </button>
        </div>
        {currentForm.id === "production" ? (
          <DispatcherProductionReportFormBody
            form={currentForm}
            isSubmitting={isSubmitting}
            status={status}
            onResetStatus={onResetStatus}
          />
        ) : currentForm.id === "equipment" ? (
          <DispatcherEquipmentFormBody
            form={currentForm}
            isSubmitting={isSubmitting}
            refreshVersion={refreshVersion}
            status={status}
            onLeaveGuardChange={(guard) => {
              formLeaveGuardRef.current = guard;
            }}
            onResetStatus={onResetStatus}
          />
        ) : currentForm.id === "visitor_exit" ? (
          <DispatcherVisitorExitFormBody
            isSubmitting={isSubmitting}
            refreshVersion={refreshVersion}
            status={status}
          />
        ) : currentForm.id === "incident_close" ? (
          <DispatcherIncidentCloseFormBody
            form={currentForm}
            isSubmitting={isSubmitting}
            refreshVersion={refreshVersion}
            status={status}
          />
        ) : (
          <>
            <div className="dispatcher-form-fields">
              {readDispatcherFieldsByVisualSize(currentForm.fields).map(
                (field) => {
                  const responsibleInput =
                    currentForm.id === "incident" && field.name === "responsible"
                      ? buildIncidentResponsibleInput({
                          currentUserDisplayName,
                          options: field.options ?? [],
                        })
                      : undefined;

                  return (
                    <DispatcherFormFieldInput
                      defaultValue={responsibleInput?.defaultValue}
                      field={field}
                      key={field.name}
                      options={responsibleInput?.options}
                    />
                  );
                },
              )}
            </div>
            <div className="form-actions">
              <button
                className="primary-button"
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <LoadingIndicator
                    label="Отправляем…"
                    variant="button"
                  />
                ) : "Отправить"}
              </button>
              {status.length > 0 ? <p className="form-status">{status}</p> : null}
            </div>
          </>
        )}
      </form>
    </section>
  );
}

function RefractoryReviewChoice({
  hasError,
  pendingCount,
  onOpen,
}: {
  hasError: boolean;
  pendingCount: number;
  onOpen: () => void;
}) {
  return (
    <section className="dispatcher-form-choice-group dispatcher-form-choice-group-refractory">
      <div className="dispatcher-form-choice-group-header">
        <span>Подтверждение</span>
        <small>Отдельная очередь входящих таблиц</small>
      </div>
      <div className="dispatcher-form-choice-buttons">
        <button
          className="dispatcher-form-choice-button dispatcher-form-choice-button-refractory"
          type="button"
          onClick={onOpen}
        >
          <span>Таблицы огнеупорного цеха</span>
          <small>
            {hasError
              ? "Не удалось проверить очередь"
              : pendingCount > 0
                ? `Ожидают решения: ${pendingCount}`
                : "Нет ожидающих таблиц"}
          </small>
          {pendingCount > 0 ? <b aria-hidden="true">{pendingCount}</b> : null}
        </button>
      </div>
    </section>
  );
}

type DispatcherProductionBankContentsState =
  | DispatcherProductionBankContentsResult
  | { status: "loading" };

type DispatcherBankCalculationDisplay = Pick<
  BankMeasurementCalculation,
  | "averageHeightMeters"
  | "volumeCubicMeters"
  | "bulkDensityTonsPerCubicMeter"
  | "materialMassTons"
  | "shipmentMassTons"
>;

type DispatcherBankCalculationState = {
  value?: DispatcherBankCalculationDisplay;
  error?: string;
};

export function DispatcherProductionReportFormBody({
  form,
  isSubmitting,
  onResetStatus,
  status,
}: {
  form: DispatcherFormDefinition;
  isSubmitting: boolean;
  onResetStatus: () => void;
  status: string;
}) {
  const reportDateField = form.fields.find(
    (field) => field.name === "reportDate",
  );
  const [reportDate, setReportDate] = useState(getTodayDateValue);
  const [dailyPlanState, setDailyPlanState] = useState<
    | { status: "loading" }
    | { status: "ready"; plan?: ProductionDailyPlan }
    | { status: "error"; message: string }
  >({ status: "loading" });
  const [brandRefreshVersion, setBrandRefreshVersion] = useState(0);
  const {
    labels: brandLabels,
    loadState: brandLoadState,
  } = useProductionBrands({
    refreshVersion: brandRefreshVersion,
  });
  const [reportLoadState, setReportLoadState] = useState<
    | { status: "loading" }
    | { status: "ready"; submission?: DispatcherSubmission }
    | { status: "error"; message: string }
  >({ status: "loading" });
  const [bankContentsState, setBankContentsState] =
    useState<DispatcherProductionBankContentsState>({ status: "loading" });

  useEffect(() => {
    if (reportDate.length === 0) {
      setBankContentsState({
        status: "error",
        message: "Выберите дату отчёта.",
      });
      return;
    }

    const controller = new AbortController();

    setBankContentsState({ status: "loading" });
    requestDispatcherProductionBankContents(
      { reportDate },
      { signal: controller.signal },
    ).then((result) => {
      if (controller.signal.aborted) {
        return;
      }

      setBankContentsState(
        result.status === "error"
          ? {
              status: "error",
              message: readShortUserMessage(
                result.message,
                "Не удалось загрузить данные банок.",
              ),
            }
          : result,
      );
    });

    return () => controller.abort();
  }, [reportDate]);

  useEffect(() => {
    if (reportDate.length === 0) {
      setReportLoadState({ status: "ready" });
      return;
    }

    const controller = new AbortController();

    setReportLoadState({ status: "loading" });
    requestDispatcherFeed({
      formId: "production",
      reportDate,
      limit: 1,
      localFallback: true,
      signal: controller.signal,
    }).then((result) => {
      if (controller.signal.aborted) return;

      if (result.status === "ready") {
        setReportLoadState({
          status: "ready",
          submission: result.submissions.find(
            (submission) => submission.formId === "production",
          ),
        });
        return;
      }

      setReportLoadState({
        status: "error",
        message: readShortUserMessage(
          result.message,
          "Не удалось загрузить данные за выбранную дату.",
        ),
      });
    });

    return () => controller.abort();
  }, [reportDate]);

  useEffect(() => {
    if (reportDate.length === 0) {
      setDailyPlanState({ status: "ready" });
      return;
    }

    const controller = new AbortController();

    setDailyPlanState({ status: "loading" });
    requestProductionDailyPlan(reportDate, { signal: controller.signal }).then(
      (result) => {
        if (controller.signal.aborted) {
          return;
        }

        if (result.status === "ready") {
          setDailyPlanState({ status: "ready", plan: result.plan });
          return;
        }

        setDailyPlanState({
          status: "error",
          message: readShortUserMessage(
            result.message,
            "Не удалось загрузить планы.",
          ),
        });
      },
    );

    return () => controller.abort();
  }, [reportDate]);

  const dailyPlan =
    dailyPlanState.status === "ready" ? dailyPlanState.plan : undefined;
  const dailyPlanValues = dailyPlan?.values;
  const monthToDateValues = dailyPlan?.monthToDate;

  return (
    <>
      <div className="production-report-intro">
        <div>
          <strong>Сводка о выполнении показателей по заводу</strong>
          <span>Заполните известные показатели за выбранную дату.</span>
        </div>
        {reportDateField === undefined ? null : (
          <DispatcherControlledFormFieldInput
            field={reportDateField}
            value={reportDate}
            onBlur={() => undefined}
            onChange={(nextReportDate) => {
              onResetStatus();
              setReportDate(nextReportDate);
            }}
          />
        )}
      </div>

      <div className="production-report-daily-plan" aria-live="polite">
        <span>Планы на выбранную дату</span>
        {dailyPlanState.status === "loading" ? (
          <LoadingIndicator
            announce={false}
            label="Загружаем планы…"
            variant="inline"
          />
        ) : dailyPlanState.status === "error" ? (
          <strong>{dailyPlanState.message}</strong>
        ) : dailyPlanValues === undefined ? (
          <strong>На эту дату не заданы</strong>
        ) : (
          <dl className="production-report-daily-plan-list">
            {productionCategories.map((category) => (
              <div key={category}>
                <dt>{productionCategoryLabels[category]}</dt>
                <dd>
                  {dailyPlanValues[category] === undefined
                    ? "Не задан"
                    : formatNumber(dailyPlanValues[category])}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {reportLoadState.status === "loading" ||
      bankContentsState.status === "loading" ? (
        <LoadingIndicator
          label="Загружаем данные и замеры за выбранную дату…"
          variant="panel"
        />
      ) : reportLoadState.status === "error" ? (
        <p className="form-status" role="alert">
          {reportLoadState.message}
        </p>
      ) : (
        <ProductionReportEditor
          key={`${reportDate}:${reportLoadState.submission?.id ?? "new"}`}
          brandLabels={brandLabels}
          brandLoadState={brandLoadState}
          bankContentsState={bankContentsState}
          dailyPlanValues={dailyPlanValues}
          form={form}
          initialSubmission={reportLoadState.submission}
          isSubmitting={isSubmitting}
          monthToDateValues={monthToDateValues}
          reportDate={reportDate}
          status={status}
          onRetryBrands={() =>
            setBrandRefreshVersion((current) => current + 1)
          }
        />
      )}
    </>
  );
}

function ProductionReportEditor({
  bankContentsState,
  brandLabels,
  brandLoadState,
  dailyPlanValues,
  form,
  initialSubmission,
  isSubmitting,
  monthToDateValues,
  reportDate,
  status,
  onRetryBrands,
}: {
  bankContentsState: DispatcherProductionBankContentsState;
  brandLabels: ProductionBrandLabel[];
  brandLoadState:
    | { status: "loading" }
    | { status: "ready" }
    | { status: "error"; message: string };
  dailyPlanValues?: Partial<ProductionCategoryPlans>;
  form: DispatcherFormDefinition;
  initialSubmission?: DispatcherSubmission;
  isSubmitting: boolean;
  monthToDateValues?: Partial<
    Record<ProductionCategory, ProductionMonthToDateValue>
  >;
  reportDate: string;
  status: string;
  onRetryBrands: () => void;
}) {
  const initialPayload = initialSubmission?.payload;
  return (
    <>
      {initialSubmission === undefined ? (
        <p className="dispatcher-status-line">
          За выбранную дату данные ещё не внесены.
        </p>
      ) : (
        <p className="dispatcher-status-line" role="status">
          Загружены сохранённые данные. После отправки изменения станут новой
          версией отчёта.
        </p>
      )}

      {brandLoadState.status === "loading" ? (
        <LoadingIndicator label="Загружаем марки…" variant="panel" />
      ) : brandLoadState.status === "error" ? (
        <div className="production-brand-load-error" role="alert">
          <span>{brandLoadState.message}</span>
          <button type="button" onClick={onRetryBrands}>
            Повторить
          </button>
        </div>
      ) : null}

      <fieldset className="production-report-section">
        <legend>Огнеупорный цех</legend>
        <ProductionCategoryTable
          allowBlankFact={isWeekendReportDate(reportDate)}
          brandLabels={brandLabels}
          categoryPlan={dailyPlanValues?.forming}
          initialPayload={initialPayload}
          monthToDate={monthToDateValues?.forming}
          prefix="forming"
          title="Формовка"
        />
        <ProductionCategoryTable
          brandLabels={brandLabels}
          categoryPlan={dailyPlanValues?.sorting}
          initialPayload={initialPayload}
          monthToDate={monthToDateValues?.sorting}
          prefix="sorting"
          title="Сортировка"
        />
      </fieldset>

      <div className="production-report-split">
        <fieldset className="production-report-section">
          <legend>Неформованная продукция, контейнеры</legend>
          <ProductionCategoryTable
            brandLabels={brandLabels}
            categoryPlan={dailyPlanValues?.unformed}
            initialPayload={initialPayload}
            monthToDate={monthToDateValues?.unformed}
            prefix="unformed"
          />
        </fieldset>

        <fieldset className="production-report-section">
          <legend>Цех обжига шамота</legend>
          <span className="production-report-section-note">
            Выпуск шамота по маркам
          </span>
          <ProductionCategoryTable
            brandLabels={brandLabels}
            categoryPlan={dailyPlanValues?.chamotte}
            initialPayload={initialPayload}
            monthToDate={monthToDateValues?.chamotte}
            prefix="chamotte"
          />
        </fieldset>
      </div>

      <div className="production-report-split production-report-split-bottom">
        <fieldset className="production-report-section">
          <legend>Замеры банок</legend>
          {bankContentsState.status === "error" ? (
            <span
              className="production-report-section-note production-report-bank-content-error"
              role="alert"
            >
              {bankContentsState.message}
            </span>
          ) : null}
          <DispatcherProductionBankReportTable
            initialPayload={initialPayload}
            state={bankContentsState}
          />
        </fieldset>

        <fieldset className="production-report-section">
          <legend>Участок грануляции</legend>
          <ProductionGranulationTable
            form={form}
            initialPayload={initialPayload}
          />
        </fieldset>
      </div>

      <div className="form-actions">
        <button
          className="primary-button"
          type="submit"
          disabled={isSubmitting || brandLoadState.status !== "ready"}
        >
          {isSubmitting ? (
            <LoadingIndicator label="Отправляем…" variant="button" />
          ) : initialSubmission === undefined ? (
            "Отправить"
          ) : (
            "Внести изменения"
          )}
        </button>
        {status.length > 0 ? <p className="form-status">{status}</p> : null}
      </div>
    </>
  );
}

function DispatcherProductionBankReportTable({
  initialPayload,
  state,
}: {
  initialPayload?: DispatcherSubmissionPayload;
  state: DispatcherProductionBankContentsState;
}) {
  const bankNumbers = [1, 2, 3] as const satisfies readonly BankNumber[];
  const report = state.status === "ready" ? state.bankReport : undefined;
  const reportRows = new Map(
    report?.banks.map((row) => [row.bankNumber, row]) ?? [],
  );
  const inputAssignments = new Map(
    state.status === "ready"
      ? state.bankInput?.currentAssignments.map((assignment) => [
          assignment.bankNumber,
          assignment,
        ]) ?? []
      : [],
  );
  const volumeReference = state.status === "ready"
    ? state.bankInput?.volumeReference
    : undefined;
  const previousShipments = new Map(
    (state.status === "ready"
      ? state.bankInput?.previousShipments ?? []
      : []).map((entry) => [entry.bankNumber, entry]),
  );
  const [measurementDrafts, setMeasurementDrafts] = useState<
    Record<BankNumber, string[]>
  >(() => Object.fromEntries(bankNumbers.map((bankNumber) => {
    const saved = reportRows.get(bankNumber);
    return [bankNumber, Array.from({ length: 4 }, (_, index) =>
      readInitialDispatcherBankField(
        initialPayload,
        `jarMeasurement${bankNumber}_${index + 1}`,
        saved?.measurements[index],
      ))];
  })) as Record<BankNumber, string[]>);
  const [movementDrafts, setMovementDrafts] = useState<
    Record<BankNumber, { loaded: string; shipped: string }>
  >(() => Object.fromEntries(bankNumbers.map((bankNumber) => {
    const saved = reportRows.get(bankNumber);
    return [bankNumber, {
      loaded: readInitialDispatcherBankField(
        initialPayload,
        `jarLoaded${bankNumber}`,
        saved?.loadedTons,
      ),
      shipped: readInitialDispatcherBankField(
        initialPayload,
        `jarShipped${bankNumber}`,
        saved?.shippedTons,
      ),
    }];
  })) as Record<BankNumber, { loaded: string; shipped: string }>);
  const [coshMaster, setCoshMaster] = useState(
    initialPayload?.coshMaster ?? report?.coshMaster ?? "",
  );

  /**
   * Задача 103: по справочнику `Банки` ноль — это полная банка, а пустая
   * банка — самый глубокий замер верёвкой. Поэтому пустые поля нельзя считать
   * пустой банкой: диспетчер отмечает её галочкой, и все замеры заполняются
   * значением пустой банки из того же справочника.
   */
  const emptyBankHeightMeters = volumeReference?.points.at(-1)?.heightMeters;

  function isEmptyBankChecked(bankNumber: BankNumber) {
    return emptyBankHeightMeters !== undefined &&
      measurementDrafts[bankNumber].every(
        (value) =>
          value.trim().length > 0 && Number(value) === emptyBankHeightMeters,
      );
  }

  function toggleEmptyBank(bankNumber: BankNumber, isEmpty: boolean) {
    if (emptyBankHeightMeters === undefined) return;

    setMeasurementDrafts((current) => ({
      ...current,
      [bankNumber]: current[bankNumber].map(() =>
        isEmpty ? String(emptyBankHeightMeters) : ""),
    }));
  }

  function updateMeasurement(
    bankNumber: BankNumber,
    index: number,
    rawValue: string,
  ) {
    const value = normalizeDecimalNumberInput(rawValue);
    setMeasurementDrafts((current) => ({
      ...current,
      [bankNumber]: current[bankNumber].map((item, itemIndex) =>
        itemIndex === index ? value : item
      ),
    }));
  }

  function updateMovement(
    bankNumber: BankNumber,
    field: "loaded" | "shipped",
    rawValue: string,
  ) {
    const value = normalizeDecimalNumberInput(rawValue);
    setMovementDrafts((current) => ({
      ...current,
      [bankNumber]: { ...current[bankNumber], [field]: value },
    }));
  }

  const bankColumns = bankNumbers.map((bankNumber) => {
    const savedRow = reportRows.get(bankNumber);
    const assignment = inputAssignments.get(bankNumber);
    const calculation = readDraftDispatcherBankCalculation(
      assignment,
      measurementDrafts[bankNumber],
      movementDrafts[bankNumber],
      volumeReference,
      previousShipments.get(bankNumber),
    );
    return {
      bankNumber,
      assignment,
      calculation,
      material: assignment?.materialLabel ?? savedRow?.materialLabel,
      density: assignment?.bulkDensityTonsPerCubicMeter,
      densityDate: assignment?.bulkDensityLatestRecordDate,
    };
  });
  const savedReportStatus = report === undefined
    ? ""
    : ` Сводка ЦОШ за ${formatDateOnly(report.reportDate)}, смена ${report.shiftNumber}.`;
  const reportStatus =
    `Введите до четырёх замеров для каждой банки. Вес пересчитывается по текущему содержимому и данным лаборатории.${savedReportStatus}`;

  function renderCalculatedRow(
    label: string,
    readValue: (calculation: DispatcherBankCalculationDisplay | undefined) =>
      number | undefined,
    className?: string,
  ) {
    return (
      <tr className={className}>
        <TableHeader scope="row">{label}</TableHeader>
        {bankColumns.map(({ bankNumber, calculation }) => (
          <TableCell key={bankNumber}>
            <output>{formatDispatcherBankNumber(readValue(calculation?.value))}</output>
          </TableCell>
        ))}
      </tr>
    );
  }

  return (
    <>
      <span className="production-report-section-note">{reportStatus}</span>
      <div className="refractory-table-wrap refractory-table-wrap-full-height refractory-bank-table-wrap">
        <ManagedTable tableId="production.banks" columns={["metric", ...bankColumns.map(({ bankNumber }) => `bank.${bankNumber}` as const)]} className="refractory-bank-table dispatcher-bank-detail-table">
          <thead>
            <tr>
              <TableHeader scope="col">Показатель</TableHeader>
              {bankColumns.map(({ bankNumber, material }) => {
                return (
                  <TableHeader key={bankNumber} scope="col">
                    <span>Банка {readRomanBankNumber(bankNumber)}</span>
                    {" "}
                    <strong>{material ?? "Не назначено"}</strong>
                  </TableHeader>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <tr className="refractory-bank-empty-row">
              <TableHeader scope="row">Банка пустая</TableHeader>
              {bankColumns.map(({ bankNumber }) => (
                <TableCell key={bankNumber}>
                  <label className="refractory-bank-empty-toggle">
                    <input
                      aria-label={`Банка ${readRomanBankNumber(bankNumber)}: банка пустая`}
                      checked={isEmptyBankChecked(bankNumber)}
                      disabled={
                        emptyBankHeightMeters === undefined
                      }
                      type="checkbox"
                      onChange={(event) => {
                        const isEmpty = event.currentTarget.checked;
                        toggleEmptyBank(bankNumber, isEmpty);
                      }}
                    />
                    <span>
                      {emptyBankHeightMeters === undefined
                        ? "справочник не загружен"
                        : `все замеры ${formatNumber(emptyBankHeightMeters)} м`}
                    </span>
                  </label>
                </TableCell>
              ))}
            </tr>
            {Array.from({ length: 4 }, (_, index) => (
              <tr key={`measurement-${index}`}>
                <TableHeader scope="row">
                  Замер {index + 1}, м
                </TableHeader>
                {bankColumns.map(({ bankNumber }) => (
                  <TableCell key={bankNumber}>
                    <input
                      aria-label={`Банка ${readRomanBankNumber(bankNumber)}: замер ${index + 1}`}
                      inputMode="decimal"
                      maxLength={20}
                      name={`jarMeasurement${bankNumber}_${index + 1}`}
                      pattern={decimalNumberInputPattern}
                      required={index === 0}
                      title={decimalNumberInputTitle}
                      type="text"
                      value={measurementDrafts[bankNumber][index] ?? ""}
                      onChange={(event) => {
                        const rawValue = event.currentTarget.value;
                        updateMeasurement(bankNumber, index, rawValue);
                      }}
                    />
                  </TableCell>
                ))}
              </tr>
            ))}
            {renderCalculatedRow(
              "Среднее значение, м",
              (calculation) => calculation?.averageHeightMeters,
              "refractory-bank-calculated-row",
            )}
            <tr className="refractory-bank-calculated-row">
              <TableHeader scope="row">Насыпная плотность, т/м³</TableHeader>
              {bankColumns.map(({ bankNumber, density, densityDate }) => {
                return (
                  <TableCell key={bankNumber}>
                    <output>{formatDispatcherBankNumber(density)}</output>
                    {densityDate === undefined ? null : (
                      <small>
                        данные на {formatDateOnly(densityDate)}
                      </small>
                    )}
                  </TableCell>
                );
              })}
            </tr>
            {renderCalculatedRow(
              "Объём по замерам, м³",
              (calculation) => calculation?.volumeCubicMeters,
              "refractory-bank-calculated-row",
            )}
            {renderCalculatedRow(
              "Расчётный вес по замерам, т",
              (calculation) => calculation?.materialMassTons,
              "refractory-bank-calculated-row refractory-bank-mass-row",
            )}
            {(["loaded", "shipped"] as const).map((field) => (
              <tr key={field}>
                <TableHeader scope="row">
                  {field === "loaded" ? "Засыпали, т" : "Отгрузили, т"}
                </TableHeader>
                {bankColumns.map(({ bankNumber }) => (
                  <TableCell key={bankNumber}>
                    <input
                      aria-label={`Банка ${readRomanBankNumber(bankNumber)}: ${field === "loaded" ? "засыпали" : "отгрузили"}, т`}
                      inputMode="decimal"
                      maxLength={20}
                      name={`${field === "loaded" ? "jarLoaded" : "jarShipped"}${bankNumber}`}
                      pattern={decimalNumberInputPattern}
                      title={decimalNumberInputTitle}
                      type="text"
                      value={movementDrafts[bankNumber][field]}
                      onChange={(event) => {
                        const rawValue = event.currentTarget.value;
                        updateMovement(bankNumber, field, rawValue);
                      }}
                    />
                  </TableCell>
                ))}
              </tr>
            ))}
            {renderCalculatedRow(
              "Расчётный вес по отгрузкам, т",
              (calculation) => calculation?.shipmentMassTons,
              "refractory-bank-calculated-row refractory-bank-mass-row",
            )}
            <tr className="refractory-bank-report-row">
              <TableHeader scope="row">Отображение в отчётах, т</TableHeader>
              {bankColumns.map(({ bankNumber, calculation }) => {
                return (
                  <TableCell key={bankNumber}>
                    <output>
                      {formatDispatcherBankNumber(
                        calculation?.value?.materialMassTons,
                      )} /{" "}
                      {formatDispatcherBankNumber(
                        calculation?.value?.shipmentMassTons,
                      )}
                    </output>
                  </TableCell>
                );
              })}
            </tr>
            <tr className="dispatcher-bank-master-row">
              <TableHeader scope="row">Мастер ЦОШ</TableHeader>
              <TableCell colSpan={3}>
                <input
                  aria-label="Мастер ЦОШ"
                  list="dispatcher-cosh-master-options"
                  maxLength={120}
                  name="coshMaster"
                  required
                  value={coshMaster}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setCoshMaster(value);
                  }}
                />
              </TableCell>
            </tr>
          </tbody>
        </ManagedTable>
      </div>
      <datalist id="dispatcher-cosh-master-options">
        {Array.from(new Set([
          report?.coshMaster,
          ...(state.status === "ready"
            ? state.bankInput?.coshMasterOptions ?? []
            : []),
        ].filter((value): value is string =>
          value !== undefined && value.trim().length > 0
        ))).map((value) => <option key={value} value={value} />)}
      </datalist>
      <div className="bank-measurement-errors">
        {bankColumns.map(({ bankNumber, assignment, calculation }) =>
          assignment === undefined ? (
            <p className="bank-measurement-error" key={bankNumber}>
              Банка {readRomanBankNumber(bankNumber)}: содержимое ещё не назначено.
            </p>
          ) : calculation?.error === undefined ? null : (
            <p className="bank-measurement-error" key={bankNumber} role="alert">
              Банка {readRomanBankNumber(bankNumber)}: {calculation.error}
            </p>
          )
        )}
      </div>
      {bankNumbers.flatMap((bankNumber) =>
        (["jarStart", "jarShipmentStart"] as const).map((prefix) => {
          const name = `${prefix}${bankNumber}`;
          return (
            <input
              key={name}
              name={name}
              type="hidden"
              value={initialPayload?.[name] ?? ""}
              readOnly
            />
          );
        })
      )}
      {bankColumns.flatMap((column) =>
        buildDispatcherBankCalculatedFields(column).map(([name, value]) => (
          <input key={name} name={name} type="hidden" value={value} readOnly />
        ))
      )}
    </>
  );
}

function readInitialDispatcherBankField(
  payload: DispatcherSubmissionPayload | undefined,
  name: string,
  fallback: number | undefined,
) {
  const saved = payload?.[name];
  return saved === undefined ? readBankMeasurementValue(fallback) : saved;
}

function readDraftDispatcherBankCalculation(
  assignment: Parameters<typeof calculateBankMeasurement>[0]["assignment"] |
    undefined,
  measurements: readonly string[],
  movement: { loaded: string; shipped: string },
  volumeReference: Parameters<typeof calculateBankMeasurement>[0]["volumeReference"] |
    undefined,
  previousShipment: Parameters<typeof calculateBankMeasurement>[0]["previousShipment"],
): DispatcherBankCalculationState | undefined {
  if (assignment === undefined || volumeReference === undefined) return undefined;
  const values = measurements.flatMap((text) => {
    if (text.length === 0 || text.endsWith(".")) return [];
    const value = Number(text);
    return Number.isFinite(value) ? [value] : [];
  });
  if (values.length === 0) return undefined;
  const result = calculateBankMeasurement({
    assignment,
    measurements: values,
    loadedTons: readDispatcherDraftNumber(movement.loaded),
    shippedTons: readDispatcherDraftNumber(movement.shipped),
    previousShipment,
    volumeReference,
  });
  return result.ok ? { value: result.value } : { error: result.error };
}

function readDispatcherDraftNumber(value: string) {
  if (value.length === 0 || value.endsWith(".")) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function buildDispatcherBankCalculatedFields({
  bankNumber,
  calculation,
  densityDate,
  material,
}: {
  bankNumber: BankNumber;
  calculation: DispatcherBankCalculationState | undefined;
  densityDate: string | undefined;
  material: string | undefined;
}): Array<[string, string]> {
  const value = calculation?.value;
  if (value === undefined) return [];
  return [
    [`jarMaterial${bankNumber}`, material ?? ""],
    [`jarAverage${bankNumber}`, String(value.averageHeightMeters)],
    [`jarBulkDensity${bankNumber}`, String(value.bulkDensityTonsPerCubicMeter)],
    ...(densityDate === undefined
      ? []
      : [[`jarBulkDensityDate${bankNumber}`, densityDate] as [string, string]]),
    [`jarVolume${bankNumber}`, String(value.volumeCubicMeters)],
    [`jarCalculatedWeight${bankNumber}`, String(value.materialMassTons)],
    [`jarShipmentCalculatedWeight${bankNumber}`, String(value.shipmentMassTons)],
    [`jarEnd${bankNumber}`, String(value.materialMassTons)],
    [`jarShipmentEnd${bankNumber}`, String(value.shipmentMassTons)],
  ];
}

function readRomanBankNumber(bankNumber: 1 | 2 | 3) {
  return ({ 1: "I", 2: "II", 3: "III" } as const)[bankNumber];
}

function formatDispatcherBankNumber(value: number | undefined) {
  return value === undefined
    ? "—"
    : value.toLocaleString("ru-RU", { maximumFractionDigits: 3 });
}

type ProductionBrandColumn = {
  id: number;
  brand: string;
  initialFact: string;
};

export function ProductionCategoryTable({
  allowBlankFact = false,
  brandLabels,
  categoryPlan,
  initialPayload,
  monthToDate,
  prefix,
  title,
}: {
  allowBlankFact?: boolean;
  brandLabels: ProductionBrandLabel[];
  categoryPlan?: number;
  initialPayload?: DispatcherSubmissionPayload;
  monthToDate?: ProductionMonthToDateValue;
  prefix: ProductionCategory;
  title?: string;
}) {
  const [columns, setColumns] = useState<ProductionBrandColumn[]>(() =>
    readProductionBrandColumns(initialPayload, prefix),
  );
  const [factsByColumnId, setFactsByColumnId] = useState<
    Partial<Record<number, number>>
  >(() => readProductionBrandFactValues(initialPayload, prefix));

  function addColumn() {
    if (columns.length >= 50) return;

    const usedIds = new Set(columns.map((column) => column.id));
    const id = Array.from({ length: 50 }, (_, index) => index + 1).find(
      (candidate) => !usedIds.has(candidate),
    );

    if (id === undefined) return;

    setColumns((current) => [
      ...current,
      { id, brand: "", initialFact: "" },
    ]);
  }

  function removeColumn(id: number) {
    setColumns((current) => current.filter((column) => column.id !== id));
    setFactsByColumnId((current) => {
      const next = { ...current };

      delete next[id];
      return next;
    });
  }

  function changeColumnBrand(id: number, brand: string) {
    setColumns((current) =>
      current.map((column) =>
        column.id === id ? { ...column, brand } : column,
      ),
    );
  }

  const selectedLabels = columns
    .map((column) => column.brand)
    .filter((brand) => brand.length > 0);
  const dayFact = Object.values(factsByColumnId).reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0,
  );
  const monthFact = calculateProductionDraftMonthFact(monthToDate, dayFact);
  const content = (
    <div className="production-brand-columns">
      <div className="production-report-table-wrap">
        <ManagedTable tableId="production.brands" columns={[...columns.map((column) => `brand.${column.id}` as const), "dayPlan", "monthPlan", "monthFact", "deviation"]} className="production-report-table production-report-brand-columns-table">
          <thead>
            <tr>
              {columns.map((column, index) => (
                <TableHeader scope="col" key={column.id} data-table-column-label={`Марка ${column.id}`}>
                  <ProductBrandPicker
                    labels={brandLabels}
                    name={`${prefix}Brand${column.id}`}
                    selectedLabels={selectedLabels.filter(
                      (label) => label !== column.brand,
                    )}
                    value={column.brand}
                    onChange={(brand) => changeColumnBrand(column.id, brand)}
                  />
                  {columns.length > 1 ? (
                    <button
                      aria-label={`Удалить столбец ${index + 1}`}
                      className="production-brand-column-remove"
                      type="button"
                      onClick={() => removeColumn(column.id)}
                    >
                      Удалить
                    </button>
                  ) : null}
                </TableHeader>
              ))}
              <TableHeader className="production-report-plan-heading" scope="col">
                План за день
              </TableHeader>
              <TableHeader className="production-report-plan-heading" scope="col">
                План за месяц
              </TableHeader>
              <TableHeader className="production-report-plan-heading" scope="col">
                Факт за месяц
              </TableHeader>
              <TableHeader className="production-report-plan-heading" scope="col">
                Отклонение
              </TableHeader>
            </tr>
          </thead>
          <tbody>
            <tr>
              {columns.map((column) => (
                <TableCell key={column.id}>
                  <label className="production-brand-fact-input">
                    <span>Факт по марке</span>
                    <input
                      aria-label={`Факт: ${column.brand || "марка не выбрана"}`}
                      defaultValue={column.initialFact}
                      inputMode="decimal"
                      name={`${prefix}Fact${column.id}`}
                      placeholder="Факт за сутки"
                      pattern={decimalNumberInputPattern}
                      required={!allowBlankFact && column.brand.length > 0}
                      title={decimalNumberInputTitle}
                      type="text"
                      onMouseDown={prefix === "forming" || prefix === "sorting"
                        ? (event) => {
                            if (
                              event.currentTarget.ownerDocument.activeElement !==
                              event.currentTarget
                            ) {
                              event.preventDefault();
                              event.currentTarget.focus({ preventScroll: true });
                            }
                          }
                        : undefined}
                      onBlur={(event) => {
                        const normalizedFact =
                          normalizeDecimalNumberForPayload(
                            event.currentTarget.value,
                          ) ?? "";

                        event.currentTarget.value = normalizedFact;
                        setFactsByColumnId((current) => ({
                          ...current,
                          [column.id]: readProductionDraftFact(normalizedFact),
                        }));
                      }}
                      onChange={(event) => {
                        const normalizedFact = normalizeDecimalNumberInput(
                          event.currentTarget.value,
                        );

                        event.currentTarget.value = normalizedFact;
                        setFactsByColumnId((current) => ({
                          ...current,
                          [column.id]: readProductionDraftFact(normalizedFact),
                        }));
                      }}
                    />
                  </label>
                </TableCell>
              ))}
              <TableCell className="production-report-plan-cell">
                {categoryPlan === undefined
                  ? "Не задан"
                  : formatNumber(categoryPlan)}
              </TableCell>
              <TableCell className="production-report-plan-cell">
                <ProductionCalculatedValue
                  ariaLabel={`${productionCategoryLabels[prefix]}: план за месяц`}
                  emptyLabel="Не задан"
                  value={monthToDate?.monthPlan}
                />
              </TableCell>
              <TableCell className="production-report-plan-cell">
                <ProductionCalculatedValue
                  ariaLabel={`${productionCategoryLabels[prefix]}: факт за месяц`}
                  emptyLabel="Не рассчитан"
                  value={monthFact}
                />
              </TableCell>
              <TableCell className="production-report-plan-cell">
                <ProductionCalculatedValue
                  ariaLabel={`${productionCategoryLabels[prefix]}: отклонение`}
                  emptyLabel="Не рассчитано"
                  value={calculateProductionDraftDeviation(
                    monthToDate,
                    monthFact,
                  )}
                />
              </TableCell>
            </tr>
          </tbody>
        </ManagedTable>
      </div>
      <button
        className="production-brand-column-add"
        disabled={columns.length >= 50}
        type="button"
        onClick={addColumn}
      >
        + Добавить марку
      </button>
    </div>
  );

  return title === undefined ? content : (
    <section className="production-report-subsection">
      <h3>{title}</h3>
      {content}
    </section>
  );
}

function ProductionCalculatedValue({
  ariaLabel,
  emptyLabel,
  value,
}: {
  ariaLabel: string;
  emptyLabel: string;
  value?: number;
}) {
  return (
    <output aria-label={ariaLabel} className="production-report-calculated-value table-cell-text">
      {value === undefined ? emptyLabel : formatNumber(value)}
    </output>
  );
}

function calculateProductionDraftDeviation(
  monthToDate: ProductionMonthToDateValue | undefined,
  monthFact: number | undefined,
) {
  return monthToDate?.monthPlan === undefined || monthFact === undefined
    ? undefined
    : monthFact - monthToDate.monthPlan;
}

function calculateProductionDraftMonthFact(
  monthToDate: ProductionMonthToDateValue | undefined,
  dayFact: number,
) {
  return monthToDate === undefined
    ? undefined
    : monthToDate.monthFactBeforeDay + dayFact;
}

function readProductionDraftFact(value: string | undefined) {
  const normalized = normalizeDecimalNumberForPayload(value ?? "");
  const fact = normalized === undefined ? 0 : Number(normalized);

  return Number.isFinite(fact) && fact >= 0 ? fact : 0;
}

function readProductionBrandFactValues(
  payload: DispatcherSubmissionPayload | undefined,
  prefix: ProductionCategory,
) {
  const facts: Partial<Record<number, number>> = {};

  for (let id = 1; id <= 50; id += 1) {
    const value = payload?.[`${prefix}Fact${id}`];

    if (value !== undefined) {
      facts[id] = readProductionDraftFact(value);
    }
  }

  if (
    Object.keys(facts).length === 0 &&
    (prefix === "forming" || prefix === "sorting") &&
    payload?.[`${prefix}Day`] !== undefined
  ) {
    facts[1] = readProductionDraftFact(payload[`${prefix}Day`]);
  }

  return facts;
}

function readProductionBrandColumns(
  payload: DispatcherSubmissionPayload | undefined,
  prefix: ProductionCategory,
): ProductionBrandColumn[] {
  const fieldPattern = new RegExp(`^${prefix}(?:Brand|Fact)(\\d+)$`, "u");
  const ids = new Set<number>();

  for (const fieldName of Object.keys(payload ?? {})) {
    const match = fieldPattern.exec(fieldName);
    const id = match === null ? undefined : Number(match[1]);

    if (id !== undefined && Number.isInteger(id) && id >= 1 && id <= 50) {
      ids.add(id);
    }
  }

  if (ids.size === 0) {
    return [{
      id: 1,
      brand:
        prefix === "forming" || prefix === "sorting"
          ? payload?.[`${prefix}ProductBrand`] ?? ""
          : "",
      initialFact:
        prefix === "forming" || prefix === "sorting"
          ? payload?.[`${prefix}Day`] ?? ""
          : "",
    }];
  }

  return [...ids]
    .sort((left, right) => left - right)
    .map((id) => ({
      id,
      brand: payload?.[`${prefix}Brand${id}`] ?? "",
      initialFact: payload?.[`${prefix}Fact${id}`] ?? "",
    }));
}

function ProductionGranulationTable({
  form,
  initialPayload,
}: {
  form: DispatcherFormDefinition;
  initialPayload?: DispatcherSubmissionPayload;
}) {
  return (
    <div className="production-report-table-wrap">
      <ManagedTable tableId="production.granulation" className="production-report-table production-report-granulation-table">
        <thead>
          <tr>
            <TableHeader scope="col" rowSpan={2}>Количество тарелок в работе</TableHeader>
            <TableHeader scope="col" rowSpan={2}>Время работы мельницы, часов</TableHeader>
            <TableHeader scope="colgroup" colSpan={2}>Выпуск сырцовой гранулы, т</TableHeader>
          </tr>
          <tr>
            <TableHeader scope="col">Фракция 16/30</TableHeader>
            <TableHeader scope="col">Фракция 12/18</TableHeader>
          </tr>
        </thead>
        <tbody>
          <tr>
            {[
              "granulationPlatesInOperation",
              "granulationMillHours",
              "granulationFraction1630Day",
              "granulationFraction1218Day",
            ].map((fieldName) => (
              <TableCell key={fieldName}>
                <ProductionReportCell
                  defaultValue={initialPayload?.[fieldName]}
                  fieldName={fieldName}
                  form={form}
                />
              </TableCell>
            ))}
          </tr>
        </tbody>
      </ManagedTable>
    </div>
  );
}

function ProductionReportCell({
  defaultValue,
  fieldName,
  focusOnMouseDown = false,
  form,
  readOnly = false,
  required,
}: {
  defaultValue?: string;
  fieldName: string;
  focusOnMouseDown?: boolean;
  form: DispatcherFormDefinition;
  readOnly?: boolean;
  required?: boolean;
}) {
  const field = form.fields.find((item) => item.name === fieldName);

  if (field === undefined) {
    return null;
  }

  return (
    <div className="production-report-cell-input" title={field.label}>
      <DispatcherFormFieldInput
        defaultValue={defaultValue}
        field={field}
        focusOnMouseDown={focusOnMouseDown}
        readOnly={readOnly}
        required={required}
      />
    </div>
  );
}

function DispatcherIncidentCloseFormBody({
  form,
  isSubmitting,
  refreshVersion,
  status,
}: {
  form: DispatcherFormDefinition;
  isSubmitting: boolean;
  refreshVersion: number;
  status: string;
}) {
  const firstIncidentButtonRef = useRef<HTMLButtonElement>(null);
  const selectedIncidentCardRef = useRef<HTMLDivElement>(null);
  const hasActivatedIncidentChoiceRef = useRef(false);
  const [selection, dispatchSelection] = useReducer(
    reduceIncidentCloseSelection,
    initialIncidentCloseSelectionState,
  );
  const [incidentFeed, setIncidentFeed] = useState<DispatcherFeedLoadState>({
    status: "loading",
    message: "Загружаем инциденты.",
  });
  const openIncidents = buildOpenIncidentOptions(
    incidentFeed.status === "ready" ? incidentFeed.openIncidents : [],
  );
  const selectedIncident = selection.selectedIncident;
  const isLocalIncidentFeed =
    incidentFeed.status === "ready" && incidentFeed.source === "local_test";
  const closeFields = readDispatcherFieldsByVisualSize(
    form.fields.filter((field) => field.name !== "incidentNumber"),
  );

  useEffect(() => {
    let isActive = true;
    let currentController: AbortController | undefined;

    function loadIncidentFeed() {
      currentController?.abort();
      currentController = new AbortController();

      setIncidentFeed((current) =>
        current.status === "ready"
          ? current
          : {
              status: "loading",
              message: "Загружаем инциденты.",
            },
      );

      requestDispatcherFeed({
        limit: 1,
        localFallback: true,
        signal: currentController.signal,
      }).then((result) => {
        if (isActive) {
          setIncidentFeed(result);
        }
      });
    }

    loadIncidentFeed();
    const intervalId = window.setInterval(loadIncidentFeed, 10_000);

    return () => {
      isActive = false;
      currentController?.abort();
      window.clearInterval(intervalId);
    };
  }, [refreshVersion]);

  useEffect(() => {
    if (
      incidentFeed.status !== "ready" ||
      hasActivatedIncidentChoiceRef.current ||
      selectedIncident !== undefined
    ) {
      return;
    }

    hasActivatedIncidentChoiceRef.current = true;
    if (openIncidents.length > 0) {
      firstIncidentButtonRef.current?.focus();
    }
  }, [incidentFeed.status, openIncidents.length, selectedIncident]);

  useEffect(() => {
    if (incidentFeed.status === "ready") {
      dispatchSelection({
        type: "feed_ready",
        openIncidents,
      });
      return;
    }

    if (incidentFeed.status === "error") {
      dispatchSelection({ type: "feed_unavailable" });
    }
  }, [incidentFeed]);

  useEffect(() => {
    if (selectedIncident === undefined) {
      return;
    }

    const animationFrame = window.requestAnimationFrame(() =>
      selectedIncidentCardRef.current?.focus(),
    );

    return () => window.cancelAnimationFrame(animationFrame);
  }, [selectedIncident]);

  useEffect(() => {
    if (selection.notice.length === 0 || selectedIncident !== undefined) {
      return;
    }

    const animationFrame = window.requestAnimationFrame(() =>
      firstIncidentButtonRef.current?.focus(),
    );

    return () => window.cancelAnimationFrame(animationFrame);
  }, [selectedIncident, selection.notice]);

  function handleSelectIncident(
    incident: ReturnType<typeof buildOpenIncidentOptions>[number],
  ) {
    dispatchSelection({ type: "select", incident });
  }

  function handleResetIncidentSelection() {
    dispatchSelection({ type: "reset" });
    window.requestAnimationFrame(() => firstIncidentButtonRef.current?.focus());
  }

  const incidentFeedStatus = (
    <>
      {incidentFeed.status === "error" ? (
        <p className="form-status">
          {readShortUserMessage(
            incidentFeed.message,
            "Не удалось загрузить инциденты.",
          )}
        </p>
      ) : null}
      {isLocalIncidentFeed ? (
        <p className="form-status form-status-local">
          Тестовый режим: список только на этом устройстве.
        </p>
      ) : null}
    </>
  );

  if (selectedIncident === undefined) {
    return (
      <>
        <section
          className="incident-close-choice"
          aria-labelledby="incident-close-choice-title"
        >
          <div className="incident-close-choice-header">
            <strong id="incident-close-choice-title">Выберите инцидент</strong>
            <span>Показаны только незакрытые инциденты.</span>
          </div>
          {incidentFeed.status === "loading" ? (
            <LoadingIndicator label="Загружаем инциденты." variant="panel" />
          ) : null}
          {incidentFeed.status === "ready" && openIncidents.length === 0 ? (
            <p className="dispatcher-status-line">Нет незакрытых инцидентов.</p>
          ) : null}
          {openIncidents.length > 0 ? (
            <div className="incident-close-choice-buttons">
              {openIncidents.map((incident, index) => (
                <button
                  ref={index === 0 ? firstIncidentButtonRef : undefined}
                  className="dispatcher-form-choice-button incident-close-choice-button"
                  type="button"
                  key={incident.incidentNumber}
                  onClick={() => handleSelectIncident(incident)}
                >
                  <strong>{incident.incidentNumber}</strong>
                  <span>{formatOpenIncidentChoiceDetails(incident)}</span>
                </button>
              ))}
            </div>
          ) : null}
        </section>
        {selection.notice.length > 0 ? (
          <p className="form-status" role="status" aria-live="polite">
            {selection.notice}
          </p>
        ) : null}
        {incidentFeedStatus}
      </>
    );
  }

  return (
    <>
      <input
        name="incidentNumber"
        type="hidden"
        value={selectedIncident.incidentNumber}
        readOnly
      />
      <div
        ref={selectedIncidentCardRef}
        className="incident-close-selected"
        tabIndex={-1}
        aria-live="polite"
      >
        <div>
          <span>Выбранный инцидент</span>
          <strong>{selectedIncident.incidentNumber}</strong>
          <small>{formatOpenIncidentChoiceDetails(selectedIncident)}</small>
        </div>
        <button
          className="secondary-button"
          type="button"
          disabled={isSubmitting}
          onClick={handleResetIncidentSelection}
        >
          Выбрать другой
        </button>
      </div>
      <div className="dispatcher-form-fields">
        {closeFields.map((field) => (
          <DispatcherFormFieldInput field={field} key={field.name} />
        ))}
      </div>
      {incidentFeedStatus}
      <div className="form-actions">
        <button
          className="primary-button"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <LoadingIndicator
              label="Отправляем…"
              variant="button"
            />
          ) : "Закрыть инцидент"}
        </button>
        {status.length > 0 ? <p className="form-status">{status}</p> : null}
      </div>
    </>
  );
}

function formatOpenIncidentChoiceDetails(
  incident: ReturnType<typeof buildOpenIncidentOptions>[number],
) {
  return [
    incident.location,
    incident.incidentType,
    incident.criticality,
    `открыт ${incident.openedAt}`,
  ]
    .filter(
      (value): value is string => value !== undefined && value.length > 0,
    )
    .join(" · ");
}

function DispatcherVisitorExitFormBody({
  isSubmitting,
  refreshVersion,
  status,
}: {
  isSubmitting: boolean;
  refreshVersion: number;
  status: string;
}) {
  const [visitorFeed, setVisitorFeed] = useState<DispatcherFeedLoadState>({
    status: "loading",
    message: "Загружаем посетителей.",
  });
  const submissions =
    visitorFeed.status === "ready" ? visitorFeed.submissions : [];
  const openVisitors = buildOpenVisitorOptions(submissions);
  const isLocalVisitorFeed =
    visitorFeed.status === "ready" && visitorFeed.source === "local_test";

  useEffect(() => {
    let isActive = true;
    let currentController: AbortController | undefined;

    function loadVisitorFeed() {
      currentController?.abort();
      currentController = new AbortController();

      setVisitorFeed((current) =>
        current.status === "ready"
          ? current
          : {
              status: "loading",
              message: "Загружаем посетителей.",
            },
      );

      requestDispatcherFeed({
        limit: 2_000,
        localFallback: true,
        signal: currentController.signal,
      }).then((result) => {
        if (isActive) {
          setVisitorFeed(result);
        }
      });
    }

    loadVisitorFeed();
    const intervalId = window.setInterval(loadVisitorFeed, 10_000);

    return () => {
      isActive = false;
      currentController?.abort();
      window.clearInterval(intervalId);
    };
  }, [refreshVersion]);

  return (
    <>
      {visitorFeed.status === "loading" ? (
        <LoadingIndicator label={visitorFeed.message} variant="panel" />
      ) : null}
      <div className="dispatcher-form-fields dispatcher-form-fields-single">
        <label>
          <span>Посетитель</span>
          <select
            name="visitorEntryId"
            required
            defaultValue=""
            disabled={openVisitors.length === 0}
          >
            <option value="">
              {openVisitors.length === 0
                ? "Нет посетителей без отметки выхода"
                : "Выберите посетителя"}
            </option>
            {openVisitors.map((visitor) => (
              <option value={visitor.entryId} key={visitor.entryId}>
                {visitor.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {visitorFeed.status === "error" ? (
        <p className="form-status">
          {readShortUserMessage(
            visitorFeed.message,
            "Не удалось загрузить посетителей.",
          )}
        </p>
      ) : null}
      {isLocalVisitorFeed ? (
        <p className="form-status form-status-local">
          Тестовый режим: список только на этом устройстве.
        </p>
      ) : null}
      <div className="form-actions">
        <button
          className="primary-button"
          type="submit"
          disabled={isSubmitting || openVisitors.length === 0}
        >
          {isSubmitting ? (
            <LoadingIndicator
              label="Отправляем…"
              variant="button"
            />
          ) : "Отметить выход"}
        </button>
        {status.length > 0 ? <p className="form-status">{status}</p> : null}
      </div>
    </>
  );
}

function DispatcherEquipmentFormBody({
  form,
  isSubmitting,
  refreshVersion,
  status,
  onLeaveGuardChange,
  onResetStatus,
}: {
  form: DispatcherFormDefinition;
  isSubmitting: boolean;
  refreshVersion: number;
  status: string;
  onLeaveGuardChange: (guard: FormLeaveGuard | undefined) => void;
  onResetStatus: () => void;
}) {
  const equipmentOptions = readEquipmentOptions(form);
  const [payload, setPayload] = useState(() =>
    buildInitialEquipmentFormPayload(form, equipmentOptions),
  );
  const [, setReportDraftVersion] = useState(0);
  const [equipmentLocalStatus, setEquipmentLocalStatus] = useState("");
  const [equipmentLocalStatusTone, setEquipmentLocalStatusTone] =
    useState<EquipmentLocalStatusTone>("info");
  const [equipmentUnsavedPrompt, setEquipmentUnsavedPrompt] = useState<
    | {
        equipment: string;
        onDiscard: () => void;
      }
    | undefined
  >(undefined);
  const [equipmentFeed, setEquipmentFeed] = useState<DispatcherFeedLoadState>({
    status: "loading",
    message: "Загружаем отметки.",
  });
  const selectedEquipment = payload.equipment ?? "";
  const reportDate = payload.reportDate ?? getTodayDateValue();
  const reportDateField = form.fields.find((field) => field.name === "reportDate");
  const equipmentFields = readDispatcherFieldsByVisualSize(
    form.fields.filter((field) => field.name !== "reportDate"),
  );
  const equipmentSubmissions =
    equipmentFeed.status === "ready" ? equipmentFeed.submissions : [];
  const completionMap = buildEquipmentCompletionMap(
    equipmentSubmissions,
    reportDate,
  );
  const doneCount = equipmentOptions.filter((equipment) =>
    completionMap.has(equipment),
  ).length;
  const reportPayloads = buildEquipmentReportPayloads({
    equipmentOptions,
    form,
    reportDate,
    storage: readBrowserEquipmentDraftStorage(),
  });
  const reportEquipmentNames = new Set(
    reportPayloads
      .map((item) => item.equipment?.trim())
      .filter((item): item is string => item !== undefined && item.length > 0),
  );
  const missingReportEquipmentCount = Math.max(
    equipmentOptions.length - reportPayloads.length,
    0,
  );
  const isEquipmentReportComplete =
    equipmentOptions.length > 0 && missingReportEquipmentCount === 0;
  const isLocalEquipmentFeed =
    equipmentFeed.status === "ready" && equipmentFeed.source === "local_test";
  const selectedReportPayload =
    selectedEquipment.length === 0
      ? {}
      : readEquipmentReportEntryPayload({
          equipment: selectedEquipment,
          form,
          reportDate,
          storage: readBrowserEquipmentDraftStorage(),
        });
  const selectedServerSubmission =
    selectedEquipment.length === 0
      ? undefined
      : completionMap.get(selectedEquipment);
  const selectedSavedPayload = hasEquipmentReportData(selectedReportPayload)
    ? selectedReportPayload
    : (selectedServerSubmission?.payload ?? {});
  const isSelectedEquipmentDirty =
    selectedEquipment.length > 0 &&
    hasEquipmentReportData(selectedSavedPayload) &&
    isEquipmentReportEntryDirty({
      currentPayload: payload,
      form,
      reportPayload: selectedSavedPayload,
    });
  const addEquipmentEntryButtonLabel = isSelectedEquipmentDirty
    ? "Обновить данные"
    : "Внести данные";
  const visibleEquipmentStatus =
    status.length > 0 ? status : equipmentLocalStatus;
  const isVisibleEquipmentStatusError =
    status.length === 0 && equipmentLocalStatusTone === "error";

  useEffect(() => {
    setPayload(
      buildInitialEquipmentFormPayload(form, equipmentOptions),
    );
    setReportDraftVersion((version) => version + 1);
    setEquipmentLocalStatus("");
    setEquipmentLocalStatusTone("info");
  }, [form, equipmentOptions]);

  useEffect(() => {
    if (!isSelectedEquipmentDirty || typeof window === "undefined") {
      return undefined;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isSelectedEquipmentDirty]);

  useEffect(() => {
    let isActive = true;
    let currentController: AbortController | undefined;

    function loadEquipmentFeed(showLoading: boolean) {
      currentController?.abort();
      currentController = new AbortController();

      setEquipmentFeed((current) =>
        !showLoading && current.status === "ready"
          ? current
          : {
              status: "loading",
              message: "Загружаем отметки.",
            },
      );

      requestDispatcherFeed({
        formId: "equipment",
        reportDate: reportDate.length > 0 ? reportDate : undefined,
        limit: 2_000,
        localFallback: true,
        signal: currentController.signal,
      }).then((result) => {
        if (isActive) {
          setEquipmentFeed(result);
        }
      });
    }

    loadEquipmentFeed(true);
    const intervalId = window.setInterval(
      () => loadEquipmentFeed(false),
      10_000,
    );

    return () => {
      isActive = false;
      currentController?.abort();
      window.clearInterval(intervalId);
    };
  }, [refreshVersion, reportDate]);

  useEffect(() => {
    if (
      equipmentFeed.status !== "ready" ||
      selectedEquipment.length === 0 ||
      selectedServerSubmission === undefined
    ) {
      return;
    }

    const storage = readBrowserEquipmentDraftStorage();
    const localReportPayload = readEquipmentReportEntryPayload({
      equipment: selectedEquipment,
      form,
      reportDate,
      storage,
    });
    const draftPayload = readEquipmentDraftPayload({
      equipment: selectedEquipment,
      form,
      reportDate,
      storage,
    });

    if (
      hasEquipmentReportData(localReportPayload) ||
      hasEquipmentReportData(draftPayload)
    ) {
      return;
    }

    setPayload((currentPayload) => {
      if (
        currentPayload.equipment !== selectedEquipment ||
        currentPayload.reportDate !== reportDate
      ) {
        return currentPayload;
      }

      return buildEquipmentFormPayload({
        equipment: selectedEquipment,
        form,
        savedDraft: selectedServerSubmission.payload,
        todayDate: reportDate,
      });
    });
  }, [
    equipmentFeed.status,
    form,
    reportDate,
    selectedEquipment,
    selectedServerSubmission,
  ]);

  useEffect(() => {
    onLeaveGuardChange(
      isSelectedEquipmentDirty ? handleDirtyEquipmentLeave : undefined,
    );

    return () => {
      onLeaveGuardChange(undefined);
    };
  }, [isSelectedEquipmentDirty, onLeaveGuardChange, payload, selectedEquipment]);

  function handleDirtyEquipmentLeave(continueAfterDiscard: () => void) {
    if (!isSelectedEquipmentDirty) {
      return true;
    }

    const storage = readBrowserEquipmentDraftStorage();
    const dirtyEquipment = selectedEquipment;
    const dirtyReportDate = reportDate;
    const dirtyServerSubmission = selectedServerSubmission;

    setEquipmentUnsavedPrompt({
      equipment: dirtyEquipment,
      onDiscard: () => {
        rollbackEquipmentEntryDraft({
          equipment: dirtyEquipment,
          reportDate: dirtyReportDate,
          serverSubmission: dirtyServerSubmission,
          storage,
        });
        setEquipmentUnsavedPrompt(undefined);
        continueAfterDiscard();
      },
    });
    onResetStatus();

    return false;
  }

  function handleEquipmentChange(equipment: string) {
    if (equipment === selectedEquipment) {
      return;
    }

    if (!handleDirtyEquipmentLeave(() => applyEquipmentChange(equipment))) {
      return;
    }

    applyEquipmentChange(equipment);
  }

  function applyEquipmentChange(equipment: string) {
    const storage = readBrowserEquipmentDraftStorage();

    if (equipment.length > 0) {
      writeLastEquipmentOption({
        equipment,
        storage,
      });
    }

    setPayload((currentPayload) => {
      return readEquipmentPayloadForSelection({
        equipment,
        reportDate: currentPayload.reportDate ?? getTodayDateValue(),
        serverSubmission: completionMap.get(equipment),
        storage,
      });
    });
    setEquipmentLocalStatus("");
    setEquipmentLocalStatusTone("info");
    setEquipmentUnsavedPrompt(undefined);
    onResetStatus();
  }

  function handleReportDateChange(value: string) {
    if (value === reportDate) {
      return;
    }

    if (!handleDirtyEquipmentLeave(() => applyReportDateChange(value))) {
      return;
    }

    applyReportDateChange(value);
  }

  function applyReportDateChange(nextReportDate: string) {
    const storage = readBrowserEquipmentDraftStorage();

    setPayload((currentPayload) => {
      const equipment = currentPayload.equipment ?? "";
      const nextCompletionMap = buildEquipmentCompletionMap(
        equipmentSubmissions,
        nextReportDate,
      );

      return readEquipmentPayloadForSelection({
        equipment,
        reportDate: nextReportDate,
        serverSubmission: nextCompletionMap.get(equipment),
        storage,
      });
    });
    setReportDraftVersion((version) => version + 1);
    setEquipmentLocalStatus("");
    setEquipmentLocalStatusTone("info");
    setEquipmentUnsavedPrompt(undefined);
    onResetStatus();
  }

  function showEquipmentLocalStatus(
    message: string,
    tone: EquipmentLocalStatusTone = "info",
  ) {
    setEquipmentLocalStatus(message);
    setEquipmentLocalStatusTone(tone);
  }

  function handleFieldChange(field: DispatcherFormField, value: string) {
    const nextValue = normalizeControlledFieldInput(value, field);

    updateEquipmentPayload(field, nextValue);
  }

  function handleFieldBlur(field: DispatcherFormField) {
    const currentValue = payload[field.name] ?? "";
    const nextValue =
      field.type === "number"
        ? normalizeDecimalNumberForPayload(currentValue) ?? ""
        : field.type === "integer"
          ? normalizeIntegerForPayload(currentValue) ?? ""
          : currentValue;

    updateEquipmentPayload(field, nextValue);
  }

  function updateEquipmentPayload(field: DispatcherFormField, value: string) {
    setPayload((current) => {
      const nextPayload = {
        ...current,
        [field.name]: value,
      };
      const equipment = nextPayload.equipment ?? "";

      if (field.name !== "reportDate" && equipment.length > 0) {
        writeEquipmentDraftPayload({
          equipment,
          form,
          payload: nextPayload,
          reportDate: nextPayload.reportDate ?? reportDate,
          storage: readBrowserEquipmentDraftStorage(),
        });
      }

      return nextPayload;
    });

    onResetStatus();
  }

  function readEquipmentPayloadForSelection({
    equipment,
    reportDate,
    serverSubmission,
    storage,
  }: {
    equipment: string;
    reportDate: string;
    serverSubmission: DispatcherSubmission | undefined;
    storage: DispatcherEquipmentDraftStorage | undefined;
  }) {
    const reportPayload =
      equipment.length === 0
        ? {}
        : readEquipmentReportEntryPayload({
            equipment,
            form,
            reportDate,
            storage,
          });
    const draftPayload =
      equipment.length === 0
        ? {}
        : readEquipmentDraftPayload({
            equipment,
            form,
            reportDate,
            storage,
          });
    const savedReportPayload = hasEquipmentReportData(reportPayload)
      ? reportPayload
      : (serverSubmission?.payload ?? {});
    const savedDraft =
      hasEquipmentReportData(savedReportPayload) &&
      (!hasEquipmentReportData(draftPayload) ||
        !isEquipmentReportEntryDirty({
          currentPayload: draftPayload,
          form,
          reportPayload: savedReportPayload,
        }))
        ? savedReportPayload
        : draftPayload;

    return buildEquipmentFormPayload({
      equipment,
      form,
      savedDraft,
      todayDate: reportDate,
    });
  }

  function rollbackEquipmentEntryDraft({
    equipment,
    reportDate,
    serverSubmission,
    storage,
  }: {
    equipment: string;
    reportDate: string;
    serverSubmission: DispatcherSubmission | undefined;
    storage: DispatcherEquipmentDraftStorage | undefined;
  }) {
    if (equipment.length === 0) {
      return;
    }

    const reportPayload = readEquipmentReportEntryPayload({
      equipment,
      form,
      reportDate,
      storage,
    });
    const savedPayload = hasEquipmentReportData(reportPayload)
      ? reportPayload
      : (serverSubmission?.payload ?? {});

    if (!hasEquipmentReportData(savedPayload)) {
      return;
    }

    writeEquipmentDraftPayload({
      equipment,
      form,
      payload: savedPayload,
      reportDate,
      storage,
    });
    setReportDraftVersion((version) => version + 1);
  }

  function saveEquipmentEntry(entryPayload: DispatcherSubmissionPayload) {
    const equipment = entryPayload.equipment ?? "";

    if (equipment.length === 0) {
      showEquipmentLocalStatus("Выберите оборудование.", "error");
      onResetStatus();
      return false;
    }

    if (!hasEquipmentReportData(entryPayload)) {
      showEquipmentLocalStatus(
        "Заполните данные по выбранному оборудованию.",
        "error",
      );
      onResetStatus();
      return false;
    }

    const validationMessage = validateDispatcherPayloadForSubmit(
      form,
      entryPayload,
    );

    if (validationMessage !== undefined) {
      showEquipmentLocalStatus(validationMessage, "error");
      onResetStatus();
      return false;
    }

    const storage = readBrowserEquipmentDraftStorage();
    const entryReportDate = entryPayload.reportDate ?? reportDate;
    const hadReportEntry =
      hasEquipmentReportData(
        readEquipmentReportEntryPayload({
          equipment,
          form,
          reportDate: entryReportDate,
          storage,
        }),
      ) ||
      buildEquipmentCompletionMap(equipmentSubmissions, entryReportDate).has(
        equipment,
      );

    writeEquipmentDraftPayload({
      equipment,
      form,
      payload: entryPayload,
      reportDate: entryReportDate,
      storage,
    });
    const isWritten = writeEquipmentReportEntryPayload({
      equipment,
      form,
      payload: entryPayload,
      reportDate: entryReportDate,
      storage,
    });

    showEquipmentLocalStatus(
      isWritten
        ? `${equipment}: ${hadReportEntry ? "данные обновлены" : "данные внесены"}.`
        : "Не удалось сохранить. Попробуйте ещё раз.",
      isWritten ? "info" : "error",
    );
    setReportDraftVersion((version) => version + 1);
    onResetStatus();

    return isWritten;
  }

  function handleAddEquipmentEntry() {
    if (saveEquipmentEntry(payload)) {
      setEquipmentUnsavedPrompt(undefined);
    }
  }

  return (
    <>
      {reportDateField === undefined ? (
        <input name="reportDate" type="hidden" value={reportDate} readOnly />
      ) : (
        <div className="equipment-report-settings">
          <label className="equipment-report-date-field">
            <span>{reportDateField.label}</span>
            <input
              name={reportDateField.name}
              type="date"
              required={reportDateField.required}
              value={reportDate}
              onChange={(event) =>
                handleReportDateChange(event.currentTarget.value)
              }
            />
          </label>
        </div>
      )}
      <div className="equipment-progress-panel" aria-label="Отметки оборудования">
        <div className="equipment-progress-header">
          <strong>
            Внесено в отчёт за {formatReportDateForDisplay(reportDate)}:{" "}
            {reportPayloads.length}/{equipmentOptions.length}
          </strong>
          <span>
            Сохранено: {doneCount}/{equipmentOptions.length}
          </span>
        </div>
        {equipmentFeed.status === "loading" ? (
          <LoadingIndicator label={equipmentFeed.message} variant="panel" />
        ) : null}
        {equipmentOptions.length === 0 ? (
          <p className="dispatcher-status-line" role="status">
            Список оборудования пуст. Его ведёт администратор в разделе
            «Учётные записи → Справочники».
          </p>
        ) : null}
        <div className="equipment-status-grid">
          {equipmentOptions.map((equipment) => {
            const submission = completionMap.get(equipment);
            const isComplete = submission !== undefined;
            const isActive = equipment === selectedEquipment;
            const isInReport = reportEquipmentNames.has(equipment);
            const reportEntryPayload = readEquipmentReportEntryPayload({
              equipment,
              form,
              reportDate,
              storage: readBrowserEquipmentDraftStorage(),
            });
            const draftPayload = readEquipmentDraftPayload({
              equipment,
              form,
              reportDate,
              storage: readBrowserEquipmentDraftStorage(),
            });
            const hasDraft = hasEquipmentReportData(draftPayload);
            const isDraft = hasDraft && !isInReport && !isComplete;
            const savedPayload = hasEquipmentReportData(reportEntryPayload)
              ? reportEntryPayload
              : (submission?.payload ?? {});
            const isDirty =
              hasEquipmentReportData(savedPayload) &&
              isEquipmentReportEntryDirty({
                currentPayload: isActive ? payload : draftPayload,
                form,
                reportPayload: savedPayload,
              });

            return (
              <button
                className={[
                  "equipment-status-button",
                  isInReport && !isComplete ? "is-in-report" : "",
                  isComplete ? "is-complete" : "",
                  isDraft ? "is-draft" : "",
                  isDirty ? "is-dirty" : "",
                  isActive ? "is-active" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                type="button"
                aria-pressed={isActive}
                key={equipment}
                onClick={() => handleEquipmentChange(equipment)}
              >
                <span>
                  {equipment}
                  {isDirty ? (
                    <strong
                      aria-label="Есть несохранённые изменения"
                      className="equipment-dirty-mark"
                    >
                      *
                    </strong>
                  ) : null}
                </span>
                <small>
                  {isDirty
                    ? "есть несохранённые правки"
                    : isInReport
                    ? submission === undefined
                      ? "внесено в отчёт"
                      : `в отчёте, сохранено ${formatDateTime(submission.receivedAt)}`
                    : submission !== undefined
                      ? `сохранено ${formatDateTime(submission.receivedAt)}`
                      : hasDraft
                        ? "черновик"
                        : "нет данных"}
                </small>
              </button>
            );
          })}
        </div>
        {equipmentFeed.status === "error" ? (
          <p className="form-status">
            {readShortUserMessage(
              equipmentFeed.message,
              "Не удалось загрузить отметки.",
            )}
          </p>
        ) : null}
        {isLocalEquipmentFeed ? (
          <p className="form-status form-status-local">
            Тестовый режим: отметки только на этом устройстве.
          </p>
        ) : null}
      </div>
      {equipmentUnsavedPrompt !== undefined ? (
        <div
          aria-live="polite"
          className="equipment-unsaved-alert"
          role="status"
        >
          <span>{equipmentUnsavedPrompt.equipment}: правки не сохранены.</span>
          <div className="equipment-unsaved-actions">
            <button
              className="secondary-button secondary-button-danger"
              type="button"
              onClick={equipmentUnsavedPrompt.onDiscard}
            >
              Сбросить
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => setEquipmentUnsavedPrompt(undefined)}
            >
              Остаться
            </button>
          </div>
        </div>
      ) : null}
      <div className="dispatcher-form-fields">
        {equipmentFields.map((field) => (
          <DispatcherControlledFormFieldInput
            field={field}
            key={field.name}
            value={payload[field.name] ?? ""}
            onBlur={handleFieldBlur}
            onChange={
              field.name === "equipment"
                ? handleEquipmentChange
                : (value) => handleFieldChange(field, value)
            }
          />
        ))}
      </div>
      <div className="form-actions">
        <button
          className="secondary-button"
          type="button"
          disabled={isSubmitting}
          onClick={handleAddEquipmentEntry}
        >
          {addEquipmentEntryButtonLabel}
        </button>
        <button
          className="primary-button"
          type="submit"
          disabled={isSubmitting || !isEquipmentReportComplete}
          title={
            isEquipmentReportComplete
              ? "Отправить отчет начальству"
              : `Осталось внести позиций: ${missingReportEquipmentCount}`
          }
        >
          {isSubmitting ? (
            <LoadingIndicator
              label="Отправляем…"
              variant="button"
            />
          ) : "Отправить отчет начальству"}
        </button>
        {visibleEquipmentStatus.length > 0 ? (
          <p
            className={[
              "form-status",
              isVisibleEquipmentStatusError ? "form-status-error" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            role={isVisibleEquipmentStatusError ? "alert" : undefined}
          >
            {visibleEquipmentStatus}
          </p>
        ) : null}
      </div>
    </>
  );
}

function DispatcherControlledFormFieldInput({
  field,
  value,
  onBlur,
  onChange,
}: {
  field: DispatcherFormField;
  value: string;
  onBlur: (field: DispatcherFormField) => void;
  onChange: (value: string) => void;
}) {
  if (field.type === "textarea") {
    return (
      <label className="dispatcher-form-field-large">
        <span>{field.label}</span>
        <textarea
          name={field.name}
          rows={4}
          required={field.required}
          maxLength={readInputMaxLength(field)}
          value={value}
          onBlur={() => onBlur(field)}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      </label>
    );
  }

  if (field.type === "select") {
    return (
      <label>
        <span>{field.label}</span>
        <select
          name={field.name}
          required={field.required}
          value={value}
          onBlur={() => onBlur(field)}
          onChange={(event) => onChange(event.currentTarget.value)}
        >
          <option value="">Не выбрано</option>
          {(field.options ?? []).map((option) => (
            <option value={option} key={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label>
      <span>{field.label}</span>
      <input
        name={field.name}
        type={readInputType(field)}
        inputMode={readInputMode(field)}
        pattern={readInputPattern(field)}
        title={readInputTitle(field)}
        placeholder={readInputPlaceholder(field)}
        maxLength={readInputMaxLength(field)}
        required={field.required}
        value={value}
        onBlur={() => onBlur(field)}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </label>
  );
}

function DispatcherFormFieldInput({
  defaultValue,
  field,
  focusOnMouseDown = false,
  options,
  readOnly = false,
  required,
  onValueChange,
}: {
  defaultValue?: string;
  field: DispatcherFormField;
  focusOnMouseDown?: boolean;
  options?: readonly string[];
  readOnly?: boolean;
  required?: boolean;
  onValueChange?: (value: string) => void;
}) {
  if (field.type === "textarea") {
    return (
      <label className="dispatcher-form-field-large">
        <span>{field.label}</span>
        <textarea
          name={field.name}
          rows={4}
          required={required ?? field.required}
          maxLength={readInputMaxLength(field)}
          onChange={(event) => {
            const nextValue = event.currentTarget.value;
            onValueChange?.(nextValue);
          }}
        />
      </label>
    );
  }

  if (field.type === "select") {
    return (
      <label>
        <span>{field.label}</span>
        <select
          name={field.name}
          required={required ?? field.required}
          defaultValue={defaultValue ?? ""}
          onChange={(event) => {
            const nextValue = event.currentTarget.value;
            onValueChange?.(nextValue);
          }}
        >
          <option value="">Не выбрано</option>
          {(options ?? field.options ?? []).map((option) => (
            <option value={option} key={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === "month") {
    return <DispatcherMonthFieldInput field={field} />;
  }

  return (
    <label>
      <span>{field.label}</span>
      <input
        name={field.name}
        type={readInputType(field)}
        inputMode={readInputMode(field)}
        pattern={readInputPattern(field)}
        title={readInputTitle(field)}
        placeholder={readInputPlaceholder(field)}
        maxLength={readInputMaxLength(field)}
        readOnly={readOnly}
        required={required ?? field.required}
        defaultValue={defaultValue ?? readInputDefaultValue(field)}
        onMouseDown={focusOnMouseDown
          ? (event) => {
              if (
                event.currentTarget.ownerDocument.activeElement !==
                event.currentTarget
              ) {
                event.preventDefault();
                event.currentTarget.focus({ preventScroll: true });
              }
            }
          : undefined}
        onChange={(event) => {
          if (field.type === "number") {
            event.currentTarget.value = normalizeDecimalNumberInput(
              event.currentTarget.value,
            );
          }

          if (field.type === "signed-number") {
            event.currentTarget.value = normalizeSignedDecimalNumberInput(
              event.currentTarget.value,
            );
          }

          if (field.type === "integer") {
            event.currentTarget.value = normalizeIntegerInput(
              event.currentTarget.value,
            );
          }

          const nextValue = event.currentTarget.value;
          onValueChange?.(nextValue);
        }}
        onBlur={(event) => {
          if (field.type === "number") {
            event.currentTarget.value =
              normalizeDecimalNumberForPayload(event.currentTarget.value) ?? "";
          }

          if (field.type === "signed-number") {
            event.currentTarget.value =
              normalizeSignedDecimalNumberForPayload(
                event.currentTarget.value,
              ) ?? "";
          }

          if (field.type === "integer") {
            event.currentTarget.value =
              normalizeIntegerForPayload(event.currentTarget.value) ?? "";
          }

          const nextValue = event.currentTarget.value;
          onValueChange?.(nextValue);
        }}
      />
    </label>
  );
}

function DispatcherMonthFieldInput({ field }: { field: DispatcherFormField }) {
  const [displayValue, setDisplayValue] = useState(() =>
    formatCanonicalMonthForDisplay(getCurrentMonthValue()) ?? "",
  );
  const normalizedValue = normalizeMonthValue(displayValue);
  const canonicalValue = isCanonicalMonthValue(normalizedValue)
    ? normalizedValue
    : "";

  function handleDisplayChange(value: string) {
    setDisplayValue(formatMonthDisplayInput(value));
  }

  function handleDisplayBlur() {
    const formatted = formatCanonicalMonthForDisplay(normalizedValue);

    if (formatted !== undefined) {
      setDisplayValue(formatted);
    }
  }

  function handleMonthStep(offset: number) {
    const baseValue =
      canonicalValue.length > 0 ? canonicalValue : getCurrentMonthValue();

    setDisplayValue(
      formatCanonicalMonthForDisplay(shiftMonthValue(baseValue, offset)) ?? "",
    );
  }

  return (
    <label className="month-input-label">
      <span>{field.label}</span>
      <input name={field.name} type="hidden" value={canonicalValue} readOnly />
      <div className="month-input-control">
        <button
          className="month-step-button"
          type="button"
          aria-label="Предыдущий месяц"
          title="Предыдущий месяц"
          onClick={() => handleMonthStep(-1)}
        >
          {"<"}
        </button>
        <input
          type="text"
          inputMode="numeric"
          pattern={monthDisplayInputPattern}
          title={monthDisplayInputTitle}
          placeholder="06.2026"
          maxLength={7}
          required={field.required}
          value={displayValue}
          onBlur={handleDisplayBlur}
          onChange={(event) => handleDisplayChange(event.currentTarget.value)}
        />
        <button
          className="month-step-button"
          type="button"
          aria-label="Следующий месяц"
          title="Следующий месяц"
          onClick={() => handleMonthStep(1)}
        >
          {">"}
        </button>
      </div>
    </label>
  );
}

export function DispatcherFeedPanel({
  dispatcherFeed,
  dispatcherForms,
  filters,
  onFiltersChange,
  canViewVisitors,
}: {
  dispatcherFeed: DispatcherFeedLoadState;
  dispatcherForms: DispatcherFormsLoadState;
  filters: DispatcherFeedFilterState;
  onFiltersChange: (patch: Partial<DispatcherFeedFilterState>) => void;
  canViewVisitors?: boolean;
}) {
  /**
   * Доработка задачи 77: тумблер «Посетители» скрывает раздел и в самой
   * `Диспетчерской`, а не только блок в `Обзоре` — иначе должность без
   * посетителей (начальник производства) всё равно видела бы их данные,
   * как только получала вкладку `Диспетчерская`. Проп необязательный и
   * скрывает раздел только при явном `false`: рабочее место диспетчера
   * (`business.dispatcher_form`) само вносит визиты и капабилити
   * `business.view_overview_visitors` не имеет.
   */
  const showVisitors = canViewVisitors !== false;
  const activeGroup: DispatcherFeedGroup =
    filters.group === "visitors" && !showVisitors ? "production" : filters.group;
  const submissions =
    dispatcherFeed.status === "ready" ? dispatcherFeed.submissions : [];
  const isLocalTestMode =
    dispatcherFeed.status === "ready" && dispatcherFeed.source === "local_test";
  const selectedDateRange = {
    dateFrom: filters.dateFrom.length > 0 ? filters.dateFrom : undefined,
    dateTo: filters.dateTo.length > 0 ? filters.dateTo : undefined,
  };
  const showAllOpenIncidents =
    activeGroup === "incidents" && filters.incidentView === "all_open";
  const equipmentRows = buildEquipmentSummaryRows(submissions, selectedDateRange);
  const productionTables = filterProductionReportTables(
    dispatcherFeed.status === "ready"
      ? dispatcherFeed.productionReportTables
      : emptyProductionReportTables,
    selectedDateRange,
  );
  const productionTableTotals =
    dispatcherFeed.status === "ready"
      ? dispatcherFeed.productionReportTableTotals
      : emptyProductionReportTableTotals;
  const bankContents =
    dispatcherFeed.status === "ready" ? dispatcherFeed.bankContents : [];
  const incidentRows = showAllOpenIncidents
    ? buildOpenIncidentRows(
        dispatcherFeed.status === "ready" ? dispatcherFeed.openIncidents : [],
      )
    : buildIncidentSummaryRows(submissions, selectedDateRange);
  const visitorRows = buildVisitorVisitRows(submissions, selectedDateRange);
  const productionForm =
    dispatcherForms.status === "ready"
      ? dispatcherForms.forms.find((form) => form.id === "production")
      : undefined;
  const visibleRowCount =
    activeGroup === "equipment"
      ? equipmentRows.length
      : activeGroup === "incidents"
        ? incidentRows.length
        : activeGroup === "visitors"
          ? visitorRows.length
          : undefined;

  function handlePeriodChange(period: DispatcherFeedPeriod) {
    const range = buildDispatcherFeedDateRange(period);

    onFiltersChange({
      period,
      dateFrom: range.dateFrom ?? "",
      dateTo: range.dateTo ?? "",
      incidentView: "period",
    });
  }

  return (
    <section className="dispatcher-live-column" aria-label="Диспетчерская">
      <div className="dispatcher-feed-controls">
        <div className="dispatcher-feed-group-tabs" aria-label="Раздел данных">
          {[
            ["production", "Выработка"],
            ["equipment", "Оборудование"],
            ["incidents", "Инциденты"],
            ...(showVisitors ? [["visitors", "Посетители"]] : []),
          ].map(([group, label]) => (
            <button
              className={`dispatcher-feed-group-button ${
                activeGroup === group ? "is-active" : ""
              }`}
              type="button"
              aria-pressed={activeGroup === group}
              key={group}
              onClick={() =>
                onFiltersChange({ group: group as DispatcherFeedGroup })
              }
            >
              {label}
            </button>
          ))}
        </div>
        <div className="dispatcher-period-picker">
          <div
            className={`dispatcher-period-buttons ${
              activeGroup === "incidents"
                ? "dispatcher-period-buttons-incidents"
                : ""
            }`}
            aria-label="Период данных"
          >
            {dispatcherFeedPeriodOptions.map((option) => (
              <button
                className={`dispatcher-period-button ${
                  filters.period === option.id && !showAllOpenIncidents
                    ? "is-active"
                    : ""
                }`}
                type="button"
                aria-pressed={
                  filters.period === option.id && !showAllOpenIncidents
                }
                key={option.id}
                onClick={() => handlePeriodChange(option.id)}
              >
                {option.label}
              </button>
            ))}
            {activeGroup === "incidents" ? (
              <button
                className={`dispatcher-period-button ${
                  showAllOpenIncidents ? "is-active" : ""
                }`}
                type="button"
                aria-pressed={showAllOpenIncidents}
                onClick={() => onFiltersChange({ incidentView: "all_open" })}
              >
                Все незакрытые
              </button>
            ) : null}
          </div>
          {filters.period === "custom" && !showAllOpenIncidents ? (
            <div className="dispatcher-custom-date-range">
              <label>
                <span>С даты</span>
                <input
                  type="date"
                  value={filters.dateFrom}
                  max={filters.dateTo || undefined}
                  onChange={(event) => {
                    const dateFrom = event.currentTarget.value;
                    onFiltersChange({ dateFrom });
                  }}
                />
              </label>
              <label>
                <span>По дату</span>
                <input
                  type="date"
                  value={filters.dateTo}
                  min={filters.dateFrom || undefined}
                  onChange={(event) => {
                    const dateTo = event.currentTarget.value;
                    onFiltersChange({ dateTo });
                  }}
                />
              </label>
              <small>Без дат показываются данные за всё время.</small>
            </div>
          ) : null}
        </div>
      </div>
      {dispatcherFeed.status === "ready" ? (
        <div className="dispatcher-summary-strip" aria-label="Сводка регистраций">
          {activeGroup === "production" ? null : (
            <span>Строк в таблице: {visibleRowCount}</span>
          )}
          <span>Обновлено: {formatDateTime(dispatcherFeed.receivedAt)}</span>
        </div>
      ) : null}
      {dispatcherFeed.status === "loading" ? (
        <LoadingIndicator label={dispatcherFeed.message} variant="page" />
      ) : null}
      {dispatcherFeed.status === "ready" &&
      dispatcherForms.status === "loading" &&
      activeGroup === "production" ? (
        <LoadingIndicator label={dispatcherForms.message} variant="inline" />
      ) : null}
      {dispatcherForms.status === "error" ? (
        <p className="dispatcher-status-line">
          {readShortUserMessage(
            dispatcherForms.message,
            "Не удалось загрузить формы.",
          )}
        </p>
      ) : null}
      {isLocalTestMode ? (
        <p className="dispatcher-status-line dispatcher-status-line-local">
          Тестовый режим: данные только на этом устройстве.
        </p>
      ) : null}
      {dispatcherFeed.status === "error" ? (
        <p className="dispatcher-status-line">
          {readShortUserMessage(
            dispatcherFeed.message,
            "Не удалось загрузить историю.",
          )}
        </p>
      ) : null}
      {dispatcherFeed.status === "ready" && activeGroup === "production" ? (
        <ProductionReportSummaryTable
          form={productionForm}
          tables={productionTables}
          totals={productionTableTotals}
          monthOverview={dispatcherFeed.productionMonthOverview ?? undefined}
          bankContents={bankContents}
          submissions={submissions}
          section={filters.productionSection}
          onSectionChange={(productionSection) =>
            onFiltersChange({ productionSection })}
        />
      ) : null}
      {dispatcherFeed.status === "ready" && activeGroup === "equipment" ? (
        <EquipmentSummaryTable
          range={selectedDateRange}
          rows={equipmentRows}
          submissions={submissions}
        />
      ) : null}
      {dispatcherFeed.status === "ready" && activeGroup === "incidents" ? (
        <IncidentSummaryTable
          rows={incidentRows}
          showAllOpen={showAllOpenIncidents}
        />
      ) : null}
      {dispatcherFeed.status === "ready" && activeGroup === "visitors" ? (
        <VisitorSummaryTable rows={visitorRows} />
      ) : null}
    </section>
  );
}

const productionReportSectionOptions: readonly {
  id: ProductionReportSection;
  label: string;
}[] = [
  { id: "forming", label: "Формовка" },
  { id: "sorting", label: "Сортировка" },
  { id: "unformed", label: "Неформованная продукция" },
  { id: "chamotte", label: "Цех обжига шамота" },
  { id: "jars", label: "Замеры банок" },
  { id: "granulation", label: "Участок грануляции" },
];

const legacyProductionDetailFields: readonly DispatcherFormField[] = [
  {
    name: "formingPlan",
    label: "Формовка — План (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "formingProductBrands",
    label: "Формовка — Марки изделий (старое поле)",
    type: "text",
    required: false,
  },
  {
    name: "sortingPlan",
    label: "Сортировка — План (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "sortingProductBrands",
    label: "Сортировка — Марки изделий (старое поле)",
    type: "text",
    required: false,
  },
  {
    name: "formingMonth",
    label: "Формовка — Месяц (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "formingDeviation",
    label: "Формовка — Отклонение (старое поле)",
    type: "signed-number",
    required: false,
  },
  {
    name: "sortingMonth",
    label: "Сортировка — Месяц (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "sortingDeviation",
    label: "Сортировка — Отклонение (старое поле)",
    type: "signed-number",
    required: false,
  },
  ...[1, 2, 3, 4].flatMap(
    (rowNumber): DispatcherFormField[] => [
      {
        name: `unformedPlan${rowNumber}`,
        label: `Неформованная продукция — Строка ${rowNumber}, план (старое поле)`,
        type: "number",
        required: false,
      },
      {
        name: `unformedMonth${rowNumber}`,
        label: `Неформованная продукция — Строка ${rowNumber}, месяц (старое поле)`,
        type: "number",
        required: false,
      },
      {
        name: `unformedDeviation${rowNumber}`,
        label: `Неформованная продукция — Строка ${rowNumber}, отклонение (старое поле)`,
        type: "signed-number",
        required: false,
      },
    ],
  ),
  {
    name: "chamottePlan1",
    label: "Цех обжига шамота — План (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "chamotteMonth1",
    label: "Цех обжига шамота — Месяц (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "chamotteDeviation1",
    label: "Цех обжига шамота — Отклонение (старое поле)",
    type: "signed-number",
    required: false,
  },
  {
    name: "granulationRawOutputTons",
    label: "Участок грануляции — Выпуск сырцовой гранулы, тонн (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "granulationFraction1600Day",
    label: "Участок грануляции — Фракция 16/30, сутки (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "granulationFraction1600Month",
    label: "Участок грануляции — Фракция 16/30, месяц (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "granulationSamplesDay",
    label: "Участок грануляции — Фракция 12/18, сутки (старое поле)",
    type: "number",
    required: false,
  },
  {
    name: "granulationSamplesMonth",
    label: "Участок грануляции — Фракция 12/18, месяц (старое поле)",
    type: "number",
    required: false,
  },
  ...[1, 2, 3].map(
    (jarNumber): DispatcherFormField => ({
      name: `jarMeasurement${jarNumber}`,
      label: `Замеры банок — Банка ${jarNumber} (старый замер)`,
      type: "text",
      required: false,
    }),
  ),
];

export function ProductionReportSummaryTable({
  form,
  tables,
  totals,
  monthOverview,
  bankContents,
  submissions,
  section: requestedSection,
  onSectionChange,
}: {
  form: DispatcherFormDefinition | undefined;
  tables: ProductionReportTables;
  totals: ProductionReportTableTotals;
  monthOverview?: ProductionMonthOverview;
  bankContents: readonly DispatcherProductionBankContent[];
  submissions: DispatcherSubmission[];
  section?: ProductionReportSection;
  onSectionChange: (section: ProductionReportSection) => void;
}) {
  const firstAvailableSection = productionReportSectionOptions.find(
    (option) => tables[option.id].length > 0,
  )?.id;
  /**
   * Задача 99: раздел выбирается снаружи, чтобы плитка `Обзора` открывала
   * `Замеры банок`. Пока выбора не было, показывается первый непустой раздел —
   * поэтому пришедшие позже данные сами открывают нужную таблицу.
   */
  const section = requestedSection ?? firstAvailableSection ?? "forming";
  const [formingBrandQuery, setFormingBrandQuery] = useState("");
  const [sortingBrandQuery, setSortingBrandQuery] = useState("");
  const [detailReportId, setDetailReportId] = useState<string>();
  const filteredFormingRows = filterProductionBrandCategoryRows(
    tables.forming,
    formingBrandQuery,
  );
  const filteredSortingRows = filterProductionBrandCategoryRows(
    tables.sorting,
    sortingBrandQuery,
  );
  const selectedRows = (
    section === "forming"
      ? filteredFormingRows
      : section === "sorting"
        ? filteredSortingRows
        : tables[section]
  ) as ProductionReportBaseRow[];
  const detailRow = selectedRows.find(
    (row) => row.reportId === detailReportId,
  );
  const detailSubmission = submissions.find(
    (submission) =>
      submission.formId === "production" && submission.id === detailReportId,
  );

  useEffect(() => {
    if (
      detailReportId !== undefined &&
      !selectedRows.some((row) => row.reportId === detailReportId)
    ) {
      setDetailReportId(undefined);
    }
  }, [detailReportId, selectedRows]);

  useEffect(() => {
    if (detailReportId === undefined) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDetailReportId(undefined);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [detailReportId]);

  if (
    !productionReportSectionOptions.some(
      (option) => tables[option.id].length > 0,
    )
  ) {
    return (
      <p className="dispatcher-status-line">
        Нет отчётов по выработке для выбранного периода.
      </p>
    );
  }

  return (
    <>
      <div
        className="production-dashboard-section-tabs"
        aria-label="Таблицы выработки"
      >
        {productionReportSectionOptions.map((option) => (
          <button
            className={`dispatcher-feed-group-button ${
              section === option.id ? "is-active" : ""
            }`}
            type="button"
            aria-pressed={section === option.id}
            key={option.id}
            onClick={() => onSectionChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {section === "forming" || section === "sorting" ? (
        <label className="production-dashboard-brand-filter">
          <span>Фильтр по марке</span>
          <input
            aria-label="Фильтр по марке"
            type="search"
            value={
              section === "forming" ? formingBrandQuery : sortingBrandQuery
            }
            placeholder="Введите марку"
            onChange={(event) => {
              const query = event.currentTarget.value;

              if (section === "forming") {
                setFormingBrandQuery(query);
              } else {
                setSortingBrandQuery(query);
              }
            }}
          />
        </label>
      ) : null}

      <p className="production-dashboard-row-count">
        Строк в таблице: {selectedRows.length}
      </p>

      {selectedRows.length === 0 ? (
        <p className="dispatcher-status-line">
          Нет данных для выбранной таблицы и периода.
        </p>
      ) : section === "forming" ||
        section === "sorting" ||
        section === "unformed" ||
        section === "chamotte" ? (
        <ProductionBrandDashboardTable
          rows={
            section === "forming"
              ? filteredFormingRows
              : section === "sorting"
                ? filteredSortingRows
                : tables[section]
          }
          totals={
            section === "forming" && formingBrandQuery.trim() !== ""
              ? buildProductionBrandCategoryTotals(filteredFormingRows)
              : section === "sorting" && sortingBrandQuery.trim() !== ""
                ? buildProductionBrandCategoryTotals(filteredSortingRows)
              : totals[section]
          }
          currentMonthPlan={
            // План категории по маркам не распределяется, поэтому при
            // фильтре по марке его в шапке нет, как и в строках.
            (section === "forming" && formingBrandQuery.trim() !== "") ||
            (section === "sorting" && sortingBrandQuery.trim() !== "")
              ? undefined
              : readProductionCurrentMonthPlan(monthOverview, section)
          }
          // Подпись по строкам периода без фильтра по марке: при фильтре
          // накопленного отклонения в строках нет, а начало учёта то же.
          yearDeviationHeading={formatProductionYearDeviationHeading(
            tables[section],
          )}
          formAvailable={form !== undefined}
          onOpen={setDetailReportId}
        />
      ) : section === "jars" ? (
        <ProductionJarDashboardTable
          rows={tables.jars}
          totals={totals.jars}
          bankContents={bankContents}
          formAvailable={form !== undefined}
          onOpen={setDetailReportId}
        />
      ) : (
        <ProductionGranulationDashboardTable
          rows={tables.granulation}
          totals={totals.granulation}
          formAvailable={form !== undefined}
          onOpen={setDetailReportId}
        />
      )}

      {form !== undefined &&
      detailRow !== undefined &&
      detailSubmission !== undefined ? (
        <ProductionReportDetailModal
          form={form}
          row={detailRow}
          submission={detailSubmission}
          onClose={() => setDetailReportId(undefined)}
        />
      ) : null}
    </>
  );
}

type ProductionCurrentMonthPlan = {
  month: string;
  value: number | null;
};

/**
 * Задача 150: план категории на весь текущий месяц для шапки таблицы.
 * Сервер отдаёт `null`, когда экономист план не задал; без поля (локальный
 * тестовый режим) подписи нет вовсе.
 */
function readProductionCurrentMonthPlan(
  overview: ProductionMonthOverview | undefined,
  category: ProductionCategory,
): ProductionCurrentMonthPlan | undefined {
  const value = overview?.[category].monthlyPlan;

  return overview === undefined || value === undefined
    ? undefined
    : { month: overview.month, value };
}

function formatProductionCurrentMonthPlan(plan: ProductionCurrentMonthPlan) {
  const { month } = readProductionPlanMonthParts(plan.month);
  const monthName = productionPlanMonthLabels[month - 1].toLocaleLowerCase(
    "ru-RU",
  );

  return `на ${monthName}: ${
    plan.value === null ? "не задан" : formatNumber(plan.value)
  }`;
}

function ProductionBrandDashboardTable({
  rows,
  totals,
  currentMonthPlan,
  yearDeviationHeading,
  formAvailable,
  onOpen,
}: {
  rows: ProductionBrandCategoryRow[];
  totals: ProductionBrandCategoryTotals;
  currentMonthPlan?: ProductionCurrentMonthPlan;
  yearDeviationHeading: string;
  formAvailable: boolean;
  onOpen: (reportId: string) => void;
}) {
  return (
    <div className="production-dashboard-table-wrap history-table-scroll">
      <ManagedTable tableId="dashboard.brands" className="production-dashboard-table production-dashboard-brand-table">
        <thead>
          <tr className="production-dashboard-totals-row">
            <TableHeader scope="row">Итого:</TableHeader>
            <TableCell>—</TableCell>
            <TableCell>{formatOptionalNumber(totals.dayPlan)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.dayFact)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.monthPlan)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.monthFact)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.deviation)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.yearDeviation)}</TableCell>
          </tr>
          <tr className="production-dashboard-headings-row">
            <TableHeader scope="col">Дата</TableHeader>
            <TableHeader scope="col">Марка</TableHeader>
            <TableHeader scope="col">Сутки, план</TableHeader>
            <TableHeader scope="col">Сутки, факт</TableHeader>
            <TableHeader
              scope="col"
              data-table-column-label="Месяц, план"
            >
              Месяц, план
              {currentMonthPlan === undefined ? null : (
                <>
                  {"\n"}
                  <span className="production-dashboard-month-plan">
                    {formatProductionCurrentMonthPlan(currentMonthPlan)}
                  </span>
                </>
              )}
            </TableHeader>
            <TableHeader scope="col">Месяц, факт</TableHeader>
            <TableHeader scope="col">Разница</TableHeader>
            <TableHeader scope="col">{yearDeviationHeading}</TableHeader>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.reportId}>
              <TableCell>
                <ProductionReportDateButton
                  row={row}
                  formAvailable={formAvailable}
                  onOpen={onOpen}
                />
              </TableCell>
              <TableCell>
                {row.facts.length === 0
                  ? "—"
                  : row.facts.map((fact) => fact.brand).join("; ")}
              </TableCell>
              <TableCell>{formatOptionalNumber(row.dayPlan)}</TableCell>
              <TableCell>{formatOptionalNumber(row.dayFact)}</TableCell>
              <TableCell>{formatOptionalNumber(row.monthPlan)}</TableCell>
              <TableCell>{formatOptionalNumber(row.monthFact)}</TableCell>
              <TableCell>{formatOptionalNumber(row.deviation)}</TableCell>
              <TableCell>{formatOptionalNumber(row.yearDeviation)}</TableCell>
            </tr>
          ))}
        </tbody>
      </ManagedTable>
    </div>
  );
}

function ProductionJarDashboardTable({
  rows,
  totals,
  bankContents,
  formAvailable,
  onOpen,
}: {
  rows: ProductionJarMeasurementRow[];
  totals: ProductionJarMeasurementTotals;
  bankContents: readonly DispatcherProductionBankContent[];
  formAvailable: boolean;
  onOpen: (reportId: string) => void;
}) {
  const materialByBankNumber = new Map<number, string>(
    bankContents.map((content) => [content.bankNumber, content.materialLabel]),
  );
  return (
    <div className="production-dashboard-table-wrap history-table-scroll">
      <ManagedTable tableId="dashboard.banks" className="production-dashboard-table">
        <thead>
          <tr className="production-dashboard-totals-row">
            <TableHeader scope="row">Итого:</TableHeader>
            <TableCell>—</TableCell>
            <TableCell>—</TableCell>
            <TableCell>{formatOptionalNumber(totals.start)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.shipmentStart)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.end)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.shipmentEnd)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.consumption)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.shipmentConsumption)}</TableCell>
          </tr>
          <tr className="production-dashboard-headings-row">
            <TableHeader scope="col">Дата</TableHeader>
            <TableHeader scope="col">Банка</TableHeader>
            <TableHeader scope="col">Содержимое</TableHeader>
            <TableHeader scope="col">Начало по замерам</TableHeader>
            <TableHeader scope="col">Начало по отгрузкам</TableHeader>
            <TableHeader scope="col">Конец по замерам</TableHeader>
            <TableHeader scope="col">Конец по отгрузкам</TableHeader>
            <TableHeader scope="col">Расход по замерам</TableHeader>
            <TableHeader scope="col">Расход по отгрузкам</TableHeader>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.reportId}-${row.jarNumber}`}>
              <TableCell>
                <ProductionReportDateButton
                  row={row}
                  formAvailable={formAvailable}
                  onOpen={onOpen}
                />
              </TableCell>
              <TableCell>{row.jarNumber}</TableCell>
              <TableCell>
                {materialByBankNumber.get(row.jarNumber) ?? "Не назначено"}
              </TableCell>
              <TableCell>{formatOptionalNumber(row.start)}</TableCell>
              <TableCell>{formatOptionalNumber(row.shipmentStart)}</TableCell>
              <TableCell>{formatOptionalNumber(row.end)}</TableCell>
              <TableCell>{formatOptionalNumber(row.shipmentEnd)}</TableCell>
              <TableCell>{formatOptionalNumber(row.consumption)}</TableCell>
              <TableCell>{formatOptionalNumber(row.shipmentConsumption)}</TableCell>
            </tr>
          ))}
        </tbody>
      </ManagedTable>
    </div>
  );
}

function ProductionGranulationDashboardTable({
  rows,
  totals,
  formAvailable,
  onOpen,
}: {
  rows: ProductionGranulationRow[];
  totals: ProductionGranulationTotals;
  formAvailable: boolean;
  onOpen: (reportId: string) => void;
}) {
  return (
    <div className="production-dashboard-table-wrap history-table-scroll">
      <ManagedTable tableId="dashboard.granulation" className="production-dashboard-table production-dashboard-granulation-table">
        <thead>
          <tr className="production-dashboard-totals-row">
            <TableHeader scope="row">Итого:</TableHeader>
            <TableCell>{formatOptionalNumber(totals.platesInOperation)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.millHours)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.fraction1630Day)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.fraction1630Month)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.fraction1218Day)}</TableCell>
            <TableCell>{formatOptionalNumber(totals.fraction1218Month)}</TableCell>
          </tr>
          <tr className="production-dashboard-headings-row">
            <TableHeader scope="col">Дата</TableHeader>
            <TableHeader scope="col">Тарелок в работе</TableHeader>
            <TableHeader scope="col">Мельница, ч</TableHeader>
            <TableHeader scope="col">16/30, сутки</TableHeader>
            <TableHeader scope="col">16/30, месяц</TableHeader>
            <TableHeader scope="col">12/18, сутки</TableHeader>
            <TableHeader scope="col">12/18, месяц</TableHeader>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.reportId}>
              <TableCell>
                <ProductionReportDateButton
                  row={row}
                  formAvailable={formAvailable}
                  onOpen={onOpen}
                />
              </TableCell>
              <TableCell>{formatOptionalNumber(row.platesInOperation)}</TableCell>
              <TableCell>{formatOptionalNumber(row.millHours)}</TableCell>
              <TableCell>{formatOptionalNumber(row.fraction1630Day)}</TableCell>
              <TableCell>{formatOptionalNumber(row.fraction1630Month)}</TableCell>
              <TableCell>{formatOptionalNumber(row.fraction1218Day)}</TableCell>
              <TableCell>{formatOptionalNumber(row.fraction1218Month)}</TableCell>
            </tr>
          ))}
        </tbody>
      </ManagedTable>
    </div>
  );
}

function ProductionReportDateButton({
  row,
  formAvailable,
  onOpen,
}: {
  row: ProductionReportBaseRow;
  formAvailable: boolean;
  onOpen: (reportId: string) => void;
}) {
  return (
    <button
      className="production-detail-trigger"
      type="button"
      aria-haspopup="dialog"
      disabled={!formAvailable}
      title={
        formAvailable
          ? "Открыть полный отчёт"
          : "Форма выработки пока недоступна"
      }
      onClick={() => onOpen(row.reportId)}
    >
      <span className="table-cell-text">{formatReportDateForDisplay(row.reportDate)}</span>
    </button>
  );
}

function ProductionReportDetailModal({
  form,
  row,
  submission,
  onClose,
}: {
  form: DispatcherFormDefinition;
  row: ProductionReportBaseRow;
  submission: DispatcherSubmission;
  onClose: () => void;
}) {
  const currentFieldNames = new Set(form.fields.map((field) => field.name));
  const visibleFields = [
    ...form.fields,
    ...readDynamicProductionDetailFields(submission.payload),
    ...legacyProductionDetailFields.filter(
      (field) => !currentFieldNames.has(field.name),
    ),
  ].filter((field) => {
    const value = submission.payload[field.name]?.trim();

    return field.name !== "reportDate" && value !== undefined && value.length > 0;
  });

  return (
    <div
      className="admin-db-modal-backdrop equipment-detail-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="equipment-detail-modal production-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="production-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="equipment-detail-header">
          <div>
            <strong id="production-detail-title">
              Отчёт по выработке за {formatReportDateForDisplay(row.reportDate)}
            </strong>
            <small>Обновлено: {formatDateTime(row.receivedAt)}</small>
          </div>
          <button className="secondary-button" type="button" onClick={onClose}>
            Закрыть
          </button>
        </div>

        {visibleFields.length === 0 ? (
          <p className="dispatcher-status-line">
            В отчёте нет заполненных показателей.
          </p>
        ) : (
          <div className="production-detail-grid" aria-label="Показатели выработки">
            {visibleFields.map((field) => (
              <div key={field.name}>
                <small>{field.label}</small>
                <strong>
                  {formatProductionFieldValue(
                    field,
                    submission.payload[field.name],
                  )}
                </strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function readDynamicProductionDetailFields(
  payload: DispatcherSubmissionPayload,
): DispatcherFormField[] {
  return Object.keys(payload).flatMap((fieldName) => {
    const match = /^(forming|sorting|unformed|chamotte)(Brand|Fact)([1-9]\d?)$/u.exec(
      fieldName,
    );

    if (match === null || Number(match[3]) > 50) return [];

    const section = productionCategoryLabels[match[1] as ProductionCategory];
    const metric = match[2] === "Brand" ? "Марка" : "Факт";

    return [{
      name: fieldName,
      label: `${section} — ${metric} ${match[3]}`,
      type: match[2] === "Brand" ? "text" as const : "number" as const,
      required: false,
    }];
  });
}

function EquipmentSummaryTable({
  range,
  rows,
  submissions,
}: {
  range: Parameters<typeof buildEquipmentSummaryRows>[1];
  rows: ReturnType<typeof buildEquipmentSummaryRows>;
  submissions: DispatcherSubmission[];
}) {
  const [detailEquipment, setDetailEquipment] = useState<string>();
  const detailSummary =
    detailEquipment === undefined
      ? undefined
      : rows.find((row) => row.equipment === detailEquipment);
  const detailRows =
    detailEquipment === undefined
      ? []
      : buildEquipmentDetailRows(submissions, detailEquipment, range);

  useEffect(() => {
    if (
      detailEquipment !== undefined &&
      !rows.some((row) => row.equipment === detailEquipment)
    ) {
      setDetailEquipment(undefined);
    }
  }, [detailEquipment, rows]);

  useEffect(() => {
    if (detailEquipment === undefined) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDetailEquipment(undefined);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [detailEquipment]);

  if (rows.length === 0) {
    return <p className="dispatcher-status-line">Нет данных по оборудованию.</p>;
  }

  return (
    <>
      <ManagedTable tableId="dispatcher.equipment" variant="grid" className="dispatcher-feed-table history-table-scroll" role="table">
        <div className="dispatcher-feed-row dispatcher-feed-row-equipment dispatcher-feed-head history-table-head" role="row">
          <AriaTableCell role="columnheader">Оборудование</AriaTableCell>
          <AriaTableCell role="columnheader">Выработка</AriaTableCell>
          <AriaTableCell role="columnheader">Простой</AriaTableCell>
          <AriaTableCell role="columnheader">Причины простоя</AriaTableCell>
        </div>
        {rows.map((row) => (
          <div
            className="dispatcher-feed-row dispatcher-feed-row-equipment"
            role="row"
            key={row.equipment}
          >
            <AriaTableCell role="cell">
              <button
                className="equipment-detail-trigger"
                type="button"
                aria-haspopup="dialog"
                onClick={() => setDetailEquipment(row.equipment)}
              >
                {row.equipment}
              </button>
            </AriaTableCell>
            <AriaTableCell role="cell">{formatNumber(row.productionTons)} т</AriaTableCell>
            <AriaTableCell role="cell">{formatNumber(row.downtimeHours)} ч</AriaTableCell>
            <AriaTableCell role="cell">{formatDowntimeReasons(row.downtimeReasons)}</AriaTableCell>
          </div>
        ))}
      </ManagedTable>

      {detailEquipment !== undefined && detailSummary !== undefined ? (
        <EquipmentDetailModal
          equipment={detailEquipment}
          range={range}
          rows={detailRows}
          summary={detailSummary}
          onClose={() => setDetailEquipment(undefined)}
        />
      ) : null}
    </>
  );
}

function EquipmentDetailModal({
  equipment,
  range,
  rows,
  summary,
  onClose,
}: {
  equipment: string;
  range: Parameters<typeof buildEquipmentSummaryRows>[1];
  rows: ReturnType<typeof buildEquipmentDetailRows>;
  summary: ReturnType<typeof buildEquipmentSummaryRows>[number];
  onClose: () => void;
}) {
  return (
    <div
      className="admin-db-modal-backdrop equipment-detail-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="equipment-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="equipment-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="equipment-detail-header">
          <div>
            <strong id="equipment-detail-title">{equipment}</strong>
            <small>{formatEquipmentDetailPeriod(range)}</small>
          </div>
          <button className="secondary-button" type="button" onClick={onClose}>
            Закрыть
          </button>
        </div>

        <div className="equipment-detail-totals" aria-label="Итоги оборудования">
          <span>
            <strong>{formatNumber(summary.productionTons)} т</strong>
            <small>Выработка</small>
          </span>
          <span>
            <strong>{formatNumber(summary.downtimeHours)} ч</strong>
            <small>Простой</small>
          </span>
          <span>
            <strong>{formatDowntimeReasons(summary.downtimeReasons)}</strong>
            <small>Причины</small>
          </span>
        </div>

        {rows.length === 0 ? (
          <p className="dispatcher-status-line">
            Нет дневных строк для выбранного оборудования.
          </p>
        ) : (
          <ManagedTable tableId="dispatcher.equipmentHistory" variant="grid" className="equipment-detail-table history-table-scroll" role="table">
            <div className="equipment-detail-row equipment-detail-head history-table-head" role="row">
              <AriaTableCell role="columnheader">Дата отчета</AriaTableCell>
              <AriaTableCell role="columnheader">Выработка</AriaTableCell>
              <AriaTableCell role="columnheader">Простой</AriaTableCell>
              <AriaTableCell role="columnheader">Причины</AriaTableCell>
              <AriaTableCell role="columnheader">Примечание</AriaTableCell>
              <AriaTableCell role="columnheader">Обновлено</AriaTableCell>
            </div>
            {rows.map((row) => (
              <div className="equipment-detail-row" role="row" key={row.reportDate}>
                <AriaTableCell role="cell">
                  <strong>{formatReportDateForDisplay(row.reportDate)}</strong>
                  {row.submissionCount > 1 ? (
                    <small>{row.submissionCount} записи</small>
                  ) : null}
                </AriaTableCell>
                <AriaTableCell role="cell">{formatNumber(row.productionTons)} т</AriaTableCell>
                <AriaTableCell role="cell">{formatNumber(row.downtimeHours)} ч</AriaTableCell>
                <AriaTableCell role="cell">{formatDowntimeReasons(row.downtimeReasons)}</AriaTableCell>
                <AriaTableCell role="cell">
                  {row.notes.length === 0 ? "Нет" : row.notes.join(" · ")}
                </AriaTableCell>
                <AriaTableCell role="cell">{formatDateTime(row.receivedAt)}</AriaTableCell>
              </div>
            ))}
          </ManagedTable>
        )}
      </section>
    </div>
  );
}

function formatDowntimeReasons(
  reasons: { reason: string; hours: number }[],
) {
  if (reasons.length === 0) {
    return "Нет отмеченных причин";
  }

  return reasons
    .map((item) => `${item.reason}: ${formatNumber(item.hours)} ч`)
    .join(" · ");
}

function formatEquipmentDetailPeriod(
  range: Parameters<typeof buildEquipmentSummaryRows>[1],
) {
  if (range.dateFrom !== undefined && range.dateTo !== undefined) {
    return `Период: ${formatDateOnly(range.dateFrom)} - ${formatDateOnly(range.dateTo)}`;
  }

  if (range.dateFrom !== undefined) {
    return `С даты: ${formatDateOnly(range.dateFrom)}`;
  }

  if (range.dateTo !== undefined) {
    return `По дату: ${formatDateOnly(range.dateTo)}`;
  }

  return "Все доступные даты";
}

function IncidentSummaryTable({
  rows,
  showAllOpen,
}: {
  rows: ReturnType<typeof buildIncidentSummaryRows>;
  showAllOpen: boolean;
}) {
  if (rows.length === 0) {
    return (
      <p className="dispatcher-status-line">
        {showAllOpen
          ? "Незакрытых инцидентов нет."
          : "Нет инцидентов для выбранного периода."}
      </p>
    );
  }

  return (
    <ManagedTable tableId="dispatcher.incidents" variant="grid" className="dispatcher-feed-table history-table-scroll" role="table">
      <div className="dispatcher-feed-row dispatcher-feed-row-incidents dispatcher-feed-head history-table-head" role="row">
        <AriaTableCell role="columnheader">№</AriaTableCell>
        <AriaTableCell role="columnheader">Статус</AriaTableCell>
        <AriaTableCell role="columnheader">Открыт</AriaTableCell>
        <AriaTableCell role="columnheader">Закрыт</AriaTableCell>
        <AriaTableCell role="columnheader">Описание</AriaTableCell>
      </div>
      {rows.map((row) => (
        <div
          className="dispatcher-feed-row dispatcher-feed-row-incidents"
          role="row"
          key={row.incidentNumber}
        >
          <AriaTableCell role="cell">{row.incidentNumber}</AriaTableCell>
          <AriaTableCell role="cell">
            {row.status === "closed" ? "Закрыт" : "Открыт"}
          </AriaTableCell>
          <AriaTableCell role="cell">{row.openedAt}</AriaTableCell>
          <AriaTableCell role="cell">{row.closedAt ?? "Ещё не закрыт"}</AriaTableCell>
          <AriaTableCell role="cell">
            {[row.location, row.incidentType, row.criticality, row.description]
              .filter((value): value is string => value !== undefined)
              .join(" · ")}
          </AriaTableCell>
        </div>
      ))}
    </ManagedTable>
  );
}

function VisitorSummaryTable({ rows }: { rows: ReturnType<typeof buildVisitorVisitRows> }) {
  if (rows.length === 0) {
    return <p className="dispatcher-status-line">Нет входов посетителей за выбранный день.</p>;
  }

  return (
    <ManagedTable tableId="dispatcher.visitors" variant="grid" className="dispatcher-feed-table history-table-scroll" role="table">
      <div className="dispatcher-feed-row dispatcher-feed-row-visitors dispatcher-feed-head history-table-head" role="row">
        <AriaTableCell role="columnheader">Посетитель</AriaTableCell>
        <AriaTableCell role="columnheader">Организация</AriaTableCell>
        <AriaTableCell role="columnheader">Кого посещает</AriaTableCell>
        <AriaTableCell role="columnheader">Вход</AriaTableCell>
        <AriaTableCell role="columnheader">Выход</AriaTableCell>
      </div>
      {rows.map((row) => (
        <div
          className="dispatcher-feed-row dispatcher-feed-row-visitors"
          role="row"
          key={row.entryId}
        >
          <AriaTableCell role="cell">{row.fio}</AriaTableCell>
          <AriaTableCell role="cell">{row.organization ?? "Не указана"}</AriaTableCell>
          <AriaTableCell role="cell">{row.whom ?? "Не указано"}</AriaTableCell>
          <AriaTableCell role="cell">{row.entryAt}</AriaTableCell>
          <AriaTableCell role="cell">{row.exitAt ?? "Время выхода не отмечено"}</AriaTableCell>
        </div>
      ))}
    </ManagedTable>
  );
}

function AdminWorkspace({
  profile,
  activeTab,
  onShowToast,
  onProductionSnapshotSynchronized,
  onSelectAccountView,
  navigationOrder,
  navigationLabels,
  navigationOrderLoadState,
  onNavigationOrderChange,
  onNavigationOrderRetry,
}: {
  profile: ServerUserProfile;
  activeTab: AdminTab;
  onShowToast: ShowToast;
  onProductionSnapshotSynchronized: () => void;
  onSelectAccountView: (account: AdminAccountSummary) => void;
  navigationOrder: AccountNavigationItem[];
  navigationLabels: NavigationLabels;
  navigationOrderLoadState: NavigationOrderLoadState;
  onNavigationOrderChange: (
    order: AccountNavigationItem[],
    labels: NavigationLabels,
  ) => void;
  onNavigationOrderRetry: () => void;
}) {
  if (activeTab === "database") {
    return (
      <AdminDatabaseWorkspace
        profile={profile}
        onShowToast={onShowToast}
        onProductionSnapshotSynchronized={
          onProductionSnapshotSynchronized
        }
      />
    );
  }

  if (activeTab === "accounts") {
    return (
      <AdminAccountsWorkspace
        profile={profile}
        navigationLabels={navigationLabels}
        onShowToast={onShowToast}
      />
    );
  }

  if (activeTab === "navigation") {
    return (
      <NavigationOrderWorkspace
        navigationOrder={navigationOrder}
        navigationLabels={navigationLabels}
        loadState={navigationOrderLoadState}
        onNavigationOrderChange={onNavigationOrderChange}
        onRetry={onNavigationOrderRetry}
        onShowToast={onShowToast}
      />
    );
  }

  if (activeTab === "user_actions") {
    return <UserActionsWorkspace profile={profile} />;
  }

  return (
    <AdminAccountPreviewWorkspace
      currentUserId={profile.userId}
      navigationLabels={navigationLabels}
      onSelectAccountView={onSelectAccountView}
    />
  );
}

function NavigationOrderWorkspace({
  navigationOrder,
  navigationLabels,
  loadState,
  onNavigationOrderChange,
  onRetry,
  onShowToast,
}: {
  navigationOrder: AccountNavigationItem[];
  navigationLabels: NavigationLabels;
  loadState: NavigationOrderLoadState;
  onNavigationOrderChange: (
    order: AccountNavigationItem[],
    labels: NavigationLabels,
  ) => void;
  onRetry: () => void;
  onShowToast: ShowToast;
}) {
  const [draftOrder, setDraftOrder] = useState([...navigationOrder]);
  const [draftLabels, setDraftLabels] = useState<NavigationLabels>({
    ...navigationLabels,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const navigationItemById = new Map(
    [...nonAdminNavigationItems, ...navigationItemsByAccountType.admin].map(
      (item) => [item.id, item],
    ),
  );

  useEffect(() => {
    if (loadState.status === "ready") {
      setDraftOrder([...navigationOrder]);
      setDraftLabels({ ...navigationLabels });
    }
  }, [loadState.status, navigationLabels, navigationOrder]);

  /** Пустое название возвращает разделу имя по умолчанию. */
  function renameItem(id: AccountNavigationItem, label: string) {
    setError("");
    setDraftLabels((current) => ({ ...current, [id]: label }));
  }

  const navigationSaveInFlight = useRef(false);

  function moveItem(from: number, to: number) {
    if (navigationSaveInFlight.current) return;
    const next = [...draftOrder];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setDraftOrder(next);
    void handleSave(next);
  }

  async function handleSave(order = draftOrder) {
    if (navigationSaveInFlight.current) return;
    navigationSaveInFlight.current = true;
    setIsSaving(true);
    setError("");
    const result = await saveNavigationOrder(order, draftLabels);
    navigationSaveInFlight.current = false;
    setIsSaving(false);

    if (result.status === "error") {
      setDraftOrder([...navigationOrder]);
      setError(readShortUserMessage(
        result.message,
        "Не удалось сохранить вкладки.",
      ));
      return;
    }

    setDraftOrder(result.navigationOrder);
    setDraftLabels(result.navigationLabels);
    onNavigationOrderChange(result.navigationOrder, result.navigationLabels);
    onShowToast(
      "Вкладки сохранены",
      "Порядок и названия обновлены для всех пользователей.",
      "success",
    );
  }

  return (
    <section
      aria-label="Порядок вкладок"
      className="admin-workspace admin-navigation-order-workspace"
    >
      <header className="section-heading">
        <div>
          <p className="eyebrow">Администрирование</p>
          <h2>Вкладки</h2>
          <p>
            Настройте общий порядок и названия вкладок в левой панели.
            Пользователь увидит только доступные ему вкладки, но в указанной
            здесь последовательности и с этими названиями. Пустое название
            возвращает разделу имя по умолчанию. Перетаскивайте за точки слева —
            порядок сохраняется после отпускания. Название сохраняется после выхода из поля.
          </p>
        </div>
      </header>

      {loadState.status === "loading" ? (
        <LoadingIndicator label="Загружаем порядок вкладок…" variant="inline" />
      ) : loadState.status === "error" ? (
        <div className="empty-state">
          <p>{loadState.message}</p>
          <button className="secondary-button" type="button" onClick={onRetry}>
            Повторить
          </button>
        </div>
      ) : (
        <>
          <div className="admin-navigation-order-list">
            {draftOrder.map((id, index) => {
              const item = navigationItemById.get(id);
              if (item === undefined) return null;
              return (
                <div className="admin-navigation-order-row" data-reorder-row key={id}>
                  <RowDragHandle label={item.label} disabled={isSaving} onMove={moveItem} />
                  <span className="admin-navigation-order-index">{index + 1}</span>
                  <span className="admin-navigation-order-copy">
                    <label className="admin-navigation-order-rename">
                      <span>Название раздела</span>
                      <input
                        disabled={isSaving}
                        onBlur={() => {
                          if ((draftLabels[id] ?? "") !== (navigationLabels[id] ?? "")) void handleSave();
                        }}
                        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
                        maxLength={navigationLabelMaxLength}
                        placeholder={item.label}
                        value={draftLabels[id] ?? ""}
                        onChange={(event) =>
                          renameItem(id, event.currentTarget.value)}
                      />
                    </label>
                    <small>
                      {id.startsWith("admin.")
                        ? "Административная"
                        : isAssignmentRegistryNavigationItem(id)
                          ? "Права внутри «Поручений», в меню не показывается"
                          : "Рабочая"}
                      {" · "}
                      {item.description}
                      {" · "}
                      {`по умолчанию «${item.label}»`}
                    </small>
                  </span>
                </div>
              );
            })}
          </div>

          <div className="admin-navigation-order-footer">
            {isSaving ? <LoadingIndicator label="Сохраняем вкладки…" variant="inline" /> : null}
            {error.length > 0 ? (
              <p className="form-status is-error">{error}</p>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}

const adminAuditPageLimit = 50;
const adminAuditCategoryOptions: readonly {
  id: "all" | AuditEventCategory;
  label: string;
}[] = [
  { id: "all", label: "Все действия" },
  { id: "authentication", label: "Входы и выходы" },
  { id: "form_submission", label: "Отправки форм" },
  { id: "data_change", label: "Изменения данных" },
  { id: "administration", label: "Административные" },
  { id: "navigation", label: "Просмотры" },
];

function UserActionsWorkspace({
  profile,
  organizationOnly = false,
}: {
  profile: ServerUserProfile;
  organizationOnly?: boolean;
}) {
  const canViewPlatformAudit = hasCapability(profile, "platform.view_audit");
  const canViewAudit =
    canViewPlatformAudit ||
    hasCapability(profile, "business.view_user_actions");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<"all" | AuditEventCategory>("all");
  const [offset, setOffset] = useState(0);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [knownActors, setKnownActors] = useState<UserActivityActor[]>([]);
  const [reportState, setReportState] = useState<AdminAuditLoadState>({
    status: "loading",
    message: "Загружаем действия пользователей.",
  });
  const [isReportLoading, setIsReportLoading] = useState(true);
  const preserveReportOnNextLoadRef = useRef(false);

  useEffect(() => {
    if (!canViewAudit) {
      setIsReportLoading(false);
      setReportState({
        status: "error",
        message: "Просмотр действий пользователей недоступен.",
      });
      return;
    }

    const controller = new AbortController();
    const shouldPreserveReport = preserveReportOnNextLoadRef.current;
    preserveReportOnNextLoadRef.current = false;
    setIsReportLoading(true);
    setReportState((current) =>
      shouldPreserveReport && current.status === "ready"
        ? current
        : {
            status: "loading",
            message: "Загружаем действия пользователей.",
          },
    );

    requestAdminAuditReport({
      actorAccountId: selectedAccountId || undefined,
      category: selectedCategory === "all" ? undefined : selectedCategory,
      limit: adminAuditPageLimit,
      offset,
      organizationOnly,
      showTechnicalDetails: canViewPlatformAudit,
      signal: controller.signal,
    }).then((result) => {
      if (controller.signal.aborted) {
        return;
      }

      setIsReportLoading(false);
      setReportState(result);
      if (result.status === "ready") {
        setKnownActors(result.actors);
      }
    });

    return () => controller.abort();
  }, [
    canViewAudit,
    canViewPlatformAudit,
    organizationOnly,
    selectedAccountId,
    selectedCategory,
    offset,
    refreshVersion,
  ]);

  if (!canViewAudit) {
    return (
      <section className="admin-workspace" aria-label="Действия пользователей">
        <p className="dispatcher-status-line">
          Просмотр действий пользователей недоступен.
        </p>
      </section>
    );
  }

  function startReportQueryLoad() {
    setIsReportLoading(true);
    setReportState({
      status: "loading",
      message: "Загружаем действия пользователей.",
    });
  }

  const report = reportState.status === "ready" ? reportState : undefined;
  const total = report?.summary.total ?? 0;
  const canGoForward = report !== undefined && offset + report.events.length < total;

  return (
    <section
      className="admin-workspace admin-audit-workspace"
      aria-label="Действия пользователей"
    >
      <header className="admin-audit-header">
        <div>
          <span>Отчёт</span>
          <h2>Действия пользователей</h2>
          <p>Входы, формы, изменения, административные действия и просмотры.</p>
        </div>
        <div className="admin-audit-window">
          <strong>Последние 3 месяца</strong>
          <small>{formatAuditEventCount(total)}</small>
        </div>
      </header>

      <div className="admin-audit-filters" aria-label="Фильтры отчёта">
        <label>
          <span>Аккаунт</span>
          <select
            disabled={isReportLoading}
            value={selectedAccountId}
            onChange={(event) => {
              const value = event.currentTarget.value;
              startReportQueryLoad();
              setSelectedAccountId(value);
              setOffset(0);
            }}
          >
            <option value="">
              {canViewPlatformAudit ? "Все аккаунты" : "Все аккаунты бизнеса"}
            </option>
            {knownActors.map((actor) => (
              <option value={actor.accountId} key={actor.accountId}>
                {formatAuditActorOption(actor)}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Тип действия</span>
          <select
            disabled={isReportLoading}
            value={selectedCategory}
            onChange={(event) => {
              const value = event.currentTarget.value as "all" | AuditEventCategory;
              startReportQueryLoad();
              setSelectedCategory(value);
              setOffset(0);
            }}
          >
            {adminAuditCategoryOptions.map((option) => (
              <option value={option.id} key={option.id}>{option.label}</option>
            ))}
          </select>
        </label>

        <button
          className="secondary-button admin-audit-refresh"
          type="button"
          disabled={isReportLoading}
          onClick={() => {
            preserveReportOnNextLoadRef.current = true;
            setIsReportLoading(true);
            setRefreshVersion((version) => version + 1);
          }}
        >
          {isReportLoading && report !== undefined ? (
            <LoadingIndicator
              label="Обновляем…"
              variant="button"
            />
          ) : "Обновить"}
        </button>
      </div>

      {report !== undefined ? (
        <p className="admin-audit-range-note">
          Показаны события с {formatAuditWindowDate(report.window.from)}. Более ранние записи не удаляются.
        </p>
      ) : null}

      {isReportLoading && report === undefined ? (
        <LoadingIndicator
          label="Загружаем действия пользователей."
          variant="page"
        />
      ) : null}
      {reportState.status === "error" ? (
        <p className="dispatcher-status-line">{reportState.message}</p>
      ) : null}
      {report !== undefined && report.events.length === 0 ? (
        <div className="admin-audit-empty">
          <strong>Действий не найдено</strong>
          <span>Измените аккаунт или тип действия.</span>
        </div>
      ) : null}
      {report !== undefined && report.events.length > 0 ? (
        <ManagedTable tableId="admin.audit" variant="grid"
          className="admin-audit-list history-table-scroll"
          role="table"
          aria-label="Журнал действий"
        >
          <div className="admin-audit-row admin-audit-row-head history-table-head" role="row">
            <AriaTableCell role="columnheader">Когда</AriaTableCell>
            <AriaTableCell role="columnheader">Кто</AriaTableCell>
            <AriaTableCell role="columnheader">Что сделал</AriaTableCell>
          </div>
          {report.events.map((event) => (
            <AdminAuditEventRow event={event} key={event.id} />
          ))}
        </ManagedTable>
      ) : null}

      {report !== undefined && (offset > 0 || canGoForward) ? (
        <div className="admin-audit-pagination">
          <button
            className="secondary-button"
            type="button"
            disabled={isReportLoading || offset === 0}
            onClick={() => {
              startReportQueryLoad();
              setOffset((current) => Math.max(0, current - adminAuditPageLimit));
            }}
          >
            Назад
          </button>
          <span>
            {offset + 1}–{Math.min(offset + report.events.length, total)} из {total}
          </span>
          <button
            className="secondary-button"
            type="button"
            disabled={isReportLoading || !canGoForward}
            onClick={() => {
              startReportQueryLoad();
              setOffset((current) => current + adminAuditPageLimit);
            }}
          >
            Дальше
          </button>
        </div>
      ) : null}
    </section>
  );
}

function AdminAuditEventRow({ event }: { event: UserActivityEvent }) {
  return (
    <article className="admin-audit-row" role="row">
      <AriaTableCell as="time" dateTime={event.occurredAt} role="cell">
        {formatAuditOccurredAt(event.occurredAt)}
      </AriaTableCell>
      <AriaTableCell as="div" className="admin-audit-actor" role="cell">
        <strong>{event.actor.displayName}</strong>
        <small>
          {event.actor.positionDisplayName}
          {event.actor.login ? ` · ${event.actor.login}` : ""}
        </small>
      </AriaTableCell>
      <AriaTableCell as="div" className="admin-audit-action" role="cell">
        <span className={`admin-audit-category admin-audit-category-${event.category}`}>
          {readAuditCategoryLabel(event.category)}
        </span>
        <strong>{event.summary}</strong>
        {event.details.length > 0 ? (
          <details>
            <summary>Введённые данные ({event.details.length})</summary>
            <dl>
              {event.details.map((detail, index) => (
                <div key={`${detail.label}-${index}`}>
                  <dt>{detail.label}</dt>
                  <dd>{detail.value}</dd>
                </div>
              ))}
            </dl>
          </details>
        ) : null}
      </AriaTableCell>
    </article>
  );
}

function readAuditCategoryLabel(category: AuditEventCategory) {
  return adminAuditCategoryOptions.find((option) => option.id === category)?.label ?? category;
}

function formatAuditActorOption(actor: UserActivityActor) {
  const status = actor.status === "archived"
    ? " · архив"
    : actor.status === "suspended"
      ? " · вход отключён"
      : "";
  const login = actor.login.length > 0 ? ` · ${actor.login}` : "";

  return `${actor.displayName} — ${actor.positionDisplayName}${login}${status}`;
}

function formatAuditOccurredAt(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatAuditWindowDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function formatAuditEventCount(value: number) {
  const mod100 = value % 100;
  const mod10 = value % 10;
  const suffix = mod100 >= 11 && mod100 <= 14
    ? "событий"
    : mod10 === 1
      ? "событие"
      : mod10 >= 2 && mod10 <= 4
        ? "события"
        : "событий";

  return `${value} ${suffix}`;
}

type AdminAccountPreviewSection = "types" | "accounts" | "navigation";

function AdminAccountPreviewWorkspace({
  currentUserId,
  navigationLabels,
  onSelectAccountView,
}: {
  currentUserId: string;
  navigationLabels: NavigationLabels;
  onSelectAccountView: (account: AdminAccountSummary) => void;
}) {
  const workingNavigationItems = useWorkingNavigationItems();
  const [activeSection, setActiveSection] =
    useState<AdminAccountPreviewSection>("types");
  const [accountsState, setAccountsState] = useState<AdminAccountsLoadState>({
    status: "loading",
    message: "Загружаем учётные записи.",
  });
  const [positionsState, setPositionsState] = useState<AdminPositionsLoadState>({
    status: "loading",
    message: "Загружаем должности.",
  });
  useEffect(() => {
    const controller = new AbortController();
    requestAdminAccounts({ signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setAccountsState(result);
    });
    requestAdminPositions({ signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setPositionsState(result);
    });
    return () => controller.abort();
  }, []);

  // Делегированный «Предпросмотр» открывает только тех, кого разрешит сервер:
  // без защищённых аккаунтов, главного администратора и себя.
  const accounts =
    accountsState.status === "ready"
      ? accountsState.canManageProtectedAccounts
        ? accountsState.accounts
        : accountsState.accounts.filter((account) =>
            !account.isProtected &&
            account.isRootAdmin !== true &&
            account.userId !== currentUserId)
      : [];
  const accountTypePreviews = positionsState.status === "ready"
    ? positionsState.positions.map(buildAdminPreviewAccountForDefinition)
    : positionsState.status === "error"
      ? adminAccountPositionOptions.map(buildAdminPreviewAccountForPosition)
      : [];

  return (
    <section className="admin-workspace" aria-label="Предпросмотр">
      <div
        className="admin-accounts-tabs"
        role="tablist"
        aria-label="Разделы предпросмотра"
      >
        <button
          id="admin-preview-tab-types"
          className={activeSection === "types" ? "is-active" : undefined}
          type="button"
          role="tab"
          aria-selected={activeSection === "types"}
          aria-controls="admin-preview-panel-types"
          onClick={() => setActiveSection("types")}
        >
          Типы аккаунтов
        </button>
        <button
          id="admin-preview-tab-accounts"
          className={activeSection === "accounts" ? "is-active" : undefined}
          type="button"
          role="tab"
          aria-selected={activeSection === "accounts"}
          aria-controls="admin-preview-panel-accounts"
          onClick={() => setActiveSection("accounts")}
        >
          Созданные аккаунты
        </button>
        <button
          id="admin-preview-tab-navigation"
          className={activeSection === "navigation" ? "is-active" : undefined}
          type="button"
          role="tab"
          aria-selected={activeSection === "navigation"}
          aria-controls="admin-preview-panel-navigation"
          onClick={() => setActiveSection("navigation")}
        >
          Вкладки
        </button>
      </div>

      {activeSection === "types" ? (
        <div
          id="admin-preview-panel-types"
          className="admin-accounts-panel"
          role="tabpanel"
          aria-labelledby="admin-preview-tab-types"
        >
          {positionsState.status === "loading" ? (
            <LoadingIndicator label={positionsState.message} variant="panel" />
          ) : null}
          {positionsState.status === "error" ? (
            <p className="dispatcher-status-line">{positionsState.message}</p>
          ) : null}
          <div className="admin-account-switcher" aria-label="Типы аккаунтов">
            {accountTypePreviews.map((account) => (
              <AdminAccountPreviewButton
                account={account}
                isTypePreview
                key={account.accessId}
                onSelectAccountView={onSelectAccountView}
              />
            ))}
          </div>
        </div>
      ) : null}

      {activeSection === "accounts" ? (
        <div
          id="admin-preview-panel-accounts"
          className="admin-accounts-panel"
          role="tabpanel"
          aria-labelledby="admin-preview-tab-accounts"
        >
          {accountsState.status === "loading" ? (
            <LoadingIndicator label={accountsState.message} variant="panel" />
          ) : null}
          {accountsState.status === "error" ? (
            <p className="dispatcher-status-line">{accountsState.message}</p>
          ) : null}
          {accountsState.status === "ready" && accounts.length === 0 ? (
            <p className="dispatcher-status-line">Созданных аккаунтов пока нет.</p>
          ) : null}
          <div className="admin-account-switcher" aria-label="Созданные аккаунты">
            {accounts.map((account) => (
              <AdminAccountPreviewButton
                account={account}
                isTypePreview={false}
                key={account.accessId}
                onSelectAccountView={onSelectAccountView}
              />
            ))}
          </div>
        </div>
      ) : null}

      {activeSection === "navigation" ? (
        <div
          id="admin-preview-panel-navigation"
          className="admin-accounts-panel"
          role="tabpanel"
          aria-labelledby="admin-preview-tab-navigation"
        >
          <div className="admin-account-switcher" aria-label="Вкладки">
            {/* Права реестров поручений — не пункты меню: их просмотр и создание видны в «Поручениях». */}
            {applyNavigationLabels(
              workingNavigationItems,
              navigationLabels,
            ).filter((navigationItem) => !isAssignmentRegistryNavigationItem(navigationItem.id)).map((navigationItem) => (
              <AdminAccountPreviewButton
                account={buildAdminPreviewAccountForNavigationItem(navigationItem)}
                description={navigationItem.description}
                isTypePreview
                key={navigationItem.id}
                onSelectAccountView={onSelectAccountView}
              />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function AdminAccountPreviewButton({
  account,
  description,
  isTypePreview,
  onSelectAccountView,
}: {
  account: AdminAccountSummary;
  description?: string;
  isTypePreview: boolean;
  onSelectAccountView: (account: AdminAccountSummary) => void;
}) {
  const canOpenPreview = account.userStatus === "active" && (isConcretePreviewAccount(account)
    || account.navigationItems.some(item => item.startsWith("business.")));

  return (
    <button
      className="admin-account-button"
      type="button"
      disabled={!canOpenPreview}
      title={
        !canOpenPreview
          ? account.userStatus === "active" ? "У должности нет рабочих вкладок для превью." : "Учётная запись отключена."
          : undefined
      }
      onClick={() => {
        if (canOpenPreview) onSelectAccountView(account);
      }}
    >
      <span>{account.positionDisplayName}</span>
      {description !== undefined ? <small>{description}</small> : null}
      {!isTypePreview ? <strong>{account.userDisplayName}</strong> : null}
      {isTypePreview ? (
        !canOpenPreview ? <small>Без превью</small> : null
      ) : (
        <small>{account.login}</small>
      )}
    </button>
  );
}

function AdminDatabaseWorkspace({
  profile,
  onShowToast,
  onProductionSnapshotSynchronized,
}: {
  profile: ServerUserProfile;
  onShowToast: ShowToast;
  onProductionSnapshotSynchronized: () => void;
}) {
  const canManageDatabase = canManageAnalyticsDatabase(profile);
  const [tablesState, setTablesState] = useState<AdminDatabaseTablesLoadState>({
    status: "loading",
    message: "Запрашиваем таблицы БД.",
  });
  const [rowsState, setRowsState] = useState<AdminDatabaseRowsLoadState>({
    status: "idle",
    message: "Выберите таблицу.",
  });
  const [selectedTableName, setSelectedTableName] = useState("");
  const [rowsOffset, setRowsOffset] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [dateFromFilter, setDateFromFilter] = useState("");
  const [dateToFilter, setDateToFilter] = useState("");
  const [sortValue, setSortValue] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [editor, setEditor] = useState<
    | {
        row: AdminDatabaseRow;
        values: Record<string, AdminDatabaseCellValue>;
      }
    | undefined
  >(undefined);
  const [deleteCandidate, setDeleteCandidate] =
    useState<AdminDatabaseRow | undefined>(undefined);
  const [mergeCandidate, setMergeCandidate] = useState<
    | {
        row: AdminDatabaseRow;
        targetKey: string;
      }
    | undefined
  >(undefined);
  const [clearCandidate, setClearCandidate] =
    useState<AdminDatabaseTable | undefined>(undefined);
  const [mutationStatus, setMutationStatus] = useState("");
  const [isMutating, setIsMutating] = useState(false);

  useEffect(() => {
    if (!canManageDatabase) {
      setTablesState({
        status: "error",
        message: "Серверный профиль не разрешает управление БД.",
        code: "access_denied",
      });
      return;
    }

    const controller = new AbortController();

    setTablesState((current) =>
      current.status === "ready"
        ? current
        : {
            status: "loading",
            message: "Запрашиваем таблицы БД.",
          },
    );

    requestAdminDatabaseTables({
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) {
        setTablesState(result);
      }
    });

    return () => {
      controller.abort();
    };
  }, [canManageDatabase, refreshVersion]);

  useEffect(() => {
    if (tablesState.status !== "ready") {
      return;
    }

    const tables = tablesState.tables;

    if (tables.length === 0) {
      setSelectedTableName("");
      return;
    }

    if (!tables.some((table) => table.name === selectedTableName)) {
      setSelectedTableName(tables[0].name);
    }
  }, [selectedTableName, tablesState]);

  useEffect(() => {
    setRowsOffset(0);
    setSearchInput("");
    setSearchTerm("");
    setSectionFilter("");
    setDateFromFilter("");
    setDateToFilter("");
    setSortValue("");
  }, [selectedTableName]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchTerm(searchInput.trim());
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, [searchInput]);

  useEffect(() => {
    setRowsOffset(0);
  }, [searchTerm, sectionFilter, dateFromFilter, dateToFilter, sortValue]);

  useEffect(() => {
    if (!canManageDatabase || selectedTableName.length === 0) {
      setRowsState({
        status: "idle",
        message: "Выберите таблицу.",
      });
      return;
    }

    const controller = new AbortController();

    setRowsState((current) =>
      current.status === "ready" &&
      current.table.name === selectedTableName &&
      current.offset === rowsOffset
        ? current
        : {
            status: "loading",
            message: "Запрашиваем строки таблицы.",
          },
    );
    setEditor(undefined);
    setDeleteCandidate(undefined);
    setMergeCandidate(undefined);
    setClearCandidate(undefined);

    requestAdminDatabaseRows(selectedTableName, {
      limit: 100,
      offset: rowsOffset,
      search: searchTerm,
      section: sectionFilter,
      dateFrom: dateFromFilter,
      dateTo: dateToFilter,
      sort: sortValue,
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) {
        setRowsState(result);
      }
    });

    return () => {
      controller.abort();
    };
  }, [
    canManageDatabase,
    selectedTableName,
    rowsOffset,
    searchTerm,
    sectionFilter,
    dateFromFilter,
    dateToFilter,
    sortValue,
    refreshVersion,
  ]);

  const tables = tablesState.status === "ready" ? tablesState.tables : [];
  const selectedTable =
    rowsState.status === "ready" ? rowsState.table : undefined;

  function handleStartEdit(row: AdminDatabaseRow) {
    setMutationStatus("");
    setDeleteCandidate(undefined);
    setMergeCandidate(undefined);
    setClearCandidate(undefined);
    setEditor({
      row,
      values: readInitialAdminDatabaseEditorValues(row),
    });
  }

  function handleEditValue(
    columnName: string,
    value: AdminDatabaseCellValue,
  ) {
    setEditor((current) =>
      current === undefined
        ? current
        : {
            ...current,
            values: {
              ...current.values,
              [columnName]: value,
            },
          },
    );
  }

  async function handleSaveEdit() {
    if (editor === undefined || selectedTableName.length === 0) {
      return;
    }

    setIsMutating(true);
    setMutationStatus("Сохраняем строку БД.");

    const result = await updateAdminDatabaseRow(selectedTableName, {
      primaryKey: editor.row.primaryKey,
      values: editor.values,
    });

    setIsMutating(false);

    if (result.status === "ready") {
      setMutationStatus("");
      onShowToast("Сохранено", "Строка БД обновлена.", "success");
      setEditor(undefined);
      setRefreshVersion((version) => version + 1);
      return;
    }

    setMutationStatus(readShortUserMessage(
      result.message,
      "Не удалось сохранить строку БД.",
    ));
  }

  function handleStartDelete(row: AdminDatabaseRow) {
    setMutationStatus("");
    setEditor(undefined);
    setMergeCandidate(undefined);
    setClearCandidate(undefined);
    setDeleteCandidate(row);
  }

  function handleStartClear(table: AdminDatabaseTable) {
    setMutationStatus("");
    setEditor(undefined);
    setDeleteCandidate(undefined);
    setMergeCandidate(undefined);
    setClearCandidate(table);
  }

  async function handleConfirmDelete() {
    if (deleteCandidate === undefined || selectedTableName.length === 0) {
      return;
    }

    setIsMutating(true);
    setMutationStatus("Удаляем строку БД.");

    const result = await deleteAdminDatabaseRow(selectedTableName, {
      primaryKey: deleteCandidate.primaryKey,
    });

    setIsMutating(false);

    if (result.status === "ready") {
      setMutationStatus("");
      onShowToast("Удалено", "Строка БД удалена.", "success");
      setDeleteCandidate(undefined);
      setRefreshVersion((version) => version + 1);
      return;
    }

    setMutationStatus(result.message);
  }

  function handleStartMerge(row: AdminDatabaseRow) {
    setMutationStatus("");
    setEditor(undefined);
    setDeleteCandidate(undefined);
    setClearCandidate(undefined);
    setMergeCandidate({ row, targetKey: "" });
  }

  async function handleConfirmMerge() {
    if (
      mergeCandidate === undefined ||
      selectedTableName.length === 0 ||
      rowsState.status !== "ready"
    ) {
      return;
    }

    const target = rowsState.mergeTargets.find(
      (item) => formatDatabasePrimaryKey(item.primaryKey) === mergeCandidate.targetKey,
    );

    if (target === undefined) {
      setMutationStatus("Выберите целевую марку.");
      return;
    }

    const sourceLabel = mergeCandidate.row.values.label ?? "Марка";
    setIsMutating(true);
    setMutationStatus("Объединяем марки.");

    const result = await mergeAdminDatabaseRows(selectedTableName, {
      sourcePrimaryKey: mergeCandidate.row.primaryKey,
      targetPrimaryKey: target.primaryKey,
    });

    setIsMutating(false);

    if (result.status === "ready") {
      setMutationStatus("");
      onShowToast(
        "Марки объединены",
        `${sourceLabel} → ${target.label}`,
        "success",
      );
      setMergeCandidate(undefined);
      setRowsOffset(0);
      setRefreshVersion((version) => version + 1);
      return;
    }

    setMutationStatus(result.message);
  }

  async function handleConfirmClear() {
    if (clearCandidate === undefined) {
      return;
    }

    setIsMutating(true);
    setMutationStatus("Очищаем раздел БД.");

    const result = await clearAdminDatabaseTable(clearCandidate.name);

    setIsMutating(false);

    if (result.status === "ready") {
      setMutationStatus("");
      onShowToast(
        "Раздел очищен",
        `Удалено записей: ${result.deleted}.`,
        "success",
      );
      setClearCandidate(undefined);
      setRowsOffset(0);
      setRefreshVersion((version) => version + 1);
      return;
    }

    setMutationStatus(result.message);
  }

  if (!canManageDatabase) {
    return (
      <section className="admin-workspace" aria-label="БД">
        <p className="dispatcher-status-line">
          Серверный профиль не разрешает управление БД.
        </p>
      </section>
    );
  }

  return (
    <section className="admin-workspace" aria-label="БД">
      {!isProductionApp ? (
        <AdminProductionSnapshotPanel
          onShowToast={onShowToast}
          onSynchronized={onProductionSnapshotSynchronized}
        />
      ) : null}
      {/* Импорт пишет в диспетчерские записи: без их раздела в этом экземпляре сервер его не отдаёт. */}
      {tablesState.status === "ready" && !tables.some(({ name }) => name === "dispatcher_submissions") ? null : (
        <AdminDispatcherImportPanel
          onShowToast={onShowToast}
          onImported={() => setRefreshVersion((version) => version + 1)}
        />
      )}
      <div className="admin-db-layout">
        <div className="admin-db-sidebar" aria-label="Разделы БД">
          {tablesState.status === "loading" ? (
            <LoadingIndicator label={tablesState.message} variant="panel" />
          ) : null}
          {tablesState.status === "error" ? (
            <p className="dispatcher-status-line">{tablesState.message}</p>
          ) : null}
          {tables.map((table) => (
            <button
              className={`admin-db-table-button ${
                table.name === selectedTableName ? "is-active" : ""
              }`}
              type="button"
              aria-pressed={table.name === selectedTableName}
              key={table.name}
              onClick={() => setSelectedTableName(table.name)}
            >
              <span>{table.label}</span>
              <small>{formatTableRowCount(table.rowCount)}</small>
            </button>
          ))}
        </div>

        <div className="admin-db-main">
          <div className="admin-db-filters">
            <label className="admin-db-search">
              <span>Поиск по всем столбцам</span>
              <input
                maxLength={120}
                placeholder="Например: INC-2026-51, Открытие инцидента, Соколова"
                value={searchInput}
                onChange={(event) => setSearchInput(event.currentTarget.value)}
              />
            </label>
            {selectedTable?.controls.section === undefined ? null : (
              <label>
                <span>{selectedTable.controls.section.label}</span>
                <select
                  value={sectionFilter}
                  onChange={(event) => setSectionFilter(event.currentTarget.value)}
                >
                  <option value="">Все</option>
                  {selectedTable.controls.section.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selectedTable?.controls.eventDate === undefined ? null : (
              <>
                <label>
                  <span>{selectedTable.controls.eventDate.label}: с</span>
                  <input
                    type="date"
                    value={dateFromFilter}
                    onChange={(event) =>
                      setDateFromFilter(event.currentTarget.value)}
                  />
                </label>
                <label>
                  <span>{selectedTable.controls.eventDate.label}: по</span>
                  <input
                    type="date"
                    value={dateToFilter}
                    onChange={(event) =>
                      setDateToFilter(event.currentTarget.value)}
                  />
                </label>
              </>
            )}
            {selectedTable?.controls.sort === undefined ? null : (
              <label>
                <span>{selectedTable.controls.sort.label}</span>
                <select
                  value={sortValue === ""
                    ? selectedTable.controls.sort.options[0]?.value ?? ""
                    : sortValue}
                  onChange={(event) => setSortValue(event.currentTarget.value)}
                >
                  {selectedTable.controls.sort.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <AdminDatabaseRowsTable
            rowsState={rowsState}
            search={searchTerm}
            onEdit={handleStartEdit}
            onMerge={handleStartMerge}
            onDelete={handleStartDelete}
            onClear={handleStartClear}
            onNextPage={() =>
              setRowsOffset((current) =>
                rowsState.status === "ready"
                  ? current + rowsState.limit
                  : current,
              )
            }
            onPreviousPage={() =>
              setRowsOffset((current) =>
                rowsState.status === "ready"
                  ? Math.max(current - rowsState.limit, 0)
                  : current,
              )
            }
          />

          {selectedTable !== undefined && editor !== undefined ? (
            <AdminDatabaseEditorModal
              table={selectedTable}
              editor={editor}
              isMutating={isMutating}
              message={mutationStatus}
              onCancel={() => setEditor(undefined)}
              onSave={handleSaveEdit}
              onValueChange={handleEditValue}
            />
          ) : null}

          {deleteCandidate !== undefined ? (
            <div className="admin-db-danger-panel" role="alert">
              <span>Удалить выбранную запись без возможности восстановления?</span>
              <div className="admin-db-actions">
                <button
                  className="secondary-button"
                  type="button"
                  disabled={isMutating}
                  onClick={() => setDeleteCandidate(undefined)}
                >
                  Отмена
                </button>
                <button
                  className="secondary-button secondary-button-danger"
                  type="button"
                  disabled={isMutating}
                  onClick={handleConfirmDelete}
                >
                  {isMutating ? (
                    <LoadingIndicator
                      label="Удаляем…"
                      variant="button"
                    />
                  ) : "Удалить"}
                </button>
              </div>
            </div>
          ) : null}

          {selectedTable !== undefined &&
          rowsState.status === "ready" &&
          mergeCandidate !== undefined ? (
            <AdminDatabaseMergeModal
              table={selectedTable}
              source={mergeCandidate.row}
              targets={rowsState.mergeTargets}
              targetKey={mergeCandidate.targetKey}
              isMutating={isMutating}
              onCancel={() => setMergeCandidate(undefined)}
              onConfirm={handleConfirmMerge}
              onTargetChange={(targetKey) =>
                setMergeCandidate((current) =>
                  current === undefined ? current : { ...current, targetKey },
                )
              }
            />
          ) : null}

          {clearCandidate !== undefined ? (
            <AdminDatabaseClearModal
              table={clearCandidate}
              isMutating={isMutating}
              onCancel={() => setClearCandidate(undefined)}
              onConfirm={handleConfirmClear}
            />
          ) : null}

          {mutationStatus.length > 0 ? (
            <p className="dispatcher-status-line">{mutationStatus}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function AdminProductionSnapshotPanel({
  onSynchronized,
  onShowToast,
}: {
  onSynchronized: () => void;
  onShowToast: ShowToast;
}) {
  const [status, setStatus] = useState<
    ProductionSnapshotStatusResult | { status: "loading"; message: string }
  >({
    status: "loading",
    message: "Проверяем синхронизацию с production.",
  });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [isSynchronizing, setIsSynchronizing] = useState(false);
  const [mutationStatus, setMutationStatus] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    setStatus({
      status: "loading",
      message: "Проверяем синхронизацию с production.",
    });
    requestProductionSnapshotStatus({ signal: controller.signal }).then(
      (result) => {
        if (!controller.signal.aborted) {
          setStatus(result);
        }
      },
    );

    return () => controller.abort();
  }, [refreshVersion]);

  function handleOpenConfirmation() {
    setConfirmation("");
    setMutationStatus("");
    setIsConfirming(true);
  }

  async function handleSynchronize() {
    if (
      status.status !== "ready" ||
      confirmation !== status.confirmationPhrase
    ) {
      return;
    }

    setIsSynchronizing(true);
    setMutationStatus("Создаём снимок production и заменяем тестовую БД.");

    const result = await replaceTestDatabaseWithProductionSnapshot(
      confirmation,
    );

    setIsSynchronizing(false);

    if (result.status === "error") {
      setMutationStatus(result.message);
      return;
    }

    setMutationStatus("");
    setConfirmation("");
    setIsConfirming(false);
    onShowToast(
      "Тестовая БД обновлена",
      `${result.tableCount} таблиц · ${result.rowCount.toLocaleString("ru-RU")} строк. Активные сессии очищены.`,
      "success",
    );
    onSynchronized();
    setRefreshVersion((version) => version + 1);
  }

  if (status.status === "ready" && status.canReplace === false) {
    return null;
  }

  return (
    <section
      className="admin-production-snapshot"
      aria-labelledby="admin-production-snapshot-title"
    >
      <div className="admin-production-snapshot-heading">
        <div>
          <span>Только тестовая версия</span>
          <strong id="admin-production-snapshot-title">
            Синхронизация с production
          </strong>
          <small>
            Полностью заменяет состояние тестовой БД актуальным снимком.
          </small>
        </div>

        {status.status === "loading" ? (
          <LoadingIndicator label="Проверяем…" variant="button" />
        ) : status.status === "ready" && status.available ? (
          <button
            className="secondary-button secondary-button-danger"
            type="button"
            disabled={status.inProgress || isSynchronizing}
            onClick={handleOpenConfirmation}
          >
            {status.inProgress ? "Синхронизация идёт" : "Заменить тестовую БД"}
          </button>
        ) : (
          <button
            className="secondary-button"
            type="button"
            onClick={() => setRefreshVersion((version) => version + 1)}
          >
            Проверить снова
          </button>
        )}
      </div>

      <p>
        Пользователи, хеши паролей, права, формы, планы, марки и история теста
        будут удалены и заменены данными production. Production остаётся
        неизменной; перенесённые активные сессии будут очищены.
      </p>

      {status.status === "error" ? (
        <p className="dispatcher-status-line">{status.message}</p>
      ) : null}
      {status.status === "ready" && !status.available ? (
        <p className="dispatcher-status-line">
          Сервер ещё не настроен для чтения снимка production.
        </p>
      ) : null}

      {isConfirming && status.status === "ready" ? (
        <div
          className="admin-db-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSynchronizing) {
              setIsConfirming(false);
            }
          }}
        >
          <section
            className="admin-db-editor admin-production-snapshot-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="production-snapshot-confirm-title"
          >
            <div>
              <span className="form-kicker">Необратимое действие</span>
              <h3 id="production-snapshot-confirm-title">
                Полностью заменить тестовую БД?
              </h3>
              <p>
                Замена выполняется одной транзакцией. Если перенос завершится
                ошибкой, сервер целиком откатит её и сохранит прежние данные.
              </p>
            </div>

            <label className="admin-production-snapshot-confirmation">
              <span>Введите фразу подтверждения</span>
              <strong>{status.confirmationPhrase}</strong>
              <input
                autoFocus
                type="text"
                value={confirmation}
                disabled={isSynchronizing}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => setConfirmation(event.currentTarget.value)}
              />
            </label>

            {mutationStatus.length > 0 ? (
              <p className="dispatcher-status-line">{mutationStatus}</p>
            ) : null}

            <div className="admin-db-actions">
              <button
                className="secondary-button"
                type="button"
                disabled={isSynchronizing}
                onClick={() => setIsConfirming(false)}
              >
                Отмена
              </button>
              <button
                className="secondary-button secondary-button-danger"
                type="button"
                disabled={
                  isSynchronizing ||
                  confirmation !== status.confirmationPhrase
                }
                onClick={handleSynchronize}
              >
                {isSynchronizing ? (
                  <LoadingIndicator label="Заменяем…" variant="button" />
                ) : "Заменить полностью"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}

function AdminDispatcherImportPanel({
  onImported,
  onShowToast,
}: {
  onImported: () => void;
  onShowToast: ShowToast;
}) {
  const [spreadsheetUrl, setSpreadsheetUrl] = useState("");
  const [preview, setPreview] =
    useState<AdminDispatcherImportPreviewResponse | undefined>(undefined);
  const [statusMessage, setStatusMessage] = useState("");
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  function handleSourceChange(value: string) {
    setSpreadsheetUrl(value);
    setPreview(undefined);
    setStatusMessage("");
  }

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPreviewing(true);
    setPreview(undefined);
    setStatusMessage("Проверяем таблицу.");

    const result = await previewAdminDispatcherImport({
      spreadsheetUrl,
    });

    setIsPreviewing(false);

    if (result.status === "error") {
      setStatusMessage(result.message);
      return;
    }

    setPreview(result);
    setStatusMessage("Предпросмотр готов. Данные в БД ещё не изменены.");
  }

  async function handleExecuteImport() {
    if (preview === undefined) {
      return;
    }

    setIsImporting(true);
    setStatusMessage("Переносим записи в БД.");

    const result = await executeAdminDispatcherImport({
      spreadsheetUrl,
      previewToken: preview.previewToken,
    });

    setIsImporting(false);

    if (result.status === "error") {
      setStatusMessage(result.message);
      return;
    }

    setPreview(undefined);
    setStatusMessage("");
    onShowToast(
      "Импорт завершён",
      `Импорт завершён: добавлено ${result.inserted}, пропущено ${result.skipped}.`,
      "success",
    );
    onImported();
  }

  return (
    <section className="admin-db-import" aria-labelledby="admin-db-import-title">
      <div className="admin-db-import-heading">
        <div>
          <span>Google Sheets</span>
          <strong id="admin-db-import-title">Импорт диспетчерских таблиц</strong>
        </div>
        <small>Оборудование · Инциденты · Посетители</small>
      </div>

      <form className="admin-db-import-form" onSubmit={handlePreview}>
        <label>
          <span>Ссылка на таблицу</span>
          <input
            type="url"
            required
            placeholder="https://docs.google.com/spreadsheets/d/..."
            value={spreadsheetUrl}
            onChange={(event) => {
              const value = event.currentTarget.value;
              handleSourceChange(value);
            }}
          />
        </label>
        <button
          className="secondary-button"
          type="submit"
          disabled={
            isPreviewing ||
            isImporting ||
            spreadsheetUrl.trim().length === 0
          }
        >
          {isPreviewing ? (
            <LoadingIndicator
              label="Проверяем…"
              variant="button"
            />
          ) : "Проверить таблицу"}
        </button>
      </form>

      {preview !== undefined ? (
        <div className="admin-db-import-preview">
          <div className="admin-db-import-totals">
            <div>
              <span>Всего записей</span>
              <strong>{preview.totalRecords}</strong>
            </div>
            <div>
              <span>Будет добавлено</span>
              <strong>{preview.newRecords}</strong>
            </div>
            <div>
              <span>Уже существует</span>
              <strong>{preview.existingRecords}</strong>
            </div>
            <div>
              <span>Предупреждения</span>
              <strong>{preview.warnings.length}</strong>
            </div>
          </div>

          <div className="admin-db-import-sheets">
            {preview.sheets.map((sheet) => (
              <div key={sheet.sheetName}>
                <strong>{sheet.sheetName}</strong>
                <span>
                  строк: {sheet.sourceRows} · записей: {sheet.importRecords}
                </span>
                {sheet.skippedRows > 0 ? (
                  <small>пропущено строк: {sheet.skippedRows}</small>
                ) : null}
              </div>
            ))}
          </div>

          {preview.warnings.length > 0 ? (
            <details className="admin-db-import-warnings">
              <summary>Показать предупреждения</summary>
              <ul>
                {preview.warnings.slice(0, 20).map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
              {preview.warnings.length > 20 ? (
                <small>Ещё предупреждений: {preview.warnings.length - 20}</small>
              ) : null}
            </details>
          ) : null}

          <div className="admin-db-import-confirm">
            <span>
              Импорт добавит только новые записи. Существующие строки не
              перезаписываются, уведомления не отправляются.
            </span>
            <button
              className="primary-button"
              type="button"
              disabled={isImporting || preview.newRecords === 0}
              onClick={handleExecuteImport}
            >
              {isImporting ? (
                <LoadingIndicator
                  label="Переносим…"
                  variant="button"
                />
              ) : "Перенести в БД"}
            </button>
          </div>
        </div>
      ) : null}

      {statusMessage.length > 0 ? (
        <p className="dispatcher-status-line">{statusMessage}</p>
      ) : null}
    </section>
  );
}

export function AdminDatabaseRowsTable({
  rowsState,
  search,
  onEdit,
  onMerge,
  onDelete,
  onClear,
  onNextPage,
  onPreviousPage,
}: {
  rowsState: AdminDatabaseRowsLoadState;
  search: string;
  onEdit: (row: AdminDatabaseRow) => void;
  onMerge: (row: AdminDatabaseRow) => void;
  onDelete: (row: AdminDatabaseRow) => void;
  onClear: (table: AdminDatabaseTable) => void;
  onNextPage: () => void;
  onPreviousPage: () => void;
}) {
  const [expandedGroups, setExpandedGroups] = useState<readonly string[]>([]);

  if (rowsState.status === "loading") {
    return <LoadingIndicator label={rowsState.message} variant="page" />;
  }

  if (rowsState.status !== "ready") {
    return <p className="dispatcher-status-line">{rowsState.message}</p>;
  }

  if (rowsState.rows.length === 0) {
    return (
      <div className="admin-db-meta">
        <span>{rowsState.table.label}</span>
        <strong>
          {rowsState.offset > 0
            ? "Страницы дальше нет"
            : search.length > 0
            ? "Ничего не найдено"
            : "Строк нет"}
        </strong>
        {rowsState.offset > 0 ? (
          <div className="admin-db-pager">
            <button
              className="secondary-button"
              type="button"
              onClick={onPreviousPage}
            >
              Назад
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  const hasPreviousPage = rowsState.offset > 0;
  const hasNextPage =
    rowsState.rows.length === rowsState.limit &&
    (rowsState.table.rowCount === null ||
      rowsState.offset + rowsState.rows.length < rowsState.table.rowCount);
  const hasActions = hasAdminDatabaseRowActions(rowsState.table);
  const canEdit = rowsState.table.columns.some((column) => column.editable);
  const groups = buildAdminDatabaseRowGroups(rowsState.rows);
  const columnCount = rowsState.table.columns.length + (hasActions ? 1 : 0);

  function toggleGroup(key: string) {
    setExpandedGroups((current) => current.includes(key)
      ? current.filter((item) => item !== key)
      : [...current, key]);
  }

  return (
    <>
      <div className="admin-db-meta">
        <span>{rowsState.table.label}</span>
        <strong>{formatRowsPage(rowsState)}</strong>
        <div className="admin-db-meta-actions">
          {rowsState.table.canClear ? (
            <button
              className="secondary-button secondary-button-danger"
              type="button"
              onClick={() => onClear(rowsState.table)}
            >
              Очистить раздел
            </button>
          ) : null}
          <div className="admin-db-pager">
            <button
              className="secondary-button"
              type="button"
              disabled={!hasPreviousPage}
              onClick={onPreviousPage}
            >
              Назад
            </button>
            <button
              className="secondary-button"
              type="button"
              disabled={!hasNextPage}
              onClick={onNextPage}
            >
              Дальше
            </button>
          </div>
        </div>
      </div>
      <div className="admin-db-table-scroll">
        <ManagedTable tableId="admin.database" columns={[...rowsState.table.columns.map((column) => `field.${rowsState.table.name}.${column.name}` as const), ...(hasActions ? ["actions" as const] : [])]} className="admin-db-data-table">
          <thead>
            <tr>
              {rowsState.table.columns.map((column) => (
                <TableHeader
                  className={readDatabaseCellClassName(column)}
                  scope="col"
                  key={column.name}
                >
                  {column.label}
                </TableHeader>
              ))}
              {hasActions ? (
                <TableHeader className="admin-db-actions-column" scope="col">
                  Действия
                </TableHeader>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {groups.flatMap((group) => {
              const isGrouped = group.key !== undefined && group.rows.length > 1;
              const isExpanded = group.key !== undefined &&
                expandedGroups.includes(group.key);

              return [
                ...(isGrouped
                  ? [(
                      <tr className="admin-db-group-row" key={`group-${group.key}`}>
                        <TableCell colSpan={columnCount}>
                          <button
                            aria-expanded={isExpanded}
                            className="admin-db-group-toggle"
                            type="button"
                            onClick={() => toggleGroup(group.key!)}
                          >
                            <span aria-hidden="true">
                              {isExpanded ? "▾" : "▸"}
                            </span>
                            <strong>{group.label}</strong>
                            <small>{`${group.rows.length} записей`}</small>
                          </button>
                        </TableCell>
                      </tr>
                    )]
                  : []),
                ...(isGrouped && !isExpanded ? [] : group.rows.map((row) => (
                  <tr
                    className={isGrouped ? "admin-db-group-member" : undefined}
                    key={formatPrimaryKey(row)}
                  >
                    {rowsState.table.columns.map((column) => (
                      <TableCell
                        className={readDatabaseCellClassName(column)}
                        title={row.values[column.name] ?? "NULL"}
                        key={column.name}
                      >
                        {formatAdminDatabaseCellValue(
                          row.values[column.name],
                          column.format,
                        )}
                      </TableCell>
                    ))}
                    {hasActions ? (
                      <TableCell className="admin-db-actions-column">
                        <div className="admin-db-actions">
                          {canEdit ? (
                            <button
                              className="secondary-button"
                              type="button"
                              onClick={() => onEdit(row)}
                            >
                              Править
                            </button>
                          ) : null}
                          {rowsState.table.canMerge ? (
                            <button
                              className="secondary-button"
                              type="button"
                              disabled={rowsState.mergeTargets.length < 2}
                              onClick={() => onMerge(row)}
                            >
                              Слить
                            </button>
                          ) : null}
                          {rowsState.table.canDelete ? (
                            <button
                              className="secondary-button secondary-button-danger"
                              type="button"
                              onClick={() => onDelete(row)}
                            >
                              Удалить
                            </button>
                          ) : null}
                        </div>
                      </TableCell>
                    ) : null}
                  </tr>
                ))),
              ];
            })}
          </tbody>
        </ManagedTable>
      </div>
    </>
  );
}

/**
 * Строки одной отправки собираются в группу по server-owned ключу, порядок
 * групп — по первому появлению, поэтому глобальная сортировка по дате события
 * сохраняется. Записи без ключа остаются самостоятельными строками.
 */
function buildAdminDatabaseRowGroups(rows: readonly AdminDatabaseRow[]) {
  const groups: Array<{
    key?: string;
    label: string;
    rows: AdminDatabaseRow[];
  }> = [];
  const groupByKey = new Map<string, (typeof groups)[number]>();

  for (const row of rows) {
    if (row.group === undefined) {
      groups.push({ label: "", rows: [row] });
      continue;
    }

    const existing = groupByKey.get(row.group.key);

    if (existing === undefined) {
      const group = {
        key: row.group.key,
        label: row.group.label,
        rows: [row],
      };
      groupByKey.set(row.group.key, group);
      groups.push(group);
      continue;
    }

    existing.rows.push(row);
  }

  return groups;
}

function AdminDatabaseMergeModal({
  table,
  source,
  targets,
  targetKey,
  isMutating,
  onCancel,
  onConfirm,
  onTargetChange,
}: {
  table: AdminDatabaseTable;
  source: AdminDatabaseRow;
  targets: AdminDatabaseMergeTarget[];
  targetKey: string;
  isMutating: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onTargetChange: (targetKey: string) => void;
}) {
  const sourceKey = formatDatabasePrimaryKey(source.primaryKey);
  const availableTargets = targets.filter(
    (target) => formatDatabasePrimaryKey(target.primaryKey) !== sourceKey,
  );
  const sourceLabel = source.values.label ?? "Выбранная марка";
  const titleId = "admin-db-merge-title";

  return (
    <div
      className="admin-db-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isMutating) {
          onCancel();
        }
      }}
    >
      <section
        aria-labelledby={titleId}
        aria-modal="true"
        className="admin-db-editor admin-db-clear-dialog"
        role="dialog"
      >
        <div className="admin-db-clear-copy">
          <span>Слияние марок</span>
          <strong id={titleId}>Куда перенести «{sourceLabel}»?</strong>
          <p>
            Все сохранённые факты исходной марки перейдут к выбранной марке из раздела
            «{table.label}». Исходная марка исчезнет из справочника. Прошлая история аудита
            не переписывается, слияние будет записано отдельно.
          </p>
        </div>
        <div className="admin-db-editor-field">
          <label htmlFor="admin-db-merge-target">Целевая марка</label>
          <select
            id="admin-db-merge-target"
            value={targetKey}
            disabled={isMutating}
            onChange={(event) => {
              const nextTargetKey = event.currentTarget.value;
              onTargetChange(nextTargetKey);
            }}
          >
            <option value="">Выберите существующую марку</option>
            {availableTargets.map((target) => {
              const key = formatDatabasePrimaryKey(target.primaryKey);
              return (
                <option value={key} key={key}>
                  {target.label}
                </option>
              );
            })}
          </select>
        </div>
        <div className="admin-db-actions">
          <button
            className="secondary-button"
            type="button"
            disabled={isMutating}
            onClick={onCancel}
          >
            Отмена
          </button>
          <button
            className="primary-button"
            type="button"
            disabled={isMutating || targetKey.length === 0}
            onClick={onConfirm}
          >
            {isMutating ? (
              <LoadingIndicator
                label="Объединяем…"
                variant="button"
              />
            ) : "Слить марки"}
          </button>
        </div>
      </section>
    </div>
  );
}

function AdminDatabaseClearModal({
  table,
  isMutating,
  onCancel,
  onConfirm,
}: {
  table: AdminDatabaseTable;
  isMutating: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const titleId = "admin-db-clear-title";

  return (
    <div
      className="admin-db-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isMutating) {
          onCancel();
        }
      }}
    >
      <section
        aria-labelledby={titleId}
        aria-modal="true"
        className="admin-db-editor admin-db-clear-dialog"
        role="dialog"
      >
        <div className="admin-db-clear-copy">
          <span>Необратимое действие</span>
          <strong id={titleId}>Очистить раздел «{table.label}»?</strong>
          <p>
            Будут удалены все записи этого раздела — {formatTableRowCount(table.rowCount)}.
            Другие разделы БД не изменятся.
          </p>
        </div>
        <div className="admin-db-actions">
          <button
            className="secondary-button"
            type="button"
            disabled={isMutating}
            onClick={onCancel}
          >
            Отмена
          </button>
          <button
            className="secondary-button secondary-button-danger"
            type="button"
            disabled={isMutating}
            onClick={onConfirm}
          >
            {isMutating ? (
              <LoadingIndicator
                label="Очищаем…"
                variant="button"
              />
            ) : "Удалить все записи"}
          </button>
        </div>
      </section>
    </div>
  );
}

function AdminDatabaseEditorModal({
  table,
  editor,
  isMutating,
  message,
  onCancel,
  onSave,
  onValueChange,
}: {
  table: AdminDatabaseTable;
  editor: {
    row: AdminDatabaseRow;
    values: Record<string, AdminDatabaseCellValue>;
  };
  isMutating: boolean;
  /** Причина отказа показывается здесь: страница под модалкой не видна. */
  message: string;
  onCancel: () => void;
  onSave: () => void;
  onValueChange: (columnName: string, value: AdminDatabaseCellValue) => void;
}) {
  const editableFields = editor.row.editorFields;
  const hasMissingRequiredValue = editableFields.some(
    (field) =>
      field.required &&
      (editor.values[field.name] ?? "").trim().length === 0,
  );
  const editorTitleId = "admin-db-editor-title";

  return (
    <div
      className="admin-db-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isMutating) {
          onCancel();
        }
      }}
    >
      <section
        aria-labelledby={editorTitleId}
        aria-modal="true"
        className="admin-db-editor"
        role="dialog"
      >
        <div className="admin-db-editor-header">
          <div>
            <span id={editorTitleId}>Изменить данные</span>
            <strong>{table.label}</strong>
          </div>
          <div className="admin-db-actions">
            <button
              className="secondary-button"
              type="button"
              disabled={isMutating}
              onClick={onCancel}
            >
              Отмена
            </button>
            <button
              className="primary-button"
              type="button"
              disabled={
                isMutating ||
                editableFields.length === 0 ||
                hasMissingRequiredValue
              }
              onClick={onSave}
            >
              {isMutating ? (
                <LoadingIndicator
                  label="Сохраняем…"
                  variant="button"
                />
              ) : "Сохранить"}
            </button>
          </div>
        </div>
        {message.length === 0 ? null : (
          <p className="form-message is-error" role="alert">{message}</p>
        )}
        <div className="admin-db-editor-grid">
          {editableFields.map((field) => {
            const value = editor.values[field.name] ?? "";
            const inputId = `admin-db-editor-${field.name.replace(/[^a-z0-9_-]/gi, "-")}`;

            return (
              <div className="admin-db-editor-field" key={field.name}>
                <label htmlFor={inputId}>
                  <span>
                    {field.label}
                    {field.required ? <em>Обязательно</em> : null}
                  </span>
                </label>
                {field.inputType === "production_brand" ? (
                  <ProductBrandPicker
                    ariaLabel={field.label}
                    disabled={isMutating}
                    id={inputId}
                    labels={field.options.map((option) => option.value)}
                    name={field.name}
                    value={value}
                    onChange={(nextValue) =>
                      onValueChange(field.name, nextValue)
                    }
                  />
                ) : field.inputType === "textarea" ? (
                  <textarea
                    id={inputId}
                    rows={5}
                    required={field.required}
                    value={value}
                    onChange={(event) =>
                      onValueChange(field.name, event.currentTarget.value)
                    }
                  />
                ) : field.inputType === "select" ? (
                  <select
                    id={inputId}
                    required={field.required}
                    value={value}
                    onChange={(event) =>
                      onValueChange(field.name, event.currentTarget.value)
                    }
                  >
                    {!field.required ? <option value="">Не выбрано</option> : null}
                    {field.options.map((option) => (
                      <option value={option.value} key={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={inputId}
                    type={field.inputType}
                    required={field.required}
                    step={field.inputType === "number" ? "any" : undefined}
                    value={value}
                    onChange={(event) =>
                      onValueChange(field.name, event.currentTarget.value)
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

type AdminAccountFormState = {
  login: string;
  password: string;
  displayName: string;
  positions: AccountPosition[];
};

type AdminAccountsSection = "accounts" | "positions" | "notifications" | "references";

type AdminPasswordResetFormState = {
  login: string;
  password: string;
};

const emptyAdminAccountForm: AdminAccountFormState = {
  login: "",
  password: "",
  displayName: "",
  positions: ["worker"],
};

type AdminAccountPositionPickerProps = {
  id?: string;
  disabled?: boolean;
  ariaLabel?: string;
  title?: string;
  fallbackLabel?: string;
  positions: AdminPositionSummary[];
  selectedPositions: AccountPosition[];
  canAssignAdminNavigation: boolean;
  onChange: (positions: AccountPosition[]) => void;
};

function AdminAccountPositionPicker({
  id,
  disabled = false,
  ariaLabel,
  title,
  fallbackLabel,
  positions,
  selectedPositions,
  canAssignAdminNavigation,
  onChange,
}: AdminAccountPositionPickerProps) {
  const generatedId = useId();
  const optionsId = id ?? `admin-account-position-picker-${generatedId}`;
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  }>();

  useLayoutEffect(() => {
    if (!isOpen || triggerRef.current === null) {
      return;
    }

    const updateMenuPosition = () => {
      const trigger = triggerRef.current;
      if (trigger === null) {
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const viewportPadding = 8;
      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
      const spaceAbove = rect.top - viewportPadding;
      const openBelow = spaceBelow >= 180 || spaceBelow >= spaceAbove;
      const maxHeight = Math.min(
        420,
        Math.max(160, openBelow ? spaceBelow : spaceAbove),
      );
      const top = openBelow
        ? rect.bottom + 4
        : Math.max(viewportPadding, rect.top - maxHeight - 4);

      setMenuPosition({
        top,
        left: rect.left,
        width: rect.width,
        maxHeight,
      });
    };

    updateMenuPosition();
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        (pickerRef.current?.contains(target) || optionsRef.current?.contains(target))
      ) {
        return;
      }
      setIsOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
    };
  }, [isOpen]);

  const selectedSet = new Set(selectedPositions);
  const selectedLabels = positions
    .filter((position) => selectedSet.has(position.id))
    .map((position) => position.displayName);
  const primaryLabel = selectedLabels[0] ?? (selectedPositions.length > 0 ? fallbackLabel : undefined);
  const summary = primaryLabel === undefined
    ? "Выберите должности"
    : selectedSet.size > 1
      ? `${primaryLabel} + ${selectedSet.size - 1}`
      : primaryLabel;

  function togglePosition(positionId: AccountPosition) {
    const nextPositions = selectedSet.has(positionId)
      ? selectedPositions.filter((selectedPosition) => selectedPosition !== positionId)
      : [...selectedPositions, positionId];
    onChange(nextPositions);
  }

  const options = disabled || !isOpen || menuPosition === undefined
    ? null
    : createPortal(
        <div
          ref={optionsRef}
          aria-label="Варианты должностей"
          className="admin-account-position-picker-options"
          id={optionsId}
          role="listbox"
          aria-multiselectable="true"
          style={{
            top: menuPosition.top,
            left: menuPosition.left,
            maxHeight: menuPosition.maxHeight,
            width: menuPosition.width,
          }}
        >
          {positions.map((position) => {
            const isDisabled =
              disabled || position.accountType === "admin" ||
              (!canAssignAdminNavigation && position.hasAdminRights);
            return (
              <label
                className="admin-account-position-picker-option"
                key={position.id}
              >
                <input
                  type="checkbox"
                  checked={selectedSet.has(position.id)}
                  disabled={isDisabled}
                  onChange={() => togglePosition(position.id)}
                />
                <span
                  aria-hidden="true"
                  className="admin-account-position-picker-checkbox"
                />
                <strong>{position.displayName}</strong>
              </label>
            );
          })}
        </div>,
        document.body,
      );

  return (
    <div
      ref={pickerRef}
      className="admin-account-position-picker"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        aria-controls={optionsId}
        aria-label={ariaLabel}
        title={title}
        disabled={disabled}
        aria-expanded={!disabled && isOpen}
        aria-haspopup="listbox"
        className="admin-account-position-picker-trigger"
        type="button"
        onClick={() => setIsOpen((open) => !open)}
      >
        <div className="admin-account-position-picker-summary" title={selectedLabels.join(", ")}>
          {summary}
        </div>
        <i aria-hidden="true" className="admin-account-position-picker-arrow" />
      </button>
      {options}
    </div>
  );
}

type AdminPositionFormState = {
  assignmentInboxAccess: AssignmentInboxAccess;
  id?: string;
  displayName: string;
  navigationItems: AccountNavigationItem[];
  directorAssignmentAccess: DirectorAssignmentAccess;
  boardAssignmentAccess: BoardAssignmentAccess;
  railwayWagonAccess: RailwayWagonAccess;
  productWarehouseAccess: ProductWarehouseAccess;
  collegiumInitiativeAccess: CollegiumInitiativeAccess;
  managerInitiativeAccess: CollegiumInitiativeAccess;
  showOverviewVisitors: boolean;
  /** Админские разделы; меняет только главный администратор отдельным запросом. */
  adminNavigationItems: AccountNavigationItem[];
};

// Новая должность стартует только с «Настройками»: остальные вкладки и уровни
// администратор включает явно, чтобы не выдать лишний доступ по умолчанию.
const emptyAdminPositionForm: AdminPositionFormState = {
  assignmentInboxAccess: "none",
  displayName: "",
  navigationItems: ["business.settings"],
  directorAssignmentAccess: "none",
  boardAssignmentAccess: "none",
  railwayWagonAccess: "none",
  productWarehouseAccess: "none",
  collegiumInitiativeAccess: "none",
  managerInitiativeAccess: "none",
  showOverviewVisitors: false,
  adminNavigationItems: [],
};

// Доступы формы без названия: их же использует копирование в новую должность.
// Админские разделы копирует и сохраняет только главный администратор.
function readPositionFormAccess(
  position: AdminPositionSummary,
): Omit<AdminPositionFormState, "id" | "displayName"> {
  return {
    navigationItems: position.navigationItems.filter((id) =>
      nonAdminNavigationItems.some((item) => item.id === id),
    ),
    assignmentInboxAccess: position.assignmentInboxAccess,
    // Уровень реестра ГД сервер хранит в правах должности и читает оттуда же.
    directorAssignmentAccess: readDirectorAssignmentAccess(position.capabilities, position.navigationItems),
    boardAssignmentAccess: position.boardAssignmentAccess,
    railwayWagonAccess: position.railwayWagonAccess,
    productWarehouseAccess: readPositionProductWarehouseAccess(position),
    collegiumInitiativeAccess: position.collegiumInitiativeAccess,
    managerInitiativeAccess: position.managerInitiativeAccess,
    showOverviewVisitors: position.showOverviewVisitors,
    adminNavigationItems: [...(position.adminNavigationItems ?? [])],
  };
}

/** Роли «Оперативного склада»; без поля в ответе — по наличию вкладки. */
function readPositionProductWarehouseAccess(position: AdminPositionSummary): ProductWarehouseAccess {
  return position.productWarehouseAccess ??
    (position.navigationItems.includes("business.product_warehouse") ? "view" : "none");
}

/** Одинаковые наборы разделов без учёта порядка. */
function hasSameNavigationItems(
  left: readonly AccountNavigationItem[],
  right: readonly AccountNavigationItem[],
) {
  return left.length === right.length && left.every((item) => right.includes(item));
}

const adminAccountPositionOptions: AccountPosition[] = [
  "administrator",
  "business_owner",
  "board_chair",
  "board_member",
  "general_director",
  "economist",
  "laboratory_assistant",
  "worker",
  "dispatcher",
];

const accountTypeByPosition: Record<AccountPosition, AccountType> = {
  administrator: "admin",
  business_owner: "business_owner",
  board_chair: "business_owner",
  board_member: "business_owner",
  general_director: "business_owner",
  economist: "business_owner",
  laboratory_assistant: "business_owner",
  worker: "worker",
  dispatcher: "dispatcher",
};

function getNavigationOptionsForPosition(
  position: AccountPosition,
  navigationLabels: NavigationLabels = {},
) {
  return applyNavigationLabels(
    accountTypeByPosition[position] === "admin"
      ? navigationItemsByAccountType.admin
      : nonAdminNavigationItems,
    navigationLabels,
  );
}

function formatNavigationItemLabel(item: NavigationItem) {
  return `${item.label} (${item.description})`;
}

function formatPositionNavigationItem(
  position: AdminPositionSummary,
  navigationItemId: AccountNavigationItem,
  navigationLabels: NavigationLabels = {},
) {
  const label = applyNavigationLabels(
    [...navigationItemsByAccountType.admin, ...nonAdminNavigationItems],
    navigationLabels,
  ).find(({ id }) => id === navigationItemId)?.label ?? navigationItemId;

  if (navigationItemId === "business.assignments") {
    return `${label} — ${formatAssignmentInboxAccess(position.assignmentInboxAccess)}`;
  }

  // У вкладки с уровнями подпись показывает и вкладку, и уровень: сама вкладка
  // без уровня ничего не говорит о том, что должность может внутри неё делать.
  if (navigationItemId === assignmentRegistries.director.navigationItem) {
    const access = readDirectorAssignmentAccess(position.capabilities, position.navigationItems);
    const level = directorAssignmentAccessOptions.find(({ id }) => id === access)?.label;
    return level === undefined ? label : `${label} — ${level}`;
  }

  if (navigationItemId === "business.board_assignments") {
    const level = boardAssignmentAccessOptions.find(
      ({ id }) => id === position.boardAssignmentAccess,
    )?.label;
    return level === undefined ? label : `${label} — ${level}`;
  }

  if (navigationItemId === "business.railway_wagons") {
    return `${label} — ${formatRailwayWagonAccess(position.railwayWagonAccess)}`;
  }

  if (navigationItemId === "business.product_warehouse") {
    return `${label} — ${formatProductWarehouseAccess(readPositionProductWarehouseAccess(position))}`;
  }

  const initiativeContour = readInitiativeContourByNavigationItem(navigationItemId);
  if (initiativeContour !== undefined) {
    const level = collegiumInitiativeAccessOptions.find(
      ({ id }) => id === position[initiativeContour.positionAccessField],
    )?.label;
    return level === undefined ? label : `${label} — ${level}`;
  }

  return label;
}

function formatAssignmentInboxAccess(access: AssignmentInboxAccess) {
  return access === "none"
    ? "Без получения поручений"
    : assignmentInboxSourceOptions.filter(({ id }) => access.includes(id)).map(({ label }) => label).join("; ");
}

function buildAdminPreviewAccountForPosition(
  position: AccountPosition,
): AdminAccountSummary {
  const accountType = accountTypeByPosition[position];
  const label = accountPositionLabels[position];
  const isAdmin = accountType === "admin";
  const navigationItems = getNavigationOptionsForPosition(position).map(({ id }) => id);

  return {
    accessId: `admin-preview-${position}`,
    userId: `admin-preview-user-${position}`,
    login: "Ручная настройка",
    userDisplayName: "Типовой кабинет",
    userStatus: "active",
    isProtected: false,
    isProtectedByAdminRights: false,
    accessDisplayName: `Превью: ${label}`,
    accountType,
    position,
    positions: [position],
    positionDisplayName: label,
    scope: isAdmin
      ? { kind: "platform" }
      : { kind: "organization" },
    capabilities: isAdmin
      ? []
      : accountCapabilities.filter((capability) => capability.startsWith("business.")),
    navigationItems,
    createdAt: new Date().toISOString(),
  };
}

function buildAdminPreviewAccountForDefinition(
  position: AdminPositionSummary,
): AdminAccountSummary {
  const isAdmin = position.accountType === "admin";
  return {
    accessId: `admin-preview-${position.id}`,
    userId: `admin-preview-user-${position.id}`,
    login: "Типовой кабинет",
    userDisplayName: position.displayName,
    userStatus: "active",
    isProtected: false,
    isProtectedByAdminRights: false,
    accessDisplayName: `Превью: ${position.displayName}`,
    accountType: position.accountType,
    position: position.id,
    positions: [position.id],
    positionDisplayName: position.displayName,
    scope: isAdmin
      ? { kind: "platform" }
      : { kind: "organization" },
    capabilities: [...position.capabilities],
    navigationItems: [...position.navigationItems],
    createdAt: position.createdAt,
  };
}

/**
 * Адрес цели предпросмотра для сервера. Предпросмотр отдельной вкладки не
 * опирается на должность, поэтому у него собственный вид адреса; уровень
 * дописывается к нему, чтобы вкладку можно было смотреть глазами одной роли.
 */
function readAdminPreviewTargetAddress(
  account: AdminAccountSummary,
  level?: string,
) {
  if (isConcretePreviewAccount(account)) return `account:${account.accessId}`;
  if (!account.accessId.startsWith(adminPreviewNavigationAccessPrefix)) {
    return `position:${account.position}`;
  }

  const navigationItem = account.navigationItems[0];

  return level === undefined || level === adminPreviewAllLevelsId
    ? `navigation:${navigationItem}`
    : `navigation:${navigationItem}:${level}`;
}

/**
 * Уровни, между которыми можно переключаться в предпросмотре. У предпросмотра
 * должности их нет: роль задана самой должностью, подменять её значило бы
 * показывать несуществующий доступ.
 *
 * Первым пунктом идёт показ вкладки целиком: предпросмотр вкладки отвечает на
 * вопрос «что тут вообще есть», а сужение до одной роли — уже следующий шаг.
 */
function readAdminPreviewNavigationLevels(account: AdminAccountSummary) {
  if (!account.accessId.startsWith(adminPreviewNavigationAccessPrefix)) {
    return undefined;
  }

  const levels = navigationAccessLevels[account.navigationItems[0]];

  return levels === undefined ? undefined : {
    title: levels.title,
    options: [
      { id: adminPreviewAllLevelsId, label: "Все сразу" },
      ...levels.options,
    ],
  };
}

/** Пустой уровень означает вкладку целиком, поэтому он не уходит в адрес. */
const adminPreviewAllLevelsId = "";

const adminPreviewNavigationAccessPrefix = "admin-preview-navigation-";

function buildAdminPreviewAccountForNavigationItem(
  navigationItem: NavigationItem,
): AdminAccountSummary {
  const isDispatcherForm = navigationItem.id === "business.dispatcher_form";
  const accountType = isDispatcherForm ? "dispatcher" : "business_owner";

  return {
    accessId: `${adminPreviewNavigationAccessPrefix}${navigationItem.id}`,
    userId: `admin-preview-navigation-user-${navigationItem.id}`,
    login: "Предпросмотр вкладки",
    userDisplayName: navigationItem.label,
    userStatus: "active",
    isProtected: false,
    isProtectedByAdminRights: false,
    accessDisplayName: `Предпросмотр: ${navigationItem.label}`,
    accountType,
    position: accountType,
    positions: [accountType],
    positionDisplayName: navigationItem.label,
    scope: { kind: "organization" },
    capabilities: readAdminPreviewCapabilities([navigationItem.id]),
    navigationItems: [navigationItem.id],
    createdAt: new Date().toISOString(),
  };
}

function AdminAccountsWorkspace({
  profile,
  navigationLabels,
  onShowToast,
}: {
  profile: ServerUserProfile;
  navigationLabels: NavigationLabels;
  onShowToast: ShowToast;
}) {
  const canManage = canManageUsers(profile);
  const canManageAccess = hasCapability(profile, "platform.manage_access");
  const canManageIncidentLocations = hasCapability(profile, "platform.manage_incident_locations");
  const canManageDispatcherEquipment = hasCapability(profile, "platform.manage_dispatcher_equipment");
  const canManageWarehouse1cBrandMatches = hasCapability(profile, "platform.manage_warehouse_1c_brand_matches");
  const canManageReferences = canManageIncidentLocations || canManageDispatcherEquipment || canManageWarehouse1cBrandMatches;
  const [accountsState, setAccountsState] = useState<AdminAccountsLoadState>({
    status: "loading",
    message: "Загружаем учётные записи.",
  });
  const [positionsState, setPositionsState] = useState<AdminPositionsLoadState>({
    status: "loading",
    message: "Загружаем должности.",
  });
  const [positionOrderDraft, setPositionOrderDraft] = useState<
    AdminPositionSummary[]
  >();
  const positionSaveInFlight = useRef(false);
  const [isSavingPositionOrder, setIsSavingPositionOrder] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [revealedPasswords, setRevealedPasswords] = useState<
    Record<string, string>
  >({});
  const [form, setForm] = useState<AdminAccountFormState>(emptyAdminAccountForm);
  const [formStatus, setFormStatus] = useState("");
  const [workspaceStatus, setWorkspaceStatus] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [activeSection, setActiveSection] =
    useState<AdminAccountsSection>("accounts");
  const [positionForm, setPositionForm] = useState<AdminPositionFormState>(emptyAdminPositionForm);
  const [positionFormStatus, setPositionFormStatus] = useState("");
  const [positionCopySourceId, setPositionCopySourceId] = useState("");
  const [isPositionModalOpen, setIsPositionModalOpen] = useState(false);
  const [deletingPositionId, setDeletingPositionId] = useState<string>();
  const [passwordResetForm, setPasswordResetForm] =
    useState<AdminPasswordResetFormState>();
  const [passwordResetStatus, setPasswordResetStatus] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resettingLogin, setResettingLogin] = useState<string | undefined>(
    undefined,
  );
  const [updatingUserId, setUpdatingUserId] = useState<string | undefined>(
    undefined,
  );
  const [protectingUserId, setProtectingUserId] = useState<string>();
  const [isPositionNavigationAccessModalOpen, setIsPositionNavigationAccessModalOpen] =
    useState(false);
  const workingNavigationItems = useWorkingNavigationItems();
  const [selectedPositionNavigationItem, setSelectedPositionNavigationItem] =
    useState<AccountNavigationItem>(
      workingNavigationItems[0]?.id ?? "business.overview",
    );
  // Стартовые вкладки новой должности — только те, что есть в этом экземпляре.
  const readDefaultPositionNavigationItems = () => emptyAdminPositionForm.navigationItems.filter(
    (item) => workingNavigationItems.some(({ id }) => id === item),
  );
  // Каталог экземпляра приходит с сервера позже первого рендера: выбранный раздел должен в нём быть.
  useEffect(() => {
    const first = workingNavigationItems[0]?.id;
    if (first !== undefined && !workingNavigationItems.some(({ id }) => id === selectedPositionNavigationItem)) {
      setSelectedPositionNavigationItem(first);
    }
  }, [selectedPositionNavigationItem, workingNavigationItems]);
  const [positionNavigationAccessStatus, setPositionNavigationAccessStatus] =
    useState("");
  const [isSavingPositionNavigationAccess, setIsSavingPositionNavigationAccess] =
    useState(false);
  const [updatingPositionAccessId, setUpdatingPositionAccessId] = useState<
    string | undefined
  >(undefined);
  const [accountPositionDrafts, setAccountPositionDrafts] = useState<
    Record<string, AccountPosition[]>
  >({});
  const [accountSearchQuery, setAccountSearchQuery] = useState("");
  const [deletingUserId, setDeletingUserId] = useState<string>();
  const canAssignAdminNavigation =
    positionsState.status === "ready" &&
    positionsState.canAssignAdminNavigation;
  const canManageProtectedAccounts =
    accountsState.status === "ready" &&
    accountsState.canManageProtectedAccounts;
  const canManageProtectedPositions =
    positionsState.status === "ready" &&
    positionsState.canManageProtectedPositions;
  const createAccountButtonRef = useRef<HTMLButtonElement>(null);
  const createLoginInputRef = useRef<HTMLInputElement>(null);
  const passwordResetButtonRef = useRef<HTMLButtonElement>(null);
  const passwordResetInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!canManage) {
      setAccountsState({
        status: "error",
        message: "Серверный профиль не разрешает управление учётными записями.",
        code: "access_denied",
      });
      return;
    }

    const controller = new AbortController();

    setAccountsState((current) =>
      current.status === "ready"
        ? current
        : {
            status: "loading",
            message: "Загружаем учётные записи.",
          },
    );

    requestAdminAccounts({ signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) {
        setAccountsState(result);
      }
    });
    requestAdminPositions({ signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) {
        setPositionsState(result);
      }
    });

    return () => {
      controller.abort();
    };
  }, [canManage, refreshVersion]);

  useEffect(() => {
    if (!isCreateModalOpen) {
      return;
    }

    const animationFrame = window.requestAnimationFrame(() => {
      createLoginInputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(animationFrame);
    };
  }, [isCreateModalOpen]);

  useEffect(() => {
    if (!isCreateModalOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        event.preventDefault();
        closeCreateModal();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCreateModalOpen, isSubmitting]);

  useEffect(() => {
    if (passwordResetForm === undefined) {
      return;
    }

    const animationFrame = window.requestAnimationFrame(() => {
      passwordResetInputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(animationFrame);
    };
  }, [passwordResetForm?.login]);

  useEffect(() => {
    if (passwordResetForm === undefined) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && resettingLogin === undefined) {
        event.preventDefault();
        closePasswordResetModal();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [passwordResetForm?.login, resettingLogin]);

  useEffect(() => {
    if (!isPositionNavigationAccessModalOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSavingPositionNavigationAccess) {
        event.preventDefault();
        setIsPositionNavigationAccessModalOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    isPositionNavigationAccessModalOpen,
    isSavingPositionNavigationAccess,
  ]);

  function openCreateModal() {
    const firstPosition = positionsState.status === "ready"
      ? positionsState.positions.find(
          (position) =>
            position.accountType !== "admin" &&
            (canAssignAdminNavigation || !position.hasAdminRights),
        )
      : undefined;
    setForm((current) => ({
      ...emptyAdminAccountForm,
      positions: firstPosition === undefined
        ? current.positions
        : [firstPosition.id],
    }));
    setFormStatus("");
    setIsCreateModalOpen(true);
  }

  function openPositionModal(position?: AdminPositionSummary) {
    if (
      positionOrderDraft !== undefined ||
      isSavingPositionOrder ||
      (position?.hasAdminRights === true && !canManageProtectedPositions)
    ) {
      return;
    }

    setPositionForm(position === undefined
      ? {
          ...emptyAdminPositionForm,
          navigationItems: readDefaultPositionNavigationItems(),
        }
      : {
          id: position.id,
          displayName: position.displayName,
          ...readPositionFormAccess(position),
        });
    setPositionCopySourceId("");
    setPositionFormStatus("");
    setIsPositionModalOpen(true);
  }

  /**
   * Галочка выдаёт вкладку, поэтому она же поднимает уровень с `none` до
   * стартового и гасит его обратно при снятии: уровень без вкладки не значит
   * ничего, а вкладка с уровнями без уровня недоступна по сути.
   */
  function readPositionLevelPatch(
    navigationItemId: AccountNavigationItem,
    isChecked: boolean,
    current: AdminPositionFormState,
  ): Partial<AdminPositionFormState> {
    if (navigationItemId === "business.assignments") {
      // The tab alone shows the controlled registers; receiving stays a separate choice.
      return { assignmentInboxAccess: !isChecked ? "none" : current.assignmentInboxAccess };
    }
    if (navigationItemId === assignmentRegistries.director.navigationItem) {
      return {
        directorAssignmentAccess: !isChecked
          ? "none"
          : current.directorAssignmentAccess === "none"
            ? "view"
            : current.directorAssignmentAccess,
      };
    }
    if (navigationItemId === "business.board_assignments") {
      return {
        boardAssignmentAccess: !isChecked
          ? "none"
          : current.boardAssignmentAccess === "none"
            ? "view"
            : current.boardAssignmentAccess,
      };
    }

    if (navigationItemId === "business.railway_wagons") {
      return {
        railwayWagonAccess: !isChecked
          ? "none"
          : current.railwayWagonAccess === "none"
            ? "view"
            : current.railwayWagonAccess,
      };
    }

    if (navigationItemId === "business.product_warehouse") {
      return {
        productWarehouseAccess: !isChecked
          ? "none"
          : current.productWarehouseAccess === "none"
            ? "view"
            : current.productWarehouseAccess,
      };
    }

    const initiativeContour = readInitiativeContourByNavigationItem(navigationItemId);
    if (initiativeContour !== undefined) {
      const field = initiativeContour.positionAccessField;
      return {
        [field]: !isChecked ? "none" : current[field] === "none" ? "view" : current[field],
      } as Partial<AdminPositionFormState>;
    }

    return {};
  }

  function renderPositionAccessControls(
    navigationItemId: AccountNavigationItem,
    hasTab: boolean,
  ) {
    const levels = navigationAccessLevels[navigationItemId];
    if (levels === undefined) {
      return null;
    }

    if (navigationItemId === "business.railway_wagons") {
      return (
        <RailwayWagonAccessPicker
          label="Роли в разделе ЖД Вагоны"
          value={positionForm.railwayWagonAccess}
          disabled={isSubmitting || !hasTab}
          onChange={(railwayWagonAccess) => setPositionForm((current) => ({
            ...current,
            railwayWagonAccess,
          }))}
        />
      );
    }

    if (navigationItemId === "business.product_warehouse") {
      return (
        <ProductWarehouseAccessPicker
          label="Роли в разделе Оперативный складской учёт"
          value={positionForm.productWarehouseAccess}
          disabled={isSubmitting || !hasTab}
          onChange={(productWarehouseAccess) => setPositionForm((current) => ({
            ...current,
            productWarehouseAccess,
          }))}
        />
      );
    }

    if (navigationItemId === "business.assignments") {
      return <AssignmentInboxSourcePicker label="Реестры поручений во вкладке «Поручения»"
        value={positionForm.assignmentInboxAccess} disabled={isSubmitting || !hasTab}
        onChange={assignmentInboxAccess => setPositionForm(current => ({ ...current, assignmentInboxAccess }))} />;
    }
    const initiativeContour = readInitiativeContourByNavigationItem(navigationItemId);
    const isDirectorAssignments =
      navigationItemId === assignmentRegistries.director.navigationItem;
    const value = initiativeContour !== undefined
      ? positionForm[initiativeContour.positionAccessField]
      : isDirectorAssignments
        ? positionForm.directorAssignmentAccess
        : positionForm.boardAssignmentAccess;

    return (
      <label className="admin-account-navigation-level">
        <span>{levels.title}</span>
        <select
          disabled={isSubmitting || !hasTab}
          value={value === "none" ? "view" : value}
          onChange={(event) => {
            const level = event.currentTarget.value;
            setPositionForm((current) => initiativeContour !== undefined
              ? {
                  ...current,
                  [initiativeContour.positionAccessField]: level as CollegiumInitiativeAccess,
                }
              : isDirectorAssignments
                ? {
                    ...current,
                    directorAssignmentAccess: level as DirectorAssignmentAccess,
                  }
                : {
                    ...current,
                    boardAssignmentAccess: level as BoardAssignmentAccess,
                  });
          }}
        >
          {levels.options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  async function handlePositionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (positionForm.displayName.trim().length === 0) {
      setPositionFormStatus("Укажите название должности.");
      return;
    }
    setIsSubmitting(true);
    const value = {
      displayName: positionForm.displayName.trim(),
      navigationItems: positionForm.navigationItems,
      assignmentInboxAccess: positionForm.assignmentInboxAccess,
      directorAssignmentAccess: positionForm.directorAssignmentAccess,
      boardAssignmentAccess: positionForm.boardAssignmentAccess,
      railwayWagonAccess: positionForm.railwayWagonAccess,
      productWarehouseAccess: positionForm.productWarehouseAccess,
      collegiumInitiativeAccess: positionForm.collegiumInitiativeAccess,
      managerInitiativeAccess: positionForm.managerInitiativeAccess,
      showOverviewVisitors: positionForm.showOverviewVisitors,
    };
    const result = positionForm.id === undefined
      ? await createAdminPosition(value)
      : await updateAdminPosition(positionForm.id, value);
    if (result.status !== "ready") {
      setIsSubmitting(false);
      setPositionFormStatus(result.message);
      return;
    }
    // Админские разделы — отдельное действие главного администратора с аудитом.
    const savedAdminNavigationItems = result.position.adminNavigationItems ?? [];
    if (
      canAssignAdminNavigation &&
      !hasSameNavigationItems(savedAdminNavigationItems, positionForm.adminNavigationItems)
    ) {
      const adminResult = await setAdminPositionAdminNavigation({
        id: result.position.id,
        adminNavigationItems: positionForm.adminNavigationItems,
      });
      if (adminResult.status !== "ready") {
        setIsSubmitting(false);
        setPositionForm((current) => ({ ...current, id: result.position.id }));
        setPositionFormStatus(
          `Должность сохранена, но права администратора не изменены: ${adminResult.message}`,
        );
        setRefreshVersion((version) => version + 1);
        return;
      }
    }
    setIsSubmitting(false);
    setIsPositionModalOpen(false);
    setWorkspaceStatus("");
    onShowToast(
      "Сохранено",
      `Должность «${result.position.displayName}» сохранена.`,
      "success",
    );
    setRefreshVersion((version) => version + 1);
  }

  async function handleDeletePosition(position: AdminPositionSummary) {
    if (
      !canDeleteAdminPosition(position) ||
      (position.hasAdminRights && !canManageProtectedPositions) ||
      deletingPositionId !== undefined ||
      positionOrderDraft !== undefined ||
      isSavingPositionOrder
    ) {
      return;
    }
    if (!window.confirm(`Удалить должность «${position.displayName}»?`)) {
      return;
    }

    setDeletingPositionId(position.id);
    setWorkspaceStatus("");
    const result = await deleteAdminPosition(position.id);
    setDeletingPositionId(undefined);
    if (result.status !== "ready") {
      setWorkspaceStatus(result.message);
      return;
    }
    setWorkspaceStatus("");
    onShowToast(
      "Удалено",
      `Должность «${position.displayName}» удалена.`,
      "success",
    );
    setRefreshVersion((version) => version + 1);
  }

  function handleMovePosition(from: number, to: number) {
    if (positionsState.status !== "ready" || positionSaveInFlight.current ||
      !canManageAccess || deletingPositionId !== undefined || isSubmitting) return;
    const current = positionsState.positions;
    if (!canManageProtectedPositions && current.slice(Math.min(from, to), Math.max(from, to) + 1)
      .some((position) => position.hasAdminRights)) return;
    const next = [...current];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setPositionOrderDraft(next);
    void savePositionOrder(next);
  }

  async function savePositionOrder(positions: AdminPositionSummary[]) {
    if (positionSaveInFlight.current) return;
    positionSaveInFlight.current = true;
    setIsSavingPositionOrder(true);
    setWorkspaceStatus("");
    const result = await saveAdminPositionOrder(
      positions.map((position) => position.id),
    );
    positionSaveInFlight.current = false;
    setIsSavingPositionOrder(false);
    setPositionOrderDraft(undefined);
    if (result.status !== "ready") {
      setWorkspaceStatus(result.message);
      return;
    }

    setPositionsState(result);
    setPositionOrderDraft(undefined);
    onShowToast(
      "Порядок сохранён",
      "Списки должностей и учётных записей обновлены.",
      "success",
    );
    setRefreshVersion((version) => version + 1);
  }

  async function handleSetPositionNavigationAccess(
    positionIds: AccountPosition[],
    enabled: boolean,
    accessLevel?: BoardAssignmentAccess | DirectorAssignmentAccess | RailwayWagonAccess | ProductWarehouseAccess | AssignmentInboxAccess | CollegiumInitiativeAccess,
  ) {
    if (
      !canAssignAdminNavigation ||
      isSavingPositionNavigationAccess ||
      positionIds.length === 0
    ) {
      return;
    }

    setIsSavingPositionNavigationAccess(true);
    setPositionNavigationAccessStatus("");
    const result = await setAdminPositionNavigationAccess({
      navigationItem: selectedPositionNavigationItem,
      positionIds,
      enabled,
      ...(accessLevel === undefined ? {} : { accessLevel }),
    });
    setIsSavingPositionNavigationAccess(false);
    if (result.status !== "ready") {
      setPositionNavigationAccessStatus(result.message);
      return;
    }

    setPositionsState(result);
    const navigationLabel = formatNavigationItemLabel(
      nonAdminNavigationItems.find(
        (item) => item.id === selectedPositionNavigationItem,
      ) ?? nonAdminNavigationItems[0],
    );
    const levelLabel = accessLevel === undefined
      ? undefined
      : selectedPositionNavigationItem === "business.railway_wagons"
        ? formatRailwayWagonAccess(accessLevel as RailwayWagonAccess)
        : selectedPositionNavigationItem === "business.product_warehouse"
          ? formatProductWarehouseAccess(accessLevel as ProductWarehouseAccess)
        : selectedPositionNavigationItem === "business.assignments"
          ? formatAssignmentInboxAccess(accessLevel as AssignmentInboxAccess)
        : navigationAccessLevels[selectedPositionNavigationItem]?.options.find(
            ({ id }) => id === accessLevel,
          )?.label;
    const message = levelLabel === undefined
      ? `${enabled ? "Включён" : "Отключён"} доступ к вкладке «${navigationLabel}».`
      : `Назначен уровень «${levelLabel}» на вкладке «${navigationLabel}».`;
    setPositionNavigationAccessStatus(message);
    onShowToast("Доступ изменён", message, "success");
  }

  function closeCreateModal() {
    if (isSubmitting) {
      return;
    }

    setIsCreateModalOpen(false);
    window.requestAnimationFrame(() => createAccountButtonRef.current?.focus());
  }

  function finishCreateModal() {
    setIsCreateModalOpen(false);
    window.requestAnimationFrame(() => createAccountButtonRef.current?.focus());
  }

  function openPasswordResetModal(
    login: string,
    trigger: HTMLButtonElement,
  ) {
    passwordResetButtonRef.current = trigger;
    setPasswordResetForm({ login, password: "" });
    setPasswordResetStatus("");
    setWorkspaceStatus("");
  }

  function closePasswordResetModal() {
    if (resettingLogin !== undefined) {
      return;
    }

    setPasswordResetForm(undefined);
    setPasswordResetStatus("");
    window.requestAnimationFrame(() => passwordResetButtonRef.current?.focus());
  }

  function finishPasswordResetModal() {
    setPasswordResetForm(undefined);
    setPasswordResetStatus("");
    window.requestAnimationFrame(() => passwordResetButtonRef.current?.focus());
  }

  function handleFormFieldChange(patch: Partial<AdminAccountFormState>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function handleGeneratePassword() {
    handleFormFieldChange({ password: generateStrongPassword() });
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const submittedLogin = form.login.trim();

    if (
      submittedLogin.length === 0 ||
      form.password.length < 8 ||
      form.displayName.trim().length === 0 ||
      form.positions.length === 0
    ) {
      setFormStatus("Заполните логин, пароль (от 8 символов), имя и выберите хотя бы одну должность.");
      return;
    }

    if (
      accountsState.status === "ready" &&
      hasAdminAccountLogin(accountsState.accounts, submittedLogin)
    ) {
      setFormStatus("Учётная запись с таким логином уже существует.");
      return;
    }

    const selectedPositions = positionsState.status === "ready"
      ? positionsState.positions.filter((position) => form.positions.includes(position.id))
      : [];
    if (
      selectedPositions.some((position) => position.hasAdminRights) &&
      !canAssignAdminNavigation
    ) {
      setFormStatus(
        "Должность с правами админа может назначать только корневой администратор.",
      );
      return;
    }
    if (selectedPositions.some((position) => position.accountType === "admin")) {
      setFormStatus(
        "Системная должность администратора закреплена за корневым администратором.",
      );
      return;
    }

    setIsSubmitting(true);
    setFormStatus("Создаём учётную запись.");

    const submittedPassword = form.password;
    const result = await createAdminAccount({
      login: submittedLogin,
      password: submittedPassword,
      displayName: form.displayName.trim(),
      positions: form.positions,
    });

    setIsSubmitting(false);

    if (result.status !== "ready") {
      setFormStatus(result.message);
      return;
    }

    setRevealedPasswords((current) => ({
      ...current,
      [submittedLogin]: submittedPassword,
    }));
    setWorkspaceStatus("");
    onShowToast(
      "Аккаунт создан",
      `Учётная запись «${result.account.login}» создана.`,
      "success",
    );
    setForm({
      ...emptyAdminAccountForm,
      positions: [...form.positions],
    });
    finishCreateModal();
    setRefreshVersion((version) => version + 1);
  }

  function handleGenerateResetPassword() {
    setPasswordResetStatus("");
    setPasswordResetForm((current) =>
      current === undefined
        ? current
        : { ...current, password: generateStrongPassword() },
    );
  }

  async function handleResetPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (passwordResetForm === undefined || resettingLogin !== undefined) {
      return;
    }

    if (passwordResetForm.password.length < 8) {
      setPasswordResetStatus("Введите новый пароль — минимум 8 символов.");
      return;
    }

    const submittedLogin = passwordResetForm.login;
    const submittedPassword = passwordResetForm.password;

    setResettingLogin(submittedLogin);
    setPasswordResetStatus("Сохраняем новый пароль.");

    const result = await resetAdminAccountPassword({
      login: submittedLogin,
      password: submittedPassword,
    });

    setResettingLogin(undefined);

    if (result.status !== "ready") {
      setPasswordResetStatus(result.message);
      return;
    }

    setRevealedPasswords((current) => ({
      ...current,
      [submittedLogin]: submittedPassword,
    }));
    setWorkspaceStatus("");
    onShowToast(
      "Пароль изменён",
      `Пароль для «${submittedLogin}» изменён.`,
      "success",
    );
    finishPasswordResetModal();
  }

  async function handleSetAccountLoginEnabled(account: AdminAccountSummary) {
    const isEnabled = account.userStatus !== "active";

    setUpdatingUserId(account.userId);
    setWorkspaceStatus("");

    const result = await setAdminAccountLoginEnabled({
      userId: account.userId,
      isEnabled,
    });

    setUpdatingUserId(undefined);

    if (result.status !== "ready") {
      setWorkspaceStatus(result.message);
      return;
    }

    onShowToast(
      "Доступ изменён",
      isEnabled
        ? `Доступ для «${account.login}» включён.`
        : `Доступ для «${account.login}» отключён.`,
      "success",
    );
    setRefreshVersion((version) => version + 1);
  }

  async function handleSetAccountProtected(
    account: AdminAccountSummary,
    isProtected: boolean,
  ) {
    if (!canManageProtectedAccounts || protectingUserId !== undefined) {
      return;
    }

    setProtectingUserId(account.userId);
    setWorkspaceStatus("");
    const result = await setAdminAccountProtected({
      userId: account.userId,
      isProtected,
    });
    setProtectingUserId(undefined);

    if (result.status !== "ready") {
      setWorkspaceStatus(result.message);
      return;
    }

    onShowToast(
      "Защита изменена",
      isProtected
        ? `Учётная запись «${account.login}» защищена.`
        : `Защита учётной записи «${account.login}» отключена.`,
      "success",
    );
    setRefreshVersion((version) => version + 1);
  }

  async function handleSetAccountPosition(account: AdminAccountSummary) {
    const positions = accountPositionDrafts[account.accessId] ?? account.positions ?? [account.position];
    const currentPositions = account.positions ?? [account.position];
    if (
      positions.length === 0 ||
      (positions.length === currentPositions.length && positions.every((id) => currentPositions.includes(id))) ||
      updatingPositionAccessId !== undefined || positionsState.status !== "ready"
    ) {
      return;
    }
    const selectedPositions = positions.map((id) => positionsState.positions.find((position) => position.id === id));
    if (selectedPositions.some((position) => position === undefined ||
      (!canAssignAdminNavigation && position.hasAdminRights) ||
      (position.accountType === "admin" && account.isRootAdmin !== true))) {
      setWorkspaceStatus("Выбранная должность недоступна для назначения.");
      return;
    }

    setUpdatingPositionAccessId(account.accessId);
    setWorkspaceStatus("");

    const result = await setAdminAccountPosition({
      accessId: account.accessId,
      positions,
    });

    setUpdatingPositionAccessId(undefined);

    if (result.status !== "ready") {
      setWorkspaceStatus(result.message);
      return;
    }

    setAccountPositionDrafts((current) => {
      const next = { ...current };
      delete next[account.accessId];
      return next;
    });
    onShowToast(
      "Должности изменены",
      `Должности для «${account.login}» обновлены. Пользователю нужно войти заново.`,
      "success",
    );
    setRefreshVersion((version) => version + 1);
  }

  async function handleDeleteAccount(account: AdminAccountSummary) {
    if (account.userId === profile.userId || deletingUserId !== undefined) {
      return;
    }
    if (!window.confirm(
      `Удалить учётную запись «${account.login}»? Вход будет закрыт, сохранённая история останется.`,
    )) {
      return;
    }

    setDeletingUserId(account.userId);
    setWorkspaceStatus("");
    const result = await deleteAdminAccount(account.userId);
    setDeletingUserId(undefined);
    if (result.status !== "ready") {
      setWorkspaceStatus(result.message);
      return;
    }
    setWorkspaceStatus("");
    onShowToast(
      "Аккаунт удалён",
      `Учётная запись «${account.login}» удалена.`,
      "success",
    );
    setRefreshVersion((version) => version + 1);
  }

  if (!canManage) {
    return (
      <section className="admin-workspace" aria-label="Учётные записи">
        <p className="dispatcher-status-line">
          Серверный профиль не разрешает управление учётными записями.
        </p>
      </section>
    );
  }

  const accounts = accountsState.status === "ready" ? accountsState.accounts : [];
  const normalizedAccountSearchQuery = accountSearchQuery.trim().toLocaleLowerCase("ru-RU");
  const filteredAccounts = normalizedAccountSearchQuery.length === 0
    ? accounts
    : accounts.filter((account) =>
      account.userDisplayName.toLocaleLowerCase("ru-RU").includes(normalizedAccountSearchQuery) ||
      account.login.toLocaleLowerCase("en-US").includes(normalizedAccountSearchQuery),
    );
  const displayedPositions = positionOrderDraft ??
    (positionsState.status === "ready" ? positionsState.positions : []);
  const positionById = new Map(
    displayedPositions.map((position) => [position.id, position]),
  );
  /**
   * Доступ хранится в должности, поэтому список строится из должностей, а не из
   * аккаунтов: только что созданная должность ещё не имеет аккаунтов, но выдать
   * ей вкладку нужно до того, как их заведут. Порядок — тот же, что в списке
   * должностей, включая незасохранённый черновик перестановки.
   */
  const navigationAccessPositions = displayedPositions.filter(
    (position) => position.accountType !== "admin",
  );
  const navigationAccessPositionIds = navigationAccessPositions.map(
    (position) => position.id,
  );
  const removableNavigationAccessPositionIds = navigationAccessPositionIds.filter(
    (positionId) => positionById
      .get(positionId)
      ?.navigationItems.includes(selectedPositionNavigationItem) === true,
  );
  const selectedNavigationAccessLevels =
    navigationAccessLevels[selectedPositionNavigationItem];

  return (
    <section className="admin-workspace" aria-label="Учётные записи">
      <div className="admin-accounts-list">
        <div
          className={`admin-accounts-tabs${canManageReferences ? " admin-accounts-tabs-four" : ""}`}
          role="tablist"
          aria-label="Разделы учётных записей"
        >
          {([
            ["accounts", "Учётные записи"],
            ["positions", "Должности"],
            ["notifications", "Уведомления"],
            ...(canManageReferences ? [["references", "Справочники"]] as const : []),
          ] as const).map(([id, label]) => (
            <button
              aria-controls={`admin-accounts-panel-${id}`}
              aria-selected={activeSection === id}
              className={activeSection === id ? "is-active" : ""}
              id={`admin-accounts-tab-${id}`}
              key={id}
              role="tab"
              type="button"
              onClick={() => setActiveSection(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {workspaceStatus.length > 0 ? (
          <p className="admin-accounts-status-message" role="status">
            {workspaceStatus}
          </p>
        ) : null}

        {activeSection === "accounts" ? (
          <div
            aria-labelledby="admin-accounts-tab-accounts"
            className="admin-accounts-panel"
            id="admin-accounts-panel-accounts"
            role="tabpanel"
          >
            <div className="admin-accounts-toolbar">
              <label className="admin-accounts-search">
                <span>Поиск по имени или логину</span>
                <input
                  aria-label="Поиск учётных записей по имени или логину"
                  maxLength={120}
                  placeholder="Например: Иванов, ivanov"
                  value={accountSearchQuery}
                  onChange={(event) => setAccountSearchQuery(event.currentTarget.value)}
                />
              </label>
              <button
                ref={createAccountButtonRef}
                aria-controls="admin-account-create-dialog"
                aria-expanded={isCreateModalOpen}
                aria-haspopup="dialog"
                className="primary-button"
                type="button"
                disabled={
                  positionsState.status !== "ready" ||
                  !positionsState.positions.some(
                    (position) =>
                      position.accountType !== "admin" &&
                      (positionsState.canAssignAdminNavigation ||
                        !position.hasAdminRights),
                  )
                }
                onClick={openCreateModal}
              >
                Новая учётная запись
              </button>
            </div>
        {accountsState.status === "loading" ? (
          <LoadingIndicator label={accountsState.message} variant="page" />
        ) : null}
        {accountsState.status === "error" ? (
          <p className="dispatcher-status-line">{accountsState.message}</p>
        ) : null}

        {accountsState.status === "ready" ? (
          <div className="admin-db-table-scroll">
            <ManagedTable tableId="admin.accounts" className="admin-db-data-table admin-accounts-table">
              <thead>
                <tr>
                  <TableHeader scope="col">Должность</TableHeader>
                  <TableHeader scope="col">Имя</TableHeader>
                  <TableHeader scope="col">Логин</TableHeader>
                  <TableHeader scope="col">Защита</TableHeader>
                  <TableHeader scope="col">Пароль</TableHeader>
                  <TableHeader scope="col">Вкладки слева</TableHeader>
                  <TableHeader scope="col">Статус</TableHeader>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.map((account) => {
                  const isLoginEnabled = account.userStatus === "active";
                  const isCurrentAccount = account.userId === profile.userId;
                  const isArchived = account.userStatus === "archived";
                  const isRootAccount =
                    account.isRootAdmin === true;
                  const isProtectedMutationRestricted =
                    account.isProtected && !canManageProtectedAccounts;
                  const isUpdating = updatingUserId === account.userId;
                  const isUpdatingPosition =
                    updatingPositionAccessId === account.accessId;
                  const currentPositions = account.positions ?? [account.position];
                  const selectedPositions = accountPositionDrafts[account.accessId] ?? currentPositions;
                  const hasPositionChanges = selectedPositions.length !== currentPositions.length ||
                    selectedPositions.some((id) => !currentPositions.includes(id));
                  const isSelectedPositionRestricted = selectedPositions.length === 0 ||
                    (positionsState.status === "ready" && selectedPositions.some((id) => {
                      const position = positionsState.positions.find((candidate) => candidate.id === id);
                      return position === undefined ||
                        (!canAssignAdminNavigation && position.hasAdminRights) ||
                        (position.accountType === "admin" && !isRootAccount);
                    }));
                  const isPositionChangeDisabled =
                    !canManageAccess ||
                    isCurrentAccount ||
                    isProtectedMutationRestricted ||
                    isArchived ||
                    positionsState.status !== "ready" ||
                    updatingPositionAccessId !== undefined ||
                    updatingUserId !== undefined;
                  const isToggleDisabled =
                    !canManageAccess ||
                    isCurrentAccount ||
                    isProtectedMutationRestricted ||
                    isArchived ||
                    isUpdating ||
                    updatingPositionAccessId !== undefined;
                  const toggleTitle = !canManageAccess
                    ? "Нет права изменять доступ."
                    : isCurrentAccount
                      ? "Нельзя отключить текущую учётную запись."
                      : isProtectedMutationRestricted
                        ? "Защищённую учётную запись может отключить только корневой администратор."
                      : isArchived
                        ? "Архивную учётную запись нельзя включить."
                        : undefined;

                  return (
                    <tr key={account.accessId}>
                      <TableCell>
                        <div className="admin-account-position-cell">
                          <AdminAccountPositionPicker
                            ariaLabel={`Должности для ${account.login}`}
                            fallbackLabel={account.positionDisplayName}
                            canAssignAdminNavigation={canAssignAdminNavigation}
                            positions={positionsState.status === "ready" ? positionsState.positions : []}
                            selectedPositions={selectedPositions}
                            disabled={isPositionChangeDisabled}
                            title={isCurrentAccount
                              ? "Нельзя менять должности текущей учётной записи."
                              : isProtectedMutationRestricted
                                ? "Должности защищённой учётной записи может менять только корневой администратор."
                                : undefined}
                            onChange={(positions) => setAccountPositionDrafts((current) => ({
                              ...current,
                              [account.accessId]: positions,
                            }))}
                          />
                          <button
                            className="secondary-button"
                            type="button"
                            disabled={
                              isPositionChangeDisabled ||
                              isSelectedPositionRestricted ||
                              !hasPositionChanges
                            }
                            onClick={() => handleSetAccountPosition(account)}
                          >
                            {isUpdatingPosition ? (
                              <LoadingIndicator
                                label="Сохраняем…"
                                variant="button"
                              />
                            ) : "Сохранить"}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell>{account.userDisplayName}</TableCell>
                      <TableCell>{account.login}</TableCell>
                      <TableCell>
                        <label
                          className="admin-account-protection-control"
                          title={
                            isRootAccount
                              ? "Защиту корневого администратора нельзя отключить."
                              : account.isProtectedByAdminRights
                                ? "Аккаунт защищён автоматически правами админа его должности."
                              : !canManageProtectedAccounts
                                ? "Защиту может изменять только корневой администратор."
                                : undefined
                          }
                        >
                          <input
                            aria-label={`Защитить аккаунт ${account.login}`}
                            type="checkbox"
                            checked={account.isProtected}
                            disabled={
                              !canManageProtectedAccounts ||
                              isRootAccount ||
                              account.isProtectedByAdminRights ||
                              protectingUserId !== undefined
                            }
                            onChange={(event) => {
                              const isProtected = event.currentTarget.checked;
                              void handleSetAccountProtected(
                                account,
                                isProtected,
                              );
                            }}
                          />
                          <span>
                            {protectingUserId === account.userId
                              ? "Сохраняем…"
                              : account.isProtected
                                ? "Защищён"
                                : "Обычный"}
                          </span>
                        </label>
                      </TableCell>
                      <TableCell>
                        <AdminAccountPasswordCell
                          revealedPassword={revealedPasswords[account.login]}
                          isResetting={resettingLogin === account.login}
                          isResetDisabled={isProtectedMutationRestricted}
                          resetTitle={
                            isProtectedMutationRestricted
                              ? "Пароль защищённой учётной записи может менять только корневой администратор."
                              : undefined
                          }
                          onReset={(trigger) =>
                            openPasswordResetModal(account.login, trigger)
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <div className="admin-account-navigation-cell">
                          <details className="admin-account-access-details">
                            <summary>
                              Доступы должности ({account.navigationItems.length})
                            </summary>
                            <div className="admin-account-access-grid">
                              {applyNavigationLabels(
                                [
                                  ...navigationItemsByAccountType.admin,
                                  ...nonAdminNavigationItems,
                                ],
                                navigationLabels,
                              )
                                .filter((item) => account.navigationItems.includes(item.id))
                                .map((item) => <span key={item.id}>{formatNavigationItemLabel(item)}</span>)}
                            </div>
                          </details>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="admin-accounts-access-cell">
                          <span
                            className={`admin-accounts-status-badge ${
                              isLoginEnabled ? "is-enabled" : "is-disabled"
                            }`}
                          >
                            {formatAdminAccountStatus(account.userStatus)}
                          </span>
                          <button
                            aria-label={`${
                              isLoginEnabled ? "Отключить" : "Включить"
                            } вход для ${account.login}`}
                            className="secondary-button"
                            type="button"
                            title={toggleTitle}
                            disabled={isToggleDisabled}
                            onClick={() => handleSetAccountLoginEnabled(account)}
                          >
                            {isUpdating
                              ? (
                                  <LoadingIndicator
                                    label="Сохраняем…"
                                    variant="button"
                                  />
                                )
                              : isLoginEnabled
                                ? "Отключить"
                                : "Включить"}
                          </button>
                          <button
                            className="secondary-button secondary-button-danger"
                            type="button"
                            title={
                              isCurrentAccount
                                ? "Нельзя удалить текущую учётную запись."
                                : isProtectedMutationRestricted
                                  ? "Защищённую учётную запись может удалить только корневой администратор."
                                  : undefined
                            }
                            disabled={
                              !canManageAccess ||
                              isCurrentAccount ||
                              isProtectedMutationRestricted ||
                              updatingPositionAccessId !== undefined ||
                              deletingUserId === account.userId
                            }
                            onClick={() => handleDeleteAccount(account)}
                          >
                            {deletingUserId === account.userId ? (
                              <LoadingIndicator
                                label="Удаляем…"
                                variant="button"
                              />
                            ) : "Удалить"}
                          </button>
                        </div>
                      </TableCell>
                    </tr>
                  );
                })}
                {accounts.length === 0 ? (
                  <tr>
                    <TableCell colSpan={7}>Учётных записей пока нет.</TableCell>
                  </tr>
                ) : null}
              </tbody>
            </ManagedTable>
          </div>
        ) : null}
          </div>
        ) : null}

        {activeSection === "positions" ? (
          <div
            aria-labelledby="admin-accounts-tab-positions"
            className="admin-accounts-panel"
            id="admin-accounts-panel-positions"
            role="tabpanel"
          >
          <div className="admin-positions-heading">
          <div>
            <h3 className="admin-positions-title">Должности и доступы</h3>
            <p>
              Перетаскивайте должности за точки слева — порядок сохраняется
              только после отпускания. Escape отменяет перемещение.
            </p>
          </div>
          <div className="admin-position-order-actions">
            {canAssignAdminNavigation ? (
              <button
                className="secondary-button"
                type="button"
                disabled={
                  positionsState.status !== "ready" ||
                  accountsState.status !== "ready" ||
                  positionOrderDraft !== undefined ||
                  isSavingPositionOrder
                }
                onClick={() => {
                  setPositionNavigationAccessStatus("");
                  setIsPositionNavigationAccessModalOpen(true);
                }}
              >
                Доступ по вкладке
              </button>
            ) : null}
            <button
              className="primary-button"
              type="button"
              disabled={
                !canManageAccess ||
                positionOrderDraft !== undefined ||
                isSavingPositionOrder
              }
              onClick={() => openPositionModal()}
            >
              Новая должность
            </button>

          </div>
        </div>
        {positionsState.status === "ready" ? (
          <div className="admin-db-table-scroll">
            <ManagedTable tableId="admin.positions" className="admin-db-data-table admin-positions-table">
              <thead>
                <tr>
                  <TableHeader>Порядок</TableHeader>
                  <TableHeader>Должность</TableHeader>
                  <TableHeader>Права администратора</TableHeader>
                  <TableHeader>Вкладки слева</TableHeader>
                  <TableHeader>Аккаунты</TableHeader>
                  <TableHeader />
                </tr>
              </thead>
              <tbody>
                {displayedPositions.map((position, index) => {
                  const isProtectedMutationRestricted =
                    position.hasAdminRights &&
                    !canManageProtectedPositions;
                  return (
                  <tr key={position.id} data-reorder-row data-reorder-locked={isProtectedMutationRestricted}>
                    <TableCell>
                      <div className="admin-position-order-cell">
                        <RowDragHandle label={`должность «${position.displayName}»`}
                          disabled={!canManageAccess || isProtectedMutationRestricted || isSavingPositionOrder ||
                            deletingPositionId !== undefined || isSubmitting}
                          onMove={handleMovePosition} />
                        <span aria-label={`Позиция ${index + 1}`}>
                          {index + 1}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>{position.displayName}</TableCell>
                    <TableCell>
                      {position.accountType === "admin"
                        ? "Все"
                        : (position.adminNavigationItems ?? []).length === 0
                          ? "Нет"
                          : applyNavigationLabels(navigationItemsByAccountType.admin, navigationLabels)
                            .filter((item) => position.adminNavigationItems?.includes(item.id))
                            .map((item) => item.label)
                            .join(", ")}
                    </TableCell>
                    <TableCell>{position.navigationItems
                      .map((id) => formatPositionNavigationItem(position, id))
                      .join(", ")}</TableCell>
                    <TableCell>{position.usageCount}</TableCell>
                    <TableCell>
                      <div className="admin-position-actions">
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={
                            !canManageAccess ||
                            position.accountType === "admin" ||
                            isProtectedMutationRestricted ||
                            positionOrderDraft !== undefined ||
                            isSavingPositionOrder
                          }
                          onClick={() => openPositionModal(position)}
                        >
                          Изменить
                        </button>
                        <button
                          className="secondary-button secondary-button-danger"
                          type="button"
                          title={
                            position.accountType === "admin"
                              ? "Должность администратора удалить нельзя."
                              : isProtectedMutationRestricted
                                ? "Должность с правами админа может удалить только главный аккаунт admin."
                              : position.usageCount > 0
                                ? "Сначала назначьте этим аккаунтам другую должность."
                                : undefined
                          }
                          disabled={
                            !canManageAccess ||
                            !canDeleteAdminPosition(position) ||
                            isProtectedMutationRestricted ||
                            deletingPositionId === position.id ||
                            positionOrderDraft !== undefined ||
                            isSavingPositionOrder
                          }
                          onClick={() => handleDeletePosition(position)}
                        >
                          {deletingPositionId === position.id ? (
                            <LoadingIndicator
                              label="Удаляем…"
                              variant="button"
                            />
                          ) : "Удалить"}
                        </button>
                      </div>
                    </TableCell>
                  </tr>
                  );
                })}
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <TableCell colSpan={7}>Учётные записи не найдены.</TableCell>
                  </tr>
                ) : null}
              </tbody>
            </ManagedTable>
          </div>
        ) : positionsState.status === "loading" ? (
          <LoadingIndicator label={positionsState.message} variant="panel" />
        ) : (
          <p className="dispatcher-status-line">{positionsState.message}</p>
        )}
          </div>
        ) : null}

        {activeSection === "notifications" ? (
          <div
            aria-labelledby="admin-accounts-tab-notifications"
            className="admin-accounts-panel"
            id="admin-accounts-panel-notifications"
            role="tabpanel"
          >
            <AdminNotificationSettingsWorkspace
              onShowToast={onShowToast}
            />
          </div>
        ) : null}

        {activeSection === "references" && canManageReferences ? (
          <div
            aria-labelledby="admin-accounts-tab-references"
            className="admin-accounts-panel"
            id="admin-accounts-panel-references"
            role="tabpanel"
          >
            <div className="admin-references-sections">
              {canManageIncidentLocations ? (
                <IncidentLocationsWorkspace onShowToast={onShowToast} />
              ) : null}
              {canManageDispatcherEquipment ? (
                <DispatcherEquipmentWorkspace onShowToast={onShowToast} />
              ) : null}
              {canManageWarehouse1cBrandMatches ? (
                <Warehouse1cBrandMatchesWorkspace onShowToast={onShowToast} />
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {isCreateModalOpen ? (
        <div
          className="admin-db-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreateModal();
            }
          }}
        >
          <section
            aria-labelledby="admin-account-create-title"
            aria-modal="true"
            className="admin-account-modal"
            id="admin-account-create-dialog"
            role="dialog"
            onKeyDown={keepFocusInsideDialog}
          >
            <div className="admin-account-modal-header">
              <h3 id="admin-account-create-title">Новая учётная запись</h3>
              <button
                className="secondary-button"
                type="button"
                disabled={isSubmitting}
                onClick={closeCreateModal}
              >
                Закрыть
              </button>
            </div>

            <form
              className="data-entry-form admin-accounts-form"
              onSubmit={handleCreateSubmit}
            >
              <label>
                <span>Логин</span>
                <input
                  ref={createLoginInputRef}
                  type="text"
                  value={form.login}
                  autoComplete="off"
                  onChange={(event) =>
                    handleFormFieldChange({ login: event.currentTarget.value })
                  }
                  required
                />
              </label>

              <label>
                <span>Пароль</span>
                <div className="admin-accounts-password-field">
                  <input
                    type="text"
                    value={form.password}
                    autoComplete="off"
                    minLength={8}
                    onChange={(event) =>
                      handleFormFieldChange({ password: event.currentTarget.value })
                    }
                    required
                  />
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={handleGeneratePassword}
                  >
                    Сгенерировать
                  </button>
                </div>
              </label>

              <label>
                <span>Отображаемое имя</span>
                <input
                  type="text"
                  value={form.displayName}
                  onChange={(event) =>
                    handleFormFieldChange({
                      displayName: event.currentTarget.value,
                    })
                  }
                  required
                />
              </label>

              <label>
                <span>Должности</span>
                <AdminAccountPositionPicker
                  id="admin-account-position-picker-options"
                  canAssignAdminNavigation={canAssignAdminNavigation}
                  positions={positionsState.status === "ready" ? positionsState.positions : []}
                  selectedPositions={form.positions}
                  onChange={(positions) => handleFormFieldChange({ positions })}
                />
                <small className="admin-account-multiselect-hint">
                  Откройте список и отметьте несколько должностей. Их права объединятся в одном кабинете.
                </small>
              </label>

              <div className="form-actions">
                <button
                  className="primary-button"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <LoadingIndicator
                      label="Создаём…"
                      variant="button"
                    />
                  ) : "Создать"}
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={isSubmitting}
                  onClick={closeCreateModal}
                >
                  Отмена
                </button>
                {formStatus.length > 0 ? (
                  <p className="form-status" role="status">
                    {formStatus}
                  </p>
                ) : null}
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {isPositionModalOpen && positionsState.status === "ready" ? (
        <div className="admin-db-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSubmitting) setIsPositionModalOpen(false);
        }}>
          <section aria-labelledby="admin-position-title" aria-modal="true" className="admin-account-modal" role="dialog" onKeyDown={keepFocusInsideDialog}>
            <div className="admin-account-modal-header">
              <h3 id="admin-position-title">{positionForm.id === undefined ? "Новая должность" : "Настройка должности"}</h3>
              <button className="secondary-button" type="button" disabled={isSubmitting} onClick={() => setIsPositionModalOpen(false)}>Закрыть</button>
            </div>
            <form className="data-entry-form admin-accounts-form" onSubmit={handlePositionSubmit}>
              <label>
                <span>Название должности</span>
                <input value={positionForm.displayName} onChange={(event) => {
                  const displayName = event.currentTarget.value;
                  setPositionForm((current) => ({ ...current, displayName }));
                }} required />
              </label>
              {positionForm.id === undefined ? (
                <label>
                  <span>Скопировать доступы из должности</span>
                  <select
                    value={positionCopySourceId}
                    disabled={isSubmitting}
                    onChange={(event) => {
                      const sourceId = event.currentTarget.value;
                      const source = positionsState.positions.find(({ id }) => id === sourceId);
                      setPositionCopySourceId(source === undefined ? "" : sourceId);
                      setPositionForm((current) => ({
                        ...current,
                        ...(source === undefined
                          ? {
                              ...emptyAdminPositionForm,
                              navigationItems: readDefaultPositionNavigationItems(),
                              displayName: current.displayName,
                            }
                          : {
                              ...readPositionFormAccess(source),
                              // Админские разделы переносит только главный администратор.
                              ...(canAssignAdminNavigation ? {} : { adminNavigationItems: [] }),
                            }),
                      }));
                    }}
                  >
                    <option value="">Не копировать</option>
                    {positionsState.positions
                      .filter(({ accountType }) => accountType !== "admin")
                      .map((position) => (
                        <option key={position.id} value={position.id}>
                          {position.displayName}
                        </option>
                      ))}
                  </select>
                  <small>
                    Вкладки и уровни можно изменить после копирования.
                    {canAssignAdminNavigation ? " Права администратора тоже копируются." : " Права администратора не копируются."}
                  </small>
                </label>
              ) : null}
              <fieldset className="admin-account-navigation-fieldset">
                <legend>Рабочие вкладки</legend>
                <div className="admin-account-navigation-grid">
                  {applyNavigationLabels(workingNavigationItems, navigationLabels)
                    .map((item) => {
                      const hasTab = positionForm.navigationItems.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          className="admin-account-navigation-row"
                        >
                          <label className="admin-account-navigation-option">
                            <input
                              type="checkbox"
                              disabled={isSubmitting}
                              checked={hasTab}
                              onChange={(event) => {
                                const isChecked = event.currentTarget.checked;
                                setPositionForm((current) => ({
                                  ...current,
                                  navigationItems: isChecked
                                    ? Array.from(new Set([
                                        ...current.navigationItems,
                                        item.id,
                                      ]))
                                    : current.navigationItems.filter(
                                        (id) => id !== item.id,
                                      ),
                                  ...readPositionLevelPatch(item.id, isChecked, current),
                                }));
                              }}
                            />
                            <span>{formatNavigationItemLabel(item)}</span>
                          </label>
                    {renderPositionAccessControls(item.id, hasTab)}
                        </div>
                      );
                    })}
                  {/* Блок «Посетители» есть только там, где есть «Обзор» или «Диспетчерская». */}
                  {workingNavigationItems.some(({ id }) => id === "business.overview" || id === "business.dispatcher") ? (
                  <div className="admin-account-navigation-row">
                    <label className="admin-account-navigation-option">
                      <input
                        type="checkbox"
                        disabled={isSubmitting}
                        checked={positionForm.showOverviewVisitors}
                        onChange={(event) => {
                          const isChecked = event.currentTarget.checked;
                          setPositionForm((current) => ({
                            ...current,
                            showOverviewVisitors: isChecked,
                          }));
                        }}
                      />
                      <span>
                        Показывать «Посетители» в Обзоре и Диспетчерской
                      </span>
                    </label>
                  </div>
                  ) : null}
                </div>
              </fieldset>
              {canAssignAdminNavigation ? (
                <fieldset className="admin-account-navigation-fieldset admin-position-admin-rights">
                  <legend>Права администратора</legend>
                  <p className="admin-position-admin-rights-note">
                    Выдаёт только главный администратор. Должность с любым разделом и её
                    аккаунты становятся защищёнными: другие администраторы не смогут их менять.
                  </p>
                  <div className="admin-account-navigation-grid">
                    {applyNavigationLabels(navigationItemsByAccountType.admin, navigationLabels)
                      .map((item) => (
                        <div key={item.id} className="admin-account-navigation-row">
                          <label className="admin-account-navigation-option">
                            <input
                              type="checkbox"
                              disabled={isSubmitting}
                              checked={positionForm.adminNavigationItems.includes(item.id)}
                              onChange={(event) => {
                                const isChecked = event.currentTarget.checked;
                                setPositionForm((current) => ({
                                  ...current,
                                  adminNavigationItems: isChecked
                                    ? [...current.adminNavigationItems, item.id]
                                    : current.adminNavigationItems.filter((id) => id !== item.id),
                                }));
                              }}
                            />
                            <span>{formatNavigationItemLabel(item)}</span>
                          </label>
                        </div>
                      ))}
                  </div>
                </fieldset>
              ) : null}
              <div className="form-actions">
                <button className="primary-button" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <LoadingIndicator
                      label="Сохраняем…"
                      variant="button"
                    />
                  ) : "Сохранить"}
                </button>
                <button className="secondary-button" type="button" disabled={isSubmitting} onClick={() => setIsPositionModalOpen(false)}>Отмена</button>
                {positionFormStatus ? <p className="form-status" role="status">{positionFormStatus}</p> : null}
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {isPositionNavigationAccessModalOpen &&
      positionsState.status === "ready" &&
      accountsState.status === "ready" &&
      canAssignAdminNavigation ? (
        <div
          className="admin-db-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !isSavingPositionNavigationAccess
            ) {
              setIsPositionNavigationAccessModalOpen(false);
            }
          }}
        >
          <section
            aria-labelledby="admin-position-navigation-access-title"
            aria-modal="true"
            className="admin-account-modal admin-position-navigation-access-modal"
            id="admin-position-navigation-access-dialog"
            role="dialog"
            onKeyDown={keepFocusInsideDialog}
          >
            <div className="admin-account-modal-header">
              <h3 id="admin-position-navigation-access-title">
                Доступ к вкладке
              </h3>
              <button
                className="secondary-button"
                type="button"
                disabled={isSavingPositionNavigationAccess}
                onClick={() => setIsPositionNavigationAccessModalOpen(false)}
              >
                Закрыть
              </button>
            </div>
            <p className="admin-position-navigation-access-copy">
              Доступ хранится в должности. Поэтому переключатель применяется
              сразу ко всем аккаунтам этой должности.
              {selectedNavigationAccessLevels === undefined
                ? null
                : selectedPositionNavigationItem === "business.railway_wagons" ||
                    selectedPositionNavigationItem === "business.product_warehouse"
                  ? " Можно выбрать несколько ролей одновременно."
                  : " Галочка выдаёт саму вкладку, а список рядом — уровень внутри неё."}
            </p>
            <div className="admin-position-navigation-access-toolbar">
              <label>
                <span>Рабочая вкладка</span>
                <select
                  value={selectedPositionNavigationItem}
                  disabled={isSavingPositionNavigationAccess}
                  onChange={(event) => {
                    const navigationItem = event.currentTarget
                      .value as AccountNavigationItem;
                    setSelectedPositionNavigationItem(navigationItem);
                    setPositionNavigationAccessStatus("");
                  }}
                >
                  {applyNavigationLabels(
                    workingNavigationItems,
                    navigationLabels,
                  ).map((item) => (
                    <option key={item.id} value={item.id}>
                      {formatNavigationItemLabel(item)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="admin-position-navigation-access-actions">
                <button
                  className="secondary-button"
                  type="button"
                  disabled={
                    isSavingPositionNavigationAccess ||
                    navigationAccessPositionIds.length === 0
                  }
                  onClick={() => void handleSetPositionNavigationAccess(
                    navigationAccessPositionIds,
                    true,
                  )}
                >
                  Вкл. все
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={
                    isSavingPositionNavigationAccess ||
                    removableNavigationAccessPositionIds.length === 0
                  }
                  onClick={() => void handleSetPositionNavigationAccess(
                    removableNavigationAccessPositionIds,
                    false,
                  )}
                >
                  Выкл. все
                </button>
              </div>
            </div>
            <p className="admin-position-navigation-access-hint">
              Должность можно оставить без рабочих вкладок: её аккаунты сохранят
              вход, но увидят пустую рабочую область.
            </p>
            {selectedPositionNavigationItem === "business.director_assignments" ||
            selectedPositionNavigationItem === "business.collegium_assignments" ||
            selectedPositionNavigationItem === "business.board_assignments" ? (
              <p className="admin-position-navigation-access-hint">
                Отдельного пункта меню у реестра нет: его права работают в
                разделе «Поручения» — создание во вкладке «Создание», приёмка и
                правка во вкладке «Просмотр». Раздел появляется в меню сам.
                {selectedPositionNavigationItem === "business.director_assignments"
                  ? " Включённая галочка выдаёт только просмотр реестра; постановку и приёмку выберите в уровне."
                  : null}
              </p>
            ) : selectedPositionNavigationItem === "business.assignments" ? (
              <p className="admin-position-navigation-access-hint">
                «Просмотр» показывает реестры, которые должность контролирует;
                реестры получения добавляют «Поручения мне». «Создание» видно
                должностям с правом создания в реестре ГД, Коллегии или СД.
              </p>
            ) : null}
            <div className="admin-db-table-scroll admin-position-navigation-access-table-scroll">
              <ManagedTable tableId="admin.navigationAccess" columns={["position", "access", ...(selectedNavigationAccessLevels === undefined ? [] : ["level" as const])]} className="admin-db-data-table admin-position-navigation-access-table">
                <thead>
                  <tr>
                    <TableHeader>Должность</TableHeader>
                    <TableHeader>Доступ</TableHeader>
                    {selectedNavigationAccessLevels === undefined ? null : (
                      <TableHeader>{selectedNavigationAccessLevels.title}</TableHeader>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {navigationAccessPositions.map((position) => {
                    const hasAccess = position.navigationItems.includes(
                      selectedPositionNavigationItem,
                    );
                    const initiativeContour = readInitiativeContourByNavigationItem(
                      selectedPositionNavigationItem,
                    );
                    const level = initiativeContour !== undefined
                      ? position[initiativeContour.positionAccessField]
                      : selectedPositionNavigationItem ===
                          assignmentRegistries.director.navigationItem
                        ? readDirectorAssignmentAccess(position.capabilities, position.navigationItems)
                        : position.boardAssignmentAccess;
                    return (
                      <tr key={position.id}>
                        <TableCell>{position.displayName}</TableCell>
                        <TableCell>
                          <label className="admin-account-protection-control">
                            <input
                              aria-label={`Доступ к вкладке для должности ${position.displayName}`}
                              type="checkbox"
                              checked={hasAccess}
                              disabled={isSavingPositionNavigationAccess}
                              onChange={(event) => {
                                const enabled = event.currentTarget.checked;
                                void handleSetPositionNavigationAccess(
                                  [position.id],
                                  enabled,
                                );
                              }}
                            />
                            <span>{hasAccess ? "Вкл." : "Выкл."}</span>
                          </label>
                        </TableCell>
                        {selectedNavigationAccessLevels === undefined ? null : (
                          <TableCell>
                            {selectedPositionNavigationItem === "business.railway_wagons" ? (
                              <RailwayWagonAccessPicker
                                label={`Роли в разделе для должности ${position.displayName}`}
                                value={position.railwayWagonAccess}
                                disabled={isSavingPositionNavigationAccess || !hasAccess}
                                onChange={(access) => {
                                  void handleSetPositionNavigationAccess([position.id], true, access);
                                }}
                              />
                            ) : selectedPositionNavigationItem === "business.product_warehouse" ? (
                              <ProductWarehouseAccessPicker
                                label={`Роли в разделе для должности ${position.displayName}`}
                                value={readPositionProductWarehouseAccess(position)}
                                disabled={isSavingPositionNavigationAccess || !hasAccess}
                                onChange={(access) => {
                                  void handleSetPositionNavigationAccess([position.id], true, access);
                                }}
                              />
                            ) : selectedPositionNavigationItem === "business.assignments" ? (
                              <AssignmentInboxSourcePicker label={`Реестры поручений для должности ${position.displayName}`}
                                value={position.assignmentInboxAccess}
                                disabled={isSavingPositionNavigationAccess || !hasAccess}
                                onChange={access => { void handleSetPositionNavigationAccess([position.id], true, access); }} />
                            ) : (
                              <select
                                aria-label={`${selectedNavigationAccessLevels.title} для должности ${position.displayName}`}
                                className="admin-position-navigation-access-level"
                                disabled={
                                  isSavingPositionNavigationAccess || !hasAccess
                                }
                                value={level === "none" ? "view" : level}
                                onChange={(event) => {
                                  void handleSetPositionNavigationAccess(
                                    [position.id],
                                    true,
                                    event.currentTarget.value as
                                      | BoardAssignmentAccess
                                      | DirectorAssignmentAccess
                                      | CollegiumInitiativeAccess,
                                  );
                                }}
                              >
                                {selectedNavigationAccessLevels.options.map((option) => (
                                  <option key={option.id} value={option.id}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </TableCell>
                        )}
                      </tr>
                    );
                  })}
                  {navigationAccessPositions.length === 0 ? (
                    <tr>
                      <TableCell colSpan={selectedNavigationAccessLevels === undefined ? 2 : 3}>
                        Должностей пока нет.
                      </TableCell>
                    </tr>
                  ) : null}
                </tbody>
              </ManagedTable>
            </div>
            {positionNavigationAccessStatus.length > 0 ? (
              <p className="form-status" role="status">
                {positionNavigationAccessStatus}
              </p>
            ) : null}
          </section>
        </div>
      ) : null}

      {passwordResetForm !== undefined ? (
        <div
          className="admin-db-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePasswordResetModal();
            }
          }}
        >
          <section
            aria-labelledby="admin-account-password-reset-title"
            aria-modal="true"
            className="admin-account-modal"
            id="admin-account-password-reset-dialog"
            role="dialog"
            onKeyDown={keepFocusInsideDialog}
          >
            <div className="admin-account-modal-header">
              <h3 id="admin-account-password-reset-title">Новый пароль</h3>
              <button
                className="secondary-button"
                type="button"
                disabled={resettingLogin !== undefined}
                onClick={closePasswordResetModal}
              >
                Закрыть
              </button>
            </div>

            <p className="admin-account-password-reset-copy">
              Учётная запись: <strong>{passwordResetForm.login}</strong>. Введите
              новый пароль самостоятельно или сгенерируйте случайный.
            </p>

            <form
              className="data-entry-form admin-accounts-form"
              onSubmit={handleResetPasswordSubmit}
            >
              <label>
                <span>Новый пароль</span>
                <div className="admin-accounts-password-field">
                  <input
                    ref={passwordResetInputRef}
                    aria-describedby="admin-account-password-reset-hint"
                    type="text"
                    value={passwordResetForm.password}
                    autoComplete="new-password"
                    minLength={8}
                    readOnly={resettingLogin !== undefined}
                    spellCheck={false}
                    onChange={(event) => {
                      const password = event.currentTarget.value;

                      setPasswordResetStatus("");
                      setPasswordResetForm((current) =>
                        current === undefined
                          ? current
                          : {
                              ...current,
                              password,
                            },
                      );
                    }}
                    required
                  />
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={resettingLogin !== undefined}
                    onClick={handleGenerateResetPassword}
                  >
                    Сгенерировать
                  </button>
                </div>
              </label>

              <p
                className="admin-account-password-reset-hint"
                id="admin-account-password-reset-hint"
              >
                Минимум 8 символов.
              </p>

              <div className="form-actions">
                <button
                  className="primary-button"
                  type="submit"
                  disabled={resettingLogin !== undefined}
                >
                  {resettingLogin !== undefined
                    ? (
                        <LoadingIndicator
                          label="Сохраняем…"
                          variant="button"
                        />
                      )
                    : "Сохранить пароль"}
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  disabled={resettingLogin !== undefined}
                  onClick={closePasswordResetModal}
                >
                  Отмена
                </button>
                {passwordResetStatus.length > 0 ? (
                  <p className="form-status" role="status">
                    {passwordResetStatus}
                  </p>
                ) : null}
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </section>
  );
}

function keepFocusInsideDialog(event: ReactKeyboardEvent<HTMLElement>) {
  if (event.key !== "Tab") {
    return;
  }

  const focusableElements = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])",
    ),
  );
  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  if (firstElement === undefined || lastElement === undefined) {
    return;
  }

  if (event.shiftKey && document.activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
  } else if (!event.shiftKey && document.activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
}

function CopyIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </svg>
  );
}

function AdminAccountPasswordCell({
  revealedPassword,
  isResetting,
  isResetDisabled,
  resetTitle,
  onReset,
}: {
  revealedPassword: string | undefined;
  isResetting: boolean;
  isResetDisabled: boolean;
  resetTitle?: string;
  onReset: (trigger: HTMLButtonElement) => void;
}) {
  const [isVisible, setIsVisible] = useState(true);
  const [didCopy, setDidCopy] = useState(false);

  useEffect(() => {
    if (revealedPassword !== undefined) {
      setIsVisible(true);
      setDidCopy(false);
    }
  }, [revealedPassword]);

  async function handleCopy() {
    const didWrite = await copyTextToClipboard(revealedPassword ?? "");

    if (!didWrite) {
      return;
    }

    setDidCopy(true);
    window.setTimeout(() => setDidCopy(false), 1500);
  }

  return (
    <div className="admin-accounts-password-cell">
      {revealedPassword === undefined ? (
        <span
          className="admin-accounts-password-hidden"
          title="Сервер хранит только хеш пароля — сам пароль нигде не сохранён и его нельзя показать или скопировать. Нажмите «Сбросить», чтобы задать новый пароль — он появится здесь и будет доступен для копирования."
        >
          Скрыт
        </span>
      ) : (
        <>
          <span className="admin-accounts-password-value">
            {isVisible
              ? revealedPassword
              : "•".repeat(Math.min(revealedPassword.length, 12))}
          </span>
          <button
            className="secondary-button"
            type="button"
            onClick={() => setIsVisible((value) => !value)}
          >
            {isVisible ? "Скрыть" : "Показать"}
          </button>
          <button
            className="secondary-button admin-accounts-copy-button"
            type="button"
            title="Скопировать пароль"
            onClick={handleCopy}
          >
            <CopyIcon />
            {didCopy ? "Скопировано" : "Копировать"}
          </button>
        </>
      )}
      <button
        key="password-reset"
        aria-controls="admin-account-password-reset-dialog"
        aria-haspopup="dialog"
        className="secondary-button"
        type="button"
        title={resetTitle}
        disabled={isResetting || isResetDisabled}
        onClick={(event) => onReset(event.currentTarget)}
      >
        {isResetting ? (
          <LoadingIndicator
            label="Сбрасываем…"
            variant="button"
          />
        ) : "Сбросить"}
      </button>
    </div>
  );
}

function formatAdminAccountStatus(status: string) {
  if (status === "active") {
    return "Активен";
  }

  if (status === "suspended") {
    return "Отключён";
  }

  if (status === "archived") {
    return "В архиве";
  }

  return status;
}

function generateStrongPassword() {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const randomValues = new Uint32Array(16);

  crypto.getRandomValues(randomValues);

  return Array.from(randomValues, (value) => alphabet[value % alphabet.length]).join(
    "",
  );
}

async function copyTextToClipboard(value: string) {
  if (navigator.clipboard?.writeText !== undefined) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // Fall through to the legacy fallback below.
    }
  }

  const textarea = document.createElement("textarea");

  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();

  let didCopy = false;

  try {
    didCopy = document.execCommand("copy");
  } catch {
    didCopy = false;
  }

  document.body.removeChild(textarea);

  return didCopy;
}

function isConcretePreviewAccount(account: AdminAccountSummary) {
  return !account.accessId.startsWith("admin-preview-");
}

export function buildAdminPreviewProfile(
  account: AdminAccountSummary,
): ServerUserProfile {
  const scope = account.scope;
  const businessCapabilities = readAdminPreviewCapabilities(
    account.navigationItems,
    account.capabilities,
  );
  const businessNavigationItems = isConcretePreviewAccount(account) ? [...account.navigationItems] : account.navigationItems.filter((item) =>
    item.startsWith("business."),
  );

  return {
    userId: account.userId,
    displayName: account.userDisplayName,
    accountType: account.accountType,
    activeAccess: {
      accountId: account.accessId,
      accountType: account.accountType,
      position: account.position,
      positionDisplayName: account.positionDisplayName,
      displayName: account.accessDisplayName,
      scope,
      capabilities: businessCapabilities,
      navigationItems: businessNavigationItems,
      issuedAt: account.createdAt,
    },
    receivedAt: new Date().toISOString(),
  };
}

/**
 * Предпросмотр показывает раздел так же, как его видит сотрудник, поэтому права
 * должности берутся целиком. Настоящий гейт стоит на сервере: он сам разрешает
 * цель предпросмотра по заголовку и выдаёт права той же должности.
 *
 * У предпросмотра отдельной вкладки должности нет, поэтому берутся все рабочие
 * права: задача такого режима — увидеть вкладку целиком, а не глазами одной роли.
 */
function readAdminPreviewCapabilities(
  navigationItems: readonly AccountNavigationItem[],
  accountCapabilityFilter?: readonly AccountCapability[],
) {
  if (accountCapabilityFilter !== undefined) {
    return [...accountCapabilityFilter];
  }

  return navigationItems.length === 0
    ? []
    : accountCapabilities.filter((capability) =>
        capability.startsWith("business."),
      );
}

function formatTableRowCount(rowCount: number | null) {
  return rowCount === null ? "строк: неизвестно" : `${rowCount} строк`;
}

function formatRowsPage(rowsState: Extract<AdminDatabaseRowsLoadState, { status: "ready" }>) {
  const firstRowNumber = rowsState.offset + 1;
  const lastRowNumber = rowsState.offset + rowsState.rows.length;
  const total = rowsState.table.rowCount ?? "неизвестно";

  return `Показано ${firstRowNumber}-${lastRowNumber} из ${total}`;
}

function formatPrimaryKey(row: AdminDatabaseRow) {
  return formatDatabasePrimaryKey(row.primaryKey);
}

function formatDatabasePrimaryKey(
  primaryKey: Record<string, AdminDatabaseCellValue>,
) {
  const entries = Object.entries(primaryKey);

  if (entries.length === 0) {
    return "без primary key";
  }

  return entries
    .map(([name, value]) => `${name}=${value ?? "NULL"}`)
    .join(", ");
}

function readDatabaseCellClassName(column: AdminDatabaseColumn) {
  if (column.multiline) {
    return "admin-db-cell admin-db-cell-wide";
  }

  if (column.format === "date" || column.format === "date_time") {
    return "admin-db-cell admin-db-cell-date";
  }

  return "admin-db-cell";
}

function readInitialAdminDatabaseEditorValues(
  row: AdminDatabaseRow,
) {
  return Object.fromEntries(
    row.editorFields.map((field) => [field.name, field.value]),
  );
}

export function readDispatcherSubmissionPayload(
  formData: FormData,
  formDefinition: DispatcherFormDefinition,
): DispatcherSubmissionPayload {
  const payload: DispatcherSubmissionPayload = {};

  for (const field of formDefinition.fields) {
    const value = readOptionalFormValue(formData.get(field.name));
    const normalizedValue =
      value === undefined ? undefined : normalizeFormValue(value, field);

    if (normalizedValue !== undefined && normalizedValue.length > 0) {
      payload[field.name] = normalizedValue;
    }
  }

  if (formDefinition.id === "production") {
    for (const [fieldName, rawValue] of formData.entries()) {
      if (!isProductionBrandColumnFieldName(fieldName)) {
        continue;
      }

      const value = readOptionalFormValue(rawValue);

      if (value === undefined || value.length === 0) continue;

      payload[fieldName] = fieldName.includes("Fact")
        ? normalizeDecimalNumberForPayload(value) ?? value
        : value.trim().replace(/\s+/gu, " ");
    }
  }

  if (formDefinition.id === "visitor_exit") {
    const visitorEntryId = readOptionalFormValue(formData.get("visitorEntryId"));

    if (visitorEntryId !== undefined && visitorEntryId.length > 0) {
      payload.visitorEntryId = visitorEntryId;
    }
  }

  return payload;
}

function resetDispatcherForm(
  form: HTMLFormElement,
  formId: DispatcherFormId,
) {
  form.reset();

  const formIdControl = form.elements.namedItem("formId");

  if (formIdControl instanceof HTMLSelectElement) {
    formIdControl.value = formId;
  }
}

function readSubmissionSuccessMessage(result: {
  submission: DispatcherSubmission;
  source?: "remote" | "local_test";
}) {
  if (result.source === "local_test") {
    return "Сохранено в тестовом режиме.";
  }

  switch (result.submission.formId) {
    case "production":
      return "Выработка отправлена.";
    case "incident":
      return "Инцидент открыт.";
    case "incident_close":
      return "Инцидент закрыт.";
    case "visitor":
      return "Вход посетителя отмечен.";
    case "visitor_exit":
      return "Выход посетителя отмечен.";
    default:
      return "Данные отправлены.";
  }
}

function readEquipmentReportSuccessMessage(result: {
  submissions: DispatcherSubmission[];
  reportStatus: "created" | "updated";
  source?: "remote" | "local_test";
}) {
  const prefix =
    result.reportStatus === "updated"
      ? "Отчёт оборудования обновлён."
      : "Отчёт оборудования отправлен.";

  if (result.source === "local_test") {
    return "Отчёт сохранён в тестовом режиме.";
  }

  return prefix;
}

function readInputType(field: DispatcherFormField) {
  if (
    field.type === "number" ||
    field.type === "signed-number" ||
    field.type === "integer"
  ) {
    return "text";
  }

  if (
    field.type === "date" ||
    field.type === "month" ||
    field.type === "datetime-local"
  ) {
    return field.type;
  }

  return "text";
}

function readInputMode(field: DispatcherFormField) {
  if (field.type === "number" || field.type === "signed-number") {
    return "decimal";
  }

  if (field.type === "integer" || field.type === "month") {
    return "numeric";
  }

  return undefined;
}

function readInputPattern(field: DispatcherFormField) {
  if (field.type === "number") {
    return decimalNumberInputPattern;
  }

  if (field.type === "signed-number") {
    return signedDecimalNumberInputPattern;
  }

  if (field.type === "integer") {
    return integerInputPattern;
  }

  if (field.type === "month") {
    return "\\d{4}-\\d{1,2}|\\d{1,2}[./-]\\d{4}|\\d{4}[./]\\d{1,2}";
  }

  return undefined;
}

function readInputTitle(field: DispatcherFormField) {
  if (field.type === "number") {
    return decimalNumberInputTitle;
  }

  if (field.type === "signed-number") {
    return signedDecimalNumberInputTitle;
  }

  if (field.type === "integer") {
    return integerInputTitle;
  }

  return undefined;
}

function readInputPlaceholder(field: DispatcherFormField) {
  if (field.type === "month") {
    return "2026-06";
  }

  if (
    field.type === "number" ||
    field.type === "signed-number" ||
    field.type === "integer"
  ) {
    return "0";
  }

  return undefined;
}

function readInputMaxLength(field: DispatcherFormField) {
  if (field.maxLength !== undefined) {
    return field.maxLength;
  }

  if (field.type === "text") {
    return 240;
  }

  if (
    field.type === "number" ||
    field.type === "signed-number" ||
    field.type === "integer"
  ) {
    return 32;
  }

  if (field.type === "month") {
    return 10;
  }

  return undefined;
}

function readInputDefaultValue(field: DispatcherFormField) {
  if (field.type === "date") {
    return getTodayDateValue();
  }

  if (field.type === "datetime-local") {
    return getCurrentDateTimeLocalValue();
  }

  return undefined;
}

function buildInitialEquipmentFormPayload(
  form: DispatcherFormDefinition,
  equipmentOptions: readonly string[],
) {
  const storage = readBrowserEquipmentDraftStorage();
  const reportDate = getTodayDateValue();
  const equipment =
    readLastEquipmentOption({
      equipmentOptions,
      storage,
    }) ?? "";
  const reportPayload =
    equipment.length === 0
      ? {}
      : readEquipmentReportEntryPayload({
          equipment,
          form,
          reportDate,
          storage,
        });
  const draftPayload =
    equipment.length === 0
      ? {}
      : readEquipmentDraftPayload({
          equipment,
          form,
          reportDate,
          storage,
        });
  const savedDraft =
    hasEquipmentReportData(reportPayload) &&
    (!hasEquipmentReportData(draftPayload) ||
      !isEquipmentReportEntryDirty({
        currentPayload: draftPayload,
        form,
        reportPayload,
      }))
      ? reportPayload
      : draftPayload;

  return buildEquipmentFormPayload({
    equipment,
    form,
    savedDraft,
    todayDate: reportDate,
  });
}

function normalizeControlledFieldInput(value: string, field: DispatcherFormField) {
  if (field.type === "number") {
    return normalizeDecimalNumberInput(value);
  }

  if (field.type === "signed-number") {
    return normalizeSignedDecimalNumberInput(value);
  }

  if (field.type === "integer") {
    return normalizeIntegerInput(value);
  }

  return value;
}

function readBrowserEquipmentDraftStorage():
  | DispatcherEquipmentDraftStorage
  | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function normalizeFormValue(value: string, field: DispatcherFormField) {
  if (field.type === "month") {
    return normalizeMonthValue(value);
  }

  if (field.type === "number") {
    const normalized = normalizeDecimalNumberForPayload(value);

    return normalized === undefined || normalized.length === 0
      ? undefined
      : normalized;
  }

  if (field.type === "signed-number") {
    const normalized = normalizeSignedDecimalNumberForPayload(value);

    return normalized === undefined || normalized.length === 0
      ? undefined
      : normalized;
  }

  if (field.type === "integer") {
    return normalizeIntegerForPayload(value);
  }

  return value;
}

function normalizeMonthValue(value: string) {
  const trimmed = value.trim();
  const isoDateMatch = /^(\d{4})-(\d{1,2})-\d{1,2}$/.exec(trimmed);
  const isoMonthMatch = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  const monthYearMatch = /^(\d{1,2})[./-](\d{4})$/.exec(trimmed);
  const yearMonthMatch = /^(\d{4})[./](\d{1,2})$/.exec(trimmed);
  const match = isoDateMatch ?? isoMonthMatch ?? monthYearMatch ?? yearMonthMatch;

  if (match === null) {
    return trimmed;
  }

  const year =
    match === monthYearMatch ? readMonthYearYear(match[2]) : readMonthYearYear(match[1]);
  const month =
    match === monthYearMatch ? readMonthYearMonth(match[1]) : readMonthYearMonth(match[2]);

  if (year === undefined || month === undefined) {
    return trimmed;
  }

  return `${year}-${String(month).padStart(2, "0")}`;
}

function formatMonthDisplayInput(value: string) {
  const normalized = normalizeMonthValue(value);

  if (isCanonicalMonthValue(normalized)) {
    return formatCanonicalMonthForDisplay(normalized) ?? value;
  }

  const digits = value.replace(/\D/g, "").slice(0, 6);

  if (digits.length <= 2) {
    return digits;
  }

  return `${digits.slice(0, 2)}.${digits.slice(2)}`;
}

function formatCanonicalMonthForDisplay(value: string) {
  if (!isCanonicalMonthValue(value)) {
    return undefined;
  }

  return `${value.slice(5, 7)}.${value.slice(0, 4)}`;
}

function shiftMonthValue(value: string, offset: number) {
  const year = Number(value.slice(0, 4));
  const monthIndex = Number(value.slice(5, 7)) - 1;
  const date = new Date(year, monthIndex + offset, 1);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function getCurrentMonthValue() {
  const date = new Date();

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function isCanonicalMonthValue(value: string) {
  return /^\d{4}-\d{2}$/.test(value);
}

function getTodayDateValue() {
  const date = new Date();

  return formatDateInputValue(date);
}

function getCurrentDateTimeLocalValue() {
  const date = new Date();

  return `${formatDateInputValue(date)}T${formatTimeInputValue(date)}`;
}

function formatDateInputValue(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatTimeInputValue(date: Date) {
  return [
    String(date.getHours()).padStart(2, "0"),
    String(date.getMinutes()).padStart(2, "0"),
  ].join(":");
}

function readMonthYearYear(value: string | undefined) {
  return value !== undefined && /^\d{4}$/.test(value) ? value : undefined;
}

function readMonthYearMonth(value: string | undefined) {
  if (value === undefined || !/^\d{1,2}$/.test(value)) {
    return undefined;
  }

  const month = Number(value);

  return month >= 1 && month <= 12 ? month : undefined;
}

function formatDispatcherPayload(
  submission: DispatcherSubmission,
  forms: DispatcherFormDefinition[],
) {
  const form = forms.find((item) => item.id === submission.formId);

  if (form === undefined) {
    return Object.entries(submission.payload)
      .map(([name, value]) => `${name}: ${value}`)
      .join(" · ");
  }

  return form.fields
    .map((field) => {
      const value = submission.payload[field.name];

      return value === undefined ? undefined : `${field.label}: ${value}`;
    })
    .filter((value): value is string => value !== undefined)
    .join(" · ");
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function readCurrentMonthInputValue() {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function readPositiveDecimalInput(value: string) {
  const normalized = normalizeDecimalNumberForPayload(value);

  if (
    normalized === undefined ||
    !/^\d+(?:\.\d{1,2})?$/u.test(normalized)
  ) {
    return undefined;
  }

  const number = Number(normalized);

  return Number.isFinite(number) && number > 0 ? number : undefined;
}

function normalizeProductionPlanInput(value: string) {
  const normalized = normalizeDecimalNumberInput(value);
  const [integerPart, fractionPart] = normalized.split(".");

  return fractionPart === undefined
    ? integerPart
    : `${integerPart}.${fractionPart.slice(0, 2)}`;
}

function areSameProductionPlanDates(left: string[], right: string[]) {
  return left.length === right.length &&
    left.every((date, index) => date === right[index]);
}

function readProductionPlanScheduleDates(plan: ProductionPlanRevision) {
  return Array.from(
    new Set(
      productionCategories.flatMap((category) =>
        plan.schedules[category]?.dailyPlans.map((item) => item.date) ?? [],
      ),
    ),
  ).sort();
}

function readProductionPlanMonthParts(value: string) {
  const match = /^(\d{4})-(\d{2})$/u.exec(value);
  const year = Number(match?.[1]);
  const month = Number(match?.[2]);

  if (
    Number.isInteger(year) &&
    year >= 2000 &&
    year <= 2100 &&
    Number.isInteger(month) &&
    month >= 1 &&
    month <= 12
  ) {
    return { year, month };
  }

  const current = new Date();

  return { year: current.getFullYear(), month: current.getMonth() + 1 };
}

function formatProductionPlanMonthValue(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function shiftProductionPlanMonth(value: string, offset: -1 | 1) {
  const current = readProductionPlanMonthParts(value);
  const minimum = 2000 * 12;
  const maximum = 2100 * 12 + 11;
  const shifted = Math.min(
    maximum,
    Math.max(minimum, current.year * 12 + current.month - 1 + offset),
  );

  return formatProductionPlanMonthValue(
    Math.floor(shifted / 12),
    shifted % 12 + 1,
  );
}

function formatProductionPlanMonth(value: string) {
  const { year, month } = readProductionPlanMonthParts(value);

  return `${productionPlanMonthLabels[month - 1]} ${year}`;
}

function buildProductionPlanMonthDates(month: string) {
  const match = /^(\d{4})-(\d{2})$/u.exec(month);

  if (match === null) {
    return [];
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const dayCount = new Date(year, monthIndex + 1, 0).getDate();
  const weekdayFormatter = new Intl.DateTimeFormat("ru-RU", {
    weekday: "short",
  });

  return Array.from({ length: dayCount }, (_, index) => {
    const dayNumber = index + 1;
    const date = new Date(year, monthIndex, dayNumber);
    const weekday = date.getDay();

    return {
      date: `${month}-${String(dayNumber).padStart(2, "0")}`,
      dayNumber,
      weekdayLabel: weekdayFormatter.format(date).replace(".", ""),
      isWeekend: weekday === 0 || weekday === 6,
      calendarColumn: weekday === 0 ? 7 : weekday,
    };
  });
}

function formatDateOnly(value: string) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (parts !== null) {
    return `${parts[3]}.${parts[2]}.${parts[1]}`;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: 2,
  }).format(value);
}

function readBankMeasurementValue(value: number | undefined) {
  return value === undefined ? "" : String(value);
}

function formatOptionalNumber(value: number | undefined) {
  return value === undefined ? "—" : formatNumber(value);
}

function formatProductionFieldValue(
  field: DispatcherFormField,
  value: string | undefined,
) {
  const text = value?.trim();

  if (text === undefined || text.length === 0) {
    return "—";
  }

  if (
    field.type === "number" ||
    field.type === "signed-number" ||
    field.type === "integer"
  ) {
    const numberValue = Number(text);

    if (Number.isFinite(numberValue)) {
      return formatNumber(numberValue);
    }
  }

  return text;
}

function readOptionalFormValue(value: FormDataEntryValue | null) {
  const text = typeof value === "string" ? value.trim() : "";

  return text.length > 0 ? text : undefined;
}
