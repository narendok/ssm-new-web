// Planning dependencies from the SCMS Technical Deliverables and Auto-Drafting Master Spec, Parts I and II.
const dependencies = [
  ["T1.1", "Technical CRS", "Customer intake and SOR", "T1.2, T1.3"],
  ["T1.2", "Clarification log", "Open or conflicting CRS inputs", "T1.3"],
  ["T1.3", "Product requirements", "Agreed CRS and clarification dispositions", "T1.4, T1.5, T3.2, T4.1"],
  ["T1.4", "Functional targets", "Approved PRS and variant decisions", "T1.5, T2.2, T4.1"],
  ["T1.5", "System architecture", "Agreed PRS and functional targets", "T2.1, T2.3, T2.7, T3.3"],
  ["T2.1", "Hardware–Software Interface", "Approved pinout, schematic and architecture", "T3.2, T3.4, T4.2, T4.3"],
  ["T2.2", "Product specification sheet", "Verified limits and firmware compatibility", "T5.1, T5.2"],
  ["T2.3", "Key part analysis", "Architecture, part data and applicability", "T2.4, T2.6, T2.7"],
  ["T2.4", "Hardware DFMEA", "Architecture, parts and failure analysis", "T2.1, T2.8, T4.1, T4.5"],
  ["T2.5", "Worst-case circuit analysis", "Circuit netlist and approved component tolerances", "T2.7, T4.1"],
  ["T2.6", "Engineering BOM", "Selected parts, variants and released design", "T2.10, T4.3, T4.5, P4"],
  ["T2.7", "PCB release package", "Design files, parts, ERC and DRC evidence", "T2.10, T4.2"],
  ["T2.8", "Engineering change notice", "Proposed change and affected revisions", "T2.6, T2.7, T3.6, T4.1"],
  ["T2.9", "Mechanical CAD and FAI", "Interfaces, CAD and inspection plan", "T2.10, T4.3, T4.5, T5.2"],
  ["T2.10", "Prototype and hardware release", "PCB package, BOM, prototype and verification evidence", "T4.2, T4.6, P3"],
  ["T3.1", "Software development plan", "Project scope and platform resources", "T3.2, T3.3, P2"],
  ["T3.2", "Software requirements", "Approved PRS and co-signed HSI", "T3.3, T3.4, T3.7"],
  ["T3.3", "Software architecture", "Software requirements and platform constraints", "T3.4, T3.5, T3.6"],
  ["T3.4", "Test firmware and jig contract", "Firmware test image and supported HSI revision", "T4.2, T4.3"],
  ["T3.5", "SDK, flashing and OTA", "Toolchain, build artefacts and rollback design", "T3.6, T5.2"],
  ["T3.6", "Production firmware and smoke test", "Signed binary, independent review and test evidence", "T4.4, T5.1, T5.2"],
  ["T3.7", "API, DBC and BLE integration", "Approved interface schemas and security evidence", "T4.1, T5.2"],
  ["T4.1", "Design verification plan and report", "Approved requirements, test criteria and reviewed results", "T2.10, T4.4, T4.6"],
  ["T4.2", "Bring-Up and EOL workbook", "HSI, prototype PCB, test limits and jig contract", "T4.4"],
  ["T4.3", "Fixture design and wiring", "BOM, pinout, jig contract and calibration inputs", "T4.2, T4.4"],
  ["T4.4", "Unit evidence, NCR and retest", "Workbook, ready fixture and recorded unit results", "T4.8, P4"],
  ["T4.5", "Process flow, PFMEA and control plan", "Manufacturing process, CTQs and fixtures", "T4.4, T5.1"],
  ["T4.6", "Pre-compliance and homologation", "Revision-linked design, BOM and lab results", "T2.10, T5.2"],
  ["T4.7", "ESD and calibration", "Workstation and instrument verification records", "T4.2, T4.4, T4.5"],
  ["T4.8", "Lessons learned and RMA", "Unit history, failure evidence and retests", "T2.8, T4.5"],
  ["T5.1", "Quick-start SOP", "Released operating instructions and shared visuals", "Plant operators"],
  ["T5.2", "OEM installation and user manual", "Released design, test evidence and shared visuals", "OEM and service teams"],
] as const;

export function buildProjectDeliverableDependencies(projectReference: string, stage: string | null | undefined) {
  return {
    blockers: ["Project owners to confirm applicable dependencies and critical path"],
    sections: [
      { title: "Project and stage", rows: [["Project", projectReference, stage || "Stage not recorded"]] },
      { title: "Required deliverable handoffs", rows: dependencies.map(([id, title, upstream, downstream]) => [
        `${id} · ${title}`, upstream, `Downstream: ${downstream}`,
      ]) },
    ],
  };
}
