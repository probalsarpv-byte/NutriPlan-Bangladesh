// One formulation per dish, attendance-weighted energy / manual portion fractions.
// Measured mass is not measured nutrient composition. Buffer is never counted as intake.
const num=(v,min,max,label)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error('Invalid '+label);return v;};
export function productionPlan(result,{date,slot,recipeId,attendance={},capacityKg=null}={}){
 if(!result?.programmeId||!result.days?.includes(date))throw Error('Calculate programme first');
 const rows=result.dishes.filter(x=>x.date===date&&x.slot===slot&&x.recipeId===recipeId);if(!rows.length)throw Error('Select a scheduled dish');
 if(Object.keys(attendance).some(k=>!rows.some(x=>x.groupId===k)))throw Error('Unknown attendance group');
 const groups=rows.map(x=>{const count=num(Object.hasOwn(attendance,x.groupId)?attendance[x.groupId]:x.count,0,1e9,'attendance');if(!Number.isSafeInteger(count))throw Error('Attendance must be whole people');return {...x,plannedCount:x.count,count,fraction:num(x.fraction,1e-12,1e9,'recipe fraction')};});
 const original=rows.reduce((s,x)=>s+x.count*x.fraction,0),servedScale=groups.reduce((s,x)=>s+x.count*x.fraction,0);if(!(servedScale>0&&original>0))throw Error('At least one attendee required');
 const buffer=num(rows[0].buffer,0,100,'buffer');const productionScale=servedScale*(1+buffer/100),ratio=servedScale/original;const food=result.purchase.filter(x=>x.date===date&&x.slot===slot&&x.recipeId===recipeId).map(x=>({...x,edible_g:num(x.edible_g*ratio,0,1e15,'scaled edible weight'),purchase_g:x.purchase_g==null?null:num(x.purchase_g*ratio,0,1e15,'scaled purchase weight')}));if(!food.length)throw Error('Ingredient plan missing');
 const edibleKg=food.reduce((s,x)=>s+x.edible_g,0)/1000;const batchCount=capacityKg===null?null:Math.ceil(edibleKg/num(capacityKg,.001,1e9,'safe input capacity kg'));if(batchCount!==null&&batchCount>10000)throw Error('Too many batches');
 const plannedServedG=groups.every(g=>g.grams!==null)?groups.reduce((s,g)=>s+g.grams*g.count,0):null;
 return {programmeId:result.programmeId,date,slot,recipeId,recipe:rows[0].recipe,groups,buffer,servedScale,productionScale,ratio,food,edibleKg,batchCount,plannedServedG,plannedProductionG:plannedServedG===null?null:plannedServedG*(1+buffer/100),assumptions:rows[0].assumptions||[]};
}
export function servingPlan(plan,{cookedKg,reservedKg,roundG=1,confirmed=false}={}){
 const cookedG=num(cookedKg,.001,1e9,'measured cooked kg')*1000,reservedG=num(reservedKg,0,cookedKg,'reserved / not available kg')*1000;num(roundG,1,1000,'rounding grams');if(!Number.isSafeInteger(roundG))throw Error('Rounding must be whole grams');
 const availableG=cookedG-reservedG;if(!(availableG>0))throw Error('No serviceable food');
 // Do not distribute preparation buffer by default, even if all of it remains available.
 const intendedG=cookedG/(1+plan.buffer/100),allocateG=Math.min(availableG,intendedG);
 const groups=plan.groups.map(g=>{const exact=g.count?allocateG*g.fraction/plan.servedScale:0;const grams=Math.floor(exact/roundG+1e-10)*roundG;const totalG=grams*g.count;if(g.count&&grams===0)throw Error('Rounding too coarse for '+g.group);return {...g,exact,grams,totalG,estimatedEnergy:confirmed&&g.energy!==null?g.energy*(grams/cookedG)*plan.productionScale/g.fraction:null};});
 const servedG=groups.reduce((s,g)=>s+g.totalG,0);if(servedG>availableG+1e-6)throw Error('Serving exceeds available mass');
 return {groups,cookedG,reservedG,availableG,allocateG,servedG,unallocatedG:Math.max(0,availableG-servedG),confirmed,roundG};
}

export function plannedServing(plan,{roundG=1}={}){if(plan.plannedProductionG===null)return null;return {...servingPlan(plan,{cookedKg:plan.plannedProductionG/1000,reservedKg:0,roundG,confirmed:true}),planned:true};}
