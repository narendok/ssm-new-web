const test = require('node:test');
const assert = require('node:assert/strict');
test('department audit reads light metadata without a preview and rejects mismatched versions', async()=>{
 const {buildProjectCycleAudit:build}=await import('../src/lib/project-cycle-audit.ts');
 const baseline={projectRecordId:'p',sourceRecordId:'enq',sheetId:'sheet',scope:'Client',revision:1,version:129};
 const doc={id:'a',projectId:'p',departmentId:'SAL',uploadScope:'internal',title:'Test',savedRequirementBaseline:baseline,draftReleaseStatus:'Unissued'};
 const audit=docs=>build({id:'p',fields:{currentStage:'G0_02'},reference:'P'},docs,'SAL',new Set(),[]);
 const list=audit([doc]);
 assert.match(JSON.stringify(list),/Client · sheet · Rev 1 · version 129/);
 assert.match(JSON.stringify(list),/Unissued · Vault document a/);
 assert.deepEqual(list,audit([{...doc,autoDraftSnapshot:{requirementBaseline:baseline,releaseStatus:'Unissued'}}]));
 for(const override of [{version:87},{projectRecordId:'other'},{scope:'Internal'}]){
  const conflict=audit([{...doc,autoDraftSnapshot:{requirementBaseline:{...baseline,...override}}}]);
  assert.match(JSON.stringify(conflict),/Link conflict/);
  assert.doesNotMatch(JSON.stringify(conflict),/version 129|version 87/);
 }
 assert.doesNotMatch(JSON.stringify(audit([{...doc,departmentId:'FW'}])),/version 129/);
});
