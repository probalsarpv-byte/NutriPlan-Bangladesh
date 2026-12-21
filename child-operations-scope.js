import {GENERAL_POPULATION_MIN_AGE} from './general-population-scope.js';
// A stored label, URL or ID prefix never authorises access. Historical mixed
// books are classified from every persisted and valid cohort scope.
function band(g){
 const a=g?.age;
 if(!a||!['months','years'].includes(a.unit)||!Number.isSafeInteger(a.min)||!Number.isSafeInteger(a.max)||a.min<0||a.max<a.min)return null;
 return a.unit==='years'?[a.min*12,a.max*12+11]:[a.min,a.max];
}
export function operationsWorkspaceScope(book){
 const kind=book?.institutional?.kind;
 if(kind==='child'||kind==='migrated-child')return 'child';
 if(kind===undefined){
  const declared=book?.generalScope;
  const floor=declared?.kind==='general-5plus-v1'?5:declared?.kind==='general-3plus-v2'?GENERAL_POPULATION_MIN_AGE:null;
  return floor!==null&&Number.isInteger(declared.minAgeYears)&&declared.minAgeYears>=floor&&Number.isInteger(declared.maxAgeYears)&&declared.maxAgeYears>=declared.minAgeYears&&declared.maxAgeYears<=120?'general':'quarantine';
 }
 if(kind!=='mixed')return 'quarantine';
 const reviews=book.institutional.reviews;
 if(!Array.isArray(reviews)||!reviews.length)return 'quarantine';
 let scope=null;
 for(const r of reviews){
  const cs=r?.plan?.cohorts;
  if(!Array.isArray(cs)||!cs.length)return 'quarantine';
  for(const g of cs){
   const ages=band(g);
   if(!ages||ages[1]>1451||typeof g.type!=='string'||(ages[1]<60&&g.type!=='child'))return 'quarantine';
   const current=ages[1]<60?'child':ages[0]>=60?'general':'quarantine';
   if(current==='quarantine'||scope!==null&&scope!==current)return 'quarantine';
   scope=current;
  }
 }
 return scope??'quarantine';
}
