import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {NATIONAL_CONTEXT,summarizeChildOutcomes} from './child-monitoring-core.js';
import {CHILD_REQUIREMENT_MANIFEST,CHILD_REQUIREMENT_LABELS,childRequirements} from './child-requirements-core.js';
import {comparisonIssue,DIRECT_TAGS} from './compatibility-core.js';
const readJson=f=>JSON.parse(readFileSync(new URL(f,import.meta.url),'utf8'));
test('final MICS TC.8.1 denominators and estimates are distinct from the unverified summit',()=>{
 const {nationalContext}=readJson('./data/child-reference-manifest.json');
 assert.deepEqual(nationalContext,NATIONAL_CONTEXT);
 assert.deepEqual(NATIONAL_CONTEXT.observed.indicators,{stunting:{percent:24,n:22274},wasting:{percent:12.9,n:22247},underweight:{percent:23,n:22530}});
 assert.equal(NATIONAL_CONTEXT.summit.nationallyAdopted,null);
 assert.equal(NATIONAL_CONTEXT.summit.url,null);
 assert.match(NATIONAL_CONTEXT.summit.reviewStatus,/unverified/);
});
test('latest window outcome counts one child and never manufactures weight status or a national estimate',()=>{
 const date='2026-12-01',ready={status:'valid',z:-2.7};
 const row=(id,childId,assessmentDate,months,oedema='no')=>({id,childId,assessmentDate,months,oedema});
 const age=a=>({completedMonths:a.months,reliable:true});
 const indicators=a=>({referenceVersion:'pinned',indicators:{stunting:ready,wasting:ready,underweight:a.childId==='a'?{status:'missing'}:ready}});
 const out=summarizeChildOutcomes({assessments:[row('a1','a',date,59),row('a2','a','2026-12-02',59),row('b1','b',date,20,'present'),row('c1','c',date,60),row('d1','d',date,3),row('d2','d',date,3)],from:date,asOf:'2026-12-20',referenceVersion:'pinned',getAge:age,getIndicators:indicators});
 assert.deepEqual([out.uniqueChildrenAssessed,out.outsideAgeBand,out.ambiguousEncounter],[4,1,1]);
 assert.deepEqual(Object.values(out.indicators).map(x=>x.valid),[2,1,0]);
 assert.equal(out.indicators.underweight.observedPercent,null);
 assert.equal(out.concurrent.knownAffectedAtLeastOne,2);
 assert.equal(out.representativeEstimate,false);
 assert.equal(out.causalEffect,false);
});
test('typed reference rows do not broaden curated composition comparison tags',()=>{
 const {registry}=readJson('./data/fct-2013.json');
 const allKeys=new Set(Object.keys(CHILD_REQUIREMENT_LABELS));
 assert.ok(CHILD_REQUIREMENT_MANIFEST.every(r=>allKeys.has(r.key)));
 const complete=(tagname,unit)=>({tagname,unit,aggregation:'sum_amount',contributions:[{sourceIdentity:'synthetic',source_quality:'numeric'}],cooked:{status:'complete',total:1},per100Cooked:1});
 for(const [key,tags] of Object.entries(DIRECT_TAGS)){
  assert.ok(allKeys.has(key));
  assert.ok(tags.includes(registry[key]?.tagname));
  const {unit,tagname}=registry[key];
  assert.equal(comparisonIssue(key,complete(tagname,unit),unit),null);
  assert.notEqual(comparisonIssue(key,complete(tagname,'mismatched unit'),unit),null);
 }
 for(const key of ['fat_pct_energy','carb_g','linoleic_acid_g','alpha_linolenic_acid_g','iodine_mcg','vitamin_a_req_mcg','vitamin_d_mcg','vitamin_b12_mcg','folate_dfe_mcg','niacin_ne_mg','vitamin_b6_mg','vitamin_e_mg','vitamin_k_mcg']){
  const r=registry[key];
  assert.notEqual(comparisonIssue(key,complete(r?.tagname??'NO-NATIVE-TAG',r?.unit??'mg'),r?.unit??'mg'),null);
 }
 const n=childRequirements({ageMonths:7,sex:'F',zincBioavailability:'low'});
 assert.equal(n.upperLimitsDaily.zinc_mg.kind,'UL');
 assert.equal(n.wholeDietDaily.zinc_mg.kind,'RNI');
 assert.ok(n.wholeDietDaily.zinc_mg.range[0]>n.upperLimitsDaily.zinc_mg.range[0]); // parallel source systems are not a merged prescription
 assert.equal(n.complementaryDaily.zinc_mg,null);
});
