/** Add proposed observations only. Never infer tolerances or executed results. */
export function proposedObservation(id:string, target:string) {
  const scope:Record<string,string>={
    "INT-0017":"electrical and electronic functions",
    "INT-0018":"mechanical and enclosure design",
    "INT-0019":"embedded firmware",
  };
  if(scope[id] && /^(yes|no)$/i.test(target.trim())) return {
    action:"Inspect the scope matrix and department allocations for "+scope[id]+".",
    expected:"The scope matrix "+(/^yes$/i.test(target.trim())?"includes ":"excludes ")+scope[id]+". Flag conflicting assignments for review.",
    evidence:"Scope matrix revision and linked allocation rows.",
  };
  if(id==="INT-0283" && /^IP\d{2}$/i.test(target.trim())) return {
    action:"Review the enclosure drawing and proposed ingress test procedure, including connector and seal configuration.",
    expected:"Both specify "+target.trim()+". A document check cannot establish ingress performance.",
    evidence:"Drawing revision and proposed ingress test configuration. Physical test evidence remains outstanding.",
  };
  if ((id==="INT-0275" || id==="INT-0276") && /^[+−-]?\d+(?:\.\d+)?\s*°C$/.test(target.trim())) {
    const boundary=id==="INT-0275"?"minimum":"maximum";
    return {
      action:"Review the proposed chamber procedure for the "+boundary+" operating temperature. Check how the procedure monitors device operation at the boundary.",
      expected:"The procedure specifies "+target.trim()+" as the "+boundary+" operating temperature. QA must confirm dwell time, tolerance and acceptance criteria before testing.",
      evidence:"Procedure revision, boundary setting and proposed functional checks. Chamber results remain outstanding.",
    };
  }
  if(id==="INT-0238" && /^\d+(?:\.\d+)?\s*s$/.test(target.trim())) return {
    action:"Run periodic reporting against an isolated receiver. Record arrival timestamps for consecutive messages.",
    expected:"Compare successive intervals with "+target.trim()+". Leave the verdict open until QA sets the observation window and tolerance.",
    evidence:"Timestamp trace, interval calculations and receiver configuration.",
  };
  if(id==="AIS140-A3-TRAILER-ID" && /read and store every/i.test(target) && /on request/i.test(target)) return {
    action:"Replay a passive tag in the simulator across successive capture periods. Request the stored identity between scheduled forwards.",
    expected:target+" Compare storage timestamps independently of delivery timestamps.",
    evidence:"Tag input, storage trace, request and scheduled delivery records.",
  };
  if(id==="INT-0627" && /simulat/i.test(target) && /burst/i.test(target)) return {
    action:"Inject a simulated SOS event into the isolated tracker model. Observe the event and local burst trace.",
    expected:target+" Do not assign a timing verdict without QA criteria.",
    evidence:"Stimulus record and timestamped event and burst logs.",
  };
  if(id==="INT-0047") return {
    action:"Review the supply schematic and intended bench configuration. Hold power until limits and protection are reviewed.",
    expected:"The nominal supply is "+target+". Operating limits cannot be inferred from this value.",
    evidence:"Marked supply input and test configuration revision.",
  };
  if(id==="INT-0022" && /^yes$/i.test(target)) return {
    action:"Replay a synthetic GNSS fix and compare the tracker output to the injected coordinates.",
    expected:"A location record corresponds to the injected fix. Accuracy acceptance needs a separate limit.",
    evidence:"Input coordinates and timestamped position output.",
  };
  if(id==="INT-0026" && /^yes$/i.test(target)) return {
    action:"Inject a simulated change in asset state and inspect the monitoring output.",
    expected:"The output identifies the same asset and reflects the injected change.",
    evidence:"Paired input and output records.",
  };
  return undefined;
}
