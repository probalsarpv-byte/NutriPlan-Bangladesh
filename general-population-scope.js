// General Meal Planner authoring rule. Domain/scientific and historical readers
// intentionally retain their original age domains.
export const GENERAL_POPULATION_MIN_AGE=5;
export const GENERAL_POPULATION_SCOPE_ERROR='Meal Planner allows ages 5 years and up. Use Child Nutrition for any child below age 5. / মিল প্ল্যানার ৫ বছর বা তার বেশি বয়সের জন্য। ৫ বছরের কম বয়সে শিশু পুষ্টি ব্যবহার করুন।';
const under=value=>Number.isFinite(Number(value))&&String(value??'').trim()!==''&&Number(value)<GENERAL_POPULATION_MIN_AGE;
export function hasUnderFiveGeneralGroups(groups){
 return Array.isArray(groups)&&groups.some(g=>under(g?.minAge)||under(g?.maxAge)||
  Array.isArray(g?.energyStrata)&&g.energyStrata.some(r=>under(r?.age)));
}
export function assertGeneralPopulationScope(groups){
 if(hasUnderFiveGeneralGroups(groups))throw Error(GENERAL_POPULATION_SCOPE_ERROR);
 return groups;
}
export function generalPopulationAgeChoices(referenceCategories){
 // An entry-range selector is not a published age band or dietary reference.
 // Requirements/practices continue to call the per-age existing source engine.
 return [['5-6',5,6],...referenceCategories.filter(([,min,max])=>min>=GENERAL_POPULATION_MIN_AGE&&max>=min)];
}
const SIZE=4_000_000;
export const POPULATION_ARCHIVE_KEY='nutriplan-population-historical-under-five-v1';
export function readHistoricalPopulationArchive(storage){
 const raw=storage.getItem(POPULATION_ARCHIVE_KEY);
 if(!raw)return [];
 if(raw.length>SIZE)throw Error('Historical population archive too large.');
 const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length>20||new Set(a).size!==a.length||a.some(v=>typeof v!=='string'||!hasUnderFiveGeneralGroups(JSON.parse(v)?.groups)))
  throw Error('Historical population archive could not be verified; it was not changed.');
 return a;
}
export function preserveHistoricalPopulation(storage,raw){
 if(typeof raw!=='string'||raw.length>SIZE||!hasUnderFiveGeneralGroups(JSON.parse(raw)?.groups))
  throw Error('No verified under-five population to archive.');
 const list=readHistoricalPopulationArchive(storage);
 if(list.includes(raw))return list;
 if(list.length>=20)throw Error('Historical archive is full. No records were changed.');
 const next=[...list,raw],serialized=JSON.stringify(next);
 if(serialized.length>SIZE)throw Error('Historical archive is full. No records were changed.');
 storage.setItem(POPULATION_ARCHIVE_KEY,serialized);
 if(storage.getItem(POPULATION_ARCHIVE_KEY)!==serialized)throw Error('The historical record could not be preserved; nothing was replaced.');
 return next;
}
