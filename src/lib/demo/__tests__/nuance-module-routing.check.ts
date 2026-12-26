/**
 * Verifies that Nuance Live Emma can route natural-language questions to all 22
 * core modules and that each routed module returns curated Northstar evidence.
 *
 * Run: npm run prove:nuance-modules
 */
import assert from "node:assert/strict";

import {
  NUANCE_CORE_MODULE_LABELS,
  inferNuanceNorthstarModules,
  nuanceDirectReadToolForTarget,
  resolveNuanceFeatureTarget,
  resolveNuanceReadTargets,
} from "@/lib/demo/nuance-module-routing";
import { queryNorthstarModule } from "@/lib/demo/executive-intelligence";
import type { NorthstarModuleId } from "@/lib/demo/northstar-module-id";
import { WORKSPACE_MODULE_CATALOGUE } from "@/lib/platform-workspaces/module-catalogue";

type Case = {
  coreModule: (typeof NUANCE_CORE_MODULE_LABELS)[number];
  question: string;
  expected: NorthstarModuleId;
};

const CASES: Case[] = [
  { coreModule: "Home", question: "Give me the executive dashboard home pulse", expected: "home" },
  { coreModule: "Executive Assistant", question: "What can the executive assistant do?", expected: "executive-assistant" },
  { coreModule: "Intelligence", question: "What do market signals and competitors show?", expected: "intelligence" },
  { coreModule: "Business Central", question: "Show client onboarding journeys in business central", expected: "business-central" },
  { coreModule: "Sales Management", question: "What does the sales pipeline and sales forecast look like?", expected: "business-central" },
  { coreModule: "Finances", question: "What is our cash position and revenue trend?", expected: "financials" },
  { coreModule: "Fundraising", question: "How is the seed round fundraising pipeline doing?", expected: "fundraising" },
  { coreModule: "Board", question: "Summarise board governance and open actions", expected: "board" },
  { coreModule: "Corporate Information", question: "List corporate office locations and contracts", expected: "corporate" },
  { coreModule: "Operations", question: "What is the status of operations inventory and procurement?", expected: "operations" },
  { coreModule: "Marketing and Events", question: "What marketing campaigns and events are planned?", expected: "marketing" },
  { coreModule: "Tech Mgmt", question: "Show technology SaaS spend and telecoms", expected: "technology" },
  { coreModule: "Human Resources", question: "What is the HR headcount and leave position?", expected: "hr" },
  { coreModule: "Business Productivity", question: "What is available in business productivity?", expected: "productivity" },
  { coreModule: "Support Desk", question: "How many support desk tickets are open?", expected: "support" },
  { coreModule: "Project Management", question: "What is the status of our projects?", expected: "project-management" },
  { coreModule: "Engineering", question: "Give me the engineering programme milestones", expected: "engineering" },
  { coreModule: "Training", question: "What training courses are available?", expected: "training" },
  { coreModule: "QMS", question: "What QMS audits and CAPAs are in progress?", expected: "qms" },
  { coreModule: "Tools", question: "Which tools and integrations are configured?", expected: "tools" },
  { coreModule: "External Client Access", question: "Explain external client access and the client portal", expected: "external-client-access" },
  { coreModule: "Settings", question: "What billing and appearance settings are configured?", expected: "settings" },
];

function main() {
  assert.equal(CASES.length, 22, "All 22 core modules must have a question");
  assert.equal(NUANCE_CORE_MODULE_LABELS.length, 22, "Core module catalogue must have 22 labels");

  for (const testCase of CASES) {
    const routed = inferNuanceNorthstarModules(testCase.question);
    assert.ok(
      routed.includes(testCase.expected),
      `${testCase.coreModule}: expected ${testCase.expected} in [${routed.join(", ")}]`,
    );
    const result = queryNorthstarModule(testCase.expected, { question: testCase.question });
    assert.ok(
      result.headline.trim().length > 0,
      `${testCase.coreModule}: module read returned no headline`,
    );
    assert.ok(
      result.bullets.length > 0,
      `${testCase.coreModule}: module read returned no curated bullets`,
    );
    console.log(
      `ok  ${testCase.coreModule.padEnd(24)} → ${testCase.expected.padEnd(22)} ${result.headline}`,
    );
  }

  const payrollTarget = resolveNuanceFeatureTarget("What is the monthly payroll obligation?");
  assert.equal(payrollTarget?.subModuleId, "hr-payroll");
  assert.equal(payrollTarget?.module, "hr");
  const payrollRead = queryNorthstarModule("hr", {
    question: "What is the monthly payroll obligation?",
    focus: payrollTarget?.focus,
    viewId: payrollTarget?.viewId,
    pageLabel: payrollTarget?.pageLabel,
  });
  assert.ok(Number(payrollRead.metrics.grossGbp) > 0, "Payroll feature must return its aggregate payroll source");
  assert.ok(
    inferNuanceNorthstarModules("Give me a broad review of the entire business").length >= 4,
    "Broad review must return multiple modules",
  );

  const coreModules = WORKSPACE_MODULE_CATALOGUE.filter((entry) => !entry.id.startsWith("wolf-"));
  const catalogueFeatures = coreModules.flatMap((entry) =>
    entry.subModules.map((feature) => ({ entry, feature })),
  );
  assert.equal(coreModules.length, 22, "Feature pass must include every core module");
  assert.equal(catalogueFeatures.length, 166, "Feature pass must include every canonical core submodule");

  let connectedFeatures = 0;
  let directServiceFeatures = 0;
  for (const { entry, feature } of catalogueFeatures) {
    const featurePhrase = feature.id.replace(/-/g, " ");
    const question = `Tell me about ${entry.label} feature ${featurePhrase} (${feature.label})`;
    const target = resolveNuanceFeatureTarget(question);
    assert.ok(target, `${entry.id}/${feature.id}: no feature-level route for "${question}"`);
    assert.equal(
      target.subModuleId,
      feature.id,
      `${entry.id}/${feature.id}: routed to wrong feature ${target.subModuleId}`,
    );
    const readTargets = resolveNuanceReadTargets(question);
    assert.equal(readTargets[0]?.subModuleId, feature.id);
    const directTool = nuanceDirectReadToolForTarget(target, question);
    const expectsDirectTool =
      [
        "content-studio",
        "info-email",
        "calendar",
        "messaging",
        "communications",
        "internal-work-packages",
        "engineering-technical-files",
      ].includes(feature.id) ||
      feature.id.startsWith("engineering-sops-");
    assert.equal(
      Boolean(directTool),
      expectsDirectTool,
      `${entry.id}/${feature.id}: direct service connector mapping mismatch`,
    );
    if (directTool) directServiceFeatures += 1;

    const result = queryNorthstarModule(target.module, {
      question,
      focus: target.focus,
      viewId: target.viewId,
      pageLabel: target.pageLabel,
    });
    assert.ok(
      result.headline.trim().length > 0,
      `${entry.id}/${feature.id}: no headline from the connected read adapter`,
    );
    assert.ok(
      result.bullets.length > 0,
      `${entry.id}/${feature.id}: no evidence bullets from the connected read adapter`,
    );
    assert.notEqual(
      result.headline,
      `Northstar ${target.module} module`,
      `${entry.id}/${feature.id}: fell through to the unconnected generic module response`,
    );
    connectedFeatures += 1;
  }

  const boardMembers = resolveNuanceFeatureTarget("Who are the board members?");
  assert.equal(boardMembers?.subModuleId, "board-members");
  const boardRead = queryNorthstarModule("board", {
    question: "Who are the board members?",
    focus: boardMembers?.focus,
    viewId: boardMembers?.viewId,
    pageLabel: boardMembers?.pageLabel,
  });
  assert.equal(boardRead.metrics.members, 5);
  assert.ok(boardRead.bullets.some((line) => line.includes("Sarah Pemberton")));

  const budgetTarget = resolveNuanceFeatureTarget("Show Finances actual versus budget");
  assert.equal(budgetTarget?.subModuleId, "finances-planning-actual-vs-budget");
  const budgetRead = queryNorthstarModule("financials", {
    question: "Show Finances actual versus budget",
    focus: budgetTarget?.focus,
    viewId: budgetTarget?.viewId,
    pageLabel: budgetTarget?.pageLabel,
  });
  assert.ok(
    budgetRead.dataGaps?.some((gap) => gap.includes("approved budget")),
    "Missing actual-vs-budget source must be disclosed rather than fabricated",
  );

  const bankAccountsTarget = resolveNuanceFeatureTarget(
    "Show Corporate Information bank accounts",
  );
  const bankAccountsRead = queryNorthstarModule("corporate", {
    question: "Show Corporate Information bank accounts",
    focus: bankAccountsTarget?.focus,
    viewId: bankAccountsTarget?.viewId,
    pageLabel: bankAccountsTarget?.pageLabel,
  });
  assert.ok(bankAccountsRead.dataGaps?.length, "Unconnected bank-account details must be reported as a data gap");

  console.log(
    `\nAll ${coreModules.length} core modules and ${connectedFeatures} catalogue feature routes returned curated evidence; ${directServiceFeatures} features also map to workspace-scoped live read services.`,
  );
}

main();
