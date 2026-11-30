export const WOLF_GUARD_STATUSES = ["active", "inactive"] as const;

export type WolfGuardStatus = (typeof WOLF_GUARD_STATUSES)[number];

export type WolfGuardRecord = {
  id: string;
  workspaceId: string;
  guardCode: string;
  fullName: string;
  phone: string;
  email: string;
  nationalId: string;
  siteAssignment: string;
  shift: string;
  notes: string;
  phoneAssetId: string | null;
  status: WolfGuardStatus;
  deactivatedAt: string | null;
  deactivatedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateWolfGuardInput = {
  fullName: string;
  phone?: string;
  email?: string;
  nationalId?: string;
  siteAssignment?: string;
  shift?: string;
  notes?: string;
  phoneAssetId?: string | null;
  guardCode?: string;
};

export type UpdateWolfGuardInput = Partial<
  Omit<CreateWolfGuardInput, "guardCode">
> & {
  guardCode?: string;
};

export function isWolfGuardStatus(value: string | null | undefined): value is WolfGuardStatus {
  return WOLF_GUARD_STATUSES.includes(String(value ?? "").toLowerCase() as WolfGuardStatus);
}

export function mapWolfGuardRow(row: Record<string, unknown>): WolfGuardRecord {
  const statusRaw = String(row.status ?? "active").toLowerCase();
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    guardCode: String(row.guard_code ?? ""),
    fullName: String(row.full_name ?? ""),
    phone: String(row.phone ?? ""),
    email: String(row.email ?? ""),
    nationalId: String(row.national_id ?? ""),
    siteAssignment: String(row.site_assignment ?? ""),
    shift: String(row.shift ?? ""),
    notes: String(row.notes ?? ""),
    phoneAssetId: row.phone_asset_id == null ? null : String(row.phone_asset_id),
    status: isWolfGuardStatus(statusRaw) ? statusRaw : "active",
    deactivatedAt: row.deactivated_at ? String(row.deactivated_at) : null,
    deactivatedBy: row.deactivated_by ? String(row.deactivated_by) : null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}