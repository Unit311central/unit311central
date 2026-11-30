import "server-only";

import { NextResponse } from "next/server";

import { apiErrorStatus } from "@/lib/api-error-status";
import { requireInternalWorkspaceSession } from "@/lib/internal-admin-auth";
import type { PlatformSession } from "@/lib/platform-session";
import type { CurrentWorkspace } from "@/lib/workspace-context";
import {
  assertWolfGuardDirectoryEnabled,
  WolfGuardDirectoryDisabledError,
} from "@/lib/wolf/guards-access.server";

export async function requireWolfGuardsApiContext(): Promise<
  { error: NextResponse } | { session: PlatformSession; workspace: CurrentWorkspace }
> {
  const auth = await requireInternalWorkspaceSession();
  if ("error" in auth) return auth;

  try {
    await assertWolfGuardDirectoryEnabled(auth.workspace.id);
  } catch (error) {
    const message =
      error instanceof WolfGuardDirectoryDisabledError
        ? error.message
        : "Guard Directory is not available.";
    return {
      error: NextResponse.json({ error: message }, { status: 403 }),
    };
  }

  return auth;
}

export function guardsApiErrorResponse(error: unknown): NextResponse {
  const message = error instanceof Error ? error.message : "Request failed.";
  const status = error instanceof WolfGuardDirectoryDisabledError
    ? 403
    : message.includes("not found")
      ? 404
      : apiErrorStatus(error, 500);
  return NextResponse.json({ error: message }, { status });
}