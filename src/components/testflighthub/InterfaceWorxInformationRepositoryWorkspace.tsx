"use client";

import { useEffect, useState } from "react";
import { FileText, Network } from "lucide-react";

import Unit311DetailsWorkspace from "./Unit311DetailsWorkspace";
import WolfInformationRepositoryArchitectureWorkspace from "./WolfInformationRepositoryArchitectureWorkspace";
import GreenDesertInformationRepositoryArchitectureWorkspace from "@/components/greendesert/GreenDesertInformationRepositoryArchitectureWorkspace";
import {
  InformationRepositoryWorkspaceConfigProvider,
  INTERFACE_WORX_INFORMATION_REPOSITORY_WORKSPACE_CONFIG,
  GREENDESERT_INFORMATION_REPOSITORY_WORKSPACE_CONFIG,
  UNIT311_DETAILS_WORKSPACE_CONFIG,
  WOLF_INFORMATION_REPOSITORY_WORKSPACE_CONFIG,
  type InformationRepositoryWorkspaceConfig,
} from "./information-repository-workspace-config";
import { isDemoDomainHost, isInternalDomainHost } from "@/lib/app-domains";
import { isBrowserGreenDesertSurface } from "@/lib/greendesert-surface";
import { isBrowserWolfCentralSurface } from "@/lib/wolf/wolf-surface";
import { cn } from "@/lib/utils";

type WolfRepositoryView = "sections" | "architecture";

function isInternalOperationsInformationRepositoryHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return isInternalDomainHost(host) || isDemoDomainHost(host);
}

function resolveInformationRepositoryConfig(): InformationRepositoryWorkspaceConfig {
  if (typeof window === "undefined") {
    return UNIT311_DETAILS_WORKSPACE_CONFIG;
  }
  if (isBrowserWolfCentralSurface()) return WOLF_INFORMATION_REPOSITORY_WORKSPACE_CONFIG;
  if (isBrowserGreenDesertSurface()) return GREENDESERT_INFORMATION_REPOSITORY_WORKSPACE_CONFIG;
  if (isInternalOperationsInformationRepositoryHost()) {
    return UNIT311_DETAILS_WORKSPACE_CONFIG;
  }
  return INTERFACE_WORX_INFORMATION_REPOSITORY_WORKSPACE_CONFIG;
}

export default function InterfaceWorxInformationRepositoryWorkspace() {
  const [config, setConfig] = useState<InformationRepositoryWorkspaceConfig>(
    resolveInformationRepositoryConfig,
  );
  const [wolfView, setWolfView] = useState<WolfRepositoryView>(() =>
    typeof window !== "undefined" && isBrowserGreenDesertSurface() ? "architecture" : "sections",
  );
  const [isWolfSurface, setIsWolfSurface] = useState(
    () => typeof window !== "undefined" && isBrowserWolfCentralSurface(),
  );
  const [isGreenDesertSurface, setIsGreenDesertSurface] = useState(
    () => typeof window !== "undefined" && isBrowserGreenDesertSurface(),
  );

  useEffect(() => {
    const wolf = isBrowserWolfCentralSurface();
    const greenDesert = isBrowserGreenDesertSurface();
    const internalOps = isInternalOperationsInformationRepositoryHost();
    setIsWolfSurface(wolf);
    setIsGreenDesertSurface(greenDesert);
    if (wolf) {
      setConfig(WOLF_INFORMATION_REPOSITORY_WORKSPACE_CONFIG);
    } else if (greenDesert) {
      setConfig(GREENDESERT_INFORMATION_REPOSITORY_WORKSPACE_CONFIG);
      setWolfView("architecture");
    } else if (internalOps) {
      setConfig(UNIT311_DETAILS_WORKSPACE_CONFIG);
    }
  }, []);

  const showArchitectureTab =
    config.features.architectureDiagrams && (isWolfSurface || isGreenDesertSurface);

  return (
    <InformationRepositoryWorkspaceConfigProvider config={config}>
      {showArchitectureTab ? (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <nav
            aria-label="Information Repository views"
            className="flex flex-wrap gap-2 border-b border-white/10 pb-3"
          >
            {(
              [
                { id: "sections" as const, label: "Sections", icon: FileText },
                { id: "architecture" as const, label: "Architecture Diagrams", icon: Network },
              ] as const
            ).map((item) => {
              const isActive = wolfView === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setWolfView(item.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors",
                    isActive
                      ? "border-sky-400/40 bg-sky-500/15 text-sky-100"
                      : "border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.06] hover:text-white/80",
                  )}
                >
                  <Icon className={cn("h-4 w-4", isActive ? "text-sky-200" : "text-white/35")} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {wolfView === "architecture" ? (
            isGreenDesertSurface ? (
              <GreenDesertInformationRepositoryArchitectureWorkspace />
            ) : (
              <WolfInformationRepositoryArchitectureWorkspace />
            )
          ) : (
            <Unit311DetailsWorkspace />
          )}
        </div>
      ) : (
        <Unit311DetailsWorkspace />
      )}
    </InformationRepositoryWorkspaceConfigProvider>
  );
}
