// Planning dependencies from the SCMS Technical Deliverables and Auto-Drafting Master Spec, Parts I and II.
const dependencies = [
  ["T1.1", "Technical CRS", "Customer intake and SOR", "T1.2, T1.3"],
  ["T1.2", "Clarification log", "Open or conflicting CRS inputs", "T1.3"],
  ["T1.3", "Product requirements (PRS)", "Agreed customer scope and clarification dispositions; selected requirement IDs, values, units and source links. Keep unanswered or conflicting items visible for review", "T1.4, T1.5, T3.2, T4.1-P"],
  ["T1.4", "Functional targets", "Approved PRS and variant decisions", "T1.5, T2.2, T4.1-P"],
  ["T1.5", "System architecture (SAR / block diagram)", "Selected and locked PRS inputs; recorded architecture decisions; variant and reuse scope; tentative BOM clearly marked as unapproved, with source/revision and unresolved part data visible", "T2.1, T2.3, T2.7, T3.3"],
  ["T2.1", "Hardware–Software Interface", "Approved pinout, schematic, netlist and architecture revisions. Confirm voltage domains, diagnostics and firmware build compatibility", "T3.2, T3.4, T4.2, T4.3"],
  ["T2.2", "Product specification sheet", "Verified limits and firmware compatibility", "T5.1, T5.2"],
  ["T2.3", "Key part analysis", "Candidate parts and alternatives against PRS targets, component margins, qualification evidence and applicable variants", "T2.4, T2.6, T2.7"],
  ["T2.4", "Hardware DFMEA", "Architecture, parts and failure analysis", "T2.1, T2.8, T4.1-P, T4.5"],
  ["T2.5", "Worst-case circuit analysis", "Circuit netlist and approved component tolerances", "T2.7, T4.1-P"],
  ["T2.6", "Engineering BOM", "Start a tentative list from KPA candidates and quantities. Engineering release requires selected MPNs, manufacturer evidence, variant and released design revisions", "T2.10, T4.3, T4.5, P4"],
  ["T2.7", "Schematic, PCB layout and release package", "Approved schematic and layout source revisions; linked BOM and variant; completed ERC/DRC evidence and design review. Before these exist, show a source checklist/draft only; never imply a released design", "T2.10, T4.2"],
  ["T2.8", "Engineering change notice", "Proposed change and affected revisions", "T2.6, T2.7, T3.6, T4.1-P"],
  ["T2.9", "Mechanical CAD and FAI", "Interfaces, CAD and inspection plan", "T2.10, T4.3, T4.5, T5.2"],
  ["T2.10", "Prototype and hardware release", "PCB package, BOM, prototype and verification evidence", "T4.2, T4.6, P3"],
  ["T3.1", "Software development plan", "Project scope and platform resources", "T3.2, T3.3, P2"],
  ["T3.2", "Software requirements", "Approved PRS and co-signed HSI", "T3.3, T3.4, T3.7"],
  ["T3.3", "Software architecture", "Software requirements and platform constraints", "T3.4, T3.5, T3.6"],
  ["T3.4", "Test firmware and jig contract", "Firmware test image and supported HSI revision", "T4.2, T4.3"],
  ["T3.5", "SDK, flashing and OTA", "Toolchain, firmware build ID, signed image, target hardware revisions and tested rollback evidence", "T3.6, T5.2"],
  ["T3.6", "Production firmware and smoke test", "Signed binary, independent review and test evidence", "T4.4, T5.1, T5.2"],
  ["T3.7", "API, DBC and BLE integration", "Approved interface schemas and security evidence", "T4.1-P, T5.2"],
  ["T4.1-P", "Design Verification Plan (DVP)", "Selected and locked requirements; planned verification method and owner; acceptance criteria from controlled sources or a visible engineering-confirmation item. Draft the plan before execution; do not require results to create it", "T4.1-R, T2.10, T4.4, T4.6"],
  ["T4.1-R", "Design Verification Report (DVR)", "Approved DVP; identified DUT hardware/firmware configuration; calibrated equipment where applicable; recorded results and linked evidence with review/disposition. Never infer PASS from a planned test", "T2.10, T4.4, T4.6"],
  ["T4.2", "Bring-Up and EOL workbook", "HSI, prototype PCB, test limits and jig contract", "T4.4"],
  ["T4.3", "Fixture design and wiring", "BOM, pinout, jig contract and calibration inputs", "T4.2, T4.4"],
  ["T4.4", "Unit evidence, NCR and retest", "Unit serial and revision, approved workbook, calibrated fixture, measured values, logs, waveforms and NCR or retest disposition", "T4.8, P4"],
  ["T4.5", "Process flow, PFMEA and control plan", "Manufacturing process, CTQs and fixtures", "T4.4, T5.1"],
  ["T4.6", "Pre-compliance and homologation", "Revision-linked design, BOM and lab results", "T2.10, T5.2"],
  ["T4.7", "ESD and calibration", "Workstation and instrument verification records", "T4.2, T4.4, T4.5"],
  ["T4.8", "Lessons learned and RMA", "Unit history, failure evidence and retests", "T2.8, T4.5"],
  ["T5.1", "Quick-start SOP", "Released operating instructions and shared visuals", "Plant operators"],
  ["T5.2", "OEM installation and user manual", "Released configuration, wiring diagram, installation checks, verified operating limits and controlled visuals", "OEM and service teams"],
] as const;

const teams: Record<string,string> = {
  T1:"Sales / Engineering", T2:"Hardware", T3:"Firmware / Software", T4:"QA", T5:"Manufacturing / Service",
  "T2.3":"Hardware / Purchasing", "T2.6":"Hardware / Purchasing", "T2.9":"Mechanical",
  "T4.2":"Hardware / QA", "T4.3":"Manufacturing / Hardware", "T4.5":"Manufacturing / QA",
};
const handoffs: Record<string,string> = {
  "TECH-CRS":"T1.1","TECH-CLR":"T1.2","TECH-TRG":"T1.4",BOM:"T2.6",
  "TECH-PRS":"T1.3","EHW-PRS":"T1.3",ARCH:"T1.5",HSI:"T2.1",DATASHEET:"T2.2",
  "KEY-PARTS":"T2.3","OTA-GUIDE":"T3.5","DVP-PLAN":"T4.1-P","BRINGUP-MATRIX":"T4.2",
  "BRINGUP-SOP":"T4.2","STATION-WIRING":"T4.3","AIS140-INSTALL-GUIDE":"T5.2",
};
type RegisterDocument = {
  id:string; projectId?:string|undefined; departmentId?:string|undefined; uploadScope:string;
  template:string; draftReleaseStatus?:string|undefined;
  savedRequirementBaseline?:{projectRecordId:string;sheetId:string;revision:number;version:number;scope:string}|null|undefined;
};
export function buildProjectDeliverableDependencies(projectReference: string, stage: string | null | undefined,
  context?:{projectId:string;departmentId:string;documents:readonly RegisterDocument[]}) {
  const linked = context?.documents.flatMap(doc=>{
    const base=doc.savedRequirementBaseline;
    const code=handoffs[doc.template];
    if (!code || !base || doc.projectId!==context.projectId || base.projectRecordId!==context.projectId ||
        doc.departmentId!==context.departmentId || doc.uploadScope!=="internal") return [];
    const label = doc.template === "BOM" && doc.draftReleaseStatus === "Unissued"
      ? "Tentative BOM · planning only, no purchase or production authorization" : doc.template;
    return [[code+" · "+label, `${base.scope} Rev ${base.revision} v${base.version} · ${doc.draftReleaseStatus || "Release not recorded"}`,
      `Vault document ${doc.id} · Sheet ${base.sheetId}`]];
  }) ?? [];
  return {
    blockers: ["Project owners to confirm applicable dependencies and critical path"],
    sections: [
      { title: "Project and stage", rows: [["Project", projectReference, stage || "Stage not recorded"],
        ["Release audit", "Check source revisions, independent approvals, change history, outstanding NCRs and dispatch authorization.", "Keep release on hold until all applicable evidence is verified."],
        ["Scope", "Planning checklist. Confirm applicability and responsible teams before assigning work.", "Draft links do not establish approval or execution."]] },
      ...(linked.length ? [{title:"Department draft references",rows:linked}] : []),
      { title: "Required deliverable handoffs", rows: dependencies.map(([id, title, upstream, downstream]) => [
        `${id} · ${title}`, upstream, `Suggested team: ${teams[id] ?? teams[id.slice(0,2)]} · Downstream: ${downstream}`,
      ]) },
    ],
  };
}
