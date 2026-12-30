type SourceDoc = {
  id: string;
  department_id?: string | null | undefined;
  metadata: Record<string, unknown>;
};
const names = new Map([["BOM","Tentative BOM"],["TECH-PRS","PRS"],["KEY-PARTS","KPA · tentative BOM"],["DVP-PLAN","DVP"]]);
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
    if (!label) continue;
    if (parent==="ARCH" && !pointer && description) {
      const [ref, key, status, ...extra] = description.split(" / ");
      if (!type || !ref || !key || status!=="unissued snapshot" || extra.length) continue;
      const cited=documents.find(d=>d.id===key);
      if (!cited || !matches(cited,type) || cited.metadata["reference"]!==ref) continue;
      result.set(key,{id:key,label:type==="KEY-PARTS"?"KPA":label});
      continue;
    }
    if (!pointer?.startsWith("Vault document ")) continue;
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
  return [...result.values()].map(link=>{
    const source = documents.find(d=>d.id===link.id);
    if (!source || parent!=="ARCH") return link;
    const children=new Map<string,SourceDoc[]>();
    for(const d of documents){
      const prior=d.metadata["priorId"];
      if(typeof prior!=="string" || d.department_id!==source.department_id ||
        !matches(d,String(source.metadata["draftType"]))) continue;
      const group=children.get(prior)??[];
      group.push(d);
      children.set(prior,group);
    }
    // Only direct successors are eligible for a citation change.
    const revisions:string[]=[], previewOnly:string[]=[];
    const queue=[source], seen=new Set([source.id]);
    for(const item of queue){
      const ref=item.metadata["reference"];
      if(typeof ref!=="string" || !ref) continue;
      const next=(children.get(item.id)??[]).filter(d=>d.metadata["priorRef"]===ref);
      if(!next.length && item!==source && item.metadata["priorId"]!==source.id) previewOnly.push(item.id);
      for(const d of next){
        if(seen.has(d.id)) continue;
        seen.add(d.id);
        queue.push(d);
        if(item===source) revisions.push(d.id);
      }
    }
    return revisions.length ? {...link,revisions,...(previewOnly.length?{previewOnly}:{})} : link;
  });
}
