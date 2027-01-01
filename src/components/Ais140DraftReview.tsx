import {editableNarrative} from "@/lib/editable-narrative";
import {assertLockedTargets} from "@/lib/engineering-numbers";
import {hasAiDraftLabel} from "@/lib/document-section-heading";
import {isNarrative,narrativeTitle} from "@/lib/document-section-heading";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { refineAis140 } from "@/lib/ais140-refinement.functions";
import { refinementInput, checkProposal } from "@/lib/ais140-refinement";
import type { VaultDraftSnapshot } from "@/lib/shared-vault";

type Sections = ReturnType<typeof checkProposal>;

export function Ais140DraftReview({ draft, documentId, onSave, sources=[] }: {
  draft: VaultDraftSnapshot;
  documentId: string;
  sources?:readonly {id:string;label:string;revisions?:readonly string[]}[];
  onSave: (sections: Sections, requestId: string, manual:boolean,updates:{from:string;to:string}[]) => Promise<void>;
}) {
  const [choices,setChoices]=useState<Record<string,string>>({});
  const options=sources.filter(s=>s.revisions?.length);
  const updates=options.flatMap(s=>choices[s.id]?[{from:s.id,to:choices[s.id]!}]:[]);
  const generate = useServerFn(refineAis140);
  const [proposal, setProposal] = useState<Sections>();
  const [requestId, setRequestId] = useState("");
  const [busy, setBusy] = useState(false);
  const [manual,setManual]=useState(false);
  const [editing, setEditing] = useState(false);
  const [differencesOnly,setDifferencesOnly]=useState(false);
  const [error, setError] = useState("");
  const input = refinementInput(draft);
  if (!input) return null;
  if(input.type==="HSI")return <aside className="no-print border-b p-4 text-sm" aria-label="PCB evidence required">
    <strong>Historical requirements draft · PCB mapping unavailable</strong>
    <p className="mt-1 text-xs">This draft cannot guide wiring or firmware. Hardware and Firmware must link the applicable board revision and verify these sources.</p>
    <ul className="mt-2 list-disc pl-5 text-xs space-y-1">
      <li>Schematic and netlist — connector power, ground, signal direction and voltage levels</li>
      <li>MCU pinout and datasheet — pins, peripherals, watchdog and clock configuration</li>
      <li>Firmware interface definition — initialization, timing, diagnostics and fault handling</li>
    </ul>
    <p className="mt-2 text-xs text-muted-foreground">The saved text below records earlier assumptions only.</p>
  </aside>;
  const first=draft.sections[0];
  const narrative=isNarrative(first?.title);
  const savedLabel=narrative ? first?.title===narrativeTitle ? "AI-assisted text" : "manual text" : "AI summary";
  let parseError="";
  function savedRows(){
    try {return editableNarrative(first,input!.facts,input!.type);}
    catch {parseError="Comparison unavailable. The saved text has incomplete citations.";return [];}
  }
  const summary=narrative ? savedRows() : first && hasAiDraftLabel(first.title)
    ? (first.rows ?? []).map(([,line])=>{
        const m=/^([\s\S]+?)\s+\[([^\]]+)\]$/.exec(line ?? "");
        return {text:m?.[1] ?? "", ids:m?.[2]?.split(",").map(id=>id.trim()) ?? []};
      }) : [];
  const comparison=summary.length ? input.facts.map(f=>{
    const text=summary.filter(row=>row.ids.includes(f.id)).map(row=>row.text).join(" ");
    let issue=text ? "" : "Not cited in saved text";
    if(text) {
      try {assertLockedTargets(f.value,text);}
      catch {issue="Check missing target";}
    }
    return {id:f.id,value:f.value,text,issue,manual:editableNarrative(undefined,[f],input.type)[0]?.text};
  }) : [];

  const differences=comparison.filter(row=>row.issue || row.text.trim()!==row.manual?.trim());

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not complete the request."); }
    finally { setBusy(false); }
  }

  return <section aria-label="AI draft review" className="no-print border-b bg-card p-4 text-sm">
    {input.type==="BRINGUP-MATRIX" && <aside aria-label="Bring-up readiness" className="mb-3 rounded-md border p-3">
      <strong>Planning only · No power or dispatch authorization</strong>
      <div className="mt-2 grid gap-3 text-xs sm:grid-cols-2">
        <div><b>Bench · Before power</b><p>Confirm the board variant, schematic and safe limits. Record stop conditions before testing.</p></div>
        <div><b>EOL · Before station use</b><p>Verify the jig connection map, fixture revision and firmware build. Record measured results separately for each unit.</p></div>
      </div>
    </aside>}
    <div className="mx-auto max-w-5xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Drafting reference · {input.guide.source}</p>
          <p className="text-xs text-muted-foreground">Optional AI · {input.facts.length}{input.controlledLedger ? ` of ${input.ledger.length}` : ""} TEST inputs · Locked Rev {input.baseline.revision} v{input.baseline.version}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!proposal && <Button variant="outline" size="sm" disabled={busy} onClick={()=>void run(async()=>{
            setProposal(editableNarrative(draft.sections[0],input.facts,input.type));
            setManual(draft.sections[0]?.title!==narrativeTitle);
            setRequestId(crypto.randomUUID());
            setEditing(true);
          })}>{isNarrative(draft.sections[0]?.title)?"Edit saved text":"Write without AI"}</Button>}
          {proposal && <Button variant="outline" size="sm" disabled={busy} onClick={()=>setEditing(!editing)}>{editing ? "Review" : "Edit text"}</Button>}
          {proposal && <Button variant="outline" size="sm" disabled={busy} onClick={()=>{setChoices({});setManual(false);setProposal(undefined);setEditing(false);setError("");}}>Discard</Button>}
          {proposal ? <Button size="sm" disabled={busy} onClick={()=>void run(()=>onSave(checkProposal(proposal, input.facts, input.type), requestId,manual,updates))}>
            {busy ? "Saving…" : "Save as new draft"}
          </Button> : <Button size="sm" disabled={busy} onClick={()=>void run(async()=>{
            const result = await generate({data:{documentId, version:input.baseline.version}});
            setRequestId(crypto.randomUUID());
            setManual(false);setProposal(result);
          })}><Sparkles className="mr-2 size-4"/>{busy ? "Drafting…" : "Refine with AI"}</Button>}
        </div>
      </div>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {proposal && options.length>0 && <fieldset disabled={busy} className="flex flex-wrap gap-3">
        <legend className="font-medium">Sources for the new SAR only</legend>
        {options.map(s=><label key={s.id} className="grid gap-1 text-xs">{s.label}
          <select className="rounded border bg-background p-2" value={choices[s.id]??""} onChange={e=>{
            setChoices({...choices,[s.id]:e.target.value});setRequestId(crypto.randomUUID());
          }}>
            <option value="">Keep #{s.id.slice(0,8)}</option>
            {s.revisions?.map(id=><option key={id} value={id}>Cite #{id.slice(0,8)}</option>)}
          </select></label>)}
      </fieldset>}
      {parseError && <p role="status">{parseError}</p>}
      {!!comparison.length && !proposal && <details>
        <summary className="cursor-pointer font-medium">Compare {savedLabel} with AI off · {comparison.filter(r=>r.text).length}/{comparison.length} inputs cited</summary>
        <p className="my-2 text-xs text-muted-foreground">AI off uses locked inputs without a model call. Citations show coverage only. Check detailed tables separately.</p>
        <label className="inline-flex items-center gap-2 pb-2 text-xs">
          <input type="checkbox" checked={differencesOnly} onChange={e=>setDifferencesOnly(e.target.checked)}/>
          Differences or warnings only ({differences.length})
        </label>
        {differencesOnly && !differences.length && <p>No differences or warnings.</p>}
        {(differencesOnly?differences:comparison).map(r=><div key={r.id} className="grid gap-2 border-t py-3 text-xs sm:grid-cols-2">
          <strong className="sm:col-span-2">{r.id} · {r.value}</strong>
          <div className="whitespace-pre-line"><b>AI off</b><br/>{r.manual}</div>
          <div className="whitespace-pre-line"><b>Saved {savedLabel}</b><br/>{r.issue && <p className="font-medium text-amber-700 dark:text-amber-300">{r.issue}</p>}{r.text}</div>
        </div>)}
      </details>}
      {proposal && <>
        <div className="grid gap-3 md:grid-cols-[2fr_3fr]">
          <div className="rounded-lg border bg-muted/30 p-4">
            <h3 className="font-semibold">Before · Locked inputs</h3>
            {input.facts.map(fact=><div key={fact.id} className="mt-3 border-t pt-2 text-xs">
              <span className="font-mono text-muted-foreground">{fact.id}</span>
              <p className="font-medium">{fact.label}</p><p className="mt-1">{fact.value}</p>
            </div>)}
          </div>
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
            <h3 className="font-semibold text-primary">{manual?"Manual draft · no AI call":"AI-assisted text"}</h3>
            {proposal.map((section,index)=><div key={index} className="mt-4">
              <h4 className="font-semibold">{section.heading}</h4>
              {editing ? <textarea aria-label={section.heading} rows={7} disabled={busy} maxLength={1100}
                className="my-2 w-full rounded-md border bg-background p-2 text-sm leading-relaxed"
                value={section.text} onChange={event=>{
                  setRequestId(crypto.randomUUID());
                  setProposal(proposal.map((item,i)=>i===index ? {...item,text:event.target.value} : item));
                }}/> : <p className="my-1 whitespace-pre-line leading-relaxed">{section.text}</p>}
              <span className="font-mono text-xs text-muted-foreground">{section.ids.join(" · ")}</span>
            </div>)}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Check the wording against the locked inputs. Saving adds this narrative to a new unissued draft with the original evidence and tables.</p>
      </>}
    </div>
  </section>;
}
