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