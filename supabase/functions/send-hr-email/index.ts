import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import nodemailer from "npm:nodemailer@6.9.16";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function decryptSmtpSecret(stored: string, serviceKey: string): Promise<string> {
  if (!stored.startsWith("enc:v1:")) return stored;
  const [, , ivB64, ctB64] = stored.split(":");
  if (!ivB64 || !ctB64) throw new Error("Invalid encrypted SMTP credential format");
  const secretSource = Deno.env.get("HR_SMTP_ENCRYPTION_KEY") || serviceKey;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secretSource));
  const key = await crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["decrypt"]);
  const iv = Uint8Array.from(atob(ivB64), (c) => c.charCodeAt(0));
  const ct = Uint8Array.from(atob(ctB64), (c) => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(plain);
}

interface EmailRecipient {
  to: string;
  subject: string;
  html: string;
  text?: string;
  entityType?: string;
  entityId?: string;
  attachmentName?: string;
  attachmentBase64?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return jsonResponse({ error: "POST required" }, 405);

  try {
    const authorization = req.headers.get("Authorization") ?? "";
    if (!authorization.startsWith("Bearer ")) {
      return jsonResponse({ error: "Authentication required" }, 401);
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: authError } = await userClient.auth.getUser(
      authorization.slice(7),
    );
    if (authError || !userData.user) {
      return jsonResponse({ error: "Invalid session" }, 401);
    }

    const { data: isAdmin } = await userClient.rpc("is_hr_automation_admin");
    if (!isAdmin) {
      return jsonResponse({ error: "HR Admin permission required" }, 403);
    }

    const body = await req.json();
    const recipients: EmailRecipient[] = Array.isArray(body?.messages)
      ? body.messages
      : body?.to
        ? [body]
        : [];

    if (!recipients.length) {
      return jsonResponse({ error: "At least one email recipient is required" }, 400);
    }

    const delayMs = Math.min(Math.max(Number(body?.delayMs ?? 1500), 250), 10000);
    const maxRetries = Math.min(Math.max(Number(body?.maxRetries ?? 3), 1), 5);

    const adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: smtp, error: smtpError } = await adminClient
      .from("hr_smtp_configs")
      .select("*")
      .eq("is_active", true)
      .maybeSingle();

    if (smtpError || !smtp) {
      return jsonResponse(
        { error: "No active SMTP provider configured in /admin/emails." },
        400,
      );
    }

    const smtpPassword = await decryptSmtpSecret(smtp.encrypted_password, serviceKey);
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.username,
        pass: smtpPassword,
      },
    });

    const results: Array<{
      to: string;
      status: "sent" | "failed";
      attempts: number;
      error?: string;
    }> = [];

    for (let index = 0; index < recipients.length; index++) {
      const msg = recipients[index];
      let attempts = 0;
      let sent = false;
      let lastError = "";

      while (attempts < maxRetries && !sent) {
        attempts++;
        try {
          await transporter.sendMail({
            from: `"${smtp.from_name}" <${smtp.from_email}>`,
            to: msg.to,
            subject: msg.subject,
            html: msg.html,
            text: msg.text ?? msg.html.replace(/<[^>]+>/g, " "),
            attachments:
              msg.attachmentBase64 && msg.attachmentName
                ? [
                    {
                      filename: msg.attachmentName,
                      content: msg.attachmentBase64,
                      encoding: "base64",
                      contentType: "application/pdf",
                    },
                  ]
                : undefined,
          });
          sent = true;
        } catch (err) {
          lastError = err instanceof Error ? err.message : String(err);
          if (attempts < maxRetries) {
            await sleep(500 * Math.pow(2, attempts - 1));
          }
        }
      }

      const status = sent ? "sent" : "failed";
      results.push({
        to: msg.to,
        status,
        attempts,
        ...(lastError && !sent ? { error: lastError } : {}),
      });

      await adminClient.from("hr_email_logs").insert({
        actor_id: userData.user.id,
        actor_email: userData.user.email ?? "",
        recipient_email: msg.to,
        subject: msg.subject,
        provider: smtp.provider,
        entity_type: msg.entityType ?? "general",
        entity_id: msg.entityId ?? null,
        status,
        attempts,
        error_message: sent ? "" : lastError,
      });

      await adminClient.from("hr_activity_logs").insert({
        actor_id: userData.user.id,
        actor_email: userData.user.email ?? "",
        action_type: sent ? "email_sent" : "email_failed",
        entity_type: msg.entityType ?? "general",
        entity_id: msg.entityId ?? "",
        summary: sent
          ? `Sent "${msg.subject}" to ${msg.to} via ${smtp.provider}`
          : `Failed sending "${msg.subject}" to ${msg.to}: ${lastError}`,
        metadata: { provider: smtp.provider, attempts },
      });

      if (index < recipients.length - 1) {
        await sleep(delayMs);
      }
    }

    const failedCount = results.filter((r) => r.status === "failed").length;
    return jsonResponse({
      provider: smtp.provider,
      sentCount: results.length - failedCount,
      failedCount,
      results,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Unexpected SMTP Edge error" },
      500,
    );
  }
});
