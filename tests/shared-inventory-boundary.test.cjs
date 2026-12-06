const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const liveComponent = fs.readFileSync(path.resolve(__dirname, "../src/components/LiveInventoryWorkspace.tsx"), "utf8");
const route = fs.readFileSync(path.resolve(__dirname, "../src/routes/index.tsx"), "utf8");
const sharedInventory = fs.readFileSync(path.resolve(__dirname, "../src/components/SharedInventoryWorkspace.tsx"), "utf8");
const supplyChain = fs.readFileSync(path.resolve(__dirname, "../src/components/SharedSupplyChainWorkspace.tsx"), "utf8");
const supplyFunctions = fs.readFileSync(path.resolve(__dirname, "../src/lib/shared-inventory.functions.ts"), "utf8");
const partRequestMigration = fs.readFileSync(path.resolve(__dirname, "../supabase/migrations/20261202063706_atomic_project_part_request.sql"), "utf8");
const partRequirementTraceMigration = fs.readFileSync(path.resolve(__dirname, "../supabase/migrations/20261203110000_project_part_requirement_trace.sql"), "utf8");

test("inventory route uses the original full workspace with quantity and assignment tabs", () => {
  assert.match(liveComponent, /Project Material Issuance/);
  assert.match(liveComponent, /onAssign\(issueModalItem\.id/);
  assert.match(liveComponent, /Total On-Hand/);
  assert.match(liveComponent, /Goods Received/);
  assert.match(liveComponent, /Stock Movement History/);

  assert.match(route, /SharedInventoryWorkspace/);
  const inventoryRoute = route.indexOf(': view === "inventory" ?');
  assert.ok(inventoryRoute >= 0, "inventory uses the standard full-page route");
  const branch = route.slice(inventoryRoute, route.indexOf(') : view === "orders"', inventoryRoute));
  assert.match(branch, /<LiveInventoryWorkspace/);
  assert.match(branch, /onMove=\{moveInventory\}/);
  assert.match(branch, /onAssign=\{assignInventory\}/);
});

test("browser-local inventory fixtures are clearly distinguished from shared stock", () => {
  assert.match(liveComponent, /Demo data boundary\./);
  assert.match(liveComponent, /classic inventory tabs keep their fictional quantities and actions in this browser/i);
  assert.match(liveComponent, /Shared TEST tabs use canonical Part IDs and a separate fictional stock ledger/i);
  assert.match(liveComponent, /Demo component inventory/);
  assert.match(liveComponent, /QA hold/);
  assert.match(liveComponent, /Receive approved PO/);
  assert.match(liveComponent, /Admin adjustment/);
  assert.match(liveComponent, /Return reusable stock/);
  assert.match(liveComponent, /Consume \/ scrap/);
});

test("authenticated inventory keeps the full demo workspace and adds a canonical shared Part tab", () => {
  assert.match(route, /<SharedInventoryWorkspace[\s\S]*membershipId=\{testMembership\.membershipId\}/);
  assert.match(sharedInventory, /getSharedInventoryPartCatalog/);
  assert.match(sharedInventory, /<LiveInventoryWorkspace/);
  assert.match(liveComponent, /Shared Part Masters/);
  assert.match(liveComponent, /Filter shared parts by category/);
  assert.match(liveComponent, /Filter shared parts by department/);
  assert.match(liveComponent, /sharedInventoryCategoryOptions/);
  assert.match(liveComponent, /sharedInventoryDepartmentOptions/);
  assert.match(liveComponent, /filterSharedInventoryParts/);
  assert.match(liveComponent, /No department mapping/);
  assert.match(liveComponent, /Not recorded/);
  assert.match(liveComponent, /part\.id/);
});

test("authenticated inventory never presents browser-local serialized assets as shared company assets", () => {
  assert.match(sharedInventory, /assetRegistryMode="unavailable"/);
  assert.match(liveComponent, /assetRegistryMode === "unavailable" \? \[\] : initialSerializedAssets/);
  assert.match(liveComponent, /Shared asset register is not connected/);
  assert.match(liveComponent, /Local sample equipment is hidden in this authenticated workspace/);
  assert.match(liveComponent, /assetRegistryMode !== "unavailable"/);
});

test("authenticated inventory follows the selected department instead of defaulting to Purchasing", () => {
  const inventoryRoute = route.slice(route.indexOf(': view === "inventory" ?'), route.indexOf(') : view === "orders"'));
  const sharedBranch = inventoryRoute.slice(0, inventoryRoute.indexOf(": <LiveInventoryWorkspace"));
  assert.match(sharedBranch, /activeDepartment=\{\([\s\S]*portal\.departments\.find\(\(item\) => item\.id === departmentContext\)\?\.code[\s\S]*testMembership\.departmentCode[\s\S]*"ALL"[\s\S]*\)\.toUpperCase\(\)\}/);
  assert.doesNotMatch(sharedBranch, /activeDepartment="PUR"/);
  assert.match(liveComponent, /useState\(\(\) =>\s*activeDepartment && activeDepartment !== "ALL" \? activeDepartment : "All"/);
  assert.match(liveComponent, /<SharedMasterSelect\s+label="Filter shared parts by department"[\s\S]*?disabled=\{Boolean\(activeDepartment && activeDepartment !== "ALL"\)\}/);
  assert.match(liveComponent, /label="Filter shared parts by category"[\s\S]*options=\{\[\{ value: "All", label: "All categories" \}, \.\.\.sharedInventoryCategoryOptions/);
});

test("shared inventory allocation and receipt use searchable canonical project, role and PO selectors", () => {
  assert.match(liveComponent, /label="Shared inventory project" required value=\{sharedAssignProjectId\}[\s\S]*sharedInventoryProjects \?\? \[\]/);
  assert.match(liveComponent, /label="Shared inventory assignee profile" required value=\{sharedAssignRoleId\}[\s\S]*sharedInventoryRoles \?\? \[\]/);
  assert.match(liveComponent, /label="Approved Shared TEST PO line" required value=\{sharedStockActionOrderId\}[\s\S]*sharedInventoryReceiptOptions \?\? \[\]/);
  assert.doesNotMatch(liveComponent, /aria-label="Shared inventory project" className[\s\S]*<option/);
  assert.doesNotMatch(liveComponent, /aria-label="Shared inventory assignee profile" className[\s\S]*<option/);
});

test("project part creation and Purchasing review use one atomic, replay-safe shared RPC", () => {
  assert.match(partRequestMigration, /CREATE OR REPLACE FUNCTION public\.create_project_part_request\(p_payload jsonb, p_request_id uuid\)/);
  assert.match(partRequestMigration, /resolve_test_membership\(\)/);
  assert.match(partRequestMigration, /member\.department_code NOT IN \('EHW','FW','SW','MECH','PUR','RND'\)/);
  assert.match(partRequestMigration, /private\.shared_test_requests/);
  assert.match(partRequestMigration, /mutate_shared_test_workspace\([\s\S]*?'create_record'/);
  assert.match(partRequestMigration, /mutate_shared_test_workspace\([\s\S]*?'request_approval'/);
  assert.match(partRequestMigration, /GRANT EXECUTE ON FUNCTION public\.create_project_part_request\(jsonb, uuid\) TO authenticated/);
  assert.match(supplyFunctions, /"create_project_part_request",/);
  assert.match(supplyChain, /const createPartRequestRpc = useServerFn\(createProjectPartRequest\)/);
  const submitPartRequest = supplyChain.slice(supplyChain.indexOf("async function submitPartRequest"), supplyChain.indexOf("async function createPartRequest"));
  assert.match(submitPartRequest, /createPartRequestRpc\(\{ data: \{ requestId: request\.requestId, payload: request\.payload \} \}\)/);
  assert.doesNotMatch(submitPartRequest, /action: "create_record"|action: "request_approval"/);
});

test("new Purchasing part requests retain and validate the exact locked requirement source", () => {
  assert.match(partRequirementTraceMigration, /sheet\.project_record_id\s*=\s*project_id/);
  assert.match(partRequirementTraceMigration, /sheet\.source_record_id\s*=\s*requirement_source_record_id/);
  assert.match(partRequirementTraceMigration, /sheet\.revision\s*=\s*requirement_revision/);
  assert.match(partRequirementTraceMigration, /sheet\.version\s*=\s*requirement_version/);
  assert.match(partRequirementTraceMigration, /sheet\.status\s*=\s*'Approved'/);
  assert.match(partRequirementTraceMigration, /requirement_value_row->>'finalValue' IS DISTINCT FROM requirement_value/);
  assert.match(supplyChain, /customerRequirementParameterId:\s*partRequestRequirement\.id/);
  assert.match(supplyChain, /Approved requirement this Part addresses/);
  assert.match(supplyChain, /Requirement: \{text\(record\.fields\["customerRequirementLabel"\]\)/);
  assert.match(supplyChain, /!approvedRequirementSheet\|\|!partOptions\.length/);
});
