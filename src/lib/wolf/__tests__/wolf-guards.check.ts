/**
 * WOLF Guard Directory checks — data mapping, catalogue enablement, Ivanhoe provisioning.
 *
 * Run: npx tsx src/lib/wolf/__tests__/wolf-guards.check.ts
 */
import assert from "node:assert/strict";

import { isInternalOperationsView } from "@/lib/internal-operations-data";
import { getWorkspaceModuleEntry } from "@/lib/platform-workspaces/module-catalogue";
import {
  applyIvanhoeWorkspaceAllowedViews,
  isViewAllowedForWorkspaceGrants,
  viewsForWorkspaceEnablement,
} from "@/lib/workspace-enabled-views";
import { IVANHOE_SLUG } from "@/lib/wolf/ivanhoe-surface";
import { isSmartphoneAsset, type ManagedAsset } from "@/lib/asset-management-data";
import { IVANHOE_CLIENT_ID } from "@/lib/wolf/ivanhoe-surface";
import { ivanhoeEnabledModules, ivanhoeEnabledSubModules } from "@/lib/wolf/ivanhoe-provisioning";
import { mapWolfGuardRow } from "@/lib/wolf/guards-data";
import {
  WOLF_PHONE_ASSET_REGISTRY_DATA_PATH,
  wolfPhoneAssetRegistryFetchUrls,
} from "@/lib/wolf/wolf-customer-workspace-api-bases";
import {
  IVANHOE_PHONE_ASSET_TAG,
  toWolfRealtimePhoneAssetWire,
} from "@/lib/wolf/ivanhoe-phone-asset-wire";

const mapped = mapWolfGuardRow({
  id: "wgrd-test",
  workspace_id: "00000000-0000-4000-8000-000000000001",
  guard_code: "GRD-001",
  full_name: "Test Guard",
  phone: "+260700000000",
  email: "guard@example.com",
  national_id: "ID-1",
  site_assignment: "North gate",
  shift: "Day",
  notes: "",
  phone_asset_id: null,
  status: "inactive",
  deactivated_at: "2026-01-01T00:00:00.000Z",
  deactivated_by: "usr-1",
  created_at: "2025-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
});

assert.equal(mapped.id, "wgrd-test");
assert.equal(mapped.status, "inactive");
assert.equal(mapped.deactivatedAt, "2026-01-01T00:00:00.000Z");
assert.equal(mapped.guardCode, "GRD-001");

const toolsEntry = getWorkspaceModuleEntry("tools");
const guardSub = toolsEntry?.subModules.find((sub) => sub.id === "wolf-guard-directory");
assert.ok(guardSub, "tools module must expose wolf-guard-directory sub-module");
assert.equal(guardSub?.viewId, "wolf-guard-directory");
assert.ok(isInternalOperationsView("wolf-guard-directory"));

const enabledViews = viewsForWorkspaceEnablement(
  ivanhoeEnabledModules(),
  ivanhoeEnabledSubModules(),
);
assert.ok(
  enabledViews.includes("wolf-guard-directory"),
  "Ivanhoe default enablement must surface Guard Directory",
);
assert.ok(ivanhoeEnabledSubModules().includes("tools:wolf-guard-directory"));
assert.ok(ivanhoeEnabledSubModules().includes("tools:wolf-phone-asset-registry"));
assert.ok(ivanhoeEnabledSubModules().includes("tools:wolf-phone-link"));

const merged = applyIvanhoeWorkspaceAllowedViews(["home"], IVANHOE_SLUG, ivanhoeEnabledModules(), ivanhoeEnabledSubModules());
assert.ok(merged?.includes("wolf-phone-asset-registry"));
assert.ok(
  isViewAllowedForWorkspaceGrants("wolf-phone-asset-registry", ["home"], {
    workspaceSlug: IVANHOE_SLUG,
    enabledModules: ivanhoeEnabledModules(),
    enabledSubModules: ivanhoeEnabledSubModules(),
  }),
);

// Client-assigned smartphones must match before wolf/client column gate (regression).
const centralUnit311Phone: ManagedAsset = {
  id: "test-phone",
  assetTag: "WOLF-CLIENT-SMP-IvanhoeMine-ZIM-001",
  category: "Smartphone",
  location: "Zimbabwe",
  model: "Samsung Galaxy A54",
  serialNumber: "",
  operationalStatus: "Received Deployed",
  purchaseDate: "",
  firmwareVersion: "",
  drtk3BaseSerial: "",
  rtkCalibrationMode: "Uncalibrated",
  insuranceExpiry: "",
  lastMaintenanceDate: "",
  nextMaintenanceDue: "",
  totalFlightHours: 0,
  storageUsedGb: 0,
  assignedClientId: IVANHOE_CLIENT_ID,
  assignedToUserId: null,
  controlSource: "RC",
  description: "",
  notes: "",
  imei: "",
  purchaseCostUsd: null,
  vendorPurchasedFrom: "",
  vendorInvoiceNumber: "",
  business: "unit311",
  wolfAssetType: null,
};
assert.ok(isSmartphoneAsset(centralUnit311Phone));
assert.ok(centralUnit311Phone.assignedClientId === IVANHOE_CLIENT_ID);

const ivanhoeRealtimeUrls = wolfPhoneAssetRegistryFetchUrls("ivanhoe.wolfrealtime.com");
assert.ok(
  ivanhoeRealtimeUrls[0] === WOLF_PHONE_ASSET_REGISTRY_DATA_PATH,
  "WOLF realtime fetch tries page-scoped data route before /api",
);
assert.ok(
  ivanhoeRealtimeUrls.some((url) =>
    url.startsWith("https://ivanhoe.unit311central.com/guard-smartphones/phone-asset-registry/data"),
  ),
  "WOLF realtime fetch falls back to Unit311 customer host",
);

const wire = toWolfRealtimePhoneAssetWire({
  ...centralUnit311Phone,
  assetTag: IVANHOE_PHONE_ASSET_TAG,
  operationalStatus: "Received Deployed",
});
assert.equal(wire.assetTag, IVANHOE_PHONE_ASSET_TAG);
assert.equal(wire.status, "Received Deployed");

console.log("wolf-guards.check.ts — all assertions passed.");