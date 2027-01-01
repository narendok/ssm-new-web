import { sharedPollInterval } from "@/lib/shared-polling";
import { ProjectMasterSpecSheet } from './ProjectMasterSpecSheet';
import { readLifecycleBaseline, projectLifecycleStages, recordedStageOmissions, defaultLifecycleRevision, COMPANY_PHASES } from '@/lib/lifecycle-baseline';
import { ProjectLifecycleConfiguration } from './ProjectLifecycleConfiguration';
import { ProjectLifecycleGantt } from './ProjectAnalysisOverview';
import { getProjectInputs, type InputSnapshot } from '@/lib/project-inputs.functions';
import { SharedMasterSelect } from "@/components/SharedMasterSelect";
import { Button } from "@/components/ui/button";
import { SalesEnquiriesAndOpportunities, defaultCustomers, defaultEnquiriesOpportunities } from "./SalesWorkspaceAndCustomerRegister";
import { Sparkles } from "lucide-react";
import { matchesWorkspaceDocument } from "@/lib/sidebar-selection";
import { getSharedTestWorkspace } from "@/lib/shared-test.functions";
import { getSharedStageDraftDocuments } from "@/lib/shared-stage-drafts.functions";
import type { TestMembership } from "@/lib/test-auth.functions";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import React, { useState, useEffect } from "react";
import { DepartmentLeadCoordinationCenter, TaskChecklistView, type TaskRecord, type TeamMember } from "./DepartmentLeadCoordinationCenter";
import { ApprovalsFullPageView, type ApprovalRecord } from "./ApprovalsFullPageView";
import type { Persona } from "./RoleAwareSidebar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { recordsForProject, documentsForProject } from "@/lib/project-workspace";
import { recordStageLabel } from "@/lib/lifecycle-record-presentation";
import { businessDate } from "@/lib/business-date";
import { departmentOwnsReusableDesignAssets } from "@/lib/reusable-assets";
import { sortTaskRecords, taskLane } from "@/lib/task-board";
import {
  getRecordedProjectTrack,
  getApplicableStagesForTrack,
  CANONICAL_STAGE_TEMPLATES,
  recordedCompletedStageCodes,
  computeProgressiveStageAndTaskState,
} from "@/lib/canonical-lifecycle";
import {
  Plus,
  FileText,
  CheckCircle2,
  Clock,
  Users,
  ShieldCheck,
  ArrowRight,
  FileSpreadsheet,
  ExternalLink,
  ChevronRight,
  AlertCircle,
  Search,
} from "lucide-react";

type WorkspaceDocument = {
  id: string;
  title: string;
  type: string;
  lifecycle?: string | undefined;
  revision?: string | undefined;
  linkedRecordRefs?: string[] | undefined;
};

type Props = {
  salesPipeline?: React.ComponentProps<typeof SalesEnquiriesAndOpportunities> | undefined;
  salesPipelineView?: React.ReactNode;
  departmentCode: string;
  departmentName: string;
  lead: string;
  records: TaskRecord[];
  projects: TaskRecord[];
  documents: WorkspaceDocument[];
  sharedTestMembership?: TestMembership | undefined;
  approvals: ApprovalRecord[];
  approvalPersona?: Persona | undefined;
  approvalCurrentUser?: string | undefined;
  approvalUserRole?: string | undefined;
  onApproveApproval?: (id: string, notes?: string) => boolean | void | Promise<boolean | void>;
  onRejectApproval?: (id: string, reason: string) => boolean | void | Promise<boolean | void>;
  onReturnApproval?: (id: string, reworkNotes: string) => boolean | void | Promise<boolean | void>;
  team: TeamMember[];
  projectScope: string;
  recordTypeFilter?: string | null | undefined;
  onClearRecordTypeFilter?: (()=>void) | undefined;
  initialTab?: "dashboard" | "overview" | "tasks" | "deliverables" | "approvals" | "records" | "team" | "sales-pipeline" | undefined;
  dashboardAudience?: "lead" | "member" | "admin" | undefined;
  dashboardAssignee?: string | undefined;
  dashboardMemberId?: string | undefined;
  onProjectChange: (value: string) => void;
  onCreateRecord: () => void;
  onSmartUploadRecord?: (() => void) | undefined;
  canCreateRecord?: boolean | undefined;
  canCreateTask?: boolean | undefined;
  onOpenAssetCatalog?: (()=>void) | undefined;
  onOpenInputs?: ((sourceId?:string) => void) | undefined;
  onOpenAnalysis?: ((projectId: string) => void) | undefined;
  onCreateDeliverable?: (() => void) | undefined;
  onCreateProject?: (() => void) | undefined;
  onOpenRecord: (id: string) => void;
  onOpenTask?: ((task: TaskRecord) => void) | undefined;
  onOpenTasks?: (() => void) | undefined;
  onOpenApprovals?: (()=>void) | undefined;
  onToggleTaskTimer?: ((taskId: string, action: "start" | "stop") => void) | undefined;
  onOpenRecords?: (()=>void) | undefined;
  onOpenDocument: (id: string) => void;
  onUpdateTask: (id: string, patch: Partial<TaskRecord>, action: string) => boolean | void | Promise<boolean | void>;
  stageTaskAssignees?: (id: string) => TeamMember[] | undefined;
  onCreateTask: (task: {
    title: string;
    priority: TaskRecord["priority"];
    assignee: string;
    assigneeName?: string;
    projectId: string;
    stageCode?: string;
    dueDate: string;
    notes: string;
  }) => boolean | void | Promise<boolean | void>;
  onRequestStageReview?: ((projectId: string, stageCode: string, notes?: string) => Promise<boolean | void>) | undefined;
  onAdvanceStage?: ((projectId: string, targetStage: string, notes?: string) => Promise<boolean | void>) | undefined;
};

export function DepartmentProjectWorkspace(props: Props) {
  const { departmentCode, departmentName, lead, projects, projectScope } = props;
  const loadSharedWorkspace = useServerFn(getSharedTestWorkspace);
  const loadStageDraftDocuments = useServerFn(getSharedStageDraftDocuments);
  const loadInputSheets=useServerFn(getProjectInputs);
  const inputSheets=useQuery({queryKey:['project-inputs',props.sharedTestMembership?.organizationId,props.sharedTestMembership?.membershipId],queryFn:()=>loadInputSheets(),enabled:Boolean(props.sharedTestMembership)});
  const sharedWorkspace = useQuery({
    queryKey: ["shared-test-workspace", props.sharedTestMembership?.organizationId, props.sharedTestMembership?.membershipId],
    queryFn: () => loadSharedWorkspace(),
    enabled: Boolean(props.sharedTestMembership),
    refetchInterval: sharedPollInterval(30000),
  });
  const sharedDocs: WorkspaceDocument[] = (sharedWorkspace.data?.documents || []).map((document) => ({
    id: document.id,
    title: document.title,
    type: document.document_type,
    lifecycle: "Registered",
    revision: "Not recorded",
    linkedRecordRefs: document.record_id ? [document.record_id] : [],
  }));
  const workspaceDocuments: WorkspaceDocument[] = [
    ...props.documents,
    ...sharedDocs.filter((sd) => !props.documents.some((d) => d.id === sd.id || d.title === sd.title)),
  ];
  const isSalesDept = departmentCode.toUpperCase() === "SAL";
  const canOpenProjectInputs = departmentCode.toUpperCase() === "SAL" ||
    Boolean(props.sharedTestMembership && !props.sharedTestMembership.isClient && ["admin", "department_lead"].includes(props.sharedTestMembership.role));
  const canOpenReusableAssets = departmentOwnsReusableDesignAssets(departmentCode);
  const initialWorkspaceTab = props.initialTab === "team"
    ? "overview"
    : props.initialTab === "deliverables"
      ? "records"
      : props.initialTab ?? "overview";
  const [activeTab, setActiveTab] = useState<"dashboard" | "overview" | "tasks" | "deliverables" | "approvals" | "records" | "sales-pipeline">(initialWorkspaceTab);

  useEffect(() => {
    if (props.initialTab) {
      setActiveTab(props.initialTab === "team" ? "overview" : props.initialTab === "deliverables" ? "records" : props.initialTab);
    }
  }, [props.initialTab]);
  const [recordSearch, setRecordSearch] = useState(props.recordTypeFilter ?? "");
  const [stageWork, setStageWork] = useState<{ projectId: string; code: string } | null>(null);
  const [stageTaskSaving, setStageTaskSaving] = useState<string | null>(null);
  const [stageTaskMessage, setStageTaskMessage] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  useEffect(() => {
    setRecordSearch(props.recordTypeFilter ?? "");
  }, [props.recordTypeFilter]);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [quickViewApprovalId, setQuickViewApprovalId] = useState<string | null>(null);
  const [selectedTargetStage, setSelectedTargetStage] = useState("");
  const [advanceNotes, setAdvanceNotes] = useState("");
  const [advanceBusy, setAdvanceBusy] = useState(false);
  const [advanceError, setAdvanceError] = useState("");
  const [advanceNotice, setAdvanceNotice] = useState("");
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [quickTaskProject, setQuickTaskProject] = useState("");
  const [quickTaskStageCode, setQuickTaskStageCode] = useState("");
  const [quickTaskAssignee, setQuickTaskAssignee] = useState("");
  const [quickTaskDueDate, setQuickTaskDueDate] = useState("");
  const [quickTaskSaving, setQuickTaskSaving] = useState(false);
  const [quickTaskError, setQuickTaskError] = useState("");
  const [walkthroughPhaseCode, setWalkthroughPhaseCode] = useState("");
  const [walkthroughStageCode, setWalkthroughStageCode] = useState("");

  const project = projects.find((item) => item.reference === projectScope || item.id === projectScope);
  const quickSelectedProject = projects.find((item) => item.id === quickTaskProject || item.reference === quickTaskProject);
  const quickSelectedTrack = quickSelectedProject ? getRecordedProjectTrack(quickSelectedProject.fields) : null;
  const quickStageOptions = quickSelectedTrack ? getApplicableStagesForTrack(quickSelectedTrack) : [];
  const quickCurrentStage = quickSelectedProject?.fields["currentStage"] || quickSelectedProject?.fields["lifecycleStage"] || quickSelectedProject?.fields["stage"] || "";
  const openProjectInputs=()=>props.onOpenInputs?.(project?.id);
  let inputSnapshot:InputSnapshot|undefined=inputSheets.data;
  if(!props.sharedTestMembership && typeof window!=='undefined'){
    try{const saved=JSON.parse(localStorage.getItem('ssm:demo-project-input-sheets:v1')||'null') as InputSnapshot|null;if(saved&&Array.isArray(saved.sheets)&&Array.isArray(saved.events))inputSnapshot=saved;}catch{/* Absent local draft data stays absent. */}
  }
  const inputSheet=inputSnapshot?.sheets.filter(s=>[project?.id,project?.fields['sourceOpportunityId']].includes(s.project_record_id||'') || [project?.id,project?.fields['sourceOpportunityId']].includes(s.source_record_id)).sort((a,b)=>b.revision-a.revision)[0];
  const track = getRecordedProjectTrack(project?.fields);


  useEffect(() => {
    setSelectedTargetStage("");
    setAdvanceError("");
    setAdvanceNotice("");
  }, [project?.id, track]);

  const currentStageCode = String(
    project?.fields?.["currentStage"] ||
    project?.fields?.["lifecycleStage"] ||
    project?.fields?.["stage"] ||
    (project as { stage?: string } | undefined)?.stage ||
    "CM_01"
  );
  const currentStageIsInSavedBaseline = Boolean(
    readLifecycleBaseline(project?.fields?.["lifecycleBaseline"])?.stages.some(
      (stage) => stage.code === currentStageCode,
    ),
  );
  const recordedCurrentStageCode = String(
    project?.fields?.["currentStage"] || project?.fields?.["lifecycleStage"] || project?.fields?.["stage"] ||
    (project as { stage?: string } | undefined)?.stage || ""
  );

  const completedStageCodes = React.useMemo(() => {
    if (!project) return [];
    const fromFields = (project.fields?.["completedStages"] || project.fields?.["completed_stages"] || []) as string[];
    return recordedCompletedStageCodes(fromFields);
  }, [project]);

  const eligibleStages = React.useMemo(() => {
    if (!project || !track || !(readLifecycleBaseline(project.fields['lifecycleBaseline'])?.stages.some(stage=>stage.code===currentStageCode) || CANONICAL_STAGE_TEMPLATES.some(stage => stage.stageCode === currentStageCode))) return [];
    const effectiveCompleted = completedStageCodes;
    const progressiveState = computeProgressiveStageAndTaskState({
      projectId: project.id,
      track,
      stageDefinitions: readLifecycleBaseline(project.fields['lifecycleBaseline']) ? projectLifecycleStages(readLifecycleBaseline(project.fields['lifecycleBaseline'])!, track,project.fields['certificationRequired']==='true') : undefined,
      enableCertification:project.fields['certificationRequired']==='true',
      omittedStageCodes:Object.keys(recordedStageOmissions(project.fields['omittedStages'])),
      completedStageCodes: effectiveCompleted,
      inProgressStageCodes: [recordedCurrentStageCode].filter(Boolean),
    });
    return progressiveState.stages.filter(
      (stg) => stg.status === "ready" && (stg.stageCode!=='CL_01'||!readLifecycleBaseline(project.fields['lifecycleBaseline'])||['true','false'].includes(project.fields['certificationRequired']||''))
    );
  }, [project, track, completedStageCodes, recordedCurrentStageCode]);
  const projectLifecycleState = React.useMemo(() => {
    if (!project || !track) return null;
    const baseline = readLifecycleBaseline(project.fields["lifecycleBaseline"]);
    const state = computeProgressiveStageAndTaskState({
      projectId: project.id,
      track,
      stageDefinitions: baseline ? projectLifecycleStages(baseline, track, project.fields["certificationRequired"] === "true") : undefined,
      enableCertification: project.fields["certificationRequired"] === "true",
      omittedStageCodes: Object.keys(recordedStageOmissions(project.fields["omittedStages"])),
      completedStageCodes,
      inProgressStageCodes: [currentStageCode].filter(Boolean),
    });
    return state.stages;
  }, [project, track, completedStageCodes, currentStageCode]);
  const lifecycleDefinitions = React.useMemo(
    () => readLifecycleBaseline(project?.fields["lifecycleBaseline"]) || defaultLifecycleRevision(),
    [project?.id, project?.fields["lifecycleBaseline"]],
  );
  const lifecycleDefinitionByCode = React.useMemo(
    () => new Map(lifecycleDefinitions.stages.map(stage => [stage.code, stage])),
    [lifecycleDefinitions],
  );
  const all = projectScope === "all" || activeTab === "dashboard";
  const records = all ? props.records : recordsForProject(props.records, project);
  const documents = (all ? workspaceDocuments : project ? documentsForProject(workspaceDocuments, records, project) : []).filter(document => matchesWorkspaceDocument(document, props.recordTypeFilter));
  const sourceIds = new Set(records.map((record) => record.id));
  const approvals = props.approvals.filter(
    (approval) =>
      all ||
      sourceIds.has(approval.recordId) ||
      Boolean(project && [project.id, project.reference].includes(approval.project ?? ""))
  );
  const work = records.filter((record) => record.type !== "Project" && record.status !== "Archived");
  const taskRecords = work.filter((record) => record.type === "Task");
  const dashboardTaskRecords = props.dashboardAudience === "member" && props.dashboardAssignee
    ? taskRecords.filter((task) => (task.fields["assignee"] || "").trim().toLowerCase() === props.dashboardAssignee!.trim().toLowerCase())
    : taskRecords;
  const today = businessDate();
  const todayTasks = sortTaskRecords(dashboardTaskRecords.filter((task) => {
    const lane = taskLane(task, today);
    return lane === "today" || (lane === "review" && (!task.fields["dueDate"] || task.fields["dueDate"]! <= today));
  }), today).slice(0, 5);
  const plannedTasks = sortTaskRecords(dashboardTaskRecords.filter((task) => {
    const lane = taskLane(task, today);
    return lane === "todo" || (lane === "review" && Boolean(task.fields["dueDate"]) && task.fields["dueDate"]! > today);
  }), today).slice(0, 5);
  const dashboardCompletedTasks = dashboardTaskRecords.filter((task) => taskLane(task, today) === "completed").length;
  const dashboardPendingApprovals = approvals.filter((approval) => approval.outcome === "Pending");
  const deptWorkRecords = work.filter((record) => record.type !== "Task");
  const completed = work.filter((record) => record.status === "Approved" || record.status === "Released").length;
  const progress = work.length ? Math.round((completed / work.length) * 100) : 0;
  const owners = new Set(taskRecords.map((record) => record.fields["assignee"]));
  const team = all ? props.team : props.team.filter((member) => owners.has(member.name));
  const shownProjects = all ? projects : project ? [project] : [];
  const normalizedProjectSearch = projectSearch.trim().toLowerCase();
  const visibleProjects = projects.filter(item => !normalizedProjectSearch || `${item.reference} ${item.title} ${item.status}`.toLowerCase().includes(normalizedProjectSearch));
  const portfolioTasks = records.filter((record) => record.type === "Task");
  const isClosedTaskStatus = (status: string) => ["complete", "completed", "done", "approved", "released", "cancelled", "canceled"].includes(status.trim().toLowerCase());
  const portfolioOpenTasks = portfolioTasks.filter((task) => !isClosedTaskStatus(task.status));
  const portfolioPendingApprovals = props.approvals.filter((approval) => approval.outcome === "Pending");
  const projectScopedRecords = project ? recordsForProject(props.records, project).filter((record) => record.id !== project.id && record.status !== "Archived") : [];
  const projectTasks = projectScopedRecords.filter((record) => record.type === "Task");
  const stageWorkCode = project && stageWork?.projectId === project.id ? stageWork.code : "";
  const stageDraftQuery = useQuery({
    queryKey: ["shared-stage-draft-documents", props.sharedTestMembership?.organizationId, props.sharedTestMembership?.membershipId, stageWork?.projectId, stageWorkCode],
    queryFn: () => loadStageDraftDocuments({ data: {
      organizationId: props.sharedTestMembership!.organizationId,
      projectId: stageWork!.projectId,
      stageCode: stageWorkCode,
    } }),
    enabled: Boolean(stageWork && stageWorkCode && props.sharedTestMembership),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const stageWorkMatches = (record: TaskRecord) =>
    ["stageCode", "stage_code", "recordStage", "lifecycleStage", "stage"].some(
      (key) => record.fields[key]?.trim().toUpperCase() === stageWorkCode.toUpperCase(),
    );
  const openStageWork = (code: string) => {
    if (!project) return;
    setStageWork({ projectId: project.id, code });
  };
  const projectOpenTasks = projectTasks.filter((task) => !isClosedTaskStatus(task.status));
  const projectPendingApprovals = approvals.filter((approval) => approval.outcome === "Pending");
  const lifecycleCompletedCount = projectLifecycleState?.filter((stage) => stage.status === "completed").length ?? 0;
  const lifecycleProgress = projectLifecycleState?.length ? Math.round((lifecycleCompletedCount / projectLifecycleState.length) * 100) : 0;
  const lifecyclePhases = React.useMemo(() => {
    const phases = new Map<string, typeof projectLifecycleState>();
    for (const stage of projectLifecycleState || []) {
      const phase = lifecycleDefinitionByCode.get(stage.stageCode)?.phase || stage.phaseCode;
      const rows = phases.get(phase) || [];
      rows.push(stage);
      phases.set(phase, rows);
    }
    return [...phases.entries()].sort(([a], [b]) => {
      const ai = COMPANY_PHASES.findIndex(([code]) => code === a);
      const bi = COMPANY_PHASES.findIndex(([code]) => code === b);
      if (ai < 0) return bi < 0 ? a.localeCompare(b) : 1;
      if (bi < 0) return -1;
      return ai - bi;
    });
  }, [project?.id, projectLifecycleState, lifecycleDefinitionByCode]);
  useEffect(() => {
    setWalkthroughPhaseCode("");
    setWalkthroughStageCode("");
  }, [project?.id]);
  const currentWalkthroughPhase = lifecyclePhases.find(([phase]) => phase === walkthroughPhaseCode)
    || lifecyclePhases.find(([, stages]) => stages?.some(stage => stage.stageCode === currentStageCode))
    || lifecyclePhases[0];
  const currentWalkthroughStage = currentWalkthroughPhase?.[1]?.find(stage => stage.stageCode === walkthroughStageCode)
    || currentWalkthroughPhase?.[1]?.find(stage => stage.stageCode === currentStageCode)
    || currentWalkthroughPhase?.[1]?.[0];
  const currentWalkthroughTemplate = currentWalkthroughStage
    ? CANONICAL_STAGE_TEMPLATES.find(stage => stage.stageCode === currentWalkthroughStage.stageCode)
    : undefined;
  const walkthroughStageTasks = currentWalkthroughStage
    ? projectTasks.filter(task => [task.fields["stageCode"], task.fields["lifecycleStage"], task.fields["stage"]].some(code => code?.toUpperCase() === currentWalkthroughStage.stageCode.toUpperCase()))
    : [];

  const normalizedRecordSearch = recordSearch.trim().toLowerCase();
  const documentsForRecord = (record: TaskRecord) =>
    documents.filter((document) =>
      document.linkedRecordRefs?.some((reference) => reference === record.id || reference === record.reference)
    );
  const recordMatchesSearch = (record: TaskRecord) => {
    if (!normalizedRecordSearch) return true;
    const linkedDocuments = documentsForRecord(record);
    return [record.title, record.reference, record.type, record.fields["lifecycleStage"], ...Object.values(record.fields)]
      .some((value) => String(value || "").toLowerCase().includes(normalizedRecordSearch)) ||
      linkedDocuments.some((document) => `${document.title} ${document.type}`.toLowerCase().includes(normalizedRecordSearch));
  };
  const filteredDeptRecords = deptWorkRecords.filter(recordMatchesSearch);
  const stageWorkTasks = stageWorkCode ? projectTasks.filter(stageWorkMatches) : [];
  const stageWorkDeliverables = stageWorkCode ? deptWorkRecords.filter(stageWorkMatches) : [];
  const stageWorkDrafts = (stageDraftQuery.data ?? []).filter(document =>
    document.project_id === project?.id && (document.project_stage?.toUpperCase() === stageWorkCode.toUpperCase() || (document.project_stage === null && document.release_status === "Unissued")),
  );
  const duplicateReferenceCounts = new Map<string, number>();
  for (const record of filteredDeptRecords) {
    const reference = record.reference.trim().toUpperCase();
    duplicateReferenceCounts.set(reference, (duplicateReferenceCounts.get(reference) ?? 0) + 1);
  }
  const standaloneDocuments = documents.filter((document) =>
    !deptWorkRecords.some((record) =>
      document.linkedRecordRefs?.some((reference) => reference === record.id || reference === record.reference)
    ) && (!normalizedRecordSearch || `${document.title} ${document.type} ${document.id}`.toLowerCase().includes(normalizedRecordSearch))
  );
  const registerRowCount = filteredDeptRecords.length + standaloneDocuments.length;

  return (
    <main className="space-y-4" aria-label={activeTab === "dashboard" ? "Department dashboard" : "Department work"}>
      {/* Compact department work header and project-scoped actions */}
      <header className="rounded-xl border border-border/80 bg-card px-3 py-2 shadow-xs">
        <div className="grid gap-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-primary">
              {departmentCode} · {activeTab === "dashboard" ? "DASHBOARD" : "DEPARTMENT WORK"}
            </span>
            <h1 title={`${departmentName} — ${activeTab === "dashboard" ? "Dashboard" : "Department Work"}`} className="min-w-0 flex-1 truncate text-sm font-bold leading-5 tracking-tight text-foreground">
              {departmentName} — {activeTab === "dashboard" ? "Dashboard" : "Department Work"}
            </h1>
            <span className="hidden shrink-0 font-mono text-[10px] text-muted-foreground sm:inline">
              Lead: <strong className="text-foreground">{lead}</strong>
            </span>
          </div>

          {activeTab !== "dashboard" && <div className="flex min-w-0 flex-wrap items-center gap-1.5 pb-0.5">
            <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium sm:max-w-md">
              <span className="shrink-0">Project</span>
              <select
                aria-label="Select project for department work"
                className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                value={project?.id ?? "all"}
                onChange={(event) => {
                  props.onProjectChange(event.target.value);
                  setProjectSearch("");
                  setRecordSearch("");
                }}
              >
                <option value="all">All projects</option>
                {projects.map((item) => (
                  <option key={item.id} value={item.id}>{item.reference} · {item.title}</option>
                ))}
              </select>
            </label>
            {activeTab === "overview" && <label className="relative min-w-56 flex-1 sm:max-w-md">
              <Search className="absolute left-2.5 top-2 size-3.5 text-muted-foreground" />
              <input type="search" aria-label="Search projects" placeholder={project ? "Switch project…" : "Search projects…"} value={projectSearch} onChange={event=>setProjectSearch(event.target.value)} className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-3 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </label>}

            {props.onCreateProject && <Button type="button" variant="outline" size="sm" onClick={props.onCreateProject} className="h-8 shrink-0 whitespace-nowrap border-border bg-background px-2.5 text-xs">New Project</Button>}
            {canOpenProjectInputs && <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openProjectInputs}
              disabled={!props.onOpenInputs || !project}
              className="h-8 shrink-0 whitespace-nowrap border-2 border-primary/70 bg-primary/10 px-2.5 text-xs text-primary shadow-xs hover:border-primary hover:bg-primary/15"
              title="Open project inputs and feasibility; the input coordinator can import requirements there"
            >
              <Sparkles className="size-3.5" />
              <span>Inputs & Feasibility</span>
            </Button>}
            <Button
              type="button"
              size="sm"
              onClick={props.onCreateRecord}
              disabled={props.canCreateRecord === false}
              title={props.canCreateRecord === false ? "This role does not have Create records permission in this department." : undefined}
              className="h-8 shrink-0 whitespace-nowrap px-2.5 text-xs"
            >
              <Plus className="size-3.5" />
              <span>Add Record</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={props.onSmartUploadRecord}
              disabled={props.canCreateRecord === false || !props.onSmartUploadRecord}
              title={props.canCreateRecord === false
                ? "This role does not have Create records permission in this department."
                : !props.onSmartUploadRecord
                  ? "Sign in to the shared workspace to use Smart Upload. The local TEST DATA sample view does not upload or synchronize record files."
                  : "Start a record from a source file and attach the original to that record."}
              className="h-8 shrink-0 whitespace-nowrap border-2 border-primary/70 bg-primary/10 px-2.5 text-xs text-primary shadow-xs hover:border-primary hover:bg-primary/15"
            >
              <FileText className="size-3.5" />
              <span>Smart Upload</span>
            </Button>
            {canOpenReusableAssets && props.onOpenAssetCatalog && <Button type="button" variant="outline" size="sm" onClick={props.onOpenAssetCatalog} className="h-8 shrink-0 whitespace-nowrap border-2 border-foreground/35 bg-background px-2.5 text-xs text-foreground shadow-xs hover:border-primary/70 hover:bg-accent">Reusable assets</Button>}
          </div>}
        </div>

        {!all && !project && (
          <p role="status" className="mt-2 text-xs text-amber-500 font-medium">
            This project is not linked to your department. Choose an available project.
          </p>
        )}
      </header>

      {activeTab === "overview" && (!project || normalizedProjectSearch) && <section aria-label="Department projects" className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
        {!project && <div aria-label="Portfolio analytics" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Projects", String(projects.length), "In your available workspace"],
            ["Open tasks", String(portfolioOpenTasks.length), `${portfolioTasks.length - portfolioOpenTasks.length} complete or cancelled`],
            ["Deliverables", String(workspaceDocuments.length), "Linked department files"],
            ["Pending reviews", String(portfolioPendingApprovals.length), "Awaiting a decision"],
          ].map(([label, value, detail]) => <div key={label} className="rounded-lg border border-border/80 bg-muted/20 px-3 py-2.5 transition-colors hover:border-primary/40">
            <p className="text-[10px] font-mono uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-0.5 text-lg font-bold text-foreground">{value}</p>
            <p className="truncate text-[10px] text-muted-foreground">{detail}</p>
          </div>)}
        </div>}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{project ? "Switch project" : "Projects"} ({visibleProjects.length}{visibleProjects.length !== projects.length ? ` of ${projects.length}` : ""})</h2>
          <span className="text-[11px] text-muted-foreground">{project ? "Select another project or use its scoped actions" : "Choose a project to open its workflow and actions"}</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProjects.map(item => <article key={item.id} className={`min-w-0 rounded-lg border bg-muted/20 p-3 transition-colors ${project?.id===item.id?"border-primary/60 ring-1 ring-primary/20":"border-border hover:border-primary/40"}`}>
            <button type="button" aria-label={`Open analysis for ${item.reference} ${item.title}`} aria-pressed={project?.id===item.id} onClick={()=>{props.onProjectChange(item.id);setProjectSearch("");setActiveTab("overview");}} className="block w-full text-left">
              <span className="font-mono text-[10px] font-bold text-primary">{item.reference}</span>
              <strong className="mt-1 block truncate text-xs text-foreground">{item.title}</strong>
              <span className="mt-1 block text-[11px] text-muted-foreground">{item.status}</span>
            </button>
            <div className="mt-2 flex flex-wrap gap-1 border-t border-border/60 pt-2" aria-label={`Quick actions for ${item.reference}`}>
              <button type="button" title="Records" aria-label={`Records for ${item.reference}`} onClick={()=>{props.onProjectChange(item.id);setRecordSearch("");setActiveTab("records");}} className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[10px] font-medium text-foreground hover:border-primary/50 hover:bg-accent"><FileText className="size-3"/><span>Records</span></button>
              {canOpenProjectInputs && <button type="button" title="Requirements & SOR" aria-label={`Requirements and SOR for ${item.reference}`} onClick={()=>props.onOpenInputs?.(item.id)} disabled={!props.onOpenInputs} className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[10px] font-medium text-foreground hover:border-primary/50 hover:bg-accent disabled:opacity-50"><Sparkles className="size-3"/><span>Requirements</span></button>}
              {!canOpenProjectInputs && ["HR","HROPS","HR/OPS"].includes(departmentCode.toUpperCase()) && <button type="button" title="Documents" aria-label={`Documents for ${item.reference}`} onClick={()=>{props.onProjectChange(item.id);setActiveTab("records");}} className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[10px] font-medium text-foreground hover:border-primary/50 hover:bg-accent"><FileSpreadsheet className="size-3"/><span>Documents</span></button>}
              <button type="button" title="Reviews" aria-label={`Reviews for ${item.reference}`} onClick={()=>{props.onProjectChange(item.id);setActiveTab("approvals");}} className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[10px] font-medium text-foreground hover:border-primary/50 hover:bg-accent"><ShieldCheck className="size-3"/><span>Reviews</span></button>
              <button type="button" title="Analysis" aria-label={`Analysis for ${item.reference}`} onClick={()=>{props.onProjectChange(item.id);props.onOpenAnalysis?.(item.id);}} className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[10px] font-medium text-foreground hover:border-primary/50 hover:bg-accent"><ChevronRight className="size-3"/><span>Analysis</span></button>
            </div>
          </article>)}
          {!visibleProjects.length && <p role="status" className="col-span-full py-5 text-center text-xs text-muted-foreground">{projects.length ? "No projects match this search." : "No saved, authorized projects are available for this workspace. Preview/sample projects are not shown as company work."}</p>}
        </div>
      </section>}



      {/* 2. Compact Project Overview Banner (if a specific project is selected) */}
      {activeTab === "overview" && project && (
        <section aria-label="Selected project overview" className="rounded-xl border border-border/80 bg-card p-3.5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                  {project.reference}
                </span>
                <span className="rounded bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-secondary-foreground">
                  {project.status}
                </span>
              </div>
              <h2 className="text-sm font-semibold text-foreground">{project.title}</h2>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Department Deliverable:</span>
              <strong className="text-foreground font-mono text-[11px]">
                {project.fields["deliverable"] || "Not recorded"}
              </strong>
            </div>
          </div>

          <dl className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div>
              <dt className="text-[10px] uppercase font-mono text-muted-foreground">Customer</dt>
              <dd className="mt-0.5 font-medium text-foreground">{project.fields["customer"] || "Not recorded"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase font-mono text-muted-foreground">Lifecycle Stage</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-foreground">
                <span className="font-mono font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded text-[11px]">
                  {project.fields["currentStage"] || project.fields["lifecycleStage"] || project.fields["stage"] || "Not recorded"}
                </span>
                {props.onAdvanceStage && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTargetStage("");
                      setAdvanceNotes("");
                      setAdvanceError("");
                      setAdvanceModalOpen(true);
                    }}
                    className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/20 transition-colors cursor-pointer"
                  >
                    Advance
                  </button>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase font-mono text-muted-foreground">Target Date</dt>
              <dd className="mt-0.5 font-medium text-foreground">{project.fields["targetDate"] || "Not recorded"}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase font-mono text-muted-foreground">Volume Target</dt>
              <dd className="mt-0.5 font-medium text-foreground">{project.fields["quantity"] || "Not recorded"}</dd>
            </div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border/60 pt-3" aria-label={`Selected project actions for ${project.reference}`}>
            <Button type="button" variant="outline" size="sm" className="h-8 border-border px-2.5 text-xs" onClick={() => { setRecordSearch(""); setActiveTab("records"); }}><FileText className="mr-1.5 size-3.5"/>Records</Button>
            {canOpenProjectInputs && <Button type="button" variant="outline" size="sm" className="h-8 border-border px-2.5 text-xs" onClick={openProjectInputs} disabled={!props.onOpenInputs}><Sparkles className="mr-1.5 size-3.5"/>Requirements &amp; SOR</Button>}
            {!["SAL", "EHW", "FW", "SW", "MECH"].includes(departmentCode.toUpperCase()) && ["HR", "HROPS", "HR/OPS"].includes(departmentCode.toUpperCase()) && <Button type="button" variant="outline" size="sm" className="h-8 border-border px-2.5 text-xs" onClick={() => setActiveTab("records")}><FileSpreadsheet className="mr-1.5 size-3.5"/>Documents</Button>}
            <Button type="button" variant="outline" size="sm" className="h-8 border-border px-2.5 text-xs" onClick={() => props.onOpenApprovals ? props.onOpenApprovals() : setActiveTab("approvals")}><ShieldCheck className="mr-1.5 size-3.5"/>Reviews</Button>
            <Button type="button" variant="outline" size="sm" className="h-8 border-border px-2.5 text-xs" onClick={() => props.onOpenAnalysis?.(project.id)} disabled={!props.onOpenAnalysis}><ChevronRight className="mr-1.5 size-3.5"/>Full analysis</Button>
            <Button type="button" size="sm" className="h-8 px-2.5 text-xs" onClick={props.onCreateRecord} disabled={props.canCreateRecord === false}><Plus className="mr-1.5 size-3.5"/>Add record</Button>
            <Button type="button" variant="outline" size="sm" className="h-8 border-2 border-primary/60 bg-primary/5 px-2.5 text-xs text-primary" onClick={props.onSmartUploadRecord} disabled={props.canCreateRecord === false || !props.onSmartUploadRecord}><FileText className="mr-1.5 size-3.5"/>Smart Upload</Button>
          </div>
        </section>
      )}

      {activeTab === "overview" && project && <section aria-label="Selected project analytics" className="space-y-3 rounded-xl border border-border bg-card p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Project analytics · {project.reference}</h3><p className="mt-0.5 text-[11px] text-muted-foreground">Counts reflect linked records, documents, reviews and saved lifecycle state.</p></div>
          <button type="button" onClick={() => props.onOpenTasks ? props.onOpenTasks() : setActiveTab("tasks")} className="text-[11px] font-semibold text-primary hover:underline">Open project task queue <ArrowRight className="ml-1 inline size-3"/></button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Open tasks", String(projectOpenTasks.length), `${projectTasks.length - projectOpenTasks.length} complete or cancelled`],
            ["Records", String(projectScopedRecords.filter((record) => record.type !== "Task").length), "Linked department work"],
            ["Deliverables", String(documents.length), "Project files"],
            ["Pending reviews", String(projectPendingApprovals.length), "Awaiting a decision"],
          ].map(([label, value, detail]) => <div key={label} className="rounded-lg border border-border/80 bg-muted/20 px-3 py-2.5">
            <p className="text-[10px] font-mono uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-0.5 text-lg font-bold text-foreground">{value}</p><p className="truncate text-[10px] text-muted-foreground">{detail}</p>
          </div>)}
        </div>
        {projectLifecycleState?.length ? <>
          <section aria-label="Project phases and stages walkthrough" className="rounded-lg border border-border/80 p-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2"><Clock className="size-4 text-primary"/><div><h4 className="text-xs font-semibold text-foreground">Project phases &amp; stage walkthrough</h4><p className="text-[10px] text-muted-foreground">Follow the governed sequence; stage readiness comes from saved prerequisites and approvals.</p></div></div>
              <span className="font-mono text-xs font-semibold text-primary">{lifecycleProgress}% complete</span>
            </div>
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Project lifecycle phases">
              {lifecyclePhases.map(([phase, stages], index) => {
                const done = stages?.filter(stage => stage.status === "completed").length || 0;
                const phaseIndex = COMPANY_PHASES.findIndex(([code]) => code === phase);
                const title = COMPANY_PHASES.find(([code]) => code === phase)?.[1] || (stages?.[0] ? CANONICAL_STAGE_TEMPLATES.find(stage => stage.stageCode === stages[0]!.stageCode)?.phaseTitle : undefined) || phase;
                const phaseLabel = phase.startsWith("TG_") ? `TG-${phase.slice(3)}` : `Phase ${phaseIndex + 1}`;
                const active = currentWalkthroughPhase?.[0] === phase;
                const phaseActive = stages?.some(stage => stage.status === "in_progress" || stage.status === "ready");
                return <button key={phase} type="button" role="tab" aria-selected={active} onClick={() => { setWalkthroughPhaseCode(phase); setWalkthroughStageCode(""); }} className={`min-w-40 flex-1 rounded-lg border px-3 py-2 text-left transition-all duration-200 ${active ? "border-primary bg-primary/10 shadow-sm" : "border-border bg-muted/20 hover:border-primary/40"}`}>
                  <span className="flex items-center justify-between gap-2"><span className="text-[9px] font-mono uppercase tracking-wide text-muted-foreground">{phaseLabel || `Phase ${index + 1}`}</span><span className={`size-2 rounded-full ${done === stages?.length ? "bg-emerald-500" : phaseActive ? "animate-pulse bg-primary" : "bg-muted-foreground/40"}`} aria-hidden="true"/></span>
                  <strong className="mt-1 block truncate text-[11px] text-foreground">{title}</strong>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">{done}/{stages?.length || 0} stages complete</span>
                </button>;
              })}
            </div>
            {currentWalkthroughPhase && <>
              <div className="flex gap-2 overflow-x-auto pb-2" aria-label={`${currentWalkthroughPhase[0]} stages`}>
                {currentWalkthroughPhase[1]?.map((stage, index) => {
                  const selected = currentWalkthroughStage?.stageCode === stage.stageCode;
                  const tone = stage.status === "completed" ? "border-emerald-500/40 bg-emerald-500/5" : stage.status === "in_progress" ? "border-primary bg-primary/10" : stage.status === "ready" ? "border-sky-500/40 bg-sky-500/5" : "border-border bg-muted/15";
                  return <button key={stage.stageCode} type="button" aria-pressed={selected} onClick={() => setWalkthroughStageCode(stage.stageCode)} className={`min-w-48 flex-1 rounded-md border p-2 text-left transition-all duration-200 hover:-translate-y-0.5 ${tone} ${selected ? "ring-1 ring-primary/50" : ""}`}>
                    <span className="flex items-center justify-between gap-2"><span className="font-mono text-[10px] font-bold text-primary">{stage.stageCode}</span><span className="text-[9px] capitalize text-muted-foreground">{stage.status.replaceAll("_", " ")}</span></span>
                    <strong className="mt-1 block text-[10px] leading-4 text-foreground">{index + 1}. {stage.name}</strong>
                  </button>;
                })}
              </div>
              {currentWalkthroughStage && <div key={currentWalkthroughStage.stageCode} className="grid gap-3 rounded-lg border border-border/70 bg-muted/15 p-3 text-[11px] animate-in fade-in slide-in-from-bottom-1 duration-200 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><strong className="font-mono text-primary">{currentWalkthroughStage.stageCode}</strong><strong className="text-foreground">{currentWalkthroughStage.name}</strong><span className="rounded border border-border px-1.5 py-0.5 capitalize text-muted-foreground">{currentWalkthroughStage.status.replaceAll("_", " ")}</span></div>
                  <p className="mt-1 text-muted-foreground">Owner: <span className="font-medium text-foreground">{currentWalkthroughStage.ownerDepartment}</span>{currentWalkthroughStage.prerequisites.length > 0 && <> · Depends on {currentWalkthroughStage.prerequisites.map(code => `${code} ${projectLifecycleState?.find(stage => stage.stageCode === code)?.status || "unavailable"}`).join(", ")}</>}</p>
                  {(currentWalkthroughTemplate?.t01.description || currentWalkthroughTemplate?.t02.description) && <p className="mt-1 line-clamp-2 text-muted-foreground">{currentWalkthroughTemplate.t01.description || currentWalkthroughTemplate.t02.description}</p>}
                  <p className="mt-1 text-muted-foreground">{walkthroughStageTasks.length} linked task{walkthroughStageTasks.length === 1 ? "" : "s"} in the project workspace</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-[10px]" onClick={() => openStageWork(currentWalkthroughStage.stageCode)}>Open stage work</Button>
                  {props.onAdvanceStage && <button type="button" onClick={() => { setSelectedTargetStage(""); setAdvanceNotes(""); setAdvanceError(""); setAdvanceModalOpen(true); }} className="rounded-md border border-primary/50 bg-primary/5 px-2.5 py-1.5 text-[10px] font-semibold text-primary hover:bg-primary/10">Advance / request review</button>}
                </div>
              </div>}
            </>}
          </section>
          <ProjectLifecycleGantt fields={project.fields} workflowStages={projectLifecycleState?.map(stage => ({code:stage.stageCode,name:stage.name,phase:lifecycleDefinitionByCode.get(stage.stageCode)?.phase || "TG_0",prerequisites:stage.prerequisites,status:stage.status}))}/>
        </> : <p className="mt-2 rounded-md bg-muted/30 p-2 text-[11px] text-muted-foreground">No configured lifecycle stages are available for this project. Add or confirm the project track and lifecycle baseline to show an accurate walkthrough and Gantt.</p>}
      </section>}

      {/* Dashboard owns the count summary; Work stays project-focused. */}
      {activeTab === "overview" && project && <details className="rounded-xl border border-border bg-card p-3">
        <summary className="cursor-pointer text-sm font-semibold">Project specifications</summary>
        <div className="mt-3"><ProjectMasterSpecSheet project={project} records={records} documents={documents} inputSheet={inputSheet} inputEvents={inputSnapshot?.events.filter(e=>e.sheet_id===inputSheet?.id)} onOpenStageRecords={openStageWork} onOpenInputs={openProjectInputs} onOpenRecord={props.onOpenRecord} onOpenDocument={props.onOpenDocument} canViewCommercial={["FIN","PUR"].includes(departmentCode.toUpperCase())}/></div>
      </details>}
      {activeTab === "overview" && project && props.sharedTestMembership && <details className="rounded-xl border border-border bg-card p-3">
        <summary className="cursor-pointer text-sm font-semibold">Lifecycle configuration</summary>
        <div className="mt-3"><ProjectLifecycleConfiguration key={project.id} projectId={project.id} scopeKey={props.sharedTestMembership.membershipId} isAdmin={props.sharedTestMembership.role==='admin'} canManageCertification={props.sharedTestMembership.role==='admin'||(props.sharedTestMembership.role==='department_lead'&&props.sharedTestMembership.departmentCode==='QA')}/></div>
      </details>}

      {activeTab === "dashboard" && <section aria-label="Department dashboard counts" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          ["Department progress", `${progress}%`, `${completed} of ${work.length} records complete`],
          ["Tasks", String(dashboardTaskRecords.length), `${dashboardTaskRecords.length - dashboardCompletedTasks} open · ${dashboardCompletedTasks} completed · manage in Tasks`],
          ["Project deliverables", String(documents.length), "All department files"],
          ...(props.dashboardAudience === "member" ? [] : [["Pending approvals", String(dashboardPendingApprovals.length), "Human decisions required"]]),
        ].map(([label, value, detail]) => (
          <div key={label} className="rounded-xl border border-border/80 bg-card p-3 shadow-xs">
            <p className="text-[11px] font-mono uppercase text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-bold text-foreground">{value}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{detail}</p>
          </div>
        ))}
      </section>}

      {activeTab === "dashboard" && (
        <section aria-label="Department daily focus" className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wide">Today and planned · priority order</h2>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={props.onSmartUploadRecord}
                disabled={props.canCreateRecord === false || !props.onSmartUploadRecord}
                title={props.canCreateRecord === false
                  ? "This role does not have Create records permission in this department."
                  : !props.onSmartUploadRecord
                    ? "Sign in to the shared workspace to create a record from a source file. Local TEST DATA cannot sync uploads."
                    : "Create a record from a source file and link the original to that record."}
                className="h-8 whitespace-nowrap border-2 border-primary/70 bg-primary/10 px-2.5 text-xs text-primary shadow-xs hover:border-primary hover:bg-primary/15"
              >
                <FileText className="size-3.5" />
                <span>Smart Upload</span>
              </Button>
              <button type="button" onClick={() => props.onOpenTasks ? props.onOpenTasks() : setActiveTab("tasks")} className="text-[11px] font-semibold text-primary hover:underline">
                Open full task list
              </button>
            </div>
          </div>
          <TaskChecklistView
            tasks={[...todayTasks, ...plannedTasks]}
            teamMembers={props.team}
            onUpdateAssignee={(taskId, assigneeId, assigneeName) => {
              const member = props.team.find((candidate) =>
                candidate.id === assigneeId || candidate.name === assigneeName || candidate.name === assigneeId,
              );
              const canonicalMemberId = member?.id || assigneeId;
              const displayName = member?.name || assigneeName || assigneeId;
              void props.onUpdateTask(
                taskId,
                { fields: { assigneeId: canonicalMemberId, assignee: displayName } },
                "Task assigned",
              );
            }}
            onUpdateStatus={(taskId, status, notes) => { void props.onUpdateTask(taskId, { status, ...(notes ? { notes } : {}) }, "Task status updated"); }}
            onOpenTask={props.onOpenTask || ((task) => props.onOpenRecord(task.id))}
            departmentLead={lead}
            readOnly={false}
            hidePriority
            {...(props.dashboardAudience ? { dashboardAudience: props.dashboardAudience } : {})}
            {...(props.dashboardMemberId ? { dashboardMemberId: props.dashboardMemberId } : {})}
            onToggleTaskTimer={props.onToggleTaskTimer}
            onSaveReviewDue={(taskId, dueDate) => props.onUpdateTask(taskId, { fields: { dueDate } }, "Task review date updated")}
            hideCompleted
          />
        </section>
      )}

      {activeTab === "dashboard" && props.dashboardAudience !== "member" && props.canCreateTask && (
        <section aria-label="Assign a department task" className="rounded-xl border border-border bg-card p-3 shadow-xs">
          {!quickTaskOpen ? (
            <button type="button" onClick={() => { const selectedProjectId = project?.id || (projects.length === 1 ? projects[0]!.id : ""); const selectedProject = projects.find((item) => item.id === selectedProjectId); setQuickTaskProject(selectedProjectId); setQuickTaskStageCode(selectedProject?.fields["currentStage"] || selectedProject?.fields["lifecycleStage"] || selectedProject?.fields["stage"] || ""); setQuickTaskAssignee(""); setQuickTaskDueDate(""); setQuickTaskError(""); setQuickTaskOpen(true); }} className="rounded-md border border-primary/40 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10">
              + Assign a task
            </button>
          ) : (
            <form className="grid gap-2 sm:grid-cols-[minmax(160px,1.3fr)_minmax(140px,1fr)_minmax(125px,1fr)_minmax(150px,1.2fr)_minmax(130px,0.8fr)_auto] sm:items-end" onSubmit={async (event) => {
              event.preventDefault();
              setQuickTaskError("");
              if (!quickTaskTitle.trim() || !quickTaskProject || !quickTaskStageCode || !quickTaskAssignee) { setQuickTaskError("Add a task title, project, lifecycle stage, and team assignee."); return; }
              if (!props.onCreateTask) return;
              setQuickTaskSaving(true);
              try {
                const saved = await props.onCreateTask({ title: quickTaskTitle.trim(), priority: "Normal", assignee: quickTaskAssignee, projectId: quickTaskProject, stageCode: quickTaskStageCode, dueDate: quickTaskDueDate, notes: "" });
                if (saved !== false) { setQuickTaskTitle(""); setQuickTaskOpen(false); }
              } catch (error) {
                setQuickTaskError(error instanceof Error ? error.message : "Task could not be assigned.");
              } finally { setQuickTaskSaving(false); }
            }}>
              <label className="grid gap-1 text-[10px] text-muted-foreground">Task<input aria-label="New task title" value={quickTaskTitle} onChange={(event) => setQuickTaskTitle(event.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground" placeholder="Describe the work" /></label>
              <div className="grid gap-1 text-[10px] text-muted-foreground"><span>Project</span><SharedMasterSelect label="New task project" value={quickTaskProject} required options={projects.map((item) => ({value:item.id,label:`${item.reference} · ${item.title}`}))} onChange={(projectId) => { const nextProject = projects.find((item) => item.id === projectId); setQuickTaskProject(projectId); setQuickTaskStageCode(nextProject?.fields["currentStage"] || nextProject?.fields["lifecycleStage"] || nextProject?.fields["stage"] || ""); }} /></div>
              <label className="grid gap-1 text-[10px] text-muted-foreground">Lifecycle stage<select aria-label="New task lifecycle stage" value={quickTaskStageCode} onChange={(event) => setQuickTaskStageCode(event.target.value)} disabled={!quickTaskProject} className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"><option value="">Choose stage</option>{quickStageOptions.map((stage) => <option key={stage.stageCode} value={stage.stageCode}>{stage.stageCode} · {stage.name}</option>)}</select></label>
              <div className="grid gap-1 text-[10px] text-muted-foreground"><span>Team member</span><SharedMasterSelect label="New task assignee" value={quickTaskAssignee} required options={props.team.flatMap((member) => member.id?.trim() ? [{value:member.id,label:member.name}] : [])} onChange={setQuickTaskAssignee} /></div>
              <label className="grid gap-1 text-[10px] text-muted-foreground">Review due<input type="date" aria-label="New task review due date" value={quickTaskDueDate} onChange={(event) => setQuickTaskDueDate(event.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground" /></label>
              <div className="flex gap-1"><button type="submit" disabled={quickTaskSaving} className="h-8 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60">{quickTaskSaving ? "Saving…" : "Assign"}</button><button type="button" disabled={quickTaskSaving} onClick={() => setQuickTaskOpen(false)} className="h-8 rounded-md border border-border px-2 text-xs">Cancel</button></div>
              {quickTaskError && <p role="alert" className="text-xs text-destructive sm:col-span-full">{quickTaskError}</p>}
            </form>
          )}
        </section>
      )}

      {activeTab === "dashboard" && props.dashboardAudience !== "member" && (
        <section aria-label="Pending department approvals" className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wide">Pending approvals</h2>
              <p className="text-[10px] text-muted-foreground">Lead review focus · {dashboardPendingApprovals.length} waiting</p>
            </div>
            <button type="button" onClick={() => props.onOpenApprovals ? props.onOpenApprovals() : setActiveTab("approvals")} className="text-[11px] font-semibold text-primary hover:underline">
              Review approvals
            </button>
          </div>
          {dashboardPendingApprovals.length ? (
            <div className="divide-y divide-border/60">
              {dashboardPendingApprovals.slice(0, 5).map((approval) => (
                <div key={approval.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <button type="button" onClick={() => setQuickViewApprovalId(approval.id)} className="min-w-0 truncate text-left font-semibold hover:text-primary hover:underline">{approval.title}</button>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{approval.approverAuthority || "Reviewer not assigned"}</span>
                  <button type="button" aria-label={`Quick view ${approval.title}`} onClick={() => setQuickViewApprovalId(approval.id)} className="shrink-0 rounded-md border border-primary/30 px-2 py-1 text-[10px] font-semibold text-primary hover:bg-primary/5">Quick view</button>
                </div>
              ))}
            </div>
          ) : <p className="py-2 text-xs text-muted-foreground">No pending approvals for this department.</p>}
        </section>
      )}

      {/* Sidebar destinations set the active workspace view; keep this page focused without a second tab bar. */}
      {/* SUBVIEW 0: SALES PIPELINE (FOR SALES DEPT) */}
      {isSalesDept && activeTab === "sales-pipeline" && (
        <div className="space-y-4">
          {props.salesPipelineView ?? (props.salesPipeline ? <SalesEnquiriesAndOpportunities {...props.salesPipeline} /> : <p className="text-xs text-muted-foreground">Open the Sales workspace to manage intake.</p>)}
        </div>
      )}

      {/* SUBVIEW 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {project && <>
          {/* Compact Previews for Deliverables & Approvals */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section aria-label="Project documents" className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Project Deliverables ({documents.length})
                </h3>
                <button
                  onClick={() => props.onOpenRecords ? props.onOpenRecords() : setActiveTab("records")}
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  View all in Board <ArrowRight className="size-3" />
                </button>
              </div>
              <div className="space-y-2">
                {documents.slice(0, 4).map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => props.onOpenDocument(doc.id)}
                    className="block w-full rounded-lg border border-border/70 p-2.5 text-left hover:bg-secondary/50 transition-colors cursor-pointer"
                  >
                    <strong className="text-xs text-foreground block truncate">{doc.title}</strong>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {doc.type} · {doc.lifecycle || "Draft"} · {doc.revision && doc.revision !== "Not recorded" ? `Rev ${doc.revision}` : "Revision not recorded"}
                    </p>
                  </button>
                ))}
                {!documents.length && (
                  <p className="text-xs text-muted-foreground py-2">No documents linked to this scope.</p>
                )}
              </div>
            </section>

            <section aria-label="Project approvals" className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Approvals & Reviews ({approvals.length})
                </h3>
                <button
                  onClick={() => props.onOpenApprovals ? props.onOpenApprovals() : setActiveTab("approvals")}
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  View all approvals <ArrowRight className="size-3" />
                </button>
              </div>
              <div className="space-y-2">
                {approvals.slice(0, 4).map((approval) => (
                  <article key={approval.id} className="rounded-lg border border-border/70 p-2.5 text-xs space-y-1">
                    <strong className="text-foreground block truncate">{approval.title}</strong>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Status: {approval.outcome}</span>
                      <span>Reviewer: {approval.approverAuthority || "Not assigned"}</span>
                    </div>
                  </article>
                ))}
                {!approvals.length && (
                  <p className="text-xs text-muted-foreground py-2">No pending approvals in this scope.</p>
                )}
              </div>
            </section>
          </div>
          <details className="rounded-xl border border-border bg-card px-3 py-2.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold">
              <span className="flex items-center gap-2"><Users className="size-3.5 text-primary" />Team & capacity</span>
              <span className="text-muted-foreground">{team.length} members · open roster</span>
            </summary>
            <div className="mt-2 grid gap-1.5 border-t border-border/60 pt-2 sm:grid-cols-2 lg:grid-cols-3">
              {team.map((member) => (
                <div key={member.name} className="flex min-w-0 items-center justify-between gap-2 rounded border border-border/60 px-2 py-1.5 text-[11px]">
                  <span className="min-w-0 truncate"><strong className="text-foreground">{member.name}</strong><span className="ml-1 text-muted-foreground">{member.role}</span></span>
                  <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-primary">{member.level}</span>
                </div>
              ))}
              {!team.length && <p className="text-[11px] text-muted-foreground">No team members recorded in this scope.</p>}
            </div>
          </details>
          </>}
        </div>
      )}

      {/* SUBVIEW 2: FULL TASKS BOARD */}
      {activeTab === "tasks" && (
        <section aria-label="Department tasks full view" className="space-y-4">
          <DepartmentLeadCoordinationCenter
            key={`${departmentCode}:${projectScope}-tasks`}
            hideHeader
            hideProjectSelector
            hideProjectsAndTeam
            recordsAreScoped
              canCreateTask={props.canCreateTask}
            departmentCode={departmentCode}
            departmentName={departmentName}
            departmentLead={lead}
            records={records}
            teamMembers={props.team}
            projects={shownProjects.map((item) => ({
              id: item.id,
              reference: item.reference,
              name: item.title,
              customer: item.fields["customer"] || "Not recorded",
              currentStage: item.fields["lifecycleStage"] || "Not recorded",
              targetDate: item.fields["targetDate"] || "Not recorded",
              volume: item.fields["quantity"] || "Not recorded",
            }))}
            projectScope={projectScope}
            onProjectScopeChange={props.onProjectChange}
            onCreateTask={props.onCreateTask}
            onUpdateTaskAssignee={(id, assigneeId, displayName) => {
              const member = props.team.find((candidate) => (candidate.id || candidate.name) === assigneeId || candidate.name === displayName);
              const assignee = member?.name || displayName || assigneeId;
              props.onUpdateTask(id, { fields: { assigneeId: member?.id || assigneeId, assignee } }, `Task reassigned to ${assignee}`);
            }
            }
            onUpdateTaskStatus={(id, status) =>
              props.onUpdateTask(
                id,
                { status, ...(status === "Open" ? { fields: { workStatus: "To do" } } : {}) },
                "Task status updated"
              )
            }
            onUpdateTaskReviewDue={(id, dueDate) =>
              props.onUpdateTask(id, { fields: { dueDate } }, "Task review date updated")
            }
            onStartTask={(id) =>
              props.onUpdateTask(id, { status: "Open", fields: { workStatus: "In progress" } }, "Task started")
            }
            onOpenTask={props.onOpenTask}
          />
        </section>
      )}

      {/* SUBVIEW 3: ONE PROJECT-SCOPED RECORDS & DELIVERABLES REGISTER */}
      {activeTab === "records" && (
        <section aria-label="Records and deliverables register" className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
            <div>
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <FileSpreadsheet className="size-4 text-primary" />
                Records & Deliverables ({registerRowCount})
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Department records and their linked originals for the selected project.
              </p>
            </div>
            {props.onCreateDeliverable && <button type="button" onClick={props.onCreateDeliverable} className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"><Plus className="size-3.5"/>Add document</button>}
            <div className="relative min-w-56">
              <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search records and files..."
                value={recordSearch}
                onChange={(e) => setRecordSearch(e.target.value)}
                className="h-8 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {props.recordTypeFilter && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs">
              <span className="font-medium text-foreground">Filtered to {props.recordTypeFilter}</span>
              <button
                type="button"
                onClick={() => { setRecordSearch(""); props.onClearRecordTypeFilter?.(); }}
                className="rounded-md border border-border bg-background px-2.5 py-1 font-semibold text-foreground hover:bg-secondary"
              >
                Show all records
              </button>
            </div>
          )}

          {registerRowCount === 0 ? (
            <div role="status" className="py-8 text-center text-xs text-muted-foreground">
              {props.recordTypeFilter
                ? `No ${props.recordTypeFilter} records or deliverables are linked in this project scope yet.`
                : "No records or deliverables match this project and search."}
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {filteredDeptRecords.map((record) => {
                const linkedDocuments = documentsForRecord(record);
                return (
                  <article key={record.id} className="space-y-2 py-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <button type="button" onClick={() => props.onOpenRecord(record.id)} className="min-w-0 text-left hover:underline">
                        <span className="font-mono text-[10px] font-bold text-primary">{record.reference}</span>
                        <strong className="block text-xs font-semibold text-foreground mt-0.5">{record.title}</strong>
                        <span className="text-[11px] text-muted-foreground">{record.type} · {recordStageLabel(record.fields, record.type, project?.fields)}</span>
                        {(duplicateReferenceCounts.get(record.reference.trim().toUpperCase()) ?? 0) > 1 && <span role="status" className="mt-1 inline-flex rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">Conflicting duplicate reference · {duplicateReferenceCounts.get(record.reference.trim().toUpperCase())} records retained</span>}
                      </button>
                      <span className="self-start rounded border border-border bg-muted/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">{record.status}</span>
                    </div>
                    {linkedDocuments.map((document) => (
                      <div key={document.id} className="ml-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/20 px-3 py-2 sm:ml-6">
                        <div className="min-w-0">
                          <strong className="block truncate text-xs font-medium">{document.title}</strong>
                          <span className="text-[11px] text-muted-foreground">{document.type} · {document.revision && document.revision !== "Not recorded" ? `Rev ${document.revision}` : "Revision not recorded"} · {document.lifecycle || "Draft"}</span>
                        </div>
                        <button type="button" onClick={() => props.onOpenDocument(document.id)} className="inline-flex shrink-0 items-center gap-1 rounded-md bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-secondary/80">
                          Open file details <ExternalLink className="size-3 text-muted-foreground" />
                        </button>
                      </div>
                    ))}
                  </article>
                );
              })}
              {standaloneDocuments.map((document) => (
                <article key={document.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <strong className="block truncate text-xs font-semibold text-foreground">{document.title}</strong>
                    <span className="text-[11px] text-muted-foreground">{document.type} · {document.revision && document.revision !== "Not recorded" ? `Rev ${document.revision}` : "Revision not recorded"} · {document.lifecycle || "Draft"}</span>
                  </div>
                  <button type="button" onClick={() => props.onOpenDocument(document.id)} className="inline-flex shrink-0 items-center gap-1 self-start rounded-md bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-secondary/80 sm:self-auto">
                    Open file details <ExternalLink className="size-3 text-muted-foreground" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <Dialog open={Boolean(stageWorkCode)} onOpenChange={(open) => { if (!open) { setStageWork(null); setStageTaskMessage(""); } }}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl data-[state=closed]:hidden">
          <DialogHeader>
            <DialogTitle>Stage work · {stageWorkCode}</DialogTitle>
            <DialogDescription>{project?.reference} · {project?.title}</DialogDescription>
          </DialogHeader>
          <section className="space-y-2" aria-label="Stage tasks">
            <h3 className="text-sm font-semibold">Tasks ({stageWorkTasks.length})</h3>
            {stageWorkTasks.length === 0 && <p className="text-xs text-muted-foreground">No saved tasks are visible for this stage.</p>}
            <ul className="space-y-1">
              {stageWorkTasks.map((task) => {
                const status = sharedWorkspace.data?.tasks.find((saved) => saved.id === task.id)?.status || task.fields["workStatus"] || task.status;
                const assignees = props.stageTaskAssignees?.(task.id);
                const assigneeId = task.fields["assigneeId"] || "";
                const dueDate = task.fields["dueDate"] || "";
                return <li key={task.id} className="flex flex-wrap items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs">
                <span className="font-medium">{task.title}</span>
                <span className="text-muted-foreground">{task.fields["assignee"] || "Unassigned"}</span>
                <span className="ml-auto rounded border border-border px-2 py-0.5">{status}</span>
                {dueDate && <span className="text-muted-foreground">Due {dueDate}</span>}
                {documentsForRecord(task).map((document) => <Button key={document.id} type="button" variant="link" size="sm" onClick={() => {
                  setStageWork(null);
                  props.onOpenDocument(document.id);
                }}>{document.title}</Button>)}
                {assignees && <form key={task.updatedAt} className="flex w-full flex-wrap items-end gap-2" onSubmit={async (event) => {
                  event.preventDefault();
                  if (stageTaskSaving) return;
                  const data = new FormData(event.currentTarget);
                  const assignee = assignees.find((member) => member.id === data.get("assignee"));
                  const nextDueDate = String(data.get("dueDate") ?? "");
                  const nextStatus = String(data.get("status") ?? status);
                  setStageTaskSaving(task.id);
                  setStageTaskMessage("");
                  try {
                    const saved = await props.onUpdateTask(task.id, {
                      ...(nextStatus === "Complete" ? { status: "Released" } : nextStatus === "In review" ? { status: "In review" } : nextStatus === "Open" || nextStatus === "In Progress" ? { status: "Open" } : {}),
                      fields: {
                        ...(assignee && assignee.id !== assigneeId ? { assignee: assignee.name, assigneeId: assignee.id } : {}),
                        ...(nextDueDate !== dueDate ? { dueDate: nextDueDate } : {}),
                        ...(nextStatus === "In Progress" ? { workStatus: "In progress" } : {}),
                      },
                    }, "Stage task updated");
                    setStageTaskMessage(saved === false ? "Could not save the task. Check your permissions or refresh and try again." : "Task saved.");
                  } catch {
                    setStageTaskMessage("Could not save the task. Try again.");
                  } finally {
                    setStageTaskSaving(null);
                  }
                }}>
                  <fieldset disabled={Boolean(stageTaskSaving)} className="flex flex-wrap items-end gap-2">
                    <label className="grid gap-1">Assignee
                      <select name="assignee" defaultValue={assigneeId} className="rounded border border-input bg-background p-1">
                        {!assignees.some((member) => member.id === assigneeId) && <option value={assigneeId}>{task.fields["assignee"] || "Unassigned"}</option>}
                        {assignees.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                      </select>
                    </label>
                    <label className="grid gap-1">Due date
                      <input name="dueDate" type="date" defaultValue={dueDate} className="rounded border border-input bg-background p-1" />
                    </label>
                    <label className="grid gap-1">Status
                      <select name="status" defaultValue={status} className="rounded border border-input bg-background p-1">
                        {[...new Set([status, "Open", "In Progress", "In review", "Complete"])].map((option) => <option key={option} disabled={status === "In review" && option === "Complete"}>{option}</option>)}
                      </select>
                    </label>
                    <Button type="submit" size="sm">{stageTaskSaving === task.id ? "Saving…" : "Save task"}</Button>
                  </fieldset>
                </form>}
              </li>})}
            </ul>
            {stageTaskMessage && <p role="status" className="text-xs">{stageTaskMessage}</p>}
          </section>
          <section className="space-y-2" aria-label="Stage deliverables">
            <h3 className="text-sm font-semibold">Stage evidence ({stageWorkDeliverables.length})</h3>
            {stageWorkDeliverables.length === 0 && <p className="text-xs text-muted-foreground">No linked deliverables are visible for this stage.</p>}
            <ul className="space-y-1">
              {stageWorkDeliverables.map((record) => <li key={record.id} className="rounded-md border border-border px-2 py-1.5 text-xs">
                <Button type="button" variant="link" size="sm" className="h-auto justify-start whitespace-normal px-0 text-left" onClick={() => {
                  setStageWork(null);
                  props.onOpenRecord(record.id);
                }}>{record.title}</Button>
                <span className="ml-2 text-muted-foreground">{record.status}</span>
                {documentsForRecord(record).map((document) => <Button key={document.id} type="button" variant="link" size="sm" className="block h-auto px-0" onClick={() => {
                  setStageWork(null);
                  props.onOpenDocument(document.id);
                }}>Open reference file · {document.title}</Button>)}
              </li>)}
            </ul>
          </section>
          <section className="space-y-2" aria-label="Saved stage drafts">
            <h3 className="text-sm font-semibold">Saved drafts ({stageWorkDrafts.length})</h3>
            {stageDraftQuery.isFetching && <p className="text-xs text-muted-foreground">Loading drafts for this stage…</p>}
            {stageDraftQuery.isError && <p role="status" className="text-xs text-destructive">Stage drafts could not be loaded. Close and reopen this popup to retry.</p>}
            {!stageDraftQuery.isFetching && !stageDraftQuery.isError && stageWorkDrafts.length === 0 && <p className="text-xs text-muted-foreground">No saved drafts are linked to this project stage.</p>}
            <ul className="space-y-1">
              {stageWorkDrafts.map(document => <li key={document.id} className="flex flex-wrap items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs">
                <span className="min-w-0 flex-1 font-medium">{document.title}</span>
                <span className="text-muted-foreground">{document.template_type || document.document_type}{document.project_stage === null && " · Suggested by template"} · {document.release_status === "Unissued" ? "Draft / unissued" : document.release_status || "Status not recorded"}{document.baseline_revision ? ` · Requirements Rev ${document.baseline_revision}` : ""}</span>
                <Button type="button" variant="link" size="sm" onClick={() => {
                  setStageWork(null);
                  props.onOpenDocument(document.id);
                }}>Open draft in Vault</Button>
              </li>)}
            </ul>
          </section>
        </DialogContent>
      </Dialog>
      {/* SUBVIEW 4: APPROVALS & REVIEWS */}
      {activeTab === "approvals" && (
        <section aria-label="Project approvals register" className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                Approvals & Gate Sign-Offs
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Human governance decisions and stage-gate approvals in the selected project scope.
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-foreground">
              {approvals.length} Records
            </span>
          </div>

          <div className="space-y-2">
            {approvals.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No gate sign-offs or approvals recorded in this scope.
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {approvals.map((approval) => (
                  <article key={approval.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <strong className="text-xs font-semibold text-foreground block">{approval.title}</strong>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Outcome: <span className="font-semibold text-foreground">{approval.outcome}</span> · Authority: {approval.approverAuthority || approval.department || "Not assigned"}
                      </p>
                    </div>
                    {props.onOpenApprovals && <button type="button" onClick={props.onOpenApprovals} className="text-xs text-primary font-semibold hover:underline">Open approval review →</button>}
                    {sourceIds.has(approval.recordId) && (
                      <button
                        type="button"
                        onClick={() => props.onOpenRecord(approval.recordId)}
                        className="text-xs text-primary font-semibold hover:underline self-start sm:self-auto cursor-pointer"
                      >
                        Open source record →
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <Dialog open={quickViewApprovalId !== null} onOpenChange={(open) => { if (!open) setQuickViewApprovalId(null); }}>
        <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Approval review</DialogTitle>
            <DialogDescription>Complete request details and the same sign-off actions used on the Approvals page.</DialogDescription>
          </DialogHeader>
          <ApprovalsFullPageView
            approvals={props.approvals}
            projects={props.projects.map((item) => ({ id: item.id, reference: item.reference, title: item.title }))}
            records={props.records.map((item) => ({ id: item.id, reference: item.reference, title: item.title, fields: item.fields }))}
            currentUser={props.approvalCurrentUser}
            userRole={props.approvalUserRole}
            persona={props.approvalPersona}
            departmentScope={props.departmentCode === "ALL" ? undefined : props.departmentCode}
            onApprove={props.onApproveApproval || (() => false)}
            onReject={props.onRejectApproval || (() => false)}
            onReturn={props.onReturnApproval || (() => false)}
            quickViewApprovalId={quickViewApprovalId || undefined}
            onDecisionComplete={() => setQuickViewApprovalId(null)}
          />
        </DialogContent>
      </Dialog>

      {advanceModalOpen && project && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div>
                <h3 className="text-sm font-bold text-foreground">Advance Lifecycle Stage</h3>
                <p className="text-xs text-muted-foreground">{project.reference} · {project.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setAdvanceModalOpen(false)}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Current Stage</label>
                <div className="font-mono text-xs font-bold bg-muted/40 p-2 rounded border border-border">
                  {currentStageCode}
                </div>
              </div>

              {props.onRequestStageReview && track && (currentStageIsInSavedBaseline || CANONICAL_STAGE_TEMPLATES.some(stage => stage.stageCode === currentStageCode)) && (
                <div className="rounded-lg border border-border p-3 space-y-2">
                  <p className="text-xs text-muted-foreground">Finish all tasks for {currentStageCode}, then submit its evidence to the existing Approvals queue. Another authorized reviewer must approve before dependent stages can start.</p>
                  <button type="button" className="text-xs font-semibold text-primary disabled:opacity-50"
                    disabled={advanceBusy || completedStageCodes.includes(currentStageCode)}
                    onClick={async () => {
                      setAdvanceBusy(true); setAdvanceError(""); setAdvanceNotice("");
                      try {
                        const saved = await props.onRequestStageReview?.(project.id, currentStageCode, advanceNotes);
                        if (saved !== false) setAdvanceNotice("Review submitted. Open Approvals to review its task evidence.");
                        else setAdvanceError("Review was not saved. Check the workspace notice and retry.");
                      } catch (error) { setAdvanceError(error instanceof Error ? error.message : "Review submission failed."); }
                      finally { setAdvanceBusy(false); }
                    }}>
                    {completedStageCodes.includes(currentStageCode) ? "Stage approved" : "Submit current stage for review"}
                  </button>
                </div>
              )}

              {!currentStageIsInSavedBaseline && !CANONICAL_STAGE_TEMPLATES.some(stage => stage.stageCode === currentStageCode) && (
                <p role="note" className="text-xs text-muted-foreground">Legacy stage history is retained. Review and adopt a canonical lifecycle plan before using these new stage controls.</p>
              )}
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">
                  Target Stage ({eligibleStages.length} eligible transitions)
                </label>
                <select
                  value={selectedTargetStage}
                  onChange={(e) => setSelectedTargetStage(e.target.value)}
                  className="w-full h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value="">Select Eligible Target Stage...</option>
                  {eligibleStages.length === 0 ? (
                    <option value="" disabled>
                      {track ? "No eligible transitions available (complete open tasks or prerequisites first)" : "Project track is missing or unrecognized; confirm the project scope first"}
                    </option>
                  ) : (
                    eligibleStages.map((stg) => (
                      <option key={stg.stageCode} value={stg.stageCode}>
                        {stg.stageCode} · {stg.name} ({stg.ownerDepartment})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Stage Notes / Evidence Reference (Optional)</label>
                <textarea
                  value={advanceNotes}
                  onChange={(e) => setAdvanceNotes(e.target.value)}
                  placeholder="e.g. Design review gate passed, schematic approved"
                  rows={3}
                  className="w-full rounded-lg border border-border bg-background p-2 text-xs font-normal outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {advanceNotice && <p role="status" className="text-xs text-primary">{advanceNotice}</p>}
              {advanceError && (
                <p role="alert" className="text-xs text-destructive font-medium">
                  {advanceError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-3">
              <button
                type="button"
                onClick={() => setAdvanceModalOpen(false)}
                disabled={advanceBusy}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={advanceBusy || !eligibleStages.some((stage) => stage.stageCode === selectedTargetStage)}
                onClick={async () => {
                  if (!eligibleStages.some((stage) => stage.stageCode === selectedTargetStage)) return;
                  setAdvanceBusy(true);
                  setAdvanceError("");
                  try {
                    const res = await props.onAdvanceStage?.(project.id, selectedTargetStage, advanceNotes);
                    if (res !== false) {
                      setAdvanceModalOpen(false);
                    }
                  } catch (err) {
                    setAdvanceError(err instanceof Error ? err.message : "Failed to advance stage.");
                  } finally {
                    setAdvanceBusy(false);
                  }
                }}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {advanceBusy ? "Advancing..." : "Advance Stage"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
