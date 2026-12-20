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
const sourceId=k=>typeof k==='string'&&/^(food|recipe):[A-Za-z0-9_-]{1,75}$/.test(k);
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
export function childGroupMenuSources(state,saved=[],language='en'){
 const unique=new Map();
 for(const f of state?.foods??[]){
  if(!Object.hasOwn(EXAMPLES,f.code)||!EXAMPLES[f.code].test(nameOf(f)))continue;
  // The 100 g is a calculation basis, not a suggested or measured portion.
  const canonical={name:nameOf(f),ingredients:[{code:f.code,grams:100,basis:'edible',mode:'as_is'}],
   yieldMode:'factor',yieldFactor:1,yieldSource:'Prepared edible weight as listed; planning basis only. No further cooking or water change.'};
  unique.set('food:'+f.code,{entryId:'food:'+f.code,recipeId:'food_'+f.code,label:language==='bn'&&bnOf(f)||nameOf(f),recipe:canonical});
 }
 for(const x of saved??[]){
  if(!id(x?.id)||typeof x.recipe?.name!=='string'||!x.recipe.name.trim()||x.recipe.name.length>150||!Array.isArray(x.recipe.ingredients)||!x.recipe.ingredients.length)continue;
  const prefix=language==='bn'?'সেভ করা রেসিপি: ':'Saved recipe: ';
  unique.set('recipe:'+x.id,{entryId:'recipe:'+x.id,recipeId:'saved_'+x.id,label:prefix+x.recipe.name,recipe:structuredClone(x.recipe)});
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
  if(x.reviewed!==true||!TEXTURES[rawGroup.band].includes(x.texture))fail('food-review');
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
export function childGroupOperationalPreviews(scenario,{start,end=start}={}){
 const exact=groupScenarios.get(scenario);
 if(!exact)fail('sources');
 const source=exact.preview;
 const first=start??source.feedingDays[0],last=end??source.feedingDays.at(-1);
 const procurement=calendarProcurement(source,{start:first,end:last});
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

export function mountChildGroupMenu(host,{language='bn',getFoodState=()=>null,getRecipeLibrary=()=>[],getRecipeProfiles=()=>[],authorizeOperations=null}={}){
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
 const status=n('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const panel=n('section'),report=n('div'),cohortList=n('div'),rowList=n('div');panel.className='cn-box';panel.setAttribute('data-child-group-menu','');
 const grid=()=>{const e=n('div');e.className='cn-fields';return e;};
 const box=(title)=>add(n('fieldset'),n('legend',title));
 const table=(heads,rows)=>{
  const row=n('tr');for(const h of heads){const th=n('th',h);th.scope='col';row.append(th);}
  const body=n('tbody');
  for(const xs of rows){const tr=n('tr');for(const x of xs)tr.append(x?.nodeType?add(n('td'),x):n('td',String(x??'—')));body.append(tr);}
  const wrap=n('div');wrap.className='cn-scroll';wrap.style.overflowX='auto';return add(wrap,add(n('table'),add(n('thead'),row),body));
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
 let nextCohort=1,activeScenario=null,draftId='child_'+crypto.randomUUID(),activePortal=null,portalFromDraft=false;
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
 const catalog=()=>childGroupMenuSources(getFoodState(),getRecipeLibrary(),language);
 function syncFoods(){
  const old=recipe.value;
  options(recipe,[['',t('Choose listed food or saved recipe','তালিকার খাবার বা সেভ করা রেসিপি বাছুন')],...catalog().map(s=>[s.entryId,s.label])],old);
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
  if(!groups.length){cohortList.replaceChildren(n('p',t('No groups added.','কোনো দল যোগ হয়নি।')));return;}
  cohortList.replaceChildren(table([t('Group','দল'),t('Children','শিশু'),t('Feeding status','খাওয়ানোর অবস্থা'),t('Action','কাজ')],groups.map(g=>[g.label,fmt(g.count),l(g.breastfeeding),
   button(t('Remove group','দল সরান'),()=>{groups.splice(groups.indexOf(g),1);for(let i=rows.length-1;i>=0;i--)if(rows[i].cohortId===g.id)rows.splice(i,1);syncGroups();syncRows();invalidate(true);foodChecked.checked=false;})])));
 }
 function syncRows(){
  if(!rows.length){rowList.replaceChildren(n('p',t('No menu items added.','খাবার যোগ হয়নি।')));return;}
  rowList.replaceChildren(table([t('Day','দিন'),t('Meal','বেলা'),t('Group','দল'),t('Food','খাবার'),t('g/child','গ্রাম/শিশু'),t('Action','কাজ')],
  rows.map(x=>[fmt(x.day),l(x.slot),groups.find(g=>g.id===x.cohortId)?.label,x.label,fmt(x.grams),
   button(t('Remove item','খাবার সরান'),()=>{rows.splice(rows.indexOf(x),1);syncRows();invalidate();})])));
 }
 choice.addEventListener('change',()=>{syncTexture();foodChecked.checked=false;});
 for(const f of [recipe,texture,daySelect,slot,weight])f.addEventListener('input',()=>{foodChecked.checked=false;});
 syncFoods();syncGroups();syncRows();start.addEventListener('change',()=>{invalidate(true);foodChecked.checked=false;});confirmed.addEventListener('change',()=>invalidate());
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
   count.value='';syncGroups();invalidate(true);status.textContent='';choice.value='group_'+seq;syncTexture();foodChecked.checked=false;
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
   if(!foodChecked.checked||!TEXTURES[g.band].includes(texture.value))fail('food-review');
   const item={day:Number(daySelect.value),slot:slot.value,cohortId:g.id,entryId:s.entryId,grams,texture:texture.value,reviewed:true,
    recipeSignature:childRecipeReviewSignature(s.recipe),label:s.label};
   if(rows.some(x=>x.day===item.day&&x.slot===item.slot&&x.cohortId===item.cohortId&&x.entryId===item.entryId))fail('duplicate');
   rows.push(item);weight.value='';foodChecked.checked=false;syncRows();invalidate();status.textContent='';
  })),rowList);
 function sameCurrentScenario(scenario){
  if(!host.isConnected||activeScenario!==scenario||!confirmed.checked)return false;
  const exact=groupScenarios.get(scenario),current=getFoodState(),next=childGroupMenuSources(current,getRecipeLibrary(),language);
  if(!same(current,exact.foodState)||!same(getRecipeProfiles()??[],exact.profiles)||!same(rows,exact.rows)||!same(groups,exact.cohorts)||start.value!==scenario.startDate)
   return false;
  return rows.every(r=>next.some(s=>s.entryId===r.entryId&&r.recipeSignature===childRecipeReviewSignature(s.recipe)));
 }
 function drawPreviews(result){
  const preview=n('section'),out=n('div');
  preview.setAttribute('data-child-group-operational-preview','');
  function calendar(){
   out.replaceChildren(n('h4',t('Planned child meals by date','তারিখ অনুযায়ী পরিকল্পিত শিশুদের খাবার')));
   for(const date of result.dates)out.append(n('h5',date),table([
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
   out.replaceChildren(n('h4',t('Planned production by dish','পদভিত্তিক পরিকল্পিত রান্না')),
    n('p',t('This projection uses the same batch engine as Operations. No measured output, attendance, or shortage redistribution is recorded.','কার্যক্রমের একই ব্যাচ হিসাব ব্যবহার করা হয়েছে। রান্নার বাস্তব ওজন, উপস্থিতি বা কম খাবার পুনর্বণ্টন লেখা হয়নি।')),
    table([t('Date','তারিখ'),t('Meal','বেলা'),t('Dish','পদ'),t('Planned final kg','পরিকল্পিত রান্না-করা কেজি'),t('Recipe batches (equivalent)','রেসিপি ব্যাচের সমতুল্য')],
     production.map(x=>[x.date,l(x.slot),x.recipe,fmt(x.plannedProductionG===null?null:x.plannedProductionG/1000),fmt(x.productionScale)])));
  }
  function procurement(){
   const {procurement}=childGroupOperationalPreviews(result);
   out.replaceChildren(n('h4',t('Planned procurement · all entered dates','পরিকল্পিত কেনাকাটা · লেখা সব তারিখ')),
    n('p',t('One consolidated list from the same procurement engine. Unknown purchase weights stay unknown. No prices, deduction, or stock changes are assumed.','একই ক্রয় হিসাব থেকে একত্রিত তালিকা। কেনার অজানা ওজন অজানাই থাকবে। দাম, মজুত থেকে বাদ বা মজুত পরিবর্তন ধরে নেওয়া হয়নি।')),
    table([t('Food','খাদ্য'),t('Food ID','খাদ্যের আইডি'),t('Edible kg','ভোজ্য কেজি'),t('Purchase kg','কেনার কেজি')],
     procurement.rows.map(x=>[x.name,x.code,fmt(x.edibleKg),fmt(x.grossKg)])));
  }
  preview.append(button(t('Calendar','ক্যালেন্ডার'),calendar),button(t('Production','রান্নার হিসাব'),production),button(t('Procurement','কেনাকাটা'),procurement),out);
  calendar();return preview;
 }
 const calc=button(t('Calculate group meal plan','দলের খাবারের পরিকল্পনা হিসাব করুন'),action(()=>{
  report.replaceChildren();
  const foodState=getFoodState(),sourceRows=childGroupMenuSources(foodState,getRecipeLibrary(),language);
  const result=createChildGroupMenuPreview(foodState,getRecipeProfiles()??[],{start:start.value,cohorts:groups,rows,sources:sourceRows,confirmed:confirmed.checked,programmeId:draftId});
  result.startDate=start.value;
  activeScenario=result;
  const h=heading(t('Group meal plan · preview only','দলের খাবারের পরিকল্পনা · শুধু প্রিভিউ'));
  report.append(h,n('p',t('Only the meals and amounts entered are included. This is planned food, not intake, a complete diet, or clinical clearance. No source, stock or person’s record changed.','শুধু লেখা বেলা ও পরিমাণ ধরা হয়েছে। এটি পরিকল্পিত খাবার, খাওয়ার মাপ, পূর্ণ খাদ্যতালিকা বা ক্লিনিক্যাল ছাড়পত্র নয়। কোনো উৎস, মজুত বা ব্যক্তির রেকর্ড বদলায়নি।')),drawPreviews(result));
  if(typeof authorizeOperations!=='function')report.append(n('p',t('A current independent programme review is not connected. You can use these Calendar, Production and Procurement previews; actual stock and kitchen entries cannot be opened for this new plan.','হালনাগাদ স্বাধীন কর্মসূচি পর্যালোচনা সংযুক্ত নেই। ক্যালেন্ডার, রান্না ও কেনাকাটার প্রিভিউ ব্যবহার করতে পারবেন, তবে এই নতুন পরিকল্পনার বাস্তব মজুত ও রান্নার তথ্য লেখা যাবে না।')));
  else report.append(button(t('Review and open shared child operations','পর্যালোচনা করে যৌথ শিশু কার্যক্রম খুলুন'),action(async()=>{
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
  })));
  status.textContent=t('Preview calculated. Nothing was saved.','প্রিভিউ হিসাব হয়েছে। কিছু সেভ হয়নি।');h.focus();
 }));
 panel.append(heading(t('Child group meal planner','শিশুদের দলভিত্তিক খাবার পরিকল্পনা')),
  n('p',t('Anonymous planning for groups aged 6–59 completed months. Previewing does not save a plan or post stock. Not for therapeutic diets or children needing individual clinical assessment.','৬–৫৯ পূর্ণ মাসের শিশুদের জন্য নাম ছাড়া দলভিত্তিক পরিকল্পনা। প্রিভিউ করলে পরিকল্পনা সেভ বা মজুত পোস্ট হয় না। চিকিৎসামূলক খাবার বা ব্যক্তিগত মূল্যায়ন দরকার এমন শিশুর জন্য নয়।')),
  groupsBox,menu,field(t('I checked distinct counts and the groups remain in the selected age bands and preventive screening scope on these dates.','একই শিশুকে একাধিকবার গোনা হয়নি এবং এসব তারিখে দলের বয়সের ধাপ ও প্রতিরোধমূলক স্ক্রিনিংয়ের পরিধি মিলেছে, তা যাচাই করেছি।'),confirmed),calc,status,report,archive);
 host.replaceChildren(panel);
}
