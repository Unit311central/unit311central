import "server-only";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { apiErrorStatus } from "@/lib/api-error-status";
import { requireInternalWorkspaceSession } from "@/lib/internal-admin-auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { listGuardSmartphoneAssetsForCustomerWorkspace } from "@/lib/wolf/guard-smartphone-central-registry.server";
import { parseWolfRealtimeCustomerSlug } from "@/lib/wolf/wolf-realtime-surface";

function wolfRealtimeCorsHeaders(request: NextRequest | undefined): Record<string, string> | null {
  if (!request) return null;
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    const host = new URL(origin).hostname;
    if (!parseWolfRealtimeCustomerSlug(host)) return null;
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true",
      Vary: "Origin",
    };
  } catch {
    return null;
  }
}

function withOptionalCors(response: NextResponse, request: NextRequest | undefined): NextResponse {
  const cors = wolfRealtimeCorsHeaders(request);
  if (!cors) return response;
  for (const [key, value] of Object.entries(cors)) {
    response.headers.set(key, value);
  }
  return response;
}

export function guardPhoneAssetRegistryOptionsResponse(request: NextRequest): NextResponse {
  const cors = wolfRealtimeCorsHeaders(request);
  if (!cors) {
    return new NextResponse(null, { status: 204 });
  }
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...cors,
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Wolf-Ivanhoe",
    },
  });
}

export async function respondGuardPhoneAssetRegistryGet(
  request?: NextRequest,
): Promise<NextResponse> {
  if (!isSupabaseConfigured()) {
    return withOptionalCors(
      NextResponse.json({ error: "Supabase is not configured." }, { status: 503 }),
      request,
    );
  }

  try {
    const auth = await requireInternalWorkspaceSession();
    if ("error" in auth) return withOptionalCors(auth.error, request);

    const workspace = auth.workspace;
    const { assets, clientIds } = await listGuardSmartphoneAssetsForCustomerWorkspace(workspace.id);
    return withOptionalCors(
      NextResponse.json({ assets, clientIds, source: "unit311-central" }),
      request,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The asset registry could not be loaded.";
    return withOptionalCors(
      NextResponse.json({ error: message }, { status: apiErrorStatus(error, 500) }),
      request,
    );
  }
}