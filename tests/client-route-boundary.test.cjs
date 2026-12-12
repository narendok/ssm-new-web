const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const route = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
const clientPortal = fs.readFileSync(
  path.join(root, "src/components/ClientOEMPortal.tsx"),
  "utf8",
);
const localTestWorkspace = fs.readFileSync(
  path.join(root, "src/components/LocalTestWorkspace.tsx"),
  "utf8",
);
const localTestWorkspaceHelper = fs.readFileSync(
  path.join(root, "src/lib/local-test-workspace.ts"),
  "utf8",
);
const sharedTestScreen = fs.readFileSync(
  path.resolve(root, "../ssm-new-app/app/src/main/java/com/example/myapplication/ui/screens/SharedTestScreen.kt"),
  "utf8",
);
const sharedTestWorkspace = fs.readFileSync(
  path.join(root, "src/components/SharedTestWorkspace.tsx"),
  "utf8",
);
const sharedOperationalWorkspace = fs.readFileSync(
  path.join(root, "src/components/SharedOperationalWorkspace.tsx"),
  "utf8",
);
const sharedDocumentVault = fs.readFileSync(
  path.join(root, "src/components/SharedDocumentVault.tsx"),
  "utf8",
);
const sharedVault = fs.readFileSync(path.join(root, "src/lib/shared-vault.ts"), "utf8");
const smartUploadHub = fs.readFileSync(path.join(root, "src/components/SmartUploadHub.tsx"), "utf8");

function between(source, start, end) {
  const startIndex = source.indexOf(start);
  assert.notEqual(startIndex, -1, `Missing source marker: ${start}`);
  const endIndex = source.indexOf(end, startIndex + start.length);
  assert.notEqual(endIndex, -1, `Missing source marker: ${end}`);
  return source.slice(startIndex, endIndex);
}

test("URL role=client selects presentation only; verified release still requires TEST membership", () => {
  assert.match(route, /const \[testMembership, setTestMembership\] = useState<TestMembership \| null>\(null\)/);
  const roleSelection = between(route, "const initialRole =", "const safeUnassignedPersona");
  assert.match(roleSelection, /new URLSearchParams\(window\.location\.search\)\.get\("role"\)/);
  assert.match(roleSelection, /normalizePersonaId\(urlRole\)/);
  assert.doesNotMatch(roleSelection, /setTestMembership|grant|authorized release/i);

  const membershipResolution = between(
    route,
    "const resolveTestMembership = async",
    "const handleTestLogin = async",
  );
  assert.match(membershipResolution, /await getTestMembershipFn\(\)/);
  assert.match(membershipResolution, /setTestMembership\(membership\)/);

  assert.match(
    route,
    /<ClientOEMPortal\s+demoMode=\{!testMembership && portal\.demoLoaded\}/,
  );
  assert.match(
    clientPortal,
    /if \(!demoMode\) return[\s\S]*?No verified customer release is available in this workspace/,
  );
});

test("client-facing data remains gated until authenticated session verification completes", () => {
  const pendingGate = route.search(/if \(!testAuthReady\)\s+return/);
  const authErrorGate = route.search(/if \(testAuthError\)\s+return/);
  const signedOutGate = route.search(/if \(signedOut\)\s+return/);
  const clientRender = route.indexOf("persona.kind === \"client\" ?", signedOutGate);

  assert.ok(pendingGate >= 0);
  assert.ok(authErrorGate > pendingGate);
  assert.ok(signedOutGate > authErrorGate);
  assert.ok(clientRender > signedOutGate);
  assert.match(route.slice(pendingGate, authErrorGate), /Checking authenticated session/);
  assert.match(route.slice(authErrorGate, signedOutGate), /No local examples are used/);
  assert.match(route.slice(signedOutGate, clientRender), /Sign in with your provisioned TEST account/);
});

test("client preview uses a fictional in-portal test card and never exposes sample releases", () => {
  const emptyState = between(route, "const emptyPortal = (): PortalState => ({", "const demoPortal =");
  assert.match(emptyState, /demoLoaded: false/);
  assert.match(route, /demoLoaded: value\.demoLoaded === true/);
  assert.match(
    route,
    /<ClientOEMPortal\s+demoMode=\{!testMembership && portal\.demoLoaded\}/,
  );

  assert.match(
    clientPortal,
    /if \(!demoMode\) return[\s\S]*?No verified customer release is available in this workspace/,
  );
  assert.match(clientPortal, /TEST DATA · FICTIONAL PROJECT VIEW/);
  assert.match(clientPortal, /Northstar Mobility Systems · Fleet Gateway feasibility/);
  assert.match(clientPortal, /No customer-facing documents have been released/);
  assert.match(clientPortal, /if \(demoMode\) return/);
});

test("legacy signed-release sample gallery is unreachable from the client preview", () => {
  const demoGuard = clientPortal.indexOf("if (demoMode) return");
  const oldGallery = clientPortal.indexOf("const deliverables: DeliverableDoc[]");
  assert.ok(demoGuard >= 0 && oldGallery > demoGuard);
  assert.match(clientPortal.slice(0, oldGallery), /No customer-facing documents have been released/);
  assert.match(clientPortal.slice(0, oldGallery), /no customer acceptance, executed agreement, issued invoice, shipment, certification or approved release/i);
});

test("the authenticated portal is the shared-data experience; the standalone browser-local shell is not in navigation", () => {
  const vaultBranch = between(
    route,
    ') : view === "vault" ? (',
    ') : view === "index" ? (',
  );
  assert.match(vaultBranch, /Documents &amp; Vault/);
  assert.match(vaultBranch, /<HardwareDeliverablesDrive/);
  assert.doesNotMatch(vaultBranch, /label="Back to workspace"/, "sidebar-opened Documents & Vault stays a focused full-page view");
  assert.doesNotMatch(route, /LocalTestWorkspace|localTestWorkspaceOpen|Open browser-local TEST Documents|label="TEST Workspace"/);
  assert.match(route, /portal\?\.demoLoaded && !testMembership/);
  assert.match(route, />\s*TEST DATA\s*<\/span>/);
  assert.match(route, /label="Reset sample"/);
  assert.equal((route.match(/label="Reset sample"/g) || []).length, 1, "sample reset has one portal location");
  assert.match(route, /persona\.kind === "admin" &&\s*\(?\s*<Action\s+label="Reset sample"/);
  assert.doesNotMatch(route, /label="Reset sample data"|onResetDemo/);
  assert.doesNotMatch(route, /label="Shared TEST data"/, "shared TEST workspace is not a normal header action");
  assert.match(route, /<DemoDataPanel loaded=\{portal\.demoLoaded\} onLoad=\{onLoadDemo\}/);
  assert.match(localTestWorkspace, /id="local-test-documents-register"/);
  const sampleSeed = between(route, "const demoPortal = (): PortalState => {", "const createId =");
  assert.match(sampleSeed, /sampleDataVersion: 3/);
  assert.match(sampleSeed, /\["XYZ Pvt Ltd", "Northstar Mobility Systems"\]/);
  assert.match(sampleSeed, /Northstar Mobility Systems \(fictional\)/);
  assert.match(sampleSeed, /\(key === "status" \|\| key === "lifecycle" \|\| key === "outcome"\)/);
  assert.match(route, /value\.demoLoaded === true && value\.sampleDataVersion !== 3/);
  assert.match(sharedTestWorkspace, /sync_canonical_sample_pack/);
  assert.match(sharedTestWorkspace, /p_run_id: "LC2-2026-10-28"/);
  assert.match(sharedTestScreen, /sync_canonical_sample_pack/);
  assert.match(sharedTestScreen, /put\("p_run_id", "LC2-2026-10-28"\)/);
});

test("fresh localhost sessions require shared TEST sign-in unless local preview is explicitly requested", () => {
  assert.match(route, /allowLocalDemoPreview[\s\S]*?get\("demo"\) === "1"/);
  const restore = between(route, "const restore = async () => {", "void restore();");
  assert.match(restore, /if \(!allowLocalDemoPreview\) setSignedOut\(true\)/);
  assert.match(route, /Sign in with your provisioned TEST account to load shared records and role permissions/);
  assert.match(route, /Shared TEST workspace for Northstar Mobility Systems/);
});

test("sample banner and reset stay out of authenticated account views", () => {
  assert.match(route, /if \(testMembership\) \{\s*setNotice\(\s*"This view contains browser-local examples\./);
  const headerActions = between(route, "{portal?.demoLoaded && !testMembership && (", "<PersonaSwitcher");
  assert.match(headerActions, />\s*TEST DATA\s*<\/span>/);
  assert.match(headerActions, /persona\.kind === "admin" &&\s*\(?\s*<Action\s+label="Reset sample"/);
  assert.match(headerActions, /!testMembership/);

  const authenticatedVaultBranch = between(
    route,
    ') : view === "vault" && testMembership ? (',
    ') : view === "vault" ? (',
  );
  assert.match(authenticatedVaultBranch, /<SharedDocumentVault/);
  assert.doesNotMatch(authenticatedVaultBranch, /browser-local|TEST DATA · THIS BROWSER/);
});

test("travel policy UI mounts only for authenticated Admin and Operations roles", () => {
  const workspace = fs.readFileSync(path.join(root, "src/components/SharedBusinessWorkspace.tsx"), "utf8");
  const settings = fs.readFileSync(path.join(root, "src/components/ExpenseSettingsPanel.tsx"), "utf8");
  const policy = fs.readFileSync(path.join(root, "src/components/TravelPolicySettings.tsx"), "utf8");
  assert.ok(workspace.includes('canViewTravelPolicy={admin||(lead&&actor.department_code==="OPS")}'));
  assert.ok(settings.includes("canViewTravelPolicy && <TravelPolicySettings"));
  assert.doesNotMatch(policy, /travel-policy-access/, "unscoped roles do not call the policy RPC for a settings preflight");
});

test("local register storage remains separate from authenticated document and upload contracts", () => {
  assert.match(localTestWorkspace, /localStorage\.getItem\(LOCAL_TEST_WORKSPACE_STORAGE_KEY\)/);
  assert.match(localTestWorkspace, /localStorage\.setItem\(\s*LOCAL_TEST_WORKSPACE_STORAGE_KEY/);
  assert.doesNotMatch(localTestWorkspace, /supabase|fetch\(|XMLHttpRequest|useServerFn/i);
  assert.doesNotMatch(localTestWorkspaceHelper, /supabase|fetch\(|XMLHttpRequest|https?:\/\//i);
  assert.match(localTestWorkspaceHelper, /Selected locally · not uploaded or shared/);
  assert.match(localTestWorkspace, /selected locally, not uploaded\/shared/);
});

test("project documents keep project and related-record links distinct", () => {
  assert.match(sharedDocumentVault, /onChange=\{id=>\{setProjectId\(id\);setRecordId\(""\);setSourceFileId\(""\);setSourceFiles\(\[\]\);\}\}/);
  assert.match(sharedDocumentVault, /\{projectId&&\(scope==="internal"\|\|scope==="client"\)&&<SharedMasterSelect label=\{waveformOriginal \? "Related test run" : "Related record \(optional\)"\} required=\{waveformOriginal\}/);
  assert.match(sharedDocumentVault, /vaultRelatedRecords\(records,projectId\)\.filter\(r=>isSelectableMasterStatus\(r\.status\)&&\(!waveformOriginal\|\|isUnitTestEvidenceRecord\(r\.type\)\)\)/);
  assert.match(sharedDocumentVault, /\.{3}\(recordId\?\{recordId\}:\{\}\)/);
  assert.match(sharedDocumentVault, />Draft template<select/);
  assert.match(sharedDocumentVault, /Auto-draft source snapshot/);
  assert.match(sharedDocumentVault, /\.\.\.\(draftSnapshot\?\{draftSnapshot\}:\{\}\)/);
});

test("authenticated Shared Vault extracts, reviews and saves provenance into the shared Draft snapshot",()=>{
  assert.match(sharedDocumentVault,/extractDocumentContent/);
  assert.match(sharedDocumentVault,/resolveAllEntities/);
  assert.match(sharedDocumentVault,/ingestionReview/);
  assert.match(sharedDocumentVault,/matches never auto-link the document/i);
  assert.match(sharedDocumentVault,/selected file changed after extraction/i);
  assert.match(sharedVault,/ingestionReview/);
});

test("Smart Upload filters departments in the chooser and forwards the selected profile to the guarded save",()=>{
  assert.match(smartUploadHub,/roleProfileAvailableToDepartment\(profile,activeDepartmentCode,isAdmin\)/);
  assert.match(smartUploadHub,/smartUploadChoiceAvailable\(choice\.id,activeDepartmentCode,isAdmin\)/);
  assert.match(smartUploadHub,/Document role profiles \(\{departmentProfiles\.length\}\)/);
  assert.doesNotMatch(smartUploadHub,/Role Profiles \(25 Roles\)/);
  assert.match(route,/initialUploadProfileId=\{documentUploadProfileId\}/);
  assert.match(sharedDocumentVault,/uploadProfileId\?\{uploadProfileId\}:\{\}/);
});

test("authenticated Sales pipeline is routed through the shared workspace, not local sample data",()=>{
  const sharedRoutes = between(
    route,
    ") : testMembership &&\n            [",
    "].includes(view) ? (\n            <SharedOperationalWorkspace",
  );
  assert.match(sharedRoutes, /"sales_pipeline"/);
  const localFallback = between(route, ") : view === \"departments\" ? (", "<\/main>");
  assert.match(localFallback, /view === "sales_pipeline"/);
  assert.match(sharedOperationalWorkspace, /salesPipelineView\s*=\s*\{\s*\(dept\?\.code\s*\|\|\s*actor\.department_code\)\s*===\s*"SAL"/);
  assert.match(sharedOperationalWorkspace, /view === "sales_pipeline"\s*\?\s*"sales-pipeline"/);
});
