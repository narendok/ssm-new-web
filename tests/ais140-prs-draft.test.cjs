const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildAIS140PrsDraft } = require("../src/lib/ais140-prs-draft.ts");
const { mappedLockedRequirementCount } = require("../src/lib/hardware-draft-summary.ts");

function approvedAIS140Sheet() {
  return {
    id: "sheet-1",
    source_record_id: "sor-1",
    project_record_id: "project-1",
    revision: 1,
    version: 129,
    status: "Approved",
    source_record: { reference: "SOR-TEST-A140-01" },
    custom_parameters: [
      { id: "INT-0022", label: "INT-0022 · Is GNSS/location function required?", required: true },
      { id: "INT-0026", label: "INT-0026 · Is vehicle/asset monitoring required?", required: true },
      { id: "INT-0047", label: "INT-0047 · What is the nominal voltage?", required: true },
      { id: "AIS140-A3-TRAILER-ID", label: "AIS140-A3-TRAILER-ID · Trailer RFID identification", required: true },
    ],
    parameter_values: {
      "INT-0022": { required: true, finalValue: "Yes", input: "GNSS output format and acceptance limits pending Firmware and QA review", source: "SOR Rev 01 lines 11–13" },
      "INT-0026": { required: true, finalValue: "Yes", input: "Required for tractor and trailer identification scenario", source: "SOR Rev 01 lines 16–19" },
      "INT-0047": { required: true, finalValue: "12 V", input: "Synthetic vehicle profile", source: "Amendment 3 PDF page 4 clause 3.1.1.15 · SOR Rev 01 lines 22–26" },
      "AIS140-A3-TRAILER-ID": { required: true, finalValue: "Synthetic TEST · IS 16722:2018 passive trailer tag. Read and store every 5 minutes. Forward to simulated backend at configured intervals or on request.", input: "Trailer RFID identification in scope; absent, changed and unreadable tag behavior pending criteria review", source: "Amendment 3 PDF pages 1 and 4, clauses 3.1.1.27–28 · SOR Rev 01 lines 28–33" },
    },
  };
}

test("AIS140 PRS follows reference section order and composes frozen selected values with traceability", () => {
  const draft = buildAIS140PrsDraft(approvedAIS140Sheet());
  assert.ok(draft);
  assert.equal(draft.sections.length, 15);
  assert.match(draft.sections[4].rows[0][1], /nominal voltage.*12 V/i);
  assert.match(draft.sections[4].rows[0][1], /^Nominal voltage: 12 V\./);
  assert.match(draft.sections[5].rows[0][1], /^GNSS\/location function is required for this synthetic tracker scope\./);
  assert.doesNotMatch(JSON.stringify(draft.sections), /What is the nominal voltage|Is GNSS\/location function required/i);
  assert.match(draft.sections[5].rows[2][1], /every 5 minutes/i);
  assert.doesNotMatch(draft.sections[5].rows[2][1], /request\.\./i);
  assert.match(draft.sections[1].rows[0][1], /SHA-256 f9197770a201e305e76a08235bdcfb2954a2dc6c0ee120a7a123ebba2f5fb5e7/i);
  assert.match(draft.sections[1].rows[1][1], /candidate.*not the selected project configuration.*TCU-EG-03.*BOT V3\.3\.5.*AIS-01-09102026-1/i);
  assert.match(draft.sections[14].rows[2][0], /^INT-0047 · /);
  assert.equal(mappedLockedRequirementCount(draft.sections, true), 3);
  assert.match(draft.sections[14].rows[2][2], /Amendment 3 PDF page 4 clause 3\.1\.1\.15/);
  assert.ok(draft.missingFields.includes("Operating range, transient limits and power budget"));
  assert.ok(draft.missingFields.includes("DVP&R methods, acceptance criteria and evidence"));
  assert.doesNotMatch(JSON.stringify(draft.sections), /pending/i);
  assert.match(JSON.stringify(draft.sections), /TCU-03 source documents/);
  assert.doesNotMatch(draft.sections[1].rows[1][1], /TCU-EG-03[^.]*approved project configuration/i);
});

test("AIS140 PRS is unavailable before baseline approval or without the AIS140 Amendment 3 requirement", () => {
  const sheet = approvedAIS140Sheet();
  assert.equal(buildAIS140PrsDraft({ ...sheet, status: "Draft" }), undefined);
  assert.equal(buildAIS140PrsDraft({ ...sheet, custom_parameters: sheet.custom_parameters.slice(0, 3) }), undefined);
});
