const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('saved project-baseline stages get review controls without a legacy warning', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/components/DepartmentProjectWorkspace.tsx'), 'utf8');
  assert.match(source, /currentStageIsInSavedBaseline = Boolean\([\s\S]*?\.stages\.some\([\s\S]*?stage\.code === currentStageCode/);
  assert.match(source, /props\.onRequestStageReview && track && \(currentStageIsInSavedBaseline \|\| CANONICAL_STAGE_TEMPLATES\.some/);
  assert.match(source, /!currentStageIsInSavedBaseline && !CANONICAL_STAGE_TEMPLATES\.some/);
});
