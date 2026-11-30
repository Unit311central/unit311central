/**
 * WOLF workspace discovery for central Add User (client + reserve signals).
 * Run: node --import tsx src/lib/__tests__/wolf-workspace-discovery.check.ts
 */
import assert from "node:assert/strict";

import {
  isWolfEcosystemWorkspaceByMetadata,
  workspaceMatchesWolfDiscoverySignals,
  workspaceSlugHintsFromCompanyName,
} from "@/lib/wolf/wolf-workspace-discovery";
import { IVANHOE_SLUG } from "@/lib/wolf/ivanhoe-surface";

assert.deepEqual(workspaceSlugHintsFromCompanyName("Ivanhoe Mine"), [
  "ivanhoe-mine",
  "ivanhoemine",
  "ivanhoe",
]);

assert.equal(
  isWolfEcosystemWorkspaceByMetadata({
    slug: "interfaceworx",
    enabledModules: ["clients"],
    enabledSubModules: [],
  }),
  false,
);

assert.equal(
  isWolfEcosystemWorkspaceByMetadata({
    slug: IVANHOE_SLUG,
    enabledModules: [],
    enabledSubModules: [],
  }),
  true,
  "ivanhoe slug is a known WOLF customer workspace",
);

const signals = {
  slugHints: new Set(["ivanhoe-mine", "ivanhoemine", "ivanhoe"]),
  companyNameHints: new Set(["ivanhoe mine"]),
};

assert.equal(
  workspaceMatchesWolfDiscoverySignals(
    { slug: "ivanhoemine", name: "Ivanhoe Mine", companyName: "Ivanhoe Mine" },
    signals,
  ),
  true,
  "compact slug matches dashed client hint",
);

assert.equal(
  workspaceMatchesWolfDiscoverySignals(
    { slug: "ivanhoe", name: "Ivanhoe", companyName: "Ivanhoe Mine" },
    signals,
  ),
  true,
  "company name hint matches workspace display",
);

console.log("ok  wolf-workspace-discovery checks passed\n");