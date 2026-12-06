import React, { useEffect, useState } from "react";
import * as QRCodeLib from "qrcode";
import type { CertificateTemplateId } from "@/lib/hr-automation.schema";

const QRCode = (QRCodeLib as unknown as { default?: typeof QRCodeLib }).default ?? QRCodeLib;

export interface CertificateRenderData {
  certificateNo: string;
  studentName: string;
  domain: string;
  startDate: string;
  endDate: string;
  durationLabel: string;
  templateId: CertificateTemplateId;
  stampUrl?: string;
  includeDpiitBadge: boolean;
  includeMsmeBadge: boolean;
}

const TEMPLATE_STYLES: Record<
  CertificateTemplateId,
  {
    wrapper: string;
    accentBar: string;
    badgeBg: string;
    titleColor: string;
    topBanner?: string;
    sidebar?: boolean;
    diagonal?: boolean;
  }
> = {
  classic_diagonal: {
    wrapper: "border-[10px] border-double border-indigo-900 bg-gradient-to-br from-white via-indigo-50/40 to-amber-50/40",
    accentBar: "bg-indigo-900 text-white",
    badgeBg: "bg-indigo-50 border-indigo-200 text-indigo-900",
    titleColor: "text-indigo-950",
    diagonal: true,
  },
  modern_band: {
    wrapper: "border-2 border-slate-200 bg-white overflow-hidden",
    accentBar: "bg-gradient-to-r from-slate-900 via-indigo-700 to-cyan-600 text-white",
    badgeBg: "bg-slate-100 border-slate-300 text-slate-800",
    titleColor: "text-indigo-900",
    topBanner: "h-4 w-full bg-gradient-to-r from-indigo-700 via-cyan-600 to-slate-900 -mx-10 -mt-10 mb-6",
  },
  elegant_border: {
    wrapper: "border-[10px] border-amber-600 bg-[#fffdf8] ring-4 ring-inset ring-slate-900/80",
    accentBar: "bg-amber-700 text-white",
    badgeBg: "bg-amber-50 border-amber-300 text-amber-950",
    titleColor: "text-amber-950",
  },
  minimal_sidebar: {
    wrapper: "border border-slate-300 bg-white pl-12 border-l-[32px] border-l-emerald-700",
    accentBar: "bg-emerald-700 text-white",
    badgeBg: "bg-emerald-50 border-emerald-200 text-emerald-900",
    titleColor: "text-emerald-950",
    sidebar: true,
  },
  corporate_card: {
    wrapper: "border-4 border-slate-900 bg-slate-100/70",
    accentBar: "bg-slate-900 text-white",
    badgeBg: "bg-white border-slate-300 text-slate-900",
    titleColor: "text-slate-900",
    topBanner: "h-3 w-full bg-slate-900 -mx-10 -mt-10 mb-6",
  },
};

export const CertificateTemplate = React.forwardRef<
  HTMLDivElement,
  { data: CertificateRenderData }
>(({ data }, ref) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const style = TEMPLATE_STYLES[data.templateId] ?? TEMPLATE_STYLES.classic_diagonal;

  useEffect(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const verifyUrl = `${origin}/verify/${encodeURIComponent(data.certificateNo || "SSM-INT-001")}`;
    QRCode.toDataURL(verifyUrl, { width: 160, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch((err) => {
        console.error("QR generation failed:", err);
        setQrDataUrl("");
      });
  }, [data.certificateNo]);

  return (
    <div
      ref={ref}
      className={`relative mx-auto flex h-[680px] w-[960px] flex-col justify-between p-10 shadow-md ${style.wrapper}`}
    >
      {style.topBanner && <div className={style.topBanner} />}
      {style.diagonal && (
        <div className="pointer-events-none absolute right-0 top-0 h-28 w-28 overflow-hidden">
          <div className="absolute -right-10 top-6 w-40 rotate-45 bg-indigo-900 py-1 text-center text-[9px] font-bold uppercase tracking-widest text-white shadow">
            Verified
          </div>
        </div>
      )}
      {/* Top Header & Government Badges */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className={`rounded-md px-3 py-1 text-sm font-extrabold tracking-wider ${style.accentBar}`}>
              SSM
            </span>
            <span className="text-xs font-semibold uppercase tracking-widest text-slate-500">
              Certificate ID: {data.certificateNo || "SSM-INT-001"}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Kanpur, Uttar Pradesh, India</p>
        </div>

        <div className="flex items-center gap-2">
          {data.includeDpiitBadge && (
            <div className={`rounded border px-2.5 py-1 text-center text-[10px] font-bold ${style.badgeBg}`}>
              DPIIT Recognized
              <div className="text-[9px] font-semibold text-orange-600">#startupindia</div>
            </div>
          )}
          {data.includeMsmeBadge && (
            <div className={`rounded border px-2.5 py-1 text-center text-[10px] font-bold ${style.badgeBg}`}>
              MSME Registered
              <div className="text-[9px] font-medium text-slate-500">Govt. of India</div>
            </div>
          )}
        </div>
      </div>

      {/* Center Body */}
      <div className="my-auto text-center">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-slate-500">
          Certificate of Internship Completion
        </p>
        <p className="mt-4 text-sm text-slate-600">This is to certify that</p>
        <h2 className={`mt-2 font-serif text-4xl font-bold tracking-tight ${style.titleColor}`}>
          {data.studentName || "Intern Name"}
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-700">
          has successfully completed a{" "}
          <strong className="text-slate-900">{data.durationLabel || "One-Month"}</strong>{" "}
          internship in the domain of{" "}
          <strong className="text-slate-900">{data.domain || "Software Engineering"}</strong> at{" "}
          <strong>SSM</strong> from{" "}
          <strong className="text-slate-900">{data.startDate || "YYYY-MM-DD"}</strong> to{" "}
          <strong className="text-slate-900">{data.endDate || "YYYY-MM-DD"}</strong>.
        </p>
        <p className="mx-auto mt-2 max-w-xl text-xs text-slate-500">
          Throughout the engagement, they demonstrated professionalism, technical curiosity, and
          commitment to deliverables.
        </p>
      </div>

      {/* Footer: Signatory, Stamp & Dynamic QR Code */}
      <div className="flex items-end justify-between border-t border-slate-200/80 pt-5">
        <div className="text-left">
          <div className="h-8" />
          <p className="text-sm font-bold text-slate-900">Shivendra Pratap Singh</p>
          <p className="text-[11px] text-slate-600">CEO &amp; Founder, SSM</p>
        </div>

        <div className="flex flex-col items-center">
          {data.stampUrl ? (
            <img
              src={data.stampUrl}
              alt="Company Stamp"
              className="h-20 w-20 object-contain opacity-90"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-dashed border-indigo-400 text-center text-[9px] font-bold uppercase text-indigo-700">
              SSM
              <br />
              Stamp
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 text-right">
          <div className="text-[10px] text-slate-500">
            <p className="font-semibold text-slate-700">Scan to Verify</p>
            <p className="font-mono">{data.certificateNo || "SSM-INT-001"}</p>
          </div>
          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt={`Verify ${data.certificateNo}`}
              className="h-20 w-20 rounded border border-slate-200 bg-white p-1"
            />
          )}
        </div>
      </div>
    </div>
  );
});
CertificateTemplate.displayName = "CertificateTemplate";
