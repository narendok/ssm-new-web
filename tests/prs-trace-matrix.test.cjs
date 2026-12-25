const test=require("node:test");
const assert=require("node:assert/strict");
const {prsTraceMatrix}=require("../src/lib/prs-trace-matrix.ts");
const section={title:"15 Requirement Traceability Matrix",rows:[
 ["INT-0047 \u00b7 Nominal voltage","Applicable \u00b7 24 V","Approved Rev 1 v129 \u00b7 Amendment 3 PDF clause 3.1.1.15"],
 ["INT-0001 \u00b7 Other","Excluded by approved applicability decision","SOR clause 2.1"]
]};
test("matrix cites explicit source and matching section without implying execution",()=>{
 const matrix=prsTraceMatrix("TECH-PRS",section,[{title:"5 Electrical",rows:[["5.1 Power","", "INT-0047 \u00b7 Approved"]]},section]);
 assert.deepEqual(matrix.rows[0].slice(2,4),["3.1.1.15","5.1"]);
 assert.match(matrix.rows[0][1],/24 V/);
 assert.match(matrix.rows[0][4],/^Check DVP by ID/);
 assert.deepEqual(matrix.rows[1].slice(2,4),["Not cited","Not linked"]);
 assert.match(matrix.rows[1][4],/^Excluded/);
});
test("unrecognized manual data stays in original layout",()=>{
 assert.equal(prsTraceMatrix("ARCH",section,[]),undefined);
 assert.equal(prsTraceMatrix("PRS",{...section,rows:[["additional","data","note","retain"]]},[]),undefined);
});
