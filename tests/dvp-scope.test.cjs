const test = require("node:test");
const assert=require("node:assert/strict");
const {buildLifecycleIntakeSections}=require("../src/lib/lifecycle-intake-drafts.ts");
function plan(status,gnss,trailer,required=true){
 const params=[{id:"a",label:"INT-0022 \u00b7 GNSS"}];
 if(trailer)params.push({id:"b",label:"AIS140-A3-TRAILER-ID \u00b7 Tag"});
 const sheet={id:"s",project_record_id:"p",status,revision:1,version:1,custom_parameters:params,
  parameter_values:{a:{required:true,finalValue:gnss},b:{required,finalValue:trailer}}};
 return JSON.stringify(buildLifecycleIntakeSections("DVP-PLAN",sheet,[{id:"INT-0022",name:"GNSS"}]));
}
test("unrelated, excluded and unapproved projects never inherit A3 fixtures",()=>{
 for(const p of [plan("Approved","Yes"),plan("Draft","Yes","Applicable"),plan("Approved","Yes","Yes",false),plan("Approved","No","Applicable")]){
   assert.doesNotMatch(p,/A3-GNSS-|A3-RFID-/);
 }
});
test("the five-minute fixture requires a matching locked reporting target",()=>{
 const other=plan("Approved","Yes","Read and store every 15 minutes. Forward on request.");
 assert.match(other,/A3-GNSS-01/);
 assert.doesNotMatch(other,/A3-RFID-|five-minute/);
 const matching=plan("Approved","Yes","Read and store every 5 minutes. Forward at configured intervals or on request.");
 assert.match(matching,/A3-RFID-01/);
});
