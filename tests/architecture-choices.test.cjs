const test=require("node:test"),assert=require("node:assert/strict");
const {selectArchitectureLinks}=require("../src/lib/architecture-choices.ts");
const doc=(id,type,day)=>({id,type,reference:"ref"+id,updatedAt:"2026-12-"+day});
const options=[doc("a","TECH-PRS",11),doc("b","TECH-PRS",12),doc("d","DVP-PLAN",13),doc("k","KEY-PARTS",14),doc("other","ARCH",15)];
test("auto-select latest eligible edition, respect deliberate choice and retain source IDs",()=>{
 assert.deepEqual(selectArchitectureLinks(options,{}).sources.map(d=>d.id),["b","d","k"]);
 assert.deepEqual(selectArchitectureLinks(options,{"TECH-PRS":"a"}).sources.map(d=>d.id),["a","d","k"]);
});
test("missing, stale or cross-template choice cannot silently fall back to a different draft",()=>{
 for(const id of ["missing","k"]){
 const result=selectArchitectureLinks(options,{"TECH-PRS":id});
 assert.deepEqual(result.invalid,["PRS"]);
 assert.deepEqual(result.sources.map(d=>d.id),["d","k"]);
 }
});
