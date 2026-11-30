import type { ManagedAsset } from "@/lib/asset-management-data";

/** Single Ivanhoe smartphone in Central Operations → Assets. */
export const IVANHOE_PHONE_ASSET_TAG = "WOLF-CLIENT-SMP-IvanhoeMine-ZIM-001";

export type WolfRealtimePhoneAssetWire = {
  id: string;
  assetTag: string;
  model: string;
  imei: string;
  serialNumber: string;
  status: string;
};

export function toWolfRealtimePhoneAssetWire(asset: ManagedAsset): WolfRealtimePhoneAssetWire {
  return {
    id: asset.id,
    assetTag: asset.assetTag,
    model: asset.model || "",
    imei: asset.imei || "",
    serialNumber: asset.serialNumber || "",
    status: asset.operationalStatus,
  };
}