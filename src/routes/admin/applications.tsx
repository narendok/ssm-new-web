import React, { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Eye, Download, Mail, Loader2 } from "lucide-react";
import { AdminShell } from "@/components/hr-automation/AdminShell";
import {
  dispatchHrEmails,
  getResumeSignedUrl,
  listApplications,
  updateApplicationStatus,
} from "@/lib/hr-automation.functions";
import type { ApplicationStatus } from "@/lib/hr-automation.schema";

export const Route = createFileRoute("/admin/applications")({
  component: AdminApplicationsPage,
});

const STATUSES: ApplicationStatus[] = ["Pending", "Reviewing", "Shortlisted", "Rejected", "Hired"];

function AdminApplicationsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ApplicationStatus>("ALL");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [messagingCandidate, setMessagingCandidate] = useState<any | null>(null);
  const [emailSubject, setEmailSubject] = useState("Interview Invitation — SSM Kanpur Office");
  const [emailBody, setEmailBody] = useState(
    "Dear Candidate,\n\nWe are pleased to invite you for an offline interview at our SSM Kanpur office.\n\nRegards,\nSSM HR",
  );

  const { data: applications = [], isLoading } = useQuery({
    queryKey: ["admin-applications"],
    queryFn: () => listApplications(),
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { id: string; status: ApplicationStatus }) =>
      updateApplicationStatus({ data: vars }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-applications"] }),
  });

  const sendEmailMutation = useMutation({
    mutationFn: () =>
      dispatchHrEmails({
        data: {
          messages: [
            {
              to: messagingCandidate.email,
              subject: emailSubject,
              html: `<p>${emailBody.replace(/\n/g, "<br/>")}</p>`,
              entityType: "application",
              entityId: messagingCandidate.id,
            },
          ],
          delayMs: 500,
        },
      }),
    onSuccess: () => setMessagingCandidate(null),
  });

  const handleResume = async (resumePath: string, mode: "preview" | "download") => {
    const { signedUrl } = await getResumeSignedUrl({ data: { resumePath } });
    if (mode === "preview") {
      setPreviewUrl(signedUrl);
    } else {
      window.open(signedUrl, "_blank", "noopener,noreferrer");
    }
  };

  const filtered = applications.filter((a: any) => {
    const matchesStatus = statusFilter === "ALL" || a.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      a.full_name?.toLowerCase().includes(q) ||
      a.college?.toLowerCase().includes(q) ||
      a.domain_of_interest?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <AdminShell
      title="Application Screening"
      subtitle="Search, filter, preview resumes via signed URLs, and message candidates"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, college, or domain..."
            className="w-full rounded-lg border border-input bg-card py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | ApplicationStatus)}
          className="rounded-lg border border-input bg-card px-3 py-2 text-xs"
        >
          <option value="ALL">All Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-8 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading applications...
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Candidate</th>
                <th className="px-4 py-3 font-semibold">Track &amp; Domain</th>
                <th className="px-4 py-3 font-semibold">Education</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Resume &amp; Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((app: any) => (
                <tr key={app.id} className="hover:bg-muted">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-foreground">{app.full_name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {app.email} • {app.phone}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                      {app.track}
                    </span>
                    <div className="mt-1 font-medium">{app.domain_of_interest}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <div>{app.college || "—"}</div>
                    <div className="text-[11px]">
                      {app.branch} {app.graduation_year ? `(${app.graduation_year})` : ""}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={app.status}
                      onChange={(e) =>
                        statusMutation.mutate({
                          id: app.id,
                          status: e.target.value as ApplicationStatus,
                        })
                      }
                      className="rounded-lg border border-input bg-card px-2 py-1 text-xs font-medium"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => handleResume(app.resume_path, "preview")}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-medium hover:bg-muted"
                      >
                        <Eye className="h-3 w-3" /> Preview
                      </button>
                      <button
                        onClick={() => handleResume(app.resume_path, "download")}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-medium hover:bg-muted"
                      >
                        <Download className="h-3 w-3" /> Download
                      </button>
                      <button
                        onClick={() => setMessagingCandidate(app)}
                        className="inline-flex items-center gap-1 rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
                      >
                        <Mail className="h-3 w-3" /> Email
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No matching applications found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4">
          <div className="flex h-[85vh] w-full max-w-4xl flex-col rounded-2xl bg-card p-4 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">Resume Preview</span>
              <button
                onClick={() => setPreviewUrl(null)}
                className="rounded px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted"
              >
                Close
              </button>
            </div>
            <iframe src={previewUrl} title="Resume Preview" className="h-full w-full rounded-lg border" />
          </div>
        </div>
      )}

      {messagingCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4">
          <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-xl">
            <h3 className="text-sm font-bold text-foreground">
              Email {messagingCandidate.full_name} ({messagingCandidate.email})
            </h3>
            <div className="mt-3 space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground">Subject</label>
                <input
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Message</label>
                <textarea
                  rows={5}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setMessagingCandidate(null)}
                  className="rounded-lg border border-input px-3 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={() => sendEmailMutation.mutate()}
                  disabled={sendEmailMutation.isPending}
                  className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground"
                >
                  {sendEmailMutation.isPending ? "Sending..." : "Send Email"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
