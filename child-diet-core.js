import {childAge,childToday,parseChildDate} from './child-age-core.js';
import {childRequirements,CHILD_TARGET_DATA_VERSION} from './child-requirements-core.js';
import {calculateIycf} from './child-iycf-core.js';
import {bnOf,cellSource,declaredFctIdentity,nameOf} from './core.js';
import {analyzeRecipe} from './recipe-core.js';
import {foodState} from './smart-recipe-core.js';
import {comparisonIssue,DIRECT_TAGS} from './compatibility-core.js';
import {recallRecipeYield,recallGuidelineRecipe} from './child-recall-source-core.js';

const DAY=86400000, MAX_GRAMS=5000;
export const DIET_OCCASIONS=['breakfast','mid-morning','lunch','afternoon','dinner','night','snack','drink','other'];
export const DIET_PLAN_SAFETY_FIELDS=['chewingDifficulty','swallowingConcern','textureConcern','allergy','intolerance','vomiting','diarrhoea','illness'];
export const DIET_CONTEXT=['poorAppetite','refusal','lowVariety','chewingDifficulty','swallowingConcern','feedingAssistance','textureConcern','allergy','intolerance','vomiting','constipation','diarrhoea','illness','foodAccess','pressureToEat','preparationConcern','safeWaterConcern','handwashingConcern','sanitationConcern','hygieneConcern'];
export const DIET_PREPARATIONS=['as-listed','boiled','steamed','stewed','fried','baked','mixed','other','unknown'];
export const DIET_ADDITIONS=['none','included-in-recipe','separately-recorded','unknown','unrecorded'];
export const DIET_TEXTURES=['mashed','finely-chopped','reviewed-soft-finger-food','modified-family','reviewed-family'];
export const DIET_ACTIONS=['responsive-feeding','review-texture','review-variety','document-portions','review-food-access','safe-water-and-handwashing','review-food-preparation','follow-up-with-health-worker'];
export const DIET_GOALS=['document-observed-intake','support-feeding-routine','review-food-variety','review-feeding-difficulties','review-safe-preparation'];
export const DIET_FFQ_GROUPS=['grains','pulses','eggs','flesh-food','dairy','fruit-vegetables','sweetened-beverages','packaged-snacks'];
export const DIET_FFQ_FREQUENCIES=['never','once','two-to-four-times','five-to-seven-times','unknown'];
export const DIET_ADHERENCE=['eaten-as-planned','partly-eaten','missed','substituted','unknown'];
export const DIET_DIFFICULTIES=['none-reported','availability','cost','preparation','schedule','appetite','refusal','texture','other','unknown'];
const CHILD_NUTRIENTS=['energy_kcal','protein_g','fat_g','carb_g','fibre_g','calcium_mg','iron_mg','zinc_mg','sodium_mg','vitamin_c_mg','vitamin_a_mcg','vitamin_b12_mcg','folate_mcg','vitamin_d_mcg'];
const criteria=['yes','no','unknown'];
const check=(b,m)=>{if(!b)throw Error(m);};
const list=(x,a)=>a.includes(x);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[null,Object.prototype].includes(Object.getPrototypeOf(x));
const shape=(x,keys)=>check(obj(x)&&Object.keys(x).every(k=>keys.includes(k)),'Unexpected dietary assessment fields');
const isoTime=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const identifier=x=>typeof x==='string'&&/^[a-z0-9_:-]{1,100}$/i.test(x);
const isAmount=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=MAX_GRAMS;
const uuid=x=>typeof x==='string'&&/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(x);
const clone=x=>JSON.parse(JSON.stringify(x));
const band=m=>m<6?null:m<9?'6-8':m<12?'9-11':m<24?'12-23':m<36?'24-35':m<60?'36-59':null;
const sourceKeys=['sourceType','sourceId'];
const lineKeys=[...sourceKeys,'occasion','time','offered','consumed','leftover','method','unit','convertedGramPerUnit','conversionSource','preparation','additions','matchConfirmed'];
const planLineKeys=[...sourceKeys,'day','occasion','time','grams','texture','preparation','alternative','reviewed'];
const sourceTypes=['food','recipe','unmapped'];
const portionMethods=['measured','estimated','unknown'];
function dose(x){return x===undefined||x===''||x===null?null:(check(isAmount(x),'Enter a valid amount or leave it blank'),x);}
function enumValue(x,a,fallback,what){if(x===undefined||x===null||x==='')return fallback;check(list(x,a),'Invalid '+what);return x;}
function source(x,{plan=false}={}){
 const sourceType=enumValue(x.sourceType,plan?['food','recipe']:sourceTypes,'unmapped','food or recipe choice');
 const sourceId=sourceType==='unmapped'?null:x.sourceId;
 check(sourceType==='unmapped'||identifier(sourceId),'Select a valid canonical food or recipe ID');
 return {sourceType,sourceId};
}
function meal(x){
 check(list(x.occasion,DIET_OCCASIONS),'Choose a meal or occasion');
 check(x.time==null||x.time===''||isoTime(x.time),'Enter approximate time as HH:MM or leave blank');
 return {occasion:x.occasion,time:x.time||null};
}
export function validateDietRecallEntry(x){
 shape(x,lineKeys);
 const loc=source(x),at=meal(x),unit=enumValue(x.unit,['g','household'],'g','recall unit');
 const method=enumValue(x.method,portionMethods,'unknown','measurement method');
 const offered=dose(x.offered),consumed=dose(x.consumed),leftover=dose(x.leftover);
 const factor=dose(x.convertedGramPerUnit),convertedGramPerUnit=unit==='household'?factor:null;
 const conversionSource=unit==='household'?enumValue(x.conversionSource,['weighed-household-unit','documented-recipe-unit','labelled-user-estimate'],null,'conversion basis'):null;
 check(unit!=='g'||factor===null,'Gram amounts require no household conversion');
 check(convertedGramPerUnit===null||convertedGramPerUnit>0&&!!conversionSource,'Specify a documented or labelled approximate household conversion');
 check(convertedGramPerUnit===null||[offered,consumed,leftover].filter(x=>x!==null).every(x=>isAmount(x*convertedGramPerUnit)),'Converted serving is outside supported bounds');
 check(offered===null||leftover===null||leftover-offered<1e-7,'Leftover cannot exceed offered amount');
 check(offered===null||consumed===null||consumed-offered<1e-7,'Consumed cannot exceed offered amount');
 check(offered===null||consumed===null||leftover===null||Math.abs(offered-consumed-leftover)<1e-7,'Offered, consumed and leftover do not reconcile in the stated unit');
 return {...loc,...at,offered,consumed,leftover,method,unit,convertedGramPerUnit,conversionSource,
  preparation:enumValue(x.preparation,DIET_PREPARATIONS,'unknown','preparation'),
  additions:enumValue(x.additions,DIET_ADDITIONS,'unknown','addition status'),matchConfirmed:x.matchConfirmed===true};
}
export function validateDietRecall(x){
 shape(x,['kind','actualConfirmed','completeRecall','atypical','breastfeeding','supplements','entries','context','ffq','adherence']);
 check(x.kind==='child-diet-observed'&&x.actualConfirmed===true&&Array.isArray(x.entries)&&x.entries.length<=80,'Confirm the actual preceding day/night recall');
 const context=x.context??{};
 shape(context,DIET_CONTEXT);
 const ffq=x.ffq??{};
 shape(ffq,DIET_FFQ_GROUPS);
 const adherence=x.adherence??[];
 check(Array.isArray(adherence)&&adherence.length<=25,'Use observed adherence entries only');
 return {kind:x.kind,actualConfirmed:true,completeRecall:x.completeRecall===true,
  atypical:enumValue(x.atypical,criteria,'unknown','day pattern'),
  breastfeeding:enumValue(x.breastfeeding,criteria,'unknown','recalled breastfeeding'),
  supplements:enumValue(x.supplements,criteria,'unknown','reported supplements'),
  entries:x.entries.map(validateDietRecallEntry),
  context:Object.fromEntries(Object.entries(context).map(([k,v])=>[k,enumValue(v,criteria,'unknown','feeding context')])),
  ffq:Object.fromEntries(Object.entries(ffq).map(([k,v])=>[k,enumValue(v,DIET_FFQ_FREQUENCIES,'unknown','reported weekly frequency')])),
  adherence:adherence.map(a=>{
   shape(a,['planRecordId','planDay','occasion','outcome','difficulty','substituteType','substituteId']);
   check(uuid(a.planRecordId)&&Number.isInteger(a.planDay)&&a.planDay>=1&&a.planDay<=7&&list(a.occasion,DIET_OCCASIONS)&&list(a.outcome,DIET_ADHERENCE),'Invalid adherence context');
   const substitute=a.outcome==='substituted'?source({sourceType:a.substituteType,sourceId:a.substituteId}):null;
   return {planRecordId:a.planRecordId,planDay:a.planDay,occasion:a.occasion,outcome:a.outcome,difficulty:enumValue(a.difficulty,DIET_DIFFICULTIES,'unknown','reported difficulty'),substituteType:substitute?.sourceType??null,substituteId:substitute?.sourceId??null};
  })};
}
function portion(row){
 if(row.method==='unknown')return {grams:null,estimated:null,derived:false};
 const derived=row.consumed===null&&row.offered!==null&&row.leftover!==null;
 const actual=derived?Math.max(0,row.offered-row.leftover):row.consumed;
 const conv=row.unit==='g'?1:row.convertedGramPerUnit;
 return {grams:actual===null||conv===null?null:actual*conv,
  estimated:actual===null||conv===null?null:row.method==='estimated'||row.conversionSource==='labelled-user-estimate',derived};
}
const methods={boiled:/\bboil(?:ed)?\b/i,steamed:/\bsteam(?:ed)?\b/i,stewed:/\bstew(?:ed)?\b|\bbhuna\b/i,fried:/\bfried\b|\bfry\b/i,baked:/\bbaked\b|\broasted\b/i};
const honey=x=>/\bhoney\b|মধু/i.test(x);
const humanMilk=x=>/\b(?:breast[\s-]*milk|human[\s-]*milk|milk[, ]+(?:human|breast))\b|বুকের দুধ/i.test(x);
const excludedMilk=x=>humanMilk(x)||/\b(?:infant formula|unpasteuri[sz]ed)\b/i.test(x);
const rawAnimalOrDryStaple=food=>foodState(food)==='raw'&&/^(01|02|09|10|11|12)_/.test(food.code);
function preparationMatches(source,preparation){
 if(!source||preparation==='unknown')return false;
 if(!source.direct||preparation==='as-listed')return true;
 return !!methods[preparation]?.test(source.label);
}
function catalog(state,recipes,profiles){
 check(Array.isArray(state?.foods)&&obj(state?.registry),'Canonical food database unavailable');
 const f=new Map(state.foods.map(x=>[x.code,x])),r=new Map((recipes??[]).map(x=>[x.id,x.recipe]));
 const cache=new Map;
 function lookup(type,id){
  if(type==='food'){
   const food=f.get(id);
   return food?{label:nameOf(food),bn:bnOf(food),direct:true,blockedPlan:rawAnimalOrDryStaple(food)||excludedMilk(nameOf(food)),honey:honey(nameOf(food)+' '+bnOf(food)),get:k=>{
    if(humanMilk(nameOf(food)))return {value:null,comparison:false,quality:'breastmilk-not-estimated'};
    const meta=state.registry[k],cell=cellSource(food,k);
    const unresolved=food[k]==='Tr'?'trace':food[k]==null?'missing':'source-review';
    if(meta?.aggregation!=='sum_amount'||cell?.[3]!=='numeric'||!declaredFctIdentity(state.source))return {value:null,comparison:false,quality:unresolved};
    const comparable=(DIRECT_TAGS[k]??[]).includes(meta.tagname);
    return {value:food[k],comparison:comparable,quality:comparable?'source-matched':'definition-review',page:cell[2]};
   }}:null;
  }
  if(type==='recipe'){
   const rec=String(id).startsWith('guideline:')?recallGuidelineRecipe(state,id,profiles)?.recipe:r.get(id);
   if(!rec)return null;
   if(!cache.has(id)){
    let a=null;
    try{a=analyzeRecipe(state,rec,profiles??[]);}catch{}
    cache.set(id,{rows:new Map((a?.rows??[]).map(x=>[x.key,x])),basis:recallRecipeYield(state,rec,profiles,a)});
   }
   const result=cache.get(id);
   return {label:rec.name,bn:'',direct:false,recipeYield:result.basis,blockedPlan:rec.ingredients.some(i=>{const f0=f.get(i.code);return !f0||excludedMilk(nameOf(f0))||rawAnimalOrDryStaple(f0)&&i.mode==='as_is';}),honey:honey(rec.name)||rec.ingredients.some(i=>{const f0=f.get(i.code);return !!f0&&honey(nameOf(f0)+' '+bnOf(f0));}),get:k=>{
    if(rec.ingredients.some(x=>humanMilk(nameOf(f.get(x.code)??{}))))return {value:null,comparison:false,quality:'breastmilk-not-estimated'};
    const v=result.rows.get(k),q=v?.cooked;
    if(q?.status!=='complete'||!Number.isFinite(v?.per100Cooked))return {value:null,comparison:false,quality:q?.status??'yield-or-source-unresolved'};
    const assumed=v.contributions.some(c=>c.assumed),issue=comparisonIssue(k,v,v.unit);
    return {value:v.per100Cooked,comparison:!issue&&!assumed,quality:assumed?'retention-assumed':issue?'definition-review':'source-matched',pages:v.contributions.map(c=>({code:c.code,page:c.source_page,retention:c.factor}))};
   }};
  }
  return null;
 }
 return {lookup,registry:state.registry,food:f,recipes:r};
}
function sumRows(lines,sourceData,{kind}) {
 const nutrients=CHILD_NUTRIENTS.filter(k=>sourceData.registry[k]?.aggregation==='sum_amount');
 const summary=Object.fromEntries(nutrients.map(k=>[k,{unit:sourceData.registry[k].unit,subtotal:null,known:0,comparisonComplete:true,missing:0,trace:0}]));
 const rows=lines.map(({sourceType,sourceId,...x})=>{
  const p=kind==='planned'?{grams:x.grams,estimated:null,derived:false}:portion(x);
  const source=sourceData.lookup(sourceType,sourceId);
  const match=kind==='planned'||(!source?.recipeYield||source.recipeYield.grams!==null)&&x.matchConfirmed&&preparationMatches(source,x.preparation)&&!['unrecorded','unknown'].includes(x.additions)&&(x.additions!=='included-in-recipe'||sourceType==='recipe');
  const parts=Object.create(null);
  for(const k of nutrients){
   const summaryRow=summary[k];
   // A reported/measured zero is not the same as a missing portion even for unmapped foods.
   const cell=p.grams===0?{value:0,comparison:true,quality:'explicit-zero'}:match&&source&&p.grams!==null?source.get(k):null;
   const n=Number.isFinite(cell?.value)?cell.value*p.grams/100:null;
   parts[k]={amount:n,quality:cell?.quality??(source?.recipeYield?.grams===null?'yield-or-source-unresolved':'unresolved'),page:cell?.page??null,pages:cell?.pages??null};
   if(n===null){summaryRow.missing++;if(cell?.quality==='trace')summaryRow.trace++;}
   else{summaryRow.subtotal=(summaryRow.subtotal??0)+n;summaryRow.known++;}
   if(n===null||!cell?.comparison)summaryRow.comparisonComplete=false;
  }
  return {...x,sourceType,sourceId,label:source?.label??null,bn:source?.bn??null,grams:p.grams,estimated:p.estimated,derived:p.derived,recipeYield:source?.recipeYield??null,nutrients:parts};
 });
 return {summary,rows};
}
export function childDietEligibility({assessment,assessmentResult,hasOpenReferral,knownAllergens,careProfileRevision,today=childToday(),context={}}={}){
 const age=childAge(assessment,{today}),month=age?.completedMonths,stage=band(month??-1);
 const r=assessmentResult?.anthro?.referral;
 if(age?.status!=='exact'||!stage)return {allowed:false,stage:null,reason:'unknown-or-outside-age'};
 if(r?.level==='urgent'||assessment?.oedema==='yes'||assessment?.context?.dangerSigns==='yes'||assessment?.context?.medicalComplication==='yes')return {allowed:false,stage,reason:'urgent-referral'};
 if(assessment.assessmentDate!==today||r?.level!=='none-identified'||r.preventivePlanBlocked!==false||hasOpenReferral!==false||
    assessment?.context?.dangerSigns!=='no'||assessment?.context?.medicalComplication!=='no'||!['m','f'].includes(assessment.sex)||assessment.oedema!=='no')return {allowed:false,stage,reason:'review-needed'};
 if(month<24&&!['yes','no'].includes(assessment.breastFeeding))return {allowed:false,stage,reason:'feeding-status-unknown'};
 if(!Number.isSafeInteger(careProfileRevision)||careProfileRevision<1||!Array.isArray(knownAllergens)||knownAllergens.length!==0||DIET_PLAN_SAFETY_FIELDS.some(k=>context[k]!=='no'))return {allowed:false,stage,reason:'feeding-safety-review'};
 return {allowed:true,stage,reason:null};
}
const knownUnits={energy_kcal:'kcal',protein_g:'g',fibre_g:'g',calcium_mg:'mg',iron_mg:'mg',zinc_mg:'mg'};
const policyNutrients=Object.keys(knownUnits);
function referencesFor(assessment,age){
 return childRequirements({ageMonths:age.completedMonths,sex:assessment.sex?.toUpperCase()??null,breastfeeding:assessment.breastFeeding??'unknown'});
}
function compare(summary,reference,scope,{complete,scopeMatches}){
 const ref=scope==='complementary'?reference.complementaryDaily:reference.wholeDietDaily;
 return Object.fromEntries(policyNutrients.map(k=>{
  const row=summary[k],r=ref[k];
  if(!r)return [k,{status:'reference-unavailable',reference:null}];
  if(!scopeMatches||!complete||!row?.comparisonComplete||row.subtotal===null||row.unit!==knownUnits[k]||r.unit!==knownUnits[k]+'/day')return [k,{status:'comparison-withheld',reference:r}];
  const [low,high]=r.range;
  const cmp=row.subtotal<low?'below-reference':row.subtotal>high?'above-reference':'at-or-within-reference';
  return [k,{status:cmp,reference:r,amount:row.subtotal,percent:low===high&&low>0?row.subtotal/low*100:null,
   difference:cmp==='below-reference'?row.subtotal-low:cmp==='above-reference'?row.subtotal-high:0}];
 }));
}
function validAge(assessment,today){
 const age=childAge(assessment,{today});
 check(age.status==='exact'&&band(age.completedMonths),'Exact age between 6 and 59 completed months is required');
 return age;
}
export function buildChildDietAssessment({state,recipes,profiles,assessment,assessmentResult,hasOpenReferral,knownAllergens,careProfileRevision,recall,today=childToday()}={}){
 const age=validAge(assessment,today),input=validateDietRecall(recall);
 const result=sumRows(input.entries,catalog(state,recipes,profiles),{kind:'observed'});
 const reference=referencesFor(assessment,age);
 const scope=age.completedMonths<24?'complementary':'whole';
 const scopeMatches=scope==='complementary'?input.breastfeeding==='yes'&&assessment.breastFeeding==='yes':input.breastfeeding==='no'&&assessment.breastFeeding==='no'&&input.supplements==='no';
 const complete=input.completeRecall&&input.entries.length>0&&input.entries.some(r=>portion(r).grams>0)&&result.rows.every(r=>r.grams!==null);
 const caution=['one-day-not-usual-intake','above-reference-is-not-upper-limit','no-deficiency-diagnosis','breast-milk-and-supplements-not-estimated'];
 if(input.atypical!=='no')caution.push('atypical-day-or-unknown');
 if(Object.values(input.ffq).some(x=>x!=='unknown'))caution.push('ffq-context-only');
 if(input.adherence.length)caution.push('adherence-is-not-recalled-amount');
 const iycf=age.ageDays<730&&assessment.recall?calculateIycf({ageDays:age.ageDays,recall:assessment.recall}):null;
 const anthropometry=assessmentResult?.anthro;
 const findings={growth:Object.fromEntries(['haz','wflz','waz','baz'].map(k=>{
  const x=anthropometry?.scores?.[k];return [k,{z:x?.quality==='valid'?x.z:null,status:x?.quality??'unknown'}];
 })),iycf,context:input.context,missing:{incompleteRecall:!complete,unknownAmounts:result.rows.filter(r=>r.grams===null).length,unmappedFoods:result.rows.filter(r=>!r.label).length}};
 return {kind:'child-diet-assessment',age,scope,findings,sourceVersion:state.source?.version??null,referenceVersion:CHILD_TARGET_DATA_VERSION,reference,
  ...result,comparison:compare(result.summary,reference,scope,{complete,scopeMatches}),caution,
  safety:childDietEligibility({assessment,assessmentResult,hasOpenReferral,knownAllergens,careProfileRevision,today,context:input.context})};
}
function dateAfter(date,days){const at=parseChildDate(date);check(at,'Invalid review date');return new Date(at.stamp+DAY*days).toISOString().slice(0,10);}
export const dietPlanDate=dateAfter;
export function validateChildDietPlanInput(x){
 shape(x,['days','reviewConfirmed','reviewDate','followUpDate','goal','actions','items']);
 check([1,7].includes(x.days)&&x.reviewConfirmed===true,'Review a one-day or seven-day preventive draft explicitly');
 check(parseChildDate(x.reviewDate)&&parseChildDate(x.followUpDate)&&x.followUpDate>=x.reviewDate&&x.followUpDate<=dateAfter(x.reviewDate,366),'Select a valid follow-up date from the review date within one year');
 check(list(x.goal,DIET_GOALS)&&Array.isArray(x.actions)&&x.actions.length>0&&x.actions.every(k=>list(k,DIET_ACTIONS))&&new Set(x.actions).size===x.actions.length,'Select a draft goal and reviewed follow-up actions');
 check(Array.isArray(x.items)&&x.items.length<=84,'Unsupported plan item count');
 const items=x.items.map(r=>{
  shape(r,planLineKeys);
  const s=source(r,{plan:true}),a=meal(r);
  check(Number.isInteger(r.day)&&r.day>=1&&r.day<=x.days&&r.reviewed===true&&isAmount(r.grams)&&r.grams>0&&list(r.texture,DIET_TEXTURES),'Review positive edible/cooked grams, texture and target day for every item');
  check(list(r.preparation,DIET_PREPARATIONS)&&r.preparation!=='unknown','Choose a preparation');
  let alternative=null;
  if(r.alternative!=null){
   shape(r.alternative,sourceKeys);alternative=source(r.alternative,{plan:true});
   check(s.sourceType!==alternative.sourceType||s.sourceId!==alternative.sourceId,'An alternative must differ from the main item');
  }
  return {...s,...a,day:r.day,grams:r.grams,texture:r.texture,preparation:r.preparation,alternative,reviewed:true};
 });
 check(Array.from({length:x.days},(_,i)=>i+1).every(d=>items.some(x=>x.day===d)),'Enter at least one reviewed item for each draft day');
 return {...x,items,actions:[...x.actions]};
}
const snapshots=new WeakMap();
export function buildChildDietPlan({state,assessment,assessmentResult,hasOpenReferral,knownAllergens,careProfileRevision,authorizeDietItem,recall=null,recipes,profiles,plan,today=childToday()}={}){
 const age=validAge(assessment,today),eligibility=childDietEligibility({assessment,assessmentResult,hasOpenReferral,knownAllergens,careProfileRevision,today,context:recall?.context??{}});
 check(eligibility.allowed,'Preventive plan withheld: '+eligibility.reason);
 const x=validateChildDietPlanInput(plan);
 check(x.reviewDate===today,'Use a current same-day screening and review');
 const data=catalog(state,recipes,profiles);
 check(typeof authorizeDietItem==='function','Named portions require an independent, current ingredient and recipe compatibility review.');
 const stageTextures=eligibility.stage==='6-8'?DIET_TEXTURES.slice(0,1):eligibility.stage==='9-11'?DIET_TEXTURES.slice(0,3):eligibility.stage==='12-23'?DIET_TEXTURES.slice(0,4):DIET_TEXTURES;
 const reference=referencesFor(assessment,age);
 const days=Array.from({length:x.days},(_,i)=>{
  const day=i+1,date=dateAfter(today,i),when=childAge({...assessment,assessmentDate:date},{today:date});
  check(band(when.completedMonths)===eligibility.stage,'Draft crosses a feeding-stage boundary; review shorter periods separately');
  const lines=x.items.filter(r=>r.day===day);
  const sum=sumRows(lines,data,{kind:'planned'});
  check(sum.rows.every(r=>{
   const item=data.lookup(r.sourceType,r.sourceId);
   return item&&!item.blockedPlan&&!(age.completedMonths<12&&item.honey)&&preparationMatches(item,r.preparation)&&stageTextures.includes(r.texture)&&r.nutrients.energy_kcal?.amount!=null;
  }),'Each draft item needs a matched prepared food or recipe, known energy, and an age-appropriate reviewed texture. Raw staple/animal foods, human milk or unpasteurized items, and honey before 12 months are withheld.');
  function exactEvidence(r,alternate=false){
   const choice=alternate?r.alternative:r;
   const exactSource=choice.sourceType==='recipe'?data.recipes.get(choice.sourceId):data.food.get(choice.sourceId);
   const evidence=authorizeDietItem(Object.freeze({sourceType:choice.sourceType,sourceId:choice.sourceId,source:structuredClone(exactSource),recipe:choice.sourceType==='recipe'?structuredClone(exactSource):null,
    plannedGrams:alternate?null:r.grams,preparation:r.preparation,texture:r.texture,alternative:alternate,stage:eligibility.stage,ageMonths:when.completedMonths,knownAllergens:Object.freeze([...knownAllergens])}));
   check(evidence?.eligible===true&&evidence.foodSafetyCertified===false&&evidence.clinicalDecision===false&&obj(evidence.ruleRefs)&&Object.values(evidence.ruleRefs).length>0&&Object.values(evidence.ruleRefs).every(x=>typeof x==='string'&&/^https:\/\/(?:[A-Za-z0-9.-]+)\//.test(x)),'Named portion withheld: exact ingredient or recipe compatibility review missing.');
   return Object.values(evidence.ruleRefs).sort();
  }
  const rows=sum.rows.map(r=>{
   const ruleRefs=exactEvidence(r);
   if(!r.alternative)return {...r,ruleRefs};
   const a=data.lookup(r.alternative.sourceType,r.alternative.sourceId);
   check(a&&!a.blockedPlan&&!(age.completedMonths<12&&a.honey)&&a.get('energy_kcal').value!==null,'Review and link a safe known alternative with source data, or leave blank');
   return {...r,ruleRefs,alternative:{...r.alternative,label:a.label,bn:a.bn,ruleRefs:exactEvidence(r,true)}};
  });
  return {day,date,...sum,rows};
 });
 const output={kind:'child-diet-preventive-draft',stage:eligibility.stage,reviewDate:x.reviewDate,followUpDate:x.followUpDate,goal:x.goal,actions:x.actions,days,careProfileRevision,
  sourceVersion:state.source?.version??null,referenceVersion:CHILD_TARGET_DATA_VERSION,reference,
  note:'Reviewed preventive draft; not intake, treatment, nutritional adequacy, or an authoritative portion prescription.'};
 snapshots.set(output,{input:clone(x),output:JSON.stringify(output)});
 return output;
}
export function childDietPlanSnapshot(plan){
 const snapshot=snapshots.get(plan);
 check(snapshot&&JSON.stringify(plan)===snapshot.output,'Review a current unchanged preventive draft');
 // Capture only the selected inputs and source audit metadata, never child names or diagnostics.
 return {input:clone(snapshot.input),stage:plan.stage,sourceVersion:plan.sourceVersion,referenceVersion:plan.referenceVersion,careProfileRevision:plan.careProfileRevision,
  offeredRows:plan.days.flatMap(d=>d.rows.map(r=>({day:d.day,date:d.date,occasion:r.occasion,sourceId:r.sourceId,grams:r.grams,ruleRefs:[...(r.ruleRefs??[]),...(r.alternative?.ruleRefs??[])]})))};
}

// Candidate only. This neither uses nor implements the trusted review
// callback; the existing saved intervention path keeps all its checks.
export function buildObservedDietChart({state,assessment,assessmentResult,hasOpenReferral,knownAllergens,careProfileRevision,recall,days=1,texture,today=childToday()}={}){
 check([1,7].includes(days),'Only 1- or 7-day charts are supported');
 const safety=childDietEligibility({assessment,assessmentResult,hasOpenReferral,knownAllergens,careProfileRevision,today,context:recall?.context??{}});
 if(!safety.allowed)return {status:safety.reason,days:[]};
 const stageTextures=safety.stage==='6-8'?DIET_TEXTURES.slice(0,1):safety.stage==='9-11'?DIET_TEXTURES.slice(0,2):safety.stage==='12-23'?DIET_TEXTURES.slice(0,2):['mashed','finely-chopped','reviewed-family'];
 if(!stageTextures.includes(texture))return {status:'need-texture',days:[]};
 const dates=Array.from({length:days},(_,index)=>dateAfter(today,index));
 if(dates.some(date=>band(childAge({...assessment,assessmentDate:date},{today:date}).completedMonths)!==safety.stage))return {status:'feeding-stage-changes',days:[]};
 if(recall?.actualConfirmed!==true||recall?.atypical!=='no'||!recall?.entries?.length)return {status:'need-usual-recall',days:[]};
 const input=validateDietRecall(recall);
 // A small allowlist of exact FCT records, not a blanket certification for
 // raw foods, packed foods, ingredients within recipes or food categories.
 // These entries are only copied from a child's observed, matching recall.
 const plainFoods=new Set(['01_0037','01_0038','01_0039','01_0040','01_0041','02_0013','02_0015','03_0035','03_0042','03_0043','05_0012','05_0013','05_0014','05_0015','05_0016','08_0004','11_0005','11_0006']);
 const data=catalog(state,[],[]);
 const rows=[];
 for(const r of input.entries){
  const item=data.lookup(r.sourceType,r.sourceId),p=portion(r);
  if(r.sourceType!=='food'||!plainFoods.has(r.sourceId)||!item||item.blockedPlan||item.honey||
    !['breakfast','lunch','dinner','snack'].includes(r.occasion)||!r.matchConfirmed||r.additions!=='none'||
    !preparationMatches(item,r.preparation)||!Number.isFinite(p.grams)||p.grams<=0||
    !Number.isFinite(item.get('energy_kcal').value))continue;
  rows.push({sourceType:'food',sourceId:r.sourceId,occasion:r.occasion,time:r.time,preparation:r.preparation,grams:p.grams,estimated:p.estimated,derived:p.derived});
 }
 if(!rows.length)return {status:'need-matching-foods',days:[]};
 const amounts=sumRows(rows,data,{kind:'planned'});
 return {status:'preview',stage:safety.stage,texture,omitted:input.entries.length-rows.length,distinctFoods:new Set(rows.map(r=>r.sourceId)).size,repeatBaseline:days===7,
  days:dates.map((date,i)=>({day:i+1,date,summary:amounts.summary,rows:amounts.rows.map((r,j)=>({...r,estimated:rows[j].estimated,derived:rows[j].derived}))}))};
}
