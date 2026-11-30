import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { parseClientPlatformSubdomainSafe } from "@/lib/app-domains";
import { apiErrorStatus } from "@/lib/api-error-status";
import { requireInternalWorkspaceSession } from "@/lib/internal-admin-auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { guardPhoneAssetRegistryOptionsResponse } from "@/lib/wolf/guard-phone-asset-registry-response.server";
import { listGuardSmartphoneAssetsForCustomerWorkspace, listIvanhoePhoneAssetsForWolfRealtime } from "@/lib/wolf/guard-smartphone-central-registry.server";
import { IVANHOE_SLUG, isIvanhoeSlug } from "@/lib/wolf/ivanhoe-surface";
import { toWolfRealtimePhoneAssetWire } from "@/lib/wolf/ivanhoe-phone-asset-wire";
import { parseWolfRealtimeCustomerSlug } from "@/lib/wolf/wolf-realtime-surface";

export const dynamic = "force-dynamic";

function requestIsIvanhoeHost(host: string | null): boolean {
  const fromUnit311 = parseClientPlatformSubdomainSafe(host);
  const fromWolf = parseWolfRealtimeCustomerSlug(host);
  return isIvanhoeSlug(fromUnit311) || isIvanhoeSlug(fromWolf);
}

async function respondIvanhoePhoneAssets(): Promise<NextResponse> {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }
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

/**
 * Wolf Realtime shell (`PhoneAssetRegistry`) calls `GET /api/phone-assets` with `{ assets: [...] }`
 * and fields `status`, `serialNumber` (not operationalStatus).
 */
export async function GET(request: NextRequest) {
  const host = request.headers.get("host");
  const ivanhoeHost = requestIsIvanhoeHost(host);

  if (ivanhoeHost) {
    return respondIvanhoePhoneAssets();
  }

  const auth = await requireInternalWorkspaceSession();
  if ("error" in auth) {
    return auth.error;
  }

  try {
    const { assets } = await listGuardSmartphoneAssetsForCustomerWorkspace(auth.workspace.id);
    return NextResponse.json({
      assets: assets.map(toWolfRealtimePhoneAssetWire),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The asset registry could not be loaded.";
    return NextResponse.json({ error: message }, { status: apiErrorStatus(error, 500) });
  }
}

export async function OPTIONS(request: NextRequest) {
  return guardPhoneAssetRegistryOptionsResponse(request);
}