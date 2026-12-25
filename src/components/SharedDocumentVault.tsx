import { createUuid } from "@/lib/id";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { readLifecycleBaseline } from '@/lib/lifecycle-baseline';
import { stageUploadAllowed } from '@/lib/stage-upload-access';
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSharedTestWorkspace } from "@/lib/shared-test.functions";
import { getCoordination } from "./SharedProjectAnalysis";
import { getSharedVaultDocuments, registerSharedDocument } from "@/lib/shared-vault.functions";
import { getSharedDepartmentRoleConfiguration } from "@/lib/department-roles.functions";
import { attachmentRevisionOptions,vaultDisplayDocuments,vaultRelatedRecords, type VaultDisplayDocument } from "@/lib/shared-vault";
import { beginControlledDocumentUpload,completeControlledDocumentUpload,getControlledDocumentDownload,listControlledDocumentFiles } from "@/lib/controlled-documents.functions";
import type { TestMembership } from "@/lib/test-auth.functions";
import { SharedMasterSelect } from "./SharedMasterSelect";
import { isSelectableMasterStatus } from "@/lib/shared-master-options";
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import { CompactFilterSelect,ResponsiveFilterBar } from "./ResponsiveFilterBar";
import { FolderKanban,Upload,ArrowLeft } from "lucide-react";
import { CANONICAL_STAGE_TEMPLATES } from "@/lib/canonical-lifecycle";
import { hardwareAttachmentForRecordType } from "@/lib/record-form-catalogue";
import { buildDocumentDraft, DOCUMENT_FORMATS, draftType, restoreDocumentDraftSnapshot } from "@/lib/document-draft";
import { DocumentStandardViewer, type TemplateSettingsProps } from "./DocumentStandardViewer";
import { extractDocumentContent, type IngestionExtractionResult } from "@/lib/document-ingestion-extractor";
import { resolveAllEntities, type CanonicalMatchSummary } from "@/lib/document-canonical-matching";
import { CATALOGUE_FAMILY_BY_UPLOAD_TYPE, type UploadType } from "@/lib/document-upload-pilot";

type LibraryProps={documents:VaultDisplayDocument[];departmentContext:string|null;onSelectDocument:(doc:VaultDisplayDocument)=>void;onUploadFile:(file:File|null)=>void;readOnlyReason:string|undefined};
const kinds=[
  "D01 common-document draft index",
  "Technical document",
  "Schematic PDF",
  "PCB layout",
  "Gerber ZIP",
  "Panel ZIP",
  "Stencil PCB fab",
  "Mechanical STEP",
  "Mechanical drawing",
  "Prototype STL/DXF",
  "Firmware binary",
  "Certificate",
  "BOM",
  "Supplier quotation",
  "Supplier invoice",
  "Goods receipt / delivery evidence",
  "Role / audit supporting document",
  "Standard Operating Procedure (SOP / WI)",
  "Hardware Bring-Up & Smoke Test Report",
  "Policy / procedure"
];
export function SharedDocumentVault({
  membership,
  departmentCode,
  initialDocumentId,
  initialProjectId,
  templateSettings,
  renderLibrary,
  onBack,
  openUploadOnMount,
  initialUploadType,
  initialUploadProfileId,
  initialUploadDepartmentCode,
  onUploadOpenConsumed,
  onOpenRequirements,
}:{
  membership:TestMembership;
  departmentCode?:string|undefined;
  initialDocumentId?:string|undefined;
  initialProjectId?:string|undefined;
  templateSettings:TemplateSettingsProps;
  renderLibrary:(props:LibraryProps)=>ReactNode;
  onBack?:()=>void;
  openUploadOnMount?:boolean;
  initialUploadType?:string;
  initialUploadProfileId?:string|undefined;
  initialUploadDepartmentCode?:string|undefined;
  onUploadOpenConsumed?:()=>void;
  onOpenRequirements?:(sourceRecordId:string,sourceFile:File)=>void;
}){
  const load=useServerFn(getSharedVaultDocuments),workspace=useServerFn(getSharedTestWorkspace),coordination=useServerFn(getCoordination),register=useServerFn(registerSharedDocument),loadRoleConfiguration=useServerFn(getSharedDepartmentRoleConfiguration);
  const begin=useServerFn(beginControlledDocumentUpload),finish=useServerFn(completeControlledDocumentUpload),list=useServerFn(listControlledDocumentFiles),download=useServerFn(getControlledDocumentDownload);
  const query=useQuery({queryKey:["shared-vault",membership.organizationId,membership.membershipId],queryFn:()=>load(),refetchInterval:15000});
  const people=useQuery({queryKey:["shared-test-workspace",membership.organizationId,membership.membershipId],queryFn:()=>workspace(),refetchInterval:15000});
  const projectsQuery=useQuery({queryKey:["project-coordination",membership.organizationId,membership.membershipId],queryFn:()=>coordination(),refetchInterval:15000});
  const roleConfiguration=useQuery({queryKey:["shared-department-roles",membership.organizationId,membership.membershipId],queryFn:()=>loadRoleConfiguration(),refetchInterval:30000});
  const [projectFilter,setProjectFilter]=useState(initialProjectId||"all"),[selected,setSelected]=useState(initialDocumentId||"");
  const [selectedDepartmentCode,setSelectedDepartmentCode]=useState(departmentCode||membership.departmentCode||"");
  const [create,setCreate]=useState(false),[title,setTitle]=useState(""),[kind,setKind]=useState("Technical document"),[scope,setScope]=useState<"common"|"internal"|"client"|"department">("common"),[draftPreviewOpen,setDraftPreviewOpen]=useState(false),[uploadProfileId,setUploadProfileId]=useState<string|undefined>(undefined);
  const [projectId,setProjectId]=useState(""),[recordId,setRecordId]=useState(""),[draftTemplate,setDraftTemplate]=useState(""),[sourceFileId,setSourceFileId]=useState(""),[sourceFiles,setSourceFiles]=useState<{id:string;label:string}[]>([]),[sourceFilesStatus,setSourceFilesStatus]=useState<"idle"|"loading"|"ready"|"error">("idle");
  const [pendingFile,setPendingFile]=useState<File|null>(null),[file,setFile]=useState<File|null>(null),[revision,setRevision]=useState("01"),[createdDraft,setCreatedDraft]=useState<{id:string;reference:string}|null>(null);
  const [ingestionResult,setIngestionResult]=useState<IngestionExtractionResult|null>(null),[matchSummary,setMatchSummary]=useState<CanonicalMatchSummary|null>(null),[ingestionBusy,setIngestionBusy]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const registrationRequest=useRef<string|null>(null),fileInput=useRef<HTMLInputElement>(null),uploadLock=useRef(false);
  const records=projectsQuery.data?.records||[],projects=records.filter(r=>r.type==="Project"&&isSelectableMasterStatus(r.status)),documents=vaultDisplayDocuments(query.data||[],records);
  const configuredDepartments=roleConfiguration.data?.departments||people.data?.departments.map(d=>({id:d.id,code:d.code,name:d.name,active:true,leadMemberId:null}))||[];
  const manageableDepartmentCodes=membership.role==="admin"
    ?configuredDepartments.map(d=>d.code)
    :configuredDepartments.filter(d=>d.leadMemberId===membership.membershipId||roleConfiguration.data?.roles.some(r=>r.active&&r.memberIds.includes(membership.membershipId)&&r.departmentId===d.id&&r.permissions.includes("documents:manage"))||(!roleConfiguration.data&&membership.role==="department_lead"&&d.code===membership.departmentCode)).map(d=>d.code);
  const availableDepartments=people.data?.departments.filter(d=>membership.role==="admin"||manageableDepartmentCodes.includes(d.code))||[];
  const activeCode=availableDepartments.some(d=>d.code===selectedDepartmentCode)?selectedDepartmentCode:(availableDepartments[0]?.code||selectedDepartmentCode);
  const documentKindsForDepartment=activeCode.toUpperCase()==="HR"||activeCode.toUpperCase()==="HROPS"?[...kinds,"HR Letter"]:kinds;
  const department=people.data?.departments.find(d=>d.code===activeCode);
  const canManage=!membership.isClient&&!!department&&(membership.role==="admin"||manageableDepartmentCodes.includes(department.code));
  const current=documents.find(d=>d.id===selected);
  const currentProject=current?.projectId?projects.find(p=>p.id===current.projectId):undefined;
  const currentRecord=current?.linkedRecordRefs.map(id=>records.find(r=>r.id===id)).find((r):r is NonNullable<typeof r>=>Boolean(r)&&r?.type!=="Project");
  const savedDraft=current?.autoDraftSnapshot;
  const printableDraft=savedDraft?restoreDocumentDraftSnapshot(savedDraft):undefined;
  const savedDraftStage=savedDraft?.projectRecordId
    ? `${savedDraft.projectPhase||"Phase not captured"} · ${savedDraft.projectStage||"Stage not captured"}`
    : "Common document";
  const stageCode=(value:string|undefined)=>value?.match(/(?:^|\b)((?:G[0-9]|CM|CL|INT|RM|HW|FW|SW|QA|C)_[0-9]{2}|C[0-9]{2})(?:\b|$)/)?.[1];
  const projectStageCode=stageCode(currentProject?.fields["currentStage"]||currentProject?.fields["lifecycleStage"]||currentProject?.fields["stage"]);
  const recordStageCode=hardwareAttachmentForRecordType(currentRecord?.type||"")?.stageCode||stageCode(currentRecord?.fields["recordStage"]||currentRecord?.fields["stageCode"]||currentRecord?.fields["lifecycleStage"]||currentRecord?.fields["stage"]);
  const revisionStages=readLifecycleBaseline(currentProject?.fields['lifecycleBaseline'])?.stages ?? CANONICAL_STAGE_TEMPLATES.map(stage=>({code:stage.stageCode,prerequisites:stage.prerequisites}));
  const stageAllowsRevision=!currentProject||stageUploadAllowed(revisionStages,projectStageCode||'',recordStageCode||'',(people.data?.tasks||[]).filter(task=>task.record_id===currentProject?.id&&task.stage_code&&task.status!=='Cancelled').map(task=>task.stage_code!));
  const canUpload=!!current&&availableDepartments.some(d=>d.id===current.departmentId)&&(membership.role==="admin"||current.departmentId===department?.id);
  const canUploadAtStage=canUpload&&stageAllowsRevision;
  const files=useQuery({queryKey:["controlled-files",membership.organizationId,membership.membershipId,selected],queryFn:()=>list({data:{documentId:selected}}),enabled:!!current});
  const revisions=attachmentRevisionOptions(files.data||[]);
  const latestOriginal=files.data?.find(item=>!item.superseded_at&&item.originalAvailable);
  const canImportSor=!!onOpenRequirements&&!!current&&!!currentRecord&&["Enquiry","Opportunity"].includes(currentRecord.type)&&/sor|rfq|requirement|spec/i.test(`${current.title} ${current.type} ${latestOriginal?.original_name||""}`);
  const nativeSourceRequired=kind==="Panel ZIP"||kind==="Stencil PCB fab";
  const selectedDraftProject=projects.find(record=>record.id===projectId);
  const selectedDraftSource=records.find(record=>record.id===recordId&&record.type!=="Project");
  const stringFields=(fields:Record<string,unknown>)=>Object.fromEntries(Object.entries(fields).filter((entry):entry is [string,string]=>typeof entry[1]==="string"));
  const inferredDraftType=draftType(`${title} ${selectedDraftSource?.type||""}`,selectedDraftSource?.reference||kind);
  const activeDraftType=draftTemplate||inferredDraftType;
  const generatedDraft=buildDocumentDraft(title,selectedDraftSource?.reference||kind,selectedDraftSource?{reference:selectedDraftSource.reference,fields:stringFields(selectedDraftSource.fields)}:undefined,selectedDraftProject?{reference:selectedDraftProject.reference,fields:stringFields(selectedDraftProject.fields)}:undefined,activeDraftType);
  const uploadTypeByKind:Record<string,UploadType>={"Schematic PDF":"SCH","PCB layout":"PCB","Gerber ZIP":"GER","Panel ZIP":"PANEL","Stencil PCB fab":"STENCIL","Mechanical drawing":"DRAWING","Mechanical STEP":"STEP","Prototype STL/DXF":"DXF","BOM":"BOM","Supplier quotation":"QUOTE","Supplier invoice":"INVOICE","Goods receipt / delivery evidence":"RECEIPT","Role / audit supporting document":"ROLE","Standard Operating Procedure (SOP / WI)":"SOP","Hardware Bring-Up & Smoke Test Report":"BRINGUP","Certificate":"CERT","Technical document":"FILE","Policy / procedure":"SOP","D01 common-document draft index":"FILE"};
  const uploadType=uploadTypeByKind[kind]||"FILE";
  const draftSnapshot=generatedDraft.supported||ingestionResult?{
    templateType:generatedDraft.type||"INGESTION",
    templateVersion:generatedDraft.templateVersion||"smart-upload-ingestion-v1",
    catalogueFamilyId:generatedDraft.catalogueFamilyId||CATALOGUE_FAMILY_BY_UPLOAD_TYPE[uploadType],
    sourceRecordId:selectedDraftSource?.id||null,
    projectRecordId:selectedDraftProject?.id||null,
    sourceReference:selectedDraftSource?.reference||null,
    projectReference:selectedDraftProject?.reference||null,
    projectPhase:selectedDraftProject?.fields["companyPhase"]||null,
    projectStage:stageCode(selectedDraftProject?.fields["currentStage"]||selectedDraftProject?.fields["lifecycleStage"]||selectedDraftProject?.fields["stage"])||null,
    classification:generatedDraft.snapshot.classification,
    releaseStatus:"Unissued",
    completionPercentage:generatedDraft.completionPercentage,
    missingFields:generatedDraft.missingFields,
    sections:generatedDraft.sections.map(section=>({title:section.title,rows:section.rows.map(row=>row.map(value=>value??""))})),
    ...(ingestionResult?{ingestionReview:{status:ingestionResult.status,checksum:ingestionResult.checksum,fileName:ingestionResult.fileName,warnings:[...ingestionResult.warnings.slice(0,10),...(ingestionResult.extractedFields.length>25||ingestionResult.lineItems.length>15?["Snapshot stores the first 25 extracted fields and 15 line items; the private original remains available for full review."]:[])],fields:ingestionResult.extractedFields.slice(0,25).map(field=>({key:field.key.slice(0,80),label:field.label.slice(0,120),value:field.value.slice(0,200),confidence:field.confidence,provenance:{...field.provenance,sourceFile:field.provenance.sourceFile.slice(0,180),...(field.provenance.locator?{locator:field.provenance.locator.slice(0,120)}:{})}})),lineItems:ingestionResult.lineItems.slice(0,15).map(item=>({...item,mpn:item.mpn.slice(0,120),description:item.description.slice(0,200),unitRate:item.unitRate.slice(0,80),total:item.total.slice(0,80),provenance:{...item.provenance,sourceFile:item.provenance.sourceFile.slice(0,180),...(item.provenance.locator?{locator:item.provenance.locator.slice(0,120)}:{})}})),matches:{project:matchSummary?.projectResolution.status||"NOT_CHECKED",customer:matchSummary?.customerResolution.status||"NOT_CHECKED",supplier:matchSummary?.supplierResolution.status||"NOT_CHECKED"}}}:{}),
  }:undefined;
  useEffect(()=>{
    let active=true;
    if(!pendingFile){setIngestionResult(null);setMatchSummary(null);setIngestionBusy(false);return;}
    setIngestionBusy(true);
    void (async()=>{
      try{
        const extension=pendingFile.name.split(".").pop()?.toLowerCase()||"";
        const textExtensions=["csv","tsv","json","txt"];
        const textBuffer=textExtensions.includes(extension)?await pendingFile.text():undefined;
        const binaryBuffer=textBuffer===undefined?await pendingFile.arrayBuffer():undefined;
        const result=await extractDocumentContent({fileName:pendingFile.name,fileSize:pendingFile.size,fileType:pendingFile.type||"application/octet-stream",textBuffer,binaryBuffer,uploadType});
        const asUploadProject=(record:typeof records[number])=>({id:record.id,reference:record.reference,title:record.title,fields:stringFields(record.fields)});
        const projectsForMatch=records.filter(record=>record.type==="Project").map(asUploadProject);
        const customers=records.filter(record=>record.type==="Customer").map(record=>({id:record.id,reference:record.reference,title:record.title}));
        const suppliers=records.filter(record=>record.type==="Supplier").map(record=>({id:record.id,reference:record.reference,name:record.title}));
        const matches=resolveAllEntities({detectedEntities:result.detectedEntities,projects:projectsForMatch,customers,suppliers});
        if(active){setIngestionResult(result);setMatchSummary(matches);}
      }catch(e){if(active){setIngestionResult(null);setMatchSummary(null);setError(e instanceof Error?e.message:"Extraction review could not be prepared.");}}
      finally{if(active)setIngestionBusy(false);}
    })();
    return()=>{active=false;};
  },[pendingFile,uploadType,records]);
  useEffect(()=>{setFile(null);setRevision("01");setError("");setDraftPreviewOpen(false);},[selected]);
  useEffect(()=>{if(files.data)setRevision(attachmentRevisionOptions(files.data).at(-1)||"01");},[files.data]);
  useEffect(()=>{
    let active=true;
    if(!create||!nativeSourceRequired||!projectId){setSourceFiles([]);setSourceFileId("");setSourceFilesStatus("idle");return;}
    setSourceFilesStatus("loading");
    const sourceDocs=documents.filter(d=>d.projectId===projectId&&d.type==="Gerber ZIP");
    void Promise.all(sourceDocs.map(async d=>(await list({data:{documentId:d.id}})).filter(f=>!f.superseded_at).map(f=>({id:f.id,label:`${d.title} · Rev ${f.revision} · ${f.original_name}`}))))
      .then(result=>{if(active){const available=result.flat();setSourceFiles(available);setSourceFileId(previous=>available.some(f=>f.id===previous)?previous:"");setSourceFilesStatus("ready");}}).catch(e=>{if(active){setSourceFiles([]);setSourceFileId("");setSourceFilesStatus("error");setError(e instanceof Error?e.message:"Source packages could not be loaded.");}});
    return()=>{active=false;};
  },[create,kind,projectId,query.data,projectsQuery.data]);
  function openRegistration(pending:File|null, overrideKind?: string, overrideProfileId?:string, overrideDepartmentCode?:string){
    if(!canManage){setError("Document registration requires the authorized department lead or Admin.");return;}
    if(!overrideKind&&kind==="HR Letter"&&!(["HR","HROPS"].includes(activeCode.toUpperCase())))setKind("Technical document");
    setUploadProfileId(overrideProfileId);
    if(overrideDepartmentCode&&availableDepartments.some(d=>d.code===overrideDepartmentCode))setSelectedDepartmentCode(overrideDepartmentCode);
    setPendingFile(pending);setTitle(pending?.name?pending.name.replace(/\.[^.]+$/,""):"");setRecordId("");setDraftTemplate("");setSourceFileId("");setCreatedDraft(null);registrationRequest.current=null;setError("");
    if(overrideKind){
      const uploadKinds:Record<string,string>={FILE:"Technical document",SCH:"Schematic PDF",PCB:"PCB layout",GER:"Gerber ZIP",PANEL:"Panel ZIP",STENCIL:"Stencil PCB fab",STEP:"Mechanical STEP",DRAWING:"Mechanical drawing",STL:"Prototype STL/DXF",DXF:"Prototype STL/DXF",BOM:"BOM",QUOTE:"Supplier quotation",INVOICE:"Supplier invoice",RECEIPT:"Goods receipt / delivery evidence",ROLE:"Role / audit supporting document",CERT:"Certificate",SOP:"Standard Operating Procedure (SOP / WI)",BRINGUP:"Hardware Bring-Up & Smoke Test Report"};
      const matched=uploadKinds[overrideKind]||kinds.find(k=>k===overrideKind)||"Technical document";
      setKind(matched);
    }
    setCreate(true);
    if(projectFilter!=="all"&&projects.some(p=>p.id===projectFilter)){setScope("client");setProjectId(projectFilter);}else{setScope("common");setProjectId("");}
  }
  useEffect(()=>{
    if(openUploadOnMount&&!query.isPending&&!people.isPending&&!projectsQuery.isPending&&!roleConfiguration.isPending){
      openRegistration(null,initialUploadType,initialUploadProfileId,initialUploadDepartmentCode);
      onUploadOpenConsumed?.();
    }
  },[openUploadOnMount,initialUploadType,initialUploadProfileId,initialUploadDepartmentCode,query.isPending,people.isPending,projectsQuery.isPending,roleConfiguration.isPending,canManage]);
  async function uploadOriginal(documentId:string,original:File,uploadRevision:string){
    if(!original.size||original.size>25*1024*1024)throw new Error("Choose a non-empty file up to 25 MB.");
    const checksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await original.arrayBuffer()))).map(v=>v.toString(16).padStart(2,"0")).join("");
    const result=await begin({data:{documentId,revision:uploadRevision,name:original.name,contentType:original.type||"application/octet-stream",sizeBytes:original.size,checksum}});
    if(!result.duplicate){
      if(!result.signedUploadUrl)throw new Error("Private upload link is unavailable. Keep this file selected and retry.");
      const response=await fetch(result.signedUploadUrl,{method:"PUT",headers:{"Content-Type":original.type||"application/octet-stream"},body:original});
      if(!response.ok)throw new Error("Private upload did not finish. Keep this file selected and retry.");
    }
    await finish({data:{fileId:result.file.id}});
  }
  async function openSorInRequirements(){
    if(!canImportSor||!currentRecord||!latestOriginal||!onOpenRequirements||busy)return;
    setBusy(true);setError("");setNotice("");
    try{
      const access=await download({data:{fileId:latestOriginal.id}});
      const response=await fetch(access.url);
      if(!response.ok)throw new Error("The authorized original could not be downloaded for local extraction.");
      const blob=await response.blob();
      if(!blob.size||blob.size>25*1024*1024||blob.size!==latestOriginal.size_bytes)throw new Error("The downloaded original is empty, oversized, or does not match its registered size.");
      const checksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()))).map(value=>value.toString(16).padStart(2,"0")).join("");
      if(checksum.toLowerCase()!==access.checksum.toLowerCase())throw new Error("The original file checksum does not match its controlled revision.");
      onOpenRequirements(currentRecord.id,new File([blob],latestOriginal.original_name,{type:latestOriginal.content_type||blob.type||"application/octet-stream"}));
    }catch(cause){setError(cause instanceof Error?cause.message:"The SOR could not be sent to local extraction.");}
    finally{setBusy(false);}
  }
  async function upload(){
    if(!file||!current||!canUpload||uploadLock.current)return;
    uploadLock.current=true;setBusy(true);setError("");setNotice("");
    try{
      await uploadOriginal(current.id,file,revision);await files.refetch();setFile(null);if(fileInput.current)fileInput.current.value="";
      setNotice("Original file saved privately. This does not approve or release the document.");
    }catch(e){setError(e instanceof Error?e.message:"Upload failed. Your selected file is preserved.");}
    finally{uploadLock.current=false;setBusy(false);}
  }
  if(query.isPending||people.isPending||projectsQuery.isPending)return <p className="text-sm text-muted-foreground">Loading controlled documents…</p>;
  const failure=query.error||people.error||projectsQuery.error;
  if(failure)return <div role="alert" className="space-y-3 rounded border p-4"><p>{failure instanceof Error?failure.message:"Shared document data is unavailable."}</p><Button variant="outline" onClick={()=>{void query.refetch();void people.refetch();void projectsQuery.refetch();}}>Retry</Button></div>;
  return <section className="space-y-4" aria-label="Shared controlled document vault">
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><h1 className="shrink-0 text-base font-semibold">Documents & Vault</h1><details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Vault help</summary><p className="mt-1 max-w-lg">Original files, controlled revisions and project references within your access. Uploading a file does not approve or release it.</p></details></div><div className="flex flex-wrap items-center gap-2">{availableDepartments.length>1&&!current&&<CompactFilterSelect label="Department" icon={FolderKanban} value={activeCode} onChange={setSelectedDepartmentCode} options={availableDepartments.map(d=>({value:d.code,label:d.name}))}/>} {current&&<Button size="sm" variant="outline" onClick={()=>setSelected("")}><ArrowLeft className="size-4"/>All documents</Button>}{canManage&&!current&&<Button size="sm" title={projectFilter==="all"?"Add a common document":"Add a document to the selected project"} onClick={()=>openRegistration(null)}><Upload className="size-4"/>Add document</Button>}</div></div>
    {notice&&<p role="status" className="text-xs text-muted-foreground">{notice}</p>}{error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
    {current?<div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">{current.title}</h2><p className="text-xs text-muted-foreground">{current.type} · Draft · Release not recorded</p><p className="text-xs text-muted-foreground">{current.part||current.id}</p></div><div className="flex flex-wrap gap-2">{canImportSor&&<Button size="sm" variant="outline" disabled={busy||files.isPending||!latestOriginal} onClick={()=>void openSorInRequirements()}>{busy?"Reading controlled SOR…":"Extract SOR into Requirements"}</Button>}{printableDraft&&<Button size="sm" variant="outline" onClick={()=>setDraftPreviewOpen(true)}>Preview draft / Save PDF</Button>}</div></div>
      {(currentProject||currentRecord||current.autoDraftSnapshot)&&<details aria-label="Lifecycle and draft source context" className="rounded-lg border bg-muted/20 p-3 text-xs"><summary className="cursor-pointer font-medium">Project, lifecycle & source details</summary><div className="mt-2 grid gap-3 border-t border-border/60 pt-2 sm:grid-cols-2">
        {currentProject&&<div><p className="font-semibold">Project lifecycle context</p><p>{currentProject.reference} · {currentProject.title}</p><p>Project phase: {currentProject.fields["companyPhase"]||"Not recorded"}</p><p>Current stage: {projectStageCode||"Not recorded in the project lifecycle"}</p></div>}
        {currentRecord&&<div><p className="font-semibold">Linked draft parameters</p><p>{currentRecord.reference} · {currentRecord.title}</p><p>Type: {currentRecord.type} · Status: {currentRecord.status}</p><p>Required phase/stage: {recordStageCode||"Not mapped"}</p>{Object.entries(currentRecord.fields).filter(([key,value])=>!/^project(Id|Code)$/.test(key)&&typeof value==="string"&&value.trim()).slice(0,8).map(([key,value])=><p key={key}><span className="capitalize">{key.replace(/([A-Z])/g," $1").replaceAll("_"," ")}</span>: {value}</p>)}</div>}
        {current.autoDraftSnapshot&&<div className="sm:col-span-2"><p className="font-semibold">Auto-draft source snapshot</p><p>Template {current.autoDraftSnapshot.templateType||"unmapped"} · {current.autoDraftSnapshot.templateVersion} · {current.autoDraftSnapshot.catalogueFamilyId||"no catalogue family"} · {current.autoDraftSnapshot.releaseStatus}</p><p>Input source: {current.autoDraftSnapshot.sourceReference||current.autoDraftSnapshot.sourceRecordId||"project fields only"} · Missing owner inputs: {current.autoDraftSnapshot.missingFields.length}</p>{current.autoDraftSnapshot.bomSource&&<p>BOM source: {current.autoDraftSnapshot.bomSource.reference} · record {current.autoDraftSnapshot.bomSource.recordId} · Rev {current.autoDraftSnapshot.bomSource.revision} · {current.autoDraftSnapshot.bomSource.lifecycle}</p>}{current.autoDraftSnapshot.requirementBaseline&&<p>Requirements baseline: {current.autoDraftSnapshot.requirementBaseline.sheetId} · Rev {current.autoDraftSnapshot.requirementBaseline.revision} · version {current.autoDraftSnapshot.requirementBaseline.version}</p>}{current.autoDraftSnapshot.sections.map(section=><details key={section.title} className="mt-1"><summary className="cursor-pointer">{section.title}</summary>{section.rows.map(([field,value,source])=><p key={field}><span className="font-medium">{field}:</span> {value} <span className="text-muted-foreground">({source})</span></p>)}</details>)}{current.autoDraftSnapshot.ingestionReview&&<details className="mt-2 rounded border p-2"><summary className="cursor-pointer font-semibold">Smart Upload review · {current.autoDraftSnapshot.ingestionReview.status}</summary><p>Original: {current.autoDraftSnapshot.ingestionReview.fileName} · SHA-256 {current.autoDraftSnapshot.ingestionReview.checksum}</p><p>Matches: Project {current.autoDraftSnapshot.ingestionReview.matches.project}; Customer {current.autoDraftSnapshot.ingestionReview.matches.customer}; Supplier {current.autoDraftSnapshot.ingestionReview.matches.supplier}</p>{current.autoDraftSnapshot.ingestionReview.warnings.map((warning,index)=><p key={index} className="text-amber-700">{warning}</p>)}{current.autoDraftSnapshot.ingestionReview.fields.map((field,index)=><p key={`${field.key}-${index}`}><span className="font-medium">{field.label}:</span> {field.value} · {field.confidence} · {field.provenance.sourceFile}{field.provenance.row?` row ${field.provenance.row}`:""}{field.provenance.line?` line ${field.provenance.line}`:""}{field.provenance.locator?` · ${field.provenance.locator}`:""}</p>)}{current.autoDraftSnapshot.ingestionReview.lineItems.length>0&&<div className="mt-2 overflow-x-auto"><p className="font-medium">Extracted line items · source rows retained</p><table className="w-full text-left"><thead><tr><th>Row</th><th>MPN</th><th>Description</th><th>Qty</th><th>Rate</th><th>Total</th></tr></thead><tbody>{current.autoDraftSnapshot.ingestionReview.lineItems.map(item=><tr key={item.rowNumber}><td>{item.rowNumber}</td><td>{item.mpn}</td><td>{item.description}</td><td>{item.quantity}</td><td>{item.unitRate}</td><td>{item.total}</td></tr>)}</tbody></table></div>}</details>}</div>}
        {currentProject&&<p className={`sm:col-span-2 ${stageAllowsRevision?"text-muted-foreground":"text-destructive"}`}>{stageAllowsRevision?"Project document revisions are available for the mapped current stage or its immediate predecessor.":"Revision upload is held: the project stage or linked record stage is missing, unmapped, or outside the current/previous stage window."}</p>}
      </div></details>}
      {files.isPending?<p className="text-xs">Loading private revisions…</p>:files.error?<p role="alert" className="text-xs text-destructive">{files.error.message} <Button variant="link" size="sm" disabled={files.isFetching} onClick={()=>void files.refetch()}>Retry check</Button></p>:<div className="divide-y rounded border">{files.data?.map(f=><div key={f.id} className="flex flex-wrap items-center justify-between gap-2 p-3"><div><p className="text-sm font-medium">{f.original_name}</p><p className="text-xs text-muted-foreground">Rev {f.revision} · {Math.ceil(f.size_bytes/1024)} KB · {f.checkFailed?"Storage check failed":!f.originalAvailable?"Original unavailable / upload pending":f.superseded_at?"Historical revision":"Stored original"}</p></div>{!f.originalAvailable && <Button size="sm" variant="outline" disabled={files.isFetching} onClick={()=>void files.refetch()}>Retry check</Button>}<Button size="sm" variant="outline" disabled={busy||!f.originalAvailable} onClick={async()=>{setBusy(true);setError("");try{const result=await download({data:{fileId:f.id}});window.location.assign(result.url);}catch(e){setError(e instanceof Error?e.message:"Download denied.");}finally{setBusy(false);}}}>Download original</Button></div>)}{!files.data?.length&&<p className="p-3 text-xs text-muted-foreground">No private file has been uploaded for this document.</p>}</div>}
      {canUploadAtStage&&<div className="space-y-2 rounded-lg border border-dashed p-3"><p className="text-xs font-semibold">Add a new file revision to this document · maximum 25 MB</p><div className="flex flex-wrap items-center gap-2"><input ref={fileInput} aria-label="Original document file" type="file" disabled={busy} onChange={e=>setFile(e.target.files?.[0]||null)}/><label className="flex items-center gap-2 text-xs">Revision<select aria-label="File revision" className="rounded border bg-background p-2" value={revision} disabled={busy} onChange={e=>setRevision(e.target.value)}>{revisions.map(r=><option key={r} value={r}>{r}{r===revisions.at(-1)?" · Next":" · Existing package"}</option>)}</select></label><Button size="sm" disabled={busy||!file} onClick={()=>void upload()}>{busy?"Saving…":"Upload revision"}</Button></div>{file&&<p className="text-xs">Selected: {file.name}</p>}<p className="text-xs text-muted-foreground">Earlier originals remain in history. Uploading never grants client access or final approval.</p></div>}
      {canUpload&&!stageAllowsRevision&&currentProject&&<p role="note" className="rounded border border-amber-500/40 bg-amber-500/10 p-3 text-xs">This project-linked document is read-only for revisions until its mapped stage is active or immediately previous. Check the project lifecycle and linked draft parameters above.</p>}
    </div>:<><ResponsiveFilterBar label="Vault project"><CompactFilterSelect label="Project" icon={FolderKanban} value={projectFilter} onChange={setProjectFilter} options={[{value:"all",label:"All projects / common documents"},...projects.map(p=>({value:p.id,label:`${p.reference} · ${p.title}`}))]}/></ResponsiveFilterBar>{canManage&&projectFilter==="all"&&<p className="text-xs text-muted-foreground">Add a common document here, or select a project first to create a project document.</p>}{renderLibrary({documents:projectFilter==="all"?documents:documents.filter(d=>d.projectId===projectFilter),departmentContext:department?.id||null,onSelectDocument:doc=>{setSelected(doc.id);setNotice("");},onUploadFile:openRegistration,readOnlyReason:canManage?undefined:"Your role can view authorized files. Registration and upload require the responsible lead or Admin."})}</>}
    {draftPreviewOpen&&current&&savedDraft&&printableDraft&&<DocumentStandardViewer document={{documentId:current.part||current.id,title:current.title,stage:savedDraftStage,project:savedDraft.projectReference||(savedDraft.projectRecordId?"Project reference not captured":"Common / unlinked"),revision:`Rev ${current.revision||"01"}`,date:"Not effective · unissued",status:"Draft · Unissued",preparedBy:{name:"Not recorded",role:"Author",date:"Not recorded",status:"Pending"},reviewedBy:{name:"Department lead",role:"Reviewer",date:"Awaiting review",status:"Pending"},approvedBy:{name:"Authorized approver",role:"Approver",date:"Awaiting release",status:"Pending"}}} draft={printableDraft} source={printableDraft.snapshot.source??undefined} settings={templateSettings} settingsSourceNotice="Header and footer use this browser’s saved settings; shared settings sync is not verified." onClose={()=>setDraftPreviewOpen(false)}/>}
    <Dialog open={create} onOpenChange={open=>{if(!open&&!busy){if(createdDraft){setSelected(createdDraft.id);setNotice(`${createdDraft.reference} remains a Draft; its original file still needs upload.`);}setCreate(false);setPendingFile(null);setCreatedDraft(null);}}}><DialogContent className="grid max-h-[min(88vh,820px)] w-[calc(100vw-2rem)] max-w-2xl grid-rows-[auto_minmax(0,1fr)] gap-5 overflow-hidden rounded-2xl border-border/80 bg-card p-5 shadow-[0_24px_80px_-24px_hsl(var(--foreground)/0.45)] dark:border-white/30 sm:p-6"><DialogHeader className="min-w-0 gap-1 pr-10 text-left"><DialogTitle className="text-lg font-semibold tracking-tight">Add document</DialogTitle><DialogDescription className="max-w-2xl text-sm leading-relaxed">Add a common document or choose a project, enter its details and original file, then save once. Approval and release are separate.</DialogDescription></DialogHeader>
      <form className="document-form-scroll min-h-0 min-w-0 space-y-4 overflow-y-auto overscroll-contain pr-2 [&>*]:min-w-0 [&_button]:max-w-full [&_button]:truncate [&_input]:max-w-full [&_select]:max-w-full" onSubmit={async e=>{e.preventDefault();if(!department||busy)return;setBusy(true);setError("");try{
        if(pendingFile&&ingestionResult?.checksum){const selectedChecksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await pendingFile.arrayBuffer()))).map(v=>v.toString(16).padStart(2,"0")).join("");if(selectedChecksum!==ingestionResult.checksum)throw new Error("The selected file changed after extraction. Re-select it and review the extracted values again.");}
        if(!createdDraft && nativeSourceRequired && (!sourceFileId || !sourceFiles.some(file=>file.id===sourceFileId))) throw new Error("Choose a current source Gerber revision for this project before saving.");
        let draft=createdDraft;
        if(!draft){registrationRequest.current ||= createUuid();const result=await register({data:{requestId:registrationRequest.current,payload:{title,documentType:kind,scope,departmentId:department.id,...(uploadProfileId?{uploadProfileId}:{}),...(projectId?{projectId}:{}),...(recordId?{recordId}:{}),...(sourceFileId?{sourceFileId}:{}),...(draftSnapshot?{draftSnapshot}:{})}}});draft={id:result.id,reference:result.reference};setCreatedDraft(draft);registrationRequest.current=null;}
        if(!pendingFile){await query.refetch();setSelected(draft.id);setCreate(false);setCreatedDraft(null);setNotice(`${draft.reference} saved as a Draft index. No original file, approval or release is recorded.`);return;}
        await uploadOriginal(draft.id,pendingFile,"01");
        await query.refetch();setSelected(draft.id);setCreate(false);setPendingFile(null);setCreatedDraft(null);setNotice(`${draft.reference} saved with its original file as a Draft. It has not been approved or released.`);
      }catch(e){setError(e instanceof Error?e.message:"The document could not be saved. Your selected file is preserved for retry.");}finally{setBusy(false);}}}>
        <div className="grid gap-3 sm:grid-cols-2"><label className="grid min-w-0 gap-1.5 text-xs font-medium text-foreground">Scope<select disabled={Boolean(createdDraft)} className="h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-sm font-normal shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:border-white/35 disabled:cursor-not-allowed disabled:opacity-60" value={scope} onChange={e=>{const next=e.target.value as typeof scope;setScope(next);setProjectId("");setRecordId("");setSourceFileId("");setSourceFiles([]);}}><option value="common">Common / standards</option><option value="internal">Internal project</option><option value="client">Client project</option><option value="department">Other department work</option></select></label><label className="grid min-w-0 gap-1.5 text-xs font-medium text-foreground">Document type<select disabled={Boolean(createdDraft)} className="h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-sm font-normal shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:border-white/35 disabled:cursor-not-allowed disabled:opacity-60" value={kind} onChange={e=>{setKind(e.target.value);setSourceFileId("");setSourceFiles([]);}}>{documentKindsForDepartment.map(k=><option key={k}>{k}</option>)}</select></label></div>
        {kind==="HR Letter"&&<p role="note" className="rounded border border-primary/30 bg-primary/5 p-2 text-xs">HR/HROPS originals stay in the controlled Vault. Upload verifies the stored file’s integrity; it does not issue the letter. HR review and the employee’s acknowledgement remain separate steps.</p>}
        {(scope==="internal"||scope==="client")&&<SharedMasterSelect label="Project" required value={projectId} disabled={Boolean(createdDraft)} onChange={id=>{setProjectId(id);setRecordId("");setSourceFileId("");setSourceFiles([]);}} options={projects.map(p=>({value:p.id,label:`${p.reference} · ${p.title}`}))}/>}
        <label className="grid gap-1.5 text-xs font-medium text-foreground">Title<input required disabled={Boolean(createdDraft)} maxLength={300} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal shadow-sm outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:border-white/35 disabled:cursor-not-allowed disabled:opacity-60" value={title} onChange={e=>setTitle(e.target.value)}/></label>
        {projectId&&(scope==="internal"||scope==="client")&&<SharedMasterSelect label="Related record (optional)" value={recordId} disabled={Boolean(createdDraft)} onChange={setRecordId} options={vaultRelatedRecords(records,projectId).filter(r=>isSelectableMasterStatus(r.status)).map(r=>({value:r.id,label:`${r.reference} · ${r.title}`}))}/>}
        <label className="grid gap-1.5 text-xs font-medium text-foreground">Draft template<select disabled={Boolean(createdDraft)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:border-white/35 disabled:cursor-not-allowed disabled:opacity-60" value={draftTemplate||inferredDraftType||""} onChange={e=>setDraftTemplate(e.target.value)}><option value="">Auto-detect from title and related record</option>{Object.keys(DOCUMENT_FORMATS).sort().map(code=><option key={code} value={code}>{code}</option>)}</select></label>
        {generatedDraft.supported&&<details className="rounded-lg border bg-muted/20 p-3 text-xs"><summary className="cursor-pointer font-semibold">Draft preview · {generatedDraft.type} · {generatedDraft.completionPercentage}% fields sourced</summary><p className="mt-2 text-muted-foreground">Template {generatedDraft.templateVersion} · {generatedDraft.catalogueFamilyId||"No catalogue family"} · {generatedDraft.missingFields.length} fields need owner input. This remains an unissued draft.</p><div className="mt-2 max-h-40 space-y-2 overflow-auto">{generatedDraft.sections.map(section=><div key={section.title}><p className="font-medium">{section.title}</p>{section.rows.map(([field,value,source])=><p key={field}><span className="font-medium">{field}:</span> {value} <span className="text-muted-foreground">({source})</span></p>)}</div>)}</div></details>}
        {!generatedDraft.supported&&<p className="text-xs text-muted-foreground">No matching auto-draft template was found. Choose a template above or upload the controlled original; the system will not invent document values.</p>}
        {nativeSourceRequired&&<>{!projectId&&<p role="note" className="rounded border border-amber-500/40 bg-amber-500/10 p-3 text-xs">Panel ZIP and Stencil PCB fab need a project and its current Gerber source revision. Choose Internal project or Client project first.</p>}<SharedMasterSelect label="Source Gerber revision" required value={sourceFileId} disabled={Boolean(createdDraft)||sourceFilesStatus!=="ready"} onChange={setSourceFileId} options={sourceFiles.map(f=>({value:f.id,label:f.label}))}/>{projectId&&sourceFilesStatus==="loading"&&<p role="status" className="text-xs text-muted-foreground">Checking current Gerber revisions for this project…</p>}{projectId&&sourceFilesStatus==="ready"&&!sourceFiles.length&&<p role="note" className="rounded border border-amber-500/40 bg-amber-500/10 p-3 text-xs">No current Gerber revision is linked to this project. Register a Gerber ZIP and upload its original file first. Panel ZIP and Stencil PCB fab drafts stay unavailable until then.</p>}{projectId&&sourceFilesStatus==="error"&&<p role="alert" className="text-xs text-destructive">Gerber revisions could not be checked. Retry after the document list is available.</p>}</>}
        <label className="grid gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-3 text-xs font-medium text-foreground transition hover:border-primary/50 hover:bg-muted/35 dark:border-white/35 sm:p-4">Original file <span className="font-normal text-muted-foreground">Optional for a metadata-only draft</span><input aria-label="Original document file" className="block w-full cursor-pointer rounded-lg border border-border/80 bg-background px-2 py-2.5 text-xs font-normal text-muted-foreground shadow-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-secondary-foreground hover:file:bg-secondary/80 dark:border-white/30 disabled:cursor-not-allowed disabled:opacity-60" type="file" disabled={busy||Boolean(createdDraft)} onChange={e=>{const next=e.target.files?.[0]||null;setPendingFile(next);if(next&&!title)setTitle(next.name.replace(/\.[^.]+$/,""));}}/></label>
        {pendingFile&&<p className="text-xs text-muted-foreground">Selected: {pendingFile.name} · {(pendingFile.size/1024).toFixed(1)} KB</p>}{pendingFile&&<div className="rounded border bg-muted/20 p-3 text-xs"><p className="font-semibold">Smart Upload extraction and review</p>{ingestionBusy?<p role="status">Reading supported text/table fields and calculating SHA-256…</p>:ingestionResult?<><p>{ingestionResult.summaryMessage} · {ingestionResult.status} · SHA-256 {ingestionResult.checksum}</p>{ingestionResult.warnings.map((warning,index)=><p key={index} className="text-amber-700">{warning}</p>)}{matchSummary&&<p>Canonical matches — Project: {matchSummary.projectResolution.status}{matchSummary.projectResolution.matchedReference?` (${matchSummary.projectResolution.matchedReference})`:""}; Customer: {matchSummary.customerResolution.status}; Supplier: {matchSummary.supplierResolution.status}. Matches never auto-link the document.</p>}{ingestionResult.extractedFields.length>0?<div className="mt-2 max-h-40 space-y-1 overflow-auto">{ingestionResult.extractedFields.slice(0,40).map(field=><label key={field.id} className="grid gap-1 rounded bg-background p-2"><span className="font-medium">{field.label} · {field.confidence} · {field.provenance.sourceFile}{field.provenance.row?` row ${field.provenance.row}`:""}{field.provenance.line?` line ${field.provenance.line}`:""}{field.provenance.locator?` · ${field.provenance.locator}`:""}</span><input className="rounded border bg-background p-1" value={field.value} onChange={event=>setIngestionResult(previous=>previous?{...previous,extractedFields:previous.extractedFields.map(item=>item.id===field.id?{...item,value:event.target.value}:item)}:null)}/></label>)}</div>:<p>No structured values were extracted; the original remains available for manual review.</p>}</>:<p role="alert">Extraction review is unavailable; you can keep the original as a Draft and review it manually.</p>}<p className="mt-2 text-muted-foreground">Only source-backed values are shown. Saving records a Draft and review provenance; no approval, release, PO, payment, stock update, or lifecycle change occurs.</p></div>}{!pendingFile&&!createdDraft&&<p className="text-xs text-muted-foreground">Save a metadata-only Draft now, or attach the original file in this same step. No sample file is created.</p>}{createdDraft&&<p className="text-xs text-muted-foreground">Draft {createdDraft.reference} is registered. Retry uploads this same file without making another record.</p>}{error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border/70 bg-card/95 pt-3 backdrop-blur supports-[backdrop-filter]:bg-card/85"><Button type="button" variant="outline" disabled={busy} onClick={()=>{if(createdDraft){setSelected(createdDraft.id);setNotice(`${createdDraft.reference} remains a Draft; its original file still needs upload.`);}setCreate(false);setPendingFile(null);setCreatedDraft(null);}}>Cancel</Button><Button disabled={busy||ingestionBusy||!title.trim()||((scope==="client"||scope==="internal")&&!projectId)||(nativeSourceRequired&&!sourceFileId)}>{busy?pendingFile?"Saving document & uploading…":"Saving Draft…":createdDraft?"Retry original upload":pendingFile?"Save document & upload original":"Save Draft without original"}</Button></div>
      </form></DialogContent></Dialog>
  </section>;
}
