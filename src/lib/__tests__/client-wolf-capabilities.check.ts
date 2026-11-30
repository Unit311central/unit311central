/**
 * WOLF client operational capabilities (Client Directory).
 *
 * Run: npx tsx src/lib/__tests__/client-wolf-capabilities.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { buildCreateClientRequestBody, buildUpdateClientRequestBody } from "@/lib/client-create-from-draft";
import {
  assertWolfClientOperationalCapabilities,
  createNewClientDraft,
  mapInternalClient,
  normalizeWolfOperationalCapabilities,
  WOLF_OPERATIONAL_CAPABILITIES,
  type ManagedClient,
} from "@/lib/client-management-data";
import { MIGRATION_SATISFACTION_PROBES } from "@/lib/migration-satisfaction-probes";
import { UNIT311_PENDING_MIGRATIONS } from "@/lib/unit311-pending-migrations";

const MIGRATION = "supabase/migrations/234_internal_clients_wolf_capabilities.sql";

assert.deepEqual(normalizeWolfOperationalCapabilities(["k9", "drone", "nope", "guard", "drone"]), [
  "drone",
  "k9",
  "guard",
]);

assert.throws(
  () => assertWolfClientOperationalCapabilities("wolf", []),
  /at least one WOLF operational capability/i,
);

assert.doesNotThrow(() => assertWolfClientOperationalCapabilities("unit311central", []));

const wolfDraft: ManagedClient = {
  ...createNewClientDraft(),
  id: "wolf-1",
  companyName: "Pack",
  clientType: "wolf",
  wolfOperationalCapabilities: ["k9", "guard"],
};

const createBody = buildCreateClientRequestBody(wolfDraft, { requireClientType: true });
assert.equal(createBody.clientType, "wolf");
assert.deepEqual(createBody.wolfOperationalCapabilities, ["k9", "guard"]);

const unitBody = buildCreateClientRequestBody({
  ...createNewClientDraft(),
  companyName: "Unit",
  clientType: "unit311central",
});
assert.equal("wolfOperationalCapabilities" in unitBody, false);

const mapped = mapInternalClient({
  id: "client-1",
  company_name: "Mine",
  industry: "Mining & Resources",
  primary_contact: "",
  email: "",
  phone: "",
  region: "United Kingdom",
  account_status: "Active",
  contract_type: "Retainer",
  client_type: "wolf",
  wolf_operational_capabilities: ["fixed", "drone"],
  tax_id: "",
  billing_address: "",
  job_title: "",
  company_address: "",
  invoice_email: "",
  active_projects: 0,
  notes: "",
  platform_url: null,
  platform_organisation_id: null,
  files_folder_id: null,
  files_folder_name: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
});
assert.deepEqual(mapped.wolfOperationalCapabilities, ["drone", "fixed"]);

const updateBody = buildUpdateClientRequestBody(wolfDraft);
assert.deepEqual(updateBody.wolfOperationalCapabilities, ["k9", "guard"]);

const sql = readFileSync(MIGRATION, "utf8");
assert.match(sql, /wolf_operational_capabilities text\[\]/);
assert.match(sql, /drone[\s\S]*fixed[\s\S]*k9[\s\S]*guard/);
for (const cap of WOLF_OPERATIONAL_CAPABILITIES) {
  assert.match(sql, new RegExp(cap));
}

assert.ok(UNIT311_PENDING_MIGRATIONS.includes(MIGRATION as (typeof UNIT311_PENDING_MIGRATIONS)[number]));
assert.match(MIGRATION_SATISFACTION_PROBES[MIGRATION] ?? "", /wolf_operational_capabilities/);

const ui = readFileSync(
  "src/components/testflighthub/client-directory/ClientRecordEditableFields.tsx",
  "utf8",
);
assert.match(ui, /WolfOperationalCapabilitiesField/);
assert.match(ui, /client\.clientType === "wolf"/);

console.log("client-wolf-capabilities: ok");