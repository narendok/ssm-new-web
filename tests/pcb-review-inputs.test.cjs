const test=require('node:test');
const assert=require('node:assert/strict');
test('PCB review distinguishes a changed copy from missing or identical hashes',async()=>{
 const {compareSourceDigests:compare}=await import('../src/lib/pcb-review-inputs.ts');
 assert.equal(compare('',''),'unverified');
 assert.equal(compare('a'.repeat(64),'A'.repeat(64)),'identical');
 assert.equal(compare('a'.repeat(64),'b'.repeat(64)),'changed');
});
test('PCB inputs never adopt raw values or excluded rows', async()=>{
 const {pcbReviewInputs:read}=await import('../src/lib/pcb-review-inputs.ts');
 const sheet={id:'s',scope:'Client',project_record_id:'p',revision:1,version:2,status:'Approved',custom_parameters:[{id:'a',label:'Supply'},{id:'b',label:'Excluded'}],parameter_values:{a:{required:true,input:'raw'},b:{required:false,finalValue:'excluded'}}};
 assert.equal(read(sheet,'x'),undefined);
 assert.equal(read({...sheet,status:'Draft'},'p'),undefined);
 assert.equal(read(sheet,'p').missing.length,2);
 assert.deepEqual(read(sheet,'p').rows,[['Supply','Final value missing','Source missing']]);
});
