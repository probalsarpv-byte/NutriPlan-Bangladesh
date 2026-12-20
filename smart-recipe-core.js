import {nameOf,cellSource,declaredFctIdentity} from './core.js';
import {YIELDS,TEMPLATES,RAW_TO_BOILED,TEMPLATE_MAP} from './recipe-reference-data.js';
export const METHODS=['as_is','boil','steam','fry','bake','stew','mixed','manual'];
export const QUICK=[['Soybean oil / সয়াবিন তেল','13_0012'],['Mustard oil / সরিষার তেল','13_0008'],['Salt / লবণ','15_0007'],['Water / পানি','14_0010'],['Sugar / চিনি','15_0008'],['Onion / পেঁয়াজ','03_0024'],['Garlic / রসুন','03_0014'],['Cumin / জিরা','07_0008']];
export function foodState(f){const n=nameOf(f);return /\*|\b(boiled|cooked|fried|steamed|roasted|baked|bhuna|fry)\b/i.test(n)?'prepared':/\braw\b/i.test(n)?'raw':/\b(dried|dry|powder|flour|oil)\b/i.test(n)?'processed':'unspecified';}
// Conservative Table 5/6 category match. No inference of low-fat fish from a numeric cutoff.
export function suggestedProfile(f,method){if(!f||foodState(f)==='prepared')return null;const n=nameOf(f),cat=f.code.split('_')[0];if(method==='boil'){
 if(cat==='01'&&/\b(rice|barley|millet|sorghum|wheat)\b/i.test(n)&&!/flour|bran|flakes|popped|puffed|semolina|vermicelli/i.test(n)){if(/brown|whole|home.pounded/i.test(n))return 'RF01';if(/polished|milled/i.test(n)&&!/brown/i.test(n))return 'RF02';}
 if(cat==='02'&&/raw/i.test(n))return 'RF04';if(cat==='03'&&/raw/i.test(n))return /carrot|beet root|radish|turnip|onion|garlic/i.test(n)?'RF08':'RF05';if(cat==='04'&&foodState(f)!=='prepared')return 'RF10';if(cat==='05'&&/raw/i.test(n))return 'RF11';if(cat==='11'&&/raw/i.test(n))return 'RF15';}
 if(['boil','steam'].includes(method)&&cat==='10'&&/beef.*raw|beef,.*raw/i.test(n))return 'RF14';
 if(['boil','stew'].includes(method)&&cat==='12'&&/^(milk|buttermilk)/i.test(n)&&!/powder|human|condensed/i.test(n))return 'RF17';
 if(method==='fry'){if(cat==='03'&&/raw/i.test(n))return /carrot|beet root|radish|turnip|onion|garlic/i.test(n)?'RF09':'RF06';if(cat==='11'&&/raw/i.test(n))return 'RF16';if(cat==='13'&&/oil|ghee|butter/i.test(n))return 'RF19';}
 if(method==='bake'){if(cat==='01'&&/flour/i.test(n))return 'RF03';if(cat==='13'&&/oil|ghee|butter/i.test(n))return 'RF18';}return null;
}
export function effectiveEP(f,i){if(i.epOverride!=null&&i.epOverride!==''){if(typeof i.epOverride!=='number'||!Number.isFinite(i.epOverride)||i.epOverride<=0||i.epOverride>1||typeof i.epSource!=='string'||!i.epSource.trim())throw Error('Custom edible portion must be >0 and ≤1 with measured/source rationale.');return {factor:i.epOverride,source:i.epSource.trim(),override:true};}const v=f.edible_portion;return {factor:typeof v==='number'&&v>0&&v<=1?v:null,source:cellSource(f,'edible_portion')?.[2]?`FCT PDF p. ${cellSource(f,'edible_portion')[2]}`:'Active food database / verify source',override:false};}
export function ingredientWeights(f,i){const ep=effectiveEP(f,i),g=i.grams;if(typeof g!=='number'||!Number.isFinite(g)||g<=0||!['edible','purchase'].includes(i.basis))return {ep,edible:null,purchase:null};const edible=i.basis==='purchase'?(ep.factor===null?null:g*ep.factor):g;return {ep,edible,purchase:edible===null||ep.factor===null?null:edible/ep.factor};}
export const COOK_PROTOCOL_METHODS=['boil','steam','fry','bake','stew','mixed'];
export function validCookingProtocol(p){
 return !!p&&COOK_PROTOCOL_METHODS.includes(p.method)&&['kept','discarded','unknown'].includes(p.liquid)&&(p.setup==null||typeof p.setup==='string'&&p.setup.trim().length<=240);
}
// Proportions, source identifiers and the confirmed cooking setup are bound
// to the observation; a same-proportion batch can reuse it but edits cannot.
export function calibrationSignature(lines,protocol){
 if(!validCookingProtocol(protocol)||!lines.length)return null;
 const sum=lines.reduce((v,l)=>v+l.edible,0);
 if(!(sum>0&&Number.isFinite(sum))||lines.some(l=>!(l.f&&l.i&&l.edible>0)))return null;
 const parts=lines.map(({f,i,edible})=>JSON.stringify([f.code,nameOf(f),f.table_page??null,f.edible_portion??null,
  Number((edible/sum).toPrecision(12)),i.basis,i.mode,i.profile||'',i.cookingMethod||'',i.epOverride??null,i.epSource||'',i.purchaseState||''])).sort();
 return JSON.stringify(['nutriplan-kitchen-yield-v1',protocol.method,protocol.liquid,protocol.setup?.trim()||'',parts]);
}
const validObservation=x=>x&&typeof x.inputWeight==='number'&&Number.isFinite(x.inputWeight)&&x.inputWeight>0&&x.inputWeight<=1e9&&
 typeof x.cookedWeight==='number'&&Number.isFinite(x.cookedWeight)&&x.cookedWeight>0&&x.cookedWeight<=x.inputWeight&&
 typeof x.signature==='string'&&x.signature.length>0&&x.signature.length<=100000&&typeof x.source==='string'&&x.source.trim().length>0&&x.source.length<=300;
export function buildYieldCalibration(lines,protocol,cookedWeight,source){
 const signature=calibrationSignature(lines,protocol),inputWeight=lines.reduce((v,l)=>v+l.edible,0);
 if(!signature||!['kept','discarded'].includes(protocol.liquid)||!protocol.setup?.trim())throw Error('একই হাঁড়ি/পদ্ধতির বিবরণ ও ঝোল রাখা/ফেলার তথ্য দিন। / Document the cooking setup and liquid handling.');
 if(lines.every(l=>l.i.mode==='as_is'&&(!l.i.cookingMethod||l.i.cookingMethod==='as_is')))throw Error('Cooked-weight calibration needs at least one ingredient marked as cooked.');
 const obs={inputWeight,cookedWeight,signature,source:typeof source==='string'?source.trim():source};
 if(!validObservation(obs))throw Error('সব পানি ও তেলসহ ইনপুটের চেয়ে রান্না-শেষের ওজন বেশি হওয়া যাবে না। পর্যবেক্ষণের উৎসও দিন। / Verify the observed weight, complete inputs and source.');
 return obs;
}
export function autoYield(lines,recipe,dbSource){
 const unresolved=source=>({weight:null,factor:null,kind:'unresolved',source});
 if(!lines.length)return unresolved('Add ingredients first.');
 if(lines.some(l=>!Number.isFinite(l.edible)||l.edible<=0))return unresolved('Ingredient weights unresolved.');
 const total=lines.reduce((s,l)=>s+l.edible,0), obs=recipe.yieldCalibration;
 if(obs!=null){
   if(!validObservation(obs)||obs.signature!==calibrationSignature(lines,recipe.cookingProtocol))return unresolved('Stored kitchen observation does not match these proportions, preparation or setup. Recalibrate or explicitly remove it.');
   const factor=obs.cookedWeight/obs.inputWeight;
   return {weight:total*factor,factor,kind:'kitchen_estimate',source:`Same-kitchen estimate: observed ${obs.cookedWeight} g from ${obs.inputWeight} g total edible input including water/oil. ${obs.source}. Verify when pot, loading or scale differs.`};
 }
 const sourceKnown=typeof dbSource==='undefined'||declaredFctIdentity(dbSource)&&dbSource.modified!==true;
 if(recipe.templateCode){
   const t=TEMPLATES.find(t=>t.food_code===recipe.templateCode);
   if(sourceKnown&&t&&(t.food_code!=='01_0035'||!recipe.cookingProtocol||recipe.cookingProtocol.liquid==='kept'&&['mixed','boil','stew'].includes(recipe.cookingProtocol.method))&&recipe.templateApproval===templateProcessSignature(recipe.ingredients,recipe.cookingProtocol)&&templateMatches(t,recipe.ingredients)&&templateFoodMatches(t,lines))return {weight:total*t.yield_factor,factor:t.yield_factor,kind:'fct_template',source:`FCT Annex 6 PDF pp. ${t.pdf_pages.join(', ')}; reviewed original proportions and cooking basis, including specified water/oil`};
   return unresolved('Reference recipe or source changed, not matched, or not approved. Review the original recipe or use a kitchen observation.');
 }
 if(lines.every(l=>l.i.mode==='as_is'&&(!l.i.cookingMethod||l.i.cookingMethod==='as_is')))return {weight:total,factor:1,kind:'no_cooking',source:'No further cooking or mass change; sum of edible input weights'};
 if(lines.length!==1||!sourceKnown)return unresolved('Mixed or unmatched recipe: no exact verified yield. Save one same-kitchen observation or enter measured/custom weight.');
 const l=lines[0];
 if(l.i.cookingMethod!=='boil'||l.i.mode==='as_is'||foodState(l.f)==='prepared')return unresolved('No matching automatic yield for this method.');
 const cooked=RAW_TO_BOILED[l.f.code],ref=YIELDS.find(y=>y.cooked_food_code===cooked);
 if(!ref)return unresolved('No matching FCT Table 7 raw-to-boiled reference.');
 return {weight:l.edible*ref.yield_factor,factor:ref.yield_factor,kind:'fct_single',source:`FCT Table 7 PDF p. ${ref.pdf_page} · ${ref.description} · raw edible input; absorbed water already included`};
}
export function templateSignature(items){return JSON.stringify(items.map(i=>[i.code,i.grams,i.basis,i.mode,i.profile||'',i.cookingMethod||'',i.epOverride??null,i.epSource||'',i.sourceName||'']));}
export function templateProcessSignature(items,protocol){
 return protocol?JSON.stringify([templateSignature(items),protocol.method,protocol.liquid,protocol.setup?.trim()||'']):templateSignature(items);
}
export function templateMatches(t,items){if(!t||items.length!==t.ingredients.length||items.some(i=>!i.code||i.basis!=='edible'||!Number.isFinite(i.grams)||i.grams<=0))return false;const scale=items[0].grams/t.ingredients[0].weight_g;return items.every((i,j)=>i.sourceName===t.ingredients[j].source_name&&(!TEMPLATE_MAP[i.sourceName]||TEMPLATE_MAP[i.sourceName]===i.code)&&Math.abs(i.grams-t.ingredients[j].weight_g*scale)<1e-7*Math.max(1,i.grams));}
export function templateFoodMatches(t,lines){
 if(t.food_code!=='01_0035')return true;
 const byName=new Map(lines.map(l=>[l.i.sourceName,l.f]));
 const rice=byName.get('Rice'),fat=byName.get('Ghee or Vanaspati');
 return !!rice&&/^rice,/i.test(nameOf(rice))&&/\braw\b/i.test(nameOf(rice))&&!!fat&&['13_0004','13_0005'].includes(fat.code)&&/^ghee,/i.test(nameOf(fat));
}
export function templateDraft(t,state){const suggested=i=>t.referenceOnly?i.mapped_food_code:(i.mapped_food_code??TEMPLATE_MAP[i.source_name]??(t.food_code==='01_0035'?{Rice:'01_0012','Ghee or Vanaspati':'13_0005'}[i.source_name]:undefined));return t.ingredients.map(i=>({sourceName:i.source_name,code:state.foods.some(f=>f.code===suggested(i))?suggested(i):'',grams:i.weight_g,basis:'edible',mode:'unadjusted',profile:'',cookingMethod:'mixed'}));}
