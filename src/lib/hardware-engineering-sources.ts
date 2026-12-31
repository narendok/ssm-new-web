import type { AnalysisRecord } from "./project-analysis-data";
import type { InputSheet } from "./project-inputs";
import type { traceHardwareRequirements } from "./hardware-requirement-trace";
import { compareEngineeringReadings, engineeringValueKey } from "./engineering-value.ts";
import { engineeringOriginalTypes, firmwareReleaseTypes, type EngineeringOriginal } from "./engineering-originals.ts";

const nominalVoltageIds = new Set(["INT-0047", "INT-0060"]);

export function nominalToleranceIssue(id: string, nominal: string, limits: string, unit: string) {
  if (!nominalVoltageIds.has(id) || !nominal) return undefined;
  const [min, max] = limits.split(" to ");
  const upper = max?.endsWith(` ${unit}`) ? max.slice(0, -(unit.length + 1)) : undefined;
  const quantities = [nominal, `${min} ${unit}`, `${upper} ${unit}`].map(value => {
    const key = engineeringValueKey(value);
    return key.startsWith("V:") ? Number(key.slice(2)) : NaN;
  });
  const [target = NaN, low = NaN, high = NaN] = quantities;
  if (!quantities.every(Number.isFinite)) return "Confirm comparable nominal voltage and tolerance units";
  if (target < low || target > high) return `Approved tolerance excludes locked nominal ${nominal}`;
  return undefined;
}

export function blockedTestRequirements(sections: readonly { title: string; rows: string[][] }[]) {
  const blocked = new Map<string, string>();
  const testValues = new Map<string, Set<string>>();
  for (const { title, rows } of sections) {
    for (const [field = "", value = "", source = ""] of rows) {
      const master = field.match(/^(INT-\d{4}) · /)?.[1];
      if (master && (title === "Test Parameters" || title === "Applicable locked master requirements")) {
        if (!value.trim() || value.startsWith("TBD")) blocked.set(master, "Locked requirement value is missing");
        if (value.startsWith("BLOCKED —")) blocked.set(master, "Locked requirement values require reconciliation");
        const values = testValues.get(master) ?? new Set<string>();
        values.add(engineeringValueKey(value));
        testValues.set(master, values);
      }
      if (master && title === "Verified reusable PCB evidence" &&
        /^(Review conflicting locked values:|No documented PCB value for |Review difference:)/.test(value)) {
        blocked.set(master, "Verified reusable PCB value requires review");
      }
      if (!value.startsWith("BLOCKED —")) continue;
      if (master && title === "Wired interface source comparisons") {
        blocked.set(master, "Approved wired source requires review");
      } else {
        for (const match of source.matchAll(/\b(INT-\d{4}) · Requirements Rev /g)) {
          if (match[1]) blocked.set(match[1], "Approved engineering source or locked requirement requires review");
        }
      }
    }
  }
  for (const [id, values] of testValues) {
    if (values.size > 1) blocked.set(id, "Multiple locked values require review");
  }
  return blocked;
}

export type ReviewedNumericalLimit = { masterId: string; min: string; max: string; unit: string; condition: string; recordId: string; reference: string; revision: string; provenance: string };

export function approvedTestTolerances(
  records: readonly AnalysisRecord[],
  baseline: InputSheet,
  trace: ReturnType<typeof traceHardwareRequirements>,
  blockers: ReadonlyMap<string, string> = new Map(),
) {
  const selectedTests = new Map(trace.filter(row => !row.missing && row.section === "Test Parameters").map(row => [row.id, row]));
  const withheld = new Map(blockers);
  const limitsByMasterId = new Map<string, ReviewedNumericalLimit[]>();
  for (const record of records) {
    if (!isTestSpecification(record.type) || !/^(approved|released|frozen)$/i.test(record.status.trim())) continue;
    const f = record.fields;
    if (f["testAcceptanceKind"]?.trim() === "Functional observation") continue;
    const [id = "", min = "", max = "", unit = "", condition = "", revision = ""] = [f["masterId"], f["minimumTolerance"], f["maximumTolerance"], f["toleranceUnit"], f["testCondition"], f["revision"]].map(value => value?.trim() ?? "");
    const selected = selectedTests.get(id);
    if (!min || !max || !unit || !selected || selected.unit.trim() !== unit || !condition || !revision || f["requirementSheetId"] !== baseline.id || f["requirementVersion"] !== String(baseline.version)) continue;
    const ordering = compareEngineeringReadings(min,unit,max,unit);
    if (ordering === undefined || ordering > 0) continue;
    const limit = { masterId:id,min,max,unit,condition,recordId:record.id,reference:record.reference,revision,provenance:`${testSpecificationCitation(record)} · Condition ${condition}` };
    const issue = nominalToleranceIssue(id, selected.value, `${min} to ${max} ${unit}`, unit);
    if (issue && !withheld.has(id)) withheld.set(id, issue);
    limitsByMasterId.set(id, [...(limitsByMasterId.get(id) ?? []), limit]);
  }
  const visible = [...limitsByMasterId].flatMap(([id, limits]) => withheld.has(id) ? [] : limits);
  const missingFields = [...limitsByMasterId].flatMap(([id, limits]) => {
    const reason = withheld.get(id);
    if (reason) return [`${id} · ${reason} before using approved tolerances`];
    return limits.length > 1 ? [`${id} · resolve multiple approved tolerance records`] : [];
  });
  return {
    title: "Reviewed test tolerances",
    rows: visible.map(({masterId,min,max,unit,provenance,condition,recordId}) => [masterId,`${min} to ${max} ${unit}`,provenance,unit,condition,recordId]),
    acceptedLimits: visible.filter(limit => limitsByMasterId.get(limit.masterId)?.length === 1),
    missingFields,
    withheldRows: [...limitsByMasterId].flatMap(([id, limits]) => {
      const reason = withheld.get(id);
      return reason ? limits.map(({min,max,unit,provenance}) => [id, `BLOCKED — ${reason} · Proposed limit ${min} to ${max} ${unit}`,
        `${provenance} · ${selectedTests.get(id)?.source || "Locked requirement"} · Owner QA / EHW · Release review pending`]) : [];
    }),
  };
}

export const reviewedTestPlanSection = "Reviewed test execution plan";
export const reviewedFunctionalCriteriaSection = "Reviewed functional acceptance criteria";
export type ReviewedFunctionalCriterion = [masterId:string, criterion:string, provenance:string, recordId:string, reference:string, revision:string];
const isTestSpecification = (type: string) => /^(test specification|test limits)$/i.test(type.trim());
export function requiresExactEngineeringApproval(type: string) {
  const kind = sourceKind(type);
  return kind === "calibration" || kind === "qualification" || kind === "certificate" || isTestSpecification(type);
}
const testSpecificationCitation = (record: AnalysisRecord) =>
  [`${record.reference} · Rev ${record.fields["revision"]} · Record ${record.id}`,record.fields["controlledReviewDecision"]].filter(Boolean).join(" · ");

export function reviewTestExecutionPlan(records: readonly AnalysisRecord[], baseline: Pick<InputSheet,"id"|"version">, trace: ReturnType<typeof traceHardwareRequirements>) {
  const selected = new Map(trace.filter(row=>row.section === "Test Parameters").map(row=>[row.id,row]));
  const specifications = new Map<string, AnalysisRecord[]>();
  const reviewIssues = new Map<string,string[]>();
  const testIdCounts = new Map<string, number>();
  for (const record of records) {
    const fields = record.fields;
    const master = fields["masterId"]?.trim();
    if (!master || !selected.has(master) || !isTestSpecification(record.type) || !fields["revision"]?.trim() ||
      fields["requirementSheetId"] !== baseline.id || fields["requirementVersion"] !== String(baseline.version)) continue;
    if (fields["controlledReviewIssue"]) {
      reviewIssues.set(master,[...(reviewIssues.get(master) ?? []),fields["controlledReviewIssue"]]);
      continue;
    }
    if (!/^(approved|released|frozen)$/i.test(record.status.trim())) continue;
    specifications.set(master,[...(specifications.get(master) ?? []),record]);
    const testId = fields["testId"]?.trim().toUpperCase();
    if (testId) testIdCounts.set(testId,(testIdCounts.get(testId) ?? 0)+1);
  }
  const rows: string[][] = [], functionalRows: ReviewedFunctionalCriterion[] = [], missingFields: string[] = [];
  for (const [master,requirement] of selected) {
    const candidates = specifications.get(master) ?? [];
    const record = candidates[0];
    const block = (reason:string) => {
      missingFields.push(`${master} · ${reason}`);
      rows.push([master,`BLOCKED — ${reason}`,[...candidates.map(testSpecificationCitation),...(reviewIssues.get(master) ?? []),requirement.source,`Owner QA / ${requirement.owner || "EHW"} · Release review pending`].filter(Boolean).join(" · ")]);
    };
    if (!record || candidates.length !== 1) {
      block(record ? "resolve multiple approved test specifications" : reviewIssues.has(master) ? "approve the current test specification revision" : "approve a test specification for this baseline");
      continue;
    }
    const [testId = "",stage = "",point = "",condition = ""] = ["testId","testStage","netTestPoint","testCondition"].map(key=>record.fields[key]?.trim() ?? "");
    if (!/^[\w.-]+$/.test(testId) || testIdCounts.get(testId.toUpperCase()) !== 1 || !bringUpTestStages.some(choice=>choice === stage) ||
      [point,condition].some(value=>!value || /^(?:TBD|unknown|pending|N\/A)(?:\s*:|$)/i.test(value))) {
      block("verify a unique test ID, stage, test point and stimulus/condition");
      continue;
    }
    const acceptanceKind = record.fields["testAcceptanceKind"]?.trim();
    const criterion = record.fields["testFunctionalCriterion"]?.trim() ?? "";
    if (acceptanceKind === "Functional observation") {
      if (!qualificationValue(criterion) || /^(?:PASS|FAIL|OK|WORKS|AS EXPECTED)$/i.test(criterion) ||
        record.fields["minimumTolerance"]?.trim() || record.fields["maximumTolerance"]?.trim()) {
        block("approve an observable functional criterion with numeric tolerance fields empty");
        continue;
      }
      functionalRows.push([master,criterion,testSpecificationCitation(record),record.id,record.reference,record.fields["revision"]!.trim()]);
    } else if (criterion || acceptanceKind && acceptanceKind !== "Numerical tolerance") {
      block("choose an explicit acceptance method that matches the recorded criterion");
      continue;
    }
    rows.push([master,`${testId} · ${stage} · ${point} · ${condition}`,testSpecificationCitation(record),testId,stage,point,condition,record.id]);
  }
  return {title:reviewedTestPlanSection,rows,missingFields,functionalRows};
}

const fieldRules: Record<string, readonly string[]> = {
  schematic: [
    "mcuPartNumber", "mcuPackage", "mcuCoreSupply", "mcuOperatingClock", "oscillatorSource", "clockEvidence", "externalMemoryConfiguration", "removableStorageInterface",
    "hardwareRevision", "pinMap", "signalLevels", "powerDomains", "startupSequence", "faultHandling",
    "railEnablePins", "powerGoodTiming", "resetReleaseTiming", "watchdogWindow", "watchdogServiceInterval", "shutdownSequence",
    "activeCurrentBudget", "standbyCurrentBudget", "sleepCurrentBudget", "deepSleepCurrentBudget", "wakeSources",
    "nominalSupplyVoltage", "minimumOperatingVoltage", "maximumOperatingVoltage", "batteryNominalVoltage",
    "digitalInputCount", "digitalInputSignals", "analogInputCount", "pulseInputCount", "outputCount",
    "modeCurrentBudgets", "analogScaling", "programmingDebugConstraints", "reversePolarityProtection",
  ],
  pinout: ["hardwareRevision", "pinMap", "signalLevels", "digitalInputSignals", "fixtureWiring", "loadMap", "harnessCircuitMap", "harnessWireSpecification", "signalDirections", "ncDnpCircuits", "pogoPinMap", "programmingDebugConstraints"],
  bom: ["hardwareRevision", "partsList", "approvedSubstitutions", "instrumentList", "loadMap", "mcuPartNumber", "mcuPackage"],
  fixture: ["stationRevision", "jigRevision", "fixtureWiring", "pogoPinMap", "harnessCircuitMap", "harnessWireSpecification", "signalDirections", "ncDnpCircuits", "relayMatrix", "loadMap", "instrumentList", "benchSupplyRating", "currentLimitSetting", "protectionLimits", "esdControls", "emergencyStop", "reversePolarityProtection", "currentFoldback"],
  firmware: ["firmwareClockSetup", "firmwareRevision", "firmwareBuildDate", "supportedPcbRevision", "programmingInstructions", "commandProtocol", "testModeEntry", "testModeExit", "expectedResponses", "serialLoggingContract", "startupSequence", "resetReleaseTiming", "watchdogWindow", "watchdogServiceInterval", "shutdownSequence", "wakeSources"],
  calibration: ["calibrationEvidence"],
  qualification: [],
  dfmea: ["failSafeDefaults", "faultHandling"],
  procedure: ["procedureReference", "operatorSequence", "prePowerChecks", "stopConditions", "safeShutdown", "jumperRestoration"],
};

function sourceKind(type: string): keyof typeof engineeringOriginalTypes | "calibration" | "qualification" | "dfmea" | "procedure" | undefined {
  const normalized = type.trim().toLowerCase();
  if (["schematic", "schematic pdf"].includes(normalized)) return "schematic";
  if (["pinout", "pinout schedule", "connector pinout"].includes(normalized)) return "pinout";
  if (["bom", "bill of materials"].includes(normalized)) return "bom";
  if (["fixture drawing", "fixture wiring", "jig wiring", "station wiring"].includes(normalized)) return "fixture";
  if (normalized === "certificate") return "certificate";
  if (firmwareReleaseTypes.includes(normalized)) return "firmware";
  if (normalized === "station calibration review") return "calibration";
  if (normalized === "station qualification review") return "qualification";
  if (["dfmea", "design fmea", "stage evidence · hw_13"].includes(normalized)) return "dfmea";
  if (normalized === "bring-up procedure") return "procedure";
  return undefined;
}

export function bindControlledReviewDecisions(
  records: readonly AnalysisRecord[],
  decisions: readonly { id:string; record_id:string|null; evidence_revision:string|null; outcome:string; decided_at:string|null }[],
) {
  const byRecord = new Map<string, (typeof decisions)[number][]>();
  for (const decision of decisions) {
    if (!decision.record_id || !decision.decided_at || !Number.isFinite(Date.parse(decision.decided_at))) continue;
    const matches = byRecord.get(decision.record_id) ?? [];
    matches.push(decision);
    byRecord.set(decision.record_id,matches);
  }
  return records.map(record=>{
    if (!requiresExactEngineeringApproval(record.type)) return record;
    const fields = {...record.fields};
    delete fields["controlledReviewDecision"];
    delete fields["controlledReviewIssue"];
    if (!["approved","released","frozen"].includes(record.status.trim().toLowerCase())) return {...record,fields};
    const revision = fields["revision"]?.trim();
    const exact = (byRecord.get(record.id) ?? []).filter(decision=>revision && decision.evidence_revision === revision);
    const latest = Math.max(...exact.map(decision=>Date.parse(decision.decided_at!)));
    const current = exact.filter(decision=>Date.parse(decision.decided_at!) === latest);
    if (current.length && current.every(decision=>decision.outcome === "approved")) {
      fields["controlledReviewDecision"] = current.map(decision=>`Approval ${decision.id} · ${decision.decided_at}`).sort().join(" | ");
      return {...record,fields};
    }
    fields["controlledReviewIssue"] = `No visible current approval for ${record.reference} · Rev ${revision || "not recorded"} · Record ${record.id}`;
    return {...record,status:"in_review",fields};
  });
}

function approvedSources(records: readonly AnalysisRecord[]) {
  return records.flatMap((record) => {
    const kind = sourceKind(record.type);
    const revision = (record.fields["revision"] || record.fields["bomRevision"] || record.fields["documentRevision"])?.trim();
    if (!kind || !revision || !["approved", "released", "frozen"].includes(record.status.trim().toLowerCase())) return [];
    if ((kind === "calibration" || kind === "qualification" || kind === "certificate") && record.area?.toUpperCase() !== "QA") return [];
    return [{ record, kind, revision }];
  });
}

export const certificateConfigurationSection = "Certificate and configuration traceability";
export function reviewHsiCertificates(
  records: readonly AnalysisRecord[],
  baseline: Pick<InputSheet,"id"|"version"> | undefined,
  trace: ReturnType<typeof traceHardwareRequirements>,
  originals: readonly EngineeringOriginal[],
  asOf = new Date().toISOString().slice(0,10),
  configurationRecords = records,
) {
  const candidates = records.filter(record=>sourceKind(record.type) === "certificate");
  const required = new Set(trace.filter(row=>row.id === "INT-0694" ||
    row.id === "INT-0316" && /\bcertificat(?:e|es|ion)\b/i.test(row.value)).map(row=>row.id));
  if (!candidates.length && !required.size) return undefined;
  const validDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  const setup = trace.filter(row=>row.id === "INT-0013");
  const variants = [...new Set(setup.filter(row=>!row.missing).map(row=>engineeringValueKey(row.value)))];
  const variant = !setup.some(row=>row.missing) && variants.length === 1 ? variants[0] : undefined;
  const masterIds = new Set(trace.filter(row=>!row.missing).map(row=>row.id));
  const verifiedIds = new Set<string>();
  const missingFields: string[] = [];
  const rows: string[][] = [];
  const block = (label: string, reason: string, evidence: readonly string[]) => {
    missingFields.push(label);
    rows.push([label,`BLOCKED — ${reason}`,[...evidence,"Owner QA / EHW · Release review pending"].join(" · ")]);
  };
  const approved = new Map(approvedSources(candidates).map(source=>[source.record.id,source]));
  const configurationSources = approvedSources(configurationRecords);
  const exactSource = (kind: "pinout"|"firmware", ref: string, revision: string) => {
    const matches = configurationSources.filter(source=>source.kind === kind && ref && revision &&
      [source.record.id,source.record.reference].includes(ref) && source.revision === revision);
    return matches.length === 1 ? matches[0] : undefined;
  };
  for (const record of candidates) {
    const f = record.fields;
    const revision = f["revision"]?.trim() ?? "";
    const ids = [...new Set((f["certificateRequirementIds"] ?? "").split(/[;,\n]/).map(id=>id.trim()).filter(Boolean))];
    const cite = `${record.reference} · Rev ${revision || "not recorded"} · Record ${record.id}`;
    const sources = [cite,f["controlledReviewDecision"],f["controlledReviewIssue"],
      ...new Set(trace.filter(row=>row.id === "INT-0013" || ids.includes(row.id)).map(row=>`${row.id} · ${row.source}`))].filter((item):item is string=>Boolean(item));
    const label = `Certificate configuration · ${record.reference}`;
    if (variant && qualificationValue(f["productVariant"]) && engineeringValueKey(f["productVariant"]!) !== variant) {
      rows.push([label,`Outside locked variant · ${f["productVariant"]}`,sources.join(" · ")]);
      continue;
    }
    if (!approved.has(record.id) || !revision) {
      block(label,"confirm QA approval for the certificate record and revision",sources);
      continue;
    }
    if (!baseline || f["requirementSheetId"] !== baseline.id || f["requirementVersion"] !== String(baseline.version) ||
      !variant || engineeringValueKey(f["productVariant"] ?? "") !== variant || !ids.length || ids.some(id=>!masterIds.has(id))) {
      block(label,"match the certificate to the exact locked variant, baseline and applicable Master IDs",sources);
      continue;
    }
    const from = f["certificateValidFrom"]?.trim() ?? "", through = f["certificateValidThrough"]?.trim() ?? "";
    if (!validDay(from) || !validDay(through) || from > asOf || through < asOf ||
      ![f["certificateIdentifier"],f["certificateIssuer"],f["certificateConfiguration"]].every(qualificationValue)) {
      block(label,"confirm the identifier, issuer, certified configuration and validity dates",sources);
      continue;
    }
    const pcbRevision = qualificationValue(f["certificatePcbRevision"]);
    const pinoutRef = qualificationValue(f["certificatePinoutReference"]);
    const pinoutRev = qualificationValue(f["certificatePinoutRevision"]);
    const pinout = exactSource("pinout",pinoutRef,pinoutRev);
    const build = qualificationValue(f["certificateFirmwareBuild"]);
    const firmwareRef = qualificationValue(f["certificateFirmwareReference"]);
    const firmwareRev = qualificationValue(f["certificateFirmwareRevision"]);
    const firmware = exactSource("firmware",firmwareRef,firmwareRev);
    const noFirmware = qualificationValue(f["certificateFirmwareNotApplicable"]);
    const sourceEvidence = [
      pinoutRef && `Pinout ${pinoutRef} · Rev ${pinoutRev || "not recorded"}${pinout ? ` · Record ${pinout.record.id} · PCB ${pinout.record.fields["hardwareRevision"] || "not recorded"}` : ""}`,
      firmwareRef && `Firmware ${firmwareRef} · Rev ${firmwareRev || "not recorded"}${firmware ? ` · Record ${firmware.record.id} · Build ${firmware.record.fields["firmwareRevision"] || "not recorded"}` : ""}`,
      pcbRevision && `Certificate PCB ${pcbRevision}`, build && `Certificate build ${build}`,
    ].filter(Boolean);
    sources.push(...sourceEvidence);
    const firmwareAbsent = noFirmware && !["certificateFirmwareBuild","certificateFirmwareReference","certificateFirmwareRevision"].some(key=>f[key]?.trim()) &&
      !configurationSources.some(source=>source.kind === "firmware");
    const firmwareMatches = !f["certificateFirmwareNotApplicable"]?.trim() && build && firmware &&
      qualificationValue(firmware.record.fields["firmwareRevision"]) === build &&
      qualificationValue(firmware.record.fields["supportedPcbRevision"]) === pcbRevision;
    if (!pcbRevision || !pinout || qualificationValue(pinout.record.fields["hardwareRevision"]) !== pcbRevision ||
      !(firmwareMatches || firmwareAbsent)) {
      block(label,"match the certificate PCB and firmware to the exact approved engineering revisions, or document a configuration without firmware",sources);
      continue;
    }
    const files = originals.filter(file=>file.recordId === record.id && file.documentType === "Certificate" && file.revision === revision);
    const file = files.length === 1 ? files[0] : undefined;
    if (!file?.verified || !/^[a-f0-9]{64}$/i.test(file.checksum)) {
      block(label,"verify one controlled certificate original at the approved revision",[
        ...sources,...files.map(item=>`File ${item.fileId} · Rev ${item.revision}`),
      ]);
      continue;
    }
    rows.push([label,`${f["certificateIdentifier"]} · ${f["certificateIssuer"]} · ${f["productVariant"]} · ${f["certificateConfiguration"]} · PCB ${pcbRevision} · ${firmwareAbsent ? `Firmware not applicable: ${noFirmware}` : `Firmware ${build}`} · Valid ${from} to ${through} UTC`,
      [...sources,`File ${file.fileId} · Document ${file.documentId} · Rev ${revision} · SHA-256 ${file.checksum}`].join(" · ")]);
    ids.forEach(id=>verifiedIds.add(id));
  }
  for (const id of required) if (!verifiedIds.has(id)) {
    block(`${id} · Certificate coverage`,"no verified certificate covers this locked requirement",[
      ...new Set(trace.filter(row=>row.id === id).map(row=>`${row.id} · ${row.value} · ${row.source}`)),
    ]);
  }
  return {title:certificateConfigurationSection,rows,missingFields};
}

export function scopeEngineeringVariants(
  records: AnalysisRecord[],
  trace: ReturnType<typeof traceHardwareRequirements>,
  selectedRecordId?: string,
) {
  const variantRows = trace.filter(row => row.id === "INT-0013");
  const variants = new Set(variantRows.filter(row => !row.missing).map(row => row.value.trim().toLowerCase()));
  const variant = variants.size === 1 && !variantRows.some(row => row.missing) ? [...variants][0] : undefined;
  const sources = approvedSources(records);
  const tagged = sources.filter(({record}) => record.fields["productVariant"]?.trim());
  const taggedKinds = new Set(tagged.map(({kind}) => kind));
  const excluded = sources.filter(({record, kind}) => {
    if (!taggedKinds.has(kind)) return false;
    const sourceVariant = record.fields["productVariant"]?.trim().toLowerCase();
    return sourceVariant !== "all variants" && (!variant || sourceVariant !== variant);
  });
  const excludedIds = new Set(excluded.map(({record}) => record.id));
  const eligible = sources.filter(({record}) => !excludedIds.has(record.id));
  const unresolvedKinds = new Set([...taggedKinds].filter(kind => !eligible.some(source => source.kind === kind)));
  const blockers = excluded.filter(({record,kind}) => record.id === selectedRecordId || unresolvedKinds.has(kind));
  const blockedRows = blockers.map(({record,kind,revision}) => [
    `Product variant applicability · ${record.reference}`,
    `BLOCKED — ${variant ? `Source variant ${record.fields["productVariant"]?.trim() || "unspecified"} does not match the locked configuration` : "Confirm one locked product variant before using this source"}`,
    [ `${record.reference} · Rev ${revision} · Record ${record.id}`, ...variantRows.map(row => `${row.value} · ${row.source}`),
      `Owner ${kind === "firmware" ? "FW" : kind === "fixture" ? "EHW / EMF" : "EHW"} · Release review pending` ].join(" · "),
  ]);
  const applicableRows = tagged.filter(({record}) => !excludedIds.has(record.id)).map(({record,revision}) => [
    `Product variant applicability · ${record.reference}`,
    record.fields["productVariant"]!.trim(),
    [`${record.reference} · Rev ${revision} · Record ${record.id}`, ...variantRows.map(row => `${row.value} · ${row.source}`)].join(" · "),
  ]);
  return {records:records.filter(record => !excludedIds.has(record.id)), rows:[...blockedRows,...applicableRows], missingFields:blockedRows.map(row => row[0]!)};
}

export const jigCircuitColumns = ["DUT connector", "DUT pin", "Fixture channel", "Signal", "Direction", "Wire color", "Wire gauge", "Connection state"] as const;
export const fixtureRequirementSection = "Fixture circuit requirement traceability";
export const fixtureRequirementColumns = ["DUT connector", "DUT pin", "Fixture channel", "Master ID", "Locked requirement value"] as const;
export const jigCircuitSection = "Reviewed jig circuits";

export const stationFixtureTables = [
  { key:"pogoProbeRows", title:"Reviewed bed-of-nails and pogo map", columns:["Probe","Fixture channel","Board test point","Contact specification"], tab:"Jig Connection Map", channel:1 },
  { key:"fixtureSwitchRows", title:"Reviewed fixture relay and switch matrix", columns:["Relay or switch","Fixture channel","Normal state","Test state","Safe state","Drawing reference"], tab:"Jig Connection Map", channel:1 },
  { key:"simulatedLoadRows", title:"Reviewed simulated loads", columns:["Load","Fixture channel","Load type","Approved rating or setting","Source reference"], tab:"EOL Setup", channel:1 },
  { key:"stationProtectionRows", title:"Reviewed station safety controls", columns:["Control","Device or setting","Trigger","Safe response","Evidence reference"], tab:"EOL Setup", channel:null },
  { key:"stationRoutineCheckRows", title:"Reviewed station readiness checks", columns:["Station item","Routine check","When required","Abnormal response","Procedure reference"], tab:"EOL Setup", channel:null },
  { key:"stationReactionRows", title:"Reviewed EOL reaction plan", columns:["Decision point","Operator action","Quality or engineering action","Evidence to retain","Procedure reference"], tab:"EOL Setup", channel:null },
] as const;
const requiredStationItems: Readonly<Partial<Record<(typeof stationFixtureTables)[number]["key"], readonly string[]>>> = {
  stationProtectionRows: ["EMERGENCY STOP","REVERSE POLARITY","CURRENT FOLDBACK"],
  stationReactionRows: ["PASS","FIRST FAIL","RETEST FAIL","REPEATED FAILURE"],
};

export function reviewedFixtureOptions(records: readonly AnalysisRecord[]) {
  return approvedSources(records).filter(({ kind }) => kind === "fixture").map(({ record, revision }) => ({
    value: record.id,
    label: record.reference + " · Rev " + revision + " · " + record.title,
  }));
}

export function scopeFixtureRecords(records: readonly AnalysisRecord[], selectedRecordId?: string) {
  const selected = records.find(record => record.id === selectedRecordId);
  return sourceKind(selected?.type ?? "") === "fixture"
    ? records.filter(record => sourceKind(record.type) !== "fixture" || record.id === selectedRecordId)
    : records;
}

export function reviewEolSopStationInstructions(records: readonly AnalysisRecord[], fixtureId?: string) {
  const selected = reviewedFixtureOptions(records).some(option => option.value === fixtureId);
  const fixtureRecords = selected ? scopeFixtureRecords(records, fixtureId) : [];
  return reviewStationFixtureTables(fixtureRecords, reviewJigCircuits(fixtureRecords))
    .filter(section => section.title === "Reviewed station safety controls" ||
      section.title === "Reviewed station readiness checks" || section.title === "Reviewed EOL reaction plan");
}

export function reviewStationFixtureTables(records: readonly AnalysisRecord[], circuitReview: ReturnType<typeof reviewJigCircuits>) {
  const fixtures = approvedSources(records).filter(({kind}) => kind === "fixture");
  const cite = ({record,revision}: (typeof fixtures)[number]) => `${record.reference} · Rev ${revision} · Record ${record.id}`;
  const channels = new Set(circuitReview.rows.filter(row => row.at(-1) === "CONNECTED").map(row => row[5]?.toUpperCase()));
  return stationFixtureTables.map(spec => {
    const block = (reason: string) => ({
      title: spec.title, missingFields: [spec.title], rows: [[spec.title, `BLOCKED — ${reason}`,
        [...fixtures.map(cite), "Owner EHW / EMF / QA · Release review pending"].join(" · ")]],
    });
    if (fixtures.length !== 1) return block(fixtures.length ? "Select the intended approved fixture revision" : "No approved fixture revision is visible");
    const fixture = fixtures[0]!;
    const value = fixture.record.fields[spec.key]?.trim();
    if (!value) return block("Record the reviewed details on the approved fixture revision");
    const provenance = cite(fixture);
    const requiredItems = requiredStationItems[spec.key];
    const applicability = value.match(/^N\/A\s*:\s*(\S.*)$/i)?.[1];
    if (spec.channel !== null && applicability && !/[;|]/.test(applicability) && !/^(?:TBD|unknown|pending|none)\b/i.test(applicability)) {
      return {title:spec.title,missingFields:[],rows:[[spec.title,`Reviewed not applicable · ${applicability}`,provenance]]};
    }
    const rows: string[][] = [];
    const identifiers = new Set<string>();
    for (const [index,line] of value.split(/;|\r?\n/).entries()) {
      const cells = line.split("|").map(cell=>cell.trim());
      const identifier = cells[0]?.toUpperCase();
      if (cells.length !== spec.columns.length || !identifier || identifiers.has(identifier) ||
        cells.some(cell=>!cell || /^(?:TBD|unknown|pending|N\/A)(?:\s*:|$)/i.test(cell))) return block(`Confirm the unique item and required details on row ${index+1}`);
      if (spec.channel !== null) {
        const channel = cells[spec.channel]!;
        const localReason = channel.match(/^FIXTURE ONLY:\s*(\S.*)$/i)?.[1];
        const fixtureOnly = spec.key !== "pogoProbeRows" && localReason && !/^(?:TBD|unknown|pending|none|N\/A)\b/i.test(localReason);
        if (!fixtureOnly && !channels.has(channel.toUpperCase())) return block(`${identifier} references a channel outside the reviewed connected circuit map · ${channel}`);
      } else if (requiredItems && !requiredItems.includes(identifier)) return block(`Use a recognized station item on row ${index+1}: ${requiredItems.join(", ")}`);
      identifiers.add(identifier);
      rows.push([cells[0]!, cells.slice(1).map((cell,i)=>`${spec.columns[i+1]}: ${cell}`).join(" · "), provenance, ...cells]);
    }
    const missing = requiredItems?.filter(item=>!identifiers.has(item));
    if (missing?.length) return block(`Record the required station items · ${missing.join(", ")}`);
    return {title:spec.title,missingFields:[],rows};
  });
}

export const bringUpProcedureSection = "Reviewed bring-up steps";
export const bringUpProcedureColumns = ["Stage", "Operator action", "Tools", "Preconditions and safety checks", "Expected observation", "Stop and recovery"] as const;
const bringUpStages = ["Visual / ESD", "Continuity", "Power-up", "Rail check", "Programming", "Functional checks", "Restoration"] as const;
export const bringUpTestStages = [...bringUpStages, "EOL"] as const;

export function reviewBringUpSteps(records: readonly AnalysisRecord[], selectedRecordId?: string) {
  const selected = records.find(record => record.id === selectedRecordId);
  const procedures = approvedSources(records).filter(({record,kind}) => kind === "procedure" &&
    (sourceKind(selected?.type ?? "") !== "procedure" || record.id === selectedRecordId));
  const cite = ({record,revision}: (typeof procedures)[number]) => `${record.reference} · Rev ${revision} · Record ${record.id}`;
  const label = "Confirm reviewed bring-up steps";
  const blocked = (reason: string) => ({title:bringUpProcedureSection,missingFields:[label],rows:[
    [label, `BLOCKED — ${reason}`, [...procedures.map(cite), "Owner QA / EHW / EMF · Release review pending"].join(" · ")],
  ]});
  if (procedures.length !== 1) return blocked(procedures.length ? "Select the intended approved procedure" : "No approved procedure is visible");
  const procedure = procedures[0]!;
  const lines = procedure.record.fields["bringUpSteps"]?.trim().split(";") ?? [];
  if (lines.length !== bringUpStages.length) return blocked("Record each gated bring-up stage in order");
  const rows: string[][] = [];
  for (const [index, line] of lines.entries()) {
    const cells = line.split("|").map(value => value.trim());
    const stage = bringUpStages[index]!;
    if (cells.length !== bringUpProcedureColumns.length || cells[0] !== stage || cells.some(value => !value)) {
      return blocked(`Check the gated stage order and required entries for ${stage}`);
    }
    rows.push([stage, cells.slice(1).join(" · "), cite(procedure), ...cells]);
  }
  return {title:bringUpProcedureSection,rows,missingFields:[]};
}

export const mcuPinColumns = ["MCU pin", "Net", "Direction", "Active state", "Pull configuration", "Reset state", "Peripheral"] as const;
export const mcuPinSection = "Reviewed MCU pinout matrix";

export const analogScalingSection = "Reviewed analog input scaling and tolerances";
export const analogScalingColumns = ["ADC channel", "Input signal", "Divider components and values", "Vref", "Scaling equation", "Worst-case tolerance"] as const;
export const failSafeSection = "Reviewed DFMEA fail-safe defaults";
export const failSafeColumns = ["Driver or actuator output", "Boot state", "Brownout state", "Detected fault and safe state", "DFMEA item"] as const;
export const programmingInterfaceSection = "Reviewed programming and debug interface";
export const programmingInterfaceColumns = ["Header", "Debug interface", "Pin assignments", "Boot strap states", "Revision-specific jumpers"] as const;
export const communicationSection = "Reviewed communication matrix";
export const communicationColumns = ["Bus instance", "Interface type", "Transceiver", "Data rate", "Termination strategy", "Termination resistance", "Address map", "Chip-select polarity", "Message IDs", "Message definition"] as const;
export const connectorPinSection = "Reviewed assembly and connector pinout";
export const connectorPinColumns = ["Assembly or boundary", "Assembly revision", "Connector", "Pin", "Signal", "I/O type", "Electrical characteristics", "Function and notes"] as const;
export const indicatorSection = "Reviewed indicator behaviour";
export const indicatorColumns = ["Assembly", "Assembly revision", "Indicator ID", "Colour", "Function", "Operating behaviour", "Reviewed timing"] as const;

const hsiReviewTables = [
  { title: analogScalingSection, columns: analogScalingColumns, kind: "schematic", source: "schematic",
    key: "analogScalingRows", owner: "EHW / FW" },
  { title: failSafeSection, columns: failSafeColumns, kind: "dfmea", source: "Hardware DFMEA",
    key: "failSafeRows", owner: "EHW / FW / QA" },
  { title: programmingInterfaceSection, columns: programmingInterfaceColumns, kind: "pinout", source: "pinout schedule",
    key: "programmingInterfaceRows", owner: "EHW / FW" },
  { title: communicationSection, columns: communicationColumns, kind: "pinout", source: "pinout schedule",
    key: "communicationRows", owner: "EHW / FW" },
  { title: connectorPinSection, columns: connectorPinColumns, kind: "pinout", source: "pinout schedule",
    key: "connectorPinRows", owner: "EHW / FW" },
  { title: indicatorSection, columns: indicatorColumns, kind: "pinout", source: "pinout schedule",
    key: "indicatorRows", owner: "EHW / FW" },
] as const;

export type HsiDesignSourceSelections = Partial<Record<(typeof hsiReviewTables)[number]["kind"], string>>;

export function scopeHsiDesignRecords(records: readonly AnalysisRecord[], relatedRecordId: string, selections?: HsiDesignSourceSelections) {
  const related = records.find(record => record.id === relatedRecordId);
  const relatedKind = sourceKind(related?.type ?? "");
  return records.filter(record => {
    const kind = sourceKind(record.type);
    if (kind !== "pinout" && kind !== "schematic" && kind !== "dfmea") return true;
    const preferredId = selections?.[kind] || (kind === relatedKind ? relatedRecordId : undefined);
    return !preferredId || record.id === preferredId;
  });
}

export function hsiDesignSourceOptions(records: readonly AnalysisRecord[]) {
  const approved = approvedSources(records);
  const sourceKinds = new Map(hsiReviewTables.map(spec => [spec.kind, spec]));
  return [...sourceKinds.values()].map(spec => ({
    kind: spec.kind,
    label: `Approved ${spec.source}`,
    options: approved.filter(({kind}) => kind === spec.kind).map(({record,revision}) => ({
      value: record.id,
      label: `${record.reference} · Rev ${revision}`,
    })),
  }));
}

const communicationRequirementColumns = [
  { id: "INT-0121", heading: "Data rate" },
  { id: "INT-0123", heading: "Termination strategy" },
  { id: "INT-0122", heading: "Message definition" },
] as const;

export function reviewHsiDesignTables(records: readonly AnalysisRecord[], selectedRecordId?: string, analogRequirement?: { count: number; source: string }, selections?: HsiDesignSourceSelections, trace: ReturnType<typeof traceHardwareRequirements> = []) {
  const selected = records.find(record => record.id === selectedRecordId);
  const approved = approvedSources(records);
  return hsiReviewTables.map(spec => {
    const preferredId = selections?.[spec.kind] || (sourceKind(selected?.type ?? "") === spec.kind ? selectedRecordId : undefined);
    const sources = approved.filter(({record,kind}) => kind === spec.kind &&
      (!preferredId || record.id === preferredId));
    const cite = ({record,revision}: (typeof sources)[number]) => [
      `${record.reference} · Rev ${revision} · Record ${record.id}`,
      spec.kind === "pinout" && record.fields["hardwareRevision"] && `PCB ${record.fields["hardwareRevision"]}`,
    ].filter(Boolean).join(" · ");
    const requirement = spec.kind === "schematic" ? analogRequirement : undefined;
    const wired = spec.title === communicationSection ? trace.filter(row => !row.missing &&
      (row.id === "INT-0116" || communicationRequirementColumns.some(mapping => mapping.id === row.id))) : [];
    const indicatorRequirements = spec.title === indicatorSection ? trace.filter(row=>/^INT-0(?:18[6-9]|19[0-2])$/.test(row.id)) : [];
    const indicatorEvidence = [...new Set(indicatorRequirements.map(row=>`${row.id} · ${row.value} · ${row.source}`))];
    const indicatorCounts = [...new Set(indicatorRequirements.filter(row=>row.id === "INT-0186").map(row=>row.value.trim()))];
    const countValue = indicatorCounts[0]?.match(/^(\d+)(?:\s+LEDs?)?$/i)?.[1];
    const indicatorCount = countValue === undefined ? undefined : Number(countValue);
    const block = (reason: string) => ({ title: spec.title, missingFields: [spec.title], rows: [
      [spec.title, `BLOCKED — ${reason}`, [...sources.map(cite), ...(requirement ? [`INT-0083 · ${requirement.source}`] : []),
        ...new Set(wired.map(row => `${row.id} · ${row.source}`)), ...indicatorEvidence, `Owner ${spec.owner} · Release review pending`].join(" · ")],
    ] });
    if (sources.length !== 1) return block(sources.length ? `Select the intended approved ${spec.source} revision`
      : preferredId ? `Selected ${spec.source} record ${preferredId} is unavailable or awaiting approval` : `No approved ${spec.source} is visible`);
    const source = sources[0]!;
    const data = source.record.fields[spec.key]?.trim();
    if (!data) return block(`Record the reviewed rows or a documented applicability decision on the approved ${spec.source}`);
    if (spec.kind === "pinout" && !source.record.fields["hardwareRevision"]?.trim()) return block("Record the supported PCB revision on the approved pinout schedule");
    if (indicatorCounts.length && (indicatorCounts.length > 1 || indicatorCount === undefined)) return block("Reconcile the locked indicator count before using the reviewed diagram");
    const requiredCount = requirement?.count;
    const reason = data.match(/^N\/A\s*:\s*(\S.*)$/i)?.[1];
    if (reason && !/[;|]/.test(reason) && !/^(?:TBD|unknown|pending|none)\b/i.test(reason)) {
      if (requiredCount) return block(`The locked INT-0083 baseline requires ${requiredCount} analog inputs`);
      if (wired.length) return block("Reconcile the not-applicable decision with the locked wired-interface requirements");
      if (indicatorRequirements.some(row=>row.id !== "INT-0186") || (indicatorCount ?? 0) > 0) return block("Reconcile the not-applicable decision with the locked indicator requirements");
      return { title: spec.title, missingFields: [], rows: [[spec.title, `Reviewed not applicable · ${reason}`, [cite(source),...indicatorEvidence].join(" · ")]] };
    }
    const rows: string[][] = [];
    const identifiers = new Set<string>();
    const assemblyRevisions = new Map<string, string>();
    const isConnectorTable = spec.title === connectorPinSection;
    const isIndicatorTable = spec.title === indicatorSection;
    for (const [index, line] of data.split(/;|\r?\n/).entries()) {
      const cells = line.split("|").map(cell => cell.trim());
      const [first, revision, connector, pin] = cells;
      const assembly = first?.toUpperCase();
      const identifier = assembly && (isConnectorTable ? JSON.stringify([assembly, connector?.toUpperCase(), pin?.toUpperCase()])
        : isIndicatorTable ? JSON.stringify([assembly, connector?.toUpperCase()]) : assembly);
      const identityLabel = isConnectorTable ? "assembly, connector and pin" : isIndicatorTable ? "assembly and indicator ID" : spec.columns[0];
      if (cells.length !== spec.columns.length || !identifier || !assembly || /^N\/A\b/.test(assembly) || identifiers.has(identifier) ||
        (isConnectorTable && [revision, connector, pin].some(value => /^N\/A\b/i.test(value ?? ""))) ||
        (isIndicatorTable && cells.slice(0,-1).some(value=>/^N\/A\b/i.test(value))) ||
        cells.some(cell => !cell || /^(?:TBD|unknown|pending|N\/A)$/i.test(cell))) {
        return block(`Check all required values and the unique ${identityLabel} on row ${index + 1}`);
      }
      if ((isConnectorTable || isIndicatorTable) && assembly && revision) {
        const previous = assemblyRevisions.get(assembly);
        if (previous && previous.toUpperCase() !== revision.toUpperCase()) return block(`Reconcile the assembly revisions for ${first}: «${previous}» / «${revision}»`);
        assemblyRevisions.set(assembly, revision);
      }
      identifiers.add(identifier);
      rows.push([isConnectorTable ? `${first} · ${connector} · ${pin}` : isIndicatorTable ? `${first} · ${connector}` : cells[0]!,
        cells.slice(1).map((cell, index) => `${spec.columns[index + 1]}: ${cell}`).join(" · "), cite(source), ...cells]);
    }
    if (requiredCount !== undefined && rows.length !== requiredCount) {
      return block(`The approved schematic has ${rows.length} analog rows; the locked INT-0083 baseline requires ${requiredCount}`);
    }
    if (indicatorCount !== undefined && rows.length !== indicatorCount) {
      return block(`The approved pinout has ${rows.length} indicators; locked INT-0186 requires ${indicatorCount}`);
    }
    if (wired.length) {
      const interfaces = [...new Set(wired.filter(row => row.id === "INT-0116").map(row => row.value))];
      const interfaceColumn = communicationColumns.indexOf("Interface type");
      const matchingRows = rows.filter(row => interfaces.some(value => engineeringValueKey(value) === engineeringValueKey(row[interfaceColumn + 3]!)));
      if (interfaces.length !== 1 || !matchingRows.length) {
        return block(`Identify the reviewed bus that matches locked INT-0116${interfaces.length ? ` «${interfaces.join(" / ")}»` : ""}`);
      }
      const mismatches = communicationRequirementColumns.flatMap(({id, heading}) => {
        const locked = [...new Set(wired.filter(row => row.id === id).map(row => row.value))];
        if (!locked.length) return [];
        const column = communicationColumns.indexOf(heading);
        const approved = [...new Set(matchingRows.map(row => row[column + 3]!))];
        const keys = new Set(locked.map(engineeringValueKey));
        return keys.size === 1 && approved.every(value => !/^N\/A\s*:/i.test(value) && keys.has(engineeringValueKey(value))) ? []
          : [{ column, issue: `${id} source «${approved.join(" / ")}» / locked «${locked.join(" / ")}»` }];
      });
      const provenance = [cite(source), ...new Set(wired.map(row => `${row.id} · ${row.source}`)),
        ...(mismatches.length ? [`Owner ${spec.owner} · Release review pending`] : [])].join(" · ");
      const matching = new Set(matchingRows);
      return {
        title: spec.title,
        missingFields: mismatches.map(({issue}) => `Reconcile ${issue}`),
        rows: rows.map(row => {
          const cells = row.slice(3);
          if (matching.has(row)) for (const {column,issue} of mismatches) cells[column] = `BLOCKED — ${issue}`;
          return [cells[0]!, cells.slice(1).map((cell, index) => `${spec.columns[index + 1]}: ${cell}`).join(" · "), provenance, ...cells];
        }),
      };
    }
    return { title: spec.title, missingFields: [], rows };
  });
}

export function reviewMcuPinout(records: readonly AnalysisRecord[], selectedRecordId?: string) {
  const selected = records.find(record => record.id === selectedRecordId);
  const pinoutId = selected && sourceKind(selected.type) === "pinout" ? selected.id : undefined;
  const schedules = approvedSources(records).filter(({record,kind}) => kind === "pinout" && (!pinoutId || record.id === pinoutId));
  const label = "Confirm reviewed MCU pinout matrix";
  const cite = (item: (typeof schedules)[number]) => `${item.record.reference} · Rev ${item.revision} · Record ${item.record.id}`;
  const blocked = (reason: string) => ({title:mcuPinSection,missingFields:[label],rows:[
    [label, `BLOCKED — ${reason}`, [...schedules.map(cite), "Owner EHW / FW · Release review pending"].join(" · ")],
  ]});
  if (schedules.length !== 1) return blocked(schedules.length ? "Select the intended approved pinout schedule" : "No approved pinout schedule is visible");
  const schedule = schedules[0]!;
  const data = schedule.record.fields["mcuPinRows"]?.trim();
  if (!data) return blocked("Record the MCU pin rows on the approved pinout schedule");
  const source = cite(schedule);
  const rows: string[][] = [];
  const seen = new Set<string>();
  for (const [index, row] of data.split(";").entries()) {
    const cells = row.split("|").map(cell => cell.trim());
    const [pin, net, direction, active, pull, reset, peripheral] = cells;
    if (cells.length !== mcuPinColumns.length || !pin || !net || !direction || !active || !pull || !reset || !peripheral ||
      seen.has(pin.toUpperCase()) || !["INPUT", "OUTPUT", "BIDIRECTIONAL", "ANALOG", "HIGH-Z", "POWER", "NC"].includes(direction)) {
      return blocked(`Check required states, direction and unique pin on row ${index + 1}`);
    }
    seen.add(pin.toUpperCase());
    rows.push([pin, `${net} · ${direction} · Active ${active} · Pull ${pull} · Reset ${reset} · Peripheral ${peripheral}`, source, ...cells]);
  }
  return {title:mcuPinSection,rows,missingFields:[]};
}

export function reviewJigCircuits(records: readonly AnalysisRecord[], selectedRecordId?: string) {
  const selected = records.find(record => record.id === selectedRecordId);
  const fixtureId = selected && sourceKind(selected.type) === "fixture" ? selected.id : undefined;
  const fixtures = approvedSources(records).filter(({record,kind}) => kind === "fixture" && (!fixtureId || record.id === fixtureId));
  const reviewLabel = "Confirm reviewed jig circuit map";
  const reviewOwner = "Owner EHW / EMF · Release review pending";
  const cite = (fixture: (typeof fixtures)[number]) => `${fixture.record.reference} · Rev ${fixture.revision} · Record ${fixture.record.id}`;
  const block = (reason: string, sources: string[]) => ({
    title: jigCircuitSection,
    rows: [[reviewLabel, `BLOCKED — ${reason}`, [...sources, reviewOwner].join(" · ")]],
    missingFields: [reviewLabel],
    fixture: undefined,
  });
  if (fixtures.length !== 1) return block(fixtures.length ? "Select the intended approved fixture revision" : "No approved fixture revision is visible", fixtures.map(cite));
  const fixture = fixtures[0]!;
  const source = cite(fixture);
  const map = fixture.record.fields["jigCircuitRows"]?.trim();
  if (!map) return block("Record the DUT-to-fixture circuit rows on the approved fixture revision", [source]);

  const seen = new Set<string>();
  const rows: string[][] = [];
  for (const [index, row] of map.split(";").entries()) {
    const cells = row.split("|").map(cell => cell.trim());
    const [connector, pin, channel, signal, direction, color, gauge, state] = cells;
    const circuit = `${connector?.toUpperCase()}|${pin?.toUpperCase()}`;
    const connected = state === "CONNECTED";
    if (cells.length !== jigCircuitColumns.length || !connector || !pin || seen.has(circuit) ||
      (connected ? !channel || !signal || !direction || !["DRIVE", "SENSE", "BIDIRECTIONAL", "PASSIVE"].includes(direction) || !color || !gauge
        : (state !== "NC" && state !== "DNP") || Boolean(channel || direction || color || gauge))) {
      return block(`Check required columns, connection state, and unique DUT pin on row ${index + 1}`, [source]);
    }
    seen.add(circuit);
    const summary = connected ? `${signal} · ${direction} · Fixture ${channel} · ${color} · ${gauge}` : `${state}${signal ? ` · ${signal}` : ""}`;
    rows.push([`${connector} · ${pin}`, summary, source, ...cells]);
  }
  return { title: jigCircuitSection, rows, missingFields: [], fixture: fixture.record };
}

export function reviewFixtureRequirementLinks(
  circuitReview: ReturnType<typeof reviewJigCircuits>,
  baseline: Pick<InputSheet,"id"|"version"> | undefined,
  trace: ReturnType<typeof traceHardwareRequirements>,
) {
  const fixture = circuitReview.fixture;
  if (!fixture) return undefined;
  const declared = fixture.fields["fixtureRequirementRows"]?.trim();
  const source = circuitReview.rows[0]?.[2] ?? fixture.reference;
  const rows: string[][] = [], missingFields: string[] = [];
  const block = (label: string, reason: string, requirementSources: string[] = []) => {
    missingFields.push(`${label} · ${reason}`);
    rows.push([label,`BLOCKED — ${reason}`,[source,...requirementSources,"Owner EHW / EMF · Release review pending"].join(" · ")]);
  };
  const result = {title:fixtureRequirementSection,rows,missingFields};
  if (!declared) {
    if (!trace.length) return undefined;
    block("Fixture requirement links","record which reviewed fixture circuits implement the selected requirements");
    return result;
  }
  if (!baseline || fixture.fields["requirementSheetId"] !== baseline.id || fixture.fields["requirementVersion"] !== String(baseline.version)) {
    block("Fixture requirement links","review the fixture links against the exact locked requirements baseline",[
      `Fixture cited version ${fixture.fields["requirementVersion"] || "unrecorded"}`,
      baseline ? `Current locked version ${baseline.version} · Sheet ${baseline.id}` : "Current approved baseline unavailable",
    ]);
    return result;
  }
  const key = (connector: string, pin: string) => `${connector.toUpperCase()}|${pin.toUpperCase()}`;
  const circuits = new Map(circuitReview.rows.filter(row=>row.at(-1) === "CONNECTED")
    .map(([, , , connector = "", pin = "", channel = ""]) => [key(connector,pin),{connector,pin,channel}]));
  const requirements = new Map<string, typeof trace>();
  for (const row of trace) requirements.set(row.id,[...(requirements.get(row.id) ?? []),row]);
  const links = declared.split(/;|\r?\n/).filter(row=>row.trim()).map(row=>row.split("|").map(cell=>cell.trim()));
  const counts = new Map<string,number>();
  for (const [connector = "",pin = "",master = ""] of links) {
    const id = `${key(connector,pin)}|${master}`;
    counts.set(id,(counts.get(id) ?? 0)+1);
  }
  for (const [index,cells] of links.entries()) {
    const [connector = "",pin = "",master = ""] = cells;
    const link = `${connector} · ${pin} · ${master}`;
    const circuitKey = key(connector,pin);
    const circuit = circuits.get(circuitKey);
    if (cells.length !== 3 || !/^INT-\d{4}$/.test(master) || !circuit || counts.get(`${circuitKey}|${master}`) !== 1) {
      block(`Fixture requirement link ${index+1}`,`confirm a unique connected DUT connector and pin with one valid Master ID (${link})`);
      continue;
    }
    const locked = requirements.get(master) ?? [];
    const effective = new Set(locked.map(row=>engineeringValueKey(row.value)));
    const lockedSources = [...new Set(locked.map(row=>row.source))];
    if (!locked[0] || locked.some(row=>row.missing) || effective.size !== 1) {
      block(link,"resolve missing, inapplicable or conflicting locked fixture requirements",lockedSources);
      continue;
    }
    rows.push([link,locked[0].value,[source,...lockedSources].join(" · "),circuit.connector,circuit.pin,circuit.channel,master,locked[0].value]);
  }
  if (!links.length) block("Fixture requirement links","record at least one reviewed circuit and Master ID");
  return result;
}

const wiredFields = [
  {id:"INT-0121",field:"wiredDataRate",kinds:["pinout","firmware"]},
  {id:"INT-0122",field:"wiredMessageDefinition",kinds:["firmware"]},
  {id:"INT-0123",field:"wiredTerminationPreference",kinds:["pinout"]},
];

export function reviewWiredSourceValues(trace: ReturnType<typeof traceHardwareRequirements>, relatedRecords: readonly AnalysisRecord[]) {
  const sources = approvedSources(relatedRecords);
  const context = new Set(trace.filter(row=>row.id==="INT-0116"&&!row.missing).map(row=>engineeringValueKey(row.value)));
  const blockedMasterIds = new Set<string>();
  const rows = wiredFields.flatMap(({id,field,kinds})=>{
    const requirements = trace.filter(row=>row.id===id&&!row.missing);
    if(!requirements.length)return [];
    const comparable = sources.flatMap(({record,kind,revision})=>{
      const value = record.fields[field]?.trim();
      if(!value||!kinds.includes(kind))return [];
      const interfaceType = record.fields["wiredInterfaceType"]?.trim();
      return [{value,interfaceType,reference:`${record.reference} · Rev ${revision} · Record ${record.id}`}];
    });
    if(!comparable.length)return [];
    const [first] = requirements;
    const values = [...new Set(requirements.map(row=>row.value))];
    const keys = new Set(values.map(engineeringValueKey));
    const qualified = context.size===1&&comparable.every(source=>source.interfaceType&&context.has(engineeringValueKey(source.interfaceType)));
    const matches = qualified&&keys.size===1&&comparable.every(source=>keys.has(engineeringValueKey(source.value)));
    const owners = [...new Set(requirements.map(row=>row.owner||"EHW / FW"))].join(" / ");
    const references = comparable.map(source=>`${source.reference} · ${source.interfaceType||"Interface not recorded"} · «${source.value}»`);
    const provenance = [...new Set(requirements.map(row=>row.source)),...references];
    if(!matches){
      blockedMasterIds.add(id);
      provenance.push(`Owner ${owners} · Release review pending`);
    }
    const comparison = matches ? "Approved source matches the locked requirement"
      : !qualified ? "BLOCKED — confirm the same wired interface before comparing values"
      : `BLOCKED — reconcile approved source with locked ${values.map(value=>`«${value}»`).join(" / ")}`;
    return [[first!.field,comparison,provenance.join(" · ")]];
  });
  return {title:"Wired interface source comparisons",rows,blockedMasterIds,missingFields:[...blockedMasterIds].map(id=>`${id} · reconcile wired interface source`)};
}

export function engineeringOriginalRecordIds(records: readonly AnalysisRecord[], includeFirmware: boolean, includeCertificates = false) {
  return approvedSources(records).filter(source => Object.hasOwn(engineeringOriginalTypes, source.kind) &&
    (includeFirmware || source.kind !== "firmware") &&
    (includeCertificates || source.kind !== "certificate")).map(source => source.record.id).sort();
}

export const stationQualificationSection = "Reviewed station qualification";
export const stationQualificationColumns = ["Control ID", "Expected result", "Observed result", "Evidence reference"] as const;

const qualificationFields = [
  ["Product configuration", "qualificationProduct"], ["Firmware or software build", "qualificationBuild"],
  ["Test recipe", "qualificationRecipe"], ["Work instruction", "qualificationInstructions"],
  ["Operator readiness", "qualificationOperatorEvidence"],
] as const;

function qualificationValue(value: string | undefined) {
  const text = value?.trim() ?? "";
  return /^(?:TBD|unknown|pending|none|N\/A)(?:\s*:|\s|$)/i.test(text) ? "" : text;
}

export function mergeApprovedEngineeringSources<T extends {
  sections: { title: string; rows: string[][] }[];
  missingFields: string[];
  completionPercentage: number;
}>(draft: T, relatedRecords: readonly AnalysisRecord[], asOf = new Date().toISOString().slice(0, 10), linkedOriginals?: readonly EngineeringOriginal[]): T {
  const sources = approvedSources(relatedRecords);
  if (!sources.length) return draft;
  const missing = new Set(draft.missingFields);
  const total = draft.sections.reduce((count, section) => count + section.rows.length, 0);
  const describe = (source: typeof sources[number]) => {
    const date = (source.record.fields["issueDate"] || source.record.fields["documentDate"] || source.record.fields["firmwareBuildDate"])?.trim();
    const decision = source.kind === "calibration" || source.kind === "qualification" ? source.record.fields["controlledReviewDecision"] : undefined;
    return `${source.record.reference} · Rev ${source.revision} · ${source.record.status}${date ? ` · Source date ${date}` : ""} · Record ${source.record.id}${decision ? ` · ${decision}` : ""}`;
  };
  const fixtures = sources.filter(source => source.kind === "fixture");
  const calibrationReviews = sources.filter(source => source.kind === "calibration");
  const controlledReviewIssues = (kind: "calibration"|"qualification") => relatedRecords.flatMap(record =>
    sourceKind(record.type) === kind && record.fields["controlledReviewIssue"] ? [record.fields["controlledReviewIssue"]] : []);
  const calibrationSources = new Map<string, string>();
  const instrumentIds = (value?: string) => [...new Set((value ?? "").split(/[;,\n]/).map(id=>id.trim()).filter(Boolean))];
  const validDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  const requiredInstruments = instrumentIds(fixtures.length === 1 ? fixtures[0]?.record.fields["fixtureInstrumentIds"] : undefined);
  if (fixtures.length === 1) {
    const fixture = fixtures[0]!;
    for (const review of calibrationReviews) {
      const fields = review.record.fields;
      const start = fields["calibrationValidFrom"]?.trim() ?? "";
      const expiry = fields["calibrationValidThrough"]?.trim() ?? "";
      const covered = new Set(instrumentIds(fields["calibrationInstrumentIds"]));
      if (![fixture.record.id,fixture.record.reference].includes(fields["fixtureReference"]?.trim() ?? "") ||
        fields["fixtureRevision"]?.trim() !== fixture.revision || !validDay(start) || !validDay(expiry) ||
        start > asOf || expiry < asOf || !fields["calibrationEvidence"]?.trim() || !requiredInstruments.length ||
        !requiredInstruments.every(id=>covered.has(id))) continue;
      calibrationSources.set(review.record.id, `${describe(fixture)} · Valid from ${start} UTC · Valid through ${expiry} UTC · Instruments ${requiredInstruments.join(", ")}`);
    }
  }
  const usableSources = sources.filter(source => source.kind !== "calibration" || calibrationSources.has(source.record.id));
  const reviewedQualification = draft.sections.some(section => section.rows.some(([field]) => field === "stationQualification")) ? (() => {
    const fixture = fixtures.length === 1 ? fixtures[0] : undefined;
    const candidates = sources.filter(source => source.kind === "qualification" && fixture &&
      [fixture.record.id,fixture.record.reference].includes(source.record.fields["fixtureReference"]?.trim() ?? "") &&
      source.record.fields["fixtureRevision"]?.trim() === fixture.revision);
    const evidence = [fixture && describe(fixture), ...candidates.map(describe), ...controlledReviewIssues("qualification")].filter(Boolean).join(" · ");
    const block = (reason: string, details: string[][] = [], source = evidence) => ({
      value: `BLOCKED — ${reason}`, source: [source, "Owner QA / EMF · Release review pending"].filter(Boolean).join(" · "), details, blocked:true,
    });
    const candidate = candidates.length === 1 ? candidates[0] : undefined;
    if (!candidate || !fixture) return block(candidates.length > 1 ? "Resolve multiple approved qualification reviews for this fixture revision"
      : "Confirm an approved QA qualification review for the exact fixture revision");
    const f = candidate.record.fields;
    const runDate = f["qualificationDate"]?.trim() ?? "";
    const stationRevision = qualificationValue(f["qualificationStationRevision"]);
    const calibration = calibrationReviews.find(source => calibrationSources.has(source.record.id) &&
      [source.record.id,source.record.reference].includes(f["qualificationCalibrationReference"]?.trim() ?? "") &&
      source.revision === f["qualificationCalibrationRevision"]?.trim());
    const detailsSource = [evidence, calibration && describe(calibration), runDate && `Qualification date ${runDate} UTC`].filter(Boolean).join(" · ");
    if (!stationRevision || stationRevision !== fixture.record.fields["stationRevision"]?.trim() ||
        !validDay(runDate) || runDate > asOf || !calibration || calibrationSources.size !== 1 ||
        runDate < (calibration.record.fields["calibrationValidFrom"]?.trim() ?? "")) {
      return block("Match the station revision and QA calibration to the qualification and draft dates", [], detailsSource);
    }
    const config = qualificationFields.map(([name,key])=>{
      const value = qualificationValue(f[key]);
      const buildInapplicability = key === "qualificationBuild" ? f[key]?.match(/^N\/A:\s*(.+)$/i)?.[1] : undefined;
      return [name, value || (qualificationValue(buildInapplicability) ? `Reviewed not applicable · ${buildInapplicability}` : ""), detailsSource];
    });
    const raw = f["qualificationChallengeRows"]?.trim();
    const rows = raw ? raw.split(/;|\r?\n/).map(line => line.split("|").map(cell => cell.trim())) : [];
    const valid = rows.length > 0 && rows.every(([id,expected,observed,reference,...extra]) =>
      qualificationValue(id) && qualificationValue(reference) && !extra.length &&
      (expected === "PASS" || expected === "FAIL") && (observed === "PASS" || observed === "FAIL"));
    const controls = valid ? rows.map(row => [row[0]!, `${row[1]} expected · ${row[2]} observed · Evidence ${row[3]}`, detailsSource, ...row]) : [];
    const recorded = [...config.filter(([,value])=>value), ...controls];
    if (config.some(([,value])=>!value) || !valid || new Set(rows.map(row=>row[0]!.toUpperCase())).size !== rows.length ||
        !rows.some(row=>row[1] === "PASS") || !rows.some(row=>row[1] === "FAIL") || rows.some(row=>row[1] !== row[2])) {
      return block("Confirm configuration, operator readiness and unique known pass and fail controls with matching recorded results", recorded, detailsSource);
    }
    return {value:`${candidate.record.reference} · Station Rev ${stationRevision}`,source:detailsSource,details:recorded,blocked:false};
  })() : undefined;
  const inventoryBlockers: string[] = [];
  const inventory = linkedOriginals ? usableSources.flatMap(source => {
    if (source.kind === "firmware" || source.kind === "certificate" || source.kind === "calibration" || source.kind === "qualification" || source.kind === "dfmea" || source.kind === "procedure") return [];
    const types: readonly string[] = engineeringOriginalTypes[source.kind];
    const attached = linkedOriginals.filter(file => file.recordId === source.record.id && types.includes(file.documentType));
    const exact = attached.filter(file => file.revision === source.revision);
    const file = exact.length === 1 ? exact[0] : undefined;
    const label = `Original · ${source.record.reference}`;
    const describeFile = (item: EngineeringOriginal) => `${item.name} · File ${item.fileId} · Document ${item.documentId} · Rev ${item.revision}`;
    if (file?.verified && /^[a-f0-9]{64}$/i.test(file.checksum)) {
      return [[label, `${file.name} · Verified original`, `${describe(source)} · ${describeFile(file)} · SHA-256 ${file.checksum}`]];
    }
    const problem = exact.length > 1 ? "Multiple originals at the approved revision"
      : file ? "Exact original has no valid stored-byte receipt" : "No controlled original at the approved revision";
    const owner = source.kind === "fixture" ? "EHW / EMF" : "EHW";
    inventoryBlockers.push(label);
    return [[label, `BLOCKED — ${problem}`, [describe(source), ...attached.map(describeFile), `Owner ${owner} · Release review pending`].join(" · ")]];
  }) : [];
  const firmware = usableSources.filter(source => source.kind === "firmware");
  const release = firmware.length === 1 ? firmware[0] : undefined;
  const originals = release ? (linkedOriginals ?? []).filter(file => file.recordId === release.record.id && file.revision === release.revision && file.documentType === "Firmware binary") : [];
  const original = originals.length === 1 ? originals[0] : undefined;
  const declared = release?.record.fields["firmwareChecksum"]?.trim().toLowerCase();
  const identity = original ? `${original.name} · File ${original.fileId} · Document ${original.documentId} · Rev ${original.revision}` : "";
  const firmwareEvidence = [firmware.map(describe).join(" | "), identity].filter(Boolean).join(" · ");
  const firmwareProblem = firmware.length > 1 ? "Confirm the intended approved firmware release"
    : originals.length > 1 ? "Resolve multiple binaries at the approved release revision"
    : !original?.verified ? "Verify the original binary at the approved release revision"
    : !declared || !/^[a-f0-9]{64}$/.test(declared) ? "Record the release's declared SHA-256"
    : original.checksum.toLowerCase() !== declared ? `Declared SHA-256 ${declared} differs from verified SHA-256 ${original.checksum}` : "";
  const sections = draft.sections.map(section => ({
    ...section,
    rows: section.rows.map(row => {
      const [field = ""] = row;
      if ((field === "firmwareOriginal" || field === "firmwareChecksum") && firmware.length) {
        if (firmwareProblem) {
          missing.add(field);
          return [field, `BLOCKED — ${firmwareProblem}`, firmwareEvidence];
        }
        missing.delete(field);
        return [field, field === "firmwareOriginal" ? original!.name : declared!, `${firmwareEvidence} · SHA-256 ${declared} · Verified original`];
      }
      if (["oscillatorSource","clockEvidence","firmwareClockSetup"].includes(field)) {
        const drawings=usableSources.filter(s=>s.kind==="schematic");
        const drawing=drawings.length===1?drawings[0]:undefined;
        const pcb=drawing?.record.fields["hardwareRevision"]?.trim();
        const pins=usableSources.filter(s=>s.kind==="pinout");
        const conflict=pins.some(s=>s.record.fields["hardwareRevision"]?.trim()!==pcb);
        const fw=field==="firmwareClockSetup";
        const originalsForDrawing=(linkedOriginals??[]).filter(file=>file.recordId===drawing?.record.id&&file.revision===drawing?.revision&&file.documentType==="Schematic PDF");
        const issue=!pcb?"Identify one approved schematic and its PCB revision"
          :originalsForDrawing.length!==1||!originalsForDrawing[0]?.verified?"Verify one schematic PDF at the approved drawing revision"
          :conflict?"Reconcile pinout and schematic PCB revisions"
          :fw&&release?.record.fields["supportedPcbRevision"]?.trim()!==pcb?"Match one approved firmware release to PCB "+pcb
          :fw&&firmwareProblem?firmwareProblem:"";
        if(issue){
          missing.add(field);
          return [field,"BLOCKED — "+issue,[...drawings,...pins,...(fw?firmware:[])].map(describe).join(" | ")];
        }
      }
      const found = usableSources.flatMap(source => {
        const value = fieldRules[source.kind]?.includes(field) ? source.record.fields[field]?.trim() : undefined;
        if (!value) return [];
        const calibration = calibrationSources.get(source.record.id);
        return [{ value, reference: calibration ? `${describe(source)} · Fixture ${calibration}` : describe(source) }];
      });
      const first = found[0];
      if (field === "stationQualification" && reviewedQualification) {
        if (reviewedQualification.blocked) missing.add(field);
        else missing.delete(field);
        return [field, reviewedQualification.value, reviewedQualification.source];
      }
      if (field === "calibrationEvidence" && found.length !== 1) {
        missing.add(field);
        const reason = found.length ? "Resolve overlapping approved QA calibration reviews"
          : !requiredInstruments.length ? "Record instrument IDs on one approved fixture revision"
          : "Confirm one approved QA calibration review covers all fixture instruments on the draft date";
        return [field, `BLOCKED — ${reason}`, [
          ...fixtures.map(describe), ...calibrationReviews.map(describe), ...controlledReviewIssues("calibration"),
          requiredInstruments.length ? `Required instruments ${requiredInstruments.join(", ")}` : "",
          `Draft date ${asOf} UTC`, "Owner QA / EMF · Release review pending",
        ].filter(Boolean).join(" · ")];
      }
      if (!first) return row;
      const references = found.map(source => source.reference).join(" | ");
      if (!found.every(source => engineeringValueKey(source.value) === engineeringValueKey(first.value))) {
        missing.add(field);
        return [field, `BLOCKED — source values differ: ${[...new Set(found.map(source => source.value))].join(" / ")}`, references];
      }
      missing.delete(field);
      return [field, first.value, references];
    }),
  }));
  return {
    ...draft,
    completionPercentage: total ? Math.round((total - missing.size) / total * 100) : 0,
    missingFields: [...missing, ...inventoryBlockers],
    sections: [...sections, {
      title: "Approved engineering sources",
      rows: usableSources.map(source => [source.kind.toUpperCase(), source.record.title, describe(source)]),
    }, ...(reviewedQualification?.details.length ? [{title:stationQualificationSection,rows:reviewedQualification.details}] : []),
    ...(inventory.length ? [{ title: "Engineering original file review", rows:inventory }] : [])],
  };
}

const ownerDraftFields: Readonly<Record<string, string>> = {
  interfaceOwners: "Interface owners",
  procedureReference: "Procedure reference",
  prePowerChecks: "Pre-power review notes",
  safeShutdown: "Safe shutdown review notes",
  jumperRestoration: "Jumper restoration review notes",
  eolSetup: "EOL setup notes",
  measurementMethod: "Proposed measurement method",
  handoffOwner: "Handoff owner",
  unitEvidenceReviewNotes: "Evidence review preparation notes",
  changeImpact: "Change impact notes",
};

export type HardwareOwnerInput = { value: string; reference: string };
const ownerPrefix = "Owner draft input · ";
const ownerSuffix = " · Verification pending";

export function readHardwareOwnerInputs(sections: readonly { rows: string[][] }[]) {
  return Object.fromEntries(sections.flatMap(section => section.rows.flatMap(([field, value, source]) =>
    field && value && Object.hasOwn(ownerDraftFields, field) && source?.startsWith(ownerPrefix) && source.endsWith(ownerSuffix)
      ? [[field, { value, reference: source.slice(ownerPrefix.length, -ownerSuffix.length) }]] : [],
  ))) as Record<string, HardwareOwnerInput>;
}

export function editableHardwareDraftFields(draft: { sections: { rows: string[][] }[]; missingFields: string[] }) {
  const missing = new Set(draft.missingFields);
  return [...new Set(draft.sections.flatMap(section => section.rows.flatMap(([field, value, source]) =>
    field && Object.hasOwn(ownerDraftFields, field) && missing.has(field) && source === "No source provided" && value?.startsWith("TBD")
      ? [field] : [],
  )))].map(field => ({ field, label: ownerDraftFields[field]! }));
}

export function applyHardwareOwnerInputs<T extends {
  sections: { title: string; rows: string[][] }[];
  missingFields: string[];
}>(draft: T, inputs: Readonly<Record<string, HardwareOwnerInput>>): T {
  const editable = new Set(editableHardwareDraftFields(draft).map(({ field }) => field));
  return {
    ...draft,
    sections: draft.sections.map(section => ({
      ...section,
      rows: section.rows.map(row => {
        const [field = ""] = row;
        const input = inputs[field];
        if (!editable.has(field) || !input?.value.trim() || !input.reference.trim()) return row;
        return [field, input.value.trim(), `${ownerPrefix}${input.reference.trim()}${ownerSuffix}`];
      }),
    })),
  };
}

const verificationOwners: Readonly<Record<string, string>> = {
  railEnablePins: "EHW", powerGoodTiming: "EHW / FW", startupSequence: "EHW / FW", resetReleaseTiming: "EHW / FW",
  watchdogWindow: "EHW / FW", watchdogServiceInterval: "EHW / FW",
  shutdownSequence: "EHW / FW", activeCurrentBudget: "EHW / FW", standbyCurrentBudget: "EHW / FW",
  sleepCurrentBudget: "EHW / FW", deepSleepCurrentBudget: "EHW / FW", wakeSources: "EHW / FW", maximumWakeLatency: "EHW / FW",
  firmwareRevision: "FW", protocolDefinitions: "FW", commandProtocol: "FW", timingConstraints: "FW / EHW", programmingDebugConstraints: "EHW / FW",
  oscillatorSource: "EHW", clockEvidence: "EHW", firmwareClockSetup: "FW", mcuPartNumber: "EHW", mcuPackage: "EHW", mcuCoreSupply: "EHW", mcuOperatingClock: "EHW / FW",
  externalMemoryConfiguration: "EHW / FW", removableStorageInterface: "EHW / FW",
  firmwareBuildDate: "FW", firmwareOriginal: "FW", firmwareChecksum: "FW", supportedPcbRevision: "FW / EHW", programmingInstructions: "FW",
  testModeEntry: "FW / QA", testModeExit: "FW / QA", expectedResponses: "FW", serialLoggingContract: "FW / QA",
  fixtureWiring: "EHW / EMF", stationRevision: "EMF", jigRevision: "EMF", instrumentList: "EMF / QA",
  calibrationEvidence: "QA", stationQualification: "QA / EMF", measurementMethod: "QA / EHW", acceptanceCriteria: "QA / EHW",
  harnessWireSpecification: "EHW / EMF", signalDirections: "EHW / EMF", ncDnpCircuits: "EHW / EMF",
  serialNumber: "EMF", operator: "EMF", testDate: "EMF", testRunReference: "EMF / QA",
  recordedResults: "EMF / QA", testEvidence: "EMF / QA", originalFailedRun: "QA", ncrReference: "QA",
  rootCause: "QA / EHW", retestRun: "EMF / QA", reviewEvidence: "QA", disposition: "QA",
  dispatchReference: "EMF / QA", approvalEvidence: "QA", unitEvidenceReviewNotes: "QA",
  pcbSerialNumber: "EMF", rawTestLogs: "EMF / QA", waveformEvidence: "EMF / QA",
  shippingConfiguration: "EMF / QA", overrideRemovalEvidence: "EMF / QA",
};

export function hardwareVerificationOwner(field: string) {
  return Object.hasOwn(verificationOwners, field) ? verificationOwners[field] : "EHW";
}

export function annotateHardwareDraftBlockers<T extends {
  sections: { title: string; rows: string[][] }[];
  missingFields: string[];
}>(draft: T): T {
  const blockers = new Set(draft.missingFields);
  return {
    ...draft,
    sections: draft.sections.map(section => ({
      ...section,
      rows: section.rows.map(row => {
        const [field = "", value = "", source = ""] = row;
        if (!blockers.has(field) || /^INT-\d{4} · /.test(field) || source.startsWith(ownerPrefix) || /(?:Document input open|Release review pending)/i.test(source)) return row;
        const owner = hardwareVerificationOwner(field);
        return [field, value, `${source || "No source provided"} · Owner ${owner} · Document input open`];
      }),
    })),
  };
}
