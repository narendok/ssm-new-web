import { readPublishedDocumentBranding } from "./document-branding.functions";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { lifecycleIntakeTemplates } from "./lifecycle-intake-drafts";
import { isHardwareRequirementDraft } from "./hardware-requirement-trace";
import { engineeringOriginalTypes } from "./engineering-originals";

export type SerializableJson = string | number | boolean | null | SerializableJson[] | { [key:string]:SerializableJson };
const jsonValue:z.ZodType<SerializableJson>=z.lazy(()=>z.union([z.string(),z.number(),z.boolean(),z.null(),z.array(jsonValue),z.record(jsonValue)]));
const document = z.object({id:z.string().uuid(),department_id:z.string().uuid().nullable(),record_id:z.string().uuid().nullable(),title:z.string(),document_type:z.string(),metadata:z.record(jsonValue),updated_at:z.string()});
export type VaultDocument = z.infer<typeof document> & {
  registration?: { at: string; by: string | null };
};
export const getSharedVaultDocuments=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async({context}):Promise<VaultDocument[]>=>{
  const result=await context.supabase.from("documents").select("id,department_id,record_id,title,document_type,metadata,updated_at,organization_id,created_by,created_at").order("updated_at",{ascending:false});
  if(result.error)throw new Error(result.error.message);
  const rows = result.data ?? [];
  if (!rows.length) return [];
  const { data: authors } = await context.supabase.from("organization_members")
    .select("organization_id,user_id,display_name")
    .in("organization_id", [...new Set(rows.map(row => row.organization_id))])
    .in("user_id", [...new Set(rows.map(row => row.created_by))]);
  const names = new Map(authors?.map(author => [author.organization_id + "/" + author.user_id, author.display_name]));
  return rows.map(row => ({
    ...document.parse(row),
    registration: { at: row.created_at, by: names.get(row.organization_id + "/" + row.created_by) || null },
  }));
});
const draftSnapshot=z.record(jsonValue).superRefine((value,ctx)=>{
  const hardwareWithBaseline =
    typeof value["templateType"] === "string" &&
    (isHardwareRequirementDraft(value["templateType"]) ||
      lifecycleIntakeTemplates.has(value["templateType"])) &&
    value["requirementBaseline"] !== null &&
    typeof value["requirementBaseline"] === "object" &&
    !Array.isArray(value["requirementBaseline"]);
  const serialized = JSON.stringify(value);
  const tooLarge = hardwareWithBaseline
    ? new TextEncoder().encode(serialized).byteLength > 8 * 1024 * 1024
    : serialized.length > 10000;
  if(tooLarge)ctx.addIssue({code:"custom",message:"Draft snapshot is too large."});
  if(value["releaseStatus"]!=="Unissued")ctx.addIssue({code:"custom",message:"Generated drafts must remain unissued."});
  if(value["priorDraft"] !== undefined && !z.object({documentId:z.string().uuid(),reference:z.string().min(1).max(200)}).safeParse(value["priorDraft"]).success)
    ctx.addIssue({code:"custom",message:"The prior draft reference is invalid."});
});
const registration=z.object({title:z.string().trim().min(1).max(300),documentType:z.string().trim().min(1).max(100),scope:z.enum(["common","internal","client","department"]),departmentId:z.string().uuid(),uploadProfileId:z.string().trim().min(1).max(100).optional(),recordId:z.string().uuid().optional(),projectId:z.string().uuid().optional(),sourceFileId:z.string().uuid().optional(),draftSnapshot:draftSnapshot.optional()});
export const registerSharedDocument=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(z.object({payload:registration,requestId:z.string().uuid()})).handler(async({data,context}):Promise<{id:string;reference:string;status:string}>=>{
  if (engineeringOriginalTypes.unitTest.some(type => type === data.payload.documentType) &&
    (data.payload.scope !== "internal" || !data.payload.projectId || !data.payload.recordId)) {
    throw Error("Unit test evidence requires an internal project and a related test record.");
  }
  const next=data.payload.draftSnapshot;
  const template = typeof next?.["templateType"] === "string" ? next["templateType"].trim().toUpperCase() : "";
  if ((isHardwareRequirementDraft(template) || lifecycleIntakeTemplates.has(template)) && data.payload.scope !== "internal") {
    throw Error("This generated draft requires internal project scope.");
  }
  const prior=next?.["priorDraft"];
  if(prior && typeof prior==="object" && !Array.isArray(prior) && typeof prior["documentId"]==="string"){
    const result=await context.supabase.from("documents").select("department_id,metadata").eq("id",prior["documentId"]).single();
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
  }
  const profile = next?.["requirementBaseline"] && isHardwareRequirementDraft(template)
    ? (await readPublishedDocumentBranding(context.supabase)).profile : null;
  const payload = profile && next
    ? { ...data.payload, draftSnapshot: { ...next, branding: profile.settings, brandingVersion: profile.version } }
    : data.payload;
  const rpc=context.supabase as unknown as {rpc(name:string,args:Record<string,Json>):Promise<{data:Json;error:{message:string}|null}>};
  const result=await rpc.rpc("register_controlled_document",{p_payload:payload as Json,p_request_id:data.requestId});
  if(result.error)throw new Error(result.error.message);
  return z.object({id:z.string().uuid(),reference:z.string(),status:z.literal("Draft")}).parse(result.data);
});
