import "server-only";

import { randomUUID } from "node:crypto";

import {
  type AssetOperationalStatus,
  type ManagedAsset,
} from "@/lib/asset-management-data";
import {
  deleteOperationsManagedAsset,
  listOperationsManagedAssetsForWorkspaceId,
  upsertOperationsManagedAsset,
} from "@/lib/operations-managed-assets-service";
import { INTERNAL_WORKSPACE_SLUG, findWorkspaceBySlug } from "@/lib/workspace-host";
import { isIvanhoeDroneAsset } from "@/lib/wolf/ivanhoe-drone-central-registry.server";
import { IVANHOE_DRONE_OPERATIONAL_STATUS_OPTIONS } from "@/lib/wolf/ivanhoe-drone-asset-wire";
import { IVANHOE_CLIENT_ID, IVANHOE_COUNTRY } from "@/lib/wolf/ivanhoe-surface";

const DEFAULT_DRONE_MODEL = "DJI Matrice 350 RTK";
const DEFAULT_DRONE_STATUS: AssetOperationalStatus = "Standby";

export type IvanhoeDroneAssetWrite = {
  id?: string;
  assetTag?: string;
  model?: string;
  serialNumber?: string;
  operationalStatus?: string;
};

function normalizeStatus(
  value: string | undefined,
  fallback: AssetOperationalStatus,
): AssetOperationalStatus {
  const match = IVANHOE_DRONE_OPERATIONAL_STATUS_OPTIONS.find((option) => option === value);
  return match ?? fallback;
}

function nextAssetTag(assets: ManagedAsset[]): string {
  let highest = 0;
  for (const asset of assets.filter(isIvanhoeDroneAsset)) {
    const match = asset.assetTag.match(/-ZIM-(\d+)$/i);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `WOLF-CLIENT-DRN-IvanhoeMine-ZIM-${String(highest + 1).padStart(3, "0")}`;
}

function blankAsset(id: string, assetTag: string): ManagedAsset {
  return {
    id,
    assetTag,
    business: "wolf",
    wolfAssetType: "client",
    category: "Drone",
    location: IVANHOE_COUNTRY,
    model: DEFAULT_DRONE_MODEL,
    serialNumber: "",
    operationalStatus: DEFAULT_DRONE_STATUS,
    purchaseDate: new Date().toISOString().slice(0, 10),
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
    description: "Ivanhoe Mine WOLF drone",
    notes: "",
    imei: "",
    purchaseCostUsd: null,
    vendorPurchasedFrom: "",
    vendorInvoiceNumber: "",
  };
}

async function centralWorkspaceId(): Promise<string> {
  const workspace = await findWorkspaceBySlug(INTERNAL_WORKSPACE_SLUG);
  if (!workspace) throw new Error("Unit311 Central workspace is unavailable.");
  return workspace.id;
}

export async function saveIvanhoeDroneAsset(input: IvanhoeDroneAssetWrite): Promise<ManagedAsset> {
  const workspaceId = await centralWorkspaceId();
  const centralAssets = await listOperationsManagedAssetsForWorkspaceId(workspaceId);
  const id = String(input.id ?? "").trim();
  const existing = id ? centralAssets.find((asset) => asset.id === id) : undefined;

  if (id && !id.startsWith("asset-")) throw new Error("Invalid drone asset id.");
  if (id && (!existing || !isIvanhoeDroneAsset(existing))) {
    throw new Error("Drone asset not found.");
  }

  const requestedTag = String(input.assetTag ?? "").trim();
  const assetTag = requestedTag || (existing ? existing.assetTag : nextAssetTag(centralAssets));
  if (!assetTag) throw new Error("Asset tag is required.");
  if (!isIvanhoeDroneAsset({ ...(existing ?? blankAsset(id || "asset-new", assetTag)), assetTag })) {
    throw new Error("Asset tag must identify an Ivanhoe WOLF drone.");
  }

  const tagChanged = assetTag.toLowerCase() !== String(existing?.assetTag ?? "").trim().toLowerCase();
  const duplicate = tagChanged
    ? centralAssets.find(
        (asset) => asset.id !== id && asset.assetTag.trim().toLowerCase() === assetTag.toLowerCase(),
      )
    : undefined;
  if (duplicate) throw new Error("An asset with that tag already exists.");

  const base = existing ?? blankAsset(id || `asset-${randomUUID()}`, assetTag);
  const updated: ManagedAsset = {
    ...base,
    id: base.id,
    assetTag,
    business: "wolf",
    wolfAssetType: "client",
    category: "Drone",
    location: base.location || IVANHOE_COUNTRY,
    assignedClientId: IVANHOE_CLIENT_ID,
    model: String(input.model ?? base.model ?? "").trim() || DEFAULT_DRONE_MODEL,
    serialNumber: String(input.serialNumber ?? base.serialNumber ?? "").trim(),
    operationalStatus: normalizeStatus(input.operationalStatus, base.operationalStatus),
  };

  return upsertOperationsManagedAsset(updated, { workspaceId });
}

export async function deleteIvanhoeDroneAsset(assetId: string): Promise<void> {
  const id = String(assetId ?? "").trim();
  if (!id.startsWith("asset-")) throw new Error("Invalid drone asset id.");
  const workspaceId = await centralWorkspaceId();
  const centralAssets = await listOperationsManagedAssetsForWorkspaceId(workspaceId);
  const asset = centralAssets.find((candidate) => candidate.id === id);
  if (!asset || !isIvanhoeDroneAsset(asset)) throw new Error("Drone asset not found.");
  await deleteOperationsManagedAsset(id, { workspaceId });
}
