import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { canonicalizeIvanhoeSlug } from "@/lib/wolf/ivanhoe-surface";
import { respondWolfRealtimeIvanhoeDroneAssets } from "@/lib/wolf/wolf-realtime-drone-assets-response.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Path matched by Wolf Areas (`x-matched-path: /realtime/ivanhoe/api/drone-assets`). */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ client: string }> },
) {
  const { client } = await context.params;
  if (!canonicalizeIvanhoeSlug(client)) {
    return NextResponse.json({ error: "Unknown WOLF realtime client." }, { status: 404 });
  }
  return respondWolfRealtimeIvanhoeDroneAssets();
}
