const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('organization department settings use searchable ID-backed lead and workspace selectors', () => {
  const source = fs.readFileSync('src/components/SharedDepartmentConfiguration.tsx', 'utf8');
  assert.match(source, /SharedMasterSelect label="department lead"[\s\S]*?value:l\.id/);
  assert.match(source, /leadMemberId:value&&value!=='__unassigned__'\?value:null/);
  assert.match(source, /SharedMasterSelect label="main workspace department"[\s\S]*?value:d\.id/);
  assert.match(source, /workspaceDepartmentId:value&&value!=='__own_workspace__'\?value:null/);
  assert.doesNotMatch(source, /Department lead<select|Main workspace<select/);
});

test('department role setup searches canonical department IDs and keeps member assignments multi-select', () => {
  const source = fs.readFileSync('src/components/SharedDepartmentRoleConfiguration.tsx', 'utf8');
  assert.match(source, /SharedMasterSelect label="role department"[\s\S]*?value:d\.id/);
  assert.match(source, /memberIds\.includes\(m\.id\)/);
  assert.match(source, /memberIds:e\.target\.checked\?\[\.\.\.draft\.memberIds,m\.id\]/);
  assert.doesNotMatch(source, /Department<select required/);
});
