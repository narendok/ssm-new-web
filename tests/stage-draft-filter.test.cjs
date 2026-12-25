const test = require("node:test");
const assert = require("node:assert/strict");
const {stageDraftFilter}=require("../src/lib/stage-draft-filter.ts");
test("suggestions apply only to unassigned unissued documents of the requested kind",()=>{
  for (const [code,type] of Object.entries({CM_01:"TECH-CRS",G0_01:"PROJECT-CHARTER",HW_02:"TECH-PRS",HW_03:"KEY-PARTS",HW_04:"ARCH",HW_14:"DVP-PLAN",HW_19:"BOM",FW_02:"HSI",HW_31:"BRINGUP-MATRIX"})) {
    const filter=stageDraftFilter(code);
    assert.ok(filter.startsWith("metadata->draftSnapshot->>projectStage.eq."+code+",and(metadata->draftSnapshot->>projectStage.is.null,metadata->draftSnapshot->>releaseStatus.eq.Unissued,"));
    assert.ok(filter.split(".in.(")[1].slice(0,-2).split(",").includes(type));
  }
  assert.equal(stageDraftFilter("C14"),null);
  assert.throws(()=>stageDraftFilter("G0_01,id.not.is.null"),/Invalid stage/);
});
