const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

test('engineering source revisions require fresh review without changing approval history', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE SCHEMA private;
    CREATE TYPE portal_record_status AS ENUM ('draft','in_review','approved','released','frozen');
    CREATE TYPE approval_outcome AS ENUM ('pending','approved','rejected','returned');
    CREATE TABLE operational_records (id int PRIMARY KEY, record_type text, status portal_record_status, fields jsonb);
    CREATE TABLE approvals (id int PRIMARY KEY, record_id int, outcome approval_outcome, evidence_revision text);
    INSERT INTO operational_records VALUES (1,'Firmware release','approved','{"revision":"01"}'),
      (2,'Fixture wiring','in_review','{"revision":"01"}'), (3,'Project','approved','{"revision":"01"}'),
      (4,'Station qualification review','approved','{"revision":"01"}'),(5,'Station calibration review','approved','{"revision":"01"}'),
      (6,'Test specification','approved','{"revision":"01"}'),(7,'Test limits','released','{"revision":"01"}');
    INSERT INTO approvals VALUES (1,1,'approved','01'),(2,2,'pending','01'),(3,1,'pending','02'),(4,4,'pending','01'),(5,6,'pending','01');
  `);
  const migration = join(__dirname, '..', 'supabase', 'migrations', '20261213120000_recheck_engineering_source_revision_approval.sql');
  await db.exec(readFileSync(migration, 'utf8'));
  await db.exec(readFileSync(join(__dirname, '..', 'supabase', 'migrations', '20261213123000_review_station_evidence_revisions.sql'), 'utf8'));
  await db.exec(readFileSync(join(__dirname, '..', 'supabase', 'migrations', '20261213123500_review_test_specification_revisions.sql'), 'utf8'));
  await db.exec(`UPDATE operational_records SET fields = '{"revision":"02"}'`);
  const statuses = await db.query('SELECT status FROM operational_records ORDER BY id');
  assert.deepEqual(statuses.rows.map(row => row.status), ['draft', 'draft', 'approved', 'draft', 'draft', 'draft', 'draft']);
  await assert.rejects(db.exec("UPDATE approvals SET outcome='approved' WHERE id=2"), /ENGINEERING_SOURCE_REVIEW_REVISION_CHANGED/);
  await assert.rejects(db.exec("UPDATE approvals SET outcome='approved' WHERE id=4"), /ENGINEERING_SOURCE_REVIEW_REVISION_CHANGED/);
  await assert.rejects(db.exec("UPDATE approvals SET outcome='approved' WHERE id=5"), /ENGINEERING_SOURCE_REVIEW_REVISION_CHANGED/);
  await db.exec("UPDATE approvals SET outcome='approved' WHERE id=3");
  await db.exec("UPDATE operational_records SET status='approved', fields=fields || '{\"verification_status\":\"Approved\"}' WHERE id=1");
  const approvals = await db.query('SELECT outcome FROM approvals ORDER BY id');
  const current = await db.query('SELECT status FROM operational_records WHERE id=1');
  assert.deepEqual(approvals.rows.map(row => row.outcome), ['approved', 'pending', 'approved', 'pending', 'pending']);
  assert.equal(current.rows[0].status, 'approved');
});
