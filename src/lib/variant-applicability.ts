export function isVariantRequirement([label]:readonly string[]) {
  return /^INT-0013(?: [·-] |$)/.test(label ?? "");
}

export function variantApplicabilityRows(sections:readonly {title:string;rows:string[][]}[]) {
  const rows=(title:string)=>sections.filter(s=>s.title===title)
    .flatMap(s=>s.rows.filter(isVariantRequirement));
  const setup=rows("EOL Setup");
  const frozen=rows("Locked targets / AI off");
  const values=new Set([...setup,...frozen].map(r=>r[1]?.trim()).filter(Boolean));
  if(values.size>1) return [["Product variant","Conflicting variants","Review EOL Setup and locked inputs before testing."]];
  if(setup.some(r=>r[1]?.trim())) return setup;
  return frozen.filter(r=>r[1]?.trim()).map(([field,value,source])=>[field!,value!,source?.trim()||"Locked targets / AI off"]);
}
