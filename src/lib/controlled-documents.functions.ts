import { originalAvailability } from "./original-availability";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { verifyControlledFileBytes } from "./controlled-file-integrity";
import { requireVerifiedOriginal } from './verified-original.server';
import { engineeringOriginalTypes, type EngineeringOriginal } from './engineering-originals';
import { parseVaultDraftSnapshot } from './shared-vault';
import { savedDraftOriginals } from './saved-draft-originals';

const bucket = "controlled-documents";
const fileInput = z.object({
  documentId: z.string().uuid(),
  revision: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(180),
  contentType: z.string().trim().min(1).max(150),
  sizeBytes: z.number().int().positive().max(25 * 1024 * 1024),
  checksum: z
    .string()
    .trim()
    .min(32)
    .max(128)
    .regex(/^[a-fA-F0-9]{32,128}$/, "Checksum must be a valid cryptographic hex digest"),
});

function cleanName(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
}

export const beginControlledDocumentUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => fileInput.parse(data))
  .handler(async ({ data, context }) => {
    const { data: document, error: documentError } = await context.supabase
      .from("documents")
      .select("id, organization_id, department_id, title")
      .eq("id", data.documentId)
      .single();
    if (documentError || !document || !document.department_id) {
      throw new Error("This controlled document is unavailable for secure upload.");
    }

    const { data: existing, error: existingError } = await context.supabase
      .from("controlled_document_files")
      .select("id, storage_path, original_name, revision, uploaded_at")
      .eq("organization_id", document.organization_id)
      .eq("document_id", document.id)
      .eq("revision", data.revision)
      .eq("checksum", data.checksum)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      const directory=existing.storage_path.split("/").slice(0,-1).join("/");
      const filename=existing.storage_path.split("/").at(-1)||"";
      const stored=await context.supabase.storage.from(bucket).list(directory,{search:filename});
      if(stored.error)throw stored.error;
      if(stored.data?.some(object=>object.name===filename))return {duplicate:true,file:existing,signedUploadUrl:null};
      const retry=await context.supabase.storage.from(bucket).createSignedUploadUrl(existing.storage_path,{upsert:false});
      if(retry.error||!retry.data)throw retry.error??new Error("Unable to resume the private upload.");
      return {duplicate:false,file:existing,signedUploadUrl:retry.data.signedUrl};
    }

    const storagePath = `${document.organization_id}/${document.department_id}/${document.id}/${cleanName(data.revision)}/${data.checksum.slice(0, 16)}-${cleanName(data.name)}`;
    const { data: created, error: insertError } = await context.supabase
      .from("controlled_document_files")
      .insert({
        organization_id: document.organization_id,
        department_id: document.department_id,
        document_id: document.id,
        revision: data.revision,
        storage_path: storagePath,
        original_name: data.name,
        content_type: data.contentType,
        size_bytes: data.sizeBytes,
        checksum: data.checksum,
        uploaded_by: context.userId,
        audit_note: `Secure file registered for ${document.title}`,
      })
      .select("id, storage_path, original_name, revision, uploaded_at")
      .single();
    if (insertError || !created) throw insertError ?? new Error("Unable to register the file.");

    const { data: signed, error: signedError } = await context.supabase.storage
      .from(bucket)
      .createSignedUploadUrl(storagePath, { upsert: false });
    if (signedError || !signed) {
      await context.supabase.from("controlled_document_files").delete().eq("id", created.id);
      throw signedError ?? new Error("Unable to create a secure upload link.");
    }
    return { duplicate: false, file: created, signedUploadUrl: signed.signedUrl };
  });

export const completeControlledDocumentUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ fileId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: file, error } = await context.supabase
      .from("controlled_document_files")
      .select("id, storage_path, size_bytes, checksum")
      .eq("id", data.fileId)
      .single();
    if (error || !file) throw new Error("The registered file is unavailable.");
    const directory = file.storage_path.split("/").slice(0, -1).join("/");
    const filename = file.storage_path.split("/").pop() ?? "";
    const { data: object, error: objectError } = await context.supabase.storage
      .from(bucket)
      .list(directory, { search: filename });
    if (objectError || !object?.length) {
      throw new Error("The secure upload did not finish. You can safely retry.");
    }
    const uploadedObj = object.find((o) => o.name === filename);
    if (uploadedObj?.metadata?.size && file.size_bytes && uploadedObj.metadata.size !== file.size_bytes) {
      throw new Error("Uploaded file size does not match registered byte length.");
    }
    const actual=await context.supabase.storage.from(bucket).download(file.storage_path);
    if(actual.error||!actual.data)throw actual.error??new Error("Stored file content is unavailable for verification.");
    await verifyControlledFileBytes(await actual.data.arrayBuffer(),file);
    await requireVerifiedOriginal(context.supabase,data.fileId);
    return { ok: true };
  });

export const getControlledDocumentDownload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ fileId: z.string().uuid(), draftDocumentId: z.string().uuid().optional() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: accessRows, error: accessErr } = await context.supabase.rpc("get_controlled_file_access", {
      p_file_id: data.fileId,
    });
    if (accessErr || !accessRows?.[0]) throw new Error(accessErr?.message || "This file is unavailable in your department access.");
    const file = accessRows[0];
    if (data.draftDocumentId) {
      const { data: draft, error } = await context.supabase.from("documents").select("metadata")
        .eq("id", data.draftDocumentId).eq("metadata->>scope", "internal").maybeSingle();
      const metadata = z.object({draftSnapshot:z.unknown()}).safeParse(draft?.metadata);
      const snapshot = metadata.success ? parseVaultDraftSnapshot(metadata.data.draftSnapshot) : undefined;
      const original = savedDraftOriginals(snapshot).find(candidate => candidate.fileId === file.file_id);
      if (error || !original || original.revision !== file.revision || original.checksum !== file.checksum.toLowerCase() ||
        original.documentId && original.documentId !== file.document_id) {
        throw Error("The file does not match a verified original cited by this saved draft.");
      }
    }
    await requireVerifiedOriginal(context.supabase,data.fileId);
    const { data: signed, error: signedError } = await context.supabase.storage
      .from(bucket)
      .createSignedUrl(file.storage_path, 60, { download: file.original_name });
    if (signedError || !signed) throw signedError ?? new Error("Unable to create a secure download link.");
    return { url: signed.signedUrl, expiresInSeconds: 60, checksum: file.checksum, sizeBytes: file.size_bytes, originalName: file.original_name };
  });

export const listControlledDocumentFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ documentId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: files, error } = await context.supabase
      .from("controlled_document_files")
      .select("id, revision, original_name, content_type, size_bytes, uploaded_at, superseded_at, audit_note, storage_path")
      .eq("document_id", data.documentId)
      .order("uploaded_at", { ascending: false });
    if (error) throw error;
    return await Promise.all(files.map(async file=>{
      const directory=file.storage_path.split('/').slice(0,-1).join('/'),filename=file.storage_path.split('/').at(-1)||'';
      const stored=await context.supabase.storage.from(bucket).list(directory,{search:filename});
      const {storage_path:_,...visible}=file;
      return {...visible,...originalAvailability(filename,stored)};
    }));
  });

export const listEngineeringOriginals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ projectId: z.string().uuid(), recordIds: z.array(z.string().uuid()).min(1).max(50) }).parse(data))
  .handler(async ({ data, context }): Promise<EngineeringOriginal[]> => {
    const client = context.supabase;
    const { data: documents, error } = await client.from("documents").select("id,record_id,document_type")
      .in("record_id", data.recordIds)
      .in("document_type", Object.values(engineeringOriginalTypes).flat())
      .eq("metadata->>scope", "internal")
      .eq("metadata->>projectId", data.projectId);
    if (error) throw error;
    if (!documents.length) return [];
    const { data: files, error: fileError } = await client.from("controlled_document_files")
      .select("id,document_id,original_name,revision,checksum")
      .in("document_id", documents.map(document => document.id)).is("superseded_at", null);
    if (fileError) throw fileError;
    const byId = new Map(documents.map(document => [document.id, document]));
    const originals = await Promise.all(files.map(async file => {
      const document = byId.get(file.document_id);
      if (!document?.record_id || document.document_type === "Firmware binary" && !/\.(bin|hex|elf)$/i.test(file.original_name)) return null;
      const result = await (client as SupabaseClient).rpc("get_controlled_original_verification", { p_file_id: file.id });
      const receipt = z.object({ verified: z.literal(true), fileId: z.literal(file.id) }).safeParse(result.data);
      return { recordId:document.record_id, documentId:file.document_id, fileId:file.id, revision:file.revision, name:file.original_name, documentType:document.document_type,
        checksum:file.checksum, verified:!result.error && receipt.success };
    }));
    return originals.filter(original => original !== null);
  });
