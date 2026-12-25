const test=require("node:test"),assert=require("node:assert/strict");
const {originalAvailability:check}=require("../src/lib/original-availability.ts");
test("storage lookup errors do not report pending uploads or expose errors",()=>{
 for(const result of [{data:null,error:null},{data:[{name:"a"}],error:new Error("private")}])
   assert.deepEqual(check("a",result),{checkFailed:true,originalAvailable:false});
});
test("only exact visible originals enable download after retry",()=>{
 assert.deepEqual(check("a",{data:[{name:"aa"}],error:null}),{checkFailed:false,originalAvailable:false});
 assert.deepEqual(check("a",{data:[{name:"a"}],error:null}),{checkFailed:false,originalAvailable:true});
});
