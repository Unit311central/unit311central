import { NextResponse } from "next/server";

import { apiErrorStatus } from "@/lib/api-error-status";
import { requirePlatformSession } from "@/lib/platform-session";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { requireCurrentWorkspace } from "@/lib/workspace-context";
import { listGuardSmartphoneAssetsForCustomerWorkspace } from "@/lib/wolf/guard-smartphone-central-registry.server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  try {
    await requirePlatformSession();
    const workspace = await requireCurrentWorkspace();
    const { assets, clientIds } = await listGuardSmartphoneAssetsForCustomerWorkspace(workspace.id);
    return NextResponse.json({ assets, clientIds, source: "unit311-central" });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The asset registry could not be loaded.";
    return NextResponse.json({ error: message }, { status: apiErrorStatus(error, 500) });
  }
}