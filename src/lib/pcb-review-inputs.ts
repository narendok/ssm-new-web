import type { InputSheet } from "./project-inputs";
import { hardwareDraftParameterLabel } from "./hardware-requirement-trace";

export function pcbReviewInputs(sheet:InputSheet | undefined, projectId:string) {
  if (!projectId || sheet?.project_record_id !== projectId || sheet.status !== "Approved") return;
  const missing: string[] = [];
  const rows = sheet.custom_parameters.flatMap(parameter=>{
    const value = sheet.parameter_values[parameter.id];
    if (value?.required !== true) return [];
    const label = hardwareDraftParameterLabel(parameter.label);
    const final = value.finalValue?.trim();
    const source = value.source?.trim();
    if (!final) missing.push("Sales · Confirm the frozen value for " + label);
    if (!source) missing.push("Sales · Attach the controlled source for " + label);
    return [[label,final || "Final value missing",source || "Source missing"]];
  });
  if (!rows.length) return;
  return {rows, missing, reference:`${sheet.scope} Rev ${sheet.revision} v${sheet.version} · Sheet ${sheet.id}`};
}

export function compareSourceDigests(reference:string, observed:string) {
  const valid = /^[0-9a-f]{64}$/i;
  if (!valid.test(reference) || !valid.test(observed)) return "unverified";
  return reference.toLowerCase() === observed.toLowerCase() ? "identical" : "changed";
}
