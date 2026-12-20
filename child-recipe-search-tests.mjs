import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {createLocalChildRecipeRecord,getChildRecipeSource,listChildRecipeSources,isLocalChildRecipeRecord} from './child-recipe-library.js';
import {evaluateChildRecipeCompatibility} from './child-recipe-compatibility.js';
import {createChildRecipeSearch} from './child-recipe-search.js';
import {childRecipeReviewSignature as signature} from './child-programme-adapter.js';
const read=n=>JSON.parse(fs.readFileSync(new URL('./data/'+n,import.meta.url),'utf8'));
const foodState=read('fct-2013.json'),profiles=read('retention-factors.json');
const dt='2026-12-20',rice={name:'Synthetic rice fixture',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'as_is'}],yieldMode:'measured',yieldSource:'Synthesized QA; not food advice',cookedWeight:200};
const g={kind:'child-cohort',id:'a',label:'Synthetic group A',count:4,minAgeMonths:6,maxAgeMonths:8,sex:'F',breastfeeding:'yes',eligibility:'preventive_eligible',eligibilityRecordRef:'QA-fixture'};
const extra={cohortId:'a',feedingReadiness:'confirmed',swallowingConcern:'no',knownAllergens:[]};
const rev=(recipe,recipeId='r',more={})=>({date:dt,recipeId,recipeSignature:signature(recipe),cohortId:'a',userConfirmed:true,chokingChecked:true,texture:'mashed',allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true,crossContactChecked:true,particleSizeChecked:true,portionReviewed:true,feedingStatusReviewed:true,preparation:'direct',...more});
const fact=(code,more={})=>({code,status:'reviewed',sourceRef:'synthetic ingredient sheet',allergens:[],honey:false,addedSugar:false,ageRestricted:false,hardRoundStickyOrBones:false,...more});
const facts=[fact('01_0012')];
const alloc=(grams=50,review=rev(rice))=>({cohortId:'a',mode:'reviewed-grams',grams,review});
const base={id:'child_QA',name:'Synthetic fixture programme',kind:'child-programme',schema:1,groups:[g],recipes:[{id:'r',recipe:rice}],dates:[dt],meals:[{date:dt,slot:'lunch',dishes:[{recipeId:'r',allocations:[alloc()],buffer:0}]}]};
const grant=()=>({receiptId:'synthetic-test-only',permitted:true,screeningCurrent:true,preventiveEligible:true,referralClear:true,exactRecipeAndPortionsReviewed:true,feasibilityReviewed:true,planScopeReviewed:true,secondaryConstraintsReviewed:true});
const portion=(id='changed',grams=100)=>({id,kind:'portion',recipeId:'r',date:dt,slot:'lunch',cohortId:'a',newAllocation:alloc(grams)});
const opts={foodState,profiles,plan:base,date:dt,cohortId:'a',scope:'complementary_food',keys:['energy_kcal'],
 bounds:{maxEnergyKcalPerCohortDay:230,maxGramsPerPortion:130,maxTotalPurchaseG:400,secondary:[{key:'protein_g',max:100}],policyRef:'Synthetic reviewed operational limits'},
 cohortSafety:[extra],ingredientFacts:facts,edits:[portion()]};
const record=(id,recipe=rice,more={})=>createLocalChildRecipeRecord({id,kind:'user',recipe,rights:'locally-authored-no-third-party-copy',...more});
const evalRec=(p={})=>evaluateChildRecipeCompatibility({recipe:rice,cohort:{...g,...extra},review:rev(rice),ingredientFacts:facts,...p});

test('primary source lineage is stable, link-only, and never silently becomes an import',()=>{
 const sources=listChildRecipeSources();
 assert.ok(sources.length>=6&&Object.isFrozen(sources)&&Object.isFrozen(sources[1].source));
 assert.equal(new Set(sources.map(r=>r.id)).size,sources.length);
 assert.ok(sources.every(r=>r.recipe===null&&r.density===null&&r.source.rights));
 assert.equal(getChildRecipeSource('fao-bbf-vegetable-khichuri').parentId,'fao-bbf-complementary-booklet');
 assert.ok(sources.filter(r=>r.parentId).every(r=>getChildRecipeSource(r.parentId)));
 assert.equal(evalRec({sourceId:'fao-bbf-vegetable-khichuri'}).eligible,false);
 assert.throws(()=>record('fao-bbf-vegetable-khichuri'),/invalid-local/);
 assert.throws(()=>record('foreign',rice,{rights:'available-online'}),/rights/);
});
test('private immutable local provenance and exact adaptation parent',()=>{
 const p=record('my-local'); const r=record('changed',rice,{kind:'adapted',parent:p});
 assert.ok(isLocalChildRecipeRecord(r));assert.equal(r.parentId,p.id);assert.deepEqual(r.lineage,[p.id]);
 assert.throws(()=>{r.recipe.ingredients[0].grams=99;},TypeError);
 assert.throws(()=>record('mine',rice,{kind:'adapted',parent:{...p}}),/parent/);
 assert.equal(evalRec({record:{...p}}).eligible,false);
 assert.equal(evalRec({record:p,recipe:{...rice,cookedWeight:999}}).eligible,false);
});
test('all five dispositions, independently reviewed exact parent, and no clinical certification',()=>{
 assert.equal(evalRec().level,'direct');
 for(const p of ['texture-preparation','same-base-modification','separate-preparation']){
  const candidate={...rice,name:'Other reviewed synthetic form'},review=rev(candidate,'x',{preparation:p,parentSignature:signature(rice)});
  assert.equal(evalRec({recipe:candidate,parentRecipe:rice,review}).level,p);
  if(p!=='separate-preparation')assert.equal(evalRec({recipe:candidate,review}).level,'unresolved');
 }
 for(const x of [
  {cohort:{...g,...extra,minAgeMonths:5}},
  {cohort:{...g,...extra,maxAgeMonths:9}},
  {cohort:{...g,...extra,breastfeeding:'unknown'}},
  {cohort:{...g,...extra,swallowingConcern:'unknown'}},
  {cohort:{...g,...extra,knownAllergens:undefined}},
  {review:rev(rice,'r',{texture:'reviewed-family'})},
  {review:rev(rice,'r',{crossContactChecked:false})},
  {ingredientFacts:[]}
 ])assert.equal(evalRec(x).eligible,false);
 assert.equal(evalRec().foodSafetyCertified,false);
});
test('secondary ingredient allergens, honey, choking, unknown flags, and cycles fail closed',()=>{
 for(const [inner,reason] of [
  [fact('nested',{allergens:['peanut']}),'known-allergen-overlap'],
  [fact('nested',{honey:true}),'honey-under-twelve-months'],
  [fact('nested',{hardRoundStickyOrBones:true}),'residual-choking-hazard'],
  [fact('nested',{addedSugar:true}),'added-sugar-under-two-policy'],
  [fact('nested',{addedSugar:undefined}),'ingredient-evidence-incomplete'],
  [fact('nested',{components:['01_0012']}),'ingredient-structure-unresolved'],
 ])assert.ok(evalRec({cohort:{...g,...extra,knownAllergens:['peanut']},ingredientFacts:[fact('01_0012',{composite:true,components:['nested']}),inner]}).blocks.includes(reason));
});
test('allergen case, broad ingredient labels and reviewed specific restrictions do not bypass the hold',()=>{
 const chk=(known,actual)=>evalRec({cohort:{...g,...extra,knownAllergens:[known]},ingredientFacts:[fact('01_0012',{allergens:[actual]})]});
 for(const [known,actual] of [['Peanut','groundnuts'],['almond','Tree_Nuts'],['tree-nut','cashew'],['Shellfish','shrimp']])
  assert.ok(chk(known,actual).blocks.includes('known-allergen-overlap'));
});
test('trusted reviewer, canonical portion and side-dish recalculation, independent compare and no mutation',()=>{
 assert.throws(()=>createChildRecipeSearch(),/trusted-reviewer-required/);
 assert.equal(createChildRecipeSearch({authorize:()=>({permitted:true})})(opts).status,'safety-blocked');
 const foodBefore=JSON.stringify(foodState),before=JSON.stringify(opts);
 const x=createChildRecipeSearch({authorize:grant})(opts);
 assert.equal(x.status,'partial',JSON.stringify(x));
 assert.equal(x.baseline[0].planned,86);assert.equal(x.winners[0].values[0].planned,172);
 assert.equal(x.winners[0].cookedDetails[0].cookedBatchGrams,200);
 assert.ok(x.winners[0].knownTotalPurchaseG>0&&x.applied===false);
 assert.equal(JSON.stringify(opts),before);assert.equal(JSON.stringify(foodState),foodBefore);
 assert.ok(Object.isFrozen(x)&&Object.isFrozen(x.winners[0].values));
 const second={...rice,name:'Added local draft QA',cookedWeight:160},rr=record('extra-local',second);
 const adding={...portion('side'),kind:'side-dish',newRecipeId:'side',recipeRecord:rr,newAllocation:alloc(50,rev(second,'side'))};
 const y=createChildRecipeSearch({authorize:grant})({...opts,edits:[adding]});
 assert.equal(y.status,'partial',JSON.stringify(y));
 assert.equal(y.winners[0].values[0].planned,193.5);
 assert.deepEqual(y.winners[0].cookedDetails.map(x=>x.cookedBatchGrams),[200,160]);
});
test('no new ingredients or shortages hidden, limits validated and search never claims all options',()=>{
 const search=createChildRecipeSearch({authorize:grant});
 assert.equal(search({...opts,bounds:{...opts.bounds,secondary:[]}}).status,'review');
 assert.equal(search({...opts,bounds:{...opts.bounds,maxGramsPerPortion:60}}).status,'infeasible');
 assert.equal(search({...opts,edits:[portion('tiny',25)]}).status,'infeasible');
 assert.equal(search({...opts,cohortSafety:[{...extra,swallowingConcern:'yes'}]}).status,'safety-blocked');
 assert.equal(search({...opts,edits:Array.from({length:13},(_,i)=>portion('x'+i,70+i))}).status,'search-limited');
 const missing={...rice,name:'Unknown recipe fixture',ingredients:[{...rice.ingredients[0],code:'not_in_fct'}]};
 const edit={...portion('bad'),kind:'replacement',newRecipeId:'new',recipeRecord:record('bad-local',missing),newAllocation:alloc(100,rev(missing,'new'))};
 assert.equal(search({...opts,edits:[edit],ingredientFacts:[...facts,fact('not_in_fct')]}).status,'incomplete');
 assert.equal(createChildRecipeSearch({authorize:x=>({...grant(),receiptId:x.kind})})(opts).status,'review');
});
test('replacement, additions and exact-parent texture variations use their actual cooked yields',()=>{
 const search=createChildRecipeSearch({authorize:grant});
 const src=record('base-parent'),r={...rice,name:'Synthetic retest after preparation',cookedWeight:150};
 const rr=record('after-preparation',r,{kind:'adapted',parent:src});
 const tReview=rev(r,'new',{preparation:'texture-preparation',parentSignature:signature(rice)});
 const x={...portion('prepared'),kind:'texture',newRecipeId:'new',recipeRecord:rr,parentRecord:src,newAllocation:alloc(50,tReview)};
 const y=search({...opts,edits:[x]});
 assert.equal(y.status,'partial',JSON.stringify(y));
 assert.ok(Math.abs(y.winners[0].values[0].planned-(344/3))<1e-6);
 assert.equal(y.winners[0].cookedDetails[0].cookedBatchGrams,150);
 const z={...x,id:'changed',kind:'replacement',parentRecord:undefined,newAllocation:alloc(70,rev(r,'new'))};
 assert.ok(search({...opts,edits:[z]}).winners.length);
 const add={...z,id:'extra',kind:'addition',newAllocation:alloc(50,rev(r,'new'))};
 assert.equal(search({...opts,edits:[add]}).status,'valid');
 assert.equal(search({...opts,edits:[{...z,kind:'split'}]}).status,'infeasible');
 const secondary=search({...opts,bounds:{...opts.bounds,secondary:[{key:'protein_g',max:3}]}});
 assert.ok(secondary.rejected.some(c=>c.reasons.includes('above-reviewed-secondary-bound')));
});
