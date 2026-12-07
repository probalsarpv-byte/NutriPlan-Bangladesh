import assert from 'node:assert/strict';
import fs from 'node:fs';
import {optimizeCommonRecipe,referenceScreen} from './optimization-core.js';
const read=n=>JSON.parse(fs.readFileSync(new URL('./data/'+n,import.meta.url),'utf8'));
const state=read('fct-2013.json'),guide=read('guidelines-2025.json'),profiles=read('retention-factors.json');
const group=(label,count,age,energy)=>({label,count,minAge:age,maxAge:age,sex:'M',stage:'base',iron:'10',zinc:'moderate',menarche:'unknown',energy,energySource:'Test fixture'});
const config={groups:[group('Children',10,7,1600),group('Adults',5,25,2400)],coverage:25,overrides:{}};
const line=(code,grams)=>({code,grams,basis:'edible',mode:'as_is',profile:''});
const recipe={name:'Fixture',ingredients:[line('01_0012',100),line('02_0008',50)],yieldMode:'measured',yieldSource:'Synthetic measured mass / water handling fixture',cookedWeight:300,servings:null,portion:null};
const opt={targets:['energy_kcal','protein_g'],energyTolerance:0,rangePolicy:'lower',portionBounds:[{min:100,max:400},{min:100,max:500}],days:2,buffer:10,adjust:false};
const run=(r=recipe,o=opt,c=config,s=state)=>optimizeCommonRecipe(s,guide,c,r,profiles,o);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7*Math.max(1,b),`${a} != ${b}`);
let r=run();assert.equal(r.status,'meets_selected_targets');assert.equal(r.changed,false);assert.equal(r.recipe.ingredients.length,2);assert.equal(r.procurement.nutrients.length,94);near(r.best.groups[0].grams,400/502.5*300);near(r.best.groups[1].grams,600/502.5*300);near(r.best.groups[1].grams/r.best.groups[0].grams,1.5);near(r.procurement.served,10*r.best.groups[0].grams+5*r.best.groups[1].grams);near(r.procurement.production,r.procurement.served*1.1);near(r.procurement.procurement[0].programmePurchase,r.procurement.programmeProduction/3);for(const g of r.best.groups)assert.ok(g.checks.every(c=>c.met));
// A group cannot borrow another group's nutrient supply, even if combined supply is sufficient.
r=run(recipe,{...opt,portionBounds:[{min:50,max:100},{min:100,max:500}]});assert.equal(r.status,'no_feasible_candidate_found');assert.equal(r.best.groups[0].checks[0].met,false);assert.ok(r.best.groups[1].checks.every(c=>c.met));
// Conservative range endpoint makes a fixed recipe insufficient for the adult group. Adjust a single shared recipe.
const lean={...recipe,ingredients:[line('01_0012',140),line('02_0008',10)]};
const conservative={...opt,rangePolicy:'upper'};
let b=run(lean,conservative);assert.equal(b.status,'no_feasible_candidate_found');
r=run(lean,{...conservative,adjust:true,ingredientBounds:[{unlocked:true,min:50,max:140},{unlocked:true,min:10,max:100}],yieldFactor:2,yieldSource:'Approved fixture estimate'});assert.equal(r.status,'meets_selected_targets');assert.ok(r.changed);assert.ok(r.best.worst<b.best.worst);near(r.ingredients.reduce((s,i)=>s+i.after,0),150);assert.ok(r.ingredients[0].after>=50&&r.ingredients[1].after<=100);assert.equal(r.recipe.yieldMode,'factor');for(const g of r.best.groups)assert.ok(g.checks.every(c=>c.met));near(r.best.groups[1].grams/r.best.groups[0].grams,1.5);assert.equal(r.procurement.nutrients.length,94);
// Locked recipe stays unchanged.
r=run(lean,{...conservative,adjust:true,ingredientBounds:[{unlocked:false},{unlocked:false}],yieldFactor:2,yieldSource:'Approved fixture'});assert.equal(r.changed,false);assert.equal(r.status,'no_feasible_candidate_found');
// Missing targets and composition block, not zero.
r=run(recipe,{...opt,targets:['energy_kcal','vitamin_b12_mcg']});assert.equal(r.status,'blocked');assert.ok(r.blockers.some(x=>x.includes('Vitamin B12')));
r=run(recipe,{...opt,portionBounds:[{min:100,max:400}]},{...config,groups:[group('No energy',1,7,null)]});assert.equal(r.status,'blocked');assert.ok(r.blockers.some(x=>x.includes('energy')||x.includes('Energy')));
assert.throws(()=>run(recipe,{...opt,portionBounds:[{min:500,max:100},{min:100,max:500}]}));assert.throws(()=>run(lean,{...conservative,adjust:true,yieldFactor:2,yieldSource:''}),/source/);assert.throws(()=>run(recipe,{...opt,targets:['energy_kcal','sodium_mg']}));
const copy=structuredClone(state);delete copy.foods.find(f=>f.code==='02_0008').protein_g;r=run(recipe,opt,config,copy);assert.equal(r.status,'blocked');assert.ok(r.blockers.some(x=>x.includes('Protein')));
console.log('PASS: shared recipe, distinct group portions, mass conservation, procurement and buffer, per-group feasibility, bounded ingredient adjustment, locked weights, source validation, missing data, incompatible target rejection.');
const screen=referenceScreen(state,guide,run());assert.equal(screen.length,2);assert.equal(screen[0].entries.find(x=>x.label==='Free sugars').amount,null);near(screen[0].categories.reduce((s,x)=>s+x.grams,0),400/502.5*150);console.log('PASS: food group allocation and free sugar definition safety.');
