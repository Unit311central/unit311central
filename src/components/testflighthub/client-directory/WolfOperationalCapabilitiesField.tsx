"use client";

import {
  WOLF_OPERATIONAL_CAPABILITIES,
  wolfOperationalCapabilityLabel,
  normalizeWolfOperationalCapabilities,
  type WolfOperationalCapability,
} from "@/lib/client-management-data";
import { cn } from "@/lib/utils";

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">
      {children}
    </label>
  );
}

export type WolfOperationalCapabilitiesFieldProps = {
  selected: WolfOperationalCapability[];
  busy: boolean;
  error?: string | null;
  onChange: (capabilities: WolfOperationalCapability[]) => void;
};

export function WolfOperationalCapabilitiesField({
  selected,
  busy,
  error,
  onChange,
}: WolfOperationalCapabilitiesFieldProps) {
  const normalized = normalizeWolfOperationalCapabilities(selected);

  function toggle(capability: WolfOperationalCapability) {
    const next = new Set(normalized);
    if (next.has(capability)) next.delete(capability);
    else next.add(capability);
    onChange(WOLF_OPERATIONAL_CAPABILITIES.filter((item) => next.has(item)));
  }

  return (
    <div className="sm:col-span-2">
      <FieldLabel>WOLF Capabilities</FieldLabel>
      <p className="mt-1 text-[11px] text-white/45">
        Select every operational capability this WOLF client uses (at least one required).
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {WOLF_OPERATIONAL_CAPABILITIES.map((capability) => {
          const active = normalized.includes(capability);
          return (
            <button
              key={capability}
              type="button"
              disabled={busy}
              onClick={() => toggle(capability)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-sky-400/50 bg-sky-500/20 text-sky-100"
                  : "border-white/15 bg-[#0b1524] text-white/65 hover:border-white/25 hover:text-white/85",
              )}
              aria-pressed={active}
            >
              {wolfOperationalCapabilityLabel(capability)}
            </button>
          );
        })}
      </div>
      {normalized.length > 0 ? (
        <p className="mt-2 text-[11px] text-white/55">
          Selected:{" "}
          {normalized.map((capability) => wolfOperationalCapabilityLabel(capability)).join(" · ")}
        </p>
      ) : null}
      {error ? <p className="mt-1.5 text-xs text-red-300">{error}</p> : null}
    </div>
  );
}