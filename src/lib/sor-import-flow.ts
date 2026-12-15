import { createUuid } from "@/lib/id";
import { nominalVoltageMasterId, sorNominalVoltageConflict, type ParsedSorResult } from "./sor-parser";
import type { InputSheet } from "./project-inputs";
import type { SharedJson } from "./shared-test.schema";

export type SorImportRun = {
  signature: string;
  recordRequest: string;
  approvalRequests: Record<string, string>;
  recordId?: string;
  sourceDocumentRequestId?: string;
  dispatchRequestId?: string;
};
type Ports = {
  createRecord: (payload: Record<string, SharedJson>, requestId: string) => Promise<{ id?: string }>;
  attachOriginal?: (sourceId: string, requestId: string) => Promise<string>;
  createSheet: (sourceId: string) => Promise<InputSheet>;
  addNominalVoltage?: (sheet: InputSheet) => Promise<InputSheet>;
  addMasterParameter?: (sheet: InputSheet, entry: SorMasterParameter) => Promise<InputSheet>;
  saveInput: (payload: Record<string, string | number | boolean | null>) => Promise<InputSheet>;
  requestReview?: (recordId: string, departmentId: string, requestId: string) => Promise<unknown>;
  dispatchFeasibility?: (recordId: string, requestId: string) => Promise<unknown>;
};

export type SorMasterParameter = {
  id: string;
  name: string;
  trigger: string;
  unit: string;
  std: string;
  val: string;
  depts: string[];
};

/** Resumable steps using canonical server IDs. Partial completion is reported, never disguised as an atomic save. */
export async function importSharedSor(
  data: ParsedSorResult,
  run: SorImportRun,
  salesDepartmentId: string,
  departmentIds: Record<string, string>,
  parameterIds: ReadonlySet<string>,
  ports: Ports,
  sourceFileName?: string,
  masterParameters: readonly SorMasterParameter[] = [],
): Promise<string> {
  const voltageConflict = sorNominalVoltageConflict(data.parameterValues);
  if (voltageConflict) throw new Error(voltageConflict);
  if (!data.projectTitle.trim()) throw new Error("Enter an opportunity title.");
  if (!data.customerId) throw new Error("Choose a canonical Customer before importing this Opportunity.");
  if (!salesDepartmentId) throw new Error("Sales department is unavailable.");
  if (!data.feasibilityDepartments.length || data.feasibilityDepartments.some(code => !departmentIds[code])) throw new Error("Select valid review departments.");
  if (JSON.stringify(data) !== run.signature) throw new Error("This import has already started with different values. Restore those values to resume, or close and start a separate import.");
  try {
    const masterById = new Map(masterParameters.map((entry) => [entry.id, entry]));
    const reference = `HLPL-GEN-SAL-OPP-${run.recordRequest.replace(/-/g, "").toUpperCase()}-01`;
    const created = await ports.createRecord({
      department_id: salesDepartmentId, project_id: null, record_type: "Opportunity", reference,
      title: data.projectTitle, notes: data.scopeSummary,
      fields: { revision: "01", customerId: data.customerId, customer_id: data.customerId,
        customer: data.customerName, customerName: data.customerName, customerCode: data.customerCode,
        sourceCustomerName: data.sourceCustomerName || data.customerName,
        contactPerson: data.spocName, email: data.spocEmail, quantity: data.targetVolume,
        targetDate: data.targetClosureDate, suggestedProjectTrack: data.projectTrack,
        requiredDepartments: data.feasibilityDepartments.join(","), sourceText: data.rawSnippet || "" },
    }, run.recordRequest);
    if (!created.id) throw new Error("No canonical opportunity ID was returned.");
    run.recordId = created.id;
    const verifiedOriginal = ports.attachOriginal
      ? await ports.attachOriginal(created.id, run.sourceDocumentRequestId ||= createUuid())
      : "";
    let sheet = await ports.createSheet(created.id);
    for (const [key, input] of Object.entries(data.parameterValues)) {
      if (!input.trim()) continue;
      const voltage = key === "system_voltage" || key === nominalVoltageMasterId;
      if (key === "system_voltage" && ports.addNominalVoltage && data.parameterValues[nominalVoltageMasterId]?.trim()) continue;
      const masterId = /^INT-\d{4}$/.test(key) ? key : voltage ? nominalVoltageMasterId : "";
      const master = masterById.get(masterId);
      let id = key;
      if (voltage && ports.addNominalVoltage) {
        const findMaster = () => sheet.custom_parameters.find(parameter => parameter.label.startsWith(`${nominalVoltageMasterId} · `));
        const legacy = sheet.parameter_values["system_voltage"];
        if (!findMaster() && (legacy?.input?.trim() || legacy?.finalValue?.trim())) {
          if (legacy.input === input) continue;
          throw new Error("Existing system_voltage requires review; it was preserved.");
        }
        if (!findMaster()) sheet = await ports.addNominalVoltage(sheet);
        const saved = findMaster();
        if (!saved) throw new Error(`Could not confirm ${nominalVoltageMasterId} in the shared sheet.`);
        id = saved.id;
      } else if (master) {
        const findMaster = () => sheet.custom_parameters.find(parameter => parameter.label.startsWith(`${master.id} · `));
        if (!findMaster() && ports.addMasterParameter) sheet = await ports.addMasterParameter(sheet, master);
        const saved = findMaster();
        if (!saved) throw new Error(`Could not add selected master requirement ${master.id} to the shared sheet.`);
        id = saved.id;
      } else if (!parameterIds.has(id)) continue;
      const existing = sheet.parameter_values[id];
      if (existing?.input === input) continue;
      if (sheet.status !== "Draft" || existing?.input?.trim() || existing?.finalValue?.trim()) throw new Error(`Existing ${id} requires review; it was preserved.`);
      const trace = data.parameterSources?.[key];
      const source = [
        reference,
        master ? master.id : voltage && ports.addNominalVoltage ? nominalVoltageMasterId : "",
        sourceFileName ?? "",
        trace?.sourceType === "ocr" ? "Local OCR" : trace?.sourceType === "sor_file" ? "Source file" : "SOR import",
        trace?.label ? `label: ${trace.label}` : "",
        trace?.page ? `page ${trace.page}` : "",
        trace?.line ? `line ${trace.line}` : "",
        trace?.confidence !== undefined ? `OCR confidence ${Math.round(trace.confidence)}%` : "",
      ].filter(Boolean).join(" · ").slice(0, 1500);
      sheet = await ports.saveInput({ sheetId: sheet.id, expectedVersion: sheet.version, parameterId: id,
        input, source: [verifiedOriginal, source].filter(Boolean).join(" · "), finalValue: "", required: existing?.required !== false,
        exclusionReason: existing?.exclusionReason || "" });
    }
    if (ports.dispatchFeasibility) {
      await ports.dispatchFeasibility(created.id, run.dispatchRequestId ||= createUuid());
    } else if (ports.requestReview) {
      for (const code of new Set(data.feasibilityDepartments)) {
        const requestId = run.approvalRequests[code] ||= createUuid();
        await ports.requestReview(created.id, departmentIds[code]!, requestId);
      }
    }
    return created.id;
  } catch (e) {
    throw new Error(`${run.recordId ? "Opportunity is saved; its original, inputs or feasibility dispatch may still be incomplete. Retry this unchanged import to resume. " : "Import was not confirmed; retry with the same values. "}${e instanceof Error ? e.message : "Save failed."}`);
  }
}
