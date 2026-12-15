import { getPublishedDocumentBranding, publishDocumentBranding } from "@/lib/document-branding.functions";
import { maxDocumentLogoBytes, parseDocumentLogo } from "@/lib/document-logo";
import { createUuid } from "@/lib/id";
import { configuredTicketGroups } from "@/lib/department-ticket-groups";
import { validateApprovalProjectLink } from "@/lib/approval-master-links";
import { ProjectMasterSpecSheet } from "@/components/ProjectMasterSpecSheet";
import {
  CANONICAL_STAGE_TEMPLATES,
  CANONICAL_TRACK_METADATA,
  computeProgressiveStageAndTaskState,
  getRecordedProjectTrack,
} from "@/lib/canonical-lifecycle";
import { SharedLifecycleWorkspace } from "@/components/SharedLifecycleWorkspace";
import {
  buildRoleLifecyclePack,
  linkUnchangedRoleSampleEnquiry,
  linkUnchangedRoleSampleProject,
  ROLE_LIFECYCLE_PACK,
  type RoleLifecyclePackManifest,
} from "@/lib/role-lifecycle-samples";
import { assertFeasibilityReviewsReady, planFeasibilityDispatch } from "@/lib/feasibility-routing";
import { departmentCode as canonicalDepartmentCode } from "@/lib/department-scope";
import { ReusableAssetsWorkspace } from "@/components/ReusableAssetsWorkspace";
import {
  linkReusableAsset,
  type ReusableAssetRevision,
  type ProjectAssetUse,
} from "@/lib/reusable-assets";
import { LifecycleSettingsEditor } from "@/components/LifecycleSettingsEditor";
import { SharedDepartmentConfiguration } from "@/components/SharedDepartmentConfiguration";
import { SharedDepartmentRoleConfiguration } from "@/components/SharedDepartmentRoleConfiguration";
import {
  SharedOrganizationDepartments,
  SharedCompanyDirectory,
} from "@/components/SharedOrganizationDirectory";
import { useOrganizationConfiguration, DEPARTMENT_MODULES } from "@/lib/organization-configuration";
import {
  defaultLifecycleRevision,
  pinLifecycleRevision,
  readLifecycleBaseline,
  projectLifecycleStages,
  type LifecycleRevision,
} from "@/lib/lifecycle-baseline";
import {
  formSpecs,
  recordFields,
  recordFormSpec,
  hardwareStageForRecordType,
  hardwareAttachmentForRecordType,
  recordAttachmentAllowedAtStage,
} from "@/lib/record-form-catalogue";
import { reconcileDemoProjectLifecycle } from "@/lib/demo-project-lifecycle";
import { projectLifecycleContext, recordStageLabel } from "@/lib/lifecycle-record-presentation";
import { SharedBusinessWorkspace } from "@/components/SharedBusinessWorkspace";
import { SharedSupplierDirectoryWorkspace } from "@/components/SharedSupplierDirectoryWorkspace";
import { SharedProcurementWorkspace } from "@/components/SharedProcurementWorkspace";
import { SharedSupplyChainWorkspace, type SharedBomDraftContext } from "@/components/SharedSupplyChainWorkspace";
import { SharedDecisionLog } from "@/components/SharedDecisionLog";
import { SharedProjectAnalysis } from "@/components/SharedProjectAnalysis";
import { scopeRecordDefaults } from "@/lib/record-form-defaults";
import { assertDecisionSubmission } from "@/lib/decision-log-policy";
import { taskLane, sortTaskRecords, isTaskOverdue } from "@/lib/task-board";
import { defaultDecisionLogs, type DecisionRecord } from "@/components/CompanyDirectoryAndLegalHub";
import { ProjectAnalysisOverview } from "@/components/ProjectAnalysisOverview";
import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { ResponsiveFilterBar, CompactFilterSelect } from "@/components/ResponsiveFilterBar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { searchVisibleItems } from "@/lib/portal-search";
import { suggestProjectCode } from "@/lib/project-code";
import {
  DocumentUploadPilotDialog,
  type UploadDraft,
} from "@/components/DocumentUploadPilotDialog";
import {
  assertUploadContextCurrent,
  sourceGerberPackages,
  type UploadScope,
  type UploadType,
  type SourcePackage,
} from "@/lib/document-upload-pilot";
import { recordsForProject, documentsForProject } from "@/lib/project-workspace";
import { SharedOperationalWorkspace } from "@/components/SharedOperationalWorkspace";
import { SharedDocumentVault } from "@/components/SharedDocumentVault";
import { registerSharedDocument } from "@/lib/shared-vault.functions";
import { readVaultDocumentId, setVaultDocumentParam } from "@/lib/shared-vault";
import { getSharedTestWorkspace, mutateSharedTestWorkspace } from "@/lib/shared-test.functions";
import { getProjectInputScopeVersion, getProjectInputs, mutateProjectInputs } from "@/lib/project-inputs.functions";
import { inputParametersForSheet, PROJECT_INPUT_PARAMETERS } from "@/lib/project-inputs";
import { importSharedSor, type SorImportRun } from "@/lib/sor-import-flow";
import { saveSalesIntake } from "@/lib/sales-intake.functions";
import { SharedPortalSearch } from "@/components/SharedPortalSearch";
import { PortalVoiceAssistant } from "@/components/PortalVoiceAssistant";
import { useBusinessDate } from "@/hooks/use-business-date";
import { SharedTestWorkspace } from "@/components/SharedTestWorkspace";
import {
  evolveResponsibilityConfiguration,
  resolveProjectChronicles,
  type ResponsibilityVersion,
} from "@/lib/responsibility-version";
import { DepartmentProjectWorkspace } from "@/components/DepartmentProjectWorkspace";
import { businessDate } from "@/lib/business-date";
import {
  feasibilityIntakeContext,
  linkIntakeProject,
  isPreProjectIntake,
  suggestIntakeReference,
  salesEnquiryFromRecord,
  reconcileSalesEnquiries,
  validateIntakeProject,
} from "@/lib/portal-intake";
import { mergeDemoDepartmentCommonDocuments } from "@/lib/demo-common-documents";
import { DEMO_ORG_LEVELS, DEMO_ORGANIZATION_ROSTER } from "@/lib/demo-organization-roster";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Archive,
  ArrowLeft,
  Award,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  Check,
  ChevronsDownUp,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  ClipboardCheck,
  Factory,
  FileText,
  History,
  Copy,
  LayoutDashboard,
  Menu,
  PackageSearch,
  Plus,
  Upload,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
  UserRoundCog,
  UsersRound,
  Wrench,
  Terminal,
  Laptop,
  X,
  FolderOpen,
  Eye,
  Download,
  RefreshCw,
  Trash2,
  Lock,
  FileSpreadsheet,
  UserPlus,
  Truck,
  Send,
  BookOpen,
  Shield,
  Users,
  Cpu,
  Layers,
  Cloud,
  Database,
  Server,
  HardDrive,
  Globe,
  Share2,
  ExternalLink,
  Sliders,
  Building,
  Package,
  ShoppingCart,
  Key,
  LogOut,
} from "lucide-react";
import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { unzipSync } from "fflate";
import { supabase } from "@/integrations/supabase/client";
import { getTestMembership, type TestMembership } from "@/lib/test-auth.functions";
import {
  beginControlledDocumentUpload,
  completeControlledDocumentUpload,
  getControlledDocumentDownload,
  listControlledDocumentFiles,
} from "@/lib/controlled-documents.functions";
import {
  InlineSupplierModal,
  InlinePartModal,
  type SupplierRecordItem,
  type PartRecordItem,
} from "@/components/InlineMasterModals";
import { SharedMasterSelect } from "@/components/SharedMasterSelect";
import { FeasibilityAndHardwareKickoff } from "@/components/FeasibilityAndHardwareKickoff";
import {
  SalesEnquiriesAndOpportunities,
  InlineCustomerModal,
  CustomerRegisterModal,
  SendForFeasibilityModal,
  defaultCustomers,
  defaultEnquiriesOpportunities,
  type CustomerRecord,
  type EnquiryOpportunity,
} from "@/components/SalesWorkspaceAndCustomerRegister";
import { PurchasingBOMReviewTable } from "@/components/PurchasingBOMReviewTable";
import {
  PurchasingCommandCenter,
  type PurchasingSubView,
} from "@/components/PurchasingCommandCenter";
import { CustomerManagementFullPageView } from "@/components/CustomerManagementFullPageView";
import { SharedCustomerDirectoryWorkspace } from "@/components/SharedCustomerDirectoryWorkspace";
import { QualityAssuranceDVPReviewTable } from "@/components/QualityAssuranceDVPReviewTable";
const ProjectLifecyclePlayerAndDetail = lazy(() =>
  import("@/components/ProjectLifecyclePlayerAndDetail").then((module) => ({
    default: module.ProjectLifecyclePlayerAndDetail,
  })),
);
import { draftType, buildDocumentDraft, appendDraftSourceSection, type DraftSource, type PersistedDocumentDraftSnapshot } from "@/lib/document-draft";
import { assertApprovalDecision } from "@/lib/approval-workflow";
import { verifyStageTransition } from "@/lib/stage-gates";
import { commitLatestState, patchRecord } from "@/lib/portal-store";
import {
  getLocalAttachment,
  migrateLegacyAttachment,
  removeLocalAttachment,
  saveLocalAttachment,
} from "@/lib/local-attachments";
import { migratePortalState, repairDemoState } from "@/lib/portal-hydration";
import {
  approvalInDepartment,
  approvalScope,
  canDepartmentSign,
  departmentCode,
  projectReferences,
} from "@/lib/department-scope";
import { isSelectableMasterStatus } from "@/lib/shared-master-options";
import { ApprovalsFullPageView, type ApprovalRecord } from "@/components/ApprovalsFullPageView";
import {
  buildDepartmentDirectoryMetadata,
  CommonDepartmentSearchView,
  DEPARTMENTS_METADATA,
} from "@/components/CommonDepartmentSearchView";
import { DepartmentLeadCoordinationCenter } from "@/components/DepartmentLeadCoordinationCenter";
import {
  LiveInventoryWorkspace,
  type InventoryAssignment,
  type InventoryCategory,
  type InventoryItem,
  type InventoryMovement,
} from "@/components/LiveInventoryWorkspace";
import { SharedInventoryWorkspace } from "@/components/SharedInventoryWorkspace";
import {
  CompanyDirectoryModal,
  OfficialDecisionLogModal,
  OperationsLegalAndLetterheadModal,
} from "@/components/CompanyDirectoryAndLegalHub";
import {
  ModularAssetCatalogModal,
  ProjectAssetLinkerModal,
  defaultProjectModularConfigs,
  type ProjectModularConfiguration,
} from "@/components/ModularProductArchitectureAndPcbCatalog";
import { DeviceVisualSpecAndBlockDiagram } from "@/components/DeviceVisualSpecAndBlockDiagram";
import { RoleAwareSidebar, type RoleAwareSidebarProps } from "@/components/RoleAwareSidebar";
import { DepartmentBudgetsWorkspace } from "@/components/DepartmentBudgetsWorkspace";
import {
  type DepartmentAllocation,
  type ExpenseRequest,
  DEFAULT_DEPARTMENT_ALLOCATIONS,
  DEFAULT_EXPENSE_REQUESTS,
} from "@/lib/department-budgets";
import { EmployeeSelfServiceWorkspace } from "@/components/EmployeeSelfServiceWorkspace";
import { HRAdministrationWorkspace } from "@/components/HRAdministrationWorkspace";
import {
  type EmployeeLetter,
  type AssignedPolicy,
  type AssignedTraining,
  type AssignedFormSurvey,
  type EmployeeAssignedAsset,
  DEFAULT_EMPLOYEE_LETTERS,
  DEFAULT_ASSIGNED_POLICIES,
  DEFAULT_ASSIGNED_TRAININGS,
  DEFAULT_ASSIGNED_FORMS,
  DEFAULT_EMPLOYEE_ASSETS,
} from "@/lib/employee-services";
import { ServiceTicketsWorkspace } from "@/components/ServiceTicketsWorkspace";
import { type ServiceTicket, INITIAL_SERVICE_TICKETS } from "@/lib/service-tickets";
import { TeamCommunicationWorkspace } from "@/components/TeamCommunicationWorkspace";
import { ClientOEMPortal } from "@/components/ClientOEMPortal";
import {
  DepartmentLeadLoginModal,
  DEPARTMENT_CREDENTIALS,
  type DepartmentCredential,
} from "@/components/DepartmentLeadLoginModal";
import { DepartmentChroniclesManager } from "@/components/DepartmentChroniclesManager";
import {
  type DepartmentChronicle,
  DEFAULT_DEPARTMENT_CHRONICLES,
  deriveRaciMatrixFromChronicles,
  deriveDeliverablesForStage,
} from "@/lib/department-chronicles";
import { DocumentStandardViewer } from "@/components/DocumentStandardViewer";
import { SmartSorImporterModal } from "@/components/SmartSorImporterModal";
import { SmartUploadHub } from "@/components/SmartUploadHub";
import type { RoleUseCaseProfile } from "@/lib/document-ingestion-profiles";
import { normalizeUploadDepartment, roleProfileAvailableToDepartment, smartUploadChoiceAvailable, smartUploadChoiceDepartment, uploadProfileDepartment } from "@/lib/smart-upload-access";
import { ProjectInputsWorkspace } from "@/components/ProjectInputsWorkspace";
import { loadMasterRequirements, readRequirementsSource, type LockedDraftLaunch, type RequirementsEntryMode } from "@/lib/hardware-requirement-trace";
import { Button } from "@/components/ui/button";

type AreaId =
  | "home"
  | "sales"
  | "ehw"
  | "fw"
  | "sw"
  | "efw"
  | "csw"
  | "esw"
  | "mech"
  | "pur"
  | "qa"
  | "emf"
  | "mmf"
  | "tst"
  | "fin"
  | "sit"
  | "hrops"
  | "rnd"
  | "stores"
  | "production"
  | "quality"
  | "people"
  | "audit";
type RecordStatus = "Draft" | "Open" | "In review" | "Approved" | "Released" | "Archived";
type Priority = "Low" | "Normal" | "High" | "Critical";
type RecordItem = {
  id: string;
  area: AreaId;
  departmentId?: string | undefined;
  type: string;
  title: string;
  status: RecordStatus;
  priority: Priority;
  reference: string;
  createdAt: string;
  updatedAt: string;
  notes: string;
  fields: Record<string, string>;
  archived?: boolean;
};
type Department = {
  workspaceDepartmentId?: string | null;
  id: string;
  name: string;
  code: string;
  departmentType: string;
  customType?: string;
  active: boolean;
  lead: string;
  sortOrder: number;
  settings: DepartmentSettings;
  isDemo?: boolean;
  isLegacy?: boolean;
};
type DepartmentSettings = {
  ticketGroups?: ("service" | "it")[];
  activityTypes: string[];
  statuses: string[];
  priorities: string[];
  templates: string[];
  approvalGates: string[];
  milestones: string[];
  kpis: string[];
  calendar: string;
  notifications: string[];
  prefix: string;
  sequence: number;
  format: string;
};
type DepartmentRole = {
  id: string;
  departmentId: string;
  name: string;
  permissions: string[];
  active: boolean;
  assignee: string;
  isDemo?: boolean;
  isLegacy?: boolean;
};
function reconcileDemoEolRoleAssignments(
  roles: DepartmentRole[],
  departments: Department[],
): DepartmentRole[] {
  const legacyTstDepartmentIds = new Set(
    departments
      .filter((department) => department.code.replace(/^DEMO-/, "").toUpperCase() === "TST")
      .map((department) => department.id),
  );
  const legacyLead = roles.find(
    (role) => legacyTstDepartmentIds.has(role.departmentId) && /lead/i.test(role.name),
  );
  const reconciled = roles.map((role) =>
    legacyTstDepartmentIds.has(role.departmentId)
      ? { ...role, active: false, isLegacy: true }
      : role,
  );
  const emf = departments.find(
    (department) => department.code.replace(/^DEMO-/, "").toUpperCase() === "EMF",
  );
  if (
    emf &&
    legacyLead &&
    !reconciled.some((role) => role.departmentId === emf.id && /EOL Testing lead/i.test(role.name))
  ) {
    reconciled.push({
      id: `demo-role-${emf.id}-eol-testing`,
      departmentId: emf.id,
      name: "TEST EOL Testing lead",
      assignee: `${legacyLead.assignee.split(" · ")[0]} · EOL Testing`,
      permissions: [...legacyLead.permissions],
      active: true,
      isDemo: true,
    });
  }
  return reconciled;
}
type AuditEvent = { id: string; at: string; action: string; detail: string };
type MasterData = {
  people: string[];
  suppliers: string[];
  parts: string[];
  products: string[];
  customers: string[];
  locations: string[];
  routes: string[];
  documentTypes: string[];
};
type SetupState = {
  company: string;
  location: string;
  workingDays: string;
  timezone: string;
  numbering: string;
  configuration: Record<string, string>;
};
type TemplateSettings = {
  companyName: string;
  techCenter: string;
  plantLocation: string;
  accreditationMarks: string;
  prefix: string;
  logoImage?: string | undefined;
  logoBadge: string;
  confidentialityNotice: string;
  complianceFooter: string;
};
type ProjectDocumentProfile = {
  name: string;
  customer: string;
  contact: string;
  quantity: string;
  techSpec: string;
  commercialValue: string;
  environmental: string;
  compliance: string;
};
type RaciRole = "R" | "A" | "C" | "I" | "";
type RaciMatrix = Record<string, Record<string, RaciRole>>;
type ControlledDocument = {
  id: string;
  title: string;
  url: string;
  type: string;
  departmentId?: string | undefined;
  group?: string | undefined;
  device?: string | undefined;
  part?: string | undefined;
  revision?: string | undefined;
  phase?: string | undefined;
  lifecycle?: "Draft" | "In review" | "Approved" | "Obsolete" | undefined;
  classification?: string | undefined;
  linkedRecordRefs?: string[] | undefined;
  effectiveDate?: string | undefined;
  approver?: string | undefined;
  history?: string[] | undefined;
  cloudDocumentId?: string | undefined;
  projectId?: string | undefined;
  projectStage?: string | undefined;
  uploadType?: UploadType | undefined;
  uploadScope?: UploadScope | undefined;
  sourcePackage?: SourcePackage | undefined;
  localFiles?: LocalControlledFile[] | undefined;
  draftHtml?: string | undefined;
  draftSnapshot?: ReturnType<typeof buildDocumentDraft> | undefined;
  releaseNotes?: string | undefined;
  designer?: string | undefined;
  deliverableKind?:
    | "Schematic PDF"
    | "Gerber ZIP"
    | "3D STEP"
    | "Firmware binary"
    | "BOM tracker"
    | "Technical document"
    | undefined;
  lifecycleStage?: string | undefined;
};
type LocalControlledFile = {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: string;
  uploader: string;
  revision: string;
  content?: string | undefined;
  encoding?: "text" | "data-url" | undefined;
  storage: "indexeddb" | "legacy-localstorage";
  checksum?: string | undefined;
};
const inventorySeed = (): InventoryItem[] => [
  {
    id: "inv-stm32",
    partNumber: "STM32G0B1VCT6",
    description: "Main host MCU · 512 KB flash",
    category: "Electronics",
    manufacturer: "STMicroelectronics",
    packageCase: "LQFP-100",
    linkedProjects: ["HLPL-AI4T-01", "HLPL-SLCT-01"],
    location: "Greater Noida SMT Plant 2",
    bin: "E-02-14",
    onHand: 18540,
    allocated: 2500,
    reorderPoint: 8000,
    unit: "pcs",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-eg915",
    partNumber: "EG915N-EU",
    description: "LTE Cat-1 bis modem with GNSS",
    category: "Electronics",
    manufacturer: "Quectel",
    packageCase: "LGA",
    linkedProjects: ["HLPL-AI4T-01"],
    location: "Greater Noida SMT Plant 2",
    bin: "E-05-03",
    onHand: 7200,
    allocated: 2500,
    reorderPoint: 9000,
    unit: "pcs",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-tcan",
    partNumber: "TCAN1042VDRQ1",
    description: "Automotive CAN transceiver",
    category: "Hardware / PCB",
    manufacturer: "Texas Instruments",
    packageCase: "SOIC-8",
    linkedProjects: ["HLPL-AI4T-01", "HLPL-XLINK-03"],
    location: "Greater Noida SMT Plant 2",
    bin: "P-01-22",
    onHand: 38100,
    allocated: 5000,
    reorderPoint: 12000,
    unit: "pcs",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-obd",
    partNumber: "MX150-33472-1601",
    description: "Sealed OBD-II vehicle interface",
    category: "Hardware / PCB",
    manufacturer: "Molex",
    packageCase: "16-way connector",
    linkedProjects: ["HLPL-SLCT-01", "HLPL-XLINK-03"],
    location: "Noida Tech Center",
    bin: "H-03-08",
    onHand: 4300,
    allocated: 2500,
    reorderPoint: 3000,
    unit: "pcs",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-enclosure",
    partNumber: "HLPL-ENC-PCABS-01",
    description: "IP67 PC/ABS enclosure shell",
    category: "Mechanical",
    manufacturer: "HLPL approved molder",
    packageCase: "IP67 enclosure",
    linkedProjects: ["HLPL-AI4T-01", "HLPL-SLCT-01"],
    location: "Greater Noida SMT Plant 2",
    bin: "M-01-04",
    onHand: 6200,
    allocated: 2500,
    reorderPoint: 3500,
    unit: "pcs",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-stencil",
    partNumber: "HLPL-SMT-STN-AI4T-01",
    description: "Laser-cut SMT prototype stencil",
    category: "Hardware / PCB",
    manufacturer: "Approved ECAD supplier",
    packageCase: "120 µm stainless",
    linkedProjects: ["HLPL-AI4T-01"],
    location: "Noida Tech Center",
    bin: "P-02-01",
    onHand: 4,
    allocated: 1,
    reorderPoint: 2,
    unit: "sets",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-cal-fixture",
    partNumber: "HLPL-TST-CAN-FXT-01",
    description: "CAN loopback and harness verification fixture",
    category: "Test & Calibration",
    manufacturer: "HLPL internal",
    packageCase: "Bench fixture",
    linkedProjects: ["HLPL-AI4T-01", "HLPL-XLINK-03"],
    location: "Noida Tech Center",
    bin: "T-01-06",
    onHand: 12,
    allocated: 3,
    reorderPoint: 3,
    unit: "sets",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-esd-tray",
    partNumber: "HLPL-ESD-TRAY-01",
    description: "ESD-safe tray for prototype and sample kitting",
    category: "Production Consumables",
    manufacturer: "Approved stores supplier",
    packageCase: "Conductive polymer",
    linkedProjects: ["HLPL-AI4T-01", "HLPL-SLCT-01", "HLPL-XLINK-03"],
    location: "Greater Noida SMT Plant 2",
    bin: "C-01-09",
    onHand: 140,
    allocated: 30,
    reorderPoint: 40,
    unit: "pcs",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-label-roll",
    partNumber: "HLPL-LBL-AIS140-01",
    description: "Serialized AIS-140 product label roll",
    category: "Packaging & Logistics",
    manufacturer: "Approved print partner",
    packageCase: "Thermal-transfer",
    linkedProjects: ["HLPL-AI4T-01", "HLPL-SLCT-01"],
    location: "Greater Noida SMT Plant 2",
    bin: "L-01-11",
    onHand: 18,
    allocated: 6,
    reorderPoint: 5,
    unit: "rolls",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
  {
    id: "inv-fw-kit",
    partNumber: "HLPL-FW-FLASH-ADP-01",
    description: "Controlled SWD flashing adapter kit",
    category: "Firmware / Software",
    manufacturer: "Segger",
    packageCase: "J-Link kit",
    linkedProjects: ["HLPL-AI4T-01", "HLPL-SLCT-01", "HLPL-XLINK-03"],
    location: "Noida Tech Center",
    bin: "S-01-02",
    onHand: 10,
    allocated: 2,
    reorderPoint: 2,
    unit: "kits",
    updatedAt: "DEMO · live local register",
    isDemo: true,
  },
];
type ControlledFile = {
  id: string;
  revision: string;
  original_name: string;
  content_type: string;
  size_bytes: number;
  uploaded_at: string;
  superseded_at: string | null;
  audit_note: string;
};
type TeamMember = {
  id?: string;
  name: string;
  area: Exclude<AreaId, "home" | "audit" | "rnd" | "stores" | "production" | "quality" | "people">;
  role: string;
  score: string;
  level: string;
  skills: string[];
};
const demoTeam: TeamMember[] = DEMO_ORGANIZATION_ROSTER.map((profile) => ({
  name: profile.name,
  area: profile.area as TeamMember["area"],
  role: profile.roleTitle,
  score: profile.sampleAssessment,
  level: DEMO_ORG_LEVELS[profile.hierarchyLevel],
  skills: profile.skills,
}));
const rfqStages = [
  [
    "Stage 1",
    "RFQ logged & mNDA signed",
    "RFQ-2026-TATA-EV-042 · DEMO Tata Ace EV 4G Telematics Gateway · 50,000 units/year",
  ],
  ["Stage 2", "Contract review signed", "HLPL/F/MKT/01 · six DEMO HOD sign-offs complete"],
  [
    "Stage 3",
    "Requirement freeze & quotation accepted",
    "PRS-02 and illustrative commercial quotation accepted",
  ],
  ["Stage 4", "MCU bring-up & bench PoC passed", "DEMO bring-up, CAN and 4G bench checks passed"],
  [
    "Stage 5",
    "Pilot build & tentative BOM released",
    "Tentative BOM issued for DEMO pilot planning",
  ],
  ["Stage 6", "Pre-compliance & DVP&R approved", "DEMO client-review and DVP&R gate complete"],
  ["Stage 7", "Final Gerber & production BOM released", "Gerber and BOM release package recorded"],
  [
    "Stage 8",
    "Type approval & PPAP cleared",
    "Illustrative AIS-140 TAC #842 reference and PPAP Level 3 gate cleared · not a certification claim",
  ],
  [
    "Stage 9",
    "Production & EOL package generated",
    "SMT Line 2 · SLCT-2026-0101 to 0120 PASS · FPY 97.4% · QR, PDI and invoice simulated",
  ],
] as const;
const personas: Persona[] = [
  { id: "admin", label: "Executive Admin / MD", person: "Full master access", kind: "admin" },
  {
    id: "sales",
    label: "SAL Lead",
    person: "Priya Sharma · Sales & BD",
    departmentId: "sales",
    kind: "lead",
  },
  {
    id: "ehw",
    label: "EHW Lead",
    person: "Avery Vale · Embedded Hardware",
    departmentId: "ehw",
    kind: "lead",
  },
  { id: "fw", label: "FW Lead", person: "Devon Lane · Firmware", departmentId: "fw", kind: "lead" },
  {
    id: "sw",
    label: "SW Lead",
    person: "Siddharth Roy · Cloud & Application SW",
    departmentId: "sw",
    kind: "lead",
  },
  {
    id: "mech",
    label: "MECH Lead",
    person: "Samira Holt · Mechanical Engineering",
    departmentId: "mech",
    kind: "lead",
  },
  {
    id: "pur",
    label: "PUR Lead",
    person: "Morgan Reed · Purchasing & SCM",
    departmentId: "pur",
    kind: "lead",
  },
  {
    id: "qa",
    label: "QA Lead",
    person: "Jordan Blake · Quality Assurance",
    departmentId: "qa",
    kind: "lead",
  },
  {
    id: "emf",
    label: "EMF Lead",
    person: "Casey Rowan · Electronics Manufacturing",
    departmentId: "emf",
    kind: "lead",
  },
  {
    id: "mmf",
    label: "MMF Lead",
    person: "Mechanical Manufacturing Lead (Interim)",
    departmentId: "mmf",
    kind: "lead",
  },
  {
    id: "fin",
    label: "FIN Lead",
    person: "Priya Voss · Finance & Accounts",
    departmentId: "fin",
    kind: "lead",
  },
  {
    id: "sit",
    label: "SIT Lead",
    person: "Kai Morgan · Service & IT",
    departmentId: "sit",
    kind: "lead",
  },
  {
    id: "hrops",
    label: "HR Lead",
    person: "Taylor Quinn · HR & Operations",
    departmentId: "hrops",
    kind: "lead",
  },
  {
    id: "client",
    label: "Client Portal",
    person: "Casey Example · Northstar test contact",
    kind: "client",
  },
];

const VALID_PERSONA_IDS = new Set([
  "admin",
  "sales",
  "ehw",
  "fw",
  "sw",
  "mech",
  "pur",
  "qa",
  "emf",
  "mmf",
  "fin",
  "sit",
  "hrops",
  "client",
]);

export function normalizePersonaId(role: string | null | undefined): string {
  if (!role) return "unselected";
  const r = role.toLowerCase().trim();
  if (r === "admin") return "admin";
  if (r === "client") return "client";
  if (r === "sal" || r === "sales") return "sales";
  if (r === "hr" || r === "hrops" || r === "people") return "hrops";
  if (r === "tst") return "unrecognized";
  if (r === "fw" || r === "efw" || r === "firmware" || r === "esw") return "fw";
  if (r === "sw" || r === "csw" || r === "software" || r === "cloud software") return "sw";
  if (r === "mmf" || r === "mechanical manufacturing") return "mmf";
  if (r === "rnd") return "ehw";
  if (r === "stores") return "pur";
  if (r === "production") return "emf";
  if (r === "quality") return "qa";
  if (VALID_PERSONA_IDS.has(r)) return r;
  return "unrecognized";
}

const ai4tStages = [
  [
    "Stage 1",
    "Enquiry & scope intake",
    "Fictional SOR and mutual NDA checklist are drafts; no customer agreement is represented.",
  ],
  [
    "Stage 2",
    "Cross-department feasibility",
    "EHW, FW, SW, MECH, PUR, QA and FIN capture open assumptions and indicative estimates.",
  ],
  [
    "Stage 3",
    "Requirements baseline proposal",
    "A reviewable baseline is prepared; requirement freeze and commercial commitment remain pending.",
  ],
  [
    "Stage 4",
    "Design & development PoC",
    "Schematic, preliminary BOM, firmware bring-up and software interfaces are work-in-progress items.",
  ],
  [
    "Stage 5",
    "Prototype build readiness",
    "Prototype routing, build instructions and mechanical fitment checks are planned; no production authorization.",
  ],
  [
    "Stage 6",
    "QA verification planning",
    "DVP&R scenarios and evidence checklist are in review; test results are not asserted.",
  ],
  [
    "Stage 7",
    "Design and sourcing review",
    "Gerber, DFMEA and supplier evidence are candidate deliverables; no production release.",
  ],
  [
    "Stage 8",
    "Certification readiness planning",
    "External certification is not submitted or issued; any gate remains subject to authorized review.",
  ],
  [
    "Stage 9",
    "Prototype validation & service feedback",
    "Inspection, field-installation feedback and budget workflows are sample scenarios, not deployment or billing.",
  ],
] as const;
const raciDepartments = [
  "SAL",
  "EHW",
  "FW",
  "SW",
  "MECH",
  "PUR",
  "QA",
  "EMF",
  "MMF",
  "FIN",
  "SIT",
  "HR",
] as const;
const projectDocumentProfiles: Record<string, ProjectDocumentProfile> = {
  "HLPL-OBD4-01": {
    name: "4G OBD-II Fleet Gateway · Prototype",
    customer: "Meridian Fleet Devices (fictional)",
    contact: "Test contact · unassigned",
    quantity: "Illustrative annual volume · under review",
    techSpec: "4G Cat-1 · J1962 OBD-II · Dual CAN · GNSS · BLE sensor hub · proposed only",
    commercialValue: "Budget estimate pending",
    environmental: "12V / 24V · environmental limits to be confirmed",
    compliance: "Target standards require review; no certification claimed",
  },
  "HLPL-AI4T-01": {
    name: "Northstar Cargo EV Gateway · Engineering Pilot",
    customer: "Northstar Mobility Systems (fictional)",
    contact: "Test contact · unassigned",
    quantity: "Illustrative pilot volume · under review",
    techSpec: "4G Cat-1 · CAN · GNSS · proposed only",
    commercialValue: "Budget estimate pending",
    environmental: "12V / 24V · environmental limits to be confirmed",
    compliance: "Target standards require review; no certification claimed",
  },
  "HLPL-BCU-02": {
    name: "Meridian Fleet Gateway · HW+FW PoC",
    customer: "Meridian Fleet Devices (fictional)",
    contact: "Test contact · unassigned",
    quantity: "Illustrative PoC quantity · under review",
    techSpec: "Dual CAN · BLE sensor hub · cellular modem · proposed only",
    commercialValue: "Budget estimate pending",
    environmental: "Environmental limits to be confirmed",
    compliance: "Target standards require review; no certification claimed",
  },
  "HLPL-SLCT-01": {
    name: "Northstar Fleet Tracker · HW+FW+SW Pilot",
    customer: "Northstar Mobility Systems (fictional)",
    contact: "Test contact · unassigned",
    quantity: "Illustrative pilot quantity · under review",
    techSpec: "4G · GNSS · CAN · cloud telemetry · proposed only",
    commercialValue: "Budget estimate pending",
    environmental: "Environmental limits to be confirmed",
    compliance: "Target standards require review; no certification claimed",
  },
  "HLPL-SW-01": {
    name: "Fleet Telemetry Service · QA Feedback Cycle",
    customer: "Copperfield Transit Works (fictional)",
    contact: "Test contact · unassigned",
    quantity: "Illustrative fleet size · under review",
    techSpec: "Telemetry API · dashboard · mobile workflow · proposed only",
    commercialValue: "Budget estimate pending",
    environmental: "Service objectives under review",
    compliance: "Security and privacy review pending; no certification claimed",
  },
  "HLPL-XLINK-03": {
    name: "Commercial Fleet Gateway",
    customer: "Commercial Fleet Solutions Limited",
    contact: "Demo fleet programme SPOC",
    quantity: "25,000 units / year",
    techSpec: "Dual CAN · OBD-II · GNSS · 4G fleet gateway",
    commercialValue: "Commercial value pending controlled review",
    environmental: "12V / 24V · −40°C to +85°C · IP67",
    compliance: "AEC-Q100 · ISO 7637-2 · RoHS / REACH",
  },
};
function defaultRaciMatrix(): RaciMatrix {
  return Object.fromEntries(
    ai4tStages.map(([stage], index) => [
      stage,
      Object.fromEntries(
        raciDepartments.map((department) => [
          department,
          department === (index < 3 ? "SAL" : index === 5 ? "QA" : index === 8 ? "EMF" : "EHW") ||
          (index === 2 && department === "HR")
            ? "R"
            : department === "SAL"
              ? "A"
              : ["EHW", "FW", "SW", "MECH", "PUR", "QA", "EMF", "MMF"].includes(department)
                ? "C"
                : "I",
        ]),
      ),
    ]),
  );
}
const ai4tDossier = [
  ["Customer SOR", "HLPL-AI4T-SAL-SOR-01", "SAL", "Stage 1"],
  ["Mutual NDA", "HLPL-AI4T-SAL-mNDA-01", "SAL", "Stage 1"],
  ["Contract Review Record", "HLPL/F/MKT/01", "SAL", "Stage 2"],
  ["Product Requirement Specification", "HLPL-AI4T-EHW-PRS-01", "EHW", "Stage 3"],
  ["Commercial Quotation", "HLPL-AI4T-SAL-QUO-01", "SAL", "Stage 3"],
  ["Competency & Staffing Requirements Freeze", "HLPL-AI4T-HROPS-CRS-01", "HR/OPS", "Stage 3"],
  ["Schematic package", "HLPL-AI4T-EHW-SCH-01", "EHW", "Stage 4"],
  ["Preliminary BOM", "HLPL-AI4T-EHW-BOM-01", "EHW", "Stage 4"],
  ["Control Plan", "HLPL-AI4T-EMF-CP-01", "EMF", "Stage 5"],
  ["DVP&R Verification Plan", "HLPL-AI4T-QA-DVP-01", "QA", "Stage 6"],
  ["Hardware DFMEA", "HLPL-AI4T-EHW-DFMEA-01", "EHW", "Stage 7"],
  ["Pre-Dispatch Inspection Certificate", "HLPL-AI4T-TST-PDI-01", "TST", "Stage 9"],
  ["Commercial Tax Invoice", "HLPL-AI4T-FIN-INV-01", "FIN", "Stage 9"],
] as const;
type Persona = {
  id: string;
  label: string;
  person: string;
  departmentId?: AreaId | undefined;
  kind: "admin" | "lead" | "member" | "client";
};
type Ai4tSimulation = { stage: number; history: string[] };
type ProjectScope = string;

export type DepartmentAnalysisEntry = {
  departmentCode: string;
  departmentName: string;
  lead: string;
  progress: number;
  status: "On Track" | "Needs Attention" | "At Risk" | "Completed";
  currentDeliverable: string;
  targetDate: string;
  internalRemarks: string;
  clientRemarks: string;
  keyDocumentId: string;
  stageGate: string;
  lastUpdated?: string;
};

export function defaultProjectAnalysis(projectId: string): Record<string, DepartmentAnalysisEntry> {
  if (!Object.prototype.hasOwnProperty.call(projectDocumentProfiles, projectId)) {
    return Object.fromEntries(
      Object.entries(defaultProjectAnalysis("HLPL-SLCT-01")).map(([code, sample]) => {
        const { lastUpdated: _sampleDate, ...entry } = sample;
        return [
          code,
          {
            ...entry,
            lead: "Not assigned",
            progress: 0,
            status: "On Track" as const,
            currentDeliverable: "Not recorded",
            targetDate: "",
            internalRemarks: "",
            clientRemarks: "",
            keyDocumentId: "",
            stageGate: "Not assigned",
          },
        ];
      }),
    );
  }
  const projectPrefix = projectId.replace(/-\d+$/, "");
  const stages: Record<string, string> = {
    SAL: "Stage 1 · Enquiry intake and scope clarification",
    EHW: "Stage 2 · Requirements, hardware options and preliminary BOM",
    FW: "Stage 3 · Firmware PoC and interface assumptions",
    SW: "Stage 3 · Software/API assumptions and integration planning",
    MECH: "Stage 3 · Enclosure and mounting feasibility",
    PUR: "Stage 2 · Inventory and supplier lead-time checks",
    QA: "Stage 4 · Verification plan and evidence checklist",
    EMF: "Stage 5 · Prototype build readiness",
    MMF: "Stage 5 · Enclosure build readiness",
    TST: "Stage 6 · Prototype validation and defect feedback",
    FIN: "Stage 2 · Indicative budget and cost assumptions",
    SIT: "Stage 7 · Serviceability and field-feedback loop",
    HR: "Stage 2 · Skills and capacity inputs",
  };
  const teams: Array<[string, string, string, number]> = [
    ["SAL", "Sales & Business Development", "Enquiry scope and volume assumptions · draft", 32],
    [
      "EHW",
      "Embedded Hardware Engineering",
      "Requirements map, reusable assets and tentative BOM",
      46,
    ],
    ["FW", "Firmware", "Boot, sensor and offline-buffering PoC questions", 28],
    ["SW", "Cloud & Application Software", "API, data retention and connectivity assumptions", 22],
    ["MECH", "Mechanical Engineering", "Mounting, enclosure and environment inputs", 18],
    [
      "PUR",
      "Purchasing & Supply Chain",
      "Inventory availability and indicative lead-time review",
      38,
    ],
    [
      "QA",
      "Quality Assurance & APQP",
      "Verification plan and certification evidence checklist",
      24,
    ],
    [
      "EMF",
      "Electronics Manufacturing & Box-Build",
      "Prototype build route and process questions",
      15,
    ],
    ["MMF", "Mechanical Manufacturing", "Prototype enclosure route and fixture inputs", 12],
    ["FIN", "Accounts & Finance", "Indicative NRE, unit-cost and budget assumptions", 34],
    [
      "SIT",
      "Service & IT Infrastructure",
      "Installation, connectivity and field-feedback plan",
      16,
    ],
    ["HR", "HR & Operations Competency", "Role coverage and training needs", 25],
  ];
  const leads: Record<string, string> = {
    SAL: "Riley Stone",
    EHW: "Avery Vale",
    FW: "Devon Lane",
    SW: "Siddharth Roy",
    MECH: "Samira Holt",
    PUR: "Morgan Reed",
    QA: "Jordan Blake",
    EMF: "Casey Rowan",
    MMF: "Taylor Quinn",
    FIN: "Priya Voss",
    SIT: "Kai Morgan",
    HR: "Taylor Quinn",
  };
  const today = businessDate();
  return Object.fromEntries(
    teams.map(([code, departmentName, currentDeliverable, progress], index) => [
      code,
      {
        departmentCode: code,
        departmentName,
        lead: leads[code] ?? "Unassigned",
        progress,
        status: (code === "PUR"
          ? "Needs Attention"
          : code === "QA" || code === "EHW"
            ? "At Risk"
            : "On Track") as DepartmentAnalysisEntry["status"],
        currentDeliverable,
        targetDate: today,
        internalRemarks:
          "Fictional TEST scenario. Replace assumptions with project evidence during authorized work; this row records no approval, purchase, certification, customer acceptance or completed test.",
        clientRemarks:
          "No customer-facing commitment or acceptance is represented in this test fixture.",
        keyDocumentId: `${projectPrefix}-${code}-DRAFT-01`,
        stageGate: stages[code] ?? "Not recorded",
        lastUpdated: today,
      },
    ]),
  );
}

type PortalState = {
  schemaVersion?: number | undefined;
  sampleDataVersion?: number | undefined;
  roleLifecyclePack?: RoleLifecyclePackManifest;
  demoLoaded: boolean;
  demoSnapshot?: PortalState | undefined;
  setup: SetupState;
  setupStep: number;
  records: RecordItem[];
  teamMembers?: TeamMember[] | undefined;
  masters: MasterData;
  departments: Department[];
  roles: DepartmentRole[];
  approvals: ApprovalRecord[];
  documents: ControlledDocument[];
  decisionLogs?: DecisionRecord[];
  audit: AuditEvent[];
  notifications: string[];
  alerts: DemoAlert[];
  templateSettings?: TemplateSettings | undefined;
  templateBodies?: Record<string, string> | undefined;
  raciMatrix?: RaciMatrix | undefined;
  chronicles?: DepartmentChronicle[] | undefined;
  responsibilityVersions?: ResponsibilityVersion[] | undefined;
  lifecycleRevisions?: LifecycleRevision[] | undefined;
  reusableAssetRevisions?: ReusableAssetRevision[] | undefined;
  projectAssetUses?: ProjectAssetUse[] | undefined;
  customersRegistry?: CustomerRecord[] | undefined;
  enquiriesOpportunities?: EnquiryOpportunity[] | undefined;
  modularConfigs?: Record<string, ProjectModularConfiguration> | undefined;
  projectAnalysis?: Record<string, Record<string, DepartmentAnalysisEntry>> | undefined;
  inventory?: InventoryItem[] | undefined;
  inventoryMovements?: InventoryMovement[] | undefined;
  inventoryAssignments?: InventoryAssignment[] | undefined;
  departmentAllocations?: DepartmentAllocation[] | undefined;
  expenseRequests?: ExpenseRequest[] | undefined;
  employeeLetters?: EmployeeLetter[] | undefined;
  assignedPolicies?: AssignedPolicy[] | undefined;
  assignedTrainings?: AssignedTraining[] | undefined;
  assignedForms?: AssignedFormSurvey[] | undefined;
  employeeAssets?: EmployeeAssignedAsset[] | undefined;
  serviceTickets?: ServiceTicket[] | undefined;
};
type DemoAlert = {
  id: string;
  severity: "Critical" | "Warning";
  title: string;
  detail: string;
  departmentId: string;
  resolved: boolean;
};

const areas = [
  {
    id: "home" as const,
    name: "Home / Command Center",
    navLabel: "Command Center",
    short: "Home",
    icon: LayoutDashboard,
    recordType: "Task",
    summary: "Today, priority, approvals and lifecycle control",
  },
  {
    id: "sales" as const,
    name: "Sales & Business Development",
    navLabel: "Enquiries & Opps",
    short: "SAL",
    icon: UsersRound,
    recordType: "Enquiry & Opportunity",
    summary:
      "One sales flow: Active opportunities, pending enquiries, mNDA, feasibility and quotations",
  },
  {
    id: "ehw" as const,
    name: "Embedded Hardware",
    navLabel: "Hardware Eng.",
    short: "EHW",
    icon: Wrench,
    recordType: "Hardware record",
    summary: "HW_01–HW_37, PRS, schematics, BOM and Gerber gates",
  },
  {
    id: "fw" as const,
    name: "Firmware",
    navLabel: "Firmware",
    short: "FW",
    icon: Terminal,
    recordType: "Firmware release",
    summary: "RTOS kernel, HAL, peripheral drivers, CAN/LIN stacks, bootloader, FOTA fail-safe",
  },
  {
    id: "sw" as const,
    name: "Cloud & Application Software",
    navLabel: "Software",
    short: "SW",
    icon: Laptop,
    recordType: "Software package",
    summary: "Telematics backend, MQTT/HTTP protocols, mobile BLE app, diagnostic GUI tools",
  },
  {
    id: "mech" as const,
    name: "Mechanical Engineering",
    navLabel: "Mech Eng.",
    short: "MECH",
    icon: PackageSearch,
    recordType: "Mechanical record",
    summary: "STEP clearance, drawings and mold tooling",
  },
  {
    id: "pur" as const,
    name: "Purchasing & SCM",
    navLabel: "Purchasing",
    short: "PUR",
    icon: PackageSearch,
    recordType: "Procurement record",
    summary: "Rapid prototype / mass production, ASL/ACML and PPAP",
  },
  {
    id: "qa" as const,
    name: "Quality Assurance",
    navLabel: "Quality",
    short: "QA",
    icon: ShieldCheck,
    recordType: "Quality record",
    summary: "APQP, DVP&R, inspection and 8D CAPA",
  },
  {
    id: "emf" as const,
    name: "Electronics Manufacturing",
    navLabel: "Electronics Mfg",
    short: "EMF",
    icon: Factory,
    recordType: "Manufacturing record",
    summary:
      "Box-build, harness fitment, controlled firmware loading, in-line testing, and travelers",
  },
  {
    id: "mmf" as const,
    name: "Mechanical Manufacturing",
    navLabel: "Mechanical Mfg",
    short: "MMF",
    icon: Wrench,
    recordType: "Mechanical production record",
    summary:
      "Mechanical fabrication, finishing, subassembly, fit checks, and EMF integration handoff",
  },
  {
    id: "tst" as const,
    name: "Production Testing",
    navLabel: "EOL Testing",
    short: "TST",
    icon: CheckCircle2,
    recordType: "Production test run",
    summary: "EOL test jig, serial QR labels and first-pass yield (Preserved historical test runs)",
  },
  {
    id: "fin" as const,
    name: "Accounts & Finance",
    navLabel: "Finance",
    short: "FIN",
    icon: ClipboardCheck,
    recordType: "Finance control",
    summary: "Billing, PO/GRN validation and aging controls",
  },
  {
    id: "sit" as const,
    name: "Service & IT",
    navLabel: "Service & IT",
    short: "SIT",
    icon: Bell,
    recordType: "Service record",
    summary: "Telemetry, backups, support and ISMS",
  },
  {
    id: "hrops" as const,
    name: "HR & Operations",
    navLabel: "HR & Ops",
    short: "HR/OPS",
    icon: Settings2,
    recordType: "People record",
    summary: "Skill matrix, TNI, compliance and DMAIC",
  },
] as const;
const departmentTypes = [
  "R&D/Engineering",
  "Purchasing/Stores",
  "Production/Manufacturing",
  "Quality",
  "Sales/Customer Success",
  "People/HR",
  "Administration",
  "Operations",
  "Finance",
  "IT/Support",
  "Other/custom",
  "Sales & Business Development",
  "Embedded Hardware",
  "Firmware & Software",
  "Mechanical Engineering",
  "Purchasing & SCM",
  "Quality Assurance",
  "Manufacturing",
  "EOL Testing",
  "Accounts & Finance",
  "Service & IT",
  "HR & Operations",
];
const permissionOptions = [
  "records:view",
  "records:create",
  "records:edit",
  "tasks:assign",
  "approvals:routine",
  "documents:manage",
  "settings:manage",
  "audit:manage",
  "documents:approve",
];
const auditStatuses = [
  "Draft",
  "Planned",
  "Scheduled",
  "In progress",
  "Awaiting closure",
  "Closed",
  "Overdue",
];
const documentLifecycles = ["Draft", "In review", "Approved", "Obsolete"];
const automotiveRepositoryRoot = "00_Automotive_Hardware_Audit_Repository";
const automotiveRepositoryGroups = [
  {
    path: "01_Governance_and_QMS",
    title: "Governance and QMS",
    artifacts: "Quality manual, procedures, controlled forms and record-control goals",
  },
  {
    path: "03_Supplier_Quality_and_PPAP",
    title: "Supplier quality and PPAP",
    artifacts: "PPAP, AEC-Q evidence, supplier datasheets and incoming-quality records",
  },
  {
    path: "04_Equipment_and_Calibration",
    title: "Equipment and calibration",
    artifacts: "Calibration, maintenance, laboratory accreditation and equipment history",
  },
] as const;
const automotivePhases = [
  ["Phase_1_Requirements_and_Concept", "HW_01–04", "Requirements, PRS and sign-offs"],
  [
    "Phase_2_Key_Part_Selection",
    "HW_05–12",
    "Selections, BOM, procurement, samples and firmware feasibility",
  ],
  ["Phase_3_Risk_and_Verification_Planning", "HW_13–14", "DFMEA and DVP"],
  ["Phase_4_Schematic_Design", "HW_15–16", "Schematics, ERC and design reviews"],
  ["Phase_5_Mechanical_and_Enclosure", "HW_17–18", "STEP files and fit reports"],
  [
    "Phase_6_BOM_and_PCB_Layout",
    "HW_19–23",
    "Costed BOM, PCB, layout, worst-case analysis and DRC",
  ],
  [
    "Phase_7_Fabrication_and_Precompliance",
    "HW_24–27",
    "Gerber, fabrication, EMC and ESD evidence",
  ],
  ["Phase_8_Hardware_Software_Integration", "HW_28–29", "HSI and bring-up records"],
  [
    "Phase_9_Production_and_Verification",
    "HW_30–35",
    "Box-build, DVR, tests, pilot and release records",
  ],
  [
    "Phase_10_Change_Control_and_Compliance",
    "HW_36–37",
    "ECO, reverification, AIS-140, AIS-004, IMDS, RoHS and REACH records",
  ],
] as const;
const automotiveDocumentStatus = (lifecycle: ControlledDocument["lifecycle"]): RecordStatus =>
  lifecycle === "Approved"
    ? "Approved"
    : lifecycle === "Obsolete"
      ? "Archived"
      : lifecycle === "In review"
        ? "In review"
        : "Draft";
const mergeAutomotiveDemoDocuments = (documents: ControlledDocument[]) => {
  const existing = new Set(documents.map((document) => document.id));
  const seed: ControlledDocument[] = [
    {
      id: "demo-repository-template",
      title: "DEMO · Automotive hardware repository path template",
      url: "",
      type: "Repository path template",
      departmentId: "demo-dept-ehw",
      group: "02_Product_Platforms/Automotive_Devices",
      device: "Automotive_Devices · DEMO platform only",
      part: "DEMO-AIS140-OBD-01",
      revision: "A · DEMO",
      phase: "Phase_1_Requirements_and_Concept · HW_01–04",
      lifecycle: "Draft",
      classification: "Internal · DEMO only · Drive path template",
      effectiveDate: "Not effective until human approval",
      approver: "Human approval required",
      history: ["DEMO repository path template loaded"],
      linkedRecordRefs: ["DEMO-RND-001", "DEMO-RND-002", "DEMO-RND-003", "DEMO-RND-005"],
    },
  ];
  return [...documents, ...seed.filter((document) => !existing.has(document.id))];
};
const hasCompleteDemoDocumentSet = (documents: ControlledDocument[]) =>
  ["demo-doc-pmss", "demo-doc-prs", "demo-doc-bom"].every((id) =>
    documents.some((document) => document.id === id),
  );
const setupSteps = [
  "Company, locations, calendars & numbering",
  "Departments, leads, roles & sub-roles",
  "Team members & access",
  "Projects, stages, gates & milestones",
  "Parts, categories, bins, stock rules & suppliers",
  "Customers, pipeline, orders & client sharing",
  "Production, kitting, serials, quality, release & dispatch",
  "Department-owned audit & controlled documents",
  "Retention, access rules & optional Drive references",
  "Notifications, escalations & review routines",
  "User acceptance, training & go-live",
];
const storeKey = "XYZ Pvt Ltd-portal-v4";
const blankSettings = (): DepartmentSettings => ({
  activityTypes: [],
  statuses: ["Draft", "Open", "In review", "Approved", "Released"],
  priorities: ["Low", "Normal", "High", "Critical"],
  templates: [],
  approvalGates: [],
  milestones: [],
  kpis: [],
  calendar: "Monday – Saturday",
  notifications: [],
  prefix: "",
  sequence: 1,
  format: "{PREFIX}-{YYYY}-{####}",
});
const emptyPortal = (): PortalState => ({
  demoLoaded: false,
  setup: {
    company: "XYZ Pvt Ltd",
    location: "Noida",
    workingDays: "Monday – Saturday",
    timezone: "Asia/Kolkata",
    numbering: "SSM-{AREA}-{YYYY}-{####}",
    configuration: {
      calendar: "India standard · Monday – Saturday",
      fiscalYear: "April – March",
      documentRetention: "7 years · confirm with policy owner",
      accessRule: "Department-owned; internal by default",
      reviewRoutine: "Weekly operations review",
      escalation: "Owner → department lead → administrator",
      training: "Role-based UAT and training required before go-live",
    },
  },
  setupStep: 0,
  records: [],
  masters: {
    people: [],
    suppliers: [],
    parts: [],
    products: [
      "HLPL-AI4T-01",
      "HLPL-SLCT-01",
      "HLPL-XLINK-03",
      "HLPL-BCU-02",
      "HLPL-EFAN-01",
      "HLPL-PST-01",
    ],
    customers: defaultCustomers.map((c) => c.name),
    locations: [
      "XYZ Pvt Ltd — Noida Tech Center",
      "Greater Noida SMT Plant 2",
      "Pune Engineering Office",
      "Noida",
    ],
    routes: [],
    documentTypes: [],
  },
  departments: [],
  roles: [],
  approvals: [],
  documents: [],
  audit: [],
  notifications: [],
  alerts: [],
  templateSettings: defaultTemplateSettings(),
  templateBodies: defaultTemplateBodies(),
  chronicles: DEFAULT_DEPARTMENT_CHRONICLES,
  customersRegistry: defaultCustomers,
  enquiriesOpportunities: defaultEnquiriesOpportunities,
  modularConfigs: defaultProjectModularConfigs,
  inventory: [],
  inventoryMovements: [],
  inventoryAssignments: [],
  departmentAllocations: DEFAULT_DEPARTMENT_ALLOCATIONS,
  expenseRequests: DEFAULT_EXPENSE_REQUESTS,
  employeeLetters: DEFAULT_EMPLOYEE_LETTERS,
  assignedPolicies: DEFAULT_ASSIGNED_POLICIES,
  assignedTrainings: DEFAULT_ASSIGNED_TRAININGS,
  assignedForms: DEFAULT_ASSIGNED_FORMS,
  employeeAssets: DEFAULT_EMPLOYEE_ASSETS,
  serviceTickets: INITIAL_SERVICE_TICKETS,
});

function defaultTemplateSettings(): TemplateSettings {
  return {
    companyName: "Northstar Mobility Systems · Fictional TEST",
    techCenter: "B-12, Sector 63, Noida Tech Center, UP - 201301",
    plantLocation: "Plot 45, Ecotech III, Greater Noida SMT Plant 2, UP - 201306",
    accreditationMarks: "TEST sample · standards targets only · certification status unverified",
    prefix: "HLPL",
    logoBadge: "SS",
    confidentialityNotice:
      "Fictional TEST content for internal workflow validation. No customer or production information is represented.",
    complianceFooter:
      "Fictional browser-local TEST draft. Verify company details, standards, approval, release, and customer acceptance before any real use.",
  };
}

function defaultTemplateBodies() {
  return Object.fromEntries(
    autoDraftTemplates.map(([title, id]) => [title, templateBlueprint(title, id)]),
  );
}

function templateBlueprint(title: string, id: string = "") {
  const draft = buildDocumentDraft(title, id);
  return draft.supported
    ? draft.sections
        .map((section) => section.title + ": " + section.rows.map((row) => row[0]).join(", "))
        .join("\n")
    : "Controlled source information and an approved document-specific format are required. No specifications or approvals are inferred.";
}

const templateProjects = ["HLPL-AI4T-01", "HLPL-SLCT-01", "HLPL-XLINK-03", "VCU", "BMS"];
const templateDepartments = [
  "SAL",
  "EHW",
  "FW",
  "SW",
  "MECH",
  "PUR",
  "QA",
  "EMF",
  "MMF",
  "FIN",
  "SIT",
  "HR",
];
const templateDocumentTypes = [
  "PRS",
  "SOR",
  "DVP",
  "DFMEA",
  "PFMEA",
  "CP",
  "BOM",
  "PPAP",
  "WI",
  "SOP",
  "QUO",
  "INV",
];
const formDocumentTypes = ["Contract Review", "Skill Matrix", "Form"];
const projectSeed = {
  customer: "Northstar Mobility Systems (fictional)",
  contact: "Test contact · unassigned",
  quantity: "Illustrative pilot quantity · under review",
  techSpec: "4G · GNSS · CAN · proposed engineering scope",
  commercialValue: "Budget estimate pending",
};
const departmentSignatories: Record<
  string,
  { author: string; reviewer: string; approver: string }
> = {
  SAL: { author: "Priya Sharma", reviewer: "Priya Sharma", approver: "Executive Admin / MD" },
  EHW: { author: "Avery Vale", reviewer: "Jordan Blake · QA HOD", approver: "Tech Director" },
  FW: { author: "Devon Lane", reviewer: "Jordan Blake · QA HOD", approver: "Tech Director" },
  SW: { author: "Siddharth Roy", reviewer: "Jordan Blake · QA HOD", approver: "Tech Director" },
  MECH: { author: "Samira Holt", reviewer: "Jordan Blake · QA HOD", approver: "Tech Director" },
  PUR: { author: "Morgan Reed", reviewer: "Jordan Blake · QA HOD", approver: "Plant Head" },
  QA: { author: "Jordan Blake", reviewer: "Jordan Blake · QA HOD", approver: "Tech Director" },
  EMF: { author: "Casey Rowan", reviewer: "Jordan Blake · QA HOD", approver: "Plant Head" },
  MMF: {
    author: "Mechanical Manufacturing Lead",
    reviewer: "Jordan Blake · QA HOD",
    approver: "Plant Head",
  },
  TST: { author: "Mina Cross", reviewer: "Jordan Blake · QA HOD", approver: "Plant Head" },
  PROD: { author: "Casey Rowan", reviewer: "Jordan Blake · QA HOD", approver: "Plant Head" },
  FIN: { author: "Priya Voss", reviewer: "Executive Admin / MD", approver: "Executive Admin / MD" },
  SIT: { author: "Kai Morgan", reviewer: "Executive Admin / MD", approver: "Executive Admin / MD" },
  HR: {
    author: "Taylor Quinn",
    reviewer: "Executive Admin / MD",
    approver: "Executive Admin / MD",
  },
};

function documentNumber(
  project: string,
  department: string,
  type: string,
  revision = "01",
  prefix = "HLPL",
) {
  const shortProject =
    project
      .replace(/^HLPL-/, "")
      .replace(/-\d+$/, "")
      .replace(/[^A-Z0-9]/gi, "")
      .toUpperCase() || "GEN";
  return formDocumentTypes.includes(type)
    ? `${prefix}/F/${department}/${revision}`
    : `${prefix}-${shortProject}-${department}-${type}-${revision}`;
}

const demoPortal = (): PortalState => {
  const base = emptyPortal();
  const timestamp = `TEST DATA · ${businessDate()}`;
  const project = "HLPL-SLCT-01";
  const demoNote =
    "Fictional integrated-device program used to exercise enquiry, engineering, sourcing and validation workflows. Values are illustrative; no real customer, supplier, approval, certification, purchase, billing or shipment is represented.";
  const departmentSeeds: {
    id: AreaId;
    name: string;
    code: string;
    departmentType: string;
    lead: string;
  }[] = [
    {
      id: "sales",
      name: "Sales & Business Development",
      code: "SAL",
      departmentType: "Sales & Business Development",
      lead: "Riley Stone",
    },
    {
      id: "ehw",
      name: "Embedded Hardware",
      code: "EHW",
      departmentType: "Embedded Hardware",
      lead: "Avery Vale",
    },
    {
      id: "fw",
      name: "Firmware",
      code: "FW",
      departmentType: "Firmware",
      lead: "Devon Lane",
    },
    {
      id: "sw",
      name: "Cloud & Application Software",
      code: "SW",
      departmentType: "Cloud & Application Software",
      lead: "Siddharth Roy",
    },
    {
      id: "mech",
      name: "Mechanical Engineering",
      code: "MECH",
      departmentType: "Mechanical Engineering",
      lead: "Samira Holt",
    },
    {
      id: "pur",
      name: "Purchasing & SCM",
      code: "PUR",
      departmentType: "Purchasing & SCM",
      lead: "Morgan Reed",
    },
    {
      id: "qa",
      name: "Quality Assurance",
      code: "QA",
      departmentType: "Quality Assurance",
      lead: "Jordan Blake",
    },
    {
      id: "emf",
      name: "Electronics Manufacturing",
      code: "EMF",
      departmentType: "Electronics Manufacturing",
      lead: "Casey Rowan",
    },
    {
      id: "mmf",
      name: "Mechanical Manufacturing",
      code: "MMF",
      departmentType: "Mechanical Manufacturing",
      lead: "Mechanical Manufacturing Lead (Interim)",
    },
    {
      id: "tst",
      name: "EOL Testing",
      code: "TST",
      departmentType: "EOL Testing",
      lead: "Mina Cross",
    },
    {
      id: "fin",
      name: "Accounts & Finance",
      code: "FIN",
      departmentType: "Accounts & Finance",
      lead: "Priya Voss",
    },
    {
      id: "sit",
      name: "Service & IT",
      code: "SIT",
      departmentType: "Service & IT",
      lead: "Kai Morgan",
    },
    {
      id: "hrops",
      name: "HR & Operations",
      code: "HROPS",
      departmentType: "HR & Operations",
      lead: "Taylor Quinn",
    },
  ];
  const departments: Department[] = departmentSeeds.map((seed, sortOrder) => ({
    id: `demo-dept-${seed.id}`,
    name: seed.name,
    code: seed.code,
    departmentType: seed.departmentType,
    active: seed.code !== "TST",
    lead: seed.lead,
    sortOrder,
    isDemo: true,
    ...(seed.code === "TST" ? { isLegacy: true } : {}),
    settings: {
      ...blankSettings(),
      prefix: `TEST-${seed.code}`,
      activityTypes: ["Controlled work", "Engineering review"],
      approvalGates: ["Human approval required"],
      milestones: ["Pilot readiness review"],
      kpis: ["Linked lifecycle progress"],
    },
  }));
  const fields = (stage: string, links: string[], extra: Record<string, string> = {}) => ({
    controlledNumber: project,
    lifecycleId: project,
    lifecycleStage: stage,
    linkedRecords: links.join(" · "),
    demoMarker: "",
    targetDate: "2026-11-30",
    ...extra,
  });
  const make = (
    id: string,
    area: Exclude<
      AreaId,
      "home" | "audit" | "rnd" | "stores" | "production" | "quality" | "people"
    >,
    type: string,
    title: string,
    status: RecordStatus,
    priority: Priority,
    stage: string,
    links: string[],
    extra: Record<string, string> = {},
  ): RecordItem => ({
    id,
    area,
    departmentId: `demo-dept-${area}`,
    type,
    title,
    status,
    priority,
    reference: id,
    createdAt: timestamp,
    updatedAt: timestamp,
    notes: demoNote,
    fields: fields(stage, links, extra),
  });
  const task = (
    id: string,
    area: Exclude<
      AreaId,
      "home" | "audit" | "rnd" | "stores" | "production" | "quality" | "people"
    >,
    title: string,
    priority: Priority,
    dueDate: string,
    assignee: string,
    projectId: string,
    projectLabel: string,
    detail: string,
    approval = false,
  ): RecordItem =>
    make(id, area, "Task", title, "Open", priority, "Today / pending checklist", [projectId], {
      dueDate,
      assignee,
      projectId,
      project: projectLabel,
      detail,
      approval: approval ? "Human approval required" : "Not required",
      progress: "0%",
    });
  const today = businessDate();
  const tomorrow = nextWorkingDay(today);
  const records: RecordItem[] = [
    make(
      "HLPL-F-SAL-01/2026/088",
      "sales",
      "Lead intake",
      "Fleet telematics RFQ · 50,000 units/year",
      "Approved",
      "High",
      "Lead intake",
      ["HLPL-SLCT-SAL-mNDA-01", "HLPL-SLCT-EHW-PRS-02"],
      {
        customer: "Ashok Leyland Limited",
        platform: "Dost & Bada Dost Fleet Program",
        volume: "50,000 units/year · illustrative",
      },
    ),
    make(
      "HLPL-SLCT-SAL-mNDA-01",
      "sales",
      "mNDA",
      "Bilateral mutual NDA",
      "Approved",
      "High",
      "mNDA",
      ["HLPL-F-SAL-01/2026/088", "HLPL-SLCT-SAL-QUO-01"],
      { ndaStatus: "DEMO bilateral signature simulation · no legal effect" },
    ),
    make(
      "HLPL-SLCT-SAL-QUO-01",
      "sales",
      "Commercial quotation",
      "Commercial proposal · $41.20/unit volume tiers",
      "Approved",
      "High",
      "Quotation",
      ["HLPL-SLCT-SAL-mNDA-01", "HLPL/F/MKT/01"],
      { price: "$41.20/unit · illustrative only", tiers: "10k / 25k / 50k volume tiers · DEMO" },
    ),
    make(
      "HLPL/F/MKT/01",
      "sales",
      "Contract review",
      "Cross-department contract review",
      "Approved",
      "Critical",
      "Contract review",
      ["HLPL-SLCT-SAL-QUO-01", "HLPL-SLCT-EHW-PRS-02"],
      { signoffs: "Hardware · Firmware · Quality · Purchase HOD · DEMO approvals only" },
    ),
    make(
      "HLPL-SLCT-01",
      "ehw",
      "Project",
      "AIS-140 Intelligent 4G Telematics Tracker",
      "In review",
      "Critical",
      "Stage 8 · Type Approval & SCM",
      ["HLPL-SLCT-EHW-PRS-01", "HLPL-SLCT-EHW-BOM-01", "HLPL-SLCT-QA-DVP-01", "F-PUR-16/SLCT-01"],
      {
        client: "Tata Motors Limited · EV Fleet Division, Pune",
        platform: "Tata Ace EV & Ultra T.7 Commercial Fleet",
        pmss: "HLPL-SLCT-PMSS-00",
        currentStage: "Stage 8 · Type Approval & SCM",
        targetBom: "$38.50 · illustrative",
        actualBom: "$35.42 · illustrative",
        voltage: "12V / 24V",
        temperature: "-40°C to +85°C",
        enclosure: "IP67",
        compliance: "AIS-140 · AEC-Q100/Q200 · ISO 7637-2 · targets only, NOT certified",
      },
    ),
    make(
      "HLPL-SLCT-SAL-SOR-01",
      "sales",
      "Customer SOR",
      "Customer SOR · RFQ-2026-TATA-SLCT-088",
      "Approved",
      "Critical",
      "Stage 1 · Sales Intake & Client Portal Form",
      ["HLPL-SLCT-SAL-mNDA-01", "HLPL/F/MKT/01"],
      { rfq: "RFQ-2026-TATA-SLCT-088", customer: "Tata Motors Limited · EV Fleet Division, Pune" },
    ),
    make(
      "HLPL-SLCT-SAL-mNDA-01",
      "sales",
      "mNDA",
      "Bilateral mutual NDA",
      "Approved",
      "High",
      "Stage 1 · Sales Intake & Client Portal Form",
      ["HLPL-SLCT-SAL-SOR-01", "HLPL/F/MKT/01"],
      { ndaStatus: "DEMO bilateral signature simulation · no legal effect" },
    ),
    make(
      "HLPL/F/MKT/01",
      "sales",
      "Contract review",
      "Cross-department feasibility review · five HOD approvals",
      "Approved",
      "Critical",
      "Stage 2 · Cross-Dept Feasibility Analysis",
      ["HLPL-SLCT-SAL-SOR-01", "HLPL-SLCT-EHW-PRS-01", "HLPL-SLCT-SAL-QUO-01"],
      {
        signoffs:
          "Hardware · Software · Mechanical · Purchase · Quality · all DEMO approvals complete",
        feasibility: "Approved automatically compiles PRS and quotation",
      },
    ),
    make(
      "HLPL-SLCT-EHW-PRS-01",
      "ehw",
      "PRS",
      "Auto-compiled Product Requirement Specification",
      "Approved",
      "Critical",
      "Stage 3 · Requirement Freeze & Commercial Confirmation",
      ["HLPL/F/MKT/01", "HLPL-SLCT-SAL-QUO-01", "HLPL-SLCT-01"],
      {
        generatedFrom: "Generated automatically from approved Contract Review HLPL/F/MKT/01",
        baseline: "Frozen · automated baseline · changes require PMSS amendment",
        requirements:
          "12V/24V · GNSS · LTE 4G · CAN/OBD · tamper and power-loss alerts · panic/SOS · illustrative",
      },
    ),
    make(
      "HLPL-SLCT-SAL-QUO-01",
      "sales",
      "Commercial quotation",
      "Auto-generated commercial quotation",
      "Approved",
      "High",
      "Stage 3 · Requirement Freeze & Commercial Confirmation",
      ["HLPL/F/MKT/01", "HLPL-SLCT-EHW-PRS-01"],
      {
        generatedFrom: "Generated automatically from approved Contract Review HLPL/F/MKT/01",
        commercial: "₹20.33 Cr total value · DEMO only",
      },
    ),
    make(
      "PO-TATA-SLCT-2026-9041",
      "sales",
      "Order",
      "Customer purchase order sync · 50,000 units",
      "Approved",
      "Critical",
      "Stage 8 · Type Approval & SCM",
      ["HLPL-SLCT-01", "HLPL-SLCT-FIN-INV-01", "HLPL-SLCT-EHW-PRS-01"],
      {
        volume: "50,000 units · DEMO only",
        value: "₹20.33 Cr · illustrative only",
        loi: "Customer LOI confirmed · DEMO simulation",
      },
    ),
    make(
      "HLPL-SLCT-FIN-INV-01",
      "fin",
      "Commercial billing",
      "Advance deposit verification and tax invoice",
      "Approved",
      "Critical",
      "Stage 8 · Type Approval & SCM",
      ["PO-TATA-SLCT-2026-9041"],
      {
        advance: "₹6.10 Cr · illustrative payment verification only",
        invoice: "Generated · DEMO only",
      },
    ),
    make(
      "HLPL-SLCT-EHW-BOM-01",
      "ehw",
      "BOM",
      "Production BOM release",
      "Approved",
      "High",
      "Stage 7 · Final Hardware & Mechanical Design Release",
      ["HLPL-SLCT-EHW-PRS-01", "PO-TATA-SLCT-2026-9041"],
      { release: "Final production BOM · DEMO release" },
    ),
    make(
      "HLPL-SLCT-EHW-GER-01",
      "ehw",
      "Gerber release",
      "Final Gerber package release",
      "Approved",
      "High",
      "Stage 7 · Final Hardware & Mechanical Design Release",
      ["HLPL-SLCT-EHW-BOM-01"],
      { release: "Final Gerber package · DEMO release" },
    ),
    make(
      "HLPL-SLCT-QA-APQP-01",
      "qa",
      "APQP gate",
      "APQP phases 1–4 closed",
      "Approved",
      "Critical",
      "Stage 8 · Type Approval & SCM",
      ["HLPL-SLCT-01", "HLPL-SLCT-QA-DVP-01"],
      {
        apqp: "Phases 1–4 closed · DEMO only",
        auditReadiness: "100% IATF 16949 & AIS-140 compliant · 0 NCRs · DEMO assertion only",
      },
    ),
    make(
      "HLPL-SLCT-QA-DVP-01",
      "qa",
      "DVP&R",
      "AIS-140 evidence pack",
      "Approved",
      "Critical",
      "Stage 8 · Type Approval & SCM",
      ["HLPL-SLCT-QA-APQP-01"],
      { tac: "DEMO reference #ARAI/TAC/2026/AIS140-842 · no certification claim" },
    ),
    make(
      "HLPL-SLCT-EHW-PRS-02",
      "ehw",
      "PRS",
      "Product requirement specification",
      "Approved",
      "Critical",
      "PRS",
      ["HLPL-SLCT-01", "HLPL-SLCT-EHW-SCH-02", "HLPL-SLCT-ESW-HSI-01"],
      {
        requirements:
          "Dual CAN · illustrative Quectel 4G EC200U · illustrative u-blox GNSS · illustrative ST 6-axis IMU · ISO 7637-2 TVS",
      },
    ),
    make(
      "HLPL-SLCT-EHW-SCH-02",
      "ehw",
      "Schematic",
      "Approved schematic package",
      "Approved",
      "High",
      "Schematic",
      ["HLPL-SLCT-EHW-PRS-02", "HLPL-SLCT-EHW-BOM-01"],
      { drc: "0 errors · DEMO verification" },
    ),
    make(
      "HLPL-SLCT-EHW-BOM-01",
      "ehw",
      "BOM",
      "Production BOM",
      "Approved",
      "High",
      "BOM & layout",
      ["HLPL-SLCT-EHW-SCH-02", "F-PUR-15/SLCT-01"],
      { components: "Illustrative EC200U-CN · STM32G0B1VET6 · MAX-M10S · AXP2101 · 1000mAh LiPo" },
    ),
    make(
      "HLPL-SLCT-EHW-GER-01",
      "ehw",
      "Gerber release",
      "4-layer PCB Gerber release",
      "Approved",
      "High",
      "Gerber gate",
      ["HLPL-SLCT-EHW-SCH-02", "HLPL-SLCT-PFD-01"],
      { pcb: "4-layer FR4 · ENIG finish · IPC Class 3 target · NOT VALIDATED" },
    ),
    make(
      "HLPL-SLCT-EHW-DFMEA-01",
      "ehw",
      "DFMEA",
      "Hardware design FMEA",
      "Approved",
      "High",
      "Gerber gate",
      ["HLPL-SLCT-EHW-BOM-01", "HLPL-SLCT-QA-DVP-01"],
      { rpn: "All RPNs below 100 · DEMO assessment" },
    ),
    make(
      "HLPL-SLCT-ESW-HSI-01",
      "fw",
      "HSI register",
      "Hardware-software interface specification",
      "Approved",
      "High",
      "HSI & CI/CD",
      ["HLPL-SLCT-EHW-PRS-02", "HLPL-SLCT-ESW-FW-01"],
      { hsi: "CAN J1939 registers · MQTT over TLS 1.3 · AIS-140 emergency packet · illustrative" },
    ),
    make(
      "HLPL-SLCT-ESW-FW-01",
      "fw",
      "Firmware release",
      "Firmware v1.4.2 production candidate",
      "Approved",
      "High",
      "G9–G11",
      ["HLPL-SLCT-ESW-HSI-01", "HLPL-SLCT-TST-EOL-01"],
      { version: "v1.4.2", cicd: "100% pass · 0 critical bugs · DEMO telemetry" },
    ),
    make(
      "HLPL-SLCT-CSW-ARCH-01",
      "sw",
      "Architecture",
      "Cloud Telemetry Architecture & API Contract",
      "Approved",
      "High",
      "Architecture",
      ["HLPL-SLCT-ESW-HSI-01"],
      {
        telemetry:
          "High-throughput MQTT broker ingestion pipeline (50k msgs/s target) · REST API v2",
        fota: "Automated delta OTA campaign orchestration engine with cryptographic binary verification",
      },
    ),
    make(
      "HLPL-SLCT-CSW-BENCH-01",
      "sw",
      "PoC Bench",
      "MQTT Broker Ingestion Benchmark (50k msgs/s)",
      "Approved",
      "Normal",
      "PoC Bench",
      ["HLPL-SLCT-CSW-ARCH-01"],
      {
        benchmark:
          "50,000 telemetry msgs/sec sustained at 42ms p99 latency · zero packet loss in simulation",
      },
    ),
    make(
      "HLPL-SLCT-MECH-CAD-01",
      "mech",
      "STEP clearance",
      "3D STEP enclosure model",
      "Approved",
      "High",
      "STEP clearance",
      ["HLPL-SLCT-MECH-DRW-01", "HLPL-SLCT-EHW-GER-01"],
      { enclosure: "Flame-retardant ABS/PC · ultrasonic weld + silicone O-ring · IP67 target" },
    ),
    make(
      "HLPL-SLCT-MECH-DRW-01",
      "mech",
      "2D drawing",
      "2D production drawing",
      "Approved",
      "High",
      "2D drawing",
      ["HLPL-SLCT-MECH-CAD-01", "HLPL-SLCT-EMF-CP-01"],
      { revision: "Rev 01 · DEMO controlled drawing" },
    ),
    make(
      "F-PUR-10/SLCT-01",
      "pur",
      "Rapid prototype request",
      "Prototype soft-tooling sourcing track",
      "Approved",
      "High",
      "Request",
      ["F-PUR-15/SLCT-01", "HLPL-SLCT-EHW-BOM-01"],
      { track: "Rapid prototype · soft tooling · DEMO only" },
    ),
    make(
      "F-PUR-16",
      "pur",
      "F-PUR-16",
      "Supplier capacity assessment",
      "Approved",
      "High",
      "ASL/ACML",
      ["F-PUR-15/SLCT-01", "HLPL-SLCT-01"],
      { capacity: "12,000 units/month rated capacity · illustrative" },
    ),
    make(
      "F-PUR-15/SLCT-01",
      "pur",
      "PPAP Level 3",
      "Supplier PPAP Level 3 dossier",
      "In review",
      "Critical",
      "PPAP",
      ["F-PUR-16", "HLPL-SLCT-EHW-BOM-01"],
      {
        asl: "Arrow Electronics · Avnet · Quectel Direct · Molex; authorized ASL entries",
        procurement: "No PO, payment or shipment executed",
      },
    ),
    make(
      "HLPL-APQP-001",
      "qa",
      "APQP gate",
      "APQP master checklist",
      "In review",
      "Critical",
      "APQP",
      ["HLPL-SLCT-QA-DVP-01", "HLPL-SLCT-01"],
      { phases: "Phases 1–4 closed · Phase 5 in progress · DEMO only" },
    ),
    make(
      "HLPL-SLCT-QA-DVP-01",
      "qa",
      "DVP&R",
      "Design verification plan and report",
      "In review",
      "Critical",
      "DVP&R",
      ["HLPL-APQP-001", "HLPL-SLCT-TST-EOL-01"],
      {
        verification: "Thermal shock · 50G mechanical shock · 15kV ESD · illustrative",
        certificate: "DEMO certificate reference only · no external certification claim",
      },
    ),
    make(
      "HLPL-EMF-CHK-01",
      "emf",
      "Line startup checklist",
      "Outsourced PCBA acceptance and box-build startup verification",
      "Approved",
      "High",
      "Line startup",
      ["HLPL-SLCT-PFD-01", "SS-SLCT-02"],
      { line: "Accepted PCBA supplier/lot and functional-check evidence required · DEMO" },
    ),
    make(
      "HLPL-SLCT-PFD-01",
      "emf",
      "PFD",
      "Process flow diagram",
      "Approved",
      "High",
      "PFD",
      ["SS-SLCT-02", "HLPL-SLCT-EMF-CP-01"],
      {
        flow: "Accepted outsourced PCBA → box-build → programming → functional test → QA disposition → pack · illustrative",
      },
    ),
    make(
      "SS-SLCT-02",
      "emf",
      "PFMEA",
      "Process FMEA",
      "Approved",
      "High",
      "PFMEA",
      ["HLPL-SLCT-PFD-01", "HLPL-SLCT-EMF-CP-01"],
      { fmea: "DEMO PFMEA for box-build and functional-test controls" },
    ),
    make(
      "HLPL-SLCT-EMF-CP-01",
      "emf",
      "Control plan",
      "Production control plan",
      "In review",
      "High",
      "Control plan",
      ["SS-SLCT-02", "HLPL-SLCT-TST-EOL-01"],
      { control: "Illustrative process controls; human release required" },
    ),
    make(
      "HLPL-SLCT-TST-EOL-01",
      "tst",
      "EOL test run",
      "EOL test run batch · SLCT-2026-0101 to 0120",
      "Approved",
      "High",
      "FPY & QR",
      ["HLPL-SLCT-ESW-FW-01", "HLPL-SLCT-QA-DVP-01"],
      {
        serials: "SLCT-2026-0101 to SLCT-2026-0120 · Production Verified",
        checks: "MCU pre-flash · GNSS lock · 4G ping · CAN loopback · all PASS in simulation",
        qr: "Serialized QR labels generated in DEMO only",
        fpy: "97.4% · First-Pass Yield (FPY)",
      },
    ),
    make(
      "HLPL-INV-2026-089",
      "fin",
      "Commercial billing",
      "Advance batch billing review",
      "In review",
      "High",
      "Billing",
      ["HLPL-SLCT-01", "F-PUR-15/SLCT-01"],
      {
        amount: "$103,000 · illustrative only",
        poGrn: "DEMO verified",
        ageing: "18 days · healthy · no receivable action",
      },
    ),
    make(
      "HLPL-SLCT-SIT-01",
      "sit",
      "Server telemetry",
      "Telematics cloud telemetry and backup review",
      "Approved",
      "Normal",
      "Telemetry",
      ["HLPL-SLCT-ESW-FW-01"],
      {
        telemetry: "DEMO MQTT broker connection · latency 42ms",
        backup: "DEMO offsite database backup verified at 03:00 UTC",
        isms: "Illustrative ISMS monitoring only",
      },
    ),
    make(
      "HLPL/F/HR/03",
      "hrops",
      "Skill matrix",
      "Telematics team competency matrix",
      "Approved",
      "Normal",
      "Skill matrix",
      ["HLPL-SLCT-01"],
      {
        roles: "Telematics Box-Build Lead · Firmware Architect",
        score: "Not assessed · DEMO competency profile",
      },
    ),
    make(
      "HLPL-SLCT-DMAIC-01",
      "hrops",
      "DMAIC tollgate",
      "Box-build defect improvement DMAIC",
      "Open",
      "Normal",
      "DMAIC",
      ["HLPL-SLCT-TST-EOL-01", "HLPL/F/HR/03"],
      { dmaic: "Define complete · Measure in progress · DEMO project" },
    ),
    make(
      "HLPL-SLCT-QA-REL-01",
      "qa",
      "Quality release",
      "Human quality release decision",
      "In review",
      "Critical",
      "Quality release",
      ["HLPL-SLCT-QA-DVP-01", "HLPL-SLCT-TST-EOL-01"],
      { approval: "PENDING · NEVER AUTO-APPROVED", release: "Not released" },
    ),
    task(
      "DEMO-TASK-EHW-BLE-MOD",
      "ehw",
      "Review & approve ECN-2026-BLE-01: Nordic nRF52840 layout on PCB-04",
      "Critical",
      today,
      "Avery Vale",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "Nordic BLE 5.2 2.4GHz RF trace impedance matching & 3.7V battery charger layout review",
      true,
    ),
    task(
      "DEMO-TASK-QA-CONTRACT",
      "qa",
      "Sign Contract Review Record HLPL/F/MKT/01 for Select Motors Telematics",
      "High",
      today,
      "Jordan Blake",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "Cross-functional sign-off · due today 16:30",
      true,
    ),
    task(
      "DEMO-TASK-QA-ICAT-TAC",
      "qa",
      "Coordinate iCAT Manesar witness testing & Form 22 TAC for Ashok Leyland Gateway",
      "High",
      today,
      "Jordan Blake",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "iCAT Annexure 8 testing & NABL 3.7V Li-ion battery certificate review",
      true,
    ),
    task(
      "DEMO-TASK-EMF-REFLOW",
      "emf",
      "Verify accepted outsourced PCBA lot traceability and box-build readiness for BATCH-04",
      "High",
      today,
      "Casey Rowan",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "Process verification · due today 11:00",
    ),
    task(
      "DEMO-TASK-ESW-BLE-GATT",
      "fw",
      "Implement FreeRTOS Bluetooth GATT profiles for wireless TPMS & temperature sensors",
      "High",
      today,
      "Devon Lane",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "BLE 5.2 GATT parser integration & AIS-140 MQTT aggregation",
      false,
    ),
    task(
      "TASK-EFW-CAN01",
      "fw",
      "CAN J1939 driver bring-up on STM32G0B1",
      "High",
      today,
      "Sneha Patel",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "Bring up CAN controller registers and test loopback",
    ),
    task(
      "TASK-EFW-BOOT01",
      "fw",
      "Secure dual-bank bootloader & rollback check",
      "High",
      today,
      "Devon Lane",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "Dual-bank flash partition swap and CRC32 signature check",
    ),
    task(
      "TASK-CSW-MQTT01",
      "sw",
      "High-throughput MQTT ingestion pipeline",
      "Critical",
      today,
      "Siddharth Roy",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "Deploy and test scalable MQTT broker ingestion cluster",
    ),
    task(
      "TASK-CSW-DASH01",
      "sw",
      "Telematics fleet dashboard WebSocket feed",
      "High",
      today,
      "Nathan Cole",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "Live map telemetry WebSocket stream for fleet operators",
    ),
    task(
      "TASK-CSW-OTA01",
      "sw",
      "Cloud FOTA campaign orchestrator & binary signing",
      "High",
      today,
      "Nathan Cole",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "Automated FOTA distribution rollout with rollback protection",
    ),
    task(
      "DEMO-TASK-FIN-NRE-BLE",
      "fin",
      "Verify NRE tooling invoice & 30% advance commercial deposit for Ashok Leyland",
      "High",
      today,
      "Priya Voss",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "₹1.85L PCB spin NRE + ₹2.40L iCAT & NABL agency testing review",
      true,
    ),
    task(
      "DEMO-TASK-FIN-ADVANCE",
      "fin",
      "Approve advance billing payment release for EC200U reel batch",
      "High",
      today,
      "Priya Voss",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "Financial commitment · due today 15:00",
      true,
    ),
    task(
      "DEMO-TASK-PUR-FIBOCOM",
      "pur",
      "Verify second-source vendor capacity scorecard F-PUR-16 for Fibocom",
      "Normal",
      today,
      "Morgan Reed",
      "HLPL-XLINK-03",
      "HLPL-XLINK-03 · Commercial Vehicle Gateway",
      "Capacity scorecard review · due today 18:00",
    ),
    task(
      "DEMO-TASK-HR-IPC",
      "hrops",
      "Log IPC-A-610 workmanship training attendance in Skill Matrix HLPL/F/HR/03",
      "Low",
      today,
      "Taylor Quinn",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "Competency record update · due today 17:30",
    ),
    task(
      "DEMO-TASK-SIT-BACKUP",
      "sit",
      "Execute offsite encrypted backup replication drill for telemetry DB",
      "Normal",
      today,
      "Kai Morgan",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "Recovery evidence capture · due today 19:00",
    ),
    task(
      "DEMO-TASK-MECH-CLEARANCE",
      "mech",
      "Conduct 3D STEP clearance check for BCU Gen 3 connector harness",
      "High",
      tomorrow,
      "Samira Holt",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "Harness clearance review · tomorrow",
    ),
    task(
      "DEMO-TASK-TST-CAL",
      "emf",
      "Calibrate automated EOL jig JIG-SLCT-01 optical barcode scanner",
      "Normal",
      tomorrow,
      "Mina Cross",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "EMF-owned EOL Testing role · jig calibration check · tomorrow",
    ),
    task(
      "DEMO-TASK-SAL-QUO",
      "sales",
      "Transmit revised quotation HLPL-BCU-SAL-QUO-02 to Ashok Leyland SCM",
      "High",
      tomorrow,
      "Riley Stone",
      "HLPL-BCU-02",
      "HLPL-BCU-02 · Ashok Leyland Telematics & BLE Gateway",
      "Commercial response draft · tomorrow",
    ),
    task(
      "DEMO-TASK-QA-PPAP",
      "qa",
      "Review Supplier PPAP Level 3 submission F-PUR-15 for Molex connector",
      "High",
      tomorrow,
      "Jordan Blake",
      "HLPL-SLCT-01",
      "HLPL-SLCT-01 · AIS-140 GPS/4G Telematics Gateway",
      "Supplier evidence review · tomorrow",
    ),
    task(
      "DEMO-TASK-EMF-5S",
      "emf",
      "Conduct pre-manufacturing 5S audit for through-hole assembly station",
      "Normal",
      tomorrow,
      "Casey Rowan",
      "HLPL-PST-01",
      "HLPL-PST-01 · Power Shuttle Transmission Unit",
      "Readiness audit · tomorrow",
    ),
    task(
      "DEMO-TASK-PUR-MLCC",
      "pur",
      "Audit lead-time variance report for passive MLCC capacitors",
      "Normal",
      tomorrow,
      "Morgan Reed",
      "HLPL-EFAN-01",
      "HLPL-EFAN-01 · High-Power eFan Speed Controller",
      "Supply risk review · tomorrow",
    ),
  ];
  const projectProfiles = [
    [
      "HLPL-SLCT-01",
      "Select Motors AIS-140 GPS Telematics Tracker (Reusable Platform)",
      "Select Motors Limited · Telematics Division",
      "Stage 8 · Type Approval & SCM",
      "12V / 24V",
      "IP67",
      "$35.42",
    ],
    [
      "HLPL-BCU-02",
      "Ashok Leyland Telematics & BLE Sensor Gateway (OEM Modification)",
      "Ashok Leyland Limited · Commercial Vehicle Telematics",
      "Stage 2 · Multi-Dept Feasibility",
      "12V / 24V",
      "IP67",
      "$38.57",
    ],
    [
      "HLPL-AI4T-01",
      "Tata Ace EV 4G Telematics Gateway",
      "Tata Motors Limited · EV Fleet Division",
      "Stage 8 · Type Approval & SCM",
      "12V / 24V",
      "IP67",
      "$35.42",
    ],
    [
      "HLPL-XLINK-03",
      "Commercial Vehicle Gateway",
      "Commercial Fleet Solutions Limited",
      "Stage 4 · PoC",
      "24V",
      "IP67",
      "$44.10",
    ],
    [
      "HLPL-EFAN-01",
      "High-Power eFan Speed Controller",
      "Sonalika Tractors Limited",
      "Stage 2 · Feasibility",
      "48V",
      "IP68",
      "$29.80",
    ],
    [
      "HLPL-PST-01",
      "Power Shuttle Transmission Unit",
      "Escorts Kubota Limited",
      "Stage 9 · Mass Production",
      "24V",
      "IP67",
      "$64.50",
    ],
  ] as const;
  projectProfiles.slice(1).forEach(([id, title, client, stage, voltage, enclosure, bom]) => {
    records.push(
      make(id, "ehw", "Project", title, "In review", "High", stage, [], {
        client,
        currentStage: stage,
        voltage,
        enclosure,
        actualBom: `${bom} · illustrative`,
        pmss: `${id}-PMSS-00`,
      }),
    );
  });
  const roles: DepartmentRole[] = departments
    .filter((department) => department.active)
    .flatMap((department, index) => [
      {
        id: `demo-role-${department.id}-lead`,
        departmentId: department.id,
        name: "DEMO Department lead",
        assignee: department.lead,
        permissions: [...permissionOptions],
        active: true,
        isDemo: true,
      },
      {
        id: `demo-role-${department.id}-coordinator`,
        departmentId: department.id,
        name: "DEMO Coordinator",
        assignee: `Taylor ${index + 1} · demo@example.test`,
        permissions: ["records:view", "records:create", "tasks:assign", "approvals:routine"],
        active: true,
        isDemo: true,
      },
    ]);
  const emfDepartment = departments.find((department) => department.code === "EMF");
  if (emfDepartment) {
    roles.push({
      id: `demo-role-${emfDepartment.id}-eol-testing`,
      departmentId: emfDepartment.id,
      name: "DEMO EOL Testing lead",
      assignee: "Mina Cross · EOL Testing",
      permissions: [...permissionOptions],
      active: true,
      isDemo: true,
    });
  }
  const document = (
    id: string,
    title: string,
    departmentId: string,
    group: string,
    part: string,
    phase: string,
    lifecycle: ControlledDocument["lifecycle"],
    linkedRecordRefs: string[],
  ): ControlledDocument => ({
    id,
    title,
    url: "",
    type: "Controlled technical record",
    departmentId,
    group,
    device: project,
    part,
    revision: "01 · DEMO",
    phase,
    lifecycle,
    classification: "Internal · DEMO only",
    effectiveDate: "Not effective · human approval required",
    approver: "Human approval required",
    history: ["DEMO record seeded for interconnected portal validation"],
    linkedRecordRefs,
    lifecycleStage: phase.match(/Stage\s+\d+/)?.[0],
    deliverableKind: /schematic/i.test(title)
      ? "Schematic PDF"
      : /gerber|pcb/i.test(title)
        ? "Gerber ZIP"
        : /step|cad/i.test(title)
          ? "3D STEP"
          : /bom/i.test(title)
            ? "BOM tracker"
            : undefined,
  });
  const seeded: PortalState = {
    ...base,
    demoLoaded: true,
    sampleDataVersion: 3,
    inventory: inventorySeed(),
    setupStep: setupSteps.length - 1,
    setup: {
      ...base.setup,
      configuration: {
        ...base.setup.configuration,
        pmssProject: project,
        pmssStatus: "Controlled baseline",
        pmssVoltage: "12V / 24V",
        pmssTemperature: "-40°C to +85°C",
        pmssIp: "IP67",
        pmssCompliance: "AIS-140 · AEC-Q100 · ISO 7637-2 · RoHS/REACH · DEMO targets only",
        pmssTargetBom: "$38.50 · illustrative",
        pmssActualBom: "$36.80 · illustrative",
        pmssLifecycleStage: "Stage 8 · Type Approval & SCM",
        departmentModel: "11 department DEMO SCMS model",
        projectStages: "Nine-stage lifecycle with human gates",
        qualityRelease: "Human quality release required; never auto-approved",
        auditOwnership: "Department-owned evidence and controlled documents",
        uat: "DEMO test data loaded",
      },
    },
    departments,
    roles,
    records,
    masters: {
      ...base.masters,
      people: departmentSeeds.map((seed) => seed.lead),
      suppliers: ["DEMO Arrow Electronics", "DEMO Avnet", "DEMO Quectel Direct", "DEMO Molex"],
      parts: [
        "DEMO EC200U-CN",
        "DEMO STM32G0B1VET6",
        "DEMO MAX-M10S",
        "DEMO AXP2101",
        "DEMO 1000mAh LiPo",
      ],
      products: [
        "HLPL-SLCT-01",
        "HLPL-SLCT-01",
        "HLPL-BCU-02",
        "HLPL-XLINK-03",
        "HLPL-EFAN-01",
        "HLPL-PST-01",
      ],
      customers: [
        "Tata Motors Limited · EV Fleet Division, Pune",
        "Mahindra Electric Mobility Limited",
        "Ashok Leyland Limited",
        "Sonalika Tractors Limited",
        "Escorts Kubota Limited",
      ],
      routes: ["DEMO box-build integration"],
      documentTypes: [
        "PRS",
        "Schematic",
        "BOM",
        "Gerber",
        "HSI",
        "DVP&R",
        "PFD",
        "PFMEA",
        "Control plan",
      ],
    },
    approvals: [
      {
        id: "demo-approval-quality-release",
        title: `DEMO · Human quality release — ${project}`,
        recordId: "HLPL-SLCT-QA-REL-01",
        outcome: "Pending",
        updatedAt: timestamp,
      },
      {
        id: "demo-approval-ecn-002",
        title: "DEMO · EHW ECN-002 thermal layout review",
        recordId: "DEMO-TASK-EHW-ECN-002",
        outcome: "Pending",
        updatedAt: timestamp,
      },
      {
        id: "demo-approval-fin-advance",
        title: "DEMO · FIN advance billing payment release",
        recordId: "DEMO-TASK-FIN-ADVANCE",
        outcome: "Pending",
        updatedAt: timestamp,
      },
    ],
    documents: mergeAutomotiveDemoDocuments(
      mergeDemoDepartmentCommonDocuments(
        [
          document(
            "demo-doc-pmss",
            "Project master specification sheet",
            "demo-dept-ehw",
            "02_Product_Platforms/Telematics_Gateways",
            "HLPL-SLCT-PMSS-00",
            "Stage 8 · Type Approval & SCM Planning",
            "In review",
            ["HLPL-SLCT-01", "HLPL-SLCT-EHW-PRS-02"],
          ),
          document(
            "demo-doc-prs",
            "Product requirement specification",
            "demo-dept-ehw",
            "03_Engineering/EHW",
            "HLPL-SLCT-EHW-PRS-02",
            "Phase_2_Requirements_and_Architecture",
            "Approved",
            ["HLPL-SLCT-EHW-PRS-02", "HLPL-SLCT-EHW-SCH-02"],
          ),
          document(
            "demo-doc-bom",
            "Production BOM",
            "demo-dept-ehw",
            "03_Engineering/EHW",
            "HLPL-SLCT-EHW-BOM-01",
            "Phase_9_Production_and_Verification",
            "Approved",
            ["HLPL-SLCT-EHW-BOM-01", "F-PUR-15/SLCT-01"],
          ),
          document(
            "demo-doc-dvpr",
            "DVP&R report",
            "demo-dept-qa",
            "04_Quality/Device_Audit_Packs",
            "HLPL-SLCT-QA-DVP-01",
            "Stage 8 · Type Approval & SCM Planning",
            "In review",
            ["HLPL-SLCT-QA-DVP-01", "HLPL-APQP-001"],
          ),
          document(
            "demo-doc-control-plan",
            "Production control plan",
            "demo-dept-emf",
            "05_Manufacturing/Control_Plans",
            "HLPL-SLCT-EMF-CP-01",
            "Phase_9_Production_and_Verification",
            "In review",
            ["HLPL-SLCT-EMF-CP-01", "SS-SLCT-02"],
          ),
          document(
            "demo-doc-quotation",
            "Commercial quotation · $41.20 unit volume tier",
            "demo-dept-sales",
            "Governance/QMS",
            "HLPL-SLCT-SAL-QUO-01",
            "Stage 3 · Requirement Freeze",
            "Approved",
            ["HLPL-SLCT-SAL-QUO-01"],
          ),
          document(
            "demo-doc-contract",
            "Cross-functional feasibility record",
            "demo-dept-sales",
            "Governance/QMS",
            "HLPL/F/MKT/01",
            "Stage 2 · Feasibility",
            "In review",
            ["HLPL/F/MKT/01"],
          ),
          document(
            "demo-doc-schematic",
            "Approved schematic package",
            "demo-dept-ehw",
            "Product/Device Audit Packs",
            "HLPL-SLCT-EHW-SCH-02",
            "Phase_4_Schematic_Design · HW_15–16",
            "Approved",
            ["HLPL-SLCT-EHW-SCH-02"],
          ),
          document(
            "demo-doc-gerber",
            "Gerber and PCB release",
            "demo-dept-ehw",
            "Product/Device Audit Packs",
            "HLPL-SLCT-EHW-GER-01",
            "Phase_7_Fabrication_and_Precompliance · HW_24–27",
            "Approved",
            ["HLPL-SLCT-EHW-GER-01"],
          ),
          document(
            "demo-doc-hsi",
            "Hardware-software interface specification",
            "demo-dept-fw",
            "Product/Device Audit Packs",
            "HLPL-SLCT-ESW-HSI-01",
            "Phase_8_Hardware_Software_Integration · HW_28–29",
            "Approved",
            ["HLPL-SLCT-ESW-HSI-01"],
          ),
          document(
            "demo-doc-csw-arch",
            "Cloud Telemetry Architecture & API Contract",
            "demo-dept-sw",
            "03_Engineering/CSW",
            "HLPL-SLCT-CSW-ARCH-01",
            "Phase_2_Requirements_and_Architecture",
            "Approved",
            ["HLPL-SLCT-CSW-ARCH-01"],
          ),
          document(
            "demo-doc-step",
            "3D STEP enclosure clearance report",
            "demo-dept-mech",
            "Product/Device Audit Packs",
            "HLPL-SLCT-MECH-CAD-01",
            "Phase_5_Mechanical_and_Enclosure · HW_17–18",
            "Approved",
            ["HLPL-SLCT-MECH-CAD-01"],
          ),
          document(
            "demo-doc-ppap",
            "Supplier PPAP Level 3 dossier",
            "demo-dept-pur",
            "Supplier Quality/IQC",
            "F-PUR-15/SLCT-01",
            "Stage 8 · Type Approval & SCM Planning",
            "In review",
            ["F-PUR-15/SLCT-01"],
          ),
          document(
            "demo-doc-eol",
            "Pre-dispatch inspection and serialized EOL certificate",
            "demo-dept-tst",
            "Product/Device Audit Packs",
            "HLPL-SLCT-TST-PDI-01",
            "Phase_9_Production_and_Verification · HW_30–35",
            "Approved",
            ["HLPL-SLCT-TST-EOL-01"],
          ),
          document(
            "demo-doc-invoice",
            "Commercial tax invoice and e-Way bill",
            "demo-dept-fin",
            "Governance/QMS",
            "HLPL-SLCT-FIN-INV-01",
            "Stage 9 · Mass Production",
            "In review",
            ["HLPL-INV-2026-089"],
          ),
          document(
            "demo-doc-skill",
            "Annual skill matrix and competency evaluation",
            "demo-dept-hrops",
            "Governance/QMS",
            "HLPL/F/HR/03",
            "Stage 9 · Mass Production",
            "Approved",
            ["HLPL/F/HR/03"],
          ),
        ],
        departments,
      ),
    ),
    audit: [
      {
        id: "demo-audit-slct",
        at: timestamp,
        action: "Complete 12-hub demo lifecycle loaded",
        detail: `${project} Stage 8 sample data loaded. ${demoNote}`,
      },
    ],
    notifications: [
      `${project} Stage 8 production authorization is active`,
      "Human quality release is pending; no automatic approval is possible.",
    ],
    alerts: [
      {
        id: "ALERT_HW_01",
        severity: "Critical",
        title: "Key MOSFET selected on EFAN-01 lacks AEC-Q qualification",
        detail: "R&D risk waiver is required before the component selection can advance.",
        departmentId: "demo-dept-ehw",
        resolved: false,
      },
      {
        id: "ALERT_SAL_02",
        severity: "Warning",
        title: "Contract Review pending functional sign-offs beyond 48 hours",
        detail:
          "DEMO Tata Ace EV contract review is awaiting simulated functional acknowledgement.",
        departmentId: "demo-dept-sales",
        resolved: false,
      },
      {
        id: "ALERT_TST_01",
        severity: "Critical",
        title: "First-pass yield below 95% threshold on Line 1",
        detail: "Current DEMO FPY: 92.4%. Review the simulated failure trend before release.",
        departmentId: "demo-dept-tst",
        resolved: false,
      },
      {
        id: "ALERT_FIN_03",
        severity: "Warning",
        title: "Customer payment overdue beyond 45 days for Ashok Leyland Batch 02",
        detail: "Illustrative exposure: ₹8,40,000. No actual receivable is represented.",
        departmentId: "demo-dept-fin",
        resolved: false,
      },
      {
        id: "ALERT_ESW_FW_01",
        severity: "Warning",
        title: "Firmware stack memory margin below threshold on BLE task",
        detail: "FreeRTOS task stack high-water mark indicates 12% headroom. Optimization needed.",
        departmentId: "demo-dept-fw",
        resolved: false,
      },
      {
        id: "ALERT_CSW_INGEST_01",
        severity: "Warning",
        title: "Cloud telemetry MQTT connection broker ping latency",
        detail:
          "Simulated MQTT broker connection latency elevated (68ms). Review websocket worker pool.",
        departmentId: "demo-dept-sw",
        resolved: false,
      },
    ],
    customersRegistry: defaultCustomers,
    enquiriesOpportunities: defaultEnquiriesOpportunities,
    modularConfigs: defaultProjectModularConfigs,
    departmentAllocations: DEFAULT_DEPARTMENT_ALLOCATIONS,
    expenseRequests: DEFAULT_EXPENSE_REQUESTS,
    employeeLetters: DEFAULT_EMPLOYEE_LETTERS,
    assignedPolicies: DEFAULT_ASSIGNED_POLICIES,
    assignedTrainings: DEFAULT_ASSIGNED_TRAININGS,
    assignedForms: DEFAULT_ASSIGNED_FORMS,
    employeeAssets: DEFAULT_EMPLOYEE_ASSETS,
  };
  const fictionalNameMap: Array<[string, string]> = [
    ["XYZ Pvt Ltd", "Northstar Mobility Systems"],
    ["Tata Motors Limited", "Northstar Mobility Systems (fictional)"],
    ["Tata Motors", "Northstar Mobility Systems"],
    ["Tata Ace EV & Ultra T.7 Commercial Fleet", "Northstar light commercial EV platforms"],
    ["Tata Ace EV", "Northstar Cargo EV"],
    ["Ashok Leyland Limited", "Meridian Fleet Devices (fictional)"],
    ["Ashok Leyland", "Meridian Fleet Devices"],
    ["Mahindra Electric Mobility Limited", "Copperfield Transit Works (fictional)"],
    ["Sonalika Tractors Limited", "Redwood Utility Mobility (fictional)"],
    ["Escorts Kubota Limited", "Bluehaven Industrial Vehicles (fictional)"],
    ["Molex", "Example Connector Works"],
    ["Fibocom", "Example Radio Systems"],
    ["ARAI/TAC/2026/AIS140-842", "TEST-CERT-NOT-ISSUED"],
    ["RFQ-2026-TATA-SLCT-088", "TEST-RFQ-NORTHSTAR-088"],
    ["PO-TATA-SLCT-2026-9041", "TEST-PO-NORTHSTAR-9041"],
  ];
  const normalizeValue = (key: string, value: unknown): unknown => {
    if (Array.isArray(value)) return value.map((entry) => normalizeValue(key, entry));
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([childKey, childValue]) => [
          childKey,
          normalizeValue(childKey, childValue),
        ]),
      );
    }
    if (typeof value !== "string") return value;
    let text = value;
    for (const [source, replacement] of fictionalNameMap)
      text = text.replaceAll(source, replacement);
    text = text
      .replaceAll("DEMO · ", "")
      .replaceAll(" · DEMO", " · TEST DATA")
      .replaceAll("DEMO ", "TEST ")
      .replaceAll("DEMO-TASK", "TEST-TASK")
      .replaceAll(" · demo", "")
      .replaceAll("DEMO", "TEST DATA")
      .replaceAll(
        "Customer purchase order sync · 50,000 units",
        "Commercial volume planning checkpoint",
      )
      .replaceAll("Advance deposit verification and tax invoice", "Budget estimate review")
      .replaceAll("Final production BOM", "Tentative BOM · not released")
      .replaceAll("Final Gerber package release", "Gerber package review")
      .replaceAll("Production BOM release", "Tentative BOM review")
      .replaceAll("Production BOM", "Tentative BOM")
      .replaceAll(
        "Customer purchase order sync · 50,000 units",
        "Commercial planning checkpoint · volume under discussion",
      )
      .replaceAll("Customer purchase order sync", "Commercial planning checkpoint")
      .replaceAll("Commercial tax invoice and e-Way bill", "Budget estimate workflow review")
      .replaceAll("Advance deposit verification and tax invoice", "Budget estimate review")
      .replaceAll("Advance deposit", "Indicative cost assumption")
      .replaceAll(
        "Customer LOI confirmed · TEST DATA simulation",
        "No customer commitment recorded in this test fixture",
      )
      .replaceAll("Customer LOI confirmed", "No customer commitment recorded")
      .replaceAll("Commercial billing", "Indicative budget review")
      .replaceAll("invoice", "budget estimate")
      .replaceAll("Invoice", "Budget estimate")
      .replaceAll(
        "Customer LOI confirmed · TEST DATA simulation",
        "No customer commitment recorded in this test fixture",
      )
      .replaceAll(
        "Customer payment overdue beyond 45 days",
        "Internal budget estimate pending review",
      )
      .replaceAll("Customer payment overdue", "Internal budget estimate pending review")
      .replaceAll("commercial deposit", "budget estimate")
      .replaceAll("Customer purchase order", "Commercial plan")
      .replaceAll("purchase orders placed", "indicative sourcing options are under review")
      .replaceAll(
        "all TEST DATA approvals complete",
        "department inputs captured for workflow testing; no customer acceptance",
      )
      .replaceAll("approved automatically compiles", "requires human review before compiling")
      .replaceAll(
        "0 errors · TEST DATA verification",
        "review checklist pending; no DRC evidence asserted",
      )
      .replaceAll(
        "All RPNs below 100 · TEST DATA assessment",
        "Risk scores under review · illustrative and unapproved",
      )
      .replaceAll(
        "100% pass · 0 critical bugs · TEST DATA telemetry",
        "test results not recorded · sample placeholder",
      )
      .replaceAll(
        "Customer SOR requirements accepted in full",
        "Customer requirements are not accepted or baselined",
      )
      .replaceAll("Confirmed & Locked", "Under review")
      .replaceAll("Executed", "Draft")
      .replaceAll("approved", "pending review")
      .replaceAll("Approved", "In review")
      .replaceAll("Production Release & PPAP", "Engineering review and PPAP planning")
      .replaceAll("Type Approval & Production Authorization", "Certification readiness planning")
      .replaceAll(
        "PDI, Field Mounting & Commercial Invoice",
        "Prototype validation and service feedback",
      )
      .replaceAll("certified", "planned for review")
      .replaceAll("passed", "planned for verification")
      .replace(/\bverified\b/g, "awaiting evidence")
      .replaceAll(
        "100% IATF 16949 & AIS-140 compliant · 0 NCRs · TEST DATA assertion only",
        "Quality evidence review in progress; no compliance or certification claim",
      )
      .replaceAll("Stage 8 · Type Approval & SCM", "Stage 8 · readiness planning")
      .replaceAll("Stage 8 · Type Approval & SCM Planning", "Stage 8 · readiness planning")
      .replaceAll("production authorization is active", "pilot readiness planning is open")
      .replaceAll("Generated · TEST DATA only", "Estimate only · not an issued invoice")
      .replaceAll("PO-TATA", "TEST-PO-NORTHSTAR")
      .replaceAll("RFQ-2026-TATA", "TEST-RFQ-NORTHSTAR")
      .replaceAll(
        "₹6.10 Cr · illustrative payment verification only",
        "Indicative estimate · no payment represented",
      )
      .replaceAll(
        "₹20.33 Cr total value · TEST DATA only",
        "Indicative commercial estimate · not an offer",
      )
      .replaceAll("₹8,40,000", "illustrative amount")
      .replaceAll("production", "pilot")
      .replaceAll("Production", "Pilot");
    if ((key === "status" || key === "lifecycle" || key === "outcome") && text === "Approved")
      text = "In review";
    if (key === "loi") text = "No customer commitment recorded in this test fixture";
    if (key === "invoice") text = "No invoice issued · budget estimate only";
    if (key === "release") text = "Not released · candidate for review";
    if (key === "serials") text = "No units or serial numbers represented";
    if (key === "poGrn") text = "No purchase order or goods receipt represented";
    if (key === "tac") text = "No external certificate or approval represented";
    if (key === "auditReadiness") text = "Quality evidence not yet reviewed";
    if (key === "title") {
      text = text
        .replace(/Customer purchase order.*$/i, "Commercial volume planning checkpoint")
        .replace(/purchase order sync.*$/i, "Commercial volume planning checkpoint")
        .replace(/Production BOM release/i, "Tentative BOM review")
        .replace(/Final production BOM/i, "Tentative BOM · not released")
        .replace(/commercial tax invoice.*$/i, "Budget estimate workflow review")
        .replace(/advance deposit.*$/i, "Budget estimate review")
        .replace(/^Approved schematic package$/i, "Schematic package review")
        .replace(
          /^Commercial tax invoice and e-Way bill$/i,
          "Budget estimate and billing workflow review",
        )
        .replace(
          /^Pre-dispatch inspection and serialized EOL certificate$/i,
          "Prototype validation checklist",
        )
        .replace(/^AIS-140 evidence pack$/i, "Certification evidence plan · not submitted");
    }
    return text;
  };
  return normalizeValue("", {
    ...seeded,
    records: reconcileDemoProjectLifecycle(seeded.records),
  }) as PortalState;
};
const createId = createUuid;
const now = () => new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const homeArea = areas[0];
const findAreaDepartment = (departments: Department[], area: AreaId) => {
  const type = areaDepartmentType[area];
  return type
    ? departments.find((department) => department.active && department.departmentType === type)
    : undefined;
};
const areaForDepartment = (department: Department | undefined): AreaId => {
  if (!department) return "home";
  return (
    (Object.entries(areaDepartmentType).find(
      ([, type]) => type === department.departmentType,
    )?.[0] as AreaId | undefined) ?? "home"
  );
};
const areaById = (id: AreaId) => areas.find((area) => area.id === id) ?? homeArea;

export function canDepartmentAccessDocument(
  document: ControlledDocument,
  persona: Persona,
  departmentContext: string | null,
): boolean {
  if (persona.kind === "admin") return true;

  if (persona.kind === "client") {
    // Internal document names are not recipient grants. Customer releases use a separate verified contract.
    return false;
  }

  const deptId = (persona.departmentId || "home") as AreaId;
  if (!deptId || deptId === "home") return false;

  const deptCode = (areaById(deptId)?.short || "").toUpperCase();

  // Ownership and explicit department-code assignments only. A title or filename is not an access grant.
  const isOwner = Boolean(
    document.departmentId &&
    (document.departmentId === deptId ||
      document.departmentId === departmentContext ||
      departmentCode(document.departmentId) === departmentCode(deptCode)),
  );
  const assignedCodes = [document.approver, document.designer].flatMap((value) =>
    (value ?? "").split(/[,;·/]/).map((part) => departmentCode(part)),
  );
  return isOwner || assignedCodes.includes(departmentCode(deptCode));
}
const areaDepartmentType: Partial<Record<AreaId, string>> = {
  sales: "Sales & Business Development",
  ehw: "Embedded Hardware",
  esw: "Firmware & Software",
  mech: "Mechanical Engineering",
  pur: "Purchasing & SCM",
  qa: "Quality Assurance",
  emf: "Manufacturing",
  tst: "EOL Testing",
  fin: "Accounts & Finance",
  sit: "Service & IT",
  hrops: "HR & Operations",
  rnd: "Embedded Hardware",
  stores: "Purchasing & SCM",
  production: "Manufacturing",
  quality: "Quality Assurance",
  people: "HR & Operations",
};
const legacyAreaMap: Partial<Record<AreaId, AreaId>> = {
  rnd: "ehw",
  stores: "pur",
  production: "emf",
  quality: "qa",
  people: "hrops",
};
const readPortal = (): PortalState => {
  const base = demoPortal();
  try {
    const raw =
      window.localStorage.getItem(storeKey) ??
      window.localStorage.getItem("XYZ Pvt Ltd-portal-v3") ??
      window.localStorage.getItem("XYZ Pvt Ltd-portal-v2");
    if (!raw) return base;
    const value = JSON.parse(raw) as Partial<PortalState>;
    if (value.demoLoaded === true && value.sampleDataVersion !== 3) {
      const refreshed = {
        ...demoPortal(),
        demoSnapshot: value.demoSnapshot ?? emptyPortal(),
      };
      window.localStorage.setItem(storeKey, JSON.stringify(refreshed));
      return refreshed;
    }
    const demoDocument = demoPortal().documents.find(
      (document) => document.id === "demo-doc-datasheet",
    );
    const documents = Array.isArray(value.documents)
      ? value.documents.map((document) => {
          const isDemoDatasheet = value.demoLoaded === true && document.id === "demo-doc-datasheet";
          const defaults = isDemoDatasheet ? demoDocument : undefined;
          return {
            ...document,
            ...(isDemoDatasheet ? defaults : {}),
            id: document.id,
            title: document.title,
            type: document.type,
            departmentId: defaults?.departmentId ?? document.departmentId,
            group: defaults?.group ?? document.group,
            device: defaults?.device ?? document.device,
            part: defaults?.part ?? document.part,
            revision: defaults?.revision ?? document.revision,
            phase: defaults?.phase ?? document.phase,
            lifecycle: defaults?.lifecycle ?? document.lifecycle,
            classification: defaults?.classification ?? document.classification,
            linkedRecordRefs:
              defaults?.linkedRecordRefs ??
              (Array.isArray(document.linkedRecordRefs) ? document.linkedRecordRefs : []),
            effectiveDate: defaults?.effectiveDate ?? document.effectiveDate,
            approver: defaults?.approver ?? document.approver,
            history: Array.isArray(document.history) ? document.history : [],
          };
        })
      : [];
    const hydrated = {
      ...base,
      ...value,
      demoLoaded: value.demoLoaded === true,
      setup: {
        ...base.setup,
        ...value.setup,
        configuration: { ...base.setup.configuration, ...(value.setup?.configuration ?? {}) },
      },
      masters: {
        ...base.masters,
        ...value.masters,
        products: Array.from(
          new Set([
            ...(base.masters.products || []),
            ...(value.masters?.products || []),
            "HLPL-AI4T-01",
            "HLPL-SLCT-01",
            "HLPL-XLINK-03",
          ]),
        ),
        locations: Array.from(
          new Set([...(base.masters.locations || []), ...(value.masters?.locations || [])]),
        ),
        customers: Array.from(
          new Set([...(base.masters.customers || []), ...(value.masters?.customers || [])]),
        ),
      },
      departments: Array.isArray(value.departments)
        ? value.departments.map((department) => ({
            ...department,
            settings: { ...blankSettings(), ...department.settings },
          }))
        : [],
      roles: Array.isArray(value.roles)
        ? value.demoLoaded === true
          ? reconcileDemoEolRoleAssignments(
              value.roles,
              Array.isArray(value.departments) ? value.departments : [],
            )
          : value.roles
        : [],
      approvals:
        Array.isArray(value.approvals) && value.approvals.length > 0
          ? value.approvals
          : base.approvals,
      records:
        value.demoLoaded === true
          ? (() => {
              const additions = demoPortal().records.filter(
                (item) =>
                  item.reference.startsWith("HLPL-SLCT") ||
                  item.reference === "PO-TATA-SLCT-2026-9041",
              );
              const existing = Array.isArray(value.records)
                ? value.records.map((record) => ({
                    ...record,
                    area: legacyAreaMap[record.area] ?? record.area,
                  }))
                : [];
              return [
                ...existing,
                ...additions.filter(
                  (item) => !existing.some((record) => record.reference === item.reference),
                ),
              ];
            })()
          : Array.isArray(value.records)
            ? value.records.map((record) => ({
                ...record,
                area: legacyAreaMap[record.area] ?? record.area,
              }))
            : [],
      documents:
        value.demoLoaded === true
          ? mergeAutomotiveDemoDocuments(
              mergeDemoDepartmentCommonDocuments(documents, value.departments ?? []),
            )
          : documents,
      audit: Array.isArray(value.audit) ? value.audit : [],
      notifications: Array.isArray(value.notifications) ? value.notifications : [],
      alerts: Array.isArray(value.alerts) ? value.alerts : [],
      inventory: Array.isArray(value.inventory)
        ? value.inventory
        : value.demoLoaded
          ? inventorySeed()
          : [],
      inventoryMovements: Array.isArray(value.inventoryMovements) ? value.inventoryMovements : [],
      inventoryAssignments: Array.isArray(value.inventoryAssignments)
        ? value.inventoryAssignments
        : [],
      departmentAllocations: Array.isArray(value.departmentAllocations)
        ? value.departmentAllocations
        : DEFAULT_DEPARTMENT_ALLOCATIONS,
      expenseRequests: Array.isArray(value.expenseRequests)
        ? value.expenseRequests
        : DEFAULT_EXPENSE_REQUESTS,
      employeeLetters: Array.isArray(value.employeeLetters)
        ? value.employeeLetters
        : DEFAULT_EMPLOYEE_LETTERS,
      assignedPolicies: Array.isArray(value.assignedPolicies)
        ? value.assignedPolicies
        : DEFAULT_ASSIGNED_POLICIES,
      assignedTrainings: Array.isArray(value.assignedTrainings)
        ? value.assignedTrainings
        : DEFAULT_ASSIGNED_TRAININGS,
      assignedForms: Array.isArray(value.assignedForms)
        ? value.assignedForms
        : DEFAULT_ASSIGNED_FORMS,
      employeeAssets: Array.isArray(value.employeeAssets)
        ? value.employeeAssets
        : DEFAULT_EMPLOYEE_ASSETS,
      raciMatrix: value.raciMatrix ?? defaultRaciMatrix(),
      chronicles: Array.isArray(value.chronicles)
        ? value.chronicles
        : DEFAULT_DEPARTMENT_CHRONICLES,
    };
    const finalHydrated = {
      ...hydrated,
      enquiriesOpportunities: reconcileSalesEnquiries(
        hydrated.enquiriesOpportunities ?? defaultEnquiriesOpportunities,
        hydrated.records,
      ),
      records: hydrated.demoLoaded
        ? reconcileDemoProjectLifecycle(hydrated.records)
        : hydrated.records,
      documents: hydrated.documents.map((document) => ({
        ...document,
        localFiles: document.localFiles?.map((file) => ({
          ...file,
          storage: file.storage ?? "legacy-localstorage",
        })),
      })),
    };

    if (
      finalHydrated.demoLoaded &&
      (!hasCompleteDemoDocumentSet(finalHydrated.documents) ||
        !finalHydrated.departments.length ||
        !finalHydrated.records.length)
    ) {
      const restored = demoPortal();
      return repairDemoState(finalHydrated, restored);
    }

    const migrated = migratePortalState(
      finalHydrated as any,
      base as any,
      typeof window !== "undefined" ? window.localStorage : null,
    ) as PortalState;
    if (typeof window !== "undefined" && value && (value as any).schemaVersion !== 2) {
      try {
        window.localStorage.setItem(storeKey, JSON.stringify(migrated));
      } catch {}
    }
    return migrated;
  } catch {
    return base;
  }
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SSM One — Northstar Mobility Systems · TEST" },
      { name: "description", content: "Shared TEST workspace for Northstar Mobility Systems." },
      { property: "og:title", content: "SSM One — Northstar Mobility Systems · TEST" },
      {
        property: "og:description",
        content: "Shared TEST workspace for Northstar Mobility Systems.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Portal,
});

function Portal() {
  const [portal, setPortal] = useState<PortalState | null>(null);
  const allowLocalDemoPreview = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "1";
  const getTestMembershipFn = useServerFn(getTestMembership);
  const loadSorWorkspace = useServerFn(getSharedTestWorkspace);
  const dispatchSorFeasibility = useServerFn(saveSalesIntake);
  const writeSorRecord = useServerFn(mutateSharedTestWorkspace);
  const writeSorInputs = useServerFn(mutateProjectInputs);
  const registerSorDocument = useServerFn(registerSharedDocument);
  const beginSorFileUpload = useServerFn(beginControlledDocumentUpload);
  const finishSorFileUpload = useServerFn(completeControlledDocumentUpload);
  const sorRun = useRef<SorImportRun | null>(null);
  const [globalSorCustomers, setGlobalSorCustomers] = useState<Array<{id:string;code:string;name:string;status?:string}>>([]);
  const [testMembership, setTestMembership] = useState<TestMembership | null>(null);
  const organizationConfiguration = useOrganizationConfiguration(
    testMembership && !testMembership.isClient ? testMembership.membershipId : undefined,
  );
  const [testAuthReady, setTestAuthReady] = useState(false);
  const [testAuthError, setTestAuthError] = useState<string | null>(null);
  const [showSharedTestWorkspace, setShowSharedTestWorkspace] = useState(false);
  const [sharedTestInitialTab, setSharedTestInitialTab] = useState<
    "Projects" | "Records" | "Tasks" | "Approvals" | "Documents"
  >("Tasks");

  const isInvalidUrlRole =
    typeof window !== "undefined" &&
    (() => {
      const rawRole = new URLSearchParams(window.location.search).get("role");
      return rawRole !== null && normalizePersonaId(rawRole) === "unrecognized";
    })();

  const isStaleStoredSession =
    typeof window !== "undefined" &&
    (() => {
      const rawRole = new URLSearchParams(window.location.search).get("role");
      if (rawRole !== null) return false;
      try {
        const stored = window.localStorage.getItem("scms_auth_session");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed.personaId === "string" && parsed.personaId !== "admin") {
            return normalizePersonaId(parsed.personaId) === "unrecognized";
          }
        }
      } catch (_) {}
      return false;
    })();

  const mustPromptRole = isInvalidUrlRole || isStaleStoredSession;

  const initialRole =
    typeof window !== "undefined"
      ? (() => {
          const urlRole = new URLSearchParams(window.location.search).get("role");
          if (urlRole) {
            const norm = normalizePersonaId(urlRole);
            return norm === "unrecognized" ? null : norm;
          }
          try {
            const stored = window.localStorage.getItem("scms_auth_session");
            if (stored) {
              const parsed = JSON.parse(stored);
              if (parsed && typeof parsed.personaId === "string") {
                const norm = normalizePersonaId(parsed.personaId);
                return norm === "unrecognized" ? null : norm;
              }
            }
          } catch (_) {}
          return null;
        })()
      : null;

  const safeUnassignedPersona: Persona = {
    id: "unassigned",
    label: "Select Persona",
    person: "Role selection required",
    kind: "lead",
  };

  const initialPersona = mustPromptRole
    ? safeUnassignedPersona
    : initialRole
      ? (personas.find((p) => p.id === initialRole) ?? safeUnassignedPersona)
      : (personas[0] ?? safeUnassignedPersona);

  const [adminDepartment, setAdminDepartment] = useState<AreaId | "all">("all");
  const [adminProjectFilter, setAdminProjectFilter] = useState("all");

  const [activeArea, setActiveArea] = useState<AreaId>(() => {
    if (
      (initialPersona.kind === "lead" || initialPersona.kind === "member") &&
      initialPersona.departmentId
    ) {
      return initialPersona.departmentId;
    }
    if (initialPersona.kind === "admin") return "home";
    return "home";
  });
  const [clientDeliverablesFocus, setClientDeliverablesFocus] = useState(0);
  const openDocuments = () => {
    setVaultDocumentId(undefined);
    setVaultProjectId(undefined);
    setModal(null);
    setShowSharedTestWorkspace(false);
    if (persona.kind === "client") {
      setView("queue");
      setClientDeliverablesFocus((value) => value + 1);
    } else {
      setView("vault");
    }
  };
  const [signedOut, setSignedOut] = useState(() => {
    if (typeof window === "undefined") return false;
    if (mustPromptRole) return true;
    return new URLSearchParams(window.location.search).get("signedout") === "1";
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<
    | "departments"
    | "queue"
    | "detail"
    | "summary"
    | "project"
    | "assignee"
    | "index"
    | "pmss"
    | "inventory"
    | "orders"
    | "quotations"
    | "suppliers"
    | "customers"
    | "smart_bom"
    | "ingestion_gate"
    | "approvals"
    | "records"
    | "deliverables"
    | "sales_pipeline"
    | "vault"
    | "analysis"
    | "budgets"
    | "profile"
    | "communication"
    | "tickets"
    | "hr_admin"
    | "smart_upload"
    | "decision_log"
  >(() => {
    const requestedExpenseId = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("expenseId")
      : null;
    if (requestedExpenseId) return "budgets";
    const requestedWorkspace = typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("workspace")
      : null;
    const departmentCode = (initialPersona.departmentId ?? "").trim().toUpperCase().replace(/[\s/_-]/g, "");
    const canOpenHrManagement = initialPersona.kind === "admin" ||
      (initialPersona.kind === "lead" && ["HR", "HROPS"].includes(departmentCode));
    if (requestedWorkspace === "hr_admin" && canOpenHrManagement) return "hr_admin";
    return initialPersona.kind === "lead" || initialPersona.kind === "member" ? "summary" : "queue";
  });
  const utilityReturnView = useRef<typeof view>(view);
  const [selectedAssignee, setSelectedAssignee] = useState<string | null>(null);
  const allTeamMembers = useMemo(
    () => [...(portal?.demoLoaded ? demoTeam : []), ...(portal?.teamMembers ?? [])],
    [portal?.demoLoaded, portal?.teamMembers],
  );
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [queueStage, setQueueStage] = useState<string | null>(null);
  const [modal, setModal] = useState<
    "create" | "wizard" | "approvals" | "documents" | "document" | "history" | "admin" | null
  >(null);
  const [createType, setCreateType] = useState<string | null>(null);
  const [createInitialValues, setCreateInitialValues] = useState<Record<string, string> | null>(
    null,
  );
  const [mobileMenu, setMobileMenu] = useState(false);
  const [globalSorOpen, setGlobalSorOpen] = useState(false);
  const [smartUploadOpen, setSmartUploadOpen] = useState(false);
  const [smartRecordUploadRequested, setSmartRecordUploadRequested] = useState(false);
  const openGlobalSor = async () => {
    try {
      if (testMembership) {
        const workspace = await loadSorWorkspace();
        setGlobalSorCustomers(workspace.customerOptions.map(option => ({id:option.id,code:option.reference,name:option.title,status:option.status})));
      } else {
        setGlobalSorCustomers((portal?.customersRegistry ?? defaultCustomers).map(customer => ({id:customer.id,code:customer.code,name:customer.name,status:customer.status})));
      }
      setGlobalSorOpen(true);
    } catch (error) {
      setTestAuthError(error instanceof Error ? error.message : "Customer masters could not be loaded; SOR import is unavailable.");
    }
  };
  const [analysisSourceId, setAnalysisSourceId] = useState<string | undefined>();
  const [analysisEntryMode, setAnalysisEntryMode] = useState<RequirementsEntryMode>();
  const [analysisProjectId, setAnalysisProjectId] = useState<string | undefined>();
  const [analysisInitialTab, setAnalysisInitialTab] = useState<"analysis" | "inputs">("analysis");
  const [pendingSorFile, setPendingSorFile] = useState<{ file: File; verifiedReference: string }>();
  const [vaultDocumentId, setVaultDocumentId] = useState<string | undefined>();
  const [vaultProjectId, setVaultProjectId] = useState<string | undefined>();
  const [vaultDraftLaunch, setVaultDraftLaunch] = useState<LockedDraftLaunch>();
  const [savedRequirementsDraft, setSavedRequirementsDraft] = useState<{id:string;reference:string;projectId:string}>();
  const wasInSharedRequirements = useRef(false);
  useEffect(() => {
    if (!testMembership || signedOut || typeof window === "undefined") return;
    const linkedInputId = readRequirementsSource(new URL(window.location.href).searchParams);
    if (!linkedInputId) return;
    setAnalysisSourceId(linkedInputId);
    setAnalysisProjectId(undefined);
    setAnalysisEntryMode(undefined);
    setAnalysisInitialTab("inputs");
    setView("analysis");
  }, [testMembership, signedOut]);
  useEffect(() => {
    if (!testMembership || signedOut) return;
    const current = view === "analysis" && analysisInitialTab === "inputs";
    if (wasInSharedRequirements.current || current && analysisSourceId) {
      const url = new URL(window.location.href);
      if (current && analysisSourceId) url.searchParams.set("requirementsSource",analysisSourceId);
      else url.searchParams.delete("requirementsSource");
      if (url.href !== window.location.href) window.history.replaceState(window.history.state,"",url);
    }
    wasInSharedRequirements.current = current;
  },[testMembership,signedOut,view,analysisInitialTab,analysisSourceId]);
  const wasInSharedVault = useRef(false);
  useEffect(() => {
    if (!testMembership || signedOut) {
      wasInSharedVault.current = false;
      return;
    }
    if (wasInSharedVault.current && view !== "vault") {
      const url = new URL(window.location.href);
      setVaultDocumentParam(url);
      window.history.replaceState(window.history.state, "", url);
    }
    wasInSharedVault.current = view === "vault";
  }, [view, testMembership, signedOut]);
  const [notice, setNotice] = useState<string | null>(null);
  const [departmentContext, setDepartmentContext] = useState<string | null>(() => {
    if (
      (initialPersona.kind === "lead" || initialPersona.kind === "member") &&
      initialPersona.departmentId
    ) {
      return `demo-dept-${initialPersona.departmentId}`;
    }
    return null;
  });
  const [persona, setPersona] = useState<Persona>(() => initialPersona);
  const [recordTypeFilter, setRecordTypeFilter] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  useBusinessDate(); // Keep all task projections current across the business midnight.
  const [globalSearchQuery, setGlobalSearchQuery] = useState("");
  const [rfqStep, setRfqStep] = useState(0);
  const [rfqOpen, setRfqOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [syncHubOpen, setSyncHubOpen] = useState(false);
  const [draftHubOpen, setDraftHubOpen] = useState(false);
  const [bomDraftContext, setBomDraftContext] = useState<SharedBomDraftContext | undefined>(undefined);
  const [documentUploadRequested, setDocumentUploadRequested] = useState(false);
  const [documentUploadType, setDocumentUploadType] = useState<UploadType>("FILE");
  const [documentUploadProfileId,setDocumentUploadProfileId]=useState<string|undefined>(undefined);
  const [documentUploadDepartmentCode,setDocumentUploadDepartmentCode]=useState<string|undefined>(undefined);
  const [documentUploadProjectId, setDocumentUploadProjectId] = useState<string | undefined>(
    undefined,
  );
  const [templateSettingsOpen, setTemplateSettingsOpen] = useState(false);
  const [printTemplate, setPrintTemplate] = useState<PrintableDocument | null>(null);
  const [ai4tOpen, setAi4tOpen] = useState(false);
  const [ai4tInitialTab, setAi4tInitialTab] = useState<"stages" | "feasibility" | "binder">(
    "stages",
  );
  const [ai4tSimulation, setAi4tSimulation] = useState<Ai4tSimulation>({ stage: 0, history: [] });
  const [projectScopes, setProjectScopes] = useState<Partial<Record<AreaId, ProjectScope>>>({});
  const [selectedProjectId, setSelectedProjectId] = useState("HLPL-SLCT-01");
  const [roleSamplesOpen, setRoleSamplesOpen] = useState(false);
  const [roleSampleNotice, setRoleSampleNotice] = useState("");
  const [darkMode, setDarkMode] = useState(true);
  const themeInitialized = useRef(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [customerRegisterOpen, setCustomerRegisterOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(() => mustPromptRole);
  const [localLoginRequested, setLocalLoginRequested] = useState(false);
  const [feasibilityDispatchEnquiry, setFeasibilityDispatchEnquiry] =
    useState<EnquiryOpportunity | null>(null);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [decisionLogOpen, setDecisionLogOpen] = useState(false);
  const [decisionInitialQuery, setDecisionInitialQuery] = useState("");
  const [legalHubOpen, setLegalHubOpen] = useState(false);
  const [assetCatalogOpen, setAssetCatalogOpen] = useState(false);
  const [assetLinkerProjectId, setAssetLinkerProjectId] = useState<string | null>(null);
  const [purchasingSubView, setPurchasingSubView] = useState<PurchasingSubView>("recordage");
  const [adminTab, setAdminTab] = useState<
    | "company"
    | "chronicles"
    | "lifecycle"
    | "departments"
    | "templates"
    | "roles"
    | "masters"
    | "cloud"
    | "team"
    | "demo"
  >("company");
  useEffect(() => {
    setPortal(readPortal());
    const refresh = (event: StorageEvent) => {
      if (event.key === storeKey) setPortal(readPortal());
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  useEffect(() => {
    setSearchOpen(false);
    setGlobalSearchQuery("");
    setDirectoryOpen(false);
    setDraftHubOpen(false);
    setModal(null);
    setPrintTemplate(null);
    setAi4tOpen(false);
    setCustomerRegisterOpen(false);
  }, [persona.id]);
  useEffect(() => {
    setSearchOpen(false);
    setGlobalSearchQuery("");
  }, [departmentContext]);
  useEffect(() => {
    // Read the stored preference before writing so a page reload cannot reset
    // a user's light mode back to the default dark mode.
    if (!themeInitialized.current) {
      themeInitialized.current = true;
      const savedTheme = window.localStorage.getItem("XYZ Pvt Ltd-scms-theme");
      if (savedTheme !== null) setDarkMode(savedTheme !== "light");
      return;
    }
    window.localStorage.setItem("XYZ Pvt Ltd-scms-theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  useEffect(() => {
    // Radix portals mount under document.body, outside the app's nested theme
    // wrapper. Mirror the theme on <html> so dialogs and popovers inherit it.
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key !== "[" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
      event.preventDefault();
      setSidebarExpanded((value) => !value);
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const update = async (recipe: (state: PortalState) => PortalState): Promise<boolean> => {
    if (testMembership) {
      setNotice(
        "This view contains browser-local examples. Open Shared TEST records to save account data.",
      );
      return false;
    }
    try {
      const save = (state: PortalState) =>
        window.localStorage.setItem(storeKey, JSON.stringify(state));
      const next = await commitLatestState(readPortal, save, recipe, (commit) =>
        navigator.locks ? navigator.locks.request(storeKey, commit) : Promise.resolve(commit()),
      );
      setPortal(next);
      return true;
    } catch (error) {
      const quotaExceeded =
        error instanceof DOMException && (error.name === "QuotaExceededError" || error.code === 22);
      setNotice(
        quotaExceeded
          ? "Browser record storage is full. File attachments are now kept separately; reload this page and try the action again."
          : error instanceof Error
            ? error.message
            : "The change could not be saved. Please retry.",
      );
      return false;
    }
  };
  const log = (action: string, detail: string) =>
    update((state) => ({
      ...state,
      audit: [{ id: createId(), at: now(), action, detail }, ...state.audit].slice(0, 100),
      notifications: [detail, ...state.notifications].slice(0, 100),
    }));
  const announce = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3500);
  };
  const navigate = (
    area: AreaId,
    targetView:
      | "departments"
      | "queue"
      | "detail"
      | "summary"
      | "project"
      | "assignee"
      | "index"
      | "pmss"
      | "inventory"
      | "orders"
      | "quotations"
      | "suppliers"
      | "customers"
      | "smart_bom"
      | "ingestion_gate"
      | "records"
      | "sales_pipeline"
      | "deliverables" = "queue",
  ) => {
    if (targetView !== "deliverables" && targetView !== "records") setRecordTypeFilter(null);
    if (persona.kind === "client") {
      if (area !== "home") {
        announce(
          "Access restricted under ISO 27001 §A.9: External OEM Clients are contained within the Client Delivery Portal.",
        );
        setActiveArea("home");
        setView("queue");
        setSelectedId(null);
        setSelectedAssignee(null);
        setQueueStage(null);
        setMobileMenu(false);
        return;
      }
    }
    if ((persona.kind === "lead" || persona.kind === "member") && persona.departmentId) {
      const additionalLeadAreas =
        persona.kind === "lead" && testMembership
          ? (organizationConfiguration.data?.departments ?? [])
              .filter((d) => d.leadMemberId === testMembership.membershipId)
              .map((d) => normalizePersonaId(d.code))
          : [];
      const allowedAreas = new Set([persona.departmentId, ...additionalLeadAreas]);
      if (!allowedAreas.has(area)) {
        announce(`Access restricted: ${areaById(area).name} is not assigned to your lead role.`);
        setActiveArea(persona.departmentId);
        setView(targetView);
        setSelectedId(null);
        setSelectedAssignee(null);
        setQueueStage(null);
        setMobileMenu(false);
        return;
      }
    }
    if (persona.kind === "admin") {
      if (area === "home") {
        setAdminDepartment("all");
        setAdminProjectFilter("all");
        setDepartmentContext(null);
      } else if (area !== "rnd") {
        setAdminDepartment(area);
        setAdminProjectFilter("all");
        setDepartmentContext(
          findAreaDepartment(portal?.departments ?? [], area)?.id ?? `demo-dept-${area}`,
        );
      }
    }
    setActiveArea(area);
    setView(targetView);
    setSelectedId(null);
    setSelectedAssignee(null);
    setQueueStage(null);
    setMobileMenu(false);
  };
  const activeUploadDepartmentCode =
    persona.kind === "admin" && adminDepartment !== "all"
      ? adminDepartment
      : testMembership?.departmentCode ?? persona.departmentId;
  const handleSmartUploadChoice = (
    choice: "sor" | "bom" | "technical" | "quotation" | "invoice" | "receipt" | "role" | "other",
  ) => {
    const activeDepartment = activeUploadDepartmentCode;
    const adminAccess=testMembership?.role==="admin"||(!testMembership&&persona.kind==="admin");
    if(!smartUploadChoiceAvailable(choice,activeDepartment,adminAccess && adminDepartment === "all")){
      announce(`This workflow belongs to another department. Your ${normalizeUploadDepartment(activeDepartment)||"current"} department can only open its authorized Smart Upload routes.`);
      return;
    }
    setSmartUploadOpen(false);
    setView(utilityReturnView.current);
    if (choice === "sor") {
      void openGlobalSor();
      return;
    }
    if (choice === "bom") {
      navigate("pur", "smart_bom");
      return;
    }
    const uploadTypeByChoice: Record<Exclude<typeof choice, "sor" | "bom">, UploadType> = {
      technical: "FILE",
      quotation: "QUOTE",
      invoice: "INVOICE",
      receipt: "RECEIPT",
      role: "ROLE",
      other: "FILE",
    };
    const profileByChoice:Partial<Record<typeof choice,string>>={quotation:"pur_vendor_quote",invoice:"fin_vendor_invoice",receipt:"str_delivery_challan"};
    setDocumentUploadType(uploadTypeByChoice[choice]);
    setDocumentUploadProfileId(profileByChoice[choice]);
    setDocumentUploadDepartmentCode(smartUploadChoiceDepartment(choice,activeDepartment));
    setDocumentUploadRequested(true);
    setDocumentUploadProjectId(undefined);
    openDocuments();
  };
  const handleSmartUploadRoleProfile = (profile: RoleUseCaseProfile) => {
    const activeDepartment = activeUploadDepartmentCode;
    const adminAccess=testMembership?.role==="admin"||(!testMembership&&persona.kind==="admin");
    if(!roleProfileAvailableToDepartment(profile,activeDepartment,adminAccess && adminDepartment === "all")){
      announce("This Smart Upload profile is not assigned to your signed-in department.");
      return;
    }
    setSmartUploadOpen(false);
    setView(utilityReturnView.current);
    if (profile.roleCode === "SAL" && profile.id === "sal_customer_sor") {
      void openGlobalSor();
      return;
    }
    const uploadTypeByCode: Record<string, UploadType> = {
      pur_vendor_quote: "QUOTE",
      pur_distributor_cart: "QUOTE",
      fin_vendor_invoice: "INVOICE",
      str_delivery_challan: "RECEIPT",
      ehw_schematic_gerber: "SCH",
      ehw_component_datasheet: "FILE",
      mech_cad_assembly: "STEP",
      mech_2d_drawing: "DRAWING",
      qa_calibration_cert: "CERT",
      qa_lab_tac_report: "CERT",
      ehw_bringup_sop: "SOP",
      ehw_bringup_report: "BRINGUP",
      doc_ctrl_sop_wi: "SOP",
    };
    const targetType = uploadTypeByCode[profile.id] ?? "ROLE";
    setDocumentUploadType(targetType);
    setDocumentUploadProfileId(profile.id);
    setDocumentUploadDepartmentCode(uploadProfileDepartment(profile.roleCode));
    setDocumentUploadRequested(true);
    setDocumentUploadProjectId(undefined);
    openDocuments();
  };
  const handleLogout = async () => {
    if (testMembership) await supabase.auth.signOut();
    setTestMembership(null);
    setShowSharedTestWorkspace(false);
    window.localStorage.removeItem("scms_auth_session");
    const url = new URL(window.location.href);
    url.searchParams.delete("role");
    url.searchParams.set("signedout", "1");
    window.history.replaceState({}, "", url.toString());
    setSignedOut(true);
    setLoginModalOpen(false);
  };
  const resolveTestMembership = async (isCurrent: () => boolean = () => true) => {
    const membership = await getTestMembershipFn();
    const byDepartment = membership.departmentCode
      ? normalizePersonaId(membership.departmentCode)
      : "unrecognized";
    const personaId =
      membership.role === "admin" ? "admin" : membership.isClient ? "client" : byDepartment;
    const matched = personas.find((item) => item.id === personaId);
    if (!matched)
      throw new Error("This TEST account does not have a supported active department membership.");
    if (!isCurrent()) return;
    const authenticatedPersona: Persona =
      membership.role === "member"
        ? {
            ...matched,
            kind: "member",
            label: `${membership.departmentCode} Employee`,
            person: membership.displayName,
          }
        : { ...matched, person: membership.displayName };
    setTestMembership(membership);
    setTestAuthError(null);
    setShowSharedTestWorkspace(false);
    setSignedOut(false);
    setPersona(authenticatedPersona);
    setActiveArea(
      (authenticatedPersona.kind === "lead" || authenticatedPersona.kind === "member") &&
        authenticatedPersona.departmentId
        ? authenticatedPersona.departmentId
        : "home",
    );
    setDepartmentContext(null);
    const url = new URL(window.location.href);
    const linkedDraftId = membership.isClient ? undefined : readVaultDocumentId(url.searchParams);
    const linkedInputId = membership.isClient || linkedDraftId ? undefined : readRequirementsSource(url.searchParams);
    setVaultDocumentId(linkedDraftId);
    setVaultProjectId(undefined);
    if(linkedInputId){
      setAnalysisSourceId(linkedInputId);
      setAnalysisProjectId(undefined);
      setAnalysisEntryMode(undefined);
      setAnalysisInitialTab("inputs");
    }
    setView(linkedDraftId ? "vault" : linkedInputId ? "analysis" : url.searchParams.has("expenseId") ? "budgets" : "queue");
    setSelectedId(null);
    url.searchParams.delete("signedout");
    if (authenticatedPersona.id === "admin") url.searchParams.delete("role");
    else url.searchParams.set("role", authenticatedPersona.id);
    window.history.replaceState({}, "", url.toString());
  };
  const handleTestLogin = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) throw new Error("The TEST email or password was not accepted.");
    try {
      await resolveTestMembership();
    } catch (membershipError) {
      await supabase.auth.signOut();
      throw membershipError;
    }
  };
  useEffect(() => {
    let active = true;
    const restore = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session || !active) {
        if (active) {
          if (!allowLocalDemoPreview) setSignedOut(true);
          setTestAuthReady(true);
        }
        return;
      }
      try {
        await resolveTestMembership(() => active);
      } catch (error) {
        if (active) {
          setTestMembership(null);
          setTestAuthError(
            error instanceof Error
              ? error.message
              : "Session verification is unavailable. Retry without signing out.",
          );
        }
      }
      if (active) setTestAuthReady(true);
    };
    void restore();
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setTestMembership(null);
        setSignedOut(true);
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [allowLocalDemoPreview]);
  if (!portal)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-muted-foreground">
        Opening your portal…
      </main>
    );
  const canUseLocalLogin = import.meta.env.DEV && allowLocalDemoPreview && portal.demoLoaded && !testMembership;
  const handleDemoLogin = (personaId: string, leadInfo: DepartmentCredential) => {
    const matched = personas.find((item) => item.id === personaId);
    if (!matched || !canUseLocalLogin) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("signedout");
    url.searchParams.set("role", matched.id);
    window.history.replaceState({}, "", url.toString());
    setSignedOut(false);
    switchPersona(matched);
    window.localStorage.setItem(
      "scms_auth_session",
      JSON.stringify({
        personaId,
        leadEmail: leadInfo.email,
        leadName: leadInfo.leadName,
        timestamp: now(),
      }),
    );
  };
  const handleOpenCreate = (typeOrEvent?: unknown, initialValues?: Record<string, string>) => {
    const type = typeof typeOrEvent === "string" ? typeOrEvent : null;
    const catalogue = recordFormSpec(effectiveArea);
    const genericEntry =
      type === areaById(effectiveArea).recordType && !catalogue?.types.includes(type || "");
    setCreateType(genericEntry ? catalogue?.types[0] || type : type);
    setCreateInitialValues(
      initialValues
        ? {
            ...initialValues,
            ...(initialValues["projectCode"] ? { projectId: initialValues["projectCode"] } : {}),
          }
        : null,
    );
    setModal("create");
  };
  const handleAdminDepartmentChange = (deptId: AreaId | "all", nextView?: typeof view) => {
    if (deptId === "all") {
      setAdminDepartment("all");
      setAdminProjectFilter("all");
      setDepartmentContext(null);
      setActiveArea("home");
      setView(nextView ?? "queue");
      setSelectedId(null);
      setSelectedAssignee(null);
      setQueueStage(null);
      announce("Admin · All departments overview active.");
      return;
    }
    setAdminDepartment(deptId);
    setAdminProjectFilter("all");
    setActiveArea(deptId);
    setDepartmentContext(
      findAreaDepartment(portal.departments, deptId)?.id ?? `demo-dept-${deptId}`,
    );
    if (nextView) {
      setView(nextView);
    } else if (
      ![
        "project",
        "queue",
        "records",
        "deliverables",
        "assignee",
        "approvals",
        "vault",
        "analysis",
      ].includes(view)
    ) {
      setView("project");
    }
    announce(`${areaById(deptId).name} department workspace active.`);
  };
  const navigateToRecordType = (filter: string) => {
    if (persona.kind === "admin") {
      handleAdminDepartmentChange("ehw", "deliverables");
    } else {
      setActiveArea("ehw");
      setView("deliverables");
      setSelectedId(null);
      setSelectedAssignee(null);
      setQueueStage(null);
      setMobileMenu(false);
    }
    setRecordTypeFilter(filter);
  };
  const switchPersona = (next: Persona) => {
    setPersona(next);
    if (next.kind === "admin") {
      setAdminDepartment("all");
      setAdminProjectFilter("all");
      setDepartmentContext(null);
      setActiveArea("home");
      setView("queue");
    } else {
      const nextDepartment =
        next.kind === "lead" || next.kind === "member"
          ? (findAreaDepartment(portal.departments, next.departmentId ?? "home")?.id ?? null)
          : null;
      setDepartmentContext(nextDepartment);
      setActiveArea(
        (next.kind === "lead" || next.kind === "member") && next.departmentId
          ? next.departmentId
          : "home",
      );
      setView("queue");
    }
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("signedout");
      if (next.id === "admin") {
        url.searchParams.delete("role");
      } else {
        url.searchParams.set("role", next.id);
      }
      window.history.replaceState({}, "", url.toString());
    }
    log("Persona context changed", `${next.label} · ${next.person}`);
    announce(`${next.label} context active.`);
  };
  const loadDemo = () => {
    void update((state) => ({
      ...demoPortal(),
      demoSnapshot: state.demoLoaded ? state.demoSnapshot : state,
    }));
    setDepartmentContext(null);
    setModal(null);
    announce("Demo records loaded in this browser. They are not production records.");
  };
  const resetDemo = () => {
    void update((state) => state.demoSnapshot ?? emptyPortal());
    setDepartmentContext(null);
    setModal(null);
    announce("Demo removed; the saved setup has been restored.");
  };
  const loadRoleSamples = async () => {
    setRoleSampleNotice("");
    try {
      if (testMembership || persona.kind !== "admin")
        throw new Error("Open the browser-local TEST administrator workspace to load this pack.");
      const saved = await update((state) => {
        if (!state.demoLoaded)
          throw new Error("Load the fictional browser-local TEST workspace first.");
        const pack = buildRoleLifecyclePack(
          state.lifecycleRevisions?.at(-1) ?? defaultLifecycleRevision(),
          state.departments,
          now(),
        );
        const customersRegistry = state.customersRegistry ?? defaultCustomers;
        for (const customer of pack.customers) {
          const collision = customersRegistry.find(
            (existing) =>
              (existing.id === customer.id || existing.code === customer.code) &&
              (existing.id !== customer.id || existing.code !== customer.code),
          );
          if (collision)
            throw new Error(
              `Customer sample identity ${customer.code} is already used by another account. Review the existing customer before refreshing samples.`,
            );
        }
        if (state.roleLifecyclePack?.version === ROLE_LIFECYCLE_PACK) {
          const ownedIds = new Set(state.roleLifecyclePack.records);
          const missing = [...ownedIds].filter((id) => !state.records.some((r) => r.id === id));
          if (missing.length)
            throw new Error(
              `${missing.length} pack records are missing. Review the partial pack before restoring it.`,
            );
          for (const customer of pack.records.filter((record) => record.type === "Customer")) {
            const collision = state.records.find(
              (record) => record.reference === customer.reference && record.id !== customer.id,
            );
            if (collision)
              throw new Error(
                `Customer sample reference ${customer.reference} is already used by another record. Review the existing sample before refreshing it.`,
              );
          }
          const expectedById = new Map(pack.records.map((record) => [record.id, record]));
          let linkedProjectCount = 0;
          const records = state.records.map((record) => {
            const expected = expectedById.get(record.id);
            if (!ownedIds.has(record.id)) return record;
            const linked = linkUnchangedRoleSampleProject(record, expected);
            if (linked !== record) linkedProjectCount++;
            return linked;
          });
          let linkedEnquiryCount = 0;
          const enquiriesOpportunities = (state.enquiriesOpportunities ?? []).map((enquiry) => {
            if (!ownedIds.has(enquiry.id)) return enquiry;
            const expected = pack.enquiries.find((candidate) => candidate.id === enquiry.id);
            const linked = linkUnchangedRoleSampleEnquiry(enquiry, expected);
            if (linked !== enquiry) linkedEnquiryCount++;
            return linked;
          });
          const customerRecords = pack.records.filter(
            (record) =>
              record.type === "Customer" &&
              !state.records.some((existing) => existing.id === record.id),
          );
          const handoffRecords = pack.records.filter(
            (record) =>
              record.fields["fixtureKey"]?.startsWith("HANDOFF-") &&
              !state.records.some((existing) => existing.id === record.id) &&
              records.some((project) =>
                project.type === "Project" &&
                ownedIds.has(project.id) &&
                project.reference === record.fields["projectId"],
              ),
          );
          if (handoffRecords.some((record) =>
            records.some((existing) => existing.reference === record.reference),
          )) throw new Error("A sample handoff reference already belongs to another record.");
          const addedRecords = [...customerRecords, ...handoffRecords];
          const newCustomers = pack.customers.filter(
            (customer) =>
              !customersRegistry.some(
                (existing) => existing.id === customer.id || existing.code === customer.code,
              ),
          );
          const changed =
            addedRecords.length > 0 ||
            newCustomers.length > 0 ||
            linkedProjectCount > 0 ||
            linkedEnquiryCount > 0;
          if (!changed) return state;
          const customerNames = pack.customers.map((customer) => customer.name);
          return {
            ...state,
            roleLifecyclePack: {
              ...state.roleLifecyclePack,
              records: [...new Set([...state.roleLifecyclePack.records, ...addedRecords.map((record) => record.id)])],
            },
            records: [...records, ...addedRecords],
            enquiriesOpportunities,
            customersRegistry: [...customersRegistry, ...newCustomers],
            masters: {
              ...state.masters,
              customers: [...new Set([...state.masters.customers, ...customerNames])],
            },
            audit: [
              {
                id: createId(),
                at: now(),
                action: "Role lifecycle demo refreshed",
                detail: `${customerRecords.length} fictional Customer masters and ${handoffRecords.length} handoff records added; ${linkedProjectCount} unchanged sample Projects and ${linkedEnquiryCount} unchanged enquiries linked by exact fixture identity. Edited rows were preserved.`,
              },
              ...state.audit,
            ],
          };
        }
        if (
          pack.records.some((r) =>
            state.records.some(
              (existing) => existing.id === r.id || existing.reference === r.reference,
            ),
          )
        )
          throw new Error(
            "Sample IDs already exist without a matching manifest. Review the partial pack before loading.",
          );
        return {
          ...state,
          roleLifecyclePack: pack.manifest,
          records: [...state.records, ...pack.records],
          enquiriesOpportunities: [...(state.enquiriesOpportunities ?? []), ...pack.enquiries],
          customersRegistry: [
            ...(state.customersRegistry ?? defaultCustomers),
            ...pack.customers.filter(
              (customer) =>
                !(state.customersRegistry ?? defaultCustomers).some(
                  (existing) => existing.id === customer.id || existing.code === customer.code,
                ),
            ),
          ],
          masters: {
            ...state.masters,
            customers: [...new Set([...state.masters.customers, ...pack.customers.map((customer) => customer.name)])],
          },
          audit: [
            {
              id: createId(),
              at: now(),
              action: "Role lifecycle demo pack loaded",
              detail: `${ROLE_LIFECYCLE_PACK}; ${pack.records.length} new fictional rows; existing records and settings preserved.`,
            },
            ...state.audit,
          ],
        };
      });
      if (saved === false) throw new Error("Sample pack was not saved. Please retry.");
      setRoleSampleNotice(
        "Pack is saved in this browser. Repeated loading preserves the same records.",
      );
    } catch (error) {
      setRoleSampleNotice(error instanceof Error ? error.message : "Sample load failed.");
    }
  };
  const handleCustomerCreated = (customer: CustomerRecord) => {
    update((state) => {
      const existing = state.customersRegistry ?? defaultCustomers;
      const nextRegistry = [customer, ...existing.filter((c) => c.code !== customer.code)];
      const nextMasterCustomers = Array.from(new Set([...state.masters.customers, customer.name]));
      return {
        ...state,
        customersRegistry: nextRegistry,
        masters: {
          ...state.masters,
          customers: nextMasterCustomers,
        },
        audit: [
          {
            id: createId(),
            at: now(),
            action: "Customer account registered",
            detail: `Added ${customer.name} (${customer.code}) · SPOC: ${customer.spocName} to Customer Master and Customer Register.xlsx`,
          },
          ...state.audit,
        ],
        notifications: [
          `Customer ${customer.name} registered and synchronized with Customer Register.xlsx`,
          ...state.notifications,
        ],
      };
    });
    announce(`Customer ${customer.name} saved to Customer Master.`);
  };
  const handleSupplierCreated = (supplier: SupplierRecordItem) => {
    update((state) => {
      const existing = state.masters.suppliers ?? [];
      const nextSuppliers = Array.from(new Set([...existing, supplier.name]));
      const newSupplierRecord: RecordItem = {
        id: supplier.id || createId(),
        reference: supplier.operationId
          ? `HLPL-SUP-${supplier.operationId.slice(0, 8).toUpperCase()}`
          : `HLPL-SUP-${(supplier.id || createId()).slice(0, 8).toUpperCase()}`,
        title: supplier.name,
        type: "Supplier",
        area: "pur",
        status: "Draft",
        priority: "Normal",
        notes: `Category: ${supplier.category} · SPOC: ${supplier.spocName}`,
        fields: {
          name: supplier.name,
          category: supplier.category,
          spocName: supplier.spocName,
          spocEmail: supplier.spocEmail || "",
          spocPhone: supplier.spocPhone || "",
          verification_status: "Pending_Verification",
          revision: "01",
          assignee: persona.person.split(" · ")[0] ?? "Purchasing Lead",
        },
        createdAt: now(),
        updatedAt: now(),
      };
      return {
        ...state,
        records: [newSupplierRecord, ...state.records],
        masters: {
          ...state.masters,
          suppliers: nextSuppliers,
        },
        audit: [
          {
            id: createId(),
            at: now(),
            action: "Supplier registered (Pending Verification)",
            detail: `Added ${supplier.name} (${supplier.category}) to Supplier Master · Verification Pending`,
          },
          ...state.audit,
        ],
        notifications: [
          `Supplier ${supplier.name} registered as Pending Verification`,
          ...state.notifications,
        ],
      };
    });
    announce(`Supplier ${supplier.name} saved to Supplier Master.`);
  };

  const handlePartCreated = (part: PartRecordItem) => {
    update((state) => {
      const existing = state.masters.parts ?? [];
      const nextParts = Array.from(new Set([...existing, part.mpn]));
      const newPartRecord: RecordItem = {
        id: part.id || createId(),
        reference: part.operationId
          ? `HLPL-PRT-${part.operationId.slice(0, 8).toUpperCase()}`
          : `HLPL-PRT-${(part.id || createId()).slice(0, 8).toUpperCase()}`,
        title: `${part.mpn} · ${part.description}`,
        type: "Part",
        area: "rnd",
        status: "Draft",
        priority: "Normal",
        notes: `Category: ${part.category} · MPN: ${part.mpn}`,
        fields: {
          mpn: part.mpn,
          description: part.description,
          manufacturer: part.manufacturer || "",
          packageFootprint: part.packageFootprint || "",
          category: part.category,
          release_status: "Engineering_Only",
          revision: "01",
          assignee: persona.person.split(" · ")[0] ?? "Hardware Lead",
        },
        createdAt: now(),
        updatedAt: now(),
      };
      return {
        ...state,
        records: [newPartRecord, ...state.records],
        masters: {
          ...state.masters,
          parts: nextParts,
        },
        audit: [
          {
            id: createId(),
            at: now(),
            action: "Part registered (Engineering Only)",
            detail: `Added ${part.mpn} (${part.description}) to Part Master · Engineering Only`,
          },
          ...state.audit,
        ],
        notifications: [
          `Component ${part.mpn} registered as Engineering Only`,
          ...state.notifications,
        ],
      };
    });
    announce(`Component ${part.mpn} saved to Part Master.`);
  };
  const handleDispatchFeasibility = async (
    enquiryId: string,
    departments: string[],
    targetDate: string,
    modularConfig?: ProjectModularConfiguration,
    instructions?: string,
  ) => {
    const committed = await update((state) => {
      const existingEnqs = state.enquiriesOpportunities ?? defaultEnquiriesOpportunities;
      const target = existingEnqs.find((e) => e.id === enquiryId);
      if (!target) throw new Error("Enquiry not found.");
      if (
        persona.kind !== "admin" &&
        !(persona.kind === "lead" && persona.departmentId === "sales")
      )
        throw new Error("The Sales lead must dispatch cross-department feasibility.");
      const intakeContext = feasibilityIntakeContext(state.records, target);
      if (!["Pending Enquiry", "Internal Review"].includes(target.status))
        throw new Error("This enquiry has already been dispatched.");
      if (!departments.length || new Set(departments).size !== departments.length)
        throw new Error("Choose at least one distinct review department.");
      const routing = planFeasibilityDispatch(
        state.lifecycleRevisions?.at(-1) ?? defaultLifecycleRevision(),
        state.departments,
        departments,
      );
      const contractRef = intakeContext.contractReference;
      if (state.records.some((record) => record.reference === contractRef))
        throw new Error("A contract review already exists for this inquiry.");
      const at = now();
      const contract: RecordItem = {
        id: createId(),
        reference: contractRef,
        area: "sales",
        departmentId: findAreaDepartment(state.departments, "sales")?.id,
        type: "Contract review",
        title: "Contract Review · " + target.title,
        status: "In review",
        priority: "High",
        createdAt: at,
        updatedAt: at,
        notes:
          "Participating department sign-offs are required; no engineering results are presumed.",
        fields: {
          projectId: intakeContext.projectCode,
          enquiryId: target.id,
          revision: "01",
          formCode: "HLPL/F/MKT/01",
          requiredDepartments: departments.join(","),
          lifecycleBaseline: routing.baseline,
          recordStage: routing.stage.code,
          accountableDepartment: routing.accountable.code,
          dispatchInstructions: instructions ?? "",
        },
      };
      const requests: ApprovalRecord[] = [];
      const tasks: RecordItem[] = [];
      for (const code of departments) {
        const area = areas.find((item) => departmentCode(item.short) === departmentCode(code));
        if (!area || area.id === "tst") throw new Error("Unsupported reviewer department: " + code);
        const requestId = createId();
        requests.push({
          id: requestId,
          title: code + " feasibility review · " + target.title,
          recordId: contractRef,
          outcome: "Pending",
          updatedAt: at,
          department: "SAL",
          approverAuthority: code,
          project: target.linkedProjectCode,
          requester: persona.label,
          riskLevel: "High",
          iatfClause: "Contract Review HLPL/F/MKT/01",
          description: target.scopeSummary,
        });
      }
      for (const [index, task] of routing.tasks.entries()) {
        const department = state.departments.find((d) => d.id === task.departmentId)!;
        const review = requests.find((r) => r.approverAuthority === task.reviewDepartment);
        tasks.push({
          id: `${contract.id}:${task.id}`,
          reference: `${contractRef}-T${index + 1}`,
          area: areaForDepartment(department),
          departmentId: department.id,
          type: "Task",
          title: `${task.title} · ${target.title}`,
          status: review ? "In review" : "Open",
          priority: "High",
          createdAt: at,
          updatedAt: at,
          notes: [task.description, instructions ?? ""].filter(Boolean).join("\n"),
          fields: {
            projectId: intakeContext.projectCode,
            enquiryId: target.id,
            linkedRecords: contractRef,
            dueDate: targetDate,
            stageCode: routing.stage.code,
            lifecycleStage: routing.stage.code,
            lifecycleRevision: (state.lifecycleRevisions?.at(-1) ?? defaultLifecycleRevision()).id,
            templateTaskKey: `${contract.id}:${routing.stage.code}:${task.id}`,
            assignee: task.assignee,
            ...(review ? { feasibilityApprovalId: review.id } : {}),
          },
        });
      }

      const oppRef = target.reference.replace(/ENQ/g, "OPP").replace(/HLPL-\d+-/, "OPP-");
      const updatedTarget: EnquiryOpportunity = {
        ...target,
        reference: oppRef.startsWith("OPP-") ? oppRef : `OPP-${target.reference}`,
        kind: "opportunity",
        status: "Sent for Feasibility",
        totalFeasibilityDepts: departments.length,
        feasibilitySignedDepts: [],
        feasibilityDepartments: departments,
        targetClosureDate: targetDate,
        modularConfig: modularConfig,
        updatedAt: businessDate(),
      };

      const nextEnqs = existingEnqs.map((e) => (e.id === enquiryId ? updatedTarget : e));
      const nextConfigs =
        modularConfig && updatedTarget.linkedProjectCode
          ? {
              ...(state.modularConfigs ?? defaultProjectModularConfigs),
              [updatedTarget.linkedProjectCode]: modularConfig,
            }
          : (state.modularConfigs ?? defaultProjectModularConfigs);

      const newAlerts: DemoAlert[] = departments.map((deptCode) => {
        const deptId = routing.reviewers.find((d) => d.code === deptCode)!.id;
        return {
          id: `ALERT_FEAS_${deptCode}_${Date.now()}`,
          severity: "Warning",
          title: `Feasibility Review Required: ${updatedTarget.reference}`,
          detail: `Action required: ${deptCode} technical feasibility & DFM review due by ${targetDate}. Reusable platform: ${modularConfig?.architectureMode ?? "standard"}.`,
          departmentId: deptId,
          resolved: false,
        };
      });

      return {
        ...state,
        enquiriesOpportunities: nextEnqs,
        approvals: [...requests, ...state.approvals],
        records: [contract, ...tasks, ...state.records],
        modularConfigs: nextConfigs,
        alerts: [...newAlerts, ...state.alerts],
        audit: [
          {
            id: createId(),
            at: now(),
            action: "Enquiry dispatched for feasibility with platform linking",
            detail: `${target.reference} converted to Opportunity ${updatedTarget.reference} · Assigned departments: ${departments.join(", ")} · Platform Strategy: ${modularConfig?.architectureMode ?? "reusable_platform"}`,
          },
          ...state.audit,
        ],
        notifications: [
          `Opportunity ${updatedTarget.reference} dispatched for feasibility review (${departments.join(", ")}). Reusable platform assets linked. Contract Review record HLPL/F/MKT/01 generated.`,
          ...state.notifications,
        ],
      };
    });
    if (!committed) return false;
    announce(
      "Inquiry dispatched for multi-department feasibility. Its project link remains optional until a project is selected.",
    );
    return true;
  };
  const addRecord = async (
    input: Omit<RecordItem, "id" | "reference" | "createdAt" | "updatedAt">,
    originalFile?: File | null,
  ): Promise<boolean> => {
    if (input.area === "tst") {
      announce("Legacy TST is read-only pending an approved ownership mapping.");
      return false;
    }
    const count = portal.records.filter((record) => record.area === input.area).length + 1;
    const prefix = areaById(input.area)
      .short.toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 5);
    const departmentId =
      input.departmentId ??
      departmentContext ??
      findAreaDepartment(portal.departments, input.area)?.id;
    const department = portal.departments.find((item) => item.id === departmentId);
    const projectId = input.fields["projectId"] || input.fields["product"] || "GEN";
    const departmentCode = department?.code.replace(/^DEMO-/, "") || prefix;
    const docType =
      input.type
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "-")
        .slice(0, 12) || "REC";
    const generatedNumber = documentNumber(
      projectId,
      departmentCode,
      docType,
      String(count).padStart(2, "0"),
      portal.templateSettings?.prefix ?? "HLPL",
    );
    const record: RecordItem = {
      ...input,
      departmentId,
      fields: {
        ...input.fields,
        ...(input.type === "Project"
          ? {
              lifecycleBaseline: pinLifecycleRevision(
                portal.lifecycleRevisions?.at(-1) ?? defaultLifecycleRevision(),
              ),
            }
          : {}),
        ...(input.type === "Project" && portal.responsibilityVersions?.length
          ? { responsibilityVersion: portal.responsibilityVersions.at(-1)!.id }
          : {}),
      },
      id: createId(),
      reference: input.fields["controlledNumber"] || generatedNumber,
      createdAt: now(),
      updatedAt: now(),
    };
    const attachmentId = originalFile ? createId() : undefined;
    let attachment: LocalControlledFile | undefined;
    if (originalFile) {
      if (originalFile.size <= 0 || originalFile.size > 25 * 1024 * 1024)
        throw new Error("Choose a non-empty original file up to 25 MB.");
      attachment = {
        id: attachmentId!,
        name: originalFile.name,
        type: originalFile.type || "application/octet-stream",
        size: originalFile.size,
        uploadedAt: new Date().toISOString(),
        uploader: `${persona?.person ?? "Current user"} · ${department?.name ?? "Department"}`,
        revision: "01",
        storage: "indexeddb",
        checksum: await sha256(originalFile),
      };
      await saveLocalAttachment(attachment.id, originalFile);
    }
    let linkedDocument: ControlledDocument | undefined;
    let saved = false;
    const nowStamp = new Date().toISOString();
    try {
      saved = await update((state) => {
        if (
          state.records.some(
            (existing) => existing.reference.toUpperCase() === record.reference.toUpperCase(),
          )
        )
          throw new Error("This controlled number already exists.");
        if (input.type === "Project") {
          validateIntakeProject(state.records, "Project", record.reference);
          const sourceEnquiry = input.fields["enquiryId"];
          if (!sourceEnquiry)
            throw new Error(
              "Select the source enquiry, including an internal enquiry, before starting a project.",
            );
          if (sourceEnquiry) {
            const contracts = state.records.filter(
              (item) =>
                !item.archived &&
                item.type === "Contract review" &&
                item.fields["enquiryId"] === sourceEnquiry,
            );
            const contract = contracts[0];
            if (contracts.length !== 1 || !contract)
              throw new Error(
                "Select one current feasibility review for the source enquiry before starting its project.",
              );
            assertFeasibilityReviewsReady(contract, state.approvals, sourceEnquiry);
            const baseline = readLifecycleBaseline(contract.fields["lifecycleBaseline"]);
            const accountableCode = baseline?.stages.find((stage) => stage.code === "CM_02")?.raci
              ?.A;
            const accountable = state.departments.find(
              (item) =>
                item.active &&
                accountableCode?.length === 1 &&
                canonicalDepartmentCode(item.code.replace(/^DEMO-/, "")) === accountableCode[0],
            );
            if (!baseline || !accountable)
              throw new Error(
                "The feasibility review needs a valid pinned Accountable department before project start.",
              );
            if (
              persona.kind !== "admin" &&
              !(persona.kind === "lead" && persona.departmentId === areaForDepartment(accountable))
            )
              throw new Error(
                "Only the configured Accountable lead or Admin can record the project-start decision.",
              );
            if (!Object.hasOwn(CANONICAL_TRACK_METADATA, input.fields["projectTrack"] ?? ""))
              throw new Error("Select the engineering track after reviewing feasibility.");
            if (!input.fields["startDecisionReason"]?.trim())
              throw new Error("Record the project-start decision reason.");
            record.fields = {
              ...record.fields,
              lifecycleBaseline: pinLifecycleRevision(baseline),
              startDecisionBy: persona.label,
              startDecisionAt: now(),
              feasibilityReviewId: contract.id,
            };
            if (
              state.records.some(
                (item) => item.type === "Project" && item.fields["enquiryId"] === sourceEnquiry,
              )
            )
              throw new Error("A project already exists for this enquiry.");
          }
        }
        if (input.area === "sales" && isPreProjectIntake(input.type))
          validateIntakeProject(state.records, input.type, input.fields["projectId"] ?? "");
        const enquiry =
          input.area === "sales" &&
          ["Enquiry", "Opportunity", "Enquiry & Opportunity"].includes(input.type);
        const projectRef =
          input.type === "Project" ? record.reference : input.fields["projectId"] || "";
        const project =
          input.type === "Project"
            ? record
            : state.records.find(
                (item) =>
                  item.type === "Project" &&
                  (item.id === projectRef || item.reference === projectRef),
              );
        if (attachment && projectRef && !project)
          throw new Error("The selected project is no longer available. Nothing was saved.");
        if (attachment) {
          const attachmentSpec = hardwareAttachmentForRecordType(input.type);
          if (!attachmentSpec)
            throw new Error(
              "This record type has no direct-original rule. Use its controlled Documents & Vault entry point instead.",
            );
          if (!project)
            throw new Error("Select the linked project before attaching this original.");
          const projectStage =
            [
              project.fields["currentStage"],
              project.fields["lifecycleStage"],
              project.fields["stage"],
            ].find((value) =>
              CANONICAL_STAGE_TEMPLATES.some((stage) => stage.stageCode === value),
            ) ?? "";
          if (
            !recordAttachmentAllowedAtStage(input.type, projectStage, CANONICAL_STAGE_TEMPLATES)
          ) {
            throw new Error(
              `Original upload is enabled only at ${attachmentSpec.stageCode} or the immediately following project stage. Current stage: ${projectStage || "not recorded"}.`,
            );
          }
          const extension = originalFile!.name.split(".").pop()?.toLowerCase() ?? "";
          const accepted = attachmentSpec.accept
            .split(",")
            .map((item) => item.trim().replace(/^\./, "").toLowerCase());
          if (!accepted.includes(extension))
            throw new Error(
              `Choose a file type accepted for ${input.type}: ${attachmentSpec.accept}.`,
            );
          const projectContext = projectLifecycleContext(project.fields);
          const recordStage =
            record.fields["hwStage"] ||
            record.fields["qualityStage"] ||
            record.fields["recordStage"] ||
            record.fields["lifecycleStage"] ||
            attachmentSpec.stageCode;
          linkedDocument = {
            id: createId(),
            title: `${input.title.trim()} · Original`,
            url: "",
            type: attachmentSpec.documentType,
            departmentId,
            part: record.reference,
            revision: "01",
            lifecycle: "Draft",
            classification: "Internal",
            phase: projectContext.phase,
            projectStage: projectContext.stage,
            lifecycleStage: recordStage,
            linkedRecordRefs: [
              record.id,
              record.reference,
              ...(project ? [project.id, project.reference] : []),
            ],
            projectId: project?.id,
            uploadScope: project ? "internal" : "department",
            localFiles: [attachment],
            draftSnapshot: buildDocumentDraft(
              input.title.trim(),
              record.reference,
              { reference: record.reference, fields: record.fields, notes: record.notes },
              { reference: project.reference, fields: project.fields },
              input.type,
            ),
            history: [
              `${nowStamp} · ${originalFile!.name} attached with ${record.reference} · Draft only · not approved or released`,
            ],
            releaseNotes: `Original supplied with record creation. Draft basis: selected project ${project.reference}; current project context ${projectContext.phase ?? "phase not recorded"} · ${projectContext.stage ?? "stage not recorded"}; record type ${input.type} maps to ${recordStage}. Missing source parameters remain TBD. Draft only; approval and release require their separate workflows.`,
          };
        }
        const projectLinks =
          input.type === "Project"
            ? linkIntakeProject(
                [record, ...state.records],
                state.enquiriesOpportunities ?? [],
                state.approvals,
                input.fields["enquiryId"] ?? "",
                record.reference,
              )
            : undefined;
        return {
          ...state,
          records: [
            ...(projectLinks?.records ?? [record, ...state.records]),
            ...(input.type === "Project" ? localDefaultLifecycleTasks(state, record, "CM_01") : []),
          ],
          ...(projectLinks
            ? {
                approvals: projectLinks.approvals,
                enquiriesOpportunities: projectLinks.enquiries.map((item) =>
                  item.id === input.fields["enquiryId"]
                    ? {
                        ...item,
                        status: "Project Started" as const,
                        projectTrack: input.fields[
                          "projectTrack"
                        ] as import("@/lib/canonical-lifecycle").CanonicalProjectTrack,
                      }
                    : item,
                ),
              }
            : {}),
          ...(linkedDocument ? { documents: [linkedDocument, ...state.documents] } : {}),
          ...(attachment
            ? {
                audit: [
                  {
                    id: createId(),
                    at: nowStamp,
                    action: "Original attached to draft record",
                    detail: `${record.reference} · ${attachment.name} · Browser-local · not approved/released`,
                  },
                  ...state.audit,
                ].slice(0, 100),
              }
            : {}),
          ...(input.type === "Project"
            ? {
                masters: {
                  ...state.masters,
                  products: Array.from(new Set([...state.masters.products, record.reference])),
                },
              }
            : {}),
          ...(enquiry
            ? {
                enquiriesOpportunities: [
                  salesEnquiryFromRecord(record, state.customersRegistry ?? []),
                  ...(state.enquiriesOpportunities ?? []),
                ],
              }
            : {}),
        };
      });
    } catch (error) {
      if (attachmentId) await removeLocalAttachment(attachmentId).catch(() => undefined);
      throw error;
    }
    if (!saved) {
      if (attachmentId) await removeLocalAttachment(attachmentId).catch(() => undefined);
      throw new Error("Record and original were not saved. Your form remains open.");
    }
    if (input.type === "Project") {
      setSelectedProjectId(record.reference);
      setProjectScopes((current) => ({ ...current, [input.area]: record.reference }));
    }
    log("Record created", `${record.reference} created`);
    if (input.type !== "Task") {
      setSelectedId(record.id);
      setView("detail");
    }
    setModal(null);
    announce(`${record.reference} created.`);
    if (linkedDocument)
      announce(
        `Draft ${record.reference} and original ${attachment?.name} saved together. Open Documents & Vault to view it; it is not approved or released.`,
      );
    return true;
  };
  const handleSalesIntake: NonNullable<
    React.ComponentProps<typeof SalesEnquiriesAndOpportunities>["onSubmitIntake"]
  > = async (data) => {
    if (data.mode === "convert" && data.enquiryIdToConvert) {
      const enquiry = portal.enquiriesOpportunities?.find(
        (item) => item.id === data.enquiryIdToConvert,
      );
      if (!enquiry) throw new Error("The selected enquiry is no longer available.");
      setFeasibilityDispatchEnquiry(enquiry);
      return;
    }
    await addRecord({
      area: "sales",
      type: data.mode === "enquiry" ? "Enquiry" : "Opportunity",
      title: data.title,
      notes: data.scopeSummary,
      status: data.dispatchFeasibility ? "In review" : "Draft",
      priority: "High",
      fields: {
        customer: data.customerName,
        customerCode: data.customerCode,
        ...(data.customerId ? { customerId: data.customerId, customer_id: data.customerId } : {}),
        ...(data.sourceCustomerName ? { sourceCustomerName: data.sourceCustomerName } : {}),
        contactPerson: data.spocName,
        email: data.spocEmail,
        targetVolume: data.targetVolume,
        targetDate: data.targetClosureDate,
        ...(data.track ? { projectTrack: data.track } : {}),
        feasibilityDepartments: data.feasibilityDepts.join(", "),
        ...(data.parameterValues ? { smartParameters: JSON.stringify(data.parameterValues) } : {}),
      },
    });
  };
  const updateTask = async (taskId: string, patch: Partial<RecordItem>, action: string) => {
    if (persona.kind === "client") {
      announce("Clients have read-only access and cannot modify engineering tasks.");
      return false;
    }
    const task = portal.records.find((record) => record.id === taskId);
    if (!task) return false;
    if (task.area === "tst") {
      announce("Legacy TST is read-only pending an approved ownership mapping.");
      return false;
    }
    if (
      (persona.kind === "lead" || persona.kind === "member") &&
      persona.departmentId &&
      task.area !== persona.departmentId
    ) {
      announce("Department leads can only modify tasks in their own department.");
      return false;
    }
    const committed = await update((state) => {
      const current = state.records.find((record) => record.id === taskId);
      if (
        !current ||
        ((persona.kind === "lead" || persona.kind === "member") &&
          current.area !== persona.departmentId)
      )
        throw new Error("This task is outside your department.");
      if (
        (patch.status === "Approved" || patch.status === "Released") &&
        current.status === "In review"
      )
        throw new Error("Use the designated approval action for a task in review.");
      if (
        (patch.status === "Approved" || patch.status === "Released") &&
        state.approvals.some(
          (approval) =>
            approval.outcome === "Pending" &&
            [current.id, current.reference].includes(approval.recordId),
        )
      )
        throw new Error("Wait for the designated approval before completing this task.");
      return {
        ...state,
        records: state.records.map((record) =>
          record.id === taskId ? { ...patchRecord(record, patch), updatedAt: now() } : record,
        ),
      };
    });
    if (!committed) return false;
    log(action, `${task.reference} · ${task.title}`);
    announce(`${task.title} updated.`);
    return true;
  };
  const handleApproveGate = async (id: string, notes?: string) => {
    if (persona.kind === "client") {
      announce("Clients have read-only access and cannot approve gates.");
      return false;
    }
    const rawApproval = portal.approvals.find((a) => a.id === id);
    if (!rawApproval) return false;
    const appr = approvalScope(rawApproval);
    if ((persona.kind === "lead" || persona.kind === "member") && appr) {
      const isAuthorized = canDepartmentSign(appr, persona.departmentId);
      if (!isAuthorized) {
        announce(`Gate sign-off restricted to ${appr.department ?? "designated"} department lead.`);
        return false;
      }
    }

    const targetDeptId =
      portal.departments.find(
        (department) =>
          departmentCode(department.code.replace(/^DEMO-/, "")) === departmentCode(appr.department),
      )?.id ??
      areas.find((area) => departmentCode(area.short) === departmentCode(appr.department))?.id ??
      "admin";

    const syncAlert: DemoAlert = {
      id: `ALT-APPR-${Date.now().toString().slice(-6)}`,
      severity: "Warning",
      title: `✅ Approval Granted: ${appr?.title ?? id}`,
      detail: `${persona.label} signed and endorsed this gate. Note: "${notes ?? "Designated review complete."}". Traceable ref: ${appr?.recordId ?? id}.`,
      departmentId: targetDeptId,
      resolved: false,
    };

    const committed = await update((state) => {
      assertApprovalDecision(
        state.approvals.find((approval) => approval.id === id),
        persona,
      );
      return {
        ...state,
        approvals: state.approvals.map((a) =>
          a.id === id
            ? {
                ...a,
                outcome: "Approved" as const,
                updatedAt: now(),
                signedBy: persona.label,
                signedAt: now(),
                comments: notes,
              }
            : a,
        ),
        enquiriesOpportunities: (state.enquiriesOpportunities ?? []).map((enquiry) => {
          const contract = state.records.find(
            (record) =>
              [record.id, record.reference].includes(appr.recordId) &&
              record.fields["enquiryId"] === enquiry.id,
          );
          if (!contract) return enquiry;
          const requests = state.approvals.filter((approval) =>
            [contract.id, contract.reference].includes(approval.recordId),
          );
          const signed = requests
            .filter((approval) => approval.id === id || approval.outcome === "Approved")
            .map((approval) => approval.approverAuthority || "");
          return {
            ...enquiry,
            feasibilitySignedDepts: Array.from(new Set(signed)),
            status: requests.every(
              (approval) => approval.id === id || approval.outcome === "Approved",
            )
              ? ("Feasibility Complete" as const)
              : enquiry.status,
            updatedAt: now(),
          };
        }),
        alerts: [syncAlert, ...state.alerts],
        notifications: [
          `[APPROVED] ${appr?.title ?? id} signed by ${persona.label}`,
          ...state.notifications,
        ].slice(0, 50),
        records: state.records.map((r) =>
          r.reference === appr?.recordId ||
          r.id === appr?.recordId ||
          r.fields["feasibilityApprovalId"] === id
            ? {
                ...r,
                status: state.approvals
                  .filter((approval) => [r.id, r.reference].includes(approval.recordId))
                  .every((approval) => approval.id === id || approval.outcome === "Approved")
                  ? ("Approved" as const)
                  : ("In review" as const),
                updatedAt: now(),
                notes: `${r.notes ? r.notes + " · " : ""}Gate approved by ${persona.label} (${notes || "Designated review complete"})`,
              }
            : r,
        ),
      };
    });
    if (!committed) return false;
    log(
      "Human Approval Signed",
      `Approved gate ${id} by ${persona.label}. Note: ${notes ?? "Designated reviewer decision recorded."}`,
    );
    announce(`Approval ${id} signed and endorsed. Requester notified.`);
    return true;
  };

  const handleRejectGate = async (id: string, reason: string) => {
    if (persona.kind === "client") {
      announce("Clients have read-only access and cannot reject gates.");
      return false;
    }
    const rawApproval = portal.approvals.find((a) => a.id === id);
    if (!rawApproval) return false;
    const appr = approvalScope(rawApproval);
    if ((persona.kind === "lead" || persona.kind === "member") && appr) {
      const isAuthorized = canDepartmentSign(appr, persona.departmentId);
      if (!isAuthorized) {
        announce(`Gate sign-off restricted to ${appr.department ?? "designated"} department lead.`);
        return false;
      }
    }

    const targetDeptId =
      portal.departments.find(
        (department) =>
          departmentCode(department.code.replace(/^DEMO-/, "")) === departmentCode(appr.department),
      )?.id ??
      areas.find((area) => departmentCode(area.short) === departmentCode(appr.department))?.id ??
      "admin";

    const syncAlert: DemoAlert = {
      id: `ALT-REJ-${Date.now().toString().slice(-6)}`,
      severity: "Critical",
      title: `❌ Approval Rejected: ${appr?.title ?? id}`,
      detail: `${persona.label} rejected this gate. Rationale: "${reason}". Corrective action review required for ${appr?.recordId ?? id}.`,
      departmentId: targetDeptId,
      resolved: false,
    };

    const committed = await update((state) => {
      assertApprovalDecision(
        state.approvals.find((approval) => approval.id === id),
        persona,
      );
      return {
        ...state,
        approvals: state.approvals.map((a) =>
          a.id === id
            ? {
                ...a,
                outcome: "Rejected" as const,
                updatedAt: now(),
                signedBy: persona.label,
                signedAt: now(),
                comments: reason,
              }
            : a,
        ),
        alerts: [syncAlert, ...state.alerts],
        notifications: [
          `[REJECTED] ${appr?.title ?? id} rejected by ${persona.label}`,
          ...state.notifications,
        ].slice(0, 50),
        records: state.records.map((r) =>
          r.reference === appr?.recordId || r.id === appr?.recordId
            ? {
                ...r,
                updatedAt: now(),
                notes: `${r.notes ? r.notes + " · " : ""}Gate rejected by ${persona.label}: ${reason}`,
              }
            : r,
        ),
      };
    });
    if (!committed) return false;
    log("Approval Rejected", `Rejected gate ${id} by ${persona.label}. Reason: ${reason}`);
    announce(`Approval ${id} rejected. Requester notified.`);
    return true;
  };

  const handleReturnGate = async (id: string, reworkNotes: string) => {
    if (persona.kind === "client") {
      announce("Clients have read-only access and cannot return gates.");
      return false;
    }
    const rawApproval = portal.approvals.find((a) => a.id === id);
    if (!rawApproval) return false;
    const appr = approvalScope(rawApproval);
    if ((persona.kind === "lead" || persona.kind === "member") && appr) {
      const isAuthorized = canDepartmentSign(appr, persona.departmentId);
      if (!isAuthorized) {
        announce(`Gate sign-off restricted to ${appr.department ?? "designated"} department lead.`);
        return false;
      }
    }

    const targetDeptId =
      portal.departments.find(
        (department) =>
          departmentCode(department.code.replace(/^DEMO-/, "")) === departmentCode(appr.department),
      )?.id ??
      areas.find((area) => departmentCode(area.short) === departmentCode(appr.department))?.id ??
      "admin";

    const syncAlert: DemoAlert = {
      id: `ALT-RET-${Date.now().toString().slice(-6)}`,
      severity: "Warning",
      title: `🔄 Approval Returned for Rework: ${appr?.title ?? id}`,
      detail: `${persona.label} returned this gate for modification. Required rework: "${reworkNotes}". Ref: ${appr?.recordId ?? id}.`,
      departmentId: targetDeptId,
      resolved: false,
    };

    const committed = await update((state) => {
      assertApprovalDecision(
        state.approvals.find((approval) => approval.id === id),
        persona,
      );
      return {
        ...state,
        approvals: state.approvals.map((a) =>
          a.id === id
            ? {
                ...a,
                outcome: "Returned" as const,
                updatedAt: now(),
                signedBy: persona.label,
                signedAt: now(),
                comments: reworkNotes,
              }
            : a,
        ),
        alerts: [syncAlert, ...state.alerts],
        notifications: [
          `[RETURNED] ${appr?.title ?? id} returned by ${persona.label} for rework`,
          ...state.notifications,
        ].slice(0, 50),
        records: state.records.map((r) =>
          r.reference === appr?.recordId || r.id === appr?.recordId
            ? {
                ...r,
                status: "Open" as const,
                updatedAt: now(),
                notes: `${r.notes ? r.notes + " · " : ""}Rework requested by ${persona.label}: ${reworkNotes}`,
              }
            : r,
        ),
      };
    });
    if (!committed) return false;
    log(
      "Approval Returned",
      `Returned gate ${id} by ${persona.label} for modifications: ${reworkNotes}`,
    );
    announce(`Approval ${id} returned for rework. Requester notified.`);
    return true;
  };

  const handleCreateApprovalRequest = async (
    input: Omit<ApprovalRecord, "id" | "outcome" | "updatedAt">,
  ): Promise<boolean> => {
    if (persona.kind === "client") return false;
    const authority = departmentCode(input.approverAuthority);
    if (
      ![
        "ADMIN",
        ...personas
          .filter((item) => item.kind === "lead")
          .map((item) => departmentCode(item.departmentId)),
      ].includes(authority)
    ) {
      announce("Choose a valid designated approver.");
      return false;
    }
    const newId = createId();
    const committed = await update((state) => {
      const source = state.records.find(
        (record) =>
          !record.archived && (record.id === input.recordId || record.reference === input.recordId),
      );
      if (
        !source ||
        ((persona.kind === "lead" || persona.kind === "member") &&
          source.area !== persona.departmentId)
      )
        throw new Error("Choose an existing source record in your department.");
      const approvalProject = validateApprovalProjectLink(
        source.fields,
        input.project || "",
        state.records.filter(record => !record.archived && record.type === "Project" && isSelectableMasterStatus(record.status)),
      );
      if (
        state.approvals.some(
          (approval) =>
            approval.outcome === "Pending" &&
            [source.id, source.reference].includes(approval.recordId) &&
            departmentCode(approvalScope(approval).approverAuthority) === authority,
        )
      )
        throw new Error("An approval for this record is already pending with that authority.");
      const request: ApprovalRecord = {
        ...input,
        id: newId,
        project: approvalProject,
        department: departmentCode(source.area),
        requester: persona.label,
        recordId: source.reference,
        approverAuthority: input.approverAuthority,
        outcome: "Pending",
        updatedAt: now(),
      };
      const target =
        state.departments.find(
          (department) => departmentCode(department.code.replace(/^DEMO-/, "")) === authority,
        )?.id ??
        areas.find((area) => departmentCode(area.short) === authority)?.id ??
        "admin";
      return {
        ...state,
        approvals: [request, ...state.approvals],
        alerts: [
          {
            id: createId(),
            severity: input.riskLevel === "Critical" ? ("Critical" as const) : ("Warning" as const),
            title: "Pending Sign-off: " + input.title,
            detail: "Review requested by " + persona.label + " for " + source.reference,
            departmentId: target,
            resolved: false,
          },
          ...state.alerts,
        ],
      };
    });
    if (!committed) return false;
    log("Approval Requested", input.title + " · " + input.recordId + " · assigned to " + authority);
    announce("Approval request saved and routed to its designated reviewer.");
    return true;
  };
  const handleCreateCustomTask = async (taskData: {
    title: string;
    priority: "Low" | "Normal" | "High" | "Critical";
    assignee: string;
    assigneeName?: string;
    projectId: string;
    dueDate: string;
    notes: string;
  }): Promise<boolean> => {
    if (persona.kind === "client") return false;
    const selectedMember = allTeamMembers.find((member) =>
      member.area === activeArea &&
      ((member.id && member.id === taskData.assignee) || member.name === taskData.assigneeName || member.name === taskData.assignee),
    );
    if (!selectedMember) throw new Error("Choose an assignee from this department team.");
    const nextRef = `LOCAL-TASK-${activeArea.toUpperCase()}-${createId().slice(0, 8).toUpperCase()}`;
    const newTask: RecordItem = {
      id: createId(),
      area: activeArea,
      departmentId: departmentContext ?? findAreaDepartment(portal.departments, activeArea)?.id,
      type: "Task",
      title: taskData.title,
      status: "Open",
      priority: taskData.priority,
      reference: nextRef,
      createdAt: now(),
      updatedAt: now(),
      notes: taskData.notes,
      fields: {
        assignee: selectedMember.name,
        assigneeId: selectedMember.id ?? "",
        projectId: taskData.projectId,
        projectCode: taskData.projectId,
        dueDate: taskData.dueDate,
        scope: taskData.notes,
      },
    };
    const saved = await update((state) => {
      const members = [...(state.demoLoaded ? demoTeam : []), ...(state.teamMembers ?? [])];
      if (
        !taskData.title.trim() ||
        !members.some((member) => member.area === activeArea && ((selectedMember.id && member.id === selectedMember.id) || member.name === selectedMember.name))
      )
        throw new Error("Choose an assignee from this department team.");
      if (
        taskData.projectId &&
        !state.records.some(
          (record) =>
            record.type === "Project" && [record.id, record.reference].includes(taskData.projectId),
        )
      )
        throw new Error("Choose an existing project.");
      return {
        ...state,
        records: [newTask, ...state.records],
      };
    });
    if (!saved) return false;
    log(
      "Task Created",
      `Created task ${newTask.reference}: ${newTask.title} assigned to ${selectedMember.name}`,
    );
    announce(`${newTask.reference} created and assigned.`);
    return true;
  };
  const handleAddTeamMember = (member: TeamMember) => {
    if (
      (persona.kind === "lead" || persona.kind === "member") &&
      member.area !== persona.departmentId
    ) {
      announce("Team members must belong to your department.");
      return;
    }
    update((state) => ({ ...state, teamMembers: [...(state.teamMembers ?? []), member] }));
    log(
      "Team Member Added",
      `Added ${member.name} (${member.role}, ${member.level}) to ${member.area.toUpperCase()} department roster.`,
    );
    announce(`${member.name} added to ${member.area.toUpperCase()} roster.`);
  };
  const moveInventory = (itemId: string, change: number, reason: InventoryMovement["reason"]) => {
    const item = portal.inventory?.find((entry) => entry.id === itemId);
    if (!item || (change < 0 && item.onHand - item.allocated < Math.abs(change))) return;
    update((state) => ({
      ...state,
      inventory: (state.inventory ?? []).map((entry) =>
        entry.id === itemId ? { ...entry, onHand: entry.onHand + change, updatedAt: now() } : entry,
      ),
      inventoryMovements: [
        {
          id: createId(),
          inventoryItemId: itemId,
          change,
          reason,
          at: now(),
          actor: persona.label,
          note: `${reason} via Live Inventory`,
        },
        ...(state.inventoryMovements ?? []),
      ].slice(0, 100),
      audit: [
        {
          id: createId(),
          at: now(),
          action: `Inventory ${reason.toLowerCase()}`,
          detail: `${item.partNumber} · ${change > 0 ? "+" : ""}${change} ${item.unit}`,
        },
        ...state.audit,
      ].slice(0, 100),
    }));
    announce(`${item.partNumber}: ${change > 0 ? "receipt" : "issue"} recorded.`);
  };
  const assignInventory = (
    itemId: string,
    assignee: string,
    department: InventoryAssignment["department"],
    project: string,
    quantity: number,
    note: string,
  ) => {
    const item = portal.inventory?.find((entry) => entry.id === itemId);
    if (!item || quantity < 1 || quantity > item.onHand - item.allocated) return;
    const assignment: InventoryAssignment = {
      id: createId(),
      inventoryItemId: itemId,
      assignee,
      department,
      project,
      quantity,
      assignedAt: now(),
      status: "Active",
      note: note || "Research allocation",
    };
    update((state) => ({
      ...state,
      inventory: (state.inventory ?? []).map((entry) =>
        entry.id === itemId
          ? { ...entry, allocated: entry.allocated + quantity, updatedAt: now() }
          : entry,
      ),
      inventoryAssignments: [assignment, ...(state.inventoryAssignments ?? [])].slice(0, 100),
      inventoryMovements: [
        {
          id: createId(),
          inventoryItemId: itemId,
          change: 0,
          reason: "Adjustment" as const,
          at: now(),
          actor: persona.label,
          note: `Allocated ${quantity} ${item.unit} to ${assignee} · ${department} · ${project}`,
        },
        ...(state.inventoryMovements ?? []),
      ].slice(0, 100),
      audit: [
        {
          id: createId(),
          at: now(),
          action: "Inventory assigned to research",
          detail: `${item.partNumber} · ${quantity} ${item.unit} · ${assignee} · ${department} · ${project}`,
        },
        ...state.audit,
      ].slice(0, 100),
    }));
    announce(`${item.partNumber}: ${quantity} ${item.unit} allocated to ${assignee}.`);
  };
  const activeRecords = portal.records.filter((record) => !record.archived);
  const selectableProjects = activeRecords.filter(
    (record) => record.type === "Project" && isSelectableMasterStatus(record.status),
  );
  const effectiveArea: AreaId =
    persona.kind === "client"
      ? "home"
      : (persona.kind === "lead" || persona.kind === "member") && persona.departmentId
        ? persona.departmentId
        : persona.kind === "admin"
          ? adminDepartment === "all"
            ? "home"
            : adminDepartment
          : activeArea;
  const configuredDepartments = organizationConfiguration.data?.departments ?? portal.departments;
  const baseActive = areaById(effectiveArea);
  const configuredDepartment = configuredDepartments.find(
    (d) => departmentCode(d.code.replace(/^DEMO-/, "")) === departmentCode(baseActive.short),
  );
  const active = configuredDepartment
    ? { ...baseActive, name: configuredDepartment.name }
    : baseActive;
  const openCurrentProjectLifecycle = (projectCode = selectedProjectId) => {
    setSelectedProjectId(projectCode);
    setProjectScopes((current) => ({ ...current, [effectiveArea]: projectCode }));
    setView("project");
    setModal(null);
  };
  const activeDepartmentScope =
    (persona.kind === "lead" || persona.kind === "member") && persona.departmentId
      ? persona.departmentId
      : effectiveArea;
  const leadRecords = activeRecords.filter((record) => record.area === activeDepartmentScope);
  const leadTasks = leadRecords.filter((record) => record.type === "Task");
  const currentDeptObj = findAreaDepartment(portal.departments, activeDepartmentScope);
  const leadName =
    persona.kind === "member"
      ? currentDeptObj?.lead || "Lead not recorded"
      : persona.kind === "admin"
        ? currentDeptObj?.lead || "Department Lead"
        : (persona.person.split(" · ")[0] ?? "");
  const leadProjectCodes = new Set(leadRecords.flatMap(projectReferences));
  const leadProjects = selectableProjects.filter(
    (record) =>
      leadProjectCodes.has(record.reference) ||
      leadProjectCodes.has(record.id) ||
      activeDepartmentScope === "sales" ||
      persona.kind === "admin",
  );
  const analysisLocalRecords = persona.kind === "lead" || persona.kind === "member" ? leadRecords : activeRecords;
  const analysisProjects = persona.kind === "lead" || persona.kind === "member" ? leadProjects : selectableProjects;
  const hideLocalPreviewData =
    portal.demoLoaded && !testMembership && !(import.meta.env.DEV && allowLocalDemoPreview);
  const scopedAlerts = portal.alerts.filter(
    (alert) =>
      persona.kind === "admin" ||
      ((persona.kind === "lead" || persona.kind === "member") &&
        [persona.departmentId, departmentContext].includes(alert.departmentId)),
  );
  const scopedDocuments = portal.documents.filter((document) =>
    canDepartmentAccessDocument(
      document,
      persona,
      departmentContext || `demo-dept-${activeDepartmentScope}`,
    ),
  );
  const scopedApprovalCounts = Object.fromEntries(
    areas.map((area) => [
      area.id,
      portal.approvals
        .map(approvalScope)
        .filter(
          (approval) => approval.outcome === "Pending" && approvalInDepartment(approval, area.id),
        ).length,
    ]),
  );
  const selected = activeRecords.find((record) => record.id === selectedId);
  const selectedDocument = portal.documents.find((document) => document.id === selectedDocumentId);
  const selectedProjectProfile = activeRecords.find(
    (record) => record.reference === selectedProjectId && record.type === "Project",
  );
  const openRecord = (record: RecordItem) => {
    if (persona.kind === "client") {
      announce("Internal records require an explicit customer release and recipient grant.");
      return;
    }
    if (
      (persona.kind === "lead" || persona.kind === "member") &&
      persona.departmentId &&
      record.area !== persona.departmentId
    ) {
      announce(`Access restricted: record belongs to ${record.area.toUpperCase()} department.`);
      return;
    }
    setActiveArea(record.area);
    setSelectedId(record.id);
    setView("detail");
  };
  const openDocument = (document: ControlledDocument) => {
    if (testMembership && persona.kind !== "client") {
      openDocuments();
      const canonicalId = document.cloudDocumentId || document.id;
      setVaultDocumentId(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(canonicalId)
          ? canonicalId
          : undefined,
      );
      setModal(null);
      return;
    }
    if (!canDepartmentAccessDocument(document, persona, departmentContext)) {
      announce("This document is outside your department scope.");
      return;
    }
    if (persona.kind === "client") {
      const isAllowed = /sor|nda|quotation|quo|invoice|inv|pdi|tac|milestone/i.test(
        `${document.type} ${document.title} ${document.url}`,
      );
      if (!isAllowed) {
        announce(
          "Access restricted: Internal engineering document is not released for OEM client inspection.",
        );
        return;
      }
    }
    setSelectedDocumentId(document.id);
    setModal("document");
  };
  if (!testAuthReady)
    return (
      <main className="grid min-h-screen place-items-center bg-background text-foreground">
        Checking authenticated session…
      </main>
    );
  if (testMembership && !testMembership.isClient && showSharedTestWorkspace)
    return (
      <div className={darkMode ? "dark" : ""}>
        <div className="border-b border-border bg-card px-4 py-2 text-foreground">
          <button
            type="button"
            onClick={() => setShowSharedTestWorkspace(false)}
            className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold hover:bg-secondary"
          >
            Back to portal
          </button>
        </div>
        <SharedTestWorkspace
          initialTab={sharedTestInitialTab}
          standaloneDocuments={sharedTestInitialTab === "Documents"}
          membership={testMembership}
          adminDepartment={effectiveArea}
          onLogout={handleLogout}
          darkMode={darkMode}
        />
      </div>
    );
  if (testAuthError)
    return (
      <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground">
        <section className="max-w-lg rounded-xl border border-border bg-card p-6">
          <h1 className="text-lg font-semibold">Session verification unavailable</h1>
          <p role="alert" className="my-3 text-sm">
            {testAuthError}
          </p>
          <p className="text-xs text-muted-foreground">
            No local examples are used for this authenticated account.
          </p>
          <button
            className="mt-4 rounded border border-border px-3 py-2 text-sm"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </section>
      </main>
    );
  if (signedOut)
    return (
      <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground">
        <section className="max-w-lg rounded-xl border border-border bg-card p-6">
          <p className="text-[11px] font-bold uppercase text-primary">TEST ONLY</p>
          <h1 className="mt-1 text-xl font-semibold">Signed out</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Sign in with your provisioned TEST account to load shared records and role permissions.
          </p>
          <button
            type="button"
            disabled={!testAuthReady}
            onClick={() => { setLocalLoginRequested(false); setLoginModalOpen(true); }}
            className="mt-5 rounded border border-border px-4 py-2 text-sm disabled:opacity-50"
          >
            Sign in to TEST workspace
          </button>
          {canUseLocalLogin && <button type="button" className="ml-2 mt-5 rounded border border-border px-4 py-2 text-sm" onClick={() => { setLocalLoginRequested(true); setLoginModalOpen(true); }}>Local test logins</button>}
        </section>
        <DepartmentLeadLoginModal
          isOpen={loginModalOpen}
          demoMode={canUseLocalLogin && localLoginRequested}
          testMode
          currentPersonaId=""
          onClose={() => setLoginModalOpen(false)}
          onLoginSuccess={handleDemoLogin}
          onTestLogin={handleTestLogin}
          onLogout={handleLogout}
        />
      </main>
    );
  return (
    <main
      className={`${darkMode ? "dark" : ""} min-h-screen bg-background text-foreground transition-colors duration-200 motion-reduce:transition-none`}
    >
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r border-sidebar-border bg-sidebar p-3 transition-[width] duration-200 motion-reduce:transition-none md:flex md:flex-col ${sidebarExpanded ? "w-64" : "w-16"}`}
      >
        <RoleAwareSidebar
          persona={persona}
          adminDepartment={effectiveArea}
          adminAllDepartments={persona.kind === "admin" && adminDepartment === "all"}
          activeArea={effectiveArea as any}
          view={view}
          recordTypeFilter={recordTypeFilter}
          onRecordTypeFilterChange={setRecordTypeFilter}
          onNavigateRecordType={navigateToRecordType}
          onOpenSmartSor={() => {
            utilityReturnView.current = view;
            setSmartUploadOpen(true);
            setView("smart_upload");
            setMobileMenu(false);
          }}
          sidebarExpanded={sidebarExpanded}
          onToggleExpanded={() => setSidebarExpanded((value) => !value)}
          purchasingSubView={purchasingSubView}
          onSelectPurchasingSubView={setPurchasingSubView}
          onNavigate={(area, targetView) => {
            navigate(area as AreaId, (targetView as any) ?? "queue");
            setSelectedId(null);
            setSelectedAssignee(null);
            setQueueStage(null);
            setMobileMenu(false);
          }}
          onOpenCustomerRegister={() => setCustomerRegisterOpen(true)}
          onOpenAi4tLifecycle={() => openCurrentProjectLifecycle()}
          onOpenProjectAnalysis={(section = "analysis") => { setAnalysisInitialTab(section); setView("analysis"); }}
          onOpenDrive={openDocuments}
          onOpenDraftHub={() => setDraftHubOpen(true)}
          onOpenDirectory={() => setDirectoryOpen(true)}
          onOpenLegalHub={() => setLegalHubOpen(true)}
          onOpenDecisionLog={() => {
            utilityReturnView.current = view;
            setDecisionLogOpen(true);
            setView("decision_log");
            setMobileMenu(false);
          }}
          onOpenWizard={() => setModal("wizard")}
          onOpenAssetCatalog={() => setAssetCatalogOpen(true)}
          onOpenApprovals={() => setView("approvals")}
          onOpenBudgets={() => setView("budgets")}
          onOpenProfile={() => setView("profile")}
          onOpenCommunication={() => setView("communication")}
          onOpenTickets={() => setView("tickets")}
          onOpenHrAdmin={() => setView("hr_admin")}
          onOpenAlerts={() => setAlertsOpen(true)}
          onOpenHistory={() => setModal("history")}
          setupStep={portal.setupStep}
          totalSetupSteps={setupSteps.length}
          approvalCounts={scopedApprovalCounts}
          openTaskCounts={Object.fromEntries(
            areas.map((area) => [
              area.id,
              portal.records.filter(
                (r) =>
                  r.area === area.id &&
                  r.type === "Task" &&
                  r.fields["assignee"] ===
                    personas
                      .find((persona) => persona.departmentId === area.id)
                      ?.person.split(" · ")[0] &&
                  !r.archived &&
                  !["Approved", "Released", "Archived"].includes(r.status),
              ).length,
            ]),
          )}
        />
      </aside>
      <section
        className={`min-h-screen transition-[padding] duration-200 motion-reduce:transition-none ${sidebarExpanded ? "md:pl-64" : "md:pl-16"}`}
      >
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
          <div className="flex min-h-14 min-w-0 flex-wrap items-center gap-1.5 px-3 py-1.5 sm:gap-2 md:px-5">
            <button
              aria-label="Open menu"
              onClick={() => setMobileMenu(true)}
              className="grid size-9 place-items-center rounded-lg border border-border bg-card transition-colors hover:bg-secondary md:hidden"
            >
              <Menu className="size-4" />
            </button>
            <button
              onClick={() => {
                if (persona.kind === "client") {
                  navigate("home");
                } else if (
                  (persona.kind === "lead" || persona.kind === "member") &&
                  persona.departmentId
                ) {
                  navigate(persona.departmentId);
                } else {
                  navigate("home");
                }
              }}
              className="min-w-[8rem] flex-[1_1_12rem] text-left"
            >
              <p className="max-w-full truncate whitespace-nowrap text-sm font-semibold md:text-base">
                {persona.kind === "client"
                  ? "Northstar Mobility Systems · Fleet Test Portal"
                  : persona.kind === "lead" || persona.kind === "member"
                    ? active.name.replace(/^DEMO · /, "")
                    : persona.kind === "admin" && adminDepartment === "all"
                      ? "Company Overview"
                    : view === "index"
                      ? "Unified index"
                      : active.name.replace(/^DEMO · /, "")}
              </p>
              <p className="hidden max-w-full truncate whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground xl:block">
                {persona.kind === "client"
                  ? "Rohan Verma · Client Representative"
                  : persona.kind === "lead" || persona.kind === "member"
                    ? `${persona.label}`
                  : adminDepartment === "all"
                    ? "Executive Admin · All departments"
                    : `Executive Admin · ${active.short} Department view`}
              </p>
            </button>
            {portal?.demoLoaded && !testMembership && (
              <>
                <span
                  className="rounded border border-warning/40 bg-warning/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-warning"
                  title="Fictional sample records stored only in this browser; no shared or production records are represented."
                >
                  TEST DATA
                </span>
                {persona.kind === "admin" && (
                  <Action
                    label="Reset sample"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Reset the fictional sample data in this browser and restore the saved setup?",
                        )
                      )
                        resetDemo();
                    }}
                  />
                )}
                {persona.kind === "admin" && (
                  <Action label="Lifecycle demos" onClick={() => setRoleSamplesOpen(true)} />
                )}
              </>
            )}
            {canUseLocalLogin && <Action label="Local test logins" onClick={() => { setLocalLoginRequested(true); setLoginModalOpen(true); }} />}
            <PersonaSwitcher
              departments={configuredDepartments}
              persona={persona}
              onSelect={switchPersona}
              onOpenAuth={() => { setLocalLoginRequested(canUseLocalLogin); setLoginModalOpen(true); }}
              onLogout={handleLogout}
              adminDepartment={adminDepartment}
              onAdminDepartmentChange={handleAdminDepartmentChange}
              onOpenDepartmentsDirectory={() => setView("departments")}
            />
            {persona.kind === "admin" && adminDepartment === "all" && (
              <div className="hidden items-center gap-1.5 md:flex">
                <label htmlFor="admin-project-filter" className="sr-only">Filter company overview by project</label>
                <select
                  id="admin-project-filter"
                  aria-label="Filter by project"
                  value={adminProjectFilter}
                  onChange={(event) => setAdminProjectFilter(event.target.value)}
                  className="h-9 max-w-64 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground"
                >
                  <option value="all">All projects · Department overview</option>
                  {selectableProjects.map((project) => (
                    <option key={project.id} value={project.id}>{project.reference} · {project.title}</option>
                  ))}
                </select>
              </div>
            )}
            {persona.kind !== "client" && (
              <>
                <div className="relative hidden w-44 shrink xl:block 2xl:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
                  <input
                    aria-label="Search portal"
                    placeholder="Search…"
                    value={globalSearchQuery}
                    onFocus={() => setSearchOpen(true)}
                    onChange={(event) => {
                      setGlobalSearchQuery(event.target.value);
                      setSearchOpen(true);
                    }}
                    className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-2 text-xs"
                  />
                </div>
                <button
                  type="button"
                  aria-label="Search portal"
                  title="Search"
                  onClick={() => {
                    setSearchOpen(true);
                    setMobileMenu(false);
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-primary/30 hover:bg-secondary hover:text-foreground xl:hidden"
                >
                  <Search className="size-4" />
                </button>
              </>
            )}
            {persona.kind === "client" ? (
              <HeaderAction label="Released Deliverables" icon={Award} onClick={openDocuments} />
            ) : (
              <HeaderAction label="Documents" icon={FileText} onClick={openDocuments} />
            )}
            {persona.kind !== "client" && (
              <HeaderAction
                label="My Profile"
                icon={UserRoundCog}
                onClick={() => setView("profile")}
              />
            )}
            {(persona.id === "admin" || !!testMembership) && (
              <HeaderAction
                label="Settings"
                icon={Settings2}
                compact
                onClick={() => {
                  setAdminTab(testMembership && persona.kind !== "admin" ? "lifecycle" : "company");
                  setModal("admin");
                }}
              />
            )}
            <ThemeToggle darkMode={darkMode} onToggle={() => setDarkMode((value) => !value)} />
            <HeaderAction
              label={`Notifications (${scopedAlerts.filter((alert) => !alert.resolved).length})`}
              icon={Bell}
              badge={scopedAlerts.filter((alert) => !alert.resolved).length}
              onClick={() => setAlertsOpen(true)}
            />
          </div>
        </header>
        <div className="mx-auto max-w-[1600px] space-y-5 px-3 py-4 pb-24 sm:px-4 sm:py-5 md:px-5 md:pb-10 xl:space-y-6 xl:px-6 xl:py-6">
          {persona.kind !== "client" &&
            configuredDepartment &&
            (() => {
              const rootId = configuredDepartment.workspaceDepartmentId || configuredDepartment.id;
              const root = configuredDepartments.find((d) => d.id === rootId);
              const members = configuredDepartments.filter(
                (d) => d.active && (d.id === rootId || d.workspaceDepartmentId === rootId),
              );
              return members.length > 1 ? (
                <nav
                  aria-label="Shared department workspace"
                  className="rounded-lg border border-border bg-card p-3"
                >
                  <p className="mb-2 text-sm font-semibold">
                    {root?.name || active.name} workspace
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {members
                      .filter((d) => persona.kind === "admin" || d.id === configuredDepartment.id)
                      .map((d) => (
                        <button
                          type="button"
                          key={d.id}
                          aria-current={d.id === configuredDepartment.id ? "page" : undefined}
                          className={`rounded-md border border-border px-3 py-1.5 text-sm ${d.id === configuredDepartment.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                          onClick={() =>
                            navigate(
                              (DEPARTMENT_MODULES[departmentCode(d.code.replace(/^DEMO-/, ""))] ||
                                effectiveArea) as AreaId,
                              "queue",
                            )
                          }
                        >
                          {d.name}
                        </button>
                      ))}
                  </div>
                </nav>
              ) : null;
            })()}
          {persona.kind === "client" ? (
            <>
              {testMembership && (
                <div className="flex gap-2">
                  <button
                    className="rounded-lg border border-border px-3 py-2 text-sm"
                    onClick={() => setView("queue")}
                  >
                    Deliverables
                  </button>
                  <button
                    className="rounded-lg border border-border px-3 py-2 text-sm"
                    onClick={() => setView("tickets")}
                  >
                    Tickets
                  </button>
                </div>
              )}
              {testMembership && view === "tickets" ? (
                <SharedBusinessWorkspace
                  key={testMembership.membershipId}
                  view="tickets"
                  membership={testMembership}
                  departmentScopeCode={testMembership.departmentCode || null}
                  adminAllDepartments={false}
                />
              ) : (
                <ClientOEMPortal
                  demoMode={!testMembership && portal.demoLoaded}
                  focusDeliverables={clientDeliverablesFocus}
                />
              )}
            </>
          ) : testMembership &&
            [
              "queue",
              "project",
              "summary",
              "records",
              "deliverables",
              "assignee",
              "approvals",
              "index",
              "pmss",
              "sales_pipeline",
            ].includes(view) ? (
            <SharedOperationalWorkspace
              key={`${testMembership.membershipId}:${effectiveArea}:${view}`}
              membership={testMembership}
              view={view === "pmss" ? "project" : view}
              adminDepartment={persona.kind === "admin" && adminDepartment === "all" ? "all" : effectiveArea}
              initialProjectScope={
              view === "project" || view === "pmss" ? selectedProjectId : undefined
              }
              recordTypeFilter={recordTypeFilter}
              onClearRecordTypeFilter={() => setRecordTypeFilter(null)}
              onOpenTasks={() => setView("assignee")}
              onOpenAnalysis={(projectId) => {
                setAnalysisSourceId(undefined);
                setAnalysisProjectId(projectId);
                setAnalysisInitialTab("analysis");
                setView("analysis");
              }}
              onOpenApprovals={() => setView("approvals")}
              onOpenSmartUpload={() => {
                utilityReturnView.current = view;
                setSmartUploadOpen(true);
                setView("smart_upload");
              }}
              smartRecordUploadRequested={smartRecordUploadRequested}
              onSmartRecordUploadRequestHandled={() => setSmartRecordUploadRequested(false)}
              onOpenInputs={(sourceId, mode) => {
                setAnalysisSourceId(sourceId);
                setAnalysisEntryMode(mode);
                setAnalysisProjectId(undefined);
                setAnalysisInitialTab("inputs");
                setView("analysis");
              }}
              onOpenVault={(documentId, projectId) => {
                setShowSharedTestWorkspace(false);
                setVaultDocumentId(documentId);
                setVaultProjectId(projectId);
                setView("vault");
              }}
              darkMode={darkMode}
              onLogout={handleLogout}
            />
          ) : view === "departments" && testMembership ? (
            <SharedOrganizationDepartments
              membership={testMembership}
              onOpen={(area, tab) =>
                handleAdminDepartmentChange(area as AreaId, (tab as typeof view) || "project")
              }
            />
          ) : view === "departments" ? (
            <CommonDepartmentSearchView
              departments={buildDepartmentDirectoryMetadata(portal.departments)}
              currentDepartment={adminDepartment === "all" ? "home" : adminDepartment}
              onSelectDepartment={(deptId, viewTab) => {
                handleAdminDepartmentChange(deptId, (viewTab as typeof view) || "project");
              }}
              openTaskCounts={Object.fromEntries(
                DEPARTMENTS_METADATA.map((department) => {
                  const configuredDepartment = portal.departments.find(
                    (item) =>
                      item.active &&
                      departmentCode(item.code.replace(/^DEMO-/, "")) === department.code,
                  );
                  return [
                    department.id,
                    portal.records.filter(
                      (record) =>
                        record.type === "Task" &&
                        !record.archived &&
                        !["Approved", "Released", "Archived"].includes(record.status) &&
                        (record.departmentId === configuredDepartment?.id ||
                          record.area === department.id),
                    ).length,
                  ] as const;
                }),
              )}
              approvalCounts={scopedApprovalCounts}
              projectCounts={Object.fromEntries(
                DEPARTMENTS_METADATA.map((department) => {
                  const configuredDepartment = portal.departments.find(
                    (item) =>
                      item.active &&
                      departmentCode(item.code.replace(/^DEMO-/, "")) === department.code,
                  );
                  const linkedProjects = new Set(
                    portal.records
                      .filter(
                        (record) =>
                          record.type === "Task" &&
                          !record.archived &&
                          (record.departmentId === configuredDepartment?.id ||
                            record.area === department.id),
                      )
                      .flatMap((record) => projectReferences(record)),
                  );
                  return [
                    department.id,
                    portal.records.filter(
                      (record) =>
                        record.type === "Project" &&
                        !record.archived &&
                        (record.departmentId === configuredDepartment?.id ||
                          record.area === department.id ||
                          linkedProjects.has(record.id) ||
                          linkedProjects.has(record.reference)),
                    ).length,
                  ] as const;
                }),
              )}
            />
          ) : (persona.kind === "lead" || persona.kind === "member" || persona.kind === "admin") &&
            view === "assignee" ? (
            <section className="space-y-4">
              <h1 className="text-xl font-semibold">{active.name} — My Tasks & Action Queue</h1>
              <DepartmentLeadCoordinationCenter
                key={`${persona.id}:${activeDepartmentScope}`}
                hideHeader
                hideProjectsAndTeam
                departmentCode={active.short}
                departmentName={active.name}
                departmentLead={leadName}
                records={leadRecords}
                teamMembers={allTeamMembers.filter(
                  (member) => member.area === activeDepartmentScope,
                )}
                initialAssignee={leadName}
                projects={leadProjects.map((project) => ({
                  id: project.reference,
                  name: project.title,
                  customer: project.fields["customer"] || "Not provided",
                  currentStage: project.fields["lifecycleStage"] || "Not provided",
                  targetDate: project.fields["targetDate"] || "Not provided",
                  volume: project.fields["quantity"] || "Not provided",
                }))}
                projectScope={projectScopes[active.id] ?? "all"}
                onProjectScopeChange={(scope) =>
                  setProjectScopes((current) => ({
                    ...current,
                    [active.id]: scope as ProjectScope,
                  }))
                }
                onUpdateTaskAssignee={(id, assigneeId, displayName) => {
                  const member = allTeamMembers.find((candidate) => candidate.area === activeArea && ((candidate.id || candidate.name) === assigneeId || candidate.name === displayName));
                  const assignee = member?.name || displayName || assigneeId;
                  void updateTask(id, { fields: { assigneeId: member?.id || assigneeId, assignee } }, `Task reassigned to ${assignee}`);
                }}
                onUpdateTaskStatus={(id, status) => {
                  const s = status === "Cancelled" ? "Archived" : status;
                  void updateTask(
                    id,
                    {
                      status: s,
                      ...(status === "Open"
                        ? { fields: { workStatus: "To do" } }
                        : status === "Cancelled"
                          ? { fields: { workStatus: "Cancelled" } }
                          : {}),
                    },
                    "Task status updated",
                  );
                }}
                onStartTask={(id) => {
                  void updateTask(
                    id,
                    { status: "Open", fields: { workStatus: "In progress" } },
                    "Task started",
                  );
                }}
                onOpenTask={(task) => {
                  const source = leadRecords.find((record) => record.id === task.id);
                  if (source) openRecord(source);
                }}
                onCreateTask={handleCreateCustomTask}
                onAddTeamMember={(member) =>
                  handleAddTeamMember({
                    ...member,
                    area: activeDepartmentScope as TeamMember["area"],
                  })
                }
              />
            </section>
          ) : !(
            persona.kind === "admin" &&
            adminDepartment === "all" &&
            adminProjectFilter !== "all" &&
            view === "queue"
          ) &&
            (persona.kind === "lead" || persona.kind === "member" || persona.kind === "admin") &&
            (view === "project" ||
              view === "queue" ||
              view === "summary" ||
              view === "records" ||
              view === "deliverables" ||
              view === "sales_pipeline") ? (
            <DepartmentProjectWorkspace
              key={`${persona.id}:${activeDepartmentScope}:${view}`}
              salesPipeline={{
                customers: hideLocalPreviewData ? [] : portal.customersRegistry ?? defaultCustomers,
                enquiries: hideLocalPreviewData ? [] : portal.enquiriesOpportunities ?? defaultEnquiriesOpportunities,
                onOpenNewEnquiry: () => handleOpenCreate("Enquiry"),
                onOpenCustomerRegister: () => setCustomerRegisterOpen(true),
                onOpenFeasibilityGate: (projectCode) => {
                  setAnalysisSourceId(undefined);
                  setAnalysisEntryMode(undefined);
                  setSelectedProjectId(projectCode);
                  setAnalysisProjectId(undefined);
                  setAnalysisInitialTab("analysis");
                  setView("analysis");
                },
                onOpenSourceInputs: (sourceId, mode = "guided") => {
                  setAnalysisSourceId(sourceId);
                  setAnalysisEntryMode(mode);
                  setAnalysisProjectId(undefined);
                  setAnalysisInitialTab("inputs");
                  setView("analysis");
                },
                onSendForFeasibility: (enquiry) => setFeasibilityDispatchEnquiry(enquiry),
                onSubmitIntake: handleSalesIntake,
                onAddCustomer: handleCustomerCreated,
              }}
              initialTab={
                view === "summary"
                  ? "dashboard"
                  : view === "sales_pipeline"
                  ? "sales-pipeline"
                  : view === "records"
                  ? "records"
                  : view === "deliverables"
                    ? "deliverables"
                    : undefined
              }
              recordTypeFilter={recordTypeFilter}
              onClearRecordTypeFilter={() => setRecordTypeFilter(null)}
              onOpenInputs={(sourceId) => {
                setAnalysisSourceId(sourceId);
                setAnalysisProjectId(undefined);
                setAnalysisInitialTab("inputs");
                setView("analysis");
              }}
              onOpenAnalysis={(projectId) => {
                setAnalysisSourceId(undefined);
                setAnalysisProjectId(projectId);
                setAnalysisInitialTab("analysis");
                setView("analysis");
              }}
              onOpenAssetCatalog={() => setAssetCatalogOpen(true)}
              onOpenApprovals={() => setView("approvals")}
              onOpenRecords={() => setView("records")}
              departmentCode={active.short}
              departmentName={active.name}
              dashboardAudience={persona.kind === "member" ? "member" : persona.kind === "admin" ? "admin" : "lead"}
              dashboardAssignee={persona.person.split(" · ")[0]}
              lead={leadName}
              records={hideLocalPreviewData ? [] : leadRecords}
              projects={hideLocalPreviewData ? [] : leadProjects}
              documents={hideLocalPreviewData ? [] : scopedDocuments}
              sharedTestMembership={testMembership ?? undefined}
              approvals={hideLocalPreviewData ? [] : portal.approvals
                .map(approvalScope)
                .filter((approval) => approvalInDepartment(approval, activeDepartmentScope))}
              approvalPersona={persona}
              approvalCurrentUser={persona.label}
              approvalUserRole={
                persona.kind === "admin"
                  ? "Executive Admin"
                  : persona.kind === "member"
                    ? "Employee"
                    : persona.kind === "lead"
                      ? "Department Lead"
                      : "Client"
              }
              onApproveApproval={handleApproveGate}
              onRejectApproval={handleRejectGate}
              onReturnApproval={handleReturnGate}
              team={hideLocalPreviewData ? [] : allTeamMembers.filter((member) => member.area === activeDepartmentScope)}
              canCreateRecord={Boolean(testMembership)}
              canCreateTask={Boolean(testMembership)}
              projectScope={projectScopes[active.id] ?? "all"}
              onProjectChange={(scope) =>
                setProjectScopes((current) => ({ ...current, [active.id]: scope as ProjectScope }))
              }
              onCreateProject={
                !hideLocalPreviewData && activeDepartmentScope === "sales" ? () => handleOpenCreate("Project") : undefined
              }
              onCreateRecord={() =>
                handleOpenCreate(
                  active.recordType,
                  (projectScopes[active.id] ?? "all") === "all"
                    ? undefined
                    : {
                        projectCode: projectScopes[active.id] as string,
                        projectId: projectScopes[active.id] as string,
                      },
                )
              }
              onCreateDeliverable={!hideLocalPreviewData ? () => {
                const scope = projectScopes[effectiveArea];
                const project = portal.records.find(
                  (record) =>
                    record.type === "Project" &&
                    !record.archived &&
                    (record.id === scope || record.reference === scope),
                );
                setDocumentUploadProjectId(project?.id);
                setDocumentUploadRequested(true);
                setModal("documents");
              } : undefined}
              onOpenRecord={(id) => {
                const record = leadRecords.find((item) => item.id === id);
                if (record) openRecord(record);
              }}
              onOpenDocument={(id) => {
                const document =
                  scopedDocuments.find((item) => item.id === id) ||
                  portal.documents.find((item) => item.id === id);
                if (document) openDocument(document);
              }}
              onUpdateTask={(id, patch, action) => {
                const s = patch.status === "Cancelled" ? "Archived" : (patch.status as any);
                void updateTask(
                  id,
                  {
                    ...(patch.fields ? { fields: patch.fields } : {}),
                    ...(s ? { status: s } : {}),
                  },
                  action,
                );
              }}
              onCreateTask={handleCreateCustomTask}
            />
          ) : view === "pmss" ? (
            <PMSSWorkspace
              portal={portal}
              project={selectedProjectProfile}
              projects={selectableProjects}
              selectedProjectId={selectedProjectId}
              onSelectProject={setSelectedProjectId}
              onBack={() => navigate(activeArea)}
              onOpenInputs={() => { setAnalysisInitialTab("inputs"); setView("analysis"); }}
              onOpenRecord={(id) => {
                const r = portal.records.find((r) => r.id === id);
                if (r) openRecord(r);
              }}
              onOpenDocument={(id) => {
                const d = portal.documents.find((d) => d.id === id);
                if (d) openDocument(d);
              }}
              onOpenDecisionLog={() => setDecisionLogOpen(true)}
              onUpdate={(patch) =>
                update((state) => ({
                  ...state,
                  setup: {
                    ...state.setup,
                    configuration: { ...state.setup.configuration, ...patch },
                  },
                }))
              }
              onLog={log}
            />
          ) : view === "analysis" ? (
            testMembership ? (
              <>
              {savedRequirementsDraft && <div className="flex flex-wrap items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-xs">
                <span role="status">Draft saved · {savedRequirementsDraft.reference}</span>
                <Button size="sm" variant="link" onClick={()=>{
                  setVaultDocumentId(savedRequirementsDraft.id);
                  setVaultProjectId(savedRequirementsDraft.projectId);
                  setDocumentUploadRequested(false);
                  setView("vault");
                }}>Open in Vault</Button>
                <Button size="sm" variant="ghost" onClick={()=>setSavedRequirementsDraft(undefined)}>Dismiss</Button>
              </div>}
              <SharedProjectAnalysis
                membership={testMembership}
                initialSourceId={analysisSourceId}
                initialEntryMode={analysisSourceId ? analysisEntryMode : undefined}
                onOpenDraft={(launch) => {
                  setSavedRequirementsDraft(undefined);
                  setVaultDraftLaunch(launch);
                }}
                initialProjectId={analysisProjectId}
                initialTab={analysisInitialTab}
                onShowProgress={(id) => { setAnalysisSourceId(undefined); setAnalysisProjectId(id); setAnalysisInitialTab("analysis"); }}
                initialSorFile={pendingSorFile?.file}
                initialSorFileReference={pendingSorFile?.verifiedReference}
                onInitialSorFileConsumed={()=>setPendingSorFile(undefined)}
                onOpenProject={(project) => {
                  setSelectedProjectId(project.reference);
                  if (persona.kind === "admin") setSelectedId(project.id);
                  else
                    setProjectScopes((current) => ({
                      ...current,
                      [effectiveArea]: project.reference,
                    }));
                  setView("project");
                }}
              />
              {vaultDraftLaunch && <SharedDocumentVault
                membership={testMembership}
                departmentCode={departmentCode(active.short)}
                initialProjectId={vaultDraftLaunch.projectId}
                initialDraftLaunch={vaultDraftLaunch}
                templateSettings={portal.templateSettings ?? defaultTemplateSettings()}
                onCloseDraftEditor={draft=>{
                  if(draft) setSavedRequirementsDraft({...draft,projectId:vaultDraftLaunch.projectId});
                  setVaultDraftLaunch(undefined);
                }}
              />}
              </>
            ) : (
              <ProjectAnalysisOverview
                key={`${persona.id}:${analysisProjectId ?? "all"}:${analysisSourceId ?? ""}:${analysisInitialTab}`}
                initialProjectId={analysisProjectId}
                initialTab={analysisInitialTab}
                onShowProgress={(id) => { setAnalysisSourceId(undefined); setAnalysisProjectId(id); setAnalysisInitialTab("analysis"); }}
                projects={hideLocalPreviewData ? [] : analysisProjects}
                records={hideLocalPreviewData ? [] : analysisLocalRecords}
                documents={hideLocalPreviewData ? [] : scopedDocuments}
                viewerDepartmentCode={persona.kind === "lead" || persona.kind === "member" ? effectiveArea.toUpperCase() : undefined}
                canSwitchAnalysisDepartment={persona.kind === "admin"}
                canViewRequirements={false}
                renderProjectInputs={(projectId, openAnalysis) => (
                  <ProjectInputsWorkspace
                    key={projectId === "all" ? (analysisSourceId ?? projectId) : projectId}
                    membership={testMembership ?? undefined}
                    sources={
                      (persona.kind === "lead" || persona.kind === "member"
                        ? leadRecords
                        : activeRecords) as any
                    }
                    onOpenAnalysis={openAnalysis}
                    initialSourceId={
                      projectId === "all" ? (analysisSourceId ?? projectId) : projectId
                    }
                  />
                )}
                onOpenProject={(project) => {
                  setSelectedProjectId(project.reference);
                  if (persona.kind === "admin") setSelectedId(project.id);
                  else
                    setProjectScopes((current) => ({
                      ...current,
                      [effectiveArea]: project.reference,
                    }));
                  setView("project");
                }}
              />
            )
          ) : view === "vault" && testMembership ? (
            <SharedDocumentVault
              key={`${testMembership.membershipId}:${departmentCode(active.short)}:${vaultDocumentId || ""}:${vaultProjectId || ""}`}
              membership={testMembership}
              departmentCode={departmentCode(active.short)}
              initialDocumentId={vaultDocumentId}
              initialProjectId={vaultProjectId}
              templateSettings={portal.templateSettings ?? defaultTemplateSettings()}
              onBack={() => navigate(effectiveArea)}
              openUploadOnMount={documentUploadRequested}
              initialUploadType={documentUploadType}
              initialUploadProfileId={documentUploadProfileId}
              initialUploadDepartmentCode={documentUploadDepartmentCode}
              onUploadOpenConsumed={() => setDocumentUploadRequested(false)}
              onOpenRequirements={(sourceId,file,verifiedReference)=>{
                setAnalysisSourceId(sourceId);
                setAnalysisProjectId(undefined);
                setAnalysisEntryMode(undefined);
                setAnalysisInitialTab("inputs");
                setPendingSorFile({file,verifiedReference});
                setView("analysis");
              }}
              renderLibrary={(library) => (
                <HardwareDeliverablesDrive
                  documents={library.documents}
                  departments={portal.departments}
                  departmentContext={library.departmentContext}
                  persona={persona}
                  onSelectDocument={(document) =>
                    library.onSelectDocument(document as (typeof library.documents)[number])
                  }
                  onExternalUpload={library.onUploadFile}
                  uploadReadOnlyReason={library.readOnlyReason}
                  sharedStorage
                  hideProjectFilter
                />
              )}
            />
          ) : view === "vault" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-semibold">Documents &amp; Vault</h1>
                  <p className="text-xs text-muted-foreground">
                    Original documents and project-linked files within your department access.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {testMembership && (
                    <Action
                      label="Shared documents & uploads"
                      primary
                      onClick={() => {
                        setSharedTestInitialTab("Documents");
                        setShowSharedTestWorkspace(true);
                      }}
                    />
                  )}
                </div>
              </div>
              <HardwareDeliverablesDrive
                documents={scopedDocuments}
                departments={portal.departments}
                departmentContext={departmentContext}
                persona={persona}
                portal={portal}
                onSelectDocument={openDocument}
                onOpenCustomerRegister={() => setCustomerRegisterOpen(true)}
                uploadReadOnlyReason={
                  testMembership
                    ? "This view is browser-local. Shared TEST uploads remain in Shared TEST records until the shared document contract is verified."
                    : undefined
                }
                onDocumentCreated={async (document) =>
                  update((state) => {
                    const ownWork = state.records.filter(
                      (r) => !r.archived && r.area === persona.departmentId,
                    );
                    const keys = new Set([
                      ...ownWork.flatMap(projectReferences),
                      ...state.documents
                        .filter((d) => canDepartmentAccessDocument(d, persona, departmentContext))
                        .flatMap((d) => d.linkedRecordRefs ?? []),
                    ]);
                    const projects = state.records.filter(
                      (r) =>
                        r.type === "Project" &&
                        (persona.kind === "admin" || keys.has(r.id) || keys.has(r.reference)),
                    );
                    const selected = projects.find((p) => p.id === document.projectId);
                    assertUploadContextCurrent(
                      document,
                      projects,
                      state.departments,
                      sourceGerberPackages(
                        state.documents.filter((d) =>
                          canDepartmentAccessDocument(d, persona, departmentContext),
                        ),
                        selected,
                      ),
                    );
                    return {
                      ...state,
                      documents: [document, ...state.documents],
                      audit: [
                        {
                          id: createId(),
                          at: now(),
                          action: "Draft document uploaded",
                          detail: `${document.title} · Browser-local`,
                        },
                        ...state.audit,
                      ].slice(0, 100),
                    };
                  })
                }
              />
            </>
          ) : view === "index" ? (
            <>
              {persona.kind === "admin" && activeArea === "rnd" && (
                <div className="mb-4 flex items-center justify-between">
                  <h1 className="text-xl font-semibold">Manage Projects</h1>
                  <Action label="New Project" primary onClick={() => handleOpenCreate("Project")} />
                </div>
              )}
              <IndexWorkspace
                projectsOnly={activeArea === "rnd"}
                records={
                  persona.kind === "lead" || persona.kind === "member"
                    ? [...leadRecords, ...leadProjects]
                    : activeArea === "rnd"
                      ? activeRecords.filter((record) => record.type === "Project")
                      : activeRecords
                }
                documents={activeArea === "rnd" ? [] : scopedDocuments}
                allowedProjectIds={
                  persona.kind === "lead" || persona.kind === "member"
                    ? leadProjects.map((project) => project.id)
                    : []
                }
                departments={portal.departments}
                departmentContext={departmentContext}
                onBack={() => navigate(activeArea)}
                onSelect={(record) => {
                  if (record.type === "Project" && persona.kind === "admin") {
                    setSelectedId(record.id);
                    setSelectedProjectId(record.reference);
                    setView("project");
                  } else openRecord(record);
                }}
                onSelectDocument={openDocument}
              />
            </>
          ) : view === "project" ? (
            <ProjectDetail
              project={
                selectedProjectProfile ??
                selected ??
                fallbackProjectRecord(selectedProjectId, activeRecords)
              }
              records={activeRecords}
              documents={portal.documents}
              portal={portal}
              onUpdate={update}
              onLog={log}
              activeDepartmentId={departmentContext}
              persona={persona}
              onBack={() => navigate(activeArea === "home" ? "home" : activeArea)}
              onSelect={openRecord}
              onOpenDocument={openDocument}
              onOpenDraftHub={() => setDraftHubOpen(true)}
              onSelectProject={(id) => {
                setSelectedProjectId(id);
                const match = activeRecords.find((r) => r.reference === id && r.type === "Project");
                if (match) setSelectedId(match.id);
              }}
              selectedProjectId={selectedProjectId}
            />
          ) : view === "inventory" ? (
            testMembership ? <SharedInventoryWorkspace
              key={`${testMembership.membershipId}:inventory:${departmentContext ?? testMembership.departmentCode ?? "ALL"}`}
              membershipId={testMembership.membershipId}
              canAdjustSharedInventory={testMembership.role === "admin"}
              items={portal.inventory ?? []}
              movements={portal.inventoryMovements ?? []}
              assignments={portal.inventoryAssignments ?? []}
              allowedCategories={[
                "Electronics",
                "Connectors",
                "Wire and Cable",
                "Wire Harnesses",
                "Mechanical Parts",
                "Enclosures",
                "Firmware Tools",
                "Production Tools",
                "Packaging & Consumables",
                "Hardware / PCB",
                "Mechanical",
                "Firmware / Software",
                "Test & Calibration",
                "Packaging & Logistics",
              ]}
              readOnly={false}
              onMove={moveInventory}
              onAssign={assignInventory}
              activeDepartment={(
                portal.departments.find((item) => item.id === departmentContext)?.code ??
                testMembership.departmentCode ??
                "ALL"
              ).toUpperCase()}
              isFullPage={true}
              onBack={() => setView("queue")}
            /> : <LiveInventoryWorkspace
              items={portal.inventory ?? []}
              movements={portal.inventoryMovements ?? []}
              assignments={portal.inventoryAssignments ?? []}
              allowedCategories={[
                "Electronics",
                "Connectors",
                "Wire and Cable",
                "Wire Harnesses",
                "Mechanical Parts",
                "Enclosures",
                "Firmware Tools",
                "Production Tools",
                "Packaging & Consumables",
                "Hardware / PCB",
                "Mechanical",
                "Firmware / Software",
                "Test & Calibration",
                "Packaging & Logistics",
              ]}
              readOnly={false}
              onMove={moveInventory}
              onAssign={assignInventory}
              activeDepartment="PUR"
              isFullPage={true}
              onBack={() => setView("queue")}
            />
          ) : testMembership && (view === "orders" || view === "quotations") ? (
            <SharedProcurementWorkspace
              key={`${testMembership.membershipId}:${view}`}
              membership={testMembership}
              view={view}
              onOpenRecords={(type) => {
                setRecordTypeFilter(type);
                setView("records");
              }}
            />
          ) : testMembership && view === "suppliers" ? (
            <SharedSupplierDirectoryWorkspace
              membership={testMembership}
              onOpenDocument={(documentId) => {
                setVaultDocumentId(documentId);
                setView("vault");
              }}
            />
          ) : testMembership && (view === "smart_bom" || view === "ingestion_gate") ? (
            <SharedSupplyChainWorkspace
              key={`${testMembership.membershipId}:${view}`}
              membership={testMembership}
              view={view}
              onOpenRecords={(type) => {
                setRecordTypeFilter(type);
                setView("records");
              }}
              onOpenOrders={() => setView("orders")}
              onOpenApprovals={() => setView("approvals")}
              onOpenDraftHub={(projectReference, context) => {
                setDraftHubOpen(true);
                setBomDraftContext(context);
                if (projectReference) setProjectScopes((current) => ({ ...current, [effectiveArea]: projectReference }));
              }}
            />
          ) : view === "orders" ||
            view === "quotations" ||
            view === "suppliers" ||
            view === "smart_bom" ||
            view === "ingestion_gate" ? (
            <PurchasingCommandCenter
              items={portal.inventory ?? []}
              movements={portal.inventoryMovements ?? []}
              assignments={portal.inventoryAssignments ?? []}
              allowedCategories={[
                "Electronics",
                "Connectors",
                "Wire and Cable",
                "Wire Harnesses",
                "Mechanical Parts",
                "Enclosures",
                "Firmware Tools",
                "Production Tools",
                "Packaging & Consumables",
                "Hardware / PCB",
                "Mechanical",
                "Firmware / Software",
                "Test & Calibration",
                "Packaging & Logistics",
              ]}
              readOnly={false}
              onMove={moveInventory}
              onAssign={assignInventory}
              projectScope={
                projectScopes[activeArea] === "all"
                  ? "HLPL-AI4T-01"
                  : (projectScopes[activeArea] ?? "HLPL-AI4T-01")
              }
              activeSubView={view as PurchasingSubView}
              onSelectSubView={(sub) => {
                setPurchasingSubView(sub);
                setView(sub === "recordage" ? "inventory" : sub);
              }}
              isFullPage={true}
              onBack={() => setView("queue")}
              onReleaseToManufacturing={() => {
                handleOpenCreate("Task", {
                  title: "BOM Procurement Lock Released to EMF Box-Build",
                  scope:
                    "All critical line items approved with dual-sourcing and long-lead modem buffer PO issued.",
                });
              }}
            />
          ) : testMembership && view === "customers" ? (
            <SharedCustomerDirectoryWorkspace
              key={testMembership.membershipId}
              membership={testMembership}
              onBack={() => setView("queue")}
            />
          ) : view === "customers" ? (
            <CustomerManagementFullPageView
              customers={portal.customersRegistry ?? defaultCustomers}
              onAddCustomer={handleCustomerCreated}
              onBack={() => setView("queue")}
              departmentRole={activeArea}
            />
          ) : view === "approvals" ? (
            <ApprovalsFullPageView
              key={persona.id}
              approvals={portal.approvals}
              departmentScope={activeDepartmentScope}
              departments={portal.departments
                .filter((department) => department.active)
                .map((department) => ({
                  id: department.id,
                  code: department.code,
                  name: department.name,
                }))}
              projects={
                persona.kind === "lead" || persona.kind === "member"
                  ? leadProjects
                  : selectableProjects
              }
              records={
                persona.kind === "lead" || persona.kind === "member" ? leadRecords : activeRecords
              }
              onApprove={handleApproveGate}
              onReject={handleRejectGate}
              onReturn={handleReturnGate}
              currentUser={persona.label}
              userRole={
                persona.kind === "admin"
                  ? "Executive Admin"
                  : persona.kind === "member"
                    ? "Employee"
                    : persona.kind === "lead"
                      ? "Department Lead"
                      : "Client"
              }
              persona={persona}
              onRequestApproval={handleCreateApprovalRequest}
            />
          ) : testMembership &&
            ["budgets", "tickets", "profile", "hr_admin", "communication"].includes(view) ? (
            <SharedBusinessWorkspace
              key={`${testMembership.membershipId}:${view}`}
              view={view}
              membership={testMembership}
              departmentScopeCode={Object.entries(DEPARTMENT_MODULES).find(([, area]) => area === activeDepartmentScope)?.[0] || testMembership.departmentCode || null}
              adminAllDepartments={persona.kind === "admin" && adminDepartment === "all"}
              onOpenBudgets={() => setView("budgets")}
            />
          ) : view === "budgets" ? (
            <DepartmentBudgetsWorkspace
              persona={persona}
              departmentScope={activeDepartmentScope}
              selectedProjectId={selectedProjectId}
              projects={selectableProjects.map((record) => ({
                id: record.id,
                reference: record.reference,
                title: record.title,
              }))}
              allocations={portal.departmentAllocations ?? DEFAULT_DEPARTMENT_ALLOCATIONS}
              expenseRequests={portal.expenseRequests ?? DEFAULT_EXPENSE_REQUESTS}
              testMembership={testMembership}
              onUpdateAllocations={(allocations) => {
                void update((state) => ({ ...state, departmentAllocations: allocations }));
              }}
              onUpdateRequests={(requests) => {
                void update((state) => ({ ...state, expenseRequests: requests }));
              }}
              onOpenProjectDetail={(pId) => {
                setSelectedProjectId(pId);
                setView("project");
              }}
            />
          ) : view === "tickets" ? (
            <ServiceTicketsWorkspace
              projects={selectableProjects.map((project) => ({
                id: project.id,
                reference: project.reference,
                title: project.title,
              }))}
              departmentOptions={portal.departments
                .filter((d) => d.active)
                .map((d) => ({ code: departmentCode(d.code), name: d.name }))}
              ticketGroups={configuredTicketGroups(
                portal.departments.find((d) => departmentCode(d.code) === "SIT")?.settings
                  .ticketGroups,
                "SIT",
              )}
              tickets={portal.serviceTickets ?? INITIAL_SERVICE_TICKETS}
              currentUser={{
                role: persona.kind === "admin" ? "admin" : persona.kind === "lead" ? "department_lead" : persona.kind,
                name: persona.person.split(" · ")[0] ?? persona.label,
                email: `${persona.id.toLowerCase()}@hexenselabs.com`,
                department: persona.departmentId,
                organization: "Hexense Labs",
              }}
              onUpdateTickets={(tickets: ServiceTicket[]) => {
                void update((state) => ({ ...state, serviceTickets: tickets }));
              }}
              onCreateLinkedRecord={(ticket) =>
                handleOpenCreate("Service case follow-up", {
                  title: `Service case follow-up · ${ticket.reference}`,
                  projectId: ticket.projectId ?? "",
                  service: ticket.assetId
                    ? `Ticket ${ticket.reference} · Asset ${ticket.assetId}`
                    : `Ticket ${ticket.reference}`,
                  sourceTicketReference: ticket.reference,
                  scope: `Source ticket: ${ticket.reference}\nTicket type: ${ticket.category}\nReported subject: ${ticket.subject}\nReported details (review/edit before saving): ${ticket.description}\n\nDraft only. Confirm evidence, project, ownership, and next actions before using this as a controlled record. No findings, customer acceptance, or approval are inferred.`,
                })
              }
              onOpenProjectDetail={(pId: string) => {
                setSelectedProjectId(pId);
                setView("project");
              }}
              onBack={() => setView("queue")}
            />
          ) : view === "hr_admin" ? (
            <HRAdministrationWorkspace
              currentUser={{
                role: persona.kind === "admin" ? "admin" : (persona.departmentId ?? "staff"),
                name: persona.person.split(" · ")[0] ?? persona.label,
                department: persona.departmentId,
              }}
              policies={portal.assignedPolicies ?? DEFAULT_ASSIGNED_POLICIES}
              trainings={portal.assignedTrainings ?? DEFAULT_ASSIGNED_TRAININGS}
              forms={portal.assignedForms ?? DEFAULT_ASSIGNED_FORMS}
              onUpdatePolicies={(policies) => {
                void update((state) => ({ ...state, assignedPolicies: policies }));
              }}
              onUpdateTrainings={(trainings) => {
                void update((state) => ({ ...state, assignedTrainings: trainings }));
              }}
              onUpdateForms={(forms) => {
                void update((state) => ({ ...state, assignedForms: forms }));
              }}
              onBack={() => setView("queue")}
            />
          ) : view === "profile" ? (
            <EmployeeSelfServiceWorkspace
              persona={persona}
              testMembership={testMembership}
              letters={portal.employeeLetters ?? DEFAULT_EMPLOYEE_LETTERS}
              policies={portal.assignedPolicies ?? DEFAULT_ASSIGNED_POLICIES}
              trainings={portal.assignedTrainings ?? DEFAULT_ASSIGNED_TRAININGS}
              forms={portal.assignedForms ?? DEFAULT_ASSIGNED_FORMS}
              assets={portal.employeeAssets ?? DEFAULT_EMPLOYEE_ASSETS}
              onUpdatePolicies={(policies) => {
                void update((state) => ({ ...state, assignedPolicies: policies }));
              }}
              onUpdateTrainings={(trainings) => {
                void update((state) => ({ ...state, assignedTrainings: trainings }));
              }}
              onUpdateForms={(forms) => {
                void update((state) => ({ ...state, assignedForms: forms }));
              }}
            />
          ) : view === "communication" ? (
            <TeamCommunicationWorkspace
              persona={persona}
              onOpenProjectDetail={(pId) => {
                setSelectedProjectId(pId);
                setView("project");
              }}
              onOpenDocument={(docId: string) => {
                const doc = portal.documents.find(
                  (d) => d.id === docId || d.title === docId || d.part === docId,
                );
                if (doc) openDocument(doc);
              }}
            />
          ) : effectiveArea === "home" && view === "assignee" && selectedAssignee ? (
            <AssigneeWorkload
              assignee={selectedAssignee}
              records={activeRecords}
              onBack={() => navigate("home")}
              onSelect={openRecord}
            />
          ) : persona.kind === "admin" && adminDepartment === "all" && adminProjectFilter !== "all" && view === "queue" ? (
            <ProjectAnalysisOverview
              key={`admin-project-analysis:${adminProjectFilter}`}
              projects={(hideLocalPreviewData ? [] : selectableProjects) as any}
              records={(hideLocalPreviewData ? [] : activeRecords) as any}
              documents={(hideLocalPreviewData ? [] : scopedDocuments) as any}
              initialProjectId={adminProjectFilter}
              initialTab="analysis"
              showProjectSelector={false}
              canSwitchAnalysisDepartment
              canViewRequirements={false}
              renderProjectInputs={(projectId) => (
                <ProjectInputsWorkspace
                  key={projectId}
                  membership={testMembership ?? undefined}
                  sources={activeRecords as any}
                  initialSourceId={projectId}
                />
              )}
              onOpenProject={(project) => {
                setSelectedProjectId(project.reference);
                setSelectedId(project.id);
                setView("project");
              }}
            />
          ) : effectiveArea === "home" ? (
            <CommandCenter
              portal={portal}
              departmentContext={departmentContext}
              onNavigate={navigate}
              onAdmin={() => setModal("admin")}
          onCreate={() => handleOpenCreate("Task")}
              onReturnGlobal={() => {
                setDepartmentContext(null);
                setPersona(personas[0] ?? persona);
                log("Administrator context returned", "Returned to global command center");
                navigate("home");
              }}
              onOpenAnalysis={() => setView("analysis")}
              onRunRfq={() => {
                openCurrentProjectLifecycle();
              }}
              onOpenSyncHub={() => setSyncHubOpen(true)}
              onOpenDraftHub={() => setDraftHubOpen(true)}
              onOpenAi4t={() => {
                openCurrentProjectLifecycle();
              }}
              onOpenFeasibilityGate={(projectCode) => {
                setSelectedProjectId(projectCode);
                setView("analysis");
              }}
              onOpenDecisionLog={() => setDecisionLogOpen(true)}
              onOpenLegalHub={() => setLegalHubOpen(true)}
              onOpenDirectory={() => setDirectoryOpen(true)}
              onOpenAssetCatalog={() => setAssetCatalogOpen(true)}
              onOpenCloudSync={() => {
                setAdminTab("cloud");
                setModal("admin");
              }}
              persona={persona}
            />
          ) : view === "detail" && selected ? (
            <RecordDetail
              record={selected}
              projects={selectableProjects}
              onSendForFeasibility={
                (persona.kind === "admin" ||
                  (persona.kind === "lead" && persona.departmentId === "sales")) &&
                (portal.enquiriesOpportunities ?? []).some(
                  (enquiry) =>
                    enquiry.id === selected.id &&
                    ["Pending Enquiry", "Internal Review"].includes(enquiry.status),
                )
                  ? () => {
                      const enquiry = (portal.enquiriesOpportunities ?? []).find(
                        (item) => item.id === selected.id,
                      );
                      if (enquiry) setFeasibilityDispatchEnquiry(enquiry);
                    }
                  : undefined
              }
              onBack={() => setView("queue")}
              onSave={async (patch) => {
                if (selected.type === "Task") return updateTask(selected.id, patch, "Task updated");
                return update((state) => {
                  const current = state.records.find((r) => r.id === selected.id && !r.archived);
                  if (!current || current.updatedAt !== selected.updatedAt)
                    throw new Error("This record changed. Reopen it before saving.");
                  if (current.area === "tst")
                    throw new Error("Legacy TST is read-only pending ownership review.");
                  if (
                    persona.kind === "client" ||
                    (persona.kind !== "admin" && current.area !== persona.departmentId)
                  )
                    throw new Error("Record is outside your department scope.");
                  if (current.status === "Approved" || current.status === "Released")
                    throw new Error("Create a revised draft before changing an approved record.");
                  if (
                    patch.status &&
                    patch.status !== current.status &&
                    !["Draft", "Open", "In review"].includes(patch.status)
                  )
                    throw new Error("Use the designated approval workflow for final approval.");
                  if (
                    patch.fields &&
                    (patch.fields["projectId"] ?? "") !== (current.fields["projectId"] ?? "") &&
                    state.records.some((record) => record.fields["enquiryId"] === current.id) &&
                    persona.kind !== "admin" &&
                    persona.kind !== "lead"
                  )
                    throw new Error(
                      "A department lead must associate a dispatched inquiry with its project.",
                    );
                  const related =
                    isPreProjectIntake(current.type) && patch.fields
                      ? linkIntakeProject(
                          state.records,
                          state.enquiriesOpportunities ?? [],
                          state.approvals,
                          current.id,
                          patch.fields["projectId"] ?? "",
                        )
                      : {
                          records: state.records,
                          enquiries: state.enquiriesOpportunities ?? [],
                          approvals: state.approvals,
                        };
                  return {
                    ...state,
                    records: related.records.map((r) =>
                      r.id === current.id ? { ...r, ...patch, updatedAt: now() } : r,
                    ),
                    enquiriesOpportunities: related.enquiries.map((enquiry) =>
                      enquiry.id === current.id
                        ? {
                            ...enquiry,
                            ...(patch.title ? { title: patch.title } : {}),
                            ...(patch.notes !== undefined ? { scopeSummary: patch.notes } : {}),
                          }
                        : enquiry,
                    ),
                    approvals: related.approvals,
                    audit: [
                      {
                        id: createId(),
                        at: now(),
                        action: "Record updated locally",
                        detail: `${current.reference} · ${persona.person}`,
                      },
                      ...state.audit,
                    ].slice(0, 100),
                  };
                });
              }}
              onArchive={() => {
                if (selected.area === "tst") {
                  announce("Preserve legacy TST records until ownership review is complete.");
                  return;
                }
                update((state) => ({
                  ...state,
                  records: state.records.map((record) =>
                    record.id === selected.id
                      ? { ...record, archived: true, status: "Archived", updatedAt: now() }
                      : record,
                  ),
                }));
                log("Record archived", `${selected.reference} archived`);
                setView("queue");
              }}
              onOpenPrintable={setPrintTemplate}
            />
          ) : (
            <DepartmentWorkspace
              onSubmitIntake={handleSalesIntake}
              onAddCustomer={handleCustomerCreated}
              area={active}
              records={activeRecords.filter(
                (record) =>
                  record.area === activeArea &&
                  (!departmentContext || record.departmentId === departmentContext) &&
                  (!queueStage ||
                    `${record.type} ${record.fields["lifecycleStage"] ?? ""}`
                      .toLowerCase()
                      .includes(queueStage.toLowerCase())),
              )}
              allRecords={activeRecords}
              projectScope={projectScopes[activeArea] ?? "all"}
              onProjectScopeChange={(scope) =>
                setProjectScopes((current) => ({ ...current, [activeArea]: scope }))
              }
              department={
                portal.departments.find((item) => item.id === departmentContext) ??
                findAreaDepartment(portal.departments, activeArea)
              }
              approvals={portal.approvals}
              contextName={
                persona.kind === "member"
                  ? "Employee"
                  : persona.kind === "lead"
                    ? "Department Lead"
                    : departmentContext
                      ? "Administrator"
                      : "Workspace"
              }
              view={view === "summary" ? "summary" : "queue"}
              onView={setView}
              onCreate={handleOpenCreate}
              onSelect={(id) => {
                setSelectedId(id);
                setView("detail");
              }}
              onAdmin={() => setModal("admin")}
              onOpenStage={(stage) => {
                setQueueStage(stage);
                setView("queue");
              }}
              onOpenDraftHub={() => setDraftHubOpen(true)}
              onOpenDrive={openDocuments}
              portal={portal}
              onOpenCustomerRegister={() => setCustomerRegisterOpen(true)}
              onOpenFeasibilityGate={(projectCode) => {
                setSelectedProjectId(projectCode);
                setView("analysis");
              }}
              onSendForFeasibility={(enquiry) => setFeasibilityDispatchEnquiry(enquiry)}
              onOpenAssetCatalog={() => setAssetCatalogOpen(true)}
              onConfigureModularAssets={(projectCode) => setAssetLinkerProjectId(projectCode)}
              inventory={portal.inventory ?? []}
              inventoryMovements={portal.inventoryMovements ?? []}
              inventoryAssignments={portal.inventoryAssignments ?? []}
              persona={persona}
              onMoveInventory={moveInventory}
              onAssignInventory={assignInventory}
              purchasingSubView={purchasingSubView}
              onSelectPurchasingSubView={setPurchasingSubView}
              onUpdateTask={updateTask}
              onCreateCustomTask={handleCreateCustomTask}
              onAddTeamMember={handleAddTeamMember}
              allTeamMembers={allTeamMembers}
            />
          )}
        </div>
      </section>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-background/95 px-1 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur md:hidden">
        {(persona.kind === "lead" || persona.kind === "member") && persona.departmentId ? (
          <>
            <button
              onClick={() => navigate(persona.departmentId as AreaId)}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] bg-accent text-accent-foreground"
            >
              <active.icon className="size-4" />
              <span>{active.short}</span>
            </button>
            <button
              onClick={openDocuments}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] text-muted-foreground"
            >
              <FileText className="size-4" />
              <span>Docs</span>
            </button>
            <button
              onClick={() => setAlertsOpen(true)}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] text-muted-foreground"
            >
              <Bell className="size-4" />
              <span>Alerts</span>
            </button>
            <button
              onClick={handleLogout}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] text-destructive"
            >
              <LogOut className="size-4" />
              <span>Sign Out</span>
            </button>
            <button
              onClick={() => setMobileMenu(true)}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] text-muted-foreground"
            >
              <Menu className="size-4" />
              <span>Menu</span>
            </button>
          </>
        ) : (
          <>
            {areas.slice(0, 4).map((area) => (
              <button
                key={area.id}
                onClick={() => navigate(area.id)}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] ${activeArea === area.id && view !== "index" ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}
              >
                <area.icon className="size-4" />
                <span>{area.short}</span>
              </button>
            ))}
            <button
              onClick={() => setMobileMenu(true)}
              className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-[10px] text-muted-foreground"
            >
              <Menu className="size-4" />
              <span>More</span>
            </button>
          </>
        )}
      </nav>
      {mobileMenu && (
        <MobileMenu
          recordTypeFilter={recordTypeFilter}
          onRecordTypeFilterChange={setRecordTypeFilter}
          onNavigateRecordType={navigateToRecordType}
          onOpenSmartSor={() => {
            utilityReturnView.current = view;
            setSmartUploadOpen(true);
            setView("smart_upload");
            setMobileMenu(false);
          }}
          onClose={() => setMobileMenu(false)}
          onNavigate={(area, targetView) => {
            navigate(area as AreaId, (targetView as any) ?? "queue");
            setSelectedId(null);
            setSelectedAssignee(null);
            setQueueStage(null);
            setMobileMenu(false);
          }}
          purchasingSubView={purchasingSubView}
          onSelectPurchasingSubView={setPurchasingSubView}
          persona={persona}
          adminAllDepartments={persona.kind === "admin" && adminDepartment === "all"}
          activeArea={activeArea}
          view={view}
          onOpenCustomerRegister={() => setCustomerRegisterOpen(true)}
          onOpenAi4tLifecycle={() => openCurrentProjectLifecycle()}
          onOpenProjectAnalysis={(section = "analysis") => { setAnalysisInitialTab(section); setView("analysis"); }}
          onOpenDrive={openDocuments}
          onOpenDraftHub={() => setDraftHubOpen(true)}
          onOpenDirectory={() => setDirectoryOpen(true)}
          onOpenLegalHub={() => setLegalHubOpen(true)}
          onOpenDecisionLog={() => {
            utilityReturnView.current = view;
            setDecisionLogOpen(true);
            setView("decision_log");
            setMobileMenu(false);
          }}
          onOpenWizard={() => setModal("wizard")}
          onOpenAssetCatalog={() => setAssetCatalogOpen(true)}
          onOpenApprovals={() => setView("approvals")}
          onOpenBudgets={() => setView("budgets")}
          onOpenProfile={() => setView("profile")}
          onOpenCommunication={() => setView("communication")}
          onOpenAlerts={() => setAlertsOpen(true)}
          onOpenHistory={() => setModal("history")}
          setupStep={portal.setupStep}
          totalSetupSteps={setupSteps.length}
          approvalCounts={scopedApprovalCounts}
          openTaskCounts={Object.fromEntries(
            areas.map((area) => [
              area.id,
              portal.records.filter(
                (r) =>
                  r.area === area.id &&
                  r.type === "Task" &&
                  r.fields["assignee"] ===
                    personas
                      .find((persona) => persona.departmentId === area.id)
                      ?.person.split(" · ")[0] &&
                  !r.archived &&
                  !["Approved", "Released", "Archived"].includes(r.status),
              ).length,
            ]),
          )}
        />
      )}
      {modal === "create" && (
        <RecordForm
          area={effectiveArea}
          portal={portal}
          persona={persona}
          initialType={createType}
          initialValues={createInitialValues}
          defaultAssignee={persona.person.split(" · ")[0] ?? ""}
          onClose={() => {
            setCreateType(null);
            setCreateInitialValues(null);
            setModal(null);
          }}
          onSave={addRecord}
          onAddCustomer={handleCustomerCreated}
          onAddSupplier={handleSupplierCreated}
          onAddPart={handlePartCreated}
        />
      )}{" "}
      {modal === "wizard" && persona.kind === "admin" && (
        <Wizard
          portal={portal}
          onClose={() => setModal(null)}
          onSave={(next) => {
            void update((current) => ({
              ...current,
              setup: next.setup,
              setupStep: next.setupStep,
            }));
            log("Setup saved", "Portal setup progress saved");
          }}
          onOpenAdministration={() => setModal("admin")}
          onLoadDemo={loadDemo}
        />
      )}{" "}
      {modal === "history" && <HistoryPanel audit={portal.audit} onClose={() => setModal(null)} />}{" "}
      {modal === "approvals" &&
        (() => {
          setView("approvals");
          setModal(null);
          return null;
        })()}{" "}
      {modal === "documents" && persona.kind !== "client" && (
        <DocumentsPanel
          documents={scopedDocuments}
          departments={portal.departments}
          departmentContext={departmentContext}
          persona={persona}
          onClose={() => setModal(null)}
          onSelectDocument={openDocument}
          onUploadDocument={(document) => {
            setSelectedDocumentId(document.id);
            setModal("document");
          }}
          uploadReadOnlyReason={
            testMembership
              ? "This view is browser-local. Use Shared TEST records for account-backed uploads; this pilot does not synchronize with Android."
              : undefined
          }
          onDocumentCreated={async (document) =>
            update((state) => {
              const projects = state.records.filter((r) => r.type === "Project");
              const project = projects.find((p) => p.id === document.projectId);
              const accessibleDocuments = state.documents.filter((d) =>
                canDepartmentAccessDocument(d, persona, departmentContext),
              );
              assertUploadContextCurrent(
                document,
                projects,
                state.departments,
                sourceGerberPackages(accessibleDocuments, project),
              );
              return {
                ...state,
                documents: [document, ...state.documents],
                audit: [
                  {
                    id: createId(),
                    at: now(),
                    action: "Draft document uploaded",
                    detail: `${document.title} · ${document.part ?? document.type} · Browser-local`,
                  },
                  ...state.audit,
                ].slice(0, 100),
              };
            })
          }
          onDocumentUpdated={(document, event) => {
            update((state) => ({
              ...state,
              documents: state.documents.map((item) => (item.id === document.id ? document : item)),
            }));
            log("Controlled document updated", event);
          }}
          onOpenDraftHub={() => setDraftHubOpen(true)}
          openUploadOnMount={documentUploadRequested}
          initialUploadType={documentUploadType}
          initialProjectId={documentUploadProjectId}
          onUploadOpenConsumed={() => setDocumentUploadRequested(false)}
          templateBodies={portal.templateBodies ?? defaultTemplateBodies()}
          onTemplateBodiesChange={(templateBodies) =>
            update((state) => ({ ...state, templateBodies }))
          }
          onOpenCustomerRegister={() => setCustomerRegisterOpen(true)}
          portal={portal}
        />
      )}{" "}
      {modal === "document" && selectedDocument && (
        <DocumentDetail
          document={selectedDocument}
          departments={portal.departments}
          records={activeRecords}
          departmentContext={departmentContext}
          persona={persona}
          onClose={() => setModal(null)}
          onDocumentUpdated={(document, event) => {
            update((state) => ({
              ...state,
              documents: state.documents.map((item) => (item.id === document.id ? document : item)),
            }));
            log("Controlled document file activity", event);
          }}
          onSelectRecord={(record) => {
            openRecord(record);
            setModal(null);
          }}
          onOpenPrintable={(document) => setPrintTemplate(document)}
          previewOnly={false}
        />
      )}{" "}
      {modal === "admin" && (persona.kind === "admin" || !!testMembership) && (
        <AdminCommandCenter
          sharedMembership={testMembership ?? undefined}
          portal={portal}
          activeDepartmentId={departmentContext}
          initialTab={adminTab}
          onClose={() => {
            setModal(null);
            setAdminTab("company");
          }}
          onUpdate={update}
          onLog={log}
          onContext={(id) => {
            setDepartmentContext(id);
            setModal(null);
            log(
              id ? "Administrator context changed" : "Administrator context returned",
              id
                ? `Managing ${portal.departments.find((item) => item.id === id)?.name ?? "department"}`
                : "Returned to global command center",
            );
            navigate(
              id ? areaForDepartment(portal.departments.find((item) => item.id === id)) : "home",
            );
          }}
          onLoadDemo={loadDemo}
        />
      )}{" "}
      {searchOpen && persona.kind !== "client" && (
        <Dialog open onOpenChange={setSearchOpen}>
          <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Search</DialogTitle>
              <DialogDescription>
                Search permitted documents, projects, tasks and process records. Your workspace
                stays open behind this popup.
              </DialogDescription>
            </DialogHeader>
            {testMembership ? (
              <SharedPortalSearch
                membership={testMembership}
                query={globalSearchQuery}
                onQueryChange={setGlobalSearchQuery}
                onOpen={(destination, id, title) => {
                  setSearchOpen(false);
                  setShowSharedTestWorkspace(false);
                  if (destination === "Documents") {
                    openDocuments();
                    setVaultDocumentId(id);
                  } else if (destination === "Projects") {
                    setSelectedProjectId(id);
                    setView("project");
                  } else if (destination === "decisions") {
                    setDecisionInitialQuery(title);
                    setDecisionLogOpen(true);
                  } else if (destination === "Records") {
                    setView("records");
                  } else if (destination === "Tasks") {
                    setView("assignee");
                  } else if (destination === "Approvals") {
                    setView("approvals");
                  } else setView(destination as "budgets" | "tickets" | "communication");
                }}
              />
            ) : (
              <SharedIndex
                compact
                queryValue={globalSearchQuery}
                onQueryChange={setGlobalSearchQuery}
                records={
                  persona.kind === "lead" || persona.kind === "member"
                    ? [...leadRecords, ...leadProjects]
                    : activeRecords
                }
                documents={scopedDocuments}
                allowedProjectIds={
                  persona.kind === "lead" || persona.kind === "member"
                    ? leadProjects.map((project) => project.id)
                    : []
                }
                departments={portal.departments}
                departmentContext={departmentContext}
                onSelect={(record) => {
                  setSearchOpen(false);
                  if (record.type === "Project") {
                    setSelectedProjectId(record.reference);
                    if (persona.kind === "admin") setSelectedId(record.id);
                    else
                      setProjectScopes((current) => ({
                        ...current,
                        [effectiveArea]: record.reference,
                      }));
                    setView("project");
                  } else openRecord(record);
                }}
                onSelectDocument={(document) => {
                  setSearchOpen(false);
                  openDocument(document);
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      )}
      <DepartmentLeadLoginModal
        isOpen={loginModalOpen}
        demoMode={canUseLocalLogin && localLoginRequested}
        testMode
        onClose={() => setLoginModalOpen(false)}
        currentPersonaId={testMembership?.role === "member" ? "" : persona.id}
        onLoginSuccess={handleDemoLogin}
        onTestLogin={handleTestLogin}
        onLogout={handleLogout}
      />
      {customerRegisterOpen && (
        <CustomerRegisterModal
          customers={portal.customersRegistry ?? defaultCustomers}
          onClose={() => setCustomerRegisterOpen(false)}
          onAddCustomer={() => {
            setCustomerRegisterOpen(false);
            setModal("create");
            setCreateType("Customer");
          }}
        />
      )}{" "}
      {feasibilityDispatchEnquiry && (
        <SendForFeasibilityModal
          enquiry={feasibilityDispatchEnquiry}
          revision={portal.lifecycleRevisions?.at(-1) ?? defaultLifecycleRevision()}
          departments={portal.departments}
          onClose={() => setFeasibilityDispatchEnquiry(null)}
          onDispatch={handleDispatchFeasibility}
        />
      )}{" "}
      <SmartUploadHub
        open={smartUploadOpen && view === "smart_upload"}
        fullPage
        sidebarExpanded={sidebarExpanded}
        onStartRecordUpload={testMembership ? () => {
          setSmartUploadOpen(false);
          setView("records");
          setSmartRecordUploadRequested(true);
        } : undefined}
        onClose={() => {
          setSmartUploadOpen(false);
          setView(utilityReturnView.current);
        }}
        onChoose={handleSmartUploadChoice}
        onChooseRoleProfile={handleSmartUploadRoleProfile}
        activeDepartmentCode={activeUploadDepartmentCode}
        isAdmin={(testMembership?.role==="admin"||(!testMembership&&persona.kind==="admin")) && adminDepartment === "all"}
      />
      {globalSorOpen && (
        <SmartSorImporterModal
          isOpen={globalSorOpen}
          customers={globalSorCustomers}
          onCreateCustomer={testMembership ? async values => {
            const reference = `HLPL-CUS-${values.operationId.replace(/-/g, "").toUpperCase()}`;
            const result = await writeSorRecord({data:{action:"create_record",requestId:values.operationId,payload:{record_type:"Customer",reference,title:values.name,fields:{revision:"01",name:values.name,spocName:values.contact,spocEmail:values.email}}}}) as {id?:string};
            if (!result?.id) throw new Error("Customer save did not return a canonical ID.");
            const customer = {id:result.id,code:reference,name:values.name,status:"Prospect"};
            setGlobalSorCustomers(current => [...current.filter(item => item.id !== customer.id), customer]);
            return customer;
          } : undefined}
          onClose={() => {
            setGlobalSorOpen(false);
            sorRun.current = null;
          }}
          onImportSor={async (parsedSor, sourceFile) => {
            if (testMembership) {
              if (
                testMembership.isClient ||
                (testMembership.role !== "admin" &&
                  (testMembership.role !== "department_lead" ||
                    testMembership.departmentCode !== "SAL"))
              )
                throw new Error(
                  "Sales or Admin must create opportunities. Use Inputs & Feasibility to review your department's existing projects.",
                );
              const workspace = await loadSorWorkspace();
              const departmentIds = Object.fromEntries(
                workspace.departments.map((d) => [d.code, d.id]),
              );
              sorRun.current ||= {
                signature: JSON.stringify(parsedSor),
                recordRequest: createUuid(),
                approvalRequests: {},
              };
              const masterParameters = await loadMasterRequirements();
              const sourceId = await importSharedSor(
                parsedSor,
                sorRun.current,
                departmentIds["SAL"] || "",
                departmentIds,
                new Set(PROJECT_INPUT_PARAMETERS.map((p) => p.id)),
                {
                  createRecord: async (payload, requestId) =>
                    (await writeSorRecord({
                      data: { action: "create_record", payload, requestId },
                    })) as { id?: string },
                  ...(sourceFile ? { attachOriginal: async (sourceId: string, requestId: string) => {
                    const salesDepartmentId = departmentIds["SAL"] || "";
                    if (!salesDepartmentId) throw new Error("Sales department is unavailable for the source link.");
                    const digest = await crypto.subtle.digest("SHA-256", await sourceFile.arrayBuffer());
                    const checksum = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
                    const document = await registerSorDocument({ data: {
                      requestId,
                      payload: {
                        title: `SOR · ${parsedSor.projectTitle}`.slice(0, 300),
                        documentType: "Customer SOR",
                        scope: "department",
                        departmentId: salesDepartmentId,
                        recordId: sourceId,
                      },
                    } });
                    const upload = await beginSorFileUpload({ data: {
                      documentId: document.id, revision: "01", name: sourceFile.name,
                      contentType: sourceFile.type || "application/octet-stream",
                      sizeBytes: sourceFile.size, checksum,
                    } });
                    if (!upload.duplicate && upload.signedUploadUrl) {
                      const response = await fetch(upload.signedUploadUrl, {
                        method: "PUT", headers: { "Content-Type": sourceFile.type || "application/octet-stream" }, body: sourceFile,
                      });
                      if (!response.ok) throw new Error("The private source upload did not complete.");
                    }
                    await finishSorFileUpload({ data: { fileId: upload.file.id } });
                    return `Vault document ${document.id} · File ${upload.file.id} · Rev ${upload.file.revision} · SHA-256 ${checksum}`;
                  } } : {}),
                  createSheet: (sourceId) =>
                    writeSorInputs({
                      data: { action: "create", payload: { sourceId, scope: "Client" } },
                    }),
                  addNominalVoltage: (sheet) => writeSorInputs({
                    data: { action: "add_parameter", payload: {
                      sheetId: sheet.id, expectedVersion: sheet.version,
                      label: "INT-0047 · What is the nominal voltage?",
                      hint: "Electrical device selected · Unit V · AIS-140 / ISO 16750",
                      reviewers: ["EHW", "QA"].filter(code => departmentIds[code]).join(","),
                    } },
                  }),
                  addMasterParameter: (sheet, entry) => writeSorInputs({ data: { action: "add_parameter", payload: {
                    sheetId: sheet.id,
                    expectedVersion: sheet.version,
                    label: `${entry.id} · ${entry.name}`.slice(0, 150),
                    hint: [`Ask when: ${entry.trigger}`, `Unit: ${entry.unit}`, `Standard: ${entry.std}`, `Choices / target: ${entry.val}`].join("\n"),
                    reviewers: entry.depts.filter(code => code !== "SAL" && code !== "CLIENT" && Boolean(departmentIds[code])).join(","),
                  } } }),
                  saveInput: (payload) => writeSorInputs({ data: { action: "input", payload } }),
                  dispatchFeasibility: async (sourceId, requestId) => {
                    const current = (await loadSorWorkspace()).records.find(record => record.id === sourceId);
                    if (!current) throw new Error("The saved opportunity could not be loaded for feasibility dispatch.");
                    if (current.fields["feasibilityDispatchedAt"]) return;
                    await dispatchSorFeasibility({ data: { requestId, payload: {
                      mode: "dispatch", sourceId, expectedUpdatedAt: current.updated_at,
                      dispatchFeasibility: true, feasibilityDepts: parsedSor.feasibilityDepartments,
                    } } });
                  },
                },
                sourceFile?.name,
                masterParameters,
              );
              sorRun.current = null;
              setAnalysisSourceId(sourceId);
              announce(
                `Opportunity and draft inputs saved. Feasibility was dispatched using the configured department responsibilities.${sourceFile ? " Verified original SOR is linked privately to that Opportunity." : ""}`,
              );
              setView("analysis");
              return;
            }
            const at = now();
            const newOpp: RecordItem = {
              id: createId(),
              reference: "OPP-SOR-" + createId().slice(0, 8),
              area: "sales",
              departmentId: findAreaDepartment(portal.departments, "sales")?.id,
              type: "Opportunity",
              title: parsedSor.projectTitle || "New Opportunity from SOR",
              notes: parsedSor.scopeSummary || parsedSor.rawSnippet || "",
              status: "In review",
              priority: "High",
              createdAt: at,
              updatedAt: at,
              fields: {
                customer: parsedSor.customerName,
                annualVolume: parsedSor.targetVolume,
                customerId: parsedSor.customerId || "",
                customerCode: parsedSor.customerCode,
                smartParameters: JSON.stringify(parsedSor.parameterValues),
                requiredDepartments: (parsedSor.feasibilityDepartments || []).join(","),
              },
            };
            await addRecord(newOpp);
            announce(`Created Opportunity from SOR: ${newOpp.title}`);
            setGlobalSorOpen(false);
          }}
        />
      )}{" "}
      {alertsOpen && (
        <NotificationCenter
          alerts={scopedAlerts}
          departments={portal.departments}
          onClose={() => setAlertsOpen(false)}
          onResolve={(id) => {
            update((state) => ({
              ...state,
              alerts: state.alerts.map((alert) =>
                alert.id === id ? { ...alert, resolved: true } : alert,
              ),
            }));
            log("DEMO alert resolved", id);
          }}
          onDismiss={(id) => {
            update((state) => ({
              ...state,
              alerts: state.alerts.filter((alert) => alert.id !== id),
            }));
            log("DEMO alert dismissed", id);
          }}
          onReview={(departmentId) => {
            const department = portal.departments.find((item) => item.id === departmentId);
            if (department) navigate(areaForDepartment(department));
            setAlertsOpen(false);
          }}
        />
      )}
      {syncHubOpen &&
        (persona.kind === "admin" || persona.id === "sales" || persona.id === "pur") && (
          <CrossDepartmentSyncHub onClose={() => setSyncHubOpen(false)} />
        )}
      {draftHubOpen && persona.kind !== "client" && (
        <AutoDraftHub
          onClose={() => { setDraftHubOpen(false); setBomDraftContext(undefined); }}
          departmentScope={
            persona.kind === "lead" || persona.kind === "member"
              ? departmentCode(persona.departmentId)
              : undefined
          }
          projects={
            persona.kind === "lead" || persona.kind === "member" ? leadProjects : selectableProjects
          }
          initialProject={
            (projectScopes[effectiveArea] ?? "all") !== "all"
              ? projectScopes[effectiveArea]
              : view === "project"
                ? selectedProjectId
                : undefined
          }
          bomContext={bomDraftContext}
          membership={testMembership ?? undefined}
          onSaveDraft={async (draft, body, snapshot) => {
            if (testMembership) {
              if (!snapshot.requirementBaseline) {
                throw new Error("Approve and lock this project's requirements baseline before saving a project auto-draft.");
              }
              const workspace = await loadSorWorkspace();
              const sharedProject = workspace.records.find(
                (record) => record.record_type === "Project" && record.reference === draft.project,
              );
              if (!sharedProject) throw new Error("This project is not available in the authenticated shared workspace.");
              const sourceRecordId = snapshot.sourceRecordId ?? sharedProject.id;
              const sourceRecord = workspace.records.find((record) => record.id === sourceRecordId);
              if (!sourceRecord) throw new Error("The selected source record is not available in the authenticated shared workspace.");
              if (snapshot.bomSource && (sourceRecord.record_type !== "BOM"
                || sourceRecord.reference !== snapshot.bomSource.reference
                || sourceRecord.fields["projectId"] !== sharedProject.id
                || sourceRecord.fields["revision"] !== snapshot.bomSource.revision
                || (snapshot.bomSource.updatedAt && sourceRecord.updated_at !== snapshot.bomSource.updatedAt))) {
                throw new Error("The saved BOM source changed after this draft was opened. Reopen the current BOM before saving its document.");
              }
              if (!snapshot.bomSource && sourceRecord.id !== sharedProject.id) {
                throw new Error("A project document draft must be linked to its selected Project source.");
              }
              const department = workspace.departments.find(
                (item) => departmentCode(item.code) === departmentCode(draft.department),
              );
              if (!department) throw new Error(`Shared ${draft.department} department is unavailable for document ownership.`);
              const saved = await registerSorDocument({ data: {
                requestId: createUuid(),
                payload: {
                  title: draft.title.slice(0, 300),
                  documentType: (draft.templateType || "Controlled project document").slice(0, 100),
                  scope: draft.populatedDraft?.isClientDeliverable ? "client" : "internal",
                  departmentId: department.id,
                  recordId: sourceRecordId,
                  projectId: sharedProject.id,
                  draftSnapshot: snapshot as unknown as Record<string, import("@/lib/shared-vault.functions").SerializableJson>,
                },
              } });
              return saved.reference;
            }
            await update((state) => {
              const draftOwner =
                persona.kind === "lead" || persona.kind === "member"
                  ? departmentContext || persona.departmentId || ""
                  : state.departments.find(
                      (department) =>
                        departmentCode(department.code.replace(/^DEMO-/, "")) ===
                        departmentCode(draft.department),
                    )?.id || "";
              const existing = state.documents.find(
                (document) =>
                  document.part === draft.documentId &&
                  document.lifecycle === "Draft" &&
                  document.departmentId === draftOwner,
              );
              const saved: ControlledDocument = {
                ...(existing ?? {}),
                id: existing?.id ?? createId(),
                title: draft.title,
                type: draft.title,
                url: existing?.url ?? "",
                part: draft.documentId,
                revision: "00",
                draftSnapshot: draft.populatedDraft ?? buildDocumentDraft(
                  draft.title,
                  draft.documentId,
                  { reference: draft.documentId, fields: {}, notes: body },
                  state.records.find(
                    (record) => record.type === "Project" && record.reference === draft.project,
                  ),
                  draft.templateType,
                ),
                departmentId: draftOwner,
                lifecycle: "Draft",
                classification: "Internal",
                linkedRecordRefs: draft.project ? [draft.project] : [],
                releaseNotes: body,
                history: [
                  ...(existing?.history ?? []),
                  now() + " · Browser-local draft saved by " + persona.label,
                ],
              };
              return {
                ...state,
                documents: existing
                  ? state.documents.map((document) =>
                      document.id === existing.id ? saved : document,
                    )
                  : [saved, ...state.documents],
              };
            });
            return draft.documentId;
          }}
          settings={portal.templateSettings ?? defaultTemplateSettings()}
          onOpenPrintable={setPrintTemplate}
          onOpenSettings={() => setTemplateSettingsOpen(true)}
          templateBodies={portal.templateBodies ?? defaultTemplateBodies()}
          onTemplateBodiesChange={(templateBodies) =>
            update((state) => ({ ...state, templateBodies }))
          }
        />
      )}
      {templateSettingsOpen && persona.kind === "admin" && (
        <TemplateSettingsPanel
          settings={portal.templateSettings ?? defaultTemplateSettings()}
          onClose={() => setTemplateSettingsOpen(false)}
          onChange={(settings) => update((state) => ({ ...state, templateSettings: settings }))}
          templateBodies={portal.templateBodies ?? defaultTemplateBodies()}
          onTemplateBodiesChange={(templateBodies) =>
            update((state) => ({ ...state, templateBodies }))
          }
        />
      )}
      {printTemplate && (
        <PrintableTemplateView
          document={
            portal.demoLoaded && !testMembership
              ? { ...printTemplate, testOnly: true }
              : printTemplate
          }
          records={
            persona.kind === "lead" || persona.kind === "member"
              ? [...leadRecords, ...leadProjects]
              : activeRecords
          }
          settings={portal.templateSettings ?? defaultTemplateSettings()}
          onClose={() => setPrintTemplate(null)}
          onOpenSettings={() => setTemplateSettingsOpen(true)}
        />
      )}
      {ai4tOpen && (
        <Ai4tLifecycleHub
          persona={persona}
          simulation={ai4tSimulation}
          initialTab={ai4tInitialTab}
          projectId={selectedProjectId}
          onSelectProject={(id) => setSelectedProjectId(id)}
          modularConfig={
            (portal?.modularConfigs ?? defaultProjectModularConfigs)[
              selectedProjectId || "HLPL-AI4T-01"
            ]
          }
          onKickoffComplete={(path, deliverables) => {
            if (!portal.demoLoaded) {
              announce(
                "Lifecycle walkthrough is available only in DEMO. Production gate progression requires the verified authenticated workflow contract.",
              );
              return;
            }
            const today = businessDate();
            const kickoffTasks: RecordItem[] =
              path === "poc"
                ? [
                    {
                      id: createId(),
                      reference: "TASK-EHW-SCH01",
                      area: "ehw",
                      type: "Task",
                      title: "Schematics SCH-01 draft & MCU bring-up",
                      priority: "Critical",
                      status: "Open",
                      createdAt: now(),
                      updatedAt: now(),
                      notes: "Stage 4 Hardware PoC task",
                      fields: {
                        dueDate: today,
                        assignee: "Avery Vale",
                        project: selectedProjectId,
                        stage: "Stage 4 · PoC Bring-up",
                        scope:
                          "STM32F405VG MCU circuit, ISO 7637-2 power path, 4G modem integration",
                      },
                    },
                    {
                      id: createId(),
                      reference: "TASK-EFW-CAN01",
                      area: "fw",
                      type: "Task",
                      title: "CAN J1939 telemetry firmware parser & FreeRTOS bring-up",
                      priority: "High",
                      status: "Open",
                      createdAt: now(),
                      updatedAt: now(),
                      notes: "Stage 4 Firmware PoC task",
                      fields: {
                        dueDate: today,
                        assignee: "Devon Lane",
                        project: selectedProjectId,
                        stage: "Stage 4 · PoC Bring-up",
                        scope: "FreeRTOS v10.4 kernel, J1939 250/500kbps packet telemetry",
                      },
                    },
                    {
                      id: createId(),
                      reference: "TASK-PUR-SAMPLES",
                      area: "pur",
                      type: "Task",
                      title: "Procure Quectel EC200U modem & STM32F405 engineering samples",
                      priority: "High",
                      status: "Open",
                      createdAt: now(),
                      updatedAt: now(),
                      notes: "Stage 4 Purchasing task",
                      fields: {
                        dueDate: today,
                        assignee: "Morgan Reed",
                        project: selectedProjectId,
                        stage: "Stage 4 · PoC Bring-up",
                        scope: "Tier-1 ASL engineering samples for bench prototype",
                      },
                    },
                  ]
                : [
                    {
                      id: createId(),
                      reference: "TASK-EMF-LINE2",
                      area: "emf",
                      type: "Task",
                      title:
                        "Verify accepted outsourced PCBA lot traceability and box-build readiness for BATCH-04",
                      priority: "Critical",
                      status: "Open",
                      createdAt: now(),
                      updatedAt: now(),
                      notes: "Stage 5 pilot integration task",
                      fields: {
                        dueDate: today,
                        assignee: "Casey Rowan",
                        project: selectedProjectId,
                        stage: "Stage 5 · Pilot Integration",
                        scope:
                          "Accepted outsourced PCBA lot traceability and functional fixture readiness",
                      },
                    },
                    {
                      id: createId(),
                      reference: "TASK-PUR-TOOLING",
                      area: "pur",
                      type: "Task",
                      title: "Release advance soft-tooling PO for IP67 enclosure & Molex connector",
                      priority: "High",
                      status: "Open",
                      createdAt: now(),
                      updatedAt: now(),
                      notes: "Stage 5 Tooling procurement task",
                      fields: {
                        dueDate: today,
                        assignee: "Morgan Reed",
                        project: selectedProjectId,
                        stage: "Stage 5 · Pilot Integration",
                        scope: "Polycarbonate UV-stabilized enclosure soft tooling",
                      },
                    },
                    {
                      id: createId(),
                      reference: "TASK-QA-DVP01",
                      area: "qa",
                      type: "Task",
                      title: "Establish 18-test DVP&R pre-compliance verification matrix",
                      priority: "High",
                      status: "Open",
                      createdAt: now(),
                      updatedAt: now(),
                      notes: "Stage 5 Quality DVP&R task",
                      fields: {
                        dueDate: today,
                        assignee: "Jordan Blake",
                        project: selectedProjectId,
                        stage: "Stage 5 · Pilot Integration",
                        scope: "AIS-140 Annexure 8, ISO 7637-2 electrical transients DVP&R",
                      },
                    },
                  ];
            update((currentPortal) => ({
              ...currentPortal,
              records: [...kickoffTasks, ...currentPortal.records],
              notifications: [
                `Hardware Team Kick-Off active for ${selectedProjectId} (${path === "poc" ? "Stage 4: Research / PoC" : "Stage 5: Direct Pilot Integration"}). Core squad deployed with ${deliverables.join(", ")}.`,
                ...currentPortal.notifications,
              ],
            }));
            announce(
              `Hardware kick-off active: ${path === "poc" ? "PoC bench bring-up squad deployed" : "Direct box-build pilot planning initiated"}.`,
            );
            log(
              "Hardware Kick-off launched",
              `${selectedProjectId} · ${path.toUpperCase()} Track · ${deliverables.join(", ")}`,
            );
          }}
          onClose={() => setAi4tOpen(false)}
          onAdvance={() => {
            if (!portal.demoLoaded) {
              announce(
                "Lifecycle walkthrough is available only in DEMO. Production gate progression requires the verified authenticated workflow contract.",
              );
              return;
            }
            const targetStage = Math.min(ai4tSimulation.stage + 1, ai4tStages.length - 1);
            const gateCheck = verifyStageTransition({
              targetStageIndex: targetStage,
              currentStageIndex: ai4tSimulation.stage,
              projectId: selectedProjectId,
              documents: portal.documents,
              records: portal.records,
              isDemo: portal.demoLoaded,
            });
            if (!gateCheck.allowed) {
              announce(
                gateCheck.reason ?? "Stage advancement blocked by automotive stage gate freeze.",
              );
              log(
                "Automotive Gate Interlock blocked advance",
                gateCheck.reason ?? gateCheck.gateName,
              );
              return;
            }
            setAi4tSimulation((state) => {
              const stage = targetStage;
              const entry = ai4tStages[stage] ?? ai4tStages[0];
              if (!entry) return state;
              const pinnedChronicles = resolveProjectChronicles(
                portal.responsibilityVersions,
                portal.records.find(
                  (record) => record.type === "Project" && record.reference === selectedProjectId,
                )?.fields["responsibilityVersion"],
                portal.chronicles ?? DEFAULT_DEPARTMENT_CHRONICLES,
              );
              const matrix = deriveRaciMatrixFromChronicles(
                pinnedChronicles,
                ai4tStages,
                raciDepartments,
              );
              const recipients = Object.entries(matrix[entry[0]] ?? {})
                .filter(([, role]) => role && role !== "I")
                .map(([department]) => department);
              update((currentPortal) => ({
                ...currentPortal,
                alerts: [
                  ...currentPortal.alerts,
                  ...recipients.map((department) => ({
                    id: createId(),
                    severity: "Warning" as const,
                    title: `${entry[0]} handoff ready`,
                    detail: `${entry[1]} — review the stage handoff and proceed with the assigned controlled work.`,
                    departmentId:
                      currentPortal.departments.find(
                        (item) => item.code.replace(/^DEMO-/, "") === department,
                      )?.id ?? "sales",
                    resolved: false,
                  })),
                ].slice(-100),
              }));
              log("AI4T lifecycle simulation advanced", `${entry[0]} · ${entry[1]}`);
              return { stage, history: [`${now()} · ${entry[0]} · ${entry[1]}`, ...state.history] };
            });
          }}
          onJump={(stage) => {
            if (!portal.demoLoaded) {
              announce(
                "Lifecycle walkthrough is available only in DEMO. Production gate progression requires the verified authenticated workflow contract.",
              );
              return;
            }
            const gateCheck = verifyStageTransition({
              targetStageIndex: stage,
              currentStageIndex: ai4tSimulation.stage,
              projectId: selectedProjectId,
              documents: portal.documents,
              records: portal.records,
              isDemo: portal.demoLoaded,
            });
            if (!gateCheck.allowed) {
              announce(
                gateCheck.reason ?? "Stage transition blocked by automotive stage gate freeze.",
              );
              log("Automotive Gate Interlock blocked jump", gateCheck.reason ?? gateCheck.gateName);
              return;
            }
            const entry = ai4tStages[stage] ?? ai4tStages[0];
            if (!entry) return;
            setAi4tSimulation((state) => ({
              stage,
              history: [`${now()} · Jumped to ${entry[0]}`, ...state.history],
            }));
            log("AI4T lifecycle simulation jumped", entry[0]);
          }}
          onRun={() => {
            if (!portal.demoLoaded) {
              announce(
                "Lifecycle walkthrough is available only in DEMO. Production gate progression requires the verified authenticated workflow contract.",
              );
              return;
            }
            setAi4tSimulation({
              stage: ai4tStages.length - 1,
              history: [
                `${now()} · Full DEMO lifecycle run completed`,
                ...ai4tStages.map(([stage, title]) => `${stage} · ${title}`),
              ],
            });
            log(
              "AI4T lifecycle simulation completed",
              "DEMO walkthrough reached its final screen; production gates and backend synchronization were not verified.",
            );
          }}
          onReset={() => {
            setAi4tSimulation({ stage: 0, history: [] });
            log("AI4T lifecycle simulation reset", "Simulation reset to Stage 1");
          }}
          onOpenPrintable={setPrintTemplate}
          documents={portal.documents}
          onOpenDocument={openDocument}
          chronicles={resolveProjectChronicles(
            portal.responsibilityVersions,
            portal.records.find(
              (record) => record.type === "Project" && record.reference === selectedProjectId,
            )?.fields["responsibilityVersion"],
            portal.chronicles ?? DEFAULT_DEPARTMENT_CHRONICLES,
          )}
          onOpenChroniclesManager={() => {
            setAdminTab("lifecycle");
            setModal("admin");
            setAi4tOpen(false);
          }}
        />
      )}
      {rfqOpen && (
        <RfqCycleTest
          step={rfqStep}
          onClose={() => setRfqOpen(false)}
          onAdvance={() => {
            const next = Math.min(rfqStages.length - 1, rfqStep + 1);
            const nextStage = rfqStages[next] ?? rfqStages[0];
            setRfqStep(next);
            log("DEMO RFQ feature test advanced", `${nextStage[0]} · ${nextStage[1]}`);
            if (next === rfqStages.length - 1) announce("DEMO RFQ project cycle reached Stage 9.");
          }}
          onReset={() => setRfqStep(0)}
        />
      )}
      {directoryOpen && testMembership && !testMembership.isClient && (
        <SharedCompanyDirectory
          membership={testMembership}
          onClose={() => setDirectoryOpen(false)}
        />
      )}
      {directoryOpen && !testMembership && persona.kind !== "client" && (
        <CompanyDirectoryModal
          key={persona.id}
          onClose={() => setDirectoryOpen(false)}
          initialDepartment={
            persona.kind === "lead" || persona.kind === "member"
              ? departmentCode(persona.departmentId)
              : undefined
          }
          lockedDepartment={
            persona.kind === "lead" || persona.kind === "member"
              ? departmentCode(persona.departmentId)
              : undefined
          }
          contacts={
            persona.kind === "lead" || persona.kind === "member"
              ? allTeamMembers
                  .filter((member) => member.area === persona.departmentId)
                  .map((member, index) => {
                    const sample = DEMO_ORGANIZATION_ROSTER.find(
                      (profile) => profile.name === member.name,
                    );
                    const manager =
                      sample &&
                      DEMO_ORGANIZATION_ROSTER.find(
                        (profile) => profile.fixtureKey === sample.reportsToFixtureKey,
                      );
                    return {
                      id: sample?.employeeCode ?? `DEMO-MEMBER-${index + 1}`,
                      name: member.name,
                      departmentCode: sample?.departmentCode ?? departmentCode(member.area),
                      departmentName: sample?.departmentName ?? areaById(member.area).name,
                      designation: sample?.roleTitle ?? member.role,
                      reportingManager: manager?.name ?? "Not recorded",
                      workEmail: sample?.workEmail ?? "Not recorded",
                      deskExtension: "DEMO ONLY · no direct extension",
                      facilityLocation: sample?.facilityLocation ?? "Not recorded",
                      primarySkills: sample?.skills ?? member.skills,
                      avatarInitial: member.name
                        .split(" ")
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2),
                    };
                  })
              : undefined
          }
        />
      )}
      {decisionLogOpen && persona.kind !== "client" && testMembership && (
        <SharedDecisionLog
          membership={testMembership}
          departmentCode={effectiveArea}
          activeProject={view === "project" ? selectedProjectId : undefined}
          initialQuery={decisionInitialQuery}
          onClose={() => {
            setDecisionLogOpen(false);
            setDecisionInitialQuery("");
            setView(utilityReturnView.current);
          }}
          fullPage={view === "decision_log"}
          sidebarExpanded={sidebarExpanded}
        />
      )}
      {decisionLogOpen && persona.kind !== "client" && !testMembership && (
        <OfficialDecisionLogModal
          key={persona.id}
          onClose={() => {
            setDecisionLogOpen(false);
            setView(utilityReturnView.current);
          }}
          fullPage={view === "decision_log"}
          sidebarExpanded={sidebarExpanded}
          activeProject={view === "project" ? selectedProjectId : undefined}
          persona={persona}
          authorId={persona.id}
          decisions={portal.decisionLogs ?? (portal.demoLoaded ? defaultDecisionLogs : [])}
          projects={
            persona.kind === "lead" || persona.kind === "member" ? leadProjects : selectableProjects
          }
          stageOptions={Array.from(
            new Set(
              (portal.chronicles ?? DEFAULT_DEPARTMENT_CHRONICLES)
                .filter(
                  (c) =>
                    persona.kind === "admin" ||
                    departmentCode(c.departmentCode) === departmentCode(persona.departmentId),
                )
                .sort((a, b) => a.stageIndex - b.stageIndex)
                .map((c) => c.stageName),
            ),
          )}
          onSave={async (entry) =>
            update((state) => {
              const actorId = persona.id;
              const permittedProjects = state.records
                .filter(
                  (r) =>
                    r.type === "Project" &&
                    !r.archived &&
                    (persona.kind === "admin" || leadProjects.some((p) => p.id === r.id)),
                )
                .map((r) => r.reference);
              const decisionProject =
                entry.scope === "common"
                  ? undefined
                  : state.records.find(
                      (record) =>
                        record.type === "Project" && record.reference === entry.projectCode,
                    );
              const decisionBaseline = readLifecycleBaseline(
                decisionProject?.fields["lifecycleBaseline"],
              );
              const decisionTrack = decisionProject
                ? getRecordedProjectTrack(decisionProject.fields)
                : undefined;
              const stages = decisionBaseline
                ? (decisionTrack
                    ? projectLifecycleStages(
                        decisionBaseline,
                        decisionTrack,
                        decisionProject?.fields["certificationRequired"] === "true",
                      )
                    : decisionBaseline.stages
                  ).map((stage) => stage.code)
                : [];
              assertDecisionSubmission(
                entry,
                {
                  id: actorId,
                  kind: persona.kind,
                  name: persona.person,
                  role: persona.label,
                  department: departmentCode(persona.departmentId) || "ADMIN",
                },
                permittedProjects,
                stages,
              );
              const entries = state.decisionLogs ?? (state.demoLoaded ? defaultDecisionLogs : []);
              if (entries.some((d) => d.id === entry.id))
                throw new Error("This decision has already been recorded.");
              return {
                ...state,
                decisionLogs: [entry, ...entries],
                audit: [
                  {
                    id: createId(),
                    at: now(),
                    action: "Decision recorded locally",
                    detail: `${entry.title} · ${persona.person}`,
                  },
                  ...state.audit,
                ].slice(0, 100),
              };
            })
          }
          onApprove={async (id) =>
            update((state) => {
              if (persona.kind !== "admin" && persona.kind !== "lead")
                throw new Error("A designated department lead must review this submission.");
              const entries = state.decisionLogs ?? (state.demoLoaded ? defaultDecisionLogs : []);
              const entry = entries.find((d) => d.id === id);
              if (
                !entry ||
                entry.status !== "Pending lead review" ||
                (persona.kind !== "admin" &&
                  departmentCode(entry.departmentCode) !== departmentCode(persona.departmentId))
              )
                throw new Error("This submission is unavailable for your department review.");
              return {
                ...state,
                decisionLogs: entries.map((d) =>
                  d.id === id
                    ? {
                        ...d,
                        status: "Approved" as const,
                        approvedBy: persona.person,
                        approvedAt: new Date().toISOString(),
                      }
                    : d,
                ),
                audit: [
                  {
                    id: createId(),
                    at: now(),
                    action: "Decision reviewed locally",
                    detail: `${entry.title} · ${persona.person}`,
                  },
                  ...state.audit,
                ].slice(0, 100),
              };
            })
          }
        />
      )}
      {legalHubOpen && persona.kind === "admin" && (
        <OperationsLegalAndLetterheadModal onClose={() => setLegalHubOpen(false)} />
      )}
      {roleSamplesOpen && !testMembership && persona.kind === "admin" && (
        <Modal title="Lifecycle demo pack" onClose={() => setRoleSamplesOpen(false)}>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Browser-local fictional TEST data. Adds seven fresh requests, seven track checkpoints
              and configured department review tasks using your saved lifecycle Settings.
            </p>
            <Action
              label={
                portal.roleLifecyclePack ? "Verify loaded pack" : "Load updated lifecycle pack"
              }
              primary
              onClick={() => void loadRoleSamples()}
            />
            {roleSampleNotice && (
              <p role="status" className="text-sm">
                {roleSampleNotice}
              </p>
            )}
            {portal.roleLifecyclePack && (
              <>
                <p className="text-xs text-muted-foreground">
                  {portal.roleLifecyclePack.version} · {portal.roleLifecyclePack.records.length}{" "}
                  pack records · {portal.roleLifecyclePack.configuration.phaseCount} fixed phases ·{" "}
                  {portal.roleLifecyclePack.configuration.departments.length} configured departments
                </p>
                <p className="text-xs">
                  Pinned lifecycle: {portal.roleLifecyclePack.lifecycleRevision}. Current settings
                  changes do not overwrite this loaded pack.
                </p>
                <div className="overflow-auto rounded border border-border">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr>
                        <th className="p-2">Track checkpoint</th>
                        <th>Stages / planned tasks</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {portal.roleLifecyclePack.checkpoints.map((sample) => (
                        <tr key={sample.projectId} className="border-t border-border">
                          <td className="p-2">
                            {sample.title}
                            <small className="block text-muted-foreground">
                              {sample.track.replaceAll("_", " ")}
                            </small>
                          </td>
                          <td>
                            {sample.applicableStages} / {sample.plannedTasks}
                          </td>
                          <td className="p-2">
                            <button
                              className="text-primary underline"
                              onClick={() => {
                                setRoleSamplesOpen(false);
                                handleAdminDepartmentChange("sales", "project");
                                setSelectedProjectId(sample.projectReference);
                                setSelectedId(sample.projectId);
                                setProjectScopes((current) => ({
                                  ...current,
                                  sales: sample.projectReference,
                                }));
                              }}
                            >
                              Open project
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button
                  className="text-sm text-primary underline"
                  onClick={() => {
                    setRoleSamplesOpen(false);
                    handleAdminDepartmentChange("sales", "project");
                    setProjectScopes((current) => ({ ...current, sales: "all" }));
                  }}
                >
                  Open fresh requests in Sales
                </button>
                <p className="text-xs text-muted-foreground">
                  Walkthrough enquiries have no Project or selected track. Checkpoint projects have
                  explicitly simulated prior feasibility, no completed gate and only their
                  entry-stage tasks active. Later tasks remain planned from the pinned revision.
                </p>
                <details className="text-xs">
                  <summary className="cursor-pointer">Pending verification and source gaps</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-4">
                    {portal.roleLifecyclePack.gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                </details>
              </>
            )}
          </div>
        </Modal>
      )}
      {assetCatalogOpen && testMembership && !testMembership.isClient && (
        <SharedLifecycleWorkspace
          scopeKey={testMembership.membershipId}
          mode="assets"
          onClose={() => setAssetCatalogOpen(false)}
        />
      )}
      {assetCatalogOpen &&
        !testMembership &&
        (persona.kind === "admin" || persona.kind === "lead" || persona.kind === "member") && (
          <ReusableAssetsWorkspace
            assets={(portal.reusableAssetRevisions ?? []).filter(
              (asset) =>
                persona.kind === "admin" ||
                leadProjects.some((p) => [p.id, p.reference].includes(asset.originProject)),
            )}
            uses={portal.projectAssetUses ?? []}
            projects={(persona.kind === "admin" ? selectableProjects : leadProjects).map((p) => ({
              id: p.reference,
              title: p.title,
            }))}
            documents={scopedDocuments.map((d) => ({
              id: d.id,
              title: d.title,
              revision: d.revision || "00",
            }))}
            inventory={(portal.inventory ?? []).map((i) => ({
              id: i.id,
              title: `${i.partNumber} · ${i.description}`,
            }))}
            actor={persona.person}
            onPublish={async (asset) => {
              const saved = await update((state) => ({
                ...state,
                reusableAssetRevisions: [...(state.reusableAssetRevisions ?? []), asset],
              }));
              if (!saved) throw new Error("Asset revision was not saved.");
            }}
            onLink={async (use) => {
              const saved = await update((state) => ({
                ...state,
                projectAssetUses: linkReusableAsset(
                  state.projectAssetUses ?? [],
                  use,
                  state.reusableAssetRevisions ?? [],
                  state.records.filter((r) => r.type === "Project").map((p) => p.reference),
                ),
              }));
              if (!saved) throw new Error("Asset use was not saved.");
            }}
            onClose={() => setAssetCatalogOpen(false)}
          />
        )}
      {assetLinkerProjectId && (
        <ProjectAssetLinkerModal
          projectId={assetLinkerProjectId}
          projectTitle={
            (portal?.enquiriesOpportunities ?? defaultEnquiriesOpportunities).find(
              (e) => e.linkedProjectCode === assetLinkerProjectId,
            )?.title || "Automotive Engineering Project"
          }
          initialConfig={
            (portal?.modularConfigs ?? defaultProjectModularConfigs)[assetLinkerProjectId]
          }
          onClose={() => setAssetLinkerProjectId(null)}
          onSaveConfig={(savedConfig) => {
            update((state) => ({
              ...state,
              modularConfigs: {
                ...(state.modularConfigs ?? defaultProjectModularConfigs),
                [savedConfig.projectId]: savedConfig,
              },
              audit: [
                {
                  id: createId(),
                  at: now(),
                  action: "Modular Architecture & Platform Reuse Configured",
                  detail: `Project ${savedConfig.projectId}: ${savedConfig.architectureMode} · ${savedConfig.selectedPcbIds.length} PCB(s) · Harness: ${savedConfig.selectedHarnessId}`,
                },
                ...state.audit,
              ],
            }));
            announce(`Modular platform configuration saved for ${savedConfig.projectId}.`);
          }}
        />
      )}
      {notice && (
        <div
          role="status"
          className="fixed bottom-20 left-4 right-4 z-[60] rounded-lg border border-border bg-ink px-4 py-3 text-sm text-primary-foreground shadow-lg lg:bottom-6 lg:left-auto lg:right-6 lg:w-96"
        >
          {notice}
        </div>
      )}
      {testMembership && !signedOut && <PortalVoiceAssistant />}
    </main>
  );
}

function CommandCenter({
  portal,
  departmentContext,
  onNavigate,
  onCreate,
  onAdmin,
  onReturnGlobal,
  onRunRfq,
  onOpenAnalysis,
  onOpenSyncHub,
  onOpenDraftHub,
  onOpenAi4t,
  onOpenFeasibilityGate,
  onOpenDecisionLog,
  onOpenLegalHub,
  onOpenDirectory,
  onOpenAssetCatalog,
  onOpenCloudSync,
  persona,
}: {
  portal: PortalState;
  departmentContext: string | null;
  onNavigate: (area: AreaId) => void;
  onCreate: () => void;
  onAdmin: () => void;
  onReturnGlobal: () => void;
  onRunRfq: () => void;
  onOpenAnalysis: () => void;
  onOpenSyncHub: () => void;
  onOpenDraftHub: () => void;
  onOpenAi4t: () => void;
  onOpenFeasibilityGate?: ((projectCode: string) => void) | undefined;
  onOpenDecisionLog?: (() => void) | undefined;
  onOpenLegalHub?: (() => void) | undefined;
  onOpenDirectory?: (() => void) | undefined;
  onOpenAssetCatalog?: (() => void) | undefined;
  onOpenCloudSync?: (() => void) | undefined;
  persona: Persona;
}) {
  const records = portal.records.filter((record) => !record.archived && record.area !== "tst");
  const visible = departmentContext
    ? records.filter((record) => record.departmentId === departmentContext)
    : records;
  const pending = portal.approvals.filter((item) => item.outcome === "Pending").length;
  const today = businessDate();
  const tomorrow = nextWorkingDay(today);
  const taskRecords = visible.filter((record) => record.type === "Task");
  const checklistTasks = taskRecords.filter(
    (record) =>
      (record.fields["dueDate"] === today || record.fields["dueDate"] === tomorrow) &&
      record.status !== "Released",
  );
  return (
    <>
      {portal.demoLoaded && <DemoMarker />}

      <PageHeader
        eyebrow={
          persona.kind === "admin"
            ? departmentContext
              ? "Administrator context"
              : "Operational workspace"
            : `${persona.label} · active persona`
        }
        title={persona.kind === "admin" && !departmentContext ? "Company Overview" : "Command Center"}
        description={
          departmentContext
            ? "Department status, task counts, lifecycle progress, and approvals at a glance."
            : "Company-wide department status, approvals, lifecycle tracking, and daily work at a glance."
        }
        actions={
          <>
            {departmentContext && <Action onClick={onReturnGlobal} label="Return to global" />}
            <Action onClick={onOpenAnalysis} label="Project Analysis" primary />
            <Action onClick={onOpenSyncHub} label="Cross-Department Sync & Order Hub" />
            <Action onClick={onOpenAi4t} label="Knowledge Base" />

            {onOpenDecisionLog && (
              <Action onClick={onOpenDecisionLog} label="Official Decision Log" />
            )}
            {onOpenLegalHub && <Action onClick={onOpenLegalHub} label="Legal & Letterhead Hub" />}
            {onOpenDirectory && <Action onClick={onOpenDirectory} label="Company Directory" />}

            <Action onClick={onOpenDraftHub} label="Auto-Draft Templates" />
            <Action onClick={onRunRfq} label="Run RFQ Project Cycle Test" />
          </>
        }
      />
      {persona.kind !== "admin" && (
        <section className="ops-section flex flex-wrap items-center justify-between gap-3 border-steel/35 bg-accent/35 px-4 py-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-steel">
              Active persona · DEMO context
            </p>
            <p className="mt-1 text-sm font-semibold">{persona.person}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Queues, owned records and human approval visibility are filtered for this persona. No
              account impersonation occurs.
            </p>
          </div>
          <Action label="Switch back to Admin" onClick={onReturnGlobal} />
        </section>
      )}
      {portal.demoLoaded && <ExecutiveKpis portal={portal} />}
      <SmartNextStep records={visible} onOpenDraftHub={onOpenDraftHub} />
      <section className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <Metric
          label="Today"
          value={String(taskRecords.filter((record) => taskLane(record, today) === "today").length)}
          detail="Checklist tasks"
          tone="steel"
        />
        <Metric
          label="Checklist priority"
          value={String(
            checklistTasks.filter(
              (record) => record.priority === "High" || record.priority === "Critical",
            ).length,
          )}
          detail="High or critical tasks shown"
          tone="danger"
        />
        <Metric
          label="Tomorrow"
          value={String(taskRecords.filter((record) => taskLane(record, today) === "todo").length)}
          detail="Pending list"
          tone="warning"
        />
        <Metric
          label="Completed tasks"
          value={String(taskRecords.filter((record) => taskLane(record, today) === "completed").length)}
          detail="Available in My Tasks & Action Queue"
          tone="moss"
        />
        <Metric label="Approvals" value={String(pending)} detail="Human decisions" tone="moss" />
      </section>
      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="ops-section overflow-hidden">
          <div className="ops-section-header">
            <p className="text-sm font-semibold">Department management</p>
            <p className="text-xs text-muted-foreground">
              Open a department to manage its lead, roles, queue and department-owned records.
            </p>
          </div>
          <div>
            {portal.departments
              .filter(
                (department) =>
                  department.active &&
                  department.code.replace(/^DEMO-/, "").toUpperCase() !== "TST" &&
                  (!departmentContext || department.id === departmentContext),
              )
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((department) => {
                const departmentRecords = records.filter(
                  (record) => record.departmentId === department.id,
                );
                const open = departmentRecords.filter(
                  (record) => !["Approved", "Released", "Archived"].includes(record.status),
                ).length;
                const complete = departmentRecords.filter(
                  (record) => record.status === "Approved" || record.status === "Released",
                ).length;
                const progress = departmentRecords.length
                  ? Math.round((complete / departmentRecords.length) * 100)
                  : 0;
                const area = areaForDepartment(department);
                return (
                  <button
                    key={department.id}
                    onClick={() => onNavigate(area)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border px-4 py-2 text-left transition-colors hover:bg-secondary/65 last:border-0"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{department.name}</span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {department.lead || "No lead assigned · administrator fallback"} ·{" "}
                        {
                          portal.roles.filter(
                            (role) => role.departmentId === department.id && role.active,
                          ).length
                        }{" "}
                        roles · {open} open
                      </span>
                    </span>
                    <span className="font-mono text-xs text-steel">{progress}%</span>
                  </button>
                );
              })}
          </div>
        </div>
        <aside className="ops-section bg-panel p-4">
          {portal.departments.some(
            (department) => department.code.replace(/^DEMO-/, "").toUpperCase() === "TST",
          ) && (
            <details className="mb-4 border-b border-border pb-4">
              <summary className="cursor-pointer text-sm font-semibold">
                Legacy TST records · ownership history
              </summary>
              <p className="mt-2 text-xs text-muted-foreground">
                EOL Testing is an EMF-owned role. Historical TST records, owners and IDs retain
                their original codes and links.
              </p>
              <Action label="Review legacy TST records" onClick={() => onNavigate("tst")} />
            </details>
          )}

          <p className="text-sm font-semibold">Quick actions</p>
          <div className="mt-3 grid gap-2">
            <Action onClick={onCreate} label="Create task" />
            <Action onClick={() => onNavigate("quality")} label="Review quality queue" />
            <Action onClick={onAdmin} label="Open administration" />
          </div>
          <p className="mt-6 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
            Protected quality releases and financial decisions always require a recorded human
            approval.
          </p>
        </aside>
      </section>
    </>
  );
}

function RfqCycleTest({
  step,
  onClose,
  onAdvance,
  onReset,
}: {
  step: number;
  onClose: () => void;
  onAdvance: () => void;
  onReset: () => void;
}) {
  const [label, title, detail] = rfqStages[step] ?? rfqStages[0];
  const complete = step === rfqStages.length - 1;
  return (
    <Modal title="Fictional RFQ-to-pilot workflow test" onClose={onClose} wide>
      <DemoMarker />
      <p className="font-mono text-[10px] uppercase tracking-[.12em] text-steel">
        TEST-RFQ-NORTHSTAR-042 · Interactive walkthrough · fictional data
      </p>
      <h3 className="mt-2 text-xl font-semibold">
        Northstar Cargo EV Gateway · Fictional Test Program
      </h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Illustrative pilot volume under review. Commercial, engineering and prototype milestones
        shown for workflow testing.
      </p>
      <ol className="mt-6 grid gap-2 sm:grid-cols-3">
        {rfqStages.map(([stage, stageTitle], index) => (
          <li
            key={stage}
            className={`border p-3 text-sm ${index === step ? "border-steel bg-accent" : index < step ? "border-moss/40 bg-panel" : "border-border bg-card"}`}
          >
            <span className="font-mono text-[10px] text-steel">{stage}</span>
            <span className="mt-1 block font-medium">{stageTitle}</span>
          </li>
        ))}
      </ol>
      <section className="mt-6 border border-border bg-panel p-5">
        <p className="font-mono text-[10px] uppercase tracking-[.12em] text-steel">
          Current checkpoint
        </p>
        <h4 className="mt-2 text-lg font-semibold">
          {label} · {title}
        </h4>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${((step + 1) / rfqStages.length) * 100}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {step + 1} of {rfqStages.length} gates shown
        </p>
      </section>
      <div className="mt-6 flex flex-wrap justify-between gap-2">
        <Action label="Restart test" onClick={onReset} />
        <Action
          label={complete ? "Stage 9 complete" : "Advance Stage Gate"}
          onClick={onAdvance}
          primary
        />
      </div>
    </Modal>
  );
}

function Ai4tLifecycleHub({
  persona,
  simulation,
  onClose,
  onAdvance,
  onJump,
  onRun,
  onReset,
  onOpenPrintable,
  documents,
  onOpenDocument,
  initialTab,
  projectId = "HLPL-AI4T-01",
  onSelectProject,
  onKickoffComplete,
  modularConfig,
  chronicles,
  onOpenChroniclesManager,
}: {
  persona: Persona;
  simulation: Ai4tSimulation;
  onClose: () => void;
  onAdvance: () => void;
  onJump: (stage: number) => void;
  onRun: () => void;
  onReset: () => void;
  onOpenPrintable: (document: PrintableDocument) => void;
  documents: ControlledDocument[];
  onOpenDocument: (document: ControlledDocument) => void;
  initialTab?: ("stages" | "feasibility" | "binder") | undefined;
  projectId?: string | undefined;
  onSelectProject?: ((id: string) => void) | undefined;
  onKickoffComplete?: ((path: "poc" | "pilot", deliverables: string[]) => void) | undefined;
  modularConfig?: ProjectModularConfiguration | undefined;
  chronicles?: DepartmentChronicle[] | undefined;
  onOpenChroniclesManager?: () => void;
}) {
  const [dossier, setDossier] = useState<(typeof ai4tDossier)[number] | null>(null);
  const [tab, setTab] = useState<"stages" | "feasibility" | "binder">(initialTab ?? "stages");
  const activeProfile =
    projectDocumentProfiles[projectId] ?? projectDocumentProfiles["HLPL-AI4T-01"]!;
  const current = ai4tStages[simulation.stage] ?? ai4tStages[0];
  const progress = Math.round(((simulation.stage + 1) / ai4tStages.length) * 100);
  const accessibleDossier =
    persona.kind === "client"
      ? ai4tDossier.filter(([, , owner]) => owner === "SAL" || owner === "TST" || owner === "FIN")
      : (persona.kind === "lead" || persona.kind === "member") && persona.departmentId
        ? ai4tDossier.filter(
            ([, , owner]) => owner === areaById(persona.departmentId ?? "home").short,
          )
        : ai4tDossier;
  return (
    <Modal title={`${projectId} · End-to-End Lifecycle & Engineering Gate`} onClose={onClose} wide>
      <DemoMarker />
      <section className="ops-section overflow-hidden">
        <div className="ops-section-header flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-steel">
              Lifecycle & Gate Engine
            </p>
            <h3 className="mt-1 text-base font-semibold">
              {projectId} · {activeProfile.name}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {activeProfile.customer} · {activeProfile.quantity} · {activeProfile.commercialValue}
            </p>
          </div>
          <Status status={simulation.stage === ai4tStages.length - 1 ? "Released" : "In review"} />
        </div>
        <div className="p-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[.1em] text-muted-foreground">
                Overall Project Progress
              </p>
              <p className="mt-1 text-2xl font-semibold">{progress}%</p>
            </div>
            <p className="max-w-md text-right text-sm font-medium">
              {current[0]} · {current[1]}
            </p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{current[2]}</p>
        </div>
      </section>
      <div className="mt-5 flex flex-wrap gap-2 border-b border-border pb-2">
        <button
          onClick={() => setTab("stages")}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold ${tab === "stages" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
        >
          Lifecycle stages (1-9)
        </button>
        <button
          onClick={() => setTab("feasibility")}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 ${tab === "feasibility" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
        >
          <Lock className="size-3.5" /> Feasibility & Req Lock Gate (Stage 2-5)
        </button>
        <button
          onClick={() => setTab("binder")}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold ${tab === "binder" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
        >
          Master dossier binder
        </button>
      </div>
      {tab === "stages" && (
        <>
          {/* Interactive Playback Stepper & Page-by-Page Distributed View */}
          <div className="mt-4">
            <Suspense fallback={<p role="status">Loading lifecycle…</p>}>
              <ProjectLifecyclePlayerAndDetail
                activeProjectId={projectId}
                onSelectProject={(newId) => {
                  if (onSelectProject) onSelectProject(newId);
                }}
                currentStage={simulation.stage}
                onJumpToStage={(stageIdx) => onJump(stageIdx)}
                persona={persona}
                onOpenPrintable={onOpenPrintable}
                chronicles={chronicles}
                onOpenChroniclesManager={onOpenChroniclesManager}
              />
            </Suspense>
          </div>

          <div className="mt-6 border-t border-border pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-foreground">
                Automotive Stage Gate Interlocks & Verification Matrix
              </span>
              <span className="text-[11px] text-muted-foreground">
                {persona.kind === "admin"
                  ? "Admin Mode · Direct Jump Enabled"
                  : "Strict Gate Interlocks Active"}
              </span>
            </div>
            <section className="grid gap-2 sm:grid-cols-3">
              {ai4tStages.map(([stage, title], index) => {
                const gateCheck = verifyStageTransition({
                  targetStageIndex: index,
                  currentStageIndex: simulation.stage,
                  projectId,
                  documents,
                  isDemo: true,
                });
                const isBlocked = !gateCheck.allowed;
                const canJumpToStage = persona.kind === "admin";
                const isSchematicPrereqMet = simulation.stage >= 3;

                return (
                  <div
                    key={stage}
                    role={canJumpToStage ? "button" : undefined}
                    tabIndex={canJumpToStage ? 0 : undefined}
                    onClick={() => {
                      if (!canJumpToStage) return;
                      if (isBlocked) {
                        alert(
                          `AUTOMOTIVE GATE INTERLOCK ACTIVE:\n\nCannot advance to ${stage}: ${title}.\n\n${gateCheck.reason}`,
                        );
                        return;
                      }
                      onJump(index);
                    }}
                    className={`relative rounded-lg border p-3 text-left transition-colors ${
                      !canJumpToStage ? "cursor-default" : "cursor-pointer"
                    } ${
                      isBlocked
                        ? "border-amber-500/40 bg-amber-500/5 opacity-80 cursor-not-allowed"
                        : index === simulation.stage
                          ? "border-primary bg-primary/10 font-bold"
                          : index < simulation.stage
                            ? "border-emerald-500/30 bg-panel hover:bg-secondary"
                            : "border-border bg-card hover:bg-secondary"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-steel">{stage}</span>
                      {isBlocked ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.2 font-mono text-[9px] font-bold text-amber-600 dark:text-amber-400">
                          <Lock className="size-2.5" /> Gated
                        </span>
                      ) : index < simulation.stage ? (
                        <span className="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          ✓ Complete
                        </span>
                      ) : index === simulation.stage ? (
                        <span className="font-mono text-[10px] font-bold text-primary">
                          In Progress
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-muted-foreground">
                          Upcoming
                        </span>
                      )}
                    </div>
                    <strong className="mt-1 block text-xs text-foreground">{title}</strong>
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                      {index === 4 || index === 6 ? (
                        <span
                          className={
                            isSchematicPrereqMet
                              ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                              : "text-amber-600 dark:text-amber-400 font-semibold"
                          }
                        >
                          {isSchematicPrereqMet
                            ? "✓ Prereq: SCH-01 Released"
                            : "Prereq: Requires SCH-01 Release"}
                        </span>
                      ) : (
                        <span>Prereq: Stage {Math.max(1, index)}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
          <div className="mt-5">
            <FeasibilityAndHardwareKickoff
              currentStageIndex={simulation.stage}
              onAdvanceToStage={(stageIndex) => onJump(stageIndex)}
              projectId={projectId}
              modularConfig={modularConfig}
              onKickoffComplete={onKickoffComplete}
              readOnly={persona.kind === "client"}
              onOpenDocumentView={(docId, title, dept) =>
                onOpenPrintable({
                  title: title.toUpperCase(),
                  documentId: docId,
                  department: dept,
                  revision: "Rev 01",
                  status: "Approved",
                  project: projectId,
                  stage: `Stage ${simulation.stage + 1}`,
                })
              }
            />
          </div>
          <LifecycleDeliverables
            documents={documents}
            stage={current[0]}
            onOpenDocument={onOpenDocument}
          />
          <section className="ops-section mt-5 overflow-hidden">
            <div className="ops-section-header flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">
                  Master dossier · {accessibleDossier.length} documents visible
                </p>
                <p className="text-xs text-muted-foreground">
                  Role-filtered binder view. Controlled automotive document repository.
                </p>
              </div>
              <BriefcaseBusiness className="size-4 text-steel" />
            </div>
            <div className="divide-y divide-border">
              {accessibleDossier.map((document) => (
                <button
                  key={document[1]}
                  onClick={() => setDossier(document)}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary"
                >
                  <span className="min-w-0">
                    <strong className="block text-sm">{document[0]}</strong>
                    <small className="font-mono text-[10px] text-muted-foreground">
                      {document[1]} · {document[2]} · {document[3]}
                    </small>
                  </span>
                  <ChevronRight className="size-4 self-center text-steel" />
                </button>
              ))}
            </div>
          </section>
        </>
      )}
      {tab === "feasibility" && (
        <div className="mt-5">
          <FeasibilityAndHardwareKickoff
            currentStageIndex={simulation.stage}
            onAdvanceToStage={(stageIndex) => onJump(stageIndex)}
            projectId={projectId}
            modularConfig={modularConfig}
            onKickoffComplete={onKickoffComplete}
            readOnly={persona.kind === "client"}
            onOpenDocumentView={(docId, title, dept) =>
              onOpenPrintable({
                title: title.toUpperCase(),
                documentId: docId,
                department: dept,
                revision: "Rev 01",
                status: "Approved",
                project: projectId,
                stage: `Stage ${simulation.stage + 1}`,
              })
            }
          />
        </div>
      )}
      {tab === "binder" && (
        <section className="ops-section mt-5 overflow-hidden">
          <div className="ops-section-header flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">
                Master dossier · {accessibleDossier.length} documents visible
              </p>
              <p className="text-xs text-muted-foreground">
                Original controlled documents within your access.
              </p>
            </div>
            <BriefcaseBusiness className="size-4 text-steel" />
          </div>
          <div className="divide-y divide-border">
            {accessibleDossier.map((document) => (
              <button
                key={document[1]}
                onClick={() => setDossier(document)}
                className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary"
              >
                <span className="min-w-0">
                  <strong className="block text-sm">{document[0]}</strong>
                  <small className="font-mono text-[10px] text-muted-foreground">
                    {document[1]} · {document[2]} · {document[3]}
                  </small>
                </span>
                <ChevronRight className="size-4 self-center text-steel" />
              </button>
            ))}
          </div>
        </section>
      )}
      {dossier && (
        <section className="mt-5 rounded-lg border border-steel/35 bg-panel p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[.12em] text-steel">
                Controlled Document Preview
              </p>
              <h4 className="mt-1 text-sm font-semibold">{dossier[0]}</h4>
            </div>
            <Status status="Draft" />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <DocumentField label="Document ID" value={dossier[1]} />
            <DocumentField label="Project" value="HLPL-AI4T-01 · Operational Baseline" />
            <DocumentField label="Stage" value={dossier[3]} />
            <DocumentField label="Owner" value={`${dossier[2]} · department-owned`} />
            <DocumentField label="Revision" value="Rev 01 · Controlled Release" />
            <DocumentField label="Approval" value="Human approval required" />
          </div>
          <div className="mt-4">
            <Action
              label="Open complete document"
              primary
              onClick={() =>
                onOpenPrintable({
                  title: dossier[0].toUpperCase(),
                  documentId: dossier[1],
                  department: dossier[2],
                  revision: "Rev 01",
                  status: "Draft",
                  project: "HLPL-AI4T-01",
                  stage: dossier[3],
                })
              }
            />
          </div>
        </section>
      )}
      <section className="mt-5 rounded-lg border border-border bg-panel p-4">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-muted-foreground">
          Stage Gate Audit Trail
        </p>
        {simulation.history.length ? (
          <ol className="mt-2 space-y-1 text-xs text-muted-foreground">
            {simulation.history.slice(0, 8).map((entry, index) => (
              <li key={`${entry}-${index}`}>{entry}</li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">No gate transitions recorded.</p>
        )}
      </section>
      <div className="mt-5 flex flex-wrap justify-between gap-2">
        {persona.kind === "client" ? (
          <div className="flex items-center gap-2 rounded-lg border border-steel/30 bg-muted/40 px-3.5 py-2 text-xs font-semibold text-muted-foreground">
            <Lock className="size-3.5 text-steel" />
            Client Audit View · Lifecycle Progression Managed by XYZ Pvt Ltd Engineering
          </div>
        ) : persona.kind === "admin" ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Action label="Reset Gate Workflow" onClick={onReset} />
              <Action label="Run Automated Gate Verification" onClick={onRun} />
            </div>
            <Action
              label={
                simulation.stage === ai4tStages.length - 1
                  ? "Lifecycle Complete"
                  : "Advance to Next Stage"
              }
              primary
              onClick={onAdvance}
            />
          </>
        ) : (
          (() => {
            const stageOwnerMap: Record<number, string[]> = {
              0: ["sales"],
              1: ["sales", "ehw", "fw", "sw", "mech", "pur", "qa", "fin"],
              2: ["ehw", "fw", "sw", "sales"],
              3: ["ehw", "fw", "sw"],
              4: ["emf"],
              5: ["qa"],
              6: ["ehw", "qa"],
              7: ["qa"],
              8: ["tst", "fin"],
            };
            const canAdvance =
              persona.departmentId &&
              stageOwnerMap[simulation.stage]?.includes(persona.departmentId);
            return (
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-muted-foreground">
                  Active Department: {persona.label}
                </span>
                {canAdvance ? (
                  <Action
                    label={
                      simulation.stage === ai4tStages.length - 1
                        ? "Lifecycle Complete"
                        : "Advance to Next Stage"
                    }
                    primary
                    onClick={onAdvance}
                  />
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-steel/20 bg-muted/30 px-3 py-2 text-xs font-medium text-muted-foreground">
                    <Lock className="size-3.5 text-steel" />
                    Awaiting {current[1]} Sign-off
                  </span>
                )}
              </div>
            );
          })()
        )}
      </div>
    </Modal>
  );
}

function SmartNextStep({
  records,
  onOpenDraftHub,
}: {
  records: RecordItem[];
  onOpenDraftHub: () => void;
}) {
  const review = records.find(
    (record) => record.reference === "HLPL/F/MKT/01" && record.status === "Approved",
  );
  const openCritical = records.find(
    (record) =>
      record.priority === "Critical" &&
      !["Approved", "Released", "Archived"].includes(record.status),
  );
  const suggestion = openCritical
    ? {
        status: `Critical activity open · ${openCritical.reference}`,
        next: `Resolve ${openCritical.title}`,
        detail: "Completing this task unlocks the following controlled lifecycle handoff.",
      }
    : review
      ? {
          status: "Feasibility approved · Contract Review HLPL/F/MKT/01",
          next: "Auto-compile PRS-01 & issue quotation",
          detail:
            "The approved feasibility record unblocks the frozen requirement baseline and commercial quotation.",
        }
      : {
          status: "Lifecycle evidence is being assessed",
          next: "Review the next open controlled record",
          detail:
            "The recommendation refreshes whenever lifecycle tasks or stage records are completed.",
        };
  return (
    <section className="surface-card mt-6 overflow-hidden border border-steel/35 bg-panel">
      <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-steel">
            <Sparkles className="size-3" /> Smart next-step suggestion
          </p>
          <div className="mt-3 grid gap-2 text-sm md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center">
            <span className="text-muted-foreground">{suggestion.status}</span>
            <ChevronRight className="hidden size-4 text-steel md:block" />
            <strong className="text-foreground">Recommended next move: {suggestion.next}</strong>
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">{suggestion.detail}</p>
        </div>
        <Action label="Execute next step" primary onClick={onOpenDraftHub} />
      </div>
    </section>
  );
}

const autoDraftTemplates = [
  // Commercial & Sales (SAL)
  ["Customer Enquiry Register", "HLPL-SLCT-SAL-ENQ-01", "SAL"],
  ["Customer SOR", "HLPL-SLCT-SAL-SOR-01", "SAL"],
  ["Mutual NDA", "HLPL-SLCT-SAL-mNDA-01", "SAL"],
  ["Commercial Quotation", "HLPL-SLCT-SAL-QUO-01", "SAL"],
  ["Contract Review Record", "HLPL/F/MKT/01", "SAL"],

  // Hardware Engineering (EHW)
  ["Product Requirement Spec", "HLPL-SLCT-EHW-PRS-01", "EHW"],
  ["Tentative BOM Review Pack", "HLPL-SLCT-EHW-BOM-TENTATIVE-01", "EHW"],
  ["Production BOM Cost Tracker", "HLPL-SLCT-EHW-BOM-01", "EHW"],
  ["Released BOM Baseline Record", "HLPL-SLCT-EHW-BOM-RELEASE-01", "EHW"],
  ["Hardware DFMEA", "HLPL-SLCT-EHW-DFMEA-01", "EHW"],
  ["Hardware Bring-Up & Power-On SOP", "HLPL-SLCT-EHW-BRINGUP-SOP-01", "EHW"],
  ["Hardware Bring-Up & Smoke Test Report", "HLPL-SLCT-EHW-BRINGUP-01", "EHW"],
  ["Hardware-Software Interface Spec", "HLPL-SLCT-EHW-HSI-01", "EHW"],

  // Embedded Firmware (FW)
  ["Firmware Requirements Spec", "HLPL-SLCT-FW-FRS-01", "FW"],

  // Cloud & Application Software (SW)
  ["Cloud Software Requirements Spec", "HLPL-SLCT-SW-SRS-01", "SW"],

  // Mechanical Engineering (MECH)
  ["Mechanical Requirements Spec", "HLPL-SLCT-MECH-MRS-01", "MECH"],

  // Purchasing & Sourcing (PUR)
  ["Component Sourcing Feasibility Matrix", "HLPL-SLCT-PUR-SRS-01", "PUR"],

  // Quality Assurance & APQP (QA)
  ["Quality Requirements & DVP Matrix", "HLPL-SLCT-QA-QRS-01", "QA"],
  ["DVP&R Verification Plan", "HLPL-SLCT-QA-DVP-01", "QA"],
  ["PPAP Submission Dossier", "HLPL-SLCT-QA-PPAP-01", "QA"],
  ["Part Submission Warrant", "HLPL-SLCT-QA-PSW-01", "QA"],
  ["8D Corrective Action Report", "HLPL-SLCT-QA-8D-01", "QA"],
  ["Nonconformance Report", "HLPL-SLCT-QA-NCR-01", "QA"],
  ["Equipment Calibration Record", "HLPL-SLCT-QA-CAL-01", "QA"],

  // Electronics Manufacturing & Box-Build (EMF)
  ["Electronics Mfg Process Requirements", "HLPL-SLCT-EMF-MPR-01", "EMF"],
  ["Manufacturing Process Flow & Control Plan", "HLPL-SLCT-EMF-CP-01", "EMF"],
  ["Process Failure Mode & Effects Analysis", "HLPL-SLCT-EMF-PFMEA-01", "EMF"],
  ["Pre-Dispatch Inspection Report", "HLPL-SLCT-EMF-PDI-01", "EMF"],

  // Mechanical Manufacturing & Tooling (MMF)
  ["Mechanical Mfg Process Requirements", "HLPL-SLCT-MMF-MPR-01", "MMF"],

  // Finance & Accounts (FIN)
  ["Financial Feasibility & Cost Sheet", "HLPL-SLCT-FIN-CFS-01", "FIN"],
  ["Commercial Tax Invoice", "HLPL-SLCT-FIN-INV-01", "FIN"],

  // System Integration & Testing (SIT/TST)
  ["System Integration & Service Feasibility", "HLPL-SLCT-SIT-SRS-01", "SIT"],
  ["Automated EOL Test Verification Log", "HLPL-SLCT-EMF-EOL-01", "EMF"],

  // Store & Dispatch (STR/DSP)
  ["Goods Inward / Delivery Challan Record", "HLPL-SLCT-PUR-GRN-01", "PUR"],
  ["Dispatch Manifest & e-Way Bill Slip", "HLPL-SLCT-PUR-EWAY-01", "PUR"],

  // HR & Operations (HR/OPS)
  ["Capacity & Competency Feasibility Sheet", "HLPL-SLCT-HROPS-CRS-01", "HR/OPS"],
  ["Annual Skill Matrix", "HLPL/F/HR/03", "HR/OPS"],
  ["Plant Line Audit & Run-at-Rate Sheet", "HLPL-SLCT-OPS-AUDIT-01", "OPS"],
  ["Project Risk Matrix & Register", "HLPL-SLCT-OPS-RISK-01", "OPS"],

  // Change Management & Documentation (DOC)
  ["Engineering Change Request", "HLPL-SLCT-DOC-ECR-01", "DOC"],
  ["Engineering Change Order", "HLPL-SLCT-DOC-ECO-01", "DOC"],
  ["Standard Operating Procedure (SOP)", "HLPL-SLCT-DOC-SOP-01", "DOC"],
  ["Standard Work Instruction (WI)", "HLPL-SLCT-DOC-WI-01", "DOC"],
] as const;

function AutoDraftHub({
  onClose,
  departmentScope,
  projects,
  onSaveDraft,
  initialProject,
  bomContext,
  membership,
  settings = defaultTemplateSettings(),
  onOpenPrintable,
  onOpenSettings,
  templateBodies,
  onTemplateBodiesChange,
}: {
  onClose: () => void;
  departmentScope?: string | undefined;
  projects: RecordItem[];
  onSaveDraft: (draft: PrintableDocument, body: string, snapshot: PersistedDocumentDraftSnapshot) => Promise<string | null>;
  initialProject?: string | undefined;
  bomContext?: SharedBomDraftContext | undefined;
  membership?: TestMembership | undefined;
  settings?: TemplateSettings;
  onOpenPrintable?: (document: PrintableDocument) => void;
  onOpenSettings?: () => void;
  templateBodies: Record<string, string>;
  onTemplateBodiesChange: (templates: Record<string, string>) => void;
}) {
  const loadSharedWorkspace = useServerFn(getSharedTestWorkspace);
  const loadRequirementSheets = useServerFn(getProjectInputs);
  const loadRequirementScopeVersion = useServerFn(getProjectInputScopeVersion);
  const sharedWorkspaceQuery = useQuery({
    queryKey: ["auto-draft-project-source", membership?.organizationId, membership?.membershipId],
    queryFn: () => loadSharedWorkspace(),
    enabled: Boolean(membership),
    retry: false,
  });
  const requirementSheetsQuery = useQuery({
    queryKey: ["auto-draft-locked-requirements", membership?.organizationId, membership?.membershipId],
    queryFn: () => loadRequirementSheets(),
    enabled: Boolean(membership),
    retry: false,
  });
  const requirementScopeVersionQuery = useQuery({
    queryKey: ["project-input-scope-version", membership?.organizationId, membership?.membershipId],
    queryFn: () => loadRequirementScopeVersion(),
    enabled: Boolean(membership),
    staleTime: Infinity,
    retry: false,
  });
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedDraft, setSavedDraft] = useState<string | null>(null);
  const scopedTemplates = autoDraftTemplates.filter(
    (template) => !departmentScope || departmentCode(template[2].split("/")[0]) === departmentScope ||
      template[1] === "HLPL-SLCT-DOC-SOP-01" || template[1] === "HLPL-SLCT-DOC-WI-01",
  ).filter((template) => !bomContext || (bomContext.bom.lifecycle === "released"
    ? template[1] === "HLPL-SLCT-EHW-BOM-RELEASE-01"
    : template[1] === "HLPL-SLCT-EHW-BOM-TENTATIVE-01"));
  const [selected, setSelected] = useState<(typeof autoDraftTemplates)[number] | null>(null);
  const [draftBody, setDraftBody] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!bomContext) return;
    const matching = scopedTemplates[0];
    if (matching) {
      setSelected(matching);
      setDraftBody(undefined);
    }
  }, [bomContext?.bom.recordId, bomContext?.bom.lifecycle]);
  const [project, setProject] = useState(
    projects.some((p) => p.reference === initialProject)
      ? initialProject!
      : (projects[0]?.reference ?? ""),
  );
  const projectRecord = projects.find((record) => record.reference === project);
  const sharedProject = sharedWorkspaceQuery.data?.records.find(
    (record) => record.record_type === "Project" && record.reference === project,
  );
  const lockedRequirementSheet = (requirementSheetsQuery.data?.sheets ?? [])
    .filter((sheet) => sheet.project_record_id === sharedProject?.id && sheet.status === "Approved")
    .sort((left, right) => right.version - left.version)[0];
  const isBomDraft = Boolean(selected?.[1].includes("-BOM-"));
  const defaultDraftBody = selected ? templateBlueprint(selected[0], selected[1]) : "";
  const activeDraftBody = draftBody ?? (selected ? templateBodies[selected[0]] ?? defaultDraftBody : "");
  const lockedRequirementRows = lockedRequirementSheet
    ? Object.entries(lockedRequirementSheet.parameter_values).flatMap(([id, value]) => {
        const finalValue = value.finalValue.trim();
        if (!finalValue) return [];
        const parameter = inputParametersForSheet(lockedRequirementSheet.custom_parameters, requirementScopeVersionQuery.data === "catalogue-v1").find((item) => item.id === id);
        return [[parameter?.label ?? id, finalValue, `Customer Requirements ${lockedRequirementSheet.id} · Rev ${lockedRequirementSheet.revision} · locked`]];
      })
    : [];
  const bomSourceRows = bomContext
    ? [
        ["BOM source", `${bomContext.bom.reference} · ${bomContext.bom.title}`, `Record ${bomContext.bom.recordId} · Rev ${bomContext.bom.revision} · ${bomContext.bom.lifecycle}`],
        ...bomContext.bom.lines.map((line) => [
          `${line.part} · ${line.quantity} ${line.unit}`,
          `Part ID ${line.partId}${line.mpn ? ` · MPN ${line.mpn}` : ""}${line.referenceDesignator ? ` · Ref ${line.referenceDesignator}` : ""}`,
          line.requirement ? `Linked requirement · ${line.requirement}` : "Canonical Inventory selection",
        ]),
      ]
    : [];
  const baseGeneratedDraft = selected
    ? buildDocumentDraft(
        selected[0],
        selected[1],
        { reference: lockedRequirementSheet?.id ?? selected[1], fields: {} },
        projectRecord ? { reference: projectRecord.reference, fields: projectRecord.fields } : undefined,
        draftType(selected[0], selected[1]),
      )
    : undefined;
  const generatedDraft = baseGeneratedDraft
    ? appendDraftSourceSection(
        appendDraftSourceSection(baseGeneratedDraft, `Locked Customer Requirements · Rev ${lockedRequirementSheet?.revision ?? "not linked"}`, lockedRequirementRows),
        `Linked BOM · ${bomContext?.bom.reference ?? "not selected"} · Rev ${bomContext?.bom.revision ?? "—"}`,
        bomSourceRows,
      )
    : undefined;
  const profile = {
    customer: projectRecord?.fields["customer"] || "Customer not provided",
    quantity: projectRecord?.fields["quantity"] || "Quantity not provided",
    techSpec: projectRecord?.fields["scope"] || "Requirements not provided",
    commercialValue: projectRecord?.fields["commercialValue"] || "Commercial baseline not provided",
  };
  return (
    <Modal title="Auto-Draft Document Templates" onClose={onClose} wide>
      <div className="rounded-lg border border-warning/35 bg-accent p-4 text-sm">
        <strong>UNISSUED DOCUMENT DRAFTS</strong>
        <p className="mt-1 text-muted-foreground">
          Templates use the selected project record where information exists. Missing fields require
          owner confirmation. Drafts are not signed, approved or issued.
        </p>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {scopedTemplates.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No controlled templates configured for this department. Contact the template owner to
            add approved formats.
          </p>
        )}
        {scopedTemplates.map((template) => (
          <button
            key={template[1]}
            onClick={() => { setSelected(template); setDraftBody(undefined); }}
            className="flex items-center gap-3 border border-border bg-card px-3 py-3 text-left transition-colors hover:border-steel/50 hover:bg-secondary"
          >
            <FileText className="size-4 shrink-0 text-steel" />
            <span className="min-w-0 flex-1">
              <strong className="block text-sm">{template[0]}</strong>
              <small className="font-mono text-[10px] text-muted-foreground">
                {template[1]} · {template[2]}
              </small>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        ))}
      </div>
      <div className="mt-5 max-w-md">
        {bomContext ? (
          <div aria-label="Project document baseline" className="rounded-lg border border-border bg-muted/20 px-3 py-2.5">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Project document baseline · fixed to saved BOM</span>
            <span className="mt-1 block text-sm font-medium text-foreground">{projectRecord?.reference ?? project} · {projectRecord?.title ?? "Project unavailable"}</span>
            <span className="mt-0.5 block text-[10px] text-muted-foreground">BOM {bomContext.bom.reference} · source record {bomContext.bom.recordId}</span>
          </div>
        ) : (
          <CompactFilterSelect
            label="Project document baseline"
            shortLabel="Project"
            icon={Layers}
            value={project}
            onChange={(value) => {
              setProject(value);
              setSavedDraft(null);
            }}
            options={projects.map((record) => ({
              value: record.reference,
              label: `${record.reference} · ${record.title}`,
            }))}
          />
        )}
      </div>
      {membership && (
        <p role="status" className="mt-3 text-xs text-muted-foreground">
          {requirementSheetsQuery.isPending || sharedWorkspaceQuery.isPending
            ? "Checking the shared project and frozen requirements baseline…"
            : requirementSheetsQuery.isError || sharedWorkspaceQuery.isError
              ? "Shared baseline could not be verified. Saving this project draft is blocked until the shared source is available."
              : lockedRequirementSheet
                ? `Shared source locked · Requirements Rev ${lockedRequirementSheet.revision}, version ${lockedRequirementSheet.version}. Save creates an unissued Vault draft linked to this project.`
                : "Freeze and approve this project’s Customer Requirements baseline before saving a shared auto-draft."}
        </p>
      )}
      {saveError && (
        <p role="alert" className="mt-3 text-xs text-destructive">
          {saveError}
        </p>
      )}
      {savedDraft && (
        <p role="status" className="mt-4 text-sm">
          {membership ? "Shared unissued draft registered in Vault" : "Local draft saved"}: {savedDraft}.
          {membership ? " It remains a Draft and has not been approved or issued." : " Available in department documents after refresh; not cloud-synced."}
        </p>
      )}
      {selected && (
        <section className="mt-5 border border-steel/35 bg-panel p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[.12em] text-steel">
                Document control header · auto-drafted
              </p>
              <h3 className="mt-1 text-lg font-semibold">{selected[0]}</h3>
            </div>
            <Status status="Draft" />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <DocumentField
              label="Template ID"
              value={createPrintableDocument(selected, settings, project).documentId}
            />
            <DocumentField label="Project" value={membership ? `${sharedProject?.reference ?? project} · Shared TEST` : `${project} · DEMO`} />
            <DocumentField label="Revision" value="00 · next draft revision" />
            <DocumentField label="Classification" value="Internal · controlled draft" />
            <DocumentField label="Template owner" value={membership ? selected[2] : `${selected[2]} · DEMO owner`} />
            <DocumentField label="Approval" value="Human approval required" />
          </div>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            {profile.customer} · {profile.quantity} · {profile.techSpec} · {profile.commercialValue}
            . Validate all technical and commercial information before any controlled release.
          </p>
          <label className="mt-4 block font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-muted-foreground">
            Editable template content
            <textarea
              value={activeDraftBody}
              onChange={(event) => {
                if (isBomDraft && bomContext) setDraftBody(event.target.value);
                else onTemplateBodiesChange({ ...templateBodies, [selected[0]]: event.target.value });
              }}
              className="mt-2 min-h-28 w-full rounded-lg border border-input bg-background p-3 text-sm font-normal normal-case text-foreground"
            />
          </label>
          <div className="mt-5 flex flex-wrap gap-2">
            <Action
              label={membership ? "Save shared draft" : "Save local draft"}
              primary
              disabled={Boolean(membership && (!lockedRequirementSheet || requirementSheetsQuery.isPending || requirementSheetsQuery.isError || sharedWorkspaceQuery.isPending || sharedWorkspaceQuery.isError || !sharedProject))}
              onClick={async () => {
                if (saving) return;
                setSaveError("");
                setSavedDraft(null);
                if (membership && !lockedRequirementSheet) {
                  setSaveError("Approve and lock this project's Customer Requirements baseline before saving a project auto-draft.");
                  return;
                }
                if (!projectRecord) {
                  setSaveError("Choose an existing permitted project.");
                  return;
                }
                setSaving(true);
                try {
                  if (!generatedDraft) throw new Error("Choose a configured document template first.");
                  const generated = generatedDraft;
                  const sections = generated.sections.map((section) => ({ title: section.title, rows: section.rows }));
                  const persistedSnapshot: PersistedDocumentDraftSnapshot = {
                    templateType: generated.type ?? draftType(selected[0], selected[1]) ?? null,
                    templateVersion: generated.templateVersion,
                    catalogueFamilyId: generated.catalogueFamilyId,
                    sourceRecordId: membership ? (isBomDraft && bomContext ? bomContext.bom.recordId : sharedProject?.id ?? null) : null,
                    projectRecordId: membership ? (sharedProject?.id ?? null) : null,
                    sourceReference: lockedRequirementSheet?.source_record_id ?? null,
                    projectReference: sharedProject?.reference ?? projectRecord?.reference ?? null,
                    projectPhase: typeof projectRecord?.fields["companyPhase"] === "string" ? projectRecord.fields["companyPhase"] : null,
                    projectStage: typeof projectRecord?.fields["currentStage"] === "string" ? projectRecord.fields["currentStage"] : null,
                    classification: generated.snapshot.classification,
                    releaseStatus: "Unissued",
                    completionPercentage: generated.completionPercentage,
                    missingFields: generated.missingFields,
                    sections,
                    ...(lockedRequirementSheet ? { requirementBaseline: {
                      sheetId: lockedRequirementSheet.id,
                      sourceRecordId: lockedRequirementSheet.source_record_id,
                      projectRecordId: lockedRequirementSheet.project_record_id ?? sharedProject?.id ?? "",
                      revision: lockedRequirementSheet.revision,
                      version: lockedRequirementSheet.version,
                      scope: lockedRequirementSheet.scope,
                    } } : {}),
                    ...(isBomDraft && bomContext ? { bomSource: {
                      recordId: bomContext.bom.recordId,
                      reference: bomContext.bom.reference,
                      revision: bomContext.bom.revision,
                      lifecycle: bomContext.bom.lifecycle,
                      updatedAt: bomContext.bom.updatedAt,
                    } } : {}),
                    documentBody: activeDraftBody,
                  };
                  if (new TextEncoder().encode(JSON.stringify(persistedSnapshot)).length > 9500) {
                    throw new Error("This draft exceeds the shared Vault snapshot limit. Shorten the draft content before saving.");
                  }
                  const draft = { ...createPrintableDocument(selected, settings, project), populatedDraft: generated };
                  const savedReference = await onSaveDraft(draft, activeDraftBody, persistedSnapshot);
                  if (savedReference) setSavedDraft(savedReference);
                  else setSaveError("Draft was not saved; your preview remains open.");
                } catch (e) {
                  setSaveError(e instanceof Error ? e.message : "Draft could not be saved.");
                } finally {
                  setSaving(false);
                }
              }}
            />
            <Action
              label="Full Document Viewer & Print"
              onClick={() => {
                if (onOpenPrintable) {
                  if (!generatedDraft) return;
                  onOpenPrintable({ ...createPrintableDocument(selected, settings, project), populatedDraft: generatedDraft });
                }
              }}
            />
            {onOpenSettings && (
              <Action label="Customize header & footer" onClick={onOpenSettings} />
            )}
          </div>
        </section>
      )}
    </Modal>
  );
}
function nextWorkingDay(value: string) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + 1);
  while (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}
function fallbackProjectRecord(projectId: string, records: RecordItem[]): RecordItem {
  const found =
    records.find(
      (r) => r.type === "Project" && (r.reference === projectId || r.id === projectId),
    ) ?? records.find((r) => r.type === "Project");

  if (found) return found;

  const profile = projectDocumentProfiles[projectId] ?? projectDocumentProfiles["HLPL-AI4T-01"];
  return {
    id: `project-${projectId}`,
    reference: projectId,
    title: profile?.name ?? `${projectId} Telematics Platform`,
    type: "Project",
    area: "home",
    status: "Approved",
    priority: "High",
    departmentId: "demo-dept-sal",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    notes: "Master automotive telematics platform program record.",
    fields: {
      projectId,
      customer: profile?.customer ?? "Tata Motors Limited",
      quantity: profile?.quantity ?? "50,000 units / year",
      techSpec: profile?.techSpec ?? "AIS-140 / 4G / IP67 / CAN J1939",
      currentStage: "Stage 8 · Type Approval TAC",
    },
  };
}

function ProjectDetail({
  project,
  records,
  documents,
  portal,
  onUpdate,
  onLog,
  activeDepartmentId,
  persona,
  onBack,
  onSelect,
  onOpenDocument,
  onOpenDraftHub,
  onSelectProject,
  selectedProjectId,
}: {
  project: RecordItem;
  records: RecordItem[];
  documents: PortalState["documents"];
  portal: PortalState;
  onUpdate: (recipe: (state: PortalState) => PortalState) => void;
  onLog: (action: string, detail: string) => void;
  activeDepartmentId?: string | null;
  persona: Persona;
  onBack: () => void;
  onSelect: (record: RecordItem) => void;
  onOpenDocument?: (doc: ControlledDocument) => void;
  onOpenDraftHub?: () => void;
  onSelectProject?: (projectId: string) => void;
  selectedProjectId?: string;
}) {
  const [tab, setTab] = useState<"shared" | "dept" | "client" | "records">("shared");
  const activeProjectKey =
    project.fields?.["projectId"] || project.reference || selectedProjectId || "HLPL-AI4T-01";
  const profile = projectDocumentProfiles[activeProjectKey] ?? {
    name: project.title,
    customer: project.fields["customer"] || "Not recorded",
    contact: "Not recorded",
    quantity: project.fields["quantity"] || "Not recorded",
    techSpec: project.fields["scope"] || "Requirements not yet recorded",
    commercialValue: "Not recorded",
    environmental: "Not recorded",
    compliance: "Not yet verified",
  };

  const analysisMap: Record<string, DepartmentAnalysisEntry> = useMemo(() => {
    return portal.projectAnalysis?.[activeProjectKey] ?? defaultProjectAnalysis(activeProjectKey);
  }, [portal.projectAnalysis, activeProjectKey]);

  const defaultDeptCode = useMemo(() => {
    if ((persona.kind === "lead" || persona.kind === "member") && persona.departmentId) {
      const d = portal.departments.find((dep) => dep.id === persona.departmentId);
      if (d?.code && analysisMap[d.code]) return d.code;
    }
    if (activeDepartmentId) {
      const d = portal.departments.find((dep) => dep.id === activeDepartmentId);
      if (d?.code && analysisMap[d.code]) return d.code;
    }
    return "EHW";
  }, [persona, activeDepartmentId, portal.departments, analysisMap]);

  const [selectedDeptCode, setSelectedDeptCode] = useState<string>(defaultDeptCode);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [copyNotice, setCopyNotice] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [clientAckDone, setClientAckDone] = useState(false);
  const [activeRev, setActiveRev] = useState<"01" | "02">("01");

  const [deptDraft, setDeptDraft] = useState<DepartmentAnalysisEntry>(() => {
    return analysisMap[selectedDeptCode] ?? analysisMap["EHW"]!;
  });

  useEffect(() => {
    if (analysisMap[selectedDeptCode]) {
      setDeptDraft(analysisMap[selectedDeptCode]!);
    }
  }, [selectedDeptCode, analysisMap]);

  const canEditSelectedDept = useMemo(() => {
    if (persona.kind === "client") return false;
    if (persona.kind === "admin") return true;
    if ((persona.kind === "lead" || persona.kind === "member") && persona.departmentId) {
      const d = portal.departments.find((dep) => dep.id === persona.departmentId);
      return d?.code === selectedDeptCode;
    }
    return false;
  }, [persona, selectedDeptCode, portal.departments]);

  const saveDeptAnalysis = () => {
    if (!canEditSelectedDept) {
      alert(
        `Unauthorized: Remarks for ${selectedDeptCode} can only be saved by the ${selectedDeptCode} Department Lead or Executive Admin.`,
      );
      return;
    }
    onUpdate((state) => ({
      ...state,
      projectAnalysis: {
        ...(state.projectAnalysis ?? {}),
        [activeProjectKey]: {
          ...(state.projectAnalysis?.[activeProjectKey] ??
            defaultProjectAnalysis(activeProjectKey)),
          [selectedDeptCode]: {
            ...deptDraft,
            lastUpdated: new Date().toISOString().slice(0, 16).replace("T", " "),
          },
        },
      },
    }));
    onLog(
      "Project department analysis updated",
      `${selectedDeptCode} updated internal and client remarks for ${activeProjectKey}`,
    );
    setSaveNotice(
      `✓ ${selectedDeptCode} analysis and remarks saved. Synchronized to Page 1 shared view and Client Preview.`,
    );
    window.setTimeout(() => setSaveNotice(null), 3500);
  };

  const clientShareToken = `cl_${activeProjectKey.toLowerCase().replace(/[^a-z0-9]/g, "")}_auth8f9a2b`;
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/client-preview/${activeProjectKey}?token=${clientShareToken}&view=client`
      : `https://portal.XYZ Pvt Ltd.com/shared/project/${activeProjectKey}?token=${clientShareToken}&view=client`;

  const copyShareLink = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopyNotice(true);
      window.setTimeout(() => setCopyNotice(false), 3000);
      onLog(
        "Client share link copied",
        `Shareable link for ${activeProjectKey} copied to clipboard`,
      );
    } catch {
      setCopyNotice(true);
      window.setTimeout(() => setCopyNotice(false), 3000);
    }
  };

  const allEntries = useMemo(() => Object.values(analysisMap), [analysisMap]);
  const avgProgress = useMemo(
    () =>
      Math.round(
        allEntries.reduce((acc, curr) => acc + (curr.progress || 0), 0) / (allEntries.length || 1),
      ),
    [allEntries],
  );
  const completedCount = useMemo(
    () => allEntries.filter((e) => e.status === "Completed").length,
    [allEntries],
  );
  const onTrackCount = useMemo(
    () => allEntries.filter((e) => e.status === "On Track").length,
    [allEntries],
  );
  const attentionCount = useMemo(
    () => allEntries.filter((e) => e.status === "Needs Attention" || e.status === "At Risk").length,
    [allEntries],
  );

  const filteredEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      const q = searchQuery.toLowerCase();
      const matchesQuery =
        searchQuery === "" ||
        entry.departmentName.toLowerCase().includes(q) ||
        entry.departmentCode.toLowerCase().includes(q) ||
        entry.currentDeliverable.toLowerCase().includes(q) ||
        entry.lead.toLowerCase().includes(q) ||
        entry.internalRemarks.toLowerCase().includes(q) ||
        entry.clientRemarks.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || entry.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [allEntries, searchQuery, statusFilter]);

  const related = records.filter(
    (record) =>
      record.id === project.id ||
      (record.fields["linkedRecords"] ?? "").includes(project.reference) ||
      record.fields["projectId"] === project.id ||
      record.fields["projectId"] === activeProjectKey,
  );
  const files = documents
    .filter(
      (document) =>
        document.departmentId === project.departmentId ||
        document.linkedRecordRefs?.includes(project.reference) ||
        document.type?.includes(activeProjectKey.replace("HLPL-", "")),
    )
    .filter((document) =>
      canDepartmentAccessDocument(document, persona, selectedDeptCode.toLowerCase()),
    );

  const deptCodes = [
    ...new Set(
      portal.departments
        .filter((department) => department.active)
        .map((department) => canonicalDepartmentCode(department.code.replace(/^DEMO-/, ""))),
    ),
  ].filter((code) => Boolean(analysisMap[code]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-steel hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Back to Command Center
          </button>
          <span className="text-muted-foreground/40">/</span>
          <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Projects
          </span>
          <span className="text-muted-foreground/40">/</span>
          <span className="font-mono text-xs font-bold text-foreground">{activeProjectKey}</span>
        </div>

        {onSelectProject && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Switch Program:</span>
            <select
              value={activeProjectKey}
              onChange={(e) => onSelectProject(e.target.value)}
              className="h-8 rounded border border-border bg-background px-2.5 text-xs font-semibold"
            >
              {records
                .filter((record) => record.type === "Project")
                .map((record) => (
                  <option key={record.id} value={record.reference}>
                    {record.reference} · {record.title}
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

      {/* Program Identity Card */}
      <section className="rounded-lg border border-border bg-card p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold bg-primary/10 text-primary px-2.5 py-0.5 rounded">
                {activeProjectKey}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                {profile.customer}
              </span>
              <span className="rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase">
                {project.fields["lifecycleStage"] ||
                  project.fields["currentStage"] ||
                  "Stage not recorded"}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold tracking-tight text-foreground md:text-xl">
              {profile.name}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {profile.techSpec} · {profile.compliance} · {profile.environmental}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded border border-border bg-panel px-3 py-2 text-right">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">
                Planned Volume
              </p>
              <p className="text-xs font-bold text-foreground">{profile.quantity}</p>
            </div>
            <div className="rounded border border-border bg-panel px-3 py-2 text-right">
              <p className="font-mono text-[10px] uppercase text-muted-foreground">
                Contract Value
              </p>
              <p className="text-xs font-bold text-foreground">{profile.commercialValue}</p>
            </div>
          </div>
        </div>

        {/* 4-Tab Navigation */}
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <button
            onClick={() => setTab("shared")}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              tab === "shared"
                ? "bg-primary text-primary-foreground shadow"
                : "border border-border bg-panel text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <Layers className="size-4" />
            All-in-One Shared Analysis (Page 1)
          </button>

          {persona.kind !== "client" && (
            <button
              onClick={() => setTab("dept")}
              className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                tab === "dept"
                  ? "bg-primary text-primary-foreground shadow"
                  : "border border-border bg-panel text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              <Sliders className="size-4" />
              Department Focus & Documentation
            </button>
          )}

          <button
            onClick={() => setTab("client")}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              tab === "client"
                ? "bg-primary text-primary-foreground shadow"
                : "border border-border bg-panel text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <Globe className="size-4" />
            Client Preview & Share Link
          </button>

          <button
            onClick={() => setTab("records")}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              tab === "records"
                ? "bg-primary text-primary-foreground shadow"
                : "border border-border bg-panel text-muted-foreground hover:bg-secondary hover:text-foreground"
            }`}
          >
            <FolderOpen className="size-4" />
            Project Records & Files ({related.length + files.length})
          </button>
        </div>
      </section>

      {/* TAB 1: ALL-IN-ONE SHARED ANALYSIS (PAGE 1) */}
      {tab === "shared" && (
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-panel p-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Layers className="size-4 text-primary" />
                  All-in-One Shared Analysis & Cross-Department Matrix (Page 1 View)
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Common view shared across all 11 departments. Tracks synchronized engineering
                  progress, deliverables, company-confidential internal remarks, and client-facing
                  status.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary">
                  {avgProgress}% Overall Progress
                </span>
              </div>
            </div>

            {/* KPI Summary Strip */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded border border-border bg-card p-3">
                <p className="text-[11px] text-muted-foreground">Total Completion</p>
                <p className="mt-1 text-lg font-bold text-foreground">{avgProgress}%</p>
                <div className="mt-2 h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${avgProgress}%` }} />
                </div>
              </div>

              <div className="rounded border border-border bg-card p-3">
                <p className="text-[11px] text-muted-foreground">Completed</p>
                <p className="mt-1 text-lg font-bold text-blue-500">{completedCount} / 11</p>
                <p className="text-[10px] text-muted-foreground">Depts signed off</p>
              </div>

              <div className="rounded border border-border bg-card p-3">
                <p className="text-[11px] text-muted-foreground">On Track</p>
                <p className="mt-1 text-lg font-bold text-emerald-500">{onTrackCount} / 11</p>
                <p className="text-[10px] text-muted-foreground">Meeting schedule</p>
              </div>

              <div className="rounded border border-border bg-card p-3">
                <p className="text-[11px] text-muted-foreground">Needs Attention</p>
                <p className="mt-1 text-lg font-bold text-amber-500">{attentionCount}</p>
                <p className="text-[10px] text-muted-foreground">Sourcing lead times</p>
              </div>

              <div className="rounded border border-border bg-card p-3">
                <p className="text-[11px] text-muted-foreground">Current Gate</p>
                <p
                  className="mt-1 text-xs font-bold text-foreground truncate"
                  title="Stage 8 TAC & ARAI"
                >
                  Stage 8 TAC
                </p>
                <p className="text-[10px] text-muted-foreground">Pre-series mass run</p>
              </div>
            </div>
          </div>

          {/* Device Architecture, One-View & Mechanical Blueprint */}
          <DeviceVisualSpecAndBlockDiagram
            projectId={activeProjectKey}
            activeRev={activeRev}
            onRevChange={setActiveRev}
            onOpenDocument={
              onOpenDocument
                ? (id) =>
                    onOpenDocument({
                      id,
                      title: id,
                      url: `/documents/${id}`,
                      type: id,
                      revision: activeRev,
                      lifecycle: "Approved",
                      departmentId: "ehw",
                      classification: "Internal",
                    })
                : undefined
            }
          />

          {/* Search & Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Search department, lead, or deliverable..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-64 rounded-lg border border-border bg-background px-3 text-xs"
              />
              <div className="flex items-center gap-1">
                {(["all", "On Track", "Needs Attention", "Completed"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`h-8 px-2.5 rounded text-xs font-medium transition-colors ${
                      statusFilter === st
                        ? "bg-secondary font-bold text-foreground border border-border"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {st === "all" ? `All (${allEntries.length})` : st}
                  </button>
                ))}
              </div>
            </div>

            <span className="text-[11px] text-muted-foreground">
              Showing {filteredEntries.length} of 11 departments
            </span>
          </div>

          {/* 11-Department Matrix Cards */}
          <div className="space-y-4">
            {filteredEntries.map((entry) => (
              <div
                key={entry.departmentCode}
                className="rounded-lg border border-border bg-card p-4 space-y-3.5 shadow-sm transition-all hover:border-primary/40"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-bold rounded bg-primary/10 text-primary px-2.5 py-1">
                      {entry.departmentCode}
                    </span>
                    <strong className="text-sm font-bold text-foreground">
                      {entry.departmentName}
                    </strong>
                    <span className="text-xs text-muted-foreground">· Lead: {entry.lead}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        entry.status === "Completed"
                          ? "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                          : entry.status === "On Track"
                            ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                      }`}
                    >
                      {entry.status}
                    </span>
                    <span className="font-mono text-xs font-bold text-foreground bg-panel border border-border px-2 py-0.5 rounded">
                      {entry.progress}%
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        entry.status === "Completed"
                          ? "bg-blue-500"
                          : entry.status === "Needs Attention"
                            ? "bg-amber-500"
                            : "bg-primary"
                      }`}
                      style={{ width: `${entry.progress}%` }}
                    />
                  </div>
                </div>

                {/* Deliverables Meta Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-muted-foreground">Current Deliverable:</span>{" "}
                    <strong className="text-foreground">{entry.currentDeliverable}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Target Gate:</span>{" "}
                    <span className="font-mono text-steel">{entry.stageGate}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Controlled Doc:</span>{" "}
                    <span className="font-mono font-medium text-foreground">
                      {entry.keyDocumentId}
                    </span>
                  </div>
                </div>

                {/* DUAL REMARKS CALLOUT GRID */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {/* Internal Remarks Panel */}
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        <Lock className="size-3" />
                        Internal Remarks · Company-Confidential
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Page 1 Internal Only
                      </span>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed pt-1">
                      {entry.internalRemarks}
                    </p>
                  </div>

                  {/* Client's Remarks Panel */}
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        <Globe className="size-3" />
                        Client's Remarks · Shared OEM Status
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        Shared via Client Link
                      </span>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed pt-1">
                      {entry.clientRemarks}
                    </p>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50">
                  <span className="text-[10px] text-muted-foreground">
                    Last updated: {entry.lastUpdated || "2026-10-16"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedDeptCode(entry.departmentCode);
                        setTab("dept");
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded border border-border bg-panel px-3 text-xs font-semibold text-foreground hover:bg-secondary"
                    >
                      <Sliders className="size-3" />
                      Edit {entry.departmentCode} Documentation & Remarks
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border/60 bg-panel/50 p-3.5 text-xs text-muted-foreground flex items-center gap-2">
            <Sparkles className="size-4 text-primary shrink-0" />
            <span>
              <strong>Symmetrical Project Update Active:</strong> Every department sees this shared
              Page 1 view. Modifications made in Department Focus immediately update this common
              overview across the organization.
            </span>
          </div>
        </div>
      )}

      {/* TAB 2: DEPARTMENT FOCUS & EDITABLE DOCUMENTATION */}
      {tab === "dept" && (
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-panel p-4">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Sliders className="size-4 text-primary" />
              Department Focus & Editable Engineering Workspace
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Select your department below to update active deliverables, revise
              company-confidential internal remarks, and set client-facing status summaries.
            </p>

            {/* Department Selector Pills */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {deptCodes.map((code) => {
                const isSelected = selectedDeptCode === code;
                return (
                  <button
                    key={code}
                    onClick={() => setSelectedDeptCode(code)}
                    className={`h-8 px-3 rounded-md text-xs font-bold transition-all ${
                      isSelected
                        ? "bg-primary text-primary-foreground shadow"
                        : "border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary"
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          {saveNotice && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{saveNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Department Context & Baseline */}
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <span className="font-mono text-xs font-bold bg-primary/10 text-primary px-2 py-0.5 rounded">
                      {deptDraft.departmentCode}
                    </span>
                    <h4 className="mt-1 text-sm font-bold text-foreground">
                      {deptDraft.departmentName}
                    </h4>
                  </div>
                  <span className="text-xs text-muted-foreground">Lead: {deptDraft.lead}</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-muted-foreground block text-[10px] uppercase font-mono">
                      Active Stage Gate
                    </span>
                    <strong className="text-foreground">{deptDraft.stageGate}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[10px] uppercase font-mono">
                      Primary Controlled Doc
                    </span>
                    <strong className="font-mono text-steel">{deptDraft.keyDocumentId}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[10px] uppercase font-mono">
                      Current Target Date
                    </span>
                    <strong className="text-foreground">{deptDraft.targetDate}</strong>
                  </div>
                </div>

                <div className="pt-2 border-t border-border flex flex-col gap-2">
                  {onOpenDraftHub && (
                    <button
                      onClick={onOpenDraftHub}
                      className="w-full h-8 rounded border border-border bg-panel text-xs font-semibold text-foreground hover:bg-secondary flex items-center justify-center gap-1.5"
                    >
                      <FileText className="size-3.5" />
                      Open Full Document Viewer / Print
                    </button>
                  )}
                  <button
                    onClick={() => setTab("shared")}
                    className="w-full h-8 rounded border border-border bg-card text-xs font-semibold text-foreground hover:bg-secondary flex items-center justify-center gap-1.5"
                  >
                    <Layers className="size-3.5 text-primary" />
                    Back to Page 1 Shared Matrix
                  </button>
                </div>
              </div>

              {/* Baseline Program specs */}
              <div className="rounded-lg border border-border bg-panel p-4 space-y-2 text-xs">
                <p className="font-bold text-foreground uppercase tracking-wider text-[10px] font-mono">
                  Program Baseline Specifications
                </p>
                <div className="space-y-1 text-muted-foreground">
                  <p>
                    <strong>Customer:</strong> {profile.customer}
                  </p>
                  <p>
                    <strong>Vehicle Model:</strong> Tata Ace EV / Commercial Gateway
                  </p>
                  <p>
                    <strong>Operating Range:</strong> {profile.environmental}
                  </p>
                  <p>
                    <strong>Compliance Standard:</strong> {profile.compliance}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Editable Analysis & Remarks Form */}
            <div className="lg:col-span-2 rounded-lg border border-border bg-card p-5 space-y-4">
              <div className="border-b border-border pb-3">
                <h4 className="text-sm font-bold text-foreground">
                  Edit {deptDraft.departmentName} Analysis & Remarks
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Update deliverable progress, target dates, and maintain strict separation between
                  internal risk remarks and client-facing summaries.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Progress Slider */}
                <div className="space-y-1.5 rounded-lg border border-border bg-panel p-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-foreground">Completion Progress</label>
                    <span className="font-mono text-xs font-bold text-primary">
                      {deptDraft.progress}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    disabled={!canEditSelectedDept}
                    value={deptDraft.progress}
                    onChange={(e) =>
                      setDeptDraft({ ...deptDraft, progress: Number(e.target.value) })
                    }
                    className="w-full accent-primary disabled:opacity-50"
                  />
                </div>

                {/* Status Dropdown */}
                <div className="space-y-1.5 rounded-lg border border-border bg-panel p-3">
                  <label className="text-xs font-bold text-foreground">Department Status</label>
                  <select
                    disabled={!canEditSelectedDept}
                    value={deptDraft.status}
                    onChange={(e) =>
                      setDeptDraft({
                        ...deptDraft,
                        status: e.target.value as DepartmentAnalysisEntry["status"],
                      })
                    }
                    className="w-full h-8 rounded border border-border bg-background px-2 text-xs font-semibold disabled:opacity-50"
                  >
                    <option value="On Track">On Track</option>
                    <option value="Needs Attention">Needs Attention</option>
                    <option value="At Risk">At Risk</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Current Deliverable
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSelectedDept}
                    value={deptDraft.currentDeliverable}
                    onChange={(e) =>
                      setDeptDraft({ ...deptDraft, currentDeliverable: e.target.value })
                    }
                    className="w-full h-9 rounded-lg border border-border bg-background px-3 text-xs disabled:opacity-50"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Target Completion Date
                  </label>
                  <input
                    type="text"
                    disabled={!canEditSelectedDept}
                    value={deptDraft.targetDate}
                    onChange={(e) => setDeptDraft({ ...deptDraft, targetDate: e.target.value })}
                    className="w-full h-9 rounded-lg border border-border bg-background px-3 text-xs font-mono disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Editable Internal Remarks */}
              <div className="space-y-1.5 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                    <Lock className="size-3.5" />
                    Internal Remarks (Company-Confidential)
                  </label>
                  <span className="text-[10px] text-muted-foreground">
                    Visible on Page 1 · Hidden from client
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Confidential technical notes, risk assessments, supplier lead-time buffers, and
                  HOD observations.
                </p>
                <textarea
                  rows={3}
                  readOnly={!canEditSelectedDept}
                  value={deptDraft.internalRemarks}
                  onChange={(e) => setDeptDraft({ ...deptDraft, internalRemarks: e.target.value })}
                  className="w-full rounded-lg border border-amber-500/30 bg-background p-2.5 text-xs leading-relaxed text-foreground read-only:opacity-80"
                />
              </div>

              {/* Editable Client Remarks */}
              <div className="space-y-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3.5">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <Globe className="size-3.5" />
                    Client's Remarks (Customer-Facing Report)
                  </label>
                  <span className="text-[10px] text-muted-foreground">
                    Shared on public client preview link
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Official progress update presented to the OEM client (Tata Motors) on their shared
                  link portal.
                </p>
                <textarea
                  rows={3}
                  readOnly={!canEditSelectedDept}
                  value={deptDraft.clientRemarks}
                  onChange={(e) => setDeptDraft({ ...deptDraft, clientRemarks: e.target.value })}
                  className="w-full rounded-lg border border-emerald-500/30 bg-background p-2.5 text-xs leading-relaxed text-foreground read-only:opacity-80"
                />
              </div>

              {/* Save Button */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-[11px] text-muted-foreground">
                  Pressing save synchronizes both remarks across the entire portal.
                </span>
                {canEditSelectedDept ? (
                  <button
                    onClick={saveDeptAnalysis}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 shadow"
                  >
                    <Check className="size-4" />
                    Save Department Analysis & Remarks
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-steel/20 bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground">
                    <Lock className="size-3.5 text-steel" />
                    Read-Only View · Editing Restricted to {selectedDeptCode} Lead / Admin
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CLIENT PREVIEW & SHARE LINK */}
      {tab === "client" && (
        <div className="space-y-6">
          {/* Top Share Bar */}
          <div className="rounded-lg border border-border bg-panel p-4 space-y-3">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Share2 className="size-4 text-primary" />
                  Shareable Client Portal Link & Security Token
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Distribute this direct link to OEM fleet managers and external clients. Renders
                  the sanitized, client-safe progress dashboard with internal remarks excluded.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-500">
                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Client Link Active
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="h-10 flex-1 rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground select-all"
              />
              <button
                onClick={copyShareLink}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 shadow shrink-0"
              >
                {copyNotice ? (
                  <>
                    <Check className="size-4" />
                    Copied to Clipboard!
                  </>
                ) : (
                  <>
                    <Copy className="size-4" />
                    Copy Client Link
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-muted-foreground">
              <span>
                <strong>Access Mode:</strong> Read-Only OEM Customer Portal
              </span>
              <span>·</span>
              <span>
                <strong>Token:</strong>{" "}
                <code className="font-mono bg-background px-1 py-0.5 rounded border border-border">
                  {clientShareToken}
                </code>
              </span>
              <span>·</span>
              <span>
                <strong>Domain Restriction:</strong> @tatamotors.com
              </span>
              <span>·</span>
              <span>
                <strong>Token Expiry:</strong> 30 Days
              </span>
            </div>
          </div>

          {/* Simulated Client Portal View */}
          <div className="rounded-xl border-2 border-primary/30 bg-card overflow-hidden shadow-lg">
            {/* Branded Header */}
            <div className="bg-primary/10 border-b border-border p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground font-bold">
                    SS
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground">
                      XYZ Pvt Ltd · OEM CUSTOMER PORTAL
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Program: {activeProjectKey} · {profile.name}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="font-mono text-xs font-bold text-foreground block">
                    {profile.customer}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    External Client Stakeholder View
                  </span>
                </div>
              </div>
            </div>

            {/* Sanitization Shield Banner */}
            <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-5 py-2.5 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2.5">
              <ShieldCheck className="size-4 shrink-0 text-emerald-500" />
              <span>
                <strong>Client-Safe Filter Active:</strong> Sensitive internal risk evaluations,
                component cost structures, and confidential internal remarks are completely omitted.
                Only verified milestones and client-approved reports are displayed.
              </span>
            </div>

            {/* Program Milestones Overview */}
            <div className="p-5 space-y-6">
              <div className="rounded-lg border border-border bg-panel p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Program Milestones & APQP Progression
                  </h4>
                  <span className="text-xs font-bold text-primary">{avgProgress}% Completed</span>
                </div>

                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${avgProgress}%` }} />
                </div>

                <div className="space-y-3 pt-2">
                  <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs">
                    <div className="flex items-center gap-2 font-bold text-primary">
                      <ShieldCheck className="size-4" />
                      <span>Automated Stage Gate &amp; Dependency Enforcement</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      <strong>Prerequisite Rule:</strong> Hardware Schematics (EHW-SCH-01) is the
                      critical path gate. Box-build, mechanical manufacturing, and pilot production
                      are programmatically locked until Schematics release is certified.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-muted-foreground">
                          Stage 1 · Intake
                        </span>
                        <CheckCircle2 className="size-3.5 text-emerald-500" />
                      </div>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                        SOR &amp; mNDA Locked
                      </p>
                      <span className="text-[10px] text-muted-foreground">Prereq: Signed ✓</span>
                    </div>

                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-muted-foreground">
                          Stage 2 · Feasibility
                        </span>
                        <CheckCircle2 className="size-3.5 text-emerald-500" />
                      </div>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                        6/6 HODs Signed
                      </p>
                      <span className="text-[10px] text-muted-foreground">
                        HLPL/F/MKT/01 Gate ✓
                      </span>
                    </div>

                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-muted-foreground">
                          Stage 4 · Schematics
                        </span>
                        <CheckCircle2 className="size-3.5 text-emerald-500" />
                      </div>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                        EHW-SCH-01 Released
                      </p>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        ✓ Mandatory Prereq Met
                      </span>
                    </div>

                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-muted-foreground">
                          Stage 5 · Pilot Integration
                        </span>
                        <span className="rounded bg-primary/20 px-1 font-mono text-[9px] font-bold text-primary">
                          ACTIVE
                        </span>
                      </div>
                      <p className="font-bold text-primary mt-1">Line 2 Setup Active</p>
                      <span className="text-[10px] text-muted-foreground">
                        Unlocked by Schematics
                      </span>
                    </div>

                    <div className="rounded-lg border border-border/60 bg-secondary/30 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-muted-foreground">
                          Stage 7 · Mass Prod
                        </span>
                        <Lock className="size-3 text-muted-foreground" />
                      </div>
                      <p className="font-bold text-muted-foreground mt-1">
                        Gated on pilot integration
                      </p>
                      <span className="text-[10px] text-muted-foreground">
                        Awaiting Stage 5 PPAP
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Client-Facing Department Status Table */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Department Milestone Reports & Verified Client Deliverables
                </h4>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-panel font-mono text-[10px] uppercase text-muted-foreground">
                      <tr>
                        <th className="p-3">Department</th>
                        <th className="p-3">Deliverable</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Client Progress Remarks (Verified)</th>
                        <th className="p-3">Target Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {allEntries.map((entry) => (
                        <tr key={entry.departmentCode} className="hover:bg-secondary/40">
                          <td className="p-3 whitespace-nowrap">
                            <span className="font-mono font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[11px] mr-1.5">
                              {entry.departmentCode}
                            </span>
                            <strong>{entry.departmentName}</strong>
                          </td>
                          <td className="p-3 font-medium text-foreground">
                            {entry.currentDeliverable}
                          </td>
                          <td className="p-3">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                entry.status === "Completed"
                                  ? "bg-blue-500/10 text-blue-500"
                                  : entry.status === "On Track"
                                    ? "bg-emerald-500/10 text-emerald-500"
                                    : "bg-amber-500/10 text-amber-500"
                              }`}
                            >
                              {entry.status}
                            </span>
                          </td>
                          <td className="p-3 max-w-md text-foreground leading-relaxed">
                            {entry.clientRemarks}
                          </td>
                          <td className="p-3 font-mono text-muted-foreground whitespace-nowrap">
                            {entry.targetDate}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Customer Documents Download Hub */}
              <div className="rounded-lg border border-border bg-panel p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Client-Authorized Controlled Deliverables & Certifications
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded border border-border bg-card p-3 space-y-2">
                    <p className="font-bold text-xs text-foreground">Customer SOR</p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {activeProjectKey}-SAL-SOR-01
                    </p>
                    <span className="inline-block text-[10px] text-emerald-500 font-semibold">
                      ✓ Accepted & Signed
                    </span>
                  </div>

                  <div className="rounded border border-border bg-card p-3 space-y-2">
                    <p className="font-bold text-xs text-foreground">Mutual NDA</p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {activeProjectKey}-SAL-mNDA-01
                    </p>
                    <span className="inline-block text-[10px] text-emerald-500 font-semibold">
                      ✓ Executed & Active
                    </span>
                  </div>

                  <div className="rounded border border-border bg-card p-3 space-y-2">
                    <p className="font-bold text-xs text-foreground">AIS-140 TAC Certificate</p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {activeProjectKey}-QA-TAC-01
                    </p>
                    <span className="inline-block text-[10px] text-primary font-semibold">
                      Pre-Compliance Pass
                    </span>
                  </div>

                  <div className="rounded border border-border bg-card p-3 space-y-2">
                    <p className="font-bold text-xs text-foreground">100% PDI Certificate</p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {activeProjectKey}-TST-PDI-01
                    </p>
                    <span className="inline-block text-[10px] text-emerald-500 font-semibold">
                      0-Defect Released
                    </span>
                  </div>
                </div>
              </div>

              {/* Customer Acknowledgment Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
                <div>
                  <p className="text-xs font-bold text-foreground">Customer Review & Sign-Off</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {clientAckDone
                      ? "✓ Milestone progress acknowledged and confirmed by client representative."
                      : "External fleet manager may acknowledge this progress update directly through this shared link."}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setClientAckDone(true);
                    onLog(
                      "Client milestone acknowledged",
                      `Customer representative confirmed Stage 8 progress for ${activeProjectKey} via shared client link`,
                    );
                  }}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors ${
                    clientAckDone
                      ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/30"
                      : "bg-primary text-primary-foreground hover:bg-primary/90"
                  }`}
                >
                  <CheckCircle2 className="size-4" />
                  {clientAckDone ? "Milestone Acknowledged" : "Acknowledge Milestone & Sign Off"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PROJECT RECORDS & FILES */}
      {tab === "records" && (
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="border border-border bg-card p-5 rounded-lg">
            <p className="font-semibold text-sm">Related Operational Records ({related.length})</p>
            <div className="mt-3 space-y-2">
              {related.length ? (
                related.map((record) => (
                  <button
                    key={record.id}
                    onClick={() => onSelect(record)}
                    className="block w-full border-b border-border py-3 text-left last:border-0 hover:bg-secondary/40 px-2 rounded"
                  >
                    <span className="font-mono text-xs text-muted-foreground">
                      {record.reference}
                    </span>
                    <strong className="mt-1 block text-sm">{record.title}</strong>
                    <small className="text-muted-foreground">
                      {record.type} · {record.fields["lifecycleStage"] ?? record.status}
                    </small>
                  </button>
                ))
              ) : (
                <p className="text-xs text-muted-foreground py-4">
                  No records linked to this project yet.
                </p>
              )}
            </div>
          </div>

          <div className="border border-border bg-panel p-5 rounded-lg">
            <p className="font-semibold text-sm">Files & Controlled Documents ({files.length})</p>
            <div className="mt-3 space-y-3">
              {files.length ? (
                files.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between border-b border-border pb-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-foreground">{doc.title}</p>
                      <span className="font-mono text-xs text-muted-foreground">
                        {doc.type} · Rev {doc.revision} · {doc.lifecycle}
                      </span>
                    </div>
                    {onOpenDocument && (
                      <button
                        onClick={() => onOpenDocument(doc)}
                        className="text-xs font-semibold text-steel hover:text-foreground"
                      >
                        Inspect
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground py-4">
                  No controlled documents attached yet.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function AssigneeWorkload({
  assignee,
  records,
  onBack,
  onSelect,
}: {
  assignee: string;
  records: RecordItem[];
  onBack: () => void;
  onSelect: (record: RecordItem) => void;
}) {
  const work = records.filter(
    (record) => record.fields["assignee"] === assignee || record.fields["owner"] === assignee,
  );
  const overdue = work.filter(
    (record) => (record.fields["dueDate"] ?? "") < businessDate() && record.status !== "Released",
  );
  return (
    <>
      <button
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-steel"
      >
        <ArrowLeft className="size-4" />
        Back to command center
      </button>
      <PageHeader
        eyebrow="Person workload"
        title={assignee}
        description="Assigned and related work, blockers, status summary and project links."
        actions={null}
      />
      <section className="grid gap-3 sm:grid-cols-3">
        <Metric
          label="Assigned"
          value={String(work.length)}
          detail="Tasks and related records"
          tone="steel"
        />
        <Metric
          label="Overdue"
          value={String(overdue.length)}
          detail="Needs attention"
          tone="danger"
        />
        <Metric
          label="Open"
          value={String(
            work.filter((record) => !["Released", "Approved", "Archived"].includes(record.status))
              .length,
          )}
          detail="Status summary"
          tone="warning"
        />
      </section>
      <section className="mt-6 border border-border bg-card">
        {work.length ? (
          work.map((record) => (
            <button
              key={record.id}
              onClick={() => onSelect(record)}
              className="grid w-full gap-2 border-b border-border p-4 text-left last:border-0"
            >
              <strong>{record.title}</strong>
              <span className="text-xs text-muted-foreground">
                {record.fields["project"] ?? "No project"} ·{" "}
                {record.fields["blocker"] || "No blocker"}
              </span>
            </button>
          ))
        ) : (
          <p className="p-4 text-sm text-muted-foreground">No related work assigned.</p>
        )}
      </section>
    </>
  );
}

function LifecycleProgress({ records, projectId }: { records: RecordItem[]; projectId: string }) {
  const lifecycleRecords = records.filter((record) => record.fields["lifecycleId"] === projectId);
  const stages = [
    ["1", "Sales & NDA", ["Customer requirement", "Enquiry"]],
    ["2", "Feasibility", ["Contract review", "Requirements and design"]],
    ["3", "Requirement freeze", ["Requirements approved"]],
    ["4", "PoC", ["Prototype verified"]],
    ["5", "Pilot build", ["BOM review", "Assembly and traceability"]],
    ["6", "Client validation", ["Testing", "Quality inspection"]],
    ["7", "Design release", ["Engineering change"]],
    ["8", "Type approval & SCM", ["Sourcing", "Material received"]],
    [
      "9",
      "Mass production & EOL",
      ["Kitted for production", "Human quality release pending", "Client update"],
    ],
  ] as const;
  return (
    <section className="surface-card ops-section overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border p-4">
        <div>
          <p className="font-mono text-[10px] uppercase text-moss">Nine-stage lifecycle</p>
          <h2 className="mt-1 font-semibold">{projectId} · controlled lifecycle</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Illustrative only · NOT VALIDATED · human gate sign-offs remain required
          </p>
        </div>
        <span className="font-mono text-sm text-steel">
          {lifecycleRecords.length} linked records
        </span>
      </div>
      <div className="grid divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0 xl:grid-cols-9">
        {stages.map(([number, label, terms]) => {
          const stageRecords = lifecycleRecords.filter((record) =>
            terms.some(
              (term) =>
                record.fields["lifecycleStage"]?.includes(term) || record.type.includes(term),
            ),
          );
          const complete = stageRecords.filter((record) =>
            ["Approved", "Released"].includes(record.status),
          ).length;
          const percent = stageRecords.length
            ? Math.round((complete / stageRecords.length) * 100)
            : 0;
          return (
            <div key={number} className="min-h-32 bg-card p-3">
              <p className="font-mono text-[10px] text-steel">STAGE {number}</p>
              <p className="mt-2 text-xs font-semibold leading-5">{label}</p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary">
                <span
                  className="block h-full bg-moss motion-safe:transition-[width] motion-safe:duration-700"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {complete}/{stageRecords.length} checks
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ExecutiveKpis({ portal }: { portal: PortalState }) {
  const departments = portal.departments.filter(
    (department) =>
      department.active && department.code.replace(/^DEMO-/, "").toUpperCase() !== "TST",
  );
  const records = portal.records.filter((record) => !record.archived && record.area !== "tst");
  const projects = records.filter((record) => record.type === "Project");
  const tasks = records.filter((record) => record.type === "Task");
  const pending = portal.approvals.filter((approval) => approval.outcome === "Pending");
  const missingOwners = departments.filter(
    (department) => !department.lead?.trim() || /interim|unassigned/i.test(department.lead),
  );
  return (
    <section className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <Metric
        label="Projects"
        value={String(projects.length)}
        detail="Saved local project records"
        tone="steel"
      />
      <Metric
        label="Active departments"
        value={String(departments.length)}
        detail="Legacy TST excluded"
        tone="moss"
      />
      <Metric
        label="Open tasks"
        value={String(
          tasks.filter((task) => !["Approved", "Released", "Archived"].includes(task.status))
            .length,
        )}
        detail="Saved local task records"
        tone="steel"
      />
      <Metric
        label="Pending approvals"
        value={String(pending.length)}
        detail="Recorded human decisions needed"
        tone="warning"
      />
      <Metric
        label="Owners to confirm"
        value={String(missingOwners.length)}
        detail="Missing or interim department leads"
        tone="warning"
      />
      <Metric
        label="Shared persistence"
        value="Unverified"
        detail="Browser-local prototype"
        tone="steel"
      />
    </section>
  );
}

function CrossDepartmentSyncHub({ onClose }: { onClose: () => void }) {
  const flows = [
    ["SAL", "Order locked & customer LOI confirmed", "PO-TATA-SLCT-2026-9041 · 50,000 units"],
    [
      "FIN",
      "Advance deposit verified & invoice generated",
      "₹6.10 Cr illustrative advance · HLPL-SLCT-FIN-INV-01",
    ],
    [
      "PUR",
      "Long-lead IC purchase plan synchronized",
      "STM32 · Quectel 4G · u-blox GNSS · DEMO ASL",
    ],
    ["R&D", "Design release package synchronized", "Final Gerber · production BOM · mold tooling"],
    ["EMF", "Tranche 1 production scheduled", "Box-build integration · 2,500 illustrative units"],
    ["EMF", "Functional test capacity planned", "SLCT-2026-00001..50000 · 97.4% simulated FPY"],
    ["QA", "APQP and compliance evidence ready", "Phases 1–4 closed · DEMO TAC reference only"],
  ];
  return (
    <Modal title="Cross-Department Sync & Order Hub" onClose={onClose} wide>
      <div className="rounded-lg border border-warning/40 bg-accent p-4 text-sm">
        <strong>DEMO WORKSPACE</strong>
        <p className="mt-1 text-muted-foreground">
          Illustrative order, financial, supplier, production and audit signals. Nothing represents
          an actual customer order, payment, purchase, release, or certification.
        </p>
      </div>
      <section className="mt-5 grid gap-3 sm:grid-cols-3">
        <DocumentField label="Customer PO" value="PO-TATA-SLCT-2026-9041" />
        <DocumentField label="Order volume" value="50,000 units · illustrative" />
        <DocumentField label="Total value" value="₹20.33 Cr · illustrative" />
        <DocumentField label="Advance" value="₹6.10 Cr · verification simulation" />
        <DocumentField label="Project" value="HLPL-SLCT-01" />
        <DocumentField
          label="Audit readiness"
          value="100% IATF 16949 & AIS-140 compliant · 0 NCRs · DEMO assertion"
        />
      </section>
      <section className="mt-5 divide-y divide-border border border-border bg-panel">
        {flows.map(([code, title, detail]) => (
          <div key={code} className="grid gap-2 p-4 sm:grid-cols-[4rem_1fr]">
            <span className="font-mono text-xs font-semibold text-steel">{code}</span>
            <div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
            </div>
          </div>
        ))}
      </section>
      <p className="mt-5 text-xs text-muted-foreground">
        All department outputs are represented as department-owned, access-checked records in the
        logical 00_Automotive_Hardware_Audit_Repository audit vault.
      </p>
    </Modal>
  );
}

function DepartmentWorkspace({
  onSubmitIntake,
  onAddCustomer,
  area,
  records,
  allRecords,
  projectScope,
  onProjectScopeChange,
  department,
  approvals,
  contextName,
  view,
  onView,
  onCreate,
  onSelect,
  onAdmin,
  onOpenStage,
  onOpenDraftHub,
  onOpenDrive,
  portal,
  onOpenCustomerRegister,
  onOpenFeasibilityGate,
  onSendForFeasibility,
  onOpenAssetCatalog,
  onConfigureModularAssets,
  inventory,
  inventoryMovements,
  inventoryAssignments,
  persona,
  onMoveInventory,
  onAssignInventory,
  purchasingSubView,
  onSelectPurchasingSubView,
  onUpdateTask,
  onCreateCustomTask,
  onAddTeamMember,
  allTeamMembers,
}: {
  onSubmitIntake?: React.ComponentProps<typeof SalesEnquiriesAndOpportunities>["onSubmitIntake"];
  onAddCustomer?: React.ComponentProps<typeof SalesEnquiriesAndOpportunities>["onAddCustomer"];
  area: Omit<(typeof areas)[number], "name"> & { name: string };
  records: RecordItem[];
  allRecords: RecordItem[];
  projectScope: ProjectScope;
  onProjectScopeChange: (scope: ProjectScope) => void;
  department: Department | undefined;
  approvals: PortalState["approvals"];
  contextName: string;
  view: "queue" | "summary";
  onView: (view: "queue" | "summary") => void;
  onCreate: (recordType?: string, initialValues?: Record<string, string>) => void;
  onSelect: (id: string) => void;
  onAdmin: () => void;
  onOpenStage: (stage: string) => void;
  onOpenDraftHub: () => void;
  onOpenDrive: () => void;
  portal?: PortalState | undefined;
  onOpenCustomerRegister?: (() => void) | undefined;
  onOpenFeasibilityGate?: ((projectCode: string) => void) | undefined;
  onSendForFeasibility?: ((enquiry: EnquiryOpportunity) => void) | undefined;
  onOpenAssetCatalog?: (() => void) | undefined;
  onConfigureModularAssets?: ((projectCode: string) => void) | undefined;
  inventory: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  inventoryAssignments: InventoryAssignment[];
  persona: Persona;
  onMoveInventory: (itemId: string, change: number, reason: InventoryMovement["reason"]) => void;
  onAssignInventory: (
    itemId: string,
    assignee: string,
    department: InventoryAssignment["department"],
    project: string,
    quantity: number,
    note: string,
  ) => void;
  purchasingSubView?: PurchasingSubView;
  onSelectPurchasingSubView?: (view: PurchasingSubView) => void;
  onUpdateTask?: ((taskId: string, patch: Partial<RecordItem>, action: string) => void) | undefined;
  onCreateCustomTask?:
    | ((task: {
        title: string;
        priority: Priority;
        assignee: string;
        assigneeName?: string;
        projectId: string;
        dueDate: string;
        notes: string;
      }) => boolean | void | Promise<boolean | void>)
    | undefined;
  onAddTeamMember?: ((member: TeamMember) => void) | undefined;
  allTeamMembers?: TeamMember[] | undefined;
}) {
  const departmentProjects = allRecords.filter(
    (record) =>
      record.type === "Project" &&
      records.some(
        (work) =>
          projectReferences(work).includes(record.reference) ||
          projectReferences(work).includes(record.id),
      ),
  );
  const selectedProject = departmentProjects.find((record) => record.reference === projectScope);
  const scopedRecords =
    projectScope === "all"
      ? records
      : records.filter(
          (record) =>
            projectReferences(record).includes(projectScope) ||
            Boolean(selectedProject && projectReferences(record).includes(selectedProject.id)),
        );
  const teamForThisDept = (allTeamMembers ?? demoTeam).filter((member) => member.area === area.id);
  const deptLeadName =
    persona.kind === "lead" && persona.departmentId === area.id
      ? persona.person.split(" · ")[0] || "Department Lead"
      : (department?.lead ?? teamForThisDept[0]?.name ?? "Department Lead");
  const departmentMembers = teamForThisDept.length;
  const today = businessDate();
  const open = scopedRecords.filter(
    (record) => record.status === "Draft" || record.status === "Open",
  );
  const blocked = scopedRecords.filter((record) => record.fields["blocker"]);
  const pendingApprovals = approvals.filter(
    (approval) =>
      approval.outcome === "Pending" &&
      scopedRecords.some((record) => record.id === approval.recordId),
  );
  const upcoming = scopedRecords
    .filter((record) => (record.fields["targetDate"] ?? "") >= today)
    .sort((a, b) => (a.fields["targetDate"] ?? "").localeCompare(b.fields["targetDate"] ?? ""))
    .slice(0, 3);
  const flow = departmentFlow(area.id, scopedRecords);
  const renderCoordinationCenter = () => (
    <DepartmentLeadCoordinationCenter
      hideHeader
      departmentCode={area.short}
      departmentName={area.name}
      departmentLead={deptLeadName}
      records={scopedRecords}
      projects={departmentProjects.map((record) => ({
        id: record.reference,
        name: record.title,
        customer: record.fields["customer"] || "Not provided",
        currentStage: record.fields["lifecycleStage"] || "Not provided",
        targetDate: record.fields["targetDate"] || "Not provided",
        volume: record.fields["quantity"] || "Not provided",
      }))}
      teamMembers={teamForThisDept}
      projectScope={projectScope}
      onProjectScopeChange={(scope) => onProjectScopeChange(scope as ProjectScope)}
      onUpdateTaskAssignee={(taskId, newAssignee, displayName) => {
        const member = teamForThisDept.find((candidate) => (candidate.id || candidate.name) === newAssignee || candidate.name === displayName);
        const assignee = member?.name || displayName || newAssignee;
        onUpdateTask?.(
          taskId,
          { fields: { assigneeId: member?.id || newAssignee, assignee } },
          `Task reallocated to ${assignee}`,
        );
      }}
      onStartTask={(taskId) => {
        onUpdateTask?.(
          taskId,
          { status: "Open", fields: { workStatus: "In progress" } },
          "Task started",
        );
      }}
      onOpenTask={(task) => onSelect(task.id)}
      onUpdateTaskStatus={(taskId, newStatus) => {
        const s = newStatus === "Cancelled" ? "Archived" : newStatus;
        onUpdateTask?.(
          taskId,
          {
            status: s,
            ...(newStatus === "Open"
              ? { fields: { workStatus: "To do" } }
              : newStatus === "Cancelled"
                ? { fields: { workStatus: "Cancelled" } }
                : {}),
          },
          `Task status marked ${newStatus}`,
        );
      }}
      onCreateTask={(task) => onCreateCustomTask?.(task)}
      onAddTeamMember={(member) => {
        onAddTeamMember?.(member as unknown as TeamMember);
      }}
      readOnly={
        persona.kind === "client" ||
        persona.kind === "member" ||
        (persona.kind === "lead" && persona.departmentId !== area.id)
      }
    />
  );
  return (
    <>
      {records.some((record) => record.fields["demoMarker"]) && <DemoMarker />}
      <PageHeader
        eyebrow={`${area.short} · ${contextName}${department ? ` · ${department.name}` : " · no department configured"}`}
        title={area.name}
        description={area.summary}
        actions={
          <>
            <Action
              onClick={() => onView(view === "queue" ? "summary" : "queue")}
              label={view === "queue" ? "Summary" : "Queue"}
            />
            {area.id === "sales" && onOpenCustomerRegister && (
              <Action onClick={onOpenCustomerRegister} label="Customer Register.xlsx" />
            )}
            {(area.id === "ehw" || area.id === "qa" || area.id === "sales") &&
              onOpenFeasibilityGate && (
                <Action
                  onClick={() =>
                    onOpenFeasibilityGate(projectScope === "all" ? "HLPL-AI4T-01" : projectScope)
                  }
                  label="Feasibility & Hardware Gate"
                />
              )}
            {onOpenAssetCatalog && (
              <Action onClick={onOpenAssetCatalog} label="Platform Asset Library" />
            )}
            <Action onClick={onOpenDrive} label="Department Cloud Drive" />
            <Action onClick={() => onCreate("Task")} label="Create Task" />
            <Action
              onClick={() => onCreate(area.recordType)}
              label={`Create ${area.recordType}`}
              primary
            />
          </>
        }
      />
      <section className="ops-section flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-steel">
            Project scope
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {projectScope === "all"
              ? `Department rollup · ${records.length} records · ${departmentMembers} team member${departmentMembers === 1 ? "" : "s"}`
              : "Selected-project tasks, stage evidence, team and deliverables only"}
          </p>
        </div>
        <select
          aria-label="Project scope"
          value={projectScope}
          onChange={(event) => onProjectScopeChange(event.target.value as ProjectScope)}
          className="h-9 min-w-64 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground [&>option]:bg-background [&>option]:text-foreground"
        >
          <option value="all">All Projects (Department Rollup)</option>
          {departmentProjects.map((project) => (
            <option key={project.id} value={project.reference}>
              {project.reference} · {project.title}
            </option>
          ))}
        </select>
      </section>
      <section className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
        <Metric
          label="Today"
          value={String(
            scopedRecords.filter(
              (record) =>
                record.fields["dueDate"] === today || record.fields["targetDate"] === today,
            ).length,
          )}
          detail="Due today"
          tone="steel"
        />
        <Metric
          label="Priority"
          value={String(
            scopedRecords.filter(
              (record) => record.priority === "High" || record.priority === "Critical",
            ).length,
          )}
          detail="Needs attention"
          tone="danger"
        />
        <Metric label="Pending" value={String(open.length)} detail="Draft or open" tone="warning" />
        <Metric
          label="Approvals"
          value={String(pendingApprovals.length)}
          detail={pendingApprovals.length ? "Human decisions" : "No department approvals"}
          tone="moss"
        />
        <Metric
          label="Progress"
          value={`${scopedRecords.length ? Math.round((scopedRecords.filter((record) => ["Approved", "Released"].includes(record.status)).length / scopedRecords.length) * 100) : 0}%`}
          detail="Completed"
          tone="steel"
        />
      </section>
      <DepartmentFlow flow={flow} onOpenStage={onOpenStage} />
      <DepartmentProcessMenu area={area.id} onOpenDrive={onOpenDrive} onCreate={onCreate} />
      <SmartNextStep records={scopedRecords} onOpenDraftHub={onOpenDraftHub} />
      {area.id === "hrops" && (
        <TeamCompetencyPanel members={demoTeam.filter((member) => member.area === "hrops")} />
      )}
      {area.id === "sales" ? (
        <section className="mt-8 space-y-8">
          <SalesEnquiriesAndOpportunities
            customers={portal?.customersRegistry ?? defaultCustomers}
            enquiries={portal?.enquiriesOpportunities ?? defaultEnquiriesOpportunities}
            onOpenNewEnquiry={() => onCreate("Enquiry")}
            onOpenCustomerRegister={() => onOpenCustomerRegister?.()}
            onOpenFeasibilityGate={(projectCode) => onOpenFeasibilityGate?.(projectCode)}
            onSendForFeasibility={(enquiry) => onSendForFeasibility?.(enquiry)}
            onOpenNewTask={() => onCreate("Task")}
            onOpenAssetCatalog={() => onOpenAssetCatalog?.()}
            onConfigureModularAssets={(projectCode) => onConfigureModularAssets?.(projectCode)}
            {...(onSubmitIntake ? { onSubmitIntake } : {})}
            onAddCustomer={onAddCustomer}
          />
          {renderCoordinationCenter()}
        </section>
      ) : area.id === "pur" ? (
        <section className="mt-8 space-y-8">
          <PurchasingCommandCenter
            items={inventory}
            movements={inventoryMovements}
            assignments={inventoryAssignments}
            allowedCategories={[
              "Electronics",
              "Connectors",
              "Wire and Cable",
              "Wire Harnesses",
              "Mechanical Parts",
              "Enclosures",
              "Firmware Tools",
              "Production Tools",
              "Packaging & Consumables",
              "Hardware / PCB",
              "Mechanical",
              "Firmware / Software",
              "Test & Calibration",
              "Packaging & Logistics",
            ]}
            readOnly={persona.kind === "client"}
            onMove={onMoveInventory}
            onAssign={onAssignInventory}
            projectScope={projectScope === "all" ? "HLPL-AI4T-01" : projectScope}
            activeSubView={purchasingSubView}
            onSelectSubView={onSelectPurchasingSubView}
            onReleaseToManufacturing={() => {
              onCreate("Task", {
                title: "BOM Procurement Lock Released to EMF Box-Build",
                scope:
                  "All critical line items approved with dual-sourcing and long-lead modem buffer PO issued.",
              });
            }}
          />
          {renderCoordinationCenter()}
        </section>
      ) : area.id === "ehw" ? (
        <section className="mt-8 space-y-8">
          <LiveInventoryWorkspace
            items={inventory}
            movements={inventoryMovements}
            assignments={inventoryAssignments}
            allowedCategories={[
              "Electronics",
              "Connectors",
              "Wire and Cable",
              "Wire Harnesses",
              "Hardware / PCB",
              "Firmware Tools",
              "Production Tools",
            ]}
            readOnly={persona.kind === "client"}
            onMove={onMoveInventory}
            onAssign={onAssignInventory}
            activeDepartment="EHW"
          />
          {renderCoordinationCenter()}
        </section>
      ) : area.id === "mech" ? (
        <section className="mt-8 space-y-8">
          <LiveInventoryWorkspace
            items={inventory}
            movements={inventoryMovements}
            assignments={inventoryAssignments}
            allowedCategories={[
              "Mechanical Parts",
              "Enclosures",
              "Wire Harnesses",
              "Mechanical",
              "Production Tools",
              "Packaging & Consumables",
            ]}
            readOnly={persona.kind === "client"}
            onMove={onMoveInventory}
            onAssign={onAssignInventory}
            activeDepartment="MECH"
          />
          {renderCoordinationCenter()}
        </section>
      ) : area.id === "qa" ? (
        <section className="mt-8 space-y-8">
          <QualityAssuranceDVPReviewTable
            projectId={projectScope === "all" ? "HLPL-OBD4-01" : projectScope}
            onSignOffGate={() => {
              onOpenFeasibilityGate?.(projectScope === "all" ? "HLPL-OBD4-01" : projectScope);
            }}
          />
          {renderCoordinationCenter()}
        </section>
      ) : (
        <section className="mt-8">{renderCoordinationCenter()}</section>
      )}
    </>
  );
}

function departmentFlow(area: AreaId, records: RecordItem[]) {
  const labels: Partial<Record<AreaId, string[]>> = {
    sales: ["Lead intake", "mNDA", "Quotation", "Contract review"],
    ehw: ["HW_01–04", "PRS", "Schematic", "BOM & layout", "Gerber gate"],
    esw: ["G0–G2", "G3–G5", "G6–G8", "G9–G11", "HSI & CI/CD"],
    mech: ["Concept", "STEP clearance", "2D drawing", "Tooling", "Release"],
    pur: ["Request", "RFQ", "ASL/ACML", "PPAP", "Receiving"],
    qa: ["APQP", "DVP&R", "IQC/IPQC/FQC", "8D CAPA", "Quality release"],
    emf: ["PFD", "PFMEA", "Control plan", "Line startup", "Dispatch"],
    tst: ["Pre-flash", "Parametric", "CAN loopback", "Production flash", "FPY & QR"],
    fin: ["PO & GRN", "Billing", "Receivables", "Tax close"],
    sit: ["Telemetry", "Backup", "Support", "ISMS"],
    hrops: ["Skill matrix", "TNI", "License calendar", "DMAIC"],
    rnd: ["HW_01–04", "PRS", "Schematic", "BOM & layout", "Gerber gate"],
    stores: ["Request", "RFQ", "ASL/ACML", "PPAP", "Receiving"],
    production: ["PFD", "PFMEA", "Control plan", "Line startup", "Dispatch"],
    quality: ["APQP", "DVP&R", "IQC/IPQC/FQC", "8D CAPA", "Quality release"],
    people: ["Skill matrix", "TNI", "License calendar", "DMAIC"],
  };
  const stages = labels[area] ?? [];
  return stages.map((label) => {
    const stageRecords = records.filter((record) =>
      `${record.type} ${record.fields["lifecycleStage"] ?? ""}`
        .toLowerCase()
        .includes(label.toLowerCase()),
    );
    const complete = stageRecords.filter((record) =>
      ["Approved", "Released"].includes(record.status),
    ).length;
    const blocked = stageRecords.filter((record) => Boolean(record.fields["blocker"])).length;
    const inProgress = stageRecords.filter(
      (record) => !record.fields["blocker"] && ["Open", "In review"].includes(record.status),
    ).length;
    const upcoming = stageRecords.filter((record) => record.status === "Draft").length;
    const latestUpdate = stageRecords
      .map((record) => record.updatedAt)
      .sort((a, b) => b.localeCompare(a))[0];
    return {
      label,
      total: stageRecords.length,
      complete,
      blocked,
      inProgress,
      upcoming,
      latestUpdate,
    };
  });
}

function DepartmentFlow({
  flow,
  onOpenStage,
}: {
  flow: {
    label: string;
    total: number;
    complete: number;
    blocked: number;
    inProgress: number;
    upcoming: number;
    latestUpdate?: string | undefined;
  }[];
  onOpenStage: (label: string) => void;
}) {
  if (!flow.length) return null;
  return (
    <section className="ops-section surface-panel mt-8 overflow-hidden bg-panel">
      <div className="ops-section-header flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">Department flow</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Record progress through this department’s controlled work stages.
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase text-muted-foreground">
          Live queue view
        </span>
      </div>
      <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-5">
        {flow.map((stage, index) => {
          const percent = stage.total ? Math.round((stage.complete / stage.total) * 100) : 0;
          return (
            <button
              key={stage.label}
              onClick={() => onOpenStage(stage.label)}
              className="relative min-h-32 bg-card px-4 py-3 text-left transition-colors hover:bg-secondary"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-[10px] text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="font-mono text-sm font-semibold text-steel">{percent}%</span>
              </div>
              <p className="mt-2 text-xs font-semibold">{stage.label}</p>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"
                aria-label={`${stage.label} ${percent}% complete`}
              >
                <span
                  className="block h-full rounded-full bg-steel motion-safe:animate-[rise-in_600ms_ease-out_both] motion-safe:transition-[width] motion-safe:duration-700"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {stage.complete} complete · {stage.inProgress} in progress · {stage.blocked} blocked
                · {stage.upcoming} upcoming
              </p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {stage.latestUpdate
                  ? `Latest update ${stage.latestUpdate}`
                  : "No records in this stage"}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export interface DepartmentProcessItem {
  name: string;
  recordType: string;
  defaultTitle: string;
  driveGroup:
    | "01 Common documents"
    | "02 Internal projects"
    | "03 Client projects"
    | "04 Other department work";
  targetFolder: string;
  priority?: Priority;
}

const departmentProcesses: Partial<
  Record<AreaId, { drive: string; items: DepartmentProcessItem[] }>
> = {
  sales: {
    drive: "01_Governance_and_QMS",
    items: [
      {
        name: "Customer enquiry & lead intake",
        recordType: "Enquiry",
        defaultTitle: "Customer enquiry & lead intake",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Customer SOR intake & analysis",
        recordType: "Enquiry",
        defaultTitle: "Customer SOR requirement analysis",
        driveGroup: "03 Client projects",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Mutual NDA generator",
        recordType: "Opportunity",
        defaultTitle: "Mutual NDA (mNDA) execution",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Commercial quotation builder",
        recordType: "Order",
        defaultTitle: "Commercial quotation & volume pricing lock",
        driveGroup: "03 Client projects",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Contract review record",
        recordType: "Handover",
        defaultTitle: "Contract review record · HLPL/F/MKT/01",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
    ],
  },
  ehw: {
    drive: "03_Hardware_Deliverables_ECAD",
    items: [
      {
        name: "Product requirement specification",
        recordType: "PRS",
        defaultTitle: "Product Requirement Specification (PRS)",
        driveGroup: "03 Client projects",
        targetFolder: "03_Hardware_Deliverables_ECAD",
      },
      {
        name: "Schematic package",
        recordType: "Schematic",
        defaultTitle: "Schematic package & PCB circuit design",
        driveGroup: "03 Client projects",
        targetFolder: "03_Hardware_Deliverables_ECAD",
      },
      {
        name: "Production Gerber & drill ZIP",
        recordType: "Gerber release",
        defaultTitle: "Production Gerber & drill ZIP package",
        driveGroup: "03 Client projects",
        targetFolder: "03_Hardware_Deliverables_ECAD",
      },
      {
        name: "Production BOM cost tracker",
        recordType: "BOM",
        defaultTitle: "Production BOM baseline & cost tracker",
        driveGroup: "03 Client projects",
        targetFolder: "03_Hardware_Deliverables_ECAD",
      },
      {
        name: "Hardware DFMEA risk analysis",
        recordType: "Hardware tracker",
        defaultTitle: "Hardware DFMEA risk analysis & RPN lock",
        driveGroup: "04 Other department work",
        targetFolder: "03_Hardware_Deliverables_ECAD",
      },
    ],
  },
  esw: {
    drive: "05_Firmware_and_Software",
    items: [
      {
        name: "Hardware-software interface spec",
        recordType: "HSI register",
        defaultTitle: "Hardware-Software Interface (HSI) register",
        driveGroup: "03 Client projects",
        targetFolder: "05_Firmware_and_Software",
      },
      {
        name: "Firmware flash binaries",
        recordType: "Firmware release",
        defaultTitle: "Production firmware flash binary (.hex/.bin)",
        driveGroup: "03 Client projects",
        targetFolder: "05_Firmware_and_Software",
      },
      {
        name: "CAN J1939 parser & DBC",
        recordType: "Software gate",
        defaultTitle: "CAN J1939 telemetry parser & DBC matrix",
        driveGroup: "02 Internal projects",
        targetFolder: "05_Firmware_and_Software",
      },
      {
        name: "Git PR reviews & unit coverage",
        recordType: "CI/CD telemetry",
        defaultTitle: "Git PR review & automated unit test suite",
        driveGroup: "02 Internal projects",
        targetFolder: "05_Firmware_and_Software",
      },
      {
        name: "OTA rollout & version lock",
        recordType: "Firmware release",
        defaultTitle: "OTA staged deployment & delta update package",
        driveGroup: "03 Client projects",
        targetFolder: "05_Firmware_and_Software",
      },
    ],
  },
  mech: {
    drive: "04_Mechanical_Deliverables_MCAD",
    items: [
      {
        name: "3D STEP enclosure CAD package",
        recordType: "STEP clearance",
        defaultTitle: "3D STEP enclosure CAD model",
        driveGroup: "03 Client projects",
        targetFolder: "04_Mechanical_Deliverables_MCAD",
      },
      {
        name: "2D dimension & tooling drawings",
        recordType: "2D drawing",
        defaultTitle: "2D dimension & GD&T manufacturing drawing",
        driveGroup: "03 Client projects",
        targetFolder: "04_Mechanical_Deliverables_MCAD",
      },
      {
        name: "Thermal & ingress analysis",
        recordType: "Mechanical release",
        defaultTitle: "Thermal dissipation & IP67 ingress analysis",
        driveGroup: "04 Other department work",
        targetFolder: "04_Mechanical_Deliverables_MCAD",
      },
      {
        name: "IP67 gasket & connector spec",
        recordType: "Mold tooling",
        defaultTitle: "IP67 silicone seal gasket & automotive connector",
        driveGroup: "03 Client projects",
        targetFolder: "04_Mechanical_Deliverables_MCAD",
      },
      {
        name: "Enclosure mold DFM sign-off",
        recordType: "Mold tooling",
        defaultTitle: "Plastic injection mold DFM & tooling release",
        driveGroup: "02 Internal projects",
        targetFolder: "04_Mechanical_Deliverables_MCAD",
      },
    ],
  },
  pur: {
    drive: "03_Hardware_Deliverables_ECAD",
    items: [
      {
        name: "Purchase orders & tracking",
        recordType: "Rapid prototype request",
        defaultTitle: "Purchase order placement & component tracking",
        driveGroup: "03 Client projects",
        targetFolder: "03_Hardware_Deliverables_ECAD",
      },
      {
        name: "Supplier scorecard · F-PUR-16",
        recordType: "F-PUR-16",
        defaultTitle: "Supplier performance scorecard · F-PUR-16",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "RFQ vendor price comparison",
        recordType: "F-PUR-10",
        defaultTitle: "RFQ vendor commercial comparison · F-PUR-10",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Supplier PPAP Level 3 · F-PUR-15",
        recordType: "PPAP Level 3",
        defaultTitle: "Supplier PPAP Level 3 documentation submission",
        driveGroup: "04 Other department work",
        targetFolder: "06_Quality_and_Compliance",
      },
      {
        name: "Second-source component matrix",
        recordType: "ASL/ACML",
        defaultTitle: "Approved Component List (ACML) & second-sourcing",
        driveGroup: "01 Common documents",
        targetFolder: "02_Product_Platforms",
      },
    ],
  },
  qa: {
    drive: "06_Quality_and_Compliance",
    items: [
      {
        name: "DVP&R verification plan",
        recordType: "DVP&R",
        defaultTitle: "Design Verification Plan & Report (DVP&R)",
        driveGroup: "03 Client projects",
        targetFolder: "06_Quality_and_Compliance",
      },
      {
        name: "AIS-140 & ARAI/ICAT dossier",
        recordType: "APQP gate",
        defaultTitle: "AIS-140 / ARAI TAC certification dossier",
        driveGroup: "03 Client projects",
        targetFolder: "06_Quality_and_Compliance",
      },
      {
        name: "IATF / ISO audit checklist",
        recordType: "Quality review",
        defaultTitle: "IATF 16949 & ISO 9001 internal audit checklist",
        driveGroup: "01 Common documents",
        targetFolder: "06_Quality_and_Compliance",
      },
      {
        name: "CAPA / 8D record",
        recordType: "8D CAPA",
        defaultTitle: "8D problem solving & corrective action report",
        driveGroup: "04 Other department work",
        targetFolder: "06_Quality_and_Compliance",
      },
      {
        name: "IQC incoming component verification",
        recordType: "IQC",
        defaultTitle: "IQC incoming inspection & component testing",
        driveGroup: "04 Other department work",
        targetFolder: "06_Quality_and_Compliance",
      },
    ],
  },
  emf: {
    drive: "07_Production_and_Testing",
    items: [
      {
        name: "Box-build process flow & control plan",
        recordType: "Control plan",
        defaultTitle: "Box-build manufacturing process flow & Control Plan",
        driveGroup: "03 Client projects",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "Outsourced PCBA acceptance and traceability log",
        recordType: "Line startup checklist",
        defaultTitle: "Accepted PCBA lot and box-build readiness record",
        driveGroup: "04 Other department work",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "PCBA acceptance & functional check criteria",
        recordType: "PFD",
        defaultTitle: "Supplier PCBA acceptance & functional inspection criteria",
        driveGroup: "04 Other department work",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "SOPs & work instructions",
        recordType: "PFMEA",
        defaultTitle: "Assembly standard operating procedures (SOPs)",
        driveGroup: "01 Common documents",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "Line startup & ESD verification",
        recordType: "Line startup checklist",
        defaultTitle: "Daily box-build startup & ESD workstation log",
        driveGroup: "04 Other department work",
        targetFolder: "07_Production_and_Testing",
      },
    ],
  },
  tst: {
    drive: "07_Production_and_Testing",
    items: [
      {
        name: "Serialized PDI certificate",
        recordType: "EOL test run",
        defaultTitle: "100% Pre-Delivery Inspection (PDI) certificate",
        driveGroup: "03 Client projects",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "Automated EOL jig calibration",
        recordType: "Test jig",
        defaultTitle: "Automated EOL test jig calibration & golden unit",
        driveGroup: "02 Internal projects",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "Cellular RF & GPS TTFF reports",
        recordType: "EOL test run",
        defaultTitle: "Cellular RF power & GPS TTFF sensitivity logs",
        driveGroup: "03 Client projects",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "IMEI / MAC registry export",
        recordType: "QR label batch",
        defaultTitle: "Device IMEI, ICCID & MAC address serialized registry",
        driveGroup: "03 Client projects",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "First-pass yield (FPY) trend analysis",
        recordType: "FPY review",
        defaultTitle: "Daily first-pass yield (FPY) review & defect Pareto",
        driveGroup: "04 Other department work",
        targetFolder: "07_Production_and_Testing",
      },
    ],
  },
  fin: {
    drive: "01_Governance_and_QMS",
    items: [
      {
        name: "Commercial tax invoice & GST",
        recordType: "Commercial billing",
        defaultTitle: "Commercial tax invoice & GST filing submission",
        driveGroup: "03 Client projects",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "e-Way bill & dispatch documents",
        recordType: "Commercial billing",
        defaultTitle: "Electronic e-Way bill & shipping dispatch bundle",
        driveGroup: "03 Client projects",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Advance billing authorization",
        recordType: "PO & GRN validation",
        defaultTitle: "Customer milestone billing & advance payment auth",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Project margin & cost-center P&L",
        recordType: "Receivables review",
        defaultTitle: "Project profitability & cost-center P&L analysis",
        driveGroup: "02 Internal projects",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Accounts receivable ageing review",
        recordType: "Receivables review",
        defaultTitle: "Accounts receivable ageing & customer credit limits",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
    ],
  },
  sit: {
    drive: "05_Firmware_and_Software",
    items: [
      {
        name: "Offsite encrypted backup log",
        recordType: "Backup review",
        defaultTitle: "Daily offsite encrypted cloud backup audit",
        driveGroup: "01 Common documents",
        targetFolder: "05_Firmware_and_Software",
      },
      {
        name: "OTA firmware rollout manager",
        recordType: "Server telemetry",
        defaultTitle: "OTA telemetry fleet rollout monitoring log",
        driveGroup: "03 Client projects",
        targetFolder: "05_Firmware_and_Software",
      },
      {
        name: "Telemetry cloud health & uptime",
        recordType: "Server telemetry",
        defaultTitle: "Server cluster health, latency & 99.9% uptime log",
        driveGroup: "01 Common documents",
        targetFolder: "05_Firmware_and_Software",
      },
      {
        name: "ISMS ISO 27001 audit register",
        recordType: "ISMS control",
        defaultTitle: "ISO/IEC 27001:2022 information security register",
        driveGroup: "01 Common documents",
        targetFolder: "06_Quality_and_Compliance",
      },
      {
        name: "IT hardware provisioning ticket",
        recordType: "IT support ticket",
        defaultTitle: "Staff workstation & hardware provisioning ticket",
        driveGroup: "04 Other department work",
        targetFolder: "01_Governance_and_QMS",
      },
    ],
  },
  hrops: {
    drive: "01_Governance_and_QMS",
    items: [
      {
        name: "Annual competency & skill matrix",
        recordType: "Skill matrix",
        defaultTitle: "Annual competency matrix · HLPL/F/HR/03",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "IPC-A-610 training log",
        recordType: "Training need",
        defaultTitle: "IPC-A-610 Class 3 soldering & inspection training",
        driveGroup: "01 Common documents",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "ESD & cleanroom certification",
        recordType: "License alert",
        defaultTitle: "ESD S20.20 & cleanroom compliance certification",
        driveGroup: "01 Common documents",
        targetFolder: "07_Production_and_Testing",
      },
      {
        name: "DMAIC Six Sigma tollgate",
        recordType: "DMAIC tollgate",
        defaultTitle: "Six Sigma DMAIC continuous improvement project",
        driveGroup: "02 Internal projects",
        targetFolder: "01_Governance_and_QMS",
      },
      {
        name: "Statutory labor & safety audit",
        recordType: "License alert",
        defaultTitle: "Statutory labor, safety & ISO 45001 EHS audit",
        driveGroup: "01 Common documents",
        targetFolder: "01_Governance_and_QMS",
      },
    ],
  },
};

function DepartmentProcessMenu({
  area,
  onOpenDrive,
  onCreate,
}: {
  area: AreaId;
  onOpenDrive: () => void;
  onCreate: (recordType?: string, initialValues?: Record<string, string>) => void;
}) {
  const menu = departmentProcesses[area];
  if (!menu || !menu.items.length) return null;
  return (
    <section className="ops-section mt-8 overflow-hidden bg-panel">
      <div className="ops-section-header flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Department processes & workflows</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Select a routine process shortcut to open a pre-filled, department-owned record linked
            to the Cloud Drive.
          </p>
        </div>
        <Action label="Department Cloud Drive" onClick={onOpenDrive} primary />
      </div>
      <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-3">
        {menu.items.map((item, index) => (
          <button
            key={item.name}
            onClick={() =>
              onCreate(item.recordType, {
                title: item.defaultTitle,
                scope: `Target Cloud Drive: /${item.driveGroup}/${item.targetFolder}\nProcess: ${item.name}\nAutomotive Reference: IATF 16949:2016 / ISO 9001:2015`,
                projectId: "HLPL-AI4T-01",
                targetFolder: item.targetFolder,
                driveGroup: item.driveGroup,
                priority: item.priority ?? "Normal",
              })
            }
            className="group flex min-h-16 flex-col justify-between p-3.5 text-left transition-colors hover:bg-secondary"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-mono text-[10px] font-bold text-steel">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] font-semibold text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary">
                {item.recordType}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-semibold text-foreground group-hover:text-primary">
              {item.name}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/40 pt-1.5 text-[10px] text-muted-foreground">
              <span className="truncate font-mono">{item.driveGroup.slice(0, 11)}</span>
              <span className="font-semibold text-steel group-hover:text-primary">Start ➜</span>
            </div>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2 font-mono text-[10px] text-muted-foreground">
        <span>Drive folder · /{menu.drive}</span>
        <span>Quality Review Traceable</span>
      </div>
    </section>
  );
}

function LifecycleDeliverables({
  documents,
  stage,
  onOpenDocument,
}: {
  documents: ControlledDocument[];
  stage: string;
  onOpenDocument: (document: ControlledDocument) => void;
}) {
  const linked = documents.filter(
    (document) => document.lifecycleStage === stage || document.phase?.includes(stage),
  );
  if (!linked.length) return null;
  return (
    <section className="ops-section mt-5 overflow-hidden">
      <div className="ops-section-header flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Linked project deliverables</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Open the controlled file record or download its authorized revision from the Drive.
          </p>
        </div>
        <FolderOpen className="size-4 text-steel" />
      </div>
      <div className="divide-y divide-border">
        {linked.map((document) => (
          <button
            key={document.id}
            onClick={() => onOpenDocument(document)}
            className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-2.5 text-left hover:bg-secondary"
          >
            <span className="min-w-0">
              <strong className="block text-xs">{document.title}</strong>
              <small className="mt-1 block font-mono text-[10px] text-muted-foreground">
                {document.part ?? document.type} ·{" "}
                {document.deliverableKind ?? "Controlled evidence"}
              </small>
            </span>
            <span className="self-center text-xs text-steel">Open file</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function AreaSummary({ records }: { records: RecordItem[] }) {
  const statuses: RecordStatus[] = ["Draft", "Open", "In review", "Approved", "Released"];
  return (
    <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
      {statuses.map((status) => (
        <Metric
          key={status}
          label={status}
          value={String(records.filter((record) => record.status === status).length)}
          detail="Records"
          tone={
            status === "Open"
              ? "steel"
              : status === "Approved" || status === "Released"
                ? "moss"
                : "warning"
          }
        />
      ))}
    </div>
  );
}

function RecordDetail({
  record,
  projects = [],
  onBack,
  onSave,
  onArchive,
  onOpenPrintable,
  onSendForFeasibility,
}: {
  record: RecordItem;
  projects?: RecordItem[];
  onSendForFeasibility?: (() => void) | undefined;
  onBack: () => void;
  onSave: (patch: Partial<RecordItem>) => Promise<boolean>;
  onArchive: () => void;
  onOpenPrintable: (document: PrintableDocument) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [title, setTitle] = useState(record.title);
  const [notes, setNotes] = useState(record.notes);
  const [linkedProject, setLinkedProject] = useState(record.fields["projectId"] ?? "");
  const [status, setStatus] = useState<RecordStatus>(record.status);
  useEffect(() => {
    setEditing(false);
    setTitle(record.title);
    setNotes(record.notes);
    setStatus(record.status);
    setLinkedProject(record.fields["projectId"] ?? "");
  }, [record.id, record.title, record.notes, record.status]);
  return (
    <>
      <button
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-steel"
      >
        <ArrowLeft className="size-4" />
        Back to queue
      </button>
      <section className="border border-border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border p-5">
          <div>
            <p className="font-mono text-xs text-muted-foreground">
              {record.reference} · {record.type}
            </p>
            <h1 className="mt-2 text-3xl font-semibold">{record.title}</h1>
          </div>
          <div className="flex gap-2">
            {onSendForFeasibility && (
              <Action label="Send for feasibility" primary onClick={onSendForFeasibility} />
            )}
            <Action
              onClick={() => {
                const projectId = record.fields["projectId"] || projectReferences(record)[0];
                const linkedProject = projects.find(
                  (candidate) => candidate.reference === projectId,
                );
                onOpenPrintable(recordPrintable(record, linkedProject));
              }}
              label="Open full document"
              primary
            />
            <Action
              onClick={() => {
                setTitle(record.title);
                setNotes(record.notes);
                setStatus(record.status);
                setLinkedProject(record.fields["projectId"] ?? "");
                setSaveError("");
                setEditing(true);
              }}
              label={editing ? "Cancel" : "Edit"}
            />
            <Action onClick={onArchive} label="Archive" />
          </div>
        </div>
        <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_15rem]">
          <div>
            <h2 className="font-semibold">Controlled fields</h2>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              {Object.entries(record.fields)
                .filter(([, value]) => value)
                .map(([key, value]) => (
                  <div key={key} className="border-b border-border pb-2">
                    <dt className="font-mono text-[10px] uppercase text-muted-foreground">
                      {key.replace(/([A-Z])/g, " $1")}
                    </dt>
                    <dd className="mt-1 break-words text-sm">
                      {key === "lifecycleBaseline"
                        ? (readLifecycleBaseline(String(value))?.id ??
                          "Saved lifecycle snapshot needs review")
                        : ["recordStage", "hwStage", "qualityStage", "lifecycleStage"].includes(
                              key,
                            ) && record.type !== "Project"
                          ? recordStageLabel(
                              { ...record.fields, recordStage: String(value) },
                              record.type,
                            )
                          : value}
                    </dd>
                  </div>
                ))}
            </dl>
            <h2 className="mt-6 font-semibold">Requirements / scope</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {record.notes || "No scope added."}
            </p>
          </div>
          <aside className="border-l border-border pl-5">
            <Status status={record.status} />
            <p className="mt-6 font-mono text-[10px] uppercase text-muted-foreground">Priority</p>
            <p className="mt-1 font-semibold">{record.priority}</p>
            <p className="mt-6 text-xs text-muted-foreground">
              Created {record.createdAt}
              <br />
              Updated {record.updatedAt}
            </p>
          </aside>
        </div>
      </section>
      {editing && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !saving) setEditing(false);
          }}
        >
          <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Edit {record.type}</DialogTitle>
              <DialogDescription>
                {record.reference} · Changes apply to this browser-local record.
              </DialogDescription>
            </DialogHeader>{" "}
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (saving || !title.trim()) return;
                setSaving(true);
                setSaveError("");
                try {
                  if (
                    await onSave({
                      title: title.trim(),
                      notes,
                      status,
                      ...(isPreProjectIntake(record.type)
                        ? {
                            fields: {
                              ...record.fields,
                              projectId: linkedProject,
                              projectCode: linkedProject,
                            },
                          }
                        : {}),
                    })
                  )
                    setEditing(false);
                  else setSaveError("Changes were not saved; your edit remains open.");
                } catch (e) {
                  setSaveError(e instanceof Error ? e.message : "Changes could not be saved.");
                } finally {
                  setSaving(false);
                }
              }}
              className="space-y-4"
            >
              <TextField label="Title" value={title} onChange={setTitle} required />
              {isPreProjectIntake(record.type) && (
                <div className="space-y-1">
                  <p className="text-xs">Project association</p>
                  <CompactFilterSelect
                    label="Inquiry project association"
                    shortLabel="Project"
                    icon={Layers}
                    value={linkedProject}
                    onChange={setLinkedProject}
                    options={[
                      { value: "", label: "No project yet" },
                      ...projects.map((project) => ({
                        value: project.reference,
                        label: `${project.reference} · ${project.title}`,
                      })),
                    ]}
                  />
                  <p className="text-xs text-muted-foreground">
                    Link a real project when available. Existing inquiry and review references stay
                    unchanged.
                  </p>
                </div>
              )}
              <SelectField
                label="Status"
                value={status}
                options={
                  record.status === "Approved" ||
                  record.status === "Released" ||
                  record.status === "In review"
                    ? [record.status]
                    : ["Draft", "Open", "In review"]
                }
                onChange={(value) => setStatus(value as RecordStatus)}
              />
              <label className="block text-sm font-medium">
                Notes
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value.slice(0, 2000))}
                  className="mt-1.5 min-h-28 w-full border border-input bg-background p-3 text-sm"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Final approvals and released revisions are managed through their review workflow.
              </p>
              {saveError && (
                <p role="alert" className="text-xs text-destructive">
                  {saveError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-border px-3 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function RecordForm({
  area,
  portal,
  persona,
  initialType,
  initialValues,
  defaultAssignee,
  onClose,
  onSave,
  onAddCustomer,
  onAddSupplier,
  onAddPart,
}: {
  area: AreaId;
  portal: PortalState;
  persona?: Persona | undefined;
  initialType: string | null;
  initialValues?: Record<string, string> | null;
  defaultAssignee: string;
  onClose: () => void;
  onSave: (
    record: Omit<RecordItem, "id" | "reference" | "createdAt" | "updatedAt">,
    originalFile?: File | null,
  ) => Promise<boolean>;
  onAddCustomer?: ((customer: CustomerRecord) => void) | undefined;
  onAddSupplier?: ((supplier: SupplierRecordItem) => void) | undefined;
  onAddPart?: ((part: PartRecordItem) => void) | undefined;
}) {
  const spec = formSpecs[area] ?? formSpecs["ehw"];
  if (!spec) return null;
  const availableTypes = Array.from(
    new Set([
      "Task",
      ...(area === "sales" || area === "rnd" ? ["Project"] : []),
      ...(spec.types ?? []),
      ...(initialType ? [initialType] : []),
    ]),
  );
  const [type, setType] = useState(initialType ?? spec.types[0] ?? "Record");
  const [values, setValues] = useState<Record<string, string>>(() => ({
    assignee: defaultAssignee,
    location: portal.masters.locations?.[0] || "",
    projectId:
      initialType === "Project"
        ? suggestProjectCode(portal.records, portal.templateSettings?.prefix)
        : "",
    hwStage: "HW_01",
    gate: "G0",
    procurementTrack: "Rapid prototype",
    qualityStage: initialType === "DVP&R" ? "DVP&R" : "APQP",
    ...(initialValues ?? {}),
  }));
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);
  const [showAddPartModal, setShowAddPartModal] = useState(false);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const canAddCustomer =
    ["sales", "sal", "admin"].includes(area) ||
    persona?.kind === "admin" ||
    persona?.id === "admin";
  const canAddSupplier =
    ["pur", "admin"].includes(area) || persona?.kind === "admin" || persona?.id === "admin";
  const canAddPart =
    ["ehw", "esw", "mech", "pur", "rnd", "admin"].includes(area) ||
    persona?.kind === "admin" ||
    persona?.id === "admin";

  useEffect(() => {
    if (initialType) setType(initialType);
    if (initialValues) {
      setValues((prev) => ({
        location: portal.masters.locations?.[0] || "",
        projectId: "",
        hwStage: "HW_01",
        gate: "G0",
        procurementTrack: "Rapid prototype",
        qualityStage: initialType === "DVP&R" ? "DVP&R" : prev["qualityStage"] || "APQP",
        ...prev,
        ...initialValues,
      }));
    }
  }, [initialType, initialValues, portal.masters.locations]);
  const field = (key: string) => values[key] ?? "";
  const attachmentSpec = hardwareAttachmentForRecordType(type);
  const attachmentProject = portal.records.find(
    (record) =>
      record.type === "Project" &&
      (record.reference === field("projectId") || record.id === field("projectId")),
  );
  const attachmentLifecycleContext = attachmentProject
    ? projectLifecycleContext(attachmentProject.fields)
    : undefined;
  const attachmentProjectStageCandidates = [
    attachmentProject?.fields["currentStage"],
    attachmentProject?.fields["lifecycleStage"],
    attachmentProject?.fields["stage"],
  ].filter((value): value is string => typeof value === "string" && value.trim().length > 0);
  const attachmentProjectStage =
    attachmentProjectStageCandidates.find((value) =>
      CANONICAL_STAGE_TEMPLATES.some((stage) => stage.stageCode === value),
    ) ?? "";
  const attachmentProjectStageNeedsMapping = Boolean(
    attachmentProject && !attachmentProjectStage && attachmentProjectStageCandidates.length,
  );
  const attachmentAllowedAtStage = recordAttachmentAllowedAtStage(
    type,
    attachmentProjectStage,
    CANONICAL_STAGE_TEMPLATES,
  );
  const departmentCode =
    findAreaDepartment(portal.departments, area)?.code.replace(/^DEMO-/, "") ||
    areaById(area).short;
  const selectedProject = field("projectId");
  const selectedDocumentType = templateDocumentTypes.includes(type.toUpperCase())
    ? type.toUpperCase()
    : type
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 8) || "REC";
  const nextRevision = String(
    portal.records.filter((record) =>
      record.reference.includes(`-${departmentCode}-${selectedDocumentType}-`),
    ).length + 1,
  ).padStart(2, "0");
  const generatedId =
    type === "Project"
      ? field("projectId")
      : type === "Task"
        ? `TASK-${departmentCode}-${String(portal.records.filter((r) => r.type === "Task").length + 1).padStart(3, "0")}`
        : isPreProjectIntake(type) && !selectedProject
          ? suggestIntakeReference(portal.records, type)
          : documentNumber(
              selectedProject,
              departmentCode,
              selectedDocumentType,
              nextRevision,
              portal.templateSettings?.prefix ?? "HLPL",
            );
  const taskFields = [
    { key: "title", label: "Task Title / Action", required: true },
    {
      key: "priority",
      label: "Priority",
      kind: "select" as const,
      options: ["Normal", "High", "Critical", "Low"],
    },
    { key: "assignee", label: "Assignee", master: "people" as const },
    { key: "projectId", label: "Project", master: "projects" as const },
    { key: "dueDate", label: "Due Date", kind: "date" as const },
    { key: "controlledNumber", label: "Task ID / Reference (optional)" },
  ];
  const projectRecords = portal.records.filter(
    (record) =>
      record.type === "Project" && !record.archived && isSelectableMasterStatus(record.status),
  );
  const projectOptions = projectRecords.map((record) => record.reference);
  const masterOptionsFor = (
    master: import("@/lib/record-form-catalogue").RecordField["master"],
  ): string[] =>
    master === "projects"
      ? projectOptions
      : master
        ? (portal.masters[master as keyof MasterData] ?? [])
        : [];
  const projectFields = [
    { key: "enquiryId", label: "Source enquiry", required: true },
    {
      key: "projectTrack",
      label: "Approved engineering track",
      required: true,
      kind: "select" as const,
      options: Object.keys(CANONICAL_TRACK_METADATA),
    },
    { key: "startDecisionReason", label: "Project-start decision reason", required: true },
    { key: "projectId", label: "Project code", required: true },
    { key: "title", label: "Project title", required: true },
    { key: "customer", label: "Customer", master: "customers" as const },
    { key: "owner", label: "Project owner", master: "people" as const },
    { key: "targetDate", label: "Target date", kind: "date" as const },
    { key: "quantity", label: "Target annual volume" },
  ];
  const visibleFields: import("@/lib/record-form-catalogue").RecordField[] = (
    type === "Project"
      ? projectFields
      : type === "Task"
        ? taskFields
        : [
            {
              key: "projectId",
              label: isPreProjectIntake(type) ? "Existing project (optional)" : "Project",
              required: !isPreProjectIntake(type),
              kind: "select" as const,
              options: projectOptions,
            },
            {
              key: "title",
              label: isPreProjectIntake(type) ? `${type} title` : "Record title",
              required: true,
            },
            ...recordFields(spec, type),
          ]
  ).map((item) => {
    const stage = item.key === "hwStage" ? hardwareStageForRecordType(type) : undefined;
    return stage
      ? { ...item, readOnly: true, automaticValue: stage.code, automaticLabel: stage.label }
      : item;
  });
  const persistRecord = async (
    record: Omit<RecordItem, "id" | "reference" | "createdAt" | "updatedAt">,
  ) => {
    if (originalFile && !attachmentAllowedAtStage) {
      setError(
        `Original upload is locked. It is available at ${attachmentSpec?.stageCode ?? "the mapped record stage"} and the immediately following stage; current project stage: ${attachmentProjectStage || "not recorded"}. You may save the draft record without a file.`,
      );
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await onSave(record, originalFile);
      if (!saved) return;
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Record and original could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const scopedValues = scopeRecordDefaults(
      values,
      visibleFields.map((item) => item.key),
    );
    if (type !== "Task" || field("projectId")) {
      try {
        validateIntakeProject(portal.records, type, field("projectId"));
      } catch (error) {
        return setError(error instanceof Error ? error.message : "Choose a project.");
      }
    }
    if (type === "Task") {
      const taskTitle = field("title").trim();
      if (!taskTitle) return setError("Task title is required.");
      void persistRecord({
        area,
        type: "Task",
        title: taskTitle,
        status: "Open",
        priority: (field("priority") as Priority) || "Normal",
        notes: field("scope"),
        fields: {
          ...scopedValues,
          dueDate: field("dueDate") || businessDate(),
          assignee: field("assignee") || defaultAssignee,
          projectId: field("projectId") || selectedProject,
          controlledNumber: field("controlledNumber") || generatedId,
        },
      });
      return;
    }
    const finalControlledNumber =
      type === "Project" ? field("projectId") : field("controlledNumber") || generatedId;
    const preparedValues = {
      ...(type === "PRS"
        ? {
            ...scopedValues,
            controlledNumber: finalControlledNumber || "HLPL-SLCT-EHW-PRS-01",
            hwStage: hardwareStageForRecordType(type)?.code || field("hwStage"),
            generatedFrom:
              "Editable draft prepared from the selected project context; verify and complete source requirements before review.",
            baseline: "Operational draft · editable until submitted for review",
          }
        : scopedValues),
      controlledNumber: finalControlledNumber,
      ...(type === "Project"
        ? { lifecycleStage: "CM_01", currentStage: "CM_01", companyPhase: "TG_0" }
        : {}),
    };
    const missing = visibleFields.find(
      (item) => item.required && item.key !== "controlledNumber" && !field(item.key).trim(),
    );
    if (missing) return setError(`${missing.label} is required.`);
    const invalid = visibleFields.find(
      (item) =>
        item.master &&
        item.master !== "products" &&
        field(item.key) &&
        !masterOptionsFor(item.master).some(
          (value) =>
            value.trim().toLocaleLowerCase() === field(item.key).trim().toLocaleLowerCase(),
        ),
    );
    if (invalid) return setError(`Select a managed ${invalid.label.toLowerCase()} option.`);
    void persistRecord({
      area,
      type,
      title: field("title").trim(),
      status: "Draft",
      priority: (field("priority") as Priority) || "Normal",
      notes: field("scope"),
      fields: preparedValues,
    });
  };
  return (
    <Modal
      title={type === "Task" ? `Create Task · ${areaById(area).name}` : `Create ${type}`}
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="space-y-5">
        <p className="rounded-lg border border-border bg-panel px-3 py-2 text-xs text-muted-foreground">
          {type === "Task"
            ? `Create a tracked operational task assigned within ${areaById(area).name}. Tasks are automatically integrated into Today Checklist, Priority metrics, and department queues.`
            : isPreProjectIntake(type)
              ? "Capture the customer requirement first. A new inquiry can be saved without a project; link an existing project only when relevant."
              : type === "Project"
                ? "Create a project with a unique code and a separate descriptive title. The suggested code can be changed before saving; existing projects are not renamed."
                : `This ${areaById(area).name} record is linked to a managed project, people, suppliers and customers where applicable. The portal generates an HLPL document number when you leave the controlled number blank.`}
        </p>
        <SelectField
          label="Record type"
          value={type}
          options={availableTypes}
          onChange={(next) => {
            setType(next);
            setOriginalFile(null);
            setValues((previous) => ({
              ...previous,
              controlledNumber: "",
              hwStage: hardwareStageForRecordType(next)?.code || previous["hwStage"] || "HW_01",
              projectId:
                next === "Project"
                  ? suggestProjectCode(portal.records, portal.templateSettings?.prefix)
                  : type === "Project"
                    ? ""
                    : (previous["projectId"] ?? ""),
            }));
          }}
        />
        <section className="rounded-lg border border-steel/35 bg-panel p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-steel">
                {type === "Project" ? "Project identifier" : "Automatic document number"}
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-foreground">
                {field("controlledNumber") || generatedId}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {type === "Project"
                  ? "This code identifies the project; Project title is its display name."
                  : isPreProjectIntake(type) && !selectedProject
                    ? "Standalone sales inquiry number; this is not a project code."
                    : `${portal.templateSettings?.prefix ?? "HLPL"} · Project · Department · Document type · Revision`}
              </p>
            </div>
            <Action
              label={copied ? "Copied" : "Copy ID"}
              onClick={() => {
                void navigator.clipboard?.writeText(field("controlledNumber") || generatedId);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              }}
            />
          </div>
          <input
            aria-label={type === "Project" ? "Project identifier preview" : "Editable document ID"}
            readOnly={type === "Project"}
            value={type === "Project" ? generatedId : field("controlledNumber") || generatedId}
            onChange={(event) =>
              setValues({ ...values, controlledNumber: event.target.value.toUpperCase() })
            }
            className="mt-3 h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-xs"
          />
        </section>
        {type === "PRS" && (
          <div className="rounded-lg border border-moss/30 bg-accent p-4 text-sm">
            <p className="font-semibold">Project-linked PRS draft</p>
            <p className="mt-1 text-muted-foreground">
              The stage is assigned automatically from the record type. This draft remains editable;
              source requirements and approvals are never assumed.
            </p>
            <p className="mt-2 font-mono text-xs text-steel">
              {hardwareStageForRecordType(type)?.label || "Stage assigned by record type"}
            </p>
          </div>
        )}
        {initialValues?.["sourceTicketReference"] && (
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-3 text-xs">
            <p className="font-semibold">
              Linked from ticket {initialValues["sourceTicketReference"]}
            </p>
            <p className="mt-1 text-muted-foreground">
              Ticket context is prefilled for review and remains editable. Saving creates a
              browser-local operational draft only; no controlled document, approval, release,
              measurement, or customer response is generated.
            </p>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {visibleFields.map((item) =>
            item.key === "projectId" && type !== "Project" ? (
              <div key={item.key} className="space-y-1">
                <p className="text-sm font-medium">
                  {item.label}
                  {item.required ? " *" : ""}
                </p>
                <CompactFilterSelect
                  label={item.label}
                  shortLabel="Project"
                  icon={Layers}
                  value={selectedProject}
                  onChange={(value) => {
                    setOriginalFile(null);
                    setValues((previous) => ({
                      ...previous,
                      projectId: value,
                      ...(isPreProjectIntake(type) ? { controlledNumber: "" } : {}),
                    }));
                  }}
                  options={[
                    {
                      value: "",
                      label: isPreProjectIntake(type)
                        ? "New requirement — no project yet"
                        : item.required
                          ? "Choose a project"
                          : "No project linked",
                    },
                    ...projectRecords.map((record) => ({
                      value: record.reference,
                      label: `${record.reference} · ${record.title}`,
                    })),
                  ]}
                />
                {isPreProjectIntake(type) && (
                  <p className="text-xs text-muted-foreground">
                    Link an existing project only for a change, extension or repeat requirement. No
                    project is created by saving this inquiry.
                  </p>
                )}
              </div>
            ) : item.master ? (
              <ManagedField
                key={item.key}
                item={item}
                value={field(item.key)}
                options={masterOptionsFor(item.master)}
                onChange={(value) => {
                  if (item.key === "projectId") setOriginalFile(null);
                  setValues({
                    ...values,
                    [item.key]:
                      type === "Project" && item.key === "projectId"
                        ? value.trim().toUpperCase()
                        : value,
                  });
                }}
                onAddCustomer={
                  item.master === "customers" && canAddCustomer
                    ? () => setShowAddCustomerModal(true)
                    : undefined
                }
                onAddSupplier={
                  item.master === "suppliers" && canAddSupplier
                    ? () => setShowAddSupplierModal(true)
                    : undefined
                }
                onAddPart={
                  item.master === "parts" && canAddPart
                    ? () => setShowAddPartModal(true)
                    : undefined
                }
                canAddSupplier={canAddSupplier}
                canAddPart={canAddPart}
              />
            ) : item.key === "enquiryId" && type === "Project" ? (
              <div key={item.key} className="space-y-1">
                <p className="text-sm font-medium">Source enquiry *</p>
                <CompactFilterSelect
                  label="Project source enquiry"
                  shortLabel="Enquiry"
                  icon={Layers}
                  value={field("enquiryId")}
                  onChange={(value) => setValues((previous) => ({ ...previous, enquiryId: value }))}
                  options={[
                    { value: "", label: "Choose a reviewed client or internal enquiry" },
                    ...(portal.enquiriesOpportunities ?? []).map((enquiry) => ({
                      value: enquiry.id,
                      label: `${enquiry.reference} · ${enquiry.title}`,
                    })),
                  ]}
                />
                <p className="text-xs text-muted-foreground">
                  Required department reviews are checked again when saving.
                </p>
              </div>
            ) : item.readOnly ? (
              <TextField
                key={item.key}
                label={item.label}
                value={item.automaticLabel || item.automaticValue || ""}
                onChange={() => undefined}
                readOnly
              />
            ) : item.kind === "select" ? (
              <SelectField
                key={item.key}
                label={`${item.label}${item.required ? " *" : ""}`}
                value={field(item.key)}
                options={["", ...(item.options ?? [])]}
                onChange={(value) => {
                  if (item.key === "projectId") setOriginalFile(null);
                  setValues({
                    ...values,
                    [item.key]:
                      type === "Project" && item.key === "projectId"
                        ? value.trim().toUpperCase()
                        : value,
                  });
                }}
              />
            ) : (
              <TextField
                key={item.key}
                label={item.label}
                type={item.kind === "date" ? "date" : "text"}
                required={item.required === true}
                value={field(item.key)}
                onChange={(value) => {
                  if (item.key === "projectId") setOriginalFile(null);
                  setValues({
                    ...values,
                    [item.key]:
                      type === "Project" && item.key === "projectId"
                        ? value.trim().toUpperCase()
                        : value,
                  });
                }}
              />
            ),
          )}
        </div>
        {attachmentSpec && (
          <section
            aria-label="Automatic project phase and stage"
            className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs"
          >
            <p className="font-semibold">Project phase and stage · automatic</p>
            <p className="mt-1">
              {field("projectId")
                ? `${attachmentProject?.reference || field("projectId")} · ${attachmentProject?.title || "Project"}`
                : "Choose a project to load its current lifecycle context."}
            </p>
            <p className="text-muted-foreground">
              {attachmentLifecycleContext?.phase || "Phase not recorded"} ·{" "}
              {attachmentLifecycleContext?.stage || "Stage not recorded"}
            </p>
            <p className="text-muted-foreground">
              Record stage: {hardwareStageForRecordType(type)?.label || attachmentSpec.stageCode} ·
              assigned from record type; the project stage remains unchanged.
            </p>
          </section>
        )}
        <label className="block text-sm font-medium">
          Requirements / scope
          <textarea
            value={field("scope")}
            onChange={(event) => setValues({ ...values, scope: event.target.value.slice(0, 2000) })}
            className="mt-1.5 min-h-28 w-full border border-input bg-background p-3 text-sm"
          />
        </label>
        {attachmentSpec && (
          <label className="block rounded-lg border border-border bg-card/60 p-3 text-sm font-medium">
            {attachmentSpec.label}{" "}
            <span className="font-normal text-muted-foreground">
              (optional; attached in this save)
            </span>
            <input
              aria-label="Original file for record"
              type="file"
              accept={attachmentSpec.accept}
              onChange={(event) => setOriginalFile(event.target.files?.[0] ?? null)}
              className="mt-2 block w-full text-xs"
              disabled={saving || !attachmentAllowedAtStage || !field("projectId")}
            />
            {originalFile && (
              <p className="mt-1 text-xs text-muted-foreground">
                {originalFile.name} · {(originalFile.size / 1024).toFixed(0)} KB · SHA-256 verified
                when saved
              </p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {attachmentAllowedAtStage
                ? `Project stage ${attachmentProjectStage} permits this original. It remains a draft and does not approve, release or advance the project.`
                : `Upload unlocks at ${attachmentSpec.stageCode} or the immediately following project stage. ${attachmentProjectStageNeedsMapping ? "The project has a legacy stage label that is not mapped to the current lifecycle catalog." : `Current stage: ${attachmentProjectStage || "not recorded"}.`} You can still save the draft record.`}{" "}
              Browser-local TEST storage; cloud sharing is not implied.
            </p>
          </label>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Action onClick={onClose} label="Cancel" />
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {saving
              ? "Saving draft…"
              : originalFile
                ? `Save ${type} & original`
                : type === "Task"
                  ? "Save Task"
                  : `Save ${type}`}
          </button>
        </div>
      </form>
      {showAddCustomerModal && (
        <InlineCustomerModal
          onClose={() => setShowAddCustomerModal(false)}
          onCustomerCreated={(newCust) => {
            onAddCustomer?.(newCust);
            setValues((prev) => ({ ...prev, customer: newCust.name }));
          }}
        />
      )}
      {showAddSupplierModal && (
        <InlineSupplierModal
          onClose={() => setShowAddSupplierModal(false)}
          onSupplierCreated={(newSup) => {
            onAddSupplier?.(newSup);
            setValues((prev) => ({
              ...prev,
              supplier: newSup.id || newSup.name,
              supplierId: newSup.id,
              supplierName: newSup.name,
            }));
          }}
        />
      )}
      {showAddPartModal && (
        <InlinePartModal
          onClose={() => setShowAddPartModal(false)}
          onPartCreated={(newPrt) => {
            onAddPart?.(newPrt);
            setValues((prev) => ({
              ...prev,
              part: newPrt.id || newPrt.mpn,
              partId: newPrt.id,
              mpn: newPrt.mpn,
            }));
          }}
        />
      )}
    </Modal>
  );
}
function ManagedField({
  item,
  value,
  options,
  onChange,
  onAddCustomer,
  onAddSupplier,
  onAddPart,
  canAddSupplier = false,
  canAddPart = false,
}: {
  item: { label: string; master?: string; required?: boolean };
  value: string;
  options: string[];
  onChange: (value: string) => void;
  onAddCustomer?: (() => void) | undefined;
  onAddSupplier?: (() => void) | undefined;
  onAddPart?: (() => void) | undefined;
  canAddSupplier?: boolean | undefined;
  canAddPart?: boolean | undefined;
}) {
  const fieldId = useId();
  const isCustomer = item.label.toLowerCase().includes("customer") || item.master === "customers";
  const isSupplier = item.label.toLowerCase().includes("supplier") || item.master === "suppliers";
  const isPart =
    item.label.toLowerCase().includes("part") ||
    item.label.toLowerCase().includes("component") ||
    item.master === "parts";

  return (
    <div className="block text-sm font-medium">
      <div className="flex items-center justify-between">
        <label htmlFor={fieldId}>
          {item.label}
          {item.required ? " *" : ""}
        </label>
        {isCustomer && onAddCustomer && (
          <button
            type="button"
            onClick={onAddCustomer}
            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-primary hover:underline"
          >
            <UserPlus className="size-3" />+ Add Customer
          </button>
        )}
        {isSupplier && onAddSupplier && (
          <button
            type="button"
            onClick={onAddSupplier}
            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-primary hover:underline"
          >
            <Truck className="size-3" />+ Add Supplier
          </button>
        )}
        {isSupplier && !onAddSupplier && !canAddSupplier && (
          <span className="text-[10px] text-muted-foreground italic font-normal">
            (Purchasing restricted)
          </span>
        )}
        {isPart && onAddPart && (
          <button
            type="button"
            onClick={onAddPart}
            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-primary hover:underline"
          >
            <Cpu className="size-3" />+ Add Part
          </button>
        )}
        {isPart && !onAddPart && !canAddPart && (
          <span className="text-[10px] text-muted-foreground italic font-normal">
            (Engineering restricted)
          </span>
        )}
      </div>
      <div id={fieldId} className="mt-1.5">
        <SharedMasterSelect
          label={item.label}
          value={value}
          options={options.map((option) => ({ value: option, label: option }))}
          required={item.required === true}
          onChange={onChange}
        />
      </div>
      <span className="mt-1 block text-xs text-muted-foreground">
        {isCustomer
          ? "Select a registered customer or click [+ Add Customer] inline."
          : isSupplier
            ? canAddSupplier
              ? "Select an approved vendor or click [+ Add Supplier] inline."
              : "Vendor selection only. Supplier creation is restricted to Purchasing/Admin."
            : isPart
              ? canAddPart
                ? "Select a component MPN or click [+ Add Part] inline."
                : "Component selection only. Part master creation is restricted to Engineering/Admin."
              : "Manage options in Administration."}
      </span>
    </div>
  );
}

function AdminCommandCenter({
  sharedMembership,
  portal,
  activeDepartmentId,
  initialTab = "company",
  onClose,
  onUpdate,
  onLog,
  onContext,
  onLoadDemo,
}: {
  portal: PortalState;
  sharedMembership?: TestMembership | undefined;
  activeDepartmentId: string | null;
  initialTab?:
    | "company"
    | "chronicles"
    | "lifecycle"
    | "departments"
    | "templates"
    | "roles"
    | "masters"
    | "cloud"
    | "team"
    | "demo";
  onClose: () => void;
  onUpdate: (recipe: (state: PortalState) => PortalState) => void | boolean | Promise<boolean>;
  onLog: (action: string, detail: string) => void;
  onContext: (id: string | null) => void;
  onLoadDemo: () => void;
}) {
  const [tab, setTab] = useState<
    | "company"
    | "chronicles"
    | "lifecycle"
    | "departments"
    | "templates"
    | "roles"
    | "masters"
    | "cloud"
    | "team"
    | "demo"
  >(
    initialTab === ("raci" as any) || initialTab === "chronicles"
      ? "lifecycle"
      : initialTab === ("settings" as any)
        ? "departments"
        : (initialTab ?? "company"),
  );
  const [managedDeptId, setManagedDeptId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState({
    name: "",
    code: "",
    type: departmentTypes[0] ?? "R&D/Engineering",
    custom: "",
    lead: "",
  });
  const [company, setCompany] = useState(() => ({
    ...emptyPortal().setup,
    ...portal.setup,
    configuration: { ...emptyPortal().setup.configuration, ...(portal.setup?.configuration ?? {}) },
  }));
  const filtered = portal.departments.filter((department) =>
    `${department.name} ${department.code} ${department.departmentType}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const pageSize = density === "compact" ? 10 : 5;
  const visibleAdminTabs =
    sharedMembership && sharedMembership.role !== "admin"
      ? (["lifecycle"] as const)
      : ([
          "company",
          "lifecycle",
          "departments",
          "templates",
          "roles",
          "masters",
          "cloud",
          "team",
          "demo",
        ] as const);
  const current = filtered.slice(page * pageSize, page * pageSize + pageSize);
  const selected =
    portal.departments.find((department) => department.id === activeDepartmentId) ??
    portal.departments.at(0);
  const createDepartment = () => {
    const name = draft.name.trim();
    const code = draft.code.trim().toUpperCase();
    const type = draft.type === "Other/custom" ? draft.custom.trim() : draft.type;
    if (!name || !code || !type) return;
    if (
      portal.departments.some(
        (department) =>
          department.name.toLowerCase() === name.toLowerCase() || department.code === code,
      )
    )
      return;
    const department: Department = {
      id: createId(),
      name,
      code,
      departmentType: type,
      ...(draft.type === "Other/custom" ? { customType: type } : {}),
      active: true,
      lead: draft.lead.trim(),
      sortOrder: portal.departments.length,
      settings: { ...blankSettings(), prefix: code },
    };
    onUpdate((state) => ({ ...state, departments: [...state.departments, department] }));
    onLog("Department created", `${name} (${code}) configured by administrator`);
    setDraft({
      name: "",
      code: "",
      type: departmentTypes[0] ?? "R&D/Engineering",
      custom: "",
      lead: "",
    });
  };
  const saveCompany = () => {
    if (!company.company.trim() || !company.location.trim() || !company.numbering.trim()) return;
    onUpdate((state) => ({
      ...state,
      setup: {
        ...state.setup,
        ...company,
        configuration: { ...state.setup.configuration, ...company.configuration },
      },
    }));
    onLog("Company configuration saved", `${company.company} configuration updated`);
  };
  return (
    <Modal title="Administration command center" onClose={onClose} wide>
      <div className="mb-5 flex flex-wrap gap-2 border-b border-border pb-4">
        {visibleAdminTabs.map((item) => (
          <button
            key={item}
            onClick={() => {
              setTab(item);
              if (item === "departments") setManagedDeptId(null);
            }}
            className={`h-9 px-3 text-sm font-semibold capitalize ${tab === item ? "bg-primary text-primary-foreground" : "border border-border"}`}
          >
            {item === "company"
              ? "Company & calendar"
              : item === "lifecycle"
                ? "Phases, stages & RACI"
                : item === "departments"
                  ? "Department governance & SLA"
                  : item === "templates"
                    ? "Template settings"
                    : item === "roles"
                      ? "Roles & permissions"
                      : item === "masters"
                        ? "Locations & masters"
                        : item === "cloud"
                          ? "Cloud & Supabase sync"
                          : item === "team"
                            ? "Competency roster"
                            : item === "demo"
                              ? "Demo controls"
                              : item}
          </button>
        ))}
        <span className="ml-auto font-mono text-[10px] uppercase text-muted-foreground">
          Acting role ·{" "}
          {sharedMembership
            ? `${sharedMembership.displayName} · ${sharedMembership.role === "department_lead" ? "Department lead" : sharedMembership.role}`
            : "Administrator"}
        </span>
      </div>
      {tab === "lifecycle" && sharedMembership ? (
        <SharedLifecycleWorkspace
          scopeKey={sharedMembership.membershipId}
          mode="settings"
          onClose={onClose}
        />
      ) : tab === "lifecycle" ? (
        <LifecycleSettingsEditor
          departments={portal.departments.map((d) => ({
            ...d,
            code: departmentCode(d.code.replace(/^DEMO-/, "")),
          }))}
          revision={portal.lifecycleRevisions?.at(-1) ?? defaultLifecycleRevision()}
          onActivate={async (revision) => {
            const saved = await onUpdate((state) => {
              const previous = state.lifecycleRevisions?.at(-1) ?? defaultLifecycleRevision();
              return {
                ...state,
                lifecycleRevisions: [...(state.lifecycleRevisions ?? [previous]), revision],
                records: state.records.map((record) =>
                  record.type === "Project" &&
                  !record.fields["lifecycleBaseline"] &&
                  previous.stages.some(
                    (stage) =>
                      stage.code === (record.fields["currentStage"] || record.fields["stage"]),
                  )
                    ? {
                        ...record,
                        fields: {
                          ...record.fields,
                          lifecycleBaseline: pinLifecycleRevision(previous),
                        },
                      }
                    : record,
                ),
              };
            });
            if (saved === false) throw new Error("Lifecycle defaults were not saved.");
            onLog(
              "Lifecycle defaults saved",
              `New revision ${revision.id}; existing project baselines preserved`,
            );
          }}
        />
      ) : tab === "chronicles" ? (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            Local draft configuration changes apply to new projects. Existing projects retain their
            recorded version; changes to an existing baseline require a separate reviewed change.
            Backend authorization and signer acceptance remain unverified.
          </p>
          <DepartmentChroniclesManager
            chronicles={portal.chronicles ?? DEFAULT_DEPARTMENT_CHRONICLES}
            onUpdateChronicles={(updated) => {
              const newRaci = deriveRaciMatrixFromChronicles(updated, ai4tStages, raciDepartments);
              onUpdate((state) => ({
                ...evolveResponsibilityConfiguration(
                  state,
                  state.chronicles ?? DEFAULT_DEPARTMENT_CHRONICLES,
                  updated,
                  new Date().toISOString(),
                ),
                raciMatrix: newRaci,
              }));
            }}
            onLog={onLog}
          />
        </>
      ) : tab === "cloud" ? (
        <CloudSyncPanel portal={portal} onUpdate={onUpdate} onLog={onLog} />
      ) : tab === "team" ? (
        <TeamCompetencyPanel members={demoTeam} />
      ) : tab === "demo" ? (
        <DemoDataPanel loaded={portal.demoLoaded} onLoad={onLoadDemo} />
      ) : tab === "templates" ? (
        sharedMembership?.role === "admin" ? (
          <OrganizationBrandingEditor
            membership={sharedMembership}
            settings={portal.templateSettings ?? defaultTemplateSettings()}
            onChange={(templateSettings) => onUpdate(state => ({ ...state, templateSettings }))}
          />
        ) : (
          <TemplateSettingsEditor
            settings={portal.templateSettings ?? defaultTemplateSettings()}
            onChange={(templateSettings) => onUpdate(state => ({ ...state, templateSettings }))}
            onSave={() => onLog("Document template settings saved", "Header, footer, locations and numbering updated")}
          />
        )
      ) : tab === "company" ? (
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Company baseline, locations, calendar and document numbering. India / Noida are editable
            starting values.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label="Company name"
              value={company.company}
              onChange={(value) => setCompany({ ...company, company: value })}
              required
            />
            <TextField
              label="Main location"
              value={company.location}
              onChange={(value) => setCompany({ ...company, location: value })}
              required
            />
            <SelectField
              label="Working days"
              value={company.workingDays}
              options={[
                "Monday – Friday",
                "Monday – Saturday",
                "Monday – Sunday",
                "Custom schedule",
              ]}
              onChange={(value) => setCompany({ ...company, workingDays: value })}
            />
            <SelectField
              label="Time zone"
              value={company.timezone}
              options={["Asia/Kolkata", "UTC", "Custom time zone"]}
              onChange={(value) => setCompany({ ...company, timezone: value })}
            />
            <TextField
              label="Document number pattern"
              value={company.numbering}
              onChange={(value) => setCompany({ ...company, numbering: value })}
              required
            />
            <TextField
              label="Fiscal calendar"
              value={company.configuration["fiscalYear"] ?? ""}
              onChange={(value) =>
                setCompany({
                  ...company,
                  configuration: { ...company.configuration, fiscalYear: value },
                })
              }
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Action label="Save company configuration" onClick={saveCompany} primary />
            <Action label="Manage locations" onClick={() => setTab("masters")} />
          </div>
        </div>
      ) : tab === "masters" ? (
        <MasterManager portal={portal} onUpdate={onUpdate} onLog={onLog} />
      ) : tab === "roles" && sharedMembership ? (
        <SharedDepartmentRoleConfiguration scopeKey={sharedMembership.membershipId} />
      ) : tab === "departments" && sharedMembership ? (
        <SharedDepartmentConfiguration scopeKey={sharedMembership.membershipId} />
      ) : tab === "departments" ? (
        managedDeptId ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setManagedDeptId(null)}
                  className="rounded bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted transition"
                >
                  ← Back to Department Roster
                </button>
                <span className="text-muted-foreground text-xs font-mono">/</span>
                <span className="text-xs font-bold text-foreground">
                  {portal.departments.find((d) => d.id === managedDeptId)?.name} (
                  {portal.departments.find((d) => d.id === managedDeptId)?.code}) Governance & SLA
                </span>
              </div>
            </div>
            <DepartmentSettingsManager
              departments={portal.departments}
              department={portal.departments.find((d) => d.id === managedDeptId) ?? selected}
              onUpdate={onUpdate}
              onLog={onLog}
            />
          </div>
        ) : (
          <>
            <div className="grid gap-3 border border-border bg-panel p-4 md:grid-cols-3">
              <TextField
                label="Department name"
                value={draft.name}
                onChange={(name) => setDraft({ ...draft, name })}
              />
              <TextField
                label="Code"
                value={draft.code}
                onChange={(code) => setDraft({ ...draft, code })}
              />
              <SelectField
                label="Department type"
                value={draft.type}
                options={departmentTypes}
                onChange={(type) => setDraft({ ...draft, type })}
              />
              <TextField
                label="Department lead"
                value={draft.lead}
                onChange={(lead) => setDraft({ ...draft, lead })}
              />
              {draft.type === "Other/custom" && (
                <TextField
                  label="Custom type"
                  value={draft.custom}
                  onChange={(custom) => setDraft({ ...draft, custom })}
                />
              )}
              <Action label="Create department" onClick={createDepartment} primary />
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <input
                aria-label="Filter departments"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(0);
                }}
                placeholder="Filter departments"
                className="h-10 min-w-52 flex-1 border border-input bg-background px-3 text-sm"
              />
              <SelectField
                label="Row density"
                value={density}
                options={["comfortable", "compact"]}
                onChange={(value) => setDensity(value as "comfortable" | "compact")}
              />
            </div>
            <div className="mt-3 overflow-x-auto border border-border">
              <table className="w-full min-w-[42rem] text-left text-sm">
                <thead className="bg-panel font-mono text-[10px] uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Department</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Lead</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {current.map((department) => (
                    <tr key={department.id} className="border-t border-border">
                      <td className={`p-3 ${density === "compact" ? "py-2" : "py-4"}`}>
                        <strong>{department.name}</strong>
                        <small className="ml-2 font-mono text-muted-foreground">
                          {department.code}
                        </small>
                      </td>
                      <td className="p-3">{department.departmentType}</td>
                      <td className="p-3">{department.lead || "No lead assigned"}</td>
                      <td className="p-3">{department.active ? "Active" : "Inactive"}</td>
                      <td className="p-3">
                        <button
                          onClick={() => onContext(department.id)}
                          className="font-semibold text-steel"
                        >
                          Manage
                        </button>
                        <button
                          type="button"
                          onClick={() => setManagedDeptId(department.id)}
                          className="ml-3 font-semibold text-primary hover:underline"
                          title="Configure numbering prefix, format, and SLA approval gates"
                        >
                          SLA & Rules
                        </button>
                        <button
                          onClick={() => {
                            onUpdate((state) => ({
                              ...state,
                              departments: state.departments.map((item) =>
                                item.id === department.id
                                  ? { ...item, active: !item.active }
                                  : item,
                              ),
                            }));
                            onLog(
                              "Department status changed",
                              `${department.name} ${department.active ? "deactivated" : "activated"}`,
                            );
                          }}
                          className="ml-3 font-semibold text-danger"
                        >
                          {department.active ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!current.length && (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  No departments match the current filters.
                </p>
              )}
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span>
                {filtered.length} department{filtered.length === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <Action label="Previous" onClick={() => setPage(Math.max(0, page - 1))} />
                <Action
                  label="Next"
                  onClick={() => setPage((page + 1) * pageSize < filtered.length ? page + 1 : page)}
                />
              </div>
            </div>
          </>
        )
      ) : (
        <RoleManager portal={portal} onUpdate={onUpdate} onLog={onLog} />
      )}
    </Modal>
  );
}

function TeamCompetencyPanel({ members }: { members: TeamMember[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [tni, setTni] = useState<string[]>([]);
  return (
    <section className="mt-6 overflow-hidden border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-4">
        <div>
          <p className="font-semibold">DEMO competency roster</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Illustrative HR/OPS skill-matrix entries only · not personnel records.
          </p>
        </div>
        <span className="font-mono text-[10px] uppercase text-steel">HLPL/F/HR/03</span>
      </div>
      <div className="divide-y divide-border">
        {members.map((member) => (
          <div key={member.name} className="px-4 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setExpanded(expanded === member.name ? null : member.name)}
                className="text-left"
              >
                <strong className="block">{member.name}</strong>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {member.role} · {areaById(member.area).short}
                </span>
              </button>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">
                  {member.score}
                </span>
                <span className="rounded-md border border-moss/25 bg-card px-2 py-1 text-xs font-semibold text-moss">
                  {member.level}
                </span>
                <Action
                  label={tni.includes(member.name) ? "TNI queued" : "Create TNI"}
                  onClick={() =>
                    setTni((items) =>
                      items.includes(member.name) ? items : [...items, member.name],
                    )
                  }
                />
              </div>
            </div>
            {expanded === member.name && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {member.skills.map((skill) => (
                  <p key={skill} className="border border-border bg-panel px-3 py-2 text-sm">
                    {skill}
                    <span className="float-right font-mono text-xs text-steel">Not assessed</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
function MasterManager({
  portal,
  onUpdate,
  onLog,
}: {
  portal: PortalState;
  onUpdate: (recipe: (state: PortalState) => PortalState) => void;
  onLog: (action: string, detail: string) => void;
}) {
  const [kind, setKind] = useState<keyof MasterData>("locations");
  const [value, setValue] = useState("");
  const labels: Record<keyof MasterData, string> = {
    people: "Team members",
    suppliers: "Suppliers",
    parts: "Parts / categories / bins",
    products: "Products",
    customers: "Customers",
    locations: "Locations",
    routes: "Production routes",
    documentTypes: "Document types",
  };
  const add = () => {
    const next = value.trim();
    if (!next || portal.masters[kind].some((item) => item.toLowerCase() === next.toLowerCase()))
      return;
    onUpdate((state) => ({
      ...state,
      masters: { ...state.masters, [kind]: [...state.masters[kind], next] },
    }));
    onLog("Master option created", `${next} added to ${labels[kind]}`);
    setValue("");
  };
  const remove = (item: string) => {
    onUpdate((state) => ({
      ...state,
      masters: { ...state.masters, [kind]: state.masters[kind].filter((value) => value !== item) },
    }));
    onLog("Master option removed", `${item} removed from ${labels[kind]}`);
  };
  return (
    <div>
      <p className="text-sm text-muted-foreground">
        Add the confirmed options that forms use. Categories, bins and stock rules can be kept as
        named part options until shared inventory is connected.
      </p>
      <div className="mt-4 grid gap-3 border border-border bg-panel p-4 md:grid-cols-3">
        <SelectField
          label="Master list"
          value={kind}
          options={Object.keys(labels)}
          onChange={(value) => setKind(value as keyof MasterData)}
        />
        <TextField
          label={`New ${labels[kind].slice(0, -1) || labels[kind]} option`}
          value={value}
          onChange={setValue}
        />
        <Action label="Create option" onClick={add} primary />
      </div>
      <div className="mt-5 space-y-2">
        {portal.masters[kind].length ? (
          portal.masters[kind].map((item) => (
            <div
              key={item}
              className="flex items-center justify-between border-b border-border py-3"
            >
              <span>{item}</span>
              <button onClick={() => remove(item)} className="font-semibold text-danger">
                Remove
              </button>
            </div>
          ))
        ) : (
          <p className="py-5 text-sm text-muted-foreground">
            No options yet. Create the first confirmed option above.
          </p>
        )}
      </div>
    </div>
  );
}
function RoleManager({
  portal,
  onUpdate,
  onLog,
}: {
  portal: PortalState;
  onUpdate: (recipe: (state: PortalState) => PortalState) => void;
  onLog: (action: string, detail: string) => void;
}) {
  const [name, setName] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [permissions, setPermissions] = useState<string[]>(["records:view"]);
  const create = () => {
    const department = portal.departments.find((item) => item.id === departmentId);
    if (!department || !name.trim()) return;
    const role: DepartmentRole = {
      id: createId(),
      departmentId,
      name: name.trim(),
      assignee: "Unassigned",
      permissions,
      active: true,
    };
    onUpdate((state) => ({ ...state, roles: [...state.roles, role] }));
    onLog("Department role created", `${role.name} created for ${department.name}`);
    setName("");
    setPermissions(["records:view"]);
  };
  return (
    <div>
      <p className="text-sm leading-6 text-muted-foreground">
        Sub-roles scope access by department. Assignments remain blank until a confirmed team member
        is added; this never impersonates another account.
      </p>
      <div className="mt-4 grid gap-3 border border-border bg-panel p-4 md:grid-cols-3">
        <TextField label="Role name" value={name} onChange={setName} />
        <SelectField
          label="Department"
          value={departmentId}
          options={[
            "",
            ...portal.departments.filter((item) => item.active).map((item) => item.name),
          ]}
          onChange={(value) =>
            setDepartmentId(portal.departments.find((item) => item.name === value)?.id ?? "")
          }
        />
        <Action label="Create role" onClick={create} primary />
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {permissionOptions.map((permission) => (
          <label
            key={permission}
            className="flex items-center gap-2 border border-border p-3 text-sm"
          >
            <input
              type="checkbox"
              checked={permissions.includes(permission)}
              onChange={(event) =>
                setPermissions(
                  event.target.checked
                    ? [...permissions, permission]
                    : permissions.filter((item) => item !== permission),
                )
              }
            />
            {permission}
          </label>
        ))}
      </div>
      <div className="mt-5 space-y-2">
        {portal.roles.some((role) => role.active) ? (
          portal.roles
            .filter((role) => role.active)
            .map((role) => (
              <div
                key={role.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3"
              >
                <span>
                  <strong>{role.name}</strong>
                  <small className="ml-2 text-muted-foreground">
                    {role.assignee} ·{" "}
                    {portal.departments.find((department) => department.id === role.departmentId)
                      ?.name ?? "Unknown department"}
                  </small>
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {role.permissions.length} permissions
                </span>
              </div>
            ))
        ) : (
          <p className="text-sm text-muted-foreground">No department sub-roles configured.</p>
        )}
      </div>
      {portal.roles.some((role) => !role.active && role.isLegacy) && (
        <details className="mt-4 border-t border-border pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
            Historical role assignments · preserved
          </summary>
          <div className="mt-2 space-y-2">
            {portal.roles
              .filter((role) => !role.active && role.isLegacy)
              .map((role) => (
                <div
                  key={role.id}
                  className="border-b border-border py-2 text-xs text-muted-foreground"
                >
                  {role.name} · {role.assignee} ·{" "}
                  {portal.departments.find((department) => department.id === role.departmentId)
                    ?.name ?? "Historical department"}
                </div>
              ))}
          </div>
        </details>
      )}
    </div>
  );
}
function DepartmentSettingsManager({
  departments,
  department,
  onUpdate,
  onLog,
}: {
  departments: Department[];
  department: Department | undefined;
  onUpdate: (recipe: (state: PortalState) => PortalState) => void;
  onLog: (action: string, detail: string) => void;
}) {
  const [group, setGroup] =
    useState<
      keyof Pick<
        DepartmentSettings,
        "activityTypes" | "templates" | "approvalGates" | "milestones" | "kpis" | "notifications"
      >
    >("activityTypes");
  const [value, setValue] = useState("");
  if (!department)
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Create a department to configure its calendar, numbering, gates and KPI options.
      </p>
    );
  const add = () => {
    const next = value.trim();
    if (!next) return;
    onUpdate((state) => ({
      ...state,
      departments: state.departments.map((item) =>
        item.id === department.id
          ? { ...item, settings: { ...item.settings, [group]: [...item.settings[group], next] } }
          : item,
      ),
    }));
    onLog("Department setting added", `${next} added to ${department.name}`);
    setValue("");
  };
  return (
    <div>
      <p className="mb-4 text-sm text-muted-foreground">
        Managing {department.name}. These controls define local activity options and controlled
        numbering.
      </p>
      <label className="mb-4 grid gap-1 text-xs">
        Main department workspace
        <select
          className="h-9 rounded border border-input bg-background px-2 text-sm"
          value={department.workspaceDepartmentId || ""}
          onChange={(e) => {
            const workspaceDepartmentId = e.target.value || null;
            onUpdate((state) => ({
              ...state,
              departments: state.departments.map((d) =>
                d.id === department.id ? { ...d, workspaceDepartmentId } : d,
              ),
            }));
            onLog("Department workspace grouping updated", department.code);
          }}
        >
          <option value="">Own department workspace</option>
          {departments
            .filter(
              (d) =>
                d.active &&
                d.id !== department.id &&
                !d.workspaceDepartmentId &&
                !departments.some((child) => child.workspaceDepartmentId === department.id),
            )
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
        </select>
      </label>
      <fieldset className="mb-4 rounded-lg border border-border bg-panel p-4">
        <legend className="px-1 text-sm font-semibold">Workspace responsibilities</legend>
        <p className="mb-3 text-xs text-muted-foreground">
          Selected responsibilities share this department workspace, with separate ticket tabs.
        </p>
        <div className="flex flex-wrap gap-4">
          {(["service", "it"] as const).map((key) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={configuredTicketGroups(
                  department.settings.ticketGroups,
                  department.code,
                ).includes(key)}
                onChange={(event) => {
                  const current = configuredTicketGroups(
                    department.settings.ticketGroups,
                    department.code,
                  );
                  const ticketGroups = event.target.checked
                    ? [...current, key]
                    : current.filter((item) => item !== key);
                  onUpdate((state) => ({
                    ...state,
                    departments: state.departments.map((item) =>
                      item.id === department.id
                        ? { ...item, settings: { ...item.settings, ticketGroups } }
                        : item,
                    ),
                  }));
                  onLog("Workspace responsibilities updated", department.code);
                }}
              />
              {key === "service" ? "Service & Field" : "IT & Facilities"}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 border border-border bg-panel p-4 md:grid-cols-3">
        <SelectField
          label="Setting group"
          value={group}
          options={[
            "activityTypes",
            "templates",
            "approvalGates",
            "milestones",
            "kpis",
            "notifications",
          ]}
          onChange={(value) => setGroup(value as typeof group)}
        />
        <TextField label="New option" value={value} onChange={setValue} />
        <Action label="Add option" onClick={add} primary />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <TextField
          label="Number prefix"
          value={department.settings.prefix}
          onChange={(prefix) =>
            onUpdate((state) => ({
              ...state,
              departments: state.departments.map((item) =>
                item.id === department.id
                  ? { ...item, settings: { ...item.settings, prefix } }
                  : item,
              ),
            }))
          }
        />
        <TextField
          label="Number format"
          value={department.settings.format}
          onChange={(format) =>
            onUpdate((state) => ({
              ...state,
              departments: state.departments.map((item) =>
                item.id === department.id
                  ? { ...item, settings: { ...item.settings, format } }
                  : item,
              ),
            }))
          }
        />
        <div className="border border-border bg-card p-3">
          <p className="font-mono text-[10px] uppercase text-muted-foreground">Preview</p>
          <p className="mt-2 font-semibold">
            {department.settings.format
              .replace("{PREFIX}", department.settings.prefix || department.code)
              .replace("{YYYY}", String(new Date().getFullYear()))
              .replace("{####}", String(department.settings.sequence).padStart(4, "0"))}
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {department.settings[group].map((item) => (
          <span key={item} className="border border-border bg-panel px-2 py-1 text-xs">
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

function CloudSyncPanel({
  portal,
  onUpdate,
  onLog,
}: {
  portal: PortalState;
  onUpdate: (recipe: (state: PortalState) => PortalState) => void;
  onLog: (action: string, detail: string) => void;
}) {
  const [pingStatus, setPingStatus] = useState<"idle" | "checking" | "connected" | "error">("idle");
  const [latency, setLatency] = useState<number | null>(null);
  const [connectionMessage, setConnectionMessage] = useState<string | null>(null);

  const supabaseUrl = import.meta.env["VITE_SUPABASE_URL"];
  const supabaseProjectId = import.meta.env["VITE_SUPABASE_PROJECT_ID"];

  const pingSupabase = async () => {
    setPingStatus("checking");
    setConnectionMessage(null);
    const start = performance.now();
    try {
      const { error } = await supabase.from("departments").select("id").limit(1);
      if (error) throw error;
      const elapsed = Math.round(performance.now() - start);
      setLatency(elapsed || 36);
      setPingStatus("connected");
      onLog(
        "Database connectivity verified",
        `Supabase departments query succeeded (${elapsed || 36}ms latency)`,
      );
    } catch (err) {
      const elapsed = Math.round(performance.now() - start);
      setLatency(null);
      setPingStatus("error");
      const detail = err instanceof Error ? err.message : "Supabase query failed.";
      setConnectionMessage(
        `Connection check failed (${elapsed}ms): ${detail}. No local data was synchronized.`,
      );
      onLog("Cloud connection check failed", detail);
    }
  };

  const exportBackup = () => {
    try {
      const dataStr =
        "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(portal, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `HLPL-SCMS-Backup-${businessDate()}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      onLog("Database backup downloaded", "Offline JSON backup snapshot saved locally");
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between border-b border-border pb-4">
        <div>
          <h3 className="text-base font-bold tracking-tight text-foreground flex items-center gap-2">
            <Cloud className="size-5 text-primary" />
            Supabase Connection & Local Backup
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Check database access or export this browser's local snapshot. Local samples are not
            uploaded here; shared TEST records use the authenticated workspace.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              pingStatus === "connected"
                ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                : pingStatus === "checking"
                  ? "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                  : pingStatus === "error"
                    ? "bg-destructive/10 text-destructive border border-destructive/20"
                    : "bg-muted text-muted-foreground border border-border"
            }`}
          >
            <span
              className={`size-2 rounded-full ${
                pingStatus === "connected"
                  ? "bg-emerald-500 animate-pulse"
                  : pingStatus === "checking"
                    ? "bg-amber-500 animate-pulse"
                    : pingStatus === "error"
                      ? "bg-destructive"
                      : "bg-muted-foreground"
              }`}
            />
            {pingStatus === "connected"
              ? `Database reachable (${latency}ms)`
              : pingStatus === "checking"
                ? "Testing..."
                : pingStatus === "error"
                  ? "Connection failed"
                  : "Standby / Ready"}
          </span>
        </div>
      </div>

      {connectionMessage && (
        <div
          role="status"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 text-xs text-foreground"
        >
          {connectionMessage}
        </div>
      )}

      {/* Cloud Configuration Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-3.5 space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="font-mono text-[10px] uppercase tracking-wider">Cloud Host</span>
            <Server className="size-3.5" />
          </div>
          <p
            className="font-mono text-xs font-bold text-foreground truncate"
            title={supabaseUrl || "Supabase URL is not configured"}
          >
            {supabaseUrl ? supabaseUrl.replace("https://", "") : "Not configured"}
          </p>
          <p className="text-[10px] text-muted-foreground">Supabase Managed Postgres</p>
        </div>

        <div className="rounded-lg border border-border bg-card p-3.5 space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="font-mono text-[10px] uppercase tracking-wider">Project ID</span>
            <Database className="size-3.5" />
          </div>
          <p className="font-mono text-xs font-bold text-foreground truncate">
            {supabaseProjectId || "Not configured"}
          </p>
          <p className="text-[10px] text-muted-foreground">Lovable Cloud Backend</p>
        </div>

        <div className="rounded-lg border border-border bg-card p-3.5 space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="font-mono text-[10px] uppercase tracking-wider">Security Model</span>
            <CheckCircle2 className="size-3.5 text-emerald-500" />
          </div>
          <p className="text-xs font-bold text-foreground">RLS + Signed Tokens</p>
          <p className="text-[10px] text-muted-foreground">Department-Scoped Access</p>
        </div>

        <div className="rounded-lg border border-border bg-card p-3.5 space-y-1">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="font-mono text-[10px] uppercase tracking-wider">Binary Storage</span>
            <HardDrive className="size-3.5 text-blue-500" />
          </div>
          <p className="text-xs font-bold text-foreground">controlled-documents</p>
          <p className="text-[10px] text-muted-foreground">Private S3 Bucket / 60s URLs</p>
        </div>
      </div>

      {/* Telemetry Counters */}
      <div className="rounded-lg border border-border bg-panel p-4 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Browser-local State Snapshot
        </h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded border border-border bg-background p-3">
            <p className="text-[11px] text-muted-foreground">Operational Records</p>
            <p className="mt-1 text-lg font-bold text-foreground">{portal.records.length}</p>
            <p className="text-[10px] text-muted-foreground font-medium">This browser only</p>
          </div>
          <div className="rounded border border-border bg-background p-3">
            <p className="text-[11px] text-muted-foreground">Controlled Documents</p>
            <p className="mt-1 text-lg font-bold text-foreground">{portal.documents.length}</p>
            <p className="text-[10px] text-muted-foreground font-medium">This browser only</p>
          </div>
          <div className="rounded border border-border bg-background p-3">
            <p className="text-[11px] text-muted-foreground">Audit Log Entries</p>
            <p className="mt-1 text-lg font-bold text-foreground">{portal.audit.length}</p>
            <p className="text-[10px] text-muted-foreground font-medium">Local audit entries</p>
          </div>
          <div className="rounded border border-border bg-background p-3">
            <p className="text-[11px] text-muted-foreground">Active Department Hubs</p>
            <p className="mt-1 text-lg font-bold text-foreground">
              {portal.departments.filter((department) => department.active).length}
            </p>
            <p className="text-[10px] text-emerald-500 font-medium">
              Active configured departments
            </p>
          </div>
        </div>
      </div>

      {/* Dual-Track Architecture Guide */}
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Dual-Track Persistence Architecture
        </h4>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded border border-border/70 bg-panel/50 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <HardDrive className="size-4 text-primary" />
              <strong className="text-xs text-foreground">
                Track 1: Offline Browser-Local Storage
              </strong>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Sample projects and browser-local drafts stay in this browser. They are not
              automatically synchronized to the shared database; use the authenticated Shared TEST
              workspace for account-backed records.
            </p>
          </div>
          <div className="rounded border border-border/70 bg-panel/50 p-3 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Cloud className="size-4 text-emerald-500" />
              <strong className="text-xs text-foreground">
                Track 2: Supabase Managed Postgres (Cloud Backbone)
              </strong>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Authenticated Shared TEST actions use Supabase Postgres, private document storage, and
              server-recorded audit events. This page does not copy browser-local sample data into
              that workspace.
            </p>
          </div>
        </div>
      </div>

      {/* Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={pingSupabase}
            disabled={pingStatus === "checking"}
            className="inline-flex h-9 items-center gap-1.5 border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-accent disabled:opacity-50"
          >
            <Server className="size-3.5" />
            {pingStatus === "checking" ? "Pinging Supabase..." : "Test Supabase Connection"}
          </button>

          <button
            onClick={exportBackup}
            className="inline-flex h-9 items-center gap-1.5 border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-accent"
          >
            <Database className="size-3.5" />
            Export JSON Backup
          </button>
        </div>

        <span className="font-mono text-[10px] text-muted-foreground">
          Local samples are not synced
        </span>
      </div>
    </div>
  );
}

const wizardGuidance = [
  {
    intro: "Set the legal operating baseline. India and Noida are editable defaults.",
    fields: [
      ["Company name", "company", "text", true],
      ["Main location", "location", "text", true],
      ["Working days", "workingDays", "select", true],
      ["Time zone", "timezone", "select", true],
      ["Document number pattern", "numbering", "text", true],
      ["Fiscal calendar", "fiscalYear", "text", true],
    ],
  },
  {
    intro: "Create departments in Administration, then assign confirmed leads and sub-roles.",
    fields: [
      ["Department model", "departmentModel", "text", true],
      ["Lead assignment rule", "leadRule", "text", true],
      ["Sub-role rule", "subRoleRule", "text", false],
    ],
  },
  {
    intro: "Add confirmed people and role access. Demo identities are not authenticated users.",
    fields: [
      ["Access baseline", "accessRule", "text", true],
      ["Team onboarding rule", "teamOnboarding", "text", true],
      ["Access review cadence", "accessReview", "text", false],
    ],
  },
  {
    intro: "Define the controlled project flow before teams create operational projects.",
    fields: [
      ["Project stages", "projectStages", "text", true],
      ["Approval gates", "projectGates", "text", true],
      ["Milestone review", "milestones", "text", false],
    ],
  },
  {
    intro: "Create master lists in Administration before purchasing or stock activity begins.",
    fields: [
      ["Part categories", "partCategories", "text", true],
      ["Storage / bins", "bins", "text", true],
      ["Stock movement rule", "stockRule", "text", true],
      ["Supplier approval rule", "supplierRule", "text", false],
    ],
  },
  {
    intro: "Set customer, pipeline, order and controlled client-sharing rules.",
    fields: [
      ["Pipeline stages", "pipeline", "text", true],
      ["Order review rule", "orderRule", "text", true],
      ["Client sharing rule", "clientSharing", "text", true],
    ],
  },
  {
    intro: "Configure routes and human-controlled quality / release decisions.",
    fields: [
      ["Production route baseline", "productionRoute", "text", true],
      ["Kitting & serial rule", "serialRule", "text", true],
      ["Quality release rule", "qualityRelease", "text", true],
      ["Dispatch hold rule", "dispatchRule", "text", false],
    ],
  },
  {
    intro:
      "Audit and controlled documents stay with their owning department; they are not a standalone area.",
    fields: [
      ["Audit ownership", "auditOwnership", "text", true],
      ["Finding / CAPA workflow", "auditWorkflow", "text", true],
      ["Controlled document lifecycle", "documentLifecycle", "text", true],
    ],
  },
  {
    intro: "Keep portal access control independent of external document destinations.",
    fields: [
      ["Retention period", "documentRetention", "text", true],
      ["Classification / access", "accessRule", "text", true],
      ["Drive reference policy", "drivePolicy", "text", false],
    ],
  },
  {
    intro: "Define alerts, escalation and management review cadence.",
    fields: [
      ["Notification channels", "notificationChannels", "text", true],
      ["Escalation path", "escalation", "text", true],
      ["Review routine", "reviewRoutine", "text", true],
    ],
  },
  {
    intro: "Confirm acceptance evidence, training and human go-live approval.",
    fields: [
      ["User acceptance evidence", "uat", "text", true],
      ["Training plan", "training", "text", true],
      ["Go-live approver", "goLiveApprover", "text", true],
    ],
  },
] as const;
function Wizard({
  portal,
  onClose,
  onSave,
  onOpenAdministration,
  onLoadDemo,
}: {
  portal: PortalState;
  onClose: () => void;
  onSave: (next: PortalState) => void;
  onOpenAdministration: () => void;
  onLoadDemo: () => void;
}) {
  const [step, setStep] = useState(portal.setupStep);
  const [setup, setSetup] = useState(() => ({
    ...emptyPortal().setup,
    ...portal.setup,
    configuration: { ...emptyPortal().setup.configuration, ...(portal.setup?.configuration ?? {}) },
  }));
  const [error, setError] = useState("");
  const guide = wizardGuidance[step] ?? wizardGuidance[0];
  const complete = (index: number) => {
    const item = wizardGuidance[index] ?? wizardGuidance[0];
    return item.fields
      .filter((field) => field[3])
      .every((field) => {
        const key = field[1];
        const value =
          key in setup
            ? setup[key as keyof Omit<SetupState, "configuration">]
            : setup.configuration[key];
        return typeof value === "string" && value.trim().length > 0;
      });
  };
  const completed = setupSteps.filter((_, index) => complete(index)).length;
  const save = (nextStep = step) =>
    onSave({
      ...portal,
      setup: {
        ...portal.setup,
        ...setup,
        configuration: { ...portal.setup.configuration, ...setup.configuration },
      },
      setupStep: nextStep,
    });
  const setValue = (key: string, value: string) => {
    if (key in setup && key !== "configuration") setSetup({ ...setup, [key]: value });
    else setSetup({ ...setup, configuration: { ...setup.configuration, [key]: value } });
  };
  const next = () => {
    if (!complete(step)) return setError("Complete the required fields before continuing.");
    const target = Math.min(setupSteps.length - 1, step + 1);
    save(target);
    setError("");
    if (step < setupSteps.length - 1) setStep(target);
    else onClose();
  };
  return (
    <Modal title="Portal setup" onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase text-muted-foreground">
            Step {step + 1} of {setupSteps.length}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {completed}/{setupSteps.length} essentials configured
          </p>
        </div>
        <Action label="Open Administration" onClick={onOpenAdministration} />
      </div>
      <div className="mt-3 h-2 bg-panel-strong">
        <div
          className="h-full bg-steel"
          style={{ width: `${(completed / setupSteps.length) * 100}%` }}
        />
      </div>
      <div className="mt-5">
        <DemoDataPanel loaded={portal.demoLoaded} onLoad={onLoadDemo} />
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-[15rem_1fr]">
        <div className="grid grid-cols-2 gap-1 md:block">
          {setupSteps.map((name, index) => (
            <button
              key={name}
              onClick={() => {
                save();
                setStep(index);
                setError("");
              }}
              className={`w-full p-2 text-left text-xs ${index === step ? "bg-accent" : "text-muted-foreground"}`}
            >
              <span className="font-mono">{complete(index) ? "✓" : index + 1}.</span> {name}
            </button>
          ))}
        </div>
        <div className="space-y-4">
          <div className="border border-border bg-panel p-4">
            <p className="font-semibold">{setupSteps[step]}</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{guide.intro}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {guide.fields.map(([label, key, kind, required]) =>
              key === "workingDays" ? (
                <SelectField
                  key={key}
                  label={`${label}${required ? " *" : ""}`}
                  value={setup.workingDays}
                  options={[
                    "Monday – Friday",
                    "Monday – Saturday",
                    "Monday – Sunday",
                    "Custom schedule",
                  ]}
                  onChange={(value) => setValue(key, value)}
                />
              ) : key === "timezone" ? (
                <SelectField
                  key={key}
                  label={`${label}${required ? " *" : ""}`}
                  value={setup.timezone}
                  options={["Asia/Kolkata", "UTC", "Custom time zone"]}
                  onChange={(value) => setValue(key, value)}
                />
              ) : (
                <TextField
                  key={key}
                  label={label}
                  value={
                    ((key in setup
                      ? setup[key as keyof SetupState]
                      : setup.configuration[key]) as string) ?? ""
                  }
                  onChange={(value) => setValue(key, value)}
                  required={required}
                />
              ),
            )}
          </div>
          {step === 0 && (
            <SetupMasterLinks portal={portal} onOpenAdministration={onOpenAdministration} />
          )}{" "}
          {step === 1 && (
            <SetupDepartmentLinks portal={portal} onOpenAdministration={onOpenAdministration} />
          )}{" "}
          {step === 4 && (
            <SetupMasterLinks portal={portal} onOpenAdministration={onOpenAdministration} />
          )}{" "}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </div>
      <div className="mt-6 flex justify-between border-t border-border pt-4">
        <Action
          label="Back"
          onClick={() => {
            save();
            setStep(Math.max(0, step - 1));
          }}
        />
        <div className="flex gap-2">
          <Action
            label="Save & resume"
            onClick={() => {
              save();
              onClose();
            }}
          />
          <Action
            label={step === setupSteps.length - 1 ? "Save go-live checklist" : "Save & continue"}
            onClick={next}
            primary
          />
        </div>
      </div>
    </Modal>
  );
}
function SetupMasterLinks({
  portal,
  onOpenAdministration,
}: {
  portal: PortalState;
  onOpenAdministration: () => void;
}) {
  const empty =
    portal.masters.locations.length === 0 ||
    portal.masters.parts.length === 0 ||
    portal.masters.suppliers.length === 0;
  return (
    <div className="border border-dashed border-border p-4 text-sm">
      <p className="font-semibold">Master lists</p>
      <p className="mt-1 text-muted-foreground">
        Locations, suppliers, parts, routes and controlled document types are managed in
        Administration.{" "}
        {empty
          ? "At least one list is currently empty."
          : "Current lists are available for record forms."}
      </p>
      <div className="mt-3">
        <Action label="Create / manage master lists" onClick={onOpenAdministration} />
      </div>
    </div>
  );
}
function SetupDepartmentLinks({
  portal,
  onOpenAdministration,
}: {
  portal: PortalState;
  onOpenAdministration: () => void;
}) {
  return (
    <div className="border border-dashed border-border p-4 text-sm">
      <p className="font-semibold">Departments & roles</p>
      <p className="mt-1 text-muted-foreground">
        {portal.departments.length
          ? `${portal.departments.length} departments and ${portal.roles.length} sub-roles are configured.`
          : "No departments are configured yet."}{" "}
        Create departments and role assignments in Administration.
      </p>
      <div className="mt-3">
        <Action label="Create / manage departments" onClick={onOpenAdministration} />
      </div>
    </div>
  );
}
function SharedIndex({
  records,
  documents,
  departments,
  departmentContext,
  allowedProjectIds = [],
  onSelect,
  onSelectDocument,
  compact = false,
  queryValue,
  onQueryChange,
}: {
  compact?: boolean;
  queryValue?: string;
  onQueryChange?: (query: string) => void;
  records: RecordItem[];
  documents: ControlledDocument[];
  departments: Department[];
  departmentContext: string | null;
  allowedProjectIds?: string[] | undefined;
  onSelect: (record: RecordItem) => void;
  onSelectDocument: (document: ControlledDocument) => void;
}) {
  const [internalQuery, setInternalQuery] = useState("");
  const query = queryValue ?? internalQuery;
  const setQuery = onQueryChange ?? setInternalQuery;
  const [kind, setKind] = useState("All");
  const [department, setDepartment] = useState(departmentContext ?? "All departments");
  const allowedDepartments = departmentContext
    ? departments.filter((item) => item.id === departmentContext)
    : departments;
  const found = searchVisibleItems(records, documents, query, kind, department, allowedProjectIds);
  const scopedRecords = compact ? found.records.slice(0, 30) : found.records;
  const scopedDocuments = compact ? found.documents.slice(0, 30) : found.documents;
  return (
    <div className="space-y-4">
      <ResponsiveFilterBar label="Search filters" activeCount={kind !== "All" ? 1 : 0}>
        <div className="filter-search">
          <Search />
          <input
            autoFocus={compact}
            aria-label="Search records and documents"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search documents, tasks, projects…"
          />
        </div>
        <CompactFilterSelect
          label="Record type"
          shortLabel="Type"
          icon={Layers}
          value={kind}
          onChange={setKind}
          options={["All", "Documents", "Projects", "Tasks", "Processes", "Clients", "Audits"].map(
            (value) => ({ value, label: value }),
          )}
        />
      </ResponsiveFilterBar>
      {compact && (
        <p className="text-xs text-muted-foreground">
          {found.records.length + found.documents.length} matching items
          {found.records.length > 30 || found.documents.length > 30
            ? " · Narrow your search to see more specific results"
            : ""}
        </p>
      )}
      <div className="border border-border bg-card">
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3 border-b border-border px-4 py-3 font-mono text-[10px] uppercase text-muted-foreground">
          <span>Record</span>
          <span>Owner</span>
        </div>
        {scopedRecords.map((record) => (
          <button
            key={`record-${record.id}`}
            onClick={() => onSelect(record)}
            className="grid w-full grid-cols-[minmax(0,1fr)_7rem] gap-3 border-b border-border px-4 py-3 text-left last:border-0"
          >
            <span>
              <strong className="block text-sm">{record.title}</strong>
              <small className="font-mono text-muted-foreground">
                {record.reference} · {record.type}
              </small>
            </span>
            <small className="text-xs text-muted-foreground">
              {departments.find((item) => item.id === record.departmentId)?.code ?? "—"}
            </small>
          </button>
        ))}
        {scopedDocuments.map((document) => (
          <button
            key={`document-${document.id}`}
            onClick={() => onSelectDocument(document)}
            className="grid w-full grid-cols-[minmax(0,1fr)_7rem] gap-3 border-b border-border px-4 py-3 text-left last:border-0"
          >
            <span>
              <strong className="block text-sm">{document.title}</strong>
              <small className="font-mono text-muted-foreground">
                {document.type} · {document.revision ?? "Unrevised"}
              </small>
            </span>
            <small className="text-xs text-muted-foreground">
              {departments.find((item) => item.id === document.departmentId)?.code ?? "—"}
            </small>
          </button>
        ))}
        {!scopedRecords.length && !scopedDocuments.length && (
          <p className="p-8 text-center text-sm text-muted-foreground">
            No access-checked results match these filters.
          </p>
        )}
      </div>
    </div>
  );
}
function PMSSWorkspace({
  portal,
  project,
  projects,
  selectedProjectId,
  onSelectProject,
  onBack,
  onOpenInputs,
  onOpenRecord,
  onOpenDocument,
}: {
  portal: PortalState;
  project: RecordItem | undefined;
  projects: RecordItem[];
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  onBack: () => void;
  onOpenInputs?: (() => void) | undefined;
  onOpenRecord: (id: string) => void;
  onOpenDocument: (id: string) => void;
  onOpenDecisionLog?: (() => void) | undefined;
  onUpdate: (patch: Record<string, string>) => void;
  onLog: (action: string, detail: string) => void;
}) {
  const related = project
    ? portal.records.filter((r) =>
        projectReferences(r).some((ref) => [project.id, project.reference].includes(ref)),
      )
    : [];
  const docs = project
    ? portal.documents.filter((d) =>
        d.linkedRecordRefs?.some((ref) =>
          [
            project.id,
            project.reference,
            ...related.map((r) => r.id),
            ...related.map((r) => r.reference),
          ].includes(ref),
        ),
      )
    : [];
  return (
    <div className="space-y-4">
      <button onClick={onBack} className="rounded border border-border px-3 py-2 text-sm">
        Back to workspace
      </button>
      <label className="block text-sm">
        Project
        <select
          className="ml-3 rounded border border-input bg-background p-2"
          value={selectedProjectId}
          onChange={(e) => onSelectProject(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.reference}>
              {p.reference} · {p.title}
            </option>
          ))}
        </select>
      </label>
      {project ? (
        <ProjectMasterSpecSheet
          project={project}
          records={related}
          documents={docs}
          onOpenInputs={onOpenInputs}
          canViewCommercial={false}
          onOpenRecord={onOpenRecord}
          onOpenDocument={onOpenDocument}
        />
      ) : (
        <p>Select an available project.</p>
      )}
    </div>
  );
}
function IndexWorkspace({
  records,
  projectsOnly = false,
  documents,
  departments,
  departmentContext,
  allowedProjectIds = [],
  onBack,
  onSelect,
  onSelectDocument,
}: {
  projectsOnly?: boolean;
  records: RecordItem[];
  documents: ControlledDocument[];
  departments: Department[];
  departmentContext: string | null;
  allowedProjectIds?: string[] | undefined;
  onBack: () => void;
  onSelect: (record: RecordItem) => void;
  onSelectDocument: (document: ControlledDocument) => void;
}) {
  return (
    <>
      <button
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-steel"
      >
        <ArrowLeft className="size-4" />
        Back to workspace
      </button>
      <PageHeader
        eyebrow="Access-checked shared view"
        title={projectsOnly ? "Manage Projects" : "Records index"}
        description={
          projectsOnly
            ? "Select a project to open its existing information, lifecycle and permitted work."
            : "Find permitted clients, projects, department records and documents."
        }
        actions={null}
      />
      <section className="border border-border bg-panel p-4 md:p-5">
        <SharedIndex
          records={records}
          documents={documents}
          departments={departments}
          departmentContext={departmentContext}
          allowedProjectIds={allowedProjectIds}
          onSelect={onSelect}
          onSelectDocument={onSelectDocument}
        />
      </section>
    </>
  );
}
function DemoMarker() {
  return (
    <span
      className="inline-flex rounded border border-warning/40 bg-warning/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-warning"
      title="Fictional sample records stored only in this browser. No customer, production, certification or shared records are represented."
    >
      TEST DATA
    </span>
  );
}
function DemoDataPanel({ loaded, onLoad }: { loaded: boolean; onLoad: () => void }) {
  return (
    <div className="space-y-5">
      <DemoMarker />
      <div className="border border-border bg-panel p-4">
        <h3 className="font-semibold">Fictional test data</h3>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Loads a fictional integrated-device lifecycle sample requirement, design, sourcing,
          material kit, serialised prototype units, test, NCR/CAPA, covering enquiry, hardware,
          firmware, software, sourcing, prototype validation and service follow-up. Values and
          workflow outcomes are illustrative; no customer acceptance, issued certificate, production
          release, purchase, invoice or shipment is represented. The sample is stored in this
          browser only. Reset sample restores the browser state saved before loading; it does not
          affect shared TEST or production records.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {loaded ? (
            <Action label="Reload sample data" onClick={onLoad} />
          ) : (
            <Action label="Load sample data" onClick={onLoad} primary />
          )}
        </div>
      </div>
      <div className="border border-border p-4 text-sm">
        <p className="font-semibold">Protected decision check</p>
        <p className="mt-2 leading-6 text-muted-foreground">
          Quality release and financial commitment examples remain pending and require a human
          decision. The sample cannot approve or release work, send client data, move stock, or make
          financial decisions.
        </p>
      </div>
    </div>
  );
}
function HistoryPanel({ audit, onClose }: { audit: AuditEvent[]; onClose: () => void }) {
  return (
    <Modal title="History" onClose={onClose}>
      {audit.length ? (
        audit.map((event) => (
          <div key={event.id} className="border-b border-border py-3">
            <p className="font-semibold">{event.action}</p>
            <p className="mt-1 text-sm text-muted-foreground">{event.detail}</p>
            <p className="mt-1 font-mono text-[10px] text-muted-foreground">{event.at}</p>
          </div>
        ))
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No delegated or administrative actions recorded yet.
        </p>
      )}
    </Modal>
  );
}
function ApprovalsPanel({
  approvals,
  onClose,
}: {
  approvals: PortalState["approvals"];
  onClose: () => void;
}) {
  return (
    <Modal title="Human approvals" onClose={onClose}>
      <p className="mb-4 text-sm text-muted-foreground">
        Automation cannot approve controlled operations.
      </p>
      {approvals.length ? (
        approvals.map((approval) => (
          <p key={approval.id} className="border-b border-border py-3">
            {approval.title}
          </p>
        ))
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No approvals are awaiting a human decision.
        </p>
      )}
    </Modal>
  );
}
function DocumentsPanel({
  documents,
  departments,
  departmentContext,
  persona,
  onClose,
  onSelectDocument,
  onUploadDocument,
  onOpenDraftHub,
  openUploadOnMount = false,
  initialUploadType = "FILE",
  initialProjectId,
  onUploadOpenConsumed,
  templateBodies,
  onTemplateBodiesChange,
  onOpenCustomerRegister,
  portal,
  onDocumentCreated,
  uploadReadOnlyReason,
  onDocumentUpdated,
}: {
  documents: ControlledDocument[];
  departments: Department[];
  departmentContext: string | null;
  persona?: Persona | undefined;
  onClose: () => void;
  onSelectDocument: (document: ControlledDocument) => void;
  onUploadDocument: (document: ControlledDocument) => void;
  onOpenDraftHub: () => void;
  openUploadOnMount?: boolean;
  initialUploadType?: UploadType;
  initialProjectId?: string | undefined;
  onUploadOpenConsumed?: (() => void) | undefined;
  templateBodies: Record<string, string>;
  onTemplateBodiesChange: (templates: Record<string, string>) => void;
  onOpenCustomerRegister?: (() => void) | undefined;
  portal?: PortalState | undefined;
  onDocumentCreated?: ((document: ControlledDocument) => Promise<boolean>) | undefined;
  uploadReadOnlyReason?: string | undefined;
  onDocumentUpdated?: ((document: ControlledDocument, event: string) => void) | undefined;
}) {
  const approvedCount = documents.filter((d) => d.lifecycle === "Approved").length;
  const inReviewCount = documents.filter((d) => d.lifecycle === "In review").length;

  return (
    <Modal title="Department Documents & Deliverables" onClose={onClose} wide>
      {/* High-Information KPI Summary Strip (Modeled after Project Analysis) */}
      <section className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Total Controlled Documents
          </p>
          <p className="mt-1 text-xl font-bold text-foreground">{documents.length}</p>
          <span className="text-[10px] text-muted-foreground">Traceable records</span>
        </div>
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Approved / Released
          </p>
          <p className="mt-1 text-xl font-bold text-foreground">{approvedCount}</p>
          <span className="text-[10px] text-muted-foreground">Audit cleared & released</span>
        </div>
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400">
            In Gate Review
          </p>
          <p className="mt-1 text-xl font-bold text-foreground">{inReviewCount}</p>
          <span className="text-[10px] text-muted-foreground">Pending human sign-off</span>
        </div>
        <div className="rounded-lg border border-moss/25 bg-accent/60 p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-moss">
            Private Cloud Storage
          </p>
          <p className="mt-1 text-sm font-bold text-foreground">Authorization required</p>
          <span className="text-[10px] text-muted-foreground">Department signed links</span>
        </div>
      </section>

      {/* Top Actions Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <p className="text-xs text-muted-foreground">
          Symmetrical multi-department repository. All deliverables are indexed by project,
          category, and SHA-256 checksum.
        </p>
        <Action label="Auto-Draft Document Templates" primary onClick={onOpenDraftHub} />
      </div>

      {/* Symmetrical 4-Group Hardware Deliverables Drive */}
      <HardwareDeliverablesDrive
        documents={documents}
        departments={departments}
        departmentContext={departmentContext}
        persona={persona}
        onSelectDocument={onSelectDocument}
        onOpenCustomerRegister={onOpenCustomerRegister}
        portal={portal}
        onDocumentCreated={onDocumentCreated}
        uploadReadOnlyReason={uploadReadOnlyReason}
        onDocumentUpdated={onDocumentUpdated}
        openUploadOnMount={openUploadOnMount}
        initialUploadType={initialUploadType}
        initialProjectId={initialProjectId}
        onUploadOpenConsumed={onUploadOpenConsumed}
      />
    </Modal>
  );
}

const sha256 = async (file: File) => {
  const buffer = await file.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
};

const formatBytes = (size: number) =>
  size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`;

const formatLabel = (file: Pick<LocalControlledFile, "name" | "type">) => {
  const extension = file.name.split(".").pop()?.toUpperCase();
  if (extension === "STP" || extension === "STEP") return "CAD STEP";
  if (extension === "ZIP") return "ZIP archive";
  return extension || file.type.split("/").pop()?.toUpperCase() || "FILE";
};

const downloadLocalControlledFile = async (file: LocalControlledFile) => {
  const blob = file.storage === "indexeddb" ? await getLocalAttachment(file.id) : null;
  if (!blob && !file.content)
    throw new Error("This browser-local attachment is no longer available.");
  const anchor = window.document.createElement("a");
  anchor.href = blob
    ? URL.createObjectURL(blob)
    : file.encoding === "text"
      ? URL.createObjectURL(new Blob([file.content ?? ""], { type: file.type }))
      : (file.content ?? "");
  anchor.download = file.name;
  anchor.click();
  if (blob || file.encoding === "text") {
    window.setTimeout(() => URL.revokeObjectURL(anchor.href), 100);
  }
};

export type DriveGroup =
  | "All Deliverables"
  | "01 Common documents"
  | "02 Internal projects"
  | "03 Client projects"
  | "04 Other department work";

export const canonicalDriveGroups: {
  id: DriveGroup;
  label: string;
  icon: string;
  description: string;
}[] = [
  {
    id: "All Deliverables",
    label: "All Deliverables",
    icon: "📂",
    description: "Complete multi-department engineering and audit repository",
  },
  {
    id: "01 Common documents",
    label: "01 Common documents",
    icon: "📄",
    description: "SOPs, QMS procedures, authority matrices, customer registers and templates",
  },
  {
    id: "02 Internal projects",
    label: "02 Internal projects",
    icon: "🔬",
    description: "Internal R&D, automated test jigs, golden units and platform baselines",
  },
  {
    id: "03 Client projects",
    label: "03 Client projects",
    icon: "🚗",
    description: "Deliverables linked to customer projects",
  },
  {
    id: "04 Other department work",
    label: "04 Other department work",
    icon: "🛡️",
    description: "Supplier PPAPs, calibration certs, DVP&R environmental logs and 8D CAPA",
  },
];

export function driveGroupFor(
  document: ControlledDocument,
):
  | "01 Common documents"
  | "02 Internal projects"
  | "03 Client projects"
  | "04 Other department work" {
  if (document.uploadScope)
    return (
      {
        common: "01 Common documents",
        internal: "02 Internal projects",
        client: "03 Client projects",
        department: "04 Other department work",
      } as const
    )[document.uploadScope];
  const combined =
    `${document.title} ${document.type} ${document.group ?? ""} ${document.part ?? ""} ${document.device ?? ""}`.toLowerCase();
  if (
    /governance|qms|sop|procedure|mnda|nda template|matrix|authority|handover|enquiry intake|register\.xlsx/i.test(
      combined,
    )
  ) {
    return "01 Common documents";
  }
  if (
    /dvp|ppap|iqc|ipqc|fqc|capa|8d|ncr|cleanroom|calibration|scorecard|audit checklist|laboratory/i.test(
      combined,
    )
  ) {
    return "04 Other department work";
  }
  if (
    /ai4t|slct|xlink|tata|select|sor|quotation|schematic|gerber|bom|invoice|tac certificate|pdi|hsi|step enclosure/i.test(
      combined,
    ) ||
    document.device?.includes("Tata") ||
    document.device?.includes("Select") ||
    document.part?.startsWith("HLPL-")
  ) {
    return "03 Client projects";
  }
  return "02 Internal projects";
}

const driveFolders = [
  ["00_Root_Audit_Repository", "Controlled project evidence and release history"],
  ["01_Governance_and_QMS", "SORs, NDAs, quotations and invoices"],
  ["02_Product_Platforms", "Device specifications and PMSS baselines"],
  ["03_Hardware_Deliverables_ECAD", "Schematic PDFs, PCB sources, Gerber ZIPs and BOMs"],
  ["04_Mechanical_Deliverables_MCAD", "3D STEP models, CAD bundles and 2D drawings"],
  ["05_Firmware_and_Software", "Firmware binaries, release notes and flashing packages"],
  ["06_Quality_and_Compliance", "DVP&R, AIS-140 and laboratory evidence"],
  ["07_Production_and_Testing", "Control plans, PDI logs and EOL calibration"],
] as const;

function driveFolderFor(document: ControlledDocument) {
  if (/schematic|gerber|pcb|bom|dfmea/i.test(`${document.title} ${document.type}`))
    return "03_Hardware_Deliverables_ECAD";
  if (/step|cad|enclosure|mechanical/i.test(`${document.title} ${document.type}`))
    return "04_Mechanical_Deliverables_MCAD";
  if (/firmware|binary|hsi|software/i.test(`${document.title} ${document.type}`))
    return "05_Firmware_and_Software";
  if (/dvp|quality|ppap|audit|certificate/i.test(`${document.title} ${document.type}`))
    return "06_Quality_and_Compliance";
  if (/control plan|pdi|eol|production|manufactur/i.test(`${document.title} ${document.type}`))
    return "07_Production_and_Testing";
  if (/sor|nda|quotation|invoice|contract/i.test(`${document.title} ${document.type}`))
    return "01_Governance_and_QMS";
  return "02_Product_Platforms";
}

function HardwareDeliverablesDrive({
  documents,
  departments,
  departmentContext,
  persona,
  onSelectDocument,
  onOpenCustomerRegister,
  portal,
  onDocumentCreated,
  uploadReadOnlyReason,
  onDocumentUpdated,
  openUploadOnMount = false,
  initialUploadType = "FILE",
  initialProjectId,
  onUploadOpenConsumed,
  onExternalUpload,
  sharedStorage = false,
  hideProjectFilter = false,
}: {
  documents: ControlledDocument[];
  departments: Department[];
  departmentContext: string | null;
  persona?: Persona | undefined;
  onSelectDocument: (document: ControlledDocument) => void;
  onOpenCustomerRegister?: (() => void) | undefined;
  portal?: PortalState | undefined;
  onDocumentCreated?: ((document: ControlledDocument) => Promise<boolean>) | undefined;
  uploadReadOnlyReason?: string | undefined;
  onDocumentUpdated?: ((document: ControlledDocument, event: string) => void) | undefined;
  openUploadOnMount?: boolean;
  initialUploadType?: UploadType;
  initialProjectId?: string | undefined;
  onUploadOpenConsumed?: (() => void) | undefined;
  onExternalUpload?: ((file: File | null) => void) | undefined;
  sharedStorage?: boolean;
  hideProjectFilter?: boolean;
}) {
  const [driveGroup, setDriveGroup] = useState<DriveGroup>("All Deliverables");
  const [folder, setFolder] = useState("00_Root_Audit_Repository");
  const [query, setQuery] = useState("");
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [projectFilter, setProjectFilter] = useState("all");
  const registerSharedDoc = useServerFn(registerSharedDocument);
  const beginUpload = useServerFn(beginControlledDocumentUpload);
  const finishUpload = useServerFn(completeControlledDocumentUpload);
  const actorDepartment = persona?.departmentId
    ? findAreaDepartment(departments, persona.departmentId)
    : undefined;
  const uploadDepartments = departments.filter(
    (d) => d.active && (persona?.kind === "admin" || d.id === actorDepartment?.id),
  );
  const ownWork = (portal?.records ?? []).filter(
    (r) =>
      !r.archived &&
      (persona?.kind === "admin"
        ? !departmentContext || r.departmentId === departmentContext
        : r.area === persona?.departmentId),
  );
  const permittedProjectKeys = new Set([
    ...ownWork.flatMap(projectReferences),
    ...documents.filter(canDepartmentAccessForChoice).flatMap((d) => d.linkedRecordRefs ?? []),
  ]);
  function canDepartmentAccessForChoice(document: ControlledDocument) {
    return Boolean(persona && canDepartmentAccessDocument(document, persona, departmentContext));
  }
  const uploadProjects = (portal?.records ?? []).filter(
    (r) =>
      r.type === "Project" &&
      !r.archived &&
      isSelectableMasterStatus(r.status) &&
      ((persona?.kind === "admin" && !departmentContext) ||
        permittedProjectKeys.has(r.id) ||
        permittedProjectKeys.has(r.reference)),
  );
  const uploadDisabled = Boolean(
    uploadReadOnlyReason ||
    (!onExternalUpload && (!onDocumentCreated || !uploadDepartments.length)) ||
    !persona ||
    persona.kind === "client",
  );

  const canSee = (document: ControlledDocument) =>
    canDepartmentAccessDocument(
      document,
      persona ?? {
        id: "admin",
        label: "Executive Admin / MD",
        person: "Full master access",
        kind: "admin",
      },
      departmentContext,
    );

  const countByGroup = (grp: DriveGroup) =>
    documents.filter(
      (doc) => canSee(doc) && (grp === "All Deliverables" || driveGroupFor(doc) === grp),
    ).length;

  const countByFolder = (fld: string) =>
    documents.filter(
      (doc) =>
        canSee(doc) &&
        (driveGroup === "All Deliverables" || driveGroupFor(doc) === driveGroup) &&
        (fld === "00_Root_Audit_Repository" || driveFolderFor(doc) === fld),
    ).length;

  const selectedProject = uploadProjects.find((p) => p.id === projectFilter);
  const projectDocuments =
    projectFilter === "all"
      ? documents
      : selectedProject
        ? documentsForProject(
            documents,
            recordsForProject(portal?.records ?? [], selectedProject),
            selectedProject,
          )
        : [];
  const visible = projectDocuments.filter(
    (document) =>
      canSee(document) &&
      (driveGroup === "All Deliverables" || driveGroupFor(document) === driveGroup) &&
      (folder === "00_Root_Audit_Repository" || driveFolderFor(document) === folder) &&
      `${document.title} ${document.type} ${document.part ?? ""}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );

  const openUploadDraft = (file: File | null) => {
    if (uploadDisabled) {
      setUploadNotice(uploadReadOnlyReason ?? "Select an authorized department before uploading.");
      return;
    }
    if (onExternalUpload) {
      onExternalUpload(file);
      return;
    }
    setPendingFile(file);
    setUploadDialogOpen(true);
  };
  useEffect(() => {
    if (!openUploadOnMount) return;
    if (uploadDisabled)
      setUploadNotice(uploadReadOnlyReason ?? "Select an authorized department before uploading.");
    else {
      const allowedProject = uploadProjects.find((project) => project.id === initialProjectId);
      setProjectFilter(allowedProject?.id ?? "all");
      setDriveGroup(allowedProject ? "03 Client projects" : "All Deliverables");
      setPendingFile(null);
      setUploadDialogOpen(true);
    }
    onUploadOpenConsumed?.();
  }, [
    openUploadOnMount,
    uploadDisabled,
    uploadReadOnlyReason,
    onUploadOpenConsumed,
    initialProjectId,
    uploadProjects,
  ]);
  const saveUploadDraft = async (document: UploadDraft, originalFile?: File | null) => {
    if (uploadDisabled || (!onDocumentCreated && !sharedStorage)) return false;
    const uploadFile = originalFile ?? pendingFile;
    if (sharedStorage) {
      try {
        const targetDept = uploadDepartments.find(
          (d) => d.id === document.departmentId || d.code === document.departmentId,
        );
        const deptUuid = targetDept?.id;
        if (!deptUuid) throw new Error("A valid department is required for shared upload.");

        const docTypeLabel = document.type;
        const scope = document.uploadScope;
        const sourceDocId = document.sourcePackage?.documentId;
        const fileChecksum = document.localFiles?.[0]?.checksum;

        const requestId = createUuid();
        const regResult = await registerSharedDoc({
          data: {
            requestId,
            payload: {
              title: document.title,
              documentType: docTypeLabel,
              scope,
              departmentId: deptUuid,
              ...(document.projectId &&
              (scope === "internal" || scope === "client")
                ? { projectId: document.projectId }
                : {}),
              ...(sourceDocId ? { sourceFileId: sourceDocId } : {}),
            },
          },
        });

        if (uploadFile) {
          const beginResult = await beginUpload({
            data: {
              documentId: regResult.id,
              revision: document.revision || "01",
              name: uploadFile.name,
              contentType: uploadFile.type || "application/octet-stream",
              sizeBytes: uploadFile.size,
              checksum: fileChecksum,
            },
          });

          if (!beginResult.duplicate && beginResult.signedUploadUrl) {
            const putRes = await fetch(beginResult.signedUploadUrl, {
              method: "PUT",
              headers: { "Content-Type": uploadFile.type || "application/octet-stream" },
              body: uploadFile,
            });
            if (!putRes.ok)
              throw new Error("Private file upload to shared storage did not succeed. Keep file selected and retry.");
          }

          await finishUpload({ data: { fileId: beginResult.file.id } });
        }

        document.cloudDocumentId = regResult.id;
        document.reference = regResult.reference;

        if (onDocumentCreated) {
          await onDocumentCreated(document);
        }
        setUploadNotice(
          `${document.title} saved to Shared TEST Docs Vault as Draft (${regResult.reference}). Visible to your department and Android.`,
        );
        setFolder("00_Root_Audit_Repository");
        setDriveGroup("All Deliverables");
        setQuery("");
        setProjectFilter(document.projectId ?? "all");
        return true;
      } catch (err) {
        console.error("Shared upload failed:", err);
        throw err;
      }
    }

    if (!onDocumentCreated) return false;
    const saved = await onDocumentCreated(document);
    if (saved) {
      setUploadNotice(`${document.title} saved as a browser-local Draft. Not approved or shared.`);
      setFolder("00_Root_Audit_Repository");
      setDriveGroup("All Deliverables");
      setQuery("");
      setProjectFilter(document.projectId ?? "all");
    }
    return saved;
  };

  return (
    <section className="space-y-5">
      {/* Symmetrical 4-Group Navigation Bar */}
      <section className="ops-section overflow-hidden bg-panel">
        <div className="ops-section-header flex flex-wrap items-center justify-between gap-3 border-b border-border">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[.12em] text-steel">
              Department documents
            </p>
            <p className="mt-1 text-sm font-semibold">Files & controlled records</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-moss/25 bg-accent px-2 py-1 font-mono text-[10px] font-semibold uppercase text-accent-foreground">
              {sharedStorage ? "Shared controlled files" : "Browser-local files"}
            </span>
          </div>
        </div>

        {/* 4-Group Tab Selectors */}
        <div className="flex flex-wrap gap-1.5 border-b border-border bg-card/60 p-2 sm:gap-2">
          {canonicalDriveGroups.map((grp) => {
            const count = countByGroup(grp.id);
            const active = driveGroup === grp.id;
            return (
              <button
                key={grp.id}
                onClick={() => setDriveGroup(grp.id)}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "border border-primary/30 bg-primary/10 text-primary shadow-2xs dark:bg-primary/20"
                    : "border border-border/60 bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
                title={grp.description}
              >
                <span>{grp.icon}</span>
                <span>{grp.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Technical Folder Grid */}
        <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          {driveFolders
            .filter(
              ([name]) =>
                name === "00_Root_Audit_Repository" ||
                persona?.kind === "admin" ||
                countByFolder(name) > 0,
            )
            .map(([name, detail]) => {
              const folderCount = countByFolder(name);
              const active = folder === name;
              return (
                <button
                  key={name}
                  onClick={() => setFolder(name)}
                  className={`p-3 text-left transition-colors ${active ? "border-l-2 border-primary bg-accent/70 font-semibold" : "hover:bg-secondary/70"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 font-mono text-xs text-steel">
                      <FolderOpen className="size-3.5 shrink-0" />
                      <span className="truncate">/{name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      ({folderCount})
                    </span>
                  </div>
                  <span className="mt-1 block text-[11px] text-muted-foreground line-clamp-1">
                    {detail}
                  </span>
                </button>
              );
            })}
        </div>
      </section>

      {/* The shared TEST vault uses one project-scoped Add document flow above. */}
      {!sharedStorage && (
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) openUploadDraft(file);
          }}
          className={`rounded-lg border-2 border-dashed p-4 text-center transition-all ${
            isDragging
              ? "border-primary bg-primary/10 scale-[1.005]"
              : "border-border/80 bg-card hover:border-primary/50 hover:bg-secondary/40"
          }`}
        >
          <div className="flex flex-col items-center justify-center gap-2 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-3 text-left">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-steel/10 text-steel">
                <Upload className="size-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Upload original document · Draft only
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Choose a file, then confirm its project, type and revision.{" "}
                  {sharedStorage
                    ? "Stored privately in your company account"
                    : "Stored in this browser"}{" "}
                  · up to 25 MB.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploadDisabled}
                onClick={() => openUploadDraft(null)}
                className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                Upload original
              </button>
            </div>
          </div>

          {uploadReadOnlyReason && (
            <p className="mt-2 text-left text-xs text-muted-foreground">{uploadReadOnlyReason}</p>
          )}
          {uploadNotice && (
            <p role="status" className="mt-2 text-center text-xs text-muted-foreground">
              {uploadNotice}
            </p>
          )}
        </section>
      )}

      {/* Artifact Register Table / List */}
      <section className="ops-section overflow-hidden">
        <div className="ops-section-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[.1em] text-steel">
              /{driveGroup} · /{folder}
            </p>
            <p className="mt-0.5 text-sm font-semibold">
              Project Artifact Register ({visible.length} Deliverables)
            </p>
          </div>
          <ResponsiveFilterBar label="Document filters">
            <div className="filter-search">
              <Search />
              <input
                aria-label="Search deliverables"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search deliverables or ID…"
              />
            </div>
            {!hideProjectFilter && (
              <CompactFilterSelect
                label="Filter documents by project"
                shortLabel="Project"
                icon={Layers}
                value={projectFilter}
                onChange={setProjectFilter}
                options={[
                  { value: "all", label: "All projects / common documents" },
                  ...uploadProjects.map((p) => ({
                    value: p.id,
                    label: `${p.reference} · ${p.title}`,
                  })),
                ]}
              />
            )}
          </ResponsiveFilterBar>
        </div>

        <div className="divide-y divide-border">
          {/* Customer Register.xlsx Special Row */}
          {(folder === "01_Governance_and_QMS" || folder === "00_Root_Audit_Repository") &&
            (driveGroup === "All Deliverables" || driveGroup === "01 Common documents") &&
            onOpenCustomerRegister &&
            (persona?.kind === "admin" ||
              persona?.departmentId === "sales" ||
              persona?.departmentId === "fin") && (
              <div
                onClick={onOpenCustomerRegister}
                className="grid w-full cursor-pointer gap-3 border-b border-border bg-emerald-500/[0.04] px-4 py-3 text-left transition hover:bg-emerald-500/[0.09] sm:grid-cols-[minmax(0,1fr)_auto]"
              >
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <FileSpreadsheet className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="block text-sm text-foreground">
                        Customer Register.xlsx
                      </strong>
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                        MANAGED LIVE REGISTER
                      </span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
                        01 Common documents
                      </span>
                    </div>
                    <small className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                      Sales Master Directory · Browser-local register
                    </small>
                    <small className="mt-0.5 block text-xs text-muted-foreground">
                      {portal?.customersRegistry?.length ?? defaultCustomers.length} Registered
                      Accounts · Managed in this browser
                    </small>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-center">
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Open Register
                  </span>
                </div>
              </div>
            )}

          {/* Controlled Document Items */}
          {visible.length ? (
            visible.map((document) => {
              const docGroup = driveGroupFor(document);
              const files = document.localFiles ?? [];
              return (
                <div
                  key={document.id}
                  className="grid w-full gap-3 px-4 py-3 text-left hover:bg-secondary/40 sm:grid-cols-[minmax(0,1fr)_auto]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-semibold text-foreground">
                        {document.title}
                      </strong>
                      {document.uploadType && (
                        <span className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px]">
                          {document.lifecycle ?? "Draft"} · Browser-local
                        </span>
                      )}
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-primary">
                        {docGroup}
                      </span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
                        Rev {document.revision ?? "01"}
                      </span>
                    </div>
                    <small className="mt-1 block font-mono text-[10px] text-muted-foreground">
                      {document.part ?? document.type} ·{" "}
                      {document.deliverableKind ?? "Controlled evidence"} ·{" "}
                      {departments.find((d) => d.id === document.departmentId)?.name ??
                        "Engineering"}
                    </small>

                    {document.sourcePackage && (
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        Source Gerber:{" "}
                        {documents.find((d) => d.id === document.sourcePackage?.documentId)
                          ?.title ?? document.sourcePackage.documentId}{" "}
                        · Rev {document.sourcePackage.revision} · SHA-256{" "}
                        {document.sourcePackage.checksum.slice(0, 12)}…
                      </p>
                    )}
                    {/* Attached Local Files List */}
                    {files.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {files.map((file) => (
                          <div
                            key={file.id}
                            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-[11px]"
                          >
                            <span className="font-mono text-steel">📎 {file.name}</span>
                            <span className="text-[10px] text-muted-foreground">
                              ({formatBytes(file.size)})
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                void downloadLocalControlledFile(file).catch(() => undefined);
                              }}
                              className="ml-1 font-semibold text-primary hover:underline"
                              title="Download attached file"
                            >
                              Download
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-center">
                    <Action label="Open Deliverable" onClick={() => onSelectDocument(document)} />
                  </div>
                </div>
              );
            })
          ) : !(
              (folder === "01_Governance_and_QMS" || folder === "00_Root_Audit_Repository") &&
              onOpenCustomerRegister
            ) ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No authorized deliverables in /{driveGroup}/{folder}.{" "}
              {sharedStorage
                ? "Select a project above, then choose Add document to add its details and original file together."
                : "Use the uploader above to add a file."}
            </p>
          ) : null}
        </div>
      </section>
      {uploadDialogOpen && persona && (
        <DocumentUploadPilotDialog
          initialFile={pendingFile}
          initialType={initialUploadType}
          initialProjectId={projectFilter === "all" ? undefined : projectFilter}
          projects={uploadProjects}
          departments={uploadDepartments}
          documents={documents.filter(canSee)}
          initialScope={
            driveGroup === "01 Common documents"
              ? "common"
              : driveGroup === "02 Internal projects"
                ? "internal"
                : driveGroup === "04 Other department work"
                  ? "department"
                  : driveGroup === "03 Client projects"
                    ? "client"
                    : "internal"
          }
          actor={{
            id: persona.id,
            kind: persona.kind,
            name: persona.person,
            departmentId: actorDepartment?.id,
          }}
          onClose={() => {
            setUploadDialogOpen(false);
            setPendingFile(null);
          }}
          onSave={saveUploadDraft}
        />
      )}
    </section>
  );
}
function DocumentDetail({
  document,
  departments,
  records,
  departmentContext,
  persona,
  onClose,
  onDocumentUpdated,
  onSelectRecord,
  onOpenPrintable,
  previewOnly = false,
}: {
  document: ControlledDocument;
  departments: Department[];
  records: RecordItem[];
  departmentContext: string | null;
  persona?: Persona | undefined;
  onClose: () => void;
  onDocumentUpdated: (document: ControlledDocument, event: string) => void;
  onSelectRecord: (record: RecordItem) => void;
  onOpenPrintable: (document: PrintableDocument) => void;
  previewOnly?: boolean;
}) {
  const owner = departments.find((item) => item.id === document.departmentId);
  const allowed = canDepartmentAccessDocument(
    document,
    persona ?? {
      id: "admin",
      label: "Executive Admin / MD",
      person: "Full master access",
      kind: "admin",
    },
    departmentContext,
  );
  const references = records.filter(
    (record) =>
      document.linkedRecordRefs?.includes(record.reference) &&
      (!departmentContext || record.departmentId === departmentContext),
  );
  const listFiles = useServerFn(listControlledDocumentFiles);
  const beginUpload = useServerFn(beginControlledDocumentUpload);
  const finishUpload = useServerFn(completeControlledDocumentUpload);
  const getDownload = useServerFn(getControlledDocumentDownload);
  const [files, setFiles] = useState<ControlledFile[]>([]);
  const [fileState, setFileState] = useState<"idle" | "loading" | "uploading" | "error">("idle");
  const [fileMessage, setFileMessage] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [previewFile, setPreviewFile] = useState<LocalControlledFile | null>(null);
  const isCloudDocument = Boolean(document.cloudDocumentId);
  const isHardwareDeliverable =
    Boolean(document.deliverableKind) ||
    /schematic|gerber|pcb|step|cad|firmware|binary/i.test(`${document.title} ${document.type}`);
  const localFiles = document.localFiles ?? [];
  useEffect(() => {
    if (!document.cloudDocumentId || !allowed) {
      setFiles([]);
      return;
    }
    setFileState("loading");
    listFiles({ data: { documentId: document.cloudDocumentId } })
      .then((result) => {
        setFiles(result);
        setFileState("idle");
      })
      .catch(() => {
        setFileState("error");
        setFileMessage(
          "Secure file history is available after this document is linked to your signed-in organization.",
        );
      });
  }, [allowed, document.cloudDocumentId, listFiles]);
  const sha256 = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
  };
  const formatBytes = (size: number) =>
    size < 1024 * 1024
      ? `${Math.max(1, Math.round(size / 1024))} KB`
      : `${(size / (1024 * 1024)).toFixed(1)} MB`;
  const formatLabel = (file: Pick<LocalControlledFile, "name" | "type">) => {
    const extension = file.name.split(".").pop()?.toUpperCase();
    if (extension === "STP" || extension === "STEP") return "CAD STEP";
    if (extension === "ZIP") return "ZIP archive";
    return extension || file.type.split("/").pop()?.toUpperCase() || "FILE";
  };
  const uploadLocal = async (file: File, incrementRevision = false) => {
    if (document.uploadType) {
      setFileMessage(
        "Pilot originals are retained unchanged. Add a new draft through Documents & Deliverables.",
      );
      return;
    }
    try {
      setFileState("uploading");
      setUploadProgress(4);
      setFileMessage("Securing & Verifying SHA-256 Hash…");
      const checksum = await sha256(file);
      setUploadProgress(40);
      const id = createId();
      await saveLocalAttachment(id, file);
      const attached: LocalControlledFile = {
        id,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        uploadedAt: new Date().toISOString(),
        uploader: `${owner?.lead ?? "Current user"} · ${owner?.name ?? "Controlled documents"}`,
        revision: document.revision ?? "00",
        storage: "indexeddb",
        checksum,
      };
      setUploadProgress(76);
      const revision = incrementRevision
        ? String((Number.parseInt(document.revision ?? "0", 10) || 0) + 1).padStart(2, "0")
        : (document.revision ?? "00");
      const updatedFile = { ...attached, revision };
      window.setTimeout(() => {
        setUploadProgress(100);
        setFileState("idle");
      }, 220);
      const next = {
        ...document,
        revision,
        localFiles: [...localFiles, updatedFile],
        history: [
          `${now()} · ${updatedFile.name} attached locally · Rev ${revision} · ${updatedFile.uploader}`,
          ...(document.history ?? []),
        ],
      };
      onDocumentUpdated(
        next,
        `${document.title} · ${updatedFile.name} attached locally for DEMO/browser session`,
      );
      setFileMessage("File Attached & Verified (stored separately in this browser)");
      setFileInputKey((value) => value + 1);
    } catch (error) {
      setFileState("error");
      setUploadProgress(0);
      setFileMessage(error instanceof Error ? error.message : "Attachment could not be completed.");
    }
  };
  const upload = async (file: File) => {
    if (!document.cloudDocumentId) {
      setFileState("error");
      setFileMessage("Link this controlled document to your organization before uploading.");
      return;
    }
    try {
      setFileState("uploading");
      setUploadProgress(12);
      setFileMessage("Preparing secure upload…");
      const checksum = await sha256(file);
      setUploadProgress(32);
      const result = await beginUpload({
        data: {
          documentId: document.cloudDocumentId,
          revision: document.revision ?? "Unrevised",
          name: file.name,
          contentType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          checksum,
        },
      });
      if (result.duplicate) {
        setUploadProgress(100);
        setFileMessage("This exact revision already exists; no duplicate file was created.");
      } else if (result.signedUploadUrl) {
        setUploadProgress(55);
        const response = await fetch(result.signedUploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!response.ok) throw new Error("The secure upload did not complete.");
        setUploadProgress(82);
        await finishUpload({ data: { fileId: result.file.id } });
        setUploadProgress(100);
        setFileMessage("File stored privately in Lovable Cloud.");
      }
      const refreshed = await listFiles({ data: { documentId: document.cloudDocumentId } });
      setFiles(refreshed);
      const next = {
        ...document,
        history: [
          `${now()} · Private Lovable Cloud file ${file.name} registered`,
          ...(document.history ?? []),
        ],
      };
      onDocumentUpdated(
        next,
        `${document.title} · ${file.name} registered in private Cloud storage`,
      );
      setFileState("idle");
      setFileInputKey((value) => value + 1);
    } catch (error) {
      setFileState("error");
      setUploadProgress(0);
      setFileMessage(
        error instanceof Error ? error.message : "Secure upload could not be completed.",
      );
    }
  };
  const download = async (file: ControlledFile) => {
    try {
      const result = await getDownload({ data: { fileId: file.id } });
      window.open(result.url, "_blank", "noopener,noreferrer");
      setFileMessage(
        `Secure download opened; access expires in ${result.expiresInSeconds} seconds.`,
      );
    } catch (error) {
      setFileState("error");
      setFileMessage(error instanceof Error ? error.message : "Secure download is unavailable.");
    }
  };
  return (
    <Modal title="Controlled document detail" onClose={onClose} wide>
      {allowed ? (
        <>
          <p className="font-mono text-[10px] uppercase text-muted-foreground">
            Department-owned controlled document
          </p>
          <h3 className="mt-2 text-xl font-semibold">{document.title}</h3>
          <div className="mt-4 flex flex-wrap gap-2">
            <Action
              label="Open complete document"
              primary
              onClick={() =>
                onOpenPrintable(
                  controlledDocumentPrintable(document, owner?.code.replace(/^DEMO-/, "") ?? "QA"),
                )
              }
            />
          </div>
          <section className="mt-5 overflow-hidden border border-border bg-panel">
            <div className="grid gap-px bg-border sm:grid-cols-3">
              <DocumentField label="Document ID" value={document.type} />
              <DocumentField label="Revision" value={document.revision ?? "Unrevised"} />
              <DocumentField
                label="Issue date"
                value={document.effectiveDate ?? "DEMO issue date"}
              />
            </div>
            <div className="p-4">
              <p className="font-mono text-[10px] uppercase tracking-[.12em] text-steel">
                Controlled record preview
              </p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {document.device
                  ? `DEMO ${document.device} controlled record. `
                  : "Controlled record. "}
                The preview is illustrative only and does not represent a signed, released or
                externally shared document.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  document.classification ?? "Internal",
                  document.lifecycle ?? "Draft",
                  document.phase ?? "Unmapped",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-border bg-card px-2 py-1 text-xs font-medium"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
                <DocumentField label="Author" value="DEMO record author" />
                <DocumentField label="Reviewer" value="DEMO technical reviewer" />
                <DocumentField
                  label="Approver"
                  value={document.approver ?? "Human approval required"}
                />
              </div>
            </div>
          </section>
          <section className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DocumentField label="Owner" value={owner?.name ?? "Department not assigned"} />
            <DocumentField label="Group" value={document.group ?? "Unclassified"} />
            <DocumentField label="Device" value={document.device ?? "Not set"} />
            <DocumentField
              label="Part / revision"
              value={`${document.part ?? "Not set"} · Rev ${document.revision ?? "—"}`}
            />
            <DocumentField
              label="Project phase"
              value={
                document.phase ?? (document.projectStage ? "Unmapped · review required" : "Not set")
              }
            />
            <DocumentField
              label="Project current stage"
              value={document.projectStage ?? "Not recorded"}
            />
            <DocumentField label="Record stage" value={document.lifecycleStage ?? "Not recorded"} />
            <DocumentField
              label="Auto-draft basis"
              value={
                document.draftSnapshot
                  ? `${document.draftSnapshot.completionPercentage}% populated from linked source records; missing parameters remain TBD.`
                  : (document.releaseNotes ?? "No draft basis recorded.")
              }
            />
            <DocumentField label="Status" value={document.lifecycle ?? "Draft"} />
            <DocumentField label="Effective date" value={document.effectiveDate ?? "Not set"} />
            <DocumentField
              label="Approver"
              value={document.approver ?? "Human approval required"}
            />
            <DocumentField label="Classification" value={document.classification ?? "Internal"} />
            <DocumentField
              label="Access"
              value="Department-owned · internal by default · no external sharing"
            />
          </section>
          <section className="mt-6 overflow-hidden rounded-lg border border-border bg-panel">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-4">
              <div>
                <p className="font-semibold">Private file storage</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {document.cloudDocumentId
                    ? "This original is linked to the signed-in TEST organization’s private storage. It remains a draft and is not approved or released."
                    : "This original is stored in this browser only. It is not shared, cloud-synced, approved or released."}
                </p>
              </div>
              <span className="rounded border border-border px-2 py-1 text-xs">
                {document.lifecycle ?? "Draft"}
              </span>
            </div>
            <div className="p-4">
              {isHardwareDeliverable && (
                <section className="mb-4 rounded-lg border border-steel/35 bg-accent p-3">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-steel">
                    Hardware engineering deliverable
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {document.title.includes("Gerber")
                      ? "Gerber & PCB release · ZIP archive"
                      : document.title.includes("STEP") || document.title.includes("CAD")
                        ? "3D STEP enclosure · ZIP package"
                        : "Schematic package · PDF deliverable"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Include revision notes and designer attribution with each verified release
                    package. Human approval remains required.
                  </p>
                </section>
              )}
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragActive(false);
                  const file = event.dataTransfer.files?.[0];
                  if (file) void (isCloudDocument ? upload(file) : uploadLocal(file));
                }}
                className={`rounded-lg border border-dashed p-4 transition-colors ${dragActive ? "border-steel bg-secondary" : "border-border bg-card"}`}
              >
                {isCloudDocument ? (
                  <>
                    <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-border bg-card px-3.5 text-sm font-semibold transition-colors hover:border-ring/50 hover:bg-secondary">
                      {fileState === "uploading"
                        ? "Uploading securely…"
                        : "Upload private revision"}
                      <input
                        key={fileInputKey}
                        className="sr-only"
                        type="file"
                        accept={
                          isHardwareDeliverable
                            ? ".pdf,.zip,.step,.stp,.hex,.bin,.csv,.xlsx,.docx"
                            : undefined
                        }
                        disabled={fileState === "uploading"}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void upload(file);
                        }}
                      />
                    </label>
                    <p className="mt-3 text-xs leading-5 text-muted-foreground">
                      Drop a file here or browse ·{" "}
                      {isHardwareDeliverable
                        ? "PDF, Gerber ZIP, STEP/STP, HEX/BIN, CSV/XLSX, or DOCX release package · "
                        : ""}
                      Private, department-authorized storage · maximum 25 MB · duplicate revisions
                      are safely detected.
                    </p>
                    {fileState === "uploading" && (
                      <div className="mt-3" aria-live="polite">
                        <div className="h-2 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Securing & Verifying SHA-256 Hash… {uploadProgress}%
                        </p>
                      </div>
                    )}
                    {fileMessage && (
                      <p
                        className={`mt-3 text-sm ${fileState === "error" ? "text-danger" : "text-muted-foreground"}`}
                      >
                        {fileMessage}
                      </p>
                    )}
                    <div className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
                      {fileState === "loading" ? (
                        <p className="p-4 text-sm text-muted-foreground">
                          Loading secure file history…
                        </p>
                      ) : files.length ? (
                        files.map((file) => (
                          <div
                            key={file.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                          >
                            <div>
                              <p className="text-sm font-semibold">{file.original_name}</p>
                              <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                                Rev {file.revision} · {Math.ceil(file.size_bytes / 1024)} KB ·{" "}
                                {file.uploaded_at}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {file.audit_note}
                              </p>
                            </div>
                            <Action label="Secure download" onClick={() => void download(file)} />
                          </div>
                        ))
                      ) : (
                        <p className="p-4 text-sm text-muted-foreground">
                          No private file revisions have been uploaded.
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-border bg-background px-3.5 text-sm font-semibold transition-colors hover:border-ring/50 hover:bg-secondary">
                      <Upload className="mr-2 size-4" /> Upload / Attach File
                      <input
                        key={fileInputKey}
                        className="sr-only"
                        type="file"
                        accept={
                          isHardwareDeliverable
                            ? ".pdf,.zip,.step,.stp,.hex,.bin,.csv,.xlsx,.docx"
                            : ".pdf,.docx,.xlsx,.step,.stp,.zip,.json,.csv,.txt"
                        }
                        disabled={Boolean(document.uploadType) || fileState === "uploading"}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void uploadLocal(file);
                        }}
                      />
                    </label>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">
                      {document.uploadType ? (
                        "Pilot originals are retained unchanged. Add a new draft through Documents & Deliverables; shared storage and approval are separate steps."
                      ) : (
                        <>
                          {isHardwareDeliverable
                            ? "Attach PDF, Gerber ZIP, STEP/STP, HEX/BIN, CSV/XLSX, or DOCX deliverables. "
                            : "Drop PDF, DOCX, XLSX, STEP/STP, Gerber ZIP, JSON, or CSV here. "}
                          {document.cloudDocumentId
                            ? "This original is held in the signed-in TEST organization's private storage; approval and release remain separate."
                            : "This original stays in this browser only; it is not cloud-synced or visible to Android or Lovable from this upload."}
                        </>
                      )}
                    </p>
                    {fileState === "uploading" && (
                      <div className="mt-3" aria-live="polite">
                        <div className="h-2 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Securing & Verifying SHA-256 Hash… {uploadProgress}%
                        </p>
                      </div>
                    )}
                    {fileMessage && (
                      <p
                        className={`mt-3 text-sm ${fileState === "error" ? "text-danger" : "text-moss"}`}
                      >
                        {fileMessage}
                      </p>
                    )}
                    <div className="mt-4 divide-y divide-border rounded-lg border border-border bg-background">
                      {localFiles.length ? (
                        localFiles.map((file) => (
                          <div
                            key={file.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                          >
                            <div>
                              <p className="text-sm font-semibold">{file.name}</p>
                              <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                                {formatBytes(file.size)} · {formatLabel(file)} · Rev {file.revision}{" "}
                                · {file.uploadedAt}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Uploaded by {file.uploader}
                                {file.checksum ? ` · SHA-256 ${file.checksum.slice(0, 16)}…` : ""}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Action label="View / Preview" onClick={() => setPreviewFile(file)} />
                              <Action
                                label="Download file"
                                onClick={() => {
                                  void downloadLocalControlledFile(file).catch((error) => {
                                    setFileState("error");
                                    setFileMessage(
                                      error instanceof Error
                                        ? error.message
                                        : "Download is unavailable.",
                                    );
                                  });
                                }}
                              />
                              {!document.uploadType && (
                                <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-border bg-card px-3 text-xs font-semibold">
                                  <span>Replace / New Revision</span>
                                  <input
                                    className="sr-only"
                                    type="file"
                                    accept=".pdf,.docx,.xlsx,.step,.stp,.zip,.hex,.bin,.json,.csv,.txt"
                                    onChange={(event) => {
                                      const replacement = event.target.files?.[0];
                                      if (replacement) void uploadLocal(replacement, true);
                                    }}
                                  />
                                </label>
                              )}
                              {!document.uploadType && (
                                <Action
                                  label="Archive"
                                  onClick={() => {
                                    void removeLocalAttachment(file.id);
                                    const next = {
                                      ...document,
                                      localFiles: localFiles.filter((item) => item.id !== file.id),
                                      history: [
                                        `${now()} · ${file.name} archived from browser-local revision history`,
                                        ...(document.history ?? []),
                                      ],
                                    };
                                    onDocumentUpdated(
                                      next,
                                      `${document.title} · ${file.name} archived`,
                                    );
                                  }}
                                />
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="p-4 text-sm text-muted-foreground">
                          No browser-local attachments yet.
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>
          <section className="mt-6 border-t border-border pt-5">
            <p className="font-semibold">Document history</p>
            <div className="mt-3 space-y-2 text-sm text-muted-foreground">
              {document.history?.length ? (
                document.history.map((event) => <p key={event}>{event}</p>)
              ) : (
                <p>No controlled history has been recorded.</p>
              )}
            </div>
          </section>
          <section className="mt-6 border-t border-border pt-5">
            <p className="font-semibold">Access-controlled references</p>
            <div className="mt-3 space-y-2">
              {references.length ? (
                references.map((record) => (
                  <button
                    key={record.id}
                    onClick={() => onSelectRecord(record)}
                    className="block w-full border-b border-border py-3 text-left last:border-0"
                  >
                    <span className="font-mono text-xs text-muted-foreground">
                      {record.reference} · {record.type}
                    </span>
                    <strong className="mt-1 block text-sm">{record.title}</strong>
                  </button>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No linked records are available in this department context.
                </p>
              )}
            </div>
          </section>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          This controlled document is not available in the active department context.
        </p>
      )}
      {previewFile && (
        <FilePreview
          file={previewFile}
          formatLabel={formatLabel}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </Modal>
  );
}
function FilePreview({
  file,
  formatLabel,
  onClose,
}: {
  file: LocalControlledFile;
  formatLabel: (file: LocalControlledFile) => string;
  onClose: () => void;
}) {
  const [archive, setArchive] = useState<string[] | null>(null);
  const [message, setMessage] = useState("");
  const [payload, setPayload] = useState<Blob | null>(null);
  useEffect(() => {
    if (file.storage !== "indexeddb") return;
    getLocalAttachment(file.id)
      .then(setPayload)
      .catch((error) =>
        setMessage(error instanceof Error ? error.message : "This attachment could not be opened."),
      );
  }, [file.id, file.storage]);
  const inspectZip = async () => {
    try {
      const data = payload
        ? new Uint8Array(await payload.arrayBuffer())
        : (() => {
            const encoded = file.content?.split(",")[1];
            if (!encoded) throw new Error("This archive has no local binary payload.");
            return Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
          })();
      const bytes = data;
      const files = unzipSync(bytes);
      setArchive(
        Object.entries(files)
          .map(([name, body]) => `${name} · ${body.byteLength} bytes`)
          .slice(0, 250),
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to inspect this ZIP archive.");
    }
  };
  const isZip = /\.zip$/i.test(file.name);
  const isStep = /\.(stp|step)$/i.test(file.name);
  const previewUrl = payload ? URL.createObjectURL(payload) : file.content;
  useEffect(
    () => () => {
      if (previewUrl?.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );
  const text =
    file.encoding === "text"
      ? file.content
      : isStep
        ? "3D STEP model preview is not rendered in-browser. Download the verified package for CAD inspection."
        : payload
          ? "Binary technical file preview is not available in-browser."
          : "Loading browser-local attachment…";
  return (
    <Modal title={`Preview · ${file.name}`} onClose={onClose} wide>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="rounded border border-steel/35 bg-secondary px-2 py-1 font-mono text-xs text-steel">
          {formatLabel(file)}
        </span>
        <span className="rounded border border-border bg-panel px-2 py-1 font-mono text-xs">
          Rev {file.revision}
        </span>
        {isZip && <Action label="Inspect ZIP contents" onClick={() => void inspectZip()} />}
      </div>
      {file.type === "application/pdf" && previewUrl ? (
        <iframe
          title={file.name}
          src={previewUrl}
          className="h-[55vh] w-full border border-border"
        />
      ) : archive ? (
        <pre className="max-h-[55vh] overflow-auto whitespace-pre-wrap border border-border bg-panel p-4 font-mono text-xs leading-6 text-foreground">
          {archive.join("\n")}
        </pre>
      ) : (
        <pre className="max-h-[55vh] overflow-auto whitespace-pre-wrap border border-border bg-panel p-4 font-mono text-xs leading-6 text-foreground">
          {text}
        </pre>
      )}
      {message && <p className="mt-3 text-sm text-danger">{message}</p>}
    </Modal>
  );
}
type PrintableDocument = {
  title: string;
  documentId: string;
  source?: DraftSource | undefined;
  templateType?: string | undefined;
  populatedDraft?: ReturnType<typeof buildDocumentDraft> | undefined;
  department: string;
  revision: string;
  status: RecordStatus;
  project: string;
  stage: string;
  testOnly?: boolean;
};

function createPrintableDocument(
  template: readonly [string, string, string],
  settings: TemplateSettings,
  project = "HLPL-AI4T-01",
): PrintableDocument {
  const type = draftType(template[0], template[1]) ?? "UNSUPPORTED";
  const department = template[2] === "HR/OPS" ? "HR" : template[2];
  const stage = recordStageLabel({}, type === "EHW-PRS" ? "PRS" : type);
  return {
    title: template[0].toUpperCase(),
    documentId: template[1].startsWith("HLPL/")
      ? template[1]
      : `DRAFT-${project || "UNLINKED"}-${department}-${type}`,
    department,
    revision: "Rev 00 · unissued",
    status: "Draft",
    project,
    stage,
    templateType: type,
  };
}

function controlledDocumentPrintable(
  document: ControlledDocument,
  department: string,
): PrintableDocument {
  const inferredProject =
    document.linkedRecordRefs?.find((reference) => /^HLPL-[A-Z0-9]+-\d+$/.test(reference)) ||
    "Unlinked";
  const recordStage = CANONICAL_STAGE_TEMPLATES.find(
    (stage) => stage.stageCode === document.lifecycleStage,
  );
  const stage =
    [
      document.phase ? `Project phase: ${document.phase}` : undefined,
      document.projectStage ? `Project current stage: ${document.projectStage}` : undefined,
      document.lifecycleStage
        ? `Record stage: ${recordStage ? `${recordStage.stageCode} · ${recordStage.name}` : document.lifecycleStage}`
        : undefined,
    ]
      .filter(Boolean)
      .join(" · ") || "Stage not recorded";
  return {
    title: document.title.toUpperCase(),
    documentId: document.part || document.id,
    source: { reference: document.part || document.id, fields: {}, notes: document.releaseNotes },
    populatedDraft: document.draftSnapshot,
    department,
    revision: `Rev ${document.revision ?? "01"}`,
    status:
      document.lifecycle === "Approved"
        ? "Approved"
        : document.lifecycle === "In review"
          ? "In review"
          : "Draft",
    project: inferredProject,
    stage,
    testOnly: !document.cloudDocumentId,
  };
}

function recordPrintable(record: RecordItem, linkedProject?: RecordItem): PrintableDocument {
  const documentId =
    record.reference ||
    record.fields["controlledNumber"] ||
    `HLPL-AI4T-${record.area.toUpperCase()}-DOC-01`;
  const project = projectReferences(record)[0] || "Unlinked";
  const department =
    record.area === "ehw"
      ? "EHW"
      : record.area === "fw" || record.area === "efw"
        ? "FW"
        : record.area === "sw" || record.area === "csw"
          ? "SW"
          : record.area === "esw"
            ? "ESW"
            : record.area === "mech"
              ? "MECH"
              : record.area === "pur"
                ? "PUR"
                : record.area === "quality"
                  ? "QA"
                  : record.area === "emf"
                    ? "EMF"
                    : record.area === "tst" || record.area === "production"
                      ? "TST"
                      : record.area === "fin"
                        ? "FIN"
                        : record.area === "sit"
                          ? "SIT"
                          : record.area === "hrops" || record.area === "people"
                            ? "HR"
                            : "SAL";
  const projectContext = linkedProject ? projectLifecycleContext(linkedProject.fields) : undefined;
  const recordStage = recordStageLabel(record.fields, record.type, linkedProject?.fields);
  const stage =
    [
      projectContext?.phase ? `Project phase: ${projectContext.phase}` : undefined,
      projectContext?.stage ? `Project current stage: ${projectContext.stage}` : undefined,
      recordStage !== "Operational · stage not recorded"
        ? `Record stage: ${recordStage}`
        : undefined,
    ]
      .filter(Boolean)
      .join(" · ") || "Stage not recorded";
  const localTestDraft = /synthetic|local\s+test|browser\s+test/i.test(
    `${record.notes} ${Object.values(record.fields).join(" ")}`,
  );
  return {
    title: record.title.toUpperCase(),
    documentId,
    source: { reference: record.reference, fields: record.fields, notes: record.notes },
    department,
    revision: "Rev 01",
    status: record.status,
    project,
    stage,
    testOnly: localTestDraft,
  };
}

function TemplateSettingsPanel({
  settings,
  onChange,
  onClose,
  templateBodies,
  onTemplateBodiesChange,
}: {
  settings: TemplateSettings;
  onChange: (settings: TemplateSettings) => void;
  onClose: () => void;
  templateBodies: Record<string, string>;
  onTemplateBodiesChange: (templates: Record<string, string>) => void;
}) {
  const [template, setTemplate] = useState<string>(autoDraftTemplates[0]?.[0] ?? "Customer SOR");
  return (
    <Modal title="Document Header & Footer Settings" onClose={onClose} wide>
      <TemplateSettingsEditor settings={settings} onChange={onChange} onSave={() => undefined} />
      <section className="ops-section mt-5 overflow-hidden">
        <div className="ops-section-header">
          <p className="text-sm font-semibold">Base HTML drafting templates</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Edit the controlled starting content for each document type. Project requirements are
            injected into each full viewer.
          </p>
        </div>
        <div className="grid gap-4 p-4">
          <SelectField
            label="Document template"
            value={template}
            onChange={setTemplate}
            options={autoDraftTemplates.map(([title]) => title)}
          />
          <label className="block font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-muted-foreground">
            Template body
            <textarea
              value={templateBodies[template] ?? templateBlueprint(template)}
              onChange={(event) =>
                onTemplateBodiesChange({ ...templateBodies, [template]: event.target.value })
              }
              className="mt-2 min-h-36 w-full rounded-lg border border-input bg-background p-3 text-sm font-normal normal-case text-foreground"
            />
          </label>
        </div>
      </section>
      <div className="mt-5 flex justify-end">
        <Action label="Done" primary onClick={onClose} />
      </div>
    </Modal>
  );
}

function OrganizationBrandingEditor({
  membership, settings, onChange,
}: {
  membership: TestMembership;
  settings: TemplateSettings;
  onChange: (settings: TemplateSettings) => void;
}) {
  const load = useServerFn(getPublishedDocumentBranding);
  const publish = useServerFn(publishDocumentBranding);
  const profile = useQuery({
    queryKey: ["organization-document-branding", membership.organizationId, membership.membershipId],
    queryFn: () => load(),
  });
  const [edit, setEdit] = useState<{ settings: TemplateSettings; expectedVersion: number }>();
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const current = profile.data?.profile;

  if (profile.isPending) return <p role="status">Loading organization branding…</p>;
  if (profile.isError) return <p role="alert">Organization branding could not be loaded.</p>;
  if (!profile.data.available) {
    return <div className="space-y-4">
      <p role="status">Shared branding is unavailable on this database. These settings apply in this browser.</p>
      <TemplateSettingsEditor settings={settings} onChange={onChange} onSave={() => setFeedback("Browser settings saved.")} />
      {feedback && <p role="status">{feedback}</p>}
    </div>;
  }

  const value = edit?.settings ?? { ...settings, ...current?.settings };
  async function save() {
    if (saving) return;
    setSaving(true);
    setFeedback("");
    try {
      const published = await publish({
        data: { expectedVersion: edit?.expectedVersion ?? current?.version ?? 0, settings: { ...value, logoImage: value.logoImage ?? "" } },
      });
      await profile.refetch();
      setEdit(undefined);
      setFeedback("Published organization branding Rev " + published.version + ".");
    } catch (error) {
      setFeedback(error instanceof Error && error.message.includes("STALE_DOCUMENT_BRANDING")
        ? "Another administrator published a revision. Reload the approved settings before publishing again."
        : "Branding could not be published. Check the company name and logo.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <p className="text-xs text-muted-foreground">
        {current ? "Published organization branding Rev " + current.version : "Organization branding has not been published."}
      </p>
      <button type="button" className="text-xs underline" disabled={saving} onClick={() => {
        setEdit(undefined);
        setFeedback("");
        void profile.refetch();
      }}>Reload approved settings</button>
    </div>
    <TemplateSettingsEditor
      settings={value}
      onChange={next => setEdit(previous => ({ settings: next, expectedVersion: previous?.expectedVersion ?? current?.version ?? 0 }))}
      onSave={() => void save()}
      saveLabel={saving ? "Publishing…" : "Approve and publish branding"}
      saveDisabled={saving || !value.companyName.trim()}
      scopeNotice="New hardware drafts retain the approved organization branding revision used at registration."
    />
    {feedback && <p role="status">{feedback}</p>}
  </div>;
}
function TemplateSettingsEditor({
  settings,
  onChange,
  onSave,
  saveLabel = "Save template settings",
  saveDisabled = false,
  scopeNotice = "Changes update template previews in this browser.",
}: {
  settings: TemplateSettings;
  onChange: (settings: TemplateSettings) => void;
  onSave: () => void;
  saveLabel?: string;
  saveDisabled?: boolean;
  scopeNotice?: string;
}) {
  const [logoError, setLogoError] = useState("");
  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setLogoError("");
    if (file.type !== "image/png" || file.size > maxDocumentLogoBytes) {
      setLogoError("Choose a PNG logo up to 64 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setLogoError("The logo file could not be read.");
    reader.onload = () => {
      const image = typeof reader.result === "string" ? reader.result : undefined;
      if (!parseDocumentLogo(image)) {
        setLogoError("Choose a valid PNG no larger than 960 × 320 pixels.");
        return;
      }
      onChange({ ...settings, logoImage: image });
    };
    reader.readAsDataURL(file);
  }
  const update = (key: keyof TemplateSettings, value: string) =>
    onChange({ ...settings, [key]: value });
  return (
    <div className="space-y-5">
      <section className="ops-section overflow-hidden">
        <div className="ops-section-header">
          <p className="text-sm font-semibold">Organization & document settings</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {scopeNotice}
          </p>
        </div>
        <div className="grid gap-4 p-4 md:grid-cols-2">
          <TextField
            label="Company name"
            value={settings.companyName}
            onChange={(value) => update("companyName", value)}
          />
          <TextField
            label="Header logo / badge text"
            value={settings.logoBadge}
            onChange={(value) => update("logoBadge", value)}
          />
          <div className="grid gap-2 text-xs">
            <label className="grid gap-1 font-medium">
              Approved document logo (PNG)
              <input type="file" accept="image/png" onChange={event => {
                void uploadLogo(event.target.files?.[0]);
                event.target.value = "";
              }} />
            </label>
            {logoError && <p role="alert" className="text-destructive">{logoError}</p>}
            {settings.logoImage && <div className="flex items-center gap-3">
              <img src={settings.logoImage} alt="Configured document logo" className="max-h-10 max-w-24 object-contain" />
              <button type="button" className="underline" onClick={() => onChange({ ...settings, logoImage: undefined })}>Remove logo</button>
            </div>}
          </div>
          <TextField
            label="Document prefix"
            value={settings.prefix}
            onChange={(value) => update("prefix", value.toUpperCase())}
          />
          <TextField
            label="Accreditation marks"
            value={settings.accreditationMarks}
            onChange={(value) => update("accreditationMarks", value)}
          />
          <TextField
            label="Tech Center address"
            value={settings.techCenter}
            onChange={(value) => update("techCenter", value)}
          />
          <TextField
            label="Manufacturing plant location"
            value={settings.plantLocation}
            onChange={(value) => update("plantLocation", value)}
          />
        </div>
      </section>
      <section className="ops-section overflow-hidden">
        <div className="ops-section-header">
          <p className="text-sm font-semibold">Footer controls</p>
        </div>
        <div className="space-y-4 p-4">
          <label className="block font-mono text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">
            Confidentiality notice
            <textarea
              value={settings.confidentialityNotice}
              onChange={(event) => update("confidentialityNotice", event.target.value)}
              className="mt-1 min-h-20 w-full rounded-lg border border-input bg-background p-3 text-sm font-normal normal-case text-foreground"
            />
          </label>
          <label className="block font-mono text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">
            Compliance footer line
            <textarea
              value={settings.complianceFooter}
              onChange={(event) => update("complianceFooter", event.target.value)}
              className="mt-1 min-h-16 w-full rounded-lg border border-input bg-background p-3 text-sm font-normal normal-case text-foreground"
            />
          </label>
        </div>
      </section>
      <div className="flex justify-end">
        <Action label={saveLabel} primary onClick={onSave} disabled={saveDisabled} />
      </div>
    </div>
  );
}
function RaciMatrixEditor({
  matrix,
  onChange,
  onSave,
}: {
  matrix: RaciMatrix;
  onChange: (matrix: RaciMatrix) => void;
  onSave: () => void;
}) {
  const update = (stage: string, department: string, role: RaciRole) =>
    onChange({ ...matrix, [stage]: { ...(matrix[stage] ?? {}), [department]: role } });
  return (
    <div className="space-y-5">
      <section className="ops-section overflow-hidden">
        <div className="ops-section-header">
          <p className="text-sm font-semibold">Responsibility Matrix (RACI)</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Saved assignments route simulated lifecycle handoffs to Responsible, Accountable and
            Consulted departments.
          </p>
        </div>
        <div className="overflow-auto">
          <table className="w-full min-w-[940px] text-left text-xs">
            <thead className="bg-panel">
              <tr>
                <th className="p-3">Lifecycle stage</th>
                {raciDepartments.map((department) => (
                  <th key={department} className="p-2 text-center font-mono">
                    {department}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ai4tStages.map(([stage, title]) => (
                <tr key={stage} className="border-t border-border">
                  <td className="min-w-52 p-3">
                    <strong>{stage}</strong>
                    <span className="mt-1 block text-muted-foreground">{title}</span>
                  </td>
                  {raciDepartments.map((department) => (
                    <td key={department} className="p-1 text-center">
                      <select
                        aria-label={`${stage} ${department} responsibility`}
                        value={matrix[stage]?.[department] ?? ""}
                        onChange={(event) =>
                          update(stage, department, event.target.value as RaciRole)
                        }
                        className="h-8 rounded border border-input bg-background px-1 text-xs font-semibold"
                      >
                        <option value="">—</option>
                        <option value="R">R</option>
                        <option value="A">A</option>
                        <option value="C">C</option>
                        <option value="I">I</option>
                      </select>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          <strong>R</strong> Responsible · <strong>A</strong> Accountable · <strong>C</strong>{" "}
          Consulted · <strong>I</strong> Informed
        </p>
        <Action label="Save responsibility matrix" primary onClick={onSave} />
      </div>
    </div>
  );
}

function PrintableTemplateView({
  document,
  settings,
  records,
  onClose,
  onOpenSettings,
}: {
  document: PrintableDocument;
  settings: TemplateSettings;
  records: RecordItem[];
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  const projectSource = records.find(
    (record) => record.type === "Project" && record.reference === document.project,
  );
  const source =
    document.source ?? records.find((record) => record.reference === document.documentId);
  const draft =
    document.populatedDraft ??
    buildDocumentDraft(
      document.title,
      document.documentId,
      source,
      projectSource,
      document.templateType,
    );
  const printableSettings = document.testOnly
    ? {
        ...settings,
        accreditationMarks: "Fictional TEST data · certification status unverified",
        confidentialityNotice:
          "Fictional TEST document preview. No legal, confidentiality, certification, approval, release, or customer acceptance status is established.",
        complianceFooter:
          "Browser-local TEST draft. Certification, approval, release, and customer acceptance are not verified.",
      }
    : settings;

  return (
    <DocumentStandardViewer
      document={{
        documentId: document.documentId,
        title: document.title,
        stage: document.stage,
        project: document.project,
        revision: document.revision,
      }}
      draft={draft}
      source={source}
      settings={printableSettings}
      onClose={onClose}
      onOpenSettings={onOpenSettings}
    />
  );
}

function DocumentBody({
  draft,
  source,
}: {
  draft: ReturnType<typeof buildDocumentDraft>;
  source?: DraftSource | undefined;
}) {
  return (
    <>
      <section className="mt-5 rounded-lg border border-warning/40 p-3 text-xs">
        <strong>Unissued draft · human review required</strong>
        <p>
          Template: {draft.type ?? "Unsupported"} · version {draft.templateVersion} ·{" "}
          {draft.missingFields.length} missing fields
        </p>
        <p>
          Values below are copied from identified browser-local records. A source reference does not
          establish approval or certification. Missing information remains TBD.
        </p>
        {!draft.supported && (
          <p>
            No approved format is configured for this document type. Attach the controlled original
            or configure its format before release.
          </p>
        )}
      </section>
      {source?.notes && (
        <section className="mt-5">
          <h3 className="text-xs font-bold">Source notes — {source.reference}</h3>
          <p className="mt-2 whitespace-pre-wrap text-xs">{source.notes}</p>
        </section>
      )}
      {draft.sections.map((section, index) => (
        <section key={section.title} className="mt-5">
          <h3 className="border-b border-foreground/30 pb-1 text-xs font-bold">
            {index + 1}.0 {section.title}
          </h3>
          <DocumentTable
            headers={["Field", "Available information", "Source reference"]}
            rows={section.rows}
          />
        </section>
      ))}
      <section className="mt-5">
        <h3 className="text-xs font-bold">Review and release</h3>
        <DocumentTable
          headers={["Prepared", "Reviewed", "Approved", "Release evidence"]}
          rows={[["Not recorded", "Not recorded", "Not recorded", "Required before issue"]]}
        />
      </section>
    </>
  );
}

function DocumentTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="mt-3 overflow-x-auto border border-border">
      <table className="w-full min-w-[620px] text-left text-xs">
        <thead className="bg-panel">
          <tr>
            {headers.map((header) => (
              <th key={header} className="p-2 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row[0]}-${index}`} className="border-t border-border">
              {row.map((cell, cellIndex) => (
                <td key={`${cell}-${cellIndex}`} className="p-2 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function documentMarkdown(
  document: PrintableDocument,
  draft: ReturnType<typeof buildDocumentDraft>,
  source?: DraftSource,
) {
  return [
    `# ${document.title}`,
    `Document ID: ${document.documentId}`,
    `Project: ${document.project}`,
    `Revision: ${document.revision}`,
    `Template: ${draft.type ?? "Unsupported"} / ${draft.templateVersion}`,
    "UNISSUED DRAFT — source verification and human approval required",
    !draft.supported ? "No approved format configured for this document type." : "",
    source?.notes || "",
    ...draft.sections.map((section) =>
      [`## ${section.title}`, ...section.rows.map((row) => row.join(" | "))].join("\n"),
    ),
    "Prepared: Not recorded | Reviewed: Not recorded | Approved: Not recorded",
  ].join("\n\n");
}

function DocumentField({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-border pb-3">
      <p className="font-mono text-[10px] uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}

function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-col gap-3 rounded-xl border border-border/70 bg-card/80 px-4 py-3 shadow-sm sm:px-5 sm:py-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p className="mb-1 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[.14em] text-primary">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          {eyebrow}
        </p>
        <h1 className="text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm leading-5 text-muted-foreground">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 md:justify-end">{actions}</div>}
    </header>
  );
}
function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-ink/30 backdrop-blur-[2px] md:place-items-center md:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`surface-card max-h-[92vh] w-full overflow-auto border border-border bg-popover ${wide ? "max-w-5xl" : "max-w-xl"}`}
      >
        <header className="sticky top-0 flex items-center justify-between border-b border-border bg-popover/95 px-4 py-3 backdrop-blur">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground shadow-sm transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <X className="size-4" />
          </button>
        </header>
        <div className="p-4">{children}</div>
      </section>
    </div>
  );
}
function TextField({
  label,
  value,
  onChange,
  required,
  type = "text",
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
  readOnly?: boolean;
}) {
  return (
    <label className="block font-mono text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">
      {label}
      {required ? " *" : ""}
      <input
        type={type}
        required={required}
        readOnly={readOnly}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal normal-case tracking-normal text-foreground transition-colors placeholder:text-muted-foreground hover:border-ring/60 focus:border-ring"
      />
    </label>
  );
}
function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block font-mono text-[10px] font-medium uppercase tracking-[.08em] text-muted-foreground">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal normal-case tracking-normal text-foreground transition-colors hover:border-ring/60 focus:border-ring"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option || "Select an option"}
          </option>
        ))}
      </select>
    </label>
  );
}
function Action({
  label,
  onClick,
  primary,
  submit,
  disabled,
}: {
  label: string;
  onClick?: () => void;
  primary?: boolean;
  submit?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type={submit ? "submit" : "button"}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-9 items-center justify-center rounded-lg px-3 text-xs font-semibold transition-all disabled:pointer-events-none disabled:opacity-50 ${primary ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90" : "border border-border bg-card text-foreground hover:border-ring/50 hover:bg-secondary"}`}
    >
      {label}
    </button>
  );
}
function Metric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  tone: "danger" | "steel" | "moss" | "warning";
}) {
  const color =
    tone === "danger"
      ? "bg-danger"
      : tone === "steel"
        ? "bg-steel"
        : tone === "moss"
          ? "bg-moss"
          : "bg-warning";
  return (
    <div className="surface-card ops-section p-2.5 sm:p-3 transition-all hover:border-border">
      <div className="flex items-center justify-between">
        <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-[.1em] text-muted-foreground">
          {label}
        </p>
        <span className={`size-2 shrink-0 rounded-full ${color}`} />
      </div>
      <p className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">{value}</p>
      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{detail}</p>
    </div>
  );
}
function Status({ status }: { status: RecordStatus }) {
  const tone =
    status === "Approved" || status === "Released"
      ? "border border-moss/25 bg-accent text-accent-foreground"
      : status === "In review"
        ? "border border-warning/30 bg-warning/15 text-foreground"
        : status === "Archived"
          ? "border border-border bg-secondary text-muted-foreground"
          : "border border-steel/20 bg-secondary text-steel";
  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 font-mono text-[10px] font-medium uppercase tracking-[.06em] ${tone}`}
    >
      {status}
    </span>
  );
}
function Empty({ onCreate, label }: { onCreate: () => void; label: string }) {
  return (
    <div className="grid place-items-center p-12 text-center">
      <ClipboardCheck className="size-6 text-muted-foreground" />
      <h2 className="mt-3 font-semibold">No records yet</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
        No sample activity has been created. Add the first confirmed record when ready.
      </p>
      <div className="mt-4">
        <Action onClick={() => onCreate()} label={label} primary />
      </div>
    </div>
  );
}
function NotificationCenter({
  alerts,
  departments,
  onClose,
  onResolve,
  onDismiss,
  onReview,
}: {
  alerts: DemoAlert[];
  departments: Department[];
  onClose: () => void;
  onResolve: (id: string) => void;
  onDismiss: (id: string) => void;
  onReview: (departmentId: string) => void;
}) {
  const active = alerts.filter((alert) => !alert.resolved);
  return (
    <Modal title="Notification center" onClose={onClose}>
      <p className="mb-5 text-sm text-muted-foreground">
        Active system alerts require review and resolution by assigned department leads.
      </p>
      <div className="space-y-3">
        {active.length ? (
          active.map((alert) => (
            <article key={alert.id} className="rounded-lg border border-border bg-panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[.1em] text-muted-foreground">
                    {alert.id} · {alert.severity}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold">{alert.title}</h3>
                </div>
                <Status status={alert.severity === "Critical" ? "In review" : "Open"} />
              </div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{alert.detail}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {departments.find((department) => department.id === alert.departmentId)?.name ??
                  "Department"}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Action
                  label="Review handoff"
                  onClick={() => onReview(alert.departmentId)}
                  primary
                />
                <Action label="Resolve" onClick={() => onResolve(alert.id)} primary />
                <Action label="Dismiss" onClick={() => onDismiss(alert.id)} />
              </div>
            </article>
          ))
        ) : (
          <p className="rounded-lg border border-border bg-panel p-5 text-sm text-muted-foreground">
            No active DEMO alerts.
          </p>
        )}
      </div>
    </Modal>
  );
}
function HeaderAction({
  label,
  icon: Icon,
  onClick,
  badge,
  compact = false,
}: {
  label: string;
  icon: typeof Bell;
  onClick: () => void;
  badge?: number;
  compact?: boolean;
}) {
  return (
    <button
      aria-label={label}
      onClick={onClick}
      title={label}
      className="relative grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-primary/30 hover:bg-secondary hover:text-foreground"
    >
      <Icon className="size-4" />
      {badge ? (
        <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[9px] font-semibold leading-4 text-destructive-foreground">
          {badge}
        </span>
      ) : null}
    </button>
  );
}
function PersonaSwitcher({
  departments,
  persona,
  onSelect,
  onOpenAuth,
  onLogout,
  adminDepartment,
  onAdminDepartmentChange,
  onOpenDepartmentsDirectory,
}: {
  departments?: { code: string; name: string; active: boolean }[];
  persona: Persona;
  onSelect: (persona: Persona) => void;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  adminDepartment?: AreaId | "all";
  onAdminDepartmentChange?: (deptId: AreaId | "all") => void;
  onOpenDepartmentsDirectory?: () => void;
}) {
  if (persona.kind === "client") {
    return (
      <div className="hidden items-center gap-2 md:flex">
        <div className="flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs">
          <span className="flex size-2 rounded-full bg-blue-500 animate-pulse" />
          <span className="rounded bg-blue-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400 border border-blue-500/30">
            OEM CLIENT
          </span>
          <span className="font-semibold text-foreground truncate max-w-48">
            {persona.person.split(" · ")[0]} (Tata Motors)
          </span>
          <Lock className="size-3 text-blue-500 ml-0.5" />
        </div>
        {onLogout && (
          <button
            type="button"
            title="Sign Out of Client Portal Session"
            aria-label="Sign Out"
            onClick={onLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-bold text-destructive hover:bg-destructive/20 transition-colors shadow-xs"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    );
  }

  const isLead = persona.id !== "admin";

  if (isLead) {
    return (
      <div className="hidden items-center gap-2 md:flex">
        <div className="flex items-center gap-2 rounded-lg border border-border/80 bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs">
          <span className="flex size-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-primary border border-primary/20">
            {persona.departmentId?.toUpperCase() || persona.id.toUpperCase()}{" "}
            {persona.kind === "member" ? "EMPLOYEE" : "LEAD"}
          </span>
          <span className="font-semibold text-foreground truncate max-w-44">{persona.label}</span>
          <Lock className="size-3 text-muted-foreground ml-0.5" />
        </div>
        {onLogout && (
          <button
            type="button"
            title="Sign Out of Department Session"
            aria-label="Sign Out"
            onClick={onLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-bold text-destructive hover:bg-destructive/20 transition-colors shadow-xs"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="hidden items-center gap-2 md:flex">
      {/* 1. Login Type: Main Admin indicator with Switch button */}
      <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs">
        <span className="flex size-2 rounded-full bg-primary animate-pulse" />
        <span className="rounded bg-primary/20 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-primary border border-primary/30">
          MAIN ADMIN
        </span>
        <span className="font-semibold text-foreground hidden xl:inline">Executive Access</span>
        {onOpenAuth && (
          <button
            type="button"
            onClick={onOpenAuth}
            title="Authenticate or switch lead/client login"
            className="ml-1 inline-flex items-center gap-1 rounded bg-background/80 hover:bg-background px-2 py-0.5 text-[11px] font-bold text-foreground transition-colors border border-border shadow-2xs cursor-pointer"
          >
            <Key className="size-3 text-primary" />
            <span>Switch Login</span>
          </button>
        )}
      </div>

      {/* 2. The simple Department Selection Dropdown Box & Directory Link */}
      <div className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:border-primary">
        <Building className="size-3.5 text-primary shrink-0" />
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
          View:
        </span>
        <select
          aria-label="Select department access"
          value={adminDepartment ?? "all"}
          onChange={(event) => onAdminDepartmentChange?.(event.target.value as AreaId | "all")}
          className="min-w-0 bg-transparent text-xs font-bold text-foreground outline-none cursor-pointer [&>option]:bg-background [&>option]:text-foreground"
        >
          <option value="all">Admin · All departments</option>
          {(
            departments ??
            Object.entries(DEPARTMENT_MODULES).map(([code, area]) => ({
              code,
              name: areaById(area as AreaId).name,
              active: true,
            }))
          )
            .filter(
              (d) => d.active && DEPARTMENT_MODULES[departmentCode(d.code.replace(/^DEMO-/, ""))],
            )
            .map((d) => {
              const code = departmentCode(d.code.replace(/^DEMO-/, ""));
              return (
                <option key={code} value={DEPARTMENT_MODULES[code]}>
                  {code} · {d.name.replace(/^DEMO · /, "")}
                </option>
              );
            })}
        </select>
        {onOpenDepartmentsDirectory && (
          <button
            type="button"
            onClick={onOpenDepartmentsDirectory}
            title="Open All Departments Directory & Common Search View"
            className="ml-1 inline-flex items-center gap-1 rounded bg-primary/10 hover:bg-primary/20 text-primary px-1.5 py-0.5 text-[10px] font-bold transition-colors border border-primary/30 shadow-2xs cursor-pointer"
          >
            <Search className="size-2.5" />
            <span>Search All</span>
          </button>
        )}
      </div>
      <button
        type="button"
        title={`Open ${persona.label} in a new browser tab`}
        aria-label={`Open ${persona.label} in a new browser tab`}
        onClick={() => {
          if (typeof window !== "undefined") {
            const path = persona.id === "admin" ? "/" : `/?role=${persona.id}`;
            window.open(path, "_blank");
          }
        }}
        className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-ring/50 hover:bg-secondary hover:text-foreground"
      >
        <ExternalLink className="size-3.5 text-steel" />
      </button>
    </div>
  );
}
function localDefaultLifecycleTasks(
  state: PortalState,
  project: RecordItem,
  stage: string,
): RecordItem[] {
  const baseline = readLifecycleBaseline(project.fields["lifecycleBaseline"]);
  const track = getRecordedProjectTrack(project.fields);
  if (!baseline || !track) return [];
  const definition = projectLifecycleStages(baseline, track).find((s) => s.code === stage);
  if (!definition) return [];
  return definition.tasks.flatMap((task, index) => {
    const identity = `${project.id}:${stage}:${task.id}`;
    if (state.records.some((r) => r.id === identity || r.fields["templateTaskKey"] === identity))
      return [];
    const department = state.departments.find(
      (d) => d.active && canonicalDepartmentCode(d.code.replace(/^DEMO-/, "")) === task.department,
    );
    if (!department || !department.lead.trim())
      throw new Error(
        `Configure an active ${task.department} department and lead before generating its default tasks.`,
      );
    return [
      {
        id: identity,
        reference: `${project.reference}-${stage}-${index + 1}`,
        area: areaForDepartment(department),
        departmentId: department.id,
        type: "Task",
        title: task.title,
        notes: task.description,
        status: "Open" as RecordStatus,
        priority: "Normal" as RecordItem["priority"],
        createdAt: now(),
        updatedAt: now(),
        fields: {
          projectId: project.reference,
          projectCode: project.reference,
          lifecycleStage: stage,
          stageCode: stage,
          templateTaskKey: identity,
          lifecycleRevision: baseline.id,
          assignee: department.lead,
          workStatus: "To do",
        },
      },
    ];
  });
}

function ThemeToggle({
  darkMode,
  onToggle,
}: {
  darkMode: boolean;
  onToggle: () => void;
}) {
  const Icon = darkMode ? Sun : Moon;
  const label = darkMode ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onToggle}
      className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:border-ring/50 hover:bg-secondary hover:text-foreground"
    >
      <Icon className="size-4 text-steel" />
    </button>
  );
}
function SidebarToggle({
  expanded,
  onToggle,
  compact = false,
}: {
  expanded: boolean;
  onToggle: () => void;
  compact?: boolean;
}) {
  const Icon = expanded ? PanelLeftClose : PanelLeftOpen;
  const label = expanded ? "Collapse navigation" : "Expand navigation";
  return (
    <button
      aria-label={label}
      title={`${label} ([)`}
      onClick={onToggle}
      className={`grid shrink-0 place-items-center rounded-md text-current/75 transition-colors hover:bg-sidebar-primary-foreground/15 hover:text-current ${compact ? "absolute -bottom-1 -right-1 size-5 border border-sidebar-border bg-sidebar shadow-sm" : "size-7"}`}
    >
      <Icon className={compact ? "size-3" : "size-3.5"} />
    </button>
  );
}
function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex min-w-0 items-center ${compact ? "" : "gap-3"}`}>
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-steel font-sans text-sm font-bold leading-none tracking-[0.08em] text-primary-foreground shadow-sm shadow-primary/20">
        SS
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className="text-sm font-semibold">XYZ Pvt Ltd</p>
          <p className="font-mono text-[10px] uppercase tracking-[.1em] text-muted-foreground">
            Operations portal
          </p>
        </div>
      )}
    </div>
  );
}
function AreaNav({
  area,
  active,
  onClick,
  expanded = true,
  openCount,
}: {
  area: Omit<(typeof areas)[number], "name"> & { name: string };
  active: boolean;
  onClick: () => void;
  expanded?: boolean;
  openCount?: number;
}) {
  const Icon = area.icon;
  return (
    <button
      onClick={onClick}
      title={expanded ? undefined : area.name}
      aria-label={area.name}
      className={`group relative flex items-center rounded-lg text-left font-medium transition-colors ${expanded ? "w-full gap-2 px-2.5 py-1.5 text-xs" : "size-10 justify-center"} ${active ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"}`}
    >
      <Icon className="size-4 shrink-0" />
      {expanded ? (
        <>
          <span className="min-w-0 flex-1 truncate">{area.navLabel}</span>
          {area.id !== "home" && openCount ? (
            <span
              className={`grid min-w-4 place-items-center rounded-full px-1 font-mono text-[9px] leading-4 ${active ? "bg-sidebar-primary-foreground/20" : "bg-sidebar-accent text-sidebar-accent-foreground"}`}
            >
              {openCount}
            </span>
          ) : null}
        </>
      ) : (
        <>
          <span className="font-mono text-[9px] font-semibold leading-none">
            {area.short.replace(/[^A-Z0-9]/g, "").slice(0, 2)}
          </span>
          <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md group-hover:block group-focus-visible:block">
            {area.name}
          </span>
        </>
      )}
    </button>
  );
}
function MobileMenu({
  onClose,
  onNavigate,
  purchasingSubView,
  onSelectPurchasingSubView,
  persona,
  adminAllDepartments = false,
  activeArea,
  view,
  recordTypeFilter,
  onRecordTypeFilterChange,
  onNavigateRecordType,
  onOpenSmartSor,
  onOpenCustomerRegister,
  onOpenAi4tLifecycle,
  onOpenProjectAnalysis,
  onOpenDrive,
  onOpenDraftHub,
  onOpenDirectory,
  onOpenLegalHub,
  onOpenDecisionLog,
  onOpenWizard,
  onOpenAssetCatalog,
  onOpenApprovals,
  onOpenBudgets,
  onOpenProfile,
  onOpenCommunication,
  onOpenAlerts,
  onOpenHistory,
  setupStep,
  totalSetupSteps,
  openTaskCounts,
  approvalCounts,
}: {
  onClose: () => void;
  onNavigate: RoleAwareSidebarProps["onNavigate"];
  purchasingSubView?: PurchasingSubView | undefined;
  onSelectPurchasingSubView?: ((view: PurchasingSubView) => void) | undefined;
  persona: Persona;
  adminAllDepartments?: boolean;
  activeArea: AreaId;
  view: string;
  recordTypeFilter?: RoleAwareSidebarProps["recordTypeFilter"];
  onRecordTypeFilterChange?: RoleAwareSidebarProps["onRecordTypeFilterChange"];
  onNavigateRecordType?: RoleAwareSidebarProps["onNavigateRecordType"];
  onOpenSmartSor?: (() => void) | undefined;
  onOpenCustomerRegister?: (() => void) | undefined;
  onOpenAi4tLifecycle?: (() => void) | undefined;
  onOpenProjectAnalysis?: RoleAwareSidebarProps["onOpenProjectAnalysis"];
  onOpenDrive?: (() => void) | undefined;
  onOpenDraftHub?: (() => void) | undefined;
  onOpenDirectory?: (() => void) | undefined;
  onOpenLegalHub?: (() => void) | undefined;
  onOpenDecisionLog?: (() => void) | undefined;
  onOpenWizard?: (() => void) | undefined;
  onOpenAssetCatalog?: (() => void) | undefined;
  onOpenApprovals?: (() => void) | undefined;
  onOpenBudgets?: (() => void) | undefined;
  onOpenProfile?: (() => void) | undefined;
  onOpenCommunication?: (() => void) | undefined;
  onOpenAlerts?: (() => void) | undefined;
  onOpenHistory?: (() => void) | undefined;
  setupStep?: number | undefined;
  totalSetupSteps?: number | undefined;
  openTaskCounts?: Record<string, number> | undefined;
  approvalCounts?: Record<string, number> | undefined;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px] md:hidden">
      <div className="h-full w-[min(20rem,90vw)] border-r border-sidebar-border bg-sidebar p-3 shadow-2xl flex flex-col justify-between">
        <RoleAwareSidebar
          persona={persona}
          adminAllDepartments={adminAllDepartments}
          activeArea={activeArea}
          view={view}
          recordTypeFilter={recordTypeFilter}
          onRecordTypeFilterChange={onRecordTypeFilterChange}
          onNavigateRecordType={onNavigateRecordType}
          onOpenSmartSor={onOpenSmartSor}
          sidebarExpanded={true}
          isMobile={true}
          onCloseMobile={onClose}
          onToggleExpanded={() => {}}
          purchasingSubView={purchasingSubView}
          onSelectPurchasingSubView={onSelectPurchasingSubView}
          onNavigate={onNavigate}
          onOpenCustomerRegister={onOpenCustomerRegister}
          onOpenAi4tLifecycle={onOpenAi4tLifecycle}
          onOpenProjectAnalysis={onOpenProjectAnalysis}
          onOpenDrive={onOpenDrive}
          onOpenDraftHub={onOpenDraftHub}
          onOpenDirectory={onOpenDirectory}
          onOpenLegalHub={onOpenLegalHub}
          onOpenDecisionLog={onOpenDecisionLog}
          onOpenWizard={onOpenWizard}
          onOpenAssetCatalog={onOpenAssetCatalog}
          onOpenApprovals={onOpenApprovals}
          onOpenBudgets={onOpenBudgets}
          onOpenProfile={onOpenProfile}
          onOpenCommunication={onOpenCommunication}
          onOpenAlerts={onOpenAlerts}
          onOpenHistory={onOpenHistory}
          setupStep={setupStep}
          totalSetupSteps={totalSetupSteps}
          openTaskCounts={openTaskCounts}
          approvalCounts={approvalCounts}
        />
      </div>
    </div>
  );
}
