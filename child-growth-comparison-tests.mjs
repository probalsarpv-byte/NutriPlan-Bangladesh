import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRecentChildMeasurements as compare} from './child-growth-comparison.js';

const a={childId:'A',sex:'m',dateOfBirth:'2024-06-10',assessmentDate:'2026-01-10',weightKg:10,heightCm:80,position:'length',oedema:'no'};
const b={...a,assessmentDate:'2026-02-10',weightKg:9.75,heightCm:81};
const good={quality:'valid'};
const fake=(r)=>({referenceId:'who-2006',scores:{waz:good,haz:good}});
const options={today:'2026-12-20',getAnthro:fake};
test('compares recorded values with signed differences and UTC interval regardless of input order',()=>{
 const result=compare([a,b],options);
 assert.equal(result.days,31);
 assert.deepEqual(result.metrics,[{key:'weight',from:10,to:9.75,difference:-.25,reason:null},{key:'linear',from:80,to:81,difference:1,reason:null}]);
 assert.equal(result.status,'compared');
 assert.equal(Object.hasOwn(result,'falling'),false);
});
test('latest date and previous date must each identify a single visit; no fallback',()=>{
 for(const rows of [[a,b,{...b,weightKg:11}],[a,b,{...a,heightCm:85}]]){
  const result=compare(rows,options);
  assert.equal(result.status,'ambiguous-dates');assert.deepEqual(result.metrics,[]);
 }
});
test('suppresses weight comparisons on oedema or missing oedema status without suppressing valid length',()=>{
 for(const oedema of ['yes','unknown',null]){
  const {metrics}=compare([a,{...b,oedema}],options);
  assert.equal(metrics[0].difference,null);
  assert.equal(metrics[0].reason,'oedema-status');
  assert.equal(metrics[1].difference,1);
 }
});
test('suppresses linear comparison when technique changes even if both HAZ inputs are accepted',()=>{
 const {metrics}=compare([a,{...b,position:'height'}],options);
 assert.equal(metrics[0].difference,-.25);
 assert.equal(metrics[1].difference,null);
 assert.equal(metrics[1].reason,'position-changed');
});
test('preserves absent data and respects anthropometric validity and reference changes',()=>{
 for(const v of ['implausible','excluded','missing']){
  const {metrics}=compare([a,b],{...options,getAnthro:r=>r===a?fake(r):{...fake(r),scores:{waz:{quality:v},haz:good}}});
  assert.deepEqual(metrics[0],{key:'weight',from:null,to:null,difference:null,reason:'not-validated'});
 }
 assert.equal(compare([a,b],{...options,getAnthro:r=>({...fake(r),referenceId:r===a?'who-2006':'who-2007'})}).status,'reference-changed');
 assert.equal(compare([a,b],{...options,getAnthro:()=>null}).status,'reference-unavailable');
});
test('requires exact age and consistent same-child observations; does not replace missing measure with zero',()=>{
 assert.equal(compare([a,{...b,childId:'B'}],options).status,'inconsistent-records');
 assert.equal(compare([a,{...b,dateOfBirth:null,documentedAgeDays:600}],options).status,'age-or-identity-unconfirmed');
 assert.equal(compare([a,{...b,dateOfBirth:'2024-06-11'}],options).status,'age-or-identity-unconfirmed');
 assert.equal(compare([a,{...b,sex:'f'}],options).status,'age-or-identity-unconfirmed');
 assert.equal(compare([a,{...b,assessmentDate:'2026-02-30'}],options).status,'inconsistent-records');
 const both=compare([a,{...b,weightKg:null,heightCm:0}],options);
 assert.ok(both.metrics.every(m=>m.difference===null));
});

test('uses actual WHO-linked anthropometric scorer for applicable observations and boundary handling',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {childAge}=await import('./child-age-core.js');
 const {parseChildAnthroReferences,CHILD_ANTHRO_ASSETS,assessChildAnthro}=await import('./child-anthro-core.js');
 const assets=await Promise.all(CHILD_ANTHRO_ASSETS.map(async p=>[p.split('/').at(-1),await readFile(new URL(p,import.meta.url),'utf8')]));
 const tables=parseChildAnthroReferences(Object.fromEntries(assets));
 const getAnthro=r=>{
  const {ageDays,completedMonths}=childAge(r,{today:options.today});
  return assessChildAnthro({ageDays,ageMonths:completedMonths,sex:r.sex,position:r.position,weightKg:r.weightKg,lengthHeightCm:r.heightCm,oedema:r.oedema},tables);
 };
 const both=compare([a,b],{...options,getAnthro});
 assert.deepEqual(both.metrics.map(m=>m.difference),[-.25,1]);
 const a5={...a,dateOfBirth:'2021-02-01',weightKg:17,heightCm:106,position:'height'};
 const b5={...a5,assessmentDate:b.assessmentDate,weightKg:17.1,heightCm:106.5};
 assert.equal(compare([a5,b5],{...options,getAnthro}).status,'reference-changed');
});
