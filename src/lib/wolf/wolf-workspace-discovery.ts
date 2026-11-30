import { normalizeSlug } from "@/lib/platform-workspaces/workspace-admin-mappers";
import type { WorkspaceAdminRecord } from "@/lib/platform-workspaces/types";
import { isPailexSlug } from "@/lib/pailex/pailex-surface";
import { isIvanhoeSlug } from "@/lib/wolf/ivanhoe-surface";
import { isWolfCentralSlug } from "@/lib/wolf/wolf-surface";

export type WolfWorkspaceDiscoverySignals = {
  slugHints: ReadonlySet<string>;
  companyNameHints: ReadonlySet<string>;
};

/** Derive likely workspace slug variants from a WOLF client company label. */
export function workspaceSlugHintsFromCompanyName(companyName: string): string[] {
  const trimmed = companyName.trim();
  if (!trimmed) return [];
  const dashed = normalizeSlug(trimmed);
  const compact = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const tokens = trimmed
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const firstToken = tokens[0] ? normalizeSlug(tokens[0]) : "";
  return [...new Set([dashed, compact, firstToken].filter(Boolean))];
}

export function isWolfEcosystemWorkspaceByMetadata(
  record: Pick<WorkspaceAdminRecord, "slug" | "enabledModules" | "enabledSubModules">,
): boolean {
  if (isWolfCentralSlug(record.slug)) return true;
  if (isPailexSlug(record.slug)) return true;
  if (isIvanhoeSlug(record.slug)) return true;
  if (record.enabledModules.some((entry) => entry.toLowerCase().startsWith("wolf"))) {
    return true;
  }
  if (
    record.enabledSubModules.some(
      (entry) =>
        entry.toLowerCase().includes("wolf") || entry.toLowerCase().startsWith("pailex"),
    )
  ) {
    return true;
  }
  return false;
}

export function workspaceMatchesWolfDiscoverySignals(
  record: Pick<WorkspaceAdminRecord, "slug" | "name" | "companyName">,
  signals: WolfWorkspaceDiscoverySignals,
): boolean {
  const slug = record.slug.trim().toLowerCase();
  if (signals.slugHints.has(slug)) return true;

  const metaSlug = normalizeSlug(record.companyName || record.name);
  if (metaSlug && signals.slugHints.has(metaSlug)) return true;

  const compactSlug = slug.replace(/-/g, "");
  for (const hint of signals.slugHints) {
    const hintCompact = hint.replace(/-/g, "");
    if (hintCompact && compactSlug === hintCompact) return true;
  }

  const displayName = (record.companyName || record.name).trim().toLowerCase();
  if (displayName && signals.companyNameHints.has(displayName)) return true;

  for (const companyHint of signals.companyNameHints) {
    const companySlug = normalizeSlug(companyHint);
    if (companySlug && (companySlug === slug || companySlug === metaSlug)) return true;
    const companyCompact = companySlug.replace(/-/g, "");
    if (companyCompact && companyCompact === compactSlug) return true;
  }

  return false;
}

export function isWolfEcosystemWorkspaceRecord(
  record: Pick<
    WorkspaceAdminRecord,
    "slug" | "name" | "companyName" | "enabledModules" | "enabledSubModules"
  >,
  signals?: WolfWorkspaceDiscoverySignals | null,
): boolean {
  if (isWolfEcosystemWorkspaceByMetadata(record)) return true;
  if (signals) return workspaceMatchesWolfDiscoverySignals(record, signals);
  return false;
}