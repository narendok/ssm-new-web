const {test}=require("node:test");
const assert=require("node:assert/strict");
const {assertPlanningClaims:check}=require("../src/lib/planning-claims.ts");
const input=[{id:"INT-0047",label:"Nominal supply",value:"12 V"}];
test("ingress targets do not establish performance",()=>{
 const ip=[{id:"INT-0283",label:"Ingress protection",value:"IP54"}];
 for(const claim of ["meeting an IP Rating of IP54","maintaining a required IP54","IP54 verified","enclosure meets IP54"])
   assert.throws(()=>check(claim,ip),/Ingress performance/);
 for(const proposed of ["The enclosure must target IP54.","Check the IP54 rating against the procedure.","IP54 is unverified."])
   assert.doesNotThrow(()=>check(proposed,ip));
});
test("numeric matches cannot supply missing test verdicts, operating limits or clauses",()=>{
 for(const text of ["Test result: PASS","Verdict = FAIL","Customer approved this unit","12 V maximum","12 V is the minimum","Maximum operating voltage: 12 V","per clause 12","§12"])
   assert.throws(()=>check(text,input),undefined,text);
 for(const text of ["Nominal supply 12 V. Operating limits need confirmation.","Record pass or fail after testing.","Test result: pending"])
   assert.doesNotThrow(()=>check(text,input));
 assert.doesNotThrow(()=>check("See clause 12",[{...input[0],label:"Clause 12"}]));
});
test("preserve original units for prompts and normalize only for numeric comparisons",()=>{
 const {engineeringNumbers}=require("../src/lib/engineering-numbers.ts");
 const text="12 V, -10 °C, 60 s, 5 minutes";
 assert.deepEqual(engineeringNumbers(text,true),["12 V","-10 °C","60 s","5 minutes"]);
 assert.deepEqual(engineeringNumbers(text),["12V","-10°C","60s","5minutes"]);
});
