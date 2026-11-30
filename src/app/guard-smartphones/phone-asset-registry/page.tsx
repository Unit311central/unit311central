import { WolfGuardPhoneAssetRegistry } from "@/components/wolf/WolfGuardPhoneAssetRegistry";

export const dynamic = "force-dynamic";

export default function GuardSmartphonePhoneAssetRegistryPage() {
  return (
    <div className="min-h-screen bg-[#060d18] px-6 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-2xl font-semibold tracking-tight">Phone Asset Registry</h1>
        <p className="mt-2 text-sm text-white/60">
          Physical phone records from the Unit311 Central Asset Registry.
        </p>
        <div className="mt-8">
          <WolfGuardPhoneAssetRegistry />
        </div>
      </div>
    </div>
  );
}