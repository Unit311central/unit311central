import "server-only";

import { isSmartphoneAsset, type ManagedAsset } from "@/lib/asset-management-data";

function isGuardPhoneAsset(asset: Pick<ManagedAsset, "category">) {
  const category = asset.category.trim().toLowerCase();
  return isSmartphoneAsset(asset) || category === "mobile phone";
}
import { listOperationsManagedAssetsForWorkspaceId } from "@/lib/operations-managed-assets-service";
import { getWorkspaceAdminRecord } from "@/lib/platform-workspaces/workspace-admin-service";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { INTERNAL_WORKSPACE_SLUG } from "@/lib/workspace-host";
import { findWorkspaceBySlug } from "@/lib/workspace-host";
import { IVANHOE_CLIENT_ID, IVANHOE_SLUG, isIvanhoeSlug } from "@/lib/wolf/ivanhoe-surface";
import { workspaceSlugHintsFromCompanyName } from "@/lib/wolf/wolf-workspace-discovery";

function hostFromAbsoluteUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const host = new URL(value).host;
    return host.split(":")[0]?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

function compactTagValue(value: string | null | undefined): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/**
 * Accept human-entered tags such as `wolf-client-ivanhoe mine-smartphone` as
 * well as the generated `WOLF-CLIENT-SMP-IvanhoeMine-ZIM-001` format. The tag
 * must identify a WOLF client phone and a workspace/company hint.
 */
function tagMatchesWolfClientPhone(input: {
  assetTag: string;
  hints: Set<string>;
  companyCompact: string;
}): boolean {
  const tag = compactTagValue(input.assetTag);
  if (!tag) return false;
  if (!tag.includes("wolf") || !tag.includes("client")) return false;
  if (!tag.includes("smartphone") && !tag.includes("smp")) return false;

  if (input.companyCompact && tag.includes(input.companyCompact)) return true;
  for (const hint of input.hints) {
    const compactHint = compactTagValue(hint);
    if (compactHint && tag.includes(compactHint)) return true;
  }
  return false;
}

function slugHintsForWorkspace(input: {
  slug: string;
  name: string;
  companyName: string;
}): Set<string> {
  const hints = new Set<string>();
  const slug = input.slug.trim().toLowerCase();
  if (slug) hints.add(slug);
  for (const hint of workspaceSlugHintsFromCompanyName(input.companyName || input.name)) {
    hints.add(hint);
  }
  for (const hint of workspaceSlugHintsFromCompanyName(input.name)) {
    hints.add(hint);
  }
  return hints;
}

async function resolveWolfClientIdsForCustomerWorkspace(input: {
  slug: string;
  name: string;
  companyName: string;
}): Promise<Set<string>> {
  const ids = new Set<string>();
  if (!isSupabaseConfigured()) return ids;

  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from("internal_clients")
    .select("id, company_name, platform_subdomain, platform_url")
    .eq("client_type", "wolf");

  if (error) {
    throw new Error(error.message || "Failed to load WOLF clients.");
  }

  const workspaceHints = slugHintsForWorkspace(input);
  const workspaceCompany = (input.companyName || input.name).trim().toLowerCase();

  if (isIvanhoeSlug(input.slug)) {
    ids.add(IVANHOE_CLIENT_ID);
  }

  for (const row of data ?? []) {
    const clientId = String(row.id ?? "").trim();
    if (!clientId) continue;

    const companyName = String(row.company_name ?? "").trim().toLowerCase();
    if (workspaceCompany && companyName === workspaceCompany) {
      ids.add(clientId);
    }

    const subdomain = String(row.platform_subdomain ?? "").trim().toLowerCase();
    if (subdomain && workspaceHints.has(subdomain)) {
      ids.add(clientId);
    }

    const host = hostFromAbsoluteUrl(String(row.platform_url ?? ""));
    if (host) {
      const hostSlug = host.split(".")[0];
      if (hostSlug && workspaceHints.has(hostSlug)) {
        ids.add(clientId);
      }
    }

    for (const hint of workspaceSlugHintsFromCompanyName(String(row.company_name ?? ""))) {
      if (workspaceHints.has(hint)) {
        ids.add(clientId);
      }
    }
  }

  return ids;
}

export async function listGuardSmartphoneAssetsForCustomerWorkspace(workspaceId: string): Promise<{
  assets: ManagedAsset[];
  clientIds: string[];
}> {
  const customerRecord = await getWorkspaceAdminRecord(workspaceId);
  if (!customerRecord) {
    throw new Error("Workspace not found.");
  }

  const centralWorkspace = await findWorkspaceBySlug(INTERNAL_WORKSPACE_SLUG);
  if (!centralWorkspace) {
    throw new Error("Unit311 Central workspace is unavailable.");
  }

  const clientIds = await resolveWolfClientIdsForCustomerWorkspace({
    slug: customerRecord.slug,
    name: customerRecord.name,
    companyName: customerRecord.companyName || customerRecord.name,
  });

  const centralAssets = await listOperationsManagedAssetsForWorkspaceId(centralWorkspace.id);
  const workspaceHints = slugHintsForWorkspace({
    slug: customerRecord.slug,
    name: customerRecord.name,
    companyName: customerRecord.companyName || customerRecord.name,
  });
  const companyCompact = (customerRecord.companyName || customerRecord.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

  const assets = centralAssets.filter((asset) => {
    // An explicit WOLF-client phone tag is enough, even if the category was
    // left at a default value in Central Operations → Assets.
    if (
      tagMatchesWolfClientPhone({
        assetTag: asset.assetTag,
        hints: workspaceHints,
        companyCompact,
      })
    ) {
      return true;
    }

    if (!isGuardPhoneAsset(asset)) return false;

    if (asset.assignedClientId && clientIds.has(asset.assignedClientId)) return true;

    if (asset.business !== "wolf" || asset.wolfAssetType !== "client") return false;

    const tag = asset.assetTag.toLowerCase();
    const tagCompact = tag.replace(/[^a-z0-9]+/g, "");

    if (companyCompact && tagCompact.includes(companyCompact)) return true;

    for (const hint of workspaceHints) {
      const hintCompact = hint.replace(/-/g, "");
      if (hintCompact && tagCompact.includes(hintCompact)) return true;
    }

    return false;
  });

  return { assets, clientIds: [...clientIds] };
}

/** All Ivanhoe guard smartphones in Central Operations → Assets. */
export async function listIvanhoePhoneAssetsForWolfRealtime(): Promise<ManagedAsset[]> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }

  const ivanhoeWorkspace = await findWorkspaceBySlug(IVANHOE_SLUG);
  if (!ivanhoeWorkspace) {
    throw new Error("Ivanhoe workspace is unavailable.");
  }

  const { assets } = await listGuardSmartphoneAssetsForCustomerWorkspace(ivanhoeWorkspace.id);
  return assets;
}