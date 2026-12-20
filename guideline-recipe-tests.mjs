import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GUIDELINE_RECIPE_FACTS} from './guideline-recipe-data.js';
import {prepareGuidelineRecipe,enforceGuidelineYield} from './guideline-recipe-core.js';
const read=k=>JSON.parse(fs.readFileSync(new URL('./data/'+k+'.json',import.meta.url),'utf8'));
const state=read('fct-2013'), profiles=read('retention-factors'), prepare=id=>prepareGuidelineRecipe(id,state,profiles);
test('all 11 booklet entries have a numeric model without inventing a finished yield',()=>{
 assert.equal(GUIDELINE_RECIPE_FACTS.length,11);
 assert.equal(new Set(GUIDELINE_RECIPE_FACTS.map(x=>x.id)).size,11);
 const good=GUIDELINE_RECIPE_FACTS.filter(x=>!x.issue&&!x.dryBasis).map(x=>prepare(x.id));
 assert.equal(good.length,9);
 for(const x of good){
  assert.ok(x.sourceURL.endsWith('#page='+x.fact.page));
  assert.ok(Math.abs(x.result.finalWeight-x.fact.cookedG)<1e-8);
  assert.equal(x.draft.servings,x.fact.servings);
  assert.equal(x.draft.portion,null);
  assert.ok(x.draft.ingredients.filter(x=>x.code).every(r=>state.foods.some(f=>f.code===r.code)));
  assert.equal(x.draft.ingredients.reduce((v,x)=>v+x.grams,0),x.inputG);
 }
});
test('drained soaking water excluded; printed totals and true row sums not silently conflated',()=>{
 const x=prepare('vegetable-khichuri');
 assert.equal(x.ingredientSumG,515); assert.equal(x.fact.printedRawG,510);
 assert.equal(x.discardedWaterG,70); assert.equal(x.inputG,445);
 assert.equal(x.draft.ingredients.find(i=>i.code==='14_0010').grams,300);
 assert.equal(x.knownInputG,440); assert.deepEqual(x.missing,['Spice blend (proportions unspecified)']);
 assert.equal(x.result.finalWeight,280);
});
test('aqueous recipe can be analyzed; unknowns and published yield remain separate',()=>{
 const x=prepare('egg-suji');
 assert.deepEqual(x.missing,[]); assert.equal(x.inputG,290);assert.equal(x.result.finalWeight,180);
 assert.equal(x.result.rows.find(r=>r.key==='energy_kcal').per100Cooked,153.33333333333334);
 assert.ok(prepare('egg-khichuri').missing.length);assert.equal(prepare('pumpkin-soup').result.finalWeight,398);
 assert.equal(prepare('pumpkin-soup').draft,null);
});
test('reference yield never reused automatically when ingredients or method change',()=>{
 const {draft}=prepare('egg-suji');
 assert.equal(enforceGuidelineYield(draft,draft.guidelineReference).yieldMode,'factor');
 const e=structuredClone(draft);e.ingredients[0].grams+=1;
 assert.equal(enforceGuidelineYield(e,e.guidelineReference).yieldMode,'none');
 const method=structuredClone(draft);method.cookingProtocol.liquid='discarded';
 assert.equal(enforceGuidelineYield(method,method.guidelineReference).yieldFactor,null);
 const corrected={...e,yieldMode:'measured',cookedWeight:182};
 assert.equal(enforceGuidelineYield(corrected,corrected.guidelineReference).cookedWeight,182);
});

test('new entries retain documented yields, plausible mappings and visible unknowns',()=>{
 const modeled={'pusti-gura':280,'liver-khichuri':210,'sago-potato-fritters':245,'pumpkin-coconut-halwa':95};
 for(const [id,g] of Object.entries(modeled))assert.ok(Math.abs(prepare(id).result.finalWeight-g)<1e-8);
 assert.deepEqual(prepare('sago-potato-fritters').missing,['Dry sago']);
 assert.deepEqual(prepare('pusti-gura').missing,['Dehydrated carrot powder']);
 const dry=prepare('ready-to-eat-mix');
 assert.equal(dry.fact.cookedG,null);
 assert.equal(dry.fact.estimatedWeights,true);
 assert.equal(dry.result.finalWeight,120);
 assert.equal(dry.draft,null);
 assert.deepEqual(dry.fact.rows.map(x=>x.g),[80,20,20]);
});
