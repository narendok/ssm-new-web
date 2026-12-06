const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('expense settings and allocation use canonical searchable values and compact fixed choices', () => {
  const source = fs.readFileSync(
    path.resolve(__dirname, '../src/components/SharedBusinessWorkspace.tsx'),
    'utf8',
  );
  const routeSource = fs.readFileSync(
    path.resolve(__dirname, '../src/routes/index.tsx'),
    'utf8',
  );
  const settingsSource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/ExpenseSettingsPanel.tsx'),
    'utf8',
  );
  const sharedSelectSource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/SharedMasterSelect.tsx'),
    'utf8',
  );
  const policySource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/TravelPolicySettings.tsx'),
    'utf8',
  );
  const departmentScopeMigration = fs.readFileSync(
    path.resolve(__dirname, '../supabase/migrations/20261120222032_admin_expense_department_scope.sql'),
    'utf8',
  );
  const internalAllocationMigration = fs.readFileSync(
    path.resolve(__dirname, '../supabase/migrations/20261120233000_internal_budget_allocation_department.sql'),
    'utf8',
  );
  const serviceOwnerMigration = fs.readFileSync(
    path.resolve(__dirname, '../supabase/migrations/20261203022551_link_expense_service_owner_member.sql'),
    'utf8',
  );
  const businessWorkspaceFunctions = fs.readFileSync(
    path.resolve(__dirname, '../src/lib/business-workspace.functions.ts'),
    'utf8',
  );
  const allocationForm = source.match(
    /\{action === "allocate" && \(([\s\S]*?)\n\s*\)\}\s*\{action === "request_expense"/,
  )?.[1];

  assert.ok(allocationForm, 'allocation form block exists');
  assert.match(allocationForm, /label="allocation department"/);
  assert.match(allocationForm, /options=\{data\.departments/);
  assert.match(allocationForm, /departmentId, category: "", projectId: ""/,
    'changing the target department clears dependent category and project choices');
  assert.match(allocationForm, /label="allocation Finance category"/);
  assert.match(allocationForm, /expenseOptions\.data\?\.categories/,
    'allocation categories come from the authenticated shared Finance catalogue');
  assert.match(allocationForm, /!values\["departmentId"\]/,
    'category selection waits for an explicit target department');
  assert.doesNotMatch(allocationForm, /field\("category"/,
    'allocation category is not free text');

  const expenseForm = source.match(
    /\{action === "request_expense" && \(([\s\S]*?)\n\s*\)\}\s*\{action === "approve_expense"/,
  )?.[1];
  assert.ok(expenseForm, 'expense request form block exists');
  assert.match(expenseForm, /adminAllDepartments \? \([\s\S]*?label="expense department"[\s\S]*?options=\{data\.departments[\s\S]*?department\.code !== "CLIENT"/,
    'Admin in All Departments selects an active company department from shared data');
  assert.match(expenseForm, /fixedExpenseDepartment\?\.name \|\| "Your department is not configured"/,
    'department leads see their authenticated department as a fixed scope');
  assert.match(source, /departmentId: expenseDepartment/,
    'the selected department is sent to the shared mutation');
  assert.match(routeSource, /adminAllDepartments=\{persona\.kind === "admin" && adminDepartment === "all"\}/,
    'the shared workspace receives the route-level Admin scope');
  assert.match(departmentScopeMigration, /EXPENSE_DEPARTMENT_OVERRIDE_DENIED/,
    'the backend rejects non-admin department spoofing');
  assert.match(internalAllocationMigration, /upper\(code\)<>'CLIENT'/,
    'the shared allocation RPC excludes client accounts even if the UI is bypassed');
  assert.match(source, /label="Responsible owner" required value=\{values\['serviceOwnerId'\]/,
    'service purchase requests use a required searchable employee picker');
  assert.match(source, /serviceOwnerOptions = data\.members[\s\S]*member\.departmentId === expenseDepartment/,
    'service owner choices come from canonical members in the selected department');
  assert.match(serviceOwnerMigration, /SERVICE_OWNER_DEPARTMENT_MISMATCH/,
    'the server rejects a member link outside the request department');
  assert.match(serviceOwnerMigration, /serviceOwnerId',p_member,'serviceOwnerName',selected_name/,
    'the server persists the stable member ID and canonical display name together');
  assert.match(businessWorkspaceFunctions, /client\.rpc\("get_shared_test_workspace"\)/,
    'missing historical project labels reuse the existing authenticated display-only project lookup');
  assert.match(businessWorkspaceFunctions, /project\.archived && linkedProjectIds\.has\(project\.id\)/,
    'only archived projects explicitly linked by stable ID are merged for display');
  assert.match(businessWorkspaceFunctions, /isArchived: true/,
    'historical projects remain marked as archived so new-work pickers can exclude them');
  assert.match(source, /data\.projects\.filter\(\(p\) => !p\.isArchived\)/,
    'archived historical projects are excluded from new form selections');
  assert.match(source, /Archived project \(historical link\)/,
    'visible expense review shows canonical project context while making archived status clear');

  assert.match(settingsSource, /label="expense settings scope"/,
    'the changing department scope list is searchable');
  assert.match(settingsSource, /value: "", label: "Company defaults"/,
    'company defaults remain an explicit settings scope');
  assert.match(settingsSource, /role="group" aria-label="City tier"/,
    'the two fixed city tiers are presented as a compact choice row');
  assert.match(settingsSource, /aria-pressed=\{tier === option\.value\}/,
    'the selected city tier is exposed to assistive technology');
  assert.doesNotMatch(settingsSource, /<select[^>]*aria-label="City tier"/,
    'city tier is not hidden in a dropdown');
  assert.match(sharedSelectSource, /required=\{required\} disabled=\{disabled\}/,
    'a disabled required searchable selector does not block form submission');
  assert.match(policySource, /data\.isAdmin \? \([\s\S]*?<SharedMasterSelect[\s\S]*?options=\{\[[\s\S]*?Company policy[\s\S]*?departments\.map/,
    'Admin can search the company policy and department override scopes');
  assert.match(policySource, /Department scope · \{departments\.find\(item => item\.id === department\)/,
    'an Ops lead sees its single allowed scope as fixed text rather than a one-option dropdown');
});
