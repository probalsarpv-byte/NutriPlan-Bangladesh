import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildChildProtocolMenu as make} from './child-protocol-menu-core.js';
const plan=(ageMonths,more={})=>make({ageMonths,breastfeeding:'yes',knownAllergens:[],...more});
test('Every supported completed-month boundary has an appropriate separate schedule',()=>{
 for(const [month,band,required] of [[6,'6–8',2],[8,'6–8',2],[9,'9–11',3],[11,'9–11',3],[12,'12–23',3],[23,'12–23',3],[24,'24–35',3],[35,'24–35',3],[36,'36–59',3],[59,'36–59',3]]){
  const a=plan(month);assert.equal(a.status,'illustrative');assert.equal(a.ageBand,band);
  assert.equal(a.slots.filter(x=>!x.optional).length,required);
  assert.ok(a.slots.every(x=>x.options.length>=2&&x.options.every(o=>o.texture.bn&&o.ingredients.every(y=>y.grams===null&&y.basis==='none'))));
  assert.equal(a.rawReferenceFoods.length,month>=24&&month<=35?6:0);
 }
 for(const month of [null,5,6.5,60,'6'])assert.equal(plan(month).status,'withheld');
});
test('Fails closed on unknown, unspecified, overlapping or unfamiliar allergen status and breastfeeding scope',()=>{
 for(const a of [null,undefined,['other-review-needed'],['unrecognized'],['egg','egg']])assert.equal(plan(24,{knownAllergens:a}).reason,'allergy-review-required');
 for(const b of [null,undefined,'no','unknown'])assert.equal(plan(23,{breastfeeding:b}).reason,'breastfeeding-scope-not-supported');
 assert.equal(plan(24,{breastfeeding:'unknown'}).status,'illustrative');
 const contains=(a,k)=>a.slots.some(s=>s.options.some(o=>o.allergens.includes(k)));
 assert.equal(contains(plan(8),'egg'),false);
 assert.equal(contains(plan(8,{toleratedAllergens:['egg']}),'egg'),true);
 assert.equal(contains(plan(24,{knownAllergens:['egg']}),'egg'),false);
 assert.equal(plan(24,{knownAllergens:['egg'],toleratedAllergens:['egg']}).status,'withheld');
});
test('Raw quantities are separate from portions and the ambiguous source mango figure is not copied',()=>{
 const a=plan(24);
 assert.deepEqual(a.rawReferenceFoods.map(x=>x.grams),[75,50,30,50,50,50]);
 assert.ok(a.rawReferenceFoods.every(x=>x.basis==='source_raw_daily_example'&&x.source.url.endsWith('#page=65')));
 assert.ok(!a.rawReferenceFoods.some(x=>x.id==='mango'));
 assert.ok(!Object.hasOwn(a,'energyKcal'));
 a.slots[0].options[0].ingredients[0].label.en='altered';
 assert.notEqual(plan(24).slots[0].options[0].ingredients[0].label.en,'altered');
});
