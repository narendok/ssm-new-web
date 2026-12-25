import {draftSiblings} from "@/lib/draft-siblings";
import {coverageBaseline,type AIS140CoverageDocument} from "@/lib/ais140-deliverable-coverage";

export function DraftSwitcher({documents,currentId,onOpen}:{
  documents:readonly (AIS140CoverageDocument & {projectId?:string|undefined})[];
  currentId:string;onOpen:(id:string)=>void;
}){
  const groups=draftSiblings(documents,currentId);
  const active=groups.find(g=>g.matches.some(d=>d.id===currentId));
  if(!active||groups.length<2)return null;
  const doc=active.matches.find(d=>d.id===currentId)!;
  const baseline=doc.savedRequirementBaseline!;
  const suffix=(title:string)=>title.split(" · ").slice(2).join(" · ").slice(0,55);
  return <select aria-label="Switch draft on this requirements baseline" title={coverageBaseline(doc).label}
    className="max-w-[min(100%,15rem)] rounded border border-primary/40 bg-card px-2 py-1 text-xs font-semibold text-foreground"
    value={currentId} onChange={e=>{
      const id=e.currentTarget.value;
      if(id!==currentId && groups.some(g=>g.matches.some(d=>d.id===id)))onOpen(id);
    }}>
    {groups.map(g=><optgroup key={g.label} label={g.label}>
      {g.matches.map(d=><option title={d.title} key={d.id} value={d.id}>
        {g.label} · {d.aiAssisted?"AI-assisted":d.manual?"Manual":"Standard"} · {d.id===currentId?"Rev "+baseline.revision+" v"+baseline.version:
          (suffix(d.title)?suffix(d.title)+" · ":"")+(d.updatedAt?.slice(0,10)??"")+" #"+d.id.slice(0,8)}
      </option>)}
    </optgroup>)}
  </select>;
}
