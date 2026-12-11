import type { InputSheet } from "./project-inputs";
import type { AnalysisRecord } from "./project-analysis-data";

export function buildProjectScheduleDraft(sheet: InputSheet, department: string, stageRecords: readonly AnalysisRecord[] = []) {
  const estimate = sheet.department_estimates?.[department];
  const planned = Object.values(estimate?.taskPlan ?? {});
  const stages = Object.entries(estimate?.stageDurationDays ?? {}).sort(([first], [second]) => first.localeCompare(second));
  const provenance = `Requirements sheet ${sheet.id} · Rev ${sheet.revision} · version ${sheet.version}`;
  const externalLeadTimes = stageRecords.flatMap(record => {
    const days = record.fields["leadTimeDays"]?.trim() ?? "";
    const revision = record.fields["revision"]?.trim();
    if (record.type !== "External lead time" || record.status !== "approved" || !revision ||
      !/^\d+(?:\.\d+)?$/.test(days) || !Number.isFinite(Number(days))) return [];
    return [[record.title, `${Number(days)} days`, `${record.reference} · Rev ${revision} · Record ${record.id}`]];
  });
  const missingActuals: string[] = [];
  const scheduleRows = stages.slice(0, 35).map(([stage, days]) => {
    const tasks = planned.filter(task => task.stageCode === stage);
    const effort = tasks.reduce((hours, task) => hours + task.effortHours, 0);
    const effortText = tasks.length ? `${effort} planned engineering hours` : "Engineering effort not recorded";
    const entries = stageRecords.filter(record => record.type === "Stage execution" && record.status === "approved" &&
      record.fields["stageCode"] === stage && record.fields["lifecycleRevisionId"] === estimate?.lifecycleRevisionId &&
      Boolean(estimate?.lifecycleRevisionId) && Boolean(record.fields["revision"]?.trim()));
    const execution = entries.length === 1 ? entries[0] : undefined;
    const start = execution?.fields["actualStartedAt"] ?? "";
    const end = execution?.fields["actualCompletedAt"] ?? "";
    const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
    const elapsedHours = (Date.parse(end) - Date.parse(start)) / 3_600_000;
    const actual = execution && timestamp.test(start) && timestamp.test(end) && Number.isFinite(elapsedHours) && elapsedHours >= 0
      ? `${Number(elapsedHours.toFixed(2))} elapsed hours · ${start} to ${end} · ${execution.reference} Rev ${execution.fields["revision"]}`
      : undefined;
    if (!actual) missingActuals.push(`${stage} · confirm actual stage dates`);
    return [stage, `${days} planned days · ${effortText}`, actual || (entries.length > 1 ? "Conflicting approved execution records" : "Actual duration not recorded")];
  });
  return {
    blockers: [
      ...(!estimate ? [`${department} saved feasibility estimate`] : []),
      ...(!stages.length ? [`${department} stage durations`] : []),
      ...missingActuals,
      ...(!externalLeadTimes.length ? ["Recorded external lead times"] : []),
      "Operations capacity impact",
    ],
    sections: [
      { title: "Saved department estimate", rows: [
        ["Department", department, provenance],
        ["Lifecycle revision", estimate?.lifecycleRevisionId || "Not recorded", "Saved feasibility estimate"],
        ["Planned duration", estimate ? `${estimate.plannedDurationDays} days` : "Not recorded", "Saved feasibility estimate"],
        ["Engineering effort", estimate ? `${estimate.engineeringHours} hours` : "Not recorded", "Saved feasibility estimate"],
      ] },
      { title: "Planned stage schedule", rows: [
        ["Stage", "Planned duration and effort", "Actual duration"],
        ...scheduleRows,
        ...(stages.length > scheduleRows.length ? [["Additional stages", String(stages.length - scheduleRows.length), "See the full feasibility schedule"]] : []),
      ] },
      { title: "External lead times and capacity", rows: [
        ...(externalLeadTimes.length ? externalLeadTimes.slice(0, 10) : [["External lead times", "Pending sourced dates", "Procurement, fabrication and lab bookings"]]),
        ...(externalLeadTimes.length > 10 ? [["Additional lead times", String(externalLeadTimes.length - 10), "See the full project records"]] : []),
        ["Operations capacity", "Pending confirmation", "Validate the planned schedule with Operations"],
      ] },
    ],
  };
}
