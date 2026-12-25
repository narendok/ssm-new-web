const test=require("node:test"),assert=require("node:assert/strict");
const {draftSiblings}=require("../src/lib/draft-siblings.ts");
const base={sheetId:"s",projectRecordId:"p",scope:"Client",revision:1,version:129};
const doc=(id,draftType="ARCH",changes={})=>({id,title:id,draftType,projectId:"p",savedRequirementBaseline:base,...changes});
test("all eight intake drafts can switch both ways within the frozen baseline",()=>{
 const types=["TECH-CRS","TECH-PRS","DVP-PLAN","KEY-PARTS","BOM","ARCH","HSI","BRINGUP-MATRIX"];
 const items=types.map(type=>doc(type,type));
 items.push(doc("old","BOM",{savedRequirementBaseline:{...base,version:128}}),doc("foreign","TECH-CRS",{projectId:"other"}));
 for(const id of types)assert.deepEqual(draftSiblings(items,id).flatMap(g=>g.matches.map(m=>m.id)),types);
});
test("switcher rejects other sheets, projects, revisions, versions, scope and missing links",()=>{
 const items=[doc("source"),doc("allowed","TECH-PRS"),doc("foreign","TECH-PRS",{projectId:"b"}),doc("mismatch","ARCH",{requirementRevision:2}),doc("unknown","ARCH",{savedRequirementBaseline:undefined})];
 for(const diff of [{sheetId:"b"},{scope:"Internal"},{revision:2},{version:130},{projectRecordId:"b"}])items.push(doc("bad","ARCH",{savedRequirementBaseline:{...base,...diff}}));
 assert.deepEqual(draftSiblings(items,"source").flatMap(g=>g.matches.map(m=>m.id)),["allowed","source"]);
 for(const id of ["missing","unknown","mismatch","foreign"])assert.deepEqual(draftSiblings(items,id),[]);
});
test("keep original and AI copies distinct and exclude unrelated templates",()=>{
 const groups=draftSiblings([doc("a","DVP-PLAN",{aiAssisted:true}),doc("b","DVP-PLAN"),doc("other","PROJECT-AUDIT"),doc("sar")],"sar");
 assert.deepEqual(groups.map(g=>g.label),["DVP","SAR"]);
 assert.deepEqual(groups[0].matches.map(d=>d.id),["b","a"]);
});
