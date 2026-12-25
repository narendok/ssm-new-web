type Section = { title: string; rows: readonly (readonly string[])[] };
export function prsTraceMatrix(type:string|null|undefined, section:Section, sections:readonly Section[]) {
  if(!["TECH-PRS","EHW-PRS","PRS"].includes(type??"") ||
     !/^15\.?\s+Requirement Traceability Matrix$/i.test(section.title.trim()) || !section.rows.length) return;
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
