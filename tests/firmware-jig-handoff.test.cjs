const test=require('node:test');
const assert=require('node:assert/strict');
test('handoff limits references to exact selected project, baseline and department',async()=>{
 const {buildFirmwareHandoff:build}=await import('../src/lib/firmware-jig-handoff.ts');
 const sheet={id:'s',source_record_id:'source',project_record_id:'p',scope:'Client',revision:1,version:129,status:'Approved',custom_parameters:[{id:'a',label:'Voltage'}],parameter_values:{a:{required:true,finalValue:'12 V',source:'PRS'}}};
 const b={sheetId:'s',projectRecordId:'p',sourceRecordId:'source',scope:'Client',revision:1,version:129};
 const doc={id:'first',template:'OTA-GUIDE',departmentId:'fw',projectId:'p',savedRequirementBaseline:b,uploadScope:'internal',draftReleaseStatus:'Unissued'};
 const ref={name:'Example',hash:'a'.repeat(64),inventoryHash:'b'.repeat(64)};
 const create=(list,s=sheet)=>build(s,'p','fw',list,ref);
 assert.equal(create([doc],{...sheet,status:'Draft'}),undefined);
 for(const change of [{departmentId:'other'},{projectId:'other'},{uploadScope:'client'},{template:'UNSUPPORTED'},...['version','revision','scope','sheetId','sourceRecordId','projectRecordId'].map(k=>({savedRequirementBaseline:{...b,[k]:'other'}}))]){
  assert.equal(create([{...doc,...change}]),undefined);
 }
 const draft=create([doc,{...doc,id:'unrelated',departmentId:'other'}]);
 assert.equal(draft.sections.at(-1).rows.length,8);
 assert.equal(draft.sections[2].rows.length,1);
 assert.match(JSON.stringify(draft),/12 V/);
 assert.match(JSON.stringify(draft),/Document Control/);
 assert.doesNotMatch(JSON.stringify(draft),/unrelated/);
});
