import { budgetSummaries } from "./business-presentation";
import type { BusinessItem } from "./business-workspace.functions";

export function buildProjectBudgetVarianceDraft(projectId: string, projectReference: string, departmentId: string, items: BusinessItem[]) {
  const allocations = items.filter(item => item.kind === "allocation" && item.projectId === projectId &&
    item.departmentId === departmentId && (item.data["status"] === undefined || item.data["status"] === "Approved"));
  const fields = ["allocatedAmount", "spentAmount", "committedAmount"];
  const valid = allocations.filter(item => typeof item.data["currency"] === "string" && Boolean(item.data["currency"].trim()) &&
    fields.every(field => typeof item.data[field] === "number" && Number.isFinite(item.data[field]) && Number(item.data[field]) >= 0));
  const subtotals = budgetSummaries(valid);
  return {
    blockers: [
      ...(!valid.length ? ["Approved project budget allocations and actual spend"] : []),
      ...allocations.filter(item => !valid.includes(item)).map(item => `Confirm allocation amounts and currency · ${item.id}`),
      ...(valid.length > 20 ? [`Finance · Match all ${valid.length} allocations in the ledger. The draft cites the first 20.`] : []),
      "Finance reconciliation of source coverage and uncaptured liabilities",
    ],
    sections: [
      { title: "Project budget scope", rows: [["Project", projectReference, `Project ${projectId} · Department ${departmentId}`]] },
      { title: "Budget variance by currency", rows: subtotals.map(row => {
        const variance = row.spent - row.allocated;
        const rate = row.allocated > 0 ? `${(variance / row.allocated * 100).toFixed(2)}% of budget` : "Percentage unavailable for zero budget";
        return [row.currency, `Budget ${row.allocated.toFixed(2)} · Spent ${row.spent.toFixed(2)} · Committed ${row.committed.toFixed(2)}`,
          `Actual minus budget ${variance.toFixed(2)} · ${rate}`];
      }) },
      { title: "Approved allocation sources", rows: valid.slice(0, 20).map(item => [
        item.id, `Version ${item.version}`,
        ["Authorized project allocation ledger", item.data["category"], item.data["periodId"],
          item.data["startDate"] && item.data["endDate"] ? `${item.data["startDate"]} to ${item.data["endDate"]}` : undefined,
        ].filter(Boolean).join(" · "),
      ]) },
    ],
  };
}
