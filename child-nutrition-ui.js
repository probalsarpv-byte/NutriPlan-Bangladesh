import {mountChildCoverage} from './child-coverage-view.js';
import {getInfantFeedingGuidance,INFANT_FEEDING_SOURCES} from './child-infant-guidance.js';
import {mountChildCareWorkspace} from './child-care-ui.js';
import {mountCareTransferPanel} from './child-care-backup-ui.js';
import {mountChildDietWorkspace} from './child-diet-ui.js';
import {mountChildProtocolMenu} from './child-protocol-menu-ui.js';
import {createChildGroupMobileProgress,mountChildGroupMenu} from './child-group-menu-ui.js';
import {mountMixedProgramme} from './mixed-programme-ui.js';
import {readReviewedMixedProgramme,readReviewedMixedProgrammePlan} from './mixed-programme-core.js';
import {mountLegacyChildArchiveMigration,transferReviewedInstitutionalOperations} from './child-unified-operations-ui.js';
import {getUnderFiveLegacyProgrammes,getUnderFivePopulationRecords} from './programme-workspace-scope.js';
import {mountChildProgrammeOperationsPortal,releaseScopedChildProgrammeOperations,listScopedOperationsBooks,exportQuarantinedOperationsBook} from './calendar-operations-ui.js';
import {buildChildDietAssessment} from './child-diet-core.js';
import {buildIntegratedChildReport,renderIntegratedChildReport} from './child-integrated-report.js';
import {bnOf,nameOf} from './core.js';
import {getDietHistory} from './child-diet-store.js';
import {mountChildGuidelineLibrary} from './child-guideline-library-ui.js';
import {GUIDELINE_DOCUMENT,RECIPE_BOOK} from './guideline-recipe-data.js';
import {childAge,childToday} from './child-age-core.js';
import {maternalLinkPanel} from './child-maternal-link-ui.js';
import {openChildStore,CHILD_REFERRAL_REASONS,CHILD_REFERRAL_DESTINATIONS,CHILD_REFERRAL_STATUSES,CHILD_REFERRAL_REVIEWS} from './child-storage.js';
import {assessChildAnthro,loadChildAnthroReferences,childAnthroReferenceCurves} from './child-anthro-core.js';
import {calculateIycf,getIycfApplicability,IYCF_GROUPS,IYCF_RECALL_LABEL,IYCF_QUESTIONS,IYCF_ANSWER_OPTIONS,IYCF_COUNT_OPTIONS,IYCF_RULES} from './child-iycf-core.js';
import {CHILD_FEEDING_REFERENCES} from './child-feeding-core.js';
import {NATIONAL_CONTEXT,MONITORING_SOURCES,summarizeChildOutcomes,compareChildOutcomes,summarizeChildFollowUp} from './child-monitoring-core.js';
import {summarizeIycfCohort} from './child-iycf-cohort.js';
import {buildChildProgrammeReports,renderChildProgrammeReportPanel,exportChildProgrammeAggregate} from './child-programme-reports.js';
import {compareRecentChildMeasurements,childGrowthComparisonPanel} from './child-growth-comparison.js';
import {getFoodState} from './app.js';
import {getRecipeLibrary,getRecipeProfiles,mountChildRecipeCalculator,unmountChildRecipeCalculator,openChildGuidelineRecipeDraft} from './recipe-ui.js';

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
let store=null,snapshot=null,tables=null,mode='dashboard',page='dashboard',selected='',assessmentId='',message='',pendingDraft=false,starting=false;
let editAssessmentId='';
let demo=false, careMount=null, dietMount=null, dietDirty=false, careEntry='dashboard', groupBuilder=null, groupFlow=null, guidelineDraft=null;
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
function iycfAge(row){
 if(!row)return null;
 const age=childAge(row);
 return age.status==='exact'?age.ageDays:null;
}
function hasApplicableIycf(row){
 const age=row?childAge(row):null;
 return age?.status==='exact'&&age.completedMonths<24&&Object.values(getIycfApplicability({ageDays:age.ageDays})).some(v=>v==='applicable');
}

function score(row,referenceTables=tables){
 if(!row)return null;
 const age=childAge(row);
 const exact=age.status==='exact';
 const ctx=row.context??{};
 return {age,anthro:assessChildAnthro({sex:row.sex,ageDays:exact?age.ageDays:null,ageMonths:exact?age.completedMonths:null,weightKg:row.weightKg,
   lengthHeightCm:row.heightCm,position:row.position,muacMm:row.muacMm,oedema:row.oedema,clinical:{
    dangerSigns:ctx.dangerSigns==='yes',acuteMedicalComplication:ctx.medicalComplication==='yes',
    recentWeightLoss:ctx.recentWeightLoss==='yes',failureToGain:ctx.failureToGain==='yes',feedingDifficulty:ctx.feedingDifficulty==='yes',visibleWasting:ctx.visibleWasting==='yes'
   }},referenceTables)};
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
function canLeaveCare(){
 if(careMount?.canLeave&&!careMount.canLeave())return false;
 if(dietMount?.canLeave&&!dietMount.canLeave())return false;
 if(dietDirty&&!confirm(t('Discard unsaved dietary changes? Saved records remain.','খাদ্যতথ্যে সেভ না করা পরিবর্তন বাদ দেবেন? সেভ করা তথ্য থাকবে।')))return false;
 return true;
}
function navigate(m,p,reset=false,notice=''){
 if(!canLeaveCare())return;
 if(mode==='group'&&p!==page&&!document.dispatchEvent(new CustomEvent('nutriplan:before-view-change',{cancelable:true,detail:{from:'childNutrition',to:'childNutrition'}})))return;
 if(pendingDraft&&!confirm(t('Discard changes not yet saved?','সেভ হয়নি এমন পরিবর্তন বাদ দেবেন?')))return;
 pendingDraft=false;mode=m;page=p;message=notice;if(reset)assessmentId='';editAssessmentId='';render();
 document.dispatchEvent(new Event('nutriplan:workspace-section-changed'));
}
document.addEventListener('nutriplan:before-view-change',e=>{
 if(!isActive())return;
 if(!canLeaveCare()||(pendingDraft&&!confirm(t('Discard changes not yet saved?','সেভ হয়নি এমন পরিবর্তন বাদ দেবেন?')))){e.preventDefault();return;}
 pendingDraft=false;
});
window.addEventListener('beforeunload',e=>{if(pendingDraft||dietDirty||careMount?.hasUnsaved?.()){e.preventDefault();e.returnValue='';}});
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
document.addEventListener('nutriplan:child-workspace-mode',e=>{
 const next=['group','individual','dashboard'].includes(e.detail)?e.detail:'dashboard';
 if(mode!==next){mode=next;page=next==='group'?'childGroup':next==='dashboard'?'dashboard':'care';message='';}
});
document.addEventListener('nutriplan:view-changed',e=>{if(e.detail==='childNutrition'){
 if(mode==='group'){render();return;}
 if(pendingDraft)root.querySelector('.cn-status')?.scrollIntoView({block:'nearest'});
 if(!snapshot&&!starting)initial();else if(!pendingDraft)render();
}});
document.addEventListener('nutriplan:language-changed',()=>{if(isActive()&&!pendingDraft&&!dietDirty&&!careMount?.hasUnsaved?.())render();});
const childModes=[
 ['individual','childNutrition','Individual','Individual'],
 ['group','childGroup','Group Child Nutrition','দলগত শিশু পুষ্টি']
];
const tabs={
 dashboard:[],
 individual:[
 ['care','Individual records','একক শিশুর নথি'],['assessment','Growth assessment','বৃদ্ধির মূল্যায়ন'],
 ['growth','Growth trends','বৃদ্ধির ধারা'],['feeding','IYCF & feeding','আইওয়াইসিএফ ও খাওয়ানো'],
 ['analysis','Dietary analysis','খাদ্য বিশ্লেষণ'],['reports','Individual reports','শিশুর রিপোর্ট'],['plan','Age-based diet chart','বয়সভিত্তিক ডায়েট চার্ট'],
 ['referrals','Referral & follow-up','রেফারাল ও ফলোআপ']
 ],
 group:[
 ['childGroup','1. Create age groups','১. বয়স অনুযায়ী শিশু দল'],['recipes','2. Child recipes','২. শিশুর রেসিপি'],
 ['childMenu','3. Plan group meals','৩. দলগত খাবার পরিকল্পনা'],['childBatch','4. Batch & Serving','৪. ব্যাচ ও পরিবেশন'],
 ['childCooking','5. Cooking & Serving','৫. রান্না ও পরিবেশন'],
 ['childProcurement','6. Calendar procurement & budget','৬. ক্যালেন্ডারভিত্তিক ক্রয় ও বাজেট'],
 ['childProgramme','Reviewed group programmes','পর্যালোচিত দলগত কর্মসূচি'],['childArchives','Child programme records','শিশু কর্মসূচির নথি']
 ]
};
const GROUP_STEP={childGroup:'groups',childMenu:'menu',childBatch:'batch',childCooking:'cooking',childProcurement:'procurement'};
const STEP_PAGE={groups:'childGroup',recipes:'recipes',menu:'childMenu',batch:'childBatch',cooking:'childCooking',procurement:'childProcurement'};
const individualPages={assessment,growth,feeding,referrals,care,coverage,reports,childProgramme,childArchives,analysis:()=>diet('analysis'),plan:()=>diet('plan')};
function getVisibleChildTabs(){
 return tabs[mode].filter(([id])=>id!=='feeding'||hasApplicableIycf(currentAssessment()));
}
function routeButton(label,route,active,classes='workspace-nav-button'){
 return n('button',label,{type:'button','data-view':route,'aria-current':active?'page':null,class:classes});
}
function updateChildSidebar(list=getVisibleChildTabs()){
 const host=document.getElementById('childWorkspaceSections');
 if(!host)return;
 const items=[routeButton(t('Child dashboard','শিশু ড্যাশবোর্ড'),'childDashboard',mode==='dashboard')];
 for(const [m,route,en,bn] of childModes){
  const current=mode===m,button=routeButton(t(en,bn),route,current);
  items.push(button);
  if(current)items.push(add(n('div',null,{class:'workspace-nav-list cn-subnav'}),...list.map(([v,e,b])=>btn(t(e,b),()=>navigate(mode,v),{class:'workspace-nav-button','aria-current':page===v?'page':null}))));
 }
 host.replaceChildren(...items);
}
const cnIconPaths={
 arrow:'<path d="M6 18 18 6M9 6h9v9"/>',
 person:'<circle cx="12" cy="7.3" r="3.3"/><path d="M4 20v-1.5a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5V20"/>',
 group:'<circle cx="12" cy="7" r="2.5"/><path d="M8 19v-2.7a4 4 0 0 1 8 0V19M5.2 11.5a2 2 0 1 1 .1-4M18.8 11.5a2 2 0 1 0-.1-4M2 19v-2.3a3 3 0 0 1 3-3h.5M22 19v-2.3a3 3 0 0 0-3-3h-.5"/>',
 visits:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2m6 2V2M8 10h8m-8 4h6m-6 4h4"/>',
 programme:'<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3v4m9-4v4M4 9.5h16m-12 5 2.2 2.2 4.8-4.6"/>'
};
function cnIcon(kind){
 const wrapper=n('span',null,{class:'cn-symbol','aria-hidden':'true'});
 wrapper.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false">'+cnIconPaths[kind]+'</svg>';
 return wrapper;
}
function cnDashboardMetric(kind,label,value){
 const v=n('strong',value==null?'—':fnum(value,0));
 const tile=add(n('div',null,{class:'cn-metric'}),cnIcon(kind),add(n('div'),n('span',label),v));
 return {tile,v};
}
function childDashboard(){
 const dashboard=n('section',null,{class:'cn-dashboard','aria-labelledby':'cnDashboardTitle'});
 const hero=add(n('header',null,{class:'cn-dash-hero'}),
  add(n('div',null,{class:'cn-dash-copy'}),n('p',t('NUTRIPLAN · CARE WORKSPACE','NUTRIPLAN · শিশু পুষ্টি কর্মক্ষেত্র'),{class:'cn-kicker'}),
   n('h2',t('Child dashboard','শিশু ড্যাশবোর্ড'),{id:'cnDashboardTitle'}),
   n('p',t('Track a child’s growth and feeding, or plan meals for more than one age group.','একজন শিশুর বৃদ্ধি ও খাবার মূল্যায়ন করুন, অথবা বয়সভিত্তিক দলের খাবার পরিকল্পনা করুন।')),
   add(n('p',null,{class:'cn-local-pill'}),n('span',null,{'aria-hidden':'true'}),n('span',t('Records stay on this device','নথি এই ডিভাইসেই থাকে')))),
  add(n('div',null,{class:'cn-dash-art','aria-hidden':'true'}),
    n('div',null,{class:'cn-art-orbit'}),n('div',null,{class:'cn-art-back'}),
    add(n('div',null,{class:'cn-art-board'}),n('i'),n('i'),n('i'),n('i'),n('i')),
    add(n('div',null,{class:'cn-art-dot'}),cnIcon('person'))));
 let programmes=null;
 try{programmes=listScopedOperationsBooks('child').length;}catch{}
 const active=cnDashboardMetric('person',t('Children receiving care','সেবা নিচ্ছে'),null);
 const visits=cnDashboardMetric('visits',t('Saved assessments','সেভ করা মূল্যায়ন'),snapshot?.assessments?.length);
 const plans=cnDashboardMetric('programme',t('Saved group programmes','সেভ করা দলগত কর্মসূচি'),programmes);
 const metrics=add(n('div',null,{class:'cn-metrics','aria-label':t('Workspace at a glance','একনজরে কর্মক্ষেত্র')}),active.tile,visits.tile,plans.tile);
 const choices=n('nav',null,{class:'cn-dash-choices cn-no-print',id:'childNutritionModeTabs','aria-label':t('Child Nutrition modes','শিশু পুষ্টির ধরন')});
 const descriptions=[
  [t('INDIVIDUAL CARE','একজন শিশুর জন্য'),t('Growth, dietary assessment, visit history and a printable diet chart.','বৃদ্ধি, খাদ্য মূল্যায়ন, সাক্ষাতের নথি ও প্রিন্ট করার মতো ডায়েট চার্ট।'),'person'],
  [t('GROUP MEAL PLANNING','শিশুদের দলের জন্য'),t('Age groups, recipes, serving quantities, procurement and budget.','বয়সভিত্তিক দল, রেসিপি, পরিবেশনের পরিমাণ, ক্রয় ও বাজেট।'),'group']
 ];
 childModes.forEach(([,route,en,bn],i)=>{
  const [eyebrow,description,icon]=descriptions[i];
  const card=n('div',null,{class:'cn-dash-card','data-dash-card':icon});
  const button=routeButton(t(en,bn),route,false,'cn-dash-link');
  button.setAttribute('aria-describedby','cnDashDescription'+i);
  choices.append(add(card,add(n('div',null,{class:'cn-card-heading'}),cnIcon(icon),n('span',eyebrow),add(n('span',null,{class:'cn-card-arrow','aria-hidden':'true'}),cnIcon('arrow'))),
   button,n('p',description,{id:'cnDashDescription'+i})));
 });
 dashboard.append(hero,choices,metrics);
 if(store)store.listCareProfiles().then(profiles=>{
  if(dashboard.isConnected)active.v.textContent=fnum(profiles.filter(x=>x.status==='active').length,0);
 }).catch(()=>{});
 return dashboard;
}
const individualMobileQuery=matchMedia('(max-width: 800px)');
const mobileIndividual=()=>individualMobileQuery.matches;
const workspaceChoices=document.querySelector('#home .workspace-choices');
const resumeVisitButton=workspaceChoices?n('button',null,{
 type:'button',id:'npMobileChildResume',class:'np-mobile-resume','data-no-translate':'',hidden:''
}):null;
if(resumeVisitButton)workspaceChoices.before(resumeVisitButton);
let homeVisitProbe=0,focusSavedDraftLanding=false;
async function refreshHomeVisitResume(){
 const ticket=++homeVisitProbe;
 if(!resumeVisitButton)return;
 resumeVisitButton.hidden=true;
 const home=document.getElementById('home');
 if(!mobileIndividual()||!home||home.hidden)return;
 let reader;
 try{
  reader=await openChildStore();
  const {children}=await reader.read();
  for(let i=0;i<children.length&&ticket===homeVisitProbe&&!home.hidden;i+=16){
   const results=await Promise.allSettled(children.slice(i,i+16).map(x=>reader.readVisitDraft(x.id)));
   if(!results.some(x=>x.status==='fulfilled'&&x.value))continue;
   if(ticket!==homeVisitProbe||home.hidden||!mobileIndividual())return;
   resumeVisitButton.textContent=t('Resume a saved child visit draft','শিশুর সেভ করা মূল্যায়নের খসড়া চালিয়ে যান');
   resumeVisitButton.hidden=false;return;
  }
 }catch{}finally{reader?.close();}
}
if(resumeVisitButton){
 resumeVisitButton.dataset.view='childNutrition';
 resumeVisitButton.addEventListener('click',()=>{
  if(resumeVisitButton.hidden||!mobileIndividual())return;
  // Choose the saved draft only in the Individual workspace; Home reveals no names, IDs or totals.
  demo=false;page='care';careEntry='dashboard';focusSavedDraftLanding=true;
 });
 document.addEventListener('nutriplan:view-changed',e=>{if(e.detail==='home')refreshHomeVisitResume();else homeVisitProbe++;});
 document.addEventListener('nutriplan:language-changed',refreshHomeVisitResume);
 individualMobileQuery.addEventListener('change',refreshHomeVisitResume);
 refreshHomeVisitResume();
}
const reviewedReports=new Map();
let currentProtocolPreview=null;
const childWorkflow=[
 ['care','Profile and saved drafts','প্রোফাইল ও সেভ করা খসড়া'],['assessment','Growth assessment','বৃদ্ধির মূল্যায়ন'],
 ['growth','Growth trends','বৃদ্ধির ধারা'],['feeding','IYCF & feeding','আইওয়াইসিএফ ও খাওয়ানো'],
 ['analysis','Dietary analysis','খাদ্য বিশ্লেষণ'],['reports','Integrated report','সমন্বিত রিপোর্ট'],
 ['plan','Age-based diet chart','বয়সভিত্তিক ডায়েট চার্ট'],['referrals','Referral & follow-up','রেফারাল ও ফলোআপ']
];
function workflowSteps(){
 return childWorkflow.filter(([id])=>id!=='feeding'||hasApplicableIycf(currentAssessment()));
}
function workflowProgress(){
 const steps=workflowSteps(),index=steps.findIndex(([id])=>id===page);
 if(index<0)return null;
 const progress=n('progress',null,{value:index+1,max:steps.length,'aria-label':t('Child visit progress','শিশুর সাক্ষাতের অগ্রগতি')});
 return add(n('section',null,{class:'cn-individual-hero cn-visit-progress cn-no-print','aria-label':t('Individual child visit steps','একক শিশুর সাক্ষাতের ধাপ')}),
  n('strong',t('Step ','ধাপ ')+fnum(index+1,0)+' / '+fnum(steps.length,0)+' · '+A(steps[index].slice(1))),progress);
}
function workflowControls(){
 const steps=workflowSteps(),index=steps.findIndex(([id])=>id===page),visit=currentAssessment();
 if(index<1)return null;
 const controls=n('nav',null,{class:'cn-actions cn-individual-actions cn-no-print','aria-label':t('Visit step navigation','সাক্ষাতের ধাপের নেভিগেশন')});
 controls.append(btn(t('Back','আগের ধাপ'),()=>navigate('individual',steps[index-1][0]),{class:'secondary'}));
 if(visit&&!['reports','referrals'].includes(page)&&steps[index+1]){
  const [id,en,bn]=steps[index+1];
  controls.append(btn(t('Next: ','পরের ধাপ: ')+t(en,bn),async()=>{
   if(page==='feeding'&&!demo&&!visit.recall)throw Error(t('Save the feeding assessment for this visit first.','আগে এই সাক্ষাতের খাওয়ানোর মূল্যায়ন সেভ করুন।'));
   if(page==='analysis'&&!demo&&requiresDietRecall(visit)){
    const history=await getDietHistory(visit);
    if(!savedDietRecall(visit,history))throw Error(t('Save the dietary recall for this visit first.','আগে এই সাক্ষাতের খাদ্যতথ্য সেভ করুন।'));
   }
   navigate('individual',id);
  },{class:'primary'}));
 }
 return controls;
}
function savedVisitNext(row){
 const safety=score(row)?.anthro?.referral?.level;
 navigate('individual',safety==='urgent'?'referrals':'growth',false,
  t('Visit saved. Earlier records are unchanged.','সাক্ষাৎ সেভ হয়েছে। আগের রেকর্ড অপরিবর্তিত আছে।'));
}
function infantGuidancePanel(row){
 const evaluated=score(row),months=evaluated?.age.status==='exact'?evaluated.age.completedMonths:null;
 if(Number.isInteger(months)&&months>=6)return null;
 const ebf=hasApplicableIycf(row)&&row.recall?calculateIycf({ageDays:iycfAge(row),recall:row.recall}).ratings.EBF?.status:null;
 const options=getInfantFeedingGuidance({ageMonths:months,
  breastfeedingStatus:ebf==='criterion_present'?'breastfed':ebf==='criterion_absent'||row?.breastFeeding==='no'||row?.complementaryFeeding==='yes'?'not_breastfed':'unknown',
  referralStatus:evaluated?.anthro?.referral?.level,latchConcern:row?.context?.feedingDifficulty==='yes'});
 if(!options)return null;
 const panel=box(l(options.title));panel.setAttribute('data-child-infant-guidance',options.status);
 panel.append(add(n('ul'),...options.items.map(x=>n('li',l(x)))));
 if(options.sourceIds.length)panel.append(routeButton(t('Home → Nutrition References','হোম → পুষ্টি রেফারেন্স'),'guideline',false,'secondary'));
 return panel;
}
function savedDietRecall(visit,history){
 return history?.records?.findLast(x=>x.kind==='recall'&&x.visitRevision===visit?.revision)??null;
}
function requiresDietRecall(visit){
 const age=childAge(visit);
 return age.status==='exact'&&age.completedMonths>=6&&age.completedMonths<=59;
}
function reportReviewKey({assessment,registryRevision,profileRevision,history,foodState}){
 if(!assessment||!Number.isSafeInteger(registryRevision)||!Number.isSafeInteger(history?.revision))return null;
 return JSON.stringify([assessment.id,assessment.revision,registryRevision,profileRevision??null,
  savedDietRecall(assessment,history)?.sequence??null,
  foodState?.source?.version??null,foodState?.updated??null]);
}
function render(){
 if(!isActive()||pendingDraft)return;
 dietDirty=false;
 unmountChildRecipeCalculator();
 careMount?.dispose?.();dietMount?.dispose?.();careMount=null;dietMount=null;
 releaseScopedChildProgrammeOperations();
 groupBuilder?.destroy();groupBuilder=null;
 root.replaceChildren();root.dataset.childMode=mode;root.dataset.childPage=page;
 if(mode==='dashboard'){
  updateChildSidebar();root.append(childDashboard());return;
 }
 const intro=n('div',null,{class:mode==='individual'?'cn-banner cn-individual-hero':'cn-banner'});
 const context=add(n('div',null,{class:'cn-screen-mast'}),cnIcon(mode==='group'?'group':'person'),
  n('p',mode==='group'?t('Group Child Nutrition','দলগত শিশু পুষ্টি'):t('Individual child care','একজন শিশুর পরিচর্যা'),{class:'cn-screen-context'}));
 if(mode==='individual')intro.append(n('h2',t('Individual Child Nutrition','একজন শিশুর পুষ্টি')));
 add(intro,n('p',mode==='individual'?t('Track growth, assess feeding, and prepare a diet chart. Not for diagnosis or treatment.','বৃদ্ধি ও খাওয়ানো মূল্যায়ন করুন, ডায়েট চার্ট তৈরি করুন। রোগনির্ণয় বা চিকিৎসার জন্য নয়।'):t('Group-based nutrition for children under five. Use separate age bands, reviewed textures and quantities.','পাঁচ বছরের কম বয়সী শিশুদের দলগত পুষ্টি। বয়সদল, যাচাই করা খাবারের গঠন ও পরিমাণ আলাদা রাখুন।')),
 n('p',t('Records stay in this browser. Anyone using this browser profile may be able to read them. This is not encrypted clinical storage.','তথ্য এই ব্রাউজারেই থাকে। একই ব্রাউজার প্রোফাইল ব্যবহারকারীরা তা দেখতে পারেন। এটি এনক্রিপ্ট করা চিকিৎসা-রেকর্ড নয়।')));
 const visibleTabs=getVisibleChildTabs();
 if(!visibleTabs.some(([id])=>id===page))page=mode==='group'?'childGroup':page==='feeding'?'analysis':'care';
 updateChildSidebar(visibleTabs);
 add(root,context,intro,n('p',message,{role:'status',class:'cn-status'}),mode==='individual'?workflowProgress():null);
 if(starting&&mode==='individual'){root.append(n('p',t('Loading local registry and WHO references…','স্থানীয় রেজিস্ট্রি ও WHO রেফারেন্স লোড হচ্ছে…')));return;}
 if(mode==='individual'){
  const v=currentAssessment();
  if(v&&page!=='care'&&page!=='referrals'&&score(v)?.anthro?.referral?.level==='urgent')
   root.append(add(n('div',null,{class:'cn-alert',role:'alert'}),n('p',A(statusText.urgent)),btn(t('Open referral now','এখনই রেফারাল খুলুন'),()=>navigate('individual','referrals'))));
  if(page!=='care')root.append(picker());
  if(page==='assessment'){
   const panel=maternalLinkPanel({childId:currentChild()?.id,demo:demo||!store,language:lang()});
   if(panel)root.append(panel);
  }
 }
 if(mode==='group'&&GROUP_STEP[page])childGroup(GROUP_STEP[page]);
 else if(mode==='group'&&page==='recipes')childRecipes();
 else root.append(individualPages[page]());
 if(mode==='individual'){const controls=workflowControls();if(controls)root.append(controls);}
}

function care(){
 const host=n('div');
 if(demo)return add(host,picker(),n('p',t('The sample workspace has no saved visit drafts. Open Growth assessment or Dietary analysis to inspect the demo.','নমুনায় সেভ করা সাক্ষাতের খসড়া নেই। নমুনার জন্য বৃদ্ধি বা খাদ্য বিশ্লেষণ খুলুন।')));
 const entry=careEntry,focusSavedDrafts=focusSavedDraftLanding;careEntry='dashboard';focusSavedDraftLanding=false;
 queueMicrotask(async()=>{
  if(!host.isConnected)return;
  try{const mounted=await mountChildCareWorkspace(host,{language:lang(),selectedChildId:selected,selectedVisitId:assessmentId,embeddedInWorkspace:true,initialPage:entry,focusProfileEditor:entry==='registry',focusSavedDrafts,
   onSelectionChange:({childId,assessmentId:id})=>{if(!host.isConnected)return;selected=childId??'';assessmentId=id??'';updateChildSidebar();},
   getAnthro:r=>score(r)?.anthro,getDietHistory:careDietComparison,onRegistryChanged:async()=>{if(store)snapshot=await store.read();if(host.isConnected)updateChildSidebar();},
   onVisitFinalized:({childId,assessmentId:id,assessment})=>{if(!host.isConnected)return false;selected=childId;assessmentId=id;savedVisitNext(assessment);return true;},onOpenChild:({childId,assessmentId:id,section})=>{
    selected=childId;assessmentId=id??'';navigate('individual',({assessment:'assessment',growth:'growth',feeding:'feeding',analysis:'analysis',diet:'plan',plan:'plan',planning:'plan',reports:'reports',referral:'referrals',referrals:'referrals'})[section]??'assessment');
   }});
   if(host.isConnected)careMount=mounted;else mounted?.dispose?.();
  }catch(e){host.replaceChildren(tone(t('Visit workspace unavailable: ','সাক্ষাৎ কর্মক্ষেত্র পাওয়া যায়নি: ')+e.message));}
 });
 const examples=btn(t('Try sample records','নমুনা রেকর্ড দেখুন'),()=>{if(!canLeaveCare())return;demo=true;selected='demo-only-a';assessmentId='';render();},{class:'cn-no-print'});
 return add(n('div'),host,examples);
}
function careDietComparison({assessments=[]}={}){
 const host=box(t('Recorded diet and intervention comparison','নথিভুক্ত খাদ্যতথ্য ও হস্তক্ষেপের তুলনা'));
 if(assessments.length!==2)return host;
 queueMicrotask(async()=>{
  if(!host.isConnected)return;
  try{
   const visits=await Promise.all(assessments.map(r=>getDietHistory(r)));
   if(!host.isConnected)return;
   const rows=visits.map((v,i)=>{
    const active=v.records?.filter(x=>x.visitRevision===assessments[i].revision)??[];
    const recall=active.filter(x=>x.kind==='recall').at(-1), plan=active.filter(x=>x.kind==='plan').at(-1);
    return [assessments[i].assessmentDate,recall?fnum(recall.data?.items?.length??recall.data?.entries?.length,0):'—',
     recall?fnum((recall.data?.adherence??[]).length,0):'—',plan?fnum(plan.data?.offeredRows?.length,0):'—',
     plan?.data?.referenceVersion??'—'];
   });
   host.append(table([t('Visit','সাক্ষাৎ'),t('Reported recall rows','জানানো খাবারের সারি'),
    t('Adherence entries','পরিকল্পনা অনুসরণের নথি'),t('Planned items','পরিকল্পিত খাবার'),t('Plan reference','পরিকল্পনার রেফারেন্স')],rows),
    n('p',t('Counts describe recorded items, not improved intake or an intervention effect.','এগুলো নথির সংখ্যা; বেশি খাবার গ্রহণ বা হস্তক্ষেপের প্রভাবের প্রমাণ নয়।')));
  }catch(e){if(host.isConnected)host.append(tone(t('Linked diet records not available for comparison.','তুলনার জন্য সংযুক্ত খাদ্য নথি পাওয়া যায়নি।')));}
 });
 return host;
}
const hasOpenReferral=(record,src)=>{
 if(!record?.childId||!Array.isArray(src?.referrals))return true;
 // Attendance is not clearance. A prior relevant referral requires a newer
 // linked reassessment before this planning UI can consider a known clear screen.
 const visits=src.assessments?.filter(x=>x.childId===record.childId)??[];
 if(visits.some(x=>x.assessmentDate>record.assessmentDate||(x.id!==record.id&&x.assessmentDate===record.assessmentDate)))return true;
 return src.referrals.some(r=>r.childId===record.childId&&r.urgency!=='routine-review'&&
  (r.status!=='attended'||r.professionalReview!=='professional-review-recorded'||r.reassessmentId!==record.id||
   r.reassessmentId===r.assessmentId||record.assessmentDate<=r.referralDate));
};
function childRecipes(){
 const host=box(t('Child recipes','শিশুর রেসিপি'));
 host.append(n('p',t('Choose a guideline recipe or make your own using the same recipe calculator. Save it, then assign portions and texture for each age group.','নির্দেশিকার রেসিপি বাছুন অথবা একই রেসিপি ক্যালকুলেটরে নিজের রেসিপি তৈরি করুন। সেভ করে বয়সদল অনুযায়ী পরিমাণ ও খাবারের গঠন দিন।')));
 const library=n('div'),editor=n('div',null,{id:'childRecipeCalculator'});
 const next=()=>navigate('group','childMenu');
 const startButton=btn(t('Continue to group meals','দলগত খাবার পরিকল্পনায় যান'),next,{class:'primary cn-flow-desktop'});
 const mobileControls=add(n('div',null,{class:'child-group-mobile-controls cn-no-print'}),
  btn(t('Back','পেছনে'),()=>navigate('group','childGroup'),{class:'secondary','data-child-group-mobile-back':'groups'}),
  btn(t('Next: Plan group meals','পরের ধাপ: দলগত খাবার পরিকল্পনা'),next,{class:'primary','data-child-group-mobile-next':'menu'}));
 host.prepend(createChildGroupMobileProgress(document,'recipes',{language:lang()}));
 mountChildGuidelineLibrary(library,{lang:lang(),stayInChild:true,onOpenDraft:recipe=>{
  guidelineDraft=recipe;
  openChildGuidelineRecipeDraft(recipe);
  guidelineDraft=null;editor.scrollIntoView({block:'start'});
 }});
 library.querySelector('details').open=true;
 add(host,library,editor,startButton,mobileControls);root.append(host);
 mountChildRecipeCalculator(editor,{onBatch:()=>navigate('group','childBatch'),onSaved:()=>groupFlow?.api.refreshRecipes()});
 if(guidelineDraft){openChildGuidelineRecipeDraft(guidelineDraft);guidelineDraft=null;}
}
function childGroup(step){
 if(groupFlow&&groupFlow.lang!==lang()&&!groupFlow.api.hasDraft?.()){
  groupFlow.api.dispose?.();groupFlow=null;
 }
 if(!groupFlow){
  const host=n('div',null,{id:'childGroupMenuWorkspace'});
  root.append(host);
  const api=mountChildGroupMenu(host,{language:lang(),getFoodState,getRecipeLibrary,getRecipeProfiles,initialStep:step,onStep:change=>{
   const next=STEP_PAGE[change];if(next&&next!==page)navigate('group',next);
  }});
  groupFlow={host,api,lang:lang()};
 }else root.append(groupFlow.host);
 groupFlow.api.refreshRecipes();
 groupFlow.api.showStep(step);
}
const underFivePolicy={cohortPolicy:'under-five-only'};
function requestChildOperations(programmeId,reviewAttachment){
 const pane=document.getElementById('childProgrammeOperationsPortal');
 if(!pane)return;
 mountChildProgrammeOperationsPortal(pane,{programmeId,reviewAttachment});
 pane.scrollIntoView({block:'start'});
}
function childProgramme(){
 const host=box(t('Reviewed child group programmes','পর্যালোচিত শিশু কর্মসূচি'));
 const planner=n('div',null,{id:'childOnlyProgrammeWorkspace'}),portal=n('div',null,{id:'childProgrammeOperationsPortal'});
 host.append(planner,portal);
 groupBuilder=mountMixedProgramme(planner,{lang:lang(),...underFivePolicy,onReviewedTransfer:async(reviewed,{plan,source,verifyCurrent})=>{
  const saved=await transferReviewedInstitutionalOperations({kind:'mixed',plan,reviewed,source,
   readReviewed:value=>readReviewedMixedProgramme(value,underFivePolicy),readReviewedPlan:value=>readReviewedMixedProgrammePlan(value,underFivePolicy)},
   {confirmed:true,verifyCurrent,open:false});
  if(portal.isConnected)requestChildOperations(saved.book.programmeId,saved.attachment);
  return saved;
 }});
 return host;
}
function childArchives(){
 const host=box(t('Child programme records','শিশু কর্মসূচির নথি'));
 const legacy=n('div',null,{id:'legacyChildArchiveMigration'}),portal=n('div',null,{id:'childProgrammeOperationsPortal'});
 host.append(legacy,portal);
 mountLegacyChildArchiveMigration(legacy,{lang:lang(),onOpen:id=>requestChildOperations(id)});
 const records=getUnderFiveLegacyProgrammes();
 if(records.length){
  const readOnly=box(t('Older Meal Planner records retained unchanged','পুরোনো Meal Planner রেকর্ড অপরিবর্তিত আছে'));
  readOnly.append(n('p',t('Plans crossing the fifth-birthday boundary are not split automatically. Export an original copy before manually rebuilding new age groups.','পঞ্চম জন্মদিনের সীমা পেরোনো দল স্বয়ংক্রিয়ভাবে ভাগ হয়নি। নতুন বয়সদল হাতে বানানোর আগে মূল কপি এক্সপোর্ট করুন।')));
  for(const {programme} of records){
   const item=n('details');
   item.append(n('summary',programme.name||t('Saved programme','সেভ করা কর্মসূচি')),n('p',[programme.start,programme.end].filter(Boolean).join(' · ')),
    btn(t('Download original JSON','মূল JSON কপি নিন'),()=>{if(confirm(t('Export an original planning file from this browser?','এই ব্রাউজার থেকে মূল পরিকল্পনার কপি এক্সপোর্ট করবেন?')))dl('nutriplan-child-legacy-programme.json',programme);}));
   readOnly.append(item);
  }
  host.append(readOnly);
 }
 const restricted=listScopedOperationsBooks('quarantine');
 if(restricted.length){
  const archived=box(t('Historical ledgers with mixed or unverified age scope','মিশ্র বা বয়স যাচাই না হওয়া পুরোনো খাতা'));
  archived.append(n('p',t('These original accounts are isolated. They cannot be opened for edits or merged into a child or general ledger.','মূল খাতাগুলো আলাদা আছে। সম্পাদনা করা বা শিশু ও সাধারণ খাতায় একত্র করা যাবে না।')));
  for(const {programmeId,name} of restricted)archived.append(btn(t('Export original book: ','মূল খাতা এক্সপোর্ট: ')+name,()=>{if(confirm(t('Export sensitive original accounts from this device?','এই ডিভাইসের সংবেদনশীল মূল খাতা এক্সপোর্ট করবেন?')))dl('nutriplan-operations-original.json',exportQuarantinedOperationsBook(programmeId,{confirmed:true}));}));
  host.append(archived);
 }
 const population=getUnderFivePopulationRecords();
 if(population.length){
  const older=box(t('Older population profiles','পুরোনো জনগোষ্ঠীর প্রোফাইল'));
  population.forEach((raw,i)=>older.append(btn(t('Download original profile ','মূল প্রোফাইল ডাউনলোড ')+fnum(i+1,0),()=>{if(confirm(t('Export the original local population profile?','মূল স্থানীয় জনগোষ্ঠীর প্রোফাইল এক্সপোর্ট করবেন?')))dl('nutriplan-population-original.json',raw);})));
  host.append(older);
 }
 const audit=n('div',null,{id:'observedPopulationReports'});host.append(audit);mountObservedPopulationReports(audit);
 return host;
}
function diet(kind){
 const host=box(kind==='plan'?t('Bangladesh protocol diet chart','বাংলাদেশি নির্দেশিকার ডায়েট চার্ট'):t('Quantitative dietary recall and analysis','পরিমাণভিত্তিক খাদ্যতথ্য ও বিশ্লেষণ'));

 const a=currentAssessment();
 if(!a)return add(host,n('p',t('Save or select a visit first.','আগে একটি সাক্ষাৎ সেভ করুন বা বাছুন।')));
 const age=childAge(a);
 if(age.status!=='exact')return add(host,tone(t('Verify the child’s age before using the dietary tools.','খাদ্য মূল্যায়ন ব্যবহারের আগে শিশুর বয়স যাচাই করুন।')));
 if(kind==='analysis'&&age.completedMonths<6){
  host.firstElementChild.textContent=t('Infant feeding observations','শিশুর দুধ খাওয়ানোর পর্যবেক্ষণ');
  return add(host,n('p',t('Complementary-food recall is not applicable before six completed months. Review the saved feeding observations for this visit.','ছয় মাস পূর্ণ হওয়ার আগে পরিপূরক খাবারের খাদ্যতথ্য প্রযোজ্য নয়। এই সাক্ষাতের সেভ করা খাওয়ানোর পর্যবেক্ষণ দেখুন।')),planVisitContext(a));
 }
 if(age.completedMonths>59)return add(host,n('p',t('This dietary tool is available for ages 6–59 completed months.','এই খাদ্য মূল্যায়ন ও চার্ট ৬–৫৯ পূর্ণ মাসের জন্য।')));
 const dates=sel('diet-visit',currentRows().map(x=>[x.id,x.assessmentDate]),a.id);
 dates.addEventListener('change',()=>{if(!canLeaveCare()){dates.value=a.id;return;}assessmentId=dates.value;render();});
 host.append(field(t('Visit date','সাক্ষাতের তারিখ'),dates));
 const body=n('div');host.append(body);
 if(kind==='plan')host.append(planVisitContext(a));
 const getFreshAssessment=async()=>{
  if(demo||!store)return {assessment:a,assessmentResult:score(a),state:getFoodState(),recipes:getRecipeLibrary(),profiles:getRecipeProfiles(),hasOpenReferral:true};
  const latest=await store.read(), assessment=latest.assessments.find(r=>r.id===a.id&&r.childId===a.childId);
  if(!assessment)throw Error(t('Visit no longer exists.','সাক্ষাৎটি আর নেই।'));
  const careProfile=await store.readCareProfile?.(assessment.childId);
  return {assessment,assessmentResult:score(assessment),state:getFoodState(),recipes:getRecipeLibrary(),profiles:getRecipeProfiles(),
   careProfile:careProfile?.profile??null,careProfileRevision:careProfile?.revision??null,registryRevision:latest.revision,
   knownAllergens:careProfile?.profile?.allergenStatus==='none-reported'?[]:careProfile?.profile?.allergenStatus==='concern-reported'?careProfile.profile.allergens:null,
   hasOpenReferral:(careProfile?.profile?.status!=null&&careProfile.profile.status!=='active')||hasOpenReferral(assessment,latest)};
 };
 queueMicrotask(async()=>{if(!body.isConnected)return;
  try{
   const initial=await getFreshAssessment();if(!body.isConnected)return;
   if(kind==='plan'){
    const freshMenu=async()=>{
     const data=await getFreshAssessment();
     if(data.assessment.revision!==a.revision)throw Error(t('The visit has changed. Open the report again.','সাক্ষাৎ বদলেছে। রিপোর্ট আবার খুলুন।'));
     if(data.hasOpenReferral||data.assessmentResult?.anthro?.referral?.level!=='none-identified')throw Error(t('Review referral and screening before chart generation.','চার্ট তৈরির আগে রেফারাল ও স্ক্রিনিং দেখুন।'));
     const history=await getDietHistory(data.assessment);
     const key=reportReviewKey({assessment:data.assessment,registryRevision:data.registryRevision,profileRevision:data.careProfileRevision,history,foodState:data.state});
     if(!key||reviewedReports.get(data.assessment.id)!==key)throw Error(t('Review and approve the current report before generating a chart.','চার্ট বানানোর আগে বর্তমান রিপোর্ট পর্যালোচনা করে অনুমোদন করুন।'));
     let context={...history.records?.findLast(x=>x.kind==='recall'&&x.visitRevision===a.revision)?.data?.context};
     for(const [key,source] of [['illness','recentIllness'],['diarrhoea','recentDiarrhoea'],['chewingDifficulty','feedingDifficulty']]){
      if(data.assessment.context?.[source]==='yes')context[key]='yes';
     }
     return {...data,context};
    };
    const input=await freshMenu();if(!body.isConnected)return;
    if(age.completedMonths<6){
     const printGuidance=btn(t('Print infant guidance','শিশুর দুধ খাওয়ানোর পরামর্শ প্রিন্ট করুন'),async()=>{
      const win=window.open('','_blank','popup,width=800,height=780');
      if(!win)throw Error(t('Allow the print window to open.','প্রিন্টের উইন্ডো খোলার অনুমতি দিন।'));
      try{
       const verified=await freshMenu();
       if(!body.isConnected){win.close();return;}
       const panel=infantGuidancePanel(verified.assessment);
       if(!panel){win.close();return;}
       panel.querySelectorAll('button').forEach(b=>b.remove());win.opener=null;win.document.documentElement.lang=lang();
       win.document.title=t('Infant feeding guidance','শিশুর দুধ খাওয়ানোর পরামর্শ');
       const style=win.document.createElement('style');style.textContent='body{font:16px/1.5 system-ui;margin:1.2cm}@media print{button{display:none}}';win.document.head.append(style);
       win.document.body.append(win.document.importNode(panel,true));
       const control=win.document.createElement('button');control.textContent=t('Print','প্রিন্ট');control.onclick=()=>win.print();win.document.body.append(control);
      }catch(e){win.close();throw e;}
     },{class:'cn-no-print'});
     body.replaceChildren(infantGuidancePanel(input.assessment),printGuidance);return;
    }
    mountChildProtocolMenu(body,{lang:lang(),initial:input,getFresh:freshMenu,onReferral:()=>navigate('individual','referrals'),
     onProfile:()=>{careEntry='registry';navigate('individual','care');},onReport:()=>navigate('individual','reports'),
     onCurrentPreview:read=>{if(body.isConnected)currentProtocolPreview={visitId:a.id,revision:a.revision,language:lang(),read};}});
    return;
   }
   const mounted=await mountChildDietWorkspace(body,{lang:lang(),initialMode:kind,demo,...initial,getFreshAssessment,showPlanning:false,onDirty:value=>{if(body.isConnected)dietDirty=value===true;}});
   if(body.isConnected)dietMount=mounted;else mounted?.dispose?.();
  }catch(e){
   if(!body.isConnected)return;
   if(kind==='plan')body.replaceChildren(tone(e.message),btn(t('Open integrated report','সমন্বিত রিপোর্ট খুলুন'),()=>navigate('individual','reports')),btn(t('Open referral & follow-up','রেফারাল ও ফলোআপ খুলুন'),()=>navigate('individual','referrals')));
   else body.replaceChildren(tone(e.message));
  }
 });
 return host;
}
function planVisitContext(visit){
 const section=n('details',null,{class:'cn-box'});
 section.append(n('summary',t('Findings for this plan','পরিকল্পনার আগে যে ফলগুলো দেখবেন')));
 const observed=score(visit),level=observed?.anthro?.referral?.level;
 section.append(tone(translate(level),level==='urgent'?'cn-alert':'cn-review'));
 const growthRecords=currentRows().filter(x=>x.assessmentDate<=visit.assessmentDate);
 if(growthRecords.length>1)section.append(childGrowthComparisonPanel(compareRecentChildMeasurements(growthRecords,{getAnthro:r=>score(r)?.anthro,today:childToday()}),{language:lang()}));
 const note=n('p');
 section.append(note);
 if(hasApplicableIycf(visit)&&visit.recall){
  const q=calculateIycf({ageDays:iycfAge(visit),recall:visit.recall});
  const labels={criterion_present:t('Met','পূরণ হয়েছে'),criterion_absent:t('Not met','পূরণ হয়নি'),insufficient_recall:t('Unknown','অজানা')};
  section.append(table([t('Feeding indicator','খাওয়ানোর সূচক'),t('Recorded result','নথিভুক্ত ফল')],['MDD','MMF','MAD'].filter(k=>q.ratings[k].status!=='not_applicable').map(k=>[l(IYCF_RULES[k].label),labels[q.ratings[k].status]])));
 }else if(hasApplicableIycf(visit))section.append(n('p',t('No feeding assessment saved for this visit.','এই সাক্ষাতে খাওয়ানোর মূল্যায়ন সেভ নেই।')));
 if(!demo)queueMicrotask(async()=>{
  try{
   const history=await getDietHistory(visit);
   if(!note.isConnected)return;
   const prior=history.records?.findLast(x=>x.kind==='recall'&&x.visitRevision===visit.revision);
   note.textContent=prior?t('Dietary recall saved for this visit.','এই সাক্ষাতে খাদ্যতথ্য সেভ আছে।'):
    t('No quantitative dietary recall saved for this visit.','এই সাক্ষাতে পরিমাণভিত্তিক খাদ্যতথ্য সেভ নেই।');
   if(prior){
    const dietary=buildChildDietAssessment({assessment:visit,assessmentResult:observed,recall:prior.data,state:getFoodState(),recipes:getRecipeLibrary(),profiles:getRecipeProfiles()});
    const checked=Object.entries(dietary.comparison).filter(([,x])=>'amount'in x);
    const nutrientNames={energy_kcal:['Energy','শক্তি'],protein_g:['Protein','প্রোটিন'],fibre_g:['Fibre','আঁশ'],calcium_mg:['Calcium','ক্যালসিয়াম'],iron_mg:['Iron','আয়রন'],zinc_mg:['Zinc','জিঙ্ক']};
    const comparisonNames={'above-reference':['Above planning reference','পরিকল্পনা রেফারেন্সের ওপরে'],'below-reference':['Below planning reference','পরিকল্পনা রেফারেন্সের নিচে'],'at-or-within-reference':['At or within reference','রেফারেন্সের সমান বা ভেতরে']};
    section.append(n('h4',t('Comparable dietary estimates','তুলনা করা যায় এমন আনুমানিক খাদ্যগ্রহণ')));
    if(checked.length)section.append(table([t('Nutrient','পুষ্টি উপাদান'),t('Estimated intake','আনুমানিক গ্রহণ'),t('Comparison','তুলনা')],checked.map(([k,x])=>[A(nutrientNames[k]),fnum(x.amount)+' '+dietary.summary[k].unit,A(comparisonNames[x.status])])),n('p',t('A one-day comparison does not diagnose deficiency or determine a prescribed portion.','এক দিনের তুলনা দিয়ে ঘাটতি রোগনির্ণয় বা নির্ধারিত পরিমাণ ঠিক করা হয় না।')));
    else section.append(n('p',t('No comparable nutrient estimate for this recall; do not treat missing values as zero.','এই খাদ্যতথ্যে তুলনাযোগ্য পুষ্টিমান নেই; অনুপস্থিত মান শূন্য নয়।')));
   }
  }catch{if(note.isConnected)note.textContent=t('Local dietary history could not be loaded.','স্থানীয় খাদ্যতথ্য লোড করা যায়নি।');}
 });
 return section;
}
function coverage(){
 const host=n('section',null,{class:'cn-section'}), row=currentAssessment(), r=score(row);
 mountChildCoverage(host,{ageMonths:r?.age?.status==='exact'?r.age.completedMonths:null,sex:row?.sex?.toUpperCase()??null,
  breastfeeding:['yes','no'].includes(row?.breastFeeding)?row.breastFeeding:'unknown',state:getFoodState(),lang:lang()});
 return add(n('div'),host,reference());
}
function reports(){
 const p=box(t('Integrated child nutrition report','শিশুর সমন্বিত পুষ্টি রিপোর্ট')),r=currentAssessment();
 if(!r)return add(p,n('p',t('Save or select a visit to view its report.','রিপোর্ট দেখতে সাক্ষাৎ সেভ করুন বা বাছুন।')));
 const pick=sel('report-visit',currentRows().map(x=>[x.id,x.assessmentDate]),r.id);
 pick.addEventListener('change',()=>{assessmentId=pick.value;render();});
 const output=n('div');
 const resolveFoodLabel=(code,language)=>{const found=getFoodState()?.foods?.find(x=>x.code===code);return found?(language==='bn'&&bnOf(found)||nameOf(found)):null;};
 const prepare=async(withReview=false)=>{
  let source=snapshot,visit=r;
  if(!demo&&store){
   source=await store.read();visit=source.assessments.find(x=>x.id===r.id&&x.childId===r.childId);
   if(!visit)throw Error(t('This saved visit no longer exists.','সেভ করা সাক্ষাৎটি এখন আর নেই।'));
  }
  let dietHistory=null,currentCareProfileRevision=null;
  if(!demo)try{dietHistory=await getDietHistory(visit);currentCareProfileRevision=(await store?.readCareProfile?.(visit.childId))?.revision??null;}catch{}
  const report=buildIntegratedChildReport({assessment:visit,
   assessments:demo?currentRows():source?.assessments?.filter(x=>x.childId===visit.childId)??[],
   assessmentResult:score(visit),getAnthro:x=>score(x)?.anthro,dietHistory,
   referrals:demo?[]:source?.referrals??null,hasOpenReferral:demo||hasOpenReferral(visit,source),
   draft:null,today:childToday(),demo,currentCareProfileRevision,currentFoodSourceVersion:getFoodState()?.source?.version??null});
  if(!withReview)return report;
  const key=demo?null:reportReviewKey({assessment:visit,registryRevision:source?.revision,profileRevision:currentCareProfileRevision,history:dietHistory,foodState:getFoodState()});
  const feedingMissing=hasApplicableIycf(visit)&&!visit.recall;
  const dietaryMissing=requiresDietRecall(visit)&&!savedDietRecall(visit,dietHistory);
  return {report,key,visit,referral:demo||hasOpenReferral(visit,source),feedingMissing,dietaryMissing};
 };
 const reportArticle=async report=>{
  const article=renderIntegratedChildReport(report,{language:lang(),resolveFoodLabel,document});
  if(!demo&&store)try{
   const routine=(await store.listRoutineChildFollowUps()).find(x=>x.childId===r.childId&&x.visitId===r.id&&x.visitRevision===r.revision);
   if(routine){
    const section=box(t('Routine follow-up · not a referral','নিয়মিত ফলোআপ · রেফারাল নয়'));
    section.append(n('p',t('Scheduled date: ','নির্ধারিত তারিখ: ')+routine.followUpDate));article.append(section);
   }
  }catch{}
  const preview=currentProtocolPreview;
  if(preview?.visitId===r.id&&preview.revision===r.revision&&preview.language===lang()&&report?.growth.screening==='none-identified'){
   let chart=null;try{chart=await preview.read();}catch{}
   if(chart&&preview===currentProtocolPreview){
    const section=box(t('Generated menu preview · not observed intake','তৈরি হওয়া মেনুর খসড়া · প্রকৃত খাওয়া নয়'));
    section.append(n('p',t('Current tab only; this example is not a saved intervention or a record of what the child ate.','শুধু এই ট্যাবে দেখা যাবে। এটি সেভ করা হস্তক্ষেপ বা শিশুর প্রকৃত খাওয়ার রেকর্ড নয়।')),chart);
    const referral=article.querySelector('[data-report-section="referrals"]');
    if(referral)referral.before(section);else article.append(section);
   }
  }
  return article;
 };
 const paint=async report=>{const article=await reportArticle(report);if(p.isConnected)output.replaceChildren(article);};
 const printReport=btn(t('Print integrated report','সমন্বিত রিপোর্ট প্রিন্ট করুন'),async()=>{
  if(!demo&&!confirm(t('Print only the sanitized report for this visit?','এই সাক্ষাতের শুধু পরিচয়বিহীন রিপোর্টটি প্রিন্ট করবেন?')))return;
  const win=window.open('','_blank','popup,width=800,height=780');
  if(!win)throw Error(t('Allow the print window to open.','প্রিন্টের উইন্ডো খোলার অনুমতি দিন।'));
  try{
   const fresh=await reportArticle(await prepare());if(!p.isConnected){win.close();return;}
   win.opener=null;win.document.documentElement.lang=lang();win.document.title=t('Child visit report','শিশুর সাক্ষাতের রিপোর্ট');
   const css=win.document.createElement('style');css.textContent='body{font:15px/1.5 system-ui;margin:1.2cm}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:.35rem;text-align:start}tr{break-inside:avoid}svg{max-width:100%;height:auto}@media print{button{display:none}}';
   win.document.head.append(css);
   win.document.body.append(win.document.importNode(fresh,true));
   const control=win.document.createElement('button');control.textContent=t('Print','প্রিন্ট');control.onclick=()=>win.print();win.document.body.append(control);
  }catch(e){win.close();throw e;}
 },{class:'cn-no-print'});
 const next=n('div',null,{class:'cn-actions cn-no-print'});
 const regularRefresh=()=>prepare(true).then(async({report,key,visit,referral,feedingMissing,dietaryMissing})=>{
  if(!p.isConnected)return;await paint(report);if(!p.isConnected)return;
  if(!report)return;
  const level=report.growth.screening,age=childAge(visit);
  if(referral||level!=='none-identified')next.append(btn(t('Review referral or screening first','আগে রেফারাল বা স্ক্রিনিং দেখুন'),()=>navigate('individual','referrals')));
  else if(age.status!=='exact')next.append(n('p',t('A verified age is needed to build the chart.','চার্ট বানাতে সঠিক বয়স যাচাই দরকার।')));
  else if(feedingMissing||dietaryMissing)next.append(tone(feedingMissing?t('Save this visit’s feeding assessment before approving the report.','রিপোর্ট অনুমোদনের আগে এই সাক্ষাতের খাওয়ানোর মূল্যায়ন সেভ করুন।'):t('Save this visit’s dietary recall before approving the report.','রিপোর্ট অনুমোদনের আগে এই সাক্ষাতের খাদ্যতথ্য সেভ করুন।')),
   btn(feedingMissing?t('Open feeding assessment','খাওয়ানোর মূল্যায়ন খুলুন'):t('Open dietary analysis','খাদ্য বিশ্লেষণ খুলুন'),()=>navigate('individual',feedingMissing?'feeding':'analysis')));
  else if(age.completedMonths>59)next.append(n('p',t('This diet chart covers 6–59 months.','এই ডায়েট চার্ট ৬–৫৯ মাসের জন্য।')));
  else if(key){const infant=age.completedMonths<6;next.append(btn(reviewedReports.get(visit.id)===key
   ?infant?t('Open infant feeding guidance','শিশুর দুধ খাওয়ানোর পরামর্শ খুলুন'):t('Open reviewed age-based diet chart','পর্যালোচিত বয়সভিত্তিক ডায়েট চার্ট খুলুন')
   :infant?t('Approve report and open infant guidance','রিপোর্ট অনুমোদন করে শিশুর দুধ খাওয়ানোর পরামর্শ খুলুন'):t('Approve report and open diet chart','রিপোর্ট অনুমোদন করে ডায়েট চার্ট খুলুন'),async()=>{
   const current=await prepare(true);
   if(!p.isConnected)return;
   if(current.key!==key||current.referral||current.feedingMissing||current.dietaryMissing||current.report?.growth.screening!=='none-identified')throw Error(t('Visit data or safety status changed. Open the report again.','সাক্ষাতের তথ্য বা নিরাপত্তার অবস্থা বদলেছে। রিপোর্ট আবার খুলুন।'));
   if(reviewedReports.get(visit.id)!==key&&!confirm(t('Confirm that you reviewed this visit report. This does not certify treatment or override a referral.','এই সাক্ষাতের রিপোর্ট পর্যালোচনা করেছেন নিশ্চিত করুন। এটি চিকিৎসার ছাড়পত্র নয় এবং রেফারাল বাতিল করে না।')))return;
   reviewedReports.set(visit.id,key);navigate('individual','plan');
  },{class:'primary'}));}
  else next.append(tone(t('Could not verify the current report revision. No chart was opened.','বর্তমান রিপোর্টের সংস্করণ যাচাই করা যায়নি। চার্ট খোলা হয়নি।')));
  next.append(btn(t('Open referral & follow-up','রেফারাল ও ফলোআপ খুলুন'),()=>navigate('individual','referrals')));
 }).catch(e=>{if(p.isConnected)output.replaceChildren(tone(e.message));});
 queueMicrotask(regularRefresh);
 return add(p,field(t('Visit to report','রিপোর্টের সাক্ষাৎ'),pick),output,next,printReport);
}

function picker(){
 const p=box(t('Child registry','শিশু রেজিস্ট্রি')),g=grid(),items=demo?demoKids():snapshot?.children??[];
 const s=sel('picker',[['',t('Choose local ID','স্থানীয় আইডি বাছুন')],...items.map(x=>[x.id,x.id.slice(0,12)])],selected);
 s.addEventListener('change',()=>{if(!canLeaveCare()||(pendingDraft&&!confirm(t('Discard unsaved changes?','সেভ না হওয়া পরিবর্তন বাদ দেবেন?')))){s.value=selected;return;}selected=s.value;assessmentId='';pendingDraft=false;render();});
 g.append(field(t('Child ID','শিশুর আইডি'),s));p.append(g);
 if(demo)p.append(tone(t('Synthetic demonstration only. It is not saved or included in programme reports.','এগুলো কৃত্রিম নমুনা। সেভ হয় না এবং কর্মসূচির হিসাবে ধরা হয় না।')));
 const tools=n('div',null,{class:'cn-actions'});tools.append(btn(demo?t('Exit demonstration','নমুনা বন্ধ করুন'):t('Try sample records','নমুনা রেকর্ড দেখুন'),()=>{
  if(pendingDraft&&!confirm(t('Discard unsaved changes?','সেভ না হওয়া পরিবর্তন বাদ দেবেন?')))return;
  if(!canLeaveCare())return;demo=!demo;selected=demo?'demo-only-a':snapshot?.children[0]?.id??'';pendingDraft=false;assessmentId='';render();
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
 const readMeasurement=v=>{
  const context=Object.fromEntries(contextFields.map(([key])=>[key,v[key]]));
  const row={childId:k.id,assessmentDate:v.assessmentDate,dateOfBirth:k.dateOfBirth??null,documentedAgeDays:k.dateOfBirth?null:num(v.documentedAgeDays),documentedAgeSource:k.dateOfBirth||!v.documentedAgeDays?null:v.documentedAgeSource,
   sex:k.sex,weightKg:num(v.weightKg),heightCm:num(v.heightCm),position:v.position||null,muacMm:num(v.muacMm),oedema:v.oedema,breastFeeding:v.breastFeeding,complementaryFeeding:v.complementaryFeeding,birthWeightKg:num(v.birthWeightKg),context};
  const age=childAge(row);if(age.status.startsWith('invalid')||age.status==='outside-child-range')throw Error(t('Review the birth date and assessment date','জন্ম ও মূল্যায়নের তারিখ যাচাই করুন'));
  return row;
 };
 const preview=n('div',null,{'aria-live':'polite'});
 const f=form(async v=>{
  const row=readMeasurement(v);
  if(editing){
   const {childId,assessmentDate,...updates}=row;
   snapshot=await store.reviseAssessment(editing.id,updates,snapshot.revision);
   assessmentId=editing.id;
  }else{
   snapshot=await store.recordAssessment(row,snapshot.revision);assessmentId=snapshot.createdId??'';
  }
  editAssessmentId='';pendingDraft=false;message=t('Assessment saved without replacing earlier records.','আগের রেকর্ড অক্ষত রেখে মূল্যায়ন সেভ হয়েছে।');const saved=currentAssessment();if(score(saved)?.anthro?.referral?.level==='urgent')navigate('individual','referrals',false,message);else render();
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
 f.append(btn(t('Analyse growth measurements','বৃদ্ধির মাপ বিশ্লেষণ'),()=>{if(f.reportValidity())preview.replaceChildren(summary(readMeasurement(formData(f))));}));
 if(editing){
  for(const e of f.elements)if(e.name){const raw=editing[e.name]??editing.context?.[e.name];if(raw!=null)e.value=raw;}
  if(f.elements.assessmentDate)f.elements.assessmentDate.readOnly=true;
  f.append(submit(t('Save correction as a revision','সংশোধন নতুন সংস্করণে সেভ করুন')),btn(t('Cancel correction','সংশোধন বাতিল করুন'),()=>{
   if(pendingDraft&&!confirm(t('Discard unsaved changes?','সেভ হয়নি এমন পরিবর্তন বাদ দেবেন?')))return;
   pendingDraft=false;editAssessmentId='';render();
  }));
 }else f.append(submit(t('Save new assessment','নতুন মূল্যায়ন সেভ করুন')));
 f.classList.add('cn-no-print');
 f.addEventListener('input',()=>{pendingDraft=true;preview.replaceChildren();});
 return add(p,f,preview);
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
 p.append(n('p',t('A measurement is not a diagnosis. Scientific sources and calculation versions are in Home → References.','মাপ থেকে রোগনির্ণয় হয় না। বৈজ্ঞানিক উৎস ও হিসাবের সংস্করণ হোম → রেফারেন্সে আছে।')));
 return p;
}
const metricLabels={haz:['Height for age','বয়স অনুযায়ী উচ্চতা'],waz:['Weight for age','বয়স অনুযায়ী ওজন'],wlz:['Weight for length','দৈর্ঘ্য অনুযায়ী ওজন'],whz:['Weight for height','উচ্চতা অনুযায়ী ওজন'],baz:['BMI for age','বয়স অনুযায়ী BMI'],muac:['MUAC trend','বাহুর পরিধির পরিবর্তন']};
function growth(){
 const expected=currentAssessment();
 const measurements=expected?[expected,...currentRows().filter(x=>x.assessmentDate<expected.assessmentDate)]:[];
 const p=box(t('Growth monitoring','বৃদ্ধি পর্যবেক্ষণ')),valid=measurements.map(r=>({r,s:score(r)?.anthro})).filter(o=>o.s);
 if(expected)p.append(n('p',measurements.length>1?t('Selected visit and earlier dated visits for this child only.','শুধু এই শিশুর বাছা সাক্ষাৎ ও তার আগের তারিখের সাক্ষাৎ দেখানো হচ্ছে।'):t('No earlier visit is available. This assessment is the baseline; a trend cannot yet be shown.','এখনও আগের সাক্ষাৎ নেই। এই মূল্যায়নটি প্রাথমিক রেকর্ড; এখনই বৃদ্ধির ধারা দেখানো যাবে না।')));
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
 const p=box(t('IYCF and feeding assessment','আইওয়াইসিএফ ও খাওয়ানো')),r=currentAssessment();
 if(!r||!hasApplicableIycf(r))return p;
 const ageDays=iycfAge(r), ageRules=getIycfApplicability({ageDays}), readOnly=demo||!store;
 const result=n('div',null,{class:'cn-box','aria-live':'polite'});
 const save=btn(t('Save feeding assessment','খাওয়ানোর মূল্যায়ন সেভ করুন'),async()=>{
  if(!draft||readOnly)return;
  snapshot=await store.reviseAssessment(r.id,{recall:draft},snapshot.revision);
  assessmentId=r.id;pendingDraft=false;
  message=t('Feeding assessment saved to this visit.','এই সাক্ষাতে খাওয়ানোর মূল্যায়ন সেভ হয়েছে।');render();
 });
 save.hidden=true;let draft=null;
 const observedOnly=new Set(['ISSSF','EFF','SWB','UFC','ZVF','CBF','MixMF']);
 const groupLabels={
  breastMilk:['Breast milk','বুকের দুধ'],starchyStaples:['Grains, roots or tubers','শস্য, কন্দ বা মূল'],pulsesNutsSeeds:['Pulses, nuts or seeds','ডাল, বাদাম বা বীজ'],dairy:['Dairy','দুধজাত খাবার'],
  fleshFoods:['Fish, poultry or meat','মাছ, মুরগি বা মাংস'],eggs:['Eggs','ডিম'],vitaminARichProduce:['Vitamin A-rich vegetables and fruits','ভিটামিন এ-সমৃদ্ধ ফল-সবজি'],otherProduce:['Other vegetables and fruits','অন্যান্য ফল-সবজি']
 };
 function show(recall){
  const q=calculateIycf({ageDays,recall});
  const scope=getIycfApplicability({ageDays,breastfeedingObserved:q.breastfeedingObserved});
  const statuses={
   criterion_present:['Criterion met','মানদণ্ড পূরণ হয়েছে'],criterion_absent:['Criterion not met','মানদণ্ড পূরণ হয়নি'],insufficient_recall:['Not enough information','যথেষ্ট তথ্য নেই']
  };
  result.replaceChildren(n('h3',t('Feeding assessment result','খাওয়ানোর মূল্যায়নের ফল')));
  result.append(table([t('Indicator','সূচক'),t('Result','ফল')],Object.entries(q.ratings).filter(([key])=>scope[key]==='applicable'||scope[key]==='breastfeeding_status_unknown').map(([key,v])=>[
   l(IYCF_RULES[key].label),scope[key]==='breastfeeding_status_unknown'?t('Breastfeeding status needed','বুকের দুধ খাওয়ার তথ্য প্রয়োজন'):
   v.observed!==null&&observedOnly.has(key)?(v.observed?t('Observed','দেখা গেছে'):t('Not observed','দেখা যায়নি')):translate(v.status,statuses)
  ])));
  if(q.foodGroupsObserved){
   const known=Object.values(q.foodGroupsObserved).filter(x=>x===true).length;
   result.append(n('p',t('Food groups confirmed: ','নিশ্চিত খাদ্যগোষ্ঠী: ')+fnum(known,0)+' / '+fnum(Object.keys(IYCF_GROUPS).length,0)),
    table([t('Food group','খাদ্যগোষ্ঠী'),t('Previous day and night','গত দিন ও রাত')],Object.entries(q.foodGroupsObserved).map(([key,v])=>[A(groupLabels[key]),v===null?t('Unknown','অজানা'):v?t('Consumed','খেয়েছে'):t('Not consumed','খায়নি')])));
  }
  result.append(n('p',t('This describes one day and night, not usual intake or a diagnosis.','এটি এক দিন ও রাতের তথ্য, স্বাভাবিক খাদ্যাভ্যাস বা রোগনির্ণয় নয়।')));
 }
 const f=form(async data=>{
  const responses=Object.fromEntries(Object.entries(data).filter(([k,v])=>v!==''&&k!=='recallConfirmed').map(([k,v])=>[k,Number(v)]));
  if(!Object.keys(responses).length)throw Error(t('Enter at least one recalled answer.','খাওয়ার অন্তত একটি উত্তর দিন।'));
  draft={kind:'observed_previous_day_night',responses};show(draft);save.hidden=readOnly;pendingDraft=true;
 });
 const groups=[
  [t('Milk and drinks','দুধ ও পানীয়'),q=>q.key==='4'||q.key.startsWith('6')],
  [t('Foods eaten','যেসব খাবার খেয়েছে'),q=>q.key.startsWith('7')],
  [t('Meal frequency','কতবার খেয়েছে'),q=>q.key==='8']
 ];
 const fields=[];
 for(const [heading,pick] of groups){
  const fs=add(n('fieldset',null,{class:'cn-box'}),n('legend',heading)),g=grid();
  for(const q of IYCF_QUESTIONS.filter(pick)){
   if(ageRules.EBF==='applicable'&&(q.kind==='count'||q.key.endsWith('swt')))continue;
   if(ageRules.EBF!=='applicable'&&ageRules.ISSSF!=='applicable'&&['6A','6I','7R'].includes(q.key))continue;
   const opts=q.kind==='count'?IYCF_COUNT_OPTIONS:IYCF_ANSWER_OPTIONS;
   const s=sel(q.key,[['',t('Not recorded','লেখা হয়নি')],...opts.map(x=>[String(x.value),l(x.label)])],r.recall?.responses?.[q.key]);
   const w=field(l(q.label),s);g.append(w);fields.push({q,s,w});
  }
  if(g.children.length)f.append(add(fs,g));
 }
 const conditional=()=>{
  const bf=f.elements['4']?.value;
  for(const {q,s,w} of fields){
   s.disabled=(!!q.showIf&&f.elements[q.showIf]?.value!=='1')||(q.key.endsWith('num')&&bf==='1');
   w.hidden=s.disabled;
  }
 };
 const chk=inp('recallConfirmed','checkbox',{required:''});
 f.addEventListener('input',()=>{pendingDraft=true;draft=null;save.hidden=true;result.replaceChildren();conditional();});
 f.append(add(n('label',null,{class:'cn-actions'}),chk,n('span',t('I confirm this is what the child ate or drank, not a planned menu.','নিশ্চিত করছি, এটি শিশুর প্রকৃত খাওয়া, পরিকল্পিত মেনু নয়।'))),submit(t('Analyse feeding','খাওয়ানোর তথ্য বিশ্লেষণ')));
 conditional();if(r.recall)show(r.recall);
 return add(p,n('p',l(IYCF_RECALL_LABEL)),f,result,save,btn(t('Next: dietary analysis','পরের ধাপ: খাদ্য বিশ্লেষণ'),()=>navigate('individual','analysis')));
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
 if(!demo&&store){
  const routine=box(t('Routine follow-up · not a referral','নিয়মিত ফলোআপ · রেফারাল নয়'));
  const routineStatus=n('p',null,{'aria-live':'polite'});
  routine.append(routineStatus);
  if(a?.referral?.level==='none-identified'&&!hasOpenReferral(r,snapshot)){
   const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
   const date=inp('routineFollowUpDate','date',{required:'',min:childToday(tomorrow)});
   const f=form(async data=>{
    const current=await store.read(),visit=current.assessments.find(x=>x.id===r.id&&x.childId===r.childId&&x.revision===r.revision);
    if(!visit||hasOpenReferral(visit,current)||score(visit)?.anthro?.referral?.level!=='none-identified')
     throw Error(t('The visit or referral status changed. Reload before setting a routine follow-up.','সাক্ষাৎ বা রেফারালের অবস্থা বদলেছে। নিয়মিত ফলোআপের আগে তথ্য আবার খুলুন।'));
    snapshot=await store.saveRoutineChildFollowUp({childId:r.childId,visitId:r.id,visitRevision:r.revision,followUpDate:data.routineFollowUpDate},current.revision);
    pendingDraft=false;message=t('Routine follow-up saved for this child and visit. No referral or appointment was created.','এই শিশু ও সাক্ষাতের নিয়মিত ফলোআপ সেভ হয়েছে। রেফারাল বা অ্যাপয়েন্টমেন্ট তৈরি হয়নি।');render();
   });
   f.addEventListener('input',()=>{pendingDraft=true;});
   f.append(field(t('Next routine follow-up date','পরবর্তী নিয়মিত ফলোআপের তারিখ'),date),submit(t('Save routine follow-up','নিয়মিত ফলোআপ সেভ করুন')));
   routine.append(f,btn(t('Open next visit for this child','এই শিশুর পরের সাক্ষাৎ খুলুন'),()=>{
    if(!canLeaveCare()||(pendingDraft&&!confirm(t('Discard the unsaved follow-up date?','সেভ না হওয়া ফলোআপের তারিখ বাদ দেবেন?'))))return;
    pendingDraft=false;selected=r.childId;assessmentId=r.id;careEntry='visit';navigate('individual','care');
   },{class:'secondary'}));
   queueMicrotask(async()=>{
    try{
     const rows=await store.listRoutineChildFollowUps();
     if(!routine.isConnected)return;
     const item=rows.find(x=>x.childId===r.childId&&x.visitId===r.id);
     if(item){
      routineStatus.textContent=(item.visitRevision===r.revision?t('Saved date: ','সেভ করা তারিখ: '):t('Earlier revision date; reconfirm after this edit: ','আগের সংস্করণের তারিখ; পরিবর্তনের পর আবার নিশ্চিত করুন: '))+item.followUpDate;
      if(!date.value&&item.followUpDate>=date.min)date.value=item.followUpDate;
     }else routineStatus.textContent=t('Choose a date explicitly. No referral will be created.','তারিখ বেছে নিন। কোনো রেফারাল তৈরি হবে না।');
    }catch{if(routine.isConnected)routineStatus.textContent=t('Routine follow-up records are temporarily unavailable.','নিয়মিত ফলোআপের নথি এখন পাওয়া যাচ্ছে না।');}
   });
  }else routineStatus.textContent=t('Check screening and any open referral before setting a routine follow-up.','নিয়মিত ফলোআপ ঠিক করার আগে স্ক্রিনিং ও খোলা রেফারাল দেখুন।');
  p.append(routine);
 }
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
function renderHomeChildReferences(){
 const p=box(t('Child nutrition: scientific sources','শিশু পুষ্টির বৈজ্ঞানিক উৎস'));
 const sources=[
 ['WHO 2006 Child Growth Standards','https://www.who.int/tools/child-growth-standards'],
 ['WHO 2007 Growth Reference','https://www.who.int/tools/growth-reference-data-for-5to19-years'],
 ['WHO 2023 wasting and nutritional oedema','https://www.who.int/publications/i/item/9789240082830'],
 ['WHO–UNICEF 2021 feeding indicators','https://www.who.int/publications/i/item/9789240018389'],
 ...INFANT_FEEDING_SOURCES.map(x=>[x.title,x.url]),
 ['Bangladesh National Dietary Guidelines 2025',GUIDELINE_DOCUMENT],
 ['Bangladesh NDG 2025 · complementary feeding Table 5',GUIDELINE_DOCUMENT.replace('#page=63','#page=60')],
 ['Bangladesh NDG 2025 · food choices for ages 2–5',GUIDELINE_DOCUMENT.replace('#page=63','#page=64')],
 ['Bangladesh NDG 2025 · daily meals and snacks for ages 2–5',GUIDELINE_DOCUMENT.replace('#page=63','#page=66')],
 ['FAO Bangladesh / BBF complementary feeding recipe booklet',RECIPE_BOOK],
 ['FAO Bangladesh / BBF বাংলা রেসিপি বই',RECIPE_BOOK.replace('/EN-','/BA-')],
 ['FAO quantitative dietary recall method','https://www.fao.org/4/y5825e/y5825e00.pdf#page=25'],
 ['WHO Healthy Diet','https://www.who.int/news-room/fact-sheets/detail/healthy-diet'],
 ['FAO source reuse conditions','https://www.fao.org/contact-us/terms/en/'],
 ...Object.values(CHILD_FEEDING_REFERENCES).map(x=>[x.id+' · '+x.section,x.url]),
 [MONITORING_SOURCES.method.publication,MONITORING_SOURCES.method.url],
 [NATIONAL_CONTEXT.observed.publication,NATIONAL_CONTEXT.observed.url]
 ];
 p.append(add(n('ul'),...sources.map(x=>add(n('li'),refs(...x)))));
 p.append(n('p',t('Clinical review, nationally approved referral workflows and field validation are separate release gates. Neither this programme nor its tables establish a diagnosis.','ক্লিনিক্যাল পর্যালোচনা, জাতীয়ভাবে অনুমোদিত রেফারাল প্রক্রিয়া ও মাঠ যাচাই আলাদা ধাপ। এই হিসাব থেকে রোগনির্ণয় হয় না।')));
 document.getElementById('childReferenceSources')?.replaceChildren(p);
}
renderHomeChildReferences();
document.addEventListener('nutriplan:language-changed',renderHomeChildReferences);
function reference(){
 const p=box(t('Local data controls','স্থানীয় তথ্য নিয়ন্ত্রণ'));
 if(!store)return p;
 const s=box(t('Local backup and deletion','স্থানীয় ব্যাকআপ ও রেকর্ড মুছুন'));
 s.append(tone(t('The basic backup contains dates of birth and health measurements. It does not contain optional names, drafts, dietary recalls, meal plans or maternal links. Anyone with the unencrypted file can read it. Never upload it to GitHub.','সাধারণ ব্যাকআপে জন্মতারিখ ও স্বাস্থ্যতথ্য থাকে। ঐচ্ছিক নাম, খসড়া, খাদ্যতথ্য, খাবারের পরিকল্পনা বা মায়ের সঙ্গে সংযোগ এতে থাকে না। এনক্রিপশন নেই। এটি GitHub-এ আপলোড করবেন না।')));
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
 const transfer=n('div');s.append(transfer);mountCareTransferPanel(transfer,{language:lang(),demo,
  onRestored:async()=>{snapshot=await store.read();selected=snapshot.children[0]?.id??'';assessmentId='';render();}});
 return add(p,s);
}
const names={stunting:['Stunting','খর্বতা'],wasting:['Wasting','কৃশতা'],underweight:['Underweight','বয়সের তুলনায় কম ওজন']};
function monitoring({readRegistry,referenceTables}){
 const p=box(t('Programme monitoring and national context','কর্মসূচির ফলাফল ও জাতীয় প্রেক্ষাপট'));
 const national=NATIONAL_CONTEXT.observed,summit=NATIONAL_CONTEXT.summit;
 p.append(table([t('Indicator','সূচক'),'MICS 2025',t('Supplied summit figure','ব্যবহারকারীর দেওয়া সামিটের মান'),t('Supplied 2030 target','ব্যবহারকারীর দেওয়া ২০৩০ লক্ষ্য')],Object.keys(names).map(k=>[A(names[k]),fnum(national.indicators[k].percent)+'% (n='+fnum(national.indicators[k].n,0)+')',fnum(summit.indicators[k].reported)+'%','< '+fnum(summit.indicators[k].target)+'%'])));
 p.append(add(n('p'),refs(national.publication,national.url),n('span',' · '+t('MICS is a published survey. The supplied summit notice was not available to verify; its figures are not a live national feed or adopted target.','MICS প্রকাশিত জরিপ। সামিটের মূল নোটিশ যাচাই করা যায়নি; এর সংখ্যা লাইভ জাতীয় তথ্য বা সরকার অনুমোদিত লক্ষ্য নয়।'))));
 if(!readRegistry||!referenceTables)return p;
 const result=n('div');
 const f=form(async data=>{
  if(data.asOf>childToday()||data.from>data.asOf)throw Error(t('Choose a valid reporting period','রিপোর্টের সঠিক সময়সীমা বাছুন'));
  const local=await readRegistry();
  const referenceVersion='who-2006-local-measured-only-v1';
  const runReport=(from,asOf)=>summarizeChildOutcomes({assessments:local.assessments.map(r=>({...r,oedema:r.oedema==='yes'?'present':r.oedema})),from,asOf,scopeId:'local-registry',referenceVersion,getAge:r=>{const x=childAge(r);return {completedMonths:x.completedMonths,reliable:x.status==='exact'};},
  getIndicators:r=>{const a=score({...r,oedema:r.oedema==='present'?'yes':r.oedema},referenceTables)?.anthro;
   const quality=x=>x?.quality==='valid'?{status:'valid',z:x.z}:{status:x?.quality==='implausible'?'implausible':x?.reason==='oedema-invalidates-weight-based-z'?'oedema':x?.reason==='reference-not-available'?'referenceUnavailable':x?.quality==='excluded'&&x?.reason!=='oedema-status-required'?'invalid':'missing'};
   return {referenceVersion,indicators:{stunting:quality(a?.scores.haz),wasting:quality(a?.scores.wflz),underweight:quality(a?.scores.waz)}};
  }});
  const current=runReport(data.from,data.asOf);let baseline=null,change=null;
  if(data.baseFrom||data.baseTo){
   if(!data.baseFrom||!data.baseTo||data.baseTo>=data.from)throw Error(t('Baseline needs two dates before the current period','বর্তমান সময়সীমার আগের দুটি বেসলাইন তারিখ দিন'));
   baseline=runReport(data.baseFrom,data.baseTo);change=compareChildOutcomes(baseline,current);
  }
  const feedReport=summarizeIycfCohort({assessments:local.assessments,from:data.from,asOf:data.asOf,getAge:childAge});
  const follow=summarizeChildFollowUp({from:data.from,asOf:data.asOf,referrals:local.referrals.map(r=>{
   const later=local.assessments.find(a=>a.id===r.reassessmentId);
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
 return add(p,f,result,btn(t('Print monitoring report','পর্যবেক্ষণ রিপোর্ট প্রিন্ট'),()=>window.print(),{class:'cn-no-print'}));
}
export function mountObservedPopulationReports(host){
 const wrapper=n('details',null,{class:'cn-box','data-no-translate':''});
 const heading=n('summary',t('Observed child outcomes and national context','শিশুদের পর্যবেক্ষিত ফলাফল ও জাতীয় প্রেক্ষাপট'));
 wrapper.append(heading);host.replaceChildren(wrapper);
 wrapper.addEventListener('toggle',async()=>{
  if(!wrapper.open||wrapper.childElementCount>1)return;
  const loading=n('p',t('Loading measured-outcome references…','পর্যবেক্ষিত ফলাফলের রেফারেন্স লোড হচ্ছে…'));
  wrapper.append(loading);
  try{
   const referenceTables=await loadChildAnthroReferences();
   if(!host.isConnected)return;
   const readRegistry=async()=>{const localStore=await openChildStore();try{return await localStore.read();}finally{localStore.close();}};
   loading.replaceWith(monitoring({readRegistry,referenceTables}));
  }catch(e){loading.textContent=t('Outcome references are unavailable.','ফলাফলের রেফারেন্স পাওয়া যায়নি।');}
 });
}
if(isActive())initial();
