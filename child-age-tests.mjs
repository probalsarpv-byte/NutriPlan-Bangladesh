import {test} from 'node:test';
import assert from 'node:assert/strict';
import {childAge,childFeedingBand,monthAnniversary,parseChildDate} from './child-age-core.js';
const at=(dateOfBirth,assessmentDate,documentedAgeDays)=>childAge({dateOfBirth,assessmentDate,documentedAgeDays},{today:'2026-12-20'});
test('same day is birth, invalid / future dates are not defaulted',()=>{
 assert.equal(at('2026-08-30','2026-08-30').ageDays,0);
 assert.equal(at('2026-02-30','2026-08-30').status,'invalid-birth-date');
 assert.equal(at('2026-08-30','2026-12-21').status,'invalid-assessment-date');
 assert.equal(at('2026-08-31','2026-08-30').status,'invalid-birth-date');
 assert.equal(parseChildDate('2025-7-01'),null);
});
test('feeding changes at exact calendar anniversaries, including short months',()=>{
 for(const [date,months,band] of [['2024-02-28',5,'birth-u6'],['2024-02-29',6,'6-8'],['2024-05-31',9,'9-11'],['2024-08-31',12,'12-23'],['2025-08-30',23,'12-23'],['2025-08-31',24,'24-35'],['2026-08-31',36,'36-59']]){
   assert.equal(at('2023-08-31',date).completedMonths,months,date);
   assert.equal(at('2023-08-31',date).feedingBand,band,date);
 }
 assert.equal(at('2021-10-31','2026-10-30').completedMonths,59);
 assert.equal(at('2021-10-31','2026-10-31').completedMonths,60);
 assert.equal(at('2021-10-31','2026-11-30').growthReferenceBand,'who-2007-month-domain');
});
test('leap birthdays stay date-only and missing age is not invented',()=>{
 assert.equal(monthAnniversary('2024-02-29',12),'2025-02-28');
 assert.equal(at('2024-02-29','2025-02-28').ageDays,365);
 assert.equal(at('2024-02-29','2025-02-28').completedMonths,12);
 assert.equal(at(null,'2026-12-20',183).completedMonths,null);
 assert.equal(at(null,'2026-12-20',183).ageDays,183);
 assert.equal(at(null,'2026-12-20',183.5).status,'invalid-documented-age');
 assert.equal(childFeedingBand(null),null);
});
