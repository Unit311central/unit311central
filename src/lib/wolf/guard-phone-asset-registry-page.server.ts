import "server-only";

import type { ManagedAsset } from "@/lib/asset-management-data";
import { requireInternalWorkspaceSession } from "@/lib/internal-admin-auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { listGuardSmartphoneAssetsForCustomerWorkspace } from "@/lib/wolf/guard-smartphone-central-registry.server";

export type GuardPhoneAssetRegistryPagePayload = {
  assets: ManagedAsset[] | null;
  error: string | null;
};

export async function loadGuardPhoneAssetRegistryForPage(): Promise<GuardPhoneAssetRegistryPagePayload> {
  if (!isSupabaseConfigured()) {
    return { assets: null, error: "Supabase is not configured." };
  }

  try {
    const auth = await requireInternalWorkspaceSession();
    if ("error" in auth) {
      return { assets: null, error: "The asset registry could not be loaded." };
    }

    const { assets } = await listGuardSmartphoneAssetsForCustomerWorkspace(auth.workspace.id);
    return { assets, error: null };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The asset registry could not be loaded.";
    return { assets: null, error: message };
  }
}