import {GENERAL_POPULATION_MIN_AGE} from './general-population-scope.js';
import {dhakaDateISO} from './completion-core.js';
import {getFoodState} from './app.js';
import {getUnifiedProgramme,getCalculatedProgramme,ensureCalculatedProgramme,calendarSelection} from './unified-menu-ui.js';
import {registerRows,previewRegister,postRegister,stockTotals,logisticsPeriod} from './stock-register-core.js';
import {assertInstitutionalCanWrite} from './child-unified-operations-core.js';
import {csvText,nameOf} from './core.js';
import {newOperationsBook,captureOperationsDay,addSnapshot,postTransaction,undoTransaction,saveService,operationsDay,operationsHistory,transactionHistory,validateOperationsBook,dishKey,setDayClosed,refreshUnrecordedSnapshot,EXTENDED_STOCK_KINDS,operationsMealName} from './calendar-operations-core.js';
import {operationsWorkspaceScope} from './child-operations-scope.js';
import {listOperationsBooks,commitOperationsBook,OPS_KEY} from './calendar-operations-store.js';
const $=id=>document.getElementById(id),esc=x=>String(x??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>x==null?'—':Number(x).toLocaleString('en',{maximumFractionDigits:3});
const option=(v,n)=>`<option value="${esc(v)}">${esc(n)}</option>`;
const table=(h,rows)=>'<table><thead><tr>'+h.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const today=dhakaDateISO;
const num=id=>$(id).value.trim()===''?null:Number($(id).value);
let book=null,day=null,bookSignature=null,regRows=[],regResult=null,rangeResult=null,currentMode=true,renderedDate=null,tab='stock';
function status(s){$('coStatus').textContent=s;}
function action(fn){try{const r=fn();if(r?.catch)r.catch(e=>status(e.message||String(e)));}catch(e){status(e.message||String(e));}}
let attachment=null,pendingWrite=false,childPortal=null;
const childDrafts=new Map();
const childAccount=b=>operationsWorkspaceScope(b)==='child';
function newScopedGeneralBook(p){
 const ages=p?.groups?.map(g=>g.profile)??[];
 if(!ages.length||ages.some(g=>!Number.isInteger(g?.minAge)||!Number.isInteger(g.maxAge)||g.minAge<GENERAL_POPULATION_MIN_AGE||g.maxAge<g.minAge||g.maxAge>120))throw Error('A verified 3+ Population programme is required');
 return {...newOperationsBook(p.id,p.name),generalScope:{kind:'general-3plus-v2',minAgeYears:Math.min(...ages.map(x=>x.minAge)),maxAgeYears:Math.max(...ages.map(x=>x.maxAge))}};
}
const requirePortalScope=id=>{if(childPortal&&childPortal.programmeId!==id)throw Error('This panel only operates on the selected Child Nutrition programme');};
const readOnly=()=>!!book?.institutional&&(!attachment||attachment.programmeId!==book.programmeId||book.institutional.kind==='migrated-child'||$('coDate').value>today()||!book.snapshots.some(s=>s.date===$('coDate').value));
function library(){const books=listOperationsBooks().filter(b=>childPortal?b.programmeId===childPortal.programmeId:operationsWorkspaceScope(b)==='general'),old=book?.programmeId||$('coBooks').value;$('coBooks').innerHTML=option('','Select programme ledger / কর্মসূচি')+books.map(b=>option(b.programmeId,b.name)).join('');if(books.some(b=>b.programmeId===old))$('coBooks').value=old;return books;}
function setBook(b){book=b?structuredClone(b):null;bookSignature=book?JSON.stringify(listOperationsBooks().find(x=>x.programmeId===book.programmeId)??null):null;library();render();}
async function persist(next){
 if(pendingWrite)throw Error('Another operations save is still running');
 pendingWrite=true;
 try{
  const scope=childPortal;requirePortalScope(next.programmeId);if(operationsWorkspaceScope(next)!==(scope?'child':'general'))throw Error('Ledger age scope is not verified for this workspace');
  const previous=listOperationsBooks().find(x=>x.programmeId===next.programmeId)??null;
  if(book?.programmeId!==next.programmeId||JSON.stringify(previous)!==bookSignature)throw Error('Ledger changed in another tab. Reopen it before posting.');
  if(previous?.institutional){
    if(readOnly())throw Error('Institutional operations are read-only without a reviewed programme and valid service date');
    await assertInstitutionalCanWrite(attachment,previous);
  }
  if(scope!==childPortal||scope&&!scope.host.isConnected)throw Error('The Child Nutrition panel changed before saving');
  await commitOperationsBook(next,previous);
  if(scope!==childPortal)return;
  book=structuredClone(next);bookSignature=JSON.stringify(book);library();
  document.dispatchEvent(new CustomEvent('nutriplan:operations-changed',{detail:{programmeId:book.programmeId}}));render();
 }finally{pendingWrite=false;}
}
function currentFoods(){const m=new Map((book?.institutional?[]:getFoodState()?.foods||[]).map(f=>[f.code,nameOf(f)]));for(const t of book?.transactions||[])if(!m.has(t.code))m.set(t.code,t.name);for(const s of book?.snapshots||[])for(const f of s.foods)if(!m.has(f.code))m.set(f.code,f.name);return m;}
function renderFoods(){const old=$('coFood').value,q=$('coSearch').value.trim().toLowerCase(),preferred=new Set(day?.snapshot?.foods.map(x=>x.code)||[]);const a=[...currentFoods()].filter(([c,n])=>!q||(c+' '+n).toLowerCase().includes(q)).sort((a,b)=>Number(preferred.has(b[0]))-Number(preferred.has(a[0]))||a[1].localeCompare(b[1]));$('coFood').innerHTML=option('','Select food / খাদ্য')+a.map(([c,n])=>option(c,n+' · '+c)).join('');if(a.some(x=>x[0]===old))$('coFood').value=old;}
function renderService(){const val=$('coDish').value,old=day?.services.find(x=>dishKey(x.slot,x.recipeId)===val);for(const [id,k] of [['coCooked','cooked'],['coServed','served'],['coConsumed','consumed'],['coUnserved','unservedWaste'],['coPlate','plateWaste'],['coKitchenNote','note']])$(id).value=old?.[k]??'';$('coKitchenSave').disabled=!old||readOnly();$('coDishPlan').textContent=old?`Planned cooked / রান্না ${fmt(old.plannedCookedKg)} kg · served / পরিবেশন ${fmt(old.plannedServedKg)} kg · ${old.groups.map(g=>g.group+': '+g.count+' × '+fmt(g.grams)+' g').join('; ')}`:'';}
function render(){day=null;regRows=[];regResult=null;rangeResult=null;$('coRangeCSV').disabled=true;$('coRangeTable').replaceChildren();$('coRangeStatus').textContent='';$('coControls').disabled=!book;$('coOutput').hidden=!book;for(const id of ['coTransactionsCSV','coStockCSV','coKitchenCSV','coHistoryCSV','coBackup'])$(id).disabled=!book||bookSignature==='null';if(!book){$('coRefreshPlan').disabled=true;$('coSource').textContent='Calculate Population and Calendar first, or open a saved ledger.';$('coRegister').replaceChildren();return;}const date=$('coDate').value;renderedDate=date;let shown=book;try{if(!book.institutional&&currentMode&&getUnifiedProgramme().id===book.programmeId){regResult=ensureCalculatedProgramme();shown=withSnapshot(book,date,regResult);}}catch(e){regResult=null;$('coRegisterNotice').textContent=e.message;}day=operationsDay(shown,date);$('coRefreshPlan').disabled=!currentMode||!regResult||!regResult.days.includes(date)||!book.snapshots.some(s=>s.date===date)||(book.closedDays||[]).includes(date)||book.transactions.some(t=>t.date===date)||book.services.some(s=>s.date===date);$('coSource').textContent=book.name+' · '+book.programmeId+(book.institutional?(readOnly()?' · Read-only: no active exact review / শুধু দেখুন':' · Current institutional review / চলতি পর্যালোচনা'):'');$('coDayStatus').textContent='Day status / দিনের অবস্থা: '+day.dayStatus;$('coCloseDay').disabled=readOnly()||!day.snapshot||day.dayStatus==='closed';$('coReopenDay').disabled=readOnly()||day.dayStatus!=='closed';$('coPost').disabled=readOnly();$('coCapture').disabled=!!book.institutional;$('coPlan').textContent=day.snapshot?`${book.snapshots.some(s=>s.date===date)?'Historical plan captured':'Current plan preview (not yet saved)'} · ${day.snapshot.missing.length} missing meal slots · ${day.snapshot.foods.length} foods · ${day.snapshot.dishes.length} dishes`:'No captured plan for this date. Stock transactions can still be posted.';$('coCost').textContent=`Purchase cost / ক্রয়ব্যয় (posted until day closed): ${fmt(day.purchaseCost)} BDT · known subtotal ${fmt(day.knownPurchaseCost)} BDT · ${day.purchaseCount} purchases. Not a confirmation that all activity was entered.`;
 $('coStockTable').innerHTML=table(['Food / খাদ্য','Planned AP kg','Opening kg','Purchased kg','Issued kg','Raw stock waste kg','Closing kg','Purchase variance kg','Issue variance kg','Actual cost BDT'],day.rows.map(r=>[r.name+' · '+r.code,fmt(r.plannedKg),fmt(r.openingKg),fmt(r.purchasedKg),fmt(r.issuedKg),fmt(r.rawWasteKg),fmt(r.closingKg),fmt(r.purchaseVarianceKg),fmt(r.issueVarianceKg),fmt(r.cost)]));
 $('coTransactionTable').innerHTML=table(['Date','Food','Type','AP kg','Actual BDT/kg','Cost BDT','Balance kg','Vendor / note'],day.transactions.map(t=>[t.date,t.name+' · '+t.code,t.kind,fmt(t.kg),fmt(t.price),fmt(t.cost),fmt(t.balanceKg),t.note]));
 $('coServiceTable').innerHTML=table(['Meal','Dish','Planned cooked kg','Actual cooked kg','Planned served kg','Actual served kg','Measured consumed kg','Unserved waste kg','Plate waste kg','Remaining unserved kg','Cooked variance kg','Served variance kg','Total waste kg','Recorded'],day.services.map(x=>[operationsMealName(x.slot),x.recipe,fmt(x.plannedCookedKg),fmt(x.cooked),fmt(x.plannedServedKg),fmt(x.served),fmt(x.consumed),fmt(x.unservedWaste),fmt(x.plateWaste),fmt(x.remaining),fmt(x.cookedVarianceKg),fmt(x.servedVarianceKg),fmt(x.totalWaste),x.recorded?'Yes':'No']));
 const prev=$('coDish').value;$('coDish').innerHTML=option('','Select scheduled dish / খাবার')+day.services.map(x=>option(dishKey(x.slot,x.recipeId),operationsMealName(x.slot)+' · '+x.recipe)).join('');if(day.services.some(x=>dishKey(x.slot,x.recipeId)===prev))$('coDish').value=prev;renderService();renderFoods();$('coUndo').disabled=!!book.institutional||!book.transactions.length;
 const history=operationsHistory(book);$('coHistoryTable').innerHTML=table(['Date','Day status','Plan captured','Missing meals','Planned dishes','Kitchen logs','Transactions','Known cost BDT','Posted cost BDT'],history.map(x=>[x.date,x.dayStatus,x.captured?'Yes':'No',x.missingMeals,x.plannedDishes,x.recordedDishes,x.transactions,x.knownCost,x.cost]));$('coHistoryDate').innerHTML=option('','Jump to date / তারিখ')+history.map(x=>option(x.date,x.date)).join('');renderRegister();setTab(tab);}
async function capture(){if(book?.institutional)throw Error('Approve the institutional programme before changing snapshots');if(hasDraft()&&!confirm('Discard unposted register entries?'))return;const p=getUnifiedProgramme(),result=getCalculatedProgramme(),d=$('coDate').value;if(!result)throw Error('Calculate programme calendar first');const existing=listOperationsBooks().find(b=>b.programmeId===p.id);if(existing&&operationsWorkspaceScope(existing)!=='general')throw Error('This ID belongs to untouched historical data. Start a new 3+ programme.');if(existing?.snapshots.some(x=>x.date===d)){setBook(existing);status('This date already has an immutable historical plan. Existing snapshot kept.');return;}const next=addSnapshot(existing||newScopedGeneralBook(p),captureOperationsDay(result,p,d));if(book&&book.programmeId===p.id&&JSON.stringify(existing??null)!==bookSignature)throw Error('Reopen changed ledger before capture');await persist(next);status('Plan snapshot saved. No stock movement was posted.');}
async function post(){if(currentMode&&regResult&&JSON.stringify(getCalculatedProgramme())!==JSON.stringify(regResult))throw Error('Calendar changed. Reopen current programme before posting.');if(hasDraft())throw Error('Save or clear pending stock register entries first');if(!book)throw Error('Select a programme ledger');const code=$('coFood').value,name=currentFoods().get(code),kind=$('coKind').value;if(!name)throw Error('Select a food');const kg=num('coKg'),price=kind==='purchase'?num('coPrice'):null;if(!confirm(`Post ${kind}: ${name}, ${kg??'—'} kg, ${$('coDate').value}?`))return;await persist(postTransaction(withSnapshot(book,$('coDate').value,regResult),{id:crypto.randomUUID(),date:$('coDate').value,code,name,kind,kg,price,note:$('coNote').value}));$('coKg').value='';$('coPrice').value='';$('coNote').value='';status('Transaction posted. Ledger balance updated.');}
async function kitchen(){if(hasDraft())throw Error('Save or clear pending stock register entries first');if(currentMode&&regResult&&JSON.stringify(getCalculatedProgramme())!==JSON.stringify(regResult))throw Error('Calendar changed. Reopen current programme before saving.');const [slot,recipeId]=JSON.parse($('coDish').value||'[]');if(!slot)throw Error('Select scheduled dish');const x={date:$('coDate').value,slot,recipeId,cooked:num('coCooked'),served:num('coServed'),consumed:num('coConsumed'),...(book.institutional?{recordedAt:new Date().toISOString(),reviewRevision:attachment?.reviewRevision??null}:{}),unservedWaste:num('coUnserved'),plateWaste:num('coPlate'),note:$('coKitchenNote').value};if([x.cooked,x.served,x.consumed,x.unservedWaste,x.plateWaste].every(v=>v===null))throw Error('Enter at least one measured quantity');if(!confirm('Save actual kitchen measurements? This does not deduct raw stock.'))return;await persist(saveService(withSnapshot(book,x.date,regResult),x));status('Kitchen log saved. Stock is unchanged; post raw issues separately.');}
function download(name,content,type='text/csv;charset=utf-8'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function csv(name,h,rows){download(name,csvText([h,...rows]));}
function fresh(){if(!book||bookSignature==='null'||JSON.stringify(listOperationsBooks().find(x=>x.programmeId===book.programmeId)??null)!==bookSignature)throw Error('Reopen current ledger before exporting');return operationsDay(book,$('coDate').value);}
// Standard institutional exports are structured operational data only. Keep
// free-text notes and assumptions in the explicitly sensitive full backup.
function exportField(value){return book.institutional?[]:[value];}
$('coTransactionsCSV').onclick=()=>action(()=>{fresh();csv('operations-transactions.csv',['programme_id','date','transaction_id','food_id','food','type','AP_kg','actual_BDT_per_kg','cost_BDT','balance_kg',...exportField('note')],transactionHistory(book).map(t=>[book.programmeId,t.date,t.id,t.code,t.name,t.kind,t.kg,t.price,t.cost,t.balanceKg,...exportField(t.note)]));});
$('coStockCSV').onclick=()=>action(()=>{const d=fresh();csv('operations-daily-stock.csv',['programme_id','date','food_id','food','planned_AP_kg','known_planned_AP_kg','opening_kg','purchased_kg','issued_kg','raw_stock_waste_kg','closing_kg','purchase_variance_kg','issue_variance_kg','known_cost_BDT','actual_posted_cost_BDT','day_status',...exportField('scientific_assumptions')],d.rows.map(x=>[d.programmeId,d.date,x.code,x.name,x.plannedKg,x.knownPlannedKg,x.openingKg,x.purchasedKg,x.issuedKg,x.rawWasteKg,x.closingKg,x.purchaseVarianceKg,x.issueVarianceKg,x.knownCost,x.cost,d.dayStatus,...exportField((d.snapshot?.warnings||[]).join(' | '))]));});
$('coKitchenCSV').onclick=()=>action(()=>{const d=fresh();csv('operations-kitchen.csv',['programme_id','date','meal','recipe_id','recipe','planned_cooked_kg','actual_cooked_kg','planned_served_kg','actual_served_kg','measured_consumed_kg','unserved_waste_kg','plate_waste_kg','remaining_unserved_kg','total_waste_kg','cooked_variance_kg','served_variance_kg','recorded',...exportField('note'),'day_status',...exportField('scientific_assumptions')],d.services.map(x=>[d.programmeId,d.date,x.slot,x.recipeId,x.recipe,x.plannedCookedKg,x.cooked,x.plannedServedKg,x.served,x.consumed??null,x.unservedWaste,x.plateWaste,x.remaining,x.totalWaste,x.cookedVarianceKg,x.servedVarianceKg,x.recorded,...exportField(x.note),d.dayStatus,...exportField((x.assumptions||[]).join(' | '))]));});
$('coHistoryCSV').onclick=()=>action(()=>{fresh();csv('operations-history.csv',['programme_id','date','plan_captured','missing_meals','planned_dishes','recorded_dishes','transactions','known_cost_BDT','actual_posted_cost_BDT','day_status'],operationsHistory(book).map(x=>[book.programmeId,x.date,x.captured,x.missingMeals,x.plannedDishes,x.recordedDishes,x.transactions,x.knownCost,x.cost,x.dayStatus]));});
$('coBackup').onclick=()=>action(()=>{
 fresh();
 if(book.institutional){
  if(!confirm('Download a sensitive, unencrypted local JSON backup? It may contain cohort counts, detailed plans, recipes and private notes. Save it only where you can keep it private. / সংবেদনশীল, এনক্রিপশনবিহীন JSON ফাইল এই ডিভাইসে নামাবেন? এতে দলের সংখ্যা, পরিকল্পনা, রেসিপি ও ব্যক্তিগত নোট থাকতে পারে। ফাইলটি গোপন রাখুন।')){
   status('Full backup not downloaded. / পূর্ণ ব্যাকআপ ডাউনলোড হয়নি।');return;
  }
  fresh();
 }
 download('operations-'+book.programmeId+'.json',JSON.stringify(book,null,2),'application/json');
});
$('coImport').onclick=async()=>{try{if(childPortal)throw Error('Institutional backup import is not available in the child-scoped panel');const f=$('coImportFile').files[0];if(hasDraft())throw Error('Save or clear pending register entries before importing');if(!f||f.size>5e6)throw Error('Select an operations JSON backup under 5 MB');const next=validateOperationsBook(JSON.parse(await f.text()));if(operationsWorkspaceScope(next)!=='general')throw Error('Only general programme backups may be imported here');const old=listOperationsBooks().find(x=>x.programmeId===next.programmeId);if(old?.institutional)throw Error('Existing institutional history cannot be replaced by import');if(old&&!confirm('Replace the saved ledger for '+old.name+'? Download its backup first.'))return;await commitOperationsBook(next,old??null);attachment=null;currentMode=next.programmeId===getUnifiedProgramme().id;setBook(next);document.dispatchEvent(new CustomEvent('nutriplan:operations-changed',{detail:{programmeId:next.programmeId}}));status('Validated operations backup restored.');}catch(e){status(e.message);}};
$('coCloseDay').onclick=()=>action(()=>saveRegister(true));$('coReopenDay').onclick=()=>action(async()=>{if(hasDraft())throw Error('Save or clear pending stock register entries first');if(confirm('Reopen this day for corrections?'))await persist(setDayClosed(book,$('coDate').value,false));});
$('coCapture').onclick=()=>action(capture);$('coRefreshPlan').onclick=()=>action(async()=>{if(hasDraft())throw Error('Save or clear unposted stock entries first');if(!currentMode||book?.programmeId!==getUnifiedProgramme().id)throw Error('Open current programme first');const date=$('coDate').value;const r=ensureCalculatedProgramme();const snapshot=captureOperationsDay(r,getUnifiedProgramme(),date);if(!confirm('Refresh this date’s provisional plan? Only allowed before actual activity.'))return;await persist(refreshUnrecordedSnapshot(book,snapshot));status('Provisional plan refreshed. No actual records changed.');});$('coOpen').onclick=()=>action(()=>{if(childPortal)throw Error('Select a child book within Child Nutrition');if(hasDraft()&&!confirm('Discard unposted register entries?'))return;const b=listOperationsBooks().find(x=>x.programmeId===$('coBooks').value&&operationsWorkspaceScope(x)==='general');if(!b)throw Error('Select a Population or mixed programme ledger; use Child Nutrition for child-only accounts');currentMode=false;if(attachment?.programmeId!==b.programmeId)attachment=null;setBook(b);status('Saved ledger opened.');});$('coDate').onchange=()=>action(()=>{if(hasDraft()&&!confirm('Discard unposted register entries?')){$('coDate').value=renderedDate;return;}render();});$('coSearch').oninput=()=>action(renderFoods);$('coDish').onchange=renderService;$('coKind').onchange=()=>{$('coPrice').disabled=$('coKind').value!=='purchase';};$('coPost').onclick=()=>action(post);$('coUndo').onclick=()=>action(async()=>{if(hasDraft())throw Error('Save or clear pending stock register entries first');if(book&&confirm('Undo the most recently posted transaction? This changes stock history.')){await persist(undoTransaction(book));status('Last posted transaction removed.');}});$('coKitchenSave').onclick=()=>action(kitchen);$('coHistoryDate').onchange=()=>action(()=>{if(hasDraft()&&!confirm('Discard unposted register entries?'))return;if($('coHistoryDate').value){$('coDate').value=$('coHistoryDate').value;render();}});
window.addEventListener('storage',e=>{if(e.key===OPS_KEY){action(()=>{if(hasDraft()){status('Ledger changed in another tab. Unposted inputs kept; copy them, clear and reopen before posting.');return;}const id=book?.programmeId;setBook(listOperationsBooks().find(x=>x.programmeId===id)||null);status('Operations ledger refreshed after another tab changed it.');});document.dispatchEvent(new CustomEvent('nutriplan:operations-changed',{detail:{programmeId:null}}));}});document.addEventListener('nutriplan:foods-changed',()=>action(renderFoods));
$('coDate').value=today();$('coPrice').disabled=true;
const consume=document.createElement('label'),consumeInput=document.createElement('input');
consume.textContent='Measured consumed kg / মাপা গ্রহণ কেজি (optional) ';consumeInput.id='coConsumed';consumeInput.type='number';consumeInput.min='0';consumeInput.step='any';consume.append(consumeInput);
$('coServed').closest('label').after(consume);
for(const key of EXTENDED_STOCK_KINDS){const o=document.createElement('option');o.value=key;o.textContent=key.replace('-', ' ');$('coKind').append(o);}
action(()=>{library();render();});

document.addEventListener('nutriplan:production-to-operations',e=>action(()=>{if(childPortal)throw Error('Close the child-scoped panel before importing a general kitchen measurement');const x=e.detail;if(hasDraft())throw Error('Save or clear pending stock register entries before transferring kitchen measurements');document.querySelector('[data-view="calendarOperations"]')?.click();$('coDate').value=x.date;openCurrent(false);if(book?.programmeId!==x.programmeId||!day?.services.some(d=>d.slot===x.slot&&d.recipeId===x.recipeId))throw Error('Scheduled dish unavailable in current or historical plan');if((book.closedDays||[]).includes(x.date))throw Error('Reopen closed day before editing measurements');setTab('kitchen');$('coDish').value=dishKey(x.slot,x.recipeId);renderService();$('coCooked').value=x.cookedKg;status('Measured cooked weight copied. Review and Save; no actual stock or kitchen record has been posted.');}));

function withSnapshot(b,date,r){if(!b||b.institutional||b.snapshots.some(s=>s.date===date)||!r?.days.includes(date))return b;return addSnapshot(b,captureOperationsDay(r,getUnifiedProgramme(),date));}
function openCurrent(selectDate=true){if(childPortal)throw Error('Population Planner is not available inside the child-scoped panel');const p=getUnifiedProgramme();if(!p?.groups?.length)throw Error('Calculate Population Planner first');currentMode=true;attachment=null;const stored=listOperationsBooks().find(b=>b.programmeId===p.id);if(stored&&operationsWorkspaceScope(stored)!=='general')throw Error('This ID belongs to untouched historical data. Start a new 3+ programme.');if(selectDate&&(!$('coDate').value||$('coDate').value<p.start||$('coDate').value>p.end))$('coDate').value=calendarSelection().date||p.start;setBook(stored||newScopedGeneralBook(p));}
function hasDraft(){return [...$('coRegister').querySelectorAll('input')].some(el=>el.value.trim()!=='');}
function setTab(v){tab=v;for(const b of $('coTabs').querySelectorAll('[data-co-tab]')){const active=b.dataset.coTab===v;b.classList.toggle('primary',active);b.setAttribute('aria-pressed',String(active));}for(const [k,id] of [['stock','coStockPanel'],['kitchen','coKitchenPanel'],['summary','coOutput']])$(id).classList.toggle('co-tab-hidden',v!==k);}
function inputCell(i,k,disabled,label){return `<input type="number" step="any" min="0" max="1000000000" data-reg-index="${i}" data-reg-field="${k}" aria-label="${esc(label)}" ${disabled?'disabled':''} placeholder="—">`;}
function renderRegister(){const date=$('coDate').value;regRows=registerRows(book,date,regResult);const locked=readOnly()||(book.closedDays||[]).some(d=>d>=date);$('coRegisterNotice').textContent=(regResult?'Current programme food list synchronized. '+(regResult.missing.length?'Menu incomplete: food list may be partial. ':''):'Saved ledger food list only; current programme calculation unavailable. ')+(locked?'Reopen affected closed dates to post. ':'Opening balances reflect recorded transactions; an unclosed prior day may still change.');const html=regRows.map((r,i)=>`<tr><td>${esc(r.name)}<small>${esc(r.code)}</small></td><td>${fmt(r.plannedKg)}${r.plannedKg==null&&r.knownPlannedKg!=null?'<small>Known subtotal '+fmt(r.knownPlannedKg)+'</small>':''}</td><td>${r.openingKg==null?inputCell(i,'opening',locked,'Opening '+r.name):fmt(r.openingKg)}</td><td>${fmt(r.purchasedKg)}<small>New:</small>${inputCell(i,'purchase',locked,'New purchase '+r.name)}</td><td>${fmt(r.issuedKg)}<small>New:</small>${inputCell(i,'issue',locked,'New issue '+r.name)}</td><td>${fmt(r.rawWasteKg)}<small>New:</small>${inputCell(i,'waste',locked,'New waste '+r.name)}</td><td>${inputCell(i,'price',locked,'Actual BDT per kg '+r.name)}</td><td>${fmt(r.closingKg)}</td><td data-reg-closing="${i}">${fmt(r.closingKg)}</td></tr>`).join('');$('coRegister').innerHTML='<table><thead><tr>'+['Food / খাদ্য','Planned AP kg','Opening / শুরুর মজুত','Purchased / ক্রয়','Issued / ব্যবহার','Raw waste / অপচয়','New purchase BDT/kg','Posted balance','Preview closing'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+html+'</tbody></table>';if(!regRows.length)$('coRegisterNotice').textContent+=' No foods yet. Use individual transaction for additional food.';$('coRegisterSave').disabled=locked;$('coRegisterClose').disabled=locked||!day?.snapshot;$('coRegisterClear').disabled=locked;renderRegisterPreview();}
function registerEntries(){const a=regRows.map(r=>({code:r.code}));for(const el of $('coRegister').querySelectorAll('[data-reg-field]')){if(el.validity.badInput)throw Error('Invalid number');a[Number(el.dataset.regIndex)][el.dataset.regField]=el.value.trim()===''?null:Number(el.value);}return a;}
function postedSubtotal(rows,key){const known=rows.filter(r=>r[key]!=null);return known.length?known.reduce((s,r)=>s+r[key],0):null;}
function renderRegisterPreview(){try{const preview=previewRegister(regRows,registerEntries()),totals=stockTotals(preview);for(const [i,r] of preview.entries())$('coRegister').querySelector(`[data-reg-closing="${i}"]`).textContent=fmt(r.previewClosing);$('coRegisterTotals').innerHTML=[['Opening posted kg',totals.opening],['Purchase posted subtotal kg',postedSubtotal(preview,'purchasedKg')],['Issue posted subtotal kg',postedSubtotal(preview,'issuedKg')],['Raw waste posted subtotal kg',postedSubtotal(preview,'rawWasteKg')],['Closing posted kg',totals.closing],['New purchase kg',preview.reduce((s,r)=>s+(r.entry.purchase??0),0)],['New issue kg',preview.reduce((s,r)=>s+(r.entry.issue??0),0)],['New raw waste kg',preview.reduce((s,r)=>s+(r.entry.waste??0),0)],['Preview closing kg',totals.previewClosing]].map(([k,v])=>`<div><small>${k}</small><strong>${fmt(v)}</strong></div>`).join('');$('coRegisterError').textContent='';return true;}catch(e){$('coRegisterError').textContent=e.message;for(const el of $('coRegister').querySelectorAll('[data-reg-closing]'))el.textContent='—';$('coRegisterTotals').replaceChildren();return false;}}
async function saveRegister(close=false){if(currentMode&&regResult&&JSON.stringify(getCalculatedProgramme())!==JSON.stringify(regResult))throw Error('Calendar changed. Reopen current programme and review register before posting.');if(!book)throw Error('Open current programme');if(!renderRegisterPreview())throw Error('Correct register entries first');if(!confirm(close?'Confirm all actual movements (including zero activity) have been recorded and close this date?':'Post these NEW movements to stock?'))return;const date=$('coDate').value;const base=withSnapshot(book,date,regResult);const next=postRegister(base,date,regRows,registerEntries(),()=>crypto.randomUUID(),{close});await persist(next);status(close?'Day closed. Confirmed closing stock carries forward.':'New movements posted. Closing balance updated.');}
function rangeDates(){const d=$('coDate').value,m=$('coRangeMode').value;const add=(x,n)=>new Date(Date.parse(x)+n*86400000).toISOString().slice(0,10);if(m==='custom')return [$('coRangeStart').value,$('coRangeEnd').value];if(m==='day')return [d,d];if(m==='week')return [d,add(d,6)];const first=d.slice(0,7)+'-01',next=new Date(Date.UTC(Number(d.slice(0,4)),Number(d.slice(5,7)),1)).toISOString().slice(0,10);return [first,add(next,-1)];}
function renderRange(){if(!book)throw Error('Open ledger first');const [start,end]=rangeDates();$('coRangeStart').value=start;$('coRangeEnd').value=end;rangeResult=logisticsPeriod(book,start,end);$('coRangeStatus').textContent=`${start} – ${end} · ${rangeResult.closedCount}/${rangeResult.days} dates closed. Movement totals are posted subtotals; open or unrecorded dates are not confirmed zero.`;$('coRangeTable').innerHTML=table(['Food','Opening kg','Purchased posted kg','Issued posted kg','Raw waste posted kg','Closing posted kg','Known cost BDT','Confirmed cost BDT','Complete'],rangeResult.rows.map(r=>[r.name,fmt(r.openingKg),fmt(r.purchasedPostedKg),fmt(r.issuedPostedKg),fmt(r.wastePostedKg),fmt(r.closingPostedKg),fmt(r.knownCost),fmt(r.cost),r.complete?'Yes':'No']));$('coRangeCSV').disabled=bookSignature==='null';}
$('coTabs').onclick=e=>{const b=e.target.closest('[data-co-tab]');if(b)setTab(b.dataset.coTab);};$('coRegister').oninput=renderRegisterPreview;$('coRegisterSave').onclick=()=>action(()=>saveRegister());$('coRegisterClose').onclick=()=>action(()=>saveRegister(true));$('coRegisterClear').onclick=()=>{if(confirm('Clear unsaved entries only?'))renderRegister();};$('coCurrent').onclick=()=>action(()=>{if(!hasDraft()||confirm('Discard unposted entries?'))openCurrent();});$('coRangeCalc').onclick=()=>action(renderRange);for(const id of ['coRangeMode','coRangeStart','coRangeEnd'])$(id).onchange=()=>{rangeResult=null;$('coRangeCSV').disabled=true;$('coRangeTable').replaceChildren();$('coRangeStatus').textContent='Calculate selected period.';};$('coRangeCSV').onclick=()=>action(()=>{fresh();if(!rangeResult)throw Error('Calculate selected period');const r=rangeResult;csv('operations-logistics-period.csv',['programme_id','start','end','days','closed_days','food_id','food','opening_kg','purchased_posted_kg','issued_posted_kg','waste_posted_kg','closing_posted_kg','known_cost_BDT','confirmed_cost_BDT','complete'],r.rows.map(x=>[book.programmeId,r.start,r.end,r.days,r.closedCount,x.code,x.name,x.openingKg,x.purchasedPostedKg,x.issuedPostedKg,x.wastePostedKg,x.closingPostedKg,x.knownCost,x.cost,x.complete]));});
document.addEventListener('nutriplan:before-view-change',e=>{
 if(childPortal&&(pendingWrite||hasDraft())){
  e.preventDefault();
  status('Save or clear the unposted child stock register before leaving. / বের হওয়ার আগে সেভ না করা শিশু মজুত তথ্য সেভ বা পরিষ্কার করুন।');
 }
});
document.addEventListener('nutriplan:view-changed',e=>{
 if(childPortal&&e.detail!=='childNutrition')releaseChildOperationsPortal(childPortal,{show:e.detail==='calendarOperations'});
 if(e.detail==='calendarOperations')action(()=>{if(!hasDraft()){if(book?.institutional)render();else openCurrent();}else status('Unposted register entries retained; save or clear before refreshing.');});
});
const portalHide=['coBooks','coOpen','coCurrent','coCapture','coRefreshPlan','coImportFile','coImport','coUndo','legacyChildArchiveMigration'];
function releaseChildOperationsPortal(scope,{show=false}={}){
 if(childPortal!==scope)return;
 if(hasDraft()&&book?.programmeId===scope.programmeId){
  // A pane repaint can detach the element before lifecycle callbacks. Hold
  // exact unposted text in memory, never store it or expose it in General.
  const fields=new Map([...$('coRegister').querySelectorAll('[data-reg-field]')].filter(x=>x.value!=='').map(x=>[JSON.stringify([regRows[Number(x.dataset.regIndex)]?.code,x.dataset.regField]),x.value]));
  if(childDrafts.size>=4&&!childDrafts.has(scope.programmeId))childDrafts.delete(childDrafts.keys().next().value);
  childDrafts.set(scope.programmeId,{date:$('coDate').value,bookSignature,fields});
 }
 childPortal=null;scope.observer.disconnect();attachment=null;
 for(const [control,display] of scope.hidden)control.style.display=display;
 scope.panel.classList.toggle('view',scope.wasView);
 scope.panel.removeAttribute('data-child-scoped-operations');
 // Its identity and handlers are unchanged; only one canonical panel exists.
 scope.anchor.replaceWith(scope.panel);scope.panel.hidden=!show;
 // The original view must not retain any child programme details after
 // leaving scope, even if General has no configured current programme.
 for(const key of ['coStockTable','coTransactionTable','coServiceTable','coHistoryTable','coRegister','coRegisterTotals','coRegisterError','coRegisterNotice','coRangeTable','coDish','coFood','coHistoryDate','coPlan','coDayStatus','coCost','coDishPlan'])
  $(key)?.replaceChildren();
 for(const key of ['coKg','coPrice','coNote','coSearch','coCooked','coServed','coConsumed','coUnserved','coPlate','coKitchenNote'])$(key).value='';
 setBook(null);
}
export function releaseScopedChildProgrammeOperations(){if(childPortal)releaseChildOperationsPortal(childPortal);}
export function mountChildProgrammeOperationsPortal(host,{programmeId,reviewAttachment=null,date=null}={}){
 if(!host?.isConnected||host.closest('#calendarOperations')||!host.closest('#childNutrition:not([hidden])')||$('childNutritionApp').dataset.childMode!=='group')throw Error('Mount inside the active Child Nutrition Group-based workspace');
 const b=listOperationsBooks().find(x=>x.programmeId===programmeId);
 if(!childAccount(b))throw Error('Only a saved child-only programme or historical child archive can open here');
 if(reviewAttachment&&reviewAttachment.programmeId!==programmeId)throw Error('The review belongs to a different programme');
 if(hasDraft()||pendingWrite)throw Error('Clear existing unposted entries or wait for the active save before attaching a child programme');
 if(childPortal)releaseChildOperationsPortal(childPortal);
 const panel=$('calendarOperations'),anchor=document.createComment('Canonical Calendar Operations portal');
 panel.before(anchor);
 const elements=[...new Set(portalHide.map(id=>{const control=$(id);return control?.closest('label')??control;}).filter(Boolean))];
 const hidden=elements.map(x=>[x,x.style.display]);
 const wasView=panel.classList.contains('view');
 const scope={programmeId,host,panel,anchor,hidden,wasView,observer:null};
 scope.observer=new MutationObserver(()=>{if(!host.isConnected)releaseChildOperationsPortal(scope);});
 childPortal=scope;
 try{
  for(const [control] of hidden)control.style.display='none';
  panel.setAttribute('data-child-scoped-operations','');panel.hidden=false;
  host.append(panel);
  scope.observer.observe(document.body,{childList:true,subtree:true});
  const pending=childDrafts.get(programmeId);
  openInstitutionalOperations(programmeId,{reviewAttachment,date:date??(reviewAttachment?pending?.date:null),show:false});
  if(pending&&reviewAttachment&&pending.bookSignature===bookSignature&&!readOnly()&&pending.date===$('coDate').value){
   for(const el of $('coRegister').querySelectorAll('[data-reg-field]')){
    const saved=pending.fields.get(JSON.stringify([regRows[Number(el.dataset.regIndex)]?.code,el.dataset.regField]));
    if(saved!=null)el.value=saved;
   }
   childDrafts.delete(programmeId);renderRegisterPreview();
   status('Unposted child register draft reopened in this tab. Review before saving.');
  }
 }catch(e){releaseChildOperationsPortal(scope);throw e;}
 return {close:()=>releaseChildOperationsPortal(scope)};
}

// Entry points from approved Population programmes and historical migration.
export function openInstitutionalOperations(programmeId,{reviewAttachment=null,date=null,show=true}={}){
 if(show&&childPortal)releaseChildOperationsPortal(childPortal);
 requirePortalScope(programmeId);
 if(hasDraft())throw Error('Save or clear unposted stock inputs before opening a different ledger');
 const b=listOperationsBooks().find(x=>x.programmeId===programmeId);
 if(!b?.institutional)throw Error('Institutional operations book not found');
 if(!childPortal&&operationsWorkspaceScope(b)!=='general')throw Error('This saved book is outside the General workspace; use the appropriate Child Nutrition or historical export route');
 if(reviewAttachment&&reviewAttachment.programmeId!==programmeId)throw Error('Review belongs to a different inventory account');
 if(show)document.querySelector('[data-view="calendarOperations"]')?.click();
 currentMode=false;attachment=reviewAttachment;
 $('coDate').value=b.snapshots.some(s=>s.date===date)?date:b.snapshots.find(s=>s.date===today())?.date??b.snapshots[0].date;
 setBook(b);setTab('stock');status(b.institutional.kind==='migrated-child'?'Historical archive opened. Original child records unchanged.':'Institutional programme opened in canonical Calendar Operations.');
 return b;
}
export function listScopedOperationsBooks(scope,storage=globalThis.localStorage){
 if(!['child','general','quarantine'].includes(scope))return [];
 return listOperationsBooks(storage).filter(b=>operationsWorkspaceScope(b)===scope).map(b=>({programmeId:b.programmeId,name:b.name,kind:b.institutional?.kind??null}));
}
export function exportQuarantinedOperationsBook(programmeId,{confirmed=false,storage=globalThis.localStorage}={}){
 if(confirmed!==true)throw Error('Confirm export of this sensitive full unencrypted local backup');
 const b=listOperationsBooks(storage).find(x=>x.programmeId===programmeId&&operationsWorkspaceScope(x)==='quarantine');
 if(!b)throw Error('This book is not available as quarantined historical data');
 return JSON.stringify(b,null,2);
}
export function notifyInstitutionalOperationsChanged(programmeId){
 document.dispatchEvent(new CustomEvent('nutriplan:operations-changed',{detail:{programmeId}}));library();
}
