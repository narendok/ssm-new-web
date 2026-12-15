import type { InputSheet } from "./project-inputs";
import { normalizeFrozenRequirementSourceNote } from "./hardware-requirement-trace";

export type AIS140PrsSection = { title: string; rows: string[][] };
export type AIS140PrsDraft = { sections: AIS140PrsSection[]; missingFields: string[] };

const sectionTitles = [
  "1 Purpose and Scope",
  "2 Applicable Documents and Standards",
  "3 Product Overview",
  "4 Definitions and Abbreviations",
  "5 Electrical Requirements",
  "6 Communication, Positioning and Sensing Hardware",
  "7 EMC / EMI Requirements",
  "8 Electrostatic Discharge (ESD) Requirements",
  "9 Environmental, Mechanical and Reliability Requirements",
  "10 Robustness and Interference",
  "11 Mechanical and Connector Requirements",
  "12 Component Qualification Requirements",
  "13 Hardware Test and Validation Requirements",
  "14 Labelling, Marking and Traceability",
  "15 Requirement Traceability Matrix",
] as const;

const requirementIds = {
  gnss: "INT-0022",
  monitoring: "INT-0026",
  voltage: "INT-0047",
  trailerId: "AIS140-A3-TRAILER-ID",
} as const;

function requirementDisplayLabel(rawLabel: string) {
  const raw = rawLabel.trim().replace(/[?？]+$/, "").trim();
  const isRequired = /^is\s+(.+?)\s+required$/i.exec(raw);
  const whatIs = /^what\s+is\s+(?:the\s+)?(.+)$/i.exec(raw);
  const whatAre = /^what\s+are\s+(?:the\s+)?(.+)$/i.exec(raw);
  const subject = isRequired?.[1] ?? whatIs?.[1] ?? whatAre?.[1] ?? raw;
  const label = subject
    .replace(/^(?:the|a|an)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b(gnss|rfid|ais[- ]?140|tcu|vcu|ecu|can|obd|rpm)\b/gi, term => ({
      gnss: "GNSS", rfid: "RFID", ais140: "AIS140", "ais-140": "AIS-140", "ais 140": "AIS 140",
      tcu: "TCU", vcu: "VCU", ecu: "ECU", can: "CAN", obd: "OBD", rpm: "RPM",
    }[term.toLowerCase()] ?? term));
  return { label: label.replace(/^./, first => first.toUpperCase()), isRequiredQuestion: Boolean(isRequired) };
}

function requirementStatement(row: { label: string; value: string; note: string; status: string; isRequiredQuestion: boolean }) {
  if (row.status !== "Applicable") return `${row.label}: ${row.status.toLowerCase()} — ${row.value}.`;
  const value = row.value.replace(/[.!?]+$/u, "");
  const note = row.note.replace(/[.!?]+$/u, "");
  const booleanAnswer = /^(?:yes|true)$/i.test(value) ? true : /^(?:no|false)$/i.test(value) ? false : undefined;
  const main = row.isRequiredQuestion && booleanAnswer !== undefined
    ? `${row.label} is ${booleanAnswer ? "required" : "not required"} for this synthetic tracker scope`
    : `${row.label}: ${value}`;
  return `${main}${note ? `. Agreed source note: ${note}` : ""}.`;
}

/** Build an AIS140 hardware PRS from the approved selected catalogue scope only.
 * This intentionally does not copy the source PRS's TCU-03 product claims.
 */
export function buildAIS140PrsDraft(sheet: InputSheet | undefined): AIS140PrsDraft | undefined {
  if (!sheet || sheet.status !== "Approved" || !sheet.project_record_id) return undefined;
  const selected = sheet.custom_parameters.flatMap(parameter => {
    const match = parameter.label.match(/^(INT-\d{4}|AIS140-[A-Z0-9-]+) · /i);
    const id = match?.[1]?.toUpperCase();
    const saved = sheet.parameter_values[parameter.id];
    if (!id || !saved) return [];
    const rawLabel = parameter.label.replace(/^(?:INT-\d{4}|AIS140-[A-Z0-9-]+) · /i, "").trim() || id;
    const { label, isRequiredQuestion } = requirementDisplayLabel(rawLabel);
    const source = normalizeFrozenRequirementSourceNote(
      saved.source?.trim() || sheet.source_record?.reference || "Source citation not recorded",
      sheet,
    );
    const note = normalizeFrozenRequirementSourceNote(saved.input?.trim() || "", sheet);
    const status = saved.required ? "Applicable" : "Excluded by approved applicability decision";
    const value = saved.required
      ? saved.finalValue?.trim() || "TBD — no agreed final value recorded in this approved revision"
      : saved.exclusionReason?.trim() || "TBD — exclusion rationale not recorded";
    return [{ id, label, status, value, note, source, isRequiredQuestion }];
  });
  if (!selected.some(row => row.id === requirementIds.trailerId)) return undefined;

  const byId = new Map(selected.map(row => [row.id, row]));
  const rowFor = (id: string, use: string): string[] => {
    const row = byId.get(id);
    if (!row) return [use, "Not selected in the approved requirements baseline.", `Approved Rev ${sheet.revision} v${sheet.version}`];
    return [use, requirementStatement(row), `${row.id} · Approved Rev ${sheet.revision} v${sheet.version} · ${row.source}`];
  };
  const allNotSelected = (ids: readonly string[]) => ids.every(id => !byId.has(id));
  const sections: AIS140PrsSection[] = [
    { title: sectionTitles[0], rows: [
      ["Program scope", "Synthetic AIS140 Amendment 3 tracker example. Requirement applicability is frozen for this sample; no customer acceptance, certification, homologation, or production release is asserted.", `Project ${sheet.project_record_id} · Sheet ${sheet.id} · Approved Rev ${sheet.revision} v${sheet.version}`],
      ["Product boundary", "Hardware requirements for the tracker only. Firmware, the trailer RFID reader, statutory server and optional Fleet App remain separately controlled interfaces; no external interface is claimed approved by this PRS.", "Project-specific interface decisions and controlled records required"],
    ] },
    { title: sectionTitles[1], rows: [
      ["Controlled regulatory source", "AIS-140 Amendment 3 (04/2026), source file Final 1779276238_6_AIS-140 with Amd 3.pdf, file Rev 01, SHA-256 f9197770a201e305e76a08235bdcfb2954a2dc6c0ee120a7a123ebba2f5fb5e7. It states the N2/N3 tractor and T3/T4 trailer scope, conditional on the authority's implementation notification and the selected vehicle/customer configuration.", "Controlled Amendment 3 PDF · pages 1 and 4; clauses 3.1.1.15 and 3.1.1.27–28 · hash verified in the AIS140 source-pack inventory"],
      ["Product reference files", "Reference-only candidates, not the selected project configuration: TCU-03 PRS HLPL-PRS-EHW-002 Rev A; System Architecture Rev A; HSI HLPL-HSI-EHW-009 Rev 0.4 for TCU-EG-03 with BOT V3.3.5 / TOP V3.0.5; BOT BOM V3.3.5 (CAN/FW TBD); Bring-Up/EOL spec Rev 0.1; OTA guide AIS-01-09102026-1. Their board, components, test limits and historical approval do not transfer to this project.", "Exact filenames, revisions and SHA-256 manifest: docs/AIS140_REFERENCE_PACK_INVENTORY.md · EHW must confirm the project board, firmware and BOM revisions"],
    ] },
    { title: sectionTitles[2], rows: [
      ["Selected functionality", [byId.has(requirementIds.gnss) ? "GNSS/location" : "", byId.has(requirementIds.monitoring) ? "vehicle/asset monitoring" : "", byId.has(requirementIds.trailerId) ? "trailer RFID identification" : ""].filter(Boolean).join("; ") || "No applicable functions recorded", `Approved Rev ${sheet.revision} v${sheet.version}`],
      ["Variant and reuse boundary", "Standard AIS140 tracker scenario only. CAN/OBD, RPM-over-CAN, reusable TCU-03 board selection and Fleet App integration require separate approved decisions and evidence.", "Vehicle profile · feasibility decision · approved reuse/interface records"],
    ] },
    { title: sectionTitles[3], rows: [
      ["AIS140 / RFID", "Use only abbreviations defined by the controlled standard or an approved project glossary. Define project-specific terms before release.", "Approved project glossary not linked"],
    ] },
    { title: sectionTitles[4], rows: [
      rowFor(requirementIds.voltage, "5.1 Vehicle power supply · nominal profile"),
      ["Operating limits and power management", "The Amendment 3 source permits 12 V DC and/or 24 V DC or the vehicle battery. The synthetic 12 V nominal profile does not establish minimum/maximum operating limits, transients, current draw, backup power or state-specific energy budgets.", "Exact board/BOM · approved limits · power analysis and verification evidence required"],
      ["I/O and emergency interface", "Connector mapping, discrete/analogue I/O, emergency-button circuitry and safe-state behavior are not selected by the current approved requirement scope.", "Selected vehicle profile · approved connector/pinout and interface records required"],
    ] },
    { title: sectionTitles[5], rows: [
      rowFor(requirementIds.gnss, "6.1 GNSS hardware and location output"),
      rowFor(requirementIds.monitoring, "6.3 Vehicle/asset monitoring function"),
      rowFor(requirementIds.trailerId, "6.3 Trailer tag read, store and transmission cadence"),
      ["Cellular and external interface boundary", "Cellular module, antenna, SIM/profile, packet contract and backend acknowledgement are not selected. The statutory authority endpoint is simulated in TEST; it is not a live integration.", "Approved HSI and firmware/software/backend interface contract required"],
    ] },
    { title: sectionTitles[6], rows: [["Emissions and immunity", "No project-specific EMC limits, test levels, lab configuration or pass/fail evidence are recorded in the approved selected requirements.", "Applicable standard edition · exact product variant · approved test plan and lab evidence required"]] },
    { title: sectionTitles[7], rows: [["ESD protection and test", "No project-specific ESD levels, contact/air points or acceptance criteria are recorded in the approved selected requirements.", "Approved ESD design review and test evidence required"]] },
    { title: sectionTitles[8], rows: [["Environmental and reliability envelope", "Temperature, humidity, ingress, vibration, shock, thermal derating and reliability targets are not established by the locked selected set.", "Approved product limits · mechanical design · qualification and reliability evidence required"]] },
    { title: sectionTitles[9], rows: [["Electrical robustness", "Transient, reverse-polarity, jump-start, conducted/radiated interference and recovery criteria are not established for this project.", "Approved vehicle electrical profile · protection analysis · test specification required"]] },
    { title: sectionTitles[10], rows: [["PCB, connectors, harness and enclosure", "No project-approved PCB/TOP/BOT revision, connector/pinout, harness, enclosure or installation drawing is linked. Do not infer a selected variant from TCU-03 source documents.", "Exact controlled design revisions and project-specific review required"]] },
    { title: sectionTitles[11], rows: [["Component qualification and sourcing", "No project-approved MPN/AVL, qualification grade, lifecycle status, alternate disposition or released BOM is established by the requirement lock.", "Approved BOM · key-part analysis · supplier and QA qualification evidence required"]] },
    { title: sectionTitles[12], rows: [["Verification planning", "Translate each applicable requirement into an approved method, configuration, sample, acceptance criteria and evidence record before testing. Missing limits remain TBD; synthetic runs must be marked synthetic and are not certification evidence.", "Project DVP&R · exact hardware/firmware/harness revisions · QA-approved criteria required"]] },
    { title: sectionTitles[13], rows: [["Identification and records", "Product label content, serial/lot traceability, firmware identity and production record fields are not established for this sample.", "Approved marking drawing · manufacturing traveler · released configuration required"]] },
    // Keep catalogue IDs at the start of the traceability row so Vault's
    // mapped-Master-ID counter can read the same rows people review.
    { title: sectionTitles[14], rows: selected.map(row => [`${row.id} · ${row.label}`, `${row.status} · ${row.value}${row.note ? ` · ${row.note}` : ""}`, `Approved Rev ${sheet.revision} v${sheet.version} · ${row.source}`]) },
  ];

  const missingFields = [
    ...(selected.some(row => row.status === "Applicable" && row.value.startsWith("TBD")) ? ["Final values for applicable selected requirements"] : []),
    "Operating range, transient limits and power budget",
    "Vehicle I/O and connector/harness variant",
    "Cellular, RFID reader and external interface contract",
    "EMC/ESD levels and approved test criteria",
    "Environmental and mechanical limits",
    "PCB revision, BOM and component qualification",
    "DVP&R methods, acceptance criteria and evidence",
    "Product marking and manufacturing traceability",
  ];
  if (allNotSelected([requirementIds.gnss, requirementIds.monitoring, requirementIds.voltage, requirementIds.trailerId])) {
    missingFields.unshift("Applicable selected AIS140 catalogue requirements");
  }
  return { sections, missingFields };
}
