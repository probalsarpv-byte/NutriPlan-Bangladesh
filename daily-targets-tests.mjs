import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dailyTargetProgress} from './daily-targets-core.js';
import {recipeBatchPlan} from './recipe-batch-core.js';
import {TEMPLATES} from './recipe-reference-data.js';
import {templateDraft,templateProcessSignature} from './smart-recipe-core.js';
import {groupRequirements} from './guideline-core.js';
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
test('Daily comparison is descriptive, conservatively handles ranges, zero and missing',()=>{
 assert.deepEqual(dailyTargetProgress(18,[50,50]),{percent:[36,36],remaining:[32,32],remainingPercent:[64,64],above:0,status:'below'});
 const ranged=dailyTargetProgress(24,[60,80]);
 assert.deepEqual(ranged.percent,[30,40]);assert.deepEqual(ranged.remaining,[36,56]);assert.deepEqual(ranged.remainingPercent,[60,70]);
 assert.deepEqual(dailyTargetProgress(70,[60,80]).remaining,[0,10]);
 assert.equal(dailyTargetProgress(90,[60,80]).above,10);
 assert.equal(dailyTargetProgress(0,[60,80]).percent[0],0);
 for(const [a,b] of [[null,[50,50]],[NaN,[50,50]],[10,[0,80]],[10,[80,30]],[10,null],[-1,[5,5]]]){
   const r=dailyTargetProgress(a,b);assert.equal(r.percent,null);assert.equal(r.remainingPercent,null);assert.equal(r.above,null);
 }
});
test('A 40%-allocated meal is sized by energy without calling it a 40% quota for every nutrient',()=>{
 const read=n=>JSON.parse(fs.readFileSync(new URL('./data/'+n,import.meta.url),'utf8'));
 const state=read('fct-2013.json'),guide=read('guidelines-2025.json'),profiles=read('retention-factors.json');
 const t=TEMPLATES.find(t=>t.food_code==='01_0035'),ingredients=templateDraft(t,state);
 const cookingProtocol={method:'mixed',liquid:'kept',setup:'Published original match'};
 const recipe={name:'Plain Khichuri',ingredients,cookingProtocol,yieldMode:'auto',templateCode:t.food_code,templateApproval:templateProcessSignature(ingredients,cookingProtocol)};
 const profile={label:'Fixture group',count:10,minAge:25,maxAge:25,sex:'M',stage:'base',iron:'10',zinc:'moderate',menarche:'unknown',energy:2000,energyMode:'custom',energySource:'Synthetic policy'};
 const input={groups:[profile],schedule:{name:'Fixture',start:'2026-12-20',days:1,coverageMode:'single',distribution:'custom',slots:[{id:'lunch',share:40}],weekdays:[0,1,2,3,4,5,6]},overrides:{}};
 const make=buffer=>recipeBatchPlan(state,guide,input,recipe,profiles,{meal:'lunch',dishShare:100,buffer,portions:[{mode:'energy'}]});
 const run=make(0),larger=make(25);
 const get=(r,k)=>r.nutrients.find(x=>x.key===k);
 const energy=get(run,'energy_kcal');assert.deepEqual(energy.dailyReference,[2000,2000]);approx(energy.amount,800);approx(energy.dailyProgress.percent[0],40);
 for(const k of ['protein_g','fat_g','iron_mg','calcium_mg']){
  const n=get(run,k);assert.deepEqual(n.dailyReference,groupRequirements(guide,profile)[k].range);assert.equal(n.target,null);assert.deepEqual(get(larger,k).dailyProgress,n.dailyProgress);
  if(n.amount!==null&&n.dailyReference){approx(n.dailyProgress.percent[0],100*n.amount/n.dailyReference[1]);}
 }
 assert.equal(get(run,'vitamin_a_req_mcg').dailyProgress.percent,null);
 assert.ok(larger.plan.dailyScale>run.plan.dailyScale);
});
