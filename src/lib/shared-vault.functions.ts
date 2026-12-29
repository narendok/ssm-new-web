import {compactBom} from "./bom-storage";
import {revisedSarSections} from "./sar-source-revision";
import {isNarrative} from "./document-section-heading";
import {assertNarrativeSources} from "./narrative-revision";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { lifecycleIntakeTemplates } from "./lifecycle-intake-drafts";
import { isHardwareRequirementDraft, permittedHardwareDraftDepartments } from "./hardware-requirement-trace";
import { engineeringOriginalTypes } from "./engineering-originals";

export type SerializableJson = string | number | boolean | null | SerializableJson[] | { [key:string]:SerializableJson };
const jsonValue:z.ZodType<SerializableJson>=z.lazy(()=>z.union([z.string(),z.number(),z.boolean(),z.null(),z.array(jsonValue),z.record(jsonValue)]));
const document = z.object({id:z.string().uuid(),department_id:z.string().uuid().nullable(),record_id:z.string().uuid().nullable(),title:z.string(),document_type:z.string(),metadata:z.record(jsonValue),updated_at:z.string()});
export type VaultDocument = z.infer<typeof document>;
const vaultProject = z.object({
  id:z.string().uuid(), department_id:z.string().uuid().nullable(), reference:z.string(), title:z.string(),
  type:z.literal("Project"), status:z.string(), stage:z.string().nullable(),
  fields:z.record(z.string()),
});
const vaultDepartment = z.object({id:z.string().uuid(),code:z.string(),name:z.string(),active:z.boolean(),lead_member_id:z.string().uuid().nullable()});
const vaultSummaryInput = z.object({organizationId:z.string().uuid()});
export const getSharedVaultProjectOptions=createServerFn({method:"GET"})
  .middleware([requireSupabaseAuth])
  .inputValidator(vaultSummaryInput)
  .handler(async({context,data})=>{
    const membership=await context.supabase.from("organization_members").select("id")
      .eq("organization_id",data.organizationId).eq("user_id",context.userId).eq("active",true).maybeSingle();
    if(membership.error||!membership.data)throw new Error("Vault project access is unavailable for this organization.");
    const [projectResult,departmentResult]=await Promise.all([
      context.supabase.from("operational_records")
        .select("id,department_id,reference,title,status,stage,current_stage:fields->>currentStage,lifecycle_stage:fields->>lifecycleStage,company_phase:fields->>companyPhase,track:fields->>track,project_track:fields->>projectTrack")
        .eq("organization_id",data.organizationId).eq("record_type","Project").is("archived_at",null).order("updated_at",{ascending:false}).limit(500),
      context.supabase.from("departments").select("id,code,name,active,lead_member_id")
        .eq("organization_id",data.organizationId).eq("active",true).order("sort_order",{ascending:true}),
    ]);
    if(projectResult.error)throw new Error(projectResult.error.message);
    if(departmentResult.error)throw new Error(departmentResult.error.message);
    const projects=(projectResult.data??[]).map(row=>vaultProject.parse({
      ...row,type:"Project",fields:Object.fromEntries([
        ["currentStage",row.current_stage],["lifecycleStage",row.lifecycle_stage],["companyPhase",row.company_phase],
        ["track",row.track],["projectTrack",row.project_track],
      ].filter((entry):entry is [string,string]=>typeof entry[1]==="string"&&entry[1].length>0)),
    }));
    return {projects,departments:(departmentResult.data??[]).map(row=>vaultDepartment.parse(row))};
  });
export const getSharedVaultDocumentContext=createServerFn({method:"GET"})
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({organizationId:z.string().uuid(),projectId:z.string().uuid().nullable(),recordId:z.string().uuid().nullable()}))
  .handler(async({context,data})=>{
    const membership=await context.supabase.from("organization_members").select("id")
      .eq("organization_id",data.organizationId).eq("user_id",context.userId).eq("active",true).maybeSingle();
    if(membership.error||!membership.data)throw new Error("Vault document context is unavailable for this organization.");
    // The Vault only needs a small lifecycle projection here. Reading the whole
    // `fields` JSON blob pulled large requirement catalogues into every document
    // detail response (and repeated them on reload). Keep this query bounded to
    // the values used by stage gating and the compact source-context panel.
    const contextFields="current_stage:fields->>currentStage,lifecycle_stage:fields->>lifecycleStage,company_phase:fields->>companyPhase,record_stage:fields->>recordStage,stage_code:fields->>stageCode,project_id:fields->>projectId,project_code:fields->>projectCode";
    const contextColumns=`id,department_id,record_type,reference,title,status,stage,${contextFields}`;
    const [projectResult,sourceResult,taskResult]=await Promise.all([
      data.projectId ? context.supabase.from("operational_records")
        .select(contextColumns)
        .eq("organization_id",data.organizationId).eq("id",data.projectId).eq("record_type","Project").is("archived_at",null).maybeSingle() : Promise.resolve({data:null,error:null}),
      data.recordId ? context.supabase.from("operational_records")
        .select(contextColumns)
        .eq("organization_id",data.organizationId).eq("id",data.recordId).is("archived_at",null).maybeSingle() : Promise.resolve({data:null,error:null}),
      data.projectId ? context.supabase.from("tasks").select("stage_code")
        .eq("organization_id",data.organizationId).eq("record_id",data.projectId).neq("status","Cancelled") : Promise.resolve({data:[],error:null}),
    ]);
    if(projectResult.error)throw new Error(projectResult.error.message);
    if(sourceResult.error)throw new Error(sourceResult.error.message);
    if(taskResult.error)throw new Error(taskResult.error.message);
    const toRecord=(row:NonNullable<typeof projectResult.data>)=>({
      id:row.id,reference:row.reference,title:row.title,type:row.record_type,status:row.status,
      department_id:row.department_id,
      fields:Object.fromEntries([
        ["currentStage",row.current_stage],["lifecycleStage",row.lifecycle_stage],["companyPhase",row.company_phase],
        ["recordStage",row.record_stage],["stageCode",row.stage_code],
        ["projectId",row.project_id],["projectCode",row.project_code],
      ].filter((entry):entry is [string,string]=>typeof entry[1]==="string"&&entry[1].length>0)),
    });
    return {
      project:projectResult.data ? toRecord(projectResult.data) : null,
      source:sourceResult.data&&sourceResult.data.record_type!=="Project" ? toRecord(sourceResult.data) : null,
      taskStageCodes:[...new Set((taskResult.data??[]).map(row=>row.stage_code).filter((code):code is string=>typeof code==="string"&&!!code))],
    };
  });
export const getSharedVaultRegistration = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ documentId: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const registration = await context.supabase.from("documents")
      .select("created_at,created_by,organization_id").eq("id", data.documentId).maybeSingle();
    if (registration.error) throw new Error(registration.error.message);
    if (!registration.data) return null;
    const { created_at, created_by, organization_id } = registration.data;
    const author = await context.supabase.from("organization_members").select("display_name")
      .eq("organization_id", organization_id).eq("user_id", created_by).maybeSingle();
    return { at: created_at, by: author.data?.display_name || null };
  });
export const getSharedVaultDocuments=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async({context}):Promise<VaultDocument[]>=>{
  const result=await context.supabase.from("documents").select("id,department_id,record_id,title,document_type,project:metadata->>projectId,scope:metadata->>scope,reference:metadata->>reference,revision:metadata->>revision,draft_stage:metadata->draftSnapshot->>projectStage,draft_type:metadata->draftSnapshot->>templateType,first_section:metadata->draftSnapshot->sections->0->>title,draft_release:metadata->draftSnapshot->>releaseStatus,requirements_revision:metadata->draftSnapshot->requirementBaseline->>revision,prior_id:metadata->draftSnapshot->priorDraft->>documentId,prior_ref:metadata->draftSnapshot->priorDraft->>reference,saved_requirement_baseline:metadata->draftSnapshot->requirementBaseline,updated_at").order("updated_at",{ascending:false});
  if(result.error)throw new Error(result.error.message);
  const rows = result.data ?? [];
  return rows.map(row => document.parse({
      ...row,
      metadata: { projectId: row.project, scope: row.scope, reference: row.reference, revision: row.revision, draftType: row.draft_type, draftStage: row.draft_stage, firstSection: row.first_section, draftReleaseStatus: row.draft_release, requirementRevision: row.requirements_revision == null ? null : Number(row.requirements_revision), ...(row.prior_id ? {priorId:row.prior_id,priorRef:row.prior_ref} : {}), savedRequirementBaseline: row.saved_requirement_baseline },
  }));
});

export const getSharedVaultDraft = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ documentId: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const result = await context.supabase.from("documents")
      .select("snapshot:metadata->draftSnapshot")
      .eq("id", data.documentId)
      .single();
    if (result.error) throw new Error(result.error.message);
    return result.data.snapshot;
  });
const draftSnapshot=z.record(jsonValue).superRefine((value,ctx)=>{
  const largeBaselineDraftType =
    typeof value["templateType"] === "string" &&
    (isHardwareRequirementDraft(value["templateType"]) ||
      lifecycleIntakeTemplates.has(value["templateType"]) ||
      value["templateType"] === "PINOUT-REFERENCE" || value["templateType"] === "BOT-REFERENCE" || value["templateType"] === "ASSEMBLY-REFERENCE" || value["templateType"] === "OTA-GUIDE" ||
      value["templateType"] === "KEY-PARTS" ||
      value["templateType"] === "AIS140-INSTALL-GUIDE" ||
      value["templateType"] === "EOL-SOP" ||
      value["templateType"] === "DATASHEET") &&
    value["requirementBaseline"] !== null &&
    typeof value["requirementBaseline"] === "object" &&
    !Array.isArray(value["requirementBaseline"]);
  const serialized = JSON.stringify(value);
  const tooLarge = largeBaselineDraftType
    ? new TextEncoder().encode(serialized).byteLength > 8 * 1024 * 1024
    : serialized.length > 10000;
  if(tooLarge)ctx.addIssue({code:"custom",message:"Draft snapshot is too large."});
  if(value["releaseStatus"]!=="Unissued")ctx.addIssue({code:"custom",message:"Generated drafts must remain unissued."});
  if(value["priorDraft"] !== undefined && !z.object({documentId:z.string().uuid(),reference:z.string().min(1).max(200)}).safeParse(value["priorDraft"]).success)
    ctx.addIssue({code:"custom",message:"The prior draft reference is invalid."});
});
const registration=z.object({title:z.string().trim().min(1).max(300),documentType:z.string().trim().min(1).max(100),scope:z.enum(["common","internal","client","department"]),departmentId:z.string().uuid(),uploadProfileId:z.string().trim().min(1).max(100).optional(),recordId:z.string().uuid().optional(),projectId:z.string().uuid().optional(),sourceFileId:z.string().uuid().optional(),draftSnapshot:draftSnapshot.optional()});
export const registerSharedDocument=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(z.object({payload:registration,requestId:z.string().uuid(),sourceUpdates:z.array(z.object({from:z.string().uuid(),to:z.string().uuid()})).min(1).max(4).optional()})).handler(async({data,context}):Promise<{id:string;reference:string;status:string}>=>{
  if (engineeringOriginalTypes.unitTest.some(type => type === data.payload.documentType) &&
    (data.payload.scope !== "internal" || !data.payload.projectId || !data.payload.recordId)) {
    throw Error("Unit test evidence requires an internal project and a related test record.");
  }
  const next=data.payload.draftSnapshot;
  const template = typeof next?.["templateType"] === "string" ? next["templateType"].trim().toUpperCase() : "";
  if ((isHardwareRequirementDraft(template) || lifecycleIntakeTemplates.has(template) || template === "OTA-GUIDE" || template === "DATASHEET") && data.payload.scope !== "internal") {
    throw Error("This generated draft requires internal project scope.");
  }
  if (template === "UNIT-EVIDENCE") {
    const owner = await context.supabase.from("departments").select("code").eq("id",data.payload.departmentId).eq("active",true).maybeSingle();
    if (owner.error || !owner.data || !permittedHardwareDraftDepartments(template,[owner.data.code]).length)
      throw Error("Unit evidence must belong to an active QA or EMF department.");
  }
  const baselineBoundTemplate = (template === "BRINGUP-SOP" && Boolean(next?.["requirementBaseline"])) || isHardwareRequirementDraft(template) || new Set([
    "ARCH", "DVP-PLAN", "TECH-PRS", "EHW-PRS", "OTA-GUIDE", "DATASHEET",
    "KEY-PARTS", "AIS140-INSTALL-GUIDE", "EOL-SOP", "PCB-REVIEW", "FW-HANDOFF", "LESSONS-REVIEW", "ECN-REVIEW", "SPEC-DECK", "CLAIMS-REVIEW", "PINOUT-REFERENCE", "BOT-REFERENCE", "ASSEMBLY-REFERENCE",
  ]).has(template);
  if (baselineBoundTemplate) {
    const snapshotProjectId = typeof next?.["projectRecordId"] === "string" ? next["projectRecordId"] : undefined;
    const baseline = next?.["requirementBaseline"];
    const baselineRecord = baseline && typeof baseline === "object" && !Array.isArray(baseline)
      ? baseline as Record<string, SerializableJson> : undefined;
    if (data.payload.scope !== "internal" || !data.payload.projectId || snapshotProjectId !== data.payload.projectId ||
      baselineRecord?.["projectRecordId"] !== data.payload.projectId || typeof baselineRecord?.["sheetId"] !== "string") {
      throw Error("This draft requires an approved requirements baseline for the selected internal project.");
    }
    // The registration RPC performs the authoritative current or audited-history baseline check.
  }
  if (template === "OTA-GUIDE" || template === "DATASHEET") {
    const baseline = next?.["requirementBaseline"];
    const baselineProjectId = baseline && typeof baseline === "object" && !Array.isArray(baseline)
      ? baseline["projectRecordId"] : undefined;
    if (data.payload.scope !== "internal" || !data.payload.projectId ||
      next?.["projectRecordId"] !== data.payload.projectId || baselineProjectId !== data.payload.projectId) {
      throw Error("This AIS140 draft requires an internal project and its approved requirements baseline.");
    }
  }
  if (template === "EOL-SOP" && (data.payload.scope !== "internal" || !data.payload.projectId)) {
    throw Error("The EOL SOP requires an internal project.");
  }
  const prior=next?.["priorDraft"];
  if(data.sourceUpdates && (!prior||template!=="ARCH"||!Array.isArray(next?.["sections"])))
    throw Error("Source updates require a linked SAR draft.");
  if(prior && typeof prior==="object" && !Array.isArray(prior) && typeof prior["documentId"]==="string"){
    const result=await context.supabase.from("documents").select("organization_id,department_id,metadata").eq("id",prior["documentId"]).single();
    if(result.error||!result.data)throw Error("The prior draft is unavailable in your document access.");
    const previous=z.object({
      reference:z.string(),
      scope:z.literal("internal"),
      draftSnapshot:z.object({projectRecordId:z.string().uuid(),templateType:z.string(),releaseStatus:z.literal("Unissued")}),
    }).safeParse(result.data.metadata);
    if(!previous.success||data.payload.scope!=="internal"||result.data.department_id!==data.payload.departmentId||
      previous.data.reference!==prior["reference"]||previous.data.draftSnapshot.projectRecordId!==data.payload.projectId||
      previous.data.draftSnapshot.templateType!==next?.["templateType"])
      throw Error("The prior draft must be an unissued document of the same project, department and template.");
    const metadata=result.data.metadata as Record<string,unknown>;
    assertNarrativeSources(metadata["draftSnapshot"] as Record<string,unknown>,next!);
    if(data.sourceUpdates && next){
      const first=z.array(z.unknown()).parse(next["sections"])[0];
      if(!isNarrative(z.object({title:z.string()}).parse(first).title)) throw Error("Expected a narrative revision.");
      const ids=data.sourceUpdates.flatMap(p=>[p.from,p.to]);
      const sources=await context.supabase.from("documents")
        .select("id,department_id,project:metadata->>projectId,scope:metadata->>scope,reference:metadata->>reference,kind:metadata->draftSnapshot->>templateType,status:metadata->draftSnapshot->>releaseStatus,baseline:metadata->draftSnapshot->requirementBaseline,prior:metadata->draftSnapshot->priorDraft")
        .eq("organization_id",result.data.organization_id).in("id",ids);
      if(sources.error)throw Error("Cannot verify source revisions.");
      const docs=z.array(z.object({id:z.string(),department_id:z.string(),project:z.string(),scope:z.string(),reference:z.string(),kind:z.string(),status:z.string(),baseline:z.record(z.string(),z.unknown()),prior:z.object({documentId:z.string(),reference:z.string()}).nullish()})).parse(sources.data);
      next["sections"]=revisedSarSections(next["sections"],next["requirementBaseline"],data.sourceUpdates,docs);
    }
  }
  const rpc=context.supabase as unknown as {rpc(name:string,args:Record<string,Json>):Promise<{data:Json;error:{message:string}|null}>};
  const payload=next && (template==="PINOUT-REFERENCE"||template==="BOT-REFERENCE"||template==="ASSEMBLY-REFERENCE") ? {...data.payload,draftSnapshot:compactBom(next)} : data.payload;
  const result=await rpc.rpc("register_controlled_document",{p_payload:payload as Json,p_request_id:data.requestId});
  if(result.error)throw new Error(result.error.message);
  return z.object({id:z.string().uuid(),reference:z.string(),status:z.literal("Draft")}).parse(result.data);
});
