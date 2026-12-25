const test=require("node:test"),assert=require("node:assert/strict");
const {structuredScope}=require("../src/lib/structured-scope.ts");
const {normalizeGuidedMasterSelections}=require("../src/lib/guided-requirement-bridge.ts");
test("one explicit target per ID, no implicit answers or conflicting lines",()=>{
 const rows=structuredScope("INT-0013 = sample\nINT-0047 = 12 V\nINT-0047 = 24 V\nINT-0047 = 12 V\nINT-0001 = \nExample INT-0002 = 20\nAIS140-A3-TRAILER-ID = test");
 assert.deepEqual(rows,{"INT-0013":"sample","AIS140-A3-TRAILER-ID":"test"});
 assert.equal(normalizeGuidedMasterSelections(rows,new Set(["INT-0013"])).length,1);
 assert.equal(normalizeGuidedMasterSelections(rows,new Set(Object.keys(rows))).length,2);
});
