const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
const root = path.resolve(__dirname, "..");
const uuid = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
test("business RPCs persist scope, serialize reservations, reject invalid identities and separate survey evidence", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;
 CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('sub',nullif(current_setting('request.jwt.claim.sub',true),''),'role',nullif(current_setting('request.jwt.claim.role',true),'')) $$;
 GRANT USAGE ON SCHEMA public,auth TO authenticated,anon,service_role;
 CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text NOT NULL,public boolean NOT NULL DEFAULT false,file_size_limit bigint,allowed_mime_types text[]);
 CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb DEFAULT '{}'::jsonb);CREATE PUBLICATION supabase_realtime;`);
  for (const name of [
    "20260927075123_ac4fb50c-cb14-4750-a34f-24a69522d4b0",
    "20260927075232_f91de181-c465-45aa-948c-2fd7979633e6",
    "20260927090641_a22d2778-36cf-4d5a-9317-87ec60e24b1e",
    "20260927171219_adbe39cb-1238-47c9-ba7c-69ad4ac4dc2d",
    "20260927171247_b0c6d9a3-9521-4fcb-bf96-260d6f79035d",
    "20260927171349_e3fade41-b2b3-4f0e-8a0b-12796c1261fd",
    "20261020010000_operational_stage_gate_contract",
    "20261020014346_bind_stage_gate_approval_revisions",
    "20261020025329_enforce_operational_gate_write_boundary",
  ])
    await db.exec(fs.readFileSync(path.join(root, "supabase/migrations", name + ".sql"), "utf8"));
  const admin = uuid(1),
    hw = uuid(2),
    qa = uuid(3),
    employee = uuid(4),
    fw = uuid(5),
    viewer = uuid(6),
    org = uuid(10),
    hd = uuid(11),
    qd = uuid(12),
    fd = uuid(13),
    sd = uuid(14),
    hr = uuid(22),
    hrd = uuid(23);
  for (const [id, email] of [
    [admin, "admin@example.com"],
    [hw, "hw@example.com"],
    [qa, "qa@example.com"],
    [employee, "employee.ehw@example.com"],
    [fw, "fw@example.com"],
    [viewer, "client@example.com"],
    [uuid(7), "procurement@example.com"],
    [uuid(8), "service@example.com"],
    [uuid(9), "ops.lead@example.com"],
    [uuid(19), "finance.lead@example.com"],
    [hr, "hr.lead@example.com"],
  ])
    await db.query("INSERT INTO auth.users VALUES($1,$2)", [id, email]);
  await db.query(
    "INSERT INTO organizations(id,name,main_location,created_by) VALUES($1,'TEST ONLY · SSM-new1 synthetic workspace','Synthetic',$2)",
    [org, admin],
  );
  const mids = {};
  mids[admin] = (
    await db.query("SELECT id FROM organization_members WHERE user_id=$1", [admin])
  ).rows[0].id;
  for (const [id, role] of [
    [hw, "department_lead"],
    [qa, "department_lead"],
    [fw, "department_lead"],
    [employee, "member"],
    [viewer, "viewer"],
    [uuid(7), "department_lead"],
    [uuid(8), "department_lead"],
    [uuid(9), "department_lead"],
    [uuid(19), "department_lead"],
    [hr, "department_lead"],
  ])
    mids[id] = (
      await db.query(
        "INSERT INTO organization_members(organization_id,user_id,role,display_name) VALUES($1,$2,$3::text::app_role,$3::text) RETURNING id",
        [org, id, role],
      )
    ).rows[0].id;
  for (const [id, code, lead] of [
    [hd, "EHW", hw],
    [qd, "QA", qa],
    [fd, "FW", fw],
    [sd, "SAL", admin],
    [uuid(15), "PUR", uuid(7)],
    [uuid(17), "SIT", uuid(8)],
    [uuid(18), "OPS", uuid(9)],
    [uuid(20), "FIN", uuid(19)],
    [uuid(21), "CLIENT", admin],
    [hrd, "HR", hr],
  ])
    await db.query(
      "INSERT INTO departments(id,organization_id,name,department_type,code,lead_member_id) VALUES($1,$2,$3,$3,$3,$4)",
      [id, org, code, mids[lead]],
    );
  await db.exec(
    fs.readFileSync(
      path.join(root, "supabase/migrations/20261020034857_shared_test_workspace.sql"),
      "utf8",
    ),
  );

  await db.exec(
    fs.readFileSync(
      path.join(root, "supabase/migrations/20261021134427_business_workspace_contract.sql"),
      "utf8",
    ),
  );
  await db.exec(
    fs.readFileSync(
      path.join(
        root,
        "supabase/migrations/20261024084915_business_workspace_validation_guards.sql",
      ),
      "utf8",
    ),
  );
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261026110000_shared_document_registration.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root,"supabase/migrations/20261104174216_expense_request_routing.sql"),"utf8"));
  await db.exec(fs.readFileSync(path.join(root,"supabase/migrations/20261104174711_repair_expense_request_routing_patch.sql"),"utf8"));
  await db.exec(fs.readFileSync(path.join(root,"supabase/migrations/20261104175534_validate_expense_request_details.sql"),"utf8"));
  for (const migration of [
    "20261119120000_shared_travel_policy_settings.sql",
    "20261120173000_redact_travel_policy_for_unscoped_roles.sql",
    "20261119143000_enforce_single_open_travel_advance.sql",
    "20261119150000_require_active_travel_policy_for_advance_guard.sql",
    "20261119153000_serialize_single_open_travel_advance.sql",
  ]) await db.exec(fs.readFileSync(path.join(root,"supabase/migrations",migration),"utf8"));
  for (const migration of [
    "20261104171344_shared_expense_catalogue.sql",
    "20261106050628_shared_department_service_catalogue.sql",
    "20261106051636_validate_shared_service_catalogue.sql",
    "20261111162055_link_expense_service_catalogue.sql",
    "20261112142917_canonical_expense_supplier_options.sql",
    "20261112142926_service_catalogue_supplier_master_links.sql",
    "20261120110000_shared_expense_location_catalogue.sql",
  ]) await db.exec(fs.readFileSync(path.join(root, "supabase/migrations", migration), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261112225842_shared_ticket_department_help.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261120194500_independent_budget_allocation_approval.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261120222032_admin_expense_department_scope.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261120233000_internal_budget_allocation_department.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261120234000_enforce_active_travel_caps.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261203022551_link_expense_service_owner_member.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261121120000_nullable_travel_policy_effective_date.sql"), "utf8"));
  await db.exec(`CREATE TABLE private.controlled_original_verifications(
    file_id uuid PRIMARY KEY REFERENCES public.controlled_document_files(id), organization_id uuid NOT NULL,
    checksum text NOT NULL, size_bytes bigint NOT NULL, storage_path text NOT NULL, storage_object_id uuid NOT NULL,
    verified_by uuid NOT NULL REFERENCES auth.users(id));
    CREATE FUNCTION private.original_has_verified_receipt(p_file uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
      SELECT EXISTS(SELECT 1 FROM public.controlled_document_files f JOIN private.controlled_original_verifications v
        ON v.file_id=f.id AND v.organization_id=f.organization_id AND v.checksum=lower(f.checksum)
        AND v.size_bytes=f.size_bytes AND v.storage_path=f.storage_path
        JOIN storage.objects o ON o.id=v.storage_object_id AND o.bucket_id='controlled-documents' AND o.name=f.storage_path
        WHERE f.id=p_file)
    $$;`);
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261121021829_employee_profile_links.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261128175628_shared_project_bom_lifecycle_and_cost_review.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261202063706_atomic_project_part_request.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261025091500_harden_downstream_master_guards.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261112144226_shared_customer_directory_links.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261112153643_unify_selectable_master_status.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261114111545_shared_inventory_part_catalog.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261114114212_harden_shared_inventory_part_catalog.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261129150336_project_bom_requires_project_completion.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261129152156_guard_bom_status_release_transition.sql"), "utf8"));
  await db.exec(`CREATE TABLE public.project_input_sheets(
    id uuid PRIMARY KEY, organization_id uuid NOT NULL, source_record_id uuid NOT NULL,
    project_record_id uuid, scope text NOT NULL, revision integer NOT NULL,
    version integer NOT NULL, status text NOT NULL, parameter_values jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261202184000_guard_bom_requirement_baseline.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261203110000_project_part_requirement_trace.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261202083120_enforce_bom_release_gates.sql"), "utf8"));
  await db.exec(`CREATE TABLE public.shared_inventory_kit_issues(
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id),
    bom_record_id uuid NOT NULL REFERENCES public.operational_records(id), project_id uuid NOT NULL REFERENCES public.operational_records(id),
    build_quantity integer NOT NULL, request_id uuid NOT NULL, request_hash text NOT NULL, actor_id uuid NOT NULL REFERENCES auth.users(id)
  )`);
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261202090408_guard_bom_kit_issue_provenance.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261205103000_shared_expense_activity_log.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261205110000_requester_cancel_pending_expense.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261205120000_expense_return_edit_resubmit.sql"), "utf8"));
  await db.exec(fs.readFileSync(path.join(root, "supabase/migrations/20261205132400_expense_evidence_attachments.sql"), "utf8"));
  const bomFunctions = (await db.query(`SELECT proname FROM pg_proc
    WHERE pronamespace IN ('public'::regnamespace,'private'::regnamespace)
      AND proname IN ('release_shared_project_bom','update_shared_part_costing')`)).rows.map((row) => row.proname).filter((name, index, all) => all.indexOf(name) === index).sort();
  assert.deepEqual(bomFunctions, ["release_shared_project_bom", "update_shared_part_costing"]);
  const releaseGuard=(await db.query("SELECT pg_get_functiondef('private.assert_project_bom_release_ready(public.operational_records)'::regprocedure) AS definition")).rows[0].definition;
  assert.match(releaseGuard,/PROJECT_NOT_COMPLETE/);
  assert.match(releaseGuard,/BOM_PART_NOT_PURCHASING_APPROVED/);
  assert.doesNotMatch(releaseGuard,/PURCHASING_BOM_REVIEW_REQUIRED/);
  const bomTrigger=(await db.query("SELECT pg_get_functiondef('private.guard_shared_bom_release()'::regprocedure) AS definition")).rows[0].definition;
  assert.match(bomTrigger,/NEW\.status::text\s*<>\s*'released'/);
  assert.match(bomTrigger,/assert_project_bom_release_ready/);
  const bomRequirementGuard=(await db.query("SELECT pg_get_functiondef('private.assert_project_bom_requirement_baseline(public.operational_records)'::regprocedure) AS definition")).rows[0].definition;
  assert.match(bomRequirementGuard,/BOM_APPROVED_REQUIREMENT_BASELINE_REQUIRED/);
  assert.match(bomRequirementGuard,/BOM_REQUIREMENT_BASELINE_NOT_CURRENTLY_APPROVED/);
  assert.match(bomRequirementGuard,/candidate\.project_record_id=project_id/);
  const bomBaselineTrigger=(await db.query("SELECT pg_get_functiondef('private.guard_project_bom_requirement_baseline()'::regprocedure) AS definition")).rows[0].definition;
  assert.match(bomBaselineTrigger,/assert_project_bom_requirement_baseline/);
  assert.match(bomBaselineTrigger,/NEW\.status::text <> 'released'/);
  const bomReleaseTrigger=(await db.query("SELECT pg_get_functiondef('private.guard_shared_bom_release()'::regprocedure) AS definition")).rows[0].definition;
  assert.match(bomReleaseTrigger,/assert_project_bom_release_ready/);
  assert.match(bomReleaseTrigger,/TG_OP = 'UPDATE'/);
  const bomReleaseTriggerDefinition=(await db.query("SELECT pg_get_triggerdef(oid) AS definition FROM pg_trigger WHERE tgname='guard_shared_bom_release'")).rows[0].definition;
  assert.match(bomReleaseTriggerDefinition,/INSERT OR UPDATE ON public\.operational_records/);
  const kitRead=(await db.query("SELECT pg_get_functiondef('private.read_shared_inventory_kit_boms()'::regprocedure) AS definition")).rows[0].definition;
  assert.match(kitRead,/bomLifecycleState/);
  assert.match(kitRead,/customerRequirementSheetId/);
  assert.match(kitRead,/sheet\.status='Approved'/);
  const kitIssueTrigger=(await db.query("SELECT pg_get_functiondef('private.guard_shared_inventory_kit_issue_release()'::regprocedure) AS definition")).rows[0].definition;
  assert.match(kitIssueTrigger,/assert_project_bom_requirement_baseline/);
  assert.match(kitIssueTrigger,/assert_project_bom_release_ready/);
  const projectId=uuid(70), sheetId=uuid(71), bomId=uuid(72);
  await db.query("INSERT INTO operational_records(id,organization_id,area,record_type,reference,title,created_by,updated_by) VALUES($1,$2,'EHW','Project','TEST-BOM-PROJECT','TEST BOM project',$3,$3)",[projectId,org,admin]);
  await db.query("INSERT INTO project_input_sheets(id,organization_id,source_record_id,project_record_id,scope,revision,version,status) VALUES($1,$2,$3,$3,'Client',2,7,'Approved')",[sheetId,org,projectId]);
  const bomFields={bomLifecycleState:"tentative",projectId,project_id:projectId,customerRequirementSheetId:sheetId,customerRequirementSourceRecordId:projectId,customerRequirementRevision:2,customerRequirementVersion:7,customerRequirementScope:"Client",inventoryLines:[]};
  await assert.rejects(db.query("INSERT INTO operational_records(id,organization_id,area,record_type,reference,title,created_by,updated_by,fields) VALUES($1,$2,'EHW','BOM','TEST-BOM-MISSING-BASELINE','TEST BOM',$3,$3,$4::jsonb)",[bomId,org,admin,JSON.stringify({bomLifecycleState:"tentative",projectId})]),/BOM_APPROVED_REQUIREMENT_BASELINE_REQUIRED/);
  await assert.rejects(db.query("INSERT INTO operational_records(id,organization_id,area,record_type,reference,title,status,created_by,updated_by,fields) VALUES($1,$2,'EHW','BOM','TEST-BOM-LEGACY-RELEASE','TEST BOM','released',$3,$3,$4::jsonb)",[uuid(73),org,admin,JSON.stringify({projectId})]),/BOM_APPROVED_REQUIREMENT_BASELINE_REQUIRED/);
  await assert.rejects(db.query("INSERT INTO operational_records(id,organization_id,area,record_type,reference,title,status,created_by,updated_by,fields) VALUES($1,$2,'EHW','BOM','TEST-BOM-PREMATURE-RELEASE','TEST BOM','released',$3,$3,$4::jsonb)",[uuid(74),org,admin,JSON.stringify(bomFields)]),/PROJECT_LIFECYCLE_TRACK_REQUIRED/);
  await db.query("INSERT INTO operational_records(id,organization_id,area,record_type,reference,title,created_by,updated_by,fields) VALUES($1,$2,'EHW','BOM','TEST-BOM-VALID-BASELINE','TEST BOM',$3,$3,$4::jsonb)",[bomId,org,admin,JSON.stringify(bomFields)]);
  await db.query("UPDATE project_input_sheets SET status='Draft' WHERE id=$1",[sheetId]);
  await assert.rejects(db.query("UPDATE operational_records SET status='released' WHERE id=$1",[bomId]),/BOM_REQUIREMENT_BASELINE_NOT_CURRENTLY_APPROVED/);
  await assert.rejects(db.query("UPDATE operational_records SET fields=fields||'{\"title\":\"edited\"}'::jsonb WHERE id=$1",[bomId]),/BOM_REQUIREMENT_BASELINE_NOT_CURRENTLY_APPROVED/);
  await assert.rejects(db.query("INSERT INTO shared_inventory_kit_issues(organization_id,bom_record_id,project_id,build_quantity,request_id,request_hash,actor_id) VALUES($1,$2,$3,1,$4,'test',$5)",[org,bomId,projectId,uuid(75),admin]),/INVENTORY_KIT_BOM_NOT_VERIFIABLY_RELEASED/);
  const patchedBusinessFn=(await db.query("SELECT pg_get_functiondef('mutate_business_workspace(text,jsonb,uuid)'::regprocedure) AS definition")).rows[0].definition;
  assert.match(patchedBusinessFn,/Pending_Procurement/);
  assert.match(patchedBusinessFn,/COALESCE\(data->>'requestType','travel'\)/);
  assert.match(patchedBusinessFn,/approve_allocation/);
  assert.match(patchedBusinessFn,/COALESCE\(payload->>'status','Approved'\)='Approved'/);
  assert.match(patchedBusinessFn,/EXPENSE_DEPARTMENT_OVERRIDE_DENIED/);
  assert.match(patchedBusinessFn,/active AND upper\(code\)<>'CLIENT'/);
  assert.match(patchedBusinessFn,/Pending_Policy_Exception/);
  assert.match(patchedBusinessFn,/EXPENSE_CANCELLATION_STATE_DENIED/);
  assert.match(patchedBusinessFn,/EXPENSE_OWNER_REQUIRED/);
  const patchedNotifyFn=(await db.query("SELECT pg_get_functiondef('private.business_notify(uuid)'::regprocedure) AS definition")).rows[0].definition;
  assert.match(patchedNotifyFn,/Pending_Policy_Exception/);
  async function as(user, callback) {
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [user ?? ""]);
    await db.exec("SET ROLE authenticated");
    try {
      return await callback();
    } finally {
      await db.exec("RESET ROLE");
    }
  }
  async function asService(callback) {
    await db.query("SELECT set_config('request.jwt.claim.role','service_role',false)");
    await db.exec("SET ROLE service_role");
    try {
      return await callback();
    } finally {
      await db.exec("RESET ROLE");
      await db.query("SELECT set_config('request.jwt.claim.role','',false)");
    }
  }
  async function call(user, action, payload, key = crypto.randomUUID()) {
    return as(
      user,
      async () =>
        (
          await db.query("SELECT mutate_business_workspace($1,$2::jsonb,$3) result", [
            action,
            JSON.stringify(payload),
            key,
          ])
        ).rows[0].result,
    );
  }
  async function createProfileForEmployee(employeeId, profileData) {
    const request = await call(admin, "save_profile", { data: { memberId: mids[employeeId], reason: "TEST initial employee profile verification", ...profileData } });
    assert.ok(request.id, "HR profile edits create a reviewable employee change request");
    const pending = (await load(employeeId)).items.find(item => item.id === request.id);
    assert.equal(pending.data.status, "Pending_Employee_Acknowledgement", "HR edits wait for the employee before replacing the baseline");
    assert.equal((await db.query("SELECT 1 FROM business_items WHERE organization_id=$1 AND kind='profile' AND owner_id=$2", [org, mids[employeeId]])).rows.length, 0, "the baseline is not created before employee acknowledgement");
    await call(employeeId, "acknowledge_profile_change", { id: pending.id, version: pending.version, data: {} });
    return request.id;
  }
  async function load(user) {
    return as(
      user,
      async () => (await db.query("SELECT get_business_workspace() result")).rows[0].result,
    );
  }
  async function loadShared(user) {
    return as(user, async () => (await db.query("SELECT get_shared_test_workspace() result")).rows[0].result);
  }
  async function loadExpenseCatalogue(user) {
    return as(user, async () => (await db.query("SELECT get_expense_catalogue(NULL) result")).rows[0].result);
  }

  // A narrowly scoped HR fixture proves the letter and custody links use only
  // an existing verified controlled original and canonical Asset record.
  const letterDocument = uuid(24), letterFile = uuid(25), assetRecord = uuid(26);
  const letterChecksum = "a".repeat(64), letterPath = `${org}/${hrd}/${letterDocument}/01/${letterChecksum.slice(0, 16)}-TEST-appointment.pdf`;
  await db.query(
    "INSERT INTO documents(id,organization_id,department_id,title,document_type,reference_url,visibility,created_by) VALUES($1,$2,$3,'TEST Appointment Letter','HR Letter','private','internal',$4)",
    [letterDocument, org, hrd, hr],
  );
  await db.query(
    "INSERT INTO controlled_document_files(id,organization_id,department_id,document_id,revision,storage_path,original_name,content_type,size_bytes,checksum,uploaded_by) VALUES($1,$2,$3,$4,'01',$5,'TEST-Appointment.pdf','application/pdf',42,$6,$7)",
    [letterFile, org, hrd, letterDocument, letterPath, letterChecksum, hr],
  );
  const storageObject = (await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('controlled-documents',$1) RETURNING id", [letterPath])).rows[0].id;
  await db.query(
    "INSERT INTO private.controlled_original_verifications(file_id,organization_id,checksum,size_bytes,storage_path,storage_object_id,verified_by) VALUES($1,$2,$3,42,$4,$5,$6)",
    [letterFile, org, letterChecksum, letterPath, storageObject, hr],
  );
  await db.query(
    "INSERT INTO operational_records(id,organization_id,department_id,area,record_type,reference,title,fields,created_by,updated_by) VALUES($1,$2,$3,'HR','Asset','AST-TEST-HR-001','TEST HR laptop',jsonb_build_object('assetTag','AST-TEST-HR-001','assetName','TEST HR laptop','serialNumber','TEST-SN-001','category','Laptop'),$4,$4)",
    [assetRecord, org, hrd, admin],
  );
  const letterPayload = { data: { memberId: mids[employee], documentId: letterDocument, fileId: letterFile, letterType: "Appointment", referenceNumber: "TEST-HR-LETTER-001", effectiveDate: "2026-11-21" } };
  await assert.rejects(call(hw, "issue_employee_letter", letterPayload), /HR_AUTHORITY_REQUIRED/);
  const issuedLetter = (await call(hr, "issue_employee_letter", letterPayload)).id;
  assert.equal((await load(employee)).items.find((i) => i.id === issuedLetter).data.status, "Review");
  await assert.rejects(as(employee, async () => db.query("SELECT * FROM get_employee_letter_file_access($1)", [issuedLetter])), /EMPLOYEE_LETTER_UNAVAILABLE/);
  const letterRow = (await load(hr)).items.find((i) => i.id === issuedLetter);
  await call(hr, "approve_employee_letter", { id: issuedLetter, version: letterRow.version, data: {} });
  const employeeReviewLetter = (await load(employee)).items.find((i) => i.id === issuedLetter);
  assert.equal(employeeReviewLetter.data.status, "Pending_Employee_Acknowledgement", "HR approval sends the verified letter to the employee for acceptance");
  const letterDownload = (await as(employee, async () => db.query("SELECT * FROM get_employee_letter_file_access($1)", [issuedLetter]))).rows[0];
  assert.equal(letterDownload.file_id, letterFile);
  await assert.rejects(as(qa, async () => db.query("SELECT * FROM get_employee_letter_file_access($1)", [issuedLetter])), /EMPLOYEE_LETTER_UNAVAILABLE/);
  await assert.rejects(call(hr, "acknowledge_employee_letter", { id: issuedLetter, version: employeeReviewLetter.version, data: { acknowledged: true } }), /EMPLOYEE_LETTER_ACKNOWLEDGEMENT_DENIED/);
  await call(employee, "acknowledge_employee_letter", { id: issuedLetter, version: employeeReviewLetter.version, data: { acknowledged: true } });
  assert.equal((await load(employee)).items.find((i) => i.id === issuedLetter).data.status, "Issued", "the letter is issued only after employee acceptance");

  const custody = (await call(hr, "assign_employee_asset", { data: { memberId: mids[employee], assetRecordId: assetRecord } })).id;
  assert.equal((await load(employee)).items.find((i) => i.id === custody).data.serialNumber, "TEST-SN-001");
  assert.equal((await load(qa)).items.some((i) => i.id === custody), false);
  await assert.rejects(call(hw, "assign_employee_asset", { data: { memberId: mids[qa], assetRecordId: assetRecord } }), /HR_AUTHORITY_REQUIRED/);
  await assert.rejects(call(hr, "assign_employee_asset", { data: { memberId: mids[qa], assetRecordId: assetRecord } }), /ASSET_ALREADY_ASSIGNED/);
  let custodyRow = (await load(employee)).items.find((i) => i.id === custody);
  await call(employee, "acknowledge_employee_asset", { id: custody, version: custodyRow.version, data: {} });
  custodyRow = (await load(employee)).items.find((i) => i.id === custody);
  assert.equal(custodyRow.data.acknowledged, true);
  await call(hr, "return_employee_asset", { id: custody, version: custodyRow.version, data: { reason: "TEST device returned to HR stores" } });
  assert.equal((await load(employee)).items.find((i) => i.id === custody).data.custodyStatus, "Returned");
  const policyBefore = (await as(admin, async () => db.query("SELECT get_travel_policy(NULL) result"))).rows[0].result;
  assert.equal(policyBefore.company.status, "Draft", "illustrative policy is not active by default");
  const undatedDraftPolicy = (await as(admin, async () => db.query(
    "SELECT get_effective_travel_policy($1,$2::date) result", [hd, "2026-12-20"],
  ))).rows[0].result;
  assert.equal(undatedDraftPolicy.isEffective, false, "undated Draft policy returns false, not SQL NULL");
  assert.equal(undatedDraftPolicy.policyVersion, 0, "an absent published policy returns initial version 0, not SQL NULL");
  assert.equal(policyBefore.companyVersion, 0);
  assert.equal(policyBefore.canManageCompany, true);
  await assert.rejects(
    as(hw, async () => db.query("SELECT save_travel_policy($1,$2::jsonb,0,false)", [hd, JSON.stringify(policyBefore.company)])),
    /TRAVEL_POLICY_MANAGE_DENIED/,
    "a non-OPS department lead cannot edit another department's policy",
  );
  const draftToSave = { ...policyBefore.company, effectiveFrom: "2026-11-20" };
  const savedDraft = (await as(admin, async () => db.query(
    "SELECT save_travel_policy(NULL,$1::jsonb,0,false) result", [JSON.stringify(draftToSave)],
  ))).rows[0].result;
  assert.equal(savedDraft.company.status, "Draft");
  assert.equal(savedDraft.companyDraft.status, "Draft");
  assert.equal(savedDraft.companyVersion, 1);
  const publishedPolicy = (await as(admin, async () => db.query(
    "SELECT save_travel_policy(NULL,$1::jsonb,1,true) result", [JSON.stringify(draftToSave)],
  ))).rows[0].result;
  assert.equal(publishedPolicy.company.status, "Active");
  assert.equal(publishedPolicy.companyDraft, null);
  assert.equal(publishedPolicy.companyVersion, 2);
  const unscopedPolicy = (await as(hw, async () => db.query("SELECT get_travel_policy(NULL) result"))).rows[0].result;
  assert.equal(unscopedPolicy.canView, false, "non-OPS leads cannot view stored company policy settings");
  assert.equal(unscopedPolicy.companyVersion, 0, "stored policy version is not disclosed outside Admin/OPS");
  assert.equal(unscopedPolicy.companyDraft, null);
  assert.equal(unscopedPolicy.company.effectiveFrom, null, "the saved effective date is redacted");
  const opsScope = (await as(uuid(9), async () => db.query("SELECT get_travel_policy($1) result", [uuid(18)]))).rows[0].result;
  assert.equal(opsScope.canManageDepartment, true, "OPS lead can manage the OPS scope");
  assert.equal(opsScope.ownDepartment, uuid(18));
  const opsValue = {
    ...publishedPolicy.company,
    advancePercent: 70,
    bands: publishedPolicy.company.bands.map(band => ({
      ...band,
      hotelMetro: Math.floor(band.hotelMetro * 0.9),
      hotelOther: Math.floor(band.hotelOther * 0.9),
      mealsPerDay: Math.floor(band.mealsPerDay * 0.9),
      localPerDay: Math.floor(band.localPerDay * 0.9),
    })),
  };
  const savedOpsPolicy = (await as(uuid(9), async () => db.query(
    "SELECT save_travel_policy($1,$2::jsonb,0,false) result", [uuid(18), JSON.stringify(opsValue)],
  ))).rows[0].result;
  assert.equal(savedOpsPolicy.department.status, "Active", "OPS lead saves only the own-department policy beneath published company limits");
  await assert.rejects(
    as(uuid(9), async () => db.query("SELECT save_travel_policy($1,$2::jsonb,1,false)", [hd, JSON.stringify(opsValue)])),
    /TRAVEL_POLICY_MANAGE_DENIED/,
  );
  const overCapOpsPolicy = {
    ...opsValue,
    bands: opsValue.bands.map((band, index) => index === 0 ? { ...band, hotelMetro: publishedPolicy.company.bands[0].hotelMetro + 1 } : band),
  };
  await assert.rejects(
    as(uuid(9), async () => db.query("SELECT save_travel_policy($1,$2::jsonb,1,false)", [uuid(18), JSON.stringify(overCapOpsPolicy)])),
    /DEPARTMENT_POLICY_EXCEEDS_COMPANY_CAP/,
  );
  const approvedLocation=(await as(admin,async()=>db.query("SELECT manage_expense_location(NULL,'TEST Pilot Office','Bengaluru','metro',true) result"))).rows[0].result;
  assert.equal(approvedLocation.name,'TEST Pilot Office');
  assert.equal((await loadExpenseCatalogue(employee)).locations.find(location=>location.id===approvedLocation.id).cityTier,'metro','all authorized departments read the same canonical accounting locations');
  await assert.rejects(as(hw,()=>db.query("SELECT manage_expense_location(NULL,'TEST Unauthorized Office','Pune','other',true)")),/EXPENSE_LOCATION_ADMIN_REQUIRED/);
  const locationRequestKey=crypto.randomUUID();
  const locationRequest=(await as(employee,async()=>db.query("SELECT request_expense_location($1::jsonb,$2) result",[JSON.stringify({name:'TEST East Service Centre',city:'Pune',reason:'Required for planned supplier reimbursement visits'}),locationRequestKey]))).rows[0].result;
  assert.equal(locationRequest.status,'Pending');
  assert.equal((await loadExpenseCatalogue(employee)).locationRequests.length,1,'requester can track their location proposal');
  assert.equal((await loadExpenseCatalogue(qa)).locationRequests.length,0,'other departments cannot read an employee’s location proposal');
  assert.equal((await loadExpenseCatalogue(admin)).locationRequests[0].requesterName,'member');
  await assert.rejects(as(hw,()=>db.query("SELECT review_expense_location($1,'approve',NULL,NULL,'other',NULL)",[locationRequest.id])),/EXPENSE_LOCATION_REVIEW_DENIED/);
  await as(admin,()=>db.query("SELECT review_expense_location($1,'approve',NULL,NULL,'other',NULL)",[locationRequest.id]));
  const approvedRequestedLocation=(await loadExpenseCatalogue(employee)).locations.find(location=>location.city==='Pune');
  assert.equal(approvedRequestedLocation.name,'TEST East Service Centre','Finance/Admin approval makes a location available to all clients from the shared catalogue');
  const initialProfileRequest = await createProfileForEmployee(employee, { employeeCode: "TEST-EMP-01", email: "employee.ehw@example.com", travelBand: "staff" });
  assert.equal((await db.query("SELECT payload->>'travelBand' band FROM business_items WHERE organization_id=$1 AND kind='profile' AND owner_id=$2", [org, mids[employee]])).rows[0]?.band, "staff", "HR profile saves the authorized travel band used by the server policy check");
  assert.equal((await load(employee)).items.find(item => item.id === initialProfileRequest).data.status, "Approved", "employee acknowledgement records the completed approval");
  const employeeProfile = (await load(employee)).items.find(item => item.kind === "profile" && item.ownerId === mids[employee]);
  const employeeChange = await call(employee, "request_profile_change", { data: { memberId: mids[employee], employeeCode: "TEST-EMP-01", email: "employee.ehw@example.com", phone: "TEST-555-0101", roleTitle: "Field Technician", joiningDate: "2026-01-15", facilityLocation: "TEST Bengaluru", emergencyContact: "TEST HR contact", reason: "Correcting my official contact details" } });
  const employeeChangeItem = (await load(employee)).items.find(item => item.id === employeeChange.id);
  assert.equal(employeeChangeItem.data.status, "Pending_HR_Review", "employee profile edits wait for HR/Admin review");
  assert.equal((await load(employee)).items.find(item => item.id === employeeProfile.id).data.phone, null, "unapproved employee changes do not alter the current profile");
  assert.ok((await load(admin)).items.some(item => item.id === employeeChange.id), "HR/Admin can see employee change requests");
  assert.ok((await db.query("SELECT 1 FROM private.business_notifications WHERE item_id=$1 AND recipient_id=$2", [employeeChange.id, mids[admin]])).rows.length, "an employee change request notifies Admin/HR");
  assert.ok((await db.query("SELECT 1 FROM private.business_notifications WHERE item_id=$1 AND recipient_id=$2", [employeeChange.id, mids[hr]])).rows.length, "HR lead receives a notification for employee profile review across departments");
  await assert.rejects(call(employee, "approve_profile_change", { id: employeeChange.id, version: employeeChangeItem.version, data: {} }), /PROFILE_CHANGE_APPROVAL_DENIED/, "employees cannot approve their own employee-originated changes");
  await call(admin, "approve_profile_change", { id: employeeChange.id, version: employeeChangeItem.version, data: {} });
  assert.equal((await load(employee)).items.find(item => item.kind === "profile" && item.ownerId === mids[employee]).data.phone, "TEST-555-0101", "only HR/Admin approval applies the proposed employee details");
  const rejectedChange = await call(employee, "request_profile_change", { data: { memberId: mids[employee], employeeCode: "TEST-EMP-01", email: "employee.ehw@example.com", phone: "TEST-555-0101", roleTitle: "Incorrect title", joiningDate: "2026-01-15", facilityLocation: "TEST Bengaluru", emergencyContact: "TEST HR contact", reason: "Testing a correction request" } });
  const rejectedChangeItem = (await load(employee)).items.find(item => item.id === rejectedChange.id);
  await call(admin, "reject_profile_change", { id: rejectedChange.id, version: rejectedChangeItem.version, data: { reason: "TEST supporting evidence is required" } });
  assert.equal((await load(employee)).items.find(item => item.kind === "profile" && item.ownerId === mids[employee]).data.roleTitle, "Field Technician", "rejected profile changes leave the approved baseline unchanged");
  const effectiveTravel = (await as(employee, async () => db.query("SELECT get_effective_travel_policy($1,$2::date) result", [hd, "2026-12-20"]))).rows[0].result;
  assert.equal(effectiveTravel.employeeBand, "staff");
  assert.equal(effectiveTravel.isEffective, true);
  await assert.rejects(load(null), /MEMBERSHIP_REQUIRED/);
  const supplierMasterId=uuid(30);
  await db.query("INSERT INTO operational_records(id,organization_id,department_id,area,record_type,reference,title,created_by,updated_by) VALUES($1,$2,$3,'procurement','Supplier','SUP-TEST-001','TEST approved component supplier',$4,$4)",[supplierMasterId,org,uuid(15),admin]);
  assert.ok((await load(employee)).suppliers.some(supplier=>supplier.id===supplierMasterId&&supplier.title==='TEST approved component supplier'),'expense requester sees only the supplier master fields needed to link a request');
  const projectMasterId=uuid(31);
  await db.query("INSERT INTO operational_records(id,organization_id,department_id,area,record_type,reference,title,stage,created_by,updated_by) VALUES($1,$2,$3,'engineering','Project','TEST-PROJECT-001','TEST linked project','HW_01',$4,$4)",[projectMasterId,org,hd,admin]);
  assert.ok((await load(employee)).projects.some(project=>project.id===projectMasterId&&project.reference==='TEST-PROJECT-001'&&project.currentStage==='HW_01'),'expense request project choices come from the organization project records with their current lifecycle stage');
  const partRequirementSheetId=uuid(34);
  await db.query("INSERT INTO project_input_sheets(id,organization_id,source_record_id,project_record_id,scope,revision,version,status,parameter_values) VALUES($1,$2,$3,$3,'Client',1,1,'Approved',$4::jsonb)",[partRequirementSheetId,org,projectMasterId,JSON.stringify({system_voltage:{finalValue:"24 VDC",required:true}})]);
  const partRequestPayload={title:"TEST cross-department connector",reference:"HLPL-TEST-PROJECT-001-PART-01",record_type:"Part",project_id:projectMasterId,department_id:hd,notes:"Synthetic shared catalog lifecycle verification",fields:{revision:"01",mpn:"TEST-XCON-01",category:"Connector",unit:"pcs",release_status:"Engineering_Only",procurementReviewStatus:"pending",costingStatus:"pending",projectId:projectMasterId,customerRequirementSheetId:partRequirementSheetId,customerRequirementSourceRecordId:projectMasterId,customerRequirementRevision:1,customerRequirementVersion:1,customerRequirementScope:"Client",customerRequirementParameterId:"system_voltage",customerRequirementLabel:"System voltage",customerRequirementValue:"24 VDC"}};
  const partRequestId=crypto.randomUUID();
  const missingRequirementPayload=structuredClone(partRequestPayload);delete missingRequirementPayload.fields.customerRequirementSheetId;
  await assert.rejects(as(hw,async()=>db.query("SELECT create_project_part_request($1::jsonb,$2)",[JSON.stringify(missingRequirementPayload),crypto.randomUUID()])),/PROJECT_PART_REQUIREMENT_LINK_REQUIRED/);
  const mismatchedRequirementPayload=structuredClone(partRequestPayload);mismatchedRequirementPayload.fields.customerRequirementValue="12 VDC";
  await assert.rejects(as(hw,async()=>db.query("SELECT create_project_part_request($1::jsonb,$2)",[JSON.stringify(mismatchedRequirementPayload),crypto.randomUUID()])),/PROJECT_PART_REQUIREMENT_VALUE_MISMATCH/);
  await db.query("UPDATE project_input_sheets SET status='Draft' WHERE id=$1",[partRequirementSheetId]);
  await assert.rejects(as(hw,async()=>db.query("SELECT create_project_part_request($1::jsonb,$2)",[JSON.stringify(partRequestPayload),crypto.randomUUID()])),/PROJECT_PART_REQUIREMENT_BASELINE_NOT_CURRENTLY_APPROVED/);
  await db.query("UPDATE project_input_sheets SET status='Approved' WHERE id=$1",[partRequirementSheetId]);
  const partRequest=await as(hw,async()=> (await db.query("SELECT create_project_part_request($1::jsonb,$2) result",[JSON.stringify(partRequestPayload),partRequestId])).rows[0].result);
  const purchasingSnapshot=await loadShared(uuid(7));
  const sharedPart=purchasingSnapshot.records.find(record=>record.id===partRequest.id);
  assert.equal(sharedPart.fields.customerRequirementSheetId,partRequirementSheetId,"Purchasing sees the canonical locked sheet ID");
  assert.equal(sharedPart.fields.customerRequirementParameterId,"system_voltage","Purchasing sees the exact requirement parameter ID");
  assert.equal(sharedPart.fields.customerRequirementValue,"24 VDC","the request retains only the approved baseline value");
  const purchasingApproval=purchasingSnapshot.approvals.find(approval=>approval.record_id===partRequest.id&&approval.reviewer_department_id===uuid(15)&&approval.outcome==="pending");
  assert.ok(sharedPart,"Purchasing sees the same shared Part record created by Engineering");
  assert.ok(purchasingApproval,"Purchasing sees its pending approval tied to that Part");
  await assert.rejects(as(uuid(7),()=>db.query("SELECT mutate_shared_test_workspace($1,$2::jsonb,$3)",["decide_approval",JSON.stringify({id:purchasingApproval.id,outcome:"approved",expected_updated_at:purchasingApproval.updated_at}),crypto.randomUUID()])),/PURCHASING_COSTING_REQUIRED/,"Purchasing cannot approve or release a new Part before costing is complete");
  await assert.rejects(as(hw,()=>db.query("SELECT update_shared_part_costing($1,$2,$3,$4,$5,NULL)",[sharedPart.id,sharedPart.updated_at,125.5,"INR",3])),/PURCHASING_SCOPE_REQUIRED/,"Engineering cannot submit Purchasing costing");
  await as(uuid(7),()=>db.query("SELECT update_shared_part_costing($1,$2,$3,$4,$5,NULL)",[sharedPart.id,sharedPart.updated_at,125.5,"INR",3]));
  const approvalAfterCosting=(await loadShared(uuid(7))).approvals.find(approval=>approval.id===purchasingApproval.id);
  await as(uuid(7),()=>db.query("SELECT mutate_shared_test_workspace($1,$2::jsonb,$3)",["decide_approval",JSON.stringify({id:purchasingApproval.id,outcome:"approved",expected_updated_at:approvalAfterCosting.updated_at,notes:"Synthetic Purchasing costing verified"}),crypto.randomUUID()]));
  const selectableCatalog=await as(hw,async()=> (await db.query("SELECT get_shared_inventory_part_catalog() result")).rows[0].result);
  assert.ok(selectableCatalog.items.some(item=>item.id===partRequest.id&&["approved","released"].includes(item.status)),"the Purchasing-approved Part enters the canonical selectable Inventory catalog");
  const approvedPart=(await loadShared(uuid(7))).records.find(record=>record.id===partRequest.id);
  assert.equal(approvedPart.fields.costingStatus,"complete");
  assert.equal(Object.hasOwn(approvedPart.fields,"supplierId"),false,"no supplier is fabricated when Purchasing has not selected one");

  // Exercise the complete approved-requirement -> Purchasing-approved part ->
  // tentative BOM -> lifecycle/task completion -> release gate in this isolated
  // TEST database, rather than only checking the trigger's source definition.
  await db.exec(`CREATE TABLE public.canonical_stage_templates(stage_code text PRIMARY KEY,applicable_tracks text[] NOT NULL);
    INSERT INTO public.canonical_stage_templates VALUES('HW_01',ARRAY['hardware_only']::text[]);
    CREATE FUNCTION public.is_stage_applicable_to_track(p_stage text,p_track text) RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT EXISTS(SELECT 1 FROM public.canonical_stage_templates
        WHERE stage_code=trim(COALESCE(p_stage,'')) AND COALESCE(NULLIF(trim(p_track),''),'hardware_firmware_software')=ANY(applicable_tracks)) $$;`);
  await db.query("UPDATE operational_records SET fields=COALESCE(fields,'{}'::jsonb)||$2::jsonb WHERE id=$1",[projectMasterId,JSON.stringify({track:"hardware_only",completedStages:[],omittedStages:{},lifecycleBaseline:{stages:[{code:"HW_01"}]}})]);
  const projectBomId=uuid(80);
  const projectBomFields={bomLifecycleState:"tentative",projectId:projectMasterId,customerRequirementSheetId:partRequirementSheetId,customerRequirementSourceRecordId:projectMasterId,customerRequirementRevision:1,customerRequirementVersion:1,customerRequirementScope:"Client",inventoryLines:[{partId:approvedPart.id,quantityPerUnit:"2",unit:"pcs",customerRequirementParameterId:"system_voltage"}]};
  await db.query("INSERT INTO operational_records(id,organization_id,department_id,area,record_type,reference,title,created_by,updated_by,fields) VALUES($1,$2,$3,'EHW','BOM','TEST-PROJECT-001-BOM-01','TEST tentative BOM',$4,$4,$5::jsonb)",[projectBomId,org,hd,admin,JSON.stringify(projectBomFields)]);
  let projectBomVersion=(await db.query("SELECT updated_at FROM operational_records WHERE id=$1",[projectBomId])).rows[0].updated_at;
  await assert.rejects(as(admin,()=>db.query("SELECT release_shared_project_bom($1,$2)",[projectBomId,projectBomVersion])),/PROJECT_NOT_COMPLETE/,"an approved baseline and fully costed Purchasing part cannot bypass incomplete lifecycle stages");
  await db.query("UPDATE operational_records SET fields=fields||'{\"completedStages\":[\"HW_01\"]}'::jsonb WHERE id=$1",[projectMasterId]);
  await db.query("INSERT INTO public.tasks(id,organization_id,department_id,record_id,title,created_by) VALUES($1,$2,$3,$4,'TEST open lifecycle task',$5)",[uuid(81),org,hd,projectMasterId,admin]);
  await assert.rejects(as(admin,()=>db.query("SELECT release_shared_project_bom($1,$2)",[projectBomId,projectBomVersion])),/PROJECT_TASKS_REMAIN_OPEN/,"every linked project task must be complete before BOM release");
  await db.query("UPDATE public.tasks SET status='Completed' WHERE id=$1",[uuid(81)]);
  const releasedBom=(await as(admin,()=>db.query("SELECT release_shared_project_bom($1,$2) result",[projectBomId,projectBomVersion]))).rows[0].result;
  assert.equal(releasedBom.recordId,projectBomId,"release RPC returns the same canonical BOM ID");
  const persistedReleasedBom=(await db.query("SELECT status::text,fields->>'bomLifecycleState' lifecycle,fields->>'releaseStatus' release_status,fields->>'customerRequirementSheetId' requirement_id,fields->'inventoryLines' lines FROM operational_records WHERE id=$1",[projectBomId])).rows[0];
  assert.equal(persistedReleasedBom.status,"released");
  assert.equal(persistedReleasedBom.lifecycle,"released");
  assert.equal(persistedReleasedBom.release_status,"Released");
  assert.equal(persistedReleasedBom.requirement_id,partRequirementSheetId,"released BOM retains its exact approved requirement sheet link");
  assert.equal(persistedReleasedBom.lines[0].partId,approvedPart.id,"released BOM line retains its canonical Purchasing-approved Part ID");

  const expenseCatalogue=await loadExpenseCatalogue(admin);
  assert.ok(expenseCatalogue.suppliers.some(supplier=>supplier.id===supplierMasterId),'service settings use the same canonical Supplier master');
  await assert.rejects(loadExpenseCatalogue(viewer),/EXPENSE_SETTINGS_ACCESS_DENIED/,'viewer/client memberships cannot read the service supplier selector');
  const linkedServices=expenseCatalogue.services.map(service=>service.id==='github'?{...service,supplierId:supplierMasterId,provider:'Forged display name'}:service);
  await assert.rejects(as(admin,()=>db.query("SELECT save_expense_catalogue(NULL,$1::jsonb,$2)",[JSON.stringify({categories:expenseCatalogue.categories,purposes:expenseCatalogue.purposes,operationsEnabled:expenseCatalogue.operationsEnabled,services:expenseCatalogue.services.map(service=>service.id==='github'?{...service,supplierId:uuid(33)}:service)}),expenseCatalogue.version])),/EXPENSE_SERVICE_SUPPLIER_INVALID/);
  await as(admin,()=>db.query("SELECT save_expense_catalogue(NULL,$1::jsonb,$2)",[JSON.stringify({categories:expenseCatalogue.categories,purposes:expenseCatalogue.purposes,operationsEnabled:expenseCatalogue.operationsEnabled,services:linkedServices}),expenseCatalogue.version]));
  const savedExpenseCatalogue=await loadExpenseCatalogue(employee);
  const linkedService=savedExpenseCatalogue.services.find(service=>service.id==='github');
  assert.equal(linkedService.supplierId,supplierMasterId,'service catalogue stores the canonical supplier ID');
  assert.equal(linkedService.provider,'TEST approved component supplier','service provider display is derived from the Supplier master');
  await assert.rejects(call(viewer, "allocate", { data: {} }), /FINANCE_AUTHORITY_REQUIRED/);
  await assert.rejects(
    as(employee, () => db.query("select * from business_items")),
    /permission denied/,
  );
  const now = new Date(),
    start = new Date(now.getTime() - 86400000).toISOString().slice(0, 10),
    end = new Date(now.getTime() + 86400000 * 30).toISOString().slice(0, 10);
  await assert.rejects(
    call(admin, "allocate", {
      data: { departmentId: hd, category: "Travel & Transport", allocatedAmount: 1000, currency: "INR" },
    }),
    /INVALID_ALLOCATION/,
  );
  await assert.rejects(
    call(admin, "allocate", { data: {
      departmentId: hd, category: "Unlisted free-text category", allocatedAmount: 1000,
      currency: "INR", periodId: "invalid-category", startDate: start, endDate: end,
    } }),
    /INVALID_ALLOCATION/,
    "allocations accept only the selected department's active Finance categories",
  );
  await assert.rejects(
    call(employee, "request_expense", {
      data: { category: "Travel & Transport", amount: 100, currency: "INR", purpose: "Missing date" },
    }),
    /INVALID_EXPENSE/,
  );
  const validBase={category:"Travel & Transport",amount:100,currency:"INR",purpose:"Customer / Supplier / Site Visit",requiredDate:new Date(Date.now()+86400000).toISOString().slice(0,10)};
  await assert.rejects(call(employee,"request_expense",{data:{...validBase,category:"Unlisted free-text category",requestType:"reimbursement",merchant:"TEST rail",expenseDate:validBase.requiredDate}}),/INVALID_EXPENSE/);
  await assert.rejects(call(employee,"request_expense",{data:{...validBase,requestType:"travel"}}),/APPROVED_EXPENSE_LOCATION_REQUIRED/);
  await assert.rejects(call(employee,"request_expense",{data:{...validBase,requestType:"reimbursement",merchant:"TEST rail"}}),/INVALID_REIMBURSEMENT_DETAILS/);
  await assert.rejects(call(employee,"request_expense",{data:{...validBase,requestType:"purchase",purchaseKind:"goods",itemOrService:"TEST component order"}}),/INVALID_PURCHASE_QUANTITY/);
  const alloc = (
    await call(admin, "allocate", {
      data: {
        departmentId: hd,
        category: "Travel & Transport",
        allocatedAmount: 1000,
        currency: "INR",
        periodId: "test",
        startDate: start,
        endDate: end,
      },
    })
  ).id;
  await assert.rejects(
    call(admin, "allocate", { data: {
      departmentId: uuid(21), category: "Travel & Transport", allocatedAmount: 1000,
      currency: "INR", periodId: "test-client", startDate: start, endDate: end,
    } }),
    /INVALID_DEPARTMENT/,
    "the shared RPC rejects budget allocations for client accounts even if the UI is bypassed",
  );
  await assert.rejects(
    call(admin, "allocate", { data: {
      departmentId: hd, category: "Unlisted free-text category", allocatedAmount: 1000,
      currency: "INR", periodId: "test-invalid-category", startDate: start, endDate: end,
    } }),
    /INVALID_ALLOCATION/,
    "the shared RPC rejects unconfigured allocation categories",
  );
  let allocationRow = (await load(admin)).items.find((i) => i.id === alloc);
  assert.equal(allocationRow.data.status, "Pending_Approval");
  assert.equal(allocationRow.data.approvedBy, undefined, "creator is never recorded as approver");
  await assert.rejects(
    call(admin, "approve_allocation", { id: alloc, version: allocationRow.version, data: {} }),
    /SELF_APPROVAL_DENIED/,
  );
  const requestKey = crypto.randomUUID();
  const payload = {
    data: {
      category: "Travel & Transport",
      amount: 600,
      currency: "INR",
      purpose: "Synthetic test trip",
      requiredDate: end,
      requestType: "reimbursement",
      merchant: "Synthetic rail operator",
      expenseDate: end,
    },
  };
  await assert.rejects(
    call(employee, "request_expense", { data: { ...payload.data, departmentId: qd } }),
    /EXPENSE_DEPARTMENT_OVERRIDE_DENIED/,
    "a department member cannot target a different department through submitted data",
  );
  const adminScopedExpense = (await call(admin, "request_expense", {
    data: { ...payload.data, departmentId: qd, purpose: "TEST QA site reimbursement" },
  })).id;
  assert.equal(
    (await load(admin)).items.find((item) => item.id === adminScopedExpense).departmentId,
    qd,
    "Admin-selected department scope is persisted by the shared mutation",
  );
  const req = (await call(employee, "request_expense", payload, requestKey)).id;
  const raisedActivity = (await as(employee, () => db.query("SELECT public.get_business_item_activity($1) result", [req]))).rows[0].result;
  assert.equal(raisedActivity.length, 1, "a newly raised shared expense has a server-recorded activity row");
  assert.equal(raisedActivity[0].eventType, "raised");
  assert.equal(raisedActivity[0].toStatus, "Pending_Finance");
  await assert.rejects(
    as(qa, () => db.query("SELECT public.get_business_item_activity($1)", [req])),
    /ITEM_UNAVAILABLE/,
    "activity readback uses the same item visibility boundary as the expense itself",
  );
  assert.equal((await call(employee, "request_expense", payload, requestKey)).id, req);
  await assert.rejects(
    call(employee, "request_expense", { data: { ...payload.data, amount: 650 } }, requestKey),
    /RETRY_PAYLOAD_CHANGED/,
  );
  let row = (await load(employee)).items.find((i) => i.id === req);
  assert.equal(row.data.status, "Pending_Finance");
  await assert.rejects(
    call(qa, "add_expense_remark", { id: req, version: row.version, data: { remark: "Unrelated department note" } }),
    /ITEM_UNAVAILABLE/,
    "remarks follow the same request visibility boundary",
  );
  await call(uuid(19), "add_expense_remark", { id: req, version: row.version, data: { remark: "TEST finance review note: receipt is still required" } });
  row = (await load(employee)).items.find((i) => i.id === req);
  const remarkedActivity = (await as(employee, () => db.query("SELECT public.get_business_item_activity($1) result", [req]))).rows[0].result;
  assert.equal(remarkedActivity[0].eventType, "remark");
  assert.equal(remarkedActivity[0].details, "TEST finance review note: receipt is still required");
  await assert.rejects(
    call(qa, "send_back_expense", { id: req, version: row.version, data: { reason: "Need more information" } }),
    /ITEM_UNAVAILABLE/,
    "another department cannot return this expense outside its review authority",
  );
  await assert.rejects(
    call(uuid(19), "send_back_expense", { id: req, version: row.version, data: { reason: "no" } }),
    /REASON_REQUIRED/,
  );
  await call(uuid(19), "send_back_expense", { id: req, version: row.version, data: { reason: "Please add the travel receipt reference" } });
  row = (await load(employee)).items.find((i) => i.id === req);
  assert.equal(row.data.status, "Returned");
  assert.equal(row.data.returnedFromStatus, "Pending_Finance");
  assert.equal(row.data.returnReason, "Please add the travel receipt reference");
  await assert.rejects(
    call(employee, "resubmit_expense", { id: req, version: row.version, data: {} }),
    /EXPENSE_UPDATE_REQUIRED/,
    "a returned expense cannot be resubmitted before its owner edits it",
  );
  await assert.rejects(
    call(employee, "edit_expense", { id: req, version: row.version, data: { amount: 650, category: "Not a configured category", currency: "INR", requiredDate: end, purpose: "Revised TEST site expense" } }),
    /INVALID_EXPENSE_CATEGORY/,
  );
  await call(employee, "edit_expense", { id: req, version: row.version, data: { amount: 650, category: "Travel & Transport", currency: "INR", requiredDate: end, purpose: "Revised TEST site expense" } });
  row = (await load(employee)).items.find((i) => i.id === req);
  assert.equal(row.data.status, "Returned", "editing does not pretend the expense was resubmitted");
  assert.equal(row.data.amount, 650);
  assert.equal(row.data.purpose, "Revised TEST site expense");
  await call(employee, "resubmit_expense", { id: req, version: row.version, data: {} });
  row = (await load(employee)).items.find((i) => i.id === req);
  assert.equal(row.data.status, "Pending_Finance", "resubmission returns to the exact step that asked for changes");
  assert.equal(row.data.returnReason, "Please add the travel receipt reference", "the return reason remains traceable after resubmission");
  const returnedActivity = (await as(employee, () => db.query("SELECT public.get_business_item_activity($1) result", [req]))).rows[0].result;
  assert.deepEqual(returnedActivity.slice(0, 3).map(event => event.eventType), ["resubmitted", "updated", "sent_back"]);
  const cancellationReq = (await call(employee, "request_expense", payload)).id;
  let cancellationRow = (await load(employee)).items.find((i) => i.id === cancellationReq);
  const committedBeforeCancel = Number((await load(admin)).items.find((i) => i.id === alloc).data.committedAmount ?? 0);
  await call(uuid(19), "send_back_expense", { id: cancellationReq, version: cancellationRow.version, data: { reason: "Please clarify the test trip details" } });
  cancellationRow = (await load(employee)).items.find((i) => i.id === cancellationReq);
  assert.equal(cancellationRow.data.status, "Returned");
  const cancellationKey = crypto.randomUUID();
  await assert.rejects(
    call(admin, "cancel_expense", { id: cancellationReq, version: cancellationRow.version, data: { reason: "Not requester" } }),
    /EXPENSE_OWNER_REQUIRED/,
    "Admin review visibility does not grant the right to cancel a request for its owner",
  );
  await assert.rejects(
    call(employee, "cancel_expense", { id: cancellationReq, version: cancellationRow.version, data: { reason: "x" } }),
    /REASON_REQUIRED/,
    "cancellation requires an auditable reason",
  );
  const cancelled = await call(employee, "cancel_expense", { id: cancellationReq, version: cancellationRow.version, data: { reason: "Trip was no longer required" } }, cancellationKey);
  assert.equal(cancelled.id, cancellationReq);
  cancellationRow = (await load(employee)).items.find((i) => i.id === cancellationReq);
  assert.equal(cancellationRow.data.status, "Cancelled");
  assert.equal(cancellationRow.data.cancellationReason, "Trip was no longer required");
  assert.equal(cancellationRow.version, 3);
  const cancelledActivity = (await as(admin, () => db.query("SELECT public.get_business_item_activity($1) result", [cancellationReq]))).rows[0].result;
  assert.equal(cancelledActivity.length, 3, "return and cancellation each append one timeline event");
  assert.equal(cancelledActivity[0].eventType, "cancelled");
  assert.equal(cancelledActivity[0].fromStatus, "Returned");
  assert.equal(cancelledActivity[0].toStatus, "Cancelled");
  assert.equal((await call(employee, "cancel_expense", { id: cancellationReq, version: 2, data: { reason: "Trip was no longer required" } }, cancellationKey)).id, cancellationReq, "retry with the same request ID is idempotent");
  await assert.rejects(
    call(employee, "cancel_expense", { id: cancellationReq, version: cancellationRow.version, data: { reason: "Cancel twice" } }),
    /EXPENSE_CANCELLATION_STATE_DENIED/,
  );
  assert.equal(Number((await load(admin)).items.find((i) => i.id === alloc).data.committedAmount ?? 0), committedBeforeCancel, "cancelling a pending request never changes committed allocation funds");
  assert.ok((await load(admin)).notifications.some((n) => n.itemId === req));
  assert.equal(
    (await load(qa)).notifications.some((n) => n.itemId === req),
    false,
  );
  assert.equal(
    (await load(qa)).items.some((i) => i.id === req),
    false,
  );
  await assert.rejects(
    call(admin, "approve_expense", { id: req, version: row.version, data: { allocationId: alloc } }),
    /EXACT_ACTIVE_ALLOCATION_REQUIRED/,
    "pending allocations cannot fund expense approvals",
  );
  await assert.rejects(
    call(viewer, "approve_allocation", { id: alloc, version: allocationRow.version, data: {} }),
    /ITEM_UNAVAILABLE/,
  );
  await call(uuid(19), "approve_allocation", {
    id: alloc,
    version: allocationRow.version,
    data: {},
  });
  allocationRow = (await load(admin)).items.find((i) => i.id === alloc);
  assert.equal(allocationRow.data.status, "Approved");
  assert.equal(allocationRow.data.approvedBy, mids[uuid(19)]);
  await assert.rejects(
    call(employee, "approve_expense", { id: req, version: row.version, data: {} }),
    /SELF_APPROVAL/,
  );
  await call(admin, "approve_expense", {
    id: req,
    version: row.version,
    data: { allocationId: alloc },
  });
  row = (await load(admin)).items.find((i) => i.id === req);
  assert.equal(row.data.status, "Approved");
  await assert.rejects(
    call(employee, "cancel_expense", { id: req, version: row.version, data: { reason: "After approval" } }),
    /EXPENSE_CANCELLATION_STATE_DENIED/,
    "a requester cannot cancel after the approval gate has committed funds",
  );
  const approvedActivity = (await as(admin, () => db.query("SELECT public.get_business_item_activity($1) result", [req]))).rows[0].result;
  assert.equal(approvedActivity.length, 6, "remark, return, edit, resubmit and approval append one activity row each");
  assert.equal(approvedActivity[0].eventType, "approved");
  assert.equal(approvedActivity[0].fromStatus, "Pending_Finance");
  assert.equal(approvedActivity[0].toStatus, "Approved");
  assert.equal(approvedActivity[0].actorRole, "admin");
  assert.equal((await load(admin)).items.find((i) => i.id === alloc).data.committedAmount, 650);
  await assert.rejects(
    call(hw, "post_expense", {
      id: req,
      version: row.version,
      data: { actualAmount: 500, postingRef: "TEST-01", evidenceRef: "fixture" },
    }),
    /ITEM_UNAVAILABLE/,
  );
  await assert.rejects(
    call(admin, "post_expense", {
      id: req,
      version: row.version,
      data: { actualAmount: 500, postingRef: "TEST-01", evidenceRef: "fixture" },
    }),
    /EXPENSE_EVIDENCE_REQUIRED/,
    "a typed filename is not receipt evidence; settlement requires a verified registered file",
  );
  const evidenceChecksum = "a".repeat(64);
  const evidenceRegistration = await as(admin, async () => (await db.query(
    "SELECT * FROM public.begin_expense_evidence_upload($1,$2,$3,$4,$5)",
    [req, "TEST-receipt.pdf", "application/pdf", 4, evidenceChecksum],
  )).rows[0]);
  assert.equal((await db.query("SELECT public FROM storage.buckets WHERE id='expense-evidence'")).rows[0].public, false,
    "receipt evidence is stored in a private Storage bucket");
  await db.query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('expense-evidence',$1,$2::jsonb)", [
    evidenceRegistration.storage_path,
    JSON.stringify({ size: "4" }),
  ]);
  await assert.rejects(
    as(admin, () => db.query("SELECT public.complete_expense_evidence_upload($1,$2)", [evidenceRegistration.file_id, evidenceChecksum])),
    /permission denied|SERVICE_VERIFICATION_REQUIRED/i,
    "authenticated Finance cannot self-verify uploaded evidence",
  );
  await assert.rejects(
    asService(() => db.query("SELECT public.complete_expense_evidence_upload($1,$2)", [evidenceRegistration.file_id, "b".repeat(64)])),
    /EXPENSE_EVIDENCE_CHECKSUM_MISMATCH/,
    "the trusted verifier must present the registered SHA-256 digest",
  );
  await asService(() => db.query("SELECT public.complete_expense_evidence_upload($1,$2)", [evidenceRegistration.file_id, evidenceChecksum]));
  const verifiedEvidence = await as(admin, async () => (await db.query(
    "SELECT * FROM public.get_expense_evidence_access($1)", [evidenceRegistration.file_id],
  )).rows[0]);
  assert.equal(verifiedEvidence.storage_path, evidenceRegistration.storage_path);
  assert.equal(verifiedEvidence.original_name, "TEST-receipt.pdf");
  await assert.rejects(
    as(hw, () => db.query("SELECT * FROM public.get_expense_evidence_access($1)", [evidenceRegistration.file_id])),
    /EXPENSE_EVIDENCE_UNAVAILABLE/,
    "a different department cannot resolve a verified expense receipt",
  );
  const second = (await call(employee, "request_expense", payload)).id;
  assert.equal((await load(employee)).items.find(i=>i.id===second).data.status,"Pending_Finance");
  await assert.rejects(
    call(admin, "approve_expense", { id: second, version: 1, data: { allocationId: alloc } }),
    /INSUFFICIENT_BUDGET/,
  );
  await call(admin, "post_expense", {
    id: req,
    version: row.version,
    data: { actualAmount: 500, postingRef: "TEST-01", evidenceId: evidenceRegistration.file_id },
  });
  const ledger = (await load(admin)).items.find((i) => i.id === alloc).data;
  assert.equal(ledger.committedAmount, 0);
  assert.equal(ledger.spentAmount, 500);
  const settledExpense = (await load(admin)).items.find((i) => i.id === req);
  assert.equal(settledExpense.data.evidenceFileId, evidenceRegistration.file_id, "settlement persists canonical verified receipt id for Finance readback");
  assert.equal(settledExpense.data.evidenceRef, "TEST-receipt.pdf", "display name comes from the registered uploaded file");
  assert.ok(Number.isFinite(Date.parse(settledExpense.data.postedAt)), "settlement persists its own posting timestamp separately from later record edits");
  await assert.rejects(
    call(admin, "post_expense", {
      id: req,
      version: row.version,
      data: { actualAmount: 500, postingRef: "TEST-01", evidenceId: evidenceRegistration.file_id },
    }),
    /STALE_VERSION/,
  );
  const rejectedAllocationId = (await call(admin, "allocate", { data: {
    departmentId: hd, category: "Travel & Transport", allocatedAmount: 200, currency: "INR",
    periodId: "test-rejected", startDate: start, endDate: end,
  } })).id;
  const rejectedAllocation = (await load(admin)).items.find((i) => i.id === rejectedAllocationId);
  await assert.rejects(
    call(uuid(19), "reject_allocation", { id: rejectedAllocationId, version: rejectedAllocation.version, data: { reason: "no" } }),
    /REASON_REQUIRED/,
  );
  await call(uuid(19), "reject_allocation", { id: rejectedAllocationId, version: rejectedAllocation.version, data: { reason: "TEST allocation not authorized" } });
  assert.equal((await load(admin)).items.find((i) => i.id === rejectedAllocationId).data.status, "Rejected");
  await assert.rejects(call(employee,"request_expense",{data:{...payload.data,requestType:"purchase",purchaseKind:"goods",itemOrService:"TEST unknown supplier",quantity:1,supplierId:uuid(32)}}),/INVALID_SUPPLIER/);
  const purchase=(await call(employee,"request_expense",{data:{...payload.data,requestType:"purchase",purchaseKind:"goods",itemOrService:"TEST sensor evaluation quantity",quantity:4,projectId:projectMasterId,supplierId:supplierMasterId,supplierName:"Forged supplier label"}})).id;
  const savedPurchase=(await load(employee)).items.find(i=>i.id===purchase);
  assert.equal(savedPurchase.data.status,"Pending_Procurement");
  assert.equal(savedPurchase.projectId,projectMasterId,'selected project remains linked to the request');
  assert.equal(savedPurchase.data.supplierId,supplierMasterId,'purchase request preserves the canonical supplier UUID');
  assert.equal(savedPurchase.data.supplierName,'TEST approved component supplier','supplier display snapshot is sourced from the selected canonical record');
  assert.ok((await load(uuid(7))).items.some(i=>i.id===purchase));
  assert.equal((await load(hw)).items.some(i=>i.id===purchase),false);
  await assert.rejects(call(hw,"approve_expense",{id:purchase,version:1,data:{}}),/ITEM_UNAVAILABLE/);
  const procurementItem=(await load(uuid(7))).items.find(i=>i.id===purchase);
  await call(uuid(7),"approve_expense",{id:purchase,version:procurementItem.version,data:{}});
  assert.equal((await load(employee)).items.find(i=>i.id===purchase).data.status,"Pending_Finance");
  const travel = (await call(employee, "request_expense", { data: {
    ...payload.data, requestType: "travel", destination: "forged client text", locationId: approvedLocation.id,
    travelStartDate: end, travelEndDate: end,
    travelTransportEstimate: 750, travelHotelRate: 0, travelHotelNights: 0,
    travelMealRate: 0, travelMealDays: 1, travelLocalRate: 0, travelLocalDays: 1,
  } })).id;
  const service = (await call(employee, "request_expense", { data: {
    ...payload.data, requestType: "purchase", purchaseKind: "service",
    itemOrService: "TEST annual electronics calibration service", serviceCatalogueId: "calibration",
    serviceOwnerId: mids[employee],
  } })).id;
  const employeeItems = (await load(employee)).items;
  assert.equal(employeeItems.find(item => item.id === travel).data.status, "Pending_Finance");
  assert.equal(employeeItems.find(item => item.id === travel).data.locationId,approvedLocation.id,'travel request persists the canonical Location ID');
  assert.equal(employeeItems.find(item => item.id === travel).data.destination,'TEST Pilot Office · Bengaluru','server derives the persisted location label from the selected master');
  assert.equal(employeeItems.find(item => item.id === travel).data.locationCityTier,'metro');
  assert.equal(employeeItems.find(item => item.id === travel).data.travelPolicyBand, 'staff');
  assert.equal(employeeItems.find(item => item.id === travel).data.travelAdvanceCap, 600);
  assert.equal(employeeItems.find(item => item.id === travel).data.policyExceptionStatus, 'Not_Required');
  await createProfileForEmployee(qa, { employeeCode: "TEST-QA-01", email: "qa@example.com", travelBand: "manager" });
  const committedBeforePolicyException = Number((await db.query("SELECT COALESCE(sum((payload->>'committedAmount')::numeric),0) total FROM business_items WHERE organization_id=$1 AND kind='allocation'", [org])).rows[0].total);
  const policyExceptionId = (await call(qa, "request_expense", { data: {
    ...payload.data, requestType: "travel", amount: 700, destination: "TEST exception review trip",
    locationId: approvedLocation.id, travelStartDate: end, travelEndDate: end,
    travelTransportEstimate: 0, travelHotelRate: 6000, travelHotelNights: 1,
    travelMealRate: 0, travelMealDays: 1, travelLocalRate: 0, travelLocalDays: 1,
    travelPolicyExceptionReason: "TEST hotel rate above approved band limit",
  } })).id;
  const pendingException = (await load(qa)).items.find(item => item.id === policyExceptionId);
  assert.equal(pendingException.data.status, "Pending_Policy_Exception");
  assert.equal(pendingException.data.policyExceptionStatus, "Pending");
  assert.ok((await load(uuid(19))).items.some(item => item.id === policyExceptionId), "Finance can read the exception it is asked to review");
  assert.ok((await db.query("SELECT 1 FROM private.business_notifications WHERE item_id=$1 AND recipient_id=$2", [policyExceptionId, mids[uuid(19)]])).rows.length, "Finance receives a notification for a pending policy exception");
  await assert.rejects(call(qa, "approve_travel_exception", { id: policyExceptionId, version: pendingException.version, data: {} }), /FINANCE_AUTHORITY_REQUIRED/);
  await call(uuid(19), "approve_travel_exception", { id: policyExceptionId, version: pendingException.version, data: {} });
  const clearedException = (await load(qa)).items.find(item => item.id === policyExceptionId);
  assert.equal(clearedException.data.policyExceptionStatus, "Approved");
  assert.equal(clearedException.data.status, clearedException.data.policyNormalStatus, "exception approval continues through the original approval path");
  assert.equal(Number((await db.query("SELECT COALESCE(sum((payload->>'committedAmount')::numeric),0) total FROM business_items WHERE organization_id=$1 AND kind='allocation'", [org])).rows[0].total), committedBeforePolicyException, "policy-exception review alone does not reserve additional budget");
  await createProfileForEmployee(uuid(19), { employeeCode: "TEST-FIN-01", email: "finance.lead@example.com", travelBand: "manager" });
  const financeExceptionId = (await call(uuid(19), "request_expense", { data: {
    ...payload.data, requestType: "travel", amount: 700, destination: "TEST finance self-review trip",
    locationId: approvedLocation.id, travelStartDate: end, travelEndDate: end,
    travelTransportEstimate: 0, travelHotelRate: 6000, travelHotelNights: 1,
    travelMealRate: 0, travelMealDays: 1, travelLocalRate: 0, travelLocalDays: 1,
    travelPolicyExceptionReason: "TEST rate above assigned band limit",
  } })).id;
  const financeException = (await load(uuid(19))).items.find(item => item.id === financeExceptionId);
  await assert.rejects(call(uuid(19), "approve_travel_exception", { id: financeExceptionId, version: financeException.version, data: {} }), /SELF_APPROVAL_DENIED/);
  await call(admin, "approve_travel_exception", { id: financeExceptionId, version: financeException.version, data: {} });
  await createProfileForEmployee(fw, { employeeCode: "TEST-FW-01", email: "fw@example.com", travelBand: "staff" });
  const rejectedExceptionId = (await call(fw, "request_expense", { data: {
    ...payload.data, requestType: "travel", amount: 700, destination: "TEST rejected exception trip",
    locationId: approvedLocation.id, travelStartDate: end, travelEndDate: end,
    travelTransportEstimate: 0, travelHotelRate: 6000, travelHotelNights: 1,
    travelMealRate: 0, travelMealDays: 1, travelLocalRate: 0, travelLocalDays: 1,
    travelPolicyExceptionReason: "TEST rate above assigned band limit",
  } })).id;
  const rejectedException = (await load(fw)).items.find(item => item.id === rejectedExceptionId);
  await assert.rejects(call(uuid(19), "reject_travel_exception", { id: rejectedExceptionId, version: rejectedException.version, data: { reason: "" } }), /REASON_REQUIRED/);
  await call(uuid(19), "reject_travel_exception", { id: rejectedExceptionId, version: rejectedException.version, data: { reason: "TEST exception does not meet company policy" } });
  const savedRejectedException = (await load(fw)).items.find(item => item.id === rejectedExceptionId);
  assert.equal(savedRejectedException.data.status, "Rejected");
  assert.equal(savedRejectedException.data.policyExceptionStatus, "Rejected");
  assert.equal(savedRejectedException.data.policyExceptionDecisionReason, "TEST exception does not meet company policy");
  await assert.rejects(call(employee, "request_expense", { data: {
    ...payload.data, requestType: "travel", locationId: approvedLocation.id,
    travelStartDate: end, travelEndDate: end,
    travelTransportEstimate: 750, travelHotelRate: 0, travelHotelNights: 0,
    travelMealRate: 0, travelMealDays: 1, travelLocalRate: 0, travelLocalDays: 1,
  } }), /ACTIVE_TRAVEL_ADVANCE_EXISTS/, "an active one-open-advance policy blocks a second unsettled advance");
  assert.equal(employeeItems.find(item => item.id === service).data.status, "Pending_Procurement");
  assert.equal(employeeItems.find(item => item.id === service).data.serviceCatalogueId, "calibration");
  assert.equal(employeeItems.find(item => item.id === service).data.serviceCatalogueName, "Equipment calibration & maintenance");
  assert.equal(employeeItems.find(item => item.id === service).data.serviceOwnerId, mids[employee], "service request stores the canonical responsible employee ID");
  assert.equal(employeeItems.find(item => item.id === service).data.serviceOwnerName, "member", "service owner label is resolved from the organization member record");
  await assert.rejects(call(employee, "request_expense", { data: {
    ...payload.data, requestType: "purchase", purchaseKind: "service",
    itemOrService: "TEST unknown service", serviceCatalogueId: "unknown",
  } }), /EXPENSE_SERVICE_CATALOGUE_ENTRY_REQUIRED/);
  await assert.rejects(call(employee, "request_expense", { data: {
    ...payload.data, requestType: "purchase", purchaseKind: "service",
    itemOrService: "TEST service missing owner", serviceCatalogueId: "calibration",
  } }), /SERVICE_OWNER_REQUIRED/);
  await assert.rejects(call(employee, "request_expense", { data: {
    ...payload.data, requestType: "purchase", purchaseKind: "service",
    itemOrService: "TEST service cross-department owner", serviceCatalogueId: "calibration",
    serviceOwnerId: mids[qa],
  } }), /SERVICE_OWNER_DEPARTMENT_MISMATCH/);
  const procurementItems = (await load(uuid(7))).items;
  assert.equal(procurementItems.some(item => item.id === travel), false);
  const serviceForReview = procurementItems.find(item => item.id === service);
  assert.equal(serviceForReview.data.serviceCatalogueName, "Equipment calibration & maintenance");
  assert.equal(serviceForReview.data.serviceOwnerId, mids[employee], "Procurement receives the linked responsible employee");
  assert.equal(serviceForReview.data.serviceOwnerName, "member", "Procurement sees the canonical employee label snapshot");
  await call(uuid(7), "approve_expense", { id: service, version: serviceForReview.version, data: {} });
  const forwardedService = (await load(employee)).items.find(item => item.id === service);
  assert.equal(forwardedService.data.status, "Pending_Finance");
  assert.equal(forwardedService.data.serviceCatalogueId, "calibration");
  const linkedServiceRequest = (await call(employee, "request_expense", { data: {
    ...payload.data, requestType: "purchase", purchaseKind: "service",
    itemOrService: "TEST annual GitHub subscription", serviceCatalogueId: "github",
    serviceOwnerId: mids[employee],
    supplierId: supplierMasterId, supplierName: "Forged supplier label", projectId: projectMasterId,
  } })).id;
  const linkedServiceEmployeeView = (await load(employee)).items.find(item => item.id === linkedServiceRequest);
  assert.equal(linkedServiceEmployeeView.projectId, projectMasterId, "service request retains the selected canonical Project ID");
  assert.equal(linkedServiceEmployeeView.data.serviceCatalogueId, "github");
  assert.equal(linkedServiceEmployeeView.data.serviceCatalogueName, "GitHub subscription");
  assert.equal(linkedServiceEmployeeView.data.supplierId, supplierMasterId, "catalogue service retains the canonical Supplier ID");
  assert.equal(linkedServiceEmployeeView.data.supplierName, "TEST approved component supplier", "current Supplier master overrides a submitted display label");
  const linkedServiceProcurementView = (await load(uuid(7))).items.find(item => item.id === linkedServiceRequest);
  assert.equal(linkedServiceProcurementView.projectId, projectMasterId, "Procurement receives the Project relationship");
  assert.equal(linkedServiceProcurementView.data.supplierId, supplierMasterId, "Procurement receives the same canonical Supplier ID");
  await call(uuid(7), "approve_expense", { id: linkedServiceRequest, version: linkedServiceProcurementView.version, data: {} });
  const linkedServiceAfterForward = (await load(employee)).items.find(item => item.id === linkedServiceRequest);
  assert.equal(linkedServiceAfterForward.projectId, projectMasterId, "Project relationship survives the Procurement-to-Finance handoff");
  assert.equal(linkedServiceAfterForward.data.supplierId, supplierMasterId, "Supplier relationship survives the Procurement-to-Finance handoff");
  assert.equal(linkedServiceAfterForward.data.serviceCatalogueId, "github", "service catalogue identity survives the handoff");
  const departmentService = (id, name) => ({
    id, name, category: "Maintenance & Calibration", provider: "",
    cycle: "Annual", owner: "Department lead",
  });
  await db.query(
    "INSERT INTO private.expense_catalogues(organization_id,scope,value,updated_by) VALUES ($1,$2,$3::jsonb,$6),($1,$4,$5::jsonb,$6)",
    [org, hd, JSON.stringify({ services: [departmentService("ehw-calibration", "EHW calibration")] }),
      qd, JSON.stringify({ services: [departmentService("qa-calibration", "QA calibration")] }), admin],
  );
  const departmentRequest = {
    ...payload.data, requestType: "purchase", purchaseKind: "service",
    itemOrService: "TEST calibration request", departmentId: hd, serviceOwnerId: mids[employee],
  };
  const hardwareService = (await call(hw, "request_expense", {
    data: { ...departmentRequest, serviceCatalogueId: "ehw-calibration" },
  })).id;
  assert.equal((await load(hw)).items.find(item => item.id === hardwareService).data.serviceCatalogueName, "EHW calibration");
  await assert.rejects(call(hw, "request_expense", {
    data: { ...departmentRequest, departmentId: qd, serviceCatalogueId: "qa-calibration" },
  }), /EXPENSE_DEPARTMENT_OVERRIDE_DENIED/,
  "a department lead cannot change the expense department to reach another catalogue");
  const ticket = (
    await call(employee, "ticket_create", {
      data: {
        subject: "Synthetic laptop issue",
        description: "Synthetic battery fault",
        priority: "Normal",
        category: "IT",
      },
    })
  ).id;
  assert.equal(
    (await load(qa)).items.some((i) => i.id === ticket),
    false,
  );
  await assert.rejects(call(employee, "ticket_dispatch_help", { data: { ticketId: ticket, departmentCode: "QA", summary: "Please inspect this synthetic fault" } }), /SERVICE_AUTHORITY_REQUIRED/);
  const helpRequest = (await call(uuid(8), "ticket_dispatch_help", { data: { ticketId: ticket, departmentCode: "QA", summary: "Please inspect this synthetic fault" } })).id;
  const qaHelp = (await load(qa)).items.find(i => i.id === helpRequest);
  assert.ok(qaHelp, "the receiving department lead sees the dispatched help request");
  assert.ok((await load(qa)).notifications.some(n => n.itemId === helpRequest), "the receiving department lead gets a shared workspace notification");
  assert.equal((await load(qa)).items.some(i => i.id === ticket), false, "the receiving department cannot read the original ticket");
  assert.equal(qaHelp.projectId, null, "the help request does not expose the source project link");
  assert.equal("replies" in qaHelp.data, false, "the limited help item does not copy ticket replies");
  assert.equal("assetId" in qaHelp.data, false, "the limited help item does not copy asset links");
  await assert.rejects(call(fw, "ticket_help_response", { id: helpRequest, version: qaHelp.version, data: { response: "Synthetic findings" } }), /ITEM_UNAVAILABLE/);
  await call(qa, "ticket_help_response", { id: helpRequest, version: qaHelp.version, data: { response: "Synthetic QA inspection completed; no production action taken." } });
  const respondedHelp = (await load(uuid(8))).items.find(i => i.id === helpRequest);
  assert.equal(respondedHelp.data.status, "Responded");
  assert.equal((await load(uuid(8))).items.find(i => i.id === ticket).data.replies.length, 0, "department response remains separate from the ticket's private thread");
  await call(uuid(8), "ticket_help_close", { id: helpRequest, version: respondedHelp.version, data: {} });
  assert.equal((await load(uuid(8))).items.find(i => i.id === helpRequest).data.status, "Closed");
  await assert.rejects(
    call(admin, "ticket_status", { id: ticket, version: 1, data: {} }),
    /INVALID_TICKET_TRANSITION/,
  );
  assert.equal((await load(employee)).items.find((i) => i.id === ticket).data.status, "Open");
  const clientTicket = (
    await call(viewer, "ticket_create", {
      data: {
        subject: "Synthetic client issue",
        description: "Synthetic field issue",
        priority: "High",
        category: "Service",
      },
    })
  ).id;
  await call(admin, "ticket_reply", {
    id: clientTicket,
    version: 1,
    data: { message: "Private synthetic diagnostics", isInternalNote: true },
  });
  assert.equal(
    (await load(viewer)).items.find((i) => i.id === clientTicket).data.replies.length,
    0,
  );
  await assert.rejects(
    call(viewer, "ticket_status", { id: clientTicket, version: 2, data: { status: "Assigned" } }),
    /SERVICE_AUTHORITY/,
  );
  const template = (
    await call(admin, "publish_template", {
      data: {
        type: "form",
        title: "Synthetic feedback",
        isAnonymous: true,
        audienceIds: [mids[employee]],
        dueDate: end,
        questions: [{ id: "yes", label: "Ready?", type: "boolean", required: true }],
      },
    })
  ).id;
  row = (await load(employee)).items.find(
    (i) => i.kind === "assignment" && i.data.templateId === template,
  );
  await call(employee, "submit_assignment", {
    id: row.id,
    version: row.version,
    data: { answers: { yes: false } },
  });
  assert.equal((await load(employee)).items.find((i) => i.id === row.id).data.status, "Completed");
  const response = await db.query(
    "select member_id,assignment_id,answers from private.business_answers where template_id=$1",
    [template],
  );
  assert.equal(response.rows[0].member_id, null);
  assert.equal(response.rows[0].assignment_id, null);
  const stats = (await load(admin)).surveyResults.find((s) => s.template_id === template);
  assert.equal(stats.answers, null);
  const training = (
    await call(admin, "publish_template", {
      data: {
        type: "training",
        title: "Synthetic safety review",
        audienceIds: [mids[employee]],
        dueDate: end,
        cadenceDays: 7,
        questions: [
          { id: "review", label: "Reviewed the material?", type: "boolean", required: true },
        ],
      },
    })
  ).id;
  let trainingRow = (await load(employee)).items.find(
    (i) => i.kind === "assignment" && i.data.templateId === training,
  );
  await assert.rejects(
    call(employee, "submit_assignment", {
      id: trainingRow.id,
      version: trainingRow.version,
      data: { answers: {} },
    }),
    /REQUIRED_ANSWER/,
  );
  await call(employee, "submit_assignment", {
    id: trainingRow.id,
    version: trainingRow.version,
    data: { answers: { review: true } },
  });
  trainingRow = (await load(employee)).items.find((i) => i.id === trainingRow.id);
  assert.equal(trainingRow.data.status, "Submitted");
  await assert.rejects(
    call(employee, "review_training", {
      id: trainingRow.id,
      version: trainingRow.version,
      data: { evidenceRef: "denied" },
    }),
    /TRAINING_REVIEW/,
  );
  await call(admin, "review_training", {
    id: trainingRow.id,
    version: trainingRow.version,
    data: { evidenceRef: "TEST-ATTENDANCE-01" },
  });
  await db.query("update business_items set created_at=now()-interval '8 days' where id=$1", [
    training,
  ]);
  await load(employee);
  await load(employee);
  assert.equal(
    (
      await db.query(
        "select count(*) n from business_items where kind='assignment' and payload->>'templateId'=$1",
        [training],
      )
    ).rows[0].n,
    2,
  );
  await assert.rejects(
    as(employee, () => db.query("select private.business_schedule_all()")),
    /permission denied/,
  );
  // Real projects retain original IDs. Private source notes never enter common coordination.
  async function original(user, action, payload) {
    return as(
      user,
      async () =>
        (
          await db.query("select mutate_shared_test_workspace($1,$2::jsonb,$3) result", [
            action,
            JSON.stringify(payload),
            crypto.randomUUID(),
          ])
        ).rows[0].result,
    );
  }
  const project = (
    await original(admin, "create_project", { title: "Project Alpha", reference: "HLPL-TEST-A" })
  ).id;
  const sparse = (
    await original(admin, "create_project", { title: "Project Sparse", reference: "HLPL-TEST-B" })
  ).id;
  const source = (
    await original(hw, "create_record", {
      project_id: project,
      title: "Private source title",
      reference: "HLPL-TEST-A-EHW",
      record_type: "Specification",
      fields: {
        revision: "01",
        scope: "Private detailed requirements",
        coordinationSummary: "Hardware input pending",
      },
    })
  ).id;
  await original(qa, "create_record", {
    project_id: project,
    title: "QA review",
    reference: "HLPL-TEST-A-QA",
    record_type: "Review",
    fields: { revision: "01", dependsOn: source },
  });
  const originalSnapshot=await as(hw,async()=>(await db.query('select get_shared_test_workspace() result')).rows[0].result);
  const originalSource=originalSnapshot.records.find(r=>r.id===source);
  await original(hw,'update_record',{record_id:source,expected_updated_at:originalSource.updated_at,fields:{...originalSource.fields,scope:'Private detailed requirements'},notes:'Synthetic edited note'});
  assert.equal((await db.query('select notes from operational_records where id=$1',[source])).rows[0].notes,'Synthetic edited note');
  const priorityTask=(await original(hw,'create_task',{project_id:project,title:'Synthetic critical task',priority:'Critical',assignee_id:mids[employee]})).id;
  let savedTask=(await db.query('select * from tasks where id=$1',[priorityTask])).rows[0];
  assert.equal(savedTask.priority,'Critical');
  await original(employee,'update_task',{id:priorityTask,status:'In review',expected_updated_at:savedTask.updated_at});
  savedTask=(await db.query('select * from tasks where id=$1',[priorityTask])).rows[0];
  await assert.rejects(original(employee,'update_task',{id:priorityTask,status:'Complete',expected_updated_at:savedTask.updated_at}),/USE_LINKED_REVIEW_RECORD/);
  const coordination = await as(
    qa,
    async () => (await db.query("select get_project_coordination() result")).rows[0].result,
  );
  assert.equal(
    coordination.records.find((r) => r.id === source).fields.scope,
    "Hardware input pending",
  );
  assert.equal(coordination.records.find((r) => r.id === source).fields.projectId, project);
  assert.ok(!JSON.stringify(coordination).includes("Private detailed requirements"));
  assert.ok(coordination.records.some((r) => r.id === sparse));
  await assert.rejects(
    as(viewer, () => db.query("select get_project_coordination()")),
    /COORDINATION_ACCESS/,
  );
  const chan = (
    await call(admin, "channel_create", {
      data: { name: "Synthetic private team", memberIds: [mids[admin], mids[employee]] },
    })
  ).id;
  assert.equal(
    (await load(qa)).items.some((i) => i.id === chan),
    false,
  );
  await assert.rejects(
    call(qa, "send_message", { data: { channelId: chan, text: "denied" } }),
    /CHANNEL_OR_MESSAGE_DENIED/,
  );
  await assert.rejects(
    call(employee, "send_message", {
      data: {
        channelId: chan,
        text: "Invalid poll",
        poll: { question: "Choose", options: ["A", "B"] },
      },
    }),
    /INVALID_POLL/,
  );
  const msg = (
    await call(employee, "send_message", {
      data: {
        channelId: chan,
        text: "Synthetic poll",
        poll: { question: "Choose", options: ["A", "B"], closesAt: "2099-01-01T00:00:00Z" },
      },
    })
  ).id;
  await call(employee, "poll_vote", { id: msg, version: 1, data: { choice: 0 } });
  await call(employee, "poll_vote", { id: msg, version: 1, data: { choice: 1 } });
  assert.equal(
    (await db.query("select count(*) n from private.business_votes where message_id=$1", [msg]))
      .rows[0].n,
    1,
  );
  await db.query(
    "update business_items set payload=jsonb_set(payload,'{poll,closesAt}', '\"2000-01-01T00:00:00Z\"') where id=$1",
    [msg],
  );
  await assert.rejects(
    call(employee, "poll_vote", { id: msg, version: 1, data: { choice: 0 } }),
    /POLL_CLOSED/,
  );
});
