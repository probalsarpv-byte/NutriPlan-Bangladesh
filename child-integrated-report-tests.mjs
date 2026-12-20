import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildIntegratedChildReport} from './child-integrated-report.js';
import {CHILD_TARGET_DATA_VERSION} from './child-requirements-core.js';
const today='2026-12-20',privateChild='THE-PRIVATE-CHILD',privateVisit='THE-PRIVATE-VISIT',realName='SENSITIVE PATIENT NAME';
const current={id:privateVisit,childId:privateChild,name:realName,revision:3,assessmentDate:today,dateOfBirth:'2025-12-01',sex:'f',heightCm:74,weightKg:9,muacMm:130,position:'length',
 oedema:'no',context:{dangerSigns:'no',medicalComplication:'no',unsafeNote:realName},recall:{kind:'observed_previous_day_night',responses:{4:1,'7B':1}}};
const prior={...current,id:'other-private-visit',assessmentDate:'2026-11-05',weightKg:8.6,revision:1};
const health={referenceId:'who-2006',scores:{haz:{quality:'valid',displayZ:-1.29},waz:{quality:'implausible',displayZ:33}},referral:{level:'none-identified'}};
const rec={childId:privateChild,visitId:privateVisit,visitRevision:3,sequence:10,kind:'recall',data:{
 kind:'child-diet-observed',actualConfirmed:true,completeRecall:false,atypical:'no',breastfeeding:'yes',supplements:'unknown',
 entries:[{sourceType:'food',sourceId:'01_0012',occasion:'lunch',unit:'g',method:'measured',offered:12,consumed:0,leftover:12,preparation:'boiled',additions:'none',matchConfirmed:true}],
 context:{},ffq:{},adherence:[]}};
const saved={childId:privateChild,visitId:privateVisit,visitRevision:3,sequence:11,kind:'plan',data:{input:{reviewDate:today,followUpDate:'2026-12-25',
 goal:'review-food-variety',actions:['review-variety',realName]},careProfileRevision:2,sourceVersion:'2.0',referenceVersion:CHILD_TARGET_DATA_VERSION,
 offeredRows:[{day:1,date:today,occasion:'lunch',sourceId:'01_0012',grams:20,recordIdentifier:realName}]}};
const draft={childId:privateChild,visitId:privateVisit,visitRevision:3,
 chart:{status:'preview',stage:'12-23',days:[{day:1,date:today,rows:[{sourceType:'food',sourceId:'02_0015',label:realName,occasion:'lunch',grams:35}]}]}};
const args={today,assessment:current,assessments:[current,prior,{...prior,childId:'different-child',assessmentDate:'2026-11-19',weightKg:999}],assessmentResult:health,getAnthro:()=>health,referrals:[],
 currentFoodSourceVersion:'2.0',currentCareProfileRevision:2};
const make=x=>buildIntegratedChildReport({...args,...x});
test('projects exact current visit, earlier same-child observations, valid z and reported diet; no printable identifiers',()=>{
 const r=make({dietHistory:{records:[{...rec,sequence:3,visitRevision:2},{...rec,sequence:18,childId:'cross-child'},rec]},draft});
 const str=JSON.stringify(r);
 for(const v of [privateChild,privateVisit,'different-child','other-private-visit',realName,current.dateOfBirth])assert.ok(!str.includes(v),v);
 assert.equal(r.growth.weightKg,9);assert.equal(r.growth.scores.haz,-1.29);assert.equal(r.growth.scores.waz,null);
 assert.deepEqual(r.history.map(x=>x.weightKg),[8.6]);
 assert.ok(r.iycf.rows.length);assert.equal(r.recall.entries[0].consumed,0);assert.equal(r.heldDietCount,1);
 assert.equal(r.intervention.state,'automatic-unapproved');
});
test('same-revision saved plan wins; older/safety/source changed drafts are not current and omit serving quantities',()=>{
 const x={dietHistory:{records:[rec,saved]},draft};
 const current=make(x).intervention;assert.equal(current.state,'saved-current');assert.equal(current.rows[0].grams,20);
 assert.equal(make({...x,currentCareProfileRevision:3}).intervention.state,'saved-review-needed');
 const historical=make({...x,today:'2026-12-21'}).intervention;assert.equal(historical.state,'saved-historical');assert.deepEqual(historical.rows,[]);
 const unsafe=make({...x,hasOpenReferral:true}).intervention;assert.equal(unsafe.state,'saved-review-needed');assert.deepEqual(unsafe.rows,[]);
});
test('automatic chart must match child, visit, revision, exact latest saved stage and explicit known referral review',()=>{
 assert.equal(make({draft:{...draft,visitRevision:2}}).intervention,null);
 assert.equal(make({draft:{...draft,childId:'cross-child'}}).intervention,null);
 assert.equal(make({draft:{...draft,visitId:'old-visit'}}).intervention,null);
 assert.equal(make({draft,referrals:null}).intervention,null);
 assert.equal(make({draft,hasOpenReferral:true}).intervention,null);
 assert.equal(make({draft,assessmentResult:{...health,referral:{level:'urgent'}}}).intervention,null);
 assert.equal(make({draft,assessments:[current,{...current,id:'ambiguous-tie'}]}).intervention,null);
 assert.equal(make({draft:{...draft,chart:{...draft.chart,stage:'9-11'}}}).intervention,null);
 assert.equal(make({draft,demo:true}).intervention,null);
});
test('referral linked to a current or reassessment visit with only controlled status/dates and no facility or child IDs',()=>{
 const f={childId:privateChild,assessmentId:privateVisit,reassessmentId:null,referralDate:today,destination:'community-clinic',facilityCode:'99999099',
  followUpDate:'2026-12-23',status:'scheduled',urgency:'professional-assessment',professionalReview:'not-reviewed'};
 const r=make({referrals:[{...f,childId:'another',followUpDate:'2026-12-24'},f],draft});
 assert.equal(r.intervention,null);
 assert.equal(r.referrals.length,1);assert.equal(r.referrals[0].followUp,f.followUpDate);
 assert.ok(!JSON.stringify(r).includes(f.facilityCode));
});
