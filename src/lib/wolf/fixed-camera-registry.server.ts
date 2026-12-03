import "server-only";

import { isCameraAsset, type ManagedAsset } from "@/lib/asset-management-data";
import { listOperationsManagedAssetsForClient } from "@/lib/operations-managed-assets-service";

/** Wire shape consumed by WOLF Realtime (`/api/fixed-cameras`). */
export type FixedCameraWire = {
  id: string;
  name: string;
  model: string;
  location: string;
  /** MediaMTX path, e.g. "live/ivanhoe-fixed". */
  streamPath: string;
};

function sanitizeStreamPath(value: string | undefined): string | null {
  const cleaned = (value ?? "").trim().replace(/^\/+|\/+$/g, "");
  if (!cleaned) return null;
  // MediaMTX paths are letters, numbers, dots, underscores, dashes and slashes.
  if (!/^[A-Za-z0-9._/-]+$/.test(cleaned)) return null;
  return cleaned;
}

function cameraName(asset: ManagedAsset): string {
  const description = asset.description?.trim();
  if (description) return description;
  const model = asset.model?.trim();
  if (model) return model;
  return asset.assetTag?.trim() || "Fixed camera";
}

export function toFixedCameraWire(asset: ManagedAsset): FixedCameraWire | null {
  if (!isCameraAsset(asset)) return null;

  // A camera without a registered MediaMTX path cannot be played. Never invent one.
  const streamPath = sanitizeStreamPath(asset.streamPath);
  if (!streamPath) return null;

  return {
    id: asset.id,
    name: cameraName(asset),
    model: asset.model?.trim() || "Fixed camera",
    location: asset.location?.trim() || "Unassigned",
    streamPath,
  };
}

/**
 * Fixed cameras assigned to a WOLF client in Operations → Assets.
 * Camera assets without a MediaMTX stream path are skipped.
 */
export async function listFixedCamerasForClient(clientId: string): Promise<FixedCameraWire[]> {
  const assets = await listOperationsManagedAssetsForClient(clientId);
  return assets
    .map(toFixedCameraWire)
    .filter((camera): camera is FixedCameraWire => camera !== null);
}
