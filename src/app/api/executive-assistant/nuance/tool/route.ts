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
  nuanceModuleAllowed,
  nuanceDirectReadToolForTarget,
  resolveNuanceReadTargets,
  type NuanceModuleReadTarget,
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
  catalogueModuleId?: string;
  subModuleId?: string;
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

function explicitSearchPhrase(question: string) {
  const match = question.match(/["“]([^"”]{2,120})["”]/);
  return match?.[1]?.trim() ?? "";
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

  return [...domains];
}

function toolsFor(
  question: string,
  domains: Domain[],
  targets: NuanceModuleReadTarget[],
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
  for (const target of targets) {
    tools.push({
      name: "northstar.queryModule",
      args: {
        module: target.module,
        question,
        ...(target.viewId ? { viewId: target.viewId } : {}),
        ...(target.pageLabel ? { pageLabel: target.pageLabel } : {}),
        ...(target.focus ? { focus: target.focus } : {}),
      },
      domain: "operations",
      module: target.module,
      catalogueModuleId: target.catalogueModuleId,
      subModuleId: target.subModuleId,
      isModuleRead: true,
    });

    const directTool = nuanceDirectReadToolForTarget(target, question);
    if (directTool) {
      tools.push({
        name: directTool.name,
        args: directTool.args,
        domain: "operations",
        module: target.module,
        catalogueModuleId: target.catalogueModuleId,
        subModuleId: target.subModuleId,
        isModuleRead: true,
      });
    }
  }
  return tools;
}

function moduleReadAllowed(
  tool: DataTool,
  question: string,
  permissions: ReturnType<typeof entitlementsFromOperator>,
) {
  if (!tool.module || !nuanceModuleAllowed(tool.module, permissions)) return false;
  // Payroll exposes compensation aggregates and therefore requires both HR and
  // financial access, not merely access to the HR dashboard.
  if (/\bpayroll\b/i.test(question)) {
    return permissions.canAccessHr && permissions.canAccessFinancials;
  }
  return true;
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
      dataGaps: [
        ...(Array.isArray(result.dataGaps) ? result.dataGaps : []),
        ...(Array.isArray(first?.dataGaps)
          ? first.dataGaps.filter((item): item is string => typeof item === "string")
          : []),
      ],
      error: result.error ?? result.message ?? undefined,
    };
  }

  let safeItems: Record<string, unknown>[] = [];
  if (name === "searchFiles") {
    safeItems = items.slice(0, 10).map(({ name: fileName, mimeType, extension, sizeBytes }) => ({
      name: fileName,
      mimeType,
      extension,
      sizeBytes,
    }));
  } else if (name === "contentStudioListTemplates") {
    safeItems = items.slice(0, 10).map(({ id, name: templateName, category, description }) => ({
      id,
      name: templateName,
      category,
      description,
    }));
  } else if (name === "nuance.readEmailThreads") {
    safeItems = items.slice(0, 12).map(
      ({ subject, fromName, receivedAt, status, replyCount, excerpt }) => ({
        subject,
        fromName,
        receivedAt,
        status,
        replyCount,
        excerpt,
      }),
    );
  } else if (name === "nuance.readCalendarEvents") {
    safeItems = items.slice(0, 20).map(
      ({ title, eventType, startsAt, endsAt, clientName, location }) => ({
        title,
        eventType,
        startsAt,
        endsAt,
        clientName,
        location,
      }),
    );
  } else if (name === "nuance.readMessages") {
    safeItems = items.slice(0, 20).map(
      ({ operatorName, content, createdAt, room, messageType }) => ({
        operatorName,
        content,
        createdAt,
        room,
        messageType,
      }),
    );
  } else if (name === "nuance.readWorkPackages") {
    safeItems = items.slice(0, 20).map(
      ({ title, status, priority, ownerName, taskCount, completedTaskCount, progressPct }) => ({
        title,
        status,
        priority,
        ownerName,
        taskCount,
        completedTaskCount,
        progressPct,
      }),
    );
  } else if (name === "nuance.readTechnicalFiles") {
    safeItems = items.slice(0, 20).map(
      ({ title, category, status, programRef, currentVersion, updatedAt }) => ({
        title,
        category,
        status,
        programRef,
        currentVersion,
        updatedAt,
      }),
    );
  } else if (name === "nuance.readEngineeringSops") {
    safeItems = items.slice(0, 20).map(
      ({ name: sopName, title, number, status, category, version, progressPct, dueDate }) => ({
        name: sopName ?? title,
        number,
        status,
        category,
        version,
        progressPct,
        dueDate,
      }),
    );
  } else if (name === "searchCRM") {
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
  const workspaceId = business.workspace.id ?? undefined;
  if (tool.name === "nuance.readEmailThreads") {
    const { listInfoEmailThreads } = await import("@/lib/internal-info-email-service");
    const query = explicitSearchPhrase(String(tool.args.query ?? "")).toLowerCase();
    const threads = await listInfoEmailThreads({ workspaceId });
    const filtered = query
      ? threads.filter((thread) =>
          [thread.subject, thread.fromName, ...thread.messages.map((message) => message.body)]
            .join(" ")
            .toLowerCase()
            .includes(query),
        )
      : threads;
    return {
      status: "ok",
      source: ["workspace-scoped internal email threads"],
      total: filtered.length,
      summary: { matched: filtered.length, shown: Math.min(filtered.length, 12) },
      items: filtered.slice(0, 12).map((thread) => ({
        subject: thread.subject,
        fromName: thread.fromName,
        receivedAt: thread.receivedAt,
        status: thread.status,
        replyCount: thread.replyCount,
        excerpt: thread.messages.at(-1)?.body.slice(0, 280) ?? "",
      })),
    };
  }
  if (tool.name === "nuance.readCalendarEvents") {
    const { listCalendarEvents } = await import("@/lib/internal-calendar-service");
    const query = explicitSearchPhrase(String(tool.args.query ?? "")).toLowerCase();
    const events = await listCalendarEvents(undefined, undefined, { workspaceId });
    const filtered = query
      ? events.filter((event) =>
          [event.title, event.clientName, event.location, event.eventType]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(query),
        )
      : events;
    return {
      status: "ok",
      source: ["workspace-scoped internal calendar events"],
      total: filtered.length,
      summary: { matched: filtered.length, shown: Math.min(filtered.length, 20) },
      items: filtered.slice(0, 20),
    };
  }
  if (tool.name === "nuance.readMessages") {
    const { listMessages } = await import("@/lib/internal-messaging-service");
    const query = explicitSearchPhrase(String(tool.args.query ?? "")).toLowerCase();
    const messages = await listMessages({ limit: 100 }, { workspaceId });
    const filtered = query
      ? messages.filter((message) =>
          [message.operatorName, message.content, message.room]
            .join(" ")
            .toLowerCase()
            .includes(query),
        )
      : messages;
    return {
      status: "ok",
      source: ["workspace-scoped internal messages"],
      total: filtered.length,
      summary: { matched: filtered.length, shown: Math.min(filtered.length, 20) },
      items: filtered.slice(-20).reverse(),
    };
  }
  if (tool.name === "nuance.readWorkPackages") {
    const { listWorkPackages } = await import("@/lib/internal-work-packages/service");
    const query = explicitSearchPhrase(String(tool.args.query ?? ""));
    const packages = await listWorkPackages({ workspaceId }, { search: query });
    return {
      status: "ok",
      source: ["workspace-scoped internal work packages"],
      total: packages.length,
      summary: { matched: packages.length, shown: Math.min(packages.length, 20) },
      items: packages.slice(0, 20).map((item) => ({
        ...item,
        title: item.name,
      })),
    };
  }
  if (tool.name === "nuance.readTechnicalFiles") {
    const { listTechnicalFiles } = await import("@/lib/engineering-technical-files/service");
    const files = await listTechnicalFiles(
      { workspaceId },
      { search: explicitSearchPhrase(String(tool.args.query ?? "")) },
    );
    return {
      status: "ok",
      source: ["workspace-scoped engineering technical files"],
      total: files.length,
      summary: { matched: files.length, shown: Math.min(files.length, 20) },
      items: files.slice(0, 20),
    };
  }
  if (tool.name === "nuance.readEngineeringSops") {
    const featureId = String(tool.args.featureId ?? "");
    const {
      listEngineeringSopRuns,
      listEngineeringSopTasks,
      listEngineeringSops,
    } = await import("@/lib/engineering-sop/service");
    const scope = { workspaceId };
    const [sops, runs, tasks] = await Promise.all([
      listEngineeringSops(scope),
      listEngineeringSopRuns(scope, true),
      listEngineeringSopTasks(scope),
    ]);
    let items: Record<string, unknown>[];
    if (featureId.endsWith("templates")) {
      items = (await listEngineeringSops(scope, { templatesOnly: true })).map((sop) => ({
        title: sop.title,
        number: sop.number,
        status: sop.status,
        category: sop.category,
        version: sop.version,
      }));
    } else if (featureId.endsWith("tasks")) {
      items = tasks.map((task) => ({ ...task }));
    } else if (featureId.endsWith("runs")) {
      items = runs.map((run) => ({ ...run }));
    } else if (featureId.endsWith("reviews")) {
      items = (await listEngineeringSops(scope, { status: "In Review" })).map((sop) => ({
        title: sop.title,
        number: sop.number,
        status: sop.status,
        category: sop.category,
        version: sop.version,
      }));
    } else if (featureId.endsWith("reports")) {
      items = [{
        publishedProcedures: sops.filter((sop) => sop.status === "Approved").length,
        inReview: sops.filter((sop) => sop.status === "In Review").length,
        activeRuns: runs.length,
        openTasks: tasks.length,
      }];
    } else {
      items = sops.map((sop) => ({
        title: sop.title,
        number: sop.number,
        status: sop.status,
        category: sop.category,
        version: sop.version,
      }));
    }
    return {
      status: "ok",
      source: ["workspace-scoped engineering SOP catalogue and workflow"],
      total: items.length,
      summary: {
        procedures: sops.length,
        activeRuns: runs.length,
        tasks: tasks.length,
        shown: Math.min(items.length, 20),
      },
      items: items.slice(0, 20),
    };
  }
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
    const requestedTargets = resolveNuanceReadTargets(question);
    const allowedTargets = requestedTargets.filter((target) =>
      nuanceModuleAllowed(target.module, entitlements) &&
      (!target.viewId ||
        isViewAllowedForGrants(
          target.viewId as Parameters<typeof isViewAllowedForGrants>[0],
          entitlements.allowedViews,
        )) &&
      (!/\bpayroll\b/i.test(question) ||
        (entitlements.canAccessHr && entitlements.canAccessFinancials)),
    );
    const restrictedModules = requestedTargets
      .filter((target) => !allowedTargets.includes(target))
      .map((target) => target.subModuleId ?? target.catalogueModuleId ?? target.module);
    const modules = [...new Set(allowedTargets.map((target) => target.module))];
    const requestedTools = toolsFor(question, domains, allowedTargets);
    const allowedTools = requestedTools.filter(
      (tool) =>
        (tool.isModuleRead && moduleReadAllowed(tool, question, entitlements)) ||
        (!tool.isModuleRead && domainAllowed(tool.domain, entitlements)),
    );
    const blockedDomains = [...new Set(requestedTools
      .filter((tool) => !tool.isModuleRead && !domainAllowed(tool.domain, entitlements))
      .map((tool) => tool.domain))];

    const settled = await Promise.all(
      allowedTools.map(async (tool) => {
        try {
          const value = await runBusinessTool(tool, business);
          return publicEvidence(tool.name, resultRecord(value), true);
        } catch (error) {
          console.error(`[Nuance module read] ${tool.name} failed`, error);
          return publicEvidence(
            tool.name,
            {
              status: "error",
              source: [],
              total: 0,
              summary: {},
              items: [],
              dataGaps: ["This module source is unavailable for the current workspace session."],
              error: "This module source is unavailable for the current workspace session.",
            },
            true,
          );
        }
      }),
    );

    return NextResponse.json({
      question,
      workspace: { slug: DEMO_WORKSPACE_SLUG, name: business.workspace.name },
      retrievedAt: new Date().toISOString(),
      domains,
      modules,
      targets: allowedTargets.map((target) => ({
        module: target.module,
        feature: target.subModuleId ?? null,
        viewId: target.viewId ?? null,
      })),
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
