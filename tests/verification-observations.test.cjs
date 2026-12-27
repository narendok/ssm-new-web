const test=require('node:test'), assert=require('node:assert/strict');
const {proposedObservation}=require('../src/lib/verification-observations.ts');
test('reporting is measured independently of stored tag delivery',()=>{
  const report=proposedObservation('INT-0238','90 s');
  assert.match(report.expected,/90 s/);
  assert.match(report.expected,/verdict open/);
  assert.match(report.action,/consecutive/);
  const tag=proposedObservation('AIS140-A3-TRAILER-ID','Read and store every 5 minutes. Forward on request.');
  assert.match(tag.action,/between scheduled/);
  assert.doesNotMatch(tag.expected,/90 s/);
  assert.equal(proposedObservation('INT-0238','TBD'),undefined);
  assert.equal(proposedObservation('INT-0627','Excluded'),undefined);
});
test('shared method and editable text retain signed chamber limits and leave results open',()=>{
 const {editableNarrative}=require('../src/lib/editable-narrative.ts');
 const {assertLockedTargets}=require('../src/lib/engineering-numbers.ts');
 const facts=[{id:'INT-0275',label:'Minimum operating temperature',value:'-10 °C'},{id:'INT-0276',label:'Maximum operating temperature',value:'60 °C'}];
 const rows=editableNarrative(undefined,facts,'DVP-PLAN');
 facts.forEach((f,i)=>assertLockedTargets(f.value,rows[i].text));
 facts.forEach(({id,value},i)=>{
   const method=proposedObservation(id,value);
   assert.ok(rows[i].text.includes(method.expected));
   assert.ok(method.expected.includes(value));
   assert.match(method.evidence,/outstanding/);
   assert.match(method.expected,i?/maximum/:/minimum/);
   assert.equal(proposedObservation(id,'TBD'),undefined);
 });
 assert.throws(()=>assertLockedTargets(facts[0].value,rows[0].text.replace('-10 °C','10 °C')));
});
