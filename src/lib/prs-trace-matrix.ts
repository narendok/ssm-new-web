type Section = { title: string; rows: readonly (readonly string[])[] };
export function prsTraceMatrix(type:string|null|undefined, section:Section, sections:readonly Section[]) {
  if(!["TECH-PRS","EHW-PRS","PRS"].includes(type??"") || !section.rows.length) return;
  if(section.title==="Product requirements"){
    const ledger=sections.filter(s=>s.title==="Locked targets / AI off");
    if(ledger.length!==1)return;
    const targets=new Map<string,[string,string]>();
    for(const [field,value] of ledger[0]!.rows){
      const m=/^(INT-\d{4}|AIS140-[A-Z0-9-]+) - (.+)$/.exec(field??"");
      if(!m||!value?.trim()||targets.has(m[1]!))return;
      targets.set(m[1]!,[m[2]!,value]);
    }
    const rows:string[][]=[];
    for(const [id,statement] of section.rows){
      const target=id&&targets.get(id);
      if(!target||!statement?.trim())return;
      rows.push([id!,target[0]+"\n"+statement,target[1],"—","Check DVP by ID\nProposed only"]);
      targets.delete(id!);
    }
    if(targets.size)return;
    return {columns:["ID","Requirement","Locked target","Sec.","Verification"],rows};
  }
  if(!/^15\.?\s+Requirement Traceability Matrix$/i.test(section.title.trim()))return;
  const rows:string[][]=[];
  for(const row of section.rows){
    const [field="",value="",source=""]=row;
    const match=/^(INT-\d{4}|AIS140-[A-Z0-9-]+) · (.+)$/i.exec(field);
    if(!match || row.length!==3)return;
    const id=match[1]!;
    const refs=new Set<string>();
    for(const part of sections){
      const number=/^(\d+)\b/.exec(part.title)?.[1];
      if(!number || Number(number)>=15)continue;
      for(const [name="",,citation=""] of part.rows){
        if(![name,citation].some(text=>text.startsWith(id+" · ")))continue;
        const sub=/^(\d+\.\d+)\b/.exec(name)?.[1];
        refs.add(sub?.startsWith(number+".") ? sub : number);
      }
    }
    const clause=/(?:AIS[- ]?140|Amendment 3)/i.test(source)
      ? source.match(/\bclauses?\s+(\d+(?:\.\d+)+(?:\s*[–-]\s*\d+(?:\.\d+)*)?)/i)?.[1] : undefined;
    const review=/^Excluded by approved applicability decision\b/.test(value)
      ? "Excluded" : "Check DVP by ID";
    rows.push([id,match[2]+"\n"+value,clause??"Not cited",[...refs].join(", ")||"Not linked",review+"\n"+(source||"Source not recorded")]);
  }
  return {columns:["ID","Requirement","AIS-140 Clause","Sec.","Verification"],rows};
}
