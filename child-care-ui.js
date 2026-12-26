import {openChildStore,validateChildAssessment} from './child-storage.js';
import {childAge,childToday,monthAnniversary} from './child-age-core.js';
import {maternalLinkPanel} from './child-maternal-link-ui.js';
import {compareRecentChildMeasurements,childGrowthComparisonPanel} from './child-growth-comparison.js';
import {findChildCareProfiles,childCareVisitHistory,buildChildCareFollowUps,getCareComparisonPair,CARE_ALLERGENS,CARE_FEEDING_HISTORY,CARE_PROFILE_STATUSES,childCareDuplicateWarnings,captureCareGrowth} from './child-care-core.js';

export function mountChildCareWorkspace(host,{language='en',getAnthro,selectedChildId='',selectedVisitId='',onOpenChild,onVisitFinalized,onRegistryChanged,getDietHistory,demo=false,initialPage='dashboard',focusProfileEditor=false,embeddedInWorkspace=false,onSelectionChange,focusSavedDrafts=false,storeFactory=openChildStore}={}){
 const t=(en,bn)=>language==='bn'?bn:en;
 const nf=new Intl.NumberFormat(language==='bn'?'bn-BD':'en',{maximumFractionDigits:2});
 const fmt=v=>v==null?'—':Number.isFinite(v)?nf.format(v):String(v);
 const n=(tag,value,props={})=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;for(const [k,v] of Object.entries(props))if(v!=null)e.setAttribute(k,String(v));return e;};
 const block=(title,...content)=>{const x=n('section',null,{class:'cn-section'});x.append(n('h2',title),...content);return x;};
 const grp=(...items)=>{const x=n('div',null,{class:'cn-fields'});x.append(...items);return x;};
 const label=(name,field)=>{const l=n('label');l.append(n('span',name),field);field.setAttribute('aria-label',name);return l;};
 const input=(name,type,value,params={})=>{const e=n('input',null,{type,name,...params});if(value!=null)e.value=String(value);return e;};
 const select=(name,opts,value)=>{const e=n('select',null,{name});for(const [k,l] of opts)e.append(n('option',l,{value:k}));if(value!=null)e.value=String(value);return e;};
 const yes=[['unknown',t('Unknown','অজানা')],['yes',t('Yes','হ্যাঁ')],['no',t('No','না')]];
 const button=(title,fn)=>{const b=n('button',title,{type:'button'});b.addEventListener('click',()=>act(fn,b));return b;};
 const submit=title=>n('button',title,{type:'submit',class:'primary'});
 const makeForm=fn=>{const f=n('form');f.addEventListener('submit',e=>{e.preventDefault();act(()=>fn(new FormData(f),f),e.submitter);});return f;};
 const status=n('p','',{role:'status','aria-live':'polite'});
 const pane=n('div',null,{'data-child-care':''});host.append(pane);
 const table=(titles,rows)=>{const w=n('div',null,{class:'cn-scroll'}),tb=n('table',null,{class:'cn-table'}),h=n('thead'),r=n('tr'),b=n('tbody');
  titles.forEach(x=>r.append(n('th',x,{scope:'col'})));h.append(r);
  for(const row of rows){const tr=n('tr');for(const v of row){const td=n('td');if(v instanceof Node)td.append(v);else td.textContent=fmt(v);tr.append(td);}b.append(tr);}
  tb.append(h,b);w.append(tb);return w;
 };
 const date=()=>childToday();
 const localCode=x=>x?.slice(0,12)??'—';
 const val=(d,k)=>{const x=d.get(k);return x==null||x===''?null:Number(x);};
 const names={
  dashboard:t('Dashboard','ড্যাশবোর্ড'),registry:t('Registry and profile','রেজিস্ট্রি ও প্রোফাইল'),visit:t('Guided visit','ধাপে ধাপে মূল্যায়ন'),
  growth:t('Growth and trends','বৃদ্ধি ও পরিবর্তন'),analysis:t('Visit history and analysis','মূল্যায়নের ইতিহাস ও বিশ্লেষণ'),
  follow:t('Referral and follow-up','রেফারাল ও ফলোআপ'),counselling:t('Counselling and care links','পরামর্শ ও সেবা সংযোগ')
 };
 const labels={
  weightKg:t('Weight (kg)','ওজন (কেজি)'),heightCm:t('Length/height (cm)','দৈর্ঘ্য/উচ্চতা (সেমি)'),muacMm:t('MUAC (mm)','বাহুর পরিধি (মিমি)'),
  birthWeightKg:t('Birth weight (kg)','জন্মের ওজন (কেজি)'),dateOfBirth:t('Date of birth','জন্মতারিখ'),
  feedingDifficulty:t('Feeding difficulty reported','খাওয়াতে অসুবিধার কথা জানানো হয়েছে'),
  recentIllness:t('Recent illness reported','সম্প্রতি অসুস্থতার কথা জানানো হয়েছে'),
  recentDiarrhoea:t('Recent diarrhoea reported','সম্প্রতি ডায়রিয়ার কথা জানানো হয়েছে'),
  foodAccessConstraints:t('Food access difficulty reported','খাবার পেতে অসুবিধার কথা জানানো হয়েছে'),
  dangerSigns:t('Health worker reported danger signs','স্বাস্থ্যকর্মী বিপদসংকেত জানিয়েছেন'),
  medicalComplication:t('Health worker reported medical complications','স্বাস্থ্যকর্মী চিকিৎসাজনিত জটিলতা জানিয়েছেন'),
  breastFeeding:t('Currently breastfed','বর্তমানে বুকের দুধ খায়'),
  complementaryFeeding:t('Receives complementary foods','পরিপূরক খাবার খায়'),
  oedema:t('Bilateral pitting oedema observed','দুই পায়ে চাপ দিলে দেবে যাওয়া ফোলা দেখা গেছে')
 };
 const known=x=>new Map(yes).get(x)??yes[0][1];
 let db,snapshot,directory=[],active=true,started=false,busy=false,dirty=false;
 let page=['dashboard','registry','visit'].includes(initialPage)?initialPage:'dashboard',childId=selectedChildId,visitId=selectedVisitId,profile=null,draft=null,analyses=[],draftData=null,step=0;
 const welcome=t('Local care workspace: optional names and health data are not encrypted. Use a private device. Do not enter an address, phone number or external identifier.','স্থানীয় সেবা কর্মক্ষেত্র: ঐচ্ছিক নাম ও স্বাস্থ্যতথ্য এনক্রিপ্ট করা নেই। ব্যক্তিগত ডিভাইস ব্যবহার করুন। ঠিকানা, ফোন বা বাইরের পরিচয় নম্বর লিখবেন না।');
 function say(s){status.textContent=s;}
 function canLeave(){return !dirty||globalThis.confirm(t('Discard unsaved changes on this screen? A previously saved draft will remain.','এই পর্দায় সেভ না করা পরিবর্তন বাদ দেবেন? আগে সেভ করা খসড়া থাকবে।'));}
 function dispose(){active=false;db?.close();pane.remove();}
 function child(){return snapshot?.children.find(x=>x.id===childId);}
 function history(){return childCareVisitHistory(snapshot,childId);}
 function latest(){return history()[0]?.visit??null;}
 async function act(fn,b){
  if(!active||busy)return;busy=true;if(b)b.disabled=true;
  try{await fn();}
  catch(e){if(active)say(t('Not saved or unavailable. Reload this workspace and review your input before retrying.','সেভ হয়নি বা পাওয়া যায়নি। আবার চেষ্টা করার আগে এই কর্মক্ষেত্র রিলোড করে তথ্য যাচাই করুন।'));}
  finally{busy=false;if(b)b.disabled=false;}
 }
 async function load(nextChild=childId){
  snapshot=await db.read();directory=await db.listCareProfiles();
  childId=snapshot.children.some(x=>x.id===nextChild)?nextChild:'';
  if(childId){[profile,draft,analyses]=await Promise.all([db.readCareProfile(childId),db.readVisitDraft(childId),db.readCareAnalyses(childId)]);}
  else{profile=null;draft=null;analyses=[];}
  draftData=draft?.row?toInput(draft.row):null;
  step=draft?.stage??0;dirty=false;
  if(!history().some(x=>x.visit.id===visitId))visitId=latest()?.id??'';
 }
 function toInput(v){
  return Object.fromEntries(Object.entries(v).filter(([k])=>!['id','revision','childId','recall'].includes(k)));
 }
 async function choose(id,next='registry',selectedVisit=''){
  if(!canLeave())return;
  await load(id);if(selectedVisit&&history().some(x=>x.visit.id===selectedVisit))visitId=selectedVisit;page=next;say('');draw();
 }
 function navigate(next){
  if(next!==page&&!canLeave())return;
  if(next!==page){dirty=false;draftData=draft?.row?toInput(draft.row):null;step=draft?.stage??0;say('');}
  page=next;draw();
 }
 function openExternal(section,record=latest()){
  if(!canLeave()||!childId||typeof onOpenChild!=='function')return;
  onOpenChild({childId,assessmentId:record?.id??null,section});
 }
 function formButtons(f){f.classList.add('cn-no-print');return f;}
 const screeningTip=t('This workspace does not diagnose illness, establish recovery, or replace an in-person health assessment. A frozen record is historical; a new calculation never erases the original.','এখানে রোগনির্ণয় বা সুস্থতা নিশ্চিত হয় না এবং সরাসরি স্বাস্থ্য মূল্যায়নের বিকল্প নয়। সেভ করা রেকর্ড ঐতিহাসিক; নতুন হিসাব আগেরটি মুছে দেয় না।');
 const ageText=c=>{const a=childAge({dateOfBirth:c?.dateOfBirth,assessmentDate:date()});return a.status==='exact'?fmt(a.completedMonths)+' '+t('completed months','পূর্ণ মাস'):yes[0][1];};
 function draw(){
  if(!active)return;
  onSelectionChange?.({childId:childId||null,assessmentId:visitId||null});
  const nav=n('nav',null,{class:'cn-nav','aria-label':t('Local child care steps','স্থানীয় শিশু সেবার ধাপ')});
  if(!embeddedInWorkspace){
   for(const [key,title] of Object.entries(names)){
    const b=button(title,()=>navigate(key));if(key===page)b.setAttribute('aria-current','page');nav.append(b);
   }
  }else if(page!=='dashboard'){
   nav.append(button(t('Back to dashboard','ড্যাশবোর্ডে ফিরুন'),()=>navigate('dashboard')));
   if(page==='registry'&&child())nav.append(button(names.growth,()=>navigate('growth')),button(names.analysis,()=>navigate('analysis')));
   if(page==='analysis'&&child())nav.append(button(names.growth,()=>navigate('growth')),button(names.counselling,()=>navigate('counselling')),
    button(t('Start a subsequent visit','পরবর্তী মূল্যায়ন শুরু করুন'),()=>navigate('visit')));
  }
  const activeChild=child();
  const summary=n('p',activeChild?t('Current local child ID: ','বর্তমান স্থানীয় শিশুর আইডি: ')+localCode(activeChild.id):t('No child selected.','কোনো শিশু বাছা হয়নি।'));
  const privacy=n('details',null,{class:'cn-individual-privacy'});
  privacy.append(n('summary',t('Local privacy and safe use','স্থানীয় গোপনীয়তা ও নিরাপদ ব্যবহার')),n('p',welcome));
  pane.replaceChildren(...(embeddedInWorkspace?[]:[n('h2',t('Individual child care workspace','ব্যক্তিগত শিশু সেবা কর্মক্ষেত্র'))]),privacy,summary,nav,status,
    ({dashboard,registry,visit,growth,analysis,follow,counselling,register:registerNew})[page]());
 }
 function dashboard(){
  const s=block(names.dashboard,n('p',screeningTip));
  const indicators=n('div',null,{class:'cn-individual-kpis'});
  s.append(indicators);
  const counts=buildChildCareFollowUps(snapshot,{asOf:date(),state:'open',max:500});
  const kpi=(value,label)=>{const row=n('p');row.append(n('strong',fmt(value)),n('span',' '+label));return row;};
  indicators.append(kpi(counts.filter(x=>x.status==='overdue').length,t('overdue follow-ups listed','বকেয়া ফলোআপ তালিকাভুক্ত')),kpi(counts.filter(x=>x.status==='today').length,t('due today','আজ নির্ধারিত')));
  const statuses=new Map(directory.map(x=>[x.id,x.status]));
  const registered=directory.filter(x=>x.status==='active').length;
  const unrecorded=directory.filter(x=>!x.status).length;
  indicators.append(kpi(registered,t('active children','সক্রিয় শিশু')));
  if(unrecorded)s.append(n('p',fmt(unrecorded)+' '+t('profiles with no recorded status','অবস্থা লেখা নেই এমন প্রোফাইল')));
  const addChild=button(t('Add new child','নতুন শিশু যোগ করুন'),()=>navigate('register'));addChild.classList.add('primary');
  const actions=n('div',null,{class:'cn-individual-actions'});
  actions.append(addChild,button(t('Find an existing child','আগের শিশু খুঁজুন'),()=>navigate('registry')));
  s.append(actions);
  const recents=[...snapshot.assessments].sort((a,b)=>b.assessmentDate.localeCompare(a.assessmentDate)||a.id.localeCompare(b.id)).slice(0,12);
  s.append(n('h3',t('Recent assessments','সাম্প্রতিক মূল্যায়ন')));
  if(recents.length)s.append(table([t('Child ID','শিশুর আইডি'),t('Last visit','সর্বশেষ মূল্যায়ন'),t('Profile status','প্রোফাইলের অবস্থা')],
   recents.map(x=>[button(localCode(x.childId),()=>choose(x.childId,'analysis',x.id)),x.assessmentDate,statusLabels[statuses.get(x.childId)]??'—'])));
  else s.append(n('p',t('No finalized visits yet.','এখনও চূড়ান্ত মূল্যায়ন নেই।')));
  const draftList=n('div',t('Checking saved visit drafts…','সেভ করা খসড়া খোঁজা হচ্ছে…'));
  const candidates=snapshot.children.map(c=>c.id);
  const draftsHeading=n('h3',t('Saved visit drafts','সেভ করা মূল্যায়নের খসড়া'));
  s.append(draftsHeading,draftList);
  if(focusSavedDrafts){
   focusSavedDrafts=false;draftsHeading.tabIndex=-1;
   queueMicrotask(()=>{if(draftsHeading.isConnected){draftsHeading.focus({preventScroll:true});draftsHeading.scrollIntoView({block:'start'});}});
  }
  queueMicrotask(async()=>{
   const found=[];let unavailable=0;
   for(let i=0;active&&draftList.isConnected&&i<candidates.length;i+=20){
    const rows=await Promise.allSettled(candidates.slice(i,i+20).map(id=>db.readVisitDraft(id)));
    for(const row of rows)if(row.status==='fulfilled'){if(row.value)found.push({childId:row.value.childId,savedOn:row.value.savedOn});}else unavailable++;
   }
   if(!active||!draftList.isConnected)return;
   found.sort((a,b)=>b.savedOn.localeCompare(a.savedOn)||a.childId.localeCompare(b.childId));
   draftList.replaceChildren(n('p',fmt(found.length)+' '+t('saved drafts; showing up to 12','সেভ করা খসড়া; সর্বোচ্চ ১২টি দেখানো হচ্ছে')));
   if(unavailable)draftList.append(n('p',t('Some drafts could not be checked.','কিছু খসড়া যাচাই করা যায়নি।')));
   if(found.length)draftList.append(table([t('Child ID','শিশুর আইডি'),t('Saved on','সেভ করার তারিখ')],found.slice(0,12).map(x=>[
    button(t('Resume draft: ','খসড়া চালিয়ে যান: ')+localCode(x.childId),()=>choose(x.childId,'visit')),x.savedOn])));
  });
  const routine=n('div');
  s.append(n('h3',t('Routine follow-ups','নিয়মিত ফলোআপ')),routine);
  queueMicrotask(async()=>{
   try{
    const rows=await db.listRoutineChildFollowUps();
    if(!active||!routine.isConnected)return;
    const individual=snapshot.assessments;
    const matching=rows.filter(x=>{
     const origin=individual.find(v=>v.id===x.visitId&&v.childId===x.childId&&v.revision===x.visitRevision);
     return origin&&!individual.some(v=>v.childId===x.childId&&v.id!==x.visitId&&v.assessmentDate>origin.assessmentDate);
    });
    if(!matching.length){routine.append(n('p',t('No current routine follow-up dates are saved.','বর্তমান নিয়মিত ফলোআপের তারিখ সেভ নেই।')));return;}
    routine.append(table([t('Child ID','শিশুর আইডি'),t('Scheduled date','নির্ধারিত তারিখ'),t('Next visit','পরবর্তী সাক্ষাৎ')],
     matching.sort((a,b)=>a.followUpDate.localeCompare(b.followUpDate)).slice(0,20).map(x=>[localCode(x.childId),x.followUpDate,
      button(t('Open next visit','পরের সাক্ষাৎ খুলুন'),()=>choose(x.childId,'visit'))])));
   }catch{if(active&&routine.isConnected)routine.append(n('p',t('Routine follow-up records unavailable.','নিয়মিত ফলোআপের নথি পাওয়া যায়নি।')));}
  });
  s.append(button(t('See follow-up queue','ফলোআপ তালিকা দেখুন'),()=>navigate('follow')));
  if(child()){
   s.append(button(draft?t('Resume saved visit draft','সেভ করা খসড়া চালিয়ে যান'):latest()?t('Start a subsequent visit','পরবর্তী মূল্যায়ন শুরু করুন'):t('Start first visit','প্রথম মূল্যায়ন শুরু করুন'),()=>navigate('visit')));
   if(embeddedInWorkspace&&latest())s.append(button(names.analysis,()=>navigate('analysis')),button(names.growth,()=>navigate('growth')),button(names.counselling,()=>navigate('counselling')));
   if(latest())s.append(button(t('Open feeding and health','খাওয়ানো ও স্বাস্থ্যের অংশ খুলুন'),()=>openExternal('feeding')));
  }
  return s;
 }
 const sexLabels={f:t('Female','মেয়ে'),m:t('Male','ছেলে')};
 const statusLabels={active:t('Active','সক্রিয়'),inactive:t('Inactive','নিষ্ক্রিয়'),transferred:t('Transferred','অন্য সেবায় স্থানান্তরিত')};
 function directoryFilters(){
  const box=n('div'),results=n('div'),query=input('query','search',null,{maxlength:80,autocomplete:'off'}),
   age=input('age','number',null,{min:0,max:228,step:1}),after=input('after','date',null,{max:date()}),
   followState=select('followState',[['any',t('Any','সব')],['open',t('Open follow-up','অমীমাংসিত ফলোআপ')],['overdue',t('Overdue','বকেয়া')]],'any');
  const show=input('show','checkbox');const toggle=label(t('Show optional local names in this browser','এই ব্রাউজারে ঐচ্ছিক স্থানীয় নাম দেখান'),show);
  box.append(grp(label(t('Local ID or optional name','স্থানীয় আইডি বা ঐচ্ছিক নাম'),query),label(t('Age in completed months','পূর্ণ মাসে বয়স'),age),label(t('Last assessment on/after','সর্বশেষ মূল্যায়ন এই তারিখে/পরে'),after),label(t('Follow-up search','ফলোআপ অনুসন্ধান'),followState),toggle),results);
  function list(){
   const q=query.value.trim().normalize('NFC').toLocaleLowerCase(), options=new Map(directory.map(x=>[x.id,x]));
   const target=followState.value==='any'?null:new Set(buildChildCareFollowUps(snapshot,{asOf:date(),state:followState.value,max:500}).map(r=>r.childId));
   const candidates=findChildCareProfiles(snapshot,{max:60,filter:r=>{
    const meta=options.get(r.id),a=childAge({dateOfBirth:r.dateOfBirth,assessmentDate:date()});
    return (!q||r.id.startsWith(q)||(show.checked&&meta?.displayName?.toLocaleLowerCase().includes(q)))&&
     (!age.value||(a.status==='exact'&&a.completedMonths===Number(age.value)))&&(!after.value||(r.latestVisit&&r.latestVisit>=after.value))&&(!target||target.has(r.id));
   }});
   results.replaceChildren(n('p',t('Up to 60 matches, most recent visit first. Enable local name display before searching by name.','সর্বোচ্চ ৬০টি ফল, সাম্প্রতিক মূল্যায়ন আগে। নাম দিয়ে খুঁজতে আগে স্থানীয় নাম দেখানো চালু করুন।')));
   if(candidates.length)results.append(table([t('Child','শিশু'),t('Age','বয়স'),t('Last visit','সর্বশেষ মূল্যায়ন'),t('Status','অবস্থা')],candidates.map(r=>{
    const meta=options.get(r.id), text=show.checked&&meta?.displayName?meta.displayName+' · '+localCode(r.id):localCode(r.id);
    return [button(text,()=>choose(r.id)),ageText(r),r.latestVisit,statusLabels[meta?.status]??null];
   })));
   else results.append(n('p',t('No matching local child.','মিলছে এমন স্থানীয় শিশু নেই।')));
  }
  for(const x of [query,age,after,followState,show])x.addEventListener('input',list);list();
  return box;
 }
 const feedLabels={unknown:yes[0][1],'breastfeeding-history':t('Breastfeeding history','বুকের দুধ খাওয়ানোর ইতিহাস'),'expressed-milk-history':t('Expressed milk history','বের করা বুকের দুধের ইতিহাস'),'formula-history':t('Formula history','ফর্মুলা খাওয়ানোর ইতিহাস'),'mixed-history':t('Mixed feeding history','মিশ্র খাওয়ানোর ইতিহাস'),'complementary-food-history':t('Complementary food history','পরিপূরক খাবারের ইতিহাস'),'professional-review-noted':t('Professional review noted','পেশাজীবীর পর্যালোচনা নথিভুক্ত')};
 const allergenLabels={egg:t('Egg','ডিম'),milk:t('Milk','দুধ'),fish:t('Fish','মাছ'),shellfish:t('Shellfish','শেলফিশ'),peanut:t('Peanut','চিনাবাদাম'),'tree-nut':t('Tree nut','গাছবাদাম'),wheat:t('Wheat','গম'),soy:t('Soy','সয়া'),sesame:t('Sesame','তিল'),'other-review-needed':t('Other, needs review','অন্য, পর্যালোচনা দরকার')};
 function profileFields(f,p={}){
  const allergenStatus=[['unknown',yes[0][1]],['none-reported',t('None reported','কোনো উদ্বেগ জানানো হয়নি')],['concern-reported',t('Concern reported','উদ্বেগ জানানো হয়েছে')]];
  f.append(grp(label(t('Optional local name','ঐচ্ছিক স্থানীয় নাম'),input('displayName','text',p.displayName,{maxlength:80,autocomplete:'off'})),
   label(labels.birthWeightKg,input('birthWeightKg','number',p.birthWeightKg,{min:.01,max:50,step:.01})),
   label(t('Gestational weeks if recorded','নথিভুক্ত থাকলে গর্ভকাল (সপ্তাহ)'),input('gestationalWeeks','number',p.gestationalWeeks,{min:1,max:50,step:.1})),
   label(t('Prematurity reported','সময়ের আগে জন্মের তথ্য'),select('prematurity',yes,p.prematurity)),
   label(t('Optional opaque caregiver UUID','ঐচ্ছিক স্থানীয় কেয়ারগিভার UUID'),input('caregiverId','text',p.caregiverId,{maxlength:36,autocomplete:'off'})),
   label(t('Feeding history','খাওয়ানোর ইতিহাস'),select('feedingHistory',CARE_FEEDING_HISTORY.map(k=>[k,feedLabels[k]]),p.feedingHistory)),
   label(t('Allergen history reported','অ্যালার্জির জানানো ইতিহাস'),select('allergenStatus',allergenStatus,p.allergenStatus)),
   label(t('Programme profile status','কর্মসূচির প্রোফাইলের অবস্থা'),select('status',CARE_PROFILE_STATUSES.map(k=>[k,statusLabels[k]]),p.status))),
   n('p',t('Reported allergen concerns are not a diagnosis, safety clearance or feeding advice. Use only the local random caregiver code, never a personal identifier.','জানানো অ্যালার্জির উদ্বেগ রোগনির্ণয়, খাবারের নিরাপত্তা ছাড়পত্র বা খাওয়ানোর পরামর্শ নয়। শুধু স্থানীয় দৈব কেয়ারগিভার কোড দিন, ব্যক্তিগত পরিচয় নয়।')));
  const allergies=n('fieldset'),g=grp();allergies.append(n('legend',t('Select reported concerns only','শুধু জানানো উদ্বেগ বাছুন')));
  for(const key of CARE_ALLERGENS){const c=input('allergens','checkbox',key);c.checked=p.allergens?.includes(key)??false;g.append(label(allergenLabels[key],c));}
  allergies.append(g);f.append(allergies);
  f.append(label(t('I have permission to keep these details on this private browser','এই ব্যক্তিগত ব্রাউজারে তথ্য রাখার প্রয়োজনীয় অনুমতি আছে'),input('consent','checkbox',null,{required:''})));
 }
 function profileData(d){return {
  displayName:d.get('displayName')||null,birthWeightKg:val(d,'birthWeightKg'),gestationalWeeks:val(d,'gestationalWeeks'),prematurity:d.get('prematurity'),
  caregiverId:d.get('caregiverId')||null,feedingHistory:d.get('feedingHistory'),allergenStatus:d.get('allergenStatus'),allergens:d.getAll('allergens'),status:d.get('status')
 };}
 function registerNew(){
  const s=block(t('Add new child','নতুন শিশু যোগ করুন'),
   n('p',t('Save a separate local profile and go straight to the first assessment. Name and birth date may be left blank if unknown.','আলাদা স্থানীয় প্রোফাইল সেভ করে সরাসরি প্রথম মূল্যায়নে যান। জানা না থাকলে নাম ও জন্মতারিখ ফাঁকা রাখুন।')));
  const f=formButtons(makeForm(async d=>{
   const sex=d.get('sex'),dateOfBirth=d.get('dateOfBirth')||null,displayName=d.get('displayName')||null;
   if(!Object.hasOwn(sexLabels,sex))return;
   const matches=childCareDuplicateWarnings(await db.listCareProfiles(),{name:displayName,sex,dateOfBirth});
   if(matches.length&&!globalThis.confirm(t('Possible duplicate found. Only continue for a different child. No records will be merged.','সম্ভাব্য একই শিশুর রেকর্ড আছে। আলাদা শিশু হলে এগোন। কোনো রেকর্ড একত্র হবে না।')))return;
   const saved=await db.registerCareChild({sex,dateOfBirth},{displayName,status:'active',allergenStatus:d.get('initialAllergens')==='none-reported'?'none-reported':'unknown'},snapshot.revision,{consent:d.get('consent')==='on'});
   await load(saved.createdId);page='visit';draw();
   say(t('Local profile saved. Start this child’s first visit below.','স্থানীয় প্রোফাইল সেভ হয়েছে। নিচে এই শিশুর প্রথম মূল্যায়ন শুরু করুন।'));
   await onRegistryChanged?.();
  }));
  f.addEventListener('input',()=>{dirty=true;});
  f.append(grp(label(t('Optional local name','ঐচ্ছিক স্থানীয় নাম'),input('displayName','text',null,{maxlength:80,autocomplete:'off'})),
   label(t('Sex for growth reference','বৃদ্ধি রেফারেন্সের জন্য লিঙ্গ'),select('sex',[['',t('Select','বাছুন')],...Object.entries(sexLabels)],'')),
   label(labels.dateOfBirth,input('dateOfBirth','date',null,{max:date()})),
   label(t('Food allergy history','খাবারে অ্যালার্জির ইতিহাস'),select('initialAllergens',[["unknown",t('Unknown or not yet fully reviewed','অজানা বা পূর্ণ যাচাই হয়নি')],["none-reported",t('None reported after asking','জিজ্ঞেস করে কোনো অ্যালার্জির তথ্য পাওয়া যায়নি')]],'unknown'))),
   label(t('I have permission to keep these details on this private browser','এই ব্যক্তিগত ব্রাউজারে তথ্য রাখার প্রয়োজনীয় অনুমতি আছে'),input('consent','checkbox',null,{required:''})),
   submit(t('Save profile and start first visit','প্রোফাইল সেভ করে প্রথম মূল্যায়ন শুরু করুন')));
  f.elements.sex.required=true;
  s.append(f);return s;
 }
 function registry(){
  const s=block(names.registry,directoryFilters());
  const detail=n('details',null,{class:'cn-box'});detail.append(n('summary',t('Register a different child','অন্য শিশু নিবন্ধন করুন')));
  const f=formButtons(makeForm(async d=>{
   const meta=profileData(d),sex=d.get('sex'),dateOfBirth=d.get('dateOfBirth')||null;
   const currentDirectory=await db.listCareProfiles(),matches=childCareDuplicateWarnings(currentDirectory,{name:meta.displayName,sex,dateOfBirth});
   if(matches.length&&!globalThis.confirm(t('Possible duplicate local ID(s): ','সম্ভাব্য একই শিশুর স্থানীয় আইডি: ')+matches.map(localCode).join(', ')+t('. Only continue if this is a different child. Nothing will be merged.','। আলাদা শিশু হলে তবেই এগোন। কোনো রেকর্ড একত্র হবে না।')))return;
   const saved=await db.registerCareChild({sex,dateOfBirth},meta,snapshot.revision,{consent:d.get('consent')==='on'});
   await load(saved.createdId);await onRegistryChanged?.();say(t('New local child profile registered.','নতুন স্থানীয় শিশু প্রোফাইল নিবন্ধিত হয়েছে।'));draw();
  }));
  f.append(grp(label(t('Sex for growth reference','বৃদ্ধি রেফারেন্সের জন্য লিঙ্গ'),select('sex',Object.entries(sexLabels))),label(labels.dateOfBirth,input('dateOfBirth','date',null,{max:date()}))));
  profileFields(f);f.append(submit(t('Register separate local child','আলাদা স্থানীয় শিশু নিবন্ধন করুন')));detail.append(f);s.append(detail);
  const c=child();f.addEventListener('input',()=>{dirty=true;});if(!c)return s;
  s.append(n('h3',t('Selected local profile','বাছা স্থানীয় প্রোফাইল')));
  s.append(table([t('Field','তথ্য'),t('Value','মান')],[['ID',c.id],[labels.dateOfBirth,c.dateOfBirth],[t('Sex for growth reference','বৃদ্ধি রেফারেন্সের জন্য লিঙ্গ'),sexLabels[c.sex]],
   [t('Registration date, if recorded','নথিভুক্ত থাকলে নিবন্ধনের তারিখ'),profile?.registeredOn],[t('Saved visit count','সেভ করা মূল্যায়নের সংখ্যা'),history().length],
   [t('Profile revision','প্রোফাইল সংস্করণ'),profile?.revision]]));
  const edit=n('details',null,{class:'cn-box'});if(focusProfileEditor)edit.open=true;edit.append(n('summary',t('Edit optional profile information','ঐচ্ছিক প্রোফাইল তথ্য সম্পাদনা')));
  const ef=formButtons(makeForm(async d=>{
   const meta=profileData(d);
   const matches=childCareDuplicateWarnings(await db.listCareProfiles(),{name:meta.displayName,sex:c.sex,dateOfBirth:c.dateOfBirth},childId);
   if(matches.length&&!globalThis.confirm(t('Similar local record found. Save this profile separately without merging?','একই রকম স্থানীয় রেকর্ড আছে। একত্র না করে এই প্রোফাইল আলাদা সেভ করবেন?')))return;
   profile=await db.saveCareProfile(childId,meta,profile?.revision??0,{consent:d.get('consent')==='on'});directory=await db.listCareProfiles();dirty=false;say(t('Profile saved; prior versions retained.','প্রোফাইল সেভ হয়েছে; আগের সংস্করণ রাখা হয়েছে।'));draw();
  }));
  profileFields(ef,profile?.profile);ef.append(submit(t('Save local profile revision','স্থানীয় প্রোফাইল সংস্করণ সেভ করুন')));edit.append(ef);s.append(edit);
  ef.addEventListener('input',()=>{dirty=true;});
  if(profile?.history?.length){
   const prior=n('details');prior.append(n('summary',t('Profile revision history (no names displayed)','প্রোফাইল সংস্করণের ইতিহাস (নাম দেখানো হয় না)')));
   prior.append(table([t('Revision','সংস্করণ'),t('Changed on','পরিবর্তনের তারিখ'),t('Prior status','আগের অবস্থা')],profile.history.map(x=>[x.revision,x.changedOn,statusLabels[x.profile.status]])));s.append(prior);
  }
  s.append(button(t('Open next visit','পরবর্তী মূল্যায়ন খুলুন'),()=>navigate('visit')));
  return s;
 }
 const stageLabels=[t('Visit details','মূল্যায়নের তথ্য'),t('Growth measurements','বৃদ্ধির মাপ'),t('Feeding and health','খাওয়ানো ও স্বাস্থ্য'),t('Safety observations','নিরাপত্তা পর্যবেক্ষণ'),t('Review and commit','পর্যালোচনা ও চূড়ান্ত সেভ')];
 const ctxKeys=['feedingDifficulty','recentIllness','recentDiarrhoea','foodAccessConstraints','dangerSigns','medicalComplication'];
 const firstVisit=()=>({assessmentDate:date(),dateOfBirth:child().dateOfBirth??null,documentedAgeDays:null,documentedAgeSource:null,
  weightKg:null,heightCm:null,position:null,muacMm:null,oedema:'unknown',breastFeeding:'unknown',complementaryFeeding:'unknown',birthWeightKg:null,context:{}});
 function snapshotDraft(f){
  const v=new FormData(f);
  const d=draftData??firstVisit(),context={...(d.context??{})};
  const numericKeys=['documentedAgeDays','weightKg','heightCm','muacMm','birthWeightKg'];
  for(const k of ['assessmentDate','documentedAgeSource','position','oedema','breastFeeding','complementaryFeeding',...numericKeys]){
   if(v.has(k))d[k]=numericKeys.includes(k)?val(v,k):v.get(k)||null;
  }
  for(const k of ctxKeys)if(v.has(k))context[k]=v.get(k);
  if(d.heightCm===null)d.position=null;
  if(d.documentedAgeDays===null)d.documentedAgeSource=null;
  draftData={...d,context};
 }
 const draftMatch=()=>draft?{id:draft.id,revision:draft.revision}:null;
 function assessmentReady(){
  const d=draftData??firstVisit();
  const a=childAge(d);
  return d.assessmentDate&&(d.documentedAgeDays===null||['documented','estimated'].includes(d.documentedAgeSource))&&!a.status.startsWith('invalid-')&&a.status!=='outside-child-range';
 }
 async function saveDraft(f,explicit=true){
  snapshotDraft(f);
  if(!assessmentReady()){say(t('Check the dates before saving.','সেভ করার আগে তারিখ যাচাই করুন।'));return false;}
  if(explicit&&!globalThis.confirm(t('Save an incomplete visit in this unencrypted browser? It is not included in assessments, planning, reports or backups.','অসম্পূর্ণ মূল্যায়ন এই এনক্রিপশনবিহীন ব্রাউজারে সেভ করবেন? এটি মূল্যায়ন, পরিকল্পনা, রিপোর্ট বা ব্যাকআপে যাবে না।')))return false;
  draft=await db.saveVisitDraft(childId,draftData,draftMatch(),{consent:true,stage:step});
  dirty=false;say(t('Local draft saved. No visit has been finalized.','স্থানীয় খসড়া সেভ হয়েছে। কোনো মূল্যায়ন চূড়ান্ত হয়নি।'));return true;
 }
 function visit(){
  const c=child(),s=block(names.visit);
  if(!c)return addChoose(s);
  const prior=latest(),d=draftData??firstVisit();
  s.append(n('p',(prior?t('Subsequent visit','পরবর্তী মূল্যায়ন'):t('First visit','প্রথম মূল্যায়ন'))+' · '+fmt(step+1)+' / 5 · '+stageLabels[step]),
   n('p',draft?t('Saved local draft date: ','সেভ করা স্থানীয় খসড়ার তারিখ: ')+draft.savedOn:t('No saved draft. Back and Next only move within the current form.','কোনো খসড়া সেভ নেই। আগে ও পরে বোতাম শুধু বর্তমান ফর্মের ধাপ বদলায়।')));
  const f=formButtons(makeForm(async(_v,form)=>{
   snapshotDraft(form);
   if(step<4){if(!assessmentReady()){say(t('Check the assessment date.','মূল্যায়নের তারিখ যাচাই করুন।'));return;}step++;draw();return;}
   if(!globalThis.confirm(t('Commit a new separate immutable visit with these observations? It will not replace earlier visits.','এই পর্যবেক্ষণ দিয়ে নতুন আলাদা মূল্যায়ন চূড়ান্ত করবেন? আগের মূল্যায়ন বদলাবে না।')))return;
   const fresh=await db.read();
   if(!fresh.children.some(x=>x.id===childId))throw Error('No current local child');
   let allowSameDay=false;
   if(fresh.assessments.some(x=>x.childId===childId&&x.assessmentDate===draftData.assessmentDate)){
    allowSameDay=globalThis.confirm(t('Another visit exists on this date. Continue only if this is a distinct encounter; otherwise use Correct in the assessment view.','এই তারিখে আরেকটি মূল্যায়ন আছে। এটি আলাদা মূল্যায়ন হলে তবেই এগোন; অন্যথায় মূল্যায়ন পৃষ্ঠায় সংশোধন করুন।'));
    if(!allowSameDay)return;
   }
   if(!await saveDraft(form,false))return;
   const captured=typeof getAnthro==='function'?captureCareGrowth(getAnthro(draft.row)):null;
   const saved=await db.finalizeVisitDraft(childId,draftMatch(),fresh.revision,{confirm:true,allowSameDay,analysis:captured});
   visitId=saved.createdId;await load(childId);await onRegistryChanged?.();page='analysis';
   if(onVisitFinalized?.({childId,assessmentId:visitId,assessment:snapshot.assessments.find(x=>x.id===visitId)})===true)return;
   say(t('Visit finalized with a separate ID. Earlier records are unchanged.','আলাদা আইডিতে মূল্যায়ন চূড়ান্ত হয়েছে। আগের রেকর্ড বদলায়নি।'));draw();
  }));
  f.addEventListener('input',()=>{dirty=true;checkSafety(f,safety);});
  const safety=n('p','',{class:'cn-alert',role:'status'});safety.hidden=true;
  if(step===0){
   f.append(grp(label(t('Assessment date','মূল্যায়নের তারিখ'),input('assessmentDate','date',d.assessmentDate,{required:'',max:date(),min:c.dateOfBirth}))));
   if(c.dateOfBirth)f.append(n('p',labels.dateOfBirth+': '+c.dateOfBirth));
   else f.append(grp(label(t('Age in days, only if documented or explicitly estimated','শুধু নথিভুক্ত বা স্পষ্টভাবে অনুমান করা বয়স (দিন)'),input('documentedAgeDays','number',d.documentedAgeDays,{min:0,max:7000,step:1})),
     label(t('Age source','বয়সের উৎস'),select('documentedAgeSource',[['',t('Select if entering age','বয়স দিলে উৎস বাছুন')],['documented',t('Documented','নথিভুক্ত')],['estimated',t('Estimated','আনুমানিক')]],d.documentedAgeSource))));
  }else if(step===1){
   f.append(grp(label(labels.weightKg,input('weightKg','number',d.weightKg,{min:.01,max:500,step:.01})),
    label(labels.heightCm,input('heightCm','number',d.heightCm,{min:.1,max:300,step:.1})),
    label(t('Measurement position','মাপার ভঙ্গি'),select('position',[['',yes[0][1]],['length',t('Recumbent length','শুইয়ে দৈর্ঘ্য')],['height',t('Standing height','দাঁড়িয়ে উচ্চতা')]],d.position)),
    label(labels.muacMm,input('muacMm','number',d.muacMm,{min:.1,max:1000,step:.1})),label(labels.birthWeightKg,input('birthWeightKg','number',d.birthWeightKg,{min:.01,max:50,step:.01}))));
  }else if(step===2){
   f.append(grp(...['breastFeeding','complementaryFeeding'].map(k=>label(labels[k],select(k,yes,d[k]))),
       ...ctxKeys.slice(0,4).map(k=>label(labels[k],select(k,yes,d.context?.[k])))));
   f.append(n('p',t('The observed prior-day food recall remains a separate form after the visit is saved.','মূল্যায়ন সেভ করার পর আগের দিনের খাওয়ানোর তথ্য আলাদা ফর্মে থাকবে।')));
  }else if(step===3){
   f.append(grp(label(labels.oedema,select('oedema',yes,d.oedema)),...ctxKeys.slice(4).map(k=>label(labels[k],select(k,yes,d.context?.[k])))));
  }else{
   f.append(table([t('Observation','পর্যবেক্ষণ'),t('Value','মান')],[[t('Date','তারিখ'),d.assessmentDate],...['weightKg','heightCm','muacMm','birthWeightKg'].map(k=>[labels[k],d[k]]),
     ...['oedema','breastFeeding','complementaryFeeding'].map(k=>[labels[k],known(d[k])]),...ctxKeys.map(k=>[labels[k],known(d.context?.[k])])]));
   let current=null;
   try{if(typeof getAnthro==='function')current=captureCareGrowth(getAnthro(validateChildAssessment({...d,id:draft?.id??c.id,childId:c.id,revision:1},c)));}catch{}
   f.append(n('h3',t('Screening preview, not yet saved','প্রাথমিক মূল্যায়ন, এখনও সেভ হয়নি')),
    table([t('Indicator','সূচক'),t('Z-score','জেড-স্কোর')],[['haz','HAZ / LAZ'],['waz','WAZ'],['wflz','WHZ / WLZ'],['baz','BAZ']].map(([key,name])=>[name,current?.scores[key]?.z])),
    n('p',screeningTip));
  }
  const controls=n('div',null,{class:'cn-actions'});
  if(step)controls.append(button(t('Back','পেছনে'),()=>{snapshotDraft(f);step--;draw();}));
  controls.append(submit(step<4?t('Next','পরের ধাপ'):t('Finalize new visit','নতুন মূল্যায়ন চূড়ান্ত করুন')),button(t('Save draft on this browser','এই ব্রাউজারে খসড়া সেভ করুন'),async()=>{if(f.reportValidity()&&await saveDraft(f))draw();}));
  if(draft)controls.append(button(t('Discard saved draft','সেভ করা খসড়া মুছুন'),async()=>{
   if(!globalThis.confirm(t('Permanently discard this local draft? Finalized visits are unchanged.','এই স্থানীয় খসড়া স্থায়ীভাবে মুছবেন? চূড়ান্ত মূল্যায়ন বদলাবে না।')))return;
   await db.discardVisitDraft(childId,draftMatch(),{confirm:true});draft=null;draftData=null;dirty=false;step=0;say(t('Draft discarded.','খসড়া মুছে ফেলা হয়েছে।'));draw();
  }));
  f.append(safety,controls);s.append(f);checkSafety(f,safety);return s;
 }
 function checkSafety(f,node){
  const data=new FormData(f),v=draftData??draft?.row??{};
  const urgent=['oedema','dangerSigns','medicalComplication'].some(k=>(data.get(k)??v[k]??v.context?.[k])==='yes');
  node.hidden=!urgent;
  if(urgent)node.textContent=t('A danger sign was recorded. Seek immediate in-person care; do not wait to finish this form.','বিপদসংকেত নথিভুক্ত হয়েছে। এখনই সরাসরি স্বাস্থ্যসেবা নিন; ফর্ম শেষ করার জন্য অপেক্ষা করবেন না।');
 }
 function addChoose(s){
  s.append(n('p',t('Select a child in the registry first.','আগে রেজিস্ট্রি থেকে শিশু বাছুন।')),button(t('Open registry','রেজিস্ট্রি খুলুন'),()=>navigate('registry')));return s;
 }
 function growth(){
  const s=block(names.growth,n('p',screeningTip));
  if(!child())return addChoose(s);
  const all=history().map(x=>x.visit);
  if(!all.length){s.append(n('p',t('No finalized visits available.','চূড়ান্ত মূল্যায়ন নেই।')));return s;}
  s.append(button(t('Open WHO reference growth curves','WHO রেফারেন্স বৃদ্ধির রেখা খুলুন'),()=>openExternal('growth')));
  const show=n('div'),mode=select('mode',[['recent',t('Previous vs current','আগের বনাম বর্তমান')],['first',t('First vs last','প্রথম বনাম সর্বশেষ')],['selected',t('Choose two visits','দুটি মূল্যায়ন বাছুন')]],'recent');
  const options=all.map(x=>[x.id,x.assessmentDate+' · '+localCode(x.id)+' · v'+x.revision]);
  const left=select('left',options,all[1]?.id),right=select('right',options,all[0]?.id);
  const selector=grp(label(t('First visit','প্রথম মূল্যায়ন'),left),label(t('Second visit','দ্বিতীয় মূল্যায়ন'),right));
  function paint(){
   selector.hidden=mode.value!=='selected';
   let selected=getCareComparisonPair(all,mode.value==='selected'?left.value:mode.value==='first'?all.at(-1)?.id:all[1]?.id,mode.value==='selected'?right.value:all[0]?.id);
   let value=selected.status==='selected'&&getAnthro?compareRecentChildMeasurements(selected.records,{getAnthro,today:date()}):
    {status:selected.status==='selected'?'reference-unavailable':selected.status,metrics:[]};
   const panel=childGrowthComparisonPanel(value,{language,title:t('Recorded measurement comparison','নথিভুক্ত মাপের তুলনা')});
   show.replaceChildren(panel);
   if(selected.status!=='selected')return;
   const [later,early]=[...selected.records].sort((a,b)=>b.assessmentDate.localeCompare(a.assessmentDate));
   const sca=getAnthro?.(early),scb=getAnthro?.(later);
   const validPair=value.status==='compared'&&['who-2006','who-2007'].includes(sca?.referenceId)&&sca.referenceId===scb?.referenceId;
   const growthRows=['haz','waz','wflz','baz'].map(k=>{
    const a=sca?.scores?.[k],b=scb?.scores?.[k];
    const w=validPair&&a?.quality==='valid'&&b?.quality==='valid'&&a.indicator===b.indicator;
    return [(a?.indicator??k).toUpperCase(),w?a.z:null,w?b.z:null,w?b.z-a.z:null];
   });
   const ra=childAge(early),rb=childAge(later);
   const allowMuac=validPair&&ra.status==='exact'&&rb.status==='exact'&&ra.completedMonths>=6&&rb.completedMonths<60&&early.oedema==='no'&&later.oedema==='no'&&
    ['severe','moderate','not-below-cutoff'].includes(sca.muacStatus)&&['severe','moderate','not-below-cutoff'].includes(scb.muacStatus)&&Number.isFinite(early.muacMm)&&Number.isFinite(later.muacMm);
   growthRows.push([t('Recorded MUAC (mm)','নথিভুক্ত বাহুর পরিধি (মিমি)'),allowMuac?early.muacMm:null,allowMuac?later.muacMm:null,allowMuac?later.muacMm-early.muacMm:null]);
   show.append(n('p',t('Reference: ','রেফারেন্স: ')+[sca?.referenceId,scb?.referenceId].map(x=>x??'—').join(' / ')),
    table([t('Score or measurement','স্কোর বা মাপ'),early.assessmentDate,later.assessmentDate,t('Difference','পার্থক্য')],growthRows),
    n('p',t('Z differences require valid matching indicators and references. MUAC change is displayed only here for applicable 6–59-month measurement pairs without reported oedema. No velocity or recovery estimate.','Z পার্থক্যের জন্য একই গ্রহণযোগ্য সূচক ও রেফারেন্স লাগে। ফোলা নেই, এবং উভয় মাপ ৬–৫৯ মাসে প্রযোজ্য হলেই বাহুর পরিধির পার্থক্য দেখানো হয়। বৃদ্ধি-গতি বা সুস্থতার অনুমান নয়।')),
    table([t('Reported context','জানানো পরিস্থিতি'),early.assessmentDate,later.assessmentDate],['feedingDifficulty','recentIllness','recentDiarrhoea','foodAccessConstraints'].map(k=>[labels[k],known(early.context?.[k]),known(later.context?.[k])])),
    n('p',t('These are parallel observations, not evidence that a diet or event caused a change.','এগুলো পাশাপাশি দেখা পর্যবেক্ষণ; কোনো খাবার বা ঘটনা পরিবর্তন ঘটিয়েছে তার প্রমাণ নয়।')));
   const observations=snapshot.referrals.filter(x=>x.childId===childId&&x.referralDate>=early.assessmentDate&&x.referralDate<=later.assessmentDate);
   if(observations.length)show.append(n('h3',names.follow),table([t('Referral date','রেফারালের তারিখ'),t('Recorded attendance date','জানানো উপস্থিতির তারিখ'),t('Planned follow-up','নির্ধারিত ফলোআপ')],observations.map(x=>[x.referralDate,x.completionDate,x.followUpDate])));
   if(typeof getDietHistory==='function'){
    const h=getDietHistory({childId,assessments:[early,later]});
    if(h instanceof Node)show.append(h);
   }
  }
  for(const el of [mode,left,right])el.addEventListener('change',paint);
  s.append(label(t('Comparison mode','তুলনার ধরন'),mode),selector,show,table([t('Date','তারিখ'),labels.weightKg,labels.heightCm,labels.muacMm,t('Revision','সংস্করণ')],
   all.map(v=>[v.assessmentDate,v.weightKg,v.heightCm,v.muacMm,v.revision])));paint();return s;
 }
 function analysis(){
  const s=block(names.analysis,n('p',screeningTip)); if(!child())return addChoose(s);
  const visits=history();if(!visits.length){s.append(n('p',t('No finalized visits yet.','এখনও চূড়ান্ত মূল্যায়ন নেই।')));return s;}
  const item=visits.find(x=>x.visit.id===visitId)??visits[0];
  const options=visits.map(x=>[x.visit.id,x.visit.assessmentDate+' · '+localCode(x.visit.id)]);
  const pick=select('visit',options,item.visit.id);
  pick.addEventListener('change',()=>{visitId=pick.value;draw();});
  s.append(addActions(),label(t('Visit ID and date','মূল্যায়নের তারিখ'),pick),
   button(t('Open current assessment or enter a correction','বর্তমান মূল্যায়ন খুলুন বা সংশোধন করুন'),()=>openExternal('assessment',item.visit)),
   button(t('Open observed feeding recall','প্রকৃত খাওয়ানোর তথ্য খুলুন'),()=>openExternal('feeding',item.visit)));
  function addActions(){
   const actions=n('div',null,{class:'cn-actions'});
   if(typeof onOpenChild==='function')actions.append(
    button(t('See integrated report','সমন্বিত রিপোর্ট দেখুন'),()=>openExternal('reports',item.visit)),
    button(t('Review actual food intake','প্রকৃত খাদ্যগ্রহণ দেখুন'),()=>openExternal('analysis',item.visit)));
   return actions;
  }
  const v=select('revision',item.revisions.map(r=>[String(r.revision),'v'+r.revision]),String(item.visit.revision)),out=n('div');
  function paint(){
   const row=item.revisions.find(x=>String(x.revision)===v.value)??item.visit;
   const prior=analyses.find(x=>x.visitId===row.id&&x.visitRevision===row.revision&&x.mode==='original');
   const retained=analyses.filter(x=>x.visitId===row.id&&x.visitRevision===row.revision&&x.mode==='recalculation');
   const current=getAnthro?captureCareGrowth(getAnthro(row)):null;
   const cols=[['haz','HAZ / LAZ'],['waz','WAZ'],['wflz','WHZ / WLZ'],['baz','BAZ']];
   out.replaceChildren(
    n('p',t('Visit date: ','মূল্যায়নের তারিখ: ')+row.assessmentDate+' · v'+row.revision),
    table([t('Recorded measurement','নথিভুক্ত মাপ'),t('Value','মান')],['weightKg','heightCm','muacMm','birthWeightKg'].map(k=>[labels[k],row[k]])),
    n('h3',t('Saved analysis vs current calculation','সেভ করা বিশ্লেষণ বনাম বর্তমান হিসাব')),
    n('p',t('Original source epoch: ','মূল উৎস সংস্করণ: ')+(prior?.analysis.reference??'—')+' / '+(prior?.analysis.method??'—')),
    n('p',t('Current source epoch: ','বর্তমান উৎস সংস্করণ: ')+(current?.reference??'—')+' / '+(current?.method??'—')),
    table([t('Indicator','সূচক'),t('Original Z, if retained','মূল Z, সংরক্ষিত থাকলে'),t('Current recalculation','বর্তমান পুনর্গণনা')],
     cols.map(([k,name])=>[name,prior?.analysis.scores[k]?.z,current?.scores[k]?.z])),
    n('p',t('Older imported or separately edited visit revisions may have no stored original output. The current score must not be presented as the historic result.','আগে ইমপোর্ট বা অন্যভাবে সংশোধিত মূল্যায়নের মূল ফল সেভ নাও থাকতে পারে। বর্তমান স্কোরকে আগের ফল বলা যাবে না।')));
   if(retained.length)out.append(n('h4',t('Retained recalculations','সংরক্ষিত পুনর্গণনা')),
    table([t('Saved on','সেভের তারিখ'),t('Reference','রেফারেন্স'),...cols.map(x=>x[1])],retained.map(x=>[x.savedOn,x.analysis.reference+' / '+x.analysis.method,...cols.map(([k])=>x.analysis.scores[k]?.z)])));
   if(current)out.append(button(t('Retain this recalculation separately','এই পুনর্গণনা আলাদাভাবে রাখুন'),async()=>{
    if(!globalThis.confirm(t('Save this comparison without overwriting the original?','মূল ফল না বদলে এই তুলনা সেভ করবেন?')))return;
    analyses=await db.saveCareGrowthComparison(childId,row.id,row.revision,current,snapshot.revision,{confirm:true});
    say(t('Recalculation retained separately.','পুনর্গণনা আলাদা রাখা হয়েছে।'));paint();
   }));
  }
  v.addEventListener('change',paint);s.append(label(t('Visit revision','মূল্যায়নের সংস্করণ'),v),out);paint();return s;
 }
 function follow(){
  const s=block(names.follow,n('p',t('Attendance, follow-up appointments and a linked reassessment are different facts. None proves recovery or discharge.','উপস্থিতি, ফলোআপের তারিখ ও সংযুক্ত পুনর্মূল্যায়ন আলাদা তথ্য। কোনোটিই সুস্থতা বা ছাড়পত্র প্রমাণ করে না।')));
  const scope=input('scope','checkbox');scope.checked=Boolean(childId);scope.disabled=!childId;
  const states={all:t('All','সব'),open:t('Open','অমীমাংসিত'),overdue:t('Overdue','বকেয়া'),today:t('Due today','আজ নির্ধারিত'),planned:t('Scheduled','নির্ধারিত'),unscheduled:t('No follow-up date','ফলোআপের তারিখ নেই'),reassessed:t('Reassessment linked','পুনর্মূল্যায়ন সংযুক্ত')};
  const filter=select('state',Object.entries(states),'open'),out=n('div');
  const attendance={pending:t('Pending','অপেক্ষমাণ'),scheduled:t('Scheduled','সময় নির্ধারিত'),attended:t('Attendance reported','উপস্থিতি জানানো হয়েছে'),'unable-to-attend':t('Unable to attend','যেতে পারেনি'),declined:t('Declined','সম্মত হয়নি')};
  function paint(){
   const data=buildChildCareFollowUps(snapshot,{asOf:date(),childId:scope.checked?childId:null,state:filter.value});
   out.replaceChildren(n('p',t('Up to 100 matching items.','সর্বোচ্চ ১০০টি ফল।')));
   if(!data.length){out.append(n('p',t('No matching follow-up records.','মিলছে এমন ফলোআপ নেই।')));return;}
   out.append(table([t('Child ID','শিশুর আইডি'),t('Referral date','রেফারালের তারিখ'),t('Follow-up date','ফলোআপ তারিখ'),t('Follow-up status','ফলোআপের অবস্থা'),t('Recorded attendance','নথিভুক্ত উপস্থিতি'),t('Linked reassessment date','সংযুক্ত পুনর্মূল্যায়নের তারিখ')],
    data.map(r=>[button(localCode(r.childId),async()=>{
     if(!canLeave())return;
     if(typeof onOpenChild==='function')onOpenChild({childId:r.childId,assessmentId:r.assessmentId,section:'referrals'});
     else await choose(r.childId,'analysis');
    }),r.referralDate,r.followUpDate,states[r.status],attendance[r.attendance]??'—',r.linkedReassessmentDate])));
  }
  scope.addEventListener('change',paint);filter.addEventListener('change',paint);
  s.append(grp(label(t('Selected child only','শুধু বাছা শিশু'),scope),label(t('Follow-up filter','ফলোআপ ফিল্টার'),filter)),out);paint();
  return s;
 }
 function counselling(){
  const s=block(names.counselling,n('p',t('Use the nutrition and referral workspaces for professional review. Never use this coordinator to diagnose, issue a prescription, or infer recovery.','পেশাজীবীর পর্যালোচনায় পুষ্টি ও রেফারাল কর্মক্ষেত্র ব্যবহার করুন। এই অংশ দিয়ে রোগনির্ণয়, প্রেসক্রিপশন বা সুস্থতা নির্ধারণ করবেন না।')));
  if(!child())return addChoose(s);
  if(child().dateOfBirth){
   const second=monthAnniversary(child().dateOfBirth,24);
   s.append(n('h3',t('First 1,000 days: child timeline','প্রথম ১,০০০ দিন: শিশুর সময়রেখা')),
    n('p',t('Recorded birth date: ','নথিভুক্ত জন্মতারিখ: ')+child().dateOfBirth+' · '+t('Second birthday: ','দ্বিতীয় জন্মদিন: ')+second),
    n('p',t('Birth and second birthday are coordination markers, not estimates of gestational age, breastfeeding supply, or shared nutrient needs.','জন্ম ও দ্বিতীয় জন্মদিন সেবা সমন্বয়ের চিহ্ন; গর্ভকাল, বুকের দুধের পরিমাণ বা মিলিত পুষ্টি চাহিদার অনুমান নয়।')));
  }
  const maternal=maternalLinkPanel({childId,demo,language});if(maternal)s.append(maternal);
  if(latest()){
   for(const [sec,title] of [['feeding',t('Feeding recall and counselling','খাওয়ানোর তথ্য ও পরামর্শ')],['diet',t('Diet / intervention review','খাদ্য / হস্তক্ষেপ পর্যালোচনা')],['referrals',t('Referral and follow-up','রেফারাল ও ফলোআপ')],['assessment',t('Assessment summary and print','মূল্যায়ন সারাংশ ও প্রিন্ট')]])s.append(button(title,()=>openExternal(sec)));
  }
  return s;
 }
 if(demo){pane.append(n('p',t('No private registry is opened in sample mode.','নমুনা মোডে ব্যক্তিগত রেজিস্ট্রি খোলা হয় না।')));return {canLeave,hasUnsaved:()=>dirty,dispose};}
 pane.append(n('p',t('Loading private local records…','ব্যক্তিগত স্থানীয় রেকর্ড লোড হচ্ছে…')));
 (async()=>{
  try{
   const connection=await storeFactory();
   if(!active){connection.close();return;}
   db=connection;await load();started=true;draw();
  }catch{if(active)pane.replaceChildren(n('p',t('The local care workspace could not be opened. No data was written.','স্থানীয় সেবা কর্মক্ষেত্র খোলা যায়নি। কোনো তথ্য লেখা হয়নি।')));}
 })();
 return {canLeave,hasUnsaved:()=>dirty,dispose,openNewChild:()=>{if(started)navigate('register');},childId:()=>started?childId:null};
}
