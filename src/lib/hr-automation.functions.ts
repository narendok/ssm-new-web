import { createUuid } from "@/lib/id";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  applicationStatusSchema,
  calculateCertificateDuration,
  certificateInputSchema,
  offerLetterInputSchema,
  publicApplicationInputSchema,
  publicApplicationVacancyMatches,
  resumeBytesMatchFilename,
  smtpConfigInputSchema,
  vacancyInputSchema,
} from "./hr-automation.schema";

type DynamicSupabaseClient = {
  auth: {
    getUser: () => Promise<{
      data: { user: { id: string; email?: string | null } | null };
      error: { message: string } | null;
    }>;
  };
  from: (table: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: any; error: { message: string } | null }>;
  storage: {
    from: (bucket: string) => any;
  };
  functions: {
    invoke: (name: string, options: { body: unknown }) => Promise<{ data: any; error: { message: string } | null }>;
  };
};

async function requireHrAdmin(supabase: unknown) {
  const client = supabase as DynamicSupabaseClient;
  const [{ data: isAdmin, error: authorizationError }, { data: userData, error: authenticationError }] = await Promise.all([
    client.rpc("is_hr_automation_admin"),
    client.auth.getUser(),
  ]);
  if (authenticationError) {
    throw new Error("HR_AUTH_CHECK_UNAVAILABLE: The signed-in account could not be verified. Reload or sign in again.");
  }
  if (!userData?.user) {
    throw new Error("HR_AUTHENTICATION_REQUIRED: Sign in with an organization account before opening HR recruitment.");
  }
  if (authorizationError) {
    throw new Error("HR_AUTH_CHECK_UNAVAILABLE: Recruitment access could not be checked. Confirm the HR automation authorization migration is deployed in this environment.");
  }
  if (isAdmin !== true) {
    throw new Error("HR_ADMIN_REQUIRED: Admin or HR department lead access is required.");
  }
  return {
    client,
    actorId: userData.user.id,
    actorEmail: userData.user.email ?? "",
  };
}

async function logHrActivity(
  client: DynamicSupabaseClient,
  actor: { actorId: string; actorEmail: string },
  entry: {
    actionType: string;
    entityType: string;
    entityId?: string;
    summary: string;
    metadata?: Record<string, unknown>;
  },
) {
  await client.from("hr_activity_logs").insert({
    actor_id: actor.actorId,
    actor_email: actor.actorEmail,
    action_type: entry.actionType,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? "",
    summary: entry.summary,
    metadata: entry.metadata ?? {},
  });
}

// ============================================================================
// PUBLIC ENDPOINTS (/careers & /verify/:certificateNo)
// ============================================================================

export const getPublicVacancies = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const client = supabaseAdmin as unknown as DynamicSupabaseClient;
  const { data, error } = await client
    .from("hr_vacancies")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const createResumeUploadUrl = createServerFn({ method: "POST" })
  .validator((data) =>
    z
      .object({
        filename: z.string().trim().min(3).max(180),
        contentType: z.string().trim().min(3).max(140),
        sizeBytes: z.number().int().positive().max(5 * 1024 * 1024),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const allowed = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (!allowed.includes(data.contentType)) {
      throw new Error("Only PDF, DOC, or DOCX resumes up to 5MB are supported.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const safeName = data.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `public/${Date.now()}-${createUuid().slice(0, 8)}-${safeName}`;
    const { data: uploadData, error } = await supabaseAdmin.storage
      .from("resumes")
      .createSignedUploadUrl(storagePath, { upsert: false });
    if (error || !uploadData) {
      throw new Error(error?.message ?? "Unable to create resume upload URL.");
    }
    return {
      storagePath,
      signedUrl: uploadData.signedUrl,
      token: uploadData.token,
    };
  });

export const submitPublicApplication = createServerFn({ method: "POST" })
  .validator((data) => publicApplicationInputSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const client = supabaseAdmin as unknown as DynamicSupabaseClient;

    // The public caller may only attach a resume that was actually uploaded into
    // the private resume bucket through the signed-upload flow.
    const { data: resume, error: resumeError } = await client.storage
      .from("resumes")
      .download(data.resumePath);
    if (resumeError || !resume) {
      throw new Error("Resume upload was not found. Upload the resume again before submitting.");
    }
    if (resume.size > 5 * 1024 * 1024 || !resumeBytesMatchFilename(data.resumeFilename, new Uint8Array(await resume.arrayBuffer()))) {
      throw new Error("The uploaded file does not match a supported PDF, DOC, or DOCX resume.");
    }

    if (data.vacancyId) {
      const { data: vacancy, error: vacancyError } = await client
        .from("hr_vacancies")
        .select("id, track, is_active")
        .eq("id", data.vacancyId)
        .maybeSingle();
      if (vacancyError) throw new Error(vacancyError.message);
      if (!publicApplicationVacancyMatches(data.track, vacancy)) {
        throw new Error("This vacancy is no longer open for the selected track. Refresh Careers and choose an active opening.");
      }
    }

    const { data: inserted, error } = await client
      .from("hr_applications")
      .insert({
        vacancy_id: data.vacancyId ?? null,
        track: data.track,
        full_name: data.fullName,
        email: data.email,
        phone: data.phone,
        college: data.college,
        branch: data.branch,
        graduation_year: data.graduationYear,
        linkedin_url: data.linkedinUrl,
        domain_of_interest: data.domainOfInterest,
        resume_path: data.resumePath,
        resume_filename: data.resumeFilename,
        status: "Pending",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return inserted;
  });

export const verifyPublicCertificate = createServerFn({ method: "GET" })
  .validator((data) => z.object({ certificateNo: z.string().trim().min(2).max(60) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const client = supabaseAdmin as unknown as DynamicSupabaseClient;
    const { data: cert, error } = await client
      .from("hr_certificates")
      .select("certificate_no, student_name, domain, start_date, end_date, duration_label, status, created_at")
      .eq("certificate_no", data.certificateNo.trim().toUpperCase())
      .maybeSingle();
    if (error) throw new Error(error.message);
    return cert;
  });

// ============================================================================
// ADMIN: VACANCY MANAGEMENT (/admin/jobs)
// ============================================================================

export const listVacancies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { client } = await requireHrAdmin(context.supabase);
    const { data, error } = await client
      .from("hr_vacancies")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const upsertVacancy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => vacancyInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    const payload = {
      title: data.title,
      track: data.track,
      department: data.department,
      location: data.location,
      employment_type: data.employmentType,
      stipend_or_ctc: data.stipendOrCtc,
      duration: data.duration,
      description: data.description,
      requirements: data.requirements,
      is_active: data.isActive,
      updated_at: new Date().toISOString(),
    };
    const query = data.id
      ? actor.client.from("hr_vacancies").update(payload).eq("id", data.id).select("*").single()
      : actor.client
          .from("hr_vacancies")
          .insert({ ...payload, created_by: actor.actorId })
          .select("*")
          .single();
    const { data: row, error } = await query;
    if (error) throw new Error(error.message);
    await logHrActivity(actor.client, actor, {
      actionType: data.id ? "vacancy_updated" : "vacancy_created",
      entityType: "vacancy",
      entityId: row.id,
      summary: `${data.id ? "Updated" : "Created"} ${data.track} role "${data.title}"`,
    });
    return row;
  });

export const toggleVacancyStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid(), isActive: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    const { data: row, error } = await actor.client
      .from("hr_vacancies")
      .update({ is_active: data.isActive, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await logHrActivity(actor.client, actor, {
      actionType: "vacancy_toggled",
      entityType: "vacancy",
      entityId: row.id,
      summary: `${data.isActive ? "Opened" : "Closed"} vacancy "${row.title}"`,
    });
    return row;
  });

// ============================================================================
// ADMIN: APPLICATIONS & RESUMES (/admin/applications)
// ============================================================================

export const listApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { client } = await requireHrAdmin(context.supabase);
    const { data, error } = await client
      .from("hr_applications")
      .select("*, hr_vacancies(title, department, location)")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const updateApplicationStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        id: z.string().uuid(),
        status: applicationStatusSchema,
        notes: z.string().trim().max(1000).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    const { data: row, error } = await actor.client
      .from("hr_applications")
      .update({
        status: data.status,
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await logHrActivity(actor.client, actor, {
      actionType: "application_status_changed",
      entityType: "application",
      entityId: row.id,
      summary: `Changed ${row.full_name} status to ${data.status}`,
      metadata: { status: data.status, email: row.email },
    });
    return row;
  });

export const getResumeSignedUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ resumePath: z.string().trim().min(3).max(400) }).parse(data))
  .handler(async ({ data, context }) => {
    await requireHrAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("resumes")
      .createSignedUrl(data.resumePath, 300);
    if (error || !signed) throw new Error(error?.message ?? "Unable to generate signed resume URL.");
    return { signedUrl: signed.signedUrl };
  });

// ============================================================================
// ADMIN: OFFER LETTERS (/admin/offer-letters)
// ============================================================================

export const listOfferLetters = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { client } = await requireHrAdmin(context.supabase);
    const { data, error } = await client
      .from("hr_offer_letters")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createOrUpdateOfferLetter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => offerLetterInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    let offerNumber = data.offerNumber;
    if (!offerNumber && !data.id) {
      const { data: nextNum, error: numError } = await actor.client.rpc("next_hr_offer_number");
      if (numError || !nextNum) throw new Error(numError?.message ?? "Failed to generate offer number.");
      offerNumber = String(nextNum);
    }
    const payload = {
      ...(offerNumber ? { offer_number: offerNumber } : {}),
      application_id: data.applicationId ?? null,
      candidate_name: data.candidateName,
      candidate_email: data.candidateEmail,
      domain: data.domain,
      joining_date: data.joiningDate,
      duration: data.duration,
      stipend: data.stipend,
      reporting_office: data.reportingOffice,
      location: data.location,
      signatory_name: data.signatoryName,
      signatory_title: data.signatoryTitle,
      updated_at: new Date().toISOString(),
    };
    const query = data.id
      ? actor.client.from("hr_offer_letters").update(payload).eq("id", data.id).select("*").single()
      : actor.client
          .from("hr_offer_letters")
          .insert({ ...payload, created_by: actor.actorId, status: "Draft" })
          .select("*")
          .single();
    const { data: row, error } = await query;
    if (error) throw new Error(error.message);
    await logHrActivity(actor.client, actor, {
      actionType: data.id ? "offer_updated" : "offer_created",
      entityType: "offer_letter",
      entityId: row.id,
      summary: `${data.id ? "Updated" : "Generated"} offer letter ${row.offer_number} for ${row.candidate_name}`,
    });
    return row;
  });

export const markOfferLetterSent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    const { data: row, error } = await actor.client
      .from("hr_offer_letters")
      .update({ status: "Sent", sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

// ============================================================================
// ADMIN: CERTIFICATES & BRANDING (/admin/certificates)
// ============================================================================

export const listCertificates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { client } = await requireHrAdmin(context.supabase);
    const [{ data: certs, error }, { data: branding }] = await Promise.all([
      client.from("hr_certificates").select("*").order("created_at", { ascending: false }),
      client.from("hr_branding_settings").select("*").limit(1).maybeSingle(),
    ]);
    if (error) throw new Error(error.message);
    return { certificates: certs ?? [], branding: branding ?? null };
  });

export const upsertCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => certificateInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    const durationLabel =
      data.durationLabel?.trim() || calculateCertificateDuration(data.startDate, data.endDate) || "One-Month";

    let certificateNo = data.certificateNo?.trim().toUpperCase();
    if (!certificateNo && !data.id) {
      const { data: nextNo, error: noError } = await actor.client.rpc("next_hr_certificate_number");
      if (noError || !nextNo) throw new Error(noError?.message ?? "Failed to generate certificate number.");
      certificateNo = String(nextNo);
    }

    const payload = {
      ...(certificateNo ? { certificate_no: certificateNo } : {}),
      application_id: data.applicationId ?? null,
      student_name: data.studentName,
      student_email: data.studentEmail,
      domain: data.domain,
      start_date: data.startDate,
      end_date: data.endDate,
      duration_label: durationLabel,
      template_id: data.templateId,
      stamp_url: data.stampUrl,
      include_dpiit_badge: data.includeDpiitBadge,
      include_msme_badge: data.includeMsmeBadge,
      updated_at: new Date().toISOString(),
    };

    const query = data.id
      ? actor.client.from("hr_certificates").update(payload).eq("id", data.id).select("*").single()
      : actor.client
          .from("hr_certificates")
          .insert({ ...payload, created_by: actor.actorId, status: "Issued" })
          .select("*")
          .single();
    const { data: row, error } = await query;
    if (error) throw new Error(error.message);
    await logHrActivity(actor.client, actor, {
      actionType: data.id ? "certificate_updated" : "certificate_created",
      entityType: "certificate",
      entityId: row.id,
      summary: `${data.id ? "Saved edits to" : "Issued"} certificate ${row.certificate_no} for ${row.student_name}`,
    });
    return row;
  });

export const createStampUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ filename: z.string().trim().min(3).max(160) }).parse(data))
  .handler(async ({ data, context }) => {
    await requireHrAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const safeName = data.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `stamps/${Date.now()}-${safeName}`;
    const { data: signed, error } = await supabaseAdmin.storage
      .from("hr-assets")
      .createSignedUploadUrl(path, { upsert: true });
    if (error || !signed) throw new Error(error?.message ?? "Failed to create stamp upload URL.");
    const { data: publicUrlData } = supabaseAdmin.storage.from("hr-assets").getPublicUrl(path);
    return {
      path,
      signedUrl: signed.signedUrl,
      publicUrl: publicUrlData.publicUrl,
    };
  });

export const saveBrandingStamp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ stampUrl: z.string().trim().min(5).max(500) }).parse(data))
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    const { data: existing } = await actor.client
      .from("hr_branding_settings")
      .select("id")
      .limit(1)
      .maybeSingle();
    const payload = {
      stamp_path: data.stampUrl,
      updated_by: actor.actorId,
      updated_at: new Date().toISOString(),
    };
    const query = existing?.id
      ? actor.client.from("hr_branding_settings").update(payload).eq("id", existing.id).select("*").single()
      : actor.client.from("hr_branding_settings").insert(payload).select("*").single();
    const { data: row, error } = await query;
    if (error) throw new Error(error.message);
    return row;
  });

// ============================================================================
// ADMIN: SMTP ENGINE & ACTIVITY LOGS (/admin/emails & /admin/activity)
// ============================================================================

export const listSmtpConfigs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { client } = await requireHrAdmin(context.supabase);
    const { data, error } = await client
      .from("hr_smtp_configs")
      .select("id, provider, label, host, port, secure, username, from_name, from_email, is_active, updated_at")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

async function encryptSmtpSecret(plaintext: string): Promise<string> {
  const secretSource =
    process.env["HR_SMTP_ENCRYPTION_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secretSource) {
    throw new Error("Missing HR_SMTP_ENCRYPTION_KEY or SUPABASE_SERVICE_ROLE_KEY for SMTP encryption.");
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secretSource));
  const key = await crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  const ivB64 = Buffer.from(iv).toString("base64");
  const ctB64 = Buffer.from(new Uint8Array(encrypted)).toString("base64");
  return `enc:v1:${ivB64}:${ctB64}`;
}

export const saveSmtpConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => smtpConfigInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as unknown as DynamicSupabaseClient;

    if (data.isActive) {
      await admin.from("hr_smtp_configs").update({ is_active: false }).neq("id", "00000000-0000-0000-0000-000000000000");
    }

    const payload: Record<string, unknown> = {
      provider: data.provider,
      label: data.label,
      host: data.host,
      port: data.port,
      secure: data.secure,
      username: data.username,
      from_name: data.fromName,
      from_email: data.fromEmail,
      is_active: data.isActive,
      updated_by: actor.actorId,
      updated_at: new Date().toISOString(),
    };
    if (data.password && data.password.trim().length > 0) {
      payload["encrypted_password"] = await encryptSmtpSecret(data.password.trim());
    } else if (!data.id) {
      throw new Error("SMTP password or App Password is required when creating a provider.");
    }

    const query = data.id
      ? admin
          .from("hr_smtp_configs")
          .update(payload)
          .eq("id", data.id)
          .select("id, provider, label, host, port, secure, username, from_name, from_email, is_active, updated_at")
          .single()
      : admin
          .from("hr_smtp_configs")
          .insert(payload)
          .select("id, provider, label, host, port, secure, username, from_name, from_email, is_active, updated_at")
          .single();

    const { data: row, error } = await query;
    if (error) throw new Error(error.message);

    await logHrActivity(actor.client, actor, {
      actionType: "smtp_updated",
      entityType: "smtp_config",
      entityId: row.id,
      summary: `Saved ${data.provider} SMTP profile (${data.fromEmail})`,
    });
    return row;
  });

export const setActiveSmtpConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const actor = await requireHrAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as unknown as DynamicSupabaseClient;
    await admin.from("hr_smtp_configs").update({ is_active: false }).neq("id", data.id);
    const { data: row, error } = await admin
      .from("hr_smtp_configs")
      .update({ is_active: true, updated_by: actor.actorId, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("id, provider, label, from_email")
      .single();
    if (error) throw new Error(error.message);
    await logHrActivity(actor.client, actor, {
      actionType: "smtp_switched",
      entityType: "smtp_config",
      entityId: row.id,
      summary: `Switched active SMTP provider to ${row.label} (${row.from_email})`,
    });
    return row;
  });

export const dispatchHrEmails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) =>
    z
      .object({
        messages: z
          .array(
            z.object({
              to: z.string().email(),
              subject: z.string().min(1).max(240),
              html: z.string().min(1),
              entityType: z.string().optional(),
              entityId: z.string().optional(),
              attachmentName: z.string().optional(),
              attachmentBase64: z.string().optional(),
            }),
          )
          .min(1),
        delayMs: z.number().int().min(250).max(10000).default(1500),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { client } = await requireHrAdmin(context.supabase);
    const { data: result, error } = await client.functions.invoke("send-hr-email", {
      body: {
        messages: data.messages,
        delayMs: data.delayMs,
        maxRetries: 3,
      },
    });
    if (error) throw new Error(error.message);
    return result;
  });

export const listActivityAndEmailLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { client } = await requireHrAdmin(context.supabase);
    const [{ data: activities, error: actErr }, { data: emails, error: emailErr }] = await Promise.all([
      client.from("hr_activity_logs").select("*").order("created_at", { ascending: false }).limit(200),
      client.from("hr_email_logs").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    if (actErr) throw new Error(actErr.message);
    if (emailErr) throw new Error(emailErr.message);
    return {
      activities: activities ?? [],
      emails: emails ?? [],
    };
  });
