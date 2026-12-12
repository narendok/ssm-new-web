import type { MasterRequirement } from "./hardware-requirement-trace";
import type { InputSheet } from "./project-inputs";

export const lifecycleIntakeOptions = [
  { type: "TECH-CRS", label: "Technical Customer Requirement Specification", shortLabel: "Customer requirements" },
  { type: "TECH-CLR", label: "Technical Clarification Log", shortLabel: "Clarifications" },
  { type: "TECH-PRS", label: "Technical Product Requirement Specification", shortLabel: "Product requirements" },
  { type: "TECH-TRG", label: "Functional Requirements and Target Spec", shortLabel: "Functional targets" },
  { type: "DVP-PLAN", label: "Design Verification Plan", shortLabel: "Verification plan" },
] as const;

export type LifecycleIntakeDraft = typeof lifecycleIntakeOptions[number]["type"];
export const lifecycleIntakeTemplates = new Map<string, string>(lifecycleIntakeOptions.map(({type, label}) => [type, label]));

const draftStages: Readonly<Record<string, readonly string[]>> = {
  "TECH-CRS": ["G0_00", "HW_01"],
  "TECH-CLR": ["G0_00", "G0_01", "G0_02", "G0_03", "G0_04", "G0_05", "G0_06"],
  "TECH-PRS": ["HW_01", "HW_02"],
  "TECH-TRG": ["HW_02", "OTS_01"],
  "DVP-PLAN": ["HW_14"],
  HSI: ["HW_19", "HW_28", "FW_02"],
  "BRINGUP-MATRIX": ["HW_29", "HW_31", "G8_04"],
  "STATION-WIRING": ["G7_02", "G8_04"],
  "UNIT-EVIDENCE": ["HW_31", "G8_04"],
};

export function recommendedLifecycleDrafts(stage: string | undefined) {
  const code = stage?.trim().toUpperCase();
  return code ? Object.keys(draftStages).filter(template => draftStages[template]?.includes(code)) : [];
}

export function buildLifecycleIntakeSections(type: string, sheet: InputSheet, catalogue: readonly MasterRequirement[]) {
  const master = new Map(catalogue.map(entry => [entry.id, entry]));
  const rows: string[][] = [];
  const blockers: string[] = [];
  for (const parameter of sheet.custom_parameters) {
    const id = parameter.label.match(/^(INT-\d{4}) · /)?.[1];
    const definition = id ? master.get(id) : undefined;
    if (!id) continue;
    const saved = sheet.parameter_values[parameter.id];
    const supplied = saved?.input?.trim();
    const agreed = sheet.status === "Approved" ? saved?.finalValue?.trim() : undefined;
    const excluded = saved?.required === false;
    const exclusionReason = saved?.exclusionReason?.trim();
    const blocked = !definition || (excluded ? !exclusionReason : !agreed);
    if (blocked) blockers.push(`${id} · ${parameter.label.slice(id.length + 3)}`);
    if (type === "TECH-CLR" && !blocked) continue;
    const state = !definition ? "Catalogue mapping missing" : excluded
      ? exclusionReason ? `Not applicable · ${exclusionReason}` : "Exclusion reason required"
      : agreed ? `Approved · ${agreed}` : supplied ? `Under clarification · ${supplied}` : "Not provided";
    const provenance = [
      parameter.lead && `Owner ${parameter.lead}`, definition?.unit && `Unit ${definition.unit}`,
      definition?.trigger && `Applicability ${definition.trigger}`, saved?.source?.trim(),
      type === "TECH-CRS" && supplied ? `Recorded input: ${supplied}` : undefined,
    ].filter(Boolean).join(" · ");
    rows.push([parameter.label, state, provenance]);
  }
  if (!rows.length && type !== "TECH-CLR") blockers.push("Select master requirements for this project");
  return {
    blockers,
    sections: [
      { title: "Requirements source", rows: [[
        "Source sheet", `${sheet.status} · Rev ${sheet.revision} · version ${sheet.version}`,
        `Sheet ${sheet.id} · Source record ${sheet.source_record_id} · ${sheet.updated_at}`,
      ]] },
      { title: type === "TECH-CLR" ? "Open clarifications" : type === "DVP-PLAN" ? "Requirement-to-test planning inputs" : "Selected master requirements", rows },
    ],
  };
}
