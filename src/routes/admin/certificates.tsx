import React, { useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Mail, Save, Upload, ExternalLink } from "lucide-react";
import { AdminShell } from "@/components/hr-automation/AdminShell";
import { CertificateTemplate } from "@/components/hr-automation/CertificateTemplates";
import {
  downloadElementAsPdf,
  renderElementToPdfBase64,
} from "@/components/hr-automation/pdfExport";
import {
  createStampUploadUrl,
  dispatchHrEmails,
  listCertificates,
  saveBrandingStamp,
  upsertCertificate,
} from "@/lib/hr-automation.functions";
import {
  CERTIFICATE_TEMPLATES,
  calculateCertificateDuration,
  type CertificateTemplateId,
} from "@/lib/hr-automation.schema";

export const Route = createFileRoute("/admin/certificates")({
  component: AdminCertificatesPage,
});

function AdminCertificatesPage() {
  const qc = useQueryClient();
  const certRef = useRef<HTMLDivElement>(null);

  const [editingId, setEditingId] = useState<string | undefined>();
  const [certificateNo, setCertificateNo] = useState("");
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [domain, setDomain] = useState("Full-Stack Engineering");
  const [startDate, setStartDate] = useState("2026-10-01");
  const [endDate, setEndDate] = useState("2026-10-31");
  const [templateId, setTemplateId] = useState<CertificateTemplateId>("classic_diagonal");
  const [includeDpiitBadge, setIncludeDpiitBadge] = useState(true);
  const [includeMsmeBadge, setIncludeMsmeBadge] = useState(true);
  const [statusMessage, setStatusMessage] = useState("");

  const { data } = useQuery({
    queryKey: ["admin-certificates"],
    queryFn: () => listCertificates(),
  });

  const certificates = data?.certificates ?? [];
  const latestStampUrl = data?.branding?.stamp_path ?? "";

  const durationLabel = useMemo(
    () => calculateCertificateDuration(startDate, endDate) || "One-Month",
    [startDate, endDate],
  );

  // Edit & Safe Save: persists edits without triggering any accidental PDF download
  const saveMutation = useMutation({
    mutationFn: () =>
      upsertCertificate({
        data: {
          id: editingId,
          certificateNo: certificateNo || undefined,
          studentName,
          studentEmail,
          domain,
          startDate,
          endDate,
          durationLabel,
          templateId,
          stampUrl: latestStampUrl,
          includeDpiitBadge,
          includeMsmeBadge,
        },
      }),
    onSuccess: (row: any) => {
      qc.invalidateQueries({ queryKey: ["admin-certificates"] });
      setEditingId(row.id);
      setCertificateNo(row.certificate_no);
      setStatusMessage(`Saved certificate ${row.certificate_no} safely (no auto-download).`);
    },
  });

  const handleStampUpload = async (file: File) => {
    const { signedUrl, publicUrl } = await createStampUploadUrl({
      data: { filename: file.name },
    });
    const res = await fetch(signedUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type || "image/png" },
      body: file,
    });
    if (!res.ok) throw new Error("Stamp upload failed");
    await saveBrandingStamp({ data: { stampUrl: publicUrl } });
    qc.invalidateQueries({ queryKey: ["admin-certificates"] });
    setStatusMessage("Updated company stamp for certificates & offer letters.");
  };

  const handleEmailCertificate = async () => {
    if (!certRef.current || !studentEmail) {
      setStatusMessage("Please enter the intern's email address first.");
      return;
    }
    setStatusMessage(`Sending certificate PDF to ${studentEmail}...`);
    const base64 = await renderElementToPdfBase64(certRef.current, "landscape");
    await dispatchHrEmails({
      data: {
        messages: [
          {
            to: studentEmail,
            subject: `SSM Internship Certificate (${certificateNo || "SSM-INT"})`,
            html: `<p>Dear ${studentName},</p><p>Congratulations on completing your ${durationLabel} internship in ${domain} at SSM. Your official certificate (${certificateNo}) is attached.</p>`,
            entityType: "certificate",
            entityId: editingId,
            attachmentName: `${certificateNo || "SSM_Certificate"}.pdf`,
            attachmentBase64: base64,
          },
        ],
        delayMs: 500,
      },
    });
    setStatusMessage(`Certificate emailed to ${studentEmail}.`);
  };

  const loadCertificate = (c: any) => {
    setEditingId(c.id);
    setCertificateNo(c.certificate_no);
    setStudentName(c.student_name);
    setStudentEmail(c.student_email ?? "");
    setDomain(c.domain);
    setStartDate(c.start_date);
    setEndDate(c.end_date);
    setTemplateId(c.template_id);
    setIncludeDpiitBadge(c.include_dpiit_badge);
    setIncludeMsmeBadge(c.include_msme_badge);
  };

  return (
    <AdminShell
      title="Internship Certificates"
      subtitle="5 live templates, auto duration, DPIIT & MSME badges, QR verification, and safe save"
      actions={
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted">
          <Upload className="h-3.5 w-3.5" />
          Upload Stamp
          <input
            type="file"
            accept="image/png,image/jpeg,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleStampUpload(f);
            }}
          />
        </label>
      }
    >
      {statusMessage && (
        <div className="mb-4 rounded-lg bg-primary/10 px-4 py-2 text-xs font-medium text-primary">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="rounded-xl border border-border bg-card p-5 shadow-sm"
          >
            <h2 className="text-sm font-bold text-foreground">
              {editingId ? `Edit ${certificateNo}` : "Issue New Certificate"}
            </h2>
            <div className="mt-3 space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground">Student Name *</label>
                <input
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Intern Email</label>
                <input
                  type="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Domain *</label>
                <input
                  required
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-medium text-foreground">Start Date *</label>
                  <input
                    required
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-input px-2 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground">End Date *</label>
                  <input
                    required
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-input px-2 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div className="rounded-lg bg-muted px-3 py-2 text-xs">
                Computed Duration: <strong>{durationLabel}</strong>
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Template (5 Designs)</label>
                <select
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value as CertificateTemplateId)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                >
                  {CERTIFICATE_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-4 text-xs">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeDpiitBadge}
                    onChange={(e) => setIncludeDpiitBadge(e.target.checked)}
                  />
                  DPIIT #startupindia
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={includeMsmeBadge}
                    onChange={(e) => setIncludeMsmeBadge(e.target.checked)}
                  />
                  MSME Badge
                </label>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Save className="h-3.5 w-3.5" />
                {saveMutation.isPending ? "Saving..." : "Safe Save"}
              </button>
              <button
                type="button"
                onClick={() =>
                  certRef.current &&
                  downloadElementAsPdf(certRef.current, {
                    filename: `${certificateNo || "SSM_Certificate"}.pdf`,
                    orientation: "landscape",
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-input px-3 py-2 text-xs font-medium text-foreground"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
              <button
                type="button"
                onClick={handleEmailCertificate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
              >
                <Mail className="h-3.5 w-3.5" /> Email
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Issued Certificates ({certificates.length})
            </h3>
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {certificates.map((c: any) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-border p-2 text-xs hover:bg-muted"
                >
                  <button type="button" onClick={() => loadCertificate(c)} className="text-left">
                    <div className="font-semibold text-foreground">
                      {c.certificate_no} — {c.student_name}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {c.domain} • {c.duration_label}
                    </div>
                  </button>
                  <a
                    href={`/verify/${c.certificate_no}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    Verify <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-muted p-4 lg:col-span-8">
          <div className="origin-top-left scale-[0.72] xl:scale-[0.82]">
            <CertificateTemplate
              ref={certRef}
              data={{
                certificateNo: certificateNo || "SSM-INT-001",
                studentName,
                domain,
                startDate,
                endDate,
                durationLabel,
                templateId,
                stampUrl: latestStampUrl,
                includeDpiitBadge,
                includeMsmeBadge,
              }}
            />
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
