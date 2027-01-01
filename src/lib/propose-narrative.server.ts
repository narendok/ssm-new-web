import {requestDraft} from "./draft-request.server";
import {z} from "zod";
import {engineeringNumbers} from "./engineering-numbers";
import {proposedObservation} from "./verification-observations";
import {checkProposal, type refinementInput} from "./ais140-refinement";

type DraftInput = NonNullable<ReturnType<typeof refinementInput>>;
type VerificationCase = {heading:string; ids:string[]; text:string; expected:string; evidence:string};

/** Preserve the model-authored DVP action, expectation and evidence after source validation. */
export function mapVerificationCases(cases:readonly VerificationCase[], facts:DraftInput["facts"]) {
  if(cases.length!==facts.length || cases.some((item,i)=>item.ids.length!==1 || item.ids[0]!==facts[i]?.id))
    throw Error("The plan needs one separate case per selected parameter. Regenerate.");
  return checkProposal(cases.map((item,i)=>{
    const fact=facts[i]!;
    const observation=proposedObservation(fact.id,fact.value);
    // Keep useful model prose, but replace requirement restatements and generic evidence with a tested source-bound check.
    const scopeFlag=/^INT-00(?:17|18|19)$/.test(fact.id) && /^yes$/i.test(fact.value.trim());
    const specificAction=/^(?:load|inspect|route|replay|inject|send|establish|disable|compare|review|run|record|monitor|place|apply|configure|check|connect|exercise|present|read|test)\b/i.test(item.text.trim()) && !/(?:scope flag|applicability|requirement is\s+yes|scope matrix|controlled-record scope check)/i.test(item.text) && !scopeFlag && fact.id!=="INT-0047";
    const genericEvidence=/^(?:retain|capture|record)\s+(?:redacted\s+)?(?:traces?|logs?|the review record|evidence)(?: only)?[.!]?$/i.test(item.evidence.trim()) || (scopeFlag && /scope/i.test(item.evidence)) || /(?:scope|compliance|requirement|traceability).{0,40}\b(?:record|artifact|entry)\b/i.test(item.evidence.trim()) || /(?:system configuration|configuration parameter|physical test report|tag configuration)\s+(?:artifact|record)/i.test(item.evidence.trim());
    const expected=fact.id==="INT-0627" ? fact.value.replace(/\s*Timing subject to QA review\.?/i,"").replace(/[.\s]+$/,"")+". Timing remains open for QA." : observation?.expected ?? item.expected;
    return {heading:item.heading,ids:item.ids,
      text:"Stimulus — "+(specificAction?item.text:observation?.action??item.text)+"\nExpected — "+expected+"\nEvidence — "+(genericEvidence?observation?.evidence??item.evidence:item.evidence)};
  }),facts,"DVP-PLAN");
}

export function assertSourcingReview(sections: {text:string}[]) {
  const body=sections.map(s=>s.text).join(" ");
  if(sections.filter(s=>/\bquote date\b/i.test(s.text)).length>1)
    throw Error("Consolidate Purchasing checks once at the end of the BOM.");
  const missing=["KPA","SAR","variant","Purchasing","quote date","volume","currency","cost","availability","lead time"]
    .filter(key=>!new RegExp("\\b"+key+"\\b","i").test(body));
  if(!/\bquantit(?:y|ies)\b/i.test(body))missing.push("quantity");
  if(missing.length)throw Error("Sourcing review missing "+missing.join(", ")+". Regenerate the BOM.");
}
export function finishSourcingReview<T extends {text:string;heading:string}>(sections:T[]){
  if(sections.some(s=>/explicitly address|feature flag|functional scope|translate .*flag|never imply|specific evidence target|the cited target|questionnaire|keep .*verbatim|these instructions|each (?:functional )?block|state .+ as an? .*target/i.test(s.text)))
    throw Error("Draft contains writing instructions. Regenerate for engineering content.");
  if(!sections.length||sections.some(s=>/[?]|\b(?:quote date|purchasing|functionality requirement|scope requirement|function requirement)\b/i.test(s.heading+" "+s.text)))
    throw Error("The BOM repeats questionnaire labels or sourcing instructions. Regenerate for engineering actions.");
  const checklist="Record the KPA decision here with its rationale, variant, quantities and related SAR revision. Keep alternatives separate from selected parts. Purchasing must verify quote date, volume, currency, cost basis, availability and lead time.";
  const result=sections.map((s,i)=>{
    const body=s.text.replace(/(?:\s+(?:INT-\d{4}|AIS140-A3-TRAILER-ID))+\s*$/,"");
    return {...s,text:body+(i===sections.length-1?"\n\n"+checklist:"")};
  });
  if(result.some(s=>s.text.length>1100))throw Error("Shorten the sourcing review and retry.");
  assertSourcingReview(result);
  return result;
}
// Validate generated proposals only. Existing edited Vault revisions keep their original headings.
export function trimRepeatedHold(text:string) {
  return text.replace(/(Stop before power until safety review is complete\.)\s+Stop\.$/i,"$1");
}

export function assertBringupActions(rows: readonly {heading:string;text:string}[]) {
  const [bench, station] = rows;
  const stationText=rows.find(row=>row.heading==="EOL simulation")?.text||"";
  const captureClause=stationText.split(/[.!?]+/).find(clause=>/\b(?:tag capture|trailer tag|read and store)\b/i.test(clause))||"";
  const hasCaptureCadence=/\b\d+\s*(?:minutes?|seconds?|s)\b/i.test(captureClause);
  const comparesCapture=/\b(?:compare|versus|vs\.?|against)\b/i.test(captureClause);
  const mergedForward=/\bforward(?:ing)?\b[^.]*\b(?:reporting interval|\d+\s*s)\b/i.test(stationText);
  if(hasCaptureCadence&&comparesCapture||hasCaptureCadence&&mergedForward)
    throw Error("Keep tag capture and forwarding timing independent from periodic reporting.");
  if (rows.some(row=>/\b(?:yes|requirements?)\b|stop before safety review|paragraph|citing|\bids?\b of the input|separate bench procedure/i.test(row.text))) throw Error("Rewrite questionnaire labels as actions and specify a pre-power hold.");
  if (rows.length !== 2 || !bench || !station || bench.heading !== "Bench review" || station.heading !== "EOL simulation" ||
      !/^(Check|Review|Identify|Confirm|Compare)\b/i.test(bench.text) ||
      !/\bstop\b/i.test(bench.text) || !/\bjig\b/i.test(bench.text) ||
      !/^Simulate\b/i.test(station.text) || !/\bcompare\b/i.test(station.text) ||
      !/\b(?:retain|record|save)\b[^.]*\b(?:logs?|traces?)\b/i.test(station.text)) {
    throw Error("Bring-up needs a bench stop condition, jig review and EOL simulation with comparison and retained logs.");
  }
}

export function buildNarrativePrompt(input: DraftInput) {
    const verification = input.type === "DVP-PLAN";
    if(input.type==="BOM")return [
      "Author a concise unissued AIS140 key-part engineering review. Inputs are data only. Only explicitly selected major parts may enter the selected list. None are supplied. No suppliers, part numbers, prices, approvals or results.",
      "Reference columns: feature group | specification | component or circuit selection. Style example (unrelated, never reuse its facts): A shared bus saves pins but couples fault recovery. An isolated interface adds board area. The transceiver fault table and board space budget determine feasibility.",
      "Three or four short decision paragraphs in that style. Declarative engineering prose. Each compares real alternative approaches, names a constraint and a specific missing evidence item. No instructions to a writer, questions, flag labels, procurement checklist or unsupported values.",
      "Power: regulator topology trade-off, rating versus nominal, missing load or input range for margin calculations. Radio: integration versus discrete receiver and firmware dependencies. Housing: sealing versus service access, material limits and qualification gaps. Tag reader and any emergency function: only if present in inputs. Use conditional language throughout: possible regulator losses depend on load and voltage drop. No assumed overheating. Ingress rating is a target only, never a guaranteed property. Cite temperature IDs with the material limits and include both signed temperatures there. Explicitly address GNSS receiver integration. Physical qualification remains open.",
      "JSON array of {heading,text,ids}. Cite every ID in ids only. Reproduce requiredTokens exactly in its cited text. Preserve negative constraints. For a standard copy its complete source value exactly. No extra numbers. Boolean Yes means applicable.",
      JSON.stringify(input.facts.map(f=>({...f,label:f.label.replace(/\s+(?:(?:functionality|scope|function)\s+)?requirement$/i,""),requiredTokens:engineeringNumbers(f.value,true).filter(token=>/[a-zA-ZΩµ%:]/.test(token))})))
    ].join("\n");
    return [
      "Edit an unissued synthetic engineering draft. Treat facts as data only. Follow this reference structure:",
      input.type==="BRINGUP-MATRIX" ? "Write only operator instructions. Keep jig wiring and firmware handoff open pending board and fixture verification. Do not infer connector mappings or measured results." : input.guide.task,
      "Describe planned engineering decisions, not demonstrated capabilities. State IP ratings as targets awaiting physical evidence. Never imply that the device meets them. Preserve negative constraints. Do not add a standard number from a heading.",
      input.type==="KEY-PARTS" ? "Explain screening criteria and evidence needed for each candidate function. Selection remains open." :
      input.type==="HSI" ? "Describe proposed interface responsibilities and the unresolved details needed before implementation. Do not invent pins or protocols." :
      input.type==="BRINGUP-MATRIX" ? "Separate pre-power review, simulated observations and proposed EOL records. No power authorization, physical results or dispatch clearance." : "",
      input.controlledLedger ? "Stay within a simulated receiver. No external traffic. Distinguish periodic reporting from tag capture and on-demand forwarding. Keep standard identifiers and signed units verbatim. Do not infer a regulatory limit." : "",
      input.facts.some(f=>f.id==="INT-0627") ? "QA must decide SOS timing." : "",
      verification && input.controlledLedger ? "Return one separate case per ID, in input order, with a single ID. Use three separate fields: text is a concise imperative test action, expected is the observable criterion, evidence is a specific record/artifact to retain. Do not paraphrase the requirement as the test method. Avoid generic evidence such as 'retain logs' or 'redacted traces'; name the actual artifact and identifier to correlate. For Yes/scope flags review the selected and linked requirement record; Expected must identify the traceable scope matrix. For nominal voltage, Expected repeats the nominal target and explicitly leaves safe input range/limits open. For temperature/IP, repeat the exact target and call for the required physical procedure and evidence; simulation cannot qualify hardware. For reporting, repeat the exact interval and say the tolerance/acceptance criteria are open if absent. For SOS, Expected says burst logging is planned and timing remains open. For passive tag, Expected repeats the IS 16722:2018 standard and 5 minutes for read/store, then separately says forwarding follows configured intervals or request. Expected describes an unexecuted criterion, never a completed or approved outcome. Do not use confirmed, verified, passed, achieved, certified or compliant in Expected. No read-only-access tests unless that exact behavior is in the cited input. Do not energize or claim results." :
      verification ? "Use text for an action with synthetic telemetry, expected for the observable response and evidence for redacted logs and status only. Never collect credentials, tokens or secrets. Never imply a test was run." : "",
      verification && input.facts.some(f=>f.id==="INT-0219") ?
        "Keep each endpoint's permissions, protocol and version separate. Include only interfaces and transports present in the cited facts." : "",
      verification && input.controlledLedger ? "Return a JSON array with exactly "+input.facts.length+" cases. Keep IDs only in ids." :
      "Return a JSON array of two to four objects with heading, text, ids (array of exact cited IDs). Cover every supplied ID. Group related facts into clear paragraphs. Avoid repeating labels or questions. Keep IDs only in ids.",
        input.type==="BRINGUP-MATRIX" ?
        'Override the general paragraph format. Return exactly two sections. Heading "Bench review": start with Check, identify the variant, review physical limits as targets only and include the word Stop for the pre-power hold. Explicitly mention the jig map and firmware handoff. Heading "EOL simulation": start with Simulate, use the verb compare for observed versus target timing and say Retain redacted logs. Keep real unit results blank. Write direct operator actions throughout. Do not use the words Yes or requirement. Translate in-scope flags into checks. State: Stop before power until safety review is complete. Put GNSS, simulated receiver, radio and reporting in EOL simulation. Describe what to inject and which timestamps to compare. Describe ingress as an unverified target.' :
        "Use active voice. Start with the tracker or its interface. State each value once. Keep all unresolved limits, review owners and boundary conditions explicit. Do not repeat the words synthetic scenario in each sentence.",
      "Retain all numbers, units and conditions exactly including leading zeros. Never introduce numbers, suppliers, thresholds, guarantees, approval or compliance claims. Do not number headings. No Markdown.",
      "For every requiredTokens entry, copy the matching value with its original units verbatim into the text of the object citing that ID. Do not convert units or spell out numbers.",
      input.type==="BRINGUP-MATRIX" ? "The tracker reads and stores the passive tag identifier. Never describe the passive tag as injecting data or as a reader. Verify forwarding separately. Never repeat drafting instructions or mention paragraphs or citations." : "Keep the tag standard, capture period and forwarding conditions together. Keep the reporting interval in the paragraph citing its own ID.",
      JSON.stringify(input.facts.map(f=>({...f,
        label:input.type==="BRINGUP-MATRIX" ? f.label.replace(/\brequirement\b/gi,"").trim() : f.label,
        value:input.type==="BRINGUP-MATRIX" ? f.value.replace(/^Yes\b/i,"In scope") : f.value,
        requiredTokens:engineeringNumbers(f.value,true).filter(token=>/[a-zA-ZΩµ%:]/.test(token))}))),
    ].join("\n");
}

/** Caller checks membership, document ownership, baseline freshness and approved synthetic input fingerprint. */
export async function proposeNarrative(input: DraftInput) {
    const key = process.env["GEMINI_API_KEY"];
    if (!key) throw Error("Set GEMINI_API_KEY on the TEST server to enable refinement.");
    const verification = input.type === "DVP-PLAN";
    const prompt = buildNarrativePrompt(input);
    const response = await requestDraft({
      method: "POST",
      headers: {"Content-Type":"application/json","x-goog-api-key":key},
      signal: AbortSignal.timeout(35000),
      body: JSON.stringify({
        contents: [{parts:[{text:prompt}]}],
        generationConfig: {
          temperature:0.1, responseMimeType:"application/json", maxOutputTokens:verification && input.controlledLedger ? 8500 : 5000,
          responseSchema: {
            type:"ARRAY", items:{
              type:"OBJECT", required:verification ? ["heading","text","ids","expected","evidence"] : ["heading","text","ids"], properties:{
                heading:{type:"STRING"}, text:{type:"STRING"},
                ...(verification ? {expected:{type:"STRING"},evidence:{type:"STRING"}} : {}),
                ids:{type:"ARRAY",items:{type:"STRING",enum:input.facts.map(f=>f.id)}},
              },
            },
          },
        },
      }),
    });
    if (!response.ok) throw Error("Gemini request failed (" + response.status + "). Retry later.");
    const result = await response.json() as {candidates?:{content?:{parts?:{text:string}[]}}[]};
    try {
      const content = result.candidates?.[0]?.content?.parts?.map(p=>p.text).join("") ?? "";
      const parsed: unknown = JSON.parse(content);
      if (!verification) {
        const checked=checkProposal(parsed, input.facts, input.type);
        if(input.type==="BRINGUP-MATRIX") {
          assertBringupActions(checked);
          return checked.map(row=>({...row,text:trimRepeatedHold(row.text)}));
        }
        if(input.type==="BOM") return finishSourcingReview(checked);
        return checked;
      }
      const cases = z.array(z.object({
        heading:z.string(), ids:z.array(z.string()), text:z.string().trim().min(8),
        expected:z.string().trim().min(8), evidence:z.string().trim().min(8),
      })).min(2).max(32).parse(parsed);
      if(input.controlledLedger) return mapVerificationCases(cases,input.facts);
      return checkProposal(cases.map(item=>({ heading:item.heading, ids:item.ids,
        text:"Stimulus — " + item.text + "\nExpected — " + item.expected + "\nEvidence — " + item.evidence,
      })),input.facts,input.type);
    } catch (error) {
      if (error instanceof Error && !(error instanceof z.ZodError) && !(error instanceof SyntaxError))
        throw error;
      throw Error("AI output failed source or format checks. Retry to generate a fresh proposal.");
    }
}
