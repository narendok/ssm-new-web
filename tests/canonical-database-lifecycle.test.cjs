const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

const root = path.resolve(__dirname, '..');
const uuid = (n) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('Transactional PostgreSQL verification of canonical lifecycle, custom tasks, and atomic sample sync', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());

  // Setup base mock auth schema
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA public, auth TO authenticated, anon, service_role;
    CREATE SCHEMA storage;
    CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(), bucket_id text, name text);
    CREATE PUBLICATION supabase_realtime;
  `);

  // Load migrations up to our forward migration
  const migrationNames = [
    '20260927075123_ac4fb50c-cb14-4750-a34f-24a69522d4b0',
    '20260927075232_f91de181-c465-45aa-948c-2fd7979633e6',
    '20260927090641_a22d2778-36cf-4d5a-9317-87ec60e24b1e',
    '20260927171219_adbe39cb-1238-47c9-ba7c-69ad4ac4dc2d',
    '20260927171247_b0c6d9a3-9521-4fcb-bf96-260d6f79035d',
    '20260927171349_e3fade41-b2b3-4f0e-8a0b-12796c1261fd',
    '20261020010000_operational_stage_gate_contract',
    '20261020014346_bind_stage_gate_approval_revisions',
    '20261020025329_enforce_operational_gate_write_boundary',
    '20261020034857_shared_test_workspace',
    '20261025091500_harden_downstream_master_guards',
    '20261026110000_shared_document_registration',
    '20261028120000_lifecycle_and_sample_pack_sync',
    '20261028120001_canonical_stage_completion_reviews',
    '20261028120002_preserve_legacy_lifecycle_boundary',
    '20261029120000_restore_preproject_sales_intake',
    '20261103235535_decide_shared_test_track_after_feasibility',
    '20261104000355_project_start_from_feasibility',
    '20261105022135_coordination_visibility_and_task_counts',
    '20261106001444_admin_reset_shared_test_sample_pack',
    '20261106005734_retire_legacy_test_fixture_on_admin_reset',
    '20261107162145_copy_reviewed_opportunity_context',
    '20261112144226_shared_customer_directory_links',
    '20261112144239_copy_canonical_customer_to_project',
    '20261112181809_normalize_catalogue_phases_to_tg_codes',
    '20261112204347_backfill_canonical_supplier_id_aliases',
    '20261112204537_backfill_exact_project_reference_ids',
    '20261112205712_register_test_orion_customer_link',
    '20261112221934_require_canonical_customer_for_project_start',
    '20261114033959_validate_project_record_links',
    '20261114082413_validate_shared_test_customer_record_links',
    '20261115024154_archive_legacy_shared_test_demo_projects',
    '20261115143646_shared_workspace_snapshot_set_based',
    '20261210120000_link_shared_sample_handoff',
    '20261211124000_require_internal_hardware_draft_scope',
  ];

  for (const name of migrationNames) {
    const file = path.join(root, 'supabase/migrations', `${name}.sql`);
    if (fs.existsSync(file)) {
      await db.exec(fs.readFileSync(file, 'utf8'));
    }
  }

  // Seed organization & members
  const admin = uuid(1);
  const ehwLead = uuid(2);
  const purLead = uuid(3);
  const employee = uuid(4);
  const viewer = uuid(5);
  const salLead = uuid(6);
  const org = uuid(10);
  const dEhw = uuid(11);
  const dPur = uuid(12);
  const dSal = uuid(13);

  for (const [id, email] of [
    [admin, 'admin@example.com'],
    [ehwLead, 'ehw@example.com'],
    [purLead, 'pur@example.com'],
    [employee, 'employee.ehw@example.com'],
    [viewer, 'viewer@example.com'],
    [salLead, 'sal@example.com'],
  ]) {
    await db.query('INSERT INTO auth.users VALUES($1,$2)', [id, email]);
  }

  await db.query(
    "INSERT INTO organizations(id, name, main_location, created_by) VALUES($1, 'TEST ONLY · SSM-new1 synthetic workspace', 'Synthetic', $2)",
    [org, admin]
  );

  const mids = {};
  mids[admin] = (await db.query('SELECT id FROM organization_members WHERE user_id=$1', [admin])).rows[0].id;

  for (const [id, role] of [
    [ehwLead, 'department_lead'],
    [purLead, 'department_lead'],
    [salLead, 'department_lead'],
    [employee, 'member'],
    [viewer, 'viewer'],
  ]) {
    mids[id] = (
      await db.query(
        'INSERT INTO organization_members(organization_id, user_id, role, display_name) VALUES($1,$2,$3::text::app_role,$3::text) RETURNING id',
        [org, id, role]
      )
    ).rows[0].id;
  }

  for (const [id, code, lead] of [
    [dEhw, 'EHW', ehwLead],
    [dPur, 'PUR', purLead],
    [dSal, 'SAL', salLead],
  ]) {
    await db.query(
      'INSERT INTO departments(id, organization_id, name, department_type, code, lead_member_id) VALUES($1,$2,$3,$3,$3,$4)',
      [id, org, code, mids[lead]]
    );
  }
  const dClient = uuid(14);
  const dInactive = uuid(15);
  const dNoLead = uuid(16);
  const dEmf = uuid(17);
  await db.query(
    'INSERT INTO departments(id, organization_id, name, department_type, code, lead_member_id) VALUES($1,$2,$3,$4,$5,$6)',
    [dEmf, org, 'Electronics Manufacturing', 'Electronics Manufacturing', 'EMF', mids[employee]]
  );
  await db.query(
    'INSERT INTO departments(id, organization_id, name, department_type, code, lead_member_id, active) VALUES($1,$2,$3,$3,$4,$5,$6)',
    [dClient, org, 'Client', 'CLIENT', mids[salLead], true]
  );
  await db.query(
    'INSERT INTO departments(id, organization_id, name, department_type, code, lead_member_id, active) VALUES($1,$2,$3,$3,$4,$5,$6)',
    [dInactive, org, 'Inactive QA', 'INACTIVE_QA', mids[ehwLead], false]
  );
  await db.query(
    'INSERT INTO departments(id, organization_id, name, department_type, code, lead_member_id, active) VALUES($1,$2,$3,$3,$4,$5,$6)',
    [dNoLead, org, 'No active lead', 'NO_LEAD', mids[employee], true]
  );

  const seedTask = async ({
    departmentId,
    assigneeId = null,
    stageCode = 'HW_01',
    isCustom = false,
    status = 'Open',
    title,
  }) => (await db.query(
    `INSERT INTO tasks(
       organization_id, department_id, title, status, priority, assignee_id,
       created_by, stage_code, is_custom
     ) VALUES($1,$2,$3,$4,'High',$5,$6,$7,$8)
     RETURNING *`,
    [org, departmentId, title, status, assigneeId, admin, stageCode, isCustom]
  )).rows[0];

  const backfillEligible = await seedTask({
    departmentId: dEhw,
    status: 'Complete',
    title: 'Preexisting generated stage task',
  });
  const explicitAssignment = await seedTask({
    departmentId: dEhw,
    assigneeId: mids[employee],
    title: 'Preexisting explicitly assigned task',
  });
  const existingCustom = await seedTask({
    departmentId: dEhw,
    isCustom: true,
    title: 'Preexisting custom task',
  });
  const existingNonStage = await seedTask({
    departmentId: dEhw,
    stageCode: null,
    title: 'Preexisting non-stage task',
  });
  const existingClient = await seedTask({
    departmentId: dClient,
    title: 'Preexisting client stage task',
  });
  const existingInactive = await seedTask({
    departmentId: dInactive,
    title: 'Preexisting inactive-department task',
  });
  const existingNoLead = await seedTask({
    departmentId: dNoLead,
    title: 'Preexisting task without active lead',
  });
  const taskHistory = {
    entity_type: 'task',
    entity_id: backfillEligible.id,
    action: 'completed_before_assignment',
    detail: { status: 'Complete', source: 'local regression fixture' },
  };
  await db.query(
    'INSERT INTO audit_events(organization_id, actor_id, entity_type, entity_id, action, detail) VALUES($1,$2,$3,$4,$5,$6)',
    [org, admin, taskHistory.entity_type, taskHistory.entity_id, taskHistory.action, taskHistory.detail]
  );

  // Apply the target migration only to this in-process PGlite database so the
  // seeded rows exercise its backfill as well as its future-insert trigger.
  await db.exec(fs.readFileSync(
    path.join(root, 'supabase/migrations/20261101010231_stage_task_lead_assignment.sql'),
    'utf8'
  ));

  const backfilledTasks = await db.query(
    'SELECT id, assignee_id, status, priority, stage_code, is_custom FROM tasks WHERE id = ANY($1::uuid[])',
    [[backfillEligible.id, explicitAssignment.id, existingCustom.id, existingNonStage.id, existingClient.id, existingInactive.id, existingNoLead.id]]
  );
  const backfilledById = new Map(backfilledTasks.rows.map((row) => [row.id, row]));
  assert.equal(backfilledById.get(backfillEligible.id).assignee_id, mids[ehwLead]);
  assert.equal(backfilledById.get(backfillEligible.id).status, 'Complete', 'backfill preserves task state');
  assert.equal(backfilledById.get(backfillEligible.id).priority, 'High');
  assert.equal(backfilledById.get(backfillEligible.id).stage_code, 'HW_01');
  assert.equal(backfilledById.get(backfillEligible.id).is_custom, false);
  assert.equal(backfilledById.get(explicitAssignment.id).assignee_id, mids[employee], 'backfill preserves explicit employee assignment');
  for (const task of [existingCustom, existingNonStage, existingClient, existingInactive, existingNoLead]) {
    assert.equal(backfilledById.get(task.id).assignee_id, null, `${task.title} receives no inferred assignee`);
  }
  const savedTaskHistory = await db.query(
    'SELECT entity_type, entity_id, action, detail FROM audit_events WHERE entity_id=$1',
    [backfillEligible.id]
  );
  assert.deepEqual(savedTaskHistory.rows[0], taskHistory, 'backfill does not rewrite task audit history');

  const insertedGenerated = await seedTask({
    departmentId: dEhw,
    title: 'New generated stage task',
  });
  assert.equal(insertedGenerated.assignee_id, mids[ehwLead], 'new generated task uses active same-department lead');
  const insertedExplicit = await seedTask({
    departmentId: dEhw,
    assigneeId: mids[employee],
    title: 'New explicit employee assignment',
  });
  assert.equal(insertedExplicit.assignee_id, mids[employee], 'trigger preserves explicit employee assignment');
  const insertedCustom = await seedTask({
    departmentId: dEhw,
    isCustom: true,
    title: 'New custom stage task',
  });
  assert.equal(insertedCustom.assignee_id, null, 'trigger does not assign custom tasks');
  for (const [departmentId, title] of [
    [dClient, 'New client task'],
    [dInactive, 'New inactive-department task'],
    [dNoLead, 'New task without active lead'],
  ]) {
    const inserted = await seedTask({ departmentId, title });
    assert.equal(inserted.assignee_id, null, `${title} receives no inferred assignee`);
  }

  // Create department roles and assignments
  for (const [id] of [[dEhw], [dPur], [dSal]]) {
    await db.query(
      "INSERT INTO department_roles(organization_id, department_id, role_key, name) VALUES($1, $2, 'test_employee', 'Staff') ON CONFLICT DO NOTHING",
      [org, id]
    );
  }
  const ehwRole = (
    await db.query("SELECT id FROM department_roles WHERE organization_id = $1 AND department_id = $2 AND role_key = 'test_employee'", [org, dEhw])
  ).rows[0];
  if (ehwRole) {
    await db.query("INSERT INTO department_role_assignments(role_id, member_id, assigned_by) VALUES($1, $2, $3) ON CONFLICT DO NOTHING", [ehwRole.id, mids[employee], admin]);
  }

  async function asUser(user, callback) {
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [user ?? '']);
    await db.exec('SET ROLE authenticated');
    try {
      return await callback();
    } finally {
      await db.exec('RESET ROLE');
    }
  }

  // Apply the latest shared role settings contract against the synthetic TEST org.
  await db.exec(fs.readFileSync(path.join(root, 'supabase/migrations/20261111161923_shared_department_role_configuration.sql'), 'utf8'));
  const activeDepartmentCount=(await db.query("SELECT count(*)::int count FROM departments WHERE organization_id=$1 AND active AND code<>'CLIENT'",[org])).rows[0].count;
  const commonIndexMigration=fs.readFileSync(path.join(root,'supabase/migrations/20261111161945_shared_test_department_common_document_indexes.sql'),'utf8');
  await db.exec(commonIndexMigration);
  const commonIndexes=(await db.query("SELECT * FROM documents WHERE organization_id=$1 AND metadata->>'seedKey' LIKE 'shared-test-common-index-v1:%' ORDER BY department_id",[org])).rows;
  assert.equal(commonIndexes.length,activeDepartmentCount,'each active Shared TEST department receives one common-document index');
  assert.ok(commonIndexes.every(document=>document.record_id===null&&document.reference_url==='private'&&document.metadata.scope==='common'&&document.metadata.status==='Draft'&&document.metadata.effectiveDate.includes('no original file')),'common indexes stay unlinked, non-effective Draft metadata without fake originals');
  assert.equal((await db.query('SELECT count(*)::int count FROM controlled_document_files WHERE organization_id=$1 AND document_id=ANY($2::uuid[])',[org,commonIndexes.map(document=>document.id)])).rows[0].count,0,'seeded indexes never imply an uploaded binary');
  await db.exec(commonIndexMigration);
  assert.equal((await db.query("SELECT count(*)::int count FROM documents WHERE organization_id=$1 AND metadata->>'seedKey' LIKE 'shared-test-common-index-v1:%'",[org])).rows[0].count,activeDepartmentCount,'common index seeding is idempotent');

  // EOL is a distinct EMF role, but gets no access until an actual TEST member and permissions are saved.
  let roleConfig = await asUser(admin, async () => (await db.query('SELECT get_shared_department_role_configuration() result')).rows[0].result);
  let eolRole = roleConfig.roles.find(role => role.departmentCode === 'EMF' && role.roleKey === 'eol_testing_lead');
  assert.ok(eolRole, 'EOL Testing is configurable under EMF');
  assert.deepEqual(eolRole.memberIds, [], 'No employee is invented or assigned by the seed');
  assert.deepEqual(eolRole.permissions, [], 'Seeded EOL role grants no access before configuration');
  assert.equal(roleConfig.canManage, true, 'TEST Admin can manage shared roles');

  const saveRole = async (user, payload) => asUser(user, async () =>
    (await db.query('SELECT save_shared_department_role($1::jsonb) result', [JSON.stringify(payload)])).rows[0].result);
  await assert.rejects(saveRole(admin, {
    id: eolRole.id, expectedUpdatedAt: eolRole.updatedAt, departmentId: dEmf, name: eolRole.name,
    roleKey: eolRole.roleKey, active: true, permissions: [], memberIds: [mids[ehwLead]],
  }), /ROLE_VIEW_PERMISSION_REQUIRED/);
  const savedEol = await saveRole(admin, {
    id: eolRole.id, expectedUpdatedAt: eolRole.updatedAt, departmentId: dEmf, name: eolRole.name,
    roleKey: eolRole.roleKey, active: true, permissions: ['records:view','approvals:decide'], memberIds: [mids[ehwLead]],
  });
  eolRole = savedEol.roles.find(role => role.id === eolRole.id);
  assert.deepEqual(eolRole.memberIds, [mids[ehwLead]], 'Admin can assign an existing active member to EOL');
  assert.deepEqual(eolRole.permissions, ['approvals:decide','records:view']);
  assert.equal(await asUser(ehwLead, async () => (await db.query('SELECT has_department_permission($1,$2,$3) allowed', [org,dEmf,'records:view'])).rows[0].allowed), true);
  assert.equal(await asUser(ehwLead, async () => (await db.query('SELECT has_department_permission($1,$2,$3) allowed', [org,dEmf,'approvals:decide'])).rows[0].allowed), true, 'assigned role approval permission drives the real gate authorization function');
  assert.equal(await asUser(ehwLead, async () => (await db.query('SELECT has_department_permission($1,$2,$3) allowed', [org,dEmf,'records:edit'])).rows[0].allowed), false);

  await assert.rejects(saveRole(ehwLead, {
    id: eolRole.id, expectedUpdatedAt: eolRole.updatedAt, departmentId: dEmf, name: eolRole.name,
    roleKey: eolRole.roleKey, active: true, permissions: ['records:view'], memberIds: [mids[ehwLead]],
  }), /ROLE_CONFIGURATION_ADMIN_REQUIRED/);
  await assert.rejects(saveRole(admin, {
    id: eolRole.id, expectedUpdatedAt: '2000-01-01T00:00:00.000Z', departmentId: dEmf, name: eolRole.name,
    roleKey: eolRole.roleKey, active: true, permissions: ['records:view'], memberIds: [mids[ehwLead]],
  }), /STALE_ROLE_CONFIGURATION/);

  const secondDepartmentRole = await saveRole(admin, {
    id: null, expectedUpdatedAt: null, departmentId: dPur, name: 'TEST Cross-Department Reviewer',
    roleKey: 'test_cross_department_reviewer', active: true, permissions: ['records:view'], memberIds: [mids[ehwLead]],
  });
  const purRole = secondDepartmentRole.roles.find(role => role.roleKey === 'test_cross_department_reviewer');
  assert.ok(purRole, 'One person can hold a role in a second department');
  assert.equal(await asUser(ehwLead, async () => (await db.query('SELECT has_department_permission($1,$2,$3) allowed', [org,dPur,'records:view'])).rows[0].allowed), true);
  const deactivated = await saveRole(admin, {
    id: purRole.id, expectedUpdatedAt: purRole.updatedAt, departmentId: dPur, name: purRole.name,
    roleKey: purRole.roleKey, active: false, permissions: purRole.permissions, memberIds: purRole.memberIds,
  });
  assert.equal(deactivated.roles.find(role => role.id === purRole.id).active, false);
  assert.equal(await asUser(ehwLead, async () => (await db.query('SELECT has_department_permission($1,$2,$3) allowed', [org,dPur,'records:view'])).rows[0].allowed), false);
  assert.equal(await asUser(ehwLead, async () => (await db.query('SELECT has_department_permission($1,$2,$3) allowed', [org,dEmf,'records:view'])).rows[0].allowed), true);

  async function call(user, action, payload, key = crypto.randomUUID()) {
    if (action === 'advance_stage' && !payload.expected_updated_at) {
      payload = {...payload, expected_updated_at:(await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[payload.project_id])).rows[0].updated_at.toISOString()};
    }
    return asUser(user, async () => {
      const res = await db.query(
        'SELECT mutate_shared_test_workspace($1,$2::jsonb,$3) as result',
        [action, JSON.stringify(payload), key]
      );
      return res.rows[0].result;
    });
  }

  async function createReviewedProject({ reference, title, track, customerId = undefined }) {
    const slug = reference.replace(/^HLPL-/, '').replace(/[^A-Z0-9]+/g, '-');
    const opportunity = await call(salLead, 'create_record', {
      record_type: 'Opportunity',
      reference: `HLPL-TEST-OPP-${slug}`,
      title: `Reviewed TEST opportunity for ${title}`,
      fields: { revision: '01', requiredDepartments: 'EHW', feasibilityDispatchedAt: new Date().toISOString(), ...(customerId ? { customerId } : {}) },
    });
    const approval = await call(salLead, 'request_approval', { record_id: opportunity.id, reviewer_department_id: dEhw });
    const approvalRow = (await db.query('SELECT updated_at FROM approvals WHERE id=$1', [approval.id])).rows[0];
    await call(admin, 'decide_approval', { id: approval.id, expected_updated_at: approvalRow.updated_at.toISOString(), outcome: 'approved' });
    const currentOpportunity = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1', [opportunity.id])).rows[0];
    await asUser(salLead, async () => db.query('SELECT decide_shared_test_track_after_feasibility($1::jsonb,$2)', [
      JSON.stringify({ opportunityId: opportunity.id, expectedUpdatedAt: currentOpportunity.updated_at.toISOString(), track }), crypto.randomUUID(),
    ]));
    const updatedOpportunity = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1', [opportunity.id])).rows[0];
    return asUser(salLead, async () => {
      const result = await db.query('SELECT public.start_project_from_feasibility($1::jsonb,$2) AS result', [
        JSON.stringify({ opportunityId: opportunity.id, expectedUpdatedAt: updatedOpportunity.updated_at.toISOString(), reference, title }), crypto.randomUUID(),
      ]);
      return result.rows[0].result;
    });
  }

  const customerMaster = await call(admin, 'create_record', {
    record_type: 'Customer',
    reference: 'HLPL-CUST-TEST-01',
    title: 'Fictional TEST Customer',
    fields: { revision: '01' },
  });
  const alternateCustomerMaster = await call(admin, 'create_record', {
    record_type: 'Customer',
    reference: 'HLPL-CUST-TEST-02',
    title: 'Fictional Alternate TEST Customer',
    fields: { revision: '01' },
  });
  const partMaster = (await db.query(
    "INSERT INTO operational_records(organization_id,department_id,area,record_type,reference,title,status,fields,created_by,updated_by) VALUES($1,$2,'pur','Part','HLPL-PRT-DIRECTORY-01','Directory-only TEST part','draft','{\"mpn\":\"TEST-MPN-DIR-01\"}'::jsonb,$3,$3) RETURNING id",
    [org,dPur,admin],
  )).rows[0];
  const productMaster = (await db.query(
    "INSERT INTO operational_records(organization_id,department_id,area,record_type,reference,title,status,fields,created_by,updated_by) VALUES($1,$2,'sal','Product','HLPL-PROD-DIRECTORY-01','Directory-only TEST product','draft','{}'::jsonb,$3,$3) RETURNING id",
    [org,dSal,admin],
  )).rows[0];
  const hwCustomerDirectory = await asUser(ehwLead, async () =>
    (await db.query('SELECT get_shared_test_workspace() result')).rows[0].result
  );
  const customerOption = hwCustomerDirectory.customerOptions.find(option => option.id === customerMaster.id);
  const customerRow = (await db.query('SELECT id,reference,title,status::text AS status FROM operational_records WHERE id=$1',[customerMaster.id])).rows[0];
  assert.deepEqual(customerOption, {
    id: customerMaster.id,
    reference: 'HLPL-CUST-TEST-01',
    title: 'Fictional TEST Customer',
    status: customerRow.status,
  }, 'cross-department selection exposes only the minimal canonical customer option');
  assert.equal(hwCustomerDirectory.records.some(record => record.id === customerMaster.id), false,
    'minimal directory does not broaden full customer-record visibility');
  assert.deepEqual(hwCustomerDirectory.partOptions.find(option => option.id === partMaster.id), {
    id: partMaster.id, reference: 'HLPL-PRT-DIRECTORY-01', title: 'Directory-only TEST part', status: 'draft', mpn: 'TEST-MPN-DIR-01',
  }, 'engineering receives the minimal canonical part option without full Purchasing visibility');
  assert.deepEqual(hwCustomerDirectory.productOptions.find(option => option.id === productMaster.id), {
    id: productMaster.id, reference: 'HLPL-PROD-DIRECTORY-01', title: 'Directory-only TEST product', status: 'draft',
  }, 'engineering receives the minimal canonical product option without full Sales visibility');
  assert.equal(hwCustomerDirectory.records.some(record => [partMaster.id,productMaster.id].includes(record.id)), false,
    'minimal part/product directories do not broaden full-record visibility');
  const viewerCustomerDirectory = await asUser(viewer, async () =>
    (await db.query('SELECT get_shared_test_workspace() result')).rows[0].result
  );
  assert.deepEqual(viewerCustomerDirectory.customerOptions, [], 'client/viewer membership receives no company customer directory');
  assert.deepEqual(viewerCustomerDirectory.partOptions, [], 'viewer receives no part directory');
  assert.deepEqual(viewerCustomerDirectory.productOptions, [], 'viewer receives no product directory');

  // ==========================================
  // TEST 1: Atomic Canonical Sample Pack Sync
  // ==========================================
  // Viewer cannot sync
  await assert.rejects(call(viewer, 'sync_canonical_sample_pack', { p_run_id: 'LC2-2026-10-28' }), /TEST_WRITE_DENIED/);

  // Admin executes sync
  const syncRes = await call(admin, 'sync_canonical_sample_pack', { p_run_id: 'LC2-2026-10-28' });
  assert.equal(syncRes.status, 'synced_new', 'Initial sync must create new sample pack');
  assert.ok(syncRes.persisted_count >= 30, 'Persisted count must be >= 30 across projects, records, documents, tasks');
  const sampleHandoff = await db.query(
    "SELECT fields->>'dependsOn' AS donor FROM operational_records WHERE organization_id = $1 AND reference = 'HLPL-POC-EMF-PRT-01'",
    [org]
  );
  assert.equal(sampleHandoff.rows[0].donor, 'HLPL-POC-EHW-PRS-01');
  for (const user of [admin, ehwLead, employee]) {
    const coordination = await asUser(user, async () =>
      (await db.query('SELECT public.get_project_coordination() AS result')).rows[0].result,
    );
    const receiver = coordination.records.find(record => record.reference === 'HLPL-POC-EMF-PRT-01');
    const donor = coordination.records.find(record => record.reference === receiver?.fields.dependsOn);
    assert.equal(receiver?.area, 'emf');
    assert.equal(donor?.area, 'ehw');
    assert.equal(donor?.status, 'approved');
    assert.equal(receiver.fields.projectId, donor.fields.projectId);
  }

  // Verify S02 invariant: NO project created for LC2-E02
  const e02Project = await db.query(
    "SELECT * FROM operational_records WHERE organization_id = $1 AND record_type = 'Project' AND reference = 'ENQ-DECL-001'",
    [org]
  );
  assert.equal(e02Project.rows.length, 0, 'S02 invariant: Strictly NO project record created for declined enquiry');

  const e02Enquiry = await db.query(
    "SELECT * FROM operational_records WHERE organization_id = $1 AND record_type = 'Enquiry' AND reference = 'ENQ-DECL-001'",
    [org]
  );
  assert.equal(e02Enquiry.rows.length, 1, 'LC2-E02 enquiry must be persisted');

  // Verify connected records and documents exist
  const p01Sch = await db.query(
    "SELECT * FROM operational_records WHERE organization_id = $1 AND reference = 'HLPL-JIG-EHW-SCH-01'",
    [org]
  );
  assert.equal(p01Sch.rows.length, 1, 'P01 Schematic deliverable must be created');

  const p01Bom = await db.query(
    "SELECT * FROM operational_records WHERE organization_id = $1 AND reference = 'HLPL-JIG-EHW-BOM-01'",
    [org]
  );
  assert.equal(p01Bom.rows.length, 1, 'P01 BOM deliverable must be created');

  const p01Doc = await db.query(
    "SELECT * FROM documents WHERE organization_id = $1 AND title = 'EOL Test Jig Pogo-Pin Fixture Drawing'",
    [org]
  );
  assert.equal(p01Doc.rows.length, 1, 'P01 Document must be created');

  const p01Tasks = await db.query(
    "SELECT * FROM tasks WHERE organization_id = $1 AND stage_code = 'HW_31'",
    [org]
  );
  assert.ok(p01Tasks.rows.length >= 2, 'P01 tasks must be created in tasks table');

  const p01Links = await db.query(
    "SELECT * FROM record_links WHERE organization_id = $1 AND target_record_id = $2",
    [org, p01Sch.rows[0].id]
  );
  assert.equal(p01Links.rows.length, 1, 'Record links must connect project to deliverable record');

  // Verify S06 production arithmetic
  const p06Project = (
    await db.query(
      "SELECT * FROM operational_records WHERE organization_id = $1 AND record_type = 'Project' AND reference = 'PRJ-PROD-001'",
      [org]
    )
  ).rows[0];
  assert.ok(p06Project, 'PRJ-PROD-001 must exist');
  const f = p06Project.fields;
  assert.equal(f.acceptedUnits, 150);
  assert.equal(f.heldUnits, 5);
  assert.equal(f.pendingInspectionUnits, 45);
  assert.equal(f.lotQuantity, 200);
  assert.equal(f.totalPlannedUnits, 500);
  assert.equal(f.remainingPlannedUnits, 300);
  assert.equal(f.acceptedUnits + f.heldUnits + f.pendingInspectionUnits, f.lotQuantity);
  assert.equal(f.totalPlannedUnits - f.lotQuantity, f.remainingPlannedUnits);

  const linkedCustomerRecord = await call(ehwLead, 'create_record', {
    record_type: 'Hardware customer input',
    reference: 'HLPL-JIG-EHW-CUST-01',
    title: 'TEST customer-linked hardware input',
    project_id: p06Project.id,
    fields: { revision: '01', customerId: customerMaster.id, customer: 'Forged customer label' },
  });
  const canonicalCustomerFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0].fields;
  assert.equal(canonicalCustomerFields.customerId, customerMaster.id);
  assert.equal(canonicalCustomerFields.customer, 'Fictional TEST Customer', 'server replaces typed customer label with canonical master title');
  assert.equal(canonicalCustomerFields.customerCode, 'HLPL-CUST-TEST-01', 'server snapshots canonical customer reference');
  const linkedCustomerRow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0];
  await call(ehwLead, 'update_record', {
    record_id: linkedCustomerRecord.id,
    expected_updated_at: linkedCustomerRow.updated_at.toISOString(),
    fields: { revision: '01', customerId: customerMaster.id, customer: 'Stale edited label' },
  });
  const canonicalCustomerAfterEdit = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0].fields;
  assert.equal(canonicalCustomerAfterEdit.customer, 'Fictional TEST Customer', 'same-ID edits retain the canonical customer display label');
  assert.equal(canonicalCustomerAfterEdit.customerId, customerMaster.id, 'same-ID edits retain the canonical customer ID');
  const customerRelinkRow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0];
  await call(ehwLead, 'update_record', {
    record_id: linkedCustomerRecord.id,
    expected_updated_at: customerRelinkRow.updated_at.toISOString(),
    fields: { ...canonicalCustomerAfterEdit, customerId: alternateCustomerMaster.id, customer_id: alternateCustomerMaster.id, customerCode: alternateCustomerMaster.reference, customer_code: alternateCustomerMaster.reference, customer: 'Old customer label', customerName: 'Old customer name', customer_name: 'Old customer name' },
  });
  const canonicalRelinkedCustomerFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0].fields;
  assert.equal(canonicalRelinkedCustomerFields.customerId, alternateCustomerMaster.id, 'explicit customer relink stores the selected canonical ID');
  assert.equal(canonicalRelinkedCustomerFields.customer_id, alternateCustomerMaster.id, 'explicit customer relink synchronizes the snake-case ID alias');
  assert.equal(canonicalRelinkedCustomerFields.customerCode, 'HLPL-CUST-TEST-02', 'server refreshes customer reference from the selected master');
  assert.equal(canonicalRelinkedCustomerFields.customer_code, 'HLPL-CUST-TEST-02', 'server refreshes the snake-case customer reference');
  assert.equal(canonicalRelinkedCustomerFields.customer, 'Fictional Alternate TEST Customer', 'server refreshes the customer label from the selected master');
  const conflictingCustomerLinkRow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0];
  await assert.rejects(call(ehwLead, 'update_record', {
    record_id: linkedCustomerRecord.id,
    expected_updated_at: conflictingCustomerLinkRow.updated_at.toISOString(),
    fields: { ...canonicalRelinkedCustomerFields, customer_code: customerRow.reference },
  }), /CUSTOMER_LINK_INVALID/);
  const customerProjectEditRow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0];
  await call(ehwLead, 'update_record', {
    record_id: linkedCustomerRecord.id,
    expected_updated_at: customerProjectEditRow.updated_at.toISOString(),
    fields: { ...canonicalCustomerAfterEdit, projectId: p06Project.id, project_id: p06Project.id, linkedProjectId: p06Project.id, projectCode: p06Project.reference, project_code: p06Project.reference, projectReference: p06Project.reference, project: p06Project.reference },
  });
  const canonicalProjectFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0].fields;
  assert.equal(canonicalProjectFields.projectId, p06Project.id, 'project ID alias resolves to the canonical Project');
  assert.equal(canonicalProjectFields.project_id, p06Project.id, 'snake-case project ID alias matches the canonical Project');
  assert.equal(canonicalProjectFields.projectCode, p06Project.reference, 'project reference is refreshed from the master');
  assert.equal(canonicalProjectFields.projectName, p06Project.title, 'project name is refreshed from the master');
  const invalidProjectEditRow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0];
  await assert.rejects(call(ehwLead, 'update_record', {
    record_id: linkedCustomerRecord.id,
    expected_updated_at: invalidProjectEditRow.updated_at.toISOString(),
    fields: { ...canonicalProjectFields, projectId: uuid(998) },
  }), /PROJECT_LINK_INVALID/);
  const preservedProjectFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0].fields;
  assert.equal(preservedProjectFields.projectId, p06Project.id, 'invalid project edits leave the prior link unchanged');
  const clearProjectEditRow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0];
  await call(ehwLead, 'update_record', {
    record_id: linkedCustomerRecord.id,
    expected_updated_at: clearProjectEditRow.updated_at.toISOString(),
    fields: { ...preservedProjectFields, projectId: '', project_id: '', linkedProjectId: '', projectCode: '', project_code: '', projectReference: '', project: '', projectName: '', project_name: '' },
  });
  const clearedProjectFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0].fields;
  assert.equal(Object.hasOwn(clearedProjectFields, 'projectId'), false, 'clearing Project removes every canonical ID alias');
  assert.equal(Object.hasOwn(clearedProjectFields, 'projectCode'), false, 'clearing Project removes stale reference labels');
  const linkedCustomerEditedRow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0];
  await call(ehwLead, 'update_record', {
    record_id: linkedCustomerRecord.id,
    expected_updated_at: linkedCustomerEditedRow.updated_at.toISOString(),
    fields: { ...canonicalRelinkedCustomerFields, customerId: '', customer_id: '', customerCode: '', customer_code: '', customer: '', customerName: '', customer_name: '' },
  });
  const clearedCustomerFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[linkedCustomerRecord.id])).rows[0].fields;
  assert.equal(Object.hasOwn(clearedCustomerFields, 'customerCode'), false, 'clearing a customer link also removes stale canonical label metadata');
  assert.equal(Object.hasOwn(clearedCustomerFields, 'customer'), false, 'clearing a customer link cannot leave an unlinked display label');
  const linkedPartAndProductRecord = await call(ehwLead, 'create_record', {
    record_type: 'Hardware customer input',
    reference: 'HLPL-JIG-EHW-MASTER-LINKS-01',
    title: 'TEST canonical part and product links',
    project_id: p06Project.id,
    fields: { revision: '01', partId: partMaster.id, part: 'Forged part', mpn: 'FORGED-MPN', productId: productMaster.id, product: 'Forged product' },
  });
  const canonicalPartAndProductFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[linkedPartAndProductRecord.id])).rows[0].fields;
  assert.equal(canonicalPartAndProductFields.partId, partMaster.id);
  assert.equal(canonicalPartAndProductFields.part_id, partMaster.id);
  assert.equal(canonicalPartAndProductFields.part, partMaster.id);
  assert.equal(canonicalPartAndProductFields.mpn, 'TEST-MPN-DIR-01', 'part MPN is always read from canonical Part master');
  assert.equal(canonicalPartAndProductFields.productId, productMaster.id);
  assert.equal(canonicalPartAndProductFields.product, productMaster.id);
  assert.equal(canonicalPartAndProductFields.productCode, 'HLPL-PROD-DIRECTORY-01');
  const linkedPartProductRow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedPartAndProductRecord.id])).rows[0];
  await assert.rejects(call(ehwLead, 'update_record', {
    record_id: linkedPartAndProductRecord.id,
    expected_updated_at: linkedPartProductRow.updated_at.toISOString(),
    fields: { ...canonicalPartAndProductFields, partId: uuid(996) },
  }), /PART_LINK_INVALID/);
  const linkedPartProductRetry = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[linkedPartAndProductRecord.id])).rows[0];
  await assert.rejects(call(ehwLead, 'update_record', {
    record_id: linkedPartAndProductRecord.id,
    expected_updated_at: linkedPartProductRetry.updated_at.toISOString(),
    fields: { ...canonicalPartAndProductFields, productId: uuid(997) },
  }), /PRODUCT_LINK_INVALID/);
  await assert.rejects(call(ehwLead, 'create_record', {
    record_type: 'Hardware customer input',
    reference: 'HLPL-JIG-EHW-CUST-02',
    title: 'TEST invalid customer link',
    project_id: p06Project.id,
    fields: { revision: '01', customerId: uuid(999) },
  }), /CUSTOMER_LINK_INVALID/);

  // Idempotency: Replaying sync does NOT duplicate records
  const countBefore = (await db.query('SELECT count(*) as c FROM operational_records WHERE organization_id = $1', [org])).rows[0].c;
  await db.query(
    "UPDATE operational_records SET fields = fields - 'dependsOn' WHERE organization_id = $1 AND reference = 'HLPL-POC-EMF-PRT-01'",
    [org]
  );
  const replayRes = await call(admin, 'sync_canonical_sample_pack', { p_run_id: 'LC2-2026-10-28' });
  assert.equal(replayRes.status, 'already_synced');
  const countAfter = (await db.query('SELECT count(*) as c FROM operational_records WHERE organization_id = $1', [org])).rows[0].c;
  assert.equal(countBefore, countAfter, 'Replay sync must create 0 duplicate records');
  const replayedHandoff = await db.query(
    "SELECT fields->>'dependsOn' AS donor FROM operational_records WHERE organization_id = $1 AND reference = 'HLPL-POC-EMF-PRT-01'",
    [org]
  );
  assert.equal(replayedHandoff.rows[0].donor, 'HLPL-POC-EHW-PRS-01');

  // ==========================================
  // TEST 2: Stage Advance Authorization & Stage Validation
  // ==========================================
  const projectId = p06Project.id;
  const registerDraft = (scope, templateType, request) => asUser(admin, async () => {
    const project = ['internal', 'client'].includes(scope) ? { projectId } : {};
    const payload = { ...project, departmentId: dEhw, title: 'Synthetic scope validation draft', documentType: 'Technical document', scope,
      ...(templateType ? { draftSnapshot: { templateType } } : {}),
    };
    return (await db.query('SELECT public.register_controlled_document($1::jsonb,$2::uuid) result', [payload, uuid(request)])).rows[0].result;
  });
  for (const [scope, template, request] of [
    ['client', 'HSI', 9230], ['common', 'bringup-matrix', 9231], ['department', 'STATION-WIRING', 9232],
    ['client', 'UNIT-EVIDENCE', 9233], ['client', 'TECH-CRS', 9234],
  ]) await assert.rejects(registerDraft(scope, template, request), /DOCUMENT_DRAFT_REQUIRES_INTERNAL_PROJECT/);
  assert.equal((await registerDraft('internal', 'HSI', 9235)).status, 'Draft');
  assert.equal((await registerDraft('client', undefined, 9236)).status, 'Draft');

  // Advancing to an invalid stage code MUST fail
  await assert.rejects(
    call(admin, 'advance_stage', { project_id: projectId, target_stage: 'NOT_A_STAGE' }),
    /INVALID_STAGE_CODE/
  );

  // EHW lead attempting to advance a Sales-owned project / commercial stage MUST fail
  await assert.rejects(
    call(ehwLead, 'advance_stage', { project_id: projectId, target_stage: 'CM_02' }),
    /STAGE_ADVANCE_DENIED/
  );

  // EHW lead attempting to advance to CL_02 (release/closure) MUST fail (only QA/SAL/Admin)
  await assert.rejects(
    call(ehwLead, 'advance_stage', { project_id: projectId, target_stage: 'CL_02' }),
    /STAGE_ADVANCE_DENIED/
  );

  // A sample's current-stage label is not approval evidence.
  await assert.rejects(call(admin,'advance_stage',{project_id:projectId,target_stage:'CL_02'}),/PREREQUISITES_NOT_MET/);

  // ==========================================
  // TEST 3: Custom Task Stage Validation & Lifecycle Safeguards
  // ==========================================
  // Custom task with invalid stage code MUST fail
  await assert.rejects(
    call(ehwLead, 'create_custom_task', {
      project_id: projectId,
      stage_code: 'NOT_A_STAGE',
      title: 'Invalid Stage Task',
    }),
    /INVALID_STAGE_CODE/
  );

  // Valid custom task succeeds
  const customTaskRes = await call(ehwLead, 'create_custom_task', {
    project_id: projectId,
    stage_code: 'HW_05',
    title: 'High-Speed Signal Integrity Simulation',
    priority: 'High',
    order_index: 3,
  });
  const customTaskId = customTaskRes.id;
  assert.ok(customTaskId);

  const taskRow = (await db.query('SELECT * FROM tasks WHERE id = $1', [customTaskId])).rows[0];
  assert.equal(taskRow.is_custom, true);
  assert.equal(taskRow.stage_code, 'HW_05');

  // Updating task without expected_updated_at MUST fail
  await assert.rejects(
    call(ehwLead, 'update_task', {
      id: customTaskId,
      title: 'No Version Update',
    }),
    /EXPECTED_UPDATED_AT_REQUIRED/
  );

  // Updating task with stale version MUST fail
  await assert.rejects(
    call(ehwLead, 'update_task', {
      id: customTaskId,
      title: 'Stale update',
      expected_updated_at: new Date(Date.now() - 60000).toISOString(),
    }),
    /STALE_WRITE/
  );

  // Update task with valid version succeeds
  await call(ehwLead, 'update_task', {
    id: customTaskId,
    title: 'High-Speed Signal Integrity Simulation (DDR3 + PCIe)',
    priority: 'Critical',
    expected_updated_at: taskRow.updated_at.toISOString(),
  });
  const updatedRow = (await db.query('SELECT * FROM tasks WHERE id = $1', [customTaskId])).rows[0];
  assert.equal(updatedRow.title, 'High-Speed Signal Integrity Simulation (DDR3 + PCIe)');

  // Cancelling task without expected_updated_at MUST fail
  await assert.rejects(
    call(ehwLead, 'cancel_task', {
      id: customTaskId,
      reason: 'Valid reason here',
    }),
    /EXPECTED_UPDATED_AT_REQUIRED/
  );

  // Cancelling task without substantive reason (< 5 chars) MUST fail
  await assert.rejects(
    call(ehwLead, 'cancel_task', {
      id: customTaskId,
      reason: 'No',
      expected_updated_at: updatedRow.updated_at.toISOString(),
    }),
    /CANCELLATION_REASON_REQUIRED/
  );

  // Cancelling task with valid substantive reason succeeds
  await call(ehwLead, 'cancel_task', {
    id: customTaskId,
    reason: 'Simulation waived per external accredited lab report',
    expected_updated_at: updatedRow.updated_at.toISOString(),
  });
  const cancelledRow = (await db.query('SELECT * FROM tasks WHERE id = $1', [customTaskId])).rows[0];
  assert.equal(cancelledRow.status, 'Cancelled');
  assert.equal(cancelledRow.cancellation_reason, 'Simulation waived per external accredited lab report');
  assert.ok(cancelledRow.cancelled_at);

  // Deleting a non-custom canonical template task MUST fail
  const canonicalTask = (await db.query("SELECT * FROM tasks WHERE organization_id = $1 AND is_custom = false LIMIT 1", [org])).rows[0];
  assert.ok(canonicalTask);
  await assert.rejects(
    call(admin, 'delete_task', {
      id: canonicalTask.id,
      expected_updated_at: canonicalTask.updated_at.toISOString(),
    }),
    /CANNOT_DELETE_CANONICAL_TASK/
  );

  // Safe deletion of unused custom task succeeds
  const unassignedUnused = await call(ehwLead, 'create_custom_task', {
    project_id: projectId,
    stage_code: 'HW_05',
    title: 'Temporary Task to Delete',
  });
  const unassignedRow = (await db.query('SELECT * FROM tasks WHERE id = $1', [unassignedUnused.id])).rows[0];
  await call(ehwLead, 'delete_task', {
    id: unassignedUnused.id,
    expected_updated_at: unassignedRow.updated_at.toISOString(),
  });
  const deletedCheck = await db.query('SELECT * FROM tasks WHERE id = $1', [unassignedUnused.id]);
  assert.equal(deletedCheck.rows.length, 0, 'Unassigned unused custom task deleted cleanly');

  // ==========================================
  // TEST 4: Fail-closed Downstream Master Guards
  // ==========================================
  // Creating PO without supplier MUST fail
  await assert.rejects(
    call(purLead, 'create_record', {
      record_type: 'Purchase order',
      reference: 'HLPL-PUR-PO-FAIL-01',
      title: 'Missing Supplier PO',
      project_id: projectId,
      fields: { revision: '01' },
    }),
    /SUPPLIER_REQUIRED/
  );

  // Updating PO to remove supplier MUST fail
  const validSup = (
    await db.query(
      "INSERT INTO operational_records(organization_id, department_id, area, record_type, reference, title, status, fields, created_by, updated_by) VALUES($1, $2, 'pur', 'Supplier', 'HLPL-SUP-V01', 'Test Verified Supplier', 'approved', '{\"verification_status\":\"Approved\",\"revision\":\"01\"}'::jsonb, $3, $3) RETURNING id",
      [org, dPur, admin]
    )
  ).rows[0].id;
  const hwSupplierDirectory = await asUser(ehwLead, async () =>
    (await db.query('SELECT get_shared_test_workspace() result')).rows[0].result
  );
  assert.deepEqual(
    hwSupplierDirectory.supplierOptions.find(option => option.id === validSup),
    { id: validSup, reference: 'HLPL-SUP-V01', title: 'Test Verified Supplier', status: 'approved' },
    'cross-department supplier picker receives only canonical supplier option fields',
  );
  assert.equal(hwSupplierDirectory.records.some(record => record.id === validSup), false,
    'supplier directory does not broaden full supplier-record visibility');

  const legacySupplierIdOnly = (await db.query(
    "INSERT INTO operational_records(organization_id,department_id,area,record_type,reference,title,status,fields,created_by,updated_by) VALUES($1,$2,'pur','Purchase order','HLPL-PUR-PO-LEGACY-SUPPLIER-01','Legacy supplier UUID alias','draft',jsonb_build_object('supplier',$3::text,'revision','01'),$4,$4) RETURNING id",
    [org,dPur,validSup,admin],
  )).rows[0].id;
  await db.exec(fs.readFileSync(path.join(root,'supabase/migrations/20261112204347_backfill_canonical_supplier_id_aliases.sql'),'utf8'));
  const repairedSupplierAliases=(await db.query('SELECT fields FROM operational_records WHERE id=$1',[legacySupplierIdOnly])).rows[0].fields;
  assert.equal(repairedSupplierAliases.supplierId,validSup,'an exact supplier UUID stored in the legacy field is promoted to the canonical alias');
  assert.equal(repairedSupplierAliases.supplier_id,validSup,'the legacy-compatible supplier alias is also set');

  const validPO = (
    await call(purLead, 'create_record', {
      record_type: 'Purchase order',
      reference: 'HLPL-PUR-PO-OK-01',
      title: 'Valid Supplier PO',
      project_id: projectId,
      fields: { revision: '01', supplier_id: validSup, supplierId: validSup, supplier: 'Stale supplier label' },
    })
  ).id;
  assert.ok(validPO);
  const canonicalSupplierFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[validPO])).rows[0].fields;
  assert.equal(canonicalSupplierFields.supplier, 'Test Verified Supplier', 'server snapshots the canonical supplier title');
  assert.equal(canonicalSupplierFields.supplier_id, validSup, 'server stores the canonical supplier ID in legacy-compatible aliases');
  const validPORow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[validPO])).rows[0];
  await call(purLead, 'update_record', {
    record_id: validPO,
    expected_updated_at: validPORow.updated_at.toISOString(),
    fields: { ...canonicalSupplierFields, supplier: 'Edited stale supplier label' },
  });
  const canonicalSupplierAfterEdit = (await db.query('SELECT fields FROM operational_records WHERE id=$1',[validPO])).rows[0].fields;
  assert.equal(canonicalSupplierAfterEdit.supplier, 'Test Verified Supplier', 'same-ID edits retain the canonical supplier title');
  const editedPORow = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[validPO])).rows[0];
  await assert.rejects(call(purLead, 'update_record', {
    record_id: validPO,
    expected_updated_at: editedPORow.updated_at.toISOString(),
    fields: { ...canonicalSupplierAfterEdit, supplierId: uuid(998) },
  }), /SUPPLIER_LINK_INVALID/);

  const poRow = (await db.query('SELECT * FROM operational_records WHERE id = $1', [validPO])).rows[0];
  await assert.rejects(
    call(purLead, 'update_record', {
      record_id: validPO,
      expected_updated_at: poRow.updated_at.toISOString(),
      fields: { revision: '02' }, // Missing supplier
    }),
    /SUPPLIER_REQUIRED/
  );

  // ==========================================
  // TEST 5: Four Blocker Verifications
  // ==========================================
  // Blocker 3: Stage catalogue mismatch
  // Verify 89 canonical stages in table
  const countRes = await db.query('SELECT count(*) as count FROM public.canonical_stage_templates');
  assert.equal(Number(countRes.rows[0].count), 89, 'Exact 89 canonical stage templates in public.canonical_stage_templates');
  const phaseRegistry = await db.query("SELECT count(*)::int total, count(*) FILTER (WHERE phase_code ~ '^TG_[0-9]$')::int mapped, array_agg(DISTINCT phase_code ORDER BY phase_code) phases FROM public.canonical_stage_templates");
  assert.equal(phaseRegistry.rows[0].mapped, phaseRegistry.rows[0].total, 'Every canonical stage is assigned to one fixed TG phase');
  assert.deepEqual(phaseRegistry.rows[0].phases, Array.from({length:10}, (_, index) => `TG_${index}`), 'Canonical catalogue exposes only TG-0 through TG-9 phase codes');

  // is_valid_canonical_stage recognizes valid codes FW_13, SW_11, C01..C15
  for (const validCode of ['FW_13', 'SW_11', 'C01', 'C02', 'C15']) {
    const res = await db.query('SELECT public.is_valid_canonical_stage($1) as valid', [validCode]);
    assert.equal(res.rows[0].valid, true, `Stage ${validCode} must be valid canonical stage`);
  }

  // is_valid_canonical_stage rejects non-canonical codes MECH_01..14, CL_04, Stage 1..9
  for (const invalidCode of ['MECH_01', 'MECH_14', 'CL_04', 'Stage 1', 'Stage 9', 'NOT_A_STAGE']) {
    const res = await db.query('SELECT public.is_valid_canonical_stage($1) as valid', [invalidCode]);
    assert.equal(res.rows[0].valid, false, `Stage ${invalidCode} must be rejected as non-canonical`);
  }

  // Attempting to advance to non-canonical stage MUST fail with INVALID_STAGE_CODE
  await assert.rejects(
    call(admin, 'advance_stage', { project_id: projectId, target_stage: 'MECH_01' }),
    /INVALID_STAGE_CODE/
  );
  await assert.rejects(
    call(admin, 'advance_stage', { project_id: projectId, target_stage: 'CL_04' }),
    /INVALID_STAGE_CODE/
  );

  // Blocker 1 & 4: Prerequisites bypassed and progressive task generation
  // Create a fresh project (starts at CM_01)
  const freshProject = await createReviewedProject({
    reference: 'HLPL-FRESH-PREREQ-01',
    title: 'Fresh Project for Prerequisite and Task Generation Test',
    track: 'hardware_firmware_software',
  });
  const freshProjectId = freshProject.id;
  assert.ok(freshProjectId);

  // Verify that fresh project has progressive tasks for CM_01 generated
  const freshTasks = (
    await db.query('SELECT * FROM tasks WHERE record_id = $1 AND stage_code = $2 ORDER BY order_index', [
      freshProjectId,
      'CM_01',
    ])
  ).rows;
  assert.equal(freshTasks.length, 2, 'Fresh project automatically generates 2 default tasks for CM_01');
  assert.equal(freshTasks[0].order_index, 1);
  assert.equal(freshTasks[1].order_index, 2);
  assert.equal(freshTasks[0].status, 'Open');

  // Blocker 1: Fresh project jumping directly to CL_03 closure MUST fail
  await assert.rejects(
    call(admin, 'advance_stage', { project_id: freshProjectId, target_stage: 'CL_03' }),
    /PREREQUISITES_NOT_MET/
  );

  // Fresh project jumping to HW_32 or CM_03 MUST also fail
  await assert.rejects(
    call(admin, 'advance_stage', { project_id: freshProjectId, target_stage: 'HW_32' }),
    /PREREQUISITES_NOT_MET/
  );
  await assert.rejects(
    call(admin, 'advance_stage', { project_id: freshProjectId, target_stage: 'CM_03' }),
    /PREREQUISITES_NOT_MET/
  );

  // Completion requires finished tasks and a separate authorized decision.
  await assert.rejects(call(salLead,'advance_stage',{project_id:freshProjectId,target_stage:'CM_02'}),/PREREQUISITES_NOT_MET/);
  for (const task of freshTasks) {
    await call(salLead,'update_task',{id:task.id,status:'Complete',expected_updated_at:task.updated_at.toISOString()});
  }
  const review=await call(salLead,'request_stage_completion',{project_id:freshProjectId,stage_code:'CM_01',expected_updated_at:(await db.query('SELECT updated_at FROM operational_records WHERE id=$1',[freshProjectId])).rows[0].updated_at.toISOString()});
  const reviewApproval=(await db.query('SELECT * FROM approvals WHERE record_id=$1',[review.id])).rows[0];
  await call(admin,'decide_approval',{id:reviewApproval.id,outcome:'approved',expected_updated_at:reviewApproval.updated_at.toISOString()});

  // Advancing fresh project from CM_01 to eligible next stage CM_02 succeeds
  await call(salLead, 'advance_stage', {
    project_id: freshProjectId,
    target_stage: 'CM_02',
    notes: 'Completed CM_01 input capture, proceeding to feasibility review',
  });

  // Verify that project stage is updated and completedStages contains CM_01
  const updatedFreshPrj = (await db.query('SELECT * FROM operational_records WHERE id = $1', [freshProjectId])).rows[0];
  assert.equal(updatedFreshPrj.stage, 'CM_02');
  assert.deepEqual(updatedFreshPrj.fields.completedStages, ['CM_01']);

  // Blocker 4: Advancing project automatically creates progressive tasks for CM_02 in public.tasks
  const cm02Tasks = (
    await db.query('SELECT * FROM tasks WHERE record_id = $1 AND stage_code = $2 ORDER BY order_index', [
      freshProjectId,
      'CM_02',
    ])
  ).rows;
  assert.equal(cm02Tasks.length, 2, 'Advancing to CM_02 automatically generates 2 default tasks for CM_02');
  assert.equal(cm02Tasks[0].title, 'Collect relevant departmental feasibility remarks and risks');
  assert.equal(cm02Tasks[1].title, 'Record accepted scope or reasoned decline without creating a dummy project');
  assert.equal(cm02Tasks[0].status, 'Open');

  // Blocker 2: Track restrictions server-side
  // Create a software_only project
  const swProject = await createReviewedProject({
    reference: 'HLPL-SW-ONLY-01',
    title: 'Software Only Dedicated Project',
    track: 'software_only',
  });
  const swProjectId = swProject.id;

  // EHW lead moving software_only project to HW_37 MUST fail
  await assert.rejects(
    call(ehwLead, 'advance_stage', { project_id: swProjectId, target_stage: 'HW_37' }),
    /STAGE_ADVANCE_DENIED|STAGE_NOT_APPLICABLE_TO_TRACK/
  );

  // Admin moving software_only project to HW_37 MUST fail with STAGE_NOT_APPLICABLE_TO_TRACK
  await assert.rejects(
    call(admin, 'advance_stage', { project_id: swProjectId, target_stage: 'HW_37' }),
    /STAGE_NOT_APPLICABLE_TO_TRACK/
  );

  // Creating custom task for HW_37 on software_only project MUST fail with STAGE_NOT_APPLICABLE_TO_TRACK
  await assert.rejects(
    call(admin, 'create_custom_task', {
      project_id: swProjectId,
      department_id: dEhw,
      stage_code: 'HW_37',
      title: 'Invalid Hardware Task on Software Project',
    }),
    /STAGE_NOT_APPLICABLE_TO_TRACK/
  );

  // Advancing declined project MUST fail with STAGE_GATE_BLOCKED
  const declinedProject = await createReviewedProject({
    reference: 'HLPL-DECL-PRJ-01',
    title: 'Declined Customer Project',
    track: 'hardware_firmware',
  });
  await db.query("UPDATE operational_records SET fields = fields || '{\"declined\": true}'::jsonb WHERE id = $1", [declinedProject.id]);
  await assert.rejects(
    call(salLead, 'advance_stage', { project_id: declinedProject.id, target_stage: 'CM_02' }),
    /STAGE_GATE_BLOCKED/
  );

  // Track decision is available only after every requested feasibility reviewer approves.
  const feasibilityOpportunity = await call(salLead, 'create_record', {
    record_type: 'Opportunity',
    reference: 'HLPL-TEST-OPP-TRACK-01',
    title: 'Fictional tracker scope under feasibility',
    fields: { revision: '01', requiredDepartments: 'EHW,PUR', feasibilityDispatchedAt: new Date().toISOString(), customerId: customerMaster.id },
  });
  const ehwReviewId = (await call(salLead, 'request_approval', {
    record_id: feasibilityOpportunity.id,
    reviewer_department_id: dEhw,
  })).id;
  const purReviewId = (await call(salLead, 'request_approval', {
    record_id: feasibilityOpportunity.id,
    reviewer_department_id: dPur,
  })).id;
  async function decideTrack(user, track, requestId = crypto.randomUUID(), expectedUpdatedAt = undefined) {
    const current = expectedUpdatedAt ? new Date(expectedUpdatedAt) : (await db.query('SELECT updated_at FROM operational_records WHERE id=$1', [feasibilityOpportunity.id])).rows[0].updated_at;
    return asUser(user, async () => {
      const result = await db.query('SELECT decide_shared_test_track_after_feasibility($1::jsonb,$2) AS result', [
        JSON.stringify({ opportunityId: feasibilityOpportunity.id, expectedUpdatedAt: current.toISOString(), track }), requestId,
      ]);
      return result.rows[0].result;
    });
  }
  await assert.rejects(decideTrack(salLead, 'hardware_firmware'), /FEASIBILITY_REVIEWS_INCOMPLETE/);
  const ehwApproval = (await db.query('SELECT updated_at FROM approvals WHERE id=$1', [ehwReviewId])).rows[0];
  await call(ehwLead, 'decide_approval', { id: ehwReviewId, expected_updated_at: ehwApproval.updated_at.toISOString(), outcome: 'approved' });
  await assert.rejects(decideTrack(salLead, 'hardware_firmware'), /FEASIBILITY_REVIEWS_INCOMPLETE/);
  const purApproval = (await db.query('SELECT updated_at FROM approvals WHERE id=$1', [purReviewId])).rows[0];
  await call(purLead, 'decide_approval', { id: purReviewId, expected_updated_at: purApproval.updated_at.toISOString(), outcome: 'approved' });
  await assert.rejects(decideTrack(ehwLead, 'hardware_firmware'), /SALES_TRACK_DECISION_DENIED/);
  const trackDecisionRequestId = crypto.randomUUID();
  const trackDecisionExpectedAt = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1', [feasibilityOpportunity.id])).rows[0].updated_at.toISOString();
  const decidedTrack = await decideTrack(salLead, 'hardware_firmware', trackDecisionRequestId);
  assert.equal(decidedTrack.id, feasibilityOpportunity.id);
  assert.equal(decidedTrack.track, 'hardware_firmware');
  const storedTrack = (await db.query('SELECT fields FROM operational_records WHERE id=$1', [feasibilityOpportunity.id])).rows[0].fields;
  assert.equal(storedTrack.projectTrack, 'hardware_firmware');
  assert.match(storedTrack.trackDecisionBasis, /completed internal feasibility reviews/);
  assert.deepEqual(await decideTrack(salLead, 'hardware_firmware', trackDecisionRequestId, trackDecisionExpectedAt), decidedTrack, 'Track decision retry is idempotent');
  await assert.rejects(decideTrack(salLead, 'hardware_only'), /SALES_TRACK_ALREADY_DECIDED/);
  const opportunityAfterDecision = (await db.query('SELECT updated_at FROM operational_records WHERE id=$1', [feasibilityOpportunity.id])).rows[0];
  const projectFromOpportunity = await asUser(salLead, async () => {
    const result = await db.query('SELECT public.start_project_from_feasibility($1::jsonb,$2) AS result', [
      JSON.stringify({ opportunityId: feasibilityOpportunity.id, expectedUpdatedAt: opportunityAfterDecision.updated_at.toISOString(), reference: 'HLPL-TEST-PRJ-TRACK-01', title: 'Fictional tracker feasibility project' }),
      crypto.randomUUID(),
    ]);
    return result.rows[0].result;
  });
  assert.ok(projectFromOpportunity.id, 'approved feasibility creates a project from the opportunity');
  const projectFromOpportunityFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1', [projectFromOpportunity.id])).rows[0].fields;
  assert.equal(projectFromOpportunityFields.customerId, customerMaster.id, 'project retains the canonical customer ID from its opportunity');
  assert.equal(projectFromOpportunityFields.customer, 'Fictional TEST Customer', 'project displays the server-resolved canonical customer name');
  assert.equal(projectFromOpportunityFields.customerCode, 'HLPL-CUST-TEST-01', 'project retains the canonical customer reference');
  const linkedOpportunityFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1', [feasibilityOpportunity.id])).rows[0].fields;
  assert.equal(linkedOpportunityFields.projectRecordId, projectFromOpportunity.id, 'opportunity links back to the created project ID');

  // Reuse only the explicitly fictional identity shared by one exact Opportunity/Project pair.
  await db.query(
    "UPDATE operational_records SET reference=$2::text WHERE id=$1",
    [feasibilityOpportunity.id, 'HLPL-GEN-SAL-ENQ-19B263D68FB14FE38955B28519B6BBDF-01'],
  );
  await db.query(
    "UPDATE operational_records SET fields = (fields - 'customerId' - 'customer_id' - 'customer_code') || jsonb_build_object('customer', $2::text, 'customerCode', 'TESTORION') WHERE id IN ($1, $3)",
    [feasibilityOpportunity.id, 'Orion Controls Private Limited (fictional)', projectFromOpportunity.id],
  );
  await db.exec(fs.readFileSync(path.join(root, 'supabase/migrations/20261112205712_register_test_orion_customer_link.sql'), 'utf8'));
  const testOrionCustomer = (await db.query("SELECT id,reference,title,status FROM operational_records WHERE organization_id=$1 AND record_type='Customer' AND reference='HLPL-CUS-TESTORION'", [org])).rows[0];
  assert.ok(testOrionCustomer, 'the exact fictional TEST customer receives one canonical master record');
  assert.equal(testOrionCustomer.title, 'Orion Controls Private Limited (fictional)');
  assert.equal(testOrionCustomer.status, 'draft', 'the new customer stays a Draft');
  const linkedOpportunityCustomer = (await db.query('SELECT fields FROM operational_records WHERE id=$1', [feasibilityOpportunity.id])).rows[0].fields;
  const linkedProjectCustomer = (await db.query('SELECT fields FROM operational_records WHERE id=$1', [projectFromOpportunity.id])).rows[0].fields;
  for (const fields of [linkedOpportunityCustomer, linkedProjectCustomer]) {
    assert.equal(fields.customerId, testOrionCustomer.id, 'canonical customer ID is stored on each exact linked record');
    assert.equal(fields.customer_id, testOrionCustomer.id, 'legacy-compatible customer ID alias is kept in sync');
    assert.equal(fields.customer, testOrionCustomer.title, 'display name comes from the canonical customer master');
    assert.equal(fields.customerCode, testOrionCustomer.reference, 'customer code comes from the canonical master reference');
  }
  await db.exec(fs.readFileSync(path.join(root, 'supabase/migrations/20261112205712_register_test_orion_customer_link.sql'), 'utf8'));
  assert.equal((await db.query("SELECT count(*)::int AS count FROM operational_records WHERE organization_id=$1 AND record_type='Customer' AND reference='HLPL-CUS-TESTORION'", [org])).rows[0].count, 1, 'replaying the repair does not create a duplicate customer');

  // Exact legacy project references become canonical IDs without changing the business reference.
  await db.query(
    "UPDATE operational_records SET fields = (fields - 'project_id') || jsonb_build_object('projectId', $2::text, 'projectCode', $3::text) WHERE id = $1",
    [feasibilityOpportunity.id, 'HLPL-TEST-PRJ-TRACK-01', 'HLPL-TEST-PRJ-TRACK-01'],
  );
  await db.exec(fs.readFileSync(path.join(root, 'supabase/migrations/20261112204537_backfill_exact_project_reference_ids.sql'), 'utf8'));
  const repairedProjectFields = (await db.query('SELECT fields FROM operational_records WHERE id=$1', [feasibilityOpportunity.id])).rows[0].fields;
  assert.equal(repairedProjectFields.projectId, projectFromOpportunity.id, 'an exact unique project reference is promoted to its canonical UUID');
  assert.equal(repairedProjectFields.project_id, projectFromOpportunity.id, 'the compatibility project ID alias is also set');
  assert.equal(repairedProjectFields.projectCode, 'HLPL-TEST-PRJ-TRACK-01', 'the business reference remains unchanged');

  // ==========================================
  // TEST 4: Admin-only shared sample reset
  // ==========================================
  async function resetPack(user, runId = 'LC2-2026-10-28', requestId = crypto.randomUUID()) {
    return asUser(user, async () => {
      const res = await db.query('SELECT reset_shared_test_sample_pack($1,$2) AS result', [runId, requestId]);
      return res.rows[0].result;
    });
  }

  await assert.rejects(resetPack(viewer), /SAMPLE_RESET_ADMIN_REQUIRED/);
  await assert.rejects(resetPack(ehwLead), /SAMPLE_RESET_ADMIN_REQUIRED/);
  await assert.rejects(resetPack(employee), /SAMPLE_RESET_ADMIN_REQUIRED/);
  await assert.rejects(resetPack(admin, 'another-run'), /FIXTURE_RUN_NOT_SUPPORTED/);

  const unrelated = await createReviewedProject({
    reference: 'HLPL-TEST-KEEP-01',
    title: 'Unrelated TEST workspace project',
    track: 'hardware_only',
  });
  const uploadedDoc = (await call(admin, 'create_document', {
    record_id: p06Project.id,
    title: 'Uploaded customer test drawing',
    document_type: 'Drawing',
    reference_url: 'private',
    visibility: 'internal',
  })).id;
  const uploadedFileId = uuid(910);
  await db.query(
    `INSERT INTO controlled_document_files(id,organization_id,department_id,document_id,revision,storage_path,original_name,content_type,size_bytes,checksum,uploaded_by)
     VALUES($1,$2,$3,$4,'01','TEST/kept-sample-artifact.pdf','kept-sample-artifact.pdf','application/pdf',12,'fictional-test-checksum',$5)`,
    [uploadedFileId, org, dEhw, uploadedDoc, admin]
  );
  await db.query(
    "INSERT INTO storage.objects(bucket_id,name) VALUES('controlled-documents','TEST/kept-sample-artifact.pdf')"
  );
  // Use the actual requirements and Vault contracts before testing downstream cleanup.
  for (const migration of [
    '20261025111644_project_input_feasibility_sheet',
    '20261111162044_shared_document_draft_snapshots',
    '20261202100000_validate_document_requirement_baseline',
    '20261211121000_expand_locked_hardware_draft_snapshot',
    '20261211122000_allow_large_hardware_draft_registration',
    '20261211123000_expand_locked_lifecycle_intake_snapshots',
    '20261211124000_require_internal_hardware_draft_scope',
  ]) await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',migration+'.sql'),'utf8'));
  await db.exec(`
    CREATE TABLE decision_entries(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid,project_id uuid);
    CREATE TABLE customer_change_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid,project_record_id uuid);
    CREATE TABLE customer_change_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid);
    CREATE TABLE customer_change_impacts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid);
  `);
  const inputSheetId = uuid(912);
  const changeRequestId = uuid(913);
  await db.query(`INSERT INTO project_input_sheets(id,organization_id,source_record_id,project_record_id,scope,input_owner_id,revision,version,status)
    VALUES($1,$2,$3,$3,'Internal',$4,1,5,'Approved')`, [inputSheetId, org, p06Project.id, mids[admin]]);
  await db.query("INSERT INTO project_input_events(sheet_id,actor_id,action,revision,details) VALUES($1,$2,'approved',1,'{}')", [inputSheetId,mids[admin]]);
  const baseline={sheetId:inputSheetId,sourceRecordId:p06Project.id,projectRecordId:p06Project.id,revision:1,version:5,scope:'Internal'};
  const sections=[{title:'Interface baseline',rows:Array.from({length:105},(_,i)=>[`Synthetic status ${i}`,'x'.repeat(180),'Fixture'])}];
  const snapshot={templateType:'HSI',templateVersion:'acceptance-test',sourceReference:p06Project.id,projectRecordId:p06Project.id,sourceRecordId:null,
    releaseStatus:'Unissued',requirementBaseline:baseline,sections};
  assert.ok(Buffer.byteLength(JSON.stringify(snapshot))>16384,'Exercises both snapshot byte limits');
  const saveLockedDraft=(scope,draftSnapshot,request)=>asUser(admin,async()=>
    (await db.query('SELECT public.register_controlled_document($1::jsonb,$2::uuid) result',[
      {projectId:p06Project.id,departmentId:dEhw,title:'Synthetic locked hardware acceptance',documentType:'Technical document',scope,draftSnapshot},uuid(request),
    ])).rows[0].result);
  await assert.rejects(saveLockedDraft('client',snapshot,9240),/DOCUMENT_DRAFT_REQUIRES_INTERNAL_PROJECT/);
  await assert.rejects(saveLockedDraft('internal',{...snapshot,requirementBaseline:{...baseline,version:4}},9241),/DOCUMENT_REQUIREMENTS_BASELINE_NOT_LOCKED/);
  await assert.rejects(saveLockedDraft('internal',{...snapshot,releaseStatus:'Issued'},9242),/DOCUMENT_DRAFT_SNAPSHOT_INVALID/);
  const savedLocked=await saveLockedDraft('internal',snapshot,9243);
  const lockedRead=(await db.query('SELECT metadata FROM documents WHERE id=$1',[savedLocked.id])).rows[0].metadata;
  assert.equal(lockedRead.scope,'internal');
  assert.deepEqual(lockedRead.draftSnapshot,snapshot);
  assert.deepEqual(await saveLockedDraft('internal',snapshot,9243),savedLocked,'Registration remains idempotent');
  await db.query('INSERT INTO decision_entries(organization_id,project_id) VALUES($1,$2)', [org, p06Project.id]);
  await db.query('INSERT INTO customer_change_requests(id,organization_id,project_record_id) VALUES($1,$2,$3)', [changeRequestId, org, p06Project.id]);
  await db.query('INSERT INTO customer_change_events(request_id) VALUES($1)', [changeRequestId]);
  await db.query('INSERT INTO customer_change_impacts(request_id) VALUES($1)', [changeRequestId]);

  // A stale, explicitly manifested legacy fixture is retired by the same
  // authenticated reset. A linked user-created record and uploaded bytes survive.
  const legacyProjectId = uuid(920);
  const legacyRecordId = uuid(921);
  const legacyDocumentId = uuid(922);
  const legacyDraftDocumentId = uuid(923);
  const legacyTaskId = uuid(924);
  const linkedUserRecordId = uuid(925);
  const legacyFileId = uuid(926);
  const legacyRunId = 'TEST-LIFECYCLE-20261025-001';
  await db.query(
    `INSERT INTO operational_records(id,organization_id,department_id,area,record_type,reference,title,status,stage,fields,is_demo,created_by,updated_by)
     VALUES($1,$2,$3,'project','Project','TEST-OLD-01','Old TEST project · Stage 5','in_review','Stage 5',$4::jsonb,true,$5,$5),
           ($6,$2,$3,'ehw','Schematic','TEST-OLD-01-SCH','Old schematic · Stage 4','draft','Stage 4',$7::jsonb,true,$5,$5),
           ($8,$2,$3,'ehw','Schematic','TEST-OLD-01-USER','User linked draft · Stage 4','draft','Stage 4',$9::jsonb,false,$5,$5)`,
    [legacyProjectId, org, dEhw, JSON.stringify({ stage: 'Stage 5' }), admin,
      legacyRecordId, JSON.stringify({ projectId: legacyProjectId, stage: 'Stage 4' }),
      linkedUserRecordId, JSON.stringify({ projectId: legacyProjectId, stage: 'Stage 4' })]
  );
  await db.query(
    'INSERT INTO record_links(organization_id,source_record_id,target_record_id,relationship,created_by) VALUES($1,$2,$3,\'deliverable\',$4)',
    [org, legacyProjectId, linkedUserRecordId, admin]
  );
  await db.query(
    `INSERT INTO documents(id,organization_id,record_id,title,document_type,reference_url,visibility,created_by)
     VALUES($1,$2,$3,'Legacy uploaded drawing','Drawing','private','internal',$4),
           ($5,$2,$3,'Legacy empty draft','Drawing','private','internal',$4)`,
    [legacyDocumentId, org, legacyRecordId, admin, legacyDraftDocumentId]
  );
  await db.query(
    'INSERT INTO controlled_document_files(id,organization_id,department_id,document_id,revision,storage_path,original_name,content_type,size_bytes,checksum,uploaded_by) VALUES($1,$2,$3,$4,\'01\',\'TEST/legacy-original.pdf\',\'legacy-original.pdf\',\'application/pdf\',10,\'legacy-fictional-checksum\',$5)',
    [legacyFileId, org, dEhw, legacyDocumentId, admin]
  );
  await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('controlled-documents','TEST/legacy-original.pdf')");
  await db.query(
    `INSERT INTO tasks(id,organization_id,department_id,record_id,title,status,priority,created_by,template_task_key)
     VALUES($1,$2,$3,$4,'Legacy fixture task','Open','Normal',$5,$6)`,
    [legacyTaskId, org, dEhw, legacyProjectId, admin, `${legacyRunId}:HW_01:T01`]
  );
  await db.query(
    `INSERT INTO scenario_fixture_manifests(organization_id,run_id,scenario_id,fixture_key,entity_type,record_type,canonical_id,reference,stage)
     VALUES($1,$2,'legacy-test','legacy-project','project','Project',$3,'TEST-OLD-01','Stage 5'),
           ($1,$2,'legacy-test','legacy-record','record','Schematic',$4,'TEST-OLD-01-SCH','Stage 4'),
           ($1,$2,'legacy-test','legacy-file','document','Drawing',$5,'DOC-OLD-01','Stage 4'),
           ($1,$2,'legacy-test','legacy-empty-doc','document','Drawing',$6,'DOC-OLD-02','Stage 4'),
           ($1,$2,'legacy-test','legacy-task','task','Task',$7,'OLD-TASK-01',NULL)`,
    [org, legacyRunId, legacyProjectId, legacyRecordId, legacyDocumentId, legacyDraftDocumentId, legacyTaskId]
  );

  const firstReset = await resetPack(admin, 'LC2-2026-10-28', uuid(911));
  assert.equal(firstReset.status, 'reset_and_restored');
  assert.equal(firstReset.fictional_test_data, true);
  assert.equal(firstReset.binary_files_preserved, true);
  assert.equal(firstReset.legacy_fixture.status, 'legacy_fixture_retired');
  assert.equal(firstReset.legacy_fixture.retired_record_count, 2);
  assert.equal((await db.query('SELECT count(*)::int AS count FROM operational_records WHERE id=ANY($1::uuid[])',
    [[legacyProjectId, legacyRecordId]])).rows[0].count, 0, 'Only manifested legacy sample records are retired');
  assert.equal((await db.query('SELECT count(*)::int AS count FROM operational_records WHERE id=$1',
    [linkedUserRecordId])).rows[0].count, 1, 'An unmanifested user-created record linked to a sample remains');
  assert.equal((await db.query('SELECT count(*)::int AS count FROM documents WHERE id=$1',
    [legacyDocumentId])).rows[0].count, 1, 'Document metadata with an uploaded original remains');
  assert.equal((await db.query('SELECT record_id FROM documents WHERE id=$1',
    [legacyDocumentId])).rows[0].record_id, null, 'Preserved legacy original is detached from retired sample records');
  assert.equal((await db.query('SELECT count(*)::int AS count FROM documents WHERE id=$1',
    [legacyDraftDocumentId])).rows[0].count, 0, 'Empty fixture-only document metadata is retired');
  assert.equal((await db.query('SELECT count(*)::int AS count FROM controlled_document_files WHERE id=$1',
    [legacyFileId])).rows[0].count, 1, 'Legacy uploaded original metadata survives');
  assert.equal((await db.query("SELECT count(*)::int AS count FROM storage.objects WHERE name='TEST/legacy-original.pdf'"))
    .rows[0].count, 1, 'Legacy uploaded original bytes remain untouched');
  assert.equal((await db.query('SELECT count(*)::int AS count FROM tasks WHERE id=$1', [legacyTaskId])).rows[0].count, 0);
  assert.equal((await db.query('SELECT count(*)::int AS count FROM scenario_fixture_manifests WHERE organization_id=$1 AND run_id=$2',
    [org, legacyRunId])).rows[0].count, 0, 'The stale legacy manifest is retired');
  const restoredProject = (await db.query(
    "SELECT * FROM operational_records WHERE organization_id=$1 AND record_type='Project' AND reference='PRJ-PROD-001'",
    [org]
  )).rows[0];
  assert.ok(restoredProject);
  assert.equal(restoredProject.status, 'open');
  assert.match(restoredProject.fields.customer, /fictional TEST customer/);
  assert.equal(restoredProject.fields.acceptedUnits, undefined);
  assert.match(restoredProject.fields.sampleDataNotice, /no customer acceptance or release recorded/);
  assert.match(restoredProject.title, /pilot/i);
  assert.equal((await db.query(
    "SELECT count(*)::int AS count FROM operational_records WHERE organization_id=$1 AND reference='HLPL-TEST-KEEP-01'",
    [org]
  )).rows[0].count, 1, 'Reset must preserve unrelated TEST projects');
  assert.equal((await db.query(
    'SELECT count(*)::int AS count FROM controlled_document_files WHERE id=$1', [uploadedFileId]
  )).rows[0].count, 1, 'Uploaded binary file metadata must survive reset');
  assert.equal((await db.query('SELECT record_id FROM documents WHERE id=$1', [uploadedDoc])).rows[0].record_id, null,
    'Preserved uploaded evidence must be detached from the deleted sample project');
  assert.equal((await db.query(
    "SELECT count(*)::int AS count FROM storage.objects WHERE name='TEST/kept-sample-artifact.pdf'"
  )).rows[0].count, 1, 'Uploaded binary storage object must remain untouched');
  for (const table of ['project_input_sheets','project_input_events','decision_entries','customer_change_requests','customer_change_events','customer_change_impacts']) {
    assert.equal((await db.query(`SELECT count(*)::int AS count FROM ${table}`)).rows[0].count, 0,
      `${table} rows linked to the reset sample must be removed`);
  }
  assert.equal((await db.query('SELECT count(*)::int AS count FROM organizations WHERE id=$1', [org])).rows[0].count, 1);
  assert.equal((await db.query('SELECT count(*)::int AS count FROM organization_members WHERE organization_id=$1', [org])).rows[0].count, 6);
  assert.equal((await db.query(
    "SELECT count(*)::int AS count FROM operational_records WHERE id IN (SELECT canonical_id FROM scenario_fixture_manifests WHERE organization_id=$1 AND run_id='LC2-2026-10-28' AND entity_type IN ('record','project')) AND status IN ('approved','released')",
    [org]
  )).rows[0].count, 0, 'Reset sample must not claim approval or release');
  assert.equal((await db.query(
    `SELECT count(*)::int AS count FROM operational_records record
     WHERE record.id IN (SELECT canonical_id FROM scenario_fixture_manifests WHERE organization_id=$1 AND run_id='LC2-2026-10-28' AND entity_type IN ('record','project'))
       AND (lower(record.title || record.notes || record.fields::text) LIKE '%tata motors%'
         OR lower(record.title || record.notes || record.fields::text) LIKE '%bharat heavy%'
         OR lower(record.title || record.notes || record.fields::text) LIKE '%city delivery express%'
         OR lower(record.title || record.notes || record.fields::text) LIKE '%fastcargo logistics%'
         OR lower(record.title || record.notes || record.fields::text) LIKE '%hexense%')`,
    [org]
  )).rows[0].count, 0, 'Reset must replace legacy customer identities with fictional TEST names');
  assert.equal((await db.query(
    "SELECT count(*)::int AS count FROM tasks WHERE id IN (SELECT canonical_id FROM scenario_fixture_manifests WHERE organization_id=$1 AND run_id='LC2-2026-10-28' AND entity_type='task') AND status='Complete'",
    [org]
  )).rows[0].count, 0, 'Reset sample tasks must return to active work');

  const sampleCount = (await db.query(
    "SELECT count(*)::int AS count FROM scenario_fixture_manifests WHERE organization_id=$1 AND run_id='LC2-2026-10-28'",
    [org]
  )).rows[0].count;
  const secondReset = await resetPack(admin);
  assert.equal(secondReset.status, 'reset_and_restored');
  assert.equal((await db.query(
    "SELECT count(*)::int AS count FROM scenario_fixture_manifests WHERE organization_id=$1 AND run_id='LC2-2026-10-28'",
    [org]
  )).rows[0].count, sampleCount, 'Repeated reset must not duplicate fixture rows');
  const replay = await resetPack(admin, 'LC2-2026-10-28', uuid(911));
  assert.deepEqual(replay, firstReset, 'Request replay must return its idempotent result');

  // Archive the exact three approved unmanifested fictional Projects without deleting children.
  const legacyDemoRefs = [
    'HLPL-GEN-EHW-P10',
    'HLPL-TEST-ORION-PHASES-20261107',
    'HLPL-TEST-RACI-20261106',
  ];
  const legacyDemoIds = [uuid(940), uuid(941), uuid(942)];
  for (let index = 0; index < legacyDemoRefs.length; index++) {
    await db.query(
      `INSERT INTO operational_records(id,organization_id,department_id,area,record_type,reference,title,status,stage,fields,is_demo,created_by,updated_by)
       VALUES($1,$2,$3,'ehw','Project',$4,$4,'open','TG-0','{"revision":"01"}'::jsonb,true,$5,$5)`,
      [legacyDemoIds[index], org, dEhw, legacyDemoRefs[index], admin],
    );
  }
  const archiveTaskId = uuid(943);
  const archiveApprovalId = uuid(944);
  const archiveDocumentId = uuid(945);
  await db.query(
    `INSERT INTO tasks(id,organization_id,department_id,record_id,title,status,priority,created_by)
     VALUES($1,$2,$3,$4,'Preserved legacy demo task','Open','Normal',$5)`,
    [archiveTaskId, org, dEhw, legacyDemoIds[0], admin],
  );
  await db.query(
    `INSERT INTO approvals(id,organization_id,department_id,record_id,title,created_by)
     VALUES($1,$2,$3,$4,'Preserved legacy demo approval',$5)`,
    [archiveApprovalId, org, dEhw, legacyDemoIds[0], admin],
  );
  await db.query(
    `INSERT INTO documents(id,organization_id,record_id,title,document_type,reference_url,visibility,created_by)
     VALUES($1,$2,$3,'Preserved legacy demo document','Drawing','private','internal',$4)`,
    [archiveDocumentId, org, legacyDemoIds[0], admin],
  );
  await db.query(
    `INSERT INTO record_links(organization_id,source_record_id,target_record_id,relationship,created_by)
     VALUES($1,$2,$3,'related',$4)`,
    [org, legacyDemoIds[0], unrelated.id, admin],
  );
  const archiveLegacy = async (user, requestId) => asUser(user, async () =>
    (await db.query('SELECT archive_legacy_shared_test_demo_projects($1) AS result', [requestId])).rows[0].result);
  await assert.rejects(archiveLegacy(ehwLead, uuid(946)), /LEGACY_PROJECT_ARCHIVE_ADMIN_REQUIRED/);
  const archiveRequestId = uuid(947);
  const archiveResult = await archiveLegacy(admin, archiveRequestId);
  assert.equal(archiveResult.status, 'legacy_demo_projects_archived');
  assert.equal(archiveResult.archivedCount, 3);
  assert.equal(archiveResult.childrenDeleted, false);
  assert.deepEqual(archiveResult.projects.map(project => project.reference), [...legacyDemoRefs].sort());
  assert.ok(archiveResult.projects[0].preservedChildren);
  assert.equal((await db.query('SELECT count(*)::int count FROM operational_records WHERE id=ANY($1::uuid[]) AND status=\'archived\' AND archived_at IS NOT NULL', [legacyDemoIds])).rows[0].count, 3);
  assert.equal((await db.query('SELECT count(*)::int count FROM tasks WHERE id=$1', [archiveTaskId])).rows[0].count, 1);
  assert.equal((await db.query('SELECT count(*)::int count FROM approvals WHERE id=$1', [archiveApprovalId])).rows[0].count, 1);
  assert.equal((await db.query('SELECT count(*)::int count FROM documents WHERE id=$1', [archiveDocumentId])).rows[0].count, 1);
  assert.equal((await db.query('SELECT count(*)::int count FROM record_links WHERE source_record_id=$1 AND target_record_id=$2', [legacyDemoIds[0], unrelated.id])).rows[0].count, 1);
  assert.equal((await db.query('SELECT archived_at FROM operational_records WHERE id=$1', [unrelated.id])).rows[0].archived_at, null,
    'a different fictional TEST project stays active');
  assert.deepEqual(await archiveLegacy(admin, archiveRequestId), archiveResult, 'Archive request replay is idempotent');
});
