import { FileText, ArrowUpRight } from "lucide-react";
import { trackerWork } from "@/lib/ais140-deliverable-coverage";
import { ais140DeliverableCoverage, isAIS140Project, type AIS140CoverageDocument } from "@/lib/ais140-deliverable-coverage";
import { Button } from "@/components/ui/button";

export function savedDraftContext(document: AIS140CoverageDocument) {
  const release = document.draftReleaseStatus === "Unissued" ? "Draft · Unissued" : document.draftReleaseStatus || "Draft";
  const docRevision = document.revision ? `Doc Rev ${document.revision}` : "Doc revision unavailable";
  const requirementRevision = document.requirementRevision !== undefined ? `Requirements Rev ${document.requirementRevision}` : "No linked requirement revision";
  return `${release} · ${docRevision} · ${requirementRevision}`;
}

export function AIS140DeliverableCoveragePanel({
  project,
  documents,
  onOpenDocument,
  onDraft,
}: {
  project: { reference: string; title: string };
  documents: readonly AIS140CoverageDocument[];
  onOpenDocument: (document: AIS140CoverageDocument) => void;
  onDraft?: ((template:string, title:string)=>void) | undefined;
}) {
  if (!isAIS140Project(project.reference, project.title)) return null;
  const rows = ais140DeliverableCoverage(documents);
  const draftReady = rows.filter((row) => row.support === "partial-draft").length;
  const linked = rows.filter((row) => row.drafts.length > 0).length;

  return (
    <details className="rounded-lg border bg-card px-3 py-2 text-xs">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 font-semibold">
        <FileText className="size-4 text-primary" aria-hidden="true" />
        AIS140 reference deliverables
        <span className="font-normal text-muted-foreground">
          {linked}/{rows.length} source families matched to saved drafts · {draftReady} families have partial portal draft support
        </span>
      </summary>
      <details className="mt-2 text-muted-foreground">
        <summary className="cursor-pointer">How coverage works</summary>
        Coverage is scoped to this project and your role. Requirement approval is tracked separately: a frozen baseline stays approved while each document collects its own evidence, review and release.
      </details>
      <div className="mt-2 flex flex-wrap items-center gap-2 [&_button]:h-auto [&_button]:max-w-full [&_button]:whitespace-normal [&_button]:py-1.5">
        <strong>Verification plan · QA</strong>
        {documents.some(doc=>doc.draftType==="DVP-PLAN")
          ? documents.filter(doc=>doc.draftType==="DVP-PLAN").map(doc=>
            <Button key={doc.id} size="sm" variant="outline" onClick={()=>onOpenDocument(doc)}>{doc.title}</Button>)
          : onDraft && <Button size="sm" variant="outline" onClick={()=>onDraft("DVP-PLAN","Design Verification Plan")}>Prepare DVP</Button>}
      </div>
      <ul className="mt-2 divide-y">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)_minmax(0,1.15fr)] sm:items-center">
            <span className="font-medium">{row.family}<span className="block text-muted-foreground">{trackerWork[row.id]?.owner}</span></span>
            <details className="min-w-0 text-muted-foreground">
              <summary className="cursor-pointer">{row.limitation}</summary>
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
                : <span className="max-w-60 text-muted-foreground">{trackerWork[row.id]?.next ?? "No linked draft"}</span>}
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
