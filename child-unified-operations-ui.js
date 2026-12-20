import {openChildProgrammeLedger,readChildProgrammeDay} from './child-persistence-core.js';
import {
 confirmChildArchiveMigration,getInstitutionalReviewPlan,prepareChildInstitutionalReview,prepareMixedInstitutionalReview,
 previewChildArchiveMigration,reattachInstitutionalReview,saveInstitutionalReview
} from './child-unified-operations-core.js';
import {openInstitutionalOperations,notifyInstitutionalOperationsChanged} from './calendar-operations-ui.js';

function el(tag,label){const node=document.createElement(tag);if(label!==undefined)node.textContent=label;return node;}
function button(label,run){
 const b=el('button',label);b.type='button';b.className='secondary';b.addEventListener('click',run);return b;
}
function table(headers,rows){
 const area=el('div');area.style.overflowX='auto';const grid=el('table'),top=el('thead'),line=el('tr'),body=el('tbody');
 for(const s of headers){const h=el('th',s);h.scope='col';line.append(h);}top.append(line);
 for(const values of rows){const tr=el('tr');for(const value of values)tr.append(el('td',String(value??'—')));body.append(tr);}
 grid.append(top,body);area.append(grid);return area;
}
const defaultLedger=()=>openChildProgrammeLedger();
const formWindow=x=>x.start?x.start+(x.start===x.end?'':' — '+x.end):'';
let legacyLedger;
const getLegacy=()=>legacyLedger??=(defaultLedger().catch(e=>{legacyLedger=null;throw e;}));

/** Preview only. Never opens or writes another institutional/procurement ledger on mount. */
export async function mountLegacyChildArchiveMigration(host,{lang='en',ledger=null,storage=globalThis.localStorage,onOpen=openInstitutionalOperations}={}){
 const bn=lang==='bn',t=(en,bangla)=>bn?bangla:en,contents=el('div'),status=el('p');
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const tell=s=>{status.textContent=s;};
 host.replaceChildren(el('h3',t('Old child programme archives','শিশু কর্মসূচির পুরোনো আর্কাইভ')),
  el('p',t('See original saved plans and preview a historical migration. It does not copy any child records or join stock accounts. The source is kept unchanged.','পুরোনো সেভ করা পরিকল্পনা দেখুন এবং ঐতিহাসিক ডাটা স্থানান্তরের আগে যাচাই করুন। শিশুর ব্যক্তিগত রেকর্ড কপি বা মজুত একত্র করা হবে না। উৎস অপরিবর্তিত থাকবে।')),status,contents);
 const action=fn=>async ev=>{
  const b=ev?.currentTarget;if(b instanceof HTMLButtonElement)b.disabled=true;
  try{await fn();}catch(e){tell(t('No change: ','কিছু বদলায়নি: ')+String(e?.message??e));}finally{if(b instanceof HTMLButtonElement)b.disabled=false;}
 };
 try{
  ledger??=await getLegacy();const archives=await ledger.list();
  if(!host.isConnected)return;
  if(!archives.length)return tell(t('No old child programme archives on this browser.','এই ব্রাউজারে শিশু কর্মসূচির পুরোনো আর্কাইভ নেই।'));
  const select=el('select'),lead=el('option',t('Choose an archive','একটি আর্কাইভ বেছে নিন'));lead.value='';select.append(lead);
  for(const x of archives){
   const opt=el('option',formWindow({start:x.dates[0],end:x.dates.at(-1)})+' · '+x.programmeId);
   opt.value=x.programmeId;select.append(opt);
  }
  const label=el('label',t('Saved programme ','সেভ করা কর্মসূচি ')),previewArea=el('div');label.append(select);contents.append(label,previewArea);
  const render=action(async()=>{
   const current=select.value;previewArea.replaceChildren();tell('');if(!current)return;
   const archive=await ledger.get(current);
   if(select.value!==current||!host.isConnected)return;
   if(!archive)throw Error(t('Archive not found','আর্কাইভ পাওয়া যায়নি'));
   function renderDate(d,target){
    const historical=readChildProgrammeDay(archive,d),g=x=>x===null?t('Unknown','অজানা'):x;
    target.replaceChildren(table([t('Meal','বেলা'),t('Dish','পদ'),t('Planned cooked g','পরিকল্পিত রান্না গ্রাম'),
     t('Produced g','বাস্তব রান্না গ্রাম'),t('Served g','পরিবেশন গ্রাম'),t('Consumed g','গ্রহণ গ্রাম')],
    historical.dishes.map(x=>[x.slot,x.recipe,x.plannedCookedG,g(x.measured.producedG),g(x.measured.servedG),g(x.measured.consumedG)])),
    table([t('Ingredient','উপকরণ'),t('Planned kg','পরিকল্পিত কেজি'),t('Posted issue kg','ব্যবহার কেজি'),t('Closing kg','শেষ মজুত কেজি')],
    historical.foods.map(x=>[x.name,g(x.plannedKg),g(x.issuedKg),g(x.closingKg)])));
   }
   const dateSelect=el('select'),dateLabel=el('label',t('Service date ','পরিবেশনের তারিখ ')),report=el('div'),migration=el('div');
   for(const d of archive.calendar){const opt=el('option',d.date);opt.value=d.date;dateSelect.append(opt);}
   dateLabel.append(dateSelect);dateSelect.addEventListener('change',action(()=>renderDate(dateSelect.value,report)));renderDate(dateSelect.value,report);
   const previewButton=button(t('Preview archive migration','স্থানান্তরের আগে যাচাই করুন'),action(()=>{
    const p=previewChildArchiveMigration(archive,{storage});
    migration.replaceChildren(el('p',t('Source programme ID','উৎস কর্মসূচির আইডি')+': '+p.programmeId),
     el('p',t('Dates / actual revisions / stock entries','দিন / মাপের সংস্করণ / মজুত লেনদেন')+': '+[p.sourceDates.length,p.actualRevisions,p.stockEntries].join(' / ')));
    if(!p.canMigrate){migration.append(el('p',t('This ID is already in use. No stock can be merged or replaced.','এই আইডি আগেই ব্যবহৃত। মজুত একত্র বা প্রতিস্থাপন করা যাবে না।')));return;}
    if(p.alreadyMigrated){migration.append(button(t('Open historical ledger','ঐতিহাসিক খাতা খুলুন'),action(()=>onOpen(p.programmeId))));return;}
    migration.append(el('p',t('The canonical copy is read-only and preserves the old ID. Original records and all other stock books remain intact.','কপি শুধু দেখার জন্য; পুরোনো আইডি থাকবে। আদি রেকর্ড ও অন্য মজুতের খাতা অক্ষত থাকবে।')),
     button(t('Confirm historical migration','ঐতিহাসিক স্থানান্তর নিশ্চিত করুন'),action(async()=>{
      if(select.value!==current||!host.isConnected||!migration.isConnected)throw Error(t('Archive selection changed','আর্কাইভ নির্বাচন বদলেছে'));
      const b=await confirmChildArchiveMigration(p,{confirmed:true,storage,readOriginal:id=>ledger.get(id)});
      notifyInstitutionalOperationsChanged(b.programmeId);
      tell(t('Historical copy ready. Source unchanged.','ঐতিহাসিক কপি তৈরি হয়েছে। উৎস বদলায়নি।'));
      migration.replaceChildren(button(t('Open historical ledger','ঐতিহাসিক খাতা খুলুন'),action(()=>onOpen(b.programmeId))));
     })));
   }));
   previewArea.replaceChildren(dateLabel,report,previewButton,migration);
  });
  select.addEventListener('change',render);
 }catch(e){tell(t('Cannot open archive library. ','আর্কাইভ খোলা যায়নি। ')+String(e?.message??e));}
}

function prepare(input){
 return input.kind==='mixed'?prepareMixedInstitutionalReview(input):prepareChildInstitutionalReview(input);
}
/** Call only from an explicit, verified review/transfer control, not an observed event alone. */
export async function transferReviewedInstitutionalOperations(input,{confirmed=false,verifyCurrent,storage=globalThis.localStorage,open=true}={}){
 const review=prepare(input);
 const result=await saveInstitutionalReview(review,{confirmed,verifyCurrent,storage});
 notifyInstitutionalOperationsChanged(result.book.programmeId);
 if(open)openInstitutionalOperations(result.book.programmeId,{reviewAttachment:result.attachment});
 return result;
}
export async function reopenReviewedInstitutionalOperations(input,{confirmed=false,verifyCurrent,storage=globalThis.localStorage,open=true}={}){
 const review=prepare(input),result=await reattachInstitutionalReview(review,{confirmed,verifyCurrent,storage});
 if(open)openInstitutionalOperations(result.book.programmeId,{reviewAttachment:result.attachment});
 return result;
}
export {getInstitutionalReviewPlan};
