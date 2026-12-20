import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {EDITORIAL_RECIPES} from './recipe-library-additions.js';
import {templateDraft} from './smart-recipe-core.js';
import {TEMPLATES} from './recipe-reference-data.js';
const state=JSON.parse(fs.readFileSync(new URL('./data/fct-2013.json',import.meta.url),'utf8'));
test('Bangladesh booklet recipe cards preserve edible grams and do not attach FCT cooked results',()=>{
 assert.equal(EDITORIAL_RECIPES.length,3);
 assert.equal(new Set(EDITORIAL_RECIPES.map(x=>x.food_code)).size,3);
 for(const r of EDITORIAL_RECIPES){
   assert.equal(r.referenceOnly,true);
   assert.equal(r.yield_factor,null);
   assert(!TEMPLATES.some(x=>x.food_code===r.food_code));
   assert.match(r.source_url,/^https:\/\/www\.fao\.org\/.+#page=\d+$/);
   const lines=templateDraft(r,state);
   assert.equal(lines.length,r.ingredients.length);
   for(let i=0;i<lines.length;i++){
     assert.equal(lines[i].grams,r.ingredients[i].weight_g);
     assert.equal(lines[i].code,r.ingredients[i].mapped_food_code??'');
   }
   assert(lines.some(x=>!x.code),'Ambiguous ingredients must require review');
 }
 assert(!templateDraft(EDITORIAL_RECIPES[0],state).some(x=>x.code==='14_0010'),'Drained soaking water must not become an edible ingredient');
 const vegetable=templateDraft(EDITORIAL_RECIPES[1],state);
 assert.equal(vegetable.find(x=>x.code==='14_0010').grams,300);
 assert.equal(templateDraft(EDITORIAL_RECIPES[2],state).find(x=>x.code==='14_0010').grams,165);
});
