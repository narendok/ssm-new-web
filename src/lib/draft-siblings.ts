import {coverageBaseline,type AIS140CoverageDocument} from "./ais140-deliverable-coverage";

const families=[
  ["TECH-CRS","CRS"],["TECH-PRS","PRS"],["DVP-PLAN","DVP"],["KEY-PARTS","KPA"],["BOM","BOM"],["ARCH","SAR"],
  ["DATASHEET","Datasheet"],["HSI","HSI"],["PINOUT-REFERENCE","Pinout"],["BOT-REFERENCE","BOT BOM"],
  ["ASSEMBLY-REFERENCE","TOP/BOT BOM"],["SPEC-DECK","Slides"],
  ["BRINGUP-SOP","Bring-up SOP"],["BRINGUP-MATRIX","Bring-up matrix"],["STATION-WIRING","Station"],["UNIT-EVIDENCE","Unit evidence"],
  ["PCB-REVIEW","PCB review"],["ECN-REVIEW","ECN review"],["CLAIMS-REVIEW","Claims review"],["LESSONS-REVIEW","Lessons"],["FW-HANDOFF","Firmware"],["OTA-GUIDE","OTA"],["EOL-SOP","EOL"],["AIS140-INSTALL-GUIDE","Installation"]
] as const;

type Candidate=AIS140CoverageDocument & {projectId?:string|undefined};
export function draftSiblings(documents:readonly Candidate[],currentId:string){
  const current=documents.find(d=>d.id===currentId);
  if(!current?.projectId || current.savedRequirementBaseline?.projectRecordId!==current.projectId)return [];
  const key=coverageBaseline(current).key;
  if(key==="unknown")return [];
  const scoped=documents.filter(d=>d.projectId===current.projectId && coverageBaseline(d).key===key);
  return families.flatMap(([type,label])=>{
    const matches=scoped.filter(d=>d.draftType===type).sort((a,b)=>
      Number(!!a.aiAssisted)-Number(!!b.aiAssisted)||(b.updatedAt??"").localeCompare(a.updatedAt??"")||a.id.localeCompare(b.id));
    return matches.length?[{label,matches}]:[];
  });
}
