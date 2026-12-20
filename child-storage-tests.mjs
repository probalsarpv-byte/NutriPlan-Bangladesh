import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyChildRegistry, validateChildRegistry, validateChildRecord, validateChildAssessment,
        validateChildReferral, validateChildRecall, encodeChildBackup, decodeChildBackup, openChildStore} from './child-storage.js';
const uid=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0');
const child={id:uid(1),sex:'f',dateOfBirth:'2024-02-29'};
const assessment={id:uid(2),childId:child.id,assessmentDate:'2024-09-03',weightKg:6,heightCm:63,position:'length',muacMm:112,oedema:'no'};
const referral={id:uid(3),childId:child.id,assessmentId:assessment.id,referralDate:'2024-09-03',urgency:'urgent',reasons:['muac-below-115-mm']};
const s={...emptyChildRegistry(),children:[child],assessments:[assessment],referrals:[referral]};
test('private ID and exact Gregorian dates; no names or unknown keys',()=>{
 assert.deepEqual(validateChildRecord(child),child);
 assert.throws(()=>validateChildRecord({...child,name:'synthetic'}),/Unexpected/);
 assert.throws(()=>validateChildRecord({...child,id:'known-name'}),/Invalid local/);
 assert.throws(()=>validateChildRecord({...child,dateOfBirth:'2025-02-29'}),/Invalid date/);
 assert.throws(()=>validateChildRecord({...child,sex:'unknown'}),/Invalid growth/);
});
test('raw measurements, missingness, context and documented age are distinct',()=>{
 const a=validateChildAssessment(assessment,child);
 assert.equal(a.sex,'f');assert.equal(a.dateOfBirth,'2024-02-29');assert.equal(a.breastFeeding,'unknown');assert.equal(a.documentedAgeDays,null);
 assert.equal(a.weightKg,6);assert.equal(a.heightCm,63);assert.equal(a.muacMm,112);
 assert.throws(()=>validateChildAssessment({...assessment,weightKg:'6'},child),/weight/);
 assert.throws(()=>validateChildAssessment({...assessment,heightCm:null},child),/position/);
 assert.throws(()=>validateChildAssessment({...assessment,assessmentDate:'2024-01-02'},child),/after assessment/);
 assert.throws(()=>validateChildAssessment({...assessment,documentedAgeDays:40},child),/not both/);
 assert.throws(()=>validateChildAssessment({...assessment,context:{name:'no'}},child),/Unexpected/);
 let b=validateChildAssessment({...assessment,documentedAgeDays:0,documentedAgeSource:'estimated',oedema:null,context:{recentIllness:'no',handwashing:'unknown'}},{...child,dateOfBirth:null});
 assert.equal(b.documentedAgeDays,0);assert.equal(b.documentedAgeSource,'estimated');assert.equal(b.oedema,'unknown');assert.equal(b.context.recentIllness,'no');
 const unknown=validateChildAssessment(assessment,{...child,dateOfBirth:null});
 assert.equal(unknown.documentedAgeDays,null);assert.equal(unknown.dateOfBirth,null);
});
test('referral generation never counts as attendance, child-safe reassessment only',()=>{
 const r=validateChildReferral(referral,[assessment]);
 assert.equal(r.status,'pending');assert.equal(r.completionDate,null);assert.equal(r.professionalReview,'not-reviewed');
 assert.throws(()=>validateChildReferral({...referral,status:'attended'},[assessment]),/confirmation date/);
 assert.throws(()=>validateChildReferral({...referral,status:'attended',completionDate:'2024-09-04'},[assessment]),/destination/);
 assert.throws(()=>validateChildReferral({...referral,facilityCode:'123',destination:'not-confirmed'},[assessment]),/facility code/);
 assert.throws(()=>validateChildReferral({...referral,reasons:['contains private text']},[assessment]),/reason/);
 assert.throws(()=>validateChildReferral({...referral,completionDate:'2024-09-02'},[assessment]),/predates/);
 assert.throws(()=>validateChildReferral({...referral,reassessmentId:assessment.id},[assessment]),/reassessment/);
 const confirmed=validateChildReferral({...referral,status:'attended',completionDate:'2024-09-05',destination:'community-clinic'},[assessment]);
 assert.equal(confirmed.completionDate,'2024-09-05');
});
test('strict backup identity, affirmative export consent and deterministic round trip',()=>{
 assert.throws(()=>encodeChildBackup(s),/consent/);
 assert.throws(()=>decodeChildBackup('{}'),/not a child/);
 assert.throws(()=>decodeChildBackup(' '.repeat(8_000_001)),/oversized/);
 let a=validateChildRegistry(s);
 assert.deepEqual(decodeChildBackup(encodeChildBackup(a,{consent:true})),a);
 assert.throws(()=>validateChildRegistry({...s,children:[child,child]}),/Duplicate/);
 assert.throws(()=>validateChildRegistry({...s,children:[]}),/no child/);
 assert.throws(()=>validateChildRegistry({...s,version:2}),/Unsupported/);
});
test('import rejects missing, duplicate, orphan or identity-changing revision history',()=>{
 const current={...assessment,revision:2};
 assert.throws(()=>validateChildRegistry({...s,assessments:[current]}),/Incomplete/);
 const h={...assessment,revision:1};
 assert.doesNotThrow(()=>validateChildRegistry({...s,assessments:[current],assessmentRevisions:[h]}));
 assert.throws(()=>validateChildRegistry({...s,assessments:[current],assessmentRevisions:[h,h]}),/Incomplete/);
 assert.throws(()=>validateChildRegistry({...s,assessments:[current],assessmentRevisions:[{...h,assessmentDate:'2024-09-02'}]}),/identity/);
});
test('storage denial is explicit',async()=>{await assert.rejects(openChildStore({indexedDB:null}),/was not saved/);});

test('observed questionnaire codes persist, planned menus and covert text do not',()=>{
 const recall={kind:'observed_previous_day_night',responses:{'4':1,'6B':9,'6Bnum':7,'7L':null}};
 assert.deepEqual(validateChildRecall(recall),{kind:recall.kind,responses:{'4':1,'6B':9,'6Bnum':7}});
 assert.throws(()=>validateChildRecall({...recall,kind:'planned-menu'}),/observed/);
 assert.throws(()=>validateChildRecall({...recall,responses:{'4':7}}),/response/);
 assert.throws(()=>validateChildRecall({...recall,responses:{'6Bnum':-1}}),/response/);
 assert.throws(()=>validateChildRecall({...recall,responses:{'7L':'person name'}}),/response/);
 assert.throws(()=>validateChildRecall({...recall,responses:{'comments':'synthetic'}}),/Unexpected/);
});
