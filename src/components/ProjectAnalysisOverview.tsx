import type { ReactNode } from "react";
import { departmentCode as normalizeDepartmentCode } from "@/lib/department-scope";
import { getDefaultStageDurationDays, projectLifecycleStages, readLifecycleBaseline, COMPANY_PHASES, type CompanyPhase } from '@/lib/lifecycle-baseline';
import { getRecordedProjectTrack, recordedCompletedStageCodes } from '@/lib/canonical-lifecycle';
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Maximize2,
  Minimize2,
  Search,
  ChevronDown,
  ArrowRight,
  ArrowLeftRight,
} from "lucide-react";
import {
  projectAnalysis,
  projectLifecycleUpdates,
  savedLifecycleHistory,
  analysisComplete,
  approvedInput,
  taskDueDateTimeline,
  type AnalysisRecord,
  type AnalysisDocument,
} from "@/lib/project-analysis-data";

function lifecycleRecordStage(record: AnalysisRecord) {
  return record.fields["stageCode"] || record.fields["recordStage"] || record.fields["hwStage"] ||
    record.fields["stage"] || record.fields["lifecycleStage"] || "";
}

export function ProjectAnalysisOverview({
  projects,
  records,
  documents,
  onOpenProject,
  renderProjectInputs,
  onShowProgress,
  onProjectSelection,
  onOpenRequirements,
  initialProjectId = "all",
  initialTab = "analysis",
  showProjectSelector = true,
  viewerDepartmentCode,
  canSwitchAnalysisDepartment = false,
  canViewRequirements = true,
  hasRequirementSource = false,
  canManageWorkflow = false,
  canCompleteTask,
  onCompleteTask,
  taskAssignment,
  taskUpdatePending = false,
  taskUpdateError,
}: {
  projects: AnalysisRecord[];
  records: AnalysisRecord[];
  documents: AnalysisDocument[];
  onOpenProject?: ((project: AnalysisRecord) => void) | undefined;
  onShowProgress?: ((id: string) => void) | undefined;
  onProjectSelection?: ((id: string) => void) | undefined;
  onOpenRequirements?: ((id: string) => void) | undefined;
  renderProjectInputs?: ((projectId: string, openAnalysis: (id: string) => void, selectProject: (id: string) => void) => ReactNode) | undefined;
  initialProjectId?: string | undefined;
  initialTab?: "analysis" | "inputs" | undefined;
  showProjectSelector?: boolean;
  viewerDepartmentCode?: string | null | undefined;
  canSwitchAnalysisDepartment?: boolean;
  canViewRequirements?: boolean;
  hasRequirementSource?: boolean;
  canManageWorkflow?: boolean;
  canCompleteTask?: ((task: AnalysisRecord) => boolean) | undefined;
  onCompleteTask?: ((task: AnalysisRecord) => void) | undefined;
  taskAssignment?: WorkflowTaskAssignment | undefined;
  taskUpdatePending?: boolean;
  taskUpdateError?: string | undefined;
}) {
  const [projectId, setProjectId] = useState(initialProjectId);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"analysis" | "inputs">(initialTab);
  const [analysisLens, setAnalysisLens] = useState<"project" | "department">("project");
  const [analysisDepartment, setAnalysisDepartment] = useState(viewerDepartmentCode || "");
  const selectedProject = projects.find((project) => project.id === projectId);
  const selectedFields = selectedProject?.fields;
  const savedStage = selectedFields?.["currentStage"] || selectedFields?.["lifecycleStage"];
  const stageDefinition = readLifecycleBaseline(selectedFields?.["lifecycleBaseline"])?.stages.find(
    (stage) => stage.code === savedStage,
  );
  const savedPhase = stageDefinition?.phase || selectedFields?.["companyPhase"];
  const phaseName = COMPANY_PHASES.find(([code]) => code === savedPhase)?.[1] || savedPhase;

  const visible = projects.filter(
    (p) =>
      (projectId === "all" || p.id === projectId) &&
      `${p.reference} ${p.title}`.toLowerCase().includes(query.toLowerCase()),
  );
  const analyses = useMemo(
    () => visible.map((p) => projectAnalysis(p, records, documents)),
    [visible, records, documents],
  );
  const dependencies = analyses.flatMap((a) =>
    a.dependencies.map((d) => ({ ...d, project: a.project.reference })),
  );
  const inputs = analyses.flatMap((a) => a.inputs);
  const approved = inputs.filter((r) => approvedInput(r.status)).length;
  const awaitingDecision = inputs.filter((record) =>
    !approvedInput(record.status) && /review|pending approval|submitted/i.test(record.status),
  );
  const deptCodes = Array.from(
    new Set(analyses.flatMap((a) => a.departments.map((d) => d.code))),
  ).sort();

  return (
    <div className={tab === "inputs" ? "space-y-2" : "space-y-4"}>
      <header className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-card px-2.5 py-2" aria-label="Project workspace controls">
        <h1 className="mr-1 whitespace-nowrap text-sm font-semibold">Project workspace</h1>
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Project workspace views">
          <Button size="sm" className="h-8 px-2.5" variant={tab === "analysis" ? "default" : "outline"} role="tab" aria-selected={tab === "analysis"} onClick={() => setTab("analysis")}>Project Analysis</Button>
          {canViewRequirements && (projectId !== "all" || hasRequirementSource) && <Button size="sm" className="h-8 px-2.5" variant={tab === "inputs" ? "default" : "outline"} role="tab" aria-selected={tab === "inputs"} onClick={() => {
            if (projectId !== "all") onOpenRequirements?.(projectId);
            setTab("inputs");
          }}>Requirements &amp; Feasibility</Button>}
        </div>
        <label className="relative flex h-8 min-w-40 flex-1 items-center gap-2 rounded-md border border-border bg-background px-2.5 sm:max-w-64" aria-label="Search projects">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <input
            aria-label="Search projects"
            placeholder="Search projects…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
          />
        </label>
        {showProjectSelector && (
          <label className="ml-auto flex h-8 min-w-44 max-w-full items-center gap-2 rounded-md border border-border bg-background px-2.5 sm:max-w-[25rem]" title="Select a project">
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Project</span>
            <select
              aria-label="Select project"
              value={projectId}
              onChange={(event) => { setProjectId(event.target.value); onProjectSelection?.(event.target.value); setQuery(""); }}
              className="min-w-0 flex-1 truncate bg-transparent text-xs font-medium text-foreground outline-none"
            >
              <option value="all">All permitted projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.reference} · {project.title}</option>
              ))}
            </select>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </label>
        )}
      </header>

      {selectedProject && tab === "analysis" && (
        <section
          aria-label="Selected project preview"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border bg-card px-3 py-2 text-xs"
        >
          <span className="font-mono text-primary">{selectedProject.reference}</span>
          <h2 className="min-w-0 font-semibold text-foreground">{selectedProject.title}</h2>
          <span className="text-muted-foreground">{phaseName || "Phase not recorded"}</span>
          <span className="text-muted-foreground">
            {savedStage ? [savedStage, stageDefinition?.name].filter(Boolean).join(" · ") : "Stage not recorded"}
          </span>
          <span className="ml-auto rounded border border-border px-2 py-0.5 capitalize">
            {selectedProject.status || "Status not recorded"}
          </span>
        </section>
      )}

      {tab === "analysis" && projectId !== "all" && (
        <section className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-card px-3 py-2" aria-label="Project analysis view mode">
          <span className="mr-1 text-xs font-semibold text-muted-foreground">View</span>
          <button type="button" aria-pressed={analysisLens === "project"} className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${analysisLens === "project" ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted"}`} onClick={() => setAnalysisLens("project")}>Overall project</button>
          {viewerDepartmentCode && <button type="button" aria-pressed={analysisLens === "department" && analysisDepartment === viewerDepartmentCode} className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${analysisLens === "department" && analysisDepartment === viewerDepartmentCode ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted"}`} onClick={() => { setAnalysisDepartment(viewerDepartmentCode); setAnalysisLens("department"); }}>My department · {viewerDepartmentCode}</button>}
          {canSwitchAnalysisDepartment && <>
            <label htmlFor="project-analysis-department" className="sr-only">Department view</label>
            <select id="project-analysis-department" className="h-8 rounded-md border border-border bg-background px-2 text-xs" value={analysisDepartment || "all"} onChange={(event) => { const value = event.target.value; setAnalysisDepartment(value === "all" ? "" : value); setAnalysisLens(value === "all" ? "project" : "department"); }}>
              <option value="all">All permitted departments</option>
              {Array.from(new Set(analyses.flatMap((analysis) =>
                analysis.work.map((record) => normalizeDepartmentCode(record.fields["department"] || record.area)),
              ).filter(Boolean))).sort().map((code) => <option key={code} value={code}>{code}</option>)}
            </select>
          </>}
          <span className="ml-auto text-[10px] text-muted-foreground">Details follow your authorized project records.</span>
        </section>
      )}

      {tab === "inputs" ? (!canViewRequirements ? <section className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Requirements and feasibility are available to authorized project roles.</section> : projectId === "all" && !hasRequirementSource ? <section className="rounded-xl border border-dashed border-border bg-card p-6 text-center"><h2 className="font-semibold">Choose a project first</h2><p className="mt-1 text-sm text-muted-foreground">Search above and select a project to open its requirements and feasibility review.</p></section> : renderProjectInputs ? renderProjectInputs(projectId, (id) => { if (onShowProgress) { onShowProgress(id); return; } setProjectId(id); setQuery(""); setAnalysisLens("project"); setTab("analysis"); }, (id) => { if (projects.some((project) => project.id === id)) { setProjectId(id); onProjectSelection?.(id); setQuery(""); } }) : <section className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Requirements and feasibility editing is available in the authorized project workspace.</section>)  : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              ["Projects", analyses.length],
              ["Approved department records", `${approved} / ${inputs.length}`],
              ["Awaiting decision", awaitingDecision.length],
              ["Blocked handoffs", dependencies.filter((d) => d.blocked).length],
              ["Departments with records", deptCodes.length],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border/70 bg-card p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-xl font-semibold mt-1">{value}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Counts describe permitted saved records, not certified lifecycle completion. Unmapped
            requirements remain unknown.
          </p>
          {awaitingDecision.length > 0 && (
            <section aria-label="Reviews awaiting decision" className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs">
              <p className="font-medium">{awaitingDecision.length} saved review{awaitingDecision.length === 1 ? "" : "s"} awaiting a decision</p>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                {awaitingDecision.slice(0, 4).map((record) => (
                  <li key={record.id}>{record.title} · {record.status.replaceAll("_", " ")}</li>
                ))}
                {awaitingDecision.length > 4 && <li>{awaitingDecision.length - 4} more</li>}
              </ul>
              <p className="mt-1 text-muted-foreground">A stage stays at its current position until its required review is approved.</p>
            </section>
          )}
          {projectId === "all" && analyses.length > 0 && <>
          <section className="rounded-xl border border-border/70 bg-card p-4 space-y-3">
            <h2 className="text-sm font-semibold">Department work records</h2>
            <div className="flex flex-wrap gap-2">
              {deptCodes.length ? (
                deptCodes.map((code) => {
                  const rows = analyses
                    .flatMap((a) => a.departments)
                    .filter((d) => d.code === code);
                  return (
                    <div key={code} className="rounded-lg border border-border/60 p-3 text-xs">
                      <strong>{code}</strong>
                      <p>
                        {rows.reduce((n, d) => n + d.approved, 0)} /{" "}
                        {rows.reduce((n, d) => n + d.total, 0)} approved records
                      </p>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-muted-foreground">No department work records recorded.</p>
              )}
            </div>
          </section>

          </>}
          <div className="grid gap-3">
            {analyses.map((a) => {
              const departmentCode = projectId !== "all" && analysisLens === "department" ? analysisDepartment : "";
              const scopedWork = departmentCode ? a.work.filter((record) => normalizeDepartmentCode(record.fields["department"] || record.area) === normalizeDepartmentCode(departmentCode)) : a.work;
              const scopedTasks = scopedWork.filter((record) => record.type === "Task");
              const completedTaskCount = scopedTasks.filter((record) => analysisComplete(record.status)).length;
              const activeTaskCount = scopedTasks.filter((record) => /in[ _-]?progress|active|doing/i.test(record.status)).length;
              const blockedTaskCount = scopedTasks.filter((record) => /blocked|on[ _-]?hold/i.test(record.status)).length;
              const openTaskCount = Math.max(0, scopedTasks.length - completedTaskCount - activeTaskCount - blockedTaskCount);
              const scopedDependencies = departmentCode ? a.dependencies.filter((dependency) => [dependency.provider, dependency.waiting].some((value) => normalizeDepartmentCode(value) === normalizeDepartmentCode(departmentCode))) : a.dependencies;
              const updates = projectLifecycleUpdates(scopedWork, scopedDependencies);
              const handovers = updates.deliverables.filter(record => record.type === "Handover");
              const scopedDocuments = departmentCode ? a.documents.filter((document) => document.linkedRecordRefs?.some((reference) => scopedWork.some((record) => record.id === reference))) : a.documents;
              if (projectId === "all") return <button key={a.project.id} type="button" onClick={() => { setProjectId(a.project.id); onProjectSelection?.(a.project.id); setQuery(""); }} className="grid w-full gap-3 rounded-xl border border-border/70 bg-card p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/20 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
                <span className="min-w-0"><span className="block font-mono text-xs text-primary">{a.project.reference}</span><span className="mt-0.5 block truncate text-sm font-semibold">{a.project.title}</span><span className="mt-1 block text-[11px] text-muted-foreground">{a.project.fields["currentStage"] || a.project.fields["lifecycleStage"] || "Stage not recorded"} · {completedTaskCount}/{scopedTasks.length} visible tasks · {a.documents.length} linked documents</span></span>
                <span className="rounded border border-border px-2 py-1 text-xs">{a.project.status}</span><span className="inline-flex items-center gap-1 text-xs font-medium text-primary">Open project <ArrowRight className="size-3"/></span>
              </button>;
              return <article
                key={a.project.id}
                className="rounded-xl border border-border/70 bg-card p-4 space-y-3 text-xs"
              >
                {onOpenProject && (
                  <button
                    className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 hover:bg-secondary"
                    onClick={() => onOpenProject(a.project)}
                  >
                    {canManageWorkflow ? "Manage in Department Work" : "View Department Work"}
                    <ArrowRight className="size-3" />
                  </button>
                )}
                <ProjectFlowDiagram key={`${a.project.id}:${departmentCode || "all"}`} fields={a.project.fields} tasks={scopedTasks} deliverables={updates.deliverables} documents={scopedDocuments} departmentCode={departmentCode || undefined} onManageWork={canManageWorkflow && onOpenProject ? () => onOpenProject(a.project) : undefined} canCompleteTask={canCompleteTask} onCompleteTask={onCompleteTask} taskAssignment={taskAssignment} taskUpdatePending={taskUpdatePending} taskUpdateError={taskUpdateError}/>
                <section aria-label="Project quick view" className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-3">
                  <div>
                    <h3 className="font-semibold">Task status</h3>
                    <p>{completedTaskCount}/{scopedTasks.length} visible complete{activeTaskCount > 0 && ` · ${activeTaskCount} in progress`}{openTaskCount > 0 && ` · ${openTaskCount} open`}{blockedTaskCount > 0 && ` · ${blockedTaskCount} blocked`}</p>
                  </div>
                  <div>
                    <h3 className="font-semibold">Lifecycle updates</h3>
                    <p>{updates.deliverables.filter((record) => analysisComplete(record.status)).length} / {updates.deliverables.length} complete or approved</p>
                    <ul className="mt-1 space-y-1 text-muted-foreground">
                      {updates.deliverables.slice(0, 4).map((record) => (
                        <li key={record.id}>{record.title} · {record.status}</li>
                      ))}
                    </ul>
                    {updates.deliverables.length > 4 && <p className="text-muted-foreground">{updates.deliverables.length - 4} more in the project records</p>}
                  </div>
                  <div>
                    <h3 className="font-semibold">Department handoffs</h3>
                    <p>{handovers.length} handover {handovers.length === 1 ? "record" : "records"} · {updates.handoffs.length} {updates.handoffs.length === 1 ? "dependency" : "dependencies"} · {updates.handoffs.filter((handoff) => handoff.blocked).length} blocked</p>
                    <ul className="mt-1 space-y-1">
                      {handovers.map(record => <li key={record.id} className="break-words">
                        <span className="font-medium capitalize">{record.status}</span> · {record.title}
                        <span className="block text-muted-foreground">{record.reference}</span>
                      </li>)}
                    </ul>
                  </div>
                </section>
                <ProjectLifecycleGantt fields={a.project.fields} tasks={scopedTasks} updates={updates}/>
                <details className="rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold">Task dates</summary><div className="mt-3"><ProjectTaskDateTimeline tasks={scopedTasks}/></div></details>
                <p className="text-xs text-muted-foreground">Task totals and details use the saved records available to this role. Restricted task records are not included.</p>
                <details className="group rounded-lg border border-border/80 bg-muted/20">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 items-center gap-2">
                      <ArrowLeftRight className="size-4 shrink-0 text-primary" />
                      <span className="min-w-0">
                        <span className="block font-semibold">Cross-team dependencies</span>
                        <span className="block text-[11px] text-muted-foreground">Saved project dependencies and their current next steps</span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="rounded border border-border/80 px-2 py-1 tabular-nums">
                        {scopedDependencies.length} linked · {scopedDependencies.filter((dependency) => dependency.blocked).length} blocked
                      </span>
                      <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
                    </span>
                  </summary>
                  <div className="space-y-2 border-t border-border/70 p-3">
                    {scopedDependencies.length ? scopedDependencies.map((dependency) => (
                      <div key={dependency.id} className="grid gap-2 rounded-md border border-border/70 bg-background/70 p-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                        <div className="min-w-0">
                          <p className="font-medium">{dependency.needed}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {dependency.provider} / {dependency.owner} <ArrowRight className="mx-1 inline size-3" /> {dependency.waiting} · {dependency.waitingRecord}
                          </p>
                          <p className="mt-1 text-[11px]">Next: {dependency.nextAction}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className={`rounded border px-2 py-1 ${dependency.blocked ? "border-amber-500/40 text-amber-700 dark:text-amber-300" : "border-emerald-500/40 text-emerald-700 dark:text-emerald-300"}`}>
                            {dependency.state}
                          </span>
                          <span className="text-muted-foreground">Milestone: {dependency.milestone}</span>
                        </div>
                      </div>
                    )) : (
                      <p className="rounded-md border border-dashed border-border/80 px-3 py-2 text-[11px] text-muted-foreground">
                        No explicit project dependency links are saved yet. This is not a confirmation that the project has no blockers.
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground">This view reads saved record links. Handoff acknowledgements and donor/receiver sign-off are not configured in the shared project data yet.</p>
                  </div>
                </details>
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    [
                      "Department stage",
                      a.project.fields["currentStage"] ||
                        a.project.fields["lifecycleStage"] ||
                        "Not recorded",
                    ],
                    ["Target", a.project.fields["targetDate"] || "Not recorded"],
                    [
                      "Visible tasks completed",
                      `${completedTaskCount} / ${scopedTasks.length}`,
                    ],
                    ["Linked documents", scopedDocuments.length],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                {a.inputs.filter(record => ["totalPlannedUnits","lotQuantity","acceptedUnits","heldUnits","pendingInspectionUnits","remainingPlannedUnits"].every(key => /^\d+$/.test(record.fields[key] || ""))).map(record => <div key={record.id} className="rounded border border-border p-2 space-y-1">
                  <p className="font-medium">Saved production disposition · {record.reference}</p>
                  <p>{record.fields["acceptedUnits"]} internal QA-pass units + {record.fields["heldUnits"]} held + {record.fields["pendingInspectionUnits"]} pending inspection = {record.fields["lotQuantity"]} illustrative lot units</p>
                  <p>{record.fields["totalPlannedUnits"]} planned · {record.fields["remainingPlannedUnits"]} remaining</p>
                  {(Number(record.fields["acceptedUnits"])+Number(record.fields["heldUnits"])+Number(record.fields["pendingInspectionUnits"]) !== Number(record.fields["lotQuantity"]) || Number(record.fields["totalPlannedUnits"])-Number(record.fields["lotQuantity"]) !== Number(record.fields["remainingPlannedUnits"])) && <p role="alert" className="text-destructive">Source quantities do not reconcile.</p>}
                </div>)}
                {a.project.fields["stageRemark"] && <p className="text-muted-foreground">{a.project.fields["stageRemark"]}</p>}
                {a.project.fields["nextAction"] && <p><strong>Next action:</strong> {a.project.fields["nextAction"]}</p>}
                {savedLifecycleHistory(a.project.fields["stageHistory"]).length > 0 && <details>
                  <summary className="cursor-pointer font-medium">Stage history</summary>
                  <div className="mt-2 space-y-2">{savedLifecycleHistory(a.project.fields["stageHistory"]).map(step => <div key={step.id} className="rounded border border-border/60 p-2 space-y-1">
                    <p className="font-medium">{step.name} · {step.status.replaceAll("_"," ")}</p><p className="text-muted-foreground">{step.startDate}{step.endDate ? ` → ${step.endDate}` : ""}</p><p>{step.remark}</p>{step.nextAction && <p>Next: {step.nextAction}</p>}
                  </div>)}</div>
                </details>}
              </article>;
            })}
          </div>
          {!analyses.length && (
            <p className="rounded-xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">No saved, authorized projects match this view. Project Analysis does not substitute sample projects or lifecycle activity.</p>
          )}
        </>
      )}
    </div>
  );
}

type WorkflowTaskAssignment = (task: AnalysisRecord) => {
  value: string;
  dueDate: string;
  status: string;
  revision: string;
  options: { id: string; name: string }[];
  onSave: (values: { assigneeId: string; dueDate: string; status: string }) => void;
} | undefined;

function ProjectFlowDiagram({ fields, tasks, deliverables, documents, departmentCode, onManageWork, canCompleteTask, onCompleteTask, taskAssignment, taskUpdatePending, taskUpdateError }: { fields: Record<string, string>; tasks: AnalysisRecord[]; deliverables: AnalysisRecord[]; documents: AnalysisDocument[]; departmentCode?: string | undefined; onManageWork?: (() => void) | undefined; canCompleteTask?: ((task: AnalysisRecord) => boolean) | undefined; onCompleteTask?: ((task: AnalysisRecord) => void) | undefined; taskAssignment?: WorkflowTaskAssignment | undefined; taskUpdatePending: boolean; taskUpdateError?: string | undefined }) {
  const savedStageOf = lifecycleRecordStage;
  const referencesFor = (record: AnalysisRecord) =>
    documents.filter((document) => document.linkedRecordRefs?.some((ref) => ref === record.id || ref === record.reference));
  const fileReferences = (record: AnalysisRecord) => {
    const attached = referencesFor(record);
    return attached.length > 0 && (
      <ul aria-label="Linked file references" className="mt-1 space-y-0.5 text-[11px] text-muted-foreground">
        {attached.map((document) => <li key={document.id}>File reference · {document.title} · {document.type}</li>)}
      </ul>
    );
  };
  const revision = readLifecycleBaseline(fields["lifecycleBaseline"]);
  const track = getRecordedProjectTrack(fields);
  const applicableStages = revision && track ? projectLifecycleStages(revision, track, fields["certificationRequired"] === "true") : [];
  const completed = new Set(recordedCompletedStageCodes(fields["completedStages"]));
  const currentStageCode = fields["currentStage"] || fields["lifecycleStage"] || "";
  const mappedCurrent = revision?.stages.find((stage) => stage.code === currentStageCode)?.phase;
  const savedPhase = fields["companyPhase"];
  const currentPhase = mappedCurrent || (COMPANY_PHASES.some(([code]) => code === savedPhase) ? savedPhase as CompanyPhase : undefined);
  const phaseOptions = COMPANY_PHASES.map(([code, title]) => {
    const phaseStages = applicableStages.filter((stage) => stage.phase === code);
    const doneCount = phaseStages.filter((stage) => completed.has(stage.code)).length;
    const state = code === currentPhase ? "Current" : !track ? "Not recorded" : !phaseStages.length ? "Not applicable" : doneCount === phaseStages.length ? "Complete" : doneCount ? "In progress" : "Planned";
    const stageCodes = new Set((revision?.stages || []).filter((stage) => stage.phase === code).map((stage) => stage.code));
    const phaseTasks = tasks.filter((task) => {
      const stage = task.fields["stageCode"] || task.fields["stage"] || task.fields["lifecycleStage"] || "";
      return stageCodes.has(stage) || stage === code;
    });
    return { code, title, state, phaseStages, doneCount, phaseTasks };
  });
  const [selectedPhase, setSelectedPhase] = useState<CompanyPhase>(currentPhase || phaseOptions[0]?.code || "TG_0");
  const [expanded, setExpanded] = useState(false);
  const [fullScreenDialog, setFullScreenDialog] = useState(false);
  const selected = phaseOptions.find((phase) => phase.code === selectedPhase) || phaseOptions[0];
  const totalStages = applicableStages.length;
  const completedStages = applicableStages.filter((stage) => completed.has(stage.code)).length;
  const completion = totalStages ? Math.round(completedStages / totalStages * 100) : 0;
  const currentStage = applicableStages.find((stage) => stage.code === currentStageCode);
  const phaseDepartments = new Map<string, typeof applicableStages>();
  for (const stage of selected?.phaseStages ?? []) {
    const owner = normalizeDepartmentCode(stage.department);
    if (!owner || (departmentCode && owner !== normalizeDepartmentCode(departmentCode))) continue;
    const stages = phaseDepartments.get(owner) ?? [];
    stages.push(stage);
    phaseDepartments.set(owner, stages);
  }

  if (!revision || !track) return <section className="rounded-xl border border-dashed border-border bg-muted/10 p-4" aria-label="Project workflow status"><h3 className="text-sm font-semibold">Project workflow</h3><p className="mt-1 text-xs text-muted-foreground">A saved project track and approved lifecycle baseline are required to show actual phase status. No sample lifecycle is substituted.</p></section>;

  const flow = (fullScreen: boolean) => <section className="rounded-xl border border-border bg-card p-4" aria-label="Project lifecycle block diagram">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="font-semibold">Project lifecycle status</h3><p className="text-[11px] text-muted-foreground">Select a phase to see its department stages and recorded work.</p></div>
      <div className="text-right"><span className="rounded border border-border/80 px-2 py-1 text-[11px]">{track ? `${completion}% stages complete` : "Track not recorded"}</span>{departmentCode && <p className="mt-1 text-[10px] text-muted-foreground">{departmentCode} work view</p>}</div>
    </div>
    {currentStage && <p className="mb-3 rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
      Current stage · {currentStage.code} · {currentStage.name} · {currentStage.department}
    </p>}
    {fields["scenarioScope"] && <p className="mb-2 text-xs text-muted-foreground">{fields["scenarioScope"]}</p>}
    <div className="mb-3 flex flex-wrap gap-2">
      {!fullScreen && <DialogTrigger asChild><Button type="button" size="sm" variant="outline">Open workflow</Button></DialogTrigger>}
    </div>
    <div className={fullScreen ? "grid items-start gap-3 md:grid-cols-[minmax(13rem,17rem)_minmax(0,1fr)]" : "space-y-3"}>
    <ol aria-label="Lifecycle phases" className={fullScreen ? "grid grid-cols-2 gap-1 md:grid-cols-1" : "grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5"}>
      {phaseOptions.map((phase) => {
        const active = selectedPhase === phase.code;
        const tone = phase.state === "Complete" ? "border-emerald-500/50 bg-emerald-500/5" : phase.state === "Current" ? "border-primary bg-primary/10" : phase.state === "In progress" ? "border-sky-500/50 bg-sky-500/5" : phase.state === "Not applicable" ? "border-border/60 bg-muted/30 text-muted-foreground" : "border-border bg-background";
        return <li key={phase.code}>
          <button type="button" aria-pressed={active} onClick={() => setSelectedPhase(phase.code)} className={`h-full w-full rounded-md border px-2 py-1.5 text-left transition-colors hover:border-primary/60 ${tone} ${active ? "ring-1 ring-primary/40" : ""}`}>
            <span className="flex items-center justify-between gap-2"><strong className="font-mono text-[11px]">{phase.code.replace("TG_", "TG-")}</strong><span className="text-[10px] tabular-nums text-muted-foreground">{phase.doneCount}/{phase.phaseStages.length} stages</span></span>
            <span className="mt-1 block text-[11px] font-medium leading-snug">{phase.title}</span>
            <span className="mt-1 flex items-center justify-between gap-2"><span className="text-[10px] font-semibold">{phase.state}</span><span className="text-[10px] text-muted-foreground">{phase.phaseTasks.length} task{phase.phaseTasks.length === 1 ? "" : "s"}</span></span>
          </button>
        </li>;
      })}
    </ol>
    {selected && <div className="mt-3 rounded-lg border border-border/70 bg-muted/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{selected.code.replace("TG_", "TG-")} · {selected.title}</p><span className="rounded border border-border/80 px-2 py-1 text-[10px]">{selected.state}</span></div>
      <p className="mt-1 text-[10px] text-muted-foreground">{track ? `${selected.doneCount} of ${selected.phaseStages.length} applicable stages recorded complete` : "Pin a track and baseline to calculate phase completion."} · {selected.phaseTasks.length} saved task{selected.phaseTasks.length === 1 ? "" : "s"}{departmentCode ? ` visible for ${departmentCode}` : " visible in this project view"}.</p>
      {phaseDepartments.size > 0 && <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Stage ownership by department">
        {[...phaseDepartments].map(([owner, stages]) => (
          <li key={owner} className="rounded-md border border-border bg-background p-2">
            <h4 className="font-semibold">{owner}</h4>
            <ul className="mt-1 space-y-1">
              {stages.map((stage) => {
                const count = selected.phaseTasks.filter((task) => savedStageOf(task) === stage.code && normalizeDepartmentCode(task.fields["department"] || task.area) === owner).length;
                const isCurrent = stage.code === currentStageCode;
                return <li key={stage.code} aria-current={isCurrent ? "step" : undefined} className={isCurrent ? "rounded border border-primary/40 bg-primary/10 px-2 py-1" : "px-2 py-1"}>
                  <p className="font-medium">{stage.code} · {stage.name}</p>
                  <p className="text-[10px] text-muted-foreground">{isCurrent ? "Current" : completed.has(stage.code) ? "Complete" : "Pending"} · {count} visible {count === 1 ? "task" : "tasks"}</p>
                </li>;
              })}
            </ul>
          </li>
        ))}
      </ul>}
      {fullScreen && selected.phaseStages.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Stages and saved tasks">
          {selected.phaseStages.map((stage) => {
            const stageTasks = selected.phaseTasks.filter((task) => savedStageOf(task) === stage.code);
            const stageDeliverables = deliverables.filter((record) => savedStageOf(record) === stage.code);
            const plannedTasks = fields["testOnly"] === "true"
              ? stage.tasks.filter((task) => !departmentCode || normalizeDepartmentCode(task.department) === normalizeDepartmentCode(departmentCode))
              : [];
            return (
              <li key={stage.code} className="rounded-md border border-border bg-background p-2">
                <p className="font-medium">{stage.code} · {stage.name}</p>
                <p className="text-[10px] text-muted-foreground">{completed.has(stage.code) ? "Complete" : stage.code === currentStageCode ? "Current" : "Pending"}</p>
                {stageTasks.length === 0 && <p className="mt-1 text-[10px] text-muted-foreground">No saved tasks visible for this stage.</p>}
                {stageTasks.length === 0 && plannedTasks.length > 0 && <ul className="mt-1 space-y-1 text-[11px] text-muted-foreground" aria-label="Planned sample tasks">
                  {plannedTasks.map((task) => <li key={task.id}>{task.title} · {task.department} · Planned sample</li>)}
                </ul>}
                {stageTasks.length > 0 && <ul className="mt-2 divide-y divide-border rounded-md border border-border">
                  {stageTasks.map((task) => {
                    const assignment = taskAssignment?.(task);
                    return <li key={task.id} className="grid gap-1 px-2 py-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(6rem,auto)_auto] sm:items-start">
                    <div><span className="font-medium">{task.title}</span>{fileReferences(task)}</div>
                    {!assignment && <span className="text-muted-foreground"><span className="sr-only">Assignee: </span>{task.fields["assignee"] || "Unassigned"}{task.fields["dueDate"] && ` · Due ${task.fields["dueDate"]}`}</span>}
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded border border-border px-1.5 py-0.5 text-[10px]"><span className="sr-only">Status: </span>{task.status}</span>
                      {onCompleteTask && canCompleteTask?.(task) && <Button type="button" size="sm" variant="outline" disabled={taskUpdatePending} onClick={() => onCompleteTask(task)}>Mark complete</Button>}
                    </div>
                    {assignment && <form key={assignment.revision} className="col-span-full flex flex-wrap items-end gap-2" onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      assignment.onSave({
                        assigneeId: String(data.get("assigneeId") ?? assignment.value),
                        dueDate: String(data.get("dueDate") ?? assignment.dueDate),
                        status: String(data.get("status") ?? assignment.status),
                      });
                    }}>
                      <label className="grid gap-1">Assignee
                        <select name="assigneeId" className="rounded border border-input bg-background p-1" defaultValue={assignment.value} disabled={taskUpdatePending}>
                          <option value="" disabled>Unassigned</option>
                          {assignment.value && !assignment.options.some((option) => option.id === assignment.value) && <option value={assignment.value}>{task.fields["assignee"] || "Current assignee"}</option>}
                          {assignment.options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                        </select>
                      </label>
                      <label className="grid gap-1">Due date
                        <input name="dueDate" type="date" className="rounded border border-input bg-background p-1" defaultValue={assignment.dueDate} disabled={taskUpdatePending} />
                      </label>
                      <label className="grid gap-1">Status
                        <select name="status" className="rounded border border-input bg-background p-1" defaultValue={assignment.status} disabled={taskUpdatePending}>
                          {[...new Set([assignment.status, "Open", "In Progress", "In review", "Complete", "Cancelled"])].map((status) =>
                            <option key={status} disabled={assignment.status === "In review" && status === "Complete"}>{status}</option>,
                          )}
                        </select>
                      </label>
                      <Button type="submit" size="sm" disabled={taskUpdatePending}>Save task</Button>
                    </form>}
                  </li>})}
                </ul>}
                {stageDeliverables.length > 0 && <div className="mt-2 border-t border-border pt-2">
                  <p className="text-[11px] font-semibold">Stage deliverables</p>
                  <ul className="mt-1 space-y-1.5">
                    {stageDeliverables.map((record) => <li key={record.id}>
                      <span>{record.reference} · {record.title} · {record.status}</span>
                      {fileReferences(record)}
                    </li>)}
                  </ul>
                </div>}
              </li>
            );
          })}
        </ul>
      )}
      {(fullScreen ? selected.phaseTasks.filter((task) => (task.fields["stageCode"] || task.fields["stage"] || task.fields["lifecycleStage"]) === selected.code) : selected.phaseTasks.slice(0, 5)).map((task) => (
        <p key={task.id} className="mt-1 border-t border-border/50 pt-1">{task.title} · {task.status}{task.fields["assignee"] ? ` · ${task.fields["assignee"]}` : ""}</p>
      ))}
      {!fullScreen && selected.phaseTasks.length === 0 && <p className="mt-2 text-[10px] text-muted-foreground">No saved tasks are visible for this phase.</p>}
    </div>}
    </div>
  </section>;

  return <Dialog open={expanded} onOpenChange={(open) => {
    setExpanded(open);
    if (!open) setFullScreenDialog(false);
  }}>
    {flow(false)}
    {expanded && <DialogContent className={fullScreenDialog
      ? "h-dvh max-h-dvh max-w-none content-start overflow-y-auto rounded-none p-4 sm:rounded-none"
      : "max-h-[80dvh] w-[calc(100%-1.5rem)] max-w-3xl content-start overflow-y-auto p-4"}>
      <div className="pr-20">
        <DialogTitle>Project workflow</DialogTitle>
        <DialogDescription>Browse stages and saved work by phase. Use the Gantt for the same lifecycle on a Day or Week timeline.</DialogDescription>
      </div>
      {onManageWork && <div>
        <Button type="button" size="sm" variant="outline" onClick={() => {
          setExpanded(false);
          onManageWork();
        }}>Manage department work <ArrowRight aria-hidden="true" /></Button>
      </div>}
      {taskUpdateError && <p role="alert" className="text-xs text-destructive">{taskUpdateError}</p>}
      <Button type="button" size="icon" variant="outline" className="absolute right-13 top-3 size-8 rounded-full" aria-label={fullScreenDialog ? "Compact view" : "Full screen"} title={fullScreenDialog ? "Compact view" : "Full screen"} onClick={() => setFullScreenDialog((value) => !value)}>{fullScreenDialog ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}</Button>
      {flow(true)}
    </DialogContent>}
  </Dialog>;
}

function ProjectTaskDateTimeline({ tasks }: { tasks: AnalysisRecord[] }) {
  if (!tasks.length) {
    return <p className="text-xs text-muted-foreground">No saved tasks are available in this project view for your role.</p>;
  }
  const { dated, undated } = taskDueDateTimeline(tasks);
  const firstDate = dated[0]?.dueDate ?? "";
  const lastDate = dated.at(-1)?.dueDate ?? "";
  const firstDay = firstDate ? Date.parse(`${firstDate}T00:00:00Z`) : 0;
  const lastDay = lastDate ? Date.parse(`${lastDate}T00:00:00Z`) : 0;
  const span = Math.max(86_400_000, lastDay - firstDay);
  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3" aria-label="Project task due-date timeline">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-semibold">Saved task due dates</h3>
          <p className="text-xs text-muted-foreground">Calendar milestones from the project’s saved Tasks; no dates are inferred.</p>
        </div>
        <p className="text-[11px] text-muted-foreground">{dated.length} dated · {undated.length} without a valid due date</p>
      </div>
      {dated.length > 0 ? (
        <div className="overflow-x-auto">
          <div className="min-w-[620px]">
            <div className="mb-2 grid grid-cols-[minmax(220px,1fr)_minmax(300px,1.3fr)] gap-3 text-[10px] text-muted-foreground">
              <span>Task · stage · owner</span>
              <div className="flex justify-between border-b border-border pb-1"><span>{firstDate}</span><span>{lastDate}</span></div>
            </div>
            <ol className="min-w-0 max-h-72 space-y-1 overflow-x-hidden overflow-y-auto">
              {dated.map(({ task, dueDate, stage, owner }) => {
                const position = ((Date.parse(`${dueDate}T00:00:00Z`) - firstDay) / span) * 100;
                return <li key={task.id} className="grid grid-cols-[minmax(220px,1fr)_minmax(300px,1.3fr)] items-center gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium" title={task.title}>{task.title}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{stage} · {owner}</p>
                  </div>
                  <div className="relative flex h-7 items-center rounded-sm bg-muted/50 px-2">
                    <div className="absolute inset-x-2 top-1/2 border-t border-border" />
                    <span className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-background bg-primary" style={{ left: `calc(8px + (100% - 16px) * ${position / 100})` }} title={`${dueDate} · ${task.status}`} />
                    <span className="relative ml-auto rounded bg-card/90 px-1 text-[10px]">{dueDate} · {task.status}</span>
                  </div>
                </li>;
              })}
            </ol>
          </div>
        </div>
      ) : (
        <p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">No saved task due dates yet. Add dates in Tasks to place milestones on this timeline.</p>
      )}
      {undated.length > 0 && <p className="text-[11px] text-muted-foreground">Unscheduled tasks stay off the calendar timeline until a valid due date is saved.</p>}
    </section>
  );
}

export function ProjectLifecycleGantt({ fields, tasks = [], workflowStages, updates }: { fields: Record<string, string>; tasks?: AnalysisRecord[]; workflowStages?: { code: string; name: string; phase: string; prerequisites: string[]; status: "completed" | "ready" | "in_progress" | "planned" | "not_applicable" }[] | undefined; updates?: ReturnType<typeof projectLifecycleUpdates> }) {
  const [scale, setScale] = useState<"day" | "week">("week");
  const pinnedBaseline = readLifecycleBaseline(fields["lifecycleBaseline"]);
  const baseline = pinnedBaseline;
  const track = getRecordedProjectTrack(fields);
  if (!baseline || !track) return <p className="text-xs text-muted-foreground">A lifecycle track and saved schedule are needed to show the Gantt chart.</p>;
  const certification = fields["certificationRequired"] === "true";
  const stages = (workflowStages?.length ? workflowStages : projectLifecycleStages(baseline, track, certification))
    .filter((stage) => !("status" in stage && stage.status === "not_applicable") &&
      baseline.stages.some((definition) => definition.code === stage.code));
  if (!stages.length) return null;
  const currentStage = fields["currentStage"] || fields["lifecycleStage"] || "";
  const completed = new Set(recordedCompletedStageCodes(fields["completedStages"]));
  const rows = stages.map((stage) => ({
    stage,
    duration: getDefaultStageDurationDays(baseline, baseline.stages.find(definition => definition.code === stage.code)!),
    status: "status" in stage ? stage.status : undefined,
  }));
  // The lifecycle baseline defines the sequence. `workflowStages` may be
  // returned in task/status query order, while the chart renders phase groups.
  const currentPosition = baseline.stages.findIndex((stage) => stage.code === currentStage);
  const closurePosition = baseline.stages.findIndex((stage) => stage.code === "CL_03");
  const stageOrderNeedsReview = currentPosition >= 0 && closurePosition >= 0 && currentPosition > closurePosition;
  const recordedStageMissing = Boolean(currentStage && !rows.some(({ stage }) => stage.code === currentStage));
  const total = rows.reduce((sum, row) => sum + row.duration, 0);
  const completeCount = rows.filter(({ stage, status }) => status === "completed" || (!status && completed.has(stage.code))).length;
  const progress = Math.round((completeCount / rows.length) * 100);
  let timelineOffset = 0;
  const phases = COMPANY_PHASES.map(([code, title]) => {
    const phaseRows = rows.filter(({ stage }) => stage.phase === code);
    const duration = phaseRows.reduce((sum, row) => sum + row.duration, 0);
    const offset = timelineOffset;
    timelineOffset += duration;
    return { code, title, rows: phaseRows, duration, offset, complete: phaseRows.filter(({ stage, status }) => status === "completed" || (!status && completed.has(stage.code))).length };
  }).filter(phase => phase.rows.length > 0);
  const daysPerColumn = scale === "day" ? 1 : 5;
  const columnWidth = scale === "day" ? 48 : 112;
  const columns = Math.ceil(total / daysPerColumn);
  const timelineWidth = columns * columnWidth;
  return (
    <section className="rounded-xl border border-border bg-card p-4 shadow-xs" aria-label="Project lifecycle Gantt chart">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div><h3 className="font-semibold">Project lifecycle Gantt</h3><p className="text-xs text-muted-foreground">{completeCount} of {rows.length} applicable stages complete · {progress}% stages complete · relative working days · saved baseline {baseline.id}</p></div>
        <Dialog>
          <DialogTrigger asChild><Button type="button" size="sm" variant="outline"><Maximize2 aria-hidden="true" />Full Gantt view</Button></DialogTrigger>
          <DialogContent className="flex h-[95dvh] w-[98vw] max-w-none flex-col gap-3 overflow-hidden p-4 sm:max-w-none">
            <DialogTitle>Project lifecycle Gantt</DialogTitle>
            <DialogDescription>Relative working days from the saved baseline. Each week represents five working days. Task counts show saved records available to this role.</DialogDescription>
            <div className="flex gap-2" aria-label="Timeline scale">
              <Button size="sm" variant={scale === "day" ? "default" : "outline"} aria-pressed={scale === "day"} onClick={() => setScale("day")}>Day</Button>
              <Button size="sm" variant={scale === "week" ? "default" : "outline"} aria-pressed={scale === "week"} onClick={() => setScale("week")}>Week</Button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-border" tabIndex={0} aria-label="Scrollable lifecycle timeline">
              <div style={{ width: timelineWidth + 288 }}>
                <div className="sticky top-0 z-20 flex border-b border-border bg-card text-xs">
                  <div className="sticky left-0 z-10 w-72 shrink-0 border-r border-border bg-card p-2 font-semibold">Stage and status</div>
                  {Array.from({ length: columns }, (_, index) => (
                    <div key={index} className="shrink-0 border-r border-border px-1 py-2 text-center" style={{ width: columnWidth }}>
                      {scale === "day" ? `D${index + 1}` : `Week ${index + 1}`}
                    </div>
                  ))}
                </div>
                {phases.map((phase) => {
                  let day = phase.offset;
                  const phaseUpdates = updates?.forStages(new Set(phase.rows.map(({ stage }) => stage.code)));
                  return <div key={phase.code}>
                    <div className="border-b border-border bg-muted">
                      <div className="sticky left-0 w-72 px-3 py-2 text-xs font-semibold">{phase.title}
                        {phaseUpdates && <p className="font-normal text-muted-foreground">{phaseUpdates.deliverables.filter((record) => analysisComplete(record.status)).length}/{phaseUpdates.deliverables.length} linked records complete or approved · {phaseUpdates.handoffs.filter((handoff) => handoff.blocked).length}/{phaseUpdates.handoffs.length} handoffs blocked</p>}
                      </div>
                    </div>
                    {phase.rows.map(({ stage, duration, status }) => {
                      const start = day;
                      day += duration;
                      const stageTasks = tasks.filter((task) => lifecycleRecordStage(task) === stage.code);
                      const stageUpdates = updates?.forStages(new Set([stage.code]));
                      const stageDeliverables = stageUpdates?.deliverables ?? [];
                      const stageHandoffs = stageUpdates?.handoffs ?? [];
                      const savedWorkCount = stageTasks.length + stageDeliverables.length + stageHandoffs.length;
                      const done = status === "completed" || (!status && completed.has(stage.code));
                      const current = !done && (status === "in_progress" || stage.code === currentStage);
                      const ready = !done && !current && (status === "ready" || (!status && stage.prerequisites.every((code) => completed.has(code))));
                      const label = done ? "Complete" : current ? "Current" : ready ? "Ready next" : "Planned";
                      const tone = done ? "bg-emerald-500" : current ? "bg-primary" : ready ? "bg-sky-500" : "bg-muted-foreground/40";
                      return <div key={stage.code} className="border-b border-border">
                        <div className="flex text-xs">
                          <div className="sticky left-0 z-10 w-72 shrink-0 border-r border-border bg-card px-3 py-1.5">
                            <p className="font-medium">{stage.code} · {stage.name}</p>
                            <p className="text-muted-foreground">{label} · D{start + 1}–D{day}</p>
                            {savedWorkCount > 0 && <p className="text-[10px] text-muted-foreground">
                            {stageTasks.length > 0 && `${stageTasks.filter((task) => analysisComplete(task.status)).length}/${stageTasks.length} visible tasks complete`}
                            {stageTasks.length > 0 && stageDeliverables.length > 0 && " · "}
                            {stageDeliverables.length > 0 && `${stageDeliverables.filter((record) => analysisComplete(record.status)).length}/${stageDeliverables.length} deliverables complete or approved`}
                            {stageHandoffs.some((handoff) => handoff.blocked) && ` · ${stageHandoffs.filter((handoff) => handoff.blocked).length} blocked handoffs`}
                            </p>}
                          </div>
                          <div className="relative flex flex-1 items-center" style={{ backgroundImage: "linear-gradient(to right, var(--border) 1px, transparent 1px)", backgroundSize: `${columnWidth}px 100%` }}>
                            <span className={`absolute h-3 rounded-sm ${tone}`} style={{ left: start / daysPerColumn * columnWidth, width: duration / daysPerColumn * columnWidth }} aria-hidden="true" />
                          </div>
                        </div>
                        {savedWorkCount > 0 && <div className="col-span-full border-b border-border bg-muted/10 px-3 py-1.5 text-[10px] text-muted-foreground" aria-label={`Saved work for ${stage.code}`}>
                          {stageTasks.map((task) => <p key={`task-${task.id}`}>
                            Task · {task.title} · {task.status}{task.fields["assignee"] ? ` · ${task.fields["assignee"]}` : ""}{task.fields["dueDate"] ? ` · Due ${task.fields["dueDate"]}` : ""}
                          </p>)}
                          {stageDeliverables.map((record) => <p key={`deliverable-${record.id}`}>
                            Deliverable · {record.reference} · {record.title} · {record.status}
                          </p>)}
                          {stageHandoffs.map((handoff) => <p key={`handoff-${handoff.id}`}>
                            Handoff · {handoff.needed} · {handoff.state}{handoff.blocked ? ` · Blocked · ${handoff.nextAction}` : ""}
                          </p>)}
                        </div>}
                      </div>;
                    })}
                  </div>;
                })}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Gantt lifecycle completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-primary to-primary transition-[width] duration-700 motion-reduce:transition-none" style={{width:`${progress}%`}}/></div>
      {stageOrderNeedsReview && <p role="status" className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">The recorded current stage appears after the closure stage in this project’s pinned sequence. This chart reflects the saved baseline; review the lifecycle mapping if this is not an intentional reopen.</p>}
      {recordedStageMissing && <p role="status" className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">Recorded stage {currentStage} is not part of the applicable track or pinned baseline, so it is not positioned on this timeline.</p>}
      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="mb-1 grid grid-cols-[230px_minmax(460px,1fr)] gap-3 text-[10px] text-muted-foreground"><span>Lifecycle phase · stage coverage</span><div className="flex justify-between border-b border-border pb-1"><span>Day 1</span><span>Day {Math.max(1,Math.round(total/2))}</span><span>Day {total}</span></div></div>
          <ol className="space-y-1.5">
            {phases.map((phase) => {
              const phaseUpdates = updates?.forStages(new Set(phase.rows.map(({ stage }) => stage.code)));
              const phaseStageCodes = new Set(phase.rows.map(({ stage }) => stage.code));
              const phaseTasks = tasks.filter((task) => phaseStageCodes.has(lifecycleRecordStage(task)));
              const completedTasks = phaseTasks.filter((task) => analysisComplete(task.status)).length;
              const activeTasks = phaseTasks.filter((task) => /in[ _-]?progress|active|doing/i.test(task.status)).length;
              const blockedTasks = phaseTasks.filter((task) => /blocked|on[ _-]?hold/i.test(task.status)).length;
              const openTasks = Math.max(0, phaseTasks.length - completedTasks - activeTasks - blockedTasks);
              let phaseOffset = phase.offset;
              const hasCurrent = phase.rows.some(({ stage, status }) => (stage.code === currentStage || status === "in_progress") && status !== "completed");
              const isDone = phase.complete === phase.rows.length;
              const hasReady = phase.rows.some(({ stage, status }) => status === "ready" || (!status && !completed.has(stage.code) && stage.code !== currentStage && stage.prerequisites.every(prerequisite => completed.has(prerequisite))));
              const phaseStatus = isDone ? "Complete" : hasCurrent ? "Current" : hasReady ? "Ready next" : "Planned";
              return <li key={phase.code} className="grid grid-cols-[230px_minmax(460px,1fr)] items-center gap-3 text-xs">
                <div className="min-w-0"><strong className="block truncate text-[11px] text-foreground">{phase.title}</strong><span className="text-[10px] text-muted-foreground">{phase.complete}/{phase.rows.length} stages · {phase.duration}d · {phaseStatus}</span>
                  {phaseUpdates && (phaseUpdates.deliverables.length > 0 || phaseUpdates.handoffs.length > 0) && (
                    <p className="text-[10px] text-muted-foreground">
                      {phaseUpdates.deliverables.filter((record) => analysisComplete(record.status)).length}/{phaseUpdates.deliverables.length} linked records complete or approved · {phaseUpdates.handoffs.filter((handoff) => handoff.blocked).length}/{phaseUpdates.handoffs.length} handoffs blocked
                    </p>
                  )}
                  {phaseTasks.length > 0 && <p className="text-[10px] text-muted-foreground" aria-label={`${phase.title}: ${completedTasks} of ${phaseTasks.length} visible tasks complete${activeTasks ? `, ${activeTasks} in progress` : ""}${openTasks ? `, ${openTasks} open` : ""}${blockedTasks ? `, ${blockedTasks} blocked` : ""}`}>
                    Visible tasks · {completedTasks}/{phaseTasks.length} complete{activeTasks > 0 && ` · ${activeTasks} in progress`}{openTasks > 0 && ` · ${openTasks} open`}{blockedTasks > 0 && ` · ${blockedTasks} blocked`}
                  </p>}
                </div>
                <div className="relative h-7 rounded-md bg-muted/40 ring-1 ring-inset ring-border/60">
                  {phase.rows.map(({ stage, duration, status }) => {
                    const offset = phaseOffset;
                    phaseOffset += duration;
                    const stageDone = status === "completed" || (!status && completed.has(stage.code));
                    const stageCurrent = !stageDone && (status === "in_progress" || stage.code === currentStage);
                    const stageReady = !stageDone && !stageCurrent && (status === "ready" || (!status && stage.prerequisites.every(prerequisite => completed.has(prerequisite))));
                    const tone = stageDone ? "bg-emerald-500" : stageCurrent ? "bg-primary" : stageReady ? "bg-sky-500" : "bg-muted-foreground/40";
                    return <span key={stage.code} className={`absolute inset-y-1 rounded-sm ${tone} transition-[left,width,background-color] duration-500 motion-reduce:transition-none`} style={{ left: `${offset/total*100}%`, width: `${Math.max(duration/total*100,0.65)}%` }} title={`${stage.code} · ${stage.name} · ${stageDone ? "Complete" : stageCurrent ? "Current" : stageReady ? "Ready" : "Planned"} · days ${offset+1}–${offset+duration}`} />;
                  })}
                </div>
              </li>;
            })}
          </ol>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Planned sequence · relative working days. This is not a saved task due-date schedule.</p>
    </section>
  );
}
