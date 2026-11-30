/**
 * Smartphone Add Asset tag + category helpers.
 * Run: node --import tsx src/lib/__tests__/smartphone-add-asset.check.ts
 */
import assert from "node:assert/strict";

import {
  buildSmartphoneAssetTag,
  createBlankAsset,
  isSmartphoneAsset,
  SMARTPHONE_OPERATIONAL_STATUS_OPTIONS,
} from "@/lib/asset-management-data";

{
  assert.equal(isSmartphoneAsset({ category: "Smartphone" }), true);
  assert.equal(isSmartphoneAsset({ category: "Drone" }), false);
  const blank = createBlankAsset(["Smartphone"], ["Zimbabwe"], "Smartphone", "Zimbabwe");
  assert.equal(blank.operationalStatus, "Purchased, Not Received");
  console.log("ok  smartphone category detection + default status");
}

{
  const tag = buildSmartphoneAssetTag({
    business: "wolf",
    wolfAssetType: "client",
    clientName: "Ivanhoe Mine",
    location: "Zimbabwe",
    existingAssets: [],
  });
  assert.equal(tag, "WOLF-CLIENT-SMP-IvanhoeMine-ZIM-001");
  const second = buildSmartphoneAssetTag({
    business: "wolf",
    wolfAssetType: "client",
    clientName: "Ivanhoe Mine",
    location: "Zimbabwe",
    existingAssets: [{ category: "Smartphone", assetTag: tag }],
  });
  assert.equal(second, "WOLF-CLIENT-SMP-IvanhoeMine-ZIM-002");
  console.log("ok  smartphone asset tag format + sequencing");
}

{
  assert.equal(SMARTPHONE_OPERATIONAL_STATUS_OPTIONS.length, 3);
  console.log("ok  smartphone operational statuses");
}

console.log("\nAll smartphone-add-asset checks passed.");