import {isNarrative} from "./document-section-heading";
import {editableNarrative} from "./editable-narrative";

type Baseline={sheetId:string;projectRecordId:string;sourceRecordId:string;scope:string;revision:number;version:number};
type Report={templateType?:string|null;projectRecordId:string|null;requirementBaseline?:Baseline|undefined;sections:readonly {title:string;rows:string[][]}[]};

export function linkedVerificationCases(prs:Report|undefined,dvp:Report|undefined){
  const a=prs?.requirementBaseline,b=dvp?.requirementBaseline;
  if(!a||!b||!["TECH-PRS","EHW-PRS","PRS"].includes(prs?.templateType??"")||dvp?.templateType!=="DVP-PLAN"||
    !a.projectRecordId||a.projectRecordId!==prs?.projectRecordId||a.projectRecordId!==dvp.projectRecordId||
    a.projectRecordId!==b.projectRecordId||!a.sheetId||a.sheetId!==b.sheetId||
    !a.sourceRecordId||a.sourceRecordId!==b.sourceRecordId||!a.scope||a.scope!==b.scope||
    !(a.version>0&&a.revision>0)||a.version!==b.version||a.revision!==b.revision)return;
  const matches=new Map<string,string[][]>();
  const ledger=(report:Report)=>report.sections.filter(s=>s.title==="Locked targets / AI off");
  const left=ledger(prs!),right=ledger(dvp);
  const targets=new Map<string,string>();
  if(left.length||right.length){
    if(left.length!==1||right.length!==1)return;
    for(const [field,value] of left[0]!.rows){
      const id=/^(INT-\d{4}|AIS140-[A-Z0-9-]+) - .+$/.exec(field??"")?.[1];
      if(!id||!value?.trim()||targets.has(id))return;
      targets.set(id,value);
    }
    const remaining=new Map(targets);
    for(const [field,value] of right[0]!.rows){
      const id=field?.split(" - ")[0];
      if(!id||!remaining.has(id)||remaining.get(id)!==value)return;
      remaining.delete(id);
    }
    if(!targets.size||remaining.size)return;
  }
  for(const section of dvp.sections){
    if(section.title==="Proposed checks / no results"){
      for(const [id,description] of section.rows){
        if(!id||!targets.has(id)||!description) return;
        const parts=description.split(" Target: ");
        const [target,evidence,extra]=parts[1]?.split(" | Retain: ")??[];
        if(extra!==undefined)return;
        if(!parts[0]?.trim()||parts.length!==2||target!==targets.get(id)||!evidence?.trim())return;
        matches.set(id,[...matches.get(id)??[],[id,`Method: ${parts[0]}\nTarget: ${target}\nEvidence: ${evidence}\nStatus: Proposed only`,`Rev ${a.revision} · v${a.version} · ${id}`]]);
      }
      continue;
    }
    if(!section.title.startsWith("Requirement-to-test planning matrix"))continue;
    // A legacy ID-only matrix cannot establish coverage of locked target values.
    if(targets.size)continue;
    for(const row of section.rows){
      const match=/^(?:[A-Z0-9]+(?:-[A-Z0-9]+)+\s+\u00b7\s+)?(INT-\d{4}|AIS140-[A-Z0-9-]+)(?=\s+\u00b7|$)/.exec(row[0]??"");
      if(!match?.[1])continue;
      const id=match[1];
      matches.set(id,[...matches.get(id)??[],row]);
    }
  }
  const first=dvp.sections[0];
  if(targets.size && first && isNarrative(first.title)){
    const proposals=new Map<string,string>();
    try {
      for(const item of editableNarrative(first,[],"DVP-PLAN")){
        const id=item.ids[0];
        if(!id || item.ids.length!==1 || !targets.has(id) || proposals.has(id)) return;
        proposals.set(id,item.text);
      }
    } catch {return;}
    if(proposals.size!==targets.size)return;
    for(const [id,rows] of matches){
      const text=proposals.get(id)!.replace(/^(Stimulus|Expected|Evidence) — /gm,"$1: ");
      for(const row of rows)row[1]+="\nSaved DVP proposal: "+text.replace(/^Stimulus: /,"");
    }
  }
  return matches;
}

export function verificationSummary(prs:Report|undefined,cases:Map<string,string[][]>){
  const ledger=prs?.sections.find(s=>s.title==="Locked targets / AI off");
  if(!ledger)return cases.size
    ? `${cases.size} IDs linked · compare targets before review`
    : "No matching DVP checks";
  const ids=ledger.rows.map(row=>row[0]!.split(" - ")[0]!);
  const missing=ids.filter(id=>!cases.get(id)?.length);
  return `${ids.length-missing.length}/${ids.length} locked targets with proposed checks · no test results`+
    (missing.length?` · Missing checks for ${missing.join(", ")}`:"");
}
