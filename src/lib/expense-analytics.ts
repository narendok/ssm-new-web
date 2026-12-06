import type { BusinessItem } from "./business-workspace.functions";
import { businessDate } from "./business-date";

export type FinancialYearOption = { key: number; label: string };
export type ExpenseCurrencySummary = {
  currency: string;
  requests: number;
  pending: number;
  requestedAmount: number;
  settledAmount: number;
};

const months = [
  { month: 4, label: "Apr" }, { month: 5, label: "May" }, { month: 6, label: "Jun" },
  { month: 7, label: "Jul" }, { month: 8, label: "Aug" }, { month: 9, label: "Sep" },
  { month: 10, label: "Oct" }, { month: 11, label: "Nov" }, { month: 12, label: "Dec" },
  { month: 1, label: "Jan" }, { month: 2, label: "Feb" }, { month: 3, label: "Mar" },
];
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
});

function indiaDateParts(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    const year = Number(dateOnly[1]), month = Number(dateOnly[2]), day = Number(dateOnly[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) return null;
    return { year, month, day };
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const formatted = dateFormatter.formatToParts(date);
  const numericPart = (type: "year" | "month" | "day") => Number(formatted.find(part => part.type === type)?.value);
  return { year: numericPart("year"), month: numericPart("month"), day: numericPart("day") };
}

export function expenseFinancialYearStart(value: unknown) {
  const parts = indiaDateParts(value);
  if (!parts || parts.month < 1 || parts.month > 12 || parts.day < 1 || parts.day > 31) return null;
  return parts.month >= 4 ? parts.year : parts.year - 1;
}

export function currentIndianFinancialYearStart(now = new Date()) {
  const formatted = dateFormatter.format(now);
  const parts = indiaDateParts(formatted);
  return parts ? (parts.month >= 4 ? parts.year : parts.year - 1) : now.getFullYear();
}

export function financialYearLabel(startYear: number) {
  return `FY${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

export function expenseDateForFinancialYear(item: BusinessItem) {
  return item.data["expenseDate"] || item.data["travelStartDate"] || item.data["createdAt"] || item.data["updatedAt"] || null;
}

export function expenseDueCountdown(requiredDate: unknown, today = businessDate()): string | null {
  const due = indiaDateParts(requiredDate);
  const current = indiaDateParts(today);
  if (!due || !current) return null;
  const dueTime = Date.UTC(due.year, due.month - 1, due.day);
  const todayTime = Date.UTC(current.year, current.month - 1, current.day);
  const days = Math.round((dueTime - todayTime) / 86_400_000);
  if (days === 0) return "Due today";
  if (days < 0) return `Overdue by ${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"}`;
  return `Due in ${days} ${days === 1 ? "day" : "days"}`;
}

export function financialYearOptions(items: BusinessItem[], currentYear = currentIndianFinancialYearStart()) {
  const years = new Set<number>([currentYear]);
  for (const item of items) {
    const year = expenseFinancialYearStart(expenseDateForFinancialYear(item));
    if (year !== null) years.add(year);
  }
  return [...years].sort((a, b) => b - a).map(key => ({ key, label: financialYearLabel(key) }));
}

export function filterExpensesByPeriodAndCurrency(
  items: BusinessItem[],
  financialYear: number | "all",
  currency: string | "all",
) {
  return items.filter(item => {
    const year = expenseFinancialYearStart(expenseDateForFinancialYear(item));
    const rowCurrency = typeof item.data["currency"] === "string" ? item.data["currency"] : "";
    return (financialYear === "all" || year === financialYear) && (currency === "all" || rowCurrency === currency);
  });
}

export function filterExpenseRegister(
  items: BusinessItem[],
  options: { search?: string; status?: string | "all"; requestType?: string | "all" },
) {
  const term = (options.search || "").trim().toLocaleLowerCase();
  return items.filter(item => {
    const status = typeof item.data["status"] === "string" ? item.data["status"] : "Status unavailable";
    const requestType = typeof item.data["requestType"] === "string" ? item.data["requestType"] : "travel";
    return (options.status === undefined || options.status === "all" || status === options.status)
      && (options.requestType === undefined || options.requestType === "all" || requestType === options.requestType)
      && (!term || `EXP-${item.id.slice(0, 8)} ${JSON.stringify(item.data)}`.toLocaleLowerCase().includes(term));
  });
}

export function expenseCurrencySummaries(items: BusinessItem[]): ExpenseCurrencySummary[] {
  const summaries = new Map<string, ExpenseCurrencySummary>();
  for (const item of items) {
    const currency = typeof item.data["currency"] === "string" ? item.data["currency"] : "Unspecified currency";
    const summary = summaries.get(currency) ?? { currency, requests: 0, pending: 0, requestedAmount: 0, settledAmount: 0 };
    const amount = (input: unknown) => {
      const parsed = typeof input === "number" ? input : typeof input === "string" ? Number(input) : Number.NaN;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    };
    summary.requests += 1;
    summary.requestedAmount += amount(item.data["amount"]);
    if (item.data["status"] === "Settled") summary.settledAmount += amount(item.data["actualAmount"]);
    else if (typeof item.data["status"] === "string" && item.data["status"].startsWith("Pending_")) summary.pending += 1;
    summaries.set(currency, summary);
  }
  return [...summaries.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}

export function expenseMonthlySeries(items: BusinessItem[], financialYear: number, currency: string) {
  const buckets = new Map(months.map(({ month, label }) => [month, { month: label, requested: 0, settled: 0 }]));
  for (const item of items) {
    if (item.data["currency"] !== currency || expenseFinancialYearStart(expenseDateForFinancialYear(item)) !== financialYear) continue;
    const parts = indiaDateParts(expenseDateForFinancialYear(item));
    if (!parts) continue;
    const bucket = buckets.get(parts.month);
    if (!bucket) continue;
    const numeric = (input: unknown) => typeof input === "number" ? input : typeof input === "string" ? Number(input) : 0;
    const amount = numeric(item.data["amount"]);
    const actual = numeric(item.data["actualAmount"]);
    if (Number.isFinite(amount) && amount > 0) bucket.requested += amount;
    if (item.data["status"] === "Settled" && Number.isFinite(actual) && actual > 0) bucket.settled += actual;
  }
  return months.map(({ month }) => buckets.get(month)!);
}

export function expenseCurrencies(items: BusinessItem[]) {
  return [...new Set(items.map(item => typeof item.data["currency"] === "string" ? item.data["currency"] : "").filter(Boolean))].sort();
}
