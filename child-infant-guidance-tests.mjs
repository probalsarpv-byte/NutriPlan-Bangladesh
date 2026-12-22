import test from 'node:test';
import assert from 'node:assert/strict';
import {getInfantFeedingGuidance as get,INFANT_FEEDING_SOURCES} from './child-infant-guidance.js';
const base={ageMonths:5,breastfeedingStatus:'breastfed',referralStatus:'none-identified'};
test('five months receives guidance, not food; six, 23 and 24 months delegate unchanged',()=>{
 const x=get(base);assert.equal(x.status,'routine');assert.match(x.items.map(i=>i.en).join(' '),/no water.*day and night.*attachment.*six months are complete.*No complementary food chart/is);
 assert.ok(x.sourceIds.every(id=>INFANT_FEEDING_SOURCES.some(s=>s.id===id)));
 for(const ageMonths of [6,23,24])assert.equal(get({...base,ageMonths}),null);
});
test('unknown and non-breastfed infants receive individual support, not an assertion',()=>{
 for(const breastfeedingStatus of [undefined,'unknown','not_breastfed','mixed']){const x=get({...base,breastfeedingStatus});assert.equal(x.status,'feeding_support');assert.doesNotMatch(x.items.map(i=>i.en).join(' '),/exclusive breastfeeding/);}
});
test('danger flags override status; incomplete assessments fail closed',()=>{
 assert.equal(get({...base,referralStatus:'urgent',breastfeedingStatus:'unknown'}).status,'urgent');
 assert.equal(get({referralStatus:'urgent'}).status,'urgent');
 for(const referralStatus of [undefined,'professional-assessment','assessment-incomplete'])assert.equal(get({...base,referralStatus,latchConcern:true}).status,'assessment_required');
 assert.equal(get({ageMonths:null}).status,'age_unknown');
});
