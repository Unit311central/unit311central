import { assertDemoMutationAllowedForRequest } from "@/lib/demo/mutation-guard";
import { NextRequest, NextResponse } from "next/server";

import {
  isClientType,
  type ClientAccountStatus,
  type ClientContractType,
  type ClientIndustry,
  type ClientRegion,
  type ManagedClient,
} from "@/lib/client-management-data";
import { apiErrorStatus } from "@/lib/api-error-status";
import { createInternalClient, listInternalClients } from "@/lib/internal-clients-service";
import {
  filterClientsForRequestedSalesContext,
  hasExplicitSalesBusinessContextRequest,
  readRequestedSalesBusinessContext,
  resolveSalesBusinessContext,
  salesBusinessContextStatus,
} from "@/lib/sales-business-context";
import { isDemoApiRequest } from "@/lib/demo/demo-request";
import { getNorthstarClients } from "@/lib/demo/module-fixtures";
import { enrichNorthstarClientsWithFilesRoots } from "@/lib/demo/northstar-files-fixtures";
import { ensureInternalClientsTable } from "@/lib/internal-db-migrations";
import { requirePlatformSession } from "@/lib/platform-session";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { requireCurrentWorkspace } from "@/lib/workspace-context";
import { requestTargetsWolfSentinel } from "@/lib/wolf/wolf-sentinel";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (await isDemoApiRequest()) {
    return NextResponse.json({
      clients: enrichNorthstarClientsWithFilesRoots(getNorthstarClients() as ManagedClient[]),
      workspace: { id: "demo-workspace", slug: "demo", name: "Demo" },
    });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  try {
    await requirePlatformSession();
    const workspace = await requireCurrentWorkspace();
    const requestedContext = readRequestedSalesBusinessContext(request);
    const businessContext = resolveSalesBusinessContext({
      workspaceSlug: workspace.slug,
      requested: requestedContext,
    });
    const scopeClientsBySalesContext = hasExplicitSalesBusinessContextRequest(request);
    const clients = await listInternalClients({
      workspaceId: workspace.id,
      workspaceSlug: workspace.slug,
      ...(scopeClientsBySalesContext && businessContext
        ? { clientType: businessContext }
        : {}),
    });
    // Talanton portfolio companies are investments (Portfolio Companies), not BC clients.
    const workspaceClients =
      workspace.slug === "talantonimpact"
        ? clients.filter((c) => !String(c.id).startsWith("ti-cli-"))
        : clients;
    const visibleClients = filterClientsForRequestedSalesContext(
      workspaceClients,
      workspace.slug,
      requestedContext,
    );
    return NextResponse.json({
      clients: visibleClients,
      workspace: { id: workspace.id, slug: workspace.slug, name: workspace.name },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load clients";
    return NextResponse.json(
      { error: message },
      { status: salesBusinessContextStatus(error) ?? apiErrorStatus(error) },
    );
  }
}

export async function POST(request: NextRequest) {
  const demoMutationBlock = await assertDemoMutationAllowedForRequest(request);
  if (demoMutationBlock) return demoMutationBlock;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  try {
    await requirePlatformSession();
    const workspace = await requireCurrentWorkspace();
    const body = (await request.json()) as Partial<ManagedClient> & {
      companyName?: string;
      workspaceId?: string;
      requireClientType?: boolean;
    };

    if (requestTargetsWolfSentinel(request.headers)) {
      body.clientType = "wolf";
    }

    if (
      body.requireClientType === true ||
      Object.prototype.hasOwnProperty.call(body, "clientType")
    ) {
      if (!isClientType(body.clientType)) {
        return NextResponse.json({ error: "Client type is required." }, { status: 400 });
      }
    }

    await ensureInternalClientsTable();
    const client = await createInternalClient(body, {
      workspaceId: workspace.id,
      workspaceSlug: workspace.slug,
    });
    return NextResponse.json({ client });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create client";
    return NextResponse.json({ error: message }, { status: apiErrorStatus(error) });
  }
}
