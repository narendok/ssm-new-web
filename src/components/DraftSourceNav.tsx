import { Button } from "@/components/ui/button";

export function DraftSourceNav({links, handoff, onOpen}:{
  links: readonly {id:string;label:string;revisions?:readonly string[];previewOnly?:readonly string[]}[];
  handoff:boolean;
  onOpen:(id:string)=>void;
}) {
  return <nav aria-label="Cited drafts" className="no-print flex flex-wrap items-center gap-2 border-b px-4 py-2 text-xs">
    <strong>{handoff ? "Firmware handoff sources" : "Sources cited in this SAR"}</strong>
    {handoff ? <select aria-label="Open cited department draft" className="max-w-full rounded-md border bg-card p-2" value=""
      onChange={event=>{const source=links.find(link=>link.id===event.target.value); if(source) onOpen(source.id);}}>
      <option value="">Open source · {links.length} unissued drafts</option>
      {links.map(({id,label})=><option key={id} value={id}>{label} · #{id.slice(0,8)}</option>)}
    </select> : links.map(({id,label,revisions,previewOnly})=><span key={id} className="inline-flex flex-wrap items-center rounded-md border">
      <Button type="button" size="sm" variant="ghost" onClick={()=>onOpen(id)}>{label} · #{id.slice(0,8)}</Button>
      {revisions?.map(child=><Button type="button" key={child} size="sm" variant="ghost"
        className="border-l text-primary" aria-label={`Open uncited ${label} revision #${child.slice(0,8)}`}
        onClick={()=>onOpen(child)}>Uncited revision · #{child.slice(0,8)}</Button>)}
      {previewOnly?.map(key=><Button type="button" key={key} size="sm" variant="ghost"
        className="border-l text-primary" aria-label={`Preview later uncited ${label} revision #${key.slice(0,8)}`}
        onClick={()=>onOpen(key)}>Preview later revision · #{key.slice(0,8)}</Button>)}
    </span>)}
  </nav>;
}
