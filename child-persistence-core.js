import {childProgrammeOperations} from './child-programme-adapter.js';
import {newOperationsBook,operationsDay,validateOperationsBook} from './calendar-operations-core.js';
import {postRegister,previewRegister} from './stock-register-core.js';
import {calendarProcurement} from './procurement-calendar-core.js';
import {newChildOperationsBook,reportChildOperations} from './child-operations-core.js';

export const CHILD_OPERATIONS_DB='nutriplan-child-programme-operations';
const STORE='programme-operations', VERSION=1, MAX_BYTES=8_000_000;
const fail=m=>{throw Error(m);};
const ok=(x,m)=>{if(!x)fail(m);};
const own=(o,k)=>Object.hasOwn(o,k);
const array=x=>Array.isArray(x);
const ident=(x,n=100)=>typeof x==='string'&&x.length<=n&&/^[A-Za-z0-9_-]+$/.test(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const qty=(x,max=1e12)=>x===null||(typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max);
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const localDate=()=>{const d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].map((v,i)=>String(v).padStart(i?2:4,'0')).join('-');};
const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const key=(slot,recipeId)=>JSON.stringify([slot,recipeId]);
const unique=(xs,k)=>new Set(xs.map(k)).size===xs.length;
const fields=(x,keys)=>ok(x&&typeof x==='object'&&!array(x)&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k)),'Unexpected operations fields');
const grams=['producedG','servedG','consumedG'];
const stockInputs=['opening','purchase','issue','waste','price'];
const programID=x=>ident(x,76)&&x.startsWith('child_');
const snapshotKeys=['date','dishes','foods'];
const logKeys=['revision','date','slot','recipeId','recordedDate','measured'];
const batchKeys=['revision','date','requestId','ids'];
const archiveKeys=['schema','kind','programmeId','capturedAt','revision','calendar','actuals','stock','stockBatches'];
const reqRe=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function measured(x) {
 fields(x,grams);
 ok(grams.every(k=>qty(x[k])),'Enter measured grams as a number or leave it unrecorded');
 ok([[0,1],[0,2],[1,2]].every(([a,b])=>x[grams[a]]===null||x[grams[b]]===null||x[grams[a]]>=x[grams[b]]),'Produced must be at least served, and served at least consumed');
 ok(grams.some(k=>x[k]!==null),'Enter at least one measurement');
 return Object.fromEntries(grams.map(k=>[k,x[k]]));
}
function bounded(archive){ok(JSON.stringify(archive).length<=MAX_BYTES/3,'Child operations archive exceeds storage limit; split the programme');return archive;}
function calendarDay(book,d){const snapshot=book.calendar.find(x=>x.date===d);ok(snapshot,'Choose a captured child programme date');return snapshot;}
function dishExists(snapshot,slot,recipeId){return snapshot.dishes.some(x=>x.slot===slot&&x.recipeId===recipeId);}
export function validateChildProgrammeArchive(b){
 fields(b,archiveKeys);
 ok(b.schema===VERSION&&b.kind==='child-programme-operations'&&programID(b.programmeId)&&iso(b.capturedAt),'Invalid child operations archive');
 ok(array(b.calendar)&&b.calendar.length>0&&b.calendar.length<=366&&unique(b.calendar,d=>d?.date),'Invalid captured calendar');
 ok(array(b.actuals)&&b.actuals.length<=20000&&array(b.stockBatches)&&b.stockBatches.length<=10000&&Number.isSafeInteger(b.revision)&&b.revision===b.actuals.length+b.stockBatches.length,'Invalid archive revision');
 bounded(b);
 const days=new Map();
 for(const d of b.calendar){
  fields(d,snapshotKeys);
  ok(day(d.date)&&array(d.dishes)&&d.dishes.length>0&&d.dishes.length<=3000&&unique(d.dishes,x=>key(x?.slot,x?.recipeId))&&array(d.foods)&&d.foods.length<=2000&&unique(d.foods,x=>x?.code),'Invalid captured day');
  days.set(d.date,d);
  for(const x of d.dishes){
   fields(x,['slot','recipeId','recipe','plannedServedG','plannedCookedG']);
   ok(ident(x.slot,90)&&ident(x.recipeId,90)&&text(x.recipe,150)&&qty(x.plannedServedG)&&x.plannedServedG!==null&&qty(x.plannedCookedG)&&x.plannedCookedG!==null&&x.plannedCookedG>=x.plannedServedG,'Invalid captured dish');
  }
  for(const x of d.foods){
   fields(x,['code','name','edibleKg','plannedKg','knownKg']);
   ok(text(x.code,150)&&text(x.name,300)&&qty(x.edibleKg)&&qty(x.plannedKg)&&qty(x.knownKg)&&
    (x.plannedKg===null||x.knownKg===x.plannedKg),'Invalid captured planned ingredient');
  }
 }
 const revisions=new Set();
 const revision=n=>{ok(Number.isSafeInteger(n)&&n>0&&n<=b.revision&&!revisions.has(n),'Invalid or duplicate audit revision');revisions.add(n);};
 let lastActual=0;
 for(const a of b.actuals){
  fields(a,logKeys);revision(a.revision);ok(a.revision>lastActual,'Actual audit trail out of order');lastActual=a.revision;
  const d=days.get(a.date);ok(d&&dishExists(d,a.slot,a.recipeId)&&day(a.recordedDate)&&a.recordedDate>=a.date,'Invalid recorded service date or dish');
  measured(a.measured);
 }
 fields(b.stock,['schema','programmeId','name','snapshots','transactions','services','closedDays']);
 validateOperationsBook(b.stock);
 ok(b.stock.programmeId===b.programmeId&&b.stock.name==='Child programme stock'&&!b.stock.snapshots.length&&!b.stock.services.length&&!b.stock.closedDays.length,'Separate child stock account required');
 const batches=new Set(),ids=new Map(b.stock.transactions.map(t=>[t.id,t]));
 let lastBatch=0;
 for(const batch of b.stockBatches){
  fields(batch,batchKeys);revision(batch.revision);ok(batch.revision>lastBatch,'Stock audit trail out of order');lastBatch=batch.revision;
  const d=days.get(batch.date);const foods=d&&new Map(d.foods.map(x=>[x.code,x.name]));
  ok(foods&&reqRe.test(batch.requestId)&&!batches.has(batch.requestId)&&array(batch.ids)&&batch.ids.length>0&&batch.ids.length<=8000,'Invalid stock batch');
  batches.add(batch.requestId);
  for(const [i,id] of batch.ids.entries()){
   const t=ids.get(id);
   ok(id===batch.requestId+'_'+(i+1)&&t?.date===batch.date&&foods.get(t.code)===t.name&&t.note==='Daily stock register','Stock transaction outside reviewed day');
   ids.delete(id);
  }
 }
 ok(ids.size===0,'Stock transaction missing from audit');
 return b;
}
// The canonical adapter rejects forged or changed review objects. Only derived
// operations data is carried over; no child/cohort IDs, registry or health data.
export function captureChildProgrammeArchive(reviewed,{confirmed=false,capturedAt=new Date().toISOString()}={}){
 ok(confirmed===true,'Explicitly confirm saving this reviewed child programme');
 childProgrammeOperations(reviewed);
 const dishesByDay=new Map(reviewed.feedingDays.map(d=>[d,new Map()]));
 for(const {date,slot,recipeId,recipe,served_g,buffer} of reviewed.dishes){
  const slots=dishesByDay.get(date),k=key(slot,recipeId);
  const r=slots.get(k)??{slot,recipeId,recipe,plannedServedG:0,plannedCookedG:0};
  r.plannedServedG+=served_g;r.plannedCookedG+=served_g*(1+buffer/100);slots.set(k,r);
 }
 const calendar=reviewed.feedingDays.map(date=>{
  const proc=calendarProcurement(reviewed,{start:date,end:date});
  return {date,dishes:[...dishesByDay.get(date).values()],
   foods:proc.rows.map(({code,name,edibleKg,grossKg,knownGrossKg,knownLines})=>({code,name,edibleKg,plannedKg:grossKg,knownKg:knownLines?knownGrossKg:null}))};
 });
 return validateChildProgrammeArchive({schema:VERSION,kind:'child-programme-operations',programmeId:reviewed.programmeId,capturedAt,revision:0,
  calendar,actuals:[],stock:newOperationsBook(reviewed.programmeId,'Child programme stock'),stockBatches:[]});
}
export function mergeChildProgrammeCapture(existing,candidate){
 validateChildProgrammeArchive(candidate);
 if(!existing)return candidate;
 validateChildProgrammeArchive(existing);
 ok(existing.programmeId===candidate.programmeId&&eq(existing.calendar,candidate.calendar),'Captured calendar already exists with different values; create a new child programme instead');
 return existing;
}
// Active report only: reproduce the canonical measured weights report without
// exposing health fields or mixing stock operations into actual dish revisions.
export function reportSavedChildProgrammeOperations(archive,reviewed,filters={}){
 validateChildProgrammeArchive(archive);
 mergeChildProgrammeCapture(archive,captureChildProgrammeArchive(reviewed,{confirmed:true}));
 const book=newChildOperationsBook(reviewed);
 const records=archive.actuals.map(({date,slot,recipeId,recordedDate,measured},i)=>({
  key:JSON.stringify([date,slot,recipeId]),revision:i+1,recordedDate,measured:{...measured}
 }));
 return reportChildOperations({...book,records,revision:records.length},reviewed,filters);
}
export function addChildProgrammeActuals(b,input){
 validateChildProgrammeArchive(b);
 const {date,slot,recipeId,expectedRevision,recordedDate,measured:raw}=input??{};
 ok(Number.isSafeInteger(expectedRevision)&&expectedRevision>=0&&expectedRevision<=b.revision,'Invalid expected operations revision');
 ok(dishExists(calendarDay(b,date),slot,recipeId),'Dish is outside the captured programme');
 ok(day(recordedDate)&&recordedDate>=date,'Recording date cannot precede service date');
 const values=measured(raw);
 const last=b.actuals.findLast(x=>x.date===date&&x.slot===slot&&x.recipeId===recipeId);
 if(last?.recordedDate===recordedDate&&eq(last.measured,values))return b;
 ok(expectedRevision===b.revision,'Operations changed; reload before recording');
 const revision=b.revision+1;
 return validateChildProgrammeArchive({...b,revision,actuals:[...b.actuals,{revision,date,slot,recipeId,recordedDate,measured:values}]});
}
export function readChildProgrammeDay(b,date){
 validateChildProgrammeArchive(b);
 const d=calendarDay(b,date),stock=operationsDay(b.stock,date);
 return {...structuredClone(d),revision:b.revision,dishes:d.dishes.map(x=>{
  const actual=b.actuals.findLast(a=>a.date===date&&a.slot===x.slot&&a.recipeId===x.recipeId);
  return {...x,recordedDate:actual?.recordedDate??null,measured:actual?{...actual.measured}:Object.fromEntries(grams.map(k=>[k,null]))};
 }), foods:d.foods.map(x=>({...x,...(stock.rows.find(s=>s.code===x.code)??{openingKg:null,closingKg:null,purchasedKg:null,issuedKg:null,rawWasteKg:null}),plannedKg:x.plannedKg,knownKg:x.knownKg}))};
}
function stockRows(b,date){
 const d=readChildProgrammeDay(b,date);
 const extra=operationsDay(b.stock,date).rows.filter(x=>!d.foods.some(f=>f.code===x.code));
 return [...d.foods,...extra];
}
function cleanStockInput(b,date,entries){
 const day=calendarDay(b,date);const allowed=new Set(day.foods.map(x=>x.code));
 ok(array(entries)&&entries.length>0&&entries.length<=2000&&unique(entries,x=>x?.code),'Choose unique planned ingredients');
 return entries.map(e=>{
  ok(e&&Object.keys(e).every(k=>k==='code'||stockInputs.includes(k))&&allowed.has(e.code),'Only captured ingredients and actual register fields may be posted');
  const x={code:e.code};for(const k of stockInputs){const v=e[k]??null;ok(qty(v,1e9),'Enter actual numeric kilograms or blank');x[k]=v;}
  return x;
 });
}
export function prepareChildStock(b,{date,entries,requestId}={}){
 validateChildProgrammeArchive(b);
 ok(typeof requestId==='string'&&reqRe.test(requestId),'Invalid stock review ID');
 const safe=cleanStockInput(b,date,entries),allRows=stockRows(b,date);
 const rows=previewRegister(allRows,safe).filter(x=>safe.some(e=>e.code===x.code));
 ok(rows.some(r=>r.entry.opening!==null||['purchase','issue','waste'].some(k=>r.entry[k]>0)),'No actual stock movement to review');
 return {kind:'child-stock-preview',programmeId:b.programmeId,date,revision:b.revision,requestId,entries:safe,rows};
}
export function confirmChildStock(b,preview,{confirmed=false}={}){
 validateChildProgrammeArchive(b);
 ok(confirmed===true&&preview?.kind==='child-stock-preview'&&preview.programmeId===b.programmeId,'Explicitly confirm the reviewed stock movements');
 const previous=b.stockBatches.find(x=>x.requestId===preview.requestId);
 if(previous){
  const entries=cleanStockInput(b,preview.date,preview.entries);
  const wanted=entries.flatMap(e=>['opening','purchase','issue','waste'].filter(k=>e[k]!==null&&(k==='opening'||e[k]>0)).map(k=>[e.code,k,e[k],k==='purchase'?e.price:null]));
  const seen=b.stock.transactions.filter(t=>previous.ids.includes(t.id)).map(t=>[t.code,t.kind,t.kg,t.price]);
  ok(previous.date===preview.date&&eq(wanted.sort(),seen.sort()),'This review ID has already been used for a different movement');
  return b;
 }
 ok(preview.revision===b.revision,'Operations changed; review stock again before posting');
 const current=prepareChildStock(b,preview);
 ok(eq(current,preview),'Stock preview was changed; preview and review again');
 let i=0;
 const stock=postRegister(b.stock,preview.date,stockRows(b,preview.date),current.entries,()=>preview.requestId+'_'+(++i));
 const revision=b.revision+1,ids=stock.transactions.slice(b.stock.transactions.length).map(t=>t.id);
 return validateChildProgrammeArchive({...b,revision,stock,stockBatches:[...b.stockBatches,{revision,date:preview.date,requestId:preview.requestId,ids}]});
}

export async function openChildProgrammeLedger(indexedDB=globalThis.indexedDB,{today=localDate,makeId=()=>crypto.randomUUID()}={}){
 ok(indexedDB,'Local programme operations storage is unavailable');
 const db=await new Promise((resolve,reject)=>{
  const r=indexedDB.open(CHILD_OPERATIONS_DB,VERSION);
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'programmeId'});};
  r.onblocked=()=>reject(Error('Close other NutriPlan tabs, then retry operations storage'));
  r.onerror=()=>reject(r.error??Error('Could not open child operations storage'));
  r.onsuccess=()=>resolve(r.result);
 });
 db.onversionchange=()=>db.close();
 const run=(mode,read,apply)=>new Promise((resolve,reject)=>{
  let result,issue;
  const tx=db.transaction(STORE,mode),s=tx.objectStore(STORE),r=read(s);
  tx.oncomplete=()=>resolve(result);
  tx.onerror=tx.onabort=()=>reject(issue??tx.error??Error('Child operations storage did not save'));
  r.onsuccess=()=>{try{result=apply(r.result,s);}catch(e){issue=e;tx.abort();}};
 });
 const get=id=>run('readonly',s=>s.get(id),b=>b?validateChildProgrammeArchive(b):null);
 const update=(id,apply)=>run('readwrite',s=>s.get(id),(b,s)=>{
  const next=apply(b);
  if(next!==b)s.put(next);
  return next;
 });
 const stockPreviews=new WeakMap();
 return {
  close:()=>db.close(),
  list:()=>run('readonly',s=>s.getAll(),rows=>rows.map(validateChildProgrammeArchive).map(b=>({programmeId:b.programmeId,capturedAt:b.capturedAt,revision:b.revision,dates:b.calendar.map(d=>d.date)})).sort((a,b)=>b.capturedAt.localeCompare(a.capturedAt))),
  get,
  saveReviewed:async(reviewed,opts)=>{
   const candidate=captureChildProgrammeArchive(reviewed,opts);
   return update(candidate.programmeId,(existing)=>mergeChildProgrammeCapture(existing,candidate));
  },
  saveActuals:async(id,input)=>{
   ok(day(input?.recordedDate)&&input.recordedDate<=today(),'Future measurements cannot be recorded');
   const draft=structuredClone(input);
   return update(id,b=>{ok(b,'Save the reviewed programme first');return addChildProgrammeActuals(b,draft);});
  },
  previewStock:async(id,input)=>{
   ok(day(input?.date)&&input.date<=today(),'Future stock movements cannot be posted');
   const clean=structuredClone(input);
   const b=await get(id);ok(b,'Save the reviewed programme first');
   const p=prepareChildStock(b,{...clean,requestId:makeId()});stockPreviews.set(p,JSON.stringify(p));return p;
  },
  saveStock:async(preview,opts={})=>{
   ok(preview&&stockPreviews.get(preview)===JSON.stringify(preview),'Preview and review these movements in this session');
   const draft=structuredClone(preview),confirmed=opts.confirmed===true;
   return update(draft.programmeId,b=>{ok(b,'Save the reviewed programme first');return confirmChildStock(b,draft,{confirmed});});
  }
 };
}
