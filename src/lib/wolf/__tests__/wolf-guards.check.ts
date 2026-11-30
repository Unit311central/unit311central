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
import { ivanhoeEnabledModules, ivanhoeEnabledSubModules } from "@/lib/wolf/ivanhoe-provisioning";
import { mapWolfGuardRow } from "@/lib/wolf/guards-data";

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

console.log("wolf-guards.check.ts — all assertions passed.");