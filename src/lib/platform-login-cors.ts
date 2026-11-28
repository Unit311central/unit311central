import type { NextRequest, NextResponse } from "next/server";

import { normalizeHost } from "@/lib/app-domains";

const UNIT311_SITE = "unit311central.com";

function isUnit311CentralOrigin(origin: string): boolean {
  try {
    const host = normalizeHost(new URL(origin).hostname);
    return host === UNIT311_SITE || host.endsWith(`.${UNIT311_SITE}`);
  } catch {
    return false;
  }
}

/** Allow credentialed login POSTs from workspace subdomains to apex / internal API. */
export function applyCrossHostLoginCors(request: NextRequest, response: NextResponse) {
  const origin = request.headers.get("origin");
  if (!origin || !isUnit311CentralOrigin(origin)) return;
  const requestHost = normalizeHost(request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
  const originHost = normalizeHost(new URL(origin).hostname);
  if (requestHost === originHost) return;

  response.headers.set("Access-Control-Allow-Origin", origin);
  response.headers.set("Access-Control-Allow-Credentials", "true");
  response.headers.set("Vary", "Origin");
}