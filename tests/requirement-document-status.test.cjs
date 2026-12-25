const test = require("node:test");
const assert = require("node:assert/strict");
const {requirementDocumentStatus: status} = require("../src/lib/requirement-document-status.ts");
const sheet = {id:"s",project_record_id:"p",scope:"Client",revision:3,status:"Draft"};
const approval = {sheet_id:"s",action:"approve",revision:1,details:{projectId:"p",scope:"Client"}};
test("only the latest earlier approval on this source counts",()=>{
  assert.match(status(sheet,[{...approval,revision:2},approval]),/Last recorded approval . Rev 2/);
  for(const change of [{sheet_id:"x"},{action:"save"},{revision:3},{revision:4},{details:{...approval.details,scope:"Internal"}},{details:{...approval.details,projectId:"other"}}]){
    assert.doesNotMatch(status(sheet,[{...approval,...change}]),/Last recorded/);
  }
});
test("no history cannot imply approval and no project cannot open Vault",()=>{
  assert.match(status(sheet,[]),/unapproved/);
  assert.equal(status({...sheet,project_record_id:null},[]),undefined);
  assert.match(status({...sheet,status:"Approved"},[approval]),/^Frozen Rev 3/);
});
