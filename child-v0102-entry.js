import {transferReviewedInstitutionalOperations} from './child-unified-operations-ui.js';
import {readReviewedMixedProgramme,readReviewedMixedProgrammePlan} from './mixed-programme-core.js';
import {mountMixedProgramme} from './mixed-programme-ui.js';
const locale=()=>document.documentElement.lang==='bn'?'bn':'en';
const policy={cohortPolicy:'adult-only'};
let mountedLanguage=null;
function mountAdultProgramme(){
 const target=document.getElementById('mealPlanner');
 if(!target||target.hidden||mountedLanguage===locale())return;
 let host=document.getElementById('mixedPopulationWorkspace');
 if(!host){host=document.createElement('div');host.id='mixedPopulationWorkspace';host.setAttribute('data-no-translate','');target.append(host);}
 mountMixedProgramme(host,{lang:locale(),...policy,onReviewedTransfer:(reviewed,{plan,source,verifyCurrent})=>
  transferReviewedInstitutionalOperations({kind:'mixed',plan,reviewed,source,
   readReviewed:value=>readReviewedMixedProgramme(value,policy),readReviewedPlan:value=>readReviewedMixedProgrammePlan(value,policy)},
   {confirmed:true,verifyCurrent,open:true})});
 mountedLanguage=locale();
}
document.addEventListener('nutriplan:view-changed',e=>{if(e.detail==='mealPlanner')mountAdultProgramme();});
document.addEventListener('nutriplan:language-changed',mountAdultProgramme);
mountAdultProgramme();
