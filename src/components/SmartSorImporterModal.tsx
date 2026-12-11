import { createUuid } from "@/lib/id";
import { useEffect, useRef, useState } from "react";
import {
  STANDARD_SOR_TEMPLATES,
  type ParsedSorResult,
  type SorTemplate,
} from "@/lib/sor-parser";
import { parseSorText } from "@/lib/sor-extract";
import {
  FileSpreadsheet,
  Sparkles,
  Upload,
  CheckCircle2,
  Building2,
  Users,
  Calendar,
  Layers,
  ArrowRight,
  Shield,
  FileText,
  Check,
  X,
} from "lucide-react";
import { InlineCustomerModal } from "@/components/InlineCustomerModal";
import { SharedMasterSelect } from "@/components/SharedMasterSelect";
import { isSelectableMasterStatus } from "@/lib/shared-master-options";
import { extractRecordSourceDocument } from "@/lib/record-source-ocr";
import { PROJECT_INPUT_PARAMETERS } from "@/lib/project-inputs";
import { guidedConfigurationToDraft } from "@/lib/guided-requirement-bridge";
import { formatUnassignedSorSuggestion } from "@/lib/sor-extract";

type SorCustomerOption = { id: string; code: string; name: string; status?: string };

interface SmartSorImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSor: (sorData: ParsedSorResult, sourceFile?: File) => Promise<void> | void;
  hideEmbeddedWizard?: boolean;
  initialWizardConfiguration?: Record<string, unknown> | undefined;
  initialEnquiryTitle?: string | undefined;
  initialCustomerName?: string | undefined;
  initialCustomerId?: string | undefined;
  requireCanonicalCustomer?: boolean | undefined;
  lockCanonicalCustomer?: boolean | undefined;
  purpose?: "opportunity" | "inputs";
  /** The selected enquiry / opportunity / project whose editable draft sheet receives suggestions. */
  inputSourceLabel?: string | undefined;
  /** When supplied, opportunity imports must link to one of these canonical masters. */
  initialFile?: File | undefined;
  customers?: SorCustomerOption[] | undefined;
  onCreateCustomer?: ((values: { name: string; contact: string; email: string; operationId: string }) => Promise<SorCustomerOption>) | undefined;
}

export function SmartSorImporterModal({
  isOpen,
  onClose,
  onImportSor,
  hideEmbeddedWizard = false,
  initialWizardConfiguration,
  initialEnquiryTitle,
  initialCustomerName,
  initialCustomerId,
  requireCanonicalCustomer = false,
  lockCanonicalCustomer = false,
  purpose = "opportunity",
  inputSourceLabel,
  initialFile,
  customers,
  onCreateCustomer,
}: SmartSorImporterModalProps) {
  const [activeTab, setActiveTab] = useState<"templates" | "paste" | "upload" | "guided">("paste");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [rawText, setRawText] = useState("");
  const [parsed, setParsed] = useState<ParsedSorResult>(() => {
    const draft = initialWizardConfiguration ? guidedConfigurationToDraft(initialWizardConfiguration) : undefined;
    return { ...parseSorText(""), ...draft, projectTitle: initialEnquiryTitle || draft?.projectTitle || "", customerName: initialCustomerName || "" };
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [needsParsing, setNeedsParsing] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialCustomerId || "");
  const [createdCustomer, setCreatedCustomer] = useState<SorCustomerOption | null>(null);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [sourceFile, setSourceFile] = useState<File | undefined>();
  const [extractionStatus, setExtractionStatus] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [wizardBridgeId, setWizardBridgeId] = useState("");
  const initialFileProcessed = useRef<File | null>(null);
  const customerOptions = [...(customers || []), ...(createdCustomer ? [createdCustomer] : [])];
  const selectableCustomers = customerOptions.filter(customer => isSelectableMasterStatus(customer.status || ""));
  const customerSelectOptions = selectableCustomers.map(customer => ({ value: customer.id, label: `${customer.code} · ${customer.name}` }));
  const canonicalCustomerRequired = customers !== undefined && (purpose === "opportunity" || requireCanonicalCustomer);

  useEffect(() => {
    if (isOpen) setSelectedCustomerId(initialCustomerId || "");
  }, [isOpen, initialCustomerId]);

  useEffect(() => {
    if (!isOpen || purpose !== "inputs" || hideEmbeddedWizard) return;
    const bridgeId = createUuid();
    setWizardBridgeId(bridgeId);
    const receiveWizardDraft = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const message = event.data as { type?: unknown; bridgeId?: unknown; wizardConfiguration?: unknown } | null;
      if (message?.bridgeId !== bridgeId) return;
      if (message?.type !== "SSM_GUIDED_REQUIREMENT_DRAFT" || !message.wizardConfiguration || typeof message.wizardConfiguration !== "object") return;
      const state = message.wizardConfiguration as Record<string, unknown>;
      const draft = guidedConfigurationToDraft(state);
      setParsed(previous => ({
        ...previous,
        projectTitle: previous.projectTitle || draft.projectTitle,
        scopeSummary: draft.scopeSummary,
        parameterValues: draft.parameterValues,
        parameterSources: draft.parameterSources,
        unassignedSuggestions: draft.unassignedSuggestions,
        rawSnippet: draft.rawSnippet,
      }));
      setRawText("Auto-guided requirement wizard draft — review all suggested values with the customer before approval.");
      setSourceFile(undefined);
      setSelectedTemplateId("");
      setNeedsParsing(false);
      setError("");
      setExtractionStatus(`${Object.keys(draft.parameterValues).length} mapped and ${draft.unassignedSuggestions.length} unmapped draft suggestions received. Map or explicitly ignore each unmatched item.`);
      setActiveTab("paste");
      (event.source as WindowProxy | null)?.postMessage({
        type: "SSM_GUIDED_REQUIREMENT_DRAFT_RECEIVED",
        bridgeId,
      }, event.origin);
    };
    window.addEventListener("message", receiveWizardDraft);
    return () => window.removeEventListener("message", receiveWizardDraft);
  }, [isOpen, purpose, hideEmbeddedWizard]);

  useEffect(() => {
    if (!isOpen || !initialFile || initialFileProcessed.current === initialFile) return;
    initialFileProcessed.current = initialFile;
    setActiveTab("upload");
    setError("");
    setExtractionStatus("");
    setExtracting(true);
    setSourceFile(initialFile);
    void (async () => {
      try {
        const extraction = await extractRecordSourceDocument(initialFile, setExtractionStatus);
        if (!extraction.text.trim()) throw new Error("No readable text was found. Try a clearer scan or enter the requirements manually.");
        const parsedFile = parseSorText(extraction.text, "sor_file", extraction.confidenceByLine);
        const fallbackTitle = initialFile.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\bSOR\b/gi, "").replace(/\s+/g, " ").trim();
        const result = { ...parsedFile, projectTitle: parsedFile.projectTitle || fallbackTitle, rawSnippet: extraction.text.slice(0, 30000) };
        setRawText(extraction.text);
        setParsed(result);
        const matches = selectableCustomers.filter(customer => customer.code.trim().toLocaleLowerCase() === result.customerCode.trim().toLocaleLowerCase());
        if (!(purpose === "inputs" && lockCanonicalCustomer)) setSelectedCustomerId(matches.length === 1 ? matches[0]!.id : "");
        setNeedsParsing(false);
        setSelectedTemplateId("");
        const count = Object.keys(result.parameterValues).length;
        const unassignedCount = result.unassignedSuggestions?.length ?? 0;
        const method = extraction.mode === "ocr" ? "On-device OCR" : extraction.mode === "mixed" ? "PDF text + on-device OCR" : "Local text extraction";
        const confidence = extraction.averageOcrConfidence === undefined ? "" : ` · average OCR confidence ${Math.round(extraction.averageOcrConfidence)}%`;
        const pageLimit = extraction.totalPages !== undefined && extraction.pages < extraction.totalPages ? ` · first ${extraction.pages} of ${extraction.totalPages} pages only` : "";
        setExtractionStatus(`${method}${confidence}${pageLimit}: ${count} mapped parameter${count === 1 ? "" : "s"}${unassignedCount ? `, ${unassignedCount} unassigned` : ""}. Check every value and source before importing.`);
      } catch (cause) {
        setSourceFile(undefined);
        setError(cause instanceof Error ? cause.message : "The source file could not be read.");
      } finally {
        setExtracting(false);
      }
    })();
  }, [isOpen, initialFile]);

  const exactCustomerId = (code: string) => {
    const matches = selectableCustomers.filter(customer => customer.code.trim().toLocaleLowerCase() === code.trim().toLocaleLowerCase());
    return matches.length === 1 ? matches[0]!.id : "";
  };

  if (!isOpen) return null;

  const handleSelectTemplate = (template: SorTemplate) => {
    setSelectedTemplateId(template.id);
    setParsed({ ...template.parsed });
    if (!(purpose === "inputs" && lockCanonicalCustomer)) setSelectedCustomerId(exactCustomerId(template.parsed.customerCode));
    setRawText(template.content);
    setNeedsParsing(false);
    setError("");
  };

  const handleParseCustomText = () => {
    if (!rawText.trim()) return;
    const result = parseSorText(rawText);
    setParsed(result);
    if (!(purpose === "inputs" && lockCanonicalCustomer)) setSelectedCustomerId(exactCustomerId(result.customerCode));
    setSelectedTemplateId("");
    setNeedsParsing(false);
    setError("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setExtractionStatus("");
    setExtracting(true);
    setSourceFile(file);
    try {
      const extraction = await extractRecordSourceDocument(file, setExtractionStatus);
      const content = extraction.text;
      if (!content.trim()) throw new Error("No readable text was found. Try a clearer scan or enter the requirements manually.");
      const parsedFile = parseSorText(content, "sor_file", extraction.confidenceByLine);
      const fallbackTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\bSOR\b/gi, "").replace(/\s+/g, " ").trim();
      const result = {
        ...parsedFile,
        projectTitle: parsedFile.projectTitle || fallbackTitle,
        rawSnippet: content.slice(0, 30000),
      };
      setRawText(content);
      setParsed(result);
      if (!(purpose === "inputs" && lockCanonicalCustomer)) setSelectedCustomerId(exactCustomerId(result.customerCode));
      setNeedsParsing(false);
      setSelectedTemplateId("");
      const count = Object.keys(result.parameterValues).length;
      const unassignedCount = result.unassignedSuggestions?.length ?? 0;
      const method = extraction.mode === "ocr" ? "On-device OCR" : extraction.mode === "mixed" ? "PDF text + on-device OCR" : "Local text extraction";
      const confidence = extraction.averageOcrConfidence === undefined ? "" : ` · average OCR confidence ${Math.round(extraction.averageOcrConfidence)}%`;
      const pageLimit = extraction.totalPages !== undefined && extraction.pages < extraction.totalPages ? ` · first ${extraction.pages} of ${extraction.totalPages} pages only` : "";
      setExtractionStatus(`${method}${confidence}${pageLimit}: ${count} mapped parameter${count === 1 ? "" : "s"}${unassignedCount ? `, ${unassignedCount} unassigned` : ""}. Check every value and source before importing.`);
    } catch (cause) {
      setSourceFile(undefined);
      setError(cause instanceof Error ? cause.message : "The source file could not be read.");
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  };

  const toggleDept = (code: string) => {
    setParsed((prev) => {
      const exists = prev.feasibilityDepartments.includes(code);
      const nextDepts = exists
        ? prev.feasibilityDepartments.filter((d) => d !== code)
        : [...prev.feasibilityDepartments, code];
      return { ...prev, feasibilityDepartments: nextDepts };
    });
  };

  const handleSelectAllDepts = () => {
    setParsed((prev) => ({
      ...prev,
      feasibilityDepartments: ["EHW", "FW", "SW", "MECH", "PUR", "QA", "EMF", "MMF"],
    }));
  };

  const handleDeselectAllDepts = () => {
    setParsed((prev) => ({
      ...prev,
      feasibilityDepartments: [],
    }));
  };

  const handleApply = async () => {
    if (isSubmitting || needsParsing) return;
    if (purpose === "opportunity" && parsed.feasibilityDepartments.length === 0) {
      setError("Select at least one department for feasibility review before creating the opportunity.");
      return;
    }
    const selectedCustomer = canonicalCustomerRequired
      ? selectableCustomers.find(customer => customer.id === selectedCustomerId)
      : undefined;
    if (canonicalCustomerRequired && !selectedCustomer) {
      setError(purpose === "opportunity"
        ? "Choose a Customer from the shared master before creating this Opportunity."
        : "Link this client source to a Customer from the shared master before importing requirements.");
      return;
    }
    setIsSubmitting(true);
    setError("");
    try {
      await onImportSor(selectedCustomer ? {
        ...parsed,
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        customerCode: selectedCustomer.code,
        sourceCustomerName: parsed.customerName,
      } : parsed, sourceFile);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed. Your input is preserved; retry when available.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xl border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Sparkles className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-foreground">
                  Smart SOR Importer (Statement of Requirements)
                </h3>
                <span className="rounded bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                  Automotive &amp; IoT Spec Sheet
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {purpose === "inputs"
                  ? inputSourceLabel
                    ? `Add reviewed requirement suggestions to the shared draft for ${inputSourceLabel}. Existing agreed values and approvals stay unchanged.`
                    : "Select a real enquiry or opportunity and open its shared draft before importing requirements."
                  : "Parse customer requirements sheets to generate a pre-filled Opportunity and dispatch Feasibility to technical departments."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground shadow-sm transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <X className="size-4" />
            <span className="sr-only">Close</span>
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="border-b border-border bg-muted/40 px-6 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg bg-muted p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("templates")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                  activeTab === "templates"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileSpreadsheet className="size-3.5" />
                Sample Templates
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("paste")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                  activeTab === "paste"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="size-3.5" />
                Paste SOR Text
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("upload")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${
                  activeTab === "upload"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Upload className="size-3.5" />
                Upload Document File
              </button>
              {purpose === "inputs" && !hideEmbeddedWizard && (
                <button
                  type="button"
                  onClick={() => setActiveTab("guided")}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1 font-semibold transition ${activeTab === "guided" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <Layers className="size-3.5" /> Guided Requirements
                </button>
              )}
            </div>

            <span className="text-[11px] text-muted-foreground">
              {Object.keys(parsed.parameterValues).length} smart parameters extracted
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {/* Top Selection Mode Area */}
          {activeTab === "guided" && purpose === "inputs" && !hideEmbeddedWizard && (
            <div className="space-y-2">
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-foreground">
                Wizard output is a draft suggestion. Review it with the customer; nothing is approved or locked by importing it.
              </div>
              {wizardBridgeId && (
                <iframe
                  title="Auto-guided device requirements wizard"
                  src={`/auto-guided-requirement-wizard.html?bridge=${encodeURIComponent(wizardBridgeId)}`}
                  className="h-[62vh] min-h-[420px] w-full rounded-md border border-border bg-background"
                />
              )}
            </div>
          )}

          {activeTab === "templates" && (
            <div className="space-y-2.5">
              <label className="text-xs font-bold text-foreground">
                Select sample data for testing (not a customer-approved specification):
              </label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {STANDARD_SOR_TEMPLATES.map((tmpl) => (
                  <button
                    key={tmpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tmpl)}
                    className={`flex flex-col items-start rounded-lg border p-3 text-left transition ${
                      selectedTemplateId === tmpl.id
                        ? "border-primary bg-primary/5 ring-1 ring-primary shadow-xs"
                        : "border-border bg-card hover:bg-secondary/50"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[9px] font-bold text-foreground">
                        {tmpl.badge}
                      </span>
                      {selectedTemplateId === tmpl.id && (
                        <CheckCircle2 className="size-4 text-primary" />
                      )}
                    </div>
                    <h4 className="mt-2 text-xs font-bold text-foreground line-clamp-1">{tmpl.name}</h4>
                    <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">{tmpl.description}</p>
                    <span className="mt-2 text-[10px] font-mono text-primary font-semibold">{tmpl.oem}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === "paste" && (
            <div className="space-y-2">
              <label className="flex items-center justify-between text-xs font-bold text-foreground">
                <span>Paste Customer Requirements Specification / RFQ Text:</span>
                <button
                  type="button"
                  onClick={handleParseCustomText}
                  className="rounded bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground shadow-xs hover:opacity-90"
                >
                  ⚡ Parse &amp; Extract Parameters
                </button>
              </label>
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => { setRawText(e.target.value); setNeedsParsing(true); setSelectedTemplateId(""); }}
                placeholder="Paste client SOR text with voltage, IP rating, CAN lines, temperature, cellular modem, and volume..."
                className="w-full rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground focus:ring-1 focus:ring-primary"
              />
            </div>
          )}

          {activeTab === "upload" && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border p-6 text-center">
              <Upload className="size-8 text-muted-foreground" />
              <h4 className="mt-2 text-xs font-bold text-foreground">Upload SOR Specification File</h4>
              <p className="mt-1 text-[11px] text-muted-foreground">
                PDF, common images, TXT, CSV, JSON, DOCX and XLSX. Text is extracted in this browser; scanned files use local OCR. Verify every suggestion.
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">OCR stays on this device while you review. Import shares the reviewed values and source trace with the access-controlled Opportunity / Project Requirements record.</p>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90">
                <Upload className="size-3.5" />
                Browse File
                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,.txt,.csv,.tsv,.json,.docx,.xlsx,.xlsm,.doc,.xls" onChange={(event) => void handleFileUpload(event)} className="hidden" />
              </label>
              {sourceFile && <p className="mt-2 text-[11px] text-foreground">Selected source: {sourceFile.name} · {(sourceFile.size / 1024).toFixed(0)} KB</p>}
              {extractionStatus && <p role="status" className="mt-2 text-[11px] text-primary">{extracting ? extractionStatus : `Local extraction complete. ${extractionStatus}`}</p>}
              {extracting && <p className="mt-1 text-[11px] text-muted-foreground">OCR may take a while on scanned PDFs; nothing is saved until you import.</p>}
            </div>
          )}

          {/* Extracted Opportunity Details */}
          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Extracted Opportunity &amp; Feasibility Dispatch
                </h4>
              </div>
              <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
                Pre-filled from SOR
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-bold text-muted-foreground">Project Title</label>
                <input
                  type="text"
                  value={parsed.projectTitle}
                  onChange={(e) => setParsed({ ...parsed, projectTitle: e.target.value })}
                  className="mt-1 w-full rounded-md border border-input bg-background p-2 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary"
                />
              </div>

              {canonicalCustomerRequired ? (
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-muted-foreground">Customer / OEM from SOR</label>
                  <input aria-label="Customer from SOR" type="text" value={parsed.customerName} readOnly className="w-full rounded-md border border-input bg-muted/40 p-2 text-xs font-semibold text-foreground" />
                  <SharedMasterSelect label="Link canonical Customer" options={customerSelectOptions} value={selectedCustomerId} required disabled={lockCanonicalCustomer} onChange={setSelectedCustomerId} />
                  <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                    <span>{purpose === "opportunity" ? "Opportunity and later Project will use this saved Customer ID." : "The selected Customer ID will be saved on the source record before suggestions are imported."}</span>
                    {onCreateCustomer && <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setAddingCustomer(true)}>Add Customer</button>}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="text-[11px] font-bold text-muted-foreground">Customer / OEM</label>
                  <input
                    type="text"
                    value={parsed.customerName}
                    onChange={(e) => setParsed({ ...parsed, customerName: e.target.value })}
                    className="mt-1 w-full rounded-md border border-input bg-background p-2 text-xs font-semibold text-foreground focus:ring-1 focus:ring-primary"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-muted-foreground">SPOC &amp; Contact Email</label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={parsed.spocName}
                    onChange={(e) => setParsed({ ...parsed, spocName: e.target.value })}
                    placeholder="SPOC Name"
                    className="w-full rounded-md border border-input bg-background p-2 text-xs text-foreground"
                  />
                  <input
                    type="email"
                    value={parsed.spocEmail}
                    onChange={(e) => setParsed({ ...parsed, spocEmail: e.target.value })}
                    placeholder="Email"
                    className="w-full rounded-md border border-input bg-background p-2 text-xs text-foreground"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-muted-foreground">Customer-stated scope clue · unconfirmed</label>
                  <select
                    value={parsed.projectTrack}
                    onChange={(e) => {
                      const nextTrack = e.target.value as ParsedSorResult["projectTrack"];
                      setParsed({
                        ...parsed,
                        projectTrack: nextTrack,
                        feasibilityDepartments: ["EHW", "FW", "SW", "MECH", "PUR", "QA", "EMF", "MMF"],
                      });
                    }}
                    className="mt-1 w-full rounded-md border border-input bg-background p-2 text-xs font-medium text-foreground"
                  >
                    <option value="turnkey">HW, FW and SW may be needed</option>
                    <option value="software">Software may be needed</option>
                    <option value="firmware">Firmware / embedded device may be needed</option>
                    <option value="ready_made">Existing catalog product may fit</option>
                  </select>
                </div>
                <div>
                <label className="text-[11px] font-bold text-muted-foreground">Quantity / volume (include period)</label>
                  <input
                    type="text"
                    value={parsed.targetVolume}
                    onChange={(e) => setParsed({ ...parsed, targetVolume: e.target.value })}
                    className="mt-1 w-full rounded-md border border-input bg-background p-2 text-xs font-medium text-foreground"
                  />
                </div>
              </div>
            </div>

            {/* Feasibility Department Selection (Default all 8 selected) */}
            <div className="space-y-2 rounded-lg border border-border bg-background p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground">
                  Select Feasibility Review Departments ({parsed.feasibilityDepartments.length} selected):
                </span>
                <div className="flex gap-2 text-[10px]">
                  <button
                    type="button"
                    onClick={handleSelectAllDepts}
                    className="text-primary hover:underline font-semibold"
                  >
                    Select All (8)
                  </button>
                  <span className="text-muted-foreground">·</span>
                  <button
                    type="button"
                    onClick={handleDeselectAllDepts}
                    className="text-muted-foreground hover:underline"
                  >
                    Minimal (Commercial)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { code: "EHW", name: "Embedded Hardware", icon: "⚡" },
                  { code: "FW", name: "Embedded Firmware", icon: "💾" },
                  { code: "SW", name: "Cloud & Software", icon: "🌐" },
                  { code: "MECH", name: "Mechanical & Thermal", icon: "📐" },
                  { code: "PUR", name: "Procurement & Sourcing", icon: "📦" },
                  { code: "QA", name: "Quality Assurance & Test", icon: "🛡️" },
                  { code: "EMF", name: "Electronics Mfg (SMT)", icon: "🏭" },
                  { code: "MMF", name: "Mechanical Assembly", icon: "🔧" },
                ].map((dept) => {
                  const isChecked = parsed.feasibilityDepartments.includes(dept.code);
                  return (
                    <label
                      key={dept.code}
                      className={`flex cursor-pointer items-center gap-2 rounded-md border p-2 text-xs transition ${
                        isChecked
                          ? "border-primary bg-primary/10 text-foreground font-semibold"
                          : "border-border bg-card text-muted-foreground hover:bg-secondary/40"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleDept(dept.code)}
                        className="rounded border-border text-primary focus:ring-primary"
                      />
                      <span>{dept.icon}</span>
                      <div className="min-w-0">
                        <span className="block font-bold">{dept.code}</span>
                        <span className="block truncate text-[10px] text-muted-foreground">{dept.name}</span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Smart Technical Parameters Extracted */}
            <div className="space-y-2">
              <h5 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Extracted Smart Input Parameters (Feeds Project Analysis &amp; Downstream Documents):
              </h5>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 text-xs">
                {Object.entries(parsed.parameterValues).map(([key, val]) => {
                  const trace = parsed.parameterSources?.[key];
                  return (
                    <div key={key} className="rounded-md border border-border/70 bg-card p-2">
                      <span className="text-[10px] font-mono text-muted-foreground capitalize block truncate">
                        {key.replace(/_/g, " ")}
                      </span>
                      <span className="font-semibold text-foreground text-[11px] line-clamp-1" title={val}>
                        {val}
                      </span>
                      {trace && (
                        <span className="mt-0.5 block text-[9px] text-muted-foreground truncate">
                          Source: {trace.label}
                          {trace.page ? ` · p.${trace.page}` : ""}
                          {trace.line ? ` · L${trace.line}` : ""}
                          {trace.confidence !== undefined ? ` · OCR ${Math.round(trace.confidence)}%` : ""}
                        </span>
                      )}
                      {trace?.confidence !== undefined && trace.confidence < 70 && <span className="mt-1 inline-flex rounded-sm border border-amber-500/50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300">Low OCR confidence · verify</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {parsed.unassignedSuggestions && parsed.unassignedSuggestions.length > 0 && (
              <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3">
                <h5 className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                  Unassigned &amp; Conflicting Suggestions ({parsed.unassignedSuggestions.length}) — Map Manually or Ignore
                </h5>
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {parsed.unassignedSuggestions.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-background p-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">{item.label}</span>
                          {item.conflict && (
                            <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[9px] font-bold text-destructive">
                              Conflict
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground">
                            {item.page ? `p.${item.page} · ` : ""}L{item.line}
                            {item.confidence !== undefined ? ` · OCR ${Math.round(item.confidence)}%` : ""}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground" title={item.value}>{item.value}</p>
                      </div>
                      <select
                        aria-label={`Map ${item.label}`}
                        defaultValue=""
                        onChange={(e) => {
                          const targetId = e.target.value;
                          if (!targetId) return;
                          const mappedValue = formatUnassignedSorSuggestion(item);
                          setParsed((prev) => ({
                            ...prev,
                            parameterValues: {
                              ...prev.parameterValues,
                              [targetId]: prev.parameterValues[targetId]
                                ? `${prev.parameterValues[targetId]}; ${mappedValue}`
                                : mappedValue,
                            },
                            parameterSources: {
                              ...(prev.parameterSources ?? {}),
                              [targetId]: {
                                label: item.label,
                                line: item.line,
                                ...(item.page !== undefined ? { page: item.page } : {}),
                                ...(item.confidence !== undefined ? { confidence: item.confidence } : {}),
                                sourceType: item.confidence !== undefined ? "ocr" : prev.rawSnippet?.includes("Auto-guided requirements wizard") ? "wizard" : "sor_file",
                              },
                            },
                            unassignedSuggestions: (prev.unassignedSuggestions ?? []).filter((u) => u.id !== item.id),
                          }));
                        }}
                        className="rounded border border-input bg-background px-2 py-1 text-[11px]"
                      >
                        <option value="">Map to parameter…</option>
                        {PROJECT_INPUT_PARAMETERS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label={`Ignore ${item.label}`}
                        onClick={() => {
                          setParsed((prev) => ({
                            ...prev,
                            unassignedSuggestions: (prev.unassignedSuggestions ?? []).filter((u) => u.id !== item.id),
                          }));
                          setExtractionStatus(`Ignored “${item.label}” by reviewer. Remaining unmatched suggestions must still be mapped or explicitly ignored.`);
                        }}
                        className="rounded border border-border px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-secondary"
                      >
                        Ignore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-border px-6 py-3.5 bg-muted/20">
          <p className="text-xs text-muted-foreground">
            {purpose === "inputs" ? "Adds source inputs only. Agreed values and approvals stay unchanged." : "Review extracted values before saving. Missing facts remain blank."}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={isSubmitting || extracting || needsParsing || (purpose === "inputs" ? !Object.keys(parsed.parameterValues).length || Boolean(parsed.unassignedSuggestions?.length) : !parsed.projectTitle.trim())}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs transition hover:opacity-90 disabled:opacity-50"
            >
              <Sparkles className="size-3.5" />
              {isSubmitting ? "Applying..." : purpose === "inputs" ? "Apply source inputs" : "Create opportunity"}
            </button>
          </div>
        </div>
        {error && <p role="alert" className="px-6 pb-3 text-xs text-destructive">{error}</p>}
      </div>
      {addingCustomer && onCreateCustomer && <InlineCustomerModal onClose={() => setAddingCustomer(false)} onSave={async values => {
        const saved = await onCreateCustomer(values);
        setCreatedCustomer(saved);
        setSelectedCustomerId(saved.id);
        setAddingCustomer(false);
      }} />}
    </div>
  );
}
