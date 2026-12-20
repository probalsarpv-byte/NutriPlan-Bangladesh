import assert from 'node:assert/strict';
import {batchMealServing} from './batch-serving-core.js';
const d1='2026-12-21', d2='2026-12-22';
const near=(x,y)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-9*Math.max(1,Math.abs(y)),x+' != '+y);
const groups=(mass,modes=['energy','energy'],energy=[100,200])=>[['Group A',2,.25],['Group B',1,.5]].map(([label,count,fraction],i)=>({
 group:{label,count},mode:modes[i],fraction,grams:mass==null?null:mass*fraction,
 checks:[{key:'energy_kcal',amount:energy[i],target:i?[200,200]:[100,100]},{key:'iron_mg',amount:null}]
}));
const report=(mass=1000,buffer=10,rows=groups(mass))=>({
 yieldKind:mass==null?'unresolved':'fct_template',yieldSource:mass==null?'Unknown yield':'Synthetic source reference',
 plan:{groupResults:rows,count:3,served:mass,production:mass==null?null:mass*(1+buffer/100),buffer,servedScale:1,dailyScale:1+buffer/100}
});
const event=(id,recipeName,meal,report,error=null)=>({id,recipeId:id,recipeName,meal,report,error});
const programme={days:[{date:d1,missingMeals:[],partialMeals:[],events:[
 event('rice','Rice','lunch',report()),event('lentil','Lentil','lunch',report(null)),event('veg','Vegetables','lunch',null,'Recipe unresolved'),event('dinner','Dinner rice','dinner',report())]},
 {date:d2,missingMeals:[],partialMeals:['lunch'],events:[event('rice','Second day rice','lunch',report(600,0))]}]};
const prior=JSON.stringify(programme);
const calc=(actualByEvent={},previewShortage=[],date=d1,meal='lunch')=>batchMealServing(programme,{date,meal,actualByEvent,previewShortage});
let out=calc(), [rice,lentil,veg]=out.dishes;
assert.deepEqual(out.dishes.map(x=>x.id),['rice','lentil','veg']);
assert.equal(rice.status,'planned');near(rice.plannedServed_g,1000);near(rice.plannedProduction_g,1100);near(rice.plannedBuffer_g,100);
assert.equal(rice.served_g,null);assert.deepEqual(rice.rows.map(x=>x.grams),[250,500]);
assert.equal(lentil.status,'awaiting_measurement');assert.deepEqual(lentil.rows.map(x=>x.grams),[null,null]);
assert.deepEqual(lentil.rows.map(x=>x.energy),[100,200]);
assert.equal(veg.status,'blocked');assert.equal(veg.error,'Recipe unresolved');
assert.equal(calc({},[],d2).scope,'partial_planned_meal');near(calc({},[],d2).dishes[0].plannedServed_g,600);
assert.equal(calc({},[],d1,'dinner').dishes.length,1);
assert.equal(calc({},[],d1,'breakfast').dishes.length,0);

[rice,lentil]=calc({rice:1050,lentil:11000}).dishes;
assert.equal(rice.status,'measured');near(rice.served_g,1000);near(rice.reserve_g,50);near(rice.remaining_g,0);
assert.equal(rice.shortage_g,0,'not a shortage simply because the full planned buffer is absent');
assert.deepEqual(rice.rows.map(x=>x.grams),[250,500]);
assert.equal(lentil.status,'measured_energy');near(lentil.actual_g,11000);near(lentil.served_g,10000);near(lentil.reserve_g,1000);
near(lentil.rows[0].grams,2500);near(lentil.rows[1].grams,5000);
near(lentil.rows.reduce((n,r)=>n+r.totalGrams,0)+lentil.reserve_g,lentil.actual_g);
assert.deepEqual(lentil.rows.map(x=>x.energy),[100,200],'measured mass does not change nutrient estimates');
assert.equal(lentil.shortage_g,null,'no mass comparison when the expected yield was unknown');
rice=calc({rice:1230}).dishes[0];near(rice.reserve_g,100);near(rice.remaining_g,130);
rice=calc({rice:800}).dishes[0];assert.equal(rice.status,'shortage');assert.equal(rice.requiresDecision,true);
near(rice.shortage_g,200);assert.equal(rice.served_g,null);assert.deepEqual(rice.rows.map(x=>x.grams),[250,500]);
rice=calc({rice:800},['lentil']).dishes[0];assert.equal(rice.status,'shortage','another dish cannot opt in for this dish');
rice=calc({rice:800},['rice']).dishes[0];assert.equal(rice.status,'shortage_preview');
near(rice.served_g,800);assert.deepEqual(rice.rows.map(x=>[x.grams,x.energy]),[[200,80],[400,160]]);
rice=calc({rice:0},['rice']).dishes[0];assert.equal(rice.status,'shortage_preview');near(rice.served_g,0);
assert.deepEqual(rice.rows.map(x=>x.grams),[0,0]);
assert.equal(calc({lentil:0}).dishes[1].status,'awaiting_measurement');
for(const x of [-1,Infinity,NaN,1e13,'200']){
 const item=calc({rice:x}).dishes[0];assert.equal(item.status,'invalid_measurement');assert.equal(item.actual_g,null);
}
const malformedProgramme=reportFor=>({days:[{date:d1,events:[event('dish','Unknown dish','lunch',reportFor)]}]});
const one=(r,actual=1000)=>batchMealServing(malformedProgramme(r),{date:d1,meal:'lunch',actualByEvent:{dish:actual}}).dishes[0];
assert.equal(one(report(null,10,groups(null,['manual','energy']))).status,'blocked','unknown yield cannot derive manual grams');
assert.equal(one(report(null,10,groups(null,['energy','energy'],[null,200]))).status,'blocked','measurement cannot fill missing energy');
const noFixed=groups(null);noFixed[0].checks[0].target=[80,120];assert.equal(one(report(null,10,noFixed)).status,'blocked');
const noMass=report(null);noMass.plan.dailyScale=1.01;assert.equal(one(noMass).status,'blocked');
const countMismatch=report(null);countMismatch.plan.count=4;assert.equal(one(countMismatch).status,'blocked');
const knownUnknownEnergy=one(report(1000,10,groups(1000,['manual','energy'],[null,200])),1200);
assert.equal(knownUnknownEnergy.status,'measured');assert.equal(knownUnknownEnergy.rows[0].energy,null);
assert.throws(()=>batchMealServing({days:[{date:d1,events:[programme.days[0].events[0],programme.days[0].events[0]]}]},{date:d1,meal:'lunch'}),/duplicate serving dish/);
assert.throws(()=>calc({},[],'absent'),/calculated batch date/);
assert.equal(JSON.stringify(programme),prior,'reports, selected groups, and other dishes are not mutated');
console.log('PASS Batch serving handoff: same date+meal all dishes, measured vs estimated, protected reserve, explicit shortage preview, energy-only grams, blocked source/population, no mutation.');

