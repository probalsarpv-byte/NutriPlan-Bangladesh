import fs from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {previewChildProgramme,reviewChildProgramme,childRecipeReviewSignature} from './child-programme-adapter.js';
import {
 addChildProgrammeActuals,captureChildProgrammeArchive,confirmChildStock,mergeChildProgrammeCapture,
 openChildProgrammeLedger,prepareChildStock,readChildProgrammeDay,reportSavedChildProgrammeOperations,validateChildProgrammeArchive
} from './child-persistence-core.js';
const read=n=>JSON.parse(fs.readFileSync(new URL('./data/'+n,import.meta.url),'utf8'));
const state=read('fct-2013.json'),profiles=read('retention-factors.json');
const date='2026-12-20',date2='2026-12-21',capturedAt='2026-12-20T14:00:00.000Z';
const recipe={name:'Synthetic rice',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'as_is'}],yieldMode:'measured',yieldSource:'Synthetic fixture',cookedWeight:200};
const group={kind:'child-cohort',id:'test_cohort_private',label:'Do not retain cohort metadata',count:4,minAgeMonths:6,maxAgeMonths:8,sex:'F',breastfeeding:'yes',eligibility:'preventive_eligible',eligibilityRecordRef:'test_assessment_private'};
const review={date,recipeId:'r',recipeSignature:childRecipeReviewSignature(recipe),cohortId:group.id,userConfirmed:true,
 chokingChecked:true,texture:'mashed',allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true};
const plan={id:'child_test_ops',name:'Child synthetic',kind:'child-programme',schema:1,groups:[group],recipes:[{id:'r',recipe}],dates:[date,date2],
 meals:[date,date2].map(date=>({date,slot:'snack',dishes:[{recipeId:'r',allocations:[{cohortId:group.id,mode:'reviewed-grams',grams:50,review}],buffer:10}]}))};
const reviewPlan=(p=plan)=>reviewChildProgramme(state,profiles,p,previewChildProgramme(state,profiles,p),{confirmed:true});
const archive=p=>captureChildProgrammeArchive(reviewPlan(p),{confirmed:true,capturedAt});
const id=s=>`${s}0000000-0000-4000-8000-000000000000`;
const code='01_0012';
const actual=(date,measured,expectedRevision=0)=>({date,slot:'snack',recipeId:'r',expectedRevision,recordedDate:date,measured});
const run=(b,args,i,when=date)=>prepareChildStock(b,{date:when,entries:[{code,...args}],requestId:id(i)});

test('explicit capture rejects unreviewed or copied review, preserves zero/unknown and strips sensitive fields',()=>{
 assert.throws(()=>captureChildProgrammeArchive(reviewPlan()),/Explicitly/);
 assert.throws(()=>captureChildProgrammeArchive({...reviewPlan()},{confirmed:true}),/Review/);
 const b=archive(),d=readChildProgrammeDay(b,date);
 assert.equal(d.dishes[0].plannedServedG,200);
 assert.ok(Math.abs(d.dishes[0].plannedCookedG-220)<1e-7);
 assert.equal(d.dishes[0].measured.servedG,null);
 assert.equal(d.foods[0].closingKg,null);
 assert.equal(b.revision,0);
 assert.deepEqual(b.stock.transactions,[]);
 assert.doesNotMatch(JSON.stringify(b),/test_cohort_private|test_assessment_private|eligibility|birth|ageMonths|sex|breastfeeding/);
 assert.equal(mergeChildProgrammeCapture(b,archive()),b);
 const changed=structuredClone(plan);changed.meals[0].dishes[0].buffer=15;
 assert.throws(()=>mergeChildProgrammeCapture(b,archive(changed)),/already exists/);
});
test('actual audit trail preserves explicit zero, missing consumption, versions, and retry safety',()=>{
 const b=archive(),action=actual(date,{producedG:200,servedG:0,consumedG:null});
 const b1=addChildProgrammeActuals(b,action);
 assert.equal(b.actuals.length,0);
 assert.equal(b1.actuals[0].measured.servedG,0);
 assert.equal(b1.actuals[0].measured.consumedG,null);
 assert.equal(addChildProgrammeActuals(b1,action),b1);
 assert.throws(()=>addChildProgrammeActuals(b1,actual(date2,{producedG:200,servedG:100,consumedG:70})),/changed/);
 assert.throws(()=>addChildProgrammeActuals(b1,actual(date,{producedG:99,servedG:null,consumedG:100},1)),/Produced/);
 assert.throws(()=>addChildProgrammeActuals(b1,actual(date,{producedG:100,servedG:null,consumedG:null,childId:'test'},1)),/Unexpected/);
 assert.throws(()=>addChildProgrammeActuals(b1,{...actual(date,{producedG:100,servedG:80,consumedG:50},1),recipeId:'outside'}),/outside/);
 const b2=addChildProgrammeActuals(b1,actual(date,{producedG:200,servedG:100,consumedG:null},1));
 assert.equal(b2.actuals.length,2);
 assert.equal(readChildProgrammeDay(b2,date).dishes[0].measured.servedG,100);
 const report=reportSavedChildProgrammeOperations(b2,reviewPlan(),{from:date,to:date});
 assert.equal(report.grams.served.total,100);assert.equal(report.grams.consumed.total,null);
 assert.equal(b2.actuals[0].measured.servedG,0);
});
test('stock postings need review; unrecorded days and planned amounts never post stock',()=>{
 const b=archive();
 assert.throws(()=>run(b,{issue:.2},'a'),/opening stock/);
 assert.throws(()=>run(b,{opening:0,issue:.2},'a'),/resulting stock/);
 assert.throws(()=>run(b,{opening:200},'a','2026-12-22'),/captured child programme date/);
 assert.throws(()=>run(b,{opening:201,childId:'private'},'a'),/Only captured/);
 const p=run(b,{opening:0,purchase:.32,issue:.22,price:100},'a');
 assert.equal(b.stock.transactions.length,0);
 assert.throws(()=>confirmChildStock(b,p),/Explicitly/);
 const changed=structuredClone(p);changed.rows[0].previewClosing=1000;
 assert.throws(()=>confirmChildStock(b,changed,{confirmed:true}),/changed/);
 const b1=confirmChildStock(b,p,{confirmed:true});
 assert.equal(b1.stock.transactions.length,3);
 assert.ok(Math.abs(readChildProgrammeDay(b1,date).foods[0].closingKg-.1)<1e-12);
 assert.ok(Math.abs(readChildProgrammeDay(b1,date2).foods[0].openingKg-.1)<1e-12);
 assert.equal(confirmChildStock(b1,p,{confirmed:true}),b1);
 const altered={...p,entries:[{...p.entries[0],issue:.21}]};
 assert.throws(()=>confirmChildStock(b1,altered,{confirmed:true}),/different movement/);
 const b2=addChildProgrammeActuals(b1,actual(date,{producedG:120,servedG:100,consumedG:80},1));
 assert.equal(b2.stock,b1.stock);
 assert.equal(b2.revision,2);
 const p2=run(b1,{issue:.04},'b',date2);
 assert.throws(()=>confirmChildStock(b2,p2,{confirmed:true}),/changed/);
 const b3=confirmChildStock(b2,run(b2,{issue:.04},'c',date2),{confirmed:true});
 assert.ok(Math.abs(readChildProgrammeDay(b3,date2).foods[0].closingKg-.06)<1e-12);
});
test('archived schema rejects unexpected or unaudited data',()=>{
 const b=archive();
 assert.throws(()=>validateChildProgrammeArchive({...b,childId:'test'}),/Unexpected/);
 const changed=structuredClone(b);
 changed.stock.transactions.push({id:'unknown',date,code,name:'X',kind:'opening',kg:20,note:'Daily stock register',price:null});
 assert.throws(()=>validateChildProgrammeArchive(changed),/missing from audit/);
});
test('persistent cross-handle storage round trip and stale write race', {skip:!process.env.FAKE_INDEXEDDB_MODULE},async()=>{
 const {IDBFactory}=await import(process.env.FAKE_INDEXEDDB_MODULE),fake=new IDBFactory();
 const options={today:()=>date2,makeId:()=>id('a')};
 const a=await openChildProgrammeLedger(fake,options),b=await openChildProgrammeLedger(fake,options);
 assert.equal((await a.list()).length,0);
 await a.saveReviewed(reviewPlan(),{confirmed:true,capturedAt});
 assert.equal((await b.get(plan.id)).calendar.length,2);
 const p=await a.previewStock(plan.id,{date,entries:[{code,opening:1,issue:.1}]});
 await assert.rejects(()=>a.saveStock({...p},{confirmed:true}),/session/);
 const raced=await Promise.allSettled([
  a.saveStock(p,{confirmed:true}),
  b.saveActuals(plan.id,actual(date,{producedG:200,servedG:100,consumedG:null}))
 ]);
 assert.equal(raced.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(raced.filter(x=>x.status==='rejected'&&/changed/.test(x.reason.message)).length,1);
 const afterRace=await b.get(plan.id);assert.equal(afterRace.revision,1);
 a.close();b.close();
 const c=await openChildProgrammeLedger(fake,options);
 assert.deepEqual(await c.get(plan.id),afterRace);
 assert.deepEqual((await c.list())[0].dates,[date,date2]);
 await assert.rejects(()=>c.previewStock(plan.id,{date:'2026-12-22',entries:[{code,issue:.05}]}),/Future/);
 c.close();
});
