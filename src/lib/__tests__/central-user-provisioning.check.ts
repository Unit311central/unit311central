/**
 * Central Add User — Unit311 vs WOLF provisioning context.
 * Run: node --import tsx src/lib/__tests__/central-user-provisioning.check.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  intersectAllowedViewsWithWorkspace,
  supportsCentralUserProvisioningContext,
} from "@/lib/central-user-provisioning";
import { isWolfEcosystemWorkspaceRecord } from "@/lib/wolf/wolf-workspace-discovery";

assert.equal(supportsCentralUserProvisioningContext("unit311", "admin@unit311central.com"), true);
assert.equal(supportsCentralUserProvisioningContext("interfaceworx", "owner@example.com"), false);
assert.equal(
  supportsCentralUserProvisioningContext("wolf-central", "jordi@wolf.unit311central.com"),
  false,
);

const bare = { name: "", companyName: "" };

assert.equal(
  isWolfEcosystemWorkspaceRecord({
    ...bare,
    slug: "wolf-central",
    enabledModules: [],
    enabledSubModules: [],
  }),
  true,
);
assert.equal(
  isWolfEcosystemWorkspaceRecord({
    ...bare,
    slug: "pailex",
    enabledModules: [],
    enabledSubModules: [],
  }),
  true,
);
assert.equal(
  isWolfEcosystemWorkspaceRecord({
    ...bare,
    slug: "ivanhoe",
    enabledModules: [],
    enabledSubModules: [],
  }),
  true,
);
assert.equal(
  isWolfEcosystemWorkspaceRecord({
    ...bare,
    slug: "interfaceworx",
    enabledModules: ["clients"],
    enabledSubModules: [],
  }),
  false,
);
assert.equal(
  isWolfEcosystemWorkspaceRecord({
    ...bare,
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
assert.match(
  usersRoute,
  /isWolfEcosystemWorkspaceForProvisioning|getWorkspaceAdminRecord/,
);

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
assert.match(provRoute, /central-user-provisioning\.server/);

console.log("ok  central-user-provisioning checks passed\n");