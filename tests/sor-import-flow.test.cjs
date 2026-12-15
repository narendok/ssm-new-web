const {test}=require('node:test'), assert=require('node:assert/strict');
const {importSharedSor}=require('../src/lib/sor-import-flow.ts');

test('opportunity SOR rejects conflicting nominal voltage before creating a record', async () => {
  let calls=0;
  await assert.rejects(importSharedSor({
    parameterValues:{system_voltage:'12 V','INT-0047':'24 V'},
  },{},'sales',{},new Set(),{createRecord:async()=>{calls++;}}),/Confirm nominal voltage \(INT-0047\)/);
  assert.equal(calls,0);
});
const {parseSorText}=require('../src/lib/sor-extract.ts');

test('Sales SOR adds a stable nominal-voltage master row and preserves its source on retry', async () => {
  const data=parseSorText('Project: Synthetic intake\nSystem Voltage: 24 V');
  Object.assign(data,{customerId:'customer',feasibilityDepartments:['EHW']});
  const run={signature:JSON.stringify(data),recordRequest:crypto.randomUUID(),approvalRequests:{}};
  let adds=0,saves=0;
  let uploadFails=true;
  const dispatchIds=new Set();
  const originalIds=new Set();
  const originalTrace='Vault document synthetic-doc · File synthetic-file · Rev 01 · SHA-256 synthetic-checksum';
  let sheet={id:'sheet',version:1,status:'Draft',custom_parameters:[],parameter_values:{}};
  const ports={
    createRecord:async(payload)=>{
      assert.ok(!Object.hasOwn(payload.fields,'projectTrack'));
      assert.equal(payload.fields.suggestedProjectTrack,data.projectTrack);
      return {id:'opportunity'};
    },
    createSheet:async()=>sheet,
    attachOriginal:async(source,id)=>{
      assert.equal(source,'opportunity');
      originalIds.add(id);
      if(uploadFails)throw new Error('Original is not verified');
      return originalTrace;
    },
    addNominalVoltage:async()=>{adds++;return sheet={...sheet,version:2,custom_parameters:[{id:'custom-voltage',label:'INT-0047 · What is the nominal voltage?'}]};},
    saveInput:async input=>{
      saves++;
      assert.equal(input.parameterId,'custom-voltage');
      assert.equal(input.expectedVersion,2);
      assert.equal(input.finalValue,'');
      assert.ok(input.source.startsWith(originalTrace));
      assert.match(input.source,/INT-0047.*synthetic\.txt.*line 2/);
      return sheet={...sheet,version:3,parameter_values:{'custom-voltage':input}};
    },
    requestReview:async()=>assert.fail('Canonical dispatch must own the review requests'),
    dispatchFeasibility:async(source,id)=>{assert.equal(source,'opportunity');dispatchIds.add(id);},
  };
  const runImport=()=>importSharedSor(data,run,'sales',{EHW:'hw'},new Set(['system_voltage']),ports,'synthetic.txt');
  await assert.rejects(runImport(),/Original is not verified/);
  assert.equal(saves,0);
  assert.equal(dispatchIds.size,0);
  uploadFails=false;
  for(let attempt=0;attempt<2;attempt++)await runImport();
  assert.equal(adds,1);
  assert.equal(saves,1);
  assert.equal(dispatchIds.size,1);
  assert.equal(originalIds.size,1);
});

test('guided catalogue answers create canonical master rows before feasibility dispatch', async () => {
  const data={projectTitle:'Synthetic AIS140 guided intake',scopeSummary:'TEST only',customerId:'customer',customerName:'Synthetic customer',customerCode:'TEST-CUS',feasibilityDepartments:['EHW','FW'],parameterValues:{'INT-0627':'Emergency input; electrical behavior needs review'},parameterSources:{'INT-0627':{label:'Guided requirements · emergency input',line:1,sourceType:'wizard'}}};
  const run={signature:JSON.stringify(data),recordRequest:crypto.randomUUID(),approvalRequests:{}};
  const master={id:'INT-0627',name:'AIS-140 emergency panic button',trigger:'Emergency input is required',unit:'',std:'AIS-140 Amd3',val:'Capture electrical interface and behavior',depts:['EHW','FW']};
  let sheet={id:'sheet',version:1,status:'Draft',custom_parameters:[],parameter_values:{}};
  const order=[];
  const ports={
    createRecord:async()=>({id:'opportunity'}),
    createSheet:async()=>sheet,
    addMasterParameter:async(current,entry)=>{assert.equal(current.version,1);assert.equal(entry.id,'INT-0627');order.push('add');return sheet={...current,version:2,custom_parameters:[{id:'int-0627-row',label:'INT-0627 · AIS-140 emergency panic button'}]};},
    saveInput:async(payload)=>{assert.equal(payload.parameterId,'int-0627-row');assert.equal(payload.expectedVersion,2);assert.match(payload.source,/INT-0627.*Guided requirements/);order.push('value');return sheet={...sheet,version:3,parameter_values:{...sheet.parameter_values,[payload.parameterId]:{input:payload.input,source:payload.source,finalValue:''}}};},
    dispatchFeasibility:async()=>{assert.equal(sheet.parameter_values['int-0627-row'].input,data.parameterValues['INT-0627']);order.push('dispatch');},
  };
  assert.equal(await importSharedSor(data,run,'sales',{EHW:'ehw',FW:'fw'},new Set(),ports,undefined,[master]),'opportunity');
  assert.deepEqual(order,['add','value','dispatch']);
});

test('shared SOR import resumes failed review without duplicate records, values or approvals', async()=>{
  const data=parseSorText('Project: Test intake\nSystem Voltage: 12 V');data.feasibilityDepartments=['EHW','QA'];
  Object.assign(data,{customerId:'canonical-customer',customerCode:'HLPL-CUS-01',customerName:'Canonical Customer',sourceCustomerName:'Customer as written in source'});
  const run={signature:JSON.stringify(data),recordRequest:crypto.randomUUID(),approvalRequests:{}};
  let created=0,saves=0,fail=true;const records=new Map(),reviews=new Map();
  let sheet={id:'sheet',version:1,status:'Draft',parameter_values:{}};
  const ports={
    createRecord:async(payload,id)=>{assert.equal(payload.project_id,null);assert.equal(payload.fields.customerId,'canonical-customer');assert.equal(payload.fields.customer_id,'canonical-customer');assert.equal(payload.fields.customer,'Canonical Customer');assert.equal(payload.fields.sourceCustomerName,'Customer as written in source');if(!records.has(id)){created++;records.set(id,{id:'canonical-opportunity'});}return records.get(id);},
    createSheet:async(id)=>{assert.equal(id,'canonical-opportunity');return sheet;},
    saveInput:async(payload)=>{assert.equal(payload.expectedVersion,sheet.version);assert.equal(payload.finalValue,'');saves++;sheet={...sheet,version:sheet.version+1,parameter_values:{...sheet.parameter_values,[payload.parameterId]:{input:payload.input,source:payload.source,finalValue:''}}};return sheet;},
    requestReview:async(id,dept,request)=>{if(dept==='qa'&&fail){fail=false;throw Error('network');}reviews.set(request,{id,dept});},
  };
  await assert.rejects(importSharedSor(data,run,'sales',{EHW:'hw',QA:'qa'},new Set(['system_voltage']),ports),/Opportunity is saved.*incomplete/);
  assert.equal(await importSharedSor(data,run,'sales',{EHW:'hw',QA:'qa'},new Set(['system_voltage']),ports),'canonical-opportunity');
  assert.equal(created,1);assert.equal(saves,1);assert.equal(reviews.size,2);
  await assert.rejects(importSharedSor({...data,projectTitle:'Changed'},run,'sales',{EHW:'hw',QA:'qa'},new Set(['system_voltage']),ports),/different values/);
});

test('shared SOR import requires a selected canonical Customer before writing',async()=>{
  const data=parseSorText('Project: Missing customer link');data.feasibilityDepartments=['EHW'];
  const run={signature:JSON.stringify(data),recordRequest:crypto.randomUUID(),approvalRequests:{}};
  let writes=0;
  const ports={createRecord:async()=>{writes++;return{id:'opportunity'};},createSheet:async()=>{writes++;},saveInput:async()=>{writes++;},requestReview:async()=>{writes++;}};
  await assert.rejects(importSharedSor(data,run,'sales',{EHW:'hw'},new Set(),ports),/canonical Customer/);
  assert.equal(writes,0);
});

test('shared SOR import preserves existing agreed values and fails before dispatch',async()=>{
  const data=parseSorText('Project: Existing input\nSystem Voltage: 12 V');Object.assign(data,{customerId:'canonical-customer',customerCode:'HLPL-CUS-01',customerName:'Canonical Customer'});data.feasibilityDepartments=['EHW'];
  const run={signature:JSON.stringify(data),recordRequest:crypto.randomUUID(),approvalRequests:{}};
  let writes=0;
  const ports={createRecord:async()=>({id:'opportunity'}),createSheet:async()=>({id:'sheet',version:2,status:'Draft',parameter_values:{system_voltage:{input:'24 V',finalValue:'24 V'}}}),saveInput:async()=>{writes++;},requestReview:async()=>{writes++;}};
  await assert.rejects(importSharedSor(data,run,'sales',{EHW:'hw'},new Set(['system_voltage']),ports),/requires review; it was preserved/);
  assert.equal(writes,0);
});
