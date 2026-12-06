import React from "react";

export interface OfferLetterData {
  offerNumber: string;
  candidateName: string;
  candidateEmail: string;
  domain: string;
  joiningDate: string;
  duration: string;
  stipend: string;
  reportingOffice: string;
  location: string;
  signatoryName: string;
  signatoryTitle: string;
  stampUrl?: string;
}

export const OfferLetterTemplate = React.forwardRef<HTMLDivElement, { data: OfferLetterData }>(
  ({ data }, ref) => {
    const formattedDate = data.joiningDate
      ? new Date(`${data.joiningDate}T00:00:00`).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
      : "TBD";

    return (
      <div
        ref={ref}
        className="mx-auto flex min-h-[1040px] w-[760px] flex-col justify-between border border-slate-200 bg-white p-12 text-slate-800 shadow-sm"
      >
        <div>
          {/* SSM Letterhead */}
          <div className="flex items-start justify-between border-b-2 border-indigo-700 pb-6">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-700 text-lg font-extrabold text-white">
                  S
                </div>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">SSM</h2>
                  <p className="text-[11px] font-medium uppercase tracking-widest text-indigo-700">
                    Official Offer of Engagement
                  </p>
                </div>
              </div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p className="font-semibold text-slate-900">Ref: {data.offerNumber || "SSM-OFF-001"}</p>
              <p>{data.location || "Kanpur"}, Uttar Pradesh, India</p>
              <p>DPIIT Recognized Startup &amp; MSME</p>
            </div>
          </div>

          {/* Recipient & Subject */}
          <div className="mt-8 space-y-4 text-sm leading-relaxed">
            <div className="flex justify-between text-xs text-slate-500">
              <span>
                To: <strong className="text-slate-900">{data.candidateName || "Candidate Name"}</strong> (
                {data.candidateEmail || "email@example.com"})
              </span>
              <span>Date: {new Date().toLocaleDateString("en-IN")}</span>
            </div>

            <div className="rounded-lg bg-indigo-50/70 px-4 py-3 text-sm font-semibold text-indigo-950">
              Subject: Offer Letter for {data.domain || "Engineering"} — {data.location || "Kanpur"}
            </div>

            <p>
              Dear <strong>{data.candidateName || "Candidate"}</strong>,
            </p>
            <p>
              We are pleased to offer you an engagement with <strong>SSM</strong> in the{" "}
              <strong>{data.domain || "Technology"}</strong> domain. Based on your application and
              evaluation, we are confident that your skills and dedication will contribute
              meaningfully to our engineering and product initiatives.
            </p>

            {/* Structured Offer Terms */}
            <div className="my-6 overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <th className="w-44 bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                      Offer Number
                    </th>
                    <td className="px-4 py-2.5 font-mono text-slate-900">{data.offerNumber}</td>
                  </tr>
                  <tr>
                    <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                      Role / Domain
                    </th>
                    <td className="px-4 py-2.5 text-slate-900">{data.domain}</td>
                  </tr>
                  <tr>
                    <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                      Date of Joining
                    </th>
                    <td className="px-4 py-2.5 text-slate-900">{formattedDate}</td>
                  </tr>
                  <tr>
                    <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                      Duration
                    </th>
                    <td className="px-4 py-2.5 text-slate-900">{data.duration || "6 Months"}</td>
                  </tr>
                  <tr>
                    <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                      Stipend / Compensation
                    </th>
                    <td className="px-4 py-2.5 text-slate-900">
                      {data.stipend || "As per company policy"}
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-slate-50 px-4 py-2.5 font-semibold text-slate-700">
                      Reporting Office
                    </th>
                    <td className="px-4 py-2.5 text-slate-900">
                      {data.reportingOffice || "SSM Kanpur HQ"} ({data.location || "Kanpur"})
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p>
              You will be expected to adhere to SSM&apos;s confidentiality, intellectual property,
              and workplace conduct guidelines during your tenure. Please sign and return a copy of
              this letter or reply with your acceptance confirmation prior to your joining date.
            </p>
            <p>We look forward to welcoming you to the SSM team in {data.location || "Kanpur"}.</p>
          </div>
        </div>

        {/* Signatory & Company Stamp */}
        <div className="mt-10 flex items-end justify-between border-t border-slate-200 pt-8">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              For SSM
            </p>
            <p className="mt-6 text-base font-bold text-slate-900">
              {data.signatoryName || "Shivendra Pratap Singh"}
            </p>
            <p className="text-xs text-slate-600">{data.signatoryTitle || "CEO & Founder"}</p>
          </div>

          <div className="flex flex-col items-center">
            {data.stampUrl ? (
              <img
                src={data.stampUrl}
                alt="SSM Company Stamp"
                className="h-24 w-24 object-contain opacity-90"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-indigo-400 text-center text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                SSM
                <br />
                Official Stamp
                <br />
                Kanpur
              </div>
            )}
          </div>
        </div>
      </div>
    );
  },
);
OfferLetterTemplate.displayName = "OfferLetterTemplate";
