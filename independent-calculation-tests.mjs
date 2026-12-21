import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import './energy-reference.js';
import {calculate,groupRequirements,validateGuideline} from './guideline-core.js';
import {energyReferencePreview} from './energy-core.js';
import {childRequirements} from './child-requirements-core.js';
import {buildChildDietAssessment} from './child-diet-core.js';
import {analyzeRecipe} from './recipe-core.js';
import {planProcurement} from './procurement-core.js';
import {calculateProgramme} from './unified-menu-core.js';
import {commonBaseMassBalance} from './mixed-common-base-core.js';
import {newOperationsBook,postTransaction,transactionHistory,stockBefore} from './calendar-operations-core.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('./data/'+name,import.meta.url),'utf8'));
const foodState=read('fct-2013.json');
const profiles=read('retention-factors.json');
const guide=validateGuideline(read('guidelines-2025.json'));
const near=(actual,expected,tolerance=1e-8)=>assert.ok(
 Math.abs(actual-expected)<=tolerance*Math.max(1,Math.abs(expected)),
 `actual ${actual}; independently expected ${expected}`
);
const group=(label,overrides={})=>({
 label,minAge:25,maxAge:25,sex:'M',count:10,stage:'base',iron:'10',zinc:'moderate',
 menarche:'unknown',energy:2000,energySource:'independent fixture',energyMode:'custom',
 ...overrides
});
const recipe=(name,ingredients,cookedWeight)=>({
 name,ingredients,yieldMode:'measured',cookedWeight,
 yieldSource:'Independent measured fixture'
});
const line=(code,grams,basis='edible',mode='as_is',profile='')=>({code,grams,basis,mode,profile});

test('preschool and under-five boundaries select source rows without invented age distribution',()=>{
 const preschool={label:'Preschool',minAge:3,maxAge:5,sex:'mixed',count:10,stage:'base',
  iron:'10',zinc:'moderate',menarche:'unknown',energy:null};
 const req=groupRequirements(guide,preschool);
 assert.deepEqual(req.protein_g.range,[12.7,17.1]);
 assert.deepEqual(req.calcium_mg.range,[500,600]);
 assert.equal(req.energy_kcal.range,null);
 const totals=calculate(guide,[preschool]).totals.protein_g;
 assert.deepEqual(totals.range,[127,171]);
 assert.equal(totals.known,10);
 assert.deepEqual(childRequirements({ageMonths:35,sex:'M'}).wholeDietDaily.protein_g.range,[11.9,11.9]);
 assert.deepEqual(childRequirements({ageMonths:36,sex:'M'}).wholeDietDaily.protein_g.range,[13.1,13.1]);
 assert.deepEqual(childRequirements({ageMonths:59,sex:'M'}).wholeDietDaily.protein_g.range,[17.1,17.1]);
 assert.deepEqual(childRequirements({ageMonths:60,sex:'M'}).wholeDietDaily.protein_g.range,[17.1,17.1]);
});

test('24–59 month dietary assessment remains whole-diet scoped at both endpoints',()=>{
 const food=foodState.foods.find(f=>f.code==='01_0037');
 const assessmentContext={dangerSigns:'no',medicalComplication:'no'};
 const screening={anthro:{referral:{level:'none-identified',preventivePlanBlocked:false},scores:{}}};
 const recall={kind:'child-diet-observed',actualConfirmed:true,completeRecall:true,atypical:'no',
  breastfeeding:'no',supplements:'no',entries:[{sourceType:'food',sourceId:food.code,occasion:'lunch',
   offered:100,consumed:100,leftover:0,unit:'g',method:'measured',preparation:'boiled',
   additions:'none',matchConfirmed:true}],context:{},ffq:{},adherence:[]};
 for(const [dob,months] of [['2024-12-01',24],['2023-12-01',36],['2022-01-01',59]]){
  const assessment={dateOfBirth:dob,assessmentDate:'2026-12-01',sex:'m',oedema:'no',
    breastFeeding:'no',context:assessmentContext};
  const result=buildChildDietAssessment({state:foodState,assessment,assessmentResult:screening,
   hasOpenReferral:false,knownAllergens:[],careProfileRevision:1,recall,today:'2026-12-01'});
  assert.equal(result.age.completedMonths,months);
  assert.equal(result.scope,'whole');
  assert.ok(result.reference.wholeDietDaily.energy_kcal);
  assert.notEqual(result.comparison.energy_kcal.status,'reference-unavailable');
  assert.equal(result.summary.energy_kcal.subtotal,109);
 }
});

test('maternal energy adds the published increment once to the independent FAO baseline',()=>{
 const g={...group('Pregnancy',{minAge:25,maxAge:25,sex:'F',stage:'preg2',energyMode:'reference',
  energy:null,energySource:'',energyStrata:[{age:25,sex:'F',count:10,weight:55,activity:'moderate'}]})};
 const actual=energyReferencePreview(g);
 const bmr=14.818*55+486.6;
 const baseline=bmr*1.85;
 near(baseline,2407.9415);
 near(actual.baseline,baseline);
 near(actual.kcal,baseline+285);
 near(actual.total,10*(baseline+285));
});

test('recipe source values, retention, yield concentration and portion energy match direct arithmetic',()=>{
 const rice=foodState.foods.find(f=>f.code==='01_0012');
 const riceOnly=recipe('Cooked rice',[line('01_0012',100,'edible','retention','RF02')],304);
 const result=analyzeRecipe(foodState,{...riceOnly,servings:2,portion:50,assumeStableMacros:true},profiles);
 const energy=result.rows.find(x=>x.key==='energy_kcal');
 const thiamin=result.rows.find(x=>x.key==='thiamin_mg');
 assert.equal(rice.energy_kcal,344);
 near(energy.raw.total,344);
 near(energy.cooked.total,344);
 near(result.finalWeight,100*3.04);
 near(energy.per100Cooked,344*100/304);
 near(energy.perPortion,344*50/304);
 near(thiamin.cooked.total,0.21*0.5);
 near(thiamin.per100Cooked,(0.21*0.5)*100/304);
 assert.equal(result.rows.find(x=>x.key==='water_g').cooked.total,null);
});

test('portion, attendance, preparation buffer, programme duration and EP procurement are separate factors',()=>{
 const mixed=recipe('Rice and pulse',[line('01_0012',40),line('01_0012',60),line('02_0008',50)],300);
 const report=planProcurement(foodState,guide,{groups:[group('Adults')],coverage:100,overrides:{}},mixed,profiles,
  {days:2,buffer:10,portions:[{mode:'manual',grams:50}],ep:{}});
 const dailyServed=10*50;
 const dailyProduction=dailyServed*1.10;
 const dailyRecipeScale=dailyProduction/300;
 near(report.served,dailyServed);
 near(report.production,dailyProduction);
 near(report.programmeProduction,dailyProduction*2);
 near(report.procurement.find(x=>x.code==='01_0012').dailyEdible,100*dailyRecipeScale);
 near(report.procurement.find(x=>x.code==='02_0008').dailyEdible,50*dailyRecipeScale);
 assert.equal(report.procurement.filter(x=>x.code==='01_0012').length,1);
 const cucumber=recipe('EP fixture',[line('03_0008',100,'purchase')],83);
 const purchased=planProcurement(foodState,guide,{groups:[group('Adults')],coverage:100,overrides:{}},cucumber,profiles,
  {days:1,buffer:0,portions:[{mode:'manual',grams:50}],ep:{}});
 near(purchased.procurement[0].dailyEdible,500);
 near(purchased.procurement[0].dailyPurchase,500/0.83);
 assert.equal(purchased.procurement[0].ep,0.83);
});

test('multiple energy-share dishes independently sum to meal allocation; buffer does not increase intake',()=>{
 const rice={id:'rice',recipe:recipe('Rice',[line('01_0012',100)],100)};
 const pulse={id:'pulse',recipe:recipe('Pulse',[line('02_0008',100)],100)};
 const start='2026-12-01';
 const programme={schema:1,id:'independent',name:'Independent fixture',start,end:start,coverageMode:'single',
  distribution:'single',referenceAccepted:false,weekdays:[0,1,2,3,4,5,6],
  slots:[{id:'lunch',share:40}],groups:[{id:'g',profile:group('Adults')}],
  recipes:[rice,pulse],entries:[{date:start,slot:'lunch',dishes:[
   {recipeId:'rice',mode:'energy',share:75,buffer:10},
   {recipeId:'pulse',mode:'energy',share:25,buffer:0}
  ]}]};
 const result=calculateProgramme(foodState,guide,profiles,programme);
 const ricePerPerson=600/344*100;
 const pulsePerPerson=200/317*100;
 const riceDish=result.dishes.find(x=>x.recipeId==='rice');
 const pulseDish=result.dishes.find(x=>x.recipeId==='pulse');
 near(riceDish.grams,ricePerPerson);
 near(pulseDish.grams,pulsePerPerson);
 near(result.daily.find(x=>x.key==='energy_kcal').amount,800);
 near(result.purchase.find(x=>x.recipeId==='rice').purchase_g,10*ricePerPerson*1.10);
 near(result.purchase.find(x=>x.recipeId==='pulse').purchase_g,10*pulsePerPerson);
});

test('common-base variants conserve base mass and procure the base only once',()=>{
 const base=recipe('Base',[line('01_0012',100)],100);
 const recipes=new Map([['base',base]]);
 const result=commonBaseMassBalance({foodState,profiles,recipes,baseRecipeId:'base',baseBatches:1,
  reservedBaseG:20,baseWasteG:0,branches:[
   {id:'a',label:'A',baseG:40,waterG:0,finalG:40,assemblyReviewed:true,addRecipeId:null},
   {id:'b',label:'B',baseG:40,waterG:0,finalG:40,assemblyReviewed:true,addRecipeId:null}
  ],homogeneous:true,assembly:'separate-before-addition-no-reheat'});
 near(result.baseOutputG,100);
 near(result.routed.reduce((sum,x)=>sum+x.baseG,0)+result.reservedBaseG+result.baseWasteG,100);
 near(result.purchase.filter(x=>x.stage==='common-base').reduce((sum,x)=>sum+x.edible_g,0),100);
 near(result.remainderPurchase.reduce((sum,x)=>sum+x.edible_g,0),20);
 near(result.routed.find(x=>x.id==='a').composition.energy_kcal.amount,344*0.4);
});

test('stock replay distinguishes opening, receipt, issue, waste and pre-service balance',()=>{
 let book=newOperationsBook('independent','Independent stock fixture');
 const tx=(id,date,kind,kg)=>({id,date,code:'rice',name:'Rice',kind,kg,
  price:kind==='purchase'?50:null,note:'fixture'});
 book=postTransaction(book,tx('open','2026-12-01','opening',10));
 book=postTransaction(book,tx('purchase','2026-12-02','purchase',5));
 book=postTransaction(book,tx('issue','2026-12-03','issue',4));
 book=postTransaction(book,tx('waste','2026-12-04','waste',0.5));
 assert.deepEqual(transactionHistory(book).map(x=>x.balanceKg),[10,15,11,10.5]);
 near(stockBefore(book,'2026-12-05',['rice']).rice.available,10.5);
 assert.throws(()=>postTransaction(book,tx('overspend','2026-12-05','issue',10.6)),/Negative stock/);
});
