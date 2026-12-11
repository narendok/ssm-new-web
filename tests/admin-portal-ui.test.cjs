const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Admin Portal UI: PersonaSwitcher provides clean department access dropdown and Main Admin indicator', () => {
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');

  // Verify PersonaSwitcher has Department Access dropdown for Admin
  assert.match(indexSource, /aria-label="Select department access"/, 'Department access dropdown exists in PersonaSwitcher');
  assert.match(indexSource, /Department:/, 'Department label shown in PersonaSwitcher');

  assert.match(indexSource, /departments=\{configuredDepartments\}/, 'Department selector receives the organization master');
  assert.match(indexSource, /DEPARTMENT_MODULES\[code\]/, 'Configured department names retain stable workflow identities');

  // Verify Main Admin badge with Switch Login option and Search All button
  assert.match(indexSource, /MAIN ADMIN/, 'MAIN ADMIN badge present');
  assert.match(indexSource, /Switch Login/, 'Switch Login option present for Admin');
  assert.match(indexSource, /Search All/, 'Quick Search All button present in PersonaSwitcher');
});

test('Admin Portal UI: DepartmentProjectWorkspace is rendered for Admin, matching Department Lead layout', () => {
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');

  // Verify DepartmentProjectWorkspace handles persona.kind === "admin"
  assert.match(
    indexSource,
    /\(persona\.kind === "lead" \|\| persona\.kind === "member" \|\| persona\.kind === "admin"\)\s*&&\s*\(view === "project"\s*\|\|\s*view === "queue"\s*\|\|\s*view === "summary"\s*\|\|\s*view === "records"\s*\|\|\s*view === "deliverables"[\s\S]*?<DepartmentProjectWorkspace/,
    'DepartmentProjectWorkspace is rendered when persona is admin'
  );

  // Verify DepartmentLeadCoordinationCenter handles assignee view for admin
  assert.match(
    indexSource,
    /persona\.kind === "admin"\)\s*&&\s*view === "assignee"/,
    'DepartmentLeadCoordinationCenter handles assignee view for admin'
  );

  // Verify clean header without conflicting/cluttered legacy buttons in header
  const headerSection = indexSource.match(/<header[\s\S]*?<\/header>/);
  assert.ok(headerSection, 'Header section found');
  assert.doesNotMatch(headerSection[0], /HeaderAction label="PMSS"/, 'PMSS button removed from cluttered header');
  assert.doesNotMatch(headerSection[0], /HeaderAction\s+label="Project Analysis \(Page 1\)"/, 'Project Analysis Page 1 removed from cluttered header');
  assert.doesNotMatch(headerSection[0], /HeaderAction label="Hardware Deliverables Drive"/, 'Hardware Deliverables Drive removed from cluttered header');
  assert.doesNotMatch(headerSection[0], /HeaderAction label="Legal Hub"/, 'Legal Hub removed from cluttered header');
});

test('Admin Portal UI: All-department Admin sees admin groups; a selected department uses its lead group set', () => {
  const sidebarSource = fs.readFileSync(path.resolve(__dirname, '../src/components/RoleAwareSidebar.tsx'), 'utf8');

  // All mode uses the consolidated Admin menu; selecting a department narrows to that department's lead menu.
  assert.match(
    sidebarSource,
    /isAdmin\s*\?\s*adminAllDepartments\s*\?\s*adminWorkGroups\s*:\s*deptWorkGroups\s*:\s*deptWorkGroups/,
    'All-department Admin gets the Admin groups; department context gets the department groups'
  );

  assert.match(sidebarSource, /id:\s*"overview"/, 'Admin overview group is present');
  assert.match(sidebarSource, /label:\s*"Work Queue & Approvals"/, 'Admin work queue and approvals destination is present');

  // Admin All mode selects Admin favorites without changing the authenticated role.
  assert.match(
    sidebarSource,
    /isAdmin && adminAllDepartments\s*\?\s*"admin"/,
    'All-department mode uses Admin navigation defaults'
  );
});

test('Admin project selection escapes the general department workspace and opens project analysis', () => {
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');
  const departmentWorkspace = indexSource.indexOf('<DepartmentProjectWorkspace');
  const projectAnalysis = indexSource.indexOf('key={`admin-project-analysis:${adminProjectFilter}`}');
  assert.ok(departmentWorkspace >= 0, 'general department workspace branch exists');
  assert.ok(projectAnalysis > departmentWorkspace, 'admin project analysis branch remains in the shared renderer');

  const departmentWorkspaceGuard = indexSource.slice(
    indexSource.lastIndexOf(') : !(', departmentWorkspace),
    departmentWorkspace,
  );
  assert.match(departmentWorkspaceGuard, /persona\.kind === "admin"[\s\S]*adminDepartment === "all"[\s\S]*adminProjectFilter !== "all"[\s\S]*view === "queue"/,
    'selected Admin All project bypasses the earlier general department workspace branch');
});

test('Authenticated Admin All workspace can create into an explicitly authorized department', () => {
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');
  const workspaceSource = fs.readFileSync(path.resolve(__dirname, '../src/components/SharedOperationalWorkspace.tsx'), 'utf8');
  assert.match(indexSource, /adminDepartment=\{persona\.kind === "admin" && adminDepartment === "all" \? "all" : effectiveArea\}/,
    'Admin All is passed through rather than converted into the generic home area');
  assert.match(workspaceSource, /const adminAllDepartments = actor\.role === "admin" && adminDepartment === "all"/,
    'the shared workspace distinguishes Admin All from a department context');
  assert.match(workspaceSource, /Department focus[\s\S]*?All departments/,
    'Admin All exposes an explicit all-departments option and department selector');
  assert.match(workspaceSource, /canCreateInAnyDepartment = adminAllDepartments && data\.departments\.some/,
    'Admin All create entry is available only when at least one department grants create permission');
  assert.match(workspaceSource, /onSmartUploadRecord=\{\(\) => adminAllDepartments[\s\S]*onOpenSmartUpload\?\./,
    'Admin All Smart Upload opens the shared hub after permission checks instead of failing on missing focus');
  assert.match(indexSource, /onOpenSmartUpload=\{\(\) => \{[\s\S]*setSmartUploadOpen\(true\)[\s\S]*setView\("smart_upload"\)/,
    'project workspace Smart Upload routes through the same full-page hub as the sidebar');
  assert.match(workspaceSource, /aria-label="Record department"[\s\S]*data\.departments\.filter\(\(item\) => hasPermission\(item\.id, "records:create"\)\)/,
    'Admin chooses the record department from only departments where they can create');
  assert.match(workspaceSource, /Select a department where you have Create records permission/,
    'create submit fails closed if no authorized department is selected');
  assert.match(workspaceSource, /Choose a department focus before creating or assigning a department task/,
    'department task assignment cannot silently fall back to EHW in the All view');
});

test('HR letter originals can be registered only while the Vault is scoped to HR/HROPS', () => {
  const vaultSource = fs.readFileSync(path.resolve(__dirname, '../src/components/SharedDocumentVault.tsx'), 'utf8');
  const routeSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');
  assert.match(vaultSource, /activeCode\.toUpperCase\(\)==="HR"\|\|activeCode\.toUpperCase\(\)==="HROPS"\?\[\.\.\.kinds,"HR Letter"\]:kinds/,
    'HR Letter document type is limited to HR/HROPS Vault department scope');
  assert.match(vaultSource, /documentKindsForDepartment\.map/,
    'Vault form renders the department-scoped document type catalogue');
  assert.match(routeSource, /key=\{`\$\{testMembership\.membershipId\}:\$\{departmentCode\(active\.short\)\}:/,
    'Vault remounts when Admin changes department so stale upload scope cannot hide or misclassify HR letters');
});

test('HR recruitment authorization failures hide stale vacancy data and mutation controls', () => {
  const jobsSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/admin/jobs.tsx'), 'utf8');
  assert.match(jobsSource, /authorizationDenied = error instanceof Error && error\.message\.includes\("HR_ADMIN_REQUIRED"\)/,
    'the route distinguishes an authorization failure from an empty vacancy register');
  assert.match(jobsSource, /authorizationCheckUnavailable = error instanceof Error && error\.message\.includes\("HR_AUTH_CHECK_UNAVAILABLE"\)/,
    'the route distinguishes a failed authorization lookup from a real role denial');
  assert.match(jobsSource, /Recruitment access could not be verified[\s\S]*?authorization migration and database connection/,
    'an unavailable backend authorization check points Admin to the deployment/connection check');
  assert.match(jobsSource, /actions=\{!isLoading && !error && \(/,
    'New Vacancy appears only after the authorized vacancy list loads successfully');
  assert.match(jobsSource, /!isLoading && !error && showForm && \(/,
    'a stale open form cannot remain usable while access is loading or denied');
  assert.match(jobsSource, /\{error \? null : isLoading \?/,
    'stale cached rows and the empty-register message are not rendered on query failure');
  assert.match(jobsSource, /Vacancy data and editing are hidden until access is confirmed/,
    'the authorization error explains why the vacancy list and edit actions are absent');
});

test('HR creation stays separated by record tab and starts bulk employee audience searchable with all selected', () => {
  const hrSource = fs.readFileSync(path.resolve(__dirname, '../src/components/HRAdministrationWorkspace.tsx'), 'utf8');
  const businessSource = fs.readFileSync(path.resolve(__dirname, '../src/components/SharedBusinessWorkspace.tsx'), 'utf8');

  assert.match(hrSource, /"directory" \| "policies" \| "trainings" \| "surveys"/, 'HR record areas have distinct navigation tabs');
  assert.match(businessSource, /type:section==="policies"\?"policy":section==="trainings"\?"training":"form"/, 'each creation action is bound to the active record tab');
  assert.match(businessSource, /Record area[\s\S]*?This record stays in the HR section you opened/, 'the shared creation popup keeps its record type aligned with the HR tab instead of offering unrelated types');
  assert.match(businessSource, /section !== "directory"[\s\S]*?Publish Policy[\s\S]*?Create Training[\s\S]*?Create Form \/ Survey/, 'HR tabs expose only the matching record creation action');
  assert.match(businessSource, /onClick=\{\(\) => open\("issue_employee_letter", null, \{ memberId: m\.id/, 'employee letters are created from the selected canonical employee row');
  assert.match(businessSource, /onClick=\{\(\) => open\("assign_employee_asset", null, \{ memberId: m\.id/, 'asset custody is assigned to one selected canonical employee');

  assert.match(businessSource, /setAudience\(kind === "publish_template" \? \(query\.data\?\.members \?\? \[\]\)\.map\(\(member\) => member\.id\) : \[\]\)/, 'opening a bulk HR template selects every currently loaded member ID by default');
  assert.match(businessSource, /action !== "publish_template" \|\| audienceWasEdited\.current \|\| !query\.data[\s\S]*?setAudience\(query\.data\.members\.map\(\(member\) => member\.id\)\)/, 'if the employee directory loads after the popup opens, all canonical employees are selected without replacing user edits');
  assert.match(businessSource, /audienceWasEdited\.current = true/, 'manual selection, Select all, and Clear prevent late directory responses from overwriting audience choices');
  assert.match(businessSource, /aria-label="Search employees"[\s\S]*?Search employees by name or department/, 'the audience list has a searchable employee/department filter');
  assert.match(businessSource, /checked=\{audience\.includes\(m\.id\)\}[\s\S]*?audience\.filter\(\(id\) => id !== m\.id\)/, 'selection uses stable employee membership IDs and supports clearing individual people');
  assert.match(businessSource, /audienceIds: audience/, 'the chosen canonical audience IDs are sent to the shared record mutation');
  assert.match(businessSource, /All \$\{data\.members\.length\} employees selected/, 'the audience summary explicitly confirms the all-employee default when all authorized members are selected');
});

test('HR expense entry reuses the shared Finance workspace and theme-aware verified receipt flow', () => {
  const hrSource = fs.readFileSync(path.resolve(__dirname, '../src/components/HRAdministrationWorkspace.tsx'), 'utf8');
  const businessSource = fs.readFileSync(path.resolve(__dirname, '../src/components/SharedBusinessWorkspace.tsx'), 'utf8');
  const financeSource = fs.readFileSync(path.resolve(__dirname, '../src/components/SharedBudgetPresentation.tsx'), 'utf8');
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');

  assert.match(hrSource, /onClick=\{onOpenBudgets\}[\s\S]*?border-border bg-card[\s\S]*?text-foreground[\s\S]*?Budgets &amp; Expenses/, 'HR management opens the existing budget/expense workspace with semantic light/dark theme tokens');
  assert.match(businessSource, /view==='budgets'[\s\S]*?<SharedBudgetPresentation/, 'the HR shortcut returns to the canonical shared budget and expense register instead of an HR-only duplicate');
  assert.match(businessSource, /action === "post_expense"[\s\S]*?values\["evidenceId"\]/, 'Finance settlement requires an evidence ID before posting');
  assert.match(financeSource, /actions\.canPost && <Button[\s\S]*?runAction\("post_expense"\)\}>Post actuals/,
    'settlement starts with a blank verified amount instead of copying the request');
  assert.match(businessSource, /Enter the verified amount actually paid[\s\S]*?not copied into actuals/,
    'settlement form explains requested versus verified actual amount');
  assert.match(businessSource, /Upload and verify receipt/, 'the settlement dialog exposes the explicit receipt upload and verification action');
  assert.match(businessSource, /border border-input bg-background/, 'receipt input inherits the portal theme border and surface tokens in both modes');
  assert.match(financeSource, /Verified receipt evidence[\s\S]*?onDownloadEvidence/, 'the same shared Finance detail view offers authorized access to the verified receipt');
  assert.match(financeSource, /get\("expenseId"\)/, 'an expenseId query opens the same detail view after navigating into the canonical expense workspace');
  assert.match(financeSource, /set\("expenseId", id\)[\s\S]*?history\.replaceState/, 'opening a permitted expense detail maintains a URL that can be shared');
  assert.match(financeSource, /navigator\.clipboard\.writeText[\s\S]*?Copy share link/, 'the expense detail includes a copy-link action');
  assert.match(financeSource, /enabled: Boolean\(selectedRequest\)/, 'the URL identifier alone never triggers activity reads for an unlisted or unauthorized request');
  assert.match(financeSource, /requiredDate: addBusinessCalendarDays\(10\)/, 'new expenses default to ten calendar days from the India business date');
  assert.match(financeSource, /expenseDueCountdown\(item\.data\["requiredDate"\]\)[\s\S]*?expenseDueCountdown\(request\.data\["requiredDate"\]\)/, 'the register and detail header both show required-date countdowns');
  assert.match(indexSource, /if \(requestedExpenseId\) return "budgets"[\s\S]*?setView\(linkedDraftId \? "vault" : url\.searchParams\.has\("expenseId"\) \? "budgets" : "queue"\)/, 'a copied expense link returns an authenticated user to the canonical Finance detail, alongside the Vault deep-link route');
});

test('Smart Upload follows the selected Admin department view while preserving Admin identity', () => {
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');
  assert.match(indexSource, /const activeUploadDepartmentCode =\s*persona\.kind === "admin" && adminDepartment !== "all"\s*\? adminDepartment\s*:\s*testMembership\?\.departmentCode \?\? persona\.departmentId/,
    'selected Admin department takes priority over the Admin membership department for chooser context');
  assert.match(indexSource, /smartUploadChoiceAvailable\(choice,activeDepartment,adminAccess && adminDepartment === "all"\)/,
    'only Admin All view bypasses workflow visibility filtering');
  assert.match(indexSource, /roleProfileAvailableToDepartment\(profile,activeDepartment,adminAccess && adminDepartment === "all"\)/,
    'role profiles follow the selected department view');
  assert.match(indexSource, /activeDepartmentCode=\{activeUploadDepartmentCode\}/,
    'Smart Upload receives the active department context');
  assert.match(indexSource, /isAdmin=\{\(testMembership\?\.role==="admin"\|\|\(!testMembership&&persona\.kind==="admin"\)\) && adminDepartment === "all"\}/,
    'all-role chooser is shown only in Admin All view; authenticated identity is unchanged');
});

test('Admin Portal UI: DepartmentLeadLoginModal marks Admin as a browser-local preview only', () => {
  const modalSource = fs.readFileSync(path.resolve(__dirname, '../src/components/DepartmentLeadLoginModal.tsx'), 'utf8');

  assert.match(modalSource, /Browser-local Preview Roles/, 'sample role cards are identified as local previews');
  assert.match(modalSource, /LOCAL PREVIEW/, 'the local admin card cannot be mistaken for a real shared admin session');
  assert.match(modalSource, /does not authenticate or expose shared organization data/, 'local preview boundary is explicit');
  assert.match(modalSource, /import\.meta\.env\.DEV && testMode \? <div[\s\S]*?TEST login shortcuts · local development only[\s\S]*?LOCAL_TEST_LOGIN_SHORTCUTS\.map[\s\S]*?setEmail\(credential\.email\); setPassword\(""\)/, 'localhost TEST sign-in offers account shortcuts without inventing or exposing a password');
  assert.doesNotMatch(modalSource, /LOCAL_TEST_PASSWORD_BY_ID|Demo@(?:PUR|SAL|FIN|HR|EHW|QA|EFW|CSW|MECH|EMF|MMF|SIT|Tata|Admin)/, 'TEST passwords are not hardcoded in the browser bundle');
  assert.doesNotMatch(modalSource, /Password: \{credential\.password\}/, 'account cards do not present placeholder values as valid TEST passwords');
  assert.match(modalSource, /Choose an email to fill it in\. Enter the privately issued password/, 'production TEST sign-in remains an email-only directory with a private password field');
  assert.match(modalSource, /TEST_DEPARTMENTS\.flatMap[\s\S]*?employee\.\$\{code\.toLowerCase\(\)\}@example\.com/, 'TEST chooser includes the provisioned lead and employee identities for each department');
  assert.match(modalSource, /LOCAL_TEST_LOGIN_SHORTCUTS:[\s\S]*?TEST_ACCOUNT_DIRECTORY\.map/, 'employee and lead email shortcuts come from the account directory');
});

test('Admin Portal UI: CommonDepartmentSearchView renders all 12 departments and scattered filters are eliminated', () => {
  const searchViewSource = fs.readFileSync(path.resolve(__dirname, '../src/components/CommonDepartmentSearchView.tsx'), 'utf8');
  const sharedDirectorySource = fs.readFileSync(path.resolve(__dirname, '../src/components/SharedOrganizationDirectory.tsx'), 'utf8');
  const approvalsSource = fs.readFileSync(path.resolve(__dirname, '../src/components/ApprovalsFullPageView.tsx'), 'utf8');
  const budgetsSource = fs.readFileSync(path.resolve(__dirname, '../src/components/DepartmentBudgetsWorkspace.tsx'), 'utf8');
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');

  // 1. CommonDepartmentSearchView covers all 12 departments
  const canonicalDeptCodes = ['EHW', 'FW', 'SW', 'MECH', 'PUR', 'EMF', 'MMF', 'QA', 'SAL', 'FIN', 'SIT', 'HR'];
  for (const code of canonicalDeptCodes) {
    assert.match(searchViewSource, new RegExp(`code:\\s*"${code}"`), `Department ${code} present in CommonDepartmentSearchView`);
  }

  assert.match(searchViewSource, /export function buildDepartmentDirectoryMetadata\([\s\S]*?if \(!department\.active\) continue;[\s\S]*?departmentCode\(department\.code\.replace\(\/\^DEMO-\/i, ""\)\)[\s\S]*?DEPARTMENT_MODULES\[code\]/,
    'directory cards follow active departments by stable code and exclude inactive legacy entries');
  assert.match(indexSource, /departments=\{buildDepartmentDirectoryMetadata\(portal\.departments\)\}/,
    'local directory uses the configured department registry rather than legacy workspace-type matching');
  assert.match(indexSource, /openTaskCounts=\{Object\.fromEntries\([\s\S]*?record\.departmentId === configuredDepartment\?\.id\s*\|\|\s*record\.area === department\.id/,
    'local directory task counts use the configured department link or stable workflow area');
  assert.match(indexSource, /projectCounts=\{Object\.fromEntries\([\s\S]*?flatMap\(\(record\) => projectReferences\(record\)\)[\s\S]*?linkedProjects\.has\(record\.id\)\s*\|\|\s*linkedProjects\.has\(record\.reference\)/,
    'local project counts include explicit links from cross-department tasks');
  assert.match(sharedDirectorySource, /buildDepartmentDirectoryMetadata\(departments\.map\(/,
    'authenticated shared directory uses the same active-code mapping as the local directory');
  assert.match(searchViewSource, /text-xl font-bold text-foreground">\{departments\.length\}<\/span>/,
    'directory department total is derived from configured active entries');
  assert.match(searchViewSource, /text-xl font-bold text-primary">\{totalTasks\}<\/span>/,
    'directory task total does not substitute a fabricated fallback');
  assert.match(searchViewSource, /text-xl font-bold text-amber-500">\{totalApprovals\}<\/span>/,
    'directory approval total does not substitute a fabricated fallback');
  assert.match(searchViewSource, /const deptProjects = projectCounts\[dept\.id\] \?\? 0;/,
    'department project cards default to zero when no project count is supplied');

  // 2. ApprovalsFullPageView has NO scattered department filter dropdown
  assert.doesNotMatch(approvalsSource, /CompactFilterSelect[^>]*label="Department"/, 'Department filter dropdown removed from Approvals');
  assert.doesNotMatch(approvalsSource, /const \[deptFilter, setDeptFilter\]/, 'deptFilter state removed from Approvals');

  // 3. DepartmentBudgetsWorkspace has NO scattered department filter dropdown
  assert.doesNotMatch(budgetsSource, /<select[^>]*value=\{deptFilter\}/, 'Department filter select removed from Budgets');
  assert.doesNotMatch(budgetsSource, /const \[deptFilter, setDeptFilter\]/, 'deptFilter state removed from Budgets');

  // 4. SharedIndex search modal in index.tsx has NO scattered department filter dropdown
  assert.doesNotMatch(indexSource, /ResponsiveFilterBar[^>]*secondary=\{!departmentContext\s*\?\s*<CompactFilterSelect label="Department"/, 'Department filter dropdown removed from SharedIndex');
});

test('Budget request project selector uses the current project register and supports search', () => {
  const budgetsSource = fs.readFileSync(path.resolve(__dirname, '../src/components/DepartmentBudgetsWorkspace.tsx'), 'utf8');
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');

  assert.match(indexSource, /const selectableProjects\s*=\s*activeRecords\.filter\(\s*\(?record\)?\s*=>\s*record\.type === "Project" && isSelectableMasterStatus\(record\.status\),?\s*\)/,
    'shared project pickers receive active, selectable project master records');
  assert.match(indexSource, /projects=\{selectableProjects\.map\(\s*\(?record\)?\s*=>\s*\(\{\s*id: record\.id,\s*reference: record\.reference,\s*title: record\.title,?\s*\}\),?\s*\)\}/,
    'budget workspace receives selectable project master records');
  assert.match(budgetsSource, /<SharedMasterSelect[\s\S]*?label="Project"[\s\S]*?options=\{projects\.map\(project => \(\{ value: project\.id, label: `\$\{project\.reference\} · \$\{project\.title\}` \}\)\)\}/,
    'project selection is searchable, displays the canonical project reference/title, and stores the stable project ID');
  assert.doesNotMatch(budgetsSource, /HLPL-AI4T-01 · Tata Ace EV 4G|HLPL-SLCT-01 · Select Motors AIS-140|HLPL-XLINK-03 · CV Dual-CAN Gateway/,
    'budget request form has no hard-coded project examples');
  assert.match(budgetsSource, /newProject && !projects\.some\(project => \[project\.id, project\.reference\]\.includes\(newProject\)\)/,
    'budget request rejects stale or unknown project IDs while accepting legacy references');
  assert.match(budgetsSource, /const resolveProjectId = \(value: string \| null \| undefined\) =>\s+projects\.find\(project => \[project\.id, project\.reference\]\.includes\(value \|\| ""\)\)\?\.id \|\| ""/,
    'existing project references resolve to canonical IDs before a new request is saved');
});

test('Admin Portal UI: legacy EOL testing stays historical and active project views follow configured departments', () => {
  const indexSource = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');

  assert.match(indexSource, /active:\s*seed\.code\s*!==\s*"TST"/, 'Legacy TST is not an active department in the local demo registry');
  assert.match(indexSource, /seed\.code\s*===\s*"TST"\s*\?\s*\{\s*isLegacy:\s*true\s*\}/, 'Legacy TST identity is retained for historical records');
  assert.match(indexSource, /departments\s*\.filter\(\(department\)\s*=>\s*department\.active\)\s*\.flatMap/, 'Inactive legacy departments do not receive active demo lead/coordinator groups');
  assert.match(indexSource, /departmentId:\s*emfDepartment\.id,[\s\S]*?name:\s*"DEMO EOL Testing lead",\s*assignee:\s*"Mina Cross · EOL Testing"/, 'EOL Testing remains a distinct role owned by EMF');
  assert.match(indexSource, /EOL Testing is an EMF-owned role\. Historical TST records, owners and IDs retain\s+their original codes and links\./, 'Current EOL ownership is separated from preserved historical TST links');
  assert.match(indexSource, /reconcileDemoEolRoleAssignments\(\s*value\.roles,\s*Array\.isArray\(value\.departments\) \? value\.departments : \[\],?\s*\)/, 'Saved demo role assignments are reconciled without deleting historical roles');
  assert.match(indexSource, /Historical role assignments · preserved/, 'Inactive legacy role history remains reviewable');
  assert.match(indexSource, /const deptCodes = \[\s*\.\.\.new Set\(\s*portal\.departments[\s\S]*?filter\(\(department\) => department\.active\)/, 'Project department views derive from active configured departments');
  assert.doesNotMatch(indexSource, /\["TST",\s*"Production & Automated EOL Testing"/, 'EOL testing is not seeded as a separate active project department');

  const inputTemplate = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/lib/project-input-template.json'), 'utf8'));
  assert.doesNotMatch(JSON.stringify(inputTemplate), /"TST"/, 'Active project input consumers and reviewers route EOL work through EMF');
});
