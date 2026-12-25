const {test}=require("node:test");
const assert=require("node:assert/strict");
const {auditLockedTargets}=require("../src/lib/locked-target-audit.ts");
const {auditVariant}=require("../src/lib/locked-target-audit.ts");
test("reporting changes independently of tag capture and excluded events",()=>{
  const before=[{id:"report",value:"60 s"},{id:"tag",value:"5 minutes"},{id:"sos",value:"simulated"}];
  const changes=new Map([["report","90 s"],["sos",null]]);
  const after=[before[1],{id:"report",value:"90 s"}];
  assert.equal(auditVariant(before,after,changes),1);
  for(const bad of [before,after.concat(before[2]),[after[1],after[1]],[before[0],before[1]],[after[1],{id:"tag",value:"90 s"}]])
    assert.throws(()=>auditVariant(before,bad,changes));
  assert.equal(before[0].value,"60 s");
});
test("a frozen ledger preserves custom IDs, signs, units and membership",()=>{
  const facts=[{id:"INT-0275",value:"-10 °C"},{id:"TRAILER",value:"5 minutes"}];
  const [a,b]=facts.map(f=>[f.id+" - field",f.value]);
  const check=rows=>auditLockedTargets(facts,[{title:"Locked targets / AI off",rows}]);
  assert.equal(check([b,a]),2);
  for(const rows of [[a],[a,a],[a,b,b],[a,[b[0],"5 s"]],[[a[0],"10 °C"],b],[b,a,["new","1"]]])
    assert.throws(()=>check(rows));
});
