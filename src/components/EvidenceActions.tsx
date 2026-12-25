import {useState} from "react";
import {evidenceItem,matchEvidence} from "@/lib/evidence-actions";

export function EvidenceActions({fields}:{fields:string[]}){
 const [team,setTeam]=useState("");
 const [search,setSearch]=useState("");
 const items=fields.map(evidenceItem);
 const teams=[...new Set(items.flatMap(i=>i.reviewers))].sort();
 const selected=teams.includes(team)?team:"";
 const visible=items.filter(i=>matchEvidence(i,selected,search));
 return <>
  <div className="no-print mt-2">
   <div className="flex flex-wrap items-center gap-2">
    <input type="search" aria-label="Find missing evidence" placeholder="Find input or source" value={search} onChange={e=>setSearch(e.target.value)} className="min-w-0 flex-1 rounded border bg-card px-2 py-1.5"/>
    <select aria-label="Suggested reviewer" className="rounded border bg-card px-2 py-1.5" value={selected} onChange={e=>setTeam(e.target.value)}>
      <option value="">All reviewers</option>
      {teams.map(t=><option key={t} value={t}>{t} · {items.filter(i=>i.reviewers.includes(t)).length}</option>)}
    </select>
    <span role="status">{visible.length} of {items.length}</span>
    {(selected||search)&&<button type="button" className="text-primary underline" onClick={()=>{setSearch("");setTeam("")}}>Reset</button>}
   </div>
   <div className="mt-2 hidden grid-cols-[2fr_1fr_3fr] gap-3 px-2 py-1 font-semibold sm:grid"><span>Missing input</span><span>Suggested reviewer</span><span>Next action</span></div>
   <ul key={selected+"-"+search} className="max-h-80 overflow-y-auto divide-y rounded border">
    {visible.map((item,i)=><li key={i} className="grid gap-1 break-words p-2 sm:grid-cols-[2fr_1fr_3fr] sm:gap-3">
     <div className="font-medium">{item.label}{item.raw.startsWith("12 V / 24 V operating range")&&<details className="font-normal text-muted-foreground"><summary className="cursor-pointer">Original review question</summary>{item.raw} · Applicability unconfirmed</details>}</div>
     <span className="text-primary"><span className="sm:hidden">Suggested reviewer · </span>{item.owner}</span>
     <span className="text-muted-foreground">{item.action}</span>
    </li>)}
   </ul>
   {!visible.length&&<p className="p-2">No matching items. Reset the filters to see all open inputs.</p>}
  </div>
  <ul className="hidden print:block">{fields.map((field,i)=><li key={i}>{field}</li>)}</ul>
 </>;
}
