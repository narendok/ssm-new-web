import { pcbReviewInputs, compareSourceDigests } from "./pcb-review-inputs";
import type { InputSheet } from "./project-inputs";

const lessons = [
  ["LL-001","EHW / Firmware / QA","Watchdog recovery","Does the chosen board use a watchdog? Define the response to lost service and recovery to a safe state.","Reviewed test case, reset trace and recovery disposition"],
  ["LL-002","Power design / QA","Supply changeover","Confirm whether auxiliary supply switching applies. Cover loss and restoration separately.","Approved transition profile, rail traces and recovery review"],
  ["LL-003","EHW / Firmware / QA","Power detection","Check whether power detection inverts the input. Map stimulus to logic level and firmware state.","Controlled truth table and measured values for each state"],
  ["LL-004","EHW / Manufacturing / Firmware","Harness mapping","Identify external pins and internal cavities in separate columns. Check the viewing orientation.","Revision-matched harness drawing, pin cross-reference and continuity record"],
  ["LL-005","Power design / EMC / QA","Filter substitution","Check whether a filter change affects the selected power circuit. Assess transients and EMC impact.","Effective BOM, schematic and approved revalidation decision"],
  ["LL-006","Document Control / EHW","Buildable revision","Confirm the chosen board revision is permitted for the intended build population.","Controlled revision history, build matrix and lot or serial effectivity"],
  ["LL-007","Change owner / QA / Manufacturing","Change status","Separate planned changes from installed changes and verified results.","Change record linking assembly, affected population, verification and disposition"],
  ["LL-008","Manufacturing / Firmware / QA","Station coverage","Compare required checks with station capability before approving an EOL recipe.","Approved limits and test plan, coverage matrix and calibration evidence"],
] as const;

export function buildLessonsReview(sheet:InputSheet|undefined, projectId:string, source:{file:string;observed:string;expected:string}) {
  const basis=pcbReviewInputs(sheet,projectId);
  if (!basis || !source.file.trim() || compareSourceDigests(source.expected,source.observed)!=="identical") return;
  return {
    sections:[
      {title:"Review basis",rows:[
        ["Scope","Historical findings require a project-specific decision. No hardware choice, finding closure or approval is implied.",basis.reference],
        ["Controlled reference",source.file,"SHA-256 "+source.observed],
        ["Disposition","Record applicable or excluded with rationale, named reviewer and evidence for each lesson.","QA coordinates review with the listed teams."],
      ]},
      {title:"Selected requirements",rows:basis.rows},
      {title:"Lessons learned review",rows:lessons.map(([id,owner,title,action,evidence])=>[owner,id+" · "+title+" — "+action,evidence])},
    ],
    missingFields:[...basis.missing,...lessons.map(([id,owner,title])=>owner+" · "+id+" · "+title+" — applicability and disposition open")],
  };
}
