const test = require('node:test')
const assert = require('node:assert/strict')
const {revisedSarSections} = require('../src/lib/sar-source-revision.ts')
const baseline = {projectRecordId:'project',sourceRecordId:'source',sheetId:'sheet',revision:1,version:215,scope:'internal'}
const parent = {id:'original',reference:'B1',department_id:'hw',scope:'internal',project:'project',kind:'BOM',status:'Unissued',baseline}
const child = {...parent,id:'revision',reference:'B2',prior:{documentId:'original',reference:'B1'}}
const sections = [{title:'Source drafts',rows:[['BOM','B1 / original / unissued snapshot'],['TECH-PRS','P1 / prs / unissued snapshot']]}]
const pair = {from:'original',to:'revision'}
const revise = (change={},pairs=[pair])=>revisedSarSections(sections,baseline,pairs,[parent,{...child,...change}])
test('updates only selected citations and preserves the original snapshot',()=>{
  const original=structuredClone(sections)
  const result=revise()
  assert.deepEqual(result[0].rows,[['BOM','B2 / revision / unissued snapshot'],original[0].rows[1]])
  assert.deepEqual(sections,original)
})
test('rejects a broken or ambiguous draft chain and cross-scope substitutions',()=>{
  for(const change of [{prior:null},{prior:{documentId:'other',reference:'B1'}},{kind:'TECH-PRS'},
    {department_id:'sales'},{project:'other'},{status:'Issued'},{scope:'external'},
    ...Object.keys(baseline).map(k=>({baseline:{...baseline,[k]:'other'}}))]){
    assert.throws(()=>revise(change),/does not match/)
  }
  assert.throws(()=>revise({},[pair,pair]),/selected source/)
  assert.throws(()=>revise({},[{from:'missing',to:'revision'}]),/selected source/)
})
