const {test}=require("node:test"),assert=require("node:assert/strict");
const {evidenceItem,matchEvidence}=require("../src/lib/evidence-actions.ts");
test("kickoff gaps suggest distinct reviewers without changing explicit routing",()=>{
 const auth=evidenceItem("Sponsor authorization")
 assert.ok(matchEvidence(auth,"Project sponsor","charter revision"))
 assert.ok(matchEvidence(evidenceItem("Formal kickoff record"),"HR","attendees"))
 const dates=evidenceItem("Confirmed lead times and committed dates")
 for(const team of ["Sales","Purchasing"])assert.ok(matchEvidence(dates,team,"supplier"))
 assert.equal(evidenceItem("Formal kickoff record · Review with Systems").owner,"Systems")
 assert.equal(evidenceItem("Sponsor authorization for an unrelated release").owner,"Unassigned")
})
test("existing reviewer assignments take precedence and support combined filters",()=>{
 const item=evidenceItem("Watchdog window · Review with EHW / FW");
 assert.ok(matchEvidence(item,"FW","recovery"));
 assert.ok(matchEvidence(item,"EHW"," WATCHDOG "));
 assert.ok(!matchEvidence(item,"QA","watchdog"));
 assert.equal(evidenceItem("Firmware build · Review with QA").owner,"QA");
 assert.equal(evidenceItem("Unknown").owner,"Unassigned");
});
test("reference voltages do not establish selected input limits",()=>{
 const item=evidenceItem("12 V / 24 V operating range, transient and environmental limits");
 assert.doesNotMatch(item.label,/24 V/);
 assert.match(item.action,/Nominal voltage/);
 assert.match(item.raw,/24 V/);
});
test("HSI reviews identify supporting records",()=>{
 for(const [name,pattern] of [["analog input scaling",/Vref/],["DFMEA fail-safe defaults",/brownout/],["programming and debug interface",/jumpers/],["communication matrix",/transceiver/],["indicator behaviour",/timing/]]){
 const item=evidenceItem("Reviewed "+name);
 assert.match(item.action,pattern);
 assert.ok(item.reviewers.includes("FW"));
 }
});
