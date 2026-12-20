import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeChildOutcomes,summarizeChildFollowUp} from './child-monitoring-core.js';
import {buildChildProgrammeReports,exportChildProgrammeAggregate,renderChildProgrammeReportPanel} from './child-programme-reports.js';
const ids=['stunting','wasting','underweight'];
const from='2026-01-01',asOf='2026-01-31';
const outcome=(n=12,affected=6)=>summarizeChildOutcomes({
  assessments:Array.from({length:n},(_,i)=>({id:'private-visit-'+i,childId:'private-child-'+i,assessmentDate:from,affected:i<affected})),
  from,asOf,scopeId:'private-scope',referenceVersion:'v1',getAge:()=>({completedMonths:20,reliable:true}),
  getIndicators:r=>({referenceVersion:'v1',indicators:Object.fromEntries(ids.map(k=>[k,{status:'valid',z:r.affected?-2.5:-1}]))})
});
const followUp=summarizeChildFollowUp({from,asOf,referrals:[]});
const programId='private-programme';
const programme={
  reviewed:{kind:'child-programme-reviewed',programmeId:programId,dishes:[{date:from,slot:'breakfast',recipe:'Rice',group:'Group A',count:15,grams:50,energy:62}]},
  production:[{programmeId:programId,date:from,slot:'breakfast',recipe:'Rice',plannedProductionG:750}],
  procurement:{programmeId:programId,start:from,end:asOf,rows:[{name:'Rice',edibleKg:2,grossKg:null}]},
  byDate:[{programmeId:programId,start:from,end:from,rows:[{name:'Rice',edibleKg:2,grossKg:null}]}],
  operations:{kind:'child-operations-aggregate',programmeId:programId,rows:[{date:from,slot:'breakfast',recipe:'Rice',measured:{producedG:0,servedG:null,consumedG:null}}]}
};
const feeding={kind:'local-iycf-descriptive',from,asOf,indicators:{MDD:{local:{denominator:5,criterionPresent:2,missingActualRecall:2,insufficientRecall:1,unknownBreastfeedingEligibility:0,ambiguousLatestRecall:1}}}};
test('eleven views; distinct planned and observed; null differs from zero',()=>{
  const r=buildChildProgrammeReports({current:outcome(),feeding,followUp,programme});
  assert.equal(Object.keys(r).length,11);
  assert.deepEqual(r.growth.rows[0].slice(1),[12,6,50,0,0]);
  assert.deepEqual(r.feeding.rows[0].slice(1),[5,2,40,3,1]);
  assert.equal(r.referral.rows[4][1],null);
  assert.equal(r.menu.rows[0][5],50);
  assert.equal(r.production.rows[0][3],.75);
  assert.equal(r.procurement.rows.length,2);
  assert.equal(r.procurement.rows[0].at(-1),null);
  assert.deepEqual(r.operations.rows[0].slice(3),[0,null,null]);
  assert.equal(r.change.rows.length,0);
  assert.doesNotMatch(JSON.stringify(r),/private-/);
});
test('aggregate export is consented, fixed allowlist, detached and small-cell blocked',()=>{
  const r=buildChildProgrammeReports({current:outcome(),feeding,followUp,programme});
  assert.throws(()=>exportChildProgrammeAggregate(r),/confirmation/);
  assert.throws(()=>exportChildProgrammeAggregate({...r},{confirmed:true}),/withheld/);
  r.growth.rows[0][2]=999;
  const o=exportChildProgrammeAggregate(r,{confirmed:true});
  assert.equal(o.indicators.stunting.affected,6);
  assert.match(o.warning,/overlapping releases/i);
  assert.doesNotMatch(JSON.stringify(o),/private-|referral|feeding|Rice|Group A|999/i);
  for(const pop of [outcome(9,5),outcome(12,4),outcome(12,8),outcome(12,0),outcome(12,12)]){
    assert.throws(()=>exportChildProgrammeAggregate(buildChildProgrammeReports({current:pop}),{confirmed:true}),/small cells/);
  }
});
test('mismatched reporting windows and plans cannot be combined',()=>{
  const r=buildChildProgrammeReports({current:outcome(),feeding:{...feeding,asOf:'2026-02-01'},followUp:{...followUp,asOf:'2026-02-01'},programme:{
    ...programme,production:[{...programme.production[0],programmeId:'other'}],
    procurement:{...programme.procurement,programmeId:'other'},
    byDate:[],operations:{...programme.operations,programmeId:'other'}
  }});
  assert.ok(!r.feeding&&!r.referral);
  assert.deepEqual(r.production.rows,[]);
  assert.deepEqual(r.procurement.rows,[]);
  assert.deepEqual(r.operations.rows,[]);
});
test('same-method non-overlapping periods; unavailable zero-denominator does not become 0%',()=>{
  const current=outcome(),older={...current,from:'2025-01-01',asOf:'2025-12-31'};
  const r=buildChildProgrammeReports({current,baseline:older});
  assert.ok(r.change.rows.every(x=>x.slice(1).join()==='50,50,0'));
  const empty=buildChildProgrammeReports({current:outcome(0,0)});
  assert.equal(empty.growth.rows[0][3],null);
});
test('renderer uses text nodes for user labels and Bengali accessible headings',()=>{
  class Node{constructor(tag){this.tag=tag;this.children=[];this.style={};}setAttribute(k,v){this[k]=v;}append(...e){this.children.push(...e);}}
  const doc={createElement:t=>new Node(t)};
  const withRecipe={...programme,reviewed:{...programme.reviewed,dishes:[{...programme.reviewed.dishes[0],recipe:'<script>alert(1)</script>'}]}};
  const root=renderChildProgrammeReportPanel({reports:buildChildProgrammeReports({programme:withRecipe}),lang:'bn',document:doc});
  const walk=x=>[x,...x.children.flatMap(walk)];
  const nodes=walk(root);
  assert.equal(nodes.find(n=>n.tag==='h3').textContent,'কর্মসূচির আলাদা রিপোর্ট');
  assert.ok(nodes.some(n=>n.tag==='td'&&n.textContent==='<script>alert(1)</script>'));
  assert.ok(nodes.some(n=>n.tag==='th'&&n.scope==='col'));
  assert.ok(!nodes.some(n=>n.tag==='script'));
});
