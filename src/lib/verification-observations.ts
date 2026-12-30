/** Add proposed observations only. Never infer tolerances or executed results. */
export function proposedObservation(id:string, target:string) {
  const value=target.trim();
  if(id==="INT-0013" && /\bsynthetic\b/i.test(value) && /\btractor\b/i.test(value) && /\btrailer\b/i.test(value)) return {
    action:"Load the tractor and trailer profiles in an isolated model. Replay a paired trip and inspect both identifiers.",
    expected:"The configured variant matches "+value+". Each reported identifier maps to its corresponding input profile.",
    evidence:"Variant configuration, paired input identifiers and correlated output trace.",
  };
  if(id==="INT-0020" && /^yes, simulated receiver only[.] no new fleet app$/i.test(value)) return {
    action:"Route a synthetic tracker message to the isolated receiver. Compare the message identifier at both ends and inspect the destination list.",
    expected:value+". The simulated receiver records the same identifier without a new application or external delivery.",
    evidence:"Route configuration and paired send and receive records.",
  };
  if(id==="INT-0139" && /^cellular packet data$/i.test(value)) return {
    action:"Send a tagged test message through the simulated cellular data path and inspect the receiver log.",
    expected:value+" carries the tagged message. Compare its payload with the receiver copy.",
    evidence:"Transport configuration, tagged payload and corresponding receiver entry.",
  };
  if(id==="INT-0140" && /^LTE, no fallback in simulator$/i.test(value)) return {
    action:"Establish the simulated LTE connection, then disable that bearer and inspect transport selection.",
    expected:value+". No alternative transport is selected during loss of service.",
    evidence:"Simulator bearer settings and timestamped transport selection log before and during loss.",
  };
  if(id==="INT-0141" && /^India$/i.test(value)) return {
    action:"Load the proposed regional profile in the simulator and read back the active region.",
    expected:"The active profile identifies India. This check does not establish regulatory conformity.",
    evidence:"Profile revision and active region readback.",
  };
  if(id==="INT-0144" && /^removable SIM for bench prototype$/i.test(value)) return {
    action:"Inspect the prototype slot with power disconnected. Check fit and removal using a test SIM under the bench procedure.",
    expected:value+". The test SIM can be fitted and removed without rework.",
    evidence:"Prototype revision, slot inspection and fit check record with subscriber identifiers omitted.",
  };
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
