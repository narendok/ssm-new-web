const {test}=require('node:test'),assert=require('node:assert/strict');
const {buildClaimsReview:build}=require('../src/lib/claims-review.ts');
const file={name:'fixture',expected:'a'.repeat(64),observed:'a'.repeat(64)};
const sheet={project_record_id:'p',id:'sheet',status:'Approved',revision:1,version:4,scope:'Client',
 custom_parameters:[{id:'off',label:'Unused'},{id:'x',label:'INT-0047 · Supply'}],
 parameter_values:{off:{required:false,finalValue:'48 V'},x:{required:true,finalValue:'12 V',input:'24 V',source:'Frozen'}}};
test('a nominal target never imports presentation ratings, unselected inputs or raw values',()=>{
 const draft=build(sheet,'p',file,file);
 assert.equal(draft.sections[1].rows.length,1);
 assert.equal(draft.sections[1].rows[0][1],'12 V');
 assert.match(draft.sections[1].rows[0][2],/does not establish a supported range/);
 assert.equal(draft.sections[2].rows.length,7);
 assert.doesNotMatch(JSON.stringify(draft),/48 V|24 V/);
});
test('unapproved and unverified claims are withheld',()=>{
 const stale={...file,observed:'b'.repeat(64)};
 assert.equal(build(sheet,'q',file,file),undefined);
 assert.equal(build({...sheet,status:'Draft'},'p',file,file),undefined);
 assert.equal(build(sheet,'p',stale,file),undefined);
 assert.match(build(sheet,'p',file,stale).sections[0].rows[2][1],/unavailable/);
 const noSource={...sheet,parameter_values:{x:{required:true,finalValue:'12 V'}}};
 assert.doesNotMatch(JSON.stringify(build(noSource,'p',file,file)),/12 V/);
});
