import { parseDocumentLogo } from "./document-logo";
import { z } from "zod";
import type { VaultDocument } from "./shared-vault.functions";
import type { AnalysisRecord } from "./project-analysis-data";
import type { PersistedDocumentDraftSnapshot } from "./document-draft";
import type { InputSheet } from "./project-inputs";

const newerBaselineFirst = (a: Pick<InputSheet,"revision"|"version">, b: Pick<InputSheet,"revision"|"version">) =>
  b.revision - a.revision || b.version - a.version;

export function latestApprovedVaultBaseline(sheets: readonly InputSheet[], projectId: string) {
  return sheets.filter(sheet => sheet.project_record_id === projectId && sheet.status === "Approved").sort(newerBaselineFirst)[0];
}

export function savedDraftBaselineNotice(saved: NonNullable<PersistedDocumentDraftSnapshot["requirementBaseline"]>, sheets: readonly InputSheet[]) {
  const current = latestApprovedVaultBaseline(sheets, saved.projectRecordId);
  if (current) {
    if (current.id === saved.sheetId && current.revision === saved.revision && current.version === saved.version &&
      current.scope === saved.scope && current.source_record_id === saved.sourceRecordId) return undefined;
    return `This draft uses a different requirements baseline. The current approved baseline is Rev ${current.revision}, version ${current.version}. Saved values and sources remain as captured.`;
  }
  const pending = sheets.filter(sheet => sheet.project_record_id === saved.projectRecordId && sheet.status === "Draft").sort(newerBaselineFirst)[0];
  return pending
    ? `Requirements Rev ${pending.revision}, version ${pending.version} are in review. This draft still shows its saved baseline.`
    : "The current approved baseline could not be confirmed in your requirements access. This draft still shows its saved baseline.";
}

export const vaultDraftBrandingSchema = z.object({
  companyName: z.string().max(500),
  logoBadge: z.string().max(500),
  logoImage: z.string().refine(value => value === "" || Boolean(parseDocumentLogo(value))).default(""),
  accreditationMarks: z.string().max(500),
  techCenter: z.string().max(500),
  plantLocation: z.string().max(500),
  confidentialityNotice: z.string().max(500),
  complianceFooter: z.string().max(500),
});
export type VaultDraftSnapshot=PersistedDocumentDraftSnapshot & {branding?:z.infer<typeof vaultDraftBrandingSchema>;brandingVersion?:number;ingestionReview?:{status:string;checksum:string;fileName:string;warnings:string[];fields:{key:string;label:string;value:string;confidence:string;provenance:{sourceFile:string;row?:number;column?:string;line?:number;locator?:string}}[];lineItems:{rowNumber:number;mpn:string;description:string;quantity:number;unitRate:string;total:string;provenance:{sourceFile:string;row?:number;column?:string;line?:number;locator?:string}}[];matches:{project:string;customer:string;supplier:string}}};
export type VaultDisplayDocument={id:string;title:string;type:string;url:string;cloudDocumentId:string;departmentId?:string|undefined;projectId?:string|undefined;linkedRecordRefs:string[];part:string;revision?:string|undefined;lifecycle:"Draft";classification:string;uploadScope:"common"|"internal"|"client"|"department";autoDraftSnapshot?:VaultDraftSnapshot|undefined};
const text=(value:unknown)=>typeof value==="string"?value:"";
const vaultDocumentParam = "vaultDocument";

export function readVaultDocumentId(search: URLSearchParams) {
  const ids = search.getAll(vaultDocumentParam);
  const id = ids.length === 1 ? ids[0] : undefined;
  return id && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ? id.toLowerCase() : undefined;
}

export function setVaultDocumentParam(url: URL, id?: string) {
  if (id) url.searchParams.set(vaultDocumentParam, id);
  else url.searchParams.delete(vaultDocumentParam);
}

const projectAliasKeys=["projectId","project_id","linkedProjectId","projectCode","project_code","projectReference","project"] as const;
function exactProjectLink(fields:Record<string,string>,projects:AnalysisRecord[],coordinated:readonly string[]=[]):string|undefined{
  const tokens=[...new Set([...projectAliasKeys.map(key=>text(fields[key])),...coordinated].map(value=>value.trim()).filter(Boolean))];
  if(!tokens.length)return undefined;
  const matches=tokens.map(token=>projects.filter(project=>project.type==="Project"&&(project.id===token||project.reference===token)));
  if(matches.some(projectsForToken=>projectsForToken.length!==1))return undefined;
  const ids=new Set(matches.map(projectsForToken=>projectsForToken[0]?.id).filter((id):id is string=>Boolean(id)));
  return ids.size===1?[...ids][0]:undefined;
}
export function vaultProjectId(doc:VaultDocument,records:AnalysisRecord[]):string|undefined {
  const source=records.find(r=>r.id===doc.record_id);
  const projects=records.filter(record=>record.type==="Project");
  const metadataProject=text(doc.metadata["projectId"]).trim();
  const metadataMatch=metadataProject?projects.find(project=>project.id===metadataProject||project.reference===metadataProject)?.id:undefined;
  const sourceProject=source?.type==="Project"?source.id:source?exactProjectLink(source.fields,projects):undefined;
  if(metadataProject&&!metadataMatch)return undefined;
  if(source&&sourceProject===undefined)return undefined;
  if(metadataMatch&&sourceProject&&metadataMatch!==sourceProject)return undefined;
  return metadataMatch||sourceProject;
}
/** Only actual non-task records with an unambiguous exact project link can be attached as a document source. */
export function vaultRelatedRecords(records:AnalysisRecord[],projectId:string,coordinated?:ReadonlyMap<string, readonly string[]>):AnalysisRecord[]{
  const projects=records.filter(record=>record.type==="Project");
  if(!projects.some(project=>project.id===projectId))return [];
  return records.filter(record=>record.id!==projectId&&record.type!=="Project"&&record.type!=="Task"&&exactProjectLink(record.fields,projects,coordinated?.get(record.id))===projectId);
}
export function vaultDisplayDocuments(documents:VaultDocument[],records:AnalysisRecord[]):VaultDisplayDocument[]{
  return documents.map(doc=>{
    const projectId=vaultProjectId(doc,records),scope=text(doc.metadata["scope"]);
    const candidate=doc.metadata["draftSnapshot"];
    const autoDraftSnapshot=parseVaultDraftSnapshot(candidate);
    return {id:doc.id,title:doc.title,type:doc.document_type,url:"",cloudDocumentId:doc.id,departmentId:doc.department_id||undefined,projectId,autoDraftSnapshot,
      linkedRecordRefs:[doc.record_id,projectId].filter((id):id is string=>!!id),part:text(doc.metadata["reference"]),revision:text(doc.metadata["revision"])||undefined,
      lifecycle:"Draft",classification:"Internal",uploadScope:(["common","internal","client","department"].includes(scope)?scope:"department") as VaultDisplayDocument["uploadScope"]};
  });
}

export function parseVaultDraftSnapshot(value:unknown):VaultDraftSnapshot|undefined{
  if(!value||typeof value!=="object"||Array.isArray(value))return undefined;
  const snapshot=value as Record<string,unknown>;
  const validText=(input:unknown):input is string=>typeof input==="string";
  if(snapshot["releaseStatus"]!=="Unissued"||!validText(snapshot["templateVersion"])||!Array.isArray(snapshot["missingFields"])||!snapshot["missingFields"].every(validText)||!Array.isArray(snapshot["sections"]))return undefined;
  if(!(snapshot["templateType"]===null||validText(snapshot["templateType"]))||!(snapshot["catalogueFamilyId"]==null||validText(snapshot["catalogueFamilyId"])))return undefined;
  if(!(snapshot["sourceRecordId"]==null||validText(snapshot["sourceRecordId"]))||!(snapshot["projectRecordId"]===null||validText(snapshot["projectRecordId"])))return undefined;
  if(typeof snapshot["completionPercentage"]!=="number"||snapshot["completionPercentage"]<0||snapshot["completionPercentage"]>100)return undefined;
  const sections=snapshot["sections"];
  if(!sections.every(section=>!!section&&typeof section==="object"&&!Array.isArray(section)&&validText((section as Record<string,unknown>)["title"])&&Array.isArray((section as Record<string,unknown>)["rows"])&&((section as Record<string,unknown>)["rows"] as unknown[]).every(row=>Array.isArray(row)&&row.length>=2&&row.every(validText))))return undefined;
  const baseline=snapshot["requirementBaseline"];
  if(baseline!==undefined){
    if(!baseline||typeof baseline!=="object"||Array.isArray(baseline))return undefined;
    const source=baseline as Record<string,unknown>;
    if(!validText(source["sheetId"])||!validText(source["sourceRecordId"])||!validText(source["projectRecordId"])||typeof source["revision"]!=="number"||typeof source["version"]!=="number"||!["Client","Internal"].includes(String(source["scope"])))return undefined;
  }
  const branding = vaultDraftBrandingSchema.safeParse(snapshot["branding"]);
  const bomSource=snapshot["bomSource"];
  if(bomSource!==undefined){
    if(!bomSource||typeof bomSource!=="object"||Array.isArray(bomSource))return undefined;
    const source=bomSource as Record<string,unknown>;
    if(!validText(source["recordId"])||!validText(source["reference"])||!validText(source["revision"])||!validText(source["lifecycle"]))return undefined;
    if(snapshot["sourceRecordId"]!==source["recordId"])return undefined;
  }
  return {
    templateType:snapshot["templateType"] as string|null,
    templateVersion:snapshot["templateVersion"],
    catalogueFamilyId:validText(snapshot["catalogueFamilyId"])?snapshot["catalogueFamilyId"]:null,
    sourceRecordId:validText(snapshot["sourceRecordId"])?snapshot["sourceRecordId"]:null,
    projectRecordId:snapshot["projectRecordId"] as string|null,
    sourceReference:validText(snapshot["sourceReference"])?snapshot["sourceReference"]:null,
    projectReference:validText(snapshot["projectReference"])?snapshot["projectReference"]:null,
    projectPhase:validText(snapshot["projectPhase"])?snapshot["projectPhase"]:null,
    projectStage:validText(snapshot["projectStage"])?snapshot["projectStage"]:null,
    ...(validText(snapshot["classification"])?{classification:snapshot["classification"]}:{}),
    releaseStatus:"Unissued",
    completionPercentage:snapshot["completionPercentage"],
    missingFields:snapshot["missingFields"] as string[],
    sections:sections.map(section=>({title:(section as Record<string,unknown>)["title"] as string,rows:(section as Record<string,unknown>)["rows"] as string[][]})),
    ...(baseline?{requirementBaseline:baseline as NonNullable<PersistedDocumentDraftSnapshot["requirementBaseline"]>}:{}),
    ...(branding.success?{branding:branding.data}:{}),
    ...(branding.success && typeof snapshot["brandingVersion"] === "number" ? {brandingVersion:snapshot["brandingVersion"]} : {}),
    ...(bomSource?{bomSource:bomSource as NonNullable<PersistedDocumentDraftSnapshot["bomSource"]>}:{}),
    ...(snapshot["priorDraft"] && typeof snapshot["priorDraft"] === "object" &&
      typeof (snapshot["priorDraft"] as Record<string,unknown>)["documentId"] === "string" &&
      typeof (snapshot["priorDraft"] as Record<string,unknown>)["reference"] === "string"
      ? {priorDraft:snapshot["priorDraft"] as NonNullable<PersistedDocumentDraftSnapshot["priorDraft"]>} : {}),
    ...(validText(snapshot["documentBody"])?{documentBody:snapshot["documentBody"]}:{}),
    ...(snapshot["ingestionReview"]&&typeof snapshot["ingestionReview"]==="object"&&!Array.isArray(snapshot["ingestionReview"])?{ingestionReview:snapshot["ingestionReview"] as NonNullable<VaultDraftSnapshot["ingestionReview"]>}:{}),
  };
}
export function attachmentRevisionOptions(files:{revision:string}[]):string[]{
  const existing=[...new Set(files.map(f=>f.revision).filter(v=>/^\d+$/.test(v)))];
  const next=String(Math.max(0,...existing.map(Number))+1).padStart(2,"0");
  return [...existing.sort((a,b)=>Number(a)-Number(b)),next];
}
