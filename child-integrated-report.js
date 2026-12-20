import {childAge,childToday,parseChildDate,childFeedingBand} from './child-age-core.js';
import {CHILD_TARGET_DATA_VERSION} from './child-requirements-core.js';
import {calculateIycf,IYCF_RULES} from './child-iycf-core.js';
import {DIET_OCCASIONS,DIET_PREPARATIONS,DIET_ACTIONS,DIET_GOALS,validateDietRecall} from './child-diet-core.js';

const validDate=x=>parseChildDate(x)?x:null;
const finite=x=>Number.isFinite(x)?x:null;
const qty=x=>Number.isFinite(x)&&x>=0&&x<=1e6?x:null;
const one=(x,a)=>a.includes(x)?x:null;
const flags=['yes','no','unknown'];
const scores=['haz','waz','wflz','baz'];
const levels=['none-identified','assessment-incomplete','professional-assessment','urgent'];
const referralStatuses=['pending','scheduled','attended','unable-to-attend','declined'];
const referralReview=['not-reviewed','professional-review-recorded','reassessment-advised','follow-up-advised'];
const destinations=['not-confirmed','community-clinic','upazila-health-complex','district-hospital','specialist-facility','other-health-facility'];
const sourceCode=x=>typeof x==='string'&&/^\d{2}_\d{4}$/.test(x)?x:null;
const safeToken=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(x)?x:null;
const sameVisit=(x,r)=>!!x&&x.childId===r.childId&&x.visitId===r.id&&x.visitRevision===r.revision;
const statusFor=x=>x?.referral?one(x.referral.level,levels):null;
function anthropometry(row,result){
 const a=result?.anthro??result;
 return {date:row.assessmentDate,weightKg:qty(row.weightKg),heightCm:qty(row.heightCm),muacMm:qty(row.muacMm),
  position:one(row.position,['length','height']),oedema:one(row.oedema,flags),reference:one(a?.referenceId,['who-2006','who-2007']),
  scores:Object.fromEntries(scores.map(k=>{
   const v=a?.scores?.[k];
   return [k,v?.quality==='valid'?finite(v.displayZ??v.z):null];
  })),
  screening:statusFor(a)};
}
function dietLine(r){
 return {foodCode:r.sourceType==='food'?sourceCode(r.sourceId):null,kind:one(r.sourceType,['food','recipe','unmapped']),
  occasion:one(r.occasion,DIET_OCCASIONS),preparation:one(r.preparation,DIET_PREPARATIONS),
  offered:qty(r.offered),consumed:qty(r.consumed),leftover:qty(r.leftover),unit:one(r.unit,['g','household']),
  method:one(r.method,['measured','estimated','unknown'])};
}
const actions=(r,allowed)=>Array.isArray(r)?r.filter(x=>allowed.includes(x)):[];
const interventionLine=(r,d)=>({day:Number.isSafeInteger(r.day)&&r.day>=1&&r.day<=7?r.day:null,date:validDate(d??r.date),
 occasion:one(r.occasion,DIET_OCCASIONS),foodCode:r.sourceType==='recipe'?null:sourceCode(r.sourceId),grams:qty(r.grams)});
function chooseIntervention({plans,draft,assessment,settled,today,isLatest,demo,age,currentCareProfileRevision,currentFoodSourceVersion}){
 const p=plans.at(-1)?.data,input=p?.input;
 if(p&&input?.reviewDate===assessment.assessmentDate&&Array.isArray(p.offeredRows)){
  const currentSources=Number.isSafeInteger(currentCareProfileRevision)&&p.careProfileRevision===currentCareProfileRevision&&
   typeof currentFoodSourceVersion==='string'&&p.sourceVersion===currentFoodSourceVersion&&p.referenceVersion===CHILD_TARGET_DATA_VERSION;
  const state=!isLatest||assessment.assessmentDate!==today?'saved-historical':settled&&currentSources?'saved-current':'saved-review-needed';
  return {state,date:validDate(input.reviewDate),followUp:validDate(input.followUpDate),goal:one(input.goal,DIET_GOALS),
   actions:actions(input.actions,DIET_ACTIONS),referenceVersion:safeToken(p.referenceVersion),itemCount:p.offeredRows.length,
   rows:state==='saved-current'?p.offeredRows.map(r=>interventionLine(r)):[]};
 }
 // The chart remains explicitly unapproved, and cannot override any matching saved plan.
 const chart=draft?.chart??draft?.result;
 if(!demo&&sameVisit(draft,assessment)&&assessment.assessmentDate===today&&isLatest&&settled&&age.status==='exact'&&age.completedMonths>=6&&age.completedMonths<=59&&chart?.status==='preview'&&chart.stage===childFeedingBand(age.completedMonths)&&
    [1,7].includes(chart.days?.length)&&chart.days[0]?.date===today){
  const dates=chart.days.map(d=>d.date),stamp=parseChildDate(today).stamp;
  if(!dates.every((d,i)=>validDate(d)&&parseChildDate(d).stamp===stamp+i*86400000&&childAge({...assessment,assessmentDate:d},{today:d}).feedingBand===chart.stage))return null;
  const rows=chart.days.flatMap((d,i)=>Array.isArray(d.rows)&&d.rows.length<=80?d.rows.map(r=>interventionLine({...r,day:i+1},d.date)):[]);
  if(!rows.length||rows.some(r=>!r.occasion||r.grams===null||!r.foodCode))return null;
  return {state:'automatic-unapproved',date:today,followUp:null,goal:null,actions:[],referenceVersion:null,itemCount:rows.length,rows};
 }
 return null;
}
export function buildIntegratedChildReport({assessment:r,assessments=[],assessmentResult,getAnthro,dietHistory,referrals=null,hasOpenReferral=false,currentCareProfileRevision=null,currentFoodSourceVersion=null,draft,today=childToday(),demo=false}={}){
 if(!r?.childId||!r.id||!validDate(today)||!validDate(r.assessmentDate)||r.assessmentDate>today)return null;
 const own=assessments.filter(x=>x?.childId===r.childId&&x.id&&validDate(x.assessmentDate)&&x.assessmentDate<=today);
 const isLatest=!own.some(x=>x.id!==r.id&&x.assessmentDate>=r.assessmentDate);
 const earlier=own.filter(x=>x.id!==r.id&&x.assessmentDate<r.assessmentDate).sort((a,b)=>a.assessmentDate.localeCompare(b.assessmentDate));
 const older=earlier.slice(-12);
 const age=childAge(r,{today}), growth=anthropometry(r,assessmentResult??getAnthro?.(r));
 const visitMap=new Map(own.map(x=>[x.id,x]));visitMap.set(r.id,r);
 const linked=demo?[]:(Array.isArray(referrals)?referrals:[]).filter(f=>f?.childId===r.childId&&validDate(f.referralDate)&&f.referralDate<=today&&
  (f.assessmentId===r.id||f.reassessmentId===r.id||f.referralDate<=r.assessmentDate));
 const blocker=linked.some(f=>f.urgency!=='routine-review'&&(f.status!=='attended'||f.professionalReview!=='professional-review-recorded'||
  f.reassessmentId!==r.id||f.assessmentId===r.id||r.assessmentDate<=f.referralDate||
  !validDate(f.completionDate)||f.completionDate>r.assessmentDate));
 const settled=Array.isArray(referrals)&&hasOpenReferral!==true&&growth.screening==='none-identified'&&r.oedema==='no'&&r.context?.dangerSigns==='no'&&r.context?.medicalComplication==='no'&&!blocker;
 const applicable=age.status==='exact'&&age.ageDays<730;
 const iycf=applicable&&!demo&&r.recall?.kind==='observed_previous_day_night'?calculateIycf({ageDays:age.ageDays,recall:r.recall}):null;
 const iycfRows=iycf?.inputKind==='observed_previous_day_night'?
  Object.entries(iycf.ratings).filter(([,v])=>v.status!=='not_applicable').map(([key,v])=>({key,status:v.status})):[];
 const active=demo?[]:(dietHistory?.records??[]).filter(d=>sameVisit(d,r)).sort((a,b)=>(a.sequence??0)-(b.sequence??0));
 const heldDietCount=demo?0:(dietHistory?.records??[]).filter(d=>d?.childId===r.childId&&d.visitId===r.id&&d.visitRevision!==r.revision).length;
 const reported=active.filter(d=>d.kind==='recall').at(-1)?.data;
 let recall=null;
 if(reported?.kind==='child-diet-observed'&&reported.actualConfirmed===true){
  try{
   const v=validateDietRecall(reported);
   recall={entries:v.entries.map(dietLine),complete:v.completeRecall,breastfeeding:one(v.breastfeeding,flags),supplements:one(v.supplements,flags),
    atypical:one(v.atypical,flags),adherenceCount:v.adherence.length};
  }catch{}
 }
 return {kind:'child-integrated-visit-report',basis:'current-saved-revision',demo:demo===true,ageMonths:age.status==='exact'?age.completedMonths:null,
  growth,history:older.map(x=>anthropometry(x,getAnthro?.(x))),historyTruncated:earlier.length>older.length,isLatest,
  iycf:{applicable,rows:iycfRows},recall,dietUnavailable:dietHistory==null&&!demo,heldDietCount,
  intervention:chooseIntervention({plans:active.filter(x=>x.kind==='plan'),draft,assessment:r,settled,today,isLatest,demo,age,currentCareProfileRevision,currentFoodSourceVersion}),
  referrals:linked.sort((a,b)=>b.referralDate.localeCompare(a.referralDate)).slice(0,12).map(f=>({
   date:f.referralDate,urgency:one(f.urgency,['urgent','professional-assessment','routine-review']),
   status:one(f.status,referralStatuses),facilityType:one(f.destination,destinations),followUp:validDate(f.followUpDate),
   attendance:validDate(f.completionDate),professionalReview:one(f.professionalReview,referralReview),
   reassessment:validDate(visitMap.get(f.reassessmentId)?.assessmentDate)}))};
}
const words={
 yes:['Yes','হ্যাঁ'],no:['No','না'],unknown:['Unknown','অজানা'],length:['Length','দৈর্ঘ্য'],height:['Height','উচ্চতা'],
 urgent:['Urgent','জরুরি'],'professional-assessment':['Health worker assessment','স্বাস্থ্যকর্মীর মূল্যায়ন'],'routine-review':['Routine review','নিয়মিত পর্যালোচনা'],
 'none-identified':['No referral flag identified in entered data','দেওয়া তথ্যে রেফারালের সংকেত পাওয়া যায়নি'],'assessment-incomplete':['Screening incomplete','স্ক্রিনিং অসম্পূর্ণ'],
 pending:['Pending','অপেক্ষমাণ'],scheduled:['Scheduled','সময় নির্ধারিত'],attended:['Attendance reported','উপস্থিতি জানানো হয়েছে'],
 'unable-to-attend':['Unable to attend','যাওয়া হয়নি'],declined:['Declined','সম্মত হয়নি'],'not-confirmed':['Not confirmed','নিশ্চিত নয়'],
 'community-clinic':['Community clinic','কমিউনিটি ক্লিনিক'],'upazila-health-complex':['Upazila health complex','উপজেলা স্বাস্থ্য কমপ্লেক্স'],
 'district-hospital':['District hospital','জেলা হাসপাতাল'],'specialist-facility':['Specialist facility','বিশেষায়িত সেবাকেন্দ্র'],'other-health-facility':['Other health facility','অন্য স্বাস্থ্যকেন্দ্র'],
 'not-reviewed':['Not reviewed','পর্যালোচনা হয়নি'],'professional-review-recorded':['Professional review recorded','পেশাজীবীর পর্যালোচনা নথিভুক্ত'],
 'reassessment-advised':['Reassessment advised','আবার মূল্যায়নের পরামর্শ'],'follow-up-advised':['Follow-up advised','ফলোআপের পরামর্শ'],
 criterion_present:['Criterion present','মানদণ্ড দেখা গেছে'],criterion_absent:['Criterion absent','মানদণ্ড দেখা যায়নি'],
 insufficient_recall:['Insufficient recall','খাওয়ার তথ্য অসম্পূর্ণ'],
 breakfast:['Breakfast','সকাল'],lunch:['Lunch','দুপুর'],dinner:['Dinner','রাত'],snack:['Snack','নাশতা'],drink:['Drink','পানীয়'],night:['Night','রাতে'],other:['Other','অন্য'],
 g:['g','গ্রাম'],household:['Household measure','ঘরোয়া মাপ'],measured:['Measured','মাপা'],estimated:['Estimated','আনুমানিক'],
 'saved-current':['Saved preventive intervention draft','সেভ করা প্রতিরোধমূলক হস্তক্ষেপের খসড়া'],
 'saved-historical':['Saved historical draft; not current instructions','সেভ করা পুরোনো খসড়া; বর্তমান নির্দেশনা নয়'],
 'saved-review-needed':['Saved draft needs a fresh safety review','সেভ করা খসড়ার নতুন নিরাপত্তা যাচাই দরকার'],
 'automatic-unapproved':['Automatically derived preview, not approved or saved','স্বয়ংক্রিয় খসড়া; অনুমোদিত বা সেভ করা নয়'],
 'document-observed-intake':['Document reported intake','জানানো খাবার গ্রহণ নথিভুক্ত করুন'],
 'support-feeding-routine':['Support feeding routine','খাওয়ানোর রুটিনে সহায়তা'],
 'review-food-variety':['Review food variety','খাবারের বৈচিত্র্য পর্যালোচনা'],
 'review-feeding-difficulties':['Review feeding difficulties','খাওয়ানোর অসুবিধা পর্যালোচনা'],
 'review-safe-preparation':['Review safe preparation','নিরাপদ প্রস্তুতি পর্যালোচনা'],
 'responsive-feeding':['Responsive feeding','শিশুর সংকেত বুঝে খাওয়ানো'],'review-texture':['Review texture','টেক্সচার যাচাই'],
 'review-variety':['Review variety','বৈচিত্র্য যাচাই'],'document-portions':['Document portions','পরিবেশন নথিভুক্ত'],
 'review-food-access':['Review food access','খাবার পাওয়ার সুযোগ যাচাই'],'safe-water-and-handwashing':['Safe water and handwashing','নিরাপদ পানি ও হাত ধোয়া'],
 'review-food-preparation':['Review food preparation','খাবার প্রস্তুতি যাচাই'],'follow-up-with-health-worker':['Follow up with a health worker','স্বাস্থ্যকর্মীর সঙ্গে ফলোআপ']
};
export function renderIntegratedChildReport(report,{language='en',document:doc=globalThis.document,graph=null,resolveFoodLabel=null}={}){
 if(report?.kind!=='child-integrated-visit-report'||!doc)throw Error('Build the integrated child report first');
 const bn=language==='bn',t=(a,b)=>bn?b:a,spell=x=>words[x]?.[bn?1:0]??'—';
 const f=x=>Number.isFinite(x)?new Intl.NumberFormat(bn?'bn-BD':'en',{maximumFractionDigits:2}).format(x):'—';
 const n=(tag,value)=>{const e=doc.createElement(tag);if(value!=null)e.textContent=String(value);return e;};
 const add=(node,...kids)=>{node.append(...kids);return node;};
 const section=(key,title)=>{const s=add(n('section'),n('h3',title));s.setAttribute('data-report-part',key);return s;};
 function table(headers,body){
  const table=n('table'),head=n('tr'),tbody=n('tbody');
  head.append(...headers.map(x=>{const h=n('th',x);h.scope='col';return h;}));
  tbody.append(...body.map(row=>add(n('tr'),...row.map(c=>c?.nodeType?add(n('td'),c):n('td',c??'—')))));
  table.className='cn-table';const wrap=add(n('div'),add(table,add(n('thead'),head),tbody));wrap.className='cn-scroll';return wrap;
 }
 const note=x=>n('p',x);
 const food=x=>{
  if(!x.foodCode)return x.kind==='unmapped'?t('Unmapped item','মেলানো যায়নি'):t('Recorded item','নথিভুক্ত খাবার');
  const v=resolveFoodLabel?.(x.foodCode,language);
  return typeof v==='string'&&v.length<=100&&v.trim()?v:t('Canonical food item','খাদ্যতালিকার খাবার');
 };
 const article=n('article');article.className='cn-box';article.setAttribute('data-integrated-child-report','');
 article.append(n('h2',t('Integrated child visit report','শিশুর সাক্ষাতের সমন্বিত রিপোর্ট')),
  note(report.demo?t('Synthetic example • not saved','কৃত্রিম নমুনা • সেভ হয়নি'):
   t('Private: contains health measurements and dates. Identifiers and names are not included by default. Review before printing or sharing.',
    'ব্যক্তিগত: স্বাস্থ্য মাপ ও তারিখ আছে। নাম ও আইডি এখানে রাখা হয়নি। প্রিন্ট বা শেয়ার করার আগে যাচাই করুন।')),
  note(t('Observed findings, reported intake and preventive planning are separate. This is not a diagnosis, treatment or proof of nutritional adequacy.',
   'বাস্তব মাপ, জানানো খাওয়ার তথ্য এবং প্রতিরোধমূলক পরিকল্পনা আলাদা। এটি রোগনির্ণয়, চিকিৎসা বা পর্যাপ্ত পুষ্টির প্রমাণ নয়।')));
 const growth=section('growth',t('Growth and earlier observations','বৃদ্ধি ও আগের মাপ'));
 growth.append(note(t('Selected visit: ','বাছা সাক্ষাৎ: ')+report.growth.date+' · '+t('Age: ','বয়স: ')+f(report.ageMonths)+' '+t('completed months','পূর্ণ মাস')),
  note(t('Screening: ','স্ক্রিনিং: ')+spell(report.growth.screening)+(report.growth.reference?' · '+report.growth.reference.toUpperCase():'')));
 if(!report.isLatest)growth.append(note(t('A newer or same-date alternate visit exists; this report is historical.','নতুন বা একই দিনের অন্য মূল্যায়ন আছে; এই রিপোর্টটি ঐতিহাসিক।')));
 const all=[...report.history,report.growth];
 growth.append(table([t('Visit date','সাক্ষাতের তারিখ'),t('Weight (kg)','ওজন (কেজি)'),t('Length/height (cm)','দৈর্ঘ্য/উচ্চতা (সেমি)'),'MUAC (mm)','HAZ/LAZ','WAZ','WHZ/WLZ','BAZ'],
  all.map(x=>[x.date,f(x.weightKg),f(x.heightCm),f(x.muacMm),...scores.map(k=>f(x.scores[k]))])));
 if(report.historyTruncated)growth.append(note(t('Latest 12 earlier observations shown.','সর্বশেষ ১২টি আগের মাপ দেখানো হয়েছে।')));
 // A detached chart supplied by the existing UI is optional; no cloning of form or profile controls.
 if(graph?.nodeType&&graph.matches?.('svg.cn-chart, figure:has(> svg.cn-chart)'))growth.append(graph);
 else if(all.length>1){
  const counts=new Map();for(const x of all)counts.set(x.date,(counts.get(x.date)??0)+1);
  const points=all.filter(x=>x.weightKg!==null&&x.oedema==='no'&&counts.get(x.date)===1);
  if(points.length>1){
   const uri='http://www.w3.org/2000/svg',svg=doc.createElementNS(uri,'svg');
   const draw=(tag,attrs)=>{const x=doc.createElementNS(uri,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x;};
   const d=points.map(x=>parseChildDate(x.date).stamp),w=points.map(x=>x.weightKg);
   const lo=Math.min(...w),hi=Math.max(...w),x=i=>30+280*(d[i]-d[0])/(d.at(-1)-d[0]),y=i=>105-75*(w[i]-lo)/(hi-lo||1);
   svg.setAttribute('viewBox','0 0 340 132');svg.setAttribute('class','cn-chart');svg.setAttribute('role','img');
   svg.setAttribute('aria-label',t('Recorded weight at unambiguous dated visits','সুস্পষ্ট তারিখের সাক্ষাতে নথিভুক্ত ওজন'));
   svg.append(draw('path',{d:'M25 25 V112 H315',fill:'none',stroke:'currentColor'}));
   for(const [i,point] of points.entries()){
    const c=draw('circle',{cx:x(i),cy:y(i),r:4,fill:'currentColor'});
    const title=draw('title',{});title.textContent=point.date+': '+f(point.weightKg)+' kg';c.append(title);svg.append(c);
   }
   growth.append(add(n('figure'),svg,n('figcaption',t('Recorded weight by date. Dots only: not a WHO growth-velocity curve. Exact values are in the table.',
    'তারিখ অনুযায়ী নথিভুক্ত ওজন। শুধু বিন্দু; WHO বৃদ্ধির গতির রেখা নয়। সঠিক মান সারণিতে।'))));
  }
 }
 article.append(growth);
 const iycf=section('iycf',t('Saved WHO–UNICEF feeding observations','সেভ করা WHO–UNICEF খাওয়ানোর সূচক'));
 if(report.iycf.rows.length)iycf.append(table([t('Indicator','সূচক'),t('Reported result','জানানো ফল')],report.iycf.rows.map(r=>[IYCF_RULES[r.key].label[language==='bn'?'bn':'en'],spell(r.status)])));
 else iycf.append(note(report.iycf.applicable?t('No saved prior-day feeding responses for this visit.','এই সাক্ষাতে আগের দিনের খাওয়ানোর তথ্য সেভ নেই।'):
  t('Exact age or age eligibility for this report is unavailable.','সুনির্দিষ্ট বয়স বা সূচকের জন্য উপযুক্ত বয়স নেই।')));
 article.append(iycf);
 const recall=section('recall',t('Saved dietary recall: reported intake','সেভ করা খাদ্য-রিকল: জানানো গ্রহণ'));
 if(report.recall){
  recall.append(note(t('Marked complete: ','সম্পূর্ণ হিসেবে চিহ্নিত: ')+spell(report.recall.complete?'yes':'no')+' · '+t('Breastfeeding reported: ','বুকের দুধ খাওয়ার তথ্য: ')+spell(report.recall.breastfeeding)));
  recall.append(table([t('Meal','বেলা'),t('Food','খাবার'),t('Offered','দেওয়া'),t('Consumed','খাওয়া'),t('Leftover','অবশিষ্ট'),t('Unit / basis','একক / ভিত্তি')],report.recall.entries.map(x=>[
   spell(x.occasion),food(x),f(x.offered),f(x.consumed),f(x.leftover),spell(x.unit)+' / '+spell(x.method)])));
  if(report.recall.adherenceCount)recall.append(note(t('Recorded observations on earlier planned meals: ','আগের পরিকল্পিত খাবার নিয়ে নথিভুক্ত পর্যবেক্ষণ: ')+f(report.recall.adherenceCount)));
 }else recall.append(note(report.dietUnavailable?t('Local dietary records unavailable.','স্থানীয় খাবারের রেকর্ড পাওয়া যায়নি।'):t('No matching saved dietary recall.','এই সংস্করণের সঙ্গে মেলে এমন সেভ করা খাদ্য-রিকল নেই।')));
 if(report.heldDietCount)recall.append(note(t('Earlier revisions were not included in this report.','আগের সংস্করণের তথ্য এই রিপোর্টে অন্তর্ভুক্ত নয়।')));
 article.append(recall);
 const intervention=section('intervention',t('Intervention / plan: not observed intake','হস্তক্ষেপ / পরিকল্পনা: প্রকৃত খাওয়ার তথ্য নয়'));
 const plan=report.intervention;
 if(plan){
  intervention.append(note(spell(plan.state)+(plan.date?' · '+plan.date:'')),note(t('Recorded planned items: ','নথিভুক্ত পরিকল্পিত খাবার: ')+f(plan.itemCount)));
  if(plan.followUp)intervention.append(note(t('Draft follow-up date: ','খসড়ার ফলোআপ তারিখ: ')+plan.followUp));
  if(plan.goal)intervention.append(note(t('Goal: ','লক্ষ্য: ')+spell(plan.goal)));
  if(plan.actions.length)intervention.append(add(n('ul'),...plan.actions.map(a=>n('li',spell(a)))));
  if(plan.rows.length)intervention.append(table([t('Date','তারিখ'),t('Meal','বেলা'),t('Food','খাবার'),t('Planned g','পরিকল্পিত গ্রাম')],plan.rows.map(x=>[x.date,spell(x.occasion),food(x),f(x.grams)])));
 }else intervention.append(note(t('No matching intervention or current unapproved preview.','মিলে এমন হস্তক্ষেপ বা বর্তমান অননুমোদিত খসড়া নেই।')));
 article.append(intervention);
 const refs=section('referrals',t('Referral and follow-up','রেফারাল ও ফলোআপ'));
 if(report.referrals.length)refs.append(table([t('Referral date','রেফারালের তারিখ'),t('Priority / reported status','অগ্রাধিকার / জানানো অবস্থা'),
   t('Facility type','প্রতিষ্ঠানের ধরন'),t('Follow-up','ফলোআপ'),t('Reassessment','পুনর্মূল্যায়ন')],
  report.referrals.map(x=>[x.date,spell(x.urgency)+' / '+spell(x.status),spell(x.facilityType),x.followUp,x.reassessment])));
 else refs.append(note(t('No relevant referral was found in the local record. This is not clearance.','স্থানীয় রেকর্ডে সংশ্লিষ্ট রেফারাল পাওয়া যায়নি। এটি ছাড়পত্র নয়।')));
 refs.append(note(t('Reported attendance is not recovery, clearance or a referral booking.','উপস্থিতি জানানো মানে সুস্থতা, ছাড়পত্র বা রেফারাল বুকিং নয়।')));
 article.append(refs);
 return article;
}
