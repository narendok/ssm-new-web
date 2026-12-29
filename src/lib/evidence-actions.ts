type Rule=[RegExp,string,string];
const rules:Rule[]=[
 [/^Sponsor authorization$/i,"Project sponsor","Link the sponsor’s dated decision to the exact charter revision. A planning handoff does not authorize kickoff."],
 [/^Formal kickoff record$/i,"HR","Attach dated kickoff minutes with attendees, decisions, action owners and the charter reference."],
 [/^Confirmed lead times and committed dates$/i,"Purchasing / Sales","Link dated supplier lead times and the agreed schedule. Keep estimates separate from committed dates."],
 [/analog input scaling/i,"EHW / FW","Link ADC channel, input, divider values and Vref to the scaling equation and worst-case tolerance."],
 [/DFMEA fail-safe/i,"EHW / FW / QA","Cite the DFMEA item and record boot, brownout and fault states for each output."],
 [/programming and debug|programming debug/i,"EHW / FW","Check header pins, debug interface, boot straps and jumpers for the assembly revision."],
 [/communication matrix|command protocol|protocol definitions/i,"FW / EHW","Link bus instance, transceiver, rate, termination, addresses and message definitions to the interface revision."],
 [/indicator behaviour/i,"EHW / FW","Record the indicator ID, colour, function and reviewed timing against the assembly revision."],
 [/rail enable|power good|startup sequence|reset release|shutdown sequence/i,"EHW / FW","Match the power sequence and control pins to the schematic and capture timing traces."],
 [/watchdog/i,"EHW / FW","Link the watchdog configuration, service interval and recovery traces."],
 [/current budget|wake sources|wake latency/i,"EHW / FW","Link the power-state table and attach current and wake measurements for the specified mode."],
 [/timing constraints/i,"FW / EHW","Cite the timing diagram and capture the relevant edge-to-edge interval."],
 [/interface owners/i,"EHW","Identify the responsible hardware and firmware reviewers in the HSI."],
 [/test mode/i,"FW / QA","Record the build, entry and exit steps and expected response for the test mode."],
 [/firmware checksum|firmware original/i,"FW","Attach the exact binary and reconcile its checksum with the build manifest."],
 [/fixture wiring|fixture revision|jig revision|station revision/i,"Manufacturing / EHW","Match the fixture drawing, station configuration and wiring revision to the unit under test."],
 [/selected PCB|exact selected board|hardware revision/i,"EHW","Identify the assembly revision and link its schematic, layout and BOM with revision IDs."],
 [/reuse .*modification|new-design decision/i,"Systems / EHW","Record the reuse decision with the candidate revision, interface differences and compatibility review."],
 [/firmware binary.*RFID/i,"FW / EHW","Link the firmware build and checksum to the selected reader and reviewed interface drawing."],
 [/firmware build|firmware revision/i,"FW","Identify the source revision, build ID and binary checksum in the firmware manifest."],
 [/trailer RFID reader|cellular, RFID/i,"EHW / FW","Select the module and link the HSI, protocol revision and connector map."],
 [/external backend|fleet app interface/i,"Software / FW","Link the API contract, permitted operations and test environment. Exclude credentials."],
 [/released BOM|approved BOM|PCB revision, BOM/i,"EHW / Purchasing","Reconcile fitted parts and alternates with the schematic, placement export and harness revision. Keep candidate parts tentative."],
 [/vehicle applicability|notification basis/i,"Sales / QA","Record the vehicle variant and applicable notification with its revision and scope."],
 [/approved standards|safety classification/i,"Systems / QA","Document the applicable standard clauses and obtain the project classification decision."],
 [/operating range|transient limits/i,"EHW / QA","Use the supply specification and transient test plan. Nominal voltage alone establishes no operating range."],
 [/power-tree|backup-energy|power budget/i,"EHW","Attach the rail diagram, load cases and worst-case current and backup calculations."],
 [/controller, memory|mcu |memory configuration|storage interface/i,"EHW / FW","Check the exact device datasheet and annotated schematic against the HSI."],
 [/safe-state|diagnostics|degradation criteria/i,"Systems / FW / QA","Document fault responses and trace them to verification cases and acceptance criteria."],
 [/connector|harness|pin map|pogo|pinout|signal direction/i,"EHW","Match the connector drawing and harness revision to the netlist and pin orientation."],
 [/qualification.*verification results/i,"QA","Link the component qualification report and recorded disposition for each selected revision."],
 [/component qualification|current supplier/i,"Purchasing / QA","Attach dated supplier evidence, qualification records and lifecycle status for exact part numbers."],
 [/thermal|derating|environmental and mechanical/i,"Mechanical / EHW / QA","Link the enclosure drawing, environmental limits and thermal assessment to the selected assembly."],
 [/EMC|ESD/i,"EHW / QA","Confirm the applicable limits, test setup and acceptance criteria against the controlled standard."],
 [/planned test method|DVP&R|sample\/configuration/i,"QA","Record the method, sample configuration and measurable acceptance criteria in the DVP. Keep execution results separate."],
 [/marking|manufacturing traceability/i,"Manufacturing / QA","Link the marking drawing and serial-number traceability procedure."],
 [/technical review|release authorization/i,"Document Control","Request technical review and retain the decision before release."],
 [/calibration|instrument list/i,"QA","Link the instrument register and current calibration records."],
 [/test run|serial number|operator|test date/i,"Manufacturing","Link the execution record for the exact unit, fixture and run."],
 [/waveform|measurement|test log/i,"QA","Attach the measured artifact and identify the unit, test step and run."],
];
const teams=/^(?:QA|EHW|FW|Firmware|Sales|Systems|Engineering|Manufacturing|Purchasing|Mechanical|Software|Document Control|Harness|Regulatory|Power design|EMF|Hardware)(?:\s*\/\s*(?:QA|EHW|FW|Firmware|Sales|Systems|Engineering|Manufacturing|Purchasing|Mechanical|Software|Document Control|Harness|Regulatory|Power design|EMF|Hardware))*$/i;

export function evidenceItem(raw:string){
  const [field,route]=raw.split(" · Review with ");
  const [prefix,...rest]=field!.split(" · ");
  const explicit=rest.length>0 && teams.test(prefix!);
  const label=explicit?rest.join(" · "):field!;
  const rule=rules.find(([pattern])=>pattern.test(label));
  const owner=route||(explicit?prefix:rule?.[1])||"Unassigned";
  const action=rule?.[2]??(explicit?"Record the supporting revision and decision.":"Identify the responsible reviewer and attach the applicable source record.");
  const reviewers=owner.split(/\s*\/\s*/).map(s=>s==="Firmware"?"FW":s==="Hardware"?"EHW":s);
  return {raw,label:label.replace(/^12 V \/ 24 V operating range/,"Supply operating range"),owner,reviewers,action};
}
export function matchEvidence(item:ReturnType<typeof evidenceItem>,team:string,search:string){
  return (!team||item.reviewers.includes(team))&&[item.label,item.action,item.owner].join(" ").toLowerCase().includes(search.trim().toLowerCase());
}
