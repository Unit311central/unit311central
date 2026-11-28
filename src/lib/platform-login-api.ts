import { CENTRAL_SITE_URL, normalizeHost } from "@/lib/app-domains";
import { isWolfSentinelHost } from "@/lib/wolf/wolf-sentinel";

/**
 * Some workspace hosts (e.g. wolfsentinel) are not wired to the full Next.js route
 * table on Vercel yet. Login must POST to apex so the session cookie is issued once.
 */
export function resolvePlatformLoginApiUrl(hostname?: string | null): string {
  const host = normalizeHost(
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : null),
  );
  if (isWolfSentinelHost(host)) {
    return `${CENTRAL_SITE_URL}/api/auth/login`;
  }
  return "/api/auth/login";
}

export function platformLoginRequestCredentials(hostname?: string | null): RequestCredentials {
  const host = normalizeHost(
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : null),
  );
  return isWolfSentinelHost(host) ? "include" : "same-origin";
}