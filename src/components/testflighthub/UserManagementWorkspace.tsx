"use client";

import { useCallback, useEffect, useMemo, useRef, useState, startTransition } from "react";

import {
  USER_DEPARTMENT_OPTIONS,
  USER_ROLE_OPTIONS,
  USER_STATUS_OPTIONS,
  formatUserDepartments,
  formatUserHandle,
  formatUserRoles,
  primaryUserDepartment,
  primaryUserRole,
  userFieldsEqual,
  userStatusClass,
  type ManagedUser,
  type UserDepartment,
  type UserRole,
} from "@/lib/user-management-data";
import { cn } from "@/lib/utils";
import ResponsiveMasterDetail, { useMobileDetailPanel } from "@/components/ui/ResponsiveMasterDetail";
import { KeyRound, Loader2, Plus, Save, Shield, Trash2, X } from "lucide-react";
import AddUserAccessWizard from "./AddUserAccessWizard";
import { setCachedJson, PLATFORM_CACHE_KEYS, invalidateCachedJson } from "@/lib/platform-fetch-cache";
import { validatePlatformSignupPasswordConfirmation } from "@/lib/platform-password-validation";
import {
  defaultAllowedViewsForRoles,
  defaultHomeTilesForRoles,
} from "@/lib/access-presets";
import type { WolfProvisioningWorkspaceOption } from "@/lib/central-user-provisioning";

async function readApiJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) throw new Error(`Request failed (${response.status})`);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(response.ok ? "Invalid server response." : text.slice(0, 180));
  }
}

type UserManagementWorkspaceProps = {
  onUsersChange?: (users: ManagedUser[]) => void;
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

export default function UserManagementWorkspace({ onUsersChange }: UserManagementWorkspaceProps) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<ManagedUser | null>(null);
  const snapshottedIdRef = useRef<string | null>(null);
  const { showDetail, openDetail, closeDetail } = useMobileDetailPanel();
  const [wizardOpen, setWizardOpen] = useState<"create" | "edit" | null>(null);
  const [provisioningContextSupport, setProvisioningContextSupport] = useState<{
    supportsContextSelection: boolean;
    wolfWorkspaces: WolfProvisioningWorkspaceOption[];
  }>({ supportsContextSelection: false, wolfWorkspaces: [] });
  const [checkedUserIds, setCheckedUserIds] = useState<Set<string>>(() => new Set());
  const [actorUserId, setActorUserId] = useState<string | null>(null);

  const selectedUser = useMemo(
    () => users.find((user) => user.id === selectedUserId) ?? users[0] ?? null,
    [users, selectedUserId],
  );

  const isDirty = useMemo(() => {
    if (!selectedUser) return false;
    if (!savedSnapshot || savedSnapshot.id !== selectedUser.id) return true;
    return !userFieldsEqual(selectedUser, savedSnapshot);
  }, [selectedUser, savedSnapshot]);

  const syncUsers = useCallback(
    (nextUsers: ManagedUser[]) => {
      setUsers(nextUsers);
      onUsersChange?.(nextUsers);
    },
    [onUsersChange],
  );

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/users", { cache: "no-store" });
      const data = await readApiJson<{ users?: ManagedUser[]; error?: string }>(response);
      if (!response.ok) throw new Error(data.error ?? "Failed to load users");

      const nextUsers = data.users ?? [];
      syncUsers(nextUsers);
      setSelectedUserId((current) => {
        if (current && nextUsers.some((user) => user.id === current)) return current;
        return nextUsers[0]?.id ?? null;
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load users");
      syncUsers([]);
      setSelectedUserId(null);
    } finally {
      setLoading(false);
    }
  }, [syncUsers]);

  useEffect(() => {
    startTransition(() => {
      void loadUsers();
    });
  }, [loadUsers]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/auth/whoami", { cache: "no-store" });
        const data = await readApiJson<{ userId?: string }>(response);
        if (!cancelled && response.ok && data.userId) {
          setActorUserId(data.userId);
        }
      } catch {
        /* optional — bulk delete still uses server-side protection */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    startTransition(() => {
      if (!selectedUserId) {
        snapshottedIdRef.current = null;
        setSavedSnapshot(null);
        return;
      }
      if (snapshottedIdRef.current === selectedUserId) return;
      const user = users.find((item) => item.id === selectedUserId);
      if (user) {
        snapshottedIdRef.current = selectedUserId;
        setSavedSnapshot({ ...user });
        setShowPasswordForm(false);
        setNewPassword("");
        setConfirmPassword("");
        setPasswordMessage(null);
      }
    });
  }, [selectedUserId, users]);

  async function saveUser(user: ManagedUser) {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operatorLabel: user.operatorLabel,
          fullName: user.fullName,
          username: user.username,
          email: user.email,
          phone: user.phone,
          role: user.role,
          roles: user.roles,
          department: user.department,
          departments: user.departments,
          status: user.status,
          region: user.region,
          city: user.city,
          country: user.country,
          licenseId: user.licenseId,
          notes: user.notes,
          allowedViews: user.allowedViews,
          dashboardPrefs: user.dashboardPrefs,
        }),
      });

      const data = await readApiJson<{ user?: ManagedUser; error?: string }>(response);
      if (!response.ok || !data.user) throw new Error(data.error ?? "Failed to save user");

      syncUsers(users.map((item) => (item.id === data.user!.id ? data.user! : item)));
      snapshottedIdRef.current = data.user.id;
      setSavedSnapshot(data.user);
      setSaveMessage("User saved");
      setCachedJson(PLATFORM_CACHE_KEYS.users, { users: users.map((item) => (item.id === data.user!.id ? data.user! : item)) });
      return data.user;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save user");
    } finally {
      setBusy(false);
    }
  }

  function patchSelected(patch: Partial<ManagedUser>) {
    if (!selectedUser) return;
    const next = { ...selectedUser, ...patch };
    syncUsers(users.map((user) => (user.id === next.id ? next : user)));
    setSaveMessage(null);
  }

  async function handleSaveUser() {
    if (!selectedUser) return;
    setError(null);
    setSaveMessage(null);
    await saveUser(selectedUser);
  }

  async function handleAddUser() {
    try {
      const response = await fetch("/api/users/provisioning-context", { cache: "no-store" });
      const data = await readApiJson<{
        supportsContextSelection?: boolean;
        wolfWorkspaces?: WolfProvisioningWorkspaceOption[];
      }>(response);
      if (response.ok) {
        setProvisioningContextSupport({
          supportsContextSelection: Boolean(data.supportsContextSelection),
          wolfWorkspaces: data.wolfWorkspaces ?? [],
        });
      }
    } catch {
      setProvisioningContextSupport({ supportsContextSelection: false, wolfWorkspaces: [] });
    }
    setWizardOpen("create");
  }

  async function handleWizardSubmit(payload: {
    operatorLabel: string;
    fullName: string;
    username: string;
    email: string;
    phone: string;
    role: ManagedUser["role"];
    roles: ManagedUser["roles"];
    department: ManagedUser["department"];
    departments: ManagedUser["departments"];
    status: ManagedUser["status"];
    region: ManagedUser["region"];
    licenseId: string;
    notes: string;
    password?: string;
    allowedViews: NonNullable<ManagedUser["allowedViews"]>;
    dashboardPrefs: NonNullable<ManagedUser["dashboardPrefs"]>;
    provisioningContext?: "unit311central" | "wolf";
    targetWorkspaceId?: string | null;
  }) {
    setBusy(true);
    setError(null);
    setPasswordMessage(null);

    try {
      if (wizardOpen === "edit" && selectedUser) {
        const response = await fetch(`/api/users/${selectedUser.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await readApiJson<{ user?: ManagedUser; error?: string }>(response);
        if (!response.ok || !data.user) throw new Error(data.error ?? "Failed to save user");
        syncUsers(users.map((item) => (item.id === data.user!.id ? data.user! : item)));
        snapshottedIdRef.current = data.user.id;
        setSavedSnapshot(data.user);
        invalidateCachedJson(PLATFORM_CACHE_KEYS.whoami);
        setSaveMessage("Access updated");
        setWizardOpen(null);
        return;
      }

      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await readApiJson<{
        user?: ManagedUser;
        temporaryPassword?: string;
        error?: string;
      }>(response);
      if (!response.ok || !data.user) throw new Error(data.error ?? "Failed to create user");

      syncUsers([data.user, ...users]);
      setSelectedUserId(data.user.id);
      snapshottedIdRef.current = data.user.id;
      setSavedSnapshot(data.user);
      setSaveMessage("User created");
      if (data.temporaryPassword) {
        setPasswordMessage(`Temporary password: ${data.temporaryPassword}`);
      }
      setWizardOpen(null);
      openDetail();
    } catch (submitError) {
      throw submitError instanceof Error ? submitError : new Error("Failed to save user");
    } finally {
      setBusy(false);
    }
  }

  function openPasswordForm() {
    if (!selectedUser) return;
    setError(null);
    setPasswordMessage(null);
    setNewPassword("");
    setConfirmPassword("");
    setShowPasswordForm(true);
  }

  async function handleSetPassword() {
    if (!selectedUser) return;

    const passwordToSet = newPassword.trim();
    const confirmation = confirmPassword.trim();
    const validationError = validatePlatformSignupPasswordConfirmation(
      passwordToSet,
      confirmation,
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!window.confirm(`Set a new password for "${selectedUser.fullName}"?`)) {
      return;
    }

    setBusy(true);
    setError(null);
    setPasswordMessage(null);

    try {
      const response = await fetch(`/api/users/${selectedUser.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set-password",
          password: passwordToSet,
        }),
      });

      const data = await readApiJson<{ password?: string; error?: string }>(response);
      if (!response.ok || !data.password) {
        throw new Error(data.error ?? "Failed to set password");
      }

      setPasswordMessage("Password updated successfully.");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordForm(false);
    } catch (setPasswordError) {
      setError(setPasswordError instanceof Error ? setPasswordError.message : "Failed to set password");
    } finally {
      setBusy(false);
    }
  }

  function toggleUserChecked(userId: string, checked: boolean) {
    setCheckedUserIds((current) => {
      const next = new Set(current);
      if (checked) next.add(userId);
      else next.delete(userId);
      return next;
    });
  }

  async function handleBulkDeleteUsers() {
    const ids = [...checkedUserIds];
    if (ids.length === 0) return;

    const deletable = ids.filter((id) => id !== actorUserId);
    const skippedSelf = ids.length - deletable.length;

    if (deletable.length === 0) {
      setError("You cannot delete your own account from bulk delete.");
      return;
    }

    const label =
      deletable.length === 1
        ? `Delete 1 selected user?`
        : `Delete ${deletable.length} selected users?`;
    const detail =
      skippedSelf > 0
        ? `\n\nYour own account will be skipped (${skippedSelf}).`
        : "";
    if (!window.confirm(`${label}${detail}\n\nThis permanently removes workspace login access.`)) {
      return;
    }

    setBusy(true);
    setError(null);
    const failures: string[] = [];

    for (const id of deletable) {
      try {
        const response = await fetch(`/api/users/${id}`, { method: "DELETE" });
        const data = await readApiJson<{ error?: string }>(response);
        if (!response.ok) {
          failures.push(data.error ?? `Failed to delete user ${id}`);
        }
      } catch (deleteError) {
        failures.push(
          deleteError instanceof Error ? deleteError.message : `Failed to delete user ${id}`,
        );
      }
    }

    setCheckedUserIds(new Set());
    await loadUsers();

    if (failures.length) {
      setError(failures.slice(0, 3).join(" · "));
    } else {
      setSaveMessage(
        deletable.length === 1 ? "User deleted" : `${deletable.length} users deleted`,
      );
    }
    setBusy(false);
  }

  async function handleDeleteUser() {
    if (!selectedUser) return;
    if (!window.confirm(`Delete user "${selectedUser.fullName}"?`)) return;

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/users/${selectedUser.id}`, { method: "DELETE" });
      const data = await readApiJson<{ error?: string }>(response);
      if (!response.ok) throw new Error(data.error ?? "Failed to delete user");

      const remaining = users.filter((user) => user.id !== selectedUser.id);
      syncUsers(remaining);
      setSelectedUserId(remaining[0]?.id ?? null);
      setSaveMessage(null);
      if (remaining.length === 0) closeDetail();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Failed to delete user");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {wizardOpen && (
        <AddUserAccessWizard
          mode={wizardOpen}
          initial={wizardOpen === "edit" ? selectedUser : null}
          busy={busy}
          supportsContextSelection={
            wizardOpen === "create" && provisioningContextSupport.supportsContextSelection
          }
          wolfWorkspaces={provisioningContextSupport.wolfWorkspaces}
          onClose={() => setWizardOpen(null)}
          onSubmit={handleWizardSubmit}
        />
      )}

      {error && (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
          {error.includes("internal_operators") && (
            <span className="mt-2 block text-xs text-red-200/80">
              Run{" "}
              <span className="font-mono">supabase/migrations/019_create_internal_operators.sql</span>{" "}
              in Supabase.
            </span>
          )}
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-8 text-sm text-white/50">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading users…
        </div>
      ) : (
        <ResponsiveMasterDetail
          showDetail={showDetail && !!selectedUser}
          onBack={closeDetail}
          backLabel="Back to internal users"
          columnsClassName="xl:grid-cols-[minmax(280px,380px)_minmax(0,1fr)] xl:items-start"
          master={
            <section className="flex max-h-[min(78vh,720px)] flex-col rounded-2xl border border-white/15 bg-white/[0.04] p-4 shadow-[0_24px_64px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-white">Internal Users</h2>
                  <p className="mt-1 text-xs text-white/45">{users.length} internal accounts</p>
                  <p className="mt-1 text-[11px] text-white/40">
                    Platform login accounts for this workspace. HR Employees (25) is the authoritative people register; extra rows are workspace admin logins only.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleAddUser()}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/20 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add user
                </button>
              </div>

              {checkedUserIds.size > 0 ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2">
                  <p className="text-xs text-rose-100">
                    {checkedUserIds.size} selected
                    {actorUserId && checkedUserIds.has(actorUserId)
                      ? " (your account will be skipped)"
                      : ""}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleBulkDeleteUsers()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/30 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete selected
                  </button>
                </div>
              ) : null}

              <ul className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                {users.map((user) => {
                  const selected = user.id === selectedUser?.id;
                  const checked = checkedUserIds.has(user.id);

                  return (
                    <li key={user.id}>
                      <div
                        className={cn(
                          "flex w-full items-stretch gap-2 rounded-xl border transition-colors",
                          selected
                            ? "border-sky-400/40 bg-sky-500/10 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.15)]"
                            : "border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]",
                        )}
                      >
                        <label className="flex shrink-0 items-center px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => toggleUserChecked(user.id, event.target.checked)}
                            aria-label={`Select ${user.fullName} for bulk delete`}
                            className="h-4 w-4 rounded border-white/20 bg-[#0b1524] text-sky-500 focus:ring-sky-400/40"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUserId(user.id);
                            openDetail();
                          }}
                          className="min-w-0 flex-1 py-3.5 pr-4 text-left"
                        >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-300/80">
                              {user.operatorLabel}
                            </p>
                            <p className="mt-1 text-sm font-semibold leading-snug text-white">
                              {user.fullName}
                            </p>
                            <p className="mt-1 truncate text-[11px] text-white/45">
                              {formatUserRoles(user)} · {formatUserDepartments(user)}
                            </p>
                            <p className="mt-1 truncate font-mono text-xs text-white/45">
                              {formatUserHandle(user.username)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 self-start whitespace-nowrap rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em]",
                              userStatusClass(user.status),
                            )}
                          >
                            {user.status}
                          </span>
                        </div>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          }
          detail={
            selectedUser ? (
              <section className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 shadow-[0_24px_64px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#60a5fa]">
                      {selectedUser.operatorLabel}
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-white">{selectedUser.fullName}</h2>
                    <p className="mt-1 font-mono text-sm text-white/50">
                      {formatUserHandle(selectedUser.username)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]",
                        userStatusClass(selectedUser.status),
                      )}
                    >
                      {selectedUser.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleSaveUser()}
                      disabled={busy || !isDirty}
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizardOpen("edit")}
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/20 disabled:opacity-60"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      Access & dashboards
                    </button>
                    <button
                      type="button"
                      onClick={openPasswordForm}
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 disabled:opacity-60"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Reset password
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteUser()}
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/20 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {saveMessage && (
                  <p className="mt-4 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                    {saveMessage}
                  </p>
                )}

                {passwordMessage && (
                  <p className="mt-4 rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs font-mono text-amber-100">
                    {passwordMessage}
                  </p>
                )}

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel>Operator Label</FieldLabel>
                    <input
                      className={inputClassName()}
                      value={selectedUser.operatorLabel}
                      onChange={(event) => patchSelected({ operatorLabel: event.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel>Full Name</FieldLabel>
                    <input
                      className={inputClassName()}
                      value={selectedUser.fullName}
                      onChange={(event) => patchSelected({ fullName: event.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel>Username</FieldLabel>
                    <input
                      className={cn(inputClassName(), "font-mono")}
                      value={selectedUser.username}
                      onChange={(event) => patchSelected({ username: event.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel>Email</FieldLabel>
                    <input
                      type="email"
                      className={inputClassName()}
                      value={selectedUser.email}
                      onChange={(event) => patchSelected({ email: event.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel>Phone</FieldLabel>
                    <input
                      className={inputClassName()}
                      value={selectedUser.phone}
                      onChange={(event) => patchSelected({ phone: event.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>Access Roles</FieldLabel>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {USER_ROLE_OPTIONS.map((option) => {
                        const selected = (selectedUser.roles?.length
                          ? selectedUser.roles
                          : [selectedUser.role]
                        ).includes(option);
                        return (
                          <label
                            key={option}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors",
                              selected
                                ? "border-sky-400/40 bg-sky-500/15 text-sky-100"
                                : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20",
                            )}
                          >
                            <input
                              type="checkbox"
                              className="accent-sky-400"
                              checked={selected}
                              onChange={(event) => {
                                const current = selectedUser.roles?.length
                                  ? selectedUser.roles
                                  : [selectedUser.role];
                                let next: UserRole[];
                                if (event.target.checked) {
                                  if (option === "Admin") {
                                    next = [...USER_ROLE_OPTIONS];
                                    const allDepartments = [...USER_DEPARTMENT_OPTIONS];
                                    patchSelected({
                                      roles: next,
                                      role: "Admin",
                                      departments: allDepartments,
                                      department: primaryUserDepartment(allDepartments),
                                      allowedViews: defaultAllowedViewsForRoles(next, allDepartments),
                                      dashboardPrefs: {
                                        homeTiles: defaultHomeTilesForRoles(next, allDepartments),
                                      },
                                    });
                                    return;
                                  }
                                  next = [...new Set([...current, option])];
                                } else {
                                  next = current.filter((role) => role !== option);
                                  if (next.length === 0) next = [option];
                                }
                                const departments = selectedUser.departments?.length
                                  ? selectedUser.departments
                                  : [selectedUser.department ?? "Corporate"];
                                patchSelected({
                                  roles: next,
                                  role: primaryUserRole(next),
                                  allowedViews: defaultAllowedViewsForRoles(next, departments),
                                  dashboardPrefs: {
                                    homeTiles: defaultHomeTilesForRoles(next, departments),
                                  },
                                });
                              }}
                            />
                            {option}
                          </label>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-[11px] text-white/40">
                      Select one or more. Primary privilege: {selectedUser.role}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>Departments</FieldLabel>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {USER_DEPARTMENT_OPTIONS.map((option) => {
                        const selected = (selectedUser.departments?.length
                          ? selectedUser.departments
                          : [selectedUser.department ?? "Corporate"]
                        ).includes(option);
                        return (
                          <label
                            key={option}
                            className={cn(
                              "inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors",
                              selected
                                ? "border-sky-400/40 bg-sky-500/15 text-sky-100"
                                : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20",
                            )}
                          >
                            <input
                              type="checkbox"
                              className="accent-sky-400"
                              checked={selected}
                              onChange={(event) => {
                                const current = selectedUser.departments?.length
                                  ? selectedUser.departments
                                  : [selectedUser.department ?? "Corporate"];
                                let next: UserDepartment[];
                                if (event.target.checked) {
                                  next = [...new Set([...current, option])];
                                } else {
                                  next = current.filter((department) => department !== option);
                                  if (next.length === 0) next = [option];
                                }
                                patchSelected({
                                  departments: next,
                                  department: primaryUserDepartment(next),
                                });
                              }}
                            />
                            {option}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <FieldLabel>Location</FieldLabel>
                    <input
                      className={inputClassName()}
                      value={selectedUser.region}
                      onChange={(event) => patchSelected({ region: event.target.value })}
                      placeholder="e.g. Barcelona, Spain"
                    />
                  </div>
                  <div>
                    <FieldLabel>Status</FieldLabel>
                    <select
                      className={inputClassName()}
                      value={selectedUser.status}
                      onChange={(event) =>
                        patchSelected({ status: event.target.value as ManagedUser["status"] })
                      }
                    >
                      {USER_STATUS_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>Notes</FieldLabel>
                    <textarea
                      rows={3}
                      className={cn(inputClassName(), "resize-y")}
                      value={selectedUser.notes}
                      onChange={(event) => patchSelected({ notes: event.target.value })}
                    />
                  </div>
                  {showPasswordForm ? (
                    <div className="sm:col-span-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <FieldLabel>Reset password</FieldLabel>
                        <button
                          type="button"
                          onClick={() => {
                            setShowPasswordForm(false);
                            setNewPassword("");
                            setConfirmPassword("");
                            setError(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] text-white/50 hover:text-white"
                        >
                          <X className="h-3 w-3" />
                          Cancel
                        </button>
                      </div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div>
                          <FieldLabel>New password</FieldLabel>
                          <input
                            type="password"
                            autoComplete="new-password"
                            className={cn(inputClassName(), "font-mono")}
                            value={newPassword}
                            onChange={(event) => setNewPassword(event.target.value)}
                            placeholder="Min 6 chars, number + special"
                            disabled={busy}
                          />
                        </div>
                        <div>
                          <FieldLabel>Confirm password</FieldLabel>
                          <input
                            type="password"
                            autoComplete="new-password"
                            className={cn(inputClassName(), "font-mono")}
                            value={confirmPassword}
                            onChange={(event) => setConfirmPassword(event.target.value)}
                            placeholder="Re-enter password"
                            disabled={busy}
                          />
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleSetPassword()}
                          disabled={busy || !newPassword.trim() || !confirmPassword.trim()}
                          className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 px-4 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Set password
                        </button>
                        <p className="text-[11px] leading-relaxed text-white/40">
                          Min 6 characters, including at least one number and one special character.
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null
          }
        />
      )}
    </div>
  );
}
