import { stageDraftCode, stageDraftFilter } from "./stage-draft-filter";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const stageDraftInput = z.object({
  organizationId: z.string().uuid(),
  projectId: z.string().uuid(),
  stageCode: z.string().regex(stageDraftCode),
});

const stageDraftDocument = z.object({
  id: z.string().uuid(),
  department_id: z.string().uuid().nullable(),
  title: z.string(),
  document_type: z.string(),
  project_id: z.string().uuid().nullable(),
  project_stage: z.string().nullable(),
  template_type: z.string().nullable(),
  release_status: z.string().nullable(),
  baseline_revision: z.number().nullable(),
});

/** Small, project-and-stage scoped read for drafts shown inside the Stage Work popup. */
export const getSharedStageDraftDocuments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(stageDraftInput)
  .handler(async ({ context, data }) => {
    const membership = await context.supabase.from("organization_members").select("id")
      .eq("organization_id", data.organizationId).eq("user_id", context.userId).eq("active", true).maybeSingle();
    if (membership.error || !membership.data) throw new Error("Stage draft access is unavailable for this organization.");

    const project = await context.supabase.from("operational_records").select("id")
      .eq("organization_id", data.organizationId).eq("id", data.projectId).eq("record_type", "Project")
      .is("archived_at", null).maybeSingle();
    if (project.error || !project.data) throw new Error("The selected project is unavailable.");

    const query = context.supabase.from("documents").select(
      "id,department_id,title,document_type,project_id:metadata->>projectId,project_stage:metadata->draftSnapshot->>projectStage,template_type:metadata->draftSnapshot->>templateType,release_status:metadata->draftSnapshot->>releaseStatus,baseline_revision:metadata->draftSnapshot->requirementBaseline->>revision",
    ).eq("organization_id", data.organizationId).eq("metadata->>projectId", data.projectId);
    const filter = stageDraftFilter(data.stageCode);
    const result = await (filter ? query.or(filter) : query.eq("metadata->draftSnapshot->>projectStage", data.stageCode)).order("updated_at", { ascending: false }).limit(50);
    if (result.error) throw new Error(result.error.message);
    return (result.data ?? []).map(row => stageDraftDocument.parse({
      ...row,
      baseline_revision: row.baseline_revision == null ? null : Number(row.baseline_revision),
    }));
  });
