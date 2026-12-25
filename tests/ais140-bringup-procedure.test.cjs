const test = require('node:test');
const assert = require('node:assert/strict');
const sheet = {
  id:'sheet', status:'Approved', project_record_id:'project', revision:1, version:129,
  custom_parameters:[{id:'volts', label:'INT-0047 · What is the nominal voltage?'},{id:'excluded',label:'Not applicable'}],
  parameter_values:{volts:{required:true,finalValue:'12 V',source:'Controlled PRS'},excluded:{required:false,finalValue:'DO NOT COPY'}},
};
test('bring-up plan needs a matching approved project and selected rows',async()=>{
  const {buildAIS140BringupProcedure: build}=await import('../src/lib/ais140-bringup-procedure.ts');
  assert.equal(build(sheet,'another'),undefined);
  assert.equal(build({...sheet,status:'Draft'},'project'),undefined);
  assert.equal(build({...sheet,custom_parameters:[]},'project'),undefined);
});
test('bring-up plan keeps all eight stages open and nominal voltage separate from bench settings',async()=>{
  const {buildAIS140BringupProcedure: build}=await import('../src/lib/ais140-bringup-procedure.ts');
  const plan=build(sheet,'project');
  assert.equal(plan.sections.filter(s=>s.title.includes('Stage ')).length,8);
  assert.equal(plan.missingFields.length,12);
  assert.equal(plan.sections[1].rows[0][1],'12 V');
  assert.match(JSON.stringify(plan),/Controlled PRS/);
  assert.doesNotMatch(JSON.stringify(plan),/DO NOT COPY|What is the nominal/);
  assert.match(plan.missingFields[0],/not a bench setting/);
});
