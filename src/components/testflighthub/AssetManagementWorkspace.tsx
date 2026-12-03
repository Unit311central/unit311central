"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";

import {
  ASSET_BUSINESS_LABELS,
  ASSET_STATUS_OPTIONS,
  CONTROL_SOURCE_OPTIONS,
  WOLF_ASSET_TYPE_LABELS,
  applyDefaultAssetOwnership,
  assetTagFor,
  businessLabelFromValue,
  businessValueFromLabel,
  createBlankAsset,
  FIRMWARE_VERSION_OPTIONS,
  formatAssetDate,
  buildSmartphoneAssetTag,
  getModelsForCategory,
  isAircraftAsset,
  isCameraAsset,
  isRtkAsset,
  isSmartphoneAsset,
  isSoftwareAsset,
  normalizeAssetCategoryLabel,
  SMARTPHONE_OPERATIONAL_STATUS_OPTIONS,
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
  /** Delete an asset from the backing registry. */
  onAssetDelete?: (assetId: string) => void | Promise<void>;
};

type AddAssetFormState = {
  business: AssetBusinessOwnership;
  wolfAssetType: WolfAssetType | "";
  category: string;
  location: string;
  assetTag: string;
  model: string;
  serialNumber: string;
  operationalStatus: ManagedAsset["operationalStatus"];
  purchaseDate: string;
  description: string;
  notes: string;
  /** MediaMTX stream path for fixed cameras. */
  streamPath: string;
  assignedClientId: string | null;
  assignedToUserId: string | null;
  firmwareVersion: string;
  insuranceExpiry: string;
  lastMaintenanceDate: string;
  nextMaintenanceDue: string;
  controlSource: ManagedAsset["controlSource"];
  totalFlightHours: number;
  storageUsedGb: number;
  imei: string;
  purchaseCostUsd: string;
  vendorPurchasedFrom: string;
  vendorInvoiceNumber: string;
};

type ListEditorKind = "category" | "location";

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

function ownershipBadge(asset: ManagedAsset, clients: ManagedClient[]) {
  const normalized = applyDefaultAssetOwnership(asset);
  if (normalized.business !== "wolf") return "Unit311";
  if (normalized.wolfAssetType === "client") {
    const clientName =
      clients.find((client) => client.id === normalized.assignedClientId)?.companyName ?? null;
    return clientName ? `WOLF · Client · ${clientName}` : "WOLF · Client";
  }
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
      <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#0b1524] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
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

function EditableSelectField({
  label,
  ariaLabel,
  value,
  options,
  onChange,
  onAdd,
  onRename,
}: {
  label: string;
  ariaLabel: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  onAdd: (name: string) => boolean;
  onRename: (from: string, to: string) => boolean;
}) {
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<"idle" | "add" | "edit">("idle");
  const [error, setError] = useState("");

  function submit() {
    const name = draft.trim();
    if (!name) {
      setError("Enter a name.");
      return;
    }
    const ok = mode === "edit" ? onRename(value, name) : onAdd(name);
    if (!ok) {
      setError("That name already exists.");
      return;
    }
    setDraft("");
    setMode("idle");
    setError("");
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel>{label}</FieldLabel>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/55 hover:bg-white/5 hover:text-white"
            onClick={() => {
              setMode("add");
              setDraft("");
              setError("");
            }}
            aria-label={`Add ${label.toLowerCase()}`}
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white/55 hover:bg-white/5 hover:text-white disabled:opacity-40"
            onClick={() => {
              setMode("edit");
              setDraft(value);
              setError("");
            }}
            disabled={!value}
            aria-label={`Edit ${label.toLowerCase()}`}
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
        </div>
      </div>
      <select
        className={inputClassName()}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={ariaLabel}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {mode !== "idle" ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            className={cn(inputClassName(), "mt-0 flex-1")}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={mode === "add" ? `New ${label.toLowerCase()}` : `Rename ${label.toLowerCase()}`}
            aria-label={mode === "add" ? `New ${label}` : `Rename ${label}`}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
          />
          <button
            type="button"
            className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300"
            onClick={submit}
          >
            Save
          </button>
          <button
            type="button"
            className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white/60"
            onClick={() => {
              setMode("idle");
              setDraft("");
              setError("");
            }}
          >
            Cancel
          </button>
        </div>
      ) : null}
      {error ? <p className="mt-1 text-xs text-amber-200">{error}</p> : null}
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
  onCategoriesChange,
  onLocationsChange,
  onAssetPersist,
  onAssetDelete,
}: AssetManagementWorkspaceProps) {
  const { showDetail, openDetail, closeDetail } = useMobileDetailPanel();
  const [assetSearchQuery, setAssetSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [locationFilter, setLocationFilter] = useState<string>("All");
  const isGreenDesert =
    typeof window !== "undefined" && isBrowserGreenDesertSurface();
  const [addForm, setAddForm] = useState<AddAssetFormState | null>(null);
  const [addFormError, setAddFormError] = useState("");
  const [assetError, setAssetError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ManagedAsset | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [saving, setSaving] = useState(false);
  /** Debounce inline edits: one POST per asset after typing stops, not per keystroke. */
  const persistTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pendingPersistRef = useRef<Record<string, ManagedAsset>>({});

  useEffect(
    () => () => {
      Object.values(persistTimersRef.current).forEach((timer) => clearTimeout(timer));
      const pending = pendingPersistRef.current;
      persistTimersRef.current = {};
      pendingPersistRef.current = {};
      Object.values(pending).forEach((asset) => {
        void onAssetPersist?.(asset);
      });
    },
    [onAssetPersist],
  );

  const displayCategories = useMemo(
    () =>
      Array.from(
        new Set(categories.map((category) => normalizeAssetCategoryLabel(category))),
      ),
    [categories],
  );

  const selectedAsset = useMemo(() => {
    const found = assets.find((asset) => asset.id === selectedAssetId) ?? assets[0];
    return found ? applyDefaultAssetOwnership(found) : undefined;
  }, [assets, selectedAssetId]);

  const existingAssetTags = useMemo(() => assets.map((asset) => asset.assetTag), [assets]);

  function duplicateTagOwner(tag: string, currentAssetId?: string) {
    const normalizedTag = tag.trim().toLowerCase();
    if (!normalizedTag) return undefined;
    return assets.find(
      (asset) =>
        asset.id !== currentAssetId &&
        String(asset.assetTag ?? "").trim().toLowerCase() === normalizedTag,
    );
  }

  const filteredAssets = useMemo(() => {
    const query = assetSearchQuery.trim().toLowerCase();
    return assets.filter((asset) => {
      const normalized = applyDefaultAssetOwnership(asset);
      const categoryMatch =
        categoryFilter === "All" ||
        normalizeAssetCategoryLabel(normalized.category) ===
          normalizeAssetCategoryLabel(categoryFilter);
      const locationMatch = locationFilter === "All" || normalized.location === locationFilter;
      if (!categoryMatch || !locationMatch) return false;
      if (!query) return true;
      const clientName =
        clients.find((client) => client.id === normalized.assignedClientId)?.companyName ?? "";
      const haystack =
        `${normalized.assetTag} ${normalized.category} ${normalized.location} ${normalized.model} ${normalized.serialNumber} ${normalized.description} ${normalized.notes} ${ownershipBadge(normalized, clients)} ${clientName}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [assets, assetSearchQuery, categoryFilter, locationFilter, clients]);

  const modelOptions = useMemo(
    () => (selectedAsset ? getModelsForCategory(selectedAsset.category) : []),
    [selectedAsset],
  );

  const addModelOptions = useMemo(
    () => (addForm ? getModelsForCategory(addForm.category) : []),
    [addForm],
  );

  const isSmartphoneAddForm = Boolean(addForm && isSmartphoneAsset({ category: addForm.category }));
  const isCameraAddForm = Boolean(addForm && isCameraAsset({ category: addForm.category }));

  const smartphoneAddAssetTag = useMemo(() => {
    if (!addForm || !isSmartphoneAddForm) return "";
    const clientId =
      addForm.business === "wolf" && addForm.wolfAssetType === "client"
        ? addForm.assignedClientId
        : addForm.assignedClientId;
    const clientName = clientId
      ? (clients.find((client) => client.id === clientId)?.companyName ?? null)
      : null;
    return buildSmartphoneAssetTag({
      business: addForm.business,
      wolfAssetType:
        addForm.business === "wolf" ? addForm.wolfAssetType || null : null,
      clientName,
      location: addForm.location,
      existingAssets: assets,
    });
  }, [addForm, assets, clients, isSmartphoneAddForm]);

  async function persistAsset(asset: ManagedAsset) {
    if (!onAssetPersist) return;
    setAssetError("");
    try {
      await onAssetPersist(stripWolfClassificationForUnit311(applyDefaultAssetOwnership(asset)));
    } catch (error) {
      setAssetError(error instanceof Error ? error.message : "Failed to save asset.");
      throw error;
    }
  }

  function schedulePersist(asset: ManagedAsset) {
    const normalized = stripWolfClassificationForUnit311(applyDefaultAssetOwnership(asset));
    pendingPersistRef.current[normalized.id] = normalized;
    const existing = persistTimersRef.current[normalized.id];
    if (existing) clearTimeout(existing);
    persistTimersRef.current[normalized.id] = setTimeout(() => {
      delete persistTimersRef.current[normalized.id];
      const pending = pendingPersistRef.current[normalized.id];
      delete pendingPersistRef.current[normalized.id];
      if (pending) {
        void persistAsset(pending).catch(() => {
          // Error is surfaced in assetError above.
        });
      }
    }, 500);
  }

  function updateAsset(updated: ManagedAsset, options?: { persist?: boolean }) {
    const normalized = stripWolfClassificationForUnit311(applyDefaultAssetOwnership(updated));
    onAssetsChange(assets.map((asset) => (asset.id === normalized.id ? normalized : asset)));
    if (options?.persist !== false) {
      schedulePersist(normalized);
    }
  }

  function upsertListValue(kind: ListEditorKind, name: string): boolean {
    const trimmed = name.trim();
    if (!trimmed) return false;
    if (kind === "category") {
      const nextName = normalizeAssetCategoryLabel(trimmed);
      if (displayCategories.some((entry) => entry.toLowerCase() === nextName.toLowerCase())) {
        return false;
      }
      onCategoriesChange?.([...displayCategories, nextName]);
      return true;
    }
    if (locations.some((entry) => entry.toLowerCase() === trimmed.toLowerCase())) {
      return false;
    }
    onLocationsChange?.([...locations, trimmed]);
    return true;
  }

  function renameListValue(kind: ListEditorKind, from: string, to: string): boolean {
    const nextName = kind === "category" ? normalizeAssetCategoryLabel(to.trim()) : to.trim();
    if (!from || !nextName) return false;
    if (kind === "category") {
      if (
        displayCategories.some(
          (entry) =>
            entry.toLowerCase() === nextName.toLowerCase() &&
            entry.toLowerCase() !== from.toLowerCase(),
        )
      ) {
        return false;
      }
      onCategoriesChange?.(
        displayCategories.map((entry) =>
          normalizeAssetCategoryLabel(entry) === normalizeAssetCategoryLabel(from)
            ? nextName
            : normalizeAssetCategoryLabel(entry),
        ),
      );
      onAssetsChange(
        assets.map((asset) =>
          normalizeAssetCategoryLabel(asset.category) === normalizeAssetCategoryLabel(from)
            ? { ...asset, category: nextName }
            : asset,
        ),
      );
      return true;
    }
    if (
      locations.some(
        (entry) => entry.toLowerCase() === nextName.toLowerCase() && entry.toLowerCase() !== from.toLowerCase(),
      )
    ) {
      return false;
    }
    onLocationsChange?.(locations.map((entry) => (entry === from ? nextName : entry)));
    onAssetsChange(
      assets.map((asset) => (asset.location === from ? { ...asset, location: nextName } : asset)),
    );
    return true;
  }

  function openAddAssetModal() {
    const category = isGreenDesert
      ? "Equipment"
      : normalizeAssetCategoryLabel(displayCategories[0] ?? "Drone");
    const location = isGreenDesert ? "" : locations[0] ?? "Oxford";
    const models = getModelsForCategory(category);
    const blank = createBlankAsset(
      displayCategories,
      locations,
      category,
      location || undefined,
      existingAssetTags,
    );
    setAddFormError("");
    setAddForm({
      business: "unit311",
      wolfAssetType: "",
      category,
      location,
      assetTag: isGreenDesert ? "" : blank.assetTag,
      model: isGreenDesert ? "" : models[0] ?? "",
      serialNumber: "",
      operationalStatus: blank.operationalStatus,
      purchaseDate: blank.purchaseDate,
      description: "",
      notes: "",
      streamPath: "",
      assignedClientId: null,
      assignedToUserId: blank.assignedToUserId,
      firmwareVersion: blank.firmwareVersion,
      insuranceExpiry: "",
      lastMaintenanceDate: "",
      nextMaintenanceDue: "",
      controlSource: blank.controlSource,
      totalFlightHours: 0,
      storageUsedGb: 0,
      imei: "",
      purchaseCostUsd: "",
      vendorPurchasedFrom: "",
      vendorInvoiceNumber: "",
    });
  }

  async function submitAddAsset() {
    if (!addForm) return;
    if (addForm.business === "wolf" && !addForm.wolfAssetType) {
      setAddFormError("Select a WOLF Asset Type (Internal or Client).");
      return;
    }
    if (addForm.business === "wolf" && addForm.wolfAssetType === "client" && !addForm.assignedClientId) {
      setAddFormError("Select a client name for this WOLF Client asset.");
      return;
    }
    if (isSmartphoneAddForm && addForm.business === "wolf" && !addForm.wolfAssetType) {
      setAddFormError("Select a WOLF Asset Type for this smartphone.");
      return;
    }
    const requestedTag = isSmartphoneAddForm ? smartphoneAddAssetTag : addForm.assetTag.trim();
    const duplicate = duplicateTagOwner(requestedTag);
    if (duplicate) {
      setAddFormError(`An asset with tag "${requestedTag}" already exists.`);
      return;
    }
    setSaving(true);
    setAddFormError("");
    try {
      const next = createBlankAsset(
        displayCategories,
        locations,
        addForm.category,
        addForm.location || (isGreenDesert ? "" : undefined),
      );
      next.business = addForm.business;
      next.wolfAssetType = addForm.business === "wolf" ? addForm.wolfAssetType || null : null;
      next.assetTag = isSmartphoneAddForm
        ? smartphoneAddAssetTag
        : addForm.assetTag.trim() || next.assetTag;
      next.model = addForm.model;
      next.serialNumber = addForm.serialNumber;
      next.operationalStatus = addForm.operationalStatus;
      next.purchaseDate = addForm.purchaseDate;
      next.description = addForm.description;
      next.notes = addForm.notes;
      next.streamPath = isCameraAddForm ? addForm.streamPath.trim() : "";
      next.assignedClientId =
        addForm.business === "wolf" && addForm.wolfAssetType === "client"
          ? addForm.assignedClientId
          : addForm.assignedClientId;
      next.assignedToUserId = isSmartphoneAddForm ? null : addForm.assignedToUserId;
      next.firmwareVersion = addForm.firmwareVersion;
      next.insuranceExpiry = addForm.insuranceExpiry;
      next.lastMaintenanceDate = isSmartphoneAddForm ? "" : addForm.lastMaintenanceDate;
      next.nextMaintenanceDue = isSmartphoneAddForm ? "" : addForm.nextMaintenanceDue;
      if (isSmartphoneAddForm) {
        next.imei = addForm.imei.trim();
        next.purchaseCostUsd =
          addForm.purchaseCostUsd.trim() === ""
            ? null
            : Number(addForm.purchaseCostUsd);
        next.vendorPurchasedFrom = addForm.vendorPurchasedFrom.trim();
        next.vendorInvoiceNumber = addForm.vendorInvoiceNumber.trim();
        next.notes = "";
        next.assignedClientId =
          addForm.business === "wolf" && addForm.wolfAssetType === "client"
            ? addForm.assignedClientId
            : null;
      }
      next.controlSource = addForm.controlSource;
      next.totalFlightHours = addForm.totalFlightHours;
      next.storageUsedGb = addForm.storageUsedGb;
      next.location = addForm.location;
      next.category = normalizeAssetCategoryLabel(addForm.category);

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
    if (patch.assetTag !== undefined) {
      const tag = patch.assetTag.trim();
      if (!tag) {
        setAssetError("Asset tag is required.");
        return;
      }
      const duplicate = duplicateTagOwner(tag, selectedAsset.id);
      if (duplicate) {
        setAssetError(`An asset with tag "${tag}" already exists.`);
        return;
      }
    }
    setAssetError("");
    let next: ManagedAsset = { ...selectedAsset, ...patch };
    if (patch.business === "unit311") {
      next.wolfAssetType = null;
    }
    if (patch.location && patch.location !== selectedAsset.location) {
      next.assignedToUserId = getOwnerUserIdForRegion(patch.location);
    }
    if (patch.category && patch.category !== selectedAsset.category) {
      const models = getModelsForCategory(patch.category);
      next.category = normalizeAssetCategoryLabel(patch.category);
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

  function requestDeleteAsset(asset: ManagedAsset) {
    setAssetError("");
    setDeleteError("");
    setDeleteTarget(asset);
  }

  async function confirmDeleteAsset() {
    if (!deleteTarget || !onAssetDelete || saving) return;
    setSaving(true);
    setDeleteError("");
    try {
      await onAssetDelete(deleteTarget.id);
      const remaining = assets.filter((asset) => asset.id !== deleteTarget.id);
      onAssetsChange(remaining);
      if (selectedAssetId === deleteTarget.id) {
        onSelectAsset(remaining[0]?.id ?? "");
      }
      setDeleteTarget(null);
      closeDetail();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Failed to delete asset.");
    } finally {
      setSaving(false);
    }
  }

  const clientOptions = clients.map((client) => ({
    value: client.id,
    label: client.companyName,
  }));

  const wolfClientOptions = useMemo(() => {
    const sorted = [...clients]
      .filter((client) => client.clientType === "wolf")
      .sort((a, b) => {
        const aActive = a.accountStatus === "Active" ? 0 : 1;
        const bActive = b.accountStatus === "Active" ? 0 : 1;
        return aActive - bActive || a.companyName.localeCompare(b.companyName);
      });
    const seen = new Set<string>();
    return sorted
      .filter((client) => {
        const key = client.companyName.trim().toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((client) => ({ value: client.id, label: client.companyName }));
  }, [clients]);

  const userOptions = users.map((user) => ({
    value: user.id,
    label: `${user.fullName} · ${user.region}`,
  }));

  function ownerLabel(userId: string | null) {
    if (!userId) return "Unassigned";
    const user = users.find((entry) => entry.id === userId);
    return user ? user.fullName : "Unassigned";
  }

  const showDroneFields = addForm
    ? isAircraftAsset({ category: addForm.category } as ManagedAsset)
    : false;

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
            {displayCategories.map((category) => (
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
          {assetError ? <p className="mt-2 text-xs text-amber-200">{assetError}</p> : null}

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
                    <div className="flex items-stretch gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectAsset(normalized.id);
                          openDetail();
                        }}
                        className={cn(
                          "min-w-0 flex-1 rounded-xl border px-4 py-3 text-left transition-colors",
                          selected
                            ? "border-sky-400/40 bg-sky-500/10 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.15)]"
                            : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]",
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-mono text-sm font-semibold text-white">
                              {normalized.assetTag}
                            </p>
                            <p className="mt-1 text-xs text-white/45">
                              {normalizeAssetCategoryLabel(normalized.category)} · {normalized.location}
                            </p>
                            <p className="mt-0.5 text-[11px] text-white/35">
                              {normalized.model} · {clientName}
                            </p>
                            <p className="mt-0.5 text-[11px] text-white/35">Assigned to {assignedTo}</p>
                            <p className="mt-0.5 text-[11px] text-sky-300/70">
                              {ownershipBadge(normalized, clients)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em]",
                              assetStatusClass(normalized.operationalStatus),
                            )}
                          >
                            {normalized.operationalStatus}
                          </span>
                        </div>
                      </button>
                      <div className="flex w-9 shrink-0 flex-col justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectAsset(normalized.id);
                            openDetail();
                          }}
                          aria-label={`Edit ${normalized.assetTag}`}
                          title="Edit asset"
                          className="inline-flex h-7 w-9 items-center justify-center rounded-lg border border-white/10 text-white/55 transition-colors hover:border-sky-400/50 hover:bg-sky-500/10 hover:text-sky-300"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDeleteAsset(normalized)}
                          aria-label={`Delete ${normalized.assetTag}`}
                          title="Delete asset"
                          className="inline-flex h-7 w-9 items-center justify-center rounded-lg border border-white/10 text-white/55 transition-colors hover:border-rose-400/50 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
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
                  {normalizeAssetCategoryLabel(selectedAsset.category)}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  {selectedAsset.assetTag || "New Asset"}
                </h2>
                <p className="mt-1 text-sm text-white/50">
                  Purchased {formatAssetDate(selectedAsset.purchaseDate)} · {selectedAsset.location}
                </p>
                <p className="mt-1 text-xs text-sky-300/80">
                  {ownershipBadge(selectedAsset, clients)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]",
                    assetStatusClass(selectedAsset.operationalStatus),
                  )}
                >
                  {selectedAsset.operationalStatus}
                </span>
                {onAssetDelete ? (
                  <button
                    type="button"
                    onClick={() => requestDeleteAsset(selectedAsset)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/10 px-2.5 text-[11px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                ) : null}
              </div>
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
              {(selectedAsset.business ?? "unit311") === "wolf" &&
              selectedAsset.wolfAssetType === "client" ? (
                <div>
                  <FieldLabel>Client Name</FieldLabel>
                  <select
                    className={inputClassName()}
                    aria-label="Client Name"
                    value={selectedAsset.assignedClientId ?? ""}
                    onChange={(event) =>
                      patchSelected({ assignedClientId: event.target.value || null })
                    }
                  >
                    <option value="">Select client…</option>
                    {wolfClientOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {wolfClientOptions.length === 0 ? (
                    <p className="mt-1 text-xs text-white/45">
                      No WOLF clients in the directory yet. Add a client with classification WOLF
                      under Clients, or refresh this page.
                    </p>
                  ) : null}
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
                  value={normalizeAssetCategoryLabel(selectedAsset.category)}
                  onChange={(event) => patchSelected({ category: event.target.value })}
                >
                  {displayCategories.map((category) => (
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
                {isCameraAsset(selectedAsset) ? (
                  <>
                    <input
                      className={inputClassName()}
                      list="camera-model-suggestions"
                      value={selectedAsset.model}
                      onChange={(event) => patchSelected({ model: event.target.value })}
                      aria-label="Model"
                      placeholder="Type or pick a model…"
                    />
                    <datalist id="camera-model-suggestions">
                      {modelOptions.map((option) => (
                        <option key={option} value={option} />
                      ))}
                    </datalist>
                  </>
                ) : (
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
                )}
              </div>
              {isCameraAsset(selectedAsset) ? (
                <div className="sm:col-span-2">
                  <FieldLabel>Live Stream Path</FieldLabel>
                  <input
                    className={inputClassName()}
                    value={selectedAsset.streamPath ?? ""}
                    onChange={(event) => patchSelected({ streamPath: event.target.value })}
                    aria-label="Live Stream Path"
                    placeholder="live/client-camera"
                  />
                  <p className="mt-1 text-[10px] text-white/40">
                    MediaMTX path published by the camera. Required for the client&apos;s Fixed
                    Cameras page.
                  </p>
                </div>
              ) : null}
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
              {(selectedAsset.business ?? "unit311") !== "wolf" ||
              selectedAsset.wolfAssetType !== "client" ? (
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
              ) : null}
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
                <FieldLabel>Description</FieldLabel>
                <textarea
                  rows={2}
                  className={cn(inputClassName(), "resize-y")}
                  value={selectedAsset.description ?? ""}
                  onChange={(event) => patchSelected({ description: event.target.value })}
                />
              </div>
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

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b1524] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-white">Delete asset?</h2>
                <p className="mt-1 text-xs text-white/50">
                  This permanently removes the asset from the registry.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={saving}
                aria-label="Close delete dialog"
                className="rounded-lg p-1 text-white/45 hover:bg-white/5 hover:text-white disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-sm text-white">
              {deleteTarget.assetTag}
            </p>
            {deleteError ? <p className="mt-2 text-xs text-rose-300">{deleteError}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={saving}
                className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteAsset()}
                disabled={saving}
                className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
              >
                {saving ? "Deleting…" : "Delete asset"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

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
                    assignedClientId:
                      business === "unit311" ? addForm.assignedClientId : addForm.assignedClientId,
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
                    const wolfAssetType = wolfTypeValueFromLabel(event.target.value) ?? "";
                    setAddForm({
                      ...addForm,
                      wolfAssetType,
                      assignedClientId:
                        wolfAssetType === "client" ? addForm.assignedClientId : null,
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
            {addForm.business === "wolf" && addForm.wolfAssetType === "client" ? (
              <div className="sm:col-span-2">
                <FieldLabel>Client Name</FieldLabel>
                <select
                  className={inputClassName()}
                  value={addForm.assignedClientId ?? ""}
                  onChange={(event) =>
                    setAddForm({ ...addForm, assignedClientId: event.target.value || null })
                  }
                  aria-label="Client Name"
                >
                  <option value="">Select client…</option>
                  {wolfClientOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {wolfClientOptions.length === 0 ? (
                  <p className="mt-1 text-xs text-white/45">
                    No WOLF clients loaded. Open Clients to add one (type WOLF), or refresh this page.
                  </p>
                ) : null}
              </div>
            ) : null}

            <EditableSelectField
              label="Category"
              ariaLabel="New asset category"
              value={addForm.category}
              options={displayCategories}
              onChange={(category) => {
                const models = getModelsForCategory(category);
                const smartphone = isSmartphoneAsset({ category });
                const previousAutoTag = assetTagFor(
                  addForm.category,
                  addForm.location,
                  existingAssetTags,
                );
                const keepCustomTag =
                  addForm.assetTag.trim() !== "" && addForm.assetTag !== previousAutoTag;
                setAddForm({
                  ...addForm,
                  category,
                  assetTag:
                    keepCustomTag || isGreenDesert
                      ? addForm.assetTag
                      : assetTagFor(category, addForm.location, existingAssetTags),
                  model: models.includes(addForm.model) ? addForm.model : models[0] ?? "",
                  operationalStatus: smartphone
                    ? "Purchased, Not Received"
                    : addForm.operationalStatus,
                  firmwareVersion: smartphone ? "" : addForm.firmwareVersion,
                  assignedToUserId: smartphone ? null : addForm.assignedToUserId,
                  imei: smartphone ? addForm.imei : "",
                  purchaseCostUsd: smartphone ? addForm.purchaseCostUsd : "",
                  vendorPurchasedFrom: smartphone ? addForm.vendorPurchasedFrom : "",
                  vendorInvoiceNumber: smartphone ? addForm.vendorInvoiceNumber : "",
                });
              }}
              onAdd={(name) => {
                const ok = upsertListValue("category", name);
                if (ok) {
                  setAddForm((current) =>
                    current
                      ? {
                          ...current,
                          category: normalizeAssetCategoryLabel(name),
                          assetTag: isGreenDesert
                            ? current.assetTag
                            : assetTagFor(
                                normalizeAssetCategoryLabel(name),
                                current.location,
                                existingAssetTags,
                              ),
                          model: getModelsForCategory(name)[0] ?? "",
                        }
                      : current,
                  );
                }
                return ok;
              }}
              onRename={(from, to) => {
                const ok = renameListValue("category", from, to);
                if (ok) {
                  setAddForm((current) =>
                    current && current.category === from
                      ? {
                          ...current,
                          category: normalizeAssetCategoryLabel(to),
                          assetTag: isGreenDesert
                            ? current.assetTag
                            : assetTagFor(
                                normalizeAssetCategoryLabel(to),
                                current.location,
                                existingAssetTags,
                              ),
                        }
                      : current,
                  );
                }
                return ok;
              }}
            />

            <EditableSelectField
              label="Location"
              ariaLabel="New asset location"
              value={addForm.location}
              options={locations}
              onChange={(location) => {
                const previousAutoTag = assetTagFor(
                  addForm.category,
                  addForm.location,
                  existingAssetTags,
                );
                const keepCustomTag =
                  addForm.assetTag.trim() !== "" && addForm.assetTag !== previousAutoTag;
                setAddForm({
                  ...addForm,
                  location,
                  assetTag:
                    keepCustomTag || isGreenDesert
                      ? addForm.assetTag
                      : assetTagFor(addForm.category, location, existingAssetTags),
                  assignedToUserId: getOwnerUserIdForRegion(location),
                });
              }}
              onAdd={(name) => {
                const ok = upsertListValue("location", name);
                if (ok) {
                  setAddForm((current) =>
                    current
                      ? {
                          ...current,
                          location: name.trim(),
                          assetTag: isGreenDesert
                            ? current.assetTag
                            : assetTagFor(current.category, name.trim(), existingAssetTags),
                          assignedToUserId: getOwnerUserIdForRegion(name.trim()),
                        }
                      : current,
                  );
                }
                return ok;
              }}
              onRename={(from, to) => {
                const ok = renameListValue("location", from, to);
                if (ok) {
                  setAddForm((current) =>
                    current && current.location === from
                      ? {
                          ...current,
                          location: to.trim(),
                          assetTag: isGreenDesert
                            ? current.assetTag
                            : assetTagFor(current.category, to.trim(), existingAssetTags),
                          assignedToUserId: getOwnerUserIdForRegion(to.trim()),
                        }
                      : current,
                  );
                }
                return ok;
              }}
            />

            <div>
              <FieldLabel>Asset Tag</FieldLabel>
              <input
                className={cn(inputClassName(), isSmartphoneAddForm && "text-white/70")}
                value={isSmartphoneAddForm ? smartphoneAddAssetTag : addForm.assetTag}
                onChange={(event) => setAddForm({ ...addForm, assetTag: event.target.value })}
                readOnly={isSmartphoneAddForm}
                aria-label="Asset Tag"
              />
              {isSmartphoneAddForm ? (
                <p className="mt-1 text-[10px] text-white/40">
                  Auto-generated from business, WOLF type, client, and location.
                </p>
              ) : (
                <p className="mt-1 text-[10px] text-white/40">
                  Auto-generated from category and location. Type here to override it.
                </p>
              )}
            </div>
            <div>
              <FieldLabel>Model</FieldLabel>
              {isSmartphoneAddForm || isCameraAddForm ? (
                <>
                  <input
                    className={inputClassName()}
                    list="asset-model-suggestions"
                    value={addForm.model}
                    onChange={(event) => setAddForm({ ...addForm, model: event.target.value })}
                    aria-label="Model"
                    placeholder="Type or pick a model…"
                  />
                  <datalist id="asset-model-suggestions">
                    {addModelOptions.map((option) => (
                      <option key={option} value={option} />
                    ))}
                  </datalist>
                </>
              ) : (
                <select
                  className={inputClassName()}
                  value={addForm.model}
                  onChange={(event) => setAddForm({ ...addForm, model: event.target.value })}
                  aria-label="Model"
                >
                  {addModelOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                  {!addModelOptions.includes(addForm.model) && addForm.model ? (
                    <option value={addForm.model}>{addForm.model}</option>
                  ) : null}
                </select>
              )}
            </div>
            {isCameraAddForm ? (
              <div className="sm:col-span-2">
                <FieldLabel>Live Stream Path</FieldLabel>
                <input
                  className={inputClassName()}
                  value={addForm.streamPath}
                  onChange={(event) => setAddForm({ ...addForm, streamPath: event.target.value })}
                  aria-label="Live Stream Path"
                  placeholder="live/client-camera"
                />
                <p className="mt-1 text-[10px] text-white/40">
                  MediaMTX path published by the camera. Required for the client&apos;s Fixed Cameras
                  page.
                </p>
              </div>
            ) : null}
            <div>
              <FieldLabel>Serial Number</FieldLabel>
              <input
                className={inputClassName()}
                value={addForm.serialNumber}
                onChange={(event) => setAddForm({ ...addForm, serialNumber: event.target.value })}
                aria-label="Serial Number"
              />
            </div>
            {isSmartphoneAddForm ? (
              <div>
                <FieldLabel>IMEI Number</FieldLabel>
                <input
                  className={inputClassName()}
                  value={addForm.imei}
                  onChange={(event) => setAddForm({ ...addForm, imei: event.target.value })}
                  aria-label="IMEI Number"
                  inputMode="numeric"
                  placeholder="15-digit IMEI"
                />
              </div>
            ) : null}
            <div>
              <FieldLabel>Operational Status</FieldLabel>
              <select
                className={inputClassName()}
                value={addForm.operationalStatus}
                onChange={(event) =>
                  setAddForm({
                    ...addForm,
                    operationalStatus: event.target.value as ManagedAsset["operationalStatus"],
                  })
                }
                aria-label="Operational Status"
              >
                {(isSmartphoneAddForm
                  ? SMARTPHONE_OPERATIONAL_STATUS_OPTIONS
                  : ASSET_STATUS_OPTIONS
                ).map((option) => (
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
                value={addForm.purchaseDate}
                onChange={(event) => setAddForm({ ...addForm, purchaseDate: event.target.value })}
                aria-label="Purchase Date"
              />
            </div>
            {isSmartphoneAddForm ? (
              <>
                <div>
                  <FieldLabel>Purchase Cost (USD)</FieldLabel>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={inputClassName()}
                    value={addForm.purchaseCostUsd}
                    onChange={(event) =>
                      setAddForm({ ...addForm, purchaseCostUsd: event.target.value })
                    }
                    aria-label="Purchase Cost (USD)"
                  />
                </div>
                <div>
                  <FieldLabel>Vendor Purchased From</FieldLabel>
                  <input
                    className={inputClassName()}
                    value={addForm.vendorPurchasedFrom}
                    onChange={(event) =>
                      setAddForm({ ...addForm, vendorPurchasedFrom: event.target.value })
                    }
                    aria-label="Vendor Purchased From"
                  />
                </div>
                <div>
                  <FieldLabel>Vendor Invoice Number</FieldLabel>
                  <input
                    className={inputClassName()}
                    value={addForm.vendorInvoiceNumber}
                    onChange={(event) =>
                      setAddForm({ ...addForm, vendorInvoiceNumber: event.target.value })
                    }
                    aria-label="Vendor Invoice Number"
                  />
                </div>
              </>
            ) : null}
            <div>
              <FieldLabel>{isSmartphoneAddForm ? "Android Version" : "Firmware Version"}</FieldLabel>
              {isSmartphoneAddForm ? (
                <input
                  className={inputClassName()}
                  value={addForm.firmwareVersion}
                  onChange={(event) => setAddForm({ ...addForm, firmwareVersion: event.target.value })}
                  aria-label="Android Version"
                  placeholder="e.g. Android 14"
                />
              ) : (
                <select
                  className={inputClassName()}
                  value={addForm.firmwareVersion}
                  onChange={(event) => setAddForm({ ...addForm, firmwareVersion: event.target.value })}
                  aria-label="Firmware Version"
                >
                  {FIRMWARE_VERSION_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {!isSmartphoneAddForm ? (
              <div>
                <FieldLabel>Assigned To</FieldLabel>
                <select
                  className={inputClassName()}
                  value={addForm.assignedToUserId ?? ""}
                  onChange={(event) =>
                    setAddForm({ ...addForm, assignedToUserId: event.target.value || null })
                  }
                  aria-label="Assigned To"
                >
                  <option value="">Unassigned</option>
                  {userOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            {!isSmartphoneAddForm &&
            (addForm.business !== "wolf" || addForm.wolfAssetType !== "client") ? (
              <div>
                <FieldLabel>Assigned Client</FieldLabel>
                <select
                  className={inputClassName()}
                  value={addForm.assignedClientId ?? ""}
                  onChange={(event) =>
                    setAddForm({ ...addForm, assignedClientId: event.target.value || null })
                  }
                  aria-label="Assigned Client"
                >
                  <option value="">Unassigned</option>
                  {clientOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div>
              <FieldLabel>
                {isSmartphoneAddForm ? "Warranty Expiry Date" : "Insurance Expiry"}
              </FieldLabel>
              <input
                type="date"
                className={inputClassName()}
                value={addForm.insuranceExpiry}
                onChange={(event) => setAddForm({ ...addForm, insuranceExpiry: event.target.value })}
                aria-label={isSmartphoneAddForm ? "Warranty Expiry Date" : "Insurance Expiry"}
              />
            </div>
            {!isSmartphoneAddForm ? (
              <>
                <div>
                  <FieldLabel>Last Maintenance</FieldLabel>
                  <input
                    type="date"
                    className={inputClassName()}
                    value={addForm.lastMaintenanceDate}
                    onChange={(event) =>
                      setAddForm({ ...addForm, lastMaintenanceDate: event.target.value })
                    }
                    aria-label="Last Maintenance"
                  />
                </div>
                <div>
                  <FieldLabel>Next Maintenance Due</FieldLabel>
                  <input
                    type="date"
                    className={inputClassName()}
                    value={addForm.nextMaintenanceDue}
                    onChange={(event) =>
                      setAddForm({ ...addForm, nextMaintenanceDue: event.target.value })
                    }
                    aria-label="Next Maintenance Due"
                  />
                </div>
              </>
            ) : null}
            {showDroneFields ? (
              <>
                <div>
                  <FieldLabel>Control Source</FieldLabel>
                  <select
                    className={inputClassName()}
                    value={addForm.controlSource}
                    onChange={(event) =>
                      setAddForm({
                        ...addForm,
                        controlSource: event.target.value as ManagedAsset["controlSource"],
                      })
                    }
                    aria-label="Control Source"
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
                    value={addForm.totalFlightHours}
                    onChange={(event) =>
                      setAddForm({
                        ...addForm,
                        totalFlightHours: Number(event.target.value) || 0,
                      })
                    }
                    aria-label="Total Flight Hours"
                  />
                </div>
                <div>
                  <FieldLabel>Storage Used (GB)</FieldLabel>
                  <input
                    type="number"
                    min={0}
                    className={inputClassName()}
                    value={addForm.storageUsedGb}
                    onChange={(event) =>
                      setAddForm({
                        ...addForm,
                        storageUsedGb: Number(event.target.value) || 0,
                      })
                    }
                    aria-label="Storage Used (GB)"
                  />
                </div>
              </>
            ) : null}
            <div className="sm:col-span-2">
              <FieldLabel>Description</FieldLabel>
              <textarea
                rows={2}
                className={cn(inputClassName(), "resize-y")}
                value={addForm.description}
                onChange={(event) => setAddForm({ ...addForm, description: event.target.value })}
                aria-label="Description"
                placeholder="Purpose, configuration, or deployment notes…"
              />
            </div>
            {!isSmartphoneAddForm ? (
              <div className="sm:col-span-2">
                <FieldLabel>Notes</FieldLabel>
                <textarea
                  rows={2}
                  className={cn(inputClassName(), "resize-y")}
                  value={addForm.notes}
                  onChange={(event) => setAddForm({ ...addForm, notes: event.target.value })}
                  aria-label="Notes"
                />
              </div>
            ) : null}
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
