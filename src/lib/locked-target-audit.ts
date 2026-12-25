/** Compare the AI-off ledger to the authoritative sheet. Narrative still requires engineering review. */
export function auditLockedTargets(
  facts: readonly {id:string; value:string}[],
  sections: readonly {title:string; rows:readonly (readonly string[])[]}[],
) {
  const ledger = sections.filter(section => section.title === "Locked targets / AI off");
  const expected = new Map(facts.map(f => [f.id, f.value]));
  if (!facts.length || expected.size !== facts.length || ledger.length !== 1)
    throw Error("Missing or ambiguous locked target set");
  for (const [field, value] of ledger[0]!.rows) {
    const id = field?.split(" - ")[0];
    if (!id || !value?.trim() || expected.get(id) !== value)
      throw Error("Unexpected, duplicated or changed requirement: " + id);
    expected.delete(id);
  }
  if (expected.size) throw Error("Missing requirements: " + [...expected.keys()].join(", "));
  return facts.length;
}

type Target = { id: string; value: string };
/** Reject variant drift before reviewing generated prose. The expected changes
 * must be declared independently of the generated documents. */
export function auditVariant(
  original: readonly Target[], variant: readonly Target[],
  changes: ReadonlyMap<string,string | null>,
) {
  const expected = new Map(original.map(f=>[f.id,f.value]));
  if(!original.length || expected.size!==original.length) throw Error("Invalid source identities");
  for(const [id,value] of changes){
    if(!expected.has(id) || expected.get(id)===value || (value!==null && !value.trim()))
      throw Error("Invalid change: "+id);
    if(value===null) expected.delete(id);
    else expected.set(id,value);
  }
  if(!expected.size || variant.length!==expected.size) throw Error("Unexpected variant size");
  for(const row of variant){
    if(expected.get(row.id)!==row.value) throw Error("Unexpected variant target: "+row.id);
    expected.delete(row.id);
  }
  if(expected.size) throw Error("Missing variant targets");
  return original.length-changes.size;
}
