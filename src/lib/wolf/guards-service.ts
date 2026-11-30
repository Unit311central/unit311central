import {
  type CreateWolfGuardInput,
  mapWolfGuardRow,
  type UpdateWolfGuardInput,
  type WolfGuardRecord,
} from "@/lib/wolf/guards-data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createTenancyServerClient } from "@/lib/supabase/tenancy-server";

function requireSupabase() {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }
  return createTenancyServerClient();
}

function newGuardId() {
  return `wgrd-${crypto.randomUUID().slice(0, 12)}`;
}

function normalizeGuardCode(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "-");
}

async function nextGuardCode(workspaceId: string): Promise<string> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("wolf_guards")
    .select("guard_code")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    throw new Error(error.message || "Failed to allocate guard code.");
  }
  let max = 0;
  for (const row of data ?? []) {
    const match = String((row as { guard_code?: string }).guard_code ?? "").match(/^GRD-(\d+)$/);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `GRD-${String(max + 1).padStart(3, "0")}`;
}

export async function listWolfGuards(input: {
  workspaceId: string;
  includeInactive?: boolean;
}): Promise<WolfGuardRecord[]> {
  const supabase = requireSupabase();
  let query = supabase
    .from("wolf_guards")
    .select("*")
    .eq("workspace_id", input.workspaceId)
    .order("full_name", { ascending: true });
  if (!input.includeInactive) {
    query = query.eq("status", "active");
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || "Failed to load guards.");
  }
  return (data ?? []).map((row) => mapWolfGuardRow(row as Record<string, unknown>));
}

export async function getWolfGuard(
  workspaceId: string,
  guardId: string,
): Promise<WolfGuardRecord | null> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("wolf_guards")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("id", guardId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message || "Failed to load guard.");
  }
  return data ? mapWolfGuardRow(data as Record<string, unknown>) : null;
}

export async function createWolfGuard(
  workspaceId: string,
  input: CreateWolfGuardInput,
  actorUserId?: string | null,
): Promise<WolfGuardRecord> {
  const fullName = input.fullName.trim();
  if (!fullName) throw new Error("Full name is required.");

  const guardCode = input.guardCode
    ? normalizeGuardCode(input.guardCode)
    : await nextGuardCode(workspaceId);
  if (!guardCode) throw new Error("Guard code is required.");

  const supabase = requireSupabase();
  const now = new Date().toISOString();
  const row = {
    id: newGuardId(),
    workspace_id: workspaceId,
    guard_code: guardCode,
    full_name: fullName,
    phone: input.phone?.trim() ?? "",
    email: input.email?.trim().toLowerCase() ?? "",
    national_id: input.nationalId?.trim() ?? "",
    site_assignment: input.siteAssignment?.trim() ?? "",
    shift: input.shift?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    phone_asset_id: input.phoneAssetId?.trim() || null,
    status: "active",
    deactivated_at: null,
    deactivated_by: null,
    created_at: now,
    updated_at: now,
  };

  const { data, error } = await supabase.from("wolf_guards").insert(row).select("*").single();
  if (error) {
    if (error.code === "23505") {
      throw new Error(`Guard code "${guardCode}" already exists in this workspace.`);
    }
    throw new Error(error.message || "Failed to create guard.");
  }

  void actorUserId;
  return mapWolfGuardRow(data as Record<string, unknown>);
}

export async function updateWolfGuard(
  workspaceId: string,
  guardId: string,
  input: UpdateWolfGuardInput,
): Promise<WolfGuardRecord> {
  const existing = await getWolfGuard(workspaceId, guardId);
  if (!existing) throw new Error("Guard not found.");

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.fullName !== undefined) {
    const name = input.fullName.trim();
    if (!name) throw new Error("Full name cannot be empty.");
    patch.full_name = name;
  }
  if (input.guardCode !== undefined) patch.guard_code = normalizeGuardCode(input.guardCode);
  if (input.phone !== undefined) patch.phone = input.phone.trim();
  if (input.email !== undefined) patch.email = input.email.trim().toLowerCase();
  if (input.nationalId !== undefined) patch.national_id = input.nationalId.trim();
  if (input.siteAssignment !== undefined) patch.site_assignment = input.siteAssignment.trim();
  if (input.shift !== undefined) patch.shift = input.shift.trim();
  if (input.notes !== undefined) patch.notes = input.notes.trim();
  if (input.phoneAssetId !== undefined) {
    patch.phone_asset_id = input.phoneAssetId?.trim() || null;
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("wolf_guards")
    .update(patch)
    .eq("workspace_id", workspaceId)
    .eq("id", guardId)
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") {
      throw new Error("Guard code already exists in this workspace.");
    }
    throw new Error(error.message || "Failed to update guard.");
  }
  return mapWolfGuardRow(data as Record<string, unknown>);
}

export async function deactivateWolfGuard(
  workspaceId: string,
  guardId: string,
  actorUserId?: string | null,
): Promise<WolfGuardRecord> {
  const existing = await getWolfGuard(workspaceId, guardId);
  if (!existing) throw new Error("Guard not found.");
  if (existing.status === "inactive") return existing;

  const supabase = requireSupabase();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("wolf_guards")
    .update({
      status: "inactive",
      deactivated_at: now,
      deactivated_by: actorUserId?.trim() || null,
      updated_at: now,
    })
    .eq("workspace_id", workspaceId)
    .eq("id", guardId)
    .select("*")
    .single();
  if (error) {
    throw new Error(error.message || "Failed to deactivate guard.");
  }
  return mapWolfGuardRow(data as Record<string, unknown>);
}

export async function reactivateWolfGuard(
  workspaceId: string,
  guardId: string,
): Promise<WolfGuardRecord> {
  const existing = await getWolfGuard(workspaceId, guardId);
  if (!existing) throw new Error("Guard not found.");

  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("wolf_guards")
    .update({
      status: "active",
      deactivated_at: null,
      deactivated_by: null,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId)
    .eq("id", guardId)
    .select("*")
    .single();
  if (error) {
    throw new Error(error.message || "Failed to reactivate guard.");
  }
  return mapWolfGuardRow(data as Record<string, unknown>);
}