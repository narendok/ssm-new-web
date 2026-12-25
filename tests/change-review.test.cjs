const test=require('node:test'),assert=require('node:assert/strict');
const {buildChangeReview}=require('../src/lib/change-review.ts');
const {ais140DeliverableCoverage}=require('../src/lib/ais140-deliverable-coverage.ts');
const sheet={id:'s',scope:'Client',project_record_id:'p',status:'Approved',revision:1,version:3,custom_parameters:[{id:'a',label:'Supply'}],parameter_values:{a:{required:true,finalValue:'12 V',source:'test'}}};
const ref={reference:'historical',file:'test.docx',expected:'a'.repeat(64),observed:'a'.repeat(64)};
test('five historical checks, four gates and no project notice inferred',()=>{
 const draft=buildChangeReview(sheet,'p',ref);
 assert.equal(draft.missingFields.length,9);
 assert.equal(draft.sections[3].rows.length,4);
 assert.deepEqual(draft.sections[2].rows.map(r=>r[2].slice(0,6)),['VER-01','VER-02','VER-03','VER-04','VER-05']);
 assert.match(draft.sections[0].rows[3][1],/V3.2 was discarded/);
 const coverage=ais140DeliverableCoverage([{id:'x',title:'ECN applicability review',draftType:'ECN-REVIEW'}]);
 assert.equal(coverage.find(r=>r.id==='ecn').drafts.length,0);
});
test('no draft on source mismatch, unapproved sheet or wrong project',()=>{
 assert.equal(buildChangeReview(sheet,'p',{...ref,observed:'b'.repeat(64)}),undefined);
 assert.equal(buildChangeReview({...sheet,status:'Draft'},'p',ref),undefined);
 assert.equal(buildChangeReview(sheet,'q',ref),undefined);
});
