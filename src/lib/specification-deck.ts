import {pcbReviewInputs,compareSourceDigests} from "./pcb-review-inputs";
import type {InputSheet} from "./project-inputs";

type DeckSource={name:string;expected:string;observed:string};
export function buildSpecificationDeck(sheet:InputSheet|undefined,projectId:string,source:DeckSource){
  const basis=pcbReviewInputs(sheet,projectId);
  if(!basis||!sheet||!source.name.trim()||compareSourceDigests(source.expected,source.observed)!=="identical")return;
  const missingFields=[...basis.missing];
  const slide=(title:string,...rows:string[][])=>({title,rows});
  const gate=(owner:string,need:string)=>{
    missingFields.push(owner+" · "+need);
    return ["Evidence needed",need,owner];
  };
  const selected=sheet.custom_parameters.filter(p=>sheet.parameter_values[p.id]?.required===true);
  const brief:string[][]=[],power:string[][]=[],features:string[][]=[];
  selected.forEach((p,i)=>{
    const v=sheet.parameter_values[p.id]!;
    const id=p.label.split(" · ")[0]!.trim();
    const [label,value,cite]=basis.rows[i]!;
    if(!v.finalValue?.trim()||!v.source?.trim()){
      features.push(["Withheld",label!,id+" · Missing value or source"]);return;
    }
    const trace=id+" · "+cite;
    const positive=/^(yes|true|required)$/i.test(value!);
    if(id==="INT-0047")power.push([id+" · Nominal supply","The specified nominal input is "+value+". This does not establish an operating range.",trace]);
    else if(positive && id==="INT-0022")brief.push([id+" · Positioning","The tracker must support satellite positioning.",trace+" · "+value]);
    else if(positive && id==="INT-0026")brief.push([id+" · Monitoring","The tracker must support monitoring.",trace+" · "+value]);
    else features.push([label!,value!,trace]);
  });
  return {sections:[
    slide("Technical specification",["AIS140 · project requirements","Internal working draft. No product performance or certification is asserted.",basis.reference],["Outline",source.name,"SHA-256 "+source.observed]),
    slide("Project scope",...brief,gate("QA / Regulatory","Match the model and revision to the certificate and test report before publishing compliance claims.")),
    slide("Device images",gate("Mechanical","Attach approved views of the selected assembly and enclosure.")),
    slide("Mechanical specifications",gate("Mechanical / QA","Link the dimensioned enclosure drawing and ingress test report.")),
    slide("Electrical and environmental specifications",...power,gate("EHW / QA","Supply operating limits, protection, thermal and vibration evidence for the selected revision.")),
    slide("Block diagram",gate("Systems","Link the design decision and released diagram for the selected hardware.")),
    slide("Modules and components",gate("EHW","Reconcile the effective BOM with the schematic. Tentative alternatives cannot establish fitted parts.")),
    slide("Features and interfaces",...features,gate("Firmware / QA","Check interfaces and timing against the HSI, firmware revision and test logs.")),
    slide("Main connector",gate("EHW / Harness","Verify the selected pin map, orientation and harness cut-in against released drawings.")),
    slide("Distribution",["Internal only","Do not distribute as a product datasheet.",basis.reference],gate("Sales / QA","Record technical review and publication approval for this revision."))
  ],missingFields};
}
