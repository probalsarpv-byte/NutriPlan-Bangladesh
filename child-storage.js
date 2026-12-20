/**
 * NutriPlan Child Nutrition, additive local registry, not encrypted.
 * Independent database: no reads/writes to Meal Planner, FCT, stock or legacy stores.
 * A single revision-checked read/write transaction covers each change and history.
 */
import {IYCF_QUESTIONS} from './child-iycf-core.js';
import {MATERNAL_LINK_KEY,removeMaternalChild} from './child-maternal-link.js';

export const CHILD_STORE_VERSION=1;
export const CHILD_DATABASE='nutriplan-child-registry';
export const CHILD_BACKUP_FORMAT='nutriplan-child-registry-backup';
const COMPONENT='registry', KEY='current', LIMIT=10000, BYTES=8_000_000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const arrays=['children','assessments','assessmentRevisions','referrals','referralRevisions'];
const binary=['yes','no','unknown'];
const clinicalContext=['recentDiarrhoea','recentIllness','feedingDifficulty','dangerSigns','recentWeightLoss','failureToGain','visibleWasting','foodAccessConstraints','maternalNutritionContext','prematurityHistory','safeDrinkingWater','handwashing','sanitation','foodHygiene','healthServicesAccess','medicalComplication'];
const assessKeys=['id','childId','assessmentDate','dateOfBirth','documentedAgeDays','documentedAgeSource','sex','weightKg','heightCm','position','muacMm','oedema','breastFeeding','complementaryFeeding','birthWeightKg','context','recall','revision'];
const childKeys=['id','sex','dateOfBirth'];
const referralKeys=['id','childId','assessmentId','referralDate','followUpDate','urgency','reasons','destination','facilityCode','status','completionDate','reassessmentId','professionalReview','revision'];
export const CHILD_REFERRAL_DESTINATIONS=['not-confirmed','community-clinic','upazila-health-complex','district-hospital','specialist-facility','other-health-facility'];
export const CHILD_REFERRAL_STATUSES=['pending','scheduled','attended','unable-to-attend','declined'];
export const CHILD_REFERRAL_REVIEWS=['not-reviewed','professional-review-recorded','reassessment-advised','follow-up-advised'];
// Only controlled categories are persisted. A printable referral destination can be
// entered separately without retaining free text in the health registry or its backup.
export const CHILD_REFERRAL_REASONS=Object.freeze([
 'bilateral-pitting-oedema','observed-danger-signs','observed-acute-medical-complication','infant-recent-weight-loss',
 'infant-low-weight-indicator','infant-muac-below-110-mm','infant-observed-failure-to-gain','infant-feeding-difficulty-observed',
 'severe-low-weight-for-length-height','muac-below-115-mm','moderate-low-weight-for-length-height','muac-115-to-below-125-mm',
 'low-length-height-for-age','low-weight-for-age','low-bmi-for-age-separate-older-child-reference','invalid-measurement',
 'age-or-reference-unavailable','reference-sex-required','oedema-status-required','measurement-position-required',
 'remeasure-recumbent-height-under-nine-months','standing-height-required','measurement-outside-reference',
 'required-indicator-unavailable-or-needs-recheck','muac-not-recorded','manual-health-worker-review'
]);
const recallQuestions = new Map(IYCF_QUESTIONS.map(q=>[q.key,q.kind]));
const isPlain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
function fields(o,allowed){if(!isPlain(o)||Object.keys(o).some(k=>!allowed.includes(k)))throw Error('Unexpected child registry fields');return o;}
function present(v){return v!==undefined&&v!==null&&v!=='';}
function one(v,options,label,fallback=null){if(!present(v))return fallback;if(!options.includes(v))throw Error('Invalid '+label);return v;}
function id(v){if(typeof v!=='string'||!uuid.test(v))throw Error('Invalid local identifier');return v;}
function number(v,min,max,label,integer=false){if(!present(v))return null;if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw Error('Invalid '+label);return v;}
function date(v,label,required=false){if(!present(v)){if(required)throw Error('Missing '+label);return null;}if(typeof v!=='string'||!/^\d{4}-\d\d-\d\d$/.test(v)||v<'1900-01-01'||v>'2199-12-31')throw Error('Invalid '+label);let d=new Date(v+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)throw Error('Invalid '+label);return v;}
function latestById(records,v,label){const k=id(v);const r=records instanceof Map?records.get(k):records.find(x=>x.id===k);if(!r)throw Error('Unknown '+label);return r;}
function requiredEnum(v,allowed,label){const r=one(v,allowed,label);if(r===null)throw Error('Missing '+label);return r;}
function reviseNo(n,newRev=1){return number(n,1,Number.MAX_SAFE_INTEGER,'record revision',true)??newRev;}
function unique(xs,label){if(new Set(xs).size!==xs.length)throw Error('Duplicate '+label);}
export function emptyChildRegistry(){return {version:CHILD_STORE_VERSION,revision:0,children:[],assessments:[],assessmentRevisions:[],referrals:[],referralRevisions:[]};}
export function validateChildRecord(input){
 const o=fields(input,childKeys);
 return {id:id(o.id),sex:requiredEnum(o.sex,['m','f'],'growth reference sex'),dateOfBirth:date(o.dateOfBirth,'date of birth')};
}
export function validateChildRecall(input){
 if(input===null||input===undefined)return null;
 const r=fields(input,['kind','responses']);
 if(r.kind!=='observed_previous_day_night')throw Error('Only an observed previous-day/night recall may be stored');
 const raw=fields(r.responses,[...recallQuestions.keys()]);
 const responses={};
 for(const [key,v] of Object.entries(raw)){
  if(v===null)continue;
  const allowed=recallQuestions.get(key)==='count'?[0,1,2,3,4,5,6,7,9]:[1,2,9];
  if(!allowed.includes(v))throw Error('Invalid IYCF recall response');
  responses[key]=v;
 }
 return {kind:r.kind,responses};
}
export function validateChildAssessment(input,child) {
 const o=fields(input,assessKeys);
 if(id(o.childId)!==child.id)throw Error('Assessment child does not match');
 const sex=one(o.sex,['m','f'],'growth reference sex',child.sex);
 if(sex!==child.sex)throw Error('Growth reference sex differs from child record');
 const dateOfBirth=date(o.dateOfBirth,'date of birth')??child.dateOfBirth;
 if(child.dateOfBirth&&dateOfBirth!==child.dateOfBirth)throw Error('Date of birth differs from child record');
 const assessmentDate=date(o.assessmentDate,'assessment date',true);
 if(dateOfBirth&&dateOfBirth>assessmentDate)throw Error('Birth is after assessment');
 const documentedAgeDays=number(o.documentedAgeDays,0,7305,'documented age in days',true);
 if(dateOfBirth&&documentedAgeDays!==null)throw Error('Use birth date or documented age, not both');
 const documentedAgeSource=one(o.documentedAgeSource,['documented','estimated'],'age source',documentedAgeDays===null?null:'documented');
 if(documentedAgeDays===null&&documentedAgeSource!==null)throw Error('Age source requires an age');
 const heightCm=number(o.heightCm,0.1,300,'length or height');
 const position=one(o.position,['length','height'],'measurement position');
 if(heightCm===null&&position)throw Error('Measurement position requires length or height');
 const x=fields(o.context??{},clinicalContext);
 const context=Object.fromEntries(clinicalContext.filter(k=>Object.hasOwn(x,k)).map(k=>[k,one(x[k],binary,k,'unknown')]));
 return {id:id(o.id),childId:child.id,assessmentDate,dateOfBirth,documentedAgeDays,documentedAgeSource,sex,
   weightKg:number(o.weightKg,0.01,500,'weight'),heightCm,position,muacMm:number(o.muacMm,0.1,1000,'MUAC'),
   oedema:one(o.oedema,binary,'bilateral pitting oedema','unknown'),breastFeeding:one(o.breastFeeding,binary,'breastfeeding','unknown'),
   complementaryFeeding:one(o.complementaryFeeding,binary,'complementary feeding','unknown'),
   birthWeightKg:number(o.birthWeightKg,0.01,50,'birth weight'),context,recall:validateChildRecall(o.recall),revision:reviseNo(o.revision)};
}
export function validateChildReferral(input,assessments){
 const o=fields(input,referralKeys);
 const childId=id(o.childId), assessment=latestById(assessments,o.assessmentId,'assessment');
 if(childId!==assessment.childId)throw Error('Referral assessment belongs to another child');
 const referralDate=date(o.referralDate,'referral date',true);
 if(referralDate<assessment.assessmentDate)throw Error('Referral predates assessment');
 const followUpDate=date(o.followUpDate,'follow-up date');
 if(followUpDate&&followUpDate<referralDate)throw Error('Follow-up predates referral');
 const completionDate=date(o.completionDate,'attendance date');
 if(completionDate&&completionDate<referralDate)throw Error('Attendance predates referral');
 const status=one(o.status,CHILD_REFERRAL_STATUSES,'referral status','pending');
 if((status==='attended')!==(completionDate!==null))throw Error('Recorded attendance requires a confirmation date');
 const reassessmentId=present(o.reassessmentId)?id(o.reassessmentId):null;
 if(reassessmentId){const r=latestById(assessments,reassessmentId,'reassessment');if(r.childId!==childId||r.id===assessment.id||r.assessmentDate<referralDate)throw Error('Invalid reassessment linkage');}
 const destination=one(o.destination,CHILD_REFERRAL_DESTINATIONS,'destination','not-confirmed');
 if(status==='attended'&&destination==='not-confirmed')throw Error('Confirm destination before recording attendance');
 const facilityCode=present(o.facilityCode)?o.facilityCode:null;
 if(facilityCode!==null&&(typeof facilityCode!=='string'||!/^\d{2,8}$/.test(facilityCode)||destination==='not-confirmed'))throw Error('Use an official numeric facility code or leave blank');
 const reasons=o.reasons;
 if(!Array.isArray(reasons)||reasons.length<1||reasons.length>16||reasons.some(x=>!CHILD_REFERRAL_REASONS.includes(x)))throw Error('Enter controlled referral reason codes');
 unique(reasons,'referral reason');
 return {id:id(o.id),childId,assessmentId:assessment.id,referralDate,followUpDate,
  urgency:requiredEnum(o.urgency,['urgent','professional-assessment','routine-review'],'referral urgency'),reasons:[...reasons],
  destination,facilityCode,status,completionDate,reassessmentId,
  professionalReview:one(o.professionalReview,CHILD_REFERRAL_REVIEWS,'professional review','not-reviewed'),
  revision:reviseNo(o.revision)};
}
function checkHistory(current,history,label){
 const versions=new Map();
 for(const r of history){if(!versions.has(r.id))versions.set(r.id,[]);versions.get(r.id).push(r.revision);}
 for(const r of current){
  const v=(versions.get(r.id)||[]).sort((a,b)=>a-b);
  if(v.length!==r.revision-1||v.some((rev,i)=>rev!==i+1))throw Error('Incomplete '+label+' revisions');
  versions.delete(r.id);
 }
 if(versions.size)throw Error('Orphan '+label+' revision');
}
export function validateChildRegistry(input){
 const o=fields(input,['version','revision',...arrays]);
 if(o.version!==CHILD_STORE_VERSION)throw Error('Unsupported child registry version');
 const revision=number(o.revision,0,Number.MAX_SAFE_INTEGER,'registry revision',true);
 if(revision===null)throw Error('Missing registry revision');
 for(const k of arrays)if(!Array.isArray(o[k])||o[k].length>LIMIT)throw Error('Invalid or oversized '+k);
 const children=o.children.map(validateChildRecord),m=new Map(children.map(x=>[x.id,x]));
 unique(children.map(r=>r.id),'child');
 const toA=x=>{const child=m.get(x?.childId);if(!child)throw Error('Assessment has no child');return validateChildAssessment(x,child);};
 const assessments=o.assessments.map(toA),assessmentRevisions=o.assessmentRevisions.map(toA);
 unique(assessments.map(r=>r.id),'assessment');
 checkHistory(assessments,assessmentRevisions,'assessment');
 const aById=new Map(assessments.map(a=>[a.id,a]));
 const referrals=o.referrals.map(x=>validateChildReferral(x,aById));
 const referralRevisions=o.referralRevisions.map(x=>validateChildReferral(x,aById));
 const rById=new Map(referrals.map(a=>[a.id,a]));
 unique(referrals.map(r=>r.id),'referral');
 unique([...children,...assessments,...referrals].map(r=>r.id),'local identifier');
 checkHistory(referrals,referralRevisions,'referral');
 for(const r of assessmentRevisions){const a=aById.get(r.id);if(!a||a.childId!==r.childId||a.assessmentDate!==r.assessmentDate)throw Error('Assessment revision changes encounter identity');}
 for(const r of referralRevisions){const a=rById.get(r.id);if(!a||a.childId!==r.childId||a.assessmentId!==r.assessmentId||a.referralDate!==r.referralDate)throw Error('Referral revision changes record identity');}
 return {version:CHILD_STORE_VERSION,revision,children,assessments,assessmentRevisions,referrals,referralRevisions};
}
export function encodeChildBackup(snapshot,{consent=false}={}){
 if(consent!==true)throw Error('Explicit consent required to export child health information');
 const json=JSON.stringify({format:CHILD_BACKUP_FORMAT,snapshot:validateChildRegistry(snapshot)});
 if(new TextEncoder().encode(json).length>BYTES)throw Error('Child backup too large');
 return json;
}
export function decodeChildBackup(text){
 if(typeof text!=='string'||text.length>BYTES||new TextEncoder().encode(text).length>BYTES)throw Error('Invalid or oversized child backup');
 const parsed=fields(JSON.parse(text),['format','snapshot']);
 if(parsed.format!==CHILD_BACKUP_FORMAT)throw Error('This is not a child registry backup');
 return validateChildRegistry(parsed.snapshot);
}
function mergeChildRegistry(a,b){
 const out={...a};
 for(const k of arrays)out[k]=[...a[k],...b[k]];
 return validateChildRegistry(out);
}
function localToday(){const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;}
export async function openChildStore({indexedDB=globalThis.indexedDB,name=CHILD_DATABASE,idFactory=()=>globalThis.crypto.randomUUID(),today=localToday}={}){
 if(!indexedDB?.open)throw Error('IndexedDB unavailable; local health record was not saved');
 const db=await new Promise((resolve,reject)=>{
  const q=indexedDB.open(name,1);let failed=false;
  q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(COMPONENT))q.result.createObjectStore(COMPONENT);};
  q.onsuccess=()=>{if(failed)q.result.close();else resolve(q.result);};
  q.onerror=()=>reject(q.error??Error('Cannot open the child registry'));
  q.onblocked=()=>{failed=true;reject(Error('Child registry is open in another tab; reload before continuing'));};
 });
 db.onversionchange=()=>db.close();
 const previews=new WeakMap();
 function run(update,expectedRevision,{removeMaternalId}={}){
  return new Promise((resolve,reject)=>{
   let result,error,tx;
   try {tx=db.transaction(COMPONENT,update?'readwrite':'readonly');}catch(e){reject(e);return;}
   const store=tx.objectStore(COMPONENT), q=store.get(KEY);
   q.onsuccess=()=>{
    try {
     const s=validateChildRegistry(q.result??emptyChildRegistry());
     if(!update){result=s;return;}
     if(expectedRevision!==s.revision)throw Error('Registry changed in another tab. Read current records before saving.');
     const createdId=update(s);
     s.revision++;
     const next=validateChildRegistry(s);
     if(new TextEncoder().encode(JSON.stringify({format:CHILD_BACKUP_FORMAT,snapshot:next})).length>BYTES)throw Error('Registry too large; export a backup and reduce the local records');
     store.put(next,KEY);
     if(removeMaternalId){
      const m=store.get(MATERNAL_LINK_KEY);
      m.onsuccess=()=>{
       if(m.result===undefined)return;
       try{const links=removeMaternalChild(m.result,removeMaternalId);if(links.revision!==m.result.revision)store.put(links,MATERNAL_LINK_KEY);}
       catch(e){error=e;tx.abort();}
      };
     }
     result={...next,...(createdId?{createdId}:{})};
    }catch(e){error=e;tx.abort();}
   };
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(error??tx.error??Error('Child registry transaction aborted'));
   tx.onerror=()=>reject(error??tx.error??Error('Child registry transaction failed'));
  });
 }
 const read=()=>run();
 function checkDates(r){
  const t=date(today(),'current date',true);
  for(const k of ['dateOfBirth','assessmentDate','referralDate','completionDate'])if(r[k]&&r[k]>t)throw Error('Future '+k+' is not allowed');
  return r;
 }
 return {
  read,close:()=>db.close(),
  register:(input,expectedRevision)=>run(s=>{
   fields(input,['sex','dateOfBirth']);const r=checkDates(validateChildRecord({...input,id:idFactory()}));s.children.push(r);return r.id;
  },expectedRevision),
  recordAssessment:(input,expectedRevision)=>run(s=>{
   fields(input,assessKeys.filter(k=>!['id','revision'].includes(k)));
   const child=latestById(s.children,input.childId,'child');
   const r=checkDates(validateChildAssessment({...input,id:idFactory()},child));s.assessments.push(r);return r.id;
  },expectedRevision),
  reviseAssessment:(assessmentId,changes,expectedRevision)=>run(s=>{
   fields(changes,assessKeys.filter(k=>!['id','childId','assessmentDate','revision'].includes(k)));
   const a=latestById(s.assessments,assessmentId,'assessment'),child=latestById(s.children,a.childId,'child');
   const r=checkDates(validateChildAssessment({...a,...changes,revision:a.revision+1},child));
   s.assessmentRevisions.push(a);s.assessments[s.assessments.indexOf(a)]=r;return r.id;
  },expectedRevision),
  recordReferral:(input,expectedRevision)=>run(s=>{
   fields(input,referralKeys.filter(k=>!['id','revision','status','completionDate','reassessmentId','professionalReview'].includes(k)));
   const r=checkDates(validateChildReferral({...input,id:idFactory()},s.assessments));s.referrals.push(r);return r.id;
  },expectedRevision),
  updateReferral:(referralId,changes,expectedRevision)=>run(s=>{
   fields(changes,referralKeys.filter(k=>!['id','childId','assessmentId','referralDate','revision'].includes(k)));
   const a=latestById(s.referrals,referralId,'referral');
   const r=checkDates(validateChildReferral({...a,...changes,revision:a.revision+1},s.assessments));
   s.referralRevisions.push(a);s.referrals[s.referrals.indexOf(a)]=r;return r.id;
  },expectedRevision),
  deleteChild:(childId,expectedRevision,{confirm=false}={})=>run(s=>{
   if(confirm!==true)throw Error('Confirm that all records for this child will be deleted');
   latestById(s.children,childId,'child');
   s.children=s.children.filter(r=>r.id!==childId);
   for(const k of arrays.slice(1))s[k]=s[k].filter(r=>r.childId!==childId);
  },expectedRevision,{removeMaternalId:childId}),
  exportBackup:async options=>encodeChildBackup(await read(),options),
  previewImport:async text=>{
   const records=decodeChildBackup(text),s=await read();
   for(const k of arrays)for(const r of records[k])checkDates(r);
   mergeChildRegistry(s,records);
   const p=Object.freeze({baseRevision:s.revision,children:records.children.length,assessments:records.assessments.length,referrals:records.referrals.length,
                         historicalRevisions:records.assessmentRevisions.length+records.referralRevisions.length});
   previews.set(p,records);return p;
  },
  applyImport:async(preview,{consent=false}={})=>{
   if(consent!==true||!previews.has(preview))throw Error('Preview and confirm child record import');
   const records=previews.get(preview);
   const result=await run(s=>Object.assign(s,mergeChildRegistry(s,records))&&undefined,preview.baseRevision);
   previews.delete(preview);return result;
  }
 };
}
