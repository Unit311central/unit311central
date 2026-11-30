import {
  ASSET_STATUS_OPTIONS,
  type AssetOperationalStatus,
  type ManagedAsset,
} from "@/lib/asset-management-data";

export type IvanhoeDroneOperationalStatus = Exclude<AssetOperationalStatus, "Active Licence">;

/** Wire shape consumed by the Wolf Ivanhoe realtime drone asset registry. */
export type WolfRealtimeDroneAssetWire = {
  id: string;
  assetTag: string;
  model: string;
  serialNumber: string;
  status: string;
};

export const IVANHOE_DRONE_OPERATIONAL_STATUS_OPTIONS: IvanhoeDroneOperationalStatus[] =
  ASSET_STATUS_OPTIONS.filter(
    (status): status is IvanhoeDroneOperationalStatus => status !== "Active Licence",
  );

export function toWolfRealtimeDroneAssetWire(asset: ManagedAsset): WolfRealtimeDroneAssetWire {
  return {
    id: asset.id,
    assetTag: asset.assetTag,
    model: asset.model || "",
    serialNumber: asset.serialNumber || "",
    status: asset.operationalStatus,
  };
}

/** Last-resort wire rows when Central has no Ivanhoe WOLF drone assets yet. */
export function ivanhoeWolfRealtimeDroneRegistryFallback(): WolfRealtimeDroneAssetWire[] {
  return [
    {
      id: "asset-ivanhoe-drn-001",
      assetTag: "WOLF-CLIENT-DRN-IvanhoeMine-ZIM-001",
      model: "DJI Matrice 350 RTK",
      serialNumber: "",
      status: "In Flight",
    },
    {
      id: "asset-ivanhoe-drn-002",
      assetTag: "WOLF-CLIENT-DRN-IvanhoeMine-ZIM-002",
      model: "DJI Matrice 4T",
      serialNumber: "",
      status: "Standby",
    },
    {
      id: "asset-ivanhoe-drn-003",
      assetTag: "WOLF-CLIENT-DRN-IvanhoeMine-ZIM-003",
      model: "DJI M30T",
      serialNumber: "",
      status: "In Hangar",
    },
    {
      id: "asset-ivanhoe-drn-004",
      assetTag: "WOLF-CLIENT-DRN-IvanhoeMine-ZIM-004",
      model: "DJI Mavic 3T",
      serialNumber: "",
      status: "Maintenance",
    },
  ];
}
