/**
 * Internal / Demo hosts must use the legacy Unit311 Details repository (built-in sections + /api/unit311-details).
 * Run: node --import tsx src/lib/__tests__/internal-information-repository-host.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  resolveInformationRepositoryProfile,
  UNIT311_DETAILS_REPOSITORY_PROFILE,
  INTERFACE_WORX_INFORMATION_REPOSITORY_PROFILE,
} from "@/lib/information-repository-profile";

assert.equal(resolveInformationRepositoryProfile("unit311").id, UNIT311_DETAILS_REPOSITORY_PROFILE.id);
assert.equal(resolveInformationRepositoryProfile("demo").id, UNIT311_DETAILS_REPOSITORY_PROFILE.id);
assert.equal(
  resolveInformationRepositoryProfile("interfaceworx").id,
  INTERFACE_WORX_INFORMATION_REPOSITORY_PROFILE.id,
);

const workspaceSource = readFileSync(
  join(process.cwd(), "src/components/testflighthub/InterfaceWorxInformationRepositoryWorkspace.tsx"),
  "utf8",
);
assert.match(workspaceSource, /UNIT311_DETAILS_WORKSPACE_CONFIG/);
assert.match(workspaceSource, /isInternalOperationsInformationRepositoryHost/);
assert.match(workspaceSource, /isInternalDomainHost/);
assert.match(workspaceSource, /isDemoDomainHost/);
assert.match(
  workspaceSource,
  /if \(isInternalOperationsInformationRepositoryHost\(\)\) \{\s*return UNIT311_DETAILS_WORKSPACE_CONFIG;/,
);

console.log("internal-information-repository-host.check.ts: all assertions passed");