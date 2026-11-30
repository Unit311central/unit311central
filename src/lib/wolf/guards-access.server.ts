import "server-only";

import { getWorkspaceAdminRecord } from "@/lib/platform-workspaces/workspace-admin-service";
import { viewsForWorkspaceEnablement } from "@/lib/workspace-enabled-views";

export class WolfGuardDirectoryDisabledError extends Error {
  constructor() {
    super("Guard Directory is not enabled for this workspace.");
    this.name = "WolfGuardDirectoryDisabledError";
  }
}

export async function assertWolfGuardDirectoryEnabled(workspaceId: string): Promise<void> {
  const record = await getWorkspaceAdminRecord(workspaceId);
  if (!record) {
    throw new WolfGuardDirectoryDisabledError();
  }
  const views = viewsForWorkspaceEnablement(record.enabledModules, record.enabledSubModules);
  if (!views.includes("wolf-guard-directory")) {
    throw new WolfGuardDirectoryDisabledError();
  }
}