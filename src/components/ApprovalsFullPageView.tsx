import { ResponsiveFilterBar, CompactFilterSelect } from "@/components/ResponsiveFilterBar";
import React, { useState } from "react";
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Search,
  Filter,
  FileCheck2,
  AlertTriangle,
  Clock,
  Building2,
  Award,
  ChevronRight,
  ExternalLink,
  Lock,
  Info,
  Plus,
  Send,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SharedMasterSelect } from "@/components/SharedMasterSelect";
import type { Persona } from "@/components/RoleAwareSidebar";
import { approvalInDepartment, departmentCode } from "@/lib/department-scope";
import { resolveApprovalProjectFromRecord, validateApprovalProjectLink } from "@/lib/approval-master-links";
import { canActorDecideApproval } from "@/lib/approval-workflow";

export interface ApprovalRecord {
  id: string;
  title: string;
  recordId: string;
  outcome: "Pending" | "Approved" | "Rejected" | "Returned";
  updatedAt: string;
  requester?: string | undefined;
  department?: string | undefined;
  approverAuthority?: string | undefined;
  project?: string | undefined;
  description?: string | undefined;
  riskLevel?: "Low" | "Medium" | "High" | "Critical" | undefined;
  iatfClause?: string | undefined;
  comments?: string | undefined;
  signedBy?: string | undefined;
  signedAt?: string | undefined;
}

interface ApprovalsFullPageViewProps {
  approvals: ApprovalRecord[];
  projects?: { id?: string; reference: string; title: string }[] | undefined;
  departments?: { id: string; code: string; name: string }[] | undefined;
  records?: { id: string; reference: string; title: string; fields: Record<string, string> }[] | undefined;
  approvalSourceRecords?: { id: string; reference: string; title: string; fields: Record<string, string> }[] | undefined;
  onApprove: (id: string, notes?: string) => boolean | void | Promise<boolean | void>;
  onReject: (id: string, reason: string) => boolean | void | Promise<boolean | void>;
  onReturn: (id: string, reworkNotes: string) => boolean | void | Promise<boolean | void>;
  currentUser?: string | undefined;
  userRole?: string | undefined;
  persona?: Persona | undefined;
  departmentScope?: string | undefined;
  onRequestApproval?: ((newApproval: Omit<ApprovalRecord, "id" | "outcome" | "updatedAt">) => boolean | void | Promise<boolean | void>) | undefined;
  quickViewApprovalId?: string | undefined;
  onDecisionComplete?: ((id: string) => void) | undefined;
}

export function ApprovalsFullPageView({
  approvals,
  projects = [],
  departments = [],
  records = [],
  approvalSourceRecords = [],
  onApprove,
  onReject,
  onReturn,
  currentUser = "Executive Admin / MD",
  userRole = "Admin",
  persona,
  departmentScope,
  onRequestApproval,
  quickViewApprovalId,
  onDecisionComplete,
}: ApprovalsFullPageViewProps) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | "Pending" | "Approved" | "Rejected" | "Returned">("ALL");
  const [filterScope, setFilterScope] = useState<"ALL" | "PENDING_ME" | "MY_REQUESTS">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRecord | null>(null);
  const [actionType, setActionType] = useState<"approve" | "reject" | "return" | null>(null);
  const [actionNotes, setActionNotes] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSaving, setActionSaving] = useState(false);
  const approvalContextRecords = [...records, ...approvalSourceRecords];

  // Request new approval modal state
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [reqTitle, setReqTitle] = useState("");
  const [reqRecordId, setReqRecordId] = useState("");
  const [reqAuthority, setReqAuthority] = useState("");
  const [reqProject, setReqProject] = useState("");
  const [reqRiskLevel, setReqRiskLevel] = useState<"Low" | "Medium" | "High" | "Critical">("High");
  const [reqClause, setReqClause] = useState("");
  const [reqDescription, setReqDescription] = useState("");

  const canUserActOnApproval = (appr: ApprovalRecord): boolean => {
    // Keep visual actions aligned with the same Admin/designated-lead rule enforced by the workflow.
    if (!persona) return appr.outcome === "Pending";
    return canActorDecideApproval(appr, { kind: persona.kind, departmentId: persona.departmentId });
  };

  const linkedProjectForApproval = (appr: ApprovalRecord) => {
    const source = approvalContextRecords.find((record) => [record.id, record.reference].includes(appr.recordId));
    return resolveApprovalProjectFromRecord(source?.fields, projects)?.reference;
  };
  const projectLabelForApproval = (appr: ApprovalRecord) =>
    appr.project && appr.project !== "No project linked" ? appr.project : linkedProjectForApproval(appr) || "No project linked";

  // Default enriched metadata if missing from raw seed
  const enrichedApprovals: ApprovalRecord[] = approvals.map((appr) => {
    if (appr.id === "demo-approval-quality-release") {
      return {
        ...appr,
        requester: appr.requester ?? "Jordan Blake (Quality Assurance Head)",
        department: appr.department ?? "QA",
        approverAuthority: appr.approverAuthority ?? "Admin",
        project: projectLabelForApproval(appr),
        riskLevel: appr.riskLevel ?? "Critical",
        iatfClause: appr.iatfClause ?? "IATF 16949 §8.5.1 (Production Release Gate)",
        description:
          appr.description ??
          "Synthetic production-release review. Check the linked evidence and independent decisions; no certification or product release is implied by this sample.",
      };
    }
    if (appr.id === "demo-approval-ecn-002") {
      return {
        ...appr,
        requester: appr.requester ?? "Avery Vale (Embedded Hardware Lead)",
        department: appr.department ?? "EHW",
        approverAuthority: appr.approverAuthority ?? "QA",
        project: projectLabelForApproval(appr),
        riskLevel: appr.riskLevel ?? "High",
        iatfClause: appr.iatfClause ?? "IATF 16949 §8.3.4 (Engineering Change Control)",
        description:
          appr.description ??
          "ECN-002: Layout thermal copper relief enhancement around TI Buck Regulator U4 and Vishay 36V TVS clamping diode to improve continuous high-temperature operating envelope up to +85°C.",
      };
    }
    if (appr.id === "demo-approval-fin-advance") {
      return {
        ...appr,
        requester: appr.requester ?? "Priya Voss (Finance Controller)",
        department: appr.department ?? "FIN",
        approverAuthority: appr.approverAuthority ?? "Admin",
        project: projectLabelForApproval(appr),
        riskLevel: appr.riskLevel ?? "Medium",
        iatfClause: appr.iatfClause ?? "ISO 9001 §8.4 (Purchasing & Advance Authorizations)",
        description:
          appr.description ??
          "Advance billing payment disbursement release of ₹14.50 Lakh for Molex sealed connector hard tooling and Quectel LTE Cat-1 modem engineering samples.",
      };
    }
    return {
      ...appr,
      requester: appr.requester ?? "Department Lead",
      department: appr.department,
      approverAuthority: appr.approverAuthority,
      project: projectLabelForApproval(appr),
      riskLevel: appr.riskLevel ?? "Medium",
      iatfClause: appr.iatfClause ?? "IATF 16949 / ISO 9001",
      description: appr.description ?? "Controlled gateway review requiring designated human sign-off.",
    };
  });

  const myDept = departmentCode(persona?.departmentId || departmentScope);
  const scopedApprovals = enrichedApprovals.filter((approval) => {
    if (departmentScope) {
      return approvalInDepartment(approval, departmentScope);
    }
    return persona?.kind === "admin" || (persona?.kind === "lead" && approvalInDepartment(approval, persona.departmentId));
  });
  const myActionCount = scopedApprovals.filter((a) => a.outcome === "Pending" && canUserActOnApproval(a)).length;
  const myDeptCount = scopedApprovals.filter((a) => departmentCode(a.department) === myDept).length;
  const pendingCount = scopedApprovals.filter((a) => a.outcome === "Pending").length;
  const approvedCount = scopedApprovals.filter((a) => a.outcome === "Approved").length;
  const rejectedCount = scopedApprovals.filter((a) => a.outcome === "Rejected" || a.outcome === "Returned").length;

  const filtered = scopedApprovals.filter((appr) => {
    if (quickViewApprovalId && appr.id !== quickViewApprovalId) return false;
    if (statusFilter !== "ALL" && appr.outcome !== statusFilter) return false;
    if (filterScope === "PENDING_ME" && !(appr.outcome === "Pending" && canUserActOnApproval(appr))) return false;
    if (filterScope === "MY_REQUESTS" && departmentCode(appr.department) !== myDept) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = appr.title.toLowerCase().includes(q);
      const matchRef = appr.recordId.toLowerCase().includes(q);
      const matchReq = (appr.requester ?? "").toLowerCase().includes(q);
      const matchDesc = (appr.description ?? "").toLowerCase().includes(q);
      if (!matchTitle && !matchRef && !matchReq && !matchDesc) return false;
    }
    return true;
  });

  const handleCreateApproval = async () => {
    if (!reqTitle.trim() || !reqAuthority || !reqRecordId.trim()) {
      alert("Enter a title, source record reference and designated approver.");
      return;
    }
    const source = records.find(record => record.id === reqRecordId);
    if (!source) { alert("Select a current source record from the register."); return; }
    let project: string;
    try { project = validateApprovalProjectLink(source.fields, reqProject, projects); }
    catch (error) { alert(error instanceof Error ? error.message : "Review the source project link."); return; }
    const saved = await onRequestApproval?.({
      title: reqTitle.trim(),
      recordId: source.id,
      requester: `${currentUser} (${userRole})`,
      department: myDept,
      approverAuthority: reqAuthority,
      project,
      riskLevel: reqRiskLevel,
      iatfClause: reqClause,
      description: reqDescription.trim() || "Controlled gate review submitted for designated human sign-off.",
    });
    if (saved === false) return;
    setIsRequestModalOpen(false);
    setReqTitle("");
    setReqRecordId("");
    setReqAuthority("");
    setReqDescription("");
  };

  const handleOpenAction = (appr: ApprovalRecord, type: "approve" | "reject" | "return") => {
    if (!canUserActOnApproval(appr)) return;
    setActionError(null);
    setSelectedApproval(appr);
    setActionType(type);
    setActionNotes("");
  };

  const handleConfirmAction = async () => {
    if (actionSaving) return;
    if (!selectedApproval || !actionType || !canUserActOnApproval(selectedApproval)) return;
    if (actionType !== "approve" && !actionNotes.trim()) { setActionError("Enter the reason for rejection or rework."); return; }
    try {
    setActionSaving(true);
    setActionError(null);
    let accepted: boolean | void;
    if (actionType === "approve") accepted = await onApprove(selectedApproval.id, actionNotes.trim() || "Approved by designated reviewer.");
    else if (actionType === "reject") accepted = await onReject(selectedApproval.id, actionNotes.trim());
    else accepted = await onReturn(selectedApproval.id, actionNotes.trim());
    if (accepted === false) { setActionError("The decision could not be saved. Review the latest record before retrying."); return; }
    setSelectedApproval(null);
    setActionType(null);
    setActionNotes("");
    setActionError(null);
    onDecisionComplete?.(selectedApproval.id);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The decision could not be saved. Your notes are retained.');
    } finally {
      setActionSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      {!quickViewApprovalId && <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-border/40 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Human approvals</h1>
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">Review policy</summary>
              <p className="mt-1 max-w-2xl">Configured quality, procurement, commercial and engineering gates require an authorized human decision. Automated actions do not replace sign-off.</p>
            </details>
          </div>
        </div>

        <div data-page-actions className="flex flex-wrap items-center gap-3">
          {persona?.kind !== "client" && onRequestApproval && (
            <Button
              onClick={() => {
                setReqRecordId("");
                setReqProject("");
                setIsRequestModalOpen(true);
              }}
              className="h-9 gap-1.5 px-3.5 text-xs font-semibold bg-primary text-primary-foreground shadow-sm hover:bg-primary/90"
            >
              <Plus className="size-3.5" />
              Request Gate Approval
            </Button>
          )}

          <div className="rounded-lg border border-border/60 bg-card px-3 py-1.5 text-right">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5 justify-end">
              <Lock className="size-3 text-emerald-500" />
              {currentUser} ({userRole})
            </span>
          </div>
        </div>
      </div>}

      {/* Compact summary keeps the decision list prominent when many approvals exist. */}
      {!quickViewApprovalId && <div aria-label="Approval counts" className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border/50 bg-muted/20 px-3 py-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400"><Clock className="size-3.5"/>{pendingCount} pending</span>
        <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="size-3.5"/>{approvedCount} approved</span>
        <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400"><XCircle className="size-3.5"/>{rejectedCount} rejected / returned</span>
        <span className="inline-flex items-center gap-1.5 text-muted-foreground"><UserCheck className="size-3.5"/>{myActionCount} awaiting my sign-off</span>
      </div>}

      {!quickViewApprovalId && <ResponsiveFilterBar label="Approval filters" className="rounded-xl border border-border/60 bg-card p-2" activeCount={Number(statusFilter !== "ALL" || filterScope !== "ALL")}>
        <div className="filter-search"><Search /><input aria-label="Search approvals" placeholder="Search title, reference or requester…" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} /></div>
        <CompactFilterSelect label="Approval scope" shortLabel="Scope" icon={UserCheck} value={filterScope} onChange={value => setFilterScope(value as typeof filterScope)} options={[{value:"ALL",label:"All authorized"},{value:"PENDING_ME",label:`Awaiting my sign-off (${myActionCount})`},{value:"MY_REQUESTS",label:`My department requests (${myDeptCount})`}]} />
        <CompactFilterSelect label="Approval status" shortLabel="Status" icon={Filter} value={statusFilter} onChange={value => setStatusFilter(value as typeof statusFilter)} options={["ALL","Pending","Approved","Rejected","Returned"].map(value => ({value,label:value === "ALL" ? "All statuses" : value}))} />
      </ResponsiveFilterBar>}

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center">
            <FileCheck2 className="mx-auto size-10 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-semibold text-foreground">No approvals match your current filter</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try switching your status filter or clearing your search query.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setStatusFilter("ALL");
                setSearchQuery("");
              }}
              className="mt-4 text-xs"
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          filtered.map((appr) => {
            const isPending = appr.outcome === "Pending";
            const isApproved = appr.outcome === "Approved";
            const isRejected = appr.outcome === "Rejected";
            const isReturned = appr.outcome === "Returned";
            const sourceRecord = approvalContextRecords.find((record) => [record.id, record.reference].includes(appr.recordId));
            const requirementTrace = sourceRecord?.fields ?? {};
            const hasRequirementTrace = Boolean(
              requirementTrace["customerRequirementSheetId"] || requirementTrace["customerRequirementParameterId"],
            );

            const riskTone =
      appr.riskLevel === "Critical"
        ? "bg-destructive/10 text-destructive border-destructive/30"
        : appr.riskLevel === "High"
        ? "bg-warning/15 text-foreground border-warning/40"
        : "bg-primary/10 text-primary border-primary/30";

            return (
                <div
                key={appr.id}
                className={`rounded-xl border bg-card p-2.5 transition-all shadow-sm ${
                  isPending
                    ? "border-amber-500/40 hover:border-amber-500/70"
                    : isApproved
                    ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                    : "border-border/60"
                }`}
              >
                <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                        {appr.recordId}
                      </span>
                      <span className="rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase bg-secondary text-secondary-foreground">
                        {appr.department}
                      </span>
                      <span className="rounded border border-primary/30 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase bg-primary/5 text-primary">
                        Signer · {appr.approverAuthority || (appr.riskLevel === "Critical" ? "QA" : appr.department)}
                      </span>
                      <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${riskTone}`}>
                        {appr.riskLevel}
                      </span>
                      <span className="min-w-0 truncate font-mono text-[10px] text-muted-foreground">
                        {appr.project}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-foreground tracking-tight">{appr.title}</h3>

                    <details className="text-xs">
                      <summary className="inline-flex w-fit cursor-pointer list-none items-center gap-1 text-muted-foreground hover:text-primary">
                        <Info className="size-3.5" aria-hidden="true" />
                        <span>Details</span>
                      </summary>
                      <div className="mt-1.5 space-y-1.5 rounded-lg bg-muted/30 p-2">
                        <p className="max-w-4xl text-muted-foreground leading-relaxed">{appr.description}</p>
                        {sourceRecord && (
                          <div className="rounded-md border border-border/70 bg-background/60 px-2.5 py-2">
                            <p className="text-[11px] font-semibold text-foreground">Linked source record</p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {sourceRecord.title} · {sourceRecord.reference}
                            </p>
                            {hasRequirementTrace && (
                              <dl className="mt-2 grid gap-x-4 gap-y-1 text-[11px] sm:grid-cols-2">
                                <div><dt className="inline text-muted-foreground">Approved requirement · </dt><dd className="inline font-medium">{requirementTrace["customerRequirementLabel"] || requirementTrace["customerRequirementParameterId"]}</dd></div>
                                <div><dt className="inline text-muted-foreground">Locked value · </dt><dd className="inline font-medium">{requirementTrace["customerRequirementValue"] || "Not recorded"}</dd></div>
                                <div><dt className="inline text-muted-foreground">Baseline revision · </dt><dd className="inline font-medium">{requirementTrace["customerRequirementRevision"] || "Not recorded"} · v{requirementTrace["customerRequirementVersion"] || "?"}</dd></div>
                                <div><dt className="inline text-muted-foreground">Baseline ID · </dt><dd className="inline break-all font-mono">{requirementTrace["customerRequirementSheetId"] || "Not recorded"}</dd></div>
                              </dl>
                            )}
                          </div>
                        )}
                        <p className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                          <Award className="size-3.5" />
                          {appr.iatfClause}
                        </p>
                      </div>
                    </details>

                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
                          <span className="flex min-w-0 items-center gap-1 font-medium">
                        <Building2 className="size-3.5 text-muted-foreground" />
                        <strong className="text-foreground font-semibold">{appr.requester}</strong>
                      </span>
                      <span className="flex items-center gap-1 font-mono">
                        <Clock className="size-3.5 text-muted-foreground" />
                        {appr.updatedAt}
                      </span>
                    </div>

                    {/* Signed seal or rejection note if not pending */}
                    {isApproved && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-4 shrink-0" />
                        <span><strong>Signed by</strong> {appr.signedBy ?? "Signer not recorded"} · {appr.signedAt ?? appr.updatedAt}</span>
                      </div>
                    )}
                    {isApproved && appr.comments && <details className="text-xs"><summary className="w-fit cursor-pointer text-muted-foreground">Decision note</summary><p className="mt-1 text-muted-foreground">{appr.comments}</p></details>}

                    {(isRejected || isReturned) && (
                      <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
                        <XCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                        <span>
                          <strong>{isReturned ? "Returned for Rework" : "Rejected"}</strong>:{" "}
                          <details className="ml-1 text-[11px]">
                            <summary className="cursor-pointer underline decoration-dotted">Decision note</summary>
                            <p className="mt-1 max-w-3xl whitespace-pre-wrap">{appr.comments ?? "No decision note recorded."}</p>
                          </details>
                        </span>
                      </div>
                    )}

                  </div>

                  {/* Actions Column */}
                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-1.5 pt-2 lg:pt-0 border-t lg:border-t-0 border-border/40">
                    <div className="flex items-center gap-1.5">
                      {isPending ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/30">
                          <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
                          Pending Sign-off
                        </span>
                      ) : isApproved ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="size-3.5 text-emerald-500" />
                          Approved
                        </span>
                      ) : isReturned ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/30">
                          <RotateCcw className="size-3.5 text-amber-500" />
                          Returned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 border border-rose-500/30">
                          <XCircle className="size-3.5 text-rose-500" />
                          Rejected
                        </span>
                      )}
                    </div>

                    {isPending && (
                      canUserActOnApproval(appr) ? (
                        <div className="flex items-center gap-2 mt-2">
                          <Button
                            variant="approve"
                            size="sm"
                            onClick={() => handleOpenAction(appr, "approve")}
                            className="gap-1.5 px-3"
                          >
                            <CheckCircle2 className="size-3.5" />
                            Approve Gate
                          </Button>
                          <Button
                            variant="return"
                            size="sm"
                            onClick={() => handleOpenAction(appr, "return")}
                            className="gap-1.5 px-2.5"
                          >
                            <RotateCcw className="size-3.5" />
                            Return for rework
                          </Button>
                          <Button
                            variant="reject"
                            size="sm"
                            onClick={() => handleOpenAction(appr, "reject")}
                            className="gap-1.5 px-2.5"
                          >
                            <XCircle className="size-3.5" />
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <div className="mt-2">
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-steel/20 bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                            <Lock className="size-3 text-steel" />
                            {persona?.kind === "client"
                              ? "Client Audit View · Sign-off Restricted"
                              : `Awaiting ${appr.approverAuthority ?? (appr.riskLevel === "Critical" ? "QA" : appr.department ?? "Designated")} Authority Sign-off`}
                          </span>
                        </div>
                      )
                    )}

                    {!isPending && canUserActOnApproval(appr) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenAction(appr, "approve")}
                        className="h-7 text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        Re-evaluate Decision
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Action Dialog Modal */}
      {selectedApproval && actionType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center gap-3">
              {actionType === "approve" ? (
                <div className="rounded-full bg-emerald-500/15 p-2.5 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="size-6" />
                </div>
              ) : actionType === "reject" ? (
                <div className="rounded-full bg-rose-500/15 p-2.5 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                  <XCircle className="size-6" />
                </div>
              ) : (
                <div className="rounded-full bg-amber-500/15 p-2.5 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  <RotateCcw className="size-6" />
                </div>
              )}
              <div>
                <h3 className="text-base font-bold text-foreground">
                  {actionType === "approve"
                    ? "Confirm Governance Sign-off & Approval"
                    : actionType === "reject"
                    ? "Reject Approval Gate with Non-Conformance Note"
                    : "Return for rework"}
                </h3>
                <p className="font-mono text-xs text-muted-foreground">
                  Record ID: {selectedApproval.recordId} · {selectedApproval.project}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs space-y-1">
              <p className="font-semibold text-foreground">{selectedApproval.title}</p>
              <p className="text-muted-foreground">{selectedApproval.description}</p>
            </div>

            <div className="mt-4 space-y-2">
              <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {actionType === "approve"
                  ? "Sign-off Endorsement Note (Optional)"
                  : "Non-Conformance / Modification Rationale (Required)"}
              </label>
              <textarea
                aria-label="Decision notes"
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder={
                  actionType === "approve"
                    ? "e.g. Verified with ARAI report #842 and internal test fixture. Approved for serial pilot release."
                    : "e.g. Clarification needed on transient clamping voltage under ISO 7637-2 pulse 5b."
                }
                className="h-24 w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground/60 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            {actionError && <p role="alert" className="mt-3 text-xs text-destructive">{actionError}</p>}
            <div className="mt-6 flex items-center justify-end gap-2 border-t border-border/40 pt-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedApproval(null);
                  setActionType(null);
                }}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmAction}
                disabled={actionSaving}
                className={`text-xs font-semibold text-white ${
                  actionType === "approve"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : actionType === "reject"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                {actionType === "approve"
                  ? "Sign & Approve Gate"
                  : actionType === "reject"
                  ? "Confirm Rejection"
                  : "Confirm Return for Rework"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Request New Approval Modal */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary border border-primary/20">
                  <ShieldAlert className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">Request Governance Gate Approval</h3>
                  <p className="text-xs text-muted-foreground">
                    Submit a deliverable or engineering change for human sign-off
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsRequestModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Approval Title & Scope *
                </label>
                <input
                  type="text"
                  aria-label="Approval title"
                  value={reqTitle}
                  onChange={(e) => setReqTitle(e.target.value)}
                  placeholder="e.g. Phase 4 · PCBA receipt and pilot box-build review"
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground/60 outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Deliverable / Task Ref ID
                  </label>
                  <SharedMasterSelect
                    label="Source record"
                    value={reqRecordId}
                    options={records.map(record => ({ value: record.id, label: `${record.reference} · ${record.title}` }))}
                    onChange={value => {
                      setReqRecordId(value);
                      const source = records.find(record => record.id === value || record.reference === value);
                      setReqProject(resolveApprovalProjectFromRecord(source?.fields, projects)?.reference || "");
                    }}
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Risk Classification
                  </label>
                  <select
                    value={reqRiskLevel}
                    onChange={(e) => setReqRiskLevel(e.target.value as any)}
                    className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="Critical">Critical (Executive / QA Sign-off)</option>
                    <option value="High">High (Department Lead Sign-off)</option>
                    <option value="Medium">Medium (Standard Gate)</option>
                    <option value="Low">Low (Informational)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Designated Approver Authority *
                </label>
                <SharedMasterSelect
                  label="Approver authority"
                  value={reqAuthority}
                  onChange={setReqAuthority}
                  required
                  options={[
                    { value: "Admin", label: "Admin · Executive Director / Plant Management" },
                    ...departments
                      .filter(department => department.code.toUpperCase() !== "CLIENT")
                      .map(department => ({ value: department.code, label: `${department.code} · ${department.name} lead` })),
                  ]}
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Target Program / Vehicle
                </label>
                <SharedMasterSelect
                  label="Approval project"
                  value={projects.find(project => project.reference === reqProject)?.id || reqProject}
                  options={projects.map(project => ({ value: project.id || project.reference, label: `${project.reference} · ${project.title}` }))}
                  onChange={value => {
                    const project = projects.find(item => item.id === value || item.reference === value);
                    setReqProject(project?.reference || "");
                  }}
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Governing Automotive Clause
                </label>
                <select
                  value={reqClause}
                  onChange={(e) => setReqClause(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="IATF 16949 §8.3.4 (Engineering Change Control)">IATF 16949 §8.3.4 (Engineering Change Control)</option>
                  <option value="IATF 16949 §8.5.1 (Production Release Gate)">IATF 16949 §8.5.1 (Production Release Gate)</option>
                  <option value="ISO 9001 §8.4 (Purchasing & Advance Authorizations)">ISO 9001 §8.4 (Purchasing & Advance Authorizations)</option>
                  <option value="IATF 16949 §8.6 (Release of Products & Services)">IATF 16949 §8.6 (Release of Products & Services)</option>
                  <option value="AIS-140 TAC (Type Approval Certification)">AIS-140 TAC (Type Approval Certification)</option>
                </select>
              </div>

              <div>
                <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Detailed Engineering Rationale & Evidence Summary
                </label>
                <textarea
                  value={reqDescription}
                  onChange={(e) => setReqDescription(e.target.value)}
                  placeholder="Summarize the verification results, lab test reports, or commercial justification for requesting sign-off..."
                  className="h-20 w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="rounded-lg border border-primary/20 bg-primary/5 p-2.5 text-[11px] text-muted-foreground flex items-center gap-2">
                <Send className="size-3.5 text-primary shrink-0" />
                <span>
                  Submitted as <strong>{currentUser}</strong> ({myDept} Department). Immediate alert notification will be dispatched to <strong>{reqAuthority}</strong> Approver Authority.
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-border/40 pt-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsRequestModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleCreateApproval}
                className="text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Submit Approval Request
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
