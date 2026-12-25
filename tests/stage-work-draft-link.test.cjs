const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Stage Work fetches only the selected project and stage drafts and keeps draft status distinct', () => {
  const workspaceSource = fs.readFileSync(path.resolve(__dirname, '../src/components/DepartmentProjectWorkspace.tsx'), 'utf8');
  const querySource = fs.readFileSync(path.resolve(__dirname, '../src/lib/shared-stage-drafts.functions.ts'), 'utf8');
  assert.match(workspaceSource, /getSharedStageDraftDocuments/);
  assert.match(workspaceSource, /queryKey: \["shared-stage-draft-documents"/);
  assert.match(workspaceSource, /document\.project_id === project\?\.id && \(document\.project_stage\?\.toUpperCase\(\) === stageWorkCode\.toUpperCase\(\)/);
  assert.match(workspaceSource, /aria-label="Stage deliverables"/);
  assert.match(workspaceSource, /aria-label="Saved stage drafts"/);
  assert.match(workspaceSource, /Draft \/ unissued/);
  assert.match(workspaceSource, /Open draft in Vault/);
  assert.match(querySource, /\.eq\("metadata->>projectId", data\.projectId\)/);
  assert.match(querySource, /\.eq\("metadata->draftSnapshot->>projectStage", data\.stageCode\)/);
  assert.match(querySource, /\.limit\(50\)/);
});
