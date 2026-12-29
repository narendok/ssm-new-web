import { hardwareDraftParameterLabel, type MasterRequirement } from "./hardware-requirement-trace";
import type { InputSheet } from "./project-inputs";

export const lifecycleIntakeOptions = [
  { type: "TECH-CRS", label: "Technical Customer Requirement Specification", shortLabel: "Customer requirements" },
  { type: "TECH-CLR", label: "Technical Clarification Log", shortLabel: "Clarifications" },
  { type: "TECH-PRS", label: "Technical Product Requirement Specification", shortLabel: "Product requirements" },
  { type: "HW-FEAS", label: "Hardware Feasibility & Preliminary Costing Report", shortLabel: "Hardware feasibility" },
  { type: "TECH-TRG", label: "Functional Requirements and Target Spec", shortLabel: "Functional targets" },
  { type: "ARCH", label: "System Architecture Report", shortLabel: "System architecture" },
  { type: "DVP-PLAN", label: "Design Verification Plan", shortLabel: "Verification plan" },
] as const;

export type LifecycleIntakeDraft = typeof lifecycleIntakeOptions[number]["type"];
export const lifecycleIntakeTemplates = new Map<string, string>(lifecycleIntakeOptions.map(({type, label}) => [type, label]));

const draftStages: Readonly<Record<string, readonly string[]>> = {
  "PROJECT-CHARTER": ["G0_01"],
  "TECH-CRS": ["G0_00", "HW_01"],
  "TECH-CLR": ["G0_00", "G0_01", "G0_02", "G0_03", "G0_04", "G0_05", "G0_06"],
  "TECH-PRS": ["HW_01", "HW_02"],
  "HW-FEAS": ["G0_02"],
  "KEY-PARTS": ["G0_02", "HW_02", "HW_03"],
  "TECH-TRG": ["HW_02", "OTS_01"],
  ARCH: ["HW_02", "HW_19", "FW_02"],
  "DVP-PLAN": ["HW_14"],
  HSI: ["HW_19", "HW_28", "FW_02"],
  "BRINGUP-MATRIX": ["HW_29", "HW_31", "G8_04"],
  "STATION-WIRING": ["G7_02", "G8_04"],
  "UNIT-EVIDENCE": ["HW_31", "G8_04"],
  "EOL-SOP": ["G7_02", "G8_04"],
};

type AIS140PlannedTestCase = {
  id:string;
  owner:string;
  fixture:string;
  procedure:string;
  expected:string;
  evidence:string;
};

// Curated from docs/AIS140-A3-TEST-VERIFICATION-MATRIX.csv. These are planned
// synthetic TEST cases, not approved product limits or executed results.
const ais140PlannedTestCases:Readonly<Record<string,readonly AIS140PlannedTestCase[]>>={
  "INT-0022":[
    {id:"A3-GNSS-01",owner:"FW",fixture:"Simulated tracker position with fixed timestamp",procedure:"Feed a valid position event.",expected:"The same position and timestamp reach the simulated receiver.",evidence:"Input and receiver log with timestamps."},
    {id:"A3-GNSS-02",owner:"QA",fixture:"Position with missing timestamp",procedure:"Feed the incomplete event.",expected:"The receiver does not report a valid fix for that event.",evidence:"Rejected event and reason."},
  ],
  "INT-0026":[
    {id:"A3-PAIR-01",owner:"QA",fixture:"Fixed N3 tractor with two fictional T4 trailers",procedure:"Attach the first trailer, detach it, then attach the second trailer.",expected:"Tractor identity remains stable; active trailer identity changes with a recorded transition.",evidence:"Timestamped simulated state transitions."},
  ],
  "AIS140-A3-TRAILER-ID":[
    {id:"A3-RFID-01",owner:"FW",fixture:"Simulated reader with a readable fictional trailer tag",procedure:"Advance the fixture clock through 0, 5, and 10 minutes.",expected:"Each five-minute read is stored with the correct tag and capture time.",evidence:"Reader and persisted event logs."},
    {id:"A3-RFID-02",owner:"SW",fixture:"Simulated receiver with a ten-minute fixture push interval",procedure:"Advance through two read ticks, then issue a separate backend request.",expected:"Configured delivery and request-triggered delivery appear as distinct events.",evidence:"Fixture configuration and receiver receipts."},
    {id:"A3-RFID-03",owner:"QA",fixture:"Unreadable tag followed by a recovered read",procedure:"Inject a read failure, then repeat with a valid tag.",expected:"The failure remains recorded and the retest links to the failed attempt.",evidence:"Original failure record and separate retest result."},
    {id:"A3-RFID-04",owner:"QA",fixture:"Simulated receiver temporarily unavailable",procedure:"Reject the first push and retry after recovery.",expected:"The failed transmission remains auditable and recovery is logged separately.",evidence:"Failed push and successful retest receipts."},
  ],
};

export function lifecycleStagesForDraft(type:string):readonly string[]{return draftStages[type]||[];}

export function recommendedLifecycleDrafts(stage: string | undefined) {
  const code = stage?.trim().toUpperCase();
  return code ? Object.keys(draftStages).filter(template => draftStages[template]?.includes(code)) : [];
}

export function buildLifecycleIntakeSections(type: string, sheet: InputSheet, catalogue: readonly MasterRequirement[]) {
  const master = new Map(catalogue.map(entry => [entry.id, entry]));
  const trailer = sheet.custom_parameters.find(p=>p.label.startsWith("AIS140-A3-TRAILER-ID · "));
  const scope = trailer && sheet.parameter_values[trailer.id];
  const trailerValue = scope?.finalValue?.trim() ?? "";
  const activeTrailer = sheet.status==="Approved" && Boolean(sheet.project_record_id) &&
    scope?.required===true && Boolean(trailerValue) &&
    !/^(?:no\b|false\b|not\b|n\/a\b|excluded\b|tbd\b)/i.test(trailerValue);
  function plannedCases(id:string|undefined, required:boolean|undefined, target:string|undefined) {
    if(!activeTrailer || !id || required!==true || !target)return;
    if(id.startsWith("INT-") && (!master.has(id) || !/^(yes|true|required|applicable)$/i.test(target)))return;
    const cases=ais140PlannedTestCases[id];
    if(id!=="AIS140-A3-TRAILER-ID")return cases;
    // Never transfer the historical five-minute timing or request mode to another target.
    if(/\b(?:never|not|disabled|without|exclude|prohibited)\b/i.test(target) || !/\b(?:read and store|store) every (?:5|five) min(?:ute)?s?\b/i.test(target) ||
       !/\b(?:on request|on demand)\b/i.test(target) || !/\b(?:forward|push|send|transmit)\b/i.test(target))return;
    return cases;
  }
  const rows: string[][] = [];
  const blockers: string[] = [];
  for (const parameter of sheet.custom_parameters) {
    const id = parameter.label.match(/^(INT-\d{4}|AIS140-A3-[A-Z-]+) · /)?.[1];
    const definition = id ? master.get(id) : undefined;
    const saved = sheet.parameter_values[parameter.id];
    const supplied = saved?.input?.trim();
    const agreed = sheet.status === "Approved" ? saved?.finalValue?.trim() : undefined;
    const excluded = saved?.required === false;
    const exclusionReason = saved?.exclusionReason?.trim();
    // INT IDs must resolve against the 699-row catalogue. AIS140-A3-* rows are
    // controlled project-specific selections and remain valid without pretending
    // they are catalogue Master IDs; their DVP method still needs owner/QA review.
    const missingCatalogueMapping = Boolean(id && /^INT-\d{4}$/.test(id) && !definition);
    const blocked = missingCatalogueMapping || (excluded ? !exclusionReason : !agreed);
    const label = hardwareDraftParameterLabel(id && definition ? `${id} · ${definition.name}` : parameter.label);
    if (blocked) blockers.push(label);
    const plannedTestCases=plannedCases(id,saved?.required,agreed);
    if (type === "DVP-PLAN" && !excluded) blockers.push(plannedTestCases?.length
      ? `QA review required for planned test method, sample/configuration and expected observations for ${label}`
      : `Define planned test method, sample/configuration and acceptance criteria for ${label}`);
    if (type === "TECH-CLR" && !blocked) continue;
    const hintValue = (pattern: RegExp) => parameter.hint?.match(pattern)?.[1]?.trim();
    const unit = definition?.unit || hintValue(/^Unit:\s*(.+)$/im);
    const applicability = definition?.trigger || hintValue(/^Ask when:\s*(.+)$/im);
    const standard = definition?.std || hintValue(/^Standard:\s*(.+)$/im);
    const state = missingCatalogueMapping ? "Catalogue mapping missing" : excluded
      ? exclusionReason ? `Not applicable · ${exclusionReason}` : "Exclusion reason required"
      : agreed ? `Approved · ${agreed}` : sheet.status === "Approved" ? "Approved baseline · final value not recorded" : supplied ? `Under clarification · ${supplied}` : "Not provided";
    const provenance = [
      parameter.lead && `Owner ${parameter.lead}`, unit && `Unit ${unit}`,
      applicability && `Applicability ${applicability}`, standard && `Standard ${standard}`, saved?.source?.trim(),
      type === "TECH-CRS" && supplied ? `Recorded input: ${supplied}` : undefined,
    ].filter(Boolean).join(" · ");
    rows.push([label, state, provenance]);
  }
  if (!rows.length && type !== "TECH-CLR") blockers.push("Select master requirements for this project");
  const wordingRows = sheet.custom_parameters.flatMap((parameter) => {
    const id = parameter.label.match(/^(INT-\d{4}) · /)?.[1];
    const definition = id ? master.get(id) : undefined;
    const saved = sheet.parameter_values[parameter.id];
    const excluded = saved?.required === false;
    const finalValue = sheet.status === "Approved" ? saved?.finalValue?.trim() : undefined;
    const inputValue = saved?.input?.trim();
    const rowLabel = hardwareDraftParameterLabel(id && definition ? `${id} · ${definition.name}` : parameter.label);
    const label = rowLabel.replace(/^(?:INT-\d{4}|AIS140-A3-[A-Z-]+) · /, "").trim();
    if (type === "TECH-CLR" && !excluded && finalValue) return [];
    const hintValue = (pattern: RegExp) => parameter.hint?.match(pattern)?.[1]?.trim();
    const unit = definition?.unit || hintValue(/^Unit:\s*(.+)$/im);
    const applicability = definition?.trigger || hintValue(/^Ask when:\s*(.+)$/im);
    const standard = definition?.std || hintValue(/^Standard:\s*(.+)$/im);
    const provenance = [parameter.lead && `Owner ${parameter.lead}`, saved?.source?.trim()].filter(Boolean).join(" · ");
    const withUnit = (value: string) => unit &&
      /^[+-]?\d+(?:\.\d+)?$/.test(value) &&
      /^(?:V|mV|A|mA|µA|uA|Ah|mAh|Ω|kΩ|Hz|kHz|MHz|s|ms|min|mm|cm|m|°C|%|W|mW|dB|dBm|MB|GB)$/i.test(unit)
      ? `${value} ${unit}` : value;
    const sentence = excluded
      ? `The project requirement for ${label} is recorded as not applicable because ${saved?.exclusionReason?.trim() || "an exclusion reason is still required"}.`
      : finalValue
        ? type === "DVP-PLAN"
          ? `The approved target for ${label} is ${withUnit(finalValue)}${standard ? ` (${standard})` : ""}. This target is planned for verification; no measurement or pass/fail result is asserted by this draft.`
          : `The agreed project requirement for ${label} is ${withUnit(finalValue)}${standard ? ` (${standard})` : ""}.${applicability ? ` It applies when ${applicability}.` : ""}`
        : inputValue && sheet.status !== "Approved"
          ? `The recorded input for ${label} is ${withUnit(inputValue)}${standard ? ` (${standard})` : ""}; it remains under clarification and is not an agreed baseline value.${applicability ? ` Applicability: ${applicability}.` : ""}`
          : sheet.status === "Approved"
            ? `The approved baseline does not record a final value for ${label}; no value is invented, and owner input is needed for the technical document.${applicability ? ` Applicability: ${applicability}.` : ""}`
            : `The requirement for ${label} is open; no agreed value has been recorded.${applicability ? ` Applicability: ${applicability}.` : ""}`;
    return [[rowLabel, sentence, provenance]];
  });
  const verificationMatrixRows = type === "DVP-PLAN" ? sheet.custom_parameters.flatMap((parameter) => {
    const id = parameter.label.match(/^(INT-\d{4}|AIS140-A3-[A-Z-]+) · /)?.[1];
    const definition = id ? master.get(id) : undefined;
    const saved = sheet.parameter_values[parameter.id];
    const excluded = saved?.required === false;
    const finalValue = sheet.status === "Approved" ? saved?.finalValue?.trim() : undefined;
    const inputValue = saved?.input?.trim();
    const label = hardwareDraftParameterLabel(id && definition ? `${id} · ${definition.name}` : parameter.label);
    const unit = definition?.unit?.trim();
    const targetValue = (value: string) =>
      unit && /^[+-]?\d+(?:\.\d+)?$/.test(value) && !/^(?:Boolean|Text|Choice|Text \/ Choice|Event)$/i.test(unit)
        ? `${value} ${unit}` : value;
    const target = excluded
      ? `Not applicable · ${saved?.exclusionReason?.trim() || "approved exclusion reason not recorded"}`
      : finalValue ? `Approved · ${targetValue(finalValue)}`
        : sheet.status === "Approved" ? "No final target recorded in the approved baseline"
          : inputValue ? `Unapproved intake only · ${targetValue(inputValue)}` : "No target value recorded";
    const source = [saved?.source?.trim(), sheet.source_record?.reference].filter(Boolean).join(" · ") || "Source reference not recorded";
    if(excluded)return [[label,`Not applicable · ${saved?.exclusionReason?.trim()||"approved exclusion reason not recorded"} · no test planned`,source]];
    const cases=plannedCases(id,saved?.required,finalValue);
    if(!cases?.length)return [[label,`Target: ${target} · Method / sample / configuration: To be defined by the technical owner and QA · Acceptance criteria: Not recorded; define and approve before execution · Planned only · not executed · no result asserted`,source]];
    return cases.map(testCase=>[
      `${testCase.id} · ${label}`,
       `Target: ${target}\nOwner: ${testCase.owner} · Fixture: ${testCase.fixture}\nPlanned method: ${testCase.procedure}\nPlanned expected observation (not acceptance criteria; review required): ${testCase.expected}\nAcceptance criteria: Not supplied · QA approval required before execution\nEvidence to retain: ${testCase.evidence}\nStatus: Planned · not executed · no result asserted`,
      `${source} · Test matrix ${testCase.id}`,
    ]);
  }) : [];
  const dvpControlRows = type === "DVP-PLAN" ? (() => {
    const selected = sheet.custom_parameters;
    const excludedCount = selected.filter(parameter => sheet.parameter_values[parameter.id]?.required === false).length;
    const applicableCount = selected.length - excludedCount;
    const approvedTargets = sheet.status === "Approved"
      ? selected.filter(parameter => {
          const saved = sheet.parameter_values[parameter.id];
          return saved?.required !== false && Boolean(saved?.finalValue?.trim());
        }).length
      : 0;
    const openTargets = sheet.status === "Approved" ? applicableCount - approvedTargets : undefined;
    return [
      ["Plan purpose", "Translate only the linked requirement selection into a controlled verification plan. This document is a plan; it does not record test execution or assert pass/fail outcomes or certification."],
      ["Requirement baseline", `${sheet.status} · Rev ${sheet.revision} · version ${sheet.version} · ${sheet.id}`],
      ["Selected scope", `${selected.length} selected parameter rows · ${applicableCount} marked applicable · ${excludedCount} marked not applicable${sheet.status === "Approved" ? " in the approved baseline" : " in the current sheet"}`],
      ["Target coverage", sheet.status === "Approved"
        ? `${approvedTargets} applicable ${approvedTargets === 1 ? "parameter has" : "parameters have"} an approved final target · ${openTargets} applicable ${openTargets === 1 ? "parameter has" : "parameters have"} no approved target recorded`
        : "No approved targets are used because this requirements sheet is not approved."],
      ["Execution gate", "Before execution, the technical owner and QA must approve each applicable method, sample/configuration and acceptance criteria. Record actual results in the linked test-evidence document."],
    ];
  })() : [];
  return {
    blockers,
    sections: [
      { title: "Requirements source", rows: [[
        "Source sheet", `${sheet.status} · Rev ${sheet.revision} · version ${sheet.version}`,
        `Sheet ${sheet.id} · Source record ${sheet.source_record_id} · ${sheet.updated_at}`,
      ]] },
      ...(type === "DVP-PLAN" ? [{ title: "Plan purpose, scope and control", rows: dvpControlRows }] : []),
      ...(type === "ARCH" ? [{
        title: "Architecture decisions requiring evidence",
        rows: [
          ["Vehicle and device boundary", "Confirm the applicable vehicle, device and harness variants.", "Cite the reviewed architecture and harness revisions."],
          ["Power and positioning", "Map approved supply and GNSS requirements to the selected hardware.", "Cite the power tree, antenna configuration and planned verification."],
          ["Firmware and external interfaces", "Record interface ownership and the approved packet or command contract.", "Identify simulated and real endpoints separately. Cite exact firmware and contract revisions."],
          ["Fault behavior and reused parts", "Record the selected board revision, fault handling and limits of reuse.", "Cite the reuse decision, interface review and verification evidence."],
        ],
      }] : []),
      { title: type === "TECH-CLR" ? "Open clarifications" : type === "DVP-PLAN" ? "Requirement-to-test planning matrix · not executed" : "Selected master requirements", rows: type === "DVP-PLAN" ? verificationMatrixRows : rows },
      ...(type === "DVP-PLAN" ? [] : [{ title: "Requirement statements", rows: wordingRows }]),
    ],
  };
}
