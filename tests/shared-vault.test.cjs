const {test}=require('node:test'),assert=require('node:assert/strict');
const {vaultProjectId,vaultRelatedRecords,attachmentRevisionOptions,vaultDisplayDocuments,parseVaultDraftSnapshot}=require('../src/lib/shared-vault.ts');
const {verifyControlledFileBytes}=require('../src/lib/controlled-file-integrity.ts');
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
  assert.deepEqual(attachmentRevisionOptions([{revision:'02'},{revision:'01'},{revision:'02'},{revision:'invalid'}]),['01','02','03']);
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
  assert.deepEqual(parsed.requirementBaseline,snapshot.requirementBaseline);
  assert.equal(parsed.documentBody,snapshot.documentBody);
  assert.equal(parseVaultDraftSnapshot({...snapshot,requirementBaseline:{...snapshot.requirementBaseline,scope:'Unknown'}}),undefined);
  const bomSnapshot={...snapshot,sourceRecordId:'bom-record-1',bomSource:{recordId:'bom-record-1',reference:'HLPL-P-01-EHW-BOM-01',revision:'02',lifecycle:'tentative'}};
  assert.deepEqual(parseVaultDraftSnapshot(bomSnapshot).bomSource,bomSnapshot.bomSource);
  assert.equal(parseVaultDraftSnapshot({...bomSnapshot,bomSource:{...bomSnapshot.bomSource,recordId:'another-record'}}),undefined);
});
test('Vault preview treats intake status notes as historical once the linked baseline is frozen',()=>{
  const source='Requirements Rev 1 v129 · Owner SAL · Shared TEST enquiry scope · provisional intake · controlled Amendment 3 source and applicability pending · Separate reviewed test criteria required · Confirm precise applicability and criteria with QA. · Release review pending';
  const snapshot={templateType:'HSI',templateVersion:'v1',sourceRecordId:null,projectRecordId:'project-1',releaseStatus:'Unissued',completionPercentage:6,missingFields:['mcuPartNumber'],
    sections:[{title:'Locked Customer Requirements',rows:[['AIS140-A3-TRAILER-ID','Synthetic TEST scope',source]]}],
    requirementBaseline:{sheetId:'sheet-1',sourceRecordId:'enquiry-1',projectRecordId:'project-1',revision:1,version:129,scope:'Client'}};
  const parsed=parseVaultDraftSnapshot(snapshot);
  assert.ok(parsed);
  assert.match(parsed.sections[0].rows[0][2],/applicability finalized in approved Rev 1 v129/);
  assert.match(parsed.sections[0].rows[0][2],/Applicability is frozen in approved Rev 1 v129; confirm test acceptance criteria with QA/);
  assert.match(parsed.sections[0].rows[0][2],/Test acceptance criteria remain a document-level follow-up/);
  assert.match(parsed.sections[0].rows[0][2],/document input open/i);
  assert.doesNotMatch(parsed.sections[0].rows[0][2],/provisional intake|applicability pending|confirm precise applicability|release review pending/i);
  assert.equal(snapshot.sections[0].rows[0][2],source,'the persisted source snapshot is not mutated');
  assert.deepEqual(parsed.missingFields,['mcuPartNumber'],'open document inputs remain visible');
});
test('saved frozen requirement values call technical reviews open follow-ups, not pending requirements',()=>{
  const snapshot={templateType:'ARCH',templateVersion:'v1',sourceRecordId:null,projectRecordId:'project-1',releaseStatus:'Unissued',completionPercentage:10,missingFields:[],
    sections:[{title:'Locked requirement design basis',rows:[
      ['INT-0022 · GNSS','GNSS output format and acceptance limits pending Firmware and QA review.','Locked Rev 1'],
      ['Document review','Not recorded — document technical review not submitted','Not recorded — document release sign-off not submitted'],
    ]}],
    requirementBaseline:{sheetId:'sheet-1',sourceRecordId:'enquiry-1',projectRecordId:'project-1',revision:1,version:129,scope:'Client'}};
  const parsed=parseVaultDraftSnapshot(snapshot);
  assert.match(parsed.sections[0].rows[0][1],/acceptance limits remain open for Firmware and QA technical review/i);
  assert.doesNotMatch(parsed.sections[0].rows[0][1],/pending/i);
  assert.equal(parsed.sections[0].rows[1][1],'Not recorded — document technical review not submitted');
  assert.equal(parsed.sections[0].rows[1][2],'Not recorded — document release sign-off not submitted');
});
