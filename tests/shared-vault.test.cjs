const {test}=require('node:test'),assert=require('node:assert/strict');
const {vaultProjectId,vaultRelatedRecords,attachmentRevisionOptions,vaultDisplayDocuments,parseVaultDraftSnapshot}=require('../src/lib/shared-vault.ts');
const {verifyControlledFileBytes}=require('../src/lib/controlled-file-integrity.ts');
const {savedDraftOriginals}=require('../src/lib/saved-draft-originals.ts');
const {readVaultDocumentId,setVaultDocumentParam}=require('../src/lib/shared-vault.ts');

test('Vault distinguishes a matching, changed, pending or unavailable saved baseline',()=>{
  const {savedDraftBaselineNotice}=require('../src/lib/shared-vault.ts');
  const saved={sheetId:'sheet-a',sourceRecordId:'source-a',projectRecordId:'project-a',scope:'Internal',revision:1,version:4};
  const exact={id:'sheet-a',source_record_id:'source-a',project_record_id:'project-a',scope:'Internal',revision:1,version:4,status:'Approved'};
  assert.equal(savedDraftBaselineNotice(saved,[exact,{...exact,revision:100,project_record_id:'different-project'}]),undefined);
  assert.match(savedDraftBaselineNotice(saved,[exact,{...exact,revision:2,version:8}]),/current approved baseline is Rev 2, version 8/);
  assert.match(savedDraftBaselineNotice(saved,[{...exact,source_record_id:'different-source'}]),/different requirements baseline/);
  assert.match(savedDraftBaselineNotice(saved,[{...exact,status:'Draft',revision:2,version:5}]),/Rev 2, version 5 are in review/);
  assert.match(savedDraftBaselineNotice(saved,[]),/could not be confirmed/);
  assert.deepEqual(saved,{sheetId:'sheet-a',sourceRecordId:'source-a',projectRecordId:'project-a',scope:'Internal',revision:1,version:4});
});

test('Vault links carry one canonical document ID and preserve other navigation state',()=>{
  const id='180c64dc-8e65-43c9-ad98-bb027296a942';
  const url=new URL('http://localhost:5181/?signedout=1');
  setVaultDocumentParam(url,id.toUpperCase());
  assert.equal(readVaultDocumentId(url.searchParams),id);
  assert.equal(url.searchParams.get('signedout'),'1');
  url.searchParams.append('vaultDocument',id);
  assert.equal(readVaultDocumentId(url.searchParams),undefined);
  setVaultDocumentParam(url);
  assert.equal(url.href,'http://localhost:5181/?signedout=1');
  assert.equal(readVaultDocumentId(new URLSearchParams({vaultDocument:'not-an-id'})),undefined);
});

test('saved hardware drafts expose only unambiguous verified original references',()=>{
  const id=n=>`20000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
  const digest='a'.repeat(64);
  const attached=(file,doc,sha=digest)=>` · File ${id(file)} · Document ${id(doc)} · Rev 02 · SHA-256 ${sha}`;
  const schematic=['Original · SCH-1','bench.sch · Verified original',`SCH-1 · approved${attached(1,20)}`];
  const snapshot={templateType:'BRINGUP-MATRIX',sections:[
    {title:'Engineering original file review',rows:[schematic,['Original · BOM-1','BLOCKED — Wrong revision',`BOM-1${attached(2,21)}`]]},
    {title:'Firmware and Jig Handoff',rows:[['firmwareOriginal','fixture.bin',`FW-1${attached(3,22)} · Verified original`]]},
    {title:'Verified reusable PCB evidence',rows:[['Reusable PCB · Controller','For reuse',`Asset ${id(30)} · File ${id(4)} · Rev 01 · SHA-256 ${digest}`]]},
    {title:'Test Parameters',rows:[
      ['INT-0047 · Supply','24 V',`Requirements Rev 1 v2 · Vault document ${id(23)} · File ${id(5)} · Rev 01 · SHA-256 ${digest} · SOR (System Voltage, L2) · sample.txt · Customer Requirements`],
      ['INT-0048 · Supply','12 V',`Requirements Rev 1 v2 · Vault document ${id(25)} · File ${id(7)} · Rev 01 · SHA-256 ${digest}0 · SOR (System Voltage, L3)`],
    ]},
    {title:'Unresolved requirement mappings',rows:[
      ['Service clearance · Project requirement custom-1','Locked project value: 12 mm',`Requirements Rev 1 v2 · Vault document ${id(26)} · File ${id(8)} · Rev 01 · SHA-256 ${digest} · SOR (Service clearance, L4) · Release review pending`],
    ]},
    {title:'Owner notes',rows:[['Note · Project requirement custom-2','Untrusted',`Requirements Rev 1 v2 · Vault document ${id(24)} · File ${id(6)} · Rev 01 · SHA-256 ${digest} · SOR (Note, L5)`]]},
  ]};
  assert.deepEqual(savedDraftOriginals(snapshot).map(({fileId})=>fileId),[id(1),id(3),id(4),id(5),id(8)]);
  snapshot.sections[0].rows.push(['Original · Conflict','same.sch · Verified original',`SCH-1${attached(1,20,'b'.repeat(64))}`]);
  assert.ok(!savedDraftOriginals(snapshot).some(original=>original.fileId===id(1)));
  assert.deepEqual(savedDraftOriginals({...snapshot,templateType:'QUO'}),[]);
});
test('Vault uses explicit canonical project links, never filenames or approval guesses',()=>{
  const projects=[{id:'p',reference:'HLPL-P-01',type:'Project',fields:{}}];
  const doc={id:'d',title:'HLPL-P-01 approved certificate.pdf',metadata:{},document_type:'Certificate',department_id:'qa',record_id:null};
  assert.equal(vaultProjectId(doc,projects),undefined);
  assert.equal(vaultDisplayDocuments([doc],projects)[0].lifecycle,'Draft');
  assert.equal(vaultProjectId({...doc,metadata:{projectId:'p'}},projects),'p');
  assert.equal(vaultProjectId({...doc,metadata:{projectId:'missing'}},projects),undefined);
  const source={id:'r',reference:'REC-01',title:'Source record',type:'Drawing',status:'Draft',fields:{project_id:'p',projectCode:'HLPL-P-01'}};
  assert.equal(vaultProjectId({...doc,record_id:'r'},[...projects,source]),'p');
  assert.equal(vaultProjectId({...doc,record_id:'r',metadata:{projectId:'another'}},[...projects,{...projects[0],id:'another',reference:'HLPL-P-02'},source]),undefined);
  assert.equal(vaultProjectId({...doc,record_id:'r'},[...projects,{...source,fields:{project_id:'p',projectCode:'HLPL-P-02'}}]),undefined);
  const task={id:'t',reference:'TASK-01',title:'Task',type:'Task',status:'Open',fields:{project_id:'p'}};
  const unrelated={id:'u',reference:'REC-02',title:'Unlinked record',type:'Drawing',status:'Draft',fields:{project_id:'elsewhere'}};
  assert.deepEqual(vaultRelatedRecords([...projects,source,task,unrelated],'p').map(record=>record.id),['r']);
  assert.deepEqual(vaultRelatedRecords([...projects,source],'missing'),[]);
  const other = {...projects[0],id:'another',reference:'HLPL-P-02'};
  const coordinationOnly = {...source,id:'linked',fields:{}};
  const records = [...projects,other,source,coordinationOnly];
  assert.deepEqual(vaultRelatedRecords(records,'p',new Map([['r',['HLPL-P-01']],['linked',['p']]])).map(record=>record.id),['r','linked']);
  assert.deepEqual(vaultRelatedRecords(records,'p',new Map([['r',['another']],['linked',['p','another']]])),[]);
  assert.deepEqual(attachmentRevisionOptions([{revision:'02'},{revision:'01'},{revision:'02'},{revision:'invalid'}]),['01','02','03']);
});
test('Unit Evidence independently links the verified run original and waveform at the cited test run revision', async () => {
  const { reviewUnitTestOriginals, mergeHardwareRetestHistory } = await import('../src/lib/hardware-retest-evidence.ts');
  const run = {id:'run-01',reference:'RUN-01',fields:{revision:'02'}};
  const original = {recordId:run.id, documentId:'20000000-0000-4000-8000-000000000020',fileId:'20000000-0000-4000-8000-000000000001',revision:'02',name:'run.log',documentType:'Unit test evidence',checksum:'a'.repeat(64),verified:true};
  const waveform = {...original, documentId:'20000000-0000-4000-8000-000000000030',fileId:'20000000-0000-4000-8000-000000000002',name:'scope.csv',documentType:'Unit test waveform',checksum:'b'.repeat(64)};
  const review = files => reviewUnitTestOriginals([run],files);
  const saved = files => savedDraftOriginals({templateType:'UNIT-EVIDENCE',sections:[review(files)]});
  assert.equal(saved([original])[0].fileId, original.fileId);
  assert.deepEqual(review([original]).missingFields, ['Unit evidence original · Waveform · RUN-01']);
  assert.deepEqual(review([waveform,original]).missingFields, []);
  assert.deepEqual(saved([waveform,original]).map(file=>file.fileId), [original.fileId,waveform.fileId]);
  assert.deepEqual(saved([waveform,original]).map(file=>file.fileName), ['run.log','scope.csv']);
  assert.match(saved([waveform])[0].label,/Waveform/);
  const executionSource = `RUN-01 · Rev 02 · FW-01 · File ${original.fileId} · Document ${original.documentId} · Rev 02 · SHA-256 ${original.checksum}`;
  const executionOriginals = value => savedDraftOriginals({templateType:'UNIT-EVIDENCE',
    sections:[{title:'Reviewed unit execution setup',rows:[['RUN-01 · Firmware used',value,executionSource]]}]});
  assert.equal(executionOriginals(`FW-01 · SHA-256 ${original.checksum}`)[0].fileId,original.fileId);
  assert.deepEqual(executionOriginals('BLOCKED — confirm firmware'),[]);
  assert.deepEqual(executionOriginals(`FW-01 · SHA-256 ${waveform.checksum}`),[]);
  const draft = { sections:[{title:'Unit test record',rows:[['waveformEvidence','TBD','']]}], missingFields:['waveformEvidence'], completionPercentage:0 };
  const history = { title:'Run history', rows:[['First pass','PASS','approved']], missingFields:[], verifiedFields:new Map() };
  const merged = mergeHardwareRetestHistory(draft,history,review([waveform,original]));
  assert.match(merged.sections[0].rows[0][1],/scope\.csv · Verified original/);
  assert.match(merged.sections[0].rows[0][2],/RUN-01 · Rev 02/);
  assert.deepEqual(merged.missingFields,[]);
  assert.deepEqual(mergeHardwareRetestHistory(draft,history,review([original])).missingFields,['waveformEvidence']);
  for (const files of [
    [{...waveform,revision:'01'}],
    [{...waveform,verified:false}],
    [{...waveform,recordId:'other-run'}],
    [waveform,{...waveform,fileId:'20000000-0000-4000-8000-000000000003'}],
  ]) {
    assert.match(review([original,...files]).rows[1][1], /^BLOCKED.*waveform/);
    assert.deepEqual(saved([original,...files]).map(file=>file.fileId), [original.fileId]);
  }
  for (const files of [[{...original,revision:'01'}], [{...original,verified:false}], [{...original,recordId:'different-run'}], [original,{...original,fileId:'20000000-0000-4000-8000-000000000009'}]]) {
    assert.match(review(files).rows[0][1], /^BLOCKED/);
    assert.match(review(files).rows[0][2], /Owner EMF \/ QA/);
    assert.deepEqual(saved(files), []);
  }
});
test('Private upload completion rejects altered content even with equal byte length',async()=>{
  const bytes=new TextEncoder().encode('test').buffer;
  const checksum=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');
  await verifyControlledFileBytes(bytes,{size_bytes:4,checksum});
  await assert.rejects(verifyControlledFileBytes(new TextEncoder().encode('fake').buffer,{size_bytes:4,checksum}),/content does not match/);
  await assert.rejects(verifyControlledFileBytes(bytes,{size_bytes:3,checksum}),/byte length/);
});
test('shared Vault auto-draft retains the exact locked requirements revision and edited body',()=>{
  const snapshot={templateType:'EHW-PRS',templateVersion:'v1',catalogueFamilyId:'D08',sourceRecordId:'project-1',projectRecordId:'project-1',sourceReference:'enquiry-1',projectReference:'HLPL-P-01',releaseStatus:'Unissued',completionPercentage:20,missingFields:['schematicReference'],sections:[{title:'Locked Customer Requirements · Rev 2',rows:[['System voltage','12 V','Sheet sheet-1 · Rev 2 · locked']]}],requirementBaseline:{sheetId:'sheet-1',sourceRecordId:'enquiry-1',projectRecordId:'project-1',revision:2,version:5,scope:'Client'},documentBody:'Draft content from approved requirements'};
  const parsed=parseVaultDraftSnapshot(snapshot);
  const {catalogueFamilyId: _family, ...legacySnapshot}=snapshot;
  assert.deepEqual(parseVaultDraftSnapshot(legacySnapshot), {...parsed,catalogueFamilyId:null});
  assert.equal(parseVaultDraftSnapshot({...snapshot,catalogueFamilyId:42}),undefined);
  assert.deepEqual(parsed.requirementBaseline,snapshot.requirementBaseline);
  assert.equal(parsed.documentBody,snapshot.documentBody);
  assert.equal(parseVaultDraftSnapshot({...snapshot,requirementBaseline:{...snapshot.requirementBaseline,scope:'Unknown'}}),undefined);
  const bomSnapshot={...snapshot,sourceRecordId:'bom-record-1',bomSource:{recordId:'bom-record-1',reference:'HLPL-P-01-EHW-BOM-01',revision:'02',lifecycle:'tentative'}};
  assert.deepEqual(parseVaultDraftSnapshot(bomSnapshot).bomSource,bomSnapshot.bomSource);
  assert.equal(parseVaultDraftSnapshot({...bomSnapshot,bomSource:{...bomSnapshot.bomSource,recordId:'another-record'}}),undefined);
});
