import { recommendedLifecycleDrafts } from "./lifecycle-intake-drafts";

export const stageDraftCode = /^(?:(?:G\d|HW|FW|SW|CM|RM|INT|CL|OTS)_\d{2}|C\d{2})$/;

export function stageDraftFilter(code: string) {
  if (!stageDraftCode.test(code)) throw new Error("Invalid stage code");
  const types = recommendedLifecycleDrafts(code);
  if (code === "G0_01") types.push("PROJECT-CHARTER");
  if (code === "HW_19") types.push("BOM");
  if (code === "HW_04") types.push("ARCH");
  if (code === "CM_01") types.push("TECH-CRS");
  if (!types.length) return null;
  if (types.some(type => !/^[A-Z0-9-]+$/.test(type))) throw new Error("Invalid template code");
  const stage = "metadata->draftSnapshot->>projectStage";
  return stage+".eq."+code+",and("+stage+".is.null,metadata->draftSnapshot->>releaseStatus.eq.Unissued,metadata->draftSnapshot->>templateType.in.("+types.join(",")+"))";
}
