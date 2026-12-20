// Local workflow helpers. Clinical interpretation stays in the separate WHO screening engine.
import {parseChildDate} from './child-age-core.js';

export const CARE_DRAFT_KEY_PREFIX='child-care-draft-v1:';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const dates=x=>parseChildDate(x)!==null;
const plain=o=>o&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
export function careDraftKey(id){
 if(!uuid.test(id))throw Error('Invalid local child identifier');
 return CARE_DRAFT_KEY_PREFIX+id;
}
export function validateCareDraftEnvelope(d,childId,validateRow){
 const allowed=['childId','id','savedOn','revision','stage','row'];
 if(!plain(d)||Object.keys(d).length!==allowed.length||Object.keys(d).some(k=>!allowed.includes(k))||
    d.childId!==childId||!uuid.test(childId)||!uuid.test(d.id)||!dates(d.savedOn)||
    !Number.isSafeInteger(d.revision)||d.revision<1||!Number.isInteger(d.stage)||d.stage<0||d.stage>4||d.row?.childId!==d.childId||d.row?.id!==d.id)
   throw Error('Invalid local care draft');
 return {...d,row:validateRow(d.row)};
}
export function matchesCareDraft(draft,expected){
 return draft ? expected?.id===draft.id&&expected?.revision===draft.revision : expected===null;
}
export function findChildCareProfiles(snapshot,{query='',max=60,filter=()=>true}={}){
 if(typeof query!=='string'||typeof filter!=='function'||!Number.isSafeInteger(max)||max<1||max>200)return [];
 const q=query.trim().toLowerCase();
 if(q&&!/^[0-9a-f-]{1,36}$/.test(q))return [];
 const latest=new Map(),counts=new Map();
 for(const v of snapshot?.assessments??[]) {
  counts.set(v.childId,(counts.get(v.childId)??0)+1);
  if(!latest.has(v.childId)||latest.get(v.childId)<v.assessmentDate)latest.set(v.childId,v.assessmentDate);
 }
 return (snapshot?.children??[]).filter(x=>x.id.startsWith(q)).map(x=>({
  id:x.id,sex:x.sex,dateOfBirth:x.dateOfBirth,latestVisit:latest.get(x.id)??null,visitCount:counts.get(x.id)??0
 })).filter(filter).sort((a,b)=>(b.latestVisit??'').localeCompare(a.latestVisit??'')||a.id.localeCompare(b.id)).slice(0,max);
}
export function childCareVisitHistory(snapshot,childId){
 if(!childId)return [];
 const versions=new Map();
 for(const r of snapshot?.assessmentRevisions??[]){
  if(r.childId!==childId)continue;
  if(!versions.has(r.id))versions.set(r.id,[]);
  versions.get(r.id).push({...r});
 }
 return (snapshot?.assessments??[]).filter(x=>x.childId===childId)
 .map(visit=>({visit:{...visit},revisions:[...(versions.get(visit.id)??[]),{...visit}].sort((a,b)=>b.revision-a.revision)}))
 .sort((a,b)=>b.visit.assessmentDate.localeCompare(a.visit.assessmentDate)||a.visit.id.localeCompare(b.visit.id));
}
export function buildChildCareFollowUps(snapshot,{asOf,childId=null,state='open',max=100}={}){
 if(!dates(asOf)||!['open','all','overdue','today','planned','unscheduled','reassessed'].includes(state)||!Number.isSafeInteger(max)||max<1||max>500)return [];
 const visits=new Map((snapshot?.assessments??[]).map(x=>[x.id,x]));
 const rows=[];
 for(const r of snapshot?.referrals??[]){
  if((childId&&r.childId!==childId)||r.referralDate>asOf)continue;
  const a=r.reassessmentId&&visits.get(r.reassessmentId);
  const reassessed=Boolean(a&&a.childId===r.childId&&a.id!==r.assessmentId&&a.assessmentDate>=r.referralDate&&a.assessmentDate<=asOf);
  const due=!r.followUpDate?'unscheduled':r.followUpDate<asOf?'overdue':r.followUpDate===asOf?'today':'planned';
  const status=reassessed?'reassessed':due;
  if(state==='open'?reassessed:state!=='all'&&state!==status)continue;
  rows.push({childId:r.childId,assessmentId:r.assessmentId,referralDate:r.referralDate,followUpDate:r.followUpDate??null,urgency:r.urgency,
    attendance:r.status,completionDate:r.completionDate??null,linkedReassessmentDate:reassessed?a.assessmentDate:null,status});
 }
 const order={overdue:0,today:1,planned:2,unscheduled:3,reassessed:4};
 return rows.sort((a,b)=>order[a.status]-order[b.status]||(a.followUpDate??'').localeCompare(b.followUpDate??'')||a.referralDate.localeCompare(b.referralDate)).slice(0,max);
}
export function getCareComparisonPair(rows,earlierId,laterId){
 const a=rows.find(x=>x.id===earlierId),b=rows.find(x=>x.id===laterId);
 if(!a||!b||a.id===b.id)return {status:'two-visits-required'};
 if(a.assessmentDate===b.assessmentDate||rows.some(x=>x.id!==a.id&&x.id!==b.id&&[a.assessmentDate,b.assessmentDate].includes(x.assessmentDate)))return {status:'ambiguous-dates'};
 return {status:'selected',records:[a,b]};
}

export const careProfileKey=id=>'child-care-profile-v1:'+careDraftKey(id).slice(CARE_DRAFT_KEY_PREFIX.length);
export const CARE_ALLERGENS=Object.freeze(['egg','milk','fish','shellfish','peanut','tree-nut','wheat','soy','sesame','other-review-needed']);
export const CARE_FEEDING_HISTORY=Object.freeze(['unknown','breastfeeding-history','expressed-milk-history','formula-history','mixed-history','complementary-food-history','professional-review-noted']);
export const CARE_PROFILE_STATUSES=Object.freeze(['active','inactive','transferred']);
export function validateCareProfileFields(input){
 const allowed=['displayName','birthWeightKg','gestationalWeeks','prematurity','caregiverId','feedingHistory','allergenStatus','allergens','status'];
 if(!plain(input)||Object.keys(input).some(k=>!allowed.includes(k)))throw Error('Unexpected local profile fields');
 const one=(v,ok,fallback)=>v==null||v===''?fallback:ok.includes(v)?v:undefined;
 const name=input.displayName==null||input.displayName===''?null:typeof input.displayName==='string'?input.displayName.trim().normalize('NFC'):undefined;
 // Restrict optional names to actual name characters; no addresses, handles, phone numbers or numeric IDs.
 if(name===undefined||(name!==null&&(!name||name.length>80||!/^\p{L}[\p{L}\p{M}\p{Zs}.'’\-]{0,79}$/u.test(name))))throw Error('Enter a short local name or leave blank');
 const caregiverId=input.caregiverId==null||input.caregiverId===''?null:input.caregiverId;
 if(caregiverId!==null&&(typeof caregiverId!=='string'||!uuid.test(caregiverId)))throw Error('Only an optional random local caregiver UUID is accepted');
 const number=(v,min,max)=>v==null||v===''?null:typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:undefined;
 const birthWeightKg=number(input.birthWeightKg,.01,50),gestationalWeeks=number(input.gestationalWeeks,1,50);
 const prematurity=one(input.prematurity,['yes','no','unknown'],'unknown'),feedingHistory=one(input.feedingHistory,CARE_FEEDING_HISTORY,'unknown'),allergenStatus=one(input.allergenStatus,['unknown','none-reported','concern-reported'],'unknown'),status=one(input.status,CARE_PROFILE_STATUSES,'active');
 const xs=input.allergens??[];
 if([birthWeightKg,gestationalWeeks,prematurity,feedingHistory,allergenStatus,status].includes(undefined)||
   !Array.isArray(xs)||xs.some(x=>!CARE_ALLERGENS.includes(x))||new Set(xs).size!==xs.length||
   (allergenStatus==='concern-reported')!==Boolean(xs.length))throw Error('Check the structured profile values');
 return {displayName:name,birthWeightKg,gestationalWeeks,prematurity,caregiverId,feedingHistory,allergenStatus,allergens:CARE_ALLERGENS.filter(k=>xs.includes(k)),status};
}
export function validateCareProfileEnvelope(o,childId){
 const keys=['version','childId','registeredOn','profileStartedOn','revision','history','profile'];
 if(!plain(o)||Object.keys(o).length!==keys.length||Object.keys(o).some(k=>!keys.includes(k))||o.version!==1||o.childId!==childId||
  !uuid.test(childId)||!(o.registeredOn===null||dates(o.registeredOn))||!dates(o.profileStartedOn)||
  !Number.isSafeInteger(o.revision)||o.revision<1||!Array.isArray(o.history)||o.history.length!==o.revision-1||o.history.length>100)throw Error('Invalid care profile');
 let last=o.profileStartedOn;
 const history=o.history.map((row,i)=>{
  if(!plain(row)||Object.keys(row).some(k=>!['revision','changedOn','profile'].includes(k))||
     !dates(row.changedOn)||row.changedOn<last||row.revision!==i+1)throw Error('Invalid care profile revision history');
  last=row.changedOn;return {revision:row.revision,changedOn:row.changedOn,profile:validateCareProfileFields(row.profile)};
 });
 return {version:1,childId,registeredOn:o.registeredOn,profileStartedOn:o.profileStartedOn,revision:o.revision,history,profile:validateCareProfileFields(o.profile)};
}
export function appendCareProfile(existing,childId,input,now,expected,{registered=false}={}){
 const next=validateCareProfileFields(input);
 if((existing?.revision??0)!==expected)throw Error('Local profile changed in another tab');
 if(!dates(now))throw Error('Invalid profile change date');
 if(existing&&JSON.stringify(existing.profile)===JSON.stringify(next))return existing;
 const o=existing??{version:1,childId,registeredOn:registered?now:null,profileStartedOn:now,revision:0,history:[],profile:next};
 const history=o.revision?[...o.history,{revision:o.revision,changedOn:now,profile:o.profile}]:[];
 return validateCareProfileEnvelope({...o,revision:o.revision+1,profile:next,history},childId);
}
export function childCareDuplicateWarnings(profiles,{name,sex,dateOfBirth}={},ignoreId=null){
 const normalize=v=>typeof v==='string'?v.normalize('NFC').trim().toLocaleLowerCase().replace(/\s+/g,' '):'';
 const target=normalize(name);
 // Name can be misspelled; same DOB + reference sex remains a possible match.
 // If DOB is unknown, only an exact nonempty local name and sex can warn.
 if(!sex||(!dateOfBirth&&!target))return [];
 return profiles.filter(p=>p.id!==ignoreId&&p.sex===sex&&
  (dateOfBirth?p.dateOfBirth===dateOfBirth:normalize(p.displayName)===target)).map(p=>p.id);
}

export const careAnalysesKey=id=>'child-care-analyses-v1:'+careDraftKey(id).slice(CARE_DRAFT_KEY_PREFIX.length);
// This epoch denotes the pinned original Anthro / AnthroPlus tables and app method.
// Bump this when runtime scoring behavior or source pins change.
export const CARE_GROWTH_METHOD='np-anthro-1:anthro-1.1.0:anthroplus-1.1.0';
const scoreKeys=['haz','waz','wflz','baz'];
const whos=['who-2006','who-2007'];
export function captureCareGrowth(anthro){
 if(!whos.includes(anthro?.referenceId))return null;
 return {
  method:CARE_GROWTH_METHOD,reference:anthro.referenceId,
  scores:Object.fromEntries(scoreKeys.map(k=>{
   const v=anthro.scores?.[k];
   return [k,v?.quality==='valid'&&Number.isFinite(v.z)?{indicator:v.indicator,z:v.z}:null];
  }))
 };
}
export function validateCareGrowth(value){
 if(value===null||value===undefined)return null;
 const fields=['method','reference','scores'];
 if(!plain(value)||Object.keys(value).length!==fields.length||Object.keys(value).some(k=>!fields.includes(k))||
    typeof value.method!=='string'||!/^np-anthro-[0-9]{1,3}:anthro-[0-9]+\.[0-9]+\.[0-9]+:anthroplus-[0-9]+\.[0-9]+\.[0-9]+$/.test(value.method)||
    !whos.includes(value.reference)||!plain(value.scores)||Object.keys(value.scores).length!==scoreKeys.length)throw Error('Invalid growth provenance snapshot');
 const scores=Object.fromEntries(scoreKeys.map(k=>{
  if(!Object.hasOwn(value.scores,k))throw Error('Missing growth snapshot fields');
  const m=value.scores[k];
  if(m===null)return [k,null];
  if(!plain(m)||Object.keys(m).length!==2||!Number.isFinite(m.z)||Math.abs(m.z)>6||
     !(k==='wflz'?['wlz','whz'].includes(m.indicator):m.indicator===k))throw Error('Invalid growth snapshot measurement');
  return [k,{indicator:m.indicator,z:m.z}];
 }));
 return {method:value.method,reference:value.reference,scores};
}
export function validateCareAnalyses(data,visits){
 if(data===undefined)return [];
 if(!Array.isArray(data)||data.length>10000)throw Error('Invalid care analysis history');
 const indexed=new Map(visits.map(x=>[x.id+'|'+x.revision,x]));
 const IDs=new Set();
 return data.map(x=>{
  if(!plain(x)||Object.keys(x).length!==5||Object.keys(x).some(k=>!['visitId','visitRevision','savedOn','mode','analysis'].includes(k))||
     !uuid.test(x.visitId)||!Number.isSafeInteger(x.visitRevision)||!dates(x.savedOn)||
     !['original','recalculation'].includes(x.mode)||!indexed.has(x.visitId+'|'+x.visitRevision))
   throw Error('Invalid care analysis revision linkage');
  const analysis=validateCareGrowth(x.analysis);
  const key=x.visitId+'|'+x.visitRevision+'|'+x.mode+(x.mode==='recalculation'?'|'+JSON.stringify(analysis):'');
  if(!analysis||IDs.has(key))throw Error('Duplicate or missing care growth snapshot');
  IDs.add(key);return {...x,analysis};
 });
}
