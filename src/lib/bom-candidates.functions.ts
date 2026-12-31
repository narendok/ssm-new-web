import {createServerFn} from "@tanstack/react-start";
import {z} from "zod";
import {requireSupabaseAuth} from "@/integrations/supabase/auth-middleware";
import {sharedTestSnapshotSchema} from "./shared-test.schema";
import {candidateInput,addCandidate,inventoryMasters} from "./bom-candidates";
import type {Json} from "@/integrations/supabase/types";

const input=z.object({documentId:z.string().uuid(),requestId:z.string().uuid(),pick:candidateInput.refine(p=>!!p.reason,"Add a selection reason.")});
export const saveBomCandidate=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(input).handler(async({data,context})=>{
 const db=context.supabase;
 if(import.meta.env.MODE!=="staging"||import.meta.env["VITE_SUPABASE_PROJECT_ID"]!=="nbmsfpdwpbfawxnfcdlo")throw Error("Shared TEST only.");
 const m=(await db.rpc("resolve_test_membership")).data?.[0];
 if(!m||m.is_client||!["admin","department_lead"].includes(m.role))throw Error("An owning lead or admin is required.");
 const read=async(id:string,kind:string)=>{
   const {data:d}=await db.from("documents").select("department_id,document_type,title,metadata").eq("organization_id",m.organization_id).eq("id",id).single();
   const meta=z.object({scope:z.literal("internal"),reference:z.string(),projectId:z.string().uuid(),draftSnapshot:z.object({
     projectRecordId:z.string().uuid(),templateType:z.literal(kind),releaseStatus:z.literal("Unissued"),sourceRecordId:z.string().uuid().nullish(),
     requirementBaseline:z.object({sheetId:z.string(),version:z.number(),revision:z.number(),projectRecordId:z.string()}).passthrough(),
     sections:z.array(z.object({title:z.string(),rows:z.array(z.array(z.string()))}).passthrough())
   }).passthrough()}).safeParse(d?.metadata);
   if(!d?.department_id||!meta.success||meta.data.projectId!==meta.data.draftSnapshot.projectRecordId)throw Error("Internal draft unavailable.");
   return {...d,meta:meta.data};
 };
 const doc=await read(data.documentId,"BOM"),original=doc.meta.draftSnapshot,b=original.requirementBaseline;
 if(m.role!=="admin"&&!(await db.from("departments").select("id").eq("organization_id",m.organization_id).eq("id",doc.department_id!).eq("lead_member_id",m.membership_id).eq("active",true).maybeSingle()).data)throw Error("Only the owning lead may add parts.");
 const rpc=db as unknown as {rpc:(name:string,args?:Record<string,Json>)=>Promise<{data:unknown,error:{message:string}|null}>};
 const sheets=z.object({sheets:z.array(z.object({id:z.string(),status:z.string(),project_record_id:z.string().nullable(),version:z.number(),revision:z.number()}))}).parse((await rpc.rpc("get_project_input_sheets")).data);
 if(!sheets.sheets.some(s=>s.id===b.sheetId&&s.status==="Approved"&&s.project_record_id===original.projectRecordId&&s.project_record_id===b.projectRecordId&&s.version===b.version&&s.revision===b.revision))throw Error("Reopen the current locked baseline.");
 let sar:string|undefined;
 if(data.pick.architectureId){
   const other=await read(data.pick.architectureId,"ARCH"),base=other.meta.draftSnapshot.requirementBaseline;
   if(other.meta.projectId!==doc.meta.projectId||base.sheetId!==b.sheetId||base.version!==b.version||base.revision!==b.revision)throw Error("Architecture baseline mismatch.");
   sar=other.meta.reference;
 }
 const items=data.pick.inventoryId?inventoryMasters(sharedTestSnapshotSchema.parse((await rpc.rpc("get_shared_test_workspace")).data).partOptions,[]):[];
 const sections=addCandidate(original.sections,data.pick,items,sar);
 const snapshot={...original,sections,priorDraft:{documentId:data.documentId,reference:doc.meta.reference}};
 const payload={title:doc.title,documentType:doc.document_type,departmentId:doc.department_id,projectId:doc.meta.projectId,scope:"internal",recordId:original.sourceRecordId,draftSnapshot:snapshot};
 const result=await rpc.rpc("register_controlled_document",{p_payload:payload as Json,p_request_id:data.requestId});
 if(result.error)throw Error(result.error.message);
 return z.object({id:z.string().uuid(),reference:z.string()}).parse(result.data);
});

export const searchMouserCandidate=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(z.object({mpn:z.string().trim().min(2).max(80)})).handler(async({data,context})=>{
 const m=(await context.supabase.rpc("resolve_test_membership")).data?.[0];
 if(import.meta.env.MODE!=="staging"||!m||m.is_client||!["admin","department_lead"].includes(m.role))throw Error("Internal TEST access required.");
 const key=process.env["MOUSER_API_KEY"];
 if(!key)throw Error("Mouser API key unavailable. Enter the supplier and part number manually.");
 const r=await fetch("https://api.mouser.com/api/v1/search/partnumber?apiKey="+encodeURIComponent(key),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({SearchByPartRequest:{mouserPartNumber:data.mpn,partSearchOptions:"Exact"}}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Mouser lookup unavailable.");
 const result=await r.json() as {SearchResults?:{Parts?:{ManufacturerPartNumber:string;Manufacturer:string;Description:string}[]}};
 const part=result.SearchResults?.Parts?.find(p=>p.ManufacturerPartNumber?.toUpperCase()===data.mpn.toUpperCase());
 if(!part)throw Error("No exact manufacturer part number returned.");
 return {mpn:part.ManufacturerPartNumber,description:[part.Manufacturer,part.Description].join(" · ")};
});
