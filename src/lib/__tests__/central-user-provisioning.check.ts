/**
 * Central Add User — Unit311 vs WOLF provisioning context.
 * Run: node --import tsx src/lib/__tests__/central-user-provisioning.check.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  intersectAllowedViewsWithWorkspace,
  isWolfEcosystemWorkspaceRecord,
  supportsCentralUserProvisioningContext,
} from "@/lib/central-user-provisioning";

assert.equal(supportsCentralUserProvisioningContext("unit311", "admin@unit311central.com"), true);
assert.equal(supportsCentralUserProvisioningContext("interfaceworx", "owner@example.com"), false);
assert.equal(
  supportsCentralUserProvisioningContext("wolf-central", "jordi@wolf.unit311central.com"),
  false,
);

assert.equal(
  isWolfEcosystemWorkspaceRecord({
    slug: "wolf-central",
    enabledModules: [],
    enabledSubModules: [],
  }),
  true,
);
assert.equal(
  isWolfEcosystemWorkspaceRecord({
    slug: "pailex",
    enabledModules: [],
    enabledSubModules: [],
  }),
  true,
);
assert.equal(
  isWolfEcosystemWorkspaceRecord({
    slug: "interfaceworx",
    enabledModules: ["clients"],
    enabledSubModules: [],
  }),
  false,
);
assert.equal(
  isWolfEcosystemWorkspaceRecord({
    slug: "acmemining",
    enabledModules: ["wolf-animals"],
    enabledSubModules: [],
  }),
  true,
);

const scoped = intersectAllowedViewsWithWorkspace(
  ["clients", "financials", "wolf-animals"],
  ["wolf-animals", "wolf-fleet"],
);
assert.ok(scoped.includes("wolf-animals"));
assert.ok(!scoped.includes("clients"));

const root = process.cwd();
const usersRoute = fs.readFileSync(path.join(root, "src/app/api/users/route.ts"), "utf8");
assert.match(usersRoute, /provisioningContext/);
assert.match(usersRoute, /targetWorkspaceId/);
assert.match(usersRoute, /listWolfEcosystemProvisioningWorkspaces|getWorkspaceAdminRecord/);

const wizard = fs.readFileSync(
  path.join(root, "src/components/testflighthub/AddUserAccessWizard.tsx"),
  "utf8",
);
assert.match(wizard, /Platform context/);
assert.match(wizard, /WOLF workspace/);

const provRoute = fs.readFileSync(
  path.join(root, "src/app/api/users/provisioning-context/route.ts"),
  "utf8",
);
assert.match(provRoute, /listWolfEcosystemProvisioningWorkspaces/);

console.log("ok  central-user-provisioning checks passed\n");