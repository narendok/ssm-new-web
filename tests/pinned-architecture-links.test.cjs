const { test } = require("node:test");
const assert = require("node:assert/strict");
const { pinnedArchitectureLinks } = require("../src/lib/pinned-architecture-links.ts");
const frozen={projectRecordId:"p",sourceRecordId:"s",sheetId:"sheet",revision:1,version:4,scope:"Client"};
const doc=(id,draftType,overrides={})=>({id,metadata:{draftType,projectId:"p",scope:"internal",draftReleaseStatus:"Unissued",reference:id,savedRequirementBaseline:frozen,...overrides}});
const sar=doc("sar","ARCH");
const cite=(id,type)=>[type,id+" · Unissued · same frozen baseline","Vault document "+id];
const links=(docs,rows)=>pinnedArchitectureLinks(docs,"sar",frozen,rows).map(d=>d.id);
test("only the cited PRS, KPA and DVP open, even with later versions",()=>{
 const rows=[cite("one","TECH-PRS"),cite("two","KEY-PARTS"),cite("three","DVP-PLAN")];
 const docs=[sar,doc("new","TECH-PRS"),doc("one","TECH-PRS"),doc("two","KEY-PARTS"),doc("three","DVP-PLAN")];
 assert.deepEqual(links(docs,[...rows,...rows]),["one","two","three"]);
 assert.deepEqual(links(docs.slice(0,2),rows),[]);
 assert.deepEqual(links(docs.slice(1),rows),[]);
});
test("reject near matches, mismatched references and unavailable documents",()=>{
 const row=cite("a","KEY-PARTS");
 for(const change of [{scope:"client"},{draftReleaseStatus:"Released"},{projectId:"other"},{reference:"b"},{draftType:"ARCH"},
 ...Object.keys(frozen).map(k=>({savedRequirementBaseline:{...frozen,[k]:"different"}}))]){
   assert.deepEqual(links([sar,doc("a","KEY-PARTS",change)],[row]),[]);
 }
});
