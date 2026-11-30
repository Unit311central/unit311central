/**
 * Ivanhoe Mine customer workspace — WOLF mining / guard operations (Zimbabwe).
 * Hosts: ivanhoe.unit311central.com · ivanhoe.wolfrealtime.com
 */

import { normalizeHost } from "@/lib/app-domains";

export const IVANHOE_SLUG = "ivanhoe";

export const IVANHOE_HOST_ALIAS = "ivanhoe";

export const IVANHOE_DISPLAY_NAME = "Ivanhoe Mine";

export const IVANHOE_CLIENT_ID = "client-ivanhoe-mine";

export const IVANHOE_COUNTRY = "Zimbabwe";

export const IVANHOE_TIMEZONE = "Africa/Harare";

export const IVANHOE_ORIGIN = `https://${IVANHOE_HOST_ALIAS}.unit311central.com`;

export const IVANHOE_REALTIME_ORIGIN = `https://${IVANHOE_HOST_ALIAS}.wolfrealtime.com`;

export function canonicalizeIvanhoeSlug(
  slug: string | null | undefined,
): typeof IVANHOE_SLUG | null {
  const normalized = String(slug ?? "")
    .trim()
    .toLowerCase();
  if (
    normalized === IVANHOE_SLUG ||
    normalized === IVANHOE_HOST_ALIAS ||
    normalized === "ivanhoe-mine" ||
    normalized === "ivanhoemine"
  ) {
    return IVANHOE_SLUG;
  }
  return null;
}

export function isIvanhoeSlug(slug: string | null | undefined): boolean {
  return canonicalizeIvanhoeSlug(slug) !== null;
}

export function isIvanhoeHost(host: string | null | undefined): boolean {
  const normalized = normalizeHost(host);
  if (!normalized) return false;
  return (
    normalized === `${IVANHOE_HOST_ALIAS}.unit311central.com` ||
    normalized === `${IVANHOE_HOST_ALIAS}.wolfrealtime.com`
  );
}