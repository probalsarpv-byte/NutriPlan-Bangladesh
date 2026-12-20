import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {childRecipeReviewSignature,previewChildProgramme,reviewChildProgramme} from './child-programme-adapter.js';
import {createChildMenuCorrection} from './child-menu-correction-core.js';
const load=f=>JSON.parse(fs.readFileSync(new URL('./data/'+f,import.meta.url),'utf8'));
const state=load('fct-2013.json'),profiles=load('retention-factors.json');
const date='2026-12-20',cohortId='a';
const group={kind:'child-cohort',id:cohortId,label:'Synthetic cohort',count:4,minAgeMonths:6,maxAgeMonths:8,sex:'F',breastfeeding:'yes',eligibility:'preventive_eligible',eligibilityRecordRef:'synthetic'};
const baseReceipt={permitted:true,screeningCurrent:true,preventiveEligible:true,referralClear:true,fullDayScopeConfirmed:true,
  allFoodsAndPortionsReviewed:true,notScoredLimitationsAcknowledged:true,reviewRef:'synthetic_review',
  minimumPlannedEnergyKcal:1,maximumPlannedEnergyKcal:180};
function plan(opts={}){
  const {days=[{date,slot:'midday',dishes:[{recipeId:'rice',code:'01_0012',cookedWeight:200}]}],cohort=group,food=state,extraGroups=[]}=opts;
  const recipes=new Map();
  const p={kind:'child-programme',schema:1,id:'child_correction_synthetic',name:'Synthetic programme',groups:[cohort,...extraGroups],
    dates:[...new Set(days.map(d=>d.date))],meals:days.map(m=>({...m,dishes:m.dishes.map(d=>{
      const r={name:'Synthetic dish '+d.recipeId,ingredients:[{code:d.code,grams:100,basis:'edible',mode:'as_is'}],
        yieldMode:'measured',yieldSource:'Synthetic weighed cooked recipe',cookedWeight:d.cookedWeight};
      recipes.set(d.recipeId,r);
      const g=d.cohortId??cohort.id;
      return {recipeId:d.recipeId,buffer:d.buffer??0,allocations:[{cohortId:g,mode:'reviewed-grams',grams:d.grams??50,
        review:{date:m.date,recipeId:d.recipeId,recipeSignature:childRecipeReviewSignature(r),cohortId:g,userConfirmed:true,
          chokingChecked:true,texture:'mashed',allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true}}]};
    })}))};
  p.recipes=[...recipes].map(([id,recipe])=>({id,recipe}));
  return reviewChildProgramme(food,profiles,p,previewChildProgramme(food,profiles,p),{confirmed:true});
}
const at=(d,override={})=>({days:[{date,slot:'midday',dishes:[{recipeId:'new',code:'01_0012',cookedWeight:d,...override}]}]});
const input=(baseline,alternatives,rest={})=>({baseline,alternatives,cohortId,date,scope:'complementary_food',targetKeys:['energy_kcal'],...rest});
const alt=(id,reviewed)=>({id,reviewed});
test('Ranks reviewed equal-gram substitution deterministically, uses same-scope reference, never writes',()=>{
  const baseline=plan(),a=plan(at(120)),b=plan(at(150));
  const seen=[];
  const run=createChildMenuCorrection({authorize:req=>{seen.push(req.kind);return baseReceipt;}});
  const before=JSON.stringify([baseline,a,b,state]);
  const result=run(input(baseline,[alt('b',b),alt('aa',a),alt('a',a)]));
  assert.deepEqual(result.proposals.map(x=>x.id),['a','b']);
  assert.deepEqual(result.rejected,[{id:'aa',reason:'duplicate-reviewed-alternative'}]);
  assert.deepEqual(seen,['baseline','candidate','candidate']);
  assert.equal(result.baseline[0].target,200);
  assert.equal(result.baselineEnergyKcal,86);
  assert.equal(result.proposals[0].change.gramsPerChild,50);
  assert.equal(result.proposals[0].rows[0].source.basis,'daily_complementary_food');
  assert.ok(result.proposals[0].rows[0].shortfall<result.baseline[0].shortfall);
  assert.equal(result.plannedOnly,true);
  assert.equal(JSON.stringify([baseline,a,b,state]),before);
});
test('Cannot use caller checkbox, clone, stale review mutation or explicit referral for proposals',()=>{
  assert.throws(()=>createChildMenuCorrection({}),/trusted-reviewer-required/);
  const base=plan(),a=plan(at(120));
  const bad=createChildMenuCorrection({authorize:()=>({...baseReceipt,referralClear:false})});
  assert.throws(()=>bad(input(base,[alt('a',a)])),/independent-review-not-authorized/);
  const run=createChildMenuCorrection({authorize:()=>baseReceipt});
  assert.throws(()=>run(input(structuredClone(base),[alt('a',a)])),/programme-not-currently-reviewed/);
  assert.equal(run(input(base,[alt('clone',structuredClone(a))])).rejected[0].reason,'programme-not-currently-reviewed');
  a.details[0].rows[0].grams=42;
  assert.equal(run(input(base,[alt('a',a)])).rejected[0].reason,'programme-not-currently-reviewed');
});
test('Rejects unknown source estimates, incomplete schedule, wrong scope, and unavailable references',()=>{
  const base=plan();
  const run=createChildMenuCorrection({authorize:()=>baseReceipt});
  const noBreastfeeding=plan({cohort:{...group,breastfeeding:'unknown'}});
  assert.throws(()=>run(input(noBreastfeeding,[alt('a',plan(at(120)))])),/unsupported-or-mixed-reference/);
  assert.throws(()=>run(input(base,[alt('a',plan(at(120)))],{targetKeys:['protein_g']})),/unsupported-correction-scope/);
  const cloned=structuredClone(state);
  delete cloned.foods.find(f=>f.code==='01_0012').energy_kcal;
  const missing=plan({food:cloned});
  assert.throws(()=>run(input(missing,[alt('a',plan(at(120)))])),/unknown-cooked-nutrient-composition/);
  const other={...group,id:'b'};
  const uneven=plan({extraGroups:[other],days:[
    {date,slot:'midday',dishes:[{recipeId:'old',code:'01_0012',cookedWeight:200}]},
    {date,slot:'evening',dishes:[{recipeId:'other',code:'01_0012',cookedWeight:120,cohortId:'b'}]}
  ]});
  assert.throws(()=>run(input(uneven,[alt('a',plan(at(120)))])),/incomplete-cohort-day/);
});
test('Does not rank candidates outside the approved envelope, changed grams, reduced score, or changed constraints',()=>{
  const run=createChildMenuCorrection({authorize:r=>r.candidateId==='changed'?{...baseReceipt,reviewRef:'changed_review'}:baseReceipt});
  const result=run(input(plan(),[
    alt('energy_over',plan(at(95))),
    alt('grams',plan(at(120,{grams:60}))),
    alt('unchanged_gap',plan(at(200))),
    alt('worse',plan(at(300))),
    alt('changed',plan(at(150)))
  ]));
  assert.deepEqual(result.proposals,[]);
  assert.deepEqual(Object.fromEntries(result.rejected.map(x=>[x.id,x.reason])),{
    changed:'constraint-review-changed',energy_over:'outside-reviewed-energy-bounds',grams:'cohort-or-serving-changed',
    unchanged_gap:'no-selected-gap-improvement',worse:'another-selected-gap-worsened'
  });
});
test('Does not reclassify complementary nutrition as whole diet without separate scope review',()=>{
  const run=createChildMenuCorrection({authorize:r=>({...baseReceipt,fullDayScopeConfirmed:r.scope==='complementary_food'})});
  const cohort={...group,minAgeMonths:12,maxAgeMonths:23};
  assert.throws(()=>run(input(plan({cohort}),[alt('a',plan({...at(120),cohort}))],{scope:'whole_diet',targetKeys:['protein_g']})),/independent-review-not-authorized/);
});
test('Whole-diet comparison uses source-backed protein, not a fabricated age-energy reference',()=>{
  const cohort={...group,minAgeMonths:24,maxAgeMonths:35,breastfeeding:'no'};
  const run=createChildMenuCorrection({authorize:()=>baseReceipt});
  const result=run(input(plan({cohort}),[alt('a',plan({...at(120),cohort}))],{scope:'whole_diet',targetKeys:['protein_g']}));
  assert.equal(result.baseline[0].target,11.4);
  assert.equal(result.baseline[0].source.basis,'daily_total_diet');
  assert.equal(result.proposals[0].rows[0].key,'protein_g');
  assert.ok(!result.baseline.some(r=>r.key==='energy_kcal'));
  assert.ok(result.unscored.includes('energy_kcal'));
});
test('Bilingual read-only UI withholds forged results, uses text nodes and renders a genuine immutable result',async()=>{
  const {renderChildMenuCorrection}=await import('./child-menu-correction-ui.js');
  const wrap=tag=>({tag,children:[],textContent:'',ownerDocument:doc,append(x){this.children.push(x);},replaceChildren(x){this.children=[x];}});
  const doc={createElement:wrap};
  const flatten=n=>[n,...n.children.flatMap(flatten)];
  const result=createChildMenuCorrection({authorize:()=>baseReceipt})(input(plan(),[alt('a',plan(at(120,{recipeId:'new'})))]));
  assert.throws(()=>{result.proposals[0].change.fromRecipe='<script>fake</script>';},TypeError);
  const host=wrap('div');
  renderChildMenuCorrection(host,{locale:'bn',result:structuredClone(result)});
  assert.match(flatten(host).map(n=>n.textContent).join(' '),/তুলনা দেখানো হয়নি/);
  assert.ok(!flatten(host).some(n=>n.tag==='a'));
  renderChildMenuCorrection(host,{locale:'bn-BD',result});
  assert.match(flatten(host).map(n=>n.textContent).join(' '),/পরিপূরক খাবার.*Synthetic dish rice → Synthetic dish new/);
  assert.ok(flatten(host).some(n=>n.tag==='a'&&n.href.startsWith('https://cdn.who.int/')));
  assert.ok(!flatten(host).some(n=>['button','input','form'].includes(n.tag)));
});
