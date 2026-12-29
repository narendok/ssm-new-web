import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { vaultDraftBrandingSchema } from "./shared-vault";

const publishedBranding = z.object({
  version: z.number().int().positive(),
  settings: vaultDraftBrandingSchema,
  approvedAt: z.string(),
});

type BrandingRpc = {
  rpc(name: string, args?: Record<string, Json>): Promise<{
    data: unknown;
    error: { code: string; message: string } | null;
  }>;
};

export async function readPublishedDocumentBranding(client: unknown) {
  const { data, error } = await (client as BrandingRpc).rpc("get_organization_document_branding");
  if (error?.code === "PGRST202") return { available: false, profile: null };
  if (error) throw new Error(error.message);
  return { available: true, profile: publishedBranding.nullable().parse(data) };
}

export const getPublishedDocumentBranding = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) => readPublishedDocumentBranding(context.supabase));

export const publishDocumentBranding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({
    expectedVersion: z.number().int().nonnegative(),
    settings: vaultDraftBrandingSchema,
  }).parse)
  .handler(async ({ context, data }) => {
    const { data: value, error } = await (context.supabase as unknown as BrandingRpc).rpc(
      "publish_organization_document_branding",
      { p_expected_version: data.expectedVersion, p_settings: data.settings },
    );
    if (error) throw new Error(error.message);
    return publishedBranding.parse(value);
  });
