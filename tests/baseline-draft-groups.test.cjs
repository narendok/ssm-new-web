const test=require("node:test");
const assert=require("node:assert/strict");
const {baselineDraftGroups}=require("../src/lib/ais140-deliverable-coverage.ts");
const b={projectRecordId:"p",sheetId:"s",revision:1,version:129,scope:"Client"};
const doc=(draftType,fields={})=>({id:draftType,title:draftType,projectId:"p",draftType,savedRequirementBaseline:{...b,...fields}});
test("same frozen snapshot groups all eight draft types and preserves alternatives",()=>{
 const groups=baselineDraftGroups(["TECH-CRS","BOM","HSI","BRINGUP-MATRIX","TECH-PRS","EHW-PRS","ARCH","KEY-PARTS","DVP-PLAN","UNIT-EVIDENCE"].map(d=>doc(d)));
 assert.deepEqual(groups.map(g=>g.steps.map(s=>[s.name,s.drafts.length])),[[["CRS",1],["PRS",2],["DVP",1],["KPA",1],["Tentative BOM",1],["SAR",1],["HSI",1],["Bring-Up & EOL",1]]]);
});
test("different revisions, versions, scopes or sheets never fill each other's gaps",()=>{
 const groups=baselineDraftGroups([{}, {version:130},{sheetId:"other"},{scope:"Internal"},{revision:2}].map(f=>doc("ARCH",f)));
 assert.equal(groups.length,5);
 for(const g of groups)assert.deepEqual(g.steps.map(s=>s.drafts.length),[0,0,0,0,0,1,0,0]);
});
test("incomplete or inconsistent provenance cannot appear in the shared baseline group",()=>{
 const docs=[{version:0},{version:null},{scope:""},{sheetId:" "},{projectRecordId:"wrong"}].map(f=>doc("ARCH",f));
 assert.deepEqual(baselineDraftGroups([...docs,{...doc("ARCH"),requirementRevision:2}]),[]);
});
