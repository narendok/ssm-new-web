/** Requirement-only drafts have no purchasing or part-selection evidence. */
export function assertPartSelectionClaims(type:unknown,output:string){
    if (["BOM","KEY-PARTS","ARCH"].includes(String(type)) &&
        /\b(?:we (?:have )?(?:selected|qualified|ordered)|(?:part|component|candidate|module|device|supplier|mpn|inventory match|supplier lead) (?:is|was|has been) (?:selected|qualified|ordered|in stock|available)|(?:stock|availability|selection|pricing|cost|purchase|part selection) (?:is |was )?(?:confirmed|approved)|purchasing (?:has )?(?:approved|confirmed))\b/i.test(output.normalize("NFKC").replace(/\bno\s+(?:part|component|candidate|module|supplier|stock|availability|selection|pricing|cost)\s+(?:is|was|has been)\s+(?:selected|qualified|ordered|available|confirmed|approved)\b/gi,"")))
      throw Error("Requirements alone cannot establish part selection, qualification or Purchasing approval.");
}
