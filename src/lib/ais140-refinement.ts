import {assertPartSelectionClaims} from "./part-selection-claims";
import { assertPlanningClaims } from "./planning-claims";
import { engineeringNumbers, assertLockedTargets } from "./engineering-numbers";
import { z } from "zod";
import type { VaultDraftSnapshot } from "./shared-vault";

// Only reviewed synthetic baselines may use the external drafting pilot.
const trial = { sheet:"8d7b73b9-3f64-4c3f-a9ca-69f369fa54f1", project:"b6bdda33-6fcd-4a47-ae0f-9256d0f6f906", version:215 };
const pilots = [
  trial,
  {sheet:"a3d81305-e1e0-4b96-bc6e-83d3c588e240",project:"6f253754-11a5-43ff-8a17-408f0a56cc41",version:201},
  { sheet: "778467a3-571c-4893-960b-a58aaeb30d77", project: "c2d1d6ae-5452-4b46-8907-7ec6993c60c0", version: 129 },
  { sheet: "cd309f30-66a9-4c78-a9b6-1f19829ed270", project: "6e46c55e-1562-4b7c-a4b3-62f0ed061a91", version: 87 },
];

export const guidance = {
  "TECH-CRS": {source:"Customer scope and clarifications",task:"Write customer requirements using shall for requested behaviour. Never present targets as observed results or imply customer approval. Group related inputs into short sections for scope and exclusions, reporting and events, and electrical and environmental targets where applicable. Preserve simulator and prototype boundaries. Tie each quantity to its subject. Keep nominal supply separate from SIM format and operating limits. Retain open timing and evidence questions without inventing a verification method.",sections:[] as string[]},
  "KEY-PARTS": {source:"Key part analysis",task:"Compare alternatives by architecture block against the cited constraints. Separate hardware margins, firmware compatibility and Purchasing review. Identify missing datasheet revisions and calculation inputs, including units, assumptions and acceptance criteria. For backup power identify missing duty cycle, losses, temperature and ageing inputs where relevant. Do not select or qualify parts.",sections:[] as string[]},
  BOM: {source:"Tentative bill of materials",task:"Write a sourcing review of open needs grouped by block. Only explicitly selected major parts belong in the tentative BOM. These requirement inputs contain no selection record. Do not turn a requirement, inventory match or supplier lead into a selected line. Identify missing KPA decisions, SAR revision, variant, cost basis, quote date, currency, volume, lead time and Purchasing review. Keep quantities, cost and availability unconfirmed.",sections:[] as string[]},
  HSI: {source:"Hardware and firmware interfaces",task:"Describe proposed events, direction, error cases and open interface decisions. Do not assume pin numbers, protocol, registers or rails. Keep tracker supply separate from signal levels. When passive trailer identification is specified, the tracker reads the tag, stores the identifier and forwards it. Keep capture and reporting intervals separate.",sections:[] as string[]},
  "BRINGUP-MATRIX": {source:"Bring-up and EOL test specification",task:"Use the following workbook structure without naming the template, standard or revision. Cite every provided input in the relevant section. Identify variant applicability from cited targets. Separate bench procedure and stop conditions from EOL station setup. For test parameters distinguish requirement targets from missing test limits and state evidence to capture. Flag the jig connection map and firmware/jig handoff as open until the applicable board, fixture and firmware revisions are verified. Never derive pins, rail settings or fixture wiring from product requirements. No energizing before safety review. Leave results blank.",sections:[] as string[]},
  "TECH-PRS": {
    source: "TCU-03 PRS Rev A · §§1, 3, 5–6, 13, 15",
    task: "Write product scope and functional requirements in direct engineering prose. Use shall for required functions. Describe targets as requirements, never as implemented or demonstrated capabilities. Combine related capabilities, separate nominal electrical targets from operating limits and distinguish external interfaces.",
    sections: ["15 Requirement Traceability Matrix", "Selected master requirements"],
  },
  "DVP-PLAN": {
    source: "Bring-Up & EOL Rev 0.1 · Procedure / Test Parameters",
    task: "Write one separate proposed test case for every selected input. Name the stimulus, observable target and evidence to retain. For Yes/scope flags propose a controlled-record scope check, not a behavior test. For nominal 12 V state it is nominal only; do not invent a safe input range or test limit. Temperature and IP targets require the specified physical procedure and evidence; simulation cannot qualify them. Keep reporting tolerance and SOS timing open for QA when absent. Keep passive-tag read/store cadence separate from forwarding cadence. No executed results, pass claims or assumed simultaneous tests.",
    sections: ["Requirement-to-test planning inputs", "Requirement-to-test planning matrix · not executed"],
  },
  ARCH: {
    source: "TCU-03 SAR Rev A · §§2–3, 5",
    task: "Describe the system boundary and external interfaces. For supported power, data and control paths name the source, direction and destination. Separate proposed hardware and firmware responsibilities from decided connections. Identify open KPA alternatives, power and thermal budgets, supervision and safe states. Flag missing allocation or interface evidence for engineering review. Do not infer a selected part or approved diagram from a requirement.",
    sections: ["Locked requirement design basis"],
  },
};

const functionalScope:Record<string,readonly string[]> = {
  "KEY-PARTS":["0017","0018","0022","0047","0139","0140","0141","0144","0275","0276","0283","0627"],
  BOM:["0017","0018","0022","0047","0139","0140","0144","0275","0276","0283","0627"],
  HSI:["0019","0020","0022","0026","0047","0139","0140","0141","0144","0238","0627"],
  "BRINGUP-MATRIX":["0017","0019","0020","0022","0047","0139","0140","0144","0238","0275","0276","0283","0627"],
};
export function applicableDraftFacts<T extends {id:string}>(type:string, facts:T[]) {
  const selected=functionalScope[type];
  return selected ? facts.filter(f=>f.id==="AIS140-A3-TRAILER-ID" || selected.some(code=>f.id==="INT-"+code)) : facts;
}

export function refinementInput(draft?: VaultDraftSnapshot) {
  const baseline = draft?.requirementBaseline;
  const type = draft?.templateType;
  if (!draft || !baseline || baseline.revision !== 1 || draft.releaseStatus !== "Unissued" ||
      !type || !Object.hasOwn(guidance,type)) return;
  if (!pilots.some(pilot => pilot.sheet === baseline.sheetId && pilot.version === baseline.version &&
    pilot.project === baseline.projectRecordId && pilot.project === draft.projectRecordId)) return;
  const guide = guidance[type as keyof typeof guidance];
  const variant = baseline.sheetId==="a3d81305-e1e0-4b96-bc6e-83d3c588e240";
  if (baseline.sheetId === trial.sheet || variant) {
    const size=variant ? 17 : 18;
    if (baseline.sourceRecordId !== (variant?"7a8f2dfa-b6c1-462b-b0f3-d6aae8248835":"8a28f664-eca2-4a5e-bcae-93166550fcf4") || baseline.scope !== "Client") return;
    const ledgers = draft.sections.filter(s=>s.title==="Locked targets / AI off");
    if (ledgers.length!==1 || ledgers[0]?.rows.length!==size) return;
    const facts = ledgers[0].rows.flatMap(([field,value])=>{
      const match=/^(INT-\d{4}|AIS140-A3-TRAILER-ID) - (.+)$/.exec(field||"");
      return match && value?.trim() ? [{id:match[1]!,label:match[2]!,value}] : [];
    });
    if(new Set(facts.map(f=>f.id)).size!==size) return;
    return {type,guide,ledger:facts,facts:applicableDraftFacts(type,facts),baseline,controlledLedger:true,variant};
  }
  if (!(type === "TECH-PRS" || type === "DVP-PLAN" || type === "ARCH")) return;
  const section = draft.sections.find(item => guide.sections.includes(item.title));
  const matrix = section?.title.startsWith("Requirement-to-test planning matrix");
  const facts = (section?.rows ?? []).flatMap(([field, value]) => {
    if (!field || !value || /^(not applicable|excluded|blocked|pending)/i.test(value)) return [];
    if (matrix) {
      const approved = /^Target: Approved · (.+?)(?:\nOwner:| · Method \/ sample \/ configuration:|$)/s.exec(value);
      if (!approved) return [];
      field = field.replace(/^A3-[A-Z]+-\d+ · /, "");
      value = approved[1]!;
    }
    // Earlier SARs stored the generated sheet key before the project-specific ID.
    field = field.replace(/^Custom_[a-f0-9-]{36} · (?=AIS140-A3-TRAILER-ID · )/i, "");
    const [id, label] = field.split(" · ");
    if (!id || !label || !/^(INT-\d{4}|AIS140-A3-TRAILER-ID)$/.test(id)) return [];
    return [{ id, label, value: value.split(". Source note:")[0]!.replace(/^(Approved|Applicable) · /, "").trim() }];
  });
  const unique = new Map<string, typeof facts[number]>();
  for (const fact of facts) {
    const other = unique.get(fact.id);
    if (other && (!matrix || other.value !== fact.value || other.label !== fact.label)) return;
    unique.set(fact.id, fact);
  }
  if (!unique.size) return;
  return { type, guide, facts: [...unique.values()], baseline };
}

export const proposalSchema = z.array(z.object({
  heading: z.string().trim().min(3).max(95),
  text: z.string().trim().min(15).max(1100),
  ids: z.array(z.string()).min(1),
})).min(1).max(32);

export function checkProposal(raw: unknown, facts: {id:string;value:string;label:string}[], type?:string) {
  const sections = proposalSchema.parse(raw);
  const cited = new Set<string>();
  for (const section of sections) {
    if (!facts.some(f=>f.id==="INT-0627" || /\bSOS\b|panic button/i.test(f.label+" "+f.value)) &&
        /\bSOS\b|panic button|emergency burst/i.test(section.heading+" "+section.text))
      throw Error("Emergency input is outside the selected scope.");
    const sources = facts.filter(fact => section.ids.includes(fact.id));
    if (sources.length !== section.ids.length) throw Error("Unknown or duplicate requirement reference.");
    const original = sources.map(f => f.value + " " + f.label).join(" ");
    const output = section.heading + " " + section.text;
    if(type==="DVP-PLAN") {
      const expected=section.text.match(/(?:^|\n)Expected — ([^\n]+)/)?.[1] ?? "";
      if(!/^Stimulus — [\s\S]+\nExpected — [\s\S]+\nEvidence — [\s\S]+$/.test(section.text))
        throw Error("Each DVP case needs separate stimulus, expected target and evidence fields.");
      if(/\b(?:confirmed|verified|passed|achieved|certified|compliant)\b/i.test(expected))
        throw Error("An expected DVP field cannot report a completed result or approval.");
      if(/\bread[- ]only access\b/i.test(section.text) && !sources.some(f=>/\b(?:access|permission|read[- ]only|endpoint)\b/i.test(f.label+" "+f.value)))
        throw Error("Read-only access is outside this requirement. Use a source-grounded DVP method.");
      const source=sources[0];
      if(source) {
        const expectedTokens=engineeringNumbers(source.value,true).filter(token=>/[a-zA-ZΩµ%:]/.test(token));
        if(expectedTokens.some(token=>!engineeringNumbers(expected,true).includes(token)))
          throw Error("Repeat the exact locked numeric target in Expected; do not replace it with a generic review status.");
        if(/^(?:INT-0017|INT-0018|INT-0019)$/.test(source.id) && /^Yes$/i.test(source.value.trim()) && (!/\bscope\b/i.test(expected) || !/\b(?:record|trace|listed|linked|includes?|identifies?)\b/i.test(expected)))
          throw Error("For a scope flag, Expected must identify a traceable scope record, not a generic pending review.");
        if(source.id==="INT-0047" && (!/\bnominal\b/i.test(expected) || !/\b(?:range|limits?)\b/i.test(expected)))
          throw Error("Nominal supply is not an operating range. Keep safe input limits open in Expected.");
        if(source.id==="INT-0238" && !(/\b(?:tolerance|acceptance criteria)\b[^.]*\b(?:open|not specified|unapproved|undefined)\b|\b(?:open|not specified|unapproved|undefined)\b[^.]*\b(?:tolerance|acceptance criteria)\b/i.test(expected)))
          throw Error("Keep the unprovided reporting tolerance or acceptance criteria open for QA.");
        if(source.id==="INT-0627" && !/\btiming\b[^.]*\b(?:open|review|unresolved|not specified)\b/i.test(expected))
          throw Error("Keep SOS timing open for QA; no acceptance target is supplied.");
        if(source.id==="AIS140-A3-TRAILER-ID" && (!/\b5 minutes\b/i.test(expected) || !/configured intervals? or on request/i.test(expected)))
          throw Error("Keep 5-minute tag read/store separate from configured or on-request forwarding.");
        if(source.id==="INT-0283" && !/\bIP54\b/i.test(expected))
          throw Error("Repeat IP54 only as the specified target in Expected.");
      }
    }
    if(/\b(?:guarantees?|guaranteed|ensures?|achieves?|meets?|provides?|delivers?|certified(?: to| for)?)\s+(?:an? |the |full |required |target |rated )*IP\d{2}\b|\bIP\d{2}\s+(?:protection |rating )?(?:is )?(?:guaranteed|achieved|certified|assured)\b/i.test(output))
      throw Error("Ingress protection is a target only. Remove unsupported qualification claims.");
    if (sources.some(f=>f.id==="AIS140-A3-TRAILER-ID" && /\bpassive\b/i.test(f.value)) &&
        /\btag(?:,?\s+(?:that|which))?\s+(?:reads\b|(?:shall|must|will|can)\s+read\b)/i.test(section.text))
      throw Error("Check trailer identification. The tracker reads the passive tag. Correct the reader before saving.");
    assertPartSelectionClaims(type,output);
    if (/^Stimulus —/.test(section.text)) {
      if (/credentials?|passwords?|tokens?|private keys?|secrets?/i.test(section.text.split("Evidence —").at(-1) ?? ""))
        throw Error("Evidence must exclude credentials. Regenerate the test plan.");
      if (/government/i.test(section.heading) && /read[- ]only|https|fleet app/i.test(section.text))
        throw Error("Fleet App constraints were applied to the server. Regenerate the test plan.");
    }
    assertPlanningClaims(output,sources);
    const allowed = new Set(engineeringNumbers(original));
    const withoutCitations = output.replace(/\b(?:INT-\d{4}|AIS140-A3-TRAILER-ID)\b/g, id => {
      if (!section.ids.includes(id)) throw Error("The paragraph mentions an uncited requirement.");
      return "";
    });
    // AIS-140 is the document's governing standard label, not a test target value.
    const extra = engineeringNumbers(withoutCitations.replace(/\bAIS[\s-]?140(?:\s+Amendment\s+\d+)?\b/gi,"")).find(number => !allowed.has(number));
    if (extra) throw Error("Value " + extra + " is missing from the cited requirements. Regenerate to verify.");
    if (/\b(certified|passed|compliant|released|approved for|validated successfully)\b/i.test(output))
      throw Error("Unverified release or compliance claim. Regenerate to verify.");
    section.ids.forEach(id => cited.add(id));
  }
  if (facts.some(f => !cited.has(f.id))) throw Error("Missing requirement reference.");
  for (const fact of facts) {
    const narrative = sections.filter(section => section.ids.includes(fact.id)).map(section=>section.text).join(" ");
    if(type==="BOM"){
      for(const [standard] of fact.value.matchAll(/\b(?:IS|ISO|IEC|EN|AIS)[ -]\d+(?:-\d+)*(?::\d{4})?\b/g)){
        if(!narrative.includes(standard))throw Error("Preserve the full standard reference "+standard+" for "+fact.id+".");
      }
    }
    assertLockedTargets(fact.value, narrative);
  }
  return sections;
}
