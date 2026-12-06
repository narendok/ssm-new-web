const test = require("node:test");
const assert = require("node:assert/strict");

const row = (id, data) => ({
  id, kind: "expense", ownerId: `owner-${id}`, departmentId: "dept-1", projectId: null, version: 1, data,
});

test("Indian FY follows the April 1 boundary and converts timestamps in Asia/Kolkata", async () => {
  const { expenseFinancialYearStart, financialYearLabel, currentIndianFinancialYearStart } = await import("../src/lib/expense-analytics.ts");
  assert.equal(expenseFinancialYearStart("2026-03-31"), 2025);
  assert.equal(expenseFinancialYearStart("2026-04-01"), 2026);
  assert.equal(expenseFinancialYearStart("2026-03-31T20:00:00Z"), 2026, "20:00 UTC is after midnight in India");
  assert.equal(expenseFinancialYearStart("2026-02-31"), null);
  assert.equal(financialYearLabel(2026), "FY2026-27");
  assert.equal(currentIndianFinancialYearStart(new Date("2026-04-01T00:00:00+05:30")), 2026);
  assert.equal(currentIndianFinancialYearStart(new Date("2026-03-31T23:30:00+05:30")), 2025);
});

test("expense requests default ten calendar days ahead and show India-date due countdowns", async () => {
  const { addBusinessCalendarDays } = await import("../src/lib/business-date.ts");
  const { expenseDueCountdown } = await import("../src/lib/expense-analytics.ts");
  assert.equal(addBusinessCalendarDays(10, new Date("2026-12-05T20:00:00Z")), "2026-12-16", "the UTC instant is already Dec 6 in India before adding ten days");
  assert.equal(addBusinessCalendarDays(10, new Date("2026-12-05T17:00:00Z")), "2026-12-15");
  assert.equal(expenseDueCountdown("2026-12-16", "2026-12-06"), "Due in 10 days");
  assert.equal(expenseDueCountdown("2026-12-06", "2026-12-06"), "Due today");
  assert.equal(expenseDueCountdown("2026-12-05", "2026-12-06"), "Overdue by 1 day");
  assert.equal(expenseDueCountdown("2026-02-31", "2026-03-01"), null);
});

test("expense financial date prefers actual expense/travel date over request creation date", async () => {
  const { expenseDateForFinancialYear, expenseFinancialYearStart, financialYearOptions } = await import("../src/lib/expense-analytics.ts");
  const expense = row("expense-date", { expenseDate: "2025-04-05", travelStartDate: "2024-12-01", createdAt: "2023-07-01T00:00:00Z" });
  const travel = row("travel-date", { travelStartDate: "2026-01-20", createdAt: "2025-05-01T00:00:00Z" });
  assert.equal(expenseFinancialYearStart(expenseDateForFinancialYear(expense)), 2025);
  assert.equal(expenseFinancialYearStart(expenseDateForFinancialYear(travel)), 2025);
  assert.deepEqual(financialYearOptions([expense, travel], 2026).map(option => option.key), [2026, 2025]);
});

test("register filters combine status, request type, and search without expanding the supplied rows", async () => {
  const { filterExpenseRegister } = await import("../src/lib/expense-analytics.ts");
  const items = [
    row("11111111-1111-4111-8111-111111111111", { status: "Pending_Finance", requestType: "travel", purpose: "Site visit" }),
    row("22222222-2222-4222-8222-222222222222", { status: "Settled", requestType: "purchase", purpose: "Oscilloscope" }),
    row("33333333-3333-4333-8333-333333333333", { status: "Pending_Finance", requestType: "purchase", purpose: "Scope probes" }),
  ];
  assert.deepEqual(filterExpenseRegister(items, { status: "Pending_Finance", requestType: "purchase", search: "scope" }).map(item => item.id), [items[2].id]);
  assert.deepEqual(filterExpenseRegister(items, { status: "Settled" }).map(item => item.id), [items[1].id]);
  assert.equal(filterExpenseRegister(items, { search: "missing" }).length, 0);
});

test("expense totals and monthly chart never combine different currencies or claim actuals", async () => {
  const { expenseCurrencySummaries, expenseMonthlySeries, filterExpensesByPeriodAndCurrency } = await import("../src/lib/expense-analytics.ts");
  const expenses = [
    row("one", { currency: "INR", status: "Settled", amount: 1000, actualAmount: 850, expenseDate: "2026-04-03" }),
    row("two", { currency: "INR", status: "Pending_Finance", amount: 400, createdAt: "2026-04-05T12:00:00Z" }),
    row("three", { currency: "USD", status: "Settled", amount: 30, actualAmount: 28, travelStartDate: "2026-04-09" }),
    row("old", { currency: "INR", status: "Settled", amount: 9999, actualAmount: 9999, expenseDate: "2026-03-31" }),
  ];
  assert.deepEqual(filterExpensesByPeriodAndCurrency(expenses, 2026, "INR").map(item => item.id), ["one", "two"]);
  assert.deepEqual(expenseCurrencySummaries(expenses.filter(item => item.id !== "old")), [
    { currency: "INR", requests: 2, pending: 1, requestedAmount: 1400, settledAmount: 850 },
    { currency: "USD", requests: 1, pending: 0, requestedAmount: 30, settledAmount: 28 },
  ]);
  const inr = expenseMonthlySeries(expenses, 2026, "INR");
  assert.deepEqual(inr.find(month => month.month === "Apr"), { month: "Apr", requested: 1400, settled: 850 });
  assert.equal(inr.reduce((sum, month) => sum + month.settled, 0), 850);
  const usd = expenseMonthlySeries(expenses, 2026, "USD");
  assert.deepEqual(usd.find(month => month.month === "Apr"), { month: "Apr", requested: 30, settled: 28 });
});
