import { UNIT311_SITE_HOST } from "@/lib/app-domains";
import { parseWolfRealtimeCustomerSlug } from "@/lib/wolf/wolf-realtime-surface";

/** Served under the page path so wolfrealtime.com shells that miss `/api/*` still load data. */
export const WOLF_PHONE_ASSET_REGISTRY_DATA_PATH =
  "/guard-smartphones/phone-asset-registry/data";

export const WOLF_PHONE_ASSET_REGISTRY_API_PATHS = [
  WOLF_PHONE_ASSET_REGISTRY_DATA_PATH,
  "/api/guard-smartphones/phone-asset-registry",
  "/api/wolf/guard-smartphones/phone-asset-registry",
] as const;

export function wolfCustomerUnit311ApiOrigin(hostname: string | null | undefined): string | null {
  const slug = parseWolfRealtimeCustomerSlug(hostname);
  if (!slug) return null;
  return `https://${slug}.${UNIT311_SITE_HOST}`;
}

export function isAbsoluteApiUrl(path: string): boolean {
  return path.startsWith("https://") || path.startsWith("http://");
}

/**
 * Relative paths first (same origin), then mirrored paths on the Unit311 customer host
 * when the browser is on `{slug}.wolfrealtime.com`.
 */
export function wolfPhoneAssetRegistryFetchUrls(hostname?: string | null): string[] {
  const resolvedHost =
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : null);

  const urls: string[] = [...WOLF_PHONE_ASSET_REGISTRY_API_PATHS];
  const unit311Origin = wolfCustomerUnit311ApiOrigin(resolvedHost);
  if (unit311Origin) {
    for (const path of WOLF_PHONE_ASSET_REGISTRY_API_PATHS) {
      urls.push(`${unit311Origin}${path}`);
    }
  }
  return urls;
}