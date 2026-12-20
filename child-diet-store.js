import {childDietPlanSnapshot,validateChildDietPlanInput,validateDietRecall} from './child-diet-core.js';
import {childAge,childToday,parseChildDate} from './child-age-core.js';

const DB='nutriplan-child-registry', STORE='registry', CHILD_KEY='current', CARE_PROFILE_PREFIX='child-care-profile-v1:';
export const CHILD_DIET_KEY='child-diet-v1';
const id=x=>typeof x==='string'&&/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(x);
const revision=x=>Number.isSafeInteger(x)&&x>=0;
const MAX=10000, MAX_LEN=5_000_000;
const iso=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d\d\dZ$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString()===x;
const fail=m=>{throw Error(m);};
const exact=(a,keys)=>!!a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k));
export function emptyChildDietRecords(){return {schema:1,revision:0,records:[]};}
const clone=x=>structuredClone(x);
export function validateChildDietRecords(x){
 if(!exact(x,['schema','revision','records'])||x.schema!==1||!revision(x.revision)||!Array.isArray(x.records)||x.records.length>MAX||JSON.stringify(x).length>MAX_LEN)fail('Invalid local dietary records');
 let before=0;const ids=new Set;
 for(const r of x.records){
  if(!exact(r,['id','kind','childId','visitId','visitRevision','recordedAt','sequence','data'])||!id(r.id)||ids.has(r.id)||!id(r.childId)||!id(r.visitId)||!revision(r.visitRevision)||r.visitRevision===0||!iso(r.recordedAt)||!revision(r.sequence)||r.sequence<=before||r.sequence>x.revision)fail('Invalid dietary record history');
  before=r.sequence;ids.add(r.id);
  if(r.kind==='recall')validateDietRecall(r.data);
  else if(r.kind==='plan'){
   const y=r.data,p=y?.input;
   if(!exact(y,['input','stage','sourceVersion','referenceVersion','careProfileRevision','offeredRows'])||!revision(y.careProfileRevision)||y.careProfileRevision<1||!['6-8','9-11','12-23','24-35','36-59'].includes(y.stage)||typeof y.referenceVersion!=='string'||y.referenceVersion.length>120||y.sourceVersion!==null&&(typeof y.sourceVersion!=='string'||y.sourceVersion.length>120)||!Array.isArray(y.offeredRows)||y.offeredRows.length!==p?.items?.length)fail('Invalid intervention snapshot');
   validateChildDietPlanInput(p);
   const expected=p.items.map(x=>[x.day,x.occasion,x.sourceId,x.grams].join('|')).sort();
   const actual=y.offeredRows.map(x=>{
    if(!exact(x,['day','date','occasion','sourceId','grams','ruleRefs'])||!Array.isArray(x.ruleRefs)||x.ruleRefs.length<1||x.ruleRefs.length>20||x.ruleRefs.some(u=>typeof u!=='string'||u.length>800||!u.startsWith('https://'))||!parseChildDate(x.date)||(parseChildDate(x.date).stamp-parseChildDate(p.reviewDate).stamp)/86400000!==x.day-1)fail('Invalid planned serving snapshot');
    return [x.day,x.occasion,x.sourceId,x.grams].join('|');
   }).sort();
   if(JSON.stringify(expected)!==JSON.stringify(actual))fail('Plan snapshot contents differ');
  }else fail('Unexpected dietary record kind');
 }
 return x;
}
export function removeChildDietRecords(input,childId){
 const x=validateChildDietRecords(input);
 if(!id(childId))fail('Invalid local child identifier');
 const kept=x.records.filter(r=>r.childId!==childId);
 return kept.length===x.records.length?x:validateChildDietRecords({...x,revision:x.revision+1,records:kept});
}
export async function openChildDietStore({indexedDB=globalThis.indexedDB,name=DB,now=()=>new Date(),idFactory=()=>globalThis.crypto.randomUUID()}={}){
 if(!indexedDB?.open)fail('Local dietary storage is unavailable');
 const db=await new Promise((resolve,reject)=>{
  const r=indexedDB.open(name,1);let blocked=false;
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE);};
  r.onblocked=()=>{blocked=true;reject(Error('Local registry is busy; close other tabs and retry'));};
  r.onerror=()=>reject(r.error??Error('Cannot open local dietary records'));
  r.onsuccess=()=>blocked?r.result.close():resolve(r.result);
 });
 db.onversionchange=()=>db.close();
 function run(visit,kind=null,data=null,expectedRevision=null){
  return new Promise((resolve,reject)=>{
   let tx;
   try{tx=db.transaction(STORE,kind?'readwrite':'readonly');}catch(e){reject(e);return;}
   let result,cause;
   const s=tx.objectStore(STORE),registry=s.get(CHILD_KEY),care=kind==='plan'?s.get(CARE_PROFILE_PREFIX+visit?.childId):null,q=s.get(CHILD_DIET_KEY);
   q.onsuccess=()=>{
    try{
     const records=validateChildDietRecords(q.result??emptyChildDietRecords());
     const source=registry.result;
     const active=source?.assessments?.find(r=>r.id===visit?.id&&r.childId===visit?.childId);
     if(!active||!source?.children?.some(c=>c.id===active.childId))fail('This saved visit is no longer available');
     if(active.revision!==visit.revision)fail('Visit changed in another tab. Reopen before continuing.');
     const clock=now(),today=childToday(clock);
     if(kind){
      if(expectedRevision!==records.revision)fail('Diet records changed in another tab. Reopen before saving.');
      const age=childAge(active,{today});
      if(age.status!=='exact'||age.completedMonths<6||age.completedMonths>59)fail('Quantitative dietary records require exact age 6–59 months');
      if(kind==='recall'&&data.adherence.some(a=>!records.records.some(p=>p.kind==='plan'&&p.childId===active.childId&&p.id===a.planRecordId&&p.data.offeredRows.some(x=>x.day===a.planDay&&x.occasion===a.occasion&&x.date<active.assessmentDate))))fail('Choose an actual scheduled occasion from a saved draft for adherence');
      if(kind==='plan'&&(active.assessmentDate!==today||data.input.reviewDate!==today||active.oedema!=='no'||active.context?.dangerSigns!=='no'||active.context?.medicalComplication!=='no'))fail('Current same-day safety screening required');
      if(kind==='plan'){
       const v=care.result;
       if(v?.version!==1||v.childId!==active.childId||v.revision!==data.careProfileRevision||
         v.profile?.status!=='active'||v.profile?.allergenStatus!=='none-reported'||!Array.isArray(v.profile.allergens)||v.profile.allergens.length!==0)
        fail('Care profile changed, is inactive, or allergy status requires review');
       if(source.assessments.some(a=>a.childId===active.childId&&a.id!==active.id&&a.assessmentDate>=active.assessmentDate))fail('A newer or ambiguous visit blocks preventive planning');
       const unresolved=source.referrals.some(f=>{
        if(f.childId!==active.childId||f.urgency==='routine-review')return false;
        const origin=source.assessments.find(x=>x.id===f.assessmentId&&x.childId===active.childId);
        return !origin||f.status!=='attended'||f.professionalReview!=='professional-review-recorded'||f.reassessmentId!==active.id||
          f.assessmentId===active.id||active.assessmentDate<=origin.assessmentDate||active.assessmentDate<f.referralDate||
          !parseChildDate(f.completionDate)||f.completionDate>active.assessmentDate;
       });
       if(unresolved)fail('An unresolved referral blocks preventive planning');
      }
      const n=records.revision+1,record={id:idFactory(),kind,childId:active.childId,visitId:active.id,visitRevision:active.revision,recordedAt:clock.toISOString(),sequence:n,data};
      records.revision=n;records.records.push(record);s.put(validateChildDietRecords(records),CHILD_DIET_KEY);
     }
     const sameChild=records.records.filter(r=>r.childId===active.childId);
     result={revision:records.revision,records:clone(sameChild.filter(r=>r.visitId===active.id)),previousPlans:clone(sameChild.filter(r=>r.kind==='plan').slice(-20)),previousRecalls:clone(sameChild.filter(r=>r.kind==='recall'&&r.visitId!==active.id).slice(-20))};
    }catch(e){cause=e;tx.abort();}
   };
   tx.oncomplete=()=>resolve(result);
   tx.onabort=tx.onerror=()=>reject(cause??tx.error??Error('Dietary record transaction aborted'));
  });
 }
 return {
  read:visit=>run(clone(visit)),
  saveRecall:(visit,recall,expectedRevision)=>run(clone(visit),'recall',validateDietRecall(recall),expectedRevision),
  savePlan:(visit,reviewedDraft,expectedRevision)=>run(clone(visit),'plan',childDietPlanSnapshot(reviewedDraft),expectedRevision),
  close:()=>db.close()
 };
}

/** Read only records for a verified current saved visit plus its same-child prior plans. */
export async function getDietHistory(assessment,options){
 const store=await openChildDietStore(options);
 try{return await store.read(assessment);}finally{store.close();}
}
