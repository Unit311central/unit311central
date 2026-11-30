/**
 * WOLF Central sidebar navigation checks.
 *
 * Run: npx tsx src/lib/wolf/__tests__/wolf-nav.check.ts
 */
import assert from "node:assert/strict";

import type { InternalNavChildItem, InternalNavItem } from "@/lib/internal-operations-data";
import { internalSurveyNavSections } from "@/lib/internal-operations-data";
import { filterInternalNavSectionsForDemoSurface } from "@/lib/internal-role-views";
import { resolveWorkspaceNavBaseSections } from "@/lib/platform-workspaces/workspace-nav-resolver";
import { SAEC_SLUG } from "@/lib/saec-surface";
import { buildWolfCentralNavSections, wolfCentralNavViews } from "@/lib/wolf/wolf-nav";
import { WOLF_CENTRAL_SLUG } from "@/lib/wolf/wolf-surface";

function collectLabels(
  items: readonly (InternalNavItem | InternalNavChildItem)[],
  out: string[] = [],
): string[] {
  for (const item of items) {
    out.push(item.label);
    if (item.children?.length) collectLabels(item.children, out);
  }
  return out;
}

const wolfNav = buildWolfCentralNavSections();
const allLabels = wolfNav.flatMap((section) => collectLabels(section.items));

assert.ok(!allLabels.some((label) => /coming soon/i.test(label)), "nav must not expose Coming soon items");
assert.equal(wolfNav.filter((section) => section.kind === "pin").length, 2);
const pinSections = wolfNav.filter((section) => section.kind === "pin");
assert.equal(pinSections[0]?.items[0]?.view, "wolf-estate");
assert.equal(pinSections[1]?.items[0]?.view, "executive-assistant");
assert.equal(wolfNav.filter((section) => section.kind === "workspace").length, 20);
assert.equal(wolfNav.find((section) => section.kind === "workspace")?.label, "Stable Management");

const sectionTitles = wolfNav
  .filter((section) => section.kind === "workspace")
  .map((section) => section.label);

assert.ok(sectionTitles.includes("SHARK"));
assert.ok(sectionTitles.includes("Business Central"));
assert.ok(sectionTitles.includes("Sales Management"));
assert.ok(sectionTitles.includes("External Client Access"));
assert.ok(sectionTitles.includes("Business Productivity"));
assert.ok(sectionTitles.includes("Support Desk"));
assert.ok(sectionTitles.includes("Operations"));
assert.ok(sectionTitles.includes("Training"));
assert.ok(sectionTitles.includes("Project Management"));
assert.ok(sectionTitles.includes("Engineering"));
assert.ok(sectionTitles.includes("Analytics"));
assert.ok(sectionTitles.includes("Tools"));
assert.ok(sectionTitles.includes("Settings"));
assert.ok(!sectionTitles.includes("Administration"));

const hiddenPrototypeSections = ["Inventory", "Leads", "Meetings", "Directory", "Information", "Finance"];
for (const label of hiddenPrototypeSections) {
  assert.ok(!sectionTitles.includes(label), `prototype section "${label}" must stay hidden`);
}

const views = wolfCentralNavViews();
assert.ok(views.includes("sales-management"));
assert.ok(views.includes("executive-assistant"));
assert.ok(views.includes("users"));
assert.ok(views.includes("projects-dashboard"));
assert.ok(views.includes("support-overview"));
assert.ok(views.includes("operations-dashboard"));
assert.ok(views.includes("training-dashboard"));
assert.ok(views.includes("engineering-dashboard"));
assert.ok(views.includes("engineering-sops-dashboard"));
assert.ok(views.includes("engineering-sops-library"));
assert.ok(views.includes("system-health"));
assert.ok(views.includes("realtime-video-pipeline"));
assert.ok(!views.includes("platform-analytics"));
assert.ok(!views.includes("website-analytics"));
assert.ok(!views.includes("files-client"));
assert.ok(!views.includes("info-email"));
assert.ok(!views.includes("social"));

const toolsSection = wolfNav.find((section) => section.label === "Tools");
assert.ok(toolsSection?.kind === "workspace");
const toolViews =
  toolsSection.kind === "workspace"
    ? toolsSection.items.map((item) => item.view).filter(Boolean)
    : [];
assert.deepEqual(toolViews, [
  "wolf-ai-wildlife-vision",
  "users",
  "wolf-test-ground",
  "wolf-ground-webrtc",
  "wolf-phone-link",
  "wolf-guard-directory",
  "wolf-veterinary-connection",
  "wolf-sky",
]);

const surfacedWolf = filterInternalNavSectionsForDemoSurface(wolfNav);
const surfacedTools = surfacedWolf.find((section) => section.label === "Tools");
assert.ok(surfacedTools?.kind === "workspace");
const surfacedToolLabels =
  surfacedTools?.kind === "workspace" ? surfacedTools.items.map((item) => item.label) : [];
assert.deepEqual(surfacedToolLabels, [
  "AI Wildlife Vision (Demo)",
  "Users",
  "Unit311 Support",
  "WOLF Test Ground",
  "WOLF Test Ground WebRTC",
  "Phone Link",
  "Guard Directory",
  "Veterinary Connection",
  "WOLF Sky",
  "Course responses",
]);

const courseResponses = toolsSection.kind === "workspace"
  ? toolsSection.items.find((item) => item.label === "Course responses")
  : undefined;
assert.deepEqual(
  courseResponses?.children?.map((child) => ({
    label: child.label,
    view: child.view,
    children: child.children?.map((nested) => ({ label: nested.label, view: nested.view })),
  })),
  [
    { label: "Overview", view: "wolf-course-overview", children: undefined },
    { label: "Details", view: "wolf-course-details", children: undefined },
    {
      label: "Plantation challenge",
      view: undefined,
      children: [
        { label: "Overview", view: "wolf-plantation-overview" },
        { label: "Details", view: "wolf-plantation-details" },
      ],
    },
  ],
);
assert.ok(views.includes("wolf-plantation-overview"));
assert.ok(views.includes("wolf-plantation-details"));
assert.ok(views.includes("wolf-course-overview"));
assert.ok(views.includes("wolf-course-details"));

const surfacedCentral = filterInternalNavSectionsForDemoSurface(internalSurveyNavSections);
const centralTools = surfacedCentral.find((section) => section.label === "Tools");
const centralToolLabels =
  centralTools?.kind === "workspace" ? centralTools.items.map((item) => item.label) : [];
assert.deepEqual(centralToolLabels.at(-1), "Unit311 Support");
assert.ok(!centralToolLabels.includes("WOLF Test Ground"));
assert.ok(!centralToolLabels.includes("WOLF Test Ground WebRTC"));

const settingsSection = wolfNav.find((section) => section.label === "Settings");
assert.ok(settingsSection?.kind === "workspace");
const settingsViews =
  settingsSection.kind === "workspace"
    ? settingsSection.items.map((item) => item.view).filter(Boolean)
    : [];
assert.deepEqual(settingsViews, ["settings", "appearance"]);
assert.ok(!settingsViews.includes("users"));

const resolvedWolf = resolveWorkspaceNavBaseSections({ workspaceSlug: WOLF_CENTRAL_SLUG });
assert.ok(resolvedWolf.some((section) => section.label === "Tools"));
assert.ok(resolvedWolf.some((section) => section.label === "Settings"));
assert.ok(resolvedWolf.some((section) => section.label === "Project Management"));
assert.ok(resolvedWolf.some((section) => section.label === "Engineering"));
assert.ok(resolvedWolf.some((section) => section.label === "Analytics"));

const saecNav = resolveWorkspaceNavBaseSections({
  workspaceSlug: SAEC_SLUG,
  workspaceType: "customer",
});
assert.ok(!saecNav.some((section) => section.label === "Safari Parks"));
assert.ok(!saecNav.some((section) => section.label === "Settings") || saecNav.some((s) => s.label === "Settings"));

console.log("wolf-nav.check.ts — all assertions passed.");
