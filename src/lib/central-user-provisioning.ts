import { usesWorkspaceTenantUserManagement } from "@/lib/customer-workspace-surface";
import type { WorkspaceAdminRecord } from "@/lib/platform-workspaces/types";
import type { InternalOperationsView } from "@/lib/internal-operations-data";
import { viewsForWorkspaceEnablement } from "@/lib/workspace-enabled-views";
import { isWolfEcosystemWorkspaceRecord } from "@/lib/wolf/wolf-workspace-discovery";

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

/** @deprecated Prefer isWolfEcosystemWorkspaceRecord from wolf-workspace-discovery */
export function isWolfEcosystemWorkspaceRecordLegacy(
  record: Pick<WorkspaceAdminRecord, "slug" | "enabledModules" | "enabledSubModules">,
): boolean {
  return isWolfEcosystemWorkspaceRecord(
    {
      ...record,
      name: "",
      companyName: "",
    },
    null,
  );
}

export { isWolfEcosystemWorkspaceRecord } from "@/lib/wolf/wolf-workspace-discovery";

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