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
test("handoff links require matching owner, revision, visible ID and status",()=>{
 const {pinnedSourceLinks}=require("../src/lib/pinned-architecture-links.ts");
 const origin={...doc("f","FW-HANDOFF"),department_id:"team"};
 const source={...doc("h","HSI"),department_id:"team"};
 const rows=[["HSI","Unissued","Vault document h"]];
 const resolve=(item,changes={},items=rows)=>pinnedSourceLinks([origin,{...item,metadata:{...item.metadata,...changes}}],"f",frozen,items,"FW-HANDOFF");
 assert.deepEqual(resolve(source),[{id:"h",label:"Hardware/software interface"}]);
 assert.deepEqual(resolve({...source,department_id:"another"}),[]);
 assert.deepEqual(resolve({...source,id:"newer"}),[]);
 assert.deepEqual(resolve(source,{savedRequirementBaseline:{...frozen,version:9}}),[]);
 assert.deepEqual(resolve(source,{draftReleaseStatus:"Released"}),[]);
 assert.deepEqual(resolve(source,{},[["HSI","Released","Vault document h"]]),[]);
});
test("two same-title plans remain individually identifiable in the compact selector",async()=>{
 const React=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {DraftSourceNav}=await import('../src/components/DraftSourceNav.tsx');
 const html=renderToStaticMarkup(React.createElement(DraftSourceNav,{links:[{id:'first',label:'DVP'},{id:'second',label:'DVP'}],handoff:true,onOpen:()=>{}}));
 assert.match(html,/DVP · #first/);
 assert.match(html,/DVP · #second/);
 assert.match(html,/2 unissued drafts/);
});
test("snapshot references open the cited BOM and flag only exact same-baseline revisions",()=>{
 const row=["BOM","bom / bom / unissued snapshot"];
 const bom=doc("bom","BOM"),rev=doc("rev","BOM",{priorId:"bom",priorRef:"bom"});
 const resolve=child=>pinnedArchitectureLinks([sar,bom,child],"sar",frozen,[row]);
 assert.deepEqual(resolve(rev),[{id:"bom",label:"Tentative BOM",revisions:["rev"]}]);
 for(const child of [{...rev,department_id:"unrelated"},...[
   {priorRef:"wrong"},{scope:"client"},{projectId:"other"},{draftReleaseStatus:"Released"},
   {savedRequirementBaseline:{...frozen,version:5}},{draftType:"KEY-PARTS"}
 ].map(change=>({...rev,metadata:{...rev.metadata,...change}}))])
   assert.equal(resolve(child)[0].revisions,undefined);
 assert.deepEqual(links([sar,bom],[["BOM","wrong / bom / unissued snapshot"],["BOM","bom / bom / unissued snapshot / extra"]]),[]);
 assert.deepEqual(links([sar,doc("bom","BOM",{scope:"client"})],[row]),[]);
});
test("SAR previews later branch tips without allowing skipped citations or crossing hidden revisions",()=>{
 const bom=doc("a","BOM");
 const rev=(id,p)=>doc(id,"BOM",{priorId:p,priorRef:p});
 const b=rev("b","a"),c=rev("c","b"),d=rev("d","c"),e=rev("e","b");
 const resolve=(...rest)=>pinnedArchitectureLinks([sar,bom,...rest],"sar",frozen,[["BOM","a / a / unissued snapshot"]])[0];
 assert.deepEqual(resolve(d,c,b,e),{id:"a",label:"Tentative BOM",revisions:["b"],previewOnly:["e","d"]});
 assert.equal(resolve(b,d).previewOnly,undefined);
 assert.equal(resolve(b,{...c,department_id:"other"},d).previewOnly,undefined);
 assert.equal(resolve(b,{...c,metadata:{...c.metadata,priorRef:"wrong"}},d).previewOnly,undefined);
});
