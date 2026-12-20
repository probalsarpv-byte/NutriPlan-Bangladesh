import test from 'node:test';
import assert from 'node:assert/strict';
import {getChildGroupPreparation as get,reviewChildGroupPreparation as review} from './child-group-texture-core.js';
const ready=texture=>({texture,ingredientsReviewed:true,hazardsRemoved:true,ageSuitabilityReviewed:true});
const checked={assessment:'routine_reviewed'};
const ages=(minAgeMonths,maxAgeMonths=minAgeMonths)=>({minAgeMonths,maxAgeMonths,...checked});
test('completed-month dispatch, including 24–35/36–59 workflow split but common texture',()=>{
 for(const [month,id] of [[0,'under6'],[5,'under6'],[6,'6-8'],[8,'6-8'],[9,'9-11'],[11,'9-11'],[12,'12-23'],[23,'12-23'],[24,'24-35'],[35,'24-35'],[36,'36-59'],[59,'36-59']]) assert.equal(get(month).id,id);
 for(const x of [null,NaN,undefined,-1,60,6.1,'6']) assert.equal(get(x),null);
 assert.deepEqual(get(24).textures,get(36).textures);
});
test('invalid, under-six, referral/missing review, and mixed ages cannot accept a base',()=>{
 const base=ready('well_mashed');
 for(const [q,reason] of [[ages(9,8),'age_missing_invalid_or_outside_scope'],[ages(4,8),'under_six_months'],[{...ages(8),assessment:'referral'},'assessment_not_reviewed'],[ages(8,9),'split_age_bands']]) assert.equal(review({...q,base}).reason,reason);
});
test('same base requires explicit kitchen checks and age-appropriate final texture',()=>{
 const family=ready('soft_family_adapted'), chopped=ready('soft_mashed_or_finely_chopped');
 assert.equal(review({...ages(8),base:chopped}).status,'review_required');
 assert.equal(review({...ages(10),base:family}).status,'review_required');
 assert.equal(review({...ages(12),base:family}).status,'same_base');
 for(const key of ['ingredientsReviewed','hazardsRemoved','ageSuitabilityReviewed']) assert.equal(review({...ages(12),base:{...family,[key]:null}}).status,'review_required');
});
test('separate option needs its own actual preparation review; preferred only if base cannot be used',()=>{
 const family=ready('soft_family_adapted'), mash=ready('well_mashed');
 assert.equal(review({...ages(6),base:family,variant:mash}).status,'separate_variant');
 assert.equal(review({...ages(6),base:family,variant:{...mash,ingredientsReviewed:false}}).status,'review_required');
 assert.equal(review({...ages(13),base:family,variant:mash}).status,'same_base');
});
