import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {childRecipeReviewSignature} from './child-programme-adapter.js';
import {childGroupMenuSources,createChildGroupMenuPreview} from './child-group-menu-ui.js';

const read=f=>JSON.parse(readFileSync(new URL('./data/'+f,import.meta.url),'utf8'));
const state=read('fct-2013.json'),sources=childGroupMenuSources(state);
const cohorts=[{id:'a',label:'Group A',band:'6-8',count:3,breastfeeding:'yes'},{id:'b',label:'Group B',band:'24-35',count:2,breastfeeding:'unknown'}];
const source=id=>sources.find(s=>s.entryId===id);
const row=(cohortId,entryId,grams,day,slot,texture='mashed')=>({cohortId,entryId,grams,day,slot,texture,reviewed:true,recipeSignature:childRecipeReviewSignature(source(entryId).recipe)});
const rows=[row('a','food:01_0037',50,1,'lunch'),row('b','food:01_0037',80,1,'lunch','reviewed-family'),row('b','food:08_0004',20,7,'snack')];
const input={start:'2026-12-26',cohorts,rows,sources,confirmed:true};
const checkOptions=(x,code)=>assert.throws(()=>createChildGroupMenuPreview(state,[],{...input,...x}),e=>e.groupMenuCode===code);
test('multiple anonymous child groups use the same canonical recipe density with distinct portions/dates',()=>{
 const result=createChildGroupMenuPreview(state,[],input);
 assert.equal(result.kind,'child-menu-scenario');
 assert.equal(result.plannedOnly,true);
 assert.deepEqual(result.dates,['2026-12-26','2027-01-01']);
 assert.deepEqual(result.rows.map(x=>x.groupG),[150,160,40]);
 assert.deepEqual(result.rows.map(x=>Math.round(x.perChildKcal*10)/10),[54.5,87.2,19]);
 for(const k of ['purchase','calendar','transactions','operations','serving'])assert.ok(!(k in result));
});
test('common safety, evidence and date gates do not allow infant formulas, mismatched textures or unreviewed input',()=>{
 checkOptions({confirmed:false},'cohort-review');
 checkOptions({cohorts:[{...cohorts[0],band:'0-5'},cohorts[1]]},'cohorts');
 checkOptions({cohorts:[{...cohorts[0],breastfeeding:'unknown'},cohorts[1]]},'breastfeeding');
 checkOptions({rows:[{...rows[0],texture:'reviewed-family'},rows[1]]},'food-review');
 checkOptions({rows:[{...rows[0],reviewed:false},rows[1]]},'food-review');
 checkOptions({rows:[...rows,rows[0]]},'duplicate');
 checkOptions({rows:[rows[0]]},'missing-group');
 checkOptions({start:'2026-02-29'},'date');
 checkOptions({rows:[rows[0],{...rows[1],day:8}]},'date');
});
test('changed recipes are rejected and curated foods do not silently substitute raw or missing preparation',()=>{
 const changed=structuredClone(sources);
 changed.find(x=>x.entryId==='food:01_0037').recipe.ingredients[0].grams=200;
 checkOptions({sources:changed},'changed-recipe');
 assert.ok(!sources.some(x=>x.entryId==='food:01_0012'));
 const missing={...state,foods:state.foods.filter(x=>x.code!=='01_0037')};
 assert.ok(!childGroupMenuSources(missing).some(x=>x.entryId==='food:01_0037'));
});
