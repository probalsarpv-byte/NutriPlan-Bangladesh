import test from 'node:test';
import assert from 'node:assert/strict';
import './energy-reference.js';
const {forStratum:f,forGroup:g}=globalThis.NutriEnergyReference;

test('FAO Table 4.5 boys and Table 4.6 girls: completed ages and habit, no extrapolation',()=>{
  assert.equal(f({age:1,sex:'M'}).kcal,950);
  assert.equal(f({age:1,sex:'F'}).kcal,850);
  assert.equal(f({age:5,sex:'F',activity:'light'}).ok,false);
  assert.equal(f({age:6,sex:'F',activity:'light'}).kcal,1225);
  assert.equal(f({age:10,sex:'F'}).kcal,2000);
  assert.equal(f({age:10,sex:'M'}).kcal,2150);
  assert.equal(f({age:17,sex:'M',activity:'vigorous'}).kcal,3925);
  assert.equal(f({age:17,sex:'F',activity:'vigorous'}).kcal,2875);
  assert.match(f({age:10,sex:'F'}).citation,/Table 4.6/);
  assert.equal(f({age:18,sex:'M'}).ok,false);
  for(const age of [0,2.5,121,NaN])assert.equal(f({age,sex:'F'}).ok,false);
  for(const sex of ['mixed','constructor',''])assert.equal(f({age:10,sex}).ok,false);
});
test('FAO adult equation uses exact adult age band, actual group mean weight and declared PAL',()=>{
  assert.equal(f({age:25,sex:'F',activity:'moderate'}).ok,false);
  assert.equal(f({age:25,sex:'F',weight:55}).ok,false);
  const s=f({age:25,sex:'F',weight:55,activity:'moderate'});
  assert.ok(Math.abs(s.kcal-2407.9415)<1e-7);
  const m=f({age:30,sex:'M',weight:60,pal:1.8});
  assert.ok(Math.abs(m.kcal-2810.556)<1e-7);
  assert.ok(f({age:59,sex:'M',weight:60,pal:1.8}).kcal>f({age:60,sex:'M',weight:60,pal:1.8}).kcal);
  assert.equal(f({age:25,sex:'F',weight:55,pal:1.399}).ok,false);
  assert.equal(f({age:25,sex:'F',weight:55,pal:'bad',activity:'moderate'}).ok,false);
});
test('Mixed cohort headcounts are exact and each stratum preserves serving basis',()=>{
  const rows=[{age:10,sex:'F',count:7},{age:10,sex:'M',count:3}];
  const group=g(rows,10);
  assert.equal(group.kcal,2045);
  assert.equal(group.total,20450);
  assert.deepEqual(group.rows.map(x=>[x.kcal,x.total]),[[2000,14000],[2150,6450]]);
  assert.equal(g(rows,9).ok,false);
  assert.equal(g(rows,11).ok,false);
  assert.equal(g([{...rows[0],count:0},rows[1]],3).ok,false);
  assert.equal(g([{...rows[0],sex:'mixed'},rows[1]],10).ok,false);
});

import fs from 'node:fs';
import {energyReferencePreview} from './energy-core.js';
import {validateGroup,groupRequirements,calculate,validateGuideline} from './guideline-core.js';
import {programmeRequirements} from './programme-requirements-core.js';
const guide=validateGuideline(JSON.parse(fs.readFileSync(new URL('./data/guidelines-2025.json',import.meta.url))));
const profile=(stratum,stage='base')=>({label: stratum.sex+' aged '+stratum.age,minAge:stratum.age,maxAge:stratum.age,sex:stratum.sex,count:stratum.count,stage,iron:'10',zinc:'moderate',menarche:'unknown',energy:null,energyMode:'reference',energySource:'',energyStrata:[stratum]});
const approve=raw=>({...raw,energyReferenceApproved:true,energyReferenceApprovalKey:energyReferencePreview(raw).approvalKey});
test('Planning requires current approval bound to source and relevant profile; renames and exact headcounts may change',()=>{
 const raw=profile({age:10,sex:'F',count:7,activity:'moderate'});
 assert.throws(()=>validateGroup(raw),/approve/i);
 assert.throws(()=>validateGroup({...raw,energyReferenceApproved:true}),/approve/i);
 const confirmed=approve(raw);
 assert.deepEqual(groupRequirements(guide,confirmed).energy_kcal.range,[2000,2000]);
 const more={...confirmed,label:'New name',count:12,energyStrata:[{...confirmed.energyStrata[0],count:12}]};
 assert.deepEqual(calculate(guide,[more]).totals.energy_kcal.range,[24000,24000]);
 assert.throws(()=>validateGroup({...confirmed,energyStrata:[{...confirmed.energyStrata[0],activity:'light'}]}),/approve/i);
 const changedSex={...confirmed,sex:'M',energyStrata:[{...confirmed.energyStrata[0],sex:'M'}]};
 assert.throws(()=>validateGroup(changedSex),/approve/i);
 assert.equal(energyReferencePreview({...raw,energyStrata:[{...raw.energyStrata[0],activity:''}]}).ok,false);
});
test('Mixed without operational split stays blocked; independent groups retain exact lunch amount',()=>{
 const female=profile({age:10,sex:'F',count:7,activity:'moderate'});
 const male=profile({age:10,sex:'M',count:3,activity:'moderate'});
 const mixed={...female,sex:'mixed',count:10,energyStrata:[...female.energyStrata,...male.energyStrata]};
 assert.equal(energyReferencePreview(mixed).total,20450);
 assert.throws(()=>validateGroup(approve(mixed)),/split/i);
 const s={name:'Fixture lunch',start:'2026-12-20',days:1,coverageMode:'single',distribution:'custom',referenceAccepted:false,slots:[{id:'lunch',share:40}],weekdays:[0,1,2,3,4,5,6]};
 const r=programmeRequirements(guide,[approve(female),approve(male)],s);
 assert.deepEqual(r.mealRows.map(x=>[x.count,x.person,x.groupDaily]),[[7,[800,800],[5600,5600]],[3,[860,860],[2580,2580]]]);
});
test('Bangladesh maternal increment added once to supported group baseline; no overlap assumption',()=>{
 const p=profile({age:25,sex:'F',count:10,activity:'moderate',weight:55},'preg2');
 const r=energyReferencePreview(p);
 assert.ok(Math.abs(r.kcal-2692.9415)<1e-7);
 assert.deepEqual(r.pages,[50]);
 assert.equal(energyReferencePreview({...p,stage:'overlap'}).ok,false);
 const ready=approve(p);
 assert.throws(()=>validateGroup({...ready,stage:'preg3'}),/approve/i);
 assert.deepEqual(groupRequirements(guide,{...p,energyStrata:undefined,energyMode:'custom',energy:2800,energySource:'Reviewed, all-inclusive'}).energy_kcal.range,[2800,2800]);
});

test('One adult maternal age band provides fixed energy without fictitious exact-age entry',()=>{
 const source={age:19,sex:'F',count:10,activity:'moderate',weight:55};
 const mother={...profile(source,'preg1'),maxAge:29};
 const values={preg1:2492.9415,preg2:2692.9415,preg3:2882.9415,lac1:3082.9415,lac2:2867.9415};
 for(const [stage,wanted] of Object.entries(values)){
   const group={...mother,stage};
   const actual=groupRequirements(guide,approve(group)).energy_kcal.range;
   assert.ok(Math.abs(actual[0]-wanted)<1e-7,stage);
   assert.equal(actual[0],actual[1]);
 }
 assert.throws(()=>validateGroup(approve({...mother,maxAge:50})),/split/i);
 assert.equal(energyReferencePreview({...mother,stage:'lacUnknown'}).ok,false);
 assert.equal(energyReferencePreview({...mother,stage:'overlap'}).ok,false);
 assert.equal(energyReferencePreview({...mother,minAge:18,energyStrata:[{...source,age:18}]}).ok,false);
 assert.equal(energyReferencePreview({...mother,energyStrata:[{...source,weight:null}]}).ok,false);
 assert.throws(()=>validateGroup({...approve(mother),stage:'preg2'}),/approve/i);
});
