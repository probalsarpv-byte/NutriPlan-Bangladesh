import {analyzeRecipe} from './recipe-core.js';
const assert=(f,m)=>{if(!f)throw Error(m);};
const quantity=(n,min=0,max=1e9)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const ident=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,90}$/.test(x);
const close=(a,b)=>Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(a),Math.abs(b));
const list=(a,max)=>Array.isArray(a)&&a.length<=max;
const named=x=>typeof x==='string'&&x.trim()&&x.length<=150;
const waterNote='No added water nutrients inferred; gram-only water is an explicit mass addition.';
export function mixedRecipeSnapshot(foodState,profiles,recipe){
 const a=analyzeRecipe(foodState,recipe,profiles);
 assert(quantity(a.finalWeight,.001),'Resolve the canonical cooked weight first');
 return a;
}
export function mixedPurchase(analysis,scale,stage){
 return analysis.lines.map(r=>({
  code:r.code,name:r.name,stage,edible_g:r.edible*scale,purchase_g:r.purchase===null||(r.foodState==='prepared'&&r.purchaseState!=='prepared')?null:r.purchase*scale,
  ep:r.ep,source:r.epSource,purchaseState:r.purchaseState
 }));
}
function values(a,scale){
 return Object.fromEntries(a.rows.filter(r=>r.aggregation==='sum_amount').map(r=>{
  const trusted=r.cooked.status==='complete'&&r.contributions.every(c=>c.sourceIdentity&&c.source_quality==='numeric'&&!c.assumed);
  return [r.key,{unit:r.unit,tagname:r.tagname,amount:trusted?r.cooked.total*scale:null,knownSubtotal:r.cooked.total===null?null:r.cooked.total*scale,
   status:trusted?'complete':r.cooked.status,sources:r.contributions.map(c=>({code:c.code,page:c.source_page,factor:c.factor,assumed:c.assumed}))}];
 }));
}
function plus(a,b,unknownWater){
 const keys=new Set([...Object.keys(a),...Object.keys(b??{})]);
 return Object.fromEntries([...keys].map(k=>{
  const x=a[k], y=b?.[k];
  if(!b&&!unknownWater)return [k,x];
  const same=!b||x&&y&&x.unit===y.unit&&x.tagname===y.tagname, valid=same&&x?.amount!=null&&(!b||y.amount!=null)&&!(unknownWater&&k==='water_g');
  const v=[x?.knownSubtotal,y?.knownSubtotal].filter(a=>a!=null);
  return [k,{unit:x?.unit??y.unit,tagname:x?.tagname??y.tagname,amount:valid?x.amount+(y?.amount??0):null,
   knownSubtotal:same&&v.length?v.reduce((s,n)=>s+n,0):null,status:valid?'complete':'component-incomplete',sources:[...(x?.sources??[]),...(y?.sources??[])]}];
 }));
}
export function mixedComposition(analysis,fraction=1){return values(analysis,fraction);}
/**
 * Canonical base and add-in recipes are each cooked once according to their
 * own analysed/deduced yield. Joining is an explicit, no-further-cooking
 * assembly with reviewed homogeneity. No recipe row is "removed" from base.
 */
export function commonBaseMassBalance({foodState,profiles,recipes,baseRecipeId,baseBatches,reservedBaseG,baseWasteG,branches,homogeneous,assembly}={}){
 assert(ident(baseRecipeId)&&quantity(baseBatches,.000001,10000)&&quantity(reservedBaseG)&&quantity(baseWasteG),'Enter base recipe, scale, reserve and waste weights');
 assert(homogeneous===true&&assembly==='separate-before-addition-no-reheat','Confirm homogeneous base and split before branch additions; no further cooking');
 assert(list(branches,12)&&branches.length>=2&&new Set(branches.map(b=>b?.id)).size===branches.length,'Use 2–12 distinct variant branches');
 const base=recipes.get(baseRecipeId);assert(base,'Select a saved canonical base recipe');
 const master=mixedRecipeSnapshot(foodState,profiles,base),baseOutputG=master.finalWeight*baseBatches;
 const routed=branches.map(b=>{
  assert(ident(b?.id)&&named(b.label)&&quantity(b.baseG,.001)&&quantity(b.waterG)&&quantity(b.finalG,.001)&&typeof b.assemblyReviewed==='boolean'&&b.assemblyReviewed,'Provide measured variant inputs, output and assembly review');
  assert(!Object.hasOwn(b,'removeIngredientCodes'),'An ingredient cannot be removed from an inseparable base');
  if(b.waterG)assert(named(b.waterSource),'Record the purpose/source of added potable water');
  const addin=b.addRecipeId==null?null:recipes.get(b.addRecipeId);
  assert(b.addRecipeId==null||addin&&b.addRecipeId!==baseRecipeId&&quantity(b.addBatches,.000001,10000),'Use a separate canonical add-in with its own positive batch scale');
  assert(b.addRecipeId!=null||b.addBatches==null||b.addBatches===0,'Scale requires an add-in recipe');
  const addAnalysis=addin?mixedRecipeSnapshot(foodState,profiles,addin):null, additionG=addAnalysis?addAnalysis.finalWeight*b.addBatches:0;
  assert(close(b.finalG,b.baseG+additionG+b.waterG),'Variant final grams must equal received base + cooked addition + measured water; unmodelled cooking or loss is not supported');
  const portion=b.baseG/baseOutputG, baseRows=mixedPurchase(master,baseBatches*portion,'base-allocation');
  const addRows=addAnalysis?mixedPurchase(addAnalysis,b.addBatches,'variant-addition'):[];
  return {id:b.id,label:b.label,baseG:b.baseG,baseFraction:portion,additionG,waterG:b.waterG,
   waterSource:b.waterG?b.waterSource:null,finalG:b.finalG,ingredientCodes:[...new Set([...master.lines,...(addAnalysis?.lines??[])].map(x=>x.code))],
   composition:plus(values(master,baseBatches*portion),addAnalysis?values(addAnalysis,b.addBatches):null,b.waterG>0),
   attribution:[...baseRows,...addRows],addPurchase:addRows,addYield:addAnalysis?.yieldInfo??null,
   assumptions:['Branch receives its proportional share of the homogeneous cooked base; no removed or further-cooked ingredients.',...(b.waterG?[waterNote]:[])]};
 });
 assert(close(routed.reduce((s,b)=>s+b.baseG,0)+reservedBaseG+baseWasteG,baseOutputG),'Allocated base + base reserve + base waste must equal actual base output grams');
 const unservedBase=reservedBaseG+baseWasteG;
 const basePurchase=mixedPurchase(master,baseBatches,'common-base');
 return {baseRecipeId,baseOutputG,baseBatches,reservedBaseG,baseWasteG,baseYield:master.yieldInfo,routed,basePurchase,
  remainderPurchase:unservedBase===0?[]:mixedPurchase(master,baseBatches*(unservedBase/baseOutputG),'base-reserve-and-waste'),
  purchase:[...basePurchase,...routed.flatMap(x=>x.addPurchase)]};
}
