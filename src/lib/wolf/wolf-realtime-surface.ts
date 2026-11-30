import { normalizeHost } from "@/lib/app-domains";

export const WOLF_REALTIME_SITE_HOST = "wolfrealtime.com";

/** Customer WOLF hosts: `{workspace-slug}.wolfrealtime.com` */
export function parseWolfRealtimeCustomerSlug(host: string | null | undefined): string | null {
  const normalized = normalizeHost(host);
  if (!normalized.endsWith(`.${WOLF_REALTIME_SITE_HOST}`)) return null;

  const slug = normalized.slice(0, -(WOLF_REALTIME_SITE_HOST.length + 1));
  if (!slug || slug.includes(".") || slug === "www" || slug === "api") return null;
  return slug;
}

export function isWolfRealtimeCustomerHost(host: string | null | undefined): boolean {
  return Boolean(parseWolfRealtimeCustomerSlug(host));
}