import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeIycfCohort} from './child-iycf-cohort.js';
import {IYCF_QUESTIONS} from './child-iycf-core.js';
const no=Object.fromEntries(IYCF_QUESTIONS.filter(q=>q.kind==='answer'&&!q.showIf).map(q=>[q.key,2]));
const food=x=>({kind:'observed_previous_day_night',responses:{...no,...x}});
const diverse=food({'4':1,'7B':1,'7N':1,'7L':1,'7G':1,'8':2});
const scarce=food({'7N':1,'8':1});
const row=(id,childId,day,recall=null,ageDays=230,fields={})=>({id,childId,assessmentDate:'2025-01-'+day,ageDays,recall,...fields});
const aggregate=(assessments,fields={})=>summarizeIycfCohort({assessments,from:'2025-01-01',asOf:'2025-01-31',getAge:x=>({ageDays:x.ageDays,reliable:x.ageDays!==null}),...fields});
test('Uses latest valid actual recall once per child; official-style includes missing latest visit',()=>{
 const r=aggregate([row('x','a','01',scarce),row('y','a','07',diverse),row('z','a','10'),row('q','b','05',scarce)]);
 const i=r.indicators.MDD;
 assert.equal(r.uniqueChildrenAssessed,2);
 assert.equal(r.encounters,4);
 assert.deepEqual([i.local.denominator,i.local.criterionPresent,i.local.percent],[2,1,50]);
 assert.deepEqual([i.officialStyle.denominator,i.officialStyle.numerator,i.officialStyle.missingOrInvalidRecall],[2,0,1]);
 assert.equal(r.representativeEstimate,false);
});
test('No plan or invalid answers counted as actual; incomplete actual remains missing per indicator',()=>{
 const planned={kind:'planned_menu',responses:diverse.responses};
 const i=aggregate([row('p','a','02',planned),row('i','b','02',food({'7F':42})),row('m','c','02',{kind:'observed_previous_day_night',responses:{'4':9}})]).indicators.MDD;
 assert.deepEqual([i.local.denominator,i.local.missingActualRecall,i.local.insufficientRecall],[0,2,1]);
 assert.equal(i.local.percent,null);
 assert.deepEqual([i.officialStyle.denominator,i.officialStyle.missingOrInvalidRecall,i.officialStyle.numerator],[3,2,0]);
});
test('MMFF known applicability independent from survey unknown breastfeeding recode',()=>{
 const none=row('x','a','01',food({'4':9,'6B':1,'6Bnum':2,'8':1})), bf=row('y','b','01',diverse), nb=row('z','c','01',food({'4':2,'6B':1,'6Bnum':2,'8':1}));
 const i=aggregate([none,bf,nb]).indicators.MMFF;
 assert.equal(i.childrenAgeEligible,3);
 assert.deepEqual([i.local.denominator,i.local.unknownBreastfeedingEligibility,i.local.notApplicableBreastfed],[1,1,1]);
 assert.deepEqual([i.officialStyle.denominator,i.officialStyle.numerator,i.officialStyle.unknownBreastfeedingRecoded],[2,2,1]);
});
test('Same-day tie at newest encounter/recall does not choose an arbitrary score or fall back to older visit',()=>{
 const i=aggregate([row('x','a','01',diverse),row('y','a','02',scarce),row('z','a','02',diverse)]).indicators.MDD;
 assert.deepEqual([i.local.denominator,i.local.ambiguousLatestRecall,i.officialStyle.denominator,i.officialStyle.ambiguousLatestEncounter],[0,1,0,1]);
});
test('Unique child may enter each eligible indicator once depending on age at encounter, not age now',()=>{
 const values=[row('a','x','01',food({'4':1}),182),row('b','x','02',diverse,183),row('c','y','02',diverse,274),row('d','z','02',diverse,730)];
 const r=aggregate(values);
 assert.equal(r.indicators.EBF.local.criterionPresent,1);
 assert.equal(r.indicators.ISSSF.local.denominator,1);
 assert.equal(r.indicators.MDD.local.denominator,2);
 assert.equal(r.indicators.MDD.outsideAgeBand,1);
});
test('Scope and reporting dates validated; test/demo records excluded; no fabricated percent or IDs',()=>{
 const list=[row('a','x','01',diverse,230,{synthetic:true}),row('b','x','02',diverse,230,{deleted:true}),row('c','y','02',diverse),row('d','x','03',diverse,null),row('e','x','04',diverse),row('f','x','32',diverse)];
 const r=aggregate(list,{childIds:['x','x','z'],asOf:'2025-01-03'});
 assert.equal(r.selectedChildren,2);
 assert.equal(r.excludedDemoOrDeleted,2);
 assert.equal(r.invalidRecords,1);
 assert.equal(r.uniqueChildrenAssessed,1);
 assert.equal(r.indicators.MDD.excludedUnknownAge,1);
 assert.equal(r.indicators.MDD.officialStyle.percent,null);
 assert.ok(!JSON.stringify(r).includes('childId'));
 assert.throws(()=>aggregate(list,{asOf:'2025-02-30'}),/window/);
});
test('Duplicate encounters need resolution; documented age accepted only if explicitly documented',()=>{
 const r=row('x','x','01',diverse);
 assert.throws(()=>aggregate([r,r]),/Duplicate/);
 const a=aggregate([row('y','x','01',diverse,230,{documentedAgeSource:'estimated'}),row('z','y','01',diverse,230,{documentedAgeSource:'documented'})],
   {getAge:x=>({ageDays:x.ageDays,status:'documented-days-only'})});
 assert.equal(a.indicators.MDD.local.denominator,1);
 assert.equal(a.indicators.MDD.excludedUnknownAge,1);
});
