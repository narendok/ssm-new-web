import type { InputSheet } from "./project-inputs";
import { normalizeFrozenRequirementSourceNote } from "./hardware-requirement-trace";

export type AIS140KeyPartsSection = { title: string; rows: string[][] };
export type AIS140KeyPartsDraft = { sections: AIS140KeyPartsSection[]; missingFields: string[] };

const sourceFile = "TCU-03_AIS-140_Key-Part-Analysis_CONTENT_FINAL.docx";
const sourceSha256 = "3A356801B7C2FED1F77CFF48A20B938FA2A04ABE4FA1B2298D7F44ACCDC4CB8D";
const candidateParts: Record<string, [string, string, string]> = {
  "INT-0022": ["Positioning / Location", "Quectel L89 and active antenna circuit",
    "EHW and Firmware to check antenna, interface and output compatibility. QA to confirm acquisition criteria."],
  "INT-0047": ["Power Management", "SY8513FCC, RC filter and main power sensing",
    "EHW to check the input envelope, transients, load and thermal margin against the chosen board."],
  "AIS140-A3-TRAILER-ID": ["Trailer identification", "No reader part identified in the reference selection table",
    "EHW and Firmware to propose the reader, host interface and storage path. QA to confirm read and delivery timing."],
};
const componentDomains = [
  ["MCU and processor", "MCU mapping and device revision"],
  ["Power and transient protection", "Input range, transient profile, protection devices and power tree"],
  ["Battery backup", "Cell/pack identity, charge path, changeover and measured backup capability"],
  ["I/O protection", "Signal class, protection circuit, connector and exact pinout"],
  ["RF and antennas", "GNSS/cellular module and antenna variant"],
  ["Sensors and peripherals", "Trailer RFID reader, GNSS and selected vehicle interfaces"],
  ["Memory and storage", "Memory part, retention policy, endurance and firmware mapping"],
  ["Enclosure and thermal", "Enclosure/material, thermal path, mounting and environmental qualification"],
] as const;

/** AIS140 key-parts draft. TCU-03 values are provenance-only candidates; the builder
 * deliberately does not copy a component value into the new project's selection.
 */
export function buildAIS140KeyPartsDraft(sheet: InputSheet | undefined): AIS140KeyPartsDraft | undefined {
  if (!sheet || sheet.status !== "Approved" || !sheet.project_record_id) return undefined;

  const selected = sheet.custom_parameters.flatMap(parameter => {
    const match = parameter.label.match(/^(INT-\d{4}|AIS140-[A-Z0-9-]+) · /i);
    const id = match?.[1]?.toUpperCase();
    const saved = sheet.parameter_values[parameter.id];
    if (!id || !saved) return [];
    return [{
      id,
      included: saved.required !== false,
      label: parameter.label.replace(/^(?:INT-\d{4}|AIS140-[A-Z0-9-]+) · /i, "").trim() || id,
      value: saved.required === false
        ? `Approved exclusion · ${saved.exclusionReason?.trim() || "rationale not recorded"}`
        : saved.finalValue?.trim() || "Approved as applicable · final value not recorded",
      source: normalizeFrozenRequirementSourceNote(saved.source?.trim() || sheet.source_record?.reference || "Source citation not recorded", sheet),
    }];
  });
  if (!selected.some(row => row.id === "AIS140-A3-TRAILER-ID" && row.included)) return undefined;

  const baseline = `Approved / frozen · Rev ${sheet.revision} · v${sheet.version}`;
  return {
    sections: [
      { title: "Document scope and controlled source", rows: [
        ["Purpose", "Map selected project requirements to component decisions and qualification evidence. This draft does not select or release parts.", `Project ${sheet.project_record_id} · ${baseline}`],
        ["AIS140 reference", sourceFile, `SHA-256 ${sourceSha256} · TCU-03 configuration-specific reference; values are not transferred to this project.`],
        ["Document status", "Internal engineering draft · unissued · synthetic Shared TEST project", "Requirements approval is complete; this Key-Part Analysis still requires engineering review and release authorization."],
      ] },
      { title: "Frozen requirement basis", rows: selected.map(row => [
        `${row.id} · ${row.label}`,
        row.value,
        `Approved Rev ${sheet.revision} v${sheet.version} · ${row.source}`,
      ]) },
      { title: "Tentative BOM · reference candidates only", rows: selected.flatMap(row => {
        const candidate = candidateParts[row.id];
        if (!row.included || !candidate) return [];
        const [feature, part, next] = candidate;
        const locator = row.id === "AIS140-A3-TRAILER-ID" ? "no corresponding reader row" : feature;
        return [[`${row.id} · ${feature}`, `Tentative · ${part}. Project selection open. ${next}`,
          `TCU-03 Key-Part Analysis · Table 2 · ${locator}. Locked input: ${row.value}`]];
      }) },
      { title: "Component decision and evidence matrix", rows: componentDomains.map(([domain, evidence]) => [
        domain,
        "Not selected for this project. No exact component or board revision is approved by the requirement baseline.",
        `Required before disposition: ${evidence}; exact controlled revision, source file/hash, owner review and qualification evidence.`,
      ]) },
      { title: "Reference-only candidate boundaries", rows: [
        ["TCU-EG-03 / BOT V3.3.5 / TOP V3.0.5", "Reference candidate only; not an approved reuse decision.", "Verify exact schematic, PCB, firmware, harness, BOM, compatibility and source hashes before selection."],
        ["BOM and pinout workbooks", "Candidate references contain conflicts, broken references or multiple board variants.", "Reconcile against exact selected board/harness revisions; do not copy conflicting rows into a released BOM."],
        ["AIS140 trailer RFID", "The frozen baseline requires trailer tag identification; the exact reader, electrical interface and firmware path are not selected.", "EHW/Firmware must approve the interface and QA must approve measurable acceptance criteria before validation."],
      ] },
      { title: "Review and release", rows: [
        ["EHW disposition", "Open · select reuse, modification or new design only with exact revision evidence.", "No component selection or compatibility approval is inferred."],
        ["Firmware / interface disposition", "Open · exact binary, RFID reader interface and server adapter contract are not recorded.", "Statutory server is external; any Shared TEST adapter is synthetic."],
        ["Purchasing / QA disposition", "Open · current MPN/AVL, supplier evidence, qualification and acceptance evidence are not linked.", "Do not infer cost, availability, production readiness or certification."],
        ["Release authorization", "Not recorded · remain unissued.", "Document approval is separate from the frozen requirements baseline."],
      ] },
    ],
    missingFields: [
      "Exact selected board and component revisions with controlled source hashes",
      "Authorized reuse / modification / new-design decision and compatibility evidence",
      "Project-specific schematic, PCB, harness and approved BOM",
      "Exact firmware binary/hash and approved trailer RFID reader interface",
      "Current supplier, qualification, lifecycle and cost evidence",
      "QA-approved component qualification and verification results",
      "Document technical review and release authorization",
    ],
  };
}
