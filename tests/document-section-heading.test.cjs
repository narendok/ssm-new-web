const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const filename = path.resolve(__dirname, '../src/lib/document-section-heading.ts');
const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const helperModule = { exports: {} };
new Function('module', 'exports', compiled)(helperModule, helperModule.exports);
const { documentSectionTitle } = helperModule.exports;

test('source numbering survives subsections and inserted narrative', () => {
  const { numberedSectionTitle, narrativeTitle } = helperModule.exports;
  assert.equal(numberedSectionTitle('1.1 Power', 1), '1.1 Power');
  assert.equal(numberedSectionTitle('12. Stage 8', 12), '12. Stage 8');
  assert.equal(numberedSectionTitle('Scope', 1, narrativeTitle), '1.0 Scope');
});

test('preview heading removes only the matching chapter prefix', () => {
  assert.equal(documentSectionTitle('1 Purpose and Scope', 0), 'Purpose and Scope');
  assert.equal(documentSectionTitle('2. Applicable Documents', 1), 'Applicable Documents');
  assert.equal(documentSectionTitle('3.0 System Overview', 2), 'System Overview');
});

test('preview heading preserves nested or mismatched numbering', () => {
  assert.equal(documentSectionTitle('1.1 Detailed scope', 0), '1.1 Detailed scope');
  assert.equal(documentSectionTitle('4 Later chapter', 1), '4 Later chapter');
  assert.equal(documentSectionTitle(' Unnumbered section ', 0), 'Unnumbered section');
});
test('revised drafts show the latest prose once and retain controlled tables',()=>{
 const {currentDraftSections,narrativeTitle,manualTitle}=require('../src/lib/document-section-heading.ts');
 const old={title:'HSI / AI-assisted TEST'},ledger={title:'Locked targets / AI off'};
 for(const title of [narrativeTitle,manualTitle]){
  const prose={title,paragraphs:['Current text']},all=[prose,old,ledger];
  assert.deepEqual(currentDraftSections(all),[prose,ledger]);
  assert.equal(all.length,3);
  assert.deepEqual(currentDraftSections([{title},old,ledger]),[{title},old,ledger]);
 }
 assert.deepEqual(currentDraftSections([old,ledger]),[old,ledger]);
});
