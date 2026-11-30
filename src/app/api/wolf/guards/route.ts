import { assertDemoMutationAllowedForRequest } from "@/lib/demo/mutation-guard";
import { NextRequest, NextResponse } from "next/server";

import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createWolfGuard, listWolfGuards } from "@/lib/wolf/guards-service";
import {
  guardsApiErrorResponse,
  requireWolfGuardsApiContext,
} from "@/lib/wolf/guards-api-context.server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const auth = await requireWolfGuardsApiContext();
  if ("error" in auth) return auth.error;

  try {
    const includeInactive = request.nextUrl.searchParams.get("includeInactive") === "true";
    const guards = await listWolfGuards({
      workspaceId: auth.workspace.id,
      includeInactive,
    });
    return NextResponse.json({ guards });
  } catch (error) {
    return guardsApiErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const demoBlock = await assertDemoMutationAllowedForRequest(request);
  if (demoBlock) return demoBlock;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const auth = await requireWolfGuardsApiContext();
  if ("error" in auth) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const guard = await createWolfGuard(
      auth.workspace.id,
      {
        fullName: String(body.fullName ?? ""),
        phone: body.phone != null ? String(body.phone) : undefined,
        email: body.email != null ? String(body.email) : undefined,
        nationalId: body.nationalId != null ? String(body.nationalId) : undefined,
        siteAssignment: body.siteAssignment != null ? String(body.siteAssignment) : undefined,
        shift: body.shift != null ? String(body.shift) : undefined,
        notes: body.notes != null ? String(body.notes) : undefined,
        phoneAssetId: body.phoneAssetId != null ? String(body.phoneAssetId) : undefined,
        guardCode: body.guardCode != null ? String(body.guardCode) : undefined,
      },
      auth.session.sub,
    );
    return NextResponse.json({ guard }, { status: 201 });
  } catch (error) {
    return guardsApiErrorResponse(error);
  }
}