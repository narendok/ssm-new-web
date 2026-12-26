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

async function withSharedRequestDeadline<T>(request: Promise<T>, label: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(`${label} timed out. Retry the shared sync.`)), 20_000);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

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
  const request=useCoordination();
  return async (options?:{signal:AbortSignal})=>unpackCoordination(await request(options));
}

export function SharedProjectAnalysis({
  membership,
  onOpenProject,
  initialSourceId,
  initialEntryMode,
  onOpenDraft,
  initialProjectId,
  initialTab,
  onShowProgress,
  initialSorFile,
  initialSorFileReference,
  onInitialSorFileConsumed,
}: {
  membership: TestMembership;
  onOpenProject?: ((project: AnalysisRecord) => void) | undefined;
  initialSourceId?: string | undefined;
  initialEntryMode?: RequirementsEntryMode | undefined;
  onOpenDraft?: ((launch: LockedDraftLaunch) => void) | undefined;
  initialProjectId?: string | undefined;
  onShowProgress?: ((id: string) => void) | undefined;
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
    queryFn: () => withSharedRequestDeadline(load(), "Project analysis sync"),
    refetchInterval: 15000,
    retry: 0,
  });
  const taskSnapshot = useQuery({
    queryKey: ["shared-test-workspace", membership.organizationId, membership.membershipId],
    queryFn: () => withSharedRequestDeadline(loadTasks(), "Task links sync"),
    refetchInterval: 15000,
    retry: 0,
  });
  // Requirements are its own workflow. Do not place the Project Analysis
  // background sync banner above the guided wizard, where it looks like the
  // seven-step flow itself is frozen.
  const showAnalysisSyncState = !initialSourceId && initialTab !== "inputs";
  const completeTask = useMutation({
    mutationFn: async ({ taskId, changes, expectedUpdatedAt }: {
      taskId: string;
      changes?: { assignee_id?: string; due_at?: string; status?: string };
      expectedUpdatedAt?: string;
    }) => {
      const task = taskSnapshot.data?.tasks.find((candidate) => candidate.id === taskId);
      if (!task) throw new Error("Reload the task before updating it.");
      await saveTask({
        data: {
          action: "update_task",
          payload: {
            id: task.id,
            expected_updated_at: expectedUpdatedAt ?? task.updated_at,
            ...(changes ?? { status: "Complete" }),
          },
          requestId: createUuid(),
        },
      });
    },
    onSuccess: async () => { await Promise.all([taskSnapshot.refetch(), query.refetch()]); },
  });

  // Coordination already scopes these records to the authenticated workspace.
  // Shared TEST fixtures must follow the same analysis path as other saved records.
  const stageByTask = new Map(taskSnapshot.data?.tasks.map((task) => [task.id, task.stage_code]));
  const serverRecords = (query.data?.records ?? []).map((record) => {
    const stageCode = record.type === "Task" ? stageByTask.get(record.id) : undefined;
    return stageCode ? { ...record, fields: { ...record.fields, stageCode } } : record;
  });
  const serverDocuments = query.data?.documents || [];

  return (
    <div className="space-y-4">
      {showAnalysisSyncState && query.isPending && (
        <p className="text-xs text-muted-foreground animate-pulse">
          Loading Project Analysis and task links from Shared TEST…
        </p>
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
      {showAnalysisSyncState && taskSnapshot.isError && (
        <p role="status" className="text-xs text-muted-foreground">
          Task stage details could not load.{" "}
          <button type="button" className="underline" onClick={() => void taskSnapshot.refetch()}>
            Retry task details
          </button>
        </p>
      )}
      <ProjectAnalysisOverview
        key={`shared-project-analysis:${initialProjectId ?? "all"}:${initialSourceId ?? ""}:${initialTab ?? "analysis"}`}
        initialProjectId={initialProjectId || serverRecords.find((record) => record.id === initialSourceId && record.type === "Project")?.id}
        hasRequirementSource={Boolean(initialSourceId)}
        initialTab={initialTab}
        onShowProgress={onShowProgress}
        renderProjectInputs={(projectId, openAnalysis, selectProject)=><ProjectInputsWorkspace key={`${projectId}:${initialSourceId || ""}:${initialEntryMode || ""}`} membership={membership} sources={serverRecords} initialSourceId={projectId === "all" ? initialSourceId : projectId} initialEntryMode={initialEntryMode} initialSorFile={initialSorFile} initialSorFileReference={initialSorFileReference} onInitialSorFileConsumed={onInitialSorFileConsumed} onOpenAnalysis={openAnalysis} onSelectProject={selectProject} onOpenDraft={onOpenDraft}/>}
        projects={serverRecords.filter((r) => r.type === "Project" && isSelectableMasterStatus(r.status))}
        records={serverRecords}
        documents={serverDocuments}
        viewerDepartmentCode={membership.departmentCode}
        canSwitchAnalysisDepartment={membership.role === "admin"}
        canManageWorkflow={!membership.isClient && (membership.role === "admin" || membership.role === "department_lead")}
        canCompleteTask={(record) =>
          !membership.isClient && taskSnapshot.data?.tasks.some((task) => task.id === record.id && ["Open", "In Progress"].includes(task.status)) === true &&
          (membership.role === "admin" || (membership.role === "department_lead" &&
            departmentCode(record.fields["department"] || record.area) === departmentCode(membership.departmentCode)))
        }
        onCompleteTask={(task) => completeTask.mutate({ taskId: task.id })}
        taskAssignment={(record) => {
          const task = taskSnapshot.data?.tasks.find((candidate) => candidate.id === record.id);
          if (!task || !task.department_id || membership.isClient ||
            !(membership.role === "admin" || (membership.role === "department_lead" &&
              departmentCode(record.fields["department"] || record.area) === departmentCode(membership.departmentCode)))) return undefined;
          const members = taskSnapshot.data?.members.filter((member) => member.department_id === task.department_id) ?? [];
          return {
            value: task.assignee_id || "",
            dueDate: record.fields["dueDate"] || "",
            status: task.status,
            revision: task.updated_at,
            options: members.map((member) => ({ id: member.id, name: member.display_name || member.role })),
            onSave: (values: { assigneeId: string; dueDate: string; status: string }) => {
              const changes: { assignee_id?: string; due_at?: string; status?: string } = {};
              if (values.assigneeId !== (task.assignee_id || "")) changes.assignee_id = values.assigneeId;
              if (values.dueDate !== (record.fields["dueDate"] || "")) changes.due_at = values.dueDate ? values.dueDate + "T12:00:00+05:30" : "";
              if (values.status !== task.status) changes.status = values.status;
              if (Object.keys(changes).length) completeTask.mutate({ taskId: task.id, changes, expectedUpdatedAt: task.updated_at });
            },
          };
        }}
        taskUpdatePending={completeTask.isPending}
        taskUpdateError={completeTask.error?.message}
        canViewRequirements={!membership.isClient && (membership.role === "admin" || membership.role === "department_lead" || (membership.departmentCode || "").toUpperCase() === "SAL")}
        onOpenProject={onOpenProject}
      />
    </div>
  );
}
