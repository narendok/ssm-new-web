export function assertPlanningClaims(output: string, sources: readonly {id:string; value:string; label:string}[]) {
  const text = output.normalize("NFKC");
  if (/\b(?:meets|meeting|maintains|maintaining|achieves|achieved|certified to|complies with)\s+(?:(?:a|an|the|required|ingress|protection|IP|rating|of)\s+)*IP\s*\d{2}\b|\bIP\s*\d{2}\s+(?:rating\s+)?(?:is\s+|was\s+)?(?:achieved|verified|certified|passed)\b/i.test(text))
    throw Error("Describe the IP rating as a requirement. Ingress performance needs separate evidence.");
  if (/\b(?:result|status|verdict|outcome)\s*[:=–—-]\s*(?:pass|fail|ok|approved)\b|\b(?:we|the (?:test|device|unit|prototype))\s+(?:has |was )?(?:verified|met all|passed|failed)\b|\b(?:customer|client)\s+(?:has\s+)?(?:approved|accepted|signed off)\b/i.test(text))
    throw Error("Unverified test result or sign-off in a planning draft.");
  const source = sources.map(s=>s.label+" "+s.value).join(" ");
  for (const clause of text.matchAll(/(?:\bclause\s+|§\s*)(\d+(?:\.\d+)*[a-z]?)/gi)) {
    if (!Array.from(source.matchAll(/(?:\bclause\s+|§\s*)(\d+(?:\.\d+)*[a-z]?)/gi)).some(m=>m[1]?.toLowerCase()===clause[1]?.toLowerCase()))
      throw Error("This clause is absent from the cited requirements.");
  }
  for (const s of sources) {
    if (s.id!=="INT-0047" && !/nominal.*(?:supply|voltage)/i.test(s.label)) continue;
    const target=s.value.replace(/\s/g,"");
    if (!/^\d+(?:\.\d+)?V$/.test(target)) continue;
    const limit="(?:min(?:imum)?|max(?:imum)?|upper|lower|at least|at most|up to|not exceed|no more than|no less than)";
    const voltage=target.slice(0,-1).replace(".","\\.")+"\\s*V\\b";
    const pattern=new RegExp("\\b"+limit+"(?:\\s+(?:allowable|rated|input|operating|supply|voltage|limit|of|is)){0,5}\\s*[:=]?\\s*"+voltage+"|\\b"+voltage+"\\s+(?:(?:is|the|as|a|an|operating|supply|voltage)\\s+)*"+limit+"\\b","i");
    if(pattern.test(text) && !pattern.test(source)) throw Error("A nominal supply cannot establish an operating limit.");
  }
}
