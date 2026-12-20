import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateIycf,getIycfApplicability} from './child-iycf-core.js';

const applicable=(ageDays,breastfeedingObserved=false)=>Object.entries(getIycfApplicability({ageDays,breastfeedingObserved})).filter(([,status])=>status==='applicable').map(([key])=>key).sort();
const base=['MAD','MDD','MMF','MMFF','EFF','SWB','UFC','ZVF'];
test('WHO–UNICEF 2021 age-day boundaries for every implemented indicator',()=>{
 for(const [days,expected] of [[0,['EBF','MixMF']],[182,['EBF','MixMF']],[183,[...base,'ISSSF']],[273,[...base,'ISSSF']],[274,base],[364,base],[365,[...base,'CBF']],[729,[...base,'CBF']],[730,[]]]) {
  assert.deepEqual(applicable(days),[...expected].sort(),String(days));
 }
});
test('age unknown does not infer eligibility; MMFF has a separate feeding gate',()=>{
 for(const ageDays of [undefined,null,'183',NaN,-1,183.1,Infinity]) assert.deepEqual([...new Set(Object.values(getIycfApplicability({ageDays})))],['age_unknown']);
 for(const [breastfeedingObserved,status] of [[null,'breastfeeding_status_unknown'],[true,'not_applicable'],[false,'applicable']]){
  const got=getIycfApplicability({ageDays:190,breastfeedingObserved});
  assert.equal(got.MMFF,status); assert.equal(got.MAD,'applicable');
 }
 assert.equal(getIycfApplicability({ageDays:182}).MMFF,'not_applicable');
});
test('weekly records never create observed IYCF; individual gate does not change survey recode',()=>{
 const weekly=calculateIycf({ageDays:200,recall:{kind:'weekly',responses:{'4':1,'7L':1}}});
 assert.equal(weekly.ratings.EFF.observed,null);assert.equal(weekly.ratings.EFF.surveyNumerator,false);
 const previousDay=calculateIycf({ageDays:200,recall:{kind:'observed_previous_day_night',responses:{'4':9,'6C':1,'6Cnum':2}}});
 assert.equal(previousDay.ratings.MMFF.observed,null);
 assert.equal(previousDay.ratings.MMFF.surveyEligible,true);
 assert.equal(previousDay.ratings.MMFF.surveyNumerator,true);
});
