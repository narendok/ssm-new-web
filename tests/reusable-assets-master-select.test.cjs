const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(
  path.resolve(__dirname, "../src/components/ReusableAssetsWorkspace.tsx"),
  "utf8",
);

test("reusable asset project, document, inventory, and revision links use searchable master pickers", () => {
  for (const label of [
    "Source project",
    "Original document revision",
    "Physical inventory item (optional)",
    "Derivative of (optional)",
    "Asset revision",
    "Consuming project",
  ]) {
    assert.ok(source.includes(`<SharedMasterSelect label=\"${label}\"`), `${label} uses the shared searchable master picker`);
  }
  assert.match(source, /<SharedMasterSelect label="Asset revision"[\s\S]*?required/);
  assert.match(source, /<SharedMasterSelect label="Consuming project"[\s\S]*?required/);
  assert.match(source, /value=\{kind\}[\s\S]*?\["PCB", "Harness", "Enclosure \/ CAD", "Firmware \/ Library", "Document"\]/,
    "the static asset kind remains a regular select rather than a master picker");
});
