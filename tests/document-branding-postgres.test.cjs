const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {test} = require("node:test");

test("Organization branding is versioned, auditable, and isolated by membership", async () => {
  const {PGlite} = await import("@electric-sql/pglite");
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA private;
      CREATE SCHEMA auth;
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE TABLE organizations(id uuid PRIMARY KEY);
      CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE TABLE documents(id int PRIMARY KEY, organization_id uuid, metadata jsonb);
      CREATE TABLE audit_events(organization_id uuid,actor_id uuid,entity_type text,entity_id uuid,action text,detail jsonb);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
        'SELECT nullif(current_setting(''test.user'',true),'''')::uuid';
      CREATE FUNCTION resolve_test_membership()
        RETURNS TABLE(membership_id uuid,organization_id uuid,is_client boolean,role text)
        LANGUAGE sql STABLE AS
        'SELECT auth.uid(),current_setting(''test.org'')::uuid,current_setting(''test.role'')=''viewer'',current_setting(''test.role'')';
    `);
    const primary = "00000000-0000-4000-8000-000000000001";
    const other = "00000000-0000-4000-8000-000000000002";
    await db.query("INSERT INTO organizations VALUES($1),($2)", [primary, other]);
    await db.query("INSERT INTO auth.users VALUES($1)", [primary]);
    await db.exec(fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261214000100_organization_document_branding.sql"), "utf8"));

    await db.exec(fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261214000200_stamp_approved_document_branding.sql"), "utf8"));

    const settings = {
      companyName: "Synthetic Entity", logoBadge: "TEST", accreditationMarks: "",
      techCenter: "", plantLocation: "", confidentialityNotice: "Internal", complianceFooter: "",
    };
    const selectMembership = (organization, role) => db.query(
      "SELECT set_config('test.user',$1,false),set_config('test.org',$2,false),set_config('test.role',$3,false)",
      [primary, organization, role],
    );
    const read = async () => (await db.query("SELECT get_organization_document_branding() AS branding")).rows[0].branding;
    const publish = async (version, value = settings) => (await db.query(
      "SELECT publish_organization_document_branding($1,$2::jsonb) AS branding", [version, JSON.stringify(value)],
    )).rows[0].branding;

    await selectMembership(primary, "admin");
    assert.equal(await read(), null);
    assert.equal((await publish(0)).version, 1);
    await assert.rejects(publish(0), /STALE_DOCUMENT_BRANDING/);
    await assert.rejects(publish(1, {...settings, logoImage: "https://example.test/logo.png"}), /INVALID_DOCUMENT_BRANDING/);
    assert.equal((await publish(1, {...settings, companyName: "Updated Synthetic Entity"})).version, 2);
    await selectMembership(primary, "department_lead");
    assert.equal((await read()).settings.companyName, "Updated Synthetic Entity");
    await assert.rejects(publish(2), /DOCUMENT_BRANDING_ADMIN_REQUIRED/);
    await selectMembership(primary, "viewer");
    await assert.rejects(read(), /DOCUMENT_BRANDING_READ_DENIED/);
    await selectMembership(other, "admin");
    assert.equal(await read(), null);

    const register = async (id, organization) => {
      const posted = {
        scope: "internal",
        draftSnapshot: {templateType: "HSI", requirementBaseline: {version: 43}, branding: {companyName: "Unapproved"}, brandingVersion: 999},
      };
      const result = await db.query("INSERT INTO documents VALUES($1,$2,$3::jsonb) RETURNING metadata", [id, organization, JSON.stringify(posted)]);
      return result.rows[0].metadata.draftSnapshot;
    };
    const approvedDraft = await register(1, primary);
    assert.equal(approvedDraft.branding.companyName, "Updated Synthetic Entity");
    assert.equal(approvedDraft.brandingVersion, 2);
    assert.equal((await register(2, other)).brandingVersion, undefined);
    await assert.rejects(db.query("UPDATE documents SET metadata = metadata #- '{draftSnapshot,brandingVersion}' WHERE id = 1"), /DOCUMENT_BRANDING_SNAPSHOT_IMMUTABLE/);
    await db.query("UPDATE documents SET metadata = metadata || '{\"uploadVerified\":true}'::jsonb WHERE id = 1");
    await selectMembership(primary, "admin");
    assert.equal((await publish(2, {...settings,companyName:"Next Synthetic Entity"})).version, 3);
    const retained = (await db.query("SELECT metadata FROM documents WHERE id = 1")).rows[0].metadata.draftSnapshot;
    assert.equal(retained.brandingVersion, 2);
    assert.equal((await register(3, primary)).brandingVersion,3);

    const audit = await db.query("SELECT detail FROM audit_events ORDER BY (detail->>'version')::int");
    assert.deepEqual(audit.rows.map(row => row.detail.version), [1, 2, 3]);
  } finally {
    await db.close();
  }
});
