const test=require('node:test'),assert=require('node:assert/strict')
const {buildDocumentDraft}=require('../src/lib/document-draft.ts')
const {mergeApprovedEngineeringSources}=require('../src/lib/hardware-engineering-sources.ts')
const {recordFields,recordFormSpec}=require('../src/lib/record-form-catalogue.ts')
const sch={id:'s',reference:'SCH',type:'Schematic',status:'approved',fields:{revision:'R1',hardwareRevision:'A',oscillatorSource:'Test oscillator',clockEvidence:'Test locator'}}
const fw={id:'f',reference:'FW',type:'Firmware release',status:'approved',fields:{revision:'R2',supportedPcbRevision:'A',firmwareClockSetup:'Test startup',firmwareChecksum:'a'.repeat(64)}}
const file={recordId:'f',revision:'R2',documentType:'Firmware binary',verified:true,checksum:'a'.repeat(64),name:'fixture',fileId:'x',documentId:'d'}
const pdf={...file,recordId:'s',revision:'R1',documentType:'Schematic PDF'}
function rows(records,files=[],drawing=pdf){
 const draft=buildDocumentDraft('HSI','TEST',undefined,undefined,'HSI')
 return Object.fromEntries(mergeApprovedEngineeringSources(draft,records,undefined,[drawing,...files]).sections[0].rows.map(([k,v])=>[k,v]))
}
test('schematic clock inputs are captured once and trace to their source',()=>{
 const inputs=recordFields(recordFormSpec('EHW'),'Schematic')
 for(const key of ['hardwareRevision','oscillatorSource','clockEvidence'])assert.equal(inputs.filter(x=>x.key===key).length,1)
 assert.match(rows([sch],[],{...pdf,verified:false}).oscillatorSource,/BLOCKED/)
 assert.match(rows([sch],[],{...pdf,revision:'R0'}).clockEvidence,/BLOCKED/)
 assert.equal(rows([sch]).oscillatorSource,'Test oscillator')
 assert.equal(rows([sch]).clockEvidence,'Test locator')
 assert.match(rows([sch,sch]).oscillatorSource,/BLOCKED/)
})
test('firmware clock requires matching board and verified original at release revision',()=>{
 assert.equal(rows([sch,fw],[file]).firmwareClockSetup,'Test startup')
 for(const [records,files] of [[[sch,fw],[]],[[sch,fw],[{...file,checksum:'b'.repeat(64)}]],[[sch,{...fw,fields:{...fw.fields,supportedPcbRevision:'B'}}],[file]],[[sch,fw,{...sch,type:'Pinout schedule',fields:{revision:'R1',hardwareRevision:'B'}}],[file]]]){
 assert.match(rows(records,files).firmwareClockSetup,/BLOCKED/)
 }
})
