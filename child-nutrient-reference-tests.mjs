import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {childRequirements as ref,CHILD_REQUIREMENT_LABELS as labels,CHILD_REQUIREMENT_MANIFEST as rows,CHILD_TARGET_DATA_VERSION as v,CHILD_REQUIREMENT_CONFLICTS} from './child-requirements-core.js';
const amount=x=>x?.range[0]??null;
test('FAO infant reference uses exact age/sex month and all diet, independent from breastfeeding status',()=>{
 const ages=[6,7,8,9,10,11], m=[653,680,702,731,752,775], f=[604,629,652,676,694,712];
 for(const breastfeeding of ['yes','no','unknown']){
  for(const [sex,expected] of [['M',m],['F',f]])assert.deepEqual(ages.map(ageMonths=>amount(ref({ageMonths,sex,breastfeeding}).wholeDietDaily.energy_kcal)),expected);
  assert.equal(ref({ageMonths:6,breastfeeding}).wholeDietDaily.energy_kcal,null);
  assert.equal(ref({ageMonths:7,sex:'M',breastfeeding}).wholeDietDaily.energy_kcal.includesMilk,true);
 }
});
test('child energy through the fifth birthday delegates to canonical population strata',()=>{
 assert.deepEqual([12,23,24,35,36,47,48,59,60,71,72].map(ageMonths=>amount(ref({ageMonths,sex:'M'}).wholeDietDaily.energy_kcal)),[950,950,1125,1125,1250,1250,1350,1350,1475,1475,1575]);
 assert.deepEqual([12,24,36,48,59,60].map(ageMonths=>amount(ref({ageMonths,sex:'F'}).wholeDietDaily.energy_kcal)),[850,1050,1150,1250,1250,1325]);
 assert.equal(ref({ageMonths:216,sex:'F'}).wholeDietDaily.energy_kcal,null);
 assert.equal(ref({ageMonths:59,sex:'M'}).wholeDietDaily.calcium_mg.id,ref({ageMonths:60,sex:'M'}).wholeDietDaily.calcium_mg.id);
});
test('complementary, total, contribution, institutional and therapeutic scopes never collapse',()=>{
 assert.deepEqual([5,6,8,9,11,12,23,24].map(ageMonths=>amount(ref({ageMonths,sex:'F',breastfeeding:'yes'}).complementaryDaily.energy_kcal)),[null,200,200,300,300,550,550,null]);
 for(const breastfeeding of ['yes','no','unknown']){
  const out=ref({ageMonths:10,breastfeeding,sex:'F'});
  assert.ok(Object.values(out.breastmilkContributionDaily).every(x=>x===null));
  assert.equal(out.complementaryDaily.iron_mg,null);
  assert.equal(out.therapeutic,null);
  assert.equal(out.scopeCoverage.measuredIntake,'not-a-reference');
  if(breastfeeding!=='yes')assert.ok(Object.values(out.complementaryDaily).every(x=>x===null));
 }
});
test('infant national gaps use independently labelled reference kinds and separate bioavailability',()=>{
 const plain=ref({ageMonths:6,sex:'M'}).wholeDietDaily,r=ref({ageMonths:11,sex:'F',ironBioavailabilityPct:10,zincBioavailability:'moderate'}).wholeDietDaily;
 assert.equal(plain.iron_mg,null);assert.equal(plain.zinc_mg,null);
 assert.deepEqual([r.protein_g.kind,r.carb_g.kind,r.vitamin_d_mcg.kind,r.vitamin_a_req_mcg.kind],['RDA','AI','RNI','recommended_safe_intake']);
 assert.deepEqual([r.iron_mg,r.zinc_mg,r.calcium_mg,r.folate_dfe_mcg,r.vitamin_b12_mcg].map(amount),[9.3,4.1,400,80,.5]);
 assert.equal(r.vitamin_a_req_mcg.unit,'µg RE/day');
 assert.match(r.carb_g.definition,/digestible/i);
 assert.throws(()=>ref({ageMonths:6,ironBioavailabilityPct:'10'}),/iron bioavailability/);
 for(const [tier,value] of [[15,6.2],[12,7.7],[10,9.3],[5,18.6]])assert.equal(amount(ref({ageMonths:6,ironBioavailabilityPct:tier}).wholeDietDaily.iron_mg),value);
});
test('national references win after first birthday; typed calcium/Vit D ULs remain distinct',()=>{
 const a=ref({ageMonths:12,sex:'F',ironBioavailabilityPct:10,zincBioavailability:'moderate'}), b=ref({ageMonths:60,sex:'M'});
 assert.deepEqual([a.wholeDietDaily.calcium_mg,a.wholeDietDaily.iron_mg,a.wholeDietDaily.zinc_mg].map(amount),[500,5.8,4.1]);
 assert.deepEqual([b.wholeDietDaily.iodine_mcg,b.wholeDietDaily.phosphorus_mg,b.wholeDietDaily.magnesium_mg].map(amount),[90,500,76]);
 assert.equal(b.wholeDietDaily.vitamin_c_mg.kind,'published_arbitrary_reference');
 assert.deepEqual([5,6,11,12,47,48,107,108].map(ageMonths=>amount(ref({ageMonths}).upperLimitsDaily.vitamin_d_mcg)),[25,38,38,63,63,75,75,100]);
 assert.equal(a.upperLimitsDaily.calcium_mg.basis,'daily_total_intake_upper_limit');
 assert.equal(amount(a.upperLimitsDaily.iron_mg),40);
 assert.equal(a.upperLimitsDaily.vitamin_e_mg,null);
 assert.equal(amount(a.upperLimitsDaily.zinc_mg),7);
 assert.equal(ref({ageMonths:156,sex:'M'}).wholeDietDaily.iodine_mcg,null);
});
test('manifest data and API are identical, labels complete, stable IDs and honest source scopes',()=>{
 const disk=JSON.parse(readFileSync(new URL('./data/child-reference-manifest.json',import.meta.url),'utf8')).requirements;
 assert.equal(disk.datasetVersion,v); assert.deepEqual(disk.rules,rows); assert.deepEqual(disk.conflicts,CHILD_REQUIREMENT_CONFLICTS);
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
 assert.ok(rows.every(r=>r.section&&r.page&&r.url.startsWith('https:')&&r.unit&&r.definition&&r.reviewStatus&&r.range.every(Number.isFinite)&&labels[r.key]?.length===2));
 assert.ok(rows.every(r=>r.datasetVersion===v));
});
