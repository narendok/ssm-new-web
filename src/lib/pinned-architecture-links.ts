type SourceDoc = {
  id: string;
  metadata: Record<string, unknown>;
};
const names = new Map([["TECH-PRS","PRS"],["KEY-PARTS","KPA · tentative BOM"],["DVP-PLAN","DVP"]]);
const fields = ["projectRecordId","sourceRecordId","sheetId","revision","version","scope"] as const;

export function pinnedArchitectureLinks(
  documents: readonly SourceDoc[], currentId: string, baseline: unknown,
  rows: readonly (readonly string[])[],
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
  if (!documents.some(d=>d.id===currentId && matches(d,"ARCH"))) return [];
  const result = new Map<string,{id:string;label:string}>();
  for (const [type, description, pointer] of rows) {
    const label = type && names.get(type);
    if (!label || !pointer?.startsWith("Vault document ")) continue;
    const id = pointer.slice("Vault document ".length);
    const doc = documents.find(d=>d.id===id);
    if (doc && matches(doc,type) && doc.metadata["reference"] &&
        description === doc.metadata["reference"] + " · Unissued · same frozen baseline") {
      result.set(id,{id,label});
    }
  }
  return [...result.values()];
}
