import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {previewMixedProgramme,reviewMixedProgramme,collectMixedRegistryCohorts,readReviewedMixedProgramme,readReviewedMixedProgrammePlan,
 compareMixedPreparations,mixedProcurement,mixedChildStage} from './mixed-programme-core.js';
import {commonBaseMassBalance} from './mixed-common-base-core.js';
import {captureOperationsDay,addSnapshot,newOperationsBook} from './calendar-operations-core.js';
import {emptyChildRegistry,validateChildAssessment} from './child-storage.js';
import {loadChildAnthroReferences} from './child-anthro-core.js';
const read=n=>JSON.parse(fs.readFileSync(new URL('./data/'+n,import.meta.url),'utf8'));
const foodState=read('fct-2013.json'),guid=read('guidelines-2025.json'),profiles=read('retention-factors.json');
const today='2026-12-20';
const rice={name:'Synthetic rice',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'as_is'}],yieldMode:'measured',yieldSource:'Synthetic measured cooked fixture',cookedWeight:200};
const other={name:'Synthetic pulse',ingredients:[{code:'02_0001',grams:40,basis:'edible',mode:'as_is'}],yieldMode:'measured',yieldSource:'Synthetic measured cooked fixture',cookedWeight:40};
const profile=(stage='base')=>({stage,iron:'',zinc:'',menarche:'unknown',energyMode:'custom',energy:1900,energySource:'Synthetic reference scenario only'});
const kid=(id,min,max,count,sex='F')=>({id,type:'child',source:'direct-aggregate',sourceWorkspace:'child-nutrition',populationSource:'manual-aggregate',
 sourceRevision:null,membershipScope:{kind:'anonymous-aggregate',key:null},label:'Synthetic '+min+'-'+max,count,age:{min,max,unit:'months'},sex,feedingStage:mixedChildStage(min),
 breastfeeding:min<24?'yes':'unknown',coverage:'selected-meals',restrictions:[],assumptions:[],foodGroups:[]});
const adult=(id,type,stage='base',max=37)=>({id,type,source:'direct-adult',label:'Synthetic '+type+' '+id,count:2,
 sourceWorkspace:'general-meal-planner',populationSource:'manual-aggregate',sourceRevision:null,
 membershipScope:{kind:'anonymous-aggregate',key:null},age:{min:35,max,unit:'years'},sex:'F',profile:profile(stage),coverage:'selected-meals',restrictions:[]});
const choose=(cohortId,grams=20,texture='mashed')=>({cohortId,grams,texture});
const common=()=>({
 baseRecipeId:'rice',baseBatches:1,reservedBaseG:5,baseWasteG:5,homogeneous:true,assembly:'separate-before-addition-no-reheat',
 branches:[{id:'childbranch',label:'Synthetic A',baseG:90,waterG:10,waterSource:'Measured potable water fixture',finalG:100,remainderG:20,assemblyReviewed:true,allocations:[choose('infant',40)]},
  {id:'adultbranch',label:'Synthetic B',baseG:100,waterG:0,finalG:140,remainderG:20,assemblyReviewed:true,addRecipeId:'pulse',addBatches:1,allocations:[choose('adults',60,null)]}]
});
function args({cohorts=[kid('infant',6,8,2),adult('adults','adult')],strategy='portion',preparation,authorizeChild=()=>true,authorizeChildTransfer=()=>true,registry=null}={}){
 const defaultDish=[{id:'rice_dish',recipeId:'rice',buffer:0,allocations:cohorts.map(g=>choose(g.id,20,g.type==='child'?'mashed':null))}];
 return {foodState,profiles,guide:guid,today,registry,authorizeChild,authorizeChildTransfer,plan:{kind:'mixed-programme',id:'mixed_test',schema:1,name:'Synthetic mixed trial',distinctMembershipReviewed:true,
  cohorts,recipes:[{id:'rice',recipe:rice},{id:'pulse',recipe:other}],meals:[{date:today,slot:'lunch',strategy,decisionReason:'Synthetic reviewed preparation rationale',
   ...(strategy==='common-base'?{common:preparation??common()}:{dishes:preparation??defaultDish})}]}};
}
test('Independent stages across exact requested cohorts and mixed life-cycle groups',()=>{
 const kids=[kid('a',6,8,10),kid('b',9,11,15),kid('c',12,23,25),kid('d',24,35,20),kid('e',36,59,30)];
 const input=args({cohorts:[...kids,adult('adults','adult'),adult('preg','maternal','preg2'),adult('lac','maternal','lac1')]});
 const out=previewMixedProgramme(input);
 assert.deepEqual(out.groups.slice(0,5).map(x=>x.count),[10,15,25,20,30]);
 assert.deepEqual(out.groups.slice(0,5).map(x=>x.reference.complementary.energy_kcal?.range[0]??null),[200,300,550,null,null]);
 const whole=out.groups[2].reference.wholeDiet.energy_kcal;
 assert.equal(whole.id,'FAO2004-YOUTH-ENERGY-1-F');
 assert.equal(whole.basis,'daily_total_diet');
 assert.equal(whole.unit,'kcal/day');
 assert.deepEqual(whole.range,[850,850]);
 assert.notEqual(whole.id,out.groups[2].reference.complementary.energy_kcal.id);
 assert.equal(out.groups[2].reference.complementary.energy_kcal.basis,'daily_complementary_food');
 assert.equal(out.groups[5].reference.wholeDiet.energy_kcal.range[0],1900);
 assert.equal(out.groups[6].reference.wholeDiet.iron_mg,null);
 assert.equal(out.groups[7].reference.wholeDiet.energy_kcal.range[0],1900);
 assert.equal(out.dishes[0].served_g,200);
 assert.equal(out.dishes[0].energy,34.4);
 assert.equal(out.dishes.length,8);
});
test('Cohort contract carries provenance and reports membership uncertainty',()=>{
 const input=args(),out=previewMixedProgramme(input),child=out.groups[0];
 assert.equal(child.programmeId,'mixed_test');
 assert.equal(child.sourceWorkspace,'child-nutrition');
 assert.equal(child.populationSource,'manual-aggregate');
 assert.deepEqual(child.ageRange,{min:6,max:8});
 assert.equal(child.ageUnit,'months');
 assert.equal(child.referenceSex,'F');
 assert.equal(child.beneficiaryCount,2);
 assert.equal(child.feedingStage,'6-8');
 assert.equal(child.sourceRevisionStatus,'not-recorded');
 assert.equal(child.overlapReviewStatus,'operator-reviewed-uncertainty');
 assert.match(out.cohortReconciliation.uncertainty,/Different cohort IDs do not prove/);
 const plan=readReviewedMixedProgrammePlan(reviewMixedProgramme(input,out,{confirmed:true}));
 assert.equal(plan.cohorts[0].programmeId,'mixed_test');
 assert.equal(plan.cohorts[0].sourceRevision,null);
});
test('Repeated stable cohort IDs are rejected and same-source age overlap is surfaced',()=>{
 const duplicate=args({cohorts:[kid('known',6,8,2),adult('known','adult')]});
 assert.throws(()=>previewMixedProgramme(duplicate),/same known cohort ID is repeated/i);
 const first=adult('adult_a','adult'),second=adult('adult_b','adult');
 first.sourceRevision=second.sourceRevision='register-r4';
 first.membershipScope=second.membershipScope={kind:'anonymous-aggregate',key:'institutional-cohort'};
 const overlap=previewMixedProgramme(args({cohorts:[kid('child',6,8,2),first,second]}));
 assert.equal(overlap.cohortReconciliation.possibleOverlaps.length,1);
 assert.deepEqual(overlap.cohortReconciliation.possibleOverlaps[0].cohortIds,['adult_a','adult_b']);
 assert.equal(overlap.cohortReconciliation.possibleOverlaps[0].reason,'same-source-revision-and-overlapping-age');
});
test('Disjoint confirmation, stage boundaries, unresolved registry/feeding, safe date and scoped review',()=>{
 const no=args({authorizeChild:()=>false}); assert.throws(()=>previewMixedProgramme(no),/current child review/);
 const held=args({cohorts:[kid('infant',1,5,2),adult('adults','adult')],preparation:[{id:'rice_dish',recipeId:'rice',allocations:[choose('adults',40,null)]}]});
 const view=previewMixedProgramme(held);
 assert.equal(view.unresolved[0].cohortId,'infant');
 assert.throws(()=>reviewMixedProgramme(held,view,{confirmed:true}),/unserved/);
 assert.equal(reviewMixedProgramme(held,view,{confirmed:true,acknowledgeUnresolved:true}).dishes.length,1);
 const bad=args({cohorts:[kid('a',8,9,2),adult('adults','adult')]});
 assert.throws(()=>previewMixedProgramme(bad),/feeding stages/);
 const counts=args();counts.plan.cohorts[0].distribution=[{age:6,sex:'M',count:2}];
 assert.throws(()=>previewMixedProgramme(counts),/sex\/age strata/i);
 const unconfirmed=args();unconfirmed.plan.distinctMembershipReviewed=false;
 assert.throws(()=>previewMixedProgramme(unconfirmed),/reconcile cohort membership/i);
});
test('Common base routes physical grams, preserves purchase equivalence and canonical capture',()=>{
 const input=args({strategy:'common-base'}),o=previewMixedProgramme(input);
 const p=o.preparations[0];
 assert.equal(p.baseOutputG,200);
 assert.deepEqual(p.routes.map(x=>[x.preparedG,x.plannedServedG,x.remainderG]),[[100,80,20],[140,120,20]]);
 assert.equal(o.purchase.filter(x=>x.code==='01_0012').reduce((n,r)=>n+r.edible_g,0),100);
 assert.equal(o.purchase.filter(x=>x.code==='02_0001').reduce((n,r)=>n+r.edible_g,0),40);
 assert.equal(o.dishes[0].portion.water_g.amount,null);
 const original=mixedProcurement(o,{start:today,end:today});
 assert.equal(original.rows.length,2);
 const reviewed=reviewMixedProgramme(input,o,{confirmed:true});
 const bind=readReviewedMixedProgrammePlan(reviewed);
 assert.ok(Object.isFrozen(bind.meals[0].common.branches));assert.equal(bind.cohorts.length,2);
 assert.throws(()=>readReviewedMixedProgramme({...reviewed}),/app-issued/);
 const snapshot=captureOperationsDay(readReviewedMixedProgramme(reviewed),bind,today);
 assert.equal(snapshot.dishes[1].plannedCookedKg,0.14);
 assert.doesNotThrow(()=>addSnapshot(newOperationsBook(bind.id,bind.name),snapshot));
});
test('Hold irreconcilable assembly, forbidden inherited ingredients, unreviewed modifications',()=>{
 const b=common();b.branches[0].baseG=80;b.branches[0].finalG=90;b.branches[0].remainderG=10;
 assert.throws(()=>previewMixedProgramme(args({strategy:'common-base',preparation:b})),/Allocated base/);
 const c=common();c.branches[0].finalG=110;assert.throws(()=>previewMixedProgramme(args({strategy:'common-base',preparation:c})),/Variant final/);
 const d=common();d.branches[0].removeIngredientCodes=['01_0012'];assert.throws(()=>previewMixedProgramme(args({strategy:'common-base',preparation:d})),/inseparable/);
 const bad=args({strategy:'common-base'});bad.plan.cohorts[0].restrictions=['01_0012'];
 assert.throws(()=>previewMixedProgramme(bad),/Restricted ingredient/);
 const e=args({strategy:'texture'});assert.throws(()=>previewMixedProgramme(e),/texture-only/);
});
test('Compare equal-scope preparation alternatives without automatic recommendation',()=>{
 const simple=previewMixedProgramme(args()),four=previewMixedProgramme(args({strategy:'separate',preparation:[
  {id:'one',recipeId:'rice',allocations:[choose('infant',20)]},{id:'two',recipeId:'pulse',allocations:[choose('adults',70,null)]}
 ]}));
 const out=compareMixedPreparations(simple,four);
 assert.equal(out.rows[1].gramsAfter,70);assert.equal(out.rows[1].gramsBefore,20);
 assert.equal(Object.hasOwn(out,'recommended'),false);
 const in2=args();in2.plan.cohorts[0].count++;assert.throws(()=>compareMixedPreparations(simple,previewMixedProgramme(in2)),/same groups/);
});
test('Registry aggregate hides IDs and birth dates; exact month transition invalidates new date',async()=>{
 const s=emptyChildRegistry(),id='8b5c0b56-1ec3-4bf5-b48b-b3ddef910ecd';
 const child={id,sex:'f',dateOfBirth:'2025-12-21'};s.children.push(child);
 s.assessments.push(validateChildAssessment({id:'8bda8aa1-ebd3-47ff-8cd3-ec2340cf5d7f',childId:id,assessmentDate:today,weightKg:8.8,
  heightCm:74,position:'length',muacMm:137,oedema:'no',breastFeeding:'yes',context:{dangerSigns:'no',medicalComplication:'no'}},child));
 const load=globalThis.fetch;
 try{
  globalThis.fetch=async v=>{const f=new URL(String(v),import.meta.url);const b=fs.readFileSync(f);return new Response(b);};
  const tables=await loadChildAnthroReferences();
  const reg=collectMixedRegistryCohorts({snapshot:s,from:today,to:today,today,tables});
  assert.equal(reg.groups.length,1);assert.ok(!JSON.stringify(reg).includes(id));assert.ok(!JSON.stringify(reg).includes(child.dateOfBirth));
  const inp=args({cohorts:[reg.groups[0],adult('adults','adult')],registry:reg});
  assert.doesNotThrow(()=>previewMixedProgramme(inp));
  inp.plan.meals[0].date='2026-12-21';
  assert.throws(()=>previewMixedProgramme(inp),/age transition/);
 }finally{globalThis.fetch=load;}
});
test('Exact input changed after review refuses upgrade',()=>{
 const input=args(), preview=previewMixedProgramme(input);
 input.plan.meals[0].dishes[0].allocations[0].grams++;
 assert.throws(()=>reviewMixedProgramme(input,preview,{confirmed:true}),/changed/);
});
test('Single and all-five child-only plans supported without any adult cohort',()=>{
 const kids=[kid('a',6,8,10),kid('b',9,11,15),kid('c',12,23,25),kid('d',24,35,20),kid('e',36,59,30)];
 for(const cohorts of [[kids[0]],kids]){
  const input=args({cohorts});const view=previewMixedProgramme(input);
  assert.deepEqual(view.groups.map(g=>g.count),cohorts.map(g=>g.count));
  assert.equal(reviewMixedProgramme(input,view,{confirmed:true}).dishes.length,cohorts.length);
 }
});
test('No fake portion: a held under-six cohort remains visible as reference-only and cannot transfer',()=>{
 const input=args({cohorts:[kid('held',1,5,7)],authorizeChild:()=>assert.fail('Do not authorize a serving')});
 input.plan.referenceOnly=true;input.plan.meals=[];input.plan.recipes=[];
 const out=previewMixedProgramme(input);
 assert.equal(out.groups[0].count,7);assert.equal(out.dishes.length,0);
 assert.equal(out.unresolved[0].reason,'feeding-hold-not-ready');
 assert.equal(out.groups[0].reference.complementary.energy_kcal,null);
 assert.throws(()=>reviewMixedProgramme(input,out,{confirmed:true,acknowledgeUnresolved:true}),/cannot be transferred/);
});

test('A compatible operator preview is not by itself an institutional child clearance',()=>{
 const input=args({authorizeChildTransfer:()=>false});const out=previewMixedProgramme(input);
 assert.equal(out.dishes.length,2);
 assert.throws(()=>reviewMixedProgramme(input,out,{confirmed:true}),/independent programme ingredient evidence/);
});

test('Adult-only workspace blocks child plans and disguised ages at preview, re-review and transfer',()=>{
 const policy={cohortPolicy:'adult-only'};
 const input=args();
 assert.throws(()=>previewMixedProgramme({...input,...policy}),/does not accept child cohorts/);
 const childPreview=previewMixedProgramme(input);
 assert.throws(()=>reviewMixedProgramme({...input,...policy},childPreview,{confirmed:true}),/Inputs changed/);
 const childReview=reviewMixedProgramme(input,childPreview,{confirmed:true});
 assert.equal(readReviewedMixedProgramme(childReview),childReview);
 assert.throws(()=>readReviewedMixedProgramme(childReview,policy),/different workspace policy/);
 assert.throws(()=>readReviewedMixedProgrammePlan(childReview,policy),/different workspace policy/);
 const disguised=adult('hidden','general');disguised.age={min:4,max:5,unit:'years'};
 assert.throws(()=>previewMixedProgramme({...args({cohorts:[disguised]}),...policy}),/does not accept child cohorts/);
 disguised.age={min:18,max:22,unit:'months'};
 assert.throws(()=>previewMixedProgramme({...args({cohorts:[disguised]}),...policy}),/does not accept child cohorts/);
 const valid=args({cohorts:[adult('adults','adult')]});
 assert.throws(()=>previewMixedProgramme(valid),/Add at least one child/);
 assert.throws(()=>previewMixedProgramme({...valid,cohortPolicy:'unrecognized'}),/Invalid mixed cohort policy/);
 assert.throws(()=>previewMixedProgramme({...valid,...policy,registry:{fake:true}}),/child registry data/);
 const adultInput={...valid,...policy},adultPreview=previewMixedProgramme(adultInput);
 const adultReview=reviewMixedProgramme(adultInput,adultPreview,{confirmed:true});
 assert.equal(readReviewedMixedProgramme(adultReview,policy),adultReview);
 assert.equal(readReviewedMixedProgrammePlan(adultReview,policy).cohorts[0].type,'adult');
});

test('Child-only workspace accepts under-five child cohorts, not adults or 60 completed months',()=>{
 const policy={cohortPolicy:'under-five-only'},valid={...args({cohorts:[kid('olderchild',59,59,4)]}),...policy};
 const preview=previewMixedProgramme(valid),reviewed=reviewMixedProgramme(valid,preview,{confirmed:true});
 assert.equal(readReviewedMixedProgramme(reviewed,policy),reviewed);
 assert.throws(()=>readReviewedMixedProgramme(reviewed,{cohortPolicy:'adult-only'}),/different workspace policy/);
 assert.throws(()=>previewMixedProgramme({...args(),...policy}),/birth through 59/);
 assert.throws(()=>previewMixedProgramme({...args({cohorts:[kid('agedfive',60,60,4)]}),...policy}),/birth through 59/);
 const unscoped=args({cohorts:[kid('olderchild',59,59,4)]});
 assert.throws(()=>reviewMixedProgramme(unscoped,preview,{confirmed:true}),/Inputs changed/);
});
