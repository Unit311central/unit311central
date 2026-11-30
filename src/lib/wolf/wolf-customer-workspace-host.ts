import "server-only";

import { listWorkspaceAdminRecords } from "@/lib/platform-workspaces/workspace-admin-service";
import {
  workspaceMatchesWolfDiscoverySignals,
  workspaceSlugHintsFromCompanyName,
} from "@/lib/wolf/wolf-workspace-discovery";
import { loadWolfWorkspaceDiscoverySignals } from "@/lib/wolf/wolf-workspace-discovery.server";
import { findWorkspaceBySlug, type WorkspaceHostRecord } from "@/lib/workspace-host";

/** Resolve a customer host label (e.g. ivanhoe) to the canonical workspace row. */
export async function findWorkspaceByCustomerHostSlug(
  hostSlug: string,
): Promise<WorkspaceHostRecord | null> {
  const normalized = hostSlug.trim().toLowerCase();
  if (!normalized) return null;

  const direct = await findWorkspaceBySlug(normalized);
  if (direct) return direct;

  const signals = await loadWolfWorkspaceDiscoverySignals();
  const augmented = {
    slugHints: new Set(signals.slugHints),
    companyNameHints: new Set(signals.companyNameHints),
  };
  augmented.slugHints.add(normalized);

  const records = await listWorkspaceAdminRecords({ status: "Active", type: "all" });
  for (const record of records) {
    if (workspaceMatchesWolfDiscoverySignals(record, augmented)) {
      const resolved = await findWorkspaceBySlug(record.slug);
      if (resolved) return resolved;
    }
    const hints = workspaceSlugHintsFromCompanyName(record.companyName || record.name);
    if (record.slug === normalized || hints.includes(normalized)) {
      const resolved = await findWorkspaceBySlug(record.slug);
      if (resolved) return resolved;
    }
  }

  return null;
}