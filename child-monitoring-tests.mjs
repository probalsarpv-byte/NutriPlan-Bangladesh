import * as core from './child-monitoring-core.js';

function run({summarizeChildOutcomes,compareChildOutcomes,summarizeChildFollowUp,NATIONAL_CONTEXT,MONITORING_SOURCES}){
  let assertions=0;
  function eq(a,b,msg){
    if(JSON.stringify(a)!==JSON.stringify(b))throw Error(msg+': '+JSON.stringify(a)+' vs '+JSON.stringify(b));
    assertions++;
  }
  function throws(fn,msg){try{fn();}catch(e){assertions++;return;}throw Error(msg);}
  const good=z=>({status:'valid',z});
  const row=(id,childId,date,scores,o={})=>({id,childId,assessmentDate:date,completedMonths:12,scores,...o});
  const inputs=[
    row('1','A','2026-03-01',[0,0,0]),
    row('2','A','2026-04-01',[-3,-3.1,-2]),
    row('future','A','2026-05-01',[0,0,0]),
    row('3','B','2026-03-02',[-1,-1,-1],{oedema:true}),
    row('4','C','2026-03-08',[null,9,-3.1]),
    row('5','D','2026-03-11',[0,0,0],{completedMonths:60}),
    row('6','E','2026-04-04',[0,0,0],{completedMonths:null}),
    row('7','F','2026-04-02',[0,0,0]),
    row('8','F','2026-04-02',[-6,-6,-6]),
    row('9','G','2026-04-03',[0,0,0],{ref:'other'}),
    row('10','H','2026-04-03',[0,0,0],{synthetic:true}),
    row('11','I','2026-04-03',[0,0,0],{deleted:true}),
    row('bad','J','2026-04-31',[0,0,0])
  ];
  const opts={from:'2026-03-01',asOf:'2026-04-30',referenceVersion:'official-v1',
    getAge:r=>({completedMonths:r.completedMonths,reliable:r.reliable!==false}),
    getIndicators:r=>({referenceVersion:r.ref??'official-v1',indicators:{stunting:r.scores[0]==null?null:good(r.scores[0]),wasting:r.scores[1]===9?{status:'implausible'}:good(r.scores[1]),underweight:good(r.scores[2])}})};
  const summary=summarizeChildOutcomes({...opts,assessments:inputs});
  eq(summary.uniqueChildrenAssessed,7,'distinct children');
  eq(summary.encounters,9,'assessment encounters');
  eq(summary.inAgeBand,4,'reliable known under five');
  eq(summary.outsideAgeBand,1,'exactly 60 months excluded');
  eq(summary.ageUnknown,1,'age unknown');
  eq(summary.ambiguousEncounter,1,'same-day conflicting encounters');
  eq(summary.invalidRecords,1,'invalid date');
  eq(summary.indicators.stunting.valid,2,'indicator-specific numerator and denominator');
  eq(summary.indicators.stunting.observedPercent,50,'stunting percent');
  eq(summary.indicators.stunting.severe,0,'-3 not below -3');
  eq(summary.indicators.wasting.observedPercent,100,'wasting denominator only eligible weight-for-size');
  eq(summary.indicators.wasting.severe,1,'below -3 severe');
  eq(summary.indicators.underweight.observedPercent,50,'-2 not below -2');
  eq(summary.indicators.wasting.excludedReasons.oedema,1,'oedema suppresses weight index');
  eq(summary.indicators.wasting.excludedReasons.implausible,1,'BIV excluded');
  eq(summary.indicators.underweight.excludedReasons.referenceUnavailable,1,'wrong reference version excluded');
  eq(summary.indicators.stunting.excludedReasons.missing,1,'missing not zero');
  eq(summary.concurrent.knownAffectedAtLeastOne,2,'unique known affected');
  eq(summary.concurrent.concurrentStuntingWasting,1,'concurrent deficit independent of underweight');
  eq(summary.concurrent.patternsAmongFullyObserved['stunting+wasting'],1,'joint pattern only valid for all');
  eq(summary.concurrent.validForAllThree,1,'concurrent denominator');
  eq(summary.registeredInSelection,null,'not inferred from encounters');
  eq(summary.causalEffect,false,'never causal');
  eq(JSON.stringify(summary).includes('"A"'),false,'no local identifiers in output');
  eq(summarizeChildOutcomes({...opts,assessments:[]}).indicators.stunting.observedPercent,null,'no valid assessments gives null');
  const older=row('before','K','2026-03-01',[-2.5,-2.5,-2.5]);
  const laterBlank=row('last','K','2026-03-02',[null,0,0]);
  eq(summarizeChildOutcomes({...opts,assessments:[older,laterBlank]}).indicators.stunting.observedPercent,null,'does not cherry pick a valid earlier visit');
  eq(summarizeChildOutcomes({...opts,assessments:inputs,childIds:['A','A','unknown'],scopeId:'org-1'}).registeredInSelection,2,'cohort IDs deduped');
  throws(()=>summarizeChildOutcomes({...opts,assessments:inputs,childIds:['A']}),'cohort scope must be named');
  throws(()=>summarizeChildOutcomes({...opts,assessments:[older,older]}),'duplicate encounter cannot count twice');
  throws(()=>summarizeChildOutcomes({...opts,assessments:[],asOf:'2026-02-29'}),'invalid calendar date is not normalized');
  const base=summarizeChildOutcomes({...opts,assessments:[row('f','A','2026-02-28',[0,0,0])],from:'2026-01-01',asOf:'2026-02-28'});
  eq(compareChildOutcomes(base,summary).deltas.stunting,50,'difference is percentage points');
  eq(compareChildOutcomes(summary,summary).deltas.stunting,null,'overlapping windows do not compare');
  eq(compareChildOutcomes({...base,referenceVersion:'changed'},summary).comparable,false,'reference changes inhibit comparison');
  eq(compareChildOutcomes({...base,scopeId:'different'},summary).comparable,false,'scope changes inhibit comparison');
  const referrals=summarizeChildFollowUp({...opts,referrals:[
    {id:'R1',childId:'A',referralDate:'2026-03-01',status:'completed',completedOn:'2026-03-04',followUpDate:'2026-03-15',followUpStatus:'completed',followedUpOn:'2026-03-11'},
    {id:'R2',childId:'A',referralDate:'2026-04-01',status:'completed',completedOn:'2026-04-31',followUpDate:'2026-06-01'},
    {id:'R3',childId:'B',referralDate:'2026-04-01',status:'completed'},
    {id:'R4',childId:'C',referralDate:'2026-02-05',status:'completed',completedOn:'2026-02-10',followUpDate:'2026-04-05',followUpStatus:'completed',followedUpOn:'2026-05-01'}
  ]});
  eq([referrals.generated,referrals.completed,referrals.childrenReferred],[3,1,2],'referral vs child counts and real dates');
  eq([referrals.followUpsDue,referrals.followUpsCompleted,referrals.followUpDateMissing,referrals.followUpCoveragePercent],[2,1,1,50],'carry-over due counts; future events and unknown due date separate');
  eq(NATIONAL_CONTEXT.observed.indicators.underweight.percent,23,'verified national survey');
  eq(NATIONAL_CONTEXT.summit.indicators.underweight.reported,24,'summit preserved separately');
  eq(NATIONAL_CONTEXT.summit.reviewStatus,'unverified-user-supplied-context','summit source status');
  eq(NATIONAL_CONTEXT.summit.operator,'<','strict targets');
  eq(MONITORING_SOURCES.method.id,'who-admin-2025-4.4','reference source');
  return assertions;
}
console.log(`PASS child monitoring: ${run(core)} assertions`);
