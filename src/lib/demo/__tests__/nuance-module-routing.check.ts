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
} from "@/lib/demo/nuance-module-routing";
import { queryNorthstarModule } from "@/lib/demo/executive-intelligence";
import type { NorthstarModuleId } from "@/lib/demo/northstar-module-id";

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

  assert.deepEqual(
    inferNuanceNorthstarModules("What is the monthly payroll obligation?"),
    [],
    "Standalone payroll questions must not be answered from HR headcount fixtures",
  );
  assert.ok(
    inferNuanceNorthstarModules("Give me a broad review of the entire business").length >= 4,
    "Broad review must return multiple modules",
  );
  console.log("\nAll 22 core module routing + evidence checks passed.");
}

main();
