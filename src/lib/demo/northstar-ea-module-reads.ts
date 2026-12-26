/**
 * Northstar demo — EA module read adapters (all sidebar modules + sub-pages).
 */

import "server-only";

import { getNorthstarMarketingBundle } from "@/lib/demo/northstar-marketing-store";
import {
  buildNorthstarCapTableSnapshot,
  NORTHSTAR_COMPANY_NAME,
} from "@/lib/demo/northstar-cap-table-data";
import { NORTHSTAR_CORPORATE_CONTRACTS } from "@/lib/demo/northstar-corporate-contracts";
import { NORTHSTAR_CORPORATE_ADVISORS } from "@/lib/demo/northstar-corporate-advisors";
import { NORTHSTAR_BOARD_ACTIONS } from "@/lib/demo/board-data";
import { NORTHSTAR_OFFICE_MAP_MARKERS } from "@/lib/demo/northstar-office-map-data";
import { getNorthstarInvoices, getNorthstarPayables } from "@/lib/demo/northstar-ap-ar-fixtures";
import { getNorthstarSalesQuotes } from "@/lib/demo/northstar-sales-quotes-fixtures";
import { ARCHITECTURE_DIAGRAM_CATALOG } from "@/lib/architecture-diagram-data";
import {
  getNorthstarExpenses,
  getNorthstarExternalUsers,
} from "@/lib/demo/northstar-api-fixtures";
import {
  getNorthstarOperationsDashboardSummary,
  getNorthstarInventoryCharts,
  getNorthstarProcurementSeed,
  formatNorthstarGbp,
} from "@/lib/demo/northstar-operations-data";
import {
  buildNorthstarTechSpendTrend,
  formatNorthstarTechGbp,
  NORTHSTAR_TECH_HARDWARE,
  NORTHSTAR_TECH_TELECOM,
} from "@/lib/demo/northstar-tech-data";
import { NORTHSTAR_TECH_TELECOMS } from "@/lib/demo/northstar-telecom-data";
import {
  buildNorthstarLeaveRequests,
  buildNorthstarRecruitmentVacancies,
  getNorthstarHrEmployees,
  getNorthstarPayrollDashboard,
  buildNorthstarHrMockState,
} from "@/lib/demo/northstar-hr-data";
import { buildNorthstarHeadcountGrowthSummary } from "@/lib/demo/northstar-hr-headcount-history";
import { getNorthstarDemoProjects } from "@/lib/demo/northstar-projects-data";
import { NORTHSTAR_TRAINING_EVENTS } from "@/lib/demo/northstar-tqms-training";
import { buildNorthstarDemoUsers } from "@/lib/demo/northstar-users-data";
import { getNorthstarIntegrations } from "@/lib/demo/northstar-integrations-data";
import {
  getNorthstarClients,
  getNorthstarCrmLeads,
  getNorthstarDiscoveryMeetings,
  getNorthstarFundraisingPipeline,
  getNorthstarGrantApplications,
  getNorthstarLedgerAccounts,
  getNorthstarJournalEntries,
  getNorthstarTrialBalance,
  getNorthstarOnboardingRecords,
  getNorthstarPartners,
  getNorthstarPitchDecks,
  getNorthstarDataRooms,
  getNorthstarFundraisingMeetings,
} from "@/lib/demo/module-fixtures";
import { getTqmsMockSnapshot } from "@/lib/tqms-mock-store";
import type { NorthstarModuleQueryResult } from "@/lib/demo/executive-intelligence";
import type { NorthstarModuleId } from "@/lib/demo/northstar-module-id";
import {
  NORTHSTAR_CASH_GBP,
  NORTHSTAR_MONTHLY_OPEX,
  NORTHSTAR_MONTHLY_REVENUE,
  NORTHSTAR_NET_PROFIT_YTD,
  NORTHSTAR_REVENUE_YTD,
  northstarDemoAsAtLabel,
  northstarFinancialMonths,
  northstarGrossMarginPct,
  northstarMonthlyOpexForMonth,
  northstarMonthlyRevenueForMonth,
} from "@/lib/demo/northstar-financial-model";

export type NorthstarModuleReadOptions = {
  question?: string;
  focus?: string;
  viewId?: string;
  pageLabel?: string;
};

function asOf() {
  return northstarDemoAsAtLabel();
}

function base(
  module: NorthstarModuleId,
  headline: string,
  bullets: string[],
  metrics: Record<string, string | number>,
  navigationHint: string,
  records?: Record<string, unknown>,
): NorthstarModuleQueryResult {
  return { asOf: asOf(), module, headline, bullets, metrics, navigationHint, records };
}

function focusKey(options?: NorthstarModuleReadOptions) {
  const parts = [options?.focus, options?.viewId, options?.pageLabel]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const q = (options?.question ?? "").toLowerCase();
  return `${parts} ${q}`.trim();
}

export function readNorthstarEaModule(
  module: NorthstarModuleId,
  options?: NorthstarModuleReadOptions,
): NorthstarModuleQueryResult {
  const f = focusKey(options);

  switch (module) {
    case "home":
      return base(
        module,
        "Northstar executive home — revenue, delivery, and governance pulse",
        [
          "Revenue YTD tracking ahead of plan; margin recovery programme active.",
          "Atlas UAT gate and Sheffield renewal are top commercial priorities.",
          "Board actions and engineering risks visible from the EA briefing.",
        ],
        { activeModules: 19, reportingCurrency: "GBP" },
        "HOME → Executive Dashboard",
      );

    case "executive-assistant":
      return base(
        module,
        "Executive Assistant — natural-language access across all Northstar modules",
        [
          "Ask financial, engineering, fundraising, HR, marketing, operations, or QMS questions.",
          "Generate PDFs, board decks, and cross-module reports from live demo fixtures.",
          "Use /testing on demo.unit311central.com for the full automated question suite.",
        ],
        { modulesCovered: 19, cataloguePages: 109 },
        "EXECUTIVE ASSISTANT",
      );

    case "business-central": {
      const clients = getNorthstarClients();
      const leads = getNorthstarCrmLeads();
      const onboarding = getNorthstarOnboardingRecords();
      const discovery = getNorthstarDiscoveryMeetings();
      const partners = getNorthstarPartners();
      const quotes = getNorthstarSalesQuotes();
      if (/quote/.test(f)) {
        return base(
          module,
          `${quotes.length} sales quotes in the Demo register`,
          quotes.slice(0, 8).map(
            (quote) =>
              `${quote.quoteNumber} — ${quote.companyName} — ${quote.title} — ${formatNorthstarGbp(quote.totalAmount)} — ${quote.status}`,
          ),
          {
            quotes: quotes.length,
            sent: quotes.filter((quote) => quote.status === "sent").length,
            accepted: quotes.filter((quote) => quote.status === "accepted").length,
          },
          "Sales Management → Sales Quotes",
          { quotes },
        );
      }
      if (/forecast|target|performance|commission|sales team|my sales|report/.test(f)) {
        const valuedLeads = leads.filter((lead) => Number(lead.estimatedValue) > 0);
        const pipelineValue = valuedLeads.reduce(
          (sum, lead) => sum + (Number(lead.estimatedValue) || 0),
          0,
        );
        const statusCounts = leads.reduce<Record<string, number>>((counts, lead) => {
          counts[lead.status] = (counts[lead.status] ?? 0) + 1;
          return counts;
        }, {});
        const leadLines = leads.slice(0, 8).map(
          (lead) =>
            `${lead.companyName} — ${lead.status} — ${lead.estimatedValue ? formatNorthstarGbp(lead.estimatedValue) : "value not set"} — next ${lead.nextAction || "not set"}`,
        );
        return base(
          module,
          `Sales pipeline forecast — ${leads.length} leads · ${formatNorthstarGbp(pipelineValue)} estimated value`,
          [
            ...Object.entries(statusCounts).map(([status, count]) => `${status}: ${count}`),
            ...leadLines,
            ...(f.includes("commission")
              ? ["Commission rates and paid commission records are not included in the Demo CRM fixture."]
              : []),
            ...(f.includes("team") || f.includes("my sales")
              ? ["The Demo CRM fixture does not contain reliable lead-owner assignments for rep-level breakdowns."]
              : []),
          ],
          {
            leads: leads.length,
            estimatedPipelineValue: pipelineValue,
            statuses: Object.keys(statusCounts).length,
          },
          `Sales Management → ${f.includes("commission") ? "Commissions" : f.includes("forecast") ? "Forecast" : "Targets & Performance"}`,
          { leads, quotes, statusCounts },
        );
      }
      if (/onboarding/.test(f)) {
        return base(
          module,
          `${onboarding.length} client onboarding journeys in progress`,
          onboarding.slice(0, 6).map((r) => `${r.companyName} — ${r.currentStage} — ${r.currentStatus}`),
          { inProgress: onboarding.filter((r) => r.currentStatus !== "Platform Live").length },
          "Business Central → Client Onboarding",
          { onboarding },
        );
      }
      if (/prospect|opportunit/.test(f)) {
        return base(
          module,
          `${leads.length} Demo sales prospects/opportunities`,
          leads.slice(0, 10).map(
            (lead) =>
              `${lead.companyName} — ${lead.status} — ${lead.estimatedValue ? formatNorthstarGbp(lead.estimatedValue) : "value not set"} — ${lead.industry}`,
          ),
          {
            prospects: leads.length,
            qualified: leads.filter((lead) => lead.status === "Hot" || lead.status === "Warm").length,
          },
          `Sales Management → ${/opportunit/.test(f) ? "Opportunities" : "Prospects"}`,
          { leads },
        );
      }
      if (/activit/.test(f)) {
        const activityLeads = leads
          .filter((lead) => lead.lastActivityAt || lead.nextAction)
          .sort((a, b) => String(b.lastActivityAt ?? "").localeCompare(String(a.lastActivityAt ?? "")));
        return base(
          module,
          `${activityLeads.length} CRM leads have a recorded activity or next action`,
          activityLeads.slice(0, 8).map(
            (lead) =>
              `${lead.companyName} — last activity ${lead.lastActivityAt ?? "not recorded"} — next ${lead.nextAction || "not set"}`,
          ),
          { leadsWithActivity: activityLeads.length },
          "Sales Management → Activities",
          { leads: activityLeads },
        );
      }
      if (/discovery|meeting/.test(f)) {
        const lastQuarter = discovery.filter((m) => m.startsAt >= "2026-04-01");
        return base(
          module,
          `${lastQuarter.length} discovery calls in the last quarter`,
          lastQuarter.slice(0, 6).map((m) => `${m.organization} — ${m.startsAt.slice(0, 10)} — ${m.statusLabel}`),
          { discoveryCallsQ2: lastQuarter.length, pipelineLeads: leads.length },
          "Business Central → Discovery",
          { discovery: lastQuarter, leads: leads.slice(0, 10) },
        );
      }
      if (/pipeline|crm|lead/.test(f)) {
        const hot = leads.filter((l) => l.status === "Hot");
        return base(
          module,
          `CRM pipeline: ${leads.length} leads · ${hot.length} hot`,
          hot.slice(0, 5).map((l) => `${l.companyName} — ${l.status} — next ${l.nextAction ?? "—"}`),
          { leads: leads.length, hotLeads: hot.length },
          "Business Central → Pipeline",
          { leads },
        );
      }
      if (/partner/.test(f)) {
        return base(
          module,
          `${partners.length} strategic partners on the register`,
          partners.slice(0, 5).map((p) => `${p.companyName} — ${p.city} — ${p.status}`),
          { partners: partners.length },
          "Business Central → Partners",
          { partners },
        );
      }
      if (/action|decision/.test(f)) {
        const openActions = NORTHSTAR_BOARD_ACTIONS.filter(
          (action) => action.status !== "closed",
        );
        return base(
          module,
          `${openActions.length} open management/board actions`,
          openActions.slice(0, 8).map(
            (action) => `${action.title} — ${action.status.replace("_", " ")} — owner ${action.owner} — due ${action.dueDate}`,
          ),
          { openActions: openActions.length },
          "Business Central → Management → Actions & Decisions",
          { actions: openActions },
        );
      }
      if (/information repository|repository/.test(f)) {
        const documents = getTqmsMockSnapshot().documents ?? [];
        return base(
          module,
          `Information Repository — ${documents.length} controlled QMS documents indexed`,
          documents.slice(0, 8).map(
            (document) => `${document.number} — ${document.title} — ${document.status}`,
          ),
          { controlledDocuments: documents.length },
          "Business Central → Information Repository",
          { controlledDocuments: documents },
        );
      }
      if (/client|directory|account/.test(f)) {
        return base(
          module,
          `${clients.length} client accounts in the Demo directory`,
          clients.slice(0, 10).map(
            (client) => `${client.companyName} — ${client.accountStatus} — ${client.region}`,
          ),
          {
            clients: clients.length,
            active: clients.filter((client) => client.accountStatus === "Active").length,
            onboarding: clients.filter((client) => client.accountStatus === "Onboarding").length,
          },
          "Business Central → Client Directory",
          { clients },
        );
      }
      if (/member\s+intelligence/.test(f)) {
        return base(
          module,
          "Member Intelligence — client health and expansion signals",
          clients.slice(0, 4).map((c) => `${c.companyName} — ${c.accountStatus} — ${c.region}`),
          { clients: clients.length },
          "Business Central → Member Intelligence",
          { clients },
        );
      }
      return base(
        module,
        `Business Central: ${clients.length} clients · ${leads.length} CRM leads`,
        [
          `${onboarding.length} onboarding in flight · ${discovery.length} discovery meetings scheduled`,
          `${getNorthstarGrantApplications().length} active grant applications`,
        ],
        { clients: clients.length, leads: leads.length, partners: partners.length },
        "Business Central → Clients / CRM / Grants",
        { clients, leads, onboarding, discovery },
      );
    }

    case "marketing": {
      const bundle = getNorthstarMarketingBundle();
      const kpis = bundle.kpis;
      if (/mailing|list/.test(f)) {
        return base(
          module,
          `Mailing list: ${bundle.contacts.length} contacts across manufacturing and F&B segments`,
          bundle.contacts.slice(0, 8).map((c) => `${c.name} — ${c.organisation} — ${c.segment}`),
          { contacts: bundle.contacts.length },
          "Marketing & Events → Mailing List",
          { contacts: bundle.contacts },
        );
      }
      if (/newsletter/.test(f)) {
        return base(
          module,
          `${bundle.newsletters.length} newsletters · open rate ${kpis.newsletterOpenRate ?? 0}%`,
          bundle.newsletters.slice(0, 4).map((n) => `${n.title} — ${n.status}`),
          { openRatePct: kpis.newsletterOpenRate ?? 0, subscribers: kpis.mailingSubscribers },
          "Marketing & Events → Digital Newsletter",
          { newsletters: bundle.newsletters },
        );
      }
      if (/event/.test(f) && !/story|stories|portfolio|social/.test(f)) {
        const events = /management/.test(f) ? bundle.managedEvents : bundle.externalEvents;
        return base(
          module,
          `${events.length} ${/management/.test(f) ? "managed" : "external"} events · ${kpis.externalEventsConfirmed} confirmed`,
          events.slice(0, 8).map((event) =>
            "startDate" in event
              ? `${event.name} — ${event.startDate} — ${event.city ?? "TBC"}`
              : `${event.name} — ${event.date} — ${event.city ?? "TBC"}`,
          ),
          { events: events.length },
          `Marketing & Events → ${/management/.test(f) ? "Event Management" : "External Events"}`,
          { events },
        );
      }
      if (/story|stories|portfolio/.test(f)) {
        return base(
          module,
          `${bundle.portfolioStories.length} client stories in the portfolio`,
          bundle.portfolioStories.slice(0, 8).map(
            (story) =>
              `${story.title} — ${String(story.extensionData.companyName ?? "Client not set")} — ${story.status}`,
          ),
          { stories: bundle.portfolioStories.length },
          "Marketing & Events → Client Stories",
          { stories: bundle.portfolioStories },
        );
      }
      if (/social/.test(f)) {
        return {
          ...base(
            module,
            `${bundle.campaigns.length} marketing campaigns and ${bundle.media.length} reusable media assets`,
            [
              ...bundle.campaigns.slice(0, 6).map((campaign) => `${campaign.subject} — ${campaign.status}`),
              ...bundle.media.slice(0, 4).map((media) => `Media: ${media.name} — ${media.mediaType}`),
            ],
            { campaigns: bundle.campaigns.length, mediaAssets: bundle.media.length },
            "Marketing & Events → Social",
            { campaigns: bundle.campaigns, media: bundle.media },
          ),
          dataGaps: [
            "The Demo marketing bundle has campaign/media records but no social-account publishing or engagement metrics.",
          ],
        };
      }
      return base(
        module,
        `Marketing & Events — ${kpis.mailingSubscribers} subscribers · ${kpis.externalEventsTotal} events`,
        [
          `Newsletter open rate ${kpis.newsletterOpenRate ?? 0}% · ${bundle.campaigns.length} active campaigns`,
          `${bundle.portfolioStories.length} client stories published`,
        ],
        {
          mailingList: kpis.mailingSubscribers,
          openRatePct: kpis.newsletterOpenRate ?? 0,
          eventsTotal: kpis.externalEventsTotal,
        },
        "Marketing & Events → Dashboard",
        { kpis, bundle },
      );
    }

    case "operations": {
      const ops = getNorthstarOperationsDashboardSummary();
      const inv = getNorthstarInventoryCharts();
      const proc = getNorthstarProcurementSeed();
      if (/asset/.test(f)) {
        return base(
          module,
          `Assets: ${ops.assetsTotalCount} items · ${formatNorthstarGbp(ops.assetsTotalValueGbp)} total value`,
          [`Depreciation ${formatNorthstarGbp(ops.assetsDepreciationGbp)} · utilisation stable across UK sites`],
          { count: ops.assetsTotalCount, valueGbp: ops.assetsTotalValueGbp },
          "Operations → Assets",
          { kpis: ops },
        );
      }
      if (/inventory|stock/.test(f)) {
        return base(
          module,
          `Inventory: ${ops.inventorySkuCount} SKUs · ${formatNorthstarGbp(ops.inventoryOnHandValueGbp)} on hand`,
          inv.valueByLocation.map((r) => `${r.location}: ${formatNorthstarGbp(r.value)}`),
          { skus: ops.inventorySkuCount, onHandGbp: ops.inventoryOnHandValueGbp },
          "Operations → Inventory",
          { charts: inv },
        );
      }
      if (/procurement|purchase|po/.test(f)) {
        return base(
          module,
          `Procurement: ${formatNorthstarGbp(ops.procurementSpendMtdGbp)} spend MTD · ${ops.procurementOpenPos} open POs`,
          proc.purchaseOrders.slice(0, 4).map((po) => `${po.poNumber} — ${po.supplierName} — ${po.status}`),
          { spendMtdGbp: ops.procurementSpendMtdGbp, openPos: ops.procurementOpenPos },
          "Operations → Procurement",
          { purchaseOrders: proc.purchaseOrders },
        );
      }
      if (/logistics|shipment|courier/.test(f)) {
        return base(
          module,
          `Logistics: ${ops.logisticsInboundInTransit} inbound / ${ops.logisticsOutboundInTransit} outbound in transit`,
          [
            `Late delivery ${ops.logisticsLatePct3Mo}% (3 mo) · avg courier ${formatNorthstarGbp(ops.logisticsAvgCourierSpendGbp)}/pkg`,
          ],
          {
            inboundInTransit: ops.logisticsInboundInTransit,
            outboundInTransit: ops.logisticsOutboundInTransit,
            latePct: ops.logisticsLatePct3Mo,
          },
          "Operations → Logistics",
        );
      }
      return base(
        module,
        `Operations dashboard — assets ${formatNorthstarGbp(ops.assetsTotalValueGbp)} · inventory ${formatNorthstarGbp(ops.inventoryOnHandValueGbp)}`,
        [
          `Procurement ${formatNorthstarGbp(ops.procurementSpendMtdGbp)} MTD · ${ops.procurementOpenPos} open POs`,
          `Logistics late rate ${ops.logisticsLatePct3Mo}% (3 months)`,
        ],
        {
          assetsGbp: ops.assetsTotalValueGbp,
          inventoryGbp: ops.inventoryOnHandValueGbp,
          procurementMtdGbp: ops.procurementSpendMtdGbp,
        },
        "Operations → Dashboard",
        { summary: ops },
      );
    }

    case "technology": {
      const trend = buildNorthstarTechSpendTrend({ softwareMonthlyGbp: 24_800 });
      if (/architecture|diagram/.test(f)) {
        const diagrams = ARCHITECTURE_DIAGRAM_CATALOG.filter((entry) => entry.navOrder != null);
        return base(
          module,
          `${diagrams.length} architecture diagrams in the catalogue`,
          diagrams.slice(0, 10).map(
            (diagram) => `${diagram.title} — ${diagram.description ?? diagram.sectionSlug}`,
          ),
          { diagrams: diagrams.length },
          "Technology Management → Architecture Diagrams",
          { diagrams },
        );
      }
      if (/telecom|mobile|fibre/.test(f)) {
        return base(
          module,
          `Telecom spend ${formatNorthstarTechGbp(NORTHSTAR_TECH_TELECOM.lastMonthGbp)}/mo · ${NORTHSTAR_TECH_TELECOMS.length} lines`,
          NORTHSTAR_TECH_TELECOMS.slice(0, 5).map(
            (l) => `${l.service} — ${l.office} — ${formatNorthstarTechGbp(l.monthlyCostGbp)}/mo`,
          ),
          { lines: NORTHSTAR_TECH_TELECOMS.length, monthlyGbp: NORTHSTAR_TECH_TELECOM.lastMonthGbp },
          "Technology Management → Telecommunications",
          { lines: NORTHSTAR_TECH_TELECOMS },
        );
      }
      if (/software|saas/.test(f)) {
        return base(
          module,
          `Software & SaaS ~${formatNorthstarTechGbp(trend.currentMonthly)}/mo · trend ${trend.changePct.toFixed(1)}%`,
          ["Wise, Supabase, Vercel, Cursor, and M365 on the Northstar software register"],
          { monthlyGbp: trend.currentMonthly, changePct: trend.changePct.toFixed(1) },
          "Technology Management → Software & SaaS",
          { trend },
        );
      }
      if (/device|asset|hardware|laptop/.test(f)) {
        return base(
          module,
          `${NORTHSTAR_TECH_HARDWARE.physicalAssets} technology assets · hardware spend ${formatNorthstarTechGbp(NORTHSTAR_TECH_HARDWARE.lastMonthGbp)}/mo`,
          [`Upcoming refresh budget ${formatNorthstarTechGbp(NORTHSTAR_TECH_HARDWARE.upcomingGbp)}`],
          { assets: NORTHSTAR_TECH_HARDWARE.physicalAssets },
          "Technology Management → Technology Assets",
        );
      }
      return base(
        module,
        `Technology spend ~${formatNorthstarTechGbp(trend.currentMonthly)}/mo across software, hardware, and telecom`,
        [
          `Hardware ${formatNorthstarTechGbp(NORTHSTAR_TECH_HARDWARE.lastMonthGbp)} · Telecom ${formatNorthstarTechGbp(NORTHSTAR_TECH_TELECOM.lastMonthGbp)}`,
          `${NORTHSTAR_TECH_HARDWARE.physicalAssets} managed devices`,
        ],
        { totalMonthlyGbp: trend.currentMonthly, devices: NORTHSTAR_TECH_HARDWARE.physicalAssets },
        "Technology Management → Dashboard",
        { trend },
      );
    }

    case "training": {
      const tqms = getTqmsMockSnapshot();
      const courses = tqms.courses ?? [];
      if (/course\s+builder|builder/.test(f)) {
        return base(
          module,
          `${courses.length} published courses · mandatory induction and ISO modules active`,
          courses.slice(0, 5).map((c) => `${c.code} — ${c.title} — ${c.status}`),
          { courses: courses.length },
          "Training → Course Builder",
          { courses },
        );
      }
      if (/external/.test(f)) {
        const externalCourses = courses.filter((course) =>
          /external|client|partner/i.test(`${course.category} ${course.title}`),
        );
        if (externalCourses.length === 0) {
          return {
            ...base(
              module,
              "No separately tagged external-course records are present in the Demo training catalogue",
              ["The connected Demo course source contains staff/QMS courses but no records explicitly tagged as external."],
              { externalCourses: 0 },
              "Training → External Courses",
            ),
            dataGaps: ["External course catalogue is not separately connected to the Northstar Demo training read."],
          };
        }
        return base(
          module,
          `${externalCourses.length} external courses in the connected catalogue`,
          externalCourses.slice(0, 8).map((course) => `${course.code} — ${course.title} — ${course.status}`),
          { externalCourses: externalCourses.length },
          "Training → External Courses",
          { courses: externalCourses },
        );
      }
      if (/qms\s+course|quality\s+course/.test(f)) {
        const qmsCourses = courses.filter((c) => /qms|quality|iso/i.test(c.title));
        return base(
          module,
          `${qmsCourses.length} QMS-linked training courses`,
          qmsCourses.map((c) => `${c.title} — ${c.durationHours}h — owner ${c.owner}`),
          { qmsCourses: qmsCourses.length },
          "Training → QMS Courses",
          { courses: qmsCourses },
        );
      }
      return base(
        module,
        `Training — ${courses.length} courses · ${NORTHSTAR_TRAINING_EVENTS.length} upcoming sessions`,
        NORTHSTAR_TRAINING_EVENTS.map((e) => `${e.title} — ${e.when} — ${e.owner}`),
        { courses: courses.length, events: NORTHSTAR_TRAINING_EVENTS.length },
        "Training → Dashboard / Courses",
        { courses: courses.slice(0, 8), events: NORTHSTAR_TRAINING_EVENTS },
      );
    }

    case "corporate": {
      const cap = buildNorthstarCapTableSnapshot();
      if (/cap\s+table|shareholder/.test(f)) {
        return base(
          module,
          `${NORTHSTAR_COMPANY_NAME} — ${cap.shareholders.length} shareholders on cap table`,
          cap.shareholders.slice(0, 5).map((s) => `${s.holder} — ${s.ownershipPct}% — ${s.shareClass}`),
          { shareholders: cap.shareholders.length, optionPoolPct: cap.optionPool.authorisedPct },
          "Corporate Information → Cap Table (Fundraising module on demo)",
          { capTable: cap },
        );
      }
      if (/contract/.test(f)) {
        return base(
          module,
          `${NORTHSTAR_CORPORATE_CONTRACTS.length} corporate contracts on file`,
          NORTHSTAR_CORPORATE_CONTRACTS.slice(0, 5).map((c) => `${c.name} — ${c.supplier} — ${c.status}`),
          { contracts: NORTHSTAR_CORPORATE_CONTRACTS.length },
          "Corporate Information → Contracts",
          { contracts: NORTHSTAR_CORPORATE_CONTRACTS },
        );
      }
      if (/office|location/.test(f)) {
        return base(
          module,
          `${NORTHSTAR_OFFICE_MAP_MARKERS.length} Northstar office locations`,
          NORTHSTAR_OFFICE_MAP_MARKERS.map((m) => `${m.city}, ${m.country} — ${m.employees} staff`),
          { offices: NORTHSTAR_OFFICE_MAP_MARKERS.length },
          "Corporate Information → Office Locations",
          { offices: NORTHSTAR_OFFICE_MAP_MARKERS },
        );
      }
      if (/bank account|bank accounts|banking/.test(f)) {
        return {
          ...base(
            module,
            "Corporate bank-account register is not connected to the Northstar Demo knowledge read",
            ["A finance cash-position summary is available, but account-level bank details are not exposed through this read."],
            {},
            "Corporate Information → Bank Accounts",
          ),
          dataGaps: [
            "No account-level corporate bank-account source is connected to this Demo module read.",
          ],
        };
      }
      if (/company information|company details/.test(f)) {
        return base(
          module,
          NORTHSTAR_COMPANY_NAME,
          [
            `Registered workspace company: ${NORTHSTAR_COMPANY_NAME}.`,
            `${NORTHSTAR_OFFICE_MAP_MARKERS.length} office/location records are available in the Demo fixture.`,
          ],
          { offices: NORTHSTAR_OFFICE_MAP_MARKERS.length },
          "Corporate Information → Company Information",
          { officeLocations: NORTHSTAR_OFFICE_MAP_MARKERS },
        );
      }
      if (/advis|professional|accountant|lawyer|auditor/.test(f)) {
        const activeAdvisors = NORTHSTAR_CORPORATE_ADVISORS.filter(
          (advisor) => advisor.status === "active",
        );
        return base(
          module,
          `${activeAdvisors.length} active professional advisors`,
          activeAdvisors.map(
            (advisor) => `${advisor.company} — ${advisor.category} — ${advisor.status} — ${advisor.retainer}`,
          ),
          { advisors: activeAdvisors.length },
          "Corporate Information → Professional Advisors",
          {
            advisors: activeAdvisors.map((advisor) => ({
              id: advisor.id,
              company: advisor.company,
              category: advisor.category,
              country: advisor.country,
              retainer: advisor.retainer,
              status: advisor.status,
              notes: advisor.notes,
            })),
          },
        );
      }
      return base(
        module,
        `Corporate Information — ${NORTHSTAR_COMPANY_NAME}`,
        [
          `${cap.shareholders.length} cap table holders · ${NORTHSTAR_CORPORATE_CONTRACTS.length} contracts`,
          `Offices: Manchester HQ, Bristol lab, Austin sales`,
        ],
        { contracts: NORTHSTAR_CORPORATE_CONTRACTS.length, offices: NORTHSTAR_OFFICE_MAP_MARKERS.length },
        "Corporate Information → Dashboard",
        { capTable: cap },
      );
    }

    case "project-management": {
      const projects = getNorthstarDemoProjects();
      const internal = projects.filter((p) => !p.clientId);
      const external = projects.filter((p) => p.clientId);
      if (/internal/.test(f)) {
        return base(
          module,
          `${internal.length} internal programmes`,
          internal.slice(0, 5).map((p) => `${p.name} — ${p.progressPct}% — ${p.phase}`),
          { count: internal.length },
          "Project Management → Internal Projects",
          { projects: internal },
        );
      }
      if (/external/.test(f)) {
        return base(
          module,
          `${external.length} external client projects`,
          external.slice(0, 5).map((p) => `${p.name} — ${p.clientName} — ${p.progressPct}%`),
          { count: external.length },
          "Project Management → External Projects",
          { projects: external },
        );
      }
      return base(
        module,
        `Project Management — ${projects.length} live programmes`,
        projects.slice(0, 6).map((p) => `${p.name} — ${p.progressPct}% — ${p.operator}`),
        { total: projects.length, internal: internal.length, external: external.length },
        "Project Management → Dashboard",
        { projects },
      );
    }

    case "productivity":
      if (/whiteboard/.test(f)) {
        return {
          ...base(
            module,
            "Whiteboard content is stored in the browser workspace",
            ["No server-side Whiteboard record source is available to Nuance Live."],
            {},
            "Business Productivity → Whiteboard",
          ),
          dataGaps: ["Whiteboard content is browser-local and is not connected to the server-side Nuance bridge."],
        };
      }
      if (/files|file explorer|information repository/.test(f)) {
        return {
          ...base(
            module,
            "File Explorer is available, but Nuance file search is not yet scoped to the Internal / External / Client views",
            ["Nuance does not return file listings until the selected File Explorer scope can be enforced in the read service."],
            {},
            "Business Productivity → File Explorer",
          ),
          dataGaps: ["File search scope enforcement is not connected to Nuance; no files were searched or disclosed."],
        };
      }
      if (/content studio/.test(f)) {
        return base(
          module,
          "Content Studio approved templates can be searched",
          ["Emma can list approved Content Studio templates; creating or publishing content remains a separate action."],
          {},
          "Business Productivity → Content Studio",
        );
      }
      if (/internal work packages/.test(f)) {
        return base(
          module,
          "Internal Work Packages are connected to the workspace-scoped package and task read",
          ["Ask about package status, owner, priority, progress, or open task counts."],
          {},
          "Business Productivity → Internal Work Packages",
        );
      }
      if (/email/.test(f)) {
        return base(
          module,
          "Workspace-scoped email threads are connected to the read-only Nuance bridge",
          ["Emma can summarize recent thread subject, sender, status, and a short message excerpt."],
          {},
          "Business Productivity → Email",
        );
      }
      if (/calendar/.test(f)) {
        return base(
          module,
          "Workspace-scoped calendar events are connected to the read-only Nuance bridge",
          ["Emma can report event title, type, time, client, and location."],
          {},
          "Business Productivity → Calendar",
        );
      }
      if (/messaging|communications/.test(f)) {
        return base(
          module,
          "Workspace-scoped internal messages are connected to the read-only Nuance bridge",
          ["Emma can summarize recent internal messages with sender, room, time, and text."],
          {},
          "Business Productivity → Messaging / Communications",
        );
      }
      return base(
        module,
        "Business Productivity — files, email, calendar, and collaboration",
        [
          "Email, Calendar, Messaging, Communications, Internal Work Packages, and Content Studio have scoped read adapters.",
          "External/client file listing and browser-local Whiteboard data are not exposed through the Nuance bridge.",
        ],
        { apps: 9, scopedReadAdapters: 6 },
        "Business Productivity → Dashboard",
      );

    case "tools": {
      const users = buildNorthstarDemoUsers();
      const integrations = getNorthstarIntegrations();
      if (/integration/.test(f)) {
        return base(
          module,
          `${integrations.length} platform integrations configured`,
          integrations.slice(0, 6).map((i) => `${i.name} — ${i.status} — ${i.category}`),
          { integrations: integrations.length },
          "Tools → Integrations",
          { integrations },
        );
      }
      if (/user/.test(f)) {
        return base(
          module,
          `${users.length} platform users across Northstar demo`,
          users.slice(0, 6).map((u) => `${u.fullName} — ${u.role} — ${u.department}`),
          { users: users.length },
          "Tools → Users",
          { users },
        );
      }
      if (/website/.test(f)) {
        return {
          ...base(
            module,
            "Website Management is a registered Tools feature",
            ["The Northstar Demo Q&A read does not have a live website configuration/status provider."],
            {},
            "Tools → Website Management",
          ),
          dataGaps: ["Website configuration and publishing state are not connected to Nuance's read path."],
        };
      }
      if (/testing/.test(f)) {
        return {
          ...base(
            module,
            "Testing is available as a Tools workspace",
            ["Nuance can identify and navigate to the Testing workspace, but it does not execute test runs or inspect real-time run status."],
            {},
            "Tools → Testing",
          ),
          dataGaps: ["Test-run execution and live test results are not exposed through the Nuance business-data bridge."],
        };
      }
      if (/telemetry/.test(f)) {
        return {
          ...base(
            module,
            "Telemetry is available as a Tools workspace",
            ["No live telemetry counters or event stream are connected to the Northstar Demo read adapter."],
            {},
            "Tools → Telemetry",
          ),
          dataGaps: ["Live telemetry data is not connected to Nuance's read path."],
        };
      }
      if (/phone|guard directory|asset registry/.test(f)) {
        return {
          ...base(
            module,
            "This Tools subfeature is a WOLF specialist capability, not a Northstar Demo data source",
            ["No phone-link, guard-directory, or phone-asset registry records are configured for Northstar Demo."],
            {},
            `Tools → ${/guard/.test(f) ? "Guard Directory" : /asset/.test(f) ? "Phone Asset Registry" : "Phone Link"}`,
          ),
          dataGaps: ["This specialist Tools feature has no Northstar Demo workspace data source."],
        };
      }
      if (/unit311 support/.test(f)) {
        return {
          ...base(
            module,
            "Unit311 Support is a platform support channel, not Northstar customer support tickets",
            ["Northstar customer support ticket data is available under the Support Desk module."],
            {},
            "Tools → Unit311 Support",
          ),
          dataGaps: ["Unit311 platform support records are not included in the Northstar Demo workspace read."],
        };
      }
      if (/phone|guard directory|asset registry/.test(f)) {
        return {
          ...base(
            module,
            "This Tools subfeature is a WOLF specialist capability, not a Northstar Demo data source",
            ["No phone-link, guard-directory, or phone-asset registry records are configured for Northstar Demo."],
            {},
            `Tools → ${/guard/.test(f) ? "Guard Directory" : /asset/.test(f) ? "Phone Asset Registry" : "Phone Link"}`,
          ),
          dataGaps: ["This specialist Tools feature has no Northstar Demo workspace data source."],
        };
      }
      if (/unit311 support/.test(f)) {
        return {
          ...base(
            module,
            "Unit311 Support is a platform support channel, not Northstar customer support tickets",
            ["Northstar customer support ticket data is available under the Support Desk module."],
            {},
            "Tools → Unit311 Support",
          ),
          dataGaps: ["Unit311 platform support records are not included in the Northstar Demo workspace read."],
        };
      }
      return base(
        module,
        "Tools — website, integrations, testing, telemetry, and users",
        [
          `${integrations.length} integrations · ${users.length} users`,
          "Website management and telemetry available for operators.",
        ],
        { integrations: integrations.length, users: users.length },
        "Tools → Integrations / Users",
      );
    }

    case "external-client-access":
      {
        const externalUsers = getNorthstarExternalUsers();
        if (/external user|users-external|user list/.test(f)) {
          const active = externalUsers.filter((user) => user.isActive);
          return base(
            module,
            `${active.length} active external client accounts`,
            active.slice(0, 10).map((user) => `${user.organisation} — portal access active`),
            { activeExternalUsers: active.length, totalExternalUsers: externalUsers.length },
            "External Client Access → External Users",
            {
              users: active.map((user) => ({
                id: user.id,
                organisation: user.organisation,
                clientId: user.clientId,
                isActive: user.isActive,
                lastLoggedIn: user.lastLoggedIn,
              })),
            },
          );
        }
        return base(
          module,
          "External Client Access — client portal accounts and scoped access",
          [
            `${externalUsers.filter((user) => user.isActive).length} active external accounts of ${externalUsers.length}.`,
            "Portal accounts are scoped to client organisations; individual login details are not included.",
          ],
          { activeExternalUsers: externalUsers.filter((user) => user.isActive).length },
          "External Client Access → Dashboard",
          { organisations: [...new Set(externalUsers.map((user) => user.organisation))] },
        );
      }

    case "settings":
      if (/billing/.test(f)) {
        return {
          ...base(
            module,
            "Workspace billing configuration is not available in the Demo read fixture",
            ["No invoice or subscription balance is returned from the Settings module read."],
            {},
            "Settings → Billing",
          ),
          dataGaps: ["Workspace billing and subscription records are not connected to Nuance's read path."],
        };
      }
      if (/appearance/.test(f)) {
        return base(
          module,
          "Appearance preferences are user-specific settings",
          ["Theme and display preferences are configured in Settings and are not business-wide facts."],
          {},
          "Settings → Appearance",
        );
      }
      if (/profile/.test(f)) {
        return base(
          module,
          "Profile settings are specific to the signed-in user",
          ["Nuance does not return private profile/contact values through the shared business-data bridge."],
          {},
          "Settings → Profile",
        );
      }
      return base(
        module,
        "Settings — profile, workspace general, billing, and appearance",
        [
          "Northstar demo billing shows software provider sync.",
          "Sidebar reorder and module preferences under General.",
        ],
        { sections: 4 },
        "Settings → General / Billing",
      );

    case "hr": {
      const employees = getNorthstarHrEmployees();
      const payroll = getNorthstarPayrollDashboard();
      if (/org\s*chart|organization chart|organisation chart|reporting structure/.test(f)) {
        const byDepartment = employees.reduce<Record<string, number>>((counts, employee) => {
          counts[employee.department] = (counts[employee.department] ?? 0) + 1;
          return counts;
        }, {});
        const byLocation = employees.reduce<Record<string, number>>((counts, employee) => {
          counts[employee.location] = (counts[employee.location] ?? 0) + 1;
          return counts;
        }, {});
        return base(
          module,
          `Organisation chart — ${employees.length} employees across ${Object.keys(byDepartment).length} departments and ${Object.keys(byLocation).length} locations`,
          [
            ...Object.entries(byDepartment).map(([department, count]) => `${department}: ${count}`),
            ...Object.entries(byLocation).map(([location, count]) => `${location}: ${count}`),
          ],
          { employees: employees.length, departments: Object.keys(byDepartment).length, locations: Object.keys(byLocation).length },
          "Human Resources → Org Chart",
        );
      }
      if (/hr-dashboard/.test(f)) {
        return base(
          module,
          `HR dashboard — ${employees.length} employees · ${buildNorthstarRecruitmentVacancies().length} open vacancies`,
          [
            buildNorthstarHeadcountGrowthSummary().headline,
            `Monthly payroll gross ${formatNorthstarGbp(payroll.monthlyGrossPayroll)}.`,
          ],
          {
            employees: employees.length,
            vacancies: buildNorthstarRecruitmentVacancies().length,
            monthlyPayrollGross: payroll.monthlyGrossPayroll,
          },
          "Human Resources → Dashboard",
        );
      }
      if (/leave|attendance|time/.test(f)) {
        const leave = buildNorthstarLeaveRequests().filter((r) => r.status === "approved");
        return base(
          module,
          `${leave.length} approved leave requests on calendar`,
          leave.slice(0, 6).map((r) => `${r.employeeName} — ${r.startDate} to ${r.endDate}`),
          { onLeave: leave.length },
          "Human Resources → Time & Attendance",
          { leave },
        );
      }
      if (/recruit|vacanc/.test(f)) {
        const vacancies = buildNorthstarRecruitmentVacancies();
        return base(
          module,
          `${vacancies.length} open vacancies`,
          vacancies.map((v) => `${v.title} — ${v.department} — ${v.status}`),
          { vacancies: vacancies.length },
          "Human Resources → Recruitment",
          { vacancies },
        );
      }
      if (/performance|review/.test(f)) {
        const reviews = buildNorthstarHrMockState().reviews;
        return base(
          module,
          `${reviews.length} performance reviews in cycle`,
          reviews.slice(0, 5).map((r) => `${r.employeeName} — ${r.status} — rating ${r.overallRating ?? "—"}`),
          { reviews: reviews.length },
          "Human Resources → Performance",
          { reviews },
        );
      }
      if (/payroll/.test(f)) {
        return base(
          module,
          `Payroll gross ${formatNorthstarGbp(payroll.monthlyGrossPayroll)} · employer taxes ${formatNorthstarGbp(payroll.estimatedEmployerTaxes)}`,
          [
            payroll.recentRuns[0]?.notes ?? "Latest payroll run complete",
            `${employees.length} employees on monthly payroll`,
          ],
          { grossGbp: payroll.monthlyGrossPayroll, employees: employees.length },
          "Human Resources → Payroll",
          { payroll },
        );
      }
      if (/report|headcount|growth|graph|chart/.test(f)) {
        const hr = buildNorthstarHeadcountGrowthSummary();
        return base(
          module,
          hr.headline,
          hr.bullets,
          { headcount: hr.series[hr.series.length - 1]?.total ?? 25 },
          "Human Resources → HR Reports",
          { headcountByYear: hr.series, chart: hr },
        );
      }
      return base(
        module,
        `Human Resources — ${employees.length} employees across Manchester, Bristol, and Austin`,
        [
          `${buildNorthstarRecruitmentVacancies().length} open roles · payroll gross ${formatNorthstarGbp(payroll.monthlyGrossPayroll)}`,
          buildNorthstarHeadcountGrowthSummary().headline,
        ],
        { headcount: employees.length },
        "Human Resources → Employees",
        { employees: employees.slice(0, 10) },
      );
    }

    case "qms": {
      const tqms = getTqmsMockSnapshot();
      const capas = tqms.capas ?? [];
      const audits = tqms.audits ?? [];
      const docs = tqms.documents ?? [];
      if (/capa/.test(f)) {
        return base(
          module,
          `${capas.length} CAPA records — ${capas.filter((c) => c.status !== "Closed").length} open`,
          capas.slice(0, 5).map((c) => `${c.reference} — ${c.issue} — ${c.status}`),
          { openCapa: capas.filter((c) => c.status !== "Closed").length },
          "QMS → CAPA",
          { capas },
        );
      }
      if (/audit/.test(f)) {
        return base(
          module,
          `${audits.length} internal audits scheduled or complete`,
          audits.slice(0, 4).map((a) => `${a.title} — ${a.status} — ${a.scheduledFor}`),
          { audits: audits.length },
          "QMS → Internal Audits",
          { audits },
        );
      }
      if (/document/.test(f)) {
        return base(
          module,
          `${docs.length} controlled documents`,
          docs.slice(0, 5).map((d) => `${d.number} — ${d.title} — ${d.status}`),
          { documents: docs.length },
          "QMS → Document Control",
          { documents: docs },
        );
      }
      if (/management review/.test(f)) {
        return base(
          module,
          `Management Review — ${capas.filter((c) => c.status !== "Closed").length} open CAPAs · ${audits.length} audit records`,
          [
            `${docs.length} controlled documents available for review.`,
            `${audits.filter((audit) => /open|scheduled|in progress/i.test(audit.status)).length} audit records are open or scheduled.`,
            `${capas.filter((capa) => capa.status !== "Closed").length} CAPAs require follow-up.`,
          ],
          {
            openCapa: capas.filter((c) => c.status !== "Closed").length,
            audits: audits.length,
            controlledDocuments: docs.length,
          },
          "QMS → Management Review",
          { capas, audits, documents: docs },
        );
      }
      if (/report/.test(f)) {
        const openCapa = capas.filter((capa) => capa.status !== "Closed").length;
        const openAudits = audits.filter((audit) => /open|scheduled|in progress/i.test(audit.status)).length;
        return base(
          module,
          `QMS reports — ${openCapa} open CAPAs · ${openAudits} open/scheduled audits · ${docs.length} controlled documents`,
          [
            `CAPA status total: ${capas.length}; open: ${openCapa}.`,
            `Audit status total: ${audits.length}; open or scheduled: ${openAudits}.`,
            `Controlled document count: ${docs.length}.`,
          ],
          { openCapa, openAudits, controlledDocuments: docs.length },
          "QMS → Reporting",
          { capas, audits, documents: docs },
        );
      }
      return base(
        module,
        `QMS — ${capas.filter((c) => c.status !== "Closed").length} open CAPAs · ${audits.length} audits`,
        [
          `${docs.length} controlled documents · ISO 9001 surveillance on track`,
          "Firmware QA backlog linked to engineering CAPA.",
        ],
        { openCapa: capas.filter((c) => c.status !== "Closed").length, audits: audits.length },
        "QMS → Dashboard",
        { capas, audits, documents: docs },
      );
    }

    case "financials": {
      const ledger = getNorthstarLedgerAccounts();
      const invoices = getNorthstarInvoices();
      const payables = getNorthstarPayables();
      const latestMonths = northstarFinancialMonths().slice(-6);
      if (/payable|supplier invoice|due dates?|approval|payments?|ap\b/.test(f)) {
        const unpaid = payables.filter((payable) => !payable.paid);
        const selectedPayables =
          /due date|due soon/.test(f)
            ? unpaid.filter((payable) => payable.dueDate >= "2026-08-16" && payable.dueDate <= "2026-09-15")
            : /payments?/.test(f)
              ? payables.filter((payable) => payable.paid)
              : /supplier invoice|invoice section/.test(f)
                ? payables
                : unpaid;
        const outstandingGbp = selectedPayables.reduce((sum, payable) => sum + payable.amount, 0);
        const payableBullets = selectedPayables.length
          ? selectedPayables.slice(0, 8).map(
              (payable) =>
                `${payable.supplier} — ${payable.description} — ${formatNorthstarGbp(payable.amount)} — due ${payable.dueDate}`,
            )
          : ["No paid supplier-payment records are present in the Demo fixture."];
        return base(
          module,
          `Accounts payable — ${selectedPayables.length} ${/payments?/.test(f) ? "payments" : /due date|due soon/.test(f) ? "items due within 30 days" : /approval/.test(f) ? "items in approvals" : "supplier invoices"} · ${formatNorthstarGbp(outstandingGbp)}`,
          payableBullets,
          {
            selectedItems: selectedPayables.length,
            outstandingGbp,
            paidInvoices: payables.length - unpaid.length,
          },
          "Financials → Accounts Payable",
          { payables: selectedPayables },
        );
      }
      if (/journal/.test(f)) {
        const journals = getNorthstarJournalEntries();
        return base(
          module,
          `${journals.length} Demo general-ledger journals`,
          journals.slice(0, 8).map(
            (journal) => `${journal.journalDate} — ${journal.reference} — ${journal.description} — ${journal.status} — debit ${formatNorthstarGbp(journal.debitTotal)} / credit ${formatNorthstarGbp(journal.creditTotal)}`,
          ),
          { journals: journals.length },
          "Financials → General Ledger → Journals",
          { journals },
        );
      }
      if (/trial balance/.test(f)) {
        const trialBalance = getNorthstarTrialBalance();
        return base(
          module,
          `${trialBalance.length} trial-balance accounts — Demo ledger snapshot`,
          trialBalance.slice(0, 8).map(
            (row) => `${row.code} — ${row.name} — debit ${formatNorthstarGbp(row.debit)} · credit ${formatNorthstarGbp(row.credit)}`,
          ),
          { accounts: trialBalance.length },
          "Financials → General Ledger → Trial Balance",
          { trialBalance },
        );
      }
      if (/general\s+ledger|gl\b|ledger|chart of accounts/.test(f)) {
        return base(
          module,
          `${ledger.length} GL accounts — trial balance balanced`,
          ledger.slice(0, 6).map((a) => `${a.code} — ${a.name} — ${formatNorthstarGbp(a.balance ?? 0)}`),
          { accounts: ledger.length },
          "Financials → General Ledger",
          { accounts: ledger },
        );
      }
      if (/receivable|ar\b|invoice|collection/.test(f)) {
        const openInvoices = invoices.filter(
          (invoice) => invoice.status === "issued" || invoice.status === "overdue",
        );
        const overdue = openInvoices.filter((invoice) => invoice.status === "overdue");
        const selectedInvoices =
          /overdue|collection/.test(f)
            ? overdue
            : /outstanding/.test(f)
              ? openInvoices
              : invoices;
        const outstandingGbp = selectedInvoices.reduce((sum, invoice) => sum + invoice.amount, 0);
        const overdueGbp = overdue.reduce((sum, invoice) => sum + invoice.amount, 0);
        return base(
          module,
          `Accounts receivable — ${selectedInvoices.length} ${/overdue|collection/.test(f) ? "overdue collections" : /outstanding/.test(f) ? "outstanding invoices" : "invoices"} · ${formatNorthstarGbp(outstandingGbp)}`,
          [
            `${overdue.length} overdue · ${formatNorthstarGbp(overdueGbp)} overdue balance`,
            ...selectedInvoices.slice(0, 6).map(
              (invoice) =>
                `${invoice.invoiceNumber} — ${invoice.clientName ?? "Client"} — ${formatNorthstarGbp(invoice.amount)} — ${invoice.status} — due ${invoice.dueDate}`,
            ),
          ],
          {
            outstandingInvoices: openInvoices.length,
            outstandingGbp,
            overdueInvoices: overdue.length,
            overdueGbp,
          },
          "Financials → Accounts Receivable",
          { invoices: selectedInvoices },
        );
      }
      if (/expense/.test(f)) {
        const allExpenses = getNorthstarExpenses();
        if (/config/.test(f)) {
          return {
            ...base(
              module,
              "Expense configuration is an administrative write surface",
              ["Nuance can report claims, but it does not read or change expense-policy configuration."],
              {},
              "Financials → Expenses → Configuration",
            ),
            dataGaps: ["Expense-policy configuration is not exposed through the read-only Nuance bridge."],
          };
        }
        if (/add/.test(f)) {
          return base(
            module,
            "Adding an expense is a write action",
            ["Nuance does not submit or create an expense claim from this read-only business-data tool."],
            {},
            "Financials → Expenses → Add Expense",
          );
        }
        const expenseRows = /approval/.test(f)
          ? allExpenses.filter((expense) =>
              ["submitted", "changes_requested"].includes(expense.workflowStatus),
            )
          : /runs?/.test(f)
            ? allExpenses.filter((expense) => Boolean(expense.expenseRunId))
            : allExpenses.slice(0, 10);
        const expenseBullets = expenseRows.length
          ? expenseRows.map(
              (expense) =>
                `${expense.supplier ?? expense.submitterName ?? "Supplier"} — ${expense.purposeDescription ?? "Expense"} — ${formatNorthstarGbp(Number(expense.amount) || 0)} — ${expense.paid ? "paid" : "unpaid"}`,
            )
          : [
              /approval/.test(f)
                ? "No expense claims are currently waiting for approval in the Demo fixture."
                : "No expense claims are assigned to a run in the Demo fixture.",
            ];
        return base(
          module,
          `Expense register — ${expenseRows.length} ${/approval/.test(f) ? "claims awaiting review" : /runs?/.test(f) ? "claims assigned to expense runs" : "recent Demo claims"}`,
          expenseBullets,
          { recentClaims: expenseRows.length },
          "Financials → Expenses",
          { expenses: expenseRows },
        );
      }
      if (/cash position/.test(f)) {
        return base(
          module,
          `Cash position — ${formatNorthstarGbp(NORTHSTAR_CASH_GBP)} in the Demo financial model`,
          [`Monthly operating expenditure reference: ${formatNorthstarGbp(NORTHSTAR_MONTHLY_OPEX)}.`],
          { cashPositionGbp: NORTHSTAR_CASH_GBP, monthlyOpexGbp: NORTHSTAR_MONTHLY_OPEX },
          "Financials → Banking → Cash Position",
        );
      }
      if (/reconcil/.test(f)) {
        const unmatched = invoices.filter(
          (invoice) => !invoice.wiseMatched && invoice.status === "paid",
        );
        return base(
          module,
          `Bank reconciliation — ${unmatched.length} paid invoices lack a Wise match`,
          [
            `Wise reconciliation fixture: ${invoices.filter((invoice) => invoice.wiseMatched).length} invoices matched; ${unmatched.length} paid invoices unmatched.`,
            "This is the Demo financial model, not a live bank statement.",
          ],
          {
            cashPositionGbp: NORTHSTAR_CASH_GBP,
            paidInvoiceReconciliationGaps: unmatched.length,
          },
          "Financials → Banking → Reconciliation",
          { unmatchedPaidInvoices: unmatched },
        );
      }
      if (/bank|treasury|wise/.test(f)) {
        return base(
          module,
          `Wise bank overview — modelled cash position ${formatNorthstarGbp(NORTHSTAR_CASH_GBP)}`,
          [
            "Account-level bank statements and balances are not exposed in this Nuance read.",
            `Latest monthly revenue ${formatNorthstarGbp(NORTHSTAR_MONTHLY_REVENUE)}.`,
          ],
          { modelledCashPositionGbp: NORTHSTAR_CASH_GBP },
          "Financials → Bank",
        );
      }
      if (
        /budget|actual vs|actual versus|forecast|cash flow|cashflow|management accounts|financial report|kpi|planning/.test(
          f,
        )
      ) {
        const rows = latestMonths.map((month) => ({
          month,
          revenue: northstarMonthlyRevenueForMonth(month),
          opex: northstarMonthlyOpexForMonth(month),
        }));
        const dataGaps =
          /budget|actual vs|actual versus/.test(f)
            ? [
                "A separately approved budget dataset is not connected to this Demo read; actual-versus-budget variance cannot be stated.",
              ]
            : [];
        const section =
          /budget|actual vs|actual versus/.test(f)
            ? "Budget / Actual vs Budget"
            : /cash flow|cashflow/.test(f)
              ? "Cash Flow"
              : /forecast/.test(f)
                ? "Forecast"
                : /kpi/.test(f)
                  ? "KPIs"
                  : /management accounts/.test(f)
                    ? "Management Accounts"
                    : /financial report/.test(f)
                      ? "Financial Reports"
                      : "Planning";
        return {
          ...base(
            module,
            `${section} — YTD revenue ${formatNorthstarGbp(NORTHSTAR_REVENUE_YTD)} · YTD net profit ${formatNorthstarGbp(NORTHSTAR_NET_PROFIT_YTD)}`,
            [
              `Latest monthly revenue ${formatNorthstarGbp(NORTHSTAR_MONTHLY_REVENUE)} · gross margin ${northstarGrossMarginPct(NORTHSTAR_MONTHLY_REVENUE)}% · monthly opex ${formatNorthstarGbp(NORTHSTAR_MONTHLY_OPEX)}.`,
              ...rows.map(
                (row) =>
                  `${row.month}: revenue ${formatNorthstarGbp(row.revenue)} · opex ${formatNorthstarGbp(row.opex)}`,
              ),
            ],
            {
              revenueYtdGbp: NORTHSTAR_REVENUE_YTD,
              netProfitYtdGbp: NORTHSTAR_NET_PROFIT_YTD,
              grossMarginPct: northstarGrossMarginPct(NORTHSTAR_MONTHLY_REVENUE),
              monthlyOpexGbp: NORTHSTAR_MONTHLY_OPEX,
            },
            `Financials → Planning / ${section}`,
            { monthlyActuals: rows },
          ),
          ...(dataGaps.length ? { dataGaps } : {}),
        };
      }
      return base(
        module,
        "Financials — revenue, margin, cash, and GL connected for EA",
        [
          `${ledger.length} GL accounts · payroll and P&L available for PDF export`,
          "Ask for P&L, balance sheet, and cash for scoped PDF generation.",
        ],
        { glAccounts: ledger.length },
        "Financials → Dashboard",
        { ledger },
      );
    }

    case "fundraising": {
      const pipeline = getNorthstarFundraisingPipeline().filter((d) => d.stage !== "Passed");
      if (/cap\s+table|shareholder/.test(f)) {
        const cap = buildNorthstarCapTableSnapshot();
        return base(
          module,
          `${cap.shareholders.length} shareholders on the Northstar cap table`,
          cap.shareholders.slice(0, 10).map(
            (holder) => `${holder.holder} — ${holder.ownershipPct}% — ${holder.shareClass}`,
          ),
          {
            shareholders: cap.shareholders.length,
            optionPoolPct: cap.optionPool.authorisedPct,
          },
          "Fundraising → Cap Table Management",
          { capTable: cap },
        );
      }
      if (/meeting/.test(f)) {
        const meetings = getNorthstarFundraisingMeetings();
        return base(
          module,
          `${meetings.length} fundraising meetings recorded`,
          meetings.slice(0, 8).map(
            (meeting) => `${meeting.date} — ${meeting.title} — ${meeting.firm} — ${meeting.status}`,
          ),
          { meetings: meetings.length },
          "Fundraising → Meetings",
          { meetings },
        );
      }
      if (/investor/.test(f)) {
        return base(
          module,
          `${pipeline.length} active investor conversations`,
          pipeline.map((d) => `${d.firm} — ${d.stage} — ${formatNorthstarGbp(d.amountGbp)}`),
          { deals: pipeline.length },
          "Fundraising → Investors",
          { pipeline },
        );
      }
      if (/data\s+room/.test(f)) {
        const rooms = getNorthstarDataRooms();
        return base(
          module,
          `${rooms.length} data rooms prepared`,
          rooms.map((r) => `${r.investor} — ${r.status} — ${r.lastUpdatedAt}`),
          { dataRooms: rooms.length },
          "Fundraising → Data Rooms",
          { dataRooms: rooms },
        );
      }
      if (/pitch|deck/.test(f)) {
        const decks = getNorthstarPitchDecks();
        return base(
          module,
          `${decks.length} pitch deck versions`,
          decks.map((d) => `${d.title} — v${d.version} — ${d.lastUpdatedAt}`),
          { decks: decks.length },
          "Fundraising → Pitch Decks",
          { decks },
        );
      }
      const pipelineGbp = pipeline.reduce((s, d) => s + d.amountGbp, 0);
      return base(
        module,
        `Seed round pipeline ${formatNorthstarGbp(pipelineGbp)} active`,
        pipeline.slice(0, 5).map((d) => `${d.firm} (${d.stage}) — ${formatNorthstarGbp(d.amountGbp)}`),
        { activeDeals: pipeline.length, pipelineGbp },
        "Fundraising → Pipeline",
        { pipeline },
      );
    }

  }

  // Delegate modules still implemented in executive-intelligence (engineering, board, etc.)
  return base(
    module,
    `Northstar ${module} module`,
    options?.question ? [`Query: ${options.question}`] : ["Open the module in the sidebar for full detail."],
    {},
    `Navigate to ${module} in the left sidebar.`,
  );
}
