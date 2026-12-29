import {coverageBaseline,type AIS140CoverageDocument} from "./ais140-deliverable-coverage";

const families=[
  ["TECH-CRS","CRS"],["TECH-PRS","PRS"],["DVP-PLAN","DVP"],["KEY-PARTS","KPA"],["BOM","BOM"],["ARCH","SAR"],
  ["DATASHEET","Datasheet"],["HSI","HSI"],["PINOUT-REFERENCE","Pinout"],["BOT-REFERENCE","BOT BOM"],
  ["ASSEMBLY-REFERENCE","TOP/BOT BOM"],["SPEC-DECK","Slides"],
  ["BRINGUP-SOP","Bring-up SOP"],["BRINGUP-MATRIX","Bring-up matrix"],["STATION-WIRING","Station"],["UNIT-EVIDENCE","Unit evidence"],
  ["PCB-REVIEW","PCB review"],["ECN-REVIEW","ECN review"],["CLAIMS-REVIEW","Claims review"],["LESSONS-REVIEW","Lessons"],["FW-HANDOFF","Firmware"],["OTA-GUIDE","OTA"],["EOL-SOP","EOL"],["AIS140-INSTALL-GUIDE","Installation"]
] as const;

type Candidate=AIS140CoverageDocument & {projectId?:string|undefined};
export function savedDraftContext(draft?:{
  projectRecordId?:string|null|undefined;
  projectPhase?:string|null|undefined;
  projectStage?:string|null|undefined;
  requirementBaseline?:{revision:number;version:number}|null|undefined;
}){
  if(!draft?.projectRecordId)return "Common document";
  const stage=draft.projectStage?.trim();
  const phase=draft.projectPhase?.trim();
  if(stage)return ["Saved stage",phase,stage].filter(Boolean).join(" · ");
  if(phase)return "Saved phase · "+phase;
  const baseline=draft.requirementBaseline;
  return baseline ? "Requirements Rev "+baseline.revision+" v"+baseline.version+" · Stage unrecorded at save"
    : "Stage unrecorded at save";
}
export function liveDraftContext(snapshotProject:string|null|undefined,documentProject:string|null|undefined,
  project:{id:string;fields:Record<string,unknown>}|undefined){
  if(!snapshotProject || snapshotProject!==documentProject || project?.id!==snapshotProject)return "";
  const field=(name:string)=>{
    const value=project.fields[name];
    return typeof value==="string"?value.trim():"";
  };
  const stage=field("currentStage")||field("lifecycleStage");
  return stage?["Current project",field("companyPhase"),stage].filter(Boolean).join(" · "):"";
}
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
