import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  sharedInventoryEventInputSchema,
  sharedInventoryEventResultSchema,
  sharedInventoryKitIssueInputSchema,
  sharedInventoryKitIssueResultSchema,
  sharedInventoryPartCatalogSchema,
  sharedPartCostingInputSchema,
  sharedPartCostingResultSchema,
  sharedProjectBomReleaseInputSchema,
  sharedProjectBomReleaseResultSchema,
} from "./shared-inventory.schema";

interface SharedInventoryRpc {
  rpc(name: "get_shared_inventory_part_catalog"): Promise<{
    data: unknown;
    error: { message: string } | null;
  }>;
  rpc(name: "record_shared_inventory_event", args: { p_action: string; p_payload: Json }): Promise<{
    data: unknown;
    error: { message: string } | null;
  }>;
  rpc(name: "issue_shared_inventory_bom_kit", args: { p_payload: Json }): Promise<{
    data: unknown;
    error: { message: string } | null;
  }>;
  rpc(name: "update_shared_part_costing", args: {
    p_record_id: string;
    p_expected_updated_at: string;
    p_unit_cost: number;
    p_currency: string;
    p_lead_time_weeks: number;
    p_supplier_id: string | null;
  }): Promise<{ data: unknown; error: { message: string } | null }>;
  rpc(name: "release_shared_project_bom", args: {
    p_record_id: string;
    p_expected_updated_at: string;
  }): Promise<{ data: unknown; error: { message: string } | null }>;
  rpc(name: "create_project_part_request", args: {
    p_payload: Json;
    p_request_id: string;
  }): Promise<{ data: unknown; error: { message: string } | null }>;
}

const projectPartRequestInputSchema = z.object({
  payload: z.record(z.unknown()),
  requestId: z.string().uuid(),
});
const projectPartRequestResultSchema = z.object({
  id: z.string().uuid(),
  reference: z.string(),
  reviewerDepartmentId: z.string().uuid(),
  status: z.literal("pending_purchasing_review"),
});

export const createProjectPartRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => projectPartRequestInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await (context.supabase as unknown as SharedInventoryRpc).rpc(
      "create_project_part_request",
      { p_payload: data.payload as Json, p_request_id: data.requestId },
    );
    if (error) throw new Error(error.message);
    return projectPartRequestResultSchema.parse(result);
  });

export const getSharedInventoryPartCatalog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as unknown as SharedInventoryRpc).rpc(
      "get_shared_inventory_part_catalog",
    );
    if (error) throw new Error(error.message);
    return sharedInventoryPartCatalogSchema.parse(data);
  });

export const recordSharedInventoryEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(sharedInventoryEventInputSchema)
  .handler(async ({ data, context }) => {
    const { action, ...payload } = data;
    const { data: result, error } = await (context.supabase as unknown as SharedInventoryRpc).rpc(
      "record_shared_inventory_event",
      { p_action: action, p_payload: payload as Json },
    );
    if (error) throw new Error(error.message);
    return sharedInventoryEventResultSchema.parse(result);
  });

export const issueSharedInventoryBomKit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(sharedInventoryKitIssueInputSchema)
  .handler(async ({ data, context }) => {
    const { data: result, error } = await (context.supabase as unknown as SharedInventoryRpc).rpc(
      "issue_shared_inventory_bom_kit",
      { p_payload: data as Json },
    );
    if (error) throw new Error(error.message);
    return sharedInventoryKitIssueResultSchema.parse(result);
  });

export const updateSharedPartCosting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => sharedPartCostingInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await (context.supabase as unknown as SharedInventoryRpc).rpc(
      "update_shared_part_costing",
      {
        p_record_id: data.recordId,
        p_expected_updated_at: data.expectedUpdatedAt,
        p_unit_cost: data.unitCost,
        p_currency: data.currency,
        p_lead_time_weeks: data.leadTimeWeeks,
        p_supplier_id: data.supplierId ?? null,
      },
    );
    if (error) throw new Error(error.message);
    return sharedPartCostingResultSchema.parse(result);
  });

export const releaseSharedProjectBom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => sharedProjectBomReleaseInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await (context.supabase as unknown as SharedInventoryRpc).rpc(
      "release_shared_project_bom",
      { p_record_id: data.recordId, p_expected_updated_at: data.expectedUpdatedAt },
    );
    if (error) throw new Error(error.message);
    return sharedProjectBomReleaseResultSchema.parse(result);
  });
