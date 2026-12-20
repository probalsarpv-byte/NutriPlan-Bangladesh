import {recipeBatchPlan} from './recipe-batch-core.js';
import {validateSchedule} from './programme-requirements-core.js';
import {calculate,FIELDS,groupRequirements} from './guideline-core.js';
import {dates as isoDates} from './completion-core.js';
import {dailyTargetProgress} from './daily-targets-core.js';
import {foodState} from './smart-recipe-core.js';

const MAX_EVENTS=3000, MAX_GROUP_EVENTS=18000, EPS=1e-7;
const list=x=>Array.isArray(x)?x:[];
const validQuantity=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const token=x=>typeof x==='string'&&x.trim()&&x.length<=200;
const totals=()=>({known:0,knownCount:0,unknownCount:0});
const roundSafe=n=>{if(!Number.isFinite(n))throw Error('Programme total exceeds supported size.');return n;};

function sourceKey(row){
 // A stable FCT/custom Food ID, unit, output basis and purchase preparation
 // define one line. Human names and evidence text are not identity keys.
 return JSON.stringify([row.code,row.unit,row.basis,row.basis==='gross_purchase'?row.purchaseState:'']);
}
function addWeight(map,date,meta,quantity,sources=[],knownRow=true){
 const key=sourceKey(meta);
 let x=map.get(key);
 if(!x){x={...meta,key,sources:new Set(),byDate:new Map()};map.set(key,x);}
 let a=x.byDate.get(date);
 if(!a){a=totals();x.byDate.set(date,a);}
 for(const s of sources)if(typeof s==='string'&&s.trim())x.sources.add(s);
 if(!knownRow)return;
 if(validQuantity(quantity)){a.known=roundSafe(a.known+quantity);a.knownCount++;}
 else a.unknownCount++;
}
function lineCell(a,blocked){
 const knownSubtotal=a?.knownCount?a.known:null;
 const unknownCount=(a?.unknownCount||0)+blocked;
 return {quantity:unknownCount?null:knownSubtotal??0,knownSubtotal,unknownCount,blockedEventCount:blocked,used:!!a};
}
function aggregateRows(map,dateKeys,blockedByDate){
 return [...map.values()].map(({byDate,sources,...meta})=>{
  let known=0,knownCount=0,unknownCount=0,blockedEventCount=0;
  const dates=Object.fromEntries(dateKeys.map(date=>{
    const value=lineCell(byDate.get(date),blockedByDate.get(date)||0);
    if(value.knownSubtotal!==null){known=roundSafe(known+value.knownSubtotal);knownCount++;}
    unknownCount+=value.unknownCount;blockedEventCount+=value.blockedEventCount;
    return [date,value];
  }));
  return {...meta,quantity:unknownCount?null:knownCount?known:0,knownSubtotal:knownCount?known:null,unknownCount,blockedEventCount,sources:[...sources],dates};
 }).sort((a,b)=>a.code.localeCompare(b.code)||a.basis.localeCompare(b.basis)||String(a.purchaseState).localeCompare(String(b.purchaseState)));
}
function purchaseType(row){
 return row.unresolvedState?'prepared_unconfirmed':row.purchaseState?.startsWith('prepared')?'prepared':'as_listed';
}
function stableDefinition(recipe){
 const lines=list(recipe.ingredients).map(i=>[i?.code,i?.grams,i?.basis,i?.mode,i?.cookingMethod??null,i?.profile??null,i?.epOverride??null,i?.purchaseState??null]);
 lines.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 return JSON.stringify([lines,recipe.yieldMode,recipe.cookedWeight??null,recipe.yieldFactor??null,recipe.templateCode??null,recipe.cookingProtocol??null,recipe.yieldCalibration??null,!!recipe.assumeStableMacros,!!recipe.usePublishedTemplate]);
}
function ratioInfo(byMeal,meal,index){
 const events=byMeal.get(meal)||[];
 const modes=events.map(e=>e.options.portions?.[index]?.mode);
 const knownShare=events.reduce((s,e,i)=>s+(modes[i]==='energy'?e.options.dishShare:0),0);
 return {knownShare,ratioMissing:knownShare>EPS&&knownShare<100-EPS&&!modes.includes('manual')};
}

// Synthetic, user-selected date blocks. The fixed Population defines group
// denominators and meal shares, but selected dates may be outside its Calendar.
export function batchProgrammePlan(state,guide,config,profiles,days){
 validateSchedule(config?.schedule,config?.overrides||{});
 const population=calculate(guide,config.groups,100,{});
 const dailyReferences=population.details.map(({group})=>groupRequirements(guide,group,{dailyFallback:true}));
 if(!Array.isArray(days)||!days.length||days.length>366)throw Error('Choose 1–366 dated batch blocks.');
 const slots=config.schedule.slots.map(s=>s.id), slotSet=new Set(slots);
 const dateSet=new Set(), registered=[];
 for(const d of days){
  const date=isoDates(d?.date,1)[0];
  if(dateSet.has(date))throw Error('Duplicate batch date: '+date);
  dateSet.add(date);
  if(!Array.isArray(d.events)||d.events.length>72)throw Error(date+': Invalid event list (max 72).');
  const ids=new Set(), recipesByMeal=new Map(), signaturesByMeal=new Map(), byMeal=new Map();
  for(const e of d.events){
   if(!token(e?.id)||ids.has(e.id))throw Error(date+': Missing or duplicate event ID.');
   ids.add(e.id);
   const meal=e.options?.meal;
   if(!slotSet.has(meal))throw Error(date+': Choose a meal from fixed Population.');
   if(!recipesByMeal.has(meal)){recipesByMeal.set(meal,new Set());signaturesByMeal.set(meal,new Set());byMeal.set(meal,[]);}
   const known=recipesByMeal.get(meal), signatures=signaturesByMeal.get(meal), mealEvents=byMeal.get(meal);
   if(mealEvents.length>=12)throw Error(date+': Maximum 12 events per meal.');
   const recKey=token(e.recipeId)?e.recipeId:null;
   const signature=e.recipe&&list(e.recipe.ingredients).length?stableDefinition(e.recipe):null;
   if((recKey&&known.has(recKey))||(signature&&signatures.has(signature)))throw Error(date+': Duplicate recipe in the same meal.');
   if(recKey)known.add(recKey);if(signature)signatures.add(signature);
   mealEvents.push(e);
  }
  for(const es of byMeal.values())for(let g=0;g<population.details.length;g++){
    const energyShare=es.reduce((s,e)=>s+(e.options.portions?.[g]?.mode==='energy'&&validQuantity(e.options.dishShare)?e.options.dishShare:0),0);
    if(energyShare>100+EPS)throw Error(date+': Automatic recipe shares in a meal cannot exceed 100% for a group.');
  }
  registered.push({date,events:d.events,byMeal});
 }
 const countEvents=registered.reduce((n,d)=>n+d.events.length,0);
 if(!countEvents)throw Error('Add at least one batch event.');
 if(countEvents>MAX_EVENTS||countEvents*population.details.length>MAX_GROUP_EVENTS)throw Error('Batch plan too large; calculate shorter date blocks or use fewer groups.');
 registered.sort((a,b)=>a.date.localeCompare(b.date));
 const activeFoods=new Map(list(state?.foods).map(f=>[f.code,f]));
 const shoppingMap=new Map(), cookingMap=new Map(), blockedByDate=new Map(), outDays=[], warnings=new Set(), cache=new WeakMap();
 for(const d of registered){
  const {date,byMeal}=d, missingMeals=slots.filter(s=>!byMeal.has(s));
  const byGroup=population.details.map(()=>Object.fromEntries(Object.keys(FIELDS).map(k=>[k,totals()])));
  const events=[], shopping=new Map(), cooking=new Map();
  for(const e of d.events){
   const meal=e.options.meal, recipeName=e.recipe?.name||e.recipeName||e.recipeId||'Unavailable recipe';
   const base={id:e.id,recipeId:e.recipeId??null,recipeName,meal};
   try{
    let report;
    if(e.recipe&&typeof e.recipe==='object'){
     let byOptions=cache.get(e.recipe);
     if(!byOptions){byOptions=new Map();cache.set(e.recipe,byOptions);}
     const k=JSON.stringify(e.options);
     if(!byOptions.has(k))byOptions.set(k,recipeBatchPlan(state,guide,config,e.recipe,profiles,e.options));
     report=byOptions.get(k);
    }else report=recipeBatchPlan(state,guide,config,e.recipe,profiles,e.options);
    for(const r of report.plan.procurement){
     const purchaseState=purchaseType(r);
     const meta={code:r.code,name:r.name,unit:'g',basis:'gross_purchase',kind:purchaseState==='as_listed'?'as_listed':'prepared',purchaseState};
     const evidence=[r.source,...list(r.epSources)];
     addWeight(shopping,date,meta,r.dailyPurchase,evidence);
     addWeight(shoppingMap,date,meta,r.dailyPurchase,evidence);
    }
    for(const r of report.kitchen){
     const meta={code:r.code,name:r.name,unit:'g',basis:'edible_kitchen',kind:r.kind,purchaseState:null};
     addWeight(cooking,date,meta,r.grams,[r.source]);
     addWeight(cookingMap,date,meta,r.grams,[r.source]);
    }
    report.plan.groupResults.forEach((g,i)=>g.checks.forEach(c=>{
     const a=byGroup[i][c.key];
     if(validQuantity(c.amount)){a.known=roundSafe(a.known+c.amount);a.knownCount++;}
     else a.unknownCount++;
    }));
    for(const w of report.plan.warnings)warnings.add(w);
    events.push({...base,report,error:null,errorCode:null});
   }catch(err){
    events.push({...base,report:null,error:err?.message||String(err),errorCode:err?.code??null});
    // Keep visible ingredients from a blocked saved recipe even when it is the
    // only event. Their quantities are withheld through the blocked-day flag.
    for(const i of list(e.recipe?.ingredients)){
     if(!token(i?.code))continue;
     const f=activeFoods.get(i.code), name=f?.english_name||f?.name_en||f?.english||i.sourceName||i.code;
     const kind=f?foodState(f):'unspecified';
     const buy={code:i.code,name,unit:'g',basis:'gross_purchase',kind:kind==='prepared'?'prepared':'as_listed',purchaseState:kind==='prepared'?(i.purchaseState==='prepared'?'prepared':'prepared_unconfirmed'):'as_listed'};
     const prep={...buy,basis:'edible_kitchen',kind,purchaseState:null};
     addWeight(shopping,date,buy,null,[],false);addWeight(shoppingMap,date,buy,null,[],false);
     addWeight(cooking,date,prep,null,[],false);addWeight(cookingMap,date,prep,null,[],false);
    }
   }
  }
  const blockedEvents=events.filter(e=>e.error), blocked=blockedEvents.length;
  blockedByDate.set(date,blocked);
  const perGroupPartial=population.details.map((_,i)=>slots.filter(meal=>byMeal.has(meal)&&ratioInfo(byMeal,meal,i).ratioMissing));
  const partialMeals=slots.filter(meal=>perGroupPartial.some(xs=>xs.includes(meal)));
  const nutrition=population.details.flatMap(({group},groupIndex)=>{
   const values=dailyReferences[groupIndex];
   const groupScope=missingMeals.length||blocked||perGroupPartial[groupIndex].length?'incomplete_planned_meals':config.schedule.coverageMode==='full'&&slots.length>=3?'full_day_plan':'planned_meals_only';
   return Object.entries(FIELDS).map(([key,[label,unit]])=>{
    const a=byGroup[groupIndex][key], knownSubtotal=a.knownCount?a.known:null, unknownCount=a.unknownCount+blocked;
    const amount=unknownCount?null:knownSubtotal, dailyReference=values[key]?.range??null;
    return {date,groupIndex,group:group.label,count:group.count,key,label,unit,amount,knownSubtotal,unknownCount,
      scope:groupScope,dailyReference,reference:values[key]?.reference??null,dailyProgress:dailyTargetProgress(amount,dailyReference),pages:values[key]?.pages||[],notes:values[key]?.notes||[]};
   });
  });
  outDays.push({date,events,blockedEvents,hasBlockedEvents:!!blocked,missingMeals,partialMeals,complete:!blocked&&!missingMeals.length&&!partialMeals.length,
   shopping:aggregateRows(shopping,[date],blockedByDate),cooking:aggregateRows(cooking,[date],blockedByDate),nutrition});
 }
 const dateKeys=outDays.map(d=>d.date);
 if((shoppingMap.size+cookingMap.size)*dateKeys.length>750000)throw Error('The ingredient date matrix is too large; use fewer dates or ingredients.');
 const blockedEvents=outDays.flatMap(d=>d.blockedEvents.map(e=>({date:d.date,...e})));
 return {days:outDays,shopping:aggregateRows(shoppingMap,dateKeys,blockedByDate),cooking:aggregateRows(cookingMap,dateKeys,blockedByDate),
   blockedEvents,hasBlockedEvents:!!blockedEvents.length,complete:outDays.every(d=>d.complete),
   warnings:['Quantities cover only the selected batch rows; they are not Calendar inventory movements.','Gross purchase and edible kitchen quantities are separate. Preparation buffer is excluded from per-person nutrients.','Daily references describe a plan, not measured intake or safety limits.',...warnings]};
}

