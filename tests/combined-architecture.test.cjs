const test=require('node:test'), assert=require('node:assert/strict')
const {selectArchitectureLinks}=require('../src/lib/architecture-choices.ts')
const {buildSystemArchitectureDraft}=require('../src/lib/system-architecture-draft.ts')
const {candidateTitle}=require('../src/lib/bom-candidates.ts')
const bom={id:'bom',reference:'B',type:'BOM',updatedAt:'2026-01-01'}
const kpa={id:'old',reference:'K',type:'KEY-PARTS',updatedAt:'2026-01-02'}
test('one parts selector defaults to combined BOM and preserves a deliberate legacy pin',()=>{
 assert.deepEqual(selectArchitectureLinks([kpa,bom],{}).sources,[bom])
 assert.deepEqual(selectArchitectureLinks([kpa,bom],{'KEY-PARTS':'old'}).sources,[kpa])
 assert.deepEqual(selectArchitectureLinks([kpa],{'KEY-PARTS':'bom'}).sources,[])
})
test('only exact unissued parts evidence can enter the SAR',()=>{
 const sheet={id:'s',source_record_id:'source',scope:'Client',project_record_id:'project',revision:1,version:7,status:'Approved',source_record:{reference:'ref'},custom_parameters:[],parameter_values:{}}
 const baseline={sheetId:'s',sourceRecordId:'source',projectRecordId:'project',revision:1,version:7,scope:'Client'}
 const snapshot={projectRecordId:'project',templateType:'BOM',releaseStatus:'Unissued',requirementBaseline:baseline,sections:[{title:candidateTitle,rows:[['TEST-SOCKET','Supplier lead · unverified','INT-0144 · SIM']]}]}
 const result=(changes={})=>JSON.stringify(buildSystemArchitectureDraft(sheet,[],[bom],{...snapshot,...changes}).sections)
 assert.match(result(),/TEST-SOCKET.*Candidate only.*unverified.*Vault document bom.*INT-0144/)
 for(const changes of [{templateType:'KEY-PARTS'},{releaseStatus:'Issued'},{projectRecordId:'other'},{requirementBaseline:{...baseline,version:8}},{requirementBaseline:{...baseline,scope:'Internal'}}])assert.doesNotMatch(result(changes),/TEST-SOCKET/)
})
