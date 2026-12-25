const {test}=require('node:test'),assert=require('node:assert/strict');
const {buildLessonsReview:build}=require('../src/lib/lessons-review.ts');
test('only frozen selections and matching source copies can produce lesson actions',()=>{
 const sheet={id:'s',scope:'Client',revision:1,version:2,status:'Approved',project_record_id:'p',custom_parameters:[{id:'a',label:'Supply'},{id:'b',label:'Other'}],parameter_values:{a:{required:true,finalValue:'12 V',source:'PRS'},b:{required:false,finalValue:'24 V'}}};
 const source={file:'example.docx',observed:'a'.repeat(64),expected:'a'.repeat(64)};
 assert.equal(build(sheet,'other',source),undefined);
 assert.equal(build({...sheet,status:'Draft'},'p',source),undefined);
 assert.equal(build(sheet,'p',{...source,observed:'b'.repeat(64)}),undefined);
 const result=build(sheet,'p',source);
 assert.equal(result.sections[2].rows.length,8);
 assert.equal(result.missingFields.length,8);
 assert.equal(result.sections[1].rows.length,1);
 assert.doesNotMatch(JSON.stringify(result),/24 V/);
});
