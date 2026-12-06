import React, { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, GraduationCap, MapPin, Upload, CheckCircle2, Loader2 } from "lucide-react";
import {
  createResumeUploadUrl,
  getPublicVacancies,
  submitPublicApplication,
} from "@/lib/hr-automation.functions";
import type { VacancyTrack } from "@/lib/hr-automation.schema";

export const Route = createFileRoute("/careers")({
  component: CareersPage,
});

function CareersPage() {
  const [selectedTrack, setSelectedTrack] = useState<"all" | VacancyTrack>("all");
  const [applyingRole, setApplyingRole] = useState<any | null>(null);
  const [track, setTrack] = useState<VacancyTrack>("internship");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [college, setCollege] = useState("");
  const [branch, setBranch] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [domainOfInterest, setDomainOfInterest] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const { data: vacancies = [], isLoading } = useQuery({
    queryKey: ["public-vacancies"],
    queryFn: () => getPublicVacancies(),
  });

  const filtered = vacancies.filter((v: any) =>
    selectedTrack === "all" ? true : v.track === selectedTrack,
  );

  const openApplyModal = (role?: any) => {
    setSubmitted(false);
    setErrorMsg("");
    if (role) {
      setApplyingRole(role);
      setTrack(role.track);
      setDomainOfInterest(role.title);
    } else {
      setApplyingRole({ id: null, title: "General Application" });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resumeFile) {
      setErrorMsg("Please attach your resume (PDF, DOC, or DOCX).");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      const { storagePath, signedUrl } = await createResumeUploadUrl({
        data: {
          filename: resumeFile.name,
          contentType: resumeFile.type || "application/pdf",
          sizeBytes: resumeFile.size,
        },
      });
      const uploadRes = await fetch(signedUrl, {
        method: "PUT",
        headers: { "Content-Type": resumeFile.type || "application/pdf" },
        body: resumeFile,
      });
      if (!uploadRes.ok) {
        throw new Error("Resume upload failed. Please try again.");
      }

      await submitPublicApplication({
        data: {
          vacancyId: applyingRole?.id ?? null,
          track,
          fullName,
          email,
          phone,
          college,
          branch,
          graduationYear,
          linkedinUrl,
          domainOfInterest,
          resumePath: storagePath,
          resumeFilename: resumeFile.name,
        },
      });
      setSubmitted(true);
      setFullName("");
      setEmail("");
      setPhone("");
      setCollege("");
      setBranch("");
      setGraduationYear("");
      setLinkedinUrl("");
      setResumeFile(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit application.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <div>
            <span className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-bold tracking-wider text-white">
              SSM Careers
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Build the Future with SSM
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Explore open internships and full-time roles at our Kanpur office &amp; remote teams.
            </p>
          </div>
          <button
            onClick={() => openApplyModal(null)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Quick Apply
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {(["all", "internship", "job"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setSelectedTrack(tab)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
                selectedTrack === tab
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab === "all" ? "All Openings" : tab === "internship" ? "Internships" : "Job Openings"}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 py-12 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading open roles...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-700">No active openings in this track right now.</p>
            <p className="mt-1 text-xs text-slate-500">
              You can still submit a general application using the Quick Apply button above.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((role: any) => (
              <div
                key={role.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-indigo-700">
                      {role.track === "internship" ? (
                        <GraduationCap className="h-3 w-3" />
                      ) : (
                        <Briefcase className="h-3 w-3" />
                      )}
                      {role.track}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5" />
                      {role.location}
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-semibold text-slate-900">{role.title}</h2>
                  <p className="text-xs font-medium text-slate-500">
                    {role.department} • {role.employment_type}
                    {role.duration ? ` • ${role.duration}` : ""}
                    {role.stipend_or_ctc ? ` • ${role.stipend_or_ctc}` : ""}
                  </p>
                  {role.description && (
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-600">
                      {role.description}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => openApplyModal(role)}
                  className="mt-4 w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600"
                >
                  Apply Now
                </button>
              </div>
            ))}
          </div>
        )}

        {applyingRole && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Apply: {applyingRole.title}</h3>
                  <p className="text-xs text-slate-500">Direct resume upload to SSM HR</p>
                </div>
                <button
                  onClick={() => setApplyingRole(null)}
                  className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
                >
                  Close
                </button>
              </div>

              {submitted ? (
                <div className="py-8 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                  <h4 className="mt-3 text-base font-bold text-slate-900">Application Received</h4>
                  <p className="mt-1 text-xs text-slate-600">
                    Thank you for applying to SSM. Our HR team will review your profile shortly.
                  </p>
                  <button
                    onClick={() => setApplyingRole(null)}
                    className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-medium text-slate-700">Track</label>
                      <select
                        value={track}
                        onChange={(e) => setTrack(e.target.value as VacancyTrack)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        <option value="internship">Internship</option>
                        <option value="job">Job Opening</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700">Domain of Interest *</label>
                      <input
                        required
                        value={domainOfInterest}
                        onChange={(e) => setDomainOfInterest(e.target.value)}
                        placeholder="e.g. Hardware Engineering"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-medium text-slate-700">Full Name *</label>
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700">Email *</label>
                      <input
                        required
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-medium text-slate-700">Phone *</label>
                      <input
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700">LinkedIn Profile</label>
                      <input
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        placeholder="https://linkedin.com/in/..."
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="text-xs font-medium text-slate-700">College</label>
                      <input
                        value={college}
                        onChange={(e) => setCollege(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700">Branch</label>
                      <input
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700">Graduation Year</label>
                      <input
                        value={graduationYear}
                        onChange={(e) => setGraduationYear(e.target.value)}
                        placeholder="2026"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-700">
                      Upload Resume (PDF/DOCX, max 5MB) *
                    </label>
                    <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs text-slate-600 hover:border-indigo-400">
                      <Upload className="h-4 w-4 text-indigo-600" />
                      <span>{resumeFile ? resumeFile.name : "Click to choose resume file"}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf"
                        className="hidden"
                        onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>

                  {errorMsg && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {submitting ? "Uploading Resume & Submitting..." : "Submit Application"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
