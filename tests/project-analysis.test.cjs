const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript"),
  path = require("node:path");
function load(name) {
  const p = path.join(__dirname, "../src/lib", name + ".ts");
  const m = { exports: {} };
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(p, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    {
      module: m,
      exports: m.exports,
      require: (n) => load(n.replace("./", "")),
      Intl,
      Date,
      Set,
      Map,
    },
  );
  return m.exports;
}
const { projectAnalysis, enquiryAnalysis, taskDueDateTimeline } = load("project-analysis-data");
const record = (id, type, fields = {}, status = "Draft") => ({
  id,
  reference: id,
  title: id,
  type,
  status,
  fields,
});
test("analysis derives distinct projects and explicit dependencies, leaving sparse projects unknown", () => {
  const p = record("P1", "Project"),
    p2 = record("P2", "Project"),
    sparse = record("P3", "Project");
  const source = record("A", "Specification", { projectId: "P1", department: "EHW" }, "approved");
  const target = record("B", "Review", {
    projectId: "P1",
    department: "QA",
    dependsOn: "A;missing",
  });
  const other = record("C", "Specification", { projectId: "P2", department: "MECH" });
  const rows = [p, p2, sparse, source, target, other];
  const first = projectAnalysis(p, rows, []),
    second = projectAnalysis(p2, rows, []),
    third = projectAnalysis(sparse, rows, []);
  assert.equal(first.inputs.length, 2);
  assert.equal(first.dependencies.length, 2);
  assert.equal(first.dependencies.find((d) => d.reference === "A").blocked, false);
  assert.equal(
    first.dependencies.find((d) => d.reference === "missing").state,
    "Missing / restricted",
  );
  assert.equal(second.inputs.length, 1);
  assert.equal(second.dependencies.length, 0);
  assert.equal(third.inputs.length, 0);
  assert.equal(third.dependencies.length, 0);
  source.status = "Complete";
  assert.equal(
    projectAnalysis(p, rows, []).dependencies.find((d) => d.reference === "A").blocked,
    true,
  );
});
test("enquiry feasibility can exist before a project without inventing project records", () => {
  const rows = [
    record("ENQ-1", "Enquiry"),
    record("FEAS-1", "Feasibility", { enquiryId: "ENQ-1" }),
  ];
  const result = enquiryAnalysis(rows);
  assert.equal(result.length, 1);
  assert.equal(result[0].responses[0].id, "FEAS-1");
  assert.equal(
    rows.some((r) => r.type === "Project"),
    false,
  );
});

test('saved lifecycle history uses persisted data only and rejects malformed values',()=>{
 const {savedLifecycleHistory}=load('project-analysis-data');
 assert.equal(savedLifecycleHistory(undefined).length,0);
 assert.equal(savedLifecycleHistory('invalid').length,0);
 assert.equal(savedLifecycleHistory('{}').length,0);
 const rows=savedLifecycleHistory(JSON.stringify([null,12,{stageId:'A',stageName:'Review',status:'Under_Review',stageRemark:'Awaiting evidence',nextAction:'Complete test'}]));
 assert.equal(rows.length,1);assert.equal(rows[0].name,'Review');assert.equal(rows[0].remark,'Awaiting evidence');assert.equal(rows[0].nextAction,'Complete test');
});

test("task date timeline uses saved ISO due dates only and exposes unscheduled work",()=>{
 const tasks=[
  record("T2","Task",{dueDate:"2026-12-12",stageCode:"HW_02",assignee:"EHW Lead"}),
  record("T1","Task",{dueDate:"2026-12-08",stage:"HW_01"}),
  record("T3","Task",{dueDate:"2026-02-30"}),
  record("T4","Task",{}),
 ];
 const result=taskDueDateTimeline(tasks);
 assert.deepEqual(JSON.parse(JSON.stringify(result.dated.map(row=>[row.task.id,row.dueDate,row.stage,row.owner]))),[
  ["T1","2026-12-08","HW_01","Unassigned"],
  ["T2","2026-12-12","HW_02","EHW Lead"],
 ]);
 assert.deepEqual(JSON.parse(JSON.stringify(result.undated.map(row=>row.id))),["T3","T4"]);
});

test("project analysis renders the pinned lifecycle as a relative-duration Gantt",()=>{
 const source=fs.readFileSync(path.join(__dirname,"../src/components/ProjectAnalysisOverview.tsx"),"utf8");
 assert.match(source,/aria-label="Project lifecycle Gantt chart"/);
 assert.match(source,/getDefaultStageDurationDays\(baseline, baseline\.stages\.find\(/);
 assert.match(source,/stage\.status === "not_applicable"/);
 assert.match(source,/recordedCompletedStageCodes\(fields\["completedStages"\]\)/);
 assert.match(source,/Planned sequence · relative working days/);
 assert.match(source,/not a saved task due-date schedule/);
 assert.match(source,/const currentPosition = baseline\.stages\.findIndex/);
 assert.match(source,/const closurePosition = baseline\.stages\.findIndex\(\(stage\) => stage\.code === "CL_03"\)/);
 assert.match(source,/recorded current stage appears after the closure stage/);
});
