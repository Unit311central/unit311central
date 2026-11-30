import { NextResponse } from "next/server";

import { listWolfEcosystemProvisioningWorkspaces } from "@/lib/central-user-provisioning.server";
import { supportsCentralUserProvisioningContext } from "@/lib/central-user-provisioning";
import { requireUsersModuleAdministratorSession } from "@/lib/internal-admin-auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUsersModuleAdministratorSession();
  if ("error" in auth) return auth.error;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const supportsContextSelection = supportsCentralUserProvisioningContext(
    auth.workspace.slug,
    auth.session.username,
  );

  if (!supportsContextSelection) {
    return NextResponse.json({
      supportsContextSelection: false,
      contexts: ["unit311central"],
      wolfWorkspaces: [],
    });
  }

  try {
    const wolfWorkspaces = await listWolfEcosystemProvisioningWorkspaces();
    return NextResponse.json({
      supportsContextSelection: true,
      contexts: ["unit311central", "wolf"],
      wolfWorkspaces,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load WOLF workspaces.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}