import { NextResponse, type NextRequest } from "next/server";

import {
  DEMO_WORKSPACE_SLUG,
  getRequestHost,
  parseClientPlatformSubdomainSafe,
  parseSafePostLoginNext,
} from "@/lib/app-domains";
import { canonicalizePortalRedirect } from "@/lib/portals/middleware-edge";
import { resolveDemoRole } from "@/lib/demo/read-only";
import { demoWorkspaceSlug } from "@/lib/runtime-surface";
import {
  PLATFORM_SESSION_COOKIE,
  readPlatformSessionToken,
  type PlatformSession,
} from "@/lib/platform-session-token";
import { authorizeUserForWorkspace } from "@/lib/workspace-authorization";
import { INTERNAL_WORKSPACE_SLUG, findWorkspaceBySlug } from "@/lib/workspace-host";
import { isWolfSentinelSlug } from "@/lib/wolf/wolf-sentinel";
import { isWolfSentinelOperatorUsername } from "@/lib/wolf/wolf-sentinel-operator-access";
import {
  rebindSessionToWorkspace,
  sessionNeedsWorkspaceRebind,
} from "@/lib/workspace-session-rebind";

export type CustomerHostSessionGate =
  | { status: "anonymous" }
  | { status: "invalid" }
  | { status: "workspace_missing" }
  | { status: "forbidden"; session: PlatformSession }
  | {
      status: "ok";
      session: PlatformSession;
      workspace: { id: string; slug: string; name: string };
      needsRebind: boolean;
    };

/**
 * Identity + membership gate for customer workspace hosts.
 * Active workspace is always the host workspace after authorization.
 */
export async function evaluateCustomerHostSessionGate(
  request: NextRequest,
  workspaceSlug: string,
): Promise<CustomerHostSessionGate> {
  const token = request.cookies.get(PLATFORM_SESSION_COOKIE)?.value;
  if (!token) {
    return { status: "anonymous" };
  }

  const session = await readPlatformSessionToken(token);
  if (!session) {
    return { status: "invalid" };
  }

  const hostSlug = workspaceSlug.trim().toLowerCase();
  // Edge middleware must not import wolf-customer-workspace-host (pulls platform-auth via workspace admin).
  // Host → workspace slug is authoritative; API handlers use full discovery in workspace-context.
  const record = await findWorkspaceBySlug(workspaceSlug);
  if (!record && isWolfSentinelSlug(hostSlug)) {
    record = await findWorkspaceBySlug(INTERNAL_WORKSPACE_SLUG);
  }
  if (!record) {
    return { status: "workspace_missing" };
  }

  const workspace = {
    id: record.id,
    slug: record.slug,
    name: record.name,
  };

  const demoSlug = (demoWorkspaceSlug() || DEMO_WORKSPACE_SLUG).trim().toLowerCase();
  if (
    (hostSlug === demoSlug || hostSlug === DEMO_WORKSPACE_SLUG) &&
    resolveDemoRole(session.username)
  ) {
    return {
      status: "ok",
      session,
      workspace,
      needsRebind: sessionNeedsWorkspaceRebind(session, workspace),
    };
  }

  const decision = await authorizeUserForWorkspace(session.sub, workspace.id, {
    workspace,
    userTypeHint: session.userType,
    sessionUsername: session.username,
  });

  if (
    !decision.allowed &&
    isWolfSentinelSlug(hostSlug) &&
    workspace.slug === INTERNAL_WORKSPACE_SLUG &&
    isWolfSentinelOperatorUsername(session.username)
  ) {
    return {
      status: "ok",
      session,
      workspace,
      needsRebind: sessionNeedsWorkspaceRebind(session, workspace),
    };
  }

  if (!decision.allowed) {
    // Password-gated external portal logins use synthetic session IDs (no platform_users row).
    if (
      (decision.reason === "user_not_found" || decision.reason === "error") &&
      session.userType === "external" &&
      session.workspaceId === workspace.id &&
      canonicalizePortalRedirect(session.redirectPath)
    ) {
      return {
        status: "ok",
        session,
        workspace,
        needsRebind: sessionNeedsWorkspaceRebind(session, workspace),
      };
    }
    return { status: "forbidden", session };
  }

  return {
    status: "ok",
    session,
    workspace,
    needsRebind: sessionNeedsWorkspaceRebind(session, workspace),
  };
}

export function customerHostLoginRedirect(
  workspaceOrigin: string,
  nextPath?: string | null,
): NextResponse {
  // Keep auth on the customer host so tenants see their own login branding.
  const url = new URL(`${workspaceOrigin}/login`);
  const safeNext =
    nextPath?.trim() ? parseSafePostLoginNext(nextPath) ?? null : null;
  if (safeNext) {
    url.searchParams.set("next", safeNext);
  }
  return NextResponse.redirect(url.toString(), 307);
}

/**
 * Apply host-authoritative rebind on an outgoing middleware response when needed.
 */
export async function applyCustomerHostRebindIfNeeded(options: {
  request: NextRequest;
  response: NextResponse;
  gate: Extract<CustomerHostSessionGate, { status: "ok" }>;
}): Promise<NextResponse> {
  const { request, response, gate } = options;
  if (!gate.needsRebind) {
    return response;
  }

  const host = getRequestHost(request);
  await rebindSessionToWorkspace({
    session: gate.session,
    workspace: gate.workspace,
    host,
    response,
    request,
  });
  return response;
}

export function readCustomerHostSlugFromRequest(request: NextRequest): string | null {
  return parseClientPlatformSubdomainSafe(getRequestHost(request));
}
