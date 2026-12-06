import React, { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Mail, Server } from "lucide-react";
import { AdminShell } from "@/components/hr-automation/AdminShell";
import {
  listSmtpConfigs,
  saveSmtpConfig,
  setActiveSmtpConfig,
} from "@/lib/hr-automation.functions";
import { SMTP_PROVIDER_PRESETS, type SmtpProvider } from "@/lib/hr-automation.schema";

export const Route = createFileRoute("/admin/emails")({
  component: AdminEmailsPage,
});

function AdminEmailsPage() {
  const qc = useQueryClient();
  const [provider, setProvider] = useState<SmtpProvider>("zoho");
  const [label, setLabel] = useState("Zoho Mail");
  const [host, setHost] = useState(SMTP_PROVIDER_PRESETS.zoho.host);
  const [port, setPort] = useState(SMTP_PROVIDER_PRESETS.zoho.port);
  const [secure, setSecure] = useState(SMTP_PROVIDER_PRESETS.zoho.secure);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fromName, setFromName] = useState("SSM HR");
  const [fromEmail, setFromEmail] = useState("");
  const [savedNotice, setSavedNotice] = useState("");

  const { data: configs = [] } = useQuery({
    queryKey: ["admin-smtp-configs"],
    queryFn: () => listSmtpConfigs(),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      saveSmtpConfig({
        data: {
          provider,
          label,
          host,
          port: Number(port),
          secure,
          username,
          password,
          fromName,
          fromEmail,
          isActive: true,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-smtp-configs"] });
      setPassword("");
      setSavedNotice("SMTP configuration saved & activated.");
    },
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => setActiveSmtpConfig({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-smtp-configs"] }),
  });

  const selectPreset = (nextProvider: SmtpProvider) => {
    const preset = SMTP_PROVIDER_PRESETS[nextProvider];
    setProvider(nextProvider);
    setLabel(preset.label);
    setHost(preset.host);
    setPort(preset.port);
    setSecure(preset.secure);
  };

  return (
    <AdminShell
      title="Communication & SMTP Engine"
      subtitle="Switch between Zoho Mail, Gmail App Passwords, Outlook, or Custom SMTP"
    >
      {savedNotice && (
        <div className="mb-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          {savedNotice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-7"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Server className="h-4 w-4 text-primary" />
            Configure SMTP Provider
          </h2>

          <div className="mt-4 flex flex-wrap gap-2">
            {(["zoho", "gmail", "outlook", "custom"] as SmtpProvider[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => selectPreset(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  provider === p
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-muted text-foreground hover:bg-muted"
                }`}
              >
                {SMTP_PROVIDER_PRESETS[p].label}
              </button>
            ))}
          </div>

          <p className="mt-2 text-[11px] text-muted-foreground">
            {SMTP_PROVIDER_PRESETS[provider].hint}
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-foreground">Profile Label *</label>
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">SMTP Host *</label>
              <input
                required
                value={host}
                onChange={(e) => setHost(e.target.value)}
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">Port *</label>
              <input
                required
                type="number"
                value={port}
                onChange={(e) => setPort(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={secure}
                  onChange={(e) => setSecure(e.target.checked)}
                />
                Use SSL/TLS (port 465)
              </label>
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">SMTP Username *</label>
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="info@company.in"
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">
                SMTP Password / App Password *
              </label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">From Name *</label>
              <input
                required
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">From Email *</label>
              <input
                required
                type="email"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="hr@your-company.com"
                className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="mt-5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            {saveMutation.isPending ? "Saving..." : "Save & Set Active"}
          </button>
        </form>

        <div className="rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Mail className="h-4 w-4 text-primary" />
            Saved SMTP Providers
          </h3>
          <div className="mt-4 space-y-3">
            {configs.map((cfg: any) => (
              <div
                key={cfg.id}
                className={`flex items-center justify-between rounded-xl border p-3.5 text-xs ${
                  cfg.is_active ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20" : "border-border"
                }`}
              >
                <div>
                  <div className="font-bold text-foreground">{cfg.label}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {cfg.host}:{cfg.port} • {cfg.from_email}
                  </div>
                </div>
                {cfg.is_active ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Active
                  </span>
                ) : (
                  <button
                    onClick={() => activateMutation.mutate(cfg.id)}
                    className="rounded-lg border border-input px-3 py-1 text-[11px] font-medium hover:bg-muted"
                  >
                    Activate
                  </button>
                )}
              </div>
            ))}
            {configs.length === 0 && (
              <p className="text-xs text-muted-foreground">No SMTP providers configured yet.</p>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
