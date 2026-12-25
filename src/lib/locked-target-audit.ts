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
