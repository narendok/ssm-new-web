import type { InputSheet } from "./project-inputs";
import { pcbReviewInputs, compareSourceDigests } from "./pcb-review-inputs";

const history = [
  ["3.1-01","VER-01","Watchdog","EHW / Firmware / QA","Map service and reset paths. Capture timeout, restart and recovery logs."],
  ["3.1-02","VER-02","Auxiliary supply","Power design / QA","Review removal and restoration traces for rail continuity and recovery."],
  ["3.3-01","VER-03","Main supply sense","EHW / Firmware","Trace the reference inversion through the selected schematic and firmware truth table."],
  ["3.3-02","VER-04","Reverse input","Harness / EHW / QA","Confirm connector orientation and record both input states against the applicable harness."],
  ["3.3.5-01","VER-05","Filter substitution","EHW / EMC / QA","Reconcile fitted filter, released BOM and placement export. Link ripple and EMC review."],
] as const;

export function buildChangeReview(sheet: InputSheet | undefined, projectId: string,
  source:{file:string;expected:string;observed:string;reference:string}) {
  const basis=pcbReviewInputs(sheet,projectId);
  if (!basis || !source.reference.trim() || !source.file.trim() ||
      compareSourceDigests(source.expected,source.observed)!=="identical") return;
  const holds=[
    ["Engineering","Confirm applicability","Identify the change request, affected PCB assembly, schematic revision and controlled BOM."],
    ["Document Control","Reconcile supporting references","Confirm the HSI, connector drawing and EOL workbook revisions before using any limits."],
    ["Manufacturing / QA","Determine effectivity","Identify affected lots, serial ranges, work in progress and cut-in record."],
    ["Change owner","Record disposition","Obtain named reviewer decisions and evidence before issuing any project change notice."],
  ];
  return {
    sections:[
      {title:"Change review basis",rows:[
        ["Historical reference",source.reference,source.file],
        ["Inspected copy","Reference draft only","SHA-256 "+source.observed],
        ["Project applicability","Undecided. No project change, test result or authorization is recorded by this review.",basis.reference],
        ["Excluded revision","V3.2 was discarded in the reference history. Do not assign build effectivity.","Reference change 3.2"],
      ]},
      {title:"Selected requirements",rows:basis.rows},
      {title:"Reference changes and verification",rows:history.map(([id,check,title,owner,action])=>[owner,id+" · "+title,check+" · "+action])},
      {title:"Change review gates",rows:holds},
    ],
    missingFields:[...basis.missing,...holds.map(([owner,step])=>owner+" · "+step),
      ...history.map(([id,check,title,owner])=>owner+" · "+id+" / "+check+" · "+title+" — document applicability or exclusion and supporting evidence")],
  };
}
