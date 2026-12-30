const test=require("node:test");
const assert=require("node:assert/strict");
const {vaultDisplayDocuments,latestVaultDraftRevisions}=require("../src/lib/shared-vault.ts");
const id="00000000-0000-4000-8000-000000000001";
const baseline={sheetId:id,sourceRecordId:id,projectRecordId:id,revision:1,version:215,scope:"Client"};
const base={projectId:id,draftReleaseStatus:"Unissued",draftType:"DVP-PLAN",scope:"internal",savedRequirementBaseline:baseline};
const doc=(key,metadata={},department_id="qa")=>({id:key,title:key,department_id,metadata:{...base,reference:key,...metadata}});
const records=[{id,type:"Project",fields:{}}];
const link={priorId:"a",priorRef:"a"};
test("body-free summaries collapse linked parents and retain independent branches and history",()=>{
 const rows=vaultDisplayDocuments([doc("a"),doc("b",link),doc("c",link),doc("d",{priorId:"b",priorRef:"b"})],records);
 assert.deepEqual(latestVaultDraftRevisions(rows).map(r=>r.id),["c","d"]);
 assert.equal(rows.length,4);
});
test("summary links cannot suppress a different department, baseline, template, release or reference",()=>{
 for(const child of [doc("b",link,"hr"),...[{priorRef:"wrong"},{scope:"client"},{draftReleaseStatus:"Issued"},{draftType:"ARCH"},{savedRequirementBaseline:{...baseline,version:214}},{savedRequirementBaseline:null}].map(m=>doc("b",{...link,...m}))]){
  assert.equal(latestVaultDraftRevisions(vaultDisplayDocuments([doc("a"),child],records)).length,2);
 }
});
