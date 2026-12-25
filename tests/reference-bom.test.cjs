const test=require("node:test"), assert=require("node:assert/strict");
const {bomRows,verifyRepeatedTop,buildReferenceBom}=require("../src/lib/reference-bom.ts");
test("alternate layouts retain quantity but exclude costs",()=>{
 const a=bomRows([["part","id","maker","price","C1,C2","cost","2"]],3,true,"base");
 assert.deepEqual(a.rows,[["id · part","Reference qty 2 · C1,C2","base row 3 · maker"]]);
 assert.equal(a.issues.length,0);
 assert.equal(bomRows([["part","id","maker","C1,C1","","2"]],3,false,"base").issues.length,1);
});
test("duplicate block must match on six columns",()=>{
 const a=Array.from({length:41},()=>["x","y","z","a","b","c"]);
 verifyRepeatedTop(a,a);
 assert.throws(()=>verifyRepeatedTop(a,a.slice(1)));
 assert.throws(()=>verifyRepeatedTop(a,a.map(r=>[...r.slice(0,5),"other"])));
});
test("no draft for incorrect project or unfrozen revision",()=>{
 for(const [status,project_record_id] of [["Approved","other"],["Draft","same"]])
 assert.equal(buildReferenceBom({status,project_record_id},"same",{combined:true},true),undefined);
});
test("compressed snapshot roundtrips with revision and all lines",()=>{
 const {compactBom,expandBom}=require("../src/lib/bom-storage.ts");
 const original={templateType:"BOT-REFERENCE",requirementBaseline:{revision:1},sections:[{title:"parts",rows:Array.from({length:119},(_,i)=>["part "+i,"qty 1","row "+i])}]};
 const packed=compactBom(original);
 assert.deepEqual(expandBom(packed).sections,original.sections);
 assert.equal(packed.requirementBaseline.revision,1);
 assert.equal(expandBom({...packed,bomDeflateV1:"!"}),undefined);
});
test("connector positions must be complete, unique and in range",()=>{
 const {pinRows,buildPinout}=require("../src/lib/reference-bom.ts");
 const data=Array.from({length:16},(_,i)=>["","PIN "+(i+1),"PIN "+(20-i),"signal","color","0.5","label","IO","remark"]);
 const rows=pinRows(data,"test");
 assert.equal(rows.length,16);
 assert.match(rows[15][2],/test row 18.*remark/);
 assert.throws(()=>pinRows(data.slice(1),"test"));
 for(const invalid of ["PIN 21","PIN 19",""])assert.throws(()=>pinRows(data.map((r,i)=>i?r:["","PIN 1",invalid,"signal"]),"test"));
 assert.equal(buildPinout({project_record_id:"a",status:"Draft"},"a",{pinout:true}),undefined);
});
