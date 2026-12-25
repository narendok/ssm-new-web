const test=require("node:test"),assert=require("node:assert/strict");
const {editableNarrative}=require("../src/lib/editable-narrative.ts");
const {manualTitle,narrativeTitle,numberedSectionTitle}=require("../src/lib/document-section-heading.ts");
const facts=[{id:"INT-0047",label:"What is the nominal voltage?",value:"12 V"},{id:"INT-0022",label:"Is GNSS required?",value:"Yes"}];
test("manual PRS uses parameter titles and does not turn a nominal value into an operating range",()=>{
 const items=editableNarrative(undefined,facts,"TECH-PRS");
 assert.equal(items[0].text,"The nominal supply voltage is 12 V.");
 assert.doesNotMatch(JSON.stringify(items),/\?|operating range/);
 assert.deepEqual(items.map(x=>x.ids),[["INT-0047"],["INT-0022"]]);
 assert.equal(numberedSectionTitle("Basis",1,manualTitle),"1.0 Basis");
});
test("manual and AI edits retain headings, multiline DVP tests and citation IDs",()=>{
 const items=editableNarrative(undefined,facts,"DVP-PLAN");
 for(const item of items)assert.match(item.text,/^Stimulus — .*\nExpected — .*\nEvidence — /);
 const paragraphs=items.map(i=>i.heading+" — "+i.text+" ["+i.ids.join(", ")+"]");
 for(const title of [manualTitle,narrativeTitle])assert.deepEqual(editableNarrative({title,paragraphs},facts,"DVP-PLAN"),items);
 assert.throws(()=>editableNarrative({title:manualTitle,paragraphs:["uncited"]},facts,"DVP-PLAN"));
});
