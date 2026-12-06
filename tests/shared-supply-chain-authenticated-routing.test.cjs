const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("authenticated Shared TEST BOM and ingestion routes do not use local seeded purchasing state", () => {
  const route = read("src/routes/index.tsx");
  const sharedRoute = route.indexOf(
    'testMembership && (view === "smart_bom" || view === "ingestion_gate")',
  );
  const localFallback = route.indexOf("<PurchasingCommandCenter", sharedRoute);
  assert.notEqual(sharedRoute, -1, "both authenticated subviews must have an explicit route");
  assert.ok(
    localFallback > sharedRoute,
    "shared route must win before the browser-local PurchasingCommandCenter fallback",
  );
  assert.match(route.slice(sharedRoute, localFallback), /<SharedSupplyChainWorkspace/);

  const workspace = read("src/components/SharedSupplyChainWorkspace.tsx");
  assert.match(workspace, /getSharedTestWorkspace/);
  assert.match(workspace, /data\?\.partOptions/);
  assert.match(workspace, /data\?\.supplierOptions/);
  assert.match(workspace, /Search the Inventory part list and add as many lines as the project needs/);
  assert.match(workspace, /Freeze and approve the Customer Requirements baseline first/);
  assert.match(workspace, /Purchasing reviews costing before the shared release gate opens/);
  assert.match(workspace, /completedProjectStages\.has\(stage\.code\)/);
  assert.match(workspace, /task\.record_id === projectId && !\["complete", "completed", "done", "cancelled", "canceled"\]\.includes\(task\.status\.trim\(\)\.toLowerCase\(\)\)/,
    "release readiness mirrors the server gate for any unfinished project-linked task");
  assert.match(workspace, /if \(openProjectTasks\.length\) \{[\s\S]*?cannot be released yet/,
    "the release handler prevents dispatch while project tasks remain open");
  assert.match(workspace, /requestId: createUuid\(\)/);
  assert.match(workspace, /createPartRequestRpc = useServerFn\(createProjectPartRequest\)/);
  assert.match(workspace, /Retry part request/);
  assert.match(workspace, /without creating a duplicate/);
  assert.match(workspace, /Save the tentative BOM first, then reopen its saved revision/);
  assert.match(workspace, /const saved = await run\("create_record",[\s\S]*?if \(typeof saved === "string"\) \{[\s\S]*?setSelectedBomId\(saved\)/,
    "a newly created shared BOM should remain selected by the canonical ID returned from the shared save");
  assert.match(workspace, /recordId: activeBom\.id/);
  assert.match(workspace, /const savedInventoryLines = activeBom\.fields\["inventoryLines"\]/);
  assert.match(workspace, /const selectablePartIds = new Set\(partMasters\.map\(\(part\) => part\.id\)\)/);
  assert.match(workspace, /buildSavedBomDraftLines\(\s*savedInventoryLines/);
  assert.match(workspace, /bomEditorMatchesSavedSource\(bomTitle, activeBom\.title, linePayload, savedInventoryLines\)/);
  assert.match(route, /snapshot\.bomSource/);
  assert.match(route, /recordId: sourceRecordId/);
  assert.match(route, /sourceRecord\.updated_at !== snapshot\.bomSource\.updatedAt/);
  assert.match(route, /sourceRecord\.fields\["projectId"\] !== sharedProject\.id/);
  assert.match(route, /bomContext \? \([\s\S]*?Project document baseline · fixed to saved BOM[\s\S]*?bomContext\.bom\.recordId[\s\S]*?\) : \([\s\S]*?<CompactFilterSelect/,
    "BOM-linked document drafts pin the project to the saved BOM while ordinary drafts keep the searchable project picker");
  assert.match(
    workspace,
    /File parsing and automatic PO creation are not connected to Shared TEST yet/,
  );
  assert.doesNotMatch(workspace, /defaultSuppliers|defaultPurchaseOrders|defaultQuotations/);
});
