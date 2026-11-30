"use client";

import { useEffect, useState } from "react";

import type { ManagedAsset } from "@/lib/asset-management-data";

const REGISTRY_PATHS = [
  "/api/guard-smartphones/phone-asset-registry",
  "/api/wolf/guard-smartphones/phone-asset-registry",
] as const;

export function WolfGuardPhoneAssetRegistry() {
  const [assets, setAssets] = useState<ManagedAsset[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError(null);
      for (const path of REGISTRY_PATHS) {
        try {
          const response = await fetch(path, { cache: "no-store" });
          const data = (await response.json()) as { assets?: ManagedAsset[]; error?: string };
          if (!response.ok) {
            if (!cancelled) setError(data.error || "The asset registry could not be loaded.");
            continue;
          }
          if (!cancelled) {
            setAssets(data.assets ?? []);
            setError(null);
          }
          return;
        } catch {
          if (!cancelled) setError("The asset registry could not be loaded.");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-[#0b1524]/90 p-10 text-center shadow-2xl">
        <h2 className="text-xl font-semibold text-white">Registry unavailable</h2>
        <p className="mt-3 text-sm text-white/70">{error}</p>
      </div>
    );
  }

  if (!assets) {
    return <p className="text-sm text-white/60">Loading phone asset registry…</p>;
  }

  if (!assets.length) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center text-sm text-white/70">
        No smartphone assets are registered in Unit311 Central for this client yet.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-white/10">
      <table className="w-full text-left text-sm text-white/90">
        <thead className="bg-white/5 text-xs uppercase tracking-wide text-white/60">
          <tr>
            <th className="px-4 py-3">Asset tag</th>
            <th className="px-4 py-3">Model</th>
            <th className="px-4 py-3">IMEI</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Location</th>
          </tr>
        </thead>
        <tbody>
          {assets.map((asset) => (
            <tr key={asset.id} className="border-t border-white/10">
              <td className="px-4 py-3 font-mono text-xs">{asset.assetTag}</td>
              <td className="px-4 py-3">{asset.model || "—"}</td>
              <td className="px-4 py-3 font-mono text-xs">{asset.imei || "—"}</td>
              <td className="px-4 py-3">{asset.operationalStatus}</td>
              <td className="px-4 py-3">{asset.location || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}