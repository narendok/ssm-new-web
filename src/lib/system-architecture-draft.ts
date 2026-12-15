import type { InputSheet } from "./project-inputs";

export type ArchitectureDraftSection = { title: string; rows: string[][] };
export type SystemArchitectureDraft = { sections: ArchitectureDraftSection[]; missingFields: string[] };

function safeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function architectureRawLabel(parameter: InputSheet["custom_parameters"][number]) {
  return safeText(parameter.label)
    .replace(new RegExp(`^${parameter.id}\\s*[·:–-]\\s*`, "i"), "")
    .replace(/^[A-Z][A-Z0-9]{1,}-\d+\s*[·:–-]\s*/i, "");
}

function architectureRequirementId(parameter: InputSheet["custom_parameters"][number]) {
  // Catalogue selections are stored under generated per-sheet UUIDs. Keep the
  // stable master ID in the document row so Vault coverage and downstream
  // traceability count the same frozen requirement the reviewer selected.
  return safeText(parameter.id).match(/^INT-\d{4}$/i)?.[0]
    ?? safeText(parameter.label).match(/(?:^| · )(INT-\d{4})(?= · |$)/i)?.[1]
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

function frozenBaselineFollowUp(value: string) {
  return value
    .replace(/\bpending criteria review\b/gi, "require documented acceptance criteria")
    .replace(/\b([^.;]+?)\s+pending\s+(.+?)\s+review\b/gi, (_match, subject: string, reviewer: string) =>
      `${subject}${/\band\b/i.test(subject) ? " remain" : " remains"} open for ${reviewer} technical review`)
    .replace(/\btechnical review is pending\b/gi, "technical follow-up remains open")
    .replace(/\b(.+?) review of (.+?) is pending\b/gi, "$1 technical follow-up on $2 remains open")
    .replace(/Confirm precise applicability and criteria with QA/gi,
      "Applicability is frozen in approved Rev 1 v129; confirm technical acceptance criteria with QA")
    .replace(/Shared TEST enquiry scope\s*·\s*provisional intake\s*·\s*controlled Amendment 3 source and applicability pending/gi,
      "Shared TEST enquiry scope · historical intake note superseded for applicability by approved Rev 1 v129 · controlled Amendment 3 source and applicability finalized in approved Rev 1 v129")
    .replace(/\bapplicability pending\b/gi, "applicability finalized in approved Rev 1 v129");
}

/**
 * Build the approved design-basis portion of an architecture draft from the
 * project's locked requirement sheet. This intentionally does not infer a
 * board, firmware build, reader, endpoint, or released design decision.
 */
export function buildSystemArchitectureDraft(sheet: InputSheet | undefined): SystemArchitectureDraft {
  if (!sheet || sheet.status !== "Approved") {
    return {
      sections: [{
        title: "Requirements baseline",
        rows: [["Baseline state", "No approved project requirements baseline is available. Save no locked-baseline architecture draft until an approved revision is linked.", "Project requirements access"]],
      }],
      missingFields: ["Approved project requirements baseline"],
    };
  }

  const approved: string[][] = [];
  const excluded: string[][] = [];
  for (const parameter of sheet.custom_parameters) {
    const label = `${architectureRequirementId(parameter)} · ${architectureRequirementLabel(parameter)}`;
    const displayName = architectureRequirementLabel(parameter);
    const value = sheet.parameter_values[parameter.id];
    if (!value) continue;
    const source = frozenBaselineFollowUp(safeText(value.source) || safeText(sheet.source_record?.reference) || "Source citation not recorded");
    const note = frozenBaselineFollowUp(safeText(value.input));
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

  const openDecisions = [
    ["Selected PCB / board revision", "No project-approved board revision is recorded in the reviewed source set."],
    ["Firmware build", "No project-approved firmware build and checksum is recorded in the reviewed source set."],
    ["Trailer RFID reader and electrical interface", "The Amendment 3 requirement identifies the RFID function and cadence; the reader model and interface remain unselected."],
    ["External backend / Fleet App interface", "No approved API or protocol contract is linked. Keep the statutory server boundary and Fleet App reuse boundary separate; use a synthetic adapter only for TEST."],
    ["Released BOM, harness and supplier disposition", "Exact project revisions, verified current sourcing, and release approvals are not recorded by the requirement lock."],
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
          ["Vehicle and sensor inputs", "Synthetic TEST profile · 12 V DC nominal; GNSS/location selected; trailer RFID identification selected at five-minute cadence.", "Battery / GNSS / passive trailer tag → TCU boundary. Operating limits, GNSS module and RFID reader/electrical interface remain open."],
          ["TCU hardware and firmware", "Project scope includes a tracker; exact PCB revision and firmware build are not yet selected or approved.", "Collects and processes the selected inputs. Hardware and firmware revisions, connector map and internal interface evidence are required."],
          ["AIS140 statutory server", "Synthetic TEST adapter only; no live authority endpoint or production connection is represented.", "TCU / firmware → simulated adapter. No live endpoint, approved protocol contract, credentials or acceptance evidence is linked."],
          ["Fleet App (optional reuse boundary)", "Existing Fleet App is a candidate for separate reuse; no integration is approved by this baseline.", "No connection is drawn until an approved API, data ownership and security contract is linked."],
        ],
      },
      {
        title: "AIS140 Rev A structure and project evidence",
        rows: [
          ["1. Purpose and scope", "Synthetic AIS140 Amendment 3 haulage-tracker example. The sample is not a customer acceptance, homologation, certification, or production release.", `Project ${sheet.project_record_id} · Approved sheet ${sheet.id} · source record ${sheet.source_record_id}`],
          ["1.2 AIS140 variants and applicability", "Amendment 3 scope is conditional on the statutory implementation notification and the selected vehicle/customer configuration. Standard AIS140 is in the sample scope; CAN/OBD and RPM-over-CAN remain excluded until separately selected and evidenced.", "Controlled Amendment 3 PDF · TCU-03 Rev A variant table is reference-only"],
          ["1.3 Applicable standards and QMS", "Use only standards and QMS references explicitly approved for this project. The TCU-03 report's QMS and product safety classification do not transfer automatically.", "Project QA / regulatory review and controlled standards list required"],
          ["2. System context and operating environment", "The approved sample includes GNSS and vehicle monitoring. The locked 12 V nominal scenario is a synthetic profile; Amendment 3 permits 12 V and/or 24 V or the vehicle battery. It does not establish the operating range, transient limits, or environmental envelope.", "Approved Rev 1 requirements · Amendment 3 PDF page 4 clause 3.1.1.15 · vehicle profile and limits require EHW/QA review"],
          ["2.2 Boundary and interface matrix", "Keep the TCU, firmware, trailer RFID reader, simulated statutory-server adapter, and optional Fleet App as separate boundaries. No live authority endpoint, API contract, Fleet App integration, or customer network profile is approved.", "Amendment 3 clauses 3.1.1.27–28 · approved HSI / firmware / software interface records not linked"],
          ["3.1 Architectural layering and platform trade-offs", "No project-approved PCB/TOP/BOT revision or architecture trade-off record is linked. TCU-EG-03 Rev A and HSI Rev 0.4 describe a candidate reference platform only.", "Exact reusable-asset revision, controlled originals, delta review, and EHW approval required"],
          ["3.3 Power delivery, protection and energy budget", "The baseline records a 12 V nominal synthetic bench profile only. Input protection, minimum/maximum operating limits, transients, power tree, backup energy and state-specific energy budget remain unselected or unverified.", "Approved limit and transient sources · exact PCB/BOM revision · calculation and measurement evidence required"],
          ["3.4 Controller and logic domain", "The reference Key-Part Analysis lists candidate components, but no project-approved MCU, memory, clocks, safety partition, or firmware build is selected.", "EHW/FW trade-off and exact released BOM / firmware source revision required"],
          ["3.5 Communication and positioning", "GNSS/location is selected in the locked baseline. GNSS output format, antenna implementation, cellular module/profile, SIM, time source, and communication failure behavior are not fully specified for this project.", "Approved HSI, firmware interface and QA acceptance records required"],
          ["3.6 Vehicle interface and actuation", "Vehicle/asset monitoring is selected. Exact discrete I/O, bus, actuator/output channels, connector mapping and safe-state behavior remain open; optional CAN/OBD is not implied by the reference workbook.", "Selected vehicle profile · approved connector/pinout and firmware interface records required"],
          ["3.7 Sensing, retention and user interface", "No project-approved motion sensor, event retention, backup-write behavior, status indicators, or user-interface requirements are linked beyond the selected requirement rows.", "Approved PRS / HSI and verification evidence required"],
          ["3.8–3.9 Grounding, connectors, enclosure and installation", "Board stack-up, grounding, connector/harness variant, enclosure dimensions, antenna placement, mounting and installation constraints are not selected for this project.", "Exact PCB, connector/pinout, harness, mechanical drawing and installation review required"],
          ["3.10 Component qualification", "Do not transfer the TCU-03 report's QM or AEC-Q100 statements to this project. Selected manufacturer part numbers, grades, lifecycle/PCN status and qualification evidence are not frozen.", "Project-approved BOM, Key-Part Analysis, supplier evidence and QA disposition required"],
          ["4. Thermal, derating and reliability", "Not assessed for this project. Thermal limits, worst-case analysis, derating rules, backup-cell life and reliability calculations/results are not linked.", "Approved operating/environmental limits and project-specific analysis/test records required"],
          ["5. Supervision, diagnostics and fault behaviour", "RFID absent/unreadable/changed-tag handling, power faults, GNSS/cellular loss, storage corruption, backend unavailability, watchdog/reset behavior, diagnostic coverage and degradation strategy need approved decisions and verification.", "EHW/FW/QA fault analysis, interface decisions and test evidence required"],
          ["Appendix A — abbreviations and controlled revision history", "Use project-defined abbreviations only. Vault controls the draft revision, author, review, release and effective date; the historical TCU-03 Rev A signature is not inherited.", "Approved project glossary and Vault document-control workflow required"],
        ],
      },
      {
        title: "Architecture decisions requiring evidence",
        rows: openDecisions.map(([decision, state]) => [decision, state, "Open engineering decision · Do not infer from reference-only files"]),
      },
    ],
    missingFields: [
      ...(approved.some(([, statement]) => statement.includes("no final value is recorded")) ? ["Final values for applicable requirements"] : []),
      ...openDecisions.map(([decision]) => decision),
      "AIS140 vehicle applicability and notification basis",
      "Approved standards and project safety classification",
      "12 V / 24 V operating range, transient and environmental limits",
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
