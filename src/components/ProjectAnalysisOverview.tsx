import type { ReactNode } from "react";
import { getDefaultStageDurationDays, projectLifecycleStages, readLifecycleBaseline, defaultLifecycleRevision, COMPANY_PHASES, type CompanyPhase } from '@/lib/lifecycle-baseline';
import { getRecordedProjectTrack, recordedCompletedStageCodes } from '@/lib/canonical-lifecycle';
import { PROJECT_INPUT_PARAMETERS } from "@/lib/project-inputs";
import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  FolderKanban,
  Search,
  ArrowRight,
  Layers,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Box,
  XCircle,
  FileText,
  Building,
  Check,
  ArrowLeftRight,
  ChevronDown,
} from "lucide-react";
import { ResponsiveFilterBar, CompactFilterSelect } from "@/components/ResponsiveFilterBar";
import {
  projectAnalysis,
  savedLifecycleHistory,
  analysisComplete,
  approvedInput,
  taskDueDateTimeline,
  type AnalysisRecord,
  type AnalysisDocument,
} from "@/lib/project-analysis-data";
import {
  LIFECYCLE_SCENARIOS,
  type LifecycleScenario,
  type ScenarioDependency,
} from "@/lib/lifecycle-scenarios";

export function ProjectAnalysisOverview({
  projects,
  records,
  documents,
  onOpenProject,
  renderProjectInputs,
  onShowProgress,
  sampleProjectId,
  onOpenSampleRequirements,
  initialProjectId = "all",
  initialTab = "inputs",
  showProjectSelector = true,
  viewerDepartmentCode,
  canSwitchAnalysisDepartment = false,
}: {
  projects: AnalysisRecord[];
  records: AnalysisRecord[];
  documents: AnalysisDocument[];
  onOpenProject?: ((project: AnalysisRecord) => void) | undefined;
  onOpenSampleRequirements?: ((id: string) => void) | undefined;
  sampleProjectId?: string | undefined;
  onShowProgress?: ((id: string) => void) | undefined;
  renderProjectInputs?: ((projectId: string, openAnalysis: (id: string) => void) => ReactNode) | undefined;
  initialProjectId?: string | undefined;
  initialTab?: "analysis" | "scenarios" | "inputs" | undefined;
  showProjectSelector?: boolean;
  viewerDepartmentCode?: string | null;
  canSwitchAnalysisDepartment?: boolean;
}) {
  const [projectId, setProjectId] = useState(initialProjectId);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"analysis" | "scenarios" | "inputs">(initialTab);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("all");
  const [analysisLens, setAnalysisLens] = useState<"project" | "department">("project");
  const [analysisDepartment, setAnalysisDepartment] = useState(viewerDepartmentCode || "");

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
  const deptCodes = Array.from(
    new Set(analyses.flatMap((a) => a.departments.map((d) => d.code))),
  ).sort();

  const filteredScenarios = LIFECYCLE_SCENARIOS.filter((s) => {
    if (selectedScenarioId !== "all" && s.id !== selectedScenarioId) return false;
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      s.title.toLowerCase().includes(q) ||
      s.fixtureKey.toLowerCase().includes(q) ||
      (s.projectCode?.toLowerCase().includes(q) ?? false) ||
      (s.enquiryCode?.toLowerCase().includes(q) ?? false) ||
      (s.clientName?.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="space-y-4">
      {tab !== "inputs" && <header className="flex items-start justify-between gap-3 border-b border-border/40 pb-3">
        <div>
          <h1 className="text-xl font-semibold">{tab === "scenarios" ? "Lifecycle Scenarios" : "Project Analysis"}</h1>
        </div>
      </header>}

      {tab !== "inputs" && (
        <ResponsiveFilterBar label="Project analysis filters">
          {tab === "analysis" && sampleProjectId && <Button size="sm" variant="outline" onClick={() => { setQuery(""); setProjectId(sampleProjectId); }}>Open sample project</Button>}
          <div className="filter-search">
            <Search />
            <input
              aria-label="Search project analysis"
              placeholder="Search code, title or client…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {showProjectSelector && tab !== "scenarios" && (
            <CompactFilterSelect
              label="Project"
              icon={FolderKanban}
              value={projectId}
              onChange={setProjectId}
              options={[
                { value: "all", label: "All permitted projects" },
                ...projects.map((p) => ({ value: p.id, label: `${p.reference} · ${p.title}` })),
              ]}
            />
          )}
        </ResponsiveFilterBar>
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
              {Array.from(new Set(analyses.flatMap((analysis) => analysis.departments.map((department) => department.code)))).sort().map((code) => <option key={code} value={code}>{code}</option>)}
            </select>
          </>}
          <span className="ml-auto text-[10px] text-muted-foreground">Details follow your authorized project records.</span>
        </section>
      )}

      {tab === "inputs" ? (renderProjectInputs ? renderProjectInputs(projectId, (id) => { if (onShowProgress) { onShowProgress(id); return; } setProjectId(id); setQuery(""); setAnalysisLens("project"); setTab("analysis"); }) : <section className="space-y-3"><h2 className="font-semibold">Project Input & Feasibility Template</h2><p className="text-xs text-muted-foreground">Sign in to the shared TEST workspace to save requirements and department assessments against an enquiry or project.</p><div className="overflow-auto rounded border"><table className="w-full text-xs"><thead><tr>{["Section / parameter","Input to confirm","Primary review","Supporting reviews","Dependent teams"].map(t=><th className="p-2 text-left" key={t}>{t}</th>)}</tr></thead><tbody>{PROJECT_INPUT_PARAMETERS.map(p=><tr key={p.id} className="border-t"><td className="p-2">{p.section}<strong className="block">{p.label}</strong></td><td className="p-2">{p.hint}</td><td className="p-2">{p.lead}</td><td className="p-2">{p.reviewers.join(", ")}</td><td className="p-2">{p.consumers.join(", ")}</td></tr>)}</tbody></table></div></section>) : tab === "scenarios" ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-primary uppercase tracking-wide">
                Seven Lifecycle Scenarios (§14.14 · Reference &amp; Training)
              </span>
              <span className="text-[11px] text-muted-foreground">
                Synthetic connected verification pack · No real production side effects
              </span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Demonstrates six synthetic sample projects plus one declined pre-project enquiry.
              Includes verified clientless boundary (S01), terminal declination with zero project creation (S02),
              client PoC (S03), system pilot (S04), pilot refinement regression (S05), and mathematically reconciled bulk production (S06).
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedScenarioId("all")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors ${selectedScenarioId === "all" ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border hover:bg-muted"}`}
              >
                All Scenarios (7)
              </button>
              {LIFECYCLE_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedScenarioId(s.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors ${selectedScenarioId === s.id ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground border-border hover:bg-muted"}`}
                >
                  {s.id}: {s.fixtureKey}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            {filteredScenarios.map((scenario) => (
              <article
                key={scenario.id}
                className="rounded-xl border border-border/80 bg-card p-5 space-y-4 text-xs shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/50 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                        {scenario.id}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {scenario.fixtureKey}
                      </span>
                      {scenario.projectCode ? (
                        <span className="rounded bg-secondary px-2 py-0.5 font-mono text-xs font-semibold">
                          Project: {scenario.projectCode}
                        </span>
                      ) : (
                        <span className="rounded bg-destructive/10 px-2 py-0.5 font-mono text-xs font-semibold text-destructive">
                          No Project Created (§14.14 Invariant)
                        </span>
                      )}
                      {scenario.enquiryCode && (
                        <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs">
                          Enquiry: {scenario.enquiryCode}
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-semibold text-foreground mt-1.5">
                      {scenario.title}
                    </h2>
                    <p className="text-muted-foreground mt-0.5">
                      {scenario.isExternalClient
                        ? `Client: ${scenario.clientName}`
                        : `Internal Scope: ${scenario.clientName} (Clientless Boundary)`}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                      Fixture Status
                    </span>
                    <p className="font-semibold text-primary">{scenario.fixtureKey}</p>
                    {scenario.projectCode && onOpenProject && projects.find((p) => p.reference === scenario.projectCode) && (
                      <button
                        type="button"
                        className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors cursor-pointer"
                        onClick={() => {
                          const match = projects.find((p) => p.reference === scenario.projectCode);
                          if (match) onOpenProject(match);
                        }}
                      >
                        Open Live Project
                        <ArrowRight className="size-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-border/60 bg-muted/30 p-3 space-y-1.5">
                    <p className="font-semibold text-foreground flex items-center gap-1.5">
                      <Clock className="size-3.5 text-primary" />
                      Lifecycle Position & History
                    </p>
                    <p className="text-muted-foreground leading-relaxed">
                      {scenario.currentPosition}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-muted/30 p-3 space-y-1.5">
                    <p className="font-semibold text-foreground flex items-center gap-1.5">
                      <AlertTriangle className="size-3.5 text-amber-500" />
                      Current Gate Remark & Next Action
                    </p>
                    <p className="text-foreground font-medium">
                      {scenario.stageRemark}
                    </p>
                    <p className="text-primary font-medium mt-1">
                      Next: {scenario.currentNextAction}
                    </p>
                  </div>
                </div>

                {scenario.productionReconciliation && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="size-4" />
                        TEST Quantity Reconciliation · Illustrative Sample Only
                      </span>
                      <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        150 + 5 + 45 = 200 | 500 - 200 = 300
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
                      <div className="rounded-md border border-border bg-card p-2 text-center">
                        <span className="text-[10px] text-muted-foreground uppercase">Total Planned</span>
                        <p className="text-base font-bold text-foreground">
                          {scenario.productionReconciliation.totalPlannedUnits}
                        </p>
                      </div>
                      <div className="rounded-md border border-border bg-card p-2 text-center">
                        <span className="text-[10px] text-muted-foreground uppercase">Lot 1 Quantity</span>
                        <p className="text-base font-bold text-foreground">
                          {scenario.productionReconciliation.lotQuantity}
                        </p>
                      </div>
                      <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-2 text-center">
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-300 uppercase font-semibold">Internal QA pass · TEST</span>
                        <p className="text-base font-bold text-emerald-700 dark:text-emerald-300">
                          {scenario.productionReconciliation.acceptedUnits}
                        </p>
                      </div>
                      <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-center">
                        <span className="text-[10px] text-amber-700 dark:text-amber-300 uppercase font-semibold">MRB Held</span>
                        <p className="text-base font-bold text-amber-700 dark:text-amber-300">
                          {scenario.productionReconciliation.heldUnits}
                        </p>
                      </div>
                      <div className="rounded-md border border-border bg-card p-2 text-center">
                        <span className="text-[10px] text-muted-foreground uppercase">Pending Insp</span>
                        <p className="text-base font-bold text-foreground">
                          {scenario.productionReconciliation.pendingInspectionUnits}
                        </p>
                      </div>
                      <div className="rounded-md border border-border bg-card p-2 text-center">
                        <span className="text-[10px] text-muted-foreground uppercase">Remaining Planned</span>
                        <p className="text-base font-bold text-foreground">
                          {scenario.productionReconciliation.remainingPlannedUnits}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground pt-1">
                      * Illustrative test counts only. No customer acceptance, real inspection, product release, inventory posting, or dispatch is represented.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="font-semibold text-foreground flex items-center gap-1.5">
                    <Layers className="size-3.5 text-primary" />
                    Cross-Department Dependencies ({scenario.dependencies.length})
                  </h3>
                  <div className="rounded-lg border border-border/70 overflow-hidden">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-muted/50 border-b border-border/60 text-muted-foreground">
                          <th className="p-2 font-medium">What is Needed</th>
                          <th className="p-2 font-medium">Deliverable</th>
                          <th className="p-2 font-medium">Provider & Lead</th>
                          <th className="p-2 font-medium">Waiting Department</th>
                          <th className="p-2 font-medium">State</th>
                          <th className="p-2 font-medium">Next Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {scenario.dependencies.map((dep) => (
                          <tr key={dep.id} className="hover:bg-muted/20">
                            <td className="p-2 font-medium text-foreground">
                              {dep.whatNeeded}
                              {dep.criticalPath && (
                                <span className="ml-1.5 rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-300">
                                  Critical Path
                                </span>
                              )}
                            </td>
                            <td className="p-2 font-mono text-primary">{dep.deliverableCode}</td>
                            <td className="p-2">
                              {dep.providerDept} · <span className="text-muted-foreground">{dep.providerLead}</span>
                            </td>
                            <td className="p-2">{dep.waitingDept}</td>
                            <td className="p-2">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium border ${
                                  dep.state === "Approved/Frozen"
                                    ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30 dark:text-emerald-300"
                                    : dep.state === "Under Review"
                                      ? "bg-blue-500/10 text-blue-700 border-blue-500/30 dark:text-blue-300"
                                      : dep.state === "Returned/Rework"
                                        ? "bg-destructive/10 text-destructive border-destructive/30"
                                        : "bg-muted text-muted-foreground border-border"
                                }`}
                              >
                                {dep.state}
                              </span>
                            </td>
                            <td className="p-2 text-muted-foreground max-w-xs">{dep.nextAction}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <details className="pt-1">
                  <summary className="cursor-pointer font-medium text-primary hover:underline">
                    View Complete Stage History ({scenario.stageHistory.length} Stages)
                  </summary>
                  <div className="mt-2 space-y-2 border-t border-border/50 pt-2">
                    {scenario.stageHistory.map((stg) => (
                      <div key={stg.stageId} className="rounded border border-border/50 p-2 text-[11px] space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-foreground">
                            {stg.stageId}: {stg.stageName}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              stg.status === "Completed"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : stg.status === "Declined"
                                  ? "bg-destructive/10 text-destructive"
                                  : "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {stg.status}
                          </span>
                        </div>
                        <p className="text-muted-foreground">
                          <strong>Prerequisite:</strong> {stg.prerequisite}
                        </p>
                        <p className="text-muted-foreground">
                          <strong>Remark:</strong> {stg.stageRemark}
                        </p>
                        <p className="text-primary font-medium">
                          <strong>Decision / Reason:</strong> {stg.decisionOrReason}
                        </p>
                      </div>
                    ))}
                  </div>
                </details>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ["Projects", analyses.length],
              ["Approved department records", `${approved} / ${inputs.length}`],
              ["Open dependencies", dependencies.filter((d) => d.blocked).length],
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
          <section className="rounded-xl border border-border/70 bg-card overflow-hidden">
            <div className="border-b border-border/60 p-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Layers className="size-4" />
                Dependencies
              </h2>
              <p className="text-xs text-muted-foreground">
                Required input → provider / owner → waiting department → status → next action
              </p>
            </div>
            {!dependencies.length && (
              <p className="p-4 text-xs text-muted-foreground">
                No explicit dependency links recorded. This does not mean the project has no
                blockers.
              </p>
            )}
            {dependencies.map((d) => (
              <div
                key={`${d.project}:${d.id}`}
                className="border-b border-border/40 p-3 text-xs grid gap-2 md:grid-cols-3"
              >
                <div>
                  <p className="font-mono text-primary">
                    {d.project} · {d.reference}
                  </p>
                  <strong>{d.needed}</strong>
                  <p>
                    {d.provider} / {d.owner} → {d.waiting}
                  </p>
                </div>
                <div>
                  <span
                    className={`rounded border px-2 py-1 ${d.blocked ? "text-amber-600 border-amber-500/30" : "text-emerald-600 border-emerald-500/30"}`}
                  >
                    {d.state}
                  </span>
                  <p className="mt-2">Dependent record: {d.waitingRecord}</p>
                  <p>Milestone: {d.milestone}</p>
                </div>
                <p>{d.nextAction}</p>
              </div>
            ))}
          </section>
          </>}
          <div className="grid gap-3">
            {analyses.map((a) => {
              const departmentCode = projectId !== "all" && analysisLens === "department" ? analysisDepartment : "";
              const scopedWork = departmentCode ? a.work.filter((record) => (record.fields["department"] || record.area || "").toUpperCase() === departmentCode.toUpperCase()) : a.work;
              const scopedTasks = scopedWork.filter((record) => record.type === "Task");
              const scopedDependencies = departmentCode ? a.dependencies.filter((dependency) => [dependency.provider, dependency.waiting].some((value) => value.toUpperCase() === departmentCode.toUpperCase())) : a.dependencies;
              const scopedDocuments = departmentCode ? a.documents.filter((document) => document.linkedRecordRefs?.some((reference) => scopedWork.some((record) => record.id === reference))) : a.documents;
              return <article
                key={a.project.id}
                className="rounded-xl border border-border/70 bg-card p-4 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-primary">{a.project.reference}</p>
                    <h2 className="text-sm font-semibold">{a.project.title}</h2>
                  </div>
                  <span className="rounded border border-border px-2 py-1">{a.project.status}</span>
                </div>
                {a.project.id === sampleProjectId && onOpenSampleRequirements && <Button size="sm" variant="outline" onClick={() => onOpenSampleRequirements(a.project.id)}>Open sample requirements</Button>}
                {onOpenProject && a.project.id !== sampleProjectId && (
                  <button
                    className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 hover:bg-secondary"
                    onClick={() => onOpenProject(a.project)}
                  >
                    Open workspace
                    <ArrowRight className="size-3" />
                  </button>
                )}
                <ProjectFlowDiagram key={`${a.project.id}:${departmentCode || "all"}`} fields={a.project.fields} tasks={scopedTasks} departmentCode={departmentCode || undefined}/>
                <details className="rounded-lg border border-border p-3">
                  <summary className="cursor-pointer font-semibold">Schedule and task dates</summary>
                  <div className="mt-3 space-y-3">
                    <ProjectLifecycleGantt fields={a.project.fields} allowSampleSchedule={Boolean(sampleProjectId)}/>
                    <ProjectTaskDateTimeline tasks={scopedTasks}/>
                  </div>
                </details>
                <p className="text-xs text-muted-foreground">Project task totals cover all departments. Task details follow your department access.</p>
                <details className="group rounded-lg border border-border/80 bg-muted/20">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 items-center gap-2">
                      <ArrowLeftRight className="size-4 shrink-0 text-primary" />
                      <span className="min-w-0">
                        <span className="block font-semibold">Cross-team handoffs</span>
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
                      "Tasks completed",
                      `${departmentCode ? scopedTasks.filter((r) => analysisComplete(r.status)).length : a.project.fields["projectCompletedTaskCount"] ?? scopedTasks.filter((r) => analysisComplete(r.status)).length} / ${departmentCode ? scopedTasks.length : a.project.fields["projectTaskCount"] ?? scopedTasks.length}`,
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
            <p className="text-sm text-muted-foreground">No permitted projects match this view.</p>
          )}
        </>
      )}
    </div>
  );
}

function ProjectFlowDiagram({ fields, tasks, departmentCode }: { fields: Record<string, string>; tasks: AnalysisRecord[]; departmentCode?: string | undefined }) {
  const revision = readLifecycleBaseline(fields["lifecycleBaseline"]) ?? defaultLifecycleRevision();
  const track = getRecordedProjectTrack(fields);
  const applicableStages = track ? projectLifecycleStages(revision, track, fields["certificationRequired"] === "true") : [];
  const completed = new Set(recordedCompletedStageCodes(fields["completedStages"]));
  const currentStageCode = fields["currentStage"] || fields["lifecycleStage"] || "";
  const mappedCurrent = revision.stages.find((stage) => stage.code === currentStageCode)?.phase;
  const savedPhase = fields["companyPhase"];
  const currentPhase = COMPANY_PHASES.some(([code]) => code === savedPhase) ? savedPhase as CompanyPhase : mappedCurrent;
  const phaseOptions = COMPANY_PHASES.map(([code, title]) => {
    const phaseStages = applicableStages.filter((stage) => stage.phase === code);
    const doneCount = phaseStages.filter((stage) => completed.has(stage.code)).length;
    const state = code === currentPhase ? "Current" : !track ? "Not recorded" : !phaseStages.length ? "Not applicable" : doneCount === phaseStages.length ? "Complete" : doneCount ? "In progress" : "Planned";
    const stageCodes = new Set(revision.stages.filter((stage) => stage.phase === code).map((stage) => stage.code));
    const phaseTasks = tasks.filter((task) => {
      const stage = task.fields["stageCode"] || task.fields["stage"] || task.fields["lifecycleStage"] || "";
      return stageCodes.has(stage) || stage === code;
    });
    return { code, title, state, phaseStages, doneCount, phaseTasks };
  });
  const [selectedPhase, setSelectedPhase] = useState<CompanyPhase>(currentPhase || phaseOptions[0]?.code || "TG_0");
  const [expanded, setExpanded] = useState(false);
  const [fullScreenDialog, setFullScreenDialog] = useState(false);
  const [playing, setPlaying] = useState(false);
  const phaseIndex = COMPANY_PHASES.findIndex(([code]) => code === selectedPhase);
  useEffect(() => {
    if (!playing) return;
    const next = COMPANY_PHASES[phaseIndex + 1];
    const timer = window.setTimeout(() => {
      if (next) setSelectedPhase(next[0]);
      else setPlaying(false);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [playing, phaseIndex]);
  const selected = phaseOptions.find((phase) => phase.code === selectedPhase) || phaseOptions[0];
  const totalStages = applicableStages.length;
  const completedStages = applicableStages.filter((stage) => completed.has(stage.code)).length;
  const completion = totalStages ? Math.round(completedStages / totalStages * 100) : 0;

  const flow = (fullScreen: boolean) => <section className="rounded-xl border border-border bg-card p-4" aria-label="Project lifecycle block diagram">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="font-semibold">Project flow · TG_0 → TG_9</h3><p className="text-[11px] text-muted-foreground">Select a phase to see its tasks.</p></div>
      <div className="text-right"><span className="rounded border border-border/80 px-2 py-1 text-[11px]">{track ? `${completion}% recorded` : "Track not recorded"}</span>{departmentCode && <p className="mt-1 text-[10px] text-muted-foreground">{departmentCode} work view</p>}</div>
    </div>
    <div className="mb-3 flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => {
        if (!playing && phaseIndex === COMPANY_PHASES.length - 1) setSelectedPhase(COMPANY_PHASES[0][0]);
        setPlaying(!playing);
      }}>{playing ? "Pause walkthrough" : "Play walkthrough"}</Button>
      {!fullScreen && <DialogTrigger asChild><Button type="button" size="sm" variant="outline">Open workflow</Button></DialogTrigger>}
    </div>
    <div className={fullScreen ? "grid items-start gap-3 md:grid-cols-[minmax(15rem,22rem)_minmax(0,1fr)]" : "space-y-3"}>
    <ol aria-label="Lifecycle phases" className={fullScreen ? "grid grid-cols-2 gap-2 md:grid-cols-1" : "grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5"}>
      {phaseOptions.map((phase, index) => {
        const active = selectedPhase === phase.code;
        const tone = phase.state === "Complete" ? "border-emerald-500/50 bg-emerald-500/5" : phase.state === "Current" ? "border-primary bg-primary/10" : phase.state === "In progress" ? "border-sky-500/50 bg-sky-500/5" : phase.state === "Not applicable" ? "border-border/60 bg-muted/30 text-muted-foreground" : "border-border bg-background";
        return <li key={phase.code}>
          <button type="button" aria-pressed={active} onClick={() => { setPlaying(false); setSelectedPhase(phase.code); }} className={`h-full min-h-24 w-full rounded-lg border p-3 text-left transition-colors hover:border-primary/60 ${tone} ${active ? "ring-1 ring-primary/40" : ""}`}>
            <span className="flex items-center justify-between gap-2"><strong className="font-mono text-[11px]">{phase.code.replace("TG_", "TG-")}</strong><span className="text-[10px] tabular-nums text-muted-foreground">{index + 1}/10</span></span>
            <span className="mt-1 block text-[11px] font-medium leading-snug">{phase.title}</span>
            <span className="mt-2 flex items-center justify-between gap-2"><span className="text-[10px] font-semibold">{phase.state}</span><span className="text-[10px] text-muted-foreground">{phase.phaseTasks.length} task{phase.phaseTasks.length === 1 ? "" : "s"}</span></span>
          </button>
        </li>;
      })}
    </ol>
    {selected && <div className="mt-3 rounded-lg border border-border/70 bg-muted/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{selected.code.replace("TG_", "TG-")} · {selected.title}</p><span className="rounded border border-border/80 px-2 py-1 text-[10px]">{selected.state}</span></div>
      <p className="mt-1 text-[10px] text-muted-foreground">{track ? `${selected.doneCount} of ${selected.phaseStages.length} applicable stages recorded complete` : "Pin a track and baseline to calculate phase completion."} · {selected.phaseTasks.length} saved task{selected.phaseTasks.length === 1 ? "" : "s"}{departmentCode ? ` visible for ${departmentCode}` : " visible in this project view"}.</p>
      {selected.phaseTasks.length ? <ul className="mt-2 space-y-1.5">{(fullScreen ? selected.phaseTasks : selected.phaseTasks.slice(0, 5)).map((task) => <li key={task.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border/50 pt-1.5"><span className="min-w-0 font-medium">{task.title}</span><span className="shrink-0 text-[10px] text-muted-foreground">{task.status}{task.fields["assignee"] ? ` · ${task.fields["assignee"]}` : ""}</span></li>)}</ul> : <p className="mt-2 rounded border border-dashed border-border/70 px-2 py-1.5 text-[10px] text-muted-foreground">No saved task is explicitly mapped to this phase.</p>}
    </div>}
    </div>
  </section>;

  return <Dialog open={expanded} onOpenChange={(open) => {
    setExpanded(open);
    if (!open) setFullScreenDialog(false);
    setPlaying(false);
  }}>
    {flow(false)}
    {expanded && <DialogContent className={fullScreenDialog
      ? "h-dvh max-h-dvh max-w-none content-start overflow-y-auto rounded-none p-4 sm:rounded-none"
      : "max-h-[80dvh] w-[calc(100%-1.5rem)] max-w-3xl content-start overflow-y-auto p-4"}>
      <div className="pr-10">
        <DialogTitle>Project workflow</DialogTitle>
        <DialogDescription>Browse recorded phase status and tasks.</DialogDescription>
      </div>
      <div><Button type="button" size="sm" variant="outline" onClick={() => setFullScreenDialog((value) => !value)}>{fullScreenDialog ? "Compact view" : "Full screen"}</Button></div>
      {flow(true)}
    </DialogContent>}
  </Dialog>;
}

function ProjectTaskDateTimeline({ tasks }: { tasks: AnalysisRecord[] }) {
  if (!tasks.length) return null;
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

function ProjectLifecycleGantt({ fields, allowSampleSchedule }: { fields: Record<string, string>; allowSampleSchedule?: boolean }) {
  const pinnedBaseline = readLifecycleBaseline(fields["lifecycleBaseline"]);
  const baseline = pinnedBaseline ?? (allowSampleSchedule ? defaultLifecycleRevision() : undefined);
  const track = getRecordedProjectTrack(fields);
  if (!baseline || !track) return <p className="text-xs text-muted-foreground">A lifecycle track and saved schedule are needed to show the Gantt chart.</p>;
  const certification = fields["certificationRequired"] === "true";
  const stages = projectLifecycleStages(baseline, track, certification);
  if (!stages.length) return null;
  const currentStage = fields["currentStage"] || fields["lifecycleStage"] || "";
  const completed = new Set(recordedCompletedStageCodes(fields["completedStages"]));
  const rows = stages.map((stage) => ({
    stage,
    duration: getDefaultStageDurationDays(baseline, stage),
  }));
  const currentPosition = rows.findIndex(({ stage }) => stage.code === currentStage);
  const closurePosition = rows.findIndex(({ stage }) => stage.code === "CL_03");
  const stageOrderNeedsReview = currentPosition >= 0 && closurePosition >= 0 && currentPosition > closurePosition;
  const total = rows.reduce((sum, row) => sum + row.duration, 0);
  let elapsed = 0;
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-label="Project lifecycle Gantt chart">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div><h3 className="font-semibold">Project lifecycle Gantt</h3><p className="text-xs text-muted-foreground">Planned sequence · relative working days · {pinnedBaseline ? baseline.id : "Sample schedule from default stage durations"}</p></div>
        <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground"><span><i className="mr-1 inline-block size-2 rounded-sm bg-emerald-500"/>Complete</span><span><i className="mr-1 inline-block size-2 rounded-sm bg-primary"/>Current</span><span><i className="mr-1 inline-block size-2 rounded-sm bg-muted-foreground/40"/>Planned</span></div>
      </div>
      {stageOrderNeedsReview && <p role="status" className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">The recorded current stage appears after the closure stage in this project’s pinned sequence. This chart reflects the saved baseline; review the lifecycle mapping if this is not an intentional reopen.</p>}
      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="mb-1 grid grid-cols-[230px_minmax(460px,1fr)] gap-3 text-[10px] text-muted-foreground"><span>Applicable lifecycle stages</span><div className="flex justify-between border-b border-border pb-1"><span>Day 1</span><span>Day {Math.max(1,Math.round(total/2))}</span><span>Day {total}</span></div></div>
          <ol className="space-y-1.5">
            {rows.map(({ stage, duration }) => {
              const offset = elapsed;
              elapsed += duration;
              const isDone = completed.has(stage.code);
              const isCurrent = !isDone && stage.code === currentStage;
              const barTone = isDone ? "bg-emerald-500" : isCurrent ? "bg-primary" : "bg-muted-foreground/40";
              return <li key={stage.code} className="grid grid-cols-[230px_minmax(460px,1fr)] items-center gap-3 text-xs">
                <div className="min-w-0"><strong className="font-mono">{stage.code}</strong><span className="ml-2">{stage.name}</span><span className="ml-2 text-muted-foreground">{duration}d</span></div>
                <div className="relative h-6 rounded-sm bg-muted/50">
                  <div className={`absolute inset-y-0.5 rounded-sm ${barTone}`} style={{ left: `${offset/total*100}%`, width: `${Math.max(duration/total*100,1.2)}%` }} title={`${stage.code}: planned day ${offset+1}–${offset+duration}`} />
                  <span className="absolute inset-y-0 flex items-center px-2 text-[10px] font-medium text-foreground">{isDone ? "Complete" : isCurrent ? "Current stage" : "Planned"} · day {offset+1}–{offset+duration}</span>
                </div>
              </li>;
            })}
          </ol>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">This is a lifecycle plan based on the pinned stage durations, not a saved task due-date schedule. Use Tasks for assigned dates and completion evidence.</p>
    </section>
  );
}
