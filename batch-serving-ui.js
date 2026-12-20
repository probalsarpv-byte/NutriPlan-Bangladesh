import {getBatchServingMenu,calculateBatchServingMeal} from './batch-program-ui.js';
import {batchMealServing} from './batch-serving-core.js';
import {MEALS} from './unified-menu-core.js';
import {csvText} from './core.js';
const $=id=>document.getElementById(id);
const lang=()=>document.documentElement.lang==='bn'?'bn':'en';
const t=(bn,en)=>lang()==='bn'?bn:en;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,d=3)=>Number.isFinite(x)?new Intl.NumberFormat(lang()==='bn'?'bn-BD':'en',{maximumFractionDigits:d}).format(x):'—';
const kg=x=>Number.isFinite(x)?fmt(x/1000):'—';
const mealsBN={breakfast:'সকালের খাবার',morning_snack:'মধ্যসকালের নাশতা',lunch:'দুপুরের খাবার',afternoon_snack:'বিকেলের নাশতা',dinner:'রাতের খাবার',bedtime:'ঘুমের আগের নাশতা',breakfast_morning_snack:'সকাল ও মধ্যসকাল',lunch_evening_snack:'দুপুর ও বিকেল',dinner_bedtime:'রাত ও ঘুমের আগে'};
const mealName=id=>t(mealsBN[id]||MEALS[id],MEALS[id])||id;
const opt=(v,label,selected)=>`<option value="${esc(v)}"${v===selected?' selected':''}>${esc(label)}</option>`;
const measure=new Map(),previews=new Set();
let menu=null,snapshot=null,output=null;
const view=()=>$('production').hidden===false;
const date=()=>$('bsDate').value,meal=()=>$('bsMeal').value;
const dishes=()=>menu?.days.find(x=>x.date===date())?.meals?.[meal()]||[];
const dishKey=id=>JSON.stringify([date(),meal(),id]);
const notice=(s='',bad=false)=>{$('bsStatus').textContent=s;$('bsStatus').className=bad?'error':'muted';};
const table=(head,rows)=>'<div class="table-wrap" tabindex="0" role="region" aria-label="'+esc(t('দলভিত্তিক পরিবেশন','Portions by group'))+'"><table><thead><tr>'+head.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([h,...r])=>'<tr><th scope="row">'+esc(h)+'</th>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function clear(dropSnapshot=false){
 output=null;if(dropSnapshot)snapshot=null;
 $('bsOutput').hidden=true;$('bsOutput').replaceChildren();$('bsCSV').disabled=true;
}
function inputDishes(){
 const selected=dishes();
 $('bsDishes').innerHTML=selected.map(d=>`<label><strong>${esc(d.recipeName)}</strong><span>${t('মাপা মোট রান্না-শেষের ওজন, কেজি (ঐচ্ছিক)','Measured total cooked weight, kg (optional)')}</span><input type="number" min="0" step="any" inputmode="decimal" data-bs-weight="${esc(d.id)}" value="${esc(measure.get(dishKey(d.id))||'')}"></label>`).join('');
 $('bsCalculate').disabled=!selected.length;
 if(!selected.length)notice(t('এই বেলায় কোনো পদ বাছাই হয়নি। ব্যাচ ও পরিবেশনে পদ বাছুন।','No dish selected for this meal. Choose dishes in Batch & Serving.'));
 else notice(t('মাপলে বাড়তি অংশসহ পুরো রান্নার ওজন দিন; না মাপলে উৎসসমর্থিত অনুমান দেখাবে।','Enter the whole cooked batch, including buffer, or leave blank for a source-supported estimate.'));
}
function refresh(){
 const d=date(),m=meal();
 clear(true);
 const legacy=document.querySelector('[data-view=production]');
 if(legacy)legacy.textContent=t('রান্না ও পরিবেশন','Cooking & Serving');
 try{
  menu=getBatchServingMenu();
  const choice=menu.days.some(x=>x.date===d)?d:(menu.days.find(x=>Object.values(x.meals).some(xs=>xs.length))||menu.days[0])?.date;
  $('bsDate').innerHTML=menu.days.map(x=>opt(x.date,x.date,choice)).join('');
  pickDate(m);
 }catch(err){
  menu=null;$('bsDate').replaceChildren();$('bsMeal').replaceChildren();$('bsDishes').replaceChildren();$('bsCalculate').disabled=true;notice(err.message,true);
 }
}
function pickDate(preferred){
 clear(true);
 const day=menu?.days.find(d=>d.date===date()), slots=menu?.slots||[];
 const m=slots.some(s=>s.id===preferred)?preferred:slots.find(s=>day?.meals[s.id]?.length)?.id||slots[0]?.id;
 $('bsMeal').innerHTML=slots.map(s=>opt(s.id,mealName(s.id)+(day?.meals[s.id]?.length?' ('+fmt(day.meals[s.id].length,0)+')':''),m)).join('');
 inputDishes();
}
const statusText={
 blocked:['এই পদের হিসাব পাওয়া যায়নি।','Calculation unavailable for this dish.'],
 planned:['আনুমানিক পরিবেশন','Estimated portions'],
 awaiting_measurement:['রান্না-শেষের নির্ভরযোগ্য ওজন নেই। মাপা ওজন দিলে গ্রাম/জন হিসাব করা যাবে।','No supported cooked weight. Enter the measured weight to calculate grams per person.'],
 measured:['মাপা ব্যাচ থেকে পরিকল্পিত পরিবেশন','Planned portions from the measured batch'],
 invalid_measurement:['মাপা ওজনটি সঠিক নয়।','Enter a valid measured weight.'],
 shortage:['মাপা ওজন পরিকল্পিত পরিবেশনের জন্য কম। নিচে পরিকল্পিত পরিমাণ দেখানো হয়েছে।','Measured weight is below the planned amount. The table still shows planned portions.'],
 shortage_preview:['কম ওজনের জন্য অনুপাতে ভাগের প্রিভিউ','Proportional preview for the smaller batch'],
 measured_energy:['মাপা ওজন ও পরিকল্পিত অনুপাত থেকে পরিবেশন। খাবার ও পুষ্টির ঘনত্ব সরাসরি মাপা হয়নি।','Portions from measured weight and planned recipe shares; nutrient density was not measured.']
};
function render(){
 $('bsOutput').innerHTML=output.dishes.map(d=>{
  const status=statusText[d.status]||statusText.blocked;
  const showShortage=d.status==='shortage'||d.status==='shortage_preview';
  const values=[
   [t('আনুমানিক মোট রান্না (কেজি)','Estimated total cooked (kg)'),d.plannedProduction_g],
   [t('মাপা মোট রান্না (কেজি)','Measured total cooked (kg)'),d.actual_g],
   [t('পরিকল্পিত পরিবেশন (কেজি)','Planned serving (kg)'),d.plannedServed_g],
   [t('মাপা ওজন থেকে হাতে থাকছে (কেজি)','Buffer available from measurement (kg)'),d.actual_g!==null?d.reserve_g:d.plannedBuffer_g],
   [t('পরিবেশনে কম (কেজি)','Serving shortfall (kg)'),d.shortage_g],
   [t('বাড়তি অবণ্টিত (কেজি)','Extra unallocated (kg)'),d.remaining_g]
  ].filter(([_,n],i)=>Number.isFinite(n)&&(i<3||n>0));
  if(d.actual_g==null){const buffer=values.find(([label])=>label===t('মাপা ওজন থেকে হাতে থাকছে (কেজি)','Buffer available from measurement (kg)'));if(buffer)buffer[0]=t('পরিকল্পিত বাড়তি (কেজি)','Planned buffer (kg)');}
  const detail=values.map(([label,n])=>`<div><small>${esc(label)}</small><strong>${esc(kg(n))}</strong></div>`).join('');
  const src=d.plannedProduction_g!==null&&d.yieldSource?'<small class="muted">'+esc(t('ফলনের ভিত্তি: ','Yield source: ')+d.yieldSource)+'</small>':'';
  const preview=showShortage?`<label class="recipe-check"><input type="checkbox" data-bs-preview="${esc(d.id)}"${previews.has(dishKey(d.id))?' checked':''}> ${t('শুধু প্রিভিউ: কম ওজনটি একই অনুপাতে ভাগ করুন','Preview only: distribute the smaller batch proportionally')}</label>`:'';
  const rows=d.rows.length?table([t('দল','Group'),t('লোকসংখ্যা','People'),t('গ্রাম/জন','g/person'),t('দলের মোট কেজি','Group total kg')],d.rows.map(g=>[g.group,fmt(g.count,0),fmt(g.grams),kg(g.totalGrams)])):'';
  return `<section class="bs-card" data-bs-result="${esc(d.id)}"><h3>${esc(d.recipeName)}</h3><p class="${showShortage||d.status==='blocked'?'warning':'muted'}">${esc(t(...status))}</p>${detail?'<div class="bs-masses">'+detail+'</div>':''}${preview}${rows}${src}</section>`;
 }).join('');
 $('bsOutput').hidden=false;$('bsCSV').disabled=!output.dishes.some(d=>d.rows.some(g=>Number.isFinite(g.grams)));
}
function calculate(reuse=false){
 clear(!reuse);
 try{
  if(!snapshot)snapshot=calculateBatchServingMeal(date(),meal());
  const actualByEvent=Object.fromEntries(dishes().filter(d=>measure.get(dishKey(d.id))!==''
   &&measure.has(dishKey(d.id))).map(d=>[d.id,Number(measure.get(dishKey(d.id)))*1000]));
  const previewShortage=dishes().filter(d=>previews.has(dishKey(d.id))).map(d=>d.id);
  output=batchMealServing(snapshot,{date:date(),meal:meal(),actualByEvent,previewShortage});render();notice(output.scope==='partial_planned_meal'?t('শুধু বাছাই করা পদগুলোর পরিবেশন দেখানো হয়েছে।','This is a partial meal; only selected dishes are shown.'):'');
 }catch(err){notice(err.message,true);}
}
function download(){
 if(!output)return;
 const safe=v=>typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:v;
 const rows=[['Date','Meal','Dish','Basis','Group','People','g/person','Group kg','Measured cooked kg','Estimated cooked kg'],
 ...output.dishes.flatMap(d=>d.rows.map(r=>[output.date,output.meal,d.recipeName,d.status,r.group,r.count,r.grams,r.totalGrams==null?null:r.totalGrams/1000,d.actual_g==null?null:d.actual_g/1000,d.plannedProduction_g==null?null:d.plannedProduction_g/1000]))];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csvText(rows.map(r=>r.map(safe)))],{type:'text/csv;charset=utf-8'}));a.download='nutriplan-serving.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('bsDate').addEventListener('change',()=>pickDate(meal()));
$('bsMeal').addEventListener('change',()=>{clear(true);inputDishes();});
$('bsCalculate').addEventListener('click',()=>calculate());
$('bsCSV').addEventListener('click',download);
$('bsDishes').addEventListener('input',e=>{const id=e.target.dataset.bsWeight;if(id){measure.set(dishKey(id),e.target.validity.badInput?NaN:e.target.value);previews.delete(dishKey(id));clear();}});
$('bsOutput').addEventListener('change',e=>{const id=e.target.dataset.bsPreview;if(id){const k=dishKey(id);if(e.target.checked)previews.add(k);else previews.delete(k);calculate(true);}});
document.addEventListener('nutriplan:view-changed',e=>{if(e.detail==='production')refresh();});
document.addEventListener('nutriplan:batch-menu-invalidated',()=>{
 measure.clear();previews.clear();clear(true);
 if(view())refresh();
});
document.addEventListener('nutriplan:language-changed',()=>{
 const nav=document.querySelector('[data-view=production]');if(nav)nav.textContent=t('রান্না ও পরিবেশন','Cooking & Serving');
 if(view()){
  const oldOut=output, oldSnapshot=snapshot;
  refresh(); if(oldOut&&oldSnapshot&&oldOut.date===date()&&oldOut.meal===meal()){snapshot=oldSnapshot;output=oldOut;render();notice();}
 }
});
if(view())refresh();
