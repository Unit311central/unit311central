import { NextResponse } from "next/server";

import { apiErrorStatus } from "@/lib/api-error-status";
import { requireInternalWorkspaceSession } from "@/lib/internal-admin-auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { listGuardSmartphoneAssetsForCustomerWorkspace } from "@/lib/wolf/guard-smartphone-central-registry.server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  try {
    const auth = await requireInternalWorkspaceSession();
    if ("error" in auth) return auth.error;
    const workspace = auth.workspace;
    const { assets, clientIds } = await listGuardSmartphoneAssetsForCustomerWorkspace(workspace.id);
    return NextResponse.json({ assets, clientIds, source: "unit311-central" });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The asset registry could not be loaded.";
    return NextResponse.json({ error: message }, { status: apiErrorStatus(error, 500) });
  }
}