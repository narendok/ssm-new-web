import { jsPDF } from "jspdf";
import type { BusinessItem, BusinessSnapshot } from "./business-workspace.functions";
import { amountInIndianWords } from "./business-money.ts";

const value = (input: unknown) => input === null || input === undefined ? "" : String(input);
const csvCell = (input: unknown) => `"${value(input).replaceAll('"', '""')}"`;

export function expenseRegisterCsv(items: BusinessItem[], snapshot: BusinessSnapshot) {
  const expenseItems = items.filter((item) => item.kind === "expense");
  const headers = [
    "request_reference", "request_id", "created_at", "requester_id", "requester", "department_id", "department_code",
    "request_type", "status", "category", "currency", "requested_amount", "actual_amount", "purpose", "required_date",
    "project_id", "project_reference", "project_title", "supplier_id", "supplier_reference", "supplier_title", "supplier_suggestion",
    "posted_at", "posting_reference", "evidence_reference", "evidence_file_id", "settled_by_id",
  ];
  const rows = expenseItems.map((item) => {
    const department = snapshot.departments.find((entry) => entry.id === item.departmentId);
    const project = snapshot.projects.find((entry) => entry.id === item.projectId);
    const supplierId = value(item.data["supplierId"]);
    const supplier = snapshot.suppliers.find((entry) => entry.id === supplierId);
    const requesterId = item.ownerId || "";
    const requester = snapshot.members.find((entry) => entry.id === requesterId);
    return [
      `EXP-${item.id.slice(0, 8)}`, item.id, item.data["createdAt"], requesterId,
      item.data["requesterName"] || requester?.name, item.departmentId, department?.code,
      item.data["requestType"] || "travel", item.data["status"], item.data["category"], item.data["currency"], item.data["amount"],
      item.data["actualAmount"], item.data["purpose"], item.data["requiredDate"], item.projectId, project?.reference, project?.title,
      supplierId, supplier?.reference, supplier?.title, supplier ? "" : item.data["supplierName"], item.data["postingRef"],
      item.data["postedAt"], item.data["postingRef"], item.data["evidenceRef"], item.data["evidenceFileId"], item.data["postedBy"],
    ].map(csvCell).join(",");
  });
  return `\uFEFF${headers.map(csvCell).join(",")}\r\n${rows.join("\r\n")}`;
}

export type SettlementVoucherContext = {
  requester: string;
  department: string;
  project: string;
  supplier: string;
  settledBy: string;
  approvalChain?: Array<{ step: string; reviewer: string }>;
};

export function createExpenseSettlementVoucher(item: BusinessItem, context: SettlementVoucherContext) {
  if (item.kind !== "expense" || item.data["status"] !== "Settled") {
    throw new Error("SETTLED_EXPENSE_REQUIRED");
  }
  const actualAmount = Number(item.data["actualAmount"]);
  if (!Number.isFinite(actualAmount) || actualAmount < 0 || !value(item.data["postingRef"]).trim() || !value(item.data["evidenceRef"]).trim()) {
    throw new Error("SETTLEMENT_REFERENCES_REQUIRED");
  }

  const document = new jsPDF({ unit: "mm", format: "a4" });
  const width = document.internal.pageSize.getWidth();
  const margin = 18;
  let y = 22;
  document.setDrawColor(148, 163, 184);
  document.setLineWidth(0.4);
  document.setFont("helvetica", "bold");
  document.setFontSize(10);
  document.setTextColor(71, 85, 105);
  document.text("SSM ONE", margin + 7, y);
  document.setFontSize(19);
  document.setTextColor(15, 23, 42);
  document.text("Expense Settlement Voucher", margin + 7, y + 13);
  document.setFontSize(10);
  document.setTextColor(71, 85, 105);
  document.text(`EXP-${item.id.slice(0, 8)}`, width - margin - 7, y + 13, { align: "right" });
  y += 24;
  document.setDrawColor(203, 213, 225);
  document.line(margin + 7, y, width - margin - 7, y);
  y += 10;

  const addField = (label: string, content: unknown, x: number, fieldY: number, maxWidth: number) => {
    document.setFont("helvetica", "normal");
    document.setFontSize(8);
    document.setTextColor(100, 116, 139);
    document.text(label.toUpperCase(), x, fieldY);
    document.setFont("helvetica", "normal");
    document.setFontSize(10);
    document.setTextColor(15, 23, 42);
    const lines = document.splitTextToSize(value(content) || "—", maxWidth);
    document.text(lines, x, fieldY + 5);
    return Math.max(1, lines.length) * 5;
  };
  const postedAt = value(item.data["postedAt"]);
  const parsedPostedAt = new Date(postedAt);
  const postingDate = postedAt && Number.isFinite(parsedPostedAt.getTime())
    ? parsedPostedAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : "Not recorded";
  const fields: Array<[string, unknown]> = [
    ["Requester", context.requester], ["Department", context.department], ["Request type", item.data["requestType"] || "travel"],
    ["Category", item.data["category"]], ["Purpose", item.data["purpose"]], ["Project", context.project], ["Supplier", context.supplier],
    ["Requested amount", `${value(item.data["currency"])} ${value(item.data["amount"])}`],
    ["Settled actual", `${value(item.data["currency"])} ${actualAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`],
    ["Settled amount in words", amountInIndianWords(actualAmount, value(item.data["currency"]))],
    ["Posting date", postingDate],
    ["Finance posting reference", item.data["postingRef"]], ["Evidence reference", item.data["evidenceRef"]],
    ["Verified evidence file ID", item.data["evidenceFileId"]], ["Settled by", context.settledBy],
    ["Recorded approval chain", context.approvalChain?.length
      ? context.approvalChain.map((entry) => `${entry.step}: ${entry.reviewer}`).join("; ")
      : "No approval chain details recorded"],
  ];
  const columnGap = 10;
  const columnWidth = (width - margin * 2 - 14 - columnGap) / 2;
  for (let index = 0; index < fields.length; index += 2) {
    const rowHeight = Math.max(
      addField(fields[index]![0], fields[index]![1], margin + 7, y, columnWidth),
      fields[index + 1] ? addField(fields[index + 1]![0], fields[index + 1]![1], margin + 7 + columnWidth + columnGap, y, columnWidth) : 0,
    );
    y += rowHeight + 7;
  }
  y += 3;
  document.setDrawColor(203, 213, 225);
  document.line(margin + 7, y, width - margin - 7, y);
  y += 9;
  document.setFont("helvetica", "normal");
  document.setFontSize(8);
  document.setTextColor(100, 116, 139);
  document.text("Generated from the saved SSM expense record. This voucher is a reference document, not a bank payment instruction.", margin + 7, y, { maxWidth: width - margin * 2 - 14 });
  document.setDrawColor(148, 163, 184);
  document.roundedRect(margin, 12, width - margin * 2, y + 14 - 12, 2, 2);
  return document;
}

export function downloadExpenseRegisterCsv(csv: string, fileName = "SSM_Expense_Register.csv") {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
