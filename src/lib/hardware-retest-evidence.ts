import type { AnalysisRecord } from "./project-analysis-data";
import type { InputSheet } from "./project-inputs";
import { engineeringOriginalTypes, type EngineeringOriginal } from "./engineering-originals";
import { engineeringValueKey } from "./engineering-value";

const evidenceTypes = new Set(["test run", "unit test record", "unit retest", "test evidence", "test report", "inspection", "eol test report", "dvp", "dvp&r"]);
const allowedResults = new Set(["PASS", "FAIL", "BLOCKED", "NT", "NA"]);
const approvedStatuses = new Set(["approved", "released", "frozen"]);

function recordedUnitMeasurementCells(raw: string | undefined) {
  return (raw ?? "").split(/;|\r?\n/).filter(line=>line.trim()).map(line=>line.split("|").map(value=>value.trim()));
}

function hasRecordedUnitFailure(fields: Record<string,unknown>) {
  const raw = fields["unitMeasurementRows"];
  return typeof raw === "string" && recordedUnitMeasurementCells(raw).some(row=>row[4]?.toUpperCase() === "FAIL");
}

export const dispatchRestorationSection = "Reviewed shipping restoration checklist";
export const dispatchRestorationColumns = ["Control", "Item", "Initial state", "Test state", "Required shipping state", "Observed shipping state", "Result", "Evidence reference"] as const;
export const dispatchRestorationControls = ["DEBUG JUMPER", "TEMPORARY OVERRIDE", "PRODUCTION FIRMWARE", "FINAL INSPECTION"] as const;

export function parseDispatchRestorationRows(input: string): string[][] | undefined {
  const value = input.trim();
  if (!value) return [];
  if (!value.startsWith("[")) return value.split(/;|\r?\n/).map(line => line.split("|"));
  try {
    const rows: unknown = JSON.parse(value);
    if (Array.isArray(rows) && rows.every(row => Array.isArray(row) && row.length === dispatchRestorationColumns.length &&
      row.every(cell => typeof cell === "string"))) return rows;
  } catch {
    return undefined;
  }
  return undefined;
}

export function isApprovedPassingUnitTest(record: { type: string; status: string; fields: Record<string, unknown> }) {
  const { revision, serialNumber, pcbSerialNumber, result, testResult } = record.fields;
  return evidenceTypes.has(record.type.trim().toLowerCase()) && approvedStatuses.has(record.status.trim().toLowerCase()) &&
    [revision, serialNumber, pcbSerialNumber].every(value => typeof value === "string" && value.trim()) &&
    String(result || testResult || "").trim().toUpperCase() === "PASS" && !hasRecordedUnitFailure(record.fields);
}

function reviewDispatchRestoration(dispatch: AnalysisRecord, citation: string) {
  const values = parseDispatchRestorationRows(dispatch.fields["dispatchRestorationRows"] ?? "");
  const rows: string[][] = [];
  const controls = new Map<string, boolean>();
  const items = new Set<string>();
  const block = (reason: string) => ({
    title: dispatchRestorationSection,
    rows: [[dispatchRestorationSection, `BLOCKED — ${reason}`, `${citation} · Owner QA / EMF · Release review pending`]],
    missingFields: [`${dispatch.reference} · ${reason}`],
  });
  if (!values?.length) return block("Record the itemized shipping restoration checks");
  for (const [index, row] of values.entries()) {
    const cells = row.map(cell => cell.trim());
    const [control, item, initial, underTest, requiredState, observed, result, reference] = cells;
    if (cells.length !== dispatchRestorationColumns.length || !control || !dispatchRestorationControls.some(value => value === control) || !item ||
      !reference || /^(?:TBD|pending|none|unknown|N\/A)$/i.test(reference)) return block(`Check the control, item and evidence on restoration row ${index + 1}`);
    const key = `${control} · ${item.toUpperCase()}`;
    const canExclude = control === "DEBUG JUMPER" || control === "TEMPORARY OVERRIDE";
    const excluded = result === "NA";
    const repeated = controls.has(control) && (!canExclude || excluded || controls.get(control));
    if (items.has(key) || repeated) return block(`Resolve duplicate or conflicting checklist entries for ${control}`);
    if (excluded ? !canExclude || Boolean(initial || underTest || requiredState || observed)
      : result !== "VERIFIED" || ![initial, underTest, requiredState, observed].every(value => value && !/^(?:TBD|pending|unknown|N\/A)$/i.test(value)) ||
        requiredState?.toUpperCase() !== observed?.toUpperCase()) {
      return block(`Verify the required and observed shipping state for ${control} · ${item}`);
    }
    items.add(key);
    controls.set(control, excluded);
    rows.push([`${control} · ${item}`, cells.slice(2).map((value, i) => value && `${dispatchRestorationColumns[i + 2]}: ${value}`).filter(Boolean).join(" · "), citation, ...cells]);
  }
  const missing = dispatchRestorationControls.filter(control => !controls.has(control));
  if (missing.length) return block(`Check ${missing.join(", ")} before dispatch`);
  return { title: dispatchRestorationSection, rows, missingFields: [] };
}

export function buildHardwareRetestHistory(relatedRecords: readonly AnalysisRecord[], baseline?: Pick<InputSheet, "id" | "version">, selectedRecordId?: string) {
  const approved = relatedRecords.filter((record) =>
    approvedStatuses.has(record.status.trim().toLowerCase()) && Boolean(record.fields["revision"]?.trim()),
  );
  const evidence = approved.filter((record) => evidenceTypes.has(record.type.trim().toLowerCase()));
  const ncrs = approved.filter((record) => record.type.trim().toLowerCase() === "ncr");
  const rows: string[][] = [];
  const missingFields: string[] = [];
  const verifiedFields = new Map<string, { value: string; source: string }[]>();
  const evidenceRuns = new Map<string, AnalysisRecord>();
  let restoration: ReturnType<typeof reviewDispatchRestoration> | undefined;
  const addressedFailures = new Set<string>();
  const supersededRetests = new Set<string>();
  const terminalRetestsBySerial = new Map<string, Set<string>>();
  const cite = (record: AnalysisRecord) => `${record.reference} · Rev ${record.fields["revision"]?.trim() || "not recorded"} · ${record.status} · Record ${record.id}`;
  const capture = (field: string, value: string, record: AnalysisRecord) => {
    const entries = verifiedFields.get(field) ?? [];
    entries.push({ value, source: cite(record) });
    verifiedFields.set(field, entries);
  };
  const result = (record: AnalysisRecord | undefined) => {
    const value = (record?.fields["result"] || record?.fields["testResult"] || "").trim().toUpperCase();
    return allowedResults.has(value) ? value : undefined;
  };
  const captureRun = (run: AnalysisRecord) => {
    evidenceRuns.set(run.id, run);
    capture("testRunReference", run.reference, run);
    const outcome = result(run);
    if (outcome) capture("recordedResults", outcome, run);
    for (const field of ["serialNumber", "pcbSerialNumber", "operator", "testDate", "testEvidence", "rawTestLogs", "waveformEvidence"]) {
      const value = run.fields[field]?.trim();
      if (value) capture(field, value, run);
    }
  };
  const resolve = (value: string | undefined) => {
    if (!value?.trim()) return undefined;
    const matches = evidence.filter((record) => record.id === value.trim() || record.reference === value.trim());
    return matches.length === 1 ? matches[0] : undefined;
  };
  const isDispatch = (record: AnalysisRecord) => /^(dispatch sign-off|dispatch inspection)$/i.test(record.type.trim());
  const selectedRecord = relatedRecords.find(record => record.id === selectedRecordId);
  const selectedRun = selectedRecord && evidenceTypes.has(selectedRecord.type.trim().toLowerCase()) ? selectedRecord : undefined;
  const selectedDispatch = selectedRecord && isDispatch(selectedRecord) ? selectedRecord : undefined;
  const selectedSerial = (selectedRun ?? selectedDispatch)?.fields["serialNumber"]?.trim();
  const unitDispatch = approved.filter(record => isDispatch(record) && record.area?.toUpperCase() === "QA" &&
    (!selectedDispatch || selectedDispatch.id === record.id) &&
    (!(selectedRun || selectedDispatch) || Boolean(selectedSerial && record.fields["serialNumber"]?.trim() === selectedSerial)));
  const dispatchRecords = baseline ? unitDispatch.filter(record =>
    record.fields["requirementSheetId"] === baseline.id && record.fields["requirementVersion"] === String(baseline.version)) : [];
  const unitSerial = selectedSerial || (dispatchRecords.length === 1 ? dispatchRecords[0]?.fields["serialNumber"]?.trim() : undefined);
  if (selectedDispatch && !unitDispatch.length) {
    missingFields.push(`${selectedDispatch.reference} · confirm QA approval and unit serial`);
    rows.push([`Dispatch sign-off · ${selectedDispatch.reference}`, "BLOCKED — the selected sign-off is awaiting QA approval or an exact unit serial", `${cite(selectedDispatch)} · Owner QA · Release review pending`]);
  }
  if (selectedRun) {
    if (evidence.includes(selectedRun) && selectedSerial && result(selectedRun)) {
      captureRun(selectedRun);
      rows.push([`Selected unit test · ${selectedSerial}`, `${selectedRun.reference} · ${result(selectedRun)}`, cite(selectedRun)]);
    } else {
      missingFields.push(`${selectedRun.reference} · confirm reviewed unit serial and result`);
      rows.push([`Selected unit test · ${selectedRun.reference}`, "BLOCKED — reviewed unit serial and result required", `${cite(selectedRun)} · Owner QA · Release review pending`]);
    }
  }

  const retestSequence = (ncr: AnalysisRecord, original: AnalysisRecord | undefined, serial: string | undefined) => {
    const attempts = evidence.filter(run => {
      const link = run.fields["ncrReference"]?.trim();
      return run.id !== original?.id && (link === ncr.id || link === ncr.reference) &&
        (run.type.trim().toLowerCase() === "unit retest" || Boolean(run.fields["previousTestRun"]?.trim()));
    });
    const legacy = resolve(ncr.fields["retestRun"]);
    if (!original || result(original) !== "FAIL" || !serial) return { ordered: [], unresolved: attempts };
    if (!attempts.length) {
      const declaredLink = legacy && ["ncrReference","originalFailedRun","previousTestRun"].some(field => legacy.fields[field]?.trim());
      return { ordered:legacy && !declaredLink ? [legacy] : [], unresolved:legacy && declaredLink ? [legacy] : [] };
    }
    const byPrevious = new Map<string, AnalysisRecord[]>();
    for (const run of attempts) {
      const previous = resolve(run.fields["previousTestRun"]);
      if (run.id === original.id || resolve(run.fields["originalFailedRun"])?.id !== original.id ||
        run.fields["serialNumber"]?.trim() !== serial || !previous || !result(run)) continue;
      byPrevious.set(previous.id, [...(byPrevious.get(previous.id) ?? []), run]);
    }
    const seen = new Set([original.id]);
    const ordered: AnalysisRecord[] = [];
    let predecessor = original;
    for (;;) {
      const next = byPrevious.get(predecessor.id);
      if (next?.length !== 1 || seen.has(next[0]!.id)) break;
      predecessor = next[0]!;
      seen.add(predecessor.id);
      ordered.push(predecessor);
    }
    const unresolved = attempts.filter(run => !seen.has(run.id));
    if (legacy && (legacy.id === original.id || !seen.has(legacy.id)) && !unresolved.some(run => run.id === legacy.id)) unresolved.push(legacy);
    return { ordered, unresolved };
  };
  for (const ncr of ncrs) {
    const original = resolve(ncr.fields["originalFailedRun"]);
    const serial = original?.fields["serialNumber"]?.trim();
    if (unitSerial && serial && serial !== unitSerial) continue;
    const rootCause = ncr.fields["rootCause"]?.trim();
    rows.push([`NCR · ${ncr.reference}`, rootCause || "Root cause not recorded", cite(ncr)]);
    capture("ncrReference", ncr.reference, ncr);
    if (rootCause) capture("rootCause", rootCause, ncr);
    if (original && result(original) === "FAIL") {
      evidenceRuns.set(original.id, original);
      rows.push([`Original failed run · ${ncr.reference}`, `${original.reference} · FAIL`, cite(original)]);
      capture("originalFailedRun", `${original.reference} · FAIL`, original);
      if (serial && !selectedRun) capture("serialNumber", serial, original);
    } else {
      missingFields.push(`${ncr.reference} · approved original failed run`);
      rows.push([`Original failed run · ${ncr.reference}`, "BLOCKED — approved failed run not confirmed", cite(ncr)]);
    }
    const sequence = retestSequence(ncr, original, serial);
    for (const run of sequence.ordered) {
      if (serial && run.fields["serialNumber"]?.trim() === serial) evidenceRuns.set(run.id, run);
    }
    const retest = sequence.ordered.at(-1);
    const retestResult = result(retest);
    if (sequence.ordered.length > 1 || sequence.unresolved.length) {
      for (const [index, run] of sequence.ordered.entries()) {
        rows.push([`Retest attempt ${index + 1} · ${ncr.reference}`, `${run.reference} · ${result(run) ?? "Result unresolved"}`, cite(run)]);
      }
    }
    for (const run of sequence.unresolved) {
      rows.push([`Unresolved retest link · ${ncr.reference}`, `${run.reference} · ${result(run) ?? "Result unresolved"} · Confirm run sequence`, `${cite(run)} · Owner QA · Release review pending`]);
    }
    if (original && result(original) === "FAIL" && retest && original.id !== retest.id &&
      serial && serial === retest.fields["serialNumber"]?.trim() && retestResult && rootCause && !sequence.unresolved.length) {
      if (sequence.ordered.length === 1) rows.push([`Linked retest · ${ncr.reference}`, `${retest.reference} · ${retestResult}`, cite(retest)]);
      capture("retestRun", `${retest.reference} · ${retestResult}`, retest);
      if (retestResult === "PASS" && !hasRecordedUnitFailure(retest.fields)) {
        addressedFailures.add(original.id);
        const terminals = terminalRetestsBySerial.get(serial) ?? new Set<string>();
        terminals.add(retest.id);
        terminalRetestsBySerial.set(serial, terminals);
        for (const run of sequence.ordered.slice(0,-1)) {
          supersededRetests.add(run.id);
          if (result(run) === "FAIL" || hasRecordedUnitFailure(run.fields)) addressedFailures.add(run.id);
        }
      }
      if (retestResult !== "PASS" || hasRecordedUnitFailure(retest.fields)) missingFields.push(`${ncr.reference} · passing retest or reviewed disposition`);
    } else {
      missingFields.push(`${ncr.reference} · separately approved retest link`);
      rows.push([`Linked retest · ${ncr.reference}`, "BLOCKED — confirm run order, unit serial, result and NCR root cause", `${cite(ncr)} · Owner QA · Release review pending`]);
    }
  }
  if (dispatchRecords.length === 1) {
    const dispatch = dispatchRecords[0]!;
    const fields = dispatch.fields;
    const serial = fields["serialNumber"]?.trim();
    const finalRun = resolve(fields["finalTestRun"]);
    const unresolvedFailure = evidence.some(run => run.fields["serialNumber"]?.trim() === serial &&
      (result(run) === "FAIL" || hasRecordedUnitFailure(run.fields)) && !addressedFailures.has(run.id));
    const unreviewedFailures = relatedRecords.filter(run => serial && run.fields["serialNumber"]?.trim() === serial &&
      evidenceTypes.has(run.type.trim().toLowerCase()) && (result(run) === "FAIL" || hasRecordedUnitFailure(run.fields)) && !evidence.includes(run));
    for (const run of unreviewedFailures) {
      missingFields.push(`${run.reference} · QA review of recorded failure`);
      rows.push([`Unreviewed failure · ${serial}`, `${run.reference} · recorded FAIL, review pending`, `${cite(run)} · Owner QA · Release review pending`]);
    }
    const configuration = fields["shippingConfiguration"]?.trim();
    const removal = fields["overrideRemovalEvidence"]?.trim();
    const signOff = fields["approvalEvidence"]?.trim();
    restoration = reviewDispatchRestoration(dispatch, cite(dispatch));
    missingFields.push(...restoration.missingFields);
    const terminalRetests = serial ? terminalRetestsBySerial.get(serial) : undefined;
    const precedingRun = resolve(finalRun?.fields["previousTestRun"]);
    const followsTerminal = finalRun && (!terminalRetests || terminalRetests.has(finalRun.id) ||
      Boolean(precedingRun && terminalRetests.has(precedingRun.id)));
    const sameReleasedUnit = finalRun && isApprovedPassingUnitTest(finalRun) && finalRun.fields["serialNumber"]?.trim() === serial &&
      finalRun.fields["pcbSerialNumber"]?.trim() === fields["pcbSerialNumber"]?.trim() && finalRun.fields["revision"]?.trim() === fields["finalTestRunRevision"]?.trim();
    if (serial && sameReleasedUnit && !supersededRetests.has(finalRun.id) && !unresolvedFailure &&
      followsTerminal &&
      !missingFields.length && fields["restorationVerified"]?.trim().toLowerCase() === "yes" && configuration && removal && signOff) {
      capture("dispatchReference", dispatch.reference, dispatch);
      capture("shippingConfiguration", configuration, dispatch);
      capture("overrideRemovalEvidence", removal, dispatch);
      capture("approvalEvidence", signOff, dispatch);
      capture("disposition", "QA verified shipping restoration", dispatch);
      evidenceRuns.set(finalRun.id, finalRun);
      if (!selectedRun) {
        verifiedFields.delete("serialNumber");
        captureRun(finalRun);
      }
      rows.push([`Dispatch sign-off · ${serial}`, `${dispatch.reference} · Final test ${finalRun.reference} · PASS`, `${cite(dispatch)} · ${cite(finalRun)}`]);
    } else {
      missingFields.push(`${dispatch.reference} · verify restoration, same-unit passing test revision and sign-off evidence`);
      rows.push([`Dispatch sign-off · ${dispatch.reference}`, "BLOCKED — confirm the exact passing test revision, PCB serial and reviewed restoration evidence", `${cite(dispatch)} · Owner QA · Release review pending`]);
    }
  } else if (dispatchRecords.length > 1) {
    missingFields.push("Dispatch sign-off · multiple approved records require unit selection");
    rows.push(...dispatchRecords.map(dispatch => ["Dispatch sign-off candidate", dispatch.reference, cite(dispatch)]));
  } else if (unitDispatch.length) {
    missingFields.push("Dispatch sign-off · confirm current approved requirements baseline");
    rows.push(...unitDispatch.map(dispatch => ["Dispatch sign-off baseline", "BLOCKED — the reviewed dispatch record references a different requirements baseline", `${cite(dispatch)} · Owner QA · Release review pending`]));
  }
  return { title: "NCR evidence and retest history", rows, missingFields, verifiedFields, evidenceRuns: [...evidenceRuns.values()], restoration };
}

export function reviewUnitTestOriginals(runs: readonly AnalysisRecord[], originals: readonly EngineeringOriginal[]) {
  const missingFields: string[] = [];
  const rows = runs.map(run => {
    const revision = run.fields["revision"]?.trim();
    const label = `Unit evidence original · ${run.reference}`;
    const citation = `${run.reference} · Rev ${revision} · Record ${run.id}`;
    const attached = originals.filter(file => file.recordId === run.id && file.documentType === engineeringOriginalTypes.unitTest[0]);
    const exact = attached.filter(file => file.revision === revision);
    const file = exact.length === 1 ? exact[0] : undefined;
    if (file?.verified && /^[a-f0-9]{64}$/i.test(file.checksum)) {
      return [label, `${file.name} · Verified original`,
        `${citation} · File ${file.fileId} · Document ${file.documentId} · Rev ${file.revision} · SHA-256 ${file.checksum}`];
    }
    missingFields.push(label);
    const issue = exact.length > 1 ? "Resolve multiple evidence originals at the approved run revision"
      : file ? "Verify the stored bytes of the evidence original" : "Attach the evidence original at the approved run revision";
    const candidates = attached.map(candidate => `File ${candidate.fileId} · Rev ${candidate.revision}`).join(" | ");
    return [label, `BLOCKED — ${issue}`, [citation, candidates, "Owner EMF / QA · Release review pending"].filter(Boolean).join(" · ")];
  });
  return { title: "Unit test original file review", rows, missingFields };
}

export const unitMeasurementSection = "Recorded unit measurements";
export const unitMeasurementColumns = ["Run and unit serial","PCB serial","Test ID","Master ID","Actual","Unit","Recorded result","Instrument","Timestamp","Evidence reference"] as const;

export function reviewUnitMeasurements(
  runs: readonly AnalysisRecord[],
  baseline: Pick<InputSheet,"id"|"version"> | undefined,
  approvedPlanRows: readonly string[][],
  originals: readonly EngineeringOriginal[],
  lockedUnits?: ReadonlyMap<string,string>,
) {
  const planByMaster = new Map(approvedPlanRows.filter(row=>row.length === 8).map(row=>[row[0],row]));
  const sections: {title:string;rows:string[][]}[] = [];
  const missingFields: string[] = [];
  for (const run of runs) {
    const fields = run.fields, revision = fields["revision"]?.trim();
    const cite = `${run.reference} · Rev ${revision} · Record ${run.id}`;
    const rows: string[][] = [];
    const title = `${unitMeasurementSection} · ${run.reference}`;
    const report = (reason:string, item:string) => missingFields.push(`${run.reference} · ${item} · ${reason}`);
    const raw = fields["unitMeasurementRows"]?.trim();
    if (!raw) {
      report("capture the instrument records or applicable evidence disposition", "measurements");
      sections.push({title,rows:[["Instrument measurements","TBD — no itemized readings captured",`${cite} · Owner EMF / QA · Release review pending`]]});
      continue;
    }
    const originalReview = reviewUnitTestOriginals([run],originals);
    const original = originalReview.missingFields.length ? undefined : originalReview.rows[0]?.[2];
    const unit = fields["serialNumber"]?.trim(), pcb = fields["pcbSerialNumber"]?.trim();
    const baselineMatches = baseline && fields["requirementSheetId"] === baseline.id && fields["requirementVersion"] === String(baseline.version);
    const lines = recordedUnitMeasurementCells(raw);
    const testCounts = new Map<string,number>();
    for (const [testId] of lines) if (testId) testCounts.set(testId.toUpperCase(),(testCounts.get(testId.toUpperCase()) ?? 0)+1);
    for (const [index, cells] of lines.entries()) {
      const [testId,master,actual,measurementUnit,result,instrument,timestamp,evidence] = cells;
      const hasValue = (value: string | undefined) => Boolean(value && !/^(?:TBD|unknown|pending|N\/A)(?:\s*:|$)/i.test(value));
      const validTime = timestamp && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp) && Number.isFinite(Date.parse(timestamp));
      if (cells.length !== 8 || !testId || !master || !/^INT-\d{4}$/.test(master) || !result || !allowedResults.has(result) ||
        ((result === "PASS" || result === "FAIL") && ![actual,measurementUnit,instrument].every(hasValue)) || !validTime || !hasValue(evidence)) {
        const item = `row ${index+1}`;
        report("confirm the recorded measurement format and evidence",item);
        rows.push([item,`BLOCKED — incomplete instrument row: ${cells.join(" | ")}`,`${cite} · Owner EMF / QA · Release review pending`]);
        continue;
      }
      const expectedUnit = lockedUnits?.get(master)?.trim();
      const knownDimension = (symbol:string) => {
        const key = engineeringValueKey(`1 ${symbol}`);
        return key.startsWith("text:") ? undefined : key.split(":")[0];
      };
      const dimension = expectedUnit && knownDimension(expectedUnit);
      const unitDiffers = Boolean(measurementUnit && dimension && knownDimension(measurementUnit) !== dimension);
      const issue = [
        ...(!unit || !pcb ? ["confirm unit and PCB serials"] : []),
        ...(!baselineMatches ? ["confirm this run against the current approved requirements baseline"] : []),
        ...(planByMaster.get(master)?.[3] !== testId ? ["confirm an exact reviewed test specification"] : []),
        ...(unitDiffers ? [`reconcile recorded unit ${measurementUnit} with locked unit ${expectedUnit}`] : []),
        ...(!original ? ["verify the exact run evidence original"] : []),
        ...(testCounts.get(testId.toUpperCase()) !== 1 ? ["resolve repeated test ID on this run"] : []),
        ...(result === "FAIL" && (fields["result"] || fields["testResult"])?.trim().toUpperCase() === "PASS" ? ["reconcile failed reading with the recorded run disposition"] : []),
      ];
      const disposition = issue.length ? `Evidence review pending · ${issue.join("; ")}` : "Reviewed run, test specification and original linked";
      if (issue.length) report(disposition,`${testId} row ${index+1}`);
      const plan = planByMaster.get(master);
      const provenance = [original || cite, ...(baselineMatches && plan?.[3] === testId ? [plan[2]] : []),
        issue.length ? "Owner EMF / QA · Release review pending" : ""].filter(Boolean).join(" · ");
      rows.push([`${testId} · ${master} · row ${index+1}`,
        [`Recorded ${result}`,actual,measurementUnit,instrument,timestamp,disposition].filter(Boolean).join(" · "),provenance,
        `${run.reference} · ${unit || "Unit pending"}`,pcb || "PCB pending",testId,master,actual ?? "",measurementUnit ?? "",result,instrument ?? "",timestamp,
        `${evidence} · ${disposition}`]);
    }
    sections.push({title,rows});
  }
  return {sections,missingFields};
}

export function mergeHardwareRetestHistory<T extends {
  sections: { title: string; rows: string[][] }[];
  missingFields: string[];
  completionPercentage: number;
}>(draft: T, history: ReturnType<typeof buildHardwareRetestHistory>): T {
  if (!history.rows.length) return draft;
  const missing = new Set(draft.missingFields);
  let linkedFields = 0;
  let standardFields = 0;
  const sections = draft.sections.map(section => {
    const unitFieldSection = section.title === "Unit test record" || section.title === "NCR and retest" || section.title === "Dispatch sign-off" || section.title === "Review preparation";
    if (!unitFieldSection) return section;
    standardFields += section.rows.length;
    return { ...section, rows: section.rows.map(([field = "", value = "", source = ""]) => {
      const entries = history.verifiedFields.get(field);
      if (!entries || entries.length !== 1 || !missing.has(field)) return [field, value, source];
      missing.delete(field);
      linkedFields++;
      return [field, entries[0]!.value, entries[0]!.source];
    }) };
  });
  return {
    ...draft,
    missingFields: [...new Set([...missing, ...history.missingFields])],
    completionPercentage: standardFields ? Math.min(100, draft.completionPercentage + Math.round(linkedFields / standardFields * 100)) : draft.completionPercentage,
    sections: [...sections, { title: history.title, rows: history.rows },
      ...(history.restoration ? [{title:history.restoration.title, rows:history.restoration.rows}] : [])],
  };
}
