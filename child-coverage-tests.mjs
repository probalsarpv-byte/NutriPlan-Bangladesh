import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueCoverage,childReferenceCoverage} from './child-coverage-view.js';

test('Catalogue distinguishes trace, explicit numeric zero and missing across food records',()=>{
 assert.deepEqual(catalogueCoverage([{iron_mg:0},{iron_mg:'Tr'},{iron_mg:3},{iron_mg:null},{}],'iron_mg'),
  {numeric:2,trace:1,missing:2,total:5,rawKey:'iron_mg',comparable:true});
});
test('Chemical form and units are not aligned just because source rows exist',()=>{
 for(const [ref,raw] of [['folate_dfe_mcg','folate_mcg'],['vitamin_a_req_mcg','vitamin_a_mcg'],['fat_pct_energy','fat_g']])
  assert.deepEqual(catalogueCoverage([{[raw]:4}],ref),{numeric:1,trace:0,missing:0,total:1,rawKey:raw,comparable:false});
});
test('reference and composition availability are independently represented',()=>{
 const state={foods:[{iron_mg:0}]};
 const profile={ageMonths:18,sex:'M',breastfeeding:'yes'};
 const x=childReferenceCoverage({profile,state}).rows.find(x=>x.key==='iron_mg');
 assert.equal(x.reference,null);assert.equal(x.coverage.numeric,1);
 const cf=childReferenceCoverage({profile,state,scope:'complementary'}).rows.find(x=>x.key==='energy_kcal');
 assert.equal(cf.reference.range[0],550);assert.equal(cf.coverage.numeric,0);
});
