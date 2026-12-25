import {isNarrative} from "./document-section-heading";

type Section={title:string;tables?:readonly {rows:readonly (readonly string[])[]}[]|undefined;paragraphs?:readonly string[]|undefined;rows:readonly (readonly string[])[]};
export type DraftSide={
  templateType:string|null; templateVersion:string; projectRecordId:string|null; sourceRecordId:string|null;
  requirementBaseline?:{sheetId:string;sourceRecordId:string;projectRecordId:string;scope:string;revision:number;version:number}|undefined;
  sections:readonly Section[]; missingFields:readonly string[];
  priorDraft?:{documentId:string;reference:string}|undefined;
};
function canonical(value:unknown):string{
  return JSON.stringify(value,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
}
export function compareDrafts(before:DraftSide,after:DraftSide,id:string,reference:string){
  const b=before.requirementBaseline;
  if(!id||!reference||after.priorDraft?.documentId!==id||after.priorDraft.reference!==reference||
     !b||!b.sheetId||!b.sourceRecordId||!b.projectRecordId||b.projectRecordId!==before.projectRecordId||
     before.projectRecordId!==after.projectRecordId||before.sourceRecordId!==after.sourceRecordId||
     !before.templateType||before.templateType!==after.templateType||before.templateVersion!==after.templateVersion||
     canonical(b)!==canonical(after.requirementBaseline)||!after.sections[0]||!isNarrative(after.sections[0].title)||
     !after.sections[0].paragraphs?.length||after.sections[0].rows.length)return;
  const original=before.sections.filter(s=>!isNarrative(s.title));
  if(!original.length)return;
  const retained=after.sections.slice(1);
  const differences=Array.from({length:Math.max(original.length,retained.length)},(_,i)=>
    canonical(original[i])!==canonical(retained[i])?original[i]?.title||retained[i]?.title||"Untitled section":null).filter(Boolean);
  const priorText=before.sections.find(s=>isNarrative(s.title))?.paragraphs;
  const cited=[...new Set(after.sections[0].paragraphs.flatMap(p=>p.match(/\b(?:INT-\d{4}|AIS140-A3-[A-Z0-9-]+)\b/g)??[]))];
  const rows=original.flatMap(s=>[...s.rows,...(s.tables??[]).flatMap(t=>t.rows)]);
  const matched=cited.flatMap(id=>{
    const row=rows.find(r=>r.slice(0,2).some(cell=>cell.split(/[^A-Za-z0-9-]+/).includes(id)));
    if(!row)return [];
    return [row.slice(0,2).join(" · ")];
  });
  const excerpt=matched.length?[...new Set(matched)]:original.flatMap(s=>[...(s.paragraphs??[]),...s.rows.map(row=>row.slice(0,2).join(" · "))]).filter(Boolean).slice(0,3);
  return {differences,sectionCount:original.length,gapsSame:canonical(before.missingFields)===canonical(after.missingFields),
    previousNarrative:!!priorText?.length,before:priorText?.length?priorText:excerpt,after:after.sections[0].paragraphs};
}
