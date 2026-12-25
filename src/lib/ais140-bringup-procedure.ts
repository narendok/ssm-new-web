import type { DocumentContentSection } from "./document-draft";
import type { InputSheet } from "./project-inputs";
import { hardwareDraftParameterLabel, normalizeFrozenRequirementSourceNote } from "./hardware-requirement-trace";

const reference = "TCU-03_AIS-140_Device-Bring-Up-Procedure_Rev0.1_CONTENT_FINAL.docx";
const digest = "BFFAA2FA56A785B38420278F3B2823705E9E5915FB8AB906080F82D34536AEEF";
const holds = [
  ["2. Configuration and Voltage Rules", "EHW", "Link the exact board revision, schematic and approved rail limits. Nominal supply is not a bench setting."],
  ["3. Safety and Stop Conditions", "EHW / QA", "Record reviewed stop conditions and electrical safety controls before authorizing a run."],
  ["4. Equipment and Run Record", "QA", "Attach the instrument list, calibration records and bench identification."],
  ["5. Stage 1 — Inspect the Unpowered BOT", "EHW", "Identify the applicable base board and attach its inspection record."],
  ["6. Stage 2 — Prepare BOT-Only Bench Setup", "EHW", "Confirm whether standalone operation applies and link the reviewed harness and fixture drawing."],
  ["7. Stage 3 — First Power-Up and Voltage Checks", "EHW", "Provide approved supply and current limits, rail criteria and measured readings."],
  ["8. Stage 4 — Program and Verify BOT", "Firmware", "Identify the firmware image, hash and programming verification log."],
  ["9. Stage 5 — Fit and Bring Up the TOP", "EHW", "Confirm daughterboard applicability and revision or document an approved exclusion."],
  ["10. Stage 6 — Functional Checks and Test Workbook", "EHW / QA", "Link the executed test workbook and evidence against each applicable requirement."],
  ["11. Stage 7 — Fault Isolation", "QA", "Record fault disposition, applicable NCRs and retest evidence."],
  ["12. Stage 8 — Closeout and Production Handoff", "Manufacturing / QA", "Link the reviewed handoff checklist and disposition before production use."],
  ["13. Run Record — Complete for Each DUT", "QA", "Record DUT serial number, operator, run date, readings and signed disposition."],
] as const;

export function buildAIS140BringupProcedure(sheet: InputSheet | undefined, projectId: string) {
  if (!projectId || sheet?.status !== "Approved" || sheet.project_record_id !== projectId) return;
  const baseline = `Frozen Rev ${sheet.revision} · v${sheet.version} · ${sheet.id}`;
  const missingFields: string[] = [];
  const rows = sheet.custom_parameters.flatMap(parameter => {
    const value = sheet.parameter_values[parameter.id];
    if (value?.required !== true) return [];
    const field = hardwareDraftParameterLabel(parameter.label);
    if (!value.finalValue?.trim()) missingFields.push(`Sales · confirm frozen value for ${field}`);
    if (!value.source?.trim()) missingFields.push(`Sales · link evidence for ${field}`);
    return [[field, value.finalValue?.trim() || "No final value recorded",
      normalizeFrozenRequirementSourceNote(value.source?.trim() || baseline, sheet)]];
  });
  if (!rows.length) return;
  const sections: DocumentContentSection[] = [
    {title:"1. Purpose and Scope", rows:[["Planning only", "Unissued engineering review. No power-up authorization, test results or production clearance.", baseline]]},
    {title:"1.1 AIS-140 block and power references", rows},
    ...holds.map(([title, owner, action]) => {
      missingFields.push(`${owner} · ${action}`);
      return {title, rows:[[owner, action, "Open · " + reference + " · §" + title.split(".")[0]]]};
    }),
    {title:"14. Source Documents and Release Notes", rows:[["Source outline", reference, "SHA-256 " + digest], ["Project baseline", baseline, projectId]]},
  ];
  return {sections, missingFields};
}
