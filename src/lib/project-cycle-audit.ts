import { recordedCompletedStageCodes } from "./canonical-lifecycle";
import type { AnalysisRecord } from "./project-analysis-data";
import type { VaultDisplayDocument } from "./shared-vault";
import type { SharedTestSnapshot } from "./shared-test.schema";

export function buildProjectCycleAudit(
  project: AnalysisRecord,
  documents: readonly VaultDisplayDocument[],
  departmentId: string,
  projectRecordIds: ReadonlySet<string>,
  approvals: SharedTestSnapshot["approvals"],
) {
  const completed = recordedCompletedStageCodes(project.fields["completedStages"]);
  const currentStage = project.fields["currentStage"] || project.fields["lifecycleStage"] || project.fields["stage"];
  const inventory = documents.filter(doc => doc.projectId === project.id && doc.departmentId === departmentId && doc.uploadScope === "internal");
  // Keep a compact audit summary within the ordinary Vault snapshot limit.
  const listed = inventory.slice(0, 15);
  const requirements = inventory.flatMap(doc => doc.autoDraftSnapshot?.requirementBaseline ? [doc.autoDraftSnapshot.requirementBaseline] : []);
  const baselineRefs = [...new Set(requirements.map(base => `${base.sheetId} · Rev ${base.revision} · version ${base.version}`))];
  const reviews = approvals.filter(approval => approval.department_id === departmentId && approval.record_id && projectRecordIds.has(approval.record_id));
  return {
    blockers: [
      ...(!currentStage ? ["Project stage evidence"] : []),
      ...(!baselineRefs.length ? ["Approved requirement baseline reference"] : []),
      "Gate decisions and independent approval evidence",
      "Controlled release and archival evidence",
    ],
    sections: [
      { title: "Recorded lifecycle status", rows: [
        ["Project", project.reference, `Project record ${project.id}`],
        ["Current stage", currentStage || "Not recorded", "Saved project status"],
        ["Completed stage codes", completed.join(", ") || "No completed stages recorded", "Saved project progress"],
      ] },
      { title: "Department Vault register", rows: [
        ["Internal documents", String(inventory.length), `Showing ${listed.length}. Open the project Vault for the full register.`],
        ...listed.map(doc => [
          doc.part || doc.id,
          doc.title.slice(0, 120),
          `Rev ${doc.revision || "not recorded"} · ${doc.autoDraftSnapshot?.releaseStatus || "Release evidence not captured"} · Vault ${doc.id}`,
        ]),
      ] },
      { title: "Requirements references and outstanding evidence", rows: [
        ["Baseline references in department drafts", String(baselineRefs.length), "Each saved draft retains its own sheet, revision and version"],
        ...baselineRefs.slice(0, 5).map(reference => ["Draft baseline", reference, "Saved Vault snapshot"]),
        ["Gate coverage", "Review pending", "Compare signed decisions with the complete set of applicable stage gates"],
        ["Release and archiving", "Review pending", "Confirm required approvals, export checksum and archival record"],
      ] },
      { title: "Department approval register", rows: [
        ["Project-linked approvals", String(reviews.length), `Showing ${Math.min(reviews.length, 8)}. See the approval register for the full list.`],
        ...reviews.slice(0, 8).map(approval => [
          approval.title.slice(0, 100),
          approval.outcome,
          [
            `Approval ${approval.id}`, `Record ${approval.record_id}`,
            approval.decided_at && `Decision date ${approval.decided_at}`,
            approval.evidence_revision && `Evidence Rev ${approval.evidence_revision}`,
          ].filter(Boolean).join(" · "),
        ]),
      ] },
    ],
  };
}
