import { createUuid } from "@/lib/id";
import { SharedLifecycleWorkspace } from './SharedLifecycleWorkspace';
import { stageUploadAllowed } from '@/lib/stage-upload-access';
import { attachReusableRevisionToRecord, getLifecycleWorkspace } from '@/lib/lifecycle-workspace.functions';
import { InlineCustomerModal } from "./InlineCustomerModal";
import { SharedSalesPipeline } from "./SharedSalesPipeline";
import { DispatchRestorationEditor } from "./DispatchRestorationEditor";
import { SharedMasterSelect } from "./SharedMasterSelect";
import { isSelectableMasterStatus, sharedMasterOptions } from "@/lib/shared-master-options";
import { resolveSharedMasterFields } from "@/lib/shared-master-snapshot";
import { automaticRecordReference, procurementTrack, revisionOptions, referenceAtRevision } from "@/lib/record-form-options";
import { SharedSupplierSelect } from "./SharedSupplierSelect";
import { InlineSupplierModal, InlinePartModal, type SupplierRecordItem, type PartRecordItem } from "./InlineMasterModals";
import type { RecordField } from "@/lib/record-form-catalogue";
import { hardwareAttachmentForRecordType, hardwareStageForRecordType, projectLinkModeForRecordType, recordFormSpec, recordFields, recordFieldValues } from "@/lib/record-form-catalogue";
import { extractRecordSourceText, parseRecordSourcePairs, suggestRecordFieldKey, type RecordSourcePair } from "@/lib/record-source-ocr";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSharedTestWorkspace, mutateSharedTaskTimer, mutateSharedTestWorkspace } from "@/lib/shared-test.functions";
import { getProjectInputs } from "@/lib/project-inputs.functions";
import { latestApprovedVaultBaseline } from "@/lib/shared-vault";
import { loadMasterRequirements, traceHardwareRequirements } from "@/lib/hardware-requirement-trace";
import { isApprovedPassingUnitTest } from "@/lib/hardware-retest-evidence";
import { registerSharedDocument } from "@/lib/shared-vault.functions";
import { beginControlledDocumentUpload, completeControlledDocumentUpload } from "@/lib/controlled-documents.functions";
import { sharedStageSaveError } from "@/lib/shared-stage-errors";
import { getCoordination } from "./SharedProjectAnalysis";
import { DepartmentProjectWorkspace } from "./DepartmentProjectWorkspace";
import type { AreaId } from "./RoleAwareSidebar";
import { TaskWorkTimer } from "./TaskWorkTimer";
import { SharedTestWorkspace } from "./SharedTestWorkspace";
import { ApprovalsFullPageView, type ApprovalRecord } from "./ApprovalsFullPageView";
import type { TaskRecord, TeamMember } from "./DepartmentLeadCoordinationCenter";
import type { TestMembership } from "@/lib/test-auth.functions";
import type { SharedJson, SharedTestAction, SharedTestSnapshot } from "@/lib/shared-test.schema";
import { sharedTaskDueDate } from "@/lib/shared-task-date";
import { memberHasDepartmentPermission, memberHasDepartmentScope, departmentIdsForMember } from "@/lib/shared-department-access";
import { getSharedDepartmentRoleConfiguration } from "@/lib/department-roles.functions";
import { CANONICAL_STAGE_TEMPLATES } from "@/lib/canonical-lifecycle";
import { resolveSharedProjectScope } from "@/lib/shared-project-scope";
import { COMPANY_PHASES, readLifecycleBaseline } from "@/lib/lifecycle-baseline";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const fieldClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
type Register = "Projects" | "Records" | "Tasks" | "Approvals" | "Documents";
type SharedOperationalWorkspaceProps = {
  membership: TestMembership;
  view: string;
  darkMode: boolean;
  onLogout: () => Promise<void>;
  adminDepartment?: string;
  initialProjectScope?: string | undefined;
  recordTypeFilter?: string | null | undefined;
  onClearRecordTypeFilter?: (() => void) | undefined;
  onOpenInputs?: ((sourceId?: string,mode?:"guided"|"sor") => void) | undefined;
  onOpenAnalysis?: ((projectId: string) => void) | undefined;
  onOpenVault?: ((documentId?: string, projectId?: string) => void) | undefined;
  onOpenTasks: () => void;
  onOpenApprovals?: (() => void) | undefined;
  smartRecordUploadRequested?: boolean | undefined;
  onSmartRecordUploadRequestHandled?: (() => void) | undefined;
  onOpenSmartUpload?: (() => void) | undefined;
};
type SharedOperationalWorkspaceContentProps = SharedOperationalWorkspaceProps & {
  sharedData: SharedTestSnapshot;
  refreshShared: () => Promise<void>;
};

export function SharedOperationalWorkspace(props: SharedOperationalWorkspaceProps) {
  const load = useServerFn(getSharedTestWorkspace);
  const query = useQuery({
    queryKey: ["shared-test-workspace", props.membership.organizationId, props.membership.membershipId],
    queryFn: () => load(),
    refetchInterval: 15000,
    retry: 1,
  });

  if (query.isPending)
    return <p className="text-sm text-muted-foreground">Loading your shared workspace…</p>;
  if (query.error || !query.data)
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        <p role="alert">
          {query.error instanceof Error ? query.error.message : "Shared data unavailable"}
        </p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          Retry
        </Button>
      </div>
    );

  return (
    <SharedOperationalWorkspaceContent
      {...props}
      sharedData={query.data}
      refreshShared={async () => { await query.refetch(); }}
    />
  );
}

function SharedOperationalWorkspaceContent({
  membership,
  view,
  darkMode,
  onLogout,
  adminDepartment,
  initialProjectScope,
  recordTypeFilter,
  onClearRecordTypeFilter,
  onOpenInputs,
  onOpenAnalysis,
  onOpenVault,
  onOpenTasks,
  onOpenApprovals,
  smartRecordUploadRequested,
  onSmartRecordUploadRequestHandled,
  onOpenSmartUpload,
  sharedData,
  refreshShared,
}: SharedOperationalWorkspaceContentProps) {
  const [reuseOpen,setReuseOpen] = useState(false);
  const [selectedTask,setSelectedTask] = useState<TaskRecord | null>(null);
  const [reuseRevisionId,setReuseRevisionId]=useState(''),[reuseAssessment,setReuseAssessment]=useState('');
  const attachReuse=useServerFn(attachReusableRevisionToRecord),loadReuse=useServerFn(getLifecycleWorkspace);
  const reuseOptions=useQuery({queryKey:['lifecycle-workspace',membership.membershipId],queryFn:()=>loadReuse(),retry:false});
  const coordination = useServerFn(getCoordination),
    write = useServerFn(mutateSharedTestWorkspace),
    writeTaskTimer = useServerFn(mutateSharedTaskTimer),
    loadRoleConfiguration = useServerFn(getSharedDepartmentRoleConfiguration),
    registerDocument = useServerFn(registerSharedDocument),
    beginFileUpload = useServerFn(beginControlledDocumentUpload),
    completeFileUpload = useServerFn(completeControlledDocumentUpload);
  async function toggleTaskTimer(taskId: string, action: "start" | "stop") {
    try {
      await writeTaskTimer({ data: { taskId, action } });
      await refreshShared();
      setNotice(action === "start" ? "Task timer started." : "Task time saved.");
    } catch (timerError) {
      setError(timerError instanceof Error ? timerError.message : "Task timer could not be updated.");
    }
  }
  const common = useQuery({
    queryKey: ["project-coordination", membership.organizationId, membership.membershipId],
    queryFn: () => coordination(),
    refetchInterval: 15000,
    retry: 1,
  });
  const roleConfiguration = useQuery({
    queryKey: ["shared-department-role-configuration", membership.organizationId, membership.membershipId],
    queryFn: () => loadRoleConfiguration(),
    enabled: !membership.isClient,
    retry: false,
    refetchInterval: 30000,
  });
  const [scope, setScope] = useState(initialProjectScope || "all"),
    [department, setDepartment] = useState(""),
    [advanced, setAdvanced] = useState<Register | null>(null);
  useEffect(() => {
    const selectableProjects = sharedData.records
      .filter((record) => record.record_type === "Project" && isSelectableMasterStatus(record.status))
      .map(({ id, reference }) => ({ id, reference }));
    setScope((current) => resolveSharedProjectScope(current, selectableProjects));
  }, [sharedData]);
  const [form, setForm] = useState<"create_project" | "create_record" | "update_record" | null>(
      null,
    ),
    [recordId, setRecordId] = useState(""),
    [values, setValues] = useState<Record<string, string>>({});
  const [recordSmartUpload, setRecordSmartUpload] = useState(false);
  const [recordOcrText, setRecordOcrText] = useState("");
  const [recordOcrProgress, setRecordOcrProgress] = useState("");
  const [recordOcrError, setRecordOcrError] = useState("");
  const [recordOcrPairs, setRecordOcrPairs] = useState<RecordSourcePair[]>([]);
  const [recordOcrTargets, setRecordOcrTargets] = useState<Record<string, string>>({});
  const [recordOcrRequested, setRecordOcrRequested] = useState(false);
  const [recordSourcePreviewUrl, setRecordSourcePreviewUrl] = useState("");
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [recordFile, setRecordFile] = useState<File | null>(null),
    [persistedRecord, setPersistedRecord] = useState<{ id: string; reference: string; revision:string } | null>(null),
    [attachmentDocumentId, setAttachmentDocumentId] = useState<string | null>(null),
    [inlineSupplierOpen, setInlineSupplierOpen] = useState(false),
    [inlinePartOpen, setInlinePartOpen] = useState(false),
    [inlineCustomerOpen, setInlineCustomerOpen] = useState(false);


  const lock = useRef(false),
    recordFileInput = useRef<HTMLInputElement | null>(null),
    recordSmartUploadPickerPending = useRef(false),
    createRecordRequestId = useRef<string | null>(null),
    createDocumentRequestId = useRef<string | null>(null),
    createReuseRequestId = useRef<string|null>(null),
    retry = useRef<{ signature: string; id: string } | null>(null);
  useEffect(() => {
    if (!recordFile) {
      setRecordSourcePreviewUrl("");
      return;
    }
    const previewUrl = URL.createObjectURL(recordFile);
    setRecordSourcePreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [recordFile]);
  async function save(action: SharedTestAction, payload: Record<string, SharedJson>) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    const signature = JSON.stringify([action, payload]);
    if (retry.current?.signature !== signature)
      retry.current = { signature, id: createUuid() };
    try {
      await write({ data: { action, payload, requestId: retry.current.id } });
      retry.current = null;
      setNotice("Saved to the shared workspace.");
      setForm(null);
      await Promise.all([refreshShared(), common.refetch(), reuseOptions.refetch()]);
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : "Save failed. Your input is preserved.";
      setError(sharedStageSaveError(action, message));
      void refreshShared();
      return false;
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const data = sharedData,
    actor = data.membership;
  const configuredRoles = roleConfiguration.data?.roles ?? [];
  const workspaceDepartmentIds = departmentIdsForMember(
    data.departments.map(d => ({id:d.id,code:d.code,active:true,lead_member_id:d.lead_member_id})),
    configuredRoles,
    actor.membership_id,
    actor.role,
    actor.department_code,
  );
  const workspaceDepartments = data.departments.filter(d => workspaceDepartmentIds.includes(d.id));
  const actorDeptId = data.departments.find((d) => d.code === actor.department_code)?.id || "";
  const purDeptId = data.departments.find((d) => d.code === "PUR")?.id || actorDeptId || "";

  const departmentForCode = (code: string) => data.departments.find(item => item.code === code);
  const hasPermission = (departmentId: string | null | undefined, permission: string) => memberHasDepartmentPermission(
    data.departments.find(d => d.id === departmentId), configuredRoles, actor.membership_id, actor.role, permission,
  );

  async function handleSharedSupplierCreated(supplier: SupplierRecordItem) {
    const requestId = supplier.operationId || createUuid();
    const controlledRef = `HLPL-SUP-${requestId.slice(0, 8).toUpperCase()}`;
    const res = (await write({
      data: {
        action: "create_record",
        payload: {
          title: supplier.name,
          reference: controlledRef,
          record_type: "Supplier",
          department_id: purDeptId,
          fields: {
            name: supplier.name,
            category: supplier.category,
            spocName: supplier.spocName,
            spocEmail: supplier.spocEmail || "",
            spocPhone: supplier.spocPhone || "",
            verification_status: "Pending_Verification",
            revision: "01",
          },
          notes: "Inline registered supplier · Pending Verification",
        },
        requestId,
      },
    })) as { id?: string } | null;

    if (!res?.id) {
      throw new Error("Supplier registration failed: No canonical UUID was returned by the database.");
    }

    await Promise.all([refreshShared(), common.refetch()]);
    const createdId = res.id;
    setValues((prev) => ({
      ...prev,
      supplier: createdId,
      supplierId: createdId,
      supplier_id: createdId,
      supplierName: supplier.name,
    }));
    setNotice(`Supplier ${supplier.name} saved to Supplier Master.`);
    setInlineSupplierOpen(false);
  }

  async function handleSharedPartCreated(part: PartRecordItem) {
    const requestId = part.operationId || createUuid();
    const controlledRef = `HLPL-PRT-${requestId.slice(0, 8).toUpperCase()}`;
    const res = (await write({
      data: {
        action: "create_record",
        payload: {
          title: `${part.mpn} · ${part.description}`,
          reference: controlledRef,
          record_type: "Part",
          department_id: selectedDepartment,
          fields: {
            mpn: part.mpn,
            description: part.description,
            manufacturer: part.manufacturer || "",
            packageFootprint: part.packageFootprint || "",
            category: part.category,
            release_status: "Engineering_Only",
            revision: "01",
          },
          notes: "Inline registered component · Engineering Only",
        },
        requestId,
      },
    })) as { id?: string } | null;

    if (!res?.id) {
      throw new Error("Component part registration failed: No canonical UUID was returned by the database.");
    }

    await Promise.all([refreshShared(), common.refetch()]);
    const createdId = res.id;
    setValues((prev) => ({
      ...prev,
      part: createdId,
      partId: createdId,
      part_id: createdId,
      mpn: part.mpn,
    }));
    setNotice(`Component ${part.mpn} saved to Part Master.`);
    setInlinePartOpen(false);
  }
  const adminAllDepartments = actor.role === "admin" && adminDepartment === "all";
  const targetDeptCode = adminDepartment && adminDepartment !== "all"
    ? (adminDepartment === "sales" ? "SAL" : adminDepartment === "hrops" ? "HR" : adminDepartment.toUpperCase())
    : "";
  const resolvedAdminDept = adminDepartment && adminDepartment !== "all"
    ? data.departments.find(
        (d) =>
          d.id === adminDepartment ||
          d.code.toUpperCase() === targetDeptCode ||
          d.code.toLowerCase() === adminDepartment.toLowerCase()
      )
    : null;
  const selectedDepartment =
    actor.role === "admin"
      ? (adminAllDepartments ? department : resolvedAdminDept?.id || department || data.departments.find((d) => d.code === "EHW")?.id || data.departments[0]?.id || "")
      : (() => {
          const preferredDepartment = department || resolvedAdminDept?.id || actorDeptId;
          return workspaceDepartmentIds.includes(preferredDepartment)
            ? preferredDepartment
            : workspaceDepartmentIds[0] || actorDeptId;
        })();
  const dept = data.departments.find((d) => d.id === selectedDepartment);
  const canCreateRecords = hasPermission(selectedDepartment, "records:create");
  const canCreateInAnyDepartment = adminAllDepartments && data.departments.some((item) => hasPermission(item.id, "records:create"));
  const canAssignTasks = hasPermission(selectedDepartment, "tasks:assign");
  const canRequestReview = hasPermission(selectedDepartment, "records:edit");
  const canDecideGate = hasPermission(selectedDepartment, "approvals:decide");
  const canAddCustomer = hasPermission(departmentForCode("SAL")?.id, "records:create");
  const canAddSupplier = hasPermission(departmentForCode("PUR")?.id, "records:create");
  const canAddPart = ["EHW", "FW", "SW", "MECH", "PUR", "RND"].includes(dept?.code || "") && canCreateRecords;
  const customerDirectory = data.customerOptions.length ? data.customerOptions : data.records
    .filter(record => record.record_type === "Customer")
    .map(record => ({ id: record.id, reference: record.reference, title: record.title, status: record.status }));
  const supplierDirectory = data.supplierOptions.length ? data.supplierOptions : data.records
    .filter(record => record.record_type === "Supplier")
    .map(record => ({ id: record.id, reference: record.reference, title: record.title, status: record.status }));
  const supplierOptions = supplierDirectory
    .filter(supplier => isSelectableMasterStatus(supplier.status))
    .map(supplier => ({
    value: supplier.id,
    label: `${supplier.reference} · ${supplier.title}`,
  }));
  const partDirectory = data.partOptions.length ? data.partOptions : data.records
    .filter(record => record.record_type === "Part")
    .map(record => ({ id: record.id, reference: record.reference, title: record.title, status: record.status, mpn: typeof record.fields["mpn"] === "string" ? record.fields["mpn"] : null }));
  const productDirectory = data.productOptions.length ? data.productOptions : data.records
    .filter(record => record.record_type === "Product")
    .map(record => ({ id: record.id, reference: record.reference, title: record.title, status: record.status }));
  const partOptions = partDirectory.filter(part => isSelectableMasterStatus(part.status)).map(part => ({
    value: part.id,
    label: `${part.reference} · ${part.title}${part.mpn ? ` · ${part.mpn}` : ""}`,
  }));
  const productOptions = productDirectory.filter(product => isSelectableMasterStatus(product.status)).map(product => ({
    value: product.id,
    label: `${product.reference} · ${product.title}`,
  }));
  const originalRecord = data.records.find(r => r.id === recordId);
  const selectedProjectRecord=data.records.find(r=>r.record_type==="Project"&&r.id===values["projectId"]);
  const editingDispatch = form === "update_record" && originalRecord?.record_type === "Dispatch sign-off";
  const creatingDispatch = form === "create_record" && values["record_type"] === "Dispatch sign-off";
  const editingTestSpec = form === "update_record" && originalRecord?.record_type === "Test specification";
  const creatingTestSpec = form === "create_record" && values["record_type"] === "Test specification";
  const usesTestSpec = creatingTestSpec || editingTestSpec;
  const isUnitMeasurementRun = ["Unit test record","Unit retest"].includes(form === "update_record" ? originalRecord?.record_type ?? "" : form === "create_record" ? values["record_type"] ?? "" : "");
  const pinsMeasurementBaseline = isUnitMeasurementRun && Boolean(values["unitMeasurementRows"]?.trim());
  const isFixtureRecord = (form === "update_record" ? originalRecord?.record_type : form === "create_record" ? values["record_type"] : undefined) === "Fixture wiring";
  const pinsFixtureBaseline = isFixtureRecord && Boolean(values["fixtureRequirementRows"]?.trim());
  const evidenceProject = editingDispatch || editingTestSpec || (pinsMeasurementBaseline || pinsFixtureBaseline) && form === "update_record"
    ? data.records.find(record => record.record_type === "Project" && [record.id, record.reference].includes(String(originalRecord?.fields["projectId"] ?? "")))
    : creatingDispatch || creatingTestSpec || pinsMeasurementBaseline || pinsFixtureBaseline ? selectedProjectRecord : undefined;
  const loadEvidenceInputs = useServerFn(getProjectInputs);
  const evidenceInputs = useQuery({
    queryKey:["project-inputs",membership.organizationId,membership.membershipId],
    queryFn:() => loadEvidenceInputs(),
    enabled:Boolean(evidenceProject),
  });
  const catalogue = useQuery({queryKey:["master-requirement-catalogue"],queryFn:loadMasterRequirements,enabled:usesTestSpec,staleTime:Infinity});
  const evidenceBaseline = evidenceProject ? latestApprovedVaultBaseline(evidenceInputs.data?.sheets ?? [], evidenceProject.id) : undefined;
  const awaitingEvidenceBaseline = Boolean(evidenceProject) && evidenceInputs.isFetching;
  const testRequirements = usesTestSpec && evidenceBaseline && catalogue.data
    ? new Map(traceHardwareRequirements(evidenceBaseline,catalogue.data,"BRINGUP-MATRIX").filter(row=>row.section === "Test Parameters" && !row.missing).map(row=>[row.id,row])) : undefined;
  const testRequirement = testRequirements?.get(values["masterId"] ?? "");
  const dispatchProject = creatingDispatch || editingDispatch ? evidenceProject : undefined;
  const dispatchRuns = dispatchProject ? data.records.filter(record =>
    [dispatchProject.id, dispatchProject.reference].includes(String(record.fields["projectId"] ?? "")) &&
    isApprovedPassingUnitTest({type:record.record_type,status:record.status,fields:record.fields})) : [];
  const dispatchRun = dispatchRuns.find(record => [record.id, record.reference].includes(values["finalTestRun"] ?? ""));
  const projectBaseline=readLifecycleBaseline(String(selectedProjectRecord?.fields['lifecycleBaseline']||''));
  const configuredRecordStages=projectBaseline?.stages ?? CANONICAL_STAGE_TEMPLATES.map(stage=>({code:stage.stageCode,name:stage.name,phase:stage.phaseCode,department:stage.defaultOwner,exitTypes:[]}));
  const generatedReferenceBase = automaticRecordReference(
    data.records.find(r => r.id === values["projectId"] && r.record_type === "Project")?.reference ||
      (projectLinkModeForRecordType(dept?.code || actor.department_code || "", values["record_type"] || "", configuredRecordStages) === "none" ? "GEN" : ""),
    dept?.code || "",
    values["record_type"] || "",
  );
  const revisions = revisionOptions(form === "update_record" ? originalRecord?.reference || "" : generatedReferenceBase, data.records, form === "update_record" ? String(originalRecord?.fields["revision"] || "01") : undefined);
  const selectedRevision = revisions.some(option => option.value === values["revision"]) ? values["revision"]! : revisions[0]!.value;
  const spec=recordFormSpec(dept?.code || actor.department_code || '',projectBaseline?.stages.filter(stage=>stage.department===dept?.code).flatMap(stage=>stage.exitTypes));
  useEffect(() => {
    if (form !== "create_record" || !adminAllDepartments || !selectedDepartment || values["record_type"]) return;
    const initialType = spec?.types[0];
    if (!initialType) return;
    const mode = projectLinkModeForRecordType(dept?.code || "", initialType, configuredRecordStages);
    setValues((previous) => previous["record_type"] ? previous : {
      ...previous,
      record_type: initialType,
      projectId: mode !== "none" ? previous["projectId"] || "" : "",
      procurementTrack: procurementTrack(initialType) || "",
    });
  }, [adminAllDepartments, configuredRecordStages, dept?.code, form, selectedDepartment, spec?.types, values]);
  const projectLinkMode=projectLinkModeForRecordType(dept?.code || actor.department_code || '',values["record_type"] || "",configuredRecordStages);
  const projectApplies=projectLinkMode!=="none";
  const projectRequired=projectLinkMode==="required";
  useEffect(() => {
    if (form !== "create_record" || !recordSmartUpload || !recordFile || !recordOcrRequested) {
      setRecordOcrText(""); setRecordOcrProgress(""); setRecordOcrError(""); setRecordOcrPairs([]); setRecordOcrTargets({});
      return;
    }
    let active = true;
    setRecordOcrText(""); setRecordOcrProgress("Preparing local source review…"); setRecordOcrError(""); setRecordOcrPairs([]); setRecordOcrTargets({});
    void extractRecordSourceText(recordFile, message => { if (active) setRecordOcrProgress(message); })
      .then(text => {
        if (!active) return;
        const pairs = parseRecordSourcePairs(text);
        setRecordOcrText(text);
        setRecordOcrPairs(pairs);
        setRecordOcrProgress("");
        if (!text.trim()) setRecordOcrError("No readable text was found. Complete the form manually; the original will still attach to the Draft.");
        else if (!pairs.length) setRecordOcrError("Text was read, but no labeled values were found. Review the text and map fields manually.");
      })
      .catch(error => {
        if (!active) return;
        setRecordOcrProgress("");
        setRecordOcrError(error instanceof Error ? error.message : "Local extraction is unavailable. Fill the form manually; the source remains selected.");
      });
    return () => { active = false; };
  }, [form, recordSmartUpload, recordFile, recordOcrRequested]);
  useEffect(() => {
    if (!recordOcrPairs.length || !spec) return;
    const fields = [
      { key: "__record_title", label: "Record title" },
      ...recordFields(spec, values["record_type"] || "").filter(field => !field.master && !field.readOnly && !field.options?.length && field.key !== "projectId"),
    ];
    setRecordOcrTargets(previous => Object.fromEntries(recordOcrPairs.map(pair => {
      const previousTarget = previous[pair.id];
      return [
        pair.id,
        previousTarget && fields.some(field => field.key === previousTarget)
          ? previousTarget
          : pair.label.trim().toLowerCase() === "title" ? "__record_title" : suggestRecordFieldKey(pair.label, fields),
      ];
    })));
  }, [recordOcrPairs, values["record_type"], dept?.code]);
  const projectStageCandidates=[selectedProjectRecord?.fields["currentStage"],selectedProjectRecord?.fields["lifecycleStage"],selectedProjectRecord?.stage].map(value=>typeof value==="string"?value:"").filter(Boolean);
  const projectStageCode=projectStageCandidates.find(code=>configuredRecordStages.some(stage=>stage.code===code))||"";
  const projectStoredStageLabel=projectStageCandidates[0]||"";
  const configuredProjectStage=configuredRecordStages.find(stage=>stage.code===projectStageCode);
  const projectStage=configuredProjectStage ? {...configuredProjectStage,stageCode:configuredProjectStage.code,phaseTitle:configuredProjectStage.phase} : undefined;
  const projectPhaseCode=String(selectedProjectRecord?.fields["companyPhase"]||"");
  const projectPhase=COMPANY_PHASES.find(([code])=>code===projectPhaseCode);
  const mappedAttachment=form==="create_record"?hardwareAttachmentForRecordType(values["record_type"]||""):undefined;
  const attachmentSpec=form==="create_record"?mappedAttachment||{
    documentType:"Technical document",
    label:`${values["record_type"]||"Record"} supporting original file`,
    accept:".pdf,.doc,.docx,.xlsx,.csv,.zip,.png,.jpg,.jpeg",
    stageCode:projectStageCode,
  }:undefined;
  const attachmentStageCode=attachmentSpec?.stageCode||"";
  const attachmentAllowedAtStage=!mappedAttachment
    ? true
    : stageUploadAllowed(configuredRecordStages,projectStageCode,attachmentStageCode,data.tasks.filter(task=>task.record_id===selectedProjectRecord?.id&&task.stage_code&&task.status!=='Cancelled').map(task=>task.stage_code!));
  useEffect(() => {
    if (form !== "create_record" || !recordSmartUpload || !recordSmartUploadPickerPending.current || !attachmentSpec) return;
    const frame = window.requestAnimationFrame(() => {
      recordSmartUploadPickerPending.current = false;
      recordFileInput.current?.click();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [form, recordSmartUpload]);

  async function uploadRecordAttachment(documentId: string, file: File, revision: string) {
    if (!file.size || file.size > 25 * 1024 * 1024) throw new Error("Choose a non-empty file up to 25 MB.");
    const checksum = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())))
      .map(value => value.toString(16).padStart(2, "0")).join("");
    const upload = await beginFileUpload({ data: {
      documentId, revision, name: file.name,
      contentType: file.type || "application/octet-stream", sizeBytes: file.size, checksum,
    } });
    if (!upload.duplicate) {
      if (!upload.signedUploadUrl) throw new Error("Private upload link is unavailable. Keep this file selected and retry.");
      const response = await fetch(upload.signedUploadUrl, {
        method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file,
      });
      if (!response.ok) throw new Error("Private upload did not finish. Keep this file selected and retry.");
    }
    await completeFileUpload({ data: { fileId: upload.file.id } });
  }

  async function saveNewRecordWithAttachment(payload: Record<string, SharedJson>) {
    if(recordFile&&!attachmentAllowedAtStage){setError("Original upload is available only for the record's mapped current or immediately previous project stage. Check the selected project stage first.");return;}
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    let recordForRetry = persistedRecord;
    try {
      let linkedRecord = persistedRecord;
      if (!linkedRecord) {
        createRecordRequestId.current ||= createUuid();
        const result = await write({ data: {
          action: "create_record", payload, requestId: createRecordRequestId.current,
        } }) as { id?: string } | null;
        if (!result?.id) throw new Error("Record save did not return its shared record reference.");
        linkedRecord = { id: result.id, reference: generatedReference, revision:selectedRevision };
        recordForRetry = linkedRecord;
        setPersistedRecord(linkedRecord);
      }

      if(reuseRevisionId){
        if(recordFile)throw new Error('Choose one original: upload a new file or reuse an existing revision.');
        createReuseRequestId.current ||= createUuid();
        await attachReuse({data:{recordId:linkedRecord.id,projectId:values['projectId']!,assetRevisionId:reuseRevisionId,assessment:reuseAssessment,requestId:createReuseRequestId.current}});
      } else if (recordFile && attachmentSpec) {
        let documentId = attachmentDocumentId;
        if (!documentId) {
          createDocumentRequestId.current ||= createUuid();
          const registered = await registerDocument({ data: {
            requestId: createDocumentRequestId.current,
            payload: {
              title: String(payload["title"] || values["title"] || ""),
              documentType: attachmentSpec.documentType,
              scope: String(payload["project_id"] || values["projectId"] || "") ? "internal" : "department",
              departmentId: selectedDepartment,
              ...(String(payload["project_id"] || values["projectId"] || "") ? { projectId: String(payload["project_id"] || values["projectId"] || "") } : {}),
              recordId: linkedRecord.id,
            },
          } });
          documentId = registered.id;
          setAttachmentDocumentId(documentId);
        }
        await uploadRecordAttachment(documentId, recordFile, linkedRecord.revision);
      }

      setNotice(reuseRevisionId?'Record saved with its pinned reusable original for evaluation; no approval or release was recorded.':recordFile
        ? `${linkedRecord.reference} saved with its original file as an internal Draft. It is not approved or released.`
        : "Saved to the shared workspace.");
      setForm(null);
      setRecordFile(null);
      setPersistedRecord(null);
      setAttachmentDocumentId(null);
      createRecordRequestId.current = null;
      createDocumentRequestId.current = null;
      createReuseRequestId.current=null;setReuseRevisionId('');setReuseAssessment('');
      await Promise.all([refreshShared(), common.refetch(), reuseOptions.refetch()]);
    } catch (e) {
      setError(recordForRetry
        ? `Record ${recordForRetry.reference} is saved as a Draft. The file is not complete yet; keep it selected and retry. ${e instanceof Error ? e.message : "Upload failed."}`
        : e instanceof Error ? e.message : "Record save failed. Your input is preserved.");
      void refreshShared();
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  const renderFieldInput = (field: RecordField) => {
    if (field.key === "unitMeasurementRows" || field.key === "fixtureRequirementRows") return <textarea rows={4} className={fieldClass}
      value={values[field.key] || ""} onChange={event=>setValues(previous=>({...previous,[field.key]:event.target.value}))}/>;
    if (field.readOnly) {
      return <input className={fieldClass} value={field.automaticLabel || field.automaticValue || ""} readOnly aria-readonly="true" />;
    }
    if (field.master === "suppliers") {
      const supplierId = values["supplierId"] || values["supplier_id"] || "";
      const linkedSupplier = supplierDirectory.find(supplier => supplier.id === supplierId);
      const legacySupplierValue = [
        values["supplier"],
        values["supplierName"],
        values["supplierCode"],
        values["supplier_code"],
      ].find(value => typeof value === "string" && value.trim() && value !== linkedSupplier?.title);
      return (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
            <SharedSupplierSelect
              options={supplierOptions}
              value={supplierId}
              onChange={(value) => {
                const selected = supplierDirectory.find(supplier => supplier.id === value);
                setValues(previous => ({
                  ...previous,
                  [field.key]: selected?.title || "",
                  supplierId: value,
                  supplier_id: value,
                  supplierName: selected?.title || "",
                  supplierCode: selected?.reference || "",
                }));
              }}
            />
          </div>
          {canAddSupplier && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 h-9 text-xs"
              onClick={() => setInlineSupplierOpen(true)}
            >
              + Add Supplier
            </Button>
          )}
          </div>
          {!supplierId && legacySupplierValue && (
            <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
              Saved supplier text is not linked to a master: {legacySupplierValue}. Choose a supplier above to create the canonical link.
            </p>
          )}
          {supplierId && !linkedSupplier && (
            <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
              The saved supplier ID is not available in the current master list. Choose an available supplier only if this record should be relinked.
            </p>
          )}
        </div>
      );
    }
    if (field.master === "parts") {
      return (
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <SharedMasterSelect label={field.label} options={partOptions} required={!!field.required}
              value={partDirectory.find(part => [part.id, part.reference, part.title, part.mpn || ""].includes(values[field.key] || ""))?.id || values[field.key] || ""}
              onChange={id => { const part = partDirectory.find(item=>item.id===id); setValues(previous=>({...previous,[field.key]:id,partId:id,part_id:id,mpn:part?.mpn || ""})); }}/>
          </div>
          {canAddPart && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 h-9 text-xs"
              onClick={() => setInlinePartOpen(true)}
            >
              + Add Part
            </Button>
          )}
        </div>
      );
    }
    if (field.master === "customers") {
      const customerId = values["customerId"] || values["customer_id"] || "";
      const linkedCustomer = customerDirectory.find(customer => customer.id === customerId);
      const legacyCustomerValue = [
        values["customer"],
        values["customerName"],
        values["customerCode"],
        values["customer_code"],
      ].find(value => typeof value === "string" && value.trim() && value !== linkedCustomer?.title);
      const options = customerDirectory
        .filter(customer => isSelectableMasterStatus(customer.status))
        .map(customer => ({ value: customer.id, label: `${customer.reference} · ${customer.title}` }));
      return (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SharedMasterSelect
                label={field.label}
                options={options}
                required={!!field.required}
                value={customerId}
                onChange={id => {
                  const selected = customerDirectory.find(customer => customer.id === id);
                  setValues(previous => ({
                    ...previous,
                    [field.key]: selected?.title || "",
                    customerId: id,
                    customer_id: id,
                    customerName: selected?.title || "",
                    customerCode: selected?.reference || "",
                  }));
                }}
              />
            </div>
            {canAddCustomer && (
              <Button type="button" variant="outline" size="sm" className="shrink-0 h-9 text-xs" onClick={() => setInlineCustomerOpen(true)}>
                + Add Customer
              </Button>
            )}
          </div>
          {!customerId && legacyCustomerValue && (
            <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
              Saved customer text is not linked to a master: {legacyCustomerValue}. Choose a customer above to create the canonical link.
            </p>
          )}
          {customerId && !linkedCustomer && (
            <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
              The saved customer ID is not available in the current master list. Choose an available customer only if this record should be relinked.
            </p>
          )}
        </div>
      );
    }
    if (field.master) {
      if(field.master === 'locations') {
        const locations=sharedMasterOptions(data.records,['Location','Facility']);
        return locations.length ? <SharedMasterSelect label={field.label} options={locations} required={!!field.required} value={values[field.key]||''} onChange={value=>setValues(previous=>({...previous,[field.key]:value}))}/> : <input aria-label={field.label} className={fieldClass} required={!!field.required} placeholder="Record work location" value={values[field.key]||''} onChange={e=>setValues(previous=>({...previous,[field.key]:e.target.value}))}/>;
      }
      const options = field.master === "people"
        ? [...data.members].sort((a,b)=>(a.display_name || a.id).localeCompare(b.display_name || b.id)).map(m=>({value:m.id,label:`${m.display_name || m.id}${m.department_id ? ` · ${data.departments.find(department=>department.id===m.department_id)?.code || "Department"}` : ""}`}))
        : field.master === "projects"
            ? sharedMasterOptions(data.records, ["Project"])
            : field.master === "products"
              ? productOptions
              : sharedMasterOptions(data.records, field.master === "routes" ? ["Production route", "Route"] : ["Controlled document"]);
      const selectedValue = field.master === "products"
        ? values["productId"] || values["product_id"] || productDirectory.find(product => [product.id, product.reference, product.title].includes(values[field.key] || ""))?.id || ""
        : values[field.key] || "";
      return <div className="space-y-1"><div className="flex items-center gap-2"><div className="min-w-0 flex-1"><SharedMasterSelect label={field.label} options={options} required={!!field.required} value={selectedValue}
        onChange={id=>setValues(previous=>({...previous,[field.key]:id,...(field.master==="products" ? {productId:id} : field.master==="projects" ? {projectId:id,projectCode:data.records.find(record=>record.id===id)?.reference || ""} : {})}))}/></div></div>{field.master === "people" && <p className="text-[11px] text-muted-foreground">Search across all available employees. No owner is assigned until you choose one.</p>}</div>;
    }
    if (field.options) {
      return (
        <select
          className={fieldClass}
          required={field.required}
          value={values[field.key] || ""}
          onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
        >
          <option value="">Choose…</option>
          {field.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        className={fieldClass}
        type={field.kind === "date" ? "date" : "text"}
        required={field.required}
        value={values[field.key] || ""}
        onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
      />
    );
  };

  const generatedReference = generatedReferenceBase ? referenceAtRevision(generatedReferenceBase, selectedRevision) : "";
  const source = data.records.filter(
    (r) =>
      !selectedDepartment || r.department_id === selectedDepartment || r.record_type === "Project",
  );
  const byId = new Map((common.error ? [] : common.data?.records || []).map((r) => [r.id, r]));
  const status = (value: string): TaskRecord["status"] =>
    (({
      draft: "Draft",
      open: "Open",
      "in progress": "Open",
      "in review": "In review",
      approved: "Approved",
      released: "Released",
      complete: "Released",
      completed: "Released",
      archived: "Archived",
    })[value.toLowerCase()] || "Open") as TaskRecord["status"];
  const projectRows: TaskRecord[] = source
    .filter((r) => r.record_type === "Project" && isSelectableMasterStatus(r.status))
    .map((r) => ({
      id: r.id,
      reference: r.reference,
      title: r.title,
      type: r.record_type,
      status: status(r.status),
      priority: "Normal",
      area: (data.departments.find((d)=>d.id===r.department_id)?.code || actor.department_code || "home").toLowerCase(),
      createdAt: r.updated_at,
      updatedAt: r.updated_at,
      notes: r.notes,
      fields: {
        ...Object.fromEntries(
          Object.entries(r.fields).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        ),
        lifecycleStage: String(r.fields["currentStage"]||r.fields["lifecycleStage"]||r.stage||""),
        completedStages: JSON.stringify(r.fields["completedStages"] || r.fields["completed_stages"] || []),
        omittedStages:JSON.stringify(r.fields['omittedStages']||{}),
        certificationRequired:String(r.fields['certificationRequired']??''),
      },
    }));
  const records: TaskRecord[] = [
    ...source
      .filter((r) => r.record_type !== "Project")
      .map((r) => ({
        id: r.id,
        reference: r.reference,
        title: r.title,
        type: r.record_type,
        status: status(r.status),
        priority: "Normal" as const,
        area: (data.departments.find((d)=>d.id===r.department_id)?.code || actor.department_code || "home").toLowerCase(),
        createdAt: r.updated_at,
        updatedAt: r.updated_at,
        notes: r.notes,
        fields: {
          ...Object.fromEntries(
            Object.entries(r.fields).filter(
              (entry): entry is [string, string] => typeof entry[1] === "string",
            ),
          ),
          projectId: byId.get(r.id)?.fields["projectId"] || "",
        },
      })),
    ...data.tasks
      .filter(
        (t) =>
          (!selectedDepartment || t.department_id === selectedDepartment) &&
          (actor.role !== "member" || t.assignee_id === actor.membership_id),
      )
      .map((t) => ({
        id: t.id,
        reference: `TASK-${t.id.slice(0, 8)}`,
        title: t.title,
        type: "Task",
        status: status(t.status),
        priority: (["Critical", "High", "Normal", "Low"].includes(t.priority)
          ? t.priority
          : "Normal") as TaskRecord["priority"],
        area: (data.departments.find((d)=>d.id===t.department_id)?.code || actor.department_code || "home").toLowerCase(),
        createdAt: t.created_at || t.updated_at,
        updatedAt: t.updated_at,
        notes: t.description || "",
        ...(() => {
          const date = sharedTaskDueDate(t.due_at, t.created_at || t.updated_at);
          return { fields: {
            projectId: t.record_id || "",
            stageCode: t.stage_code || "",
            assignee: data.members.find((m) => m.id === t.assignee_id)?.display_name || "Unassigned",
            assigneeId: t.assignee_id || "",
            actualSeconds: String(t.actual_seconds ?? 0),
            timerStartedAt: t.timer_started_at || "",
            timerStartedBy: t.timer_started_by || "",
            dueDate: date.dueDate,
            ...(date.warning ? { dueDateWarning: date.warning, storedDueDate: date.storedDueDate } : {}),
            workStatus: t.status === "In Progress" ? "In progress" : "To do",
          } };
        })(),
      })),
  ];
  const team: TeamMember[] = data.members
    .filter((m) => !selectedDepartment || memberHasDepartmentScope(
      data.departments.find(d => d.id === selectedDepartment), configuredRoles, m.id,
    ))
    .map((m) => ({
      id: m.id,
      name: m.display_name || m.id,
      area: (data.departments.find((d)=>d.id===selectedDepartment)?.code || data.departments.find((d)=>d.id===m.department_id)?.code || actor.department_code || "home").toLowerCase(),
      role: m.role,
      score: "Not recorded",
      level: "Not recorded",
      skills: [],
    }));
  const approvals: ApprovalRecord[] = data.approvals.map((a) => ({
    id: a.id,
    title: a.title,
    recordId: a.record_id || "",
    outcome: ({
      pending: "Pending",
      approved: "Approved",
      rejected: "Rejected",
      returned: "Returned",
    }[a.outcome] || "Pending") as ApprovalRecord["outcome"],
    updatedAt: a.updated_at,
    comments: a.decision_notes,
    department: data.departments.find((d) => d.id === a.reviewer_department_id)?.code,
      approverAuthority: data.departments.find((d) => d.id === a.reviewer_department_id)?.code,
    description: a.evidence_revision
      ? `Evidence revision ${a.evidence_revision}`
      : "Evidence not recorded",
  }));
  // The ordinary workspace register is department-filtered. For review detail only,
  // include source rows referenced by approvals visible to this reviewer so cross-department
  // reviewers can inspect provenance without widening the create-approval picker.
  const reviewAuthority = dept?.code || actor.department_code || "";
  const approvalSourceIds = new Set(approvals
    .filter((approval) => actor.role === "admin" || approval.department === reviewAuthority || approval.approverAuthority === reviewAuthority)
    .map((approval) => approval.recordId)
    .filter(Boolean));
  const approvalSourceRecords = data.records
    .filter((record) => approvalSourceIds.has(record.id))
    .map((record) => ({
      id: record.id,
      reference: record.reference,
      title: record.title,
      fields: Object.fromEntries(Object.entries(record.fields).filter((entry): entry is [string, string] => typeof entry[1] === "string")),
    }));
  function openCreate(kind: "create_project" | "create_record", smartUpload = false) {
    setForm(kind);
    setRecordSmartUpload(smartUpload);
    recordSmartUploadPickerPending.current = smartUpload;
    setRecordId("");
    setRecordFile(null);
    setRecordOcrRequested(false);
    setRecordOcrText(""); setRecordOcrProgress(""); setRecordOcrError(""); setRecordOcrPairs([]); setRecordOcrTargets({});
    setReuseRevisionId('');setReuseAssessment('');createReuseRequestId.current=null;
    setPersistedRecord(null);
    setAttachmentDocumentId(null);
    createRecordRequestId.current = null;
    createDocumentRequestId.current = null;
    const scopedProject=data.records.find((p)=>p.record_type==='Project'&&[p.id,p.reference].includes(scope));
    const scopedBaseline=readLifecycleBaseline(String(scopedProject?.fields['lifecycleBaseline']||''));
    const scopedCandidates=[scopedProject?.fields['currentStage'],scopedProject?.fields['lifecycleStage'],scopedProject?.stage].map(v=>typeof v==='string'?v:'').filter(Boolean);
    const scopedCode=scopedCandidates.find(code=>scopedBaseline?.stages.some(s=>s.code===code));
    const scopedStage=scopedBaseline?.stages.find(s=>s.code===scopedCode);
    const scopedSpec=recordFormSpec(dept?.code||actor.department_code||'',scopedBaseline?.stages.filter(s=>s.department===dept?.code).flatMap(s=>s.exitTypes));
    const defaultRecordType=kind==='create_record'
      ? scopedStage?.exitTypes.find(type=>scopedSpec?.types.includes(type))||spec?.types[0]||''
      : spec?.types[0]||'';
    const defaultProjectMode=projectLinkModeForRecordType(dept?.code || actor.department_code || '',defaultRecordType,scopedBaseline?.stages||[]);
    setValues({
      revision: "01",
      projectId: defaultProjectMode!=="none" ? scopedProject?.id || "" : "",
      record_type: defaultRecordType,
      ...(kind==='create_record'&&scopedStage?{title:`${scopedProject?.title||scopedProject?.reference} · ${scopedStage.name} · Draft`}:{}),
      procurementTrack: procurementTrack(defaultRecordType) || "",
    });
    setError("");
  }
  useEffect(() => {
    if (!smartRecordUploadRequested) return;
    if (adminAllDepartments ? !canCreateInAnyDepartment : !canCreateRecords) {
      setError("This role does not have Create records permission in the selected department.");
      onSmartRecordUploadRequestHandled?.();
      return;
    }
    if (!selectedDepartment) {
      setError("Choose a department before starting Record Smart Upload.");
      onSmartRecordUploadRequestHandled?.();
      return;
    }
    openCreate("create_record", true);
    onSmartRecordUploadRequestHandled?.();
  }, [smartRecordUploadRequested, adminAllDepartments, canCreateInAnyDepartment, canCreateRecords, selectedDepartment, onSmartRecordUploadRequestHandled]);
  function openRecord(id: string) {
    const r = data.records.find((r) => r.id === id);
    if (!r) {
      setError("This record is unavailable in your current access. Refresh the workspace and try again.");
      return;
    }
    if (r.record_type === "Project") {
      setScope(r.reference);
      return;
    }
    const recordFields = Object.fromEntries(
      Object.entries(r.fields).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
    const resolvedFields = resolveSharedMasterFields(recordFields, data);
    setRecordId(r.id);
    setValues({
      ...resolvedFields,
      notes: r.notes,
    });
    setError("");
    setForm("update_record");
  }
  async function updateTask(id: string, patch: Partial<TaskRecord>): Promise<boolean> {
    const task = data.tasks.find((t) => t.id === id);
    if (!task) return false;
    if (patch.status === "Cancelled") {
      const reason = patch.notes || patch.fields?.["cancellation_reason"] || patch.fields?.["reason"];
      if (!reason || String(reason).trim().length < 5) {
        setError("A substantive cancellation reason (minimum 5 characters) is required to cancel a task.");
        return false;
      }
      return save("cancel_task", {
        id,
        reason: String(reason).trim(),
        expected_updated_at: task.updated_at,
      });
    }
    const targetStatus =
      patch.status === "Released" || patch.status === "Approved"
        ? "Complete"
        : patch.status === "In review"
          ? "In review"
          : patch.fields?.["workStatus"] === "In progress"
            ? "In Progress"
            : patch.status === "Open"
              ? "Open"
              : task.status;
    const payload: Record<string, SharedJson> = {
      id,
      status: targetStatus,
      expected_updated_at: task.updated_at,
    };
    if (patch.fields?.["assignee"] !== undefined) {
      if (!hasPermission(task.department_id, "tasks:assign")) {
        setError("This role does not have Assign tasks permission for the task's department.");
        return false;
      }
      const matches = data.members.filter(
        (m) =>
          (m.id === (patch.fields!["assigneeId"] || patch.fields!["assignee"]) || m.display_name === patch.fields!["assignee"]) && memberHasDepartmentScope(
            data.departments.find(d => d.id === task.department_id), configuredRoles, m.id,
          ),
      );
      if (matches.length !== 1) {
        setError("Choose one verified department member.");
        return false;
      }
      payload["assignee_id"] = matches[0]!.id;
    }
    if (patch.fields?.["dueDate"] !== undefined) {
      if (actor.role !== "department_lead" && actor.role !== "admin") {
        setError("Only a department lead or admin can set a review due date.");
        return false;
      }
      const date = String(patch.fields["dueDate"] || "").trim();
      payload["due_at"] = date ? new Date(`${date}T17:00:00+05:30`).toISOString() : null;
    }
    return save("update_task", payload);
  }
  async function decide(id: string, outcome: string, notes?: string) {
    const approval = data.approvals.find((a) => a.id === id);
    return approval
      ? save("decide_approval", {
          id,
          outcome,
          notes: notes || "",
          expected_updated_at: approval.updated_at,
        })
      : false;
  }
  if (advanced)
    return (
      <section className="space-y-3">
        <Button variant="outline" onClick={() => setAdvanced(null)}>
          {view === "summary" ? "Back to department dashboard" : "Back to project workspace"}
        </Button>
        <SharedTestWorkspace
          membership={membership}
          initialTab={advanced}
          darkMode={darkMode}
          onLogout={onLogout}
        />
      </section>
    );
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded border border-primary/30 bg-primary/10 px-2 py-1 text-xs">
          TEST · {actor.display_name}
        </span>
        {adminAllDepartments && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Department focus
            <select aria-label="Department workspace" className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={selectedDepartment} onChange={event => setDepartment(event.target.value)}>
              <option value="">All departments</option>
              {data.departments.map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
            </select>
          </label>
        )}
        {actor.role !== "admin" && workspaceDepartments.length > 1 && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Department workspace
            <select aria-label="Department workspace" className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground" value={selectedDepartment} onChange={event => setDepartment(event.target.value)}>
              {workspaceDepartments.map(item => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
            </select>
          </label>
        )}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenVault ? onOpenVault() : setAdvanced("Documents")}>
            Document files
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-emerald-600">
          {notice}
        </p>
      )}
      {reuseOpen && <SharedLifecycleWorkspace scopeKey={membership.membershipId} mode="assets" onClose={()=>setReuseOpen(false)}/>}
      {busy && <p className="text-xs">Saving…</p>}
      {view === "approvals" ? (
        <ApprovalsFullPageView
          approvals={approvals}
          projects={projectRows}
          departments={data.departments.map(department=>({id:department.id,code:department.code,name:department.name}))}
          records={records}
          approvalSourceRecords={approvalSourceRecords}
          currentUser={actor.display_name}
          userRole={actor.role === "member" ? "Employee" : "Lead"}
          persona={{
            id: actor.membership_id,
            label: actor.display_name,
            person: actor.display_name,
            departmentId: dept?.code.toLowerCase() as AreaId | undefined,
            kind: actor.role === "admin" ? "admin" : actor.role === "member" ? "member" : "lead",
          }}
          onApprove={(id, notes) => decide(id, "approved", notes)}
          onReject={(id, reason) => decide(id, "rejected", reason)}
          onReturn={(id, reason) => decide(id, "returned", reason)}
        />
      ) : (
        <DepartmentProjectWorkspace onOpenAssetCatalog={()=>setReuseOpen(true)}
          sharedTestMembership={membership}
          dashboardAudience={actor.role === "member" ? "member" : actor.role === "admin" ? "admin" : "lead"}
          dashboardAssignee={actor.display_name}
          dashboardMemberId={actor.membership_id}
          onToggleTaskTimer={(taskId, action) => void toggleTaskTimer(taskId, action)}
          salesPipelineView={(dept?.code || actor.department_code)==="SAL" ? <SharedSalesPipeline snapshot={{...data,records:data.records.filter(r=>!["Enquiry","Opportunity"].includes(r.record_type)||scope==="all"||records.some(row=>row.id===r.id&&[scope,projectRows.find(p=>p.id===scope||p.reference===scope)?.id,projectRows.find(p=>p.id===scope||p.reference===scope)?.reference].includes(row.fields["projectId"])))}} onRefresh={async()=>{await Promise.all([refreshShared(),common.refetch()]);}} onOpenInputs={onOpenInputs}/> : undefined}
          departmentCode={dept?.code || (adminAllDepartments ? "ALL" : actor.department_code || "ALL")}
          departmentName={dept?.name || (adminAllDepartments ? "All departments" : actor.department_name || "Projects")}
          lead={
            data.members.find((m) => m.id === dept?.lead_member_id)?.display_name || "Not recorded"
          }
          records={records}
          projects={projectRows}
          documents={data.documents
            .filter((d) => !selectedDepartment || d.department_id === selectedDepartment)
            .map((d) => ({
              id: d.id,
              title: d.title,
              type: d.document_type,
              revision:reuseOptions.data?.files.filter(f=>f.documentId===d.id).map(f=>f.revision).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).at(-1),
              lifecycle:reuseOptions.isPending || reuseOptions.isFetching
                ? 'Checking original · Draft'
                : reuseOptions.error
                  ? 'Original status unavailable · Draft'
                  : reuseOptions.data?.files.some(f=>f.documentId===d.id)
                    ? 'Original available · Draft'
                    : 'No original uploaded · Draft',
              linkedRecordRefs: d.record_id ? [d.record_id] : [],
            }))}
          approvals={approvals}
          approvalCurrentUser={actor.display_name}
          approvalUserRole={actor.role === "member" ? "Employee" : "Lead"}
          approvalPersona={{
            id: actor.membership_id,
            label: actor.display_name,
            person: actor.display_name,
            departmentId: dept?.code.toLowerCase() as AreaId | undefined,
            kind: actor.role === "admin" ? "admin" : actor.role === "member" ? "member" : "lead",
          }}
          onApproveApproval={(id, notes) => decide(id, "approved", notes)}
          onRejectApproval={(id, reason) => decide(id, "rejected", reason)}
          onReturnApproval={(id, reason) => decide(id, "returned", reason)}
          team={team}
          stageTaskAssignees={(id) => {
            const task = data.tasks.find((entry) => entry.id === id);
            if (!task || !["admin", "department_lead"].includes(actor.role) || !hasPermission(task.department_id, "tasks:assign")) return undefined;
            const department = data.departments.find((entry) => entry.id === task.department_id);
            return team.filter((member) => member.id && memberHasDepartmentScope(department, configuredRoles, member.id));
          }}
          projectScope={scope}
          recordTypeFilter={recordTypeFilter}
          onClearRecordTypeFilter={onClearRecordTypeFilter}
          onOpenInputs={onOpenInputs}
          onOpenAnalysis={onOpenAnalysis}
          onProjectChange={setScope}
          initialTab={
            view === "assignee" || view === "queue"
              ? "tasks"
              : view === "summary"
                ? "dashboard"
              : view === "sales_pipeline"
                ? "sales-pipeline"
              : view === "records"
                ? "records"
                : view === "deliverables"
                  ? "deliverables"
                  : undefined
          }
          onCreateRecord={() => adminAllDepartments
            ? canCreateInAnyDepartment ? openCreate("create_record") : setError("This role does not have Create records permission in any department.")
            : !selectedDepartment
              ? setError("Choose a department focus before creating a department record.")
            : canCreateRecords
              ? openCreate("create_record")
              : setError("This role does not have Create records permission for the selected department.")}
          onSmartUploadRecord={() => adminAllDepartments
            ? canCreateInAnyDepartment ? onOpenSmartUpload?.() : setError("This role does not have Create records permission in any department.")
            : !selectedDepartment
              ? setError("Choose a department focus before creating a department record.")
            : canCreateRecords
              ? onOpenSmartUpload?.()
              : setError("This role does not have Create records permission for the selected department.")}
          canCreateRecord={adminAllDepartments ? canCreateInAnyDepartment : canCreateRecords}
          canCreateTask={canAssignTasks}
          onCreateDeliverable={() => onOpenVault ? onOpenVault(undefined,projectRows.find(p=>p.id===scope||p.reference===scope)?.id) : setAdvanced("Documents")}
          onCreateProject={undefined}
          onOpenRecord={openRecord}
          onOpenTask={setSelectedTask}
          onOpenTasks={onOpenTasks}
          onOpenApprovals={() => onOpenApprovals ? onOpenApprovals() : setAdvanced('Approvals')}
          onOpenDocument={id => onOpenVault ? onOpenVault(id,projectRows.find(p=>p.id===scope||p.reference===scope)?.id) : setAdvanced("Documents")}
          onUpdateTask={(id, patch) => updateTask(id, patch)}
          onRequestStageReview={canRequestReview ? async (projectId, stageCode, notes) => {
            const project = data.records.find(record => record.id === projectId);
            if (!project) return false;
            return await save("request_stage_completion", { project_id: projectId, stage_code: stageCode, notes: notes || "", expected_updated_at: project.updated_at });
          } : undefined}
          onAdvanceStage={canDecideGate ? async (projectId, targetStage, notes) => {
            const project = data.records.find(record => record.id === projectId);
            if (!project) return false;
            return await save("advance_stage", {
              project_id: projectId,
              target_stage: targetStage,
              expected_updated_at: project.updated_at,
              notes: notes || "",
            });
          } : undefined}
          onCreateTask={async (task) => {
            if (!selectedDepartment) {
              setError("Choose a department focus before creating or assigning a department task.");
              return false;
            }
            if (!canAssignTasks) {
              setError("This role does not have Assign tasks permission for the selected department.");
              return false;
            }
            const project = projectRows.find((p) => [p.id, p.reference].includes(task.projectId));
            if (!project) {
              setError("Select a saved project first.");
              return false;
            }
            const matches = data.members.filter(
              (m) =>
                (m.id === task.assignee || m.display_name === task.assignee) &&
                (!selectedDepartment || memberHasDepartmentScope(
                  data.departments.find((department) => department.id === selectedDepartment),
                  configuredRoles,
                  m.id,
                )),
            );
            if (task.assignee && matches.length !== 1) {
              setError("Choose one verified member.");
              return false;
            }
            const stageCode=String(task.stageCode || project.fields["currentStage"]||project.fields["lifecycleStage"]||project.fields["stage"]||"");
            if (!stageCode) {
              setError("Choose a project with a canonical current stage before adding a department task.");
              return false;
            }
            return save("create_custom_task", {
              project_id: project.id,
              department_id: selectedDepartment,
              stage_code: stageCode,
              title: task.title,
              priority: task.priority,
              assignee_id: matches[0]?.id || actor.membership_id,
              due_at: task.dueDate
                ? new Date(`${task.dueDate}T17:00:00+05:30`).toISOString()
                : null,
            });
          }}
        />
      )}
      <Dialog open={selectedTask !== null} onOpenChange={(open) => { if (!open) setSelectedTask(null); }}>
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedTask?.title || "Task details"}</DialogTitle>
            <DialogDescription>Shared TEST task · {selectedTask?.reference || ""}</DialogDescription>
          </DialogHeader>
          {selectedTask && (() => {
            const related = data.records.find((record) => record.id === selectedTask.fields["projectId"]);
            const timerTask = data.tasks.find((task) => task.id === selectedTask.id);
            return <div className="space-y-4 text-sm">
              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3">
                <div><dt className="text-xs text-muted-foreground">Department</dt><dd>{data.departments.find((item) => item.code.toLowerCase() === selectedTask.area)?.name || selectedTask.area.toUpperCase()}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Status</dt><dd>{selectedTask.status}</dd></div>
                {actor.role !== "member" && <div><dt className="text-xs text-muted-foreground">Assigned to</dt><dd>{selectedTask.fields["assignee"] || "Unassigned"}</dd></div>}
                <div><dt className="text-xs text-muted-foreground">Lifecycle stage</dt><dd>{selectedTask.fields["stageCode"] || "Not recorded"}</dd></div>
                <div className="col-span-2"><dt className="text-xs text-muted-foreground">Review due</dt><dd>{selectedTask.fields["dueDateWarning"] ? <span className="text-amber-700 dark:text-amber-300">{selectedTask.fields["dueDateWarning"]}</span> : selectedTask.fields["dueDate"] || "Not set"}</dd></div>
              </dl>
              {selectedTask.notes && <div><h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Task instructions</h3><p className="whitespace-pre-wrap">{selectedTask.notes}</p></div>}
              {actor.role === "member" && timerTask?.assignee_id === actor.membership_id && <TaskWorkTimer task={timerTask} memberId={actor.membership_id} onToggle={(id, action) => void toggleTaskTimer(id, action)} />}
              {related ? <p className="rounded-lg bg-muted p-3 text-xs">Related record: <strong>{related.reference} · {related.title}</strong></p> : <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">Related record details are limited to their owning department. This task shows only the information assigned to your department.</p>}
            </div>;
          })()}
        </DialogContent>
      </Dialog>
      <Dialog
        open={form !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setForm(null);
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-3xl max-h-[85vh] overflow-x-hidden overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {form === "update_record"
                ? "Edit original record"
                : form === "create_project"
                  ? "New project"
                  : recordSmartUpload ? "Create record from file" : "New record"}
            </DialogTitle>
            <DialogDescription>
              Saved using your authenticated identity. Formal approvals use their original workflow.
            </DialogDescription>
          </DialogHeader>
          <form
            className="min-w-0 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!form) return;
              let evidenceBinding: Record<string,string> = {};
              if (creatingDispatch || editingDispatch || usesTestSpec || pinsMeasurementBaseline || pinsFixtureBaseline) {
                if (awaitingEvidenceBaseline) return;
                if (evidenceInputs.isError) {
                  setError("Could not load the approved requirements baseline. Try again.");
                  return;
                }
                if (!evidenceBaseline) {
                  setError("An approved requirements baseline is required for this record.");
                  return;
                }
                if (form === "update_record" && originalRecord?.fields["requirementSheetId"] &&
                  (originalRecord.fields["requirementSheetId"] !== evidenceBaseline.id || originalRecord.fields["requirementVersion"] !== String(evidenceBaseline.version))) {
                  setError("This record references an older requirements baseline. Create a new record for the current approved baseline.");
                  return;
                }
                evidenceBinding = {
                  requirementSheetId:evidenceBaseline.id, requirementVersion:String(evidenceBaseline.version),
                };
                if (usesTestSpec) {
                  const testId = values["testId"]?.trim() ?? "";
                  const minimum = values["minimumTolerance"]?.trim() ?? "", maximum = values["maximumTolerance"]?.trim() ?? "";
                  if (!testRequirement || catalogue.isFetching || catalogue.isError || !/^[\w.-]+$/.test(testId)) {
                    setError("Choose a locked test requirement and enter a test ID using letters, numbers, hyphens, underscores or dots.");
                    return;
                  }
                  if ((minimum || maximum) && (!testRequirement.unit || ![minimum,maximum].every(value=>/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) && Number.isFinite(Number(value))) || Number(minimum) > Number(maximum))) {
                    setError("Enter both tolerance limits in the locked unit, with minimum no higher than maximum, or leave both blank.");
                    return;
                  }
                  Object.assign(evidenceBinding,{masterId:testRequirement.id,testId,toleranceUnit:testRequirement.unit,minimumTolerance:minimum,maximumTolerance:maximum});
                } else if (creatingDispatch || editingDispatch) {
                  if (!dispatchRun) {
                    setError("Choose an approved passing unit run.");
                    return;
                  }
                  Object.assign(evidenceBinding,{finalTestRun:dispatchRun.id,finalTestRunRevision:String(dispatchRun.fields["revision"]),
                    serialNumber:String(dispatchRun.fields["serialNumber"]),pcbSerialNumber:String(dispatchRun.fields["pcbSerialNumber"])});
                }
              }
              if (form === "update_record") {
                const original = data.records.find((r) => r.id === recordId);
                if (!original) return;
                const fields: Record<string,string> = {...values, revision:selectedRevision}; const notes = fields["notes"]; delete fields["notes"];
                void save("update_record", {
                  record_id: recordId,
                  expected_updated_at: original.updated_at,
                  fields: { ...original.fields, ...fields, ...evidenceBinding },
                  notes: notes || "",
                });
              } else if (form === "create_record") {
                if (!selectedDepartment || !hasPermission(selectedDepartment, "records:create")) {
                  setError("Select a department where you have Create records permission.");
                  return;
                }
                let fields: Record<string, string>;
                try {
                  if (!spec) throw new Error("No record types configured for this department.");
                  fields = recordFieldValues(spec, values["record_type"] || "", {
                    ...values,
                    revision: selectedRevision,
                    ...(procurementTrack(values["record_type"] || "") ? { procurementTrack: procurementTrack(values["record_type"] || "")! } : {}),
                  });
                } catch (error) {
                  setError(error instanceof Error ? error.message : "Invalid record fields.");
                  return;
                }
                void saveNewRecordWithAttachment({
                  title: values["title"] || "",
                  reference: generatedReference,
                  project_id: values["projectId"] || null,
                  department_id: selectedDepartment,
                  record_type: values["record_type"] || "",
                  fields: { ...fields, ...evidenceBinding },
                  currentStage:hardwareStageForRecordType(values["record_type"]||"")?.code||attachmentStageCode,
                  lifecycleStage:hardwareStageForRecordType(values["record_type"]||"")?.code||attachmentStageCode,
                  companyPhase:configuredRecordStages.find(stage=>stage.code===(hardwareStageForRecordType(values["record_type"]||"")?.code||attachmentStageCode))?.phase||"",
                  notes: values["notes"] || "",
                });
              } else {
                const fields = {};
                void save(form, {
                  title: values["title"] || "",
                  reference: values["reference"] || "",
                  project_id: values["projectId"] || null,
                  department_id: selectedDepartment,
                  record_type: values["record_type"] || "",
                  fields,
                  notes: values["notes"] || "",
                });
              }
            }}
          >
            {form !== "update_record" && (
              <>
                {form === "create_record" && adminAllDepartments && (
                  <label className="grid gap-1 text-xs">
                    Department
                    <select aria-label="Record department" className={fieldClass} required disabled={Boolean(persistedRecord)} value={selectedDepartment} onChange={(event) => {
                      setDepartment(event.target.value);
                      setValues((previous) => ({ ...previous, title: "", record_type: "", projectId: "", procurementTrack: "" }));
                    }}>
                      <option value="">Choose department…</option>
                      {data.departments.filter((item) => hasPermission(item.id, "records:create")).map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
                    </select>
                  </label>
                )}
                {["title", "reference"].map((key) => (
                  <label key={key} className="grid gap-1 text-xs">
                    {key === "reference" ? (form === "create_record" ? "Record reference · generated automatically" : "Project code") : "Title"}
                    <input
                      className={fieldClass}
                      required
                      disabled={Boolean(persistedRecord)}
                      value={key === "reference" && form === "create_record" ? generatedReference : values[key] || ""}
                      readOnly={key === "reference" && form === "create_record"}
                      placeholder={key === "reference" && form === "create_record" ? "Select project and record type" : undefined}
                      onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                    />
                  </label>
                ))}
                {form === "create_record" && (
                  <>
                    <fieldset className="grid gap-1.5 text-xs sm:col-span-2">
                      <legend className="mb-1">Record type · choose an applicable type for {dept?.name || "this department"}</legend>
                      <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-md border border-border/80 bg-muted/20 p-2" aria-label="Available record types">
                        {(spec?.types || []).map(type => {const m=type.match(/^Stage evidence · ((?:G\d|HW|FW|SW)_\d+)$/);const bound=m?configuredRecordStages.find(s=>s.code===m[1]):undefined;const selected=values["record_type"]===type;return <button key={type} type="button" aria-pressed={selected} disabled={Boolean(persistedRecord)} className={`min-h-8 rounded-md border px-2.5 py-1 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 ${selected?"border-primary bg-primary text-primary-foreground":"border-border bg-background hover:bg-accent"}`} onClick={() => { if (!recordSmartUpload) setRecordFile(null); const nextType=type; const nextMode=projectLinkModeForRecordType(dept?.code || actor.department_code || '',nextType,configuredRecordStages); setValues(previous=>({...previous,title:values["title"] || "",reference:values["reference"] || "",projectId:nextMode==="none"?"":previous["projectId"]||"",revision:values["revision"]||"01",notes:values["notes"]||"",record_type:nextType,procurementTrack:procurementTrack(nextType)||""})); }}>{bound?`${bound.code} · ${bound.name}`:type}</button>})}
                      </div>
                    </fieldset>
                    {projectApplies && <label className="grid gap-1 text-xs">
                      Project · {projectRequired ? "required" : "optional"} ({projectRows.length} available)
                      <SharedMasterSelect label="Project" required={projectRequired} disabled={Boolean(persistedRecord)} options={projectRows.map(p=>({value:p.id,label:`${p.reference} · ${p.title}`}))} value={values["projectId"] || ""} onChange={id=>{
                        const project=data.records.find(r=>r.id===id);
                        const baseline=readLifecycleBaseline(String(project?.fields['lifecycleBaseline']||''));
                        const candidates=[project?.fields['currentStage'],project?.fields['lifecycleStage'],project?.stage].map(v=>typeof v==='string'?v:'').filter(Boolean);
                        const current=candidates.find(code=>baseline?.stages.some(s=>s.code===code));
                        const stageDef=baseline?.stages.find(s=>s.code===current);
                        const nextSpec=recordFormSpec(dept?.code||actor.department_code||'',baseline?.stages.filter(s=>s.department===dept?.code).flatMap(s=>s.exitTypes));
                        const desired=stageDef?.exitTypes.find(type=>nextSpec?.types.includes(type))||'';
                        setValues(previous=>({...previous,projectId:id,
                          ...(previous["record_type"] === "Dispatch sign-off"
                            ? {finalTestRun:""}
                            : previous["record_type"] === "Test specification" ? {masterId:""}
                            : {...(desired?{record_type:desired}:{}),...(!previous["title"]&&stageDef?{title:`${project?.title||project?.reference} · ${stageDef.name} · Draft`}:{})})}));
                      }}/>
                    </label>}
                    {projectApplies && values["projectId"]&&<section aria-label="Automatic project phase and stage" className="rounded-md border bg-muted/20 p-2 text-xs sm:col-span-2"><p className="font-medium">Project phase and record stage · automatic</p><p>{projectPhase?`${projectPhase[0]} · ${projectPhase[1]}`:projectStage?.phaseTitle||"Canonical phase not recorded"}</p><p>{projectStage?`${projectStage.stageCode} · ${projectStage.name}`:projectStoredStageLabel?`Legacy stage label: ${projectStoredStageLabel} · canonical stage code not recorded`:"No current lifecycle stage is recorded for this project."}</p>{!projectStage&&projectStoredStageLabel&&<p className="text-muted-foreground">Stage-bound upload stays locked until this legacy label is reconciled to a canonical stage; no phase is guessed.</p>}{mappedAttachment&&projectStage&&<p className="text-muted-foreground">This record’s original is mapped to {mappedAttachment.stageCode}; upload is enabled only at that stage or its immediate predecessor.</p>}</section>}
                    {spec && recordFields(spec, values["record_type"] || "").filter(field => !["projectId","dispatchRestorationRows"].includes(field.key)).filter(field => field.key !== "procurementTrack" || !procurementTrack(values["record_type"] || "")).map(field => (
                      <label key={field.key} className="grid gap-1 text-xs">{field.label}
                        {renderFieldInput(field)}
                      </label>
                    ))}
                    {attachmentSpec && (
                      <div className="grid gap-2 text-xs"><label className="grid gap-1 text-xs">
                        {attachmentSpec.label} · {recordSmartUpload ? "required source file" : "optional, attached to this record"}
                        <input
                          className={fieldClass}
                          aria-label={attachmentSpec.label}
                          ref={recordFileInput}
                          type="file"
                          accept={recordSmartUpload ? `${attachmentSpec.accept},.pdf,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,.heic,.heif,.txt,.csv,.tsv,.json,.docx,.xlsx,.xlsm,.doc,.xls,.zip,.step,.stp,.stl,.3mf,.dxf,.bin,.hex,.elf,.sch,.dsn` : attachmentSpec.accept}
                          disabled={busy || Boolean(attachmentDocumentId) || Boolean(persistedRecord) || !attachmentAllowedAtStage}
                          onChange={event => {setRecordFile(event.target.files?.[0] || null);setRecordOcrRequested(false);setReuseRevisionId('');}}
                        />
                        {recordFile && <span className="text-muted-foreground">Selected: {recordFile.name} · {(recordFile.size / 1024).toFixed(1)} KB</span>}
                        {recordSmartUpload && <span className="text-muted-foreground">PDF and common images use local OCR; TXT, CSV, TSV, JSON, DOCX, and XLSX are read locally. Older DOC/XLS files can be attached for manual entry.</span>}
                        <span className="text-muted-foreground">{attachmentAllowedAtStage?`Save creates the Draft record and privately links this source file to it. A file does not advance the project or count as approval or release.`:!projectStageCode?"Upload is locked because the selected project has no canonical current-stage code. You can still save the draft record now.":`Upload is locked until the project reaches ${attachmentSpec.stageCode} (or the immediately following stage). Current project stage: ${projectStageCode}.`}</span>
                      </label><div className="grid gap-1"><SharedMasterSelect label="Reuse an existing original revision" value={reuseRevisionId} disabled={busy||Boolean(persistedRecord)||!values['projectId']||!attachmentAllowedAtStage} options={[{value:"",label:"Upload a new file / no reuse"},...(reuseOptions.data?.assets ?? []).map(asset=>({value:asset.id,label:`${String(asset.definition['title'])} · r${String(asset.definition['revision'])} · ${String(asset.definition['status'])}`}))]} onChange={value=>{setReuseRevisionId(value);setRecordFile(null);}} /></div>{reuseOptions.error&&<p role="alert">Reusable revisions could not be loaded. {attachmentAllowedAtStage?"You can still upload a new original file.":"New uploads remain locked until the selected project’s phase and stage allow this record."}</p>}{reuseRevisionId&&<label className="grid gap-1">Intended use / compatibility<textarea aria-label="Record reuse compatibility" className={fieldClass} required minLength={5} disabled={Boolean(persistedRecord)} value={reuseAssessment} onChange={e=>setReuseAssessment(e.target.value)}/><span>Links the exact original revision for evaluation. Stock and source files remain unchanged.</span></label>}</div>
                    )}
                    {recordSmartUpload && recordFile && <section className="grid gap-3 rounded-md border border-border/70 bg-muted/20 p-3 text-xs lg:grid-cols-2" aria-label="OCR field review">
                      <div className="grid content-start gap-2">
                        <p className="font-medium">Extract and map · local review</p>
                        <p>Extraction starts only when requested. Review each value and mapping before applying it. Project links must still be selected from the authorized project list.</p>
                        {!recordOcrRequested && <Button type="button" variant="outline" disabled={busy} onClick={() => setRecordOcrRequested(true)}>Extract fields from file</Button>}
                        {recordOcrProgress && <p role="status">{recordOcrProgress}</p>}
                        {recordOcrError && <p role="status" className="text-amber-700">{recordOcrError}</p>}
                        {recordOcrPairs.length > 0 && <>
                          <div className="grid max-h-64 gap-2 overflow-auto">
                            {recordOcrPairs.slice(0, 30).map(pair => <div key={pair.id} className="grid gap-1 rounded border border-border bg-background p-2 sm:grid-cols-[1fr_12rem]">
                              <label className="grid gap-1"><span className="font-medium">{pair.label}</span><input className={fieldClass} aria-label={`OCR value ${pair.label}`} value={pair.value} readOnly /></label>
                              <label className="grid gap-1"><span>Map to field</span><select className={fieldClass} aria-label={`Map ${pair.label} to a record field`} value={recordOcrTargets[pair.id] || ""} onChange={event => setRecordOcrTargets(previous => ({ ...previous, [pair.id]: event.target.value }))}>
                                <option value="">Do not map</option><option value="__record_title">Record title</option>
                                {spec && recordFields(spec, values["record_type"] || "").filter(field => !field.master && !field.readOnly && !field.options?.length && field.key !== "projectId").map(field => <option key={field.key} value={field.key}>{field.label}</option>)}
                              </select></label>
                            </div>)}
                          </div>
                          <Button type="button" variant="secondary" disabled={!Object.values(recordOcrTargets).some(Boolean) || Boolean(persistedRecord)} onClick={() => setValues(previous => {
                            const next = { ...previous };
                            for (const pair of recordOcrPairs) {
                              const key = recordOcrTargets[pair.id];
                              if (key === "__record_title") next["title"] = pair.value;
                              else if (key) next[key] = pair.value;
                            }
                            return next;
                          })}>Apply mapped values to form</Button>
                        </>}
                        {recordOcrText && <details><summary className="cursor-pointer">Review full recognized text ({recordOcrText.length} characters)</summary><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded bg-background p-2">{recordOcrText.slice(0, 12000)}</pre></details>}
                      </div>
                      <div className="grid content-start gap-2">
                        <p className="font-medium">Source and proposed draft preview</p>
                        <p className="rounded border border-border bg-background px-2 py-1.5"><span className="font-medium">Draft · not saved</span>{values["title"] ? ` · ${values["title"]}` : ` · ${values["record_type"] || "Record"}`}</p>
                        {recordSourcePreviewUrl && recordFile.type === "application/pdf" && <iframe title="Selected source document preview" src={recordSourcePreviewUrl} className="h-72 w-full rounded border border-border bg-background" />}
                        {recordSourcePreviewUrl && recordFile.type.startsWith("image/") && <img alt="Selected source document preview" src={recordSourcePreviewUrl} className="max-h-72 w-full rounded border border-border bg-background object-contain" />}
                        {(!recordFile.type.startsWith("image/") && recordFile.type !== "application/pdf") && <p className="rounded border border-border bg-background p-3">Source selected: {recordFile.name}. Inline preview is unavailable for this file type; the extracted text and proposed draft values remain reviewable.</p>}
                        <dl className="grid gap-1 rounded border border-border bg-background p-2">
                          {Object.entries(values).filter(([key, value]) => key !== "projectId" && value.trim()).slice(0, 8).map(([key, value]) => <div key={key} className="grid grid-cols-[minmax(6rem,0.7fr)_1fr] gap-2"><dt className="truncate text-muted-foreground">{key === "title" ? "Record title" : key}</dt><dd className="break-words">{value}</dd></div>)}
                          {!Object.entries(values).some(([key, value]) => key !== "projectId" && value.trim()) && <p className="text-muted-foreground">Mapped form values will appear here before saving.</p>}
                        </dl>
                      </div>
                    </section>}
                  </>
                )}
              </>
            )}
                    {form === 'update_record'&&originalRecord?.fields['reusedOriginalDocumentId']&&<div className="rounded border border-border p-3 text-xs"><p>Reused original · revision {String(originalRecord.fields['reusedOriginalRevision'])} · evaluation link</p><p>{String(originalRecord.fields['reuseAssessment'])}</p><button type="button" className="underline" onClick={()=>onOpenVault?.(String(originalRecord.fields['reusedOriginalDocumentId']),String(originalRecord.fields['reusedSourceProjectId']))}>Open source original</button></div>}
                    {form === "update_record" && spec && recordFields(spec, data.records.find(r => r.id === recordId)?.record_type || "").filter(field => !["projectId","dispatchRestorationRows"].includes(field.key)).filter(field => field.key !== "procurementTrack" || !procurementTrack(originalRecord?.record_type || "")).map(field => (
                      <label key={field.key} className="grid gap-1 text-xs">{field.label}
                        {renderFieldInput(field)}
                      </label>
                    ))}
            {(creatingDispatch || editingDispatch) && <section aria-label="Dispatch traceability" className="grid gap-2 rounded-md border border-border p-3 text-xs">
              <SharedMasterSelect label="Approved passing unit test" required options={dispatchRuns.map(run => ({
                value:run.id,label:`${run.reference} · Rev ${run.fields["revision"]} · Unit ${run.fields["serialNumber"]} · PCB ${run.fields["pcbSerialNumber"]}`,
              }))} value={dispatchRun?.id || ""} disabled={Boolean(persistedRecord)}
                onChange={value => setValues(previous => ({...previous, finalTestRun:value}))}/>
              <p>{evidenceBaseline ? `Approved requirements · Rev ${evidenceBaseline.revision} · version ${evidenceBaseline.version}`
                : evidenceInputs.isFetching ? "Loading the approved requirements baseline…" : "Select a project with an approved requirements baseline."}</p>
              {!dispatchRuns.length && dispatchProject && <p>No visible passing unit test has both the unit serial and PCB serial recorded.</p>}
            </section>}
            {usesTestSpec && <section aria-label="Test specification traceability" className="grid gap-2 rounded-md border border-border p-3 text-xs">
              <SharedMasterSelect label="Locked test requirement" required disabled={Boolean(persistedRecord)}
                options={[...(testRequirements?.values() ?? [])].map(row=>({value:row.id,label:row.field}))} value={testRequirement?.id || ""}
                onChange={value=>setValues(previous=>({...previous,masterId:value,minimumTolerance:"",maximumTolerance:""}))}/>
              {evidenceBaseline && <p>Approved requirements · Rev {evidenceBaseline.revision} · version {evidenceBaseline.version}</p>}
              {testRequirement ? <p>Locked value {testRequirement.value}{testRequirement.unit ? ` · tolerance unit ${testRequirement.unit}` : ""}</p>
                : <p>{evidenceInputs.isFetching || catalogue.isFetching ? "Loading locked requirements…" : "Select a project with approved test requirements."}</p>}
            </section>}
            {pinsMeasurementBaseline && <p className="rounded-md border border-border p-2 text-xs">
              {evidenceBaseline ? `Instrument readings will be bound to approved requirements Rev ${evidenceBaseline.revision} · version ${evidenceBaseline.version}.`
                : "An approved requirements baseline is required before saving itemized readings."}
            </p>}
            {pinsFixtureBaseline && <p className="rounded-md border border-border p-2 text-xs">
              {evidenceBaseline ? `Fixture links will cite approved requirements Rev ${evidenceBaseline.revision} · version ${evidenceBaseline.version}.`
                : "An approved requirements baseline is required before saving fixture links."}
            </p>}
            {(creatingDispatch || editingDispatch) && <DispatchRestorationEditor value={values["dispatchRestorationRows"] || ""}
              disabled={busy || Boolean(persistedRecord)}
              onChange={value => setValues(previous => ({...previous, dispatchRestorationRows:value}))}/>}
            {form !== "create_project" && (
              <label className="grid gap-1 text-xs">
                Revision
                <select className={fieldClass} required disabled={Boolean(persistedRecord)} value={selectedRevision} onChange={e => setValues({...values,revision:e.target.value})}>
                  {revisions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <span className="text-xs text-muted-foreground">Sequence is based on this record reference, not other projects or record types.</span>
              </label>
            )}
            <label className="grid gap-1 text-xs">
              Notes
              <textarea
                className={fieldClass}
                disabled={Boolean(persistedRecord)}
                value={values["notes"] || ""}
                onChange={(e) => setValues({ ...values, notes: e.target.value })}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {persistedRecord && <p role="status" className="text-xs text-muted-foreground">Record {persistedRecord.reference} is saved as a Draft. Complete the selected original-file upload here to finish this one-step entry.</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => { if (persistedRecord && recordFile) setNotice(`${persistedRecord.reference} remains a Draft; its original file was not completed.`); setForm(null); }}>
                Cancel
              </Button>
              <Button disabled={busy || awaitingEvidenceBaseline || (recordSmartUpload&&!recordFile) || (Boolean(persistedRecord) && !recordFile&&!reuseRevisionId)}>{busy ? recordFile ? "Saving record & private file…" : "Saving record…" : awaitingEvidenceBaseline ? "Loading approved requirements…" : persistedRecord ? "Retry original file" : reuseRevisionId?'Save record & link revision':recordFile ? "Save record & upload original" : recordSmartUpload?"Choose a source file":"Save record"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {inlineCustomerOpen && <InlineCustomerModal onClose={()=>setInlineCustomerOpen(false)} onSave={async customer=>{
        const result = await write({data:{action:"create_record",requestId:customer.operationId,payload:{record_type:"Customer",reference:`HLPL-CUS-${customer.operationId.slice(0,8).toUpperCase()}`,title:customer.name,fields:{name:customer.name,spocName:customer.contact,spocEmail:customer.email,revision:"01"}}}}) as {id?:string};
        if(!result?.id) throw new Error("Customer save did not return a persisted ID.");
        await refreshShared();
        setValues(previous=>({...previous,customer:result.id!,customerId:result.id!,customer_id:result.id!,customerName:customer.name}));
        setInlineCustomerOpen(false);
      }}/>}
      {inlineSupplierOpen && (
        <InlineSupplierModal
          onClose={() => setInlineSupplierOpen(false)}
          onSupplierCreated={handleSharedSupplierCreated}
        />
      )}
      {inlinePartOpen && (
        <InlinePartModal
          onClose={() => setInlinePartOpen(false)}
          onPartCreated={handleSharedPartCreated}
        />
      )}
    </section>
  );
}
