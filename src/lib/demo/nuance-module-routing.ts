/**
 * Question → Northstar module routing for the Nuance Live business-data bridge.
 * Reuses the same module read layer as the typed Executive Assistant so Emma can
 * answer across all 22 core modules without hand-coding 22 separate data sources.
 */

import type { EaOperatorEntitlements } from "@/lib/ai-operating-assistant/operator-entitlements";
import type { NorthstarModuleId } from "@/lib/demo/northstar-module-id";
import { WORKSPACE_MODULE_CATALOGUE } from "@/lib/platform-workspaces/module-catalogue";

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

export type NuanceModuleReadTarget = {
  catalogueModuleId?: string;
  subModuleId?: string;
  module: NorthstarModuleId;
  viewId?: string;
  pageLabel?: string;
  focus?: string;
};

export type NuanceDirectReadTool = {
  name: string;
  args: Record<string, unknown>;
};

/** Existing, workspace-scoped read services Nuance can call for feature detail. */
export function nuanceDirectReadToolForTarget(
  target: NuanceModuleReadTarget,
  question: string,
): NuanceDirectReadTool | null {
  switch (target.subModuleId) {
    case "content-studio":
      return { name: "contentStudioListTemplates", args: {} };
    case "info-email":
      return { name: "nuance.readEmailThreads", args: { query: question, limit: 12 } };
    case "calendar":
      return { name: "nuance.readCalendarEvents", args: { query: question, limit: 20 } };
    case "messaging":
    case "communications":
      return { name: "nuance.readMessages", args: { query: question, limit: 20 } };
    case "internal-work-packages":
      return { name: "nuance.readWorkPackages", args: { query: question, limit: 20 } };
    case "engineering-technical-files":
      return { name: "nuance.readTechnicalFiles", args: { query: question, limit: 20 } };
    default:
      if (target.subModuleId?.startsWith("engineering-sops-")) {
        return {
          name: "nuance.readEngineeringSops",
          args: { featureId: target.subModuleId },
        };
      }
      return null;
  }
}

const NORTHSTAR_TO_CATALOGUE_MODULE: Partial<Record<NorthstarModuleId, string>> = {
  home: "home",
  "executive-assistant": "executive-assistant",
  intelligence: "intelligence",
  "business-central": "business-central",
  "sales-management": "sales-management",
  financials: "financials",
  fundraising: "fundraising",
  board: "board",
  corporate: "corporate-information",
  operations: "operations",
  marketing: "marketing-events",
  technology: "technology-management",
  hr: "human-resources",
  productivity: "business-productivity",
  support: "support-desk",
  "project-management": "project-management",
  engineering: "engineering",
  training: "training",
  qms: "qms",
  tools: "tools",
  "external-client-access": "external-client-access",
  settings: "settings",
  clients: "business-central",
  grants: "fundraising",
};

const FEATURE_SYNONYMS: Record<string, string[]> = {
  "board-members": ["directors", "who is on the board", "board roster"],
  "board-minutes": ["decisions", "meeting minutes"],
  "corporate-risk-register": ["risk register", "corporate risks"],
  "hr-payroll": ["payroll", "payroll obligation", "payroll run"],
  "hr-leave": ["who is on leave", "leave requests", "time off"],
  "hr-org-chart": ["organisation chart", "organization chart", "reporting structure"],
  "sales-management-tab-forecast": ["sales forecast", "forecast by sales"],
  "sales-management-tab-targets": ["sales targets", "targets and forecast"],
  "finances-banking-cash-position": ["cash position", "cash balance"],
  "finances-planning-actual-vs-budget": ["actual versus budget", "actual vs budget"],
  "support-mine": ["my tickets", "my support tickets"],
};

const GENERIC_FEATURE_LABELS = new Set([
  "dashboard",
  "overview",
  "reports",
  "general",
  "profile",
]);

function normalizeFeatureText(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function catalogueFeatureScore(
  question: string,
  moduleId: string,
  feature: { id: string; label: string; viewId?: string },
) {
  const text = normalizeFeatureText(question);
  const textTokens = new Set(text.split(" "));
  const label = normalizeFeatureText(feature.label);
  const id = normalizeFeatureText(feature.id);
  const generic = GENERIC_FEATURE_LABELS.has(label);
  const idTokenCount = id.split(" ").filter(Boolean).length;
  let score = 0;

  if (!generic && label.length >= 4 && text.includes(label)) score += 100 + label.length;
  if (
    idTokenCount >= 2 &&
    id !== normalizeFeatureText(moduleId) &&
    text.includes(id)
  ) {
    score += 180 + id.length;
  }
  for (const synonym of FEATURE_SYNONYMS[feature.id] ?? []) {
    const phrase = normalizeFeatureText(synonym);
    if (phrase && text.includes(phrase)) score += 110 + phrase.length;
  }

  const moduleEntry = WORKSPACE_MODULE_CATALOGUE.find((entry) => entry.id === moduleId);
  const moduleLabel = normalizeFeatureText(moduleEntry?.label ?? "");
  const moduleTokens = moduleLabel.split(" ").filter((token) => token.length > 3);
  if (
    moduleTokens.length > 0 &&
    moduleTokens.every((token) => textTokens.has(token)) &&
    (!generic || textTokens.has(label))
  ) {
    score += 35;
  }
  if (generic && textTokens.has(label) && score > 0) score += 15;
  return score;
}

/**
 * Resolve a question to the most specific canonical module feature we can identify.
 * The feature IDs/view IDs come from the authoritative workspace catalogue, so a
 * newly-added catalogue leaf can be routed without duplicating a second 174-row list.
 */
export function resolveNuanceFeatureTarget(question: string): NuanceModuleReadTarget | null {
  const candidates: Array<{
    score: number;
    target: NuanceModuleReadTarget;
  }> = [];

  for (const entry of WORKSPACE_MODULE_CATALOGUE) {
    const mappedModule = NUANCE_CORE_TO_NORTHSTAR_MODULE[entry.id];
    if (!mappedModule || entry.id.startsWith("wolf-")) continue;

    for (const feature of entry.subModules) {
      if (!feature.viewId) continue;
      const score = catalogueFeatureScore(question, entry.id, feature);
      if (score < 40) continue;
      candidates.push({
        score,
        target: {
          catalogueModuleId: entry.id,
          subModuleId: feature.id,
          module: feature.id === "grants" ? "grants" : mappedModule,
          viewId: feature.viewId,
          pageLabel: feature.label,
          focus: feature.label,
        },
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.target ?? null;
}

export function resolveNuanceReadTargets(question: string): NuanceModuleReadTarget[] {
  const featureTarget = resolveNuanceFeatureTarget(question);
  if (featureTarget) return [featureTarget];

  return inferNuanceNorthstarModules(question).map((moduleId) => {
    const catalogueModuleId = NORTHSTAR_TO_CATALOGUE_MODULE[moduleId];
    const defaultFeature = WORKSPACE_MODULE_CATALOGUE
      .find((entry) => entry.id === catalogueModuleId)
      ?.subModules[0];
    return {
      catalogueModuleId,
      module: moduleId,
      ...(defaultFeature?.viewId ? { viewId: defaultFeature.viewId } : {}),
      ...(defaultFeature?.label ? { pageLabel: defaultFeature.label } : {}),
      focus: question,
    };
  });
}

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
