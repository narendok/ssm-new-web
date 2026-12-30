const test=require("node:test");
const assert=require("node:assert/strict");
const {linkedVerificationCases:link}=require("../src/lib/linked-verification-cases.ts");
const baseline={sheetId:"s",sourceRecordId:"r",projectRecordId:"p",revision:1,version:129,scope:"Client"};
const prs={templateType:"TECH-PRS",projectRecordId:"p",requirementBaseline:baseline,sections:[]};
const rows=["A3-GNSS-01 \u00b7 INT-0022 \u00b7 Position","A3-GNSS-02 \u00b7 INT-0022 \u00b7 Position","INT-0047 \u00b7 Voltage","A3-RFID-01 \u00b7 AIS140-A3-TRAILER-ID \u00b7 Tag","INT-00220 \u00b7 Invalid","Comment about INT-0022"].map(x=>[x,"Target: approved","INT-0099"]);
const dvp={...prs,templateType:"DVP-PLAN",sections:[{title:"Requirement-to-test planning matrix",rows},{title:"Notes",rows}]};
test("multiple cases and an undefined method stay with their exact parameter",()=>{
 const m=link(prs,dvp);
 assert.deepEqual([...m.keys()],["INT-0022","INT-0047","AIS140-A3-TRAILER-ID"]);
 assert.deepEqual(m.get("INT-0022"),rows.slice(0,2));
 assert.deepEqual(m.get("INT-0047"),[rows[2]]);
});
test("reject mismatches between projected metadata and loaded snapshots",()=>{
 for(const [field,value] of Object.entries(baseline)){
  assert.equal(link(prs,{...dvp,requirementBaseline:{...baseline,[field]:typeof value==="number"?value+1:"other"}}),undefined);
 }
 assert.equal(link(prs,{...dvp,projectRecordId:"other"}),undefined);
 assert.equal(link(prs,prs),undefined);
 assert.equal(link(prs,undefined),undefined);
});
const {prsTraceMatrix}=require("../src/lib/prs-trace-matrix.ts");
test("trial links proposed cases by exact baseline, target and ID",()=>{
 const ledger={title:"Locked targets / AI off",rows:[["INT-0047 - Voltage","12 V"],["AIS140-A3-TRAILER-ID - Tag","5 minutes"]]};
 const spec={title:"Product requirements",rows:[["INT-0047","Nominal 12 V"],["AIS140-A3-TRAILER-ID","Read every 5 minutes"]]};
 const checks={title:"Proposed checks / no results",rows:[["AIS140-A3-TRAILER-ID","Replay Target: 5 minutes | Retain: trace"],["INT-0047","Review Target: 12 V | Retain: supply diagram"]]};
 const p={...prs,sections:[ledger,spec]},d={...dvp,sections:[ledger,checks]};
 assert.equal(prsTraceMatrix(p.templateType,spec,p.sections).rows.length,2);
 assert.equal(link(p,d).size,2);
 const {verificationSummary}=require("../src/lib/linked-verification-cases.ts");
 assert.match(verificationSummary(p,link(p,d)),/^2\/2 locked targets with proposed checks · no test results$/);
 const partial=link(p,{...d,sections:[ledger,{...checks,rows:checks.rows.slice(0,1)},...dvp.sections]});
 assert.match(verificationSummary(p,partial),/^1\/2 .*Missing checks for INT-0047$/);
 assert.equal(verificationSummary(prs,new Map()),"No matching DVP checks");
 assert.equal(link(p,{...d,sections:[ledger,{...checks,rows:[["INT-0047","Review Target: 12 V | Retain: trace | Retain: extra"]]}]}),undefined);
 assert.match(link(p,d).get("INT-0047")[0][1],/supply diagram/);
 assert.equal(link(p,{...d,sections:[ledger,{...checks,rows:[["INT-0047","Review Target: 24 V | Retain: trace"]]}]}),undefined);
 assert.equal(link(p,{...d,sections:[{...ledger,rows:ledger.rows.slice(1)},checks]}),undefined);
 assert.equal(prsTraceMatrix(p.templateType,{...spec,rows:[spec.rows[0],spec.rows[0]]},p.sections),undefined);
});
test("linked checks include only the selected revision's exact per-ID proposal",()=>{
 const ledger={title:"Locked targets / AI off",rows:[["INT-0238 - Reporting","60 s"]]};
 const checks={title:"Proposed checks / no results",rows:[["INT-0238","Measure Target: 60 s | Retain: log"]]};
 const resolve=(...paragraphs)=>link({...prs,sections:[ledger]},{...dvp,sections:[{title:"AI-assisted engineering narrative",paragraphs},ledger,checks]});
 const line="Reporting — QA tolerance open for 60 s [INT-0238]";
 assert.match(resolve(line).get("INT-0238")[0][1],/Proposed only.*Saved DVP proposal.*QA tolerance open/s);
 for(const bad of [[line,line],[],["Broken"],[line.replace("0238","0239")],[line.replace("0238","0238, INT-0239")]])assert.equal(resolve(...bad),undefined);
});
