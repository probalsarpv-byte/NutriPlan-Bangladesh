import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateIycf, summarizePlannedDiversity, IYCF_QUESTIONS, IYCF_RULES} from './child-iycf-core.js';
import {childFeedingGuidance, CHILD_FEEDING_REFERENCES} from './child-feeding-core.js';
const recall=(responses)=>({kind:'observed_previous_day_night',responses});
const negatives=Object.fromEntries(IYCF_QUESTIONS.filter(q=>q.kind==='answer'&&!q.showIf).map(q=>[q.key,2]));
const observe=(ageDays, fields)=>calculateIycf({ageDays,recall:recall({...negatives,...fields})});
const get=(age,fields,id)=>observe(age,fields).ratings[id];
test('WHO survey age boundaries exactly match Part 2 and Annex 7',()=>{
 for(const day of [0,182]) assert.equal(get(day,{'4':1},'EBF').surveyEligible,true);
 assert.equal(get(183,{},'EBF').surveyEligible,false);
 for(const day of [183,273]) assert.equal(get(day,{'7B':1},'ISSSF').observed,true);
 assert.equal(get(274,{},'ISSSF').surveyEligible,false);
 assert.equal(get(729,{},'MDD').surveyEligible,true);
 assert.equal(get(730,{},'MDD').surveyEligible,false);
 assert.equal(get(364,{},'CBF').surveyEligible,false);
 assert.equal(get(365,{'4':1},'CBF').observed,true);
 assert.equal(get(-1,{'4':1},'EBF').status,'age_unknown');
});
test('EBF requires explicit negatives for all non-breastmilk food and liquid questions',()=>{
 assert.equal(get(100,{'4':1},'EBF').observed,true);
 assert.equal(get(100,{'4':1,'6A':1},'EBF').observed,false);
 const m=get(100,{'4':1,'6A':9},'EBF');
 assert.deepEqual([m.observed,m.surveyEligible,m.surveyNumerator],[null,true,false]);
 assert.equal(get(100,{'4':1,'6B':1},'MixMF').observed,true);
});
test('Five of eight MDD groups; repeated foods in same group count once',()=>{
 const four={'4':1,'7B':1,'7D':1,'7N':1,'7A':1,'7O':1,'6D':1};
 assert.equal(get(200,four,'MDD').observed,false);
 assert.equal(get(200,{...four,'7L':1},'MDD').observed,true);
 const o=observe(200,{...four,'7L':1});
 assert.equal(Object.values(o.foodGroupsObserved).filter(Boolean).length,5);
 assert.equal(get(200,{...four,'7L':9},'MDD').observed,null);
});
test('Breastfed meal frequency changes on day 274; liquids never replace qualifying solid occasions',()=>{
 const onlyTwo={'4':1,'8':2,'6B':1,'6Bnum':3};
 assert.equal(get(273,onlyTwo,'MMF').observed,true);
 assert.equal(get(274,onlyTwo,'MMF').observed,false);
 assert.equal(get(274,{...onlyTwo,'8':3},'MMF').observed,true);
 assert.equal(get(274,{...onlyTwo,'8':9},'MMF').surveyNumerator,false);
});
test('Nonbreastfed MMF requires at least 1 solid occasion; yogurt never double-counted',()=>{
 assert.equal(get(300,{'8':0,'6B':1,'6Bnum':4},'MMF').observed,false);
 assert.equal(get(300,{'8':1,'6B':1,'6Bnum':3},'MMF').observed,true);
 const yogurt={'8':2,'7A':1,'7Anum':2,'6B':1,'6Bnum':1};
 assert.equal(get(300,yogurt,'MMF').observed,false);
 assert.equal(get(300,yogurt,'MMFF').observed,true);
});
test('MAD adds nonbreastfed milk test while retaining dairy in five-group score',()=>{
 const foods={'7O':1,'7B':1,'7G':1,'7N':1,'7L':1,'8':4,'6C':1,'6Cnum':1};
 assert.equal(get(200,foods,'MDD').observed,true);
 assert.equal(get(200,foods,'MMF').observed,true);
 assert.equal(get(200,foods,'MAD').observed,false);
 assert.equal(get(200,{...foods,'7A':1,'7Anum':1},'MAD').observed,true);
 assert.equal(get(200,{...foods,'4':1},'MAD').observed,true);
 assert.equal(get(200,{...foods,'4':1},'MMFF').surveyEligible,false);
});
test('Known absence, unknown recall, missing survey denominators and alternative patterns stay distinct',()=>{
 const m=get(300,{'4':9,'8':2,'6B':1,'6Bnum':2},'MMF');
 assert.deepEqual([m.observed,m.surveyEligible,m.surveyNumerator],[null,true,true]);
 const a=get(300,{'8':1,'6B':1,'6Bnum':9},'MMF');
 assert.deepEqual([a.observed,a.surveyNumerator],[null,false]);
 const mdd=calculateIycf({ageDays:300,recall:{kind:'planned_menu',responses:{...negatives,'7L':1}}});
 assert.deepEqual([mdd.ratings.MDD.status,mdd.ratings.MDD.surveyEligible,mdd.ratings.MDD.surveyNumerator],['insufficient_recall',true,false]);
 assert.equal(summarizePlannedDiversity(['breastMilk','eggs','eggs']).count,1);
});
test('Sentinel adverse indicators and foods map exactly, with skipped follow-ups',()=>{
 assert.equal(get(300,{'7J':1},'EFF').observed,true);
 assert.equal(get(300,{},'SWB').observed,false);
 assert.equal(get(300,{'6F':1},'SWB').observed,true); // includes all juice
 assert.equal(get(300,{'6C':1,'6Cswt':9},'SWB').observed,null);
 assert.equal(get(300,{'6C':1,'6Cswt':1},'SWB').observed,true);
 assert.equal(get(300,{'7Q':1},'UFC').observed,true);
 assert.equal(get(300,{'4':2,'6C':1,'6Cnum':0,'8':2},'MMF').observed,null);
 assert.equal(get(300,{'7C':9},'ZVF').observed,null);
 assert.equal(get(300,{'7C':9,'7E':1},'ZVF').observed,false);
 assert.equal(get(300,{},'ZVF').observed,true);
});
test('Feeding stages use calendar age and never indicate an automatic meal or substitute milk prescription',()=>{
 for(const [month,id,kcal] of [[0,'0-5',null],[5,'0-5',null],[6,'6-8',200],[8,'6-8',200],[9,'9-11',300],[11,'9-11',300],[12,'12-23',550],[23,'12-23',550],[24,null,null]]){
  const x=childFeedingGuidance({completedMonths:month,breastfeeding:'breastfed',referralStatus:'clear'});
  assert.equal(x.stage,id);assert.equal(x.referenceEstimate?.kcalPerDay??null,kcal);
  assert.equal(x.milkPrescription,null);assert.equal(x.automaticPlanAllowed,false);
 }
});
test('Preventive recipe candidates need cleared referral and known feeding; numeric energy is only for breastfed',()=>{
 for(const b of [null,'not_breastfed','breastfed']) for(const gate of [null,'urgent','clear']){
   const x=childFeedingGuidance({completedMonths:10,breastfeeding:b,referralStatus:gate});
   assert.equal(x.canReviewRecipeCandidates,(gate==='clear'&&b!==null));
   assert.equal(x.referenceEstimate?.breastMilkIncluded??null,gate==='clear'&&b==='breastfed'?false:null);
 }
});
test('Each returned rule has a provenance identity and bilingual guidance has a valid source',()=>{
 const codes=new Set(IYCF_QUESTIONS.map(x=>x.key)); assert.equal(codes.size,IYCF_QUESTIONS.length);
 const sources=new Set(Object.values(CHILD_FEEDING_REFERENCES).map(x=>x.id));
 for(const g of childFeedingGuidance({completedMonths:9}).guidance) {
   assert.equal(sources.has(g.ref),true);assert.ok(g.text.bn&&g.text.en);
 }
 for(const rule of Object.values(IYCF_RULES)) assert.ok(rule.url&&rule.section&&rule.reviewStatus);
});
