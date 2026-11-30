import "server-only";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { parseClientPlatformSubdomainSafe } from "@/lib/app-domains";
import { isIvanhoeHost, isIvanhoeSlug } from "@/lib/wolf/ivanhoe-surface";
import { WolfMissionValidationError } from "@/lib/wolf/missions-data";
import { parseWolfRealtimeCustomerSlug } from "@/lib/wolf/wolf-realtime-surface";

function requestIsIvanhoeHost(host: string | null): boolean {
  const fromUnit311 = parseClientPlatformSubdomainSafe(host);
  const fromWolf = parseWolfRealtimeCustomerSlug(host);
  return isIvanhoeSlug(fromUnit311) || isIvanhoeSlug(fromWolf);
}

function originHost(request: NextRequest): string | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** Ivanhoe host or Ivanhoe Origin — the realtime proxy sends both. */
export function missionReadAllowed(request: NextRequest): boolean {
  if (requestIsIvanhoeHost(request.headers.get("host"))) return true;
  const host = originHost(request);
  if (!host) return false;
  return isIvanhoeHost(host) || isIvanhoeSlug(parseWolfRealtimeCustomerSlug(host));
}

export function missionMutationAllowed(request: NextRequest): boolean {
  return request.headers.get("x-wolf-ivanhoe") === "1" && missionReadAllowed(request);
}

export function missionApiErrorResponse(error: unknown): NextResponse {
  const message = error instanceof Error ? error.message : "Request failed.";
  const status =
    error instanceof WolfMissionValidationError
      ? 400
      : /not found/i.test(message)
        ? 404
        : /not available|not configured/i.test(message)
          ? 503
          : 500;
  return NextResponse.json({ error: message }, { status });
}
