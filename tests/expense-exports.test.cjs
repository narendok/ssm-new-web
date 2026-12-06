const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("expense CSV exports only supplied authorized rows with escaped values and canonical links", async () => {
  const { expenseRegisterCsv } = await import("../src/lib/expense-exports.ts");
  const expense = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", kind: "expense", ownerId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    departmentId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", projectId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", version: 1,
    data: { status: "Settled", requestType: "purchase", category: "Other", currency: "INR", amount: 10, actualAmount: 9,
      purpose: 'Part, "A"', supplierId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", supplierName: "unlinked prose", postedAt: "2026-12-05T12:00:00Z", postingRef: "FIN-POST-1", evidenceRef: "INV-22", evidenceFileId: "11111111-1111-4111-8111-111111111111", postedBy: "ffffffff-ffff-4fff-8fff-ffffffffffff" },
  };
  const unrelated = { ...expense, id: "99999999-9999-4999-8999-999999999999", kind: "allocation" };
  const snapshot = {
    departments: [{ id: expense.departmentId, code: "EHW" }],
    projects: [{ id: expense.projectId, reference: "HLPL-01", title: "Test project" }],
    suppliers: [{ id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", reference: "SUP-01", title: "Canonical supplier" }],
    members: [{ id: expense.ownerId, name: "Employee" }],
  };
  const csv = expenseRegisterCsv([expense, unrelated], snapshot);
  assert.match(csv, /^\uFEFF/);
  assert.match(csv, /"EXP-aaaaaaaa","aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"/);
  assert.match(csv, /"Part, ""A"""/);
  assert.match(csv, /"dddddddd-dddd-4ddd-8ddd-dddddddddddd","HLPL-01","Test project"/);
  assert.match(csv, /"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","SUP-01","Canonical supplier",""/);
  assert.match(csv, /"2026-12-05T12:00:00Z","FIN-POST-1","INV-22","11111111-1111-4111-8111-111111111111"/);
  assert.doesNotMatch(csv, /99999999-9999-4999-8999-999999999999/);
  assert.doesNotMatch(csv, /unlinked prose/);
});

test("settlement voucher requires a fully posted expense and emits a PDF document", async () => {
  const { createExpenseSettlementVoucher } = await import("../src/lib/expense-exports.ts");
  const voucherSource = fs.readFileSync(path.resolve(__dirname, "../src/lib/expense-exports.ts"), "utf8");
  const item = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", kind: "expense", ownerId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    departmentId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", projectId: null, version: 3,
    data: { status: "Settled", requestType: "reimbursement", category: "Travel", currency: "INR", amount: 1000,
      actualAmount: 920, purpose: "Site visit", postedAt: "2026-12-05T12:00:00Z", postingRef: "FIN-POST-1", evidenceRef: "RECEIPT-22", evidenceFileId: "11111111-1111-4111-8111-111111111111" },
  };
  const pdf = createExpenseSettlementVoucher(item, {
    requester: "Test employee", department: "EHW", project: "Not project-linked", supplier: "No linked supplier", settledBy: "Finance reviewer",
  }).output();
  assert.match(pdf, /^%PDF-/);
  assert.match(pdf, /Expense Settlement Voucher/);
  assert.match(pdf, /5 Dec 2026/);
  assert.match(pdf, /11111111-1111-4111-8111-111111111111/);
  assert.match(pdf, /nine hundred twenty Rupees only/);
  assert.match(pdf, /No approval chain details recorded/);
  assert.match(voucherSource, /roundedRect\(margin, 12, width - margin \* 2, y \+ 14 - 12/,
    "voucher border fits the content height instead of leaving a large fixed blank area");
  const approvedPdf = createExpenseSettlementVoucher({ ...item, data: { ...item.data, departmentApprovedBy: "lead-1", financeApprovedBy: "finance-1" } }, {
    requester: "Test employee", department: "EHW", project: "Not project-linked", supplier: "No linked supplier", settledBy: "Finance reviewer",
    approvalChain: [{ step: "Department review", reviewer: "EHW Lead" }, { step: "Finance review", reviewer: "Finance Reviewer" }],
  }).output();
  assert.match(approvedPdf, /Department review: EHW Lead/);
  assert.match(approvedPdf, /Finance review:/);
  assert.match(approvedPdf, /Finance Reviewer/);
  assert.throws(() => createExpenseSettlementVoucher({ ...item, data: { ...item.data, status: "Approved" } }, {
    requester: "Test employee", department: "EHW", project: "", supplier: "", settledBy: "Finance reviewer",
  }), /SETTLED_EXPENSE_REQUIRED/);
  assert.throws(() => createExpenseSettlementVoucher({ ...item, data: { ...item.data, evidenceRef: "" } }, {
    requester: "Test employee", department: "EHW", project: "", supplier: "", settledBy: "Finance reviewer",
  }), /SETTLEMENT_REFERENCES_REQUIRED/);
});

test("expense export entry points remain limited to authorized Finance and settled request owners", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "../src/components/SharedBudgetPresentation.tsx"), "utf8");
  assert.match(source, /\{finance && <Button[\s\S]*?Export filtered CSV/);
  assert.match(source, /currentStatus === "Settled" && \(finance \|\| request\.ownerId === actor\.membership_id\)/);
  assert.match(source, /createExpenseSettlementVoucher\(request,[\s\S]*?settledBy/);
  assert.match(source, /approvalChain: recordedDecisions\.map\(\(decision\) => \(\{ step: decision\.label, reviewer: decision\.name \}\)\)/,
    'voucher approval chain is built from the same saved reviewer decisions shown in the authorized detail view');
  assert.match(source, /\["Purchasing review", item\.data\["procurementReviewedBy"\]\]/,
    'purchase requests retain the recorded Purchasing reviewer in the voucher approval chain');
});
