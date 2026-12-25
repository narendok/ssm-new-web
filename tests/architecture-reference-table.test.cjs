const test=require("node:test");
const assert=require("node:assert/strict");
const {architectureReferenceTable:table}=require("../src/lib/architecture-reference-table.ts");
test("all 19 SAR layouts retain the supplied statement and evidence exactly once in the response field",()=>{
 for(let i=0;i<19;i++){
  const t=table(i,["Subject","Specific recorded decision","Record 4"]);
  assert.equal(t.columns.length,t.rows[0].length);
  assert.equal(t.rows[0].filter(x=>x==="Specific recorded decision").length,1);
  assert.equal(t.source,"Record 4");
 }
});
test("missing data cannot create a vehicle option, component selection or approval",()=>{
 for(let i=0;i<19;i++)assert.doesNotMatch(table(i,[]).rows.flat().join(" "),/selected|approved|TCU|RFID|CAN|monitoring/i);
 assert.deepEqual(table(12,["Vehicle","Monitoring excluded","R1"]).rows,[["Vehicle","Not recorded","Not recorded","Monitoring excluded"]]);
 assert.equal(table(9,[]).columns[3],"Reason it exists");
 assert.equal(table(8,[]).columns[2],"Why the architecture demands it");
});
test("legacy SAR groups preserve each Master ID, note and trailing limitation",()=>{
 const statement="INT-0022 \u00b7 Position: GNSS. Note: see INT-0047. INT-0047 \u00b7 Rated: 12 V DC. AIS140-A3-TRAILER-ID \u00b7 Trailer: synthetic. Hardware choice open.";
 for(const i of [6,13]){
  const t=table(i,["Overview",statement,"Rev 1"]);
  assert.equal(t.rows.length,3);
  assert.equal(t.rows.map(row=>row[0]+": "+row[i===6?1:3]).join(" "),statement);
  assert.equal(table(i,["Overview","Preamble "+statement,"Rev 1"]).rows.length,1);
 }
});
