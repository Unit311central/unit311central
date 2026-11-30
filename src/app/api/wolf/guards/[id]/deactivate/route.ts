import { assertDemoMutationAllowedForRequest } from "@/lib/demo/mutation-guard";
import { NextRequest, NextResponse } from "next/server";

import { isSupabaseConfigured } from "@/lib/supabase/server";
import { deactivateWolfGuard } from "@/lib/wolf/guards-service";
import {
  guardsApiErrorResponse,
  requireWolfGuardsApiContext,
} from "@/lib/wolf/guards-api-context.server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const demoBlock = await assertDemoMutationAllowedForRequest(request);
  if (demoBlock) return demoBlock;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const auth = await requireWolfGuardsApiContext();
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const guard = await deactivateWolfGuard(auth.workspace.id, id, auth.session.sub);
    return NextResponse.json({ guard });
  } catch (error) {
    return guardsApiErrorResponse(error);
  }
}