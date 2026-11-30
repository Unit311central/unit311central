import assert from "node:assert/strict";

import { parseWolfRealtimeCustomerSlug } from "@/lib/wolf/wolf-realtime-surface";

assert.equal(parseWolfRealtimeCustomerSlug("ivanhoe.wolfrealtime.com"), "ivanhoe");
assert.equal(parseWolfRealtimeCustomerSlug("www.wolfrealtime.com"), null);
assert.equal(parseWolfRealtimeCustomerSlug("ivanhoe.unit311central.com"), null);

console.log("ok  wolf-realtime-surface checks passed\n");