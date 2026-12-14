import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDevProfile,
  isDevAccessSessionExpired,
  type DevAccessOption,
} from "./devAccessProfile.js";

const dispatcherOption: DevAccessOption = {
  position: "dispatcher",
  positionDisplayName: "Диспетчер",
  accountType: "dispatcher",
  navigationItems: ["business.dispatcher_form"],
  capabilities: ["business.submit_dispatcher_forms"],
};

test("dispatcher dev profile exposes the 07:45 MSK expiry", () => {
  const profile = buildDevProfile(
    dispatcherOption,
    "2026-07-15T04:40:00.000Z",
  );

  assert.equal(
    profile.activeAccess.expiresAt,
    "2026-07-15T04:45:00.000Z",
  );
});

test("dispatcher dev session is rejected at the daily boundary", () => {
  const isExpired = isDevAccessSessionExpired(
    {
      option: dispatcherOption,
      createdAt: "2026-07-15T04:40:00.000Z",
    },
    new Date("2026-07-15T04:45:00.000Z"),
  );

  assert.equal(isExpired, true);
});

test("each chosen position is a separate test person, the same position stays one person", () => {
  const position = (id: string): DevAccessOption => ({
    position: id,
    positionDisplayName: id,
    accountType: "business_owner",
    navigationItems: ["business.product_warehouse"],
    capabilities: [],
  });
  const issuedAt = "2026-12-14T10:00:00.000Z";
  const sales = buildDevProfile(position("position-sales"), issuedAt);
  const warehouse = buildDevProfile(position("position-warehouse"), issuedAt);

  assert.equal(sales.userId, "dev-user-position-sales");
  assert.equal(sales.displayName, "Dev: position-sales");
  assert.notEqual(sales.userId, warehouse.userId);
  assert.notEqual(sales.activeAccess.accountId, warehouse.activeAccess.accountId);
  assert.equal(buildDevProfile(position("position-sales"), "2026-12-14T11:00:00.000Z").userId, sales.userId);
});
