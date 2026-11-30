import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  missionApiErrorResponse,
  missionMutationAllowed,
  missionReadAllowed,
} from "@/lib/wolf/missions-api-context.server";
import {
  deleteWolfMission,
  getWolfMission,
  ivanhoeMissionWorkspaceId,
  updateWolfMission,
} from "@/lib/wolf/missions-service.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!missionReadAllowed(request)) {
    return NextResponse.json({ error: "Ivanhoe WOLF request required." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "Mission not found." }, { status: 404 });
  }

  try {
    const workspaceId = await ivanhoeMissionWorkspaceId();
    const mission = await getWolfMission(workspaceId, id);
    if (!mission) return NextResponse.json({ error: "Mission not found." }, { status: 404 });
    return NextResponse.json({ mission });
  } catch (error) {
    return missionApiErrorResponse(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!missionMutationAllowed(request)) {
    return NextResponse.json({ error: "Ivanhoe WOLF request required." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "Mission not found." }, { status: 404 });
  }

  try {
    const workspaceId = await ivanhoeMissionWorkspaceId();
    const mission = await updateWolfMission(workspaceId, id, await request.json());
    return NextResponse.json({ mission });
  } catch (error) {
    return missionApiErrorResponse(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!missionMutationAllowed(request)) {
    return NextResponse.json({ error: "Ivanhoe WOLF request required." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "Mission not found." }, { status: 404 });
  }

  try {
    const workspaceId = await ivanhoeMissionWorkspaceId();
    await deleteWolfMission(workspaceId, id);
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return missionApiErrorResponse(error);
  }
}
