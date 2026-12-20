// Anonymous, planning-only workspace. All portion and nutrient math is delegated
// to the existing Child Nutrition programme adapter and canonical recipe engine.
import {childRecipeReviewSignature,previewChildProgramme} from './child-programme-adapter.js';
import {childToday,parseChildDate} from './child-age-core.js';
import {bnOf,nameOf} from './core.js';

const BANDS=Object.freeze({'6-8':[6,8],'9-11':[9,11],'12-23':[12,23],'24-35':[24,35],'36-59':[36,59]});
const SLOTS=['breakfast','lunch','snack','dinner'];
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
const NAME={'breakfast':['Breakfast','সকাল'],'lunch':['Lunch','দুপুর'],'snack':['Snack','নাশতা'],'dinner':['Dinner','রাত'],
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
 const {start,cohorts,rows,sources,confirmed}=options;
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
 const p={id:'child_local_group_menu',schema:1,kind:'child-programme',name:'Anonymous child group menu',groups:[...groupById.values()],
  dates:[...dateSet].sort(),meals:[...mealByKey.values()],recipes:[...recipes.values()]};
 const result=previewChildProgramme(state,profiles,p);
 return {kind:'child-menu-scenario',plannedOnly:true,dates:result.feedingDays,rows:result.dishes.map(x=>({
  date:x.date,slot:x.slot,group:x.group,groupId:x.groupId,count:x.count,perChildG:x.grams,groupG:x.served_g,
  perChildKcal:x.energy,recipeId:x.recipeId,...rowByKey.get(JSON.stringify([x.date,x.slot,x.recipeId,x.groupId]))
 })).sort((a,b)=>a.date.localeCompare(b.date)||SLOTS.indexOf(a.slot)-SLOTS.indexOf(b.slot))};
}

export function mountChildGroupMenu(host,{language='bn',getFoodState=()=>null,getRecipeLibrary=()=>[],getRecipeProfiles=()=>[]}={}){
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
  capacity:t('Split this plan into smaller sets.','আরও ছোট ভাগে এই পরিকল্পনা করুন।')
 })[k];
 function action(f){return ()=>{try{f();}catch(error){status.textContent=message(error?.groupMenuCode??error?.message)??(t('The exact recipe or its cooked weight could not be calculated. Check the selected source.','সঠিক রেসিপি বা রান্না-করা ওজনের হিসাব হয়নি। বাছা উৎস যাচাই করুন।')+' '+(bn?'':error.message));}};}
 let nextCohort=1;
 const groups=[],rows=[];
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
  if(resetGroupReview)confirmed.checked=false;
  if(report.firstChild)report.replaceChildren(n('p',t('Plan changed. Calculate again.','পরিকল্পনা বদলেছে। আবার হিসাব করুন।')));
 }
 function syncGroups(){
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
  })),cohortList);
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
 const calc=button(t('Calculate group meal plan','দলের খাবারের পরিকল্পনা হিসাব করুন'),action(()=>{
  report.replaceChildren();
  const foodState=getFoodState(),sourceRows=childGroupMenuSources(foodState,getRecipeLibrary(),language);
  const result=createChildGroupMenuPreview(foodState,getRecipeProfiles()??[],{start:start.value,cohorts:groups,rows,sources:sourceRows,confirmed:confirmed.checked});
  const h=heading(t('Group meal plan · preview only','দলের খাবারের পরিকল্পনা · শুধু প্রিভিউ'));
  report.append(h,n('p',t('Only the meals and amounts entered are included. This is planned food, not intake, a complete diet, or clinical clearance. No source, stock or person’s record changed.','শুধু লেখা বেলা ও পরিমাণ ধরা হয়েছে। এটি পরিকল্পিত খাবার, খাওয়ার মাপ, পূর্ণ খাদ্যতালিকা বা ক্লিনিক্যাল ছাড়পত্র নয়। কোনো উৎস, মজুত বা ব্যক্তির রেকর্ড বদলায়নি।')));
  for(const date of result.dates){
   report.append(n('h4',date),table([t('Meal','বেলা'),t('Group','দল'),t('Food','খাবার'),t('Texture','গঠন'),t('Children','শিশু'),
    t('Planned g/child','পরিকল্পিত গ্রাম/শিশু'),t('Planned g/group','পরিকল্পিত গ্রাম/দল'),t('Estimated kcal/child','আনুমানিক kcal/শিশু')],
    result.rows.filter(r=>r.date===date).map(r=>[l(r.slot),r.group,r.label,l(r.texture),fmt(r.count),fmt(r.perChildG),fmt(r.groupG),fmt(r.perChildKcal)])));
  }
  status.textContent=t('Preview calculated. Nothing was saved.','প্রিভিউ হিসাব হয়েছে। কিছু সেভ হয়নি।');h.focus();
 }));
 panel.append(heading(t('Child group meal planner','শিশুদের দলভিত্তিক খাবার পরিকল্পনা')),
  n('p',t('Anonymous planning for groups aged 6–59 completed months. Nothing is stored or sent to institutional operations. Not for therapeutic diets or children needing individual clinical assessment.','৬–৫৯ পূর্ণ মাসের শিশুদের জন্য নাম ছাড়া দলভিত্তিক পরিকল্পনা। কিছু সেভ হয় না বা প্রাতিষ্ঠানিক কার্যক্রমে যায় না। চিকিৎসামূলক খাবার বা ব্যক্তিগত মূল্যায়ন দরকার এমন শিশুর জন্য নয়।')),
  groupsBox,menu,field(t('I checked distinct counts and the groups remain in the selected age bands and preventive screening scope on these dates.','একই শিশুকে একাধিকবার গোনা হয়নি এবং এসব তারিখে দলের বয়সের ধাপ ও প্রতিরোধমূলক স্ক্রিনিংয়ের পরিধি মিলেছে, তা যাচাই করেছি।'),confirmed),calc,status,report);
 host.replaceChildren(panel);
}
