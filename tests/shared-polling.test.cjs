const test = require("node:test");
const assert = require("node:assert/strict");
const { sharedPollInterval, sharedQueryStaleTime } = require("../src/lib/shared-polling.ts");
test("only the shared TEST host suppresses scheduled downloads", () => {
  for (const delay of [30000, 300000]) {
    const host = "https://nbmsfpdwpbfawxnfcdlo.supabase.co";
    assert.equal(sharedPollInterval(delay, host), false);
    assert.equal(sharedPollInterval(delay, host + "/"), false);
    assert.equal(sharedPollInterval(delay, host + ".example.org"), delay);
    assert.equal(sharedPollInterval(delay, "https://another.supabase.co"), delay);
  }
});
test("Shared TEST snapshots are reused briefly and refresh on invalidation", () => {
  assert.equal(sharedQueryStaleTime("https://nbmsfpdwpbfawxnfcdlo.supabase.co"), 60_000);
  assert.equal(sharedQueryStaleTime("https://another.supabase.co"), 0);
});
