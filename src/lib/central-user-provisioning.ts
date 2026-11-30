import { usesWorkspaceTenantUserManagement } from "@/lib/customer-workspace-surface";
import { isPailexSlug } from "@/lib/pailex/pailex-surface";
import { listWorkspaceAdminRecords } from "@/lib/platform-workspaces/workspace-admin-service";
import type { WorkspaceAdminRecord } from "@/lib/platform-workspaces/types";
import type { InternalOperationsView } from "@/lib/internal-operations-data";
import { viewsForWorkspaceEnablement } from "@/lib/workspace-enabled-views";
import { isWolfCentralSlug } from "@/lib/wolf/wolf-surface";

export type UserProvisioningContext = "unit311central" | "wolf";

export type WolfProvisioningWorkspaceOption = {
  workspaceId: string;
  slug: string;
  name: string;
  companyName: string;
  enabledModules: string[];
  enabledSubModules: string[];
};

export function supportsCentralUserProvisioningContext(
  workspaceSlug: string | null | undefined,
  username?: string | null,
): boolean {
  return !usesWorkspaceTenantUserManagement(workspaceSlug, username);
}

export function isWolfEcosystemWorkspaceRecord(record: Pick<
  WorkspaceAdminRecord,
  "slug" | "enabledModules" | "enabledSubModules"
>): boolean {
  if (isWolfCentralSlug(record.slug)) return true;
  if (isPailexSlug(record.slug)) return true;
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

export async function listWolfEcosystemProvisioningWorkspaces(): Promise<
  WolfProvisioningWorkspaceOption[]
> {
  const records = await listWorkspaceAdminRecords({ status: "Active", type: "all" });
  return records
    .filter(isWolfEcosystemWorkspaceRecord)
    .map((record) => ({
      workspaceId: record.workspaceId,
      slug: record.slug,
      name: record.name,
      companyName: record.companyName || record.name,
      enabledModules: record.enabledModules,
      enabledSubModules: record.enabledSubModules,
    }))
    .sort((a, b) => a.companyName.localeCompare(b.companyName));
}

export function workspaceContextAllowedViews(
  enabledModules: readonly string[],
  enabledSubModules: readonly string[],
): InternalOperationsView[] {
  return viewsForWorkspaceEnablement(enabledModules, enabledSubModules);
}

export function intersectAllowedViewsWithWorkspace(
  selected: readonly InternalOperationsView[],
  workspaceViews: readonly InternalOperationsView[],
): InternalOperationsView[] {
  if (!workspaceViews.length) return [...selected];
  const allowed = new Set(workspaceViews);
  const intersected = selected.filter((view) => allowed.has(view));
  return intersected.length > 0 ? intersected : [...workspaceViews];
}