import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CARE_TRANSFER_FORMAT,decodeCareTransfer,encodeCareTransfer,validateCareTransfer} from './child-care-backup.js';
import {appendCareProfile} from './child-care-core.js';
import {emptyChildRegistry,validateChildAssessment} from './child-storage.js';

const today='2026-12-20',child={id:'12345678-1234-4234-8234-123456789abc',sex:'f',dateOfBirth:'2024-02-06'};
const draft=validateChildAssessment({id:'22345678-1234-4234-8234-123456789abc',childId:child.id,assessmentDate:'2026-10-10'},child);
const fixture={format:CARE_TRANSFER_FORMAT,exportedOn:today,registry:{...emptyChildRegistry(),revision:1,children:[child]},
 metadata:[{childId:child.id,profile:appendCareProfile(null,child.id,{displayName:'Synthetic Child'},today,0),
   draft:{childId:child.id,id:draft.id,savedOn:today,revision:1,stage:2,row:draft},analyses:[]}],maternal:null};
test('explicitly authorized transfer round-trips local profile and draft without changing the legacy format',()=>{
 assert.throws(()=>encodeCareTransfer(fixture,{today}),/Confirm/);
 const encoded=encodeCareTransfer(fixture,{today,consent:true});
 assert.deepEqual(decodeCareTransfer(encoded,{today}),fixture);
 assert.throws(()=>decodeCareTransfer(JSON.stringify(fixture.registry),{today}),/Unrecognized/);
});
test('rejects unknown fields, orphan links, duplicate metadata and dates beyond clock',()=>{
 for(const bad of [
  {...fixture,other:'unapproved'},
  {...fixture,exportedOn:'2026-12-21'},
  {...fixture,registry:{...fixture.registry,children:[]}},
  {...fixture,metadata:[...fixture.metadata,...fixture.metadata]},
  {...fixture,metadata:fixture.metadata.map(m=>({...m,draft:{...m.draft,id:'32345678-1234-4234-8234-123456789abc'}}))}
 ])assert.throws(()=>validateCareTransfer(bad,{today}));
});
