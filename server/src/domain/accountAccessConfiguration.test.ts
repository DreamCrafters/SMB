import assert from "node:assert/strict";
import test from "node:test";
import {
  accountTypeByPosition,
  combinePositionAccessDefinitions,
  hasNavigationAccessLevels,
  isNavigationAccessLevel,
  nonAdminNavigationItems,
  navigationItemsByAccountType,
  readBoardAssignmentAccess,
  readProductWarehouseAccess,
  readRailwayWagonAccess,
  readRawMaterialWarehouseReviewAccess,
  resolveCapabilitiesForPosition,
  resolveCapabilitiesForNavigation,
  resolveCapabilitiesForNavigationLevel,
  resolveMaximumCapabilitiesForNavigation,
  resolveNavigationForPosition,
  delegableAdminNavigationItems,
  readAdminNavigationItems,
  validateAdminNavigationItems,
  validatePositionNavigationItems,
} from "./accountAccessConfiguration.js";
import { isRailwayWagonAccess } from "../contracts/railwayWagons.js";
import { readAssignmentInboxAccess, readDirectorAssignmentAccess } from "../contracts/directorAssignments.js";
import { readInitiativeAccess } from "../contracts/collegiumInitiatives.js";

test("registry tabs send and control, «Поручения» sources execute", () => {
  assert.deepEqual(resolveCapabilitiesForPosition("general_director", ["business.director_assignments"], "none", { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "manage" }),
    ["business.view_director_assignments", "business.view_director_assignment_registry", "business.manage_director_assignments"]);
  assert.deepEqual(resolveCapabilitiesForPosition("custom", ["business.assignments"], ["director", "collegium"], { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none" }), [
    "business.view_director_assignments", "business.execute_director_assignments",
    "business.view_collegium_assignments", "business.execute_collegium_assignments",
  ]);
  // Sources grant nothing without the tab, and the tab grants nothing without sources.
  assert.deepEqual(resolveCapabilitiesForPosition("custom", [], ["director"], { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none" }), []);
  assert.deepEqual(resolveCapabilitiesForPosition("custom", ["business.assignments"], "none", { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none" }), []);
  const both = resolveCapabilitiesForPosition("custom", ["business.director_assignments", "business.assignments"], ["director"], { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "manage" });
  assert.deepEqual(new Set(both), new Set(["business.view_director_assignments", "business.view_director_assignment_registry", "business.manage_director_assignments", "business.execute_director_assignments"]));
});

test("the director registry tab shows the whole registry and its level adds control (задача 146)", () => {
  const navigation = ["business.director_assignments"] as const;
  const view = resolveCapabilitiesForPosition("board_member", [...navigation], "none", { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "view" });
  assert.deepEqual(view, ["business.view_director_assignments", "business.view_director_assignment_registry"]);
  assert.equal(readDirectorAssignmentAccess(view, navigation), "view");
  const manage = resolveCapabilitiesForPosition("custom", [...navigation], "none", { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "manage" });
  assert.equal(readDirectorAssignmentAccess(manage, navigation), "manage");
  // Positions saved before the level have control without the registry right; they read back as control.
  assert.equal(readDirectorAssignmentAccess(["business.view_director_assignments", "business.manage_director_assignments"], navigation), "manage");
  // A bare tab (no level yet) is view, and a level without the tab grants nothing.
  assert.deepEqual(resolveCapabilitiesForPosition("custom", [...navigation], "none", { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none" }), view);
  assert.deepEqual(resolveCapabilitiesForPosition("custom", [], "none", { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "manage" }), []);
  assert.equal(readDirectorAssignmentAccess(manage, []), "none");
  for (const level of ["view", "manage"]) assert.equal(isNavigationAccessLevel(navigation[0], level), true, level);
  for (const level of ["none", "receive", "review", ["view"], null]) assert.equal(isNavigationAccessLevel(navigation[0], level), false, JSON.stringify(level));
  assert.deepEqual(resolveCapabilitiesForNavigationLevel(navigation[0], "view"), view);
  assert.deepEqual(new Set(resolveCapabilitiesForNavigationLevel(navigation[0], "manage")), new Set(manage));
  assert.deepEqual(new Set(resolveMaximumCapabilitiesForNavigation(navigation[0])), new Set(manage));
});

test("«Поручения» sources survive a capability round trip and validate as levels", () => {
  const navigation = ["business.assignments"] as const;
  for (const sources of [["director"], ["collegium"], ["board"], ["director", "collegium", "board"]] as const) {
    const capabilities = resolveCapabilitiesForPosition("custom", [...navigation], [...sources], { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none" });
    assert.deepEqual(readAssignmentInboxAccess(capabilities, navigation), sources);
    assert.equal(isNavigationAccessLevel(navigation[0], [...sources]), true);
  }
  // Задача 131: the tab may stay without sources and then shows only controlled registers.
  assert.equal(isNavigationAccessLevel(navigation[0], "none"), true);
  for (const value of [[], ["director", "director"], ["send"], "director", null]) {
    assert.equal(isNavigationAccessLevel(navigation[0], value), false, JSON.stringify(value));
  }
  assert.equal(readAssignmentInboxAccess(["business.execute_director_assignments"], []), "none");
  // The view right alone, e.g. from the sending tab, is not a source.
  assert.equal(readAssignmentInboxAccess(["business.view_director_assignments"], navigation), "none");
  assert.deepEqual(resolveCapabilitiesForNavigationLevel(navigation[0], "board"), ["business.view_board_assignments", "business.execute_board_assignments"]);
  assert.deepEqual(resolveCapabilitiesForNavigationLevel(navigation[0], "unknown"), []);
  assert.deepEqual(new Set(resolveMaximumCapabilitiesForNavigation(navigation[0])), new Set([
    "business.view_director_assignments", "business.execute_director_assignments",
    "business.view_collegium_assignments", "business.execute_collegium_assignments",
    "business.view_board_assignments", "business.execute_board_assignments",
    "business.manage_director_assignments", "business.manage_collegium_assignments",
    "business.create_board_assignments", "business.review_board_assignments",
  ]));
  assert.deepEqual(resolveMaximumCapabilitiesForNavigation("business.collegium_assignments"), [
    "business.view_collegium_assignments", "business.manage_collegium_assignments",
  ]);
});

test("board execution combines with board creation or review in one position", () => {
  const navigation = ["business.assignments", "business.board_assignments"] as const;
  assert.deepEqual(new Set(resolveCapabilitiesForPosition("custom", [...navigation], ["board"], { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none", boardAssignmentAccess: "review" })), new Set([
    "business.view_board_assignments", "business.create_board_assignments", "business.review_board_assignments", "business.execute_board_assignments",
  ]));
  assert.equal(isNavigationAccessLevel("business.board_assignments", "execute"), false);
  assert.equal(readBoardAssignmentAccess(["business.view_board_assignments", "business.execute_board_assignments"], ["business.board_assignments"]), "view");
});

test("multiple positions combine navigation and capabilities in one account", () => {
  assert.deepEqual(
    combinePositionAccessDefinitions([
      {
        accountType: "worker",
        navigationItems: ["business.work"],
        capabilities: ["business.submit_forms"],
      },
      {
        accountType: "business_owner",
        navigationItems: ["business.overview", "business.work"],
        capabilities: ["business.view_all_statistics"],
      },
    ]),
    {
      accountType: "business_owner",
      navigationItems: ["business.work", "business.overview"],
      capabilities: ["business.submit_forms", "business.view_all_statistics"],
    },
  );
});

test("a position keeps every railway role alongside board access when recomputed", () => {
  const navigationItems = [
    "business.railway_wagons",
    "business.board_assignments",
  ] as const;
  const capabilities = [
    "business.view_railway_wagons",
    "business.manage_railway_wagon_orders",
    "business.manage_railway_wagon_carriage",
    "business.view_board_assignments",
    "business.create_board_assignments",
  ] as const;
  const railwayAccess = readRailwayWagonAccess([...capabilities], [...navigationItems]);
  assert.deepEqual(railwayAccess, ["sales", "carrier"]);
  const recomputed = resolveCapabilitiesForPosition(
    "position-mixed", [...navigationItems], "none", {
      collegiumInitiativeAccess: "none", managerInitiativeAccess: "none",
      directorAssignmentAccess: "none",
      boardAssignmentAccess: "create",
      adminNavigationItems: [],
      showOverviewVisitors: false,
      canReviewRawMaterialWarehouse: false,
      railwayWagonAccess: railwayAccess,
    },
  );
  assert.deepEqual(new Set(recomputed), new Set(capabilities));
});

test("railway access accepts legacy levels and only nonempty unique role sets", () => {
  for (const value of ["none", "view", "sales", "carrier", "logistics", "dispatcher",
    ["sales"], ["sales", "carrier"], ["sales", "carrier", "logistics", "dispatcher"]]) {
    assert.equal(isRailwayWagonAccess(value), true, JSON.stringify(value));
  }
  for (const value of [[], ["sales", "sales"], ["view", "sales"], ["none"],
    ["review"], ["sales", "platform.manage_access"], [null], {}, null, true, 1]) {
    assert.equal(isRailwayWagonAccess(value), false, JSON.stringify(value));
  }
  assert.equal(isNavigationAccessLevel("business.railway_wagons", ["sales", "carrier"]), true);
  assert.equal(isNavigationAccessLevel("business.board_assignments", ["create", "review"]), false);
  assert.equal(isNavigationAccessLevel("business.settings", ["sales"]), false);
  assert.deepEqual(resolveCapabilitiesForPosition("custom", [], "none", {
    collegiumInitiativeAccess: "none", managerInitiativeAccess: "none",
    directorAssignmentAccess: "none",
    boardAssignmentAccess: "none",
    adminNavigationItems: [],
    showOverviewVisitors: false,
    railwayWagonAccess: ["sales", "carrier"],
  }), []);
  assert.equal(readRailwayWagonAccess(["business.manage_railway_wagon_orders"], []), "none");
});

test("product warehouse roles are granted by the level of the tab and read back from capabilities (задача 161)", () => {
  const base = {
    collegiumInitiativeAccess: "none",
    managerInitiativeAccess: "none",
    directorAssignmentAccess: "none",
  } as const;
  // A bare tab is view only.
  assert.deepEqual(
    resolveCapabilitiesForPosition("custom", ["business.product_warehouse"], "none", base),
    ["business.view_product_warehouse"],
  );
  const capabilities = resolveCapabilitiesForPosition("custom", ["business.product_warehouse"], "none", {
    ...base,
    productWarehouseAccess: ["sales", "warehouse"],
  });
  assert.deepEqual(capabilities, [
    "business.view_product_warehouse",
    "business.reserve_product_warehouse",
    "business.process_product_warehouse_reservations",
  ]);
  assert.deepEqual(readProductWarehouseAccess(capabilities, ["business.product_warehouse"]), ["sales", "warehouse"]);
  assert.equal(readProductWarehouseAccess(["business.view_product_warehouse", "business.enter_product_warehouse_output"], ["business.product_warehouse"]), "output");
  assert.equal(readProductWarehouseAccess(["business.view_product_warehouse"], ["business.product_warehouse"]), "view");
  // Without the tab the roles give nothing.
  assert.equal(readProductWarehouseAccess(capabilities, []), "none");
  assert.deepEqual(resolveCapabilitiesForPosition("custom", [], "none", { ...base, productWarehouseAccess: ["output"] }), []);

  assert.equal(isNavigationAccessLevel("business.product_warehouse", ["output", "warehouse"]), true);
  assert.equal(isNavigationAccessLevel("business.product_warehouse", "director"), true);
  assert.equal(isNavigationAccessLevel("business.product_warehouse", "none"), false);
  assert.equal(isNavigationAccessLevel("business.product_warehouse", ["keeper"]), false);
  assert.deepEqual(new Set(resolveMaximumCapabilitiesForNavigation("business.product_warehouse")), new Set([
    "business.view_product_warehouse",
    "business.enter_product_warehouse_output",
    "business.reserve_product_warehouse",
    "business.reserve_product_warehouse_all",
    "business.process_product_warehouse_reservations",
  ]));
  assert.deepEqual(resolveCapabilitiesForNavigationLevel("business.product_warehouse", "warehouse"), [
    "business.view_product_warehouse",
    "business.process_product_warehouse_reservations",
  ]);
});

test("the nomenclature tab grants the brand journal right and has no levels", () => {
  const base = {
    collegiumInitiativeAccess: "none",
    managerInitiativeAccess: "none",
    directorAssignmentAccess: "none",
  } as const;
  assert.deepEqual(
    resolveCapabilitiesForPosition("custom", ["business.nomenclature"], "none", base),
    ["business.manage_product_brands"],
  );
  assert.deepEqual(resolveCapabilitiesForPosition("custom", [], "none", base), []);
  assert.deepEqual(resolveMaximumCapabilitiesForNavigation("business.nomenclature"), ["business.manage_product_brands"]);
  assert.equal(hasNavigationAccessLevels("business.nomenclature"), false);
  assert.equal(isNavigationAccessLevel("business.nomenclature", "view"), false);
  assert.equal(nonAdminNavigationItems.includes("business.nomenclature"), true);
});

test("executive positions use the business owner workspace", () => {
  assert.equal(accountTypeByPosition.board_chair, "business_owner");
  assert.equal(accountTypeByPosition.board_deputy_chair, "business_owner");
  assert.equal(accountTypeByPosition.board_assignment_reviewer, "business_owner");
  assert.equal(accountTypeByPosition.board_member, "business_owner");
  assert.equal(accountTypeByPosition.general_director, "business_owner");
  assert.equal(accountTypeByPosition.economist, "business_owner");
});

test("production section grants only the read-only catalog capability", () => {
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.production"]), [
    "business.view_production",
  ]);
});

test("positions accept only working navigation selected by an administrator", () => {
  assert.equal(
    navigationItemsByAccountType.business_owner.includes("business.user_actions"),
    false,
  );
  assert.equal(
    validatePositionNavigationItems([
      "business.overview",
    ]),
    true,
  );
  assert.equal(
    validatePositionNavigationItems([
      "admin.database",
    ]),
    false,
  );
  assert.equal(validatePositionNavigationItems([]), true);
  assert.equal(
    validatePositionNavigationItems([
      "business.overview",
      "business.dispatcher_form",
    ]),
    true,
  );
  assert.equal(
    validatePositionNavigationItems([
      "business.overview",
      "business.dispatcher",
      "business.work",
      "business.user_actions",
    ]),
    true,
  );
  assert.equal(
    validatePositionNavigationItems([
      "business.dispatcher_form",
    ]),
    true,
  );
  assert.equal(
    validatePositionNavigationItems([
      "business.overview",
      "business.production_plan",
      "business.refractory_shop",
    ]),
    true,
  );
  assert.equal(
    validatePositionNavigationItems(["business.overview", "admin.database"]),
    false,
  );
});

test("position admin sections grant exactly the sections chosen by the root admin", () => {
  assert.deepEqual(
    resolveNavigationForPosition(["business.overview"], ["admin.accounts"]),
    ["business.overview", "admin.accounts"],
  );
  assert.deepEqual(
    resolveCapabilitiesForPosition(
      "position-delegated-admin",
      ["business.overview"],
      "none",
      { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none", boardAssignmentAccess: "none", adminNavigationItems: ["admin.accounts"] },
    ),
    [
      "business.view_all_statistics",
      "business.view_notifications",
      "business.view_dispatcher_feed",
      "platform.manage_users",
      "platform.manage_access",
      "platform.manage_table_layouts",
      "platform.manage_incident_locations",
      "platform.manage_dispatcher_equipment",
      "platform.manage_warehouse_1c_brand_matches",
      "business.view_overview_visitors",
    ],
  );
  // Admin items in the working set are dropped: only the root-owned set grants sections.
  assert.deepEqual(
    resolveNavigationForPosition(
      ["business.overview", "admin.database", "admin.user_actions"],
      ["admin.accounts"],
    ),
    ["business.overview", "admin.accounts"],
  );
  assert.deepEqual(
    resolveNavigationForPosition(["business.overview"], ["admin.database", "admin.account_preview"]),
    ["business.overview", "admin.account_preview", "admin.database"],
  );
  assert.deepEqual(
    resolveCapabilitiesForPosition(
      "position-delegated-admin",
      [],
      "none",
      { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none", boardAssignmentAccess: "none", adminNavigationItems: ["admin.database", "admin.user_actions"] },
    ),
    ["platform.view_audit", "platform.manage_analytics_database"],
  );
});

test("admin section sets from storage or requests accept only known sections", () => {
  assert.deepEqual(readAdminNavigationItems('["admin.navigation","admin.accounts","business.overview"]'), [
    "admin.accounts",
    "admin.navigation",
  ]);
  assert.deepEqual(readAdminNavigationItems("not json"), []);
  assert.deepEqual(validateAdminNavigationItems(["admin.database"]), ["admin.database"]);
  assert.equal(validateAdminNavigationItems(["admin.database", "admin.database"]), undefined);
  assert.equal(validateAdminNavigationItems(["business.overview"]), undefined);
  assert.equal(validateAdminNavigationItems("admin.database"), undefined);
});

test("system administrator keeps every navigation-derived root capability when recomputed", () => {
  assert.deepEqual(
    resolveCapabilitiesForPosition(
      "administrator",
      navigationItemsByAccountType.admin,
      "none",
      { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none", boardAssignmentAccess: "none", adminNavigationItems: [...delegableAdminNavigationItems] },
    ),
    [
      "platform.manage_users",
      "platform.manage_access",
      "platform.manage_table_layouts",
      "platform.manage_incident_locations",
      "platform.manage_dispatcher_equipment",
      "platform.manage_warehouse_1c_brand_matches",
      "platform.manage_navigation_order",
      "platform.manage_analytics_database",
      "platform.view_audit",
    ],
  );
});

test("navigation selection expands only to its server capabilities", () => {
  assert.deepEqual(resolveCapabilitiesForNavigation(["admin.account_preview"]), []);
  assert.deepEqual(resolveCapabilitiesForNavigation(["admin.accounts"]), [
    "platform.manage_users",
    "platform.manage_access",
    "platform.manage_table_layouts",
    "platform.manage_incident_locations",
    "platform.manage_dispatcher_equipment",
    "platform.manage_warehouse_1c_brand_matches",
  ]);
  assert.deepEqual(resolveCapabilitiesForNavigation(["admin.user_actions"]), [
    "platform.view_audit",
  ]);
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.user_actions"]), [
    "business.view_user_actions",
  ]);
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.production_plan"]), [
    "business.manage_production_plan",
  ]);
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.refractory_shop"]), [
    "business.submit_refractory_reports",
  ]);
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.laboratory_results"]), [
    "business.manage_laboratory_results",
  ]);
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.laboratory_review"]), [
    "business.view_laboratory_results",
  ]);
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.board_assignments"]), [
    "business.view_board_assignments",
  ]);
  assert.deepEqual(resolveCapabilitiesForNavigation(["business.dispatcher_form"]), [
    "business.submit_dispatcher_forms",
    "business.view_dispatcher_feed",
    "business.review_refractory_reports",
  ]);
});

test("raw material warehouse review is a stable capability without general laboratory mutations", () => {
  assert.deepEqual(
    resolveCapabilitiesForPosition(
      "warehouse-position",
      ["business.laboratory_results"],
      "none",
      {
        collegiumInitiativeAccess: "none", managerInitiativeAccess: "none",
        directorAssignmentAccess: "none",
        boardAssignmentAccess: "none",
        adminNavigationItems: [],
        showOverviewVisitors: false,
        canReviewRawMaterialWarehouse: true,
      },
    ),
    ["business.review_raw_material_warehouse"],
  );
  assert.equal(
    readRawMaterialWarehouseReviewAccess([
      "business.review_raw_material_warehouse",
    ]),
    true,
  );
});

test("board assignment actions are derived from the selected access variant", () => {
  const navigationItems = ["business.board_assignments"] as const;

  assert.deepEqual(
    resolveCapabilitiesForPosition(
      "position-observer",
      [...navigationItems],
      "none",
      { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none", boardAssignmentAccess: "view" },
    ),
    [
      "business.view_board_assignments",
    ],
  );
  assert.deepEqual(
    resolveCapabilitiesForPosition(
      "position-secretary",
      [...navigationItems],
      "none",
      { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none", boardAssignmentAccess: "create" },
    ),
    [
      "business.view_board_assignments",
      "business.create_board_assignments",
    ],
  );
  // Board execution is a «Поручения» source, not a variant of the board tab.
  assert.deepEqual(
    resolveCapabilitiesForPosition(
      "position-executor",
      ["business.assignments"],
      ["board"],
      { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none" },
    ),
    [
      "business.view_board_assignments",
      "business.execute_board_assignments",
    ],
  );
  assert.deepEqual(
    resolveCapabilitiesForPosition(
      "position-reviewer",
      [...navigationItems],
      "none",
      { collegiumInitiativeAccess: "none", managerInitiativeAccess: "none", directorAssignmentAccess: "none", boardAssignmentAccess: "review" },
    ),
    [
      "business.view_board_assignments",
      "business.create_board_assignments",
      "business.review_board_assignments",
    ],
  );
});

test("stored board assignment capabilities resolve to one editable access variant", () => {
  assert.equal(readBoardAssignmentAccess([], []), "none");
  assert.equal(
    readBoardAssignmentAccess(
      ["business.view_board_assignments"],
      ["business.board_assignments"],
    ),
    "view",
  );
  assert.equal(
    readBoardAssignmentAccess(
      [
        "business.view_board_assignments",
        "business.create_board_assignments",
      ],
      ["business.board_assignments"],
    ),
    "create",
  );
  // Execution is a «Поручения» source now; the board tab reads it as plain viewing.
  assert.equal(
    readBoardAssignmentAccess(
      [
        "business.view_board_assignments",
        "business.execute_board_assignments",
      ],
      ["business.board_assignments"],
    ),
    "view",
  );
  assert.equal(
    readBoardAssignmentAccess(
      [
        "business.view_board_assignments",
        "business.create_board_assignments",
        "business.review_board_assignments",
      ],
      ["business.board_assignments"],
    ),
    "review",
  );
});

test("tab preview shows every level at once, a chosen level shows only its own", () => {
  const everything = resolveMaximumCapabilitiesForNavigation(
    "business.railway_wagons",
  );
  assert.ok(everything.includes("business.manage_railway_wagon_orders"));
  assert.ok(everything.includes("business.manage_railway_wagon_carriage"));
  assert.ok(everything.includes("business.approve_railway_wagon_logistics"));
  assert.ok(everything.includes("business.confirm_railway_wagon_movement"));

  const carrier = resolveCapabilitiesForNavigationLevel(
    "business.railway_wagons",
    "carrier",
  );
  assert.ok(carrier.includes("business.view_railway_wagons"));
  assert.ok(carrier.includes("business.manage_railway_wagon_carriage"));
  assert.ok(!carrier.includes("business.manage_railway_wagon_orders"));

  // Уровень чужой вкладки не добавляет ничего.
  assert.deepEqual(
    resolveCapabilitiesForNavigationLevel("business.railway_wagons", "review"),
    resolveCapabilitiesForNavigationLevel("business.railway_wagons", "view"),
  );

  const reviewer = resolveCapabilitiesForNavigationLevel(
    "business.board_assignments",
    "review",
  );
  assert.ok(reviewer.includes("business.review_board_assignments"));
  assert.ok(reviewer.includes("business.create_board_assignments"));
  assert.ok(!reviewer.includes("business.execute_board_assignments"));
});

test("collegium initiative levels are cumulative and read back by the highest right", () => {
  const navigation = ["business.collegium_initiatives"] as const;
  const resolve = (level: "none" | "view" | "participant" | "secretary" | "chair") =>
    resolveCapabilitiesForPosition("custom", [...navigation], "none", {
      collegiumInitiativeAccess: level, managerInitiativeAccess: "none",
      directorAssignmentAccess: "none",
    });

  assert.deepEqual(resolve("view"), ["business.view_collegium_initiatives"]);
  assert.deepEqual(resolve("chair"), [
    "business.view_collegium_initiatives",
    "business.participate_collegium_initiatives",
    "business.manage_collegium_initiatives",
    "business.approve_collegium_initiatives",
  ]);
  // An enabled tab never grants less than view.
  assert.deepEqual(resolve("none"), ["business.view_collegium_initiatives"]);
  for (const level of ["view", "participant", "secretary", "chair"] as const) {
    assert.equal(readInitiativeAccess("collegium", resolve(level), navigation), level);
    assert.equal(isNavigationAccessLevel(navigation[0], level), true);
  }
  assert.equal(isNavigationAccessLevel(navigation[0], "none"), false);
  assert.equal(isNavigationAccessLevel(navigation[0], "owner"), false);
  // Without the tab the level grants nothing and reads back as none.
  assert.deepEqual(
    resolveCapabilitiesForPosition("custom", [], "none", {
      collegiumInitiativeAccess: "chair", managerInitiativeAccess: "none",
      directorAssignmentAccess: "none",
    }),
    [],
  );
  assert.equal(readInitiativeAccess("collegium", resolve("chair"), []), "none");

  // Two positions combine to the higher level.
  const combined = combinePositionAccessDefinitions([
    { accountType: "business_owner", navigationItems: [...navigation], capabilities: resolve("participant") },
    { accountType: "business_owner", navigationItems: [...navigation], capabilities: resolve("secretary") },
  ]);
  assert.equal(
    readInitiativeAccess("collegium", combined.capabilities, combined.navigationItems),
    "secretary",
  );

  // Tab preview shows the maximum, level preview the cumulative set of that level.
  assert.deepEqual(resolveMaximumCapabilitiesForNavigation(navigation[0]), resolve("chair"));
  assert.deepEqual(resolveCapabilitiesForNavigationLevel(navigation[0], "secretary"), resolve("secretary"));
});
