const {test} = require("node:test");
const assert = require("node:assert/strict");
const {checkProposal, refinementInput} = require("../src/lib/ais140-refinement.ts");

const facts = [{id:"INT-0047",label:"Nominal voltage",value:"12 V"}];
test("matrix cases reuse one approved target without importing test fixtures",()=>{
  const projectRecordId="c2d1d6ae-5452-4b46-8907-7ec6993c60c0";
  const rows=["01","02"].map(n=>["A3-GNSS-"+n+" · INT-0022 · GNSS","Target: Approved · Yes\nOwner: QA · Fixture: simulation"]);
  rows.push(["INT-0026 · Asset","Target: No final target recorded in the approved baseline"]);
  const draft={projectRecordId,templateType:"DVP-PLAN",releaseStatus:"Unissued",
    requirementBaseline:{revision:1,version:129,projectRecordId,sheetId:"778467a3-571c-4893-960b-a58aaeb30d77"},
    sections:[{title:"Requirement-to-test planning matrix · not executed",rows}]};
  assert.deepEqual(refinementInput(draft).facts,[{id:"INT-0022",label:"GNSS",value:"Yes"}]);
  rows[1][1]="Target: Approved · No";
  assert.equal(refinementInput(draft),undefined);
});

test("linked narrative retains chapter numbering and editable Word paragraphs",()=>{
  const {numberedSectionTitle,narrativeTitle}=require("../src/lib/document-section-heading.ts");
  const {restoreDocumentDraftSnapshot}=require("../src/lib/document-draft.ts");
  const {buildDraftDocx}=require("../src/lib/document-draft-docx.ts");
  const {unzipSync,strFromU8}=require("fflate");
  assert.equal(numberedSectionTitle("1 Purpose and Scope",1,narrativeTitle),"1.0 Purpose and Scope");
  for(const templateType of ["TECH-PRS","DVP-PLAN","ARCH"]){
    const draft=restoreDocumentDraftSnapshot({templateType,templateVersion:"test",releaseStatus:"Unissued",
      sections:[{title:narrativeTitle,paragraphs:["Reviewed text\nEvidence — trace [INT-0022]"],rows:[]}],missingFields:[]});
    const bytes=buildDraftDocx({documentId:"TEST",title:"Draft",revision:"01"},draft,
      {companyName:"TEST",techCenter:"",plantLocation:"",confidentialityNotice:"",complianceFooter:""});
    const xml=strFromU8(unzipSync(bytes)["word/document.xml"]);
    assert.match(xml,/Reviewed text/);
    assert.match(xml,/Evidence — trace \[INT-0022\]/);
  }
});
const suggestion = text => [{heading:"Supply range", text, ids:["INT-0047"]}];

test("AI suggestions preserve locked units, reject uncited values and release claims", ()=>{
  const valid = suggestion("Use the nominal 12 V reference.");
  assert.deepEqual(checkProposal(valid, facts),valid);
  assert.doesNotThrow(()=>checkProposal(suggestion("INT-0047 specifies 12 V."),facts));
  assert.throws(()=>checkProposal(suggestion("INT-0099 specifies 12 V."),facts));
  for(const text of ["Use 12 V or 24 V inputs.", "The nominal voltage is unknown.",
    "The device passed at 12 V.", "Apply 12 V per Rev 0.1."]) {
    assert.throws(()=>checkProposal(suggestion(text),facts));
  }
  assert.throws(()=>checkProposal(valid,[...facts,{...facts[0],id:"INT-0026"}]));
  assert.throws(()=>checkProposal([{...valid[0],ids:["unknown"]}], facts));
});

test("the pilot filters exclusions and refuses a different sheet version or project", ()=>{
  const projectRecordId="6e46c55e-1562-4b7c-a4b3-62f0ed061a91";
  const draft = {projectRecordId, templateType:"DVP-PLAN", releaseStatus:"Unissued",
    requirementBaseline:{revision:1,version:87,projectRecordId,sheetId:"cd309f30-66a9-4c78-a9b6-1f19829ed270"},
    sections:[{title:"Requirement-to-test planning inputs", rows:[
      ["INT-0219 · API","Approved · Read-only","Private source"],
      ["INT-0228 · Dashboard","Not applicable · Reused"],
    ]}]};
  assert.deepEqual(refinementInput(draft).facts,[{id:"INT-0219",label:"API",value:"Read-only"}]);
  assert.equal(refinementInput({...draft, projectRecordId:"another"}),undefined);
  assert.equal(refinementInput({...draft, releaseStatus:"Released"}),undefined);
  draft.requirementBaseline.version++;
  assert.equal(refinementInput(draft),undefined);
});
test("reject signed substitutions and engineering unit changes",()=>{
  for (const value of ["−12 V","- 12 V","±12 V","112 V","12 mV","12 MV","12 V and -12 V"]) {
    assert.throws(()=>checkProposal(suggestion("Specify a supply of "+value+"."), facts));
  }
  assert.doesNotThrow(()=>checkProposal(suggestion("Specify a supply of 12V."),facts));
});
test("functional drafts minimize input without resurrecting removed functions",()=>{
  const {applicableDraftFacts}=require("../src/lib/ais140-refinement.ts");
  const rows=["INT-0047","INT-0238","AIS140-A3-TRAILER-ID"].map(id=>({id}));
  assert.deepEqual(applicableDraftFacts("BOM",rows),[rows[0],rows[2]]);
  assert.deepEqual(applicableDraftFacts("DVP-PLAN",rows),rows);
  assert.throws(()=>checkProposal([{heading:"Event",text:"Record the SOS panic button burst.",ids:["INT-0238"]}],[{id:"INT-0238",label:"Interval",value:"Yes"}]),/outside/);
});
test("reject reversed passive trailer tag direction but allow tracker reads",()=>{
 const id="AIS140-A3-TRAILER-ID";
 const validate=text=>checkProposal([{heading:"Trailer identification",text,ids:[id]}],[{id,label:"Trailer identification",value:"Passive trailer tag"}],"HSI");
 assert.throws(()=>validate("The passive trailer tag that reads and stores data."),/tracker reads/);
 assert.throws(()=>validate("The tag shall read the identifier."),/tracker reads/);
 validate("The tracker shall read the passive trailer tag and store the identifier.");
});
test("DVP refinement preserves model-authored method, expected result and evidence",()=>{
 const {mapVerificationCases}=require("../src/lib/propose-narrative.server.ts");
 const locked=[{id:"INT-0047",label:"Nominal voltage",value:"12 V"}];
 const cases=[{heading:"Supply path",ids:["INT-0047"],
  text:"Inspect the cited schematic and identify the nominal supply node before any measurement.",
  expected:"The recorded nominal input is 12 V; operating limits remain open for Hardware review.",
  evidence:"Retain the schematic revision and annotated test-point proposal; no measurement is recorded."}];
 const mapped=mapVerificationCases(cases,locked);
 assert.match(mapped[0].text,/Inspect the cited schematic/);
  assert.match(mapped[0].text,/The nominal supply is 12 V\. Operating limits cannot be inferred/);
 assert.match(mapped[0].text,/no measurement is recorded/);
  assert.doesNotMatch(mapped[0].text,/24 V/);
  assert.doesNotMatch(mapped[0].text,/The recorded nominal input/);
 assert.throws(()=>mapVerificationCases([],locked),/one separate case/);
  const withUnsafeExpected=mapVerificationCases([{...cases[0],expected:"Voltage limit verified."}],locked);
  assert.doesNotMatch(withUnsafeExpected[0].text,/Voltage limit verified/);
  assert.throws(()=>mapVerificationCases([{...cases[0],text:"Verify read-only access for nominal voltage."}],locked),/outside this requirement/);
  assert.doesNotThrow(()=>mapVerificationCases([{...cases[0],expected:"Voltage limit verified."}],locked));
});
test("DVP requires specific traceable expectations for Yes, reporting and passive tag inputs",()=>{
 const {mapVerificationCases}=require("../src/lib/propose-narrative.server.ts");
 const check=(id,label,value,expected)=>mapVerificationCases([{heading:label,ids:[id],text:"Review the selected controlled input.",expected,evidence:"Retain the source-linked review record; no execution result."}], [{id,label,value}]);
 assert.doesNotThrow(()=>check("INT-0017","Electrical scope","Yes","The scope matrix includes the electrical and electronic functions."));
  const scope=check("INT-0017","Electrical scope","Yes","Electrical scope awaits QA review.");
  assert.match(scope[0].text,/scope matrix includes/);
  assert.doesNotMatch(scope[0].text,/awaits QA review/);
 assert.doesNotThrow(()=>check("INT-0238","Reporting interval","60 s","Compare timestamps to 60 s; tolerance and acceptance criteria remain open for QA."));
 assert.doesNotThrow(()=>check("INT-0238","Reporting interval","60 s","Reporting periodicity awaits QA review."));
 assert.doesNotThrow(()=>check("AIS140-A3-TRAILER-ID","Trailer RFID","IS 16722:2018 passive trailer tag. Read and store every 5 minutes. Forward at configured intervals or on request.","Read and store at 5 minutes per IS 16722:2018; forwarding follows configured intervals or on request."));
  const tag=check("AIS140-A3-TRAILER-ID","Trailer RFID","IS 16722:2018 passive trailer tag. Read and store every 5 minutes. Forward at configured intervals or on request.","Read/store cadence and periodic reporting are both every 60 s.");
  assert.match(tag[0].text,/Read and store every 5 minutes/);
  assert.doesNotMatch(tag[0].text,/every 60 s/);
});
