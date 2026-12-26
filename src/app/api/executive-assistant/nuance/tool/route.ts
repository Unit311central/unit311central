import { NextRequest, NextResponse } from "next/server";

import { getPlatformSession } from "@/lib/platform-session";
import { DEMO_WORKSPACE_SLUG, isDemoDomainHost } from "@/lib/app-domains";
import { getInternalOperatorByUsername } from "@/lib/internal-operators-service";
import { buildBusinessContext } from "@/lib/ai-operating-assistant/context-service";
import { entitlementsFromOperator } from "@/lib/ai-operating-assistant/operator-entitlements";
import { executeAssistantTool } from "@/lib/ai-operating-assistant/tool-service";
import { isViewAllowedForGrants } from "@/lib/internal-role-views";
import type { AssistantToolResult } from "@/lib/ai-operating-assistant/tool-result";
import { listExpenses } from "@/lib/financial-expenses-service";
import {
  inferNuanceNorthstarModules,
  nuanceModuleAllowed,
} from "@/lib/demo/nuance-module-routing";
import type { NorthstarModuleId } from "@/lib/demo/northstar-module-id";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Domain = "finance" | "sales" | "operations" | "hr";
type DataTool = {
  name: string;
  args: Record<string, unknown>;
  domain: Domain;
  module?: NorthstarModuleId;
  isModuleRead?: boolean;
};

const DOMAIN_VIEWS: Record<Domain, string[]> = {
  finance: ["financials", "general-ledger", "accounts-receivable", "accounts-payable"],
  sales: ["sales-management", "crm", "clients"],
  operations: ["operations-dashboard", "assets", "inventory-management", "projects", "logistics"],
  hr: ["hr-dashboard", "hr", "hr-recruitment", "hr-payroll"],
};

function extractQuestion(payload: Record<string, unknown>) {
  const toolArgs =
    payload.arguments && typeof payload.arguments === "object"
      ? (payload.arguments as Record<string, unknown>)
      : payload.tool && typeof payload.tool === "object"
        ? (((payload.tool as Record<string, unknown>).arguments as Record<string, unknown> | undefined) ?? {})
        : {};
  const value =
    payload.question ??
    toolArgs.question ??
    (payload.input && typeof payload.input === "object"
      ? (payload.input as Record<string, unknown>).question
      : undefined);
  return typeof value === "string" ? value.trim().slice(0, 2000) : "";
}

function inferDomains(question: string): Domain[] {
  const text = question.toLowerCase();
  const broad =
    /\b(entire|whole|overall|overall business|business review|management priorities|top risks|what.s working|what is working|what is not working)\b/.test(
      text,
    );
  const domains = new Set<Domain>();

  // Payroll figures are not exposed to Nuance; exclude standalone payroll asks
  // so headcount or finance summaries are not returned as if they were payroll.
  if (/\bpayroll\b/.test(text) && !/\b(headcount|employees?|staff)\b/.test(text)) {
    return [];
  }
  if (broad) return ["finance", "sales", "operations", "hr"];
  if (/\b(finance|financial|cash|cashflow|cash flow|burn|runway|revenue|invoice|invoices|overdue|expense|expenses|ledger|treasury|profit|payable|receivable)\b/.test(text)) {
    domains.add("finance");
  }
  if (/\b(sales|pipeline|lead|leads|opportunit|crm|conversion|prospect|client)\b/.test(text)) {
    domains.add("sales");
  }
  if (/\b(operations|operational|capacity|project|projects|delivery|inventory|asset|assets|logistics|task|tasks|backlog)\b/.test(text)) {
    domains.add("operations");
  }
  // Payroll figures are not exposed to Nuance; exclude standalone payroll asks
  // so headcount is not returned as if it were a payroll answer.
  if (/\b(hr|employee|employees|headcount|staff|people|workforce|workload|recruitment)\b/.test(text)) {
    domains.add("hr");
  }

  // A general business question should get a cross-functional snapshot, not
  // an empty response. Scope and permissions are still server-derived below.
  return domains.size ? [...domains] : ["finance", "sales", "operations", "hr"];
}

function toolsFor(
  question: string,
  domains: Domain[],
  modules: NorthstarModuleId[],
): DataTool[] {
  const text = question.toLowerCase();
  const tools: DataTool[] = [];

  if (domains.includes("finance")) {
    tools.push(
      { name: "getCashPosition", args: {}, domain: "finance" },
      {
        name: "searchInvoices",
        args: { outstandingOnly: true, overdueOnly: true, pageSize: 50 },
        domain: "finance",
      },
    );
    if (/\b(expense|expenses|spend|spending|outgoings|burn)\b/.test(text) || domains.length > 1) {
      tools.push({
        name: "searchExpenses",
        args: { recentOnly: true, pageSize: 25 },
        domain: "finance",
      });
    }
    if (/\b(revenue|trend|trends|last month|monthly|growth|performance)\b/.test(text) || domains.length > 1) {
      tools.push({
        name: "getFinancialChartData",
        args: { series: "revenue_vs_expenses", months: 6 },
        domain: "finance",
      });
    }
  }
  if (domains.includes("sales")) {
    tools.push({ name: "searchCRM", args: { pageSize: 40 }, domain: "sales" });
  }
  if (domains.includes("operations")) {
    tools.push(
      { name: "searchProjects", args: { phase: "all", overdue: false, pageSize: 40 }, domain: "operations" },
      { name: "searchInventory", args: { pageSize: 20 }, domain: "operations" },
      { name: "searchTasks", args: { pageSize: 40 }, domain: "operations" },
    );
  }
  if (domains.includes("hr")) {
    tools.push({
      name: "searchEmployees",
      args: { headcount: true, pageSize: 1 },
      domain: "hr",
    });
  }

  // Module-level reads reuse the typed EA's Northstar module layer so Emma can
  // answer across the 22 core modules, not just the four numeric domains above.
  for (const moduleId of modules) {
    tools.push({
      name: "northstar.queryModule",
      args: { module: moduleId, question },
      domain: "operations",
      module: moduleId,
      isModuleRead: true,
    });
  }
  return tools;
}

function domainAllowed(
  domain: Domain,
  permissions: ReturnType<typeof entitlementsFromOperator>,
): boolean {
  if (domain === "finance") return permissions.canAccessFinancials;
  if (domain === "hr") return permissions.canAccessHr;
  return DOMAIN_VIEWS[domain].some((view) =>
    isViewAllowedForGrants(view as Parameters<typeof isViewAllowedForGrants>[0], permissions.allowedViews),
  );
}

function resultRecord(value: unknown): Partial<AssistantToolResult> & Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Partial<AssistantToolResult> & Record<string, unknown>)
    : { status: "error", error: "Tool returned an invalid result." };
}

function publicEvidence(name: string, result: ReturnType<typeof resultRecord>, isDemo: boolean) {
  const items = Array.isArray(result.items) ? result.items as Record<string, unknown>[] : [];

  // Northstar module reads carry raw `records` (including employee/client rows).
  // Expose only the curated headline, bullets, metrics, and navigation hint.
  if (name === "northstar.queryModule") {
    const first = items[0] as Record<string, unknown> | undefined;
    const moduleId = typeof first?.module === "string" ? first.module : undefined;
    const bullets = Array.isArray(first?.bullets)
      ? first.bullets.filter((item): item is string => typeof item === "string").slice(0, 10)
      : [];
    return {
      tool: name,
      status: result.status ?? "error",
      source: [
        moduleId ? `Demo Northstar module read (${moduleId})` : "Demo Northstar module read",
      ],
      module: moduleId,
      asOf: first?.asOf,
      headline: first?.headline,
      bullets,
      metrics:
        first?.metrics && typeof first.metrics === "object"
          ? (first.metrics as Record<string, unknown>)
          : {},
      navigationHint: first?.navigationHint,
      total: bullets.length,
      summary: {
        ...(typeof first?.prose === "string" ? { message: first.prose } : {}),
        ...(moduleId ? { module: moduleId } : {}),
      },
      items: [],
      dataGaps: result.dataGaps ?? [],
      error: result.error ?? result.message ?? undefined,
    };
  }

  let safeItems: Record<string, unknown>[] = [];
  if (name === "searchCRM") {
    safeItems = items.slice(0, 10).map(({ companyName, status, estimatedValue, nextAction, nextActionDate }) =>
      ({ companyName, status, estimatedValue, nextAction, nextActionDate }));
  } else if (name === "searchProjects") {
    safeItems = items.slice(0, 10).map(({ name: projectName, phase, progressPct, endDate, overdue, region }) =>
      ({ name: projectName, phase, progressPct, endDate, overdue, region }));
  } else if (name === "searchInventory") {
    safeItems = items.slice(0, 10).map(({ location, valueGbp }) => ({ location, valueGbp }));
  } else if (name === "searchInvoices") {
    safeItems = items.slice(0, 10).map(({ number, clientName, amount, currency, dueDate, status, overdue }) =>
      ({ number, clientName, amount, currency, dueDate, status, overdue }));
  } else if (name === "searchExpenses") {
    safeItems = items.slice(0, 10).map(({ supplier, description, amount, currency, date, paid }) =>
      ({ supplier, description, amount, currency, date, paid }));
  } else if (name === "searchEmployees") {
    // Never return employee-level PII to Nuance for an aggregate/business review.
    safeItems = [];
  } else if (name === "getCashPosition" || name === "getFinancialChartData") {
    safeItems = items.slice(0, 3);
  }

  const demoSourceByTool: Record<string, string> = {
    getCashPosition: "Demo finance overview / treasury model",
    getFinancialChartData: "Demo financial model",
    searchInvoices: "Demo Northstar AR/AP fixtures",
    searchCRM: "Demo Northstar CRM fixtures",
    searchProjects: "Demo Northstar project fixtures",
    searchInventory: "Demo Northstar operations inventory fixtures",
    searchEmployees: "Demo Northstar HR fixtures",
    searchTasks: "Demo CRM next-action projection; dedicated tasks data is not live",
  };
  const source = isDemo && demoSourceByTool[name]
    ? [demoSourceByTool[name]]
    : Array.isArray(result.source)
      ? result.source.filter((s): s is string => typeof s === "string")
      : [];
  return {
    tool: name,
    status: result.status ?? "error",
    source,
    total: name === "searchEmployees"
      ? Number(result.summary?.headcount ?? result.total ?? items.length)
      : result.total ?? items.length,
    summary: result.summary ?? {},
    items: safeItems,
    dataGaps: result.dataGaps ?? [],
    error: result.error ?? result.message ?? undefined,
  };
}

async function runBusinessTool(
  tool: DataTool,
  business: Awaited<ReturnType<typeof buildBusinessContext>>,
) {
  // The shared EA expense tool historically obtains scope from ambient request
  // context. For this API boundary, pass the verified Demo workspace explicitly.
  if (tool.name === "searchExpenses") {
    const expenses = await listExpenses({
      workspaceId: business.workspace.id ?? undefined,
      workspaceSlug: business.workspace.slug,
    });
    const sorted = [...expenses].sort((a, b) =>
      String(b.expenseDate ?? b.dateSubmitted ?? "").localeCompare(
        String(a.expenseDate ?? a.dateSubmitted ?? ""),
      ),
    );
    const rows = sorted.slice(0, 20);
    return {
      status: "ok",
      source: ["Supabase financial_expenses (workspace_id scoped to Demo)"],
      total: sorted.length,
      summary: {
        matched: sorted.length,
        shown: rows.length,
        latestExpensesTotal: Math.round(
          rows.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0) * 100,
        ) / 100,
      },
      items: rows.map((expense) => ({
        supplier: expense.supplier ?? expense.submitterName ?? "Supplier",
        description: expense.purposeDescription ?? "",
        amount: Number(expense.amount) || 0,
        currency: expense.currency ?? "GBP",
        date: expense.expenseDate ?? expense.dateSubmitted,
        paid: Boolean(expense.paid),
      })),
    };
  }
  return executeAssistantTool(tool.name, tool.args, business);
}

export async function POST(request: NextRequest) {
  const host = request.headers.get("host");
  if (!isDemoDomainHost(host)) {
    return NextResponse.json({ error: "Nuance business data is Demo-only." }, { status: 403 });
  }

  const session = await getPlatformSession();
  if (!session || session.userType !== "internal" || session.workspaceSlug !== DEMO_WORKSPACE_SLUG) {
    return NextResponse.json({ error: "Authenticated Demo workspace session required." }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    const raw = await request.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Expected a structured tool request." }, { status: 400 });
    }
    payload = raw as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  const requestToolName =
    typeof payload.name === "string"
      ? payload.name
      : typeof payload.toolName === "string"
        ? payload.toolName
        : typeof (payload.tool as Record<string, unknown> | undefined)?.name === "string"
          ? String((payload.tool as Record<string, unknown>).name)
          : null;
  const isLegacyEmployeeCountCall = requestToolName === "get_employee_count";
  if (
    requestToolName &&
    requestToolName !== "query_unit311_business" &&
    !isLegacyEmployeeCountCall
  ) {
    return NextResponse.json({ error: "Unsupported Nuance business tool." }, { status: 400 });
  }
  const question = extractQuestion(payload);
  if (!isLegacyEmployeeCountCall && !question) {
    return NextResponse.json({ error: "question is required." }, { status: 400 });
  }

  try {
    const operator = await getInternalOperatorByUsername(session.username);
    if (!operator) {
      return NextResponse.json({ error: "No active Unit311 operator permissions found." }, { status: 403 });
    }
    const entitlements = entitlementsFromOperator(operator, "staff");
    const business = await buildBusinessContext({
      session,
      activeView: "executive-assistant",
      workspaceSlug: DEMO_WORKSPACE_SLUG,
    });
    if (business.workspace.slug !== DEMO_WORKSPACE_SLUG) {
      return NextResponse.json({ error: "Unable to verify Demo workspace scope." }, { status: 403 });
    }

    if (isLegacyEmployeeCountCall) {
      if (!entitlements.canAccessHr) {
        return NextResponse.json(
          { error: "You do not have permission to access HR employee data." },
          { status: 403 },
        );
      }
      const employeeResult = resultRecord(
        await executeAssistantTool(
          "searchEmployees",
          { headcount: true, pageSize: 1 },
          business,
        ),
      );
      if (employeeResult.status !== "ok") {
        return NextResponse.json(
          { error: employeeResult.error ?? employeeResult.message ?? "Employee count unavailable." },
          { status: employeeResult.status === "forbidden" ? 403 : 502 },
        );
      }
      return NextResponse.json({
        count: Number(employeeResult.summary?.headcount ?? employeeResult.total ?? 0),
        source: "Demo HR module",
      });
    }

    const domains = inferDomains(question);
    const requestedModules = inferNuanceNorthstarModules(question);
    const modules = requestedModules.filter((moduleId) => nuanceModuleAllowed(moduleId, entitlements));
    const restrictedModules = requestedModules.filter((moduleId) => !modules.includes(moduleId));
    const requestedTools = toolsFor(question, domains, modules);
    const allowedTools = requestedTools.filter(
      (tool) => tool.isModuleRead || domainAllowed(tool.domain, entitlements),
    );
    const blockedDomains = [...new Set(requestedTools
      .filter((tool) => !tool.isModuleRead && !domainAllowed(tool.domain, entitlements))
      .map((tool) => tool.domain))];

    const settled = await Promise.all(
      allowedTools.map(async (tool) => {
        const value = await runBusinessTool(tool, business);
        return publicEvidence(tool.name, resultRecord(value), true);
      }),
    );

    return NextResponse.json({
      question,
      workspace: { slug: DEMO_WORKSPACE_SLUG, name: business.workspace.name },
      retrievedAt: new Date().toISOString(),
      domains,
      modules,
      results: settled,
      restrictedDomains: blockedDomains,
      restrictedModules,
      dataGaps: requestedTools.length
        ? []
        : ["No authorized business data is available for this question (payroll figures are not exposed through Nuance Live)."],
      guidance: [
        "Use only the returned evidence; do not infer missing metrics as facts.",
        "Call out each result's source and data gaps.",
        "Label derived or estimated observations as estimates, not measured facts.",
        "Module results expose curated headlines, bullets, metrics, and navigation hints; numeric domain results expose aggregate records only.",
        "Demo modules can use curated Northstar Demo fixtures as well as workspace-scoped Supabase services; source labels identify the service path.",
      ],
    });
  } catch (error) {
    console.error("[Nuance business data] query failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Business data query failed." },
      { status: 500 },
    );
  }
}
