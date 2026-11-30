import {
  canonicalizeWorkspaceHostSubdomain,
  findWorkspaceSlugByHostAlias,
} from "@/lib/platform-workspaces/workspace-host-alias-service";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createTenancyServerClient } from "@/lib/supabase/tenancy-server";
import type { WorkspaceHostRecord } from "@/lib/workspace-host";

function mapWorkspaceRow(data: {
  id: unknown;
  name: unknown;
  slug: unknown;
  workspace_type: unknown;
  status: unknown;
}): WorkspaceHostRecord {
  return {
    id: String(data.id),
    name: String(data.name ?? ""),
    slug: String(data.slug ?? ""),
    workspaceType: String(data.workspace_type ?? ""),
    status: String(data.status ?? ""),
  };
}

/** Edge middleware: resolve customer host slug without React cache or platform-auth imports. */
export async function resolveWorkspaceForCustomerHostGate(
  hostSlug: string,
): Promise<WorkspaceHostRecord | null> {
  const raw = hostSlug.trim().toLowerCase();
  if (!raw || !isSupabaseConfigured()) return null;

  const dbAlias = await findWorkspaceSlugByHostAlias(raw);
  const canonical = canonicalizeWorkspaceHostSubdomain(raw, dbAlias);
  const slugCandidates = [...new Set([canonical, dbAlias, raw].filter(Boolean) as string[])];

  const supabase = createTenancyServerClient();
  for (const candidate of slugCandidates) {
    const { data, error } = await supabase
      .from("workspaces")
      .select("id, name, slug, workspace_type, status")
      .eq("slug", candidate)
      .maybeSingle();
    if (!error && data) return mapWorkspaceRow(data);
  }

  return null;
}