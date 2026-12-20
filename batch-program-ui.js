import {getFoodState} from './app.js';
import {fixedPopulationForRecipe} from './guideline-ui.js';
import {getUnifiedProgramme} from './unified-menu-ui.js';
import {calendarFromPopulation,validateSchedule} from './programme-requirements-core.js';
import {dayRange} from './unified-menu-core.js';
import {csvText} from './core.js';
import {batchProgrammePlan} from './batch-program-core.js';
import {renderBatchProgramEditor,renderBatchProgramReport,filterBatchProgramPicker} from './batch-program-view.js';

const KEY='nutriplan-batch-program-v1', LIMIT=366;
const lang=()=>document.documentElement.lang==='bn'?'bn':'en';
const t=(bn,en)=>lang()==='bn'?bn:en;
const $=id=>document.getElementById(id);
const uid=()=>crypto.randomUUID();
const signature=obj=>JSON.stringify(obj,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const dateShift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const safeCell=v=>typeof v==='string'&&/^[\s]*[=+@-]/.test(v)?"'"+v:v;

let servingAccess=null;
export function getBatchServingMenu(){return servingAccess?.list()??{days:[],slots:[]};}
export function calculateBatchServingMeal(date,meal){if(!servingAccess)throw Error('Batch not ready.');return servingAccess.calculate(date,meal);}

export function initBatchProgram({getRecipeLibrary,getProfiles}){
 const root=$('batchProgram'), editor=$('batchProgramEditor'), reportEl=$('batchProgramReport'), status=$('batchProgramStatus'), csv=$('batchProgramCSV');
 let fixed=null,blocks=[],result=null,shoppingPage=0,nutritionDate='',external=false,reason='',menuSchedule=null;
 let draft=null, hydrated=false;
 const openBlocks=new Set(),openPickers=new Set(),pickerQueries=new Map();
 try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x?.v===1&&Array.isArray(x.blocks)&&x.blocks.length<=LIMIT)draft=x;}catch{/* malformed older/local data is not used */}
 const showStatus=(s='',err=false)=>{status.textContent=s;status.className=err?'error':'muted';};
 const selected=()=>!$('recipe').hidden&&!$('recipeBatchPlanner').hidden;
 const blankDish=()=>({id:uid(),recipeId:'',share:100,buffer:0});
 const blankMeal=meal=>({id:uid(),meal,dishes:[]});
 const blankBlock=(d,slots)=>({id:uid(),start:d,end:'',meals:slots.map(s=>blankMeal(s.id))});
 const settings=()=>signature(fixed.config.schedule);
 const invalidate=()=>{result=null;shoppingPage=0;nutritionDate='';reportEl.hidden=true;reportEl.replaceChildren();csv.disabled=true; document.dispatchEvent(new Event('nutriplan:batch-menu-invalidated'));};
 const getCalendar=()=>getUnifiedProgramme();
 const recipeChoices=()=>[...getRecipeLibrary().map(r=>({...r,name:r.recipe.name})),...getCalendar().recipes.map(r=>({...r,id:'calendar:'+r.id,name:r.recipe.name}))];
 function render(){
  const ready=!!fixed&&!external;
  $('batchProgramPopulation').textContent=ready
   ? fixed.config.schedule.name+' · '+fixed.config.groups.reduce((a,g)=>a+g.count,0)+' '+t('জন','people')+' · '+fixed.config.schedule.slots.length+' '+t('বেলা/দিন','meals/day')
   : external?t('অন্য ট্যাবে মেনু বদলেছে। এই পেজটি আবার খুলুন।','The menu changed in another tab. Reload this page.')
    : t('জনগোষ্ঠীর দল, তারিখ ও বেলা ঠিক করে হিসাব বা সেভ করুন।','Calculate or save groups, dates and meals in Population Planner first.');
  for(const id of ['batchProgramRefresh','batchProgramCalendar','batchProgramRun'])$(id).disabled=!ready;
  if(!ready){editor.replaceChildren();return;}
  editor.innerHTML=renderBatchProgramEditor({blocks,recipes:recipeChoices(),slots:fixed.config.schedule.slots,language:lang(),hideAdd:blocks.length>=LIMIT,openBlocks,openPickers,pickerQueries});
  if(result)renderReport();
 }
 function renderReport(){
  reportEl.hidden=false;
  reportEl.innerHTML=renderBatchProgramReport(result,{language:lang(),shoppingPage,nutritionDate});
 }
 function save(){
  if(external)throw Error(t('অন্য ট্যাবে মেনু বদলেছে। পেজটি আবার খুলুন।','The menu changed in another tab. Reload.'));
  const next={v:1,schedule:settings(),blocks};
  menuSchedule=next.schedule;
  try{localStorage.setItem(KEY,JSON.stringify(next));draft=structuredClone(next);}
  catch{reason='storage';}
 }
 function importPopulationDates(slots=fixed.config.schedule.slots){
  return validateSchedule(fixed.config.schedule,fixed.config.overrides).days.map(date=>blankBlock(date,slots));
 }
 function ensureFixed(){
  if(external)throw Error(t('পরিকল্পনা অন্য ট্যাবে বদলেছে। পেজটি আবার খুলুন।','The plan changed in another tab. Reload the page.'));
  const previous=fixed;
  fixed=fixedPopulationForRecipe();
  if(!hydrated){
   blocks=draft?structuredClone(draft.blocks):importPopulationDates();
   menuSchedule=draft?.schedule??settings();hydrated=true;
   for(const b of blocks)for(const m of b.meals)m.dishes=m.dishes.filter(d=>d.recipeId);
  }
  if(menuSchedule!==settings()){
   const any=blocks.some(b=>b.meals.some(m=>m.dishes.some(d=>d.recipeId)));
   if(!any){blocks=importPopulationDates();menuSchedule=settings();}
   else reason='schedule';
  }
  if(previous&&signature(previous.config)!==signature(fixed.config))result=null;
 }
 function sync(){
  if(!selected())return;
  try{ensureFixed();}
  catch{fixed=null;invalidate();render();return;}
  render();
  if(reason==='schedule')showStatus(t('জনগোষ্ঠীর বেলা বা তারিখ বদলেছে। পুরোনো মেনু রাখা আছে; মিলিয়ে নিন বা নতুন তারিখ আনুন।','Population dates or meal slots changed. Review the existing menu or load the new dates.'));
  if(!recipeChoices().length)showStatus(t('প্রথমে অন্তত একটি রেসিপি সেভ করুন।','Save at least one recipe to get started.'));
 }
 function replaceBlocks(next){
  if(blocks.some(b=>b.meals.some(m=>m.dishes.some(d=>d.recipeId)))&&!confirm(t('এই পেজের বর্তমান মেনু বদলে দেবেন?','Replace the current menu on this page?')))return;
  blocks=next;openBlocks.clear();openPickers.clear();pickerQueries.clear();reason='';invalidate();save();render();showStatus();
 }
 function importCalendar(){
  const p=getCalendar();
  if(calendarFromPopulation(p,fixed.config,uid).changed||!p.entries.length)throw Error(t('একই জনগোষ্ঠী ও তারিখের ক্যালেন্ডারে আগে রেসিপি বসান।','Add recipes to the Calendar for the same population and dates first.'));
  const next=importPopulationDates(p.slots);
  const byDate=new Map(next.map(b=>[b.start,b]));
  for(const entry of p.entries){
   const m=byDate.get(entry.date)?.meals.find(x=>x.meal===entry.slot);
   if(!m)continue;
   m.dishes=entry.dishes.map(d=>({
    id:uid(),recipeId:'calendar:'+d.recipeId,share:d.mode==='energy'?d.share:100,buffer:d.buffer,
    ...(d.mode==='manual'?{portionGroups:signature(fixed.config.groups),portions:p.groups.map(g=>({mode:'manual',grams:d.portions[g.id]}))}:{})
   }));
  }
  replaceBlocks(next);
 }
 function calendarBlocks(){
  const seen=new Set(),mapped=[];
  for(const b of blocks){
   let dates;
   try{dates=dayRange(b.start,b.end||b.start);}catch{throw Error(t('সঠিক শুরুর ও শেষের তারিখ দিন (সর্বোচ্চ ৩৬৬ দিন)।','Enter a valid start and end date (maximum 366 days).'));}
   for(const date of dates){
    if(seen.has(date))throw Error(t('একই তারিখ দুইবার আছে: ','Duplicate date: ')+date);
    seen.add(date);if(seen.size>LIMIT)throw Error(t('একবারে সর্বোচ্চ ৩৬৬ দিন দিন।','Plan at most 366 days at once.'));
    mapped.push({date,block:b});
   }
  }
  return mapped.sort((a,b)=>a.date.localeCompare(b.date));
 }
 function menu(onlyDate=null,onlyMeal=null){
  ensureFixed();
  const foods=getFoodState(), profiles=getProfiles();
  if(!foods.foods.length||!profiles)throw Error(t('খাবার ও রান্নার তথ্য এখনও লোড হচ্ছে।','Food and cooking data are still loading.'));
  const slots=new Set(fixed.config.schedule.slots.map(s=>s.id));
  const available=new Map(recipeChoices().map(x=>[x.id,x.recipe]));
  const days=[];let selectedCount=0;
  const byBlock=new Map();
  for(const {date,block:b} of calendarBlocks()){
   if(onlyDate&&date!==onlyDate)continue;
   if(!byBlock.has(b.id)){
    const events=[],usedMeals=new Set();
    for(const m of b.meals){
     if(onlyMeal&&m.meal!==onlyMeal)continue;
     if(!slots.has(m.meal)||usedMeals.has(m.meal))throw Error(t('তারিখের মেনুতে ভুল বা একই বেলা দুইবার আছে।','The date has an invalid or duplicate meal.')+' '+date);
     usedMeals.add(m.meal);
     for(const d of m.dishes.filter(d=>d.recipeId)){
      const recipe=available.get(d.recipeId);
      if(!recipe)throw Error(t('বাছাই করা একটি রেসিপি আর পাওয়া যাচ্ছে না।','A selected recipe is no longer available.')+' '+date);
      if(d.portions&&d.portionGroups!==signature(fixed.config.groups))throw Error(t('দল বদলেছে। ক্যালেন্ডারের মেনু আবার নিন বা পদের শক্তির ভাগ নতুন করে দিন।','Groups changed. Reimport the Calendar menu or set this dish’s energy share again.')+' '+date);
      events.push({id:d.id,recipeId:d.recipeId,recipe,options:{meal:m.meal,dishShare:Number(d.share),buffer:Number(d.buffer),portions:d.portions||fixed.config.groups.map(()=>({mode:'energy'}))}});
     }
    }
    byBlock.set(b.id,events);
   }
   const events=byBlock.get(b.id);
   days.push({date,events});selectedCount+=events.length;
   if(selectedCount>2196)throw Error(t('একবারে সর্বোচ্চ ২,১৯৬ পদ হিসাব করুন।','Calculate at most 2,196 dishes at once.'));
  }
  if(!selectedCount)throw Error(t('এই মেনুতে অন্তত একটি পদ বাছুন।','Choose at least one dish for this menu.'));
  return batchProgrammePlan(foods,fixed.guide,fixed.config,profiles,days);
 }
 servingAccess={
  list:()=>{
   ensureFixed();
   const choices=new Map(recipeChoices().map(x=>[x.id,x.name]));
   return {slots:structuredClone(fixed.config.schedule.slots),days:calendarBlocks().map(({date,block})=>({date,meals:Object.fromEntries(fixed.config.schedule.slots.map(({id})=>[id,block.meals.filter(m=>m.meal===id).flatMap(m=>m.dishes.filter(d=>d.recipeId).map(d=>({id:d.id,recipeId:d.recipeId,recipeName:choices.get(d.recipeId)||t('রেসিপি পাওয়া যাচ্ছে না','Recipe unavailable')})))]))}))};
  },
  calculate:(date,meal)=>menu(date,meal)
 };
 function rebalance(m){
  if(m.dishes.some(d=>d.portions||d.shareEdited))return;
  const n=m.dishes.length;if(!n)return;
  const even=Math.floor(100000000/n)/1000000;
  m.dishes.forEach((d,i)=>d.share=i===n-1?Number((100-even*(n-1)).toFixed(6)):even);
 }
 function toggleRecipe(m,target){
  const recipeId=target.value,exists=m.dishes.find(d=>d.recipeId===recipeId);
  if(target.checked&&!exists){
   if(m.dishes.length>=10)throw Error(t('এক বেলায় সর্বোচ্চ ১০টি পদ রাখা যাবে।','Select at most 10 dishes per meal.'));
   const next={...blankDish(),recipeId};
   if(m.dishes.some(d=>d.portions||d.shareEdited)){
    const remain=100-m.dishes.reduce((n,d)=>n+(d.portions?0:Number(d.share)||0),0);
    next.share=m.dishes.some(d=>d.portions)||remain<=0?'':remain;
   }
   m.dishes.push(next);
  }else if(!target.checked&&exists)m.dishes=m.dishes.filter(d=>d!==exists);
  else return;
  rebalance(m);
 }
 function act(field,target){
  const b=blocks.find(x=>x.id===target.dataset.bpBlock);
  const m=b?.meals.find(x=>x.id===target.dataset.bpMeal);
  const d=m?.dishes.find(x=>x.id===target.dataset.bpDish);
  const action=target.dataset.bpAction;
  if(field==='start'&&b)b.start=target.value;
  else if(field==='end'&&b)b.end=target.value;
  else if(field==='meal'&&m)m.meal=target.value;
  else if(field==='recipeId'&&d)d.recipeId=target.value;
  else if(field==='share'&&d){d.share=target.value===''?'':Number(target.value);d.shareEdited=true;delete d.portions;delete d.portionGroups;}
  else if(field==='buffer'&&d)d.buffer=target.value===''?0:Number(target.value);
  else if(action==='add-block'&&blocks.length<LIMIT){
   const last=blocks.map(b=>b.end||b.start).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)).sort().at(-1);
   const next=blankBlock(last?dateShift(last,1):fixed.config.schedule.start,fixed.config.schedule.slots);blocks.push(next);openBlocks.add(next.id);
  }else if(action==='remove-block'&&b){
   blocks=blocks.filter(x=>x!==b);
  }else if(action==='add-meal'&&b){
   const open=fixed.config.schedule.slots.find(s=>!b.meals.some(m=>m.meal===s.id));
   if(!open)return;
   b.meals.push(blankMeal(open.id));
  }else if(action==='remove-meal'&&b&&m)b.meals=b.meals.filter(x=>x!==m);
  else if(action==='toggle-recipe'&&m)toggleRecipe(m,target);
  else if(action==='remove-dish'&&m&&d){m.dishes=m.dishes.filter(x=>x!==d);rebalance(m);
  }else return;
  reason='';invalidate();save();
  if(field!=='buffer')render();
  if(action==='toggle-recipe'){const next=[...editor.querySelectorAll('[data-bp-action=toggle-recipe]')].find(x=>x.value===target.value&&x.dataset.bpMeal===target.dataset.bpMeal);next?.focus({preventScroll:true});}
  if(reason==='storage')showStatus(t('মেনু শুধু এই সেশনে রাখা হয়েছে।','The menu was only kept for this session.'));
 }
 function exportShopping(){
  if(!result)return;
  const dates=result.days.map(d=>d.date);
  const value=(x,missing=false)=>!x?(missing?'Unresolved':0):x.quantity==null?'Unresolved'+(x.knownSubtotal!=null?' (known kg '+x.knownSubtotal/1000+')':''):x.quantity/1000;
  const rows=[['Ingredient','Food ID',...dates.map(d=>d+' kg'),'Whole programme kg'],
    ...result.shopping.map(x=>[x.name,x.code,...dates.map(date=>(result.days.find(d=>d.date===date)?.events.length?value(x.dates[date],true):'No menu')),value(x)])];
  const url=URL.createObjectURL(new Blob(['\ufeff',csvText(rows.map(r=>r.map(safeCell)))],{type:'text/csv;charset=utf-8'})), a=document.createElement('a');
  a.href=url;a.download='nutriplan-daily-shopping.csv';root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 root.addEventListener('change',e=>{
  try{
   const el=e.target;
   if(el.dataset.bpAction==='report-date'&&result){nutritionDate=el.value;renderReport();return;}
   if(fixed&&!external&&(el.dataset.bpField||el.dataset.bpAction==='toggle-recipe'))act(el.dataset.bpField||'',el);
  }catch(err){showStatus(err.message,true);}
 });
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  try{
   if(!fixed||external)return;
   if(b.id==='batchProgramRefresh')return replaceBlocks(importPopulationDates());
   if(b.id==='batchProgramCalendar')return importCalendar();
   if(b.id==='batchProgramRun'){invalidate();result=menu();renderReport();csv.disabled=!result.shopping.length;showStatus();return;}
   if(b.id==='batchProgramCSV')return exportShopping();
   const action=b.dataset.bpAction;
   if((action==='shopping-next'||action==='shopping-prev')&&result){shoppingPage=Number(b.dataset.bpPage);renderReport();return;}
   if(action)act('',b);
  }catch(err){showStatus(err.message,true);}
 });
 editor.addEventListener('toggle',e=>{
  const x=e.target,key=x.dataset?.bpOpen;
  if(!x.isConnected)return;
  const map=key==='block'?openBlocks:key==='picker'?openPickers:null;
  const id=key==='block'?x.dataset.bpBlock:x.dataset.bpMeal;
  if(map&&id&&map.has(id)!==x.open){
   const wasActive=x.querySelector(':scope > summary')===document.activeElement;
   if(x.open)map.add(id);else map.delete(id);
   render();
   if(wasActive){
    const newItem=[...editor.querySelectorAll('details[data-bp-open]')].find(el=>el.dataset.bpOpen===key&&(key==='block'?el.dataset.bpBlock:el.dataset.bpMeal)===id);
    newItem?.querySelector(':scope > summary')?.focus({preventScroll:true});
   }
  }
 },true);
 editor.addEventListener('input',e=>{
  const x=e.target;if(x.dataset.bpAction==='recipe-search'){pickerQueries.set(x.dataset.bpMeal,x.value);filterBatchProgramPicker(x);}
 });
 for(const evt of ['nutriplan:recipe-tab','nutriplan:recipe-section-changed','nutriplan:view-changed'])document.addEventListener(evt,sync);
 for(const evt of ['nutriplan:batch-sources-ready','nutriplan:calendar-changed','nutriplan:foods-changed','nutriplan:population-dirty','nutriplan:population-ready']){
  document.addEventListener(evt,()=>{invalidate();sync();});
 }
 document.addEventListener('nutriplan:language-changed',()=>{if(selected()){render();if(!result)showStatus();}});
 window.addEventListener('storage',e=>{
  if(e.key===KEY||e.key===null){external=true;invalidate();if(selected())render();}
  else if(['nutriplan-population-v2','nutriplan-recipes-v3','nutriplan-calendar-draft-v083'].includes(e.key)){external=true;invalidate();if(selected()){fixed=null;render();}}
 });
}
