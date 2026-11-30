"use client";

import Link from "next/link";
import { Loader2, Pencil, Plus, Shield, UserX } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { WolfGuardRecord } from "@/lib/wolf/guards-data";
import { cn } from "@/lib/utils";

const API_BASES = ["/api/wolf/guards", "/api/guard-smartphones/guards"] as const;

type GuardFormState = {
  fullName: string;
  guardCode: string;
  phone: string;
  email: string;
  nationalId: string;
  siteAssignment: string;
  shift: string;
  notes: string;
  phoneAssetId: string;
};

function emptyForm(): GuardFormState {
  return {
    fullName: "",
    guardCode: "",
    phone: "",
    email: "",
    nationalId: "",
    siteAssignment: "",
    shift: "",
    notes: "",
    phoneAssetId: "",
  };
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let lastError = "Request failed.";
  for (const base of API_BASES) {
    const response = await fetch(`${base}${path}`, { ...init, cache: "no-store" });
    const data = (await response.json()) as T & { error?: string };
    if (response.ok) return data;
    lastError = data.error ?? `HTTP ${response.status}`;
    if (response.status !== 404) break;
  }
  throw new Error(lastError);
}

function formFromGuard(guard: WolfGuardRecord): GuardFormState {
  return {
    fullName: guard.fullName,
    guardCode: guard.guardCode,
    phone: guard.phone,
    email: guard.email,
    nationalId: guard.nationalId,
    siteAssignment: guard.siteAssignment,
    shift: guard.shift,
    notes: guard.notes,
    phoneAssetId: guard.phoneAssetId ?? "",
  };
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">
      {children}
    </label>
  );
}

function inputClassName() {
  return "mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b1524] px-3 py-2 text-sm text-white outline-none focus:border-sky-400/50";
}

export default function WolfGuardDirectoryWorkspace() {
  const [guards, setGuards] = useState<WolfGuardRecord[] | null>(null);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "create" | "edit">("view");
  const [form, setForm] = useState<GuardFormState>(emptyForm);

  const selected = useMemo(
    () => guards?.find((entry) => entry.id === selectedId) ?? null,
    [guards, selectedId],
  );

  const loadGuards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ guards: WolfGuardRecord[] }>(
        includeInactive ? "?includeInactive=true" : "",
      );
      setGuards(data.guards);
      if (selectedId && !data.guards.some((entry) => entry.id === selectedId)) {
        setSelectedId(data.guards[0]?.id ?? null);
        setMode("view");
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load guards.");
      setGuards([]);
    } finally {
      setLoading(false);
    }
  }, [includeInactive, selectedId]);

  useEffect(() => {
    void loadGuards();
  }, [loadGuards]);

  function openCreate() {
    setMode("create");
    setForm(emptyForm());
    setSelectedId(null);
  }

  function openEdit(guard: WolfGuardRecord) {
    setMode("edit");
    setForm(formFromGuard(guard));
    setSelectedId(guard.id);
  }

  async function saveCreate() {
    setBusy(true);
    setError(null);
    try {
      const payload = {
        ...form,
        guardCode: form.guardCode.trim() || undefined,
        phoneAssetId: form.phoneAssetId.trim() || undefined,
      };
      const data = await apiFetch<{ guard: WolfGuardRecord }>("", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await loadGuards();
      setSelectedId(data.guard.id);
      setMode("view");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to create guard.");
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<{ guard: WolfGuardRecord }>(`/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          phoneAssetId: form.phoneAssetId.trim() || null,
        }),
      });
      await loadGuards();
      setSelectedId(data.guard.id);
      setMode("view");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to update guard.");
    } finally {
      setBusy(false);
    }
  }

  async function deactivateSelected() {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch<{ guard: WolfGuardRecord }>(`/${selectedId}/deactivate`, { method: "POST" });
      await loadGuards();
      setMode("view");
    } catch (deactivateError) {
      setError(deactivateError instanceof Error ? deactivateError.message : "Failed to deactivate.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-300/80">
            WOLF AI · Guard operations
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold text-white">
            <Shield className="h-6 w-6 text-emerald-300/90" aria-hidden />
            Guard Directory
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-white/55">
            Field guards for this workspace. Records stay in WOLF Cloud Postgres and are not login
            accounts on Unit311 Central.
          </p>
          <p className="mt-2 text-sm text-white/55">
            <Link
              href="/dashboard?view=wolf-phone-asset-registry"
              className="underline text-sky-200/90 hover:text-sky-100"
            >
              Phone Asset Registry
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/70">
            <input
              type="checkbox"
              className="accent-sky-400"
              checked={includeInactive}
              onChange={(event) => setIncludeInactive(event.target.checked)}
            />
            Show deactivated
          </label>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/25"
          >
            <Plus className="h-4 w-4" />
            Add guard
          </button>
        </div>
      </header>

      {error ? (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-xl border border-white/10">
          {loading ? (
            <p className="flex items-center gap-2 p-6 text-sm text-white/60">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading guards…
            </p>
          ) : !guards?.length ? (
            <p className="p-8 text-center text-sm text-white/60">No guards yet. Add the first guard.</p>
          ) : (
            <table className="w-full text-left text-sm text-white/90">
              <thead className="bg-white/5 text-xs uppercase tracking-wide text-white/50">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Site</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {guards.map((guard) => (
                  <tr
                    key={guard.id}
                    className={cn(
                      "cursor-pointer border-t border-white/10 hover:bg-white/[0.04]",
                      selectedId === guard.id && "bg-sky-500/10",
                    )}
                    onClick={() => {
                      setSelectedId(guard.id);
                      setMode("view");
                    }}
                  >
                    <td className="px-4 py-3 font-mono text-xs">{guard.guardCode}</td>
                    <td className="px-4 py-3">{guard.fullName}</td>
                    <td className="px-4 py-3 text-white/70">{guard.siteAssignment || "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium",
                          guard.status === "active"
                            ? "bg-emerald-500/15 text-emerald-200"
                            : "bg-white/10 text-white/50",
                        )}
                      >
                        {guard.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
          {mode === "create" || mode === "edit" ? (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-white">
                {mode === "create" ? "Add guard" : "Edit guard"}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FieldLabel>Full name</FieldLabel>
                  <input
                    className={inputClassName()}
                    value={form.fullName}
                    onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
                  />
                </div>
                <div>
                  <FieldLabel>Guard code</FieldLabel>
                  <input
                    className={cn(inputClassName(), "font-mono")}
                    value={form.guardCode}
                    onChange={(event) => setForm((current) => ({ ...current, guardCode: event.target.value }))}
                    placeholder="Auto (GRD-001)"
                  />
                </div>
                <div>
                  <FieldLabel>Shift</FieldLabel>
                  <input
                    className={inputClassName()}
                    value={form.shift}
                    onChange={(event) => setForm((current) => ({ ...current, shift: event.target.value }))}
                    placeholder="Day / night"
                  />
                </div>
                <div>
                  <FieldLabel>Phone</FieldLabel>
                  <input
                    className={inputClassName()}
                    value={form.phone}
                    onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                  />
                </div>
                <div>
                  <FieldLabel>Email (contact only)</FieldLabel>
                  <input
                    type="email"
                    className={inputClassName()}
                    value={form.email}
                    onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  />
                </div>
                <div>
                  <FieldLabel>ID / badge ref</FieldLabel>
                  <input
                    className={inputClassName()}
                    value={form.nationalId}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, nationalId: event.target.value }))
                    }
                  />
                </div>
                <div>
                  <FieldLabel>Site assignment</FieldLabel>
                  <input
                    className={inputClassName()}
                    value={form.siteAssignment}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, siteAssignment: event.target.value }))
                    }
                  />
                </div>
                <div>
                  <FieldLabel>Linked phone asset id</FieldLabel>
                  <input
                    className={cn(inputClassName(), "font-mono text-xs")}
                    value={form.phoneAssetId}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, phoneAssetId: event.target.value }))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel>Notes</FieldLabel>
                  <textarea
                    className={cn(inputClassName(), "min-h-[72px]")}
                    value={form.notes}
                    onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void (mode === "create" ? saveCreate() : saveEdit())}
                  className="rounded-xl border border-sky-400/40 bg-sky-500/15 px-4 py-2 text-sm font-semibold text-sky-100 disabled:opacity-60"
                >
                  {busy ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMode("view");
                    if (selected) setForm(formFromGuard(selected));
                  }}
                  className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white/70"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : selected ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-white/45">{selected.guardCode}</p>
                  <h2 className="text-lg font-semibold text-white">{selected.fullName}</h2>
                </div>
                {selected.status === "active" ? (
                  <button
                    type="button"
                    onClick={() => openEdit(selected)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-xs text-white/70 hover:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                ) : null}
              </div>
              <dl className="grid gap-2 text-sm">
                {[
                  ["Site", selected.siteAssignment || "—"],
                  ["Shift", selected.shift || "—"],
                  ["Phone", selected.phone || "—"],
                  ["Email", selected.email || "—"],
                  ["ID ref", selected.nationalId || "—"],
                  ["Phone asset", selected.phoneAssetId || "—"],
                  ["Status", selected.status],
                  ["Deactivated", selected.deactivatedAt ? new Date(selected.deactivatedAt).toLocaleString() : "—"],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 border-b border-white/5 py-1.5">
                    <dt className="text-white/45">{label}</dt>
                    <dd className="text-right text-white/85">{value}</dd>
                  </div>
                ))}
              </dl>
              {selected.notes ? (
                <p className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-sm text-white/70">
                  {selected.notes}
                </p>
              ) : null}
              {selected.status === "active" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void deactivateSelected()}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-100 disabled:opacity-60"
                >
                  <UserX className="h-4 w-4" />
                  Deactivate guard
                </button>
              ) : (
                <p className="text-xs text-white/45">
                  Deactivated records are kept for history. They cannot sign in and do not use
                  platform user accounts.
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-white/55">Select a guard from the list or add a new one.</p>
          )}
        </div>
      </div>
    </div>
  );
}
