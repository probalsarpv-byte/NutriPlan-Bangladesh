// Descriptive comparison only. This module does not classify growth faltering,
// calculate velocity, infer recovery, or override a referral.
import {childAge,parseChildDate} from './child-age-core.js';

const day=86400000;
const unavailable=(status,base={})=>({status,...base,metrics:[]});
const positive=x=>Number.isFinite(x)&&x>0;

export function compareRecentChildMeasurements(rows,{getAnthro,today}={}){
 if(!Array.isArray(rows)||rows.length<2)return unavailable('two-visits-required');
 if(typeof getAnthro!=='function'||rows.some(x=>!x?.childId||x.childId!==rows[0]?.childId||!parseChildDate(x.assessmentDate)))return unavailable('inconsistent-records');
 const sorted=[...rows].sort((a,b)=>b.assessmentDate.localeCompare(a.assessmentDate));
 const [latest,earlier]=sorted;
 // No arbitrary choice within a day and no fallback past the latest visits.
 if(latest.assessmentDate===earlier.assessmentDate||earlier.assessmentDate===sorted[2]?.assessmentDate)return unavailable('ambiguous-dates');
 const days=(parseChildDate(latest.assessmentDate).stamp-parseChildDate(earlier.assessmentDate).stamp)/day;
 const base={from:earlier.assessmentDate,to:latest.assessmentDate,days};
 const ageA=childAge(earlier,{today}),ageB=childAge(latest,{today});
 if(ageA.status!=='exact'||ageB.status!=='exact'||ageB.ageDays-ageA.ageDays!==days||
    earlier.dateOfBirth!==latest.dateOfBirth||!['f','m'].includes(earlier.sex)||earlier.sex!==latest.sex)
   return unavailable('age-or-identity-unconfirmed',base);
 const a=getAnthro(earlier),b=getAnthro(latest);
 if(!a||!b)return unavailable('reference-unavailable',base);
 if(!['who-2006','who-2007'].includes(a.referenceId)||a.referenceId!==b.referenceId)
   return unavailable('reference-changed',base);
 const metrics=[];
 const add=(key,field,available,reason)=>{
   const start=earlier[field],end=latest[field];
   metrics.push(available&&positive(start)&&positive(end)
    ?{key,from:start,to:end,difference:end-start,reason:null}
    :{key,from:null,to:null,difference:null,reason});
 };
 const bothValid=key=>a.scores?.[key]?.quality==='valid'&&b.scores?.[key]?.quality==='valid';
 const noOedema=earlier.oedema==='no'&&latest.oedema==='no';
 add('weight','weightKg',noOedema&&bothValid('waz'),noOedema?'not-validated':'oedema-status');
 const samePosition=['length','height'].includes(earlier.position)&&earlier.position===latest.position;
 add('linear','heightCm',samePosition&&bothValid('haz'),samePosition?'not-validated':'position-changed');
 return {status:'compared',...base,metrics};
}

// Equal, zero-based scale for two observed values of the same measure. Bars
// represent the recorded visits only; their spacing is categorical, not time.
function observedPairChart(doc,measurement,{label,fromDate,toDate,t,nf}){
 const figure=doc.createElement('figure');
 figure.setAttribute('data-child-growth-pair-chart',measurement.key);
 const before=t('Earlier','আগের'),after=t('Latest','সর্বশেষ');
 const svgNS='http://www.w3.org/2000/svg';
 const node=(tag,attributes={},text=null)=>{
  const item=doc.createElementNS(svgNS,tag);
  for(const [k,v] of Object.entries(attributes))item.setAttribute(k,String(v));
  if(text!==null)item.textContent=text;
  return item;
 };
 const svg=node('svg',{viewBox:'0 0 320 176',width:'100%',role:'img','aria-label':
  label+': '+before+' '+fromDate+' '+nf.format(measurement.from)+', '+after+' '+toDate+' '+nf.format(measurement.to)});
 const top=Math.max(measurement.from,measurement.to)*1.22;
 const base=130,margin=23,height=value=>100*value/top;
 svg.append(node('line',{x1:margin,y1:base,x2:320-margin,y2:base,stroke:'currentColor',opacity:0.65}),node('text',{x:margin-3,y:base+3,'text-anchor':'end',fill:'currentColor','font-size':11},nf.format(0)));
 for(const [i,[title,value,visitDate]] of [[before,measurement.from,fromDate],[after,measurement.to,toDate]].entries()){
  const x=i===0?95:225,bar=height(value),y=base-bar;
  svg.append(node('rect',{x:x-27,y,width:54,height:bar,rx:3,stroke:'currentColor','stroke-width':2,
   fill:i===0?'none':'var(--cn-blue, #2563eb)','data-observation':i===0?'earlier':'latest'}),
   node('text',{x,y:y-7,'text-anchor':'middle',fill:'currentColor','font-size':14},nf.format(value)),
   node('text',{x,y:148,'text-anchor':'middle',fill:'currentColor','font-size':13},title),
   node('text',{x,y:165,'text-anchor':'middle',fill:'currentColor','font-size':12},visitDate));
 }
 const cap=doc.createElement('figcaption');cap.textContent=label;
 figure.append(cap,svg);return figure;
}

export function childGrowthComparisonPanel(result,{language='en',title=null,document:doc=globalThis.document}={}){
 const t=(en,bn)=>language==='bn'?bn:en;
 const n=(tag,text)=>{const el=doc.createElement(tag);if(text!=null)el.textContent=text;return el;};
 const nf=new Intl.NumberFormat(language==='bn'?'bn-BD':'en',{maximumFractionDigits:2});
 const delta=new Intl.NumberFormat(language==='bn'?'bn-BD':'en',{maximumFractionDigits:2,signDisplay:'exceptZero'});
 const panel=n('section');panel.className='cn-box';
 panel.setAttribute('data-child-growth-comparison','');
 panel.append(n('h3',title??t('Comparison of the two most recent visits','সর্বশেষ দুই মূল্যায়নের তুলনা')));
 const status={
  'two-visits-required':t('Two dated visits are needed.','তুলনা করতে তারিখসহ দুটি মূল্যায়ন প্রয়োজন।'),
  'inconsistent-records':t('Record details do not support a comparison.','রেকর্ডের তথ্য দিয়ে তুলনা করা যাচ্ছে না।'),
  'ambiguous-dates':t('Multiple assessments share one of these dates. Check the original records before comparing.','একই তারিখে একাধিক মূল্যায়ন আছে। তুলনার আগে মূল রেকর্ড যাচাই করুন।'),
  'age-or-identity-unconfirmed':t('Exact age and consistent growth-reference details are needed at both visits.','দুই মূল্যায়নেই সঠিক বয়স ও একই বৃদ্ধি-রেফারেন্স তথ্য প্রয়োজন।'),
  'reference-unavailable':t('Reference results are unavailable.','রেফারেন্সের ফল পাওয়া যায়নি।'),
  'reference-changed':t('No automatic comparison is shown across separate WHO reference ranges.','আলাদা WHO রেফারেন্সের সীমা অতিক্রম করলে স্বয়ংক্রিয় তুলনা দেখানো হয় না।')
 };
 if(result.from)panel.append(n('p',result.from+' → '+result.to+' · '+nf.format(result.days)+' '+t('days apart','দিনের ব্যবধান')));
 if(result.status!=='compared')panel.append(n('p',status[result.status]??status['inconsistent-records']));
 else{
  const labels={weight:t('Recorded weight (kg)','নথিভুক্ত ওজন (কেজি)'),linear:t('Recorded length or height (cm)','নথিভুক্ত দৈর্ঘ্য বা উচ্চতা (সেমি)')};
  const reasons={
   'oedema-status':t('Oedema present or not recorded','ফোলা আছে বা ফোলার তথ্য নেই'),
   'position-changed':t('Measurement position differs or is missing','মাপার ভঙ্গি আলাদা বা অজানা'),
   'not-validated':t('One or both measurements could not be validated','একটি বা উভয় মাপ যাচাই করা যায়নি')
  };
  const wrap=n('div');wrap.className='cn-scroll';
  const table=n('table');table.className='cn-table';
  const head=n('thead'),header=n('tr'),body=n('tbody');
  for(const label of [t('Measurement','মাপ'),t('Earlier','আগের'),t('Latest','সর্বশেষ'),t('Difference / why not compared','পার্থক্য / তুলনা না করার কারণ')]){
   const th=n('th',label);th.scope='col';header.append(th);
  }
  head.append(header);
  for(const m of result.metrics){
   const tr=n('tr'),th=n('th',labels[m.key]);th.scope='row';tr.append(th);
   const d=Math.round(m.difference*100)/100;
   for(const value of [m.from==null?'—':nf.format(m.from),m.to==null?'—':nf.format(m.to),
      m.difference==null?reasons[m.reason]:delta.format(d)])tr.append(n('td',value));
   body.append(tr);
  }
  table.append(head,body);wrap.append(table);panel.append(wrap);
  const chartMetrics=result.metrics.filter(m=>Object.hasOwn(labels,m.key)&&m.reason===null&&positive(m.from)&&positive(m.to));
  if(chartMetrics.length){
   const charts=n('div');charts.className='cn-fields';charts.setAttribute('data-child-growth-pair-charts','');
   for(const m of chartMetrics)charts.append(observedPairChart(doc,m,{label:labels[m.key],fromDate:result.from,toDate:result.to,t,nf}));
   panel.append(n('h4',t('Recorded measurements by visit','মূল্যায়নভিত্তিক নথিভুক্ত মাপ')),charts);
  }
 }
 panel.append(n('p',t('These differences describe recorded measurements only. They do not diagnose growth faltering or show recovery. Use the assessment and referral guidance separately; ask a trained health worker to review any concern.','এই পার্থক্য শুধু নথিভুক্ত মাপের পরিবর্তন দেখায়। এটি বৃদ্ধি ব্যাহত হওয়া নির্ণয় করে না বা সুস্থতা নিশ্চিত করে না। মূল্যায়ন ও রেফারাল আলাদাভাবে দেখুন; উদ্বেগ থাকলে প্রশিক্ষিত স্বাস্থ্যকর্মীর পর্যালোচনা নিন।')));
 return panel;
}
