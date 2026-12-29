const test = require("node:test");
const assert = require("node:assert/strict");
const { lifecycleStagesForDraft } = require("../src/lib/lifecycle-intake-drafts.ts");
const { stageDraftFilter } = require("../src/lib/stage-draft-filter.ts");
const { stageUploadAllowed } = require("../src/lib/stage-upload-access.ts");

test("Vault and kickoff picker share one charter mapping without opening unrelated stages", () => {
  const stages = [{code:"G0_01"}, {code:"G0_02", prerequisites:["G0_01"]}, {code:"HW_19"}];
  const codes = lifecycleStagesForDraft("PROJECT-CHARTER");
  assert.deepEqual(codes, ["G0_01"]);
  assert.equal(stageDraftFilter("G0_01").split("PROJECT-CHARTER").length, 2);
  assert.equal(stageUploadAllowed(stages, "G0_01", codes[0]), true);
  assert.equal(stageUploadAllowed(stages, "G0_02", codes[0]), true);
  assert.equal(stageUploadAllowed(stages, "HW_19", codes[0]), false);
});
