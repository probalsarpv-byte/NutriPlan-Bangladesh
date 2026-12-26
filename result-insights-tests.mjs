import {test} from 'node:test';
import assert from 'node:assert/strict';
import {programmeMetrics,recallMetrics} from './result-insights.js';
import {validateSchedule} from './programme-requirements-core.js';
test('planned servings use actual feeding days, not all calendar dates',()=>{
 const plan=validateSchedule({name:'Fixture',start:'2026-12-21',days:7,coverageMode:'full',distribution:'three',slots:[{id:'breakfast',share:30},{id:'lunch',share:40},{id:'dinner',share:30}],weekdays:[1,2,3,4,5]});
 assert.equal(plan.days.length,5);
 const totals=[{dailyGroup:[0,0],allocation:0,knownPeople:12},{dailyGroup:null,allocation:null,knownPeople:9}];
 assert.deepEqual(programmeMetrics({count:12,slots:3,days:plan.days.length,totals}),{daily:36,total:180,incomplete:1,unallocated:1});
});
test('invalid and unsafe servings never produce a misleading total',()=>{
 for(const count of [Number.MAX_SAFE_INTEGER,NaN,0,1.5])assert.equal(programmeMetrics({count,slots:2,days:3,totals:[]}).total,null);
});
test('explicit zero is not a missing value; unavailable subtotals stay null',()=>{
 const x=recallMetrics({rows:[{grams:0,label:null}],summary:{energy_kcal:{unit:'kcal',known:1,subtotal:0,missing:0},protein_g:{known:0,subtotal:null,missing:1}},findings:{missing:{incompleteRecall:true}},comparison:{energy_kcal:{status:'comparison-withheld'}}});
 assert.equal(x.cards[0].value,0);assert.equal(x.cards[0].partial,true);assert.equal(x.cards[1].value,null);assert.equal(x.review.length,0);assert.equal(x.withheld,1);
});
test('review links target the original indices; unknowns never inflate totals',()=>{
 const rows=[{grams:0},{grams:120,label:'rice',nutrients:{energy_kcal:{amount:110}}},{grams:50,label:null},{grams:null,label:'beans'},{grams:30,label:'greens',nutrients:{}}];
 const summary={energy_kcal:{unit:'kcal',known:2,subtotal:110,missing:3}};
 const r=recallMetrics({rows,summary,findings:{missing:{incompleteRecall:false}},comparison:{}});
 assert.deepEqual(r.review,[{i:2,reason:'source'},{i:3,reason:'amount'},{i:4,reason:'values'}]);
 assert.equal(r.cards[0].value,110);assert.equal(r.cards[0].partial,true);
});
