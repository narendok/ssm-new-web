import type { InputSheet } from "./project-inputs";
import { pcbReviewInputs } from "./pcb-review-inputs";

type LinkedDraft = {
  id:string; projectId?:string|undefined; departmentId?:string|undefined; uploadScope:string;
  template:string; draftReleaseStatus?:string|undefined;
  savedRequirementBaseline?:{projectRecordId:string;sourceRecordId:string;sheetId:string;revision:number;version:number;scope:string}|null|undefined;
};
type Reference = {name:string; hash:string; inventoryHash:string};
const tasks = [
  ["Hardware","Link the released schematic, BOM, co-reviewed HSI and verified pinout for the exact assembly. Supply approved limits."],
  ["Firmware","Map test IDs to commands, transport settings, response formats, units, timing and error handling."],
  ["Firmware","Define boot identification for the board, firmware and fixture. Document initialization checks."],
  ["Firmware / Manufacturing","Isolate test traffic from production endpoints. Verify the DUT, recipe, fixture and image. Associate each approved stimulus with a measurement, expected response and approved acceptance criteria."],
  ["Firmware","Review abort, timeout, reset and recovery behavior. Attach evidence of safe output restoration."],
  ["Firmware","Link the test image, checksum, programming and rollback instructions, logging schema and production reflash package."],
  ["Manufacturing","Qualify the fixture, wiring, stimulus allocation and station recipe against the selected assembly."],
  ["Manufacturing / QA","Record serial number, configuration, readings, disposition, log and waveform references for each unit."],
] as const;
const supported = new Set(["HSI","OTA-GUIDE","BRINGUP-MATRIX","STATION-WIRING","PCB-REVIEW","DVP-PLAN","EOL-SOP"]);

export function buildFirmwareHandoff(sheet:InputSheet | undefined, projectId:string, departmentId:string,
  documents:readonly LinkedDraft[], reference:Reference) {
  const inputs=pcbReviewInputs(sheet,projectId);
  if (!inputs || !sheet || !departmentId) return;
  const links=documents.flatMap(doc=>{
    const b=doc.savedRequirementBaseline;
    if (!supported.has(doc.template) || doc.uploadScope!=="internal" || doc.departmentId!==departmentId ||
      doc.projectId!==projectId || b?.projectRecordId!==projectId || b.sheetId!==sheet.id ||
      b.sourceRecordId!==sheet.source_record_id || b.revision!==sheet.revision ||
      b.version!==sheet.version || b.scope!==sheet.scope) return [];
    return [[doc.template,doc.draftReleaseStatus || "Release not recorded","Vault document "+doc.id]];
  });
  if (!links.length) return;
  const sourceState = reference.hash===reference.inventoryHash && /^[a-f0-9]{64}$/i.test(reference.hash)
    ? "Inventory match. Verify project applicability." : "Document Control · Reconcile the workbook revision before adopting the station recipe.";
  return {
    missingFields:[...inputs.missing,sourceState,...tasks.map(([owner,action])=>owner+" · "+action)],
    sections:[
      {title:"Handoff scope",rows:[
        ["Review only","No test image, station qualification, command support, execution or release is established.",inputs.reference],
        ["Workbook",sourceState,reference.name+" · Firmware and Jig Handoff · rows 4–11"],
        ["Inventory fingerprint","Historical record","SHA-256 "+reference.inventoryHash],
        ["Inspected copy","Checklist reference only","SHA-256 "+reference.hash],
      ]},
      {title:"Selected requirements",rows:inputs.rows},
      {title:"Department references",rows:links},
      {title:"Firmware and jig handoff",rows:tasks.map(([owner,action],index)=>[owner,action,`Workbook row ${index+4} · Evidence required`])},
    ],
  };
}
