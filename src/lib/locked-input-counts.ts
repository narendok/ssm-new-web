type Sections = readonly {title:string;rows:readonly (readonly string[])[]}[];

function inputCounts(sections:Sections, frozen:boolean) {
  const catalogue=new Set<string>(), custom=new Set<string>();
  if(frozen) for(const section of sections) {
    const charter=section.title==="Frozen inputs / simulated only";
    const ledger=section.title==="Locked targets / AI off";
    for(const [field,value] of section.rows){
      if(!field||!value?.trim()||/^(?:TBD|BLOCKED|unknown|not recorded)\b/i.test(value.trim()))continue;
      const explicit=charter ? /^(INT-\d{4}|AIS140-[A-Z0-9-]+) \S/.exec(field)?.[1]
        : ledger ? /^(INT-\d{4}|AIS140-[A-Z0-9-]+) - /.exec(field)?.[1] : undefined;
      const id=explicit??field.match(/(?:^| · )(INT-\d{4}) · /)?.[1];
      if(id)(id.startsWith("INT-")?catalogue:custom).add(id);
    }
  }
  return {catalogue:catalogue.size,custom:custom.size};
}

export function mappedLockedRequirementCount(sections:Sections,frozen:boolean){
  return inputCounts(sections,frozen).catalogue;
}

export function lockedInputLabel(sections:Sections,frozen:boolean){
  const {catalogue,custom}=inputCounts(sections,frozen);
  return custom
    ? `${catalogue+custom} frozen inputs · ${catalogue} catalogue · ${custom} project-specific`
    : `${catalogue} Master IDs mapped to this draft`;
}
