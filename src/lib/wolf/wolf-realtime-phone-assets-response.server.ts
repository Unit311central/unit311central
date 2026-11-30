import "server-only";

import { NextResponse } from "next/server";

import { isSupabaseConfigured, isSupabaseServiceRoleConfigured } from "@/lib/supabase/server";
import { listIvanhoePhoneAssetsForWolfRealtime } from "@/lib/wolf/guard-smartphone-central-registry.server";
import { IVANHOE_ORIGIN } from "@/lib/wolf/ivanhoe-surface";
import {
  ivanhoeWolfRealtimePhoneRegistryFallback,
  toWolfRealtimePhoneAssetWire,
  type WolfRealtimePhoneAssetWire,
} from "@/lib/wolf/ivanhoe-phone-asset-wire";
import { WOLF_REALTIME_SITE_HOST } from "@/lib/wolf/wolf-realtime-surface";

const DEFAULT_UPSTREAM = `${IVANHOE_ORIGIN}/api/phone-assets`;

function resolveUpstreamUrl(): string {
  const configured =
    process.env.UNIT311_PHONE_REGISTRY_URL?.trim() ||
    process.env.UNIT311_CENTRAL_PHONE_REGISTRY_URL?.trim();
  if (!configured) return DEFAULT_UPSTREAM;
  try {
    const host = new URL(configured).host.toLowerCase();
    // Misconfigured Wolf envs often point at the same host and loop until timeout.
    if (host === WOLF_REALTIME_SITE_HOST || host.endsWith(`.${WOLF_REALTIME_SITE_HOST}`)) {
      return DEFAULT_UPSTREAM;
    }
  } catch {
    return DEFAULT_UPSTREAM;
  }
  return configured;
}

export async function fetchIvanhoePhoneAssetsFromUnit311Upstream(): Promise<
  WolfRealtimePhoneAssetWire[]
> {
  const response = await fetch(resolveUpstreamUrl(), {
    cache: "no-store",
    headers: { accept: "application/json" },
    next: { revalidate: 0 },
  });
  if (!response.ok) {
    throw new Error(`Unit311 phone registry returned HTTP ${response.status}.`);
  }
  const body = (await response.json()) as {
    assets?: WolfRealtimePhoneAssetWire[];
    error?: string;
  };
  if (body.error) {
    throw new Error(body.error);
  }
  return body.assets ?? [];
}

/**
 * Wolf Areas → `GET /realtime/ivanhoe/api/phone-assets` or `GET /api/phone-assets`.
 * Unit311 customer host first (split Wolf deployments), then Supabase, then pinned fallback.
 */
export async function respondWolfRealtimeIvanhoePhoneAssets(): Promise<NextResponse> {
  try {
    const upstream = await fetchIvanhoePhoneAssetsFromUnit311Upstream();
    if (upstream.length > 0) {
      return NextResponse.json({ assets: upstream });
    }
  } catch {
    // try Supabase / fallback below
  }

  if (isSupabaseServiceRoleConfigured() && isSupabaseConfigured()) {
    try {
      const assets = await listIvanhoePhoneAssetsForWolfRealtime();
      const wired = assets.map(toWolfRealtimePhoneAssetWire);
      if (wired.length > 0) {
        return NextResponse.json({ assets: wired });
      }
    } catch {
      // try fallback below
    }
  }

  const fallback = ivanhoeWolfRealtimePhoneRegistryFallback();
  return NextResponse.json({ assets: fallback });
}