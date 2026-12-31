export type DraftSource = {
  reference: string;
  fields: Record<string, string>;
  notes?: string | undefined;
  attachments?: AttachmentMeta[] | undefined;
};

const wordDraftTypes = new Set(["SOR", "REVIEW", "QUO", "PRS", "EHW-PRS", "HW-FEAS", "DATASHEET", "AIS140-INSTALL-GUIDE", "SOP", "WI", "BRINGUP-SOP", "BRINGUP", "HSI", "ARCH", "KEY-PARTS", "OTA-GUIDE", "STATION-WIRING", "UNIT-EVIDENCE", "EOL", "EOL-SOP", "CAL", "GRN", "EWAY", "AUDIT", "RISK", "TECH-CRS", "TECH-CLR", "TECH-PRS", "TECH-TRG", "DVP-PLAN", "PROJECT-AUDIT", "PCB-REVIEW", "FW-HANDOFF", "LESSONS-REVIEW", "ECN-REVIEW", "SPEC-DECK", "CLAIMS-REVIEW", "PINOUT-REFERENCE", "BOT-REFERENCE", "ASSEMBLY-REFERENCE", "PROJECT-DEPENDENCIES", "PROJECT-SCHEDULE", "PROJECT-ASSET-COST", "PROJECT-BUDGET-VARIANCE"]);

export function supportsDraftDocx(type: string | undefined) {
  return !!type && wordDraftTypes.has(type);
}

export type Section = { title: string; fields: string[] };
export type DocumentDraftTable = { title?: string; level?: 2 | 3; columns: string[]; rows: string[][]; source?: string };
export type DocumentContentSection = {
  title: string;
  rows: string[][];
  outline?: { title: string; level: 1 | 2 | 3; rowIndex?: number }[];
  headingLevel?: 1 | 2 | 3;
  paragraphs?: string[];
  tables?: DocumentDraftTable[];
};

export type AttachmentMeta = {
  filename: string;
  format: string; // e.g. "STEP", "PCBDoc", "Gerber ZIP", "BIN/HEX", "PDF"
  sizeBytes: number;
  sha256: string;
  uploadedAt: string;
  uploaderName: string;
};

export type PersistedDocumentDraftSnapshot = {
  templateType: string | null;
  templateVersion: string;
  catalogueFamilyId: string | null;
  sourceRecordId: string | null;
  projectRecordId: string | null;
  sourceReference?: string | null;
  projectReference?: string | null;
  projectPhase?: string | null;
  projectStage?: string | null;
  classification?: string;
  releaseStatus: "Unissued";
  completionPercentage: number;
  missingFields: string[];
  sections: DocumentContentSection[];
  priorDraft?: { documentId: string; reference: string };
  requirementBaseline?: {
    sheetId: string;
    sourceRecordId: string;
    projectRecordId: string;
    revision: number;
    version: number;
    scope: "Client" | "Internal";
  };
  bomSource?: {
    recordId: string;
    reference: string;
    revision: string;
    lifecycle: string;
    updatedAt?: string;
  };
  documentBody?: string;
};

export const CATALOGUE_FAMILY_MAP: Record<string, string> = {
  ENQ: "D03", SOR: "D04", REVIEW: "D05", QUO: "D06", NDA: "D07",
  "EHW-PRS": "D08", "HW-FEAS": "D08", "FW-FRS": "D08", "SW-SRS": "D08", "MECH-MRS": "D08",
  "PUR-SRS": "D08", "QA-QRS": "D08", "EMF-MPR": "D08", "MMF-MPR": "D08",
  "FIN-CFS": "D08", "SIT-SRS": "D08", "HROPS-CRS": "D08", PRS: "D08",
  "FW-HANDOFF": "D09", "PCB-REVIEW": "D11", "PINOUT-REFERENCE":"D09", "BOT-REFERENCE":"D11", "ASSEMBLY-REFERENCE":"D11", BOM: "D11", DFMEA: "D12", DVP: "D13", "ECN-REVIEW": "D14", ECR: "D14", ECO: "D14",
  DATASHEET: "D09", "AIS140-INSTALL-GUIDE": "D09", "KEY-PARTS": "D09", "OTA-GUIDE": "D09",
  PPAP: "D19", PSW: "D19", PFMEA: "D22", CP: "D22",
  PDI: "D23", "8D": "D25", NCR: "D25", INV: "D26", SKILL: "D27",
  SOP: "D01", WI: "D01", "BRINGUP-SOP": "D01", BRINGUP: "D13", HSI: "D09", ARCH: "D09",
  "EOL-SOP": "D01", EOL: "D23", CAL: "D31", GRN: "D01", EWAY: "D01", AUDIT: "D32", RISK: "D30",
  "BRINGUP-MATRIX": "D13", "STATION-WIRING": "D09", "UNIT-EVIDENCE": "D25",
};

export const DOCUMENT_FORMATS: Record<string, Section[]> = {
  DATASHEET: [
    { title: "Product identity and intended application", fields: ["productName", "productModel", "productDescription", "intendedApplication"] },
    { title: "Electrical and functional characteristics", fields: ["nominalSupply", "operatingLimits", "interfaces", "functionalBehavior"] },
    { title: "Physical and environmental characteristics", fields: ["dimensions", "mass", "mounting", "environment", "indicators"] },
    { title: "Configuration, traceability and release", fields: ["hardwareRevision", "firmwareRevision", "sourceTrace", "reviewEvidence", "releaseApproval"] },
  ],
  "AIS140-INSTALL-GUIDE": [
    { title: "AIS-140 Variants", fields: ["selectedVariant", "vehicleApplicability", "canObdApplicability"] },
    { title: "Introduction", fields: ["purpose", "intendedUse", "applicabilityNotice"] },
    { title: "Package Contents", fields: ["device", "harness", "antennas", "panicKit", "mountingKit"] },
    { title: "Device Overview", fields: ["productModel", "boardRevision", "firmwareRevision", "lockedRequirements"] },
    { title: "Types of Indicators :", fields: ["indicatorBehavior", "indicatorApplicability"] },
    { title: "Open Wire Vs 16-PIN Connector Interface", fields: ["connectorVariant", "pinoutRevision", "harnessRevision"] },
    { title: "Troubleshooting :", fields: ["troubleshootingScope", "serviceBoundary"] },
    { title: "Basic Troubleshooting Steps", fields: ["powerFault", "networkFault", "gnssFault", "serviceEscalation"] },
    { title: "Device Installation Guide", fields: ["installationReleaseState", "installerAuthorization"] },
    { title: "Do's and Don'ts", fields: ["approvedPractice", "prohibitedPractice"] },
    { title: "Installation Procedure :", fields: ["vehicleProfile", "procedureRevision", "installationApproval"] },
    { title: "Pre-Installation & Initial Checks", fields: ["safetyIsolation", "tooling", "revisionCheck"] },
    { title: "Power Connection – Commercial Vehicles", fields: ["commercialVehicleProfile", "operatingLimits", "powerPinout"] },
    { title: "Power Connection – Personal Vehicles", fields: ["personalVehicleApplicability", "personalVehiclePinout"] },
    { title: "Ignition Signal Sensing Connection", fields: ["ignitionSource", "signalPolarity", "signalThreshold"] },
    { title: "Panic Button Installation", fields: ["panicApplicability", "panicDevice", "panicPinout", "panicAcceptance"] },
    { title: "Device Placement Guidelines", fields: ["deviceLocation", "antennaPlacement", "mountingDrawing"] },
    { title: "Contact Details", fields: ["supportContact", "documentControl"] },
  ],
  "KEY-PARTS": [
    { title: "Component decision and evidence matrix", fields: ["mcuMapping", "powerProtection", "backupEnergy", "ioProtection", "rfSensors", "memory", "enclosureThermal"] },
    { title: "Review and release", fields: ["boardRevision", "approvedBom", "qualificationEvidence", "reviewEvidence", "releaseApproval"] },
  ],
  "OTA-GUIDE": [
    { title: "Firmware command reference and project boundary", fields: ["sourceWorkbook", "sourceRevision", "selectedFirmware", "supportedCommands", "unsupportedCommands", "commandPolicy"] },
    { title: "Requirement linkage and interface decision", fields: ["lockedRequirements", "rfidInterface", "vehicleVariant", "endpointContract"] },
    { title: "Verification, review and release", fields: ["verificationEvidence", "sourceDiscrepancyDisposition", "technicalReview", "releaseAuthorization"] },
  ],
  "FW-HANDOFF": [],
  "LESSONS-REVIEW": [],
  "ECN-REVIEW": [],
  "SPEC-DECK": [], "CLAIMS-REVIEW": [], "PINOUT-REFERENCE": [], "BOT-REFERENCE": [], "ASSEMBLY-REFERENCE": [],
  "PCB-REVIEW": [],
  "PROJECT-AUDIT": [],
  "PROJECT-DEPENDENCIES": [],
  "PROJECT-SCHEDULE": [],
  "PROJECT-ASSET-COST": [],
  "PROJECT-BUDGET-VARIANCE": [],
  "TECH-CRS": [{ title: "Customer scope and exclusions", fields: ["scope", "assumptions", "exclusions"] }],
  "TECH-CLR": [],
  "TECH-PRS": [{ title: "Product scope and verification", fields: ["scope", "useCases", "verificationMethod"] }],
  "TECH-TRG": [{ title: "Functional targets and variants", fields: ["operatingModes", "variantDeltas", "verificationLinks"] }],
  ARCH: [
    { title: "System context and boundaries", fields: ["scope", "architecture", "interfaces"] },
    { title: "Hardware layers and power tree", fields: ["hardwareRevision", "powerArchitecture", "voltage", "harnessRevision"] },
    { title: "Communications and positioning", fields: ["firmwareRevision", "gnss", "cellular", "protocol"] },
    { title: "Fault behavior and verification", fields: ["faultBehavior", "verificationMethod", "reviewEvidence"] },
  ],
  "DVP-PLAN": [{ title: "Verification planning", fields: ["testMethod", "samplePlan", "equipmentPlan", "plannedCriteria"] }],
  SOP: [
    { title: "Procedure scope and responsibility", fields: ["purpose", "scope", "owner", "responsibilities", "applicableReferences"] },
    { title: "Controlled procedure", fields: ["prerequisites", "safetyControls", "procedureSteps", "acceptanceCriteria", "requiredRecords", "reviewEvidence"] },
  ],
  WI: [
    { title: "Workstation and preparation", fields: ["scope", "workstation", "configuration", "tools", "safetyControls"] },
    { title: "Work sequence and checks", fields: ["procedureSteps", "inspectionPoints", "acceptanceCriteria", "reactionPlan", "requiredRecords"] },
  ],
  "BRINGUP-SOP": [
    { title: "Board readiness and controlled sources", fields: ["boardRevision", "schematicReference", "bomRevision", "operatorRole", "safetyControls", "equipmentCalibration"] },
    { title: "Initial power-on procedure", fields: ["prePowerChecks", "supplySettings", "currentLimit", "powerSequence", "railAcceptanceCriteria", "clockChecks", "stopConditions", "evidenceRequired"] },
  ],
  BRINGUP: [
    { title: "Bring-up configuration", fields: ["boardRevision", "serialNumber", "procedureReference", "operator", "testDate", "equipmentCalibration"] },
    { title: "Recorded observations and disposition", fields: ["prePowerObservations", "supplySettings", "measuredRails", "measuredCurrent", "clockObservations", "anomalies", "testEvidence", "disposition", "reviewEvidence"] },
  ],
  "BRINGUP-MATRIX": [
    { title: "Procedure", fields: ["procedureReference", "operatorSequence", "prePowerChecks", "stopConditions", "safeShutdown", "jumperRestoration"] },
    { title: "EOL Setup", fields: ["stationRevision", "instrumentList", "calibrationEvidence", "stationQualification", "eolSetup", "benchSupplyRating", "currentLimitSetting", "esdControls", "nominalSupplyVoltage", "minimumOperatingVoltage", "maximumOperatingVoltage"] },
    { title: "Test Parameters", fields: ["testLimits", "measurementMethod", "acceptanceCriteria"] },
    { title: "Jig Connection Map", fields: ["pinMap", "fixtureWiring", "loadMap", "digitalInputSignals", "harnessCircuitMap", "harnessWireSpecification", "signalDirections", "ncDnpCircuits"] },
    { title: "Firmware and Jig Handoff", fields: ["firmwareRevision", "firmwareBuildDate", "firmwareOriginal", "firmwareChecksum", "supportedPcbRevision", "jigRevision", "programmingInstructions", "commandProtocol", "testModeEntry", "testModeExit", "expectedResponses", "serialLoggingContract", "watchdogWindow", "watchdogServiceInterval", "handoffOwner"] },
  ],
  "STATION-WIRING": [
    { title: "Station and fixture interconnect", fields: ["stationRevision", "jigRevision", "fixtureWiring", "pinMap", "pogoPinMap", "harnessCircuitMap", "harnessWireSpecification", "signalDirections", "ncDnpCircuits", "relayMatrix", "loadMap", "partsList", "approvedSubstitutions"] },
    { title: "Instrumentation and protection", fields: ["instrumentList", "calibrationEvidence", "stationQualification", "benchSupplyRating", "currentLimitSetting", "protectionLimits", "emergencyStop", "reversePolarityProtection", "currentFoldback", "safeShutdown", "nominalSupplyVoltage", "minimumOperatingVoltage", "maximumOperatingVoltage"] },
  ],
  "UNIT-EVIDENCE": [
    { title: "Unit test record", fields: ["serialNumber", "pcbSerialNumber", "operator", "testDate", "testRunReference", "recordedResults", "testEvidence", "rawTestLogs", "waveformEvidence"] },
    { title: "NCR and retest", fields: ["originalFailedRun", "ncrReference", "rootCause", "retestRun", "reviewEvidence"] },
    { title: "Dispatch sign-off", fields: ["shippingConfiguration", "overrideRemovalEvidence", "disposition", "dispatchReference", "approvalEvidence"] },
    { title: "Review preparation", fields: ["unitEvidenceReviewNotes"] },
  ],
  HSI: [
    { title: "Microcontroller and storage", fields: ["mcuPartNumber", "mcuPackage", "mcuCoreSupply", "mcuOperatingClock", "oscillatorSource", "clockEvidence", "firmwareClockSetup", "externalMemoryConfiguration", "removableStorageInterface"] },
    { title: "Interface baseline", fields: ["hardwareRevision", "firmwareRevision", "interfaceOwners", "pinMap", "signalLevels", "powerDomains", "nominalSupplyVoltage", "minimumOperatingVoltage", "maximumOperatingVoltage", "batteryNominalVoltage", "requiredBackupDuration", "digitalInputCount", "digitalInputSignals", "analogInputCount", "pulseInputCount", "outputCount"] },
    { title: "Power sequencing and current budgets", fields: ["railEnablePins", "powerGoodTiming", "startupSequence", "resetReleaseTiming", "watchdogWindow", "watchdogServiceInterval", "shutdownSequence", "activeCurrentBudget", "standbyCurrentBudget", "sleepCurrentBudget", "deepSleepCurrentBudget", "wakeSources", "maximumWakeLatency"] },
    { title: "Protocol and verification", fields: ["protocolDefinitions", "timingConstraints", "programmingDebugConstraints", "faultHandling", "acceptanceCriteria", "verificationLinks", "changeImpact"] },
  ],
  "EOL-SOP": [
    { title: "Scope and applicable revisions", fields: ["scope", "hardwareRevision", "firmwareRevision", "stationRevision", "procedureReference"] },
    { title: "Station readiness and routine checks", fields: ["instrumentList", "calibrationEvidence", "interlocks", "routineChecks"] },
    { title: "Functional test sequence and acceptance criteria", fields: ["testSequence", "testLimits", "acceptanceCriteria"] },
    { title: "Failure, retest and escalation", fields: ["firstFailureReaction", "retestProcedure", "retestFailureReaction", "repeatedFailureEscalation"] },
    { title: "Traceability and records to retain", fields: ["unitIdentification", "evidenceRetention", "reviewEvidence"] },
  ],
  EOL: [
    { title: "Production test configuration", fields: ["batch", "serialRange", "hardwareRevision", "firmwareRevision", "testRig", "procedureReference", "calibrationEvidence"] },
    { title: "Recorded EOL verification", fields: ["testDate", "operator", "testLimits", "measuredResult", "failures", "rework", "testEvidence", "reviewEvidence"] },
  ],
  CAL: [
    { title: "Instrument and calibration source", fields: ["assetId", "instrumentModel", "serialNumber", "calibrationProvider", "accreditationEvidence", "certificateReference"] },
    { title: "Calibration record", fields: ["calibrationDate", "dueDate", "measurementRange", "uncertainty", "traceability", "recordedResults", "certificateEvidence", "reviewEvidence"] },
  ],
  GRN: [
    { title: "Goods inward references", fields: ["supplier", "purchaseOrderReference", "deliveryChallanReference", "receiptDate", "lineItems", "receivedQuantity", "lotSerialReferences"] },
    { title: "Receipt evidence and inspection", fields: ["conditionOnReceipt", "inspectionReference", "quarantineLocation", "discrepancies", "receiptEvidence", "reviewEvidence"] },
  ],
  EWAY: [
    { title: "Dispatch and source references", fields: ["customer", "orderReference", "invoiceReference", "dispatchReference", "lineItems", "quantity", "serialRange"] },
    { title: "Transport and statutory source evidence", fields: ["carrier", "vehicleReference", "destination", "dispatchDate", "ewayBillReference", "ewayBillEvidence", "releaseEvidence"] },
  ],
  AUDIT: [
    { title: "Line audit scope", fields: ["line", "configuration", "auditDate", "auditor", "checklistReference", "plannedRate", "runDuration"] },
    { title: "Measured run and findings", fields: ["actualOutput", "scrapQuantity", "downtime", "qualityEvidence", "findings", "correctiveActions", "actionOwners", "reviewEvidence"] },
  ],
  RISK: [
    { title: "Risk identification", fields: ["riskId", "scope", "category", "riskDescription", "cause", "impact", "owner"] },
    { title: "Assessment and mitigation", fields: ["scoringMethod", "likelihood", "severity", "riskScore", "mitigation", "dueDate", "residualRisk", "sourceEvidence", "reviewEvidence"] },
  ],
  // Commercial & Customer Intake
  ENQ: [
    { title: "Customer & enquiry intake", fields: ["customer", "opportunity", "scope", "targetQuantity", "targetSOP"] },
    { title: "Commercial & technical feasibility", fields: ["targetPrice", "specRequirements", "leadTime", "reviewer", "status"] },
  ],
  SOR: [
    { title: "Customer scope", fields: ["customer", "scope", "quantity", "targetDate"] },
    { title: "Requirements and acceptance", fields: ["requirements", "interfaces", "acceptanceCriteria", "constraints"] },
  ],
  NDA: [
    { title: "Parties and purpose", fields: ["parties", "purpose", "effectiveDate"] },
    { title: "Confidentiality and execution", fields: ["obligations", "exclusions", "term", "governingLaw", "executionEvidence"] },
  ],
  QUO: [
    { title: "Commercial offer", fields: ["customer", "lineItems", "quantity", "currency", "unitPrice", "toolingCost"] },
    { title: "Terms and validity", fields: ["taxBasis", "paymentTerms", "leadTime", "validUntil", "exclusions"] },
  ],
  REVIEW: [
    { title: "Feasibility review", fields: ["requirements", "technicalFeasibility", "capacity", "sourcing", "costImpact", "scheduleImpact"] },
    { title: "Decision and actions", fields: ["risks", "actions", "decision", "reviewEvidence"] },
  ],

  // Process 01 Domain Requirements Specifications Across 12 Departments
  PRS: [
    { title: "Requirements baseline", fields: ["scope", "requirements", "architecture", "interfaces"] },
    { title: "Design limits and verification", fields: ["voltage", "temperatureRange", "environmental", "compliance", "acceptanceCriteria", "verificationLinks"] },
  ],
  "EHW-PRS": [
    { title: "Hardware requirements baseline", fields: ["scope", "voltage", "mcuTarget", "powerArchitecture", "inputVoltageRange", "currentConsumption"] },
    { title: "Interfaces & environmental limits", fields: ["canInterfaces", "linInterfaces", "analogInputs", "digitalOutputs", "operatingTemperature", "ipRating", "complianceStandards"] },
  ],
  "HW-FEAS": [
    { title: "Assessment boundary and frozen inputs", fields: ["assessmentObjective", "hardwareVariant", "requirementBaseline", "controlledSourceRevisions"] },
    { title: "Technical, reuse and sourcing feasibility", fields: ["reuseAssessment", "componentAvailability", "obsolescenceAndSupplyRisks", "interfaceRisks", "verificationPlan"] },
    { title: "Preliminary costing and disposition", fields: ["bomCostEstimate", "costBasisAndCurrency", "scheduleRisks", "feasibilityRecommendation", "openOwnerActions", "reviewEvidence"] },
  ],
  "FW-FRS": [
    { title: "Microcontroller & RTOS architecture", fields: ["targetMcu", "coreClock", "flashPartitioning", "ramAllocation", "rtosKernel", "halDrivers"] },
    { title: "Protocols, diagnostics & FOTA security", fields: ["canJ1939Stack", "udsDiagnostics", "bootloaderSecurity", "dualBankFota", "failsafeRecovery", "verificationEvidence"] },
  ],
  "SW-SRS": [
    { title: "Telematics protocol & cloud ingestion", fields: ["telematicsProtocol", "ais140Annexure8", "mqttEndpoints", "protobufSchemas", "ingestionApi"] },
    { title: "Mobile & desktop application interfaces", fields: ["bleCompanionApp", "sensorGattServices", "desktopDiagnosticGui", "dataEncryption", "acceptanceCriteria"] },
  ],
  "MECH-MRS": [
    { title: "Enclosure specifications & packaging", fields: ["dimensions", "enclosureMaterial", "wallThickness", "mountingPattern", "connectorApertures"] },
    { title: "Environmental, thermal & ingress protection", fields: ["ipRating", "gasketSpecification", "thermalDissipation", "vibrationProfile", "shockResistance", "verificationLinks"] },
  ],
  "PUR-SRS": [
    { title: "Component sourcing & ASL matrix", fields: ["criticalComponents", "aslSuppliers", "leadTimes", "singleSourceRisks", "minimumOrderQty"] },
    { title: "Cost targets & lifecycle obsolescence", fields: ["targetBOMCost", "alternateComponents", "pcnTracking", "eopProtection", "sourcingStatus"] },
  ],
  "QA-QRS": [
    { title: "Quality assurance & PPM targets", fields: ["customerPpmTarget", "internalQualityGoal", "applicableStandards", "ais004Compliance", "cispr25EmcLevel"] },
    { title: "DVP&R matrix & lab testing scope", fields: ["testAgencies", "sampleSize", "testSchedule", "environmentalTesting", "qualityGateOwner"] },
  ],
  "EMF-MPR": [
    { title: "Electronics manufacturing & box-build scope", fields: ["pcbaReceiptVerification", "enclosureIntegration", "harnessRouting", "firmwareFlashingJig", "functionalTestingRig"] },
    { title: "Quality controls, ESD & packaging", fields: ["esdControls", "aoiInspection", "travelerTracking", "boxBuildLabeling", "packagingSpec"] },
  ],
  "MMF-MPR": [
    { title: "Mechanical manufacturing & tooling spec", fields: ["toolingMoldSpec", "cncMachiningTolerances", "sheetMetalFabrication", "surfaceFinishingAnodizing"] },
    { title: "Dimensional inspection & subassembly", fields: ["firstPieceInspection", "cmmInspectionCriteria", "mechanicalSubassembly", "fitChecks"] },
  ],
  "FIN-CFS": [
    { title: "Product financial feasibility & BOM costing", fields: ["targetBOMCost", "pcbaAssemblyCost", "boxBuildLaborCost", "logisticsPackagingCost", "totalUnitCost"] },
    { title: "Commercial margin & payback analysis", fields: ["targetSellingPrice", "grossMarginPercent", "toolingNreCost", "breakEvenVolume", "paybackPeriod"] },
  ],
  "SIT-SRS": [
    { title: "Cloud infrastructure & field service scope", fields: ["serverArchitecture", "databaseThroughput", "fieldDiagnosticTools", "simCardCarrierMno"] },
    { title: "Service SLA & operational reliability", fields: ["uptimeTarget", "otaRolloutStrategy", "customerSupportSLA", "disasterRecoveryPlan"] },
  ],
  "HROPS-CRS": [
    { title: "Workforce capacity & safety readiness", fields: ["requiredEngineeringHeadcount", "trainingNeedsTNI", "esdSafetyCertification", "shopfloorWorkstationReadiness"] },
    { title: "Compliance, competency & gate review", fields: ["operatorCertification", "safetyAudits", "hropsReviewer", "gateReadinessEvidence"] },
  ],

  // Engineering & Risk Specifications
  BOM: [
    { title: "BOM identity & lifecycle", fields: ["projectId", "bomLifecycleState", "revision", "bomOwner", "customerRequirementSheetId", "customerRequirementSourceRecordId", "customerRequirementRevision", "customerRequirementVersion", "sourceRecordReferences"] },
    { title: "Inventory-linked component lines", fields: ["inventoryLines", "partId", "mpn", "manufacturer", "quantityPerUnit", "unit", "referenceDesignator"] },
    { title: "Purchasing review & cost", fields: ["alternates", "qualificationEvidence", "unitCost", "currency", "leadTimeWeeks", "supplierId", "costingStatus"] },
    { title: "Approval & controlled release", fields: ["purchasingApprovalReference", "bomLifecycleState", "releasedAt", "releaseStatus", "changeSummary"] },
  ],
  DFMEA: [
    { title: "Design risk analysis", fields: ["function", "failureMode", "effect", "cause", "preventionControls", "detectionControls"] },
    { title: "Assessment and actions", fields: ["methodVersion", "severity", "occurrence", "detection", "actionPriority", "actions", "actionOwner", "verificationEvidence"] },
  ],
  PFMEA: [
    { title: "Process function & failure modes", fields: ["processStep", "itemFunction", "potentialFailureMode", "potentialFailureEffect", "potentialCause"] },
    { title: "Process risk evaluation & actions", fields: ["severity", "occurrence", "detection", "actionPriority", "preventionControl", "detectionControl", "correctiveAction", "actionOwner"] },
  ],
  CP: [
    { title: "Process control", fields: ["processStep", "machine", "characteristic", "specification", "measurementMethod"] },
    { title: "Sampling and reaction", fields: ["sampleSize", "frequency", "reactionPlan", "owner", "evidence"] },
  ],
  DVP: [
    { title: "Verification plan", fields: ["requirementId", "testId", "method", "standardVersion", "testConditions", "sampleConfiguration", "acceptanceCriteria"] },
    { title: "Actual results", fields: ["plannedDate", "actualDate", "measuredResult", "testEvidence", "disposition"] },
  ],
  PDI: [
    { title: "Inspection scope", fields: ["batch", "serialRange", "quantity", "configuration", "testRig", "calibrationEvidence"] },
    { title: "Inspection results", fields: ["checks", "acceptanceCriteria", "measuredResult", "failures", "rework", "releaseEvidence"] },
  ],

  // Quality, Change & Statutory Subtypes
  PPAP: [
    { title: "PPAP submission dossier", fields: ["partNumber", "partName", "revision", "submissionLevel", "designRecords", "engineeringChangeDocuments"] },
    { title: "Verification & warrant documents", fields: ["dfmeaReference", "pfmeaReference", "controlPlanReference", "dimensionalResults", "materialPerformanceResults", "pswReference"] },
  ],
  PSW: [
    { title: "Part submission warrant", fields: ["partNumber", "partName", "drawingNumber", "revision", "supplierName", "manufacturingLocation", "submissionLevel"] },
    { title: "Declaration & disposition", fields: ["explanationComment", "supplierAuthorizedSignature", "customerDisposition", "customerRepresentative"] },
  ],
  "8D": [
    { title: "8D Problem description & containment", fields: ["d1Team", "d2ProblemStatement", "d3ContainmentAction", "containmentVerification"] },
    { title: "Root cause, corrective & preventive actions", fields: ["d4RootCause5Why", "d5PermanentCorrectiveAction", "d6ValidationEvidence", "d7PreventRecurrence", "d8TeamRecognition", "closureDate"] },
  ],
  NCR: [
    { title: "Non-conformance report", fields: ["ncrNumber", "itemCode", "batchSerial", "defectDescription", "quantityAffected", "detectedAtStage", "reportedBy"] },
    { title: "Disposition & rework", fields: ["disposition", "reworkProcedure", "scrapAuthorized", "mrBReviewer", "verificationEvidence"] },
  ],
  ECR: [
    { title: "Engineering change request", fields: ["ecrNumber", "changeTitle", "requestedBy", "reasonForChange", "affectedSystems", "priority"] },
    { title: "Engineering impact assessment", fields: ["hardwareImpact", "firmwareImpact", "softwareImpact", "costImpact", "scheduleImpact", "changeReviewBoardDecision"] },
  ],
  ECO: [
    { title: "Engineering change order", fields: ["ecoNumber", "approvedEcrReference", "effectiveDate", "effectiveSerialRange", "dispositionExistingStock"] },
    { title: "Implementation & sign-off", fields: ["updatedDrawings", "updatedBOMRev", "updatedFirmwareRev", "leadSignOff", "closureSignOff"] },
  ],

  // Operations & Finance
  INV: [
    { title: "Invoice parties and references", fields: ["seller", "buyer", "consignee", "orderReference", "dispatchReference"] },
    { title: "Invoice calculation", fields: ["lineItems", "quantity", "unitPrice", "currency", "taxClassification", "taxRate", "taxAmount", "total", "paymentTerms"] },
  ],
  SKILL: [
    { title: "Competency assessment", fields: ["employee", "role", "skill", "requiredLevel", "observedLevel", "assessor", "assessmentEvidence"] },
    { title: "Training and review", fields: ["gap", "trainingPlan", "dueDate", "reassessment"] },
  ],
};

export const CLIENT_DELIVERABLE_TYPES = new Set(["QUO", "NDA", "PDI", "PSW", "INV", "AIS140-INSTALL-GUIDE"]);

/** Explicit aliases are compatibility inputs; arbitrary substrings never select a template. */
export const DOCUMENT_TEMPLATE_VERSION = "2026-11-15.1";
const revisedHardwareTemplates = new Set(["HSI", "BRINGUP-MATRIX", "STATION-WIRING", "UNIT-EVIDENCE"]);

function documentTemplateVersion(type: string | undefined) {
  if (type === "EOL-SOP") return "2026-12-16.1";
  if (type === "DATASHEET") return "2026-12-16.4";
  if (type === "AIS140-INSTALL-GUIDE" || type === "OTA-GUIDE" || type === "KEY-PARTS") return "2026-12-16.3";
  if (type === "ARCH") return "2026-12-16.1";
  if (type === "HW-FEAS") return "2026-12-16.2";
  if (type === "HSI") return "2026-12-13.4";
  if (type === "BRINGUP-MATRIX") return "2026-12-13.7";
  if (type === "STATION-WIRING") return "2026-12-13.4";
  if (type === "UNIT-EVIDENCE") return "2026-12-13.7";
  return type && revisedHardwareTemplates.has(type) ? "2026-12-11.6" : DOCUMENT_TEMPLATE_VERSION;
}

export const DOCUMENT_TEMPLATE_REGISTRY = Object.fromEntries(
  Object.keys(DOCUMENT_FORMATS).map((type) => [
    type,
    {
      type,
      version: documentTemplateVersion(type),
      classification: CLIENT_DELIVERABLE_TYPES.has(type) ? "Client deliverable" : "Internal engineering document",
      releaseStatus: "Unissued",
      reviewRequired: true,
      sections: DOCUMENT_FORMATS[type],
    },
  ])
);

export function draftType(title: string, id: string, explicitType?: string): string | undefined {
  if (explicitType !== undefined) {
    const norm = explicitType.toUpperCase().trim();
    return Object.hasOwn(DOCUMENT_FORMATS, norm) ? norm : undefined;
  }

  const value = `${title} ${id}`.toUpperCase();
  if (value.includes("HW-FEAS") || /HARDWARE.*FEASIBILITY/.test(value)) return "HW-FEAS";
  if (value.includes("KEY-PARTS") || /KEY[ -]PART(?:S)? ANALYSIS/.test(value)) return "KEY-PARTS";
  if (value.includes("OTA COMMAND GUIDE") || value.includes("OTA-GUIDE")) return "OTA-GUIDE";
  if (/AIS\s*-?\s*140/.test(value) && /USER(?:'S)?\s*(?:AND|&)\s*INSTALLATION|INSTALLATION\s*GUIDE/.test(value)) return "AIS140-INSTALL-GUIDE";
  if (/\b(?:EOL|END[ -]OF[ -]LINE)\b.*\bFUNCTIONAL[ -]TEST(?:ING)?\b.*\bSOP\b/.test(value)) return "EOL-SOP";
  const tokens = value.split(/[^A-Z0-9]+/).filter(Boolean);

  // Exact token match (e.g. BOM, SOR, QUO, INV, SKILL, DVP, CP, PDI)
  const matches: string[] = Object.keys(DOCUMENT_FORMATS).filter((type) => tokens.includes(type));

  // Hyphenated and composite domain requirement specifications (Process 01 across departments)
  if (value.includes("EHW-PRS") || (tokens.includes("EHW") && tokens.includes("PRS")) || /PRODUCT REQUIREMENT SPEC/.test(value)) matches.push("EHW-PRS");
  if (value.includes("FW-FRS") || (tokens.includes("FW") && (tokens.includes("FRS") || tokens.includes("FIRMWARE"))) || /FIRMWARE.*REQUIREMENT/.test(value)) matches.push("FW-FRS");
  if (value.includes("SW-SRS") || (tokens.includes("SW") && (tokens.includes("SRS") || tokens.includes("SOFTWARE"))) || /CLOUD.*SOFTWARE.*REQUIREMENT/.test(value)) matches.push("SW-SRS");
  if (value.includes("MECH-MRS") || (tokens.includes("MECH") && (tokens.includes("MRS") || tokens.includes("MECHANICAL"))) || /MECHANICAL.*REQUIREMENT/.test(value)) matches.push("MECH-MRS");
  if (value.includes("PUR-SRS") || (tokens.includes("PUR") && (tokens.includes("SRS") || tokens.includes("SOURCING"))) || /COMPONENT SOURCING/.test(value)) matches.push("PUR-SRS");
  if (value.includes("QA-QRS") || (tokens.includes("QA") && (tokens.includes("QRS") || tokens.includes("QUALITY"))) || /QUALITY.*REQUIREMENT/.test(value)) matches.push("QA-QRS");
  if (value.includes("EMF-MPR") || (tokens.includes("EMF") && (tokens.includes("MPR") || tokens.includes("PRODUCTION"))) || /ELECTRONICS MFG/.test(value)) matches.push("EMF-MPR");
  if (value.includes("MMF-MPR") || (tokens.includes("MMF") && (tokens.includes("MPR") || tokens.includes("TOOLING"))) || /MECHANICAL MFG/.test(value)) matches.push("MMF-MPR");
  if (value.includes("FIN-CFS") || (tokens.includes("FIN") && (tokens.includes("CFS") || tokens.includes("FINANCIAL"))) || /FINANCIAL FEASIBILITY/.test(value)) matches.push("FIN-CFS");
  if (value.includes("SIT-SRS") || value.includes("SIT-E2E") || (tokens.includes("SIT") && (tokens.includes("SRS") || tokens.includes("E2E") || tokens.includes("INTEGRATION"))) || /SYSTEM INTEGRATION/.test(value)) matches.push("SIT-SRS");
  if (value.includes("HROPS-CRS") || ((tokens.includes("HROPS") || tokens.includes("HR")) && tokens.includes("CRS")) || /CAPACITY.*COMPETENCY/.test(value)) matches.push("HROPS-CRS");
  if (value.includes("PCB-CAM") || (tokens.includes("PCB") && (tokens.includes("CAM") || tokens.includes("FABRICATION")))) matches.push("PCB-CAM");
  if (value.includes("STE-FCT") || (tokens.includes("STE") && (tokens.includes("FCT") || tokens.includes("TEST")))) matches.push("STE-FCT");

  // Distinct controlled subtypes
  if (tokens.includes("DFMEA") || /DESIGN FAILURE|DESIGN FMEA/.test(value)) matches.push("DFMEA");
  if (tokens.includes("PFMEA") || /PROCESS FAILURE|PROCESS FMEA/.test(value)) matches.push("PFMEA");
  if (tokens.includes("PSW") || /SUBMISSION WARRANT/.test(value)) matches.push("PSW");
  if (tokens.includes("PPAP") || /PRODUCTION PART APPROVAL/.test(value)) matches.push("PPAP");
  if (tokens.includes("8D") || /EIGHT DISCIPLINE|CORRECTIVE ACTION/.test(value)) matches.push("8D");
  if (tokens.includes("NCR") || /NONCONFORMANCE|NON-CONFORMANCE/.test(value)) matches.push("NCR");
  if (tokens.includes("ECR") || /CHANGE REQUEST/.test(value)) matches.push("ECR");
  if (tokens.includes("ECO") || /CHANGE ORDER/.test(value)) matches.push("ECO");

  // Common aliases and standard forms
  if (tokens.includes("MNDA")) matches.push("NDA");
  if (/CONTRACT REVIEW|MKT\/01/.test(value)) matches.push("REVIEW");
  if (/SKILL MATRIX|HR\/03/.test(value)) matches.push("SKILL");
  if (/PRE.DISPATCH|PRE.DELIVERY/.test(value)) matches.push("PDI");
  if (/CONTROL PLAN/.test(value)) matches.push("CP");
  if (/REQUIREMENT SPEC/.test(value) && matches.length === 0) matches.push("PRS");

  let filtered = matches;
  // A bring-up procedure and its measured report are different controlled types.
  if (tokens.includes("BRINGUP") && tokens.includes("SOP")) {
    filtered = filtered.filter((m) => m !== "BRINGUP" && m !== "SOP");
    filtered.push("BRINGUP-SOP");
  }
  if (filtered.includes("EHW-PRS")) {
    filtered = filtered.filter((m) => m !== "PRS");
  }

  const unique = Array.from(new Set(filtered));
  return unique.length === 1 ? unique[0] : undefined;
}

/** Values are copied from a referenced source, never inferred from a product family. */
export function buildDocumentDraft(
  title: string,
  id: string,
  source?: DraftSource,
  project?: DraftSource,
  explicitType?: string
) {
  const type = draftType(title, id, explicitType);
  const templateVersion = documentTemplateVersion(type);
  const sections = type ? DOCUMENT_FORMATS[type] : undefined;
  const isClient = type ? CLIENT_DELIVERABLE_TYPES.has(type) : false;
  const catalogueFamilyId = type ? (CATALOGUE_FAMILY_MAP[type] ?? null) : null;

  const allFields = (sections ?? []).flatMap((section) => section.fields);
  const missingFields = allFields.filter(
    (field) =>
      !source?.fields[field]?.trim() &&
      !(["customer", "quantity", "targetDate"].includes(field) && project?.fields[field]?.trim())
  );

  const populatedCount = allFields.length - missingFields.length;
  const completionPercentage = allFields.length > 0 ? Math.round((populatedCount / allFields.length) * 100) : 0;

  return {
    type,
    templateVersion,
    catalogueFamilyId,
    isClientDeliverable: isClient,
    completionPercentage,
    missingFields,
    attachments: source?.attachments ?? [],
    snapshot: {
      templateType: type ?? null,
      templateVersion,
      catalogueFamilyId,
      source: source ? { ...source, fields: { ...source.fields }, attachments: source.attachments ? [...source.attachments] : [] } : null,
      project: project ? { ...project, fields: { ...project.fields } } : null,
      releaseStatus: "Unissued",
      classification: isClient ? "Client deliverable — release and access require explicit authorization" : "Internal engineering document — internal confidential",
    },
    supported: Boolean(sections),
    sections: (sections ?? [{ title: "Source document", fields: ["scope", "requirements", "evidence"] }]).map((section): DocumentContentSection => ({
      title: section.title,
      rows: section.fields.map((field) => {
        const own = source?.fields[field]?.trim();
        // Only shared identification fields may come from a project record.
        const baseline = ["customer", "quantity", "targetDate"].includes(field) ? project?.fields[field]?.trim() : undefined;
        return [
          field,
          own || baseline || "TBD — owner confirmation required",
          own ? source!.reference : baseline ? project!.reference : "No source provided",
        ];
      }),
    })),
  };
}

/** Add an explicitly linked, source-backed section to a draft shown in preview and persisted output. */
export function appendDraftSourceSection<T extends { sections: DocumentContentSection[] }>(
  draft: T,
  title: string,
  rows: readonly (readonly string[])[],
): T {
  if (!rows.length) return draft;
  return {
    ...draft,
    sections: [
      ...draft.sections,
      { title, rows: rows.map((row) => [...row]) },
    ],
  };
}

/** Keep section structure metadata (such as the controlled AIS140 outline) in saved Vault snapshots. */
export function persistDocumentDraftSections(sections: readonly DocumentContentSection[]) {
  return sections.map(section => ({
    title: section.title,
    rows: section.rows.map(row => row.map(value => value ?? "")),
    ...(section.outline ? { outline: section.outline.map(entry => ({ ...entry })) } : {}),
    ...(section.headingLevel ? { headingLevel: section.headingLevel } : {}),
    ...(section.paragraphs ? { paragraphs: [...section.paragraphs] } : {}),
    ...(section.tables ? { tables: section.tables.map(table => ({
      ...(table.title ? { title: table.title } : {}),
      ...(table.level ? { level: table.level } : {}),
      columns: [...table.columns], rows: table.rows.map(row => [...row]),
      ...(table.source ? { source: table.source } : {}),
    })) } : {}),
  }));
}

/** Rehydrates the exact stored field/provenance rows for preview; it never rereads mutable source records. */
export function restoreDocumentDraftSnapshot(snapshot: PersistedDocumentDraftSnapshot) {
  // Existing planning charters contain their own sections. Do not offer an empty
  // template for new charters or infer sponsor approval from the frozen inputs.
  const type = snapshot.templateType && (snapshot.templateType === "PROJECT-CHARTER" ||
    Object.hasOwn(DOCUMENT_FORMATS, snapshot.templateType)) ? snapshot.templateType : undefined;
  if (!type || !snapshot.templateVersion || snapshot.releaseStatus !== "Unissued" || !Array.isArray(snapshot.sections)) return undefined;
  if (type === "PROJECT-CHARTER" && !snapshot.sections.some(section=>section?.rows?.length)) return undefined;
  const sections = snapshot.sections.filter(section =>
    typeof section.title === "string" && Array.isArray(section.rows) && section.rows.every(row => Array.isArray(row) && row.length >= 2 && row.every(value => typeof value === "string")) &&
    (section.headingLevel === undefined || section.headingLevel === 1 || section.headingLevel === 2 || section.headingLevel === 3) &&
    (section.paragraphs === undefined || (Array.isArray(section.paragraphs) && section.paragraphs.every(value => typeof value === "string"))) &&
    (section.tables === undefined || (Array.isArray(section.tables) && section.tables.every(table =>
      typeof table === "object" && table !== null && Array.isArray(table.columns) && table.columns.length > 0 && table.columns.every(value => typeof value === "string") &&
      Array.isArray(table.rows) && table.rows.every(row => Array.isArray(row) && row.length === table.columns.length && row.every(value => typeof value === "string")) &&
      (table.title === undefined || typeof table.title === "string") && (table.source === undefined || typeof table.source === "string") &&
      (table.level === undefined || table.level === 2 || table.level === 3)))) &&
    (section.outline === undefined || (Array.isArray(section.outline) && section.outline.every(entry =>
      typeof entry.title === "string" && (entry.level === 1 || entry.level === 2 || entry.level === 3) &&
      (entry.rowIndex === undefined || (Number.isInteger(entry.rowIndex) && entry.rowIndex >= 0 && entry.rowIndex < section.rows.length)))))
  ).map(section => ({
    title: section.title,
    rows: section.rows.map(row => [row[0] ?? "", row[1] ?? "", row[2] ?? "", ...row.slice(3)]),
    ...(section.outline ? { outline: section.outline.map(entry => ({ ...entry })) } : {}),
    ...(section.headingLevel ? { headingLevel: section.headingLevel } : {}),
    ...(section.paragraphs ? { paragraphs: [...section.paragraphs] } : {}),
    ...(section.tables ? { tables: section.tables.map(table => ({
      ...(table.title ? { title: table.title } : {}), ...(table.level ? { level: table.level } : {}),
      columns: [...table.columns], rows: table.rows.map(row => [...row]), ...(table.source ? { source: table.source } : {}),
    })) } : {}),
  }));
  if (sections.length !== snapshot.sections.length) return undefined;
  if (snapshot.documentBody?.trim()) sections.push({ title: "Saved auto-draft content", rows: [["Draft body", snapshot.documentBody, "Saved unissued template content"]] });
  const isClientDeliverable = CLIENT_DELIVERABLE_TYPES.has(type);
  return {
    type,
    templateVersion: snapshot.templateVersion,
    catalogueFamilyId: snapshot.catalogueFamilyId,
    isClientDeliverable,
    completionPercentage: snapshot.completionPercentage,
    missingFields: [...snapshot.missingFields],
    attachments: [] as AttachmentMeta[],
    supported: true,
    snapshot: {
      sourceRecordId: snapshot.sourceRecordId,
      projectRecordId: snapshot.projectRecordId,
      templateType: type,
      templateVersion: snapshot.templateVersion,
      catalogueFamilyId: snapshot.catalogueFamilyId,
      source: snapshot.sourceReference ? { reference: snapshot.sourceReference, fields: {}, attachments: [] } : null,
      project: snapshot.projectReference ? {
        reference: snapshot.projectReference,
        fields: {
          ...(snapshot.projectPhase ? { companyPhase: snapshot.projectPhase } : {}),
          ...(snapshot.projectStage ? { currentStage: snapshot.projectStage } : {}),
        },
      } : null,
      releaseStatus: "Unissued" as const,
      classification: snapshot.classification || (isClientDeliverable ? "Client deliverable — release and access require explicit authorization" : "Internal engineering document — internal confidential"),
      ...(snapshot.requirementBaseline ? { requirementBaseline: { ...snapshot.requirementBaseline } } : {}),
      ...(snapshot.bomSource ? { bomSource: { ...snapshot.bomSource } } : {}),
      ...(snapshot.priorDraft ? { priorDraft: { ...snapshot.priorDraft } } : {}),
    },
    sections,
  };
}
