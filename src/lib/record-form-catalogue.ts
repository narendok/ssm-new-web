import { bringUpTestStages } from "./hardware-engineering-sources";

export type RecordField = { key: string; label: string; required?: boolean; kind?: "text" | "date" | "select"; options?: string[]; master?: "people" | "suppliers" | "parts" | "products" | "projects" | "customers" | "locations" | "routes" | "documentTypes"; readOnly?: boolean; automaticValue?: string; automaticLabel?: string };
export type RecordFormSpec = { types: string[]; fields: RecordField[]; sourceSpec?:RecordFormSpec };
export type RecordAttachmentSpec = { documentType: string; label: string; accept: string; stageCode: string };
export type ProjectLinkMode = "none" | "optional" | "required";
export function projectLinkModeForRecordType(
  department: string,
  type: string,
  stages: readonly { department: string; exitTypes: readonly string[] }[] = [],
): ProjectLinkMode {
  if (!type) return "none";
  const code = department.toUpperCase();
  if (code === "SAL" && type === "Enquiry") return "none";
  const stageBound = stages.some(stage => stage.department.toUpperCase() === code && stage.exitTypes.includes(type));
  if (stageBound) return "required";
  // Ordinary HR records stay departmental. Configured exit evidence belongs to its project.
  if (["HR", "HROPS", "HR/OPS"].includes(code)) return "none";
  if (["Fixture wiring", "Pinout schedule", "DFMEA", "Station calibration review", "Station qualification review", "Bring-up procedure", "Test specification", "Unit test record", "Unit retest", "Dispatch sign-off"].includes(type)) return "required";
  if (code === "SAL" && ["Opportunity", "Order", "Handover"].includes(type)) return "optional";
  const spec = recordFormSpec(code);
  const projectField = spec?.fields.find(field => field.key === "projectId" || field.key === "project_id" || field.master === "projects");
  if (!projectField) return "none";
  return projectField.required ? "required" : "optional";
}
const auditStatuses = ["Draft", "Planned", "Scheduled", "In progress", "Awaiting closure", "Closed", "Overdue"];
const automaticHardwareStages: Record<string, { code: string; label: string }> = {
  PRS: { code: "HW_02", label: "HW_02 · Hardware PRS baseline" },
  "Hardware tracker": { code: "HW_01", label: "HW_01 · Hardware requirement capture" },
  Schematic: { code: "HW_15", label: "HW_15 · Schematic preparation" },
  BOM: { code: "HW_19", label: "HW_19 · Tentative BOM and sourcing analysis" },
  "Gerber release": { code: "HW_24", label: "HW_24 · Prototype fabrication package" },
  "STEP clearance": {code:'HW_17',label:'HW_17 · Enclosure CAD / clearance'},
  "Firmware release": {code:'FW_12',label:'FW_12 · Firmware release candidate'},
  Certificate:{code:'C14',label:'C14 · Official certificate evidence'},
};
export function hardwareStageForRecordType(type: string) {
  const code=type.match(/^Stage evidence · ((?:G\d|HW|FW|SW)_\d{2})$/)?.[1];
  return automaticHardwareStages[type] || (code ? {code,label:`${code} · stage evidence`} : undefined);
}
const hardwareAttachments: Record<string, RecordAttachmentSpec> = {
  PRS: { documentType: "Technical document", label: "PRS original file", accept: ".pdf,.doc,.docx,.xlsx,.csv", stageCode: "HW_02" },
  "Hardware tracker": { documentType: "Technical document", label: "Tracker source file", accept: ".xlsx,.csv,.pdf", stageCode: "HW_01" },
  Schematic: { documentType: "Schematic PDF", label: "Schematic original file", accept: ".pdf,.sch,.kicad_sch,.dsn,.zip,.png,.jpg,.jpeg", stageCode: "HW_15" },
  BOM: { documentType: "BOM", label: "BOM original file", accept: ".xlsx,.csv,.pdf", stageCode: "HW_19" },
  "Gerber release": { documentType: "Gerber ZIP", label: "Gerber package", accept: ".zip", stageCode: "HW_24" },
  "STEP clearance": {documentType:'STEP model',label:'STEP / CAD original file',accept:'.step,.stp,.stl,.3mf,.zip,.pdf',stageCode:'HW_17'},
  "Firmware release": {documentType:'Firmware binary',label:'Firmware original file',accept:'.bin,.hex,.elf,.zip,.pdf',stageCode:'FW_12'},
  Certificate:{documentType:'Certificate',label:'Certificate original file',accept:'.pdf,.zip,.png,.jpg,.jpeg',stageCode:'C14'},
};
export function hardwareAttachmentForRecordType(type: string) {
  const stage=type.startsWith('Stage evidence · ')?hardwareStageForRecordType(type):undefined;
  return hardwareAttachments[type] || (stage ? {documentType:'Technical document',label:'Supporting original file',accept:'.pdf,.doc,.docx,.xlsx,.csv,.zip,.step,.stp,.bin,.hex,.png,.jpg,.jpeg',stageCode:stage.code} : undefined);
}
export function recordAttachmentAllowedAtStage(
  type: string,
  projectStageCode: string,
  canonicalStages: readonly { stageCode: string }[],
): boolean {
  const attachment = hardwareAttachmentForRecordType(type);
  if (!attachment || !projectStageCode) return false;
  const projectStageIndex = canonicalStages.findIndex(stage => stage.stageCode === projectStageCode);
  const attachmentStageIndex = canonicalStages.findIndex(stage => stage.stageCode === attachment.stageCode);
  return projectStageIndex >= 0 && attachmentStageIndex >= 0 &&
    attachmentStageIndex <= projectStageIndex && attachmentStageIndex >= projectStageIndex - 1;
}
const automaticQualityStages: Record<string, string> = {
  "APQP gate": "APQP",
  "DVP&R": "DVP&R",
  IQC: "IQC",
  IPQC: "IPQC",
  FQC: "FQC",
  "8D CAPA": "8D",
  Certificate: "Certificate",
};
export function qualityStageForRecordType(type: string) {
  return automaticQualityStages[type];
}
export const formSpecs: Partial<Record<string, RecordFormSpec>> = {
  home: {
    types: ["Task"],
    fields: [
      { key: "controlledNumber", label: "Task number", required: true },
      { key: "title", label: "Task title", required: true },
      {
        key: "priority",
        label: "Priority",
        required: true,
        kind: "select",
        options: ["Low", "Normal", "High", "Critical"],
      },
      { key: "dueDate", label: "Due date", kind: "date" },
    ],
  },
  rnd: {
    types: ["Project", "Part", "BOM", "Prototype", "Engineering change", "Design review"],
    fields: [
      { key: "controlledNumber", label: "Project code", required: true },
      { key: "title", label: "Project title", required: true },
      {
        key: "category",
        label: "Type / category",
        required: true,
        kind: "select",
        options: ["New product", "Variant", "Research", "Sustaining engineering"],
      },
      { key: "product", label: "Product", master: "products" },
      { key: "owner", label: "Owner", master: "people" },
      {
        key: "stage",
        label: "Stage",
        required: true,
        kind: "select",
        options: ["Concept", "Requirements", "Prototype", "Verification", "Released"],
      },
      { key: "targetDate", label: "Target date", kind: "date" },
      { key: "location", label: "Location", required: true, master: "locations" },
    ],
  },
  stores: {
    types: [
      "Purchase request",
      "Part",
      "Supplier",
      "RFQ",
      "Purchase order",
      "Receiving",
      "Stock movement",
    ],
    fields: [
      { key: "controlledNumber", label: "Purchase request number", required: true },
      { key: "title", label: "Request title", required: true },
      { key: "supplier", label: "Supplier", master: "suppliers" },
      { key: "part", label: "Part", master: "parts" },
      { key: "location", label: "Delivery location", required: true, master: "locations" },
      { key: "dueDate", label: "Required date", kind: "date" },
    ],
  },
  production: {
    types: ["Production order", "Production test", "Release", "Dispatch"],
    fields: [
      { key: "controlledNumber", label: "Production order number", required: true },
      { key: "title", label: "Production order title", required: true },
      { key: "route", label: "Production route", master: "routes" },
      { key: "location", label: "Location", required: true, master: "locations" },
      { key: "targetDate", label: "Planned completion", kind: "date" },
    ],
  },
  quality: {
    types: ["Inspection", "NCR", "CAPA", "Quality review"],
    fields: [
      { key: "controlledNumber", label: "Inspection number", required: true },
      { key: "title", label: "Inspection title", required: true },
      { key: "location", label: "Location", required: true, master: "locations" },
      { key: "targetDate", label: "Target closure", kind: "date" },
    ],
  },
  sales: {
    types: ["Enquiry", "Opportunity", "Order", "Handover"],
    fields: [
      { key: "controlledNumber", label: "Enquiry number", required: true },
      { key: "title", label: "Enquiry title", required: true },
      { key: "customer", label: "Customer", master: "customers" },
      { key: "targetDate", label: "Target date", kind: "date" },
      { key: "location", label: "Location", required: true, master: "locations" },
    ],
  },
  people: {
    types: ["Person", "Training", "Leave", "Asset"],
    fields: [
      { key: "controlledNumber", label: "Person number", required: true },
      { key: "title", label: "Name", required: true },
      { key: "location", label: "Location", required: true, master: "locations" },
      { key: "dueDate", label: "Due date", kind: "date" },
    ],
  },
  ehw: {
    types: ["PRS", "Hardware tracker", "Schematic", "BOM", "Gerber release", "Fixture wiring", "Pinout schedule", "DFMEA", "Bring-up procedure"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      {
        key: "hwStage",
        label: "HW stage",
        required: true,
        kind: "select",
        options: Array.from(
          { length: 37 },
          (_, index) => `HW_${String(index + 1).padStart(2, "0")}`,
        ),
      },
      { key: "projectId", label: "Project ID", master: "projects" },
      { key: "location", label: "Location", required: true, master: "locations" },
    ],
  },
  esw: {
    types: ["Software gate", "HSI register", "CI/CD telemetry", "Firmware release"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      {
        key: "gate",
        label: "SDLC gate",
        required: true,
        kind: "select",
        options: Array.from({ length: 12 }, (_, index) => `G${index}`),
      },
      { key: "projectId", label: "Project ID", master: "projects" },
    ],
  },
  mech: {
    types: ["STEP clearance", "2D drawing", "Mold tooling", "Mechanical release"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      { key: "projectId", label: "Project ID", master: "projects" },
      { key: "location", label: "Location", required: true, master: "locations" },
    ],
  },
  pur: {
    types: [
      "Rapid prototype request",
      "Mass production request",
      "ASL/ACML",
      "F-PUR-10",
      "F-PUR-16",
      "PPAP Level 3",
    ],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      { key: "supplier", label: "Supplier", master: "suppliers" },
    ],
  },
  qa: {
    types: ["APQP gate", "DVP&R", "IQC", "IPQC", "FQC", "8D CAPA", "Certificate", "Station calibration review", "Station qualification review", "Test specification", "Unit test record", "Unit retest", "Dispatch sign-off"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      {
        key: "qualityStage",
        label: "Quality stage",
        required: true,
        kind: "select",
        options: ["APQP", "DVP&R", "IQC", "IPQC", "FQC", "8D"],
      },
    ],
  },
  emf: {
    types: ["Line startup checklist", "PFD", "PFMEA", "Control plan", "Fixture wiring", "Unit test record", "Unit retest"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      { key: "location", label: "Location", required: true, master: "locations" },
    ],
  },
  tst: {
    types: ["EOL test run", "Test jig", "QR label batch", "FPY review"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      { key: "serialRange", label: "Serial range" },
      { key: "fpy", label: "First-pass yield %" },
    ],
  },
  fin: {
    types: ["Commercial billing", "PO & GRN validation", "Receivables review", "Tax close"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      { key: "ageingDays", label: "Ageing days" },
    ],
  },
  sit: {
    types: ["Server telemetry", "Backup review", "IT support ticket", "Service case follow-up", "Field service / RMA assessment", "ISMS control"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      { key: "service", label: "Service / asset" },
    ],
  },
  hrops: {
    types: ["Skill matrix", "Training need", "License alert", "DMAIC tollgate", "Asset"],
    fields: [
      { key: "controlledNumber", label: "Controlled number", required: true },
      { key: "title", label: "Title", required: true },
      { key: "owner", label: "Owner", master: "people" },
      { key: "assetTag", label: "Asset tag", required: true },
      { key: "serialNumber", label: "Serial number", required: true },
      { key: "category", label: "Asset category", required: true },
      { key: "manufacturer", label: "Manufacturer" },
      { key: "model", label: "Model" },
    ],
  },
  audit: {
    types: [
      "Audit programme",
      "Internal audit plan",
      "Supplier audit plan",
      "Customer audit plan",
      "Audit finding",
      "Corrective / preventive action",
      "Management review",
      "Improvement action",
      "Controlled document",
    ],
    fields: [
      { key: "controlledNumber", label: "Audit / document number", required: true },
      { key: "title", label: "Title", required: true },
      {
        key: "auditStatus",
        label: "Workflow status",
        required: true,
        kind: "select",
        options: auditStatuses,
      },
      {
        key: "auditType",
        label: "Plan / finding type",
        required: true,
        kind: "select",
        options: ["Internal", "Supplier", "Customer", "Controlled document", "Management review"],
      },
      {
        key: "classification",
        label: "Finding / classification",
        kind: "select",
        options: [
          "Observation",
          "Minor nonconformity",
          "Major nonconformity",
          "Confidential",
          "Internal",
        ],
      },
      { key: "owner", label: "Owner", master: "people" },
      { key: "supplier", label: "Supplier", master: "suppliers" },
      { key: "customer", label: "Customer", master: "customers" },
      { key: "location", label: "Location", required: true, master: "locations" },
      { key: "targetDate", label: "Due / review date", kind: "date" },
    ],
  },
};

const aliases: Record<string, string> = { SAL: "sales", SALES: "sales", EHW: "ehw", FW: "esw", EFW: "esw", SW: "esw", CSW: "esw", MECH: "mech", PUR: "pur", STORES: "stores", QA: "qa", QUALITY: "quality", EMF: "emf", PRODUCTION: "production", FIN: "fin", SIT: "sit", HR: "hrops", HROPS: "hrops", OPS: "hrops", "HR/OPS": "hrops", AUDIT: "audit" };
// MMF uses its existing manufacturing deliverables, never the hardware fallback.
formSpecs["mmf"] = { types: ["Mechanical manufacturing process requirements", "Manufacturing feasibility", "Fit verification", "Manufacturing inspection"], fields: [{key:"title",label:"Title",required:true},{key:"location",label:"Location",required:true,master:"locations"},{key:"targetDate",label:"Due / review date",kind:"date"}] };
export function recordFormSpec(department: string, configuredTypes?:string[]): RecordFormSpec | undefined {
  const base=formSpecs[aliases[department.toUpperCase()] || department.toLowerCase()];
  return base && configuredTypes ? {...base,sourceSpec:base,types:[...new Set([...base.types,...configuredTypes])]} : base;
}
export function recordFields(spec: RecordFormSpec, type: string): RecordField[] {
  const fields = fieldsForRecordType(spec, type);
  if (!["Schematic", "BOM", "Pinout schedule", "Fixture wiring", "Firmware release"].includes(type)) return fields;
  return [...fields, {key:"productVariant", label:"Product variant · enter the exact locked variant or All variants"}];
}

function fieldsForRecordType(spec: RecordFormSpec, type: string): RecordField[] {
  const baseSpec=spec.sourceSpec||spec;
  if (type === "Certificate") return [...baseSpec.fields,
    {key:"certificateIdentifier",label:"Certificate number or controlled identifier"},
    {key:"certificateIssuer",label:"Issuing authority"},
    {key:"certificateConfiguration",label:"Exact approved product configuration, including applicable board and firmware revisions"},
    {key:"certificatePcbRevision",label:"PCB revision stated in the certificate scope"},
    {key:"certificatePinoutReference",label:"Approved pinout record reference for the certified PCB"},
    {key:"certificatePinoutRevision",label:"Approved pinout record revision"},
    {key:"certificateFirmwareBuild",label:"Firmware build stated in the certificate scope"},
    {key:"certificateFirmwareReference",label:"Approved firmware release reference for the certified build"},
    {key:"certificateFirmwareRevision",label:"Approved firmware release record revision"},
    {key:"certificateFirmwareNotApplicable",label:"Reviewed reason if the certified configuration has no firmware"},
    {key:"productVariant",label:"Exact product variant on the certificate"},
    {key:"requirementSheetId",label:"Approved requirement sheet ID"},
    {key:"requirementVersion",label:"Approved requirement sheet version"},
    {key:"certificateRequirementIds",label:"Applicable catalogue Master IDs, separated by semicolons"},
    {key:"certificateValidFrom",label:"Certificate valid from (UTC)",kind:"date"},
    {key:"certificateValidThrough",label:"Certificate valid through (UTC)",kind:"date"},
  ];
  if (type === "Test specification") return [
    {key:"testId",label:"Test ID",required:true},
    {key:"testStage",label:"Test stage",kind:"select",options:[...bringUpTestStages],required:true},
    {key:"netTestPoint",label:"Net or test point",required:true},
    {key:"testCondition",label:"Stimulus and test conditions",required:true},
    {key:"testAcceptanceKind",label:"Acceptance method",kind:"select",options:["Numerical tolerance","Functional observation"]},
    {key:"testFunctionalCriterion",label:"Functional pass criterion written as an observable outcome"},
    {key:"minimumTolerance",label:"Minimum accepted value"},
    {key:"maximumTolerance",label:"Maximum accepted value"},
  ];
  if (type === "Bring-up procedure") return [
    {key:"procedureReference",label:"Controlled procedure reference"},
    {key:"prePowerChecks",label:"Pre-power and isolation checks"},
    {key:"stopConditions",label:"Stop conditions"},
    {key:"safeShutdown",label:"Safe shutdown instructions"},
    {key:"jumperRestoration",label:"Shipping configuration restoration"},
    {key:"bringUpSteps",label:"Steps separated by ; — stage | action | tools | preconditions | expected observation | stop and recovery. Use Visual / ESD, Continuity, Power-up, Rail check, Programming, Functional checks, Restoration in order.",required:true},
  ];
  if (type === "Unit test record" || type === "Unit retest") return [
    {key:"serialNumber",label:"Unit serial number",required:true},
    ...(type === "Unit retest" ? [
      {key:"ncrReference",label:"NCR record reference",required:true},
      {key:"originalFailedRun",label:"Original failed run reference",required:true},
      {key:"previousTestRun",label:"Immediately preceding run reference",required:true},
    ] : []),
    {key:"result",label:"Recorded result",kind:"select",options:["PASS","FAIL","BLOCKED","NT","NA"],required:true},
    {key:"pcbSerialNumber",label:"PCB serial number"},
    {key:"operator",label:"Operator initials"},
    {key:"testDate",label:"Recorded test date and time"},
    {key:"runEnvironment",label:"Test environment",kind:"select",options:["Bench","End-of-line"]},
    {key:"testedProductModel",label:"EOL product or model code"},
    {key:"testedStationIdentifier",label:"EOL station ID"},
    {key:"testedProductionLine",label:"EOL production line"},
    {key:"testedProfileReference",label:"EOL test script or profile reference used"},
    {key:"testedProfileRevision",label:"EOL test script or profile revision used"},
    {key:"testedDeviceIdentity",label:"EOL device identity, including IMEI where applicable, or N/A: reason"},
    {key:"testedSimIdentity",label:"EOL SIM identity or profile, or N/A: reason"},
    {key:"testEvidence",label:"Controlled test evidence reference"},
    {key:"rawTestLogs",label:"Raw log reference"},
    {key:"waveformEvidence",label:"Waveform or instrument evidence reference"},
    {key:"unitMeasurementRows",label:"Test results — test ID | Master ID | actual reading or observation | unit | PASS/FAIL/BLOCKED/NT/NA | instrument or observation source | zoned timestamp | evidence | test specification reference | specification revision. Leave unit blank for an observation. Use one row per line."},
    {key:"testedPcbRevision",label:"PCB revision fitted during the run"},
    {key:"testedFirmwareRelease",label:"Approved firmware release reference"},
    {key:"testedFirmwareRevision",label:"Firmware record revision used"},
    {key:"testedFirmwareChecksum",label:"SHA-256 recorded during the run"},
    {key:"unitFirmwareNotApplicable",label:"Reason if no firmware was used"},
    {key:"testedFixture",label:"Approved fixture reference used"},
    {key:"testedFixtureRevision",label:"Fixture record revision used"},
    {key:"testedCalibration",label:"QA calibration review reference used"},
    {key:"testedCalibrationRevision",label:"QA calibration review revision used"},
  ];
  if (type === "Station calibration review") return [
    {key:"fixtureReference",label:"Approved fixture record reference",required:true},
    {key:"fixtureRevision",label:"Approved fixture record revision",required:true},
    {key:"calibrationEvidence",label:"Calibration certificates and instrument coverage",required:true},
    {key:"calibrationInstrumentIds",label:"Covered instrument IDs, separated by semicolons",required:true},
    {key:"calibrationValidFrom",label:"Calibration valid from (UTC)",kind:"date",required:true},
    {key:"calibrationValidThrough",label:"Earliest calibration expiry (UTC)",kind:"date",required:true},
  ];
  if (type === "Station qualification review") return [
    {key:"fixtureReference",label:"Approved fixture reference",required:true},
    {key:"fixtureRevision",label:"Approved fixture revision",required:true},
    {key:"qualificationStationRevision",label:"Station revision qualified",required:true},
    {key:"qualificationCalibrationReference",label:"QA calibration review reference used",required:true},
    {key:"qualificationCalibrationRevision",label:"QA calibration review revision used",required:true},
    {key:"qualificationDate",label:"Qualification date (UTC)",kind:"date",required:true},
    {key:"qualificationProduct",label:"Product configuration and revision qualified",required:true},
    {key:"qualificationBuild",label:"Firmware/software build qualified, or documented inapplicability",required:true},
    {key:"qualificationRecipe",label:"Test recipe and revision qualified",required:true},
    {key:"qualificationInstructions",label:"Work instruction and revision used",required:true},
    {key:"qualificationOperatorEvidence",label:"Operator readiness evidence reference",required:true},
    {key:"qualificationChallengeRows",label:"Known controls, one row per line — control ID | expected PASS or FAIL | observed PASS or FAIL | evidence reference. Record at least one of each.",required:true},
  ];
  if (type === "Dispatch sign-off") return [
    {key:"shippingConfiguration",label:"Released shipping configuration reference",required:true},
    {key:"overrideRemovalEvidence",label:"Controlled restoration evidence reference"},
    {key:"approvalEvidence",label:"QA sign-off evidence reference"},
    {key:"restorationVerified",label:"Overall restoration verified",kind:"select",options:["Yes","No"],required:true},
    {key:"dispatchRestorationRows",label:"Shipping restoration checklist",required:true},
  ];
  const failSafeRows = {key:"failSafeRows",label:"DFMEA rows separated by ; — driver or actuator output | boot state | brownout state | detected fault and safe state | DFMEA item. If reviewed as inapplicable, enter N/A: reason."};
  const evidenceStage=type.startsWith('Stage evidence · ')?hardwareStageForRecordType(type):undefined;
  if(evidenceStage)return [{key:'recordStage',label:'Stage · automatic',kind:'text',readOnly:true,automaticValue:evidenceStage.code,automaticLabel:evidenceStage.label},
    {key:'evidenceSummary',label:'Evidence / draft content',required:true},{key:'sourceReferences',label:'Source references'},{key:'assumptions',label:'Assumptions / unresolved items'},
    ...(evidenceStage.code === "HW_13" ? [failSafeRows] : [])];
  const fields = spec.fields
    .filter(field => !["title", "controlledNumber", "projectId"].includes(field.key) && field.master !== "locations")
    .map(field => {
      const automaticStage = baseSpec === formSpecs["ehw"] && field.key === "hwStage" ? hardwareStageForRecordType(type) : undefined;
      const automaticQualityStage = baseSpec === formSpecs["qa"] && field.key === "qualityStage" ? qualityStageForRecordType(type) : undefined;
      return automaticStage
        ? { ...field, label: "HW stage · automatic", kind: "text" as const, options: [], required: false, readOnly: true, automaticValue: automaticStage.code, automaticLabel: automaticStage.label }
        : automaticQualityStage
          ? { ...field, label: "Quality stage · automatic", kind: "text" as const, options: [], required: false, readOnly: true, automaticValue: automaticQualityStage, automaticLabel: `${automaticQualityStage} · determined by record type` }
        : field;
    });
  const stage=hardwareStageForRecordType(type);
  const powerTimingFields = [
    {key:"startupSequence",label:"Boot sequence and timing"},
    {key:"resetReleaseTiming",label:"Reset release timing and conditions"},
    {key:"watchdogWindow",label:"Watchdog service window with units and conditions"},
    {key:"watchdogServiceInterval",label:"Watchdog service interval with units and conditions"},
    {key:"shutdownSequence",label:"Shutdown order and timing"},
    {key:"wakeSources",label:"Wake sources"},
  ];
  if (type === "Schematic") return [
    ...fields,
    {key:"hardwareRevision",label:"PCB revision covered by this schematic"},
    {key:"oscillatorSource",label:"Clock source · crystal reference or internal oscillator, frequency and tolerance"},
    {key:"clockEvidence",label:"Clock circuit · schematic sheet, net and MCU datasheet reference"},
    {key:"mcuPartNumber",label:"Microcontroller part number"},
    {key:"mcuPackage",label:"Microcontroller package"},
    {key:"mcuCoreSupply",label:"Microcontroller core or logic supply and source rail"},
    {key:"mcuOperatingClock",label:"Microcontroller operating clock and conditions"},
    {key:"externalMemoryConfiguration",label:"External memory part, capacity and interface, or reviewed N/A reason"},
    {key:"removableStorageInterface",label:"Removable storage medium, interface and signals, or reviewed N/A reason"},
    {key:"railEnablePins",label:"Rail enable pins and polarity"},
    {key:"powerGoodTiming",label:"Power-good timing and conditions"},
    ...powerTimingFields,
    {key:"activeCurrentBudget",label:"Active current budget and conditions"},
    {key:"standbyCurrentBudget",label:"Standby current budget and conditions"},
    {key:"sleepCurrentBudget",label:"Sleep current budget and conditions"},
    {key:"deepSleepCurrentBudget",label:"Deep-sleep current budget and conditions"},
    {key:"analogScalingRows",label:"Analog rows separated by ; — ADC channel | signal | divider components with values | Vref | scaling equation | worst-case tolerance. If reviewed as inapplicable, enter N/A: reason."},
  ];
  if (type === "DFMEA" || type === "Design FMEA") return [...fields.filter(field => field.key !== "hwStage"), failSafeRows];
  if (type === "Firmware release" && stage) return [
    ...fields.filter(field=>field.key!=="gate"),
    {key:"recordStage",label:"Stage · automatic",kind:"text",readOnly:true,automaticValue:stage.code,automaticLabel:stage.label},
    {key:"firmwareRevision",label:"Firmware build or binary identity"},
    {key:"firmwareBuildDate",label:"Firmware build date",kind:"date"},
    {key:"firmwareChecksum",label:"Declared SHA-256"},
    {key:"firmwareClockSetup",label:"Clock initialization · source, PLL, dividers, startup and fallback"},
    {key:"supportedPcbRevision",label:"Supported PCB revision"},
    {key:"programmingInstructions",label:"Programming instructions"},
    {key:"commandProtocol",label:"Command protocol"},
    {key:"testModeEntry",label:"Test mode entry"},
    {key:"testModeExit",label:"Test mode exit and restoration"},
    {key:"expectedResponses",label:"Expected responses"},
    {key:"serialLoggingContract",label:"Serial logging contract"},
    {key:"wiredInterfaceType",label:"Wired interface for the release"},
    {key:"wiredDataRate",label:"Wired data rate with units"},
    {key:"wiredMessageDefinition",label:"Message or DBC specification reference"},
    ...powerTimingFields,
  ];
  if (type === "Pinout schedule") return [...fields,
    {key:"hardwareRevision",label:"PCB revision covered by this pinout"},
    {key:"pinMap",label:"Pinout or pinout document reference"},
    {key:"mcuPinRows",label:"MCU rows separated by ; — pin | net | INPUT/OUTPUT/BIDIRECTIONAL/ANALOG/HIGH-Z/POWER/NC | active state | pull | reset state | peripheral. Record None or N/A where reviewed."},
    {key:"connectorPinRows",label:"Connector rows separated by ; — assembly or boundary | assembly revision | connector | pin | signal | I/O type | electrical characteristics | function and notes. Use N/A: reason when no connector applies."},
    {key:"indicatorRows",label:"Indicator rows separated by ; — assembly | assembly revision | indicator ID | color | function | operating behavior | approved timing or N/A: reason. Use N/A: reason for the whole section when no indicator applies."},
    {key:"wiredInterfaceType",label:"Wired interface on this pinout"},
    {key:"wiredDataRate",label:"Wired data rate with units"},
    {key:"wiredTerminationPreference",label:"Approved termination preference"},
    {key:"programmingDebugConstraints",label:"Programming/debug connector, interface, levels and access constraints"},
    {key:"programmingInterfaceRows",label:"Debug rows separated by ; — header | interface | pin assignments | boot strap states | revision-specific jumpers. Use N/A: reason if no interface applies."},
    {key:"communicationRows",label:"Communication rows separated by ; — bus instance | interface type | transceiver | data rate | termination strategy | resistance | address map | chip-select polarity | message IDs | message definition. Use N/A: reason for inapplicable columns."},
  ];
  if (type === "Fixture wiring") return [...fields,
    {key:"stationIdentifier",label:"Station ID covered by this fixture revision"},
    {key:"stationRevision",label:"Station revision"}, {key:"jigRevision",label:"Jig revision"},
    {key:"fixtureWiring",label:"Fixture interconnect drawing reference"},
    {key:"instrumentList",label:"Required instruments and IDs"},
    {key:"fixtureInstrumentIds",label:"Calibration-controlled instrument IDs, separated by semicolons"},
    {key:"harnessCircuitMap",label:"Harness connections"}, {key:"harnessWireSpecification",label:"Wire colors and gauges"},
    {key:"jigCircuitRows",label:"Jig rows separated by ; — connector | pin | channel | signal | DRIVE/SENSE/BIDIRECTIONAL/PASSIVE | color | gauge | CONNECTED/NC/DNP. For NC or DNP leave channel, direction, color and gauge empty."},
    {key:"fixtureRequirementRows",label:"Circuit requirement links — DUT connector | DUT pin | Master ID. Use one link per line."},
    {key:"pogoProbeRows",label:"Pogo rows separated by ; — probe | connected fixture channel | board test point | contact specification. For inapplicability use N/A: reason."},
    {key:"fixtureSwitchRows",label:"Relay/switch rows separated by ; — relay or switch | connected channel or FIXTURE ONLY: reason | normal state | test state | safe state | drawing reference. For inapplicability use N/A: reason."},
    {key:"simulatedLoadRows",label:"Load rows separated by ; — load | connected channel or FIXTURE ONLY: reason | type | approved rating or setting | source reference. For inapplicability use N/A: reason."},
    {key:"stationProtectionRows",label:"Protection rows separated by ; — EMERGENCY STOP, REVERSE POLARITY or CURRENT FOLDBACK | device or setting | trigger | safe response | evidence reference. Record each control."},
    {key:"stationRoutineCheckRows",label:"Readiness rows separated by ; — station item | routine check | when required | abnormal response | procedure reference and revision."},
    {key:"stationReactionRows",label:"EOL reaction rows separated by ; — PASS, FIRST FAIL, RETEST FAIL or REPEATED FAILURE | operator action | Quality or Engineering action | evidence to retain | procedure reference and revision. Record all four decisions."},
    {key:"signalDirections",label:"Signal drive and sense directions"}, {key:"ncDnpCircuits",label:"NC and DNP circuits"},
    {key:"benchSupplyRating",label:"Bench supply rating"}, {key:"currentLimitSetting",label:"Approved current limit setting"},
    {key:"relayMatrix",label:"Relay matrix"}, {key:"loadMap",label:"Simulated load specification"},
    {key:"protectionLimits",label:"Protection limits"}, {key:"esdControls",label:"ESD controls"},
    {key:"emergencyStop",label:"Emergency stop provision"}, {key:"reversePolarityProtection",label:"Reverse-polarity protection"},
    {key:"currentFoldback",label:"Current foldback"},
  ];
  if(stage&&baseSpec!==formSpecs['ehw'])return [...fields.filter(f=>!(type==='Firmware release'&&f.key==='gate')),{key:'recordStage',label:'Stage · automatic',kind:'text',readOnly:true,automaticValue:stage.code,automaticLabel:stage.label}];
  return fields;
}
export function recordFieldValues(spec: RecordFormSpec, type: string, values: Record<string,string>): Record<string,string> {
  const baseSpec=spec.sourceSpec||spec;
  if (!spec.types.includes(type)) throw new Error("Choose a record type for this department.");
  const result: Record<string,string> = {revision: values["revision"] || "01"};
  const automaticStage = baseSpec === formSpecs["ehw"] ? hardwareStageForRecordType(type) : undefined;
  if (automaticStage) result["hwStage"] = automaticStage.code;
  const automaticQualityStage = baseSpec === formSpecs["qa"] ? qualityStageForRecordType(type) : undefined;
  if (automaticQualityStage) result["qualityStage"] = automaticQualityStage;
  const recordStage=hardwareStageForRecordType(type);if(recordStage)result['recordStage']=recordStage.code;
  for (const field of recordFields(spec,type)) {
    if (field.readOnly) continue;
    const value = values[field.key]?.trim() || "";
    if (field.required && !value) throw new Error(`${field.label} is required.`);
    if (value && field.options && !field.options.includes(value)) throw new Error(`Choose a valid ${field.label}.`);
    if (value) result[field.key] = value;
  }
  if (baseSpec === formSpecs["pur"]) { if (type === "Rapid prototype request") result["procurementTrack"] = "Rapid prototype"; else if (type === "Mass production request") result["procurementTrack"] = "Mass production"; }

  // Section 14.15 Domain property persistence: preserve relational linkages and master bindings
  const domainLinkageKeys = [
    // Common / Master identities
    "supplierId",
    "supplier_id",
    "supplier",
    "supplierName",
    "partId",
    "part_id",
    "productId",
    "product",
    "productCode",
    "part",
    "mpn",
    "customerId",
    "customer_id",
    "customer",
    "customerName",
    "verification_status",
    "release_status",
    "spocName",
    "spocEmail",
    "spocPhone",
    "manufacturer",
    "packageFootprint",
    "category",
    "stage",
    "quantity",
    "uom",
    // Sales (§14.15 SAL)
    "requestedDate",
    "targetDate",
    "enquiryId",
    "opportunityId",
    "orderTerms",
    "handoverItems",
    // Hardware (§14.15 EHW)
    "projectId",
    "projectCode",
    "schematicRef",
    "gerberRef",
    "bomRef",
    "prsRows",
    // Firmware / Software (§14.15 FW/SW)
    "hsiEndpoint",
    "commitSha",
    "buildUrl",
    "firmwareVersion",
    "ciStatus",
    "checksum",
    // Mechanical (§14.15 MECH & MMF)
    "stepRef",
    "drawingRef",
    "dimensions",
    "clearanceStatus",
    "moldToolId",
    "trialNumber",
    "processLimit",
    "fitResult",
    "inspectionDisposition",
    "toolLocation",
    // Purchasing (§14.15 PUR)
    "needByDate",
    "aslStatus",
    "ppapLevel",
    // Quality (§14.15 QA)
    "qualityStage",
    "lotNumber",
    "serialNumber",
    "method",
    "criteria",
    "actualReading",
    "disposition",
    "capaRef",
    "sampleSize",
    // Manufacturing (§14.15 EMF)
    "lineId",
    "toolId",
    "pfdOperation",
    "pfmeaRisk",
    "controlPlanRef",
    "lotQuantity",
    "totalPlannedUnits",
    "remainingPlannedUnits",
    // Finance (§14.15 FIN)
    "allocationId",
    "currency",
    "amount",
    "claimedAmount",
    "committedAmount",
    "actualAmount",
    "invoiceNumber",
    "taxAmount",
    "ageingDays",
    // Service / IT (§14.15 SIT)
    "assetId",
    "ticketSource",
    "serverMetric",
    "backupResult",
    "ismsControlId",
    // HR / Operations (§14.15 HR/OPS)
    "employeeId",
    "skillMatrixRow",
    "trainingCourseId",
    "licenseExpiry",
    "policyId",
    "surveyId",
  ];
  for (const k of domainLinkageKeys) {
    const v = values[k];
    if (typeof v === "string" && v.trim() && result[k] === undefined) {
      result[k] = v.trim();
    }
  }

  return result;
}
