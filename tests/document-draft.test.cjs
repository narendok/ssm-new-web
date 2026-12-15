const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../src/lib/document-draft.ts');
const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const draftModule = { exports: {} };
new Function('module', 'exports', compiled)(draftModule, draftModule.exports);
const { buildDocumentDraft, appendDraftSourceSection, restoreDocumentDraftSnapshot } = draftModule.exports;

test('operational templates resolve from real hub IDs and retain sourced unissued snapshots', () => {
  const cases = [
    ['Hardware Bring-Up & Power-On SOP', 'HLPL-SLCT-EHW-BRINGUP-SOP-01', 'BRINGUP-SOP', 'D01'],
    ['Hardware Bring-Up & Smoke Test Report', 'HLPL-SLCT-EHW-BRINGUP-01', 'BRINGUP', 'D13'],
    ['Standard Operating Procedure (SOP)', 'HLPL-SLCT-DOC-SOP-01', 'SOP', 'D01'],
    ['Standard Work Instruction (WI)', 'HLPL-SLCT-DOC-WI-01', 'WI', 'D01'],
    ['Hardware-Software Interface Spec', 'HLPL-SLCT-EHW-HSI-01', 'HSI', 'D09'],
    ['Automated EOL Test Verification Log', 'HLPL-SLCT-EMF-EOL-01', 'EOL', 'D23'],
    ['Equipment Calibration Record', 'HLPL-SLCT-QA-CAL-01', 'CAL', 'D31'],
    ['Goods Inward / Delivery Challan Record', 'HLPL-SLCT-PUR-GRN-01', 'GRN', 'D01'],
    ['Dispatch Manifest & e-Way Bill Slip', 'HLPL-SLCT-PUR-EWAY-01', 'EWAY', 'D01'],
    ['Plant Line Audit & Run-at-Rate Sheet', 'HLPL-SLCT-OPS-AUDIT-01', 'AUDIT', 'D32'],
    ['Project Risk Matrix & Register', 'HLPL-SLCT-OPS-RISK-01', 'RISK', 'D30'],
  ];
  for (const [title,id,type,family] of cases) {
    const draft=buildDocumentDraft(title,id);
    assert.equal(draft.supported,true,title);
    assert.equal(draft.type,type,title);
    assert.equal(draft.catalogueFamilyId,family,title);
    assert.equal(draft.snapshot.releaseStatus,'Unissued');
    assert.equal(draft.completionPercentage,0);
    assert.ok(draft.missingFields.length>0);
    assert.ok(draft.sections.flatMap(s=>s.rows).every(r=>r[1].startsWith('TBD')&&r[2]==='No source provided'));
    assert.equal(draftModule.exports.supportsDraftDocx(type),true);
  }
  const source={reference:'BENCH-TEST',fields:{measuredRails:'3.27 V'}};
  const report=buildDocumentDraft(cases[1][0],cases[1][1],source);
  assert.deepEqual(report.sections.flatMap(s=>s.rows).find(r=>r[0]==='measuredRails'),['measuredRails','3.27 V','BENCH-TEST']);
  source.fields.measuredRails='changed';
  assert.equal(report.snapshot.source.fields.measuredRails,'3.27 V');
});

test('Word rendition preserves draft status and escaped source data in an A4 document', () => {
  const { unzipSync, strFromU8 } = require('fflate');
  const exporterSource = fs.readFileSync(path.resolve(__dirname, '../src/lib/document-draft-docx.ts'), 'utf8');
  const exporter = ts.transpileModule(exporterSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const wordModule = { exports: {} };
  new Function('module', 'exports', 'require', exporter)(wordModule, wordModule.exports,
    (name) => name === './document-draft' ? draftModule.exports : require(name));
  const { buildDraftDocx } = wordModule.exports;
  const source = { reference: 'ENQ-TEST', fields: { requirements: 'A & B < 10\nSecond line' } };
  const draft = buildDocumentDraft('Statement of Requirements', 'TEST-SOR-01', source);
  const document = { documentId: 'TEST-SOR-01', title: 'Statement of Requirements', revision: 'Rev 01', project: 'TEST project', stage: 'TG_0' };
  const settings = { companyName: 'Test & Co', techCenter: 'Engineering', plantLocation: '', confidentialityNotice: 'Confidential', complianceFooter: 'Controlled record' };
  const parts = unzipSync(buildDraftDocx(document, draft, settings));
  const body = strFromU8(parts['word/document.xml']);
  assert.match(body, /DRAFT · UNISSUED/);
  assert.match(body, /ENQ-TEST/);
  assert.match(body, /A &amp; B &lt; 10.*<w:br\/>.*Second line/);
  assert.match(body, /w:w="11906" w:h="16838"/);
  assert.match(strFromU8(parts['word/header.xml']), /Test &amp; Co/);
  assert.match(strFromU8(parts['word/footer.xml']), /w:instr="PAGE"/);
  assert.throws(() => buildDraftDocx(document, buildDocumentDraft('BOM', 'TEST-BOM-01'), settings), /unavailable/);
});

test('technical PRS Word draft applies Arial styles, AIS-140 margins and single-location approval control', async () => {
  const { unzipSync, strFromU8 } = require('fflate');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { mappedLockedRequirementCount } = await import('../src/lib/hardware-draft-summary.ts');
  const draft = restoreDocumentDraftSnapshot({templateType:'TECH-PRS',templateVersion:'test',releaseStatus:'Unissued',
    requirementBaseline:{revision:1,version:58,sheetId:'locked-sheet'},
    sections:[{title:'Product scope and verification',rows:[['scope','Synthetic tracker scope','Requirements Rev 1 · Source SOR']]},
      {title:'Selected master requirements',rows:[['INT-0022 · GNSS function','Approved · Yes','Approved Rev 1 · Source SOR'],
        ['INT-0047 · Nominal voltage','The approved Rev 1 design basis records 12 V.','Controlled Amendment 3 source · PDF page 4, clause 3.1.1.15'],
        ['INT-0047 · Nominal voltage duplicate','12 V','Approved Rev 1 · duplicate section'],
        ['INT-0088 · Unmapped field','TBD — owner confirmation required','No source provided']]}],
    missingFields:['Requirements baseline approval pending','Reviewer decision pending']});
  assert.equal(mappedLockedRequirementCount(draft.sections, true),2);
  const parts = unzipSync(buildDraftDocx({documentId:'PRS-TEST-01',title:'Technical Product Requirement Specification',revision:'Rev 01',
    project:'Synthetic TEST project',stage:'HW_01',date:'2026-12-14',classification:'Internal engineering document',
    preparedBy:{name:'TEST Author',role:'Draft registrant',status:'Pending',date:'2026-12-14'}},draft,
    {companyName:'Synthetic TEST',techCenter:'Engineering',plantLocation:'TEST only',confidentialityNotice:'Internal',complianceFooter:'Unissued'}));
  const body = strFromU8(parts['word/document.xml']);
  const header = strFromU8(parts['word/header.xml']);
  const footer = strFromU8(parts['word/footer.xml']);
  const styles = strFromU8(parts['word/styles.xml']);
  assert.match(styles,/w:ascii="Arial".*w:hAnsi="Arial"/);
  assert.match(styles,/w:styleId="Heading1".*w:outlineLvl/);
  assert.match(header,/PRS-TEST-01.*Rev 01.*2026-12-14.*Internal engineering document/);
  assert.match(body,/Requirements baseline: Rev 1 · version 58 · locked-sheet/);
  assert.match(body,/The linked requirements baseline is already approved at Rev 1; statuses below apply only to this document\./);
  assert.match(body,/Open document inputs &amp; evidence/);
  assert.match(body,/Document reviewer decision not recorded/);
  assert.doesNotMatch(body,/Requirements baseline approval pending/i);
  assert.doesNotMatch(body,/Reviewer decision pending/i);
  assert.match(body,/Prepared By.*TEST Author.*Status: Draft · not submitted.*Signature \/ Date: __/);
  assert.match(body,/Reviewed By.*Status: Not recorded — document technical review not submitted/);
  assert.match(body,/Approved By.*Status: Not recorded — document release authorization not submitted/);
  assert.doesNotMatch(body,/Status: Pending/);
  assert.doesNotMatch(body,/Requirements (?:approval|baseline)\s*[:·-]?\s*(?:is\s+)?pending/i);
  assert.match(body,/<w:pgSz w:w="12240" w:h="15840"/);
  assert.match(body,/<w:pgMar w:top="566" w:right="850" w:bottom="850" w:left="850"/);
  assert.match(footer,/DRAFT · UNISSUED · PRS-TEST-01 · Rev 01.*w:instr="PAGE"/);
  assert.doesNotMatch(footer,/Prepared By|Signature \/ Date/,'signatures must not repeat in the footer on every printed page');
});

test('saved HSI exports reviewed MCU pins as a Word table and blocks unresolved pinout sources', async () => {
  const {reviewMcuPinout} = await import('../src/lib/hardware-engineering-sources.ts');
  const {buildDraftDocx} = await import('../src/lib/document-draft-docx.ts');
  const {unzipSync,strFromU8} = require('fflate');
  const pinout = {id:'pinout-id',type:'Pinout schedule',reference:'PIN-TEST-01',status:'approved',fields:{revision:'03',mcuPinRows:'PA0|SENSE|ANALOG|N/A|None|High-Z|ADC1;PB1|ENABLE|OUTPUT|High|Pull-down|Low|GPIOB'}};
  const matrix = reviewMcuPinout([pinout]);
  assert.deepEqual(matrix.missingFields,[]);
  const {buildHsiDraftWorkbook} = await import('../src/lib/hardware-draft-xlsx.ts');
  const workbook = unzipSync(buildHsiDraftWorkbook({templateType:'HSI',releaseStatus:'Unissued',sections:[{...matrix,rows:[...matrix.rows,['Review connector','BLOCKED — unresolved source','Owner EHW / FW']]}],
    requirementBaseline:{revision:1,version:58,sheetId:'locked-sheet'},missingFields:['Communication review']},'HSI pin matrix'));
  assert.match(strFromU8(workbook['xl/worksheets/sheet1.xml']),/Draft · Unissued.*Rev 1 · version 58 · locked-sheet.*Communication review.*Release review pending/);
  assert.match(strFromU8(workbook['xl/worksheets/sheet2.xml']),/Pull configuration.*Reset state.*Reviewed source.*PA0.*ADC1.*PIN-TEST-01 · Rev 03/);
  assert.match(strFromU8(workbook['xl/worksheets/sheet2.xml']),/Review item.*Disposition.*Review connector.*BLOCKED — unresolved source.*Owner EHW \/ FW/);
  const restored = restoreDocumentDraftSnapshot({templateType:'HSI',templateVersion:'v1',releaseStatus:'Unissued',sections:[matrix],missingFields:[]});
  assert.deepEqual(restored.sections[0].rows[1].slice(3),['PB1','ENABLE','OUTPUT','High','Pull-down','Low','GPIOB']);
  const parts = unzipSync(buildDraftDocx({documentId:'HSI-01',title:'HSI pin matrix',revision:'Rev 01',
    preparedBy:{name:'TEST Draft Registrant',role:'Draft registrant',status:'Pending',date:'13 Dec 2026'},
    reviewedBy:{name:'Synthetic Reviewer',role:'Hardware',status:'Completed',date:'2026-12-12'}},restored,
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}));
  const body = strFromU8(parts['word/document.xml']);
  const footer = strFromU8(parts['word/footer.xml']);
  assert.match(body,/Historical review decisions.*Synthetic Reviewer · Hardware · Completed · 2026-12-12/);
  assert.match(body,/Document review and release \(separate from requirements approval\).*Prepared By.*TEST Draft Registrant.*Reviewed By.*Synthetic Reviewer.*Controlled By/);
  assert.match(footer,/w:instr="PAGE"/);
  assert.doesNotMatch(footer,/Prepared By|Signature \/ Date/);
  assert.match(body,/Registered: TEST Draft Registrant · 13 Dec 2026/);
  assert.match(body,/<w:pgSz w:w="12240" w:h="15840"/);
  assert.match(body,/<w:pgMar w:top="566" w:right="850" w:bottom="850" w:left="850"/);
  assert.match(strFromU8(parts['word/styles.xml']),/Arial.*Heading1.*w:outlineLvl/);
  assert.match(body,/PIN-TEST-01 · Rev 03.*<w:tbl>.*<w:tblHeader\/>.*Pull configuration.*Reset state.*PA0.*ADC1.*PB1.*GPIOB/);
  for(const records of [[{...pinout,status:'draft'}],[pinout,{...pinout,id:'another'}],[{...pinout,fields:{...pinout.fields,mcuPinRows:'PA0|SENSE|ANALOG||None|High-Z|ADC1'}}]]){
    const blocked = reviewMcuPinout(records);
    assert.equal(blocked.missingFields.length,1);
    assert.match(blocked.rows[0][1],/^BLOCKED/);
    assert.match(blocked.rows[0][2],/Owner EHW \/ FW/);
  }
});

test('HSI restores and exports approved analog and DFMEA tables, and withholds incomplete or conflicting sources', async () => {
  const { hsiDesignSourceOptions, reviewHsiDesignTables } = await import('../src/lib/hardware-engineering-sources.ts');
  const { recordFormSpec, recordFieldValues, projectLinkModeForRecordType } = await import('../src/lib/record-form-catalogue.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const schematicFields = { revision:'02', analogScalingRows:'ADC1|Input A|R1 30 kΩ, R2 10 kΩ|3.3 V|Vin = 4 × Vadc|±2%' };
  const dfmeaFields = { revision:'04', evidenceSummary:'Synthetic review', failSafeRows:'OUT1|High-Z|Low|Watchdog timeout → Isolated|DFMEA-1' };
  const schematic = { id:'sch', reference:'SCH-TEST-01', type:'Schematic', status:'approved',
    fields:recordFieldValues(recordFormSpec('EHW'), 'Schematic', schematicFields) };
  const dfmea = { id:'fmea', reference:'DFMEA-TEST-01', type:'Stage evidence · HW_13', status:'approved',
    fields:recordFieldValues({ ...recordFormSpec('EHW'), types:['Stage evidence · HW_13'] }, 'Stage evidence · HW_13', dfmeaFields) };
  const reuseDfmea = recordFieldValues(recordFormSpec('EHW'), 'DFMEA', dfmeaFields);
  assert.equal(projectLinkModeForRecordType('EHW','DFMEA'), 'required');
  assert.equal(reuseDfmea.failSafeRows, dfmea.fields.failSafeRows);
  assert.equal(reuseDfmea.recordStage, undefined);
  const baseline = { count:1, source:'Requirements Rev 2 v8 · Owner EHW' };
  const design = reviewHsiDesignTables([schematic, dfmea], undefined, baseline).slice(0,2);
  assert.deepEqual(design.flatMap(section => section.missingFields), []);
  assert.deepEqual(design[0].rows[0].slice(3), ['ADC1','Input A','R1 30 kΩ, R2 10 kΩ','3.3 V','Vin = 4 × Vadc','±2%']);
  assert.deepEqual(design[1].rows[0].slice(3), ['OUT1','High-Z','Low','Watchdog timeout → Isolated','DFMEA-1']);
  const restored = restoreDocumentDraftSnapshot({ templateType:'HSI', templateVersion:'2026-12-11.10', releaseStatus:'Unissued', sections:design, missingFields:[] });
  const files = unzipSync(buildDraftDocx({ documentId:'HSI-TEST-01', title:'TEST HSI', revision:'01' }, restored,
    { companyName:'TEST', techCenter:'', plantLocation:'', confidentialityNotice:'', complianceFooter:'' }));
  const body = strFromU8(files['word/document.xml']);
  assert.match(body, /SCH-TEST-01 · Rev 02 · Record sch.*<w:tbl>.*ADC channel.*Vref.*Worst-case tolerance.*ADC1.*±2%/);
  assert.match(body, /DFMEA-TEST-01 · Rev 04 · Record fmea.*<w:tbl>.*Boot state.*Brownout state.*Detected fault and safe state.*High-Z.*Watchdog timeout/);

  const [wrongCount, draftDfmea] = reviewHsiDesignTables([schematic,{ ...dfmea, status:'draft' }], undefined, { ...baseline, count:2 });
  assert.match(wrongCount.rows[0].join(' '), /BLOCKED.*requires 2.*SCH-TEST-01.*INT-0083.*Rev 2 v8/);
  assert.match(draftDfmea.rows[0].join(' '), /BLOCKED.*No approved Hardware DFMEA.*Owner EHW \/ FW \/ QA/);
  const analogueRevision = { ...schematic, id:'old-schematic', fields:{ ...schematic.fields, revision:'01' } };
  assert.match(reviewHsiDesignTables([schematic, analogueRevision])[0].rows[0].join(' '), /BLOCKED.*Select.*Rev 02.*Rev 01/);
  assert.deepEqual(reviewHsiDesignTables([schematic, analogueRevision], schematic.id, baseline)[0].missingFields, []);
  const oldRisk = { ...dfmea, id:'old-fmea', fields:{ ...dfmea.fields, revision:'03' } };
  const competing = [schematic, analogueRevision, dfmea, oldRisk];
  assert.deepEqual(hsiDesignSourceOptions(competing).map(source => source.options.length), [2, 2, 0]);
  assert.deepEqual(reviewHsiDesignTables(competing, undefined, baseline, { schematic:schematic.id, dfmea:dfmea.id }).slice(0,2).flatMap(section => section.missingFields), []);
  assert.match(reviewHsiDesignTables(competing, undefined, baseline, { schematic:'withdrawn' })[0].rows[0].join(' '), /Selected schematic record withdrawn is unavailable/);
  const incomplete = { ...dfmea, fields:{ ...dfmea.fields, failSafeRows:'OUT1|High-Z||Watchdog → Isolated|DFMEA-1' } };
  assert.match(reviewHsiDesignTables([incomplete])[1].rows[0].join(' '), /BLOCKED.*required values.*row 1/);
  const noAnalog = { ...schematic, fields:{ ...schematic.fields, analogScalingRows:'N/A: board has no external analogue sensors' } };
  assert.match(reviewHsiDesignTables([noAnalog], undefined, { ...baseline, count:0 })[0].rows[0][1], /Reviewed not applicable/);
  assert.match(reviewHsiDesignTables([noAnalog], undefined, baseline)[0].rows[0][1], /BLOCKED/);
});

test('HSI certificate citation requires the exact locked variant, baseline and verified original', async () => {
  const { bindControlledReviewDecisions, reviewHsiCertificates } = await import('../src/lib/hardware-engineering-sources.ts');
  const { savedDraftOriginals } = await import('../src/lib/saved-draft-originals.ts');
  const { buildHsiDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync,strFromU8 } = require('fflate');
  const certificate = {id:'cert-1',type:'Certificate',reference:'CERT-TEST',status:'approved',area:'QA',fields:{
    revision:'03',productVariant:'TEST V2',requirementSheetId:'sheet',requirementVersion:'87',certificateRequirementIds:'INT-0316',
    certificateIdentifier:'SYNTHETIC CERT 01',certificateIssuer:'TEST authority',certificateConfiguration:'TEST PCB 04 / firmware 07',
    certificatePcbRevision:'TEST PCB 04',certificatePinoutReference:'PIN-01',certificatePinoutRevision:'05',
    certificateFirmwareBuild:'TEST firmware 07',certificateFirmwareReference:'FW-01',certificateFirmwareRevision:'06',
    certificateValidFrom:'2026-12-01',certificateValidThrough:'2026-12-31',
  }};
  const decision = {id:'approved-03',record_id:'cert-1',evidence_revision:'03',outcome:'approved',decided_at:'2026-12-12T10:00:00Z'};
  const original = {recordId:'cert-1',documentId:'20000000-0000-4000-8000-000000000011',fileId:'20000000-0000-4000-8000-000000000012',
    revision:'03',checksum:'b'.repeat(64),verified:true,documentType:'Certificate',name:'synthetic-certificate.pdf'};
  const trace = [{id:'INT-0013',value:'TEST V2',missing:false,source:'Requirements Rev 1 v87 · Owner EHW'},
    {id:'INT-0316',value:'Synthetic conformity certificate',missing:false,source:'Requirements Rev 1 v87 · Owner QA'}];
  const pinout = {id:'pin',reference:'PIN-01',status:'approved',type:'Pinout schedule',fields:{revision:'05',hardwareRevision:'TEST PCB 04'}};
  const release = {id:'fw',reference:'FW-01',status:'approved',type:'Firmware release',
    fields:{revision:'06',firmwareRevision:'TEST firmware 07',supportedPcbRevision:'TEST PCB 04'}};
  const review = (record,files,decisions=[decision],requirements=trace,configuration=[pinout,release])=>reviewHsiCertificates(
    bindControlledReviewDecisions([record],decisions),{id:'sheet',version:87},requirements,files,'2026-12-13',configuration);
  const confirmed = review(certificate,[original]);
  assert.deepEqual(confirmed.missingFields,[]);
  assert.match(confirmed.rows[0].join(' '), /SYNTHETIC CERT 01.*TEST PCB 04 \/ firmware 07.*Approval approved-03.*INT-0316.*SHA-256/);
  const snapshot = {templateType:'HSI',templateVersion:'2026-12-13.3',releaseStatus:'Unissued',sections:[confirmed],missingFields:[]};
  assert.deepEqual(savedDraftOriginals(snapshot).map(x=>x.fileId),[original.fileId]);
  const sheet = strFromU8(unzipSync(buildHsiDraftWorkbook(snapshot,'TEST'))['xl/worksheets/sheet1.xml']);
  assert.match(sheet,/Certificate and configuration traceability.*SYNTHETIC CERT 01.*TEST PCB 04/);
  const changed = patch=>({...certificate,fields:{...certificate.fields,...patch}});
  const noFirmware = changed({certificateFirmwareBuild:'',certificateFirmwareReference:'',certificateFirmwareRevision:'',
    certificateFirmwareNotApplicable:'Synthetic passive assembly'});
  assert.match(review(noFirmware,[original],undefined,trace,[pinout]).rows[0][1],/Firmware not applicable: Synthetic passive assembly/);
  for(const failing of [review(changed({productVariant:'TEST V1'}),[original]),review(changed({requirementVersion:'86'}),[original]),
    review(changed({certificateValidThrough:'2026-12-12'}),[original]),review(certificate,[{...original,revision:'02'}]),
    review(certificate,[{...original,verified:false}]),review(certificate,[original],[]),
    review(changed({certificatePcbRevision:'TEST PCB 09'}),[original]),
    review(changed({certificateFirmwareBuild:'TEST firmware 08'}),[original]),
    review(certificate,[original],undefined,trace,[pinout,{...release,status:'draft'}]),
    review(noFirmware,[original]),
    review(certificate,[original],undefined,[...trace,{...trace[0],value:'TEST V3'}])]){
    assert.ok(failing.missingFields.includes('INT-0316 · Certificate coverage'));
    assert.deepEqual(savedDraftOriginals({...snapshot,sections:[failing]}),[]);
  }
  assert.equal(reviewHsiCertificates([],undefined,[{...trace[1],value:'Workmanship report'}],[]),undefined);
});

test('HSI exports indicators by assembly and flags a locked count mismatch', async () => {
  const { indicatorSection, reviewHsiDesignTables } = await import('../src/lib/hardware-engineering-sources.ts');
  const { buildHsiDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const fields = {revision:'02',hardwareRevision:'ASSY-03',indicatorRows:
    'Bottom PCB|BOT-02|LED1|Green|Power|On when supplying the board|N/A: steady;Top PCB|TOP-01|LED1|Amber|Link|Blinks when active|Reviewed cadence TEST-SEQ-01'};
  const scope = count=>[{id:'INT-0186',value:count,source:'Locked Rev 1 v87 · Owner EHW',missing:false}];
  const review = (value, count, status='approved')=>reviewHsiDesignTables([{id:'pin',reference:'PIN-01',type:'Pinout schedule',status,
    fields:{...fields,indicatorRows:value}}],undefined,undefined,undefined,scope(count)).find(s=>s.title===indicatorSection);
  const accepted = review(fields.indicatorRows,'2 LEDs');
  assert.deepEqual(accepted.rows.map(r=>r[0]),['Bottom PCB · LED1','Top PCB · LED1']);
  assert.match(accepted.rows[0][2],/PIN-01 · Rev 02/);
  const out = unzipSync(buildHsiDraftWorkbook({templateType:'HSI',templateVersion:'2026-12-13.2',releaseStatus:'Unissued',
    sections:[accepted],missingFields:[]},'Tracker HSI'));
  assert.match(strFromU8(out['xl/workbook.xml']),/name="Indicators"/);
  assert.match(strFromU8(out['xl/worksheets/sheet7.xml']),/Bottom PCB.*Green.*Top PCB.*Amber.*TEST-SEQ-01/);
  assert.match(review(fields.indicatorRows,'3').rows[0].join(' '),/BLOCKED.*INT-0186 requires 3.*Locked Rev 1 v87/);
  assert.match(review('N/A: enclosed device','2').rows[0][1],/^BLOCKED/);
  assert.match(review(fields.indicatorRows,'2','draft').rows[0][1],/^BLOCKED/);
});

test('HSI connector exports preserve assembly identity and block conflicting pins or revisions', async () => {
  const { connectorPinSection, reviewHsiDesignTables } = await import('../src/lib/hardware-engineering-sources.ts');
  const { recordFormSpec, recordFieldValues } = await import('../src/lib/record-form-catalogue.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { buildHsiDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const fixtureRows = [
    'Bottom PCB|BOT-02|J1|1|WAKE_IN|INPUT|Reviewed logic input|Internal board link',
    'Top PCB|TOP-05|J1|1|WAKE_OUT|OUTPUT|Reviewed logic output|Internal board link',
    'Vehicle interface|HARNESS-03|J1|1|IGN_SENSE|INPUT|Reviewed harness interface|External vehicle connector',
  ];
  const section = (lines, status = 'approved') => reviewHsiDesignTables([{
    id: 'pinout-source', reference: 'TEST-PINOUT', type: 'Pinout schedule', status,
    fields: recordFieldValues(recordFormSpec('EHW'), 'Pinout schedule', {
      revision: '07', hwStage: 'HW_15', hardwareRevision: 'ASSY-01', connectorPinRows: lines.join(';'),
    }),
  }]).find(row => row.title === connectorPinSection);
  const accepted = section(fixtureRows);
  assert.deepEqual(accepted.missingFields, []);
  assert.deepEqual(accepted.rows.map(row => row[0]), ['Bottom PCB · J1 · 1', 'Top PCB · J1 · 1', 'Vehicle interface · J1 · 1']);
  assert.ok(accepted.rows.every(row => row[2].includes('TEST-PINOUT · Rev 07 · Record pinout-source · PCB ASSY-01')));
  assert.match(section([...fixtureRows, fixtureRows[0].toLowerCase()]).rows[0][1], /BLOCKED.*unique assembly, connector and pin/);
  assert.match(section([...fixtureRows, fixtureRows[0].replace('BOT-02|J1|1', 'BOT-03|J1|2')]).rows[0][1], /BLOCKED.*BOT-02.*BOT-03/);
  assert.match(section(fixtureRows, 'draft').rows[0][1], /BLOCKED.*No approved pinout schedule/);
  assert.match(section(['N/A: sealed optical module without electrical connectors']).rows[0][1], /Reviewed not applicable/);
  const snapshot = { templateType:'HSI', templateVersion:'2026-12-12.2', releaseStatus:'Unissued', sections:[accepted], missingFields:[] };
  const settings = {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''};
  const word = unzipSync(buildDraftDocx({documentId:'TEST-HSI',title:'Tracker HSI',revision:'01'},restoreDocumentDraftSnapshot(snapshot),settings));
  assert.match(strFromU8(word['word/document.xml']), /<w:tbl>.*Assembly or boundary.*Bottom PCB.*BOT-02.*Top PCB.*TOP-05.*Vehicle interface.*HARNESS-03/);
  const workbook = unzipSync(buildHsiDraftWorkbook(snapshot,'Tracker HSI'));
  assert.match(strFromU8(workbook['xl/workbook.xml']), /Assembly Connectors/);
  assert.match(strFromU8(workbook['xl/worksheets/sheet7.xml']), /Bottom PCB.*BOT-02.*Top PCB.*TOP-05.*Vehicle interface.*HARNESS-03.*TEST-PINOUT · Rev 07/);
});

test('HSI communication and debug tables use one approved PCB pinout and hold locked interface disagreements', async () => {
  const { communicationSection, programmingInterfaceSection, reviewHsiDesignTables, scopeHsiDesignRecords } = await import('../src/lib/hardware-engineering-sources.ts');
  const { recordFormSpec, recordFieldValues } = await import('../src/lib/record-form-catalogue.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync,strFromU8 } = require('fflate');
  const values = { revision:'05', hwStage:'HW_15', hardwareRevision:'PCB-02',
    programmingInterfaceRows:'J10|SWD|1 SWDIO, 2 SWCLK|BOOT0 low|JP2 open on PCB-02',
    communicationRows:'CAN1|CAN|TEST-XCVR|0.5 Mbit/s|External|120 Ω|N/A: broadcast|N/A: CAN has no chip select|0x123|TEST-DBC rev B' };
  const pinout = { id:'pin-new', reference:'TEST-PINOUT', type:'Pinout schedule', status:'approved',
    fields:recordFieldValues(recordFormSpec('EHW'),'Pinout schedule',values) };
  const older = { ...pinout, id:'pin-old', fields:{ ...pinout.fields, revision:'04', hardwareRevision:'PCB-01' } };
  const trace = Object.entries({ 'INT-0116':'CAN', 'INT-0121':'500 kbps','INT-0122':'TEST-DBC rev B','INT-0123':'External' })
    .map(([id,value])=>({id,value,missing:false,source:'Requirements Rev 2 v12 · Owner EHW'}));
  const review = (records, selection, locked=trace) => reviewHsiDesignTables(records, undefined, undefined, selection, locked)
    .filter(section=>[programmingInterfaceSection,communicationSection].includes(section.title));
  assert.deepEqual(scopeHsiDesignRecords([older,pinout], '', {pinout:pinout.id}).map(record=>record.id), [pinout.id]);
  const sections = review([older,pinout], {pinout:pinout.id});
  assert.deepEqual(sections.flatMap(section=>section.missingFields), []);
  assert.match(sections[0].rows[0].join(' '), /TEST-PINOUT · Rev 05 · Record pin-new · PCB PCB-02/);
  const restored = restoreDocumentDraftSnapshot({templateType:'HSI',templateVersion:'2026-12-11.11',releaseStatus:'Unissued',sections,missingFields:[]});
  const parts = unzipSync(buildDraftDocx({documentId:'HSI-TEST',title:'TEST',revision:'01'},restored,
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}));
  const body = strFromU8(parts['word/document.xml']);
  assert.match(body,/Boot strap states.*Revision-specific jumpers.*SWD.*BOOT0 low.*JP2 open/);
  assert.match(body,/Transceiver.*Termination resistance.*Chip-select polarity.*Message IDs.*CAN1.*120 Ω.*0x123/);
  assert.match(body,/w:orient="landscape"/);
  assert.match(review([pinout,older])[0].rows[0][1], /BLOCKED.*intended approved pinout/);
  const incompatible = { ...pinout, fields:{ ...pinout.fields, communicationRows:values.communicationRows.replace('0.5 Mbit/s','250 kbps') } };
  const blocked = review([incompatible])[1];
  assert.match(blocked.rows[0].join(' '), /BLOCKED.*INT-0121 source «250 kbps» \/ locked «500 kbps».*Rev 05.*Rev 2 v12/);
  assert.match(blocked.missingFields[0], /Reconcile INT-0121/);
  assert.equal(blocked.rows[0][5], 'TEST-XCVR');
  assert.match(blocked.rows[0][6], /^BLOCKED — INT-0121/);
  const pending = trace.map(row => row.id === 'INT-0122' ? {...row,value:'N/A: message definition pending'} : row);
  const unresolved = { ...pinout, fields:{ ...pinout.fields, communicationRows:values.communicationRows.replace('TEST-DBC rev B','N/A: message definition pending') } };
  assert.match(review([unresolved],undefined,pending)[1].missingFields[0], /INT-0122.*message definition pending/);
  const missingRevision = { ...pinout, fields:{ ...pinout.fields, hardwareRevision:'' } };
  assert.match(review([missingRevision])[0].rows[0][1], /BLOCKED.*supported PCB revision/);
  const noBus = { ...pinout, fields:{ ...pinout.fields, communicationRows:'N/A: board uses only discrete signals' } };
  assert.match(review([noBus])[1].rows[0][1], /BLOCKED.*locked wired-interface/);
  assert.match(review([noBus],undefined,[])[1].rows[0][1], /Reviewed not applicable/);
});

test('different document types use different sections without hardware boilerplate in commercial or HR records', () => {
  const invoice = buildDocumentDraft('Commercial Tax Invoice', 'HLPL-SLCT-FIN-INV-01');
  const skills = buildDocumentDraft('Annual Skill Matrix', 'HLPL/F/HR/03');
  const bom = buildDocumentDraft('Production BOM', 'HLPL-SLCT-EHW-BOM-01');
  assert.equal(invoice.type, 'INV');
  assert.equal(skills.type, 'SKILL');
  assert.equal(bom.type, 'BOM');
  assert.notDeepEqual(invoice.sections, bom.sections);
  for (const doc of [invoice, skills, bom]) {
    assert.doesNotMatch(JSON.stringify(doc), /STM32|4G LTE|APPROVED|DEMO signature|0-defect/);
    assert.ok(doc.sections.every(section => section.rows.every(row => row[1].startsWith('TBD'))));
  }
});

test('copy source values with provenance; project identification cannot supply invented technical results', () => {
  const source = { reference: 'INV-SOURCE', fields: { buyer: 'Selected buyer', quantity: '12' } };
  const project = { reference: 'PROJECT-B', fields: { quantity: '100', voltage: '24V' } };
  const draft = buildDocumentDraft('Tax Invoice', 'HLPL-B-FIN-INV-01', source, project);
  const rows = draft.sections.flatMap(section => section.rows);
  assert.deepEqual(rows.find(row => row[0] === 'buyer'), ['buyer', 'Selected buyer', 'INV-SOURCE']);
  assert.equal(rows.find(row => row[0] === 'quantity')[1], '12');
  const prs = buildDocumentDraft('Product Requirement Specification', 'HLPL-B-EHW-PRS-01', undefined, project);
  assert.ok(prs.sections.flatMap(section => section.rows).find(row => row[0] === 'voltage')[1].startsWith('TBD'));
});

test('unknown formats explicitly remain unsupported', () => {
  assert.equal(buildDocumentDraft('Unconfigured document', 'CUSTOM-123').supported, false);
});

test('ambiguous and substring-only names stay unsupported; explicit template IDs take precedence', () => {
  assert.equal(buildDocumentDraft('Inventory dashboard', 'generic').supported, false);
  assert.equal(buildDocumentDraft('BOM and QUO', 'generic').supported, false);
  assert.equal(buildDocumentDraft('BOM and QUO', 'generic', undefined, undefined, 'BOM').type, 'BOM');
  assert.equal(buildDocumentDraft('BOM', 'generic', undefined, undefined, 'unknown').supported, false);
});
test('draft snapshots retain source values and identify missing fields independently of later edits', () => {
  const source = { reference: 'SOURCE-1', fields: { lineItems: 'verified items' } };
  const draft = buildDocumentDraft('BOM', 'BOM-1', source);
  source.fields.lineItems = 'later change';
  assert.equal(draft.snapshot.source.fields.lineItems, 'verified items');
  assert.ok(draft.missingFields.includes('mpn'));
  assert.equal(draft.snapshot.releaseStatus, 'Unissued');
});

test('approved requirement and BOM sections are part of the same previewable unissued draft snapshot', () => {
  const base = buildDocumentDraft('Tentative Bill of Materials', 'HLPL-SLCT-EHW-BOM-TENTATIVE-01', undefined, undefined, 'BOM');
  const requirementRows = [['System voltage', '24 V', 'Customer Requirements sheet-1 · Rev 2 · locked']];
  const bomRows = [['Controller · 1 each', 'Part ID part-1 · MPN CTRL-1', 'Linked requirement · system_voltage']];
  const withSources = appendDraftSourceSection(
    appendDraftSourceSection(base, 'Locked Customer Requirements · Rev 2', requirementRows),
    'Linked BOM · BOM-TEST · Rev 03',
    bomRows,
  );
  requirementRows[0][1] = 'mutated after build';
  assert.equal(withSources.sections.at(-2).rows[0][1], '24 V');
  assert.deepEqual(withSources.sections.at(-1).rows[0], bomRows[0]);
  assert.equal(withSources.snapshot.releaseStatus, 'Unissued');
  const persisted = {
    templateType: withSources.type,
    templateVersion: withSources.templateVersion,
    catalogueFamilyId: withSources.catalogueFamilyId,
    sourceRecordId: null,
    projectRecordId: null,
    requirementBaseline: { sheetId: 'sheet-1', sourceRecordId: 'enquiry-1', projectRecordId: 'project-1', revision: 2, version: 4, scope: 'Client' },
    bomSource: { recordId: 'bom-1', reference: 'BOM-01', revision: '03', lifecycle: 'tentative', updatedAt: '2026-12-04T12:00:00.000Z' },
    releaseStatus: 'Unissued',
    completionPercentage: withSources.completionPercentage,
    missingFields: withSources.missingFields,
    sections: withSources.sections.map(section => ({ title: section.title, rows: section.rows })),
  };
  const restored = restoreDocumentDraftSnapshot(persisted);
  assert.deepEqual(restored.sections, withSources.sections);
  assert.deepEqual(restored.snapshot.requirementBaseline, persisted.requirementBaseline);
  assert.deepEqual(restored.snapshot.bomSource, persisted.bomSource);
  assert.equal(appendDraftSourceSection(base, 'empty', []).sections, base.sections);
});

test('persisted vault draft restores the exact sourced rows and stays unissued for print preview', () => {
  const source = { reference: 'HW-PRS-01', fields: { scope: 'Gateway controller', requirements: 'CAN-FD interface' } };
  const project = { reference: 'HLPL-BCU-02', fields: { customer: 'Northstar', quantity: '12' } };
  const draft = buildDocumentDraft('Product Requirement Specification', 'PRS-01', source, project, 'EHW-PRS');
  const persisted = {
    templateType: draft.type,
    templateVersion: draft.templateVersion,
    catalogueFamilyId: draft.catalogueFamilyId,
    sourceRecordId: 'source-id',
    projectRecordId: 'project-id',
    sourceReference: source.reference,
    projectReference: project.reference,
    projectPhase: 'TG_1',
    projectStage: 'HW_02',
    classification: draft.snapshot.classification,
    releaseStatus: 'Unissued',
    completionPercentage: draft.completionPercentage,
    missingFields: draft.missingFields,
    sections: draft.sections.map(section => ({ title: section.title, rows: section.rows.map(row => row.map(value => value ?? '')) })),
  };
  const restored = restoreDocumentDraftSnapshot(persisted);
  assert.deepEqual(restored.sections, draft.sections);
  assert.equal(restored.snapshot.source.reference, source.reference);
  assert.equal(restored.snapshot.project.reference, project.reference);
  assert.deepEqual(restored.snapshot.project.fields, { companyPhase: 'TG_1', currentStage: 'HW_02' });
  assert.deepEqual(restoreDocumentDraftSnapshot({ ...persisted, projectPhase: null, projectStage: null }).snapshot.project.fields, {});
  assert.equal(restored.snapshot.releaseStatus, 'Unissued');
  assert.match(restored.snapshot.classification, /internal confidential/);
  assert.equal(restoreDocumentDraftSnapshot({ ...persisted, releaseStatus: 'Released' }), undefined);
  assert.equal(restoreDocumentDraftSnapshot({ ...persisted, sections: [{ title: 'bad', rows: [['field', {}]] }] }), undefined);
});

test('client deliverable draft metadata never implies client access by document type', () => {
  const draft = buildDocumentDraft('Customer quotation', 'QUO-01', undefined, undefined, 'QUO');
  assert.match(draft.snapshot.classification, /release and access require explicit authorization/);
  assert.doesNotMatch(draft.snapshot.classification, /client access authorized/i);
});

test('Process 01 domain requirements sheets across all departments isolate domain fields without hardware boilerplate leakage', () => {
  const fwDraft = buildDocumentDraft('Firmware Requirements Spec', 'FW-FRS-01', undefined, undefined, 'FW-FRS');
  const swDraft = buildDocumentDraft('Software Requirements Spec', 'SW-SRS-01', undefined, undefined, 'SW-SRS');
  const mechDraft = buildDocumentDraft('Mechanical Requirements Spec', 'MECH-MRS-01', undefined, undefined, 'MECH-MRS');
  const finDraft = buildDocumentDraft('Financial Feasibility Sheet', 'FIN-CFS-01', undefined, undefined, 'FIN-CFS');
  const sitDraft = buildDocumentDraft('IT Infrastructure Spec', 'SIT-SRS-01', undefined, undefined, 'SIT-SRS');
  const hrDraft = buildDocumentDraft('Competency Readiness Spec', 'HROPS-CRS-01', undefined, undefined, 'HROPS-CRS');

  assert.equal(fwDraft.type, 'FW-FRS');
  assert.equal(swDraft.type, 'SW-SRS');
  assert.equal(mechDraft.type, 'MECH-MRS');
  assert.equal(finDraft.type, 'FIN-CFS');
  assert.equal(sitDraft.type, 'SIT-SRS');
  assert.equal(hrDraft.type, 'HROPS-CRS');

  // Verify firmware contains RTOS and CAN stacks, but not financial or HR fields
  const fwRows = fwDraft.sections.flatMap(s => s.rows).map(r => r[0]);
  assert.ok(fwRows.includes('targetMcu'));
  assert.ok(fwRows.includes('canJ1939Stack'));
  assert.ok(!fwRows.includes('grossMarginPercent'));
  assert.ok(!fwRows.includes('requiredEngineeringHeadcount'));

  // Verify software contains telematics & MQTT endpoints
  const swRows = swDraft.sections.flatMap(s => s.rows).map(r => r[0]);
  assert.ok(swRows.includes('telematicsProtocol'));
  assert.ok(swRows.includes('mqttEndpoints'));

  // Verify mechanical contains IP rating & gasket specifications
  const mechRows = mechDraft.sections.flatMap(s => s.rows).map(r => r[0]);
  assert.ok(mechRows.includes('dimensions'));
  assert.ok(mechRows.includes('ipRating'));

  // Verify financial contains margin & cost targets
  const finRows = finDraft.sections.flatMap(s => s.rows).map(r => r[0]);
  assert.ok(finRows.includes('targetBOMCost'));
  assert.ok(finRows.includes('grossMarginPercent'));

  // All unpopulated fields must strictly start with TBD without synthetic inventions
  for (const doc of [fwDraft, swDraft, mechDraft, finDraft, sitDraft, hrDraft]) {
    assert.doesNotMatch(JSON.stringify(doc), /FreeRTOS 10\.4|AIS-140 Annex 8|IP67 Standard|STM32F4/);
    assert.ok(doc.sections.every(section => section.rows.every(row => row[1].startsWith('TBD'))));
  }
});

test('Separate controlled subtypes (PFMEA/DFMEA, PPAP/PSW, 8D/NCR, ECR/ECO) resolve independently', () => {
  const dfmea = buildDocumentDraft('Design FMEA', 'HLPL-DFMEA-01', undefined, undefined, 'DFMEA');
  const pfmea = buildDocumentDraft('Process FMEA', 'HLPL-PFMEA-01', undefined, undefined, 'PFMEA');
  const ppap = buildDocumentDraft('PPAP Package', 'HLPL-PPAP-01', undefined, undefined, 'PPAP');
  const psw = buildDocumentDraft('Part Submission Warrant', 'HLPL-PSW-01', undefined, undefined, 'PSW');
  const eightD = buildDocumentDraft('8D Report', 'HLPL-8D-01', undefined, undefined, '8D');
  const ncr = buildDocumentDraft('Non-Conformance Report', 'HLPL-NCR-01', undefined, undefined, 'NCR');
  const ecr = buildDocumentDraft('Change Request', 'HLPL-ECR-01', undefined, undefined, 'ECR');
  const eco = buildDocumentDraft('Change Order', 'HLPL-ECO-01', undefined, undefined, 'ECO');

  assert.equal(dfmea.type, 'DFMEA');
  assert.equal(pfmea.type, 'PFMEA');
  assert.notDeepEqual(dfmea.sections, pfmea.sections);

  assert.equal(ppap.type, 'PPAP');
  assert.equal(psw.type, 'PSW');
  assert.notDeepEqual(ppap.sections, psw.sections);

  assert.equal(eightD.type, '8D');
  assert.equal(ncr.type, 'NCR');
  assert.notDeepEqual(eightD.sections, ncr.sections);

  assert.equal(ecr.type, 'ECR');
  assert.equal(eco.type, 'ECO');
  assert.notDeepEqual(ecr.sections, eco.sections);
});

test('Native file attachments and cryptographic SHA-256 metadata are preserved in draft snapshot', () => {
  const sampleAttachment = {
    filename: 'HLPL-SLCT-01-FW-RELEASE.hex',
    format: 'BIN/HEX',
    sizeBytes: 1048576,
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    uploadedAt: '2026-10-19T22:00:00Z',
    uploaderName: 'Devon Lane (FW Lead)',
  };
  const source = {
    reference: 'FW-SOURCE-01',
    fields: { targetMcu: 'NXP S32K144' },
    attachments: [sampleAttachment],
  };

  const draft = buildDocumentDraft('Firmware Release Spec', 'FW-FRS-01', source, undefined, 'FW-FRS');
  assert.equal(draft.attachments.length, 1);
  assert.equal(draft.attachments[0].sha256, sampleAttachment.sha256);
  assert.equal(draft.snapshot.source.attachments[0].filename, 'HLPL-SLCT-01-FW-RELEASE.hex');
});

test('Catalogue family IDs map correctly across commercial, engineering, production, and quality deliverables', () => {
  assert.equal(buildDocumentDraft('SOR', 'HLPL-SOR-01', undefined, undefined, 'SOR').catalogueFamilyId, 'D04');
  assert.equal(buildDocumentDraft('Review', 'HLPL-REVIEW-01', undefined, undefined, 'REVIEW').catalogueFamilyId, 'D05');
  assert.equal(buildDocumentDraft('Quotation', 'HLPL-QUO-01', undefined, undefined, 'QUO').catalogueFamilyId, 'D06');
  assert.equal(buildDocumentDraft('FW Spec', 'HLPL-FW-01', undefined, undefined, 'FW-FRS').catalogueFamilyId, 'D08');
  assert.equal(buildDocumentDraft('BOM', 'HLPL-BOM-01', undefined, undefined, 'BOM').catalogueFamilyId, 'D11');
  assert.equal(buildDocumentDraft('PSW', 'HLPL-PSW-01', undefined, undefined, 'PSW').catalogueFamilyId, 'D19');
  assert.equal(buildDocumentDraft('8D', 'HLPL-8D-01', undefined, undefined, '8D').catalogueFamilyId, 'D25');
  assert.equal(buildDocumentDraft('Invoice', 'HLPL-INV-01', undefined, undefined, 'INV').catalogueFamilyId, 'D26');
});

