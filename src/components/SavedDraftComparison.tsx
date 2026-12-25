import {manualTitle} from "@/lib/document-section-heading";
import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {compareDrafts,type DraftSide} from "@/lib/compare-drafts";

export function SavedDraftComparison({draft,source,queryKey,load,parse,open}:{
  draft:DraftSide; source:{id:string;part:string}|undefined; queryKey:readonly unknown[];
  load:()=>Promise<unknown>;parse:(value:unknown)=>DraftSide|undefined;open:()=>void;
}){
  const [expanded,setExpanded]=useState(false);
  const query=useQuery({queryKey,enabled:!!source&&expanded,queryFn:load,select:parse,
    retry:false,staleTime:300000,refetchOnReconnect:false,refetchOnWindowFocus:false});
  const result=expanded&&source&&query.data?compareDrafts(query.data,draft,source.id,source.part):undefined;
  return <div className="no-print mx-4 my-2 rounded-lg border bg-card p-3 text-xs">
    <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)} className="text-primary font-semibold">
      {expanded?"Hide comparison":"Compare with source draft"} · #{draft.priorDraft?.documentId.slice(0,8)}
    </button>
    {expanded && (!source?<p>Source draft unavailable to this role or project.</p>:query.isFetching?<p>Reading linked draft…</p>:query.isError?
      <button type="button" className="ml-3 underline" onClick={()=>void query.refetch()}>Retry comparison</button>:!result?
      <p role="alert">Cannot verify the linked draft and its exact requirements revision.</p>:
      <div className="mt-2 space-y-3">
        <p role="status" className="font-semibold">{result.differences.length?"Changed sections · "+result.differences.join(", "):result.sectionCount+" source sections unchanged"} · {result.gapsSame?"Same recorded gaps":"Review changed evidence gaps"}</p>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md bg-muted p-3 space-y-2"><strong>{result.previousNarrative?"Previous narrative":"Before · source excerpt"}</strong>
            {result.before.map((v,i)=><p className="break-words leading-relaxed" key={i}>{v}</p>)}
            <button type="button" className="text-primary underline" onClick={open}>Open full source</button>
          </div>
          <div className="rounded-md border-l-4 border-teal-500 bg-muted/50 p-3 space-y-2"><strong>After · {draft.sections[0]?.title===manualTitle?"manual draft":"saved AI narrative"}</strong>
            {result.after.map((v,i)=><p className="break-words leading-relaxed" key={i}>{v}</p>)}
          </div>
        </div>
      </div>)}
  </div>;
}
