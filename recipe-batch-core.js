import {planProcurement} from './procurement-core.js';
import {validateSchedule} from './programme-requirements-core.js';
import {analyzeRecipe} from './recipe-core.js';
import {groupRequirements} from './guideline-core.js';
import {dailyTargetProgress} from './daily-targets-core.js';

export const MEAL_NUTRIENT_KEYS=['protein_g','iron_mg','calcium_mg','zinc_mg','fibre_g'];
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
function fraction(n,lo,hi,label){
 if(typeof n!=='number'||!Number.isFinite(n)||n<lo||n>hi)throw Error(label);
 return n;
}
// One cooking event, based on an explicitly saved population and the same
// per-person math as existing Calendar/Procurement. Whole-programme nutrient
// allocations are not reused as if they were single-meal goals.
export function recipeBatchPlan(state,guide,config,recipe,profiles,options){
 if(!config?.groups?.length)throw Error('আগে Population-এ Calculate বা Save করুন। / Save Population first.');
 validateSchedule(config.schedule,config.overrides||{});
 const meal=config.schedule.slots.find(s=>s.id===options.meal);
 if(!meal)throw Error('Population-এর কোনো বেলা বাছুন। / Select a planned meal.');
 const dishShare=fraction(options.dishShare,0.001,100,'দিনের ওই বেলার কত শতাংশ এই পদে থাকবে (০–১০০% এর মধ্যে, শূন্য নয়)।');
 const covered=meal.share*dishShare/100;
 const sourceOverrides=options.nutrientCoverage||{};
 for(const [key,x] of Object.entries(sourceOverrides)){
  if(!MEAL_NUTRIENT_KEYS.includes(key))throw Error('Unsupported meal nutrient allocation.');
  fraction(x,.001,100,'Nutrient allocation must be greater than 0 and at most 100%.');
 }
 const a=analyzeRecipe(state,recipe,profiles);
 if(!(a.finalWeight>0)&&options.portions?.some(p=>p.mode==='manual'))throw Error('গ্রাম ধরে পরিবেশনের জন্য রান্না-শেষের নির্ভরযোগ্য ওজন দিন। / Manual grams need a known final cooked batch weight.');
 const plan=planProcurement(state,guide,{groups:config.groups,coverage:covered,overrides:sourceOverrides},recipe,profiles,{days:1,buffer:options.buffer,portions:options.portions,ep:{},allowUnknownWeight:true});
 const kitchen=a.lines.map((row,i)=>({code:row.code,name:row.name,grams:row.edible*plan.dailyScale,kind:row.foodState,source:row.epSource,enteredBasis:recipe.ingredients[i]?.basis}));
 const nutrients=plan.groupResults.flatMap(({group,checks})=>{const daily=groupRequirements(guide,group,{dailyFallback:true});return checks.map(c=>{
  const hasGoal=c.key==='energy_kcal'||own(sourceOverrides,c.key);
  const confirmedShortfall=hasGoal&&c.amount!==null&&!!c.target&&c.status.startsWith('below target');
  const dailyReference=daily[c.key]?.range??null;
  return {group:group.label,count:group.count,...c,target:hasGoal?c.target:null,status:!hasGoal?'not allocated to this dish':c.status,confirmedShortfall,
   dailyReference,reference:daily[c.key]?.reference??null,dailyProgress:dailyTargetProgress(c.amount,dailyReference)};
 });});
 return {meal,covered,dishShare,recipeName:recipe.name,baseCooked:a.finalWeight,yieldKind:a.yieldInfo?.kind??(a.finalWeight?'measured':'unresolved'),yieldSource:a.yieldInfo?.source??recipe.yieldSource??'',plan,kitchen,nutrients};
}

// An explicitly selected short-yield preview. Never updates attendance,
// recipe, published requirements or historic servings.
export function batchServingAtActual(report,actualGrams,previewProportional=false){
 const actual=fraction(actualGrams,0,1e12,'Enter a valid actual cooked weight.');
 const planned=report.plan.served;
 if(!(Number.isFinite(planned)&&planned>0))throw Error('Run a valid batch first.');
 const shortage=Math.max(0,planned-actual);
 const factor=shortage>0&&previewProportional?actual/planned:1;
 const rows=report.plan.groupResults.map(g=>({
  group:g.group.label,count:g.group.count,plannedGrams:g.grams,grams:g.grams*factor,totalGrams:g.served_g*factor,
  energy:g.checks.find(x=>x.key==='energy_kcal')?.amount==null?null:g.checks.find(x=>x.key==='energy_kcal').amount*factor
 }));
 return {actual,planned,shortage,remaining:Math.max(0,actual-planned),factor,rows,requiresDecision:shortage>0&&!previewProportional};
}
