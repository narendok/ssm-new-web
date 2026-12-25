const test=require('node:test');
const assert=require('node:assert/strict');
test('handoffs show scoped source links and keep planned verification separate from results', async()=>{
 const {buildProjectDeliverableDependencies:build}=await import('../src/lib/project-deliverable-dependencies.ts');
 const doc={id:'plan',projectId:'p',departmentId:'sal',template:'DVP-PLAN',uploadScope:'internal',draftReleaseStatus:'Unissued',savedRequirementBaseline:{projectRecordId:'p',sheetId:'s',revision:1,version:129,scope:'Client'}};
 const result=build('TEST','G0_02',{projectId:'p',departmentId:'sal',documents:[doc,{...doc,id:'out',departmentId:'fw'},{...doc,id:'other',projectId:'different'},{...doc,id:'client',uploadScope:'client'}]});
 const links=result.sections[1].rows;
 assert.equal(links.length,1);
 assert.match(links[0][0],/T4.1-P/);
 assert.match(links[0][1],/v129 · Unissued/);
 assert.match(links[0][2],/Vault document plan/);
 const rows=result.sections.at(-1).rows;
 assert.equal(rows.length,33);
 assert.ok(rows.every(row=>row[2].includes('Suggested team:')&&!row[2].includes('undefined')));
 assert.match(rows.find(row=>row[0].startsWith('T4.1-R'))[1],/recorded results/);
});
