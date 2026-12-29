const test=require("node:test"),assert=require("node:assert/strict");
const {draftSiblings}=require("../src/lib/draft-siblings.ts");
test("live context follows the linked project only and leaves saved stages alone",()=>{
 const {liveDraftContext}=require("../src/lib/draft-siblings.ts");
 const project={id:"p",fields:{currentStage:" G0_01 ",companyPhase:"Planning",lifecycleStage:"old"}};
 assert.equal(liveDraftContext("p","p",project),"Current project · Planning · G0_01");
 for(const pair of [["q","p"],["p","q"],["q","q"],[undefined,"p"]])assert.equal(liveDraftContext(...pair,project),"");
 assert.equal(liveDraftContext("p","p",{id:"p",fields:{lifecycleStage:"CM_01"}}),"Current project · CM_01");
 assert.equal(liveDraftContext("p","p",{id:"p",fields:{companyPhase:"Planning"}}),"");
});
test("trial labels identify AI assistance without turning a source into a revision",()=>{
 const {hasAiDraftLabel,isNarrative,narrativeTitle,manualTitle}=require("../src/lib/document-section-heading.ts");
 const title="Tentative BOM / AI-assisted TEST";
 assert.equal(hasAiDraftLabel(title),true);
 assert.equal(isNarrative(title),false);
 assert.equal(hasAiDraftLabel(narrativeTitle),true);
 for(const item of [manualTitle,null,undefined,"AI-assisted TEST notes","PRS"])assert.equal(hasAiDraftLabel(item),false);
});
const base={sheetId:"s",projectRecordId:"p",scope:"Client",revision:1,version:129};
const doc=(id,draftType="ARCH",changes={})=>({id,title:id,draftType,projectId:"p",savedRequirementBaseline:base,...changes});
test("historical headers never borrow today's project stage",()=>{
 const {savedDraftContext}=require('../src/lib/draft-siblings.ts')
 const frozen={projectRecordId:'p',requirementBaseline:{revision:1,version:215}}
 assert.equal(savedDraftContext(frozen),"Requirements Rev 1 v215 · Stage unrecorded at save")
 assert.equal(savedDraftContext({...frozen,projectPhase:'Planning',projectStage:'  '}),"Saved phase · Planning")
 assert.equal(savedDraftContext({...frozen,projectPhase:'Planning',projectStage:'G0_01'}),"Saved stage · Planning · G0_01")
 assert.equal(savedDraftContext({}),"Common document")
})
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
