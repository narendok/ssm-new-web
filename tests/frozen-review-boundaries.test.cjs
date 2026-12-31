const test=require('node:test'),assert=require('node:assert/strict')
const {normalizeFrozenRequirementSourceNote:normalize}=require('../src/lib/hardware-requirement-trace.ts')
test('physical evidence and later Purchasing review remain separate after reload',()=>{
 const note='Screen the enclosure and seals against IP54 pending physical evidence. Purchasing review does not establish board compatibility.'
 assert.equal(normalize(note,{revision:1,version:215}),note)
 assert.match(normalize('Operating limits pending EHW review',{revision:1,version:215}),/open for EHW technical review/)
})
