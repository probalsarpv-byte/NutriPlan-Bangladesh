import {GENERAL_POPULATION_MIN_AGE,GENERAL_PRESCHOOL_SCOPE,GENERAL_POPULATION_SCOPE_ERROR,isHistoricalPopulation,readHistoricalPopulationArchive} from './general-population-scope.js';
const validAge=x=>Number.isInteger(x)&&x>=0;
function assessProgrammeGroup(group,minYears){
 if(group?.kind==='child-cohort'||group?.type==='child')return 'child-or-crossing';
 const age=group?.age;
 const lo=age?.min??group?.minAge,hi=age?.max??group?.maxAge;
 if(!validAge(lo)||!validAge(hi)||hi<lo||!['years','months',undefined].includes(age?.unit))return 'unknown';
 if(lo<(age?.unit==='months'?minYears*12:minYears))return 'child-or-crossing';
 if(Array.isArray(group?.energyStrata)&&group.energyStrata.some(x=>!validAge(x.age)||x.age<minYears))return 'child-or-crossing';
 return 'general';
}
export const assessGeneralProgrammeGroup=group=>assessProgrammeGroup(group,GENERAL_POPULATION_MIN_AGE);
export function isGeneralProgrammeGroups(groups){
 return Array.isArray(groups)&&groups.every(g=>assessGeneralProgrammeGroup(g?.profile??g)==='general');
}
export function requireGeneralProgrammeGroups(groups){
 if(!isGeneralProgrammeGroups(groups))throw Error(GENERAL_POPULATION_SCOPE_ERROR);
}
export function isHistoricalGeneralProgramme(programme){
 return programme?.generalScope!==GENERAL_PRESCHOOL_SCOPE&&Array.isArray(programme?.groups)&&
  programme.groups.some(g=>assessProgrammeGroup(g?.profile??g,5)==='child-or-crossing');
}
export const GENERAL_DRAFT_KEY='nutriplan-calendar-draft-general-v108';
export const ORIGINAL_DRAFT_KEY='nutriplan-calendar-draft-v083';
export const ORIGINAL_PROGRAMMES_KEY='nutriplan-programmes-v083';
export function getUnderFiveLegacyProgrammes(storage=globalThis.localStorage){
 const out=[];
 const add=(programme,kind)=>{
  if(programme?.schema!==1||typeof programme.name!=='string'||!Array.isArray(programme.groups)||
   !isHistoricalGeneralProgramme(programme))return;
  out.push({kind,programme});
 };
 try{const x=JSON.parse(storage.getItem(ORIGINAL_PROGRAMMES_KEY)??'null');if(Array.isArray(x))for(const p of x)add(p,'saved');}catch{}
 try{add(JSON.parse(storage.getItem(ORIGINAL_DRAFT_KEY)??'null'),'draft');}catch{}
 return out;
}
export function getUnderFivePopulationRecords(storage=globalThis.localStorage){
 const out=new Set();
 try{const raw=storage.getItem('nutriplan-population-v2');if(raw&&isHistoricalPopulation(JSON.parse(raw)))out.add(raw);}catch{}
 try{for(const raw of readHistoricalPopulationArchive(storage))out.add(raw);}catch{}
 return [...out];
}
