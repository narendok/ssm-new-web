import type { InputSheet } from "./project-inputs";
import { engineeringValueKey } from "./engineering-value";
import type { LifecycleIntakeDraft } from "./lifecycle-intake-drafts";

export type MasterRequirement = {
  id: string;
  cat: string;
  name: string;
  trigger: string;
  depts: string[];
  unit: string;
  std: string;
  val: string;
};

export async function loadMasterRequirements(): Promise<MasterRequirement[]> {
  const response = await fetch("/design-previews/master-700-parameters.html");
  if (!response.ok) throw new Error("The master parameter catalogue could not be opened.");
  const catalogue = (await response.text()).match(/const DATA = (\[[^\r\n]+\]);/)?.[1];
  if (!catalogue) throw new Error("The master parameter catalogue could not be read.");
  return JSON.parse(catalogue) as MasterRequirement[];
}

export const verificationScopeSection = "Planned verification scope and applicability";

const sections = {
  HSI: ["Interface baseline", "Protocol and verification", "Microcontroller and storage", "Power sequencing and current budgets"],
  "BRINGUP-MATRIX": ["Procedure", "EOL Setup", "Test Parameters", "Jig Connection Map", "Firmware and Jig Handoff", verificationScopeSection],
  "STATION-WIRING": ["Station and fixture interconnect", "Instrumentation and protection"],
  "UNIT-EVIDENCE": ["Unit test record", "NCR and retest", "Dispatch sign-off", verificationScopeSection],
} as const;
type HardwareDraft = keyof typeof sections;
type Destination = readonly [HardwareDraft, number];

export const hardwareDraftOptions = [
  { type:"HSI", label:"Hardware–Software Interface", detail:"Pins, power sequencing and communications" },
  { type:"BRINGUP-MATRIX", label:"Bring-Up & Test Workbook", detail:"Five tabs · procedure, setup, tests, wiring and handoff" },
  { type:"STATION-WIRING", label:"Station & Fixture Wiring", detail:"Circuit map, loads and safety controls" },
  { type:"UNIT-EVIDENCE", label:"Unit Test Evidence", detail:"Recorded tests, retests and dispatch evidence" },
] as const satisfies readonly {type:HardwareDraft;label:string;detail:string}[];

const hardwareDraftDepartments: Readonly<Record<HardwareDraft, readonly string[]>> = {
  HSI: ["EHW", "FW"],
  "BRINGUP-MATRIX": ["EHW", "EMF"],
  "STATION-WIRING": ["EMF", "EHW"],
  "UNIT-EVIDENCE": ["QA", "EMF"],
};

export function defaultHardwareDraftDepartment(type: HardwareDraft, manageableCodes: readonly string[], activeCode?: string) {
  const permitted = permittedHardwareDraftDepartments(type,manageableCodes);
  return activeCode && permitted.includes(activeCode) ? activeCode : permitted[0];
}

export function permittedHardwareDraftDepartments(type: HardwareDraft, manageableCodes: readonly string[]) {
  return hardwareDraftDepartments[type].filter(code => manageableCodes.includes(code));
}

export type LockedDraftLaunch = {type:HardwareDraft | LifecycleIntakeDraft;projectId:string;sheetId:string;revision:number;version:number};
export type RequirementsEntryMode = "guided" | "sor";

export function readRequirementsSource(search: URLSearchParams) {
  const values = search.getAll("requirementsSource");
  const id = values.length === 1 ? values[0] : undefined;
  return id && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ? id.toLowerCase() : undefined;
}

export function matchesLockedDraftLaunch(launch: LockedDraftLaunch, baseline: Pick<InputSheet,"id"|"revision"|"version"|"project_record_id"|"status"> | undefined) {
  return baseline?.status === "Approved" && baseline.project_record_id === launch.projectId &&
    baseline.id === launch.sheetId && baseline.revision === launch.revision && baseline.version === launch.version;
}

const interfaceTest: readonly Destination[] = [["HSI", 0], ["BRINGUP-MATRIX", 2]];
const protocolTest: readonly Destination[] = [["HSI", 1], ["BRINGUP-MATRIX", 2]];
const powerTest: readonly Destination[] = [...interfaceTest, ["BRINGUP-MATRIX", 1], ["STATION-WIRING", 1]];
const modeCurrentTest: readonly Destination[] = [["HSI", 3], ["BRINGUP-MATRIX", 2], ["BRINGUP-MATRIX", 1], ["STATION-WIRING", 1]];
const wiring: readonly Destination[] = [...interfaceTest, ["BRINGUP-MATRIX", 3], ["STATION-WIRING", 0]];
const networkWiring: readonly Destination[] = [...protocolTest, ["BRINGUP-MATRIX", 3], ["STATION-WIRING", 0]];
const validation: readonly Destination[] = [["BRINGUP-MATRIX", 2], ["UNIT-EVIDENCE", 0]];
const verificationScope: readonly Destination[] = [["BRINGUP-MATRIX", 5], ["UNIT-EVIDENCE", 3]];
const handoff: readonly Destination[] = [["HSI", 1], ["BRINGUP-MATRIX", 4]];
const telemetryVerification: readonly Destination[] = [...protocolTest, ["BRINGUP-MATRIX", 4]];
const applicationOnly = "Application scope informs engineering review. A hardware test or interface destination requires an explicit technical acceptance criterion.";
const intakeOnly = "Customer identity, contact and project administration are handled in intake and the controlled source index.";
const capabilityOnly = "Capability choices define applicability. Detailed selected requirements carry engineering values and acceptance criteria.";
const commercialOnly = "Commercial terms and dates belong in the project plan or commercial records.";
const serviceOnly = "The service, commercial or coordination obligation stays in its operational handoff or approval records.";
const mappingReview = "Catalogue domain needs a document mapping review.";
const corridorScopeReview = "Confirm whether corridor deviation is evaluated by the device or by the application before selecting a hardware verification destination.";
const corridorMasterId = "INT-0626";
export const corridorEvaluationOptions = ["Device firmware", "Fleet application"] as const;
export function splitCorridorEvaluation(value: string) {
  const scope = corridorEvaluationOptions.find(option => value === `${option} |` || value.startsWith(`${option} | `));
  return {scope, detail:scope ? value.slice(scope.length + 2).trimStart() : value};
}

export function hasIncompleteCorridorEvaluation(sheet: InputSheet) {
  return sheet.custom_parameters.some(parameter => {
    if (!parameter.label.startsWith(`${corridorMasterId} · `)) return false;
    const row = sheet.parameter_values[parameter.id];
    if (row?.required === false) return false;
    const { scope, detail } = splitCorridorEvaluation(row?.finalValue ?? "");
    return !scope || !detail.trim();
  });
}

function lockedCorridorEvaluation(sheet: InputSheet) {
  const values = sheet.custom_parameters.filter(parameter=>parameter.label.startsWith(`${corridorMasterId} · `) &&
    sheet.parameter_values[parameter.id]?.required !== false).map(parameter=>
      splitCorridorEvaluation(sheet.parameter_values[parameter.id]?.finalValue ?? ""));
  const scope = values[0]?.scope;
  return scope && values.every(row=>row.scope === scope && row.detail.trim()) ? scope : undefined;
}
const exactFields: Record<string, string> = {
  nominalSupplyVoltage: "INT-0047",
  minimumOperatingVoltage: "INT-0048",
  maximumOperatingVoltage: "INT-0049",
  maximumWakeLatency: "INT-0058",
  wakeSources: "INT-0057",
  batteryNominalVoltage: "INT-0060",
  requiredBackupDuration: "INT-0062",
  digitalInputCount: "INT-0072",
  digitalInputSignals: "INT-0073",
  analogInputCount: "INT-0083",
  pulseInputCount: "INT-0094",
  outputCount: "INT-0104",
};

const parameterDestinations: Readonly<Record<string, readonly Destination[] | string>> = {
  "INT-0009": [["HSI", 0]],
  "INT-0010": [["HSI", 1]],
  "INT-0011": [["HSI", 1]],
  "INT-0013": [["HSI", 0], ["BRINGUP-MATRIX", 1], ["STATION-WIRING", 0], ["UNIT-EVIDENCE", 0]],
  // Nominal supply is planning context. Execution still requires a reviewed method and recorded readings.
  "INT-0047": [...powerTest, ["UNIT-EVIDENCE", 3]],
  "INT-0050": modeCurrentTest,
  "INT-0051": modeCurrentTest,
  "INT-0052": modeCurrentTest,
  "INT-0053": modeCurrentTest,
  "INT-0054": modeCurrentTest,
  "INT-0055": modeCurrentTest,
  "INT-0056": modeCurrentTest,
  "INT-0057": [["HSI", 3], ["BRINGUP-MATRIX", 2]],
  "INT-0058": [["HSI", 3], ["BRINGUP-MATRIX", 2]],
  "INT-0609": modeCurrentTest,
  "INT-0073": wiring,
  "INT-0116": networkWiring,
  "INT-0117": networkWiring,
  "INT-0118": protocolTest,
  "INT-0119": [...protocolTest, ["BRINGUP-MATRIX", 4]],
  "INT-0120": [...protocolTest, ["BRINGUP-MATRIX", 4]],
  "INT-0121": protocolTest,
  "INT-0122": [...protocolTest, ["BRINGUP-MATRIX", 4]],
  "INT-0123": networkWiring,
  "INT-0124": networkWiring,
  "INT-0125": handoff,
  "INT-0178": [["HSI",2], ["BRINGUP-MATRIX",2]],
  "INT-0179": [["HSI",2], ["BRINGUP-MATRIX",2]],
  "INT-0180": [["HSI",2], ["BRINGUP-MATRIX",2]],
  "INT-0186": [["HSI",0], ...validation],
  "INT-0187": [...protocolTest, ["UNIT-EVIDENCE",0]],
  "INT-0188": [...protocolTest, ["UNIT-EVIDENCE",0]],
  "INT-0189": [...protocolTest, ["UNIT-EVIDENCE",0]],
  "INT-0190": [...protocolTest, ["UNIT-EVIDENCE",0]],
  "INT-0191": [...protocolTest, ["UNIT-EVIDENCE",0]],
  "INT-0192": [...protocolTest, ["UNIT-EVIDENCE",0]],
  "INT-0289": [...validation, ["HSI",1]],
  "INT-0290": [...validation, ["HSI",1]],
  "INT-0316": [...verificationScope, ["HSI",1]],
  "INT-0694": [...powerTest, ["HSI",1]],
  "INT-0219": handoff,
  "INT-0220": handoff,
  "INT-0221": handoff,
  "INT-0222": handoff,
  "INT-0223": handoff,
  "INT-0224": [["HSI", 1]],
  "INT-0361": [["BRINGUP-MATRIX", 4]],
  "INT-0367": handoff,
  "INT-0625": telemetryVerification,
  "INT-0626": corridorScopeReview,
  "INT-0628": telemetryVerification,
  "INT-0630": telemetryVerification,
  "INT-0631": handoff,
  "INT-0646": telemetryVerification,
  "INT-0657": telemetryVerification,
  "INT-0658": telemetryVerification,
  "INT-0698": verificationScope,
  "INT-0697": handoff,
  "INT-0699": handoff,
  "INT-0700": handoff,
};

// Catalogue titles may include legacy presets. Engineering drafts use the approved value separately.
const draftParameterLabels: Readonly<Record<string, string>> = {
  "INT-0009": "Agreed installation context",
  "INT-0010": "Mandatory function in design scope",
  "INT-0011": "Optional function in design scope",
  "INT-0013": "Required product variant",
  "INT-0219": "Approved application and server API boundaries",
  "INT-0220": "Communication protocol by application or server interface",
  "INT-0221": "Required protocol version by application or server interface",
  "INT-0222": "Authentication requirements by application or server interface",
  "INT-0223": "Encryption requirements by application or server interface",
  "INT-0224": "Server ownership and external responsibility",
  "INT-0228": "Dashboard and reporting scope",
  "INT-0361": "Commissioning responsibility",
  "INT-0367": "Applicable customer cybersecurity and privacy policy",
  "INT-0625": "On-device polygon geofence capacity",
  "INT-0626": "Corridor geofence deviation alert and buffer width",
  "INT-0628": "Simultaneous telemetry delivery to two servers",
  "INT-0630": "Binary telemetry protocol version and delivery quality of service",
  "INT-0631": "Secure telemetry ingestion interface",
  "INT-0646": "Device-to-cloud client authentication contract",
  "INT-0657": "Deep-sleep heartbeat transmission interval",
  "INT-0658": "Ignition-on position reporting interval",
  "INT-0699": "Automotive safety integrity level traceability",
};

export function hardwareDraftParameterLabel(field: string) {
  const [, id, title] = /^(INT-\d{4}) · (.+\?)$/.exec(field) ?? [];
  if (!id || !title) return field;
  const short = draftParameterLabels[id] ??
    /^What (?:is|are) (?:the|your) (.+)\?$/i.exec(title)?.[1] ??
    /^(?:Is|Are) (.+) required\?$/i.exec(title)?.[1]?.concat(" requirement");
  if (!short) return field;
  const label = short.replace(/\b(?:esd|emi|emc|gnss|rpm|can|lin|sim|pwm|adc|dac|usb|uart|spi|i2c|dtc|bom|sor)\b/g, acronym => acronym.toUpperCase());
  return `${id} · ${label[0]!.toUpperCase()}${label.slice(1)}`;
}

const domainDestinations: Record<string, readonly Destination[] | string> = {
  "Agricultural implement and PTO controls": protocolTest,
  "Analog inputs": interfaceTest,
  "Battery and backup": powerTest,
  "Capability selection": capabilityOnly,
  "Cloud and applications": applicationOnly,
  "Commercial and schedule": commercialOnly,
  "Connector preferences": wiring,
  "Customer and project": intakeOnly,
  "DVP planning": validation,
  "Digital inputs": interfaceTest,
  "Driveline and chassis actuation": wiring,
  "Electrical supply": powerTest,
  "Environment and compliance": validation,
  "Events and alerts": protocolTest,
  "Firmware and service": handoff,
  "GNSS and antenna": interfaceTest,
  "Geofencing": applicationOnly,
  "Indicators and markings": validation,
  "Mechanical design": [["BRINGUP-MATRIX", 3], ["STATION-WIRING", 0]],
  "Outputs and loads": wiring,
  "Pulse and frequency": interfaceTest,
  "Reports and analytics": applicationOnly,
  "Sensors and memory": interfaceTest,
  "Service finance and coordination": serviceOnly,
  "Smart power distribution and drivers": powerTest,
  "Supply and manufacturing": [["BRINGUP-MATRIX", 1], ["STATION-WIRING", 0], ["UNIT-EVIDENCE", 2]],
  "System behavior": protocolTest,
  "Test applicability": verificationScope,
  "Test-specific details": verificationScope,
  "Vehicle electrical architecture": powerTest,
  "Vehicle lighting and signaling": interfaceTest,
  "Vehicle motor and wiper actuation": wiring,
  "Vehicle networks and diagnostics": protocolTest,
  "Vehicle or asset function": protocolTest,
  "Vehicle switches and operator inputs": interfaceTest,
  "Wired interfaces": networkWiring,
  "Wireless and SIM": protocolTest,
};

export function isHardwareRequirementDraft(type: string): type is HardwareDraft {
  return Object.hasOwn(sections, type);
}

export function hardwareRequirementCoverage(catalogue: readonly MasterRequirement[], sheet?: InputSheet) {
  const corridorEvaluation = sheet?.status === "Approved" ? lockedCorridorEvaluation(sheet) : undefined;
  return catalogue.map((entry) => {
    const rule = entry.id === corridorMasterId && corridorEvaluation
      ? corridorEvaluation === "Device firmware" ? [...telemetryVerification, ["UNIT-EVIDENCE",0] as const]
        : "Fleet application evaluates the corridor alert. Keep the locked behaviour in application verification."
      : parameterDestinations[entry.id] ?? (entry.cat === "DVP planning" && entry.id >= "INT-0292" && entry.id <= "INT-0315"
        ? verificationScope : domainDestinations[entry.cat]);
    return {
      id: entry.id,
      destinations: Array.isArray(rule) ? (rule as readonly Destination[]).map(([template, index]) =>
        ({ template, section: sections[template][index]! })) : [],
      reason: typeof rule === "string" ? rule : !rule ? mappingReview : null,
    };
  });
}

export function traceHardwareRequirements(sheet: InputSheet, catalogue: readonly MasterRequirement[], type: HardwareDraft) {
  if (sheet.status !== "Approved" || !sheet.project_record_id) return [];
  const master = new Map(catalogue.map((entry) => [entry.id, entry]));
  const coverage = new Map(hardwareRequirementCoverage(catalogue,sheet).map((row) => [row.id, row.destinations]));
  return sheet.custom_parameters.flatMap((parameter) => {
    const id = parameter.label.match(/^(INT-\d{4}) · /)?.[1];
    const entry = id ? master.get(id) : undefined;
    if (!entry) return [];
    const destinations = coverage.get(entry.id)?.filter((destination) => destination.template === type) ?? [];
    const saved = sheet.parameter_values[parameter.id];
    if (saved?.required === false) return [];
    const value = saved?.finalValue?.trim();
    return destinations.map(({ section }) => ({
      id: entry.id,
      section,
      field: `${entry.id} · ${draftParameterLabels[entry.id] ?? entry.name}`,
      value: value || "TBD — owner confirmation required",
      missing: !value,
      owner: parameter.lead || "Project Coordinator",
      unit: entry.unit,
      source: [
        `Requirements Rev ${sheet.revision} v${sheet.version}`,
        `Owner ${parameter.lead || "Project Coordinator"}`,
        entry.unit && `Unit ${entry.unit}`,
        entry.trigger && `Applicability ${entry.trigger}`,
        entry.std && `Catalogue standard ${entry.std}`,
        saved?.source?.trim(),
      ].filter(Boolean).join(" · "),
    }));
  });
}

export function reviewHardwareRequirementCoverage(sheet: InputSheet, catalogue: readonly MasterRequirement[], type: HardwareDraft) {
  if (sheet.status !== "Approved" || !sheet.project_record_id) return [];
  const master = new Map(catalogue.map(entry => [entry.id, entry]));
  const coverage = new Map(hardwareRequirementCoverage(catalogue,sheet).map(row => [row.id, row]));
  return sheet.custom_parameters.map(parameter => {
    const masterId = parameter.label.match(/^(INT-\d{4}) · /)?.[1];
    const id = masterId ?? parameter.id;
    const mapping = masterId ? coverage.get(masterId) : undefined;
    const sections = mapping?.destinations.filter(destination => destination.template === type).map(destination => destination.section) ?? [];
    const saved = sheet.parameter_values[parameter.id];
    const entry = masterId ? master.get(masterId) : undefined;
    const excluded = saved?.required === false;
    const reason = saved?.exclusionReason?.trim();
    const lockedValue = saved?.finalValue?.trim();
    const showScopeValue = id === corridorMasterId || mapping?.reason === capabilityOnly ||
      mapping?.reason === applicationOnly;
    const disposition = excluded ? reason ? `Not applicable · ${reason}` : "Excluded without a recorded applicability reason"
      : sections.length ? `${sections.join(", ")}${lockedValue ? "" : " · Missing locked value"}`
      : !masterId ? (lockedValue ? `Locked project value: ${lockedValue}` : "Missing locked project value")
      : !mapping ? "Master ID missing from the loaded catalogue"
      : mapping.reason ? `${mapping.reason}${showScopeValue && lockedValue ? ` · Locked scope: ${lockedValue}` : ""}`
      : `Used by ${mapping.destinations.map(({template, section}) => `${template} / ${section}`).join("; ")}`;
    const blocker = excluded ? !reason ? `Confirm applicability or document the exclusion` : undefined
      : !masterId ? "Confirm the project-specific requirement's document placement"
      : !mapping || mapping.reason === mappingReview ? `Confirm catalogue mapping`
      : mapping.reason === corridorScopeReview ? `Confirm device or application ownership` : undefined;
    const owner = parameter.lead || "Project Coordinator";
    const provenance = [
      `Requirements Rev ${sheet.revision} v${sheet.version}`, `Owner ${owner}`,
      entry?.unit && `Unit ${entry.unit}`, entry?.trigger && `Applicability ${entry.trigger}`,
      entry?.std && `Catalogue standard ${entry.std}`, saved?.source?.trim(),
    ].filter(Boolean).join(" · ");
    const label = !masterId ? `${parameter.label} · Project requirement ${id}`
      : hardwareDraftParameterLabel(draftParameterLabels[masterId]
        ? `${masterId} · ${draftParameterLabels[masterId]}`
        : parameter.label);
    return { id, label, owner, disposition, blocker, provenance, routed: !excluded && sections.length > 0 };
  });
}

export function hardwareCoverageSections(coverage: ReturnType<typeof reviewHardwareRequirementCoverage>) {
  const pending = coverage.filter(row => row.blocker);
  const dispositionRows = coverage.filter(row => !row.routed && !row.blocker);
  return {
    missingFields: pending.map(row => `${row.id} · ${row.blocker}`),
    sections: [
      ...(pending.length ? [{
        title: "Unresolved requirement mappings",
        rows: pending.map(row => [row.label, row.disposition, `${row.provenance} · Release review pending`]),
      }] : []),
      ...(dispositionRows.length ? [{
        title: "Other selected requirement dispositions",
        rows: dispositionRows.map(row => [row.label, row.disposition, row.provenance]),
      }] : []),
    ],
  };
}

/** Fill only like-for-like fields. Use section rows for remaining applicable inputs. */
export function mergeHardwareRequirementFields<T extends {
  sections: { title: string; rows: string[][] }[];
  missingFields: string[];
  completionPercentage: number;
}>(draft: T, trace: ReturnType<typeof traceHardwareRequirements>): T {
  const rowsBySection = new Map<string, Map<string, typeof trace>>();
  for (const row of trace) {
    const section = rowsBySection.get(row.section) ?? new Map<string, typeof trace>();
    section.set(row.id,[...(section.get(row.id) ?? []),row]);
    rowsBySection.set(row.section,section);
  }
  const conflictedRequirements = new Set<string>();
  const incompleteSourceIds = new Set(trace.filter(row=>row.missing).map(row=>row.id));
  const byId = new Map<string, Map<string, (typeof trace)[number]>>();
  for (const row of trace.filter(row => !row.missing)) {
    const values = byId.get(row.id) ?? new Map<string, (typeof trace)[number]>();
    const key = engineeringValueKey(row.value);
    if (!values.has(key)) values.set(key, row);
    byId.set(row.id, values);
  }
  const missing = new Set(draft.missingFields);
  let totalFields = 0;
  let completedFields = 0;
  const templateSections = rowsBySection.has(verificationScopeSection) && !draft.sections.some(section => section.title === verificationScopeSection)
    ? [...draft.sections, { title: verificationScopeSection, rows: [] }]
    : draft.sections;
  const result = templateSections.map(section => {
    const rows = section.rows.map((row) => {
      const [field = "", existing = "", source = ""] = row;
      const matches = [...(byId.get(exactFields[field] ?? "")?.values() ?? [])];
      if (matches.length > 1) {
        missing.add(field);
        return [field,
          `BLOCKED — confirm which locked requirement applies: ${matches.map(match => `«${match.value}»`).join(" / ")}`,
          [source, ...matches.map(match => `${match.id} · ${match.source}`)].filter(Boolean).join(" · ")];
      }
      const match = matches[0];
      if (!match) return row;
      if (incompleteSourceIds.has(match.id)) {
        missing.add(field);
        const pending = trace.filter(candidate=>candidate.id === match.id && candidate.missing).map(candidate=>candidate.source);
        return [field,`BLOCKED — confirm the missing locked value against «${match.value}»`,
          [...new Set([source,`${match.id} · ${match.source}`,...pending])].filter(Boolean).join(" | ")];
      }
      if (existing.startsWith("BLOCKED —")) {
        return [field, `${existing} · locked requirement «${match.value}» · ${match.owner} to reconcile`, `${source} · ${match.id} · ${match.source}`];
      }
      if (missing.has(field)) {
        missing.delete(field);
        return [field, match.value, `${match.id} · ${match.source}`];
      }
      if (engineeringValueKey(existing) === engineeringValueKey(match.value)) {
        return [field, existing, `${source} · confirmed against ${match.id} «${match.value}» · ${match.source}`];
      }
      missing.add(field);
      return [field, `BLOCKED — ${match.owner} to reconcile: source «${existing}» / locked requirement «${match.value}»`,
        `${source} · ${match.id} · ${match.source}`];
    });
    const requirementRows = [...(rowsBySection.get(section.title)?.values() ?? [])].flatMap(entries=>{
      const first = entries[0];
      if (!first) return [];
      const populated = entries.filter(row=>!row.missing);
      const values = new Map(populated.map(row=>[engineeringValueKey(row.value),row.value]));
      const differing = values.size > 1;
      const incomplete = values.size === 1 && populated.length !== entries.length;
      const value = differing ? `BLOCKED — conflicting locked values: ${[...values.values()].map(item=>`«${item}»`).join(" / ")}`
        : incomplete ? `BLOCKED — confirm the missing locked value against «${[...values.values()][0]}»` : first.value;
      if (differing || incomplete) conflictedRequirements.add(first.field);
      return [{...first, value, missing:first.missing || differing || incomplete, source:[...new Set(entries.map(row=>row.source))].filter(Boolean).join(" | ")}];
    });
    if (section.title !== "Approved engineering sources") {
      totalFields += rows.length + requirementRows.length;
      completedFields += rows.filter(([field]) => field && !missing.has(field)).length;
      completedFields += requirementRows.filter(row => !row.missing).length;
    }
    return { ...section, rows: [...rows, ...requirementRows.map(row => [row.field, row.value, row.source])] };
  });
  const missingRequirements = trace.filter(row => row.missing).map(row => row.field);
  return {
    ...draft,
    sections: result,
    completionPercentage: totalFields ? Math.round(completedFields / totalFields * 100) : 0,
    missingFields: [...new Set([...missing, ...missingRequirements, ...conflictedRequirements])],
  };
}

export function hardwareReuseEvidence(
  trace: ReturnType<typeof traceHardwareRequirements>,
  revisions: readonly {
    id: string;
    fileId: string;
    title: string;
    revision: string;
    checksum: string;
    assessment: string;
    parameters: Record<string, string>;
  }[],
  unverified: readonly { id: string; title: string; fileId: string; revision?: string | undefined; assessment: string }[] = [],
) {
  const required = new Map<string, (typeof trace)[number][]>();
  for (const row of trace.filter(row => !row.missing && row.section !== verificationScopeSection)) {
    const candidates = required.get(row.id) ?? [];
    if (!candidates.some(candidate => candidate.value === row.value && candidate.source === row.source)) candidates.push(row);
    required.set(row.id, candidates);
  }
  const missingFields: string[] = [];
  const rows = revisions.flatMap((asset) => {
    const source = `Asset ${asset.id} · File ${asset.fileId} · Rev ${asset.revision} · SHA-256 ${asset.checksum}`;
    const comparisons = [...required.values()].map(([row, ...otherRows]) => {
      const first = row!;
      const evidence = [first, ...otherRows];
      const baselines = [...new Set(evidence.map(entry => entry.source))].join(" | ");
      const values = [...new Set(evidence.map(entry => entry.value))];
      const owners = [...new Set(evidence.map(entry => entry.owner))].join(" / ");
      const label = `${first.id} · ${asset.title}`;
      const declared = asset.parameters[first.id]?.trim();
      if (new Set(values.map(engineeringValueKey)).size > 1) {
        missingFields.push(`Resolve conflicting locked ${first.id} · ${asset.title}`);
        return [label, `Review conflicting locked values: ${values.map(value => `«${value}»`).join(" / ")} · PCB ${declared ? `«${declared}»` : "value undocumented"} · ${owners}`, `${source} · ${baselines}`];
      }
      if (!declared) {
        missingFields.push(`Verify reusable PCB ${first.id} · ${asset.title}`);
        return [label, `No documented PCB value for «${first.value}» · ${owners} to verify`, `${source} · ${baselines}`];
      }
      if (engineeringValueKey(declared) === engineeringValueKey(first.value)) {
        const result = declared === first.value ? "Exact match" : `Equivalent to baseline «${first.value}»`;
        return [label, `${declared} · ${result}`, `${source} · ${baselines}`];
      }
      missingFields.push(`Resolve reusable PCB ${first.id} · ${asset.title}`);
      return [label, `Review difference: PCB «${declared}» / baseline «${first.value}» · ${owners}`, `${source} · ${baselines}`];
    });
    return [[`Reusable PCB · ${asset.title}`, asset.assessment, source], ...comparisons];
  });
  for (const asset of unverified) {
    const label = `Verify linked reusable PCB original · ${asset.title}`;
    missingFields.push(label);
    rows.push([label, "BLOCKED — the linked PCB original could not be verified",
      [`Asset ${asset.id}`, `Expected file ${asset.fileId}`, asset.revision && `Rev ${asset.revision}`, asset.assessment, "Owner EHW · Release review pending"].filter(Boolean).join(" · ")]);
  }
  return { title: "Verified reusable PCB evidence", rows, missingFields };
}
