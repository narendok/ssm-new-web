const test=require('node:test'), assert=require('node:assert/strict')
const {buildNarrativePrompt,finishSourcingReview}=require('../src/lib/propose-narrative.server.ts')
const {baselineDraftGroups}=require('../src/lib/ais140-deliverable-coverage.ts')
test('BOM includes engineering trade-offs before one Purchasing checklist',()=>{
 const p=buildNarrativePrompt({type:'BOM',facts:[],controlledLedger:true})
 for(const word of ['feature group','component or circuit selection','margin calculations','firmware dependencies','trade-off'])assert.ok(p.includes(word))
 const text=finishSourcingReview([{heading:'Supply',text:'Compare supply limits against regulator data.'}])[0].text
 assert.match(text,/Record the KPA decision here/)
 assert.match(text,/Keep alternatives separate/)
})
test('combined parts step retains standalone analysis without implying a BOM exists',()=>{
 const doc={id:'k',title:'Analysis',projectId:'p',draftType:'KEY-PARTS',savedRequirementBaseline:{projectRecordId:'p',sheetId:'s',revision:1,version:215,scope:'Client'}}
 const step=docs=>baselineDraftGroups(docs)[0].steps.filter(s=>s.drafts.length)
 assert.equal(step([doc])[0].need,'Standalone analysis only')
 const parts=step([doc,{...doc,id:'b',draftType:'BOM'}])
 assert.equal(parts.length,1)
 assert.deepEqual(parts[0].drafts.map(d=>d.id),['b','k'])
})
test('rejects drafting instructions in AI content',()=>{
 for(const text of ['Translate the mechanical feature flag into functional scope.', 'Never imply that the device meets it.'])assert.throws(()=>finishSourcingReview([{heading:'Housing',text}]),/writing instructions/)
})

test('physical qualification cannot be inferred from an enclosure choice',()=>{
 const {checkProposal}=require('../src/lib/ais140-refinement.ts')
 const check=text=>checkProposal([{heading:'Housing',text,ids:['INT-0283']}],[{id:'INT-0283',value:'IP54',label:'Ingress'}],'BOM')
 for(const text of ['A potted enclosure guarantees IP54 protection.', 'IP54 protection is assured.'])assert.throws(()=>check(text),/Ingress protection/)
 assert.doesNotThrow(()=>check('IP54 remains a target pending enclosure tests.'))
})

test('trailing AI identifiers remain in citations only',()=>{
 const item={ids:['INT-0047'],heading:'Supply',text:'Compare converters at 12 V. INT-0047'}
 const [saved]=finishSourcingReview([item])
 assert.deepEqual(saved.ids,item.ids)
 assert.ok(!saved.text.includes('INT-0047'))
})
