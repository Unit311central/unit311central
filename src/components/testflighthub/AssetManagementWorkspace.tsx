"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";

import {
  ASSET_BUSINESS_LABELS,
  ASSET_STATUS_OPTIONS,
  CONTROL_SOURCE_OPTIONS,
  WOLF_ASSET_TYPE_LABELS,
  applyDefaultAssetOwnership,
  businessLabelFromValue,
  businessValueFromLabel,
  createBlankAsset,
  FIRMWARE_VERSION_OPTIONS,
  formatAssetDate,
  getModelsForCategory,
  isAircraftAsset,
  isRtkAsset,
  isSoftwareAsset,
  RTK_CALIBRATION_OPTIONS,
  assetStatusClass,
  stripWolfClassificationForUnit311,
  wolfTypeLabelFromValue,
  wolfTypeValueFromLabel,
  type AssetBusinessOwnership,
  type ManagedAsset,
  type WolfAssetType,
} from "@/lib/asset-management-data";
import type { ManagedClient } from "@/lib/client-management-data";
import { getOwnerUserIdForRegion, type ManagedUser } from "@/lib/user-management-data";
import { cn } from "@/lib/utils";
import ResponsiveMasterDetail, { useMobileDetailPanel } from "@/components/ui/ResponsiveMasterDetail";
import { isBrowserGreenDesertSurface } from "@/lib/greendesert-surface";

type AssetManagementWorkspaceProps = {
  assets: ManagedAsset[];
  categories: string[];
  locations: string[];
  clients: ManagedClient[];
  users: ManagedUser[];
  selectedAssetId: string;
  onSelectAsset: (assetId: string) => void;
  onAssetsChange: (assets: ManagedAsset[]) => void;
  onCategoriesChange?: (categories: string[]) => void;
  onLocationsChange?: (locations: string[]) => void;
  /** Persist a created/updated asset (e.g. Unit311 DB upsert). */
  onAssetPersist?: (asset: ManagedAsset) => void | Promise<void>;
};

type AddAssetFormState = {
  business: AssetBusinessOwnership;
  wolfAssetType: WolfAssetType | "";
  category: string;
  location: string;
};

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">
      {children}
    </label>
  );
}

function inputClassName() {
  return "mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b1524] px-3 py-2 text-sm text-white outline-none transition-colors focus:border-sky-400/50";
}

function ownershipBadge(asset: ManagedAsset) {
  const normalized = applyDefaultAssetOwnership(asset);
  if (normalized.business !== "wolf") return "Unit311";
  if (normalized.wolfAssetType === "client") return "WOLF · Client";
  if (normalized.wolfAssetType === "internal") return "WOLF · Internal";
  return "WOLF";
}

function AddAssetModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm sm:p-8">
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0b1524] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <button
            type="button"
            className="rounded-lg border border-white/10 p-1.5 text-white/50 hover:bg-white/5 hover:text-white"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function AssetManagementWorkspace({
  assets,
  categories,
  locations,
  clients,
  users,
  selectedAssetId,
  onSelectAsset,
  onAssetsChange,
  onAssetPersist,
}: AssetManagementWorkspaceProps) {
  const { showDetail, openDetail, closeDetail } = useMobileDetailPanel();
  const [assetSearchQuery, setAssetSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [locationFilter, setLocationFilter] = useState<string>("All");
  const isGreenDesert =
    typeof window !== "undefined" && isBrowserGreenDesertSurface();
  const [addForm, setAddForm] = useState<AddAssetFormState | null>(null);
  const [addFormError, setAddFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedAsset = useMemo(() => {
    const found = assets.find((asset) => asset.id === selectedAssetId) ?? assets[0];
    return found ? applyDefaultAssetOwnership(found) : undefined;
  }, [assets, selectedAssetId]);

  const filteredAssets = useMemo(() => {
    const query = assetSearchQuery.trim().toLowerCase();
    return assets.filter((asset) => {
      const normalized = applyDefaultAssetOwnership(asset);
      const categoryMatch = categoryFilter === "All" || normalized.category === categoryFilter;
      const locationMatch = locationFilter === "All" || normalized.location === locationFilter;
      if (!categoryMatch || !locationMatch) return false;
      if (!query) return true;
      const haystack =
        `${normalized.assetTag} ${normalized.category} ${normalized.location} ${normalized.model} ${normalized.serialNumber} ${normalized.notes} ${ownershipBadge(normalized)}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [assets, assetSearchQuery, categoryFilter, locationFilter]);

  const modelOptions = useMemo(
    () => (selectedAsset ? getModelsForCategory(selectedAsset.category) : []),
    [selectedAsset],
  );

  async function persistAsset(asset: ManagedAsset) {
    if (!onAssetPersist) return;
    await onAssetPersist(stripWolfClassificationForUnit311(applyDefaultAssetOwnership(asset)));
  }

  function updateAsset(updated: ManagedAsset, options?: { persist?: boolean }) {
    const normalized = stripWolfClassificationForUnit311(applyDefaultAssetOwnership(updated));
    onAssetsChange(assets.map((asset) => (asset.id === normalized.id ? normalized : asset)));
    if (options?.persist !== false) {
      void persistAsset(normalized);
    }
  }

  function openAddAssetModal() {
    setAddFormError("");
    setAddForm({
      business: "unit311",
      wolfAssetType: "",
      category: isGreenDesert ? "Equipment" : categories[0] ?? "Aircraft",
      location: isGreenDesert ? "" : locations[0] ?? "Oxford",
    });
  }

  async function submitAddAsset() {
    if (!addForm) return;
    if (addForm.business === "wolf" && !addForm.wolfAssetType) {
      setAddFormError("Select a WOLF Asset Type (Internal or Client).");
      return;
    }
    setSaving(true);
    setAddFormError("");
    try {
      const next = createBlankAsset(
        categories,
        locations,
        addForm.category,
        addForm.location || (isGreenDesert ? "" : undefined),
      );
      next.business = addForm.business;
      next.wolfAssetType = addForm.business === "wolf" ? addForm.wolfAssetType || null : null;
      if (isGreenDesert) {
        next.assetTag = "";
        next.model = "";
        next.serialNumber = "";
        next.notes = "";
        next.location = addForm.location;
      }
      const normalized = stripWolfClassificationForUnit311(applyDefaultAssetOwnership(next));
      onAssetsChange([normalized, ...assets]);
      onSelectAsset(normalized.id);
      openDetail();
      await persistAsset(normalized);
      setAddForm(null);
    } catch (error) {
      setAddFormError(error instanceof Error ? error.message : "Failed to create asset.");
    } finally {
      setSaving(false);
    }
  }

  function patchSelected(patch: Partial<ManagedAsset>) {
    if (!selectedAsset) return;
    let next: ManagedAsset = { ...selectedAsset, ...patch };
    if (patch.business === "unit311" || (patch.business === undefined && next.business === "unit311")) {
      if (patch.business === "unit311") {
        next.wolfAssetType = null;
      }
    }
    if (patch.location && patch.location !== selectedAsset.location) {
      next.assignedToUserId = getOwnerUserIdForRegion(patch.location);
    }
    if (patch.category && patch.category !== selectedAsset.category) {
      const models = getModelsForCategory(patch.category);
      next.model = models.includes(next.model) ? next.model : models[0] ?? next.model;
      next.operationalStatus =
        patch.operationalStatus ??
        (patch.category === "Software Licence"
          ? "Active Licence"
          : selectedAsset.operationalStatus);
    }
    next = stripWolfClassificationForUnit311(applyDefaultAssetOwnership(next));
    updateAsset(next);
  }

  const clientOptions = clients.map((client) => ({
    value: client.id,
    label: client.companyName,
  }));

  const userOptions = users.map((user) => ({
    value: user.id,
    label: `${user.fullName} · ${user.region}`,
  }));

  function ownerLabel(userId: string | null) {
    if (!userId) return "Unassigned";
    const user = users.find((entry) => entry.id === userId);
    return user ? user.fullName : "Unassigned";
  }

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <section className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 shadow-[0_24px_64px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:px-5 sm:py-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <input
            type="search"
            value={assetSearchQuery}
            onChange={(event) => setAssetSearchQuery(event.target.value)}
            placeholder="Search assets by tag, model, serial, location…"
            className={cn(inputClassName(), "mt-0 pl-10")}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            className={cn(inputClassName(), "mt-0 w-auto min-w-[140px] py-1.5 text-xs")}
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Filter by category"
          >
            <option value="All">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <select
            className={cn(inputClassName(), "mt-0 w-auto min-w-[130px] py-1.5 text-xs")}
            value={locationFilter}
            onChange={(event) => setLocationFilter(event.target.value)}
            aria-label="Filter by location"
          >
            <option value="All">All locations</option>
            {locations.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddAssetModal}
              className="inline-flex h-[34px] items-center rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/25"
            >
              Add Asset
            </button>
          </div>
        </div>
      </section>

      <ResponsiveMasterDetail
        showDetail={showDetail && !!selectedAsset}
        onBack={closeDetail}
        backLabel="Back to assets"
        columnsClassName="xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]"
        master={
        <section className="flex h-full min-h-[420px] flex-col rounded-2xl border border-white/15 bg-white/[0.04] p-4 shadow-[0_24px_64px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">Assets</h2>
              <p className="mt-1 text-xs text-white/45">
                {filteredAssets.length} asset{filteredAssets.length === 1 ? "" : "s"}
                {assetSearchQuery.trim() ? " matching search" : ""}
              </p>
            </div>
          </div>

          <ul className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {filteredAssets.length === 0 ? (
              <li className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-10 text-center text-sm text-white/45">
                {assets.length === 0
                  ? "No assets yet. Use Add Asset to create one."
                  : "No assets match your search."}
              </li>
            ) : (
              filteredAssets.map((asset) => {
                const normalized = applyDefaultAssetOwnership(asset);
                const selected = normalized.id === selectedAsset?.id;
                const clientName =
                  clients.find((client) => client.id === normalized.assignedClientId)?.companyName ??
                  "Unassigned";
                const assignedTo = ownerLabel(normalized.assignedToUserId);

                return (
                  <li key={normalized.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAsset(normalized.id);
                        openDetail();
                      }}
                      className={cn(
                        "w-full rounded-xl border px-4 py-3 text-left transition-colors",
                        selected
                          ? "border-sky-400/40 bg-sky-500/10 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.15)]"
                          : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-sm font-semibold text-white">{normalized.assetTag}</p>
                          <p className="mt-1 text-xs text-white/45">
                            {normalized.category} · {normalized.location}
                          </p>
                          <p className="mt-0.5 text-[11px] text-white/35">
                            {normalized.model} · {clientName}
                          </p>
                          <p className="mt-0.5 text-[11px] text-white/35">Assigned to {assignedTo}</p>
                          <p className="mt-0.5 text-[11px] text-sky-300/70">{ownershipBadge(normalized)}</p>
                        </div>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em]",
                            assetStatusClass(normalized.operationalStatus),
                          )}
                        >
                          {normalized.operationalStatus}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </section>
        }
        detail={
        selectedAsset ? (
          <section className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 shadow-[0_24px_64px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#60a5fa]">
                  {selectedAsset.category}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  {selectedAsset.assetTag || "New Asset"}
                </h2>
                <p className="mt-1 text-sm text-white/50">
                  Purchased {formatAssetDate(selectedAsset.purchaseDate)} · {selectedAsset.location}
                </p>
                <p className="mt-1 text-xs text-sky-300/80">{ownershipBadge(selectedAsset)}</p>
              </div>
              <span
                className={cn(
                  "rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]",
                  assetStatusClass(selectedAsset.operationalStatus),
                )}
              >
                {selectedAsset.operationalStatus}
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>Business</FieldLabel>
                <select
                  className={inputClassName()}
                  aria-label="Business"
                  value={businessLabelFromValue(selectedAsset.business ?? "unit311")}
                  onChange={(event) => {
                    const business = businessValueFromLabel(event.target.value);
                    patchSelected({
                      business,
                      wolfAssetType: business === "unit311" ? null : selectedAsset.wolfAssetType,
                    });
                  }}
                >
                  {ASSET_BUSINESS_LABELS.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              {(selectedAsset.business ?? "unit311") === "wolf" ? (
                <div>
                  <FieldLabel>WOLF Asset Type</FieldLabel>
                  <select
                    className={inputClassName()}
                    aria-label="WOLF Asset Type"
                    value={wolfTypeLabelFromValue(selectedAsset.wolfAssetType)}
                    onChange={(event) =>
                      patchSelected({ wolfAssetType: wolfTypeValueFromLabel(event.target.value) })
                    }
                  >
                    <option value="">Select type…</option>
                    {WOLF_ASSET_TYPE_LABELS.map((label) => (
                      <option key={label} value={label}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div>
                <FieldLabel>Asset Tag</FieldLabel>
                <input
                  className={inputClassName()}
                  value={selectedAsset.assetTag}
                  onChange={(event) => patchSelected({ assetTag: event.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Category</FieldLabel>
                <select
                  className={inputClassName()}
                  value={selectedAsset.category}
                  onChange={(event) => patchSelected({ category: event.target.value })}
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Location</FieldLabel>
                <select
                  className={inputClassName()}
                  value={selectedAsset.location}
                  onChange={(event) => patchSelected({ location: event.target.value })}
                >
                  {locations.map((location) => (
                    <option key={location} value={location}>
                      {location}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Model</FieldLabel>
                <select
                  className={inputClassName()}
                  value={selectedAsset.model}
                  onChange={(event) => patchSelected({ model: event.target.value })}
                >
                  {modelOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Serial Number</FieldLabel>
                <input
                  className={inputClassName()}
                  value={selectedAsset.serialNumber}
                  onChange={(event) => patchSelected({ serialNumber: event.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Operational Status</FieldLabel>
                <select
                  className={inputClassName()}
                  value={selectedAsset.operationalStatus}
                  onChange={(event) =>
                    patchSelected({
                      operationalStatus: event.target.value as ManagedAsset["operationalStatus"],
                    })
                  }
                >
                  {ASSET_STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Purchase Date</FieldLabel>
                <input
                  type="date"
                  className={inputClassName()}
                  value={selectedAsset.purchaseDate}
                  onChange={(event) => patchSelected({ purchaseDate: event.target.value })}
                />
              </div>
              {!isSoftwareAsset(selectedAsset) && (
                <div>
                  <FieldLabel>Firmware Version</FieldLabel>
                  <select
                    className={inputClassName()}
                    value={selectedAsset.firmwareVersion}
                    onChange={(event) => patchSelected({ firmwareVersion: event.target.value })}
                  >
                    {FIRMWARE_VERSION_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {(isAircraftAsset(selectedAsset) || isRtkAsset(selectedAsset)) && (
                <>
                  <div>
                    <FieldLabel>D-RTK 3 Base Serial</FieldLabel>
                    <input
                      className={inputClassName()}
                      value={selectedAsset.drtk3BaseSerial}
                      onChange={(event) => patchSelected({ drtk3BaseSerial: event.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel>RTK Calibration Mode</FieldLabel>
                    <select
                      className={inputClassName()}
                      value={selectedAsset.rtkCalibrationMode}
                      onChange={(event) =>
                        patchSelected({
                          rtkCalibrationMode:
                            event.target.value as ManagedAsset["rtkCalibrationMode"],
                        })
                      }
                    >
                      {RTK_CALIBRATION_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
              {isAircraftAsset(selectedAsset) && (
                <>
                  <div>
                    <FieldLabel>Control Source</FieldLabel>
                    <select
                      className={inputClassName()}
                      value={selectedAsset.controlSource}
                      onChange={(event) =>
                        patchSelected({
                          controlSource: event.target.value as ManagedAsset["controlSource"],
                        })
                      }
                    >
                      {CONTROL_SOURCE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <FieldLabel>Total Flight Hours</FieldLabel>
                    <input
                      type="number"
                      min={0}
                      className={inputClassName()}
                      value={selectedAsset.totalFlightHours}
                      onChange={(event) =>
                        patchSelected({ totalFlightHours: Number(event.target.value) || 0 })
                      }
                    />
                  </div>
                  <div>
                    <FieldLabel>Storage Used (GB)</FieldLabel>
                    <input
                      type="number"
                      min={0}
                      className={inputClassName()}
                      value={selectedAsset.storageUsedGb}
                      onChange={(event) =>
                        patchSelected({ storageUsedGb: Number(event.target.value) || 0 })
                      }
                    />
                  </div>
                </>
              )}
              <div>
                <FieldLabel>Assigned Client</FieldLabel>
                <select
                  className={inputClassName()}
                  value={selectedAsset.assignedClientId ?? ""}
                  onChange={(event) =>
                    patchSelected({ assignedClientId: event.target.value || null })
                  }
                >
                  <option value="">Unassigned</option>
                  {clientOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Assigned To</FieldLabel>
                <select
                  className={inputClassName()}
                  value={selectedAsset.assignedToUserId ?? ""}
                  onChange={(event) =>
                    patchSelected({ assignedToUserId: event.target.value || null })
                  }
                >
                  <option value="">Unassigned</option>
                  {userOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              {!isSoftwareAsset(selectedAsset) && (
                <>
                  <div>
                    <FieldLabel>Insurance Expiry</FieldLabel>
                    <input
                      type="date"
                      className={inputClassName()}
                      value={selectedAsset.insuranceExpiry}
                      onChange={(event) => patchSelected({ insuranceExpiry: event.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel>Last Maintenance</FieldLabel>
                    <input
                      type="date"
                      className={inputClassName()}
                      value={selectedAsset.lastMaintenanceDate}
                      onChange={(event) =>
                        patchSelected({ lastMaintenanceDate: event.target.value })
                      }
                    />
                  </div>
                  <div>
                    <FieldLabel>Next Maintenance Due</FieldLabel>
                    <input
                      type="date"
                      className={inputClassName()}
                      value={selectedAsset.nextMaintenanceDue}
                      onChange={(event) =>
                        patchSelected({ nextMaintenanceDue: event.target.value })
                      }
                    />
                  </div>
                </>
              )}
              <div className="sm:col-span-2">
                <FieldLabel>Notes</FieldLabel>
                <textarea
                  rows={3}
                  className={cn(inputClassName(), "resize-y")}
                  value={selectedAsset.notes}
                  onChange={(event) => patchSelected({ notes: event.target.value })}
                />
              </div>
            </div>
          </section>
        ) : null
        }
      />

      {addForm ? (
        <AddAssetModal title="Add Asset" onClose={() => setAddForm(null)}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel>Business</FieldLabel>
              <select
                className={inputClassName()}
                value={businessLabelFromValue(addForm.business)}
                onChange={(event) => {
                  const business = businessValueFromLabel(event.target.value);
                  setAddForm({
                    ...addForm,
                    business,
                    wolfAssetType: business === "unit311" ? "" : addForm.wolfAssetType,
                  });
                  setAddFormError("");
                }}
                aria-label="Business"
              >
                {ASSET_BUSINESS_LABELS.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            {addForm.business === "wolf" ? (
              <div>
                <FieldLabel>WOLF Asset Type</FieldLabel>
                <select
                  className={inputClassName()}
                  value={
                    addForm.wolfAssetType
                      ? wolfTypeLabelFromValue(addForm.wolfAssetType)
                      : ""
                  }
                  onChange={(event) => {
                    setAddForm({
                      ...addForm,
                      wolfAssetType: wolfTypeValueFromLabel(event.target.value) ?? "",
                    });
                    setAddFormError("");
                  }}
                  aria-label="WOLF Asset Type"
                >
                  <option value="">Select type…</option>
                  {WOLF_ASSET_TYPE_LABELS.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div>
              <FieldLabel>Category</FieldLabel>
              <select
                className={inputClassName()}
                value={addForm.category}
                onChange={(event) => setAddForm({ ...addForm, category: event.target.value })}
                aria-label="New asset category"
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Location</FieldLabel>
              <select
                className={inputClassName()}
                value={addForm.location}
                onChange={(event) => setAddForm({ ...addForm, location: event.target.value })}
                aria-label="New asset location"
              >
                {locations.map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {addFormError ? (
            <p className="mt-3 text-sm text-amber-200">{addFormError}</p>
          ) : null}
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5"
              onClick={() => setAddForm(null)}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-50"
              onClick={() => void submitAddAsset()}
              disabled={saving}
            >
              {saving ? "Creating…" : "Create Asset"}
            </button>
          </div>
        </AddAssetModal>
      ) : null}
    </div>
  );
}
