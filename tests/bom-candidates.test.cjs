const test=require('node:test'),assert=require('node:assert/strict')
const {rankedInventory,addCandidate,candidateTitle}=require('../src/lib/bom-candidates.ts')
const id='12345678-1234-4123-8123-123456789012'
const item={id,title:'GPS module',reference:'A',mpn:'ABC',available:4,status:'released',isDemo:false}
const sections=[{title:'Locked targets / AI off',rows:[['INT-0022 - GNSS','Yes']]}]
const pick={requirement:'INT-0022',inventoryId:id}
test('rank contextual matches, then available stock and exclude demos',()=>{
 const rows=rankedInventory([{...item,title:'Other module'},{...item,available:0},item,{...item,isDemo:true},{...item,status:'obsolete'}],'module','GNSS')
 assert.deepEqual(rows.map(r=>r.reasons),[['gps'],['gps'],[]])
 assert.equal(rows[0].item.available,4)
 assert.equal(rankedInventory([item],'aBc','').length,1)
})
test('new tentative line references original source without changing it or stock',()=>{
 const next=addCandidate(sections,pick,[item],'SAR-A')
 assert.equal(sections.length,1);assert.equal(item.available,4)
 assert.equal(next[1].title,candidateTitle);assert.match(next[1].rows[0][2],/INT-0022.*SAR-A/)
 assert.throws(()=>addCandidate(next,pick,[item]),/already/)
 assert.throws(()=>addCandidate(sections,pick,[]),/unavailable/)
 assert.throws(()=>addCandidate(sections,{...pick,requirement:'INT-0999'},[item]),/locked/)
})
test('manual candidates remain unverified and cannot impersonate inventory',()=>{
 const manual={requirement:'INT-0022',supplier:'Mouser',mpn:'ABC'}
 assert.match(addCandidate(sections,manual,[])[1].rows[0][1],/unverified/)
 assert.throws(()=>addCandidate(sections,{...manual,inventoryId:id},[item]))
})
test('Smart BOM masters remain selectable without stock and pending parts stay excluded',()=>{
 const {inventoryMasters}=require('../src/lib/bom-candidates.ts')
 const rows=inventoryMasters([item,{...item,id:'pending',status:'in_review'},{...item,id:'approved',status:'Approved'}],[item])
 assert.deepEqual(rows.map(r=>[r.id,r.available]),[[id,4],['approved',0]])
 assert.deepEqual(inventoryMasters([], [item]),[])
})
test('candidate analysis follows both inventory and manual leads without committing stock',()=>{
 for(const source of [pick,{requirement:pick.requirement,mpn:'SIM1',supplier:'Supplier'}]){
 const line=addCandidate(sections,{...source,reason:'Evaluate GNSS fit',alternative:'External receiver',manufacturer:'Example',quantity:2},[item]).at(-1).rows[0];
 for(const v of ['Evaluate GNSS fit','External receiver','Example','Qty per unit: 2','Purchasing review required','Tentative only'])assert.ok(line[1].includes(v));
 assert.match(line[2],/INT-0022/);
 }
 for(const quantity of [0,-2,1.2])assert.throws(()=>addCandidate(sections,{...pick,reason:'Evaluate GNSS fit',quantity},[item]));
});

test('margin claims stay tentative with explicit evidence gaps',()=>{
 const line=extra=>addCandidate(sections,{...pick,reason:'Evaluate GNSS fit',variant:'Bench',...extra},[item]).at(-1).rows[0][1]
 assert.match(line({margin:'Check supply range'}),/Variant: Bench\nProposed margin: Check supply range\nEvidence reference \(unverified\): Missing/)
 assert.match(line({evidence:'DS rev B'}),/Proposed margin: Review required\nEvidence reference \(unverified\): DS rev B/)
 assert.throws(()=>line({margin:'x'.repeat(201)}))
})

test('AI terms narrow inventory even when unrelated blocks appear in SAR',()=>{
 const parts=[item,{...item,title:'LTE module'},{...item,title:'Temperature sensor'}]
 const matches=rankedInventory(parts,'','LTE module temperature sensor',['GNSS receiver module','navigation sensor'])
 assert.deepEqual(matches.map(x=>x.item.title),['GPS module'])
 assert.deepEqual(rankedInventory(parts,'','LTE',['module']),[])
 assert.equal(rankedInventory(parts,'','LTE',[]).length,3)
})

test('Purchasing requests require a saved supplier lead and exact selected parameter',()=>{
 const {supplierLeads,purchasingFields}=require('../src/lib/bom-candidates.ts')
 const sheet={custom_parameters:[{id:'local',label:'INT-0022 · GNSS'}],parameter_values:{local:{finalValue:'Yes'}}}
 const [lead]=supplierLeads(addCandidate(sections,{requirement:pick.requirement,mpn:'SIM1',supplier:'Supplier',reason:'Compare receivers'},[],'SAR-A'))
 assert.equal(purchasingFields(lead,sheet).customerRequirementParameterId,'local')
 assert.deepEqual(supplierLeads(addCandidate(sections,pick,[item])),[])
 assert.throws(()=>purchasingFields(lead,{...sheet,parameter_values:{local:{finalValue:'No'}}}))
 assert.throws(()=>purchasingFields(lead,{...sheet,parameter_values:{local:{finalValue:'Yes',required:false}}}))
})

test('Purchasing status is scoped to the exact draft, supplier and locked requirement',()=>{
 const {purchasingStatus}=require('../src/lib/bom-candidates.ts')
 const baseline={sheetId:'sheet',version:201,projectRecordId:'project'}
 const lead={master:'INT-0144',mpn:'socket',supplier:'supplier'}
 const fields={projectId:'project',customerRequirementSheetId:'sheet',customerRequirementVersion:201,mpn:'socket',supplierLead:'supplier',customerRequirementLabel:'INT-0144 · SIM',bomDraftId:'draft'}
 const record={id:'part',record_type:'Part',reference:'R1',fields}
 const approval={record_id:'part',reviewer_department_id:'pur',outcome:'approved',updated_at:'2026-01-01'}
 const data={departments:[{code:'PUR',id:'pur'}],records:[record],approvals:[approval,{...approval,outcome:'pending',updated_at:'2026-02-01'}]}
 assert.equal(purchasingStatus(data,'draft',baseline,lead),'R1 · Purchasing pending')
 assert.match(purchasingStatus(data,'new',baseline,lead),/Other BOM revision/)
 for(const change of [{master:'INT-0022'},{supplier:'other'}])assert.equal(purchasingStatus(data,'draft',baseline,{...lead,...change}),undefined)
 assert.equal(purchasingStatus(data,'draft',{...baseline,version:202},lead),undefined)
 assert.match(purchasingStatus({...data,records:[record,record]},'draft',baseline,lead),/Multiple/)
})
