const {test}=require("node:test"),assert=require("node:assert/strict");
const {variantApplicabilityRows:rows}=require("../src/lib/variant-applicability.ts");
test("variant stays within this saved draft and recognizes both separators",()=>{
 const setup={title:"EOL Setup",rows:[["INT-0013 · Variant","A","Rev 1"]]};
 const locked={title:"Locked targets / AI off",rows:[["INT-0013 - Variant","B"],["INT-00130 - Other","C"]]};
 assert.deepEqual(rows([setup]),setup.rows);
 assert.deepEqual(rows([locked]),[["INT-0013 - Variant","B","Locked targets / AI off"]]);
 assert.match(rows([locked,setup])[0][1],/Conflicting/);
 assert.deepEqual(rows([{...locked,title:"Unrelated"}]),[]);
});
