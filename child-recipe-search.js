// Bounded preventive planning only; no automated clinical correction, inventory or plan writes.
import {childRecipeReviewSignature,previewChildProgramme,reviewChildProgramme} from './child-programme-adapter.js';
import {CHILD_REQUIREMENT_MANIFEST} from './child-requirements-core.js';
import {evaluateChildRecipeCompatibility} from './child-recipe-compatibility.js';
import {freezeChildRecipeValue,isLocalChildRecipeRecord} from './child-recipe-library.js';
export const CHILD_RECIPE_SEARCH_LIMITS=Object.freeze({candidates:12,offeredEdits:60,dates:7,dishes:60,allocationRows:180});
const validEdits=['portion','replacement','addition','side-dish','texture','split'];
const units={energy_kcal:'kcal',protein_g:'g',fibre_g:'g',iron_mg:'mg',zinc_mg:'mg',calcium_mg:'mg',sodium_mg:'mg'};
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,90}$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const qty=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const pos=x=>qty(x)&&x>0;
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=200;
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const ordered=(a,b)=>a<b?-1:a>b?1:0;
const reject=(code,status)=>{throw Object.assign(Error(code),{searchCode:code,status});};
const knownRefs=new Map(CHILD_REQUIREMENT_MANIFEST.map(x=>[x.id,x]));
const limits=CHILD_RECIPE_SEARCH_LIMITS;
const signature=childRecipeReviewSignature;

function exactReceipt(authorize,subject){
 let r;
 try{r=authorize(freezeChildRecipeValue(structuredClone(subject)));}
 catch{reject('trusted-review-unavailable','unresolved');}
 if(!r||typeof r.then==='function'||r.permitted!==true||r.screeningCurrent!==true||r.preventiveEligible!==true||r.referralClear!==true)reject('fresh-trusted-review-required','safety-blocked');
 if(r.exactRecipeAndPortionsReviewed!==true||r.feasibilityReviewed!==true||r.planScopeReviewed!==true||r.secondaryConstraintsReviewed!==true||!id(r.receiptId))reject('exact-clinical-and-operational-review-required','review');
 return r.receiptId;
}
function boundPlan(plan){
 if(!Array.isArray(plan?.dates)||plan.dates.length<1||plan.dates.length>limits.dates||!Array.isArray(plan.meals)||plan.meals.length<1||plan.meals.length>limits.dishes||!Array.isArray(plan.recipes)||plan.recipes.length<1||plan.recipes.length>limits.dishes)
  reject('plan-outside-bounded-search','search-limited');
 if(plan.groups?.length>30)reject('plan-outside-bounded-search','search-limited');
 let dishes=0,rows=0;
 for(const meal of plan.meals){if(!Array.isArray(meal?.dishes))reject('menu-structure-incomplete','incomplete');dishes+=meal.dishes.length;
  for(const d of meal.dishes){if(!Array.isArray(d?.allocations))reject('menu-structure-incomplete','incomplete');rows+=d.allocations.length;}}
 if(dishes>limits.dishes||rows>limits.allocationRows)reject('plan-outside-bounded-search','search-limited');
}
function appendRecipe(plan,edit){
 if(!id(edit.newRecipeId)||plan.recipes.some(x=>x.id===edit.newRecipeId)||!isLocalChildRecipeRecord(edit.recipeRecord))
  reject('new-recipe-requires-an-exact-local-provenance-record','unresolved');
 plan.recipes.push({id:edit.newRecipeId,recipe:structuredClone(edit.recipeRecord.recipe)});
}
function applyEdit(base,e){
 const p=structuredClone(base);
 if(!validEdits.includes(e.kind)||!day(e.date)||!id(e.slot)||!id(e.cohortId))reject('invalid-candidate-edits','incomplete');
 const m=p.meals.find(a=>a.date===e.date&&a.slot===e.slot);
 if(!m)reject('unreviewed-meal-slot','review');
 const d=m.dishes.find(a=>a.recipeId===e.recipeId),old=d?.allocations.find(a=>a.cohortId===e.cohortId);
 const isAdd=e.kind==='addition'||e.kind==='side-dish';
 if(!isAdd&&!old)reject('unreviewed-baseline-allocation','review');
 const {newAllocation:a}=e;
 if(!a||a.cohortId!==e.cohortId||!pos(a.grams)||!a.review)reject('candidate-specific-portion-review-required','review');
 if(e.kind==='portion'){
  if(a.grams===old.grams||a.review.recipeId!==d.recipeId)reject('no-distinct-reviewed-portion','infeasible');
  d.allocations[d.allocations.indexOf(old)]=structuredClone(a);
 }else{
  appendRecipe(p,e);
  if(a.review.recipeId!==e.newRecipeId)reject('candidate-specific-portion-review-required','review');
  if(e.kind==='texture'){
   const before=p.recipes.find(r=>r.id===e.recipeId)?.recipe,after=e.recipeRecord.recipe;
   if(!before||e.recipeRecord.parentId!==e.parentRecord?.id||!isLocalChildRecipeRecord(e.parentRecord)||
     signature(e.parentRecord.recipe)!==signature(before)||!same(before.ingredients,after.ingredients)||a.grams!==old.grams||
     a.review.preparation!=='texture-preparation'||a.review.parentSignature!==signature(before)||signature(before)===signature(after))
     reject('texture-change-not-an-exact-parent-adaptation','review');
  }
  if(e.kind==='split'&&d.allocations.length<2)reject('no-shared-allocation-to-split','infeasible');
  if(e.kind==='split'&&!['same-base-modification','separate-preparation'].includes(a.review.preparation))reject('split-preparation-route-unresolved','review');
  if(!isAdd){d.allocations=d.allocations.filter(x=>x.cohortId!==e.cohortId);if(!d.allocations.length)m.dishes=m.dishes.filter(x=>x!==d);}
  m.dishes.push({recipeId:e.newRecipeId,buffer:isAdd?0:d.buffer,allocations:[structuredClone(a)]});
 }
 return p;
}
function secondary(plan,opts,edited){
 const cohorts=opts.cohortSafety;
 for(const meal of plan.meals)for(const dish of meal.dishes)for(const a of dish.allocations){
  const c=plan.groups.find(g=>g.id===a.cohortId),extra=cohorts.find(g=>g?.cohortId===a.cohortId);
  if(!c||!extra)reject('cohort-safety-information-missing','unresolved');
  const recipe=plan.recipes.find(x=>x.id===dish.recipeId)?.recipe;
  const matchingRecord=edited?.newRecipeId===dish.recipeId?edited.recipeRecord:undefined;
  const parentRecipe=edited?.newRecipeId===dish.recipeId?edited.parentRecord?.recipe:undefined;
  const parentForReview=a.review.parentSignature?plan.recipes.find(x=>signature(x.recipe)===a.review.parentSignature)?.recipe??parentRecipe:undefined;
  const outcome=evaluateChildRecipeCompatibility({record:matchingRecord,recipe,
   cohort:{...c,feedingReadiness:extra.feedingReadiness,swallowingConcern:extra.swallowingConcern,knownAllergens:extra.knownAllergens},
   review:a.review,ingredientFacts:opts.ingredientFacts,parentRecipe:parentForReview});
  if(!outcome.eligible)reject(outcome.blocks.join('|'),'safety-blocked');
  if(!pos(a.grams)||a.grams>opts.bounds.maxGramsPerPortion)reject('portion-above-reviewed-capacity','infeasible');
 }
}
function calc(state,profiles,plan,opts,edit){
 boundPlan(plan);
 secondary(plan,opts,edit);
 let preview,reviewed;
 try{preview=previewChildProgramme(state,profiles,plan);reviewed=reviewChildProgramme(state,profiles,plan,preview,{confirmed:true});}
 catch{reject('canonical-cooked-calculation-incomplete','incomplete');}
 if(!reviewed.details.length||reviewed.details.some(d=>!pos(d.cookedBatchGrams)))reject('cooked-yield-unresolved','incomplete');
 if(reviewed.purchase.some(x=>!qty(x.purchase_g)))reject('canonical-purchase-quantity-unresolved','incomplete');
 const gross=reviewed.purchase.reduce((a,x)=>a+x.purchase_g,0);
 if(gross>opts.bounds.maxTotalPurchaseG)reject('purchase-above-reviewed-capacity','infeasible');
 const keys=[...new Set(['energy_kcal',...opts.keys,...opts.bounds.secondary.map(v=>v.key)])];
 const composed=[];
 for(const date of reviewed.feedingDays){
  const dd=reviewed.details.filter(x=>x.date===date);
  for(const cohortId of new Set(dd.flatMap(d=>d.rows.map(r=>r.groupId)))){
   const parts=dd.flatMap(d=>d.rows.filter(r=>r.groupId===cohortId).map(r=>({dish:d,portion:r})));
   const totals={};
   for(const k of keys){
    const xs=parts.map(({dish})=>{
     const nutrient=dish.density.find(n=>n.key===k),amount=nutrient?.portions.find(p=>p.groupId===cohortId)?.amount;
     return nutrient?.unit===units[k]&&nutrient.status==='complete'&&!nutrient.estimated&&nutrient.provenance?.length&&qty(amount)?amount:null;
    });
    totals[k]=xs.some(x=>x===null)?null:xs.reduce((a,b)=>a+b,0);
   }
   const upper=opts.bounds.maxEnergyKcalPerCohortDay;
   if(!qty(totals.energy_kcal))reject('energy-composition-incomplete','incomplete');
   if(totals.energy_kcal>upper)reject('energy-above-reviewed-operational-bound','infeasible');
   for(const s of opts.bounds.secondary){
    if(!qty(totals[s.key]))reject('selected-secondary-composition-incomplete','incomplete');
    if(totals[s.key]>s.max)reject('above-reviewed-secondary-bound','infeasible');
   }
   composed.push({date,cohortId,parts,totals});
  }
 }
 const row=composed.find(x=>x.cohortId===opts.cohortId&&x.date===opts.date);
 if(!row||new Set(row.parts.map(x=>x.dish.slot)).size!==new Set(plan.meals.filter(m=>m.date===opts.date).map(m=>m.slot)).size)reject('selected-cohort-full-day-incomplete','incomplete');
 const values=opts.keys.map(key=>{
  const references=row.parts.map(({portion})=>opts.scope==='complementary_food'?portion.complementaryEnergyReference:portion.wholeDietReferences?.[key]);
  const r=knownRefs.get(references[0]?.id);
  const basis=opts.scope==='complementary_food'?'daily_complementary_food':'daily_total_diet';
  if(!r||r.key!==key||r.basis!==basis||!pos(r.range?.[0])||r.range?.[0]!==r.range?.[1]||references.some(x=>x?.id!==r.id))reject('applicable-source-comparison-unresolved','unresolved');
  const planned=row.totals[key];
  return {key,planned,operationalEnergyKcal:row.totals.energy_kcal,unit:units[key],referenceId:r.id,target:r.range[0],gap:planned===null?null:Math.max(0,r.range[0]-planned),abovePlanningReference:planned===null?null:Math.max(0,planned-r.range[0])};
 });
 return {reviewed,values,knownTotalPurchaseG:gross};
}
function checkSearch(o){
 if(!day(o?.date)||!id(o.cohortId)||!['complementary_food','whole_diet'].includes(o.scope)||!Array.isArray(o.keys)||!o.keys.length||o.keys.length>6||new Set(o.keys).size!==o.keys.length||!o.keys.every(k=>Object.hasOwn(units,k)&&k!=='sodium_mg')||
  o.scope==='complementary_food'&&(o.keys.length!==1||o.keys[0]!=='energy_kcal')||o.scope==='whole_diet'&&o.keys.includes('energy_kcal'))reject('daily-source-comparison-scope-unresolved','unresolved');
 const b=o.bounds;
 if(!b||!pos(b.maxEnergyKcalPerCohortDay)||!pos(b.maxGramsPerPortion)||!pos(b.maxTotalPurchaseG)||!text(b.policyRef)||!Array.isArray(b.secondary)||!b.secondary.length||b.secondary.length>5||new Set(b.secondary.map(x=>x?.key)).size!==b.secondary.length||
  !b.secondary.every(x=>x?.key!=='energy_kcal'&&Object.hasOwn(units,x?.key)&&pos(x.max)))reject('reviewed-operational-and-secondary-constraints-required','review');
 if(!Array.isArray(o.cohortSafety)||o.cohortSafety.length>30||new Set(o.cohortSafety.map(x=>x?.cohortId)).size!==o.cohortSafety.length||!Array.isArray(o.ingredientFacts)||
    !Array.isArray(o.edits)||!o.edits.length||!o.edits.every(x=>id(x?.id))||new Set(o.edits.map(a=>a.id)).size!==o.edits.length)reject('candidate-or-safety-input-incomplete','incomplete');
 if(o.edits.length>limits.offeredEdits)reject('candidate-input-limit','search-limited');
}
const unresolved=e=>({status:e?.status??'incomplete',reasons:[e?.searchCode??'calculation-unavailable']});
/** Inject an independent trusted review service; never bind a checkbox to authorize(). This search
 * accepts one explicit edit per trial and does not apply or persist changes. All allocations are
 * re-evaluated and each trial is recomputed by the canonical programme/food engines. */
export function createChildRecipeSearch({authorize}={}){
 if(typeof authorize!=='function')throw Error('trusted-reviewer-required');
 return function search(o={}){
  const result={kind:'child-recipe-search',status:'unresolved',plannedOnly:true,applied:false,winners:[],rejected:[],
   searchComplete:false,baseline:null,reasons:[],limitation:'A bounded preventive review of supplied options, not a clinical correction, optimum or intake estimate.'};
  try{
   checkSearch(o);boundPlan(o.plan);
   const reviewContext={date:o.date,cohortId:o.cohortId,scope:o.scope,bounds:o.bounds,keys:o.keys,cohortSafety:o.cohortSafety,ingredientFacts:o.ingredientFacts};
   const baseReceipt=exactReceipt(authorize,{...reviewContext,kind:'baseline',plan:o.plan});
   const original=calc(o.foodState,o.profiles,o.plan,o);
   if(original.values.some(v=>v.gap===null))reject('baseline-selected-nutrient-incomplete','incomplete');
   result.baseline=original.values;
   const chosen=[...o.edits].sort((a,b)=>ordered(a.id,b.id)).slice(0,limits.candidates);
   for(const e of chosen){
    try{
     if(e.date!==o.date||e.cohortId!==o.cohortId)reject('outside-selected-cohort-day','review');
     const plan=applyEdit(o.plan,e);
     if(exactReceipt(authorize,{...reviewContext,kind:'candidate',plan,editId:e.id,editKind:e.kind})!==baseReceipt)
      reject('review-receipt-context-changed','review');
     const proposed=calc(o.foodState,o.profiles,plan,o,e);
     if(proposed.values.some(v=>v.gap===null))reject('candidate-selected-nutrient-incomplete','incomplete');
     if(proposed.values.some((v,i)=>v.referenceId!==original.values[i].referenceId||v.gap>original.values[i].gap+1e-9))reject('selected-gap-worsened-or-reference-changed','infeasible');
     const score=proposed.values.reduce((s,v,i)=>s+(original.values[i].gap-v.gap)/v.target,0);
     if(score<=1e-9)reject('no-selected-gap-improvement','infeasible');
     result.winners.push({id:e.id,editKind:e.kind,score,status:proposed.values.some(v=>v.gap>1e-9)?'partial':'valid',
      values:proposed.values,knownTotalPurchaseG:proposed.knownTotalPurchaseG,
      cookedDetails:proposed.reviewed.details.filter(d=>d.date===o.date).map(d=>({recipeId:d.recipeId,cookedBatchGrams:d.cookedBatchGrams,cookedYield:d.cookedYield}))});
    }catch(e2){result.rejected.push({id:e.id,...unresolved(e2)});}
   }
   result.winners.sort((a,b)=>b.score-a.score||ordered(a.id,b.id));
   result.searchComplete=chosen.length===o.edits.length;
   result.status=!result.searchComplete?'search-limited':result.winners.length?result.winners[0].status:
     ['safety-blocked','review','incomplete','unresolved','infeasible'].find(s=>result.rejected.some(r=>r.status===s))??'unresolved';
  }catch(e){Object.assign(result,unresolved(e));}
  return freezeChildRecipeValue(result);
 };
}
