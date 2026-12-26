/**
 * Northstar Demo — Executive Intelligence (Chief of Staff analysis from demo fixtures).
 */

import "server-only";

import { formatNorthstarDemoMoney, formatNorthstarDemoMoneyCompact } from "@/lib/demo/northstar-money";
import {
  NORTHSTAR_BOARD_ACTIONS,
  NORTHSTAR_BOARD_MEETINGS,
  NORTHSTAR_BOARD_RISKS,
  NORTHSTAR_BOARD_DIRECTORS,
  type DemoBoardAction,
} from "@/lib/demo/board-data";
import {
  NORTHSTAR_ENGINEERING_MILESTONES,
  NORTHSTAR_ENGINEERING_PROGRAMS,
  NORTHSTAR_ENGINEERING_RISKS,
  NORTHSTAR_ENGINEERING_TEAM,
  getNorthstarEngineeringSummary,
} from "@/lib/demo/engineering-data";
import {
  buildNorthstarClientIntelligence,
  buildNorthstarCompanyIntelligence,
  buildNorthstarMarketIntelligence,
} from "@/lib/demo/northstar-intelligence";
import {
  NORTHSTAR_CASH_GBP,
  NORTHSTAR_MONTHLY_OPEX,
  NORTHSTAR_MONTHLY_REVENUE,
  NORTHSTAR_NET_PROFIT_YTD,
  NORTHSTAR_REVENUE_YTD,
  northstarDemoAsAtLabel,
  northstarGrossMarginPct,
  northstarReportingPlMonthLabel,
  northstarYtdPeriodLabel,
} from "@/lib/demo/northstar-financial-model";
import { buildNorthstarBoardPackData } from "@/lib/demo/northstar-board-pack-model";
import {
  getNorthstarFundraisingPipeline,
  getNorthstarGrantApplications,
} from "@/lib/demo/module-fixtures";
import { buildNorthstarHeadcountGrowthSummary } from "@/lib/demo/northstar-hr-headcount-history";
import { readNorthstarEaModule, type NorthstarModuleReadOptions } from "@/lib/demo/northstar-ea-module-reads";
import { NORTHSTAR_SEED_TARGET_GBP } from "@/lib/demo/fundraising-data";
import { getNorthstarSupportTickets } from "@/lib/demo/northstar-api-fixtures";
import { buildNorthstarEngineeringSopCatalogue } from "@/lib/engineering-sop/northstar-seed";
import {
  type NorthstarModuleId,
} from "@/lib/demo/northstar-module-id";

export type { NorthstarModuleId } from "@/lib/demo/northstar-module-id";
export { resolveNorthstarModuleId } from "@/lib/demo/northstar-module-id";

export type NorthstarHealthStatus = "Green" | "Amber" | "Red";

export type NorthstarHealthDimension = {
  id: "financial" | "commercial" | "operational" | "governance" | "overall";
  label: string;
  status: NorthstarHealthStatus;
  reasoning: string;
};

export type NorthstarExecutiveBriefing = {
  asOf: string;
  nextBoardMeeting: string | null;
  organisationStatus: NorthstarHealthStatus;
  organisationStatusReason: string;
  financialSummary: string[];
  commercialSummary: string[];
  deliverySummary: string[];
  risksRequiringAttention: string[];
  openActions: string[];
  strategicIssues: string[];
  recommendedActions: string[];
};

export type NorthstarOrgHealthAssessment = {
  asOf: string;
  overall: NorthstarHealthStatus;
  dimensions: NorthstarHealthDimension[];
  summary: string;
};

export type NorthstarActionCentreQuery =
  | "overdue"
  | "due_this_week"
  | "by_owner"
  | "open"
  | "all";

export type NorthstarActionCentreResult = {
  asOf: string;
  query: NorthstarActionCentreQuery;
  headline: string;
  actions: Array<{
    id: string;
    title: string;
    owner: string;
    due: string;
    status: string;
  }>;
  ownerLoads?: Array<{ owner: string; count: number; overdue: number }>;
};

export type NorthstarBoardInsightsFocus =
  | "decisions"
  | "deteriorating"
  | "improving"
  | "risks"
  | "financial"
  | "engineering"
  | "clients"
  | "agenda"
  | "general";

export type NorthstarBoardInsights = {
  asOf: string;
  focus: NorthstarBoardInsightsFocus;
  headline: string;
  decisionsRequired: string[];
  deteriorating: string[];
  improving: string[];
  topRisks: string[];
  financial: string[];
  engineering: string[];
  clients: string[];
  recommendedDiscussion: string[];
};

const NORTHSTAR_EA_READ_ONLY_MODULES = new Set<NorthstarModuleId>([
  "home",
  "executive-assistant",
  "business-central",
  "financials",
  "fundraising",
  "marketing",
  "operations",
  "technology",
  "training",
  "corporate",
  "project-management",
  "productivity",
  "tools",
  "external-client-access",
  "settings",
]);

export type NorthstarModuleQueryResult = {
  asOf: string;
  module: NorthstarModuleId;
  headline: string;
  bullets: string[];
  metrics: Record<string, string | number>;
  navigationHint: string;
  records?: Record<string, unknown>;
  dataGaps?: string[];
};

const AS_OF = "2026-08-16";

function formatGbp(value: number, compact = false): string {
  return compact ? formatNorthstarDemoMoneyCompact(value) : formatNorthstarDemoMoney(value);
}

function worstStatus(...statuses: NorthstarHealthStatus[]): NorthstarHealthStatus {
  if (statuses.includes("Red")) return "Red";
  if (statuses.includes("Amber")) return "Amber";
  return "Green";
}

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isOverdue(dueDate: string, asOf = AS_OF) {
  return dueDate < asOf;
}

function isDueThisWeek(dueDate: string, asOf = AS_OF) {
  return dueDate >= asOf && dueDate <= addDays(asOf, 7);
}

function openBoardActions(): DemoBoardAction[] {
  return NORTHSTAR_BOARD_ACTIONS.filter((a) => a.status !== "closed");
}

export function loadNorthstarExecutiveSnapshot(asOf?: string | null) {
  const meetingDate =
    asOf && /^\d{4}-\d{2}-\d{2}$/.test(asOf)
      ? asOf
      : (NORTHSTAR_BOARD_MEETINGS.find((m) => m.status === "scheduled")?.date ?? AS_OF);
  return buildNorthstarBoardPackData(meetingDate);
}

export function assessNorthstarOrgHealth(asOf?: string | null): NorthstarOrgHealthAssessment {
  const data = loadNorthstarExecutiveSnapshot(asOf);
  const company = buildNorthstarCompanyIntelligence();
  const clients = buildNorthstarClientIntelligence();
  const eng = getNorthstarEngineeringSummary();
  const actions = openBoardActions();
  const overdue = actions.filter((a) => isOverdue(a.dueDate));
  const margin = northstarGrossMarginPct(NORTHSTAR_MONTHLY_REVENUE);
  const runwayMonths = Math.round(NORTHSTAR_CASH_GBP / NORTHSTAR_MONTHLY_OPEX);

  const financial: NorthstarHealthDimension = {
    id: "financial",
    label: "Financial",
    status: runwayMonths < 10 ? "Red" : margin < 52 ? "Amber" : "Green",
    reasoning: `Cash ${formatGbp(NORTHSTAR_CASH_GBP, true)} (~${runwayMonths} mo runway); gross margin ${margin}% vs 58% target; net profit YTD ${formatGbp(NORTHSTAR_NET_PROFIT_YTD, true)}.`,
  };

  const commercial: NorthstarHealthDimension = {
    id: "commercial",
    label: "Commercial",
    status:
      clients.summary.atRisk >= 2
        ? "Red"
        : clients.summary.atRisk >= 1 || clients.summary.renewalNext90Days >= 2
          ? "Amber"
          : "Green",
    reasoning: `${clients.summary.atRisk} at-risk account(s); Sheffield Precision renewal in 87 days; portfolio ARR ${formatGbp(clients.summary.portfolioArrGbp, true)}.`,
  };

  const operational: NorthstarHealthDimension = {
    id: "operational",
    label: "Operational / Delivery",
    status:
      eng.risksCriticalOrHigh >= 2 || eng.programsAtRisk >= 2
        ? "Red"
        : eng.programsAtRisk >= 1 || eng.milestonesAtRisk >= 2
          ? "Amber"
          : "Green",
    reasoning: `${eng.programsAtRisk} programme(s) at risk/delayed; Atlas UAT due ${eng.nextGateDate}; ${eng.risksCriticalOrHigh} critical/high engineering risks open.`,
  };

  const governance: NorthstarHealthDimension = {
    id: "governance",
    label: "Governance",
    status:
      overdue.length >= 2
        ? "Red"
        : overdue.length >= 1 ||
            NORTHSTAR_BOARD_RISKS.filter((r) => r.rating === "Critical" || r.rating === "High")
              .length >= 3
          ? "Amber"
          : "Green",
    reasoning:
      overdue.length > 0
        ? `${overdue.length} overdue board action(s); next board ${NORTHSTAR_BOARD_MEETINGS.find((m) => m.status === "scheduled")?.date ?? "TBC"}.`
        : `Board cadence on track; ${actions.length} open actions.`,
  };

  const overallStatus = worstStatus(
    financial.status,
    commercial.status,
    operational.status,
    governance.status,
  );

  return {
    asOf: data.meetingDate,
    overall: overallStatus,
    dimensions: [
      financial,
      commercial,
      operational,
      governance,
      {
        id: "overall",
        label: "Overall",
        status: overallStatus,
        reasoning: `Organisation status is ${overallStatus} across financial, commercial, operational, and governance.`,
      },
    ],
    summary: company.postureReason,
  };
}

export function buildNorthstarExecutiveBriefing(asOf?: string | null): NorthstarExecutiveBriefing {
  const data = loadNorthstarExecutiveSnapshot(asOf);
  const health = assessNorthstarOrgHealth(asOf);
  const company = buildNorthstarCompanyIntelligence();
  const clients = buildNorthstarClientIntelligence();
  const market = buildNorthstarMarketIntelligence();
  const eng = getNorthstarEngineeringSummary();
  const actions = openBoardActions();
  const pipeline = getNorthstarFundraisingPipeline().filter((d) => d.stage !== "Passed");

  return {
    asOf: data.meetingDate,
    nextBoardMeeting: NORTHSTAR_BOARD_MEETINGS.find((m) => m.status === "scheduled")?.date ?? null,
    organisationStatus: health.overall,
    organisationStatusReason: health.summary,
    financialSummary: [
      `Revenue YTD ${formatGbp(NORTHSTAR_REVENUE_YTD, true)} (${northstarYtdPeriodLabel()}).`,
      `Cash ${formatGbp(NORTHSTAR_CASH_GBP, true)}; monthly opex ${formatGbp(NORTHSTAR_MONTHLY_OPEX, true)}.`,
      `Gross margin ${northstarGrossMarginPct(NORTHSTAR_MONTHLY_REVENUE)}% in ${northstarReportingPlMonthLabel()} — target 58%.`,
      data.financialInsights.cash.assessment,
    ],
    commercialSummary: [
      `${clients.summary.activeAccounts} active accounts; ${clients.summary.atRisk} at-risk.`,
      `Sheffield Precision — health score 41; renewal in 87 days; 8 open support tickets.`,
      `Seed pipeline ${pipeline.length} active investors toward ${formatGbp(NORTHSTAR_SEED_TARGET_GBP, true)} target.`,
    ],
    deliverySummary: [
      `Atlas Monitoring Platform delayed — ${eng.programsAtRisk} programmes at risk; UAT sign-off ${eng.nextGateDate}.`,
      `Voltex lead time +6 weeks — root cause of Sheffield slippage and margin compression.`,
      `Firmware QA backlog — 3-week validation queue blocking Bristol onboarding.`,
    ],
    risksRequiringAttention: [
      ...NORTHSTAR_BOARD_RISKS.filter((r) => r.rating === "High" || r.rating === "Critical")
        .slice(0, 3)
        .map((r) => `${r.title} (${r.owner})`),
      ...company.deliverySignals
        .filter((s) => s.severity === "critical" || s.severity === "high")
        .slice(0, 2)
        .map((s) => s.title),
    ],
    openActions: actions.slice(0, 6).map((a) => `${a.title} — ${a.owner}, due ${a.dueDate}`),
    strategicIssues: [
      "Margin recovery to 58% gross margin by Q4.",
      "Atlas go-live and Sheffield retention — largest ARR concentration (~22%).",
      "Seed round execution — Midlands Growth Partners term sheet in progress.",
      market.signals[0]?.title ?? "SenseForge competitive pricing pressure in EU mid-market.",
    ],
    recommendedActions: company.priorityActions.slice(0, 4).map((a) => a.title),
  };
}

export function formatNorthstarExecutiveBriefingText(briefing: NorthstarExecutiveBriefing): string {
  const lines = [
    `Northstar executive briefing — ${briefing.organisationStatus} overall`,
    `As of ${briefing.asOf}${briefing.nextBoardMeeting ? ` · Next board ${briefing.nextBoardMeeting}` : ""}`,
    "",
    briefing.organisationStatusReason,
    "",
    "Financial",
    ...briefing.financialSummary.map((l) => `• ${l}`),
    "",
    "Commercial",
    ...briefing.commercialSummary.map((l) => `• ${l}`),
    "",
    "Delivery",
    ...briefing.deliverySummary.map((l) => `• ${l}`),
    "",
    "Risks requiring attention",
    ...briefing.risksRequiringAttention.map((l) => `• ${l}`),
    "",
    "Recommended actions",
    ...briefing.recommendedActions.map((l) => `• ${l}`),
  ];
  return lines.join("\n");
}

export function formatNorthstarOrgHealthText(health: NorthstarOrgHealthAssessment): string {
  const lines = [
    `Organisation health — ${health.overall} overall (as of ${health.asOf})`,
    "",
    health.summary,
    "",
    ...health.dimensions
      .filter((d) => d.id !== "overall")
      .map((d) => `${d.label}: ${d.status} — ${d.reasoning}`),
  ];
  return lines.join("\n");
}

export function queryNorthstarActionCentre(
  query: NorthstarActionCentreQuery,
): NorthstarActionCentreResult {
  const all = NORTHSTAR_BOARD_ACTIONS;
  let filtered = all.filter((a) => a.status !== "closed");

  if (query === "overdue") {
    filtered = filtered.filter((a) => isOverdue(a.dueDate));
  } else if (query === "due_this_week") {
    filtered = filtered.filter((a) => isDueThisWeek(a.dueDate));
  } else if (query === "open") {
    filtered = filtered.filter((a) => a.status === "open" || a.status === "in_progress");
  }

  if (query === "by_owner") {
    const loads = new Map<string, { count: number; overdue: number }>();
    for (const action of filtered) {
      const row = loads.get(action.owner) ?? { count: 0, overdue: 0 };
      row.count += 1;
      if (isOverdue(action.dueDate)) row.overdue += 1;
      loads.set(action.owner, row);
    }
    const ownerLoads = [...loads.entries()]
      .map(([owner, row]) => ({ owner, ...row }))
      .sort((a, b) => b.count - a.count);
    return {
      asOf: AS_OF,
      query,
      headline: "Board action owners by open load",
      actions: [],
      ownerLoads,
    };
  }

  const headline =
    query === "overdue"
      ? `${filtered.length} overdue board action(s)`
      : query === "due_this_week"
        ? `${filtered.length} board action(s) due this week`
        : `${filtered.length} open board action(s)`;

  return {
    asOf: AS_OF,
    query,
    headline,
    actions: filtered.map((a) => ({
      id: a.id,
      title: a.title,
      owner: a.owner,
      due: a.dueDate,
      status: a.status === "in_progress" ? "In progress" : a.status,
    })),
  };
}

export function formatNorthstarActionCentreText(result: NorthstarActionCentreResult): string {
  const lines = [result.headline, `As of ${result.asOf}`, ""];
  if (result.ownerLoads?.length) {
    for (const row of result.ownerLoads) {
      lines.push(`• ${row.owner}: ${row.count} open${row.overdue ? ` (${row.overdue} overdue)` : ""}`);
    }
  } else if (result.actions.length) {
    for (const a of result.actions) {
      lines.push(`• ${a.title} — ${a.owner}, due ${a.due} (${a.status})`);
    }
  } else {
    lines.push("No matching actions on the current register.");
  }
  return lines.join("\n");
}

export function buildNorthstarBoardInsights(
  focus: NorthstarBoardInsightsFocus,
): NorthstarBoardInsights {
  const data = loadNorthstarExecutiveSnapshot();
  const clients = buildNorthstarClientIntelligence();
  const eng = getNorthstarEngineeringSummary();
  const scheduled = NORTHSTAR_BOARD_MEETINGS.find((m) => m.status === "scheduled");

  const insights: NorthstarBoardInsights = {
    asOf: data.meetingDate,
    focus,
    headline: "Northstar board discussion topics",
    decisionsRequired: scheduled?.agenda.slice(0, 4) ?? data.strategicTopics.map((t) => t.decisionRequired),
    deteriorating: NORTHSTAR_BOARD_RISKS.filter((r) => r.trend === "up").map((r) => r.title),
    improving: NORTHSTAR_BOARD_RISKS.filter((r) => r.trend === "down").map((r) => r.title),
    topRisks: NORTHSTAR_BOARD_RISKS.filter((r) => r.rating === "High" || r.rating === "Critical")
      .slice(0, 5)
      .map((r) => `${r.title} (${r.owner})`),
    financial: [
      `Cash ${formatGbp(NORTHSTAR_CASH_GBP, true)}; revenue YTD ${formatGbp(NORTHSTAR_REVENUE_YTD, true)}.`,
      `Gross margin ${northstarGrossMarginPct(NORTHSTAR_MONTHLY_REVENUE)}% — recovery programme to 58% target.`,
      data.financialInsights.cash.assessment,
    ],
    engineering: [
      `${eng.programsAtRisk} programme(s) at risk; next gate ${eng.nextGateLabel} (${eng.nextGateDate}).`,
      `${eng.risksCriticalOrHigh} critical/high engineering risks; ${eng.milestonesAtRisk} milestones at risk.`,
    ],
    clients: clients.rows
      .filter((r) => r.healthBand !== "healthy")
      .slice(0, 4)
      .map((r) => `${r.name} — score ${r.healthScore} — ${r.issues[0] ?? "monitor"}`),
    recommendedDiscussion: data.strategicTopics.map((t) => t.issue),
  };

  if (focus === "engineering") insights.headline = "Engineering & Atlas delivery — board focus";
  if (focus === "financial") insights.headline = "Financial overview — board focus";
  if (focus === "clients") insights.headline = "Client retention & commercial — board focus";
  if (focus === "risks") insights.headline = "Risk register — board focus";

  return insights;
}

export function formatNorthstarBoardInsightsText(insights: NorthstarBoardInsights): string {
  const sections: Array<[string, string[]]> = [
    ["Decisions / agenda", insights.decisionsRequired],
    ["Top risks", insights.topRisks],
    ["Financial", insights.financial],
    ["Engineering", insights.engineering],
    ["Clients", insights.clients],
    ["Recommended discussion", insights.recommendedDiscussion],
  ];
  const lines = [insights.headline, `As of ${insights.asOf}`, ""];
  for (const [title, items] of sections) {
    if (!items.length) continue;
    lines.push(title, ...items.map((l) => `• ${l}`), "");
  }
  return lines.join("\n").trim();
}

export function queryNorthstarModule(
  module: NorthstarModuleId,
  questionOrOptions?: string | NorthstarModuleReadOptions,
  legacyFocus?: string,
): NorthstarModuleQueryResult {
  const options: NorthstarModuleReadOptions =
    typeof questionOrOptions === "string"
      ? { question: questionOrOptions, focus: legacyFocus }
      : (questionOrOptions ?? {});

  if (NORTHSTAR_EA_READ_ONLY_MODULES.has(module)) {
    return readNorthstarEaModule(module, options);
  }

  if (
    module === "qms" ||
    module === "hr"
  ) {
    const enhanced = readNorthstarEaModule(module, options);
    if (enhanced.bullets.length > 0) return enhanced;
  }

  const asOf = northstarDemoAsAtLabel();
  const company = buildNorthstarCompanyIntelligence();
  const clients = buildNorthstarClientIntelligence();
  const market = buildNorthstarMarketIntelligence();
  const eng = getNorthstarEngineeringSummary();
  const pipeline = getNorthstarFundraisingPipeline().filter((d) => d.stage !== "Passed");
  const pipelineGbp = pipeline.reduce((sum, d) => sum + d.amountGbp, 0);
  const grants = getNorthstarGrantApplications();
  const scheduled = NORTHSTAR_BOARD_MEETINGS.find((m) => m.status === "scheduled");
  const focus = [
    options.focus,
    options.viewId,
    options.pageLabel,
    options.question,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  switch (module) {
    case "financials":
      return {
        asOf,
        module,
        headline: `Revenue YTD ${formatGbp(NORTHSTAR_REVENUE_YTD, true)} · margin ${northstarGrossMarginPct(NORTHSTAR_MONTHLY_REVENUE)}% · cash ${formatGbp(NORTHSTAR_CASH_GBP, true)}`,
        bullets: [
          `Net profit YTD ${formatGbp(NORTHSTAR_NET_PROFIT_YTD, true)}.`,
          ...company.costDrivers.slice(0, 3).map((c) => `${c.label}: ${formatGbp(c.amountGbp, true)} — ${c.detail}`),
          company.marginHistory[company.marginHistory.length - 1]?.note ?? "Margin recovery path to 58%.",
        ],
        metrics: {
          revenueYtd: NORTHSTAR_REVENUE_YTD,
          grossMarginPct: northstarGrossMarginPct(NORTHSTAR_MONTHLY_REVENUE),
          cashGbp: NORTHSTAR_CASH_GBP,
          monthlyOpex: NORTHSTAR_MONTHLY_OPEX,
        },
        navigationHint: "Financials → Overview / General Ledger / Bank",
        records: { companyIntelligence: company },
      };
    case "engineering":
      if (/capacity|team|people|utili[sz]ation/.test(focus)) {
        return {
          asOf,
          module,
          headline: `Engineering capacity — ${NORTHSTAR_ENGINEERING_TEAM.length} team members · ${eng.avgUtilizationPct}% average utilization`,
          bullets: NORTHSTAR_ENGINEERING_TEAM.slice(0, 8).map(
            (person) =>
              `${person.name} — ${person.discipline} — ${person.allocationPct}% allocated to ${person.primaryProgram}`,
          ),
          metrics: {
            teamMembers: NORTHSTAR_ENGINEERING_TEAM.length,
            averageUtilizationPct: eng.avgUtilizationPct,
          },
          navigationHint: "Engineering → Team & Capacity",
          records: { team: NORTHSTAR_ENGINEERING_TEAM },
        };
      }
      if (/risk/.test(focus)) {
        return {
          asOf,
          module,
          headline: `${NORTHSTAR_ENGINEERING_RISKS.length} engineering risks recorded`,
          bullets: NORTHSTAR_ENGINEERING_RISKS.slice(0, 8).map(
            (risk) => `${risk.title} — ${risk.severity} — ${risk.status} — owner ${risk.owner}`,
          ),
          metrics: {
            total: NORTHSTAR_ENGINEERING_RISKS.length,
            criticalOrHigh: eng.risksCriticalOrHigh,
          },
          navigationHint: "Engineering → Risks",
          records: { risks: NORTHSTAR_ENGINEERING_RISKS },
        };
      }
      if (/milestone|program|programme/.test(focus)) {
        return {
          asOf,
          module,
          headline: `${NORTHSTAR_ENGINEERING_PROGRAMS.length} engineering programmes · ${NORTHSTAR_ENGINEERING_MILESTONES.length} milestones`,
          bullets: [
            ...NORTHSTAR_ENGINEERING_PROGRAMS.slice(0, 5).map(
              (program) =>
                `${program.name} — ${program.status.replace("_", " ")} — ${program.progressPct}% — next ${program.nextGate} (${program.nextGateDate})`,
            ),
            ...NORTHSTAR_ENGINEERING_MILESTONES
              .filter((milestone) => milestone.status !== "done")
              .slice(0, 4)
              .map((milestone) => `${milestone.programName}: ${milestone.title} — ${milestone.status} — ${milestone.dueDate}`),
          ],
          metrics: {
            programmes: NORTHSTAR_ENGINEERING_PROGRAMS.length,
            milestones: NORTHSTAR_ENGINEERING_MILESTONES.length,
            atRisk: eng.programsAtRisk,
          },
          navigationHint: "Engineering → Programs & Milestones",
          records: {
            programs: NORTHSTAR_ENGINEERING_PROGRAMS,
            milestones: NORTHSTAR_ENGINEERING_MILESTONES,
          },
        };
      }
      if (/sop|standard operating|procedure/.test(focus)) {
        const catalogue = buildNorthstarEngineeringSopCatalogue();
        return {
          asOf,
          module,
          headline: `Engineering SOP catalogue — ${catalogue.length} procedures and templates`,
          bullets: catalogue.slice(0, 10).map(
            (sop) => `${sop.number} — ${sop.title} — ${sop.status} — v${sop.version}`,
          ),
          metrics: {
            procedures: catalogue.length,
            approved: catalogue.filter((sop) => sop.status === "Approved").length,
            templates: catalogue.filter((sop) => sop.isTemplate).length,
          },
          navigationHint: "Engineering → SOP Library / Tasks / Runs / Reviews",
          records: {
            procedures: catalogue.map(({ id, number, title, status, category, version, isTemplate }) => ({
              id,
              number,
              title,
              status,
              category,
              version,
              isTemplate,
            })),
          },
        };
      }
      if (/technical file/.test(focus)) {
        return {
          asOf,
          module,
          headline: "Engineering Technical Files use a workspace-scoped live read",
          bullets: [
            "The bridge reads technical-file metadata through the current workspace service; binary file contents are not returned.",
          ],
          metrics: {},
          navigationHint: "Engineering → Technical Files",
        };
      }
      return {
        asOf,
        module,
        headline: `Atlas UAT due ${eng.nextGateDate}; ${eng.programsAtRisk} programme(s) at risk`,
        bullets: [
          ...NORTHSTAR_ENGINEERING_PROGRAMS.filter((p) => p.status !== "complete")
            .slice(0, 4)
            .map(
              (p) =>
                `${p.name} — ${p.status.replace("_", " ")} — ${p.progressPct}% — ${p.nextGate} (${p.nextGateDate})`,
            ),
          ...NORTHSTAR_ENGINEERING_RISKS.filter((r) => r.severity === "critical" || r.severity === "high")
            .slice(0, 2)
            .map((r) => `Risk: ${r.title} (${r.severity})`),
        ],
        metrics: {
          programsAtRisk: eng.programsAtRisk,
          milestonesAtRisk: eng.milestonesAtRisk,
          risksCriticalOrHigh: eng.risksCriticalOrHigh,
          utilizationPct: eng.avgUtilizationPct,
        },
        navigationHint: "Engineering → Overview / Programmes & Milestones / Risks",
        records: { overview: eng, programs: NORTHSTAR_ENGINEERING_PROGRAMS },
      };
    case "fundraising":
      return {
        asOf,
        module,
        headline: `Seed round ${formatGbp(pipelineGbp, true)} active pipeline vs ${formatGbp(NORTHSTAR_SEED_TARGET_GBP, true)} target`,
        bullets: pipeline.slice(0, 5).map(
          (d) => `${d.firm} (${d.stage}) — ${formatGbp(d.amountGbp, true)} — ${d.owner}`,
        ),
        metrics: {
          activeDeals: pipeline.length,
          targetGbp: NORTHSTAR_SEED_TARGET_GBP,
          pipelineGbp,
        },
        navigationHint: "Fundraising → Pipeline / Investors / Data Rooms",
        records: { deals: pipeline },
      };
    case "grants":
      return {
        asOf,
        module,
        headline: `${grants.length} grant applications — UK & EU programmes`,
        bullets: grants
          .slice(0, 5)
          .map(
            (g) =>
              `${g.programme} (${g.status}) — ${formatGbp(g.amountEur, true)} — ${g.region} — ${g.owner}`,
          ),
        metrics: {
          totalApplications: grants.length,
          approved: grants.filter((g) => g.status === "Approved").length,
          underReview: grants.filter((g) => g.status === "Under Review" || g.status === "Submitted").length,
        },
        navigationHint: "Fundraising → Grants",
        records: { grants },
      };
    case "board":
      if (/member|director|roster/.test(focus)) {
        return {
          asOf,
          module,
          headline: `${NORTHSTAR_BOARD_DIRECTORS.length} Northstar board members`,
          bullets: NORTHSTAR_BOARD_DIRECTORS.map(
            (director) => `${director.name} — ${director.role} (${director.type})`,
          ),
          metrics: { members: NORTHSTAR_BOARD_DIRECTORS.length },
          navigationHint: "Board → Board Members",
          records: { members: NORTHSTAR_BOARD_DIRECTORS },
        };
      }
      if (/minute|decision/.test(focus)) {
        const meetingsWithDecisions = NORTHSTAR_BOARD_MEETINGS.filter(
          (meeting) => meeting.decisions.length > 0,
        );
        return {
          asOf,
          module,
          headline: `${meetingsWithDecisions.length} board meetings have recorded minutes and decisions`,
          bullets: meetingsWithDecisions.slice(0, 6).map(
            (meeting) =>
              `${meeting.date} — ${meeting.title}: ${meeting.minutesSummary} Decisions: ${meeting.decisions.join("; ")}`,
          ),
          metrics: { meetingsWithDecisions: meetingsWithDecisions.length },
          navigationHint: "Board → Minutes & Decisions",
          records: { meetings: meetingsWithDecisions },
        };
      }
      if (/risk/.test(focus)) {
        return {
          asOf,
          module,
          headline: `${NORTHSTAR_BOARD_RISKS.length} risks in the board register`,
          bullets: NORTHSTAR_BOARD_RISKS.slice(0, 8).map(
            (risk) => `${risk.title} — ${risk.rating} — owner ${risk.owner} — trend ${risk.trend}`,
          ),
          metrics: {
            total: NORTHSTAR_BOARD_RISKS.length,
            highOrCritical: NORTHSTAR_BOARD_RISKS.filter(
              (risk) => risk.rating === "High" || risk.rating === "Critical",
            ).length,
          },
          navigationHint: "Board → Risk Register",
          records: { risks: NORTHSTAR_BOARD_RISKS },
        };
      }
      if (/meeting/.test(focus)) {
        return {
          asOf,
          module,
          headline: `${NORTHSTAR_BOARD_MEETINGS.length} board meetings recorded`,
          bullets: NORTHSTAR_BOARD_MEETINGS.map(
            (meeting) => `${meeting.date} — ${meeting.title} — ${meeting.status} — ${meeting.location}`,
          ),
          metrics: {
            meetings: NORTHSTAR_BOARD_MEETINGS.length,
            scheduled: NORTHSTAR_BOARD_MEETINGS.filter((meeting) => meeting.status === "scheduled").length,
          },
          navigationHint: "Board → Meetings",
          records: { meetings: NORTHSTAR_BOARD_MEETINGS },
        };
      }
      if (/pack|deck/.test(focus)) {
        const availablePacks = NORTHSTAR_BOARD_MEETINGS.filter((meeting) => meeting.packAvailable);
        return {
          asOf,
          module,
          headline: `${availablePacks.length} board meeting packs are marked available`,
          bullets: availablePacks.map(
            (meeting) => `${meeting.date} — ${meeting.title} — ${meeting.status}`,
          ),
          metrics: { availablePacks: availablePacks.length },
          navigationHint: "Board → Board deck",
          records: { meetings: availablePacks },
        };
      }
      return {
        asOf,
        module,
        headline: scheduled?.title ?? "Board governance snapshot",
        bullets: [
          `Next meeting ${scheduled?.date ?? "TBC"} — ${openBoardActions().length} open actions.`,
          ...NORTHSTAR_BOARD_RISKS.filter((r) => r.rating === "High" || r.rating === "Critical")
            .slice(0, 3)
            .map((r) => `Risk: ${r.title}`),
          ...NORTHSTAR_BOARD_DIRECTORS.slice(0, 3).map(
            (director) => `Board member: ${director.name} — ${director.role}`,
          ),
        ],
        metrics: {
          openActions: openBoardActions().length,
          highRisks: NORTHSTAR_BOARD_RISKS.filter((r) => r.rating === "High" || r.rating === "Critical")
            .length,
        },
        navigationHint: "Board → Meetings / Actions / Risk Register",
        records: { meetings: NORTHSTAR_BOARD_MEETINGS, actions: openBoardActions() },
      };
    case "clients":
      return {
        asOf,
        module,
        headline: `${clients.summary.atRisk} at-risk · ${clients.summary.activeAccounts} active accounts`,
        bullets: clients.rows
          .slice(0, 5)
          .map(
            (r) =>
              `${r.name} — health ${r.healthScore} (${r.healthBand}) — ARR ${formatGbp(r.arrGbp, true)} — ${r.issues[0] ?? "stable"}`,
          ),
        metrics: {
          atRisk: clients.summary.atRisk,
          portfolioArrGbp: clients.summary.portfolioArrGbp,
          renewalNext90Days: clients.summary.renewalNext90Days,
        },
        navigationHint: "Business Central → Clients / Client Intelligence",
        records: { clients: clients.rows },
      };
    case "intelligence":
      if (/intelligence-dashboard/.test(focus)) {
        return {
          asOf,
          module,
          headline: `Intelligence dashboard — company ${company.posture}, clients ${clients.posture}, market ${market.posture}`,
          bullets: [
            company.postureReason,
            clients.postureReason,
            `${market.signals.length} market and regulatory signals recorded.`,
          ],
          metrics: {
            companyPosture: company.posture,
            clientPosture: clients.posture,
            marketPosture: market.posture,
            marketSignals: market.signals.length,
          },
          navigationHint: "Intelligence → Dashboard",
          records: { company, clients, market },
        };
      }
      if (/company/.test(focus)) {
        return {
          asOf,
          module,
          headline: `Company intelligence posture — ${company.posture}`,
          bullets: [
            company.postureReason,
            ...company.deliverySignals.slice(0, 4).map((signal) => `${signal.severity}: ${signal.title} — ${signal.detail}`),
            ...company.priorityActions.slice(0, 3).map((action) => `Priority: ${action.title}`),
          ],
          metrics: {
            posture: company.posture,
            deliverySignals: company.deliverySignals.length,
            priorityActions: company.priorityActions.length,
          },
          navigationHint: "Intelligence → Company Intelligence",
          records: { company },
        };
      }
      if (/client|member/.test(focus) && !/regulatory|alert/.test(focus)) {
        return {
          asOf,
          module,
          headline: `Client intelligence posture — ${clients.posture}`,
          bullets: [
            clients.postureReason,
            ...clients.rows.slice(0, 6).map(
              (client) => `${client.name} — health ${client.healthScore} (${client.healthBand}) — ${client.issues[0] ?? "no active issue recorded"}`,
            ),
            ...clients.priorityActions.slice(0, 3).map((action) => `Priority: ${action.title}`),
          ],
          metrics: {
            posture: clients.posture,
            activeAccounts: clients.summary.activeAccounts,
            atRisk: clients.summary.atRisk,
            renewalNext90Days: clients.summary.renewalNext90Days,
          },
          navigationHint: "Intelligence → Client / Member Intelligence",
          records: { clients: clients.rows, priorityActions: clients.priorityActions },
        };
      }
      if (/market|competitor|regulatory|alert|impact/.test(focus)) {
        const signals = market.signals.filter((signal) =>
          /regulatory|alert|impact/.test(focus)
            ? signal.category === "regulatory"
            : /competitor/.test(focus)
              ? signal.category === "competitive"
              : true,
        );
        const selectedSignals = /alert/.test(focus)
          ? signals.filter((signal) => signal.severity === "high" || signal.severity === "critical")
          : signals;
        return {
          asOf,
          module,
          headline: `${/regulatory/.test(focus) ? "Regulatory intelligence" : /competitor/.test(focus) ? "Competitive intelligence" : "Market intelligence"} — ${selectedSignals.length} relevant signal(s)`,
          bullets: selectedSignals.length
            ? selectedSignals.slice(0, 8).map(
                (signal) =>
                  `${signal.severity} ${signal.category}: ${signal.title} — ${/impact/.test(focus) ? signal.implication : signal.summary}`,
              )
            : ["No high/critical regulatory alerts are present in the current Demo intelligence fixture."],
          metrics: {
            signals: selectedSignals.length,
            highOrCritical: selectedSignals.filter(
              (signal) => signal.severity === "high" || signal.severity === "critical",
            ).length,
          },
          navigationHint: "Intelligence → Market / Regulatory Updates",
          records: { signals },
        };
      }
      return {
        asOf,
        module,
        headline: `Intelligence posture — company ${company.posture}, clients ${clients.posture}, market ${market.posture}`,
        bullets: [
          company.postureReason,
          clients.postureReason,
          market.signals[0]?.title ?? "No critical market signals.",
        ],
        metrics: {
          companyPosture: company.posture,
          clientPosture: clients.posture,
          marketPosture: market.posture,
        },
        navigationHint: "Northstar Intelligence → Company / Client / Market",
        records: { company, clients, market },
      };
    case "hr": {
      const hr = buildNorthstarHeadcountGrowthSummary();
      return {
        asOf: hr.asOf,
        module,
        headline: hr.headline,
        bullets: hr.bullets,
        metrics: {
          headcount2026: hr.series[hr.series.length - 1]?.total ?? 25,
          manchester: hr.locations.find((l) => l.id === "manchester")?.current ?? 0,
          bristol: hr.locations.find((l) => l.id === "bristol")?.current ?? 0,
          austin: hr.locations.find((l) => l.id === "austin")?.current ?? 0,
        },
        navigationHint: "Human Resources → Reports → Headcount",
        records: {
          headcountByYear: hr.series,
          chart: {
            type: "stacked_bar",
            title: "Staff growth by location (year-end FTE)",
            xKey: "year",
            series: [
              { key: "manchester", label: "Manchester" },
              { key: "bristol", label: "Bristol" },
              { key: "austin", label: "Austin" },
            ],
            rows: hr.series,
          },
        },
      };
    }
    case "support": {
      const tickets = getNorthstarSupportTickets().filter((ticket) => !ticket.archived);
      const openTickets = tickets.filter((ticket) => !ticket.closed && ticket.status !== "closed");
      const selectedTickets =
        /closed|resolved/.test(focus)
          ? tickets.filter((ticket) => ticket.closed || ticket.status === "closed")
          : openTickets;
      if (/whatsapp/.test(focus)) {
        return {
          asOf,
          module,
          headline: "WhatsApp support integration status is not in the Demo ticket fixture",
          bullets: [
            "The Support Desk fixture contains ticket records but does not confirm WhatsApp channel connection or delivery status.",
          ],
          metrics: {},
          navigationHint: "Support Desk → WhatsApp Integration",
          dataGaps: ["WhatsApp channel configuration and message delivery status are not connected to Nuance."],
        };
      }
      if (/my tickets|support mine/.test(focus)) {
        return {
          asOf,
          module,
          headline: `${openTickets.length} open support tickets in the shared Demo queue`,
          bullets: [
            "The Nuance module read is not bound to the current agent's ticket assignment identity, so it will not label shared tickets as 'my tickets'.",
            ...openTickets.slice(0, 8).map(
              (ticket) => `${ticket.organisation} — ${ticket.priority} priority — ${ticket.status}: ${ticket.description}`,
            ),
          ],
          metrics: { openTickets: openTickets.length },
          navigationHint: "Support Desk → My support tickets",
          records: { tickets: openTickets },
          dataGaps: ["Per-agent support ticket ownership is not joined to the signed-in Nuance operator."],
        };
      }
      if (/overview|ticket overview/.test(focus)) {
        return {
          asOf,
          module,
          headline: `Support overview — ${openTickets.length} open tickets`,
          bullets: [
            `High priority: ${openTickets.filter((ticket) => ticket.priority === "high").length}.`,
            `Medium priority: ${openTickets.filter((ticket) => ticket.priority === "medium").length}.`,
            `Low priority: ${openTickets.filter((ticket) => ticket.priority === "low").length}.`,
            ...openTickets.slice(0, 5).map(
              (ticket) => `${ticket.organisation} — ${ticket.priority}: ${ticket.description}`,
            ),
          ],
          metrics: {
            openTickets: openTickets.length,
            highPriority: openTickets.filter((ticket) => ticket.priority === "high").length,
          },
          navigationHint: "Support Desk → Ticket Overview",
          records: { tickets: openTickets },
        };
      }
      return {
        asOf,
        module,
        headline: `Support desk — ${openTickets.length} open ticket(s)`,
        bullets: selectedTickets.slice(0, 10).map(
          (ticket) =>
            `${ticket.organisation} — ${ticket.priority} priority — ${ticket.status}: ${ticket.description} Assigned: ${ticket.userAssigned}`,
        ),
        metrics: {
          openTickets: openTickets.length,
          highPriorityOpen: openTickets.filter((ticket) => ticket.priority === "high").length,
        },
        navigationHint: "Support Desk → Tickets",
        records: { tickets: selectedTickets },
      };
    }
    case "qms":
      return {
        asOf,
        module,
        headline: "QMS — ISO surveillance and CAPA in progress",
        bullets: [
          "ISO 9001 surveillance schedule update in progress (board action).",
          "Firmware QA backlog flagged as delivery risk — CAPA linkage under review.",
          "Support engineer PIP — quality escape mitigation active.",
        ],
        metrics: { openCapa: 2, auditsDue: 1 },
        navigationHint: "QMS → Audits / CAPA / Documents",
      };
    default:
      return {
        asOf,
        module,
        headline: "Northstar module snapshot",
        bullets: [],
        metrics: {},
        navigationHint: "Use searchApplications for module navigation.",
      };
  }
}

export function formatNorthstarModuleQueryText(result: NorthstarModuleQueryResult): string {
  const lines = [
    result.headline,
    `As of ${result.asOf}`,
    "",
    ...result.bullets.map((b) => `• ${b}`),
    "",
    `Open in platform: ${result.navigationHint}`,
  ];
  return lines.join("\n");
}
