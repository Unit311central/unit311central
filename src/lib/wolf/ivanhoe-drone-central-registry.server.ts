import "server-only";

import {
  isAircraftAsset,
  isSmartphoneAsset,
  type ManagedAsset,
} from "@/lib/asset-management-data";
import { listOperationsManagedAssetsForWorkspaceId } from "@/lib/operations-managed-assets-service";
import { findWorkspaceBySlug, INTERNAL_WORKSPACE_SLUG } from "@/lib/workspace-host";
import { IVANHOE_CLIENT_ID } from "@/lib/wolf/ivanhoe-surface";

/**
 * WOLF client drone assigned to Ivanhoe Mine: either an explicit generated tag
 * or an aircraft assigned to the Ivanhoe client. Phones never match.
 */
export function isIvanhoeDroneAsset(asset: ManagedAsset): boolean {
  if (isSmartphoneAsset(asset)) return false;
  const tag = asset.assetTag.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const tagMatches =
    tag.includes("wolf") &&
    tag.includes("client") &&
    tag.includes("ivanhoe") &&
    (tag.includes("drone") || tag.includes("drn"));
  return tagMatches || (asset.assignedClientId === IVANHOE_CLIENT_ID && isAircraftAsset(asset));
}

/** All Ivanhoe WOLF drones in Central Operations → Assets. */
export async function listIvanhoeDroneAssetsForWolfRealtime(): Promise<ManagedAsset[]> {
  const centralWorkspace = await findWorkspaceBySlug(INTERNAL_WORKSPACE_SLUG);
  if (!centralWorkspace) {
    throw new Error("Unit311 Central workspace is unavailable.");
  }

  const centralAssets = await listOperationsManagedAssetsForWorkspaceId(centralWorkspace.id);
  return centralAssets.filter(isIvanhoeDroneAsset);
}
