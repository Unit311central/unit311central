import "server-only";

import { NextResponse } from "next/server";

import { apiErrorStatus } from "@/lib/api-error-status";
import { isSupabaseConfigured, isSupabaseServiceRoleConfigured } from "@/lib/supabase/server";
import { listIvanhoePhoneAssetsForWolfRealtime } from "@/lib/wolf/guard-smartphone-central-registry.server";
import { IVANHOE_ORIGIN } from "@/lib/wolf/ivanhoe-surface";
import { toWolfRealtimePhoneAssetWire } from "@/lib/wolf/ivanhoe-phone-asset-wire";

const DEFAULT_UPSTREAM = `${IVANHOE_ORIGIN}/api/phone-assets`;

function upstreamUrl(): string {
  return (
    process.env.UNIT311_PHONE_REGISTRY_URL?.trim() ||
    process.env.UNIT311_CENTRAL_PHONE_REGISTRY_URL?.trim() ||
    DEFAULT_UPSTREAM
  );
}

export async function fetchIvanhoePhoneAssetsFromUnit311Upstream(): Promise<
  ReturnType<typeof toWolfRealtimePhoneAssetWire>[]
> {
  const response = await fetch(upstreamUrl(), {
    cache: "no-store",
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Unit311 phone registry returned HTTP ${response.status}.`);
  }
  const body = (await response.json()) as {
    assets?: ReturnType<typeof toWolfRealtimePhoneAssetWire>[];
    error?: string;
  };
  if (body.error) {
    throw new Error(body.error);
  }
  return body.assets ?? [];
}

/**
 * Wolf Areas → `GET /realtime/ivanhoe/api/phone-assets` or `GET /api/phone-assets`.
 * Uses Supabase when configured; otherwise proxies to the Unit311 customer host.
 */
export async function respondWolfRealtimeIvanhoePhoneAssets(): Promise<NextResponse> {
  if (isSupabaseServiceRoleConfigured() && isSupabaseConfigured()) {
    try {
      const assets = await listIvanhoePhoneAssetsForWolfRealtime();
      return NextResponse.json({
        assets: assets.map(toWolfRealtimePhoneAssetWire),
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The asset registry could not be loaded.";
      return NextResponse.json({ error: message }, { status: apiErrorStatus(error, 500) });
    }
  }

  try {
    const assets = await fetchIvanhoePhoneAssetsFromUnit311Upstream();
    return NextResponse.json({ assets });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Phone registry service is not configured.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}