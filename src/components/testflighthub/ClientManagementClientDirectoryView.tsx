"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, startTransition } from "react";

import type { ClientFinanceSummary } from "@/lib/accounting/client-finance";
import {
  CLIENT_CONTRACT_OPTIONS,
  CLIENT_COUNTRY_OPTIONS,
  CLIENT_INDUSTRY_OPTIONS,
  CLIENT_RECORD_COUNTRY_OPTIONS,
  CLIENT_STATUS_OPTIONS,
  clientTypeBadgeLabel,
  clientTypeClass,
  createNewClientDraft,
  assertWolfClientOperationalCapabilities,
  isClientType,
  normalizeWolfOperationalCapabilities,
  isNewClientDraftId,
  NEW_CLIENT_DRAFT_ID,
  clientCitiesForCountry,
  clientFieldsEqual,
  clientStatusClass,
  formatClientLocation,
  resolveClientLocation,
  type ClientAccountStatus,
  type ClientType,
  type ManagedClient,
} from "@/lib/client-management-data";
import {
  buildUpdateClientRequestBody,
  createClientFromDraftRequest,
} from "@/lib/client-create-from-draft";
import { centralLoginUrl } from "@/lib/app-domains";
import { ClientDirectoryBusinessContextSelector } from "@/components/testflighthub/client-directory/ClientDirectoryBusinessContextSelector";
import { ClientRecordEditableFields } from "@/components/testflighthub/client-directory/ClientRecordEditableFields";
import {
  clientsListApiPath,
  clientsPlatformCacheKey,
  type ClientDirectoryBusinessContext,
} from "@/lib/client-directory-business-context";
import { copyTextToClipboard } from "@/lib/clipboard";
import { clientLogoUrl } from "@/lib/support-email-html";
import { useInternalOperationsBasePath } from "./InternalOperationsBasePathContext";
import { getInternalNavHref } from "@/lib/internal-operations-data";
import { cn } from "@/lib/utils";
import {
  fetchCachedJson,
  invalidateCachedJson,
  peekCachedJson,
} from "@/lib/platform-fetch-cache";
import WorkspaceLoadingFallback from "@/components/testflighthub/WorkspaceLoadingFallback";
import { clientDirectoryRows } from "@/lib/business-central/workspace-dashboard-summary";
import { filterClientDirectoryDisplayRows } from "@/lib/client-directory-filter";
import { resolveAbhiMemberPortalAbsoluteUrl } from "@/lib/abhi/member-portal-routes";
import { resolveOnwardAirClientPortalAbsoluteUrl } from "@/lib/onwardair/client-portal-routes";
import { isBrowserAbhiSurface } from "@/lib/abhi-surface";
import { isBrowserOnwardAirSurface } from "@/lib/onwardair-surface";
import { isBrowserCorpCentreSurface } from "@/lib/corpcentre-surface";
import { isBrowserGreenDesertSurface } from "@/lib/greendesert-surface";
import { isBrowserWolfSentinelSurface } from "@/lib/wolf/wolf-sentinel";
import { GREENDESERT_CLIENT_COUNTRY_OPTIONS } from "@/lib/greendesert/greendesert-client-countries";
import {
  Archive,
  ArrowLeft,
  ExternalLink,
  Eye,
  FolderOpen,
  FolderPlus,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
} from "lucide-react";

async function readApiJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) throw new Error(`Request failed (${response.status})`);
  try {
    return JSON.parse(text) as T;
  } catch {
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("text/html") || /^\s*</.test(text)) {
      throw new Error(
        `API returned HTML instead of JSON (${response.status}${response.url ? ` ${response.url}` : ""}).`,
      );
    }
    throw new Error(response.ok ? "Invalid server response." : text.slice(0, 180));
  }
}

function ClientTypeBadge({ clientType }: { clientType: ClientType }) {
  return (
    <span
      className={cn(
        "ml-2 inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 align-middle text-[9px] font-semibold uppercase leading-none tracking-[0.1em]",
        clientTypeClass(clientType),
      )}
    >
      {clientTypeBadgeLabel(clientType)}
    </span>
  );
}

type ClientManagementWorkspaceProps = {
  onClientsChange?: (clients: ManagedClient[]) => void;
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

export default function ClientManagementClientDirectoryView({
  onClientsChange,
}: ClientManagementWorkspaceProps) {
  const basePath = useInternalOperationsBasePath();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [clients, setClients] = useState<ManagedClient[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<ManagedClient | null>(null);
  const [search, setSearch] = useState("");
  const [filterIndustry, setFilterIndustry] = useState("all");
  const [filterCountry, setFilterCountry] = useState("all");
  const [filterCity, setFilterCity] = useState("all");
  const [filterStatus, setFilterStatus] = useState<ClientAccountStatus | "all">("all");
  const [filterContract, setFilterContract] = useState("all");
  const [filterClientType, setFilterClientType] = useState<ClientType | "all">("all");
  const [filterBusinessContext, setFilterBusinessContext] =
    useState<ClientDirectoryBusinessContext>("all");
  const [clientTypeError, setClientTypeError] = useState<string | null>(null);
  const [wolfCapabilitiesError, setWolfCapabilitiesError] = useState<string | null>(null);
  const [isWolfSentinel, setIsWolfSentinel] = useState(false);
  const [detailClientId, setDetailClientId] = useState<string | null>(null);
  const [financeSummary, setFinanceSummary] = useState<ClientFinanceSummary | null>(null);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeError, setFinanceError] = useState<string | null>(null);
  const snapshottedIdRef = useRef<string | null>(null);
  const detailSectionRef = useRef<HTMLElement>(null);
  const detailTopRef = useRef<HTMLDivElement>(null);
  const pinDetailTopRef = useRef(false);
  const deepLinkedClientRef = useRef<string | null>(null);
  const createInFlightRef = useRef(false);
  const [newClientDraft, setNewClientDraft] = useState<ManagedClient | null>(null);
  const [companyNameError, setCompanyNameError] = useState<string | null>(null);
  const isCorpCentre =
    typeof window !== "undefined" ? isBrowserCorpCentreSurface() : false;
  const isAbhi = typeof window !== "undefined" ? isBrowserAbhiSurface() : false;
  const isOnwardAir = typeof window !== "undefined" ? isBrowserOnwardAirSurface() : false;
  const isGreenDesert = typeof window !== "undefined" ? isBrowserGreenDesertSurface() : false;
  const directoryClients = useMemo(() => clientDirectoryRows(clients), [clients]);

  const effectiveBusinessContext = useMemo<ClientDirectoryBusinessContext>(
    () => (isWolfSentinel ? "wolf" : filterBusinessContext),
    [filterBusinessContext, isWolfSentinel],
  );

  const clientsCacheKey = useMemo(
    () => clientsPlatformCacheKey(effectiveBusinessContext),
    [effectiveBusinessContext],
  );

  const clientsApiPath = useMemo(
    () => clientsListApiPath(effectiveBusinessContext),
    [effectiveBusinessContext],
  );

  useEffect(() => {
    setIsWolfSentinel(isBrowserWolfSentinelSurface());
  }, []);

  useEffect(() => {
    if (isWolfSentinel) {
      setFilterBusinessContext("wolf");
    }
  }, [isWolfSentinel]);

  const selectedClient = useMemo(() => {
    if (isNewClientDraftId(selectedClientId)) return newClientDraft;
    return clients.find((client) => client.id === selectedClientId) ?? null;
  }, [clients, newClientDraft, selectedClientId]);

  const detailClient = useMemo(() => {
    if (isNewClientDraftId(detailClientId)) return newClientDraft;
    return clients.find((client) => client.id === detailClientId) ?? null;
  }, [clients, detailClientId, newClientDraft]);

  const isDirty = useMemo(() => {
    if (!selectedClient) return false;
    if (isNewClientDraftId(selectedClient.id)) return true;
    if (!savedSnapshot || savedSnapshot.id !== selectedClient.id) return true;
    return !clientFieldsEqual(selectedClient, savedSnapshot);
  }, [selectedClient, savedSnapshot]);

  const filteredClients = useMemo(
    () =>
      filterClientDirectoryDisplayRows(clients, {
        search,
        industry: filterIndustry,
        country: filterCountry,
        city: filterCity,
        status: filterStatus,
        contract: filterContract,
        clientType: filterClientType,
        businessContext: effectiveBusinessContext,
      }),
    [
      clients,
      effectiveBusinessContext,
      filterClientType,
      filterContract,
      filterCountry,
      filterCity,
      filterIndustry,
      filterStatus,
      search,
    ],
  );

  const countryFilterOptions = useMemo(() => {
    const fromClients = new Set<string>();
    for (const client of clients) {
      const country = resolveClientLocation(client).country;
      if (country) fromClients.add(country);
    }
    const baseOptions = isGreenDesert ? GREENDESERT_CLIENT_COUNTRY_OPTIONS : CLIENT_COUNTRY_OPTIONS;
    for (const option of baseOptions) fromClients.add(option);
    return Array.from(fromClients).sort((a, b) => a.localeCompare(b));
  }, [clients, isGreenDesert]);

  const recordCountryOptions = useMemo(() => {
    if (isGreenDesert) return [...GREENDESERT_CLIENT_COUNTRY_OPTIONS];
    return CLIENT_RECORD_COUNTRY_OPTIONS;
  }, [isGreenDesert]);

  const cityFilterOptions = useMemo(() => {
    const cities = new Set<string>();
    for (const client of clients) {
      const location = resolveClientLocation(client);
      if (filterCountry !== "all" && location.country !== filterCountry) continue;
      if (location.city) cities.add(location.city);
    }
    if (filterCountry !== "all") {
      for (const city of clientCitiesForCountry(filterCountry)) cities.add(city);
    }
    return Array.from(cities).sort((a, b) => a.localeCompare(b));
  }, [clients, filterCountry]);

  const selectedLocation = useMemo(
    () => (selectedClient ? resolveClientLocation(selectedClient) : { country: "", city: "" }),
    [selectedClient],
  );

  const selectedCityOptions = useMemo(() => {
    const cities = new Set(clientCitiesForCountry(selectedLocation.country));
    if (selectedLocation.city) cities.add(selectedLocation.city);
    return Array.from(cities).sort((a, b) => a.localeCompare(b));
  }, [selectedLocation.country, selectedLocation.city]);

  function pinClientRecordTop() {
    const target = detailTopRef.current ?? detailSectionRef.current;
    if (!target) return;
    target.scrollIntoView({ behavior: "auto", block: "start", inline: "nearest" });
  }

  function syncClientIdToUrl(clientId: string | null) {
    const url = new URL(window.location.href);
    if (clientId) {
      url.searchParams.set("clientId", isNewClientDraftId(clientId) ? "new" : clientId);
    } else url.searchParams.delete("clientId");
    router.replace(`${url.pathname}?${url.searchParams.toString()}`, { scroll: false });
  }

  function backToDirectory() {
    setDetailClientId(null);
    setSelectedClientId(null);
    setNewClientDraft(null);
    setCompanyNameError(null);
    setClientTypeError(null);
    setWolfCapabilitiesError(null);
    snapshottedIdRef.current = null;
    setSavedSnapshot(null);
    syncClientIdToUrl(null);
  }

  function startNewClientDraft() {
    const draft = createNewClientDraft();
    if (isWolfSentinel) {
      draft.clientType = "wolf";
    }
    setNewClientDraft(draft);
    setCompanyNameError(null);
    setClientTypeError(null);
    setWolfCapabilitiesError(null);
    setSaveMessage(null);
    setError(null);
    setSelectedClientId(NEW_CLIENT_DRAFT_ID);
    setDetailClientId(NEW_CLIENT_DRAFT_ID);
    snapshottedIdRef.current = null;
    setSavedSnapshot(null);
    syncClientIdToUrl(NEW_CLIENT_DRAFT_ID);
    pinDetailTopRef.current = true;
    window.requestAnimationFrame(() => {
      const pane = detailSectionRef.current;
      if (pane) pane.scrollTop = 0;
      pinClientRecordTop();
    });
  }

  function openClient(clientId: string) {
    if (!isNewClientDraftId(clientId)) {
      setNewClientDraft(null);
      setCompanyNameError(null);
    }
    setSelectedClientId(clientId);
    setDetailClientId(clientId);
    syncClientIdToUrl(clientId);
    pinDetailTopRef.current = true;
    // Keep the detail pane at its top (list stays on the left — no page jump to a stacked form).
    window.requestAnimationFrame(() => {
      const pane = detailSectionRef.current;
      if (pane) pane.scrollTop = 0;
      pinClientRecordTop();
      window.setTimeout(() => {
        if (pane) pane.scrollTop = 0;
        if (pinDetailTopRef.current) pinClientRecordTop();
        pinDetailTopRef.current = false;
      }, 120);
    });
  }

  const syncClients = useCallback(
    (nextClients: ManagedClient[]) => {
      setClients(nextClients);
      onClientsChange?.(nextClients);
    },
    [onClientsChange],
  );

  const loadClients = useCallback(async () => {
    setError(null);

    // Paint instantly from shared shell cache (dashboard / other views often warm this).
    const cached = peekCachedJson<{ clients?: ManagedClient[] }>(clientsCacheKey);
    if (cached?.clients?.length) {
      syncClients(cached.clients);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      // Lounge tokens are minted on create / copy — do not block the directory load.
      const data = await fetchCachedJson<{ clients?: ManagedClient[] }>(
        clientsCacheKey,
        clientsApiPath,
        { ttlMs: 120_000, timeoutMs: 25_000 },
      );

      const nextClients = data.clients ?? [];
      syncClients(nextClients);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load clients");
      if (!cached?.clients?.length) {
        syncClients([]);
        setSelectedClientId(null);
        setDetailClientId(null);
      }
    } finally {
      setLoading(false);
    }
  }, [clientsApiPath, clientsCacheKey, syncClients]);

  useEffect(() => {
    startTransition(() => {
      void loadClients();
    });
  }, [loadClients]);

  useEffect(() => {
    const onClientsChanged = () => {
      invalidateCachedJson(/^platform:clients/);
      void loadClients();
    };
    window.addEventListener("unit311:clients-changed", onClientsChanged);
    return () => window.removeEventListener("unit311:clients-changed", onClientsChanged);
  }, [loadClients]);

  useEffect(() => {
    const deepLinkId = searchParams.get("clientId");
    if (!deepLinkId || loading) return;
    if (deepLinkId === "new") {
      if (deepLinkedClientRef.current === "new") return;
      deepLinkedClientRef.current = "new";
      startNewClientDraft();
      return;
    }
    if (clients.length === 0) return;
    if (deepLinkedClientRef.current === deepLinkId) return;
    if (!clients.some((client) => client.id === deepLinkId)) return;
    deepLinkedClientRef.current = deepLinkId;
    openClient(deepLinkId);
  }, [searchParams, loading, clients]);

  useEffect(() => {
    startTransition(() => {
      if (!selectedClientId) {
        snapshottedIdRef.current = null;
        setSavedSnapshot(null);
        return;
      }
      if (isNewClientDraftId(selectedClientId)) return;
      if (snapshottedIdRef.current === selectedClientId) return;
      const client = clients.find((item) => item.id === selectedClientId);
      if (client) {
        snapshottedIdRef.current = selectedClientId;
        setSavedSnapshot({ ...client });
      }
    });
  }, [selectedClientId, clients]);

  useEffect(() => {
    if (!selectedClient?.id || isNewClientDraftId(selectedClient.id)) {
      startTransition(() => {
        setFinanceSummary(null);
        setFinanceError(null);
        setFinanceLoading(false);
      });
      return;
    }

    const clientId = selectedClient.id;
    let cancelled = false;

    async function loadFinanceSummary() {
      setFinanceLoading(true);
      setFinanceError(null);
      setFinanceSummary(null);

      try {
        const response = await fetch(`/api/financials/clients/${encodeURIComponent(clientId)}/summary`, {
          cache: "no-store",
        });
        const data = await readApiJson<{ summary?: ClientFinanceSummary; error?: string }>(response);
        if (!response.ok || !data.summary) {
          throw new Error(data.error ?? "Failed to load finance summary");
        }
        if (!cancelled) setFinanceSummary(data.summary);
      } catch (loadError) {
        if (!cancelled) {
          setFinanceSummary(null);
          setFinanceError(
            loadError instanceof Error ? loadError.message : "Failed to load finance summary",
          );
        }
      } finally {
        if (!cancelled) {
          setFinanceLoading(false);
          // Finance block mount can scroll-anchor the page downward after Open.
          if (pinDetailTopRef.current && !isCorpCentre) {
            window.requestAnimationFrame(() => pinClientRecordTop());
          }
        }
      }
    }

    startTransition(() => {
      void loadFinanceSummary();
    });
    return () => {
      cancelled = true;
    };
  }, [selectedClient?.id, isCorpCentre]);

  function patchSelected(patch: Partial<ManagedClient>) {
    if (!selectedClient) return;
    const next = { ...selectedClient, ...patch };
    if ("clientType" in patch) setClientTypeError(null);
    if ("clientType" in patch || "wolfOperationalCapabilities" in patch) {
      setWolfCapabilitiesError(null);
    }
    if (isNewClientDraftId(next.id)) {
      setNewClientDraft(next);
      if ("companyName" in patch) setCompanyNameError(null);
      setSaveMessage(null);
      return;
    }
    syncClients(clients.map((client) => (client.id === next.id ? next : client)));
    setSaveMessage(null);
  }

  async function saveClient(client: ManagedClient) {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildUpdateClientRequestBody(client)),
      });

      const data = await readApiJson<{ client?: ManagedClient; error?: string }>(response);
      if (!response.ok || !data.client) throw new Error(data.error ?? "Failed to save client");

      invalidateCachedJson(/^platform:clients/);
      syncClients(clients.map((item) => (item.id === data.client!.id ? data.client! : item)));
      snapshottedIdRef.current = data.client.id;
      setSavedSnapshot(data.client);
      setSaveMessage("Client saved");
      window.dispatchEvent(new Event("unit311:clients-changed"));
      return data.client;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save client");
    } finally {
      setBusy(false);
    }
  }

  async function createClientFromDraft(draft: ManagedClient) {
    const companyName = draft.companyName.trim();
    if (!companyName) {
      setCompanyNameError("Company name is required.");
      return;
    }
    if (!isClientType(draft.clientType)) {
      setClientTypeError("Client type is required.");
      return;
    }
    setClientTypeError(null);
    try {
      assertWolfClientOperationalCapabilities(
        draft.clientType,
        normalizeWolfOperationalCapabilities(draft.wolfOperationalCapabilities ?? []),
      );
      setWolfCapabilitiesError(null);
    } catch (capError) {
      setWolfCapabilitiesError(
        capError instanceof Error ? capError.message : "Select at least one WOLF operational capability.",
      );
      return;
    }
    if (createInFlightRef.current) return;
    createInFlightRef.current = true;
    setBusy(true);
    setError(null);
    setSaveMessage(null);
    setCompanyNameError(null);

    try {
      const data = {
        client: await createClientFromDraftRequest(
          { ...draft, companyName },
          { requireClientType: true },
        ),
      };

      invalidateCachedJson(/^platform:clients/);
      setNewClientDraft(null);
      syncClients([data.client, ...clients]);
      snapshottedIdRef.current = data.client.id;
      setSavedSnapshot(data.client);
      setSaveMessage("Client created");
      deepLinkedClientRef.current = data.client.id;
      if (searchParams.get("salesOpportunityReturn") === "1") {
        router.replace(
          getInternalNavHref("sales-management", basePath, {
            tab: "opportunities",
            clientCreated: data.client!.id,
          }),
        );
        return;
      }
      openClient(data.client.id);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Failed to create client");
    } finally {
      createInFlightRef.current = false;
      setBusy(false);
    }
  }

  async function handleSaveClient() {
    if (!selectedClient) return;
    setError(null);
    setSaveMessage(null);
    if (isNewClientDraftId(selectedClient.id)) {
      await createClientFromDraft(selectedClient);
      return;
    }
    if (!isClientType(selectedClient.clientType)) {
      setClientTypeError("Client type is required.");
      return;
    }
    setClientTypeError(null);
    try {
      assertWolfClientOperationalCapabilities(
        selectedClient.clientType,
        normalizeWolfOperationalCapabilities(selectedClient.wolfOperationalCapabilities ?? []),
      );
      setWolfCapabilitiesError(null);
    } catch (capError) {
      setWolfCapabilitiesError(
        capError instanceof Error ? capError.message : "Select at least one WOLF operational capability.",
      );
      return;
    }
    await saveClient(selectedClient);
  }

  async function handleResetWorkspaceOnboarding() {
    if (!selectedClient) return;
    setBusy(true);
    setError(null);
    setSaveMessage(null);

    try {
      const response = await fetch(
        `/api/clients/${selectedClient.id}/reset-workspace-onboarding`,
        { method: "POST" },
      );
      const data = await readApiJson<{
        ok?: boolean;
        error?: string;
        message?: string;
        slug?: string;
      }>(response);
      if (!response.ok || !data.ok) {
        throw new Error(data.error ?? "Failed to reset workspace onboarding.");
      }
      setSaveMessage(
        data.message ??
          `Workspace onboarding reset${data.slug ? ` for ${data.slug}` : ""}. Next login opens the wizard.`,
      );
    } catch (resetError) {
      setError(
        resetError instanceof Error ? resetError.message : "Failed to reset workspace onboarding.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCopySupportLoungeLink() {
    if (!selectedClient) return;
    setBusy(true);
    setError(null);
    setSaveMessage(null);

    try {
      let url = selectedClient.supportLoungeUrl?.trim() || "";

      // Prefer the already-minted URL so clipboard can run in the same user gesture.
      if (!url) {
        const response = await fetch(`/api/clients/${selectedClient.id}/support-lounge`, {
          method: "POST",
        });
        const data = await readApiJson<{ url?: string; error?: string }>(response);
        if (!response.ok || !data.url) {
          throw new Error(data.error ?? "Failed to create support lounge link.");
        }
        url = data.url;
      }

      setClients((current) =>
        current.map((client) =>
          client.id === selectedClient.id ? { ...client, supportLoungeUrl: url } : client,
        ),
      );

      const copied = await copyTextToClipboard(url);
      setSaveMessage(
        copied
          ? `Support Lounge link copied: ${url}`
          : `Support Lounge link ready — copy from the URL below: ${url}`,
      );
    } catch (loungeError) {
      setError(
        loungeError instanceof Error ? loungeError.message : "Failed to create support lounge link.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleAddClient() {
    startNewClientDraft();
  }

  async function handleArchiveClient(client?: ManagedClient) {
    const target = client ?? selectedClient;
    if (!target) return;
    if (isNewClientDraftId(target.id)) {
      backToDirectory();
      return;
    }
    if (target.accountStatus === "Archived") {
      setError("This client is already archived.");
      return;
    }
    if (
      !window.confirm(
        `Archive client "${target.companyName}"?\n\nThe client will be removed from the active Client Directory list. Records, invoices, and relationships are preserved.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/clients/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountStatus: "Archived" }),
      });
      const data = await readApiJson<{ client?: ManagedClient; error?: string }>(response);
      if (!response.ok || !data.client) throw new Error(data.error ?? "Failed to archive client");

      invalidateCachedJson(/^platform:clients/);
      syncClients(clients.map((item) => (item.id === target.id ? data.client! : item)));
      if (detailClientId === target.id) backToDirectory();
      else if (selectedClientId === target.id) setSelectedClientId(null);
      setSaveMessage(null);
      window.dispatchEvent(new Event("unit311:clients-changed"));
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : "Failed to archive client");
    } finally {
      setBusy(false);
    }
  }

  async function createClientFolder(client: ManagedClient) {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/clients/${encodeURIComponent(client.id)}/files-root`, {
        method: "POST",
      });
      const data = await readApiJson<{
        client?: ManagedClient;
        error?: string;
      }>(response);
      if (!response.ok || !data.client) {
        throw new Error(data.error ?? "Failed to ensure client folder");
      }

      setClients((current) =>
        current.map((item) => (item.id === data.client!.id ? data.client! : item)),
      );
      setSaveMessage(
        `Folder "${data.client.filesFolderName ?? data.client.companyName}" ready`,
      );
    } catch (folderError) {
      setError(folderError instanceof Error ? folderError.message : "Failed to create folder");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="box-border w-full min-w-0 max-w-full space-y-6">
      {error && (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
          {error.includes("Could not find the table") && error.includes("internal_clients") ? (
            <span className="mt-2 block text-xs text-red-200/80">
              Run{" "}
              <span className="font-mono">supabase/migrations/037_create_internal_clients.sql</span>{" "}
              in Supabase.
            </span>
          ) : null}
        </p>
      )}

      {loading ? (
        <WorkspaceLoadingFallback variant="list" label="Loading clients" />
      ) : detailClient && selectedClient ? (
        <div className="box-border w-full min-w-0 max-w-full space-y-4">
          <button
            type="button"
            onClick={backToDirectory}
            className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-sm font-medium text-white/80 transition hover:bg-white/[0.07]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Client Directory
          </button>
          <section
            ref={detailSectionRef}
            className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 shadow-[0_24px_64px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:p-6"
          >
            <div ref={detailTopRef} tabIndex={-1} className="h-0 outline-none" aria-hidden />
<div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#60a5fa]">
                      Client Record
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={clientLogoUrl(selectedClient.companyName, selectedClient.id)}
                        alt=""
                        className="mr-2 inline-block h-8 w-8 rounded-lg border border-white/10 bg-white/90 object-cover align-middle"
                      />
                      {selectedClient.companyName ||
                        (isNewClientDraftId(selectedClient.id) ? "New client record" : "Client")}
                      {isClientType(selectedClient.clientType) ? (
                        <ClientTypeBadge clientType={selectedClient.clientType} />
                      ) : null}
                    </h2>
                    <p className="mt-1 text-sm text-white/50">
                      {formatClientLocation(selectedClient) || "—"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!isNewClientDraftId(selectedClient.id) ? (
                      <>
                    <Link
                      href={`${basePath}?view=projects-external&clientId=${encodeURIComponent(selectedClient.id)}`}
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-400/60 hover:bg-amber-500/25"
                    >
                      Projects ({selectedClient.activeProjects})
                    </Link>
                    {selectedClient.filesFolderId ? (
                      <>
                        <Link
                          href={
                            isAbhi
                              ? `${basePath}?view=files-client&folderId=${encodeURIComponent(selectedClient.filesFolderId)}`
                              : `${basePath}?view=files-client`
                          }
                          className="inline-flex h-9 items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/25"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                          {isAbhi ? "Member Folder" : "Open client files"}
                        </Link>
                        {!isAbhi ? (
                          <Link
                            href={`${basePath}?view=files-internal&folderId=${encodeURIComponent(selectedClient.filesFolderId)}`}
                            className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-xs font-semibold text-white/70 transition-colors hover:bg-white/[0.08]"
                          >
                            Open in internal files
                          </Link>
                        ) : null}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void createClientFolder(selectedClient)}
                        className="inline-flex h-9 items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/25 disabled:opacity-60"
                      >
                        <FolderPlus className="h-3.5 w-3.5" />
                        {isAbhi ? "Member Folder" : "Ensure files folder"}
                      </button>
                    )}
                    {isAbhi ? (
                      <div className="w-full rounded-xl border border-sky-400/20 bg-sky-500/5 px-3 py-2 sm:col-span-full">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-200/80">
                          Member portal URL
                        </p>
                        <a
                          href={resolveAbhiMemberPortalAbsoluteUrl(selectedClient)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1.5 break-all text-xs text-sky-100 underline-offset-2 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          {resolveAbhiMemberPortalAbsoluteUrl(selectedClient)}
                        </a>
                      </div>
                    ) : isOnwardAir && resolveOnwardAirClientPortalAbsoluteUrl(selectedClient) ? (
                      <div className="w-full rounded-xl border border-teal-400/20 bg-teal-500/5 px-3 py-2 sm:col-span-full">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-200/80">
                          Client portal URL
                        </p>
                        <a
                          href={resolveOnwardAirClientPortalAbsoluteUrl(selectedClient)!}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1.5 break-all text-xs text-teal-100 underline-offset-2 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          {resolveOnwardAirClientPortalAbsoluteUrl(selectedClient)}
                        </a>
                      </div>
                    ) : selectedClient.platformUrl ? (
                      <Link
                        href={selectedClient.platformUrl}
                        className="inline-flex h-9 items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/25"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open Intelligence Platform
                      </Link>
                    ) : null}
                    {selectedClient.supportLoungeUrl ? (
                      <div className="w-full rounded-xl border border-emerald-400/20 bg-emerald-500/5 px-3 py-2 sm:col-span-full">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/80">
                          Support Lounge URL
                        </p>
                        <a
                          href={selectedClient.supportLoungeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 block break-all text-xs text-emerald-100 underline-offset-2 hover:underline"
                        >
                          {selectedClient.supportLoungeUrl}
                        </a>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCopySupportLoungeLink()}
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20 disabled:opacity-60"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Copy Support Lounge link
                    </button>
                      </>
                    ) : null}
                    {!isNewClientDraftId(selectedClient.id) &&
                    /fotheringham/i.test(selectedClient.companyName) && (
                      <button
                        type="button"
                        onClick={() => void handleResetWorkspaceOnboarding()}
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-xl border border-violet-400/40 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-500/25 disabled:opacity-60"
                      >
                        Reset Onboarding (Test)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSaveClient()}
                      disabled={busy || !isDirty}
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save
                    </button>
                    {isNewClientDraftId(selectedClient.id) ? (
                      <button
                        type="button"
                        onClick={() => backToDirectory()}
                        disabled={busy}
                        className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/70 transition-colors hover:bg-white/[0.08] disabled:opacity-60"
                      >
                        Cancel
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleArchiveClient()}
                        disabled={busy || selectedClient.accountStatus === "Archived"}
                        className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/20 disabled:opacity-60"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </button>
                    )}
                    {isNewClientDraftId(selectedClient.id) ? (
                      <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60">
                        Unsaved draft
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]",
                          clientStatusClass(selectedClient.accountStatus),
                        )}
                      >
                        {selectedClient.accountStatus}
                      </span>
                    )}
                  </div>
                </div>

                {saveMessage && (
                  <p className="mt-4 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                    {saveMessage}
                  </p>
                )}

                <ClientRecordEditableFields
                  client={selectedClient}
                  busy={busy}
                  companyNameError={companyNameError}
                  clientTypeError={clientTypeError}
                  wolfCapabilitiesError={wolfCapabilitiesError}
                  showClientType
                  recordCountryOptions={recordCountryOptions}
                  selectedCityOptions={selectedCityOptions}
                  onPatch={(patch) => patchSelected(patch)}
                  financeSection={{
                    basePath,
                    financeSummary,
                    financeLoading,
                    financeError,
                    loginUrl: centralLoginUrl(),
                  }}
                />
          </section>
        </div>
      ) : (
        <section className="box-border flex min-h-[70vh] w-full min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-white/[0.04] shadow-[0_24px_64px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl">
          <div className="sticky top-0 z-10 box-border w-full min-w-0 max-w-full space-y-3 border-b border-white/10 bg-[#0b1524]/95 px-4 py-4 backdrop-blur-md sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#60a5fa]">
                  Client Directory
                </p>
                <p className="mt-1 text-xs text-white/45">
                  {directoryClients.length} in directory · {filteredClients.length} shown
                </p>
              </div>
                <button
                  type="button"
                  onClick={() => void handleAddClient()}
                  disabled={busy}
                  className="inline-flex h-9 items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/25 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Client
                </button>
              </div>

            <div className="flex w-full min-w-0 max-w-full flex-col gap-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-stretch">
                {!isWolfSentinel ? (
                  <ClientDirectoryBusinessContextSelector
                    value={filterBusinessContext}
                    onChange={(next) => {
                      setFilterBusinessContext(next);
                      invalidateCachedJson(/^platform:clients/);
                    }}
                  />
                ) : (
                  <div className="flex min-w-[12rem] shrink-0 flex-col justify-center rounded-xl border border-amber-400/30 bg-amber-500/[0.08] px-3 py-2.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-100/90">
                      Business context
                    </span>
                    <p className="mt-1 text-sm font-semibold text-amber-50">WOLF clients only</p>
                  </div>
                )}
                <div className="relative min-w-0 flex-1 basis-56 self-end">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search clients…"
                    aria-label="Search clients"
                    className={cn(inputClassName(), "mt-0 pl-10")}
                  />
                </div>
              </div>
              <div className="grid min-w-0 w-full max-w-full grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-6">
                <div className="min-w-0">
                  <FieldLabel>Industry</FieldLabel>
                  <select
                    className={cn(inputClassName(), "min-w-0 max-w-full")}
                    value={filterIndustry}
                    onChange={(event) => setFilterIndustry(event.target.value)}
                  >
                    <option value="all">All industries</option>
                    {CLIENT_INDUSTRY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <FieldLabel>Country</FieldLabel>
                  <select
                    className={cn(inputClassName(), "min-w-0 max-w-full")}
                    value={filterCountry}
                    onChange={(event) => {
                      setFilterCountry(event.target.value);
                      setFilterCity("all");
                    }}
                  >
                    <option value="all">All countries</option>
                    {countryFilterOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <FieldLabel>City</FieldLabel>
                  <select
                    className={cn(inputClassName(), "min-w-0 max-w-full")}
                    value={filterCity}
                    onChange={(event) => setFilterCity(event.target.value)}
                  >
                    <option value="all">All cities</option>
                    {cityFilterOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <FieldLabel>Status</FieldLabel>
                  <select
                    className={cn(inputClassName(), "min-w-0 max-w-full")}
                    value={filterStatus}
                    onChange={(event) => setFilterStatus(event.target.value as ClientAccountStatus | "all")}
                  >
                    <option value="all">All statuses</option>
                    {CLIENT_STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <FieldLabel>Contract</FieldLabel>
                  <select
                    className={cn(inputClassName(), "min-w-0 max-w-full")}
                    value={filterContract}
                    onChange={(event) => setFilterContract(event.target.value)}
                  >
                    <option value="all">All contract types</option>
                    {CLIENT_CONTRACT_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                {!isWolfSentinel ? (
                  <div className="min-w-0">
                    <FieldLabel>Client type</FieldLabel>
                    <select
                      className={cn(inputClassName(), "min-w-0 max-w-full")}
                      value={filterClientType}
                      onChange={(event) =>
                        setFilterClientType(event.target.value as ClientType | "all")
                      }
                    >
                      <option value="all">All types</option>
                      <option value="unit311central">UNIT311</option>
                      <option value="wolf">WOLF</option>
                    </select>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          <div className="min-h-0 min-w-0 w-full max-w-full flex-1 overflow-x-auto overflow-y-auto px-2 pb-4 sm:px-3">
              {filteredClients.length === 0 ? (
                <p className="px-3 py-8 text-sm text-white/45">
                  {clients.length === 0
                    ? "No clients in this workspace yet. Create a client to get started."
                    : "No clients match your search or filters."}
                </p>
              ) : (
                <table className="mt-2 w-full min-w-[56rem] table-fixed border-separate border-spacing-0 text-left text-sm">
                  <colgroup>
                    <col className="w-[16%]" />
                    <col className="w-[17%]" />
                    <col className="w-[10%]" />
                    <col className="w-[10%]" />
                    <col className="w-[12%]" />
                    <col className="w-[14%]" />
                    <col className="w-[15%]" />
                    <col className="w-[7.5rem]" />
                  </colgroup>
                  <thead className="sticky top-0 z-[1] bg-[#0b1524]/95 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">
                    <tr>
                      <th className="border-b border-white/10 px-3 py-2.5">Client</th>
                      <th className="border-b border-white/10 px-3 py-2.5">Industry</th>
                      <th className="border-b border-white/10 px-3 py-2.5">Country</th>
                      <th className="border-b border-white/10 px-3 py-2.5">City</th>
                      <th className="border-b border-white/10 px-3 py-2.5">Status</th>
                      <th className="border-b border-white/10 px-3 py-2.5">Contract</th>
                      <th className="border-b border-white/10 px-3 py-2.5">Primary contact</th>
                      <th className="border-b border-white/10 px-3 py-2.5" aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                  {filteredClients.map((client) => {
                    const location = resolveClientLocation(client);
                    return (
                      <tr
                        key={client.id}
                        className="cursor-pointer transition hover:bg-white/[0.04]"
                        onClick={() => openClient(client.id)}
                      >
                        <td className="border-b border-white/8 px-3 py-3 font-medium text-white align-top">
                          <span className="flex min-w-0 items-start gap-2 break-words">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={clientLogoUrl(client.companyName, client.id)}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="h-7 w-7 shrink-0 rounded-md border border-white/10 bg-white/90 object-cover"
                            />
                            <span className="min-w-0 break-words">
                              {client.companyName}
                              {isClientType(client.clientType) ? (
                                <ClientTypeBadge clientType={client.clientType} />
                              ) : null}
                            </span>
                          </span>
                        </td>
                        <td className="border-b border-white/8 px-3 py-3 align-top text-white/65 break-words">
                          {client.industry || "—"}
                        </td>
                        <td className="border-b border-white/8 px-3 py-3 align-top text-white/65 break-words">
                          {location.country || "—"}
                        </td>
                        <td className="border-b border-white/8 px-3 py-3 align-top text-white/65 break-words">
                          {location.city || "—"}
                        </td>
                        <td className="border-b border-white/8 px-3 py-3 align-top">
                          <span
                            className={cn(
                              "inline-block max-w-full whitespace-normal rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase leading-snug tracking-[0.1em]",
                              clientStatusClass(client.accountStatus),
                            )}
                          >
                            {client.accountStatus}
                          </span>
                        </td>
                        <td className="border-b border-white/8 px-3 py-3 align-top text-white/65 break-words">
                          {client.contractType || "—"}
                        </td>
                        <td className="border-b border-white/8 px-3 py-3 align-top text-white/65 break-words">
                          {client.primaryContact || "—"}
                        </td>
                        <td className="border-b border-white/8 px-3 py-3 align-top">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                openClient(client.id);
                              }}
                              disabled={busy}
                              aria-label={`View ${client.companyName}`}
                              title="View client"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-white/75 hover:bg-white/[0.08] disabled:opacity-60"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                openClient(client.id);
                              }}
                              disabled={busy}
                              aria-label={`Edit ${client.companyName}`}
                              title="Edit client"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20 disabled:opacity-60"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleArchiveClient(client);
                              }}
                              disabled={busy || client.accountStatus === "Archived"}
                              aria-label={`Archive ${client.companyName}`}
                              title="Archive client"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-400/30 bg-red-500/10 text-red-200 hover:bg-red-500/20 disabled:opacity-60"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  </tbody>
                </table>
              )}
          </div>
        </section>
      )}
    </div>
  );
}
