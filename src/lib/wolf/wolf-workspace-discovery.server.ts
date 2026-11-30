import "server-only";

import { parseClientPlatformSubdomainSafe } from "@/lib/app-domains";
import { parseWolfRealtimeCustomerSlug } from "@/lib/wolf/wolf-realtime-surface";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { WOLF_CENTRAL_SLUG } from "@/lib/wolf/wolf-surface";
import {
  workspaceSlugHintsFromCompanyName,
  type WolfWorkspaceDiscoverySignals,
} from "@/lib/wolf/wolf-workspace-discovery";

const CENTRAL_OPERATOR_WORKSPACE_SLUGS = new Set(["unit311", WOLF_CENTRAL_SLUG]);

function hostFromAbsoluteUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

function slugFromPlatformUrl(value: string | null | undefined): string | null {
  const host = hostFromAbsoluteUrl(value);
  if (!host) return null;
  return (
    parseClientPlatformSubdomainSafe(host) ??
    parseWolfRealtimeCustomerSlug(host)
  );
}

export async function loadWolfWorkspaceDiscoverySignals(): Promise<WolfWorkspaceDiscoverySignals> {
  const slugHints = new Set<string>();
  const companyNameHints = new Set<string>();

  if (!isSupabaseConfigured()) {
    return { slugHints, companyNameHints };
  }

  const supabase = createSupabaseServiceRoleClient();

  const { data: clients, error: clientsError } = await supabase
    .from("internal_clients")
    .select("company_name, platform_url, platform_subdomain, workspace_id")
    .eq("client_type", "wolf");

  if (clientsError) {
    throw new Error(clientsError.message || "Failed to load WOLF clients.");
  }

  const provisionedWorkspaceIds = new Set<string>();

  for (const row of clients ?? []) {
    const companyName = String(row.company_name ?? "").trim();
    if (companyName) {
      companyNameHints.add(companyName.toLowerCase());
    }
    for (const hint of workspaceSlugHintsFromCompanyName(companyName)) {
      slugHints.add(hint);
    }

    const subdomain = String(row.platform_subdomain ?? "").trim().toLowerCase();
    if (subdomain) {
      slugHints.add(subdomain);
    }

    const slugFromUrl = slugFromPlatformUrl(String(row.platform_url ?? ""));
    if (slugFromUrl) {
      slugHints.add(slugFromUrl.toLowerCase());
    }

    const hasProvisionedHost = Boolean(subdomain || slugFromUrl);
    if (hasProvisionedHost && row.workspace_id) {
      provisionedWorkspaceIds.add(String(row.workspace_id));
    }
  }

  const { data: hostAliases, error: aliasError } = await supabase
    .from("workspace_host_aliases")
    .select("alias_subdomain, workspace_slug");

  if (!aliasError) {
    for (const row of hostAliases ?? []) {
      const alias = String(row.alias_subdomain ?? "").trim().toLowerCase();
      const slug = String(row.workspace_slug ?? "").trim().toLowerCase();
      if (alias) slugHints.add(alias);
      if (slug) slugHints.add(slug);
    }
  }

  if (provisionedWorkspaceIds.size > 0) {
    const { data: workspaces, error: workspaceError } = await supabase
      .from("workspaces")
      .select("id, slug")
      .in("id", [...provisionedWorkspaceIds]);

    if (workspaceError) {
      throw new Error(workspaceError.message || "Failed to resolve WOLF client workspaces.");
    }

    for (const workspace of workspaces ?? []) {
      const slug = String(workspace.slug ?? "").trim().toLowerCase();
      if (!slug || CENTRAL_OPERATOR_WORKSPACE_SLUGS.has(slug)) continue;
      slugHints.add(slug);
    }
  }

  const { data: reserves, error: reservesError } = await supabase
    .from("wolf_reserves")
    .select("name, future_workspace_slug, has_customer_workspace");

  if (reservesError) {
    throw new Error(reservesError.message || "Failed to load WOLF reserves.");
  }

  for (const row of reserves ?? []) {
    const reserveName = String(row.name ?? "").trim();
    if (reserveName) {
      companyNameHints.add(reserveName.toLowerCase());
      for (const hint of workspaceSlugHintsFromCompanyName(reserveName)) {
        slugHints.add(hint);
      }
    }
    const futureSlug = String(row.future_workspace_slug ?? "").trim().toLowerCase();
    if (futureSlug) {
      slugHints.add(futureSlug);
    }
  }

  return { slugHints, companyNameHints };
}