import {bilingualCSV} from './ux-core.js';
import {rawRecipeDraft,restoreRecipeDraft} from './recipe-ui.js';
import {rawPopulationDraft,restorePopulationDraft} from './guideline-ui.js';
import {zipStore} from './zip-core.js';
const $=id=>document.getElementById(id),key='nutriplan-wizard-v1';
function withBOM(b){const a=new Uint8Array(b);if(a[0]===239&&a[1]===187&&a[2]===191)return a;const out=new Uint8Array(a.length+3);out.set([239,187,191]);out.set(a,3);return out}
const steps=['wizard','population','recipe','procurement','optimization','reports'];
const mobile=matchMedia('(max-width:800px)');
const mobileSteps=[
 ['wizard','Programme details','পরিকল্পনার পরিচয়'],['population','Beneficiary groups','কারা খাবেন'],
 ['recipe','Recipe Studio','রেসিপি তৈরি'],['recipeBatch','Batch & serving','ব্যাচ ও পরিবেশন'],
 ['unifiedMenu','Programme calendar','কর্মসূচির ক্যালেন্ডার'],['production','Cooking & serving','রান্না ও পরিবেশন'],
 ['calendarProcurement','Calendar procurement & budget','ক্যালেন্ডারভিত্তিক ক্রয় ও বাজেট']
];
let mobileGuided=false,mobileStep='wizard';
const resumeKey='nutriplan-mobile-meal-step-v1';
const bt=(en,bn)=>document.documentElement.lang==='bn'?bn:en;

let draftTimer;let active=false;const go=id=>{const b=document.createElement('button');b.dataset.go=id;b.hidden=true;document.body.append(b);b.click();b.remove()};
function draft(){return {schema:1,institution:$('wizInstitution').value,name:$('wizName').value,days:$('wizDays').value,population:rawPopulationDraft(),recipe:rawRecipeDraft()}}
function save(){
 clearTimeout(draftTimer);
 try{
 localStorage.setItem(key,JSON.stringify(draft()));
 if(mobileGuided)localStorage.setItem(resumeKey,mobileStep);

 $('wizStatus').textContent='Draft saved';refreshMobileResume();return true;
 }catch{
  const message=bt('Draft not saved. Keep this tab open and check device storage.','খসড়া সেভ হয়নি। ট্যাব খোলা রেখে ডিভাইসের স্টোরেজ দেখুন।');
  $('wizStatus').textContent=message;
  const target=document.querySelector('main .view:not([hidden]) .np-mobile-meal-step [role=status]')||document.querySelector('main .view:not([hidden]) .wizard-bar:not([hidden]) [role=status]');
  if(target)target.textContent=message;
  return false;
 }}
function checkpoint(next){
 const previous=mobileStep;
 if(mobileGuided&&mobileSteps.some(([id])=>id===next))mobileStep=next;
 if(save())return true;
 mobileStep=previous;
 const proceed=confirm(bt('Draft could not be saved. Continue without saving?','খসড়া সেভ করা যায়নি। সেভ না করেই এগোবেন?'));
 if(proceed&&mobileGuided&&mobileSteps.some(([id])=>id===next))mobileStep=next;
 return proceed;
}
$('wizSave').onclick=save;function restoreDraft(){try{const d=JSON.parse(localStorage.getItem(key)||'null');if(!d){$('wizStatus').textContent='No draft found';return}if(d.schema!==1||!Array.isArray(d.population?.groups)||!Array.isArray(d.recipe?.ingredients))throw Error();if(!confirm('Restore draft / খসড়া খুলবেন?'))return;restorePopulationDraft(d.population);restoreRecipeDraft(d.recipe);for(const id of ['population','recipe'])$(id).dispatchEvent(new Event('input',{bubbles:true}));$('wizInstitution').value=d.institution;$('wizName').value=d.name;$('wizDays').value=d.days;$('wizStatus').textContent='Draft restored';return true;}catch{$('wizStatus').textContent='Restore draft failed';return false;}}
$('wizRestore').onclick=restoreDraft;
$('wizStart').onclick=()=>{if(!$('wizDays').reportValidity()||!$('wizDays').value)return;$('popMeal').value=$('wizName').value||$('popMeal').value;$('popMeal').dispatchEvent(new Event('input',{bubbles:true}));$('popDays').value=$('wizDays').value;$('popDays').dispatchEvent(new Event('input',{bubbles:true}));$('bulkDays').value=$('wizDays').value;$('optDays').value=$('wizDays').value;if(!checkpoint('population'))return;active=true;for(const b of document.querySelectorAll('.wizard-bar'))b.hidden=false;go('population')};
for(let i=1;i<steps.length;i++){const bar=document.createElement('div');bar.className='actions wizard-bar';bar.hidden=true;const label=document.createElement('strong');label.textContent=`Programme steps ${i+1}/${steps.length}`;bar.append(label);for(const [title,target] of [['Previous step',steps[i-1]],['Next step',steps[i+1]]])if(target){const b=document.createElement('button');b.textContent=title;b.onclick=()=>{if(target==='recipe'&&steps[i]==='population'){ $('popCalc').click();if($('popOutput').hidden)return}if(target==='procurement'&&steps[i]==='recipe'){ $('recipeAnalyze').click();if($('recipeOutput').hidden)return}if(target==='optimization'&&steps[i]==='procurement'){ $('bulkCalc').click();if($('bulkOutput').hidden)return}if(checkpoint(target))go(target)};bar.append(b)}const b=document.createElement('button');b.textContent='Save draft';const status=document.createElement('small');status.setAttribute('role','status');b.onclick=()=>{if(save())status.textContent=bt('Draft saved','খসড়া সেভ হয়েছে')};bar.append(b,status);$(steps[i]).prepend(bar)}
new MutationObserver(()=>{for(const b of document.querySelectorAll('.wizard-bar'))if(b.hidden===active)b.hidden=!active}).observe($('main'),{subtree:true,attributes:true,attributeFilter:['hidden']});
// Capture existing synchronous CSV exports, preserving their canonical schemas and safety escaping.
$('zipReports').onclick=async()=>{const files=[],pending=[];const bilingual=$('uxBilingualZIP').checked;const original=HTMLAnchorElement.prototype.click;try{HTMLAnchorElement.prototype.click=function(){if(this.download?.endsWith('.csv')&&this.href.startsWith('blob:')){const name=this.download,url=this.href;pending.push(fetch(url).then(r=>r.arrayBuffer()).then(b=>files.push({name,bytes:withBOM(bilingual?new TextEncoder().encode(bilingualCSV(new TextDecoder('utf-8',{ignoreBOM:true}).decode(b))):b)})));return}return original.call(this)};for(const b of document.querySelectorAll('[data-report]'))if(!b.disabled)b.click()}finally{HTMLAnchorElement.prototype.click=original}try{await Promise.all(pending);if(!files.length){$('zipStatus').textContent='No calculated reports available';return}const url=URL.createObjectURL(zipStore(files)),a=document.createElement('a');a.href=url;a.download=bilingual?'nutriplan-reports-bilingual.zip':'nutriplan-reports.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('zipStatus').textContent='ZIP downloaded'}catch(e){$('zipStatus').textContent=e.message}};

for(const id of ['wizard','population','recipe'])for(const event of ['input','change'])$(id).addEventListener(event,()=>{if(active){clearTimeout(draftTimer);draftTimer=setTimeout(save,500)}});

const resume=$('npMobileResume');
function savedMobileStep(){
 try{
  if(!localStorage.getItem(key))return null;
  const step=localStorage.getItem(resumeKey);
  return mobileSteps.some(([id])=>id===step)?step:null;
 }catch{return null;}
}
function refreshMobileResume(){
 const saved=savedMobileStep();
 resume.hidden=!mobile.matches||!saved;
 $('npMobileResumeDetail').textContent=bt('Meal Planner · saved draft','মিল প্ল্যানার · সংরক্ষিত খসড়া');
}
function pathActive(enabled){
 mobileGuided=enabled;
 $('workspaceShell').toggleAttribute('data-mobile-guided',enabled&&mobile.matches);
 if(!enabled)document.querySelector('.np-mobile-meal-step')?.remove();
}
document.addEventListener('click',e=>{
 if(mobile.matches&&e.target.closest('[data-np-start="meal"]')){pathActive(true);mobileStep='wizard';drawMobileStep('wizard');}
},true);
// Restore only the canonical population/recipe draft. Later outputs must be
// reopened from their native saved programmes; never recreate or reapprove them here.
resume.addEventListener('click',()=>{
 const saved=savedMobileStep();if(!saved||!restoreDraft())return;
 const safe=['wizard','population','recipe'].includes(saved)?saved:'recipe';
 pathActive(true);mobileStep=safe;active=safe!=='wizard';go(safe);drawMobileStep(safe);
 if(safe!==saved){
  const note=document.querySelector('.np-mobile-meal-step [role=status]');
  if(note)note.textContent=bt('Draft restored. Open saved calendars and production records from their own screens.','খসড়া খোলা হয়েছে। সেভ করা ক্যালেন্ডার ও রান্নার নথি তাদের নিজস্ব পাতা থেকে খুলুন।');
 }
});
function activeMobileRoute(){
 if($('recipe')?.hidden===false&&location.hash==='#batch-serving')return 'recipeBatch';
 return document.querySelector('main .view:not([hidden])')?.id;
}
function drawMobileStep(route){
 document.querySelector('.np-mobile-meal-step')?.remove();
 if(!mobileGuided||!mobile.matches)return;
 const i=mobileSteps.findIndex(([id])=>id===route);
 if(i<0)return;
 mobileStep=route;
 const panel=document.createElement('section');
 panel.className='np-mobile-step np-mobile-meal-step';panel.setAttribute('data-no-translate','');
 const title=document.createElement('strong'),progress=document.createElement('progress'),status=document.createElement('small');
 title.textContent=bt('Step ','ধাপ ')+new Intl.NumberFormat(document.documentElement.lang).format(i+1)+'/'+new Intl.NumberFormat(document.documentElement.lang).format(mobileSteps.length)+' · '+bt(...mobileSteps[i].slice(1));
 progress.max=mobileSteps.length;progress.value=i+1;progress.setAttribute('aria-label',bt('Programme progress','পরিকল্পনার অগ্রগতি'));status.setAttribute('role','status');
 panel.append(title,progress);
 const control=(label,action)=>{
  const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);panel.append(b);return b;
 };
 if(i===0){
  panel.append(status);$('wizard').prepend(panel);return;
 }
 control(bt('Previous step','আগের ধাপ'),()=>{const back=mobileSteps[i-1][0];if(checkpoint(back))go(back);});
 if(i<mobileSteps.length-1)control(bt('Next step','পরের ধাপ'),()=>{
  if(route==='population'){$('popCalc').click();if($('popOutput').hidden){status.textContent=bt('Complete the group requirements first.','আগে বয়সদলের চাহিদা গণনা করুন।');return;}}
  if(route==='recipe'){$('recipeAnalyze').click();if($('recipeOutput').hidden){status.textContent=bt('Calculate the recipe first.','আগে রেসিপির পুষ্টিমান গণনা করুন।');return;}}
  const next=mobileSteps[i+1][0];if(checkpoint(next)){mobileStep=next;go(next);}
 }).className='primary';
 else control(bt('Back to overview','ড্যাশবোর্ডে ফিরুন'),()=>{pathActive(false);go('mealPlanner');});
 control(bt('Save draft','খসড়া সেভ'),()=>{
  status.textContent=save()?bt('Population and recipe draft saved. Save any calendar or operations separately on their own screens.','জনগোষ্ঠী ও রেসিপির খসড়া সেভ হয়েছে। ক্যালেন্ডার বা কার্যক্রম নিজ নিজ পাতায় আলাদা করে সেভ করুন।'):bt('Draft could not be saved.','খসড়া সেভ করা যায়নি।');
 });
 control(bt('Exit guided steps','ধাপ থেকে বের হন'),()=>pathActive(false));
 panel.append(status);
 $(route==='recipeBatch'?'recipe':route).prepend(panel);
}
document.addEventListener('nutriplan:view-changed',()=>{refreshMobileResume();drawMobileStep(activeMobileRoute());});
document.addEventListener('nutriplan:language-changed',()=>{refreshMobileResume();drawMobileStep(activeMobileRoute());});
document.addEventListener('nutriplan:recipe-section-changed',()=>drawMobileStep(activeMobileRoute()));
mobile.addEventListener('change',()=>{pathActive(mobileGuided);refreshMobileResume();drawMobileStep(activeMobileRoute());});
refreshMobileResume();
