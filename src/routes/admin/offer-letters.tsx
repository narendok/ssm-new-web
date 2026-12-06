import React, { useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Send, FilePlus2, CheckSquare } from "lucide-react";
import { AdminShell } from "@/components/hr-automation/AdminShell";
import { OfferLetterTemplate } from "@/components/hr-automation/OfferLetterTemplate";
import {
  downloadElementAsPdf,
  renderElementToPdfBase64,
} from "@/components/hr-automation/pdfExport";
import {
  createOrUpdateOfferLetter,
  dispatchHrEmails,
  listCertificates,
  listOfferLetters,
  markOfferLetterSent,
} from "@/lib/hr-automation.functions";

export const Route = createFileRoute("/admin/offer-letters")({
  component: AdminOfferLettersPage,
});

function AdminOfferLettersPage() {
  const qc = useQueryClient();
  const previewRef = useRef<HTMLDivElement>(null);

  const [editingId, setEditingId] = useState<string | undefined>();
  const [offerNumber, setOfferNumber] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [domain, setDomain] = useState("Hardware Engineering");
  const [joiningDate, setJoiningDate] = useState("2026-12-01");
  const [duration, setDuration] = useState("6 Months");
  const [stipend, setStipend] = useState("₹15,000 / month");
  const [reportingOffice, setReportingOffice] = useState("SSM Kanpur HQ");
  const [location, setLocation] = useState("Kanpur");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState("");

  const { data: offers = [] } = useQuery({
    queryKey: ["admin-offer-letters"],
    queryFn: () => listOfferLetters(),
  });

  const { data: certMeta } = useQuery({
    queryKey: ["admin-certificates-meta"],
    queryFn: () => listCertificates(),
  });

  const stampUrl = certMeta?.branding?.stamp_path || "";

  const saveMutation = useMutation({
    mutationFn: () =>
      createOrUpdateOfferLetter({
        data: {
          id: editingId,
          offerNumber: offerNumber || undefined,
          candidateName,
          candidateEmail,
          domain,
          joiningDate,
          duration,
          stipend,
          reportingOffice,
          location,
          signatoryName: "Shivendra Pratap Singh",
          signatoryTitle: "CEO & Founder",
        },
      }),
    onSuccess: (row: any) => {
      qc.invalidateQueries({ queryKey: ["admin-offer-letters"] });
      setEditingId(row.id);
      setOfferNumber(row.offer_number);
      setStatusMessage(`Saved offer letter ${row.offer_number}`);
    },
  });

  const sendSingleOrBulk = async (targets: any[]) => {
    if (!previewRef.current || targets.length === 0) return;
    setStatusMessage(`Dispatching ${targets.length} offer letter(s) via SMTP...`);
    const base64 = await renderElementToPdfBase64(previewRef.current, "portrait");
    const messages = targets.map((o) => ({
      to: o.candidate_email,
      subject: `SSM Offer Letter (${o.offer_number}) — ${o.domain}`,
      html: `<p>Dear ${o.candidate_name},</p><p>Please find attached your official SSM Offer Letter (${o.offer_number}) for ${o.domain} at ${o.location}.</p><p>Regards,<br/>Shivendra Pratap Singh<br/>CEO &amp; Founder, SSM</p>`,
      entityType: "offer_letter",
      entityId: o.id,
      attachmentName: `${o.offer_number}_${o.candidate_name.replace(/\s+/g, "_")}.pdf`,
      attachmentBase64: base64,
    }));
    await dispatchHrEmails({ data: { messages, delayMs: 1500 } });
    for (const o of targets) {
      await markOfferLetterSent({ data: { id: o.id } });
    }
    qc.invalidateQueries({ queryKey: ["admin-offer-letters"] });
    setSelectedIds([]);
    setStatusMessage(`Dispatched ${targets.length} offer letter(s) successfully.`);
  };

  const loadOffer = (o: any) => {
    setEditingId(o.id);
    setOfferNumber(o.offer_number);
    setCandidateName(o.candidate_name);
    setCandidateEmail(o.candidate_email);
    setDomain(o.domain);
    setJoiningDate(o.joining_date);
    setDuration(o.duration);
    setStipend(o.stipend);
    setReportingOffice(o.reporting_office);
    setLocation(o.location);
  };

  return (
    <AdminShell
      title="Offer Letter Generation"
      subtitle="Auto-incremented SSM offer letters with Kanpur office & CEO signature"
      actions={
        selectedIds.length > 0 && (
          <button
            onClick={() =>
              sendSingleOrBulk(offers.filter((o: any) => selectedIds.includes(o.id)))
            }
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:text-slate-950 dark:hover:bg-emerald-500"
          >
            <Send className="h-3.5 w-3.5" />
            Bulk Send ({selectedIds.length})
          </button>
        )
      }
    >
      {statusMessage && (
        <div className="mb-4 rounded-lg bg-primary/10 px-4 py-2 text-xs font-medium text-primary">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="rounded-xl border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">Offer Details</h2>
              <button
                type="button"
                onClick={() => {
                  setEditingId(undefined);
                  setOfferNumber("");
                  setCandidateName("");
                  setCandidateEmail("");
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <FilePlus2 className="h-3.5 w-3.5" /> New
              </button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-foreground">Candidate Name *</label>
                <input
                  required
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Candidate Email *</label>
                <input
                  required
                  type="email"
                  value={candidateEmail}
                  onChange={(e) => setCandidateEmail(e.target.value)}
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
              <div>
                <label className="text-xs font-medium text-foreground">Joining Date *</label>
                <input
                  required
                  type="date"
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Duration</label>
                <input
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Stipend / CTC</label>
                <input
                  value={stipend}
                  onChange={(e) => setStipend(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Reporting Office</label>
                <input
                  value={reportingOffice}
                  onChange={(e) => setReportingOffice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Location</label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-input px-3 py-1.5 text-xs"
                />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {saveMutation.isPending ? "Saving..." : "Save Offer Letter"}
              </button>
              <button
                type="button"
                onClick={() =>
                  previewRef.current &&
                  downloadElementAsPdf(previewRef.current, {
                    filename: `${offerNumber || "SSM_Offer"}.pdf`,
                    orientation: "portrait",
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-input px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
            </div>
          </form>

          {/* Saved Offer Letters List */}
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Issued Offers ({offers.length})
            </h3>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {offers.map((o: any) => {
                const checked = selectedIds.includes(o.id);
                return (
                  <div
                    key={o.id}
                    className="flex items-center justify-between rounded-lg border border-border p-2.5 text-xs hover:bg-muted"
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIds((prev) =>
                            checked ? prev.filter((id) => id !== o.id) : [...prev, o.id],
                          )
                        }
                        className={`rounded p-0.5 ${checked ? "text-primary" : "text-muted-foreground"}`}
                      >
                        <CheckSquare className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => loadOffer(o)} className="text-left">
                        <div className="font-semibold text-foreground">
                          {o.offer_number} — {o.candidate_name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {o.domain} • {o.status}
                        </div>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        loadOffer(o);
                        setTimeout(() => sendSingleOrBulk([o]), 150);
                      }}
                      className="inline-flex items-center gap-1 rounded bg-primary px-2 py-1 text-[11px] font-medium text-primary-foreground hover:bg-primary"
                    >
                      <Send className="h-3 w-3" /> Send
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-muted p-4 lg:col-span-7">
          <div className="origin-top-left scale-[0.75] sm:scale-[0.82]">
            <OfferLetterTemplate
              ref={previewRef}
              data={{
                offerNumber: offerNumber || "SSM-OFF-AUTO",
                candidateName,
                candidateEmail,
                domain,
                joiningDate,
                duration,
                stipend,
                reportingOffice,
                location,
                signatoryName: "Shivendra Pratap Singh",
                signatoryTitle: "CEO & Founder",
                stampUrl,
              }}
            />
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
