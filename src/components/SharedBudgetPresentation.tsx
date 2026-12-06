import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DepartmentBudgetsWorkspace } from "./DepartmentBudgetsWorkspace";
import { Button } from "./ui/button";
import { budgetSummaries } from "@/lib/business-presentation";
import { addBusinessCalendarDays, businessDate } from "@/lib/business-date";
import { getBusinessItemActivity, type BusinessSnapshot, type BusinessAction, type BusinessItem } from "@/lib/business-workspace.functions";
import type { TestMembership } from "@/lib/test-auth.functions";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { formatBusinessMoney } from "@/lib/business-money";
import { createExpenseSettlementVoucher, downloadExpenseRegisterCsv, expenseRegisterCsv } from "@/lib/expense-exports";
import { currentIndianFinancialYearStart, expenseCurrencySummaries, expenseCurrencies, expenseDueCountdown, expenseMonthlySeries, filterExpenseRegister, filterExpensesByPeriodAndCurrency, financialYearOptions } from "@/lib/expense-analytics";

const text = (value: unknown) => typeof value === "string" ? value : "";
const money = formatBusinessMoney;

export function SharedBudgetPresentation({ data, membership, onAction, onDownloadEvidence }: {
  data: BusinessSnapshot;
  membership: TestMembership;
  onAction: (action: BusinessAction, item: BusinessItem | null, values?: Record<string, string>) => void;
  onDownloadEvidence?: (fileId: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("expenseId"),
  );
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const [financialYear, setFinancialYear] = useState<number | "all">(currentIndianFinancialYearStart());
  const [currencyFilter, setCurrencyFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [requestTypeFilter, setRequestTypeFilter] = useState("all");
  const loadActivity = useServerFn(getBusinessItemActivity);
  const actor = data.membership;
  const admin = actor.role === "admin";
  const lead = actor.role === "department_lead";
  const finance = admin || (lead && actor.department_code === "FIN");
  const procurement = admin || (lead && actor.department_code === "PUR");
  const allocations = data.items.filter(item => item.kind === "allocation");
  const approvedAllocations = allocations.filter(item => item.data["status"] === undefined || item.data["status"] === "Approved");
  const requests = data.items.filter(item => item.kind === "expense");
  const selectedRequest = requests.find(item => item.id === selectedRequestId) ?? null;
  const selectRequest = (id: string) => {
    setSelectedRequestId(id);
    setShareLinkCopied(false);
    const url = new URL(window.location.href);
    url.searchParams.set("expenseId", id);
    window.history.replaceState({}, "", url.toString());
  };
  const clearSelectedRequest = () => {
    setSelectedRequestId(null);
    setShareLinkCopied(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("expenseId");
    window.history.replaceState({}, "", url.toString());
  };
  const activityQuery = useQuery({
    queryKey: ["business-item-activity", membership.organizationId, selectedRequestId],
    queryFn: () => loadActivity({ data: { itemId: selectedRequestId! } }),
    enabled: Boolean(selectedRequest),
  });
  const periodRequests = filterExpensesByPeriodAndCurrency(requests, financialYear, currencyFilter);
  const filtered = filterExpenseRegister(periodRequests, { search, status: statusFilter, requestType: requestTypeFilter });
  const years = financialYearOptions(requests);
  const currencies = expenseCurrencies(requests);
  const currencySummaries = expenseCurrencySummaries(periodRequests);
  const selectedYearLabel = financialYear === "all" ? "All financial years" : years.find(option => option.key === financialYear)?.label || "Selected financial year";
  const exceptions = filtered.filter(item => item.data["status"] === "Pending_Policy_Exception");
  const department = (id: string | null) => data.departments.find(value => value.id === id)?.code || "—";
  const memberName = (id: unknown) => {
    const member = data.members.find(value => value.id === text(id));
    return member?.name || (typeof id === "string" && id ? `Member ${id.slice(0, 8)}` : "");
  };
  const projectSummary = (item: BusinessItem) => {
    const project = data.projects.find(value => value.id === item.projectId);
    return project
      ? `${project.reference} · ${project.title}${project.isArchived ? " · Archived project (historical link)" : ""}`
      : item.projectId ? `Project link ${item.projectId.slice(0, 8)} · canonical name unavailable (archived or outside this project directory)` : "";
  };
  const supplierSummary = (item: BusinessItem) => {
    const supplierId = text(item.data["supplierId"]);
    const supplier = data.suppliers.find(value => value.id === supplierId);
    const supplierSuggestion = text(item.data["supplierName"]);
    return supplier?.title
      || (supplierId ? `Linked Supplier · ${supplierId.slice(0, 8)} (name unavailable)` : supplierSuggestion ? `${supplierSuggestion} · unlinked sourcing suggestion` : "");
  };
  const displayStatus = (item: BusinessItem) => text(item.data["status"]) || "Status unavailable";
  const requestType = (item: BusinessItem) => text(item.data["requestType"] || "travel").replaceAll("_", " ");
  const requestDetails = (item: BusinessItem) => {
    const entries: Array<[string, string]> = [
      ["Purpose", text(item.data["purpose"])],
      ["Required by", text(item.data["requiredDate"])],
      ["Project", projectSummary(item)],
      ["Supplier", supplierSummary(item)],
      ["Request item", text(item.data["itemOrService"])],
      ["Quantity", item.data["quantity"] === undefined ? "" : String(item.data["quantity"])],
      ["Service", text(item.data["serviceCatalogueName"])],
      ["Service owner", text(item.data["serviceOwnerName"])],
      ["Merchant", text(item.data["merchant"])],
      ["Expense date", text(item.data["expenseDate"])],
      ["Travel destination", text(item.data["destination"])],
      ["Travel dates", item.data["travelStartDate"] ? `${text(item.data["travelStartDate"])}${item.data["travelEndDate"] ? ` – ${text(item.data["travelEndDate"])}` : ""}` : ""],
      ["Travel estimate", item.data["travelEstimate"] === undefined ? "" : `${text(item.data["currency"])} ${money(item.data["travelEstimate"])}`],
      ["Travel advance ceiling", item.data["travelAdvanceCap"] === undefined ? "" : `${text(item.data["currency"])} ${money(item.data["travelAdvanceCap"])}`],
      ["Travel policy exception", text(item.data["travelPolicyExceptionReason"])],
      ["Quote / invoice reference", text(item.data["quotationReference"])],
      ["Receipt reference", text(item.data["receiptReference"])],
      ["Decision reason", text(item.data["decisionReason"])],
      ["Return reason", text(item.data["returnReason"])],
      ["Cancellation reason", text(item.data["cancellationReason"])],
    ];
    return entries.filter(([, value]) => value.trim().length > 0);
  };
  const decisionRecords = (item: BusinessItem) => ([
    ["Department review", item.data["departmentApprovedBy"]],
    ["Purchasing review", item.data["procurementReviewedBy"]],
    ["Finance review", item.data["financeApprovedBy"]],
    ["Final approval", item.data["approvedBy"]],
    ["Travel exception review", item.data["policyExceptionReviewedBy"]],
  ] as Array<[string, unknown]>).flatMap(([label, id]) => {
    const name = memberName(id);
    return name ? [{ label, name }] : [];
  });
  const pendingStep = (status: string) => ({
    Pending_Dept_Review: "Department lead review",
    Pending_Procurement: "Purchasing review",
    Pending_Finance: "Finance budget approval",
    Pending_Admin: "Admin high-value approval",
    Pending_Policy_Exception: "Finance travel-policy exception review",
    Approved: "Approved · awaiting settlement",
    Settled: "Settled",
    Rejected: "Rejected",
    Cancelled: "Cancelled",
    Returned: "Returned to requester · changes required",
  }[status] || status.replaceAll("_", " "));
  const availableActions = (item: BusinessItem) => {
    const status = text(item.data["status"]);
    const exception = status === "Pending_Policy_Exception";
    const canReview = item.ownerId !== actor.membership_id && (
      (status === "Pending_Dept_Review" && (admin || (lead && actor.department_code === department(item.departmentId))))
      || (status === "Pending_Procurement" && procurement)
      || (status === "Pending_Finance" && finance)
      || (status === "Pending_Admin" && admin)
    );
    const awaitingReview = ["Pending_Dept_Review", "Pending_Procurement", "Pending_Finance", "Pending_Admin", "Pending_Policy_Exception"].includes(status);
    const hasReviewerDecision = ["departmentApprovedBy", "procurementReviewedBy", "financeApprovedBy", "approvedBy", "reviewedBy", "policyExceptionReviewedBy"].some(key => Boolean(item.data[key]));
    const canEdit = item.ownerId === actor.membership_id && (status === "Returned" || (awaitingReview && !hasReviewerDecision));
    const canResubmit = item.ownerId === actor.membership_id && status === "Returned" && Boolean(item.data["editedAfterReturnAt"]);
    const canCancel = item.ownerId === actor.membership_id && (awaitingReview || status === "Returned");
    const canReturn = (canReview || (exception && finance && item.ownerId !== actor.membership_id));
    return { status, exception, canReview, canReviewException: exception && finance && item.ownerId !== actor.membership_id, canPost: status === "Approved" && finance && item.ownerId !== actor.membership_id, canCancel, canEdit, canResubmit, canReturn };
  };
  const tableClass = "w-full text-left text-xs";
  const cell = "px-3 py-3";
  const box = "overflow-x-auto rounded-xl border border-border bg-card shadow-sm";
  const headers = (labels: string[]) => <thead className="border-b border-border bg-muted/60 text-muted-foreground"><tr>{labels.map(label => <th key={label} className="px-3 py-2.5">{label}</th>)}</tr></thead>;

  return <DepartmentBudgetsWorkspace
    persona={{ id: actor.membership_id, label: actor.display_name, person: actor.display_name, kind: admin ? "admin" : lead ? "lead" : "member" }}
    testMembership={membership}
    allocations={[]}
    expenseRequests={[]}
    sharedPresentation={{
      requestCount: requests.length,
      allocationCount: allocations.length,
      onNewRequest: () => onAction("request_expense", null, { currency: "INR", requiredDate: addBusinessCalendarDays(10), requestType: "travel" }),
      actions: finance ? <Button size="sm" variant="outline" onClick={() => onAction("allocate", null, { currency: "INR", startDate: businessDate() })}>Add allocation</Button> : undefined,
      summary: <>
        {budgetSummaries(data.items).map(summary => <section key={summary.currency} className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label={`Budget summary ${summary.currency}`}>
          {[["Approved Allocation", summary.allocated], ["Committed Reserves", summary.committed], ["Posted Actuals", summary.spent], ["Available Balance", summary.available]].map(([label, value]) => <article key={String(label)} className="rounded-xl border border-border bg-card p-4 shadow-sm"><p className="text-xs text-muted-foreground">{String(label)}</p><p className="mt-1 text-xl font-black">{summary.currency} {money(value)}</p></article>)}
        </section>)}
        {!approvedAllocations.length && <p className="rounded-xl border border-dashed border-border bg-card p-4 text-xs text-muted-foreground">No approved allocation is recorded. Requests remain available; approval requires a valid allocation.</p>}
      </>,
      allocations: <div className={box}><table className={tableClass}>
        {headers(["Department / Category", "Period", "Status", "Currency", "Allocated", "Committed", "Spent", "Available", "Actions"])}
        <tbody>{allocations.map(item => {
          const status = text(item.data["status"]) || "Approved";
          const approved = status === "Approved";
          const canReview = finance && status === "Pending_Approval" && item.ownerId !== actor.membership_id;
          const available = Number(item.data["allocatedAmount"]) - Number(item.data["committedAmount"]) - Number(item.data["spentAmount"]);
          return <tr key={item.id} className="border-b border-border/40">
            <td className={cell}>{department(item.departmentId)} · {text(item.data["category"])}</td><td className={cell}>{text(item.data["periodId"])}</td><td className={cell}>{status.replaceAll("_", " ")}</td><td className={cell}>{text(item.data["currency"])}</td>
            {["allocatedAmount", "committedAmount", "spentAmount"].map(key => <td key={key} className={cell}>{approved ? money(item.data[key]) : "—"}</td>)}
            <td className={`${cell} font-bold`}>{approved ? money(available) : "—"}</td><td className={cell}>{canReview && <div className="flex gap-2"><Button size="sm" onClick={() => onAction("approve_allocation", item)}>Approve</Button><Button size="sm" variant="outline" onClick={() => onAction("reject_allocation", item)}>Reject</Button></div>}</td>
          </tr>;
        })}{!allocations.length && <tr><td colSpan={9} className="p-8 text-center text-muted-foreground">No permitted allocations.</td></tr>}</tbody>
      </table></div>,
      requests: <div className="space-y-3">
        <section aria-label="Expense financial summary" className="space-y-3 rounded-xl border border-border bg-card p-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Expense activity · {selectedYearLabel}</h3>
              <p className="mt-1 text-xs text-muted-foreground">Expense date → travel start → request date. Settled totals include posted actuals only; currencies stay separate.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="expense-financial-year">Financial year</label>
              <select id="expense-financial-year" aria-label="Filter expenses by financial year" className="h-8 rounded-md border border-input bg-background px-2 text-xs" value={financialYear} onChange={event => setFinancialYear(event.target.value === "all" ? "all" : Number(event.target.value))}>
                {years.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
                <option value="all">All financial years</option>
              </select>
              <label className="sr-only" htmlFor="expense-currency">Currency</label>
              <select id="expense-currency" aria-label="Filter expenses by currency" className="h-8 rounded-md border border-input bg-background px-2 text-xs" value={currencyFilter} onChange={event => setCurrencyFilter(event.target.value)}>
                <option value="all">All currencies</option>
                {currencies.map(currency => <option key={currency} value={currency}>{currency}</option>)}
              </select>
            </div>
          </div>
          {currencySummaries.length ? <div className="grid gap-3 xl:grid-cols-2">
            {currencySummaries.map(summary => <article key={summary.currency} className="min-w-0 rounded-lg border border-border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h4 className="text-sm font-semibold">{summary.currency}</h4><p className="text-[11px] text-muted-foreground">{summary.requests} requests · {summary.pending} pending</p></div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span><span className="text-muted-foreground">Requested </span><strong>{money(summary.requestedAmount)}</strong></span>
                  <span><span className="text-muted-foreground">Settled actual </span><strong>{money(summary.settledAmount)}</strong></span>
                </div>
              </div>
              {financialYear !== "all" ? <div className="mt-3 h-48" aria-label={`${summary.currency} requested and settled actuals by month`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={expenseMonthlySeries(periodRequests, financialYear, summary.currency)} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis width={54} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={value => Number(value).toLocaleString("en-IN", { notation: "compact", maximumFractionDigits: 1 })} />
                    <Tooltip formatter={(value, name) => [`${summary.currency} ${money(value)}`, name === "requested" ? "Requested" : "Settled actual"]} labelStyle={{ color: "hsl(var(--foreground))" }} contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--popover-foreground))" }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} formatter={value => value === "requested" ? "Requested" : "Settled actual"} />
                    <Bar dataKey="requested" name="requested" fill="#7c3aed" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="settled" name="settled" fill="#059669" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div> : <p className="mt-3 rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">Choose a financial year to see the month-by-month view.</p>}
            </article>)}
          </div> : <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">No permitted expense requests for this period and currency.</p>}
        </section>
        {exceptions.length > 0 && <section className="rounded-xl border border-amber-400/50 bg-amber-50/60 p-3 dark:bg-amber-950/20">
          <h3 className="text-sm font-semibold">Travel-policy exceptions awaiting Finance review · {exceptions.length}</h3>
          <div className="mt-2 space-y-2">{exceptions.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 text-xs">
            <div><p className="font-medium">EXP-{item.id.slice(0, 8)} · {text(item.data["requesterName"])} · {department(item.departmentId)}</p><p className="text-muted-foreground">Estimate {text(item.data["currency"])} {money(item.data["travelEstimate"])} · ceiling {text(item.data["currency"])} {money(item.data["travelAdvanceCap"])} · {text(item.data["travelPolicyExceptionReason"])}</p></div>
            <Button size="sm" variant="outline" onClick={() => selectRequest(item.id)}>View request</Button>
          </article>)}</div>
        </section>}
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Search expense requests" className="h-8 min-w-[14rem] max-w-sm flex-1 rounded-lg border border-input bg-background px-3 text-xs" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search reference, category, details…" />
          <select aria-label="Filter expense register by request type" className="h-8 rounded-md border border-input bg-background px-2 text-xs" value={requestTypeFilter} onChange={event => setRequestTypeFilter(event.target.value)}>
            <option value="all">All request types</option><option value="travel">Travel / advance</option><option value="reimbursement">Reimbursement</option><option value="purchase">Purchase request</option>
          </select>
          <select aria-label="Filter expense register by status" className="h-8 rounded-md border border-input bg-background px-2 text-xs" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            <option value="all">All statuses</option>
            {[...new Set(requests.map(item => text(item.data["status"])).filter(Boolean))].sort().map(status => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
          </select>
          {(search || statusFilter !== "all" || requestTypeFilter !== "all") && <Button size="sm" variant="ghost" onClick={() => { setSearch(""); setStatusFilter("all"); setRequestTypeFilter("all"); }}>Clear filters</Button>}
          {finance && <Button size="sm" variant="outline" disabled={!filtered.length} onClick={() => downloadExpenseRegisterCsv(expenseRegisterCsv(filtered, data), `SSM_Expense_Register_${businessDate()}.csv`)}>Export filtered CSV ({filtered.length})</Button>}
        </div>
        <div className={box}><table className={tableClass}>
          {headers(["Reference / Requester", "Request / Category", "Amount", "Request details", "Status", "Actions"])}
          <tbody>{filtered.map(item => {
            const status = displayStatus(item);
            return <tr key={item.id} className="border-b border-border/40">
              <td className={cell}><p className="font-mono text-primary">EXP-{item.id.slice(0, 8)}</p>{text(item.data["requesterName"])}</td>
              <td className={cell}>{requestType(item)} · {text(item.data["category"])} · {department(item.departmentId)}</td>
              <td className={`${cell} whitespace-nowrap font-semibold`}>{text(item.data["currency"])} {money(item.data["amount"])}</td>
              <td className={cell}>
                {text(item.data["serviceCatalogueName"]) && <p className="font-medium">{text(item.data["serviceCatalogueName"])}</p>}
                {text(item.data["serviceOwnerName"]) && <p className="text-muted-foreground">Responsible owner: {text(item.data["serviceOwnerName"])}</p>}
                {projectSummary(item) && <p className="text-muted-foreground">Project: {projectSummary(item)}</p>}
                {text(item.data["requiredDate"]) && <p className="text-muted-foreground">Required by {text(item.data["requiredDate"])} · {expenseDueCountdown(item.data["requiredDate"]) || "Date unavailable"}</p>}
                {item.data["itemOrService"] && <p className="text-muted-foreground">{text(item.data["itemOrService"])}{item.data["quantity"] ? ` · Qty ${String(item.data["quantity"])}` : ""}</p>}
                {text(item.data["requestType"]) === "purchase" && supplierSummary(item) && <p className="text-muted-foreground">Supplier: {supplierSummary(item)}</p>}
                {item.data["destination"] && <p className="text-muted-foreground">{text(item.data["destination"])}{item.data["travelStartDate"] ? ` · ${text(item.data["travelStartDate"])} to ${text(item.data["travelEndDate"])}` : ""}</p>}
                {item.data["travelEstimate"] && <p className="text-muted-foreground">Estimate {text(item.data["currency"])} {money(item.data["travelEstimate"])} · cap {text(item.data["currency"])} {money(item.data["travelAdvanceCap"])}</p>}
                {item.data["travelPolicyExceptionReason"] && <p className="text-amber-700 dark:text-amber-300">Policy exception: {text(item.data["travelPolicyExceptionReason"])}</p>}
                {item.data["merchant"] && <p className="text-muted-foreground">{text(item.data["merchant"])}{item.data["expenseDate"] ? ` · ${text(item.data["expenseDate"])}` : ""}</p>}
                {item.data["quotationReference"] && <p className="text-muted-foreground">Quote / invoice: {text(item.data["quotationReference"])}</p>}
              </td>
              <td className={cell}><span className="rounded-full border border-border px-2 py-1">{status.replaceAll("_", " ")}</span></td>
              <td className={cell}><Button size="sm" variant="outline" onClick={() => selectRequest(item.id)}>View details</Button></td>
            </tr>;
          })}{!filtered.length && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No matching permitted expense requests.</td></tr>}</tbody>
        </table></div>
        {!selectedRequest && selectedRequestId && <p role="status" className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">This expense request is unavailable or you do not have permission to view it.</p>}
        <Dialog open={Boolean(selectedRequest)} onOpenChange={open => { if (!open) clearSelectedRequest(); }}>
          <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
            {selectedRequest && (() => {
              const request = selectedRequest;
              const currentStatus = displayStatus(request);
              const actions = availableActions(request);
              const recordedDecisions = decisionRecords(request);
              const canDownloadVoucher = currentStatus === "Settled" && (finance || request.ownerId === actor.membership_id);
              const downloadVoucher = () => {
                const project = request.projectId ? data.projects.find(value => value.id === request.projectId) : undefined;
                const supplierId = text(request.data["supplierId"]);
                const supplier = supplierId ? data.suppliers.find(value => value.id === supplierId) : undefined;
                const requester = request.ownerId ? data.members.find(value => value.id === request.ownerId) : undefined;
                const settledBy = memberName(request.data["postedBy"]);
                const document = createExpenseSettlementVoucher(request, {
                  requester: text(request.data["requesterName"]) || requester?.name || "Requester unavailable",
                  department: department(request.departmentId),
                  project: project ? `${project.reference} · ${project.title}` : request.projectId ? `Linked project ${request.projectId}` : "Not project-linked",
                  supplier: supplier ? `${supplier.reference} · ${supplier.title}` : supplierId ? `Linked supplier ${supplierId}` : text(request.data["supplierName"]) || "No linked supplier",
                  settledBy: settledBy || "Finance reviewer",
                  approvalChain: recordedDecisions.map((decision) => ({ step: decision.label, reviewer: decision.name })),
                });
                document.save(`SSM_Expense_Voucher_EXP-${request.id.slice(0, 8)}.pdf`);
              };
              const runAction = (action: BusinessAction, values?: Record<string, string>) => {
                clearSelectedRequest();
                onAction(action, request, values);
              };
              return <>
                <DialogHeader className="pr-8">
                  <DialogTitle className="text-left">Expense Request · EXP-{request.id.slice(0, 8)}</DialogTitle>
                  <DialogDescription className="text-left">{requestType(request)} · {text(request.data["category"])} · {department(request.departmentId)}{text(request.data["requiredDate"]) ? ` · Required by ${text(request.data["requiredDate"])} · ${expenseDueCountdown(request.data["requiredDate"]) || "Date unavailable"}` : ""}</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 sm:grid-cols-3">
                  <section className="rounded-lg border border-border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">Requested amount</p><p className="mt-1 text-lg font-semibold">{text(request.data["currency"])} {money(request.data["amount"])}</p></section>
                  <section className="rounded-lg border border-border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">Current status</p><p className="mt-1 text-sm font-semibold">{currentStatus.replaceAll("_", " ")}</p></section>
                  <section className="rounded-lg border border-border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">Current step</p><p className="mt-1 text-sm font-semibold">{pendingStep(currentStatus)}</p></section>
                </div>
                <section className="rounded-lg border border-border p-3">
                  <h3 className="text-sm font-semibold">Request details</h3>
                  <dl className="mt-2 grid gap-x-5 gap-y-3 sm:grid-cols-2">
                    {[["Requester", text(request.data["requesterName"]) || memberName(request.ownerId)], ["Department", department(request.departmentId)], ["Project", projectSummary(request)], ["Supplier", supplierSummary(request)], ...requestDetails(request)].filter(([, value]) => value).map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-sm">{value}</dd></div>)}
                  </dl>
                </section>
                {text(request.data["evidenceFileId"]) && (
                  <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
                    <div><h3 className="text-sm font-semibold">Verified receipt evidence</h3><p className="mt-1 text-xs text-muted-foreground">{text(request.data["evidenceRef"]) || "Receipt / invoice"}</p></div>
                    {onDownloadEvidence && <Button size="sm" variant="outline" onClick={() => onDownloadEvidence(text(request.data["evidenceFileId"]))}>Open receipt</Button>}
                  </section>
                )}
                <section className="rounded-lg border border-border p-3">
                  <h3 className="text-sm font-semibold">Saved review summary</h3>
                  {recordedDecisions.length ? <ul className="mt-2 grid gap-2 sm:grid-cols-2">{recordedDecisions.map(decision => <li key={decision.label} className="rounded-md bg-muted/40 px-3 py-2 text-sm"><span className="text-muted-foreground">{decision.label}: </span>{decision.name}</li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">No reviewer decision is recorded on this request yet.</p>}
                </section>
                <section className="rounded-lg border border-border p-3">
                  <h3 className="text-sm font-semibold">Activity history</h3>
                  {activityQuery.isPending && <p role="status" className="mt-2 text-sm text-muted-foreground">Loading saved activity…</p>}
                  {activityQuery.error && <p role="status" className="mt-2 text-sm text-muted-foreground">Saved activity history is not available in this workspace yet.</p>}
                  {activityQuery.data?.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No activity has been recorded for this request yet.</p>}
                  {Boolean(activityQuery.data?.length) && <ol className="mt-3 space-y-0 border-l border-border pl-4">
                    {activityQuery.data?.map(event => <li key={event.id} className="relative pb-4 last:pb-0">
                      <span className="absolute -left-[21px] top-1.5 size-2 rounded-full border border-primary bg-background" />
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="text-sm font-medium">{{raised:"Request submitted",routed:"Review routed",approved:"Approved",rejected:"Rejected",settled:"Actuals posted",cancelled:"Cancelled",sent_back:"Sent back for changes",resubmitted:"Resubmitted for review",remark:"Participant remark",updated:"Request updated"}[event.eventType]}</p>
                        <time className="text-[11px] text-muted-foreground" dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{event.actorName} · {event.actorRole.replaceAll("_", " ")}{event.actorDepartmentCode ? ` · ${event.actorDepartmentCode}` : ""}</p>
                      {(event.fromStatus || event.toStatus) && <p className="mt-1 text-xs text-muted-foreground">{event.fromStatus ? event.fromStatus.replaceAll("_", " ") : "Created"}{event.toStatus && ` → ${event.toStatus.replaceAll("_", " ")}`}</p>}
                      {event.details && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{event.details}</p>}
                      {event.changedFields.length > 0 && <p className="mt-1 text-[11px] text-muted-foreground">Changed: {event.changedFields.map(field => field.replace(/([A-Z])/g, " $1").toLowerCase()).join(", ")}</p>}
                    </li>)}
                  </ol>}
                  <p className="mt-3 text-[11px] text-muted-foreground">Activity records show who changed the request, when, and its status transition. Values remain on the request itself.</p>
                </section>
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                  <Button size="sm" variant="outline" onClick={async () => {
                    const url = new URL(window.location.href);
                    url.searchParams.set("expenseId", request.id);
                    try {
                      await navigator.clipboard.writeText(url.toString());
                      setShareLinkCopied(true);
                    } catch {
                      setShareLinkCopied(false);
                    }
                  }}>{shareLinkCopied ? "Link copied" : "Copy share link"}</Button>
                  {canDownloadVoucher && <Button size="sm" variant="outline" onClick={downloadVoucher}>Download settlement voucher</Button>}
                  {actions.canEdit && <Button size="sm" variant="outline" onClick={() => onAction("edit_expense", request, { amount: String(request.data["amount"] ?? ""), currency: text(request.data["currency"]), category: text(request.data["category"]), purpose: text(request.data["purpose"]), requiredDate: text(request.data["requiredDate"]) })}>Edit request</Button>}
                  {actions.canResubmit && <Button size="sm" onClick={() => runAction("resubmit_expense")}>Resubmit for review</Button>}
                  {actions.canReturn && <Button size="sm" variant="outline" onClick={() => runAction("send_back_expense")}>Send back for changes</Button>}
                  <Button size="sm" variant="outline" onClick={() => runAction("add_expense_remark")}>Add remark</Button>
                  {actions.canReview && <><Button size="sm" onClick={() => runAction("approve_expense")}>{actions.status === "Pending_Procurement" ? "Review / forward to Finance" : "Review / approve"}</Button><Button size="sm" variant="outline" onClick={() => runAction("reject_expense")}>Reject</Button></>}
                  {actions.canCancel && <Button size="sm" variant="outline" onClick={() => runAction("cancel_expense")}>Cancel request</Button>}
                  {actions.canReviewException && <><Button size="sm" onClick={() => runAction("approve_travel_exception")}>Approve exception</Button><Button size="sm" variant="outline" onClick={() => runAction("reject_travel_exception")}>Reject exception</Button></>}
                  {actions.canPost && <Button size="sm" onClick={() => runAction("post_expense")}>Post actuals</Button>}
                </div>
              </>;
            })()}
          </DialogContent>
        </Dialog>
      </div>,
    }}
  />;
}
