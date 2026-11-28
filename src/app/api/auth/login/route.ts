import { NextRequest, NextResponse } from "next/server";

import { applyCrossHostLoginCors } from "@/lib/platform-login-cors";

import {
  PLATFORM_SESSION_MAX_AGE_SECONDS,
  createPlatformSessionToken,
  normalizePlatformUsername,
  type PlatformSession,
} from "@/lib/platform-auth";
import { applyPlatformSessionCookie, applyOverviewEntryGateCookie } from "@/lib/platform-session-cookie";
import { applyPortalsBriefingGateCookie } from "@/lib/portals/briefing/cookies";
import {
  resolveAnyPortalPostLoginUrl,
  resolveAnyPortalSessionRedirect,
  resolvePortalPostLoginUrl,
  resolvePortalSessionRedirect,
} from "@/lib/portals/post-login";
import {
  getPortalPackBySlug,
  isPortalsBriefingAllowedUsername,
  listPortalWorkspacePacks,
} from "@/lib/portals/registry";
import {
  DEMO_WORKSPACE_SLUG,
  DEMO_SITE_URL,
  INTERNAL_SITE_URL,
  customerWorkspaceOrigin,
  getRequestHost,
  isDemoDomainHost,
  isInternalDomainHost,
  parseClientPlatformSubdomainSafe,
  parseLoginReturnTo,
  parseSafePostLoginNext,
  parseValidWorkspaceReturnTo,
  clampAbsolutePostLoginRedirect,
  resolveBrowserRedirectPathForHost,
  workspacePostLoginUrl,
} from "@/lib/app-domains";
import { loginPlatformUser } from "@/lib/platform-users-service";
import { recordPlatformUserLogin } from "@/lib/external-platform-users-service";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { matchOnwardAirClientPortalPathname } from "@/lib/onwardair/client-portal-routes";
import {
  ABHI_DEMO_PLATFORM_USERNAME,
  ABHI_PORTALS_ADMIN_USERNAME,
  ABHI_PORTALS_SHARED_PASSWORD,
  isAbhiPortalsAllowedUsername,
} from "@/lib/abhi/portals-auth";
import {
  ONWARDAIR_DEMO_PLATFORM_USERNAME,
  ONWARDAIR_PORTALS_ADMIN_USERNAME,
  ONWARDAIR_PORTALS_SHARED_PASSWORD,
  isOnwardAirPortalsAllowedUsername,
} from "@/lib/onwardair/portals-demo";
import {
  TALANTON_DEMO_PLATFORM_USERNAME,
  TALANTON_PORTALS_ADMIN_USERNAME,
  TALANTON_PORTALS_SHARED_PASSWORD,
  isTalantonPortalsAllowedUsername,
} from "@/lib/talanton/portals-demo";
import { isAbhiSlug } from "@/lib/abhi-surface";
import { isOnwardAirSlug, ONWARDAIR_SLUG } from "@/lib/onwardair-surface";
import {
  canonicalizeTalantonImpactSlug,
  isTalantonImpactSlug,
  TALANTON_IMPACT_SLUG,
} from "@/lib/talanton-surface";
import { canonicalizeSaecWorkspaceSlug, isSaecSlug, SAEC_SLUG } from "@/lib/saec-surface";
import {
  isSaecDiscoveryUsername,
  SAEC_DISCOVERY_DISPLAY_NAME,
  SAEC_DISCOVERY_USERNAME,
  verifySaecDiscoveryPassword,
  wantsSaecDiscoveryPostLogin,
} from "@/lib/saec-discovery/discovery-auth";
import {
  provisionSaecDiscoveryAccount,
  resolveSaecDiscoveryPlatformUserId,
} from "@/lib/saec-discovery/provision-discovery-account";
import { canonicalizePailexSlug } from "@/lib/pailex/pailex-surface";
import {
  GREENDESERT_BOARD_USERNAME,
} from "@/lib/greendesert/greendesert-board-portal-data";
import {
  isGreenDesertBoardPortalUsername,
  verifyGreenDesertBoardPortalPassword,
} from "@/lib/greendesert/greendesert-board-portal-auth-server";
import {
  greenDesertClientPortalAbsoluteUrl,
  matchGreenDesertClientPortalPathname,
  type GreenDesertClientPortalRoute,
} from "@/lib/greendesert/client-portal-routes";
import {
  getGreenDesertClientPortalByUsername,
  isGreenDesertClientPortalUsername,
  verifyGreenDesertClientPortalPassword,
} from "@/lib/greendesert/greendesert-portal-auth-server";
import { GREENDESERT_SLUG, isGreenDesertHost, isGreenDesertSlug } from "@/lib/greendesert-surface";
import { canonicalizeWolfCentralSlug, isWolfCentralSlug, WOLF_CENTRAL_ORIGIN } from "@/lib/wolf/wolf-surface";
import {
  isOmnitransitPortalsAllowedUsername,
} from "@/lib/saec/portals-auth";
import { verifyOmnitransitPortalsPassword } from "@/lib/saec/portals-auth-server";
import { omnitransitPortalAbsoluteUrl, type OmnitransitPortalRoute } from "@/lib/saec/client-portal-routes";
import { workspaceNeedsCustomerOnboarding } from "@/lib/workspace-customer-onboarding-service";
import {
  DEMO_PORTALS_ADMIN_USERNAME,
  DEMO_PORTALS_PLATFORM_PASSWORD,
  isDemoPortalsAllowedUsername,
} from "@/lib/demo/portals-auth";
import {
  INTERNAL_WORKSPACE_SLUG,
  resolveWorkspaceBinding,
  withSessionWorkspace,
} from "@/lib/workspace-context";

export const dynamic = "force-dynamic";

const DEMO_LOGIN = {
  username: "client",
  password: "client",
  redirectPath: "/dashboard",
  userId: "00000000-0000-4000-8000-000000000001",
} as const;

/**
 * Demo login (client/client) is a local/dev convenience only.
 * Disabled by default. Never available when NODE_ENV or VERCEL_ENV is production,
 * even if ENABLE_DEMO_LOGIN is set.
 */
function isDemoLoginEnabled(): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  if (process.env.VERCEL_ENV === "production") {
    return false;
  }
  return process.env.ENABLE_DEMO_LOGIN === "true";
}

function returnToFromReferer(request: NextRequest): string | null {
  const referer = request.headers.get("referer");
  if (!referer) return null;
  try {
    return new URL(referer).searchParams.get("return_to");
  } catch {
    return null;
  }
}

function nextFromReferer(request: NextRequest): string | null {
  const referer = request.headers.get("referer");
  if (!referer) return null;
  try {
    return new URL(referer).searchParams.get("next");
  } catch {
    return null;
  }
}

function wantsAbhiPortalsNext(nextRaw: string | null | undefined): boolean {
  const nextPath = parseSafePostLoginNext(nextRaw);
  const rawNext = String(nextRaw ?? "").trim();
  return (
    nextPath === "/portals" ||
    nextPath?.startsWith("/portals/") === true ||
    rawNext === "/portals" ||
    rawNext.startsWith("/portals?")
  );
}

function applyPortalsGateIfNeeded(
  response: NextResponse,
  request: NextRequest,
  options: { nextRaw: string | null; username?: string | null; userType: string; workspaceSlug?: string | null },
) {
  if (options.userType === "external") return;
  if (!wantsAbhiPortalsNext(options.nextRaw)) return;

  const slug = options.workspaceSlug;
  if (slug && isPortalsBriefingAllowedUsername(options.username, slug)) {
    applyPortalsBriefingGateCookie(response, request);
    return;
  }

  for (const pack of listPortalWorkspacePacks()) {
    if (pack.briefing?.isAllowedUsername(options.username)) {
      applyPortalsBriefingGateCookie(response, request);
      break;
    }
  }
}

function wantsOverviewPortalNext(nextRaw: string | null | undefined): boolean {
  const nextPath = parseSafePostLoginNext(nextRaw);
  const match = matchOnwardAirClientPortalPathname(nextPath ?? "");
  return match?.route.portalKind === "overview";
}

function applyOverviewEntryGateIfNeeded(
  response: NextResponse,
  request: NextRequest,
  options: {
    nextRaw: string | null;
    redirectPath: string;
    userType: string;
    username?: string | null;
  },
) {
  if (options.userType !== "external") return;

  const overviewRoute = resolvePortalSessionRedirect({
    workspaceSlug: ONWARDAIR_SLUG,
    redirectPath: options.redirectPath,
    nextRaw: options.nextRaw,
    username: options.username,
  });
  const isOverviewLogin =
    overviewRoute === "/overview" ||
    wantsOverviewPortalNext(options.nextRaw) ||
    options.redirectPath === "/overview";

  if (isOverviewLogin) {
    applyOverviewEntryGateCookie(response, request);
  }
}

/**
 * Resolve post-login navigation.
 * Priority for Talanton company-portal externals: assigned portal URL (never admin dashboard).
 * Otherwise: workspace return_to → demo/internal return_to (+ optional next) →
 * deep-link next → stored redirect_path (canonicalized).
 */
async function resolvePostLoginRedirect(options: {
  redirectPath: string;
  requestHost: string | null;
  returnToRaw: string | null;
  nextRaw: string | null;
  userType: string;
  username?: string | null;
}): Promise<string> {
  const { redirectPath, requestHost, returnToRaw, nextRaw, userType, username } = options;
  const loginReturn = parseLoginReturnTo(returnToRaw);
  const opsOriginFromReturn =
    loginReturn?.kind === "demo" || loginReturn?.kind === "internal"
      ? loginReturn.origin
      : undefined;
  const nextPath = parseSafePostLoginNext(nextRaw);
  const wantsPortalsNext = wantsAbhiPortalsNext(nextRaw);
  const hostSlug = parseClientPlatformSubdomainSafe(requestHost);
  const portalsAllowed = hostSlug
    ? isPortalsBriefingAllowedUsername(username, hostSlug)
    : isDemoDomainHost(requestHost)
      ? isPortalsBriefingAllowedUsername(username, DEMO_WORKSPACE_SLUG)
      : listPortalWorkspacePacks().some((pack) => pack.briefing?.isAllowedUsername(username));

  // Prefer /portals whenever the deep-link asked for it (demo/admin only).
  // Do this before the generic workspace → dashboard default.
  if (wantsPortalsNext && portalsAllowed && userType !== "external") {
    const fromReturn =
      loginReturn?.kind === "workspace"
        ? loginReturn.origin
        : parseValidWorkspaceReturnTo(returnToRaw);
    const fromReturnSlug = fromReturn
      ? parseClientPlatformSubdomainSafe(new URL(fromReturn).host)
      : null;
    const origin =
      (fromReturn &&
      (isAbhiSlug(fromReturnSlug) ||
        isTalantonImpactSlug(fromReturnSlug) ||
        isOnwardAirSlug(fromReturnSlug))
        ? fromReturn
        : null) ||
      (isAbhiSlug(hostSlug)
        ? customerWorkspaceOrigin(hostSlug!)
        : isTalantonImpactSlug(hostSlug)
          ? customerWorkspaceOrigin(hostSlug!)
          : isOnwardAirSlug(hostSlug)
            ? customerWorkspaceOrigin(hostSlug!)
            : isDemoDomainHost(requestHost)
              ? DEMO_SITE_URL
              : null);
    if (origin) {
      return `${origin.replace(/\/$/, "")}/portals`;
    }
  }

  // Demo / Internal hosts must keep the user on that host after login.
  // Never bounce a Demo login onto internal.unit311central.com.
  // Demo apex `/` always clears the session and forces /login, so land on /dashboard.
  if (userType !== "external" && isDemoDomainHost(requestHost)) {
    const path = nextPath && nextPath !== "/" ? nextPath : "/dashboard";
    return clampAbsolutePostLoginRedirect(`${DEMO_SITE_URL}${path}`, returnToRaw);
  }
  if (userType !== "external" && isInternalDomainHost(requestHost)) {
    const path = nextPath && nextPath !== "/" ? nextPath : "/";
    const target =
      path === "/" ? `${INTERNAL_SITE_URL}/` : `${INTERNAL_SITE_URL}${path}`;
    return clampAbsolutePostLoginRedirect(target, returnToRaw);
  }

  // Company/member portal externals must never land in the admin shell.
  if (userType === "external") {
    const portalUrl = resolveAnyPortalPostLoginUrl({
      redirectPath,
      nextRaw: nextPath ?? nextRaw,
      returnToRaw,
      requestHost,
      username,
    });
    if (portalUrl) return portalUrl;
  }

  if (loginReturn?.kind === "preview_wolf") {
    const { WOLF_CENTRAL_PREVIEW_ENTRY_PATH } =
      require("@/lib/wolf/wolf-preview-tenancy") as typeof import("@/lib/wolf/wolf-preview-tenancy");
    const origin = loginReturn.origin.replace(/\/$/, "");
    if (nextPath && nextPath !== "/") {
      return `${origin}${nextPath.startsWith("/") ? nextPath : `/${nextPath}`}`;
    }
    return `${origin}${WOLF_CENTRAL_PREVIEW_ENTRY_PATH}`;
  }

  if (loginReturn?.kind === "workspace") {
    const slug = parseClientPlatformSubdomainSafe(new URL(loginReturn.origin).host);
    // Only land on /portals when that was the explicit deep-link (e.g. login?next=/portals).
    if (
      wantsPortalsNext &&
      (isAbhiSlug(slug) || isTalantonImpactSlug(slug)) &&
      portalsAllowed &&
      userType !== "external"
    ) {
      return `${loginReturn.origin.replace(/\/$/, "")}/portals`;
    }
    let needsOnboarding = false;
    if (slug) {
      try {
        needsOnboarding = await workspaceNeedsCustomerOnboarding(slug);
      } catch {
        needsOnboarding = false;
      }
    }
    return workspacePostLoginUrl(loginReturn.origin, needsOnboarding ? "onboarding" : "dashboard");
  }

  if (loginReturn?.kind === "demo" || loginReturn?.kind === "internal") {
    const defaultPath = loginReturn.kind === "demo" ? "/dashboard" : "/";
    const path = nextPath && nextPath !== "/" ? nextPath : defaultPath;
    return clampAbsolutePostLoginRedirect(
      resolveBrowserRedirectPathForHost(path, requestHost, {
        userType: "internal",
        opsOrigin: loginReturn.origin,
      }),
      returnToRaw,
    );
  }

  // Workspace-only helper still used by older clients that only send validated workspace URLs.
  const workspaceOnly = parseValidWorkspaceReturnTo(returnToRaw);
  if (workspaceOnly) {
    const slug = parseClientPlatformSubdomainSafe(new URL(workspaceOnly).host);
    if (
      wantsPortalsNext &&
      (isAbhiSlug(slug) || isTalantonImpactSlug(slug)) &&
      portalsAllowed &&
      userType !== "external"
    ) {
      return `${workspaceOnly.replace(/\/$/, "")}/portals`;
    }
    let needsOnboarding = false;
    if (slug) {
      try {
        needsOnboarding = await workspaceNeedsCustomerOnboarding(slug);
      } catch {
        needsOnboarding = false;
      }
    }
    return workspacePostLoginUrl(workspaceOnly, needsOnboarding ? "onboarding" : "dashboard");
  }

  if (nextPath) {
    return clampAbsolutePostLoginRedirect(
      resolveBrowserRedirectPathForHost(nextPath, requestHost, {
        userType: userType === "external" ? "external" : "internal",
        opsOrigin: opsOriginFromReturn,
      }),
      returnToRaw,
    );
  }

  return clampAbsolutePostLoginRedirect(
    resolveBrowserRedirectPathForHost(redirectPath, requestHost, {
      userType,
      opsOrigin: opsOriginFromReturn,
    }),
    returnToRaw,
  );
}

async function createDemoLoginResponse(
  request: NextRequest,
  returnToRaw: string | null,
  nextRaw: string | null,
) {
  const loginReturn = parseLoginReturnTo(returnToRaw);
  const workspaceSlug =
    loginReturn?.kind === "workspace"
      ? parseClientPlatformSubdomainSafe(new URL(loginReturn.origin).host)
      : null;
  const workspace = await resolveWorkspaceBinding({
    workspaceSlug,
    fallbackInternal: !workspaceSlug,
  });

  const session: PlatformSession = withSessionWorkspace(
    {
      sub: DEMO_LOGIN.userId,
      username: DEMO_LOGIN.username,
      displayName: "Client",
      userType: "internal",
      redirectPath: "/",
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const redirectPath = await resolvePostLoginRedirect({
    redirectPath: DEMO_LOGIN.redirectPath,
    requestHost: getRequestHost(request),
    returnToRaw,
    nextRaw,
    userType: "internal",
  });

  const response = NextResponse.json({
    redirectPath,
    userType: session.userType,
    displayName: session.displayName,
    workspace: workspace
      ? { id: workspace.id, slug: workspace.slug, name: workspace.name }
      : null,
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);

  return response;
}

async function createAbhiPortalsCredentialLoginResponse(
  request: NextRequest,
  usernameRaw: string,
  returnToRaw: string | null,
  nextRaw: string | null,
  workspaceSlug: string | null,
) {
  const username = normalizePlatformUsername(usernameRaw);
  if (!isAbhiSlug(workspaceSlug) || !isAbhiPortalsAllowedUsername(username)) {
    return null;
  }

  const workspace = await resolveWorkspaceBinding({
    workspaceSlug,
    fallbackInternal: false,
  });

  const displayName = username === ABHI_PORTALS_ADMIN_USERNAME ? "ABHI Portals Admin" : "ABHI Demo";
  const session: PlatformSession = withSessionWorkspace(
    {
      sub:
        username === ABHI_PORTALS_ADMIN_USERNAME
          ? "00000000-0000-4000-8000-00000000ab01"
          : "00000000-0000-4000-8000-00000000ab02",
      username,
      displayName,
      userType: "internal",
      redirectPath: "/dashboard",
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const redirectPath = await resolvePostLoginRedirect({
    redirectPath: "/dashboard",
    requestHost: getRequestHost(request),
    returnToRaw,
    nextRaw,
    userType: "internal",
    username,
  });

  const response = NextResponse.json({
    redirectPath,
    userType: session.userType,
    displayName: session.displayName,
    workspace: workspace
      ? { id: workspace.id, slug: workspace.slug, name: workspace.name }
      : null,
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);
  applyPortalsGateIfNeeded(response, request, {
    nextRaw,
    username,
    userType: "internal",
  });
  return response;
}

async function createTalantonPortalsCredentialLoginResponse(
  request: NextRequest,
  usernameRaw: string,
  returnToRaw: string | null,
  nextRaw: string | null,
  workspaceSlug: string | null,
) {
  const username = normalizePlatformUsername(usernameRaw);
  if (!isTalantonImpactSlug(workspaceSlug) || !isTalantonPortalsAllowedUsername(username)) {
    return null;
  }

  const workspace = await resolveWorkspaceBinding({
    workspaceSlug: canonicalizeTalantonImpactSlug(workspaceSlug) ?? TALANTON_IMPACT_SLUG,
    fallbackInternal: false,
  });

  const displayName =
    username === TALANTON_PORTALS_ADMIN_USERNAME
      ? "Talanton Portals Admin"
      : "Talanton Demo";
  const session: PlatformSession = withSessionWorkspace(
    {
      sub:
        username === TALANTON_PORTALS_ADMIN_USERNAME
          ? "00000000-0000-4000-8000-00000000ti01"
          : "00000000-0000-4000-8000-00000000ti02",
      username,
      displayName,
      userType: "internal",
      redirectPath: "/dashboard",
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const redirectPath = await resolvePostLoginRedirect({
    redirectPath: "/dashboard",
    requestHost: getRequestHost(request),
    returnToRaw,
    nextRaw,
    userType: "internal",
    username,
  });

  const response = NextResponse.json({
    redirectPath,
    userType: session.userType,
    displayName: session.displayName,
    workspace: workspace
      ? { id: workspace.id, slug: workspace.slug, name: workspace.name }
      : null,
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);
  applyPortalsGateIfNeeded(response, request, {
    nextRaw,
    username,
    userType: "internal",
  });
  return response;
}

async function createOnwardAirPortalsCredentialLoginResponse(
  request: NextRequest,
  usernameRaw: string,
  returnToRaw: string | null,
  nextRaw: string | null,
  workspaceSlug: string | null,
) {
  const username = normalizePlatformUsername(usernameRaw);
  if (!isOnwardAirSlug(workspaceSlug) || !isOnwardAirPortalsAllowedUsername(username)) {
    return null;
  }

  const workspace = await resolveWorkspaceBinding({
    workspaceSlug,
    fallbackInternal: false,
  });

  const displayName =
    username === ONWARDAIR_PORTALS_ADMIN_USERNAME
      ? "OnwardAir Portals Admin"
      : "OnwardAir Demo";
  const session: PlatformSession = withSessionWorkspace(
    {
      sub:
        username === ONWARDAIR_PORTALS_ADMIN_USERNAME
          ? "00000000-0000-4000-8000-00000000oa01"
          : "00000000-0000-4000-8000-00000000oa02",
      username,
      displayName,
      userType: "internal",
      redirectPath: "/dashboard",
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const redirectPath = await resolvePostLoginRedirect({
    redirectPath: "/dashboard",
    requestHost: getRequestHost(request),
    returnToRaw,
    nextRaw,
    userType: "internal",
    username,
  });

  const response = NextResponse.json({
    redirectPath,
    userType: session.userType,
    displayName: session.displayName,
    workspace: workspace
      ? { id: workspace.id, slug: workspace.slug, name: workspace.name }
      : null,
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);
  applyPortalsGateIfNeeded(response, request, {
    nextRaw,
    username,
    userType: "internal",
  });
  return response;
}

async function createDemoPortalsCredentialLoginResponse(
  request: NextRequest,
  usernameRaw: string,
  returnToRaw: string | null,
  nextRaw: string | null,
  workspaceSlug: string | null,
) {
  const username = normalizePlatformUsername(usernameRaw);
  const onDemoHost = isDemoDomainHost(getRequestHost(request));
  if (
    (workspaceSlug !== DEMO_WORKSPACE_SLUG && !onDemoHost) ||
    !isDemoPortalsAllowedUsername(username)
  ) {
    return null;
  }

  const workspace = await resolveWorkspaceBinding({
    workspaceSlug: DEMO_WORKSPACE_SLUG,
    fallbackInternal: false,
  });

  const displayName =
    username === DEMO_PORTALS_ADMIN_USERNAME ? "Northstar Portals Admin" : "Northstar Demo";
  const session: PlatformSession = withSessionWorkspace(
    {
      sub:
        username === DEMO_PORTALS_ADMIN_USERNAME
          ? "00000000-0000-4000-8000-00000000ns01"
          : "00000000-0000-4000-8000-00000000ns02",
      username,
      displayName,
      userType: "internal",
      redirectPath: "/dashboard",
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const redirectPath = await resolvePostLoginRedirect({
    redirectPath: "/dashboard",
    requestHost: getRequestHost(request),
    returnToRaw,
    nextRaw,
    userType: "internal",
    username,
  });

  const response = NextResponse.json({
    redirectPath,
    userType: session.userType,
    displayName: session.displayName,
    workspace: workspace
      ? { id: workspace.id, slug: workspace.slug, name: workspace.name }
      : null,
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);
  applyPortalsGateIfNeeded(response, request, {
    nextRaw,
    username,
    userType: "internal",
    workspaceSlug: DEMO_WORKSPACE_SLUG,
  });
  return response;
}

async function createGreenDesertBoardPortalLoginResponse(
  request: NextRequest,
  usernameRaw: string,
  password: string,
  returnToRaw: string | null,
  nextRaw: string | null,
  workspaceSlug: string | null,
) {
  const username = normalizePlatformUsername(usernameRaw);
  if (!isGreenDesertSlug(workspaceSlug) || !isGreenDesertBoardPortalUsername(username)) {
    return null;
  }
  if (!verifyGreenDesertBoardPortalPassword(password)) {
    return null;
  }

  const workspace = await resolveWorkspaceBinding({
    workspaceSlug: GREENDESERT_SLUG,
    fallbackInternal: false,
  });

  const session: PlatformSession = withSessionWorkspace(
    {
      sub: "00000000-0000-4000-8000-00000000gd01",
      username: GREENDESERT_BOARD_USERNAME,
      displayName: "Green Desert Board Member",
      userType: "external",
      redirectPath: "/board",
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const redirectPath = await resolvePostLoginRedirect({
    redirectPath: "/board",
    requestHost: getRequestHost(request),
    returnToRaw,
    nextRaw,
    userType: "external",
    username,
  });

  const response = NextResponse.json({
    redirectPath,
    userType: session.userType,
    displayName: session.displayName,
    workspace: workspace
      ? { id: workspace.id, slug: workspace.slug, name: workspace.name }
      : null,
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);
  return response;
}

function resolveGreenDesertClientPortalRoute(
  nextRaw: string | null | undefined,
  username: string,
): GreenDesertClientPortalRoute | null {
  const nextPath = String(nextRaw ?? "")
    .trim()
    .split("?")[0];
  if (nextPath) {
    const matched = matchGreenDesertClientPortalPathname(
      nextPath.startsWith("/") ? nextPath : `/${nextPath}`,
    );
    if (matched) return matched.route;
  }
  return getGreenDesertClientPortalByUsername(username);
}

async function createGreenDesertClientPortalLoginResponse(
  request: NextRequest,
  usernameRaw: string,
  password: string,
  returnToRaw: string | null,
  nextRaw: string | null,
  workspaceSlug: string | null,
) {
  const username = normalizePlatformUsername(usernameRaw);
  const requestHost = getRequestHost(request);
  const onGreenDesertSurface =
    isGreenDesertSlug(workspaceSlug) || isGreenDesertHost(requestHost);
  if (!onGreenDesertSurface || !isGreenDesertClientPortalUsername(username)) {
    return null;
  }
  if (!verifyGreenDesertClientPortalPassword(password)) {
    return null;
  }

  const route = resolveGreenDesertClientPortalRoute(nextRaw, username);
  if (!route || normalizePlatformUsername(route.username) !== username) {
    return null;
  }

  const sessionRedirectPath = `/${route.path}`;

  const workspace = await resolveWorkspaceBinding({
    workspaceSlug: GREENDESERT_SLUG,
    fallbackInternal: false,
  });

  const session: PlatformSession = withSessionWorkspace(
    {
      sub: "00000000-0000-4000-8000-00000000gd02",
      username,
      displayName: "Jeddah Technologies Portal User",
      userType: "external",
      redirectPath: sessionRedirectPath,
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const portalUrl = greenDesertClientPortalAbsoluteUrl(route);
  if (!portalUrl) return null;

  const response = NextResponse.json({
    redirectPath: portalUrl,
    userType: session.userType,
    displayName: session.displayName,
    workspace: workspace
      ? { id: workspace.id, slug: workspace.slug, name: workspace.name }
      : null,
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);
  return response;
}

async function createOmnitransitPortalsExternalLoginResponse(
  request: NextRequest,
  usernameRaw: string,
  password: string,
  returnToRaw: string | null,
  nextRaw: string | null,
  workspaceSlug: string | null,
) {
  const username = normalizePlatformUsername(usernameRaw);
  if (!isSaecSlug(workspaceSlug) || !isOmnitransitPortalsAllowedUsername(username)) {
    return null;
  }
  if (!verifyOmnitransitPortalsPassword(password)) {
    return null;
  }

  const pack = getPortalPackBySlug(SAEC_SLUG);
  if (!pack) return null;

  const nextPath = String(nextRaw ?? "")
    .trim()
    .split("?")[0];
  const nextMatch = pack.matcher.matchPathname(nextPath.startsWith("/") ? nextPath : `/${nextPath}`);
  if (!nextMatch) return null;

  const sessionRedirectPath = `/${nextMatch.route.path}`;

  const workspace = await resolveWorkspaceBinding({
    workspaceSlug: SAEC_SLUG,
    fallbackInternal: false,
  });

  const session: PlatformSession = withSessionWorkspace(
    {
      sub: "00000000-0000-4000-8000-00000000ae01",
      username,
      displayName: "OmniTransit Portal Demo",
      userType: "external",
      redirectPath: sessionRedirectPath,
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const portalUrl = omnitransitPortalAbsoluteUrl(nextMatch.route as OmnitransitPortalRoute);
  if (!portalUrl) return null;

  const response = NextResponse.json({
    redirectPath: portalUrl,
    userType: session.userType,
    displayName: session.displayName,
    workspace: workspace
      ? { id: workspace.id, slug: workspace.slug, name: workspace.name }
      : null,
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);
  return response;
}

async function createSaecDiscoveryLoginResponse(
  request: NextRequest,
  usernameRaw: string,
  password: string,
  returnToRaw: string | null,
  nextRaw: string | null,
) {
  const username = normalizePlatformUsername(usernameRaw);
  const normalizedPassword = String(password ?? "").trim();
  if (!isSaecDiscoveryUsername(username) || !verifySaecDiscoveryPassword(normalizedPassword)) {
    return null;
  }

  const workspace = await resolveWorkspaceBinding({
    workspaceSlug: SAEC_SLUG,
    fallbackInternal: false,
  });
  if (!workspace) return null;

  const platformUserId = await resolveSaecDiscoveryPlatformUserId();
  void provisionSaecDiscoveryAccount(normalizedPassword).catch(() => {
    // Keep login fast — post-deploy provision remains the primary sync path.
  });

  const session: PlatformSession = withSessionWorkspace(
    {
      sub: platformUserId,
      username: normalizePlatformUsername(SAEC_DISCOVERY_USERNAME),
      displayName: SAEC_DISCOVERY_DISPLAY_NAME,
      userType: "internal",
      redirectPath: "/saec-discovery",
      exp: Date.now() + PLATFORM_SESSION_MAX_AGE_SECONDS * 1000,
    },
    workspace,
  );

  const effectiveNext =
    wantsSaecDiscoveryPostLogin(nextRaw) || wantsSaecDiscoveryPostLogin(returnToRaw)
      ? "/saec-discovery"
      : nextRaw;

  const redirectPath = await resolvePostLoginRedirect({
    redirectPath: "/saec-discovery",
    requestHost: getRequestHost(request),
    returnToRaw,
    nextRaw: effectiveNext,
    userType: "internal",
    username: session.username,
  });

  const response = NextResponse.json({
    redirectPath,
    userType: session.userType,
    displayName: session.displayName,
    workspace: {
      id: workspace.id,
      slug: workspace.slug,
      name: workspace.name,
    },
  });

  applyPlatformSessionCookie(response, await createPlatformSessionToken(session), request);
  return response;
}

export async function OPTIONS(request: NextRequest) {
  const response = new NextResponse(null, { status: 204 });
  applyCrossHostLoginCors(request, response);
  response.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type");
  return response;
}

export async function POST(request: NextRequest) {
  const response = await handlePlatformLoginPost(request);
  applyCrossHostLoginCors(request, response);
  return response;
}

async function handlePlatformLoginPost(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
      returnTo?: string;
      next?: string;
    };

    if (!body.username?.trim() || !body.password) {
      return NextResponse.json({ error: "Username and password are required." }, { status: 400 });
    }

    const requestHost = getRequestHost(request);
    const hostWorkspaceSlug =
      canonicalizeSaecWorkspaceSlug(parseClientPlatformSubdomainSafe(requestHost)) ??
      parseClientPlatformSubdomainSafe(requestHost);
    const hostWorkspaceOrigin = hostWorkspaceSlug
      ? canonicalizeWolfCentralSlug(hostWorkspaceSlug)
        ? WOLF_CENTRAL_ORIGIN
        : customerWorkspaceOrigin(hostWorkspaceSlug)
      : isDemoDomainHost(requestHost)
        ? DEMO_SITE_URL
        : isInternalDomainHost(requestHost)
          ? INTERNAL_SITE_URL
          : null;

    const returnToRaw =
      body.returnTo?.trim() ||
      returnToFromReferer(request) ||
      hostWorkspaceOrigin;
    const nextRaw = body.next?.trim() || nextFromReferer(request) || null;

    if (isSaecDiscoveryUsername(body.username)) {
      const discoveryLogin = await createSaecDiscoveryLoginResponse(
        request,
        body.username,
        body.password,
        returnToRaw,
        nextRaw,
      );
      if (discoveryLogin) return discoveryLogin;
      return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
    }

    const loginReturn = parseLoginReturnTo(returnToRaw);
    const resolvedWorkspaceSlug =
      loginReturn?.kind === "demo"
        ? DEMO_WORKSPACE_SLUG
        : loginReturn?.kind === "internal"
          ? INTERNAL_WORKSPACE_SLUG
          : loginReturn?.kind === "workspace"
            ? parseClientPlatformSubdomainSafe(new URL(loginReturn.origin).host)
            : isDemoDomainHost(requestHost)
              ? DEMO_WORKSPACE_SLUG
              : isInternalDomainHost(requestHost)
                ? INTERNAL_WORKSPACE_SLUG
                : hostWorkspaceSlug ??
                  parseClientPlatformSubdomainSafe(
                    parseValidWorkspaceReturnTo(returnToRaw)
                      ? new URL(parseValidWorkspaceReturnTo(returnToRaw)!).host
                      : null,
                  );
    // Alias hosts: talanton.* → talantonimpact; omnitransit.* → saec workspace slug.
    const workspaceSlug =
      canonicalizeTalantonImpactSlug(resolvedWorkspaceSlug) ??
      canonicalizeWolfCentralSlug(resolvedWorkspaceSlug) ??
      canonicalizePailexSlug(resolvedWorkspaceSlug) ??
      canonicalizeSaecWorkspaceSlug(resolvedWorkspaceSlug) ??
      resolvedWorkspaceSlug;

    if (
      isDemoLoginEnabled() &&
      normalizePlatformUsername(body.username) === DEMO_LOGIN.username &&
      body.password === DEMO_LOGIN.password
    ) {
      return createDemoLoginResponse(request, returnToRaw, nextRaw);
    }

    // Green Desert external portals — credential fallback before DB (works without migration).
    if (isGreenDesertSlug(workspaceSlug) || isGreenDesertHost(requestHost)) {
      const greendesertClientLogin = await createGreenDesertClientPortalLoginResponse(
        request,
        body.username,
        body.password,
        returnToRaw,
        nextRaw,
        workspaceSlug,
      );
      if (greendesertClientLogin) return greendesertClientLogin;

      const greendesertBoardLogin = await createGreenDesertBoardPortalLoginResponse(
        request,
        body.username,
        body.password,
        returnToRaw,
        nextRaw,
        workspaceSlug,
      );
      if (greendesertBoardLogin) return greendesertBoardLogin;
    }

    // Prefer real workspace membership first so /login lands on the main platform.
    // Fall back to the shared demo password login only when DB auth fails.
    if (isSupabaseConfigured()) {
      let result: Awaited<ReturnType<typeof loginPlatformUser>> = null;
      try {
        result = await loginPlatformUser(body.username, body.password, {
          workspaceSlug,
        });
      } catch (dbError) {
        console.error("[auth/login] Supabase platform login failed", dbError);
        // Fall through to shared-password / portal login paths below.
      }
      if (result && !("forbidden" in result)) {
        if (
          isAbhiSlug(workspaceSlug) &&
          result.session.userType !== "external" &&
          !isAbhiPortalsAllowedUsername(result.session.username)
        ) {
          return NextResponse.json(
            {
              error: `ABHI platform login is limited to ${ABHI_DEMO_PLATFORM_USERNAME} and ${ABHI_PORTALS_ADMIN_USERNAME} for this demonstration.`,
            },
            { status: 403 },
          );
        }

        if (
          isTalantonImpactSlug(workspaceSlug) &&
          result.session.userType !== "external" &&
          wantsAbhiPortalsNext(nextRaw) &&
          !isTalantonPortalsAllowedUsername(result.session.username)
        ) {
          return NextResponse.json(
            {
              error: `Talanton portals login is limited to ${TALANTON_DEMO_PLATFORM_USERNAME} and ${TALANTON_PORTALS_ADMIN_USERNAME}.`,
            },
            { status: 403 },
          );
        }

        if (
          isOnwardAirSlug(workspaceSlug) &&
          result.session.userType !== "external" &&
          wantsAbhiPortalsNext(nextRaw) &&
          !isOnwardAirPortalsAllowedUsername(result.session.username)
        ) {
          return NextResponse.json(
            {
              error: `OnwardAir portals login is limited to ${ONWARDAIR_DEMO_PLATFORM_USERNAME} and ${ONWARDAIR_PORTALS_ADMIN_USERNAME}.`,
            },
            { status: 403 },
          );
        }

        try {
          await recordPlatformUserLogin(result.session.sub);
        } catch {
          // Non-blocking if last_login_at column is not yet migrated.
        }

        // Member-portal logins must carry the portal path in the session JWT —
        // middleware rejects /dashboard (and other non-portal) redirectPaths.
        let session = result.session;
        let token = result.token;
        let storedRedirect = result.redirectPath;
        if (session.userType === "external") {
          const portalRedirect = resolveAnyPortalSessionRedirect({
            redirectPath: session.redirectPath || result.redirectPath,
            nextRaw,
            username: session.username,
          });
          if (portalRedirect && portalRedirect !== session.redirectPath) {
            session = { ...session, redirectPath: portalRedirect };
            token = await createPlatformSessionToken(session);
            storedRedirect = portalRedirect;
          }
        }

        const redirectPath = await resolvePostLoginRedirect({
          redirectPath: storedRedirect,
          requestHost: getRequestHost(request),
          returnToRaw,
          nextRaw,
          userType: session.userType,
          username: session.username,
        });

        const response = NextResponse.json({
          redirectPath,
          appliedReturnTo: loginReturn?.origin ?? parseValidWorkspaceReturnTo(returnToRaw),
          userType: session.userType,
          displayName: session.displayName,
          workspace: session.workspaceId
            ? {
                id: session.workspaceId,
                slug: session.workspaceSlug,
                name: session.workspaceName,
              }
            : null,
        });

        applyPlatformSessionCookie(response, token, request);
        applyPortalsGateIfNeeded(response, request, {
          nextRaw,
          username: result.session.username,
          userType: result.session.userType,
          workspaceSlug,
        });
        applyOverviewEntryGateIfNeeded(response, request, {
          nextRaw,
          redirectPath: session.redirectPath,
          username: session.username,
          userType: session.userType,
        });
        return response;
      }

      if (result && "forbidden" in result) {
        return NextResponse.json(
          { error: "You do not have access to this workspace." },
          { status: 403 },
        );
      }
    }

    if (body.password === ABHI_PORTALS_SHARED_PASSWORD) {
      const portalsLogin = await createAbhiPortalsCredentialLoginResponse(
        request,
        body.username,
        returnToRaw,
        nextRaw,
        workspaceSlug,
      );
      if (portalsLogin) return portalsLogin;
    }

    if (body.password === TALANTON_PORTALS_SHARED_PASSWORD) {
      const portalsLogin = await createTalantonPortalsCredentialLoginResponse(
        request,
        body.username,
        returnToRaw,
        nextRaw,
        workspaceSlug,
      );
      if (portalsLogin) return portalsLogin;
    }

    if (body.password === ONWARDAIR_PORTALS_SHARED_PASSWORD) {
      const portalsLogin = await createOnwardAirPortalsCredentialLoginResponse(
        request,
        body.username,
        returnToRaw,
        nextRaw,
        workspaceSlug,
      );
      if (portalsLogin) return portalsLogin;
    }

    if (body.password === DEMO_PORTALS_PLATFORM_PASSWORD) {
      const portalsLogin = await createDemoPortalsCredentialLoginResponse(
        request,
        body.username,
        returnToRaw,
        nextRaw,
        workspaceSlug,
      );
      if (portalsLogin) return portalsLogin;
    }

    const greendesertBoardLogin = await createGreenDesertBoardPortalLoginResponse(
      request,
      body.username,
      body.password,
      returnToRaw,
      nextRaw,
      workspaceSlug,
    );
    if (greendesertBoardLogin) return greendesertBoardLogin;

    const omnitransitPortalLogin = await createOmnitransitPortalsExternalLoginResponse(
      request,
      body.username,
      body.password,
      returnToRaw,
      nextRaw,
      workspaceSlug,
    );
    if (omnitransitPortalLogin) return omnitransitPortalLogin;

    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed";
    const cause =
      error instanceof Error && error.cause instanceof Error ? error.cause.message : "";
    if (message.includes("fetch failed") || cause.includes("fetch failed")) {
      return NextResponse.json(
        {
          error:
            "Sign-in is temporarily unavailable while the platform database reconnects. Please try again in a minute.",
        },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
