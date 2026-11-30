import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  missionApiErrorResponse,
  missionMutationAllowed,
  missionReadAllowed,
} from "@/lib/wolf/missions-api-context.server";
import { normalizeMissionInput } from "@/lib/wolf/missions-data";
import {
  createWolfMission,
  duplicateWolfMission,
  ivanhoeMissionWorkspaceId,
  listWolfMissions,
} from "@/lib/wolf/missions-service.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CREATED_BY = "Ivanhoe WOLF Realtime";

/** Wolf Realtime library: all missions for the Ivanhoe workspace. */
export async function GET(request: NextRequest) {
  if (!missionReadAllowed(request)) {
    return NextResponse.json({ error: "Ivanhoe WOLF request required." }, { status: 403 });
  }

  try {
    const workspaceId = await ivanhoeMissionWorkspaceId();
    const missions = await listWolfMissions(workspaceId);
    return NextResponse.json({ missions });
  } catch (error) {
    return missionApiErrorResponse(error);
  }
}

/** Create a mission, or duplicate one when `{ duplicateOf }` is supplied. */
export async function POST(request: NextRequest) {
  if (!missionMutationAllowed(request)) {
    return NextResponse.json({ error: "Ivanhoe WOLF request required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const workspaceId = await ivanhoeMissionWorkspaceId();

    if (typeof body.duplicateOf === "string" && body.duplicateOf.trim()) {
      const mission = await duplicateWolfMission(workspaceId, body.duplicateOf.trim(), CREATED_BY);
      return NextResponse.json({ mission }, { status: 201 });
    }

    const mission = await createWolfMission(workspaceId, normalizeMissionInput(body), CREATED_BY);
    return NextResponse.json({ mission }, { status: 201 });
  } catch (error) {
    return missionApiErrorResponse(error);
  }
}
