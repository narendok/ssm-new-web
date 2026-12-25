import packCheck from "@/lib/ais140-source-check.json";
import { FileText, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { baselineDraftGroups, trackerWork, coverageBaseline } from "@/lib/ais140-deliverable-coverage";
import { ais140DeliverableCoverage, isAIS140Project, type AIS140CoverageDocument } from "@/lib/ais140-deliverable-coverage";
import { Button } from "@/components/ui/button";

export function savedDraftContext(document: AIS140CoverageDocument) {
  const release = document.draftReleaseStatus === "Unissued" ? "Draft · Unissued" : document.draftReleaseStatus || "Draft";
  const docRevision = document.revision ? `Doc Rev ${document.revision}` : "Doc revision unavailable";
  const requirementRevision = document.requirementRevision !== undefined ? `Requirements Rev ${document.requirementRevision}` : "No linked requirement revision";
  const baseline = coverageBaseline(document);
  const timestamp = Date.parse(document.updatedAt ?? "");
  const date = Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0,16).replace("T"," ") + " UTC · " : "";
  return `${document.aiAssisted ? "AI-assisted · " : document.manual?"Manual · ":""}${release} · ${docRevision} · ${baseline.key === "unknown" ? requirementRevision : baseline.label} · ${date}#${document.id.slice(0,8)}`;
}

const reviews = [
  {type:"PCB-REVIEW",title:"PCB source review",ids:["bot-bom","top-bot-bom","pinout"]},
  {type:"ECN-REVIEW",title:"ECN applicability review",ids:["ecn"]},
  {type:"CLAIMS-REVIEW",title:"Technical claims review",ids:["technical-specs","panic-image"]},
];

export type CoverageView = {open:boolean;filter:string;mode:"all"|"changed"|"missing"};

export function AIS140DeliverableCoveragePanel({
  initialView,
  rememberView,
  project,
  documents: allDocuments,
  unitOwner,
  onOpenDocument,
  onDraft: prepare,
}: {
  initialView?: CoverageView | undefined;
  rememberView?: (view:CoverageView)=>void;
  project: { reference: string; title: string };
  documents: readonly AIS140CoverageDocument[];
  unitOwner?: string | undefined;
  onOpenDocument: (document: AIS140CoverageDocument) => void;
  onDraft?: ((template:string, title:string)=>void) | undefined;
}) {
  const [view,setView]=useState<CoverageView>(initialView ?? {open:false,mode:"all",filter:""});
  const {mode,filter}=view;
  function update(change:Partial<CoverageView>){
    const next={...view,...change};
    setView(next);
    rememberView?.(next);
  }
  const setMode=(mode:CoverageView["mode"])=>update({mode});
  const setFilter=(filter:string)=>update({filter});
  const reviewOnly = mode==="changed";

  if (!isAIS140Project(project.reference, project.title)) return null;
  const options = new Map(allDocuments.filter(d=>d.draftType || d.autoDraftSnapshot).map(d=>{
    const b = coverageBaseline(d);
    return [b.key, b.label] as const;
  }));
  const selected = options.has(filter) ? filter : "";
  const documents = selected ? allDocuments.filter(d=>coverageBaseline(d).key === selected) : allDocuments;
  // A filtered historical view must never create a draft against a different baseline.
  const onDraft = selected ? undefined : prepare;
  const plans = documents.filter(doc=> (doc.autoDraftSnapshot?.templateType ?? doc.draftType) === "DVP-PLAN")
    .sort((a,b)=>(Date.parse(b.updatedAt ?? "") || 0) - (Date.parse(a.updatedAt ?? "") || 0));
  const rows = ais140DeliverableCoverage(documents);
  const draftReady = rows.filter((row) => row.support === "partial-draft").length;
  const linked = rows.filter((row) => row.drafts.length > 0).length;

  const evidence = documents.filter(doc => (doc.autoDraftSnapshot?.templateType ?? doc.draftType) === "UNIT-EVIDENCE");
  const flagged = rows.filter(row => packCheck.review.includes(row.id));
  const missing = rows.filter(row=>!row.drafts.length);
  const visible = reviewOnly ? flagged : mode==="missing" ? missing : rows;
  function linkedReview(id:string) {
    const review = reviews.find(item=>item.ids.includes(id));
    if (!review) return null;
    const saved = documents.filter(doc=>(doc.autoDraftSnapshot?.templateType ?? doc.draftType)===review.type);
    if (!saved.length) return onDraft ? <Button type="button" size="sm" variant="outline" onClick={()=>onDraft(review.type,review.title)}>Prepare {review.title}</Button> : null;
    if (saved.length===1) return <Button type="button" size="sm" variant="outline" title={savedDraftContext(saved[0]!)} onClick={()=>onOpenDocument(saved[0]!)}>Open {review.title}</Button>;
    return <select className="max-w-full rounded border bg-card p-1" aria-label={review.title} value="" onChange={e=>{
      const doc=saved.find(item=>item.id===e.target.value);
      if(doc)onOpenDocument(doc);
    }}>
      <option value="">{review.title} · {saved.length}</option>
      {saved.map(item=><option key={item.id} value={item.id}>{savedDraftContext(item)}</option>)}
    </select>;
  }

  return (
    <details open={view.open} onToggle={e=>{if(view.open!==e.currentTarget.open)update({open:e.currentTarget.open});}} className="rounded-lg border bg-card px-3 py-2 text-xs">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 font-semibold">
        <FileText className="size-4 text-primary" aria-hidden="true" />
        AIS140 reference deliverables
        <span className="font-normal text-muted-foreground">
          {linked}/{rows.length} source families matched to saved drafts · {draftReady} families have partial portal draft support
        </span>
      </summary>
      {baselineDraftGroups(documents).map(group=><section key={group.key} className="mt-2 rounded-lg border bg-muted/20 p-2" aria-label={"Drafts on "+group.label}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
          <strong>{group.label}</strong>
          <span className="text-muted-foreground">Same requirements · verify citations in preview</span>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {group.steps.map(({name,need,drafts})=><div key={name} className="min-w-0 rounded border bg-card p-2">
            <div className="flex flex-wrap justify-between gap-1"><strong>{name}</strong><span className="text-muted-foreground">{need}</span></div>
            {drafts.length===0?<span className="text-muted-foreground">No visible draft</span>:drafts.length===1?
              <button type="button" className="text-primary underline" title={savedDraftContext(drafts[0]!)} onClick={()=>onOpenDocument(drafts[0]!)}>Preview {name} · #{drafts[0]!.id.slice(0,8)}</button>:
              <select className="mt-1 w-full rounded border bg-card p-1" aria-label={"Preview "+name+" on "+group.label} value="" onChange={e=>{
                const draft=drafts.find(d=>d.id===e.target.value);
                if(draft)onOpenDocument(draft);
              }}>
                <option value="">Preview · {drafts.length} versions</option>
                {drafts.map(d=><option key={d.id} value={d.id}>{savedDraftContext(d)} · {d.title}</option>)}
              </select>}
          </div>)}
        </div>
      </section>)}
      <details className="mt-2 text-muted-foreground">
        <summary className="cursor-pointer">How coverage works</summary>
        Coverage is scoped to this project and your role. Requirement approval is tracked separately: a frozen baseline stays approved while each document collects its own evidence, review and release.
      </details>
      <div className="mt-2 flex flex-wrap items-center gap-2 [&_button]:h-auto [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:py-1.5">
        {options.size > 0 && <label className="flex flex-wrap items-center gap-2">Requirements
          <select className="rounded-md border bg-card p-1" value={selected} onChange={e=>setFilter(e.target.value)}>
            <option value="">All saved baselines</option>
            {Array.from(options, ([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>}
        {selected && <button type="button" className="text-primary underline" onClick={()=>setFilter("")}>Clear filter</button>}
        {([["FW-HANDOFF","Firmware and jig handoff"],["PROJECT-AUDIT","Department cycle audit"],["PROJECT-DEPENDENCIES","Deliverable dependencies"]] as const).map(([type,title])=>{
          const saved=documents.filter(doc=>(doc.autoDraftSnapshot?.templateType ?? doc.draftType)===type);
          if (!saved.length) return onDraft ? <Button key={type} type="button" size="sm" variant="outline" onClick={()=>onDraft(type,title)}>Prepare {title}</Button> : null;
          return saved.map(doc=><Button key={doc.id} type="button" size="sm" variant="outline" title={savedDraftContext(doc)} onClick={()=>onOpenDocument(doc)}>Open {title} · #{doc.id.slice(0,8)}</Button>);
        })}
        <strong>Verification plan · QA</strong>
        {plans.length > 1 ? <select aria-label="Open verification plan" className="max-w-full rounded-md border bg-card p-1" value=""
          onChange={e=>{const plan=plans.find(doc=>doc.id===e.target.value); if(plan) onOpenDocument(plan);}}>
          <option value="">Open DVP · {plans.length} drafts</option>
          {plans.map(doc=><option key={doc.id} value={doc.id}>{doc.aiAssisted && "AI-assisted · "}#{doc.id.slice(0,8)} · {doc.updatedAt?.slice(0,10) ?? "Undated"} · Doc Rev {doc.revision ?? "?"} · {coverageBaseline(doc).label}</option>)}
        </select> : plans.length
          ? plans.map(doc=>
            <Button key={doc.id} size="sm" variant="outline" onClick={()=>onOpenDocument(doc)}>Open DVP · {savedDraftContext(doc)}</Button>)
          : onDraft && <Button size="sm" variant="outline" onClick={()=>onDraft("DVP-PLAN","Design Verification Plan")}>Prepare DVP</Button>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border p-2">
        <strong>Unit evidence · QA / EMF</strong>
        {evidence.length ? evidence.map(doc=><Button key={doc.id} type="button" variant="outline" size="sm" title={savedDraftContext(doc)} onClick={()=>onOpenDocument(doc)}>Open evidence · #{doc.id.slice(0,8)}</Button>)
          : onDraft && unitOwner ? <Button type="button" size="sm" variant="outline" onClick={()=>onDraft("UNIT-EVIDENCE","Unit test evidence and dispatch review")}>Prepare checklist · {unitOwner}</Button>
          : <span>No unit evidence draft visible for this selection.</span>}
        <details className="w-full text-muted-foreground"><summary className="cursor-pointer">What does dispatch require?</summary>
          QA and Manufacturing must link the unit serial, approved configuration, test run, readings and verified log. Include required waveforms and close any NCR with retest evidence. QA records dispatch sign-off separately. A saved checklist cannot authorize shipment.
        </details>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 border-t pt-2">
        <Button type="button" size="sm" variant={reviewOnly ? "default" : "outline"} aria-pressed={reviewOnly} onClick={()=>setMode(reviewOnly?"all":"changed")}>
          {"Review changed files · " + flagged.length}
        </Button>
        <Button type="button" size="sm" variant={mode==="missing"?"default":"outline"} aria-pressed={mode==="missing"} onClick={()=>setMode(mode==="missing"?"all":"missing")}>No matched draft · {missing.length}</Button>
        {mode!=="all" && <button type="button" className="text-primary underline" onClick={()=>setMode("all")}>Show all references</button>}
        <span className="text-muted-foreground">TCU-03 pack checked {packCheck.checked} · SHA-256 vs 14 Dec 2026 inventory</span>
      </div>
      {reviewOnly && <p className="mt-2">Document Control · Compare file revisions with the owner before adopting values. A changed file may contain formatting changes only.</p>}
      {mode==="missing" && <p className="mt-2 text-muted-foreground">Only drafts visible to your role count here. A review records open decisions and does not replace a controlled source.</p>}
      {!visible.length && <p role="status">No references match this filter.</p>}
      <ul className="mt-2 divide-y">
        {visible.map((row) => (
          <li key={row.id} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)_minmax(0,1.15fr)] sm:items-center">
            <span className="font-medium">{row.family}{packCheck.review.includes(row.id) && <span className="block text-amber-700 dark:text-amber-400">Reference changed</span>}<span className="block text-muted-foreground">{trackerWork[row.id]?.owner}</span></span>
            <details className="min-w-0 text-muted-foreground">
              <summary className="cursor-pointer">{trackerWork[row.id]?.next ?? row.limitation}</summary>
              {trackerWork[row.id]?.next && <span className="block">{row.limitation}</span>}
              <span className="block break-all font-mono text-[10px]">{row.sourceFile}</span>
              {row.support === "partial-draft" ? "Draft template available · document evidence/review needed" : "Controlled source only · AIS140-specific draft not wired"}
              {row.templateTypes.length > 0 && <span className="block">Templates: {row.templateTypes.join(", ")}</span>}
            </details>
            <span className="flex min-w-0 flex-wrap gap-1 [&_button]:h-auto [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:py-1.5 [&_button]:text-left">
              {row.drafts.length === 1 ? (
                <Button type="button" size="sm" variant="outline" onClick={() => onOpenDocument(row.drafts[0]!)}>
                  <span>Open matched draft<span className="block text-[10px] font-normal text-muted-foreground">{savedDraftContext(row.drafts[0]!)}</span></span> <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Button>
              ) : row.drafts.length > 1 ? (
                <details className="w-full rounded-md border px-2 py-1">
                  <summary className="cursor-pointer text-primary">View {row.drafts.length} matched drafts</summary>
                  <div className="mt-1 flex flex-col gap-1">
                    {row.drafts.map((document) => (
                      <Button key={document.id} type="button" size="sm" variant="outline" className="justify-between gap-2" onClick={() => onOpenDocument(document)}>
                        <span className="min-w-0 text-left"><span className="block truncate">{document.title}</span><span className="block text-[10px] font-normal text-muted-foreground">{savedDraftContext(document)}</span></span>
                        <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                      </Button>
                    ))}
                  </div>
                </details>
              ) : row.relatedDrafts.length === 1 ? <>
                <span className="w-full text-amber-700">Related template exists; source-family match is not confirmed.</span>
                <Button key={row.relatedDrafts[0]!.id} type="button" size="sm" variant="outline" onClick={() => onOpenDocument(row.relatedDrafts[0]!)}>
                  Open related draft · {savedDraftContext(row.relatedDrafts[0]!)} <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Button>
              </> : row.relatedDrafts.length > 1 ? <>
                <span className="w-full text-amber-700">Related templates exist; source-family match is not confirmed.</span>
                <details className="w-full rounded-md border px-2 py-1">
                  <summary className="cursor-pointer text-primary">View {row.relatedDrafts.length} related drafts</summary>
                  <div className="mt-1 flex flex-col gap-1">
                    {row.relatedDrafts.map((document) => (
                      <Button key={document.id} type="button" size="sm" variant="outline" className="justify-between gap-2" onClick={() => onOpenDocument(document)}>
                        <span className="min-w-0 text-left"><span className="block truncate">{document.title}</span><span className="block text-[10px] font-normal text-muted-foreground">{savedDraftContext(document)}</span></span>
                        <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                      </Button>
                    ))}
                  </div>
                </details>
              </> : onDraft && trackerWork[row.id]?.template ?
                <Button size="sm" variant="outline" aria-label={`Prepare ${row.family}`}
                  onClick={()=>onDraft(trackerWork[row.id]!.template!,row.family)}>Prepare draft</Button>
                : !reviews.some(r=>r.ids.includes(row.id)) && <span className="text-muted-foreground">No linked draft</span>}
              {linkedReview(row.id)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 border-t pt-2 text-muted-foreground">
        The Amendment 3 PDF, synthetic SOR, variant BOMs and six-tab bring-up workbook remain separate controlled sources; this list does not imply their technical values are approved.
      </p>
    </details>
  );
}
