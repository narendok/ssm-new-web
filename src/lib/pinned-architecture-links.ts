type SourceDoc = {
  id: string;
  department_id?: string | null | undefined;
  metadata: Record<string, unknown>;
};
const names = new Map([["TECH-PRS","PRS"],["KEY-PARTS","KPA · tentative BOM"],["DVP-PLAN","DVP"]]);
const handoffNames = new Map([
  ["HSI","Hardware/software interface"],["OTA-GUIDE","OTA guide"],
  ["BRINGUP-MATRIX","Bring-up matrix"],["STATION-WIRING","Fixture wiring"],
  ["PCB-REVIEW","PCB source review"],["DVP-PLAN","DVP"],["EOL-SOP","EOL procedure"],
]);
const fields = ["projectRecordId","sourceRecordId","sheetId","revision","version","scope"] as const;

export function pinnedArchitectureLinks(
  documents: readonly SourceDoc[], currentId: string, baseline: unknown,
  rows: readonly (readonly string[])[],
) {
  return pinnedSourceLinks(documents,currentId,baseline,rows,"ARCH");
}

export function pinnedSourceLinks(
  documents: readonly SourceDoc[], currentId: string, baseline: unknown,
  rows: readonly (readonly string[])[], parent: "ARCH" | "FW-HANDOFF",
) {
  if (!baseline || typeof baseline !== "object") return [];
  const frozen = baseline as Record<string,unknown>;
  if (fields.some(k=>!frozen[k])) return [];
  function matches(doc: SourceDoc, type: string) {
    const m = doc.metadata;
    const b = m["savedRequirementBaseline"] as Record<string,unknown> | undefined;
    return m["scope"] === "internal" && m["projectId"] === frozen["projectRecordId"] &&
      m["draftType"] === type && m["draftReleaseStatus"] === "Unissued" &&
      fields.every(k=>b?.[k] === frozen[k]);
  }
  const origin = documents.find(d=>d.id===currentId && matches(d,parent));
  if (!origin || (parent==="FW-HANDOFF" && !origin.department_id)) return [];
  const result = new Map<string,{id:string;label:string}>();
  for (const [type, description, pointer] of rows) {
    const label = type && (parent==="ARCH" ? names : handoffNames).get(type);
    if (!label || !pointer?.startsWith("Vault document ")) continue;
    const id = pointer.slice("Vault document ".length);
    const doc = documents.find(d=>d.id===id);
    if (!doc || !matches(doc,type)) continue;
    const valid = parent==="FW-HANDOFF"
      ? doc.department_id===origin.department_id && description==="Unissued"
      : doc.metadata["reference"] && description === doc.metadata["reference"] + " · Unissued · same frozen baseline";
    if (valid) {
      result.set(id,{id,label});
    }
  }
  return [...result.values()];
}
