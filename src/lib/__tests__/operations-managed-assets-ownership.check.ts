/**
 * Operations → Assets business ownership (Unit311 / WOLF Internal / WOLF Client).
 * Run: node --import tsx src/lib/__tests__/operations-managed-assets-ownership.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import {
  applyDefaultAssetOwnership,
  assetTagFor,
  businessLabelFromValue,
  businessValueFromLabel,
  createBlankAsset,
  createInitialAssetRegistry,
  stripWolfClassificationForUnit311,
  wolfTypeLabelFromValue,
  wolfTypeValueFromLabel,
  type ManagedAsset,
} from "@/lib/asset-management-data";

const root = process.cwd();

function read(rel: string) {
  return readFileSync(path.join(root, rel), "utf8");
}

{
  const blank = createBlankAsset(["Drone"], ["Oxford"]);
  assert.equal(blank.business, "unit311");
  assert.equal(blank.wolfAssetType, null);
  assert.equal(blank.description, "");
  console.log("ok  blank asset defaults to Unit311");
}

{
  const first = assetTagFor("Camera", "Zimbabwe");
  assert.equal(first, "CAM-ZWE-001");
  const second = assetTagFor("Camera", "Zimbabwe", [first]);
  assert.equal(second, "CAM-ZWE-002");
  const skip = assetTagFor("Camera", "Zimbabwe", [first, second]);
  assert.equal(skip, "CAM-ZWE-003");
  console.log("ok  asset tags sequence per category and location");
}

{
  const seeded = createInitialAssetRegistry().assets[0];
  assert.ok(seeded);
  const normalized = applyDefaultAssetOwnership({
    ...seeded,
    business: undefined as unknown as ManagedAsset["business"],
    wolfAssetType: undefined as unknown as ManagedAsset["wolfAssetType"],
  });
  assert.equal(normalized.business, "unit311");
  assert.equal(normalized.wolfAssetType, null);
  console.log("ok  legacy assets without classification default to Unit311");
}

{
  const wolfInternal = stripWolfClassificationForUnit311({
    ...createBlankAsset(["Drone"], ["Oxford"]),
    business: "wolf",
    wolfAssetType: "internal",
  });
  assert.equal(wolfInternal.business, "wolf");
  assert.equal(wolfInternal.wolfAssetType, "internal");

  const cleared = stripWolfClassificationForUnit311({
    ...wolfInternal,
    business: "unit311",
    wolfAssetType: "client",
  });
  assert.equal(cleared.business, "unit311");
  assert.equal(cleared.wolfAssetType, null);
  console.log("ok  Unit311 clears WOLF classification; WOLF Internal retained");
}

{
  assert.equal(businessValueFromLabel("WOLF"), "wolf");
  assert.equal(businessValueFromLabel("Unit311"), "unit311");
  assert.equal(businessLabelFromValue("wolf"), "WOLF");
  assert.equal(wolfTypeValueFromLabel("Internal"), "internal");
  assert.equal(wolfTypeValueFromLabel("Client"), "client");
  assert.equal(wolfTypeLabelFromValue("client"), "Client");
  console.log("ok  label/value helpers");
}

{
  const workspace = read("src/components/testflighthub/AssetManagementWorkspace.tsx");
  assert.match(workspace, /Add Asset/);
  assert.match(workspace, /Business/);
  assert.match(workspace, /WOLF Asset Type/);
  assert.match(workspace, /Client Name/);
  assert.match(workspace, /Description/);
  assert.match(workspace, /EditableSelectField/);
  assert.match(workspace, /ASSET_BUSINESS_LABELS/);
  assert.match(workspace, /WOLF_ASSET_TYPE_LABELS/);
  assert.match(workspace, /addForm\.business === "wolf"/);
  assert.match(workspace, /onAssetPersist/);
  console.log("ok  Add Asset modal exposes ownership, client, description, editable lists");
}

{
  const data = read("src/lib/asset-management-data.ts");
  assert.match(data, /"Drone"/);
  assert.match(data, /"Zimbabwe"/);
  assert.doesNotMatch(data, /DEFAULT_ASSET_CATEGORIES = \[[^\]]*\"Aircraft\"/);
  console.log("ok  defaults use Drone category and include Zimbabwe");
}

{
  const migration = read("supabase/migrations/232_operations_managed_assets.sql");
  assert.match(migration, /operations_managed_assets/);
  assert.match(migration, /business/);
  assert.match(migration, /wolf_asset_type/);
  const migrations = read("src/lib/internal-db-migrations.ts");
  assert.match(migrations, /OPERATIONS_MANAGED_ASSETS_MIGRATION_PATH/);
  assert.match(migrations, /ensureOperationsManagedAssetsTable/);
  const route = read("src/app/api/operations/managed-assets/route.ts");
  assert.match(route, /listOperationsManagedAssets/);
  assert.match(route, /upsertOperationsManagedAsset/);
  console.log("ok  persistence migration + API wiring present");
}

console.log("\nAll operations-managed-assets-ownership checks passed.");
