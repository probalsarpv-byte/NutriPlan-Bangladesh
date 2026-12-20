import {GENERAL_POPULATION_SCOPE_ERROR,hasUnderFiveGeneralGroups,readHistoricalPopulationArchive} from './general-population-scope.js';
const validAge=x=>Number.isInteger(x)&&x>=0;
export function assessGeneralProgrammeGroup(group){
 if(group?.kind==='child-cohort'||group?.type==='child')return 'child-or-crossing';
 const age=group?.age;
 const lo=age?.min??group?.minAge,hi=age?.max??group?.maxAge;
 if(!validAge(lo)||!validAge(hi)||hi<lo||!['years','months',undefined].includes(age?.unit))return 'unknown';
 if(lo<(age?.unit==='months'?60:5))return 'child-or-crossing';
 if(Array.isArray(group?.energyStrata)&&group.energyStrata.some(x=>!validAge(x.age)||x.age<5))return 'child-or-crossing';
 return 'general';
}
export function isGeneralProgrammeGroups(groups){
 return Array.isArray(groups)&&groups.every(g=>assessGeneralProgrammeGroup(g?.profile??g)==='general');
}
export function requireGeneralProgrammeGroups(groups){
 if(!isGeneralProgrammeGroups(groups))throw Error(GENERAL_POPULATION_SCOPE_ERROR);
}
export const GENERAL_DRAFT_KEY='nutriplan-calendar-draft-general-v108';
export const ORIGINAL_DRAFT_KEY='nutriplan-calendar-draft-v083';
export const ORIGINAL_PROGRAMMES_KEY='nutriplan-programmes-v083';
export function getUnderFiveLegacyProgrammes(storage=globalThis.localStorage){
 const out=[];
 const add=(programme,kind)=>{
  if(programme?.schema!==1||typeof programme.name!=='string'||!Array.isArray(programme.groups)||
   !programme.groups.some(g=>assessGeneralProgrammeGroup(g?.profile??g)==='child-or-crossing'))return;
  out.push({kind,programme});
 };
 try{const x=JSON.parse(storage.getItem(ORIGINAL_PROGRAMMES_KEY)??'null');if(Array.isArray(x))for(const p of x)add(p,'saved');}catch{}
 try{add(JSON.parse(storage.getItem(ORIGINAL_DRAFT_KEY)??'null'),'draft');}catch{}
 return out;
}
export function getUnderFivePopulationRecords(storage=globalThis.localStorage){
 const out=new Set();
 try{const raw=storage.getItem('nutriplan-population-v2');if(raw&&hasUnderFiveGeneralGroups(JSON.parse(raw)?.groups))out.add(raw);}catch{}
 try{for(const raw of readHistoricalPopulationArchive(storage))out.add(raw);}catch{}
 return [...out];
}
