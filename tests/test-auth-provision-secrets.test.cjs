const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("TEST identity provisioning requires private runtime passwords", () => {
  const source = read("src/lib/test-auth-provision.server.ts");
  assert.match(source, /SSM_TEST_IDENTITY_PASSWORDS/);
  assert.match(source, /passwords\[identity\.email\]/);
  assert.doesNotMatch(source, /password:\s*[`"']/);
  assert.doesNotMatch(source, /EMP2026/);
});

test("browser verification scripts read credentials from runtime environment", () => {
  for (const file of [
    "scripts/verify-shared-lifecycle-ui.mjs",
    "scripts/verify-record-reuse-ui.mjs",
  ]) {
    const source = read(file);
    assert.match(source, /SSM_TEST_ADMIN_EMAIL/);
    assert.match(source, /SSM_TEST_ADMIN_PASSWORD/);
    assert.doesNotMatch(source, /test-auth-provision\.server/);
  }
  const legacy = read("verify_department_lead_login.cjs");
  assert.match(legacy, /SSM_TEST_PURCHASING_PASSWORD/);
  assert.doesNotMatch(legacy, /PUR2026/);
});
