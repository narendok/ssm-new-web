const test=require("node:test"),assert=require("node:assert/strict");
const {buildSpecificationDeck}=require("../src/lib/specification-deck.ts");
const source={name:"outline.pptx",expected:"1".repeat(64),observed:"1".repeat(64)};
const sheet={project_record_id:"A",id:"s",scope:"Client",revision:1,version:5,status:"Approved",
custom_parameters:[{id:"a",label:"INT-0047 · Nominal"},{id:"b",label:"INT-0026 · Monitoring"},{id:"c",label:"x · scope"}],
parameter_values:{a:{required:true,finalValue:"12 V",source:"SOR p2"},b:{required:false,finalValue:"excluded",source:"unused"},c:{required:true,finalValue:"unsupported",source:""}}};
test("ten-slide outline excludes unselected and unsupported claims",()=>{
 const deck=buildSpecificationDeck(sheet,"A",source);
 assert.equal(deck.sections.length,10);
 assert.match(JSON.stringify(deck.sections[4]),/12 V.*SOR p2/);
 assert.doesNotMatch(JSON.stringify(deck),/unsupported|excluded|IP67|58V/);
 assert.ok(deck.missingFields.length>8);
});
test("never mix revisions, projects or an unchecked reference",()=>{
 assert.equal(buildSpecificationDeck(sheet,"B",source),undefined);
 assert.equal(buildSpecificationDeck({...sheet,status:"Draft"},"A",source),undefined);
 assert.equal(buildSpecificationDeck(sheet,"A",{...source,observed:"2".repeat(64)}),undefined);
});
