/**
 * Edge-safe WOLF Sentinel operator allowlist (Internal workspace users).
 *
 * Sentinel host authorizes Unit311 Internal membership; this list documents
 * operators provisioned for the Sentinel surface when membership alone is not enough.
 */

export const WOLF_SENTINEL_OPERATOR_ALLOWLIST = ["admin@wolfsentinel.com"] as const;

const WOLF_SENTINEL_OPERATOR_ALLOWLIST_SET = new Set<string>(
  WOLF_SENTINEL_OPERATOR_ALLOWLIST.map((email) => email.toLowerCase()),
);

export function isWolfSentinelOperatorUsername(username: string | null | undefined): boolean {
  const normalized = String(username ?? "")
    .trim()
    .toLowerCase();
  return Boolean(normalized && WOLF_SENTINEL_OPERATOR_ALLOWLIST_SET.has(normalized));
}

/** The Sentinel operator exception applies only to the canonical Internal workspace. */
export function isWolfSentinelOperatorForInternalWorkspace(
  username: string | null | undefined,
  workspaceSlug: string | null | undefined,
): boolean {
  return (
    String(workspaceSlug ?? "").trim().toLowerCase() === "unit311" &&
    isWolfSentinelOperatorUsername(username)
  );
}
