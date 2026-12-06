import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, ShieldAlert, Calendar, Award, Loader2 } from "lucide-react";
import { verifyPublicCertificate } from "@/lib/hr-automation.functions";

export const Route = createFileRoute("/verify/$certificateNo")({
  component: VerifyCertificatePage,
});

function VerifyCertificatePage() {
  const { certificateNo } = Route.useParams();

  const { data: cert, isLoading, error } = useQuery({
    queryKey: ["verify-certificate", certificateNo],
    queryFn: () => verifyPublicCertificate({ data: { certificateNo } }),
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <span className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-bold tracking-wider text-white">
            SSM Verification
          </span>
          <span className="font-mono text-xs text-slate-500">{certificateNo}</span>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Verifying certificate authenticity...
          </div>
        ) : error || !cert || cert.status !== "Issued" ? (
          <div className="py-8 text-center">
            <ShieldAlert className="mx-auto h-12 w-12 text-red-500" />
            <h1 className="mt-3 text-lg font-bold text-slate-900">Certificate Not Verified</h1>
            <p className="mt-1 text-xs text-slate-600">
              No active SSM internship certificate matches ID{" "}
              <span className="font-mono font-semibold">{certificateNo}</span>.
            </p>
          </div>
        ) : (
          <div className="pt-6">
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-emerald-900 ring-1 ring-emerald-200">
              <ShieldCheck className="h-8 w-8 shrink-0 text-emerald-600" />
              <div>
                <h1 className="text-sm font-bold">Official Authenticity Confirmed</h1>
                <p className="text-xs text-emerald-700">
                  This internship certificate was officially issued by SSM.
                </p>
              </div>
            </div>

            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-xs text-slate-500">Student Name</dt>
                <dd className="font-semibold text-slate-900">{cert.student_name}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-xs text-slate-500">Certificate ID</dt>
                <dd className="font-mono text-xs font-semibold text-slate-900">
                  {cert.certificate_no}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="flex items-center gap-1 text-xs text-slate-500">
                  <Award className="h-3.5 w-3.5" /> Domain
                </dt>
                <dd className="font-medium text-slate-900">{cert.domain}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Tenure
                </dt>
                <dd className="text-xs font-medium text-slate-900">
                  {cert.start_date} to {cert.end_date} ({cert.duration_label})
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
