import {NATIONAL_CONTEXT,MONITORING_SOURCES,compareChildOutcomes} from './child-monitoring-core.js';
import {IYCF_RULES} from './child-iycf-core.js';

const ind = {
  stunting:['Stunting','খর্বতা'], wasting:['Wasting','কৃশতা'],
  underweight:['Underweight','বয়সের তুলনায় কম ওজন']
};
const ids=Object.keys(ind);
const txt=(en,bn)=>[en,bn];
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const num=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
const signed=n=>typeof n==='number'&&Number.isFinite(n)?n:null;
const pct=(n,d)=>Number.isSafeInteger(n)&&Number.isSafeInteger(d)&&d>0&&n>=0&&n<=d?100*n/d:null;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x?x:null;
const name=s=>typeof s==='string'?s.slice(0,200):null;
const knownSlots={breakfast:txt('Breakfast','সকাল'),lunch:txt('Lunch','দুপুর'),snack:txt('Snack','নাশতা'),dinner:txt('Dinner','রাত')};
const part=(title,columns,rows,note,source=null)=>({title,columns,rows,note,source});
const observed=txt('Local observations only; not a representative survey or causal effect.','শুধু স্থানীয় পর্যবেক্ষণ; প্রতিনিধিত্বমূলক জরিপ বা কারণের প্রমাণ নয়।');
const planned=txt('Reviewed plan, not evidence of food served, intake or stock movement.','পর্যালোচিত পরিকল্পনা; বাস্তব পরিবেশন, খাওয়া বা মজুতের লেনদেনের প্রমাণ নয়।');
const cg=txt('Count','সংখ্যা');
const med=txt('Indicator','সূচক');
const day=txt('Date','তারিখ');
const dish=txt('Dish','পদ');
const slot=txt('Meal','বেলা');
const kg=txt('Planned cooked kg','পরিকল্পিত রান্না কেজি');
const issued=new WeakMap();
const within=(r,a)=>r?.from===a?.from&&r?.asOf===a?.asOf;
const pair=x=>Array.isArray(x)&&x.length===2?x:null;
const pairLabel=v=>pair(v)??(v?.en&&v?.bn?[v.en,v.bn]:null);
const yw=(x)=>date(x?.from)&&date(x?.asOf)&&x.from<=x.asOf;

export function buildChildProgrammeReports({current,baseline,feeding,followUp,programme}={}){
  const reports={};
  let exportData=null;
  if(current?.kind==='local-unweighted-observed'&&yw(current)){
    const basis=txt('Assessed children (one latest encounter per child)','মূল্যায়িত শিশু (প্রতি শিশুর একটি সর্বশেষ মূল্যায়ন)');
    const distinct=count(current.uniqueChildrenAssessed);
    const metrics=ids.map(k=>{
      const o=current.indicators?.[k];
      return {id:k,valid:count(o?.valid),affected:count(o?.affected),excluded:count(o?.excluded),severe:count(o?.severe)};
    });
    reports.growth=part(txt('Growth screening outcomes','বৃদ্ধি স্ক্রিনিংয়ের ফল'),[med,txt('Valid','গ্রহণযোগ্য'),txt('Affected','সমস্যা দেখা গেছে'),txt('Observed %','পর্যবেক্ষিত %'),txt('Severe','তীব্র'),txt('Excluded','বাদ')],
      metrics.map(m=>[ind[m.id],m.valid,m.affected,pct(m.affected,m.valid),m.severe,m.excluded]),observed,MONITORING_SOURCES.method.url);
    const c=current.concurrent;
    reports.concurrent=part(txt('Overlapping anthropometric findings','একাধিক বৃদ্ধিজনিত সংকেত'),[med,cg],[
      [txt('Affected on at least one known indicator','জানা অন্তত একটি সূচকে সমস্যা'),count(c?.knownAffectedAtLeastOne)],
      [txt('Both stunting and wasting observed','খর্বতা ও কৃশতা একসঙ্গে দেখা গেছে'),count(c?.concurrentStuntingWasting)],
      [txt('Valid results on all three indicators','তিন সূচকেই গ্রহণযোগ্য ফল'),count(c?.validForAllThree)],
      [txt('Any affected among children valid on all three','তিনটিতেই গ্রহণযোগ্য ফলের মধ্যে অন্তত একটিতে সমস্যা'),count(c?.fullyObservedWithAnyDeficit)]
    ],txt('Categories overlap and cannot be added. Missing measurements are not normal results.','এক শিশু একাধিক শ্রেণিতে থাকতে পারে; সংখ্যা যোগ করবেন না। অনুপস্থিত মাপ স্বাভাবিক ফল নয়।'));
    reports.quality=part(txt('Assessment data quality','মূল্যায়নের তথ্যমান'),[med,cg],[
      [basis,distinct],[txt('Assessment encounters','মূল্যায়ন ভিজিট'),count(current.encounters)],
      [txt('Age unknown','বয়স অজানা'),count(current.ageUnknown)],
      [txt('Outside age band','বয়সসীমার বাইরে'),count(current.outsideAgeBand)],
      [txt('Ambiguous latest encounter','সর্বশেষ মূল্যায়ন অস্পষ্ট'),count(current.ambiguousEncounter)],
      [txt('Invalid records detected','অগ্রহণযোগ্য রেকর্ড পাওয়া গেছে'),count(current.invalidRecords)]
    ],txt('These are data quality signals, not outcomes.','এগুলো তথ্যমানের সংকেত, পুষ্টির ফল নয়।'));
    const change=compareChildOutcomes(baseline,current);
    reports.change=part(txt('Descriptive change over time','সময়ের সঙ্গে বর্ণনামূলক পরিবর্তন'),[med,txt('Baseline %','বেসলাইন %'),txt('Current %','বর্তমান %'),txt('Change (pp)','পরিবর্তন (শতাংশ-পয়েন্ট)')],change.comparable?metrics.map(m=>{
      const b=baseline.indicators?.[m.id];return [ind[m.id],pct(count(b?.affected),count(b?.valid)),pct(m.affected,m.valid),signed(change.deltas[m.id])];
    }):[],txt('Needs comparable, non-overlapping periods with the same method, reference and scope. A difference is not evidence of programme impact.','একই পদ্ধতি, রেফারেন্স ও পরিধির আলাদা সময়সীমা প্রয়োজন। পার্থক্য কর্মসূচির প্রভাব প্রমাণ করে না।'));
    exportData={from:current.from,asOf:current.asOf,distinct,metrics};
  }
  if(feeding?.kind==='local-iycf-descriptive'&&yw(feeding)&&(!current||within(feeding,current))){
    reports.feeding=part(txt('Observed feeding indicators','প্রকৃত খাওয়ানোর সূচক'),[med,txt('Known responses','জানা উত্তর'),txt('Criterion present','মানদণ্ড মিলে'),txt('Observed %','পর্যবেক্ষিত %'),txt('Missing / incomplete recall','অনুপস্থিত / অসম্পূর্ণ খাওয়ার তথ্য'),txt('Other unresolved','অন্য অনির্ধারিত')],Object.entries(IYCF_RULES).filter(([k])=>feeding.indicators?.[k]).map(([k,rule])=>{
      const d=feeding.indicators[k].local;
      const recall=count(d?.missingActualRecall)===null||count(d?.insufficientRecall)===null?null:d.missingActualRecall+d.insufficientRecall;
      const other=count(d?.ambiguousLatestRecall)===null||count(d?.unknownBreastfeedingEligibility)===null?null:d.ambiguousLatestRecall+d.unknownBreastfeedingEligibility;
      return [pairLabel(rule.label)??k,count(d?.denominator),count(d?.criterionPresent),pct(count(d?.criterionPresent),count(d?.denominator)),recall,other];
    }),txt('Actual prior-day/night recall; known responses only. Menus cannot supply recall data.','আগের দিন ও রাতের প্রকৃত খাওয়ার তথ্য; শুধু জানা উত্তর। মেনু থেকে এই তথ্য ধরা হয় না।'),'https://www.who.int/publications/i/item/9789240018389');
  }
  if(followUp?.kind==='local-process-indicators'&&yw(followUp)&&(!current||within(followUp,current))){
    const f=followUp;
    reports.referral=part(txt('Referral and reassessment coverage','রেফারাল ও পুনর্মূল্যায়নের হার'),[med,txt('Value','মান')],[
      [txt('Referrals recorded','নথিভুক্ত রেফারাল'),count(f.generated)], [txt('Attendance recorded','উপস্থিতি নথিভুক্ত'),count(f.completed)],
      [txt('Follow-ups due','পুনর্মূল্যায়ন নির্ধারিত'),count(f.followUpsDue)],[txt('Linked reassessments completed','সংযুক্ত পুনর্মূল্যায়ন সম্পন্ন'),count(f.followUpsCompleted)],
      [txt('Linked reassessment coverage (%)','সংযুক্ত পুনর্মূল্যায়নের হার (%)'),pct(count(f.followUpsCompleted),count(f.followUpsDue))],
      [txt('Follow-up date missing for new referrals','নতুন রেফারালে ফলোআপের তারিখ নেই'),count(f.followUpDateMissing)]
    ],txt('Process figures only. Attendance is not evidence of treatment or recovery.','শুধু প্রক্রিয়ার হিসাব। উপস্থিতি চিকিৎসা বা সুস্থতার প্রমাণ নয়।'));
  }
  const national=NATIONAL_CONTEXT.observed;
  reports.national=part(txt('Published national survey context','প্রকাশিত জাতীয় জরিপের প্রেক্ষাপট'),[med,txt('National survey %','জাতীয় জরিপ %'),txt('Survey denominator','জরিপের অন্তর্ভুক্ত সংখ্যা')],ids.map(k=>[ind[k],national.indicators[k].percent,national.indicators[k].n]),
    txt('Bangladesh MICS 2025, final Table TC.8.1. The local programme is not directly comparable with this survey.','বাংলাদেশ MICS ২০২৫, চূড়ান্ত সারণি TC.8.1। স্থানীয় কর্মসূচির সঙ্গে এই জরিপ সরাসরি তুলনীয় নয়।'),national.url);
  const p=programme;
  if(p?.reviewed?.kind==='child-programme-reviewed'){
    reports.menu=part(txt('Reviewed menu and portions','পর্যালোচিত মেনু ও পরিবেশন'),[day,slot,dish,txt('Cohort','শিশু দল'),txt('Planned count','পরিকল্পিত সংখ্যা'),txt('Cooked g / child','রান্না গ্রাম / শিশু'),txt('Planned kcal / child','পরিকল্পিত কিলোক্যালরি / শিশু')],
      (p.reviewed.dishes??[]).map(r=>[date(r.date),knownSlots[r.slot]??null,name(r.recipe),name(r.group),count(r.count),num(r.grams),num(r.energy)]),planned);
    const production=Array.isArray(p.production)?p.production:[];
    const productionRows=production.filter(r=>r.programmeId===p.reviewed.programmeId).map(r=>[date(r.date),knownSlots[r.slot]??null,name(r.recipe),num(r.plannedProductionG)===null?null:r.plannedProductionG/1000]);
    reports.production=part(txt('Production plan','রান্নার পরিকল্পনা'),[day,slot,dish,kg],productionRows,planned);
    const fromProc=q=>(q?.rows??[]).map(r=>[date(q.start),date(q.end),name(r.name),num(r.edibleKg),num(r.grossKg)]);
    const validRange=q=>q?.programmeId===p.reviewed.programmeId&&date(q.start)&&date(q.end)&&q.start<=q.end;
    const procurement=(p.byDate??[]).filter(validRange).flatMap(fromProc).map(r=>[txt('Day','দিন'),...r]);
    const total=validRange(p.procurement)?fromProc(p.procurement).map(r=>[txt('Total','মোট'),...r]):[];
    reports.procurement=part(txt('Procurement quantities','কেনাকাটার পরিমাণ'),[txt('Scope','পরিধি'),txt('From','শুরু'),txt('To','শেষ'),txt('Ingredient','উপকরণ'),txt('Edible kg','খাওয়ার অংশ কেজি'),txt('Purchase kg','কেনার ওজন কেজি')],[...total,...procurement],
      txt('Day and whole-plan totals overlap; do not sum them together. Unknown purchase amounts stay blank.','দিনের ও পুরো পরিকল্পনার মোট একসঙ্গে যোগ করবেন না। অজানা কেনার ওজন ফাঁকা থাকবে।'));
    const op=p.operations;
    const actual=op?.kind==='child-operations-aggregate'&&op.programmeId===p.reviewed.programmeId?op.rows??[]:[];
    reports.operations=part(txt('Measured production and meals','রান্না ও খাওয়ার বাস্তব মাপ'),[day,slot,dish,txt('Produced g','রান্না গ্রাম'),txt('Served g','পরিবেশন গ্রাম'),txt('Consumed g','খাওয়া গ্রাম')],
      actual.map(r=>[date(r.date),knownSlots[r.slot]??null,name(r.recipe),num(r.measured?.producedG),num(r.measured?.servedG),num(r.measured?.consumedG)]),
      txt('Measurements describe aggregate dishes, not individual consumption or unique reach. Blank means not measured; zero is a recorded zero.','এগুলো পদের মোট মাপ, কোনো শিশুর ব্যক্তিগত খাওয়া বা আলাদা শিশু-সংখ্যা নয়। ফাঁকা মানে মাপ নেই; ০ মানে মাপা শূন্য।'));
  }
  issued.set(reports,exportData);
  return reports;
}

export function exportChildProgrammeAggregate(reports,{confirmed=false}={}){
  if(confirmed!==true)throw Error('Explicit aggregate export confirmation is required.');
  const v=issued.get(reports);
  // Conservative whole-export gate: do not release exact zeros, totals with small
  // complement, missingness or an excluded reason that could expose an individual.
  if(!v||v.distinct===null||v.distinct<10||v.metrics.some(m=>{
    const {valid,affected,excluded}=m;
    return [valid,affected,excluded].includes(null)||valid<10||affected<5||valid-affected<5||
      valid+excluded>v.distinct||(excluded!==0&&excluded<5);
  }))throw Error('Export withheld due to insufficient aggregate data or small cells.');
  return {
    schema:1,kind:'unweighted-local-growth-aggregate',from:v.from,asOf:v.asOf,
    representativeEstimate:false,causalEffect:false,
    indicators:Object.fromEntries(v.metrics.map(({id,valid,affected})=>[id,{valid,affected,percent:pct(affected,valid)}])),
    warning:'Small-cell rules mitigate some risks; overlapping releases can still permit re-identification. Review before sharing.'
  };
}

export function renderChildProgrammeReportPanel({reports,lang='en',document:doc=globalThis.document}={}){
  if(!issued.has(reports)||!doc)throw Error('Build child programme reports first.');
  const n=(tag,text)=>{const e=doc.createElement(tag);if(text!=null)e.textContent=text;return e;};
  const language=lang==='bn'?1:0;
  const format=new Intl.NumberFormat(language?'bn-BD':'en',{maximumFractionDigits:2});
  const l=(v)=>pair(v)?.[language]??(typeof v==='number'?format.format(v):v??'—');
  const root=n('section');
  root.className='cn-box';
  root.append(n('h3',l(txt('Standalone programme reports','কর্মসূচির আলাদা রিপোর্ট'))));
  for(const [id,v] of Object.entries(reports)){
    const box=n('details');box.className='cn-box';box.setAttribute('data-child-report',id);
    box.append(n('summary',l(v.title)),n('p',l(v.note)));
    if(v.source){const a=n('a',l(txt('Read original source','মূল উৎস দেখুন')));a.href=v.source;a.rel='noopener noreferrer';a.target='_blank';box.append(a);}
    if(!v.rows.length)box.append(n('p',l(txt('No report data available.','রিপোর্টের তথ্য পাওয়া যায়নি।'))));
    else {
      const wrap=n('div');wrap.style.overflowX='auto';
      const table=n('table'),thead=n('thead'),head=n('tr'),body=n('tbody');
      for(const c of v.columns){const th=n('th',l(c));th.scope='col';head.append(th);}
      thead.append(head);table.append(thead);
      for(const r of v.rows){const tr=n('tr');for(const c of r)tr.append(n('td',l(c)));body.append(tr);}
      table.append(body);wrap.append(table);box.append(wrap);
    }
    root.append(box);
  }
  return root;
}
