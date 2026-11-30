import "server-only";

import { randomUUID } from "node:crypto";

import {
  SMARTPHONE_OPERATIONAL_STATUS_OPTIONS,
  type AssetOperationalStatus,
  type ManagedAsset,
} from "@/lib/asset-management-data";
import {
  deleteOperationsManagedAsset,
  listOperationsManagedAssetsForWorkspaceId,
  upsertOperationsManagedAsset,
} from "@/lib/operations-managed-assets-service";
import { INTERNAL_WORKSPACE_SLUG, findWorkspaceBySlug } from "@/lib/workspace-host";
import { IVANHOE_CLIENT_ID, IVANHOE_COUNTRY } from "@/lib/wolf/ivanhoe-surface";

export type IvanhoePhoneAssetWrite = {
  id?: string;
  assetTag?: string;
  model?: string;
  imei?: string;
  serialNumber?: string;
  operationalStatus?: string;
};

function normalizeStatus(value: string | undefined, fallback: AssetOperationalStatus): AssetOperationalStatus {
  const match = SMARTPHONE_OPERATIONAL_STATUS_OPTIONS.find((option) => option === value);
  return match ?? fallback;
}

function isIvanhoePhoneAsset(asset: ManagedAsset): boolean {
  const tag = asset.assetTag.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const tagMatches =
    tag.includes("wolf") &&
    tag.includes("client") &&
    tag.includes("ivanhoe") &&
    (tag.includes("smartphone") || tag.includes("smp"));
  return tagMatches || asset.assignedClientId === IVANHOE_CLIENT_ID;
}

function nextAssetTag(assets: ManagedAsset[]): string {
  let highest = 0;
  for (const asset of assets) {
    const match = asset.assetTag.match(/-ZIM-(\d+)$/i);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `WOLF-CLIENT-SMP-IvanhoeMine-ZIM-${String(highest + 1).padStart(3, "0")}`;
}

function blankAsset(id: string, assetTag: string): ManagedAsset {
  return {
    id,
    assetTag,
    business: "wolf",
    wolfAssetType: "client",
    category: "Smartphone",
    location: IVANHOE_COUNTRY,
    model: "Samsung Galaxy A54",
    serialNumber: "",
    operationalStatus: "Purchased, Not Received",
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
    description: "Ivanhoe Mine guard smartphone",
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

export async function saveIvanhoePhoneAsset(input: IvanhoePhoneAssetWrite): Promise<ManagedAsset> {
  const workspaceId = await centralWorkspaceId();
  const centralAssets = await listOperationsManagedAssetsForWorkspaceId(workspaceId);
  const id = String(input.id ?? "").trim();
  const existing = id ? centralAssets.find((asset) => asset.id === id) : undefined;

  if (id && !id.startsWith("asset-")) throw new Error("Invalid smartphone asset id.");
  if (id && (!existing || !isIvanhoePhoneAsset(existing))) {
    throw new Error("Smartphone asset not found.");
  }

  const requestedTag = String(input.assetTag ?? "").trim();
  const assetTag =
    requestedTag ||
    (existing ? existing.assetTag : nextAssetTag(centralAssets));
  if (!assetTag) throw new Error("Asset tag is required.");
  if (!isIvanhoePhoneAsset({ ...(existing ?? blankAsset(id || "asset-new", assetTag)), assetTag })) {
    throw new Error("Asset tag must identify an Ivanhoe WOLF smartphone.");
  }

  const duplicate = centralAssets.find(
    (asset) => asset.id !== id && asset.assetTag.trim().toLowerCase() === assetTag.toLowerCase(),
  );
  if (duplicate) throw new Error("An asset with that tag already exists.");

  const base = existing ?? blankAsset(id || `asset-${randomUUID()}`, assetTag);
  const updated: ManagedAsset = {
    ...base,
    id: base.id,
    assetTag,
    business: "wolf",
    wolfAssetType: "client",
    category: "Smartphone",
    location: base.location || IVANHOE_COUNTRY,
    assignedClientId: IVANHOE_CLIENT_ID,
    model: String(input.model ?? base.model ?? "").trim() || "Samsung Galaxy A54",
    imei: String(input.imei ?? base.imei ?? "").trim(),
    serialNumber: String(input.serialNumber ?? base.serialNumber ?? "").trim(),
    operationalStatus: normalizeStatus(input.operationalStatus, base.operationalStatus),
  };

  return upsertOperationsManagedAsset(updated, { workspaceId });
}

export async function deleteIvanhoePhoneAsset(assetId: string): Promise<void> {
  const id = String(assetId ?? "").trim();
  if (!id.startsWith("asset-")) throw new Error("Invalid smartphone asset id.");
  const workspaceId = await centralWorkspaceId();
  const centralAssets = await listOperationsManagedAssetsForWorkspaceId(workspaceId);
  const asset = centralAssets.find((candidate) => candidate.id === id);
  if (!asset || !isIvanhoePhoneAsset(asset)) throw new Error("Smartphone asset not found.");
  await deleteOperationsManagedAsset(id, { workspaceId });
}
