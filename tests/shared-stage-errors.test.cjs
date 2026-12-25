const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/lib/shared-stage-errors.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleExports = {};
vm.runInNewContext(compiled, { exports: moduleExports, Set, RegExp });

test("missing stage RPC tells the user no stage was changed", () => {
  for (const action of ["request_stage_completion", "advance_stage"]) {
    const message = moduleExports.sharedStageSaveError(action, "PGRST202: Could not find the function in the schema cache");
    assert.match(message, /shared TEST database/i);
    assert.match(message, /No stage change was saved/i);
  }
});

test("missing-RPC wording is limited to stage actions", () => {
  assert.equal(
    moduleExports.sharedStageSaveError("create_record", "PGRST202: Could not find the function in the schema cache"),
    "PGRST202: Could not find the function in the schema cache",
  );
});

test("ordinary stage errors are preserved for actionable feedback", () => {
  const original = "APPROVAL_REQUIRED: stage has pending approvals";
  assert.equal(moduleExports.sharedStageSaveError("advance_stage", original), original);
});

test("stage evidence feedback preserves the required record and avoids duplicate work", () => {
  const raw = "REQUIRED_STAGE_EXIT_EVIDENCE_MISSING: Stage evidence · G0_01";
  const explain = moduleExports.sharedStageSaveError;
  for (const action of ["request_stage_completion", "advance_stage"]) {
    assert.match(explain(action, raw), /G0_01.*approved or released.*project and stage.*existing record/);
    assert.match(explain(action, "REQUIRED_STAGE_EXIT_EVIDENCE_MISSING: Schematic"), /Schematic.*original file/);
    assert.match(explain(action, "STAGE_WORK_INCOMPLETE"), /Cancelled tasks/);
  }
  assert.equal(explain("create_record", raw), raw);
});
test("stale task edits require comparison before retry", () => {
  assert.match(moduleExports.sharedStageSaveError("update_task", "STALE_WRITE: Reload before saving"), /Refresh and compare/);
});
