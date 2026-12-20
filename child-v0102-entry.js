import {mountChildGuidelineLibrary} from './child-guideline-library-ui.js';
import {mountLegacyChildArchiveMigration,transferReviewedInstitutionalOperations} from './child-unified-operations-ui.js';
import {readReviewedMixedProgramme,readReviewedMixedProgrammePlan} from './mixed-programme-core.js';
import {mountObservedPopulationReports} from './child-nutrition-ui.js';
import {mountMixedProgramme} from './mixed-programme-ui.js';
const locale=()=>document.documentElement.lang==='bn'?'bn':'en';
const place=(id,parent)=>{let e=document.getElementById(id);if(!e){e=document.createElement('div');e.id=id;e.setAttribute('data-no-translate','');parent.append(e);}return e;};
const target=id=>document.getElementById(id);
let mixedReady=false, archiveLang='', monitoringReady=false;
function mount(view,{force=false}={}){
 if(view==='mealPlanner'){
  const parent=target('mealPlanner');if(!parent)return;
  if(!mixedReady){
   mountMixedProgramme(place('mixedPopulationWorkspace',parent),{lang:locale(),onReviewedTransfer:(reviewed,{plan,source,verifyCurrent})=>
    transferReviewedInstitutionalOperations({kind:'mixed',plan,reviewed,source,
     readReviewed:readReviewedMixedProgramme,readReviewedPlan:readReviewedMixedProgrammePlan},
     {confirmed:true,verifyCurrent,open:true})});
   mixedReady=true;
  }
  mountChildGuidelineLibrary(place('mixedChildRecipeSources',parent),{lang:locale()});
  if(!monitoringReady){mountObservedPopulationReports(place('observedPopulationReports',parent));monitoringReady=true;}
 }
 if(view==='recipe'){
  const parent=target('recipe');if(parent)mountChildGuidelineLibrary(place('canonicalChildRecipeSources',parent),{lang:locale()});
 }
 if(view==='calendarOperations'){
  const parent=target('calendarOperations');if(parent&&(force||locale()!==archiveLang)){
   archiveLang=locale();const panel=place('legacyChildArchiveMigration',parent);void mountLegacyChildArchiveMigration(panel,{lang:locale()});
  }
 }
}
document.addEventListener('nutriplan:view-changed',e=>mount(e.detail,{force:e.detail==='calendarOperations'}));
document.addEventListener('nutriplan:language-changed',()=>{const open=document.querySelector('.view:not([hidden])');if(open)mount(open.id);});
const open=document.querySelector('.view:not([hidden])');if(open)mount(open.id);
