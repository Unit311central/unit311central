import { assertDemoMutationAllowedForRequest } from "@/lib/demo/mutation-guard";
import { NextRequest, NextResponse } from "next/server";

import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getWolfGuard, updateWolfGuard } from "@/lib/wolf/guards-service";
import {
  guardsApiErrorResponse,
  requireWolfGuardsApiContext,
} from "@/lib/wolf/guards-api-context.server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const auth = await requireWolfGuardsApiContext();
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const guard = await getWolfGuard(auth.workspace.id, id);
    if (!guard) {
      return NextResponse.json({ error: "Guard not found." }, { status: 404 });
    }
    return NextResponse.json({ guard });
  } catch (error) {
    return guardsApiErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const demoBlock = await assertDemoMutationAllowedForRequest(request);
  if (demoBlock) return demoBlock;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const auth = await requireWolfGuardsApiContext();
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const guard = await updateWolfGuard(auth.workspace.id, id, {
      fullName: body.fullName != null ? String(body.fullName) : undefined,
      guardCode: body.guardCode != null ? String(body.guardCode) : undefined,
      phone: body.phone != null ? String(body.phone) : undefined,
      email: body.email != null ? String(body.email) : undefined,
      nationalId: body.nationalId != null ? String(body.nationalId) : undefined,
      siteAssignment: body.siteAssignment != null ? String(body.siteAssignment) : undefined,
      shift: body.shift != null ? String(body.shift) : undefined,
      notes: body.notes != null ? String(body.notes) : undefined,
      phoneAssetId: body.phoneAssetId != null ? String(body.phoneAssetId) : undefined,
    });
    return NextResponse.json({ guard });
  } catch (error) {
    return guardsApiErrorResponse(error);
  }
}