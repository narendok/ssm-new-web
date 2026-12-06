import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { verifyControlledFileBytes } from "@/lib/controlled-file-integrity";

const bucket = "expense-evidence";
const evidenceId = z.string().uuid();
const checksum = z.string().regex(/^[a-f\d]{64}$/i, "Choose a file with a valid SHA-256 digest.");
type EvidenceRpc = {
  rpc(name: string, args?: Record<string, unknown>): Promise<{ data: unknown; error: { message: string } | null }>;
};
type EvidenceAccess = { file_id?: string; storage_path: string; original_name: string; content_type: string; size_bytes: number; checksum: string };
function firstRow(value: unknown): EvidenceAccess | undefined {
  if (!Array.isArray(value)) return undefined;
  const row = value[0];
  if (!row || typeof row !== "object") return undefined;
  return row as EvidenceAccess;
}

export const beginExpenseEvidenceUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({
    itemId: evidenceId,
    name: z.string().trim().min(1).max(180),
    contentType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
    sizeBytes: z.number().int().positive().max(15 * 1024 * 1024),
    checksum,
  }).parse(data))
  .handler(async ({ data, context }) => {
    const rpc = context.supabase as unknown as EvidenceRpc;
    const { data: result, error } = await rpc.rpc("begin_expense_evidence_upload", {
      p_item_id: data.itemId,
      p_original_name: data.name,
      p_content_type: data.contentType,
      p_size_bytes: data.sizeBytes,
      p_checksum: data.checksum,
    });
    if (error) throw new Error(error.message);
    const row = firstRow(result);
    if (!row?.file_id || !row.storage_path) throw new Error("The receipt upload was not registered to this expense.");
    const { data: signed, error: signedError } = await context.supabase.storage
      .from(bucket)
      .createSignedUploadUrl(row.storage_path, { upsert: false });
    if (signedError || !signed) throw signedError ?? new Error("A private receipt upload link could not be created.");
    return { fileId: row.file_id, storagePath: row.storage_path, signedUploadUrl: signed.signedUrl };
  });

export const completeExpenseEvidenceUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ fileId: evidenceId }).parse(data))
  .handler(async ({ data, context }) => {
    const rpc = context.supabase as unknown as EvidenceRpc;
    const { data: result, error } = await rpc.rpc("get_expense_evidence_upload_check", { p_file_id: data.fileId });
    if (error) throw new Error(error.message);
    const file = firstRow(result);
    if (!file?.storage_path || !file.size_bytes || !file.checksum) throw new Error("This receipt upload is unavailable for verification.");
    const directory = file.storage_path.split("/").slice(0, -1).join("/");
    const filename = file.storage_path.split("/").at(-1) || "";
    const { data: stored, error: listError } = await context.supabase.storage.from(bucket).list(directory, { search: filename });
    if (listError || !stored?.some((object) => object.name === filename)) throw new Error("The private receipt upload did not finish. Keep the file selected and retry.");
    const { data: object, error: downloadError } = await context.supabase.storage.from(bucket).download(file.storage_path);
    if (downloadError || !object) throw downloadError ?? new Error("The uploaded receipt could not be read back for verification.");
    await verifyControlledFileBytes(await object.arrayBuffer(), { size_bytes: file.size_bytes, checksum: file.checksum });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const adminRpc = supabaseAdmin as unknown as EvidenceRpc;
    const { error: verifyError } = await adminRpc.rpc("complete_expense_evidence_upload", {
      p_file_id: data.fileId,
      p_verified_checksum: file.checksum,
    });
    if (verifyError) throw new Error(verifyError.message);
    return { ok: true, fileId: data.fileId, name: file.original_name, sizeBytes: file.size_bytes, checksum: file.checksum };
  });

export const getExpenseEvidenceDownload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ fileId: evidenceId }).parse(data))
  .handler(async ({ data, context }) => {
    const rpc = context.supabase as unknown as EvidenceRpc;
    const { data: result, error } = await rpc.rpc("get_expense_evidence_access", { p_file_id: data.fileId });
    if (error) throw new Error(error.message);
    const file = firstRow(result);
    if (!file?.storage_path) throw new Error("This verified receipt is unavailable in your request access.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error: signError } = await supabaseAdmin.storage.from(bucket).createSignedUrl(file.storage_path, 60, { download: file.original_name });
    if (signError || !signed) throw signError ?? new Error("A private receipt download link could not be created.");
    return { url: signed.signedUrl, name: file.original_name, expiresInSeconds: 60 };
  });
