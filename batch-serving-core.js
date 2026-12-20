// Service handoff for one already-calculated dated meal, with separate measured
// masses per dish. This module never writes attendance, recipes or inventory.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const grams=x=>finite(x)&&x>=0&&x<=1e12;
const EPS=1e-7;
const close=(a,b)=>Math.abs(a-b)<=EPS*Math.max(1,Math.abs(a),Math.abs(b));
const own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
const missing=x=>x===null||x===undefined||x==='';
const positive=x=>finite(x)&&x>0;
const validTarget=x=>Array.isArray(x)&&x.length===2&&positive(x[0])&&close(x[0],x[1]);

function safePlan(plan){
 if(!Array.isArray(plan?.groupResults)||!plan.groupResults.length||!finite(plan.buffer)||plan.buffer<0||plan.buffer>100)
   throw Error('Missing validated group or preparation buffer.');
 const rows=plan.groupResults.map(g=>{
   const count=g.group?.count,label=g.group?.label;
   if(!Number.isSafeInteger(count)||count<=0||typeof label!=='string'||!label.trim()||!positive(g.fraction))
     throw Error('Invalid saved group count or recipe fraction.');
   const energyCheck=g.checks?.find(c=>c.key==='energy_kcal'),energy=energyCheck?.amount;
   return {group:label,count,fraction:g.fraction,mode:g.mode,plannedGrams:grams(g.grams)?g.grams:null,
     energy:finite(energy)&&energy>=0?energy:null,energyTarget:energyCheck?.target??null};
 });
 const servedScale=rows.reduce((n,g)=>n+g.count*g.fraction,0), dailyScale=servedScale*(1+plan.buffer/100);
 if(!positive(servedScale)||!positive(dailyScale)||!close(plan.servedScale,servedScale)||!close(plan.dailyScale,dailyScale))
   throw Error('Recipe scale does not match the saved groups and buffer.');
 if(plan.count!==undefined&&plan.count!==rows.reduce((n,g)=>n+g.count,0))throw Error('Saved population count does not match the group rows.');
 const known=positive(plan.served)&&grams(plan.served)&&positive(plan.production)&&grams(plan.production);
 if(known){
   if(!rows.every(g=>positive(g.plannedGrams))||!close(rows.reduce((n,g)=>n+g.count*g.plannedGrams,0),plan.served)
     ||!close(plan.production,plan.served*(1+plan.buffer/100)))throw Error('Estimated batch mass does not match the saved serving plan.');
 }else if(!missing(plan.served)||!missing(plan.production)||rows.some(g=>g.plannedGrams!==null)){
   throw Error('Invalid or inconsistent estimated batch mass.');
 }
 return {rows,known,servedScale,dailyScale,buffer:plan.buffer};
}
function forDish(event,rawActual,preview){
 const report=event.report;
 const base={id:event.id,recipeId:event.recipeId??null,recipeName:event.recipeName??report?.recipeName??'',
   yieldKind:report?.yieldKind??'unresolved',yieldSource:report?.yieldSource??'',
   status:'blocked',error:event.error??null,actual_g:null,plannedServed_g:null,plannedProduction_g:null,
   plannedBuffer_g:null,bufferPct:null,served_g:null,shortage_g:null,reserve_g:null,remaining_g:null,
   requiresDecision:false,rows:[]};
 if(!report){base.error ||= 'Calculate this recipe first.';return base;}
 let parsed;try{parsed=safePlan(report.plan);}catch(e){return {...base,error:e.message};}
 const {rows,known,dailyScale,buffer}=parsed,plan=report.plan;
 const originalRows=rows.map(({group,count,plannedGrams,energy})=>({group,count,plannedGrams,
   grams:plannedGrams,totalGrams:plannedGrams===null?null:plannedGrams*count,energy,source:known?'planned_yield':'energy_plan'}));
 const targets=known?{plannedServed_g:plan.served,plannedProduction_g:plan.production,plannedBuffer_g:Math.max(0,plan.production-plan.served)}:{};
 const planned={...base,...targets,bufferPct:buffer,rows:originalRows};
 if(missing(rawActual))return {...planned,status:known?'planned':'awaiting_measurement'};
 if(!grams(rawActual))return {...planned,status:'invalid_measurement',error:'Enter measured cooked weight as finite, nonnegative grams.'};
 if(!known){
   const byEnergy=rows.every(g=>g.mode==='energy'&&positive(g.energy)&&validTarget(g.energyTarget));
   if(!byEnergy)return {...planned,actual_g:rawActual,error:'Known cooked energy and a fixed group energy target are required before deriving serving grams.'};
   if(rawActual===0)return {...planned,status:'awaiting_measurement',actual_g:0,error:'Enter a positive measured cooked batch weight to derive portions.'};
   // Measurement can normalize weight only if it is the entire actual batch
   // prepared at the already planned ingredient scale (including buffer).
   // It cannot reveal missing energy or alter recipe nutrient estimates.
   const measuredRows=rows.map(({group,count,fraction,energy})=>{
     const g=rawActual*(fraction/dailyScale);
     return {group,count,plannedGrams:null,grams:g,totalGrams:g*count,energy,source:'measured_batch_energy_model'};
   });
   if(measuredRows.some(g=>!positive(g.grams)||!grams(g.totalGrams)))return {...planned,actual_g:rawActual,error:'Measured group portions exceed supported bounds.'};
   const served=measuredRows.reduce((n,g)=>n+g.totalGrams,0);
   return {...planned,status:'measured_energy',actual_g:rawActual,served_g:served,reserve_g:Math.max(0,rawActual-served),
     remaining_g:0,rows:measuredRows};
 }
 const numericalFloor=1e-12*Math.max(1,plan.served);
 const shortage=Math.max(0,plan.served-rawActual);
 if(shortage>numericalFloor){
   if(!preview)return {...planned,status:'shortage',actual_g:rawActual,shortage_g:shortage,reserve_g:0,remaining_g:0,requiresDecision:true};
   const factor=rawActual/plan.served;
   const previewRows=originalRows.map(g=>({...g,grams:g.grams*factor,totalGrams:g.totalGrams*factor,
     energy:g.energy===null?null:g.energy*factor,source:'shortage_proportional_preview'}));
   return {...planned,status:'shortage_preview',actual_g:rawActual,served_g:rawActual,shortage_g:shortage,reserve_g:0,remaining_g:0,rows:previewRows};
 }
 const surplus=Math.max(0,rawActual-plan.served);
 const reserve=Math.min(planned.plannedBuffer_g,surplus);
 return {...planned,status:'measured',actual_g:rawActual,served_g:plan.served,shortage_g:0,reserve_g:reserve,
   remaining_g:Math.max(0,surplus-reserve)};
}

export function batchMealServing(programme,{date,meal,actualByEvent={},previewShortage=[]}={}){
 if(!Array.isArray(programme?.days)||typeof date!=='string'||typeof meal!=='string'||!meal)
   throw Error('Calculate Batch & Serving, then choose a date and meal.');
 const day=programme.days.find(x=>x.date===date);
 if(!day||!Array.isArray(day.events))throw Error('Choose a calculated batch date.');
 if(!actualByEvent||typeof actualByEvent!=='object'||Array.isArray(actualByEvent)||!Array.isArray(previewShortage))
   throw Error('Invalid per-dish measurement or preview selection.');
 const selected=new Set(previewShortage), ids=new Set();
 const dishes=day.events.filter(e=>e.meal===meal).map(e=>{
   if(typeof e.id!=='string'||!e.id||ids.has(e.id))throw Error('Invalid or duplicate serving dish ID.');
   ids.add(e.id);
   return forDish(e,own(actualByEvent,e.id)?actualByEvent[e.id]:null,selected.has(e.id));
 });
 const scope=day.missingMeals?.includes(meal)||day.partialMeals?.includes(meal)?'partial_planned_meal':'selected_dishes';
 return {date,meal,scope,dishes};
}

