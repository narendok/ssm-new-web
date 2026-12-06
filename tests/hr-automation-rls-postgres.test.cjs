const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { PGlite } = require("@electric-sql/pglite");

const root = path.resolve(__dirname, "..");
const migration = fs.readFileSync(
  path.join(root, "supabase/migrations/20261202223835_hr_automation_flow.sql"),
  "utf8",
);
const helperGrantsMigration = fs.readFileSync(
  path.join(root, "supabase/migrations/20261203051027_hr_automation_helper_authenticated_only.sql"),
  "utf8",
);
const canonicalLeadMigration = fs.readFileSync(
  path.join(root, "supabase/migrations/20261204130000_hr_automation_canonical_lead_authorization.sql"),
  "utf8",
);
const uuid = (value) => `20000000-0000-4000-8000-${String(value).padStart(12, "0")}`;

test("HR automation allows the canonical HR lead pointer without a role assignment and denies other departments", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    CREATE TABLE public.departments (
      id uuid PRIMARY KEY,
      organization_id uuid NOT NULL,
      code text NOT NULL,
      active boolean NOT NULL,
      lead_member_id uuid
    );
    CREATE TABLE public.organization_members (
      id uuid PRIMARY KEY,
      organization_id uuid NOT NULL,
      user_id uuid REFERENCES auth.users(id),
      role text NOT NULL,
      active boolean NOT NULL
    );
    CREATE TABLE public.department_roles (
      id uuid PRIMARY KEY,
      organization_id uuid NOT NULL,
      department_id uuid REFERENCES public.departments(id),
      active boolean NOT NULL
    );
    CREATE TABLE public.department_role_assignments (
      member_id uuid REFERENCES public.organization_members(id),
      role_id uuid REFERENCES public.department_roles(id),
      active boolean NOT NULL
    );
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets (
      id text PRIMARY KEY,
      name text NOT NULL,
      public boolean NOT NULL,
      file_size_limit bigint,
      allowed_mime_types text[]
    );
    CREATE TABLE storage.objects (id uuid DEFAULT gen_random_uuid(), bucket_id text, name text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  `);
  await db.exec(migration);
  await db.exec(helperGrantsMigration);
  await db.exec(canonicalLeadMigration);
  const helperGrants = await db.query(`
    SELECT has_function_privilege('anon', 'public.is_hr_automation_admin()', 'EXECUTE') AS anon_can_execute,
           has_function_privilege('authenticated', 'public.is_hr_automation_admin()', 'EXECUTE') AS authenticated_can_execute
  `);
  assert.equal(helperGrants.rows[0].anon_can_execute, false, "anonymous users cannot call the SECURITY DEFINER HR authorization helper");
  assert.equal(helperGrants.rows[0].authenticated_can_execute, true, "authenticated HR policy checks retain execute access");
  await db.exec("GRANT USAGE ON SCHEMA public TO authenticated; GRANT INSERT, SELECT ON public.hr_activity_logs TO authenticated;");

  const hrUser = uuid(1);
  const otherUser = uuid(2);
  const hrMember = uuid(11);
  const otherMember = uuid(12);
  const hrDept = uuid(21);
  const engineeringDept = uuid(22);
  const hrRole = uuid(31);
  const engineeringRole = uuid(32);
  await db.query("INSERT INTO auth.users VALUES ($1, 'hr@example.test'), ($2, 'eng@example.test')", [hrUser, otherUser]);
  const organizationId = uuid(99);
  await db.query(
    "INSERT INTO public.departments VALUES ($1,$3,'HR',true,$4), ($2,$3,'EHW',true,$5)",
    [hrDept, engineeringDept, organizationId, hrMember, otherMember],
  );
  await db.query("INSERT INTO public.organization_members VALUES ($1,$3,$4,'department_lead',true),($2,$3,$5,'department_lead',true)", [hrMember, otherMember, organizationId, hrUser, otherUser]);
  await db.query("INSERT INTO public.department_roles VALUES ($1,$3,$4,true),($2,$3,$5,true)", [hrRole, engineeringRole, organizationId, hrDept, engineeringDept]);
  await db.query("INSERT INTO public.department_role_assignments VALUES ($1,$3,true),($2,$4,true)", [hrMember, otherMember, hrRole, engineeringRole]);

  // The deployment fix must honor the same canonical department lead pointer
  // used by the portal, even when no explicit role assignment is present.
  await db.query("UPDATE public.department_role_assignments SET active=false WHERE member_id=$1", [hrMember]);

  await db.exec("SET ROLE authenticated");
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [hrUser]);
  const canonicalLeadAccess = await db.query("SELECT public.is_hr_automation_admin() AS allowed");
  assert.equal(canonicalLeadAccess.rows[0].allowed, true, "the active canonical HR lead can manage HR automation without a duplicate role assignment");
  const inserted = await db.query(
    "INSERT INTO public.hr_activity_logs (actor_id, actor_email, action_type, entity_type, summary) VALUES ($1,'hr@example.test','vacancy_created','vacancy','Created test vacancy') RETURNING action_type",
    [hrUser],
  );
  assert.equal(inserted.rows[0].action_type, "vacancy_created");

  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [otherUser]);
  const nonHrLeadAccess = await db.query("SELECT public.is_hr_automation_admin() AS allowed");
  assert.equal(nonHrLeadAccess.rows[0].allowed, false, "an Engineering lead cannot manage HR automation");
  await assert.rejects(
    db.query(
      "INSERT INTO public.hr_activity_logs (actor_id, actor_email, action_type, entity_type, summary) VALUES ($1,'eng@example.test','vacancy_created','vacancy','Should be denied')",
      [otherUser],
    ),
    /row-level security policy/,
  );
  await db.exec("RESET ROLE");
  const saved = await db.query("SELECT count(*)::int AS count FROM public.hr_activity_logs");
  assert.equal(saved.rows[0].count, 1);
});
