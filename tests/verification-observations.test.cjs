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
