import {selectArchitectureLinks} from "@/lib/architecture-choices";
export function ArchitectureChoices({selection,kind,onPick,disabled}:{
 selection:ReturnType<typeof selectArchitectureLinks>;kind:(id:string)=>string;
 onPick:(type:string,id:string)=>void;disabled:boolean;
}){
 return <fieldset disabled={disabled} className="rounded-lg border px-3 pb-3 text-xs">
   <legend className="px-1 font-semibold">SAR references · same frozen baseline</legend>
   <div className="grid gap-2 pt-1 sm:grid-cols-3">
     {selection.groups.map(({type,label,options,choice})=>
       <label key={type} className="grid min-w-0 gap-1">
         <span className="font-semibold">{label}</span>
         <select className="min-w-0 w-full rounded border bg-card p-1.5" value={choice?.id??""}
           disabled={!options.length}
           title={choice ? choice.reference+" · "+choice.updatedAt.slice(0,10) : undefined} onChange={event=>onPick(type,event.target.value)}>
           {!choice&&<option value="" disabled>{selection.invalid.includes(label)?"Re-select source":"No matching draft"}</option>}
           {options.map(option=><option key={option.id} value={option.id}>{option.type==="BOM"?"BOM · ":option.type==="KEY-PARTS"?"KPA · ":""}#{option.id.slice(0,8)} · {kind(option.id)}</option>)}
         </select>
       </label>)}
   </div>
   {selection.invalid.length>0&&<p role="alert">Source unavailable for this baseline. Re-select or restart this draft.</p>}
 </fieldset>;
}
