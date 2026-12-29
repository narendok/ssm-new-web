import type { InputSheet } from "./project-inputs";
import { normalizeFrozenRequirementSourceNote } from "./hardware-requirement-trace";

export type AIS140InstallationGuideSection = { title: string; rows: string[][] };
export type AIS140InstallationGuideDraft = { sections: AIS140InstallationGuideSection[]; missingFields: string[] };

export const AIS140_INSTALLATION_GUIDE_SOURCE = {
  file: "TCU-03_AIS-140_User-Manual-and-Installation-Guide_CONTENT_FINAL.docx",
  sha256: "4AD68132AE2DD2E593D65284E7E856481AAAEC1DC8D85AA3E92045638477E441",
  headings: [
    "Table of Contents", "AIS-140 Variants", "Introduction", "Package Contents", "Device Overview", "Types of Indicators :",
    "Open Wire Vs 16-PIN Connector Interface", "Troubleshooting :", "Basic Troubleshooting Steps",
    "Device Installation Guide", "Do's and Don'ts", "Installation Procedure :",
    "Pre-Installation & Initial Checks", "Power Connection – Commercial Vehicles",
    "Power Connection – Personal Vehicles", "Ignition Signal Sensing Connection", "Panic Button Installation",
    "Device Placement Guidelines", "Contact Details",
  ],
} as const;

/**
 * Create a project-specific manual from the frozen AIS140 requirement set.
 * Reference wiring/indicator details are not copied as project facts when the
 * exact board, connector, vehicle and harness revisions are not selected.
 */
export function buildAIS140InstallationGuideDraft(sheet: InputSheet | undefined): AIS140InstallationGuideDraft | undefined {
  if (!sheet || sheet.status !== "Approved" || !sheet.project_record_id) return undefined;
  const selected = sheet.custom_parameters.flatMap(parameter => {
    const match = parameter.label.match(/^(INT-\d{4}|AIS140-[A-Z0-9-]+) · /i);
    const id = match?.[1]?.toUpperCase();
    const saved = sheet.parameter_values[parameter.id];
    if (!id || !saved) return [];
    return [{
      id,
      label: parameter.label.replace(/^(?:INT-\d{4}|AIS140-[A-Z0-9-]+) · /i, "").trim() || id,
      applicable: saved.required !== false,
      value: saved.required === false
        ? saved.exclusionReason?.trim() || "Approved as not applicable; rationale not recorded"
        : saved.finalValue?.trim() || "No final value recorded in the approved baseline",
      source: normalizeFrozenRequirementSourceNote(saved.source?.trim() || sheet.source_record?.reference || "Source citation not recorded", sheet),
    }];
  });
  if (!selected.some(row => row.id === "AIS140-A3-TRAILER-ID")) return undefined;

  const baseline = `Approved / frozen · Rev ${sheet.revision} · v${sheet.version}`;
  const source = `${AIS140_INSTALLATION_GUIDE_SOURCE.file} · source SHA-256 ${AIS140_INSTALLATION_GUIDE_SOURCE.sha256}`;
  const amendment3 = "AIS-140 Amendment 3 (04/2026) · clauses 3.1.1.15, 3.1.1.27–28 · controlled source already linked to the project baseline";
  const requirement = (id: string, name: string) => {
    const row = selected.find(item => item.id === id);
    return row
      // Keep the stable catalogue identity in the field column. Vault coverage
      // and downstream document traceability key off this label, while the
      // human-readable name remains alongside it for readers.
      ? [`${row.id} · ${name}`, `${row.applicable ? "Approved applicable" : "Approved excluded"} · ${row.value}`, `${row.id} · ${row.source} · Rev ${sheet.revision} v${sheet.version}`]
      : [name, "Not selected in the frozen project baseline; do not infer applicability.", `Requirements baseline ${baseline}`];
  };
  const panicRequirement = selected.find(row => /panic/i.test(`${row.id} ${row.label}`));
  const hold = "HOLD — not an executable installation instruction. Exact project variant, vehicle, approved wiring, and trained installer authorization are not linked.";
  const notRecorded = "Not recorded for the selected project configuration.";

  return {
    sections: [
      { title: "Table of Contents", rows: AIS140_INSTALLATION_GUIDE_SOURCE.headings.slice(1).map((title, index) => [String(index + 1), title, "Linked section in this draft"]) },
      { title: "AIS-140 Variants", rows: [
        ["Standard AIS-140", "Project variant not selected. The reference pack describes a standard non-OBD configuration; confirm exact applicability before use.", source],
        ["CAN/OBD", "Not selected by the approved project baseline; no OBD or CAN-derived RPM instruction is issued.", source],
        ["Optional RPM over CAN", "Not selected; mapping and firmware support are not project-verified.", source],
      ] },
      { title: "Introduction", rows: [
        ["Purpose", "Project-specific internal TEST draft for the AIS140 Amendment 3 haulage-tracker scope. Not for vehicle installation, customer use, or certification.", `Project ${sheet.project_record_id} · ${baseline}`],
        ["Intended use boundary", "Hardware and firmware are under feasibility. No vehicle, DUT or installation configuration is approved.", amendment3],
      ] },
      { title: "Package Contents", rows: [
        ["Device, harness, antennas, panic button and mounting kit", notRecorded, "Approved product configuration and packing list required"],
      ] },
      { title: "Device Overview", rows: [
        ["Product model / order code", notRecorded, "Project-specific product release data not linked"],
        ["Board, TOP/BOT and harness revision", notRecorded, "Exact controlled drawing and released BOM required"],
        requirement("INT-0022", "GNSS/location"),
        requirement("INT-0026", "Vehicle/asset monitoring"),
        requirement("INT-0047", "Nominal vehicle supply"),
        requirement("AIS140-A3-TRAILER-ID", "Trailer RFID identification"),
      ] },
      { title: "Types of Indicators :", rows: [
        ["Indicator behavior", "The reference manual includes indicators for base-board power, battery charging, module power, cellular network and GPS. Apply only after the selected board/module revision and indicator behavior are approved.", source],
        ["Project indicator states", notRecorded, "Exact assembly and reviewed indicator table required"],
      ] },
      { title: "Open Wire Vs 16-PIN Connector Interface", rows: [
        ["Connector / harness selection", notRecorded, "Project has not selected the reference manual's open-wire or 16-pin interface"],
        ["Pin-to-wire mapping", hold, "Use the controlled connector/pinout revision only after EHW approval for the selected board and harness"],
      ] },
      { title: "Troubleshooting :", rows: [["Troubleshooting boundary", "No field troubleshooting or replacement instruction is approved for this project configuration.", "Project-specific fault and service procedure required"]] },
      { title: "Basic Troubleshooting Steps", rows: [
        ["Device does not power / no network / no GNSS", hold, "Approved manual for exact hardware/firmware revision and QA review required"],
      ] },
      { title: "Device Installation Guide", rows: [
        ["Installation release state", "HOLD — approved hardware, firmware, vehicle applicability, harness, connector, safety and installation review are required before release.", `Requirements baseline ${baseline} · document approval is separate`],
      ] },
      { title: "Do's and Don'ts", rows: [
        ["Do", "Use only the approved project-specific installation procedure, connector drawing and vehicle profile when released.", "Controlled project documents required"],
        ["Do not", "Do not wire or energize a vehicle from this draft, copy reference pin colors, or assume a source-pack variant is the selected project variant.", "No project installation authorization recorded"],
      ] },
      { title: "Installation Procedure :", rows: [["Procedure status", hold, "Vehicle-, board- and harness-specific procedure and EHW/QA authorization required"]] },
      { title: "Pre-Installation & Initial Checks", rows: [["Pre-install checklist", hold, "Approval is not recorded for vehicle isolation, approved kit, controlled revision, polarity, instrument and safety checklist"]] },
      { title: "Power Connection – Commercial Vehicles", rows: [
        requirement("INT-0047", "Approved nominal supply"),
        ["Connection steps and limits", hold, "Exact vehicle profile, operating range, transient limits, fuse/protection, pinout and released harness required"],
      ] },
      { title: "Power Connection – Personal Vehicles", rows: [
        ["Applicability", "Not established for this haulage-tracker scenario; no personal-vehicle installation is authorized.", `Project scope ${sheet.project_record_id} · applicability review required`],
        ["Connection steps", hold, "Do not apply commercial-vehicle wiring instructions to a personal vehicle"],
      ] },
      { title: "Ignition Signal Sensing Connection", rows: [["Signal source, polarity and pin", hold, "Approved vehicle profile, pinout, harness and verified ignition thresholds required"]] },
      { title: "Panic Button Installation", rows: [
        panicRequirement
          ? ["Frozen baseline applicability", `${panicRequirement.applicable ? "Approved applicable" : "Approved excluded"} · ${panicRequirement.value}`, `${panicRequirement.id} · ${panicRequirement.source} · Rev ${sheet.revision} v${sheet.version}`]
          : ["Frozen baseline applicability", "No panic-related parameter is identified in the selected frozen requirement set.", `Baseline Rev ${sheet.revision} v${sheet.version} · verify the 699-catalogue scope and raise a controlled requirement change if needed`],
        ["Physical location, wiring and acceptance", hold, "Do not infer scope from the reference manual; confirm the approved requirement, then define the exact device and interface."],
      ] },
      { title: "Device Placement Guidelines", rows: [["Location, orientation, antenna and mounting", hold, "Approved mechanical drawing, vehicle layout, RF guidance, environmental limits and installation review required"]] },
      { title: "Contact Details", rows: [
        ["Service / escalation contact", notRecorded, "Customer-facing support contact not approved"],
        ["Document control", `Internal TEST · Draft / unissued · requirements ${baseline}`, `Vault registration, technical review and release authorization required · ${source}`],
      ] },
    ],
    missingFields: [
      "Approved product model, selected board/TOP/BOT and firmware revision",
      "Vehicle category, make/model, installation applicability and authority notification basis",
      "Released harness, connector and exact pin/wire mapping",
      "Power operating limits, transient/fuse protection and ignition signal specification",
      "Panic button applicability decision and approved reader/button interface",
      "Indicator behavior and device status codes for the selected assembly",
      "Approved mounting, antenna, grounding, safety and service/troubleshooting instructions",
      "Customer support contact and authorized document review/release",
    ],
  };
}
