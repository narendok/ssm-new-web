import { sharedPollInterval } from "@/lib/shared-polling";
import { ProjectInputsWorkspace } from "./ProjectInputsWorkspace";
import { useQuery } from "@tanstack/react-query";
import { useServerFn, createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ProjectAnalysisOverview } from "./ProjectAnalysisOverview";
import type { TestMembership } from "@/lib/test-auth.functions";
import type { AnalysisRecord, AnalysisDocument } from "@/lib/project-analysis-data";
import type { Json } from "@/integrations/supabase/types";
import { isSelectableMasterStatus } from "@/lib/shared-master-options";
import { getSharedTestWorkspace, mutateSharedTestWorkspace } from "@/lib/shared-test.functions";
import { departmentCode } from "@/lib/department-scope";
import { useMutation } from "@tanstack/react-query";
import { createUuid } from "@/lib/id";
import type { LockedDraftLaunch, RequirementsEntryMode } from "@/lib/hardware-requirement-trace";

import { sharedRead } from "@/lib/shared-read-deadline";
import { packCoordination, unpackCoordination, type Wire } from "@/lib/coordination-wire";

export const getCoordination = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const rpc = context.supabase as unknown as {
      rpc(name: string): Promise<{ data: Json; error: { code?:string; message: string } | null }>;
    };
    const compact=await rpc.rpc("get_compact_project_coordination");
    if(!compact.error)return compact.data as unknown as Wire<Coordination>;
    if(compact.error.code!=="PGRST202")throw new Error(compact.error.message);
    const { data, error } = await rpc.rpc("get_project_coordination");
    if (error) throw new Error(error.message);
    return packCoordination(data as unknown as Coordination);
  });

type Coordination = {
  records: AnalysisRecord[];
  documents: AnalysisDocument[];
  taskMembers?: { id: string; display_name: string | null; role: string; department_id: string }[];
};

export function useCoordination(){
  const request=useServerFn(getCoordination);
  return async (options?:{signal:AbortSignal})=>unpackCoordination(await request(options));
}

export function SharedProjectAnalysis({
  membership,
  onOpenProject,
  initialSourceId,
  initialEntryMode,
  renderProjectVault,
  onOpenDraft,
  initialProjectId,
  initialTab,
  onShowProgress,
  onProjectSelection,
  onOpenRequirements,
  onSelectRequirementSource,
  initialSorFile,
  initialSorFileReference,
  onInitialSorFileConsumed,
}: {
  membership: TestMembership;
  onOpenProject?: ((project: AnalysisRecord) => void) | undefined;
  initialSourceId?: string | undefined;
  initialEntryMode?: RequirementsEntryMode | undefined;
  renderProjectVault?: ((id:string)=>React.ReactNode) | undefined;
  onOpenDraft?: ((launch: LockedDraftLaunch) => void) | undefined;
  initialProjectId?: string | undefined;
  onShowProgress?: ((id: string) => void) | undefined;
  onProjectSelection?: ((id: string) => void) | undefined;
  onOpenRequirements?: ((id: string) => void) | undefined;
  onSelectRequirementSource?: ((id: string) => void) | undefined;
  initialTab?: "analysis" | "inputs" | undefined;
  initialSorFile?: File | undefined;
  initialSorFileReference?: string | undefined;
  onInitialSorFileConsumed?: (()=>void) | undefined;
}) {
  const load = useCoordination();
  const loadTasks = useServerFn(getSharedTestWorkspace);
  const saveTask = useServerFn(mutateSharedTestWorkspace);
  const query = useQuery({
    queryKey: ["project-coordination", membership.organizationId, membership.membershipId],
    queryFn: ({signal}) => sharedRead(options=>load(options), "Project analysis sync",signal),
    staleTime: sharedPollInterval(300_000) === false ? 60_000 : 0,
    refetchInterval: sharedPollInterval(300_000),
    retry: 0,
  });
  // Keep the existing view working until the compact projection migration is
  // installed. Once taskMembers is present, avoid the 5+ MB workspace fetch.
  const taskSnapshot = useQuery({
    queryKey: ["shared-test-workspace", membership.organizationId, membership.membershipId],
    queryFn: ({signal}) => sharedRead(options=>loadTasks(options), "Task links sync",signal),
    enabled: Boolean(query.data && query.data.taskMembers === undefined),
    staleTime: sharedPollInterval(300_000) === false ? 60_000 : 0,
    refetchInterval: sharedPollInterval(300_000),
    retry: 0,
  });
  // Requirements are its own workflow. Do not place the Project Analysis
  // background sync banner above the guided wizard, where it looks like the
  // seven-step flow itself is frozen.
  const showAnalysisSyncState = !initialSourceId && initialTab !== "inputs";
  const compactTaskProjectionReady = query.data?.taskMembers !== undefined;
  // Render the authorized project and lifecycle summary as soon as its compact
  // coordination response arrives. The legacy task detail snapshot can be
  // large and is only an enrichment path while the compact SQL projection is
  // not installed; it must never hold the whole page behind its response.
  const canRenderAnalysis = !showAnalysisSyncState || Boolean(query.data);
  const isInitialAnalysisSync = showAnalysisSyncState && !query.error && !canRenderAnalysis;
  const stageByTask = new Map(taskSnapshot.data?.tasks.map((task) => [task.id, task.stage_code]));
  const serverRecords = (query.data?.records ?? []).map((record) => {
    const stageCode = record.type === "Task" ? stageByTask.get(record.id) : undefined;
    return stageCode && record.fields["stageCode"] === undefined
      ? { ...record, fields: { ...record.fields, stageCode } }
      : record;
  });
  const projectedTaskRecords = serverRecords.filter((record) => record.type === "Task");
  const taskRecords = compactTaskProjectionReady
    ? projectedTaskRecords
    : projectedTaskRecords.map((record) => {
      const task = taskSnapshot.data?.tasks.find((candidate) => candidate.id === record.id);
      return task ? {
        ...record,
        fields: {
          ...record.fields,
          departmentId: task.department_id || "",
          assigneeId: task.assignee_id || "",
          dueAt: task.due_at || "",
          updatedAt: task.updated_at,
        },
      } : record;
    });
  const completeTask = useMutation({
    mutationFn: async ({ taskId, changes, expectedUpdatedAt }: {
      taskId: string;
      changes?: { assignee_id?: string; due_at?: string; status?: string };
      expectedUpdatedAt?: string;
    }) => {
      const task = taskRecords.find((candidate) => candidate.id === taskId);
      if (!task) throw new Error("Reload the task before updating it.");
      await saveTask({
        data: {
          action: "update_task",
          payload: {
            id: task.id,
            expected_updated_at: expectedUpdatedAt ?? task.fields["updatedAt"],
            ...(changes ?? { status: "Complete" }),
          },
          requestId: createUuid(),
        },
      });
    },
    onSuccess: async () => {
      if (compactTaskProjectionReady) await query.refetch();
      else await Promise.all([taskSnapshot.refetch(), query.refetch()]);
    },
  });

  // Coordination already scopes these records to the authenticated workspace.
  // Shared TEST fixtures must follow the same analysis path as other saved records.
  const serverDocuments = query.data?.documents || [];

  return (
    <div className="space-y-4">
      {isInitialAnalysisSync && (
        <div role="status" aria-live="polite" className="flex min-h-40 items-center justify-center rounded-xl border border-border/70 bg-card p-5 text-center text-sm text-muted-foreground animate-pulse">
          Loading saved projects and task links from Shared TEST…
          <span className="sr-only">Project metrics will appear after the shared records finish loading.</span>
        </div>
      )}
      {showAnalysisSyncState && query.error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-center justify-between">
          <span>
            Shared database coordination unavailable (
            {query.error instanceof Error ? query.error.message : "network/auth error"}
            ).
          </span>
          <button
            type="button"
            className="underline font-semibold cursor-pointer"
            onClick={() => void query.refetch()}
          >
            Retry sync
          </button>
        </div>
      )}
      {showAnalysisSyncState && query.data && !compactTaskProjectionReady && taskSnapshot.isFetching && (
        <div role="status" aria-live="polite" className="rounded-lg border border-border/70 bg-card px-3 py-2 text-xs text-muted-foreground">
          Project status is ready. Task stage links and assignment details are still syncing from Shared TEST.
        </div>
      )}
      {showAnalysisSyncState && !compactTaskProjectionReady && taskSnapshot.isError && (
        <p role="status" className="text-xs text-muted-foreground">
          Task stage details could not load.{" "}
          <button type="button" className="underline" onClick={() => void taskSnapshot.refetch()}>
            Retry task details
          </button>
        </p>
      )}
      {canRenderAnalysis && <ProjectAnalysisOverview
        key={`shared-project-analysis:${initialProjectId ?? "all"}:${initialSourceId ?? ""}:${initialTab ?? "analysis"}`}
        initialProjectId={initialProjectId || serverRecords.find((record) => record.id === initialSourceId && record.type === "Project")?.id}
        hasRequirementSource={Boolean(initialSourceId)}
        initialTab={initialTab}
        onShowProgress={onShowProgress}
        onProjectSelection={onProjectSelection}
        onOpenRequirements={onOpenRequirements}
        renderProjectInputs={(projectId, openAnalysis, selectProject)=><ProjectInputsWorkspace key={`${projectId}:${initialSourceId || ""}:${initialEntryMode || ""}`} membership={membership} sources={serverRecords} initialSourceId={projectId === "all" ? initialSourceId : projectId} initialEntryMode={initialEntryMode} initialSorFile={initialSorFile} initialSorFileReference={initialSorFileReference} onInitialSorFileConsumed={onInitialSorFileConsumed} onOpenAnalysis={openAnalysis} onSelectProject={selectProject} onSelectRequirementSource={onSelectRequirementSource} renderProjectVault={renderProjectVault} onOpenDraft={onOpenDraft}/>}
        projects={serverRecords.filter((r) => r.type === "Project" && isSelectableMasterStatus(r.status))}
        records={serverRecords}
        documents={serverDocuments}
        viewerDepartmentCode={membership.departmentCode}
        canSwitchAnalysisDepartment={membership.role === "admin"}
        canManageWorkflow={!membership.isClient && (membership.role === "admin" || membership.role === "department_lead")}
        canCompleteTask={(record) =>
          !membership.isClient && taskRecords.some((task) => task.id === record.id && ["Open", "In Progress"].includes(task.status)) &&
          (membership.role === "admin" || (membership.role === "department_lead" &&
            departmentCode(record.fields["department"] || record.area) === departmentCode(membership.departmentCode)))
        }
        onCompleteTask={(task) => completeTask.mutate({ taskId: task.id })}
        taskAssignment={(record) => {
          const task = taskRecords.find((candidate) => candidate.id === record.id);
          const departmentId = task?.fields["departmentId"];
          if (!task || !departmentId || membership.isClient ||
            !(membership.role === "admin" || (membership.role === "department_lead" &&
              departmentCode(record.fields["department"] || record.area) === departmentCode(membership.departmentCode)))) return undefined;
          const roster = compactTaskProjectionReady ? query.data?.taskMembers ?? [] : taskSnapshot.data?.members ?? [];
          const members = roster.filter((member) => member.department_id === departmentId);
          return {
            value: task.fields["assigneeId"] || "",
            dueDate: record.fields["dueDate"] || "",
            status: task.status,
            revision: task.fields["updatedAt"] || "",
            options: members.map((member) => ({ id: member.id, name: member.display_name || member.role })),
            onSave: (values: { assigneeId: string; dueDate: string; status: string }) => {
              const changes: { assignee_id?: string; due_at?: string; status?: string } = {};
              if (values.assigneeId !== (task.fields["assigneeId"] || "")) changes.assignee_id = values.assigneeId;
              if (values.dueDate !== (record.fields["dueDate"] || "")) changes.due_at = values.dueDate ? values.dueDate + "T12:00:00+05:30" : "";
              if (values.status !== task.status) changes.status = values.status;
              if (Object.keys(changes).length) {
                const expectedUpdatedAt = task.fields["updatedAt"];
                completeTask.mutate({
                  taskId: task.id,
                  changes,
                  ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
                });
              }
            },
          };
        }}
        taskUpdatePending={completeTask.isPending}
        taskUpdateError={completeTask.error?.message}
        canViewRequirements={!membership.isClient && (membership.role === "admin" || membership.role === "department_lead" || (membership.departmentCode || "").toUpperCase() === "SAL")}
        onOpenProject={onOpenProject}
      />}
    </div>
  );
}
