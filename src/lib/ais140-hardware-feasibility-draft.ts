import type { InputSheet } from "./project-inputs";
import { normalizeFrozenRequirementSourceNote } from "./hardware-requirement-trace";

export type AIS140FeasibilitySection = { title: string; rows: string[][] };
export type AIS140HardwareFeasibilityDraft = { sections: AIS140FeasibilitySection[]; missingFields: string[] };

import { pinoutHold, pinoutObservedHash } from "./ais140-pcb-review";
const amendment3Source = "AIS-140 Amendment 3 (04/2026) · Final 1779276238_6_AIS-140 with Amd 3.pdf · Rev 01 · SHA-256 f9197770a201e305e76a08235bdcfb2954a2dc6c0ee120a7a123ebba2f5fb5e7";
const workbookHold = "Document Control must reconcile the Bring-up and EOL workbook with the inventory before using limits or recipes. Inspected SHA-256 47A4D10AFA101E5F3EFD2BF327ED4BBDC4E517F49DBF1F8CC7A4FA9A240433FD";
const candidateReferences = [
  ["TCU-03 PRS", "HLPL-PRS-EHW-002 · Rev A", "Reference candidate only; not the selected project configuration."],
  ["System architecture", "TCU-03 AIS140 System Architecture · Rev A", "Reference candidate only; confirms no project architecture decision."],
  ["Hardware/software interface", "HLPL-HSI-EHW-009 · Rev 0.4 · TCU-EG-03 · BOT V3.3.5 / TOP V3.0.5", "Reference candidate only; verify exact board, firmware and connector variants."],
  ["BOT BOM · standalone", "TCU-03_AIS-140_BOT-BOM_V3.3.5_CAN-FW-TBD.xlsx · HLPL-BOT3.0-BOM-EHW-004 · SHA-256 F095E51F914BED1BDB86DD7D1B90CFE63DFECF3CD46C8B60B84632C36CD9A775", "BOT V3.3.5 parts are reference candidates. X-Y DATA points to an old external pick-and-place file, says Not in VersionControl and contains #ERROR!; not a controlled released build package."],
  ["TOP/BOT BOM · EG915", "TCU-03_AIS-140_TOP-BOT-BOM_EG915_CAN-FW-TBD.xlsx · SHA-256 422B288B67A94F092F50BBD5591682637ED9B5E412C080AD866C1059248F62A6", "Candidate sheets conflict: the 0.1 µF part is 18 pcs / 18 designators on the BOT tab vs 22 pcs / 16 designators on Sheet2; Sheet2 short quantity contains #REF!. Prices and stock have no current quote date, currency or project approval."],
  ["Connector pinout · 16/20 pin", "TCU-03_AIS-140_Connector-Pinout_16Pin-20Pin_CAN-FW-TBD.xlsx · SHA-256 51FBB88286FCDAFBEE8BDEBC09E9A186BC453004C50F044071FD620E9FD68605", pinoutHold + " Observed SHA-256 " + pinoutObservedHash],
  ["Bring-up and EOL specification", "TCU-03_AIS-140_Bring-Up-and-EOL-Test-Spec_Rev0.1_CONTENT_FINAL.xlsx · Rev 0.1 · Inventory SHA-256 DBDA8F096405D2C4BB633A541B9C31B4959585D064D5A7C0E113A1F87E866D63", workbookHold + ". Six-sheet planning reference; source does not record production validation/release approval. Limits and firmware recipe inputs remain open; facility capability is not a DUT acceptance limit."],
  ["OTA command guide", "AIS-01-09102026-1", "Firmware candidate reference only; verify exact binary and supported commands."],
] as const;

const supplierReferenceSnapshot = [
  ["STM32G0B1CET6", "DigiKey India · observed 16 Dec 2026: 0 in stock; 52-week manufacturer lead time; Active lifecycle status.", "Reference BOM MPN only. Regional allocation is not established; do not substitute a similar STM32 suffix without EHW package/fit and Firmware compatibility approval. https://www.digikey.in/en/products/detail/stmicroelectronics/STM32G0B1CET6/18086164"],
  ["MCP2562T-E/SN", "Mouser · observed 16 Dec 2026: 8,785 in stock; 12-week factory lead time beyond available stock. Snapshot prices: USD 1.21 at qty 1, USD 1.01 at qty 25, USD 0.91 at qty 3,300.", "Reference MPN only. Region, import/tax, approved BOM quantity, quote validity and landed cost remain unconfirmed; not a supplier quotation or allocation. https://www.mouser.com/en/ProductDetail/Microchip-Technology/MCP2562T-E-SN?qs=eTPcRhULBzyVnEfrVUWSlA%3D%3D"],
  ["EG915UCNAC-N05-SNNSA", "Avnet APAC indexed listing · observed 16 Dec 2026: 0 in stock; 8-week factory lead time; minimum/multiple 500; quote required.", "Exact product row was not confirmed on the later-opened category page. Treat as a sourcing risk signal only; no quote, allocation or regulatory/region fit is established. https://www.avnet.com/apac/manufacturers/m/c/quectel-wireless-solutions/uncategorized/?locale=en_US&page=4"],
  ["L89 R2.0", "Reference BOM family has no complete orderable part number and does not identify L89(HA) versus L89(HB).", "No availability conclusion. Select exact variant, antenna, footprint and controlled drawing before checking a supplier listing; L89HB-S90 is not assumed to match. https://www.quectel.com/content/uploads/2024/03/Quectel_L89_R2.0_GNSS_Specification_V1.2-1.pdf · https://www.digikey.in/en/products/detail/quectel/L89HB-S90/13278292"],
] as const;

function requirementDisplayName(label: string, id: string) {
  const clean = label
    .replace(new RegExp(`^${id}\\s*[·:–-]\\s*`, "i"), "")
    .replace(/[?？]+$/, "")
    .replace(/^(?:what\s+(?:is|are)|is|are|does|do)\s+/i, "")
    .replace(/\s+required$/i, "")
    .replace(/^(?:the|a|an)\s+/i, "")
    .trim()
    .replace(/\b(gnss|rfid|ais[- ]?140|tcu|vcu|ecu|can|obd|rpm)\b/gi, term => ({
      gnss: "GNSS", rfid: "RFID", ais140: "AIS140", "ais-140": "AIS-140", "ais 140": "AIS 140",
      tcu: "TCU", vcu: "VCU", ecu: "ECU", can: "CAN", obd: "OBD", rpm: "RPM",
    }[term.toLowerCase()] ?? term))
    .replace(/^./, first => first.toUpperCase());
  return clean || label.trim() || id;
}

/** AIS140 G0_02 feasibility content derived only from the approved selected baseline.
 * It records known evidence boundaries without deciding reuse, sourcing, cost or feasibility.
 */
export function buildAIS140HardwareFeasibilityDraft(sheet: InputSheet | undefined): AIS140HardwareFeasibilityDraft | undefined {
  if (!sheet || sheet.status !== "Approved" || !sheet.project_record_id) return undefined;

  const selected = sheet.custom_parameters.flatMap(parameter => {
    const match = parameter.label.match(/^(INT-\d{4}|AIS140-[A-Z0-9-]+) · /i);
    const id = match?.[1]?.toUpperCase();
    const value = sheet.parameter_values[parameter.id];
    if (!id || !value) return [];
    return [{
      id,
      label: requirementDisplayName(parameter.label.replace(/^(?:INT-\d{4}|AIS140-[A-Z0-9-]+) · /i, "").trim(), id),
      applicable: value.required !== false,
      value: value.required === false ? value.exclusionReason?.trim() || "Approved as not applicable; rationale not recorded" : value.finalValue?.trim() || "No final value recorded in this approved revision",
      source: normalizeFrozenRequirementSourceNote(value.source?.trim() || sheet.source_record?.reference || "Source citation not recorded", sheet),
    }];
  });
  if (!selected.some(row => row.id === "AIS140-A3-TRAILER-ID")) return undefined;

  const baseline = `Approved / frozen · Rev ${sheet.revision} · v${sheet.version}`;
  const scopeRows = [
    ["Requirements decision", baseline, `Sheet ${sheet.id} · source record ${sheet.source_record_id} · ${sheet.updated_at}`],
    ["Feasibility outcome", "Not assessed · no authorized technical feasibility disposition is recorded in this draft.", "Gate G0_02 · authorized EHW, Firmware, Mechanical, Purchasing and QA reviews remain separate decisions."],
    ["Hardware variant and reuse", "Not selected · no board, top-board, connector or harness revision is designated by this draft.", "Record the exact controlled design IDs, revisions, checksums and approved compatibility evidence before reuse or new-design disposition."],
    ["Operating profile", selected.find(row => row.id === "INT-0047")?.value ?? "Not recorded in the approved selected requirements", "A nominal requirement value does not establish operating limits, transient protection, current budget or verified DUT capability."],
  ];

  const requirementRows = selected.map(row => [
    `${row.id} · ${row.label}`,
    row.applicable ? `Included — approved value: ${row.value}` : `Excluded — approved rationale: ${row.value}`,
    `Catalogue ID ${row.id} · Frozen baseline Rev ${sheet.revision} v${sheet.version} · ${row.source}`,
  ]);

  const sections: AIS140FeasibilitySection[] = [
    { title: "Assessment scope and frozen requirements", rows: scopeRows },
    { title: "Approved selected requirement inputs", rows: requirementRows },
    { title: "Controlled AIS140 source", rows: [
      ["Regulatory reference", amendment3Source, "Verified controlled original · pages 1 and 4 · clauses 3.1.1.15 and 3.1.1.27–28."],
      ["Amendment 3 interpretation", "The source permits 12 V DC and/or 24 V DC or vehicle battery and specifies the applicable trailer passive-tag RFID behavior. It does not choose a board, BOM, vehicle variant, firmware build, live endpoint or acceptance limits for this sample.", "Keep source scope distinct from approved project configuration and measured evidence."],
    ] },
    { title: "Reference revisions · not selected configuration", rows: candidateReferences.map(([name, revision, boundary]) => [name, revision, boundary]) },
    { title: "Reference component supply screen · observed 16 Dec 2026, not a project quote", rows: [
      ["Assessment boundary", "Time-stamped reference-MPN risk screen only; no part is selected for this project and no purchase, allocation, AVL or BOM cost is approved.", "Refresh against the exact approved BOM, requested quantity, region and a dated authorized-supplier quote before disposition."],
      ...supplierReferenceSnapshot.map(([mpn, snapshot, limitation]) => [mpn, snapshot, limitation]),
    ] },
    { title: "Hardware path comparison · G0_02 decision", rows: [
      ["Reuse TCU-EG-03 board set", "Candidate · HSI Rev 0.4 identifies BOT V3.3.5 / TOP V3.0.5; the reference pack also contains separate BOT and EG915 TOP/BOT BOM workbooks.", "Not selected. BOM sheets contain quantity/designator conflicts and unresolved CAN/FW fields; no approved compatibility evidence connects this board set to the selected trailer-RFID interface."],
      ["Reuse board + external RFID interface", "Conditional candidate · could avoid a new PCB only if an available connector, power budget, electrical interface and firmware data path are verified for the selected reader.", "Not evidenced by the linked pinout/HSI references. EHW and Firmware must cite exact compatible revisions and a controlled reader/interface specification."],
      ["Modify or develop a new PCB", "Fallback path if the selected TCU-EG-03 interfaces, electrical limits or layout cannot support the frozen requirements with a verified external interface.", "No project-specific schematic/layout, component selection, controlled revision or review is linked; this remains an option, not a design decision."],
      ["G0_02 disposition", "No hardware path selected in this draft. Keep the frozen requirements baseline unchanged while EHW, Firmware and Mechanical compare candidates.", "Purchasing can estimate cost only after the exact PCB/BOM variant, quantity basis and current dated supplier evidence are recorded."],
    ] },
    { title: "Department feasibility evidence to record", rows: [
      ["EHW", "Select reuse, modification or new hardware only after reviewing exact PCB, TOP/BOT, pinout, power and component revisions.", "No board compatibility or design feasibility approval is inferred from reference documents."],
      ["Firmware and interfaces", "Confirm exact firmware binary/hash, RFID reader contract, packet mapping, storage behavior and simulated TEST endpoint boundary.", "No live authority server or firmware capability is claimed."],
      ["Mechanical and manufacturing", "Confirm enclosure, connector/harness, mounting and manufacturing variant; link controlled drawing and station revisions.", "No fit, environmental or production readiness evidence is recorded here."],
      ["Purchasing and quality", "Attach current source-backed MPN/AVL, quotations, lifecycle/lead-time evidence, qualification requirements and approved verification criteria.", "No availability, cost, schedule or certification result is fabricated."],
    ] },
    { title: "Preliminary cost and decision", rows: [
      ["BOM, NRE and unit-cost basis", "Not estimated · no exact selected BOM, quantity basis, current quotations, currency or approved cost model is linked.", "Purchasing evidence required before a cost conclusion."],
      ["Recommendation", "Open technical assessment · do not declare feasible, reuse-approved, production-ready or certified from this draft.", "Authorized department decisions and linked evidence must be recorded in the project workflow."],
    ] },
  ];

  return {
    sections,
    missingFields: [
      pinoutHold,
      workbookHold,
      "Exact selected board / TOP / connector / harness revision and controlled originals",
      "Authorized reuse-versus-new-design review with compatibility evidence",
      "Exact firmware build, hash and approved RFID/backend interface contract",
      "Vehicle electrical limits, power budget and protection analysis",
      "Mechanical fit and applicable environmental limits",
      "Current MPN/AVL, supplier availability, quotations and cost basis",
      "Department feasibility findings and reviewer evidence",
      "Project-specific verification plan and QA-approved acceptance criteria",
    ],
  };
}
