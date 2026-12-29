const {test}=require('node:test')
const assert=require('node:assert/strict')
const {guidance,checkProposal}=require('../src/lib/ais140-refinement.ts')
const {buildNarrativePrompt}=require('../src/lib/propose-narrative.server.ts')
const facts=[{id:'INT-0219',label:'Server interface',value:'Required'}]
test('BOM rejects a bare number in place of a cited standard',()=>{
  const rows=[{id:'AIS140-A3-TRAILER-ID',label:'Trailer tag',value:'IS 16722:2018 passive trailer tag.'}]
  const check=text=>checkProposal([{heading:'Reader',text,ids:[rows[0].id]}],rows,'BOM')
  assert.throws(()=>check('Check 16722:2018 passive trailer tag.'),/full standard/)
  assert.doesNotThrow(()=>check('Check IS 16722:2018 passive trailer tag.'))
})
test('one fixed sourcing checklist and no questionnaire labels',()=>{
  const {finishSourcingReview}=require('../src/lib/propose-narrative.server.ts')
  const pair=[{heading:'Radio',text:'Compare supported interfaces.'},{heading:'Housing',text:'Check sealing evidence.'}]
  const result=finishSourcingReview(pair)
  assert.equal(result[0].text,pair[0].text)
  assert.equal(result[1].text.match(/quote date/g).length,1)
  for(const text of ['What is the voltage?','GNSS/location function requirement','Purchasing to check stock.'])
    assert.throws(()=>finishSourcingReview([{heading:'Review',text}]),/questionnaire/)
})
test('a requirement summary cannot substitute for a BOM sourcing review',()=>{
  const {assertSourcingReview}=require('../src/lib/propose-narrative.server.ts')
  assert.throws(()=>assertSourcingReview([{text:'The tracker requires GNSS.'}]),/Sourcing review missing/)
  const text='Request KPA decision, SAR revision, variant and quantities. Purchasing must check quote date, volume, currency, cost basis, availability and lead time.'
  assert.doesNotThrow(()=>assertSourcingReview([{text}]))
  assert.throws(()=>assertSourcingReview([{text},{text}]),/Consolidate/)
  assert.throws(()=>assertSourcingReview([{text:text.replace('lead time','')}]),/lead time/)
})
function prompt(type,rows=facts){
  return buildNarrativePrompt({type,guide:guidance[type],facts:rows,controlledLedger:true})
}
test('controlled DVP uses the selected count without injecting a second interface',()=>{
  for(const count of [17,18]){
    const rows=[...facts,...Array.from({length:count-1},(_,i)=>({...facts[0],id:'INT-'+String(i).padStart(4,'0')}))]
    const body=prompt('DVP-PLAN',rows)
    assert.match(body,new RegExp('exactly '+count+' cases'))
    assert.doesNotMatch(body,/Exactly two cases|Fleet App|over TCP|HTTPS JSON/i)
  }
})
test('requirements alone cannot promote a supplier lead to a component decision',()=>{
  const proposal=text=>[{heading:'Interface planning',text,ids:['INT-0219']}]
  for(const type of ['BOM','ARCH','KEY-PARTS']){
    for(const claim of ['The supplier lead is selected.','The module is in stock.','Purchasing confirmed the cost.','We have qualified the module.'])
      assert.throws(()=>checkProposal(proposal(claim),facts,type),/Requirements alone/)
    assert.doesNotThrow(()=>checkProposal(proposal('The required interface needs review. No part is selected yet.'),facts,type))
  }
  assert.match(prompt('BOM'),/Only explicitly selected major parts/)
  const data=JSON.parse(prompt('BOM',[{id:'INT-0022',label:'GNSS/location function requirement',value:'Yes'}]).split('\n').at(-1))
  assert.deepEqual(data,[{id:'INT-0022',label:'GNSS/location',value:'Yes',requiredTokens:[]}])
  assert.match(prompt('ARCH'),/source, direction and destination/)
  assert.match(prompt('KEY-PARTS'),/calculation inputs/)
})
