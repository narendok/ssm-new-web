import {masterRequirementDisplayLabel} from "./hardware-requirement-trace";
import {isNarrative} from "./document-section-heading";
import {proposedObservation} from "./verification-observations";

export function editableNarrative(saved:{title:string;paragraphs?:readonly string[]|undefined}|undefined,
 facts:readonly {id:string;label:string;value:string}[],type:string){
  if(saved&&isNarrative(saved.title)){
    if(!saved.paragraphs?.length)throw Error("No saved narrative text.");
    return saved.paragraphs.map(line=>{
      const match=/^(.+?) — ([\s\S]+) \[([^\]]+)\]$/.exec(line);
      if(!match)throw Error("The saved narrative has no editable citation block.");
      return {heading:match[1]!,text:match[2]!,ids:match[3]!.split(",").map(s=>s.trim())};
    });
  }
  return facts.map(f=>{
    const label=masterRequirementDisplayLabel(f.id,f.label.trim()).split(" · ").slice(1).join(" · ")||"Requirement "+f.id;
    const heading=label.length>=3&&label.length<=95?label:"Requirement "+f.id;
    const value=f.value.trim();
    const [target,...notes]=value.split(" · ");
    const nominal=f.id==="INT-0047"&&/^\d+(?:\.\d+)?\s*V$/.test(target!);
    const positive=/^yes$/i.test(target!);
    const subject=f.id==="INT-0022"?"satellite positioning":f.id==="INT-0026"?"vehicle or asset monitoring":undefined;
    const statement=nominal?"The nominal supply voltage is "+target+".":positive&&subject?"The tracker shall support "+subject+".":undefined;
    const requirement=statement?[statement,...notes].join(" "):label+" — "+value.replaceAll(" · ",". ");
    const method=type==="DVP-PLAN" ? proposedObservation(f.id,value) : undefined;
    if(method) return {heading,text:"Stimulus — "+method.action+"\nExpected — "+method.expected+"\nEvidence — "+method.evidence,ids:[f.id]};
    const checks:Record<string,[string,string]>={
      "INT-0022":["Exercise the location function with a documented GNSS input.","Save the input conditions and location output for review."],
      "INT-0026":["Exercise monitoring with a traceable asset event.","Capture the event and corresponding monitoring record."],
      "INT-0047":["Check the nominal supply setting against the test configuration.","Record the setpoint and measured input. Keep operating limits separate."],
      "AIS140-A3-TRAILER-ID":["Present the specified trailer tag and observe the simulated backend.","Capture timestamped reads, stored identifiers and delivery logs."]
    };
    const [stimulus,evidence]=checks[f.id]??["Exercise the selected interface under documented conditions.","Capture the observed response and test setup."];
    const text=type==="DVP-PLAN"?"Stimulus — "+stimulus+"\nExpected — "+requirement+"\nEvidence — "+evidence
      :type==="ARCH"?"Design input — "+requirement:requirement;
    return {heading,text,ids:[f.id]};
  });
}
