import type { InputSheet } from "./project-inputs";
import type { VaultDraftSnapshot } from "./shared-vault";

export type ArchitectureDraftRow = string[];
export type ArchitectureOutlineEntry = { title: string; level: 1 | 2 | 3; rowIndex?: number };
export type ArchitectureDraftSection = { title: string; rows: ArchitectureDraftRow[]; outline?: ArchitectureOutlineEntry[] };
export type SystemArchitectureDraft = { sections: ArchitectureDraftSection[]; missingFields: string[] };

export { architectureReferenceTable, type ArchitectureReferenceTable } from "./architecture-reference-table";
export type ArchitectureProjectEvidence = {
  reference: string;
  title: string;
  type: string;
  status: string;
  fields?: Record<string, string>;
};



function safeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function architectureRawLabel(parameter: InputSheet["custom_parameters"][number]) {
  return safeText(parameter.label)
    .replace(new RegExp(`^${parameter.id}\\s*[·:–-]\\s*`, "i"), "")
    .replace(/^(?:AIS140-A3-TRAILER-ID|[A-Z][A-Z0-9]{1,}-\d+)\s*[·:–-]\s*/i, "");
}

function architectureRequirementId(parameter: InputSheet["custom_parameters"][number]) {
  // Catalogue selections are stored under generated per-sheet UUIDs. Keep the
  // stable master ID in the document row so Vault coverage and downstream
  // traceability count the same frozen requirement the reviewer selected.
  return safeText(parameter.id).match(/^INT-\d{4}$/i)?.[0]
    ?? safeText(parameter.label).match(/(?:^| · )(INT-\d{4}|AIS140-A3-TRAILER-ID)(?= · |$)/i)?.[1]
    ?? safeText(parameter.id);
}

function architectureRequirementLabel(parameter: InputSheet["custom_parameters"][number]) {
  const raw = architectureRawLabel(parameter);
  const name = raw
    .replace(/[?？]+$/, "")
    .replace(/^(?:what\s+(?:is|are)|is|are|does|do)\s+/i, "")
    .replace(/\s+required$/i, "")
    .replace(/^(?:the|a|an)\s+/i, "")
    .trim()
    .replace(/\b(gnss|rfid|ais[- ]?140|tcu|vcu|ecu|can|obd|rpm)\b/gi, term => ({ gnss: "GNSS", rfid: "RFID", ais140: "AIS140", "ais-140": "AIS-140", "ais 140": "AIS 140", tcu: "TCU", vcu: "VCU", ecu: "ECU", can: "CAN", obd: "OBD", rpm: "RPM" }[term.toLowerCase()] ?? term))
    .replace(/^./, first => first.toUpperCase());
  return name || safeText(parameter.label) || parameter.id;
}

function isRequiredQuestion(parameter: InputSheet["custom_parameters"][number]) {
  const raw = architectureRawLabel(parameter);
  return /^is\s+.+\s+required$/i.test(raw.replace(/[?？]+$/, "").trim());
}

function frozenBaselineFollowUp(value: string, baseline: Pick<InputSheet, "revision" | "version">) {
  const approvedRevision = `approved Rev ${baseline.revision} v${baseline.version}`;
  return value
    .replace(/\bpending criteria review\b/gi, "require documented acceptance criteria")
    .replace(/\b([^.;]+?)\s+pending\s+([^.;!?\r\n]+?)\s+review\b/gi, (_match, subject: string, reviewer: string) =>
      `${subject}${/\band\b/i.test(subject) ? " remain" : " remains"} open for ${reviewer} technical review`)
    .replace(/\btechnical review is pending\b/gi, "technical follow-up remains open")
    .replace(/\b(.+?) review of (.+?) is pending\b/gi, "$1 technical follow-up on $2 remains open")
    .replace(/Confirm precise applicability and criteria with QA/gi,
      `Applicability is frozen in ${approvedRevision}; confirm technical acceptance criteria with QA`)
    .replace(/Shared TEST enquiry scope\s*·\s*provisional intake\s*·\s*controlled Amendment 3 source and applicability pending/gi,
      `Shared TEST enquiry scope · historical intake note superseded for applicability by ${approvedRevision} · controlled Amendment 3 source and applicability finalized in ${approvedRevision}`)
    .replace(/\bapplicability pending\b/gi, `applicability finalized in ${approvedRevision}`);
}

/**
 * Build the approved design-basis portion of an architecture draft from the
 * project's locked requirement sheet. This intentionally does not infer a
 * board, firmware build, reader, endpoint, or released design decision.
 */
export function buildSystemArchitectureDraft(
  sheet: InputSheet | undefined,
  projectEvidence: ArchitectureProjectEvidence[] = [],
  linkedDrafts: readonly {id:string;reference:string;type:string}[] = [],
  kpa?: VaultDraftSnapshot,
): SystemArchitectureDraft {
  if (!sheet || sheet.status !== "Approved") {
    return {
      sections: [{
        title: "Requirements baseline",
        rows: [["Baseline state", "No approved project requirements baseline is linked. This provisional preview cannot be saved as a baseline-based architecture draft until requirements are approved.", "Project requirements access"]],
      }],
      missingFields: ["Approved project requirements baseline"],
    };
  }

  const approved: ArchitectureDraftRow[] = [];
  const excluded: ArchitectureDraftRow[] = [];
  for (const parameter of sheet.custom_parameters) {
    const label = `${architectureRequirementId(parameter)} · ${architectureRequirementLabel(parameter)}`;
    const displayName = architectureRequirementLabel(parameter);
    const value = sheet.parameter_values[parameter.id];
    if (!value) continue;
    const source = frozenBaselineFollowUp(safeText(value.source) || safeText(sheet.source_record?.reference) || "Source citation not recorded", sheet);
    const note = frozenBaselineFollowUp(safeText(value.input), sheet);
    if (value.required) {
      const finalValue = safeText(value.finalValue);
      approved.push([
        label,
        finalValue
          ? (isRequiredQuestion(parameter) && /^(?:yes|true)$/i.test(finalValue)
              ? `${displayName} is required in this sample.`
              : isRequiredQuestion(parameter) && /^(?:no|false)$/i.test(finalValue)
                ? `${displayName} is not required in this sample.`
                : `${displayName} is ${finalValue}.`)
            + (note ? ` Source note: ${note}.` : "")
          : `The approved Rev ${sheet.revision} baseline includes ${displayName.toLowerCase()}, but no final value is recorded. This is an open design input, not a pending requirements approval.`,
        source,
      ]);
    } else {
      const reason = safeText(value.exclusionReason);
      excluded.push([
        label,
        reason
          ? `The approved Rev ${sheet.revision} baseline excludes ${displayName.toLowerCase()}: ${reason}.`
          : `The approved Rev ${sheet.revision} baseline marks ${displayName.toLowerCase()} not applicable; the exclusion rationale needs review before architecture freeze.`,
        source,
      ]);
    }
  }

  const vehicleInputs = approved.filter(([label])=>/\b(?:vehicle|can|obd|rpm|j1939)\b/i.test(label ?? ""));
  const selectedOperatingInputs = approved.filter((row) =>
    /nominal voltage|supply voltage|gnss|rfid|vehicle|sensor|input/i.test(row[0] ?? ""),
  );
  const selectedVoltageParameter = sheet.custom_parameters.find((parameter) =>
    /nominal voltage|supply voltage/i.test(architectureRawLabel(parameter)),
  );
  const selectedVoltage = selectedVoltageParameter
    ? safeText(sheet.parameter_values[selectedVoltageParameter.id]?.finalValue)
    : "";
  const operatingInputsSummary = selectedOperatingInputs.length
    ? selectedOperatingInputs.map((row) => {
        const label = row[0] ?? "";
        const statement = row[1] ?? "Not recorded";
        if (/nominal voltage|supply voltage/i.test(label) && /^(?:12|24)\s*V$/i.test(selectedVoltage)) {
          return `${label}: ${selectedVoltage} DC nominal.`;
        }
        return `${label}: ${statement}`;
      }).join(" ")
    : "No power, vehicle or sensor selection is recorded in the approved baseline.";

  const openDecisions: Array<[string, string]> = [
    ["Selected PCB / board revision", "No project-approved board revision is recorded in the reviewed source set."],
    ["Firmware build", "No project-approved firmware build and checksum is recorded in the reviewed source set."],
    ["Trailer RFID reader and electrical interface", "The Amendment 3 requirement identifies the RFID function and cadence; the reader model and interface remain unselected."],
    ["External backend / Fleet App interface", "No approved API or protocol contract is linked. Keep the statutory server boundary and Fleet App reuse boundary separate; use a synthetic adapter only for TEST."],
    ["Released BOM, harness and supplier disposition", "Exact project revisions, verified current sourcing, and release approvals are not recorded by the requirement lock."],
  ];
  const bomRecords = projectEvidence.filter((record) => /\bbom\b/i.test(`${record.type} ${record.title} ${record.reference}`));
  const architectureRecords = projectEvidence.filter((record) => /architecture|kpa|design decision/i.test(`${record.type} ${record.title} ${record.reference}`));
  const keyParts = linkedDrafts.find(source=>source.type==="BOM"||source.type==="KEY-PARTS");
  const candidates = kpa && kpa.templateType===keyParts?.type && kpa.releaseStatus==="Unissued" && kpa.projectRecordId === sheet.project_record_id &&
    kpa.requirementBaseline?.sheetId === sheet.id && kpa.requirementBaseline.version === sheet.version &&
    kpa.requirementBaseline.revision === sheet.revision && kpa.requirementBaseline.sourceRecordId === sheet.source_record_id && kpa.requirementBaseline.scope===sheet.scope
    ? kpa.sections.find(section => section.title === (kpa.templateType==="BOM"?"Tentative parts for engineering review":"Tentative BOM · reference candidates only"))?.rows : undefined;
  const evidenceRows: ArchitectureDraftRow[] = [
    ...linkedDrafts.map(source=>[source.type, source.reference + " · Unissued · same frozen baseline", "Vault document " + source.id]),
    ...(keyParts && candidates ? candidates.map(([label,value,trace])=>[
      label ?? "Component", (keyParts.type==="BOM"?"Candidate only · Engineering review open · ":"Tentative BOM evidence · ") + (value ?? "").replace(/^Tentative · /, ""), "Vault document " + keyParts.id + (keyParts.type==="BOM"&&trace?" · "+trace:""),
    ]) : []),
    ...architectureRecords.map((record) => [
      "Architecture / KPA source",
      `${record.reference} · ${record.title} · ${record.status}. Treat only recorded fields as source evidence; this record does not by itself establish an approved architecture decision.`,
      `Shared TEST record ${record.reference}`,
    ]),
    ...bomRecords.map((record) => {
      const lifecycle = safeText(record.fields?.["bomLifecycleState"]) || record.status;
      const contents = safeText(record.fields?.["evidenceSummary"])
        || safeText(record.fields?.["partsList"])
        || safeText(record.fields?.["inventoryLines"]);
      return [
        lifecycle.toLowerCase().includes("tentative") || record.status.toLowerCase() !== "approved" ? "Tentative BOM evidence" : "BOM record",
        `${record.reference} · ${record.title} · lifecycle/status ${lifecycle}.${contents ? ` Recorded BOM content: ${contents}` : " Part lines were not present in the linked record fields."}`,
        `Shared TEST record ${record.reference}`,
      ];
    }),
    ...(!bomRecords.length ? [[
      "Project BOM",
      "No project-linked BOM record is available. SAR can describe the requirements basis, but component and quantity statements must remain open until a project BOM is recorded.",
      "Missing controlled project input",
    ]] : []),
  ];
  return {
    sections: [
      {
        title: "Document basis and status",
        rows: [
          ["Requirements baseline", `Approved Rev ${sheet.revision}, version ${sheet.version}. Requirement approval is complete for this revision.`, `Sheet ${sheet.id} · Source record ${sheet.source_record_id}`],
          ["Document control", "Architecture draft · Unissued. Baseline approval does not approve this document or release a product configuration.", "Vault document control and review required"],
        ],
      },
      {
        title: "Locked requirement design basis",
        rows: approved.length ? approved : [["Applicable requirements", "No applicable values were recorded in this approved baseline.", `Sheet ${sheet.id}`]],
      },
      ...(excluded.length ? [{ title: "Approved applicability exclusions", rows: excluded }] : []),
      {
        title: "System context flow",
        rows: [
          ["Vehicle and sensor inputs", operatingInputsSummary, `Approved Rev ${sheet.revision} v${sheet.version} design basis only; no additional power, sensor or vehicle interface is inferred. Exact implementation remains open.`],
          ["TCU hardware", "Tracker hardware is in scope; the project PCB revision and released BOM are not selected in the reviewed source set.", "Receives vehicle power and sensor interfaces. Exact board, connector, protection, antenna and harness evidence remain open."],
          ["Tracker firmware", "Tracker firmware is in scope; no approved source revision, build identifier or checksum is linked.", "Reads GNSS and RFID inputs and prepares records for transmission. Hardware interface, protocol and fault behavior require an approved HSI and verification evidence."],
          ["AIS140 statutory server", "Synthetic TEST adapter only; no live authority endpoint or production connection is represented.", "Firmware → simulated adapter. No live endpoint, approved protocol contract, credentials or acceptance evidence is linked."],
          ["Fleet App (optional reuse boundary)", "Existing Fleet App is a candidate for separate reuse; no integration is approved by this baseline.", "No connection is drawn until an approved API, data ownership and security contract is linked."],
        ],
      },
      {
        title: "Project architecture and BOM evidence",
        rows: evidenceRows,
      },
      {
        title: "AIS140 Rev A structure and project evidence",
        rows: [
          ["Safety classification", "Not selected by project QA. Do not transfer the historical TCU-03 QM classification or QMS statement.", "No project-specific safety classification / QMS approval is linked."],
          ["Revision history", "This saved architecture output is an unissued TEST draft. Its author, revision and date come from Vault document control.", `Approved requirements Rev ${sheet.revision} v${sheet.version}; document sign-off is separate.`],
          ["In scope / out of scope", "Hardware and firmware tracker scope is under feasibility. Statutory server remains an external boundary; Fleet App is optional and unconnected.", "Synthetic AIS140 project scope; no live endpoint or Fleet App interface is approved."],
          ["AIS-140 variants", `Amendment 3 is the controlled scenario reference. Requirement applicability is frozen in approved Rev ${sheet.revision} v${sheet.version}; the exact vehicle category and notification basis are not recorded in this baseline. CAN/OBD and CAN-derived RPM are not selected.`, `Controlled Amendment 3 source · vehicle-category and notification details are document/engineering inputs; they do not reopen the approved requirements revision.`],
          ["Applicable standards", "Use the controlled AIS-140 Amendment 3 source for selected requirement rows. Project QMS and safety classification are not selected here.", "Project QA / regulatory approval required; reference-report statements do not transfer."],
          ["Item assumptions", "Synthetic haulage-tracker scenario; no real customer, DUT, homologation or production result is represented.", `Project ${sheet.project_record_id} · approved TEST baseline Rev ${sheet.revision} v${sheet.version}.`],
          ["Operating characteristics", `${operatingInputsSummary} Operating range, transient and environmental limits are not recorded unless explicitly present in the locked design basis.`, `Approved Rev ${sheet.revision} v${sheet.version} · Amendment 3 clause 3.1.1.15 does not select a single project voltage.`],
          ["Architecture domains", "TCU hardware, tracker firmware, simulated statutory-server adapter and optional Fleet App remain separate boundaries.", "No approved PCB/TOP/BOT, interface contract, failure partition or Fleet App connection is linked."],
          ["Core and clock", "No project-approved MCU, memory, clock rate or platform trade-off is recorded.", "Exact reusable board revision and EHW/FW architecture decision required."],
          ["Power tree", "No project power rail, source, load or protection design is approved.", "Exact schematic/PCB/BOM and reviewed power-tree calculation are not linked."],
          ["Energy budget", "No measured or approved active, transmit, standby or backup-energy budget is recorded.", "DVP, current measurements, backup-cell specification and acceptance limits required."],
          ["Wide-area data transfer", "Cellular module, SIM profile, transport, protocol and failure behavior are not selected in this baseline.", "Approved HSI and firmware/backend contract not linked; TEST adapter only."],
          ["Vehicle interface", vehicleInputs.length ? vehicleInputs.map(([label,value])=>label+" · "+value).join(" / ") : "No vehicle interface value identified in the locked parameters.", vehicleInputs.map(row=>row[2]).filter(Boolean).join(" / ") || "Vehicle profile, connector/pinout and harness revision required."],
          ["Sensing and retention", `${operatingInputsSummary} Exact device, retention, buffering and user-interface implementation are not inferred from the requirement selection.`, "Amendment 3 clauses 3.1.1.27–28 · HSI / firmware design and verification evidence required."],
          ["Antenna interfaces", "Antenna type, gain, placement and installed orientation are not selected.", "Approved RF/antenna design and installation drawing not linked."],
          ["Component qualification", "No project-selected MPN, grade or qualification status is approved. TCU-03 QM/AEC-Q100 statements are not inherited.", "Current controlled BOM, Key-Part Analysis, supplier and QA evidence required."],
          ["Element criticality", "Project element criticality and detection allocation have not been recorded.", "Approved architecture / DFMEA and QA review required."],
          ["Fault behaviour", "RFID, supply, GNSS/cellular, storage and backend fault responses are not approved or verified for this project.", "EHW/FW/QA fault matrix and synthetic TEST verification evidence required."],
          ["Abbreviations", "AIS-140, GNSS, RFID and TCU are used as descriptive terms; the project glossary still requires controlled review.", "AIS-140 Amendment 3 source and project terminology review."],
        ],
        outline: [
          { title: "Revision History", level: 1, rowIndex: 1 },
          { title: "Table of Contents", level: 1 },
          { title: "1. Purpose and Scope", level: 1 },
          { title: "1.1 Purpose", level: 2 },
          { title: "1.2 Scope", level: 2, rowIndex: 2 },
          { title: "AIS-140 Variants", level: 2, rowIndex: 3 },
          { title: "1.3 Applicable Standards", level: 2, rowIndex: 4 },
          { title: "2. System Context and Operating Environment", level: 1 },
          { title: "2.1 Item definition and assumptions", level: 2, rowIndex: 5 },
          { title: "2.2 Boundary and interface matrix", level: 2, rowIndex: 6 },
          { title: "3. Hardware Architecture", level: 1 },
          { title: "3.1 Architectural layering", level: 2, rowIndex: 7 },
          { title: "3.2 Core platform and trade-off record", level: 2 },
          { title: "3.3 Power delivery", level: 2 },
          { title: "3.3.1 Input protection", level: 3 },
          { title: "3.3.2 Power tree", level: 3, rowIndex: 9 },
          { title: "3.3.3 Backup energy and changeover", level: 3 },
          { title: "3.3.4 Energy budget", level: 3, rowIndex: 10 },
          { title: "3.4 Controller and logic domain", level: 2, rowIndex: 8 },
          { title: "3.5 Communication and positioning", level: 2 },
          { title: "3.5.1 Wide-area data transfer", level: 3, rowIndex: 11 },
          { title: "3.5.2 Antenna interfaces", level: 3, rowIndex: 14 },
          { title: "3.5.3 Subscriber identity", level: 3 },
          { title: "3.5.4 Position determination", level: 3 },
          { title: "3.5.5 Short-range link", level: 3 },
          { title: "3.6 Vehicle interface and actuation", level: 2, rowIndex: 12 },
          { title: "3.7 Sensing, retention and user interface", level: 2, rowIndex: 13 },
          { title: "3.8 Grounding, return path and stack-up", level: 2 },
          { title: "3.9 Connector and enclosure interface", level: 2 },
          { title: "3.10 Component qualification status", level: 2, rowIndex: 15 },
          { title: "4. Thermal, Derating and Reliability", level: 1 },
          { title: "4.1 Worst-case analysis policy", level: 2 },
          { title: "4.2 Thermal considerations", level: 2 },
          { title: "4.3 Derating policy", level: 2 },
          { title: "4.4 Backup cell life", level: 2 },
          { title: "5. Supervision, Diagnostics and Fault Behaviour", level: 1 },
          { title: "5.1 Safety classification", level: 2, rowIndex: 0 },
          { title: "5.2 Element criticality partitioning", level: 2, rowIndex: 16 },
          { title: "5.3 Defined fault behaviour", level: 2, rowIndex: 17 },
          { title: "5.4 Supervision matrix", level: 2 },
          { title: "5.5 Freedom from interference", level: 2 },
          { title: "5.6 Degradation strategy", level: 2 },
          { title: "Appendix A — Abbreviations", level: 1, rowIndex: 18 },
        ],
      },
      {
        title: "Architecture decisions requiring evidence",
        rows: openDecisions.map(([decision, state]) => [decision, state, "Open engineering decision · Do not infer from reference-only files"]),
      },
    ],
    missingFields: [
      ...(approved.some(([, statement]) => (statement ?? "").includes("no final value is recorded")) ? ["Final values for applicable requirements"] : []),
      ...openDecisions.map(([decision]) => decision),
      "AIS140 vehicle applicability and notification basis",
      "Approved standards and project safety classification",
      "Supply operating range, transient and environmental limits",
      "Power-tree, backup-energy and worst-case budget evidence",
      "Controller, memory and firmware interface baseline",
      "Approved vehicle I/O and safe-state definition",
      "Connector, harness, enclosure, grounding and installation revisions",
      "Component qualification and current supplier evidence",
      "Thermal, derating and reliability assessment",
      "Fault supervision, diagnostics and degradation criteria",
    ],
  };
}
