import {childAge,childToday,parseChildDate} from './child-age-core.js';
import {assessChildAnthro} from './child-anthro-core.js';
import {validateChildRegistry} from './child-storage.js';
import {childRequirements,CHILD_TARGET_DATA_VERSION} from './child-requirements-core.js';
import {childFeedingGuidance} from './child-feeding-core.js';
import {validateGroup,groupRequirements,validateGuideline,FIELDS} from './guideline-core.js';
import {dayRange,MEALS} from './unified-menu-core.js';
import {calendarProcurement} from './procurement-calendar-core.js';
import {commonBaseMassBalance,mixedRecipeSnapshot,mixedPurchase,mixedComposition} from './mixed-common-base-core.js';
import {reconcileProgrammeCohorts} from './programme-cohort-reconciliation-core.js';
const ensure=(e,m)=>{if(!e)throw Error(m);};
const qty=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const number=(v,min,max)=>Number.isSafeInteger(v)&&qty(v,min,max);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,90}$/.test(x);
const label=(x,max=140)=>typeof x==='string'&&x.trim()&&x.length<=max;
const list=(x,max)=>Array.isArray(x)&&x.length<=max;
const unique=(x,f)=>new Set(x.map(f)).size===x.length;
const plain=x=>x!=null&&typeof x==='object'&&[null,Object.prototype].includes(Object.getPrototypeOf(x));
const date=x=>!!parseChildDate(x);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const freeze=o=>o&&typeof o==='object'?(Object.values(o).forEach(freeze),Object.freeze(o)):o;
export const MIXED_PROGRAMME_SCHEMA=1;
export const MIXED_STRATEGIES=Object.freeze(['portion','texture','common-base','separate']);
export const MIXED_COHORT_TYPES=Object.freeze(['child','general','adult','maternal','older-adult','mixed']);
export const MIXED_COHORT_POLICIES=Object.freeze(['child-workspace','adult-only','under-five-only']);
const policyValue=(value='child-workspace')=>{
 ensure(MIXED_COHORT_POLICIES.includes(value),'Invalid mixed cohort policy');return value;
};
export function mixedCohortAllowed(cohort,cohortPolicy='child-workspace'){
 const policy=policyValue(cohortPolicy);
 if(!MIXED_COHORT_TYPES.includes(cohort?.type))return false;
 if(policy==='child-workspace')return true;
 const a=cohort.age;
 if(policy==='under-five-only')return cohort.type==='child'&&(
  (a?.unit==='months'&&number(a.min,0,59)&&number(a.max,a.min,59))||
  (a?.unit==='years'&&number(a.min,0,4)&&number(a.max,a.min,4)));
 return cohort.type!=='child'&&cohort.source!=='screened-registry'&&a?.unit==='years'&&number(a.min,18,120)&&number(a.max,a.min,120);
}
const eligibleStages=['base','preg1','preg2','preg3','lac1','lac2','pregUnknown','lacUnknown','overlap'];
const textures={
 '6-8':['mashed'],'9-11':['mashed','finely-chopped','reviewed-soft-finger-food'],
 '12-23':['mashed','finely-chopped','reviewed-soft-finger-food','modified-family'],
 '24-35':['mashed','finely-chopped','reviewed-soft-finger-food','modified-family','reviewed-family'],
 '36-59':['mashed','finely-chopped','reviewed-soft-finger-food','modified-family','reviewed-family'],
 '60+':['mashed','finely-chopped','modified-family','reviewed-family']
};
export const mixedChildStage=m=>m<6?'0-5':m<9?'6-8':m<12?'9-11':m<24?'12-23':m<36?'24-35':m<60?'36-59':'60+';
const issuedRegistry=new WeakMap(),previews=new WeakMap(),approvals=new WeakMap();
export function collectMixedRegistryCohorts({snapshot,from,to,tables,language='en',today=childToday()}={}){
 ensure(date(from)&&date(to)&&from<=to&&to===today,'Review current local assessment period');
 const checked=validateChildRegistry(snapshot),byChild=new Map(),ties=new Set();
 for(const r of checked.assessments.filter(x=>x.assessmentDate>=from&&x.assessmentDate<=to).sort((a,b)=>b.assessmentDate.localeCompare(a.assessmentDate))){
  const old=byChild.get(r.childId);
  if(!old)byChild.set(r.childId,r);
  else if(old.assessmentDate===r.assessmentDate)ties.add(r.childId);
 }
 const facts=new Map(), groups=new Map(), bn=language==='bn';let held=0;
 for(const [childId,r] of byChild){
  const current=childAge({dateOfBirth:r.dateOfBirth,assessmentDate:to},{today}), at=childAge(r,{today});
  const unresolved=checked.referrals.some(f=>f.childId===childId&&f.urgency!=='routine-review'&&(
    f.status!=='attended'||f.professionalReview!=='professional-review-recorded'||f.reassessmentId!==r.id));
  if(ties.has(childId)||unresolved||current.status!=='exact'||at.status!=='exact'||current.completedMonths!==at.completedMonths||
     current.completedMonths<6||current.completedMonths>=216||r.context?.dangerSigns!=='no'||r.context?.medicalComplication!=='no'||
     (current.completedMonths<24&&!['yes','no'].includes(r.breastFeeding))){held++;continue;}
  const c=r.context;
  const anthro=assessChildAnthro({sex:r.sex,ageDays:at.ageDays,ageMonths:at.completedMonths,weightKg:r.weightKg,lengthHeightCm:r.heightCm,
   position:r.position,muacMm:r.muacMm,oedema:r.oedema,clinical:{dangerSigns:false,acuteMedicalComplication:false,
   recentWeightLoss:c.recentWeightLoss==='yes',failureToGain:c.failureToGain==='yes',feedingDifficulty:c.feedingDifficulty==='yes',visibleWasting:c.visibleWasting==='yes'}},tables);
  if(anthro.referral.preventivePlanBlocked){held++;continue;}
  const age=current.completedMonths, sex=r.sex.toUpperCase(), breastfeeding=r.breastFeeding, key='reg_'+age+'_'+sex+'_'+breastfeeding;
  if(!groups.has(key)){
   groups.set(key,{id:key,type:'child',source:'screened-registry',label:bn?age+' মাস · '+(sex==='M'?'ছেলে':'মেয়ে')+' · '+({yes:'বুকের দুধ খায়',no:'বুকের দুধ খায় না',unknown:'দুধের অবস্থা অজানা'}[breastfeeding]):
    age+' mo · '+sex+' · '+({yes:'breastfed',no:'not breastfed',unknown:'feeding unknown'}[breastfeeding]),
    count:0,age:{min:age,max:age,unit:'months'},sex,feedingStage:mixedChildStage(age),breastfeeding,coverage:'selected-meals',
    restrictions:[],assumptions:[],foodGroups:[]});
   facts.set(key,{dates:[],age});
  }
  groups.get(key).count++;facts.get(key).dates.push(r.dateOfBirth);
 }
 const result=freeze({kind:'mixed-screened-cohorts',schema:1,revision:checked.revision,from,to,assessed:byChild.size,held,groups:[...groups.values()]});
 issuedRegistry.set(result,{facts,signature:JSON.stringify(result)});
 return result;
}
function ageBand(a,type){
 ensure(plain(a)&&['months','years'].includes(a.unit)&&number(a.min,0,1440)&&number(a.max,a.min,1451),'Enter a valid completed age range and unit');
 const months=a.unit==='months'?[a.min,a.max]:[a.min*12,a.max*12+11];
 if(type==='child')ensure(months[1]<216,'Use a child age below 18 completed years');
 else ensure(a.unit==='years'&&a.min>=18&&a.max<=120,'Adult/maternal groups use completed years, ages 18–120');
 return months;
}
function strings(xs,limit=30){ensure(list(xs??[],limit)&&(xs??[]).every(v=>label(v,150)),'Use bounded assumptions and restrictions');return [...(xs??[])];}
function restrictCodes(xs){ensure(list(xs??[],60)&&(xs??[]).every(id)&&unique(xs??[],x=>x),'Use unique canonical restricted food IDs');return [...(xs??[])];}
function references(guide,g){
 if(g.type==='child'){
  const refs=(g.distribution??[{min:g.min,max:g.max,sex:g.sex}]).flatMap(b=>{
   const ages=Array.from({length:b.max-b.min+1},(_,i)=>b.min+i);
   return ages.flatMap(age=>(b.sex==='mixed'?['M','F']:b.sex==='unknown'?[null]:[b.sex]).map(sex=>childRequirements({ageMonths:age,sex,
    breastfeeding:g.breastfeeding,ironBioavailabilityPct:g.ironBioavailabilityPct??null,zincBioavailability:g.zincBioavailability??null})));
  });
  const shared=(set,k)=>{const v=refs[0]?.[set]?.[k];return v&&refs.every(r=>r[set][k]?.id===v.id)?v:null;};
  const whole=Object.fromEntries(Object.keys(refs[0]?.wholeDietDaily??{}).map(k=>[k,shared('wholeDietDaily',k)]));
  const feed=(m)=>childFeedingGuidance({completedMonths:m,breastfeeding:({yes:'breastfed',no:'not_breastfed'}[g.breastfeeding]??null),
    referralStatus:g.reviewable?'clear':null});
  const upperLimits=Object.fromEntries(Object.keys(refs[0]?.upperLimitsDaily??{}).map(k=>[k,shared('upperLimitsDaily',k)]));
  return {kind:'child',wholeDiet:whole,upperLimits,complementary:{energy_kcal:shared('complementaryDaily','energy_kcal')},
   feeding:feed(g.min),notes:[...new Set(refs.flatMap(x=>x.notes))]};
 }
 const profiles=(g.distribution??[{min:g.age.min,max:g.age.max,sex:g.sex,count:g.count}]).map(x=>
  validateGroup({...g.profile,label:g.label,minAge:x.min,maxAge:x.max,sex:x.sex,count:x.count,stage:g.type==='maternal'?g.profile.stage:'base'}));
 const rs=profiles.map(p=>groupRequirements(guide,p));
 return {kind:g.type,wholeDiet:Object.fromEntries(Object.keys(FIELDS).map(k=>{
  const vs=rs.map(r=>r[k]),resolved=vs.every(v=>v?.range&&equal(v.reference??null,vs[0].reference??null));
  if(!resolved)return [k,null];
  return [k,{unit:FIELDS[k][1]+'/day',basis:'daily_total_diet',range:[Math.min(...vs.map(x=>x.range[0])),Math.max(...vs.map(x=>x.range[1]))],
   pages:[...new Set(vs.flatMap(x=>x.pages))],notes:[...new Set(vs.flatMap(x=>x.notes))],reference:vs[0].reference??null,source:'Existing Population requirements; no same-person maternal overlap allocation.'}];
 })),complementary:{},notes:['Distribution describes selected groups; requirement shown as bounds, not assumed averages.']};
}
function validateCohort(g,input){
 ensure(plain(g)&&id(g.id)&&label(g.label)&&MIXED_COHORT_TYPES.includes(g.type)&&number(g.count,1,1e7),'Choose valid, named, distinct cohorts');
 ensure(['selected-meals','full-day'].includes(g.coverage),'Mark each cohort coverage (descriptive, not a target conversion)');
 const [min,max]=ageBand(g.age,g.type), child=g.type==='child';
 ensure((child?['M','F','mixed','unknown']:['M','F','mixed']).includes(g.sex),'Select reference sex or a documented distribution');
 ensure(!Object.hasOwn(g,'dateOfBirth')&&!Object.hasOwn(g,'childId'),'Mixed groups must not carry individual records');
 if(g.type==='older-adult')ensure(g.age.min>=60,'Older-adult profile begins at the legacy reference range of 60 years');
 if(g.type==='adult')ensure(g.age.max<60,'Use general/mixed or older-adult profile for ages 60+');
 let distribution=null;
 if(g.distribution?.length){
  ensure(list(g.distribution,40)&&g.distribution.every(s=>plain(s)&&['M','F'].includes(s.sex)&&number(s.count,1,g.count)&&number(s.age,g.age.min,g.age.max)&&(!['M','F'].includes(g.sex)||s.sex===g.sex))&&
   unique(g.distribution,s=>s.age+'|'+s.sex)&&g.distribution.reduce((sum,s)=>sum+s.count,0)===g.count,'Sex/age strata must be unique, within range and sum to headcount');
  distribution=g.distribution.map(s=>{const band=ageBand({min:s.age,max:s.age,unit:g.age.unit},g.type);return {...s,min:child?band[0]:s.age,max:child?band[1]:s.age};});
 }
 const profile=g.profile??null;
 if(g.type==='maternal')ensure(g.sex==='F'&&plain(profile)&&eligibleStages.includes(profile.stage)&&profile.stage!=='base','Maternal stage is required; keep the mother’s requirements separate');
 if(!child)ensure(plain(profile),'Read existing Population profile or supply its canonical equivalent');
 if(child){
  ensure(['yes','no','unknown'].includes(g.breastfeeding)&&g.feedingStage===mixedChildStage(min)&&g.feedingStage===mixedChildStage(max),'Split child groups across feeding stages; do not invent a birth date');
  ensure(['direct-aggregate','screened-registry'].includes(g.source),'Set a direct or screened child source');
  if(g.source==='screened-registry'){
   const issued=issuedRegistry.get(input.registry);
   ensure(issued&&issued.signature===JSON.stringify(input.registry)&&input.registry.to===input.today&&
    equal(input.registry.groups.find(x=>x.id===g.id),g),'Rebuild screened groups from the current local registry');
  }else ensure(g.minAgeMonths===undefined&&g.maxAgeMonths===undefined,'Use the actual completed-month or year range');
 }
 const reviewable=!child||min>=6&&(max>=24||['yes','no'].includes(g.breastfeeding));
 return {...g,age:{...g.age},min,max,distribution,profile,reviewable,restrictions:restrictCodes(g.restrictions),assumptions:strings(g.assumptions),foodGroups:strings(g.foodGroups,12)};
}
export function mixedAllocationSignature({date,slot,dishId,cohortId,grams,texture,strategy,assembly}){
 return JSON.stringify([date,slot,dishId,cohortId,grams,texture,strategy,assembly]);
}
const approvalWarnings=Object.freeze(['Preview only: planned portions and recipe estimates are not observed intake, nutrient adequacy, food safety certification or treatment.',
 'Coverage is not evidence that every meal was supplied. Keep maternal, child complementary and other whole-diet references separate.',
 'Calendar/stock transfer requires an explicit reviewed snapshot and a separate operations action.']);
const plannedKey=(d,s)=>d+'|'+s;
function groupFresh(g, input,service){
 if(g.source!=='screened-registry')return true;
 const f=issuedRegistry.get(input.registry).facts.get(g.id);
 return f.dates.every(dateOfBirth=>{const a=childAge({dateOfBirth,assessmentDate:service},{today:service});return a.status==='exact'&&a.completedMonths===f.age;});
}
function projected(a,grams,refG){return Object.fromEntries(Object.entries(a).map(([k,v])=>[k,{...v,amount:v.amount===null?null:v.amount*grams/refG,knownSubtotal:v.knownSubtotal===null?null:v.knownSubtotal*grams/refG}]));}
function makeAllocation({x,g,meal,dishId,recipeName,strategy,assembly,composition,refG,buffer,codes,input}){
 ensure(g&&qty(x.grams,.001,10000),'Enter positive, reviewed cooked grams for each selected cohort');
 ensure(!codes.some(code=>g.restrictions.includes(code)),'Restricted ingredient is present, including anything inherited from the common base');
 const texture=x.texture??null, signature=mixedAllocationSignature({date:meal.date,slot:meal.slot,dishId,cohortId:g.id,grams:x.grams,texture,strategy,assembly});
 if(g.type==='child'){
  ensure(g.reviewable&&groupFresh(g,input,meal.date),'Child cohort is not eligible or crosses a registry age transition; rebuild and re-review');
  ensure(textures[g.feedingStage]?.includes(texture),'Choose a texture reviewed for this child feeding stage');
  const scope=freeze(structuredClone({cohortId:g.id,source:g.source,date:meal.date,slot:meal.slot,dishId,grams:x.grams,signature,
   ingredientCodes:[...codes],ageRange:[g.min,g.max],breastfeeding:g.breastfeeding,strategy,texture,assembly}));
  const ok=input.authorizeChild?.(scope);
  ensure(ok===true,'A current child review is required for this exact serving, texture and ingredient set');
  input.approvalEvidence.push(scope);
 }
 const portion=projected(composition,x.grams,refG);
 return {date:meal.date,slot:meal.slot,recipeId:dishId,recipe:recipeName,groupId:g.id,group:g.label,count:g.count,grams:x.grams,texture,
  served_g:x.grams*g.count,fraction:x.grams/refG,buffer,energy:portion.energy_kcal?.amount??null,portion,plannedOnly:true,assumptions:[...approvalWarnings]};
}
function inputReceipt(input){
 // The plan carries no registry records. The registry qualification is private and same-process.
 return JSON.stringify({plan:input.plan,foodRevision:input.foodState?.revision,profiles:input.profiles,guide:input.guide?.version,
   today:input.today,cohortPolicy:policyValue(input.cohortPolicy),registry:input.registry?.revision??null,registryStart:input.registry?.from??null});
}
export function previewMixedProgramme(opts={}){
 const input={...opts,today:opts.today??childToday(),cohortPolicy:policyValue(opts.cohortPolicy),approvalEvidence:[]}, {foodState,profiles,guide,plan}=input;
 ensure(Array.isArray(foodState?.foods)&&Array.isArray(profiles)&&date(input.today),'Canonical food and cooking reference inputs are required');
 ensure(plain(plan)&&plan.kind==='mixed-programme'&&plan.schema===MIXED_PROGRAMME_SCHEMA&&/^mixed_[A-Za-z0-9_-]{1,75}$/.test(plan.id)&&label(plan.name,120),'Invalid mixed programme identity');
 ensure(list(plan.cohorts,30)&&plan.cohorts.length>=1,'Use 1–30 population cohorts');
 if(input.cohortPolicy==='adult-only'){
  ensure(input.registry==null&&plan.cohorts.every(g=>mixedCohortAllowed(g,input.cohortPolicy)),
   'The Meal Planner adult cohort workspace does not accept child cohorts or child registry data. Use Child Nutrition.');
 }else if(input.cohortPolicy==='under-five-only'){
  ensure(plan.cohorts.every(g=>mixedCohortAllowed(g,input.cohortPolicy)),
   'Child Group Planning only accepts child cohorts from birth through 59 completed months.');
 }else ensure(plan.cohorts.some(g=>g.type==='child'),'Add at least one child cohort; for adult-only use the existing Meal Planner.');
 const membership=reconcileProgrammeCohorts(plan.cohorts.map(g=>validateCohort(g,input)),
  {programmeId:plan.id,confirmed:plan.distinctMembershipReviewed===true});
 validateGuideline(guide);
 const groups=membership.cohorts, lookup=new Map(groups.map(g=>[g.id,g]));
 const groupRefs=groups.map(g=>({id:g.id,programmeId:g.programmeId,sourceWorkspace:g.sourceWorkspace,populationSource:g.populationSource,
  ageUnit:g.ageUnit,ageRange:g.ageRange,referenceSex:g.referenceSex,beneficiaryCount:g.beneficiaryCount,sourceRevision:g.sourceRevision,
  sourceRevisionStatus:g.sourceRevisionStatus,membershipScope:g.membershipScope,overlapReviewStatus:g.overlapReviewStatus,
  label:g.label,type:g.type,source:g.source,count:g.count,age:g.age,sex:g.sex,coverage:g.coverage,feedingStage:g.feedingStage??null,
  profile:g.profile,distribution:g.distribution,
  breastfeeding:g.breastfeeding??null,assumptions:g.assumptions,restrictions:g.restrictions,foodGroups:g.foodGroups,reference:references(guide,g)}));
 ensure(list(plan.recipes,100)&&plan.recipes.every(x=>id(x?.id)&&label(x.recipe?.name))&&unique(plan.recipes,x=>x.id),'Choose distinct named snapshots from Recipe Studio');
 const recipes=new Map(plan.recipes.map(x=>[x.id,x.recipe]));
 ensure(list(plan.meals,1098)&&plan.meals.every(m=>date(m?.date)&&Object.hasOwn(MEALS,m.slot))&&unique(plan.meals,m=>plannedKey(m.date,m.slot)),'Choose unique date/meal entries');
 if(plan.referenceOnly===true){
  ensure(!plan.meals.length&&!plan.recipes.length,'Reference-only preview cannot assign recipes or meals');
  const held=groups.map(g=>({date:input.today,slot:null,cohortId:g.id,reason:g.reviewable?'reference-only-no-meal-selected':'feeding-hold-not-ready'}));
  const result=freeze({kind:'mixed-programme-preview',schema:1,programmeId:plan.id,name:plan.name,days:[input.today],feedingDays:[],dishes:[],purchase:[],missing:[],
   unresolved:held,preparations:[],groups:groupRefs,reviewDate:input.today,referenceOnly:true,warnings:[...approvalWarnings]});
  previews.set(result,{input:inputReceipt(input),output:JSON.stringify(result),foodState,registry:input.registry});return result;
 }
 ensure(plan.meals.length&&plan.recipes.length,'Add a reviewed meal or open a reference-only summary');
 const feedingDays=[...new Set(plan.meals.map(x=>x.date))].sort(), days=dayRange(feedingDays[0],feedingDays.at(-1));
 const dishes=[],purchase=[],missing=[],preparations=[];
 for(const meal of plan.meals){
  ensure(MIXED_STRATEGIES.includes(meal.strategy)&&label(meal.decisionReason,240),'Record preparation strategy and decision reason');
  const allocated=new Set();
  const route=(xs,callback)=>{
   ensure(list(xs,groups.length)&&xs.length&&unique(xs,x=>x?.cohortId),'Allocate one portion per participating cohort and preparation');
   return xs.map(x=>{ensure(!allocated.has(x.cohortId),'One origin per cohort per recipe strategy at this meal');allocated.add(x.cohortId);return callback(x,lookup.get(x.cohortId));});
  };
  if(meal.strategy==='common-base'){
   const prep=commonBaseMassBalance({...meal.common,foodState,profiles,recipes});
   const perBranch=[];
   for(const b of prep.routed){
    const definition=meal.common.branches.find(x=>x.id===b.id);
    const assembly={base:recipes.get(meal.common.baseRecipeId),strategy:'common-base',common:meal.common,branch:b.id,addition:recipes.get(definition.addRecipeId)??null};
    const rows=route(definition.allocations,(x,g)=>makeAllocation({x,g,meal,dishId:b.id,recipeName:b.label,strategy:meal.strategy,assembly,
     composition:b.composition,refG:b.finalG,buffer:0,codes:b.ingredientCodes,input}));
    const total=rows.reduce((s,x)=>s+x.served_g,0), kept=definition.remainderG;
    ensure(qty(kept,0,1e9)&&Math.abs(total+kept-b.finalG)<=1e-7*Math.max(1,b.finalG),'Branch servings plus declared unserved output must equal final branch mass');
    // Canonical capture receives full balance. The branch buffer represents explicit measured unserved output, never a second procurement multiplier.
    const buffer=100*kept/total;
    ensure(qty(buffer,0,100),'Unserved branch weight exceeds supported service reserve; split the batch');
    rows.forEach(r=>{r.buffer=buffer;r.baseBranch=true;});dishes.push(...rows);
    perBranch.push({branchId:b.id,preparedG:b.finalG,plannedServedG:total,remainderG:kept,purchase:b.attribution});
    purchase.push(...b.attribution.map(x=>({date:meal.date,slot:meal.slot,recipeId:b.id,...x,assumptions:b.assumptions})));
   }
   purchase.push(...prep.remainderPurchase.map(x=>({date:meal.date,slot:meal.slot,recipeId:'base_remainder',...x,assumptions:['Unserved base reserve/waste; not assigned to a cohort.']})));
   preparations.push({date:meal.date,slot:meal.slot,strategy:meal.strategy,decisionReason:meal.decisionReason,baseOutputG:prep.baseOutputG,
    reservedBaseG:prep.reservedBaseG,baseWasteG:prep.baseWasteG,baseYield:prep.baseYield,routes:perBranch});
  }else{
   ensure(list(meal.dishes,12)&&meal.dishes.length&&unique(meal.dishes,d=>d?.id),'Choose distinct serving dishes');
   ensure(meal.strategy==='separate'?meal.dishes.length>=2:meal.dishes.length===1,'Use one common recipe for portion/texture or at least two for separate preparation');
   if(meal.strategy==='separate')ensure(unique(meal.dishes,d=>d.recipeId),'Separate preparation requires distinct canonical recipe snapshots');
   for(const d of meal.dishes){
    ensure(id(d.id)&&id(d.recipeId)&&recipes.has(d.recipeId)&&qty(d.buffer??0,0,100),'Choose a saved recipe and valid preparation buffer');
    const recipe=recipes.get(d.recipeId), analysis=mixedRecipeSnapshot(foodState,profiles,recipe), composition=mixedComposition(analysis);
    const rows=route(d.allocations,(x,g)=>makeAllocation({x,g,meal,dishId:d.id,recipeName:recipe.name,strategy:meal.strategy,assembly:recipe,
     composition,refG:analysis.finalWeight,buffer:d.buffer??0,codes:analysis.lines.map(r=>r.code),input}));
    if(meal.strategy==='portion')ensure(new Set(rows.map(r=>r.texture).filter(Boolean)).size<=1,'Use texture strategy when child textures differ');
    if(meal.strategy==='texture')ensure(d.homogeneous===true&&d.textureOnlyNoIngredientChanges===true,'Confirm texture-only manipulation without ingredient changes or unaccounted cooking losses');
    dishes.push(...rows);
    const scale=rows.reduce((sum,r)=>sum+r.fraction*r.count,0)*(1+(d.buffer??0)/100);
    purchase.push(...mixedPurchase(analysis,scale,meal.strategy).map(x=>({date:meal.date,slot:meal.slot,recipeId:d.id,...x,assumptions:analysis.warnings})));
   }
   preparations.push({date:meal.date,slot:meal.slot,strategy:meal.strategy,decisionReason:meal.decisionReason});
  }
  // Explicitly surface unserved cohorts. This does not prescribe participation at every meal.
  for(const g of groups)if(!allocated.has(g.id))missing.push({date:meal.date,slot:meal.slot,cohortId:g.id,reason:'no-reviewed-portion'});
  ensure(dishes.length<=7500&&purchase.length<=50000,'Split programme: too many planned rows');
 }
 const covered=new Set(dishes.map(r=>r.groupId));
 ensure(groups.every(g=>!g.reviewable||covered.has(g.id)),'Every eligible selected group needs at least one reviewed serving; held or incomplete child groups must remain unserved');
 const result=freeze({kind:'mixed-programme-preview',schema:1,programmeId:plan.id,name:plan.name,days,feedingDays,dishes,purchase,missing:[],
  unresolved:missing,preparations,groups:groupRefs,cohortReconciliation:membership,reviewDate:input.today,
  warnings:[...approvalWarnings,membership.uncertainty]});
 previews.set(result,{input:inputReceipt(input),output:JSON.stringify(result),foodState,registry:input.registry,approvalEvidence:input.approvalEvidence});
 return result;
}
export function reviewMixedProgramme(opts,preview,{confirmed=false,acknowledgeUnresolved=false}={}){
 const facts=previews.get(preview),input={...opts,today:opts.today??childToday()};
 ensure(confirmed===true&&facts&&facts.foodState===opts.foodState&&facts.registry===opts.registry&&facts.input===inputReceipt(input),'Inputs changed; calculate and confirm a fresh preview');
 ensure(!preview.referenceOnly&&preview.dishes.length,'Reference-only and held cohorts cannot be transferred as served meals');
 ensure(!preview.unresolved.length||acknowledgeUnresolved===true,'Review unserved cohort/meal pairs explicitly');
 const current=previewMixedProgramme(opts);
 ensure(JSON.stringify(current)===facts.output,'Source calculation no longer matches the preview');
 const exact=previews.get(current).approvalEvidence??[];
 for(const evidence of exact)ensure(opts.authorizeChildTransfer?.(evidence)===true,
  'Transfer withheld: independent programme ingredient evidence was not verified for each child serving.');
 const approved=freeze({...preview,kind:'mixed-programme-reviewed'});
 const p=opts.plan;
 const keys=['id','programmeId','sourceWorkspace','populationSource','sourceRevision','sourceRevisionStatus','membershipScope','overlapReviewStatus',
  'type','source','label','count','age','ageUnit','ageRange','referenceSex','beneficiaryCount','sex','coverage','feedingStage','breastfeeding',
  'profile','distribution','min','max','reviewable','restrictions','assumptions','foodGroups','ironBioavailabilityPct','zincBioavailability'];
 const aggregate={kind:'mixed-programme',id:p.id,name:p.name,schema:MIXED_PROGRAMME_SCHEMA,
  distinctMembershipReviewed:p.distinctMembershipReviewed,cohortReconciliation:approved.cohortReconciliation,groups:approved.groups,
  cohorts:current.groups.map(g=>Object.fromEntries(keys.filter(k=>Object.hasOwn(g,k)).map(k=>[k,g[k]]))),
  meals:p.meals.map(m=>({date:m.date,slot:m.slot,strategy:m.strategy,decisionReason:m.decisionReason,...(m.strategy==='common-base'?{common:m.common}:{dishes:m.dishes})})),
  recipes:p.recipes.map(r=>({id:r.id,recipe:r.recipe}))};
 const f=opts.foodState.source??{};
 const source={registryRevision:opts.registry?.revision??null,screeningFrom:opts.registry?.from??null,screeningTo:opts.registry?.to??null,
  foodVersion:[f.version??'unversioned',opts.foodState.revision??'unknown',f.modified===true?'modified':'original',f.pdf_sha256??'no-source-digest'].join(' · '),
  referenceVersion:opts.guide.version+' + '+CHILD_TARGET_DATA_VERSION};
 approvals.set(approved,freeze({plan:structuredClone(aggregate),source,cohortPolicy:policyValue(opts.cohortPolicy)}));
 return approved;
}
export function readReviewedMixedProgramme(reviewed,{cohortPolicy}={}){
 ensure(approvals.has(reviewed),'Only an exact, app-issued reviewed mixed programme can feed Calendar or stock preview');
 if(cohortPolicy!==undefined)ensure(approvals.get(reviewed).cohortPolicy===policyValue(cohortPolicy),'Reviewed programme belongs to a different workspace policy');
 return reviewed;
}
export function readReviewedMixedProgrammePlan(reviewed,options){
 readReviewedMixedProgramme(reviewed,options);return approvals.get(reviewed).plan;
}
export function readReviewedMixedProgrammeSource(reviewed,options){
 readReviewedMixedProgramme(reviewed,options);return approvals.get(reviewed).source;
}
export function mixedProcurement(result,range){
 ensure(previews.has(result)||approvals.has(result),'Calculate the mixed programme first');
 return calendarProcurement(result,range);
}
export function compareMixedPreparations(first,second){
 ensure((previews.has(first)||approvals.has(first))&&(previews.has(second)||approvals.has(second)),'Compare two app-issued preparation results');
 const groupSig=r=>r.groups.map(({id,type,count,age,coverage,sex,feedingStage,breastfeeding,restrictions,reference,
  programmeId,sourceWorkspace,populationSource,sourceRevision,membershipScope,overlapReviewStatus})=>
  ({id,type,count,age,coverage,sex,feedingStage,breastfeeding,restrictions,reference,programmeId,sourceWorkspace,populationSource,
   sourceRevision,membershipScope,overlapReviewStatus}));
 ensure(equal(groupSig(first),groupSig(second))&&equal(first.feedingDays,second.feedingDays)&&equal(first.preparations.map(x=>[x.date,x.slot]),second.preparations.map(x=>[x.date,x.slot])),'Compare the same groups, requirements and meal/date scope');
 const row=(r,d)=>r.dishes.find(x=>x.date===d.date&&x.slot===d.slot&&x.groupId===d.groupId);
 const anchors=new Map([...first.dishes,...second.dishes].map(d=>[d.date+'|'+d.slot+'|'+d.groupId,d]));
 return freeze({kind:'mixed-preparation-comparison',beforeReasons:first.preparations,afterReasons:second.preparations,
  rows:[...anchors.values()].map(d=>{const a=row(first,d),b=row(second,d);
   const nutrients=Object.fromEntries([...new Set([...Object.keys(a?.portion??{}),...Object.keys(b?.portion??{})])].map(k=>{
    const x=a?.portion[k],y=b?.portion[k],compatible=x&&y&&x.unit===y.unit&&x.tagname===y.tagname;
    const before=x?.amount??null,after=y?.amount??null;
    return [k,{unit:compatible?x.unit:null,before:compatible?before:null,after:compatible?after:null,delta:compatible&&before!==null&&after!==null?after-before:null}];
   }));
   return {date:d.date,slot:d.slot,groupId:d.groupId,group:d.group,gramsBefore:a?.grams??null,gramsAfter:b?.grams??null,nutrients,
    energyBefore:a?.energy??null,energyAfter:b?.energy??null,unknown:!a||!b||a.energy===null||b.energy===null};}),
  notes:['Differences describe planned food, not an adequacy or feasibility ranking. Unknown remains unresolved.']});
}
