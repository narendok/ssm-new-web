import { hardwareDraftParameterLabel } from "./hardware-requirement-trace";
import { engineeringValueKey } from "./engineering-value";
import { blockedTestRequirements, nominalToleranceIssue, reviewedFunctionalCriteriaSection, reviewedTestPlanSection } from "./hardware-engineering-sources";

const matrixHeaders = [
  "Test ID", "Stage", "Net / Test Point", "Stimulus / Condition", "Nominal Expected", "Requirement / Master ID", "Verification specification & revision",
  "Min / Max Tolerance", "Tolerance Source & Revision", "Actual Reading", "Units",
  "Result (PASS/FAIL/BLOCKED/NT/NA)", "Tech Initials", "Timestamp", "Requirement provenance",
];

export function buildBringUpTestMatrix(draftSections: readonly {title: string; rows: string[][]}[], projectStage?: string) {
  const sections = new Map(draftSections.map(({title, rows}) => [title, rows]));
  const testRows = sections.get("Test Parameters") ?? [];
  const reviewedPlan = sections.get(reviewedTestPlanSection);
  const planByMaster = new Map(reviewedPlan?.map(row=>[row[0],row]));
  const functionalByMaster = new Map<string,string[][]>();
  for (const row of sections.get(reviewedFunctionalCriteriaSection) ?? []) {
    if (row[0]) functionalByMaster.set(row[0],[...(functionalByMaster.get(row[0]) ?? []),row]);
  }
  const showFunctional = functionalByMaster.size > 0;
  const testHeaders = showFunctional ? [...matrixHeaders,"Functional pass criterion","Functional criterion source & revision"] : matrixHeaders;
  const testBlockers = blockedTestRequirements(draftSections);
  const tolerances = new Map<string, string[][]>();
  for (const row of sections.get("Reviewed test tolerances") ?? []) {
    if (row[0]) tolerances.set(row[0], [...(tolerances.get(row[0]) ?? []), row]);
  }
  const tracedByValue = new Map<string, { label: string; value: string; sources: Set<string> }>();
  for (const [label = "", value = "", source = ""] of [
    ...testRows.filter(([field]) => /^INT-\d{4} · /.test(field ?? "")),
    ...(sections.get("Applicable locked master requirements") ?? []),
  ]) {
    const master = label.match(/^INT-\d{4}(?= · |$)/)?.[0];
    const key = JSON.stringify([master ?? label, engineeringValueKey(value)]);
    const entry = tracedByValue.get(key);
    if (entry) {
      if (source) entry.sources.add(source);
    } else tracedByValue.set(key, {label,value,sources:new Set(source ? [source] : [])});
  }
  const traced = [...tracedByValue.values()].map(({label,value,sources}) => [label,value,[...sources].join(" | ")]);
  const withheld = new Set((sections.get("Withheld test tolerances") ?? []).map(([id]) => id));
  const nominalIssues = new Map<string, string>();
  for (const [label, value] of traced) {
    const id = (label ?? "").split(" · ")[0] ?? "";
    const limits = tolerances.get(id);
    if (limits?.length !== 1) continue;
    const issue = nominalToleranceIssue(id, value ?? "", limits[0]?.[1] ?? "", limits[0]?.[3] ?? "");
    if (issue) nominalIssues.set(id, issue);
  }
  const matrix = traced.map(([label, value, provenance]) => {
    const [id = "", ...parts] = hardwareDraftParameterLabel(label ?? "").split(" · ");
    const [, legacyUnit = "", legacyOwner = ""] = provenance?.split(" · ") ?? [];
    const units = provenance?.match(/(?:^| · )Unit (.+?)(?= · | \| |$)/)?.[1]
      ?? (/^[A-Z]{2,5}$/.test(legacyOwner) && !legacyUnit.startsWith("Owner ") ? legacyUnit : "");
    const matches = tolerances.get(id) ?? [];
    const plan = planByMaster.get(id);
    const [,,planSource, testId, stage, point, stimulus, specificationId] = plan ?? [];
    const missingPlan = reviewedPlan && !specificationId ? "reviewed test ID and execution details are missing" : undefined;
    const mismatchedLimit = specificationId && matches.length === 1 && matches[0]?.[5] !== specificationId
      ? "the tolerance does not belong to the reviewed test specification" : undefined;
    const criteria = functionalByMaster.get(id) ?? [];
    const functional = criteria.length === 1 && specificationId && criteria[0]?.[3] === specificationId ? criteria[0] : undefined;
    const conflictingMethods = criteria.length && (matches.length || !functional) ? "review conflicting functional criteria or tolerance evidence" : undefined;
    const blocker = testBlockers.get(id) ?? nominalIssues.get(id) ?? (withheld.has(id) ? "approved tolerance requires review" : undefined) ?? missingPlan ?? mismatchedLimit ?? conflictingMethods;
    const [, limits, limitSource, limitUnit, condition] = matches.length === 1 && !blocker ? matches[0]! : [];
    const referenceOnly = blocker ? `Reference only — ${blocker.charAt(0).toLowerCase()}${blocker.slice(1)}`
      : functional ? "Not applicable · functional observation"
      : matches.length > 1 ? "Reference only — conflicting approved tolerances" : "Reference only — not a pass/fail limit";
    return [testId ?? "", reviewedPlan ? stage ?? "" : projectStage ?? "",
      reviewedPlan ? point ?? "" : parts.join(" · "), reviewedPlan ? stimulus ?? "" : condition ?? "", value ?? "",
      id, planSource ?? "", limits ?? referenceOnly, limitSource ?? "", "", functional && !blocker ? "" : limitUnit ?? units, "", "", "", provenance ?? "",
      ...(showFunctional ? [blocker ? "" : functional?.[1] ?? "",blocker ? "" : functional?.[2] ?? ""] : [])];
  });
  return { headers: testHeaders, rows: matrix, showFunctional, reviewedPlan, nominalIssues, tolerances };
}
