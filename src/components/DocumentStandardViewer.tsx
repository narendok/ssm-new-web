import {variantApplicabilityRows} from "@/lib/variant-applicability";
import { lockedInputLabel } from '@/lib/locked-input-counts';
import { prsTraceMatrix } from "@/lib/prs-trace-matrix";
import {EvidenceActions} from "./EvidenceActions";
import { documentPaperProfile } from "@/lib/document-paper-profile";
import { parseDocumentLogo } from "@/lib/document-logo";
import React, { useId, useState } from "react";
import {
  FileText,
  Printer,
  Copy,
  Check,
  Download,
  Settings,
  ShieldCheck,
  AlertTriangle,
  Clock,
  UserCheck,
  Layers,
  FileCode,
  Maximize2,
  Minimize2,
  X,
} from "lucide-react";
import { supportsDraftDocx, type buildDocumentDraft, type DraftSource, type PersistedDocumentDraftSnapshot } from "@/lib/document-draft";
import { NativeAttachmentCard } from "./NativeAttachmentCard";
import { hardwareDraftParameterLabel, isHardwareRequirementDraft } from "@/lib/hardware-requirement-trace";
import { documentOpenItemLabel, hardwareDraftSummary, hardwareReviewItem } from "@/lib/hardware-draft-summary";
import { buildBringUpTestMatrix } from "@/lib/bring-up-test-matrix";
import { dispatchRestorationColumns, dispatchRestorationSection, unitMeasurementColumns, unitMeasurementSection } from "@/lib/hardware-retest-evidence";
import { architectureReferenceTable } from "@/lib/system-architecture-draft";
import { DvpCaseList } from "./DvpCaseList";
import { currentDraftSections, documentSectionTitle, numberedSectionTitle, isNarrative } from "@/lib/document-section-heading";

function VaultSourceReference({ text }: { text: string }) {
  const links = new Set<string>();
  for (const match of text.matchAll(/\bVault document\s+([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})(?![0-9a-f-])(?:\s*·\s*File\s+([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})(?![0-9a-f-]))?/gi)) {
    const params = new URLSearchParams({ vaultDocument: match[1]!.toLowerCase() });
    if (match[2]) params.set("vaultFile", match[2].toLowerCase());
    links.add(`/?${params}`);
  }
  return <>
    <span>{text}</span>
    {links.size > 0 && (
      <span className="no-print mt-1 flex flex-wrap gap-2">
        {[...links].map((href, index) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">
            Open Vault source{links.size > 1 ? ` ${index + 1}` : ""}
          </a>
        ))}
      </span>
    )}
  </>;
}
import {
  analogScalingColumns, analogScalingSection, communicationColumns, communicationSection,
  connectorPinColumns, connectorPinSection, failSafeColumns, failSafeSection,
  indicatorColumns, indicatorSection, mcuPinColumns, mcuPinSection,
  programmingInterfaceColumns, programmingInterfaceSection,
  bringUpProcedureColumns, bringUpProcedureSection, fixtureRequirementColumns,
  fixtureRequirementSection, jigCircuitColumns, jigCircuitSection,
  stationFixtureTables, stationQualificationColumns, stationQualificationSection,
} from "@/lib/hardware-engineering-sources";

const hsiPreviewColumns: Record<string, readonly string[]> = {
  [mcuPinSection]: mcuPinColumns,
  [analogScalingSection]: analogScalingColumns,
  [failSafeSection]: failSafeColumns,
  [programmingInterfaceSection]: programmingInterfaceColumns,
  [connectorPinSection]: connectorPinColumns,
  [indicatorSection]: indicatorColumns,
  [communicationSection]: communicationColumns,
};
const fixturePreviewColumns: Record<string, readonly string[]> = {
  [fixtureRequirementSection]: fixtureRequirementColumns,
  [jigCircuitSection]: jigCircuitColumns,
  [stationQualificationSection]: stationQualificationColumns,
  ...Object.fromEntries(stationFixtureTables.map(({ title, columns }) => [title, columns])),
};
const bringUpPreviewColumns = {
  ...fixturePreviewColumns,
  [bringUpProcedureSection]: bringUpProcedureColumns,
};

export type PrintableDocumentProps = {
  documentId: string;
  title: string;
  stage: string;
  project: string;
  revision: string;
  date?: string;
  classification?: string;
  status?: string;
  preparedBy?: { name: string; role: string; date: string; status: "Completed" | "Pending" | "Rejected" };
  reviewedBy?: { name: string; role: string; date: string; status: "Completed" | "Pending" | "Rejected" };
  approvedBy?: { name: string; role: string; date: string; status: "Completed" | "Pending" | "Rejected" };
};

export type TemplateSettingsProps = {
  companyName: string;
  logoBadge: string;
  logoImage?: string | undefined;
  accreditationMarks: string;
  techCenter: string;
  plantLocation: string;
  confidentialityNotice: string;
  complianceFooter: string;
};

export function DocumentStandardViewer({
  verification,
  draftSwitcher,
  reviewPanel,
  document,
  draft,
  source,
  settings,
  onClose,
  onOpenSettings,
  settingsSourceNotice,
}: {
  document: PrintableDocumentProps;
  verification?: {control:React.ReactNode;cases:Map<string,string[][]>|undefined}|undefined;
  draftSwitcher?: React.ReactNode;
  reviewPanel?: React.ReactNode;
  draft: ReturnType<typeof buildDocumentDraft> & { snapshot: Pick<PersistedDocumentDraftSnapshot, "requirementBaseline"> };
  source?: DraftSource | undefined;
  settings: TemplateSettingsProps;
  onClose: () => void;
  onOpenSettings?: () => void;
  settingsSourceNotice?: string;
}) {
  const [copiedMd, setCopiedMd] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [wordExportError, setWordExportError] = useState(false);
  const sectionId = useId();
  const techCenterLabel = settings.techCenter?.trim() || "Not configured";
  const plantLocationLabel = settings.plantLocation?.trim() || "Not configured";
  const isArchitectureReport = draft.type === "ARCH";
  const isAIS140Datasheet = draft.type === "DATASHEET";
  const isRegister = draft.type === "PROJECT-AUDIT" || draft.type === "PROJECT-DEPENDENCIES";
  const isRequirementOrVerificationPlan = draft.type === "TECH-PRS" || draft.type === "EHW-PRS" || draft.type === "PRS" || draft.type === "DVP-PLAN";
  const isHardwareFeasibility = draft.type === "HW-FEAS";
  const isEolSop = draft.type === "EOL-SOP";
  const isAIS140InstallationGuide = draft.type === "AIS140-INSTALL-GUIDE";
  const isUnitEvidence = draft.type === "UNIT-EVIDENCE";
  const previewColumns: Readonly<Record<string, readonly string[]>> | undefined = draft.type === "HSI" ? hsiPreviewColumns
    : draft.type === "BRINGUP-MATRIX" ? bringUpPreviewColumns
    : (draft.type === "STATION-WIRING" || draft.type === "EOL-SOP") ? fixturePreviewColumns
    : undefined;
  const bringUpTestMatrix = draft.type === "BRINGUP-MATRIX" ? buildBringUpTestMatrix(draft.sections, document.stage) : undefined;
  const variantRows = draft.type === "BRINGUP-MATRIX"
    ? variantApplicabilityRows(draft.sections)
    : [];
  const currentSections=currentDraftSections(draft.sections);
  const previewSections = draft.type === "BRINGUP-MATRIX" && !draft.sections.some(section => section.title === "Variant Applicability")
    ? [{
        title: "Variant Applicability",
        rows: variantRows.length ? variantRows : [["Product variant", "TBD · Variant not recorded", "Confirm against the project baseline before testing."]],
      }, ...currentSections.map(section => section.title === "EOL Setup"
        ? { ...section, rows: section.rows.filter(row => !variantRows.includes(row)) }
        : section)]
    : currentSections;

  const exportWord = async () => {
    setWordExportError(false);
    try {
      const { buildDraftDocx } = await import("@/lib/document-draft-docx");
      const bytes = buildDraftDocx(document, draft, settings);
      const blob = new Blob([Uint8Array.from(bytes).buffer], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = `${document.documentId.replace(/[^\w.-]/g, "_")}-draft.docx`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setWordExportError(true);
    }
  };

  const formattedDate = document.date || "Not recorded";
  const baseline = draft.snapshot.requirementBaseline;
  const hardware = isHardwareRequirementDraft(draft.type ?? "");
  const summary = hardwareDraftSummary(draft.type, draft.sections, Boolean(baseline));
  const lockedParametersMapped = lockedInputLabel(draft.sections, Boolean(baseline));
  const fieldLabel = (field = "") => hardware || /^INT-\d{4} · /.test(field) ? hardwareDraftParameterLabel(field) : hardwareReviewItem(draft.type, field);
  const signers = [["Prepared By",document.preparedBy],["Reviewed By",document.reviewedBy],["Controlled By",document.approvedBy]] as const;
  const historicalDecisions = signers.filter(([,person]) => person && person.status !== "Pending");
  const baselineLabel = baseline ? `Frozen / Approved · Rev ${baseline.revision} · version ${baseline.version} · Sheet ${baseline.sheetId}` : undefined;
  const revisionLabel = /^Rev\s/i.test(document.revision) ? document.revision : `Rev ${document.revision}`;
  const documentSignoffStatus = (person: PrintableDocumentProps["preparedBy"], fallback: string) =>
    person?.status === "Completed" ? "Completed"
      : person?.status && person.status !== "Pending" ? person.status
      : fallback;

  const copyMarkdown = () => {
    const cell = (value = "") => value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    const md = [
      `# ${document.title}`,
      `**Document ID:** ${document.documentId} | **Rev:** ${document.revision} | **Date:** ${formattedDate}`,
      `**Project:** ${document.project} | **Stage:** ${document.stage} | **Classification:** ${draft.snapshot.classification}`,
      `**Catalogue Family:** ${draft.catalogueFamilyId ?? "N/A"} | **Template:** ${draft.type ?? "Generic"} / ${draft.templateVersion}`,
      "",
      "---",
      "",
      `### Scope & Source Baseline: ${source?.reference || "None"}`,
      ...(baselineLabel ? [`**Approved requirements baseline:** ${baselineLabel}`] : []),
      source?.notes ? `> Notes: ${source.notes}\n` : "",
      ...(summary ? ["", `### ${summary.title}`, ...summary.lines, ""] : []),
      ...currentSections.map((sec, idx) =>
        [
          `### ${numberedSectionTitle(sec.title, idx, draft.sections[0]?.title)}`,
          ...(sec.paragraphs ?? []),
          ...(sec.rows.length ? ["| Field | Available Information | Source Reference |", "| :--- | :--- | :--- |"] : []),
          ...sec.rows.map((row) => `| ${cell(fieldLabel(row[0]))} | ${cell(row[1])} | ${cell(row[2])} |`),
          "",
        ].join("\n")
      ),
      ...(draft.missingFields.length ? ["### Open document inputs & evidence", ...(baselineLabel ? ["These items concern document completeness and technical review; the requirements baseline above is already frozen."] : []), ...draft.missingFields.flatMap(field => { const label = documentOpenItemLabel(draft.type, field, draft.snapshot.requirementBaseline); return label ? [`- ${cell(label)}`] : []; }), ""] : []),
      "### Document Review & Release (separate from requirements approval)",
      ...(baselineLabel ? ["The linked requirements baseline is already approved; the statuses below apply only to this document."] : []),
      `| Role | Name | Status | Date |`,
      `| :--- | :--- | :--- | :--- |`,
      `| Prepared By | ${document.preparedBy?.name || "Not recorded"} | ${documentSignoffStatus(document.preparedBy, "Draft · not submitted")} | ${document.preparedBy?.date || "—"} |`,
      `| Reviewed By | ${document.reviewedBy?.name || "Not recorded"} | ${documentSignoffStatus(document.reviewedBy, "Not recorded — document technical review not submitted")} | ${document.reviewedBy?.date || "—"} |`,
      `| Approved By | ${document.approvedBy?.name || "Not recorded"} | ${documentSignoffStatus(document.approvedBy, "Not recorded — document release authorization not submitted")} | ${document.approvedBy?.date || "—"} |`,
      "",
      `*${settings.confidentialityNotice}*`,
    ].join("\n");

    navigator.clipboard.writeText(md);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2000);
  };

  const exportSourceJson = () => {
    const blob = new Blob([JSON.stringify(draft.snapshot, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = `${document.documentId}-source-snapshot.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className={`fixed inset-0 z-50 grid bg-ink/40 backdrop-blur-sm ${expanded ? "" : "place-items-end md:place-items-center md:p-6"}`}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={document.title}
        className={`surface-card w-full overflow-auto bg-popover ${expanded ? "h-dvh" : "max-h-[94vh] max-w-5xl rounded-xl border border-border shadow-2xl"}`}
      >
        {/* Modal Toolbar (hidden in print) */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-popover/95 px-3 py-2 backdrop-blur no-print">
          <div className="flex w-full items-center gap-2 min-w-0">
            <span className="grid size-7 place-items-center rounded bg-primary/10 text-primary font-bold text-xs">
              DOC
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-foreground truncate" title={document.title}>{document.title}</h2>
              {settingsSourceNotice && <p className="text-[10px] text-muted-foreground">{settingsSourceNotice}</p>}
              <p className="text-[10px] font-mono text-muted-foreground truncate">
                {document.documentId} · {revisionLabel}
              </p>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={expanded ? "Restore compact preview" : "Expand preview to full screen"}
              title={expanded ? "Restore compact preview" : "Expand preview to full screen"}
              onClick={() => setExpanded(!expanded)}
              className="grid size-7 place-items-center rounded border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            >
              {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="grid size-7 place-items-center rounded border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground transition ml-1"
            >
              <X className="size-4" />
            </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {draftSwitcher}
            <button
              type="button"
              onClick={copyMarkdown}
              className="flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-secondary transition"
              title="Copy Full Markdown"
            >
              {copiedMd ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              <span>{copiedMd ? "Copied" : "Copy Markdown"}</span>
            </button>

            <button
              type="button"
              onClick={exportSourceJson}
              className="flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-secondary transition"
              title="Download machine-readable source JSON snapshot"
            >
              <Download className="size-3.5" />
              <span>Export Snapshot</span>
            </button>
            {draft.supported && supportsDraftDocx(draft.type) && (
              <button type="button" onClick={exportWord} className="flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-secondary transition" title="Download the unissued draft as a Word document">
                <Download className="size-3.5" /> Download Word draft
              </button>
            )}
            {wordExportError && <span role="alert">Word download failed. Try again.</span>}

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-secondary transition"
                title="Customize Header & Footer Settings"
              >
                <Settings className="size-3.5" />
                <span>Header & Footer</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1 rounded bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition shadow-sm"
              title="Print document or save as PDF"
            >
              <Printer className="size-3.5" />
              <span>Print / Save PDF</span>
            </button>

          </div>
        </header>

        {reviewPanel}
        {/* Printable A4 Document Content */}
        <div className="p-4 sm:p-8 bg-muted/20">
          <article
            id="printable-document"
            data-paper={documentPaperProfile(draft.type)}
            className="print-document printable-document-content mx-auto max-w-[794px] border border-border bg-card p-6 sm:p-10 text-foreground shadow-xl rounded-lg"
          >
            {/* TIER 1: CONTROLLED DOCUMENT HEADER */}
            <header className="grid gap-px overflow-hidden border-2 border-foreground/40 bg-border sm:grid-cols-[1.2fr_1.6fr_1.2fr] rounded-t">
              {/* Left: Organization Identity */}
              <div className="bg-card p-3.5 flex flex-col justify-between">
                <div className="flex items-center gap-2.5">
                  {parseDocumentLogo(settings.logoImage) ? <img src={settings.logoImage} alt="" className="max-h-10 max-w-20 shrink-0 object-contain" /> : <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary font-bold text-primary-foreground text-sm">
                    {settings.logoBadge || "SSM"}
                  </span>}
                  <div>
                    <p className="text-xs font-bold leading-tight text-foreground">{settings.companyName}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">Automotive Tech Center</p>
                  </div>
                </div>
                <p className="mt-3 text-[9px] leading-4 text-muted-foreground border-t border-border/40 pt-1.5">
                  {settings.accreditationMarks || "TEST sample · standards targets only · certification status unverified"}
                </p>
              </div>

              {/* Center: Title & Project Context */}
              <div className="bg-card p-3.5 text-center flex flex-col justify-center">
                <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                  Automotive Controlled Record
                </span>
                <h1 className="text-sm font-bold text-foreground mt-0.5 leading-snug">{document.title}</h1>
                <p className="mt-1 text-[10px] font-medium text-steel font-mono">
                  {document.stage} · {document.project}
                </p>
                {draft.catalogueFamilyId && (
                  <span className="mt-1 inline-block self-center rounded bg-secondary px-2 py-0.5 text-[9px] font-mono font-bold text-muted-foreground">
                    Family: {draft.catalogueFamilyId} · Template v{draft.templateVersion}
                  </span>
                )}
              </div>

              {/* Right: Controlled Numbers, Classification & Status */}
              <div className="min-w-0 bg-card p-3.5 text-[10px] flex flex-col justify-between">
                <div className="space-y-1">
                  <p className="flex gap-2">
                    <span className="shrink-0 text-muted-foreground">Doc ID:</span>
                    <strong className="min-w-0 font-mono text-foreground [overflow-wrap:anywhere]">{document.documentId}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">Revision:</span>
                    <strong className="font-mono text-foreground">{document.revision}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">Effective Date:</span>
                    <span className="font-mono">{formattedDate}</span>
                  </p>
                </div>

                <div className="mt-2.5 pt-2 border-t border-border/40 flex items-center justify-between">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase font-mono ${
                      draft.isClientDeliverable
                        ? "bg-accent/15 text-accent border border-accent/30"
                        : "bg-steel/15 text-steel border border-steel/30"
                    }`}
                  >
                    {draft.isClientDeliverable ? "Client Deliverable" : "Internal Engineering"}
                  </span>
                  <span className="inline-block px-2 py-0.5 rounded bg-warning/15 text-warning font-bold text-[9px] uppercase font-mono">
                    {document.status || "Draft"}
                  </span>
                </div>
              </div>
            </header>

            {/* Plant Locations Subheader */}
            <section className="border-x-2 border-b-2 border-foreground/40 bg-panel px-4 py-2 text-[10px] flex flex-wrap justify-between gap-2 border-t-0">
              <p>
                <span className="font-mono text-muted-foreground uppercase text-[9px]">Tech Center:</span>{" "}
                <span className="font-semibold text-foreground">{techCenterLabel}</span>
              </p>
              <p>
                <span className="font-mono text-muted-foreground uppercase text-[9px]">Manufacturing Plant:</span>{" "}
                <span className="font-semibold text-foreground">{plantLocationLabel}</span>
              </p>
            </section>

            {/* Warning Banner: Human Review Required */}
            <section className="mt-5 rounded-lg border border-warning/40 bg-warning/5 p-3 text-xs flex items-start gap-2.5">
              <AlertTriangle className="size-4 shrink-0 text-warning mt-0.5" />
              <div>
                <p className="font-bold text-foreground">
                  Unissued Controlled Draft · Technical Review Required Prior to Release
                </p>
                <p className="text-muted-foreground text-[11px] mt-0.5 leading-normal">
                  Template Type: <strong>{draft.type ?? "Generic / Fallback"}</strong> (v{draft.templateVersion}) ·{" "}
                  {baselineLabel ? <><strong>{lockedParametersMapped}</strong> · {draft.missingFields.length} document details/evidence to complete (not requirement reviews)</> : draft.type === "PROJECT-AUDIT" || draft.type === "PROJECT-DEPENDENCIES" ? <>{draft.sections.length} sections · <strong>{draft.missingFields.length} review item{draft.missingFields.length===1?"":"s"}</strong></> : draft.type === "ARCH" ? <>Open engineering/document inputs: <strong>{draft.missingFields.length}</strong></> : <>Document fields sourced: <strong>{draft.completionPercentage}%</strong> ({draft.missingFields.length} document details to complete)</>}.
                  Values below are compiled with strict provenance. Unprovided fields stay explicit; the generator never infers values.
                </p>
                {baselineLabel && <p className="mt-1 text-muted-foreground text-[11px]">Requirements baseline: <strong className="text-foreground">{baselineLabel}</strong>. Open items below are document inputs and evidence; the approved baseline remains unchanged.</p>}
              </div>
            </section>

            {summary && (
              <section className="mt-5 space-y-2 rounded-lg border border-border p-3 text-xs">
                <h3 className="font-semibold text-foreground">{summary.title}</h3>
                {summary.lines.map((line, index) => <p key={index} className="leading-relaxed">{line}</p>)}
              </section>
            )}
            {draft.missingFields.length > 0 && (
              <section aria-label="Open document inputs and evidence" className="mt-5 rounded-lg border border-warning/40 p-3 text-xs">
                <h3 className="font-semibold text-foreground">Open document inputs &amp; evidence</h3>
                {baselineLabel && <p className="mt-1 text-muted-foreground">Requirements are approved and frozen. These are document details, technical inputs, and review evidence; none reopens or blocks the requirements baseline.</p>}
                <EvidenceActions key={document.documentId} fields={draft.missingFields.map(field=>hardwareReviewItem(draft.type,field))}/>
              </section>
            )}

            {/* TIER 2: SCOPE, BASELINE REFERENCES & NATIVE ATTACHMENTS */}
            <section className="mt-6 border border-border rounded-lg bg-panel p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-xs font-bold uppercase font-mono tracking-wider text-foreground flex items-center gap-1.5">
                  <Layers className="size-3.5 text-primary" />
                  Program Scope & Baseline Linkage
                </h3>
                <span className="text-[10px] font-mono text-muted-foreground">
                  Source Ref: {source?.reference || "Direct Entry"}
                </span>
              </div>

              {baselineLabel && <p className="break-words text-xs text-muted-foreground">Approved requirements baseline · {baselineLabel}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-mono text-muted-foreground block">Customer Program</span>
                  <span className="font-medium text-foreground">{document.project}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-mono text-muted-foreground block">Operating Phase Gate</span>
                  <span className="font-medium text-foreground">{document.stage}</span>
                </div>
              </div>

              {source?.notes && (
                <div className="pt-2 border-t border-border">
                  <span className="text-[10px] uppercase font-mono text-muted-foreground block">Source Baseline Notes</span>
                  <p className="mt-1 whitespace-pre-wrap text-xs text-foreground bg-card p-2.5 rounded border border-border">
                    {source.notes}
                  </p>
                </div>
              )}

              {/* Native Attachments Vault */}
              {draft.attachments.length > 0 && (
                <div className="pt-3 border-t border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-mono font-bold text-foreground flex items-center gap-1">
                      <FileCode className="size-3 text-steel" />
                      Controlled Native Attachments ({draft.attachments.length})
                    </span>
                    <span className="text-[9px] text-muted-foreground font-mono">
                      Cryptographic SHA-256 Verified
                    </span>
                  </div>
                  <div className="space-y-2">
                    {draft.attachments.map((att, idx) => (
                      <NativeAttachmentCard key={`${att.filename}-${idx}`} attachment={att} />
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* TIER 3: DOMAIN TECHNICAL / COMMERCIAL PAYLOAD */}
            <div className="mt-6 space-y-6">
              {previewSections.length > 2 && (
                <nav aria-label="Document sections" className="no-print flex flex-wrap gap-1.5 rounded-lg border p-2">
                  {previewSections.map((section, index) => (
                    <a key={section.title} href={`#${sectionId}-section-${index}`}
                      onClick={event => {
                        const viewer = event.currentTarget.closest<HTMLElement>('[role="dialog"]');
                        const target = window.document.getElementById(`${sectionId}-section-${index}`);
                        if (!viewer || !target) return;
                        event.preventDefault();
                        const toolbar = viewer.querySelector("header")?.getBoundingClientRect().bottom ?? viewer.getBoundingClientRect().top;
                        viewer.scrollBy({top: target.getBoundingClientRect().top - toolbar - 16});
                        target.focus({preventScroll:true});
                      }}
                      className="rounded border px-2 py-1 text-xs hover:bg-muted focus-visible:outline focus-visible:outline-primary">
                    {section.outline?.length ? "AIS140 Rev A outline" : section.title}
                    </a>
                  ))}
                </nav>
              )}
              {previewSections.map((section, idx) => {
                const unitMeasurements = isUnitEvidence && section.title.startsWith(`${unitMeasurementSection} · `);
                const columns = unitMeasurements ? unitMeasurementColumns
                  : isUnitEvidence && section.title === dispatchRestorationSection ? dispatchRestorationColumns
                  : previewColumns?.[section.title];
                const structured = columns ? section.rows.filter(row => row.length === columns.length + 3) : [];
                const testMatrix = section.title === "Test Parameters" && bringUpTestMatrix?.rows.length ? bringUpTestMatrix : undefined;
                const architectureOutline = isArchitectureReport && section.title === "AIS140 Rev A structure and project evidence" ? section.outline ?? [] : [];
                const hasArchitectureOutline = architectureOutline.length > 0;
                const SectionHeading = isAIS140Datasheet ? section.headingLevel === 1 ? "h2" : section.headingLevel === 3 ? "h5" : "h3" : "h3";
                const pinReference=draft.type==="PINOUT-REFERENCE";
                const changes=pinReference && section.title.startsWith("Changed rows");
                const pins = section.title.endsWith("· pin map");
                const componentLines = /tentative component lines/i.test(section.title);
                const actionTable = (draft.type==="CLAIMS-REVIEW" && section.title==="Publication checks") || (draft.type === "ECN-REVIEW" && ["Reference changes and verification","Change review gates"].includes(section.title)) || (draft.type === "LESSONS-REVIEW" && section.title === "Lessons learned review") || (draft.type === "FW-HANDOFF" && section.title === "Firmware and jig handoff") || (draft.type === "PCB-REVIEW" && section.title === "Actions before design selection");
                const handoffTable = draft.type === "PROJECT-DEPENDENCIES" && section.title === "Required deliverable handoffs";
                const isDvpMatrix = draft.type === "DVP-PLAN" && section.title.startsWith("Requirement-to-test planning matrix");
                const trace = prsTraceMatrix(draft.type,section,draft.sections);
                const summaryRows = trace || hasArchitectureOutline || isDvpMatrix ? [] : section.rows.filter(row =>
                  !structured.includes(row) && section.title !== "System context flow" && (!testMatrix || !/^INT-\d{4} · /.test(row[0] ?? "")));
                if(draft.type==="SPEC-DECK")return <section key={section.title} tabIndex={-1} id={sectionId+"-section-"+idx} className="scroll-mt-4 break-inside-avoid rounded-xl border border-border bg-card overflow-hidden text-foreground" style={{fontFamily:"Arial, sans-serif"}}>
  <div className="flex items-center justify-between px-5 py-3 bg-slate-900 text-white text-xs font-semibold tracking-widest"><span>AIS140 · INTERNAL DRAFT</span><span>{idx+1} / {previewSections.length}</span></div>
  <div className="p-5 space-y-4"><h3 className="font-bold text-xl">{section.title}</h3>
    {section.rows.map(([label,description,source],i)=>{
      const pending=label==="Evidence needed"||label==="Withheld";
      return <div key={i} className={"border-l-4 pl-4 space-y-1 "+(pending?"border-amber-500":"border-teal-500")}>
        <div className="text-xs font-bold uppercase tracking-wide">{label}</div>
        <p className="text-sm leading-relaxed whitespace-pre-line">{description}</p>
        <div className="text-xs text-muted-foreground break-words [overflow-wrap:anywhere]">{!pending && source && source.length>150 ? <><details className="print:hidden"><summary className="cursor-pointer py-1 font-semibold text-foreground">View sources · {source.split(" · ")[0]}</summary><VaultSourceReference text={source}/></details><span className="hidden print:block">{source}</span></> : <>{pending?"Owner / follow-up · ":"Source · "}{source}</>}</div>
      </div>;
    })}
  </div>
</section>;
                const systemContextRows = isArchitectureReport && section.title === "System context flow" ? section.rows : [];
                return (
                <section key={section.title} tabIndex={-1} id={`${sectionId}-section-${idx}`} className="scroll-mt-4 space-y-2">
                  {!hasArchitectureOutline && <div className="flex items-center justify-between border-b border-foreground/30 pb-1">
                    <SectionHeading className={`${isAIS140Datasheet && section.headingLevel === 1 ? "text-base" : isAIS140Datasheet && section.headingLevel === 3 ? "text-[11px]" : "text-xs"} font-bold text-foreground ${isAIS140Datasheet && section.headingLevel === 1 ? "" : "uppercase tracking-wide"}`}>
                      {isAIS140Datasheet || isEolSop ? documentSectionTitle(section.title, idx) : numberedSectionTitle(section.title, idx, previewSections[0]?.title)}
                    </SectionHeading>
                    {!isAIS140Datasheet && !isNarrative(section.title) && <span className="text-[10px] font-mono text-muted-foreground">
                      {section.rows.length + (section.tables?.reduce((total, table) => total + table.rows.length, 0) ?? 0)} {componentLines ? "component lines" : pins ? "positions" : changes ? "differences" : pinReference || isArchitectureReport || isEolSop || isAIS140InstallationGuide || isRequirementOrVerificationPlan || isRegister || actionTable ? "entries" : "parameters"}
                    </span>}
                  </div>}

                  {section.paragraphs?.map((text, paragraphIndex) => <p key={`${section.title}-p-${paragraphIndex}`} className="whitespace-pre-line text-xs leading-relaxed text-foreground"><VaultSourceReference text={text} /></p>)}

                  {section.tables?.map((table, tableIndex) => <div key={`${section.title}-table-${tableIndex}`} className="space-y-1.5">
                    {table.title && <h5 className={`${table.level === 2 ? "text-sm font-semibold" : "text-xs font-semibold"} text-foreground`}>{table.title}</h5>}
                    <div className="overflow-x-auto rounded-lg border" role="region" aria-label={table.title || section.title} tabIndex={0}>
                      <table className="w-full min-w-[680px] text-left text-xs">
                        <thead className="bg-panel text-muted-foreground"><tr>{table.columns.map(column => <th key={column} scope="col" className="px-2.5 py-2">{column}</th>)}</tr></thead>
                        <tbody>{table.rows.map((row, rowIndex) => <tr key={rowIndex} className="border-t align-top">{row.map((value, colIndex) => <td key={colIndex} className="px-2.5 py-2"><VaultSourceReference text={value || "Not recorded"} /></td>)}</tr>)}</tbody>
                      </table>
                    </div>
                    {table.source && <p className="text-[10px] leading-relaxed text-muted-foreground"><strong>Reference:</strong> <VaultSourceReference text={table.source} /></p>}
                  </div>)}

                  {hasArchitectureOutline && <div className="space-y-4">
                    {architectureOutline.map((entry, outlineIndex) => {
                      const sourceRow = entry.rowIndex === undefined ? undefined : section.rows[entry.rowIndex];
                      const nativeTable = sourceRow && entry.rowIndex !== undefined ? architectureReferenceTable(entry.rowIndex, sourceRow) : undefined;
                      const headingClass = entry.level === 1
                        ? "border-b border-foreground/30 pb-1 text-base font-bold text-foreground"
                        : entry.level === 2 ? "pt-2 text-sm font-semibold text-foreground" : "pt-1 text-xs font-semibold text-foreground";
                      return <section key={`${entry.title}-${outlineIndex}`} id={`${sectionId}-outline-${outlineIndex}`} className="scroll-mt-40 space-y-2">
                        <h4 className={headingClass}>{entry.title}</h4>
                        {entry.title === "Table of Contents" ? <ol className="grid gap-x-5 gap-y-1 sm:grid-cols-2">
                          {architectureOutline.map((item, itemIndex) => item.title === "Table of Contents" ? null : <li key={itemIndex} style={{ marginLeft: `${(item.level - 1) * 12}px` }} className="text-xs text-muted-foreground">
                            <a className="hover:text-primary hover:underline" href={`#${sectionId}-outline-${itemIndex}`}>{item.title}</a>
                          </li>)}
                        </ol> : nativeTable ? <>
                          <div className="overflow-x-auto rounded-lg border" role="region" aria-label={entry.title} tabIndex={0}>
                            <table className="w-full min-w-[560px] text-left text-xs">
                              <thead className="bg-panel text-muted-foreground"><tr>{nativeTable.columns.map((column,columnIndex) => <th key={columnIndex} scope="col" className="px-2.5 py-2">{column}</th>)}</tr></thead>
                              <tbody>{nativeTable.rows.map((row, rowIndex) => <tr key={rowIndex} className="border-t align-top">{row.map((value, colIndex) => <td key={colIndex} className="px-2.5 py-2">{value || "Not recorded"}</td>)}</tr>)}</tbody>
                            </table>
                          </div>
                          <p className="text-[10px] leading-relaxed text-muted-foreground"><strong>Source / evidence:</strong> <VaultSourceReference text={nativeTable.source} /></p>
                        </> : <p className="text-xs text-muted-foreground">No project-specific design evidence is linked for this section.</p>}
                      </section>;
                    })}
                  </div>}

                  {systemContextRows.length > 0 && (() => {
                    const [inputs, hardware, firmware, authority, fleetApp] = systemContextRows;
                    const node = (row: string[] | undefined, tone: string) => row && (
                      <div className={`min-w-0 flex-1 rounded-lg border p-3 ${tone}`}>
                        <p className="text-[10px] font-mono font-bold uppercase tracking-wide">{row[0]}</p>
                        <p className="mt-1 text-xs font-semibold leading-relaxed">{row[1]}</p>
                        <p className="mt-2 border-t border-current/15 pt-2 text-[10px] leading-relaxed opacity-80">{row[2]}</p>
                      </div>
                    );
                    return (
                      <div className="space-y-2 rounded-lg border bg-muted/20 p-3" role="img" aria-label="System context: vehicle and sensors flow through separate TCU hardware and firmware blocks to a simulated TEST server adapter; Fleet App is optional and disconnected until its interface is approved.">
                        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                          {node(inputs, "border-sky-500/30 bg-sky-500/5")}
                          <span aria-hidden="true" className="self-center text-lg font-bold text-muted-foreground sm:px-1"><span className="sm:hidden">↓</span><span className="hidden sm:inline">→</span></span>
                          {node(hardware, "border-primary/40 bg-primary/5")}
                          <span aria-hidden="true" className="self-center text-lg font-bold text-muted-foreground sm:px-1"><span className="sm:hidden">↓</span><span className="hidden sm:inline">→</span></span>
                          {node(firmware, "border-indigo-500/40 bg-indigo-500/5")}
                          <span aria-hidden="true" className="self-center text-lg font-bold text-muted-foreground sm:px-1"><span className="sm:hidden">↓</span><span className="hidden sm:inline">→</span></span>
                          {node(authority, "border-amber-500/40 bg-amber-500/5")}
                        </div>
                        {fleetApp && <div className="border-t border-dashed pt-2">
                          <p className="mb-1 text-[10px] font-mono uppercase tracking-wide text-muted-foreground">Separate candidate · not connected in this baseline</p>
                          {node(fleetApp, "border-dashed border-muted-foreground/40 bg-background")}
                        </div>}
                      </div>
                    );
                  })()}

                  {testMatrix && (
                    <div className="overflow-x-auto rounded-lg border" role="region" aria-label="Test acceptance and results matrix" tabIndex={0}>
                      <table className="w-full min-w-max text-left text-xs">
                        <caption className="caption-top p-2.5 text-left text-muted-foreground">
                          Test plan. Actual readings and results are recorded separately in Unit Test Evidence.
                        </caption>
                        <thead className="bg-panel text-muted-foreground">
                          <tr>{testMatrix.headers.map(column => <th key={column} scope="col" className="max-w-48 px-2.5 py-2">{column}</th>)}</tr>
                        </thead>
                        <tbody>{testMatrix.rows.map((row, index) => (
                          <tr key={index} className="border-t align-top">
                            {row.map((value, col) => <td key={col} className="max-w-52 break-words px-2.5 py-2"><VaultSourceReference text={value || "—"} /></td>)}
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                  {columns && structured.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border" role="region" aria-label={section.title} tabIndex={0}>
                      <table className={isEolSop ? "w-full table-fixed text-left text-xs [overflow-wrap:anywhere]" : "w-full min-w-max text-left text-xs"}>
                        <thead className="bg-panel text-muted-foreground">
                          <tr>{[...columns, "Reviewed source"].map(column => <th key={column} scope="col" className="max-w-52 px-2.5 py-2">{column}</th>)}</tr>
                        </thead>
                        <tbody>{structured.map((row, index) => (
                          <tr key={index} className="border-t align-top">
                            {[...row.slice(3), row[2]].map((value, col) => <td key={col} className="max-w-52 break-words px-2.5 py-2">{col === columns.length ? <VaultSourceReference text={value || "—"} /> : value || "—"}</td>)}
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                  {trace && verification?.control}
                  {trace && <div className="overflow-auto rounded-lg border" role="region" aria-label="PRS traceability matrix" tabIndex={0}>
                    <table className="w-full min-w-[660px] table-fixed text-left text-xs print:min-w-0">
                      <colgroup>{["14%","44%","13%","8%","21%"].map(width=><col key={width} style={{width}}/>)}</colgroup>
                      <thead className="bg-muted"><tr>{trace.columns.map(label=><th className="p-2" scope="col" key={label}>{label}</th>)}</tr></thead>
                      <tbody>{trace.rows.map((cells,i)=>{
                        const cases=verification?.cases?.get(cells[0]!);
                        return <React.Fragment key={i}><tr className="border-t align-top">
                        {cells.map((cell,j)=><td key={j} className="whitespace-pre-line break-words p-2 leading-relaxed">
                          {j===4?<>{verification?.cases&&!cases&&<div className="text-amber-700 print:hidden">No matching DVP row</div>}<strong className={cases?"hidden print:block":""}>{cell.split("\n")[0]}</strong>
                            <details className="mt-1 print:hidden">
                              <summary className="cursor-pointer text-primary">Source</summary>
                              <div className="mt-1 [overflow-wrap:anywhere]"><VaultSourceReference text={cell.slice(cell.indexOf("\n")+1)}/></div>
                            </details>
                            <span className="hidden print:block [overflow-wrap:anywhere]">{cell.slice(cell.indexOf("\n")+1)}</span>
                          </>:j===1?<><strong>{cell.split("\n")[0]}</strong><div>{cell.slice(cell.indexOf("\n")+1)}</div></>:cell}
                        </td>)}
                      </tr>
                      {cases && <tr className="print:hidden"><td colSpan={5}>
                        <details className="border-t border-dashed bg-muted/30 px-2 py-1.5">
                          <summary className="cursor-pointer font-medium text-primary">{cells[0]} · DVP entries ({cases.length})</summary>
                          <div className="py-2"><DvpCaseList rows={cases} renderSource={text=><VaultSourceReference text={text}/>}/></div>
                        </details>
                      </td></tr>}
                      </React.Fragment>})}</tbody>
                    </table>
                  </div>}
                  {isDvpMatrix && <DvpCaseList rows={section.rows} renderSource={text=><VaultSourceReference text={text} />} />}
                  {summaryRows.length > 0 && <div className="overflow-x-auto border border-border rounded-lg">
                    <table className={isHardwareFeasibility ? "w-full min-w-[640px] table-fixed text-left text-xs [overflow-wrap:anywhere]" : "w-full min-w-[440px] table-fixed text-left text-xs [overflow-wrap:anywhere]"}>
                      <thead className="bg-panel font-mono text-[10px] uppercase text-muted-foreground">
                        <tr>
                          <th className={`p-2.5 font-semibold ${isHardwareFeasibility ? "w-[24%]" : "w-[25%]"}`}>{changes ? "Pin / source row" : pins ? "A → B" : componentLines ? "MPN / part" : actionTable ? "Owner" : handoffTable ? "Deliverable" : isRegister ? "Record" : isArchitectureReport ? "Architecture item" : isUnitEvidence ? "Evidence or decision" : isHardwareFeasibility ? "Feasibility input" : isAIS140InstallationGuide ? "Manual section / topic" : "Specification Parameter"}</th>
                          <th className={`p-2.5 font-semibold ${isHardwareFeasibility ? "w-[36%]" : "w-[40%]"}`}>{changes ? "First 50 units" : pins ? "Function / wire / I/O" : componentLines ? "Quantity / designators" : pinReference ? "Reference information" : actionTable ? "Review action" : handoffTable ? "Required inputs" : isRegister ? "Recorded information" : isArchitectureReport ? "Recorded design basis or open decision" : isUnitEvidence ? "Recorded result or disposition" : isAIS140InstallationGuide ? "Project-specific content / hold point" : "Recorded / Verified Information"}</th>
                          <th className={`p-2.5 font-semibold ${isHardwareFeasibility ? "w-[40%]" : "w-[35%]"}`}>{changes ? "New PCB" : pins ? "Source / label / notes" : componentLines ? "Source / checks" : actionTable ? "Evidence needed" : handoffTable ? "Team and handoff" : isRegister ? "Source or next action" : isArchitectureReport ? "Source or evidence needed" : isAIS140InstallationGuide ? "Source / disposition" : "Provenance Reference"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summaryRows.map((row, rIdx) => {
                          const isTbd = Boolean(row[1]?.startsWith("TBD"));
                          const citations = baseline && !row[2] ? [...new Set(
                            row.slice(0, 2).join(" ").match(/\b(?:INT-\d{4}|AIS140-A3-TRAILER-ID)\b/g) ?? []
                          )] : [];
                          const sourceText = row[2] || (baseline && citations.length
                            ? `Req Rev ${baseline.revision} · v${baseline.version} · ${citations.join(", ")}` : "");
                          return (
                            <tr
                              key={`${row[0] ?? ""}-${rIdx}`}
                              className="border-t border-border hover:bg-muted/10 transition-colors"
                            >
                              <td className={`p-2.5 font-medium text-foreground align-top font-mono text-[11px] ${isHardwareFeasibility ? "break-words [overflow-wrap:anywhere]" : ""}`}>
                                {fieldLabel(row[0])}
                              </td>
                              <td className={`p-2.5 align-top ${isHardwareFeasibility ? "break-words [overflow-wrap:anywhere]" : ""}`}>
                                {isTbd || (isUnitEvidence && row[1]?.startsWith("BLOCKED")) ? (
                                  <span className="rounded bg-warning/10 px-1.5 py-0.5 text-[10px] font-mono font-bold text-warning border border-warning/20">
                                    {row[1] ?? ""}
                                  </span>
                                ) : (
                                  <span className="whitespace-pre-line break-words text-foreground font-semibold">{row[1] ?? ""}</span>
                                )}
                              </td>
                              <td className={`p-2.5 align-top font-mono text-[10px] text-muted-foreground ${isHardwareFeasibility ? "break-words [overflow-wrap:anywhere]" : ""}`}>
                                <VaultSourceReference text={sourceText} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>}
                </section>
              );})}
            </div>

            {/* TIER 4: ROLE-BASED SIGN-OFF LEDGER */}
            {hardware && historicalDecisions.length > 0 && <section className="mt-8 space-y-2">
              <h3 className="font-semibold">Historical review decisions</h3>
              {historicalDecisions.map(([label, person]) => <p className="text-xs" key={label}>
                {label} · {person?.name} · {person?.role} · {person?.status} · {person?.date}
              </p>)}
            </section>}
            {!hardware && <section className="mt-8 border-t-2 border-foreground/40 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wide font-mono flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-primary" />
                  Document Review & Release
                </h3>
                <span className="text-[9px] font-mono text-muted-foreground">
                  {baselineLabel ? "Requirements already approved · document sign-off only" : "Document sign-off only · source verification and review required"}
                </span>
              </div>

              <div className="overflow-x-auto border border-border rounded-lg">
                <table className="w-full min-w-[440px] table-fixed text-left text-xs [overflow-wrap:anywhere]">
                  <thead className="bg-panel font-mono text-[10px] uppercase text-muted-foreground">
                    <tr>
                      <th className="p-2.5 font-semibold">Authority Role</th>
                      <th className="p-2.5 font-semibold">Designated Signer</th>
                      <th className="p-2.5 font-semibold">Decision / Status</th>
                      <th className="p-2.5 font-semibold">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Prepared By */}
                    <tr className="border-t border-border">
                      <td className="p-2.5 font-semibold text-foreground">1. Prepared By (Author)</td>
                      <td className="p-2.5 text-foreground">{document.preparedBy?.name || "Not recorded"}</td>
                      <td className="p-2.5">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${document.preparedBy?.status === "Completed" ? "bg-success/15 text-success" : "bg-warning/15 text-warning"}`}>
                          {documentSignoffStatus(document.preparedBy, "Draft · not submitted")}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono text-[10px] text-muted-foreground">
                        {document.preparedBy?.date || "Not recorded"}
                      </td>
                    </tr>

                    {/* Reviewed By */}
                    <tr className="border-t border-border">
                      <td className="p-2.5 font-semibold text-foreground">2. Technical Review (HOD)</td>
                      <td className="p-2.5 text-foreground">{document.reviewedBy?.name || "Not recorded"}</td>
                      <td className="p-2.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            document.reviewedBy?.status === "Completed"
                              ? "bg-success/15 text-success"
                              : "bg-warning/15 text-warning"
                          }`}
                        >
                          {documentSignoffStatus(document.reviewedBy, "Not recorded — document technical review not submitted")}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono text-[10px] text-muted-foreground">
                        {document.reviewedBy?.date || "Not recorded"}
                      </td>
                    </tr>

                    {/* Approved By */}
                    <tr className="border-t border-border">
                      <td className="p-2.5 font-semibold text-foreground">3. Lead Authority / Executive</td>
                      <td className="p-2.5 text-foreground">{document.approvedBy?.name || "Not recorded"}</td>
                      <td className="p-2.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            document.approvedBy?.status === "Completed"
                              ? "bg-success/15 text-success"
                              : "bg-warning/15 text-warning"
                          }`}
                        >
                          {documentSignoffStatus(document.approvedBy, "Not recorded — document release authorization not submitted")}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono text-[10px] text-muted-foreground">
                        {document.approvedBy?.date || "Not recorded"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>}

            {/* Document Footer */}
            <footer className="mt-8 border-t-2 border-foreground/40 pt-4 text-center text-[9px] leading-relaxed text-muted-foreground">
              {hardware && <div className="mb-3 grid grid-cols-3 gap-3 break-inside-avoid text-left text-xs text-foreground" aria-label="Draft sign-off">
                {signers.map(([label, person]) => <div key={label} className="min-w-0 space-y-1 border border-border p-2">
                  <p className="font-semibold">{label}</p>
                  {person?.role === "Draft registrant" && <p>Registered by {person.name} · {person.date}</p>}
                  <p className="flex items-baseline gap-1">Sign <span className="flex-1 border-b border-foreground" /></p>
                  <p className="flex items-baseline gap-1">Date <span className="flex-1 border-b border-foreground" /></p>
                </div>)}
              </div>}
              <p className="font-semibold">{settings.confidentialityNotice}</p>
              <p className="mt-1">{settings.complianceFooter}</p>
              <p className="mt-2 text-steel font-mono">
                Classification: {draft.snapshot.classification} · Printed: {new Date().toLocaleString("en-IN")}
              </p>
              <div className="no-print mt-4">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="rounded bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition shadow"
                >
                  Print / Save PDF
                </button>
              </div>
            </footer>
          </article>
        </div>
      </section>
    </div>
  );
}
