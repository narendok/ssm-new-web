import {useState} from "react";
import {refineAis140} from "@/lib/ais140-refinement.functions";
import {refinementInput} from "@/lib/ais140-refinement";
import {useQuery} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {Button} from "@/components/ui/button";
import {AddInventoryPartButton, InventoryPartAdd} from "./InventoryPartAdd";
import {getSharedTestWorkspace} from "@/lib/shared-test.functions";
import {getSharedInventoryPartCatalog} from "@/lib/shared-inventory.functions";
import {getSharedVaultDraft} from "@/lib/shared-vault.functions";
import {parseVaultDraftSnapshot,type VaultDraftSnapshot} from "@/lib/shared-vault";
import {saveBomCandidate,searchMouserCandidate} from "@/lib/bom-candidates.functions";
import {supplierLeads,inventoryMasters,rankedInventory,candidateInput,type PickPart} from "@/lib/bom-candidates";

export function BomPartPicker({draft,id,scope,architectures,onSaved}:{
 draft:VaultDraftSnapshot;id:string;scope:string[];architectures:{id:string;ref:string}[];
 onSaved:(result:{id:string;reference:string})=>Promise<void>;
}){
 const [requests]=useState(()=>new Map<string,string>());
 const [open,setOpen]=useState(false),[partId,setPartId]=useState(""),[supplier,setSupplier]=useState("Mouser"),[mpn,setMpn]=useState("");
 const [manual,setManual]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [terms,setTerms]=useState<string[]>([]);
 const [variant,setVariant]=useState(""),[margin,setMargin]=useState(""),[evidence,setEvidence]=useState("");
 const [reason,setReason]=useState(""),[alternative,setAlternative]=useState(""),[manufacturer,setManufacturer]=useState(""),[qty,setQty]=useState("");
 const suggest=useServerFn(refineAis140);
 const input=refinementInput(draft);
 const [sar,setSar]=useState(""),[req,setReq]=useState(""),[stock,setStock]=useState(false);
 const load=useServerFn(getSharedInventoryPartCatalog),save=useServerFn(saveBomCandidate),lookup=useServerFn(searchMouserCandidate),read=useServerFn(getSharedVaultDraft);
 const loadMasters=useServerFn(getSharedTestWorkspace);
 const masters=useQuery({queryKey:["shared-test-workspace",...scope],queryFn:()=>loadMasters(),enabled:open,retry:false,refetchOnWindowFocus:false,staleTime:60000});
 const inventory=useQuery({queryKey:["shared-inventory-catalog",...scope],queryFn:()=>load(),enabled:open,retry:false,refetchOnWindowFocus:false,staleTime:60000});
 const arch=useQuery({queryKey:["bom-architecture",...scope,sar],enabled:open&&!!sar,queryFn:async()=>parseVaultDraftSnapshot(await read({data:{documentId:sar}}))??null,retry:false});
 const rows=draft.sections.find(s=>s.title==="Locked targets / AI off")?.rows??[];
 const selected=rows.find(r=>r[0]?.split(" - ")[0]===req);
 const context=(selected?[selected]:rows).filter(r=>!/^no$/i.test(r[1]??"")).map(r=>r.slice(0,2).join(" ")).join(" ");
 const architecture=arch.data?.sections.filter(s=>!s.title.startsWith("Locked targets")).flatMap(s=>[...(s.paragraphs??[]),...s.rows.map(row=>row.slice(0,2).join(" "))]).join(" ")??"";
 const stockItems=inventory.data?.items??[];
 const availability=new Map(stockItems.map(item=>[item.id,item]));
 const eligible=rankedInventory(inventoryMasters(masters.data?.partOptions??[],stockItems),"",context+" "+architecture).filter(p=>!stock||(inventory.data?.stockLedgerAvailable&&p.item.available>0));
 const matches=terms.length?rankedInventory(eligible.map(p=>p.item),"",context+" "+architecture,terms):eligible;
 const options=matches.map(({item,reasons})=>{
   const row=availability.get(item.id);
   return {value:item.id,label:[item.reference,item.title,item.mpn,row&&inventory.data?.stockLedgerAvailable?"available "+row.available+" "+row.unit:"Stock unknown",reasons.length?"Match "+reasons.slice(0,3).join(", "):""].filter(Boolean).join(" · ")};
 });
 async function run(fn:()=>Promise<void>){setBusy(true);setMessage("");try{await fn()}catch(e){setMessage(e instanceof Error?e.message:"Please retry.")}finally{setBusy(false)}}
 const add=(part:Partial<PickPart>)=>run(async()=>{
   if(reason.trim().length<5)throw Error("Explain why this candidate fits the requirement.");
   if(qty&&(!Number.isSafeInteger(Number(qty))||Number(qty)<1))throw Error("Enter a positive whole quantity or leave it blank.");
   const pick=candidateInput.safeParse({requirement:req,...part,reason,variant:variant.trim()||undefined,margin:margin.trim()||undefined,evidence:evidence.trim()||undefined,alternative:alternative.trim()||undefined,manufacturer:manufacturer.trim()||undefined,quantity:qty?Number(qty):undefined,...(sar?{architectureId:sar}:{})});
   if(!pick.success)throw Error("Choose a requirement and enter a valid supplier and part number.");
   await onSaved(await save({data:{documentId:id,pick:pick.data,requestId:crypto.randomUUID()}}));
 });
 if(!rows.length)return null;
 const field="min-w-0 rounded-md border bg-background px-3 py-2 text-sm";
 return <div className="no-print border-b bg-card px-4 py-2 text-sm">
 <div className="flex items-center gap-3"><AddInventoryPartButton expanded={open} onClick={()=>setOpen(!open)}/>
 <span className="text-xs text-muted-foreground">Tentative only · No stock reservation</span></div>
 {open&&<fieldset disabled={busy} className="mt-3 grid gap-3">
 <strong>Key Part Selection + Tentative BOM</strong>
 {masters.data&&!masters.error&&supplierLeads(draft.sections).map(lead=>{
   const data=masters.data!;
   const record=data.records.find(r=>r.record_type==="Part"&&r.fields["projectId"]===draft.projectRecordId&&r.fields["mpn"]===lead.mpn&&r.fields["customerRequirementSheetId"]===draft.requirementBaseline?.sheetId&&r.fields["customerRequirementVersion"]===draft.requirementBaseline?.version);
   const review=record&&data.approvals.find(a=>a.record_id===record.id&&a.reviewer_department_id===data.departments.find(d=>d.code==="PUR")?.id);
   const member=data.membership;
   const allowed=!member.is_client&&(member.role==="admin"||member.role==="department_lead"&&member.department_code==="EHW");
   return <div key={lead.mpn} className="flex flex-wrap items-center gap-2 text-xs">
     <strong>{lead.mpn}</strong> {lead.supplier} · {lead.master}
     {record?<span>{record.reference} · Purchasing {review?.outcome??"review not confirmed"}</span>:allowed&&
      <Button size="sm" variant="outline" onClick={()=>run(async()=>{
        const requestId=requests.get(lead.mpn)??crypto.randomUUID();
        requests.set(lead.mpn,requestId);
        const result=await save({data:{documentId:id,requestId,reviewMpn:lead.mpn}});
        setMessage(result.reference+" · Purchasing review requested. No order placed.");
        await masters.refetch();
      })}>Request Purchasing review</Button>}
   </div>;
 })}

 <div className="grid gap-2 sm:grid-cols-2">
 <select className={field} aria-label="Link requirement" value={req} onChange={e=>{setReq(e.target.value);setPartId("");setTerms([]);setMessage("");setVariant("");setMargin("");setEvidence("");setReason("");setAlternative("");setManufacturer("");setQty("")}}><option value="">Choose a locked requirement</option>{rows.map(([k,v])=><option key={k} value={k?.split(" - ")[0]}>{k} · {v}</option>)}</select>
 <select className={field} aria-label="Architecture context" value={sar} onChange={e=>setSar(e.target.value)}><option value="">Requirements only</option>{architectures.map(a=><option key={a.id} value={a.id}>SAR · {a.ref}</option>)}</select>
 </div>
 {sar&&arch.isError&&<p role="alert">Could not load the architecture. Select another source.</p>}
 <div className="flex flex-wrap items-center gap-2">
 <label><input type="checkbox" checked={stock} onChange={e=>{setStock(e.target.checked);setPartId("")}}/> In stock</label>
 {input?.controlledLedger&&input.facts.some(f=>f.id===req)&&<Button size="sm" variant="outline" onClick={()=>run(async()=>{
   const result=await suggest({data:{documentId:id,version:input.baseline.version,inventoryTermsFor:req}});
   setTerms(result.map(t=>t.text));setPartId("");
 })}>AI shortlist</Button>}
 <Button size="sm" variant="outline" onClick={()=>{setManual(!manual);setMargin("");setEvidence("");setManufacturer("");setReason("");setAlternative("");setQty("");setMessage("")}}>Supplier / Mouser</Button></div>
 {!!terms.length&&<div className="flex flex-wrap items-center gap-2 text-xs">AI search terms
 {terms.map(t=><button type="button" key={t} className="rounded-full border px-2 py-1" onClick={()=>{setTerms([t]);setPartId("")}}>{t}</button>)}
 <button type="button" className="underline" onClick={()=>{setTerms([]);setPartId("")}}>Clear</button></div>}
 <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
 <div className="col-span-full grid gap-2 sm:grid-cols-2">
 <textarea className={field+" sm:col-span-2"} rows={2} maxLength={350} aria-label="Selection reason" placeholder="Why this part fits the requirement and what still needs verification" value={reason} onChange={e=>setReason(e.target.value)}/>
 <input className={field} maxLength={80} aria-label="Applicable variant" placeholder="Applicable variant" value={variant} onChange={e=>setVariant(e.target.value)}/>
 <input className={field} maxLength={200} aria-label="Design margin" placeholder="Margin · rating vs target, units and conditions" value={margin} onChange={e=>setMargin(e.target.value)}/>
 <input className={field} maxLength={200} aria-label="Evidence reference" placeholder="Datasheet revision, page or calculation reference" value={evidence} onChange={e=>setEvidence(e.target.value)}/>
 <input className={field} maxLength={120} aria-label="Alternative" placeholder="Alternative or trade-off" value={alternative} onChange={e=>setAlternative(e.target.value)}/>
 <div className="flex gap-2"><input className={field+" flex-1"} maxLength={80} aria-label="Manufacturer" placeholder="Manufacturer" value={manufacturer} onChange={e=>setManufacturer(e.target.value)}/>
 <input className={field+" w-28"} type="number" min="1" step="1" aria-label="Quantity per unit" placeholder="Qty/unit" value={qty} onChange={e=>setQty(e.target.value)}/></div>
 </div>
 <InventoryPartAdd label="Inventory part" value={partId} options={options} onChange={setPartId}
   disabled={!req||!!sar&&!arch.data||busy} onAdd={()=>void add({inventoryId:partId})}/>
 </div>
 {masters.isPending?<p>Loading approved parts…</p>:masters.error?<Button variant="outline" onClick={()=>void masters.refetch()}>Retry inventory</Button>:!matches.length?<p role="status" className="text-muted-foreground">{eligible.length?"No matching parts. Clear AI terms to search all eligible parts.":stock?"No confirmed stock. Clear In stock to see all approved parts.":"No approved or released inventory parts available."}</p>:<small>{terms.length?matches.length+" keyword matches · verify fit before adding.":"Choose a requirement and part. Add Part saves a new tentative draft."}</small>}
 {inventory.error&&<button type="button" onClick={()=>void inventory.refetch()}>Stock unavailable · Retry</button>}
 {manual&&<div className="flex flex-wrap gap-2 rounded-md bg-muted p-3">
 <input className={field+" w-full sm:w-32"} aria-label="Supplier" value={supplier} onChange={e=>{setSupplier(e.target.value);setMessage("")}}/>
 <input className={field+" basis-full sm:basis-48 sm:flex-1"} aria-label="Manufacturer part number" placeholder="Manufacturer part number" value={mpn} onChange={e=>{setMpn(e.target.value);setMessage("")}}/>
 <Button variant="outline" size="sm" disabled={mpn.trim().length<2} onClick={()=>run(async()=>{const p=await lookup({data:{mpn}});setMpn(p.mpn);setSupplier("Mouser");setMessage(p.description)})}>Check Mouser</Button>
 <Button size="sm" disabled={!req||!supplier.trim()||!mpn.trim()||!!sar&&!arch.data} onClick={()=>add({mpn,supplier})}>Add to new draft</Button>
 <small className="w-full">Supplier leads require engineering review. Check Mouser sends only the part number.</small></div>}
 {message&&<p role="status">{message}</p>}
 </fieldset>}</div>;
}
