const test=require('node:test');
const assert=require('node:assert/strict');
const {narrativeRevision,assertNarrativeSources}=require('../src/lib/narrative-revision.ts');
const {editableNarrative}=require('../src/lib/editable-narrative.ts');
const source={requirementBaseline:{version:1,revision:1},sections:[{title:"Locked targets / AI off",rows:[["INT-0047 - Voltage","12 V"]]}]};
const link={documentId:"parent",reference:"ref"};
const proposal=[{heading:"Power input",text:"The nominal input shall be 12 V.",ids:["INT-0047"]}];
test("reopen editable text and preserve source across successive drafts",()=>{
 const copy=structuredClone(source);
 const a=narrativeRevision(source,link,proposal,false);
 const b=narrativeRevision(a,{documentId:"next",reference:"next-ref"},proposal,true);
 assert.deepEqual(editableNarrative(b.sections[0],[],"TECH-PRS"),proposal);
 assert.deepEqual(source,copy);
 assert.equal(b.sections.length,2);
 assert.equal(b.priorDraft.documentId,"next");
 assertNarrativeSources(a,b);
});
test("reject changed snapshot, stale revision and appended duplicate narrative",()=>{
 const a=narrativeRevision(source,link,proposal,true);
 for(const change of [b=>b.sections[1].rows[0][1]="24 V",b=>b.requirementBaseline.version++,b=>b.sections.push(b.sections[0])]){
  const b=structuredClone(a);change(b);assert.throws(()=>assertNarrativeSources(source,b),/changed/);
 }
});

test('Vault checks edited sourcing claims even without the AI call',()=>{
  const original={templateType:'BOM',sections:[]}
  const edited=narrativeRevision(original,{documentId:'bom',reference:'source'},[{heading:'Sourcing',text:'The supplier lead is selected.',ids:['INT-0219']}],true)
  assert.throws(()=>assertNarrativeSources(original,edited),/Requirements alone/)
})
