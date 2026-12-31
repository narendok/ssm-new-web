export type ArchitectureChoice={id:string;type:string;reference:string;updatedAt:string};
export const architectureInputs=[["TECH-PRS","PRS"],["DVP-PLAN","DVP"],["KEY-PARTS","KPA · tentative BOM"]] as const;

// Input has already passed the Vault role, scope and exact baseline filters.
export function selectArchitectureLinks(eligible:readonly ArchitectureChoice[],pins:Readonly<Record<string,string>>){
  const sources:ArchitectureChoice[]=[];
  const invalid:string[]=[];
  const groups=architectureInputs.map(([type,label])=>{
    const options=eligible.filter(row=>row.type===type||(type==="KEY-PARTS"&&row.type==="BOM")).sort((a,b)=>
      Number(b.type==="BOM")-Number(a.type==="BOM")||
      (Date.parse(b.updatedAt)||0)-(Date.parse(a.updatedAt)||0)||a.id.localeCompare(b.id));
    const choice=pins[type]?options.find(row=>row.id===pins[type]):options[0];
    if(choice)sources.push(choice);
    else if(pins[type])invalid.push(label);
    return {type,label,options,choice};
  });
  return {groups,sources,invalid};
}
