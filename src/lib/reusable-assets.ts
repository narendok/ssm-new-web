import { engineeringValueKey } from "./engineering-value";

export type ReusableAssetRevision = {
  id: string;
  familyId: string;
  revision: number;
  title: string;
  kind: "PCB" | "Harness" | "Enclosure / CAD" | "Firmware / Library" | "Document";
  originProject: string;
  originStage: string;
  documentId: string;
  documentRevision: string;
  inventoryItemId: string;
  compatibility: string;
  masterParameters?: Record<string, string>;
  parentRevisionId: string;
  status: "Draft";
  createdAt: string;
  createdBy: string;
};
export type ProjectAssetUse = {
  id: string;
  projectId: string;
  assetRevisionId: string;
  assessment: string;
  createdAt: string;
  createdBy: string;
};

export function compareReusableParameters(requirements: Readonly<Record<string, string | readonly string[]>>, recorded: unknown) {
  const capabilities = recorded && typeof recorded === "object" && !Array.isArray(recorded)
    ? recorded as Record<string, unknown> : {};
  return Object.entries(requirements).map(([id, requirement]) => {
    const values = typeof requirement === "string" ? [requirement] : requirement;
    const required = [...new Set(values.map(value => value.trim()))].join(" / ");
    const value = capabilities[id];
    const declared = typeof value === "string" ? value.trim() : "";
    const keys = new Set(values.map(engineeringValueKey));
    const state = keys.size > 1 ? "Review conflicting requirements" : !declared ? "No evidence" : declared === required ? "Exact match"
      : keys.has(engineeringValueKey(declared)) ? "Equivalent value" : "Review difference";
    return { id, required, declared, state };
  });
}

export type ReusableDesignAssetKind = ReusableAssetRevision["kind"];

/** Design-asset authoring is exposed only to departments that own these revisioned families. */
export function reusableDesignAssetKindsForDepartment(departmentCode?: string): ReusableDesignAssetKind[] {
  const code = (departmentCode || "").trim().toUpperCase();
  if (!code || code === "ALL") return ["PCB", "Harness", "Enclosure / CAD", "Firmware / Library"];
  if (code === "EHW") return ["PCB", "Harness", "Enclosure / CAD"];
  if (code === "MECH") return ["Harness", "Enclosure / CAD"];
  if (["FW", "EFW"].includes(code)) return ["Firmware / Library"];
  if (["SW", "CSW"].includes(code)) return ["Firmware / Library"];
  // Generic documents are governed by the department's document profile, not this design-asset library.
  return [];
}

export function departmentOwnsReusableDesignAssets(departmentCode?: string): boolean {
  return reusableDesignAssetKindsForDepartment(departmentCode).length > 0;
}
export function validateReusableAsset(
  asset: ReusableAssetRevision,
  context: {
    projects: string[];
    documents: { id: string; revision: string }[];
    inventoryIds: string[];
    assets: ReusableAssetRevision[];
  },
): string[] {
  const errors: string[] = [];
  if (!asset.title.trim() || !asset.compatibility.trim() || !asset.originStage.trim())
    errors.push("Title, source stage and compatibility assessment are required.");
  if (!context.projects.includes(asset.originProject))
    errors.push("Choose an existing source project.");
  if (
    !context.documents.some(
      (d) => d.id === asset.documentId && d.revision === asset.documentRevision,
    )
  )
    errors.push("Choose an available exact document revision.");
  if (asset.inventoryItemId && !context.inventoryIds.includes(asset.inventoryItemId))
    errors.push("Choose an existing inventory item master.");
  if (
    context.assets.some(
      (a) => a.id === asset.id || (a.familyId === asset.familyId && a.revision === asset.revision),
    )
  )
    errors.push("This asset revision already exists.");
  if (asset.parentRevisionId) {
    const parent = context.assets.find((a) => a.id === asset.parentRevisionId);
    if (!parent || parent.familyId !== asset.familyId || asset.revision !== parent.revision + 1)
      errors.push("Derivative must reference the preceding revision of the same asset.");
  }
  return errors;
}
export function linkReusableAsset(
  uses: ProjectAssetUse[],
  input: ProjectAssetUse,
  assets: ReusableAssetRevision[],
  projects: string[],
): ProjectAssetUse[] {
  if (!projects.includes(input.projectId) || !assets.some((a) => a.id === input.assetRevisionId))
    throw Error("Project or asset revision is unavailable.");
  if (!input.assessment.trim())
    throw Error("Record compatibility and intended use before linking.");
  if (
    uses.some((u) => u.projectId === input.projectId && u.assetRevisionId === input.assetRevisionId)
  )
    return uses;
  return [...uses, { ...input }];
}
