import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendCareProfile,buildChildCareFollowUps,childCareDuplicateWarnings,childCareVisitHistory,findChildCareProfiles,getCareComparisonPair,validateCareProfileFields,captureCareGrowth,validateCareGrowth,validateCareAnalyses} from './child-care-core.js';
const id='12345678-1234-4234-8234-123456789abc';
const child={id,sex:'f',dateOfBirth:'2024-02-06'};
const v1={id:'22345678-1234-4234-8234-123456789abc',childId:id,assessmentDate:'2025-01-01',revision:1,weightKg:9};
const v2={...v1,id:'32345678-1234-4234-8234-123456789abc',assessmentDate:'2025-05-02'};
test('profile preserves optional fields and previous values, with no guessed registration dates',()=>{
 const p=appendCareProfile(null,id,{displayName:'পরীক্ষা Example',status:'active'},'2025-01-03',0);
 assert.equal(p.registeredOn,null);assert.equal(p.profile.displayName,'পরীক্ষা Example');
 const changed=appendCareProfile(p,id,{...p.profile,status:'inactive'},'2025-04-02',1);
 assert.equal(changed.history[0].profile.status,'active');assert.equal(changed.profile.status,'inactive');
 assert.throws(()=>appendCareProfile(changed,id,{status:'transferred'},'2025-04-02',1),/changed/);
 assert.equal(appendCareProfile(null,id,{},'2025-01-03',0,{registered:true}).registeredOn,'2025-01-03');
});
test('no uncontrolled identifiers or allergens inferred from missing history',()=>{
 for(const x of [{displayName:'Name 123'},{displayName:'email@host.invalid'},{caregiverId:'01712345678'},
  {allergenStatus:'unknown',allergens:['milk']},{freeText:'unexpected'},{feedingHistory:'false conclusion'},{allergenStatus:'concern-reported'}])
  assert.throws(()=>validateCareProfileFields(x));
 assert.deepEqual(validateCareProfileFields({}).allergens,[]);
 assert.equal(validateCareProfileFields({}).allergenStatus,'unknown');
});
test('duplicate and visit-ID selectors never merge records',()=>{
 const same={...child,displayName:'Synthetic Example'};
 assert.deepEqual(childCareDuplicateWarnings([same],{name:'synthetic example',sex:'f',dateOfBirth:child.dateOfBirth}),[id]);
 assert.deepEqual(childCareDuplicateWarnings([same],{name:'synthetic example',sex:'f',dateOfBirth:null}),[id]);
 assert.deepEqual(childCareDuplicateWarnings([same],{name:'different spelling',sex:'f',dateOfBirth:child.dateOfBirth}),[id]);
 assert.equal(getCareComparisonPair([v1,v2],v1.id,v2.id).status,'selected');
 assert.equal(getCareComparisonPair([v1,v2,{...v1,id:'different'}],v1.id,v2.id).status,'ambiguous-dates');
});
test('history keeps prior measurement versions and directory filters full set before limiting',()=>{
 const data={children:[child],assessments:[{...v1,revision:2,weightKg:10},v2],assessmentRevisions:[v1]};
 assert.deepEqual(childCareVisitHistory(data,id).find(x=>x.visit.id===v1.id).revisions.map(x=>x.weightKg),[10,9]);
 assert.equal(findChildCareProfiles(data,{query:'1234'})[0].visitCount,2);
 assert.equal(findChildCareProfiles(data,{filter:()=>false}).length,0);
});
test('attendance alone does not mark reassessment or recovery',()=>{
 const r={childId:id,assessmentId:v1.id,referralDate:'2025-01-01',followUpDate:'2025-04-02',status:'attended',completionDate:'2025-02-09',urgency:'routine-review'};
 const state=x=>({referrals:[x],assessments:[v1,v2]});
 assert.equal(buildChildCareFollowUps(state(r),{asOf:'2025-04-03'})[0].status,'overdue');
 assert.equal(buildChildCareFollowUps(state({...r,reassessmentId:v2.id}),{asOf:'2025-04-03'})[0].status,'overdue');
 assert.equal(buildChildCareFollowUps(state({...r,reassessmentId:v2.id}),{asOf:'2025-05-03'}).length,0);
 assert.equal(buildChildCareFollowUps(state({...r,reassessmentId:v2.id}),{asOf:'2025-05-03',state:'all'})[0].status,'reassessed');
});
test('analysis snapshots do not turn invalid or non-identical WHO inputs into prior valid results',()=>{
 const growth=captureCareGrowth({referenceId:'who-2006',scores:{haz:{quality:'valid',indicator:'haz',z:-1},waz:{quality:'excluded',z:0}}});
 assert.deepEqual(validateCareGrowth(growth),growth);
 assert.equal(growth.scores.waz,null);
 const item={visitId:v1.id,visitRevision:1,savedOn:'2025-01-03',mode:'original',analysis:growth};
 assert.equal(validateCareAnalyses([item],[v1]).length,1);
 assert.throws(()=>validateCareAnalyses([item],[]),/linkage/);
 assert.throws(()=>validateCareAnalyses([item,item],[v1]),/Duplicate/);
});
