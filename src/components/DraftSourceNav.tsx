import { Button } from "@/components/ui/button";

export function DraftSourceNav({links, handoff, onOpen}:{
  links: readonly {id:string;label:string}[];
  handoff:boolean;
  onOpen:(id:string)=>void;
}) {
  return <nav aria-label="Cited drafts" className="no-print flex flex-wrap items-center gap-2 border-b px-4 py-2 text-xs">
    <strong>{handoff ? "Firmware handoff sources" : "Sources cited in this SAR"}</strong>
    {handoff ? <select aria-label="Open cited department draft" className="max-w-full rounded-md border bg-card p-2" value=""
      onChange={event=>{const source=links.find(link=>link.id===event.target.value); if(source) onOpen(source.id);}}>
      <option value="">Open source · {links.length} unissued drafts</option>
      {links.map(({id,label})=><option key={id} value={id}>{label} · #{id.slice(0,8)}</option>)}
    </select> : links.map(({id,label})=><Button type="button" key={id} size="sm" variant="outline" onClick={()=>onOpen(id)}>{label} · #{id.slice(0,8)}</Button>)}
  </nav>;
}
