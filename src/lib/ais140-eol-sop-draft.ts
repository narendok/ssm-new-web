import type { DocumentContentSection, DocumentDraftTable } from "./document-draft";
import type { InputSheet } from "./project-inputs";
import { normalizeFrozenRequirementSourceNote } from "./hardware-requirement-trace";

export const AIS140_EOL_SOP_SOURCE = {
  file: "TCU-03_AIS-140_EOL-Functional-Testing-SOP_Rev01_CONTENT_FINAL.docx",
  revision: "Rev 01",
  sha256: "6A2EAE2B7D4673A208BC6039BCECD51CEEAC7DD988B96697CC899A2621AE8898",
  headings: [
    "Table of Contents", "AIS-140 Variants", "Document Control", "Revision History", "1. Purpose & Scope",
    "1.1 Purpose", "1.2 Scope", "1.3 Production release principle", "2. Product & Test Baseline (Major parts)",
    "3. Roles & Responsibilities", "4. EOL Station – Equipment & Facility Requirements",
    "5. Line-End-to-Line-End EOL Workflow", "5.1 Operator sequence", "6. Pre-Test Readiness & Station Interlock",
    "7. Automated EOL Test Sequence", "8. Power & Power-State Verification", "9. Communication, Identity & Traceability",
    "10. Simulated Signal & Alert Verification", "11. EOL Signal-to-MCU Mapping Reference",
    "12. EOL Record & Traceability Requirements", "13. Pass / Fail Reaction Plan", "13.1 Failure-mode reaction matrix",
    "14. EOL Jig Calibration & Preventive Checks", "15. Change Control & Release Criteria", "16. Production Release Checklist",
    "17. Authorization & Review Sign-Off", "18. Engineering Clarifications to Close Before Final Controlled Release",
  ],
  tables: [
    ["Variant or feature", "Applicability"],
    ["Test configuration", "Baseline"],
    ["Revision", "Date", "Change / purpose", "Owner"],
    ["Stage", "Required condition before release"],
    ["Item", "Controlled value / description"],
    ["Role", "Responsibility at EOL"],
    ["Subsystem", "Capability / specification", "Primary verification"],
    ["Check", "Operator / system action", "Release condition"],
    ["Step", "Test block", "Verification", "Expected result"],
    ["Parameter", "Setpoint / condition", "Acceptance criterion"],
    ["Parameter", "Validation method", "Acceptance criteria"],
    ["Alert / function", "MCU / interface", "Jig stimulus", "Acceptance / trigger"],
    ["Signal / net", "MCU / interface reference", "EOL use"],
    ["Record field", "Mandatory content"],
    ["Decision", "Operator action", "Quality / Engineering action"],
    ["Failure mode", "Immediate operator action", "Secondary investigation / escalation"],
    ["Item", "Routine check", "When abnormal"],
    ["#", "Release check", "Owner", "Status"],
    ["Ref.", "Point requiring confirmation", "Reason"],
  ],
} as const;

export type AIS140EolSopDraft = {
  sections: DocumentContentSection[];
  missingFields: string[];
};

type SopSection = { title: string; table?: number | number[]; rows?: string[][]; level?: 1 | 2 | 3 };
const sourceLabel = (table: number) => `${AIS140_EOL_SOP_SOURCE.file} · ${AIS140_EOL_SOP_SOURCE.revision} · table ${table} · SHA-256 ${AIS140_EOL_SOP_SOURCE.sha256}`;
const noProjectValue = "Not recorded for this project; source-pack values remain reference-only.";
const hold = "HOLD — planning draft only; do not use for production acceptance or DUT release.";

/**
 * Draft the AIS140 EOL SOP from the frozen selected requirement set. The source
 * outline and native table schemas are preserved, while unselected hardware,
 * fixture, firmware and acceptance criteria are deliberately withheld.
 */
export function buildAIS140EolSopDraft(sheet: InputSheet | undefined, projectReference?: string, projectTitle?: string): AIS140EolSopDraft | undefined {
  if (!sheet || sheet.status !== "Approved" || !sheet.project_record_id) return undefined;

  const selected = sheet.custom_parameters.flatMap(parameter => {
    const match = parameter.label.match(/^(INT-\d{4}|AIS140-[A-Z0-9-]+) · /i);
    const id = match?.[1]?.toUpperCase();
    const value = sheet.parameter_values[parameter.id];
    if (!id || !value) return [];
    return [{
      id,
      label: parameter.label.replace(/^(?:INT-\d{4}|AIS140-[A-Z0-9-]+) · /i, "").trim() || id,
      applicable: value.required !== false,
      value: value.required === false
        ? `Approved exclusion · ${value.exclusionReason?.trim() || "rationale not recorded"}`
        : value.finalValue?.trim() || "Approved as applicable · final value not recorded",
      source: normalizeFrozenRequirementSourceNote(value.source?.trim() || sheet.source_record?.reference || "Source citation not recorded", sheet),
    }];
  });
  if (!selected.some(row => row.id === "AIS140-A3-TRAILER-ID")) return undefined;

  const baseline = `Approved / frozen · Rev ${sheet.revision} · v${sheet.version}`;
  const project = projectReference?.trim() || sheet.project_record_id;
  const sourceRef = (table: number) => sourceLabel(table);
  const reqRows = selected.map(row => [
    `${row.id} · ${row.label}`,
    `${row.applicable ? "Approved applicable" : "Approved excluded"} · ${row.value}`,
    `Approved / frozen Rev ${sheet.revision} v${sheet.version} · ${row.source}`,
  ]);
  const reqValue = (id: string) => selected.find(row => row.id === id)?.value ?? "Not selected in the frozen project baseline.";
  const reqSource = (id: string) => selected.find(row => row.id === id)?.source ?? `Approved / frozen Rev ${sheet.revision} v${sheet.version}`;
  const aisScopeRows = [
    ["Standard AIS-140 haulage tracker", "Applicable project scope; selected board and firmware configuration are not yet established. Controlled Amendment 3 source; scope must match the approved project configuration."],
    ["Trailer passive RFID", `${reqValue("AIS140-A3-TRAILER-ID")} · ${reqSource("AIS140-A3-TRAILER-ID")} · physical reader/interface implementation remains unverified`],
    ["CAN / OBD variant", "Not selected; CAN/OBD behavior is not part of this EOL acceptance draft. The AIS140 reference pack marks CAN/FW TBD; that is not evidence of project support."],
    ["Connected fleet application / authority endpoint", "External endpoint and ownership are not selected or integrated in this sample. Keep any simulated receiver separate from Fleet App and statutory interfaces."],
  ];

  const tableRows = new Map<number, string[][]>([
    [1, aisScopeRows],
    [2, [
      [`Project`, project], [`Requirements baseline`, baseline],
      ...(projectTitle?.trim() ? [["Project title", projectTitle.trim()]] : []),
      [`Nominal supply · INT-0047`, reqValue("INT-0047")],
      [`GNSS/location · INT-0022`, reqValue("INT-0022")],
      [`Vehicle / asset monitoring · INT-0026`, reqValue("INT-0026")],
      [`Trailer identification · AIS140-A3-TRAILER-ID`, reqValue("AIS140-A3-TRAILER-ID")],
      ["BOT / TOP / harness / firmware / fixture revisions", noProjectValue],
    ]],
    [3, [["Draft 01", "16 Dec 2026", "Initial project-specific EOL SOP outline from frozen requirements; no production limits or test results asserted", "Internal TEST · EHW / QA review not submitted"]]],
    [4, [
      ["EOL planning", "Exact board, firmware, station and approved limits selected; safety, calibration and traceability reviews accepted"],
      ["Production release", "Controlled SOP revision approved; real run evidence, disposition, QA release and manufacturing effectivity recorded"],
      ["Current sample state", "Planning draft only; requirements are frozen, but the EOL configuration, evidence and release are not recorded"],
    ]],
    [5, [
      ["Nominal input supply · INT-0047", `${reqValue("INT-0047")} · this is nominal only, not the operating/acceptance window`],
      ["GNSS/location · INT-0022", reqValue("INT-0022")],
      ["Vehicle / asset monitoring · INT-0026", reqValue("INT-0026")],
      ["Trailer RFID · AIS140-A3-TRAILER-ID", reqValue("AIS140-A3-TRAILER-ID")],
      ["BOT/TOP/firmware/harness/reader revisions", noProjectValue],
    ]],
    [6, [
      ["EOL operator", "Run approved current work instruction; scan unit identity; preserve first failure and retest trace"],
      ["Manufacturing Engineering", "Maintain released station, wiring, configuration and controlled work instruction"],
      ["EHW / Firmware", "Approve board, harness, firmware, interface and test-limit revisions"],
      ["Quality", "Approve criteria, calibration, nonconformance disposition and production release record"],
      ["Project / release authority", "Confirm effectivity, linked deliverables and release authorization"],
    ]],
    [7, [
      ["EOL station / test rig", "Project station and fixture revision not recorded", "Approved station and fixture source revision"],
      ["Facility power capability", "Reference facility maximum 48 V · not a DUT acceptance limit", "Facility setup workbook · verify separately from product operating limits"],
      ["Routine EOL voltage", "Reference excludes 60 V from routine EOL · project criteria remain withheld", "Bring-up/EOL workbook Rev 0.1 · approved product limits required"],
      ["Instrumentation and calibration", "No project station instrument or certificate is linked", "Instrument IDs, range, calibration status and due dates"],
      ["Interlock / E-stop / ESD", "Reference controls are not evidence of project fixture qualification", "Station readiness review and approved risk assessment"],
    ]],
    [8, [
      ["Configuration gate", "Verify unit, PCB, firmware, harness, station, jig and approved procedure revisions", "All identifiers match the released traveler"],
      ["Operator action", "Scan serialized unit and select the released configuration", "Unknown or mismatched identity blocks test start"],
      ["Automatic run", "Execute only approved sequences and limits; retain raw logs and first-failure state", "No unreviewed value may be treated as an acceptance limit"],
      ["Disposition", "Record pass/fail, NCR, retest and QA decision", "Dispatch remains blocked until required approvals exist"],
      ["Current status", hold, "Planning-only template; no station or unit evidence linked"],
    ]],
    [9, [
      ["1", "Document/configuration check", "Read identity and compare approved BOM, firmware, harness and procedure revisions", "Exact released revision match; otherwise stop"],
      ["2", "Electrical safety and power-up", "Use approved supply window/current limits; capture measured rails/current", "Approved criteria and calibrated measurement required; no project limits recorded"],
      ["3", "Functional interfaces", "Exercise only approved GNSS, identity, RFID and interface cases", "Retain raw stimulus, response and timestamps; real device capability not established"],
      ["4", "Disposition and trace", "Persist original log, failures, NCR, retests and reviewer decision", "Unit record complete and review accepted; no synthetic result represents a physical pass"],
    ]],
    [10, [
      ["Nominal input supply", reqValue("INT-0047"), "No approved operating window, transient envelope or cutoff values in the baseline"],
      ["Power-on current / rail limits", "Not recorded", "Approved schematic, BOM, firmware state and measured validation required"],
      ["Sleep / wake / backup state", "Not recorded", "Define approved stimulus, dwell, sampling method and acceptance threshold"],
      ["Overvoltage / 48 V facility capability", "Do not infer device acceptance from station capacity", "Separate facility rating from DUT operating and transient requirements"],
    ]],
    [11, [
      ["GNSS / location identity", reqValue("INT-0022"), "Receiver, antenna, constellation and accuracy criteria not selected or measured"],
      ["Vehicle / trailer identity", reqValue("INT-0026"), "Identity source and change/absence behavior require an approved method"],
      ["Trailer tag storage / cadence", reqValue("AIS140-A3-TRAILER-ID"), "Synthetic timing trace may plan the case; reader implementation and physical result remain unverified"],
      ["Backend transmission", "External endpoint not selected; simulator is TEST-only", "No live authority endpoint or Fleet App integration is claimed"],
    ]],
    [12, [
      ["GNSS / location alert", "Not selected; interface remains unverified", "TEST-only simulated signal; retain the synthetic label", "Acceptance trigger/threshold requires engineering and QA approval"],
      ["Vehicle / asset monitoring", "Vehicle interface not selected", "Synthetic stimulus only; not evidence of device capability", "Record approved input, response, timestamp and trace"],
      ["Trailer RFID identification", "Reader/electrical revision not selected", "Synthetic tag case may plan the test; no physical read is claimed", "Acceptance behavior and timing require QA approval"],
      ["Backend transmission", "No live authority endpoint or Fleet App integration claimed", "Simulated receiver only for TEST runs", "Retain request/push trigger, message, timestamp and synthetic label"],
    ]],
    [16, [
      ["GNSS unavailable / stale", "Receiver and interface not selected", "Use approved injected condition; record exact output and recovery; no project result"],
      ["Trailer tag absent / unreadable / changed", "Requirement-level planning case only", "Synthetic tests may verify state handling; real reader, electrical interface and packet are unverified"],
      ["Transmission failure / backend request", "Simulated receiver only; no live statutory endpoint", "Record request, response, timestamps and failures; no pass until approved test evidence"],
      ["Panic / CAN / OBD", "Not selected in frozen baseline", "Do not introduce into acceptance without controlled requirement and interface review"],
    ]],
    [13, [
      ["PCB signal / net mapping", "Not selected", "Do not copy reference board pin mapping into this project's EOL fixture"],
      ["Trailer RFID electrical interface", "Not recorded", "Reader part, power, bus, pinout and packet contract require EHW/FW approval"],
      ["CAN / OBD signals", "Not selected; firmware support not verified", "Keep outside routine EOL acceptance"],
      ["Harness cavity / wire map", "Not recorded", "Controlled connector-pinout workbook and exact harness revision required"],
    ]],
    [14, [
      ["Unit identity", "Serial/IMEI and applicable SIM identity; exact policy not recorded"],
      ["Configuration", "PCB, firmware checksum, harness, fixture, station and procedure revisions"],
      ["Run trace", "UTC/local time, operator, equipment IDs, calibration status, case IDs and raw log checksum"],
      ["Nonconformance", "First failure, NCR, rework, each retest attempt and reviewer disposition"],
      ["TEST simulation label", "Required for synthetic runs; never label as a physical product or certification pass"],
      ["Current project records", "No physical EOL run, unit identity or linked station evidence recorded"],
    ]],
    [15, [
      ["Pass", "All approved checks meet released limits; attach the original run log", "QA disposition and release authorization required"],
      ["First failure", "Stop, preserve raw failure, open NCR and prevent dispatch", "Owner and root-cause disposition required"],
      ["Retest", "Retain separately and link to the original failed run; do not overwrite history", "QA approval after defined corrective action"],
      ["Repeated failure / override", "Quarantine and escalate; no undocumented bypass", "Written Engineering and Quality authorization before disposition"],
      ["Current status", "No real run result recorded", "No pass, release or dispatch may be inferred"],
    ]],
    [16, [
      ["Wrong / unknown revision", "Stop before energizing; quarantine and verify traveler", "EHW + Manufacturing verify controlled configuration"],
      ["Supply excursion / protection trip", "Stop, safe shutdown and preserve the recorded trace", "EHW investigates against approved operating and transient limits"],
      ["Interface / identity / RFID failure", "Preserve exact input and response; open NCR; no manual substitution", "Firmware/EHW review against approved interface and source"],
      ["Failed retest or repeated fault", "Keep original failure and all retests; block dispatch", "Quality approves disposition or escalation"],
      ["Uncalibrated / interlock failure", "Do not run the DUT; lock out station", "Manufacturing and Quality restore and requalify station"],
      ["Synthetic test result", "Keep TEST label and simulation boundary visible", "Never count as physical acceptance or certification evidence"],
    ]],
    [17, [
      ["Calibration certificates", "No project station instrument/certificate linked", "Verify ID, range, due date and traceability before use"],
      ["Routine station checks", "Reference check sequence only; approved project interval not recorded", "Record abnormal response and stop-use decision"],
      ["Interlock / emergency stop", "Fixture qualification not linked", "Verify before run and retain station qualification evidence"],
      ["Station change", "No released station revision recorded", "Repeat impact review and qualification before production use"],
    ]],
    [18, [
      ["1", "Exact product / BOM / firmware revision approved", "EHW / Firmware", "Open · not selected"],
      ["2", "Harness / fixture / station drawing controlled", "EHW / Manufacturing", "Open · not linked"],
      ["3", "Limits, sequence and calibration approved", "Engineering / Quality", "Open · not recorded"],
      ["4", "Physical test records, failures and retests reviewed", "Manufacturing / Quality", "Open · no physical run evidence"],
      ["5", "External interface and customer applicability closed", "Sales / Firmware / Quality", "Open · no endpoint claimed"],
      ["6", "SOP review and release authorization", "Document owner / Quality", "Open · draft is unissued"],
      ["7", "Requirements baseline", "Project owner", `${baseline} · requirements approval is complete, not pending`],
      ["8", "Current document release", "Authorized release role", "Not recorded · this draft is not released"],
    ]],
    [19, [
      ["Engineering clarification register", "Source section 18", "Unresolved source questions must be answered against the selected project configuration before controlled release"],
      ["Product voltage and power limits", "INT-0047 gives nominal 12 V only", "Operating, transient, sleep and EOL acceptance limits are not approved"],
      ["Board, BOM and firmware", "Reference materials name TCU-03 variants and CAN/FW TBD", "No matching project-selected board, BOM or binary checksum recorded"],
      ["Trailer RFID implementation", "Amendment 3 scope is locked; source pack does not prove implementation", "Reader, electrical interface, packet contract, test method and physical evidence required"],
      ["External services", "No authority endpoint or Fleet App contract linked", "Identify ownership and separate simulator from live integrations"],
      ["Release disposition", "Reference source does not record production validation/release approval as complete", "This is the reference pack's release state, not this project's frozen requirement approval. New project reviewers must decide and sign the controlled revision."],
      ["Source note", sourceRef(19), "Source content is reference-only; this generated TEST draft is not the source document"],
    ]],
  ]);

  const sectionSpec: SopSection[] = [
    { title: "Table of Contents", level: 1 },
    { title: "AIS-140 Variants", table: 1, level: 1 },
    { title: "Document Control", table: 2, level: 1, rows: [["Document status", `Internal TEST · Draft / unissued · requirements ${baseline}`, "Vault registration, technical review and release authorization are separate"]] },
    { title: "Revision History", table: 3, level: 2 },
    { title: "1. Purpose & Scope", level: 1, rows: [["Purpose", "Project-specific EOL planning draft for the frozen AIS140 Amendment 3 haulage-tracker requirements.", `Project ${project} · ${baseline}`]] },
    { title: "1.1 Purpose", level: 2, rows: [["Purpose", "Define controlled production EOL checks only after the exact configuration and reviewed acceptance criteria are selected.", sourceRef(4)]] },
    { title: "1.2 Scope", level: 2, rows: [["Scope", "Hardware and firmware tracker with trailer RFID requirement; external statutory/Fleet App integration is not established.", `Locked requirement rows ${selected.length} · custom RFID remains a separate non-catalogue requirement`]] },
    { title: "1.3 Production release principle", table: 4, level: 2 },
    { title: "2. Product & Test Baseline (Major parts)", table: 5, level: 1 },
    { title: "3. Roles & Responsibilities", table: 6, level: 1 },
    { title: "4. EOL Station – Equipment & Facility Requirements", table: 7, level: 1 },
    { title: "5. Line-End-to-Line-End EOL Workflow", level: 1, rows: [["Sequence", "Controlled configuration → pre-test interlock → approved automated checks → traceable disposition and review.", "Source workflow · exact project station and procedure are not selected"]] },
    { title: "5.1 Operator sequence", level: 2, rows: [["Operator sequence", "Identify the unit and exact revision; confirm station readiness; run the released profile; retain original result; follow failure/retest disposition.", "Planning sequence only · operator instruction requires approved project configuration"]] },
    { title: "6. Pre-Test Readiness & Station Interlock", table: 8, level: 1 },
    { title: "7. Automated EOL Test Sequence", table: 9, level: 1 },
    { title: "8. Power & Power-State Verification", table: 10, level: 1 },
    { title: "9. Communication, Identity & Traceability", table: 11, level: 1 },
    { title: "10. Simulated Signal & Alert Verification", table: 12, level: 1 },
    { title: "11. EOL Signal-to-MCU Mapping Reference", table: 13, level: 1 },
    { title: "12. EOL Record & Traceability Requirements", table: 14, level: 1 },
    { title: "13. Pass / Fail Reaction Plan", table: 15, level: 1 },
    { title: "13.1 Failure-mode reaction matrix", table: 16, level: 2 },
    { title: "14. EOL Jig Calibration & Preventive Checks", table: 17, level: 1 },
    { title: "15. Change Control & Release Criteria", level: 1, rows: [["Change trigger", "Any BOM, PCB, firmware, harness, test-limit, station or interface change requires impact review and controlled revision before use.", "Change decision must cite exact affected source and approval"], ["Current change state", "No project production release or effectivity decision is recorded.", "Reference ECN is not a new-project approval"]] },
    { title: "16. Production Release Checklist", table: 18, level: 1 },
    { title: "17. Authorization & Review Sign-Off", level: 1, rows: [["Author", "Draft / not submitted"], ["Technical review", "Not submitted"], ["Quality release authorization", "Not submitted"]] },
    { title: "18. Engineering Clarifications to Close Before Final Controlled Release", table: 19, level: 1 },
  ];

  const missingFields = [
    "Selected BOT/TOP PCB, schematic and released BOM revision",
    "Selected firmware build identifier, checksum and supported interface matrix",
    "Approved vehicle/harness and trailer RFID reader electrical/interface revision",
    "Approved EOL station/fixture revision, instrument list and calibration evidence",
    "Approved DUT operating limits and acceptance criteria; nominal 12 V alone is insufficient",
    "Real physical run logs, unit identity, measured results, original failures and linked retests",
    "Department technical reviews, Quality disposition and controlled SOP release authorization",
  ];

  const sections = sectionSpec.map(spec => {
    const tableIndexes = spec.table ? (Array.isArray(spec.table) ? spec.table : [spec.table]) : [];
    const tables: DocumentDraftTable[] = tableIndexes.map(tableIndex => ({
      title: tableIndex === 7 ? "Subsystem capability / verification" : spec.title,
      level: spec.level === 1 ? 2 : 3,
      columns: [...AIS140_EOL_SOP_SOURCE.tables[tableIndex - 1]!],
      rows: tableRows.get(tableIndex) ?? [],
      source: sourceRef(tableIndex),
    }));
    const rows = spec.title === "Table of Contents"
      ? AIS140_EOL_SOP_SOURCE.headings.slice(1).map((title, index) => [String(index + 1), title, "Linked section in this draft"])
      : spec.title === "2. Product & Test Baseline (Major parts)"
        ? reqRows
        : spec.rows ?? [];
    return {
      title: spec.title,
      rows,
      ...(spec.level !== undefined ? { headingLevel: spec.level } : {}),
      ...(spec.title === "Table of Contents" ? {
        outline: AIS140_EOL_SOP_SOURCE.headings.slice(1).map((title, index) => ({
          title,
          level: /^\d+\.\d+\s/.test(title) ? 2 as const : 1 as const,
          ...(index === 0 ? { rowIndex: 0 } : {}),
        })),
        paragraphs: ["Contents are linked to the source-aligned headings in this unissued draft."],
      } : {}),
      ...(tables.length ? { tables } : {}),
    } satisfies DocumentContentSection;
  });

  return { sections, missingFields };
}
