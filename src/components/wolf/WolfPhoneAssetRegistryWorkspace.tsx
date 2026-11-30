"use client";

import Link from "next/link";

import { WolfGuardPhoneAssetRegistry } from "@/components/wolf/WolfGuardPhoneAssetRegistry";
import { wolfEyebrowClass, wolfShellClass } from "@/components/wolf/wolf-ui";

export default function WolfPhoneAssetRegistryWorkspace() {
  return (
    <div className={`${wolfShellClass} px-4 py-6 sm:px-6 sm:py-8`}>
      <header className="mb-6 max-w-5xl">
        <p className={wolfEyebrowClass}>Tools</p>
        <h1 className="mt-1 text-2xl font-semibold text-white">Phone Asset Registry</h1>
        <p className="mt-2 text-sm text-white/70">
          Smartphone assets assigned to this client from Unit311 Central operations inventory.
        </p>
        <p className="mt-3 text-sm text-white/55">
          <Link href="/dashboard?view=wolf-guard-directory" className="underline text-white/80">
            Guard Directory
          </Link>
          {" · "}
          <Link href="/guard-smartphones/guards" className="underline text-white/80">
            Open full-page guards
          </Link>
        </p>
      </header>
      <WolfGuardPhoneAssetRegistry />
    </div>
  );
}