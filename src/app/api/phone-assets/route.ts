import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { parseClientPlatformSubdomainSafe } from "@/lib/app-domains";
import { apiErrorStatus } from "@/lib/api-error-status";
import { requireInternalWorkspaceSession } from "@/lib/internal-admin-auth";
import { guardPhoneAssetRegistryOptionsResponse } from "@/lib/wolf/guard-phone-asset-registry-response.server";
import { listGuardSmartphoneAssetsForCustomerWorkspace } from "@/lib/wolf/guard-smartphone-central-registry.server";
import {
  deleteIvanhoePhoneAsset,
  saveIvanhoePhoneAsset,
  type IvanhoePhoneAssetWrite,
} from "@/lib/wolf/ivanhoe-phone-asset-mutations.server";
import { isIvanhoeHost, isIvanhoeSlug } from "@/lib/wolf/ivanhoe-surface";
import { toWolfRealtimePhoneAssetWire } from "@/lib/wolf/ivanhoe-phone-asset-wire";
import { respondWolfRealtimeIvanhoePhoneAssets } from "@/lib/wolf/wolf-realtime-phone-assets-response.server";
import { parseWolfRealtimeCustomerSlug } from "@/lib/wolf/wolf-realtime-surface";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function requestIsIvanhoeHost(host: string | null): boolean {
  const fromUnit311 = parseClientPlatformSubdomainSafe(host);
  const fromWolf = parseWolfRealtimeCustomerSlug(host);
  return isIvanhoeSlug(fromUnit311) || isIvanhoeSlug(fromWolf);
}

function originHost(request: NextRequest): string | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function mutationAllowed(request: NextRequest): boolean {
  const fromHost = requestIsIvanhoeHost(request.headers.get("host"));
  const host = originHost(request);
  const fromOrigin = host
    ? isIvanhoeHost(host) || isIvanhoeSlug(parseWolfRealtimeCustomerSlug(host))
    : false;
  return request.headers.get("x-wolf-ivanhoe") === "1" && (fromHost || fromOrigin);
}

function mutationError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function writeBodyFrom(value: unknown): IvanhoePhoneAssetWrite {
  if (!value || typeof value !== "object") throw new Error("Invalid smartphone payload.");
  const body = value as Record<string, unknown>;
  return {
    id: typeof body.id === "string" ? body.id : undefined,
    assetTag: typeof body.assetTag === "string" ? body.assetTag : undefined,
    model: typeof body.model === "string" ? body.model : undefined,
    imei: typeof body.imei === "string" ? body.imei : undefined,
    serialNumber: typeof body.serialNumber === "string" ? body.serialNumber : undefined,
    operationalStatus:
      typeof body.operationalStatus === "string"
        ? body.operationalStatus
        : typeof body.status === "string"
          ? body.status
          : undefined,
  };
}

/**
 * Wolf Realtime shell (`PhoneAssetRegistry`) calls `GET /api/phone-assets` with `{ assets: [...] }`
 * and fields `status`, `serialNumber` (not operationalStatus).
 */
export async function GET(request: NextRequest) {
  const host = request.headers.get("host");
  if (requestIsIvanhoeHost(host)) {
    return respondWolfRealtimeIvanhoePhoneAssets();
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

/** Narrow WOLF/Ivanhoe write-through: create or update a smartphone asset in Central. */
export async function POST(request: NextRequest) {
  if (!mutationAllowed(request)) return mutationError("Ivanhoe WOLF request required.", 403);
  try {
    const asset = await saveIvanhoePhoneAsset(writeBodyFrom(await request.json()));
    return NextResponse.json({ asset: toWolfRealtimePhoneAssetWire(asset) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The smartphone could not be saved.";
    return mutationError(message, apiErrorStatus(error, 400));
  }
}

/** Narrow WOLF/Ivanhoe write-through: update an existing smartphone asset. */
export async function PATCH(request: NextRequest) {
  if (!mutationAllowed(request)) return mutationError("Ivanhoe WOLF request required.", 403);
  try {
    const body = writeBodyFrom(await request.json());
    if (!body.id) return mutationError("Asset id is required.", 400);
    const asset = await saveIvanhoePhoneAsset(body);
    return NextResponse.json({ asset: toWolfRealtimePhoneAssetWire(asset) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The smartphone could not be updated.";
    return mutationError(message, apiErrorStatus(error, 400));
  }
}

/** Narrow WOLF/Ivanhoe write-through: permanently remove a smartphone asset. */
export async function DELETE(request: NextRequest) {
  if (!mutationAllowed(request)) return mutationError("Ivanhoe WOLF request required.", 403);
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) return mutationError("Asset id is required.", 400);
  try {
    await deleteIvanhoePhoneAsset(id);
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The smartphone could not be deleted.";
    return mutationError(message, apiErrorStatus(error, 400));
  }
}

export async function OPTIONS(request: NextRequest) {
  return guardPhoneAssetRegistryOptionsResponse(request);
}
