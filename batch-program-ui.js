import {getFoodState} from './app.js';
import {fixedPopulationForRecipe} from './guideline-ui.js';
import {getUnifiedProgramme} from './unified-menu-ui.js';
import {calendarFromPopulation,validateSchedule} from './programme-requirements-core.js';
import {dayRange} from './unified-menu-core.js';
import {csvText} from './core.js';
import {batchProgrammePlan} from './batch-program-core.js';
import {renderBatchProgramEditor,renderBatchProgramReport} from './batch-program-view.js';

const KEY='nutriplan-batch-program-v1', PAGE=5, LIMIT=366;
const lang=()=>document.documentElement.lang==='bn'?'bn':'en';
const t=(bn,en)=>lang()==='bn'?bn:en;
const $=id=>document.getElementById(id);
const uid=()=>crypto.randomUUID();
const signature=obj=>JSON.stringify(obj,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const dateShift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const safeCell=v=>typeof v==='string'&&/^[\s]*[=+@-]/.test(v)?"'"+v:v;

export function initBatchProgram({getRecipeLibrary,getProfiles}){
 const root=$('batchProgram'), editor=$('batchProgramEditor'), reportEl=$('batchProgramReport'), status=$('batchProgramStatus'), csv=$('batchProgramCSV');
 let fixed=null,blocks=[],result=null,editorPage=0,shoppingPage=0,nutritionDate='',external=false,reason='',menuSchedule=null;
 let draft=null;
 try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x?.v===1&&Array.isArray(x.blocks)&&x.blocks.length<=LIMIT)draft=x;}catch{/* malformed older/local data is not used */}
 const showStatus=(s='',err=false)=>{status.textContent=s;status.className=err?'error':'muted';};
 const selected=()=>!$('recipe').hidden&&!$('recipeBatchPlanner').hidden;
 const blankDish=()=>({id:uid(),recipeId:'',share:100,buffer:0});
 const blankMeal=meal=>({id:uid(),meal,dishes:[blankDish()]});
 const blankBlock=(d,slots)=>({id:uid(),start:d,end:'',meals:slots.map(s=>blankMeal(s.id))});
 const settings=()=>signature(fixed.config.schedule);
 const invalidate=()=>{result=null;shoppingPage=0;nutritionDate='';reportEl.hidden=true;reportEl.replaceChildren();csv.disabled=true;};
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
  const pages=Math.max(1,Math.ceil(blocks.length/PAGE));
  editorPage=Math.min(Math.max(0,editorPage),pages-1);
  editor.innerHTML=renderBatchProgramEditor({blocks:blocks.slice(editorPage*PAGE,(editorPage+1)*PAGE),recipes:recipeChoices(),slots:fixed.config.schedule.slots,language:lang(),hideAdd:blocks.length>=LIMIT,offset:editorPage*PAGE});
  if(pages>1)editor.insertAdjacentHTML('beforeend',`<div class="actions" aria-label="${t('মেনুর পাতা','Menu pages')}"><button type="button" class="secondary" data-bp-action="editor-prev" ${editorPage===0?'disabled':''}>${t('আগের তারিখ','Earlier dates')}</button><span>${editorPage+1} / ${pages}</span><button type="button" class="secondary" data-bp-action="editor-next" ${editorPage+1===pages?'disabled':''}>${t('পরের তারিখ','Later dates')}</button></div>`);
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
 function sync(){
  if(!selected())return;
  let latest;
  try{latest=fixedPopulationForRecipe();}
  catch{fixed=null;invalidate();render();return;}
  const previous=fixed;
  fixed=latest;
  if(!blocks.length){
   blocks=draft?.blocks.length?structuredClone(draft.blocks):importPopulationDates();
   menuSchedule=draft?.schedule??settings();
  }
  if(menuSchedule!==settings()){
   invalidate();
   const any=blocks.some(b=>b.meals.some(m=>m.dishes.some(d=>d.recipeId)));
   if(!any){blocks=importPopulationDates();menuSchedule=settings();}
   else reason='schedule';
  }else if(previous&&signature(previous.config)!==signature(latest.config))invalidate();
  render();
  if(reason==='schedule')showStatus(t('জনগোষ্ঠীর বেলা বা তারিখ বদলেছে। পুরোনো মেনু রাখা আছে; মিলিয়ে নিন বা নতুন তারিখ আনুন।','Population dates or meal slots changed. Review the existing menu or load the new dates.'));
  if(!recipeChoices().length)showStatus(t('প্রথমে অন্তত একটি রেসিপি সেভ করুন।','Save at least one recipe to get started.'));
 }
 function replaceBlocks(next){
  if(blocks.some(b=>b.meals.some(m=>m.dishes.some(d=>d.recipeId)))&&!confirm(t('এই পেজের বর্তমান মেনু বদলে দেবেন?','Replace the current menu on this page?')))return;
  blocks=next;editorPage=0;reason='';invalidate();save();render();showStatus();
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
 function menu(){
  const foods=getFoodState(), profiles=getProfiles();
  if(!foods.foods.length||!profiles)throw Error(t('খাবার ও রান্নার তথ্য এখনও লোড হচ্ছে।','Food and cooking data are still loading.'));
  const slots=new Set(fixed.config.schedule.slots.map(s=>s.id));
  const available=new Map(recipeChoices().map(x=>[x.id,x.recipe]));
  const seen=new Set(),days=[];
  let selectedCount=0;
  for(const b of blocks){
   let dates;
   try{dates=dayRange(b.start,b.end||b.start);}catch{throw Error(t('সঠিক শুরুর ও শেষের তারিখ দিন (সর্বোচ্চ ৩৬৬ দিন)।','Enter a valid start and end date (maximum 366 days).'));}
   const events=[];
   for(const m of b.meals){
    if(!slots.has(m.meal))throw Error(t('পুরোনো মেনুর একটি বেলা আর জনগোষ্ঠীর তালিকায় নেই। দিনটি সংশোধন করুন।','One meal in the menu is no longer in the population schedule. Update that day.'));
    const picked=m.dishes.filter(d=>d.recipeId);
    if(picked.length&&m.dishes.some(d=>!d.recipeId)&&m.dishes.length>1)throw Error(t('খালি পদটি বাছুন বা সরান।','Choose a recipe for the empty dish or remove it.')+' '+b.start);
    for(const d of picked){
     const recipe=available.get(d.recipeId);
     if(!recipe)throw Error(t('বাছাই করা একটি রেসিপি আর পাওয়া যাচ্ছে না।','A selected recipe is no longer available.')+' '+b.start);
     if(d.portions&&d.portionGroups!==signature(fixed.config.groups))throw Error(t('দল বদলেছে। ক্যালেন্ডারের মেনু আবার নিন বা পদের শক্তির ভাগ নতুন করে দিন।','Groups changed. Reimport the Calendar menu or set this dish’s energy share again.')+' '+b.start);
     events.push({id:d.id,recipeId:d.recipeId,recipe,options:{meal:m.meal,dishShare:Number(d.share),buffer:Number(d.buffer),portions:d.portions||fixed.config.groups.map(()=>({mode:'energy'}))}});
    }
   }
   for(const date of dates){
    if(seen.has(date))throw Error(t('একই তারিখ দুইবার আছে: ','Duplicate date: ')+date);
    seen.add(date);
    if(seen.size>LIMIT)throw Error(t('একবারে সর্বোচ্চ ৩৬৬ দিন দিন।','Plan at most 366 days at once.'));
    days.push({date,events});selectedCount+=events.length;
    if(selectedCount>2196)throw Error(t('একবারে সর্বোচ্চ ২,১৯৬ পদ হিসাব করুন।','Calculate at most 2,196 dishes at once.'));
   }
  }
  if(!selectedCount)throw Error(t('অন্তত একটি বেলায় রেসিপি বাছুন।','Choose a recipe for at least one meal.'));
  return batchProgrammePlan(foods,fixed.guide,fixed.config,profiles,days.sort((a,b)=>a.date.localeCompare(b.date)));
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
  else if(field==='share'&&d){d.share=target.value===''?'':Number(target.value);delete d.portions;}
  else if(field==='buffer'&&d)d.buffer=target.value===''?0:Number(target.value);
  else if(action==='add-block'&&blocks.length<LIMIT){
   const last=blocks.map(b=>b.end||b.start).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)).sort().at(-1);
   blocks.push(blankBlock(last?dateShift(last,1):fixed.config.schedule.start,fixed.config.schedule.slots));editorPage=Math.floor((blocks.length-1)/PAGE);
  }else if(action==='remove-block'&&b){
   blocks=blocks.filter(x=>x!==b);
  }else if(action==='add-meal'&&b){
   const open=fixed.config.schedule.slots.find(s=>!b.meals.some(m=>m.meal===s.id));
   if(!open)return;
   b.meals.push(blankMeal(open.id));
  }else if(action==='remove-meal'&&b&&m)b.meals=b.meals.filter(x=>x!==m);
  else if(action==='add-dish'&&m&&m.dishes.length<10){
   const added=blankDish();
   if(m.dishes.length===1&&m.dishes[0].share==100&&!m.dishes[0].portions){m.dishes[0].share=50;added.share=50;}
   else if(m.dishes.length){const remain=100-m.dishes.reduce((n,d)=>n+(Number(d.share)||0),0);added.share=remain>0?remain:'';}
   m.dishes.push(added);
  }else if(action==='remove-dish'&&m&&d){
   m.dishes=m.dishes.filter(x=>x!==d);
   if(m.dishes.length===1&&!m.dishes[0].portions)m.dishes[0].share=100;
   if(!m.dishes.length)m.dishes=[blankDish()];
  }else return;
  reason='';invalidate();save();
  if(!field||field==='recipeId'||field==='meal'||field==='share'&&target.closest('fieldset')?.querySelectorAll('[data-bp-field=recipeId]').length>1)render();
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
   if(fixed&&!external&&el.dataset.bpField)act(el.dataset.bpField,el);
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
   if(action==='editor-next'||action==='editor-prev'){editorPage+=action==='editor-next'?1:-1;render();return;}
   if((action==='shopping-next'||action==='shopping-prev')&&result){shoppingPage=Number(b.dataset.bpPage);renderReport();return;}
   if(action)act('',b);
  }catch(err){showStatus(err.message,true);}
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
