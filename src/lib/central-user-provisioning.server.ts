import "server-only";

import { listWorkspaceAdminRecords } from "@/lib/platform-workspaces/workspace-admin-service";
import type { WorkspaceAdminRecord } from "@/lib/platform-workspaces/types";
import type { WolfProvisioningWorkspaceOption } from "@/lib/central-user-provisioning";
import { isWolfEcosystemWorkspaceRecord } from "@/lib/wolf/wolf-workspace-discovery";
import { loadWolfWorkspaceDiscoverySignals } from "@/lib/wolf/wolf-workspace-discovery.server";

export type { WolfProvisioningWorkspaceOption };

export async function listWolfEcosystemProvisioningWorkspaces(): Promise<
  WolfProvisioningWorkspaceOption[]
> {
  const [records, signals] = await Promise.all([
    listWorkspaceAdminRecords({ status: "Active", type: "all" }),
    loadWolfWorkspaceDiscoverySignals(),
  ]);

  return records
    .filter((record) => isWolfEcosystemWorkspaceRecord(record, signals))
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

export async function isWolfEcosystemWorkspaceForProvisioning(
  record: Pick<
    WorkspaceAdminRecord,
    "slug" | "name" | "companyName" | "enabledModules" | "enabledSubModules"
  >,
): Promise<boolean> {
  const signals = await loadWolfWorkspaceDiscoverySignals();
  return isWolfEcosystemWorkspaceRecord(record, signals);
}