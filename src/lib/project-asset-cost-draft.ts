import type { AnalysisRecord } from "./project-analysis-data";

export function buildProjectAssetCostDraft(
  project: AnalysisRecord,
  sources: readonly AnalysisRecord[],
  receiptRecords: readonly AnalysisRecord[],
) {
  const usage: string[][] = [];
  const costs: string[][] = [];
  const blockers: string[] = [];
  const totals = new Map<string, number>();
  for (const record of sources) {
    if (record.status !== "approved" || !["Asset utilization", "Prototype consumables"].includes(record.type)) continue;
    const fields = record.fields;
    const revision = fields["revision"]?.trim();
    const start = fields["usageDate"]?.trim();
    const source = `${record.reference} · Rev ${revision} · Record ${record.id}`;
    if (record.type === "Asset utilization") {
      const hours = fields["actualHours"]?.trim() ?? "";
      const asset = fields["assetReference"]?.trim();
      if (!revision || !asset || !start || !/^\d+(?:\.\d+)?$/.test(hours) || !Number.isFinite(Number(hours))) {
        blockers.push(`${record.reference} · confirm asset, date, hours and revision`);
        continue;
      }
      usage.push([`${asset} · ${start}`, `${hours} actual hours`, source]);
      continue;
    }
    const amount = fields["actualAmount"]?.trim() ?? "";
    const currency = fields["currency"]?.trim() ?? "";
    const receiptReference = fields["receiptReference"]?.trim();
    const receipts = receiptReference ? receiptRecords.filter(receipt =>
      /^(goods receipt(?: note)?|supplier invoice)$/i.test(receipt.type.trim()) &&
      /^(approved|released)$/i.test(receipt.status.trim()) &&
      Boolean(receipt.fields["revision"]?.trim()) &&
      (receipt.id === receiptReference || receipt.reference === receiptReference),
    ) : [];
    const receipt = receipts.length === 1 ? receipts[0] : undefined;
    const cents = Math.round(Number(amount) * 100);
    if (!revision || !receipt || !["INR", "USD", "EUR", "GBP"].includes(currency) ||
      !/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(cents) || !Number.isSafeInteger((totals.get(currency) ?? 0) + cents)) {
      blockers.push(`${record.reference} · confirm amount, currency, exact approved receipt and revision`);
      continue;
    }
    costs.push([record.title, `${currency} ${(cents / 100).toFixed(2)}`, `${source} · Receipt ${receipt.reference} Rev ${receipt.fields["revision"]} · Record ${receipt.id}`]);
    totals.set(currency, (totals.get(currency) ?? 0) + cents);
  }
  if (!usage.length) blockers.push("Approved asset usage records");
  if (!costs.length) blockers.push("Approved prototype consumables charges");
  return {
    blockers,
    sections: [
      { title: "Project", rows: [["Project", project.reference, `Record ${project.id}`]] },
      { title: "Recorded asset utilization", rows: usage.length ? usage : [["Asset usage", "Not recorded", "Confirm approved usage records"]] },
      { title: "Itemized prototype charges", rows: costs.length ? costs : [["Prototype charges", "Not recorded", "Confirm receipts and approved actual amounts"]] },
      { title: "Recorded charges by currency", rows: [...totals].map(([currency, cents]) => [currency, (cents / 100).toFixed(2), "Subtotal of cited charges"]) },
    ],
  };
}
