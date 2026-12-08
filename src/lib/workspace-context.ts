import { cache } from "react";
import { headers } from "next/headers";

import {
  CENTRAL_SITE_HOST,
  DEMO_WORKSPACE_SLUG,
  getRequestHost,
  isDemoDomainHost,
  isInternalDomainHost,
  parseClientPlatformSubdomainSafe,
} from "@/lib/app-domains";
import { resolveDemoRole } from "@/lib/demo/read-only";
import { getPlatformSession, type PlatformSession } from "@/lib/platform-session";
import { demoWorkspaceSlug } from "@/lib/runtime-surface";
import { authorizeUserForWorkspace } from "@/lib/workspace-authorization";
import { allowsAbhiPlatformWorkspaceAccess } from "@/lib/abhi/platform-demo";
import { allowsGreenDesertWorkspaceAccess } from "@/lib/greendesert/greendesert-workspace-access";
import { allowsPortalsBriefingPlatformWorkspaceAccess } from "@/lib/portals/registry";
import { ABHI_SLUG } from "@/lib/abhi-surface";
import {
  WOLF_SENTINEL_SLUG,
  isWolfSentinelSlug,
  requestTargetsWolfSentinel,
} from "@/lib/wolf/wolf-sentinel";
import { isWolfSentinelOperatorForInternalWorkspace } from "@/lib/wolf/wolf-sentinel-operator-access";
import { resolveTalantonSlugFromHost } from "@/lib/talanton-surface";
import { findWorkspaceByCustomerHostSlug } from "@/lib/wolf/wolf-customer-workspace-host";
import { isWolfRealtimeCustomerHost, parseWolfRealtimeCustomerSlug } from "@/lib/wolf/wolf-realtime-surface";
import {
  INTERNAL_WORKSPACE_SLUG,
  findWorkspaceById,
  findWorkspaceBySlug,
  type WorkspaceHostRecord,
} from "@/lib/workspace-host";

export { INTERNAL_WORKSPACE_SLUG };

/**
 * Runtime workspace tenancy context (RC1-C07).
 *
 * Separation:
 * - Identity: signed session (who the user is)
 * - Membership: authorizeUserForWorkspace (shared authz service)
 * - Active workspace: derived from the request host after authorization
 *
 * On customer subdomains the host is the tenant boundary.
 * Session workspace fields are a claim cache, not tenancy authority.
 */
export type CurrentWorkspace = {
  id: string;
  slug: string;
  name: string;
  workspaceType: string | null;
};

export type WorkspaceContextSource =
  | "host_slug"
  | "internal_default"
  | "demo_default"
  | "abhi_demo_default"
  | "session_claim"
  | "none";

export type WorkspaceContextDiagnostics = {
  host: string | null;
  sessionUser: {
    id: string;
    username: string;
    displayName: string;
    userType: string;
  } | null;
  /** Last workspace claim embedded in the session cookie (not tenancy authority). */
  sessionWorkspace: CurrentWorkspace | null;
  /** Host-derived active workspace after authorization. */
  resolvedWorkspace: CurrentWorkspace | null;
  source: WorkspaceContextSource;
  authenticated: boolean;
  authorized: boolean;
};

export class WorkspaceAccessError extends Error {
  readonly status: 401 | 403;

  constructor(message: string, status: 401 | 403) {
    super(message);
    this.name = "WorkspaceAccessError";
    this.status = status;
  }
}

function toCurrentWorkspace(record: WorkspaceHostRecord): CurrentWorkspace {
  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    workspaceType: record.workspaceType ?? null,
  };
}

/**
 * Resolve customer workspace slug from Host, then middleware `x-unit311-workspace-slug`.
 * APIs on customer hosts always receive the header even when forwarded Host is missing/wrong.
 */
function resolveCustomerHostSlug(
  requestHeaders: Headers,
  host: string | null,
): string | null {
  if (host) {
    const talantonSlug = resolveTalantonSlugFromHost(host);
    if (talantonSlug) return talantonSlug;
  }
  const fromHost = parseClientPlatformSubdomainSafe(host);
  if (fromHost) return fromHost;

  const wolfRealtimeSlug = parseWolfRealtimeCustomerSlug(host);
  if (wolfRealtimeSlug) return wolfRealtimeSlug;

  const headerSlug = requestHeaders.get("x-unit311-workspace-slug")?.trim().toLowerCase() || null;
  if (!headerSlug) return null;

  return parseClientPlatformSubdomainSafe(`${headerSlug}.${CENTRAL_SITE_HOST}`);
}

function sessionWorkspaceClaim(session: PlatformSession | null): CurrentWorkspace | null {
  if (!session?.workspaceId || !session.workspaceSlug || !session.workspaceName) {
    return null;
  }
  return {
    id: session.workspaceId,
    slug: session.workspaceSlug,
    name: session.workspaceName,
    workspaceType: null,
  };
}

/**
 * Resolve a workspace record for login / session creation.
 * Does not authorize — callers must use authorizeUserForWorkspace.
 */
export async function resolveWorkspaceBinding(options?: {
  workspaceSlug?: string | null;
  userWorkspaceId?: string | null;
  fallbackInternal?: boolean;
}): Promise<CurrentWorkspace | null> {
  const slug = options?.workspaceSlug?.trim().toLowerCase() || null;
  if (slug) {
    const bySlug = await findWorkspaceBySlug(slug);
    if (bySlug) return toCurrentWorkspace(bySlug);
  }

  const userWorkspaceId = options?.userWorkspaceId?.trim() || null;
  if (userWorkspaceId) {
    const byId = await findWorkspaceById(userWorkspaceId);
    if (byId) return toCurrentWorkspace(byId);
  }

  if (options?.fallbackInternal !== false) {
    const internal = await findWorkspaceBySlug(INTERNAL_WORKSPACE_SLUG);
    if (internal) return toCurrentWorkspace(internal);
  }

  return null;
}

/**
 * Attach workspace fields onto a platform session (login / re-bind).
 * These fields are an active-workspace claim cache, not membership proof.
 */
export function withSessionWorkspace(
  session: PlatformSession,
  workspace: CurrentWorkspace | null,
): PlatformSession {
  if (!workspace) {
    return {
      sub: session.sub,
      username: session.username,
      displayName: session.displayName,
      userType: session.userType,
      redirectPath: session.redirectPath,
      exp: session.exp,
    };
  }
  return {
    ...session,
    workspaceId: workspace.id,
    workspaceSlug: workspace.slug,
    workspaceName: workspace.name,
  };
}

async function authorizeActiveWorkspace(
  session: PlatformSession,
  workspace: CurrentWorkspace,
): Promise<boolean> {
  const slug = workspace.slug.trim().toLowerCase();
  if (allowsAbhiPlatformWorkspaceAccess(session, slug)) {
    return true;
  }
  if (allowsPortalsBriefingPlatformWorkspaceAccess(session.username, slug)) {
    return true;
  }
  if (allowsGreenDesertWorkspaceAccess(session, slug)) {
    return true;
  }

  const demoSlug = (demoWorkspaceSlug() || DEMO_WORKSPACE_SLUG).trim().toLowerCase();
  if (slug === demoSlug || slug === DEMO_WORKSPACE_SLUG) {
    if (resolveDemoRole(session.username)) return true;
  }

  const decision = await authorizeUserForWorkspace(session.sub, workspace.id, {
    workspace,
    userTypeHint: session.userType,
    sessionUsername: session.username,
  });
  return decision.allowed;
}

/**
 * ONLY supported way for modules/APIs to read the active workspace.
 * Request-scoped (React cache) so lookups happen at most once per request.
 *
 * Customer host: host workspace after identity + membership authorization.
 * Internal host: unit311 after authorization.
 * Demo host: demo workspace after authorization (same Internal Ops UI).
 * Apex / other: session claim only if the user is authorised for that workspace.
 */
export const getCurrentWorkspace = cache(async (): Promise<CurrentWorkspace | null> => {
  const snapshot = await getWorkspaceContextDiagnostics();
  return snapshot.resolvedWorkspace;
});

export async function requireCurrentWorkspace(): Promise<CurrentWorkspace> {
  const snapshot = await getWorkspaceContextDiagnostics();
  if (!snapshot.authenticated) {
    throw new WorkspaceAccessError("Authentication required.", 401);
  }
  if (!snapshot.resolvedWorkspace) {
    throw new WorkspaceAccessError(
      snapshot.sessionUser ? "Workspace access denied." : "Workspace context is required.",
      snapshot.sessionUser ? 403 : 401,
    );
  }
  return snapshot.resolvedWorkspace;
}

/**
 * Full diagnostics snapshot for tenancy verification.
 * Does not mutate the session cookie (rebind happens in middleware / login).
 */
export const getWorkspaceContextDiagnostics = cache(
  async (): Promise<WorkspaceContextDiagnostics> => {
    const requestHeaders = await headers();
    const host = getRequestHost({ headers: requestHeaders });
    const session = await getPlatformSession();
    const fromSession = sessionWorkspaceClaim(session);

    const sessionUser = session
      ? {
          id: session.sub,
          username: session.username,
          displayName: session.displayName,
          userType: session.userType,
        }
      : null;

    if (!session) {
      return {
        host,
        sessionUser: null,
        sessionWorkspace: null,
        resolvedWorkspace: null,
        source: "none",
        authenticated: false,
        authorized: false,
      };
    }

    const customerSlug = resolveCustomerHostSlug(requestHeaders, host);
    if (customerSlug && (isWolfSentinelSlug(customerSlug) || requestTargetsWolfSentinel(requestHeaders))) {
      const unit311Record = await findWorkspaceBySlug(INTERNAL_WORKSPACE_SLUG);
      if (!unit311Record) {
        return {
          host,
          sessionUser,
          sessionWorkspace: fromSession,
          resolvedWorkspace: null,
          source: "none",
          authenticated: true,
          authorized: false,
        };
      }
      const internalWorkspace = toCurrentWorkspace(unit311Record);
      const sentinelAllowed =
        isWolfSentinelOperatorForInternalWorkspace(session.username, internalWorkspace.slug) ||
        (await authorizeActiveWorkspace(session, internalWorkspace));
      return {
        host,
        sessionUser,
        sessionWorkspace: fromSession,
        resolvedWorkspace: sentinelAllowed ? internalWorkspace : null,
        source: sentinelAllowed ? "host_slug" : "none",
        authenticated: true,
        authorized: sentinelAllowed,
      };
    }

    if (customerSlug) {
      const record =
        (await findWorkspaceBySlug(customerSlug)) ??
        (isWolfRealtimeCustomerHost(host)
          ? await findWorkspaceByCustomerHostSlug(customerSlug)
          : null);
      if (!record) {
        if (session && allowsAbhiPlatformWorkspaceAccess(session, customerSlug)) {
          return {
            host,
            sessionUser,
            sessionWorkspace: fromSession,
            resolvedWorkspace: {
              id: "abhi-workspace",
              slug: ABHI_SLUG,
              name: "ABHI",
              workspaceType: "Customer",
            },
            source: "abhi_demo_default",
            authenticated: true,
            authorized: true,
          };
        }
        return {
          host,
          sessionUser,
          sessionWorkspace: fromSession,
          resolvedWorkspace: null,
          source: "none",
          authenticated: true,
          authorized: false,
        };
      }

      const workspace = toCurrentWorkspace(record);
      const allowed = await authorizeActiveWorkspace(session, workspace);
      return {
        host,
        sessionUser,
        sessionWorkspace: fromSession,
        resolvedWorkspace: allowed ? workspace : null,
        source: allowed ? "host_slug" : "none",
        authenticated: true,
        authorized: allowed,
      };
    }

    const isDemoHost =
      isDemoDomainHost(host) || requestHeaders.get("x-unit311-demo") === "1";

    if (isDemoHost) {
      const demo = await findWorkspaceBySlug(demoWorkspaceSlug());
      if (!demo) {
        if (session && resolveDemoRole(session.username)) {
          return {
            host,
            sessionUser,
            sessionWorkspace: fromSession,
            resolvedWorkspace: {
              id: "demo-workspace",
              slug: demoWorkspaceSlug(),
              name: "Demo",
              workspaceType: "Demo",
            },
            source: "demo_default",
            authenticated: true,
            authorized: true,
          };
        }
        return {
          host,
          sessionUser,
          sessionWorkspace: fromSession,
          resolvedWorkspace: null,
          source: "none",
          authenticated: true,
          authorized: false,
        };
      }

      const workspace = toCurrentWorkspace(demo);
      const allowed = await authorizeActiveWorkspace(session, workspace);
      return {
        host,
        sessionUser,
        sessionWorkspace: fromSession,
        resolvedWorkspace: allowed ? workspace : null,
        source: allowed ? "demo_default" : "none",
        authenticated: true,
        authorized: allowed,
      };
    }

    if (isInternalDomainHost(host)) {
      const internal = await findWorkspaceBySlug(INTERNAL_WORKSPACE_SLUG);
      if (!internal) {
        return {
          host,
          sessionUser,
          sessionWorkspace: fromSession,
          resolvedWorkspace: null,
          source: "none",
          authenticated: true,
          authorized: false,
        };
      }

      const workspace = toCurrentWorkspace(internal);
      const allowed = await authorizeActiveWorkspace(session, workspace);
      return {
        host,
        sessionUser,
        sessionWorkspace: fromSession,
        resolvedWorkspace: allowed ? workspace : null,
        source: allowed ? "internal_default" : "none",
        authenticated: true,
        authorized: allowed,
      };
    }

    // Apex / non-tenant hosts: no host tenant boundary.
    // Active workspace may follow the session claim when membership allows it.
    if (fromSession) {
      const allowed = await authorizeActiveWorkspace(session, fromSession);
      return {
        host,
        sessionUser,
        sessionWorkspace: fromSession,
        resolvedWorkspace: allowed ? fromSession : null,
        source: allowed ? "session_claim" : "none",
        authenticated: true,
        authorized: allowed,
      };
    }

    return {
      host,
      sessionUser,
      sessionWorkspace: null,
      resolvedWorkspace: null,
      source: "none",
      authenticated: true,
      authorized: false,
    };
  },
);
