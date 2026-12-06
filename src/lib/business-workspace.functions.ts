import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

export type BusinessItem = {
  id: string;
  kind: string;
  ownerId: string | null;
  departmentId: string | null;
  projectId: string | null;
  version: number;
  data: Record<string, Json | undefined>;
};
export type BusinessSnapshot = {
  items: BusinessItem[];
  serverTime: string;
  membership: {
    membership_id: string;
    display_name: string;
    role: string;
    department_code: string | null;
  };
  departments: { id: string; code: string; name: string }[];
  members: { id: string; name: string; role: string; departmentId: string | null }[];
  projects: { id: string; reference: string; title: string; currentStage: string | null; isArchived: boolean }[];
  suppliers: { id: string; reference: string; title: string; status: string }[];
  surveyResults: { template_id: string; response_count: number; answers: Json[] | null }[];
  notifications: { itemId: string; kind: string; event: string; at: string }[];
  votes: { message_id: string; choice: number; total: number; my_vote: boolean }[];
};
const snapshot = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      kind: z.string(),
      ownerId: z.string().nullable(),
      departmentId: z.string().nullable(),
      projectId: z.string().nullable(),
      version: z.number().int(),
      data: z.record(z.unknown()),
    }),
  ),
  membership: z.object({
    membership_id: z.string(),
    display_name: z.string(),
    role: z.string(),
    department_code: z.string().nullable(),
  }),
  departments: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() })),
  members: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      role: z.string(),
      departmentId: z.string().nullable(),
    }),
  ),
  projects: z.array(z.object({ id: z.string(), reference: z.string(), title: z.string(), currentStage: z.string().nullable(), isArchived: z.boolean().default(false) })),
  suppliers: z.array(z.object({ id: z.string(), reference: z.string(), title: z.string(), status: z.string() })),
  surveyResults: z.array(
    z.object({
      template_id: z.string(),
      response_count: z.number(),
      answers: z.array(z.unknown()).nullable(),
    }),
  ),
  notifications: z.array(
    z.object({ itemId: z.string(), kind: z.string(), event: z.string(), at: z.string() }),
  ),
  votes: z.array(
    z.object({
      message_id: z.string(),
      choice: z.number(),
      total: z.number(),
      my_vote: z.boolean(),
    }),
  ),
  serverTime: z.string(),
});
export type BusinessAction =
  | "allocate"
  | "approve_allocation"
  | "reject_allocation"
  | "request_expense"
  | "cancel_expense"
  | "send_back_expense"
  | "add_expense_remark"
  | "edit_expense"
  | "resubmit_expense"
  | "approve_expense"
  | "reject_expense"
  | "approve_travel_exception"
  | "reject_travel_exception"
  | "post_expense"
  | "ticket_create"
  | "ticket_reply"
  | "ticket_status"
  | "ticket_dispatch_help"
  | "ticket_help_response"
  | "ticket_help_close"
  | "save_profile"
  | "request_profile_change"
  | "approve_profile_change"
  | "acknowledge_profile_change"
  | "reject_profile_change"
  | "issue_employee_letter"
  | "approve_employee_letter"
  | "acknowledge_employee_letter"
  | "reject_employee_letter"
  | "assign_employee_asset"
  | "acknowledge_employee_asset"
  | "return_employee_asset"
  | "publish_template"
  | "submit_assignment"
  | "channel_create"
  | "send_message"
  | "poll_vote"
  | "review_training";
export type BusinessItemActivity = {
  id: string;
  actorName: string;
  actorRole: string;
  actorDepartmentCode: string | null;
  eventType: "raised" | "routed" | "approved" | "rejected" | "settled" | "cancelled" | "sent_back" | "resubmitted" | "remark" | "updated";
  details: string | null;
  fromStatus: string | null;
  toStatus: string | null;
  changedFields: string[];
  occurredAt: string;
};
const mutation = z.object({
  action: z.enum([
    "allocate",
    "approve_allocation",
    "reject_allocation",
    "request_expense",
    "cancel_expense",
    "send_back_expense",
    "add_expense_remark",
    "edit_expense",
    "resubmit_expense",
    "approve_expense",
    "reject_expense",
    "approve_travel_exception",
    "reject_travel_exception",
    "post_expense",
    "ticket_create",
    "ticket_reply",
    "ticket_status",
    "ticket_dispatch_help",
    "ticket_help_response",
    "ticket_help_close",
    "save_profile",
    "request_profile_change",
    "approve_profile_change",
    "acknowledge_profile_change",
    "reject_profile_change",
    "issue_employee_letter",
    "approve_employee_letter",
    "acknowledge_employee_letter",
    "reject_employee_letter",
    "assign_employee_asset",
    "acknowledge_employee_asset",
    "return_employee_asset",
    "publish_template",
    "submit_assignment",
    "channel_create",
    "send_message",
    "poll_vote",
    "review_training",
  ]),
  payload: z.record(z.unknown()),
  requestId: z.string().uuid(),
});
interface Rpc {
  rpc(
    name: string,
    args?: Record<string, Json>,
  ): Promise<{ data: unknown; error: { message: string } | null }>;
}
export const getBusinessWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const client = context.supabase as unknown as Rpc;
    const { data, error } = await client.rpc("get_business_workspace");
    if (error) throw new Error(error.message);
    const business = snapshot.parse(data) as BusinessSnapshot;

    // The business snapshot intentionally lists only active projects. For a
    // historical business item linked to an archived project, reuse the
    // authenticated records snapshot's existing display-only project lookup.
    // This preserves the canonical ID and visibility boundary without making
    // archived projects selectable for new requests.
    const activeProjectIds = new Set(business.projects.map(project => project.id));
    const linkedProjectIds = new Set(
      business.items
        .map(item => item.projectId)
        .filter((id): id is string => id !== null && id.length > 0 && !activeProjectIds.has(id)),
    );
    if (!linkedProjectIds.size) return business;

    const historicalResult = await client.rpc("get_shared_test_workspace");
    if (historicalResult.error || !historicalResult.data) return business;
    const historical = z.object({
      projectOptions: z.array(z.object({
        id: z.string().uuid(),
        reference: z.string(),
        title: z.string(),
        status: z.string(),
        archived: z.boolean(),
      })).default([]),
    }).safeParse(historicalResult.data);
    if (!historical.success) return business;

    const historicalProjects = historical.data.projectOptions
      .filter(project => project.archived && linkedProjectIds.has(project.id))
      .map(project => ({
        id: project.id,
        reference: project.reference,
        title: project.title,
        currentStage: null,
        isArchived: true,
      }));
    return historicalProjects.length
      ? { ...business, projects: [...business.projects, ...historicalProjects] }
      : business;
  });
export const getBusinessItemActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ itemId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }) => {
    const client = context.supabase as unknown as Rpc;
    const { data: result, error } = await client.rpc("get_business_item_activity", {
      p_item_id: data.itemId,
    });
    if (error) throw new Error(error.message);
    return z.array(z.object({
      id: z.string().uuid(),
      actorName: z.string(),
      actorRole: z.string(),
      actorDepartmentCode: z.string().nullable(),
      eventType: z.enum(["raised", "routed", "approved", "rejected", "settled", "cancelled", "sent_back", "resubmitted", "remark", "updated"]),
      details: z.string().nullable(),
      fromStatus: z.string().nullable(),
      toStatus: z.string().nullable(),
      changedFields: z.array(z.string()),
      occurredAt: z.string(),
    })).parse(result) as BusinessItemActivity[];
  });
export const mutateBusinessWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => mutation.parse(data))
  .handler(async ({ context, data }) => {
    const { data: result, error } = await (context.supabase as unknown as Rpc).rpc(
      "mutate_business_workspace",
      { p_action: data.action, p_payload: data.payload as Json, p_request_id: data.requestId },
    );
    if (error) throw new Error(error.message);
    return z.object({ saved: z.literal(true), id: z.string().uuid() }).parse(result) as Json;
  });
