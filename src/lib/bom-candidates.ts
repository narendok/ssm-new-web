import {z} from "zod";
export const candidateInput=z.object({
  variant:z.string().trim().min(1).max(80).optional(),
  margin:z.string().trim().min(1).max(200).optional(),
  evidence:z.string().trim().min(1).max(200).optional(),
  reason:z.string().trim().min(5).max(350).optional(),
  alternative:z.string().trim().min(1).max(120).optional(),
  quantity:z.number().int().positive().safe().optional(),
  manufacturer:z.string().trim().min(1).max(80).optional(),
  requirement:z.string().trim().min(1).max(100),
  inventoryId:z.string().uuid().optional(),
  mpn:z.string().trim().regex(/^[a-z0-9][a-z0-9._/+()# -]{0,89}$/i).optional(),
  supplier:z.string().trim().regex(/^[a-z0-9][a-z0-9 .&()-]{0,79}$/i).optional(),
  architectureId:z.string().uuid().optional()
}).refine(p=>p.inventoryId ? !p.mpn&&!p.supplier : !!p.mpn&&!!p.supplier);
export type PickPart=z.infer<typeof candidateInput>;
type Item={id:string;title:string;reference:string;mpn:string|null;category:string|null;subcategory:string|null;available:number;status:string;isDemo:boolean};
export const candidateTitle="Tentative parts for engineering review";
type Master={id:string;reference:string;title:string;status:string;mpn?:string|null|undefined};
export function inventoryMasters(masters:readonly Master[],stock:readonly Item[]){
 const byId=new Map(stock.map(p=>[p.id,p]));
 return masters.filter(p=>["approved","released"].includes(p.status.trim().toLowerCase())).map(p=>{
   const row=byId.get(p.id);
   return {...p,mpn:p.mpn??null,category:row?.category??null,subcategory:row?.subcategory??null,
     available:row?.available??0,isDemo:row?.isDemo??false};
 });
}
export function rankedInventory(items:Item[],query:string,context:string,terms:readonly string[]=[]){
 const tokens=(s:string)=>s.toLowerCase().match(/[a-z0-9]+/g)??[];
 const keys=new Set(tokens(context).filter(w=>w.length>=3&&!/^(the|and|with|for|from|input|yes|only|requirement|function|shall|test|review|data)$/.test(w)));
 if(keys.has("gnss"))keys.add("gps");
 if(keys.has("lte"))keys.add("4g");
 if(keys.has("voltage"))keys.add("regulator");
 const focus=new Set(tokens(terms.join(" ")).filter(w=>w.length>=3&&!/^(module|chip|sensor|receiver|location|tracking|device|board|component|unit|circuit|interface|part|power|for|and|with)$/.test(w)));
 if(focus.has("gnss")||focus.has("gps")){focus.add("gnss");focus.add("gps")}
 if(focus.has("lte"))focus.add("4g")
 return items.filter(p=>!p.isDemo&&!/obsolete|inactive|rejected|retired|blocked/i.test(p.status)).flatMap(item=>{
   const text=[item.title,item.mpn,item.reference,item.category,item.subcategory].join(" ").toLowerCase();
   if(!query.trim().toLowerCase().split(/\s+/).every(t=>text.includes(t)))return [];
   const words=[...new Set(tokens(text))];
   const hits=words.filter(t=>focus.has(t));
   if(terms.length&&!hits.length)return [];
   const reasons=[...hits,...words.filter(t=>keys.has(t)&&!focus.has(t))];
   return [{item,reasons}];
 }).sort((a,b)=>b.reasons.length-a.reasons.length||Number(b.item.available>0)-Number(a.item.available>0)||a.item.title.localeCompare(b.item.title));
}
export function addCandidate(sections:{title:string;rows:string[][]}[],pick:PickPart,items:Item[],sar?:string){
 const choice=candidateInput.parse(pick);
 const field=sections.find(s=>s.title==="Locked targets / AI off")?.rows.find(([k])=>k?.split(" - ")[0]===choice.requirement);
 if(!field?.[1])throw Error("Choose a locked requirement.");
 const item=choice.inventoryId?rankedInventory(items,"","").find(p=>p.item.id===choice.inventoryId)?.item:undefined;
 if(choice.inventoryId&&!item)throw Error("Inventory part unavailable. Refresh the catalogue.");
 const code=item?.mpn?.trim()||item?.reference||choice.mpn!;
 const prior=sections.find(s=>s.title===candidateTitle)?.rows??[];
 if(prior.some(row=>row[0]?.toUpperCase()===code.toUpperCase()))throw Error("Part already listed in this draft.");
 const source=item?"Inventory · "+item.reference+" · "+item.title:"Supplier lead · "+choice.supplier+" · unverified";
 const analysis=choice.reason?[
   "Selection reason: "+choice.reason,
   "Alternative: "+(choice.alternative||"Review required"),
   ...(choice.variant?["Variant: "+choice.variant]:[]),
   ...(choice.margin||choice.evidence?["Proposed margin: "+(choice.margin||"Review required"),"Evidence reference (unverified): "+(choice.evidence||"Missing")]:[]),
   "Manufacturer: "+(choice.manufacturer||"Unconfirmed"),
   "Qty per unit: "+(choice.quantity??"Undecided"),
   "Engineering and Purchasing review required"
 ].join("\n"):"";
 const row=[code,source+" · Tentative only"+(analysis?"\n"+analysis:""),field.join(" · ")+(sar?" · SAR "+sar:"")];
 return [...sections.filter(s=>s.title!==candidateTitle),{title:candidateTitle,rows:[...prior,row]}];
}

export function supplierLeads(sections:readonly {title:string;rows:string[][]}[]){
 return (sections.find(s=>s.title===candidateTitle)?.rows??[]).flatMap(([mpn,notes,trace])=>{
   const supplier=notes?.match(/^Supplier lead · (.+?) · unverified · Tentative only\nSelection reason: .+/)?.[1];
   const master=trace?.match(/^(INT-\d{4}) - /)?.[1];
   return mpn&&supplier&&master?[{mpn,supplier,master,notes,trace}]:[];
 });
}

export function purchasingFields(lead:ReturnType<typeof supplierLeads>[number],sheet:{
 custom_parameters:{id:string;label:string}[];parameter_values:Record<string,{finalValue?:string|undefined;required?:boolean|undefined}>
}){
 const params=sheet.custom_parameters.filter(p=>p.label.startsWith(lead.master+" · "));
 const param=params[0],value=param&&sheet.parameter_values[param.id];
 if(!param||params.length!==1||!value?.finalValue?.trim()||value.required===false)throw Error("Missing or ambiguous locked requirement.");
 const target=param.label.replace(" · "," - ")+" · "+value.finalValue;
 if(lead.trace!==target&&!lead.trace.startsWith(target+" · SAR "))throw Error("Candidate differs from the locked requirement.");
 return {customerRequirementParameterId:param.id,customerRequirementLabel:param.label,customerRequirementValue:value.finalValue};
}

type ReviewData=Pick<import("./shared-test.schema").SharedTestSnapshot,"records"|"approvals"|"departments">;
export function purchasingStatus(data:ReviewData,documentId:string,baseline:{sheetId:string;version:number;projectRecordId:string},lead:ReturnType<typeof supplierLeads>[number]){
 const samePart=data.records.filter(({record_type,fields:f})=>record_type==="Part"&&
   f["projectId"]===baseline.projectRecordId&&f["mpn"]===lead.mpn&&
   f["customerRequirementSheetId"]===baseline.sheetId&&f["customerRequirementVersion"]===baseline.version&&
   f["supplierLead"]===lead.supplier&&String(f["customerRequirementLabel"]).startsWith(lead.master+" · "));
 const exact=samePart.filter(r=>r.fields["bomDraftId"]===documentId);
 if(!exact.length)return samePart.length?"Other BOM revision · review separately":undefined;
 if(exact.length>1)return "Multiple part requests · reconcile with Purchasing";
 const record=exact[0]!;
 const pur=data.departments.find(d=>d.code==="PUR")?.id;
 const reviews=data.approvals.filter(a=>pur&&a.record_id===record.id&&a.reviewer_department_id===pur)
   .sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
 const latest=reviews[0];
 const status=latest&&!reviews.some(r=>r.updated_at===latest.updated_at&&r.outcome!==latest.outcome)
   ?latest.outcome:"review not confirmed";
 return record.reference+" · Purchasing "+status;
}
