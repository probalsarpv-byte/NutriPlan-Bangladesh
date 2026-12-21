import {getFoodState} from './app.js';
import {getRecipeProfiles,getRecipeLibrary,areSavedChildRecipesCurrent} from './recipe-ui.js';
import {fixedPopulationForRecipe} from './guideline-ui.js';
import {openChildStore} from './child-storage.js';
import {loadChildAnthroReferences} from './child-anthro-core.js';
import {childToday} from './child-age-core.js';
import {MEALS} from './unified-menu-core.js';
import {childRecipeReviewSignature} from './child-programme-adapter.js';
import {collectMixedRegistryCohorts,previewMixedProgramme,reviewMixedProgramme,mixedProcurement,
 compareMixedPreparations,readReviewedMixedProgramme,readReviewedMixedProgrammePlan,readReviewedMixedProgrammeSource,mixedChildStage,MIXED_PROGRAMME_SCHEMA,mixedCohortAllowed,MIXED_COHORT_POLICIES} from './mixed-programme-core.js';
const E=(tag,word=null,attrs={})=>{const x=document.createElement(tag);if(word!=null)x.textContent=word;for(const [k,v] of Object.entries(attrs))if(v!=null)x.setAttribute(k,String(v));return x;};
const plus=(x,...children)=>{x.append(...children);return x;};
const input=(name,type='text',attr={})=>E('input',null,{name,type,...attr});
const opt=(k,v)=>E('option',v,{value:k});
const select=(name,choices,initial)=>{const x=E('select',null,{name});x.append(...choices.map(a=>opt(...a)));if(initial!=null)x.value=initial;return x;};
const field=(label,c)=>plus(E('label'),E('span',label+' '),c);
const appendField=(el,label,c)=>el.append(field(label,c));
const form=(cb)=>{const x=E('form');x.addEventListener('submit',e=>{e.preventDefault();cb(new FormData(x),x);});return x;};
const btn=(label,cb,type='button')=>{const x=E('button',label,{type,class:'secondary'});if(cb)x.addEventListener('click',cb);return x;};
const grid=()=>E('div',null,{class:'cn-fields'});
const box=(title)=>plus(E('section',null,{class:'cn-box'}),E('h3',title));
const toggle=(s,name)=>field(s,input(name,'checkbox'));
const words=(x)=>String(x??'').split(/[,\n]/).map(x=>x.trim()).filter(Boolean);
const n=x=>x==null||x===''?null:Number(x);
const first=(a,k)=>a.get(k)?.toString()??'';
const fmt=(v,lang)=>Number.isFinite(v)?new Intl.NumberFormat(lang==='bn'?'bn-BD':'en',{maximumFractionDigits:3}).format(v):'—';
const uuid=()=>'mixed_'+crypto.randomUUID();
const clone=structuredClone;
const tables=()=>loadChildAnthroReferences();
const BNSLOTS={breakfast:'সকাল',lunch:'দুপুর',dinner:'রাত',afternoon_snack:'বিকালের নাশতা',morning_snack:'সকালের নাশতা',bedtime:'ঘুমের আগের নাশতা'};
function tbl(headers,rows){
 const tr=E('tr'),head=plus(E('thead'),tr),b=E('tbody');for(const x of headers)tr.append(E('th',x,{scope:'col'}));
 for(const a of rows){const row=E('tr');for(const x of a)row.append(plus(E('td'),x instanceof Node?x:document.createTextNode(String(x??'—'))));b.append(row);}
 return plus(E('div',null,{class:'cn-scroll',tabindex:'0'}),plus(E('table',null,{class:'cn-table'}),head,b));
}
const defaultProviders={getFoodState,getRecipeProfiles,getRecipeLibrary,areSavedChildRecipesCurrent,fixedPopulationForRecipe,openChildStore,loadChildAnthroReferences:tables,
 vettedIngredientEvidence:null,
 getRecipeCompatibility:async()=> (await import('./child-recipe-compatibility.js')).evaluateChildRecipeCompatibility,
 getInstitutionalReviewPlan:async id=>(await import('./child-unified-operations-ui.js')).getInstitutionalReviewPlan(id),
 loadGuide:async()=>{const r=await fetch('./data/guidelines-2025.json');if(!r.ok)throw Error('Guideline references are unavailable');return r.json();}};
let lastMount=null;
/** Mount with the explicit cohort policy of the active route. On transfer use the supplied callback, never a legacy auto-save.
 * When no integration callback is available, an explicit DOM event is emitted;
 * the UI reports the authorised handoff or lack of a registered receiver. */
export function mountMixedProgramme(host,{lang=document.documentElement.lang,providers=defaultProviders,onReviewedTransfer=null,cohortPolicy='child-workspace'}={}){
 if(!MIXED_COHORT_POLICIES.includes(cohortPolicy))throw Error('Invalid mixed cohort policy');
 const adults=cohortPolicy==='adult-only',underFive=cohortPolicy==='under-five-only';
 providers={...defaultProviders,...providers};
 const state={cohorts:[],meals:[],recipes:new Map(),registry:null,current:null,previous:null,id:uuid(),name:'',guide:null,restored:false,distinct:false};
 lastMount=state;
 let alive=true;const bn=lang==='bn',t=(a,b)=>bn?b:a;
 const tx=x=>fmt(x,lang);
 const modeNames={
  portion:t('Same recipe, different portions','এক রেসিপি, আলাদা পরিবেশন'),
  texture:t('Same ingredients, texture adaptation','এক উপকরণ, আলাদা টেক্সচার'),
  'common-base':t('Cook base once, then divide before additions','একবার বেস রান্না, উপকরণ যোগের আগে ভাগ'),
  separate:t('Separate preparations','আলাদা প্রস্তুতি')
 };
 const cohortNames={child:t('Child','শিশু'),general:t('General adult profile','সাধারণ প্রাপ্তবয়স্ক'),adult:t('Adult','প্রাপ্তবয়স্ক'),
  maternal:t('Pregnancy or lactation','গর্ভাবস্থা বা স্তন্যদান'),'older-adult':t('Older adult','বয়স্ক'),mixed:t('Mixed adult profile','মিশ্র প্রাপ্তবয়স্ক')};
 const headings=Object.entries(cohortNames).filter(([key])=>adults?key!=='child':underFive?key==='child':true);
 const say=E('p',null,{role:'status','aria-live':'polite'}),controls=E('div'),report=E('div');
 host.replaceChildren(E('h2',adults?t('Adult-cohort meal planning','প্রাপ্তবয়স্ক দলের খাবার পরিকল্পনা'):underFive?t('Child group meal planning','শিশু দলের খাবার পরিকল্পনা'):t('Mixed-cohort meal planning','মিশ্র দলের খাবার পরিকল্পনা')),E('p',t(
  'Use separate age and life-stage requirements. The recipes, portions and stock estimates are models, not clinical clearance or observed intake. Do not enter names or identifying information.',
  'বয়স ও জীবনের ধাপের রেফারেন্স আলাদা। রেসিপি, পরিবেশন ও মজুতের পরিমাণ হিসাবমাত্র; চিকিৎসাগত ছাড়পত্র বা প্রকৃত খাওয়ার মাপ নয়। নাম বা পরিচয় শনাক্ত করার মতো তথ্য লিখবেন না।')),say,controls,report);
 const sayText=s=>{if(alive)say.textContent=s;};
 const run=async(fn,e)=>{if(e?.currentTarget)e.currentTarget.disabled=true;try{await fn();}catch(err){sayText(t('Not applied: ','প্রয়োগ হয়নি: ')+err.message);}finally{if(e?.currentTarget)e.currentTarget.disabled=false;}};
 function invalidate(){state.current=null;report.replaceChildren();}
 const note=(s)=>E('p',s,{class:'muted'});
 const sex=[['M',t('Male','পুরুষ')],['F',t('Female','নারী')],['mixed',t('Mixed','মিশ্র')],['unknown',t('Unknown (child only)','অজানা (শিশু)')]];
 const stage=[['base',t('Not maternal','মাতৃত্বকালীন নয়')],['preg1',t('Pregnancy 1','গর্ভাবস্থা ১')],['preg2',t('Pregnancy 2','গর্ভাবস্থা ২')],['preg3',t('Pregnancy 3','গর্ভাবস্থা ৩')],
  ['lac1',t('Lactation 1','স্তন্যদান ১')],['lac2',t('Lactation 2','স্তন্যদান ২')],['pregUnknown',t('Pregnancy stage unknown','গর্ভাবস্থার ধাপ অজানা')],['lacUnknown',t('Lactation stage unknown','স্তন্যদানের ধাপ অজানা')]];
 const feeding=[['yes',t('Breastfed','বুকের দুধ খায়')],['no',t('Not breastfed','বুকের দুধ খায় না')],['unknown',t('Unknown','অজানা')]];
 const cover=[['selected-meals',t('Selected meals only','শুধু বেছে নেওয়া বেলা')],['full-day',t('Whole-day planning scope','সারাদিনের পরিকল্পনার পরিধি')]];
 const texture=[['mashed',t('Mashed','চটকানো')],['finely-chopped',t('Finely chopped','মিহি কুচি')],['reviewed-soft-finger-food',t('Reviewed soft finger food','যাচাই করা নরম খাবার')],
  ['modified-family',t('Modified family food','উপযোগী করে বদলানো পারিবারিক খাবার')],['reviewed-family',t('Reviewed family food','পর্যালোচিত পারিবারিক খাবার')]];
 const idFor=(g)=>g.id.replace(/[^A-Za-z0-9_-]/g,'');
 const proofNames=['readiness','restrictions','texture','ingredients'];
 const proofLabels=[
   t('Current age, feeding status, preventive eligibility and readiness reviewed; no unresolved referral or swallowing concern','বর্তমান বয়স, খাওয়ানোর অবস্থা ও প্রস্তুতি পর্যালোচিত; রেফারাল বা গিলতে সমস্যা নেই'),
   t('Known allergens, cross-contact and restricted foods checked','জানা অ্যালার্জি, অন্য খাবারের সংস্পর্শ এবং নিষিদ্ধ খাবার যাচাই'),
   t('Age-appropriate texture, particle size, choking and portion checked','বয়স-উপযোগী টেক্সচার, টুকরোর আকার, গলায় আটকে যাওয়া ও পরিবেশন মাপ যাচাই'),
   t('All ingredients and preparation, including inherited base, checked against the documented ingredient sources','বেসসহ প্রতিটি উপকরণ ও প্রস্তুতি উল্লেখ করা উৎসের সঙ্গে যাচাই')
 ];
 const factsPrompt='[{"code":"01_0012","sourceRef":"reviewed ingredient source","status":"reviewed","allergens":[],"honey":false,"addedSugar":false,"ageRestricted":false,"hardRoundStickyOrBones":false}]';
 function reviewFields(parent,k,getFactsCodes=null){
  appendField(parent,t('Review source/reference (no names)','যাচাইয়ের উৎস বা রেফারেন্স (ব্যক্তির নাম নয়)'),input('reviewSource_'+k,'text',{maxlength:150}));
  appendField(parent,t('Known cohort allergens (canonical terms, comma separated; blank only when reviewed none)','দলের জানা অ্যালার্জি (কমা দিয়ে; না থাকলে যাচাই করে ফাঁকা)'),input('allergens_'+k,'text',{maxlength:300}));
  const x=E('textarea',null,{name:'facts_'+k,maxlength:18000,rows:4,placeholder:factsPrompt});
  appendField(parent,t('Ingredient evidence JSON: every ingredient, including composite components','উপকরণের প্রমাণ JSON: সব উপকরণ ও মিশ্র উপকরণের অংশসহ'),x);
  if(getFactsCodes)parent.append(btn(t('Build blank ingredient evidence checklist','উপকরণের প্রমাণের খালি তালিকা তৈরি করুন'),e=>run(async()=>{
   const codes=getFactsCodes();
   if(!codes.length)throw Error(t('Choose a saved recipe first.','আগে সেভ করা রেসিপি বাছুন।'));
   if(x.value.trim()&&!confirm(t('Replace the current unsaved ingredient evidence form?','উপকরণের সেভ না হওয়া প্রমাণের ফর্ম বদলে দেবেন?')))return;
   const blank=Object.fromEntries(['honey','addedSugar','ageRestricted','hardRoundStickyOrBones'].map(k=>[k,null]));
   x.value=JSON.stringify(codes.map(code=>({code,sourceRef:'',status:'unreviewed',allergens:null,...blank})),null,2);
   sayText(t('Fill facts from reviewed ingredient evidence; blank or unknown values cannot approve the recipe.','যাচাই করা উৎস থেকে ঘরগুলো পূরণ করুন। ফাঁকা বা অজানা মানে রেসিপি অনুমোদন হবে না।'));
  },e)));
  for(const [i,k0] of proofNames.entries())parent.append(toggle(proofLabels[i],k0+'_'+k));
 }
 function readProof(data,k,details){
  const ref=first(data,'reviewSource_'+k).trim();let facts;
  if(proofNames.some(f=>!data.has(f+'_'+k))||ref.length<5)throw Error(t('Each child serving needs all review checks and a source reference.','শিশুদের প্রতি পরিবেশনে সব যাচাই এবং একটি উৎস প্রয়োজন।'));
  try{facts=JSON.parse(first(data,'facts_'+k));}catch{throw Error(t('Provide the reviewed ingredient evidence JSON.','পর্যালোচিত উপকরণের প্রমাণ JSON দিন।'));}
  if(!Array.isArray(facts))throw Error(t('Ingredient evidence must be a list.','উপকরণের প্রমাণ তালিকা হতে হবে।'));
  return {...details,ref,facts,allergens:words(data.get('allergens_'+k)),reviewedOn:childToday()};
 }
 function proofAllowed(evaluate,mark,x){
  if(!mark||mark.grams!==x.grams||mark.texture!==x.texture||mark.reviewedOn!==childToday()||mark.ref.length<5)return false;
  const mode={portion:'direct',texture:'texture-preparation','common-base':'same-base-modification',separate:'separate-preparation'}[x.strategy];
  let recipe=x.assembly,parent=null;
  if(x.strategy==='texture')parent=recipe;
  if(x.strategy==='common-base'){
   // Compatibility only: exact union of all inherited/base and added canonical ingredient
   // records. Quantitative nutrient/yield calculations remain the mass engine's responsibility.
   parent=x.assembly.base;
   recipe={name:'Reviewed split assembly',ingredients:[...parent.ingredients,...(x.assembly.addition?.ingredients??[])],
    assembly:x.assembly.common,branch:x.assembly.branch};
  }
  const review={recipeSignature:childRecipeReviewSignature(recipe),parentSignature:parent?childRecipeReviewSignature(parent):null,
   texture:x.texture,preparation:mode,chokingChecked:true,ageRestrictionsChecked:true,preparationChecked:true,allergenChecked:true,
   crossContactChecked:true,particleSizeChecked:true,portionReviewed:true,feedingStatusReviewed:true};
  const allowed=evaluate({recipe,parentRecipe:parent,ingredientFacts:mark.facts,review,cohort:{minAgeMonths:x.ageRange[0],maxAgeMonths:x.ageRange[1],
   breastfeeding:x.breastfeeding,eligibility:'preventive_eligible',feedingReadiness:'confirmed',swallowingConcern:'no',knownAllergens:mark.allergens}});
  if(!allowed.eligible)throw Error(t('Child ingredient or preparation remains unverified: ','শিশুর উপকরণ বা প্রস্তুতির যাচাই অসম্পূর্ণ: ')+allowed.blocks.join(', '));
  return true;
 }
 function listCohorts(){
  const p=box(t('1. Cohorts and coverage','১. দল ও পরিধি'));
  const f=form((data,el)=>run(async()=>{
   const type=first(data,'type'),child=type==='child',unit=first(data,'unit'),lo=n(data.get('minAge')),hi=n(data.get('maxAge')),count=n(data.get('count'));
   const name=first(data,'name').trim(),sx=first(data,'sex'),ms=first(data,'maternal');
   if(!name||!Number.isSafeInteger(count)||count<=0||!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||lo<0||lo>hi)
    throw Error(t('Enter cohort name, a valid age range and headcount.','দলের নাম, বয়সসীমা ও সদস্যসংখ্যা দিন।'));
   if(adults&&!mixedCohortAllowed({type,age:{min:lo,max:hi,unit}},cohortPolicy))throw Error(t('Child cohorts belong in Child Nutrition.','শিশুদের দল শিশু পুষ্টি অংশে যোগ করুন।'));
   if(underFive&&!mixedCohortAllowed({type,age:{min:lo,max:hi,unit}},cohortPolicy))throw Error(t('Select a child cohort under five years.','পাঁচ বছরের কম বয়সী শিশুদের দল বাছুন।'));
   const min=unit==='months'?lo:lo*12,max=unit==='months'?hi:hi*12+11;
   if(child?(max>=216||mixedChildStage(min)!==mixedChildStage(max)):unit!=='years'||lo<18||hi>120)throw Error(t('Choose one child feeding stage, or completed adult years.','একটি শিশু খাওয়ানোর ধাপ অথবা প্রাপ্তবয়স্কদের পূর্ণ বয়স বেছে নিন।'));
   if(type==='maternal'&&(sx!=='F'||ms==='base'))throw Error(t('Select female and a maternal stage.','নারী ও মাতৃত্বের ধাপ বাছুন।'));
   const distribution=words(data.get('split')).map(line=>{
    const x=line.split(':');if(x.length!==3||!['M','F'].includes(x[1].trim())||!/^\d+$/.test(x[0].trim())||!/^\d+$/.test(x[2].trim()))throw Error(t('Enter strata as age:M/F:count.','বিন্যাস দিন বয়স:M/F:সংখ্যা।'));
    return {age:Number(x[0]),sex:x[1].trim(),count:Number(x[2])};
   });
   const stableId=first(data,'cohortId').trim()||'cohort_'+crypto.randomUUID();
   if(!/^[A-Za-z0-9_-]{1,90}$/.test(stableId))throw Error(t('Use a stable cohort ID containing letters, numbers, underscores or hyphens.','দলের স্থায়ী আইডিতে ইংরেজি অক্ষর, সংখ্যা, আন্ডারস্কোর বা হাইফেন ব্যবহার করুন।'));
   if(state.cohorts.some(g=>g.id===stableId))throw Error(t('This known cohort ID is already in the programme. Do not count it twice.','এই পরিচিত দলের আইডি কর্মসূচিতে আছে। একই দল দুইবার গুনবেন না।'));
   const sourceRevision=first(data,'sourceRevision').trim()||null;
   const membershipKey=first(data,'membershipScope').trim()||null;
   state.cohorts.push({id:stableId,type,source:child?'direct-aggregate':'direct-adult',
    sourceWorkspace:child?'child-nutrition':'general-meal-planner',populationSource:'manual-aggregate',sourceRevision,
    membershipScope:{kind:'anonymous-aggregate',key:membershipKey},overlapReviewStatus:'unreviewed',label:name,count,age:{min:lo,max:hi,unit},sex:sx,
    coverage:first(data,'coverage'),feedingStage:child?mixedChildStage(min):null,breastfeeding:child?first(data,'breastfeeding'):null,
    profile:child?null:{stage:type==='maternal'?ms:'base',iron:'',zinc:'',menarche:'unknown',menopause:'unknown',energyMode:'auto'},
    distribution,restrictions:words(data.get('restricted')),assumptions:words(data.get('assumptions')),foodGroups:words(data.get('foodGroups'))});
   state.distinct=false;
   sayText(t('Cohort added to this draft.','এই খসড়ায় দল যোগ হয়েছে।'));invalidate();redraw();
  }));
  const g=grid(), add=(a,b)=>appendField(g,a,b);
  add(t('Cohort type','দলের ধরন'),select('type',headings,adults?'general':'child'));add(t('Cohort label (no names)','দলের নাম (কারও ব্যক্তিগত নাম নয়)'),input('name','text',{required:'',maxlength:100}));
  add(t('Stable cohort ID (reuse for the same known cohort)','দলের স্থায়ী আইডি (একই পরিচিত দলের জন্য পুনরায় ব্যবহার করুন)'),input('cohortId','text',{maxlength:90,placeholder:'Optional; generated if blank'}));
  add(t('Headcount','সদস্যসংখ্যা'),input('count','number',{required:'',min:1,max:1e7,step:1}));
  add(t('Minimum completed age','সর্বনিম্ন পূর্ণ বয়স'),input('minAge','number',{required:'',min:adults?18:0,step:1}));
  add(t('Maximum completed age','সর্বোচ্চ পূর্ণ বয়স'),input('maxAge','number',{required:'',min:adults?18:0,step:1}));
  add(t('Age unit','বয়সের একক'),select('unit',adults?[['years',t('Years','বছর')]]:[['months',t('Months','মাস')],['years',t('Years','বছর')]],adults?'years':'months'));
  add(t('Reference sex','রেফারেন্সে লিঙ্গ'),select('sex',adults?sex.filter(([k])=>k!=='unknown'):sex,'mixed'));if(!adults)add(t('Feeding status (children)','বুকের দুধের অবস্থা (শিশু)'),select('breastfeeding',feeding,'unknown'));
  if(!underFive)add(t('Maternal stage (if applicable)','মাতৃত্বের ধাপ (প্রযোজ্য হলে)'),select('maternal',stage,'base'));
  add(t('Coverage scope','পরিকল্পনার পরিধি'),select('coverage',cover,'selected-meals'));
  add(t('Source revision (leave blank if not recorded)','উৎসের সংস্করণ (নথিভুক্ত না থাকলে ফাঁকা রাখুন)'),input('sourceRevision','text',{maxlength:200}));
  add(t('Non-identifying membership scope key (optional)','ব্যক্তি-শনাক্তহীন সদস্যপদ পরিধির কোড (ঐচ্ছিক)'),input('membershipScope','text',{maxlength:100}));
  add(t('Optional exact age:sex:count strata, comma separated','সুনির্দিষ্ট বয়স:লিঙ্গ:সংখ্যা, কমা দিয়ে (ঐচ্ছিক)'),input('split','text',{placeholder:'18:F:12, 18:M:8'}));
  add(t('Restricted canonical food IDs, comma separated','বাদ দেওয়া খাবারের মূল ID, কমা দিয়ে'),input('restricted'));
  add(t('Food group notes, comma separated','খাবারের গ্রুপের নোট, কমা দিয়ে'),input('foodGroups'));
  add(t('Assumptions, comma separated (no names)','অনুমান, কমা দিয়ে (কারও নাম নয়)'),input('assumptions'));
  f.append(g,btn(t('Add direct cohort','সরাসরি দল যোগ করুন'),null,'submit'));p.append(f);
  const registryFrom=input('registryFrom','date',{value:childToday(),max:childToday()});
  if(!adults)p.append(field(t('Screening period start','স্ক্রিনিং শুরুর দিন'),registryFrom),btn(t('Read screened cohort totals','স্ক্রিনিং থেকে দলের মোট সংখ্যা নিন'),e=>run(async()=>{
   const db=await providers.openChildStore();let snapshot;
   try{snapshot=await db.read();}finally{db.close();}
   const today=childToday(),reg=collectMixedRegistryCohorts({snapshot,from:registryFrom.value,to:today,tables:await providers.loadChildAnthroReferences(),language:lang,today});
   if(!alive)return;
   if(state.meals.length)throw Error(t('Remove drafted meals before rebuilding registry cohorts.','স্ক্রিনিং দল আবার তৈরির আগে বেলার খসড়া সরান।'));
   const allowed=reg.groups.filter(g=>mixedCohortAllowed(g,cohortPolicy)).map(g=>({...g,sourceWorkspace:'child-nutrition',
    populationSource:'screened-registry',sourceRevision:String(reg.revision),membershipScope:{kind:'screened-registry',key:'local-child-registry'},
    overlapReviewStatus:'unreviewed'}));
   const ageExcluded=reg.groups.filter(g=>!mixedCohortAllowed(g,cohortPolicy)).reduce((sum,g)=>sum+g.count,0);
   state.registry=reg;state.cohorts=[...state.cohorts.filter(g=>g.source!=='screened-registry'),...allowed];state.distinct=false;
   sayText(t('Assessed / held: ','মূল্যায়িত / পরিকল্পনার বাইরে: ')+reg.assessed+' / '+reg.held+
    (ageExcluded?t('; outside this age scope: ','; এই বয়সসীমার বাইরে: ')+ageExcluded:''));invalidate();redraw();
  },e)));
  if(!underFive)p.append(btn(t('Use saved adult/maternal Population groups','Population-এর সেভ করা প্রাপ্তবয়স্ক বা মাতৃত্বকালীন দল নিন'),e=>run(async()=>{
   const {config}=providers.fixedPopulationForRecipe(),selected=config.groups.filter(g=>g.minAge>=18);
   if(!selected.length)throw Error(t('Save an adult or maternal Population group first.','আগে Population-এ প্রাপ্তবয়স্ক বা মাতৃত্বকালীন দল সেভ করুন।'));
   if(state.meals.length)throw Error(t('Remove drafted meals before importing groups.','দল আনার আগে বেলার খসড়া সরান।'));
   state.cohorts=[...state.cohorts.filter(g=>g.source!=='saved-population'),...selected.map(g=>({id:'pop_'+crypto.randomUUID(),
    type:g.stage!=='base'?'maternal':g.minAge>=60?'older-adult':g.sex==='mixed'?'mixed':'general',
    source:'saved-population',sourceWorkspace:'general-meal-planner',populationSource:'saved-population',sourceRevision:null,
    membershipScope:{kind:'saved-population',key:null},overlapReviewStatus:'unreviewed',
    label:g.label,count:g.count,age:{min:g.minAge,max:g.maxAge,unit:'years'},sex:g.sex,profile:g,
    restrictions:[],assumptions:[],foodGroups:[],coverage:'selected-meals'}))];
   state.distinct=false;
   sayText(t('Read saved adult and maternal groups without changing Population.','Population না বদলে সেভ করা দল পড়া হয়েছে।'));invalidate();redraw();
  },e)));
  if(state.cohorts.length)p.append(tbl([t('Stable cohort ID','দলের স্থায়ী আইডি'),t('Cohort','দল'),t('Type','ধরন'),t('Age and unit','বয়স ও একক'),t('Count','সংখ্যা'),t('Overlap status','সদস্যপদ যাচাই'),t('Action','কাজ')],
   state.cohorts.map(g=>[g.id,g.label,cohortNames[g.type],g.age.min+'–'+g.age.max+' '+g.age.unit,tx(g.count),
    state.distinct?'Operator-reviewed; membership uncertainty remains':'Not reconciled',btn(t('Remove','সরান'),e=>run(async()=>{
    if(state.meals.some(m=>m.members.includes(g.id)))throw Error(t('Remove this group’s drafted meals first.','আগে এই দলের খসড়া বেলা সরান।'));
    state.cohorts=state.cohorts.filter(x=>x.id!==g.id);state.distinct=false;invalidate();redraw();
   },e))])));
  return p;
 }
 function makeDraft(){
  const p=box(t('2. Preparation and servings','২. প্রস্তুতি ও পরিবেশন'));
  if(adults&&!state.cohorts.length)return plus(p,note(t('Add an adult cohort before drafting meals.','বেলার খসড়া তৈরির আগে প্রাপ্তবয়স্কদের দল যোগ করুন।')));
  if(!adults&&!state.cohorts.some(g=>g.type==='child'))return plus(p,note(underFive?t('Add at least one child cohort from birth through 59 completed months.','জন্ম থেকে ৫৯ পূর্ণ মাস বয়সের অন্তত একটি শিশু দল যোগ করুন।'):t('Add at least one child cohort; adult/maternal groups are optional.','অন্তত একটি শিশু দল যোগ করুন; প্রাপ্তবয়স্ক বা মাতৃত্বকালীন দল ঐচ্ছিক।')));
  const lib=providers.getRecipeLibrary(),choices=[['',t('Choose a recipe','একটি রেসিপি বাছুন')],...lib.map(r=>[r.id,r.recipe.name])];
  if(!lib.length)return plus(p,note(t('Save canonical recipes in Recipe Studio, then return or refresh the recipe list.','রেসিপি স্টুডিওতে রেসিপি সেভ করে ফিরে আসুন বা তালিকা আবার পড়ুন।')),btn(t('Refresh saved recipes','সেভ করা রেসিপি আবার পড়ুন'),()=>redraw()));
  const strategy=select('strategy',Object.entries(modeNames),'portion'), panel=E('div'), y=childToday();
  const f=form(data=>run(async()=>{
   const method=first(data,'strategy'),date=first(data,'date'),slot=first(data,'slot'),reason=first(data,'reason').trim();
   if(state.meals.some(x=>x.data.date===date&&x.data.slot===slot))throw Error(t('Remove the current date/meal draft before replacing it.','বেলার খসড়া বদলাতে আগে আগেরটি সরান।'));
   const recipesNow=new Map(providers.getRecipeLibrary().map(x=>[x.id,x.recipe])),picked=new Map(),marks=new Map(), members=[];
   const pick=(k,required=true)=>{const v=first(data,k);if(!v&&!required)return null;const r=recipesNow.get(v);if(!r)throw Error(t('Select a current saved recipe.','বর্তমান সেভ করা রেসিপি বাছুন।'));picked.set(v,r);return v;};
   const rows=state.cohorts.flatMap(g=>{
    const token=idFor(g),grams=n(data.get('grams_'+token));if(grams===null)return [];
    if(!(grams>0))throw Error(t('Use positive grams or blank.','ধনাত্মক গ্রাম দিন বা ফাঁকা রাখুন।'));
    const textureValue=g.type==='child'?first(data,'texture_'+token):null;
    if(g.type==='child'){
     marks.set(g.id,readProof(data,token,{date,slot,grams,texture:textureValue}));
    }
    members.push(g.id);
    return [{cohortId:g.id,grams,texture:textureValue}];
   });
   if(!rows.length)throw Error(t('Enter at least one serving.','অন্তত একটি পরিবেশন দিন।'));
   const m={date,slot,strategy:method,decisionReason:reason};
   if(method==='common-base'){
    if(!data.has('splitConfirmed'))throw Error(t('Review the split and no-further-cooking assembly.','বেস ভাগ ও আর রান্না না করার প্রস্তুতি যাচাই করুন।'));
    m.common={baseRecipeId:pick('baseRecipe'),baseBatches:n(data.get('baseBatches')),reservedBaseG:n(data.get('baseReserved')),baseWasteG:n(data.get('baseWaste')),
     homogeneous:true,assembly:'separate-before-addition-no-reheat',branches:rows.map(x=>{
      const k=x.cohortId;
      return {id:'branch_'+k,label:t('Variant: ','ভ্যারিয়েন্ট: ')+state.cohorts.find(g=>g.id===k).label,
       baseG:n(data.get('base_'+k)),waterG:n(data.get('water_'+k)),waterSource:first(data,'waterSource_'+k),finalG:n(data.get('output_'+k)),
       addRecipeId:pick('additional_'+k,false),addBatches:n(data.get('factor_'+k)),remainderG:n(data.get('remaining_'+k)),assemblyReviewed:true,allocations:[x]};
     })};
   }else if(method==='separate'){
    m.dishes=rows.map(x=>({id:'dish_'+x.cohortId,recipeId:pick('separate_'+x.cohortId),buffer:0,allocations:[x]}));
   }else{
    m.dishes=[{id:'shared_'+crypto.randomUUID(),recipeId:pick('oneRecipe'),buffer:n(data.get('buffer'))??0,
     homogeneous:data.has('textureConfirmed'),textureOnlyNoIngredientChanges:data.has('textureConfirmed'),allocations:rows}];
   }
   for(const [k,v] of picked)if(state.meals.some(m=>m.recipeIds.includes(k))&&JSON.stringify(state.recipes.get(k))!==JSON.stringify(v))
    throw Error(t('A previously selected recipe changed. Remove and rebuild its older meal drafts first.','আগে বাছা রেসিপি বদলেছে। ওই রেসিপির পুরোনো বেলার খসড়া সরিয়ে নতুন করে তৈরি করুন।'));
   for(const [k,v] of picked)state.recipes.set(k,v);
   state.meals.push({data:m,marks,members,recipeIds:[...picked.keys()]});invalidate();redraw();
   sayText(t('Meal draft added. Calculate after all dates and portions are selected.','বেলার খসড়া যোগ হয়েছে। সব তারিখ ও পরিবেশন বেছে নিয়ে হিসাব করুন।'));
  }));
  let dl=grid();
  appendField(dl,t('Meal date','বেলার তারিখ'),input('date','date',{required:'',value:y,min:y}));
  appendField(dl,t('Meal slot','বেলা'),select('slot',Object.entries(MEALS).map(([k,v])=>[k,bn?(BNSLOTS[k]??v):v]),'lunch'));
  appendField(dl,t('Preparation strategy','প্রস্তুতির পদ্ধতি'),strategy);
  appendField(dl,t('Reason for this strategy','পদ্ধতি বাছার কারণ'),input('reason','text',{required:'',maxlength:220}));
  f.append(dl,panel,btn(t('Add meal draft','বেলার খসড়া যোগ করুন'),null,'submit'));p.append(f);
  function go(){
   const method=strategy.value,h=grid();
   if(method==='portion'||method==='texture'){
    appendField(h,t('Saved recipe','সেভ করা রেসিপি'),select('oneRecipe',choices));
    appendField(h,t('Planned preparation buffer (%)','রান্নার অতিরিক্ত বরাদ্দ (%)'),input('buffer','number',{value:0,min:0,max:100,step:'any'}));
    if(method==='texture')h.append(toggle(t('Texture-only handling: no ingredients changed, no unmodelled loss','শুধু টেক্সচার বদল: উপকরণ বদলায়নি, হিসাবের বাইরে অপচয় নেই'),'textureConfirmed'));
   }
   if(method==='common-base'){
    appendField(h,t('Saved common-base recipe','সেভ করা সাধারণ বেস রেসিপি'),select('baseRecipe',choices));
    appendField(h,t('Base batch multiplier','বেস ব্যাচের গুণক'),input('baseBatches','number',{value:1,min:.000001,step:'any'}));
    appendField(h,t('Unserved base reserve (g)','অপরিবেশিত বেস মজুত (গ্রাম)'),input('baseReserved','number',{value:0,min:0,step:'any'}));
    appendField(h,t('Base waste (g)','বেস অপচয় (গ্রাম)'),input('baseWaste','number',{value:0,min:0,step:'any'}));
    h.append(toggle(t('Confirmed homogeneous base was split before any add-in. No further cooking/loss model used.','অন্য উপকরণ দেওয়ার আগে সমজাতীয় বেস ভাগ করা হয়েছে। এরপর রান্না বা ওজন কমার কোনো মডেল ধরা হয়নি।'),'splitConfirmed'));
   }
   const parts=state.cohorts.map(g=>{
    const k=idFor(g),fieldset=plus(E('fieldset',null,{class:'cn-box'}),E('legend',g.label));
    appendField(fieldset,t('Cooked g/person (blank if not served)','জনপ্রতি রান্না খাবার (গ্রাম, না দিলে ফাঁকা)'),input('grams_'+k,'number',{min:.001,max:10000,step:'any'}));
    if(method==='separate')appendField(fieldset,t('Separate saved recipe','আলাদা সেভ করা রেসিপি'),select('separate_'+k,choices));
    if(method==='common-base'){
     appendField(fieldset,t('Base routed here (g)','এখানে বেস দেওয়া হয়েছে (গ্রাম)'),input('base_'+k,'number',{min:0,step:'any'}));
     appendField(fieldset,t('Optional separate cooked add-in','আলাদা রান্না উপকরণ (ঐচ্ছিক)'),select('additional_'+k,choices));
     appendField(fieldset,t('Add-in batch multiplier (when selected)','অতিরিক্ত রেসিপির ব্যাচ গুণক (বাছলে)'),input('factor_'+k,'number',{min:0,step:'any'}));
     appendField(fieldset,t('Measured added potable water (g)','মাপা যোগ করা নিরাপদ পানি (গ্রাম)'),input('water_'+k,'number',{value:0,min:0,step:'any'}));
     appendField(fieldset,t('Water source/rationale if added','পানি যোগ করলে উৎস ও কারণ'),input('waterSource_'+k));
     appendField(fieldset,t('Final variant weight (g)','ভ্যারিয়েন্টের চূড়ান্ত ওজন (গ্রাম)'),input('output_'+k,'number',{min:0,step:'any'}));
     appendField(fieldset,t('Unserved variant weight (g)','অপরিবেশিত ভ্যারিয়েন্ট ওজন (গ্রাম)'),input('remaining_'+k,'number',{value:0,min:0,step:'any'}));
    }
    if(g.type==='child'){
     appendField(fieldset,t('Reviewed texture','পর্যালোচিত টেক্সচার'),select('texture_'+k,texture));
     reviewFields(fieldset,k,()=>{
      const ids=method==='common-base'?[f.elements.namedItem('baseRecipe')?.value,f.elements.namedItem('additional_'+k)?.value]:
       method==='separate'?[f.elements.namedItem('separate_'+k)?.value]:[f.elements.namedItem('oneRecipe')?.value];
      return [...new Set(ids.flatMap(id=>lib.find(r=>r.id===id)?.recipe.ingredients.map(i=>i.code)??[]))];
     });
    }
    return fieldset;
   });
   panel.replaceChildren(h,...parts);
  }
  strategy.addEventListener('change',go);go();
  if(state.meals.length)p.append(tbl([t('Date','তারিখ'),t('Meal','বেলা'),t('Decision','সিদ্ধান্ত'),t('Action','কাজ')],state.meals.map(m=>[
   m.data.date,bn?(BNSLOTS[m.data.slot]??MEALS[m.data.slot]):MEALS[m.data.slot],modeNames[m.data.strategy]+' · '+m.data.decisionReason,
   btn(t('Remove draft','খসড়া মুছুন'),()=>{state.meals=state.meals.filter(a=>a!==m);invalidate();redraw();})
  ])));
  return p;
 }
 async function currentOpts(){
  state.guide??=await providers.loadGuide();
  const used=new Set(state.meals.flatMap(m=>m.recipeIds));
  const selected=[...used].map(id=>({id,recipe:state.recipes.get(id)}));
  if(selected.length&&!providers.areSavedChildRecipesCurrent(selected))throw Error(t('A recipe changed after it was selected. Rebuild the affected meal.','রেসিপি বাছার পরে বদলেছে। সংশ্লিষ্ট বেলা নতুন করে তৈরি করুন।'));
  const evaluate=state.meals.length?await providers.getRecipeCompatibility():null;
  const marks=new Map(state.meals.flatMap(m=>[...m.marks].map(([k,v])=>[[m.data.date,m.data.slot,k].join('|'),v]))),today=childToday();
  if(state.registry){
   const db=await providers.openChildStore();let snapshot;
   try{snapshot=await db.read();}finally{db.close();}
   if(snapshot.revision!==state.registry.revision||state.registry.to!==today)throw Error(t('Registry date or records changed. Rebuild and review the screened cohorts.','রেজিস্ট্রির দিন বা রেকর্ড বদলেছে। দল নতুন করে তৈরি ও যাচাই করুন।'));
  }
  return {foodState:providers.getFoodState(),profiles:providers.getRecipeProfiles(),guide:state.guide,registry:state.registry,today,cohortPolicy,
   plan:{kind:'mixed-programme',schema:MIXED_PROGRAMME_SCHEMA,id:state.id,name:state.name,distinctMembershipReviewed:state.distinct,
    cohorts:state.cohorts,meals:state.meals.map(m=>m.data),recipes:selected,referenceOnly:!state.meals.length},
   authorizeChild:x=>proofAllowed(evaluate,marks.get([x.date,x.slot,x.cohortId].join('|')),x),
   authorizeChildTransfer:x=>{
    if(typeof providers.vettedIngredientEvidence!=='function')return false;
    const mark=marks.get([x.date,x.slot,x.cohortId].join('|'));
    const vetted=providers.vettedIngredientEvidence(x,{reviewDate:today,foodState:providers.getFoodState(),registryRevision:state.registry?.revision??null});
    if(!vetted||vetted.status!=='vetted-for-programme'||vetted.scopeSignature!==x.signature||vetted.reviewDate!==today||!Array.isArray(vetted.facts))return false;
    return proofAllowed(evaluate,{...mark,facts:vetted.facts},x);
   }};
 }
 function show(out){
  const p=box(t('Mixed plan preview','মিশ্র পরিকল্পনার হিসাব'));
  const byId=new Map(out.groups.map(g=>[g.id,g]));
  const storageView=mixedProcurement(out,{start:out.days[0],end:out.days.at(-1)});
  p.append(note(t('Differentiate whole-day references from complementary food only. Portions are model output, not actual eating. “—” is unresolved.','সারাদিনের রেফারেন্স ও শুধু পরিপূরক খাবার আলাদা করে দেখুন। পরিবেশন মডেলের হিসাব, প্রকৃত খাওয়া নয়। “—” মানে অনির্ধারিত।')));
  p.append(E('h4',t('Cohort membership reconciliation','দলের সদস্যপদ সমন্বয়')),
   note(out.cohortReconciliation.uncertainty));
  if(out.cohortReconciliation.possibleOverlaps.length)p.append(tbl([t('Potential overlap IDs','সম্ভাব্য ওভারল্যাপ আইডি'),t('Reason','কারণ')],
   out.cohortReconciliation.possibleOverlaps.map(x=>[x.cohortIds.join(' ↔ '),x.reason])));
  else p.append(note(t('No same-source overlap candidate was detected; membership may still overlap.','একই উৎসের সম্ভাব্য ওভারল্যাপ পাওয়া যায়নি; সদস্যপদ তবুও মিলে যেতে পারে.')));
  p.append(tbl([t('Cohort','দল'),t('Count','সংখ্যা'),t('Date','তারিখ'),t('Recipe','রেসিপি'),t('Texture','টেক্সচার'),t('g/person','গ্রাম/জন'),t('Planned kcal/person','পরিকল্পিত কিলোক্যালরি/জন')],out.dishes.map(x=>[
   x.group,tx(x.count),x.date,x.recipe,texture.find(z=>z[0]===x.texture)?.[1]??'—',tx(x.grams),tx(x.energy)
  ])));
  p.append(E('h4',t('Cohort daily reference scopes and guidance','দলের দৈনিক রেফারেন্স, পরিধি ও নির্দেশনা')));
  for(const gr of out.groups){
   const divider=plus(E('details',null,{class:'cn-box'}),E('summary',gr.label+' · '+cohortNames[gr.type]));
   for(const [basis,items] of [[t('Complementary-food only','শুধু পরিপূরক খাবার'),gr.reference.complementary],[t('Whole-diet reference','পুরো খাদ্যের রেফারেন্স'),gr.reference.wholeDiet],[t('Upper intake limits — not targets','সর্বোচ্চ গ্রহণসীমা — লক্ষ্যমাত্রা নয়'),gr.reference.upperLimits??{}]]){
    if(!Object.keys(items).length)continue;
    divider.append(E('h5',basis),tbl([t('Component','উপাদান'),t('Daily reference','দৈনিক রেফারেন্স'),t('Source or limit','উৎস বা সীমা')],Object.entries(items).map(([k,r])=>[
     k,r?r.range.map(tx).join('–')+' '+r.unit:'—',r?.url?E('a',r.section,{href:r.url,target:'_blank',rel:'noopener noreferrer'}):r?.pages?.length?'NDG Annex p. '+r.pages.join(', '):'—'
    ])));
   }
   for(const x of gr.reference.feeding?.guidance??[])divider.append(note(x.text?.[lang]??x.text?.en));
   for(const x of gr.reference.notes??[])divider.append(note(x));
   for(const [titles,items] of [[t('Group food notes','দলের খাবার নোট'),gr.foodGroups],[t('Restricted ingredients','বাদ দেওয়া উপকরণ'),gr.restrictions],[t('Assumptions','অনুমান'),gr.assumptions]])
    if(items.length)divider.append(note(titles+': '+items.join(', ')));
   p.append(divider);
  }
  p.append(E('h4',t('Raw purchase by food (all selected dates)','কাঁচামাল কেনাকাটা (বাছা সব দিন)')),
   tbl([t('Food','খাবার'),t('Edible kg','ভক্ষণযোগ্য কেজি'),t('Purchase kg','ক্রয় কেজি')],storageView.rows.map(r=>[r.name,tx(r.edibleKg),tx(r.grossKg)])));
  if(out.unresolved.length)p.append(E('h4',t('Unserved cohort/meal combinations','দল/বেলার যেসব পরিবেশন হয়নি')),
   tbl([t('Cohort','দল'),t('Date','তারিখ'),t('Meal','বেলা'),t('Reason','কারণ')],out.unresolved.map(x=>[byId.get(x.cohortId)?.label??'—',x.date,bn?(BNSLOTS[x.slot]??MEALS[x.slot]):MEALS[x.slot],
    x.reason==='feeding-hold-not-ready'?t('Under six months or feeding status requires review','ছয় মাসের নিচে বা খাওয়ানোর অবস্থা যাচাই প্রয়োজন'):
    x.reason==='reference-only-no-meal-selected'?t('Reference only; no meal selected','শুধু রেফারেন্স; বেলা বাছা হয়নি'):
    t('No reviewed portion','পরিবেশন যাচাই হয়নি')])));
  for(const q of out.preparations)if(q.routes){
   const sec=box(t('Common-base mass balance · ','বেসের ওজনের সমতা · ')+q.date);
   sec.append(note(t('Total base, reserve, waste (g): ','মোট বেস, মজুত, অপচয় (গ্রাম): ')+[q.baseOutputG,q.reservedBaseG,q.baseWasteG].map(tx).join(' / ')),
    tbl([t('Variant','ভ্যারিয়েন্ট'),t('Final g','চূড়ান্ত গ্রাম'),t('Served g','পরিবেশিত গ্রাম'),t('Unserved g','অপরিবেশিত গ্রাম')],
     q.routes.map(r=>[out.dishes.find(d=>d.recipeId===r.branchId)?.recipe??r.branchId,tx(r.preparedG),tx(r.plannedServedG),tx(r.remainderG)])));p.append(sec);
  }
  if(state.previous){
   try{
    const cmp=compareMixedPreparations(state.previous,out);
    p.append(E('h4',t('Preparation alternatives — same scope','একই পরিধিতে প্রস্তুতির বিকল্প')),
     note(t('Previous reason(s): ','আগের কারণ: ')+cmp.beforeReasons.map(x=>x.decisionReason).join('; ')),
     note(t('Current reason(s): ','বর্তমান কারণ: ')+cmp.afterReasons.map(x=>x.decisionReason).join('; ')),
     tbl([t('Cohort','দল'),t('g before','আগের গ্রাম'),t('g after','পরের গ্রাম'),t('kcal before','আগের কিলোক্যালরি'),t('kcal after','পরের কিলোক্যালরি')],
      cmp.rows.map(r=>[r.group,tx(r.gramsBefore),tx(r.gramsAfter),tx(r.energyBefore),tx(r.energyAfter)])));
    for(const row of cmp.rows){
     const detail=plus(E('details',null,{class:'cn-box'}),E('summary',row.group+' · '+row.date+' · '+t('Nutrient differences','পুষ্টির পার্থক্য')));
     detail.append(tbl([t('Component','উপাদান'),t('Before','আগে'),t('After','পরে'),t('Change','পার্থক্য')],Object.entries(row.nutrients).map(([key,v])=>[key,tx(v.before),tx(v.after),v.delta===null?'—':tx(v.delta)+' '+v.unit])));p.append(detail);
    }
   }catch{p.append(note(t('Earlier preparation has a different scope; no nutrient comparison.','আগের প্রস্তুতির পরিধি আলাদা; পুষ্টির তুলনা করা হয়নি।')));}
  }
  if(out.referenceOnly){p.append(note(t('Reference-only summary. Nothing can be transferred or recorded as served.','শুধু রেফারেন্স। কিছু স্থানান্তর বা পরিবেশন হিসেবে নথিভুক্ত হবে না।')));report.replaceChildren(p);return;}
  const keep=btn(t('Keep this result to compare an alternative','বিকল্পের সঙ্গে তুলনার জন্য হিসাব রাখুন'),()=>{state.previous=out;keep.disabled=true;sayText(t('Comparison baseline held in memory.','তুলনার আগের হিসাব এই সেশনে রাখা হয়েছে।'));});
  const approve=input('approveMixed','checkbox'), misses=input('reviewMissing','checkbox');
  const confirmPanel=box(t('Review before Calendar transfer','ক্যালেন্ডারে পাঠানোর আগে যাচাই'));
  confirmPanel.append(field(t('I reviewed this exact dated plan, portion decisions and restrictions.','এই নির্দিষ্ট তারিখের পরিকল্পনা, পরিবেশন ও বিধিনিষেধ যাচাই করেছি।'),approve));
  if(out.unresolved.length)confirmPanel.append(field(t('I reviewed unserved items; they must not be reported as served.','অপরিবেশিত পদ যাচাই করেছি; পরিবেশিত বলে দেখানো যাবে না।'),misses));
  confirmPanel.append(btn(t('Confirm and transfer reviewed plan','যাচাইকৃত পরিকল্পনা নিশ্চিত করে পাঠান'),e=>run(async()=>{
   if(state.current!==out||!approve.checked||out.unresolved.length&&!misses.checked)throw Error(t('Explicit review of this exact preview is required.','এই নির্দিষ্ট হিসাব স্পষ্টভাবে যাচাই করুন।'));
   const approved=reviewMixedProgramme(await currentOpts(),out,{confirmed:true,acknowledgeUnresolved:misses.checked});
   const reviewed=readReviewedMixedProgramme(approved,{cohortPolicy}),plan=readReviewedMixedProgrammePlan(reviewed,{cohortPolicy}),source=readReviewedMixedProgrammeSource(reviewed,{cohortPolicy});
   const verifyCurrent=async()=>{try{if(!alive||state.current!==out)return false; reviewMixedProgramme(await currentOpts(),out,{confirmed:true,acknowledgeUnresolved:misses.checked});return true;}catch{return false;}};
   if(onReviewedTransfer){await onReviewedTransfer(reviewed,{plan,source,verifyCurrent,cohortPolicy});sayText(t('Reviewed plan transferred without posting stock.','পর্যালোচিত পরিকল্পনা পাঠানো হয়েছে; মজুত লেনদেন হয়নি।'));return;}
   let result;const ev=new CustomEvent('nutriplan:mixed-programme-reviewed',{cancelable:true,detail:{reviewed,plan,source,verifyCurrent,cohortPolicy,accept:p=>{result=p;}}});
   document.dispatchEvent(ev);
   if(result!==undefined){await result;sayText(t('Reviewed plan transferred without posting stock.','পর্যালোচিত পরিকল্পনা পাঠানো হয়েছে; মজুত লেনদেন হয়নি।'));}
   else sayText(t('Plan reviewed in this session. No Calendar destination is connected; no data saved.','পরিকল্পনা এই সেশনে যাচাই হয়েছে। ক্যালেন্ডার গন্তব্য যুক্ত নেই; কিছু সেভ হয়নি।'));
  },e)));
  p.append(keep);
  if(out.dishes.some(x=>byId.get(x.groupId)?.type==='child')&&typeof providers.vettedIngredientEvidence!=='function'){
   p.append(note(t('Child plan is review-only. Operator-entered ingredient declarations are not independent evidence. Calendar transfer is withheld until a programme-verified source is connected.',
    'শিশুর পরিকল্পনা শুধু পর্যালোচনার জন্য। ব্যবহারকারীর লেখা উপকরণের তথ্য স্বাধীন প্রমাণ নয়। কর্মসূচির যাচাইকৃত উৎস সংযুক্ত না হওয়া পর্যন্ত ক্যালেন্ডারে পাঠানো বন্ধ।')));
  }else p.append(confirmPanel);
  report.replaceChildren(p);
 }
 function reopenPanel(){
  const p=box(t('Saved mixed programme review','সেভ করা মিশ্র কর্মসূচি যাচাই')), code=input('programmeId','text',{maxlength:90}),historical=E('div');
  p.append(note(adults?t('Use the programme ID from Calendar Operations. Recheck current sources and quantities; historical actuals are unchanged.','ক্যালেন্ডার থেকে কর্মসূচির আইডি নিন। বর্তমান উৎস ও পরিমাণ আবার যাচাই করুন। আগে নথিভুক্ত বাস্তব মাপ বদলাবে না।'):t('Use the programme ID from Calendar Operations. Saved quantities are never authority to plan or post; recheck sources and repeat child review. Existing actuals are untouched.',
   'ক্যালেন্ডার থেকে কর্মসূচি আইডি নিন। সেভ করা পরিমাণ দিয়ে আবার পরিকল্পনা বা মজুত নথিভুক্ত হবে না; বর্তমান উৎস ও শিশুর জন্য আবার যাচাই করুন। আগের বাস্তব মাপ বদলাবে না।')),
   field(t('Reviewed programme ID','পর্যালোচিত কর্মসূচির আইডি'),code),btn(t('Open saved aggregate draft','সেভ করা সমষ্টিগত খসড়া খুলুন'),e=>run(async()=>{
     const id=code.value.trim();if(!/^mixed_[A-Za-z0-9_-]{1,75}$/.test(id))throw Error(t('Enter the exact mixed programme ID.','মিশ্র কর্মসূচির সঠিক আইডি দিন।'));
     const record=await providers.getInstitutionalReviewPlan(id),p=record?.plan,today=childToday();
     if(record?.kind!=='mixed'||p?.id!==id||!Array.isArray(p.cohorts)||!Array.isArray(p.meals)||!Array.isArray(p.recipes))throw Error(t('No saved mixed aggregate plan for this ID.','এই আইডিতে সেভ করা মিশ্র সমষ্টিগত পরিকল্পনা নেই।'));
     if((adults||underFive)&&!p.cohorts.every(g=>mixedCohortAllowed(g,cohortPolicy))){
      historical.replaceChildren(E('p',adults?t('This historic programme is outside General Meal Planner. Its original is unchanged. Open Child Nutrition for archive records.',
       'এই পুরোনো কর্মসূচি সাধারণ মিল প্ল্যানারের বাইরে। মূল রেকর্ড অক্ষত আছে; পুরোনো নথির জন্য শিশু পুষ্টি খুলুন।'):
       t('Saved historical mixed programme · read only. Its original remains unchanged.',
       'পুরোনো মিশ্র কর্মসূচি · শুধু দেখার জন্য। মূল রেকর্ড অপরিবর্তিত আছে।')));
      if(!adults)historical.append(tbl([t('Cohort','দল'),t('Count','সংখ্যা')],p.cohorts.map(g=>[g.label,tx(g.count)])));
      return;
     }
     if((state.cohorts.length||state.meals.length)&&!confirm(t('Replace this unsaved draft?','সেভ না হওয়া খসড়াটি বদলাবেন?')))return;
     historical.replaceChildren();
     let reg=null;
     if(p.cohorts.some(g=>g.source==='screened-registry')){
      const db=await providers.openChildStore();let snapshot;
      try{snapshot=await db.read();}finally{db.close();}
      reg=collectMixedRegistryCohorts({snapshot,from:record.source.screeningFrom,to:today,tables:await providers.loadChildAnthroReferences(),language:lang,today});
      // Ignore language-only display text when comparing source-derived groups.
      const comparable=({label,...g})=>g;
      const changed=p.cohorts.some(g=>g.source==='screened-registry'&&
       !reg.groups.some(r=>r.id===g.id&&JSON.stringify(comparable(g))===JSON.stringify(comparable(r))));
      if(changed)throw Error(t('Screened cohort facts changed. Existing operations stay historical; build and review a replacement programme.','স্ক্রিনিং করা দলের তথ্য বদলেছে। আগের হিসাব ঐতিহাসিক থাকবে; নতুন কর্মসূচি তৈরি ও যাচাই করুন।'));
      // Preserve the historical review label exactly; signal a changed language
      // outside the per-cohort binder instead of rewriting a saved plan.
      if(p.cohorts.some(g=>g.source==='screened-registry'&&!reg.groups.some(r=>JSON.stringify(g)===JSON.stringify(r))))throw Error(t('Open this saved registry plan in its original review language.','স্ক্রিনিং করা দলের পরিকল্পনা আগের যাচাইয়ের ভাষায় খুলুন।'));
     }
     if(!alive||!host.isConnected)return;
     const routes=m=>m.strategy==='common-base'?m.common.branches:m.dishes;
     state.id=p.id;state.name=p.name;state.registry=reg;state.restored=true;state.cohorts=p.cohorts;
     state.meals=p.meals.map(data=>({data,marks:new Map(),members:routes(data).flatMap(d=>d.allocations.map(a=>a.cohortId)),
      recipeIds:(data.strategy==='common-base'?[data.common.baseRecipeId,...data.common.branches.map(b=>b.addRecipeId).filter(Boolean)]:data.dishes.map(d=>d.recipeId))}));
     state.recipes=new Map(p.recipes.map(r=>[r.id,r.recipe]));state.distinct=false;state.previous=null;invalidate();redraw();
     sayText(t('Saved draft re-opened. Repeat the ingredient and serving checks below; no operations were changed.','সেভ করা খসড়া খোলা হয়েছে। নিচে উপকরণ ও পরিবেশন আবার যাচাই করুন; কোনো বাস্তব হিসাব বদলায়নি।'));
   },e)));
  p.append(historical,note(t('Current programme ID: ','চলতি কর্মসূচির আইডি: ')+state.id));
  if(state.restored){
   p.append(btn(t('Use this aggregate draft as a new programme','এই সমষ্টিগত খসড়া দিয়ে নতুন কর্মসূচি তৈরি করুন'),()=>{
    state.id=uuid();state.restored=false;invalidate();redraw();sayText(t('New account ID created for this draft. No older records changed.','খসড়ার নতুন কর্মসূচি আইডি হয়েছে। আগের রেকর্ড বদলায়নি।'));
   }));
  }
  return p;
 }
 function renewalPanel(){
  const p=box(t('Re-review exact stored child portions','সেভ করা শিশু পরিবেশনের সুনির্দিষ্ট পুনর্যাচাই'));
  const list=state.meals.flatMap(m=>(m.data.strategy==='common-base'?m.data.common.branches:m.data.dishes).flatMap(d=>d.allocations)
   .filter(a=>state.cohorts.some(g=>g.id===a.cohortId&&g.type==='child')).map(a=>({m,a})));
  if(!list.length)return null;
  const f=form(data=>run(async()=>{
   for(const [i,{m,a}] of list.entries())m.marks.set(a.cohortId,readProof(data,'renew_'+i,{date:m.data.date,slot:m.data.slot,grams:a.grams,texture:a.texture}));
   invalidate();sayText(t('Child serving review recorded for these exact dated portions in this session. Calculate and confirm next.','এই তারিখের নির্দিষ্ট শিশু পরিবেশন এই সেশনে যাচাই হয়েছে। এবার হিসাব ও নিশ্চিত করুন।'));
  }));
  for(const [i,{m,a}] of list.entries()){
   const label=state.cohorts.find(g=>g.id===a.cohortId).label;
   const section=plus(E('fieldset',null,{class:'cn-box'}),E('legend',m.data.date+' · '+label+' · '+a.grams+' g · '+(texture.find(x=>x[0]===a.texture)?.[1]??a.texture)));
   reviewFields(section,'renew_'+i);f.append(section);
  }
  f.append(btn(t('Store fresh child checks for this session','এই সেশনে নতুন শিশু যাচাই রাখুন'),null,'submit'));p.append(f);
  return p;
 }
 function redraw(){
  if(!alive)return;
  const p=box(t('3. Calculate and review','৩. হিসাব ও পর্যালোচনা'));
  const cc=form(data=>run(async()=>{
   state.name=first(data,'pname').trim();state.distinct=data.has('distinct');
   const o=await currentOpts();if(!alive)return;
   const out=previewMixedProgramme(o);state.current=out;show(out);sayText(t('Calculated from the selected canonical recipes.','বেছে নেওয়া মূল রেসিপি থেকে হিসাব হয়েছে।'));
  }));
  cc.append(field(t('Programme name (no names of people)','কর্মসূচির নাম (কারও ব্যক্তিগত নাম নয়)'),input('pname','text',{required:'',maxlength:120,value:state.name})),
   toggle(t('I checked counts are disjoint; one person is not counted in more than one cohort.','গণনা যাচাই করেছি: একই ব্যক্তি একাধিক দলের হিসাবে নেই।'),'distinct'),
   btn(t('Calculate mixed plan','মিশ্র পরিকল্পনার হিসাব করুন'),null,'submit'));p.append(cc);
  controls.replaceChildren(reopenPanel(),listCohorts(),makeDraft(),...(state.restored?[renewalPanel()].filter(Boolean):[]),p);
 }
 redraw();
 return {destroy(){alive=false;if(lastMount===state)lastMount=null;host.replaceChildren();},refresh(){redraw();}};
}
