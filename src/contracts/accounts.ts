export type AccountType = "admin" | "business_owner" | "worker" | "dispatcher";

export const accountPositions = [
  "administrator",
  "business_owner",
  "board_chair",
  "board_deputy_chair",
  "board_assignment_reviewer",
  "board_member",
  "general_director",
  "economist",
  "laboratory_assistant",
  "worker",
  "dispatcher",
] as const;

export type AccountPosition = string;

export const accountNavigationItems = [
  "admin.account_preview",
  "admin.accounts",
  "admin.navigation",
  "admin.database",
  "admin.user_actions",
  "business.overview",
  "business.dispatcher",
  "business.production",
  "business.work",
  "business.user_actions",
  "business.production_plan",
  "business.refractory_shop",
  "business.laboratory_results",
  "business.laboratory_review",
  "business.assignments",
  "business.board_assignments",
  "business.director_assignments",
  "business.collegium_assignments",
  "business.collegium_initiatives",
  "business.manager_initiatives",
  "business.personnel",
  "business.warehouse_1c",
  "business.railway_wagons",
  "business.product_warehouse",
  "business.nomenclature",
  "business.settings",
  "business.dispatcher_form",
] as const;

export type AccountNavigationItem = (typeof accountNavigationItems)[number];

export const accountCapabilities = [
  "platform.manage_users",
  "platform.manage_access",
  "platform.manage_navigation_order",
  "platform.manage_table_layouts",
  "platform.manage_incident_locations",
  "platform.manage_dispatcher_equipment",
  "platform.manage_warehouse_1c_brand_matches",
  "platform.manage_analytics_database",
  "platform.manage_integrations",
  "platform.view_audit",
  "platform.view_logs",
  "platform.use_debug_tools",
  "business.view_all_statistics",
  "business.view_notifications",
  "business.submit_forms",
  "business.submit_dispatcher_forms",
  "business.view_dispatcher_feed",
  "business.view_own_submissions",
  "business.view_user_actions",
  "business.manage_production_plan",
  "business.view_production",
  "business.submit_refractory_reports",
  "business.review_refractory_reports",
  "business.manage_laboratory_results",
  "business.review_raw_material_warehouse",
  "business.view_laboratory_results",
  "business.view_director_assignments",
  "business.view_director_assignment_registry",
  "business.manage_director_assignments",
  "business.execute_director_assignments",
  "business.view_collegium_assignments",
  "business.manage_collegium_assignments",
  "business.execute_collegium_assignments",
  "business.view_collegium_initiatives",
  "business.participate_collegium_initiatives",
  "business.manage_collegium_initiatives",
  "business.approve_collegium_initiatives",
  "business.view_manager_initiatives",
  "business.participate_manager_initiatives",
  "business.manage_manager_initiatives",
  "business.approve_manager_initiatives",
  "business.manage_personnel",
  "business.view_board_assignments",
  "business.create_board_assignments",
  "business.execute_board_assignments",
  "business.review_board_assignments",
  "business.view_warehouse_1c",
  "business.view_railway_wagons",
  "business.manage_railway_wagon_orders",
  "business.manage_railway_wagon_carriage",
  "business.approve_railway_wagon_logistics",
  "business.confirm_railway_wagon_movement",
  "business.view_product_warehouse",
  "business.enter_product_warehouse_output",
  "business.reserve_product_warehouse",
  "business.reserve_product_warehouse_all",
  "business.process_product_warehouse_reservations",
  "business.manage_product_brands",
  "business.manage_notification_settings",
  "business.view_overview_visitors",
] as const;

export type AccountCapability = (typeof accountCapabilities)[number];

export const boardAssignmentAccessLevels = [
  "none",
  "view",
  "create",
  "review",
] as const;

export type BoardAssignmentAccess =
  (typeof boardAssignmentAccessLevels)[number];

export type AccountScope =
  | {
      kind: "platform";
    }
  | {
      kind: "organization";
    };

export type ServerIssuedAccountAccess = {
  accountId: string;
  accountType: AccountType;
  position: AccountPosition;
  positionDisplayName: string;
  displayName: string;
  scope: AccountScope;
  capabilities: AccountCapability[];
  navigationItems: AccountNavigationItem[];
  issuedAt: string;
  expiresAt?: string;
};

export type DevAccessOption = {
  position: AccountPosition;
  positionDisplayName: string;
  accountType: AccountType;
  navigationItems: AccountNavigationItem[];
  capabilities: AccountCapability[];
};

export type AccountAccessResponse = {
  access: ServerIssuedAccountAccess;
};

export type AccountAccessErrorCode =
  | "unauthenticated"
  | "account_disabled"
  | "access_denied";

export type AccountAccessErrorResponse = {
  error: {
    code: AccountAccessErrorCode;
    message: string;
  };
};
