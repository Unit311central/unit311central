import "server-only";

import { NextResponse } from "next/server";

import {
  ivanhoeWolfRealtimeDroneRegistryFallback,
  toWolfRealtimeDroneAssetWire,
} from "@/lib/wolf/ivanhoe-drone-asset-wire";
import { listIvanhoeDroneAssetsForWolfRealtime } from "@/lib/wolf/ivanhoe-drone-central-registry.server";

/**
 * Wolf Realtime → `GET /api/drone-assets` and
 * `GET /realtime/ivanhoe/api/drone-assets`. Central Operations is the only
 * upstream: fetching the Ivanhoe host would create a request loop.
 */
export async function respondWolfRealtimeIvanhoeDroneAssets(): Promise<NextResponse> {
  try {
    const assets = await listIvanhoeDroneAssetsForWolfRealtime();
    const wired = assets.map(toWolfRealtimeDroneAssetWire);
    if (wired.length > 0) {
      return NextResponse.json({ assets: wired });
    }
  } catch {
    // try the pinned fallback below
  }

  return NextResponse.json({ assets: ivanhoeWolfRealtimeDroneRegistryFallback() });
}
