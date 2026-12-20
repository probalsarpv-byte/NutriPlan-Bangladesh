import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assertGeneralPopulationScope,hasUnderFiveGeneralGroups,generalPopulationAgeChoices,preserveHistoricalPopulation,readHistoricalPopulationArchive,POPULATION_ARCHIVE_KEY} from './general-population-scope.js';
import {AGE_CATEGORIES} from './energy-core.js';

test('general population includes the fifth birthday and rejects any group spanning or below it',()=>{
 const choices=generalPopulationAgeChoices(AGE_CATEGORIES);
 assert.deepEqual(choices[0],['5-6',5,6]);assert.ok(choices.every(([,min])=>min>=5));
 assert.ok(AGE_CATEGORIES.some(([,min])=>min===1),'scientific registry keeps old reference categories');
 assert.doesNotThrow(()=>assertGeneralPopulationScope([{minAge:5,maxAge:5,energyStrata:[{age:5}]},{minAge:6,maxAge:8}]));
 for(const group of [{minAge:4,maxAge:6},{minAge:'4',maxAge:'4'},{minAge:5,maxAge:8,energyStrata:[{age:4}]}]){
  assert.throws(()=>assertGeneralPopulationScope([group]),/Child Nutrition/);
 }
 assert.equal(hasUnderFiveGeneralGroups([{minAge:'5',maxAge:'6'}]),false);
});
test('complete historic population is copied without truncation, recomputation or legacy key overwrite',()=>{
 const records=new Map();
 const storage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)};
 const old=' { "groups": [{"label":"5+","minAge":5,"maxAge":6},{"label":"Mixed","minAge":4,"maxAge":9}],"source":"saved exact bytes" } ';
 records.set('nutriplan-population-v2',old);
 assert.deepEqual(preserveHistoricalPopulation(storage,old),[old]);assert.deepEqual(preserveHistoricalPopulation(storage,old),[old]);
 assert.deepEqual(readHistoricalPopulationArchive(storage),[old]);
 assert.equal(records.get('nutriplan-population-v2'),old);
 records.set(POPULATION_ARCHIVE_KEY,'invalid');assert.throws(()=>preserveHistoricalPopulation(storage,old));
 assert.equal(records.get(POPULATION_ARCHIVE_KEY),'invalid');
 assert.equal(records.get('nutriplan-population-v2'),old);
});
