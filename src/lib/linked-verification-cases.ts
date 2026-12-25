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
  for(const section of dvp.sections){
    if(!section.title.startsWith("Requirement-to-test planning matrix"))continue;
    for(const row of section.rows){
      const match=/^(?:[A-Z0-9]+(?:-[A-Z0-9]+)+\s+\u00b7\s+)?(INT-\d{4}|AIS140-[A-Z0-9-]+)(?=\s+\u00b7|$)/.exec(row[0]??"");
      if(!match?.[1])continue;
      const id=match[1];
      matches.set(id,[...matches.get(id)??[],row]);
    }
  }
  return matches;
}
