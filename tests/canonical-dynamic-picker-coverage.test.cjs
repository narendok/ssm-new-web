const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("dynamic project, reusable revision, released BOM, and allocation selectors use searchable canonical pickers", () => {
  const inventory = fs.readFileSync("src/components/LiveInventoryWorkspace.tsx", "utf8");
  const operational = fs.readFileSync("src/components/SharedOperationalWorkspace.tsx", "utf8");
  const sharedTest = fs.readFileSync("src/components/SharedTestWorkspace.tsx", "utf8");

  assert.match(sharedTest, /label="Filter documents by project"[\s\S]*?value:project\.id,label:`\$\{project\.reference\} · \$\{project\.title\}`/);
  assert.match(operational, /label="Reuse an existing original revision"[\s\S]*?value:asset\.id,label:`\$\{String\(asset\.definition\['title'\]\)\}/);
  assert.match(inventory, /label="Released Shared TEST BOM" required[\s\S]*?value:bom\.id,label:`\$\{bom\.reference\}/);
  assert.match(inventory, /label=\{`Matching allocation for \$\{line\.partReference\}`\} required[\s\S]*?value:allocation\.id,label:`\$\{allocation\.roleName\}/);
});
