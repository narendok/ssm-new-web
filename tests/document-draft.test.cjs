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

test('charter counts only unique populated catalogue IDs in the frozen input section',async()=>{
  const {mappedLockedRequirementCount:count}=await import('../src/lib/hardware-draft-summary.ts');
  const rows=[['INT-0013 Variant','Tracker'],['INT-0013 Variant','Tracker'],['INT-0047 Supply','TBD'],['AIS140-A3-ID Custom','Yes']];
  const sections=[{title:'Frozen inputs / simulated only',rows}];
  assert.equal(count(sections,true),1);
  assert.equal(count(sections,false),0);
  assert.equal(count([{title:'Notes',rows}],true),0);
});
test('saved kickoff charter opens without a new template or implied authorization',()=>{
  const saved={templateType:'PROJECT-CHARTER',templateVersion:'r1',completionPercentage:0,
    missingFields:['Sponsor authorization'],releaseStatus:'Unissued',
    sections:[{title:'Coordination plan',rows:[['Kickoff','Pending']]}]};
  const preview=restoreDocumentDraftSnapshot(saved);
  assert.equal(preview.type,saved.templateType);
  assert.equal(preview.isClientDeliverable,false);
  assert.deepEqual(preview.missingFields,saved.missingFields);
  assert.equal(preview.sections[0].rows[0][1],'Pending');
  for(const change of [{sections:[]},{releaseStatus:'Released'},{templateType:'UNKNOWN'},{sections:[{title:'Scope',rows:[['bad']]}]}])
    assert.equal(restoreDocumentDraftSnapshot({...saved,...change}),undefined);
});

test('AIS140 architecture draft template version tracks the latest structure revision', () => {
  const draft = buildDocumentDraft('AIS140 architecture', 'TEST', undefined, undefined, 'ARCH');
  assert.equal(draft.templateVersion, '2026-12-16.1');
});

test('P4 reports only project-specific approved allocations and separates spend from commitments', async () => {
  const { buildProjectBudgetVarianceDraft } = await import('../src/lib/project-budget-variance-draft.ts');
  const item = { id: 'included', kind: 'allocation', projectId: 'project', departmentId: 'EHW', version: 2,
    data: { status: 'Approved', currency: 'INR', allocatedAmount: 100, spentAmount: 120, committedAmount: 5,
      category: 'Prototypes', periodId: 'TEST-2026-Q4', startDate: '2026-10-01', endDate: '2026-12-31' } };
  const result = buildProjectBudgetVarianceDraft('project', 'TEST', 'EHW', [
    item, { ...item, id: 'other-project', projectId: 'elsewhere' },
    { ...item, id: 'other-role', departmentId: 'FW' },
    { ...item, id: 'pending', data: { ...item.data, status: 'Pending' } },
    { ...item, id: 'incomplete', data: { ...item.data, spentAmount: undefined } },
  ]);
  assert.deepEqual(result.sections[1].rows, [['INR', 'Budget 100.00 · Spent 120.00 · Committed 5.00', 'Actual minus budget 20.00 · 20.00% of budget']]);
  assert.deepEqual(result.sections[2].rows, [['included', 'Version 2',
    'Authorized project allocation ledger · Prototypes · TEST-2026-Q4 · 2026-10-01 to 2026-12-31']]);
  assert.ok(result.blockers.some(text => text.includes('incomplete')));
});

test('P3 totals only approved receipt-backed charges, separately by currency', async () => {
  const { buildProjectAssetCostDraft } = await import('../src/lib/project-asset-cost-draft.ts');
  const charge = (id, amount, currency, receiptReference, status = 'approved') => ({
    id, reference: id, title: id, status, type: 'Prototype consumables',
    fields: { revision: '01', actualAmount: amount, currency, receiptReference },
  });
  const draft = buildProjectAssetCostDraft({ id: 'p', reference: 'TEST' }, [
    charge('A', '0.10', 'INR', 'R-1'), charge('B', '0.20', 'INR', 'R-2'),
    charge('C', '1.00', 'USD', 'R-3'), charge('D', '9', 'INR', ''),
    charge('E', '9', 'INR', 'R-4', 'open'), charge('F', '9', 'INR', 'R-5'),
  ], ['R-1', 'R-2', 'R-3', 'R-4'].map(reference => ({
    id: reference, reference, type: 'Goods receipt', status: 'approved', fields: { revision: '02' },
  })));
  assert.deepEqual(draft.sections.at(-1).rows.map(row => row.slice(0, 2)), [['INR', '0.30'], ['USD', '1.00']]);
  assert.ok(draft.blockers.some(blocker => blocker.startsWith('D ·')));
  assert.doesNotMatch(JSON.stringify(draft), /Receipt R-4/);
  assert.match(JSON.stringify(draft), /Receipt R-1 Rev 02/);
  assert.ok(draft.blockers.some(blocker => blocker.startsWith('F ·')));
});

test('P2 schedule uses the selected department and keeps missing actuals after restoration', async () => {
  const { buildProjectScheduleDraft } = await import('../src/lib/project-schedule-draft.ts');
  const estimate = { engineeringHours: 4, plannedDurationDays: 2, stageDurationDays: { HW_31: 2 }, taskPlan: { inspect: { stageCode: 'HW_31', effortHours: 4 } } };
  const source = { id: 'sheet', revision: 1, version: 2, department_estimates: { EHW: estimate, FW: { ...estimate, engineeringHours: 200 } } };
  const schedule = buildProjectScheduleDraft(source, 'EHW');
  const restored = restoreDocumentDraftSnapshot({
    templateType: 'PROJECT-SCHEDULE', templateVersion: 'test', releaseStatus: 'Unissued',
    sections: schedule.sections, completionPercentage: 0, missingFields: schedule.blockers,
  });
  assert.deepEqual(restored.sections[1].rows[1], ['HW_31', '2 planned days · 4 planned engineering hours', 'Actual duration not recorded']);
  assert.doesNotMatch(JSON.stringify(restored.sections), /200 hours/);
  const record = { type: 'Stage execution', status: 'approved', reference: 'TEST-EXEC', fields: {
    stageCode: 'HW_31', lifecycleRevisionId: 'pin-1', revision: '02',
    actualStartedAt: '2026-12-10T08:00:00Z', actualCompletedAt: '2026-12-10T12:30:00Z',
  } };
  source.department_estimates.EHW.lifecycleRevisionId = 'pin-1';
  assert.match(buildProjectScheduleDraft(source, 'EHW', [record]).sections[1].rows[1][2], /^4.5 elapsed hours .*TEST-EXEC Rev 02/);
  assert.match(buildProjectScheduleDraft(source, 'EHW', [record, record]).sections[1].rows[1][2], /Conflicting/);
  assert.match(buildProjectScheduleDraft(source, 'EHW', [{ ...record, status: 'pending' }]).sections[1].rows[1][2], /not recorded/);
  const external = { id: 'booking-1', type: 'External lead time', status: 'approved', title: 'Lab booking', reference: 'TEST-LAB', fields: { leadTimeDays: '0', revision: '01' } };
  const withBooking = buildProjectScheduleDraft(source, 'EHW', [external, { ...external, title: 'Unreviewed booking', status: 'open' }]);
  assert.deepEqual(withBooking.sections[2].rows[0], ['Lab booking', '0 days', 'TEST-LAB · Rev 01 · Record booking-1']);
  assert.equal(withBooking.sections[2].rows.some(row => row[0] === 'Unreviewed booking'), false);
});

test('project audit only cites the selected department and exact project links', async () => {
  const { buildProjectCycleAudit } = await import('../src/lib/project-cycle-audit.ts');
  const project = { id: 'project', reference: 'TEST', fields: { currentStage: 'HW_31' } };
  const doc = { id: 'doc', projectId: 'project', departmentId: 'EHW', uploadScope: 'internal', title: 'Controlled draft' };
  const approval = { id: 'review', title: 'QA decision', department_id: 'EHW', record_id: 'deliverable', outcome: 'approved', evidence_revision: '03' };
  const audit = buildProjectCycleAudit(project, [doc, { ...doc, id: 'other', departmentId: 'FW' }], 'EHW', new Set(['deliverable']), [
    approval, { ...approval, id: 'cross-dept', department_id: 'FW' }, { ...approval, id: 'cross-project', record_id: 'elsewhere' },
  ]);
  const register = audit.sections.find(section => section.title === 'Department approval register');
  assert.equal(register.rows.length, 2);
  assert.match(register.rows[1][2], /Approval review .* Evidence Rev 03/);
  assert.doesNotMatch(JSON.stringify(audit), /cross-dept|cross-project|Vault other/);
  assert.ok(audit.blockers.includes('Controlled release and archival evidence'));
});

test('stage recommendations distinguish verification planning and test execution', async () => {
  const { recommendedLifecycleDrafts } = await import('../src/lib/lifecycle-intake-drafts.ts');
  assert.deepEqual(recommendedLifecycleDrafts('G0_02'), ['TECH-CLR', 'HW-FEAS', 'KEY-PARTS']);
  assert.deepEqual(recommendedLifecycleDrafts('HW_14'), ['DVP-PLAN']);
  assert.deepEqual(recommendedLifecycleDrafts('HW_31'), ['BRINGUP-MATRIX', 'UNIT-EVIDENCE']);
  assert.deepEqual(recommendedLifecycleDrafts('G7_02'), ['STATION-WIRING', 'EOL-SOP']);
  assert.deepEqual(recommendedLifecycleDrafts('G8_04'), ['BRINGUP-MATRIX', 'STATION-WIRING', 'UNIT-EVIDENCE', 'EOL-SOP']);
  assert.deepEqual(recommendedLifecycleDrafts(undefined), []);
});

test('lifecycle intake keeps zero and false and never promotes proposed values to approved', async () => {
  const { buildLifecycleIntakeSections } = await import('../src/lib/lifecycle-intake-drafts.ts');
  const parameter = (id) => ({ id, label: id + ' · Selection', lead: 'EHW' });
  const code = 'INT-0047';
  const second = 'INT-0048';
  const input = {
    id: 'sheet', revision: 1, version: 4, status: 'Draft', custom_parameters: [parameter(code), parameter(second)],
    parameter_values: { [code]: { input: '0', finalValue: '0' }, [second]: { input: 'false', finalValue: 'false' } },
  };
  const catalogue = [code, second].map(id => ({ id, unit: 'V' }));
  const draft = buildLifecycleIntakeSections('TECH-CLR', input, catalogue);
  assert.deepEqual(draft.sections[1].rows.map(row => row[1]), ['Under clarification · 0', 'Under clarification · false']);
  const approved = buildLifecycleIntakeSections('DVP-PLAN', { ...input, status: 'Approved' }, catalogue);
  const approvedMatrix = approved.sections.find(section => section.title === 'Requirement-to-test planning matrix · not executed');
  assert.match(approvedMatrix.rows[0][1], /Target: Approved · 0 V/);
  assert.match(approvedMatrix.rows[1][1], /Target: Approved · false · Method/);
  assert.equal(approved.blockers.length, 2); // each included requirement needs a planned method and acceptance criteria
  assert.ok(approved.sections.every(section => !section.rows.some(row => row.includes('PASS'))));
});

test('approved baselines keep missing values as document inputs, not pending requirement approval', async () => {
  const { buildLifecycleIntakeSections } = await import('../src/lib/lifecycle-intake-drafts.ts');
  const sheet = {
    id: 'frozen-sheet', source_record_id: 'sor-source', project_record_id: 'project', revision: 1, version: 129, status: 'Approved',
    custom_parameters: [{ id: 'voltage', label: 'INT-0047 · Nominal voltage', lead: 'EHW' }],
    parameter_values: { voltage: { input: '24', required: true, source: 'Synthetic TEST intake' } },
  };
  const draft = buildLifecycleIntakeSections('HW-FEAS', sheet, [{ id: 'INT-0047', name: 'Nominal voltage', unit: 'V' }]);
  assert.match(draft.sections[1].rows[0][1], /Approved baseline · final value not recorded/);
  assert.match(draft.sections[2].rows[0][1], /approved baseline does not record a final value/);
  assert.match(draft.sections[2].rows[0][1], /no value is invented/);
  assert.doesNotMatch(JSON.stringify(draft), /requirements? approval pending|release review pending/i);
});

test('lifecycle intake drafts include custom requirements as traceable prose without inventing approval', async () => {
  const { buildLifecycleIntakeSections } = await import('../src/lib/lifecycle-intake-drafts.ts');
  const input = {
    id: 'sheet-custom', source_record_id: 'sor-source', revision: 2, version: 8, status: 'Draft',
    custom_parameters: [{ id: 'trailer-rfid', label: 'Trailer RFID input', hint: 'Unit: tags\nAsk when: trailer identification is in project scope\nStandard: AIS-140 Amendment 3', lead: 'FW', reviewers: ['QA'] }],
    parameter_values: { 'trailer-rfid': { input: '2 readers', finalValue: '2 readers', required: true, source: 'Synthetic AIS140 SOR §4.2' } },
  };
  const draft = buildLifecycleIntakeSections('TECH-PRS', input, []);
  assert.equal(draft.blockers.length, 1);
  assert.match(draft.sections[1].rows[0][1], /Under clarification · 2 readers/);
  assert.match(draft.sections[2].rows[0][1], /remains under clarification and is not an agreed baseline value/);
  assert.match(draft.sections[2].rows[0][1], /2 readers/);
  assert.doesNotMatch(draft.sections[2].rows[0][1], /2 readers tags/);
  assert.match(draft.sections[2].rows[0][2], /Synthetic AIS140 SOR §4\.2/);

  const approved = buildLifecycleIntakeSections('DVP-PLAN', { ...input, status: 'Approved' }, []);
  assert.equal(approved.blockers.length, 1); // method/configuration and acceptance criteria remain an owner input
  const approvedMatrix = approved.sections.find(section => section.title === 'Requirement-to-test planning matrix · not executed');
  assert.ok(approved.sections.find(section => section.title === 'Plan purpose, scope and control'));
  assert.match(approvedMatrix.rows[0][1], /Approved · 2 readers/);
  assert.match(approvedMatrix.rows[0][1], /Planned only · not executed · no result asserted/);
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const docx = buildDraftDocx({ documentId:'AIS140-PRS-TEST', title:'AIS140 Product Requirement Specification', revision:'Rev 01' },
    restoreDocumentDraftSnapshot({ templateType:'DVP-PLAN', templateVersion:'test-v1', releaseStatus:'Unissued', sections:approved.sections, missingFields:approved.blockers }),
    { companyName:'TEST', techCenter:'', plantLocation:'', confidentialityNotice:'', complianceFooter:'' });
  const body = strFromU8(unzipSync(docx)['word/document.xml']);
  assert.match(body, /Approved · 2 readers/);
  assert.match(body, /Planned only · not executed · no result asserted/);
});

test('workbook uses an approved exact-baseline tolerance and leaves readings blank', async () => {
  const { approvedTestTolerances, blockedTestRequirements } = await import('../src/lib/hardware-engineering-sources.ts');
  const { buildHardwareDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const trace = [{ id: 'INT-0047', section: 'Test Parameters', unit: 'V', missing: false, value:'24000 mV', source:'Requirements Rev 1 v5 · Owner EHW' }];
  const record = { id: 'test-1', reference: 'TEST-LIMIT-01', type: 'Test specification', status: 'approved', fields: {
    masterId: 'INT-0047', minimumTolerance: '23.5', maximumTolerance: '24.5', toleranceUnit: 'V', testCondition: 'Synthetic bench check',
    revision: '02', requirementSheetId: 'sheet-1', requirementVersion: '5',
  } };
  const baseline = { id: 'sheet-1', version: 5 };
  assert.equal(approvedTestTolerances([record], { ...baseline, version: 6 }, trace).rows.length, 0);
  const reviewed = approvedTestTolerances([record], baseline, trace);
  const snapshot = { templateType: 'BRINGUP-MATRIX', releaseStatus: 'Unissued', sections: [
    { title: 'Test Parameters', rows: [['INT-0047 · Nominal voltage', '24 V', 'Requirements Rev 1 v5 · Owner EHW · Unit V']] }, reviewed,
  ] };
  const sheet = strFromU8(unzipSync(buildHardwareDraftWorkbook(snapshot, 'Synthetic TEST'))['xl/worksheets/sheet3.xml']);
  assert.match(sheet, /23\.5 to 24\.5 V/);
  assert.match(sheet, /TEST-LIMIT-01 · Rev 02/);
  const matrixRow = sheet.match(/<row r="\d+">[^]*?<\/row>/g).find(row => row.includes('>INT-0047<'));
  assert.match(matrixRow, /<c r="J\d+"[^>]*><is><t[^>]*><\/t>/);
  assert.match(matrixRow, /<c r="L\d+"[^>]*><is><t[^>]*><\/t>/);
  const outside = { ...record, fields:{...record.fields,minimumTolerance:'11.5',maximumTolerance:'12.5'} };
  const incompatible = approvedTestTolerances([outside],baseline,trace);
  assert.deepEqual(incompatible.rows,[]);
  assert.match(incompatible.withheldRows[0].join(' '), /excludes locked nominal 24000 mV.*11.5 to 12.5 V.*TEST-LIMIT-01 · Rev 02.*Owner QA \/ EHW/);
  const staleSection = {title:reviewed.title,rows:[['INT-0047','11.5 to 12.5 V','Approved synthetic limit','V','Synthetic check']]};
  const staleSheet = strFromU8(unzipSync(buildHardwareDraftWorkbook({ ...snapshot, sections:[snapshot.sections[0],staleSection] },'Synthetic TEST'))['xl/worksheets/sheet3.xml']);
  assert.match(staleSheet,/Reference only — approved tolerance excludes locked nominal 24 v/i);
  assert.doesNotMatch(staleSheet,/11.5 to 12.5 V/);
  const conflict = approvedTestTolerances([record, { ...record, id: 'test-2' }], baseline, trace);
  assert.equal(conflict.missingFields.length, 1);
  const conflicted = strFromU8(unzipSync(buildHardwareDraftWorkbook({ ...snapshot, sections: [snapshot.sections[0], conflict] }, 'Synthetic TEST'))['xl/worksheets/sheet3.xml']);
  assert.match(conflicted, /Reference only — conflicting approved tolerances/);
  const conflictedSupply = {title:'EOL Setup',rows:[['nominalSupplyVoltage', 'BLOCKED — EHW to reconcile: source «12 V» / locked requirement «24 V»', 'TEST-SCHEMATIC · Rev 01 · INT-0047 · Requirements Rev 1 v5 · Owner EHW']]};
  const blockers = blockedTestRequirements([snapshot.sections[0], conflictedSupply]);
  const withheld = approvedTestTolerances([record], baseline, trace, blockers);
  assert.equal(withheld.rows.length, 0);
  assert.match(withheld.missingFields[0], /INT-0047.*requires review/);
  assert.match(withheld.withheldRows[0][2], /TEST-LIMIT-01 · Rev 02/);
  const oldSnapshotConflict = { ...snapshot, sections: [...snapshot.sections, conflictedSupply] };
  const conflictExport = strFromU8(unzipSync(buildHardwareDraftWorkbook(oldSnapshotConflict, 'Synthetic TEST'))['xl/worksheets/sheet3.xml']);
  assert.doesNotMatch(conflictExport, /23\.5 to 24\.5 V/);
  assert.match(conflictExport, /Reference only — approved engineering source or locked requirement requires review/);
  const duplicate = { title:'Test Parameters', rows:[...snapshot.sections[0].rows, ['INT-0047 · Nominal voltage','12 V','Requirements Rev 1 v5']] };
  assert.equal(blockedTestRequirements([duplicate]).get('INT-0047'), 'Multiple locked values require review');
  const reused = { title:'Verified reusable PCB evidence', rows:[['INT-0047 · Controlled PCB', 'Review difference: PCB «12 V» / baseline «24 V» · EHW', 'Asset pcb-1 · Rev 02']] };
  assert.equal(blockedTestRequirements([reused]).get('INT-0047'), 'Verified reusable PCB value requires review');
  const withUnresolved = unzipSync(buildHardwareDraftWorkbook({
    ...snapshot,
    missingFields: ['INT-0999 · confirm catalogue mapping'],
    sections: [...snapshot.sections, {
      title: 'Unresolved requirement mappings',
      rows: [['INT-0999 · Legacy input', 'Catalogue mapping pending', 'Requirements Rev 1 v5 · Owner EHW · Release review pending']],
    }, {
      title: 'Other selected requirement dispositions',
      rows: [['INT-0048 · Minimum operating voltage', 'Not applicable · External supply is out of scope', 'Requirements Rev 1 v5 · Owner EHW · Unit V']],
    }],
  }, 'Synthetic TEST'));
  assert.match(strFromU8(withUnresolved['xl/worksheets/sheet1.xml']), /INT-0999 · confirm catalogue mapping/);
  assert.match(strFromU8(withUnresolved['xl/worksheets/sheet5.xml']), /Requirements Rev 1 v5 · Owner EHW · Release review pending/);
  assert.match(strFromU8(withUnresolved['xl/worksheets/sheet5.xml']), /Not applicable · External supply is out of scope/);
  assert.doesNotMatch(strFromU8(withUnresolved['xl/worksheets/sheet3.xml']), /INT-0999|INT-0048/);
});

test('current Bring-Up matrix uses reviewed test point and stimulus before it exposes same-specification limits', async () => {
  const { approvedTestTolerances, reviewTestExecutionPlan } = await import('../src/lib/hardware-engineering-sources.ts');
  const { recordFields, recordFieldValues, recordFormSpec, projectLinkModeForRecordType } = await import('../src/lib/record-form-catalogue.ts');
  const { buildHardwareDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync,strFromU8 } = require('fflate');
  const trace=[{id:'INT-0047',section:'Test Parameters',unit:'V',owner:'EHW',missing:false,value:'24 V',source:'Requirements Rev 1 v12 · Unit V'}];
  const baseline={id:'sheet',version:12};
  const fields={...recordFieldValues(recordFormSpec('QA'),'Test specification',{revision:'03',testId:'VU-07',testStage:'Rail check',netTestPoint:'J1 pin 1 / TP9',testCondition:'Synthetic controlled 24 V setup',minimumTolerance:'23.9',maximumTolerance:'24.1'}),
    masterId:'INT-0047',toleranceUnit:'V',requirementSheetId:'sheet',requirementVersion:'12'};
  const record={id:'specific-1',type:'Test specification',reference:'SPEC-TEST',status:'approved',fields};
  assert.equal(projectLinkModeForRecordType('QA','Test specification'),'required');
  assert.ok(recordFields(recordFormSpec('QA'),'Test specification').find(field=>field.key==='testStage').options.includes('EOL'));
  const execution=reviewTestExecutionPlan([record],baseline,trace);
  assert.deepEqual(execution.missingFields,[]);
  const tolerance=approvedTestTolerances([record],baseline,trace);
  const sections={title:'Test Parameters',rows:[['INT-0047 · Nominal voltage','24 V',trace[0].source]]};
  const exportRows=(plan, limits=tolerance)=>strFromU8(unzipSync(buildHardwareDraftWorkbook({templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued',projectStage:'OLD',
    sections:[sections,plan,limits]},'Test'))['xl/worksheets/sheet3.xml']);
  const matrix=exportRows(execution);
  const actual=matrix.match(/<row r="\d+">[^]*?<\/row>/g).find(row=>row.includes('>VU-07<'));
  assert.match(actual,/<c r="A\d+"[^>]*><is><t[^>]*>VU-07<.*Rail check.*J1 pin 1 \/ TP9.*Synthetic controlled 24 V setup.*<c r="F\d+"[^>]*><is><t[^>]*>INT-0047<.*<c r="G\d+"[^>]*><is><t[^>]*>SPEC-TEST · Rev 03.*23.9 to 24.1 V.*SPEC-TEST · Rev 03/);
  assert.match(actual,/<c r="J\d+"[^>]*><is><t[^>]*><\/t>.*<c r="L\d+"[^>]*><is><t[^>]*><\/t>/);
  assert.match(matrix,/<autoFilter ref="A\d+:O\d+"\/>/);
  const filterHeaderRow = matrix.match(/<autoFilter ref="A(\d+):O\d+"\/>/)[1];
  const workbook = unzipSync(buildHardwareDraftWorkbook({
    templateType:'BRINGUP-MATRIX', releaseStatus:'Unissued', sections:[sections,execution,tolerance],
  },'Test'));
  assert.ok(strFromU8(workbook['xl/workbook.xml']).includes(
    `<definedName name="_xlnm.Print_Titles" localSheetId="2">&apos;Test Parameters&apos;!$${filterHeaderRow}:$${filterHeaderRow},&apos;Test Parameters&apos;!$A:$A</definedName>`,
  ));
  assert.ok(matrix.includes(`<c r="A${filterHeaderRow}" s="2"`));
  assert.match(matrix, /<pageSetup[^>]*scale="85"/);
  assert.doesNotMatch(actual,/>OLD<|>Nominal voltage</);
  const withoutPlan=reviewTestExecutionPlan([{...record,fields:{...fields,netTestPoint:''}}],baseline,trace);
  assert.ok(withoutPlan.missingFields.some(item=>item.includes('test point')));
  assert.match(exportRows(withoutPlan),/Reference only — reviewed test ID and execution details are missing/);
  assert.doesNotMatch(exportRows(withoutPlan),/23.9 to 24.1 V/);
  assert.match(exportRows(execution,approvedTestTolerances([{...record,id:'other'}],baseline,trace)),/tolerance does not belong/);
  assert.match(reviewTestExecutionPlan([record],{...baseline,version:13},trace).missingFields[0],/approve a test specification for this baseline/);
  assert.match(reviewTestExecutionPlan([record,{...record,id:'duplicate'}],baseline,trace).missingFields[0],/multiple approved/);
});

test('Bring-Up merges equivalent locked test rows and preserves both source references', async () => {
  const {buildHardwareDraftWorkbook}=await import('../src/lib/hardware-draft-xlsx.ts');
  const {unzipSync,strFromU8}=require('fflate');
  const render=value=>strFromU8(unzipSync(buildHardwareDraftWorkbook({templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued',sections:[
    {title:'Test Parameters',rows:[['INT-0047 · Supply','24 V','Requirements Rev 1 v43 · Unit V · Source A']]},
    {title:'Applicable locked master requirements',rows:[['INT-0047 · Supply',value,'Requirements Rev 1 v43 · Unit mV · Source B']]},
    {title:'Reviewed test tolerances',rows:[['INT-0047','23.8 to 24.2 V','Synthetic approved specification','V']]},
  ]},'TEST'))['xl/worksheets/sheet3.xml']);
  const same=render('24000 mV');
  assert.equal((same.match(/>INT-0047</g)||[]).length,1);
  assert.match(same,/23.8 to 24.2 V.*Source A \| Requirements Rev 1 v43 · Unit mV · Source B/);
  const conflict=render('12 V');
  assert.equal((conflict.match(/>INT-0047</g)||[]).length,2);
  assert.match(conflict,/Reference only —/);
  assert.doesNotMatch(conflict,/>23.8 to 24.2 V</);
});

test('Bring-Up EOL Setup shows locked variant and engineering applicability without adding a worksheet', async () => {
  const {buildHardwareDraftWorkbook}=await import('../src/lib/hardware-draft-xlsx.ts');
  const {unzipSync,strFromU8}=require('fflate');
  const base={templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued'};
  const workbook=sections=>unzipSync(buildHardwareDraftWorkbook({...base,sections},'Shared TEST'));
  const populated=workbook([
    {title:'EOL Setup',rows:[['INT-0013 · Required product variant','V2','Requirements Rev 1 v73 · Owner EHW']]},
    {title:'Engineering source applicability',rows:[
      ['Product variant applicability · Fixture A','V2','Fixture A · Rev 02'],
      ['Product variant applicability · Fixture B','BLOCKED — source variant mismatch','Fixture B · Rev 01 · Owner EHW / EMF'],
    ]},
  ]);
  const setup=strFromU8(populated['xl/worksheets/sheet2.xml']);
  assert.match(setup,/Variant Applicability.*INT-0013.*V2.*Requirements Rev 1 v73.*Fixture A · Rev 02.*BLOCKED.*Fixture B · Rev 01/);
  assert.equal((setup.match(/INT-0013/g)||[]).length,1);
  assert.doesNotMatch(strFromU8(populated['xl/worksheets/sheet5.xml']),/Fixture A · Rev 02/);
  assert.equal(Object.keys(populated).filter(key=>/^xl\/worksheets\/sheet\d+\.xml$/.test(key)).length,5);
  assert.match(strFromU8(workbook([])['xl/worksheets/sheet2.xml']),/Variant not recorded in this saved draft.*Owner EHW/);
});

test('approved fixture circuit rows reach the Jig Connection Map as separate columns', async () => {
  const { reviewJigCircuits } = await import('../src/lib/hardware-engineering-sources.ts');
  const { buildHardwareDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const fixture = {id:'fixture-id',type:'Fixture wiring',reference:'JIG-TEST-01',status:'approved',fields:{revision:'04',jigCircuitRows:'J1|1|A1|Synthetic sense input|SENSE|Blue|24 AWG|CONNECTED;J1|2||Reserved||||NC;J1|3||Unused option||||DNP'}};
  const verified = reviewJigCircuits([fixture]);
  assert.deepEqual(verified.missingFields, []);
  assert.deepEqual(verified.rows[1].slice(3), ['J1','2','','Reserved','','','','NC']);
  const snapshot = {templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued',sections:[verified]};
  const map = strFromU8(unzipSync(buildHardwareDraftWorkbook(snapshot,'Fixture test'))['xl/worksheets/sheet4.xml']);
  assert.match(map, />Fixture channel<.*>Wire gauge<.*>Reviewed fixture revision</);
  assert.match(map, /r="C8"[^>]*><is><t[^>]*>A1<.*r="G8"[^>]*><is><t[^>]*>24 AWG</);
  assert.match(map, />JIG-TEST-01 · Rev 04 · Record fixture-id</);
  assert.match(map, />NC</);
  assert.match(map, />DNP</);
  const {buildDraftDocx} = await import('../src/lib/document-draft-docx.ts');
  const word = section => strFromU8(unzipSync(buildDraftDocx({documentId:'JIG-01',title:'Fixture test',revision:'Rev 01'},
    restoreDocumentDraftSnapshot({templateType:'STATION-WIRING',templateVersion:'v1',releaseStatus:'Unissued',sections:[section],missingFields:section.missingFields}),
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}))['word/document.xml']);
  const wiring = word(verified);
  assert.match(wiring, /Reviewed fixture: JIG-TEST-01 · Rev 04.*<w:tbl>.*<w:tblHeader\/>.*DUT connector.*Connection state/);
  assert.match(wiring, /<w:tc><w:tcPr><w:tcW[^>]+\/><\/w:tcPr><w:p><w:r><w:t[^>]*>A1<\/w:t>.*>24 AWG<.*>CONNECTED<.*>NC<.*>DNP</);
  assert.deepEqual(reviewJigCircuits([fixture,{...fixture,id:'other',reference:'JIG-TEST-02'}],fixture.id).rows,verified.rows);
  assert.equal(reviewJigCircuits([fixture,{...fixture,id:'other',status:'draft'}],'other').missingFields.length,1);
  const changed = mapValue => ({...fixture,fields:{...fixture.fields,jigCircuitRows:mapValue}});
  for (const records of [[{...fixture,status:'draft'}], [fixture,{...fixture,id:'other',reference:'JIG-TEST-02'}], [changed('J1|2|A2|Reserved||||NC')], [changed('J1|2||Reserved||||NC;J1|2||Option||||DNP')]]) {
    const blocked = reviewJigCircuits(records);
    assert.equal(blocked.missingFields.length, 1);
    assert.match(blocked.rows[0][1], /^BLOCKED/);
    assert.match(blocked.rows[0][2], /Owner EHW \/ EMF/);
    assert.match(word(blocked), /BLOCKED/);
    assert.doesNotMatch(word(blocked).split("Document review and release (separate from requirements approval)")[0], /<w:tbl>/);
  }
});

test('fixture circuit links require a reviewed pin and the exact applicable locked Master ID', async () => {
  const { fixtureRequirementSection, reviewFixtureRequirementLinks, reviewJigCircuits } = await import('../src/lib/hardware-engineering-sources.ts');
  const { buildHardwareDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const baseline={id:'sheet',version:43};
  const trace=[{id:'INT-0047',value:'24 V',source:'Requirements Rev 1 v43 · Owner EHW · Synthetic SOR',missing:false}];
  const fixture={id:'fixture',type:'Fixture wiring',status:'approved',reference:'TEST-FIXTURE',fields:{
    revision:'02',jigCircuitRows:'J1|1|CH-24|Rail sense|SENSE|Red|24 AWG|CONNECTED',
    fixtureRequirementRows:'j1|1|INT-0047',requirementSheetId:'sheet',requirementVersion:'43',
  }};
  const read=(changes={},locked=baseline,requirements=trace)=>reviewFixtureRequirementLinks(
    reviewJigCircuits([{...fixture,fields:{...fixture.fields,...changes}}]),locked,requirements);
  const section=read();
  assert.deepEqual(section.missingFields,[]);
  assert.deepEqual(section.rows[0].slice(3),['J1','1','CH-24','INT-0047','24 V']);
  assert.match(section.rows[0][2],/TEST-FIXTURE · Rev 02 · Record fixture.*Rev 1 v43 · Owner EHW · Synthetic SOR/);
  for(const failed of [read({requirementVersion:'42'}),read({}, {id:'another',version:43}),read({fixtureRequirementRows:'J1|3|INT-0047'}),
    read({jigCircuitRows:'J1|1||Reserved||||NC'}),
    read({fixtureRequirementRows:'J1|1|INT-0047;j1|1|INT-0047'}),read({},baseline,[]),
    read({},baseline,[...trace,{...trace[0],value:'12 V'}]),read({},baseline,[{...trace[0],missing:true}])]){
    assert.ok(failed.missingFields.length);
    assert.ok(failed.rows.every(row=>row.length===3 && row[1].startsWith('BLOCKED')));
  }
  const mixed=read({fixtureRequirementRows:'J1|1|INT-0047\nJ1|1|INT-0100'});
  const snapshot={templateVersion:'test',releaseStatus:'Unissued',sections:[mixed],missingFields:mixed.missingFields};
  const excel=strFromU8(unzipSync(buildHardwareDraftWorkbook({...snapshot,templateType:'BRINGUP-MATRIX'},'Synthetic fixture'))['xl/worksheets/sheet4.xml']);
  assert.match(excel,new RegExp(fixtureRequirementSection+'.*Master ID.*CH-24.*INT-0047.*24 V.*Rev 02'));
  const docx=buildDraftDocx({documentId:'FIX-TEST',title:'Synthetic fixture',revision:'01'},restoreDocumentDraftSnapshot({...snapshot,templateType:'STATION-WIRING'}),
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''});
  const word=strFromU8(unzipSync(docx)['word/document.xml']);
  assert.match(word,/Fixture circuit requirement traceability.*INT-0100.*BLOCKED.*<w:tbl>.*Master ID.*CH-24.*INT-0047.*24 V.*Rev 02/);
});

test('Bring-Up uses a reviewed functional criterion without inventing limits or observed results', async () => {
  const {bindControlledReviewDecisions,reviewTestExecutionPlan,reviewedFunctionalCriteriaSection,approvedTestTolerances}=await import('../src/lib/hardware-engineering-sources.ts');
  const {buildHardwareDraftWorkbook}=await import('../src/lib/hardware-draft-xlsx.ts');
  const {unzipSync,strFromU8}=require('fflate');
  const baseline={id:'sheet',version:45};
  const trace=[{id:'INT-0626',section:'Test Parameters',value:'Device firmware | Synthetic corridor',owner:'FW',source:'Requirements Rev 1 v45',unit:'Text / Choice'}];
  const record={id:'spec',reference:'SPEC-TEST',type:'Test specification',status:'approved',fields:{
    revision:'02',masterId:'INT-0626',requirementSheetId:'sheet',requirementVersion:'45',testId:'ALERT-01',testStage:'Functional checks',
    netTestPoint:'Synthetic event log',testCondition:'Replay synthetic inside and outside route fixtures',testAcceptanceKind:'Functional observation',
    testFunctionalCriterion:'Outside-route fixture creates one event; inside-route fixture creates none.',
  }};
  const decision={id:'approval',record_id:'spec',outcome:'approved',evidence_revision:'02',decided_at:'2026-12-13T12:00:00Z'};
  const [reviewed]=bindControlledReviewDecisions([record],[decision]);
  const plan=reviewTestExecutionPlan([reviewed],baseline,trace);
  assert.deepEqual(plan.missingFields,[]);
  assert.deepEqual(plan.functionalRows,[['INT-0626',record.fields.testFunctionalCriterion,'SPEC-TEST · Rev 02 · Record spec · Approval approval · 2026-12-13T12:00:00Z','spec','SPEC-TEST','02']]);
  assert.deepEqual(approvedTestTolerances([record],baseline,trace).rows,[]);
  const snapshot={templateType:'BRINGUP-MATRIX',templateVersion:'2026-12-13.5',releaseStatus:'Unissued',sections:[
    {title:'Test Parameters',rows:[['INT-0626 · Corridor',trace[0].value,trace[0].source]]},
    {title:plan.title,rows:plan.rows},{title:reviewedFunctionalCriteriaSection,rows:plan.functionalRows},
  ]};
  const x=s=>strFromU8(unzipSync(buildHardwareDraftWorkbook(s,'Synthetic'))['xl/worksheets/sheet3.xml']);
  const sheet=x(snapshot);
  assert.match(sheet,/Functional pass criterion.*ALERT-01.*Not applicable · functional observation.*Outside-route fixture creates one event.*SPEC-TEST · Rev 02/);
  assert.match(sheet,/autoFilter ref="A\d+:Q\d+"/);
  assert.match(sheet,/How to use this matrix.*Reference only.*before assigning PASS or FAIL/);
  const resultRow = sheet.match(/<row r="(\d+)"><c r="A\d+"[^>]*><is><t[^>]*>ALERT-01<\/t>/)?.[1];
  assert.ok(resultRow);
  for(const column of ['J','K','L','M','N'])assert.match(sheet,new RegExp(`r="${column}${resultRow}"[^>]* t="inlineStr"><is><t xml:space="preserve"></t>`));
  for(const bad of [{...record,status:'draft'},{...record,fields:{...record.fields,testFunctionalCriterion:'As expected'}},
     {...record,fields:{...record.fields,minimumTolerance:'0'}},{...record,fields:{...record.fields,requirementVersion:'44'}}]) {
    const rejected=reviewTestExecutionPlan([bad],baseline,trace);
    assert.ok(rejected.missingFields.length);
    assert.deepEqual(rejected.functionalRows,[]);
  }
  const collision = x({...snapshot,sections:[...snapshot.sections,{title:'Reviewed test tolerances',rows:[['INT-0626','0 to 1 E','OTHER','E','condition','spec']]}]});
  assert.match(collision,/Reference only — review conflicting functional criteria or tolerance evidence/);
  assert.doesNotMatch(collision,/Outside-route fixture creates one event/);
  const revised={...record,fields:{...record.fields,revision:'03'}};
  const stale=bindControlledReviewDecisions([revised],[decision]);
  const held=reviewTestExecutionPlan(stale,baseline,trace);
  assert.deepEqual(held.functionalRows,[]);
  assert.match(held.rows[0][2],/SPEC-TEST · Rev 03 · Record spec/);
  assert.match(held.missingFields[0],/approve the current test specification revision/);
  const heldSheet=x({...snapshot,sections:[snapshot.sections[0],{title:held.title,rows:held.rows}]});
  assert.doesNotMatch(heldSheet,/Outside-route fixture creates one event/);
});

test('fixture maps and safety controls remain bound to the same approved fixture in Word and the five-tab workbook', async () => {
  const { reviewEolSopStationInstructions, reviewJigCircuits, reviewStationFixtureTables, scopeFixtureRecords } = await import('../src/lib/hardware-engineering-sources.ts');
  const { recordFormSpec, recordFieldValues } = await import('../src/lib/record-form-catalogue.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { buildHardwareDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const fixture = {id:'exact',type:'Fixture wiring',reference:'FIX-TEST',status:'approved',fields:recordFieldValues(recordFormSpec('EMF'), 'Fixture wiring', {
    revision:'05',jigCircuitRows:'J1|1|CH-01|Synthetic input|SENSE|Blue|24 AWG|CONNECTED;J1|2||Reserved||||NC',
    pogoProbeRows:'P-01|CH-01|TP-05|Synthetic contact',
    fixtureSwitchRows:'K-02|CH-01|Open|Closed|Open|DWG-TEST',
    simulatedLoadRows:'L-01|CH-01|Synthetic resistive load|Reviewed 1 kΩ|LOAD-TEST',
    stationProtectionRows:'EMERGENCY STOP|E1|Button pressed|Isolation|S-1;REVERSE POLARITY|Q1|Reverse input|Isolation|S-2;CURRENT FOLDBACK|PS1|Qualified threshold|Folds back per review|S-3',
    stationRoutineCheckRows:'Traceability terminal|Check record save path|Start of shift|Hold EOL and notify QA|PROC-TEST Rev 02',
    stationReactionRows:'PASS|Confirm result saved|Route for next review|Saved test record|PROC-TEST Rev 02;FIRST FAIL|Hold unit|Review failed step|Retain original logged failure|PROC-TEST Rev 02;RETEST FAIL|Keep unit on hold|Escalate the linked retest|Retain both run records|PROC-TEST Rev 02;REPEATED FAILURE|Hold the affected fixture queue|Investigate common cause|Keep lot and run IDs|PROC-TEST Rev 02',
  })};
  const changed = patch=>({...fixture,fields:{...fixture.fields,...patch}});
  const selected = scopeFixtureRecords([fixture,{...fixture,id:'other',fields:{...fixture.fields,revision:'04'}}], fixture.id);
  const review = records => reviewStationFixtureTables(records,reviewJigCircuits(records));
  const tables = review(selected);
  assert.deepEqual(tables.flatMap(table=>table.missingFields),[]);
  const otherFixture = { ...fixture, id: "other", fields: { ...fixture.fields, revision: "04" } };
  const sop = reviewEolSopStationInstructions([fixture, otherFixture], fixture.id);
  assert.equal(sop.length, 3);
  assert.deepEqual(sop.flatMap(section => section.missingFields), []);
  assert.match(JSON.stringify(sop), /FIRST FAIL.*Retain original logged failure/);
  assert.match(JSON.stringify(sop), /FIX-TEST · Rev 05 · Record exact/);
  assert.doesNotMatch(JSON.stringify(sop), /FIX-TEST · Rev 04/);
  assert.equal(reviewEolSopStationInstructions([fixture, otherFixture]).flatMap(section => section.missingFields).length, 3);
  const snapshot = {templateType:'STATION-WIRING',templateVersion:'2026-12-12.1',releaseStatus:'Unissued',sections:[
    {title:'Station and fixture interconnect',rows:[['fixtureWiringDrawing','DWG-TEST','Fixture revision 05']]},
    {title:'Instrumentation and protection',rows:[['calibrationEvidence','BLOCKED — calibration revision missing','Owner QA · Release review pending']]},
    ...tables,
  ],missingFields:[]};
  const word = strFromU8(unzipSync(buildDraftDocx({documentId:'SW-01',title:'Fixture',revision:'01'},restoreDocumentDraftSnapshot(snapshot),
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}))['word/document.xml']);
  assert.match(word,/FIX-TEST · Rev 05.*<w:tbl>.*P-01.*TP-05.*K-02.*L-01.*CURRENT FOLDBACK/);
  assert.match(word,/Reviewed station readiness checks.*Traceability terminal.*Reviewed EOL reaction plan.*FIRST FAIL.*RETEST FAIL.*Retain both run records/);
  assert.match(word,/Station readiness review.*Safety controls are documented.*Routine station checks are documented.*EOL reaction instructions are documented/);
  assert.match(word,/Station and fixture interconnect.*<w:tbl>.*Fixture Wiring Drawing.*DWG-TEST.*Fixture revision 05.*Instrumentation and protection.*<w:tbl>.*Calibration Evidence.*BLOCKED.*Owner QA/);
  assert.equal((word.split("Document review and release (separate from requirements approval)")[0].match(/<w:tbl>/g) ?? []).length,8);
  const excel=unzipSync(buildHardwareDraftWorkbook({...snapshot,templateType:'BRINGUP-MATRIX'},'Fixture'));
  assert.match(strFromU8(excel['xl/worksheets/sheet2.xml']), /L-01.*Reviewed 1 kΩ.*FIX-TEST · Rev 05.*EMERGENCY STOP/);
  assert.match(strFromU8(excel['xl/worksheets/sheet2.xml']), /Traceability terminal.*Hold EOL and notify QA.*Reviewed EOL reaction plan.*RETEST FAIL.*Retain both run records.*PROC-TEST Rev 02.*FIX-TEST · Rev 05/);
  assert.match(strFromU8(excel['xl/worksheets/sheet4.xml']), /P-01.*TP-05.*K-02.*FIX-TEST · Rev 05/);
  assert.match(review([changed({pogoProbeRows:'P-01|NC-02|TP-05|Synthetic contact'})])[0].rows[0][1],/outside the reviewed connected circuit map/);
  assert.match(review([changed({stationProtectionRows:'EMERGENCY STOP|E1|Button pressed|Isolation|S-1'})])[3].rows[0][1],/REVERSE POLARITY, CURRENT FOLDBACK/);
  assert.match(review([changed({fixtureSwitchRows:'N/A: direct wiring without switching'})])[1].rows[0][1],/Reviewed not applicable/);
  assert.match(review([changed({stationProtectionRows:'N/A: no recorded controls'})])[3].rows[0][1],/^BLOCKED/);
  const reaction = records=>review(records).find(table=>table.title==='Reviewed EOL reaction plan');
  assert.match(reaction([changed({stationReactionRows:'PASS|Confirm result saved|Route for review|Run log|PROC-TEST Rev 02'})]).rows[0][1],/BLOCKED.*FIRST FAIL, RETEST FAIL, REPEATED FAILURE/);
  assert.match(reaction([{...fixture,status:'draft'}]).rows[0][1],/BLOCKED.*No approved fixture revision/);
});

test('Bring-Up exports reviewed procedure steps in gated order and holds incomplete records', async () => {
  const {reviewBringUpSteps}=await import('../src/lib/hardware-engineering-sources.ts');
  const {buildHardwareDraftWorkbook}=await import('../src/lib/hardware-draft-xlsx.ts');
  const {unzipSync,strFromU8}=require('fflate');
  const stages=['Visual / ESD','Continuity','Power-up','Rail check','Programming','Functional checks','Restoration'];
  const lines=stages.map(stage=>[stage,'Synthetic action','Approved tools','Synthetic preconditions','Expected observation only','Stop and consult review'].join('|'));
  const record={id:'p',reference:'PROC-01',type:'Bring-up procedure',status:'approved',fields:{revision:'02',bringUpSteps:lines.join(';')}};
  const reviewed=reviewBringUpSteps([record]);
  assert.deepEqual(reviewed.rows.map(row=>row[0]),stages);
  const sheet=strFromU8(unzipSync(buildHardwareDraftWorkbook({templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued',sections:[reviewed]},'Synthetic procedure'))['xl/worksheets/sheet1.xml']);
  assert.match(sheet,/Power the DUT off.*Operator action.*Preconditions and safety checks.*Expected observation.*Stop and recovery.*PROC-01 · Rev 02/);
  assert.match(sheet,/>Per-unit run record<.*>Operator entry<.*>DUT serial<.*>Instrument and calibration references<.*>Recorded disposition<.*>Evidence or NCR reference</);
  for(const label of ['DUT serial','Recorded disposition','Evidence or NCR reference']) {
    assert.match(sheet,new RegExp('>'+label+'<\\/t><\\/is><\\/c><c r="B\\d+"[^>]* t="inlineStr"><is><t xml:space="preserve"><\\/t>'));
  }
  for(const sources of [[{...record,status:'draft'}],[record,{...record,id:'other'}],[{...record,fields:{...record.fields,bringUpSteps:lines.toReversed().join(';')}}]]){
    const blocked=reviewBringUpSteps(sources);
    assert.equal(blocked.missingFields.length,1);
    assert.match(blocked.rows[0].join(' '),/BLOCKED.*Owner QA \/ EHW \/ EMF/);
  }
});

test('reviewed NCR evidence fills linked fields and a failed retest leaves a release blocker', async () => {
  const { buildHardwareRetestHistory, mergeHardwareRetestHistory } = await import('../src/lib/hardware-retest-evidence.ts');
  const record = (id, type, fields) => ({ id, type, reference: id, status: 'approved', fields: { revision: '01', ...fields } });
  const history = buildHardwareRetestHistory([
    record('NCR-1', 'NCR', { originalFailedRun: 'RUN-1', retestRun: 'RUN-2', rootCause: 'Fixture connection' }),
    record('RUN-1', 'Inspection', { serialNumber: 'TEST-42', result: 'FAIL' }),
    record('RUN-2', 'Inspection', { serialNumber: 'TEST-42', result: 'FAIL' }),
  ]);
  const draft = mergeHardwareRetestHistory(buildDocumentDraft('Unit Evidence', 'UNIT-TEST', undefined, undefined, 'UNIT-EVIDENCE'), history);
  const row = name => draft.sections.flatMap(section => section.rows).find(([field]) => field === name);
  assert.equal(row('serialNumber')[1], 'TEST-42');
  assert.match(row('originalFailedRun')[1], /RUN-1 · FAIL/);
  assert.match(row('retestRun')[1], /RUN-2 · FAIL/);
  assert.match(row('retestRun')[2], /Rev 01/);
  assert.ok(draft.missingFields.includes('NCR-1 · passing retest or reviewed disposition'));
  assert.ok(draft.missingFields.includes('approvalEvidence'));
});

const shippingRestorationExample = [
  'DEBUG JUMPER|TEST-JP1|Open|Closed|Open|Open|VERIFIED|Restoration photo A',
  'TEMPORARY OVERRIDE|No overrides|||||NA|QA reviewed the test log and confirmed no overrides were applied',
  'PRODUCTION FIRMWARE|Controller image|Release A|Test B|Release A|Release A|VERIFIED|Controlled flash log B',
  'FINAL INSPECTION|Enclosure and labels|Inspected|Opened for test|Closed and sealed|Closed and sealed|VERIFIED|Final inspection C',
].join(';');

test('dispatch needs a passing run for the same unit and the exact reviewed restoration baseline', async () => {
  const { buildHardwareRetestHistory } = await import('../src/lib/hardware-retest-evidence.ts');
  const record = (id, type, fields) => ({ id, type, reference: id, status: 'approved', fields: { revision: '01', ...fields } });
  const run = record('RUN-PASS', 'Inspection', { serialNumber: 'TEST-42', pcbSerialNumber:'PCB-42', result: 'PASS' });
  const signOff = { ...record('DISPATCH-1', 'Dispatch sign-off', { serialNumber: 'TEST-42', pcbSerialNumber:'PCB-42', finalTestRun: 'RUN-PASS', finalTestRunRevision:'01', requirementSheetId: 'sheet-1', requirementVersion: '3', restorationVerified: 'yes', shippingConfiguration: 'Synthetic shipping configuration', overrideRemovalEvidence: 'Restoration checklist A', approvalEvidence: 'QA sign-off A', dispatchRestorationRows:shippingRestorationExample }), area:'QA' };
  assert.equal(buildHardwareRetestHistory([run, signOff], { id: 'sheet-1', version: 4 }).verifiedFields.has('approvalEvidence'), false);
  const verified = buildHardwareRetestHistory([run, signOff], { id: 'sheet-1', version: 3 });
  assert.equal(verified.verifiedFields.get('approvalEvidence')[0].value, 'QA sign-off A');
  const openFailure = record('RUN-FAIL', 'Inspection', { serialNumber: 'TEST-42', result: 'FAIL' });
  const blocked = buildHardwareRetestHistory([run, signOff, openFailure], { id: 'sheet-1', version: 3 });
  assert.equal(blocked.verifiedFields.has('approvalEvidence'), false);
  assert.match(blocked.rows[0][1], /^BLOCKED/);
  const pendingFailure = { ...openFailure, status: 'awaiting_review' };
  const pending = buildHardwareRetestHistory([run, signOff, pendingFailure], { id: 'sheet-1', version: 3 });
  assert.equal(pending.verifiedFields.has('approvalEvidence'), false);
  assert.match(pending.rows[0][1], /recorded FAIL, review pending/);
  const otherUnit = { ...pendingFailure, fields: { ...pendingFailure.fields, serialNumber: 'TEST-99' } };
  assert.ok(buildHardwareRetestHistory([run, signOff, otherUnit], { id: 'sheet-1', version: 3 }).verifiedFields.has('approvalEvidence'));
  const firstPass = record('FIRST-PASS', 'Unit test record', { serialNumber:'NEW-1', pcbSerialNumber:'BOARD-1', result:'PASS', operator:'TT', rawTestLogs:'LOG-1' });
  const selected = buildHardwareRetestHistory([run, signOff, firstPass], { id: 'sheet-1', version: 3 }, firstPass.id);
  assert.equal(selected.verifiedFields.get('pcbSerialNumber')[0].value, 'BOARD-1');
  assert.equal(selected.verifiedFields.get('rawTestLogs')[0].value, 'LOG-1');
  assert.equal(selected.verifiedFields.has('waveformEvidence'), false);
  assert.equal(selected.verifiedFields.has('approvalEvidence'), false);
});

test('dispatch uses the terminal approved retest and retains each failure in the same-unit chain', async () => {
  const { buildHardwareRetestHistory } = await import('../src/lib/hardware-retest-evidence.ts');
  const { recordFieldValues, recordFormSpec, projectLinkModeForRecordType } = await import('../src/lib/record-form-catalogue.ts');
  const record=(id,type,fields,status='approved')=>({id,type,reference:id,status,fields:{revision:'01',...fields}});
  const baseline={id:'sheet',version:4};
  const original=record('FAIL-0','Inspection',{serialNumber:'TEST-42',pcbSerialNumber:'PCB-42',result:'FAIL'});
  const ncr=record('NCR-1','NCR',{originalFailedRun:'FAIL-0',rootCause:'Synthetic harness continuity issue'});
  const retest=(id,previousTestRun,result,serialNumber='TEST-42')=>record(id,'Unit retest',recordFieldValues(recordFormSpec('QA'),'Unit retest',{
    ncrReference:ncr.reference,originalFailedRun:original.reference,previousTestRun,result,serialNumber,pcbSerialNumber:'PCB-42',
  }));
  const first=retest('RETEST-1','FAIL-0','FAIL');
  const second=retest('RETEST-2','RETEST-1','PASS');
  const last=retest('RETEST-3','RETEST-2','PASS');
  const dispatch=(finalTestRun)=>({...record('SHIP-1','Dispatch sign-off',{serialNumber:'TEST-42',pcbSerialNumber:'PCB-42',finalTestRun,finalTestRunRevision:'01',requirementSheetId:'sheet',requirementVersion:'4',restorationVerified:'yes',shippingConfiguration:'Synthetic released state',overrideRemovalEvidence:'Synthetic checklist',approvalEvidence:'Synthetic QA review',dispatchRestorationRows:shippingRestorationExample}),area:'QA'});
  const build=(finalTestRun,extra=[])=>buildHardwareRetestHistory([ncr,last,original,first,second,dispatch(finalTestRun),...extra],baseline);
  assert.equal(projectLinkModeForRecordType('QA','Unit retest'),'required');
  const complete=build(last.id);
  assert.deepEqual(complete.missingFields,[]);
  assert.deepEqual(complete.rows.filter(([label])=>label.startsWith('Retest attempt')).map(([,value])=>value),['RETEST-1 · FAIL','RETEST-2 · PASS','RETEST-3 · PASS']);
  assert.match(complete.rows.find(([label])=>label.startsWith('Original failed run'))[1],/FAIL-0 · FAIL/);
  assert.ok(complete.verifiedFields.has('approvalEvidence'));
  assert.equal(build(second.id).verifiedFields.has('approvalEvidence'),false);
  assert.equal(build('STANDALONE',[record('STANDALONE','Inspection',{serialNumber:'TEST-42',result:'PASS'})]).verifiedFields.has('approvalEvidence'),false);
  assert.equal(build('FINAL-CHECK',[record('FINAL-CHECK','Inspection',{serialNumber:'TEST-42',pcbSerialNumber:'PCB-42',result:'PASS',previousTestRun:last.id})]).verifiedFields.has('approvalEvidence'),true);
  assert.equal(build(last.id,[retest('FORK','RETEST-1','PASS')]).verifiedFields.has('approvalEvidence'),false);
  assert.equal(build(last.id,[retest('OTHER-UNIT','RETEST-3','PASS','TEST-99')]).verifiedFields.has('approvalEvidence'),false);
  assert.equal(build(last.id,[record('UNLINKED','Inspection',{serialNumber:'TEST-42',result:'FAIL'})]).verifiedFields.has('approvalEvidence'),false);
  const swapped = {...second,fields:{...second.fields,pcbSerialNumber:'PCB-REPLACEMENT'}};
  const swappedHistory = buildHardwareRetestHistory([ncr,original,first,swapped,last,dispatch(last.id)],baseline);
  assert.equal(swappedHistory.verifiedFields.has('approvalEvidence'),false);
  assert.match(swappedHistory.rows.find(([label,value])=>label.startsWith('Unresolved retest link')&&value.startsWith('RETEST-2'))[1],
    /Original PCB PCB-42 · Retest PCB PCB-REPLACEMENT/);
  assert.ok(swappedHistory.evidenceRuns.some(run=>run.id===swapped.id));
  const functionalOriginal = {...original,fields:{...original.fields,
    unitMeasurementRows:'SYNTH-01|INT-0626|No alert||FAIL|Log|2026-12-13T06:00:00Z|LOG|SPEC|01'}};
  const unknownBoard = {...first,fields:{...first.fields,pcbSerialNumber:''}};
  assert.ok(buildHardwareRetestHistory([ncr,functionalOriginal,unknownBoard],baseline).missingFields.some(f=>/separately approved retest link/.test(f)));
});

test('dispatch draft retains QA history and withholds sign-off for unverified final functional evidence', async () => {
  const {applyReviewedDispatchEvidence,buildHardwareRetestHistory,reviewUnitMeasurements}=await import('../src/lib/hardware-retest-evidence.ts');
  const baseline={id:'sheet',version:45};
  const run={id:'final-run',reference:'RUN-01',type:'Unit test record',status:'approved',fields:{
    revision:'01',serialNumber:'U-01',pcbSerialNumber:'PCB-01',result:'PASS',requirementSheetId:'sheet',requirementVersion:'45',
    unitMeasurementRows:'TEST-1|INT-0626|Alert observed||PASS|Synthetic log|2026-12-13T09:00:00Z|LOG-1|SPEC-1|01',
  }};
  const dispatch={id:'dispatch',reference:'SHIP-01',type:'Dispatch sign-off',status:'approved',area:'QA',fields:{
    revision:'01',serialNumber:'U-01',pcbSerialNumber:'PCB-01',finalTestRun:run.id,finalTestRunRevision:'01',
    requirementSheetId:'sheet',requirementVersion:'45',shippingConfiguration:'Synthetic shipping configuration',
    overrideRemovalEvidence:'Restoration checklist A',approvalEvidence:'QA sign-off A',restorationVerified:'yes',
    dispatchRestorationRows:shippingRestorationExample,
  }};
  const history=buildHardwareRetestHistory([run,dispatch],baseline);
  assert.equal(history.dispatchFinalRunId,run.id);
  const source='SPEC-1 · Rev 01 · Record spec-id';
  const plan=[['INT-0626','Observe alert',source,'TEST-1','Functional checks','Event log','Replay route','spec-id']];
  const criteria=[['INT-0626','Outside route produces an alert',source,'spec-id','SPEC-1','01']];
  const verified=[{recordId:run.id,documentType:'Unit test evidence',revision:'01',verified:true,name:'run.txt',
    fileId:'file-01',documentId:'doc-01',checksum:'a'.repeat(64)}];
  const gate=(result,files)=>applyReviewedDispatchEvidence(history,reviewUnitMeasurements([result],baseline,plan,files,undefined,criteria));
  assert.equal(gate(run,verified).verifiedFields.get('approvalEvidence')[0].value,'QA sign-off A');
  const stale={...run,fields:{...run.fields,unitMeasurementRows:run.fields.unitMeasurementRows.replace(/01$/,'02')}};
  const incomplete={...run,fields:{...run.fields,unitMeasurementRows:run.fields.unitMeasurementRows.replace('|PASS|','|NT|')}};
  for(const blocked of [gate(run,[]),gate(stale,verified),gate(incomplete,verified)]) {
    assert.equal(blocked.verifiedFields.has('approvalEvidence'),false);
    assert.match(blocked.rows.find(([label])=>label.startsWith('Dispatch sign-off · '))[1],/^BLOCKED.*Recorded QA sign-off: SHIP-01.*PASS/);
    assert.ok(blocked.missingFields.some(field=>field.startsWith('Dispatch sign-off')));
    assert.equal(history.verifiedFields.get('approvalEvidence')[0].value,'QA sign-off A');
  }
  assert.match(gate(run,[]).rows.find(([label])=>label.startsWith('Dispatch sign-off · '))[2],/verify the exact run evidence original.*Owner QA \/ EMF/);
  assert.match(gate(stale,verified).rows.find(([label])=>label.startsWith('Dispatch sign-off · '))[2],/functional test-specification reference and revision/);
});

test('Unit Evidence exports the QA dispatch checklist and blocks unclear restoration or a changed final test revision', async () => {
  const { buildHardwareRetestHistory, mergeHardwareRetestHistory } = await import('../src/lib/hardware-retest-evidence.ts');
  const { recordFieldValues, recordFormSpec, projectLinkModeForRecordType } = await import('../src/lib/record-form-catalogue.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const run = {id:'run-id',type:'Unit test record',area:'EMF',reference:'RUN-TEST',status:'approved',
    fields:{revision:'02',serialNumber:'UNIT-TEST',pcbSerialNumber:'PCB-TEST',result:'PASS'}};
  const checklist = recordFieldValues(recordFormSpec('QA'),'Dispatch sign-off',{revision:'04',restorationVerified:'Yes',
    shippingConfiguration:'SHIP CONFIG Rev 2',overrideRemovalEvidence:'RESTORE TEST 2',approvalEvidence:'QA TEST 2',
    dispatchRestorationRows:shippingRestorationExample});
  const dispatch = {id:'ship-id',type:'Dispatch sign-off',area:'QA',reference:'DISPATCH-TEST',status:'approved',
    fields:{...checklist,finalTestRun:run.id,finalTestRunRevision:'02',serialNumber:'UNIT-TEST',pcbSerialNumber:'PCB-TEST',requirementSheetId:'sheet-2',requirementVersion:'8'}};
  assert.equal(projectLinkModeForRecordType('QA','Dispatch sign-off'),'required');
  const verify = (record, baseline={id:'sheet-2',version:8}) => buildHardwareRetestHistory([run,record],baseline,run.id);
  const history = verify(dispatch);
  assert.equal(history.verifiedFields.get('approvalEvidence')[0].value,'QA TEST 2');
  const draft = mergeHardwareRetestHistory(buildDocumentDraft('Unit Evidence','TEST',undefined,undefined,'UNIT-EVIDENCE'),history);
  const restored = restoreDocumentDraftSnapshot({...draft.snapshot,sections:draft.sections,missingFields:draft.missingFields});
  const body = strFromU8(unzipSync(buildDraftDocx({documentId:'UNIT-TEST',title:'Unit Evidence',revision:'01'},restored,
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}))['word/document.xml']);
  assert.match(body,/DISPATCH-TEST · Rev 04.*<w:tbl>.*Initial state.*Test state.*Required shipping state.*Observed shipping state.*TEST-JP1.*Controlled flash log B.*Final inspection C/);
  assert.match(body,/DRAFT · UNISSUED/);
  for (const fields of [
    {pcbSerialNumber:'PCB-OTHER'}, {finalTestRunRevision:'01'}, {dispatchRestorationRows:''},
    {dispatchRestorationRows:shippingRestorationExample.replace('Closed|Open|Open','Closed|Open|Closed')},
    {dispatchRestorationRows:shippingRestorationExample.replace('PRODUCTION FIRMWARE|Controller image|Release A|Test B|Release A|Release A|VERIFIED','PRODUCTION FIRMWARE|Controller image|||||NA')},
  ]) {
    const rejected = verify({...dispatch,fields:{...dispatch.fields,...fields}});
    assert.equal(rejected.verifiedFields.has('approvalEvidence'),false);
    assert.match(rejected.rows.at(-1)[1],/^BLOCKED/);
  }
  assert.equal(verify({...dispatch,area:'EMF'}).verifiedFields.has('approvalEvidence'),false);
  assert.match(verify(dispatch,{id:'sheet-2',version:9}).rows.at(-1)[1],/different requirements baseline/);
  const previous = {...dispatch,id:'prev-ship',reference:'PREVIOUS-SIGNOFF',fields:{...dispatch.fields,dispatchRestorationRows:''}};
  assert.ok(buildHardwareRetestHistory([run,dispatch,previous], {id:'sheet-2',version:8}, run.id).missingFields.some(item => item.includes('multiple')));
  assert.ok(buildHardwareRetestHistory([run,dispatch,previous], {id:'sheet-2',version:8}, dispatch.id).verifiedFields.has('approvalEvidence'));
  const unsigned = {...dispatch,status:'draft'};
  assert.match(buildHardwareRetestHistory([run,unsigned,previous], {id:'sheet-2',version:8}, unsigned.id).rows.at(-1)[1], /awaiting QA approval/);
});

test('Unit Evidence keeps recorded readings and blocks dispatch when they contradict exact approved tolerances', async () => {
  const { applyReviewedDispatchEvidence, reviewUnitMeasurements, isApprovedPassingUnitTest } = await import('../src/lib/hardware-retest-evidence.ts');
  const { approvedTestTolerances, reviewTestExecutionPlan } = await import('../src/lib/hardware-engineering-sources.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const baseline={id:'sheet',version:6};
  const trace=[{id:'INT-0047',section:'Test Parameters',value:'24 V',source:'Requirements Rev 1 v6',unit:'V'}];
  const spec={id:'spec',type:'Test specification',reference:'SPEC',status:'approved',fields:{
    revision:'02',masterId:'INT-0047',requirementSheetId:'sheet',requirementVersion:'6',testId:'TEST-1',testStage:'Functional checks',
    netTestPoint:'TP9',testCondition:'Reviewed condition',testAcceptanceKind:'Numerical tolerance',minimumTolerance:'23.9',maximumTolerance:'24.1',toleranceUnit:'V',
  }};
  const plan=reviewTestExecutionPlan([spec],baseline,trace).rows;
  const limits=approvedTestTolerances([spec],baseline,trace).acceptedLimits;
  const run=(id,revision,result,actual)=>({id,reference:id,type:'Unit test record',status:'approved',fields:{
    revision,result,serialNumber:'U-1',pcbSerialNumber:'PCB-1',requirementSheetId:'sheet',requirementVersion:'6',
    unitMeasurementRows:`TEST-1|INT-0047|${actual}|V|${result}|METER-01|2026-12-12T08:00:00Z|LOG-R${revision}|SPEC|02`,
  }});
  const failed=run('RUN-FAIL','01','FAIL','11.2'), retest=run('RUN-PASS','02','PASS','24.1');
  const original=item=>({recordId:item.id,documentId:'doc-'+item.id,fileId:'file-'+item.id,documentType:'Unit test evidence',
    revision:item.fields.revision,checksum:'b'.repeat(64),name:'log.txt',verified:true});
  const evaluate=(runs,locked=baseline,reviewedPlan=plan,files=runs.map(original),tolerances=limits)=>
    reviewUnitMeasurements(runs,locked,reviewedPlan,files,new Map([['INT-0047','V']]),[],tolerances);
  const review=evaluate([failed,retest]);
  assert.deepEqual(review.missingFields,[]);
  assert.match(review.sections[0].rows[0].join(' '),/11\.2.*FAIL.*SPEC · Rev 02.*file-RUN-FAIL|11\.2.*FAIL.*file-RUN-FAIL.*SPEC · Rev 02/);
  assert.match(review.sections[1].rows[0].join(' '),/24\.1.*PASS/);
  const restored=restoreDocumentDraftSnapshot({templateType:'UNIT-EVIDENCE',templateVersion:'2026-12-12.1',releaseStatus:'Unissued',sections:review.sections,missingFields:[]});
  const xml=strFromU8(unzipSync(buildDraftDocx({documentId:'UNIT',title:'Evidence',revision:'01'},restored,
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}))['word/document.xml']);
  const measurementBody = xml.split("Document review and release (separate from requirements approval)")[0];
  assert.equal((measurementBody.match(/<w:tbl>/g)??[]).length,2);
  for (const [table] of measurementBody.matchAll(/<w:tbl>.*?<\/w:tbl>/g)) {
    const grid = table.match(/<w:tblGrid>.*?<\/w:tblGrid>/)[0];
    const header = table.match(/<w:tr>.*?<\/w:tr>/)[0];
    assert.match(header, /Reviewed sources/);
    assert.equal([...grid.matchAll(/<w:gridCol /g)].length, [...header.matchAll(/<w:tc>/g)].length);
  }
  assert.match(xml,/RUN-FAIL.*11\.2.*FAIL.*file-RUN-FAIL.*RUN-PASS.*24\.1.*PASS.*file-RUN-PASS/);
  const stale=evaluate([failed],{...baseline,version:7},plan,[{...original(failed),revision:'02'}]);
  assert.match(stale.missingFields[0],/current approved requirements baseline.*verify the exact run evidence original/);
  assert.match(stale.sections[0].rows[0][1],/Recorded FAIL · 11\.2/);
  const contradictory={...failed,fields:{...failed.fields,result:'PASS'}};
  assert.equal(isApprovedPassingUnitTest(contradictory),false);
  assert.match(evaluate([contradictory]).missingFields[0],/reconcile failed reading/);
  const unresolved=evaluate([retest],baseline,[]);
  assert.match(unresolved.missingFields[0],/exact reviewed test specification/);
  const wrongUnit={...retest,fields:{...retest.fields,unitMeasurementRows:retest.fields.unitMeasurementRows.replace('|V|','|mA|')}};
  assert.match(evaluate([wrongUnit]).missingFields[0],/recorded unit mA with locked unit V/);
  const scaled={...retest,fields:{...retest.fields,unitMeasurementRows:retest.fields.unitMeasurementRows.replace('24.1|V|','24100|mV|')}};
  assert.deepEqual(evaluate([scaled]).missingFields,[]);
  const outside={...scaled,fields:{...scaled.fields,unitMeasurementRows:scaled.fields.unitMeasurementRows.replace('24100|','24100.00000000001|')}};
  const held=evaluate([outside]);
  assert.match(held.sections[0].rows[0][1],/Recorded PASS.*Approved tolerance: 23.9 to 24.1 V · Calculated FAIL/);
  assert.match(held.dispatchBlockers.get(retest.id)[0],/reconcile recorded PASS with FAIL/);
  const history={dispatchFinalRunId:retest.id,verifiedFields:new Map([['approvalEvidence',[]]]),missingFields:[],rows:[['Dispatch sign-off · TEST','Reviewed sign-off','QA']]};
  assert.match(applyReviewedDispatchEvidence(history,held).rows[0][1],/^BLOCKED.*Recorded QA sign-off/);
  assert.equal(applyReviewedDispatchEvidence(history,evaluate([scaled])),history);
  const staleSpec={...retest,fields:{...retest.fields,unitMeasurementRows:retest.fields.unitMeasurementRows.replace(/02$/,'01')}};
  const legacy={...retest,fields:{...retest.fields,unitMeasurementRows:retest.fields.unitMeasurementRows.replace(/\|SPEC\|02$/,'')}};
  for(const item of [staleSpec,legacy]){
    const unbound=evaluate([item]);
    assert.match(unbound.sections[0].rows[0][1],/Recorded PASS.*recorded numerical test-specification reference and revision/);
    assert.doesNotMatch(unbound.sections[0].rows[0][1],/Calculated/);
  }
  assert.match(evaluate([retest],baseline,plan,[original(retest)],[]).dispatchBlockers.get(retest.id)[0],/approved tolerance/);
});

test('Unit Evidence preserves a functional result and only links the exact specification revision used', async () => {
  const {reviewUnitMeasurements}=await import('../src/lib/hardware-retest-evidence.ts');
  const {buildDraftDocx}=await import('../src/lib/document-draft-docx.ts');
  const {unzipSync,strFromU8}=require('fflate');
  const run={id:'failed',reference:'FAIL-01',type:'Unit test record',status:'approved',fields:{
    revision:'01',result:'FAIL',serialNumber:'U-01',pcbSerialNumber:'PCB-01',requirementSheetId:'sheet',requirementVersion:'45',
    unitMeasurementRows:'SYNTH-01|INT-0626|No alert recorded; device stayed online||FAIL|Synthetic event log|2026-12-13T06:00:00Z|LOG-01|SPEC-01|02',
  }};
  const baseline={id:'sheet',version:45};
  const source='SPEC-01 · Rev 02 · Record exact-spec';
  const plan=[['INT-0626','Check alert',source,'SYNTH-01','Functional checks','Event log','Replay route','exact-spec']];
  const criteria=[['INT-0626','Outside-route fixture creates an alert',source,'exact-spec','SPEC-01','02']];
  const originals=[{recordId:run.id,documentType:'Unit test evidence',revision:'01',verified:true,name:'run.txt',
    fileId:'file-01',documentId:'doc-01',checksum:'a'.repeat(64)}];
  const evaluate=(record,criterion=criteria)=>reviewUnitMeasurements([record],baseline,plan,originals,undefined,criterion);
  const result=evaluate(run);
  assert.deepEqual(result.missingFields,[]);
  assert.match(result.sections[0].rows[0][1],/Recorded FAIL.*No alert recorded.*Approved pass criterion: Outside-route/);
  assert.match(result.sections[0].rows[0][7],/No alert recorded; device stayed online/);
  assert.equal(result.sections[0].rows[0][8],'');
  const draft=restoreDocumentDraftSnapshot({templateType:'UNIT-EVIDENCE',templateVersion:'2026-12-13.2',releaseStatus:'Unissued',sections:result.sections,missingFields:[]});
  const word=strFromU8(unzipSync(buildDraftDocx({documentId:'TEST',title:'Functional evidence',revision:'01'},draft,
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}))['word/document.xml']);
  assert.match(word,/No alert recorded.*FAIL.*Recorded specification SPEC-01 · Rev 02.*Approved pass criterion: Outside-route/);
  const stale=evaluate({...run,fields:{...run.fields,unitMeasurementRows:run.fields.unitMeasurementRows.replace(/02$/,'01')}});
  assert.match(stale.missingFields.join(' '),/functional test-specification reference and revision/);
  assert.match(stale.sections[0].rows[0][1],/Recorded FAIL.*Recorded specification SPEC-01 · Rev 01/);
  assert.doesNotMatch(stale.sections[0].rows[0].join(' '),/Approved pass criterion/);
  assert.match(evaluate(run,[]).missingFields.join(' '),/match the recorded functional/);
});

test('Unit Evidence preserves EOL identity and the exact approved station revision without inferring an execution profile', async () => {
  const { reviewUnitRunTraceability } = await import('../src/lib/hardware-retest-evidence.ts');
  const { recordFormSpec, recordFieldValues } = await import('../src/lib/record-form-catalogue.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const fields = {
    revision:'01', serialNumber:'TEST-UNIT-01', result:'FAIL', operator:'TEST-OP', testDate:'2026-12-13T09:00:00+05:30',
    runEnvironment:'End-of-line', testedProductModel:'TEST-MODEL', testedStationIdentifier:'TEST-ST-01', testedProductionLine:'TEST-LINE-A',
    testedFixture:'FIX-TEST', testedFixtureRevision:'03', testedProfileReference:'EOL-PROFILE', testedProfileRevision:'04',
    testedDeviceIdentity:'TEST-DEVICE-01', testedSimIdentity:'N/A: test unit uses a wired server emulator',
  };
  const run = {id:'run-01',reference:'RUN-TEST',type:'Unit test record',status:'approved',
    fields:recordFieldValues(recordFormSpec('EMF'),'Unit test record',fields)};
  const fixture = {id:'fixture-03',reference:'FIX-TEST',type:'Fixture wiring',status:'approved',
    fields:{revision:'03',stationIdentifier:'TEST-ST-01',stationRevision:'ST-REV-B'}};
  const review = (source, records=[fixture])=>reviewUnitRunTraceability([source],records);
  const captured = review(run);
  assert.deepEqual(captured.missingFields,[]);
  assert.match(captured.rows.find(([name])=>name.endsWith('Station / production line'))[2],/FIX-TEST · Rev 03 · Record fixture-03/);
  assert.match(captured.rows.find(([name])=>name.endsWith('as recorded)'))[1],/EOL-PROFILE · Rev 04/);
  const revised = {...fixture,fields:{...fixture.fields,revision:'04'}};
  const blocked = review({...run,fields:{...run.fields,testedSimIdentity:'N/A: pending',testDate:'2026-12-13',testedProfileRevision:''}},[revised]);
  assert.deepEqual(blocked.missingFields.map(x=>x.split(' · ')[1]),['Run timestamp','Station / production line','Test profile used (as recorded)','SIM identity / profile']);
  assert.deepEqual(review({ ...run, fields:{revision:'01',runEnvironment:'Bench'} }).missingFields,[]);
  assert.match(review({ ...run, fields:{...run.fields,runEnvironment:'Bench'} }).rows[0][1],/reconcile Bench/);
  const restored = restoreDocumentDraftSnapshot({templateType:'UNIT-EVIDENCE',templateVersion:'2026-12-13.1',
    releaseStatus:'Unissued',sections:[captured],missingFields:[]});
  const word = strFromU8(unzipSync(buildDraftDocx({documentId:'TEST',title:'Unit Evidence',revision:'01'},restored,
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}))['word/document.xml']);
  assert.match(word,/Recorded unit and station traceability.*TEST-LINE-A.*EOL-PROFILE · Rev 04.*TEST-DEVICE-01.*wired server emulator/);
});

test('Unit Evidence verifies the recorded binary and QA instrument calibration as of the run date', async () => {
  const { reviewUnitExecutionContext } = await import('../src/lib/hardware-retest-evidence.ts');
  const { recordFields, recordFormSpec } = await import('../src/lib/record-form-catalogue.ts');
  const checksum='a'.repeat(64);
  const run={id:'run',reference:'RUN-01',type:'Unit test record',status:'approved',fields:{revision:'01',
    testDate:'2026-12-13T00:15:00+05:30',testedPcbRevision:'PCB-03',testedFirmwareRelease:'FW-01',testedFirmwareRevision:'02',testedFirmwareChecksum:checksum,
    testedFixture:'FIX-01',testedFixtureRevision:'03',testedCalibration:'cal',testedCalibrationRevision:'04',
    unitMeasurementRows:'TEST-01|INT-0047|24.1|V|PASS|DMM-10|2026-12-12T18:45:00Z|Raw log'}};
  const fw={id:'fw',reference:'FW-01',type:'Firmware release',status:'approved',fields:{revision:'02',firmwareChecksum:checksum,supportedPcbRevision:'PCB-03'}};
  const fixture={id:'fix',reference:'FIX-01',type:'Fixture wiring',status:'approved',fields:{revision:'03'}};
  const cal={id:'cal',reference:'CAL-01',type:'Station calibration review',area:'QA',status:'approved',fields:{revision:'04',fixtureReference:'FIX-01',fixtureRevision:'03',
    calibrationValidFrom:'2026-12-10',calibrationValidThrough:'2026-12-12',calibrationInstrumentIds:'DMM-10; SCOPE-02',calibrationEvidence:'CERT-04'}};
  const file={recordId:fw.id,documentId:'doc',fileId:'file',revision:'02',documentType:'Firmware binary',verified:true,checksum};
  const valid=reviewUnitExecutionContext([run],[fw,fixture,cal],[file]);
  assert.deepEqual(valid.missingFields,[]);
  assert.match(valid.rows[0].join(' '),/FW-01 · Rev 02.*File file.*SHA-256/);
  assert.match(valid.rows[1].join(' '),/CERT-04.*FIX-01 · Rev 03.*CAL-01 · Rev 04.*2026-12-12 UTC.*DMM-10/);
  assert.ok(recordFields(recordFormSpec('EMF'),'Unit retest').some(field=>field.key==='testedFirmwareChecksum'));
  for(const changed of [
    {...cal,area:'EMF'},
    {...cal,fields:{...cal.fields,calibrationValidThrough:'2026-12-11'}},
    {...cal,fields:{...cal.fields,calibrationInstrumentIds:'SCOPE-02'}},
    {...cal,fields:{...cal.fields,fixtureRevision:'01'}},
  ]) assert.match(reviewUnitExecutionContext([run],[fw,fixture,changed],[file]).rows[1][1],/^BLOCKED/);
  const wrongHash=reviewUnitExecutionContext([run],[fw,fixture,cal],[{...file,checksum:'c'.repeat(64)}]);
  const afterExpiry={...run,fields:{...run.fields,unitMeasurementRows:run.fields.unitMeasurementRows.replace('2026-12-12T18:45:00Z','2026-12-13T00:05:00Z')}};
  assert.match(reviewUnitExecutionContext([afterExpiry],[fw,fixture,cal],[file]).rows[1][1],/^BLOCKED/);
  assert.match(wrongHash.rows[0][1],/^BLOCKED/);
  assert.match(wrongHash.rows[0][2], /Run records SHA-256/);
  assert.match(reviewUnitExecutionContext([{...run,fields:{...run.fields,testedFirmwareRevision:'01'}}],[fw,fixture,cal],[file]).rows[0][1],/^BLOCKED/);
});

test('hardware comparisons preserve conflicting locked values and match equivalent explicit units', async () => {
  const { engineeringValueKey } = await import('../src/lib/engineering-value.ts');
  const { compareReusableParameters } = await import('../src/lib/reusable-assets.ts');
  const { hardwareReuseEvidence, mergeHardwareRequirementFields } = await import('../src/lib/hardware-requirement-trace.ts');
  const { mergeApprovedEngineeringSources } = await import('../src/lib/hardware-engineering-sources.ts');
  const cases = [['24.00 V', '24000 mV'], ['1 s', '1000 ms'], ['-0.25 A', '-250 mA'], ['500 kHz', '0.5 MHz'], ['0 V', '-0.0 mV']];
  for (const [left, right] of cases) assert.equal(engineeringValueKey(left), engineeringValueKey(right));
  for (const [left, right] of [['24 V', '24 mV'], ['24 mV', '24 MV'], ['24 V DC', '24 V AC'], ['12–24 V', '24 V'], ['24', '24 V'], ['Tamper', 'Auxiliary']]) {
    assert.notEqual(engineeringValueKey(left), engineeringValueKey(right));
  }
  assert.equal(compareReusableParameters({ 'INT-0047': '24 V' }, { 'INT-0047': '24000 mV' })[0].state, 'Equivalent value');
  assert.deepEqual(compareReusableParameters({ 'INT-0047': ['12 V', '24 V'] }, { 'INT-0047': '24 V' })[0], {
    id: 'INT-0047', required: '12 V / 24 V', declared: '24 V', state: 'Review conflicting requirements',
  });
  const value = { id: 'INT-0047', section: 'Interface baseline', field: 'INT-0047 · Voltage', value: '24 V', missing: false, owner: 'EHW', unit: 'V', source: 'Requirements Rev 1 v5 · SOR A' };
  const draft = { sections: [{ title: 'Interface baseline', rows: [['nominalSupplyVoltage', '24000 mV', 'Schematic A']] }], missingFields: [], completionPercentage: 100 };
  const merged = mergeHardwareRequirementFields(draft, [value, { ...value, value: '24000 mV' }]);
  assert.equal(merged.missingFields.length, 0);
  assert.match(merged.sections[0].rows[0][2], /Schematic A.*24 V.*SOR A/);
  const incomplete = mergeHardwareRequirementFields(draft, [value, { ...value, value: 'TBD', missing: true }]);
  assert.deepEqual(incomplete.missingFields, ['nominalSupplyVoltage','INT-0047 · Voltage']);
  assert.match(incomplete.sections[0].rows[0][1], /^BLOCKED.*24 V/);
  const records = ['24000 mV', '24 V'].map((nominalSupplyVoltage, index) => ({ id: String(index), reference: `SCH-${index}`, type: 'Schematic', status: 'approved', fields: { revision: '01', nominalSupplyVoltage } }));
  const sources = mergeApprovedEngineeringSources(draft, records);
  assert.equal(sources.missingFields.length, 0);
  assert.match(sources.sections[0].rows[0][2], /SCH-0.*SCH-1/);
  const pcb = { id: 'pcb', fileId: 'original-pcb-file', title: 'Shared TEST PCB', revision: '02', checksum: 'abcdef', assessment: 'For review', parameters: { 'INT-0047': '24000 mV' } };
  const match = hardwareReuseEvidence([value], [pcb]);
  assert.equal(match.missingFields.length, 0);
  assert.match(match.rows[1].join(' '), /24000 mV · Equivalent to baseline «24 V».*original-pcb-file.*Rev 02.*SOR A/);
  const missingOriginal = hardwareReuseEvidence([value], [], [pcb]);
  assert.deepEqual(missingOriginal.missingFields, ['Verify linked reusable PCB original · Shared TEST PCB']);
  assert.match(missingOriginal.rows[0].join(' '), /BLOCKED.*Expected file original-pcb-file.*Rev 02.*Owner EHW/);
  assert.doesNotMatch(missingOriginal.rows[0].join(' '), /24000 mV|SHA-256|Exact match/);
  const conflicting = { ...value, value: '12 V', owner: 'QA', source: 'Requirements Rev 1 v5 · SOR B' };
  const conflict = hardwareReuseEvidence([conflicting, value], [pcb]);
  assert.equal(conflict.missingFields.length, 1);
  assert.match(conflict.rows[1].join(' '), /conflicting locked values.*12 V.*24 V.*24000 mV.*QA \/ EHW.*SOR B.*SOR A/);
});

test('HSI power sequencing carries reviewed design values, locked wake source and missing mode limits', async () => {
  const {mergeApprovedEngineeringSources,annotateHardwareDraftBlockers}=await import('../src/lib/hardware-engineering-sources.ts');
  const {mergeHardwareRequirementFields}=await import('../src/lib/hardware-requirement-trace.ts');
  const {recordFields,recordFormSpec}=await import('../src/lib/record-form-catalogue.ts');
  const draft=buildDocumentDraft('HSI power contract','TEST',undefined,undefined,'HSI');
  const schematic={id:'schematic',reference:'TEST-SCH',type:'Schematic',status:'approved',fields:{revision:'03',railEnablePins:'Synthetic EN_A',powerGoodTiming:'Synthetic 20 ms',watchdogWindow:'Synthetic 60–100 ms',activeCurrentBudget:'Synthetic 42 mA',wakeSources:'Auxiliary'}};
  const firmware={id:'firmware',reference:'TEST-FW',type:'Firmware release',status:'draft',fields:{revision:'02',deepSleepCurrentBudget:'Synthetic 3 mA',watchdogServiceInterval:'Synthetic 80 ms'}};
  const wake={id:'INT-0057',section:'Protocol and verification',field:'INT-0057 · Wake source',value:'Ignition',owner:'FW',source:'Requirements Rev 1 v48 · Owner FW',missing:false};
  const result=annotateHardwareDraftBlockers(mergeHardwareRequirementFields(mergeApprovedEngineeringSources(draft,[schematic,firmware]),[wake]));
  const rows=result.sections.find(section=>section.title==='Power sequencing and current budgets').rows;
  const field=name=>rows.find(row=>row[0]===name);
  assert.match(field('powerGoodTiming').join(' '),/20 ms.*TEST-SCH · Rev 03/);
  assert.match(field('watchdogWindow').join(' '),/60–100 ms.*TEST-SCH · Rev 03/);
  assert.match(field('watchdogServiceInterval').join(' '),/TBD.*Owner EHW \/ FW/);
  const reviewedFirmware={...firmware,status:'approved'};
  const workbook=mergeApprovedEngineeringSources(buildDocumentDraft('Bring-Up','TEST',undefined,undefined,'BRINGUP-MATRIX'),[schematic,reviewedFirmware]);
  assert.match(workbook.sections.find(section=>section.title==='Firmware and Jig Handoff').rows.find(row=>row[0]==='watchdogServiceInterval').join(' '),/80 ms.*TEST-FW · Rev 02/);
  const reviewedSchematic={...schematic,fields:{...schematic.fields,watchdogServiceInterval:'0.08 s'}};
  for (const type of ['HSI','BRINGUP-MATRIX']) {
    const draft=buildDocumentDraft(type,'TEST',undefined,undefined,type);
    const accepted=mergeApprovedEngineeringSources(draft,[reviewedSchematic,reviewedFirmware]);
    const serviceRow=output=>output.sections.flatMap(section=>section.rows).find(row=>row[0]==='watchdogServiceInterval');
    // SI equivalence applies to explicit quantities. Keep prose qualified until the sources agree.
    const fwWithUnits={...reviewedFirmware,fields:{...reviewedFirmware.fields,watchdogServiceInterval:'80 ms'}};
    assert.ok(accepted.missingFields.includes('watchdogServiceInterval'));
    const equivalent=mergeApprovedEngineeringSources(draft,[reviewedSchematic,fwWithUnits]);
    assert.match(serviceRow(equivalent).join(' '),/0\.08 s.*TEST-SCH · Rev 03.*TEST-FW · Rev 02/);
    assert.ok(!equivalent.missingFields.includes('watchdogServiceInterval'));
    const conflictingFirmware={...fwWithUnits,fields:{...fwWithUnits.fields,watchdogServiceInterval:'120 ms'}};
    const conflicting=annotateHardwareDraftBlockers(mergeApprovedEngineeringSources(draft,[reviewedSchematic,conflictingFirmware]));
    assert.match(serviceRow(conflicting).join(' '),/BLOCKED.*0\.08 s.*120 ms.*TEST-SCH · Rev 03.*TEST-FW · Rev 02.*Owner EHW \/ FW/);
    assert.ok(conflicting.missingFields.includes('watchdogServiceInterval'));
  }
  assert.match(field('wakeSources').join(' '),/BLOCKED.*Auxiliary.*Ignition.*TEST-SCH · Rev 03.*INT-0057/);
  assert.match(field('deepSleepCurrentBudget').join(' '),/TBD.*Owner EHW \/ FW/);
  assert.ok(result.missingFields.includes('deepSleepCurrentBudget'));
  assert.ok(recordFields(recordFormSpec('EHW'),'Schematic').some(item=>item.key==='deepSleepCurrentBudget'));
  assert.ok(recordFields(recordFormSpec('FW'),'Firmware release').some(item=>item.key==='resetReleaseTiming'));
});

test('frozen hardware draft wording separates approved requirements from open document inputs', async () => {
  const { normalizeFrozenHardwareDraftWording } = await import('../src/lib/hardware-requirement-trace.ts');
  const draft = { sections: [{ title: 'Interface', rows: [
    ['INT-0047 · Nominal voltage', '12 V', 'Shared TEST enquiry scope · provisional intake · controlled Amendment 3 source and applicability pending · Release review pending'],
    ['mcuPartNumber', 'TBD — owner confirmation required', 'No source provided · Owner EHW · Release review pending'],
    ['scope', 'TBD — owner confirmation required', 'No source provided'],
    ['INT-0088 · Maximum current', 'TBD — owner confirmation required', 'Requirements Rev 1 v129 · Owner EHW'],
    ['failedRun', 'Recorded FAIL, review pending', 'Synthetic test record · QA review pending'],
    ['Bring-up source', 'Six-sheet planning reference', 'Source states production validation/release approval is pending.'],
  ] }] };
  const normalized = normalizeFrozenHardwareDraftWording(draft, { revision: 1, version: 129 });
  const rows = normalized.sections[0].rows;
  assert.match(rows[0][2], /applicability finalized in approved Rev 1 v129/);
  assert.match(rows[0][2], /Document input open/);
  assert.doesNotMatch(rows[0][2], /provisional intake|applicability pending|release review pending/i);
  assert.match(rows[1][2], /Document input open/);
  assert.equal(rows[2][1], 'Not provided in source — document detail needed', 'missing template content must not look like a pending requirement review');
  assert.equal(rows[3][1], 'TBD — owner confirmation required', 'a genuinely missing locked requirement value remains explicit');
  assert.match(rows[4][1], /Recorded FAIL, review remains open/);
  assert.match(rows[4][2], /QA review remains open/);
  assert.match(rows[5][2], /production validation\/release approval is not recorded/i);
  assert.doesNotMatch(rows.flat().join(" "), /\bpending\b/i);
  assert.match(rows[4][1], /FAIL/, "normalization must preserve the recorded test result");
  assert.match(draft.sections[0].rows[0][2], /provisional intake/, 'the saved source is not mutated');
});

test('locked-baseline wording applies to non-hardware Vault document families too', async () => {
  const { normalizeFrozenHardwareDraftWording } = await import('../src/lib/hardware-requirement-trace.ts');
  const { buildDocumentDraft, DOCUMENT_FORMATS } = await import('../src/lib/document-draft.ts');
  const baseline = { revision: 2, version: 130 };
  const families = ['TECH-PRS', 'EOL-SOP', 'ARCH', 'UNIT-EVIDENCE'];
  for (const type of families) {
    const fields = Object.fromEntries(
      DOCUMENT_FORMATS[type].flatMap(section => section.fields).map(field => [field, 'Operating limit pending QA and Firmware review']),
    );
    const generated = buildDocumentDraft(`${type} draft`, type, { reference: 'Synthetic TEST source', fields }, undefined, type);
    const normalized = normalizeFrozenHardwareDraftWording(generated, baseline);
    const text = normalized.sections.flatMap(section => section.rows.flat()).join(' ');
    assert.match(text, /remains open for QA and Firmware technical review/, `${type} should separate technical review from requirements approval`);
    assert.doesNotMatch(text, /\bpending\b/i, `${type} should not imply the frozen requirements approval is pending`);
    assert.equal(generated.sections.flatMap(section => section.rows.flat()).some(value => /\bpending\b/i.test(value)), true, 'normalization must not mutate the source draft');
  }
});

test('hardware setup and handoff read approved records, and calibration must cover the exact fixture revision', async () => {
  const { mergeApprovedEngineeringSources } = await import('../src/lib/hardware-engineering-sources.ts');
  const { projectLinkModeForRecordType, recordFormSpec, recordFieldValues } = await import('../src/lib/record-form-catalogue.ts');
  const fixtureValues = { revision: '04', jigRevision: 'JIG-04', harnessWireSpecification: 'Synthetic 22 AWG blue', signalDirections: 'Drive OUT1, sense IN1', currentLimitSetting: 'Synthetic setting for this fixture only', instrumentList: 'TEST-METER-01 and TEST-SCOPE-01', fixtureInstrumentIds:'TEST-METER-01;TEST-SCOPE-01' };
  const calibrationValues = { revision: '02', fixtureReference: 'FIX-1', fixtureRevision: '04', calibrationEvidence: 'Synthetic certificate CAL-1', calibrationInstrumentIds:'TEST-METER-01;TEST-SCOPE-01', calibrationValidFrom:'2026-12-11', calibrationValidThrough: '2026-12-31' };
  const fwValues = { revision: '02', firmwareRevision: 'SYNTHETIC-FW-02', supportedPcbRevision: 'PCB-04', testModeEntry: 'Synthetic documented entry', testModeExit: 'Synthetic documented restoration' };
  const record = (type, area, reference, values, status='approved') => ({ id: reference, type, area, reference, title: reference, status,
    fields: recordFieldValues(recordFormSpec(area), type, values),
  });
  assert.equal(projectLinkModeForRecordType('QA', 'Station calibration review'), 'required');
  const fixture = record('Fixture wiring','EMF','FIX-1',fixtureValues);
  const calibration = record('Station calibration review','QA','CAL-1',calibrationValues);
  const firmware = record('Firmware release','FW','FW-1',fwValues);
  const draft = buildDocumentDraft('Bring-up workbook','TEST',undefined,undefined,'BRINGUP-MATRIX');
  const merged = mergeApprovedEngineeringSources(draft,[fixture,calibration,firmware],'2026-12-11');
  const row = (document, field) => document.sections.flatMap(section=>section.rows).find(([key])=>key===field);
  assert.match(row(merged,'harnessWireSpecification').join(' '),/22 AWG blue.*FIX-1 · Rev 04/);
  assert.match(row(merged,'supportedPcbRevision').join(' '),/PCB-04.*FW-1 · Rev 02/);
  assert.match(row(merged,'testModeExit').join(' '),/documented restoration.*FW-1 · Rev 02/);
  assert.match(row(merged,'calibrationEvidence')[2],/CAL-1 · Rev 02.*FIX-1 · Rev 04.*Valid through 2026-12-31/);
  for (const review of [
    {...calibration,status:'draft'}, {...calibration,area:'EHW'},
    {...calibration,fields:{...calibration.fields,fixtureRevision:'03'}},
    {...calibration,fields:{...calibration.fields,calibrationValidThrough:'2026-12-10'}},
    {...calibration,fields:{...calibration.fields,calibrationValidThrough:'2027-02-30'}},
    {...calibration,fields:{...calibration.fields,calibrationValidFrom:'2026-12-12'}},
    {...calibration,fields:{...calibration.fields,calibrationInstrumentIds:'TEST-METER-01'}},
  ]) {
    const blocked=mergeApprovedEngineeringSources(draft,[fixture,review],'2026-12-11');
    assert.ok(blocked.missingFields.includes('calibrationEvidence'));
    assert.match(row(blocked,'calibrationEvidence')[1],/^BLOCKED/);
    assert.match(row(blocked,'calibrationEvidence')[2],/FIX-1.*TEST-METER-01, TEST-SCOPE-01.*Owner QA \/ EMF/);
  }
  const overlap = {...calibration,id:'overlap',reference:'CAL-2'};
  assert.match(row(mergeApprovedEngineeringSources(draft,[fixture,calibration,overlap],'2026-12-11'),'calibrationEvidence')[1],/BLOCKED.*overlapping/);
  const station = buildDocumentDraft('Station wiring','TEST',undefined,undefined,'STATION-WIRING');
  assert.match(row(mergeApprovedEngineeringSources(station,[fixture],'2026-12-11'),'currentLimitSetting')[2],/FIX-1 · Rev 04/);
  assert.match(row(mergeApprovedEngineeringSources(station,[fixture,calibration],'2026-12-31'),'calibrationEvidence')[2],/Valid from 2026-12-11 UTC.*TEST-SCOPE-01/);
});

test('Vault station drafts require the current visible approval decision', async () => {
  const { bindControlledReviewDecisions, mergeApprovedEngineeringSources } = await import('../src/lib/hardware-engineering-sources.ts');
  const fixture = {id:'fixture',reference:'FIX-01',type:'Fixture wiring',status:'approved',fields:{revision:'01',fixtureInstrumentIds:'METER-01'}};
  const cal = {id:'cal',reference:'CAL-01',type:'Station calibration review',status:'approved',area:'QA',fields:{
    revision:'02',fixtureReference:fixture.id,fixtureRevision:'01',calibrationValidFrom:'2026-12-11',calibrationValidThrough:'2026-12-20',
    calibrationEvidence:'QA calibration reference',calibrationInstrumentIds:'METER-01',controlledReviewDecision:'Untrusted record field',
  }};
  const qual = {...cal,id:'q',type:'Station qualification review'};
  const approved = {id:'approval-current',record_id:'cal',evidence_revision:'02',outcome:'approved',decided_at:'2026-12-12T02:00:00Z'};
  const earlier = {...approved,evidence_revision:'01'};
  const refused = {...approved,id:'refused',outcome:'rejected',decided_at:'2026-12-12T03:00:00Z'};
  const [confirmed,unconfirmed] = bindControlledReviewDecisions([cal,qual],[approved]);
  assert.match(confirmed.fields.controlledReviewDecision,/Approval approval-current/);
  assert.equal(unconfirmed.status,'in_review');
  for (const decisions of [[earlier],[approved,refused],[{...approved,decided_at:null}],[{...approved,record_id:'other'}]]) {
    const records = bindControlledReviewDecisions([fixture,cal],decisions);
    const doc = mergeApprovedEngineeringSources(buildDocumentDraft('Fixture','TEST',undefined,undefined,'STATION-WIRING'),records,'2026-12-13');
    const row = doc.sections.flatMap(section=>section.rows).find(([field])=>field==='calibrationEvidence');
    assert.match(row[1],/^BLOCKED/);
    assert.match(row[2],/No visible current approval for CAL-01 · Rev 02 · Record cal/);
    assert.doesNotMatch(JSON.stringify(doc), /Untrusted record field/);
  }
  assert.equal(bindControlledReviewDecisions([{...cal,status:'draft'}],[approved])[0].status,'draft');
});

test('station qualification exports the approved setup and preserves failed challenge evidence as a blocker', async () => {
  const { mergeApprovedEngineeringSources } = await import('../src/lib/hardware-engineering-sources.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { buildHardwareDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const record = (reference,type,area,fields) => ({id:reference,title:reference,reference,type,area,status:'approved',fields:{revision:'01',...fields}});
  const fixture = record('FIX-QUAL','Fixture wiring','EMF',{stationRevision:'A',fixtureInstrumentIds:'METER-01'});
  const calibration = record('CAL-QUAL','Station calibration review','QA',{fixtureReference:fixture.id,fixtureRevision:'01',
    calibrationValidFrom:'2026-12-11',calibrationValidThrough:'2026-12-15',calibrationEvidence:'SYNTHETIC-CAL',calibrationInstrumentIds:'METER-01'});
  const review = record('QUAL-01','Station qualification review','QA',{fixtureReference:fixture.id,fixtureRevision:'01',qualificationStationRevision:'A',
    qualificationCalibrationReference:calibration.id,qualificationCalibrationRevision:'01',qualificationDate:'2026-12-12',
    qualificationProduct:'Synthetic V2',qualificationBuild:'TEST-BUILD Rev 02',qualificationRecipe:'RECIPE Rev 04',
    qualificationInstructions:'SOP Rev 03',qualificationOperatorEvidence:'TRAIN-01',
    qualificationChallengeRows:'GOOD|PASS|PASS|RUN-GOOD;BAD|FAIL|FAIL|RUN-BAD'});
  const build = (type, reviewed=review)=>mergeApprovedEngineeringSources(buildDocumentDraft(type,'TEST',undefined,undefined,type),
    [fixture,calibration,reviewed],'2026-12-13');
  const snapshot = (type,draft)=>({templateType:type,templateVersion:draft.templateVersion,releaseStatus:'Unissued',sections:draft.sections,missingFields:draft.missingFields});
  const change = patch=>({...review,fields:{...review.fields,...patch}});
  const x = build('BRINGUP-MATRIX');
  assert.ok(!x.missingFields.includes('stationQualification'));
  const xlsx = unzipSync(buildHardwareDraftWorkbook(snapshot('BRINGUP-MATRIX',x),'TEST'));
  assert.match(strFromU8(xlsx['xl/worksheets/sheet2.xml']),/Reviewed station qualification.*RECIPE Rev 04.*Observed result.*GOOD.*RUN-GOOD.*BAD.*RUN-BAD/);
  const failed = build('STATION-WIRING',change({qualificationChallengeRows:'GOOD|PASS|PASS|RUN-GOOD;BAD|FAIL|PASS|ESCAPE-01'}));
  assert.ok(failed.missingFields.includes('stationQualification'));
  const word = unzipSync(buildDraftDocx({documentId:'TEST',title:'Fixture qualification',revision:'01'},
    restoreDocumentDraftSnapshot(snapshot('STATION-WIRING',failed)),{companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}));
  assert.match(strFromU8(word['word/document.xml']),/BLOCKED.*known pass and fail.*Reviewed station qualification.*BAD.*ESCAPE-01/);
  for(const source of [change({qualificationStationRevision:'B'}),change({qualificationCalibrationRevision:'02'}),
    change({qualificationDate:'2026-12-10'}),{...review,status:'draft'}]) {
    assert.ok(build('STATION-WIRING',source).missingFields.includes('stationQualification'));
  }
});

test('firmware handoff requires a matching verified binary at the exact approved revision', async () => {
  const { mergeApprovedEngineeringSources } = await import('../src/lib/hardware-engineering-sources.ts');
  const draft = buildDocumentDraft('Bring-up workbook','TEST',undefined,undefined,'BRINGUP-MATRIX');
  const digest='a'.repeat(64);
  const release={id:'fw-release',reference:'FW-01',title:'Synthetic release',type:'Firmware release',status:'approved',fields:{revision:'02',firmwareChecksum:digest,firmwareRevision:'FW-2'}};
  const original={recordId:release.id,documentId:'doc-1',fileId:'file-2',revision:'02',name:'fixture.bin',documentType:'Firmware binary',checksum:digest,verified:true};
  const build = (originals, releases=[release]) => mergeApprovedEngineeringSources(draft,releases,'2026-12-11',originals);
  const field = snapshot => snapshot.sections.flatMap(section=>section.rows).find(([key])=>key==='firmwareChecksum');
  const verified=build([original]);
  assert.equal(field(verified)[1],digest);
  assert.match(field(verified)[2],/FW-01 · Rev 02.*fixture\.bin.*File file-2.*Document doc-1.*Verified original/);
  assert.equal(verified.missingFields.includes('firmwareOriginal'),false);
  const cases = [
    [[],/Verify the original/],
    [[{...original,revision:'01'}],/Verify the original/],
    [[{...original,recordId:'another'}],/Verify the original/],
    [[{...original,verified:false}],/Verify the original/],
    [[{...original,checksum:'b'.repeat(64)}],/Declared SHA-256.*differs from verified SHA-256/],
    [[original,{...original,fileId:'file-3'}],/multiple binaries/],
  ];
  for (const [originals, error] of cases) {
    const blocked=build(originals);
    assert.match(field(blocked)[1],error);
    assert.ok(blocked.missingFields.includes('firmwareChecksum') && blocked.missingFields.includes('firmwareOriginal'));
  }
  assert.match(field(build([original],[release,{...release,id:'other'}]))[1],/intended approved firmware release/);
});

test('approved engineering original inventory keeps wrong revision, type, and missing receipt open', async () => {
  const { mergeApprovedEngineeringSources } = await import('../src/lib/hardware-engineering-sources.ts');
  const draft = buildDocumentDraft('Station Wiring','TEST',undefined,undefined,'STATION-WIRING');
  const record={id:'schematic-1',reference:'SCH-01',title:'Synthetic schematic',type:'Schematic',status:'approved',fields:{revision:'02',pinMap:'J1 rev 02'}};
  const file={recordId:record.id,documentId:'doc-1',fileId:'file-1',name:'test.sch',documentType:'Schematic PDF',revision:'02',checksum:'c'.repeat(64),verified:true};
  const build = originals => mergeApprovedEngineeringSources(draft,[record],'2026-12-11',originals);
  const inventory = snapshot => snapshot.sections.find(section=>section.title==='Engineering original file review').rows[0];
  const verified=build([file]);
  assert.match(inventory(verified).join(' '),/Verified original.*SCH-01 · Rev 02.*File file-1.*Document doc-1.*SHA-256/);
  assert.ok(!verified.missingFields.includes('Original · SCH-01'));
  for (const originals of [[],[{...file,revision:'01'}],[{...file,documentType:'BOM'}],[{...file,verified:false}],[file,{...file,fileId:'file-2'}]]) {
    const blocked=build(originals);
    assert.match(inventory(blocked).join(' '),/BLOCKED.*Owner EHW.*Release review pending/);
    assert.ok(blocked.missingFields.includes('Original · SCH-01'));
  }
  assert.match(inventory(build([{...file,revision:'01'}]))[2],/File file-1.*Rev 01/);
});

test('wired source differences preserve both values and suppress usable workbook limits', async () => {
  const { reviewWiredSourceValues } = await import('../src/lib/hardware-engineering-sources.ts');
  const { buildHardwareDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { unzipSync,strFromU8 } = await import('fflate');
  const trace = ['CAN','250 kbit/s','120 ohms at bus ends'].map((value,index)=>({
    id:['INT-0116','INT-0121','INT-0123'][index],field:['INT-0116 · Interface','INT-0121 · Rate','INT-0123 · Termination'][index],
    owner:'EHW',value,source:'Requirements Rev 1 v5 · Owner EHW · Applicability wired interface',section:'Test Parameters',missing:false,
  }));
  const source = {id:'pinout-1',reference:'TEST-PINOUT-1',type:'Pinout schedule',status:'approved',fields:{revision:'02',wiredInterfaceType:'CAN',wiredDataRate:'500 kbit/s',wiredTerminationPreference:'120 ohms at bus ends'}};
  const review = reviewWiredSourceValues(trace,[source]);
  assert.deepEqual([...review.blockedMasterIds],['INT-0121']);
  assert.match(review.rows[0].join(' '),/250 kbit\/s.*TEST-PINOUT-1 · Rev 02.*500 kbit\/s.*Release review pending/);
  assert.match(review.rows[1][1],/matches the locked requirement/);
  assert.equal(reviewWiredSourceValues(trace,[{...source,status:'draft'}]).rows.length,0);
  assert.match(reviewWiredSourceValues(trace,[{...source,fields:{...source.fields,wiredInterfaceType:'LIN'}}]).rows[0][1],/confirm the same wired interface/);
  const snapshot={templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued',sections:[
    {title:'Test Parameters',rows:trace.map(row=>[row.field,row.value,row.source])},
    {title:review.title,rows:review.rows},
    {title:'Reviewed test tolerances',rows:[['INT-0121','249 to 251 kbit/s','Synthetic tolerance source','kbit/s','Fixture condition']]},
  ]};
  const workbook=unzipSync(buildHardwareDraftWorkbook(snapshot,'Synthetic Wired TEST'));
  const testParameters=strFromU8(workbook['xl/worksheets/sheet3.xml']);
  const handoff=strFromU8(workbook['xl/worksheets/sheet5.xml']);
  assert.match(testParameters,/Reference only — approved wired source requires review/);
  assert.doesNotMatch(testParameters,/249 to 251 kbit\/s/);
  assert.match(handoff,/TEST-PINOUT-1 · Rev 02.*500 kbit\/s/);
});

test('locked DVP planning values and applicability remain separate from test execution and unit results', async () => {
  const { hardwareReuseEvidence, mergeHardwareRequirementFields, traceHardwareRequirements, verificationScopeSection } = await import('../src/lib/hardware-requirement-trace.ts');
  const { buildHardwareDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const { reviewTestExecutionPlan } = await import('../src/lib/hardware-engineering-sources.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const html = fs.readFileSync(path.resolve(__dirname, '../public/design-previews/master-700-parameters.html'), 'utf8');
  const catalogue = JSON.parse(html.match(/const DATA = (\[[^\r\n]+\]);/)[1]);
  const values = { 'INT-0301': '42 min', 'INT-0307': 'Planning target pending QA test plan', 'INT-0318': 'Synthetic ESD setup value', 'INT-0379': 'No — not in the prototype validation scope', 'INT-0666': 'Customer-selected load dump profile' };
  const sheet = { id:'sheet', project_record_id:'project', status:'Approved', revision:2, version:18,
    custom_parameters:Object.keys(values).map(id => ({id,label:`${id} · ${catalogue.find(row=>row.id===id).name}`,lead:'QA'})),
    parameter_values:Object.fromEntries(Object.entries(values).map(([id,finalValue])=>[id,{finalValue,source:'Synthetic brief Rev 01'}])),
  };
  const build = type => {
    const trace = traceHardwareRequirements(sheet,catalogue,type);
    const draft = mergeHardwareRequirementFields(buildDocumentDraft('Synthetic verification','TEST',undefined,undefined,type),trace);
    return {trace,draft};
  };
  const {trace,draft} = build('BRINGUP-MATRIX');
  assert.deepEqual(trace.filter(row=>row.section==='Test Parameters').map(row=>row.id),['INT-0666']);
  assert.deepEqual(reviewTestExecutionPlan([],sheet,trace).rows.map(row=>row[0]),['INT-0666']);
  const reuse=hardwareReuseEvidence(trace,[{id:'pcb',fileId:'verified-file',title:'Synthetic PCB',revision:'02',checksum:'a'.repeat(64),assessment:'existing',parameters:{}}]);
  assert.ok(reuse.rows.some(row=>row[0].startsWith('INT-0666')));
  assert.ok(!reuse.rows.some(row=>/^INT-(0301|0307|0318|0379)\b/.test(row[0])));
  const planning = draft.sections.find(section=>section.title===verificationScopeSection);
  assert.equal(planning.rows.length,4);
  assert.match(planning.rows[0][2],/Requirements Rev 2 v18 · Owner QA.*Synthetic brief Rev 01/);
  const workbook = unzipSync(buildHardwareDraftWorkbook({...draft,templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued'},'Synthetic verification'));
  const procedure = strFromU8(workbook['xl/worksheets/sheet1.xml']);
  assert.match(procedure,/Planned verification scope and applicability.*INT-0301.*42 min.*INT-0379.*No — not in the prototype validation scope/);
  const tests = strFromU8(workbook['xl/worksheets/sheet3.xml']);
  assert.match(tests,/Customer-selected load dump profile.*INT-0666/);
  assert.doesNotMatch(tests,/INT-030[17]|INT-0318|INT-0379|42 min/);
  const evidence = build('UNIT-EVIDENCE').draft;
  const restored = restoreDocumentDraftSnapshot({...evidence.snapshot,sections:evidence.sections,missingFields:evidence.missingFields});
  const word = strFromU8(unzipSync(buildDraftDocx({documentId:'TEST',title:'Synthetic evidence',revision:'01'},restored,
    {companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''}))['word/document.xml']);
  assert.match(word,/Planned verification scope and applicability.*INT-0301.*42 min.*Synthetic brief Rev 01/);
  assert.doesNotMatch(word,/Recorded PASS|Calculated PASS/);
});

test('HSI distinguishes reviewed microcontroller design from locked storage requirements', async () => {
  const {mergeApprovedEngineeringSources}=await import('../src/lib/hardware-engineering-sources.ts');
  const {mergeHardwareRequirementFields,traceHardwareRequirements}=await import('../src/lib/hardware-requirement-trace.ts');
  const source={id:'sch',reference:'SYNTH-SCH',type:'Schematic',status:'approved',fields:{revision:'03',mcuPartNumber:'SYNTH-MCU',externalMemoryConfiguration:'Synthetic 16 MB SPI'}};
  const catalogue=[{id:'INT-0179',cat:'Sensors and memory',name:'External storage requirement',unit:'MB',trigger:'When applicable'}];
  const sheet={status:'Approved',project_record_id:'p',revision:2,version:7,custom_parameters:[{id:'storage',label:'INT-0179 · External storage',lead:'EHW'}],parameter_values:{storage:{finalValue:'At least 8 MB',source:'Synthetic SOR'}}};
  const generate=records=>mergeHardwareRequirementFields(mergeApprovedEngineeringSources(buildDocumentDraft('HSI','TEST',undefined,undefined,'HSI'),records),traceHardwareRequirements(sheet,catalogue,'HSI'));
  const draft=generate([source]);
  const rows=draft.sections.find(s=>s.title==='Microcontroller and storage').rows;
  assert.match(rows.find(row=>row[0]==='mcuPartNumber').join(' '),/SYNTH-MCU.*SYNTH-SCH · Rev 03/);
  assert.match(rows.find(row=>row[0]==='externalMemoryConfiguration')[1],/16 MB SPI/);
  assert.match(rows.find(row=>row[0].startsWith('INT-0179')).join(' '),/At least 8 MB.*Rev 2 v7.*Synthetic SOR/);
  assert.ok(generate([{...source,status:'draft'}]).missingFields.includes('mcuPartNumber'));
});

test('HSI Word document controls retain only the saved variant and recorded prior draft', async () => {
  const {buildDraftDocx}=await import('../src/lib/document-draft-docx.ts');
  const {unzipSync,strFromU8}=require('fflate');
  const snapshot={templateType:'HSI',templateVersion:'test',releaseStatus:'Unissued',missingFields:[],
    requirementBaseline:{sheetId:'sheet',revision:1,version:73},priorDraft:{documentId:'prior',reference:'CONTROLLED-PRIOR-01'},sections:[{title:'Interface baseline',rows:[
      ['INT-0013 · Required product variant','Synthetic V2','Requirements Rev 1 v73 · Owner EHW'],
      ['nominalSupplyVoltage','24 V','Reviewed schematic'],
      ['INT-0047 · Nominal supply voltage','24 V','Requirements Rev 1 v73 · Owner EHW'],
      ['INT-0073 · What is the digital input allocation?','Ignition, Tamper','Requirements Rev 1 v73 · Owner EHW'],
    ]}]};
  const props={documentId:'CONTROLLED-02',title:'Synthetic HSI',project:'Fixture project',revision:'Rev 02',date:'Effective date pending'};
  const settings={companyName:'TEST',techCenter:'',plantLocation:'',confidentialityNotice:'',complianceFooter:''};
  const exportDoc=source=>unzipSync(buildDraftDocx(props,restoreDocumentDraftSnapshot(source),settings));
  const files=exportDoc(snapshot);
  const body=strFromU8(files['word/document.xml']);
  assert.match(strFromU8(files['word/header.xml']),/<w:tbl>.*Synthetic HSI.*Fixture project.*CONTROLLED-02.*Effective date pending/s);
  assert.match(body,/Variant applicability.*INT-0013.*Synthetic V2.*Owner EHW.*Document revision history.*CONTROLLED-PRIOR-01/s);
  assert.equal((body.match(/INT-0013/g)||[]).length,1);
  assert.match(body,/Nominal Supply Voltage.*24 V/);
  assert.match(body,/Power supply and digital inputs.*nominal supply of 24 V.*required digital input signals are Ignition, Tamper/);
  assert.match(body,/INT-0073 · Digital input allocation.*Ignition, Tamper.*Requirements Rev 1 v73 · Owner EHW/);
  assert.doesNotMatch(body,/What is the digital input allocation/);
  const conflicted = {...snapshot,sections:snapshot.sections.map(section=>({...section,rows:[
    ...section.rows,['INT-0047 · Nominal supply voltage','12 V','Conflicting locked row'],
  ]}))};
  const conflictBody=strFromU8(exportDoc(conflicted)['word/document.xml']);
  assert.doesNotMatch(conflictBody,/The locked baseline specifies a nominal supply/);
  assert.match(conflictBody,/Conflicting locked row/);
  const noVariantBody=strFromU8(exportDoc({...snapshot,priorDraft:undefined,sections:[]})['word/document.xml']);
  assert.match(noVariantBody,/Variant applicability is not recorded in this HSI draft.*approved requirements baseline.*Owner EHW/);
  assert.doesNotMatch(noVariantBody,/requirements.*pending|release review pending/i);
});

test('locked hardware drafts default to a permitted technical department', async () => {
  const { defaultHardwareDraftDepartment, permittedHardwareDraftDepartments } = await import('../src/lib/hardware-requirement-trace.ts');
  const available=['SAL','QA','EMF','EHW','FW'];
  assert.equal(defaultHardwareDraftDepartment('HSI',available,'SAL'),'EHW');
  assert.equal(defaultHardwareDraftDepartment('BRINGUP-MATRIX',available,'SAL'),'EHW');
  assert.equal(defaultHardwareDraftDepartment('STATION-WIRING',available,'SAL'),'EMF');
  assert.equal(defaultHardwareDraftDepartment('UNIT-EVIDENCE',available,'SAL'),'QA');
  assert.equal(defaultHardwareDraftDepartment('UNIT-EVIDENCE',available,'EMF'),'EMF');
  assert.equal(defaultHardwareDraftDepartment('STATION-WIRING',['EHW'],'QA'),'EHW');
  assert.equal(defaultHardwareDraftDepartment('STATION-WIRING',['QA','SAL'],'QA'),undefined);
  assert.deepEqual(permittedHardwareDraftDepartments('UNIT-EVIDENCE',['EMF','SAL']),['EMF']);
});

test('master catalogue coverage keeps missing locked values visible in draft progress', async () => {
  const { hardwareCoverageSections, hardwareRequirementCoverage, reviewHardwareRequirementCoverage, traceHardwareRequirements, mergeHardwareRequirementFields } = await import('../src/lib/hardware-requirement-trace.ts');
  const catalogueHtml = fs.readFileSync(path.resolve(__dirname, '../public/design-previews/master-700-parameters.html'), 'utf8');
  const catalogue = JSON.parse(catalogueHtml.match(/const DATA = (\[[^\r\n]+\]);/)[1]);
  const coverage = hardwareRequirementCoverage(catalogue);
  assert.equal(new Set(coverage.map(row => row.id)).size, 699);
  assert.equal(coverage.length, 699);
  assert.ok(coverage.every(row => row.destinations.length || row.reason));
  assert.deepEqual(coverage.filter(row => row.reason === 'Catalogue domain needs a document mapping review.').map(row => row.id), []);
  assert.equal(coverage.filter(row => row.destinations.length).length, 621);
  const mappings = new Map(coverage.map(row => [row.id, row.destinations]));
  for (const id of ['INT-0050','INT-0051','INT-0052','INT-0053','INT-0054','INT-0055','INT-0056','INT-0057','INT-0058','INT-0609']) {
    assert.deepEqual(mappings.get(id).filter(destination => destination.template === 'HSI'),
      [{template:'HSI',section:'Power sequencing and current budgets'}]);
  }
  assert.deepEqual(mappings.get('INT-0121').map(row => row.section), ['Protocol and verification', 'Test Parameters']);
  assert.ok(mappings.get('INT-0123').some(row => row.template === 'STATION-WIRING'));
  assert.ok(mappings.get('INT-0122').some(row => row.section === 'Firmware and Jig Handoff'));
  assert.deepEqual(mappings.get('INT-0657').map(row => row.section), ['Protocol and verification', 'Test Parameters', 'Firmware and Jig Handoff']);
  assert.deepEqual(mappings.get('INT-0699').map(row => row.section), ['Protocol and verification', 'Firmware and Jig Handoff']);
  assert.deepEqual(mappings.get('INT-0228'), []);
  assert.deepEqual(mappings.get('INT-0224').map(row => row.section), ['Protocol and verification']);
  for (const id of ['INT-0219', 'INT-0220', 'INT-0221', 'INT-0222', 'INT-0223']) {
    assert.deepEqual(mappings.get(id).map(row => row.section), ['Protocol and verification', 'Firmware and Jig Handoff']);
  }
  assert.deepEqual(mappings.get('INT-0009').map(row=>row.section), ['Interface baseline']);
  assert.deepEqual(mappings.get('INT-0013').map(row=>row.section), ['Interface baseline','EOL Setup','Station and fixture interconnect','Unit test record']);
  assert.deepEqual(mappings.get('INT-0367').map(row=>row.section), ['Protocol and verification','Firmware and Jig Handoff']);
  assert.deepEqual(mappings.get('INT-0004'), []);
  const telemetry = {
    status:'Approved', project_record_id:'test-project', revision:1, version:7,
    custom_parameters:['INT-0626','INT-0657'].map(id => ({id, label:`${id} · ${catalogue.find(row => row.id === id).name}`,lead:'FW'})),
    parameter_values:{'INT-0626':{finalValue:'Review alert ownership'},'INT-0657':{finalValue:'1800 s',source:'Approved synthetic SOR'}},
  };
  const heartbeat = traceHardwareRequirements(telemetry,catalogue,'BRINGUP-MATRIX');
  assert.ok(heartbeat.every(row => row.id === 'INT-0657' && row.value === '1800 s' && !row.field.includes('60 min') && row.source.includes('Rev 1 v7 · Owner FW')));
  assert.match(hardwareCoverageSections(reviewHardwareRequirementCoverage(telemetry,catalogue,'HSI')).missingFields[0], /INT-0626.*ownership/);
  const withCorridor = value=>({...telemetry,parameter_values:{...telemetry.parameter_values,'INT-0626':{finalValue:value,source:'Synthetic approved interface scope'}}});
  const device = withCorridor('Device firmware | Synthetic rail-yard corridor alert.');
  assert.deepEqual(traceHardwareRequirements(device,catalogue,'BRINGUP-MATRIX').filter(r=>r.id==='INT-0626').map(r=>r.section),
    ['Test Parameters','Firmware and Jig Handoff']);
  assert.match(traceHardwareRequirements(device,catalogue,'UNIT-EVIDENCE').find(r=>r.id==='INT-0626').source,/Rev 1 v7.*Synthetic approved interface scope/);
  const app = withCorridor('Fleet application | Synthetic corridor alert in existing dashboard.');
  assert.ok(!traceHardwareRequirements(app,catalogue,'BRINGUP-MATRIX').some(r=>r.id==='INT-0626'));
  assert.match(hardwareCoverageSections(reviewHardwareRequirementCoverage(app,catalogue,'HSI')).sections
    .flatMap(s=>s.rows).find(row=>row[0].startsWith('INT-0626'))[1],/application verification.*existing dashboard/);
  assert.match(hardwareCoverageSections(reviewHardwareRequirementCoverage(withCorridor('Device firmware | '),catalogue,'HSI')).missingFields[0],/ownership/);
  const corridorConflict={...device,custom_parameters:[...device.custom_parameters,{...device.custom_parameters[0],id:'other'}],
    parameter_values:{...device.parameter_values,other:{finalValue:'Fleet application | Different allocation'}}};
  assert.ok(!traceHardwareRequirements(corridorConflict,catalogue,'HSI').some(r=>r.id==='INT-0626'));
  assert.match(hardwareCoverageSections(reviewHardwareRequirementCoverage(corridorConflict,catalogue,'HSI')).missingFields[0],/ownership/);
  const buildWorkbook = (await import('../src/lib/hardware-draft-xlsx.ts')).buildHardwareDraftWorkbook;
  const {unzipSync,strFromU8}=require('fflate');
  const deviceDraft=mergeHardwareRequirementFields(buildDocumentDraft('Tracker workbook','TEST',undefined,undefined,'BRINGUP-MATRIX'),
    traceHardwareRequirements(device,catalogue,'BRINGUP-MATRIX'));
  const deviceWorkbook=unzipSync(buildWorkbook({...deviceDraft,templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued'},'TEST corridor'));
  assert.match(strFromU8(deviceWorkbook['xl/worksheets/sheet3.xml']),/Device firmware \| Synthetic rail-yard corridor alert.*Reference only/);
  assert.match(strFromU8(deviceWorkbook['xl/worksheets/sheet5.xml']),/INT-0626.*Device firmware/);
  const workbook = unzipSync(buildWorkbook({templateType:'BRINGUP-MATRIX',releaseStatus:'Unissued',sections:[{title:'Test Parameters',rows:heartbeat.filter(row=>row.section==='Test Parameters').map(row=>[row.field,row.value,row.source])}]}, 'TEST telemetry'));
  assert.match(strFromU8(workbook['xl/worksheets/sheet3.xml']), /1800 s/);
  assert.doesNotMatch(strFromU8(workbook['xl/worksheets/sheet3.xml']), /60 min/);
  const integration = {
    ...telemetry,
    custom_parameters: ['INT-0219', 'INT-0221', 'INT-0224', 'INT-0228'].map(id => ({
      id, label: `${id} · ${catalogue.find(row => row.id === id).name}`, lead: 'SW',
    })),
    parameter_values: {
      'INT-0219': { finalValue: 'External government server; existing Fleet App integration', source: 'Synthetic scope decision Rev 02' },
      'INT-0221': { finalValue: '', source: 'Synthetic interface review Rev 03' },
      'INT-0224': { finalValue: 'Government-operated external service' },
      'INT-0228': { required: false, exclusionReason: 'Existing dashboard unchanged' },
    },
  };
  const hsiInterfaces = traceHardwareRequirements(integration, catalogue, 'HSI');
  assert.deepEqual(hsiInterfaces.map(row => row.id), ['INT-0219', 'INT-0221', 'INT-0224']);
  assert.match(hsiInterfaces[0].source, /Rev 1 v7 · Owner SW.*Synthetic scope decision Rev 02/);
  assert.equal(hsiInterfaces[1].missing, true);
  assert.match(hsiInterfaces[1].source, /Synthetic interface review Rev 03/);
  const firmwareInterfaces = traceHardwareRequirements(integration, catalogue, 'BRINGUP-MATRIX');
  const integrationDraft = mergeHardwareRequirementFields(
    buildDocumentDraft('TEST', 'TEST', undefined, undefined, 'BRINGUP-MATRIX'),
    firmwareInterfaces,
  );
  const integrationWorkbook = unzipSync(buildWorkbook({ ...integrationDraft, templateType: 'BRINGUP-MATRIX', releaseStatus: 'Unissued' }, 'TEST tracker integration'));
  const handoffXml = strFromU8(integrationWorkbook['xl/worksheets/sheet5.xml']);
  assert.match(handoffXml, /External government server; existing Fleet App integration/);
  assert.match(handoffXml, /INT-0221.*Synthetic interface review Rev 03/);
  assert.doesNotMatch(strFromU8(integrationWorkbook['xl/worksheets/sheet3.xml']), /INT-022[014]/);
  const excludedApi = { ...integration, parameter_values: {
    ...integration.parameter_values,
    'INT-0219': { required: false, exclusionReason: 'Fleet App integration outside approved scope' },
  } };
  assert.ok(!traceHardwareRequirements(excludedApi, catalogue, 'HSI').some(row => row.id === 'INT-0219'));
  assert.match(reviewHardwareRequirementCoverage(excludedApi, catalogue, 'HSI')[0].disposition, /Fleet App integration outside approved scope/);
  const planningSample = {
    status:'Approved', project_record_id:'test-project', revision:1, version:1,
    custom_parameters: [{ id:'scope', label:'INT-0301 · Test duration', lead:'QA' }],
    parameter_values: { scope:{ finalValue:'42 min' } },
  };
  const supportedSections = new Map(['HSI', 'BRINGUP-MATRIX', 'STATION-WIRING', 'UNIT-EVIDENCE'].map(type => [
    type, new Set(mergeHardwareRequirementFields(buildDocumentDraft(type, 'TEST', undefined, undefined, type),
      traceHardwareRequirements(planningSample, catalogue, type)).sections.map(section => section.title)),
  ]));
  assert.ok(coverage.every(row => row.destinations.every(destination => supportedSections.get(destination.template)?.has(destination.section))));

  const sheet = {
    status: 'Approved', project_record_id: 'test-project', revision: '01', version: 2,
    custom_parameters: [
      { id: 'voltage', label: 'INT-0047 · Nominal supply voltage', lead: 'EHW' },
      { id: 'min-voltage', label: 'INT-0048 · Minimum operating voltage', lead: 'EHW' },
    ],
    parameter_values: { voltage: { finalValue: '24 V' }, 'min-voltage': { required: true } },
  };
  const trace = traceHardwareRequirements(sheet, catalogue, 'HSI');
  const nominalEvidence = traceHardwareRequirements(sheet, catalogue, 'UNIT-EVIDENCE')
    .filter(row => row.id === 'INT-0047');
  assert.deepEqual(nominalEvidence.map(({section,value}) => [section,value]), [
    ['Planned verification scope and applicability', '24 V'],
  ]);
  const coverageReview = reviewHardwareRequirementCoverage(sheet, catalogue, 'HSI');
  assert.equal(coverageReview.length, 2);
  const scopeId = coverage.find(row => row.reason?.startsWith('Capability choices')).id;
  const commercialId = coverage.find(row => row.reason?.startsWith('Commercial terms')).id;
  const scopedBaseline = {
    ...sheet,
    custom_parameters: [
      { id: 'scope-choice', label: `${scopeId} · Capability selection`, lead: 'EHW' },
      { id: 'commercial-value', label: `${commercialId} · Commercial terms`, lead: 'SAL' },
    ],
    parameter_values: {
      'scope-choice': { finalValue: 'External diagnostic interface', source: 'Scope decision Rev 02' },
      'commercial-value': { finalValue: 'Commercial value restricted to intake' },
    },
  };
  const scopedCoverage = hardwareCoverageSections(reviewHardwareRequirementCoverage(scopedBaseline, catalogue, 'HSI'));
  assert.match(scopedCoverage.sections[0].rows[0].join(' '), /Locked scope: External diagnostic interface.*Scope decision Rev 02/);
  assert.doesNotMatch(scopedCoverage.sections[0].rows[1].join(' '), /Commercial value restricted to intake/);
  const { buildHsiDraftWorkbook } = await import('../src/lib/hardware-draft-xlsx.ts');
  const snapshot = { releaseStatus:'Unissued', sections:scopedCoverage.sections, missingFields:scopedCoverage.missingFields };
  const hsiScope = unzipSync(buildHsiDraftWorkbook({...snapshot,templateType:'HSI'}, 'TEST'));
  const bringUpScope = unzipSync(buildWorkbook({...snapshot,templateType:'BRINGUP-MATRIX'}, 'TEST'));
  for (const file of [hsiScope['xl/worksheets/sheet1.xml'], bringUpScope['xl/worksheets/sheet5.xml']]) {
    const xml = strFromU8(file);
    assert.match(xml, /Locked scope: External diagnostic interface.*Scope decision Rev 02/);
    assert.doesNotMatch(xml, /Commercial value restricted to intake/);
  }
  const missingCatalogueEntry = reviewHardwareRequirementCoverage(sheet, [], 'HSI');
  assert.ok(missingCatalogueEntry.every(row => row.blocker === 'Confirm catalogue mapping' && row.owner === 'EHW'));
  const excluded = { ...sheet, parameter_values: { ...sheet.parameter_values, voltage: { required: false } } };
  assert.match(hardwareCoverageSections(reviewHardwareRequirementCoverage(excluded, catalogue, 'HSI')).missingFields[0], /INT-0047 · Confirm applicability/);
  excluded.parameter_values.voltage.exclusionReason = 'External supply is out of scope';
  const exclusion = hardwareCoverageSections(reviewHardwareRequirementCoverage(excluded, catalogue, 'HSI'));
  assert.equal(exclusion.missingFields.length, 0);
  assert.match(exclusion.sections[0].rows[0].join(' '), /External supply is out of scope.*Requirements Rev 01 v2.*Owner EHW.*Unit V/);
  assert.ok(!traceHardwareRequirements(excluded, catalogue, 'HSI').some(row => row.id === 'INT-0047'));
  assert.match(coverageReview[1].disposition, /Missing locked value/);
  const custom = { ...sheet, custom_parameters: [{id:'local-1',label:'Service connector clearance',lead:'MECH'}],
    parameter_values: {'local-1':{finalValue:'12 mm',source:'Approved enclosure drawing Rev 02'}} };
  const customReview = hardwareCoverageSections(reviewHardwareRequirementCoverage(custom,catalogue,'HSI'));
  assert.match(customReview.missingFields[0], /local-1 · Confirm.*document placement/);
  assert.match(customReview.sections[0].rows[0].join(' '), /Service connector clearance.*local-1.*Locked project value: 12 mm.*Owner MECH.*drawing Rev 02/);
  custom.parameter_values['local-1'].required = false;
  custom.parameter_values['local-1'].exclusionReason = 'Connector deleted from this variant';
  const customExclusion = hardwareCoverageSections(reviewHardwareRequirementCoverage(custom,catalogue,'HSI'));
  assert.deepEqual(customExclusion.missingFields,[]);
  assert.match(customExclusion.sections[0].rows[0][1],/Not applicable · Connector deleted/);
  const original = { sections: [{ title: 'Interface baseline', rows: [['nominalSupplyVoltage', 'TBD', '']] }], missingFields: ['nominalSupplyVoltage'], completionPercentage: 0 };
  const result = mergeHardwareRequirementFields(original, trace);
  assert.equal(result.sections[0].rows[0][1], '24 V');
  assert.equal(result.completionPercentage, 67);
  assert.match(result.missingFields[0], /^INT-0048/);
  const repeated = mergeHardwareRequirementFields(original, [...trace, { ...trace[0], value: '12 V' }]);
  assert.match(repeated.sections[0].rows[0][1], /BLOCKED.*24 V.*12 V/);
  assert.ok(repeated.missingFields.includes('nominalSupplyVoltage'));
  const variants={...sheet,custom_parameters:[
    {id:'variant-1',label:'INT-0013 · Variant',lead:'EHW'}, {id:'variant-2',label:'INT-0013 · Variant',lead:'QA'}],
    parameter_values:{'variant-1':{finalValue:'Rev A',source:'SOR A'},'variant-2':{finalValue:'Rev B',source:'SOR B'}}};
  const {scopeEngineeringVariants}=await import('../src/lib/hardware-engineering-sources.ts');
  const variantSource=(id,type,productVariant)=>({id,reference:id,title:id,type,status:'Approved',fields:{revision:'01',productVariant}});
  const variantRecords=[variantSource('fixture-A','Fixture wiring','Rev A'),variantSource('fixture-B','Fixture wiring','Rev B'),
    variantSource('legacy-fixture','Fixture wiring',''),variantSource('common-bom','BOM','All variants'),
    variantSource('legacy-pinout','Pinout schedule','')];
  const stationTrace=traceHardwareRequirements(variants,catalogue,'STATION-WIRING');
  const agreed=scopeEngineeringVariants(variantRecords,stationTrace.slice(0,1),'fixture-B');
  assert.deepEqual(agreed.records.map(record=>record.id),['fixture-A','common-bom','legacy-pinout']);
  assert.match(agreed.rows[0].join(' '),/fixture-B.*BLOCKED.*SOR A.*Owner EHW \/ EMF/);
  const conflict=scopeEngineeringVariants(variantRecords,stationTrace);
  assert.deepEqual(conflict.records.map(record=>record.id),['common-bom','legacy-pinout']);
  assert.match(conflict.rows[0].join(' '),/BLOCKED.*Rev A.*SOR A.*Rev B.*SOR B/);
  for(const type of ['HSI','BRINGUP-MATRIX','STATION-WIRING','UNIT-EVIDENCE']){
    const scoped = traceHardwareRequirements(variants,catalogue,type);
    const generated=mergeHardwareRequirementFields(buildDocumentDraft(type,'TEST',undefined,undefined,type),scoped);
    const rows=generated.sections.flatMap(section=>section.rows).filter(([field])=>field.startsWith('INT-0013'));
    assert.equal(rows.length,1);
    assert.match(rows[0].join(' '),/BLOCKED.*Rev A.*Rev B.*Owner EHW.*SOR A.*Owner QA.*SOR B/);
    assert.ok(generated.missingFields.includes(rows[0][0]));
    const same = mergeHardwareRequirementFields(buildDocumentDraft(type,'TEST',undefined,undefined,type),[scoped[0],{...scoped[1],value:'Rev A'}]);
    assert.equal(same.sections.flatMap(section=>section.rows).find(row=>row[0]==='INT-0013 · Required product variant')[1],'Rev A');
  }
  const incomplete=mergeHardwareRequirementFields(original,[trace[0],{...trace[0],value:'TBD',missing:true,source:'Owner QA · SOR B'}]);
  assert.match(incomplete.sections[0].rows[0].join(' '),/BLOCKED.*missing locked value.*24 V.*SOR B/);

  const fullSheet = {
    ...sheet,
    custom_parameters: catalogue.map(entry => ({ id: entry.id, label: `${entry.id} · ${entry.name}`, lead: 'EHW' })),
    parameter_values: {},
  };
  let largestSnapshot = 0;
  for (const type of ['HSI', 'BRINGUP-MATRIX', 'STATION-WIRING', 'UNIT-EVIDENCE']) {
    const source = buildDocumentDraft(type, `TEST-${type}`, undefined, undefined, type);
    const trace = traceHardwareRequirements(fullSheet, catalogue, type);
    const generated = mergeHardwareRequirementFields(source, trace);
    const review = hardwareCoverageSections(reviewHardwareRequirementCoverage(fullSheet, catalogue, type));
    generated.sections.push(...review.sections);
    generated.missingFields.push(...review.missingFields);
    const snapshot = JSON.stringify({
      templateType: type, templateVersion: generated.templateVersion, releaseStatus: 'Unissued',
      requirementBaseline: { sheetId: 'sheet-1', sourceRecordId: 'sor-1', projectRecordId: 'test-project', revision: 1, version: 2, scope: 'Client' },
      completionPercentage: generated.completionPercentage, missingFields: generated.missingFields, sections: generated.sections,
    });
    largestSnapshot = Math.max(largestSnapshot, Buffer.byteLength(snapshot));
    const restored = restoreDocumentDraftSnapshot(JSON.parse(snapshot));
    assert.ok(trace.length > 0, type);
    assert.deepEqual(restored.sections.map(section => section.rows), generated.sections.map(section => section.rows), type);
    assert.deepEqual(restored.missingFields, generated.missingFields, type);
    const accountedIds = new Set(restored.sections.flatMap(section => section.rows).map(([field]) => field.match(/^(INT-\d{4}) · /)?.[1]).filter(Boolean));
    assert.equal(accountedIds.size, 699, type);
    for (const row of trace) {
      assert.ok(restored.sections.some(section => section.title === row.section && section.rows.some(([field]) => field === row.field)), row.id);
    }
  }
  assert.ok(largestSnapshot > 10000 && largestSnapshot < 8 * 1024 * 1024);
});

test('Unit Evidence and Station Wiring direct unresolved fields to the review departments', async () => {
  const { hardwareReviewItem } = await import('../src/lib/hardware-draft-summary.ts');
  assert.equal(hardwareReviewItem('UNIT-EVIDENCE', 'recordedResults'), 'Recorded results · Review with Manufacturing / QA');
  assert.equal(hardwareReviewItem('UNIT-EVIDENCE', 'ncrReference'), 'NCR reference · Review with QA');
  assert.equal(hardwareReviewItem('UNIT-EVIDENCE', 'INT-0047 · Confirm catalogue mapping'), 'INT-0047 · Confirm catalogue mapping');
  assert.equal(hardwareReviewItem('STATION-WIRING', 'calibrationEvidence'), 'Calibration evidence · Review with QA');
  assert.equal(hardwareReviewItem('STATION-WIRING', 'emergencyStop'), 'Emergency stop · Review with Manufacturing / QA');
  assert.equal(hardwareReviewItem('STATION-WIRING', 'Fixture revision mismatch · Owner EMF'), 'Fixture revision mismatch · Owner EMF');
});

test('HSI keeps mode requirements in the power section without deriving timing from a scope choice', async () => {
  const { traceHardwareRequirements, mergeHardwareRequirementFields } = await import('../src/lib/hardware-requirement-trace.ts');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const { unzipSync, strFromU8 } = require('fflate');
  const catalogue = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/design-previews/master-700-parameters.html'), 'utf8').match(/const DATA = (\[[^\r\n]+\]);/)[1]);
  const values = {'INT-0050':'Standby', 'INT-0051':'60 mA', 'INT-0052':'1 A', 'INT-0053':'20 ms', 'INT-0054':'24 V', 'INT-0055':'25 °C', 'INT-0056':'Communication active', 'INT-0609':'Power-good supervisor required'};
  const sheet = {status:'Approved', project_record_id:'fixture', revision:2, version:17,
    custom_parameters:Object.keys(values).map(id=>({id,label:`${id} · ${catalogue.find(row=>row.id===id).name}`,lead:'EHW'})),
    parameter_values:Object.fromEntries(Object.entries(values).map(([id,finalValue])=>[id,{finalValue,required:true,source:'Synthetic source Rev 03'}])),
  };
  const draft = mergeHardwareRequirementFields(buildDocumentDraft('TEST HSI','TEST',undefined,undefined,'HSI'),traceHardwareRequirements(sheet,catalogue,'HSI'));
  const power = draft.sections.find(section=>section.title==='Power sequencing and current budgets');
  for (const [id,value] of Object.entries(values)) {
    const hits = draft.sections.flatMap(section=>section.rows).filter(([field])=>field.startsWith(`${id} · `));
    assert.equal(hits.length,1);
    assert.ok(power.rows.includes(hits[0]));
    assert.equal(hits[0][1],value);
    assert.ok(hits[0][2].includes(`Requirements Rev 2 v17 · Owner EHW · Unit ${catalogue.find(row=>row.id===id).unit}`));
    assert.match(hits[0][2],/Synthetic source Rev 03/);
  }
  assert.match(power.rows.find(([field])=>field==='powerGoodTiming')[1],/^TBD/);
  const doc = buildDraftDocx({title:'TEST HSI',project:'TEST',stage:'Planning',revision:'Rev 01',documentId:'TEST-POWER'},draft,
    {companyName:'TEST',logoBadge:'',confidentialityNotice:'Internal',complianceFooter:''});
  const xml = strFromU8(unzipSync(doc)['word/document.xml']);
  for (const id of Object.keys(values)) assert.ok(xml.includes(id));
  assert.match(xml,/Power Good Timing<\/w:t>[^]*?TBD — owner confirmation required/);
});

test('operational templates resolve from real hub IDs and retain sourced unissued snapshots', () => {
  const cases = [
    ['Hardware Bring-Up & Power-On SOP', 'HLPL-SLCT-EHW-BRINGUP-SOP-01', 'BRINGUP-SOP', 'D01'],
    ['Hardware Bring-Up & Smoke Test Report', 'HLPL-SLCT-EHW-BRINGUP-01', 'BRINGUP', 'D13'],
    ['Standard Operating Procedure (SOP)', 'HLPL-SLCT-DOC-SOP-01', 'SOP', 'D01'],
    ['Standard Work Instruction (WI)', 'HLPL-SLCT-DOC-WI-01', 'WI', 'D01'],
    ['Hardware-Software Interface Spec', 'HLPL-SLCT-EHW-HSI-01', 'HSI', 'D09'],
    ['Hardware Feasibility & Preliminary Costing Report', 'HLPL-SLCT-EHW-HW-FEAS-01', 'HW-FEAS', 'D08'],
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

test('Word rendition preserves draft status and escaped source data in an A4 document', async () => {
  const { unzipSync, strFromU8 } = require('fflate');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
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
  assert.match(strFromU8(parts['word/header.xml']), /Tech Center: Engineering · Manufacturing Plant: Not configured/);
  assert.match(strFromU8(parts['word/footer.xml']), /w:instr="PAGE"/);
  assert.throws(() => buildDraftDocx(document, buildDocumentDraft('BOM', 'TEST-BOM-01'), settings), /unavailable/);
});

test('AIS140 DVP Word output presents readable planning inputs and a traceable planned-test matrix', async () => {
  const { unzipSync, strFromU8 } = require('fflate');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const draft = buildDocumentDraft('AIS140 Amendment 3 · Design Verification Plan', 'DVP-TEST-01', undefined, undefined, 'DVP-PLAN');
  draft.sections.push({
    title: 'Requirement-to-test planning matrix · not executed',
    rows: [[
      'A3-RFID-01 · AIS140-A3-TRAILER-ID · Trailer RFID identification',
      'Target: Approved · Synthetic TEST · IS 16722:2018 passive trailer tag\nOwner: QA · Fixture: Simulated reader and fictional trailer tag\nPlanned method: Advance the fixture clock through 0, 5, and 10 minutes.\nPlanned expected observation (not acceptance criteria; review required): Each five-minute read is stored with the correct tag and capture time.\nAcceptance criteria: Not supplied · QA approval required before execution\nStatus: Planned · not executed · no result asserted',
      'Amendment 3 PDF, clauses 3.1.1.27–28 · Synthetic TEST SOR lines 28–33',
    ]],
  });
  const body = strFromU8(unzipSync(buildDraftDocx(
    { documentId: 'DVP-TEST-01', title: 'AIS140 Amendment 3 · Design Verification Plan', revision: 'Rev 01', project: 'TEST project', stage: 'G0_02' },
    draft,
    { companyName: 'Synthetic TEST', techCenter: 'Engineering', plantLocation: 'TEST only', confidentialityNotice: 'Internal', complianceFooter: 'Unissued' },
  ))['word/document.xml']);
  assert.match(body, /Planning input/);
  assert.match(body, /Recorded plan \/ document detail/);
  assert.match(body, /Test Method/);
  assert.match(body, /Sample Plan/);
  assert.match(body, /A3-RFID-01 · AIS140-A3-TRAILER-ID/);
  assert.match(body, /Requirement \/ test case/);
  assert.match(body, /Acceptance criteria: Not supplied · QA approval required before execution/);
  assert.match(body, /Planned · not executed · no result asserted/);
  assert.match(body, /Amendment 3 PDF, clauses 3\.1\.1\.27–28 · Synthetic TEST SOR lines 28–33/);
  assert.doesNotMatch(body, /\btestMethod\b|\bsamplePlan\b|\bplannedCriteria\b/);
});

test('AIS140 hardware-feasibility Word tables reserve width for source provenance', async () => {
  const { unzipSync, strFromU8 } = require('fflate');
  const { buildDraftDocx } = await import('../src/lib/document-draft-docx.ts');
  const draft = restoreDocumentDraftSnapshot({
    templateType:'HW-FEAS', templateVersion:'2026-12-16.2', releaseStatus:'Unissued',
    requirementBaseline:{revision:1,version:129,sheetId:'locked-rev-1'},
    sections:[{title:'Reference component supply screen',rows:[
      ['STM32G0B1CET6','DigiKey India · observed 16 Dec 2026: 0 in stock; 52-week manufacturer lead time; Active lifecycle status.',
        'Reference BOM MPN only. Regional allocation is not established; do not substitute without compatibility approval. https://supplier.example/STM32G0B1CET6'],
    ]}], missingFields:[],
  });
  const body = strFromU8(unzipSync(buildDraftDocx({documentId:'HW-FEAS-TEST',title:'AIS140 feasibility',revision:'Rev 01',project:'TEST',stage:'G0_02'},draft,
    {companyName:'Synthetic TEST',techCenter:'Engineering',plantLocation:'TEST only',confidentialityNotice:'Internal',complianceFooter:'Unissued'}))['word/document.xml']);
  const headerAt = body.indexOf('Feasibility input');
  const gridAt = body.lastIndexOf('<w:tblGrid>', headerAt);
  const gridEnd = body.indexOf('</w:tblGrid>', gridAt);
  const widths = [...body.slice(gridAt, gridEnd).matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map(match => Number(match[1]));
  assert.equal(widths.length, 3);
  assert.ok(widths[0] < widths[1] && widths[1] < widths[2]);
  assert.match(body, /Regional allocation is not established/);
  assert.match(body, /Requirements baseline: Approved \/ frozen · Rev 1 · version 129 · locked-rev-1/);
  assert.match(body, /w:pgSz w:w="11906" w:h="16838"/);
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
  assert.equal(mappedLockedRequirementCount([{title:'Locked custom rows',rows:[
    ['custom_a6276922-cb61-43ef-b5a4-a35a6fabd75f · INT-0022 · GNSS function','Approved · Yes','Frozen Rev 1'],
  ]}], true),1);
  assert.equal(mappedLockedRequirementCount([{title:'Locked custom rows',rows:[
    ['custom_a6276922-cb61-43ef-b5a4-a35a6fabd75f · INT-0022 · GNSS function','Approved · Yes','Frozen Rev 1'],
  ]}], false),0);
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
  assert.match(body,/Requirements baseline: Approved \/ frozen · Rev 1 · version 58 · locked-sheet/);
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

