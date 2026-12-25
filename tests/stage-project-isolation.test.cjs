const test = require("node:test");
const assert = require("node:assert/strict");
const {recordsForProject} = require("../src/lib/project-workspace.ts");
test("same-stage evidence follows project IDs, ignores stale labels and excludes contradictory pins", () => {
  const row = (id, fields) => ({id, reference:id, type:"Stage evidence · G0_01",fields:{recordStage:"G0_01",...fields}});
  const rows = [row("a",{projectId:"A",project_id:"A"}), row("b",{projectId:"B",project:"A"}), row("conflict",{projectId:"B",project_id:"A"}),row("legacy",{projectReference:"A-ref"})];
  for (const [id, expected] of [["A",["a","legacy"]],["B",["b"]]]) {
    assert.deepEqual(recordsForProject(rows,{id,reference:id+"-ref"}).map(r=>r.id),expected);
  }
});
