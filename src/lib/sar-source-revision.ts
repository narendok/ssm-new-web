type Source = {
  id:string; department_id:string|null; scope:string; reference:string;
  project:string; kind:string; status:string; baseline:unknown;
  prior?:{documentId:string;reference:string}|null|undefined;
};
type Pair={from:string;to:string};
const fields=["projectRecordId","sourceRecordId","sheetId","revision","version","scope"];

/** Rebuild only the selected source pointers. Never trust replacement rows from the browser. */
export function revisedSarSections(sections:unknown, baseline:unknown, pairs:Pair[], docs:Source[]){
  if(!Array.isArray(sections)||sections.filter(s=>s.title==="Source drafts").length!==1)
    throw Error("Expected a single SAR source list.");
  const frozen=baseline as Record<string,unknown>;
  const used=new Set<string>();
  const result=sections.map(section=>{
    if(section.title!=="Source drafts")return section;
    return {...section,rows:section.rows.map((row:string[])=>{
      const [ref,id,status,...extra]=row[1]?.split(" / ")??[];
      const pair=pairs.find(p=>p.from===id);
      if(!pair)return row;
      const parent=docs.find(d=>d.id===pair.from),child=docs.find(d=>d.id===pair.to);
      if(!parent||!child||!parent.department_id||parent.department_id!==child.department_id||
         !ref||!id||row.length!==2||extra.length||status!=="unissued snapshot"||used.has(id)||
         parent.reference!==ref||child.prior?.documentId!==id||child.prior.reference!==ref||
         child.id===id||!child.reference||child.reference.includes(" / ")||
         !["TECH-PRS","DVP-PLAN","KEY-PARTS","BOM"].includes(row[0]??"")||
         [parent,child].some(d=>d.kind!==row[0]||d.scope!=="internal"||d.status!=="Unissued"||
           d.project!==frozen?.["projectRecordId"]||fields.some(k=>!frozen?.[k]||
             (d.baseline as Record<string,unknown>)?.[k]!==frozen[k])))
        throw Error("Source revision is unavailable or does not match the cited draft and baseline.");
      used.add(id);
      return [row[0],child.reference+" / "+child.id+" / unissued snapshot"];
    })};
  });
  if(used.size!==pairs.length)throw Error("Check the selected source revisions.");
  return result;
}
