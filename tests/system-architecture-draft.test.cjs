const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildSystemArchitectureDraft } = require("../src/lib/system-architecture-draft.ts");

test("architecture draft uses approved values in traceable statements and keeps design gaps open", () => {
  const sheet = {
    id: "sheet-a",
    source_record_id: "sor-a",
    project_record_id: "project-a",
    revision: 1,
    version: 129,
    status: "Approved",
    source_record: { reference: "SOR-TEST-01" },
    custom_parameters: [
      { id: "INT-0047", label: "INT-0047 · What is the nominal voltage?", required: true },
      { id: "INT-0022", label: "INT-0022 · Is gnss/location function required?", required: true },
    ],
    parameter_values: {
      "INT-0047": { required: true, finalValue: "12 V", input: "Synthetic vehicle profile; operating range pending EHW review", source: "Shared TEST enquiry scope · provisional intake · controlled Amendment 3 source and applicability pending. EHW and QA review of operating limits is pending." },
      "INT-0022": { required: true, finalValue: "Yes", input: "Selected in synthetic TEST scope", source: "Synthetic TEST enquiry · selected requirement" },
    },
  };

  const draft = buildSystemArchitectureDraft(sheet);
  assert.match(draft.sections[0].rows[0][1], /Approved Rev 1, version 129/);
  assert.equal(draft.sections[1].rows[0][0], "INT-0047 · Nominal voltage");
  assert.match(draft.sections[1].rows[0][1], /Nominal voltage is 12 V\./);
  assert.doesNotMatch(draft.sections[1].rows[0][1], /What is the nominal voltage/);
  assert.equal(draft.sections[1].rows[1][0], "INT-0022 · GNSS\/location function");
  assert.match(draft.sections[1].rows[1][1], /GNSS\/location function is required in this sample/);
  assert.match(draft.sections[1].rows[0][1], /remains open for EHW technical review/);
  assert.doesNotMatch(draft.sections[1].rows[0][1], /pending/i);
  assert.match(draft.sections[1].rows[0][2], /historical intake note superseded/);
  assert.match(draft.sections[1].rows[0][2], /technical follow-up on operating limits remains open/);
  assert.doesNotMatch(draft.sections[1].rows[0][2], /pending/i);
  assert.match(draft.sections[1].rows[0][2], /controlled Amendment 3 source and applicability finalized in approved Rev 1 v129/);
  assert.ok(!draft.sections[0].rows[0][1].toLowerCase().includes("pending"));
  const systemContext = draft.sections.find(section => section.title === "System context flow");
  assert.ok(systemContext);
  assert.equal(systemContext.rows.length, 4);
  assert.match(systemContext.rows[0][1], /12 V DC nominal/);
  assert.match(systemContext.rows[2][1], /Synthetic TEST adapter only/);
  assert.match(systemContext.rows[2][2], /live endpoint/);
  assert.match(systemContext.rows[3][2], /No connection is drawn/);
  assert.doesNotMatch(JSON.stringify(systemContext), /requirements approval pending/i);
  const coverage = draft.sections.find(section => section.title === "AIS140 Rev A structure and project evidence");
  assert.ok(coverage);
  assert.equal(coverage.rows.length,16);
  assert.match(coverage.rows[4][1], /No live authority endpoint/);
  assert.match(coverage.rows[5][1], /candidate reference platform only/);
  assert.match(coverage.rows[13][1], /Not assessed/);
  assert.match(coverage.rows[15][1], /historical TCU-03 Rev A signature is not inherited/);
  assert.ok(draft.missingFields.includes("Selected PCB / board revision"));
  assert.ok(draft.missingFields.includes("External backend / Fleet App interface"));
  assert.ok(draft.missingFields.includes("Thermal, derating and reliability assessment"));
  assert.ok(draft.missingFields.includes("Fault supervision, diagnostics and degradation criteria"));
});

test("architecture draft does not imply requirements are approved without an approved sheet", () => {
  const draft = buildSystemArchitectureDraft({ status: "Draft", revision: 2 });
  assert.match(draft.sections[0].rows[0][1], /No approved project requirements baseline/);
  assert.deepEqual(draft.missingFields, ["Approved project requirements baseline"]);
});

test("architecture draft preserves catalogue IDs stored behind generated requirement UUIDs", async () => {
  const { mappedLockedRequirementCount } = await import("../src/lib/hardware-draft-summary.ts");
  const sheet = {
    id: "sheet-custom-id",
    source_record_id: "sor-custom-id",
    project_record_id: "project-custom-id",
    revision: 1,
    version: 129,
    status: "Approved",
    custom_parameters: [
      { id: "custom_4e112ead-7a2b-4fb3-a29d-8a4232fa7d4c", label: "INT-0022 · Is gnss/location function required?", required: true },
    ],
    parameter_values: {
      "custom_4e112ead-7a2b-4fb3-a29d-8a4232fa7d4c": { required: true, finalValue: "Yes", source: "Synthetic TEST SOR · Rev 01" },
    },
  };
  const draft = buildSystemArchitectureDraft(sheet);
  const rows = draft.sections.find(section => section.title === "Locked requirement design basis").rows;
  assert.equal(rows[0][0], "INT-0022 · GNSS/location function");
  assert.equal(mappedLockedRequirementCount(draft.sections, true), 1);
});

test("architecture flow remains editable content in the Word draft", async () => {
  const { buildDocumentDraft } = await import("../src/lib/document-draft.ts");
  const { buildDraftDocx } = await import("../src/lib/document-draft-docx.ts");
  const { unzipSync, strFromU8 } = require("fflate");
  const sheet = {
    id: "sheet-word",
    source_record_id: "sor-word",
    project_record_id: "project-word",
    revision: 1,
    version: 129,
    status: "Approved",
    custom_parameters: [],
    parameter_values: {},
  };
  const architecture = buildSystemArchitectureDraft(sheet);
  const baselineDraft = buildDocumentDraft("AIS140 architecture", "TEST", undefined, undefined, "ARCH");
  const draft = {
    ...baselineDraft,
    sections: architecture.sections,
    missingFields: architecture.missingFields,
    snapshot: { classification: "Internal TEST", source: undefined, requirementBaseline: { sheetId: sheet.id, sourceRecordId: sheet.source_record_id, projectRecordId: sheet.project_record_id, revision: 1, version: 129, scope: "Client" }, priorDraft: undefined },
  };
  const docx = buildDraftDocx({ documentId: "ARCH-TEST", title: "AIS140 Architecture", revision: "Rev 01", project: "TEST", stage: "G0_02" }, draft, { companyName: "TEST", logoBadge: "", confidentialityNotice: "Internal", complianceFooter: "" });
  const xml = strFromU8(unzipSync(docx)["word/document.xml"]);
  assert.match(xml, /System context flow/i);
  assert.match(xml, /AIS140 statutory server/);
  assert.match(xml, /Fleet App \(optional reuse boundary\)/);
  assert.match(xml, /No live endpoint/);
});
