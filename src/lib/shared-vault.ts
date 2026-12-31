import {expandBom} from "./bom-storage";
import { parseDocumentLogo } from "./document-logo";
import { z } from "zod";
import type { VaultDocument } from "./shared-vault.functions";
import type { AnalysisRecord } from "./project-analysis-data";
import type { PersistedDocumentDraftSnapshot } from "./document-draft";
import { PROJECT_INPUT_PARAMETERS, type InputSheet } from "./project-inputs";
import { isHardwareRequirementDraft, normalizeFrozenDraftRowValue, normalizeFrozenRequirementSourceNote } from "./hardware-requirement-trace";
import { bindControlledReviewDecisions, requiresExactEngineeringApproval } from "./hardware-engineering-sources";

const newerBaselineFirst = (a: Pick<InputSheet,"revision"|"version">, b: Pick<InputSheet,"revision"|"version">) =>
  b.revision - a.revision || b.version - a.version;

export function latestApprovedVaultBaseline(sheets: readonly InputSheet[], projectId: string) {
  return sheets.filter(sheet => sheet.project_record_id === projectId && sheet.status === "Approved").sort(newerBaselineFirst)[0];
}

/**
 * Recover a previously approved sheet revision only when both the immutable
 * approval event and a saved Vault draft prove the exact frozen revision and
 * version. The live sheet may now be a newer, unapproved draft; never use its
 * current values for a new document in that case.
 */
export function approvedVaultBaselineFromHistory(
  sheets: readonly InputSheet[],
  events: readonly { id: string; sheet_id: string; action: string; revision: number; created_at: string; details: Record<string, unknown> }[],
  documents: readonly VaultDisplayDocument[],
  projectId: string,
): InputSheet | undefined {
  const currentSheet = sheets.find(sheet => sheet.project_record_id === projectId);
  if (!currentSheet) return undefined;
  const builtinIds = new Set(PROJECT_INPUT_PARAMETERS.map(parameter => parameter.id));
  const approved = events
    .filter(event => event.action === "approve" && Number.isInteger(event.revision) && event.revision > 0)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const event of approved) {
    const details = event.details;
    if (details["projectId"] !== projectId ||
      (details["scope"] !== "Client" && details["scope"] !== "Internal") ||
      !details["baseline"] || typeof details["baseline"] !== "object" || Array.isArray(details["baseline"]) ||
      !Array.isArray(details["parameters"])) continue;
    const exactSavedBaseline = documents.map(document => ({
      document,
      baseline: document.savedRequirementBaseline ?? document.autoDraftSnapshot?.requirementBaseline,
    })).find(({document,baseline}) =>
      document.uploadScope === "internal" && baseline &&
      baseline.sheetId === event.sheet_id && baseline.projectRecordId === projectId &&
      baseline.revision === event.revision &&
      baseline.scope === details["scope"] && Number.isInteger(baseline.version) && baseline.version > 0,
    )?.baseline;
    if (!exactSavedBaseline) continue;
    const values = details["baseline"] as Record<string, unknown>;
    const parameters = (details["parameters"] as unknown[]).filter((parameter): parameter is InputSheet["custom_parameters"][number] => {
      if (!parameter || typeof parameter !== "object" || Array.isArray(parameter)) return false;
      const candidate = parameter as Partial<InputSheet["custom_parameters"][number]>;
      return typeof candidate.id === "string" && !builtinIds.has(candidate.id) &&
        Object.prototype.hasOwnProperty.call(values, candidate.id);
    });
    if (!parameters.length) continue;
    return {
      ...currentSheet,
      id: event.sheet_id,
      source_record_id: typeof details["sourceId"] === "string" ? details["sourceId"] : currentSheet.source_record_id,
      project_record_id: projectId,
      scope: details["scope"],
      revision: event.revision,
      version: exactSavedBaseline.version,
      status: "Approved",
      parameter_values: values as InputSheet["parameter_values"],
      custom_parameters: parameters,
      client_evidence: typeof details["clientEvidence"] === "string" ? details["clientEvidence"] : "",
      updated_at: event.created_at,
    };
  }
  return undefined;
}

export function savedDraftBaselineNotice(saved: NonNullable<PersistedDocumentDraftSnapshot["requirementBaseline"]>, sheets: readonly InputSheet[]) {
  const current = latestApprovedVaultBaseline(sheets, saved.projectRecordId);
  if (current) {
    if (current.id === saved.sheetId && current.revision === saved.revision && current.version === saved.version &&
      current.scope === saved.scope && current.source_record_id === saved.sourceRecordId) return undefined;
    return `This draft uses a different requirements baseline. The current approved baseline is Rev ${current.revision}, version ${current.version}. Saved values and sources remain as captured.`;
  }
  const newerDraft = sheets
    .filter(sheet => sheet.project_record_id === saved.projectRecordId && sheet.status === "Draft" &&
      (sheet.revision > saved.revision || sheet.revision === saved.revision && sheet.version > saved.version))
    .sort(newerBaselineFirst)[0];
  return newerDraft
    ? `A separate requirements draft Rev ${newerDraft.revision}, version ${newerDraft.version} is unapproved. This document remains linked to its saved frozen Rev ${saved.revision} baseline.`
    : `The current approval could not be confirmed in your requirements access. This document still retains its saved frozen Rev ${saved.revision} baseline.`;
}

export function savedDraftMissingMasterIds(
  draft: Pick<PersistedDocumentDraftSnapshot,"templateType"|"requirementBaseline"|"sections"> | undefined,
  sheets: readonly InputSheet[],
) {
  const baseline = draft?.requirementBaseline;
  if (!draft?.templateType || !isHardwareRequirementDraft(draft.templateType) || !baseline ||
    savedDraftBaselineNotice(baseline,sheets)) return [];
  const sheet = latestApprovedVaultBaseline(sheets,baseline.projectRecordId);
  const savedIds = new Set(draft.sections.flatMap(section=>section.rows.flatMap(([field])=>{
    const id = field?.match(/^(INT-\d{4}) · /)?.[1];
    return id ? [id] : [];
  })));
  const missing = new Set<string>();
  for (const parameter of sheet?.custom_parameters ?? []) {
    const id = parameter.label.match(/^(INT-\d{4}) · /)?.[1];
    if (id && !savedIds.has(id)) missing.add(id);
  }
  return [...missing].sort();
}

const uuidPattern = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const savedReviewCitation = new RegExp(
  ` · Rev ([^·\\r\\n]+?)(?: · (?:approved|released|frozen)(?: · Source date [^·\\r\\n]+)?)? · Record (${uuidPattern}) · (Approval ${uuidPattern} · [^·|\\r\\n]+(?: \\| Approval ${uuidPattern} · [^·|\\r\\n]+)*)`,
  "gi",
);
const reviewIds = (source: string) => [...source.matchAll(new RegExp(`Approval (${uuidPattern})`, "gi"))]
  .map(match => match[1]!.toLowerCase());

export function savedDraftReviewWarnings(
  draft: Pick<PersistedDocumentDraftSnapshot, "templateType" | "sections"> | undefined,
  records: readonly AnalysisRecord[],
  approvals: Parameters<typeof bindControlledReviewDecisions>[1],
) {
  if (!draft?.templateType || !isHardwareRequirementDraft(draft.templateType)) return [];
  const cited = new Map<string, { recordId: string; revision: string; approvalIds: string[]; section: string }>();
  for (const section of draft.sections) {
    for (const [, value = "", provenance = ""] of section.rows) {
      if (/^(?:BLOCKED|Outside locked variant)/.test(value)) continue;
      for (const [, revision, recordId, citation] of provenance.matchAll(savedReviewCitation)) {
        if (!recordId || !revision || !citation) continue;
        const approvalIds = reviewIds(citation);
        const key = [recordId, revision.trim(), ...approvalIds].join("/");
        if (!cited.has(key)) cited.set(key, { recordId, revision: revision.trim(), approvalIds, section: section.title });
      }
    }
  }
  if (!cited.size) return [];
  const recordIds = new Set([...cited.values()].map(source => source.recordId));
  const current = new Map(bindControlledReviewDecisions(records.filter(record => recordIds.has(record.id) && requiresExactEngineeringApproval(record.type)), approvals)
    .map(record => [record.id, record]));
  return [...cited.values()].flatMap(({ recordId, revision, approvalIds, section }) => {
    const record = current.get(recordId);
    if (!record) return [`${section} · Access to a cited Rev ${revision} source could not be confirmed.`];
    const currentRevision = record.fields["revision"]?.trim();
    if (revision !== currentRevision) return [`${record.reference} · Saved Rev ${revision} · Current Rev ${currentRevision || "unavailable"}.`];
    const currentApprovalIds = new Set(reviewIds(record.fields["controlledReviewDecision"] ?? ""));
    return approvalIds.every(id => currentApprovalIds.has(id)) ? [] :
      [`${record.reference} · Rev ${revision} · The saved approval could not be confirmed as current.`];
  });
}

export const vaultDraftBrandingSchema = z.object({
  companyName: z.string().max(500),
  logoBadge: z.string().max(500),
  logoImage: z.string().refine(value => value === "" || Boolean(parseDocumentLogo(value))).default(""),
  accreditationMarks: z.string().max(500),
  techCenter: z.string().max(500),
  plantLocation: z.string().max(500),
  confidentialityNotice: z.string().max(500),
  complianceFooter: z.string().max(500),
});
export type VaultDraftSnapshot=PersistedDocumentDraftSnapshot & {branding?:z.infer<typeof vaultDraftBrandingSchema>;brandingVersion?:number;ingestionReview?:{status:string;checksum:string;fileName:string;warnings:string[];fields:{key:string;label:string;value:string;confidence:string;provenance:{sourceFile:string;row?:number;column?:string;line?:number;locator?:string}}[];lineItems:{rowNumber:number;mpn:string;description:string;quantity:number;unitRate:string;total:string;provenance:{sourceFile:string;row?:number;column?:string;line?:number;locator?:string}}[];matches:{project:string;customer:string;supplier:string}}};
const savedRequirementBaselineSchema = z.object({
  sheetId: z.string().uuid(),
  sourceRecordId: z.string().uuid(),
  projectRecordId: z.string().uuid(),
  revision: z.number().int().positive(),
  version: z.number().int().positive(),
  scope: z.enum(["Client", "Internal"]),
});
type DraftSummaryLink = { template:string; baseline:string; reference:string; priorId:string; priorRef:string };
export type VaultDisplayDocument={draftSummaryLink?:DraftSummaryLink|undefined;id:string;title:string;type:string;url:string;cloudDocumentId:string;departmentId?:string|undefined;projectId?:string|undefined;linkedRecordRefs:string[];part:string;revision?:string|undefined;updatedAt?:string|undefined;requirementRevision?:number|undefined;draftReleaseStatus?:string|undefined;lifecycle:"Draft";classification:string;uploadScope:"common"|"internal"|"client"|"department";savedRequirementBaseline?:PersistedDocumentDraftSnapshot["requirementBaseline"]|undefined;autoDraftSnapshot?:VaultDraftSnapshot|undefined};
/** Give architecture follow-up drafts a unique, readable title without inventing a controlled document revision. */
export function nextArchitectureFollowUpTitle(projectReference:string,existingTitles:readonly string[]):string{
  const nextNumber=existingTitles.reduce((highest,title)=>{
    const match=title.match(/\bDraft\s*0*(\d+)\b/i);
    return match?Math.max(highest,Number(match[1])):highest;
  },0)+1;
  return `${projectReference} · System Architecture Report · Follow-up Draft ${String(nextNumber).padStart(2,"0")}`;
}
const text=(value:unknown)=>typeof value==="string"?value:"";
const vaultDocumentParam = "vaultDocument";
const vaultFileParam = "vaultFile";

export function readVaultDocumentId(search: URLSearchParams) {
  const ids = search.getAll(vaultDocumentParam);
  const id = ids.length === 1 ? ids[0] : undefined;
  return id && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ? id.toLowerCase() : undefined;
}

export function shouldPreviewVaultDraft(search: URLSearchParams, selected: string) {
  return !!selected && readVaultDocumentId(search) === selected && !search.has(vaultFileParam) &&
    search.getAll("vaultPreview").length === 1 && search.get("vaultPreview") === "1";
}

export function setVaultDocumentParam(url: URL, id?: string, preview = false) {
  if (id && preview) {
    url.searchParams.delete(vaultFileParam);
    url.searchParams.set("vaultPreview","1");
  } else url.searchParams.delete("vaultPreview");
  if (!id || readVaultDocumentId(url.searchParams) !== id) url.searchParams.delete(vaultFileParam);
  if (id) url.searchParams.set(vaultDocumentParam, id);
  else url.searchParams.delete(vaultDocumentParam);
}

export function readVaultFileId(search: URLSearchParams, documentId: string) {
  if (readVaultDocumentId(search) !== documentId) return undefined;
  const files = search.getAll(vaultFileParam);
  const id = files.length === 1 ? files[0] : undefined;
  return id &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) ? id.toLowerCase() : undefined;
}

const projectAliasKeys=["projectId","project_id","linkedProjectId","projectCode","project_code","projectReference","project"] as const;
function exactProjectLink(fields:Record<string,string>,projects:AnalysisRecord[],coordinated:readonly string[]=[]):string|undefined{
  const tokens=[...new Set([...projectAliasKeys.map(key=>text(fields[key])),...coordinated].map(value=>value.trim()).filter(Boolean))];
  if(!tokens.length)return undefined;
  const matches=tokens.map(token=>projects.filter(project=>project.type==="Project"&&(project.id===token||project.reference===token)));
  if(matches.some(projectsForToken=>projectsForToken.length!==1))return undefined;
  const ids=new Set(matches.map(projectsForToken=>projectsForToken[0]?.id).filter((id):id is string=>Boolean(id)));
  return ids.size===1?[...ids][0]:undefined;
}
export function vaultProjectId(doc:VaultDocument,records:AnalysisRecord[]):string|undefined {
  const source=records.find(r=>r.id===doc.record_id);
  const projects=records.filter(record=>record.type==="Project");
  const metadataProject=text(doc.metadata["projectId"]).trim();
  const metadataMatch=metadataProject?projects.find(project=>project.id===metadataProject||project.reference===metadataProject)?.id:undefined;
  const sourceProject=source?.type==="Project"?source.id:source?exactProjectLink(source.fields,projects):undefined;
  if(metadataProject&&!metadataMatch)return undefined;
  if(source&&sourceProject===undefined)return undefined;
  if(metadataMatch&&sourceProject&&metadataMatch!==sourceProject)return undefined;
  return metadataMatch||sourceProject;
}
/** Only actual non-task records with an unambiguous exact project link can be attached as a document source. */
export function vaultRelatedRecords(records:AnalysisRecord[],projectId:string,coordinated?:ReadonlyMap<string, readonly string[]>):AnalysisRecord[]{
  const projects=records.filter(record=>record.type==="Project");
  if(!projects.some(project=>project.id===projectId))return [];
  return records.filter(record=>record.id!==projectId&&record.type!=="Project"&&record.type!=="Task"&&exactProjectLink(record.fields,projects,coordinated?.get(record.id))===projectId);
}
export function architectureSources(documents: readonly VaultDocument[], sheet: InputSheet | undefined) {
  if (!sheet?.project_record_id || sheet.status !== "Approved") return [];
  const byTemplate = new Map<string, {id:string; reference:string; type:string; updatedAt:string}>();
  for (const doc of documents) {
    const meta = doc.metadata;
    const baseline = savedRequirementBaselineSchema.safeParse(meta["savedRequirementBaseline"]).data;
    const type = text(meta["draftType"]);
    const reference = text(meta["reference"]);
    if (!baseline || !reference || !["TECH-PRS","DVP-PLAN","KEY-PARTS","BOM"].includes(type) ||
        meta["scope"] !== "internal" || meta["draftReleaseStatus"] !== "Unissued" ||
        meta["projectId"] !== sheet.project_record_id || baseline.projectRecordId !== sheet.project_record_id ||
        baseline.sheetId !== sheet.id || baseline.sourceRecordId !== sheet.source_record_id ||
        baseline.revision !== sheet.revision || baseline.version !== sheet.version || baseline.scope !== sheet.scope) continue;
    const previous = byTemplate.get(type);
    if (!previous || Date.parse(previous.updatedAt) < Date.parse(doc.updated_at))
      byTemplate.set(type, {id:doc.id,reference,type,updatedAt:doc.updated_at});
  }
  return [...byTemplate.values()];
}

export function vaultDisplayDocuments(documents:VaultDocument[],records:AnalysisRecord[]):VaultDisplayDocument[]{
  return documents.map(doc=>{
    const projectId=vaultProjectId(doc,records),scope=text(doc.metadata["scope"]);
    const candidate=doc.metadata["draftSnapshot"];
    const autoDraftSnapshot=parseVaultDraftSnapshot(candidate);
    const savedRequirementBaseline=savedRequirementBaselineSchema.safeParse(doc.metadata["savedRequirementBaseline"]).data;
    const requirementRevision=typeof doc.metadata["requirementRevision"]==="number"?doc.metadata["requirementRevision"]:undefined;
    const draftReleaseStatus=text(doc.metadata["draftReleaseStatus"])||undefined;
    const draftSummaryLink = savedRequirementBaseline && savedRequirementBaseline.projectRecordId===projectId && draftReleaseStatus==="Unissued" && scope==="internal" ? {
      template:text(doc.metadata["draftType"]), baseline:JSON.stringify(savedRequirementBaseline),
      reference:text(doc.metadata["reference"]), priorId:text(doc.metadata["priorId"]), priorRef:text(doc.metadata["priorRef"]),
    } : undefined;
    return {draftSummaryLink,id:doc.id,title:doc.title,type:doc.document_type,url:"",cloudDocumentId:doc.id,departmentId:doc.department_id||undefined,projectId,autoDraftSnapshot,savedRequirementBaseline,requirementRevision,draftReleaseStatus,
      linkedRecordRefs:[doc.record_id,projectId].filter((id):id is string=>!!id),part:text(doc.metadata["reference"]),revision:text(doc.metadata["revision"])||undefined,
      lifecycle:"Draft",classification:"Internal",updatedAt:doc.updated_at,uploadScope:(["common","internal","client","department"].includes(scope)?scope:"department") as VaultDisplayDocument["uploadScope"]};
  });
}

/** Return current drafts, collapsing explicit follow-up chains and dated snapshots by document family.
 * The All revisions view still receives the original list, so no history is discarded.
 */
type VaultDraftRevisionEntry={
  draftSummaryLink?:DraftSummaryLink|undefined;
  id:string;title:string;type:string;projectId?:string|undefined;departmentId?:string|undefined;
  uploadScope?:VaultDisplayDocument["uploadScope"]|undefined;updatedAt?:string|undefined;
  autoDraftSnapshot?:VaultDraftSnapshot|undefined;
};
export function latestVaultDraftRevisions<T extends VaultDraftRevisionEntry>(documents:readonly T[]):T[]{
  const superseded=new Set<string>();
  for(const child of documents){
    // The list omits draft bodies. Only collapse an explicit, verified parent on the same frozen baseline.
    const link=child.draftSummaryLink;
    if(link?.priorId && link.priorRef && link.template && child.projectId && child.departmentId){
      const parent=documents.find(d=>d.id===link.priorId);
      const previous=parent?.draftSummaryLink;
      if(parent && parent.id!==child.id && previous && previous.priorId!==child.id &&
        parent.departmentId===child.departmentId && parent.projectId===child.projectId &&
        previous.template===link.template && previous.baseline===link.baseline && previous.reference===link.priorRef)
        superseded.add(parent.id);
    }
    const prior=child.autoDraftSnapshot?.priorDraft;
    if(!prior||!child.projectId||!child.autoDraftSnapshot?.templateType)continue;
    const parent=documents.find(document=>document.id===prior.documentId);
    if(parent&&parent.projectId===child.projectId&&parent.departmentId===child.departmentId&&
      parent.autoDraftSnapshot?.templateType===child.autoDraftSnapshot.templateType){
      superseded.add(parent.id);
    }
  }
  const datedSnapshots=new Map<string,{updatedAt:number;documents:T[]}>();
  for(const document of documents){
    if(superseded.has(document.id)||!document.projectId||!document.autoDraftSnapshot?.templateType)continue;
    const updatedAt=Date.parse(document.updatedAt??"");
    if(!Number.isFinite(updatedAt))continue;
    const familyKey=JSON.stringify([
      document.projectId,
      document.departmentId??"",
      document.uploadScope,
      document.type,
      document.autoDraftSnapshot.templateType,
    ]);
    const prior=datedSnapshots.get(familyKey);
    if(!prior){datedSnapshots.set(familyKey,{updatedAt,documents:[document]});continue;}
    if(updatedAt>prior.updatedAt){
      prior.documents.forEach(previous=>superseded.add(previous.id));
      datedSnapshots.set(familyKey,{updatedAt,documents:[document]});
    }else if(updatedAt<prior.updatedAt)superseded.add(document.id);
    else prior.documents.push(document);
    // Equal timestamps are ambiguous; retain every draft at the latest timestamp.
  }
  return documents.filter(document=>!superseded.has(document.id));
}

export function parseVaultDraftSnapshot(value:unknown):VaultDraftSnapshot|undefined{
  if(!value||typeof value!=="object"||Array.isArray(value))return undefined;
  const snapshot=expandBom(value as Record<string,unknown>);
  if(!snapshot)return undefined;
  const validText=(input:unknown):input is string=>typeof input==="string";
  if(snapshot["releaseStatus"]!=="Unissued"||!validText(snapshot["templateVersion"])||!Array.isArray(snapshot["missingFields"])||!snapshot["missingFields"].every(validText)||!Array.isArray(snapshot["sections"]))return undefined;
  if(!(snapshot["templateType"]===null||validText(snapshot["templateType"]))||!(snapshot["catalogueFamilyId"]==null||validText(snapshot["catalogueFamilyId"])))return undefined;
  if(!(snapshot["sourceRecordId"]==null||validText(snapshot["sourceRecordId"]))||!(snapshot["projectRecordId"]===null||validText(snapshot["projectRecordId"])))return undefined;
  if(typeof snapshot["completionPercentage"]!=="number"||snapshot["completionPercentage"]<0||snapshot["completionPercentage"]>100)return undefined;
  // Older EOL-SOP snapshots can contain a table row wider or narrower than
  // its declared native table schema. Preserve all text and normalize only
  // the display shape so these already-saved drafts remain previewable.
  const sections=(snapshot["sections"] as unknown[]).map(section => {
    if (!section || typeof section !== "object" || Array.isArray(section)) return section;
    const candidate = section as Record<string, unknown>;
    if (!Array.isArray(candidate["tables"])) return section;
    return {
      ...candidate,
      tables: candidate["tables"].map(table => {
        if (!table || typeof table !== "object" || Array.isArray(table)) return table;
        const item = table as Record<string, unknown>;
        const columns = item["columns"];
        const rows = item["rows"];
        if (!Array.isArray(columns) || !columns.length || !columns.every(validText) || !Array.isArray(rows)) return table;
        return {
          ...item,
          rows: rows.map(row => {
            if (!Array.isArray(row) || row.length < 2 || !row.every(validText) || row.length === columns.length) return row;
            if (row.length < columns.length) return [...row, ...Array.from({length: columns.length - row.length}, () => "")];
            return [...row.slice(0, columns.length - 1), row.slice(columns.length - 1).join(" · ")];
          }),
        };
      }),
    };
  });
  const validSection = (section: unknown): section is Record<string, unknown> => {
    if (!section || typeof section !== "object" || Array.isArray(section)) return false;
    const candidate = section as Record<string, unknown>;
    const rows = candidate["rows"];
    if (!validText(candidate["title"]) || !Array.isArray(rows) ||
      !rows.every(row => Array.isArray(row) && row.length >= 2 && row.every(validText))) return false;
    const headingLevel = candidate["headingLevel"];
    if (headingLevel !== undefined && headingLevel !== 1 && headingLevel !== 2 && headingLevel !== 3) return false;
    const paragraphs = candidate["paragraphs"];
    if (paragraphs !== undefined && (!Array.isArray(paragraphs) || !paragraphs.every(validText))) return false;
    const tables = candidate["tables"];
    if (tables !== undefined && (!Array.isArray(tables) || !tables.every(table => {
      if (!table || typeof table !== "object" || Array.isArray(table)) return false;
      const item = table as Record<string, unknown>;
      const columns = item["columns"];
      const tableRows = item["rows"];
      return Array.isArray(columns) && columns.length > 0 && columns.every(validText) &&
        Array.isArray(tableRows) && tableRows.every(row => Array.isArray(row) && row.length === columns.length && row.every(validText)) &&
        (item["title"] === undefined || validText(item["title"])) && (item["source"] === undefined || validText(item["source"])) &&
        (item["level"] === undefined || item["level"] === 2 || item["level"] === 3);
    }))) return false;
    const outline = candidate["outline"];
    if (outline === undefined) return true;
    return Array.isArray(outline) && outline.every(entry => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
      const item = entry as Record<string, unknown>;
      return validText(item["title"]) && (item["level"] === 1 || item["level"] === 2 || item["level"] === 3) &&
        (item["rowIndex"] === undefined || (Number.isInteger(item["rowIndex"]) && Number(item["rowIndex"]) >= 0 && Number(item["rowIndex"]) < rows.length));
    });
  };
  if(!sections.every(validSection))return undefined;
  const baseline=snapshot["requirementBaseline"];
  if(baseline!==undefined){
    if(!baseline||typeof baseline!=="object"||Array.isArray(baseline))return undefined;
    const source=baseline as Record<string,unknown>;
    if(!validText(source["sheetId"])||!validText(source["sourceRecordId"])||!validText(source["projectRecordId"])||typeof source["revision"]!=="number"||typeof source["version"]!=="number"||!["Client","Internal"].includes(String(source["scope"])))return undefined;
  }
  const frozenBaseline = baseline as NonNullable<PersistedDocumentDraftSnapshot["requirementBaseline"]> | undefined;
  const displaySections = frozenBaseline
    ? sections.map(section => {
      const saved = section as Record<string, unknown>;
      return {
        title: saved["title"] as string,
        ...(Array.isArray(saved["outline"]) ? { outline: saved["outline"] as NonNullable<PersistedDocumentDraftSnapshot["sections"][number]["outline"]> } : {}),
        ...(saved["headingLevel"] ? { headingLevel: saved["headingLevel"] as 1 | 2 | 3 } : {}),
        ...(Array.isArray(saved["paragraphs"]) ? { paragraphs: (saved["paragraphs"] as string[]).map(value => normalizeFrozenRequirementSourceNote(value, frozenBaseline)) } : {}),
        ...(Array.isArray(saved["tables"]) ? { tables: (saved["tables"] as NonNullable<PersistedDocumentDraftSnapshot["sections"][number]["tables"]>).map(table => ({
          ...table,
          ...(table.title ? { title: normalizeFrozenRequirementSourceNote(table.title, frozenBaseline) } : {}),
          ...(table.source ? { source: normalizeFrozenRequirementSourceNote(table.source, frozenBaseline) } : {}),
          rows: table.rows.map(row => row.map(value => normalizeFrozenRequirementSourceNote(value, frozenBaseline))),
        })) } : {}),
        rows: (saved["rows"] as string[][]).map(row => {
          const source = row[2];
          const value = row[1] ?? "";
          const normalizedField = normalizeFrozenRequirementSourceNote(row[0] ?? "", frozenBaseline);
          const normalizedValue = normalizeFrozenDraftRowValue(row[0] ?? "", value, source ?? "", frozenBaseline);
          const normalizedSource = source
            ? normalizeFrozenRequirementSourceNote(source, frozenBaseline)
            : "";
          return [normalizedField, normalizedValue, ...(row.length > 2 ? [normalizedSource, ...row.slice(3).map(value => normalizeFrozenRequirementSourceNote(value, frozenBaseline))] : [])];
        }),
      };
    })
    : sections.map(section => ({
      title:(section as Record<string,unknown>)["title"] as string,
      ...((section as Record<string,unknown>)["outline"] ? {outline:(section as Record<string,unknown>)["outline"] as NonNullable<PersistedDocumentDraftSnapshot["sections"][number]["outline"]>} : {}),
      ...((section as Record<string,unknown>)["headingLevel"] ? {headingLevel:(section as Record<string,unknown>)["headingLevel"] as 1 | 2 | 3} : {}),
      ...(Array.isArray((section as Record<string,unknown>)["paragraphs"]) ? {paragraphs:(section as Record<string,unknown>)["paragraphs"] as string[]} : {}),
      ...(Array.isArray((section as Record<string,unknown>)["tables"]) ? {tables:(section as Record<string,unknown>)["tables"] as NonNullable<PersistedDocumentDraftSnapshot["sections"][number]["tables"]>} : {}),
      rows:(section as Record<string,unknown>)["rows"] as string[][],
    }));
  const branding = vaultDraftBrandingSchema.safeParse(snapshot["branding"]);
  const bomSource=snapshot["bomSource"];
  if(bomSource!==undefined){
    if(!bomSource||typeof bomSource!=="object"||Array.isArray(bomSource))return undefined;
    const source=bomSource as Record<string,unknown>;
    if(!validText(source["recordId"])||!validText(source["reference"])||!validText(source["revision"])||!validText(source["lifecycle"]))return undefined;
    if(snapshot["sourceRecordId"]!==source["recordId"])return undefined;
  }
  return {
    templateType:snapshot["templateType"] as string|null,
    templateVersion:snapshot["templateVersion"],
    catalogueFamilyId:validText(snapshot["catalogueFamilyId"])?snapshot["catalogueFamilyId"]:null,
    sourceRecordId:validText(snapshot["sourceRecordId"])?snapshot["sourceRecordId"]:null,
    projectRecordId:snapshot["projectRecordId"] as string|null,
    sourceReference:validText(snapshot["sourceReference"])?snapshot["sourceReference"]:null,
    projectReference:validText(snapshot["projectReference"])?snapshot["projectReference"]:null,
    projectPhase:validText(snapshot["projectPhase"])?snapshot["projectPhase"]:null,
    projectStage:validText(snapshot["projectStage"])?snapshot["projectStage"]:null,
    ...(validText(snapshot["classification"])?{classification:snapshot["classification"]}:{}),
    releaseStatus:"Unissued",
    completionPercentage:snapshot["completionPercentage"],
    missingFields:snapshot["missingFields"] as string[],
    sections:displaySections,
    ...(frozenBaseline?{requirementBaseline:frozenBaseline}:{}),
    ...(branding.success?{branding:branding.data}:{}),
    ...(branding.success && typeof snapshot["brandingVersion"] === "number" ? {brandingVersion:snapshot["brandingVersion"]} : {}),
    ...(bomSource?{bomSource:bomSource as NonNullable<PersistedDocumentDraftSnapshot["bomSource"]>}:{}),
    ...(snapshot["priorDraft"] && typeof snapshot["priorDraft"] === "object" &&
      typeof (snapshot["priorDraft"] as Record<string,unknown>)["documentId"] === "string" &&
      typeof (snapshot["priorDraft"] as Record<string,unknown>)["reference"] === "string"
      ? {priorDraft:snapshot["priorDraft"] as NonNullable<PersistedDocumentDraftSnapshot["priorDraft"]>} : {}),
    ...(validText(snapshot["documentBody"])?{documentBody:snapshot["documentBody"]}:{}),
    ...(snapshot["ingestionReview"]&&typeof snapshot["ingestionReview"]==="object"&&!Array.isArray(snapshot["ingestionReview"])?{ingestionReview:snapshot["ingestionReview"] as NonNullable<VaultDraftSnapshot["ingestionReview"]>}:{}),
  };
}
export function attachmentRevisionOptions(files:{revision:string}[]):string[]{
  const existing=[...new Set(files.map(f=>f.revision).filter(v=>/^\d+$/.test(v)))];
  const next=String(Math.max(0,...existing.map(Number))+1).padStart(2,"0");
  return [...existing.sort((a,b)=>Number(a)-Number(b)),next];
}
