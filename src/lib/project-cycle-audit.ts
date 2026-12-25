import { recordedCompletedStageCodes } from "./canonical-lifecycle";
import type { AnalysisRecord } from "./project-analysis-data";
import type { VaultDisplayDocument } from "./shared-vault";
import type { SharedTestSnapshot } from "./shared-test.schema";

type AuditBaseline = {
  projectRecordId:string; sourceRecordId:string; sheetId:string;
  scope:string; revision:number; version:number;
};
type AuditDocument = Pick<VaultDisplayDocument,"id"|"title"|"part"|"projectId"|"departmentId"|"uploadScope"|"revision"> & {
  savedRequirementBaseline?: AuditBaseline | null | undefined;
  requirementRevision?: number | undefined;
  draftReleaseStatus?: string | undefined;
  autoDraftSnapshot?: {requirementBaseline?: AuditBaseline | null | undefined; releaseStatus?:string | undefined} | undefined;
};

export function buildProjectCycleAudit(
  project: AnalysisRecord,
  documents: readonly AuditDocument[],
  departmentId: string,
  projectRecordIds: ReadonlySet<string>,
  approvals: SharedTestSnapshot["approvals"],
) {
  const completed = recordedCompletedStageCodes(project.fields["completedStages"]);
  const currentStage = project.fields["currentStage"] || project.fields["lifecycleStage"] || project.fields["stage"];
  const inventory = documents.filter(doc => doc.projectId === project.id && doc.departmentId === departmentId && doc.uploadScope === "internal");
  // Keep a compact audit summary within the ordinary Vault snapshot limit.
  const listed = inventory.slice(0, 15);
  // The Vault list deliberately excludes full snapshots. Reading the audit must
  // not depend on whether the user previously opened each document.
  const conflicts: string[] = [];
  const requirements = inventory.flatMap(doc => {
    const saved = doc.savedRequirementBaseline;
    const full = doc.autoDraftSnapshot?.requirementBaseline;
    const base = full ?? saved;
    if (!base) return [];
    if (base.projectRecordId !== project.id ||
        (doc.requirementRevision !== undefined && base.revision !== doc.requirementRevision) ||
        (saved && full && (saved.projectRecordId !== full.projectRecordId ||
          saved.sourceRecordId !== full.sourceRecordId || saved.sheetId !== full.sheetId ||
          saved.revision !== full.revision || saved.version !== full.version || saved.scope !== full.scope))) {
      conflicts.push(doc.id);
      return [];
    }
    return [base];
  });
  const baselineRefs = [...new Set(requirements.map(base => `${base.scope} · ${base.sheetId} · Rev ${base.revision} · version ${base.version}`))];
  const reviews = approvals.filter(approval => approval.department_id === departmentId && approval.record_id && projectRecordIds.has(approval.record_id));
  return {
    blockers: [
      ...(!currentStage ? ["Project stage evidence"] : []),
      ...(!baselineRefs.length ? ["Approved requirement baseline reference"] : []),
      ...(conflicts.length ? ["Reconcile inconsistent document baseline links before review"] : []),
      ...(baselineRefs.length > 1 ? ["Confirm which requirements revision applies to each document"] : []),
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
          `Rev ${doc.revision || "not recorded"} · ${doc.autoDraftSnapshot?.releaseStatus || doc.draftReleaseStatus || "Release evidence not captured"} · Vault document ${doc.id}`,
        ]),
      ] },
      { title: "Requirements references and outstanding evidence", rows: [
        ["Baseline references in department drafts", String(baselineRefs.length), `${requirements.length} linked documents · ${conflicts.length} inconsistent · ${inventory.length-requirements.length-conflicts.length} without exact links`],
        ...conflicts.slice(0,5).map(id=>["Link conflict","Document excluded from baseline count",`Vault document ${id}`]),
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
