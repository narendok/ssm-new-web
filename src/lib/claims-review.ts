import type { InputSheet } from "./project-inputs";
import { pcbReviewInputs, compareSourceDigests } from "./pcb-review-inputs";

type Reference={name:string;expected:string;observed:string};
const boundaries=new Map([
  ["INT-0022",["Slide 2 · Positioning","Firmware / QA","Confirm constellation, format and accuracy independently."]],
  ["INT-0026",["Slide 2 · Monitoring","Systems / QA","Confirm telemetry, endpoint permissions and delivery behaviour."]],
  ["INT-0047",["Slides 2, 5, 8 · Supply","EHW / QA","Nominal voltage does not establish a supported range. Obtain input limits and test evidence."]],
  ["AIS140-A3-TRAILER-ID",["No detailed timing in presentation text","Firmware / QA","Verify read, storage and delivery timing against the locked requirement."]],
]);
const gates=[
  ["QA / Regulatory","Slide 2 · Compliance","Match the certificate and test report to the selected model and revision before making a claim."],
  ["Mechanical / QA","Slides 3–4 · Enclosure","Match the drawing and variant to dimensional and ingress reports."],
  ["EHW / QA","Slide 5 · Protection and environment","Request test conditions and reports for power, thermal and vibration limits."],
  ["EHW / Firmware","Slides 6–7 · Architecture","Reconcile the diagram and controller specifications with the selected schematic and effective BOM."],
  ["Firmware / EHW","Slide 8 · Interfaces","Match I/O counts and protocol support to the HSI and verified firmware configuration."],
  ["Systems / QA","Slide 8 · Emergency interface","Confirm selected scope, approved behaviour and test record. An image alone cannot establish operation."],
  ["Harness / EHW","Slide 9 · Connector","Confirm cavity orientation and drawing revision against the harness."],
];
export function buildClaimsReview(sheet:InputSheet|undefined,projectId:string,deck:Reference,image:Reference) {
  const basis=pcbReviewInputs(sheet,projectId);
  if(!sheet || !basis || !deck.name || compareSourceDigests(deck.expected,deck.observed)!=="identical")return;
  const visual=!!image.name && compareSourceDigests(image.expected,image.observed)==="identical";
  const selected=sheet.custom_parameters.filter(p=>sheet.parameter_values[p.id]?.required===true);
  const rows=selected.map((p,index)=>{
    const id=p.label.split(" · ")[0]!.trim();
    const [where,owner,action]=boundaries.get(id)??["Unmapped","Systems","Check the controlled specification for this parameter."];
    const value=sheet.parameter_values[p.id]!;
    const ready=!!value.finalValue?.trim()&&!!value.source?.trim();
    return [basis.rows[index]![0]!,ready?value.finalValue!.trim():"Withheld until value and source are recorded",where+" · "+owner+" · "+action];
  });
  return {
    sections:[
      {title:"Source boundaries",rows:[
        ["Project basis","Only selected frozen values are carried forward. Publication and certification require separate evidence.",basis.reference],
        ["Presentation",deck.name,"SHA-256 "+deck.observed],
        ["Emergency interface",visual?image.name:"Image unavailable or changed",visual?"Visual reference only · SHA-256 "+image.observed:"Document Control must verify the original."],
      ]},
      {title:"Selected values and claim limits",rows},
      {title:"Publication checks",rows:gates},
      {title:"Frozen source references",rows:basis.rows.map(([label,,source])=>[label!,source!,basis.reference])},
    ],
    missingFields:[...basis.missing,...(visual?[]:["Document Control · verify image"]),...gates.map(([owner,topic])=>owner+" · "+topic+" — applicability and evidence open"),...rows.map(r=>r[2]!)],
  };
}
