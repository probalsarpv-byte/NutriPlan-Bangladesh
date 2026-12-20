import {childAge,childToday,monthAnniversary} from './child-age-core.js';
import {maternalLinkPanel} from './child-maternal-link-ui.js';
import {openChildStore,CHILD_REFERRAL_REASONS,CHILD_REFERRAL_DESTINATIONS,CHILD_REFERRAL_STATUSES,CHILD_REFERRAL_REVIEWS} from './child-storage.js';
import {assessChildAnthro,loadChildAnthroReferences,childAnthroReferenceCurves} from './child-anthro-core.js';
import {calculateIycf,IYCF_QUESTIONS,IYCF_ANSWER_OPTIONS,IYCF_COUNT_OPTIONS,IYCF_RULES} from './child-iycf-core.js';
import {childFeedingGuidance,CHILD_FEEDING_REFERENCES} from './child-feeding-core.js';
import {childRequirements} from './child-requirements-core.js';
import {NATIONAL_CONTEXT,MONITORING_SOURCES,summarizeChildOutcomes,compareChildOutcomes,summarizeChildFollowUp} from './child-monitoring-core.js';
import {summarizeIycfCohort} from './child-iycf-cohort.js';
import {buildChildProgrammeReports,renderChildProgrammeReportPanel,exportChildProgrammeAggregate} from './child-programme-reports.js';
import {newChildOperationsBook,reportChildOperations} from './child-operations-core.js';
import {reportSavedChildProgrammeOperations} from './child-persistence-core.js';
import {compareRecentChildMeasurements,childGrowthComparisonPanel} from './child-growth-comparison.js';
import {mountChildProgrammeOperations} from './child-persistence-ui.js';
import {renderChildMenuCorrection} from './child-menu-correction-ui.js';
import {getFoodState,isFoodStatePersistedCurrent} from './app.js';
import {getRecipeLibrary,getRecipeProfiles,areSavedChildRecipesCurrent} from './recipe-ui.js';
import {childRecipeReviewSignature,previewChildProgramme,reviewChildProgramme,childProgrammeOperations} from './child-programme-adapter.js';

const root=document.getElementById('childNutritionApp');
const lang=()=>document.documentElement.lang==='bn'?'bn':'en';
const t=(en,bn)=>lang()==='bn'?bn:en;
const l=x=>x?.[lang()]??x?.en??'';
const n=(tag,txt,props={})=>{
 const node=document.createElement(tag);
 if(txt!=null)node.textContent=txt;
 for(const [k,v] of Object.entries(props)){if(v!=null)node.setAttribute(k,String(v));}
 return node;
};
function add(p,...xs){p.append(...xs.filter(Boolean));return p;}
function box(title){return add(n('section',null,{class:'cn-section'}),n('h2',title));}
function grid(){return n('div',null,{class:'cn-fields'});}
function inp(name,type='text',attrs={}){return n('input',null,{name,type,...attrs});}
function btn(text,click,props={}){const b=n('button',text,{type:'button',...props});b.addEventListener('click',()=>run(click,b));return b;}
function field(title,el){return add(n('label'),n('span',title),el);}
function sel(name,options,value){const s=n('select',null,{name});for(const [x,label] of options)s.append(n('option',label,{value:x}));if(value!=null)s.value=value;return s;}
function formData(f){return Object.fromEntries(new FormData(f));}
function tone(txt,cl='cn-review'){return n('p',txt,{class:cl});}
function num(x){return x===''||x==null?null:Number(x);}
function fnum(x,max=2){return Number.isFinite(x)?new Intl.NumberFormat(lang()==='bn'?'bn-BD':'en',{maximumFractionDigits:max}).format(x):'—';}
function refs(txt,href){return n('a',txt,{href,target:'_blank',rel:'noopener noreferrer',referrerpolicy:'no-referrer'});}
function table(headers,rows){const tb=n('tbody'),th=n('tr');headers.forEach(x=>th.append(n('th',x,{scope:'col'})));
 for(const row of rows){const tr=n('tr');row.forEach(x=>tr.append(x instanceof Node?add(n('td'),x):n('td',x==null?'—':String(x))));tb.append(tr);}
 return add(n('div',null,{class:'cn-scroll',tabindex:'0'}),add(n('table',null,{class:'cn-table'}),add(n('thead'),th),tb));}
function form(submit){const f=n('form');f.addEventListener('submit',e=>{e.preventDefault();run(()=>submit(formData(f),f),f.querySelector('button[type=submit]'));});return f;}
function submit(title){return n('button',title,{type:'submit',class:'primary'});}
function yesOpts(){return [['unknown',t('Unknown','অজানা')],['yes',t('Yes','হ্যাঁ')],['no',t('No','না')]];}
function dl(name,obj){const u=URL.createObjectURL(new Blob([typeof obj==='string'?obj:JSON.stringify(obj,null,2)],{type:'application/json'}));const a=n('a',null,{download:name,href:u});a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function print(){document.body.classList.add('cn-print');try{window.print();}finally{document.body.classList.remove('cn-print');}}
let store=null,snapshot=null,tables=null,mode='individual',page='assessment',selected='',assessmentId='',message='',pendingDraft=false,starting=false;
let editAssessmentId='',mealRows=[],programmePreview=null,programmeInput=null,programmeOps=null;
let demo=false;
const A=s=>t(...s);
const statusText={
 severe:['Severe screening finding','তীব্র স্ক্রিনিং ফল'],moderate:['Below threshold','সীমার নিচে'],
 'not-below-cutoff':['Not below cutoff','সীমার নিচে নয়'],'not-evaluable':['Not evaluable','মূল্যায়ন সম্ভব নয়'],
 valid:['Valid','গ্রহণযোগ্য'],implausible:['Outside reference plausibility limit','রেফারেন্স অনুযায়ী অস্বাভাবিক মাপ'],missing:['Missing','তথ্য নেই'],excluded:['Excluded','বাদ'], 'outside-domain':['Outside reference range','রেফারেন্সের সীমার বাইরে'],
 'none-identified':['No referral flag identified on the data entered','দেওয়া তথ্যে রেফারালের সংকেত পাওয়া যায়নি'],
 'assessment-incomplete':['Screen incomplete; review missing or implausible measurements','স্ক্রিনিং অসম্পূর্ণ; অনুপস্থিত বা অস্বাভাবিক মাপ যাচাই করুন'],
 'professional-assessment':['Arrange assessment by a trained health worker','প্রশিক্ষিত স্বাস্থ্যকর্মীর মূল্যায়নের ব্যবস্থা করুন'],
 urgent:['Urgent: seek in-person assessment now. Do not use meal planning as treatment.','জরুরি: এখনই সরাসরি স্বাস্থ্যসেবা নিন। খাবার পরিকল্পনাকে চিকিৎসা হিসেবে ব্যবহার করবেন না।'],
};
const reasonText={
 'infant-severe-low-weight-for-length-bd':['Infant: severe low weight for length','শিশুর দৈর্ঘ্যের তুলনায় ওজন খুব কম'],
 'infant-visible-wasting-observed-bd':['Infant: reported visible severe wasting','শিশুর দৃশ্যমান তীব্র কৃশতার তথ্য'],
 'infant-recent-weight-loss':['Recent infant weight loss','সম্প্রতি শিশুর ওজন কমেছে'],
 'infant-low-weight-indicator':['Infant has a low weight indicator','শিশুর ওজনের একটি সূচক কম'],
 'infant-muac-below-110-mm':['Infant MUAC below 110 mm','শিশুর MUAC ১১০ মিমি-এর নিচে'],
 'infant-observed-failure-to-gain':['Infant not gaining weight as reported','শিশুর ওজন না বাড়ার তথ্য'],
 'infant-feeding-difficulty-observed':['Infant feeding difficulty reported','শিশুকে খাওয়াতে অসুবিধার তথ্য'],
 'moderate-low-weight-for-length-height':['Moderately low weight for length/height','দৈর্ঘ্য বা উচ্চতার তুলনায় মাঝারি মাত্রায় কম ওজন'],
 'muac-115-to-below-125-mm':['MUAC 115 to under 125 mm','MUAC ১১৫ থেকে ১২৫ মিমি-এর নিচে'],
 'low-bmi-for-age-separate-older-child-reference':['Low age-based BMI for older child','বড় শিশুর বয়স অনুযায়ী BMI কম'],
 'reference-sex-required':['Sex for reference is missing','রেফারেন্সের জন্য লিঙ্গের তথ্য নেই'],
 'age-or-reference-unavailable':['Age or reference unavailable','বয়স বা রেফারেন্স পাওয়া যায়নি'],
 'invalid-measurement':['Invalid measure','মাপ গ্রহণযোগ্য নয়'],
 'measurement-position-required':['Measurement position missing','মাপার ভঙ্গি লেখা নেই'],
 'remeasure-recumbent-height-under-nine-months':['Repeat measure lying down','শুইয়ে দৈর্ঘ্য আবার মাপুন'],
 'standing-height-required':['Standing height required','দাঁড়িয়ে উচ্চতা মাপতে হবে'],
 'measurement-outside-reference':['Measurement outside reference range','মাপ রেফারেন্সের সীমার বাইরে'],
 'bilateral-pitting-oedema':['Bilateral pitting oedema','দুই পায়ে চাপ দিলে দেবে যাওয়া ফোলা'],
 'severe-low-weight-for-length-height':['Very low weight for height / length','দৈর্ঘ্য বা উচ্চতার তুলনায় ওজন খুব কম'],
 'muac-below-115-mm':['MUAC below 115 mm','MUAC ১১৫ মিমি-এর নিচে'],
 'low-length-height-for-age':['Low length or height for age','বয়সের তুলনায় দৈর্ঘ্য বা উচ্চতা কম'],
 'low-weight-for-age':['Low weight for age','বয়সের তুলনায় ওজন কম'],
 'oedema-status-required':['Oedema status needed','ফোলার অবস্থা লিখুন'],
 'required-indicator-unavailable-or-needs-recheck':['Required measure missing or needs recheck','প্রয়োজনীয় মাপ অনুপস্থিত বা আবার মাপা দরকার'],
 'observed-acute-medical-complication':['Reported medical complication','জানানো চিকিৎসাজনিত জটিলতা'],
 'observed-danger-signs':['Reported danger signs','জানানো বিপদসংকেত'],
 'muac-not-recorded':['MUAC not recorded','MUAC নথিভুক্ত হয়নি'],
 'bilateral-oedema':['Bilateral pitting oedema','দুই পায়ে চাপ দিলে দেবে যাওয়া ফোলা'],
 'severe-wasting':['Severe wasting screen','তীব্র কৃশতার স্ক্রিনিং সংকেত'],
 'severe-low-muac':['Very low MUAC','MUAC খুব কম'],
 'danger-signs':['Reported danger signs','জানানো বিপদসংকেত'],
 'acute-medical-complication':['Reported medical complication','জানানো চিকিৎসাজনিত জটিলতা']
};
const translate=(x,map=statusText)=>map[x]?A(map[x]):String(x??'—').replace(/[-_]/g,' ');
const isActive=()=>!document.getElementById('childNutrition').hidden;
const byDate=(a,b)=>b.assessmentDate.localeCompare(a.assessmentDate)||a.id.localeCompare(b.id);
const rows=()=>demo?demoRecords():snapshot?.assessments??[];
const currentChild=()=>demo?demoKids().find(x=>x.id===selected):snapshot?.children.find(x=>x.id===selected);
const currentRows=()=>rows().filter(x=>x.childId===selected).sort(byDate);
const currentAssessment=()=>currentRows().find(r=>r.id===assessmentId)??currentRows()[0]??null;
function score(row){
 if(!row)return null;
 const age=childAge(row);
 const exact=age.status==='exact';
 const ctx=row.context??{};
 return {age,anthro:assessChildAnthro({sex:row.sex,ageDays:exact?age.ageDays:null,ageMonths:exact?age.completedMonths:null,weightKg:row.weightKg,
   lengthHeightCm:row.heightCm,position:row.position,muacMm:row.muacMm,oedema:row.oedema,clinical:{
    dangerSigns:ctx.dangerSigns==='yes',acuteMedicalComplication:ctx.medicalComplication==='yes',
    recentWeightLoss:ctx.recentWeightLoss==='yes',failureToGain:ctx.failureToGain==='yes',feedingDifficulty:ctx.feedingDifficulty==='yes',visibleWasting:ctx.visibleWasting==='yes'
   }},tables)};
}
function demoKids(){return [{id:'demo-only-a',sex:'f',dateOfBirth:'2024-09-15'},{id:'demo-only-b',sex:'m',dateOfBirth:'2025-04-11'}];}
function demoRecords(){
 return [
  {id:'demo-a1',childId:'demo-only-a',sex:'f',dateOfBirth:'2024-09-15',assessmentDate:'2025-11-20',weightKg:7.8,heightCm:72,position:'length',muacMm:127,oedema:'no',breastFeeding:'yes',complementaryFeeding:'yes',synthetic:true},
  {id:'demo-a2',childId:'demo-only-a',sex:'f',dateOfBirth:'2024-09-15',assessmentDate:'2026-05-20',weightKg:8.8,heightCm:78,position:'length',muacMm:133,oedema:'no',breastFeeding:'yes',complementaryFeeding:'yes',synthetic:true},
  {id:'demo-a3',childId:'demo-only-a',sex:'f',dateOfBirth:'2024-09-15',assessmentDate:'2026-10-20',weightKg:9.5,heightCm:82,position:'height',muacMm:136,oedema:'no',breastFeeding:'no',complementaryFeeding:'yes',synthetic:true},
  {id:'demo-b1',childId:'demo-only-b',sex:'m',dateOfBirth:'2025-04-11',assessmentDate:'2026-11-20',weightKg:6.8,heightCm:75,position:'length',muacMm:110,oedema:'no',breastFeeding:'yes',complementaryFeeding:'yes',synthetic:true}
 ];
}
function navigate(m,p,reset=false){
 if(pendingDraft&&!confirm(t('Discard changes not yet saved?','সেভ হয়নি এমন পরিবর্তন বাদ দেবেন?')))return;
 pendingDraft=false;mode=m;page=p;message='';if(reset)assessmentId='';editAssessmentId='';render();
}
window.addEventListener('beforeunload',e=>{if(pendingDraft){e.preventDefault();e.returnValue='';}});
async function run(fn,b){
 if(b)b.disabled=true;
 try{await fn();}
 catch(e){message=t('Not saved / unavailable: ','সেভ হয়নি / পাওয়া যায়নি: ')+e.message;const s=root.querySelector('[role=status]');if(s)s.textContent=message;}
 finally{if(b)b.disabled=false;}
}
async function initial(){
 if(starting||snapshot)return;
 starting=true;render();
 try{store=await openChildStore();snapshot=await store.read();selected=snapshot.children[0]?.id??'';}
 catch{message=t('Local registry not available on this device. No records were written.','এই ডিভাইসে স্থানীয় রেজিস্ট্রি পাওয়া যায়নি। কোনো তথ্য লেখা হয়নি।');}
 try{tables=await loadChildAnthroReferences();}
 catch{message+=t(' WHO data could not load. Growth results will not be calculated.',' WHO তথ্য লোড হয়নি। বৃদ্ধির হিসাব দেখানো হবে না।');}
 finally{starting=false;render();}
}
document.addEventListener('nutriplan:view-changed',e=>{if(e.detail==='childNutrition'){if(pendingDraft)root.querySelector('.cn-status')?.scrollIntoView({block:'nearest'});if(!snapshot&&!starting)initial();else if(!pendingDraft)render();}});
document.addEventListener('nutriplan:language-changed',()=>{if(isActive()&&!pendingDraft)render();});
const tabs={
 individual:[['assessment','Assessment','মূল্যায়ন'],['growth','Growth monitoring','বৃদ্ধি পর্যবেক্ষণ'],['feeding','Feeding recall','খাওয়ানোর তথ্য'],['referrals','Referral & follow-up','রেফারাল ও ফলোআপ']],
 programme:[['planning','Menu & serving','মেনু ও পরিবেশন'],['monitoring','Cohort outcomes','দলের ফলাফল'],['reference','References & data quality','উৎস ও তথ্যের মান']]
};
function render(){
 if(!isActive())return;
 if(pendingDraft)return;
 root.replaceChildren();
 const intro=n('div',null,{class:'cn-banner'});
 add(intro,n('p',t('Screening and programme support, not diagnosis or treatment.','স্ক্রিনিং ও কর্মসূচির সহায়তা; রোগনির্ণয় বা চিকিৎসা নয়।')),
 n('p',t('Records stay in this browser. This is not encrypted clinical storage.','তথ্য এই ব্রাউজারেই থাকে। এটি এনক্রিপ্ট করা চিকিৎসা-রেকর্ড নয়।')));
 const mainNav=n('div',null,{class:'cn-nav','aria-label':t('Workspace mode','কর্মক্ষেত্রের ধরন')});
 for(const [v,en,bn] of [['individual','Individual child','একজন শিশু'],['programme','Population / programme','জনগোষ্ঠী ও কর্মসূচি']])
   mainNav.append(btn(t(en,bn),()=>navigate(v,tabs[v][0][0]),{'aria-current':String(mode===v)}));
 const tabNav=n('div',null,{class:'cn-nav','aria-label':t('Workspace sections','কর্মক্ষেত্রের বিভাগ')});
 for(const [v,en,bn] of tabs[mode])tabNav.append(btn(t(en,bn),()=>navigate(mode,v),{'aria-current':String(page===v)}));
 add(root,intro,mainNav,tabNav,n('p',message,{role:'status',class:'cn-status'}));
 if(starting){root.append(n('p',t('Loading local registry and WHO references…','স্থানীয় রেজিস্ট্রি ও WHO রেফারেন্স লোড হচ্ছে…')));return;}
 if(mode==='individual'){
  root.append(picker());
  if(page==='assessment'){
   const panel=maternalLinkPanel({childId:currentChild()?.id,demo:demo||!store,language:lang()});
   if(panel)root.append(panel);
  }
 }
 root.append(({assessment, growth, feeding, referrals, planning, monitoring, reference})[page]());
}
function picker(){
 const p=box(t('Child registry','শিশু রেজিস্ট্রি')),g=grid(),items=demo?demoKids():snapshot?.children??[];
 const s=sel('picker',[['',t('Choose local ID','স্থানীয় আইডি বাছুন')],...items.map(x=>[x.id,x.id.slice(0,12)])],selected);
 s.addEventListener('change',()=>{if(pendingDraft&&!confirm(t('Discard unsaved changes?','সেভ না হওয়া পরিবর্তন বাদ দেবেন?'))){s.value=selected;return;}selected=s.value;assessmentId='';pendingDraft=false;render();});
 g.append(field(t('Child ID','শিশুর আইডি'),s));p.append(g);
 if(demo)p.append(tone(t('Synthetic demonstration only. It is not saved or included in programme reports.','এগুলো কৃত্রিম নমুনা। সেভ হয় না এবং কর্মসূচির হিসাবে ধরা হয় না।')));
 const tools=n('div',null,{class:'cn-actions'});tools.append(btn(demo?t('Exit demonstration','নমুনা বন্ধ করুন'):t('Try sample records','নমুনা রেকর্ড দেখুন'),()=>{
  if(pendingDraft&&!confirm(t('Discard unsaved changes?','সেভ না হওয়া পরিবর্তন বাদ দেবেন?')))return;
  demo=!demo;selected=demo?'demo-only-a':snapshot?.children[0]?.id??'';pendingDraft=false;assessmentId='';render();
 }));
 if(store&&!demo)tools.append(btn(t('Reload local data','স্থানীয় তথ্য আবার লোড'),async()=>{if(pendingDraft&&!confirm(t('Discard unsaved changes?','সেভ হয়নি এমন পরিবর্তন বাদ দেবেন?')))return;snapshot=await store.read();pendingDraft=false;render();}));
 return add(p,tools);
}
const contextFields=[
 ['recentDiarrhoea','Recent diarrhoea','সম্প্রতি ডায়রিয়া'],['recentIllness','Recent illness','সম্প্রতি অসুস্থতা'],['feedingDifficulty','Feeding difficulty','খাওয়াতে অসুবিধা'],
 ['foodAccessConstraints','Difficulty obtaining food','খাবার জোগাড়ে অসুবিধা'],['maternalNutritionContext','Maternal nutrition concern reported','মায়ের পুষ্টি নিয়ে উদ্বেগ'],
 ['prematurityHistory','Prematurity reported','সময়ের আগে জন্ম'],['safeDrinkingWater','Safe drinking water available','নিরাপদ পানির ব্যবস্থা'],
 ['handwashing','Handwashing with soap available','সাবান দিয়ে হাত ধোয়ার ব্যবস্থা'],['sanitation','Safe sanitation available','নিরাপদ পয়োনিষ্কাশন'],
 ['foodHygiene','Hygienic food preparation reported','পরিচ্ছন্ন পরিবেশে খাবার তৈরি'],['healthServicesAccess','Access to health services','স্বাস্থ্যসেবা পাওয়ার সুযোগ'],
 ['medicalComplication','Medical complication reported by health worker','স্বাস্থ্যকর্মী চিকিৎসাজনিত জটিলতা জানিয়েছেন'],
 ['dangerSigns','Danger signs reported by a health worker','স্বাস্থ্যকর্মী বিপদসংকেত জানিয়েছেন'],
 ['recentWeightLoss','Recent weight loss observed','সম্প্রতি ওজন কমেছে'],
 ['failureToGain','A health worker recorded failure to gain weight','স্বাস্থ্যকর্মী ওজন না বাড়ার কথা নথিভুক্ত করেছেন'],['visibleWasting','Visible severe wasting reported by a health worker','স্বাস্থ্যকর্মী দৃশ্যমান তীব্র কৃশতা জানিয়েছেন']
];
function assessment(){
 const p=box(t('Child assessment','শিশুর মূল্যায়ন')),k=currentChild(),r=currentAssessment();
 if(r){
  const view=sel('encounter',currentRows().map(a=>[a.id,a.assessmentDate+' · v'+(a.revision??1)]),r.id);
  view.addEventListener('change',()=>{if(pendingDraft&&!confirm(t('Discard the unsaved changes?','সেভ হয়নি এমন পরিবর্তন বাদ দেবেন?'))){view.value=r.id;return;}
   assessmentId=view.value;editAssessmentId='';pendingDraft=false;render();});
  p.append(field(t('Saved encounter','সেভ করা মূল্যায়ন'),view),summary(r));
  if(store&&!demo)p.append(btn(t('Correct this assessment','এই মূল্যায়ন সংশোধন করুন'),()=>{if(pendingDraft&&!confirm(t('Discard unsaved changes?','সেভ হয়নি এমন পরিবর্তন বাদ দেবেন?')))return;editAssessmentId=r.id;pendingDraft=false;render();},{class:'cn-no-print'}));
  p.append(btn(t('Print individual assessment','শিশুর মূল্যায়ন প্রিন্ট করুন'),print,{class:'cn-no-print'}));
 }
 if(!demo&&store){
  const d=n('details');d.append(n('summary',t('Register a child with a local ID','স্থানীয় আইডি দিয়ে শিশু নিবন্ধন')));
  const f=form(async data=>{
   if(data.dateOfBirth&&data.dateOfBirth>childToday())throw Error(t('Birth date is in the future','জন্মতারিখ ভবিষ্যতে হতে পারে না'));
   snapshot=await store.register({sex:data.sex,dateOfBirth:data.dateOfBirth||null},snapshot.revision);selected=snapshot.createdId;assessmentId='';message=t('Child registered.','শিশু নিবন্ধিত।');pendingDraft=false;render();
  });
  add(f,add(grid(),field(t('Sex for WHO reference','WHO রেফারেন্সের জন্য লিঙ্গ'),sel('sex',[['',t('Select','বাছুন')],['f',t('Female','মেয়ে')],['m',t('Male','ছেলে')]])),field(t('Birth date (leave blank if unknown)','জন্মতারিখ (অজানা হলে ফাঁকা)'),inp('dateOfBirth','date',{max:childToday()}))),submit(t('Register','নিবন্ধন করুন')));
  f.elements.sex.required=true;f.addEventListener('input',()=>pendingDraft=true);p.append(add(d,f));
 }
 if(!k||demo||!store)return p;
 const editing=r?.id===editAssessmentId?r:null;
 const f=form(async (v,f)=>{
  const context=Object.fromEntries(contextFields.map(([key])=>[key,v[key]]));
  const row={childId:k.id,assessmentDate:v.assessmentDate,dateOfBirth:k.dateOfBirth??null,documentedAgeDays:k.dateOfBirth?null:num(v.documentedAgeDays),documentedAgeSource:k.dateOfBirth||!v.documentedAgeDays?null:v.documentedAgeSource,
   sex:k.sex,weightKg:num(v.weightKg),heightCm:num(v.heightCm),position:v.position||null,muacMm:num(v.muacMm),oedema:v.oedema,breastFeeding:v.breastFeeding,complementaryFeeding:v.complementaryFeeding,birthWeightKg:num(v.birthWeightKg),context};
  const age=childAge(row);if(age.status.startsWith('invalid')||age.status==='outside-child-range')throw Error(t('Review the birth date and assessment date','জন্ম ও মূল্যায়নের তারিখ যাচাই করুন'));
  if(editing){
   const {childId,assessmentDate,...updates}=row;
   snapshot=await store.reviseAssessment(editing.id,updates,snapshot.revision);
   assessmentId=editing.id;
  }else{
   snapshot=await store.recordAssessment(row,snapshot.revision);assessmentId=snapshot.createdId??'';
  }
  editAssessmentId='';pendingDraft=false;message=t('Assessment saved without replacing earlier records.','আগের রেকর্ড অক্ষত রেখে মূল্যায়ন সেভ হয়েছে।');render();
 });
 const age=add(grid(),field(t('Assessment date','মূল্যায়নের তারিখ'),inp('assessmentDate','date',{required:'',max:childToday(),value:childToday()})));
 if(!k.dateOfBirth)age.append(field(t('Recorded age in days','নথিভুক্ত বয়স (দিন)'),inp('documentedAgeDays','number',{min:0,max:7000,step:1})),field(t('Age source','বয়সের উৎস'),sel('documentedAgeSource',[['documented',t('Recorded','নথিভুক্ত')],['estimated',t('Estimated','আনুমানিক')]])));
 else age.append(n('p',t('Birth date: ','জন্মতারিখ: ')+k.dateOfBirth));
 const meas=add(grid(),field(t('Weight (kg)','ওজন (কেজি)'),inp('weightKg','number',{min:.1,max:300,step:.01})),field(t('Length / height (cm)','দৈর্ঘ্য / উচ্চতা (সেমি)'),inp('heightCm','number',{min:.1,max:300,step:.1})),
 field(t('Measurement position','মাপার ভঙ্গি'),sel('position',[['',t('Unrecorded','লেখা নেই')],['length',t('Lying length','শুইয়ে দৈর্ঘ্য')],['height',t('Standing height','দাঁড়িয়ে উচ্চতা')]])),
 field(t('MUAC (mm), when applicable','বাহুর মধ্যভাগের পরিধি (মিমি), প্রযোজ্য হলে'),inp('muacMm','number',{min:1,max:600,step:1})),field(t('Bilateral pitting oedema','দুই পায়ে চাপ দিলে দেবে যাওয়া ফোলা'),sel('oedema',yesOpts())));
 const feed=add(grid(),field(t('Currently breastfed','বর্তমানে বুকের দুধ খায়'),sel('breastFeeding',yesOpts())),field(t('Currently receives complementary food','বর্তমানে পরিপূরক খাবার খায়'),sel('complementaryFeeding',yesOpts())));
 const safetyKeys=new Set(['dangerSigns','medicalComplication']);
 const safety=add(grid(),...contextFields.filter(([k])=>safetyKeys.has(k)).map(([k,en,bn])=>field(t(en,bn),sel(k,yesOpts()))));
 const ctxt=add(grid(),...contextFields.filter(([k])=>!safetyKeys.has(k)).map(([k,en,bn])=>field(t(en,bn),sel(k,yesOpts()))),field(t('Birth weight (kg), if known','জন্মের ওজন (কেজি), জানা থাকলে'),inp('birthWeightKg','number',{min:.1,max:20,step:.01})));
 for(const [txt,el] of [[t('1. Date and age','১. তারিখ ও বয়স'),age],[t('2. Growth measurements','২. বৃদ্ধির মাপ'),meas],[t('3. Feeding status','৩. খাওয়ানোর অবস্থা'),feed]]) f.append(add(n('fieldset',null,{class:'cn-box'}),n('legend',txt),el));
 f.append(add(n('fieldset',null,{class:'cn-box'}),n('legend',t('4. Safety observations','৪. নিরাপত্তা পর্যবেক্ষণ')),safety,
  n('p',t('Keep Unknown if not confirmed. Unknown answers do not qualify for preventive group meal planning.','নিশ্চিত না হলে অজানা রাখুন। উত্তর অজানা হলে প্রতিরোধমূলক দলীয় খাবার পরিকল্পনায় অন্তর্ভুক্ত হবে না।'))));
 f.append(add(n('details',null,{class:'cn-box'}),n('summary',t('Additional observations (optional)','অতিরিক্ত পর্যবেক্ষণ (ঐচ্ছিক)')),ctxt));
 if(editing){
  for(const e of f.elements)if(e.name){const raw=editing[e.name]??editing.context?.[e.name];if(raw!=null)e.value=raw;}
  if(f.elements.assessmentDate)f.elements.assessmentDate.readOnly=true;
  f.append(submit(t('Save correction as a revision','সংশোধন নতুন সংস্করণে সেভ করুন')),btn(t('Cancel correction','সংশোধন বাতিল করুন'),()=>{
   if(pendingDraft&&!confirm(t('Discard unsaved changes?','সেভ হয়নি এমন পরিবর্তন বাদ দেবেন?')))return;
   pendingDraft=false;editAssessmentId='';render();
  }));
 }else f.append(submit(t('Save new assessment','নতুন মূল্যায়ন সেভ করুন')));
 f.classList.add('cn-no-print');
 f.addEventListener('input',()=>pendingDraft=true);
 return add(p,f);
}
function summary(r){
 const p=n('div',null,{class:'cn-section'}),out=score(r),a=out?.anthro;
 p.append(n('h3',t('Assessment result','মূল্যায়নের ফল')+' · '+r.assessmentDate));
 if(out?.age.status!=='exact')p.append(tone(t('Exact age is not verified. Growth scores are unavailable; reported referral signs are still displayed.','সঠিক বয়স যাচাই হয়নি। বৃদ্ধির স্কোর নেই; নথিভুক্ত রেফারালের সংকেত দেখা যাবে।')));
 if(out?.age.status==='exact')p.append(n('p',t('Age: ','বয়স: ')+fnum(out.age.completedMonths,0)+t(' completed months; ',' পূর্ণ মাস; ')+fnum(out.age.ageDays,0)+t(' days.',' দিন।')));
 if(!a){p.append(tone(t('WHO results unavailable. Exact age and reference data are needed.','WHO ফল পাওয়া যাচ্ছে না। সঠিক বয়স ও রেফারেন্স ডাটা প্রয়োজন।')));return p;}
 const refLevel=a.referral?.level;
 p.append(tone(translate(refLevel),refLevel==='urgent'?'cn-alert':'cn-review'));
 if(a.referral?.reasons?.length)p.append(add(n('ul'),...a.referral.reasons.map(x=>n('li',translate(x,reasonText)))));
 const cards=n('div',null,{class:'cn-badges'});
 for(const [k,en,bn] of [['haz','Length/height for age','বয়স অনুযায়ী দৈর্ঘ্য/উচ্চতা'],['waz','Weight for age','বয়স অনুযায়ী ওজন'],['wflz','Weight for length/height','দৈর্ঘ্য/উচ্চতা অনুযায়ী ওজন'],['baz','BMI for age','বয়স অনুযায়ী BMI']]){
  const v=a.scores?.[k];cards.append(add(n('div',null,{class:'cn-stat'}),n('strong',t(en,bn)),n('p','Z: '+fnum(v?.displayZ??v?.z)+' · '+translate(v?.quality??'missing'))));
 }
 p.append(cards);
 const findings=Object.entries(a.findings??{}).map(([key,val])=>[translate(key,{stunting:['Stunting','খর্বতা'],wasting:['Wasting','কৃশতা'],underweight:['Underweight','বয়সের তুলনায় কম ওজন']}),typeof val==='object'&&val!==null?translate(val.severity??val.status??val.classification??'missing'):translate(val)]);
 if(findings.length)p.append(table([t('Screening indicator','স্ক্রিনিং সূচক'),t('Finding','ফল')],findings));
 if(r.context&&Object.values(r.context).some(v=>v==='yes'||v==='no')){
  const observed=contextFields.filter(([k])=>r.context[k]==='yes'||r.context[k]==='no').map(([k,en,bn])=>[t(en,bn),r.context[k]==='yes'?t('Yes','হ্যাঁ'):t('No','না')]);
  if(observed.length)p.append(add(n('details'),n('summary',t('Recorded context, not a diagnosis','নথিভুক্ত পর্যবেক্ষণ, রোগনির্ণয় নয়')),
   table([t('Observation','পর্যবেক্ষণ'),t('Recorded','নথিভুক্ত')],observed),
   n('p',t('Reported barriers may need a feeding, health or WASH assessment. They do not establish the cause of a growth result.','বাধাগুলোর জন্য খাবার, স্বাস্থ্য বা পানি-স্যানিটেশন বিষয়ে আলাদা মূল্যায়ন লাগতে পারে। এগুলো বৃদ্ধির ফলের কারণ প্রমাণ করে না।'))));
 }
 p.append(n('p',t('Source version: ','উৎস সংস্করণ: ')+(a.referenceId??'—')+t(' · Classification uses unrounded Z. A measurement is not a diagnosis.',' · শ্রেণিবিন্যাসে অপরিবর্তিত Z মান ব্যবহৃত হয়। মাপ থেকে রোগনির্ণয় হয় না।')));
 return p;
}
const metricLabels={haz:['Height for age','বয়স অনুযায়ী উচ্চতা'],waz:['Weight for age','বয়স অনুযায়ী ওজন'],wlz:['Weight for length','দৈর্ঘ্য অনুযায়ী ওজন'],whz:['Weight for height','উচ্চতা অনুযায়ী ওজন'],baz:['BMI for age','বয়স অনুযায়ী BMI'],muac:['MUAC trend','বাহুর পরিধির পরিবর্তন']};
function growth(){
 const p=box(t('Growth monitoring','বৃদ্ধি পর্যবেক্ষণ')),measurements=currentRows(),valid=measurements.map(r=>({r,s:score(r)?.anthro})).filter(o=>o.s);
 if(!measurements.length)return add(p,n('p',t('Select a child with assessments.','মূল্যায়ন আছে এমন একটি শিশু বাছুন।')));
 const select=sel('metric',Object.entries(metricLabels).map(([k,x])=>[k,A(x)]));
 const plot=n('div');const draw=()=>{plot.replaceChildren();const k=select.value;
  if(k==='muac'){
   const m=valid.filter(x=>Number.isFinite(x.r.muacMm)&&x.s.muacStatus!=='not-applicable').reverse();
   if(m.length)plot.append(chart(m.map(x=>({x:Date.parse(x.r.assessmentDate)/86400000,y:x.r.muacMm})),null,A(metricLabels.muac),t('Visit date','মূল্যায়নের তারিখ'),'mm',true));
  }else{
   for(const ref of ['who-2006','who-2007']){
    const match=valid.filter(({s})=>s.referenceId===ref&&(k==='wlz'||k==='whz'?s.scores.wflz?.indicator===k&&s.scores.wflz.quality==='valid':s.scores[k]?.quality==='valid'));
    const c=match.length?childAnthroReferenceCurves(tables,{sex:match[0].r.sex,indicator:k,standard:ref}):null;
    if(!c?.rows?.length)continue;
    const points=match.map(({r,s})=>({x:k==='wlz'||k==='whz'?s.adjusted.lengthHeightCm:ref==='who-2006'?s.adjusted.referenceAgeDays:s.adjusted.referenceAgeMonths,y:k==='haz'?s.adjusted.lengthHeightCm:k==='baz'?s.adjusted.bmiKgM2:r.weightKg})).reverse();
    plot.append(chart(points,c,A(metricLabels[k])+' · '+ref.toUpperCase(),t(({day:'Age (days)',month:'Reference age (months)',cm:'Length or height (cm)'})[c.xUnit],({day:'বয়স (দিন)',month:'রেফারেন্স বয়স (মাস)',cm:'দৈর্ঘ্য বা উচ্চতা (সেমি)'})[c.xUnit]),c.yUnit));
   }
  }
  if(!plot.children.length)plot.append(tone(t('No valid points for this chart. Missing or flagged values are not plotted.','এই গ্রাফে দেখানোর মতো গ্রহণযোগ্য মাপ নেই। অনুপস্থিত বা সন্দেহযুক্ত মাপ দেখানো হয়নি।')));
 };select.addEventListener('change',draw);draw();
 p.append(field(t('Chart','গ্রাফ'),select),plot,n('p',t('Reference curves are from WHO LMS data, not from the local records. Trend lines are observations; no automated growth-faltering diagnosis is made.','রেফারেন্স রেখা WHO LMS ডাটা থেকে নেওয়া। শিশুর রেখা বাস্তব মাপ দেখায়; বৃদ্ধি থেমে গেছে কি না সফটওয়্যার নিজে নির্ণয় করে না।')));
 p.append(table([t('Date','তারিখ'),t('Weight (kg)','ওজন (কেজি)'),t('Height / length (cm)','উচ্চতা / দৈর্ঘ্য (সেমি)'),'MUAC (mm)','HAZ / LAZ','WAZ','WHZ / WLZ','BAZ'],measurements.map(r=>{let s=score(r)?.anthro?.scores;return [r.assessmentDate,fnum(r.weightKg),fnum(r.heightCm),fnum(r.muacMm),...['haz','waz','wflz','baz'].map(k=>s?.[k]?.quality==='valid'?fnum(s[k].displayZ):'—')];})));
 p.append(childGrowthComparisonPanel(compareRecentChildMeasurements(measurements,{getAnthro:r=>score(r)?.anthro,today:childToday()}),{language:lang()}));
 return add(p,btn(t('Print growth report','বৃদ্ধির রিপোর্ট প্রিন্ট'),print,{class:'cn-no-print'}));
}
function chart(points,curve,title,xlabel,ylabel,calendar=false){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const s=(tag,attrs={},text=null)=>{const e=document.createElementNS(svg.namespaceURI,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));if(text)e.textContent=text;return e;};
 for(const [k,v] of Object.entries({viewBox:'0 0 560 310',role:'img','aria-label':title,class:'cn-chart'}))svg.setAttribute(k,v);
 svg.append(s('title',{},title));
 const p=points.filter(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)),px=p.map(v=>v.x);
 const min0=Math.min(...px),max0=Math.max(...px),span=Math.max(max0-min0,curve?.xUnit==='day'?60:curve?.xUnit==='month'?3:3);
 const c=curve?.rows.filter(r=>r.x>=min0-.18*span&&r.x<=max0+.18*span)??[];
 const vals=[...p.map(x=>x.y),...c.flatMap(x=>x.values).filter(Number.isFinite)];
 const xmin=Math.min(...px,...c.map(r=>r.x),min0-(c.length?0:2)),xmax=Math.max(...px,...c.map(r=>r.x),max0+(c.length?0:2));
 const ymin=Math.min(...vals),ymax=Math.max(...vals);
 const x=v=>58+(v-xmin)/(xmax-xmin||1)*456,y=v=>242-(v-ymin)/(ymax-ymin||1)*194;
 const raw=(xs,stroke,width,dash)=>{const e=s('polyline',{points:xs.map(z=>x(z.x)+','+y(z.y)).join(' '),fill:'none',stroke,'stroke-width':width});if(dash)e.setAttribute('stroke-dasharray','4 4');return e;};
 svg.append(s('path',{d:'M58 45V246H520',fill:'none',stroke:'currentColor',opacity:.6}),s('text',{x:58,y:28},ylabel),s('text',{x:320,y:286},xlabel));
 for(let i=0;i<4;i++){const v=ymin+(ymax-ymin)*i/3;
   svg.append(s('line',{x1:58,x2:520,y1:y(v),y2:y(v),stroke:'currentColor',opacity:.12}),s('text',{x:8,y:y(v)+4},fnum(v,1)));
 }
 const axis=v=>calendar?new Date(v*86400000).toISOString().slice(0,10):fnum(v,1);
 svg.append(s('text',{x:58,y:265},axis(xmin)),s('text',{x:473,y:265},axis(xmax)));
 if(c.length)curve.zLevels.forEach((z,i)=>{
  if(![-3,-2,0,2,3].includes(z))return;
  const line=c.map(r=>({x:r.x,y:r.values[i]})).filter(r=>Number.isFinite(r.y));if(!line.length)return;
  const stroke=z===0?'var(--cn-teal)':Math.abs(z)===3?'var(--cn-warning)':'var(--cn-curve)';
  svg.append(raw(line,stroke,1.2,z!==0),s('text',{x:518,y:y(line.at(-1).y)+4},z===0?'0':String(z)));
 });
 if(p.length>1)svg.append(raw(p,'var(--cn-blue)',2.6,false));
 p.forEach(o=>svg.append(s('circle',{cx:x(o.x),cy:y(o.y),r:4.2,fill:'var(--cn-blue)'})));
 return add(n('figure'),svg,n('figcaption',title+' · '+t('Blue points: child measurements. Exact data are in the table.','নীল বিন্দু: শিশুর মাপ। সঠিক মান নিচের টেবিলে।')));
}
function feeding(){
 const p=box(t('Feeding and dietary assessment','খাওয়ানো ও খাদ্যাভ্যাস মূল্যায়ন')),r=currentAssessment();
 if(!r)return add(p,n('p',t('Save or select an assessment first.','আগে একটি মূল্যায়ন সেভ করুন বা বাছুন।')));
 const datePicker=sel('date',currentRows().map(x=>[x.id,x.assessmentDate]),r.id);
 datePicker.addEventListener('change',()=>{if(pendingDraft&&!confirm(t('Discard unsaved recall?','সেভ না হওয়া তথ্য বাদ দেবেন?'))){datePicker.value=r.id;return;}assessmentId=datePicker.value;pendingDraft=false;render();});
 p.append(field(t('Assessment date','মূল্যায়নের তারিখ'),datePicker));
 const obs=score(r),age=obs?.age??childAge(r),a=obs?.anthro;
 const guidance=childFeedingGuidance({completedMonths:age.completedMonths,breastfeeding:r.breastFeeding==='yes'?'breastfed':r.breastFeeding==='no'?'not_breastfed':null,referralStatus:a?.referral?.preventivePlanBlocked===false?'clear':null});
 if(guidance.guidance.length)p.append(add(n('ul'),...guidance.guidance.map(item=>{
  const k=Object.values(CHILD_FEEDING_REFERENCES).find(x=>x.id===item.ref);
  return add(n('li',l(item.text)+' '),k?refs(k.id,k.url):null);
 })));
 if(guidance.referenceEstimate)p.append(tone(t('Bangladesh planning reference for complementary food only, excluding breast milk: ','বাংলাদেশি পরিকল্পনা রেফারেন্স, বুকের দুধ বাদে শুধু পরিপূরক খাবার: ')+fnum(guidance.referenceEstimate.kcalPerDay,0)+' kcal/day'));
 if(r.dateOfBirth){
   const second=monthAnniversary(r.dateOfBirth,24);
   p.append(add(n('details',null,{class:'cn-box'}),n('summary',t('First 1,000 days: linked care pathway','প্রথম ১,০০০ দিন: সমন্বিত সহায়তা')),
    n('p',t('Child timeline: birth ', 'শিশুর সময়রেখা: জন্ম ')+r.dateOfBirth+t(' • second birthday ',' • দ্বিতীয় জন্মদিন ')+second),
    n('p',t('Pregnancy and lactation targets stay in Meal Planner. They are not copied to the child and do not estimate breast milk intake.','গর্ভাবস্থা ও স্তন্যদানকালীন লক্ষ্য মিল প্ল্যানারে আলাদা থাকে। তা শিশুর লক্ষ্যে যোগ হয় না এবং বুকের দুধের পরিমাণও ধরে নেয় না।')),
    n('button',t('Open maternal planning','মায়ের পুষ্টি পরিকল্পনা খুলুন'),{type:'button','data-go':'population'})));
 }
 p.append(n('p',t('Previous day and night recall. Survey day cutoffs differ from the feeding-stage calendar. A planned menu is not a recall.','আগের দিন ও রাতের খাওয়ার তথ্য। জরিপের দিনভিত্তিক বয়সসীমা খাওয়ানোর ক্যালেন্ডার বয়স থেকে আলাদা। পরিকল্পিত মেনু খাওয়ার প্রমাণ নয়।')));
 if(age.status!=='exact'||age.ageDays>=730)return add(p,tone(t('WHO–UNICEF priority recall indicators require exact age and the applicable portion of the first 730 days.','WHO–UNICEF সূচকের জন্য সঠিক বয়স ও প্রথম ৭৩০ দিনের প্রযোজ্য সময়সীমা দরকার।')));
 const result=n('div');const show=recall=>{
  const q=calculateIycf({ageDays:age.ageDays,recall});
  const stat={criterion_present:['Criterion present','মানদণ্ড পূরণ হয়েছে'],criterion_absent:['Criterion absent','মানদণ্ড পূরণ হয়নি'],insufficient_recall:['Insufficient recall','খাওয়ার তথ্য অসম্পূর্ণ']};
  result.replaceChildren(table([t('Observed indicator','প্রকৃত তথ্যের সূচক'),t('Result','ফল'),t('Rule','পদ্ধতি')],Object.entries(q.ratings).filter(([,v])=>v.status!=='not_applicable').map(([key,v])=>[l(IYCF_RULES[key].label),translate(v.status,stat),refs(key,IYCF_RULES[key].url)])));
 };
 show(r.recall??null);
 const readOnly=demo||!store;
 const f=form(async (data)=>{
  const responses=Object.fromEntries(Object.entries(data).filter(([k,v])=>v!==''&&k!=='recallConfirmed').map(([k,v])=>[k,Number(v)]));
  const recall={kind:'observed_previous_day_night',responses};
  if(!readOnly){snapshot=await store.reviseAssessment(r.id,{recall},snapshot.revision);assessmentId=r.id;}
  pendingDraft=false;message=readOnly?t('Sample recall calculated. Not saved.','নমুনা তথ্য হিসাব হয়েছে। সেভ হয়নি।'):t('Recall saved as an assessment revision.','মূল্যায়নের সংশোধিত সংস্করণে খাওয়ার তথ্য সেভ হয়েছে।');
  if(readOnly){root.querySelector('.cn-status').textContent=message;show(recall);}else render();
 });
 const g=grid(),fields=[];
 for(const q of IYCF_QUESTIONS){
  if(age.ageDays<183&&(q.kind==='count'||q.key==='5'||q.key==='8'))continue;
  const opts=q.kind==='count'?IYCF_COUNT_OPTIONS:IYCF_ANSWER_OPTIONS;
  const s=sel(q.key,[['',t('Not recorded','লেখা হয়নি')],...opts.map(x=>[String(x.value),l(x.label)])],r.recall?.responses[q.key]);
  const w=field(l(q.label),s);g.append(w);fields.push({q,s,w});
 }
 const conditional=()=>{for(const {q,s,w} of fields){s.disabled=!!q.showIf&&f.elements[q.showIf]?.value!=='1';w.hidden=s.disabled;}};
 const chk=inp('recallConfirmed','checkbox',{required:''});
 f.addEventListener('input',()=>{pendingDraft=true;conditional();});
 f.append(g,add(n('label',null,{class:'cn-actions'}),chk,n('span',t('These are actual foods recalled for the preceding day and night.','এগুলো আগের দিন ও রাতে সত্যিই খাওয়া খাবারের তথ্য।'))),submit(readOnly?t('Calculate sample result','নমুনা ফল হিসাব করুন'):t('Save observed recall','প্রকৃত তথ্য সেভ করুন')));
 conditional();return add(p,result,add(n('details',null,{class:'cn-box'}),n('summary',t('Enter previous-day recall','আগের দিনের খাওয়ার তথ্য দিন')),f),btn(t('Print feeding report','খাওয়ানোর রিপোর্ট প্রিন্ট'),print,{class:'cn-no-print'}));
}
const referralLabels={
 pending:['Pending','অপেক্ষমাণ'],scheduled:['Scheduled','সময় নির্ধারিত'],attended:['Attendance reported','উপস্থিতি জানানো হয়েছে'],
 'unable-to-attend':['Unable to attend','যেতে পারেনি'],declined:['Declined','সম্মত হয়নি'],
 'not-confirmed':['Not confirmed','নিশ্চিত নয়'],'community-clinic':['Community clinic','কমিউনিটি ক্লিনিক'],
 'upazila-health-complex':['Upazila health complex','উপজেলা স্বাস্থ্য কমপ্লেক্স'],'district-hospital':['District hospital','জেলা হাসপাতাল'],
 'specialist-facility':['Specialist facility','বিশেষায়িত সেবাকেন্দ্র'],'other-health-facility':['Other facility','অন্য স্বাস্থ্যকেন্দ্র'],
 'not-reviewed':['Not reviewed','পর্যালোচনা হয়নি'],'professional-review-recorded':['Professional review recorded','পেশাজীবীর পর্যালোচনা নথিভুক্ত'],
 'reassessment-advised':['Reassessment advised','আবার মূল্যায়নের পরামর্শ'],'follow-up-advised':['Follow-up advised','ফলোআপের পরামর্শ'],
 'routine-review':['Routine review','নিয়মিত পর্যালোচনা'],urgent:['Urgent','জরুরি'],'professional-assessment':['Professional assessment','স্বাস্থ্যকর্মীর মূল্যায়ন']
};
function referrals(){
 const p=box(t('Referral and follow-up','রেফারাল ও ফলোআপ')),r=currentAssessment();
 if(!r)return add(p,n('p',t('Select a child with a saved assessment.','সেভ করা মূল্যায়ন আছে এমন শিশু বাছুন।')));
 const a=score(r)?.anthro;
 if(a)p.append(tone(translate(a.referral.level),a.referral.level==='urgent'?'cn-alert':'cn-review'));
 p.append(n('p',t('Printing is not completion. Attendance is recorded only after you report it.','রিপোর্ট প্রিন্ট করা মানে রেফারাল শেষ নয়। আপনি জানালে তবেই উপস্থিতি নথিভুক্ত হবে।')));
 const existing=demo?[]:snapshot.referrals.filter(x=>x.childId===selected).sort((a,b)=>b.referralDate.localeCompare(a.referralDate));
 for(const item of existing){
  const d=n('details',null,{class:'cn-box'});
  d.append(n('summary',item.referralDate+' · '+translate(item.urgency,referralLabels)+' · '+translate(item.status,referralLabels)));
  d.append(n('p',item.reasons.map(x=>translate(x,reasonText)).join(' · ')));
  const f=form(async data=>{
   snapshot=await store.updateReferral(item.id,{status:data.status,completionDate:data.completionDate||null,followUpDate:data.followUpDate||null,destination:data.destination,
    professionalReview:data.professionalReview,reassessmentId:data.reassessmentId||null},snapshot.revision);
   pendingDraft=false;message=t('Referral record updated.','রেফারাল রেকর্ড আপডেট হয়েছে।');render();
  });
  f.addEventListener('input',()=>pendingDraft=true);
  const choices=opts=>opts.map(x=>[x,translate(x,referralLabels)]);
  f.append(add(grid(),field(t('Status','অবস্থা'),sel('status',choices(CHILD_REFERRAL_STATUSES),item.status)),field(t('Destination type','রেফারালের গন্তব্যের ধরন'),sel('destination',choices(CHILD_REFERRAL_DESTINATIONS),item.destination)),
   field(t('Reported attendance date','জানানো উপস্থিতির তারিখ'),inp('completionDate','date',{max:childToday(),value:item.completionDate??''})),
   field(t('Follow-up date','ফলোআপের তারিখ'),inp('followUpDate','date',{value:item.followUpDate??''})),
   field(t('Professional review record','পেশাজীবীর পর্যালোচনার রেকর্ড'),sel('professionalReview',choices(CHILD_REFERRAL_REVIEWS),item.professionalReview)),
   field(t('Linked later reassessment','সংযুক্ত পরবর্তী মূল্যায়ন'),sel('reassessmentId',[['',t('None','নেই')],...currentRows().filter(x=>x.assessmentDate>item.referralDate).map(x=>[x.id,x.assessmentDate])],item.reassessmentId??''))),submit(t('Update follow-up','ফলোআপ আপডেট করুন')));
  p.append(add(d,f));
 }
 if(!demo&&store){
  const f=form(async data=>{
   const fromEngine=a?.referral?.reasons?.filter(x=>CHILD_REFERRAL_REASONS.includes(x))??[];
   const urgency=a?.referral?.level==='urgent'?'urgent':a?.referral?.level==='professional-assessment'?'professional-assessment':'routine-review';
   snapshot=await store.recordReferral({childId:r.childId,assessmentId:r.id,referralDate:data.referralDate,followUpDate:data.followUpDate||null,urgency,reasons:fromEngine.length?fromEngine:['manual-health-worker-review'],destination:data.destination},snapshot.revision);
   pendingDraft=false;message=t('Referral recorded. No appointment was made.','রেফারাল নথিভুক্ত হয়েছে। কোনো অ্যাপয়েন্টমেন্ট করা হয়নি।');render();
  });f.addEventListener('input',()=>pendingDraft=true);
  f.append(add(grid(),field(t('Date', 'তারিখ'),inp('referralDate','date',{required:'',value:childToday(),min:r.assessmentDate,max:childToday()})),
   field(t('Destination type','গন্তব্যের ধরন'),sel('destination',CHILD_REFERRAL_DESTINATIONS.map(x=>[x,translate(x,referralLabels)]))),
   field(t('Follow-up (optional)','ফলোআপ (ঐচ্ছিক)'),inp('followUpDate','date',{min:childToday()}))),submit(t('Record referral','রেফারাল নথিভুক্ত করুন')));
  p.append(add(n('fieldset',null,{class:'cn-box'}),n('legend',t('New referral','নতুন রেফারাল')),f));
 }
 return add(p,btn(t('Print referral summary','রেফারাল রিপোর্ট প্রিন্ট'),print,{class:'cn-no-print'}));
}
function reference(){
 const p=box(t('Scientific sources and data controls','বৈজ্ঞানিক উৎস ও তথ্য নিয়ন্ত্রণ'));
 const sources=[
 ['WHO 2006 Child Growth Standards','https://www.who.int/tools/child-growth-standards'],
 ['WHO 2007 Growth Reference','https://www.who.int/tools/growth-reference-data-for-5to19-years'],
 ['WHO 2023 wasting and nutritional oedema','https://www.who.int/publications/i/item/9789240082830'],
 ['WHO–UNICEF 2021 feeding indicators','https://www.who.int/publications/i/item/9789240018389'],
 ...Object.values(CHILD_FEEDING_REFERENCES).map(x=>[x.id+' · '+x.section,x.url]),
 [MONITORING_SOURCES.method.publication,MONITORING_SOURCES.method.url],
 [NATIONAL_CONTEXT.observed.publication,NATIONAL_CONTEXT.observed.url]
 ];
 p.append(add(n('ul'),...sources.map(x=>add(n('li'),refs(...x)))));
 p.append(n('p',t('Clinical review, nationally approved referral workflows and field validation are separate release gates. Neither this programme nor its tables establish a diagnosis.','ক্লিনিক্যাল পর্যালোচনা, জাতীয়ভাবে অনুমোদিত রেফারাল প্রক্রিয়া ও মাঠ যাচাই আলাদা ধাপ। এই হিসাব থেকে রোগনির্ণয় হয় না।')));
 if(!store)return p;
 const s=box(t('Local backup and deletion','স্থানীয় ব্যাকআপ ও রেকর্ড মুছুন'));
 s.append(tone(t('A backup contains dates of birth and health measurements. Anyone with the unencrypted file can read them. Do not upload a backup to GitHub or share it casually.','ব্যাকআপে জন্মতারিখ ও স্বাস্থ্যতথ্য থাকে। এনক্রিপশন না থাকায় ফাইলটি পেলে অন্য কেউ পড়তে পারবে। GitHub-এ আপলোড বা অসতর্কভাবে শেয়ার করবেন না।')));
 s.append(btn(t('Export child registry backup','শিশু রেজিস্ট্রির ব্যাকআপ নিন'),async()=>{
  if(confirm(t('Allow export of sensitive local records to a readable backup file?','সংবেদনশীল স্থানীয় রেকর্ড পড়া যায় এমন ফাইলে এক্সপোর্ট করতে সম্মতি দিচ্ছেন?')))dl('nutriplan-child-sensitive-backup.json',await store.exportBackup({consent:true}));
 }));
 const f=inp('backup','file',{accept:'application/json,.json'}),out=n('div');
 s.append(field(t('Backup file to validate','যাচাইয়ের জন্য ব্যাকআপ ফাইল'),f),btn(t('Preview import','ইমপোর্টের পূর্বরূপ'),async()=>{
  const file=f.files[0];if(!file||file.size>8e6)throw Error(t('Choose a JSON file under 8 MB','৮ MB-এর কম আকারের JSON ফাইল বাছুন'));
  const q=await store.previewImport(await file.text());
  out.replaceChildren(n('p',t('Children / assessments / referrals / revisions: ','শিশু / মূল্যায়ন / রেফারাল / সংশোধন: ')+[q.children,q.assessments,q.referrals,q.historicalRevisions].join(' / ')),
   btn(t('Confirm merge into local registry','স্থানীয় রেজিস্ট্রিতে যোগ করুন'),async()=>{
    if(!confirm(t('Import and merge sensitive records into this browser?','সংবেদনশীল তথ্য এই ব্রাউজারে যোগ করবেন?')))return;
    snapshot=await store.applyImport(q,{consent:true});message=t('Backup imported without replacing existing IDs.','আগের আইডি না বদলে ব্যাকআপ যোগ হয়েছে।');render();
   }));
 }),out);
 const choose=sel('deleteChild',[['',t('Select a child to delete','মুছতে শিশুর আইডি বাছুন')],...snapshot.children.map(x=>[x.id,x.id.slice(0,12)])]);
 s.append(field(t('Permanent local deletion','স্থানীয় রেকর্ড স্থায়ীভাবে মুছুন'),choose),btn(t('Delete child and all local history','শিশু ও সব স্থানীয় ইতিহাস মুছুন'),async()=>{
  if(!choose.value)throw Error(t('Choose a child ID first','আগে একটি শিশুর আইডি বাছুন'));
  if(!confirm(t('Permanently delete this child’s local records, revisions, referrals and maternal link?', 'এই শিশুর মূল্যায়ন, পুরোনো সংস্করণ, রেফারাল ও মায়ের সঙ্গে সংযোগ স্থানীয়ভাবে স্থায়ীভাবে মুছবেন?')))return;
  snapshot=await store.deleteChild(choose.value,snapshot.revision,{confirm:true});
  if(selected===choose.value)selected='';assessmentId='';message=t('Local records deleted. Existing backup files were not changed.','স্থানীয় রেকর্ড মুছে গেছে। আগে নেওয়া ব্যাকআপ বদলানো হয়নি।');render();
 }));
 return add(p,s);
}
const names={stunting:['Stunting','খর্বতা'],wasting:['Wasting','কৃশতা'],underweight:['Underweight','বয়সের তুলনায় কম ওজন']};
function monitoring(){
 const p=box(t('Programme monitoring and national context','কর্মসূচির ফলাফল ও জাতীয় প্রেক্ষাপট'));
 const national=NATIONAL_CONTEXT.observed,summit=NATIONAL_CONTEXT.summit;
 p.append(table([t('Indicator','সূচক'),'MICS 2025',t('Supplied summit figure','ব্যবহারকারীর দেওয়া সামিটের মান'),t('Supplied 2030 target','ব্যবহারকারীর দেওয়া ২০৩০ লক্ষ্য')],Object.keys(names).map(k=>[A(names[k]),fnum(national.indicators[k].percent)+'% (n='+fnum(national.indicators[k].n,0)+')',fnum(summit.indicators[k].reported)+'%','< '+fnum(summit.indicators[k].target)+'%'])));
 p.append(add(n('p'),refs(national.publication,national.url),n('span',' · '+t('MICS is a published survey. The supplied summit notice was not available to verify; its figures are not a live national feed or adopted target.','MICS প্রকাশিত জরিপ। সামিটের মূল নোটিশ যাচাই করা যায়নি; এর সংখ্যা লাইভ জাতীয় তথ্য বা সরকার অনুমোদিত লক্ষ্য নয়।'))));
 if(!snapshot||!tables)return p;
 const result=n('div');
 const f=form(async data=>{
  if(data.asOf>childToday()||data.from>data.asOf)throw Error(t('Choose a valid reporting period','রিপোর্টের সঠিক সময়সীমা বাছুন'));
  snapshot=await store.read();
  const referenceVersion='who-2006-local-measured-only-v1';
  const runReport=(from,asOf)=>summarizeChildOutcomes({assessments:snapshot.assessments.map(r=>({...r,oedema:r.oedema==='yes'?'present':r.oedema})),from,asOf,scopeId:'local-registry',referenceVersion,getAge:r=>{const x=childAge(r);return {completedMonths:x.completedMonths,reliable:x.status==='exact'};},
  getIndicators:r=>{const a=score({...r,oedema:r.oedema==='present'?'yes':r.oedema})?.anthro;
   const quality=x=>x?.quality==='valid'?{status:'valid',z:x.z}:{status:x?.quality==='implausible'?'implausible':x?.reason==='oedema-invalidates-weight-based-z'?'oedema':x?.reason==='reference-not-available'?'referenceUnavailable':x?.quality==='excluded'&&x?.reason!=='oedema-status-required'?'invalid':'missing'};
   return {referenceVersion,indicators:{stunting:quality(a?.scores.haz),wasting:quality(a?.scores.wflz),underweight:quality(a?.scores.waz)}};
  }});
  const current=runReport(data.from,data.asOf);let baseline=null,change=null;
  if(data.baseFrom||data.baseTo){
   if(!data.baseFrom||!data.baseTo||data.baseTo>=data.from)throw Error(t('Baseline needs two dates before the current period','বর্তমান সময়সীমার আগের দুটি বেসলাইন তারিখ দিন'));
   baseline=runReport(data.baseFrom,data.baseTo);change=compareChildOutcomes(baseline,current);
  }
  const feedReport=summarizeIycfCohort({assessments:snapshot.assessments,from:data.from,asOf:data.asOf,getAge:childAge});
  const follow=summarizeChildFollowUp({from:data.from,asOf:data.asOf,referrals:snapshot.referrals.map(r=>{
   const later=snapshot.assessments.find(a=>a.id===r.reassessmentId);
   return {...r,status:r.status==='attended'?'completed':r.status,completedOn:r.completionDate,followUpStatus:later?'completed':null,followedUpOn:later?.assessmentDate??null};
  })});
  result.replaceChildren(n('p',t('Children assessed / assessment encounters: ','মূল্যায়িত শিশু / মূল্যায়নের সংখ্যা: ')+fnum(current.uniqueChildrenAssessed,0)+' / '+fnum(current.encounters,0)),
   table([t('Indicator','সূচক'),t('Baseline %','বেসলাইন %'),t('Observed %','দেখা গেছে %'),t('Valid n','গ্রহণযোগ্য সংখ্যা'),t('Excluded / missing','বাদ / অনুপস্থিত'),t('Change (pp)','পরিবর্তন (শতাংশ-পয়েন্ট)')],Object.keys(names).map(k=>{
    const m=current.indicators[k];return [A(names[k]),fnum(baseline?.indicators[k].observedPercent),fnum(m.observedPercent),fnum(m.valid,0),fnum(m.excluded,0),fnum(change?.deltas[k])];
   })),
   n('p',t('Linked reassessment coverage: ','সংযুক্ত পুনর্মূল্যায়নের হার: ')+fnum(follow.followUpCoverage??follow.followUpCoveragePercent)+(Number.isFinite(follow.followUpCoveragePercent)?'%':'')),
   n('p',t('Counts may overlap across indicators. One latest visit per child; weight-based outcome analyses exclude oedema. Measured local observations only. No national prevalence or programme impact inferred.','এক শিশুর একাধিক সূচকে সমস্যা থাকতে পারে। প্রতি শিশুর সর্বশেষ মাপ ধরা হয়েছে; ফোলা থাকলে ওজননির্ভর সূচকে সেই মাপ ধরা হয়নি। এটি স্থানীয় পর্যবেক্ষণ, জাতীয় হার বা কর্মসূচির প্রভাব নয়।')));
  result.append(n('h3',t('Observed feeding indicators','প্রকৃত খাওয়ানোর সূচক')),table([
   t('Indicator','সূচক'),t('Observed % (known only)','প্রকৃত % (শুধু জানা তথ্য)'),t('Known n','জানা সংখ্যা'),t('Missing / insufficient recall','অনুপস্থিত / অসম্পূর্ণ খাওয়ার তথ্য')
  ],Object.entries(feedReport.indicators).map(([key,x])=>[refs(l(IYCF_RULES[key].label),IYCF_RULES[key].url),fnum(x.local.percent),fnum(x.local.denominator,0),fnum(x.local.missingActualRecall+x.local.insufficientRecall,0)])),n('p',t('Local known-response estimates only; these are not representative survey results. Planned feeding never enters the recall numerator.','শুধু স্থানীয় জানা তথ্যের হার, প্রতিনিধিত্বমূলক জরিপ নয়। পরিকল্পিত খাবারের তথ্য জরিপের লবে ধরা হয় না।')));
  const reports=buildChildProgrammeReports({current,baseline,feeding:feedReport,followUp:follow});
  result.append(renderChildProgrammeReportPanel({reports,lang:lang()}));
  if(current.uniqueChildrenAssessed>=10)result.append(btn(t('Export aggregate totals (no individual IDs)','সমষ্টিগত মোট এক্সপোর্ট (ব্যক্তিগত আইডি ছাড়া)'),()=>{
   if(confirm(t('Export local aggregate statistics? Review re-identification risks before sharing.','স্থানীয় সমষ্টিগত হিসাব এক্সপোর্ট করবেন? শেয়ার করার আগে পরিচয় অনুমান করা যায় কি না দেখুন।')))dl('nutriplan-child-aggregate.json',exportChildProgrammeAggregate(reports,{confirmed:true}));
  }));
 });
 const y=childToday();
 f.append(add(grid(),field(t('Current from','বর্তমান শুরুর তারিখ'),inp('from','date',{required:'',value:y.slice(0,4)+'-01-01'})),field(t('Current to','বর্তমান শেষ তারিখ'),inp('asOf','date',{required:'',value:y,max:y})),
 field(t('Baseline from (optional)','বেসলাইন শুরুর তারিখ (ঐচ্ছিক)'),inp('baseFrom','date')),field(t('Baseline to (optional)','বেসলাইন শেষ তারিখ (ঐচ্ছিক)'),inp('baseTo','date'))),submit(t('Compare local outcomes','স্থানীয় ফল তুলনা করুন')));
 return add(p,f,result,btn(t('Print monitoring report','পর্যবেক্ষণ রিপোর্ট প্রিন্ট'),print,{class:'cn-no-print'}));
}
const meals=[['breakfast','Breakfast','সকাল'],['lunch','Lunch','দুপুর'],['snack','Snack','নাশতা'],['dinner','Dinner','রাত']];
const textures=[['mashed','Mashed','চটকানো'],['finely-chopped','Finely chopped','মিহি কুচি'],
 ['reviewed-soft-finger-food','Reviewed soft finger food','যাচাই করা নরম হাতে খাওয়ার খাবার'],['modified-family','Modified family food','শিশুর উপযোগী করে বদলানো পারিবারিক খাবার'],['reviewed-family','Reviewed family food','যাচাই করা পারিবারিক খাবার']];
let eligibilityRevision=null,cohortList=[],eligibilityWindow=null,planningMembers=new Map();
function buildCohorts(data){
 const newer=new Map(),duplicates=new Set();
 for(const r of snapshot.assessments.filter(x=>x.assessmentDate>=data.from&&x.assessmentDate<=data.to).sort(byDate)){
  const best=newer.get(r.childId);
  if(!best)newer.set(r.childId,r);
  else if(best.assessmentDate===r.assessmentDate)duplicates.add(r.childId);
 }
 const map=new Map(),members=new Map();let held=0;
 for(const [cid,row] of newer){
  const assessed=score(row);
  const unresolved=snapshot.referrals.some(f=>f.childId===cid&&f.urgency!=='routine-review'&&(
    f.status!=='attended'||f.professionalReview!=='professional-review-recorded'||f.reassessmentId!==row.id));
  if(row.context?.dangerSigns!=='no'||row.context?.medicalComplication!=='no'||!assessed?.anthro||duplicates.has(cid)||unresolved||assessed.anthro.referral.preventivePlanBlocked||assessed.age.completedMonths<6){held++;continue;}
  if(assessed.age.completedMonths<24&&row.breastFeeding!=='yes'&&row.breastFeeding!=='no'){held++;continue;}
  const ageNow=childAge({dateOfBirth:row.dateOfBirth,assessmentDate:data.to});
  if(ageNow.status!=='exact'||ageNow.completedMonths!==assessed.age.completedMonths){held++;continue;}
  const age=ageNow.completedMonths,sex=row.sex.toUpperCase(),bf=row.breastFeeding,key=[age,sex,bf].join('_');
  if(!map.has(key))map.set(key,{id:'cohort_'+key,kind:'child-cohort',minAgeMonths:age,maxAgeMonths:age,count:0,sex,breastfeeding:bf,eligibility:'preventive_eligible',eligibilityRecordRef:'selected-reviewed-assessments',
    label:fnum(age,0)+t(' months',' মাস')+' · '+(sex==='M'?t('male','ছেলে'):t('female','মেয়ে'))+' · '+(bf==='yes'?t('breastfed','বুকের দুধ খায়'):bf==='no'?t('not breastfed','বুকের দুধ খায় না'):t('feeding status unknown','দুধের অবস্থা অজানা'))});
  map.get(key).count++; const gid=map.get(key).id;if(!members.has(gid))members.set(gid,[]);members.get(gid).push(row.dateOfBirth);
 }
 return {groups:[...map.values()].sort((a,b)=>a.minAgeMonths-b.minAgeMonths),unique:newer.size,held,members};
}
function programmePlan(rows,groups){
 const dishes=new Map(),recipes=new Map();
 for(const row of rows){
  const key=row.date+'|'+row.slot;
  if(!dishes.has(key))dishes.set(key,{date:row.date,slot:row.slot,dishes:[]});
  const meal=dishes.get(key);let detail=meal.dishes.find(x=>x.recipeId===row.recipeId);
  if(!detail){detail={recipeId:row.recipeId,allocations:[],buffer:0};meal.dishes.push(detail);}
  detail.allocations.push({cohortId:row.cohortId,mode:'reviewed-grams',grams:row.grams,review:row.review});
  recipes.set(row.recipeId,{id:row.recipeId,recipe:row.recipe});
 }
 const id=programmeInput?.id??'child_'+crypto.randomUUID();
 return {kind:'child-programme',id,schema:1,name:t('Child preventive feeding plan','শিশুদের প্রতিরোধমূলক খাবার পরিকল্পনা'),
  groups,dates:[...new Set(rows.map(x=>x.date))].sort(),meals:[...dishes.values()],recipes:[...recipes.values()]};
}
async function requireFreshReview(active){
 const food=getFoodState();
 const [fresh,foodIsCurrent]=await Promise.all([store.read(),isFoodStatePersistedCurrent(food)]),live=getRecipeLibrary();
 if(!foodIsCurrent||!active||programmeOps!==active||!programmeInput||fresh.revision!==eligibilityRevision||eligibilityWindow?.to!==childToday()||
    JSON.stringify(getRecipeProfiles())!==active.profileSignature||food.revision!==active.foodRevision||food!==active.foodState||
    !areSavedChildRecipesCurrent(programmeInput.recipes)||programmeInput.recipes.some(r=>JSON.stringify(live.find(x=>x.id===r.id)?.recipe)!==JSON.stringify(r.recipe))){
  throw Error(t('Source records changed. Rebuild cohorts and review the plan.','উৎসের তথ্য বদলেছে। দল তৈরি করে পরিকল্পনা আবার পর্যালোচনা করুন।'));
 }
 return active.reviewed;
}
function addSavedProgramme(p,active=null,onArchiveChange){
 const host=n('section',null,{class:'cn-box cn-no-print','aria-label':t('Saved child operations','শিশু কর্মসূচির সেভ করা হিসাব')});
 p.append(host);
 // View historical aggregate snapshots after reload without reconstructing a clinical review.
 // Durable writes require the exact active review and fresh source checks.
 void mountChildProgrammeOperations(host,{lang:lang(),reviewed:active?.reviewed??null,getFreshReview:active?()=>requireFreshReview(active):null,onArchiveChange});
 return p;
}
function planning(){
 const p=box(t('Child cohort menu, serving and procurement','শিশু-দলের মেনু, পরিবেশন ও কেনাকাটা'));
 p.append(n('p',t('Review latest assessments and portions before planning. Review does not certify food safety or replace a health worker. Referral flags, missing measurements and unconfirmed danger signs or complications keep a child out of planning. A date filter is not clinical clearance.','খাবার পরিকল্পনার আগে সর্বশেষ মূল্যায়ন ও খাবারের পরিমাণ পর্যালোচনা করুন। এটি খাবারের নিরাপত্তা সনদ বা স্বাস্থ্যকর্মীর বিকল্প নয়। রেফারালের সংকেত, অনুপস্থিত মাপ বা বিপদসংকেত ও জটিলতার অবস্থা নিশ্চিত না হলে শিশু পরিকল্পনায় ঢোকে না। শুধু তারিখ বাছাই ক্লিনিক্যাল ছাড়পত্র নয়।')));
 if(!store||!tables)return addSavedProgramme(add(p,tone(t('The local registry and WHO tables must be available.','স্থানীয় রেজিস্ট্রি ও WHO টেবিল দরকার।'))));
 const fs=form(async data=>{
  if(data.to!==childToday()||data.from>data.to)throw Error(t('Choose a valid screening window','স্ক্রিনিংয়ের সঠিক সময়সীমা বাছুন'));
  snapshot=await store.read();const {groups,unique,held,members}=buildCohorts(data);
  cohortList=groups;planningMembers=members;eligibilityRevision=snapshot.revision;eligibilityWindow={from:data.from,to:data.to};mealRows=[];programmeInput=null;programmePreview=null;programmeOps=null;
  message=t('Reviewed latest assessments: ','সর্বশেষ মূল্যায়ন দেখা হয়েছে: ')+fnum(unique,0)+t('; held from planning: ','; পরিকল্পনার বাইরে: ')+fnum(held,0);
  render();
 });
 const y=childToday();
 fs.append(add(grid(),field(t('Screened from','স্ক্রিনিং শুরু'),inp('from','date',{required:'',value:eligibilityWindow?.from??y.slice(0,4)+'-01-01'})),
 field(t('Screened to','স্ক্রিনিং শেষ'),inp('to','date',{required:'',readonly:'',value:y}))),submit(t('Build cohorts from local assessments','স্থানীয় মূল্যায়ন থেকে দল তৈরি করুন')));
 p.append(fs);
 if(!cohortList.length)return addSavedProgramme(p);
 p.append(table([t('Eligible cohort','পরিকল্পনায় যোগ্য দল'),t('Children','শিশুর সংখ্যা'),t('Complementary food reference (kcal/day, not total)','পরিপূরক খাবারের রেফারেন্স (কিলোক্যালরি/দিন, মোট নয়)')],cohortList.map(g=>{
  const q=childRequirements({ageMonths:g.minAgeMonths,sex:g.sex,breastfeeding:g.breastfeeding}).complementaryDaily.energy_kcal;
  return [g.label,fnum(g.count,0),fnum(q?.range?.[0])];
 })));
 const requirementNames={energy_kcal:['Energy','শক্তি'],protein_g:['Protein','প্রোটিন'],fat_pct_energy:['Fat share of energy','শক্তির মধ্যে ফ্যাটের ভাগ'],fibre_g:['Fibre','খাদ্য আঁশ'],carb_g:['Carbohydrate','কার্বোহাইড্রেট'],iron_mg:['Iron','আয়রন'],zinc_mg:['Zinc','জিঙ্ক'],calcium_mg:['Calcium','ক্যালসিয়াম'],vitamin_a_req_mcg:['Vitamin A','ভিটামিন এ'],vitamin_d_mcg:['Vitamin D','ভিটামিন ডি'],vitamin_b12_mcg:['Vitamin B12','ভিটামিন বি১২'],folate_dfe_mcg:['Folate','ফোলেট']};
 const rr=add(n('details',null,{class:'cn-box'}),n('summary',t('Daily cohort reference report','দলের দৈনিক রেফারেন্স রিপোর্ট')));
 rr.append(n('p',t('Whole-diet reference values are not portions or per-meal goals. Iron and zinc remain unresolved without reviewed dietary bioavailability.','পূর্ণ খাদ্যের দৈনিক রেফারেন্স পরিবেশনের পরিমাণ বা এক বেলার লক্ষ্য নয়। খাদ্য থেকে শোষণের অনুমান পর্যালোচিত না হলে আয়রন ও জিঙ্কের হিসাব দেখানো হয় না।')));
 for(const g of cohortList){
  const ref=childRequirements({ageMonths:g.minAgeMonths,sex:g.sex,breastfeeding:g.breastfeeding});
  rr.append(n('h3',g.label),table([t('Nutrient','পুষ্টি উপাদান'),t('Daily reference','দৈনিক রেফারেন্স'),t('Reference ID','রেফারেন্স আইডি')],
   Object.entries(ref.wholeDietDaily).map(([k,v])=>[A(requirementNames[k]),v?(v.range[0]===v.range[1]?fnum(v.range[0]):v.range.map(x=>fnum(x)).join('–'))+' '+v.unit:t('Unresolved','নির্ধারিত নয়'),v?refs(v.id,v.url):'—'])));
 }
 p.append(rr);
 const lib=getRecipeLibrary(),profile=getRecipeProfiles();
 if(!lib.length||!profile)return addSavedProgramme(add(p,n('p',t('Save a recipe in Recipe Studio. Cooking profiles and known yield must be available.','রেসিপি স্টুডিওতে রেসিপি সেভ করুন। রান্নার প্রোফাইল ও ফলন জানা থাকতে হবে।')),
  n('button',t('Open Recipe Studio','রেসিপি স্টুডিও খুলুন'),{type:'button','data-go':'recipe'})));
 const f=form(async data=>{
  const fresh=await store.read();if(fresh.revision!==eligibilityRevision||eligibilityWindow?.to!==childToday())throw Error(t('Registry changed. Build cohorts again.','রেজিস্ট্রি বদলেছে। দল আবার তৈরি করুন।'));
  const recipe=getRecipeLibrary().find(x=>x.id===data.recipeId)?.recipe,cohort=cohortList.find(x=>x.id===data.cohortId);
  if(data.date<childToday()||!cohort||!(planningMembers.get(data.cohortId)??[]).length||
     !planningMembers.get(data.cohortId).every(dateOfBirth=>{
       const x=childAge({dateOfBirth,assessmentDate:data.date},{today:data.date});
       return x.status==='exact'&&x.completedMonths===cohort.minAgeMonths;
     }))throw Error(t('Meal date crosses the reviewed age or is past. Obtain an updated review.','পরিবেশনের তারিখে পর্যালোচিত বয়স বদলাবে বা তারিখ পেরিয়েছে। নতুন পর্যালোচনা প্রয়োজন।'));
  if(!recipe||!cohort||!data.reviewed)throw Error(t('Select a recipe and cohort and review safety and grams.','রেসিপি ও দল বাছুন এবং নিরাপত্তা ও গ্রাম যাচাই করুন।'));
  if(!Number.isFinite(num(data.grams))||num(data.grams)<=0)throw Error(t('Enter positive, reviewed grams per child','শিশুপ্রতি পর্যালোচিত পরিমাণ গ্রামে দিন'));
  const row={date:data.date,slot:data.slot,recipeId:data.recipeId,recipe,cohortId:data.cohortId,grams:num(data.grams),review:{recipeId:data.recipeId,recipeSignature:childRecipeReviewSignature(recipe),cohortId:data.cohortId,date:childToday(),userConfirmed:true,texture:data.texture,chokingChecked:true,allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true}};
  const next=[...mealRows.filter(x=>!(x.date===row.date&&x.slot===row.slot&&x.recipeId===row.recipeId&&x.cohortId===row.cohortId)),row];
  const plan=programmePlan(next,cohortList);
  const preview=previewChildProgramme(getFoodState(),getRecipeProfiles(),plan);
  mealRows=next;programmeInput=plan;programmePreview=preview;programmeOps=null;
  message=t('Dish added to the reviewed-portion draft.','পর্যালোচিত পরিমাণসহ পদ খসড়ায় যোগ হয়েছে।');render();
 });
 f.append(add(grid(),field(t('Feeding date','খাওয়ানোর তারিখ'),inp('date','date',{required:'',value:y,min:y})),
 field(t('Meal','বেলা'),sel('slot',meals.map(([id,en,bn])=>[id,t(en,bn)]))),field(t('Recipe from your library','লাইব্রেরি থেকে রেসিপি'),sel('recipeId',lib.map(x=>[x.id,x.recipe.name]))),
 field(t('Child cohort','শিশু দল'),sel('cohortId',cohortList.map(g=>[g.id,g.label]))),
 field(t('Reviewed cooked grams per child','শিশুপ্রতি পর্যালোচিত রান্না খাবার (গ্রাম)'),inp('grams','number',{required:'',min:.1,max:10000,step:.1})),
 field(t('Reviewed texture','পর্যালোচিত টেক্সচার'),sel('texture',textures.map(([id,en,bn])=>[id,t(en,bn)])))),
 add(n('label',null,{class:'cn-actions'}),inp('reviewed','checkbox',{required:''}),n('span',t('A responsible reviewer checked the age, grams, texture, choking hazards, allergens and preparation for this exact recipe and cohort.','দায়িত্বপ্রাপ্ত পর্যালোচক এই রেসিপি ও দলের বয়স, গ্রাম, টেক্সচার, গলায় আটকানোর ঝুঁকি, অ্যালার্জি ও প্রস্তুতি যাচাই করেছেন।'))),submit(t('Preview / add dish','পদের হিসাব দেখে যোগ করুন')));
 p.append(f);
 if(!programmePreview)return addSavedProgramme(p);
 const out=box(t('Planned dishes and servings','পরিকল্পিত পদ ও পরিবেশন'));
 const hdr=[t('Day','দিন'),t('Meal','বেলা'),t('Dish','পদ'),t('Cohort','দল'),t('Children','শিশু'),t('Cooked g / child','রান্না গ্রাম / শিশু'),t('Planned kcal / child','পরিকল্পিত কিলোক্যালরি / শিশু'),t('Action','করণীয়')];
 const body=programmePreview.dishes.map((r,i)=>[r.date,t(...(meals.find(m=>m[0]===r.slot)?.slice(1)??[r.slot,r.slot])),r.recipe,r.group,fnum(r.count,0),fnum(r.grams),fnum(r.energy),btn(t('Remove','সরান'),()=>{
   mealRows=mealRows.filter(x=>!(x.date===r.date&&x.slot===r.slot&&x.recipeId===r.recipeId&&x.cohortId===r.groupId));
   programmeInput=mealRows.length?programmePlan(mealRows,cohortList):null;programmePreview=programmeInput?previewChildProgramme(getFoodState(),getRecipeProfiles(),programmeInput):null;programmeOps=null;render();
 },{'aria-label':t('Remove dish row ','পদের সারি সরান ')+(i+1),class:'cn-no-print'})]);
 out.append(table(hdr,body));
 const density=n('details',null,{class:'cn-box'});
 density.append(n('summary',t('Nutrient density and known data','পুষ্টির ঘনত্ব ও উপলব্ধ তথ্য')));
 programmePreview.details.forEach(d=>density.append(n('h3',d.recipe+' · '+d.date),table([t('Nutrient','পুষ্টি উপাদান'),t('Per 100 g','প্রতি ১০০ গ্রাম'),t('Per 100 kcal','প্রতি ১০০ কিলোক্যালরি'),t('Data status','তথ্যের অবস্থা')],d.density.map(v=>[v.label+' ('+v.unit+')',fnum(v.per100g),fnum(v.per100kcal),v.status]))));
 out.append(density);
 out.append(btn(t('Review and calculate production & shopping','পর্যালোচনা করে রান্না ও কেনাকাটার হিসাব'),async()=>{
  const fresh=await store.read();if(fresh.revision!==eligibilityRevision||eligibilityWindow?.to!==childToday())throw Error(t('Registry changed. Build cohorts again.','রেজিস্ট্রি বদলেছে। দল আবার তৈরি করুন।'));
  const live=getRecipeLibrary();
  if(programmeInput.recipes.some(r=>JSON.stringify(live.find(x=>x.id===r.id)?.recipe)!==JSON.stringify(r.recipe)))throw Error(t('A saved recipe changed. Build a fresh plan.','সেভ করা রেসিপি বদলেছে। আবার পরিকল্পনা করুন।'));
  if(!confirm(t('Calculate from these reviewed portions? No legacy calendar or stock data will be changed.','পর্যালোচিত পরিমাণ থেকে হিসাব করবেন? পুরোনো ক্যালেন্ডার বা মজুতে কিছু বদলাবে না।')))return;
  const reviewed=reviewChildProgramme(getFoodState(),getRecipeProfiles(),programmeInput,programmePreview,{confirmed:true});
  programmeOps={foodRevision:getFoodState().revision,foodState:getFoodState(),profileSignature:JSON.stringify(getRecipeProfiles()),reviewed,book:programmeOps?.book??newChildOperationsBook(reviewed),production:reviewed.details.map(d=>childProgrammeOperations(reviewed,{production:{date:d.date,slot:d.slot,recipeId:d.recipeId}}).production),
   procurement:childProgrammeOperations(reviewed,{procurement:{start:reviewed.days[0],end:reviewed.days.at(-1)}}).procurement,
   byDate:reviewed.feedingDays.map(date=>childProgrammeOperations(reviewed,{procurement:{start:date,end:date}}).procurement)};
  message=t('Calculated read-only production and procurement.','রান্না ও কেনাকাটার হিসাব হয়েছে; অন্য কোনো রেকর্ড বদলায়নি।');render();
 },{class:'primary cn-no-print'}));
 async function verifyPrint(){
  await requireFreshReview(programmeOps);
  print();
 }
 if(programmeOps&&eligibilityRevision===snapshot.revision&&eligibilityWindow?.to===childToday()){
  out.append(n('h3',t('Total production by dish','পদভিত্তিক মোট রান্না')),table([t('Date','তারিখ'),t('Dish','পদ'),t('Planned cooked kg','পরিকল্পিত রান্না ওজন (কেজি)')],programmeOps.production.map(d=>[d.date,d.recipe,fnum((d.plannedProductionG??NaN)/1000,3)])));
  out.append(n('h3',t('Procurement total','মোট কেনাকাটা')),table([t('Ingredient','উপকরণ'),t('Edible kg','খাওয়ার অংশ (কেজি)'),t('Purchase kg','কেনা ওজন (কেজি)')],programmeOps.procurement.rows.map(r=>[r.name,fnum(r.edibleKg,3),fnum(r.grossKg,3)])));
  const byDay=add(n('details',null,{class:'cn-box'}),n('summary',t('Shopping quantities by feeding date','দিন অনুযায়ী কেনাকাটার পরিমাণ')));
  for(const d of programmeOps.byDate)byDay.append(n('h3',d.start),table([t('Ingredient','উপকরণ'),t('Edible kg','খাওয়ার অংশ (কেজি)'),t('Purchase kg','কেনা ওজন (কেজি)')],d.rows.map(r=>[r.name,fnum(r.edibleKg,3),fnum(r.grossKg,3)])));
  out.append(byDay);
  const correction=n('div');renderChildMenuCorrection(correction,{locale:lang(),result:null});out.append(correction);
  out.append(n('p',t('Planned quantities are separate from measured operations. Reviewing a plan does not post stock.','পরিকল্পিত পরিমাণ বাস্তব মাপ থেকে আলাদা। পরিকল্পনা পর্যালোচনা করলে মজুতের লেনদেন হয় না।')),btn(t('Print menu and procurement sheet','মেনু ও কেনাকাটার তালিকা প্রিন্ট'),verifyPrint,{class:'cn-no-print'}));
 }
 const active=programmeOps;
 if(!active)return addSavedProgramme(add(p,out));
 const reportsNode=n('div');
 function reportArchive(book){
  if(programmeOps!==active)return;
  try{
   const operations=book?.programmeId===active.reviewed.programmeId
    ?reportSavedChildProgrammeOperations(book,active.reviewed,{})
    :reportChildOperations(active.book,active.reviewed,{});
   const reports=buildChildProgrammeReports({programme:{...active,operations}});
   reportsNode.replaceChildren(renderChildProgrammeReportPanel({reports,lang:lang()}));
  }catch{
   const reports=buildChildProgrammeReports({programme:active});
   reportsNode.replaceChildren(renderChildProgrammeReportPanel({reports,lang:lang()}),
    tone(t('Measured programme report withheld: saved and reviewed inputs differ.','মাপা কর্মসূচির রিপোর্ট দেখানো হয়নি: সেভ করা ও পর্যালোচিত ইনপুট ভিন্ন।')));
  }
 }
 reportArchive(null);out.append(reportsNode);
 return addSavedProgramme(add(p,out),active,reportArchive);
}
if(isActive())initial();
