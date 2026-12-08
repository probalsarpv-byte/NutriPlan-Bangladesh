import {calendarFromPopulation} from './programme-requirements-core.js';
import {calculateProgramme,validateProgramme,dayRange,MEALS} from './unified-menu-core.js';
export const CATEGORIES={any:'Any meal',...MEALS};
export function categoryOf(recipe){return Object.hasOwn(CATEGORIES,recipe?.mealCategory)?recipe.mealCategory:'any';}
export function recipeChoices(library,slot,filter=true){return library.filter(x=>!filter||categoryOf(x.recipe)==='any'||categoryOf(x.recipe)===slot);}
export function splitEnergy(dishes){if(!dishes.length||dishes.some(d=>d.mode!=='energy'))throw Error('Automatic split needs energy-mode dishes');const share=100/dishes.length;return dishes.map((d,i)=>({...d,share:i===dishes.length-1?100-share*i:share}));}
// Preserve a current menu on compatible edits. Manual portions are keyed by stable group IDs.
export function syncPopulationPlan(current,cfg,idFactory){const out=calendarFromPopulation(current,cfg,idFactory);if(!out.changed)return out;const next=out.plan;const norm=s=>s.trim().toLowerCase();const old=new Map(current.groups.map(g=>[norm(g.profile.label),g.id]));const sameGroups=old.size===current.groups.length&&next.groups.length===current.groups.length&&next.groups.every(g=>old.has(norm(g.profile.label)))&&new Set(next.groups.map(g=>norm(g.profile.label))).size===next.groups.length;
 if(sameGroups)next.groups=next.groups.map(g=>({...g,id:old.get(norm(g.profile.label))}));
 const dateSlots=current.entries.every(e=>e.date>=next.start&&e.date<=next.end&&next.slots.some(s=>s.id===e.slot));const manual=current.entries.some(e=>e.dishes.some(d=>d.mode==='manual'));
 if(current.entries.length&&(!dateSlots||manual&&!sameGroups))return {...out,conflict:true};
 next.entries=structuredClone(current.entries);return {plan:next,changed:true,conflict:false};}
export function selectedMealPlan(state,guide,profiles,p,date,slot){if(!dayRange(p.start,p.end).includes(date)||!p.slots.some(s=>s.id===slot))throw Error('Choose a date and meal within the programme');const entries=p.entries.filter(e=>e.date===date&&e.slot===slot);if(!entries.length)throw Error('No recipe scheduled for this meal');const q={...p,start:date,end:date,entries};validateProgramme(guide,q);return calculateProgramme(state,guide,profiles,q);}
