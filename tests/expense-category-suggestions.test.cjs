const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = fs.readFileSync(path.resolve("src/lib/expense-suggestions.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const loaded = { exports: {} };
new Function("module", "exports", compiled)(loaded, loaded.exports);
const { suggestExpenseCategoryForStage } = loaded.exports;

test("expense category suggestion uses request and phase context without forcing selection", () => {
  const categories = [
    "Travel & Transport",
    "Engineering & Professional Services",
    "Electronic Components & Sensors",
    "Consumables & Lab Supplies",
    "Testing & External Laboratory Services",
    "Maintenance & Calibration",
  ];
  assert.equal(suggestExpenseCategoryForStage("TG-02 · Design", "travel", categories), "Travel & Transport");
  assert.equal(suggestExpenseCategoryForStage("TG-01 · Feasibility", "purchase", categories), "Engineering & Professional Services");
  assert.equal(suggestExpenseCategoryForStage("TG-04 · Schematic Development", "purchase", categories), "Electronic Components & Sensors");
  assert.equal(suggestExpenseCategoryForStage("TG-05 · Pilot Build", "purchase", categories), "Consumables & Lab Supplies");
  assert.equal(suggestExpenseCategoryForStage("TG-06 · DVP&R Validation", "purchase", categories), "Testing & External Laboratory Services");
  assert.equal(suggestExpenseCategoryForStage("TG-09 · Service", "purchase", categories), "Maintenance & Calibration");
  assert.equal(suggestExpenseCategoryForStage("TG-04 · Design", "reimbursement", categories), "");
  assert.equal(suggestExpenseCategoryForStage("TG-04 · Design", "purchase", categories, "Maintenance & Calibration"), "Maintenance & Calibration");
  assert.equal(suggestExpenseCategoryForStage("TG-04 · Design", "purchase", ["Other"]), "");
});

test("expense form keeps Finance category manual and has no separate business-purpose input", () => {
  const ui = fs.readFileSync(path.resolve("src/components/SharedBusinessWorkspace.tsx"), "utf8");
  assert.match(ui, /<SharedMasterSelect label="Finance category" value=\{values\['category'\]\|\|''\} required disabled=\{!expenseDepartment\|\|expenseOptions\.isPending\|\|expenseOptions\.isFetching\|\|Boolean\(expenseOptions\.error\)\|\|!expenseOptions\.data\?\.categories\.length\} options=\{\(expenseOptions\.data\?\.categories\|\|\[\]\)\.map/);
  assert.match(ui, /Use suggestion/);
  assert.match(ui, /action === "edit_expense"[\s\S]*field\("purpose", "Request details \/ justification"\)/);
  assert.match(ui, /category: values\['category'\]/);
  assert.doesNotMatch(ui, /category:\s*\(values\['requestType'\].*Travel & Transport/);
});

test("unlisted purchase supplier stays a sourcing suggestion and is never presented as a linked master", () => {
  const ui = fs.readFileSync(path.resolve("src/components/SharedBusinessWorkspace.tsx"), "utf8");
  const queueUi = fs.readFileSync(path.resolve("src/components/SharedBudgetPresentation.tsx"), "utf8");
  assert.match(ui, /Suggest an unlisted supplier/);
  assert.match(ui, /Supplier suggestion \(not a linked master\)/);
  assert.match(ui, /A purchase order still requires a selected, approved Supplier master/);
  assert.match(ui, /Supplier suggestion · unlinked/);
  assert.match(ui, /const reviewProject = target\?\.projectId \? data\.projects\.find\(project => project\.id === target\.projectId\) : undefined/);
  assert.match(ui, /<dt className="font-medium">Project<\/dt>/);
  assert.match(ui, /Project link \$\{target\.projectId\.slice\(0, 8\)\} · canonical name unavailable/);
  assert.match(queueUi, /const projectSummary = \(item: BusinessItem\)/);
  assert.match(queueUi, /data\.suppliers\.find\(value => value\.id === supplierId\)/);
  assert.match(queueUi, /Project: \{projectSummary\(item\)\}/);
  assert.match(queueUi, /item\.projectId \? `Project link \$\{item\.projectId\.slice\(0, 8\)\} · canonical name unavailable/);
  assert.match(queueUi, /unlinked sourcing suggestion/);
  assert.match(queueUi, /Supplier: \{supplierSummary\(item\)\}/);
});

test("travel policy status stays truthful before department selection and for unpublished policy", () => {
  const ui = fs.readFileSync(path.resolve("src/components/SharedBusinessWorkspace.tsx"), "utf8");
  assert.match(ui, /Boolean\(expenseDepartment\)&&effectiveTravelPolicyQuery\.isPending/);
  assert.match(ui, /No published travel policy applies to this department and trip date/);
});

test("shared expense requests show role-gated actions and server-recorded activity history", () => {
  const ui = fs.readFileSync(path.resolve("src/components/SharedBudgetPresentation.tsx"), "utf8");
  const formUi = fs.readFileSync(path.resolve("src/components/SharedBusinessWorkspace.tsx"), "utf8");
  assert.match(ui, /<Dialog open=\{Boolean\(selectedRequest\)\}/);
  assert.match(ui, /<DialogTitle className="text-left">Expense Request/);
  assert.match(ui, /Current step/);
  assert.match(ui, /Saved review summary/);
  assert.match(ui, /Activity history/);
  assert.match(ui, /getBusinessItemActivity/);
  assert.match(ui, /Values remain on the request itself/);
  assert.match(ui, /actions\.canReview &&/);
  assert.match(ui, /status === "Pending_Dept_Review" && \(admin \|\| \(lead && actor\.department_code === department\(item\.departmentId\)\)\)\)/);
  assert.match(ui, /actions\.canReviewException &&/);
  assert.match(ui, /actions\.canPost &&/);
  assert.match(ui, /runAction\("approve_expense"/);
  assert.match(ui, /runAction\("reject_expense"/);
  assert.match(ui, /runAction\("post_expense"/);
  assert.match(ui, /const canCancel = item\.ownerId === actor\.membership_id && \(awaitingReview \|\| status === "Returned"\)/);
  assert.match(ui, /actions\.canCancel &&[\s\S]*Cancel request/);
  assert.match(ui, /actions\.canEdit &&[\s\S]*Edit request/);
  assert.match(ui, /actions\.canReturn &&[\s\S]*Send back for changes/);
  assert.match(ui, /actions\.canResubmit &&[\s\S]*Resubmit for review/);
  assert.match(ui, /runAction\("add_expense_remark"\)/);
  assert.match(ui, /event\.details &&[\s\S]*event\.details/);
  assert.match(ui, /sent_back:"Sent back for changes"[\s\S]*resubmitted:"Resubmitted for review"/);
  assert.match(formUi, /action === "cancel_expense"[\s\S]*Cancellation reason \(required\)/);
  assert.match(formUi, /action === "send_back_expense"[\s\S]*What needs to be corrected\?/);
  assert.match(formUi, /action === "add_expense_remark"[\s\S]*append-only activity item/);
  assert.match(formUi, /action === "edit_expense"[\s\S]*Choose a Finance category configured for this department/);
  assert.match(formUi, /action === "resubmit_expense"[\s\S]*Edit the request before resubmitting/);
  assert.match(fs.readFileSync(path.resolve("src/lib/business-workspace.functions.ts"), "utf8"), /"cancel_expense"/);
  assert.match(fs.readFileSync(path.resolve("src/lib/business-workspace.functions.ts"), "utf8"), /"send_back_expense"[\s\S]*"add_expense_remark"[\s\S]*"edit_expense"[\s\S]*"resubmit_expense"/);
  assert.match(ui, /onClick=\{\(\) => selectRequest\(item\.id\)\}/);
});
