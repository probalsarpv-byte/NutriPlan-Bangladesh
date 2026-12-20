import {GUIDELINE_RECIPE_FACTS,RECIPE_BOOK} from './guideline-recipe-data.js';
import {analyzeRecipe} from './recipe-core.js';
import {suggestedProfile} from './smart-recipe-core.js';

export function guidelineInputSignature(ingredients,protocol){
 return JSON.stringify([ingredients.map(i=>[i.code,i.grams,i.basis,i.mode,i.profile||'',i.cookingMethod||'',i.epOverride??null,i.purchaseState||'']),protocol?.method??null,protocol?.liquid??null,protocol?.setup??'']);
}

export function enforceGuidelineYield(recipe,ref){
 if(!ref)return recipe;
 const original=ref.referenceCookedG/ref.inputG;
 const stale=guidelineInputSignature(recipe.ingredients,recipe.cookingProtocol)!==ref.signature;
 return stale&&recipe.yieldMode==='factor'&&Number.isFinite(recipe.yieldFactor)&&Math.abs(recipe.yieldFactor-original)<1e-10
  ?{...recipe,yieldMode:'none',yieldFactor:null,yieldSource:''}:recipe;
}

export function prepareGuidelineRecipe(id,state,profiles,{lang='en'}={}){
 const fact=GUIDELINE_RECIPE_FACTS.find(x=>x.id===id);
 if(!fact)throw Error('Unknown guideline recipe');
 if(!Array.isArray(state?.foods)||!state.foods.length)throw Error('Food database not ready');
 const foods=new Map(state.foods.map(f=>[f.code,f])), preparedRows=fact.rows.filter(r=>r.usage!=='discard');
 const ingredients=preparedRows.map(r=>{
  const food=foods.get(r.code),code=food?.code??'',isWater=r.code==='14_0010';
  const cookingMethod=isWater||fact.dryBasis?'as_is':fact.method==='mixed'?'mixed':fact.method==='fry'?'fry':'boil';
  const profile=isWater?null:suggestedProfile(food,cookingMethod);
  return {code,sourceName:lang==='bn'?r.bn:r.en,grams:r.g,basis:'edible',cookingMethod,mode:isWater||fact.dryBasis?'as_is':profile?'retention':'unadjusted',profile:profile||''};
 });
 const ingredientSumG=fact.rows.reduce((n,r)=>n+r.g,0),discardedWaterG=fact.rows.filter(x=>x.usage==='discard').reduce((n,r)=>n+r.g,0),inputG=ingredientSumG-discardedWaterG;
 const publishedURL=RECIPE_BOOK+'#page='+fact.page;
 const cookingProtocol=fact.dryBasis?null:{method:fact.method,liquid:['mixed','fry'].includes(fact.method)?'unknown':'kept',setup:'Guideline booklet reference; recipe-table edible gram model.'};
 const outputG=fact.cookedG??inputG;
 const data={id:fact.id,sourceURL:publishedURL,referenceCookedG:outputG,inputG,signature:guidelineInputSignature(ingredients,cookingProtocol)};
 const draft={name:lang==='bn'?fact.bn:fact.en,mealCategory:'any',ingredients,cookingProtocol,yieldMode:'factor',yieldFactor:outputG/inputG,
  yieldSource:(fact.dryBasis?'Illustrative dry input basis; no cooked yield: ':fact.issue?'Reported output for an inconsistent source formulation: ':'Source batch output '+fact.cookedG+' g: ')+publishedURL,
  servings:fact.servings,portion:null,macroPolicy:'automatic_kept',guidelineReference:data};
 const missing=ingredients.filter(x=>!x.code).map(x=>x.sourceName);
 // Unmapped ingredient weight remains in full input and final mass; report known subtotal only.
 const mapped=ingredients.filter(x=>x.code);
 const knownInputG=mapped.reduce((n,x)=>n+x.grams,0);
 const result=mapped.length?analyzeRecipe(state,{...draft,ingredients:mapped,yieldFactor:outputG/knownInputG},profiles):null;
 return {fact,ingredientSumG,inputG,discardedWaterG,missing,draft:fact.issue||fact.dryBasis?null:draft,result,sourceURL:publishedURL,knownInputG};
}
