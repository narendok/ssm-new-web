import {assertPartSelectionClaims} from "./part-selection-claims";
import {isNarrative,manualTitle,narrativeTitle} from "./document-section-heading";

type Paragraph={heading:string;text:string;ids:string[]};
type Parent={documentId:string;reference:string};
function narrative(section:unknown){
  return !!section && typeof section==="object" && "title" in section &&
    typeof section.title==="string" && isNarrative(section.title);
}

/** Only replace the editable narrative. Keep every controlled row and source link. */
export function narrativeRevision<T>(
  original:{sections:T[];[key:string]:unknown}, parent:Parent, paragraphs:Paragraph[], manual:boolean,
){
  if(!parent.documentId || !parent.reference || !paragraphs.length) throw Error("Missing narrative or parent draft.");
  const section={
    title:manual?manualTitle:narrativeTitle,
    paragraphs:paragraphs.map(({heading,text,ids})=>{
      if(heading.includes(" — ") || !text.trim() || !ids.length)
        throw Error("Check the heading, paragraph and citations before saving.");
      return heading+" — "+text+" ["+ids.join(", ")+"]";
    }),
    rows:[] as string[][],
  };
  return {...original,sections:[section,...original.sections.filter(s=>!narrative(s))],priorDraft:{...parent}};
}

export function assertNarrativeSources(original:Record<string,unknown>, next:Record<string,unknown>){
  if(!Array.isArray(next["sections"])||!narrative(next["sections"][0]))return;
  const stable=(value:unknown):unknown=>Array.isArray(value)?value.map(stable):
    value&&typeof value==="object"?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0)
      .map(([key,item])=>[key,stable(item)])):value;
  const source=(snapshot:Record<string,unknown>)=>{
    const {sections,priorDraft:_,...rest}=snapshot;
    if(!Array.isArray(sections))throw Error("Missing source sections.");
    return JSON.stringify(stable({...rest,sections:sections.filter(s=>!narrative(s))}));
  };
  if (Array.isArray(next["sections"][0].paragraphs)) {
    for(const paragraph of next["sections"][0].paragraphs) {
      if(typeof paragraph==="string")assertPartSelectionClaims(original["templateType"],paragraph);
    }
  }
  if(next["sections"].slice(1).some(narrative)||source(original)!==source(next))
    throw Error("The source draft changed. Reopen it before editing the narrative.");
}
