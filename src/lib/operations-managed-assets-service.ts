import type { ManagedAsset } from "@/lib/asset-management-data";
import {
  applyDefaultAssetOwnership,
  stripWolfClassificationForUnit311,
} from "@/lib/asset-management-data";
import {
  ensureOperationsManagedAssetsTable,
  withOperationsManagedAssetsTable,
} from "@/lib/internal-db-migrations";
import { isSupabaseConfigured, isSupabaseServiceRoleConfigured } from "@/lib/supabase/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { createTenancyServerClient } from "@/lib/supabase/tenancy-server";
import { requireCurrentWorkspace } from "@/lib/workspace-context";

type WorkspaceScope = { workspaceId?: string | null };

function requireSupabase() {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }
  return createTenancyServerClient();
}

async function resolveWorkspaceId(scope?: WorkspaceScope) {
  const explicit = scope?.workspaceId?.trim();
  if (explicit) return explicit;
  const workspace = await requireCurrentWorkspace();
  return workspace.id;
}

function rowToAsset(row: Record<string, unknown>): ManagedAsset {
  const payload = (row.payload ?? {}) as Partial<ManagedAsset>;
  const merged = {
    ...payload,
    id: String(row.asset_id ?? payload.id ?? ""),
    assetTag: String(payload.assetTag ?? ""),
    category: String(payload.category ?? ""),
    location: String(payload.location ?? ""),
    model: String(payload.model ?? ""),
    serialNumber: String(payload.serialNumber ?? ""),
    operationalStatus: (payload.operationalStatus ?? "Standby") as ManagedAsset["operationalStatus"],
    purchaseDate: String(payload.purchaseDate ?? ""),
    firmwareVersion: String(payload.firmwareVersion ?? ""),
    drtk3BaseSerial: String(payload.drtk3BaseSerial ?? ""),
    rtkCalibrationMode: (payload.rtkCalibrationMode ?? "Uncalibrated") as ManagedAsset["rtkCalibrationMode"],
    insuranceExpiry: String(payload.insuranceExpiry ?? ""),
    lastMaintenanceDate: String(payload.lastMaintenanceDate ?? ""),
    nextMaintenanceDue: String(payload.nextMaintenanceDue ?? ""),
    totalFlightHours: Number(payload.totalFlightHours ?? 0),
    storageUsedGb: Number(payload.storageUsedGb ?? 0),
    assignedClientId: payload.assignedClientId ?? null,
    assignedToUserId: payload.assignedToUserId ?? null,
    controlSource: (payload.controlSource ?? "RC") as ManagedAsset["controlSource"],
    description: String(payload.description ?? ""),
    notes: String(payload.notes ?? ""),
    streamPath: typeof payload.streamPath === "string" ? payload.streamPath : "",
    telemetryDroneId: payload.telemetryDroneId,
    imei: typeof payload.imei === "string" ? payload.imei : "",
    purchaseCostUsd:
      payload.purchaseCostUsd === null || payload.purchaseCostUsd === undefined
        ? null
        : Number(payload.purchaseCostUsd),
    vendorPurchasedFrom:
      typeof payload.vendorPurchasedFrom === "string" ? payload.vendorPurchasedFrom : "",
    vendorInvoiceNumber:
      typeof payload.vendorInvoiceNumber === "string" ? payload.vendorInvoiceNumber : "",
    business: row.business === "wolf" ? "wolf" : "unit311",
    wolfAssetType:
      row.business === "wolf" && typeof row.wolf_asset_type === "string"
        ? (row.wolf_asset_type as "internal" | "client")
        : null,
  } as ManagedAsset;
  return applyDefaultAssetOwnership(merged);
}

function assetToRow(asset: ManagedAsset, workspaceId: string) {
  const normalized = stripWolfClassificationForUnit311(applyDefaultAssetOwnership(asset));
  const { business, wolfAssetType, id, ...rest } = normalized;
  return {
    workspace_id: workspaceId,
    asset_id: id,
    business,
    wolf_asset_type: business === "wolf" ? wolfAssetType : null,
    payload: rest,
    updated_at: new Date().toISOString(),
  };
}

type ManagedAssetsRow = Record<string, unknown>;
type ManagedAssetsClient = ReturnType<typeof createTenancyServerClient>;

function normalizeAssetTag(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

/** Repair legacy duplicate asset tags so every managed asset in a workspace has a unique tag. */
async function repairDuplicateAssetTags(
  supabase: ManagedAssetsClient,
  workspaceId: string,
  rows: ManagedAssetsRow[],
) {
  const seenTags = new Set<string>();

  for (const row of rows) {
    const payload = (row.payload ?? {}) as Record<string, unknown>;
    const originalTag = String(payload.assetTag ?? "");
    const normalizedTag = normalizeAssetTag(originalTag);
    if (!normalizedTag) continue;
    if (!seenTags.has(normalizedTag)) {
      seenTags.add(normalizedTag);
      continue;
    }

    let suffix = 2;
    let newTag = `${originalTag}-${suffix}`;
    while (seenTags.has(normalizeAssetTag(newTag))) {
      suffix += 1;
      newTag = `${originalTag}-${suffix}`;
    }

    const assetId = String(row.asset_id ?? payload.id ?? "");
    const nextPayload: Record<string, unknown> = { ...payload, assetTag: newTag };
    const { error } = await supabase
      .from("operations_managed_assets")
      .update({ payload: nextPayload })
      .eq("workspace_id", workspaceId)
      .eq("asset_id", assetId);
    if (error) throw error;

    row.payload = nextPayload;
    seenTags.add(normalizeAssetTag(newTag));
  }
}

export async function listOperationsManagedAssets(scope?: WorkspaceScope): Promise<ManagedAsset[]> {
  return withOperationsManagedAssetsTable(async () => {
    const supabase = requireSupabase();
    const workspaceId = await resolveWorkspaceId(scope);
    const { data, error } = await supabase
      .from("operations_managed_assets")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("updated_at", { ascending: false });
    if (error) throw error;
    const rows = (data ?? []) as ManagedAssetsRow[];
    await repairDuplicateAssetTags(supabase, workspaceId, rows);
    return rows.map((row) => rowToAsset(row));
  });
}

/** Cross-workspace read (service role) — e.g. WOLF customer guard phone registry from Unit311 Central. */
export async function listOperationsManagedAssetsForWorkspaceId(
  workspaceId: string,
): Promise<ManagedAsset[]> {
  return withOperationsManagedAssetsTable(async () => {
    if (!isSupabaseConfigured()) return [];
    const supabase = createSupabaseServiceRoleClient();
    const { data, error } = await supabase
      .from("operations_managed_assets")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("updated_at", { ascending: false });
    if (error) throw error;
    const rows = (data ?? []) as ManagedAssetsRow[];
    await repairDuplicateAssetTags(supabase, workspaceId, rows);
    return rows.map((row) => rowToAsset(row));
  });
}

/**
 * Cross-workspace read for a WOLF client (service role). Powers the realtime
 * fixed-camera registry: cameras created in Operations → Assets on any
 * workspace, assigned to this client, are returned newest first.
 */
export async function listOperationsManagedAssetsForClient(
  clientId: string,
): Promise<ManagedAsset[]> {
  const normalizedClientId = clientId.trim();
  if (!normalizedClientId) return [];

  return withOperationsManagedAssetsTable(async () => {
    if (!isSupabaseConfigured() || !isSupabaseServiceRoleConfigured()) return [];
    const supabase = createSupabaseServiceRoleClient();
    const { data, error } = await supabase
      .from("operations_managed_assets")
      .select("*")
      .eq("payload->>assignedClientId", normalizedClientId)
      .order("updated_at", { ascending: false });
    if (error) throw error;

    const seen = new Set<string>();
    const assets: ManagedAsset[] = [];
    for (const row of (data ?? []) as ManagedAssetsRow[]) {
      const asset = rowToAsset(row);
      if (!asset.id || seen.has(asset.id)) continue;
      seen.add(asset.id);
      assets.push(asset);
    }
    return assets;
  });
}

export async function upsertOperationsManagedAsset(
  asset: ManagedAsset,
  scope?: WorkspaceScope,
): Promise<ManagedAsset> {
  await ensureOperationsManagedAssetsTable();
  const supabase = requireSupabase();
  const workspaceId = await resolveWorkspaceId(scope);
  const row = assetToRow(asset, workspaceId);

  if (row.business === "wolf" && !row.wolf_asset_type) {
    throw new Error("WOLF assets require a WOLF Asset Type (Internal or Client).");
  }

  const incomingTag = normalizeAssetTag(asset.assetTag);
  const { data: existingRows, error: existingError } = await supabase
    .from("operations_managed_assets")
    .select("asset_id,payload")
    .eq("workspace_id", workspaceId);
  if (existingError) throw existingError;

  if (incomingTag) {
    for (const existingRow of existingRows ?? []) {
      const existing = existingRow as ManagedAssetsRow;
      const existingAssetId = String(existing.asset_id ?? "");
      if (existingAssetId === row.asset_id) continue;
      const existingPayload = (existing.payload ?? {}) as Record<string, unknown>;
      if (normalizeAssetTag(existingPayload.assetTag) === incomingTag) {
        throw new Error(`An asset with tag "${asset.assetTag}" already exists.`);
      }
    }
  }

  const { data, error } = await supabase
    .from("operations_managed_assets")
    .upsert(row, { onConflict: "workspace_id,asset_id" })
    .select("*")
    .single();

  if (error) throw error;
  return rowToAsset(data as Record<string, unknown>);
}

/** Delete a managed asset from an explicitly scoped workspace. */
export async function deleteOperationsManagedAsset(
  assetId: string,
  scope?: WorkspaceScope,
): Promise<void> {
  await withOperationsManagedAssetsTable(async () => {
    if (!isSupabaseConfigured()) {
      throw new Error("Supabase is not configured.");
    }
    const supabase = createSupabaseServiceRoleClient();
    const workspaceId = await resolveWorkspaceId(scope);
    const { error } = await supabase
      .from("operations_managed_assets")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("asset_id", assetId);
    if (error) throw error;
  });
}