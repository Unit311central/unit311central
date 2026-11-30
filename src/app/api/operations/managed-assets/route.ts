import { NextRequest, NextResponse } from "next/server";

import { assertDemoMutationAllowedForRequest } from "@/lib/demo/mutation-guard";
import { apiErrorStatus } from "@/lib/api-error-status";
import type { ManagedAsset } from "@/lib/asset-management-data";
import {
  deleteOperationsManagedAsset,
  listOperationsManagedAssets,
  upsertOperationsManagedAsset,
} from "@/lib/operations-managed-assets-service";
import { requirePlatformSession } from "@/lib/platform-session";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { requireCurrentWorkspace } from "@/lib/workspace-context";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  try {
    await requirePlatformSession();
    await requireCurrentWorkspace();
    const assets = await listOperationsManagedAssets();
    return NextResponse.json({ assets });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load operations assets";
    return NextResponse.json({ error: message }, { status: apiErrorStatus(error, 500) });
  }
}

export async function POST(request: NextRequest) {
  const demoMutationBlock = await assertDemoMutationAllowedForRequest(request);
  if (demoMutationBlock) return demoMutationBlock;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  try {
    await requirePlatformSession();
    await requireCurrentWorkspace();
    const body = (await request.json()) as ManagedAsset;
    const asset = await upsertOperationsManagedAsset(body);
    return NextResponse.json({ asset });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save operations asset";
    return NextResponse.json({ error: message }, { status: apiErrorStatus(error, 400) });
  }
}

export async function DELETE(request: NextRequest) {
  const demoMutationBlock = await assertDemoMutationAllowedForRequest(request);
  if (demoMutationBlock) return demoMutationBlock;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  try {
    await requirePlatformSession();
    await requireCurrentWorkspace();
    const id = request.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "Asset id is required." }, { status: 400 });
    }
    await deleteOperationsManagedAsset(id);
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete operations asset";
    return NextResponse.json({ error: message }, { status: apiErrorStatus(error, 400) });
  }
}