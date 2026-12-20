import {analyzeRecipe} from './recipe-core.js';
import {comparisonIssue} from './compatibility-core.js';
import {calendarProcurement} from './procurement-calendar-core.js';
import {productionPlan} from './production-core.js';
import {childRequirements} from './child-requirements-core.js';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,90}$/.test(x);
const inRange=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const nonempty=x=>typeof x==='string'&&x.trim().length>0&&x.length<=150;
const check=(ok,message)=>{if(!ok)throw Error(message);};
const textures={'6-8':['mashed'],'9-11':['mashed','finely-chopped','reviewed-soft-finger-food'],'12-23':['mashed','finely-chopped','reviewed-soft-finger-food','modified-family'],'24+':['mashed','finely-chopped','reviewed-soft-finger-food','modified-family','reviewed-family']};
const stage=m=>m<9?'6-8':m<12?'9-11':m<24?'12-23':'24+';
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const notes=Object.freeze([
  'Planned serving, not measured consumption or treatment.',
  'Suitability metadata is user-entered; the software does not certify texture, food safety or allergen absence.',
  'Unknown nutrient composition, cooked yield or gross purchase remains unknown.',
  'No transfer, stock posting, recalculation of legacy group requirements or programme overwrite occurs.'
]);
export const childRecipeReviewSignature=recipe=>JSON.stringify(recipe);
const previewFacts=new WeakMap(),approvedFacts=new WeakMap();
function eligible(group,review,recipeId,recipe){
  check(group?.kind==='child-cohort'&&id(group.id)&&nonempty(group.label)&&Number.isSafeInteger(group.count)&&inRange(group.count,1,1e8),'Invalid child cohort');
  check(Number.isSafeInteger(group.minAgeMonths)&&Number.isSafeInteger(group.maxAgeMonths)&&inRange(group.minAgeMonths,6,228)&&inRange(group.maxAgeMonths,group.minAgeMonths,228),'No complementary food plan below 6 completed months or outside verified age bounds');
  check(stage(group.minAgeMonths)===stage(group.maxAgeMonths),'Split cohorts crossing a feeding-stage boundary');
  // Only from current reviewed screening or documented programme eligibility, not from a recipe score.
  check(group.eligibility==='preventive_eligible'&&nonempty(group.eligibilityRecordRef),'Unknown/referral/specialized assessment eligibility blocks preventive planning');
  check(review?.recipeId===recipeId&&review.recipeSignature===childRecipeReviewSignature(recipe)&&review?.cohortId===group.id&&date(review?.date)&&review?.userConfirmed===true&&
    textures[stage(group.minAgeMonths)].includes(review.texture)&&review.chokingChecked===true&&review.allergenChecked===true&&
    review.ageRestrictionsChecked===true&&review.preparationChecked===true&&review.noContraindication===true,
    'Review this recipe, texture, choking, allergens, age restrictions and preparation for this cohort');
}
export function previewChildDish(foodState,profiles,{recipeId,recipe,groups,allocations,buffer=0}={}){
  check(id(recipeId)&&nonempty(recipe?.name),'Use a named canonical recipe snapshot');
  check(Array.isArray(groups)&&groups.length&&groups.length<=30&&new Set(groups.map(g=>g?.id)).size===groups.length,'Use unique child cohort IDs');
  check(Array.isArray(allocations)&&allocations.length&&allocations.length<=groups.length&&new Set(allocations.map(a=>a?.cohortId)).size===allocations.length,'Use one allocation per participating cohort');
  check(inRange(buffer,0,100),'Invalid preparation buffer');
  const groupRows=allocations.map(a=>{
    const group=groups.find(g=>g.id===a.cohortId);eligible(group,a.review,recipeId,recipe);
    check(a.mode==='reviewed-grams'&&inRange(a.grams,.001,10000),'Review and enter positive grams per child explicitly');
    return {group,a};
  });
  const analysis=analyzeRecipe(foodState,recipe,profiles);
  check(inRange(analysis.finalWeight,.001,1e9),'A known source-backed or measured cooked batch weight is required for gram portions');
  const energyRow=analysis.rows.find(r=>r.key==='energy_kcal');
  const energyBatch=comparisonIssue('energy_kcal',energyRow,'kcal',{batch:true})?null:energyRow.cooked.total;
  const rows=groupRows.map(({group,a})=>{
    const fraction=a.grams/analysis.finalWeight;check(inRange(fraction,1e-12,1e9),'Invalid cooked recipe fraction');
    const min=childRequirements({ageMonths:group.minAgeMonths,sex:group.sex,breastfeeding:group.breastfeeding,ironBioavailabilityPct:group.ironBioavailabilityPct,zincBioavailability:group.zincBioavailability});
    const max=childRequirements({ageMonths:group.maxAgeMonths,sex:group.sex,breastfeeding:group.breastfeeding,ironBioavailabilityPct:group.ironBioavailabilityPct,zincBioavailability:group.zincBioavailability});
    const references=Object.fromEntries(Object.entries(min.wholeDietDaily).map(([k,v])=>[k,v?.id===max.wholeDietDaily[k]?.id?v:null]));
    return {
      groupId:group.id,group:group.label,count:group.count,grams:a.grams,served_g:a.grams*group.count,fraction,buffer,
      energy:energyBatch===null?null:energyBatch*fraction,plannedOnly:true,
      complementaryEnergyReference:min.complementaryDaily.energy_kcal,
      wholeDietReferences:references
    };
  });
  const servedScale=rows.reduce((sum,r)=>sum+r.count*r.fraction,0);
  const productionScale=servedScale*(1+buffer/100);check(inRange(productionScale,1e-12,1e12),'Unsupported batch scale');
  const density=analysis.rows.filter(r=>r.aggregation==='sum_amount').map(r=>{
    const issue=comparisonIssue(r.key,r,r.unit,{batch:true}),batchAmount=issue?null:r.cooked.total;
    return {key:r.key,label:r.label,unit:r.unit,batchAmount,estimatedSubtotal:r.cooked.total,
      per100g:batchAmount===null?null:batchAmount*100/analysis.finalWeight,
      per100kcal:batchAmount===null||!(energyBatch>0)?null:batchAmount*100/energyBatch,
      portions:rows.map(g=>({groupId:g.groupId,amount:batchAmount===null?null:batchAmount*g.fraction})),
      status:issue??'complete',coverage:r.cooked.coverage,estimated:r.contributions.some(c=>c.assumed),
      provenance:r.contributions.map(c=>({foodCode:c.code,page:c.source_page,quality:c.source_quality,retention:c.factor}))
    };
  });
  const ingredients=analysis.lines.map(l=>{
    const unresolved=l.foodState==='prepared'&&l.purchaseState!=='prepared';
    return {code:l.code,name:l.name,edible_g:l.edible*productionScale,purchase_g:unresolved||l.purchase===null?null:l.purchase*productionScale,
      ep:l.ep,source:l.epSource,purchaseState:unresolved?'raw procurement unresolved':l.purchaseState};
  });
  const assumptions=[...analysis.warnings,...notes];
  return {kind:'child-dish-preview',recipeId,recipe:recipe.name,rows,density,ingredients,servedScale,productionScale,buffer,
    cookedBatchGrams:analysis.finalWeight,cookedYield:analysis.yieldInfo,assumptions};
}
// Separate child result envelope, compatible only with two pure downstream readers below.
// Neither the legacy Population UI nor its calendar save/restore may accept this envelope.
export function previewChildProgramme(foodState,profiles,p){
  check(p?.kind==='child-programme'&&p.schema===1&&/^child_[A-Za-z0-9_-]{1,70}$/.test(p.id)&&nonempty(p.name),'Invalid isolated child programme');
  check(Array.isArray(p.dates)&&p.dates.length&&p.dates.length<=366&&p.dates.every(date)&&new Set(p.dates).size===p.dates.length,'Invalid/duplicate feeding dates');
  check(Array.isArray(p.meals)&&p.meals.length&&p.meals.length<=2196,'Select planned meals explicitly');
  check(Array.isArray(p.recipes)&&p.recipes.length<=200&&new Set(p.recipes.map(x=>x?.id)).size===p.recipes.length,'Invalid/duplicate recipe snapshots');
  const seen=new Set(),dishes=[],purchase=[],missing=[],details=[]; const feedingDays=[...p.dates].sort();
  const slots=Object.create(null);
  for(const m of p.meals){
    check(feedingDays.includes(m?.date)&&id(m?.slot)&&!seen.has(m.date+'|'+m.slot),'Invalid or duplicate meal');seen.add(m.date+'|'+m.slot);
    check(Array.isArray(m.dishes)&&m.dishes.length<=12&&new Set(m.dishes.map(d=>d?.recipeId)).size===m.dishes.length,'Invalid or duplicate dish');
    const existing=slots[m.date]??[];existing.push(m.slot);slots[m.date]=existing;
    if(!m.dishes.length){missing.push({date:m.date,slot:m.slot});continue;}
    for(const d of m.dishes){
      check(details.length<3000,'Child programme dish limit exceeded');
      const recipe=p.recipes.find(r=>r.id===d.recipeId)?.recipe;
      const out=previewChildDish(foodState,profiles,{...d,recipe,groups:p.groups});
      details.push({date:m.date,slot:m.slot,...out});
      dishes.push(...out.rows.map(row=>({date:m.date,slot:m.slot,recipeId:d.recipeId,recipe:out.recipe,...row,assumptions:out.assumptions})));
      purchase.push(...out.ingredients.map(row=>({date:m.date,slot:m.slot,recipeId:d.recipeId,...row,assumptions:out.assumptions})));
      check(purchase.length<=100000,'Child programme ingredients exceed supported size');
    }
  }
  for(const d of feedingDays)check(slots[d]?.length,'Each feeding date needs explicit meal slots');
  const days=[];for(let t=Date.parse(feedingDays[0]);t<=Date.parse(feedingDays.at(-1));t+=86400000){check(days.length<366,'Programme date span exceeds 366 calendar days');days.push(new Date(t).toISOString().slice(0,10));}
  const result={kind:'child-programme-preview',schema:1,programmeId:p.id,name:p.name,days,feedingDays,dishes,purchase,missing,details,warnings:[...notes],completeCalendar:!missing.length};
  previewFacts.set(result,{input:JSON.stringify(p),output:JSON.stringify(result),revision:foodState.revision});
  return result;
}
export function reviewChildProgramme(foodState,profiles,p,expectedPreview,{confirmed=false}={}){
  check(confirmed&&expectedPreview?.kind==='child-programme-preview','Explicitly review and confirm this child programme preview');
  const expected=previewFacts.get(expectedPreview);
  check(expected&&expected.input===JSON.stringify(p)&&expected.revision===foodState.revision,'Programme or food database changed; calculate and review again');
  const current=previewChildProgramme(foodState,profiles,p);
  check(current.completeCalendar,'Complete every listed meal before confirming');
  check(JSON.stringify(current)===expected.output&&JSON.stringify(expectedPreview)===expected.output,'Preview changed; calculate and review again');
  // This is an in-memory reviewed result, not a durable signature or professional certification.
  const approved={...current,kind:'child-programme-reviewed'};
  approvedFacts.set(approved,JSON.stringify(approved));
  return approved;
}
export function childProgrammeOperations(reviewed,{production=null,procurement=null}={}){
  check(reviewed?.kind==='child-programme-reviewed'&&reviewed.completeCalendar&&approvedFacts.get(reviewed)===JSON.stringify(reviewed),'Review the child programme first');
  if(production!==null&&Object.keys(production.attendance??{}).length){
    const rows=reviewed.dishes.filter(r=>r.date===production.date&&r.slot===production.slot&&r.recipeId===production.recipeId);
    check(Object.entries(production.attendance).every(([id,count])=>rows.some(r=>r.groupId===id&&Number.isSafeInteger(count)&&count>=0&&count<=r.count)),
      'Attendance cannot add children outside the current reviewed cohort');
  }
  return {production:production===null?null:productionPlan(reviewed,production),
    procurement:procurement===null?null:calendarProcurement(reviewed,procurement)};
}
