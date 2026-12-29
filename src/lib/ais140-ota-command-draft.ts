import { AIS140_OTA_COMMAND_GUIDE_SOURCE as source } from "./ota-source-unavailable";
import type { DocumentContentSection } from "./document-draft";
import type { InputSheet } from "./project-inputs";

const sourceName = source.sourceFile;
const commandRows = source.sheets["Command List"] as readonly (readonly string[])[];
const useCaseRows = source.sheets["Use Cases"] as readonly (readonly string[])[];
const transportRows = source.sheets["How Commands Work"] as readonly (readonly string[])[];
const replyRows = source.sheets["Replies & Errors"] as readonly (readonly string[])[];
const smsRows = source.sheets["SMS Messages"] as readonly (readonly string[])[];
const unsupportedRows = source.sheets["Not Supported"] as readonly (readonly string[])[];
const variantRows = source.sheets["Variant Applicability"] as readonly (readonly string[])[];
const readMeRows = source.sheets["Read Me"] as readonly (readonly string[])[];

export const hasOtaSource = Boolean(sourceName && source.sha256 && commandRows.slice(4).some(row=>row.some(cell=>cell.trim())));

function nonemptyRows(rows: readonly (readonly string[])[], start: number) {
  return rows.slice(start).filter(row => row.some(cell => cell.trim()));
}

function sourceReference(sheet: string, row: number) {
  return `${sourceName} · ${sheet} row ${row}`;
}

function tableRows(rows: readonly (readonly string[])[], sourceSheet: string, startRow: number) {
  return nonemptyRows(rows, startRow).map((row, offset) => [
    row[0] ?? "",
    row.slice(1, -1).filter(Boolean).join(" · "),
    row.at(-1) ?? "",
    sourceReference(sourceSheet, startRow + offset + 1),
  ]);
}

function requirementRows(baseline?: InputSheet) {
  if (!baseline || baseline.status !== "Approved") return [];
  return baseline.custom_parameters.flatMap(parameter => {
    const value = baseline.parameter_values[parameter.id];
    if (!value?.required) return [];
    return [[
      parameter.label,
      value.finalValue || value.input || "No final value recorded",
      value.source || "No source recorded",
      `Approved / frozen Rev ${baseline.revision} v${baseline.version}`,
    ]];
  });
}

function textRows(rows: readonly (readonly string[])[], sourceSheet: string, start: number, end: number) {
  return nonemptyRows(rows, start).slice(0, end).map((row, index) => [
    row[0] || `Source note ${index + 1}`,
    row.slice(1).filter(Boolean).join("\n"),
    sourceReference(sourceSheet, start + index + 1),
  ]);
}

/** Build an unissued, source-backed guide without asserting project firmware support. */
export function buildAIS140OtaCommandDraft(
  projectReference: string,
  projectTitle: string,
  baseline?: InputSheet,
) {
  if(!hasOtaSource) throw Error("Controlled OTA workbook unavailable.");
  const commands = nonemptyRows(commandRows, 4).map(row => [
    `${row[1] ?? ""} · ${row[3] ?? ""}`,
    `${row[4] ?? ""}: ${row[5] ?? ""}\nCustomer use: ${row[6] ?? ""}`,
    `Actions: ${row[7] ?? ""} · New: ${row[8] ?? ""} · Reset: ${row[9] ?? ""} · Allowed: ${row[10] ?? ""}`,
    `Sender: ${row[11] ?? ""} · Effective: ${row[12] ?? ""} · Example: ${row[13] ?? ""}`,
    row[14] ?? "",
    sourceReference("Command List", commandRows.indexOf(row) + 1),
  ]);

  const unsupported = nonemptyRows(unsupportedRows, 4).map((row, index) => [
    row[0] || row[1] || "Source note",
    row.slice(1, -1).filter(Boolean).join(" · "),
    row.at(-1) || sourceReference("Not Supported", 5 + index),
    sourceReference("Not Supported", 5 + index),
  ]);
  const variants = nonemptyRows(variantRows, 1).map((row, index) => [
    row[0] || "Variant applicability",
    row.slice(1).filter(Boolean).join(" "),
    sourceReference("Variant Applicability", 2 + index),
  ]);

  const lockedRows = requirementRows(baseline);
  const sections: DocumentContentSection[] = [
    { title: "Document control and source applicability", rows: [
      ["Project", `${projectReference} · ${projectTitle}`, "Shared TEST project context"],
      ["Controlled workbook", sourceName, `SHA-256 ${source.sha256}`],
      ["Candidate firmware named by source", "AIS-01-09102026-1 · 03.11.2026", sourceReference("Read Me", 2)],
      ["Document status", "Draft · Unissued · reference guide only", "Portal document workflow; no project firmware has been selected"],
      ["Regulatory boundary", "Workbook states AIS-140 Amendment 4 command-set alignment. This is not the project's AIS-140 Amendment 3 requirement approval or a compliance claim.", sourceReference("Read Me", 13)],
      ["Firmware boundary", "The source workbook is a candidate reference. This project has no exact firmware binary/hash approval linked here.", "Project configuration not recorded"],
    ]},
    { title: "Source guide overview and protocol notes", rows: textRows(readMeRows, "Read Me", 2, readMeRows.length) },
    { title: "Complete firmware command catalogue · 24 source rows", rows: commands },
    { title: "Customer use cases", rows: tableRows(useCaseRows, "Use Cases", 4) },
    { title: "Command transport, authorization and sequence", rows: textRows(transportRows, "How Commands Work", 3, transportRows.length) },
    { title: "Normal replies and error handling", rows: textRows(replyRows, "Replies & Errors", 3, replyRows.length) },
    { title: "SMS command scope", rows: textRows(smsRows, "SMS Messages", 3, smsRows.length) },
    { title: "Unsupported standard commands and number mapping", rows: unsupported },
    { title: "Variant applicability", rows: variants },
    { title: "AIS140 project requirements selected at baseline freeze", rows: lockedRows.length ? lockedRows : [[
      "Approved requirement baseline", "Not available in this draft", "Link an approved/frozen project baseline before saving", "Not recorded",
    ]] },
    { title: "Source discrepancy and project decision required", rows: [
      ["RFID command inconsistency", "Command List O27 says command 023 RFIDTAG is not available and reserved for a future accessory. Not Supported D18 instead says RFIDTAG works. Treat this source conflict as unresolved; do not claim RFID support from either statement alone.", "Firmware owner to reconcile against the exact binary and controlled reader contract", `${sourceReference("Command List", 27)} · ${sourceReference("Not Supported", 18)}`],
      ["RFID requirement interface", "The frozen project requirement needs trailer-tag read/store and configured or backend-requested delivery. The OTA guide does not establish tag reader, protocol, payload mapping, timing acceptance, storage behavior, or capability in the selected build.", "Firmware + EHW + QA · technical decision and linked verification evidence required", "Approved project requirement baseline; project interface/test evidence not linked"],
      ["Vehicle CAN boundary", "The workbook states CAN/OBD is inactive in the covered firmware; no CAN-derived RPM or diagnostic behavior is approved by this guide.", "Keep CAN/OBD excluded unless a specific supported build and vehicle mapping are approved", sourceReference("Variant Applicability", 8)],
    ]},
    { title: "Project-specific configuration and evidence to complete", rows: [
      ["Selected firmware", "Exact project firmware revision and binary SHA-256", "Firmware · link reviewed original and controlled release record", "Not recorded"],
      ["Supported RFID behavior", "Resolve workbook RFIDTAG conflict; identify reader, protocol, electrical interface, payload, store-forward and acceptance tests", "Firmware / EHW / QA · exact source and synthetic-test results", "Open document evidence"],
      ["Command endpoint", "Identify approved customer/SSM endpoint and access boundary; use synthetic TEST endpoint only in simulated evidence", "Software / Security · approved interface contract", "Not recorded"],
      ["Project command policy", "List enabled commands, sender roles, audit logging, approval and rollback controls for this exact build", "Firmware / Operations · approved configuration", "Not recorded"],
      ["Review and release", "Document review, controlled revision, approver and effective date", "Authorized role decisions in Vault", "Not submitted"],
    ]},
  ];

  return {
    type: "OTA-GUIDE",
    templateVersion: "2026-12-16.1",
    catalogueFamilyId: "D09",
    isClientDeliverable: false,
    completionPercentage: 0,
    missingFields: ["Selected project firmware binary and SHA-256", "RFIDTAG source discrepancy and exact build capability", "Approved RFID reader/interface and acceptance evidence", "Project command endpoint and command policy", "Document technical review and release authorization"],
    attachments: [],
    snapshot: {
      templateType: "OTA-GUIDE",
      templateVersion: "2026-12-16.1",
      catalogueFamilyId: "D09",
      source: { reference: `${sourceName} · SHA-256 ${source.sha256}`, fields: {}, attachments: [] },
      project: { reference: projectReference, fields: { title: projectTitle } },
      releaseStatus: "Unissued",
      classification: "Internal engineering reference · candidate firmware applicability unverified",
      ...(baseline?.status === "Approved" ? { requirementBaseline: {
        sheetId: baseline.id,
        sourceRecordId: baseline.source_record_id,
        projectRecordId: baseline.project_record_id ?? "",
        revision: baseline.revision,
        version: baseline.version,
        scope: baseline.scope,
      } } : {}),
    },
    supported: true,
    sections,
  };
}

// Keep the read-me sheet in the module trace for source completeness and tests.
export const ais140OtaGuideSourceStatementCount = nonemptyRows(readMeRows, 0).length;
