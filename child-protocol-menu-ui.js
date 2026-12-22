import {childAge,childToday,childFeedingBand} from './child-age-core.js';
import {childDietEligibility,DIET_PLAN_SAFETY_FIELDS,dietPlanDate} from './child-diet-core.js';
import {buildChildProtocolMenu} from './child-protocol-menu-core.js';

const safetyLabels={
 chewingDifficulty:['Chewing difficulty','চিবাতে অসুবিধা'],swallowingConcern:['Swallowing concern','গিলতে অসুবিধা'],
 textureConcern:['Difficulty with food texture','খাবারের গঠনে অসুবিধা'],allergy:['Reported food allergy','খাবারে অ্যালার্জি'],
 intolerance:['Reported intolerance','খাবার সহ্য না হওয়া'],vomiting:['Vomiting','বমি'],diarrhoea:['Diarrhoea','ডায়রিয়া'],illness:['Current illness','বর্তমান অসুস্থতা']
};
const reasons={
 'urgent-referral':['Do not use an automatic chart. Seek in-person assessment now.','স্বয়ংক্রিয় চার্ট ব্যবহার করবেন না। এখনই সরাসরি স্বাস্থ্যসেবা নিন।'],
 'review-needed':['Open the latest visit and review any referral before generating a chart.','চার্ট তৈরির আগে সর্বশেষ সাক্ষাৎ ও রেফারাল যাচাই করুন।'],
 'feeding-status-unknown':['Record the current milk-feeding status for this age.','এই বয়সে বর্তমানে দুধ খাওয়ানোর তথ্য নথিভুক্ত করুন।'],
 'feeding-safety-review':['Check all feeding safety answers and the recorded allergy profile. If any concern is present, consult a health worker first.','খাওয়ানোর নিরাপত্তার উত্তর ও অ্যালার্জির নথি যাচাই করুন। কোনো সমস্যা থাকলে আগে স্বাস্থ্যকর্মীর সঙ্গে কথা বলুন।'],
 'unknown-or-outside-age':['This chart requires exact age from 6 to 59 completed months.','চার্ট তৈরির জন্য বয়স সঠিকভাবে ৬–৫৯ পূর্ণ মাসের মধ্যে হতে হবে।'],
  'breastfeeding-scope-not-supported':['The verified infant schedule covers breastfed children. Ask a health worker for a suitable non-breastfed plan.','যাচাই করা এই পরিপূরক মেনু বুকের দুধ খাওয়া শিশুর জন্য। বুকের দুধ না খেলে উপযুক্ত পরিকল্পনার জন্য স্বাস্থ্যকর্মীর সঙ্গে কথা বলুন।'],
 'stage-crossing':['This week crosses an age-group boundary. Choose the one-day chart and reassess the new stage separately.','এই সপ্তাহে বয়সের ধাপ বদলাচ্ছে। এক দিনের চার্ট বেছে পরের ধাপ আলাদা করে দেখুন।']
};
export function mountChildProtocolMenu(host,{lang='bn',initial,getFresh,onReferral,onProfile,onReport,onCurrentPreview}={}){
 const doc=host.ownerDocument,t=(en,bn)=>lang==='bn'?bn:en;
 const tx=v=>typeof v==='string'?v:v?.[lang]??v?.en??'';
 const n=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const add=(p,...xs)=>{p.append(...xs);return p;};
 const btn=(name,fn)=>{const b=n('button',name);b.type='button';b.addEventListener('click',fn);return b;};
 const num=v=>typeof v==='number'?new Intl.NumberFormat(lang==='bn'?'bn-BD':'en',{maximumFractionDigits:1}).format(v):'';
 const status=n('p');status.setAttribute('role','status');
 const controls=n('div'),out=n('div');out.dataset.childProtocolOutput='';
 const safety=n('fieldset');safety.append(n('legend',t('Current feeding safety','খাওয়ানোর নিরাপত্তা')));
 const questions=n('div');questions.className='cn-fields';
 const choices={};
 for(const key of DIET_PLAN_SAFETY_FIELDS){
  const s=n('select');s.name=key;
  for(const [value,label] of [['unknown',t('Not checked','যাচাই হয়নি')],['no',t('Not reported','জানানো হয়নি')],['yes',t('Reported','আছে')]])s.append(Object.assign(n('option',label),{value}));
  s.value=initial?.context?.[key]??'unknown';
  choices[key]=s;
  questions.append(add(n('label'),n('span',t(...safetyLabels[key])),s));
 }
 safety.append(questions);
 const amount=n('select');amount.setAttribute('aria-label',t('Number of chart days','চার্টের দিনের সংখ্যা'));
 for(const [v,label] of [[1,t('One day','এক দিন')],[7,t('Seven days','সাত দিন')]])amount.append(Object.assign(n('option',label),{value:String(v)}));
 const instructions=n('p',t('A new menu from Bangladesh guidance, not a repeat of yesterday’s intake. Choose alternatives before printing. Review ingredients and texture before serving.','বাংলাদেশের নির্দেশিকা থেকে নতুন মেনু, আগের দিনের খাবারের পুনরাবৃত্তি নয়। প্রিন্টের আগে চাইলে বিকল্প বেছে নিন। পরিবেশনের আগে উপকরণ ও খাবারের গঠন যাচাই করুন।'));
 const goBack=btn(t('Back to the child’s report','শিশুর রিপোর্টে ফিরুন'),()=>onReport?.());
 const fix=btn(t('Review allergy history','অ্যালার্জির তথ্য দেখুন'),()=>onProfile?.());
 const refer=btn(t('Open referral and follow-up','রেফারাল ও ফলোআপ খুলুন'),()=>onReferral?.());
 const generate=btn(t('Generate a new diet chart','নতুন ডায়েট চার্ট তৈরি করুন'),()=>run());
 generate.dataset.generateChildProtocol='';
 const print=btn(t('Print this chart','এই চার্ট প্রিন্ট করুন'),()=>run({print:true}));print.hidden=true;
 const menuButtons=add(n('div'),goBack,fix,refer);menuButtons.className='cn-actions';
 host.replaceChildren(instructions,menuButtons,status,controls,out);
 controls.append(safety,add(n('label'),n('span',t('Chart duration','চার্টের সময়সীমা')),amount),add(n('div'),generate,print));
 let current=null,picks=new Map(),epoch=0;
 controls.addEventListener('change',()=>{++epoch;current=null;picks.clear();out.replaceChildren();print.hidden=true;status.textContent='';});
 function safeContext(fresh){
  const ctx={...fresh.context};
  for(const [k,s] of Object.entries(choices)){
   // Newly answered safety questions can complete missing observations, never
   // cancel a positive concern in the saved recall or visit.
   ctx[k]=ctx[k]==='yes'||s.value==='yes'?'yes':s.value==='no'?'no':ctx[k]??'unknown';
  }
  return ctx;
 }
 function create(fresh){
  const day=childToday(), context=safeContext(fresh);
  const safety=childDietEligibility({...fresh,context,today:day});
  if(!safety.allowed)return {status:safety.reason};
  const age=childAge(fresh.assessment,{today:day}), days=Number(amount.value);
  const dates=Array.from({length:days},(_,i)=>dietPlanDate(day,i));
  const currentBand=childFeedingBand(age.completedMonths);
  if(dates.some(date=>childFeedingBand(childAge({...fresh.assessment,assessmentDate:date},{today:date}).completedMonths)!==currentBand))return {status:'stage-crossing'};
  const sourceMenu=buildChildProtocolMenu({ageMonths:age.completedMonths,breastfeeding:fresh.assessment.breastFeeding,knownAllergens:fresh.knownAllergens,state:fresh.state});
  return sourceMenu.status==='illustrative'?{status:'ready',age:age.completedMonths,dates,menu:sourceMenu}:sourceMenu;
 }
 function choiceIndex(day,slot,pos){
  const k=day+'|'+slot.id, saved=picks.get(k);
  return saved===undefined?(day+pos)%slot.options.length:slot.options.findIndex(x=>x.id===saved);
 }
 function render(data,interactive=true){
  const article=n('article');
  article.dataset.childProtocolChart='';
  article.append(n('h2',t('New age-appropriate diet chart','বয়স-উপযোগী নতুন ডায়েট চার্ট')),
   n('p',t('Illustrative menu for review, not a clinical prescription or a target the child must finish.','পর্যালোচনার জন্য উদাহরণ মেনু। এটি চিকিৎসার নির্দেশ বা শেষ করতেই হবে এমন পরিমাণ নয়।')),
   n('p',t('Age at visit: ','সাক্ষাতের বয়স: ')+num(data.age)+t(' months · ',' মাস · ')+tx(data.menu.source?.title)+' '+(data.menu.source?.section??'')));
  for(const item of data.menu.notes??[])article.append(n('p',tx(item)));
  for(const [di,date] of data.dates.entries()){
   const section=n('section');section.append(n('h3',t('Day ','দিন ')+num(di+1)+' · '+date));
   const tb=n('table');tb.className='cn-table';
   tb.append(add(n('thead'),add(n('tr'),...[
    t('Meal','বেলা'),t('Food to offer','যে খাবার দেওয়া যায়'),t('Preparation / ingredients','প্রস্তুতি / উপকরণ')
   ].map(x=>{const th=n('th',x);th.scope='col';return th;}))));
   const b=n('tbody');
   for(const [pos,slot] of data.menu.slots.entries()){
    const chosen=slot.options[choiceIndex(di,slot,pos)]??slot.options[0];
    const prep=n('td');
    if(chosen){
     if(chosen.texture||chosen.preparation)prep.append(n('p',tx(chosen.texture??chosen.preparation)));
     const list=n('ul');for(const item of chosen.ingredients??[])list.append(n('li',tx(item.label)+(Number.isFinite(item.grams)?' · '+num(item.grams)+t(' g raw ingredient',' গ্রাম কাঁচা উপকরণ'):'')));
     prep.append(list);
     if(chosen.hint)prep.append(n('p',tx(chosen.hint)));
    }else prep.textContent=t('No reviewed option for this slot.','এই বেলার জন্য যাচাই করা বিকল্প নেই।');
    const label=n('th',tx(slot.label)+(slot.optional?t(' (optional)',' (ঐচ্ছিক)'):''));label.scope='row';
    const food=n('td',tx(chosen?.label)||'—');food.dataset.protocolSelected=slot.id;
    b.append(add(n('tr'),label,food,prep));
   }
   tb.append(b);const wrap=n('div');wrap.className='cn-scroll';wrap.append(tb);section.append(wrap);
   if(interactive){
    const swaps=n('details');swaps.className='cn-box';swaps.open=di===0;
    swaps.append(n('summary',t('Alternative foods and recipes','বিকল্প খাবার ও রেসিপি')));
    const g=n('div');g.className='cn-fields';
    for(const [pos,slot] of data.menu.slots.entries()){
     if(slot.options.length<2)continue;
     const select=n('select');select.dataset.protocolSwap=slot.id;
     const title=t('Alternative: ','বিকল্প: ')+tx(slot.label);
     select.setAttribute('aria-label',title);
     for(const c of slot.options)select.append(Object.assign(n('option',tx(c.label)),{value:c.id}));
     select.value=slot.options[choiceIndex(di,slot,pos)]?.id??'';
     select.addEventListener('change',()=>{picks.set(di+'|'+slot.id,select.value);out.replaceChildren(render(data));out.querySelectorAll('section')[di]?.querySelector('[data-protocol-swap="'+slot.id+'"]')?.focus();});
     g.append(add(n('label'),n('span',title),select));
    }
    swaps.append(g,n('p',t('Alternatives are not assumed nutritionally equivalent.','বিকল্প খাবারের পুষ্টিমান একই ধরে নেওয়া হয়নি।')));section.append(swaps);
   }
   article.append(section);
  }
  if(data.menu.rawReferenceFoods?.length){
   const details=n('details');details.append(n('summary',t('Example raw quantities from the source (not portions)','মূল উৎসের কাঁচা উপকরণের উদাহরণ (পরিবেশনের পরিমাণ নয়)')),
    add(n('ul'),...data.menu.rawReferenceFoods.map(x=>n('li',tx(x.label)+' · '+num(x.grams)+t(' g; raw day example',' গ্রাম; এক দিনের কাঁচা উপকরণের উদাহরণ')))));
   if(interactive)article.append(details);
  }
  return article;
 }
 async function run({print:wantPrint=false}={}){
  const stamp=++epoch;
  let win=null;
  if(wantPrint){win=doc.defaultView.open('','_blank','popup,width=820,height=770');if(!win){status.textContent=t('Allow the print window to open.','প্রিন্টের উইন্ডো খোলার অনুমতি দিন।');return;}}
  generate.disabled=true;
  try{
   const fresh=await getFresh();
   if(stamp!==epoch||!host.isConnected){win?.close();return;}
   const data=create(fresh);
   if(data.status!=='ready'){
    current=null;picks.clear();out.replaceChildren();print.hidden=true;
    const issue=data.reason??data.status;
    status.textContent=reasons[issue]?t(...reasons[issue]):t('No verified age- and feeding-specific example is available for these inputs.','এই বয়স ও খাওয়ানোর অবস্থার জন্য যাচাই করা উদাহরণ নেই।');
    win?.close();return;
   }
   if(wantPrint){
    if(JSON.stringify(current)!==JSON.stringify(data)){win.close();throw Error(t('The visit or menu changed. Generate again.','সাক্ষাৎ বা মেনু বদলেছে। আবার চার্ট তৈরি করুন।'));}
    win.opener=null;win.document.documentElement.lang=lang;win.document.title=t('Child diet chart','শিশুর ডায়েট চার্ট');
    const css=win.document.createElement('style');css.textContent='body{font:15px/1.5 system-ui;margin:1.2cm}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:.45rem;text-align:start}tr{break-inside:avoid}@media print{button{display:none}}';
    win.document.head.append(css);win.document.body.append(win.document.importNode(render(data,false),true));
    const b=win.document.createElement('button');b.textContent=t('Print','প্রিন্ট');b.onclick=()=>win.print();win.document.body.append(b);
   }else{
    current=data;picks.clear();out.replaceChildren(render(data));status.textContent=t('New chart generated. Change a meal below if needed.','নতুন চার্ট তৈরি হয়েছে। নিচে চাইলে খাবার বদলাতে পারবেন।');print.hidden=false;
    onCurrentPreview?.(async()=>{
     const cached=current;
     if(!cached)return null;
     const freshData=create(await getFresh());
     return current===cached&&JSON.stringify(freshData)===JSON.stringify(cached)?render(freshData,false):null;
    });
   }
  }catch(e){win?.close();status.textContent=e.message;}
  finally{generate.disabled=false;}
 }
 const startingLevel=initial?.assessmentResult?.anthro?.referral?.level;
 const startingAge=childAge(initial?.assessment??{});
 if(startingLevel==='urgent'||startingLevel==='professional-assessment'||initial?.hasOpenReferral===true){
  controls.hidden=true;
  status.textContent=t(...reasons[startingLevel==='urgent'?'urgent-referral':'review-needed']);
 }else if(startingAge.status!=='exact'||startingAge.completedMonths<6||startingAge.completedMonths>59){
  controls.hidden=true;status.textContent=t(...reasons['unknown-or-outside-age']);
 }else if(!Array.isArray(initial?.knownAllergens)||initial.knownAllergens.length){
  status.textContent=t(...reasons['feeding-safety-review']);
 }
}
