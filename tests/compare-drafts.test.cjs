const {test}=require("node:test"),assert=require("node:assert/strict");
const {compareDrafts}=require("../src/lib/compare-drafts.ts");
const {narrativeTitle}=require("../src/lib/document-section-heading.ts");
const before={templateType:"ARCH",templateVersion:"1",projectRecordId:"p",sourceRecordId:"r",requirementBaseline:{sheetId:"s",sourceRecordId:"q",projectRecordId:"p",scope:"Client",revision:1,version:5},missingFields:["log"],sections:[{title:"Control",rows:[["draft","internal"]]},{title:"Power",rows:[],tables:[{rows:[["INT-0047","12 V"]]}]}]};
const after={...before,priorDraft:{documentId:"d",reference:"ref"},sections:[{title:narrativeTitle,paragraphs:["Nominal supply [INT-0047]"],rows:[]},...before.sections]};
const run=copy=>compareDrafts(before,copy,"d","ref");
test("compares source tables and exposes cited parameters before metadata",()=>{
 const result=run(after);
 assert.deepEqual(result.before,["INT-0047 · 12 V"]);
 assert.equal(result.sectionCount,2);
 assert.deepEqual(result.differences,[]);
 assert.equal(result.gapsSame,true);
 const altered=structuredClone(after);
 altered.sections[2].tables[0].rows[0][1]="24 V";
 altered.missingFields=[];
 assert.deepEqual(run(altered).differences,["Power"]);
 assert.equal(run(altered).gapsSame,false);
});
test("rejects mismatched revisions, identities and templates",()=>{
 for(const patch of [{templateType:"TECH-PRS"},{projectRecordId:"z"},{sourceRecordId:"other"},{templateVersion:"2"},{priorDraft:{documentId:"d",reference:"other"}},{requirementBaseline:{...before.requirementBaseline,version:6}},{sections:before.sections}])
 assert.equal(run({...after,...patch}),undefined);
});
