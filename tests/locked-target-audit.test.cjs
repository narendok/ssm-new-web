const {test}=require("node:test");
const assert=require("node:assert/strict");
const {auditLockedTargets}=require("../src/lib/locked-target-audit.ts");
test("a frozen ledger preserves custom IDs, signs, units and membership",()=>{
  const facts=[{id:"INT-0275",value:"-10 °C"},{id:"TRAILER",value:"5 minutes"}];
  const [a,b]=facts.map(f=>[f.id+" - field",f.value]);
  const check=rows=>auditLockedTargets(facts,[{title:"Locked targets / AI off",rows}]);
  assert.equal(check([b,a]),2);
  for(const rows of [[a],[a,a],[a,b,b],[a,[b[0],"5 s"]],[[a[0],"10 °C"],b],[b,a,["new","1"]]])
    assert.throws(()=>check(rows));
});
