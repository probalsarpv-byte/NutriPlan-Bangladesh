// Conservative preventive app policy, not an independent clinical decision or food safety certification.
import {getChildRecipeSource,freezeChildRecipeValue,isCanonicalChildRecipe,isLocalChildRecipeRecord} from './child-recipe-library.js';
import {childRecipeReviewSignature} from './child-programme-adapter.js';
export const CHILD_RECIPE_RULE_SOURCES=freezeChildRecipeValue({
 who:'https://www.who.int/publications/i/item/9789240081864',
 ndg:'https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf#page=60',
 choking:'https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/choking-hazards.html',
 limits:'https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/foods-and-drinks-to-avoid-or-limit.html',
 introduction:'https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-what-and-how-to-introduce-solid-foods.html'
});
const levels=['direct','texture-preparation','same-base-modification','separate-preparation'];
const stage=m=>m<9?0:m<12?1:m<24?2:3;
const textures=[['mashed'],['mashed','finely-chopped','reviewed-soft-finger-food'],['mashed','finely-chopped','reviewed-soft-finger-food','modified-family'],['mashed','finely-chopped','reviewed-soft-finger-food','modified-family','reviewed-family']];
const claimKeys=['chokingChecked','ageRestrictionsChecked','preparationChecked','allergenChecked','crossContactChecked','particleSizeChecked','portionReviewed','feedingStatusReviewed'];
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,90}$/.test(x);
const identities=x=>Array.isArray(x)&&x.length<=100&&x.every(id)&&new Set(x).size===x.length;
const signature=childRecipeReviewSignature;
const allergenKey=x=>x.toLowerCase().replace(/_/g,'-');
const aliases={peanuts:'peanut',groundnut:'peanut',groundnuts:'peanut',soybean:'soy',soya:'soy',eggs:'egg','dairy':'milk',
 'tree-nuts':'tree-nut',treenut:'tree-nut',shellfish:'shellfish',finfish:'fish'};
const parents={
 almond:'tree-nut',cashew:'tree-nut',hazelnut:'tree-nut',macadamia:'tree-nut',pecan:'tree-nut',
 pistachio:'tree-nut',walnut:'tree-nut','brazil-nut':'tree-nut',
 crustacean:'shellfish',mollusc:'shellfish',mollusk:'shellfish',shrimp:'shellfish',prawn:'shellfish',crab:'shellfish',
 salmon:'fish',tuna:'fish'
};
const label=k=>aliases[k]??k;
const conflicts=(a,b)=>{
 const x=label(allergenKey(a)),y=label(allergenKey(b));
 // Both directions: a broad label cannot be interpreted as clearance for a named member.
 return x===y||parents[x]===y||parents[y]===x;
};
const result=(level,blocks,ruleRefs,allergens)=>freezeChildRecipeValue({level,eligible:blocks.length===0,blocks,ruleRefs,
 allergens:blocks.length>0?null:[...allergens].sort(),foodSafetyCertified:false,clinicalDecision:false});
export function evaluateChildRecipeCompatibility({sourceId,record,recipe,cohort,review,ingredientFacts,parentRecipe}={}){
 const blocks=[],rules=new Set(),allergens=new Set();
 const hold=(reason,rule)=>{if(!blocks.includes(reason))blocks.push(reason);if(rule)rules.add(rule);};
 const p=review?.preparation;
 if(sourceId!==undefined){const src=getChildRecipeSource(sourceId);if(!src||src.status!=='ready'||!src.recipe||signature(src.recipe)!==signature(recipe))hold('source-not-approved-for-use','ndg');}
 if(record!==undefined&&(!isLocalChildRecipeRecord(record)||signature(record.recipe)!==signature(recipe)))hold('local-provenance-not-exact');
 if(!isCanonicalChildRecipe(recipe))hold('exact-canonical-recipe-unknown');
 const {minAgeMonths:min,maxAgeMonths:max,breastfeeding:bf,eligibility,feedingReadiness,swallowingConcern,knownAllergens}=cohort??{};
 if(!Number.isInteger(min)||!Number.isInteger(max)||min<6||max>228||min>max||stage(min)!==stage(max))hold('age-out-of-scope-or-mixed-stage','who');
 if(eligibility!=='preventive_eligible')hold('preventive-eligibility-not-confirmed','who');
 if(min<24&&!['yes','no'].includes(bf))hold('feeding-status-unknown','who');
 if(feedingReadiness!=='confirmed'||swallowingConcern!=='no')hold('feeding-readiness-or-swallowing-not-cleared','introduction');
 if(!identities(knownAllergens))hold('allergy-status-unknown','introduction');
 if(!levels.includes(p)||!review||review.recipeSignature!==signature(recipe)||claimKeys.some(k=>review[k]!==true))hold('exact-preparation-review-incomplete','choking');
 if(!textures[stage(min)]?.includes(review?.texture))hold('texture-not-in-reviewed-stage','choking');
 if((p==='texture-preparation'||p==='same-base-modification')&&(!isCanonicalChildRecipe(parentRecipe)||review?.parentSignature!==signature(parentRecipe)))hold('parent-recipe-not-reviewed');
 if(isLocalChildRecipeRecord(record)&&record.feeding){
  const f=record.feeding;if(min<f.minAgeMonths||max>f.maxAgeMonths||f.breastfeeding!=='any-reviewed'&&f.breastfeeding!==bf)hold('source-feeding-scope-mismatch','who');
 }
 const facts=new Map();
 if(!Array.isArray(ingredientFacts)||ingredientFacts.length>600)hold('ingredient-evidence-unavailable');
 else for(const f of ingredientFacts){
  if(!id(f?.code)||facts.has(f?.code)){hold('ingredient-evidence-ambiguous');continue;}facts.set(f.code,f);
 }
 const visiting=new Set(),visited=new Set();
 function visit(code,depth){
  if(depth>10||visiting.has(code)){hold('ingredient-structure-unresolved');return;}
  if(visited.has(code))return;
  visiting.add(code);
  const f=facts.get(code);
  if(!f||f.status!=='reviewed'||typeof f.sourceRef!=='string'||!f.sourceRef.trim()||f.sourceRef.length>200||
    !identities(f.allergens)||!['honey','addedSugar','ageRestricted','hardRoundStickyOrBones'].every(k=>typeof f[k]==='boolean')||
    f.components!==undefined&&!identities(f.components)||f.composite===true&&!f.components?.length)
   hold('ingredient-evidence-incomplete');
  else{
   for(const a of f.allergens)allergens.add(a);
   if(f.honey&&min<12)hold('honey-under-twelve-months','limits');
   if(f.addedSugar&&min<24)hold('added-sugar-under-two-policy','limits');
   if(f.ageRestricted)hold('ingredient-age-restriction','ndg');
   if(f.hardRoundStickyOrBones)hold('residual-choking-hazard','choking');
   for(const x of f.components??[])visit(x,depth+1);
  }
  visiting.delete(code);visited.add(code);
 }
 if(isCanonicalChildRecipe(recipe))for(const x of recipe.ingredients)visit(x.code,0);
 if(identities(knownAllergens)&&knownAllergens.some(x=>[...allergens].some(y=>conflicts(x,y))))hold('known-allergen-overlap','introduction');
 if(!blocks.length){rules.add('who');rules.add('choking');rules.add('introduction');}
 return result(blocks.length?'unresolved':p,blocks,Object.fromEntries([...rules].map(key=>[key,CHILD_RECIPE_RULE_SOURCES[key]])),allergens);
}
