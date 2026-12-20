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

test('group Calendar values feed canonical Production and Procurement, still no authoritative review',async()=>{
 const {childGroupOperationalPreviews,authorizeExactChildGroupOperations}=await import('./child-group-menu-ui.js');
 const scenario=createChildGroupMenuPreview(state,[],input);
 const p=childGroupOperationalPreviews(scenario);
 assert.deepEqual(p.production.map(x=>x.plannedProductionG),[310,40]);
 const rice=p.procurement.rows.find(x=>x.code==='01_0037');
 assert.equal(rice.edibleKg,.31);
 assert.equal(rice.grossKg,null);
 assert.equal(childGroupOperationalPreviews(scenario,{start:'2027-01-01'}).production.length,1);
 await assert.rejects(()=>authorizeExactChildGroupOperations(scenario),/no-independent-review/);
 await assert.rejects(()=>authorizeExactChildGroupOperations(scenario, async()=>({plan:{}})),/no-independent-review/);
});

test('only independently reviewed exact group programme can cross into canonical institution adapter',async()=>{
 const {authorizeExactChildGroupOperations}=await import('./child-group-menu-ui.js');
 const {reviewChildProgramme,previewChildProgramme}=await import('./child-programme-adapter.js');
 const {prepareChildInstitutionalReview}=await import('./child-unified-operations-core.js');
 const scenario=createChildGroupMenuPreview(state,[],{...input,programmeId:'child_synthetic_authority'});
 const source={registryRevision:2,screeningFrom:'2026-12-20',screeningTo:'2026-12-26',foodVersion:'synthetic',referenceVersion:'synthetic'};
 async function verifier({foodState,profiles,plan},wrong=false){
  plan.groups.forEach(g=>g.eligibilityRecordRef='selected-reviewed-assessments');
  if(wrong)plan.groups[0].count++;
  const reviewed=reviewChildProgramme(foodState,profiles,plan,previewChildProgramme(foodState,profiles,plan),{confirmed:true});
  return {plan,reviewed,source,verifyCurrent:()=>true};
 }
 const authoritative=await authorizeExactChildGroupOperations(scenario,verifier);
 const d=prepareChildInstitutionalReview(authoritative.input);
 assert.equal(d.programmeId,'child_synthetic_authority');
 await assert.rejects(()=>authorizeExactChildGroupOperations(scenario,x=>verifier(x,true)),/changed-approved-group/);
});

test('saved books have one exact child or general scope; old hybrid/unknown plans are quarantined',async()=>{
 const {operationsWorkspaceScope}=await import('./child-operations-scope.js');
 const age=(min,max,unit='months',type='child')=>({type,age:{min,max,unit}});
 const mixed=(...rows)=>({institutional:{kind:'mixed',reviews:rows.map(cohorts=>({plan:{cohorts}}))}});
 assert.equal(operationsWorkspaceScope({institutional:{kind:'child'}}),'child');
 assert.equal(operationsWorkspaceScope({institutional:{kind:'migrated-child'}}),'child');
 assert.equal(operationsWorkspaceScope(mixed([age(6,59),age(3,4,'years')])),'child');
 assert.equal(operationsWorkspaceScope(mixed([age(5,10,'years'),age(21,30,'years','adult')])),'general');
 assert.equal(operationsWorkspaceScope(mixed([age(6,59),age(21,30,'years','adult')])),'quarantine');
 assert.equal(operationsWorkspaceScope(mixed([age(59,60)])),'quarantine');
 assert.equal(operationsWorkspaceScope(mixed([age(6,59)],[age(60,120)])),'quarantine');
 assert.equal(operationsWorkspaceScope(mixed([])),'quarantine');
 assert.equal(operationsWorkspaceScope(mixed([age(1,2,'')])),'quarantine');
});


test('mapped guideline and saved manual recipes share exact group scope and canonical optional costs',async()=>{
 const {childGroupOperationalPreviews}=await import('./child-group-menu-ui.js');
 const profiles=read('retention-factors.json');
 const saved=[{id:'manual-rice',recipe:{name:'Manual rice',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'unadjusted'}],yieldMode:'measured',cookedWeight:200}}];
 const all=childGroupMenuSources(state,saved,'en',profiles);
 const guide=all.find(x=>x.entryId==='guideline:egg-suji');
 assert.equal(guide.minAgeMonths,24);
 assert.ok(!all.some(x=>x.entryId==='guideline:egg-khichuri'),'unmapped spice mixture must not be excluded silently');
 const make=(cohort,src)=>createChildGroupMenuPreview(state,profiles,{...input,cohorts:[cohort],sources:all,rows:[
  {entryId:src.entryId,cohortId:cohort.id,grams:50,day:1,slot:'lunch',texture:'mashed',reviewed:true,recipeSignature:childRecipeReviewSignature(src.recipe)}]});
 assert.throws(()=>make(cohorts[0],guide),/food-review/);
 assert.equal(childGroupOperationalPreviews(make(cohorts[1],guide)).production[0].plannedProductionG,100);
 const result=make(cohorts[1],all.find(x=>x.entryId==='recipe:manual-rice'));
 const dateKey='2026-12-26 – 2026-12-26';
 const priceOptions={budgetScope:'period',budgets:{[dateKey]:20}};
 const unpriced=childGroupOperationalPreviews(result,priceOptions).procurement;
 assert.equal(unpriced.gross.total,null);assert.equal(unpriced.comparisons[0].balance,null);
 const priced=childGroupOperationalPreviews(result,{...priceOptions,prices:{'01_0012':{price:100}}}).procurement;
 assert.equal(priced.gross.total,5);assert.equal(priced.comparisons[0].balance,15);
 assert.equal(priced.stockMode,false);
});
