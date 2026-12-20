import {
 captureChildProgrammeArchive,mergeChildProgrammeCapture,openChildProgrammeLedger,readChildProgrammeDay
} from './child-persistence-core.js';

let pending;
function getLedger(){
 return pending??=(openChildProgrammeLedger().catch(err=>{pending=null;throw err;}));
}
function el(tag,label){
 const e=document.createElement(tag);if(label!==undefined)e.textContent=label;return e;
}
function add(p,...xs){p.append(...xs);return p;}
function button(label,fn){
 const b=el('button',label);b.type='button';b.className='btn secondary';b.addEventListener('click',fn);return b;
}
function option(value,label){const o=el('option',label);o.value=value;return o;}
function label(name,control){return add(el('label'),el('span',name+' '),control);}
function number(name){
 const input=el('input');input.name=name;input.type='number';input.min='0';input.step='any';input.inputMode='decimal';return input;
}
function amount(field){
 if(!field.validity.valid)throw Error('Enter a valid non-negative quantity');
 return field.value===''?null:field.valueAsNumber;
}
function table(headers,rows){
 const wrap=el('div');wrap.className='cn-table-wrap';wrap.style.overflowX='auto';
 const t=el('table'),thead=el('thead'),tr=el('tr'),body=el('tbody');
 for(const s of headers){const th=el('th',s);th.scope='col';tr.append(th);}
 thead.append(tr);
 for(const r of rows){const line=el('tr');for(const cell of r)line.append(el('td',String(cell)));body.append(line);}
 return add(wrap,add(t,thead,body));
}
const today=()=>{const d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].map((v,i)=>String(v).padStart(i?2:4,'0')).join('-');};
const dishKey=x=>JSON.stringify([x.slot,x.recipeId]);
const fields=['producedG','servedG','consumedG'];

/** Async, isolated DOM mount. Pass a fresh-review callback that rechecks the registry and recipe inputs. */
export async function mountChildProgrammeOperations(host,{lang='en',reviewed=null,getFreshReview=null,onArchiveChange=null,ledger=null}={}){
 const bn=lang==='bn',t=(en,bangla)=>bn?bangla:en;
 const nf=new Intl.NumberFormat(bn?'bn-BD':'en',{maximumFractionDigits:3});
 const fmt=x=>x===null||x===undefined?t('Unknown','অজানা'):nf.format(x);
 const mealNames={breakfast:t('Breakfast','সকাল'),lunch:t('Lunch','দুপুর'),snack:t('Snack','নাশতা'),dinner:t('Dinner','রাত')};
 const meal=x=>mealNames[x]??x;
 const status=el('p');status.role='status';status.setAttribute('aria-live','polite');
 const content=el('div');
 host.replaceChildren(el('h3',t('Saved child calendar & stock','শিশু কর্মসূচির সেভ করা ক্যালেন্ডার ও মজুত')),
  el('p',t('Saved on this browser only. After a reload, saved plans and historical entries are read-only. The child stock account is separate from Meal Planner. The figures are programme totals, not individual intake. No child details are stored here; do not use personal information in recipe names.','এগুলো শুধু এই ব্রাউজারে সেভ হয়। ট্যাব রিলোডের পর সেভ করা হিসাব শুধু দেখা যায়। শিশু কর্মসূচির মজুত মিল প্ল্যানার থেকে আলাদা। সংখ্যাগুলো কর্মসূচির মোট হিসাব, কোনো শিশুর ব্যক্তিগত খাবার গ্রহণ নয়। রেসিপির নামে ব্যক্তিগত তথ্য লিখবেন না।')),status,content);
 const tell=s=>{status.textContent=s;};
 const guarded=fn=>async e=>{
  const b=e?.currentTarget;if(b)b.disabled=true;
  try{await fn();}catch(err){
   tell(t('Not saved: ','সেভ হয়নি: ')+String(err?.message??err));
  }finally{if(b)b.disabled=false;}
 };
 try{ledger??=await getLedger();}catch(err){tell(t('This browser could not open local programme storage. ','এই ব্রাউজারে কর্মসূচির লোকাল স্টোর খোলা যায়নি। ')+String(err?.message??err));return;}
 let selected=reviewed?.programmeId??'',selectedDate='',version=0;
 const canWrite=()=>!!reviewed&&typeof getFreshReview==='function';
 async function fresh(archive=null){
  if(!canWrite())throw Error(t('A fresh approved programme is required','হালনাগাদ পর্যালোচিত কর্মসূচি প্রয়োজন'));
  const active=await getFreshReview();
  if(active!==reviewed||!active||!host.isConnected)throw Error(t('The active plan changed; calculate and review again','চলতি পরিকল্পনা বদলেছে; আবার হিসাব ও পর্যালোচনা করুন'));
  if(archive)mergeChildProgrammeCapture(archive,captureChildProgrammeArchive(active,{confirmed:true}));
  return active;
 }
 async function redraw(){
  const token=++version,archives=await ledger.list();
  if(token!==version)return;
  const parts=[];
  if(canWrite()){
   parts.push(button(t('Save reviewed calendar locally','পর্যালোচিত ক্যালেন্ডার এই ব্রাউজারে সেভ করুন'),guarded(async()=>{
    const active=await fresh();
    const book=await ledger.saveReviewed(active,{confirmed:true});
    selected=book.programmeId;selectedDate='';await redraw();
    tell(t('Reviewed calendar saved. No stock movements were made.','পর্যালোচিত ক্যালেন্ডার সেভ হয়েছে। মজুতে কোনো লেনদেন হয়নি।'));
   })));
  }
  if(!archives.length){parts.push(el('p',t('No saved child programme yet.','এখনও কোনো শিশু কর্মসূচি সেভ করা হয়নি।')));content.replaceChildren(...parts);return;}
  if(!archives.some(x=>x.programmeId===selected))selected=archives[0].programmeId;
  const select=el('select');
  for(const x of archives){
   const start=x.dates[0],end=x.dates.at(-1),r=start===end?start:start+' — '+end;
   select.append(option(x.programmeId,r+' · '+x.capturedAt.slice(0,10)+' · #'+x.programmeId.slice(-6)));
  }
  select.value=selected;
  select.addEventListener('change',guarded(async()=>{selected=select.value;selectedDate='';tell('');await redraw();}));
  const book=await ledger.get(selected);
  if(token!==version)return;
  if(!book){content.replaceChildren(...parts);return;}
  if(!book.calendar.some(x=>x.date===selectedDate))selectedDate=book.calendar[0].date;
  const dates=el('select');book.calendar.forEach(x=>dates.append(option(x.date,x.date)));dates.value=selectedDate;
  dates.addEventListener('change',guarded(async()=>{selectedDate=dates.value;tell('');await redraw();}));
  parts.push(add(el('div'),label(t('Saved plan','সেভ করা পরিকল্পনা'),select),label(t('Service date','পরিবেশনের তারিখ'),dates)));
  const d=readChildProgrammeDay(book,selectedDate);
  parts.push(el('h4',t('Menu and measured weights','মেনু ও মাপা ওজন')));
  parts.push(table(
   [t('Meal','বেলা'),t('Dish','পদ'),t('Planned cooked (g)','পরিকল্পিত রান্না (গ্রাম)'),t('Planned served (g)','পরিকল্পিত পরিবেশন (গ্রাম)'),
    t('Cooked (g)','রান্না (গ্রাম)'),t('Served (g)','পরিবেশন (গ্রাম)'),t('Consumed (g)','খাবার গ্রহণ (গ্রাম)')],
   d.dishes.map(x=>[meal(x.slot),x.recipe,fmt(x.plannedCookedG),fmt(x.plannedServedG),...fields.map(k=>fmt(x.measured[k]))])));
  parts.push(el('h4',t('Raw stock register (kg)','কাঁচামালের মজুত (কেজি)')));
  parts.push(table(
   [t('Ingredient','উপকরণ'),t('Planned purchase','পরিকল্পিত কেনা'),t('Opening','শুরুর মজুত'),t('Purchased','কেনা হয়েছে'),
    t('Issued','রান্নার জন্য দেওয়া'),t('Raw waste','কাঁচামালের অপচয়'),t('Closing','শেষের মজুত')],
   d.foods.map(x=>[x.name,...['plannedKg','openingKg','purchasedKg','issuedKg','rawWasteKg','closingKg'].map(k=>fmt(x[k]))])));
  const isActive=canWrite()&&selected===reviewed.programmeId&&d.date<=today();
  if(!isActive){
   parts.push(el('p',t('Saved snapshot is read-only unless its current inputs are reviewed in this session. Future dates cannot receive actuals.','এই সেশনে চলতি ইনপুট পর্যালোচনা না করলে সেভ করা তথ্য শুধু দেখা যাবে। ভবিষ্যতের তারিখে বাস্তব হিসাব যোগ করা যাবে না।')));
  }else{
   const actualSection=el('fieldset'),dish=el('select'),stockPanel=el('fieldset'),ingredient=el('select');
   d.dishes.forEach(x=>dish.append(option(dishKey(x),meal(x.slot)+' · '+x.recipe)));
   const actualFields=Object.fromEntries(fields.map(k=>[k,number(k)]));
   const fillActual=()=>{
    const current=d.dishes.find(x=>dishKey(x)===dish.value).measured;
    for(const k of fields)actualFields[k].value=current[k]??'';
   };
   fillActual();dish.addEventListener('change',fillActual);
   add(actualSection,el('legend',t('Record separate measured weights (g)','মাপা ওজন আলাদা করে লিখুন (গ্রাম)')),label(t('Dish','পদ'),dish),
    label(t('Cooked','রান্না'),actualFields.producedG),label(t('Served','পরিবেশন'),actualFields.servedG),label(t('Consumed','খাবার গ্রহণ'),actualFields.consumedG),
    button(t('Save measured weights','মাপা ওজন সেভ করুন'),guarded(async()=>{
     const [slot,recipeId]=JSON.parse(dish.value),measured=Object.fromEntries(fields.map(k=>[k,amount(actualFields[k])]));
     await fresh(book);
     await ledger.saveActuals(book.programmeId,{date:d.date,slot,recipeId,expectedRevision:book.revision,recordedDate:today(),measured});
     await redraw();tell(t('Measured weights saved. Blank still means unknown.','মাপা ওজন সেভ হয়েছে। ফাঁকা মান এখনও অজানা।'));
    })));
   parts.push(actualSection);
   if(d.foods.length){
    const pos={opening:t('Opening kg (once; enter zero if none)','শুরুর মজুত কেজি (একবার; না থাকলে শূন্য লিখুন)'),purchase:t('Purchased kg','কেনা কেজি'),issue:t('Issued kg','রান্নার জন্য দেওয়া কেজি'),waste:t('Raw waste kg','কাঁচামালের অপচয় কেজি'),price:t('Actual price BDT/kg (optional)','প্রকৃত দাম টাকা/কেজি (ঐচ্ছিক)')};
    const input=Object.fromEntries(Object.keys(pos).map(k=>[k,number(k)])),reviewBox=el('div');
    d.foods.forEach(x=>ingredient.append(option(x.code,x.name)));
    const clear=()=>reviewBox.replaceChildren();
    for(const c of [ingredient,...Object.values(input)])c.addEventListener('input',clear);
    add(stockPanel,el('legend',t('Record actual stock movement','মজুতের বাস্তব লেনদেন লিখুন')),label(t('Ingredient','উপকরণ'),ingredient),
     ...Object.keys(pos).map(k=>label(pos[k],input[k])),
     button(t('Review stock movement','মজুত লেনদেন পর্যালোচনা করুন'),guarded(async()=>{
      await fresh(book);
      const p=await ledger.previewStock(book.programmeId,{date:d.date,entries:[{code:ingredient.value,...Object.fromEntries(Object.keys(pos).map(k=>[k,amount(input[k])]))}]});
      if(p.revision!==book.revision)throw Error(t('Operations changed; reopen this date and review again','মজুত বদলেছে; তারিখ আবার খুলে পর্যালোচনা করুন'));
      const r=p.rows[0];
      reviewBox.replaceChildren(el('p',r.name+' · '+d.date),table([t('Movement','লেনদেন'),t('Value','মান')],
       [...Object.keys(pos).map(k=>[pos[k],fmt(r.entry[k])]),[t('Closing after posting (kg)','সেভের পর শেষ মজুত (কেজি)'),fmt(r.previewClosing)]]),
       button(t('Confirm and post actual stock','নিশ্চিত করে মজুত লেনদেন সেভ করুন'),guarded(async()=>{
        await fresh(book);if(!reviewBox.isConnected||!reviewBox.firstChild)throw Error(t('Review was cleared','পর্যালোচনা বাতিল হয়েছে'));
        await ledger.saveStock(p,{confirmed:true});await redraw();tell(t('Confirmed stock movement posted to child stock only.','নিশ্চিত লেনদেন শুধু শিশু কর্মসূচির মজুতে সেভ হয়েছে।'));
       })));
     })),reviewBox);
    parts.push(stockPanel);
   }
  }
  content.replaceChildren(...parts);
  if(typeof onArchiveChange==='function'&&host.isConnected)onArchiveChange(structuredClone(book));
 }
 try{await redraw();}catch(err){tell(t('Unable to show saved operations: ','সেভ করা হিসাব দেখানো যায়নি: ')+String(err?.message??err));}
}
