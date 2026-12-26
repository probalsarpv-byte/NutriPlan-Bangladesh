import {prepareGuidelineRecipe,guidelineInputSignature} from './guideline-recipe-core.js';
import {GUIDELINE_RECIPE_FACTS} from './guideline-recipe-data.js';

/** The recall numerator is what was eaten. Only usable cooked-weight bases
 * may supply the denominator; a free-text custom factor alone is insufficient. */
export function recallRecipeYield(state,recipe,profiles,analysis){
 const grams=analysis?.finalWeight,info=analysis?.yieldInfo;
 const unknown={kind:'unresolved',grams:null};
 if(!Number.isFinite(grams)||grams<=0||!info)return unknown;
 const kinds={measured:'measured','kitchen_estimate':'kitchen-estimate','fct_template':'fct-estimate','fct_single':'fct-estimate','no_cooking':'edible-assembly'};
 if(Object.hasOwn(kinds,info.kind))return {kind:kinds[info.kind],grams};
 if(info.kind!=='documented_factor'||!recipe.guidelineReference?.id)return unknown;
 // Compare against the current canonical source snapshot, not the saved
 // reference label alone: a copied label cannot bless an adapted recipe.
 try{
  const source=prepareGuidelineRecipe(recipe.guidelineReference.id,state,profiles??[]);
  const expected=source.draft?.guidelineReference;
  if(expected&&!source.missing.length&&expected.sourceURL===recipe.guidelineReference.sourceURL&&
     expected.signature===guidelineInputSignature(recipe.ingredients,recipe.cookingProtocol)&&
     Math.abs(grams-expected.referenceCookedG)<1e-7)return {kind:'guideline-estimate',grams};
 }catch{}
 return unknown;
}

/** Keep the canonical source scope and selected ID; searching never chooses it. */
export function findRecallSources(items,query,{limit=30,selected=''}={}){
 const key=x=>String(x??'').normalize('NFKC').toLocaleLowerCase().trim();
 const terms=key(query).split(/\s+/).filter(Boolean);
 const matches=terms.length?items.filter(([id,label,aliases])=>terms.every(q=>key(id+' '+label+' '+(aliases??'')).includes(q))).slice(0,limit):items;
 const current=selected&&items.find(([id])=>id===selected);
 return current&&!matches.some(([id])=>id===selected)?[current,...matches]:matches;
}

/** Display-only meal subtotals derived from rows already included in the daily
 * total. Never re-add them to the daily total or turn absent values into zero. */
export function summarizeRecallMeals(rows,occasions,keys){
 return occasions.flatMap(occasion=>{
  const meal=rows.filter(x=>x.occasion===occasion);
  if(!meal.length)return [];
  const nutrients=Object.fromEntries(keys.map(key=>{
   const known=meal.map(x=>x.nutrients[key]?.amount).filter(Number.isFinite);
   return [key,{subtotal:known.length?known.reduce((a,b)=>a+b,0):null,missing:meal.length-known.length}];
  }));
  return [{occasion,nutrients}];
 });
}


export function recallGuidelineRecipe(state,id,profiles,lang='en'){
 const sourceId=String(id??'');
 if(!sourceId.startsWith('guideline:'))return null;
 try{
  const p=prepareGuidelineRecipe(sourceId.slice('guideline:'.length),state,profiles??[],{lang});
  return p.draft&&!p.missing.length?{id:sourceId,recipe:p.draft,aliases:p.fact.en+' '+p.fact.bn}:null;
 }catch{return null;}
}
export function recallGuidelineRecipes(state,profiles,lang='en'){
 return GUIDELINE_RECIPE_FACTS.map(f=>recallGuidelineRecipe(state,'guideline:'+f.id,profiles,lang)).filter(Boolean);
}
