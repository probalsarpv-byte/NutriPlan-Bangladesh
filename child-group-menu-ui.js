// Anonymous, planning-only workspace. All portion and nutrient math is delegated
// to the existing Child Nutrition programme adapter and canonical recipe engine.
import {childProgrammeOperations,childRecipeReviewSignature,previewChildProgramme} from './child-programme-adapter.js';
import {childToday,parseChildDate} from './child-age-core.js';
import {bnOf,nameOf} from './core.js';
import {childFeedingGuidance} from './child-feeding-core.js';
import {calendarProcurement} from './procurement-calendar-core.js';
import {productionPlan} from './production-core.js';
import {listOperationsBooks} from './calendar-operations-store.js';
import {operationsWorkspaceScope} from './child-operations-scope.js';
import {buildChildProtocolMenu} from './child-protocol-menu-core.js';
import {GUIDELINE_RECIPE_FACTS} from './guideline-recipe-data.js';
import {prepareGuidelineRecipe} from './guideline-recipe-core.js';

const BANDS=Object.freeze({'6-8':[6,8],'9-11':[9,11],'12-23':[12,23],'24-35':[24,35],'36-59':[36,59]});
const SLOTS=['breakfast','morning_snack','lunch','afternoon_snack','dinner','snack'];
const TEXTURES=Object.freeze({
 '6-8':['mashed'],'9-11':['mashed','finely-chopped','reviewed-soft-finger-food'],
 '12-23':['mashed','finely-chopped','reviewed-soft-finger-food','modified-family'],
 '24-35':['mashed','finely-chopped','reviewed-soft-finger-food','modified-family','reviewed-family'],
 '36-59':['mashed','finely-chopped','reviewed-soft-finger-food','modified-family','reviewed-family']
});
// These are exact source choices, not recommendations, and are unavailable if
// a row is missing or changed from its listed preparation.
const EXAMPLES=Object.freeze({
 '01_0037':/^Rice, BR-28, boiled\*? \(without salt\)$/i,
 '01_0039':/^Rice, brown, parboiled, milled, boiled\*? \(without salt\)$/i,
 '02_0015':/^Lentil, boiled\*? \(without salt\)$/i,
 '03_0043':/^Pumpkin, boiled\*? \(without salt\)$/i,
 '05_0012':/^Potato, Diamond, boiled\*? \(without salt\)$/i,
 '08_0004':/^Banana, Sagar, ripe, raw$/i,
 '11_0005':/^Egg, chicken, farmed, boiled\*? \(without salt\)$/i
});
const NAME={'breakfast':['Breakfast','সকাল'],'morning_snack':['Mid-morning snack','মধ্যসকাল'],'lunch':['Lunch','দুপুর'],'afternoon_snack':['Afternoon snack','বিকেল'],'snack':['Other snack','অন্য নাশতা'],'dinner':['Dinner','রাত'],
 'mashed':['Mashed','চটকানো'],'finely-chopped':['Finely chopped','মিহি কুচি'],'reviewed-soft-finger-food':['Reviewed soft finger food','যাচাই করা নরম হাতে খাওয়ার খাবার'],
 'modified-family':['Modified family food','শিশুর উপযোগী করে বদলানো পারিবারিক খাবার'],'reviewed-family':['Reviewed family food','যাচাই করা পারিবারিক খাবার'],
 yes:['Breastfed','বুকের দুধ খায়'],no:['Not breastfed','বুকের দুধ খায় না'],unknown:['Not used in this comparison','এই তুলনায় ব্যবহার হয়নি']};
const id=k=>typeof k==='string'&&/^[A-Za-z0-9_-]{1,75}$/.test(k);
const sourceId=k=>typeof k==='string'&&/^(food|recipe|guideline):[A-Za-z0-9_-]{1,75}$/.test(k);
const day=(start,i)=>{
 const d=parseChildDate(start);
 if(!d||!Number.isInteger(i)||i<1||i>7)fail('date');
 const end=new Date(d.stamp+(i-1)*864e5).toISOString().slice(0,10);
 if(!parseChildDate(end))fail('date');
 return end;
};
const fail=(k)=>{throw Object.assign(Error(k),{groupMenuCode:k});};
const groupScenarios=new WeakMap();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const NUMBERS={cohort:12,rows:120,portions:3000,headcount:100000};
export function childGroupMenuSources(state,saved=[],language='en',profiles=null){
 const unique=new Map();
 for(const f of state?.foods??[]){
  if(!Object.hasOwn(EXAMPLES,f.code)||!EXAMPLES[f.code].test(nameOf(f)))continue;
  // The 100 g is a calculation basis, not a suggested or measured portion.
  const canonical={name:nameOf(f),ingredients:[{code:f.code,grams:100,basis:'edible',mode:'as_is'}],
   yieldMode:'factor',yieldFactor:1,yieldSource:'Prepared edible weight as listed; planning basis only. No further cooking or water change.'};
  unique.set('food:'+f.code,{entryId:'food:'+f.code,recipeId:'food_'+f.code,label:language==='bn'&&bnOf(f)||nameOf(f),recipe:canonical});
 }
 // Keep all references in the library. Only linked source recipes with a
 // resolved cooked model are selectable. Historical added-sugar recipes
 // are not eligible for the 6–23-month complementary-feeding bands.
 if(Array.isArray(profiles))for(const fact of GUIDELINE_RECIPE_FACTS){
  try{
   const p=prepareGuidelineRecipe(fact.id,state,profiles,{lang:language});
   if(!p.draft||p.missing.length||!(p.result?.finalWeight>0))continue;
   const prefix=language==='bn'?'নির্দেশিকার রেসিপি: ':'Guideline recipe: ';
   const warning=fact.addedSugar?(language==='bn'?' · ঐতিহাসিক রেসিপি, যোগ করা চিনি/গুড়; শুধু ২৪+ মাসের পরিকল্পনায় পর্যালোচনার জন্য':' · historical, added sugar; review for 24+ months only'):'';
   unique.set('guideline:'+fact.id,{entryId:'guideline:'+fact.id,recipeId:'guide_'+fact.id,label:prefix+p.draft.name+warning,recipe:p.draft,minAgeMonths:fact.addedSugar?24:Number(fact.ageBand.split('–')[0])});
  }catch{/* References with unresolved ingredient or yield data stay in the cookbook. */}
 }
 for(const x of saved??[]){
  if(!id(x?.id)||typeof x.recipe?.name!=='string'||!x.recipe.name.trim()||x.recipe.name.length>150||!Array.isArray(x.recipe.ingredients)||!x.recipe.ingredients.length)continue;
  const prefix=language==='bn'?'সেভ করা রেসিপি: ':'Saved recipe: ';
  const fact=GUIDELINE_RECIPE_FACTS.find(f=>f.id===x.recipe.guidelineReference?.id);
  const flaggedAddedSugar=fact?.addedSugar&&x.recipe.ingredients.some(i=>['15_0005','15_0008'].includes(i.code));
  unique.set('recipe:'+x.id,{entryId:'recipe:'+x.id,recipeId:'saved_'+x.id,label:prefix+x.recipe.name,
   recipe:structuredClone(x.recipe),minAgeMonths:flaggedAddedSugar?24:fact?Number(fact.ageBand.split('–')[0]):6});
 }
 return [...unique.values()];
}
export function createChildGroupMenuPreview(state,profiles,options={}){
 const {start,cohorts,rows,sources,confirmed,programmeId='child_local_group_menu'}=options;
 if(!parseChildDate(start))fail('date');
 if(confirmed!==true)fail('cohort-review');
 if(!Array.isArray(state?.foods)||!state.foods.length||!Array.isArray(profiles))fail('sources');
 if(!Array.isArray(cohorts)||!cohorts.length||cohorts.length>NUMBERS.cohort||new Set(cohorts.map(x=>x?.id)).size!==cohorts.length)fail('cohorts');
 if(!Array.isArray(rows)||!rows.length||rows.length>NUMBERS.rows)fail('rows');
 if(!Array.isArray(sources))fail('sources');
 const groupById=new Map(),mealByKey=new Map(),recipes=new Map(),rowByKey=new Map(),seen=new Set(),used=new Set(),dateSet=new Set();
 for(const g of cohorts){
  const ages=Object.hasOwn(BANDS,g?.band??'')?BANDS[g.band]:null;
  if(!id(g?.id)||!ages||!Number.isInteger(g.count)||g.count<1||g.count>NUMBERS.headcount||typeof g.label!=='string'||!g.label.trim()||g.label.length>100)fail('cohorts');
  if(ages[1]<24&&!['yes','no'].includes(g.breastfeeding))fail('breastfeeding');
  groupById.set(g.id,{kind:'child-cohort',id:g.id,label:g.label,count:g.count,minAgeMonths:ages[0],maxAgeMonths:ages[1],
   sex:null,breastfeeding:ages[1]<24?g.breastfeeding:'unknown',eligibility:'preventive_eligible',
   eligibilityRecordRef:'operator-confirmed-scenario-no-child-record'});
 }
 const catalog=new Map(sources.map(f=>[f.entryId,f]));
 for(const x of rows){
  const g=groupById.get(x?.cohortId),rawGroup=cohorts.find(item=>item.id===x?.cohortId),source=catalog.get(x?.entryId),date=day(start,x?.day);
  if(!g||!sourceId(x.entryId)||!source||!SLOTS.includes(x.slot)||!Number.isFinite(x.grams)||x.grams<.001||x.grams>NUMBERS.portions)fail('row');
  if(x.reviewed!==true||!TEXTURES[rawGroup.band].includes(x.texture)||(source.minAgeMonths??6)>g.minAgeMonths)fail('food-review');
  const signature=childRecipeReviewSignature(source.recipe);
  if(x.recipeSignature!==signature)fail('changed-recipe');
  const distinct=JSON.stringify([date,x.slot,x.entryId,x.cohortId]);
  if(seen.has(distinct))fail('duplicate');
  seen.add(distinct);used.add(g.id);dateSet.add(date);
  const mealKey=JSON.stringify([date,x.slot]),m=mealByKey.get(mealKey)??{date,slot:x.slot,dishes:[]};
  let d=m.dishes.find(x=>x.recipeId===source.recipeId);
  if(!d){d={recipeId:source.recipeId,buffer:0,allocations:[]};m.dishes.push(d);}
  recipes.set(source.recipeId,{id:source.recipeId,recipe:source.recipe});
  // This only supplies the adapter's input completeness gates for a local
  // scenario. Do not mint a reviewed programme or transfer authority.
  d.allocations.push({cohortId:g.id,mode:'reviewed-grams',grams:x.grams,review:{recipeId:source.recipeId,recipeSignature:signature,cohortId:g.id,date,
   texture:x.texture,userConfirmed:true,chokingChecked:true,allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true}});
  mealByKey.set(mealKey,m);rowByKey.set(JSON.stringify([date,x.slot,source.recipeId,g.id]),{texture:x.texture,label:source.label});
 }
 if(used.size!==cohorts.length)fail('missing-group');
 const p={id:programmeId,schema:1,kind:'child-programme',name:'Anonymous child group menu',groups:[...groupById.values()],
  dates:[...dateSet].sort(),meals:[...mealByKey.values()],recipes:[...recipes.values()]};
 const result=previewChildProgramme(state,profiles,p);
 const scenario={kind:'child-menu-scenario',plannedOnly:true,dates:result.feedingDays,rows:result.dishes.map(x=>({
  date:x.date,slot:x.slot,group:x.group,groupId:x.groupId,count:x.count,perChildG:x.grams,groupG:x.served_g,
  perChildKcal:x.energy,recipeId:x.recipeId,...rowByKey.get(JSON.stringify([x.date,x.slot,x.recipeId,x.groupId]))
 })).sort((a,b)=>a.date.localeCompare(b.date)||SLOTS.indexOf(a.slot)-SLOTS.indexOf(b.slot))};
 groupScenarios.set(scenario,{plan:p,preview:result,foodState:structuredClone(state),profiles:structuredClone(profiles),rows:structuredClone(rows),cohorts:structuredClone(cohorts)});
 return scenario;
}
export function childGroupOperationalPreviews(scenario,{start,end=start,prices,budgets,budgetScope}={}){
 const exact=groupScenarios.get(scenario);
 if(!exact)fail('sources');
 const source=exact.preview;
 const first=start??source.feedingDays[0],last=end??source.feedingDays.at(-1);
 const procurement=calendarProcurement(source,{start:first,end:last,prices,budgets,budgetScope});
 const production=source.details.filter(r=>r.date>=first&&r.date<=last).map(r=>productionPlan(source,{date:r.date,slot:r.slot,recipeId:r.recipeId}));
 return {production,procurement};
}
export async function authorizeExactChildGroupOperations(scenario,authorize){
 const exact=groupScenarios.get(scenario);
 if(!exact||typeof authorize!=='function')fail('no-independent-review');
 // This is a request for independent current evidence, not self-authorisation.
 // Providers must return the exact adapter-issued reviewed programme, screened
 // source metadata, and a separately callable freshness verifier.
 const supplied=await authorize({plan:structuredClone(exact.plan),foodState:structuredClone(exact.foodState),profiles:structuredClone(exact.profiles)});
 if(!supplied?.plan||!supplied?.reviewed||!supplied?.source||typeof supplied.verifyCurrent!=='function')fail('no-independent-review');
 const normalized=structuredClone(supplied.plan);
 if(!Array.isArray(normalized.groups)||normalized.groups.some(g=>g?.eligibilityRecordRef!=='selected-reviewed-assessments'))fail('no-independent-review');
 for(const g of normalized.groups)g.eligibilityRecordRef='operator-confirmed-scenario-no-child-record';
 if(!same(normalized,exact.plan))fail('changed-approved-group');
 childProgrammeOperations(supplied.reviewed);
 if(await supplied.verifyCurrent()!==true)fail('no-independent-review');
 return {input:{kind:'child',plan:supplied.plan,reviewed:supplied.reviewed,source:supplied.source,foodState:exact.foodState,profiles:exact.profiles},verifyCurrent:supplied.verifyCurrent};
}

const CHILD_GROUP_MOBILE_STEPS=Object.freeze([
 ['groups','Create age groups','বয়স অনুযায়ী শিশু দল'],
 ['recipes','Choose or create recipes','রেসিপি বাছুন বা তৈরি করুন'],
 ['menu','Plan group meals','দলগত খাবার পরিকল্পনা'],
 ['batch','Batch & Serving','ব্যাচ ও পরিবেশন'],
 ['cooking','Cooking & Serving','রান্না ও পরিবেশন'],
 ['procurement','Calendar procurement & budget','ক্যালেন্ডারভিত্তিক ক্রয় ও বাজেট']
]);

// The recipe step reuses Recipe Studio and can show this same progress UI.
export function createChildGroupMobileProgress(doc,step,{language='en'}={}){
 const index=CHILD_GROUP_MOBILE_STEPS.findIndex(([id])=>id===step);
 if(index<0)throw new RangeError('Unknown child group step');
 const bn=language==='bn',number=new Intl.NumberFormat(bn?'bn-BD':'en');
 const el=(tag,text,cls)=>{const node=doc.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
 const count=bn?`${number.format(index+1)} / ${number.format(CHILD_GROUP_MOBILE_STEPS.length)} ধাপ`:`Step ${index+1} of ${CHILD_GROUP_MOBILE_STEPS.length}`;
 const title=CHILD_GROUP_MOBILE_STEPS[index][bn?2:1];
 const section=el('section',null,'child-group-mobile-progress cn-no-print');
 section.dataset.childGroupMobileProgress=step;
 section.setAttribute('aria-label',bn?'দলগত পরিকল্পনার ধাপ':'Group planning progress');
 const name=el('p',title,'child-group-mobile-step-name');name.tabIndex=-1;
 const bar=el('progress');bar.value=index+1;bar.max=CHILD_GROUP_MOBILE_STEPS.length;
 bar.setAttribute('aria-label',count);
 section.append(el('p',count,'child-group-mobile-count'),name,bar);
 return section;
}

export function mountChildGroupMenu(host,{language='bn',getFoodState=()=>null,getRecipeLibrary=()=>[],getRecipeProfiles=()=>[],authorizeOperations=null,initialStep='groups',onStep=null}={}){
 const bn=language==='bn',t=(a,b)=>bn?b:a,l=k=>NAME[k]?.[bn?1:0]??k;
 const d=host.ownerDocument,n=(tag,text)=>{const e=d.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const add=(p,...kids)=>{p.append(...kids);return p;};
 const options=(control,list,value)=>{control.replaceChildren(...list.map(([k,label])=>Object.assign(n('option',label),{value:k})));if(list.some(([k])=>k===value))control.value=value;return control;};
 const select=(list,value)=>options(n('select'),list,value);
 const field=(label,control)=>{control.setAttribute('aria-label',label);return add(n('label'),n('span',label+' '),control);};
 const input=(type,value='')=>Object.assign(n('input'),{type,value});
 const numeric=(max,step)=>Object.assign(input('number'),{min:step,max:String(max),step,inputMode:'decimal'});
 const button=(label,fn)=>{const a=n('button',label);a.type='button';a.className='secondary';a.addEventListener('click',fn);return a;};
 const heading=(txt)=>{const e=n('h3',txt);e.tabIndex=-1;return e;};
 const figure=new Intl.NumberFormat(bn?'bn-BD':'en',{maximumFractionDigits:3});
 const fmt=x=>x===null? t('Unknown','অজানা'):figure.format(x);
 const status=n('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.dataset.childGroupStatus='';
 const panel=n('section'),report=n('div'),cohortList=n('div'),rowList=n('div');panel.className='cn-box';panel.setAttribute('data-child-group-menu','');report.dataset.childGroupStepReport='';
 const guided=typeof onStep==='function';
 const mobileProgress=n('div'),mobileControls=n('div');
 mobileControls.className='child-group-mobile-controls cn-no-print';
 if(guided)panel.dataset.mobileGroupFlow='';
 const grid=()=>{const e=n('div');e.className='cn-fields';return e;};
 const box=(title)=>add(n('fieldset'),n('legend',title));
 const table=(heads,rows)=>{
  const row=n('tr');for(const h of heads){const th=n('th',h);th.scope='col';row.append(th);}
  const body=n('tbody');
  for(const xs of rows){const tr=n('tr');for(const x of xs)tr.append(x?.nodeType?add(n('td'),x):n('td',String(x??'—')));body.append(tr);}
  const wrap=n('div');wrap.className='cn-scroll';wrap.style.overflowX='auto';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',heads.slice(0,3).join(' · '));return add(wrap,add(n('table'),add(n('thead'),row),body));
 };
 const message=k=>({
  date:t('Choose a valid start date.','সঠিক শুরুর তারিখ বাছুন।'),
  'cohort-review':t('Confirm the group counts do not overlap and their age/screening conditions still apply to the planned dates.','দলের গণনা যেন না মেলে এবং পরিকল্পিত তারিখে তাদের বয়স ও স্ক্রিনিংয়ের শর্ত প্রযোজ্য, তা নিশ্চিত করুন।'),
  cohorts:t('Choose a band and enter a whole headcount.','বয়সের ধাপ বাছুন ও পূর্ণ সদস্যসংখ্যা লিখুন।'),
  breastfeeding:t('For a 6–23 month group, confirm the shared breastfeeding status or split the group.','৬–২৩ মাসের দলের বুকের দুধ খাওয়ার অবস্থা নিশ্চিত করুন, নয়তো আলাদা দল করুন।'),
  rows:t('Add at least one meal item before calculating.','হিসাবের আগে অন্তত একটি খাবার যোগ করুন।'),
  row:t('Select a group, meal, food and known positive grams per child.','দল, বেলা, খাবার এবং জনপ্রতি জানা ধনাত্মক গ্রাম বাছুন।'),
  sources:t('Food data or the chosen recipe sources are unavailable.','খাদ্য ডাটা বা বাছা রেসিপির উৎস পাওয়া যাচ্ছে না।'),
  duplicate:t('This food is already entered for the same group, meal and date. Remove the old row to change it.','একই দল, বেলা ও তারিখে খাবারটি আগেই আছে। বদলাতে আগের সারিটি সরান।'),
  'food-review':t('Check the exact food, portions, texture, preparation, allergens, cross-contact and choking risks before calculating.','হিসাবের আগে সঠিক খাবার, পরিমাণ, গঠন, প্রস্তুতি, অ্যালার্জি, পারস্পরিক সংস্পর্শ ও গলায় আটকে যাওয়ার ঝুঁকি যাচাই করুন।'),
  'changed-recipe':t('A recipe changed or is no longer available. Remove its row and select it again.','রেসিপি বদলেছে বা পাওয়া যাচ্ছে না। সারি সরিয়ে আবার বাছুন।'),
  'missing-group':t('At least one added group has no menu item. Add an item or remove that group.','যোগ করা কোনো দলের জন্য খাবার নেই। খাবার যোগ করুন অথবা দলটি সরান।'),
  capacity:t('Split this plan into smaller sets.','আরও ছোট ভাগে এই পরিকল্পনা করুন।'),
  'no-independent-review':t('A current, independent screened programme review is required for real operations. No stock was posted.','প্রকৃত কার্যক্রমের জন্য হালনাগাদ স্বাধীন স্ক্রিনিং ও কর্মসূচি পর্যালোচনা প্রয়োজন। কোনো মজুত লেনদেন হয়নি।'),
  'changed-approved-group':t('The group, recipe, dates or portions changed. Recalculate and request a fresh review.','দল, রেসিপি, তারিখ বা পরিমাণ বদলেছে। নতুন হিসাব ও পর্যালোচনা করুন।')
 })[k];
 function action(f){return async e=>{
  const c=e?.currentTarget;if(c?.disabled)return;if(c)c.disabled=true;
  try{await f();}catch(error){status.textContent=message(error?.groupMenuCode??error?.message)??(t('No change. Check the selected recipe, dates or review.','কিছু বদলায়নি। বাছা রেসিপি, তারিখ বা পর্যালোচনা যাচাই করুন।')+' '+(bn?'':error.message));}
  finally{if(c)c.disabled=false;}
 };}
 let nextCohort=1,activeScenario=null,draftId='child_'+crypto.randomUUID(),activePortal=null,portalFromDraft=false,currentStep=null,disposed=false;
 const archive=box(t('Shared operations for this child programme','এই শিশু কর্মসূচির যৌথ কার্যক্রম'));
 const portal=n('div');portal.setAttribute('data-child-group-canonical-portal','');
 const savedSelector=select([]);
 const openSaved=button(t('Open child programme operations','শিশু কর্মসূচির কার্যক্রম খুলুন'),action(async()=>{
  const id=savedSelector.value;if(!id)fail('sources');
  const {mountChildProgrammeOperationsPortal}=await import('./calendar-operations-ui.js');
  if(!host.isConnected||savedSelector.value!==id)return;
  activePortal=mountChildProgrammeOperationsPortal(portal,{programmeId:id});
  portalFromDraft=false;
 }));
 function refreshSaved(){
  const old=savedSelector.value;
  try{
   const books=listOperationsBooks().filter(b=>operationsWorkspaceScope(b)==='child');
   options(savedSelector,[['',t('Choose a child programme','শিশু কর্মসূচি বেছে নিন')],...books.map(b=>[b.programmeId,b.name+' · '+b.programmeId])],old);
   openSaved.disabled=!books.length;
  }catch{
   options(savedSelector,[['',t('Child programme library unavailable','শিশু কর্মসূচির তালিকা পাওয়া যায়নি')]],'');
   openSaved.disabled=true;
  }
 }
 archive.append(n('p',t('Previously approved child-only or migrated child programmes can be opened here. Without a current independent review they are read-only; this is the same Operations panel and inventory account.','আগে পর্যালোচিত শুধু-শিশু কর্মসূচি বা স্থানান্তরিত পুরোনো কর্মসূচি এখানে খুলতে পারবেন। নতুন স্বাধীন পর্যালোচনা না থাকলে শুধু দেখা যাবে; এটি একই কার্যক্রম প্যানেল ও মজুত খাতা।')),
  field(t('Saved child programme','সেভ করা শিশু কর্মসূচি'),savedSelector),openSaved,
  button(t('Refresh saved programmes','সেভ করা কর্মসূচির তালিকা হালনাগাদ করুন'),refreshSaved),
  button(t('Close child operations panel','শিশু কার্যক্রম প্যানেল বন্ধ করুন'),()=>{activePortal?.close();activePortal=null;portalFromDraft=false;}),
  portal);
 refreshSaved();
 const groups=[],rows=[],exampleMenus=n('div');
 exampleMenus.dataset.childGroupProtocolExamples='';
 const start=input('date',childToday()),confirmed=input('checkbox');
 const ageLabel=k=>BANDS[k].map(fmt).join('–')+t(' completed months',' পূর্ণ মাস');
 const band=select([['',t('Choose age band','বয়সের ধাপ বাছুন')],...Object.keys(BANDS).map(k=>[k,ageLabel(k)])]);
 const count=numeric(NUMBERS.headcount,'1'),bf=select([['',t('Choose known status','জানা অবস্থা বাছুন')],['yes',l('yes')],['no',l('no')]]);
 const bfField=field(t('Shared breastfeeding status','দলের বুকের দুধ খাওয়ার অবস্থা'),bf);
 const syncBf=()=>{const need=band.value&&BANDS[band.value][1]<24;bfField.hidden=!need;bfField.style.display=need?'':'none';if(!need)bf.value='';};
 band.addEventListener('change',syncBf);syncBf();
 const choice=select([['',t('Choose group','দল বাছুন')]]),daySelect=select(Array.from({length:7},(_,i)=>[String(i+1),t('Day ','দিন ')+fmt(i+1)]),'1');
 const slot=select(SLOTS.map(k=>[k,l(k)]),'lunch'),recipe=select([]),weight=numeric(NUMBERS.portions,'any');weight.min='0.001';
 const texture=select([]),foodChecked=input('checkbox');
 const catalog=()=>childGroupMenuSources(getFoodState(),getRecipeLibrary(),language,getRecipeProfiles()??[]);
 function syncFoods(){
  const old=recipe.value;
  const g=groups.find(x=>x.id===choice.value),age=g?BANDS[g.band][0]:null;
  options(recipe,[['',t('Choose listed food or saved recipe','তালিকার খাবার বা সেভ করা রেসিপি বাছুন')],...catalog().filter(x=>age===null||(x.minAgeMonths??6)<=age).map(s=>[s.entryId,s.label])],old);
  return recipe.options.length>1;
 }
 const syncTexture=()=>{const g=groups.find(x=>x.id===choice.value),old=texture.value;options(texture,[['',t('Choose reviewed texture','যাচাই করা গঠন বাছুন')],...(g?TEXTURES[g.band].map(k=>[k,l(k)]):[])],old);};
 function invalidate(resetGroupReview=false){
  if(activeScenario){activeScenario=null;draftId='child_'+crypto.randomUUID();}
  if(portalFromDraft){activePortal?.close();activePortal=null;portalFromDraft=false;}
  if(resetGroupReview)confirmed.checked=false;
  if(report.firstChild)report.replaceChildren(n('p',t('Plan changed. Calculate again.','পরিকল্পনা বদলেছে। আবার হিসাব করুন।')));
 }
 function syncGroups(){
  exampleMenus.replaceChildren();
  const old=choice.value;
  options(choice,[['',t('Choose group','দল বাছুন')],...groups.map(g=>[g.id,g.label])],old);syncTexture();
  if(!groups.length){nextRecipe.disabled=nextMenu.disabled=true;syncMobileControls();cohortList.replaceChildren(n('p',t('No groups added.','কোনো দল যোগ হয়নি।')));return;}
  cohortList.replaceChildren(table([t('Group','দল'),t('Children','শিশু'),t('Feeding status','খাওয়ানোর অবস্থা'),t('Action','কাজ')],groups.map(g=>[g.label,fmt(g.count),l(g.breastfeeding),
   button(t('Remove group','দল সরান'),()=>{groups.splice(groups.indexOf(g),1);for(let i=rows.length-1;i>=0;i--)if(rows[i].cohortId===g.id)rows.splice(i,1);syncGroups();syncRows();invalidate(true);foodChecked.checked=false;})])));
 }
 function syncRows(){
  if(!rows.length){rowList.replaceChildren(n('p',t('No menu items added.','খাবার যোগ হয়নি।')));return;}
  rowList.replaceChildren(table([t('Day','দিন'),t('Meal','বেলা'),t('Group','দল'),t('Food','খাবার'),t('g/child','গ্রাম/শিশু'),t('Action','কাজ')],
  rows.map(x=>[fmt(x.day),l(x.slot),groups.find(g=>g.id===x.cohortId)?.label,x.label,fmt(x.grams),
   button(t('Remove item','খাবার সরান'),()=>{rows.splice(rows.indexOf(x),1);syncRows();invalidate();})])));
 }
 choice.addEventListener('change',()=>{syncTexture();syncFoods();foodChecked.checked=false;});
 for(const f of [recipe,texture,daySelect,slot,weight])f.addEventListener('input',()=>{foodChecked.checked=false;});
 syncFoods();syncRows();start.addEventListener('change',()=>{invalidate(true);foodChecked.checked=false;});confirmed.addEventListener('change',()=>invalidate());
 const groupsBox=box(t('1. Child groups by age','১. বয়স অনুযায়ী শিশুদের দল'));
 groupsBox.append(n('p',t('Do not enter names or use this screen for a child with feeding concerns or an open referral. Split children with different age bands or feeding statuses.','নাম লিখবেন না। খাওয়াতে উদ্বেগ বা রেফারাল থাকলে এই অংশ ব্যবহার করবেন না। বয়সের ধাপ বা খাওয়ানোর অবস্থা আলাদা হলে ভিন্ন দল করুন।')),
  add(grid(),field(t('Age band','বয়সের ধাপ'),band),field(t('Number of children','শিশুর সংখ্যা'),count),bfField),
  button(t('Add group','দল যোগ করুন'),action(()=>{
   if(groups.length>=NUMBERS.cohort)fail('capacity');
   const number=count.valueAsNumber;
   if(!band.value||!Number.isInteger(number)||number<1||number>NUMBERS.headcount)fail('cohorts');
   const feeding=BANDS[band.value][1]<24?bf.value:'unknown';
   if(feeding==='')fail('breastfeeding');
   const seq=nextCohort++;
   groups.push({id:'group_'+seq,label:t('Group ','দল ')+fmt(seq)+' · '+ageLabel(band.value),band:band.value,count:number,breastfeeding:feeding});
   count.value='';syncGroups();invalidate(true);status.textContent='';choice.value='group_'+seq;syncTexture();syncFoods();foodChecked.checked=false;nextRecipe.disabled=nextMenu.disabled=false;syncMobileControls();
  })),cohortList,button(t('Show example menus by age group','বয়সদল অনুযায়ী উদাহরণ মেনু দেখুন'),()=>{
   exampleMenus.replaceChildren(n('p',t('Bangladesh guideline examples by age group. These ideas do not assume each child tolerates a food and are not quantities, orders or approved menu allocations.','বাংলাদেশি নির্দেশিকা অনুযায়ী বয়সদলের উদাহরণ। কোনো শিশু খাবারটি সহ্য করে ধরে নেওয়া হয়নি; এগুলো পরিমাণ, কেনাকাটার আদেশ বা অনুমোদিত মেনু নয়।')));
   if(!groups.length){exampleMenus.append(n('p',t('Add a group first.','আগে একটি দল যোগ করুন।')));return;}
   const label=word=>word?.[bn?'bn':'en']??'';
   for(const g of groups){
    const p=buildChildProtocolMenu({ageMonths:BANDS[g.band][0],breastfeeding:g.breastfeeding,knownAllergens:[]});
    exampleMenus.append(n('h4',g.label+' · '+fmt(g.count)+t(' children',' শিশু')));
    if(p.status!=='illustrative'){exampleMenus.append(n('p',t('This group has no example under the current verified feeding reference.','বর্তমান যাচাই করা খাওয়ানোর রেফারেন্সে এই দলের উদাহরণ নেই।')));continue;}
    exampleMenus.append(table([t('Meal','বেলা'),t('Example food','উদাহরণ খাবার'),t('Preparation for this age','এই বয়সের প্রস্তুতি'),t('Alternatives','বিকল্প')],p.slots.map(s=>[
     label(s.label)+(s.optional?t(' (optional)',' (ঐচ্ছিক)'):''),label(s.options[0]?.label),label(s.options[0]?.texture),s.options.slice(1).map(o=>label(o.label)).join(' / ')
    ])));
   }
  }),exampleMenus);
 const nextRecipe=button(t('Next: child recipes','পরের ধাপ: শিশু রেসিপি'),()=>{
  if(groups.length&&typeof onStep==='function')onStep('recipes');
 });
 const nextMenu=button(t('Use a recipe in the group menu','দলের মেনুতে রেসিপি দিন'),()=>go('menu'));
 nextRecipe.dataset.childGroupGo='recipes';nextMenu.dataset.childGroupGo='menu';nextRecipe.dataset.childGroupLegacyStepAction='';nextMenu.dataset.childGroupLegacyStepAction='';
 nextRecipe.disabled=nextMenu.disabled=true;
 if(typeof onStep==='function')groupsBox.append(nextRecipe);
 groupsBox.append(nextMenu);
 const menu=box(t('2. Foods for each group and meal','২. দল ও বেলা অনুযায়ী খাবার'));
 menu.append(n('p',t('Enter a known portion, not a suggested one. Use the exact preparation as served, or choose a saved recipe with a resolved cooked weight. You can plan any day from 1 to 7 without repeating other days.','জানা পরিমাণ লিখুন, প্রস্তাবিত পরিমাণ নয়। ঠিক যেভাবে পরিবেশন করবেন সেই প্রস্তুতি বাছুন, অথবা রান্না-করা ওজন জানা সেভ করা রেসিপি নিন। অন্য দিন কপি না করে ১ থেকে ৭ দিনের যেকোনো দিন সাজাতে পারবেন।')),
  add(grid(),field(t('Start date','শুরুর তারিখ'),start),field(t('Plan day','পরিকল্পনার দিন'),daySelect),field(t('Meal','বেলা'),slot),field(t('Group','দল'),choice),
   field(t('Food or saved recipe','খাবার বা সেভ করা রেসিপি'),recipe),field(t('Edible final grams per child','শিশুপ্রতি পরিবেশনের উপযোগী গ্রাম'),weight),field(t('Reviewed texture','যাচাই করা খাবারের গঠন'),texture)),
  button(t('Refresh food and recipe choices','খাবার ও রেসিপির তালিকা হালনাগাদ করুন'),()=>{foodChecked.checked=false;invalidate();status.textContent=syncFoods()?'':message('sources');}),
  field(t('I checked this exact portion, preparation, age, allergens, cross-contact and choking risk for this group.','এই দলের জন্য সঠিক পরিমাণ, প্রস্তুতি, বয়স, অ্যালার্জি, পারস্পরিক সংস্পর্শ ও গলায় আটকে যাওয়ার ঝুঁকি যাচাই করেছি।'),foodChecked),
  button(t('Add food to menu','মেনুতে খাবার যোগ করুন'),action(()=>{
   if(rows.length>=NUMBERS.rows)fail('capacity');
   const g=groups.find(x=>x.id===choice.value),s=catalog().find(x=>x.entryId===recipe.value),grams=weight.valueAsNumber;
   if(!g||!s||!Number.isFinite(grams)||grams<.001||grams>NUMBERS.portions)fail('row');
   if(!foodChecked.checked||!TEXTURES[g.band].includes(texture.value)||(s.minAgeMonths??6)>BANDS[g.band][0])fail('food-review');
   const item={day:Number(daySelect.value),slot:slot.value,cohortId:g.id,entryId:s.entryId,grams,texture:texture.value,reviewed:true,
    recipeSignature:childRecipeReviewSignature(s.recipe),label:s.label};
   if(rows.some(x=>x.day===item.day&&x.slot===item.slot&&x.cohortId===item.cohortId&&x.entryId===item.entryId))fail('duplicate');
   rows.push(item);weight.value='';foodChecked.checked=false;syncRows();invalidate();status.textContent='';
  })),rowList);
 function sameCurrentScenario(scenario){
  if(!host.isConnected||activeScenario!==scenario||!confirmed.checked)return false;
  const exact=groupScenarios.get(scenario),current=getFoodState(),next=catalog();
  if(!same(current,exact.foodState)||!same(getRecipeProfiles()??[],exact.profiles)||!same(rows,exact.rows)||!same(groups,exact.cohorts)||start.value!==scenario.startDate)
   return false;
  return rows.every(r=>next.some(s=>s.entryId===r.entryId&&r.recipeSignature===childRecipeReviewSignature(s.recipe)));
 }
 function drawPreviews(result,step){
  const preview=n('section');
  preview.setAttribute('data-child-group-operational-preview',step);
  function calendar(){
   preview.append(n('h4',t('Planned child meals by date','তারিখ অনুযায়ী পরিকল্পিত শিশুদের খাবার')));
   for(const date of result.dates)preview.append(n('h5',date),table([
    t('Meal','বেলা'),t('Group','দল'),t('Food','খাবার'),t('Reviewed texture','যাচাই করা গঠন'),t('Age-stage texture reference','বয়সের ধাপের খাবারের গঠন'),t('Children','শিশু'),
    t('Planned g/child','পরিকল্পিত গ্রাম/শিশু'),t('Planned g/group','পরিকল্পিত গ্রাম/দল'),t('Estimated kcal/child','আনুমানিক kcal/শিশু')],
    result.rows.filter(r=>r.date===date).map(r=>{
     const g=groups.find(x=>x.id===r.groupId), age=BANDS[g.band][0];
     const guidance=childFeedingGuidance({completedMonths:age}).guidance.find(x=>x.ref==='BD-NDG-2025-T5');
     const ref=guidance?guidance.text[bn?'bn':'en']+t(' (BD NDG, Table 5)',' (বাংলাদেশি নির্দেশিকা, সারণি ৫)'):
      t('6–23 month reference does not apply. Match the child’s skills; no gram target assumed.','৬–২৩ মাসের রেফারেন্স প্রযোজ্য নয়। খাওয়ার দক্ষতা অনুযায়ী গঠন বাছুন; গ্রাম ধরে নেওয়া হয়নি।');
     return [l(r.slot),r.group,r.label,l(r.texture),ref,fmt(r.count),fmt(r.perChildG),fmt(r.groupG),fmt(r.perChildKcal)];
    })));
  }
  function production(){
   const {production}=childGroupOperationalPreviews(result);
   preview.append(n('h4',t('Planned production by dish','পদভিত্তিক পরিকল্পিত রান্না')),
    n('p',t('The same batch engine calculates these amounts. Planned quantities are not measured cooking or actual service.','একই ব্যাচ ইঞ্জিনে পরিমাণ হিসাব হয়েছে। পরিকল্পিত পরিমাণ রান্নার মাপ বা বাস্তব পরিবেশনের রেকর্ড নয়।')),
    table([t('Date','তারিখ'),t('Meal','বেলা'),t('Dish','পদ'),t('Planned final kg','পরিকল্পিত রান্না-করা কেজি'),t('Recipe batches (equivalent)','রেসিপি ব্যাচের সমতুল্য')],
     production.map(x=>[x.date,l(x.slot),x.recipe,fmt(x.plannedProductionG===null?null:x.plannedProductionG/1000),fmt(x.productionScale)])));
   if(step==='cooking')for(const p of production){
    preview.append(n('h5',[p.date,l(p.slot),p.recipe].join(' · ')),table(
     [t('Food','খাদ্য'),t('Edible kg','ভোজ্য কেজি'),t('Purchase kg','কেনার কেজি')],
     p.food.map(x=>[x.name,fmt(x.edible_g/1000),fmt(x.purchase_g==null?null:x.purchase_g/1000)])));
   }
  }
  function procurement(){
   const first=result.dates[0],last=result.dates.at(-1);
   const dates=input('date',first),end=input('date',last),budget=numeric(1e12,'any'),priceTable=n('div'),out=n('div');
   out.dataset.childGroupBudgetResult='';budget.min='0';dates.min=end.min=first;dates.max=end.max=last;
   const unitPrices=new Map();
   const fields=new Map();
   budget.addEventListener('input',()=>out.replaceChildren());
   const sync=()=>{
    try{
     for(const [code,input] of fields)unitPrices.set(code,input.value);
     const {procurement:r}=childGroupOperationalPreviews(result,{start:dates.value,end:end.value});
     fields.clear();
     priceTable.replaceChildren(table([t('Food','খাদ্য'),t('Food ID','খাদ্যের আইডি'),t('Edible kg','ভোজ্য কেজি'),t('Purchase kg','কেনার কেজি'),t('Optional BDT/kg','ঐচ্ছিক টাকা/কেজি')],
      r.rows.map(x=>{
       const price=numeric(1e12,'any');price.min='0';price.value=unitPrices.get(x.code)??'';
       price.setAttribute('aria-label',x.name+' · '+t('BDT/kg','টাকা/কেজি'));price.addEventListener('input',()=>out.replaceChildren());fields.set(x.code,price);
       return [x.name,x.code,fmt(x.edibleKg),fmt(x.grossKg),price];
      })));
     out.replaceChildren();
    }catch(error){out.replaceChildren(n('p',error.message));}
   };
   const calculate=button(t('Calculate cost and budget','খরচ ও বাজেট হিসাব করুন'),action(()=>{
    const prices=Object.fromEntries([...fields].map(([code,el])=>[code,{price:el.value===''?null:el.valueAsNumber}]));
    const key=dates.value+' – '+end.value,budgets=budget.value===''?{}:{[key]:budget.valueAsNumber};
    const {procurement:r}=childGroupOperationalPreviews(result,{start:dates.value,end:end.value,prices,budgets,budgetScope:'period'});
    const comparison=r.comparisons[0];
    out.replaceChildren(n('p',t('Known cost subtotal (BDT): ','জানা খরচের উপমোট (টাকা): ')+fmt(r.gross.knownSubtotal)),
      n('p',t('Full planned cost (BDT): ','সম্পূর্ণ পরিকল্পিত খরচ (টাকা): ')+fmt(r.gross.total)),
      n('p',t('Budget balance (BDT): ','বাজেটের অবশিষ্ট (টাকা): ')+fmt(comparison?.balance??null)),
      n('p',t('Missing prices: ','দাম লেখা নেই: ')+fmt(r.rows.filter(x=>x.price===null).length)),
      table([t('Food','খাদ্য'),t('Known cost (BDT)','জানা খরচ (টাকা)'),t('Complete cost (BDT)','সম্পূর্ণ খরচ (টাকা)')],
       r.rows.map(x=>[x.name,fmt(x.knownGrossCost),fmt(x.grossCost)])));
   }));
   calculate.dataset.childGroupPrimary='';
   dates.addEventListener('change',sync);end.addEventListener('change',sync);
   preview.append(n('h4',t('Calendar procurement and budget','ক্যালেন্ডারভিত্তিক ক্রয় ও বাজেট')),
    n('p',t('Unknown purchase weights and prices stay unknown. Only entered meals are included. No stock or payments change.','অজানা ক্রয়-ওজন ও মূল্য অজানাই থাকবে। শুধু লেখা বেলা অন্তর্ভুক্ত। মজুত বা অর্থ পরিশোধে পরিবর্তন হয় না।')),
    add(grid(),field(t('Procurement start','ক্রয়ের শুরুর তারিখ'),dates),field(t('Procurement end','ক্রয়ের শেষ তারিখ'),end),field(t('Optional period budget (BDT)','নির্বাচিত সময়ের ঐচ্ছিক বাজেট (টাকা)'),budget)),
    priceTable,calculate,out);
   sync();
  }
  if(step==='batch'){calendar();production();}
  if(step==='cooking')production();
  if(step==='procurement')procurement();
  return preview;
 }
 function checkedReview(result){
  if(typeof authorizeOperations!=='function')return n('p',t('A current independent programme review is required before actual stock or kitchen entries can be opened for this plan.','এই পরিকল্পনার বাস্তব মজুত বা রান্নার নথি খোলার আগে হালনাগাদ স্বাধীন কর্মসূচি পর্যালোচনা প্রয়োজন।'));
  return button(t('Review and open shared child operations','পর্যালোচনা করে যৌথ শিশু কার্যক্রম খুলুন'),action(async()=>{
   if(!sameCurrentScenario(result))fail('changed-approved-group');
   const approved=await authorizeExactChildGroupOperations(result,authorizeOperations);
   if(!sameCurrentScenario(result))fail('changed-approved-group');
   if(!d.defaultView.confirm(t('Save this independently reviewed programme to shared Operations? No stock will be posted.','স্বাধীনভাবে পর্যালোচিত কর্মসূচি যৌথ কার্যক্রমে সেভ করবেন? মজুত লেনদেন হবে না।')))return;
   const {transferReviewedInstitutionalOperations}=await import('./child-unified-operations-ui.js');
   const {mountChildProgrammeOperationsPortal}=await import('./calendar-operations-ui.js');
   const verifyCurrent=async()=>sameCurrentScenario(result)&&await approved.verifyCurrent()===true&&sameCurrentScenario(result);
   const saved=await transferReviewedInstitutionalOperations(approved.input,{confirmed:true,verifyCurrent,open:false});
   refreshSaved();savedSelector.value=saved.book.programmeId;
   if(!sameCurrentScenario(result))return;
   activePortal=mountChildProgrammeOperationsPortal(portal,{programmeId:saved.book.programmeId,reviewAttachment:saved.attachment});
   portalFromDraft=true;status.textContent=t('Approved child programme opened here. No stock posted.','পর্যালোচিত শিশু কর্মসূচি এখানেই খোলা হয়েছে। কোনো মজুত লেনদেন হয়নি।');
  }));
 }
 const previewSteps=['batch','cooking','procurement'];
 const stepLabels={batch:[t('Batch & Serving','ব্যাচ ও পরিবেশন'),'cooking'],cooking:[t('Cooking & Serving','রান্না ও পরিবেশন'),'procurement'],procurement:[t('Calendar procurement & budget','ক্যালেন্ডারভিত্তিক ক্রয় ও বাজেট'),null]};
 function renderStepResult(){
  report.replaceChildren();
  if(!previewSteps.includes(currentStep))return;
  const [title,next]=stepLabels[currentStep];
  report.append(heading(title));
  if(!activeScenario||!sameCurrentScenario(activeScenario)){
   report.append(n('p',t('Add meals and calculate the group plan first; modified plans must be recalculated.','আগে খাবার যোগ করে দলের পরিকল্পনা হিসাব করুন; পরিকল্পনা বদলালে আবার হিসাব করুন।')),
    button(t('Open group menu','দলের মেনু খুলুন'),()=>go('menu')));
   return;
  }
  const result=activeScenario;
  report.append(n('p',t('Group meal plan · preview only','দলের খাবারের পরিকল্পনা · শুধু প্রিভিউ')),
    n('p',t('Only the meals and amounts entered are included. This is planned food, not intake, a complete diet, or clinical clearance.','শুধু লেখা বেলা ও পরিমাণ ধরা হয়েছে। এটি পরিকল্পিত খাবার, খাওয়ার মাপ, পূর্ণ খাদ্যতালিকা বা ক্লিনিক্যাল ছাড়পত্র নয়।')),
    drawPreviews(result,currentStep));
  if(currentStep==='cooking')report.append(checkedReview(result));
  if(next){const nextBtn=button(t('Next: ','পরের ধাপ: ')+stepLabels[next][0],()=>go(next));nextBtn.dataset.childGroupGo=next;nextBtn.dataset.childGroupLegacyStepAction='';report.append(nextBtn);}
 }
 function syncMobileControls(){
  if(!guided||!currentStep)return;
  const labels=Object.fromEntries(CHILD_GROUP_MOBILE_STEPS.map(([id,en,b])=>[id,t(en,b)]));
  const back={menu:'recipes',batch:'menu',cooking:'batch',procurement:'cooking'}[currentStep];
  const forward={groups:'recipes',menu:'batch',batch:'cooking',cooking:'procurement'}[currentStep];
  const navigate=dst=>{if(dst==='recipes')onStep(dst);else go(dst);};
  mobileControls.replaceChildren();
  if(back){
   const b=button(t('Back: ','আগের ধাপ: ')+labels[back],()=>navigate(back));
   b.dataset.childGroupMobileBack=back;mobileControls.append(b);
  }
  if(forward){
   const b=button(currentStep==='menu'?t('Calculate & continue','হিসাব করে এগিয়ে যান'):t('Next: ','পরের ধাপ: ')+labels[forward],()=>{
    if(currentStep==='menu'){
     calc.click();
     if(currentStep==='menu'){status.tabIndex=-1;status.focus();}
    }else navigate(forward);
   });
   b.dataset.childGroupPrimary='';b.dataset.childGroupMobileNext=forward;
   b.disabled=currentStep==='groups'?!groups.length:previewSteps.includes(currentStep)&&(!activeScenario||!sameCurrentScenario(activeScenario));
   mobileControls.append(b);
  }
 }
 function showStep(step){
  if(disposed||!['groups','menu',...previewSteps].includes(step))return false;
  if(step==='menu')syncFoods();
  if(step==='cooking')refreshSaved();
  if(step===currentStep){if(previewSteps.includes(step)&&activeScenario&&!sameCurrentScenario(activeScenario)){renderStepResult();syncMobileControls();}return true;}
  currentStep=step;
  panel.dataset.childGroupStep=step;
  groupsBox.hidden=step!=='groups';menu.hidden=step!=='menu';
  archive.hidden=step!=='cooking';report.hidden=!previewSteps.includes(step);
  if(step==='menu')foodChecked.checked=false;
  renderStepResult();
  if(guided){mobileProgress.replaceChildren(createChildGroupMobileProgress(d,step,{language}));syncMobileControls();}
  return true;
 }
 function go(step){
  if(showStep(step)){
   onStep?.(step);
   const mobile=d.defaultView.matchMedia('(max-width: 800px)').matches;
   if(mobile&&guided)mobileProgress.querySelector('.child-group-mobile-step-name')?.focus();
   else report.querySelector('h3')?.focus();
  }
 }
 const calc=button(t('Calculate group meal plan','দলের খাবারের পরিকল্পনা হিসাব করুন'),action(()=>{
  const foodState=getFoodState();
  const result=createChildGroupMenuPreview(foodState,getRecipeProfiles()??[],{start:start.value,cohorts:groups,rows,sources:catalog(),confirmed:confirmed.checked,programmeId:draftId});
  result.startDate=start.value;
  activeScenario=result;
  go('batch');
  status.textContent=t('Preview calculated. Nothing was saved.','প্রিভিউ হিসাব হয়েছে। কিছু সেভ হয়নি।');
 }));
 calc.dataset.childGroupPrimary='';calc.dataset.childGroupLegacyStepAction='';
 menu.append(field(t('I checked distinct counts and the groups remain in the selected age bands and preventive screening scope on these dates.','একই শিশুকে একাধিকবার গোনা হয়নি এবং এসব তারিখে দলের বয়সের ধাপ ও প্রতিরোধমূলক স্ক্রিনিংয়ের পরিধি মিলেছে, তা যাচাই করেছি।'),confirmed),calc);
 panel.append(mobileProgress,heading(t('Child group meal planner','শিশুদের দলভিত্তিক খাবার পরিকল্পনা')),
  n('p',t('Anonymous planning for groups aged 6–59 completed months. Previewing does not save a plan or post stock. Not for therapeutic diets or children needing individual clinical assessment.','৬–৫৯ পূর্ণ মাসের শিশুদের জন্য নাম ছাড়া দলভিত্তিক পরিকল্পনা। প্রিভিউ করলে পরিকল্পনা সেভ বা মজুত পোস্ট হয় না। চিকিৎসামূলক খাবার বা ব্যক্তিগত মূল্যায়ন দরকার এমন শিশুর জন্য নয়।')),
  groupsBox,menu,status,report,archive,mobileControls);
 host.replaceChildren(panel);
 syncGroups();
 showStep(initialStep);
 return {showStep,refreshRecipes:syncFoods,
  hasDraft:()=>!!(groups.length||rows.length||band.value||weight.value||count.value||activeScenario),
  dispose(){if(disposed)return;disposed=true;activePortal?.close();activePortal=null;portalFromDraft=false;host.replaceChildren();}
 };

}
