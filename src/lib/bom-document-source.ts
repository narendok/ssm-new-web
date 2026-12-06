export type BomDraftPartRecord = {
  id: string;
  reference: string;
  title: string;
  record_type: string;
  fields: Record<string, unknown>;
};

export type BomDraftLine = {
  partId: string;
  part: string;
  mpn: string;
  quantity: string;
  unit: string;
  referenceDesignator: string;
  requirement?: string;
};

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function asText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function normalizedLine(value: unknown) {
  const line = asRecord(value);
  if (!line) return undefined;
  const partId = asText(line["partId"]).trim();
  const quantityPerUnit = Number(line["quantityPerUnit"] ?? 1);
  if (!partId || !Number.isFinite(quantityPerUnit) || quantityPerUnit <= 0) return undefined;
  return {
    partId,
    quantityPerUnit,
    unit: asText(line["unit"]).trim() || "pcs",
    referenceDesignator: asText(line["referenceDesignator"]).trim(),
    requirementId: asText(line["requirementId"]).trim(),
    requirementLabel: asText(line["requirementLabel"]).trim(),
    requirementValue: asText(line["requirementValue"]).trim(),
  };
}

/** Convert only persisted BOM lines into document rows, resolving each stable part ID. */
export function buildSavedBomDraftLines(
  inventoryLines: unknown,
  parts: BomDraftPartRecord[],
): { lines: BomDraftLine[]; unresolvedPartIds: string[]; invalidLineCount: number } {
  if (!Array.isArray(inventoryLines)) return { lines: [], unresolvedPartIds: [], invalidLineCount: 1 };
  const byId = new Map(parts.filter((part) => part.record_type === "Part").map((part) => [part.id, part]));
  const lines: BomDraftLine[] = [];
  const unresolvedPartIds: string[] = [];
  let invalidLineCount = 0;
  for (const raw of inventoryLines) {
    const line = normalizedLine(raw);
    if (!line) {
      invalidLineCount += 1;
      continue;
    }
    const part = byId.get(line.partId);
    if (!part) {
      unresolvedPartIds.push(line.partId);
      continue;
    }
    lines.push({
      partId: part.id,
      part: `${part.reference} · ${part.title}`,
      mpn: asText(part.fields["mpn"]),
      quantity: String(line.quantityPerUnit),
      unit: line.unit,
      referenceDesignator: line.referenceDesignator,
      ...(line.requirementLabel ? { requirement: `${line.requirementLabel}: ${line.requirementValue}` } : {}),
    });
  }
  return { lines, unresolvedPartIds, invalidLineCount };
}

/** Prevent a draft opened from a BOM editor from silently using unsaved local edits. */
export function bomEditorMatchesSavedSource(
  currentTitle: string,
  savedTitle: string,
  currentLines: unknown,
  savedLines: unknown,
): boolean {
  if (currentTitle.trim() !== savedTitle.trim() || !Array.isArray(currentLines) || !Array.isArray(savedLines)) return false;
  const normalizeList = (values: unknown[]) => values.map(normalizedLine);
  const current = normalizeList(currentLines);
  const saved = normalizeList(savedLines);
  if (current.some((line) => !line) || saved.some((line) => !line) || current.length !== saved.length) return false;
  return current.every((line, index) => {
    const source = saved[index];
    return !!line && !!source
      && line.partId === source.partId
      && line.quantityPerUnit === source.quantityPerUnit
      && line.unit === source.unit
      && line.referenceDesignator === source.referenceDesignator
      && line.requirementId === source.requirementId
      && line.requirementLabel === source.requirementLabel
      && line.requirementValue === source.requirementValue;
  });
}
