// Copy into repository root and run: node --test nutriplan-v0912-yield-tests.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyzeRecipe,createYieldCalibration} from './recipe-core.js';
import {planProcurement} from './procurement-core.js';
import {recipeBatchPlan} from './recipe-batch-core.js';
import {TEMPLATES} from './recipe-reference-data.js';
import {templateDraft,templateProcessSignature,autoYield} from './smart-recipe-core.js';
const read=n=>JSON.parse(fs.readFileSync(new URL('./data/'+n,import.meta.url),'utf8'));
const state=read('fct-2013.json'), guide=read('guidelines-2025.json'), profiles=read('retention-factors.json');
const clone=structuredClone;
const approx=(actual,expected)=>assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<1e-7*Math.max(1,Math.abs(expected)),`got ${actual}, expected ${expected}`);
const energy=a=>a.rows.find(x=>x.key==='energy_kcal');
const calc=(r,s=state)=>analyzeRecipe(s,r,profiles);
const line=(code,grams,profile)=>({code,grams,basis:'edible',mode:'retention',profile,cookingMethod:'boil'});
const rice=line('01_0012',100,'RF02'), lentil=line('02_0008',50,'RF04');
const water={code:'14_0010',grams:200,basis:'edible',mode:'unadjusted',profile:'',cookingMethod:'boil'};
const base={name:'Synthetic mixed rice and lentil batch',ingredients:[rice,lentil,water],yieldMode:'auto',yieldSource:'',servings:2,portion:80,assumeStableMacros:true,
 cookingProtocol:{method:'boil',liquid:'kept',setup:'Test pot, same method; weighed edible additions and retained cooking liquid'}};
const make=(r=base,weight=250,source='Measured kitchen test batch, pot tared')=>createYieldCalibration(state,r,weight,source);
const auto=(r,cal)=>({...r,yieldMode:'auto',yieldCalibration:cal});
const mutate=(r,fn)=>{const c=clone(r);fn(c);return c;};
const profile={label:'Exact group',count:8,minAge:25,maxAge:25,sex:'M',stage:'base',iron:'10',zinc:'moderate',menarche:'unknown',energy:2000,energyMode:'custom',energySource:'Approved test target'};
const cfg={groups:[profile],coverage:40,overrides:{}};
const opt={days:2,buffer:10,portions:[{mode:'energy'}],allowUnknownWeight:true,ep:{}};
const plan=(r,o=opt,s=state)=>planProcurement(s,guide,cfg,r,profiles,o);
test('custom mixed recipe does not borrow plain Khichuri yield; names are not food identity',()=>{
  for(const name of [base.name,'Plain Khichuri','সাদা খিচুড়ি']){
    const a=calc({...base,name});
    assert.equal(a.finalWeight,null);
    assert.equal(energy(a).per100Cooked,null);
    assert.equal(energy(a).perPortion,null);
  }
});
test('calibration uses measured mass, then scales only compatible ingredient ratios and process',()=>{
  const cal=make();
  assert.deepEqual(Object.keys(cal).sort(),['cookedWeight','inputWeight','signature','source'].sort());
  assert.equal(cal.inputWeight,350);assert.equal(cal.cookedWeight,250);
  assert.equal(typeof cal.signature,'string');assert.ok(cal.signature.length);
  assert.match(cal.source,/tared/i);
  const original=calc(auto(base,cal));
  assert.equal(original.finalWeight,250);
  const scaled=mutate(base,r=>r.ingredients.forEach(i=>i.grams*=2));
  assert.equal(calc(auto(scaled,cal)).finalWeight,500);
  assert.equal(calc(auto({...base,name:'Renamed, same food and process'},cal)).finalWeight,250);
  const rejected=[
    r=>r.ingredients[1].grams+=1,
    r=>r.ingredients[1].code='02_0001',
    r=>{r.ingredients[0].mode='unadjusted';r.ingredients[0].profile='';},
    r=>{r.ingredients[0].profile='RF01';r.ingredients[0].cookingMethod='manual';},
    r=>r.cookingProtocol.liquid='discarded',
    r=>r.cookingProtocol.setup+='; different vessel',
    r=>r.cookingProtocol.method='steam',
    r=>{r.ingredients[0].basis='purchase';},
  ];
  for(const edit of rejected) assert.equal(calc(auto(mutate(base,edit),cal)).finalWeight,null,`stale: ${edit}`);
  assert.equal(calc(auto(base,{...cal,signature:cal.signature+'tampered'})).finalWeight,null);
});
test('calibration cannot mint valid yield from missing method/setup/source or invalid weights',()=>{
  for(const invalid of [0,-1,351,Infinity,NaN]) assert.throws(()=>make(base,invalid));
  assert.throws(()=>make(base,250,' '));
  assert.throws(()=>make({...base,cookingProtocol:undefined}));
  assert.throws(()=>make(mutate(base,r=>r.cookingProtocol.setup='')));
  assert.throws(()=>make(mutate(base,r=>r.cookingProtocol.liquid='unknown')));
});
test('known cooked energy permits proportional purchase, but not cooked gram portions without valid yield',()=>{
  const a=calc(base);assert.equal(a.finalWeight,null);assert.equal(energy(a).cooked.status,'complete');
  approx(energy(a).cooked.total,502.5);
  const before=JSON.stringify(base), p=plan(base), fraction=800/502.5;
  const g=p.groupResults[0];approx(g.fraction,fraction);approx(g.checks.find(x=>x.key==='energy_kcal').amount,800);
  assert.equal(g.grams,null);assert.equal(g.served_g,null);assert.equal(p.production,null);assert.equal(p.programmeProduction,null);
  approx(p.procurement.find(x=>x.code===rice.code).programmeEdible,100*fraction*8*1.1*2);
  assert.equal(g.checks.find(x=>x.key==='vitamin_b12_mcg').amount,null);
  assert.equal(g.checks.find(x=>x.key==='vitamin_b12_mcg').ratio,null);
  assert.throws(()=>plan(base,{...opt,portions:[{mode:'manual',grams:100}]}),/known.*weight|weight.*known/i);
  assert.equal(JSON.stringify(base),before,'planning must not mutate saved recipe');
});
test('measured mass is not nutrient retention; unknown cooked energy never silently uses raw energy',()=>{
  const wrong=mutate(base,r=>{r.ingredients[1].mode='unadjusted';r.ingredients[1].profile='';r.assumeStableMacros=false;});
  const cal=make(wrong), a=calc(auto(wrong,cal));
  assert.equal(a.finalWeight,250);
  assert.equal(energy(a).raw.status,'complete');
  assert.equal(energy(a).cooked.status,'partial');
  assert.equal(energy(a).contributions[1].cooked,null);
  assert.throws(()=>plan(auto(wrong,cal)),/energy scaling|cooked.*energy/i);
  const manual=plan(auto(wrong,cal),{...opt,portions:[{mode:'manual',grams:125}]});
  assert.equal(manual.groupResults[0].grams,125);
  assert.equal(manual.groupResults[0].checks.find(x=>x.key==='energy_kcal').amount,null);
  assert.equal(manual.groupResults[0].checks.find(x=>x.key==='energy_kcal').ratio,null);
});
test('original Plain Khichuri factor requires exact mapped template and approval; water and food IDs are binding',()=>{
  const t=TEMPLATES.find(x=>x.food_code==='01_0035');
  assert.equal(t.name,'Plain Khichuri');assert.equal(t.yield_factor,0.75);
  const suggested=templateDraft(t,state);
  const selections={Rice:'01_0012','Ghee or Vanaspati':'13_0005'}; // explicit fixture mappings, never inferred for user
  const items=suggested.map(i=>({...i,code:selections[i.sourceName]??i.code}));
  assert.ok(items.every(i=>i.code),'all source slots explicitly mapped or have existing reference mapping');
  const rd={name:t.name,ingredients:items,yieldMode:'auto',templateCode:t.food_code,cookingProtocol:{method:'stew',liquid:'kept',setup:'Synthetic same vessel trial'}};
  const lines=xs=>xs.map(i=>({i,f:state.foods.find(f=>f.code===i.code),edible:i.grams}));
  assert.equal(autoYield(lines(items),rd).weight,null,'unapproved is never exact');
  const incomplete={...rd,ingredients:suggested,templateApproval:templateProcessSignature(suggested,rd.cookingProtocol)};
  if(suggested.some(i=>!i.code)) assert.equal(autoYield(lines(suggested),incomplete).weight,null,'unmapped source ingredients cannot qualify');
  const approved={...rd,templateApproval:templateProcessSignature(items,rd.cookingProtocol)};
  approx(autoYield(lines(items),approved).weight,195.375);
  const published=calc({...approved,usePublishedTemplate:true});
  assert.equal(published.cookedBasis,'published_fct_dish');
  approx(energy(published).per100Cooked,163);
  approx(energy(published).cooked.total,163*195.375/100);
  assert.equal(energy(published).contributions.length,1);
  assert.equal(energy(published).contributions[0].code,'01_0035');
  assert.equal(energy(published).contributions[0].factor,null);
  assert.ok(energy(published).rawContributions.length>1);
  const discarded={...approved,cookingProtocol:{...approved.cookingProtocol,liquid:'discarded'}};
  assert.equal(calc({...discarded,usePublishedTemplate:true}).cookedBasis,'ingredient_model');
  assert.equal(calc({...discarded,usePublishedTemplate:true}).finalWeight,null);
  const season=clone(state);season.source.modified=true;
  assert.notEqual(calc({...approved,usePublishedTemplate:true},season).cookedBasis,'published_fct_dish');
  const variedWater=mutate(approved,r=>{r.ingredients.find(i=>i.sourceName==='Water').grams+=10});
  assert.equal(autoYield(lines(variedWater.ingredients),variedWater).weight,null,'water changes the original composition');
  const swapped=mutate(approved,r=>{r.ingredients.find(i=>i.sourceName==='Lentils').code='02_0001';});
  swapped.templateApproval=templateProcessSignature(swapped.ingredients,swapped.cookingProtocol);
  assert.equal(autoYield(lines(swapped.ingredients),swapped).weight,null,'reapproval does not rescue unrelated food ID');
});

test('operator Recipe Studio batch uses one energy-only cooking event when cooked grams are unknown',()=>{
  const meal={id:'lunch',share:40};
  const fixed={groups:[profile],schedule:{name:'Yield QA programme',start:'2026-12-21',days:3,coverageMode:'single',distribution:'single',referenceAccepted:false,slots:[meal]},overrides:{iron_mg:75}};
  const opts={meal:'lunch',dishShare:100,buffer:10,portions:[{mode:'energy'}],nutrientCoverage:{}};
  const run=(r,options=opts)=>recipeBatchPlan(state,guide,fixed,r,profiles,options);
  const b=run(base);
  assert.equal(b.plan.days,1);
  assert.equal(b.baseCooked,null);assert.equal(b.plan.production,null);
  assert.equal(b.plan.groupResults[0].grams,null);
  assert.equal(b.plan.groupResults[0].served_g,null);
  approx(b.kitchen.find(x=>x.code===rice.code).grams,100*(800/502.5)*8*1.1);
  approx(b.nutrients.find(x=>x.key==='energy_kcal').amount,800);
  assert.equal(b.nutrients.find(x=>x.key==='iron_mg').target,null);
  assert.equal(b.nutrients.find(x=>x.key==='iron_mg').confirmedShortfall,false);
  const manual={...opts,portions:[{mode:'manual',grams:125}]};
  assert.throws(()=>run(base,manual),/known final cooked|known.*weight|weight.*known/i);
  const measured=run(auto(base,make()),manual);
  assert.equal(measured.baseCooked,250);assert.equal(measured.plan.groupResults[0].grams,125);
  const unknownRet=mutate(base,r=>{r.ingredients[1].mode='unadjusted';r.ingredients[1].profile='';r.assumeStableMacros=false;});
  assert.throws(()=>run(unknownRet),/energy scaling|cooked.*energy/i);
});


test('declaring a cooking protocol cannot mislabel an all-as-is recipe as cooked',()=>assert.throws(()=>calc({...base,ingredients:base.ingredients.map(i=>({...i,mode:'as_is',profile:'',cookingMethod:'as_is'}))}),/all ingredients are marked as-is/));

test('saved approved Plain Khichuri supplies published energy for two meals targets without legacy checkbox',()=>{
 const t=TEMPLATES.find(t=>t.food_code==='01_0035'),ingredients=templateDraft(t,state);
 const cookingProtocol={method:'mixed',liquid:'kept',setup:'Annex 6: sauté then simmer/absorb; original water included'};
 const recipe={name:'Plain Khichuri',ingredients,cookingProtocol,yieldMode:'auto',templateCode:t.food_code,templateApproval:templateProcessSignature(ingredients,cookingProtocol),usePublishedTemplate:false};
 const p2={...profile,label:'Group 2',count:10,energy:2256.53},p1={...profile,label:'Group 1',count:10,energy:2102.46};
 const cfg={groups:[p1,p2],schedule:{name:'Fixture lunch',start:'2026-12-20',days:1,coverageMode:'single',distribution:'custom',referenceAccepted:false,slots:[{id:'lunch',share:40}],weekdays:[0,1,2,3,4,5,6]}};
 const opts={meal:'lunch',dishShare:100,portions:[{mode:'energy'},{mode:'energy'}],buffer:0};
 const a=analyzeRecipe(state,recipe,profiles);
 assert.equal(a.cookedBasis,'published_fct_dish');
 approx(a.finalWeight,195.375);
 approx(energy(a).per100Cooked,163);
 assert.equal(energy(a).contributions[0].assumed,false);
 const batch=recipeBatchPlan(state,guide,cfg,recipe,profiles,opts);
 approx(batch.plan.groupResults[0].checks[0].amount,840.984);
 approx(batch.plan.groupResults[1].checks[0].amount,902.612);
 const stale=mutate(recipe,r=>r.ingredients.at(-1).grams+=10);
 assert.throws(()=>recipeBatchPlan(state,guide,cfg,stale,profiles,opts),{code:'RECIPE_COOKED_ENERGY'});
 const unresolved={...cfg,groups:[{...p1,minAge:10,maxAge:10,energyMode:'auto',energy:null,energySource:''},p2]};
 assert.throws(()=>recipeBatchPlan(state,guide,unresolved,recipe,profiles,opts),{code:'POPULATION_MEAL_ENERGY'});
});

test('new kept-moist workflow estimates only eligible missing macros without a separate toggle',()=>{
 const recipe={...base,assumeStableMacros:false,macroPolicy:'automatic_kept'};
 const matched=calc(recipe);
 approx(energy(matched).cooked.total,502.5);
 assert(energy(matched).contributions.some(x=>x.assumed));
 for(const key of ['iron_mg','vitamin_c_mg'])assert(matched.rows.find(r=>r.key===key).contributions.every(x=>!x.assumed));
 for(const liquid of ['unknown','discarded'])assert(calc({...recipe,cookingProtocol:{...recipe.cookingProtocol,liquid}}).rows.flatMap(r=>r.contributions).every(c=>!c.assumed));
 const ambiguous=mutate(recipe,r=>{r.ingredients[1].mode='unadjusted';r.ingredients[1].profile='';r.ingredients[1].cookingMethod='mixed'});
 assert.notEqual(energy(calc(ambiguous)).cooked.status,'complete');
});
