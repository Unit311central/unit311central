/**
 * Question → Northstar module routing for the Nuance Live business-data bridge.
 * Reuses the same module read layer as the typed Executive Assistant so Emma can
 * answer across all 22 core modules without hand-coding 22 separate data sources.
 */

import type { EaOperatorEntitlements } from "@/lib/ai-operating-assistant/operator-entitlements";
import type { NorthstarModuleId } from "@/lib/demo/northstar-module-id";

/** All 22 top-level core modules (authoritative numbering matches module-catalogue.ts). */
export const NUANCE_CORE_MODULE_LABELS = [
  "Home",
  "Executive Assistant",
  "Intelligence",
  "Business Central",
  "Sales Management",
  "Finances",
  "Fundraising",
  "Board",
  "Corporate Information",
  "Operations",
  "Marketing and Events",
  "Tech Mgmt",
  "Human Resources",
  "Business Productivity",
  "Support Desk",
  "Project Management",
  "Engineering",
  "Training",
  "QMS",
  "Tools",
  "External Client Access",
  "Settings",
] as const;

/** Core catalogue module id → Northstar module read id. */
export const NUANCE_CORE_TO_NORTHSTAR_MODULE: Record<string, NorthstarModuleId> = {
  home: "home",
  "executive-assistant": "executive-assistant",
  intelligence: "intelligence",
  "business-central": "business-central",
  "sales-management": "business-central",
  financials: "financials",
  fundraising: "fundraising",
  board: "board",
  "corporate-information": "corporate",
  operations: "operations",
  "marketing-events": "marketing",
  "technology-management": "technology",
  "human-resources": "hr",
  "business-productivity": "productivity",
  "support-desk": "support",
  "project-management": "project-management",
  engineering: "engineering",
  training: "training",
  qms: "qms",
  tools: "tools",
  "external-client-access": "external-client-access",
  settings: "settings",
};

const NUANCE_MODULE_RULES: Array<{ module: NorthstarModuleId; pattern: RegExp }> = [
  { module: "home", pattern: /\b(home|executive dashboard)\b/ },
  { module: "executive-assistant", pattern: /\b(executive assistant|what can you do|your capabilities)\b/ },
  { module: "intelligence", pattern: /\b(intelligence|competitor|market signals?|regulatory)\b/ },
  {
    module: "business-central",
    pattern: /\b(business central|client onboarding|discovery meetings?|partners?)\b/,
  },
  {
    module: "sales-management",
    pattern: /\b(sales management|sales pipeline|sales forecast|sales targets?|commissions?|sales team)\b/,
  },
  {
    module: "financials",
    pattern: /\b(financ|margin|revenue|cash|p\s*&\s*l|general ledger|\bgl\b|treasury|\bar\b|\bap\b|ledger|invoices?|expenses?|budget|opex)\b/,
  },
  {
    module: "fundraising",
    pattern: /\b(fundrais|seed round|investors?|term sheets?|data rooms?|pitch decks?|cap table)\b/,
  },
  { module: "grants", pattern: /\b(grants?|innovate uk|horizon|ukri|eu funding)\b/ },
  { module: "board", pattern: /\b(board|governance|minutes|directors?)\b/ },
  {
    module: "corporate",
    pattern: /\b(corporate information|corporate|company details|office locations?|contracts?)\b/,
  },
  {
    module: "operations",
    pattern: /\b(operations|operational|inventory|procurement|assets?|logistics|warehouse)\b/,
  },
  { module: "marketing", pattern: /\b(marketing|newsletters?|mailings?|events?|campaigns?)\b/ },
  {
    module: "technology",
    pattern: /\b(technology|tech mgmt|saas|telecom|devices?|infrastructure|software)\b/,
  },
  // Payroll is deliberately excluded from HR module routing (not yet exposed to Emma).
  {
    module: "hr",
    pattern: /\b(hr|human resources|headcount|staff|employees?|people|fte|hiring|org chart|leave|absence|time off|on leave|pto|attendance)\b/,
  },
  {
    module: "productivity",
    pattern: /\b(business prod|business productivity|productivity|file explorer|calendar|messaging|emails?)\b/,
  },
  { module: "support", pattern: /\b(support desk|support tickets?|helpdesk|mag-sup)\b/ },
  {
    module: "project-management",
    pattern: /\b(project management|internal projects?|external projects?|projects?|delivery)\b/,
  },
  {
    module: "engineering",
    pattern: /\b(engineering|atlas|firmware|voltex|programmes?|milestones?|edge controller)\b/,
  },
  { module: "training", pattern: /\b(training|courses?|lms|learning)\b/ },
  { module: "qms", pattern: /\b(qms|quality|capa|audits?|iso\s*9001|iso\s*13485)\b/ },
  { module: "tools", pattern: /\b(tools|integrations?|telemetry|website management)\b/ },
  {
    module: "external-client-access",
    pattern: /\b(external client access|client portal|client access)\b/,
  },
  { module: "settings", pattern: /\b(settings|billing|appearance|profile)\b/ },
  { module: "clients", pattern: /\b(clients?|customers?|renewals?|churn|crm|at risk)\b/ },
];

const BROAD_REVIEW_PATTERN =
  /\b(entire|whole|overall|overall business|business review|management priorities|top risks|what.s working|what is not working)\b/;

const BROAD_MODULES: NorthstarModuleId[] = [
  "financials",
  "board",
  "engineering",
  "clients",
  "fundraising",
  "operations",
];

const DOMAIN_FALLBACK_MODULES: NorthstarModuleId[] = [
  "financials",
  "clients",
  "operations",
  "hr",
];

function toNorthstarModule(module: NorthstarModuleId): NorthstarModuleId {
  const mapped = NUANCE_CORE_TO_NORTHSTAR_MODULE[module];
  return mapped ?? module;
}

/**
 * Resolve the Northstar module reads that best answer a natural-language question.
 * Results are distinct, ordered by rule priority, and capped so Nuance responses stay bounded.
 */
export function inferNuanceNorthstarModules(question: string, limit = 6): NorthstarModuleId[] {
  const text = question.toLowerCase();
  if (BROAD_REVIEW_PATTERN.test(text)) return [...BROAD_MODULES].slice(0, limit);

  // Do not pretend a payroll question is answered by HR headcount data.
  if (/\bpayroll\b/.test(text) && !/\b(headcount|employees?|staff)\b/.test(text)) {
    return [];
  }

  const matched: NorthstarModuleId[] = [];
  for (const rule of NUANCE_MODULE_RULES) {
    if (!rule.pattern.test(text)) continue;
    const moduleId = toNorthstarModule(rule.module);
    if (!matched.includes(moduleId)) matched.push(moduleId);
    if (matched.length >= limit) return matched;
  }

  if (matched.length > 0) return matched;

  // A general question with no module keywords gets a balanced cross-functional slice.
  return DOMAIN_FALLBACK_MODULES.slice(0, limit);
}

/** Guard module reads with the operator's financial / HR / user-access entitlements. */
export function nuanceModuleAllowed(
  moduleId: NorthstarModuleId,
  permissions: EaOperatorEntitlements,
): boolean {
  if (moduleId === "financials") return permissions.canAccessFinancials;
  if (moduleId === "hr") return permissions.canAccessHr;
  if (moduleId === "settings" || moduleId === "external-client-access") {
    return permissions.canAccessUsers;
  }
  return true;
}
