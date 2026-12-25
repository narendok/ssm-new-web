const {test}=require("node:test");
const assert=require("node:assert/strict");
const {assertPlanningClaims:check}=require("../src/lib/planning-claims.ts");
const input=[{id:"INT-0047",label:"Nominal supply",value:"12 V"}];
test("numeric matches cannot supply missing test verdicts, operating limits or clauses",()=>{
 for(const text of ["Test result: PASS","Verdict = FAIL","Customer approved this unit","12 V maximum","12 V is the minimum","Maximum operating voltage: 12 V","per clause 12","§12"])
   assert.throws(()=>check(text,input),undefined,text);
 for(const text of ["Nominal supply 12 V. Operating limits need confirmation.","Record pass or fail after testing.","Test result: pending"])
   assert.doesNotThrow(()=>check(text,input));
 assert.doesNotThrow(()=>check("See clause 12",[{...input[0],label:"Clause 12"}]));
});
