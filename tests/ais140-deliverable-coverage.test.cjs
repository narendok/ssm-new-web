const test = require('node:test');
const assert = require('node:assert/strict');

test('AIS140 coverage lists the full current source pack and labels only wired portal templates', async () => {
  const { AIS140_DELIVERABLE_SOURCES, ais140DeliverableCoverage } = await import('../src/lib/ais140-deliverable-coverage.ts');
  assert.equal(AIS140_DELIVERABLE_SOURCES.length, 18);
  const coverage = ais140DeliverableCoverage([
    { id: 'arch-1', title: 'AIS140 System Architecture Report draft', draftType: 'ARCH' },
    { id: 'hsi-1', title: 'AIS140 HSI draft', autoDraftSnapshot: { templateType: 'HSI' } },
    { id: 'datasheet-1', title: 'AIS140 datasheet draft', draftType: 'DATASHEET' },
    { id: 'key-parts-1', title: 'AIS140 Key-Part Analysis draft', draftType: 'KEY-PARTS' },
    { id: 'unknown-hsi', title: 'AIS140 interface draft', draftType: 'HSI' },
    { id: 'generic-bom', title: 'AIS140 BOM draft', draftType: 'BOM' },
    { id: 'bot-bom', title: 'AIS140 BOT BOM draft', draftType: 'BOM' },
    { id: 'top-bot-bom', title: 'AIS140 TOP/BOT BOM draft', draftType: 'BOM' },
    { id: 'pinout', title: 'AIS140 Connector Pinout draft', draftType: 'HSI' },
    { id: 'ota-draft', title: 'AIS140 OTA Command Guide draft', draftType: 'OTA-GUIDE', autoDraftSnapshot: { templateType: 'OTA-GUIDE' } },
    { id: 'ota-attachment', title: 'OTA source workbook', type: 'Technical document' },
  ]);
  assert.deepEqual(coverage.find(row => row.id === 'architecture')?.drafts.map(draft => draft.id), ['arch-1']);
  assert.deepEqual(coverage.find(row => row.id === 'hsi')?.drafts.map(draft => draft.id), ['hsi-1']);
  assert.deepEqual(coverage.find(row => row.id === 'datasheet')?.drafts.map(draft => draft.id), ['datasheet-1']);
  assert.deepEqual(coverage.find(row => row.id === 'key-parts')?.drafts.map(draft => draft.id), ['key-parts-1']);
  assert.deepEqual(coverage.find(row => row.id === 'bot-bom')?.drafts.map(draft => draft.id), ['bot-bom']);
  assert.deepEqual(coverage.find(row => row.id === 'top-bot-bom')?.drafts.map(draft => draft.id), ['top-bot-bom']);
  assert.deepEqual(coverage.find(row => row.id === 'pinout')?.drafts.map(draft => draft.id), ['pinout']);
  assert.deepEqual(coverage.find(row => row.id === 'pinout')?.relatedDrafts.map(draft => draft.id), ['unknown-hsi']);
  assert.deepEqual(coverage.find(row => row.id === 'hsi')?.relatedDrafts.map(draft => draft.id), ['unknown-hsi']);
  assert.deepEqual(coverage.find(row => row.id === 'bot-bom')?.relatedDrafts.map(draft => draft.id), ['generic-bom']);
  assert.equal(coverage.find(row => row.id === 'ota-guide')?.support, 'partial-draft');
  assert.equal(coverage.find(row => row.id === 'key-parts')?.support, 'partial-draft');
  assert.deepEqual(coverage.find(row => row.id === 'ota-guide')?.drafts.map(draft => draft.id), ['ota-draft']);
  assert.equal(coverage.find(row => row.id === 'panic-image')?.support, 'controlled-source');
  assert.equal(coverage.find(row => row.id === 'bringup-eol-workbook')?.support, 'partial-draft');
});

test('AIS140 coverage is limited to projects whose identity names AIS140', async () => {
  const { isAIS140Project } = await import('../src/lib/ais140-deliverable-coverage.ts');
  assert.equal(isAIS140Project('HLPL-AIS140-A3-TEST-01', 'Haulage Tracker'), true);
  assert.equal(isAIS140Project('AIS 140 A3', 'Haulage Tracker'), true);
  assert.equal(isAIS140Project('FLEET-001', 'Fleet Tracker'), false);
});

test('Vault coverage panel renders compact source status and opens only saved project drafts', async () => {
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { AIS140DeliverableCoveragePanel } = await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
  const html = renderToStaticMarkup(React.createElement(AIS140DeliverableCoveragePanel, {
    project: { reference: 'HLPL-AIS140-A3-TEST-01', title: 'AIS140 Amendment 3 Haulage Tracker' },
    documents: [{ id: 'arch-1', title: 'AIS140 System Architecture Report draft', revision: '02', requirementRevision: 1, draftReleaseStatus: 'Unissued', autoDraftSnapshot: { templateType: 'ARCH' } }],
    onOpenDocument: () => {},
  }));
  assert.match(html, /AIS140 reference deliverables/);
  assert.match(html, /18 reference families matched in this view/);
  assert.match(html, /Open matched draft/);
  assert.match(html, /Draft · Unissued · Doc Rev 02 · Requirements Rev 1/);
  assert.match(html, /OTA command guide/);
  assert.match(html, /AIS140-specific draft not wired/);
  assert.match(html, /Requirement approval is tracked separately/);
  assert.match(html, /a frozen baseline stays approved/);
  assert.match(html, /Draft template available · document evidence\/review needed/);
  assert.doesNotMatch(html, /requirements approval pending/i);
  assert.doesNotMatch(html, /Portal draft · comparison\/evidence still required/i);
});

test('Vault coverage distinguishes exact source-family matches from related template types', async () => {
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { AIS140DeliverableCoveragePanel } = await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
  const html = renderToStaticMarkup(React.createElement(AIS140DeliverableCoveragePanel, {
    project: { reference: 'HLPL-AIS140-A3-TEST-01', title: 'AIS140 Amendment 3 Haulage Tracker' },
    documents: [{ id: 'generic-bom', title: 'AIS140 BOM draft', draftType: 'BOM' }],
    onOpenDocument: () => {},
  }));
  assert.match(html, /Related template exists; source-family match is not confirmed/);
  assert.match(html, /Open related draft/);
  assert.doesNotMatch(html, /Open matched draft/);
});

test('Vault coverage groups duplicate matched and related drafts behind one expandable action', async () => {
  const React = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { AIS140DeliverableCoveragePanel } = await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
  const html = renderToStaticMarkup(React.createElement(AIS140DeliverableCoveragePanel, {
    project: { reference: 'HLPL-AIS140-A3-TEST-01', title: 'AIS140 Amendment 3 Haulage Tracker' },
    documents: [
      { id: 'arch-1', title: 'AIS140 System Architecture Report draft 01', autoDraftSnapshot: { templateType: 'ARCH' } },
      { id: 'arch-2', title: 'AIS140 System Architecture Report draft 02', autoDraftSnapshot: { templateType: 'ARCH' } },
      { id: 'hsi-1', title: 'AIS140 HSI draft 01', autoDraftSnapshot: { templateType: 'HSI' } },
      { id: 'hsi-2', title: 'AIS140 HSI draft 02', autoDraftSnapshot: { templateType: 'HSI' } },
      { id: 'generic-hsi-1', title: 'Electrical interface follow-up 01', autoDraftSnapshot: { templateType: 'HSI' } },
      { id: 'generic-hsi-2', title: 'Electrical interface follow-up 02', autoDraftSnapshot: { templateType: 'HSI' } },
    ],
    onOpenDocument: () => {},
  }));
  assert.match(html, /View 2 matched drafts/);
  assert.match(html, /View 2 related drafts/);
  assert.equal((html.match(/AIS140 System Architecture Report draft/g) ?? []).length, 2);
  assert.equal((html.match(/AIS140 HSI draft/g) ?? []).length, 2);
  assert.doesNotMatch(html, />Open matched draft</);
});

test('every Prepare action survives metadata-only reload as exactly one matching family', async () => {
  const { AIS140_DELIVERABLE_SOURCES, trackerWork, ais140DeliverableCoverage } = await import('../src/lib/ais140-deliverable-coverage.ts');
  for (const source of AIS140_DELIVERABLE_SOURCES) {
    const work = trackerWork[source.id];
    assert.ok(work?.owner, source.id);
    if (!work.template) {
      assert.ok(work.next, source.id);
      continue;
    }
    const rows = ais140DeliverableCoverage([{ id: 'saved', title: 'HLPL-AIS140-A3-TEST-01 · ' + source.family, draftType: work.template }]);
    assert.deepEqual(rows.filter(row => row.drafts.length).map(row => row.id), [source.id]);
  }
});

test('coverage separates projects, sheets and versions even when revision numbers match', async () => {
  const { coverageBaseline } = await import('../src/lib/ais140-deliverable-coverage.ts');
  const base = {projectRecordId:'one', sheetId:'sheet',scope:'Client',revision:1,version:129};
  const key = changes => coverageBaseline({id:'doc',title:'PRS',requirementRevision:1,savedRequirementBaseline:{...base,...changes}}).key;
  assert.equal(new Set([key({}), key({version:87}), key({sheetId:'two'}), key({projectRecordId:'other'}), key({scope:'Internal'})]).size,5);
  assert.equal(key({revision:2}), 'unknown');
  assert.equal(coverageBaseline({id:'doc',title:'PRS',requirementRevision:1}).key,'unknown');
});

test('same-name DVP choices show distinct record IDs in newest-first order',async()=>{
 const React=await import('react');
 const { renderToStaticMarkup }=await import('react-dom/server');
 const { AIS140DeliverableCoveragePanel }=await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
 const documents=['first','second'].map((id,index)=>({id,title:'DVP',revision:'01',draftType:'DVP-PLAN',updatedAt:'2026-12-2'+index}));
 const html=renderToStaticMarkup(React.createElement(AIS140DeliverableCoveragePanel,{project:{reference:'AIS140',title:'Tracker'},documents,onOpenDocument:()=>{}}));
 assert.match(html,/Open verification plan/);
 assert.ok(html.includes('#second') && html.indexOf('#second')<html.indexOf('#first'));
});
test('reference review count and labels match the inspected pack',async()=>{
 const React=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {AIS140DeliverableCoveragePanel}=await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
 const check=require('../src/lib/ais140-source-check.json');
 const html=renderToStaticMarkup(React.createElement(AIS140DeliverableCoveragePanel,{project:{reference:'AIS140',title:'Tracker'},documents:[],onOpenDocument:()=>{}}));
 assert.equal((html.match(/Reference changed/g)||[]).length,check.review.length);
 assert.ok(html.includes(check.checked));
 assert.ok(html.includes('Review changed files'));
});
test('AI copies are labelled without opening the draft body',async()=>{
 const {savedDraftContext}=await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
 const doc={id:'sample',title:'SAR',draftType:'ARCH'};
 assert.match(savedDraftContext({...doc,aiAssisted:true}),/^AI-assisted/);
 assert.doesNotMatch(savedDraftContext(doc),/AI-assisted/);
});
test('unit evidence stays scoped to eligible owners and never claims dispatch',async()=>{
 const React=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {AIS140DeliverableCoveragePanel}=await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
 const {defaultHardwareDraftDepartment}=await import('../src/lib/hardware-requirement-trace.ts');
 const render=(code,documents=[])=>renderToStaticMarkup(React.createElement(AIS140DeliverableCoveragePanel,{project:{reference:'AIS140',title:'Tracker'},documents,onOpenDocument:()=>{},onDraft:()=>{},unitOwner:defaultHardwareDraftDepartment('UNIT-EVIDENCE',[code])}));
 assert.doesNotMatch(render('SAL'),/Prepare checklist/);
 for(const owner of ['QA','EMF'])assert.match(render(owner),/Prepare checklist/);
 const existing=render('QA',[{id:'example',title:'test',draftType:'UNIT-EVIDENCE'}]);
 assert.match(existing,/Open evidence/);
 assert.doesNotMatch(existing,/Prepare checklist/);
 assert.match(existing,/cannot authorize shipment/);
});
test('coverage lists review actions separately from unmatched source families',async()=>{
 const React=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {AIS140DeliverableCoveragePanel}=await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
 const documents=['PCB-REVIEW','ECN-REVIEW','CLAIMS-REVIEW'].map(type=>({id:type,title:type,draftType:type}));
 const html=renderToStaticMarkup(React.createElement(AIS140DeliverableCoveragePanel,{project:{reference:'AIS140',title:'Tracker'},documents,onOpenDocument:()=>{}}));
 assert.match(html,/0\/18 reference families/);
 assert.equal((html.match(/Open PCB source review/g)||[]).length,3);
 assert.equal((html.match(/Open ECN applicability review/g)||[]).length,1);
 assert.equal((html.match(/Open Technical claims review/g)||[]).length,2);
});

test('visible BOM shortcut precedes collapsed references and excludes inaccessible families', async () => {
  const React=require('react');
  const {renderToStaticMarkup}=require('react-dom/server');
  const {AIS140DeliverableCoveragePanel}=await import('../src/components/AIS140DeliverableCoveragePanel.tsx');
  const html=renderToStaticMarkup(React.createElement(AIS140DeliverableCoveragePanel,{
    project:{reference:'AIS140',title:'AIS140 tracker'},
    documents:[{id:'bom-1',title:'Tentative BOM',projectId:'p',draftType:'BOM',savedRequirementBaseline:{projectRecordId:'p',sheetId:'s',revision:1,version:215,scope:'Client'}}],
    onOpenDocument:()=>{}
  }));
  const quick=html.split('<details')[0];
  assert.match(quick,/Preview Tentative BOM/);
  assert.doesNotMatch(quick,/Preview KPA|Preview CRS/);
});
