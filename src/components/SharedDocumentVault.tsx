import { draftSiblings } from "@/lib/draft-siblings";
import { linkedVerificationCases, verificationSummary } from "@/lib/linked-verification-cases";
import {ArchitectureChoices} from "./ArchitectureChoices";
import {selectArchitectureLinks} from "@/lib/architecture-choices";
import { SavedDraftComparison } from "./SavedDraftComparison";
import { DraftSwitcher } from "./DraftSwitcher";
import { liveDraftContext, savedDraftContext } from "@/lib/draft-siblings";
import { buildSpecificationDeck } from "@/lib/specification-deck";
import { buildPinout, readPinout, buildReferenceBom, readReferenceBom, type BomSource } from "@/lib/reference-bom";
import { buildClaimsReview } from "@/lib/claims-review";
import { buildChangeReview } from "@/lib/change-review";
import sourceCheck from "@/lib/ais140-source-check.json";
import { buildLessonsReview } from "@/lib/lessons-review";
import { DraftSourceNav } from "./DraftSourceNav";
import { pinnedSourceLinks } from "@/lib/pinned-architecture-links";
import { Ais140DraftReview } from "./Ais140DraftReview";
import { hasAiDraftLabel, manualTitle, isNarrative } from "@/lib/document-section-heading";
import { narrativeRevision } from "@/lib/narrative-revision";
import {BomPartPicker} from "./BomPartPicker";
import { architectureSources } from "@/lib/shared-vault";
import type { SerializableJson } from "@/lib/shared-vault.functions";
import { getBusinessWorkspace } from "@/lib/business-workspace.functions";
import { buildProjectBudgetVarianceDraft } from "@/lib/project-budget-variance-draft";
import { buildProjectScheduleDraft } from "@/lib/project-schedule-draft";
import { buildProjectAssetCostDraft } from "@/lib/project-asset-cost-draft";
import { buildProjectDeliverableDependencies } from "@/lib/project-deliverable-dependencies";
import { buildProjectCycleAudit } from "@/lib/project-cycle-audit";
import { buildLifecycleIntakeSections, lifecycleIntakeOptions, lifecycleIntakeTemplates, lifecycleStagesForDraft, recommendedLifecycleDrafts } from "@/lib/lifecycle-intake-drafts";
import { createUuid } from "@/lib/id";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { readLifecycleBaseline } from '@/lib/lifecycle-baseline';
import { stageUploadAllowed } from '@/lib/stage-upload-access';
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSharedTestWorkspace } from "@/lib/shared-test.functions";
import { useCoordination } from "./SharedProjectAnalysis";
import { getSharedVaultDocuments, getSharedVaultDraft, getSharedVaultProjectOptions, getSharedVaultDocumentContext, getSharedVaultRegistration, registerSharedDocument } from "@/lib/shared-vault.functions";
import { getSharedDepartmentRoleConfiguration } from "@/lib/department-roles.functions";
import { shouldPreviewVaultDraft,approvedVaultBaselineFromHistory,attachmentRevisionOptions,latestApprovedVaultBaseline,nextArchitectureFollowUpTitle,readVaultFileId,parseVaultDraftSnapshot,savedDraftBaselineNotice,savedDraftMissingMasterIds,savedDraftReviewWarnings,setVaultDocumentParam,vaultDraftBrandingSchema,vaultDisplayDocuments,vaultRelatedRecords, type VaultDisplayDocument } from "@/lib/shared-vault";
import { beginControlledDocumentUpload,completeControlledDocumentUpload,getControlledDocumentDownload,listControlledDocumentFiles,listEngineeringOriginals } from "@/lib/controlled-documents.functions";
import { verifyControlledFileBytes } from "@/lib/controlled-file-integrity";
import type { TestMembership } from "@/lib/test-auth.functions";
import { SharedMasterSelect } from "./SharedMasterSelect";
import { DvpCaseList as DvpPreviewCases } from "./DvpCaseList";
import { AIS140DeliverableCoveragePanel, type CoverageView } from "./AIS140DeliverableCoveragePanel";
import { isSelectableMasterStatus } from "@/lib/shared-master-options";
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import { CompactFilterSelect,ResponsiveFilterBar } from "./ResponsiveFilterBar";
import { FolderKanban,Upload,ArrowLeft,Maximize2,Minimize2,RefreshCw } from "lucide-react";
import { CANONICAL_STAGE_TEMPLATES } from "@/lib/canonical-lifecycle";
import { hardwareAttachmentForRecordType } from "@/lib/record-form-catalogue";
import { buildDocumentDraft, DOCUMENT_FORMATS, draftType, persistDocumentDraftSections, restoreDocumentDraftSnapshot } from "@/lib/document-draft";
import { documentOpenItemLabel, mappedLockedRequirementCount } from "@/lib/hardware-draft-summary";
import { getProjectInputs } from "@/lib/project-inputs.functions";
import { getVerifiedProjectPcbRevisions } from "@/lib/lifecycle-workspace.functions";
import { buildSystemArchitectureDraft } from "@/lib/system-architecture-draft";
import { buildAIS140PrsDraft, normalizeAIS140PrsSnapshotSections } from "@/lib/ais140-prs-draft";
import { buildAIS140HardwareFeasibilityDraft } from "@/lib/ais140-hardware-feasibility-draft";
import { buildAIS140DatasheetDraft } from "@/lib/ais140-datasheet-draft";
import { buildAIS140KeyPartsDraft } from "@/lib/ais140-key-parts-draft";
import { buildAIS140OtaCommandDraft, hasOtaSource } from "@/lib/ais140-ota-command-draft";
import { buildAIS140InstallationGuideDraft } from "@/lib/ais140-installation-guide-draft";
import { buildFirmwareHandoff } from "@/lib/firmware-jig-handoff";
import { buildPcbReview } from "@/lib/ais140-pcb-review";
import { buildAIS140BringupProcedure } from "@/lib/ais140-bringup-procedure";
import { buildAIS140EolSopDraft } from "@/lib/ais140-eol-sop-draft";
import { isAIS140Project } from "@/lib/ais140-deliverable-coverage";
import { applyReviewedDispatchEvidence, buildHardwareRetestHistory, mergeHardwareRetestHistory, reviewUnitExecutionContext, reviewUnitMeasurements, reviewUnitRunTraceability, reviewUnitTestOriginals } from "@/lib/hardware-retest-evidence";
import { annotateHardwareDraftBlockers, applyHardwareOwnerInputs, approvedTestTolerances, bindControlledReviewDecisions, blockedTestRequirements, editableHardwareDraftFields, engineeringOriginalRecordIds, hsiDesignSourceOptions, mergeApprovedEngineeringSources, readHardwareOwnerInputs, reviewBringUpSteps, reviewEolSopStationInstructions, reviewedFixtureOptions, reviewFixtureRequirementLinks, reviewHsiCertificates, reviewHsiDesignTables, reviewJigCircuits, reviewMcuPinout, reviewStationFixtureTables, reviewTestExecutionPlan, reviewedFunctionalCriteriaSection, reviewWiredSourceValues, scopeEngineeringVariants, scopeFixtureRecords, scopeHsiDesignRecords, type HardwareOwnerInput, type HsiDesignSourceSelections } from "@/lib/hardware-engineering-sources";
import { engineeringOriginalTypes, isUnitEvidenceDraftSource, isUnitTestEvidenceRecord } from "@/lib/engineering-originals";
import { savedDraftOriginals } from "@/lib/saved-draft-originals";
import { defaultHardwareDraftDepartment, permittedHardwareDraftDepartments, hardwareCoverageSections, hardwareDraftOptions, hardwareDraftParameterLabel, hardwareReuseEvidence, isHardwareRequirementDraft, loadMasterRequirements, matchesLockedDraftLaunch, mergeHardwareRequirementFields, normalizeFrozenHardwareDraftWording, reviewHardwareRequirementCoverage, traceHardwareRequirements, type LockedDraftLaunch } from "@/lib/hardware-requirement-trace";
import { DocumentStandardViewer, type PrintableDocumentProps, type TemplateSettingsProps } from "./DocumentStandardViewer";
import { extractDocumentContent, type IngestionExtractionResult } from "@/lib/document-ingestion-extractor";
import { resolveAllEntities, type CanonicalMatchSummary } from "@/lib/document-canonical-matching";
import { CATALOGUE_FAMILY_BY_UPLOAD_TYPE, type UploadType } from "@/lib/document-upload-pilot";

type LibraryProps={documents:VaultDisplayDocument[];departmentContext:string|null;onSelectDocument:(doc:VaultDisplayDocument)=>void;onUploadFile:(file:File|null)=>void;readOnlyReason:string|undefined};
function draftFieldLabel(field:string|undefined){const value=field??"";return /^[a-z][a-zA-Z0-9]+$/.test(value)?value.replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/^./,letter=>letter.toUpperCase()):hardwareDraftParameterLabel(value);}
const kinds=[
  "D01 common-document draft index",
  "Technical document",
  "Schematic PDF",
  "Pinout schedule",
  "Fixture wiring",
  "PCB layout",
  "Gerber ZIP",
  "Panel ZIP",
  "Stencil PCB fab",
  "Mechanical STEP",
  "Mechanical drawing",
  "Prototype STL/DXF",
  "Firmware binary",
  ...engineeringOriginalTypes.unitTest,
  "Certificate",
  "BOM",
  "Supplier quotation",
  "Supplier invoice",
  "Goods receipt / delivery evidence",
  "Role / audit supporting document",
  "Standard Operating Procedure (SOP / WI)",
  "Hardware Bring-Up & Smoke Test Report",
  "Policy / procedure"
];
export function SharedDocumentVault({
  membership,
  departmentCode,
  initialDocumentId,
  embeddedProject=false,
  initialProjectId,
  onProjectSelection,
  initialDraftLaunch,
  onCloseDraftEditor,
  templateSettings,
  renderLibrary,
  onBack,
  openUploadOnMount,
  initialUploadType,
  initialUploadProfileId,
  initialUploadDepartmentCode,
  onUploadOpenConsumed,
  onOpenRequirements,
}:{
  membership:TestMembership;
  departmentCode?:string|undefined;
  initialDocumentId?:string|undefined;
  embeddedProject?:boolean;
  initialProjectId?:string|undefined;
  onProjectSelection?:(projectId:string)=>void;
  initialDraftLaunch?:LockedDraftLaunch|undefined;
  onCloseDraftEditor?:(draft?:{id:string;reference:string})=>void;
  templateSettings:TemplateSettingsProps;
  renderLibrary?:(props:LibraryProps)=>ReactNode;
  onBack?:()=>void;
  openUploadOnMount?:boolean;
  initialUploadType?:string;
  initialUploadProfileId?:string|undefined;
  initialUploadDepartmentCode?:string|undefined;
  onUploadOpenConsumed?:()=>void;
  onOpenRequirements?:(sourceRecordId:string,sourceFile:File,verifiedReference:string)=>void;
}){
  const [projectFilter,setProjectFilter]=useState(initialProjectId||"all"),[selected,setSelected]=useState(initialDocumentId||"");
  const [lockedLaunch,setLockedLaunch]=useState<LockedDraftLaunch>();
  const [expandedEditor,setExpandedEditor]=useState(false);
  const [selectedDepartmentCode,setSelectedDepartmentCode]=useState(departmentCode||membership.departmentCode||"");
  const [create,setCreate]=useState(false),[title,setTitle]=useState(""),[kind,setKind]=useState("Technical document"),[scope,setScope]=useState<"common"|"internal"|"client"|"department">("common"),[draftPreviewOpen,setDraftPreviewOpen]=useState(false),[uploadProfileId,setUploadProfileId]=useState<string|undefined>(undefined);
  const [projectId,setProjectId]=useState(""),[recordId,setRecordId]=useState(""),[draftTemplate,setDraftTemplate]=useState(""),[sourceFileId,setSourceFileId]=useState(""),[sourceFiles,setSourceFiles]=useState<{id:string;label:string}[]>([]),[sourceFilesStatus,setSourceFilesStatus]=useState<"idle"|"loading"|"ready"|"error">("idle");
  const [hsiDesignSelection, setHsiDesignSelection] = useState<Partial<Record<string, HsiDesignSourceSelections>>>({});
  const [hardwareOwnerInputs,setHardwareOwnerInputs]=useState<Record<string,Record<string,HardwareOwnerInput>>>({});
  const [priorHardwareDraft,setPriorHardwareDraft]=useState<{documentId:string;reference:string}|null>(null);
  const [pendingFile,setPendingFile]=useState<File|null>(null),[file,setFile]=useState<File|null>(null),[revision,setRevision]=useState("01"),[createdDraft,setCreatedDraft]=useState<{id:string;reference:string}|null>(null);
  const [ingestionResult,setIngestionResult]=useState<IngestionExtractionResult|null>(null),[matchSummary,setMatchSummary]=useState<CanonicalMatchSummary|null>(null),[ingestionBusy,setIngestionBusy]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [sourceDownloadError,setSourceDownloadError]=useState<{documentId:string;fileId:string;message:string}|null>(null);
  const [checkedFiles,setCheckedFiles]=useState<Record<string,number>>({});
  const registrationRequest=useRef<string|null>(null),fileInput=useRef<HTMLInputElement>(null),uploadLock=useRef(false);
  const load=useServerFn(getSharedVaultDocuments),workspace=useServerFn(getSharedTestWorkspace),coordination=useCoordination(),loadProjects=useServerFn(getSharedVaultProjectOptions),register=useServerFn(registerSharedDocument),loadRoleConfiguration=useServerFn(getSharedDepartmentRoleConfiguration);
  const begin=useServerFn(beginControlledDocumentUpload),finish=useServerFn(completeControlledDocumentUpload),list=useServerFn(listControlledDocumentFiles),download=useServerFn(getControlledDocumentDownload);
  const vaultBrowseCache = {
    retry: false,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
  } as const;
  const query=useQuery({queryKey:["shared-vault",membership.organizationId,membership.membershipId],queryFn:()=>load(),...vaultBrowseCache});
  const projectOptionsQuery=useQuery({queryKey:["shared-vault-project-options",membership.organizationId,membership.membershipId],queryFn:()=>loadProjects({data:{organizationId:membership.organizationId}}),...vaultBrowseCache});
  // Full organization snapshots are needed only while preparing/editing a document.
  // Vault browse and preview use targeted metadata/context queries instead.
  const editingDraft=create&&!draftPreviewOpen;
  const needsWorkspace = editingDraft && draftTemplate !== "PROJECT-DEPENDENCIES" && draftTemplate !== "PCB-REVIEW" && draftTemplate !== "FW-HANDOFF" && draftTemplate !== "LESSONS-REVIEW" && draftTemplate !== "ECN-REVIEW" && draftTemplate !== "SPEC-DECK" && draftTemplate !== "CLAIMS-REVIEW" && draftTemplate !== "PINOUT-REFERENCE" && draftTemplate !== "BOT-REFERENCE" && draftTemplate !== "ASSEMBLY-REFERENCE";
  const people=useQuery({queryKey:["shared-test-workspace",membership.organizationId,membership.membershipId],queryFn:()=>workspace(),enabled:needsWorkspace,retry:false,staleTime:300_000,refetchOnWindowFocus:false,refetchInterval:false});
  const projectsQuery=useQuery({queryKey:["project-coordination",membership.organizationId,membership.membershipId],queryFn:()=>coordination(),enabled:needsWorkspace,retry:false,staleTime:300_000,refetchOnWindowFocus:false,refetchInterval:false});
  const roleConfiguration=useQuery({queryKey:["shared-department-roles",membership.organizationId,membership.membershipId],queryFn:()=>loadRoleConfiguration(),...vaultBrowseCache});
  const previewTarget = useRef("");
  const restoredPreview=useRef("");
  useEffect(()=>{
    if (onCloseDraftEditor || embeddedProject || membership.isClient || !initialDocumentId || restoredPreview.current) return;
    restoredPreview.current=initialDocumentId;
    if (selected===initialDocumentId && shouldPreviewVaultDraft(new URLSearchParams(window.location.search),selected)) {
      previewTarget.current=selected;
    }
  },[initialDocumentId,selected,onCloseDraftEditor,embeddedProject,membership.isClient]);
  useEffect(()=>{
    if(onCloseDraftEditor||embeddedProject) return;
    const url = new URL(window.location.href);
    setVaultDocumentParam(url,selected||undefined,draftPreviewOpen || (!!selected && previewTarget.current===selected));
    if(url.href!==window.location.href) window.history.replaceState(window.history.state,"",url);
  },[selected,onCloseDraftEditor,embeddedProject,draftPreviewOpen]);
  const fullRecords=projectsQuery.data?.records||[];
  const projects=needsWorkspace&&projectsQuery.data ? fullRecords.filter(r=>r.type==="Project"&&isSelectableMasterStatus(r.status)) : projectOptionsQuery.data?.projects||[];
  const records=needsWorkspace?fullRecords:projects;
  const documents=vaultDisplayDocuments(query.data||[],records);
  const vaultMeta=new Map(query.data?.map(row=>[row.id,row.metadata] as const));
  const projectDraftList=(id:string|undefined)=>documents.filter(d=>id && d.projectId===id).map(d=>{
    const meta=vaultMeta.get(d.id);
    return {...d,draftType:typeof meta?.["draftType"]==="string"?meta["draftType"]:null,manual:meta?.["firstSection"]===manualTitle,aiAssisted:hasAiDraftLabel(meta?.["firstSection"])};
  });
  const libraryProject=projectFilter==="all"?undefined:projects.find(project=>project.id===projectFilter);
  useEffect(()=>{
    if(!initialProjectId||projectOptionsQuery.isPending)return;
    const match=projectOptionsQuery.data?.projects.find(project=>project.id===initialProjectId||project.reference===initialProjectId);
    if(match&&projectFilter!==match.id)setProjectFilter(match.id);
  },[initialProjectId,projectOptionsQuery.data,projectOptionsQuery.isPending,projectFilter]);
  useEffect(()=>{
    onProjectSelection?.(projectFilter);
  },[onProjectSelection,projectFilter]);
  const summaryDepartments=projectOptionsQuery.data?.departments.map(d=>({id:d.id,code:d.code,name:d.name,active:d.active,leadMemberId:d.lead_member_id}))||[];
  const configuredDepartments=roleConfiguration.data?.departments||summaryDepartments;
  const manageableDepartmentCodes=membership.role==="admin"
    ?configuredDepartments.map(d=>d.code)
    :configuredDepartments.filter(d=>d.leadMemberId===membership.membershipId||roleConfiguration.data?.roles.some(r=>r.active&&r.memberIds.includes(membership.membershipId)&&r.departmentId===d.id&&r.permissions.includes("documents:manage"))||(!roleConfiguration.data&&membership.role==="department_lead"&&d.code===membership.departmentCode)).map(d=>d.code);
  const availableDepartments=configuredDepartments.filter(d=>d.active&&(membership.role==="admin"||manageableDepartmentCodes.includes(d.code)));
  const activeCode=availableDepartments.some(d=>d.code===selectedDepartmentCode)?selectedDepartmentCode:(availableDepartments[0]?.code||selectedDepartmentCode);
  const documentKindsForDepartment=activeCode.toUpperCase()==="HR"||activeCode.toUpperCase()==="HROPS"?[...kinds,"HR Letter"]:kinds;
  const department=availableDepartments.find(d=>d.code===activeCode);
  const canManage=!membership.isClient&&!!department&&(membership.role==="admin"||manageableDepartmentCodes.includes(department.code));
  const current=documents.find(d=>d.id===selected);
  const selectedProjectSummary=current?.projectId?projects.find(p=>p.id===current.projectId):undefined;
  const loadContext=useServerFn(getSharedVaultDocumentContext);
  const currentSourceId=current?.linkedRecordRefs.find(id=>id!==current.projectId)||null;
  // Project options resolve record_id as either the project itself or a source.
  // Waiting prevents a transient source-only request on direct preview reload.
  const contextReady = !(needsWorkspace ? projectsQuery : projectOptionsQuery).isPending;
  const documentContext=useQuery({queryKey:["shared-vault-document-context",membership.organizationId,membership.membershipId,current?.projectId,currentSourceId],queryFn:()=>loadContext({data:{organizationId:membership.organizationId,projectId:current?.projectId||null,recordId:currentSourceId}}),enabled:Boolean(current) && contextReady,...vaultBrowseCache});
  const loadRegistration = useServerFn(getSharedVaultRegistration);
  const registrationQuery = useQuery({
    queryKey: ["shared-vault-registration", membership.organizationId, membership.membershipId, current?.id],
    queryFn: () => loadRegistration({ data: { documentId: current!.id } }),
    enabled: Boolean(current),
    ...vaultBrowseCache,
  });
  const registration = registrationQuery.data;
  const currentProject=documentContext.data?.project||selectedProjectSummary;
  const currentRecord=documentContext.data?.source;
  const loadDraft = useServerFn(getSharedVaultDraft);
  const hasDraft = Boolean(query.data?.find(document => document.id === current?.id)?.metadata["draftType"]);
  const draftQuery = useQuery({
    queryKey: ["shared-vault-draft", membership.organizationId, membership.membershipId, current?.id, current?.updatedAt],
    queryFn: () => loadDraft({ data: { documentId: current!.id } }),
    enabled: Boolean(current && hasDraft && draftPreviewOpen),
    ...vaultBrowseCache,
    retry: (attempt, error) => attempt === 0 && /fetch failed|failed to fetch|networkerror|timed out/i.test(error.message),
  });
  const savedDraft = parseVaultDraftSnapshot(draftQuery.data);
  const sourceType = savedDraft?.templateType;
  const [comparison,setComparison]=useState({key:"",dvp:""});
  const plansForPrs=draftPreviewOpen && !membership.isClient && current?.uploadScope==="internal" &&
    ["TECH-PRS","EHW-PRS","PRS"].includes(sourceType??"")
    ? draftSiblings(projectDraftList(current.projectId).filter(d=>d.uploadScope==="internal"),selected)
        .find(group=>group.label==="DVP")?.matches : undefined;
  const comparisonKey=plansForPrs?.length
    ? JSON.stringify(["vault-dvp",membership.organizationId,membership.membershipId,current?.projectId,selected])
    : "";
  useEffect(()=>{
    if(!comparisonKey)return;
    try {
      setComparison({key:comparisonKey,dvp:sessionStorage.getItem(comparisonKey)??""});
    } catch { /* Storage is optional in private browsing. */ }
  },[comparisonKey]);
  function chooseComparison(dvp:string){
    setComparison({key:comparisonKey,dvp});
    try {
      if(dvp)sessionStorage.setItem(comparisonKey,dvp);
      else sessionStorage.removeItem(comparisonKey);
    } catch { /* Keep the current selection in memory. */ }
  }
  const comparedPlan=plansForPrs?.find(d=>comparison.key===comparisonKey&&d.id===comparison.dvp);
  const comparisonQuery=useQuery({
    queryKey:["shared-vault-draft",membership.organizationId,membership.membershipId,comparedPlan?.id,comparedPlan?.updatedAt],
    enabled:Boolean(comparedPlan),
    queryFn:()=>loadDraft({data:{documentId:comparedPlan!.id}}),
    ...vaultBrowseCache,
  });
  const comparedCases=comparedPlan ? linkedVerificationCases(savedDraft,parseVaultDraftSnapshot(comparisonQuery.data)):undefined;
  const linkedParent=savedDraft?.priorDraft && current?.projectId ? documents.find(d=>
    d.id===savedDraft.priorDraft?.documentId && d.id!==selected && d.part===savedDraft.priorDraft.reference &&
    d.projectId===current.projectId && d.uploadScope==="internal" && d.departmentId===current.departmentId):undefined;
  const sourceLinks = (sourceType==="ARCH" || sourceType==="FW-HANDOFF") && savedDraft && !membership.isClient
    ? pinnedSourceLinks(query.data ?? [],selected,savedDraft.requirementBaseline,
        savedDraft.sections.filter(s=>sourceType==="ARCH" ? ["Project architecture and BOM evidence","Source drafts"].includes(s.title) : s.title==="Department references").flatMap(s=>s.rows),sourceType)
    : [];
  const coverageViews=useRef(new Map<string,CoverageView>());
  const [coveragePreview,setCoveragePreview]=useState("");

  function closePreview() {
    setDraftPreviewOpen(false);
    if (coveragePreview===selected) setSelected("");
    setCoveragePreview("");
  }
  const [sourceTrail,setSourceTrail] = useState<{from:string;to:string;label:string}[]>([]);
  const sourceReturn=sourceTrail.at(-1);
  function openPinnedDraft(id:string, back=false,returnLabel?:string) {
    setSourceTrail(trail=>back ? trail.slice(0,-1) : [...(trail.at(-1)?.to===selected?trail:[]),{from:selected,to:id,label:returnLabel??(sourceType==="ARCH"?"SAR":"firmware handoff")}]);
    if (coveragePreview===selected) setCoveragePreview(id);
    previewTarget.current=id;
    setSelected(id);
    setNotice("");
  }
  const draftBranding = savedDraft?.branding ?? templateSettings;
  const draftOriginals=current?.uploadScope==="internal" ? savedDraftOriginals(savedDraft) : [];
  const printableDraft=savedDraft?restoreDocumentDraftSnapshot(
    savedDraft.templateType === "TECH-PRS"
      ? { ...savedDraft, sections: normalizeAIS140PrsSnapshotSections(savedDraft.sections) }
      : savedDraft,
  ):undefined;
  const fixtureSources = savedDraft?.templateType === "STATION-WIRING"
    ? savedDraft.sections.find(section => section.title === "Approved engineering sources")?.rows.filter(([kind]) => kind === "FIXTURE") ?? [] : [];
  const fixtureOriginals = draftOriginals.filter(original => original.fileName && fixtureSources.some(([, , source]) =>
    source?.startsWith(`${original.label} · Rev ${original.revision} · `)));
  const evidenceOriginalsForDownload = savedDraft?.templateType === "UNIT-EVIDENCE"
    ? draftOriginals.filter(({label}) => label.startsWith("Unit evidence original · ") || label.endsWith(" · Firmware used")) : [];
  const draftPackage = fixtureOriginals.length ? {label:"Station Wiring", slug:"station-wiring", folder:"fixture-originals", originals:fixtureOriginals}
    : evidenceOriginalsForDownload.length ? {label:"Unit Evidence", slug:"unit-evidence", folder:"unit-originals", originals:evidenceOriginalsForDownload}
    : undefined;
  async function copyDraftLink() {
    if(!current)return;
    const link = new URL(window.location.pathname,window.location.origin);
    setVaultDocumentParam(link,current.id,true);
    link.searchParams.set("workspace","vault");
    if(current.projectId) link.searchParams.set("vaultProject",current.projectId);
    setError("");
    try {
      await navigator.clipboard.writeText(link.href);
      setNotice("Draft link copied. The recipient needs permission to open it.");
    } catch {
      setError("Clipboard access is unavailable. Copy the draft link from the address bar.");
    }
  }
  async function downloadOriginal(fileId:string,draftDocumentId?:string) {
    setBusy(true);
    setError("");
    setSourceDownloadError(null);
    setCheckedFiles(previous=>{const next={...previous};delete next[fileId];return next});
    try {
      const result=await download({data:{fileId,...(draftDocumentId?{draftDocumentId}:{})}});
      const response=await fetch(result.url,{cache:"no-store",credentials:"omit"});
      if(!response.ok)throw new Error("Original unavailable. Retry the download.");
      const bytes=await response.arrayBuffer();
      await verifyControlledFileBytes(bytes,{size_bytes:result.sizeBytes,checksum:result.checksum});
      const url=URL.createObjectURL(new Blob([bytes],{type:"application/octet-stream"}));
      const link=document.createElement("a");
      link.href=url;
      link.download=result.originalName;
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),30000);
      setCheckedFiles(previous=>({...previous,[fileId]:bytes.byteLength}));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Download unavailable.";
      if (draftDocumentId) {
        setSourceDownloadError({documentId:draftDocumentId,fileId,
          message:message.includes("FILE_ACCESS_DENIED") ? "Your role can view this draft but needs access to the source document to download the original." : message});
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }
  async function exportHardwareWorkbook() {
    if (!current || !savedDraft) return;
    setError("");
    try {
      const { buildHardwareDraftWorkbook, buildHsiDraftWorkbook } = await import("@/lib/hardware-draft-xlsx");
      const hsi = savedDraft.templateType === "HSI";
      const bytes = (hsi ? buildHsiDraftWorkbook : buildHardwareDraftWorkbook)(savedDraft, current.title, {
        company: draftBranding.companyName,
        logoImage: draftBranding.logoImage,
        classification: savedDraft.classification,
        ...(printableDocument ? { documentId: printableDocument.documentId, revision: printableDocument.revision,
          ...(printableDocument.preparedBy ? { registration: { name: printableDocument.preparedBy.name, date: printableDocument.preparedBy.date } } : {}) } : {}),
      });
      const url = URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(current.part || current.id).replace(/[^\w.-]/g, "_")}-${hsi ? "hsi" : "bring-up"}-draft.xlsx`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The workbook export failed.");
    }
  }

  async function exportDraftPackage() {
    if (!current || !printableDocument || !printableDraft || !draftPackage) return;
    setBusy(true);
    setError("");
    try {
      const [{buildDraftDocx}, {strToU8, zipSync}] = await Promise.all([import("@/lib/document-draft-docx"), import("fflate")]);
      const reference = printableDocument.documentId.replace(/[^\w.-]/g, "_");
      const entries: Record<string, Uint8Array> = {
        [`${reference}-draft.docx`]: buildDraftDocx(printableDocument, printableDraft, draftBranding),
      };
      const manifest = [];
      for (const original of draftPackage.originals) {
        const signed = await download({data:{fileId:original.fileId,draftDocumentId:current.id}});
        const response = await fetch(signed.url, {cache:"no-store"});
        if (!response.ok) throw new Error(`Could not download ${signed.originalName}.`);
        const bytes = await response.arrayBuffer();
        await verifyControlledFileBytes(bytes, {size_bytes:signed.sizeBytes,checksum:original.checksum});
        const name = signed.originalName.replace(/[^\w.-]/g, "_");
        const path = `${draftPackage.folder}/${original.fileId}-${name}`;
        entries[path] = new Uint8Array(bytes);
        manifest.push({path, reference:original.label, revision:original.revision, documentId:original.documentId,
          fileId:original.fileId, sha256:original.checksum});
      }
      entries[`${draftPackage.folder}.json`] = strToU8(JSON.stringify(manifest,null,2));
      const archive = zipSync(entries, {level:0});
      const url = URL.createObjectURL(new Blob([Uint8Array.from(archive).buffer], {type:"application/zip"}));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${reference}-${draftPackage.slug}-draft.zip`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setError(error instanceof Error ? error.message : `The ${draftPackage.label} package could not be downloaded.`);
    } finally {
      setBusy(false);
    }
  }
  const savedDraftStage=savedDraftContext(savedDraft);
  const requirementDraftState = savedDraft?.requirementBaseline
    ? `Requirements baseline: Approved / frozen · Rev ${savedDraft.requirementBaseline.revision}`
    : current?.requirementRevision !== undefined
      ? `Requirements baseline: Approved / frozen · Rev ${current.requirementRevision}`
      : current && ["PROJECT-AUDIT","PROJECT-DEPENDENCIES"].includes(String(query.data?.find(row=>row.id===current.id)?.metadata["draftType"]))
        ? "Project register · Check individual document references for baseline revisions."
        : "Requirements baseline: Not linked to this draft";
  const savedSnapshotSections = current?.autoDraftSnapshot
    ? (() => {
        const sections = current.autoDraftSnapshot!.requirementBaseline
          ? normalizeFrozenHardwareDraftWording(
              { sections: current.autoDraftSnapshot!.sections },
              current.autoDraftSnapshot!.requirementBaseline,
            ).sections
          : current.autoDraftSnapshot!.sections;
        return current.autoDraftSnapshot!.templateType === "TECH-PRS"
          ? normalizeAIS140PrsSnapshotSections(sections)
          : sections;
      })()
    : [];
  const printableDocument: PrintableDocumentProps | undefined = current && savedDraft ? {
    documentId: current.part || current.id,
    title: current.title,
    stage: savedDraftStage,
    project: savedDraft.projectReference || (savedDraft.projectRecordId ? "Project reference not captured" : "Common / unlinked"),
    revision: `Rev ${current.revision || "01"}`,
    date: "Not effective · unissued",
    status: "Draft · Unissued",
    ...(registration ? { preparedBy: {name:registration.by || "Name unavailable",role:"Draft registrant",
      date:new Intl.DateTimeFormat("en-IN", {dateStyle:"medium", timeZone:"Asia/Kolkata"}).format(new Date(registration.at)),
      status:"Pending" as const} } : {}),
  } : undefined;
  const stageCode=(value:string|undefined)=>value?.match(/(?:^|\b)((?:G[0-9]|CM|CL|INT|RM|HW|FW|SW|QA|C)_[0-9]{2}|C[0-9]{2})(?:\b|$)/)?.[1];
  const projectStageCode=stageCode(currentProject?.fields["currentStage"]||currentProject?.fields["lifecycleStage"]||currentProject?.fields["stage"]);
  const revisionStages=readLifecycleBaseline(currentProject?.fields['lifecycleBaseline'])?.stages ?? CANONICAL_STAGE_TEMPLATES.map(stage=>({code:stage.stageCode,prerequisites:stage.prerequisites}));
  const draftTitle=current?.title.toLowerCase()||"";
  const summaryType = current && vaultMeta.get(current.id)?.["draftType"];
  const summaryStage = current && vaultMeta.get(current.id)?.["draftStage"];
  const draftTemplateType=current?.autoDraftSnapshot?.templateType||savedDraft?.templateType||(typeof summaryType==="string" && summaryType)||lifecycleIntakeOptions.find(option=>draftTitle.includes(option.label.toLowerCase())||draftTitle.includes(option.shortLabel.toLowerCase()))?.type;
  const inferredDraftStage=draftTemplateType?lifecycleStagesForDraft(draftTemplateType).find(code=>stageUploadAllowed(revisionStages,projectStageCode||'',code,documentContext.data?.taskStageCodes||[])):undefined;
  const recordStageCode=[
    currentRecord?.fields["recordStage"],currentRecord?.fields["stageCode"],currentRecord?.fields["lifecycleStage"],
    currentRecord?.fields["stage"],current?.autoDraftSnapshot?.projectStage,savedDraft?.projectStage,typeof summaryStage==="string" ? summaryStage : undefined,
  ].map(value=>stageCode(value??undefined)).find((code):code is string=>Boolean(code))||inferredDraftStage||hardwareAttachmentForRecordType(currentRecord?.type||"")?.stageCode;
  const stageAllowsRevision=!currentProject||stageUploadAllowed(revisionStages,projectStageCode||'',recordStageCode||'',documentContext.data?.taskStageCodes||[]);
  const canUpload=!!current&&availableDepartments.some(d=>d.id===current.departmentId)&&(membership.role==="admin"||current.departmentId===department?.id);
  const canUploadAtStage=canUpload&&stageAllowsRevision;
  // A direct preview needs its author and frozen snapshot, not the attachment list behind it.
  const showRevisions=!!current && !(hasDraft && (draftPreviewOpen || previewTarget.current===selected));
  const files=useQuery({queryKey:["controlled-files",membership.organizationId,membership.membershipId,selected],queryFn:()=>list({data:{documentId:selected}}),enabled:showRevisions,...vaultBrowseCache});
  function refreshVault() {
    void query.refetch();
    void projectOptionsQuery.refetch();
    void roleConfiguration.refetch();
    if (current) {
      void documentContext.refetch();
      void registrationQuery.refetch();
      if(showRevisions)void files.refetch();
      if (hasDraft && draftPreviewOpen) void draftQuery.refetch();
    }
  }
  const citedFileId = selected && typeof window !== "undefined"
    ? readVaultFileId(new URLSearchParams(window.location.search), selected)
    : undefined;
  const revisions=attachmentRevisionOptions(files.data||[]);
  const latestOriginal=files.data?.find(item=>!item.superseded_at&&item.originalAvailable);
  const canImportSor=!!onOpenRequirements&&!!current&&!!currentRecord&&["Enquiry","Opportunity"].includes(currentRecord.type)&&/sor|rfq|requirement|spec/i.test(`${current.title} ${current.type} ${latestOriginal?.original_name||""}`);
  const nativeSourceRequired=kind==="Panel ZIP"||kind==="Stencil PCB fab";
  const selectedDraftProject=projects.find(record=>record.id===projectId);
  const selectedDraftSource=records.find(record=>record.id===recordId&&record.type!=="Project");
  const waveformOriginal = kind === "Unit test waveform";
  const waveformSourceMissing = waveformOriginal && (scope !== "internal" || !selectedDraftSource ||
    !isUnitTestEvidenceRecord(selectedDraftSource.type) || !selectedDraftSource.fields["revision"]);
  const stringFields=(fields:Record<string,unknown>)=>Object.fromEntries(Object.entries(fields).filter((entry):entry is [string,string]=>typeof entry[1]==="string"));
  const inferredDraftType=draftType(`${title} ${selectedDraftSource?.type||""}`,selectedDraftSource?.reference||kind);
  const activeDraftType=draftTemplate||inferredDraftType;
  const hardwareTemplate = activeDraftType && isHardwareRequirementDraft(activeDraftType) ? activeDraftType : undefined;
  const changeReview = activeDraftType === "ECN-REVIEW";
  const claimsReview = activeDraftType==="CLAIMS-REVIEW";
  const combinedBom = activeDraftType==="ASSEMBLY-REFERENCE";
  const pinoutReference=activeDraftType==="PINOUT-REFERENCE";
  const referenceBom = pinoutReference || combinedBom || activeDraftType==="BOT-REFERENCE";
  const [bomSource,setBomSource]=useState<BomSource>();
  const [bomWarning,setBomWarning]=useState("");
  const bomRequest=useRef(0);
  useEffect(()=>{bomRequest.current++;setBomSource(undefined);setBomWarning("")},[activeDraftType,selectedDraftProject?.id,create]);
  const specificationDeck=activeDraftType==="SPEC-DECK";
  const controlledReview = specificationDeck || referenceBom || claimsReview || changeReview || activeDraftType === "LESSONS-REVIEW";
  const firmwareHandoff = activeDraftType === "FW-HANDOFF";
  const pcbReview = activeDraftType === "PCB-REVIEW";
  const trackerProcedure = activeDraftType === "BRINGUP-SOP" && Boolean(selectedDraftProject && isAIS140Project(selectedDraftProject.reference, selectedDraftProject.title));
  const eolSopDraft = activeDraftType === "EOL-SOP";
  const ais140EolSopTemplate = eolSopDraft && Boolean(selectedDraftProject &&
    isAIS140Project(selectedDraftProject.reference, selectedDraftProject.title));
  // The guided project flow opens TECH-PRS for cross-track projects. When the
  // approved sheet contains the AIS140 Amendment 3 tracker requirement, route
  // that same launch through the AIS140 hardware PRS builder below instead of
  // emitting the generic three-field PRS shell. Non-AIS140 TECH-PRS drafts
  // continue through the normal lifecycle-intake template.
  const ais140PrsTemplate = activeDraftType === "EHW-PRS" || activeDraftType === "TECH-PRS";
  const ais140DatasheetTemplate = activeDraftType === "DATASHEET";
  const ais140KeyPartsTemplate = activeDraftType === "KEY-PARTS";
  const ais140OtaGuideTemplate = activeDraftType === "OTA-GUIDE";
  const ais140InstallationGuideTemplate = activeDraftType === "AIS140-INSTALL-GUIDE";
  const unitEvidenceDraft = hardwareTemplate === "UNIT-EVIDENCE";
  const lockedDraftOwners = (lockedLaunch || unitEvidenceDraft) && hardwareTemplate
    ? permittedHardwareDraftDepartments(hardwareTemplate,availableDepartments.map(d=>d.code)) : undefined;
  const ownerUnavailable = Boolean(lockedDraftOwners && !lockedDraftOwners.includes(activeCode));
  const unrelatedUnitSource = unitEvidenceDraft && !!recordId && (!selectedDraftSource ||
    !isUnitEvidenceDraftSource(selectedDraftSource.type));
  const intakeTemplate = Boolean(activeDraftType && lifecycleIntakeTemplates.has(activeDraftType));
  const architectureTemplate = activeDraftType === "ARCH";
  const ais140OtaProjectMismatch = ais140OtaGuideTemplate && Boolean(selectedDraftProject) &&
    !isAIS140Project(selectedDraftProject!.reference, selectedDraftProject!.title);
  const ais140InstallationProjectMismatch = ais140InstallationGuideTemplate && Boolean(selectedDraftProject) &&
    !isAIS140Project(selectedDraftProject!.reference, selectedDraftProject!.title);
  const ais140KeyPartsProjectMismatch = ais140KeyPartsTemplate && Boolean(selectedDraftProject) &&
    !isAIS140Project(selectedDraftProject!.reference, selectedDraftProject!.title);
  const scopeBlocksDraft = Boolean(((hardwareTemplate || intakeTemplate || controlledReview || firmwareHandoff || pcbReview || trackerProcedure || eolSopDraft || architectureTemplate || activeDraftType === "DVP-PLAN" || ais140PrsTemplate || ais140DatasheetTemplate || ais140KeyPartsTemplate || ais140OtaGuideTemplate || ais140InstallationGuideTemplate) && scope !== "internal") || (ais140OtaGuideTemplate && !hasOtaSource) || ais140OtaProjectMismatch || ais140KeyPartsProjectMismatch || ais140InstallationProjectMismatch);
  const selectedStage = stageCode(selectedDraftProject?.fields["currentStage"] || selectedDraftProject?.fields["lifecycleStage"] || selectedDraftProject?.fields["stage"]);
  const suggestedTemplates = scope === "internal" && !priorHardwareDraft ? recommendedLifecycleDrafts(selectedStage ?? undefined) : [];
  const scheduleTemplate = activeDraftType === "PROJECT-SCHEDULE";
  const readsRequirements = !scopeBlocksDraft && Boolean(hardwareTemplate || intakeTemplate || scheduleTemplate || architectureTemplate || ais140PrsTemplate || activeDraftType === "DVP-PLAN" || ais140DatasheetTemplate || ais140KeyPartsTemplate || ais140OtaGuideTemplate || ais140InstallationGuideTemplate || controlledReview || firmwareHandoff || pcbReview || trackerProcedure || ais140EolSopTemplate);
  const needsCatalogue = Boolean(hardwareTemplate || intakeTemplate);
  const readInputs = useServerFn(getProjectInputs);
  const readPcbRevisions = useServerFn(getVerifiedProjectPcbRevisions);
  const viewBaseline = current?.uploadScope === "internal" ? savedDraft?.requirementBaseline : undefined;
  // A Vault preview is a frozen document snapshot. Re-fetching every project
  // requirements sheet just to paint that snapshot adds a large response and
  // can misleadingly make an already approved baseline look pending. Load the
  // current sheet set only while creating a new draft, where fresh inputs are
  // needed to build or validate it.
  const baselineQuery = useQuery({queryKey:["project-inputs",membership.organizationId,membership.membershipId],queryFn:()=>readInputs(),enabled:editingDraft&&readsRequirements&&Boolean(selectedDraftProject)});
  const baselineNotice = viewBaseline && !baselineQuery.isFetching && (baselineQuery.data || baselineQuery.isError)
    ? savedDraftBaselineNotice(viewBaseline, baselineQuery.isError ? [] : baselineQuery.data?.sheets ?? []) : undefined;
  const missingSavedMasterIds = baselineQuery.isFetching || baselineQuery.isError
    ? [] : savedDraftMissingMasterIds(savedDraft, baselineQuery.data?.sheets ?? []);
  const reviewWarningsChecked = people.isSuccess;
  const reviewWarnings = current?.uploadScope === "internal" && savedDraft && reviewWarningsChecked
    ? savedDraftReviewWarnings(savedDraft, (people.data?.records ?? []).map(record => ({
      id:record.id,reference:record.reference,title:record.title,type:record.record_type,status:record.status,
      fields:stringFields(record.fields),
    })), people.data?.approvals ?? []) : [];
  const catalogueQuery = useQuery({queryKey:["master-requirement-catalogue"],queryFn:loadMasterRequirements,enabled:editingDraft&&needsCatalogue,staleTime:Infinity});
  const includeReuseEvidence = Boolean(hardwareTemplate && selectedDraftProject && scope === "internal");
  const reusablePcbQuery = useQuery({
    queryKey:["draft-verified-pcb-revisions",membership.organizationId,membership.membershipId,projectId],
    queryFn:()=>readPcbRevisions({data:{projectId}}),
    enabled:editingDraft&&includeReuseEvidence,
  });
  const baseline = readsRequirements && selectedDraftProject && baselineQuery.data
    ? latestApprovedVaultBaseline(baselineQuery.data.sheets, selectedDraftProject.id) ??
      approvedVaultBaselineFromHistory(baselineQuery.data.sheets,
        [...(baselineQuery.data.events ?? []), ...(baselineQuery.data.approvedBaselines ?? [])],
        documents, selectedDraftProject.id)
    : undefined;
  const currentProjectRequirementSheet = baselineQuery.data?.sheets.find(sheet => sheet.project_record_id === selectedDraftProject?.id);
  const historicalBaselineNotice = baseline && currentProjectRequirementSheet && currentProjectRequirementSheet.status !== "Approved"
    ? savedDraftBaselineNotice({
      sheetId: baseline.id, sourceRecordId: baseline.source_record_id, projectRecordId: baseline.project_record_id!,
      revision: baseline.revision, version: baseline.version, scope: baseline.scope,
    }, baselineQuery.data?.sheets ?? [])
    : undefined;
  const requiresApprovedRequirementsBaseline = Boolean(
    architectureTemplate || ais140PrsTemplate || activeDraftType === "DVP-PLAN" ||
    ais140DatasheetTemplate || ais140KeyPartsTemplate || ais140OtaGuideTemplate ||
    ais140InstallationGuideTemplate || controlledReview || firmwareHandoff || pcbReview || trackerProcedure || ais140EolSopTemplate,
  );
  const baselineUnavailable = Boolean(
    requiresApprovedRequirementsBaseline && selectedDraftProject && !baselineQuery.isPending &&
    !baselineQuery.isFetching && !baseline,
  );
  const changedLaunchBaseline = Boolean(lockedLaunch && (
    scope !== "internal" || projectId !== lockedLaunch.projectId || activeDraftType !== lockedLaunch.type ||
    !baselineQuery.isPending && !baselineQuery.isFetching &&
    !matchesLockedDraftLaunch(lockedLaunch,baseline)));
  const intakeSheet = intakeTemplate && selectedDraftProject ? baseline ?? baselineQuery.data?.sheets.find(sheet=>sheet.project_record_id===selectedDraftProject.id) : undefined;
  const tracePending = Boolean(readsRequirements && selectedDraftProject && (
    baselineQuery.isPending || baselineQuery.isFetching || needsCatalogue && (catalogueQuery.isPending || catalogueQuery.isFetching) ||
    includeReuseEvidence && (reusablePcbQuery.isPending || reusablePcbQuery.isFetching)
  ));
  const trace = baseline && hardwareTemplate ? traceHardwareRequirements(baseline,catalogueQuery.data??[],hardwareTemplate) : [];
  const requirementCoverage = baseline && hardwareTemplate && catalogueQuery.data
    ? reviewHardwareRequirementCoverage(baseline,catalogueQuery.data,hardwareTemplate) : [];
  const internalHardwareDraft = Boolean(hardwareTemplate && selectedDraftProject && scope === "internal");
  const readsEngineering = internalHardwareDraft || Boolean(
    (architectureTemplate || eolSopDraft) && selectedDraftProject && scope === "internal",
  );
  // Derive from the actor-scoped queries so an approval refresh cannot leave a stale copy.
  const draftEngineering = {
    data: editingDraft && readsEngineering && people.isSuccess && projectsQuery.isSuccess
      ? {records:people.data.records,approvals:people.data.approvals,projectRecords:projectsQuery.data.records}
      : undefined,
    isPending:people.isPending||projectsQuery.isPending,
    isFetching:people.isFetching||projectsQuery.isFetching,
    isError:people.isError||projectsQuery.isError,
  };
  const explicitSource = selectedDraftSource && !hardwareTemplate && !intakeTemplate && !eolSopDraft
    ? {reference:selectedDraftSource.reference,fields:stringFields(selectedDraftSource.fields)} : undefined;
  const draft = buildDocumentDraft(title,selectedDraftSource?.reference||kind,explicitSource,selectedDraftProject?{reference:selectedDraftProject.reference,fields:stringFields(selectedDraftProject.fields)}:undefined,activeDraftType);
  // Coordination deliberately projects a small summary. Use the actor-scoped
  // operational records for provenance and actual approved engineering fields.
  const coordinatedProjectByRecord = new Map<string, string[]>();
  for (const record of draftEngineering.data?.projectRecords ?? []) {
    const linkedProject = record.fields["projectId"];
    if (linkedProject) coordinatedProjectByRecord.set(record.id, [...(coordinatedProjectByRecord.get(record.id) ?? []), linkedProject]);
  }
  const engineeringRecords = readsEngineering ? (draftEngineering.data?.records ?? []).map(record=>({
    id:record.id, reference:record.reference, title:record.title, type:record.record_type,
    status:record.status, area:availableDepartments.find(department=>department.id===record.department_id)?.code,
    fields:stringFields(record.fields),
  })) : [];
  const relatedEngineeringRecords=readsEngineering
    ? bindControlledReviewDecisions(vaultRelatedRecords([...projects,...engineeringRecords.filter(record=>record.type!=="Project")],projectId,coordinatedProjectByRecord),draftEngineering.data?.approvals ?? []) : [];
  const variantScope = scopeEngineeringVariants(relatedEngineeringRecords, trace, recordId);
  const hsiSelections = hsiDesignSelection[projectId];
  const usesStationFixture = internalHardwareDraft && (hardwareTemplate === "BRINGUP-MATRIX" || hardwareTemplate === "STATION-WIRING");
  const fixtureChoices = hardwareTemplate === "STATION-WIRING" || eolSopDraft ? reviewedFixtureOptions(variantScope.records) : [];
  const relatedOptions = eolSopDraft || !create || !projectId || (scope !== "internal" && scope !== "client") ? [] : vaultRelatedRecords(records,projectId)
    .filter(record => isSelectableMasterStatus(record.status) &&
      (!waveformOriginal || isUnitTestEvidenceRecord(record.type)) &&
      (!unitEvidenceDraft || isUnitEvidenceDraftSource(record.type)) &&
      !fixtureChoices.some(option => option.value === record.id))
    .map(record => ({value:record.id,label:record.reference + " · " + record.title}));
  const scopedEngineeringRecords = internalHardwareDraft && hardwareTemplate === "HSI"
    ? scopeHsiDesignRecords(variantScope.records, recordId, hsiSelections)
    : usesStationFixture ? scopeFixtureRecords(variantScope.records, recordId) : variantScope.records;
  const retestHistory = hardwareTemplate === "UNIT-EVIDENCE" ? buildHardwareRetestHistory(relatedEngineeringRecords,baseline,recordId) : undefined;
  const originalRecordIds = [...new Set([
    ...engineeringOriginalRecordIds(scopedEngineeringRecords, hardwareTemplate === "HSI" || hardwareTemplate === "BRINGUP-MATRIX" || hardwareTemplate === "UNIT-EVIDENCE", hardwareTemplate === "HSI"),
    ...(retestHistory?.evidenceRuns.map(run => run.id) ?? []),
  ])].sort();
  const readEngineeringOriginals = useServerFn(listEngineeringOriginals);
  const engineeringOriginals = useQuery({
    queryKey:["draft-engineering-originals",membership.organizationId,membership.membershipId,projectId,originalRecordIds],
    queryFn:async()=>{
      const batches = Array.from({length:Math.ceil(originalRecordIds.length/50)},(_,index)=>originalRecordIds.slice(index*50,(index+1)*50));
      return (await Promise.all(batches.map(recordIds=>readEngineeringOriginals({data:{projectId,recordIds}})))).flat();
    },
    enabled:editingDraft&&originalRecordIds.length>0,
  });
  const engineeringPending=readsEngineering&&(draftEngineering.isPending||draftEngineering.isFetching||
    originalRecordIds.length>0&&(engineeringOriginals.isPending||engineeringOriginals.isFetching));
  const engineeringDraft = internalHardwareDraft
    ? mergeApprovedEngineeringSources(draft,scopedEngineeringRecords,undefined,engineeringOriginals.data??[]) : draft;
  const wiringMatrix = usesStationFixture ? reviewJigCircuits(scopedEngineeringRecords) : undefined;
  const fixtureTrace = wiringMatrix && baseline && catalogueQuery.data ? traceHardwareRequirements(baseline,catalogueQuery.data,"STATION-WIRING") : [];
  const fixtureLinks = wiringMatrix ? reviewFixtureRequirementLinks(wiringMatrix,baseline,fixtureTrace) : undefined;
  const pinoutMatrix = internalHardwareDraft && hardwareTemplate === "HSI" ? reviewMcuPinout(scopedEngineeringRecords) : undefined;
  const stationTables = wiringMatrix ? reviewStationFixtureTables(scopedEngineeringRecords, wiringMatrix) : [];
  const selectedSopFixture = eolSopDraft && fixtureChoices.some(option => option.value === recordId);
  const sopTables = eolSopDraft ? reviewEolSopStationInstructions(variantScope.records, recordId) : [];
  const procedure = internalHardwareDraft && hardwareTemplate === "BRINGUP-MATRIX" ? reviewBringUpSteps(variantScope.records,recordId) : undefined;
  const analogRequirements = trace.filter(row => row.id === "INT-0083" && !row.missing);
  const analogCount = new Set(analogRequirements.map(row => row.value));
  const count = analogCount.size === 1 ? analogRequirements[0]?.value.match(/^(\d+)(?:\s+(?:inputs?|channels?))?$/i)?.[1] : undefined;
  const hsiSources = internalHardwareDraft && hardwareTemplate === "HSI" ? hsiDesignSourceOptions(variantScope.records) : [];
  const hsiDesignTables = internalHardwareDraft && hardwareTemplate === "HSI"
    ? reviewHsiDesignTables(variantScope.records, recordId, count === undefined ? undefined : { count:Number(count), source:analogRequirements[0]!.source }, hsiSelections, trace) : [];
  const certificates = internalHardwareDraft && hardwareTemplate === "HSI"
    ? reviewHsiCertificates(relatedEngineeringRecords,baseline,trace,engineeringOriginals.data??[],undefined,scopedEngineeringRecords) : undefined;
  const reviewedSections = [certificates,variantScope.rows.length ? {title:"Engineering source applicability", ...variantScope} : undefined,wiringMatrix,fixtureLinks,pinoutMatrix,procedure,...stationTables,...hsiDesignTables].filter(section=>section!==undefined);
  const draftWithMatrix = reviewedSections.length ? {
    ...engineeringDraft,
    missingFields:[...engineeringDraft.missingFields,...reviewedSections.flatMap(section=>section.missingFields)],
    sections:[...engineeringDraft.sections,...reviewedSections.map(({title,rows})=>({title,rows}))],
  } : engineeringDraft;
  const mappedDraft = trace.length ? mergeHardwareRequirementFields(draftWithMatrix,trace) : draftWithMatrix;
  const ownerInputScope = `${scope}:${projectId}:${recordId}:${hardwareTemplate ?? ""}`;
  const ownerInputs = hardwareOwnerInputs[ownerInputScope] ?? {};
  const ownerFields = internalHardwareDraft ? editableHardwareDraftFields(mappedDraft) : [];
  const incompleteOwnerInput = ownerFields.some(({field})=>{
    const input=ownerInputs[field];
    return Boolean(input?.value.trim()) !== Boolean(input?.reference.trim());
  });
  const authoredDraft = ownerFields.length ? applyHardwareOwnerInputs(mappedDraft,ownerInputs) : mappedDraft;
  const pcbRevisions = includeReuseEvidence ? reusablePcbQuery.data ?? [] : [];
  const pcbEvidence = hardwareReuseEvidence(trace, pcbRevisions.filter(asset => asset.status === "verified"),
    pcbRevisions.filter(asset => asset.status === "unverified"));
  const withPcbEvidence = pcbEvidence.rows.length ? {
    ...authoredDraft,
    missingFields:[...new Set([...authoredDraft.missingFields,...pcbEvidence.missingFields])],
    sections:[...authoredDraft.sections,{title:pcbEvidence.title,rows:pcbEvidence.rows}],
  } : authoredDraft;
  const evidenceOriginals = retestHistory?.evidenceRuns.length ? reviewUnitTestOriginals(retestHistory.evidenceRuns, engineeringOriginals.data ?? []) : undefined;
  const unitTestTrace = retestHistory && baseline && catalogueQuery.data ? traceHardwareRequirements(baseline,catalogueQuery.data,"BRINGUP-MATRIX") : [];
  const unitTestPlan = retestHistory && baseline ? reviewTestExecutionPlan(relatedEngineeringRecords,baseline,unitTestTrace) : undefined;
  const unitLimits = unitTestPlan && baseline ? approvedTestTolerances(relatedEngineeringRecords,baseline,unitTestTrace,
    blockedTestRequirements([...withPcbEvidence.sections,reviewWiredSourceValues(unitTestTrace,scopedEngineeringRecords)])) : undefined;
  const unitMeasurements = retestHistory?.evidenceRuns.length ? reviewUnitMeasurements(retestHistory.evidenceRuns,baseline,
    unitTestPlan?.rows ?? [],engineeringOriginals.data ?? [],new Map(unitTestTrace.filter(row=>row.section === "Test Parameters").map(row=>[row.id,row.unit])),
    unitTestPlan?.functionalRows ?? [],unitLimits?.acceptedLimits ?? []) : undefined;
  const historyDraft = retestHistory ? mergeHardwareRetestHistory(withPcbEvidence,
    applyReviewedDispatchEvidence(retestHistory,unitMeasurements),evidenceOriginals) : withPcbEvidence;
  const unitExecution = retestHistory?.evidenceRuns.length ? reviewUnitExecutionContext(retestHistory.evidenceRuns,variantScope.records,engineeringOriginals.data ?? []) : undefined;
  const unitTraceability = retestHistory?.evidenceRuns.length ? reviewUnitRunTraceability(retestHistory.evidenceRuns,variantScope.records) : undefined;
  const draftWithHistory = evidenceOriginals && unitMeasurements && unitExecution && unitTraceability ? {
    ...historyDraft,
    missingFields: [...historyDraft.missingFields, ...evidenceOriginals.missingFields, ...unitMeasurements.missingFields, ...unitExecution.missingFields, ...unitTraceability.missingFields],
    sections: [...historyDraft.sections, evidenceOriginals, unitTraceability, unitExecution, ...unitMeasurements.sections],
  } : historyDraft;
  const wired = reviewWiredSourceValues(trace,scopedEngineeringRecords);
  const draftWithWiredComparison = wired.rows.length ? {
    ...draftWithHistory,
    missingFields:[...draftWithHistory.missingFields,...wired.missingFields],
    sections:[...draftWithHistory.sections,{title:wired.title,rows:wired.rows}],
  } : draftWithHistory;
  const tolerances = hardwareTemplate === "BRINGUP-MATRIX" && baseline && internalHardwareDraft
    ? approvedTestTolerances(relatedEngineeringRecords,baseline,trace,blockedTestRequirements(draftWithWiredComparison.sections)) : undefined;
  const testPlan = hardwareTemplate === "BRINGUP-MATRIX" && baseline && internalHardwareDraft
    ? reviewTestExecutionPlan(relatedEngineeringRecords,baseline,trace) : undefined;
  const draftWithTolerances = tolerances && testPlan ? {
    ...draftWithWiredComparison,
    missingFields:[...draftWithWiredComparison.missingFields,...tolerances.missingFields,...testPlan.missingFields],
    sections:[...draftWithWiredComparison.sections,
      {title:testPlan.title,rows:testPlan.rows},
      ...(testPlan.functionalRows.length ? [{title:reviewedFunctionalCriteriaSection,rows:testPlan.functionalRows}] : []),
      ...(tolerances.rows.length ? [{title:tolerances.title, rows:tolerances.rows}] : []),
      ...(tolerances.withheldRows.length ? [{title:"Withheld test tolerances", rows:tolerances.withheldRows}] : []),
    ],
  } : draftWithWiredComparison;
  const intake = intakeSheet && activeDraftType && catalogueQuery.data ? buildLifecycleIntakeSections(activeDraftType,intakeSheet,catalogueQuery.data) : undefined;
  const [sarPins,setSarPins]=useState<Record<string,string>>({});
  const eligibleSar=architectureTemplate && scope==="internal" && baseline ? (query.data??[]).flatMap(doc=>architectureSources([doc],baseline)):[];
  const sarSelection=selectArchitectureLinks(eligibleSar,sarPins);
  const sarSources=sarSelection.sources;
  const invalidSar=architectureTemplate && sarSelection.invalid.length>0;
  const kpaSource = sarSources.find(source => source.type === "KEY-PARTS" || source.type === "BOM");
  const kpaQuery = useQuery({
    queryKey: ["shared-vault-draft", membership.organizationId, membership.membershipId, kpaSource?.id, kpaSource?.updatedAt],
    queryFn: () => loadDraft({data:{documentId:kpaSource!.id}}),
    enabled: Boolean(editingDraft && kpaSource),
    ...vaultBrowseCache,
  });
  const selectedKpa = parseVaultDraftSnapshot(kpaQuery.data);
  const architectureDraft = architectureTemplate && scope === "internal" && selectedDraftProject
    ? buildSystemArchitectureDraft(baseline, relatedEngineeringRecords.map(record => ({
      reference: record.reference,
      title: record.title,
      type: record.type,
      status: record.status,
      fields: Object.fromEntries(Object.entries(
        draftEngineering.data?.records.find(source => source.id === record.id)?.fields ?? record.fields,
      ).map(([key, value]) => [key, typeof value === "string" ? value : JSON.stringify(value) ?? String(value)])),
    })).filter(record => /\bbom\b|architecture|\bkpa\b|design decision/i.test(
      `${record.type} ${record.title} ${record.reference}`,
    )), sarSources, selectedKpa)
    : undefined;
  const ais140PrsDraft = ais140PrsTemplate && scope === "internal" && selectedDraftProject
    ? buildAIS140PrsDraft(baseline)
    : undefined;
  const ais140FeasibilityDraft = activeDraftType === "HW-FEAS" && scope === "internal" && selectedDraftProject
    ? buildAIS140HardwareFeasibilityDraft(baseline)
    : undefined;
  const ais140DatasheetDraft = ais140DatasheetTemplate && scope === "internal" && selectedDraftProject
    ? buildAIS140DatasheetDraft(baseline)
    : undefined;
  const ais140KeyPartsDraft = ais140KeyPartsTemplate && scope === "internal" && selectedDraftProject &&
    isAIS140Project(selectedDraftProject.reference, selectedDraftProject.title)
    ? buildAIS140KeyPartsDraft(baseline)
    : undefined;
  const ais140OtaGuideDraft = ais140OtaGuideTemplate && hasOtaSource && scope === "internal" && selectedDraftProject &&
    isAIS140Project(selectedDraftProject.reference, selectedDraftProject.title)
    ? buildAIS140OtaCommandDraft(selectedDraftProject.reference, selectedDraftProject.title, baseline)
    : undefined;
  const ais140InstallationGuideDraft = ais140InstallationGuideTemplate && scope === "internal" && selectedDraftProject &&
    isAIS140Project(selectedDraftProject.reference, selectedDraftProject.title)
    ? buildAIS140InstallationGuideDraft(baseline)
    : undefined;
  const controlledDraft = controlledReview && scope==="internal" && selectedDraftProject && isAIS140Project(selectedDraftProject.reference,selectedDraftProject.title)
    ? specificationDeck ? buildSpecificationDeck(baseline,selectedDraftProject.id,{name:"AIS-140 Tracker_TechnicalSpecs_15042026.pptx",observed:sourceCheck.deckHash,expected:"CA933A786BA29CEE6C0E2FA6FCEF2094F9FEC28D118B0AE08606DBD4F457B0A4"}) : pinoutReference ? buildPinout(baseline,selectedDraftProject.id,bomSource) : referenceBom ? buildReferenceBom(baseline,selectedDraftProject.id,bomSource,combinedBom) : claimsReview ? buildClaimsReview(baseline,selectedDraftProject.id,{
        name:"AIS-140 Tracker_TechnicalSpecs_15042026.pptx",observed:sourceCheck.deckHash,
        expected:"CA933A786BA29CEE6C0E2FA6FCEF2094F9FEC28D118B0AE08606DBD4F457B0A4",
      },{
        name:"Ais140_panic_Image_45v3vf45v3vf45v3.png",observed:sourceCheck.imageHash,
        expected:"6760B563B6AA3F48FDB4846B2BF320455DE30A6D68189838AD9FF8C590298BB3",
      }) : changeReview ? buildChangeReview(baseline,selectedDraftProject.id,{
        file:"TCU-03_AIS-140_ECN-Shared-BOT_Rev0.1_CONTENT_FINAL.docx",
        reference:"HLPL-ECN-EHW-011 · Rev 0.1 · 06 Dec 2026 · OBD_BOT V3.0 to V3.3.5",
        expected:"474866C155FCD79A810ACFB81DD06E7391619F37BFF8D59E16AD2E2A8E881285",
        observed:sourceCheck.ecnHash,
      }) : buildLessonsReview(baseline, selectedDraftProject.id, {
        file:"TCU-03_AIS-140_Shared-BOT-Lessons-Learned_Rev0.1_CONTENT_FINAL.docx",
        expected:"9F526B7E004B0186E365011D41AD1B3D81BD7EEF25A5FCDB323189767A9B3894",
        observed:sourceCheck.lessonsHash,
      }) : undefined;
  const firmwareDraft = firmwareHandoff && scope === "internal" && department && selectedDraftProject && isAIS140Project(selectedDraftProject.reference, selectedDraftProject.title)
    ? buildFirmwareHandoff(baseline, selectedDraftProject.id, department.id,
      documents.map(doc=>({...doc,template:String(query.data?.find(item=>item.id===doc.id)?.metadata["draftType"] ?? "")})), {
        name:"TCU-03_AIS-140_Bring-Up-and-EOL-Test-Spec_Rev0.1_CONTENT_FINAL.xlsx",
        hash:"47A4D10AFA101E5F3EFD2BF327ED4BBDC4E517F49DBF1F8CC7A4FA9A240433FD",
        inventoryHash:"DBDA8F096405D2C4BB633A541B9C31B4959585D064D5A7C0E113A1F87E866D63",
      }) : undefined;
  const pcbDraft = pcbReview && scope === "internal" && selectedDraftProject && isAIS140Project(selectedDraftProject.reference,selectedDraftProject.title) ? buildPcbReview(baseline,selectedDraftProject.id) : undefined;
  const procedureDraft = trackerProcedure && selectedDraftProject && scope === "internal" ? buildAIS140BringupProcedure(baseline, selectedDraftProject.id) : undefined;
  const ais140EolSopDraft = ais140EolSopTemplate && scope === "internal" && selectedDraftProject
    ? buildAIS140EolSopDraft(baseline, selectedDraftProject.reference, selectedDraftProject.title)
    : undefined;
  const projectAudit = activeDraftType === "PROJECT-AUDIT" && scope === "internal" && selectedDraftProject && department
    ? buildProjectCycleAudit(
      selectedDraftProject, documents, department.id,
      new Set([selectedDraftProject.id, ...vaultRelatedRecords(records,selectedDraftProject.id).map(record=>record.id)]),
      people.data?.approvals ?? [],
    ) : undefined;
  const dependencyDraft = activeDraftType === "PROJECT-DEPENDENCIES" && scope === "internal" && selectedDraftProject
    ? buildProjectDeliverableDependencies(selectedDraftProject.reference,selectedStage,department ? {
        projectId:selectedDraftProject.id,departmentId:department.id,
        documents:documents.map(doc=>({...doc,template:String(query.data?.find(item=>item.id===doc.id)?.metadata["draftType"] ?? "")})),
      } : undefined) : undefined;
  const scheduleSheet = scheduleTemplate && selectedDraftProject ? baseline ?? baselineQuery.data?.sheets.find(sheet=>sheet.project_record_id===selectedDraftProject.id) : undefined;
  const assetCostTemplate = activeDraftType === "PROJECT-ASSET-COST";
  const visibleProjectSources = (scheduleTemplate || assetCostTemplate) && department
    ? vaultRelatedRecords(records, projectId).flatMap(record => {
      const saved = people.data?.records.find(candidate => candidate.id === record.id);
      return saved ? [{ ...record, departmentId:saved.department_id, status:saved.status, fields:stringFields(saved.fields) }] : [];
    }) : [];
  const departmentProjectSources = visibleProjectSources.filter(record => record.departmentId === department?.id);
  const scheduleDraft = scope === "internal" && scheduleSheet && department
    ? buildProjectScheduleDraft(scheduleSheet, department.code, departmentProjectSources) : undefined;
  const assetCostDraft = assetCostTemplate && scope === "internal" && department && selectedDraftProject
    ? buildProjectAssetCostDraft(selectedDraftProject, departmentProjectSources, visibleProjectSources) : undefined;
  const coverageSnapshot = hardwareCoverageSections(requirementCoverage);
  const hardwareDraft = coverageSnapshot.sections.length ? {
    ...draftWithTolerances,
    missingFields:[...draftWithTolerances.missingFields,...coverageSnapshot.missingFields],
    sections:[...draftWithTolerances.sections,...coverageSnapshot.sections],
  } : hardwareTemplate && selectedDraftProject && !baseline
    ? {
        ...draftWithTolerances,
        missingFields:[...draftWithTolerances.missingFields,"Approved requirements baseline"],
        sections:[...draftWithTolerances.sections,{
          title:"Requirements source",
          rows:[["Approved requirements baseline","No approved version linked to this project","Owner Project Coordinator · Requirements baseline not linked"]],
        }],
      }
    : draftWithTolerances;
  const budgetTemplate = activeDraftType === "PROJECT-BUDGET-VARIANCE";
  const loadBusiness = useServerFn(getBusinessWorkspace);
  const budgetQuery = useQuery({queryKey:["vault-budget-variance",membership.organizationId,membership.membershipId,projectId],queryFn:()=>loadBusiness(),enabled:editingDraft&&budgetTemplate&&scope==="internal"&&Boolean(selectedDraftProject)});
  const budgetDraft = budgetTemplate && scope==="internal" && selectedDraftProject && department && budgetQuery.data ? buildProjectBudgetVarianceDraft(selectedDraftProject.id,selectedDraftProject.reference,department.id,budgetQuery.data.items) : undefined;
  const generatedDraft = budgetDraft ? { ...draftWithTolerances, sections:budgetDraft.sections, missingFields:budgetDraft.blockers }
    : assetCostDraft ? { ...draftWithTolerances, sections:assetCostDraft.sections, missingFields:assetCostDraft.blockers }
    : scheduleDraft ? { ...draftWithTolerances, sections:scheduleDraft.sections, missingFields:scheduleDraft.blockers }
    : dependencyDraft ? { ...draftWithTolerances, sections:dependencyDraft.sections, missingFields:dependencyDraft.blockers }
    : projectAudit ? { ...draftWithTolerances, sections:projectAudit.sections, missingFields:projectAudit.blockers }
    : architectureDraft ? { ...draftWithTolerances, sections:architectureDraft.sections, missingFields:architectureDraft.missingFields }
    : ais140OtaGuideDraft ? ais140OtaGuideDraft
    : ais140InstallationGuideDraft ? { ...draftWithTolerances, sections:ais140InstallationGuideDraft.sections, missingFields:ais140InstallationGuideDraft.missingFields }
    : ais140PrsDraft ? { ...draftWithTolerances, sections:ais140PrsDraft.sections, missingFields:ais140PrsDraft.missingFields }
    : ais140FeasibilityDraft ? { ...draftWithTolerances, sections:ais140FeasibilityDraft.sections, missingFields:ais140FeasibilityDraft.missingFields }
    : ais140DatasheetDraft ? { ...draftWithTolerances, sections:ais140DatasheetDraft.sections, missingFields:ais140DatasheetDraft.missingFields }
    : ais140KeyPartsDraft ? { ...draftWithTolerances, sections:ais140KeyPartsDraft.sections, missingFields:ais140KeyPartsDraft.missingFields }
    : intake ? activeDraftType === "DVP-PLAN"
      ? { ...draftWithTolerances, sections:intake.sections, missingFields:intake.blockers }
      : { ...draftWithTolerances, sections:[...draftWithTolerances.sections,...intake.sections], missingFields:[...draftWithTolerances.missingFields,...intake.blockers] }
    : controlledDraft ? { ...draftWithTolerances, ...controlledDraft }
    : firmwareDraft ? { ...draftWithTolerances, ...firmwareDraft }
    : pcbDraft ? { ...draftWithTolerances, ...pcbDraft }
    : procedureDraft ? { ...draftWithTolerances, ...procedureDraft }
    : ais140EolSopDraft ? { ...draftWithTolerances, sections:ais140EolSopDraft.sections, missingFields:ais140EolSopDraft.missingFields }
    : eolSopDraft ? { ...draftWithTolerances, sections: [...draftWithTolerances.sections, ...sopTables], missingFields: [...draftWithTolerances.missingFields, ...sopTables.flatMap(section => section.missingFields), ...(!selectedSopFixture ? ["Select an approved fixture revision for the SOP"] : [])] }
    : hardwareTemplate ? annotateHardwareDraftBlockers(hardwareDraft) : draftWithTolerances;
  const normalizedGeneratedDraft = baseline
    ? normalizeFrozenHardwareDraftWording(generatedDraft, baseline)
    : generatedDraft;
  const mappedLockedParameters = mappedLockedRequirementCount(normalizedGeneratedDraft.sections, Boolean(baseline));
  const frozenRequirementRowCount = baseline?.custom_parameters.some(parameter => /^INT-\d{4} · /.test(parameter.label))
    ? baseline.custom_parameters.length
    : undefined;
  const lockedDraftCoverage = frozenRequirementRowCount === undefined
    ? `${mappedLockedParameters} Master IDs mapped to this draft`
    : `${frozenRequirementRowCount} frozen requirement rows · ${mappedLockedParameters} Master IDs mapped to this draft`;
  const previewCoverageSummary = tracePending ? "Loading source evidence…" : projectAudit || dependencyDraft
    ? `${normalizedGeneratedDraft.sections.length} sections · ${normalizedGeneratedDraft.missingFields.length} review item${normalizedGeneratedDraft.missingFields.length===1?"":"s"}`
    : baseline
    ? `${lockedDraftCoverage} · ${normalizedGeneratedDraft.missingFields.length} document details/evidence to complete`
    : `${normalizedGeneratedDraft.completionPercentage}% template fields sourced · ${normalizedGeneratedDraft.missingFields.length} open items`;
  const lockedPreviewRows = lockedLaunch ? normalizedGeneratedDraft.sections.flatMap(section =>
    section.rows.flatMap(([field, value]) => field && value && /^INT-\d{4} · /.test(field) &&
      (intake ? value.startsWith("Approved · ") : trace.some(row => row.section === section.title && row.field === field && !row.missing))
      ? [{field, value, section:section.title}] : [])) : [];
  const uploadTypeByKind:Record<string,UploadType>={"Schematic PDF":"SCH","PCB layout":"PCB","Gerber ZIP":"GER","Panel ZIP":"PANEL","Stencil PCB fab":"STENCIL","Mechanical drawing":"DRAWING","Mechanical STEP":"STEP","Prototype STL/DXF":"DXF","BOM":"BOM","Supplier quotation":"QUOTE","Supplier invoice":"INVOICE","Goods receipt / delivery evidence":"RECEIPT","Role / audit supporting document":"ROLE","Standard Operating Procedure (SOP / WI)":"SOP","Hardware Bring-Up & Smoke Test Report":"BRINGUP","Certificate":"CERT","Technical document":"FILE","Policy / procedure":"SOP","D01 common-document draft index":"FILE"};
  const uploadType=uploadTypeByKind[kind]||"FILE";
  const branding = vaultDraftBrandingSchema.safeParse(templateSettings);
  const draftSnapshot=generatedDraft.supported||ingestionResult?{
    templateType:generatedDraft.type||"INGESTION",
    templateVersion:generatedDraft.templateVersion||"smart-upload-ingestion-v1",
    catalogueFamilyId:generatedDraft.catalogueFamilyId||CATALOGUE_FAMILY_BY_UPLOAD_TYPE[uploadType],
    sourceRecordId:selectedDraftSource?.id||null,
    projectRecordId:selectedDraftProject?.id||null,
    sourceReference:budgetDraft ? "Authorized project allocation ledger" : (baseline||intakeSheet||scheduleSheet)?.source_record_id||selectedDraftSource?.reference||null,
    ...(baseline?.project_record_id?{requirementBaseline:{sheetId:baseline.id,sourceRecordId:baseline.source_record_id,projectRecordId:baseline.project_record_id,revision:baseline.revision,version:baseline.version,scope:baseline.scope}}:{}),
    projectReference:selectedDraftProject?.reference||null,
    projectPhase:selectedDraftProject?.fields["companyPhase"]||null,
    projectStage:selectedStage||null,
    classification:generatedDraft.snapshot.classification,
    ...((hardwareTemplate || ais140OtaGuideTemplate || ais140KeyPartsTemplate || ais140InstallationGuideTemplate || controlledDraft || firmwareDraft || pcbDraft || procedureDraft || ais140EolSopDraft) && branding.success ? {branding:{...branding.data, logoImage: baseline ? branding.data.logoImage : ""}} : {}),
    releaseStatus:"Unissued",
    completionPercentage:generatedDraft.completionPercentage,
    missingFields:normalizedGeneratedDraft.missingFields,
    ...(priorHardwareDraft?{priorDraft:priorHardwareDraft}:{}),
    sections:persistDocumentDraftSections(normalizedGeneratedDraft.sections),
    ...(ingestionResult?{ingestionReview:{status:ingestionResult.status,checksum:ingestionResult.checksum,fileName:ingestionResult.fileName,warnings:[...ingestionResult.warnings.slice(0,10),...(ingestionResult.extractedFields.length>25||ingestionResult.lineItems.length>15?["Snapshot stores the first 25 extracted fields and 15 line items; the private original remains available for full review."]:[])],fields:ingestionResult.extractedFields.slice(0,25).map(field=>({key:field.key.slice(0,80),label:field.label.slice(0,120),value:field.value.slice(0,200),confidence:field.confidence,provenance:{...field.provenance,sourceFile:field.provenance.sourceFile.slice(0,180),...(field.provenance.locator?{locator:field.provenance.locator.slice(0,120)}:{})}})),lineItems:ingestionResult.lineItems.slice(0,15).map(item=>({...item,mpn:item.mpn.slice(0,120),description:item.description.slice(0,200),unitRate:item.unitRate.slice(0,80),total:item.total.slice(0,80),provenance:{...item.provenance,sourceFile:item.provenance.sourceFile.slice(0,180),...(item.provenance.locator?{locator:item.provenance.locator.slice(0,120)}:{})}})),matches:{project:matchSummary?.projectResolution.status||"NOT_CHECKED",customer:matchSummary?.customerResolution.status||"NOT_CHECKED",supplier:matchSummary?.supplierResolution.status||"NOT_CHECKED"}}}:{}),
  }:undefined;
  useEffect(()=>{
    let active=true;
    if(!pendingFile){setIngestionResult(null);setMatchSummary(null);setIngestionBusy(false);return;}
    setIngestionBusy(true);
    void (async()=>{
      try{
        const extension=pendingFile.name.split(".").pop()?.toLowerCase()||"";
        const textExtensions=["csv","tsv","json","txt"];
        const textBuffer=textExtensions.includes(extension)?await pendingFile.text():undefined;
        const binaryBuffer=textBuffer===undefined?await pendingFile.arrayBuffer():undefined;
        const result=await extractDocumentContent({fileName:pendingFile.name,fileSize:pendingFile.size,fileType:pendingFile.type||"application/octet-stream",textBuffer,binaryBuffer,uploadType});
        const asUploadProject=(record:typeof records[number])=>({id:record.id,reference:record.reference,title:record.title,fields:stringFields(record.fields)});
        const projectsForMatch=records.filter(record=>record.type==="Project").map(asUploadProject);
        const customers=records.filter(record=>record.type==="Customer").map(record=>({id:record.id,reference:record.reference,title:record.title}));
        const suppliers=records.filter(record=>record.type==="Supplier").map(record=>({id:record.id,reference:record.reference,name:record.title}));
        const matches=resolveAllEntities({detectedEntities:result.detectedEntities,projects:projectsForMatch,customers,suppliers});
        if(active){setIngestionResult(result);setMatchSummary(matches);}
      }catch(e){if(active){setIngestionResult(null);setMatchSummary(null);setError(e instanceof Error?e.message:"Extraction review could not be prepared.");}}
      finally{if(active)setIngestionBusy(false);}
    })();
    return()=>{active=false;};
  },[pendingFile,uploadType,records]);
  const previousSelection=useRef<string|null>(null);
  useEffect(()=>{
    if(previousSelection.current===selected)return;
    previousSelection.current=selected;
    setFile(null);setRevision("01");setError("");
    setDraftPreviewOpen(Boolean(selected && previewTarget.current===selected));
    previewTarget.current="";
  },[selected]);
  useEffect(()=>{if(files.data)setRevision(attachmentRevisionOptions(files.data).at(-1)||"01");},[files.data]);
  useEffect(()=>{
    let active=true;
    if(!create||!nativeSourceRequired||!projectId){setSourceFiles([]);setSourceFileId("");setSourceFilesStatus("idle");return;}
    setSourceFilesStatus("loading");
    const sourceDocs=documents.filter(d=>d.projectId===projectId&&d.type==="Gerber ZIP");
    void Promise.all(sourceDocs.map(async d=>(await list({data:{documentId:d.id}})).filter(f=>!f.superseded_at).map(f=>({id:f.id,label:`${d.title} · Rev ${f.revision} · ${f.original_name}`}))))
      .then(result=>{if(active){const available=result.flat();setSourceFiles(available);setSourceFileId(previous=>available.some(f=>f.id===previous)?previous:"");setSourceFilesStatus("ready");}}).catch(e=>{if(active){setSourceFiles([]);setSourceFileId("");setSourceFilesStatus("error");setError(e instanceof Error?e.message:"Source packages could not be loaded.");}});
    return()=>{active=false;};
  },[create,kind,projectId,query.data,projectsQuery.data]);
  function openRegistration(pending:File|null, overrideKind?: string, overrideProfileId?:string, overrideDepartmentCode?:string){
    setExpandedEditor(false);
    setHardwareOwnerInputs({});
    setHsiDesignSelection({});
    setLockedLaunch(undefined);
    setPriorHardwareDraft(null);
    setSarPins({});
    if(!canManage){setError("Document registration requires the authorized department lead or Admin.");return;}
    if(!overrideKind&&kind==="HR Letter"&&!(["HR","HROPS"].includes(activeCode.toUpperCase())))setKind("Technical document");
    setUploadProfileId(overrideProfileId);
    if(overrideDepartmentCode&&availableDepartments.some(d=>d.code===overrideDepartmentCode))setSelectedDepartmentCode(overrideDepartmentCode);
    setPendingFile(pending);setTitle(pending?.name?pending.name.replace(/\.[^.]+$/,""):"");setRecordId("");setDraftTemplate("");setSourceFileId("");setCreatedDraft(null);registrationRequest.current=null;setError("");
    if(overrideKind){
      const uploadKinds:Record<string,string>={FILE:"Technical document",SCH:"Schematic PDF",PCB:"PCB layout",GER:"Gerber ZIP",PANEL:"Panel ZIP",STENCIL:"Stencil PCB fab",STEP:"Mechanical STEP",DRAWING:"Mechanical drawing",STL:"Prototype STL/DXF",DXF:"Prototype STL/DXF",BOM:"BOM",QUOTE:"Supplier quotation",INVOICE:"Supplier invoice",RECEIPT:"Goods receipt / delivery evidence",ROLE:"Role / audit supporting document",CERT:"Certificate",SOP:"Standard Operating Procedure (SOP / WI)",BRINGUP:"Hardware Bring-Up & Smoke Test Report"};
      const matched=uploadKinds[overrideKind]||kinds.find(k=>k===overrideKind)||"Technical document";
      setKind(matched);
    }
    setCreate(true);
    if(projectFilter!=="all"&&projects.some(p=>p.id===projectFilter)){setScope("client");setProjectId(projectFilter);}else{setScope("common");setProjectId("");}
  }
  function selectDraftTemplate(code:string){
    setDraftTemplate(code);
    if(code==="DVP-PLAN"&&availableDepartments.some(d=>d.code==="QA"))setSelectedDepartmentCode("QA");
  }
  function reviseHardwareDraft(){
    if(!canManage||!current?.part||current.uploadScope!=="internal"||!savedDraft?.projectRecordId||
      !savedDraft.templateType||!isHardwareRequirementDraft(savedDraft.templateType))return;
    const target=availableDepartments.find(d=>d.id===current.departmentId);
    if(!target)return;
    const record=savedDraft.sourceRecordId||"";
    const project=savedDraft.projectRecordId;
    openRegistration(null,current.type,undefined,target.code);
    setScope("internal");
    setTitle(`${current.title.slice(0,270)} · follow-up`);
    setProjectId(project);
    setRecordId(record);
    setDraftTemplate(savedDraft.templateType);
    setPriorHardwareDraft({documentId:current.id,reference:current.part});
    setHardwareOwnerInputs({[`internal:${project}:${record}:${savedDraft.templateType}`]:readHardwareOwnerInputs(savedDraft.sections)});
  }
  async function createArchitectureFollowUpDraft(){
    if(!canManage||!current?.part||current.uploadScope!=="internal")return;
    const previousDraft=savedDraft??parseVaultDraftSnapshot(await loadDraft({data:{documentId:current.id}}));
    if(!previousDraft?.projectRecordId||previousDraft.templateType!=="ARCH")return;
    const owner=availableDepartments.find(d=>d.id===current.departmentId);
    const project=projects.find(item=>item.id===previousDraft.projectRecordId);
    if(!owner||!project)return;
    const priorArchitectureTitles=documents
      .filter(document=>document.projectId===project.id&&query.data?.some(row=>row.id===document.id&&row.metadata["draftType"]==="ARCH"))
      .map(document=>document.title);
    openRegistration(null,current.type,undefined,owner.code);
    setScope("internal");
    setTitle(nextArchitectureFollowUpTitle(project.reference,priorArchitectureTitles));
    setProjectId(previousDraft.projectRecordId);
    setRecordId(previousDraft.sourceRecordId||"");
    setDraftTemplate("ARCH");
    setPriorHardwareDraft({documentId:current.id,reference:current.part});
  }
  async function createAIS140PrsFollowUpDraft(){
    if(!canManage||!current?.part||current.uploadScope!=="internal")return;
    const previousDraft=savedDraft??parseVaultDraftSnapshot(await loadDraft({data:{documentId:current.id}}));
    if(!previousDraft?.projectRecordId||previousDraft.templateType!=="TECH-PRS")return;
    const owner=availableDepartments.find(d=>d.id===current.departmentId);
    const project=projects.find(item=>item.id===previousDraft.projectRecordId);
    if(!owner||!project)return;
    openRegistration(null,"Technical document",undefined,owner.code);
    setScope("internal");
    setProjectId(project.id);
    setRecordId(previousDraft.sourceRecordId||"");
    setDraftTemplate("TECH-PRS");
    setTitle(`${project.reference} · Technical Product Requirement Specification · AIS140 baseline follow-up`);
    setPriorHardwareDraft({documentId:current.id,reference:current.part});
  }
  useEffect(()=>{
    if(openUploadOnMount&&!query.isPending&&!projectOptionsQuery.isPending&&!roleConfiguration.isPending){
      openRegistration(null,initialUploadType,initialUploadProfileId,initialUploadDepartmentCode);
      onUploadOpenConsumed?.();
    }
  },[openUploadOnMount,initialUploadType,initialUploadProfileId,initialUploadDepartmentCode,query.isPending,projectOptionsQuery.isPending,roleConfiguration.isPending,canManage]);
  useEffect(()=>{
    if(!initialDraftLaunch || lockedLaunch || query.isPending || projectOptionsQuery.isPending || roleConfiguration.isPending) return;
    const project = projects.find(item=>item.id===initialDraftLaunch.projectId);
    const option = [...hardwareDraftOptions, ...lifecycleIntakeOptions].find(item=>item.type===initialDraftLaunch.type);
    const ownerCode = option?.type==="DVP-PLAN"&&availableDepartments.some(d=>d.code==="QA")
      ? "QA"
      : option && isHardwareRequirementDraft(option.type)
        ? defaultHardwareDraftDepartment(option.type,availableDepartments.map(d=>d.code),activeCode) : activeCode;
    if (project && option && canManage && ownerCode) {
      openRegistration(null,"Technical document",undefined,ownerCode);
      setLockedLaunch(initialDraftLaunch);
      setScope("internal");
      setProjectId(project.id);
      setDraftTemplate(option.type);
      setTitle(`${project.reference} · ${option.label}`);
    } else setError(project ? "Your role can view this project's documents. Draft creation requires document management access in a responsible department." : "This project is unavailable in your current Vault access.");
  },[initialDraftLaunch,lockedLaunch,query.isPending,projectOptionsQuery.isPending,roleConfiguration.isPending,canManage,activeCode,availableDepartments]);
  function closeRegistration(){
    if(onCloseDraftEditor){onCloseDraftEditor(createdDraft??undefined);return;}
    if(createdDraft){setSelected(createdDraft.id);setNotice(`${createdDraft.reference} remains a Draft; its original file still needs upload.`);}
    setCreate(false);setPendingFile(null);setCreatedDraft(null);
  }
  async function uploadOriginal(documentId:string,original:File,uploadRevision:string){
    if(!original.size||original.size>25*1024*1024)throw new Error("Choose a non-empty file up to 25 MB.");
    const checksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await original.arrayBuffer()))).map(v=>v.toString(16).padStart(2,"0")).join("");
    const result=await begin({data:{documentId,revision:uploadRevision,name:original.name,contentType:original.type||"application/octet-stream",sizeBytes:original.size,checksum}});
    if(!result.duplicate){
      if(!result.signedUploadUrl)throw new Error("Private upload link is unavailable. Keep this file selected and retry.");
      const response=await fetch(result.signedUploadUrl,{method:"PUT",headers:{"Content-Type":original.type||"application/octet-stream"},body:original});
      if(!response.ok)throw new Error("Private upload did not finish. Keep this file selected and retry.");
    }
    await finish({data:{fileId:result.file.id}});
  }
  async function openSorInRequirements(){
    if(!canImportSor||!currentRecord||!latestOriginal||!onOpenRequirements||busy)return;
    setBusy(true);setError("");setNotice("");
    try{
      const access=await download({data:{fileId:latestOriginal.id}});
      const response=await fetch(access.url);
      if(!response.ok)throw new Error("The authorized original could not be downloaded for local extraction.");
      const blob=await response.blob();
      if(!blob.size||blob.size>25*1024*1024||blob.size!==latestOriginal.size_bytes)throw new Error("The downloaded original is empty, oversized, or does not match its registered size.");
      const checksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()))).map(value=>value.toString(16).padStart(2,"0")).join("");
      if(checksum.toLowerCase()!==access.checksum.toLowerCase())throw new Error("The original file checksum does not match its controlled revision.");
      onOpenRequirements(currentRecord.id,new File([blob],latestOriginal.original_name,{type:latestOriginal.content_type||blob.type||"application/octet-stream"}),`Vault document ${current?.id} · File ${latestOriginal.id} · Rev ${latestOriginal.revision} · SHA-256 ${checksum}`);
    }catch(cause){setError(cause instanceof Error?cause.message:"The SOR could not be sent to local extraction.");}
    finally{setBusy(false);}
  }
  async function upload(){
    if(!file||!current||!canUpload||uploadLock.current)return;
    uploadLock.current=true;setBusy(true);setError("");setNotice("");
    try{
      await uploadOriginal(current.id,file,revision);await files.refetch();setFile(null);if(fileInput.current)fileInput.current.value="";
      setNotice("Original file saved privately. This does not approve or release the document.");
    }catch(e){setError(e instanceof Error?e.message:"Upload failed. Your selected file is preserved.");}
    finally{uploadLock.current=false;setBusy(false);}
  }
  const reads=[
    {label:"documents",request:query},
    {label:"projects",request:projectOptionsQuery},
    {label:"permissions",request:roleConfiguration},
    ...(current?[{label:"project context",request:documentContext}]:[]),
    ...(needsWorkspace?[{label:"department records",request:people},{label:"project records",request:projectsQuery}]:[]),
  ];
  const failed=reads.filter(({request})=>request.isError);
  if(failed.length)return <div role="alert" className="space-y-3 rounded border p-4">
    {failed.map(({label,request})=><p key={label}>{label} · {request.error?.message||"Shared data is unavailable."}</p>)}
    <Button variant="outline" disabled={failed.every(({request})=>request.isFetching)}
      onClick={()=>{for(const {request} of failed)if(!request.isFetching)void request.refetch({cancelRefetch:false});}}>Retry</Button>
    {needsWorkspace&&<Button variant="outline" disabled={busy} onClick={closeRegistration}>Back to Vault</Button>}
  </div>;
  const pending=reads.filter(({request})=>request.isPending);
  if(query.isPending||projectOptionsQuery.isPending||roleConfiguration.isPending||(current&&documentContext.isPending))return <p role="status" className="text-sm text-muted-foreground">Loading {pending.map(({label})=>label).join(", ")}…</p>;
  if(needsWorkspace && (people.isPending || projectsQuery.isPending) && !(people.error || projectsQuery.error)) return <div className="flex flex-wrap items-center gap-3 p-4"><span role="status">Loading {people.isPending && projectsQuery.isPending ? "department and project records" : people.isPending ? "department records" : "project records"}…</span><Button variant="outline" disabled={busy} onClick={closeRegistration}>Back to Vault</Button></div>;
  return <section className={onCloseDraftEditor ? undefined : "space-y-4"} aria-label={onCloseDraftEditor ? undefined : "Shared controlled document vault"}>{!onCloseDraftEditor && <>
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><h1 className="shrink-0 text-base font-semibold">Documents & Vault</h1><details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Vault help</summary><p className="mt-1 max-w-lg">Original files, controlled revisions and project references within your access. Uploading a file does not approve or release it.</p></details></div><div className="flex flex-wrap items-center gap-2"><Button size="icon" variant="outline" aria-label="Refresh Vault" title="Refresh Vault" disabled={query.isFetching} onClick={refreshVault}><RefreshCw className="size-4"/></Button>{availableDepartments.length>1&&!current&&<CompactFilterSelect label="Department" icon={FolderKanban} value={activeCode} onChange={setSelectedDepartmentCode} options={availableDepartments.map(d=>({value:d.code,label:d.name}))}/>} {current&&<Button size="sm" variant="outline" onClick={()=>setSelected("")}><ArrowLeft className="size-4"/>All documents</Button>}{canManage&&!current&&<Button size="sm" title={projectFilter==="all"?"Add a common document":"Add a document to the selected project"} onClick={()=>openRegistration(null)}><Upload className="size-4"/>Add document</Button>}</div></div>
    {notice&&<p role="status" className="text-xs text-muted-foreground">{notice}</p>}{error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
    {selected&&!current&&<div role="status" className="flex flex-wrap items-center gap-2 text-xs">
      <span>This Vault document is unavailable with your current access.</span>
      <Button size="sm" variant="link" onClick={()=>setSelected("")}>Clear document link</Button>
    </div>}
    {current?<div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">{current.title}</h2><p className="text-xs text-muted-foreground">{current.type} · Document: Draft / unissued · Release: Not recorded</p><p className="text-xs text-muted-foreground">{requirementDraftState}</p><p className="text-xs text-muted-foreground">{current.part||current.id}</p></div><div className="flex flex-wrap gap-2">{canImportSor&&<Button size="sm" variant="outline" disabled={busy||files.isPending||!latestOriginal} onClick={()=>void openSorInRequirements()}>{busy?"Reading controlled SOR…":"Extract SOR into Requirements"}</Button>}{hasDraft&&<Button size="sm" onClick={()=>setDraftPreviewOpen(true)}>Preview draft</Button>}{savedDraft&&<Button size="sm" variant="outline" onClick={()=>void copyDraftLink()}>Copy draft link</Button>}{(savedDraft?.templateType==="HSI"||savedDraft?.templateType==="BRINGUP-MATRIX")&&<Button size="sm" variant="outline" onClick={()=>void exportHardwareWorkbook()}>Download draft workbook</Button>}{draftPackage&&printableDraft&&<Button size="sm" variant="outline" disabled={busy} onClick={()=>void exportDraftPackage()}>Download {draftPackage.label} package</Button>}</div></div>
      {viewBaseline && <p className="text-xs text-muted-foreground">Locked requirements · {viewBaseline.scope} Rev {viewBaseline.revision} · v{viewBaseline.version}</p>}
      {baselineNotice&&<p role="status" className="rounded border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs">{baselineNotice}</p>}
      {reviewWarnings.length > 0 && <details className="rounded border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs">
        <summary className="cursor-pointer font-medium">Review {reviewWarnings.length} cited {reviewWarnings.length === 1 ? "approval" : "approvals"} before using this draft</summary>
        <p className="mt-1">Check the current source or create a follow-up draft. This revision remains available as history.</p>
        <ul className="mt-1 list-disc pl-5">{reviewWarnings.map((warning,index)=><li key={index}>{warning}</li>)}</ul>
      </details>}
      {missingSavedMasterIds.length > 0 && <details className="rounded border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs">
        <summary className="cursor-pointer font-medium">Saved draft omits {missingSavedMasterIds.length} locked catalogue {missingSavedMasterIds.length === 1 ? "entry" : "entries"}</summary>
        <p className="mt-1">Create a follow-up draft to review the missing requirement coverage. The saved revision stays available as history.</p>
        <p className="mt-1 text-muted-foreground">{missingSavedMasterIds.join(", ")}</p>
      </details>}
      {canUpload&&current.uploadScope==="internal"&&savedDraft?.projectRecordId&&savedDraft.templateType&&isHardwareRequirementDraft(savedDraft.templateType)&&
        <Button type="button" size="sm" variant="outline" onClick={reviseHardwareDraft}>Create follow-up draft</Button>}
      {canManage&&current.uploadScope==="internal"&&hasDraft&&query.data?.find(document=>document.id===current.id)?.metadata["draftType"]==="ARCH"&&
        <Button type="button" size="sm" variant="outline" onClick={createArchitectureFollowUpDraft}>Create architecture follow-up</Button>}
      {canManage&&current.uploadScope==="internal"&&savedDraft?.templateType==="TECH-PRS"&&Boolean(viewBaseline)&&!baselineNotice&&!baselineQuery.isFetching&&!baselineQuery.isError&&
        <Button type="button" size="sm" variant="outline" onClick={()=>void createAIS140PrsFollowUpDraft()}>Create AIS140 baseline follow-up</Button>}
      {savedDraft?.priorDraft&&<p className="text-xs text-muted-foreground">Previous draft · {savedDraft.priorDraft.reference}
        {documents.some(doc=>doc.id===savedDraft.priorDraft?.documentId)&&
          <Button type="button" size="sm" variant="link" onClick={()=>setSelected(savedDraft.priorDraft!.documentId)}>Open previous draft</Button>}
      </p>}
      {draftOriginals.length>0&&<details key={current.id} open={savedDraft?.templateType==="UNIT-EVIDENCE"} className="rounded-lg border bg-muted/20 p-3 text-xs">
        <summary className="cursor-pointer font-medium">Verified source downloads ({draftOriginals.length})</summary>
        <ul className="mt-2 space-y-2">
          {draftOriginals.map(original=><li key={original.fileId} className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={()=>void downloadOriginal(original.fileId,current.id)}>
              Download {original.fileName || original.label}
            </Button>
            <span className="text-muted-foreground">{original.fileName && <>{original.label} · </>}Rev {original.revision}</span>
            {sourceDownloadError?.documentId===current.id&&sourceDownloadError.fileId===original.fileId&&
              <span role="alert" className="basis-full text-destructive">{sourceDownloadError.message}</span>}
          </li>)}
        </ul>
      </details>}
      {(currentProject||currentRecord||current.autoDraftSnapshot)&&<details aria-label="Lifecycle and draft source context" className="rounded-lg border bg-muted/20 p-3 text-xs"><summary className="cursor-pointer font-medium">Project, lifecycle & source details</summary><div className="mt-2 grid gap-3 border-t border-border/60 pt-2 sm:grid-cols-2">
        {currentProject&&<div><p className="font-semibold">Project lifecycle context</p><p>{currentProject.reference} · {currentProject.title}</p><p>Project phase: {currentProject.fields["companyPhase"]||"Not recorded"}</p><p>Current stage: {projectStageCode||"Not recorded in the project lifecycle"}</p></div>}
        {currentRecord&&<div><p className="font-semibold">Linked draft parameters</p><p>{currentRecord.reference} · {currentRecord.title}</p><p>Type: {currentRecord.type} · Status: {currentRecord.status}</p><p>Required phase/stage: {recordStageCode||"Not mapped"}</p>{Object.entries(currentRecord.fields).filter(([key,value])=>!/^project(Id|Code)$/.test(key)&&typeof value==="string"&&value.trim()).slice(0,8).map(([key,value])=><p key={key}><span className="capitalize">{key.replace(/([A-Z])/g," $1").replaceAll("_"," ")}</span>: {value}</p>)}</div>}
        {current.autoDraftSnapshot&&<div className="sm:col-span-2"><p className="font-semibold">Auto-draft source snapshot</p><p>Template {current.autoDraftSnapshot.templateType||"unmapped"} · {current.autoDraftSnapshot.templateVersion} · {current.autoDraftSnapshot.catalogueFamilyId||"no catalogue family"} · {current.autoDraftSnapshot.releaseStatus}</p><p>Input source: {current.autoDraftSnapshot.sourceReference||current.autoDraftSnapshot.sourceRecordId||"project fields only"}</p>{current.autoDraftSnapshot.missingFields.length > 0 && <details className="mt-1"><summary className="cursor-pointer">Open document items ({current.autoDraftSnapshot.missingFields.length})</summary><p className="text-xs text-muted-foreground">These are saved document inputs and evidence; they do not reopen an approved requirements baseline.</p><ul className="list-disc pl-5">{current.autoDraftSnapshot.missingFields.flatMap((field,index)=>{const label=documentOpenItemLabel(current.autoDraftSnapshot!.templateType,field,current.autoDraftSnapshot!.requirementBaseline);return label?<li key={index}>{label}</li>:[];})}</ul></details>}{current.autoDraftSnapshot.bomSource&&<p>BOM source: {current.autoDraftSnapshot.bomSource.reference} · record {current.autoDraftSnapshot.bomSource.recordId} · Rev {current.autoDraftSnapshot.bomSource.revision} · {current.autoDraftSnapshot.bomSource.lifecycle}</p>}{current.autoDraftSnapshot.requirementBaseline&&<p>Requirements baseline: {current.autoDraftSnapshot.requirementBaseline.sheetId} · Approved / frozen · Rev {current.autoDraftSnapshot.requirementBaseline.revision} · version {current.autoDraftSnapshot.requirementBaseline.version}</p>}{savedSnapshotSections.map(section=><details key={section.title} className="mt-1"><summary className="cursor-pointer">{section.title}</summary>{section.rows.map(([field,value,source],rowIndex)=><p key={rowIndex}><span className="font-medium">{draftFieldLabel(field)}:</span> {value} <span className="text-muted-foreground">({source})</span></p>)}</details>)}{current.autoDraftSnapshot.ingestionReview&&<details className="mt-2 rounded border p-2"><summary className="cursor-pointer font-semibold">Smart Upload review · {current.autoDraftSnapshot.ingestionReview.status}</summary><p>Original: {current.autoDraftSnapshot.ingestionReview.fileName} · SHA-256 {current.autoDraftSnapshot.ingestionReview.checksum}</p><p>Matches: Project {current.autoDraftSnapshot.ingestionReview.matches.project}; Customer {current.autoDraftSnapshot.ingestionReview.matches.customer}; Supplier {current.autoDraftSnapshot.ingestionReview.matches.supplier}</p>{current.autoDraftSnapshot.ingestionReview.warnings.map((warning,index)=><p key={index} className="text-amber-700">{warning}</p>)}{current.autoDraftSnapshot.ingestionReview.fields.map((field,index)=><p key={`${field.key}-${index}`}><span className="font-medium">{field.label}:</span> {field.value} · {field.confidence} · {field.provenance.sourceFile}{field.provenance.row?` row ${field.provenance.row}`:""}{field.provenance.line?` line ${field.provenance.line}`:""}{field.provenance.locator?` · ${field.provenance.locator}`:""}</p>)}{current.autoDraftSnapshot.ingestionReview.lineItems.length>0&&<div className="mt-2 overflow-x-auto"><p className="font-medium">Extracted line items · source rows retained</p><table className="w-full text-left"><thead><tr><th>Row</th><th>MPN</th><th>Description</th><th>Qty</th><th>Rate</th><th>Total</th></tr></thead><tbody>{current.autoDraftSnapshot.ingestionReview.lineItems.map(item=><tr key={item.rowNumber}><td>{item.rowNumber}</td><td>{item.mpn}</td><td>{item.description}</td><td>{item.quantity}</td><td>{item.unitRate}</td><td>{item.total}</td></tr>)}</tbody></table></div>}</details>}</div>}
        {currentProject&&<><p>Document stage: {recordStageCode||"Not mapped"}</p><p className={`sm:col-span-2 ${stageAllowsRevision?"text-muted-foreground":"text-destructive"}`}>{stageAllowsRevision?"Project document revisions are available for the mapped current stage or its immediate predecessor.":`Revision upload is held: project ${projectStageCode||"stage not mapped"} · document ${recordStageCode||"stage not mapped"} · lifecycle stages ${revisionStages.length}.`}</p></>}
      </div></details>}
      {files.isPending?<p className="text-xs">Loading private revisions…</p>:files.error?<p role="alert" className="text-xs text-destructive">{files.error.message} <Button variant="link" size="sm" disabled={files.isFetching} onClick={()=>void files.refetch()}>Retry check</Button></p>:<div className="divide-y rounded border">
        {citedFileId && !files.data?.some(f=>f.id===citedFileId) && <p role="status" className="p-3 text-xs text-muted-foreground">The cited original is unavailable for this document.</p>}
        {files.data?.map(f => {
          const cited = f.id === citedFileId;
          return <div key={f.id} className={`flex flex-wrap items-center justify-between gap-2 p-3${cited ? " bg-primary/10" : ""}`}>
            <div><p className="text-sm font-medium">{f.original_name}{cited && <span className="ml-2 text-xs text-primary">Cited revision</span>}</p>
              <p className="text-xs text-muted-foreground">Rev {f.revision} · {f.size_bytes.toLocaleString()} bytes · {f.checkFailed?"Storage check failed":!f.originalAvailable?"Original unavailable / upload pending":f.superseded_at?"Historical revision":"Stored original"}</p>
              {f.originalAvailable && !f.checkFailed && checkedFiles[f.id]===f.size_bytes && <p role="status" className="text-xs text-emerald-600 dark:text-emerald-400">SHA-256 verified on download</p>}</div>
            {!f.originalAvailable && <Button size="sm" variant="outline" disabled={files.isFetching} onClick={()=>void files.refetch()}>Retry check</Button>}<Button size="sm" variant="outline" disabled={busy||!f.originalAvailable} onClick={()=>void downloadOriginal(f.id)}>Download original</Button>
          </div>;
        })}
        {!files.data?.length&&<p className="p-3 text-xs text-muted-foreground">No private file has been uploaded for this document.</p>}
      </div>}
      {canUploadAtStage&&<div className="space-y-2 rounded-lg border border-dashed p-3"><p className="text-xs font-semibold">Add a new file revision to this document · maximum 25 MB</p><div className="flex flex-wrap items-center gap-2"><input ref={fileInput} aria-label="Original document file" type="file" disabled={busy} onChange={e=>setFile(e.target.files?.[0]||null)}/><label className="flex items-center gap-2 text-xs">Revision<select aria-label="File revision" className="rounded border bg-background p-2" value={revision} disabled={busy} onChange={e=>setRevision(e.target.value)}>{revisions.map(r=><option key={r} value={r}>{r}{r===revisions.at(-1)?" · Next":" · Existing package"}</option>)}</select></label><Button size="sm" disabled={busy||!file} onClick={()=>void upload()}>{busy?"Saving…":"Upload revision"}</Button></div>{file&&<p className="text-xs">Selected: {file.name}</p>}<p className="text-xs text-muted-foreground">Earlier originals remain in history. Uploading never grants client access or final approval.</p></div>}
      {canUpload&&!stageAllowsRevision&&currentProject&&<p role="note" className="rounded border border-amber-500/40 bg-amber-500/10 p-3 text-xs">File uploads are locked until the linked stage is current or immediately previous. Saving a separate unissued draft does not replace the file.</p>}
    </div>:null}
    <div hidden={Boolean(current)} className="space-y-2">
      {!embeddedProject&&<ResponsiveFilterBar label="Vault project"><CompactFilterSelect label="Project" icon={FolderKanban} value={projectFilter} onChange={setProjectFilter} options={[{value:"all",label:"All projects and common documents"},...projects.map(p=>({value:p.id,label:`${p.reference} · ${p.title}`}))]}/></ResponsiveFilterBar>}
      {libraryProject&&<AIS140DeliverableCoveragePanel key={libraryProject.id} initialView={coverageViews.current.get(libraryProject.id)} rememberView={view=>coverageViews.current.set(libraryProject.id,view)} unitOwner={defaultHardwareDraftDepartment("UNIT-EVIDENCE",availableDepartments.map(d=>d.code),activeCode)} project={{reference:libraryProject.reference,title:libraryProject.title}} documents={projectDraftList(libraryProject.id)} onOpenDocument={document=>{setCoveragePreview(document.id);previewTarget.current=document.id;setSourceTrail([]);setSelected(document.id);setNotice("");}}
        onDraft={canManage ? (template, title)=>{
          const unitOwner = template==="UNIT-EVIDENCE" ? defaultHardwareDraftDepartment("UNIT-EVIDENCE",availableDepartments.map(d=>d.code),activeCode) : undefined;
          if(template==="UNIT-EVIDENCE"&&!unitOwner)return;
          openRegistration(null,"Technical document",undefined,unitOwner);
          setScope("internal");
          setProjectId(libraryProject.id);
          setDraftTemplate(template);
          setTitle(`${libraryProject.reference} · ${template==="TECH-PRS" ? "Technical Product Requirement Specification" : title}`);
        } : undefined}/>}
      {renderLibrary?.({documents:projectFilter==="all"?documents:documents.filter(d=>d.projectId===projectFilter),departmentContext:department?.id||null,onSelectDocument:doc=>{setSelected(doc.id);setNotice("");},onUploadFile:openRegistration,readOnlyReason:canManage?undefined:"Your role can view authorized files. Registration and upload require the responsible lead or Admin."})}
    </div>
    {draftPreviewOpen && current && hasDraft && !printableDraft && <Dialog open onOpenChange={setDraftPreviewOpen}>
      <DialogContent><DialogHeader><DialogTitle>Draft preview</DialogTitle></DialogHeader>
        <p className="break-words text-sm">{current.title}</p>
        {draftQuery.isFetching ? <p role="status">Loading draft…</p> : <div role="alert">
          <p>{draftQuery.isError ? "The draft could not be loaded." : "No readable draft is available."}</p>
          <Button onClick={() => void draftQuery.refetch({cancelRefetch:false})}>Retry</Button>
        </div>}
      </DialogContent>
    </Dialog>}
    {draftPreviewOpen&&printableDraft&&printableDocument&&<DocumentStandardViewer
      key={selected}
      verification={plansForPrs?.length ? {cases:comparedCases,control:<div className="flex flex-wrap items-center gap-2 text-xs print:hidden">
        <label className="flex flex-wrap items-center gap-2 font-medium">Compare DVP
          <select className="max-w-full rounded border bg-card p-1.5" value={comparedPlan?.id??""} onChange={e=>chooseComparison(e.target.value)}>
            <option value="">Select a plan on this baseline</option>
            {plansForPrs.map(d=><option key={d.id} value={d.id}>{d.aiAssisted?"AI-assisted":d.manual?"Manual":"Standard"} · {d.updatedAt?.slice(0,10)} · #{d.id.slice(0,8)}</option>)}
          </select>
        </label>
        {comparedPlan && (comparisonQuery.isError?<button type="button" onClick={()=>void comparisonQuery.refetch()}>Load failed · Retry</button>:
          comparisonQuery.isPending?<span role="status">Loading plan…</span>:!comparedCases?<span role="alert">Cannot verify the source, revision or DVP targets.</span>:
          <span role="status">{verificationSummary(savedDraft,comparedCases)}</span>)}
      </div>}:undefined}
      draftSwitcher={currentProject && isAIS140Project(currentProject.reference,currentProject.title) && <>
        <span className="no-print text-xs font-medium text-foreground empty:hidden">{liveDraftContext(savedDraft?.projectRecordId,current?.projectId,currentProject)}</span>
        <DraftSwitcher currentId={selected}
        documents={projectDraftList(current?.projectId)}
        onOpen={id=>{setSourceTrail([]);if(coveragePreview===selected)setCoveragePreview(id);previewTarget.current=id;setSelected(id);setNotice("");}}/></>}
      reviewPanel={<>
        {coveragePreview===selected && <button type="button" className="no-print mx-4 my-1 text-xs text-primary underline" onClick={()=>{setCoveragePreview("");setDraftPreviewOpen(false);}}>Document details and revisions</button>}
        {savedDraft && isNarrative(savedDraft.sections[0]?.title) && savedDraft.priorDraft && !membership.isClient && current?.uploadScope==="internal" &&
          <SavedDraftComparison key={"comparison-"+selected} draft={savedDraft} source={linkedParent}
            queryKey={["shared-vault-draft",membership.organizationId,membership.membershipId,linkedParent?.id,linkedParent?.updatedAt]}
            parse={parseVaultDraftSnapshot} load={async()=>linkedParent?loadDraft({data:{documentId:linkedParent.id}}):null}
            open={()=>{if(linkedParent)openPinnedDraft(linkedParent.id,false,savedDraft.sections[0]?.title===manualTitle?"manual draft":"AI draft");}}/>}
        {sourceLinks.length>0 && <DraftSourceNav links={sourceLinks} handoff={sourceType==="FW-HANDOFF"} onOpen={openPinnedDraft}/>}
        {sourceReturn?.to===selected && documents.some(doc=>doc.id===sourceReturn.from) &&
          <Button className="no-print m-2" type="button" size="sm" variant="outline" onClick={()=>openPinnedDraft(sourceReturn.from,true)}>Back to {sourceReturn.label}</Button>}
        {import.meta.env.MODE === "staging" && current && savedDraft && viewBaseline && !baselineNotice &&
        !membership.isClient && (membership.role === "admin" || membership.role === "department_lead") &&
        availableDepartments.some(item => item.id === current.departmentId) &&
        <>{sourceType==="BOM" && savedDraft.releaseStatus==="Unissued" && <BomPartPicker key={"parts-"+current.id} id={current.id} scope={[membership.organizationId,membership.membershipId]} draft={savedDraft}
          architectures={(query.data??[]).flatMap(d=>{
            const m=d.metadata,b=m["savedRequirementBaseline"] as typeof viewBaseline;
            return m["scope"]==="internal"&&m["projectId"]===current.projectId&&m["draftType"]==="ARCH"&&m["draftReleaseStatus"]==="Unissued"&&
              b?.sheetId===viewBaseline.sheetId&&b?.version===viewBaseline.version&&b?.revision===viewBaseline.revision
              ? [{id:d.id,ref:String(m["reference"])}]:[];
          })}
          onSaved={async result=>{
            await query.refetch();
            if(coveragePreview===selected)setCoveragePreview(result.id);
            previewTarget.current=result.id;
            setSelected(result.id);
            setNotice(result.reference+" saved with a tentative part. No inventory was reserved.");
          }}/>}
        <Ais140DraftReview key={current.id} draft={savedDraft} documentId={current.id} sources={sourceLinks} onSave={async (proposal,requestId,manual,updates)=>{
          if (!current.departmentId || !current.part || !savedDraft.projectRecordId) throw Error("Document context unavailable.");
          const original = draftQuery.data as SerializableJson;
          if (!original || typeof original !== "object" || Array.isArray(original) || !Array.isArray(original["sections"]))
            throw Error("Reload the source draft.");
          const revision=narrativeRevision({...original,sections:original["sections"]},
            {documentId:current.id,reference:current.part},proposal,manual);
          const result = await register({data:{requestId,...(updates.length?{sourceUpdates:updates}:{}),payload:{
            title:current.title, documentType:current.type, departmentId:current.departmentId, scope:"internal",
            projectId:savedDraft.projectRecordId, ...(savedDraft.sourceRecordId ? {recordId:savedDraft.sourceRecordId} : {}),
            draftSnapshot:revision,
          }}});
          await query.refetch();
          if(coveragePreview===selected)setCoveragePreview(result.id);
          previewTarget.current=result.id;
          setSelected(result.id);
          setNotice(result.reference + (manual?" saved as an unissued manual draft.":" saved as an unissued AI-assisted draft."));
        }}/></>}
      </>}
      document={printableDocument} draft={printableDraft} source={printableDraft.snapshot.source??undefined} settings={draftBranding} settingsSourceNotice={savedDraft?.brandingVersion ? ("Organization branding Rev " + savedDraft.brandingVersion + " is saved with this draft.") : savedDraft?.branding ? "Header and footer use the branding saved with this draft." : "This draft uses the header and footer settings saved in this browser."} onClose={closePreview}/>}
    </>}
    {onCloseDraftEditor && !create && !lockedLaunch && <div className="flex items-center gap-2 text-xs">
      <p role={error ? "alert" : "status"}>{error || "Opening draft editor…"}</p>
      <Button size="sm" variant="ghost" onClick={()=>onCloseDraftEditor()}>Close</Button>
    </div>}
    <Dialog open={create} onOpenChange={open=>{if(!open&&!busy)closeRegistration();}}><DialogContent className={`grid grid-rows-[auto_minmax(0,1fr)] gap-4 overflow-hidden border-border/80 bg-card p-5 dark:border-white/30 sm:p-6 ${expandedEditor ? "h-dvh w-full max-w-none rounded-none sm:rounded-none" : "max-h-[min(88vh,820px)] w-[calc(100vw-2rem)] max-w-2xl rounded-2xl"}`}>
      <DialogHeader className="min-w-0 gap-1 pr-20 text-left">
        <Button type="button" variant="outline" size="icon" className="absolute right-14 top-3 size-8 rounded-full"
          aria-label={expandedEditor ? "Restore compact editor" : "Expand editor to full screen"}
          title={expandedEditor ? "Restore compact editor" : "Expand editor to full screen"}
          onClick={() => setExpandedEditor(!expandedEditor)}>
          {expandedEditor ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </Button>
        <DialogTitle className="text-lg font-semibold tracking-tight">{lockedLaunch ? "Review document draft" : "Add document"}</DialogTitle><DialogDescription className="max-w-2xl text-sm leading-relaxed">Add a common document or choose a project, enter its details and original file, then save once. Approval and release are separate.</DialogDescription></DialogHeader>
      <form className="document-form-scroll min-h-0 min-w-0 space-y-4 overflow-y-auto overscroll-contain pr-2 [&>*]:min-w-0 [&_button]:max-w-full [&_button]:truncate [&_input]:max-w-full [&_select]:max-w-full" onSubmit={async e=>{e.preventDefault();if(!department||ownerUnavailable||busy)return;setBusy(true);setError("");try{
        if(!createdDraft && invalidSar)throw Error("Select matching architecture sources before saving.");
        if (!createdDraft && kpaSource && (!selectedKpa || kpaQuery.isFetching || kpaQuery.isError))
          throw Error("Wait for the linked Key-Part Analysis or retry the source read.");
        if(!createdDraft && scopeBlocksDraft) throw new Error("Choose Internal project to save this draft.");
        if(!createdDraft && changedLaunchBaseline) throw new Error("The approved baseline changed. Reopen the draft from Requirements & Feasibility.");
        if(!createdDraft && originalRecordIds.length && engineeringOriginals.isError) throw new Error("The controlled engineering originals could not be checked. Reload before saving.");
        if(pendingFile&&ingestionResult?.checksum){const selectedChecksum=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await pendingFile.arrayBuffer()))).map(v=>v.toString(16).padStart(2,"0")).join("");if(selectedChecksum!==ingestionResult.checksum)throw new Error("The selected file changed after extraction. Re-select it and review the extracted values again.");}
        if(!createdDraft && nativeSourceRequired && (!sourceFileId || !sourceFiles.some(file=>file.id===sourceFileId))) throw new Error("Choose a current source Gerber revision for this project before saving.");
        if(!createdDraft && ais140KeyPartsTemplate && (!ais140KeyPartsDraft || scope!=="internal" || !baseline)) throw new Error("Select an AIS140 internal project with an approved/frozen requirements baseline for Key-Part Analysis.");
        let draft=createdDraft;
    if(!draft){if(budgetTemplate&&(!budgetDraft||budgetQuery.isFetching||budgetQuery.isError))throw Error("Select an internal project and wait for the authorized budget data.");if(assetCostTemplate&&(!assetCostDraft||people.isFetching||people.isError||projectsQuery.isFetching||projectsQuery.isError))throw Error("Select an internal project and wait for its approved asset and cost sources.");if(scheduleTemplate&&(!scheduleDraft||people.isFetching||people.isError||projectsQuery.isFetching||projectsQuery.isError))throw Error("Select an internal project with a saved requirement sheet for the schedule draft.");if(activeDraftType==="PROJECT-DEPENDENCIES"&&!dependencyDraft)throw Error("Select an internal project for the dependency draft.");if(activeDraftType==="PROJECT-AUDIT"&&(!projectAudit||query.isFetching||query.isError||projectsQuery.isFetching||projectsQuery.isError||people.isFetching||people.isError))throw Error("Select an internal project and wait for its saved Vault and lifecycle records.");if(requiresApprovedRequirementsBaseline&&(!selectedDraftProject||scope!=="internal"||!baseline))throw Error("Select an internal project with an approved requirements baseline before saving this draft.");if(architectureTemplate&&(!selectedDraftProject||scope!=="internal"||!baseline))throw Error("Select an internal project with an approved requirements baseline for the architecture draft.");if(ais140DatasheetTemplate&&(!ais140DatasheetDraft||scope!=="internal"||!baseline))throw Error("Select an internal AIS140 project with an approved requirements baseline for the datasheet draft.");if(ais140OtaGuideTemplate&&(!ais140OtaGuideDraft||scope!=="internal"||!baseline))throw Error("Select an AIS140 project with an approved/frozen requirements baseline for the OTA command guide.");if(ais140InstallationGuideTemplate&&(!ais140InstallationGuideDraft||scope!=="internal"||!baseline))throw Error("Select an internal AIS140 project with its approved/frozen requirements baseline for the user and installation guide.");if(ais140EolSopTemplate&&(!ais140EolSopDraft||scope!=="internal"||!baseline))throw Error("Select an internal AIS140 project with its approved/frozen requirements baseline for the EOL SOP.");if(intakeTemplate&&(!intakeSheet||scope!=="internal"))throw Error("Select an internal project with a saved requirement sheet for this template.");if(eolSopDraft&&(scope!=="internal"||!selectedDraftProject))throw Error("Select an internal project for the EOL SOP.");if(unrelatedUnitSource)throw Error("Choose a related test run or QA dispatch sign-off for Unit Evidence.");if(incompleteOwnerInput)throw Error("Complete both the owner input and reference, or clear both before saving.");if(tracePending||engineeringPending||readsEngineering&&draftEngineering.isError||readsRequirements&&selectedDraftProject&&(baselineQuery.isError||needsCatalogue&&catalogueQuery.isError||includeReuseEvidence&&(reusablePcbQuery.isError)))throw Error("One or more draft sources are unavailable. Reload the project before saving this draft.");registrationRequest.current ||= createUuid();const result=await register({data:{requestId:registrationRequest.current,payload:{title,documentType:kind,scope,departmentId:department.id,...(uploadProfileId?{uploadProfileId}:{}),...(projectId?{projectId}:{}),...(recordId?{recordId}:{}),...(sourceFileId?{sourceFileId}:{}),...(draftSnapshot?{draftSnapshot}:{})}}});draft={id:result.id,reference:result.reference};setCreatedDraft(draft);registrationRequest.current=null;}
        if(!pendingFile){await query.refetch();if(onCloseDraftEditor){onCloseDraftEditor(draft);return;}setSelected(draft.id);setCreate(false);setCreatedDraft(null);setNotice(`${draft.reference} saved to Vault as an unissued Draft. No original file, approval or release is recorded.`);return;}
        const linkedRevision = Object.values(engineeringOriginalTypes).flat().some(type=>type===kind)
          ? stringFields(selectedDraftSource?.fields??{})["revision"]?.trim() : undefined;
        await uploadOriginal(draft.id,pendingFile,linkedRevision||"01");
        if(onCloseDraftEditor){await query.refetch();onCloseDraftEditor(draft);return;}
        await query.refetch();setSelected(draft.id);setCreate(false);setPendingFile(null);setCreatedDraft(null);setNotice(`${draft.reference} saved with its original file as a Draft. It has not been approved or released.`);
      }catch(e){setError(e instanceof Error?e.message:"The document could not be saved. Your selected file is preserved for retry.");}finally{setBusy(false);}}}>
        {architectureTemplate && baseline && scope==="internal" && <ArchitectureChoices selection={sarSelection}
          disabled={busy||Boolean(createdDraft)} kind={id=>{const first=vaultMeta.get(id)?.["firstSection"];return first===manualTitle?"Manual":hasAiDraftLabel(first)?"AI-assisted":"Standard";}}
          onPick={(type,id)=>{registrationRequest.current=null;setSarPins(prev=>({...prev,[type]:id}));}}/>}
        {architectureTemplate && kpaSource && !selectedKpa && <p role="status">{kpaQuery.isFetching ? "Loading linked Key-Part Analysis…" : "Key-Part Analysis unavailable."}
          {!kpaQuery.isFetching && <Button type="button" variant="link" onClick={()=>void kpaQuery.refetch()}>Retry</Button>}</p>}
        {priorHardwareDraft&&<p className="text-xs text-muted-foreground">Follow-up to {priorHardwareDraft.reference}. Source fields are regenerated from the current approved records.</p>}
        {lockedLaunch && <section aria-label="Locked requirements used in draft" className="rounded-md border bg-muted/20 p-3 text-xs">
          <strong>{lifecycleIntakeTemplates.get(lockedLaunch.type) ?? hardwareDraftOptions.find(option => option.type===lockedLaunch.type)?.label}</strong><p>{selectedDraftProject?.reference} · Internal project · Requirements Rev {lockedLaunch.revision} · version {lockedLaunch.version}</p>
          {changedLaunchBaseline ? <p role="alert">This baseline changed. Reopen the draft from Requirements &amp; Feasibility.</p>
            : <p>{tracePending ? "Loading approved values and source evidence…" : `${lockedDraftCoverage} · ${normalizedGeneratedDraft.missingFields.length} document details/evidence to complete · baseline approved and frozen in Rev ${lockedLaunch.revision}`}</p>}
          {!changedLaunchBaseline && !tracePending && <ul className="mt-2 space-y-1">
            {lockedPreviewRows.slice(0,4).map(row=>
              <li className="rounded border border-border bg-background px-2 py-1" key={`${row.section}:${row.field}`}>
                <p><span className="font-medium">{row.field}</span> · {row.value}</p><p className="text-[10px] text-muted-foreground">{row.section}</p>
              </li>)}
          </ul>}
        </section>}
        {lockedDraftOwners && <label className="grid gap-1.5 text-xs font-medium">Owning department<select className="h-9 rounded-md border border-input bg-background px-2" value={ownerUnavailable ? "" : activeCode} disabled={busy||Boolean(createdDraft)||lockedDraftOwners.length < 2} onChange={event=>setSelectedDepartmentCode(event.target.value)}>
          {ownerUnavailable && <option value="">Department management access required</option>}
          {lockedDraftOwners.map(code=><option key={code} value={code}>{availableDepartments.find(d=>d.code===code)?.name || code} ({code})</option>)}
        </select></label>}
        {waveformSourceMissing&&<p role="status" className="text-xs text-muted-foreground">Choose Internal project and a related test run with a saved revision.</p>}
        {scopeBlocksDraft&&<p role="status" className="rounded border border-amber-500/40 p-2 text-xs">Choose Internal project to preview and save this draft.</p>}
        {ais140OtaGuideTemplate&&!hasOtaSource&&<p role="status">Controlled OTA workbook unavailable. Attach the approved source before drafting.</p>}
        {ais140OtaProjectMismatch&&<p role="status" className="rounded border border-amber-500/40 p-2 text-xs">Choose an AIS140 project; this source guide is specific to the AIS140 firmware reference pack.</p>}
        {ais140KeyPartsProjectMismatch&&<p role="status" className="rounded border border-amber-500/40 p-2 text-xs">Choose an AIS140 project; Key-Part Analysis is tied to the AIS140 source pack.</p>}
        {!lockedLaunch && <div className="grid gap-3 sm:grid-cols-2"><label className="grid min-w-0 gap-1.5 text-xs font-medium text-foreground">Scope<select disabled={Boolean(createdDraft||priorHardwareDraft||lockedLaunch)} className="h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-sm font-normal shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:border-white/35 disabled:cursor-not-allowed disabled:opacity-60" value={scope} onChange={e=>{const next=e.target.value as typeof scope;setScope(next);setProjectId("");setRecordId("");setSourceFileId("");setSourceFiles([]);}}><option value="common">Common / standards</option><option value="internal">Internal project</option><option value="client">Client project</option><option value="department">Other department work</option></select></label><label className="grid min-w-0 gap-1.5 text-xs font-medium text-foreground">Document type<select disabled={Boolean(createdDraft||priorHardwareDraft||lockedLaunch)} className="h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-sm font-normal shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:border-white/35 disabled:cursor-not-allowed disabled:opacity-60" value={kind} onChange={e=>{setKind(e.target.value);setSourceFileId("");setSourceFiles([]);}}>{documentKindsForDepartment.map(k=><option key={k}>{k}</option>)}</select></label></div>}
        {kind==="HR Letter"&&<p role="note" className="rounded border border-primary/30 bg-primary/5 p-2 text-xs">HR/HROPS originals stay in the controlled Vault. Upload verifies the stored file’s integrity; it does not issue the letter. HR review and the employee’s acknowledgement remain separate steps.</p>}
        {!lockedLaunch&&(scope==="internal"||scope==="client")&&<SharedMasterSelect label="Project" required value={projectId} disabled={Boolean(createdDraft||priorHardwareDraft||lockedLaunch)} onChange={id=>{setProjectId(id);setRecordId("");setSourceFileId("");setSourceFiles([]);}} options={projects.map(p=>({value:p.id,label:`${p.reference} · ${p.title}`}))}/>}
        <label className="grid gap-1.5 text-xs font-medium text-foreground">Title<input required disabled={Boolean(createdDraft)} maxLength={300} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal shadow-sm outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:border-white/35 disabled:cursor-not-allowed disabled:opacity-60" value={title} onChange={e=>setTitle(e.target.value)}/></label>
        {projectId&&(scope==="internal"||scope==="client")&&<div className="grid gap-1">
          <SharedMasterSelect
            label={waveformOriginal ? "Related test run" : unitEvidenceDraft ? "Test run or QA dispatch sign-off (optional)" : eolSopDraft ? "Approved fixture revision" : hardwareTemplate === "STATION-WIRING" ? "Reviewed fixture revision or related record" : "Related record (optional)"}
            required={waveformOriginal}
            value={recordId}
            disabled={Boolean(createdDraft)}
            onChange={setRecordId}
            options={[...fixtureChoices,...relatedOptions]}
          />
          {fixtureChoices.length > 1 && !fixtureChoices.some(option => option.value === recordId) &&
            <p className="text-xs text-muted-foreground">Choose the approved fixture revision for this station draft.</p>}
        </div>}
        {!lockedLaunch && <label className="grid gap-1.5 text-xs font-medium text-foreground">Draft template<select disabled={Boolean(createdDraft||lockedLaunch)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal shadow-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 dark:border-white/35 disabled:cursor-not-allowed disabled:opacity-60" value={draftTemplate||inferredDraftType||""} onChange={e=>selectDraftTemplate(e.target.value)}><option value="">Auto-detect from title and related record</option>{Object.keys(DOCUMENT_FORMATS).sort().map(code=><option key={code} value={code}>{code==="CLAIMS-REVIEW"?"Technical claims review":code==="ECN-REVIEW"?"ECN applicability review":code==="LESSONS-REVIEW"?"Lessons learned review":code==="FW-HANDOFF"?"Firmware and jig handoff":code==="PCB-REVIEW"?"AIS140 PCB source review":code==="DVP-PLAN"?"Design Verification Plan (QA)":lifecycleIntakeTemplates.get(code) || (code === "DATASHEET" ? "AIS140 Datasheet" : code === "AIS140-INSTALL-GUIDE" ? "AIS140 User and Installation Guide" : code === "KEY-PARTS" ? "AIS140 Key-Part Analysis" : code === "OTA-GUIDE" ? "AIS140 OTA Command Guide" : code === "EOL-SOP" ? "EOL Functional Testing SOP" : code === "PROJECT-AUDIT" ? "Project Cycle Audit" : code === "PROJECT-DEPENDENCIES" ? "Project Deliverable Dependencies" : code === "PROJECT-SCHEDULE" ? "Project Timeline and Lead Times" : code === "PROJECT-ASSET-COST" ? "Asset Utilization and Prototype Costs" : code === "PROJECT-BUDGET-VARIANCE" ? "Project Budget vs. Actual" : code)}</option>)}</select></label>}
        {hsiSources.filter(source => source.options.length > 1 || hsiSelections?.[source.kind]).map(source =>
          <SharedMasterSelect key={source.kind} label={source.label} value={hsiSelections?.[source.kind] || (source.options.some(option => option.value === recordId) ? recordId : "")}
            disabled={Boolean(createdDraft)} options={source.options} onChange={id => setHsiDesignSelection(previous => ({
              ...previous, [projectId]: { ...previous[projectId], [source.kind]: id },
            }))}/>)}
        {!createdDraft && !lockedLaunch && suggestedTemplates.length > 0 && <div className="space-y-1.5 text-xs">
          <p className="font-medium">Draft templates for {selectedStage}</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestedTemplates.map(code => <Button key={code} type="button" size="sm" variant="outline" aria-pressed={activeDraftType === code} onClick={() => selectDraftTemplate(code)}>
              {code==="DVP-PLAN"?"Design Verification Plan · QA":lifecycleIntakeTemplates.get(code) || (code === "DATASHEET" ? "AIS140 Datasheet" : code === "AIS140-INSTALL-GUIDE" ? "AIS140 User and Installation Guide" : code === "KEY-PARTS" ? "AIS140 Key-Part Analysis" : code === "EOL-SOP" ? "EOL Functional Testing SOP" : code === "PROJECT-AUDIT" ? "Project Cycle Audit" : code === "PROJECT-DEPENDENCIES" ? "Project Deliverable Dependencies" : code === "PROJECT-SCHEDULE" ? "Project Timeline and Lead Times" : code === "PROJECT-ASSET-COST" ? "Asset Utilization and Prototype Costs" : code === "PROJECT-BUDGET-VARIANCE" ? "Project Budget vs. Actual" : code)}
            </Button>)}
          </div>
        </div>}
        {requirementCoverage.length>0&&<details className="rounded border border-border p-3 text-xs">
          <summary className="cursor-pointer font-semibold">Locked parameter coverage · {requirementCoverage.length}</summary>
          <ul className="mt-2 max-h-64 divide-y overflow-auto" aria-label="Locked parameter coverage">
            {requirementCoverage.map((row,index)=><li className="py-1.5" key={`${row.id}-${index}`}>
              <p className="font-medium">{row.label}</p><p className="text-muted-foreground">{row.owner} · {row.disposition}</p>
            </li>)}
          </ul>
        </details>}
        {ownerFields.length>0&&<details className="rounded border border-border p-3 text-xs">
          <summary className="cursor-pointer font-semibold">Draft owner inputs</summary>
          <p className="mt-2 text-muted-foreground">Add working notes with a source reference. Both fields are needed to include an entry in the draft; these document inputs do not reopen an approved requirements baseline.</p>
          <fieldset disabled={busy||Boolean(createdDraft)} className="mt-2 grid gap-2">
            {ownerFields.map(({field,label})=>{
              const input=ownerInputs[field]??{value:"",reference:""};
              const update=(patch:Partial<HardwareOwnerInput>)=>setHardwareOwnerInputs(previous=>({
                ...previous,[ownerInputScope]:{...previous[ownerInputScope],[field]:{...input,...patch}},
              }));
              return <div key={field} className="grid gap-1 rounded border border-border p-2">
                <label className="grid gap-1">{label}<textarea rows={2} maxLength={1000} className="rounded border border-input bg-background p-1.5" value={input.value} onChange={event=>update({value:event.target.value})}/></label>
                <label className="grid gap-1">Reference for {label}<input maxLength={250} className="rounded border border-input bg-background p-1.5" value={input.reference} onChange={event=>update({reference:event.target.value})}/></label>
              </div>;
            })}
          </fieldset>
        </details>}
        {referenceBom && <div className="rounded-lg border p-3 text-sm">
          <label>{pinoutReference?"Connector pinout workbook":"Reference BOM workbook"}<input type="file" key={activeDraftType+selectedDraftProject?.id} accept=".xlsx" className="block my-2" onChange={async e=>{
            const request=++bomRequest.current;
            const file=e.target.files?.[0];
            setBomSource(undefined);setBomWarning("");
            if(!file)return;
            try{
              const parsed=pinoutReference ? await readPinout(file,"98f637e8b9a64224b2392e4d6d17617e874215ddd698f8754888edd8089ea8ea") : await readReferenceBom(file,combinedBom,combinedBom?"422B288B67A94F092F50BBD5591682637ED9B5E412C080AD866C1059248F62A6":"F095E51F914BED1BDB86DD7D1B90CFE63DFECF3CD46C8B60B84632C36CD9A775");
              if(bomRequest.current===request)setBomSource(parsed);
            }catch(err){if(bomRequest.current===request)setBomWarning(err instanceof Error?err.message:"Cannot read workbook")}
          }}/></label>
          {bomWarning && <p role="alert">{bomWarning}</p>}
          {bomSource ? <p>{bomSource.pinout?"Two 16-pin maps · review only":bomSource.sections.flatMap(s=>s.rows).length+" tentative lines"} · {bomSource.issues.length} flagged for review{!controlledDraft && " · Requires a frozen AIS140 baseline"}</p> : <p>Choose the TCU-03 {pinoutReference?"Connector Pinout 16Pin-20Pin":combinedBom?"TOP-BOT EG915":"BOT V3.3.5"} workbook. The original stays local.</p>}
        </div>}
        {!referenceBom && controlledReview && !controlledDraft && !tracePending && <p role="alert">Choose an internal AIS140 project with a frozen baseline and verified review reference.</p>}
        {firmwareHandoff && !firmwareDraft && !tracePending && <p role="alert">Select an internal AIS140 project with a frozen baseline and matching department drafts.</p>}
        {pcbReview && !pcbDraft && !tracePending && <p role="alert">Select an internal AIS140 project with a frozen selection to review PCB sources.</p>}
        {trackerProcedure && baseline && !procedureDraft && <p role="alert">This procedure needs selected parameters from the same frozen project.</p>}
        {baselineUnavailable&&<p role={baselineQuery.isError?"alert":"status"} className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs">{baselineQuery.isError?"The approved requirements status could not be loaded. Retry before saving a source-based draft.":`This project has no approved requirements baseline yet. Its current requirements sheet is ${baselineQuery.data?.sheets.find(sheet=>sheet.project_record_id===selectedDraftProject?.id)?.status ?? "not approved"}. This preview is provisional; saving a baseline-based draft unlocks only after department reviews and baseline approval are complete.`}</p>}
        {historicalBaselineNotice&&<p role="status" className="rounded-md border border-blue-500/35 bg-blue-500/5 p-3 text-xs">{historicalBaselineNotice}</p>}
        {generatedDraft.supported&&!scopeBlocksDraft&&<details className="rounded-lg border bg-muted/20 p-3 text-xs"><summary className="cursor-pointer font-semibold">Draft preview · {generatedDraft.type} · {previewCoverageSummary}</summary><p className="mt-2 text-muted-foreground">Template {generatedDraft.templateVersion} · {generatedDraft.catalogueFamilyId||"No catalogue family"} · {baseline ? `Requirements baseline: Approved / frozen · Rev ${baseline.revision} v${baseline.version}. Remaining items are for completing this document's details and evidence only; the approved baseline remains unchanged. ${normalizedGeneratedDraft.missingFields.length} document details/evidence remain.` : requiresApprovedRequirementsBaseline ? "This is a provisional preview and cannot be saved as a baseline-based draft until department reviews and baseline approval are complete." : `${normalizedGeneratedDraft.missingFields.length} document details/evidence need owner input. This remains an unissued draft.`}</p>{normalizedGeneratedDraft.missingFields.length > 0 && <ul className="mt-2 max-h-32 list-disc overflow-auto pl-5" aria-label="Document details and evidence to complete">{normalizedGeneratedDraft.missingFields.flatMap((field,index)=>{const label=documentOpenItemLabel(normalizedGeneratedDraft.type,field,baseline);return label?<li key={index}>{label}</li>:[];})}</ul>}<div className="mt-2 max-h-72 space-y-2 overflow-auto">{normalizedGeneratedDraft.sections.map(section=><div key={section.title}><p className="font-medium">{section.title}</p>{activeDraftType==="DVP-PLAN"&&section.title.startsWith("Requirement-to-test planning matrix")?<DvpPreviewCases rows={section.rows}/>:section.rows.map(([field,value,source],rowIndex)=><p key={rowIndex}><span className="font-medium">{draftFieldLabel(field)}:</span> {value} <span className="text-muted-foreground">({source})</span></p>)}</div>)}</div></details>}
        {!generatedDraft.supported&&<p className="text-xs text-muted-foreground">No matching auto-draft template was found. Choose a template above or upload the controlled original; the system will not invent document values.</p>}
        {nativeSourceRequired&&<>{!projectId&&<p role="note" className="rounded border border-amber-500/40 bg-amber-500/10 p-3 text-xs">Panel ZIP and Stencil PCB fab need a project and its current Gerber source revision. Choose Internal project or Client project first.</p>}<SharedMasterSelect label="Source Gerber revision" required value={sourceFileId} disabled={Boolean(createdDraft)||sourceFilesStatus!=="ready"} onChange={setSourceFileId} options={sourceFiles.map(f=>({value:f.id,label:f.label}))}/>{projectId&&sourceFilesStatus==="loading"&&<p role="status" className="text-xs text-muted-foreground">Checking current Gerber revisions for this project…</p>}{projectId&&sourceFilesStatus==="ready"&&!sourceFiles.length&&<p role="note" className="rounded border border-amber-500/40 bg-amber-500/10 p-3 text-xs">No current Gerber revision is linked to this project. Register a Gerber ZIP and upload its original file first. Panel ZIP and Stencil PCB fab drafts stay unavailable until then.</p>}{projectId&&sourceFilesStatus==="error"&&<p role="alert" className="text-xs text-destructive">Gerber revisions could not be checked. Retry after the document list is available.</p>}</>}
        <label className="grid gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-3 text-xs font-medium text-foreground transition hover:border-primary/50 hover:bg-muted/35 dark:border-white/35 sm:p-4">Original file <span className="font-normal text-muted-foreground">Optional for a metadata-only draft</span><input aria-label="Original document file" className="block w-full cursor-pointer rounded-lg border border-border/80 bg-background px-2 py-2.5 text-xs font-normal text-muted-foreground shadow-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-secondary-foreground hover:file:bg-secondary/80 dark:border-white/30 disabled:cursor-not-allowed disabled:opacity-60" type="file" disabled={busy||Boolean(createdDraft)} onChange={e=>{const next=e.target.files?.[0]||null;setPendingFile(next);if(next&&!title)setTitle(next.name.replace(/\.[^.]+$/,""));}}/></label>
        {pendingFile&&<p className="text-xs text-muted-foreground">Selected: {pendingFile.name} · {(pendingFile.size/1024).toFixed(1)} KB</p>}{pendingFile&&<div className="rounded border bg-muted/20 p-3 text-xs"><p className="font-semibold">Smart Upload extraction and review</p>{ingestionBusy?<p role="status">Reading supported text/table fields and calculating SHA-256…</p>:ingestionResult?<><p>{ingestionResult.summaryMessage} · {ingestionResult.status} · SHA-256 {ingestionResult.checksum}</p>{ingestionResult.warnings.map((warning,index)=><p key={index} className="text-amber-700">{warning}</p>)}{matchSummary&&<p>Canonical matches — Project: {matchSummary.projectResolution.status}{matchSummary.projectResolution.matchedReference?` (${matchSummary.projectResolution.matchedReference})`:""}; Customer: {matchSummary.customerResolution.status}; Supplier: {matchSummary.supplierResolution.status}. Matches never auto-link the document.</p>}{ingestionResult.extractedFields.length>0?<div className="mt-2 max-h-40 space-y-1 overflow-auto">{ingestionResult.extractedFields.slice(0,40).map(field=><label key={field.id} className="grid gap-1 rounded bg-background p-2"><span className="font-medium">{field.label} · {field.confidence} · {field.provenance.sourceFile}{field.provenance.row?` row ${field.provenance.row}`:""}{field.provenance.line?` line ${field.provenance.line}`:""}{field.provenance.locator?` · ${field.provenance.locator}`:""}</span><input className="rounded border bg-background p-1" value={field.value} onChange={event=>setIngestionResult(previous=>previous?{...previous,extractedFields:previous.extractedFields.map(item=>item.id===field.id?{...item,value:event.target.value}:item)}:null)}/></label>)}</div>:<p>No structured values were extracted; the original remains available for manual review.</p>}</>:<p role="alert">Extraction review is unavailable; you can keep the original as a Draft and review it manually.</p>}<p className="mt-2 text-muted-foreground">Only source-backed values are shown. Saving records a Draft and review provenance; no approval, release, PO, payment, stock update, or lifecycle change occurs.</p></div>}{!pendingFile&&!createdDraft&&<p className="text-xs text-muted-foreground">Save a metadata-only Draft now, or attach the original file in this same step. No sample file is created.</p>}{createdDraft&&<p className="text-xs text-muted-foreground">Draft {createdDraft.reference} is registered. Retry uploads this same file without making another record.</p>}{error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border/70 bg-card/95 pt-3 backdrop-blur supports-[backdrop-filter]:bg-card/85"><Button type="button" variant="outline" disabled={busy} onClick={closeRegistration}>Cancel</Button><Button disabled={busy||ingestionBusy||waveformSourceMissing||ownerUnavailable||(!createdDraft&&(invalidSar||tracePending||engineeringPending||scopeBlocksDraft||changedLaunchBaseline||baselineUnavailable||(controlledReview&&!controlledDraft)||(firmwareHandoff&&!firmwareDraft)||(pcbReview&&!pcbDraft)||(trackerProcedure&&!procedureDraft)))||!title.trim()||((scope==="client"||scope==="internal")&&!projectId)||(nativeSourceRequired&&!sourceFileId)}>{busy?pendingFile?"Saving document & uploading…":"Saving Draft…":createdDraft?"Retry original upload":tracePending||engineeringPending?"Loading draft sources…":pendingFile?"Save document & upload original":"Save Draft without original"}</Button></div>
      </form></DialogContent></Dialog>
  </section>;
}
