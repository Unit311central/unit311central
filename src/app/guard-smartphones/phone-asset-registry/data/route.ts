import type { NextRequest } from "next/server";

import {
  guardPhoneAssetRegistryOptionsResponse,
  respondGuardPhoneAssetRegistryGet,
} from "@/lib/wolf/guard-phone-asset-registry-response.server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return respondGuardPhoneAssetRegistryGet(request);
}

export async function OPTIONS(request: NextRequest) {
  return guardPhoneAssetRegistryOptionsResponse(request);
}