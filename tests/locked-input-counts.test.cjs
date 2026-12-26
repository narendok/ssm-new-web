const test=require('node:test'), assert=require('node:assert/strict');
const {lockedInputLabel,mappedLockedRequirementCount}=require('../src/lib/locked-input-counts.ts');
for(const [title,sep] of [['Frozen inputs / simulated only',' '],['Locked targets / AI off',' - ']]){
  test(title+' distinguishes custom inputs from catalogue fields',()=>{
    const rows=[['INT-0001'+sep+'Example','0'],['INT-0001'+sep+'Duplicate','0'],
      ['AIS140-A3-TAG'+sep+'Tag','Yes'],['INT-0002'+sep+'Missing','TBD'],
      ['INT-00123'+sep+'Invalid','true'],['INT-0003'+sep+'Flag','false']];
    const input=[{title,rows}];
    assert.equal(lockedInputLabel(input,true),'3 frozen inputs · 2 catalogue · 1 project-specific');
    assert.equal(mappedLockedRequirementCount(input,true),2);
    assert.equal(mappedLockedRequirementCount(input,false),0);
    assert.equal(mappedLockedRequirementCount([{title:'Notes',rows}],true),0);
  });
}
