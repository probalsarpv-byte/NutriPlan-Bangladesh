import {validateGroup} from './guideline-core.js';
import {calendarFromPopulation} from './programme-requirements-core.js';
import {calculateProgramme,validateProgramme,dayRange,feedingDates,MEALS} from './unified-menu-core.js';
export const CATEGORIES={any:'Any meal',...MEALS};
export function categoryOf(recipe){return Object.hasOwn(CATEGORIES,recipe?.mealCategory)?recipe.mealCategory:'any';}
export function recipeChoices(library,slot,filter=true){return library.filter(x=>!filter||categoryOf(x.recipe)==='any'||categoryOf(x.recipe)===slot);}
export function splitEnergy(dishes){if(!dishes.length||dishes.some(d=>d.mode!=='energy'))throw Error('Automatic split needs energy-mode dishes');const share=100/dishes.length;return dishes.map((d,i)=>({...d,share:i===dishes.length-1?100-share*i:share}));}
// Preserve a current menu on compatible edits. Manual portions are keyed by stable group IDs.
export function syncPopulationPlan(current,cfg,idFactory){const out=calendarFromPopulation(current,cfg,idFactory);if(!out.changed)return out;const next=out.plan;const norm=s=>s.trim().toLowerCase();const old=new Map(current.groups.map(g=>[norm(g.profile.label),g]));const sameGroups=old.size===current.groups.length&&next.groups.length===current.groups.length&&next.groups.every(g=>old.has(norm(g.profile.label)))&&new Set(next.groups.map(g=>norm(g.profile.label))).size===next.groups.length;
 const cohortSignature=group=>{const g=validateGroup(group);return JSON.stringify([g.minAge,g.maxAge,g.sex,g.stage,g.menarche,g.iron,g.zinc,g.menopause??'unknown',g.energyMode??(g.energy==null?'auto':'custom'),g.energy??null,g.energySource??'',!!g.energyAverageAccepted,g.overlapPregnancy??null,g.overlapLactation??null,g.energyReferenceApproved??null,g.energyReferenceApprovalKey??null,g.energyStrata?.map(({age,sex,activity,weight,pal})=>[age,sex,activity,weight,pal])??null]);};
 const sameProfiles=sameGroups&&next.groups.every(g=>cohortSignature(g.profile)===cohortSignature(old.get(norm(g.profile.label)).profile));
 if(sameGroups)next.groups=next.groups.map(g=>({...g,id:old.get(norm(g.profile.label)).id}));
 const validDates=new Set(feedingDates(next.start,next.end,next.weekdays));const dateSlots=current.entries.every(e=>validDates.has(e.date)&&next.slots.some(s=>s.id===e.slot));const manual=current.entries.some(e=>e.dishes.some(d=>d.mode==='manual'));
 if(current.entries.length&&(!dateSlots||manual&&!sameProfiles))return {...out,conflict:true};
 next.entries=structuredClone(current.entries);return {plan:next,changed:true,conflict:false};}
export function selectedMealPlan(state,guide,profiles,p,date,slot){if(!feedingDates(p.start,p.end,p.weekdays).includes(date)||!p.slots.some(s=>s.id===slot))throw Error('Choose a date and meal within the programme');const entries=p.entries.filter(e=>e.date===date&&e.slot===slot);if(!entries.length)throw Error('No recipe scheduled for this meal');const q={...p,start:date,end:date,entries};validateProgramme(guide,q);return calculateProgramme(state,guide,profiles,q);}

export function quickAddRecipe(guide,p,{date,slot,recipe,idFactory,acceptResplit=false}){
 const q=structuredClone(p);if(!q.groups.length)throw Error('Calculate Population Planner first');if(!feedingDates(q.start,q.end,q.weekdays).includes(date)||!q.slots.some(s=>s.id===slot))throw Error('Not a feeding date or meal');
 let e=q.entries.find(x=>x.date===date&&x.slot===slot);if(e?.dishes.some(d=>d.mode!=='energy'))throw Error('Manual portions: use the detailed meal editor');
 if(e?.dishes.length&&e.dishes.some(d=>Math.abs(d.share-100/e.dishes.length)>1e-7)&&!acceptResplit)throw Error('Confirm replacement of custom energy shares in detailed editor');
 let r=q.recipes.find(x=>JSON.stringify(x.recipe)===JSON.stringify(recipe));if(!r){r={id:idFactory(),recipe:structuredClone(recipe)};q.recipes.push(r);}if(!e){e={date,slot,dishes:[]};q.entries.push(e);}e.dishes=splitEnergy([...e.dishes,{recipeId:r.id,mode:'energy',share:100,buffer:0}]);validateProgramme(guide,q,{draft:true});return q;
}

// Reverse handoff for explicit archive restore: one active population/schedule.
export function populationFromProgramme(p){
 const schedule={name:p.name,start:p.start,days:dayRange(p.start,p.end).length,coverageMode:p.coverageMode,distribution:p.distribution,referenceAccepted:!!p.referenceAccepted,slots:structuredClone(p.slots),weekdays:[...(p.weekdays||[0,1,2,3,4,5,6])].sort()};
 return {groups:p.groups.map(g=>structuredClone(g.profile)),coverage:Math.min(100,p.slots.reduce((s,x)=>s+x.share,0)),overrides:structuredClone(p.componentCoverage||{}),meal:p.name,schedule};
}
// Commit a complete set of shares atomically; no transient >100 or <100 draft.
export function setMealShares(guide,p,date,slot,shares){
 const q=structuredClone(p),e=q.entries.find(e=>e.date===date&&e.slot===slot);
 if(!e||e.dishes.some(d=>d.mode!=='energy')||!Array.isArray(shares)||shares.length!==e.dishes.length||shares.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<.001||v>100)||Math.abs(shares.reduce((s,v)=>s+v,0)-100)>1e-7)throw Error('Enter positive dish shares totaling 100%');
 e.dishes.forEach((d,i)=>d.share=shares[i]);validateProgramme(guide,q,{draft:true});return q;
}
