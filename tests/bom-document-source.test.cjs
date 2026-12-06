const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = fs.readFileSync(path.resolve(__dirname, "../src/lib/bom-document-source.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleRef = { exports: {} };
new Function("module", "exports", compiled)(moduleRef, moduleRef.exports);
const { bomEditorMatchesSavedSource, buildSavedBomDraftLines } = moduleRef.exports;

test("BOM document source resolves persisted lines through canonical Inventory part IDs", () => {
  const persistedLines = [{
    partId: "part-1",
    quantityPerUnit: 2,
    unit: "pcs",
    referenceDesignator: "U1,U2",
    requirementId: "req-voltage",
    requirementLabel: "Input voltage",
    requirementValue: "12 V",
  }];
  const result = buildSavedBomDraftLines(persistedLines, [{
    id: "part-1",
    reference: "INV-P-001",
    title: "Power controller",
    record_type: "Part",
    fields: { mpn: "PC-12" },
  }]);

  assert.equal(result.invalidLineCount, 0);
  assert.deepEqual(result.unresolvedPartIds, []);
  assert.deepEqual(result.lines, [{
    partId: "part-1",
    part: "INV-P-001 · Power controller",
    mpn: "PC-12",
    quantity: "2",
    unit: "pcs",
    referenceDesignator: "U1,U2",
    requirement: "Input voltage: 12 V",
  }]);
});

test("BOM document drafting rejects invalid or missing saved Inventory sources", () => {
  const invalid = buildSavedBomDraftLines([{ partId: "part-1", quantityPerUnit: 0 }], []);
  assert.equal(invalid.invalidLineCount, 1);
  const missing = buildSavedBomDraftLines([{ partId: "gone", quantityPerUnit: 1 }], []);
  assert.deepEqual(missing.unresolvedPartIds, ["gone"]);
});

test("BOM document drafting requires the editor to match the saved BOM snapshot", () => {
  const saved = [{ partId: "part-1", quantityPerUnit: 1, unit: "pcs" }];
  assert.equal(bomEditorMatchesSavedSource("BOM Rev 1", "BOM Rev 1", saved, saved), true);
  assert.equal(bomEditorMatchesSavedSource("Unsaved title", "BOM Rev 1", saved, saved), false);
  assert.equal(bomEditorMatchesSavedSource("BOM Rev 1", "BOM Rev 1", [{ ...saved[0], quantityPerUnit: 2 }], saved), false);
});
