/** Reference headers define layout only. Never populate a design decision from a template. */
const layouts = [
  { columns: ["Safety classification","Applicable QMS"], cells: ["statement","-"] },
  { columns: ["Rev","Date","Description of change","Author"], cells: ["-","-","statement","-"] },
  { columns: ["In scope","Out of scope"], cells: ["statement","-"] },
  { columns: ["Variant or feature","Applicability"], cells: ["topic","statement"] },
  { columns: ["Reference","Applies to"], cells: ["topic","statement"] },
  { columns: ["ID","Assumption"], cells: ["A1","statement"] },
  { columns: ["Characteristic","Value","Note"], cells: ["topic","statement","source"] },
  { columns: ["Domain","Content","Failure behaviour","Criticality"], cells: ["topic","statement","-","-"] },
  { columns: ["Requirement","Value","Why the architecture demands it"], cells: ["topic","statement","-"] },
  { columns: ["Rail","Source","Load","Reason it exists"], cells: ["-","-","-","statement"] },
  { columns: ["State","Dominant consumer","Target"], cells: ["topic","-","statement"] },
  { columns: ["Port","Function","Note"], cells: ["topic","statement","-"] },
  { columns: ["Interface","Channels","Stage between controller and vehicle","Behaviour"], cells: ["topic","-","-","statement"] },
  { columns: ["Function","Implementation","Interface","Architectural requirement"], cells: ["topic","-","-","statement"] },
  { columns: ["Constraint","Reason"], cells: ["topic","statement"] },
  { columns: ["Device class","Required grade","Status"], cells: ["topic","-","statement"] },
  { columns: ["Element","Classification","Detection"], cells: ["topic","statement","-"] },
  { columns: ["Condition","Detected by","Response"], cells: ["topic","-","statement"] },
  { columns: ["Term","Meaning","Term","Meaning"], cells: ["topic","statement","-","-"] },
] as const;

export type ArchitectureReferenceTable = { columns:string[]; rows:string[][]; source:string };

export function architectureReferenceTable(index:number, row:readonly string[]):ArchitectureReferenceTable {
  const topic=row[0]?.trim() || "Not recorded";
  const statement=row[1]?.trim() || "Not recorded";
  const source=row[2]?.trim() || "Source / evidence not linked";
  const layout=layouts[index];
  if(!layout)return {columns:["Topic","Project statement"],rows:[[topic,statement]],source};
  const render=(topic:string,statement:string)=>{
    const fields={topic,statement,source,"-":"Not recorded",A1:"A1"};
    return layout.cells.map(key=>fields[key]);
  };
  // Only split generated Master-ID labels. Preserve free text, units, notes and limitations.
  if(index===6 || index===13){
    const parts=statement.split(/\s+(?=(?:INT-\d{4}|AIS140-A3-TRAILER-ID) · [^:\n]{1,180}: )/);
    const matches=parts.map(part=>/^((?:INT-\d{4}|AIS140-A3-TRAILER-ID) · [^:\n]{1,180}): ([\s\S]+)$/.exec(part));
    if(matches.length>1 && matches.every(Boolean)){
      return {columns:[...layout.columns],rows:matches.map(match=>render(match![1]!,match![2]!)),source};
    }
  }
  return {columns:[...layout.columns],rows:[render(topic,statement)],source};
}
