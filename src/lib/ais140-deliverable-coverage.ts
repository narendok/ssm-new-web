export type AIS140DeliverableSource = {
  id: string;
  sourceFile: string;
  family: string;
  templateTypes: readonly string[];
  /** Require a family-specific title cue as well as a compatible template. */
  titleMatch?: RegExp;
  support: "partial-draft" | "controlled-source";
  limitation: string;
};

/**
 * The user-provided TCU-AIS140 source pack is broader than the current portal
 * draft templates. Keep every current source visible in the project Vault and
 * label template coverage honestly; a saved draft is not a released output.
 */
export const AIS140_DELIVERABLE_SOURCES: readonly AIS140DeliverableSource[] = [
  { id: "prs", sourceFile: "TCU-03_AIS-140_HLPL-PRS-EHW-002_Product-Requirement-Specification_CONTENT_FINAL.docx", family: "Product requirements", templateTypes: ["EHW-PRS", "TECH-PRS"], titleMatch: /product requirement(?:s| specification)\b|\bPRS\b/i, support: "partial-draft", limitation: "Compare the selected parameter values and technical limits with the frozen revision." },
  { id: "architecture", sourceFile: "TCU-03_AIS-140_System-Architecture-Report_RevA_CONTENT_FINAL.docx", family: "System architecture", templateTypes: ["ARCH"], titleMatch: /system architecture/i, support: "partial-draft", limitation: "Editable Rev A outline and tables are present; selected board, firmware, external interface and block diagram evidence remain project-specific." },
  { id: "hsi", sourceFile: "TCU-03_AIS-140_HLPL-HSI-EHW-009_Hardware-Software-Interface_Rev0.4_CONTENT_FINAL.docx", family: "Hardware/software interface", templateTypes: ["HSI"], titleMatch: /hardware.{0,8}software interface|\bHSI\b/i, support: "partial-draft", limitation: "Draft uses approved requirements and reviewed source records; exact new-project board and pinout must be selected." },
  { id: "datasheet", sourceFile: "TCU-03_AIS-140_SSM-AIS140-001_Datasheet_CONTENT_FINAL.docx", family: "Datasheet", templateTypes: ["DATASHEET"], titleMatch: /datasheet/i, support: "partial-draft", limitation: "Draft is composed from the locked selected set; product claims, configuration details and release still require owner evidence and review." },
  { id: "installation-guide", sourceFile: "TCU-03_AIS-140_User-Manual-and-Installation-Guide_CONTENT_FINAL.docx", family: "User and installation guide", templateTypes: ["AIS140-INSTALL-GUIDE"], titleMatch: /user.{0,20}installation guide|installation guide/i, support: "partial-draft", limitation: "Portal draft preserves the reference outline and source hash; all vehicle wiring and install steps remain held until the exact hardware, harness, vehicle and safety approvals are linked." },
  { id: "key-parts", sourceFile: "TCU-03_AIS-140_Key-Part-Analysis_CONTENT_FINAL.docx", family: "Key-parts analysis", templateTypes: ["KEY-PARTS"], titleMatch: /key[ -]part(?:s)? analysis/i, support: "partial-draft", limitation: "Project-specific component selections remain unapproved until exact revisions, BOM and qualification evidence are reviewed; TCU-03 values stay reference-only." },
  { id: "bot-bom", sourceFile: "TCU-03_AIS-140_BOT-BOM_V3.3.5_CAN-FW-TBD.xlsx", family: "BOT bill of materials", templateTypes: ["BOT-REFERENCE", "BOM"], titleMatch: /^(?!.*\bTOP\b).*\bBOT\b.*\bBOM\b|^(?!.*\bTOP\b).*\bBOM\b.*\bBOT\b/i, support: "partial-draft", limitation: "BOM workbook support exists; source has formula/reference defects and needs exact board revision, alternates and approval." },
  { id: "top-bot-bom", sourceFile: "TCU-03_AIS-140_TOP-BOT-BOM_EG915_CAN-FW-TBD.xlsx", family: "TOP/BOT bill of materials", templateTypes: ["ASSEMBLY-REFERENCE", "BOM"], titleMatch: /\bTOP\b.*\bBOT\b.*\bBOM\b|\bTOP\/BOT\b.*\bBOM\b/i, support: "partial-draft", limitation: "BOM workbook support exists; TOP/BOT applicability and broken source references need owner reconciliation." },
  { id: "pinout", sourceFile: "TCU-03_AIS-140_Connector-Pinout_16Pin-20Pin_CAN-FW-TBD.xlsx", family: "Connector and pinout", templateTypes: ["PINOUT-REFERENCE", "HSI", "BRINGUP-MATRIX"], titleMatch: /pinout|connector.{0,12}mapping/i, support: "partial-draft", limitation: "Pinout tables can be reviewed in HSI/bring-up; one exact board and harness variant must be selected." },
  { id: "bringup-eol-workbook", sourceFile: "TCU-03_AIS-140_Bring-Up-and-EOL-Test-Spec_Rev0.1_CONTENT_FINAL.xlsx", family: "Bring-up and EOL workbook", templateTypes: ["BRINGUP-MATRIX", "EOL"], titleMatch: /bring.?up.{0,40}(?:eol|test|workbook)|(?:eol|test).{0,40}bring.?up/i, support: "partial-draft", limitation: "Portal evidence workbook is editable; compare all six source tabs, including the full Test Parameters matrix." },
  { id: "eol-facility", sourceFile: "TCU-03_AIS-140_EOL-Facility-Setup_CAN-FW-TBD.xlsx", family: "EOL facility setup", templateTypes: ["STATION-WIRING"], titleMatch: /eol facility|facility setup|station.{0,12}fixture/i, support: "partial-draft", limitation: "Station wiring draft is available; facility capability must remain separate from DUT acceptance limits." },
  { id: "eol-sop", sourceFile: "TCU-03_AIS-140_EOL-Functional-Testing-SOP_Rev01_CONTENT_FINAL.docx", family: "EOL functional test SOP", templateTypes: ["EOL-SOP"], titleMatch: /eol.{0,30}(?:sop|functional test)|(?:sop|functional test).{0,30}eol/i, support: "partial-draft", limitation: "AIS140-specific draft preserves all 27 source headings and 19 table schemas and traces the frozen requirement set; exact board, firmware, station, operating limits, physical results, clarifications and release remain open." },
  { id: "device-bringup", sourceFile: "TCU-03_AIS-140_Device-Bring-Up-Procedure_Rev0.1_CONTENT_FINAL.docx", family: "Device bring-up procedure", templateTypes: ["BRINGUP-SOP"], titleMatch: /device bring.?up|bring.?up procedure/i, support: "partial-draft", limitation: "Procedure draft is available; DUT, board/firmware revisions and measured run evidence must be recorded." },
  { id: "ota-guide", sourceFile: "TCU-03_AIS-140_OTA-Command-Guide_CAN-FW-TBD.xlsx", family: "OTA command guide", templateTypes: ["OTA-GUIDE"], titleMatch: /ota.{0,20}command guide|firmware command guide/i, support: "partial-draft", limitation: "The guide reproduces all eight workbook tabs and 24 source command rows. The source conflicts on RFIDTAG availability; no exact project firmware binary is selected, so command and RFID support remain unverified." },
  { id: "ecn", sourceFile: "TCU-03_AIS-140_ECN-Shared-BOT_Rev0.1_CONTENT_FINAL.docx", family: "Engineering change notice", templateTypes: ["ECR", "ECO"], titleMatch: /\bECN\b|engineering change notice/i, support: "partial-draft", limitation: "Generic ECR/ECO templates exist; this sample needs its own exact change and evidence before an AIS140 ECN is drafted." },
  { id: "lessons-learned", sourceFile: "TCU-03_AIS-140_Shared-BOT-Lessons-Learned_Rev0.1_CONTENT_FINAL.docx", family: "Lessons learned", templateTypes: ["LESSONS-REVIEW"], titleMatch: /lessons learned/i, support: "partial-draft", limitation: "Review each historical finding for applicability before assigning corrective work." },
  { id: "technical-specs", sourceFile: "AIS-140 Tracker_TechnicalSpecs_15042026.pptx", family: "Technical specification presentation", templateTypes: ["SPEC-DECK"], titleMatch: /technical specification presentation/i, support: "partial-draft", limitation: "Internal slide draft only. Product claims and images require applicable evidence." },
  { id: "panic-image", sourceFile: "Ais140_panic_Image_45v3vf45v3vf45v3.png", family: "Panic interface image", templateTypes: [], support: "controlled-source", limitation: "Image attachment only; it is not an electrical or acceptance specification." },
];

export const trackerWork: Record<string, {owner:string; template?:string; next?:string}> = {
  prs:{owner:"Sales / EHW",template:"TECH-PRS"},
  architecture:{owner:"EHW / Firmware",template:"ARCH"},
  hsi:{owner:"EHW / Firmware",template:"HSI"},
  datasheet:{owner:"EHW",template:"DATASHEET"},
  "installation-guide":{owner:"EHW / QA",template:"AIS140-INSTALL-GUIDE"},
  "key-parts":{owner:"EHW / Purchasing",template:"KEY-PARTS"},
  "bot-bom":{template:"BOT-REFERENCE",owner:"EHW / Purchasing",next:"Reconcile BOT schematic, PCB revision and alternate parts."},
  "top-bot-bom":{template:"ASSEMBLY-REFERENCE",owner:"EHW / Purchasing",next:"Confirm TOP applicability and reconcile both PCB exports."},
  pinout:{template:"PINOUT-REFERENCE",owner:"EHW",next:"Match the connector drawing to the board netlist and harness revision."},
  "bringup-eol-workbook":{owner:"EHW / QA",template:"BRINGUP-MATRIX"},
  "eol-facility":{owner:"Manufacturing / QA",template:"STATION-WIRING"},
  "eol-sop":{owner:"Manufacturing / QA",template:"EOL-SOP"},
  "device-bringup":{owner:"EHW",template:"BRINGUP-SOP"},
  "ota-guide":{owner:"Firmware",template:"OTA-GUIDE"},
  ecn:{owner:"Engineering / QA",next:"Identify a change request and affected revisions before drafting."},
  "lessons-learned":{owner:"QA",template:"LESSONS-REVIEW",next:"Review applicability and assign actions for relevant findings."},
  "technical-specs":{template:"SPEC-DECK",owner:"Sales / EHW",next:"Trace each proposed claim to a locked value or reviewed design."},
  "panic-image":{owner:"EHW",next:"Confirm applicability and link the approved interface drawing."},
};

export type AIS140CoverageDocument = {
  id: string;
  projectId?: string | null | undefined;
  title: string;
  type?: string;
  /** Lightweight metadata projection used in Vault lists; the full snapshot is lazy-loaded. */
  aiAssisted?: boolean;
  manual?: boolean;
  draftType?: string | null | undefined;
  revision?: string | undefined;
  requirementRevision?: number | undefined;
  updatedAt?: string | undefined;
  savedRequirementBaseline?: {sheetId:string; projectRecordId:string; scope:string; revision:number; version:number} | null | undefined;
  draftReleaseStatus?: string | undefined;
  autoDraftSnapshot?: { templateType?: string | null; sourceReference?: string | null; sourceFamilyIds?: string[] | null } | undefined;
};

export function coverageBaseline(doc: AIS140CoverageDocument) {
  const b = doc.savedRequirementBaseline;
  if (!b || !b.projectRecordId?.trim() || !b.sheetId?.trim() || !b.scope?.trim() ||
      (doc.projectId !== undefined && doc.projectId !== b.projectRecordId) ||
      !Number.isSafeInteger(b.revision) || b.revision < 1 || !Number.isSafeInteger(b.version) || b.version < 1 ||
      (doc.requirementRevision !== undefined && doc.requirementRevision !== b.revision)) {
    return {key:"unknown", label:"Exact baseline unavailable"};
  }
  return {
    key: [b.projectRecordId, b.sheetId, b.scope, b.revision, b.version].join("/"),
    label: `${b.scope} Rev ${b.revision} · v${b.version} · ${b.sheetId.slice(0,8)}`,
  };
}

export function isAIS140Project(reference: string, title: string): boolean {
  return /ais\s*-?\s*140/i.test(`${reference} ${title}`);
}

function matchesSourceFamily(source: AIS140DeliverableSource, document: AIS140CoverageDocument): boolean {
  const templateType = document.autoDraftSnapshot?.templateType ?? document.draftType ?? "";
  if (!source.templateTypes.includes(templateType)) return false;
  if (templateType==="BOT-REFERENCE" || templateType==="ASSEMBLY-REFERENCE") return true;
  if (document.autoDraftSnapshot?.sourceFamilyIds?.includes(source.id)) return true;
  const identity = `${document.title} ${document.autoDraftSnapshot?.sourceReference ?? ""}`;
  return Boolean(source.titleMatch?.test(identity));
}

export function ais140DeliverableCoverage(documents: readonly AIS140CoverageDocument[]) {
  const matchedDraftIds = new Set(documents.filter((document) => AIS140_DELIVERABLE_SOURCES.some((source) => matchesSourceFamily(source, document))).map((document) => document.id));
  return AIS140_DELIVERABLE_SOURCES.map((source) => ({
    ...source,
    drafts: documents.filter((document) => matchesSourceFamily(source, document)),
    relatedDrafts: source.templateTypes.length
      ? documents.filter((document) => {
          const templateType = document.autoDraftSnapshot?.templateType ?? document.draftType ?? "";
          return source.templateTypes.includes(templateType) && !matchedDraftIds.has(document.id);
        })
      : [],
  }));
}

/** Shared requirements identity only. A matching baseline does not establish a citation. */
export function baselineDraftGroups(documents: readonly AIS140CoverageDocument[]) {
  const stages = [
    {name:"CRS", types:["TECH-CRS"], need:"Customer scope"},
    {name:"PRS", types:["TECH-PRS","EHW-PRS"], need:"Locked parameters"},
    {name:"DVP", types:["DVP-PLAN"], need:"Test criteria"},
    {name:"Tentative BOM + Key Part Selection", types:["BOM","KEY-PARTS"], need:"Engineering and Purchasing"},
    {name:"SAR", types:["ARCH"], need:"Architecture decision"},
    {name:"HSI", types:["HSI"], need:"Interfaces"},
    {name:"Bring-Up & EOL", types:["BRINGUP-MATRIX"], need:"Bench and station"},
  ];
  const groups = new Map<string,{label:string; steps:{name:string; need:string; drafts:AIS140CoverageDocument[]}[]}>();
  for(const doc of documents){
    const index=stages.findIndex(s=>s.types.includes(doc.autoDraftSnapshot?.templateType ?? doc.draftType ?? ""));
    if(index<0)continue;
    const {key,label}=coverageBaseline(doc);
    if(key==="unknown")continue;
    if(!groups.has(key))groups.set(key,{label,steps:stages.map(({name,need})=>({name,need,drafts:[]}))});
    groups.get(key)!.steps[index]!.drafts.push(doc);
  }
  for(const group of groups.values()){
    const parts=group.steps.find(s=>s.name==="Tentative BOM + Key Part Selection");
    if(!parts?.drafts.length)continue;
    const isBom=(d:AIS140CoverageDocument)=>(d.autoDraftSnapshot?.templateType??d.draftType)==="BOM";
    parts.drafts.sort((a,b)=>Number(isBom(b))-Number(isBom(a)));
    if(!parts.drafts.some(isBom)){
      parts.name="Key Part Selection";
      parts.need="Standalone analysis only";
    }
  }
  return Array.from(groups,([key,group])=>({key,...group}));
}
