import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { verifyControlledFileBytes } from "./controlled-file-integrity";

const sharedTestHost = "nbmsfpdwpbfawxnfcdlo.supabase.co";

/** Server function bridge: the Edge verifier authenticates again and attests actual immutable stored bytes. */
export async function requireVerifiedOriginal(client: SupabaseClient, fileId: string) {
  const { data: existing } = await client.rpc("get_controlled_original_verification", { p_file_id: fileId });
  if (existing?.verified) return;
  const { data, error } = await client.functions.invoke("verify-controlled-original", {
    body: { fileId },
  });
  if (error || !data?.verified) {
    let message = "Stored original verification is unavailable.";
    try {
      if (error && "context" in error) {
        const problem = await error.context.json();
        if (error.context.status === 404 && problem.code === "NOT_FOUND" && await verifyInLocalSharedTest(client, fileId)) return;
        message = problem.error || message;
      }
    } catch {
      /* Do not expose raw transport details or signed URLs. */
    }
    throw Error(data?.error || message);
  }
}

async function verifyInLocalSharedTest(client: SupabaseClient, fileId: string): Promise<boolean> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!import.meta.env.DEV || import.meta.env.MODE !== "staging" || !url || !key || new URL(url).hostname !== sharedTestHost) return false;

  const { data: identity } = await client.auth.getUser();
  const { data: access } = await client.rpc("get_controlled_file_access", { p_file_id: fileId });
  const file = access?.[0];
  if (!identity?.user || !file || file.size_bytes <= 0 || file.size_bytes > 25 * 1024 * 1024) return false;

  const original = await client.storage.from("controlled-documents").download(file.storage_path);
  if (original.error || !original.data) return false;
  await verifyControlledFileBytes(await original.data.arrayBuffer(), file);

  const verifier = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const result = await verifier.rpc("attest_controlled_original", {
    p_file_id: fileId,
    p_actor_id: identity.user.id,
    p_checksum: file.checksum,
    p_size_bytes: file.size_bytes,
  });
  return result.data?.verified === true;
}
