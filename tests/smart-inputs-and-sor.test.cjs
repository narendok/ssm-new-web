const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const {
  SMART_PARAMETER_SPECS,
  deriveDownstreamDocumentSpecs,
} = require('../src/lib/project-smart-inputs.ts');

const {
  STANDARD_SOR_TEMPLATES,
  parseSorText,
  sorNominalVoltageConflict,
} = require('../src/lib/sor-parser.ts');
const { parseSorText: parseExtractedSorText } = require('../src/lib/sor-extract.ts');
const { guidedConfigurationToDraft } = require('../src/lib/guided-requirement-bridge.ts');

test('SOR nominal voltage requires reconciliation before importing conflicting master values', () => {
  assert.equal(sorNominalVoltageConflict({system_voltage:'24 V'}), undefined);
  assert.equal(sorNominalVoltageConflict({system_voltage:'24000 mV','INT-0047':'24 V'}), undefined);
  assert.match(sorNominalVoltageConflict({system_voltage:'12 V','INT-0047':'24 V'}), /INT-0047.*SOR gives “12 V”.*selected requirement gives “24 V”/);
  assert.match(sorNominalVoltageConflict({system_voltage:'12–24 V','INT-0047':'24 V'}), /12–24 V/);
});

test('guided requirement bridge maps known values and preserves every additional answer for explicit review', () => {
  const draft = guidedConfigurationToDraft({
    vehicle: 'tractor',
    voltageSystem: '24v',
    targetCountries: ['india', 'germany'],
    dimMaterial: 'Aluminium',
    hasWifi: true,
    pins: [{ type: 'DI', label: 'Door', spec: '12V tolerant', purpose: 'Door status' }],
    customRequirements: [{ id: 'custom-1', text: 'Salt-fog connector validation', category: 'environment' }],
    emptyNote: '',
  });

  assert.equal(draft.parameterValues.system_voltage, '24v');
  assert.equal(draft.parameterValues.region, 'india, germany');
  assert.equal(draft.parameterSources.system_voltage.sourceType, 'wizard');
  assert.ok(draft.unassignedSuggestions.some(item => item.label.includes('dim Material') && item.value === 'Aluminium'));
  assert.ok(draft.unassignedSuggestions.some(item => item.label === 'Pin detail 1' && item.value.includes('Door status')));
  assert.ok(draft.unassignedSuggestions.some(item => item.label === 'Custom requirement 1' && item.value.includes('Salt-fog')));
  assert.ok(!draft.unassignedSuggestions.some(item => item.label.includes('empty Note')));
  assert.match(draft.rawSnippet, /wizardConfiguration/);
});

test('SMART_PARAMETER_SPECS covers critical automotive & electrical parameters with downstream docs', () => {
  const keys = Object.keys(SMART_PARAMETER_SPECS);
  assert.ok(keys.includes('system_voltage'), 'system_voltage spec must exist');
  assert.ok(keys.includes('operating_range'), 'operating_range spec must exist');
  assert.ok(keys.includes('sleep_current'), 'sleep_current spec must exist');
  assert.ok(keys.includes('cellular'), 'cellular spec must exist');
  assert.ok(keys.includes('can'), 'can spec must exist');
  assert.ok(keys.includes('ip'), 'ip rating spec must exist');
  assert.ok(keys.includes('temperature'), 'temperature spec must exist');
  assert.ok(keys.includes('battery'), 'battery spec must exist');

  // Verify system_voltage presets and downstream docs
  const vSpec = SMART_PARAMETER_SPECS['system_voltage'];
  assert.equal(vSpec.unit, 'V DC');
  assert.ok(vSpec.downstreamDocs.includes('PRS'));
  assert.ok(vSpec.downstreamDocs.includes('BOM'));
  assert.ok(vSpec.downstreamDocs.includes('DVPR'));
  assert.ok(vSpec.presets.some(p => p.value.includes('12V')));
  assert.ok(vSpec.presets.some(p => p.value.includes('24V')));

  // Verify operating_range
  const rangeSpec = SMART_PARAMETER_SPECS['operating_range'];
  assert.ok(rangeSpec.presets.some(p => p.value.includes('9V – 36V')));
  assert.ok(rangeSpec.downstreamDocs.includes('PRS'));

  // Verify IP rating
  const ipSpec = SMART_PARAMETER_SPECS['ip'];
  assert.ok(ipSpec.presets.some(p => p.value.includes('IP67')));
  assert.ok(ipSpec.downstreamDocs.includes('PRS'));
  assert.ok(ipSpec.downstreamDocs.includes('DVPR'));
});

test('deriveDownstreamDocumentSpecs generates PRS, SRS, BOM, DVPR and Quotation structures', () => {
  const inputs = {
    system_voltage: { finalValue: '12V DC (Passenger Vehicle / Light Commercial)' },
    operating_range: { finalValue: '9V – 36V DC' },
    sleep_current: { finalValue: '< 2 mA @ 12V' },
    cellular: { finalValue: '4G LTE Cat-1' },
    can: { finalValue: 'Dual CAN 2.0B J1939' },
    ip: { finalValue: 'IP67' },
    temperature: { finalValue: '-40°C to +85°C' },
    quantity: { finalValue: '50,000 units/year' },
    cost: { finalValue: 'Target BOM: ₹2,500' },
  };

  const docs = deriveDownstreamDocumentSpecs(inputs);
  assert.equal(docs.prs.systemVoltage, '12V DC (Passenger Vehicle / Light Commercial)');
  assert.equal(docs.prs.operatingRange, '9V – 36V DC');
  assert.equal(docs.prs.ipRating, 'IP67');
  assert.equal(docs.srs.cellular, '4G LTE Cat-1');
  assert.equal(docs.dvpr.ingressProtection, 'IP67');
  assert.equal(docs.dvpr.tempRange, '-40°C to +85°C');
  assert.equal(docs.quotation.targetVolume, '50,000 units/year');
});

test('STANDARD_SOR_TEMPLATES provides realistic OEM templates with pre-filled Opportunity and feasibility departments', () => {
  assert.ok(STANDARD_SOR_TEMPLATES.length >= 3, 'Must have at least 3 standard templates');

  const tata = STANDARD_SOR_TEMPLATES.find(t => t.id === 'sor-tata-ev-telematics');
  assert.ok(tata, 'Tata EV template must exist');
  assert.equal(tata.parsed.customerCode, 'TATA-EV');
  assert.equal(tata.parsed.projectTrack, 'turnkey');
  assert.equal(tata.parsed.targetVolume, '50,000 units / year');
  assert.equal(tata.parsed.feasibilityDepartments.length, 8, 'All 8 applicable engineering departments review before track selection');
  assert.ok(tata.parsed.parameterValues.system_voltage.includes('12V'));
  assert.ok(tata.parsed.parameterValues.ip.includes('IP67'));

  const readyMade = STANDARD_SOR_TEMPLATES.find(t => t.id === 'sor-ready-made-obd');
  assert.ok(readyMade, 'Ready-made commercial template must exist');
  assert.equal(readyMade.parsed.projectTrack, 'ready_made');
  // A customer preference for catalog hardware does not waive technical feasibility review.
  assert.equal(readyMade.parsed.feasibilityDepartments.length, 8);
  assert.ok(readyMade.parsed.feasibilityDepartments.includes('EHW'));
});

test('parseSorText extracts structured parameters from raw client text', () => {
  const rawText = `
    Client: Tata Motors Commercial
    Project: Next-Gen Electric Light Commercial Telematics
    System Voltage: 24V DC
    Operating Range: 18V - 36V
    Ingress Protection: IP67
    Cellular: 4G LTE Cat-1 with 2G fallback
    CAN: Dual CAN 2.0B J1939
    Volume: 35,000 units
    Temp: -40 to +85 C
  `;

  const parsed = parseSorText(rawText);
  assert.equal(parsed.customerName, 'Tata Motors Commercial');
  assert.ok(parsed.parameterValues.system_voltage.includes('24V'));
  assert.equal(parsed.parameterValues.operating_range, '18V - 36V');
  assert.ok(parsed.parameterValues.ip.includes('IP67'));
  assert.ok(parsed.parameterValues.cellular.includes('4G LTE Cat-1'));
  assert.ok(parsed.parameterValues.can.includes('Dual CAN'));
  assert.equal(parsed.parameterValues.temperature, '-40 to +85 C');
  assert.equal(parsed.targetVolume, '35,000 units');
  assert.equal(parsed.feasibilityDepartments.length, 8);
});

test('SOR OCR parser maps same-line table rows and scope headings for human review', () => {
  const ocr = `International Tractor Systems Limited\nFarm Controller for Orchard Tractors\n1. SCOPE\nTechnical inputs for a tractor controller.\n2. ARCHITECTURE\n4. GENERAL SPECIFICATION\nOperating Voltage 8 to 16V\nDark Current 0.3 mA\nAnalog Inputs (8)`;
  const parsed = parseExtractedSorText(ocr);
  assert.equal(parsed.customerName, 'International Tractor Systems Limited');
  assert.equal(parsed.scopeSummary, 'Technical inputs for a tractor controller.');
  assert.equal(parsed.parameterValues.operating_range, '8 to 16V');
  assert.equal(parsed.parameterValues.sleep_current, '0.3 mA');
  assert.equal(parsed.parameterValues.analog_inputs, '(8)');
  assert.equal(parsed.projectTitle, ''); // A title is never invented from an unlabelled heading.
});

test('SOR extraction leaves unknowns blank and never promotes mentioned requirements to certification', () => {
  const empty = parseSorText('Discuss an AIS-140 device with a Tata-compatible connector.');
  assert.deepEqual(empty.parameterValues, {});
  for (const key of ['customerCode', 'customerName', 'spocName', 'spocEmail', 'projectTitle', 'targetVolume', 'targetClosureDate']) assert.equal(empty[key], '');
  const source = 'Project: X\nOperating Range: 9V - 32V\nCertifications: AIS-140 required, not yet tested\nExternal Serial Ports: RS485\nVolume: 20 units for pilot';
  const parsed = parseSorText(source);
  assert.equal(parsed.parameterValues.operating_range, '9V - 32V');
  assert.equal(parsed.parameterValues.certifications, 'AIS-140 required, not yet tested');
  assert.equal(parsed.parameterValues.serial_ports, 'RS485');
  assert.equal(parsed.targetVolume, '20 units for pilot');
  assert.equal(parsed.rawSnippet, source);
  assert.equal(parsed.parameterValues.region, undefined);
  assert.equal(parsed.parameterValues.system_voltage, undefined);
});

test('document drafts never fabricate electrical, cost, quantity or compliance facts', () => {
  const docs = deriveDownstreamDocumentSpecs({});
  for (const section of Object.values(docs)) for (const [key, value] of Object.entries(section)) if (key !== 'title') assert.equal(value, '');
});

test('JSON and two-column CSV source exports preserve supplied values without importing approval flags', () => {
  const json = parseSorText(JSON.stringify({projectTitle:'Internal test',parameterValues:{system_voltage:'24 V',data_security:'Local storage only'},status:'Approved',finalValue:'Not an input'}));
  assert.equal(json.projectTitle,'Internal test');assert.equal(json.parameterValues.system_voltage,'24 V');
  assert.equal(json.parameterValues.data_security,'Local storage only');assert.equal(json.parameterValues.finalValue,undefined);
  const csv = parseSorText('"Project","Pilot"\n"System Voltage","12 V"\n"Volume","35,000 units for pilot"');
  assert.equal(csv.projectTitle,'Pilot');assert.equal(csv.parameterValues.system_voltage,'12 V');assert.equal(csv.targetVolume,'35,000 units for pilot');
});

test('SalesWorkspaceAndCustomerRegister and ProjectInputsWorkspace include Smart SOR and SmartParameterField', () => {
  const salesFile = fs.readFileSync(path.resolve(__dirname, '../src/components/SalesWorkspaceAndCustomerRegister.tsx'), 'utf8');
  assert.ok(salesFile.includes('SmartSorImporterModal'), 'SmartSorImporterModal must be integrated in Sales');
  assert.match(salesFile, /customers=\{customers\}[\s\S]*?onCreateCustomer=\{onCreateCustomer\}/, 'Shared Sales SOR import must use the same canonical customer directory and create action');
  assert.ok(salesFile.includes('Smart SOR Importer'), 'Smart SOR Importer button must exist in action bar');
  assert.ok(salesFile.includes('Smart SOR'), 'Smart SOR mini icon must be present on records');

  const inputsFile = fs.readFileSync(path.resolve(__dirname, '../src/components/ProjectInputsWorkspace.tsx'), 'utf8');
  assert.ok(inputsFile.includes('SmartParameterField'), 'SmartParameterField must be used in ProjectInputsWorkspace');
  assert.match(inputsFile, /customers=\{\(people\.data\?\.customerOptions \|\| \[\]\)\.map/,
    'Shared requirement import must use the authenticated canonical customer directory');
  assert.match(inputsFile, /requireCanonicalCustomer=\{sourceIsClientSalesRecord\}/,
    'Client Enquiry/Opportunity imports must require a canonical customer link');
  assert.match(inputsFile, /action: "update_record"[\s\S]*?expected_updated_at: currentRecord\.updated_at[\s\S]*?customerId: customer\.id[\s\S]*?customer_id: customer\.id/,
    'A selected customer must be saved on the shared source record with an optimistic concurrency check');
  assert.match(inputsFile, /Choose an active Customer from the shared master before importing requirements/,
    'Requirement suggestions must not be imported while the client source has no valid canonical customer');
  assert.match(inputsFile, /currentCustomerLink\.id !== customer\.id[\s\S]*?now linked to a different Customer/,
    'A concurrently changed source link must be detected instead of silently reassigned');

  const importerFile = fs.readFileSync(path.resolve(__dirname, '../src/components/SmartSorImporterModal.tsx'), 'utf8');
  assert.ok(importerFile.includes('Link canonical Customer'), 'Opportunity SOR imports must select a canonical Customer');
  assert.ok(importerFile.includes('Choose a Customer from the shared master'), 'Missing customer selection must block opportunity import');
  assert.ok(importerFile.includes('sourceCustomerName: parsed.customerName'), 'The original SOR customer wording must be preserved separately from the normalized master label');
  assert.ok(importerFile.includes('extractRecordSourceDocument'), 'SOR uploads must use the structured on-device text/OCR extractor');
  assert.ok(importerFile.includes('extraction.confidenceByLine'), 'OCR suggestions must retain line-level confidence for review');
  const extractorFile = fs.readFileSync(path.resolve(__dirname, '../src/lib/record-source-ocr.ts'), 'utf8');
  assert.ok(extractorFile.includes('page.getTextContent()'), 'Searchable PDFs should use their embedded text before OCR');
  assert.ok(extractorFile.includes('averageOcrConfidence'), 'OCR confidence must be reported to the reviewer');
  assert.ok(importerFile.includes('.pdf,.png,.jpg,.jpeg'), 'The SOR uploader must accept PDFs and common image scans');
  assert.ok(importerFile.includes(': parsed, sourceFile);'), 'The selected original must be passed through with reviewed SOR values');
  assert.ok(importerFile.includes('Local extraction complete'), 'The importer must show an explicit extraction result for review');
  assert.ok(!importerFile.includes('setParsed(previous => ({ ...previous, customerName: saved.name'), 'Creating a Customer master must not overwrite the original SOR customer wording');
  assert.ok(salesFile.includes('sourceCustomerName: parsedSor.sourceCustomerName'), 'Sales intake must carry the extracted Customer wording into the saved Opportunity');
  const portalFile = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');
  assert.ok(portalFile.includes('...(data.sourceCustomerName ? { sourceCustomerName: data.sourceCustomerName } : {})'), 'Browser-local Opportunity records must retain the original customer wording');
});

test('guided wizard sends its reviewed draft through the SSM importer bridge', () => {
  const wizardFile = fs.readFileSync(path.resolve(__dirname, '../public/auto-guided-requirement-wizard.html'), 'utf8');
  const importerFile = fs.readFileSync(path.resolve(__dirname, '../src/components/SmartSorImporterModal.tsx'), 'utf8');
  const routeFile = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');
  const inputsFile = fs.readFileSync(path.resolve(__dirname, '../src/components/ProjectInputsWorkspace.tsx'), 'utf8');
  assert.match(wizardFile, /<button type="button" onclick="window\.sendGuidedDraftToSsm\(\)" id="btn-send-guided-draft"/);
  assert.match(wizardFile, /window\.sendGuidedDraftToSsm = sendGuidedDraftToSsm/);
  assert.match(wizardFile, /<script defer src="https:\/\/www\.gstatic\.com\/antigravity\/web\/dev\/tailwindcss\.min\.js"><\/script>/,
    'The optional visual helper must not block first paint of the embedded wizard');
  assert.match(wizardFile, /type: 'SSM_GUIDED_REQUIREMENT_DRAFT'[\s\S]*?bridgeId,[\s\S]*?wizardConfiguration: wizardState/);
  assert.match(wizardFile, /type !== 'SSM_GUIDED_REQUIREMENT_DRAFT_RECEIVED'[\s\S]*?Draft received\. Review every value in SSM/);
  assert.match(importerFile, /event\.origin !== window\.location\.origin/);
  assert.match(importerFile, /message\?\.bridgeId !== bridgeId/);
  assert.match(importerFile, /type: "SSM_GUIDED_REQUIREMENT_DRAFT_RECEIVED"[\s\S]*?bridgeId/);
  assert.match(importerFile, /auto-guided-requirement-wizard\.html\?bridge=\$\{encodeURIComponent\(wizardBridgeId\)\}/);
  assert.match(importerFile, /message\?\.type !== "SSM_GUIDED_REQUIREMENT_DRAFT"/);
  assert.match(importerFile, /parameterValues,[\s\S]*?parameterSources/);
  assert.match(importerFile, /unmapped draft suggestions received\. Map or explicitly ignore each unmatched item/);
  assert.match(importerFile, /unassignedSuggestions: draft\.unassignedSuggestions/);
  assert.match(importerFile, /aria-label=\{`Ignore \$\{item\.label\}`\}/);
  assert.match(importerFile, /Boolean\(parsed\.unassignedSuggestions\?\.length\)/, 'Unmapped wizard suggestions cannot be applied silently');
  assert.match(routeFile, /onOpenSourceInputs: \(sourceId, mode = "guided"\) => \{\s*setAnalysisSourceId\(sourceId\);\s*setAnalysisEntryMode\(mode\);\s*setAnalysisProjectId\(undefined\);\s*setAnalysisInitialTab\("inputs"\);\s*setView\("analysis"\);/,
    'Sales pipeline must retain the requested guided or SOR mode and open the requirements tab');
  assert.match(inputsFile, /if \(wizardConfiguration\) \{\s*setOriginalWizardOpen\(false\);\s*setWizardConfiguration\(undefined\);\s*window\.requestAnimationFrame\(\(\) => feasibilityWorkflow\.current\?\.scrollIntoView/,
    'Applying a guided draft must return the user to the shared feasibility workflow');
  assert.match(inputsFile, /selected enquiry or opportunity is not available in the shared records yet/i,
    'A missing shared source must explain why the guided wizard did not open');
  assert.match(inputsFile, /Opening guided requirements…/,
    'The portal must show progress while the graphical wizard iframe loads');
});

test('Controlled SOR originals can be reprocessed into the linked Enquiry draft without auto-approval', () => {
  const vaultFile = fs.readFileSync(path.resolve(__dirname, '../src/components/SharedDocumentVault.tsx'), 'utf8');
  const analysisFile = fs.readFileSync(path.resolve(__dirname, '../src/components/SharedProjectAnalysis.tsx'), 'utf8');
  const inputsFile = fs.readFileSync(path.resolve(__dirname, '../src/components/ProjectInputsWorkspace.tsx'), 'utf8');
  const importerFile = fs.readFileSync(path.resolve(__dirname, '../src/components/SmartSorImporterModal.tsx'), 'utf8');
  const routeFile = fs.readFileSync(path.resolve(__dirname, '../src/routes/index.tsx'), 'utf8');
  assert.match(vaultFile, /getControlledDocumentDownload/);
  assert.match(vaultFile, /crypto\.subtle\.digest\("SHA-256"/);
  assert.match(vaultFile, /onOpenRequirements\(currentRecord\.id/);
  assert.match(analysisFile, /initialSorFile=\{initialSorFile\}/);
  assert.match(inputsFile, /initialFile=\{initialSorFile\}/);
  assert.match(importerFile, /extractRecordSourceDocument\(initialFile/);
  assert.match(inputsFile, /registerSourceDocument\(\{ data:/, 'A newly selected SOR for an existing sheet must be registered in the shared controlled-document vault');
  assert.match(inputsFile, /beginSourceFileUpload\(\{ data:/);
  assert.match(inputsFile, /completeSourceFileUpload\(\{ data: \{ fileId: upload\.file\.id \} \}\)/);
  assert.match(inputsFile, /recordId: sourceId/, 'The private original must remain linked to its canonical source record');
  assert.match(inputsFile, /sourceFile !== initialSorFile/, 'A source file opened from the shared Vault must not be duplicated');
  assert.match(inputsFile, /sourceFileUploadRun\.current/, 'A retry must reuse the same document registration request');
  assert.match(inputsFile, /Nothing was approved or locked/);
  assert.match(routeFile, /setPendingSorFile\(\{file,verifiedReference\}\)/, 'The verified Vault file and its exact source reference travel together into Requirements');
  assert.match(routeFile, /attachOriginal: async[\s\S]*?await finishSorFileUpload[\s\S]*?sorRun\.current = null;/, 'verify the controlled original within the resumable import before clearing the run');
  assert.match(importerFile, /catch \(e\) \{\s*setError\(e instanceof Error \? e\.message : "Import failed\. Your input is preserved; retry when available\."\);/,
    'a source-attachment failure stays in the review dialog with the selected SOR values and file available for retry');
});
test('Sales intake opens the wizard and locked requirements launch only same-baseline Vault drafts', async () => {
  const {hardwareDraftOptions,matchesLockedDraftLaunch,readRequirementsSource}=await import('../src/lib/hardware-requirement-trace.ts');
  const {lifecycleIntakeOptions,lifecycleIntakeTemplates}=await import('../src/lib/lifecycle-intake-drafts.ts');
  const id='caedca91-9f14-41b6-9dc2-f657e57fa035';
  assert.equal(readRequirementsSource(new URLSearchParams({requirementsSource:id})),id);
  assert.equal(readRequirementsSource(new URLSearchParams('requirementsSource=bad&requirementsSource='+id)),undefined);
  const launch={type:'HSI',projectId:'project-1',sheetId:'sheet-1',revision:1,version:51};
  const baseline={id:'sheet-1',project_record_id:'project-1',revision:1,version:51,status:'Approved'};
  assert.equal(matchesLockedDraftLaunch(launch,baseline),true);
  for(const change of [{version:52},{project_record_id:'project-2'},{status:'Draft'},{id:'sheet-2'}]){
    assert.equal(matchesLockedDraftLaunch(launch,{...baseline,...change}),false);
  }
  assert.deepEqual(hardwareDraftOptions.map(option=>option.type),['HSI','BRINGUP-MATRIX','STATION-WIRING','UNIT-EVIDENCE']);
  assert.deepEqual(lifecycleIntakeOptions.map(option=>option.type),['TECH-CRS','TECH-CLR','TECH-PRS','TECH-TRG','DVP-PLAN']);
  for (const option of lifecycleIntakeOptions) {
    assert.equal(lifecycleIntakeTemplates.get(option.type),option.label);
    assert.equal(matchesLockedDraftLaunch({...launch,type:option.type},baseline),true);
    assert.equal(matchesLockedDraftLaunch({...launch,type:option.type},{...baseline,version:52}),false);
  }
  const read = file => require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../src',file),'utf8');
  const sales=read('components/SalesWorkspaceAndCustomerRegister.tsx'), inputs=read('components/ProjectInputsWorkspace.tsx'), vault=read('components/SharedDocumentVault.tsx'), route=read('routes/index.tsx');
  assert.match(sales,/onOpenSourceInputs\(item.id,"guided"\)/);
  assert.match(sales,/onOpenSourceInputs\(item.id,"sor"\)/);
  assert.match(inputs,/Draft deliverables from locked requirements/);
  assert.match(inputs,/onOpenDraft\(\{type:option.type,projectId:sheet.project_record_id/);
  assert.match(inputs,/lifecycleIntakeOptions\.map/);
  assert.match(route,/initialDraftLaunch=\{vaultDraftLaunch\}/);
  assert.match(vault,/\[\.\.\.hardwareDraftOptions, \.\.\.lifecycleIntakeOptions\]\.find/);
  assert.match(vault,/setScope\("internal"\);\s*setProjectId\(project.id\);\s*setDraftTemplate\(option.type\)/);
});
