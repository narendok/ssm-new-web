import {structuredScope,trailerInput} from "@/lib/structured-scope";
import {RequirementsVault} from "./RequirementsVault";
import {requirementDocumentStatus} from "@/lib/requirement-document-status";
import { sharedPollInterval } from "@/lib/shared-polling";
import { createUuid } from "@/lib/id";
import { compareReusableParameters } from "@/lib/reusable-assets";
import { hardwareDraftOptions, hasIncompleteCorridorEvaluation, loadMasterRequirements, masterRequirementDisplayLabel, traceHardwareRequirements, type LockedDraftLaunch, type RequirementsEntryMode } from "@/lib/hardware-requirement-trace";
import { lifecycleIntakeOptions } from "@/lib/lifecycle-intake-drafts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { changedInputDrafts, readInputDraft } from "@/lib/project-input-drafts";
import { useServerFn } from "@tanstack/react-start";
import { getProjectInputs, getProjectInputScopeVersion, mutateProjectInputs, saveDepartmentFeasibilityEstimate, type InputSnapshot } from "@/lib/project-inputs.functions";
import { getSharedTestWorkspace, mutateSharedTestWorkspace } from "@/lib/shared-test.functions";
import {
  PROJECT_INPUT_PARAMETERS,
  FEASIBILITY_STATES,
  canAssessInputDepartment,
  inputFinalValueIssue,
  inputReadiness,
  inputParametersForSheet,
  requirementScopeLabel,
  shouldShowCatalogueScopeWarning,
  feasibilityEstimateReview,
  feasibilityDepartmentCodes,
  mergeFeasibilityTaskPlan,
  type InputSheet,
  type ParameterValue,
  type ParameterResponse,
  type DepartmentFeasibilityEstimate,
} from "@/lib/project-inputs";
import { COMPANY_PHASES, DEFAULT_PHASE_DURATIONS, defaultLifecycleRevision, getDefaultStageDurationDays, readLifecycleBaseline, type CompanyPhase, type PhaseDurationDefault } from "@/lib/lifecycle-baseline";
import { feasibilityLifecycleStages } from "@/lib/feasibility-lifecycle";
import { getLifecycleWorkspace } from "@/lib/lifecycle-workspace.functions";
import { getSharedDepartmentRoleConfiguration } from "@/lib/department-roles.functions";
import { registerSharedDocument } from "@/lib/shared-vault.functions";
import { beginControlledDocumentUpload, completeControlledDocumentUpload } from "@/lib/controlled-documents.functions";
import type { TestMembership } from "@/lib/test-auth.functions";
import type { AnalysisRecord } from "@/lib/project-analysis-data";
import { isSelectableMasterStatus } from "@/lib/shared-master-options";
import { resolveEditableMasterLink } from "@/lib/shared-record-master-edit";
import { SharedMasterSelect } from "./SharedMasterSelect";
import { SharedLifecycleWorkspace } from "./SharedLifecycleWorkspace";
import { CustomerChangeRequestsPanel } from "./CustomerChangeRequestsPanel";
import { SmartParameterField } from "./SmartParameterField";
import { SmartSorImporterModal } from "./SmartSorImporterModal";
import { nominalVoltageMasterId, sorNominalVoltageConflict } from "@/lib/sor-parser";
import { readAssessmentDraft } from "@/lib/assessment-drafts";
import { normalizeGuidedMasterSelections } from "@/lib/guided-requirement-bridge";
import {
  availableFeasibilitySources,
} from "@/lib/s10-demo-feasibility";
import { CircleHelp } from "lucide-react";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import portalStylesUrl from "../styles.css?url";
const portalWizardStylesUrl = import.meta.env.DEV
  ? `${portalStylesUrl}${portalStylesUrl.includes("?") ? "&" : "?"}direct`
  : portalStylesUrl;

function withUiDeadline<T>(request: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), timeoutMs);
    request.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}



function requirementDisplayLabel(label: string, hint: string) {
  const match = /^(INT-\d{4}) · (.+)$/.exec(label);
  if (!match) return label;
  const parameterId = match[1] ?? "";
  const catalogLabel = match[2] ?? "";
  const question = /Guiding question:\s*([^\n]+)/i.exec(hint)?.[1] ?? (/\?$/.test(catalogLabel) ? catalogLabel : "");
  return question ? masterRequirementDisplayLabel(parameterId, question) : label;
}

const field = "w-full rounded border border-input bg-background p-2 text-xs";
const emptyRow: ParameterValue = {
  input: "",
  source: "",
  finalValue: "",
  required: true,
  responses: {},
};
const emptyResponse: ParameterResponse = {
  status: "Pending",
  remarks: "",
  evidence: "",
  ownerId: "",
  dueDate: "",
  authorId: "",
  reviewedBy: "",
};
type Action =
  | "create"
  | "input"
  | "respond"
  | "review_response"
  | "approve"
  | "revise"
  | "client_evidence"
  | "link_project"
  | "assign_owner"
  | "add_parameter";
function inferScope(source: AnalysisRecord | undefined): "Client" | "Internal" {
  if (!source) return "Client";
  if (source.type === "Enquiry" || source.type === "Opportunity") return "Client";
  const marker = [
    source.fields["projectType"],
    source.fields["projectOrigin"],
    source.fields["scopeType"],
    source.fields["classification"],
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (/internal|in.house|company project/.test(marker)) return "Internal";
  if (/client|external/.test(marker)) return "Client";
  if ([source.fields["customer"], source.fields["customerName"], source.fields["client"], source.fields["clientName"]].some((value) => Boolean(value?.trim()))) return "Client";
  return "Client";
}
export function ProjectInputsWorkspace({
  membership,
  sources: sourceRecords,
  initialSourceId,
  initialEntryMode,
  renderProjectVault,
  onOpenDraft,
  initialSorFile,
  initialSorFileReference,
  onInitialSorFileConsumed,
  onOpenAnalysis,
  onSelectProject,
  onSelectRequirementSource,
}: {
  membership?: TestMembership | undefined;
  sources: AnalysisRecord[];
  initialSourceId?: string | undefined;
  initialEntryMode?: RequirementsEntryMode | undefined;
  renderProjectVault?: ((id:string)=>React.ReactNode) | undefined;
  onOpenDraft?: ((launch: LockedDraftLaunch) => void) | undefined;
  initialSorFile?: File | undefined;
  initialSorFileReference?: string | undefined;
  onOpenAnalysis?: ((id: string) => void) | undefined;
  onSelectProject?: ((id: string) => void) | undefined;
  onSelectRequirementSource?: ((id: string) => void) | undefined;
  onInitialSorFileConsumed?: (()=>void) | undefined;
}) {
  const load = useServerFn(getProjectInputs),
    loadScopeVersion = useServerFn(getProjectInputScopeVersion),
    write = useServerFn(mutateProjectInputs),
    loadMembers = useServerFn(getSharedTestWorkspace),
    mutateShared = useServerFn(mutateSharedTestWorkspace),
    loadLifecycle = useServerFn(getLifecycleWorkspace),
    loadDepartmentRoles = useServerFn(getSharedDepartmentRoleConfiguration),
    saveEstimate = useServerFn(saveDepartmentFeasibilityEstimate),
    registerSourceDocument = useServerFn(registerSharedDocument),
    beginSourceFileUpload = useServerFn(beginControlledDocumentUpload),
    completeSourceFileUpload = useServerFn(completeControlledDocumentUpload);
  const effectiveMembership: TestMembership = membership ?? {
    membershipId: "signed-out",
    organizationId: "signed-out",
    role: "viewer",
    departmentCode: "",
    departmentName: "",
    organizationName: "",
    displayName: "",
    isClient: false,
  };
  const sources = membership ? sourceRecords : [];
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["project-inputs", effectiveMembership.organizationId, effectiveMembership.membershipId],
    queryFn: () => membership
      ? withUiDeadline(load(), 20000, "Shared TEST timed out after 20 seconds. Check the TEST connection and retry.")
      : Promise.resolve<InputSnapshot>({ sheets: [], events: [] }),
    refetchInterval: membership ? sharedPollInterval(300_000) : false,
    retry: false,
  });
  const scopeVersionQuery = useQuery({
    queryKey: ["project-input-scope-version", effectiveMembership.organizationId, effectiveMembership.membershipId],
    queryFn: () => membership ? loadScopeVersion() : Promise.resolve(null),
    enabled: !!membership,
    staleTime: Infinity,
    retry: false,
  });
  const catalogueScopeEnabled = scopeVersionQuery.data === "catalogue-v1";
  const people = useQuery({
    queryKey: ["shared-test-workspace", effectiveMembership.organizationId, effectiveMembership.membershipId],
    queryFn: () => loadMembers(),
    enabled: !!membership,
  });
  const lifecycle = useQuery({
    queryKey: ["lifecycle-workspace", effectiveMembership.organizationId, effectiveMembership.membershipId],
    queryFn: () => membership ? loadLifecycle() : Promise.resolve(null),
    enabled: !!membership,
    retry: false,
  });
  const departmentRoles = useQuery({
    queryKey: ["shared-department-role-configuration", effectiveMembership.organizationId, effectiveMembership.membershipId],
    queryFn: () => loadDepartmentRoles(),
    enabled: !!membership && effectiveMembership.role === "department_lead",
    retry: false,
  });
  const [sourceId, setSourceId] = useState(
    initialSourceId && initialSourceId !== "all" ? initialSourceId : "",
  );
  const [scope, setScope] = useState<"Client" | "Internal">(() =>
    inferScope(sources.find((source) => source.id === initialSourceId)),
  ),
    [filter, setFilter] = useState(""),
    [section, setSection] = useState("All");
  const [sorModalOpen, setSorModalOpen] = useState(false);
  const [originalWizardOpen, setOriginalWizardOpen] = useState(Boolean(initialSourceId && initialSourceId !== "all") || initialEntryMode === "guided");
  const [originalWizardLoaded, setOriginalWizardLoaded] = useState(false);
  const [originalWizardError, setOriginalWizardError] = useState(false);
  const openedIntake = useRef(false);
  const [wizardConfiguration, setWizardConfiguration] = useState<Record<string, unknown>>();
  const [wizardBridge] = useState(createUuid);
  const originalWizard = useRef<HTMLIFrameElement>(null);
  const feasibilityWorkflow = useRef<HTMLElement>(null);
  const [openReusableLibrary, setOpenReusableLibrary] = useState(false);
  const initialSorFileHandled = useRef<File | null>(null);
  const sourceFileUploadRun = useRef<{
    key: string;
    documentRequestId: string;
    fileId?: string;
    documentId?: string;
  } | null>(null);
  useEffect(()=>{
    if(!initialSorFile||initialSorFileHandled.current===initialSorFile)return;
    initialSorFileHandled.current=initialSorFile;
    setSorModalOpen(true);
  },[initialSorFile]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [shortlist, setShortlist] = useState<string[]>([]);
  const [shortlistValues, setShortlistValues] = useState<Record<string, string>>({});
  const confirmShortlistRef = useRef<(ids?: string[], values?: Record<string, string>, progressMessage?: string, excludedIds?: string[]) => Promise<boolean>>(async () => false);
  const [showOtherRequirements, setShowOtherRequirements] = useState(false);
  const masterRequirements = useQuery({
    queryKey: ["master-requirement-catalogue"],
    queryFn: loadMasterRequirements,
    enabled: originalWizardOpen,
    staleTime: Infinity,
  });
  const [reason, setReason] = useState(""),
    [clientEvidence, setClientEvidence] = useState(""),
    [linkId, setLinkId] = useState("");
  const [departmentView, setDepartmentView] = useState("");
  const [reuseParameterId, setReuseParameterId] = useState("");
  const [quickInputsDraft, setQuickInputsDraft] = useState<Record<string, { input: string; source: string; finalValue: string }>>({});
  const [inputDraftDirty, setInputDraftDirty] = useState(false);
  const [autoSavePaused, setAutoSavePaused] = useState(false);
  const [draftRecoveryError, setDraftRecoveryError] = useState("");
  const inputEditGeneration = useRef(0);
  const inputSaveInFlight = useRef(false);
  const editedInputIds = useRef(new Set<string>());
  const inputBaseVersion = useRef(0);
  const [assessmentDrafts, setAssessmentDrafts] = useState<Record<string, ParameterResponse>>({});
  const [assessmentDraftDirty, setAssessmentDraftDirty] = useState(false);
  const [estimateDraft, setEstimateDraft] = useState<DepartmentFeasibilityEstimate | null>(null);
  const [estimateScheduleReviewed, setEstimateScheduleReviewed] = useState(false);
  const [estimateDepartmentCode, setEstimateDepartmentCode] = useState(membership?.departmentCode || "");
  const [estimateBusy, setEstimateBusy] = useState(false);
  const inputDraftSheetId = useRef("");
  const assessmentDraftScope = useRef("");
  const assessmentGeneration = useRef(0);
  const sheet = query.data?.sheets.find(
    (s) => s.source_record_id === sourceId || s.project_record_id === sourceId,
  );
  useEffect(() => {
    // Restore the project selector from an exact saved-sheet link, even when
    // the coordination source list is temporarily incomplete after reload.
    if (!sourceId) return;
    const source = sources.find((record) => record.id === sourceId);
    if (source?.type === "Project" || sheet?.project_record_id === sourceId) {
      onSelectProject?.(source?.type === "Project" ? source.id : sheet!.project_record_id!);
      return;
    }
    if (!source) return;
    const sharedSource = people.data?.records.find((record) => record.id === sourceId);
    const linkFields = { ...source.fields, ...(sharedSource?.fields ?? {}) };
    const projectTokens = [
      linkFields["projectId"], linkFields["project_id"], linkFields["linkedProjectId"],
      linkFields["projectCode"], linkFields["project_code"], linkFields["projectReference"], linkFields["project"],
    ].map((value) => typeof value === "string" ? value.trim() : "").filter(Boolean);
    const linkedProject = sources.find((record) => record.type === "Project" &&
      (record.id === sheet?.project_record_id || projectTokens.includes(record.id) || projectTokens.includes(record.reference)));
    if (linkedProject) onSelectProject?.(linkedProject.id);
  }, [sourceId, sources, people.data?.records, sheet?.project_record_id, onSelectProject]);
  const baselineLocked = sheet?.status === "Approved";
  const lifecycleRevision = (lifecycle.data?.revision
    ? readLifecycleBaseline(JSON.stringify(lifecycle.data.revision.definition))
    : undefined) ?? defaultLifecycleRevision();
  const savedSheets = (query.data?.sheets || []).filter((saved) => {
    if (sourceId && saved.source_record_id !== sourceId && saved.project_record_id !== sourceId) return false;
    const source = sources.find((record) => record.id === saved.source_record_id || record.id === saved.project_record_id) ?? saved.source_record ?? saved.project_record;
    return !filter || `${source?.reference || ""} ${source?.title || ""} ${saved.scope} ${saved.status}`.toLowerCase().includes(filter.toLowerCase());
  });
  const availableSources = availableFeasibilitySources(
    sources,
    query.data?.sheets || [],
    sourceId,
    filter,
  );
  const portfolioTotals = savedSheets.reduce(
    (totals, saved) => {
      const readiness = inputReadiness(saved.parameter_values, inputParametersForSheet(saved.custom_parameters, catalogueScopeEnabled));
      return {
        ready: totals.ready + readiness.ready,
        missing: totals.missing + readiness.missing,
        pending: totals.pending + readiness.pending,
        blocked: totals.blocked + readiness.blocked,
      };
    },
    { ready: 0, missing: 0, pending: 0, blocked: 0 },
  );
  const inputOwner =
    !!sheet && (sheet.input_owner_id === effectiveMembership.membershipId || effectiveMembership.role === "admin");
  const editable = sheet?.status === "Draft";
  const dept = effectiveMembership.departmentCode || "";
  const estimateDepartments = membership && effectiveMembership.role === "department_lead"
    ? feasibilityDepartmentCodes(
        departmentRoles.data?.departments ?? people.data?.departments ?? [],
        departmentRoles.data?.roles ?? [],
        effectiveMembership.membershipId,
        dept,
      )
    : [];
  const estimateDept = estimateDepartments.includes(estimateDepartmentCode)
    ? estimateDepartmentCode
    : estimateDepartments[0] || "";
  useEffect(() => {
    if (estimateDept && estimateDept !== estimateDepartmentCode) setEstimateDepartmentCode(estimateDept);
  }, [estimateDept, estimateDepartmentCode]);
  const members =
    people.data?.members.filter(
      (m) => m.department_id === people.data?.departments.find((d) => d.code === estimateDept)?.id,
    ) || [];
  const parameters = useMemo(() => inputParametersForSheet(sheet?.custom_parameters || [], catalogueScopeEnabled), [sheet?.custom_parameters, catalogueScopeEnabled]);
  const catalogue = masterRequirements.data ?? [];
  const catalogueById = useMemo(() => new Map(catalogue.map((entry) => [entry.id, entry])), [catalogue]);
  const savedMasterIds = useMemo(() => new Set(parameters.flatMap((parameter) => parameter.label.match(/^(INT-\d{4}|AIS140-A3-TRAILER-ID) · /)?.[1] ?? [])), [parameters]);
  useEffect(() => {
    setShortlist([]);
    setShortlistValues({});
    setShowOtherRequirements(false);
  }, [sheet?.id]);
  useEffect(() => {
    setOriginalWizardLoaded(false);
    setOriginalWizardError(false);
  }, [sourceId, originalWizardOpen]);
  const estimateForDepartment = sheet?.department_estimates?.[estimateDept];
  const savedSourceSummary = query.data?.sheets
    .flatMap((saved) => [saved.source_record, saved.project_record])
    .find((record) => record?.id === sourceId);
  const selectedFeasibilitySource = sources.find((source) => source.id === sourceId) ??
    (savedSourceSummary ? { ...savedSourceSummary, fields: {} } : undefined) ??
    (sheet?.project_record_id === sourceId ? {
      id: sourceId,
      reference: sheet.project_record?.reference || sourceId,
      title: sheet.project_record?.title || "Saved project requirements",
      type: "Project",
      status: sheet.project_record?.status || sheet.status,
      fields: {},
    } : undefined);
  const coordinationSourceRecord = sources.find((record) => record.id === sourceId);
  const sourceOptions = sources
    .filter((source) => ["Project", "Enquiry", "Opportunity"].includes(source.type))
    .map((source) => ({ value: source.id, label: `${source.reference} · ${source.title}` }));
  if (selectedFeasibilitySource && !sourceOptions.some((option) => option.value === sourceId)) {
    sourceOptions.unshift({ value: selectedFeasibilitySource.id, label: `${selectedFeasibilitySource.reference} · ${selectedFeasibilitySource.title}` });
  }
  const sourceCustomerName = selectedFeasibilitySource?.fields["customerName"] || selectedFeasibilitySource?.fields["customer"] || selectedFeasibilitySource?.fields["clientName"] || selectedFeasibilitySource?.fields["client"] || "";
  const sourceIsClientSalesRecord = selectedFeasibilitySource?.type === "Enquiry" || selectedFeasibilitySource?.type === "Opportunity";
  const sharedCustomerOptions = (people.data?.customerOptions || []).map((customer) => ({
    id: customer.id,
    reference: customer.reference,
    title: customer.title,
    status: customer.status,
  }));
  const sharedSourceRecord = people.data?.records.find((record) => record.id === sourceId);
  const sourceRecordReady = Boolean(
    sharedSourceRecord ||
      (membership && coordinationSourceRecord) ||
      (membership && query.isSuccess && sheet && (sheet.source_record_id === sourceId || sheet.project_record_id === sourceId)),
  );
  const sourceCustomerLink = selectedFeasibilitySource
    ? resolveEditableMasterLink(
        sharedSourceRecord?.fields || selectedFeasibilitySource.fields,
        sharedCustomerOptions,
        ["customerId", "customer_id", "customerCode", "customer_code"],
      )
    : { id: "", existing: false, unresolved: false };
  const canImportRequirements = Boolean(
    membership &&
    selectedFeasibilitySource &&
      sourceRecordReady && query.isSuccess && people.isSuccess &&
      ((sheet && editable && inputOwner) ||
        (!sheet && ["admin", "department_lead"].includes(effectiveMembership.role))),
  );
  const sorImportDisabledReason = !selectedFeasibilitySource
    ? "Select an enquiry, opportunity, or project first."
    : !membership
      ? "Sign in to Shared TEST to work with shared requirements."
    : baselineLocked
      ? "This requirements baseline is approved and frozen. Start a controlled revision before importing another SOR."
      : sheet && !editable
        ? "The selected requirement sheet is not an editable Draft. Reopen or create the correct controlled revision first."
        : sheet && !inputOwner
          ? "Only the assigned input coordinator can import an SOR into this Draft sheet."
          : !sheet && !["admin", "department_lead"].includes(effectiveMembership.role)
            ? "Only an admin or department lead can start a shared requirement sheet for this record."
              : membership && (!sourceRecordReady || !query.isSuccess || !people.isSuccess)
              ? "The shared source record is not ready. Retry the shared records connection before importing."
              : "SOR import is unavailable until the shared requirement sheet is ready.";
  useEffect(() => {
    if (sourceId && selectedFeasibilitySource?.id === sourceId) setOriginalWizardOpen(true);
  }, [sourceId, selectedFeasibilitySource?.id]);
  useEffect(() => {
    if (openedIntake.current || initialEntryMode !== "sor" || !selectedFeasibilitySource || query.isPending || query.isError) return;
    openedIntake.current = true;
    if (canImportRequirements) setOriginalWizardOpen(true);
    else setNotice("The guided requirements wizard is available to the coordinator while the requirements sheet is editable.");
  }, [initialEntryMode,selectedFeasibilitySource,query.isPending,query.isError,canImportRequirements]);
  const postWizardTheme = useCallback(() => {
    originalWizard.current?.contentWindow?.postMessage({
      type: "SSM_WIZARD_THEME", bridgeId: wizardBridge,
      theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
    }, window.location.origin);
  }, [wizardBridge]);
  const scopeText=selectedFeasibilitySource?.fields?.["scope"] || sharedSourceRecord?.fields?.["scope"] || sharedSourceRecord?.notes || "";
  const scopeLines=typeof scopeText==="string"?scopeText:"";
  const postWizardContext = useCallback(() => {
    const savedMasterValues = Object.fromEntries((sheet?.custom_parameters ?? []).flatMap((parameter) => {
      const id = parameter.label.match(/^(INT-\d{4}|AIS140-A3-TRAILER-ID) · /)?.[1];
      const value = sheet?.parameter_values[parameter.id];
      const recordedValues = [value?.finalValue, value?.input].filter((candidate): candidate is string => Boolean(candidate?.trim()));
      const recordedValue = id === "INT-0047"
        ? recordedValues.find((candidate) => /\b\d+(?:\.\d+)?\s*V\b/i.test(candidate))
        : recordedValues[0];
      return id && value?.required !== false ? [[id, recordedValue || ""]] : [];
    }));
    const masterRequirementLabels = Object.fromEntries((masterRequirements.data ?? []).map((entry) => [
      entry.id,
      masterRequirementDisplayLabel(entry.id, entry.name),
    ]));
    originalWizard.current?.contentWindow?.postMessage({
      type: "SSM_WIZARD_CONTEXT", bridgeId: wizardBridge, masterRequirements: savedMasterValues, masterRequirementLabels, scopeInputs:structuredScope(scopeLines),
      title: selectedFeasibilitySource?.title || sheet?.project_record?.title,
      canEdit: canImportRequirements, canOpenReuse: Boolean(membership && sheet?.project_record_id),
    }, window.location.origin);
    postWizardTheme();
  }, [scopeLines, sourceId, sheet, selectedFeasibilitySource?.title, canImportRequirements, membership, wizardBridge, postWizardTheme, masterRequirements.data]);
  useEffect(() => {
    if (!originalWizardOpen) return;
    const frame = window.requestAnimationFrame(postWizardContext);
    return () => window.cancelAnimationFrame(frame);
  }, [originalWizardOpen, postWizardContext]);
  useEffect(() => {
    if (!originalWizardOpen) return;
    const themeObserver = new MutationObserver(postWizardTheme);
    const themeRoot = document.documentElement;
    if (themeRoot) themeObserver.observe(themeRoot, { attributes: true, attributeFilter: ["class"] });
    const receive = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== originalWizard.current?.contentWindow) return;
      if (event.data?.bridgeId !== wizardBridge) return;
      if (event.data.type === "SSM_WIZARD_OPEN_REUSE" && membership && sheet?.project_record_id) setOpenReusableLibrary(true);
      if (event.data.type !== "SSM_GUIDED_REQUIREMENT_DRAFT" || !canImportRequirements) return;
      const configuration: unknown = event.data.wizardConfiguration;
      if (!configuration || typeof configuration !== "object" || Array.isArray(configuration)) return;
      const wizardDraft = configuration as Record<string, unknown>;
      let noChanges = false;
      let saved = false;
      let saveFailed = false;
      if (wizardDraft["masterRequirementsOnly"] === true) {
        const selected = wizardDraft["masterRequirements"];
        let catalogueEntries = masterRequirements.data;
        if (!catalogueEntries) {
          try {
            catalogueEntries = await queryClient.fetchQuery({
              queryKey: ["master-requirement-catalogue"],
              queryFn: loadMasterRequirements,
              staleTime: Infinity,
            });
          } catch {
            setError("The 699-parameter master bank could not load, so the graphical selection was not transferred. Retry after the catalogue is available.");
            originalWizard.current?.contentWindow?.postMessage({
              type: "SSM_GUIDED_REQUIREMENT_DRAFT_RECEIVED", bridgeId: wizardBridge, error: true,
              message: "Master parameter bank unavailable. Your wizard values are still here; retry after the bank loads.",
            }, window.location.origin);
            return;
          }
        }
        const knownIds = new Set((catalogueEntries ?? []).map((entry) => entry.id));
        if (structuredScope(scopeLines)[trailerInput.id] || sheet?.custom_parameters.some(p=>p.label.startsWith(trailerInput.id+" · "))) knownIds.add(trailerInput.id);
        const selections = normalizeGuidedMasterSelections(selected, knownIds);
        const sheetRows = new Map((sheet?.custom_parameters ?? []).flatMap((parameter) => {
          const id = parameter.label.match(/^(INT-\d{4}|AIS140-A3-TRAILER-ID) · /)?.[1];
          return id ? [[id, parameter] as const] : [];
        }));
        const changedSelections = selections.filter(([id, value]) => {
          const parameter = sheetRows.get(id);
          if (!parameter) return true;
          const saved = sheet?.parameter_values[parameter.id];
          const agreedValue = saved?.finalValue?.trim();
          // A parameter deliberately excluded earlier must be reactivated even
          // when an older agreed value is retained for the audit trail.
          if (agreedValue) return saved?.required === false;
          if (saved?.required === false) return true;
          return (saved?.input?.trim() ?? "") !== value;
        });
        const selectedIds = changedSelections.map(([id]) => id);
        const selectedSet = new Set(selections.map(([id]) => id));
        const excludedIds = [...sheetRows.keys()].filter((id) => {
          const parameter = sheetRows.get(id);
          const value = parameter ? sheet?.parameter_values[parameter.id] : undefined;
          return !selectedSet.has(id) && value?.required !== false;
        });
        noChanges = selectedIds.length === 0 && excludedIds.length === 0;
        const values = Object.fromEntries(changedSelections);
        setShortlist((previous) => [...new Set([...previous, ...selectedIds])]);
        setShortlistValues((previous) => ({ ...previous, ...values }));
        if (selectedIds.length || excludedIds.length) {
          // The graphical wizard's send action is the single handoff into the
          // canonical shared draft. Its checked set becomes the active
          // catalogue scope; unchecked rows are retained but explicitly
          // excluded with a reason so the audit trail remains intact.
          const progressMessage = `Syncing ${selectedSet.size} selected parameter${selectedSet.size === 1 ? "" : "s"} to the shared draft…`;
          setNotice(progressMessage);
          saved = await confirmShortlistRef.current(
            selectedIds,
            values,
            progressMessage,
            excludedIds,
          );
          saveFailed = !saved;

          noChanges = false;
        } else {
          setNotice("The selected parameter set already matches the shared Requirements sheet. Nothing changed.");
        }
      } else {
        setError("Choose parameter rows in the graphical wizard and use Add selected to Requirements. Source-document import stays in the portal requirement flow.");
        originalWizard.current?.contentWindow?.postMessage({
          type: "SSM_GUIDED_REQUIREMENT_DRAFT_RECEIVED",
          bridgeId: wizardBridge,
          error: true,
          message: "Only selected catalogue parameters transfer from the graphical wizard. Import source documents from the portal requirement flow.",
        }, window.location.origin);
        return;
      }
      originalWizard.current?.contentWindow?.postMessage({
        type: "SSM_GUIDED_REQUIREMENT_DRAFT_RECEIVED",
        bridgeId: wizardBridge,
        noChanges,
        saved,
        error: saveFailed,
        message: saveFailed ? "Some selected requirements could not be saved. Check the shared draft message and retry the remaining items." : undefined,
      }, window.location.origin);
      if (saved && !noChanges) {
        window.setTimeout(() => {
          setOriginalWizardOpen(false);
          window.requestAnimationFrame(() => feasibilityWorkflow.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        }, 250);
      }
    };
    window.addEventListener("message", receive);
    return () => { themeObserver.disconnect(); window.removeEventListener("message", receive); };
  }, [scopeLines, originalWizardOpen, wizardBridge, canImportRequirements, membership, sheet, postWizardTheme, catalogueById, savedMasterIds, masterRequirements.data, queryClient]);
  const { track: recordedTrack, stages: applicableLifecycleStages } = feasibilityLifecycleStages(lifecycleRevision, selectedFeasibilitySource?.fields);
  const departmentLifecycleTasks = applicableLifecycleStages.flatMap((stage) => stage.tasks.filter((task) => task.department === estimateDept).map((task) => ({ stage, task, key: `${stage.code}:${task.id}` })));
  const phaseDurationDefaults = Object.fromEntries(COMPANY_PHASES.map(([phase]) => [phase, lifecycleRevision.phaseDurations?.[phase] ?? DEFAULT_PHASE_DURATIONS[phase]])) as Record<CompanyPhase, PhaseDurationDefault>;
  const defaultStageDurationDays = Object.fromEntries(applicableLifecycleStages.map((stage) => [stage.code, getDefaultStageDurationDays(lifecycleRevision, stage)])) as Record<string, number>;
  const estimateReview = estimateDraft && lifecycle.data?.revision?.id
    ? feasibilityEstimateReview(estimateDraft, lifecycle.data.revision.id, defaultStageDurationDays)
    : null;
  const phaseZeroDuration = phaseDurationDefaults.TG_0;
  const autoPlanFeasibilityTasks = (stageDays: Record<string, number>) => Object.fromEntries(departmentLifecycleTasks.map(({ stage, task, key }) => {
    const stageTasks = departmentLifecycleTasks.filter((item) => item.stage.code === stage.code);
    const stageIndex = stageTasks.findIndex((item) => item.key === key);
    const duration = Math.max(1, stageDays[stage.code] ?? defaultStageDurationDays[stage.code] ?? 1);
    return [key, {
      stageCode: stage.code, phase: stage.phase,
      effortHours: task.estimatedHoursMin ?? phaseDurationDefaults[stage.phase].taskSlaMinHours,
      startOffsetDays: stageTasks.length ? Math.min(duration - 1, Math.floor(stageIndex * duration / stageTasks.length)) : 0,
      durationDays: 1,
    }];
  }));
  const visibleEstimates = sheet?.department_estimates ?? {};
  const estimateTotal = Object.values(visibleEstimates).reduce((total, estimate) => total + estimate.preliminaryBomCost + estimate.reusableMaterialValue + estimate.consumableCost + estimate.labCertificationFees + estimate.toolingCapex, 0);
  useEffect(() => {
    setEstimateScheduleReviewed(false);
    if (!sheet) { setEstimateDraft(null); return; }
    const saved = sheet.department_estimates?.[dept];
    if (saved) {
      const suggested = autoPlanFeasibilityTasks(defaultStageDurationDays);
      const taskPlan = mergeFeasibilityTaskPlan(
        departmentLifecycleTasks.map(({ stage, key }) => ({ key, stageCode: stage.code, phase: stage.phase })),
        saved.taskPlan,
        suggested,
      );
      setEstimateDraft({ ...structuredClone(saved), stageDurationDays: saved.stageDurationDays ?? defaultStageDurationDays, taskPlan });
      return;
    }
    setEstimateDraft({
      currency: "INR", engineeringHours: 0, plannedDurationDays: Math.round((phaseZeroDuration.minWorkingDays + phaseZeroDuration.maxWorkingDays) / 2), stageDurationDays: defaultStageDurationDays,
      taskPlan: autoPlanFeasibilityTasks(defaultStageDurationDays), preliminaryBomCost: 0, reusableMaterialValue: 0,
      consumableCost: 0, labCertificationFees: 0, toolingCapex: 0, assumptions: "",
    });
  }, [sheet?.id, sheet?.version, estimateDept, lifecycle.data?.revision?.id]);
  const draftKey = sheet ? `ssm:input-draft:${effectiveMembership.organizationId}:${effectiveMembership.membershipId}:${sheet.id}:${sheet.revision}` : "";
  const draftMatchesSheet = !!sheet && inputDraftSheetId.current === draftKey;
  const assessmentKey = draftKey ? `${draftKey}:assessment:${estimateDept}` : "";
  useEffect(() => {
    if (!sheet) {
      inputDraftSheetId.current = "";
      setQuickInputsDraft({});
      return;
    }
    const sheetChanged = inputDraftSheetId.current !== draftKey;
    if (!sheetChanged && inputDraftDirty) return;
    inputDraftSheetId.current = draftKey;
    const savedValues = Object.fromEntries(parameters.map((p) => {
      const value = sheet.parameter_values[p.id] || emptyRow;
      return [p.id, { input: value.input || "", source: value.source || "", finalValue: value.finalValue || "" }];
    }));
    let recovered: ReturnType<typeof readInputDraft>;
    if (sheetChanged && editable && inputOwner) {
      try { recovered = readInputDraft(localStorage.getItem(draftKey), sheet.revision); } catch { /* Storage can be disabled. */ }
    }
    const recoveredValues = Object.fromEntries(Object.entries(recovered?.values || {}).filter(([id]) => parameters.some(p => p.id === id)));
    const recoveredChanges = changedInputDrafts(recoveredValues, savedValues);
    setQuickInputsDraft({ ...savedValues, ...recoveredValues });
    if (sheetChanged) {
      editedInputIds.current = new Set(Object.keys(recoveredChanges));
      inputBaseVersion.current = recovered?.version ?? sheet.version;
      const needsReview = editedInputIds.current.size > 0 && !!recovered && recovered.version !== sheet.version;
      setInputDraftDirty(editedInputIds.current.size > 0);
      setAutoSavePaused(needsReview);
      setError(needsReview ? "Recovered your draft, but the shared sheet has changed. Review the values and click Save inputs before autosave resumes." : "");
      if (recovered && !editedInputIds.current.size) {
        try { localStorage.removeItem(draftKey); } catch { /* Recovery is optional. */ }
      }
      setDraftRecoveryError("");
    }
  }, [sheet?.id, sheet?.version, inputDraftDirty, draftKey]);
  useEffect(() => {
    if (!sheet || !draftKey || !draftMatchesSheet || !inputDraftDirty || !editable || !inputOwner) return;
    try {
      const editedValues = Object.fromEntries(Object.entries(quickInputsDraft).filter(([id]) => editedInputIds.current.has(id)));
      localStorage.setItem(draftKey, JSON.stringify({ revision: sheet.revision, version: inputBaseVersion.current, values: changedInputDrafts(editedValues, sheet.parameter_values) }));
      setDraftRecoveryError("");
    } catch { setDraftRecoveryError("Browser recovery storage is unavailable. Keep this page open until the shared save succeeds."); }
  }, [quickInputsDraft, inputDraftDirty, sheet?.id, sheet?.version, editable, inputOwner, draftKey, draftMatchesSheet]);
  useEffect(() => {
    if (!inputDraftDirty || !editable || !inputOwner || busy || autoSavePaused || !draftMatchesSheet) return;
    const timer = window.setTimeout(() => { void saveQuickInputs(true); }, 1500);
    return () => window.clearTimeout(timer);
  }, [quickInputsDraft, inputDraftDirty, editable, inputOwner, busy, autoSavePaused, sheet?.id, draftMatchesSheet]);
  useEffect(() => {
    if (!sheet) {
      assessmentDraftScope.current = "";
      setAssessmentDrafts({});
      return;
    }
    const currentScope = assessmentKey;
    const scopeChanged = assessmentDraftScope.current !== currentScope;
    if (!scopeChanged && assessmentDraftDirty) return;
    assessmentDraftScope.current = currentScope;
    const saved = Object.fromEntries(parameters
      .filter((p) => p.lead === estimateDept || p.reviewers.includes(estimateDept))
      .map((p) => [p.id, { ...emptyResponse, ...sheet.parameter_values[p.id]?.responses[estimateDept] }]));
    let recovered: ReturnType<typeof readAssessmentDraft>;
    if (scopeChanged && editable && membership) {
      try { recovered = readAssessmentDraft(localStorage.getItem(assessmentKey), sheet.revision); } catch { /* Recovery is optional. */ }
    }
    const restored = Object.fromEntries(Object.entries(recovered?.values || {}).filter(([id]) => id in saved));
    setAssessmentDrafts({ ...saved, ...restored });
    if (scopeChanged) {
      assessmentGeneration.current++;
      setAssessmentDraftDirty(Object.keys(restored).length > 0);
      if (Object.keys(restored).length) setNotice("Recovered your department assessment draft. Review it before saving; no approval was submitted.");
    }
  }, [sheet?.id, sheet?.version, estimateDept, assessmentDraftDirty, assessmentKey]);
  useEffect(() => {
    if (!sheet || !editable || !membership || !assessmentDraftDirty || assessmentDraftScope.current !== assessmentKey) return;
    assessmentGeneration.current++;
    try {
      const changed = Object.fromEntries(Object.entries(assessmentDrafts).filter(([id, row]) => {
        const saved = sheet.parameter_values[id]?.responses[estimateDept] || emptyResponse;
        return ["status", "remarks", "evidence", "ownerId", "dueDate"].some(key => row[key as keyof ParameterResponse] !== saved[key as keyof ParameterResponse]);
      }));
      localStorage.setItem(assessmentKey, JSON.stringify({revision: sheet.revision, version: sheet.version, values: changed}));
    } catch { setDraftRecoveryError("Browser recovery storage is unavailable. Save department inputs before leaving this page."); }
  }, [assessmentDrafts, assessmentDraftDirty, assessmentKey, editable, membership]);
  const stats = inputReadiness(sheet?.parameter_values || {}, parameters);
  const selectedCatalogueCount = sheet?.custom_parameters.filter(parameter =>
    /^INT-\d{4} · /.test(parameter.label) && sheet.parameter_values[parameter.id]?.required !== false,
  ).length || 0;
  const reviewScopeSummary = requirementScopeLabel(selectedCatalogueCount, parameters.length);
  const corridorIncomplete = Boolean(sheet && hasIncompleteCorridorEvaluation(sheet));
  const requirementsComplete = Boolean(baselineLocked) || (stats.missing === 0 && stats.awaitingAgreement === 0 && !corridorIncomplete);
  const feasibilityComplete = Boolean(baselineLocked) || (requirementsComplete && stats.pending === 0 && stats.blocked === 0);
  const pendingDepartmentReviews = sheet && !baselineLocked ? parameters.flatMap((parameter) => {
    const row = sheet.parameter_values[parameter.id];
    if (row?.required === false && (row.exclusionReason || "").trim().length >= 5) return [];
    return [...new Set([parameter.lead, ...parameter.reviewers])].flatMap((department) => {
      const response = row?.responses?.[department];
      return response && response.status !== "Pending" && response.reviewedBy
        ? []
        : [{ parameterId: parameter.id, parameterLabel: parameter.label, department, status: response?.status || "Awaiting assessment" }];
    });
  }) : [];
  const pendingReviewRequirements = new Set(pendingDepartmentReviews.map((review) => review.parameterId)).size;
  const pendingReviewByDepartment = [...new Set(pendingDepartmentReviews.map((review) => review.department))]
    .sort()
    .map((code) => `${code} ${pendingDepartmentReviews.filter((review) => review.department === code).length}`)
    .join(" · ");
  const openFeasibilityReviews = () => {
    setShowOtherRequirements(true);
    setSection("All");
    setFilter("");
    if (dept) setDepartmentView(dept);
    requestAnimationFrame(() => document.getElementById("requirement-entries")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const clientSignoffComplete = sheet?.scope !== "Client" || Boolean(sheet?.client_evidence.trim());
  const baselineLockBlockers = [
    ...(membership && selectedCatalogueCount > 0 && !catalogueScopeEnabled ? ["Shared TEST has not confirmed the catalogue-scope migration; the server still applies the legacy requirement gate."] : []),
    ...(stats.missing || stats.awaitingAgreement ? [`Agree the required inputs (${stats.missing} missing, ${stats.awaitingAgreement} awaiting agreement).`] : []),
    ...(corridorIncomplete ? ["Choose one consistent corridor evaluator and agree the behavior for INT-0626."] : []),
    ...(stats.pending || stats.blocked ? [`Confirm the department reviews (${stats.pending} pending, ${stats.blocked} blocked or conditional).`] : []),
    ...(!clientSignoffComplete ? ["The input coordinator must record a signed client approval or an approval record reference. An uploaded SOR supplies requirement evidence."] : []),
    ...(sheet?.input_owner_id === effectiveMembership.membershipId ? ["A different Admin must approve this baseline because you are the input coordinator."] : []),
  ];
  const workflowSteps = [
    {
      title: "Guided requirements",
      detail: !sheet ? "Start a shared sheet, then capture customer requirements." : baselineLocked ? `Approved values are frozen in Rev ${String(sheet?.revision).padStart(2, "0")}. Changes require a new controlled revision.` : requirementsComplete ? "Selected input values are recorded; department feasibility and customer sign-off remain separate gates." : `${stats.missing} missing · ${stats.awaitingAgreement} awaiting an agreed value`,
      complete: Boolean(sheet && requirementsComplete),
    },
    {
      title: "Department feasibility",
      detail: !sheet ? "Review starts after the requirement sheet exists." : baselineLocked ? "Department feasibility was completed before this baseline was approved." : feasibilityComplete ? "Assigned department reviews are complete." : `${pendingDepartmentReviews.length} assigned reviews pending across ${pendingReviewRequirements} items · Sheet: ${reviewScopeSummary}${pendingReviewByDepartment ? ` · ${pendingReviewByDepartment}` : ""}${stats.blocked ? ` · ${stats.blocked} conditional or blocked` : ""}`,
      complete: Boolean(sheet && feasibilityComplete),
    },
    {
      title: sheet?.scope === "Internal" ? "Client sign-off · not required" : "Client sign-off evidence",
      detail: !sheet ? "Client scope requires signed approval evidence before locking." : baselineLocked && sheet.scope !== "Internal" ? "Approval evidence was recorded before this baseline was locked." : sheet.scope === "Internal" ? "Internal scope does not require client sign-off." : clientSignoffComplete ? "Approval evidence reference is recorded." : "Record the signed approval document or record reference.",
      complete: Boolean(sheet && clientSignoffComplete),
    },
    {
      title: "Lock baseline",
      detail: baselineLocked ? `Approved baseline · Rev ${String(sheet?.revision).padStart(2, "0")}` : "Admin locks the baseline after requirements, reviews and sign-off are complete.",
      complete: baselineLocked,
    },
  ];
  const changedInputCount = sheet ? parameters.filter((p) => {
    if (!editedInputIds.current.has(p.id)) return false;
    const before = sheet.parameter_values[p.id] || emptyRow;
    const after = quickInputsDraft[p.id] || { input: "", source: "", finalValue: "" };
    return before.input !== after.input || before.source !== after.source || before.finalValue !== after.finalValue;
  }).length : 0;
  const assessmentParameters = parameters.filter((p) => p.lead === estimateDept || p.reviewers.includes(estimateDept));
  const changedAssessmentCount = sheet ? assessmentParameters.filter((p) => {
    const before = sheet.parameter_values[p.id]?.responses[estimateDept] || emptyResponse;
    const after = assessmentDrafts[p.id] || emptyResponse;
    return before.status !== after.status || before.remarks !== after.remarks || before.evidence !== after.evidence || before.ownerId !== after.ownerId || before.dueDate !== after.dueDate;
  }).length : 0;
  async function save(
    action: Action,
    payload: Record<string, string | number | boolean | null>,
    version = sheet?.version,
  ) {
    if (busy) return false;
    if (!membership) {
      setError("Sign in to Shared TEST to create or update requirements. No browser-local requirement data is saved.");
      return false;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await write({
        data: {
          action,
          payload: {
            ...(sheet ? { sheetId: sheet.id, expectedVersion: version! } : {}),
            ...payload,
          },
        },
      });
      await query.refetch();
      setNotice("Saved to shared project inputs.");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed. Your input is preserved.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  const ownSpecView = !inputOwner && effectiveMembership.role !== "admin" && dept;
  const visibleDepartment = departmentView || ownSpecView || "All";
  const reuseOptions = (lifecycle.data?.assets ?? []).flatMap((asset) => {
    const kind = asset.definition["kind"];
    const title = asset.definition["title"];
    const file = lifecycle.data?.files.find((entry) => entry.id === asset.fileId);
    if (!file || typeof title !== "string" || !["PCB", "Harness", "Enclosure / CAD"].includes(String(kind))) return [];
    return [{ value: asset.id, label: `${kind} · ${title} · ${file.title} Rev ${file.revision}` }];
  });
  const finalizedMasterValues: Record<string, string[]> = {};
  for (const parameter of parameters) {
    const id = parameter.label.match(/^(INT-\d{4}|AIS140-A3-TRAILER-ID) · /)?.[1];
    const value = sheet?.parameter_values[parameter.id];
    if (id && value?.required !== false && value?.finalValue?.trim()) {
      (finalizedMasterValues[id] ??= []).push(value.finalValue.trim());
    }
  }
  const rows = parameters.filter(
    (p) => {
      const masterId = p.label.match(/^(INT-\d{4}|AIS140-A3-TRAILER-ID) · /)?.[1];
      const saved = sheet?.parameter_values[p.id];
      const inReview = Boolean(masterId || saved?.input?.trim() || saved?.finalValue?.trim());
      return (showOtherRequirements || inReview) &&
      (section === "All" || p.section === section) &&
      (visibleDepartment === "All" || [p.lead, ...p.reviewers, ...p.consumers].includes(visibleDepartment)) &&
      `${p.label} ${p.hint} ${sheet?.parameter_values[p.id]?.input || ""}`
        .toLowerCase()
        .includes(filter.toLowerCase());
    },
  );
  const departments = [...new Set(parameters.flatMap((p) => [p.lead, ...p.reviewers, ...p.consumers]))].sort();
  async function saveQuickInputs(automatic = false) {
    if (!membership) { setError("Sign in to Shared TEST to save requirement inputs."); return; }
    if (!sheet || busy || inputSaveInFlight.current || !editable || !inputOwner) return;
    inputSaveInFlight.current = true;
    const savingDraftKey = draftKey;
    const generation = inputEditGeneration.current;
    const snapshot = quickInputsDraft;
    setBusy(true);
    setError("");
    setNotice("");
    let currentVersion = automatic ? inputBaseVersion.current : sheet.version;
    let saved = 0;
    const changed = parameters.filter((p) => {
      if (!editedInputIds.current.has(p.id)) return false;
      const before = sheet.parameter_values[p.id] || emptyRow;
      const after = snapshot[p.id] || { input: "", source: "", finalValue: "" };
      return before.input !== after.input || before.source !== after.source || before.finalValue !== after.finalValue;
    });
    try {
      for (const p of changed) {
        const current = sheet.parameter_values[p.id] || emptyRow;
        const payload = {
          sheetId: sheet.id,
          expectedVersion: currentVersion,
          parameterId: p.id,
          input: snapshot[p.id]?.input || "",
          source: snapshot[p.id]?.source || "",
          finalValue: snapshot[p.id]?.finalValue || "",
          required: current.required !== false,
          exclusionReason: (current as ParameterValue & { exclusionReason?: string }).exclusionReason || "",
        };
        const result = await write({ data: { action: "input", payload } });
        currentVersion = result.version;
        queryClient.setQueryData<import("@/lib/project-inputs.functions").InputSnapshot>(["project-inputs", effectiveMembership.organizationId, effectiveMembership.membershipId], current => current ? { ...current, sheets: current.sheets.map(existing => existing.id === result.id && existing.version <= result.version ? result : existing) } : current);
        saved += 1;
      }
      await query.refetch();
      if (inputDraftSheetId.current === savingDraftKey) {
        inputBaseVersion.current = currentVersion;
        if (inputEditGeneration.current === generation) {
          editedInputIds.current.clear();
          setInputDraftDirty(false);
          try { localStorage.removeItem(savingDraftKey); } catch { /* Server save is already confirmed. */ }
        }
        setAutoSavePaused(false);
        setNotice(changed.length ? `Saved ${saved} parameter${saved === 1 ? "" : "s"} to the shared project sheet.` : "No input changes to save.");
      }
    } catch (e) {
      await query.refetch();
      if (inputDraftSheetId.current === savingDraftKey) {
      setAutoSavePaused(true);
      setError(saved
        ? `Saved ${saved} of ${changed.length} changed parameters. The remaining inputs are still in this editor; refresh the sheet before retrying. ${e instanceof Error ? e.message : "Save failed."}`
        : e instanceof Error ? e.message : "Save failed. Your input is preserved.");
      }
    } finally {
      inputSaveInFlight.current = false;
      setBusy(false);
    }
  }
  async function saveDepartmentInputs() {
    if (!sheet || busy) return;
    if (!membership) { setError("Sign in to save department assessments to the shared workspace."); return; }
    const savingScope = assessmentKey;
    const generation = assessmentGeneration.current;
    const changed = assessmentParameters.filter((p) => {
      const before = sheet.parameter_values[p.id]?.responses[estimateDept] || emptyResponse;
      const after = assessmentDrafts[p.id] || emptyResponse;
      return before.status !== after.status || before.remarks !== after.remarks || before.evidence !== after.evidence || before.ownerId !== after.ownerId || before.dueDate !== after.dueDate;
    });
    if (changed.some((p) => !(assessmentDrafts[p.id]?.remarks || "").trim())) {
      setError("Add an assessment or review comment to each changed parameter before saving.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    let currentVersion = sheet.version;
    let saved = 0;
    try {
      for (const p of changed) {
        const response = assessmentDrafts[p.id] || emptyResponse;
        const result = await write({ data: { action: "respond", payload: {
          sheetId: sheet.id,
          expectedVersion: currentVersion,
          parameterId: p.id,
          department: estimateDept,
          status: response.status,
          remarks: response.remarks,
          evidence: response.evidence,
          ownerId: response.ownerId,
          dueDate: response.dueDate,
        } } });
        currentVersion = result.version;
        saved += 1;
      }
      await query.refetch();
      if (assessmentDraftScope.current === savingScope && assessmentGeneration.current === generation) {
        setAssessmentDraftDirty(false);
        try { localStorage.removeItem(savingScope); } catch { /* Shared save is confirmed. */ }
      }
      setNotice(changed.length ? `Saved ${saved} ${estimateDept} department assessment${saved === 1 ? "" : "s"}.` : "No department assessment changes to save.");
    } catch (e) {
      await query.refetch();
      setError(saved
        ? `Saved ${saved} of ${changed.length} department updates. Remaining edits are still here; refresh the shared sheet before retrying. ${e instanceof Error ? e.message : "Save failed."}`
        : e instanceof Error ? e.message : "Department update failed. Your edits are preserved.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmShortlist(
    requestedIds: string[] = shortlist,
    requestedValues: Record<string, string> = shortlistValues,
    progressMessage = "Adding selected parameters to the shared draft…",
    requestedExcludedIds: string[] = [],
  ): Promise<boolean> {
    if (!canImportRequirements || !membership || !dept || busy || (sheet && !editable)) return false;
    const pending = requestedIds.flatMap((id) => {
      const entry = id===trailerInput.id ? trailerInput : catalogueById.get(id);
      const savedParameter = sheet?.custom_parameters.find((parameter) => parameter.label.startsWith(`${id} · `));
      const savedValue = savedParameter ? sheet?.parameter_values[savedParameter.id] : undefined;
      return entry && (!savedMasterIds.has(id) || Boolean(requestedValues[id]?.trim()) || savedValue?.required === false) ? [entry] : [];
    });
    const excluded = [...new Set(requestedExcludedIds)].flatMap((id) => {
      if (!/^(?:INT-\d{4}|AIS140-A3-TRAILER-ID)$/.test(id)) return [];
      const parameter = sheet?.custom_parameters.find((item) => item.label.startsWith(`${id} · `));
      const saved = parameter ? sheet?.parameter_values[parameter.id] : undefined;
      return parameter && saved?.required !== false ? [{ id, parameter, saved: saved || emptyRow }] : [];
    });
    if (!pending.length && !excluded.length) return false;
    if (pending.length && (!people.data || people.isError)) {
      setError("The department list could not be verified. Reload the list before confirming requirements so review assignments are preserved.");
      void people.refetch();
      return false;
    }
    const allowed = new Set((people.data?.departments ?? []).map((department) => department.code));
    const confirmed: string[] = [];
    let savedSuggestions = 0;
    let preservedAgreedValues = 0;
    let current = sheet;
    setBusy(true);
    setError("");
    setNotice(progressMessage);
    try {
      // The graphical wizard is also the entry point for a new enquiry or
      // opportunity. Create its shared Draft sheet only after the user confirms
      // the shortlist; otherwise the wizard appears to accept selections that
      // can never be saved because confirmShortlist requires an existing sheet.
      if (!current && pending.length) {
        if (!sourceId || !selectedFeasibilitySource) throw new Error("Select an enquiry, opportunity, or project before saving graphical requirements.");
        current = await write({ data: { action: "create", payload: { sourceId, scope } } });
      }
      if (!current) throw new Error("The shared requirements sheet is unavailable while syncing the selected set.");
      for (const entry of pending) {
        let parameterId = current.custom_parameters.find((parameter) => parameter.label.startsWith(`${entry.id} · `))?.id;
        if (!parameterId) {
          current = await write({ data: { action: "add_parameter", payload: {
            sheetId: current.id,
            expectedVersion: current.version,
            label: masterRequirementDisplayLabel(entry.id, entry.name),
            hint: [`Guiding question: ${entry.name}`, `Trigger: ${entry.trigger}`, `Unit: ${entry.unit}`, `Standard: ${entry.std}`, `Choices / target: ${entry.val}`].join("\n"),
            reviewers: entry.depts.filter((code) => code !== dept && code !== "CLIENT" && allowed.has(code)).join(","),
          } } });
          parameterId = current.custom_parameters.find((parameter) => parameter.label.startsWith(`${entry.id} · `))?.id;
        }
        if (!parameterId) throw new Error(`Could not confirm ${entry.id} in the shared Requirements sheet.`);
        const proposedValue = requestedValues[entry.id]?.trim();
        if (proposedValue) {
          const saved = current.parameter_values[parameterId] || emptyRow;
          if (saved.finalValue?.trim()) {
            preservedAgreedValues += 1;
            if (saved.required === false) {
              current = await write({ data: { action: "input", payload: {
                sheetId: current.id,
                expectedVersion: current.version,
                parameterId,
                input: saved.input || proposedValue,
                source: saved.source || `Seven-step graphical requirement intake · ${selectedFeasibilitySource?.reference || sourceId}`,
                finalValue: saved.finalValue,
                required: true,
                exclusionReason: "",
              } } });
            }
          } else if (saved.input?.trim() !== proposedValue) {
            current = await write({ data: { action: "input", payload: {
              sheetId: current.id,
              expectedVersion: current.version,
              parameterId,
              input: proposedValue,
              source: `Seven-step graphical requirement intake · ${selectedFeasibilitySource?.reference || sourceId}`,
              finalValue: "",
              required: saved.required !== false,
              exclusionReason: (saved as ParameterValue & { exclusionReason?: string }).exclusionReason || "",
            } } });
            savedSuggestions += 1;
          }
        } else {
          const saved = current.parameter_values[parameterId] || emptyRow;
          if (saved.required === false) {
            current = await write({ data: { action: "input", payload: {
              sheetId: current.id,
              expectedVersion: current.version,
              parameterId,
              input: saved.input || "",
              source: `Seven-step graphical requirement intake · ${selectedFeasibilitySource?.reference || sourceId}`,
              finalValue: saved.finalValue || "",
              required: true,
              exclusionReason: "",
            } } });
          }
        }
        confirmed.push(entry.id);
      }
      let excludedCount = 0;
      for (const item of excluded) {
        if (!current) throw new Error("The shared requirements sheet is unavailable while syncing the selected set.");
        const parameterId = current.custom_parameters.find((parameter) => parameter.label.startsWith(`${item.id} · `))?.id;
        if (!parameterId) throw new Error(`Could not confirm the exclusion for ${item.id} in the shared Requirements sheet.`);
        const saved = current.parameter_values[parameterId] || item.saved;
        current = await write({ data: { action: "input", payload: {
          sheetId: current.id,
          expectedVersion: current.version,
          parameterId,
          input: saved.input || "",
          source: saved.source || `Seven-step graphical requirement intake · ${selectedFeasibilitySource?.reference || sourceId}`,
          finalValue: saved.finalValue || "",
          required: false,
          exclusionReason: "Not selected in the graphical intake shortlist for this requirement revision.",
        } } });
        confirmed.push(item.id);
        excludedCount += 1;
      }
      setNotice(`Saved ${pending.length} selected parameter${pending.length === 1 ? "" : "s"}${excludedCount ? ` and excluded ${excludedCount} unchecked catalogue row${excludedCount === 1 ? "" : "s"}` : ""} on the shared sheet${savedSuggestions ? `, including ${savedSuggestions} draft value suggestion${savedSuggestions === 1 ? "" : "s"}` : ""}. Department agreement is still required${preservedAgreedValues ? `; preserved ${preservedAgreedValues} existing agreed value${preservedAgreedValues === 1 ? "" : "s"}` : ""}.`);
      return confirmed.length === pending.length + excluded.length;
    } catch (error) {
      setError(`Saved ${confirmed.length} of ${pending.length}. ${error instanceof Error ? error.message : "Unable to save the remaining selections."}`);
      return false;
    } finally {
      setShortlist((previous) => previous.filter((id) => !confirmed.includes(id)));
      setShortlistValues((previous) => Object.fromEntries(Object.entries(previous).filter(([id]) => !confirmed.includes(id))));
      await query.refetch();
      setBusy(false);
    }
  }
  confirmShortlistRef.current = confirmShortlist;
  async function saveFeasibilityEstimate() {
    if (!sheet || !estimateDraft || !membership || effectiveMembership.role !== "department_lead" || !estimateDept) return;
    if (!lifecycle.data?.revision?.id) { setError("The saved lifecycle settings could not be confirmed. Reload settings before saving this estimate."); return; }
    const stageDays = { ...defaultStageDurationDays };
    const tasks = departmentLifecycleTasks.map(({ stage, task, key }) => ({ stage, task, plan: estimateDraft.taskPlan[key] }));
    if (tasks.some(({ stage, plan }) => !plan || plan.effortHours <= 0 || plan.durationDays <= 0 || plan.startOffsetDays < 0 || plan.startOffsetDays + plan.durationDays > (stageDays[stage.code] ?? 1))) {
      setError("Give each configured department task an effort estimate and a timeline within its own stage duration.");
      return;
    }
    setEstimateBusy(true);
    setError("");
    setNotice("");
    try {
      const engineeringHours = tasks.reduce((total, item) => total + (item.plan?.effortHours || 0), 0);
      await saveEstimate({ data: {
        sheetId: sheet.id,
        expectedVersion: sheet.version,
        estimate: { ...estimateDraft, departmentCode: estimateDept, lifecycleRevisionId: lifecycle.data.revision.id, stageDurationDays: stageDays, taskPlan: Object.fromEntries(Object.entries(estimateDraft.taskPlan).map(([key, plan]) => [key, { ...plan, phase: plan.phase, stageCode: plan.stageCode }])), engineeringHours },
      } });
      await query.refetch();
      setNotice(`${estimateDept} task schedule and feasibility estimate saved to the shared sheet. This is a planning estimate, not spend approval.`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Estimate did not save. Reload the sheet before retrying.");
      void query.refetch();
    } finally {
      setEstimateBusy(false);
    }
  }
  if (!membership) return (
    <section className="min-w-0 space-y-3" aria-label="Project inputs and feasibility">
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-semibold">Sign in to Shared TEST</h3>
        <p className="mt-1 text-xs text-muted-foreground">Requirements, selected projects and approvals load from the shared workspace. This view does not create or display browser-local sample records.</p>
      </div>
    </section>
  );
  return (
    <section className="min-w-0 space-y-3" aria-label="Project inputs and feasibility">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border bg-card px-2 py-2 sm:px-3">
        <div className="min-w-0 flex-[1_1_14rem]">
          <h2 className="sr-only">Requirements & Feasibility</h2>
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Sheet</span>
            <div className="min-w-0 flex-1">
              <SharedMasterSelect
                label="Requirements source"
                options={sourceOptions}
                value={sourceId}
                onChange={(id) => {
                  setSourceId(id);
                  onSelectRequirementSource?.(id);
                  const source = sources.find((record) => record.id === id);
                  if (source?.type === "Project") onSelectProject?.(source.id);
                  setScope(inferScope(sources.find((source) => source.id === id)));
                  setError("");
                  setNotice("");
                }}
              />
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {sheet ? <span className="px-1 text-xs text-muted-foreground">{sheet.scope} · Rev {String(sheet.revision).padStart(2, "0")} · {sheet.status}</span>
          : sourceId && selectedFeasibilitySource && <span className="px-1 text-xs text-muted-foreground" role="status">No draft yet</span>}
        {selectedFeasibilitySource && <span className="rounded border border-primary/30 bg-primary/5 px-2 py-1 text-[10px] font-medium text-primary">7-step graphical intake</span>}
        </div>
      </div>
      {renderProjectVault && sheet?.project_record_id && selectedFeasibilitySource && !effectiveMembership.isClient &&
        <RequirementsVault key={sheet.project_record_id} project={sheet.project_record?.reference || selectedFeasibilitySource.reference}
          status={requirementDocumentStatus(sheet,[...(query.data?.approvedBaselines??[]),...(query.data?.events??[])])!}
          render={()=>renderProjectVault(sheet.project_record_id!)}/>}
      {selectedFeasibilitySource && selectedFeasibilitySource.type !== "Project" && <p className="px-1 text-xs text-muted-foreground">
        <strong>{selectedFeasibilitySource.type} · {selectedFeasibilitySource.reference}</strong> · {selectedFeasibilitySource.title}
        {sheet?.project_record && selectedFeasibilitySource.type !== "Project" && <> · Linked project {sheet.project_record.reference}</>}
      </p>}
      {sourceId && !selectedFeasibilitySource && !query.isPending && !query.isError && <p className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 dark:text-amber-200" role="status">
        The selected enquiry or opportunity is not available in the shared records yet, so the guided wizard has not opened. Choose a record from the selector above or retry the shared records connection.
      </p>}
      {sourceId && (
        <section ref={feasibilityWorkflow} className="rounded-lg border border-border/70 bg-card p-3 scroll-mt-4" aria-label="Requirements to project analysis workflow">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-semibold">Requirements progress</h3>
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Requirements workflow help">
                    <CircleHelp className="size-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="text-xs">
                  Agree the selected values, complete department reviews and record customer sign-off before an Admin locks the baseline.
                  {catalogueScopeEnabled && selectedCatalogueCount > 0 && <p className="mt-2">Readiness follows the selected parameter rows and any project-specific requirement rows. Wizard questions are help text; unselected catalogue rows are excluded.</p>}
                </PopoverContent>
              </Popover>
            </div>
            {baselineLocked && <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">LOCKED · Rev {String(sheet?.revision).padStart(2, "0")}</span>}
          </div>
          {selectedCatalogueCount > 0 && catalogueScopeEnabled && (
            <div className="mb-2 rounded-md border border-sky-500/30 bg-sky-500/5 px-2.5 py-2 text-[11px] text-muted-foreground" role="status">
              {parameters.length} selected parameters · {reviewScopeSummary}
            </div>
          )}
          {shouldShowCatalogueScopeWarning(selectedCatalogueCount, catalogueScopeEnabled, baselineLocked) && (
            <div className="mb-2 rounded-md border border-amber-500/40 bg-amber-500/5 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-200" role="alert">
              {scopeVersionQuery.isPending
                ? "Checking whether Shared TEST has the catalogue-scope update…"
                : "Shared TEST has not confirmed the catalogue-scope update. The legacy 34-field gate remains active, so this selected catalogue set cannot yet be approved or locked."}
            </div>
          )}
          {baselineLocked && sheet?.project_record_id && onOpenAnalysis && (
            <Button className="mb-2" size="sm" variant="outline" onClick={() => onOpenAnalysis(sheet.project_record_id!)}>
              View project progress
            </Button>
          )}
          {baselineLocked && sheet && membership && onOpenDraft && <div className="mb-3 rounded-md border bg-muted/20 p-2.5">
            <h4 className="text-xs font-semibold">Draft deliverables from locked requirements</h4>
            {sheet.project_record_id ? <><div className="mt-2 flex flex-wrap gap-1.5" aria-label="Requirements and verification drafts">
              {lifecycleIntakeOptions.map(option => (
                <Button key={option.type} variant="outline" size="sm" type="button" title={option.label}
                  onClick={()=>onOpenDraft({type:option.type,projectId:sheet.project_record_id!,sheetId:sheet.id,revision:sheet.revision,version:sheet.version})}>
                  {option.shortLabel}
                </Button>
              ))}
            </div><div className="mt-2 grid gap-2 sm:grid-cols-2">
              {hardwareDraftOptions.map(option=>{
                const mapped = new Set(traceHardwareRequirements(sheet,catalogue,option.type).filter(row=>!row.missing).map(row=>row.id)).size;
                return <Button key={option.type} variant="outline" type="button"
                  className="h-auto min-h-11 justify-start whitespace-normal px-2.5 py-1.5 text-left"
                  onClick={()=>onOpenDraft({type:option.type,projectId:sheet.project_record_id!,sheetId:sheet.id,revision:sheet.revision,version:sheet.version})}>
                  <span className="grid gap-0.5"><span className="text-xs font-semibold">{option.label}</span>
                    <span className="text-[10px] font-normal text-muted-foreground">{option.detail}{masterRequirements.isSuccess && ` · ${mapped} locked parameters mapped`}</span></span>
                </Button>;
              })}
            </div></> : <p className="mt-1 text-xs text-muted-foreground">Link or start its project to generate controlled deliverables from this baseline.</p>}
          </div>}
          <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {workflowSteps.map((step, index) => (
              <li key={step.title} className={`min-w-0 rounded-md border px-2.5 py-2 ${step.complete ? "border-emerald-500/35 bg-emerald-500/5" : "border-border/70 bg-background"}`}>
                <div className="flex items-center gap-2">
                  <span className={`grid size-5 shrink-0 place-items-center rounded-full border text-[10px] font-semibold ${step.complete ? "border-emerald-500/50 text-emerald-700 dark:text-emerald-300" : "border-border text-muted-foreground"}`}>{step.complete ? "✓" : index + 1}</span>
                  <span className="truncate text-[11px] font-semibold">{step.title}</span>
                </div>
                <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{step.detail}</p>
              </li>
            ))}
          </ol>
          {sheet && pendingDepartmentReviews.length > 0 && (
            <details className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/5 px-2.5 py-2">
              <summary className="cursor-pointer text-[11px] font-medium">
                Why feasibility is waiting · {pendingDepartmentReviews.length} department reviews across {pendingReviewRequirements} requirements
              </summary>
              <div className="mt-2 grid gap-1 sm:grid-cols-2">
                {pendingDepartmentReviews.map((review) => (
                  <p key={`${review.parameterId}:${review.department}`} className="text-[10px] text-muted-foreground">
                    <strong>{review.department}</strong> · {review.parameterLabel} · {review.status}
                  </p>
                ))}
              </div>
              <Button type="button" size="sm" variant="outline" className="mt-2" onClick={openFeasibilityReviews}>
                Open review rows
              </Button>
            </details>
          )}
        </section>
      )}
      {originalWizardOpen && selectedFeasibilitySource && <div className="relative">
        {(query.isPending || query.isError) && <p className="mb-2 rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 dark:text-amber-200" role="status">
          The guided steps can be used while Shared TEST reconnects. Saved requirements and feasibility actions appear when that connection is available; draft suggestions are not saved until the shared sheet loads.
        </p>}
        {!originalWizardLoaded && !originalWizardError && <p className="absolute inset-x-0 top-2 z-10 mx-auto w-fit rounded-md border bg-background/95 px-3 py-1.5 text-xs text-muted-foreground" role="status">Opening guided requirements…</p>}
        {originalWizardError && <div className="absolute inset-x-3 top-3 z-10 mx-auto flex w-fit items-center gap-2 rounded-md border border-destructive/30 bg-background/95 px-3 py-2 text-xs text-destructive" role="alert">
          <span>The guided wizard did not load.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => { setOriginalWizardError(false); setOriginalWizardLoaded(false); originalWizard.current?.contentWindow?.location.reload(); }}>Retry</Button>
        </div>}
        <iframe
          key={sourceId} ref={originalWizard}
          onLoad={() => { setOriginalWizardError(false); setOriginalWizardLoaded(true); postWizardContext(); }}
          onError={() => { setOriginalWizardLoaded(false); setOriginalWizardError(true); }}
          title="Seven-step graphical requirement intake"
          data-requirements-wizard=""
          src={`/auto-guided-requirement-wizard.html?portal=1&bridge=${encodeURIComponent(wizardBridge)}&styles=${encodeURIComponent(portalWizardStylesUrl)}`}
          className="block h-[78dvh] min-h-[32rem] w-full rounded-lg border border-border bg-background"
        />
      </div>}
      {query.isPending && <p className="text-xs" role="status">Loading saved inputs from Shared TEST…</p>}
      {query.error && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          <span>Shared TEST could not load saved requirements: {query.error instanceof Error ? query.error.message : "Unable to load"}. No local save is used.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-xs text-emerald-600">
          {notice}
        </p>
      )}
      {!sheet && sourceId && !query.isPending && !query.error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-3">
          <div>
            <p className="text-xs font-medium">No input sheet yet</p>
            <p className="text-[11px] text-muted-foreground">
              Start the shared feasibility sheet for this entry.
            </p>
          </div>
          {["admin", "department_lead"].includes(effectiveMembership.role) && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Scope</span>
              <div className="inline-flex rounded-md bg-muted p-0.5" role="group" aria-label="Project scope">
                {(["Client", "Internal"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={scope === value}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${scope === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                    onClick={() => setScope(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <Button size="sm" disabled={busy} onClick={() => void save("create", { sourceId, scope })}>
                Start sheet
              </Button>
            </div>
          )}
        </div>
      )}
      {!sourceId && !query.isPending && !query.error && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">All permitted project inputs</h3>
              <p className="text-xs text-muted-foreground">One shared sheet holds requirements and every assigned department’s assessment.</p>
            </div>
            <span className="text-xs text-muted-foreground">{savedSheets.length} saved {savedSheets.length === 1 ? "sheet" : "sheets"}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Ready", portfolioTotals.ready],
              ["Missing", portfolioTotals.missing],
              ["Reviews due", portfolioTotals.pending],
              ["Blocked", portfolioTotals.blocked],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border border-border/60 bg-card px-3 py-2">
                <p className="text-[11px] text-muted-foreground">{label}</p>
                <p className="text-base font-semibold leading-tight">{value}</p>
              </div>
            ))}
          </div>
          {savedSheets.length ? (
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {savedSheets.map((saved) => {
                const source = sources.find((record) => record.id === saved.source_record_id || record.id === saved.project_record_id) ?? saved.source_record ?? saved.project_record;
                const readiness = inputReadiness(saved.parameter_values, inputParametersForSheet(saved.custom_parameters, catalogueScopeEnabled));
                return (
                  <article key={saved.id} className="rounded-lg border border-border/70 bg-card p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs text-primary">{source?.reference || "Enquiry / project"}</p>
                        <h4 className="truncate text-sm font-medium">{source?.title || "Linked source unavailable"}</h4>
                        {source && "archived" in source && source.archived && <p className="text-[10px] text-muted-foreground">Archived source</p>}
                      </div>
                      <span className="shrink-0 rounded border px-2 py-0.5 text-[10px]">{saved.status}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{saved.scope} · Rev {String(saved.revision).padStart(2, "0")} · {readiness.ready}/{readiness.total} ready · {readiness.pending} awaiting review · {readiness.missing} missing</p>
                  <Button size="sm" variant="outline" onClick={() => { const id = saved.project_record_id || saved.source_record_id; setSourceId(id); onSelectProject?.(id); setFilter(""); }}>Open shared sheet</Button>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">No saved input sheets are available yet. Select an enquiry, opportunity or project below to start one. Nothing needs to be entered twice.</p>
          )}
          <details className="rounded-lg border border-border/70 bg-card">
            <summary className="cursor-pointer px-3 py-2 text-xs font-medium">Enquiries and projects without a sheet ({availableSources.length})</summary>
            <div className="space-y-2 border-t border-border/50 p-3">
              <input className={field} aria-label="Search enquiries and projects" placeholder="Search code, title or client…" value={filter} onChange={(event) => setFilter(event.target.value)} />
              {availableSources.length ? availableSources.map((record) => (
                <div key={record.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/50 p-2">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs text-primary">{record.reference}</p>
                    <p className="truncate text-xs">{record.title} <span className="text-muted-foreground">· {record.type}</span></p>
                  </div>
                  <Button size="sm" variant="outline" disabled={busy || !["admin", "department_lead"].includes(effectiveMembership.role)} onClick={() => { setSourceId(record.id); onSelectProject?.(record.id); setScope(inferScope(record)); setFilter(""); }}>
                    Select to start
                  </Button>
                </div>
              )) : <p className="text-xs text-muted-foreground">No unstarted records match this search.</p>}
            </div>
          </details>
        </div>
      )}
      {sheet && (
        <>
          {editable && effectiveMembership.role === "admin" && (
            <label className="grid gap-1 text-xs">
              Input coordinator (department lead)
              <select
                className={field}
                value={sheet.input_owner_id}
                disabled={busy}
                onChange={(e) => void save("assign_owner", { ownerId: e.target.value })}
              >
                <option value={sheet.input_owner_id}>
                  {people.data?.members.find((m) => m.id === sheet.input_owner_id)?.display_name ||
                    "Current coordinator"}
                </option>
                {people.data?.members
                  .filter((m) => m.role === "department_lead" && m.id !== sheet.input_owner_id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {baselineLocked ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-emerald-500/35 bg-emerald-500/5 px-3 py-2 text-xs" role="status">
              <span className="font-semibold text-emerald-800 dark:text-emerald-200">Requirements approved and frozen · Rev {String(sheet.revision).padStart(2, "0")}</span>
              <span className="text-muted-foreground">Department feasibility and required sign-off were completed before lock. This baseline has no pending requirement reviews.</span>
            </div>
          ) : originalWizardOpen && !sheet.custom_parameters.length && !showOtherRequirements ? <p className="text-xs text-muted-foreground">Select requirements in the wizard to begin review.</p> : (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
              {[
                ["Missing inputs", stats.missing],
                ["Awaiting agreed value", stats.awaitingAgreement],
                ["Blocked / conditional", stats.blocked],
                ["Requirements not ready", stats.pending],
                ["Ready parameters", stats.ready],
              ].map(([label, n]) => (
                <div className="rounded-lg border p-3" key={label}>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-xl font-semibold">{n}</p>
                </div>
              ))}
            </div>
          )}
          {membership && sheet.status === "Draft" && (
            <details className="space-y-3 rounded-lg border border-border bg-card p-3">
              <summary className="cursor-pointer text-xs font-semibold">Budget and task schedule</summary>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Feasibility budget and lifecycle task plan</h3>
                  <p className="text-xs text-muted-foreground">Admin sets each stage’s default duration. During feasibility, department leads estimate their assigned tasks and schedule them inside the applicable stage window.</p>
                </div>
                <span className="rounded border border-amber-500/30 bg-amber-500/5 px-2 py-1 text-[10px] font-medium text-amber-800 dark:text-amber-200">Estimate only · no spend approval</span>
              </div>
              {(effectiveMembership.role === "admin" || dept === "FIN") && Object.keys(visibleEstimates).length > 0 && (
                <div className="rounded border border-border p-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold">Visible departmental estimate subtotal</span>
                    <span className="font-mono font-semibold">{visibleEstimates[Object.keys(visibleEstimates)[0]!]!.currency} {estimateTotal.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                    {Object.entries(visibleEstimates).map(([code, value]) => <span key={code} className="rounded bg-muted px-2 py-1">{code} · {value.engineeringHours} h · {Object.keys(value.taskPlan).length} lifecycle tasks</span>)}
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground">Subtotal includes BOM, reusable/consumable materials, lab and tooling. Engineering effort remains in hours until approved role rates are configured.</p>
                </div>
              )}
              {effectiveMembership.role === "department_lead" && estimateDept && (
                <>
                  {estimateDepartments.length > 1 && <label className="grid max-w-sm gap-1 text-xs">Work as configured department role<select aria-label="Feasibility department role" className={field} value={estimateDept} onChange={event => setEstimateDepartmentCode(event.target.value)}>{estimateDepartments.map(code => <option key={code} value={code}>{people.data?.departments.find(department => department.code === code)?.name || code} · {code}</option>)}</select></label>}
                  {departmentRoles.error && <p role="status" className="text-[10px] text-amber-700 dark:text-amber-300">Additional department roles could not be loaded; only your primary department is available until Settings reconnects.</p>}
                  <p className="text-xs font-medium">{estimateDept} · {departmentLifecycleTasks.length} configured lifecycle tasks · {Object.values(estimateDraft?.taskPlan ?? {}).reduce((sum, plan) => sum + plan.effortHours, 0)} estimated engineering hours</p>
                  {!recordedTrack && selectedFeasibilitySource && <p role="status" className="text-[11px] text-muted-foreground">No engineering track is recorded yet. These are provisional tasks across configured candidate tracks; the saved track will filter out stages that do not apply.</p>}
                  <p className="text-[10px] text-muted-foreground" aria-label="Phase duration planning reference">Phase duration ranges remain Admin planning targets; task offsets below are relative to their own stage duration.</p>
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                    <label className="grid gap-1 text-[10px] text-muted-foreground">Preliminary BOM cost ({estimateDraft?.currency || "INR"})<input aria-label="Preliminary BOM estimate" className={field} type="number" min="0" step="0.01" value={estimateDraft?.preliminaryBomCost ?? 0} onChange={(event) => setEstimateDraft((current) => current ? { ...current, preliminaryBomCost: Number(event.target.value) || 0 } : current)} /></label>
                    <label className="grid gap-1 text-[10px] text-muted-foreground">Reusable material value ({estimateDraft?.currency || "INR"})<input aria-label="Reusable material estimate" className={field} type="number" min="0" step="0.01" value={estimateDraft?.reusableMaterialValue ?? 0} onChange={(event) => setEstimateDraft((current) => current ? { ...current, reusableMaterialValue: Number(event.target.value) || 0 } : current)} /></label>
                    <label className="grid gap-1 text-[10px] text-muted-foreground">Consumables ({estimateDraft?.currency || "INR"})<input aria-label="Consumable estimate" className={field} type="number" min="0" step="0.01" value={estimateDraft?.consumableCost ?? 0} onChange={(event) => setEstimateDraft((current) => current ? { ...current, consumableCost: Number(event.target.value) || 0 } : current)} /></label>
                    <label className="grid gap-1 text-[10px] text-muted-foreground">Lab / certification fees ({estimateDraft?.currency || "INR"})<input aria-label="Lab and certification estimate" className={field} type="number" min="0" step="0.01" value={estimateDraft?.labCertificationFees ?? 0} onChange={(event) => setEstimateDraft((current) => current ? { ...current, labCertificationFees: Number(event.target.value) || 0 } : current)} /></label>
                    <label className="grid gap-1 text-[10px] text-muted-foreground">Tooling CapEx ({estimateDraft?.currency || "INR"})<input aria-label="Tooling capital expenditure estimate" className={field} type="number" min="0" step="0.01" value={estimateDraft?.toolingCapex ?? 0} onChange={(event) => setEstimateDraft((current) => current ? { ...current, toolingCapex: Number(event.target.value) || 0 } : current)} /></label>
                  </div>
                  {departmentLifecycleTasks.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium">Tasks are auto-planned within their own stage duration; lead can edit effort and timing</p>
                        <button type="button" className="rounded border px-2 py-1 text-xs" onClick={() => { setEstimateDraft((current) => current ? { ...current, ...(lifecycle.data?.revision?.id ? { lifecycleRevisionId: lifecycle.data.revision.id } : {}), stageDurationDays: defaultStageDurationDays, taskPlan: autoPlanFeasibilityTasks(defaultStageDurationDays) } : current); setEstimateScheduleReviewed(true); }}>Auto-plan tasks</button>
                      </div>
                      {estimateReview?.requiresReview && <div className="space-y-2 rounded border border-amber-500/40 bg-amber-500/10 p-2 text-xs"><p role="status">Lifecycle settings changed{estimateReview.changedStageCodes.length ? ` for ${estimateReview.changedStageCodes.join(", ")}` : ""}. Saved task timings are preserved. Review each task against the current Admin stage window, or choose “Auto-plan tasks” to propose a fresh schedule.</p><label className="flex items-start gap-2"><input aria-label="Confirm feasibility task schedule review" type="checkbox" checked={estimateScheduleReviewed} onChange={event => setEstimateScheduleReviewed(event.target.checked)} /><span>I reviewed this department’s task timeline against the current lifecycle settings.</span></label></div>}
                      {COMPANY_PHASES.map(([phase, label]) => {
                        const phaseStages = [...new Set(departmentLifecycleTasks.filter(({ stage }) => stage.phase === phase).map(({ stage }) => stage.code))];
                        if (!phaseStages.length) return null;
                        return <details key={phase} open={phase === "TG_0"} className="rounded border border-border">
                          <summary className="cursor-pointer bg-muted/40 px-3 py-2 text-xs font-medium">{phase.replace("TG_", "Phase ")} · {label} · {phaseStages.length} stages</summary>
                          <div className="space-y-2 p-2">
                            {phaseStages.map((stageCode) => {
                              const items = departmentLifecycleTasks.filter(({ stage }) => stage.code === stageCode);
                              const stage = items[0]!.stage;
                              const days = defaultStageDurationDays[stage.code] ?? 1;
                              const sla = phaseDurationDefaults[phase].taskSlaMinHours;
                              return <details key={stage.code} open className="rounded border border-border">
                                <summary className="cursor-pointer px-3 py-2 text-xs">{stage.code} · {stage.name} · Admin default {days} working days · {items.length} tasks</summary>
                                <div className="overflow-x-auto">
                                  <table className="w-full min-w-[620px] text-left text-xs">
                                    <thead className="bg-muted/50"><tr><th className="p-2">Task</th><th>Effort (h)</th><th>Start offset (days)</th><th>Duration (days)</th></tr></thead>
                                    <tbody>{items.map(({ task, key }) => {
                                      const plan = estimateDraft?.taskPlan[key] ?? { stageCode: stage.code, phase, effortHours: task.estimatedHoursMin ?? sla, startOffsetDays: 0, durationDays: 1 };
                                      const updatePlan = (patch: Partial<typeof plan>) => setEstimateDraft((current) => current ? { ...current, taskPlan: { ...current.taskPlan, [key]: { ...plan, ...patch, stageCode: stage.code, phase } } } : current);
                                      return <tr className="border-t border-border" key={key}>
                                        <td className="p-2" title={task.description}>{task.title}</td>
                                        <td><input aria-label={`${stage.code} ${task.title} estimated effort hours`} className={`${field} min-w-20`} type="number" min="1" value={plan.effortHours} onChange={(event) => updatePlan({ effortHours: Number(event.target.value) || 0 })} /></td>
                                        <td><input aria-label={`${stage.code} ${task.title} start offset days`} className={`${field} min-w-20`} type="number" min="0" max={Math.max(0, days - 1)} value={plan.startOffsetDays} onChange={(event) => updatePlan({ startOffsetDays: Number(event.target.value) || 0 })} /></td>
                                        <td><input aria-label={`${stage.code} ${task.title} duration days`} className={`${field} min-w-20`} type="number" min="1" max={days} value={plan.durationDays} onChange={(event) => updatePlan({ durationDays: Number(event.target.value) || 0 })} /></td>
                                      </tr>;
                                    })}</tbody>
                                  </table>
                                </div>
                              </details>;
                            })}
                          </div>
                        </details>;
                      })}
                    </div>
                  )}
                  <label className="grid gap-1 text-[10px] text-muted-foreground">Assumptions / exclusions<textarea aria-label="Feasibility estimate assumptions" className={field} rows={2} maxLength={2000} value={estimateDraft?.assumptions || ""} onChange={(event) => setEstimateDraft((current) => current ? { ...current, assumptions: event.target.value } : current)} /></label>
                  <Button size="sm" disabled={estimateBusy || !estimateDraft || !departmentLifecycleTasks.length || Boolean(estimateReview?.requiresReview && !estimateScheduleReviewed)} onClick={() => void saveFeasibilityEstimate()}>{estimateBusy ? "Saving estimate…" : estimateForDepartment ? "Update department estimate" : "Save department estimate"}</Button>
                </>
              )}
              {effectiveMembership.role !== "department_lead" && effectiveMembership.role !== "admin" && <p className="text-xs text-muted-foreground">Finance reviews the department estimates.</p>}
            </details>
          )}
          {editable && inputOwner && <p role="status" className="text-[11px] text-muted-foreground">{busy ? "Saving to shared project inputs…" : autoSavePaused ? "Local changes only · review before saving to the shared sheet." : inputDraftDirty ? "Local draft · waiting for shared save…" : `Shared sheet · v${sheet.version} · autosave on`}{draftRecoveryError ? ` ${draftRecoveryError}` : ""}</p>}
          {editable && inputOwner && inputDraftDirty && autoSavePaused && !busy && <Button variant="outline" size="sm" onClick={() => {
            if (!window.confirm("Discard unsaved local input changes and show the current shared values?")) return;
            try { localStorage.removeItem(draftKey); } catch { setError("Cannot clear local recovery data."); return; }
            inputDraftSheetId.current = "";
            setInputDraftDirty(false);
          }}>Use shared values</Button>}
          {shortlist.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2" role="status" aria-label="Graphical wizard selection">
            <p className="m-0 text-xs"><strong>{shortlist.length} selected parameter{shortlist.length === 1 ? "" : "s"}</strong> ready for the shared requirements draft. Review them below; values still need agreement.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setOriginalWizardOpen(true)}>Review in graphical wizard</Button>
              <Button type="button" size="sm" disabled={busy || !masterRequirements.isSuccess || !canImportRequirements || !membership || !dept || (sheet && !editable)} onClick={() => void confirmShortlist()}>{busy ? "Adding…" : "Add to requirements"}</Button>
            </div>
          </div>}

          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={showOtherRequirements} onChange={(event) => { setShowOtherRequirements(event.target.checked); setSection("All"); }} />
              Include other sheet fields
            </label>
            <input
              aria-label="Search input parameters"
              className={`${field} flex-1 min-w-40`}
              placeholder="Search parameters or requirements…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <select
              aria-label="Parameter section"
              className="rounded border bg-background p-2 text-xs max-w-64"
              value={section}
              onChange={(e) => setSection(e.target.value)}
            >
              {["All", ...new Set(parameters.map((p) => p.section))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select aria-label="Department responsibility" className="max-w-56 rounded border bg-background p-2 text-xs" value={visibleDepartment} onChange={(event) => { setDepartmentView(event.target.value); setReuseParameterId(""); }}>
              <option value="All">All departments · {parameters.length}</option>
              {departments.map((code) => {
                const count = parameters.filter((p) => [p.lead, ...p.reviewers, ...p.consumers].includes(code)).length;
                const leadCount = parameters.filter((p) => p.lead === code).length;
                const reviewCount = parameters.filter((p) => p.reviewers.includes(code)).length;
                return <option key={code} value={code}>{code} · {count} related ({leadCount} lead / {reviewCount} review)</option>;
              })}
            </select>
            {editable && inputOwner && (
              <Button size="sm" disabled={busy || changedInputCount === 0} onClick={() => void saveQuickInputs()}>
                {busy ? "Saving…" : `Save inputs${changedInputCount ? ` · ${changedInputCount}` : ""}`}
              </Button>
            )}
            {editable && effectiveMembership.role !== "viewer" && changedAssessmentCount > 0 && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void saveDepartmentInputs()}>
                {busy ? "Saving…" : `Save ${estimateDept} updates · ${changedAssessmentCount}`}
              </Button>
            )}
          </div>
          {visibleDepartment !== "All" && <p className="text-xs font-medium">{visibleDepartment} specifications · {rows.length} shown</p>}
          {rows.length === 0 && <p className="text-xs text-muted-foreground">No specifications match this view.</p>}
          {membership && editable && inputOwner && draftMatchesSheet && (
            <details className="rounded-lg border border-border/70 bg-card px-3 py-2">
              <summary className="cursor-pointer text-xs font-semibold">Use an existing PCB, harness or case</summary>
              <p className="my-2 text-xs text-muted-foreground">Choose a specification and cite a saved design revision. Enter the proposed value after reviewing the design.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <SharedMasterSelect label="Specification to seed" value={reuseParameterId} onChange={setReuseParameterId}
                  options={rows.filter((p) => !quickInputsDraft[p.id]?.source.trim()).map((p) => ({ value: p.id, label: p.label }))} />
                <SharedMasterSelect label="Saved design revision" value="" options={reuseOptions}
                  disabled={busy || !rows.some((p) => p.id === reuseParameterId) || Boolean(quickInputsDraft[reuseParameterId]?.source.trim())}
                  onChange={(id) => {
                    const asset = reuseOptions.find((option) => option.value === id);
                    if (!asset) return;
                    const current = quickInputsDraft[reuseParameterId] || { input: "", source: "", finalValue: "" };
                    if (current.source.trim()) return;
                    if (!editedInputIds.current.size) inputBaseVersion.current = sheet.version;
                    editedInputIds.current.add(reuseParameterId);
                    inputEditGeneration.current++;
                    setInputDraftDirty(true);
                    setQuickInputsDraft((prev) => ({
                      ...prev,
                      [reuseParameterId]: { ...current, source: `Asset ${asset.value} · ${asset.label}`.slice(0, 500) },
                    }));
                    setReuseParameterId("");
                    setNotice("Design revision added as the draft specification source.");
                  }} />
              </div>
              {lifecycle.isError && <p className="mt-2 text-xs text-destructive">The shared design catalog could not be loaded.</p>}
            </details>
          )}
          <div id="requirement-entries" className="space-y-2 scroll-mt-4">
            {rows.map((p, rowIndex) => {
              const row = sheet.parameter_values[p.id] || emptyRow;
              const displayLabel = requirementDisplayLabel(p.label, p.hint);
              const displaySection = p.section === "Additional Department Questions" ? "Requirement parameters & project fields" : p.section;
              const guidingQuestion = /Guiding question:\s*([^\n]+)/i.exec(p.hint)?.[1];
              const showSection = rowIndex === 0 || rows[rowIndex - 1]?.section !== p.section;
              const finalValueIssue = inputFinalValueIssue(p, row.finalValue);
              const assigned = [p.lead, ...p.reviewers].filter((code) => visibleDepartment === "All" || code === visibleDepartment);
              const inputDraft = quickInputsDraft[p.id] || { input: "", source: "", finalValue: "" };
              return (
                <article key={p.id} className="rounded-lg border border-border/70 bg-card p-3">
                  <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] text-muted-foreground">{showSection && <><span>{displaySection}</span> · </>}Primary {p.lead}{p.reviewers.length ? ` · Review ${p.reviewers.join(", ")}` : ""}</p>
                      <h3 className="text-sm font-semibold">{displayLabel}</h3>
                      {p.hint.trim() && (
                        <details className="mt-1 w-fit">
                          <summary
                            className="flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden"
                            aria-label={guidingQuestion ? `Guiding question: ${guidingQuestion}` : `Show guidance for ${displayLabel}`}
                            title={guidingQuestion || "Show requirement guidance"}
                          >
                            <CircleHelp className="h-4 w-4" aria-hidden="true" />
                            <span className="sr-only">Requirement guidance</span>
                          </summary>
                          <p className="mt-1 max-w-2xl whitespace-pre-line rounded-md border bg-muted/30 p-2 text-[11px] text-muted-foreground">{p.hint}</p>
                        </details>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded border px-2 py-0.5 text-[10px]">{row.required === false ? "Not required" : finalValueIssue ? "Final value needs correction" : row.finalValue ? "Value agreed" : row.input?.trim() ? "Input received · awaiting agreement" : "Input pending"}</span>
                    </div>
                  </div>
                  <SmartParameterField
                    parameterId={p.id}
                    label={displayLabel}
                    section={p.section}
                    hint={p.hint}
                    inputDraft={inputDraft}
                    disabled={!editable || !inputOwner}
                    baselineFrozen={baselineLocked}
                    onChange={(patch) => {
                      if (!editedInputIds.current.size) inputBaseVersion.current = sheet.version;
                      editedInputIds.current.add(p.id);
                      inputEditGeneration.current++;
                      setInputDraftDirty(true);
                      setQuickInputsDraft((prev) => ({
                        ...prev,
                        [p.id]: {
                          ...inputDraft,
                          ...(patch.input !== undefined ? { input: patch.input } : {}),
                          ...(patch.source !== undefined ? { source: patch.source } : {}),
                          ...(patch.finalValue !== undefined ? { finalValue: patch.finalValue } : {}),
                        },
                      }));
                    }}
                  />
                  {finalValueIssue && <p className="mt-1 text-[11px] text-destructive" role="alert">{finalValueIssue}</p>}
                  {row.required === false && <p className="mt-1 text-[10px] text-muted-foreground">Excluded: {(row as ParameterValue & { exclusionReason?: string }).exclusionReason}</p>}
                  <details open={visibleDepartment !== "All" && assigned.includes(visibleDepartment) ? true : undefined} className="mt-2 rounded border border-border/50 px-2.5 py-2">
                    <summary className="cursor-pointer text-[11px] font-medium">Department inputs & comments · {assigned.length} responsible / review teams</summary>
                    <p className="mt-2 text-[10px] text-muted-foreground">Dependent teams: {p.consumers.join(", ") || "None listed"}</p>
                    {assigned.map((code) => {
                      const response = row.responses[code];
                      const canAssess = code === estimateDept && canAssessInputDepartment(p, estimateDept, effectiveMembership.role, editable) && estimateDepartments.includes(estimateDept);
                      const canQuery = code === estimateDept && p.lead !== estimateDept && p.reviewers.includes(estimateDept) && editable && effectiveMembership.role !== "department_lead" && estimateDepartments.includes(estimateDept);
                      const responseDraft = assessmentDrafts[p.id] || { ...emptyResponse, ...response };
                      return (
                        <div className="mt-2 border-t border-border/50 pt-2" key={code}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-medium">{code} · {response?.status || "Awaiting assessment"}{response?.reviewedBy ? " · Reviewed" : ""}{p.lead === code ? " · Primary owner" : " · Reviewer"}</p>
                            {canAssess && response && response.status !== "Pending" && !response.reviewedBy && <Button size="sm" variant="outline" disabled={busy} onClick={() => void save("review_response", { parameterId: p.id, department: estimateDept })}>Confirm department review</Button>}
                          </div>
                          {canAssess && <div className="mt-2 grid gap-2 md:grid-cols-2">
                            <label className="grid gap-1 text-[10px] text-muted-foreground">Department feasibility
                              <select className={field} value={responseDraft.status} onChange={(event) => { setAssessmentDraftDirty(true); setAssessmentDrafts((prev) => ({ ...prev, [p.id]: { ...responseDraft, status: event.target.value as ParameterResponse["status"] } })); }}>
                                {FEASIBILITY_STATES.map((value) => <option key={value}>{value}</option>)}
                              </select>
                            </label>
                            <div className="grid gap-1 text-[10px] text-muted-foreground">
                              <SharedMasterSelect label="Responsible member" value={responseDraft.ownerId} options={members.map((member) => ({ value: member.id, label: member.display_name || member.id }))} onChange={(ownerId) => { setAssessmentDraftDirty(true); setAssessmentDrafts((prev) => ({ ...prev, [p.id]: { ...responseDraft, ownerId } })); }} />
                            </div>
                          </div>}
                          {(canAssess || canQuery) ? <div className="mt-2 grid gap-2 md:grid-cols-2">
                            <label className="grid gap-1 text-[10px] text-muted-foreground">{canAssess ? "Department assessment / comments" : "Review question / comment"}
                              <textarea rows={2} className={field} placeholder={canAssess ? "Feasibility, constraints, assumptions or clarification needed" : "Ask the responsible department a question or add a review comment"} value={responseDraft.remarks} onChange={(event) => { setAssessmentDraftDirty(true); setAssessmentDrafts((prev) => ({ ...prev, [p.id]: { ...responseDraft, remarks: event.target.value } })); }} />
                            </label>
                            <div className="grid gap-2">
                              <label className="grid gap-1 text-[10px] text-muted-foreground">Evidence reference
                                <textarea rows={1} className={field} placeholder="Document or record reference" value={responseDraft.evidence} onChange={(event) => { setAssessmentDraftDirty(true); setAssessmentDrafts((prev) => ({ ...prev, [p.id]: { ...responseDraft, evidence: event.target.value } })); }} />
                              </label>
                              {canAssess && <label className="grid gap-1 text-[10px] text-muted-foreground">Target date
                                <input type="date" className={field} value={responseDraft.dueDate} onChange={(event) => { setAssessmentDraftDirty(true); setAssessmentDrafts((prev) => ({ ...prev, [p.id]: { ...responseDraft, dueDate: event.target.value } })); }} />
                              </label>}
                            </div>
                          </div> : <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{response?.remarks || "No department comment yet."}</p>}
                          {response?.ownerId && <p className="mt-1 text-[10px]">Owner: {people.data?.members.find((m) => m.id === response.ownerId)?.display_name || "Assigned member"}</p>}
                          {response?.dueDate && <p className="text-[10px]">Target: {response.dueDate}</p>}
                        </div>
                      );
                    })}
                  </details>
                </article>
              );
            })}
            {!rows.length && <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">No parameters match these filters.</p>}
            <div className="flex justify-end gap-2">
              {editable && effectiveMembership.role !== "viewer" && changedAssessmentCount > 0 && <Button variant="outline" disabled={busy} onClick={() => void saveDepartmentInputs()}>{busy ? "Saving…" : `Save ${estimateDept} ${effectiveMembership.role === "department_lead" ? "assessments" : "comments"} · ${changedAssessmentCount}`}</Button>}
              {editable && inputOwner && <Button disabled={busy || changedInputCount === 0} onClick={() => void saveQuickInputs()}>{busy ? "Saving…" : `Save project inputs${changedInputCount ? ` · ${changedInputCount} changed` : ""}`}</Button>}
            </div>
          </div>
          {/* Previous table view replaced by the inline shared input cards.
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-left">
                <tr>
                  {[
                    "Parameter / responsibility",
                    "Project / client input & source",
                    "Department assessment & comments",
                    "Final agreed value",
                    "Details",
                  ].map((t) => (
                    <th className="p-3" key={t}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const row = sheet.parameter_values[p.id] || emptyRow;
                  const displayLabel = requirementDisplayLabel(p.label, p.hint);
                  const assigned = [p.lead, ...p.reviewers];
                  return (
                    <tr key={p.id} className="border-t align-top">
                      <td className="p-3 min-w-48">
                        <p className="text-muted-foreground text-[10px]">{p.section}</p>
                        <p className="font-semibold">{displayLabel}</p>
                        <p>Primary: {p.lead}</p>
                        <p className="text-muted-foreground">Review: {p.reviewers.join(", ")}</p>
                      </td>
                      <td className="p-3 min-w-48 whitespace-pre-wrap">
                        {row.input || (
                          <span className="text-muted-foreground">To be confirmed</span>
                        )}
                        {row.source && (
                          <p className="mt-1 text-muted-foreground">Source: {row.source}</p>
                        )}
                        {row.required === false && (
                          <p>
                            Excluded:{" "}
                            {(row as ParameterValue & { exclusionReason?: string }).exclusionReason}
                          </p>
                        )}
                      </td>
                      <td className="p-3 min-w-48 space-y-1">
                        {assigned.map((d) => (
                          <p key={d} className="mb-1">
                            {d}: {row.responses[d]?.status || "Pending"}
                            {row.responses[d]?.reviewedBy ? " · Reviewed" : ""}
                            {row.responses[d]?.remarks && <span className="block max-w-64 truncate text-muted-foreground">{row.responses[d]?.remarks}</span>}
                          </p>
                        ))}
                      </td>
                      <td className="p-3 min-w-40 whitespace-pre-wrap">
                        {row.finalValue || "Not agreed"}
                      </td>
                      <td className="p-3 min-w-64">
                        <details>
                          <summary className="cursor-pointer font-medium">
                            Requirements & assessments
                          </summary>
                          <p className="mt-2 text-muted-foreground">{p.hint}</p>
                          <p className="mt-1">Dependent teams: {p.consumers.join(", ")}</p>
                          {assigned.map((d) => {
                            const response = row.responses[d];
                            return (
                              <div className="mt-2 border-t pt-2" key={d}>
                                <p className="font-medium">
                                  {d} · {response?.status || "Awaiting assessment"}
                                </p>
                                <p className="whitespace-pre-wrap">
                                  {response?.remarks || "No technical remarks yet."}
                                </p>
                                {response?.evidence && <p>Evidence: {response.evidence}</p>}
                                {response?.ownerId && (
                                  <p>
                                    Owner:{" "}
                                    {people.data?.members.find((m) => m.id === response.ownerId)
                                      ?.display_name || "Assigned member"}
                                  </p>
                                )}
                                {response?.dueDate && <p>Target: {response.dueDate}</p>}
                              </div>
                            );
                          })}
                          <div className="mt-2 flex flex-wrap gap-2">
                            {editable && inputOwner && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => edit(p.id, "input")}
                              >
                                Edit requirement
                              </Button>
                            )}
                            {editable && assigned.includes(dept) && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => edit(p.id, "respond")}
                              >
                                My assessment
                              </Button>
                            )}
                            {editable &&
                              assigned.includes(dept) &&
                              effectiveMembership.role === "department_lead" &&
                              row.responses[dept] &&
                              !row.responses[dept]?.reviewedBy && (
                                <Button
                                  size="sm"
                                  disabled={busy}
                                  onClick={() =>
                                    void save("review_response", {
                                      parameterId: p.id,
                                      department: dept,
                                    })
                                  }
                                >
                                  Confirm department review
                                </Button>
                              )}
                          </div>
                        </details>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          */}
          {membership && editable && inputOwner && sheet.scope === "Client" && (
            <div className="rounded border p-3 space-y-2">
              <p className="text-xs font-medium">Client sign-off · signed approval evidence</p>
              <p className="text-xs text-muted-foreground">
                Record the client-signed document or approval record for Admin review. An uploaded SOR supplies requirement evidence. A saved reference still requires Admin review.
              </p>
              <input
                aria-label="Client approval evidence"
                className={field}
                placeholder={sheet.client_evidence || "Signed client document / approval record reference"}
                value={clientEvidence}
                onChange={(e) => setClientEvidence(e.target.value)}
              />
              <Button
                size="sm"
                disabled={busy}
                onClick={() => void save("client_evidence", { evidence: clientEvidence })}
              >
                Save sign-off evidence
              </Button>
            </div>
          )}
          {membership && sheet.scope === "Client" && !editable && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
              <p className="font-medium">Client sign-off evidence on locked baseline</p>
              <p className="mt-1 break-words text-muted-foreground">{sheet.client_evidence || "No evidence reference stored."}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">Evidence reference is retained with this revision. It is not an electronic-signature verification.</p>
            </div>
          )}
          {membership && !sheet.project_record_id && (effectiveMembership.role === "admin" || dept === "SAL") && (
            <div className="flex gap-2">
              <div className="flex-1">
                <SharedMasterSelect
                  label="Link accepted project"
                  options={sources
                    .filter((s) => s.type === "Project" && isSelectableMasterStatus(s.status))
                    .map((s) => ({ value: s.id, label: `${s.reference} · ${s.title}` }))}
                  value={linkId}
                  onChange={setLinkId}
                />
              </div>
              <Button
                disabled={busy || !linkId}
                onClick={() => void save("link_project", { projectId: linkId })}
              >
                Link existing project
              </Button>
            </div>
          )}
          {membership && editable && effectiveMembership.role === "admin" && (
            <div className="space-y-1.5">
              <Button
                disabled={busy || baselineLockBlockers.length > 0}
                onClick={() => void save("approve", {})}
              >
                {busy ? "Locking baseline…" : "Approve & lock baseline"}
              </Button>
              {baselineLockBlockers.length > 0 && (
                <ul aria-label="Baseline lock blockers" className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                  {baselineLockBlockers.map(item => <li key={item}>{item}</li>)}
                </ul>
              )}
            </div>
          )}
          {sheet.status === "Approved" && inputOwner && (
            <div className="flex gap-2">
              <input
                aria-label="Revision reason"
                className={field}
                placeholder="Reason for a new revision"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button
                disabled={busy || reason.trim().length < 5}
                onClick={() => void save("revise", { reason })}
              >
                Start revision
              </Button>
            </div>
          )}
          <details className="rounded border p-3">
            <summary className="cursor-pointer text-xs font-medium">
              Revision & activity history
            </summary>
            {query.data?.events
              .filter((e) => e.sheet_id === sheet.id)
              .map((e) => (
                <div className="mt-2 text-xs" key={e.id}>
                  <p>
                    Rev {e.revision} · {e.action} · {e.actor_name} ·{" "}
                    {new Date(e.created_at).toLocaleString()}
                  </p>
                  {e.action === "approve" && (
                    <details>
                      <summary className="cursor-pointer">Approved specification snapshot</summary>
                      <pre className="overflow-auto whitespace-pre-wrap">
                        {JSON.stringify(e.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              ))}
          </details>
          {sheet.project_record_id && (
            <CustomerChangeRequestsPanel
              membership={membership}
              sheet={sheet}
              departments={people.data?.departments.map(({ code, name }) => ({ code, name })) || []}
            />
          )}
        </>
      )}
      {membership && sheet?.project_record_id && <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card p-3">
        <div><h3 className="text-sm font-semibold">Reusable designs</h3><p className="text-xs text-muted-foreground">Open the shared library with this project selected.</p></div>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpenReusableLibrary(true)}>Open reusable assets</Button>
      </div>}
      {membership && sheet?.project_record_id && openReusableLibrary && <SharedLifecycleWorkspace mode="assets" scopeKey={membership.membershipId} initialProjectId={sheet.project_record_id} onClose={() => setOpenReusableLibrary(false)} />}
      {Object.keys(finalizedMasterValues).length > 0 && <details className="rounded-lg border border-border p-3 text-xs">
        <summary className="cursor-pointer font-semibold">Compare final requirements with reusable revisions</summary>
        <p className="mt-2 text-muted-foreground">Review differences and missing evidence before deciding to reuse, modify or develop a device.</p>
        {reuseOptions.length === 0 && <p className="mt-2">No eligible reusable revisions are visible.</p>}
        {reuseOptions.map((option) => {
          const revision = lifecycle.data?.assets.find((asset) => asset.id === option.value);
          return <details key={option.value} className="mt-2 rounded border border-border p-2">
            <summary className="cursor-pointer font-medium">{option.label}</summary>
            <ul className="mt-1 space-y-1">{compareReusableParameters(finalizedMasterValues, revision?.definition["masterParameters"]).map((row) =>
              <li key={row.id}>{row.id} · {row.required} · {row.declared || "No documented value"} · {row.state}</li>,
            )}</ul>
          </details>;
        })}
      </details>}

      {sorModalOpen && (
        <SmartSorImporterModal
          isOpen={sorModalOpen}
          purpose="inputs"
          customers={(people.data?.customerOptions || []).map((customer) => ({ id: customer.id, code: customer.reference, name: customer.title, status: customer.status }))}
          initialCustomerId={sourceCustomerLink.id || undefined}
          requireCanonicalCustomer={sourceIsClientSalesRecord}
          lockCanonicalCustomer={sourceIsClientSalesRecord && Boolean(sourceCustomerLink.id)}
          initialFile={initialSorFile}
          hideEmbeddedWizard
          initialWizardConfiguration={wizardConfiguration}
          initialEnquiryTitle={selectedFeasibilitySource?.title}
          initialCustomerName={sourceCustomerName}
          inputSourceLabel={selectedFeasibilitySource ? `${selectedFeasibilitySource.reference} · ${selectedFeasibilitySource.title}` : undefined}
          onClose={() => {setSorModalOpen(false);setWizardConfiguration(undefined);if(initialSorFile)onInitialSorFileConsumed?.();}}
          onImportSor={async (sorData, sourceFile) => {
            if (!membership) throw new Error("Sign in to Shared TEST before importing requirements.");
            if (!sourceId) throw new Error("Select an enquiry, opportunity, or project first.");
            if (sheet && (!editable || !inputOwner)) {
              throw new Error("Only the input coordinator can import into an editable Draft sheet.");
            }
            const nominalVoltageMaster = nominalVoltageMasterId;
            const voltageConflict = membership ? sorNominalVoltageConflict(sorData.parameterValues) : undefined;
            if (voltageConflict) throw new Error(voltageConflict);
            const selectedMasterIds = [...new Set(Object.entries(sorData.parameterValues).flatMap(([key, value]) => {
              if (!value.trim()) return [];
              if (key === "system_voltage" && membership) return [nominalVoltageMaster];
              return /^INT-\d{4}$/.test(key) ? [key] : [];
            }))];
            if (selectedMasterIds.length && (!membership || !dept || !["admin", "department_lead"].includes(effectiveMembership.role))) {
              throw new Error("A scoped department lead must confirm the selected master requirements in the shared sheet.");
            }
            const selectedMaster = selectedMasterIds.length ? await queryClient.fetchQuery({
              queryKey: ["master-requirement-catalogue"],
              queryFn: loadMasterRequirements,
              staleTime: Infinity,
            }) : [];
            const masterById = new Map(selectedMaster.map((entry) => [entry.id, entry]));
            if (selectedMasterIds.some((id) => !masterById.has(id))) {
              throw new Error("One or more selected parameters are unavailable in the master catalogue.");
            }
            let verifiedFileReference = sourceFile && sourceFile === initialSorFile ? initialSorFileReference : undefined;
            const formatTraceOrigin = (key: string) => {
              const trace = sorData.parameterSources?.[key];
              return (
                trace?.sourceType === "wizard" || (!trace && sorData.rawSnippet?.includes("Auto-guided requirements wizard"))
                  ? "Auto-guided requirements wizard draft"
                  : trace?.sourceType === "ocr"
                    ? `SOR OCR (${trace.label}${trace.page ? `, p.${trace.page}` : ""}${trace.line ? `, L${trace.line}` : ""})`
                    : trace
                      ? `SOR (${trace.label}${trace.line ? `, L${trace.line}` : ""})`
                      : "Smart SOR Import"
              );
            };
            const formatTraceSource = (key: string) => {
              const origin = formatTraceOrigin(key);
              const aliasOrigin = key === nominalVoltageMaster && sorData.parameterValues["system_voltage"]?.trim()
                ? formatTraceOrigin("system_voltage") : undefined;
              const fileNote = sourceFile ? ` · ${sourceFile.name}` : "";
              const origins = aliasOrigin && aliasOrigin !== origin ? `${origin} · ${aliasOrigin}` : origin;
              return [verifiedFileReference, `${origins}${fileNote}`, sorData.customerName || "Customer Requirements"].filter(Boolean).join(" · ");
            };

            if (sourceIsClientSalesRecord) {
                const customerId = sorData.customerId;
                const customer = sharedCustomerOptions.find((option) => option.id === customerId && isSelectableMasterStatus(option.status));
                if (!customer) throw new Error("Choose an active Customer from the shared master before importing requirements.");
                const currentRecord = people.data?.records.find((record) => record.id === sourceId);
                if (!currentRecord) throw new Error("The selected shared source record is not available. Reload it before importing.");
                const currentCustomerLink = resolveEditableMasterLink(
                  currentRecord.fields,
                  sharedCustomerOptions,
                  ["customerId", "customer_id", "customerCode", "customer_code"],
                );
                if (currentCustomerLink.id && currentCustomerLink.id !== customer.id) {
                  throw new Error("This source record is now linked to a different Customer. Reload the record and review its current link before importing.");
                }
                if (!currentCustomerLink.id) {
                  await mutateShared({
                    data: {
                      action: "update_record",
                      requestId: createUuid(),
                      payload: {
                        record_id: currentRecord.id,
                        expected_updated_at: currentRecord.updated_at,
                        fields: {
                          ...currentRecord.fields,
                          customerId: customer.id,
                          customer_id: customer.id,
                          customerCode: customer.reference,
                          customer_code: customer.reference,
                          customer: customer.title,
                          customerName: customer.title,
                          customer_name: customer.title,
                        },
                      },
                    },
                  });
                  await queryClient.invalidateQueries({ queryKey: ["shared-test-workspace", effectiveMembership.organizationId, effectiveMembership.membershipId] });
                }
              }
              let activeSheet = sheet;
              if (!activeSheet) {
                try {
                  activeSheet = await write({ data: { action: "create", payload: { sourceId, scope } } });
                } catch (cause) {
                  if (cause instanceof Error && cause.message.includes("INPUT_OWNER_REQUIRED")) {
                    throw new Error("Ask the source record’s department lead or an admin to start the requirement sheet. The sheet coordinator can then import the SOR.");
                  }
                  throw cause;
                }
              }
              if (activeSheet.status !== "Draft") {
                throw new Error("Only Draft sheets can receive requirement suggestions.");
              }
              let sourceFileAttached = Boolean(sourceFile && sourceFile === initialSorFile);
              if (sourceFile && sourceFile !== initialSorFile) {
                if (!selectedFeasibilitySource) throw new Error("Reload the selected source record before attaching its SOR.");
                if (!sourceFile.size || sourceFile.size > 25 * 1024 * 1024) throw new Error("Choose a non-empty SOR file up to 25 MB.");
                const digest = await crypto.subtle.digest("SHA-256", await sourceFile.arrayBuffer());
                const checksum = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
                const uploadKey = `${sourceId}:${checksum}`;
                if (sourceFileUploadRun.current?.key !== uploadKey) {
                  sourceFileUploadRun.current = {
                    key: uploadKey,
                    documentRequestId: createUuid(),
                  };
                }
                const uploadRun = sourceFileUploadRun.current;
                const departmentId = people.data?.departments.find(department => department.code === dept)?.id;
                const sourceDepartmentId = sharedSourceRecord?.department_id || departmentId;
                if (!departmentId || (effectiveMembership.role === "admin" && !sourceDepartmentId)) {
                  throw new Error("The canonical department is unavailable; the SOR source was not attached.");
                }
                const isProjectSource = selectedFeasibilitySource.type === "Project";
                const documentProjectId = isProjectSource ? sourceId : activeSheet.project_record_id;
                const documentScope = isProjectSource
                  ? activeSheet.scope === "Client" ? "client" as const : "internal" as const
                  : documentProjectId ? "internal" as const : "department" as const;
                const registered = uploadRun.documentId
                  ? { id: uploadRun.documentId }
                  : await registerSourceDocument({ data: {
                      requestId: uploadRun.documentRequestId,
                      payload: {
                        title: `SOR source · ${selectedFeasibilitySource.reference} · ${sourceFile.name}`.slice(0, 300),
                        documentType: "Customer SOR",
                        scope: documentScope,
                        departmentId: effectiveMembership.role === "admin" ? sourceDepartmentId! : departmentId,
                        recordId: sourceId,
                        ...(documentProjectId ? { projectId: documentProjectId } : {}),
                      },
                    } });
                uploadRun.documentId = registered.id;
                const upload = await beginSourceFileUpload({ data: {
                  documentId: registered.id,
                  revision: "01",
                  name: sourceFile.name,
                  contentType: sourceFile.type || "application/octet-stream",
                  sizeBytes: sourceFile.size,
                  checksum,
                } });
                uploadRun.fileId = upload.file.id;
                if (!upload.duplicate) {
                  if (!upload.signedUploadUrl) throw new Error("The private SOR upload link is unavailable. Keep the file selected and retry.");
                  const response = await fetch(upload.signedUploadUrl, {
                    method: "PUT",
                    headers: { "Content-Type": sourceFile.type || "application/octet-stream" },
                    body: sourceFile,
                  });
                  if (!response.ok) throw new Error("The private SOR upload did not finish. Keep the file selected and retry.");
                }
                await completeSourceFileUpload({ data: { fileId: upload.file.id } });
                verifiedFileReference = `Vault document ${registered.id} · File ${upload.file.id} · Rev ${upload.file.revision} · SHA-256 ${checksum}`;
                sourceFileAttached = true;
              }
              if (membership) {
                const refreshed = await query.refetch();
                const latestSheet = refreshed.data?.sheets.find(candidate =>
                  candidate.source_record_id === sourceId || candidate.project_record_id === sourceId,
                );
                if (latestSheet) activeSheet = latestSheet;
              }
              let savedCount = 0;
              let skippedExisting = 0;
              for (const [key, val] of Object.entries(sorData.parameterValues)) {
                if (!val.trim()) continue;
                const masterId = key === "system_voltage" ? nominalVoltageMaster : key;
                if (key === "system_voltage" && sorData.parameterValues[nominalVoltageMaster]?.trim()) continue;
                const master = masterById.get(masterId);
                let parameterId = inputParametersForSheet(activeSheet.custom_parameters, catalogueScopeEnabled).find((p) =>
                  master ? p.label.startsWith(`${master.id} · `) : p.id === key,
                )?.id;
                if (!parameterId && master) {
                  const allowed = new Set((people.data?.departments ?? []).map((department) => department.code));
                  activeSheet = await write({ data: { action: "add_parameter", payload: {
                    sheetId: activeSheet.id,
                    expectedVersion: activeSheet.version,
                    label: masterRequirementDisplayLabel(master.id, master.name),
                    hint: [`Guiding question: ${master.name}`, `Trigger: ${master.trigger}`, `Unit: ${master.unit}`, `Standard: ${master.std}`, `Choices / target: ${master.val}`].join("\n"),
                    reviewers: master.depts.filter((code) => code !== dept && code !== "CLIENT" && allowed.has(code)).join(","),
                  } } });
                  parameterId = activeSheet.custom_parameters.find((parameter) => parameter.label.startsWith(`${master.id} · `))?.id;
                  if (!parameterId) throw new Error(`Could not confirm master parameter ${master.id} in the shared sheet.`);
                }
                if (!parameterId) continue;
                const current = activeSheet.parameter_values[parameterId] || emptyRow;
                if (current.input?.trim() || current.finalValue?.trim()) {
                  skippedExisting++;
                  continue;
                }
                activeSheet = await write({
                  data: {
                    action: "input",
                    payload: {
                      sheetId: activeSheet.id,
                      expectedVersion: activeSheet.version,
                      parameterId,
                      input: val.trim(),
                      source: master ? `${master.id} · ${formatTraceSource(key)}` : formatTraceSource(key),
                      finalValue: "",
                      required: current.required !== false,
                      exclusionReason: (current as ParameterValue & { exclusionReason?: string }).exclusionReason || "",
                    },
                  },
                });
                savedCount++;
              }
              await query.refetch();
              const recordLabel = selectedFeasibilitySource
                ? `${selectedFeasibilitySource.reference} · ${selectedFeasibilitySource.title}`
                : sourceId;
              setNotice(
                `Saved ${savedCount} reviewed suggestion${savedCount === 1 ? "" : "s"} to shared Draft sheet (${activeSheet.scope} Rev ${String(activeSheet.revision).padStart(2, "0")}) for ${recordLabel}.${sourceFile ? (sourceFileAttached ? " Original SOR is linked privately to the source record." : " The selected original was already in the shared Vault and was not duplicated.") : ""}${skippedExisting ? ` Preserved ${skippedExisting} existing value(s).` : ""} Nothing was approved or locked.`,
              );
              if (wizardConfiguration) {
                setOriginalWizardOpen(false);
                setWizardConfiguration(undefined);
                window.requestAnimationFrame(() => feasibilityWorkflow.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
              }
              if(initialSorFile)onInitialSorFileConsumed?.();
              return;
          }}
        />
      )}
    </section>
  );
}
