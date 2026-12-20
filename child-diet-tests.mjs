import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildChildDietAssessment,buildObservedDietChart,childDietEligibility,buildChildDietPlan,childDietPlanSnapshot,validateDietRecall,DIET_PLAN_SAFETY_FIELDS} from './child-diet-core.js';
import {removeChildDietRecords,validateChildDietRecords} from './child-diet-store.js';

const state=JSON.parse(fs.readFileSync(new URL('./data/fct-2013.json',import.meta.url)));
const food=state.foods.find(x=>x.code==='01_0037');
const ctx={dangerSigns:'no',medicalComplication:'no'};
const today='2026-12-20';
const screening={anthro:{referral:{level:'none-identified',preventivePlanBlocked:false},scores:{haz:{z:0,quality:'valid'}}}};
const ids=['a00af50c-9999-4777-8888-00000b09c15b','b00af50c-9999-4777-8888-00000b09c15b','c00af50c-9999-4777-8888-00000b09c15b'];
const child={dateOfBirth:'2025-05-10',assessmentDate:today,sex:'m',oedema:'no',breastFeeding:'yes',context:ctx,revision:1,id:ids[0],childId:ids[1]};
const safe=Object.fromEntries(DIET_PLAN_SAFETY_FIELDS.map(k=>[k,'no']));
const authorizeDietItem=()=>({eligible:true,foodSafetyCertified:false,clinicalDecision:false,ruleRefs:{fixture:'https://www.who.int/publications/i/item/9789240081864'}});
const context={state,assessment:child,assessmentResult:screening,today,hasOpenReferral:false,knownAllergens:[],careProfileRevision:1,authorizeDietItem,recall:{context:safe}};
const entry={sourceType:'food',sourceId:food.code,occasion:'lunch',time:'11:30',offered:120,consumed:100,leftover:20,unit:'g',method:'measured',preparation:'boiled',additions:'none',matchConfirmed:true};
const recall={kind:'child-diet-observed',actualConfirmed:true,completeRecall:true,atypical:'no',breastfeeding:'yes',supplements:'no',entries:[entry],context:safe,ffq:{},adherence:[]};
const rows=(entries,more={})=>buildChildDietAssessment({...context,recall:{...recall,...more,entries}});
const planned={sourceType:'food',sourceId:food.code,day:1,occasion:'lunch',time:'11:30',grams:100,texture:'modified-family',preparation:'boiled',alternative:null,reviewed:true};
const plan={days:1,reviewConfirmed:true,reviewDate:today,followUpDate:'2026-12-27',goal:'document-observed-intake',actions:['document-portions'],items:[planned]};

test('verified cooked FCT portion and complementary-only daily comparison',()=>{
 const r=rows([entry]);assert.equal(r.summary.energy_kcal.subtotal,109);assert.equal(r.summary.protein_g.subtotal,2.1);
 assert.equal(r.findings.growth.haz.z,0);assert.equal(r.comparison.energy_kcal.status,'below-reference');
 assert.equal(r.comparison.energy_kcal.difference,109-550);assert.equal(r.comparison.protein_g.status,'reference-unavailable');assert.equal(r.safety.allowed,true);
});
test('derive offered minus leftover only; preserve unknowns, trace, zero and incompatible preparations',()=>{
 const r=rows([{...entry,consumed:null},{...entry,sourceType:'unmapped',sourceId:null,offered:null,consumed:null,leftover:null,method:'unknown'},
  {...entry,sourceId:'01_0012',offered:100,consumed:100,leftover:0}]);
 assert.equal(r.rows[0].grams,100);assert.equal(r.rows[0].derived,true);assert.equal(r.rows[1].grams,null);assert.equal(r.rows[2].nutrients.energy_kcal.amount,null);
 assert.equal(r.summary.energy_kcal.subtotal,109);assert.equal(r.summary.energy_kcal.missing,2);assert.equal(r.comparison.energy_kcal.status,'comparison-withheld');
 const z=rows([{...entry,sourceType:'unmapped',sourceId:null,offered:0,consumed:0,leftover:0}]);assert.equal(z.summary.energy_kcal.subtotal,0);
 assert.equal(z.comparison.energy_kcal.status,'comparison-withheld');
});
test('known household estimates are marked, no volume or unknown conversion inferred',()=>{
 const cup={...entry,offered:1,consumed:.5,leftover:.5,unit:'household',method:'estimated'};
 assert.equal(rows([cup]).rows[0].grams,null);
 const x=rows([{...cup,convertedGramPerUnit:200,conversionSource:'labelled-user-estimate'}]).rows[0];
 assert.equal(x.grams,100);assert.equal(x.estimated,true);
 assert.throws(()=>rows([{...cup,convertedGramPerUnit:200}]),/conversion/);
 assert.throws(()=>rows([{...entry,leftover:50}]),/reconcile/);
 assert.throws(()=>validateDietRecall({...recall,actualConfirmed:false}),/Confirm/);
});
test('24–59 remains available, whole reference only for a full known comparable scope, no supplement guessing',()=>{
 const older={...context,assessment:{...child,dateOfBirth:'2023-12-10',breastFeeding:'no'}};
 let r=buildChildDietAssessment({...older,recall:{...recall,breastfeeding:'no'}});
 assert.equal(r.age.completedMonths,36);assert.equal(r.scope,'whole');assert.equal(r.comparison.protein_g.status,'below-reference');assert.equal(r.comparison.energy_kcal.status,'below-reference');assert.equal(r.comparison.energy_kcal.reference.id,'FAO2004-YOUTH-ENERGY-3-M');
 assert.equal(r.comparison.energy_kcal.reference.kind,'population_reference_estimate');assert.equal(r.comparison.energy_kcal.reference.basis,'daily_total_diet');
 assert.deepEqual(r.comparison.energy_kcal.reference.range,[1250,1250]);assert.equal(r.comparison.energy_kcal.difference,109-1250);
 r=buildChildDietAssessment({...older,recall:{...recall,breastfeeding:'no',supplements:'yes'}});
 assert.equal(r.comparison.protein_g.status,'comparison-withheld');assert.equal(r.comparison.energy_kcal.status,'comparison-withheld');
 r=buildChildDietAssessment({...older,recall:{...recall,breastfeeding:'yes'}});
 assert.equal(r.comparison.energy_kcal.status,'comparison-withheld');
 assert.throws(()=>buildChildDietAssessment({...context,assessment:{...child,dateOfBirth:'2026-08-10'},recall}),/6 and 59/);
});
test('canonical known-yield recipe uses cooked-weight allocation; FFQ is not intake math',()=>{
 const recipe={id:'boiled-rice-recipe',recipe:{name:'Boiled rice fixture',ingredients:[{code:food.code,grams:200,basis:'edible',mode:'as_is'}],yieldMode:'measured',cookedWeight:200}};
 const r=buildChildDietAssessment({...context,recipes:[recipe],recall:{...recall,ffq:{eggs:'five-to-seven-times'},entries:[{...entry,sourceType:'recipe',sourceId:recipe.id,additions:'included-in-recipe'}]}});
 assert.equal(r.summary.energy_kcal.subtotal,109);assert.ok(r.caution.includes('ffq-context-only'));
 const unknown=buildChildDietAssessment({...context,recipes:[{...recipe,recipe:{...recipe.recipe,yieldMode:'none'}}],recall:{...recall,entries:[{...entry,sourceType:'recipe',sourceId:recipe.id,additions:'included-in-recipe'}]}});
 assert.equal(unknown.summary.energy_kcal.subtotal,null);
});
test('same-day gate withholds referrals, unknown and reported feeding safety, and unfit sources',()=>{
 assert.equal(childDietEligibility({...context,context:safe,hasOpenReferral:true}).allowed,false);
 assert.equal(childDietEligibility({...context,context:safe,hasOpenReferral:undefined}).allowed,false);
 assert.equal(childDietEligibility({...context,context:{...safe,allergy:'yes'}}).reason,'feeding-safety-review');
 assert.equal(childDietEligibility({...context,assessmentResult:{anthro:{referral:{level:'urgent',preventivePlanBlocked:true}}}}).reason,'urgent-referral');
 assert.throws(()=>buildChildDietPlan({...context,assessment:{...child,assessmentDate:'2026-12-19'},plan}),/withheld/);
 assert.throws(()=>buildChildDietPlan({...context,recall:{context:{...safe,swallowingConcern:'unknown'}},plan}),/feeding-safety/);
 assert.throws(()=>buildChildDietPlan({...context,knownAllergens:undefined,plan}),/feeding-safety/);
 assert.throws(()=>buildChildDietPlan({...context,careProfileRevision:0,plan}),/feeding-safety/);
 assert.throws(()=>buildChildDietPlan({...context,authorizeDietItem:undefined,plan}),/compatibility review/);
 assert.throws(()=>buildChildDietPlan({...context,authorizeDietItem:()=>({eligible:true}),plan}),/compatibility review/);
 assert.throws(()=>buildChildDietPlan({...context,plan:{...plan,items:[{...planned,sourceId:'01_0012'}]}}),/matched prepared/);
});
test('reviewed draft is editable before review, holds over 7 dates, no auto target/portion or stale mutation',()=>{
 const seven={...plan,days:7,items:Array.from({length:7},(_,i)=>({...planned,day:i+1}))};
 const r=buildChildDietPlan({...context,plan:seven});
 assert.equal(r.days.length,7);assert.equal(r.days[0].summary.energy_kcal.subtotal,109);assert.equal(r.days[6].date,'2026-12-26');assert.equal(r.stage,'12-23');
 const saved=childDietPlanSnapshot(r);assert.equal(saved.offeredRows.length,7);assert.equal(saved.offeredRows[0].grams,100);
 r.days[0].rows[0].grams=500;assert.throws(()=>childDietPlanSnapshot(r),/unchanged/);
 assert.throws(()=>buildChildDietPlan({...context,plan:{...seven,items:seven.items.slice(0,6)}}),/each draft day/);
 assert.throws(()=>buildChildDietPlan({...context,assessment:{...child,dateOfBirth:'2024-12-23'},plan:seven}),/crosses a feeding-stage/);
});
test('local snapshot cascade deletes linked items and preserves revision boundaries',()=>{
 const p=childDietPlanSnapshot(buildChildDietPlan({...context,plan}));
 const record={id:ids[2],kind:'plan',childId:child.childId,visitId:child.id,visitRevision:1,recordedAt:'2026-12-20T12:00:00.000Z',sequence:1,data:p};
 const ledger={schema:1,revision:1,records:[record]};assert.equal(validateChildDietRecords(ledger).records.length,1);
 assert.deepEqual(removeChildDietRecords(ledger,child.childId),{schema:1,revision:2,records:[]});
 assert.throws(()=>validateChildDietRecords({...ledger,records:[{...record,data:{...p,offeredRows:[{...p.offeredRows[0],grams:99}]}}]}),/differ/);
});

test('automatic draft gives exact food IDs and recall-based grams for one or seven days without authorization',()=>{
 const o={...context,authorizeDietItem:undefined,recall,texture:'mashed'};
 const daily=buildObservedDietChart(o);
 assert.equal(daily.status,'preview');assert.equal(daily.days.length,1);
 assert.equal(daily.days[0].rows[0].sourceId,'01_0037');assert.equal(daily.days[0].rows[0].grams,100);
 assert.equal(daily.days[0].summary.energy_kcal.subtotal,109);
 const week=buildObservedDietChart({...o,days:7,recall:{...recall,entries:[{...entry,consumed:null,method:'estimated'}]}});
 assert.equal(week.repeatBaseline,true);assert.equal(week.days.length,7);
 assert.equal(week.days[6].date,'2026-12-26');assert.equal(week.days[6].rows[0].estimated,true);assert.equal(week.days[6].rows[0].derived,true);
 assert.throws(()=>childDietPlanSnapshot(week),/unchanged/);
});
test('automatic chart does not fill missing data, unsafe or unreviewed foods, or skip a stage transition',()=>{
 const o={...context,recall,texture:'mashed'};
 assert.equal(buildObservedDietChart({...o,hasOpenReferral:true}).status,'review-needed');
 assert.equal(buildObservedDietChart({...o,assessment:{...child,oedema:'yes'}}).status,'urgent-referral');
 assert.equal(buildObservedDietChart({...o,assessment:{...child,dateOfBirth:'2026-08-01'}}).status,'unknown-or-outside-age');
 assert.equal(buildObservedDietChart({...o,assessment:{...child,dateOfBirth:'2025-12-23'},days:7}).status,'feeding-stage-changes');
 assert.equal(buildObservedDietChart({...o,knownAllergens:['egg']}).status,'feeding-safety-review');
 assert.equal(buildObservedDietChart({...o,texture:'reviewed-family'}).status,'need-texture');
 assert.equal(buildObservedDietChart({...o,recall:{...recall,atypical:'unknown'}}).status,'need-usual-recall');
 for(const x of [{...entry,consumed:null,leftover:null},{...entry,sourceId:'01_0012'},{...entry,sourceId:'02_0014'},
  {...entry,sourceType:'recipe',sourceId:'unchecked'},{...entry,additions:'unknown'},{...entry,occasion:'drink'},{...entry,matchConfirmed:false}]){
  assert.equal(buildObservedDietChart({...o,recall:{...recall,entries:[x]}}).status,'need-matching-foods');
 }
});
