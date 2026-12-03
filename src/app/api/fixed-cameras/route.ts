import { NextRequest, NextResponse } from "next/server";

import { listFixedCamerasForClient } from "@/lib/wolf/fixed-camera-registry.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CLIENT_ID_PATTERN = /^client-[a-z0-9-]+$/i;

/**
 * WOLF Realtime reads a client's fixed-camera registry from here.
 *
 * The realtime server calls with `?clientId=client-...`; Central returns only
 * cameras assigned to that client in Operations → Assets. The endpoint is
 * read-only and limited to Unit311/WOLF hosts.
 */
function registryHostAllowed(host: string | null): boolean {
  const normalized = (host ?? "").split(":")[0].trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === "localhost" || normalized === "127.0.0.1") return true;
  return (
    normalized === "unit311central.com" ||
    normalized.endsWith(".unit311central.com") ||
    normalized === "wolfrealtime.com" ||
    normalized.endsWith(".wolfrealtime.com")
  );
}

export async function GET(request: NextRequest) {
  const clientId = request.nextUrl.searchParams.get("clientId")?.trim() ?? "";
  if (!clientId) {
    return NextResponse.json({ error: "clientId is required." }, { status: 400 });
  }
  if (!CLIENT_ID_PATTERN.test(clientId)) {
    return NextResponse.json({ error: "Invalid clientId." }, { status: 400 });
  }
  if (!registryHostAllowed(request.headers.get("host"))) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  try {
    const cameras = await listFixedCamerasForClient(clientId);
    return NextResponse.json(
      { cameras },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The fixed camera registry could not be loaded.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
