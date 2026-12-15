import { createUuid } from "@/lib/id";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { getSharedTestWorkspace, mutateSharedTestWorkspace } from "@/lib/shared-test.functions";
import { getProjectInputScopeVersion, getProjectInputs } from "@/lib/project-inputs.functions";
import { inputParametersForSheet } from "@/lib/project-inputs";
import type { SharedJson, SharedTestAction, SharedTestSnapshot } from "@/lib/shared-test.schema";
import type { TestMembership } from "@/lib/test-auth.functions";
import { createProjectPartRequest, getSharedInventoryPartCatalog, releaseSharedProjectBom, updateSharedPartCosting } from "@/lib/shared-inventory.functions";
import { isSelectableMasterStatus } from "@/lib/shared-master-options";
import { readLifecycleBaseline, projectLifecycleStages } from "@/lib/lifecycle-baseline";
import { getRecordedProjectTrack, recordedCompletedStageCodes } from "@/lib/canonical-lifecycle";
import { SharedMasterSelect } from "./SharedMasterSelect";
import { Button } from "./ui/button";
import { bomEditorMatchesSavedSource, buildSavedBomDraftLines } from "@/lib/bom-document-source";

const card = "rounded-xl border border-border bg-card p-4";
const text = (value: unknown) => (typeof value === "string" ? value : "");
type WorkspaceRecord = SharedTestSnapshot["records"][number];
type BomLine = { id: string; partId: string; quantity: string; unit: string; referenceDesignator: string; requirementId?: string; requirementLabel?: string; requirementValue?: string };
type PendingPartRequest = {
  requestId: string;
  reference: string;
  payload: Record<string, SharedJson>;
};
export type SharedBomDraftContext = {
  requirementSheet: { id: string; sourceRecordId: string; revision: number; version: number; scope: string };
  requirements: Array<{ label: string; value: string }>;
  bom: { recordId: string; reference: string; title: string; revision: string; lifecycle: string; updatedAt: string; lines: Array<{ partId: string; part: string; mpn: string; quantity: string; unit: string; referenceDesignator: string; requirement?: string }> };
};
const emptyLine = (): BomLine => ({ id: createUuid(), partId: "", quantity: "1", unit: "pcs", referenceDesignator: "" });

export function SharedSupplyChainWorkspace({
  membership,
  view,
  onOpenRecords,
  onOpenOrders,
  onOpenApprovals,
  onOpenDraftHub,
}: {
  membership: TestMembership;
  view: "smart_bom" | "ingestion_gate";
  onOpenRecords: (recordType: string) => void;
  onOpenOrders: () => void;
  onOpenApprovals: () => void;
  onOpenDraftHub: (projectReference?: string, bomContext?: SharedBomDraftContext) => void;
}) {
  const load = useServerFn(getSharedTestWorkspace);
  const loadProjectInputs = useServerFn(getProjectInputs);
  const loadScopeVersion = useServerFn(getProjectInputScopeVersion);
  const loadInventory = useServerFn(getSharedInventoryPartCatalog);
  const write = useServerFn(mutateSharedTestWorkspace);
  const saveCostingRpc = useServerFn(updateSharedPartCosting);
  const createPartRequestRpc = useServerFn(createProjectPartRequest);
  const releaseBomRecord = useServerFn(releaseSharedProjectBom);
  const query = useQuery({
    queryKey: ["shared-test-workspace", membership.organizationId, membership.membershipId],
    queryFn: () => load(), refetchInterval: 15000, retry: false,
  });
  const inventoryQuery = useQuery({
    queryKey: ["shared-inventory-catalog", membership.organizationId, membership.membershipId],
    queryFn: () => loadInventory(), refetchInterval: 30000, retry: false,
  });
  const inputsQuery = useQuery({
    queryKey: ["project-input-sheets", membership.organizationId, membership.membershipId],
    queryFn: () => loadProjectInputs(), retry: false,
  });
  const scopeVersionQuery = useQuery({
    queryKey: ["project-input-scope-version", membership.organizationId, membership.membershipId],
    queryFn: () => loadScopeVersion(), retry: false, staleTime: Infinity,
  });
  const catalogueScopeEnabled = scopeVersionQuery.data === "catalogue-v1";
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedBomId, setSelectedBomId] = useState("");
  const [lines, setLines] = useState<BomLine[]>([emptyLine()]);
  const [requirementPartSelections, setRequirementPartSelections] = useState<Record<string, string>>({});
  const [bomTitle, setBomTitle] = useState("");
  const [partRequestOpen, setPartRequestOpen] = useState(false);
  const [partTitle, setPartTitle] = useState("");
  const [partMpn, setPartMpn] = useState("");
  const [partCategory, setPartCategory] = useState("");
  const [partRequestRequirementId, setPartRequestRequirementId] = useState("");
  const [partUnit, setPartUnit] = useState("pcs");
  const [partNotes, setPartNotes] = useState("");
  const [pendingPartRequest, setPendingPartRequest] = useState<PendingPartRequest | null>(null);
  const [costDrafts, setCostDrafts] = useState<Record<string, { cost: string; currency: string; leadTime: string; supplierId: string }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const data = query.data;
  const projects = data?.records.filter((record) =>
    record.record_type === "Project" && isSelectableMasterStatus(record.status),
  ) ?? [];
  const projectId = projects.some((project) => project.id === selectedProjectId)
    ? selectedProjectId
    : (projects[0]?.id ?? "");
  const project = projects.find((record) => record.id === projectId);
  const projectBaseline = readLifecycleBaseline(text(project?.fields["lifecycleBaseline"]));
  const projectTrack = getRecordedProjectTrack(project?.fields);
  const requiredProjectStages = projectBaseline && projectTrack
    ? projectLifecycleStages(projectBaseline, projectTrack, text(project?.fields["certificationRequired"]) === "true")
    : [];
  const completedProjectStages = new Set(recordedCompletedStageCodes(project?.fields["completedStages"]));
  const incompleteProjectStages = requiredProjectStages.filter((stage) => !completedProjectStages.has(stage.code));
  const openProjectTasks = (data?.tasks ?? []).filter((task) =>
    task.record_id === projectId && !["complete", "completed", "done", "cancelled", "canceled"].includes(task.status.trim().toLowerCase()),
  );
  const approvedRequirementSheet = (inputsQuery.data?.sheets ?? [])
    .filter((sheet) => sheet.project_record_id === projectId && sheet.status === "Approved")
    .sort((left, right) => right.version - left.version)[0];
  const keyPartRequirements = approvedRequirementSheet
    ? inputParametersForSheet(approvedRequirementSheet.custom_parameters, catalogueScopeEnabled).flatMap((parameter) => {
        const response = approvedRequirementSheet.parameter_values[parameter.id];
        const finalValue = response?.finalValue.trim();
        if (!finalValue || response?.required === false || (parameter.lead !== "EHW" && !parameter.consumers.includes("EHW") && !parameter.consumers.includes("PUR"))) return [];
        return [{ id: parameter.id, label: parameter.label, value: finalValue }];
      })
    : [];
  const partRequestRequirement = keyPartRequirements.find((requirement) => requirement.id === partRequestRequirementId);
  const partMasters = data?.partOptions.filter((part) =>
    ["approved", "released"].includes(part.status.trim().toLowerCase()),
  ) ?? [];
  const partAvailability = new Map((inventoryQuery.data?.items ?? []).map((item) => [item.id, item]));
  const partOptions = partMasters.map((part) => {
    const stock = partAvailability.get(part.id);
    return {
      value: part.id,
      label: `${part.reference} · ${part.title}${part.mpn ? ` · ${part.mpn}` : ""}${stock ? ` · available ${stock.available} ${stock.unit}` : ""}`,
    };
  });
  const projectRefs = new Set([project?.id, project?.reference].filter((value): value is string => Boolean(value)));
  const linkedToProject = (record: WorkspaceRecord) =>
    [record.fields["projectId"], record.fields["project_id"], record.fields["project"]].some(
      (value) => typeof value === "string" && projectRefs.has(value),
    );
  const linkedRecords = data?.records.filter(linkedToProject) ?? [];
  const bomRecords = linkedRecords.filter((record) => /\bbom\b|bill of materials/i.test(record.record_type));
  const purchaseRecords = linkedRecords.filter((record) =>
    /purchase order|supplier quotation|goods receipt|supplier invoice/i.test(record.record_type),
  );
  const activeBom = bomRecords.find((record) => record.id === selectedBomId);
  const pendingPartRequests = (data?.records ?? []).filter((record) =>
    record.record_type === "Part" && record.status === "in_review"
      && record.fields["procurementReviewStatus"] === "pending"
      && [record.fields["projectId"], record.fields["project_id"]].includes(projectId)
      && data?.approvals.some((approval) => approval.record_id === record.id && approval.outcome === "pending"
        && approval.reviewer_department_id === data.departments.find((department) => department.code === "PUR")?.id),
  );
  const suppliers = data?.supplierOptions.filter((supplier) =>
    ["approved", "released"].includes(supplier.status.trim().toLowerCase()),
  ) ?? [];
  const canCreatePartRequest = membership.role === "admin"
    || (membership.role === "department_lead" && ["EHW", "FW", "SW", "MECH", "RND"].includes(membership.departmentCode ?? ""));
  const departmentId = data?.departments.find((department) => department.code === (membership.departmentCode || "EHW"))?.id
    ?? data?.departments.find((department) => department.code === "EHW")?.id
    ?? "";

  const linePayload = useMemo(() => lines.map((line) => ({
    partId: line.partId,
    quantityPerUnit: Number(line.quantity),
    unit: line.unit.trim() || "pcs",
    ...(line.referenceDesignator.trim() ? { referenceDesignator: line.referenceDesignator.trim() } : {}),
    ...(line.requirementId ? { requirementId: line.requirementId } : {}),
    ...(line.requirementLabel ? { requirementLabel: line.requirementLabel } : {}),
    ...(line.requirementValue ? { requirementValue: line.requirementValue } : {}),
  })), [lines]);

  const activeBomMatchesSavedSource = Boolean(activeBom && bomEditorMatchesSavedSource(
    bomTitle, activeBom.title, linePayload, activeBom.fields["inventoryLines"],
  ));
  const releaseBlockers = !approvedRequirementSheet
    ? "Approve and lock the current Customer Requirements baseline before release."
    : !projectBaseline || !projectTrack || !requiredProjectStages.length
      ? "Configure and pin this project’s lifecycle baseline and track before release."
      : incompleteProjectStages.length
        ? `${incompleteProjectStages.length} applicable lifecycle stage${incompleteProjectStages.length === 1 ? "" : "s"} remain incomplete.`
        : openProjectTasks.length
          ? `${openProjectTasks.length} project task${openProjectTasks.length === 1 ? " remains" : "s remain"} open or in progress.`
          : !activeBomMatchesSavedSource
            ? "Save the tentative BOM changes and reopen the saved revision before release."
            : lines.some((line) => {
                const part = data?.records.find((item) => item.id === line.partId);
                return !line.partId || !part || part.fields["procurementReviewStatus"] !== "approved" || part.fields["costingStatus"] !== "complete";
              })
              ? "Every saved BOM part must have completed Purchasing approval and costing."
              : "";
  const canReleaseActiveBom = Boolean(activeBom && !busy && !releaseBlockers);

  function loadBom(record: WorkspaceRecord) {
    setSelectedBomId(record.id);
    setBomTitle(record.title);
    const inventoryLines = Array.isArray(record.fields["inventoryLines"]) ? record.fields["inventoryLines"] : [];
    const parsed: BomLine[] = inventoryLines.flatMap((raw) => {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
      const item = raw as Record<string, SharedJson>;
      return [{ id: createUuid(), partId: text(item["partId"]), quantity: text(item["quantityPerUnit"] ?? "1"), unit: text(item["unit"]) || "pcs", referenceDesignator: text(item["referenceDesignator"]), ...(text(item["requirementId"]) ? { requirementId: text(item["requirementId"]) } : {}), ...(text(item["requirementLabel"]) ? { requirementLabel: text(item["requirementLabel"]) } : {}), ...(text(item["requirementValue"]) ? { requirementValue: text(item["requirementValue"]) } : {}) }];
    });
    setLines(parsed.length ? parsed : [emptyLine()]);
  }

  function startNewBom() {
    setSelectedBomId("");
    setBomTitle(project ? `${project.title} · Tentative BOM` : "Tentative BOM");
    setLines([emptyLine()]);
    setRequirementPartSelections({});
    setError("");
    setNotice("");
  }

  function addRequirementPart(requirement: { id: string; label: string; value: string }) {
    const partId = requirementPartSelections[requirement.id];
    if (!partId) return;
    if (lines.some((line) => line.partId === partId)) {
      setNotice("That Inventory Part is already in the BOM; review its existing requirement link.");
      return;
    }
    const part = partAvailability.get(partId);
    setLines((current) => [...current, {
      ...emptyLine(), partId, unit: part?.unit || "pcs",
      requirementId: requirement.id, requirementLabel: requirement.label, requirementValue: requirement.value,
    }]);
    setNotice(`Added the selected Part for “${requirement.label}”. Confirm quantity and fit before saving.`);
  }

  function openBomDocumentDraft() {
    const sheet = approvedRequirementSheet;
    if (!project || !sheet) {
      setError("Approve and lock the linked Customer Requirements baseline before drafting a BOM document.");
      return;
    }
    if (!activeBom) {
      setError("Save the tentative BOM first, then reopen its saved revision to draft a linked document.");
      return;
    }
    const savedInventoryLines = activeBom.fields["inventoryLines"];
    if (!bomEditorMatchesSavedSource(bomTitle, activeBom.title, linePayload, savedInventoryLines)) {
      setError("Save the BOM changes first, then reopen the saved BOM before drafting its document.");
      return;
    }
    const selectablePartIds = new Set(partMasters.map((part) => part.id));
    const savedBomLines = buildSavedBomDraftLines(
      savedInventoryLines,
      (data?.records ?? []).filter((record) => selectablePartIds.has(record.id)),
    );
    if (savedBomLines.invalidLineCount || savedBomLines.unresolvedPartIds.length) {
      setError("The saved BOM has invalid lines or Inventory parts that are no longer approved/released. Refresh and resolve them before drafting.");
      return;
    }
    if (!savedBomLines.lines.length) {
      setError("Add and save at least one Inventory part before drafting the BOM document.");
      return;
    }
    const requirements = Object.entries(sheet.parameter_values).flatMap(([id, value]) => {
      const textValue = value.finalValue.trim();
      if (!textValue) return [];
      const parameter = inputParametersForSheet(sheet.custom_parameters, catalogueScopeEnabled).find((item) => item.id === id);
      return [{ label: parameter?.label ?? id, value: textValue }];
    });
    onOpenDraftHub(project.reference, {
      requirementSheet: { id: sheet.id, sourceRecordId: sheet.source_record_id, revision: sheet.revision, version: sheet.version, scope: sheet.scope },
      requirements,
      bom: {
        recordId: activeBom.id,
        reference: activeBom.reference,
        title: activeBom.title || `${project.title} · Tentative BOM`,
        revision: text(activeBom?.fields["revision"]) || "01",
        lifecycle: text(activeBom?.fields["bomLifecycleState"]) || "tentative",
        updatedAt: activeBom.updated_at,
        lines: savedBomLines.lines,
      },
    });
  }

  async function run(action: SharedTestAction, payload: Record<string, SharedJson>): Promise<string | true | false> {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await write({ data: { action, payload, requestId: createUuid() } }) as { id?: unknown } | null;
      await query.refetch();
      setNotice("Saved to the authenticated shared workspace.");
      return typeof result?.id === "string" ? result.id : true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Shared save failed.");
      await query.refetch();
      return false;
    } finally { setBusy(false); }
  }

  async function saveBom() {
    if (!approvedRequirementSheet) {
      setError("Approve and lock this project's Customer Requirements baseline before saving a BOM revision."); return;
    }
    if (!project || !bomTitle.trim() || !lines.length || linePayload.some((line) => !line.partId || !Number.isFinite(line.quantityPerUnit) || line.quantityPerUnit <= 0)) {
      setError("Choose a project, title, inventory part, and positive quantity for every line."); return;
    }
    const fields: Record<string, SharedJson> = {
      ...(activeBom?.fields ?? {}),
      revision: text(activeBom?.fields["revision"]) || "01",
      projectId: project.id,
      project_id: project.id,
      ...(approvedRequirementSheet ? {
        customerRequirementSheetId: approvedRequirementSheet.id,
        customerRequirementSourceRecordId: approvedRequirementSheet.source_record_id,
        customerRequirementRevision: approvedRequirementSheet.revision,
        customerRequirementVersion: approvedRequirementSheet.version,
        customerRequirementScope: approvedRequirementSheet.scope,
        customerRequirementApprovedAt: approvedRequirementSheet.updated_at,
      } : {}),
      bomLifecycleState: "tentative",
      stage: "tentative",
      inventoryLines: linePayload,
    };
    if (activeBom) {
      const saved = await run("update_record", {
        record_id: activeBom.id, expected_updated_at: activeBom.updated_at,
        fields, notes: activeBom.notes,
      });
      if (saved) setNotice("Tentative BOM revision saved to the shared project record.");
      return;
    }
    const base = project.reference.toUpperCase().replace(/^HLPL-/, "");
    const reference = `HLPL-${base}-EHW-BOM-${String(bomRecords.length + 1).padStart(2, "0")}`;
    const saved = await run("create_record", {
      title: bomTitle.trim(), reference, record_type: "BOM", project_id: project.id,
      department_id: departmentId,
      fields: { ...fields, revision: "01" }, notes: "Tentative shared BOM draft; not released.",
    });
    if (typeof saved === "string") {
      setSelectedBomId(saved);
      setNotice("Tentative BOM saved and opened from its canonical shared record.");
    }
  }

  async function releaseBom() {
    if (!activeBom) return;
    if (!approvedRequirementSheet) {
      setError("The exact Approved Customer Requirements baseline is unavailable; BOM release is blocked."); return;
    }
    if (!projectBaseline || !projectTrack || !requiredProjectStages.length) {
      setError("Configure and pin this project's lifecycle baseline and track before releasing its BOM."); return;
    }
    if (incompleteProjectStages.length) {
      setError(`${incompleteProjectStages.length} applicable project lifecycle stage(s) remain incomplete; the BOM cannot be released yet.`); return;
    }
    if (openProjectTasks.length) {
      setError(`${openProjectTasks.length} project task(s) remain open or in progress; the BOM cannot be released yet.`); return;
    }
    if (!activeBomMatchesSavedSource) {
      setError("Save the tentative BOM changes and reopen the saved revision before release."); return;
    }
    if (releaseBlockers) {
      setError(releaseBlockers); return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      await releaseBomRecord({ data: { recordId: activeBom.id, expectedUpdatedAt: activeBom.updated_at } });
      await query.refetch();
      setNotice("BOM released to the shared project baseline.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "BOM release failed.");
      await query.refetch();
    } finally { setBusy(false); }
  }

  async function submitPartRequest(request: PendingPartRequest) {
    const result = await createPartRequestRpc({ data: { requestId: request.requestId, payload: request.payload } });
    if (!result.id) throw new Error(`Part request ${request.reference} was not confirmed. Retry this request; do not create it again.`);
    return result.id;
  }

  async function createPartRequest() {
    if (!approvedRequirementSheet || !partRequestRequirement) {
      setError("Choose a parameter from this project's Approved, locked Customer Requirements baseline before sending a new Part to Purchasing."); return;
    }
    if (!project || !partTitle.trim() || !partMpn.trim() || !partCategory.trim()) {
      setError("Part name, MPN, category, and project are required for a Purchasing request."); return;
    }
    const purchasing = data?.departments.find((department) => department.code === "PUR");
    if (!purchasing) { setError("Purchasing department is not configured in this workspace."); return; }
    setBusy(true); setError(""); setNotice("");
    const reference = `HLPL-${project.reference.toUpperCase().replace(/^HLPL-/, "")}-PART-${createUuid().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
    const request: PendingPartRequest = {
      requestId: createUuid(), reference,
      payload: {
        title: partTitle.trim(), reference, record_type: "Part", project_id: project.id,
        department_id: departmentId, notes: partNotes.trim() || "New project part request for Purchasing review and costing.",
        fields: {
          revision: "01", mpn: partMpn.trim(), category: partCategory.trim(), unit: partUnit.trim() || "pcs",
          release_status: "Engineering_Only", procurementReviewStatus: "pending", costingStatus: "pending", projectId: project.id,
          customerRequirementSheetId: approvedRequirementSheet.id,
          customerRequirementSourceRecordId: approvedRequirementSheet.source_record_id,
          customerRequirementRevision: approvedRequirementSheet.revision,
          customerRequirementVersion: approvedRequirementSheet.version,
          customerRequirementScope: approvedRequirementSheet.scope,
          customerRequirementParameterId: partRequestRequirement.id,
          customerRequirementLabel: partRequestRequirement.label,
          customerRequirementValue: partRequestRequirement.value,
        },
      },
    };
    setPendingPartRequest(request);
    try {
      await submitPartRequest(request);
      setPendingPartRequest(null);
      setPartTitle(""); setPartMpn(""); setPartCategory(""); setPartNotes(""); setPartRequestRequirementId(""); setPartRequestOpen(false);
      setNotice("Part request and Purchasing costing approval are now in the shared workspace.");
      await query.refetch();
    } catch (cause) {
      setError(cause instanceof Error ? `${cause.message} The same request can be safely retried below without creating a duplicate.` : `Part request ${reference} was not confirmed. The same request can be safely retried below without creating a duplicate.`);
      await query.refetch();
    } finally { setBusy(false); }
  }

  async function retryPartRequest() {
    if (!pendingPartRequest) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await submitPartRequest(pendingPartRequest);
      setPendingPartRequest(null);
      setPartTitle(""); setPartMpn(""); setPartCategory(""); setPartNotes(""); setPartRequestRequirementId(""); setPartRequestOpen(false);
      setNotice(`Part request ${pendingPartRequest.reference} is linked to the Purchasing review queue.`);
      await query.refetch();
    } catch (cause) {
      setError(cause instanceof Error ? `${cause.message} Retry again with the button below; do not submit a new part.` : `Purchasing review for ${pendingPartRequest.reference} is still unconfirmed. Retry below; do not submit a new part.`);
      await query.refetch();
    } finally { setBusy(false); }
  }

  async function saveCosting(record: WorkspaceRecord) {
    const draft = costDrafts[record.id] ?? { cost: "", currency: "INR", leadTime: "", supplierId: "" };
    try {
      setBusy(true); setError(""); setNotice("");
      await saveCostingRpc({ data: {
        recordId: record.id, expectedUpdatedAt: record.updated_at,
        unitCost: Number(draft.cost), currency: draft.currency as "INR" | "USD" | "EUR" | "GBP",
        leadTimeWeeks: Number(draft.leadTime), supplierId: draft.supplierId || null,
      } });
      await query.refetch();
      setNotice("Costing saved. Open Approvals to approve or return the part request.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Costing could not be saved.");
    } finally { setBusy(false); }
  }

  if (query.isPending) return <section className={card}>Loading shared supply-chain records…</section>;
  if (query.isError || !data) return (
    <section className={card}>
      <h1 className="text-lg font-semibold">Shared supply-chain records unavailable</h1>
      <p role="alert" className="mt-2 text-sm text-destructive">{query.error instanceof Error ? query.error.message : "No shared data returned."}</p>
      <Button className="mt-3" variant="outline" onClick={() => void query.refetch()}>Retry</Button>
    </section>
  );

  const isBom = view === "smart_bom";
  return (
    <main className="space-y-4">
      <header className={card}>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Authenticated Shared TEST</p>
        <h1 className="mt-1 text-lg font-semibold">{isBom ? "Project Bill of Materials" : "Shared purchasing and ingestion status"}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          {isBom ? "Build tentative revisions directly from canonical Inventory parts. Purchasing reviews costing before the shared release gate opens; the sample BOM simulator is not used here." : "This view reads saved supplier, component, quotation and purchase records. File parsing and automatic PO creation are not connected to Shared TEST yet."}
        </p>
        {isBom && project && <div className="mt-3 rounded-md border border-border bg-muted/30 p-3 text-sm">
          <strong>Customer Requirements baseline</strong>
          {inputsQuery.isPending ? <p className="mt-1 text-muted-foreground">Checking for a locked requirements source…</p>
            : inputsQuery.isError ? <p role="alert" className="mt-1 text-destructive">The shared requirement sheet could not be read. Creating or changing a tentative BOM is blocked until the frozen baseline can be verified.</p>
            : approvedRequirementSheet ? <p className="mt-1 text-muted-foreground">Locked source · {approvedRequirementSheet.scope} · Rev {approvedRequirementSheet.revision} · version {approvedRequirementSheet.version}. Use this for traceable key-part selection; manual tentative lines remain available.</p>
            : <p className="mt-1 text-muted-foreground">Freeze and approve the Customer Requirements baseline first. Then you can manually build the tentative BOM from Inventory parts and link selected parts to agreed parameters.</p>}
          <p className="mt-1 text-xs text-muted-foreground">Project completion gate: {requiredProjectStages.length ? `${requiredProjectStages.length - incompleteProjectStages.length}/${requiredProjectStages.length} lifecycle stages complete${incompleteProjectStages.length ? ` · next incomplete: ${incompleteProjectStages[0]?.name}` : " · all stages complete"} · ${openProjectTasks.length} open project task${openProjectTasks.length === 1 ? "" : "s"}` : "a pinned lifecycle baseline and track are required"}.</p>
        </div>}
      </header>

      <section className={`${card} space-y-3`}>
        <SharedMasterSelect label="Project" value={projectId} options={projects.map((record) => ({ value: record.id, label: `${record.reference} · ${record.title}` }))} onChange={(nextProjectId) => { setSelectedProjectId(nextProjectId); setSelectedBomId(""); setLines([emptyLine()]); setRequirementPartSelections({}); setPartRequestRequirementId(""); setPartRequestOpen(false); setError(""); setNotice(""); }} required />
        {project && <p className="text-xs text-muted-foreground">Selected project: {project.reference} · {project.title}</p>}
      </section>

      {isBom ? <>
        <section className={`${card} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-medium">{activeBom ? "Edit tentative BOM" : "Create tentative BOM"}</h2><p className="mt-1 text-xs text-muted-foreground">Search the Inventory part list and add as many lines as the project needs.</p></div>
            <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!approvedRequirementSheet || inputsQuery.isPending || inputsQuery.isError} onClick={startNewBom}>New BOM</Button><Button variant="outline" disabled={!activeBom || !approvedRequirementSheet || inputsQuery.isPending || inputsQuery.isError} onClick={openBomDocumentDraft}>Auto-draft BOM document</Button></div>
          </div>
          <label className="grid gap-1 text-xs">BOM title<input className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={bomTitle} onChange={(event) => setBomTitle(event.target.value)} placeholder="Project tentative BOM" /></label>
          {approvedRequirementSheet && <section className="rounded-md border border-border bg-muted/20 p-3">
            <h3 className="text-sm font-medium">Key-part selection from locked requirements · {keyPartRequirements.length}</h3>
            <p className="mt-1 text-xs text-muted-foreground">Review each approved EHW/PUR requirement, search the canonical Inventory catalog, and explicitly add the matching Part. No compatibility is inferred.</p>
            {keyPartRequirements.length ? <div className="mt-3 max-h-80 space-y-3 overflow-y-auto">{keyPartRequirements.map((requirement) => <div key={requirement.id} className="grid gap-2 rounded-md border border-border/70 p-2 md:grid-cols-[minmax(0,1fr)_minmax(220px,.8fr)_auto] md:items-end">
              <p className="min-w-0 text-xs"><strong className="block">{requirement.label}</strong><span className="text-muted-foreground">{requirement.value}</span></p>
              <SharedMasterSelect label={`Key Part for ${requirement.label}`} value={requirementPartSelections[requirement.id] ?? ""} options={partOptions} onChange={(partId) => setRequirementPartSelections((current) => ({ ...current, [requirement.id]: partId }))} />
              <Button variant="outline" disabled={!requirementPartSelections[requirement.id]} onClick={() => addRequirementPart(requirement)}>Add Part</Button>
            </div>)}</div> : <p className="mt-2 text-xs text-muted-foreground">No applicable final EHW/PUR requirement values are present in the approved baseline.</p>}
          </section>}
          <div className="space-y-3">
            {lines.map((line,index) => <div key={line.id} className="grid gap-2 rounded-lg border border-border/80 p-3 md:grid-cols-[minmax(0,1fr)_110px_90px_minmax(120px,.65fr)_auto] md:items-end">
              <div><SharedMasterSelect label={`Inventory part line ${index+1}`} value={line.partId} options={partOptions} onChange={(partId) => setLines(current => current.map(item => item.id===line.id?{...item,partId}:item))} required />{line.requirementLabel&&<p className="mt-1 text-[11px] text-muted-foreground">Requirement link: {line.requirementLabel} · {line.requirementValue}</p>}</div>
              <label className="grid gap-1 text-xs">Qty / unit<input type="number" min="0.001" step="0.001" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={line.quantity} onChange={(event) => setLines(current => current.map(item => item.id===line.id?{...item,quantity:event.target.value}:item))}/></label>
              <label className="grid gap-1 text-xs">Unit<input className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={line.unit} onChange={(event) => setLines(current => current.map(item => item.id===line.id?{...item,unit:event.target.value}:item))}/></label>
              <label className="grid gap-1 text-xs">Ref des (optional)<input className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={line.referenceDesignator} onChange={(event) => setLines(current => current.map(item => item.id===line.id?{...item,referenceDesignator:event.target.value}:item))} placeholder="U1, C1-C4"/></label>
              <Button variant="outline" disabled={lines.length===1} onClick={() => setLines(current => current.filter(item=>item.id!==line.id))}>Remove</Button>
            </div>)}
            <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setLines(current => [...current,emptyLine()])}>Add Inventory part</Button><Button disabled={busy||!project||!approvedRequirementSheet||!partOptions.length} onClick={() => void saveBom()}>{activeBom?"Save tentative revision":"Save tentative BOM"}</Button></div>
            {!partOptions.length && <p className="text-xs text-muted-foreground">No approved/released Inventory parts are selectable yet. Engineering-only and pending Purchasing requests stay out of this picker.</p>}
          </div>
          {activeBom && <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            {activeBom.status !== "released" && text(activeBom.fields["bomLifecycleState"])!=="released" && <div className="flex flex-wrap items-center gap-2"><Button disabled={!canReleaseActiveBom} onClick={() => void releaseBom()}>Release BOM after project completion</Button><span className="text-xs text-muted-foreground">{releaseBlockers || "All saved-source release checks are satisfied. Server-side authorization and release validation still apply."}</span></div>}
            {text(activeBom.fields["bomLifecycleState"])==="released" && <span className="self-center text-sm font-medium text-emerald-700 dark:text-emerald-300">Released BOM · Rev {text(activeBom.fields["revision"])||"01"}</span>}
            <Button variant="outline" disabled={!approvedRequirementSheet} onClick={openBomDocumentDraft}>Generate lifecycle document draft</Button>
          </div>}
        </section>

        {canCreatePartRequest && <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-medium">New part not in Inventory?</h2><p className="mt-1 text-xs text-muted-foreground">Link it to a specific locked customer requirement; Purchasing then reviews feasibility, cost, and lead time before it can enter the selectable catalog.</p></div><Button variant="outline" disabled={!approvedRequirementSheet||!keyPartRequirements.length} onClick={() => setPartRequestOpen(value=>!value)}>{partRequestOpen?"Close":"Request new part"}</Button></div>
          {!approvedRequirementSheet && <p className="mt-2 text-xs text-muted-foreground">Approve and lock this project’s Customer Requirements baseline before requesting a new part.</p>}
          {pendingPartRequest && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-500/50 bg-amber-500/5 p-3 text-sm"><p>Request {pendingPartRequest.reference} needs confirmation. Retry the same atomic request to avoid creating a duplicate.</p><Button variant="outline" disabled={busy} onClick={() => void retryPartRequest()}>Retry part request</Button></div>}
          {partRequestOpen && <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="grid gap-1 text-xs md:col-span-2"><SharedMasterSelect label="Approved requirement this Part addresses" required value={partRequestRequirementId} onChange={setPartRequestRequirementId} options={keyPartRequirements.map(requirement=>({value:requirement.id,label:`${requirement.label} · ${requirement.value}`}))}/><p className="text-muted-foreground">Purchasing will see this exact approved value and its baseline revision with the Part request.</p></div>
            <label className="grid gap-1 text-xs">Part name<input className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={partTitle} onChange={event=>setPartTitle(event.target.value)}/></label>
            <label className="grid gap-1 text-xs">MPN / manufacturer reference<input className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={partMpn} onChange={event=>setPartMpn(event.target.value)}/></label>
            <label className="grid gap-1 text-xs">Category<input className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={partCategory} onChange={event=>setPartCategory(event.target.value)}/></label>
            <label className="grid gap-1 text-xs">Unit<input className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={partUnit} onChange={event=>setPartUnit(event.target.value)}/></label>
            <label className="grid gap-1 text-xs md:col-span-2">Engineering note<textarea className="min-h-20 rounded-md border border-input bg-background p-3 text-sm" value={partNotes} onChange={event=>setPartNotes(event.target.value)} placeholder="Specification, footprint, qualification needs, or source link"/></label>
            <p className="text-xs text-muted-foreground md:col-span-2">Supplier catalog search (including Mouser) needs a configured vendor API key; this form captures the engineering request without pretending that catalog lookup is live.</p>
            <div className="md:col-span-2"><Button disabled={busy || Boolean(pendingPartRequest) || !partRequestRequirement} onClick={() => void createPartRequest()}>Send part request to Purchasing</Button></div>
          </div>}
        </section>}

        {membership.role === "admin" || membership.departmentCode === "PUR" ? <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-medium">Purchasing part costing queue · {pendingPartRequests.length}</h2><p className="mt-1 text-xs text-muted-foreground">Cost each request before using its approval decision. Approval promotes it into selectable Inventory parts.</p></div><Button variant="outline" onClick={onOpenApprovals}>Open approvals</Button></div>
          {pendingPartRequests.map((record) => {
            const draft = costDrafts[record.id] ?? { cost: text(record.fields["unitCost"]), currency: text(record.fields["currency"])||"INR", leadTime: text(record.fields["leadTimeWeeks"]), supplierId: text(record.fields["supplierId"]) };
            return <div key={record.id} className="mt-3 grid gap-2 rounded-lg border border-border/80 p-3 md:grid-cols-[minmax(0,1fr)_120px_90px_100px_minmax(160px,1fr)_auto] md:items-end">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{record.reference} · {record.title}</p><p className="truncate text-xs text-muted-foreground">MPN {text(record.fields["mpn"])||"—"} · {text(record.fields["category"])||"—"}</p><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">Requirement: {text(record.fields["customerRequirementLabel"])||"Not linked"}{text(record.fields["customerRequirementValue"])?` · ${text(record.fields["customerRequirementValue"])}`:""} · baseline Rev {text(record.fields["customerRequirementRevision"])||"—"}</p></div>
              <label className="grid gap-1 text-xs">Unit cost<input type="number" min="0.001" step="0.001" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={draft.cost} onChange={event=>setCostDrafts(current=>({...current,[record.id]:{...draft,cost:event.target.value}}))}/></label>
              <label className="grid gap-1 text-xs">Currency<select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={draft.currency} onChange={event=>setCostDrafts(current=>({...current,[record.id]:{...draft,currency:event.target.value}}))}><option>INR</option><option>USD</option><option>EUR</option><option>GBP</option></select></label>
              <label className="grid gap-1 text-xs">Lead weeks<input type="number" min="0" step="1" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={draft.leadTime} onChange={event=>setCostDrafts(current=>({...current,[record.id]:{...draft,leadTime:event.target.value}}))}/></label>
              <SharedMasterSelect label="Approved supplier" value={draft.supplierId} options={suppliers.map(supplier=>({value:supplier.id,label:`${supplier.reference} · ${supplier.title}`}))} onChange={supplierId=>setCostDrafts(current=>({...current,[record.id]:{...draft,supplierId}}))}/>
              <Button disabled={busy} onClick={()=>void saveCosting(record)}>Save costing</Button>
            </div>;
          })}
          {!pendingPartRequests.length && <p className="mt-3 text-sm text-muted-foreground">No pending new-part costing requests.</p>}
        </section> : null}

        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-medium">Project BOM revisions · {bomRecords.length}</h2><p className="mt-1 text-xs text-muted-foreground">Tentative BOM → each new part reviewed by Purchasing → project completion → released BOM. Release is checked server-side.</p></div><Button variant="outline" onClick={() => onOpenRecords("BOM")}>Open BOM records</Button></div>
          {bomRecords.length ? <ul className="mt-3 divide-y divide-border">{bomRecords.map(record=><li key={record.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{record.reference} · {record.title}</span><span className="flex items-center gap-2 text-muted-foreground">{record.status} · Rev {text(record.fields["revision"])||"01"}<Button size="sm" variant="outline" onClick={()=>loadBom(record)}>Open</Button></span></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No saved shared BOM revision is linked to this project yet.</p>}
        </section>
      </> : <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-medium">Shared supply records · {purchaseRecords.length}</h2><p className="mt-1 text-xs text-muted-foreground">Selectable supplier masters: {suppliers.length} · released/approved Inventory parts: {partOptions.length}. No file was parsed or saved here.</p></div><Button variant="outline" onClick={onOpenOrders}>Open shared PO drafts</Button></div>
        {purchaseRecords.length ? <ul className="mt-4 divide-y divide-border">{purchaseRecords.map(record=><li key={record.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span>{record.reference} · {record.title}</span><span className="text-muted-foreground">{record.record_type} · {record.status}</span></li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground">No linked shared purchasing record is currently visible for this project.</p>}
      </section>}
      {error && <p role="alert" className="rounded-md border border-destructive/50 p-3 text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="rounded-md border border-border p-3 text-sm">{notice}</p>}
    </main>
  );
}
