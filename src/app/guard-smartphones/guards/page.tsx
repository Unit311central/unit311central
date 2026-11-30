import WolfGuardDirectoryWorkspace from "@/components/wolf/WolfGuardDirectoryWorkspace";

export const dynamic = "force-dynamic";

export default function GuardSmartphoneGuardsPage() {
  return (
    <div className="min-h-screen bg-[#060d18] px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <WolfGuardDirectoryWorkspace />
      </div>
    </div>
  );
}