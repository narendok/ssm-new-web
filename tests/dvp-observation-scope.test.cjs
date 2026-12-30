const test=require("node:test"),assert=require("node:assert/strict");
const {editableNarrative}=require("../src/lib/editable-narrative.ts");
const {checkProposal}=require("../src/lib/ais140-refinement.ts");
const {proposedObservation}=require("../src/lib/verification-observations.ts");
const cases=[
 ["INT-0013","Synthetic tractor and trailer tracker","paired trip"],
 ["INT-0020","Yes, simulated receiver only. No new Fleet App","destination list"],
 ["INT-0139","Cellular packet data","tagged test message"],
 ["INT-0140","LTE, no fallback in simulator","disable that bearer"],
 ["INT-0141","India","active region"],
 ["INT-0144","Removable SIM for bench prototype","power disconnected"]
];
for(const [id,value,action] of cases)test(id+" has an observable check and preserves scope",()=>{
 const fact={id,value,label:id+" · Verification target"};
 const method=proposedObservation(id,value);
 assert.ok(method.action.includes(action));
 assert.ok(method.expected.includes(value));
 assert.ok(method.evidence.length>10);
 assert.equal(proposedObservation(id,"TBD"),undefined);
 const result=checkProposal(editableNarrative(undefined,[fact],"DVP-PLAN"),[fact],"DVP-PLAN");
 assert.ok(result[0].text.includes(method.evidence));
});
