import {programmeMetrics} from './result-insights.js';
import {dhakaDateISO} from './completion-core.js';
import {programmeRequirements,validateSchedule,scheduleFromLegacy,PLANNING_PRESETS} from './programme-requirements-core.js';
import {MEALS,ALL_WEEKDAYS} from './unified-menu-core.js';
import {AGE_CATEGORIES,energyFor,stageIncrement,menarcheApplicable,menopauseApplicable,energyReferencePreview,supportsReferencePlan,canUseReferenceGroup,referenceAgeAnchor} from './energy-core.js';
import {FIELDS,GROUP_KEYS,STAGES,PREGNANCY_STAGES,LACTATION_STAGES,validateGuideline,validateGroup,calculate,groupRequirements} from './guideline-core.js';
import {parseCSV,csvText} from './core.js';
import {GENERAL_POPULATION_MIN_AGE,GENERAL_PRESCHOOL_SCOPE,GENERAL_POPULATION_SCOPE_ERROR,isHistoricalPopulation,assertGeneralPopulationScope,generalPopulationAgeChoices,hasOutOfScopeGeneralGroups,preserveHistoricalPopulation,readHistoricalPopulationArchive} from './general-population-scope.js';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data=null,report=null;const STORAGE='nutriplan-population-v2';const def=()=>({label:'Group 1',minAge:7,maxAge:9,sex:'mixed',count:1,stage:'base',iron:'',zinc:'',menarche:'unknown',energy:null,energySource:'',energyMode:'reference',menopause:'unknown'});
const option=(v,t,current)=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`;
const select=(k,options,v)=>`<select data-g="${k}">${options.map(([x,t])=>option(x,t,v)).join('')}</select>`;
const input=(k,v,attrs='')=>`<input data-g="${k}" value="${esc(v)}" ${attrs}>`;
const stageNames={
 base:'সাধারণ / General',
 preg1:'গর্ভাবস্থা: প্রথম ত্রৈমাসিক / Pregnancy T1',
 preg2:'গর্ভাবস্থা: দ্বিতীয় ত্রৈমাসিক / Pregnancy T2',
 preg3:'গর্ভাবস্থা: তৃতীয় ত্রৈমাসিক / Pregnancy T3',
 pregUnknown:'গর্ভাবস্থা: ত্রৈমাসিক অজানা / Pregnancy stage unknown',
 lac1:'স্তন্যদান: প্রথম ৬ মাস / Lactation first 6 months',
 lac2:'স্তন্যদান: পরের ৬ মাস / Lactation second 6 months',
 lacUnknown:'স্তন্যদান: ধাপ অজানা বা ১২ মাসের পর / Other lactation',
 overlap:'একই ব্যক্তি: গর্ভবতী ও স্তন্যদানকারী / Same person, both'
};
const stageOptions=stages=>stages.map(id=>[id,stageNames[id]]);
const adolescentRows=[
 ['a10','১০ বছর / Age 10',10,10,'unknown'],
 ['a11pre','১১–১৪: মাসিক শুরু হয়নি / Before first period',11,14,'pre'],
 ['a11post','১১–১৪: মাসিক শুরু হয়েছে / After first period',11,14,'post'],
 ['a11unknown','১১–১৪: মাসিক শুরু হয়েছে কি না জানা নেই / Unknown',11,14,'unknown'],
 ['a15','১৫–১৭ বছর / Ages 15–17',15,17,'unknown'],
 ['a18','১৮ বছর / Age 18',18,18,'unknown'],
 ['a19','১৯ বছর / Age 19',19,19,'unknown']
];
const cohortRows=()=>{
 const t=$('popCohortType').value;
 if(t==='adolescent')return adolescentRows;
 const codes=t==='overlap'?['overlap']:t==='maternal'?[...PREGNANCY_STAGES,...LACTATION_STAGES]:t==='pregnancy'?PREGNANCY_STAGES:LACTATION_STAGES;
 return codes.map(id=>{const inc=stageIncrement(id);return [id,stageNames[id]+(inc?` · +${inc.kcal} kcal/day`:''),null,null,'unknown'];});
};
function countInput(x){const value=x.value.trim()===''?0:Number(x.value);if(!Number.isSafeInteger(value)||value<0||value>10000000)throw Error('প্রতিটি সংখ্যা পূর্ণ ও শূন্য বা তার বেশি হতে হবে / Enter a whole nonnegative count.');return value;}
function refreshCohortTotal(){try{const n=[...$('popCohortCounts').querySelectorAll('[data-cohort-count]')].reduce((sum,x)=>sum+countInput(x),0);$('popCohortTotal').textContent='এই বাছাইয়ে মোট / Total selected: '+fmt(n);}catch(e){$('popCohortTotal').textContent=e.message;}}
function renderCohortBuilder(){
 const t=$('popCohortType').value,tween=t==='adolescent',both=t==='overlap';
 $('popCohortAge').hidden=tween;$('popCohortIron').hidden=!tween;$('popCohortOverlap').hidden=!both;
 $('popCohortCounts').innerHTML=cohortRows().map(([id,name])=>`<label>${esc(name)}<input aria-label="${esc(name+' · People')}" inputmode="numeric" type="number" min="0" max="10000000" step="1" placeholder="0" data-cohort-count="${id}"></label>`).join('');
 $('popCohortOverlap').innerHTML=both?`<label>গর্ভাবস্থার ত্রৈমাসিক / Trimester<select id="popOverlapPregnancy">${stageOptions(PREGNANCY_STAGES).map(([id,label])=>option(id,label,'pregUnknown')).join('')}</select></label><label>স্তন্যদানের ধাপ / Lactation stage<select id="popOverlapLactation">${stageOptions(LACTATION_STAGES).map(([id,label])=>option(id,label,'lacUnknown')).join('')}</select></label>`:'';
 $('popCohortHint').textContent=tween?'Annex 8.3-এ ১১–১৪ বছরে মাসিক শুরুর আগে/পরে আলাদা আয়রন মান আছে। অন্য বয়সে বয়সভিত্তিক রেফারেন্স দেখানো হয়, মাসিক হয়েছে ধরে নেওয়া হয় না।':both?'একই ব্যক্তির দুই অবস্থার জন্য NDG-তে যৌথ সূত্র নেই। দল যোগ করার পর একজনের দৈনিক kcal দিন; দুটি বৃদ্ধি যোগ হয় না।':'প্রতিটি সারির সংখ্যা আলাদা মানুষের। বয়সসীমা বা ধাপ ভিন্ন হলে যোগ করার পর দলটি সম্পাদনা করুন।';
 $('popCohortStatus').textContent='';refreshCohortTotal();
}
function addCohorts(){
 if(!data)throw Error('Guideline references not loaded.');
 const t=$('popCohortType').value,tween=t==='adolescent',both=t==='overlap';
 const inputs=new Map([...$('popCohortCounts').querySelectorAll('[data-cohort-count]')].map(x=>[x.dataset.cohortCount,countInput(x)]));
 const selected=cohortRows().filter(([id])=>inputs.get(id)>0);
 if(!selected.length)throw Error('অন্তত একটি দলে সংখ্যা দিন / Enter a count for at least one cohort.');
 const existing=[...$('popGroups').children],example=existing.length===1&&existing[0].dataset.initialExample==='1';
 if(existing.length-(example?1:0)+selected.length>30)throw Error('ক্যালেন্ডারে সর্বোচ্চ ৩০টি দল / Calendar supports up to 30 cohorts.');
 const taken=new Set(existing.map(el=>groupObject(el).label.trim().normalize('NFC').toLowerCase()));
 const unique=s=>{let n=s,i=2;while(taken.has(n.trim().normalize('NFC').toLowerCase()))n=s+' ('+(i++)+')';taken.add(n.trim().normalize('NFC').toLowerCase());return n;};
 const min=tween?null:parseNum($('popCohortMinAge').value),max=tween?null:parseNum($('popCohortMaxAge').value);
 if(!tween&&(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<10||max>120||min>max))throw Error('দলের প্রকৃত বয়সসীমা দিন / Enter actual minimum and maximum ages.');
 const groups=selected.map(([id,name,lo,hi,menarche])=>{
   const stage=tween?'base':id,args={...def(),label:unique(tween?'কিশোরী · '+name.split(' / ')[0]:stageNames[stage].split(' / ')[0]),sex:'F',count:inputs.get(id),minAge:tween?lo:min,maxAge:tween?hi:max,stage,menarche,iron:tween?$('popCohortIronValue').value:''};
   if(both){args.overlapPregnancy=$('popOverlapPregnancy').value;args.overlapLactation=$('popOverlapLactation').value;}
   const valid=validateGroup({...args,energyMode:"auto"});
   return {...valid,energyMode:supportsReferencePlan(valid)?"reference":"custom"};
 });
 if(example)existing[0].remove();
 groups.forEach(appendGroup);invalidate();
 for(const el of $('popCohortCounts').querySelectorAll('input'))el.value='';
 refreshCohortTotal();$('popCohortStatus').className='muted';$('popCohortStatus').textContent=`${groups.length}টি দল, ${groups.reduce((n,g)=>n+g.count,0)} জন যোগ হয়েছে। ${base!==null&&based<groups.length?'কিছু দলে ভিত্তি প্রযোজ্য নয়; সেগুলোর শক্তি অনির্ধারিত। ':''}বয়স ও চাহিদা দেখে Calculate চাপুন।`;
}

const field=(key,label,control,wide=false)=>`<label data-pop-field="${key}" ${wide?'class="wide"':''}><span>${label}</span>${control}</label>`;
const authoringAges=generalPopulationAgeChoices(AGE_CATEGORIES);
const categoryFor=g=>authoringAges.find(([,lo,hi])=>lo===Number(g.minAge)&&hi===Number(g.maxAge))?.[0]||'custom';
const manualBasis='User-entered daily planning energy per person.';
function editableEnergyGroup(g){
 const mode=g.energyMode||(g.energy==null||g.energy===''?'auto':'custom');
 if(mode==='reference'||mode==='custom')return {...g,energyMode:mode};
 if(mode==='baseline'||(mode==='auto'&&g.energyAverageAccepted&&g.minAge>=60&&g.sex!=='mixed')){
   const prior=energyFor({...g,energyMode:mode},g.minAge,g.sex);
   if(prior.range&&prior.range[0]===prior.range[1]){
     const energySource=(mode==='baseline'?'Previously saved per-person target. '+prior.notes.join(' '):'BD NDG 2025 p. 56 · previously accepted older-adult planning average.').slice(0,300);
     return {...g,energyMode:'custom',energy:prior.range[0],energySource,energyAverageAccepted:false};
   }
 }
 return {...g,energyMode:supportsReferencePlan(g)?'reference':'custom',energy:null,energySource:'',energyAverageAccepted:false};
}
function appendGroup(inputGroup){assertGeneralPopulationScope([inputGroup]);const g={...editableEnergyGroup(inputGroup),menopause:inputGroup.menopause||'unknown'};const div=document.createElement('div');div.className='pop-group';div.innerHTML=`<div class="pop-group-head"><strong>Population group</strong><button class="secondary" data-pop-remove aria-label="Remove group">Remove</button></div><div class="pop-grid">
${field('label','Group name',input('label',g.label,'maxlength="120"'),true)}
${field('count','Count (integer)',input('count',g.count,'type="number" min="1" max="10000000" step="1"'))}
${field('stage','জীবনপর্যায় / Life stage',select('stage',stageOptions(STAGES),g.stage),true)}
${field('category','Population category',`<select data-pop-category>${authoringAges.map(([id])=>option(id,id==='3-5'?'শিশু: ৩–৫ বছর / Children: 3–5 years':id+' years',categoryFor(g))).join('')}${option('custom','Custom age range',categoryFor(g))}</select>`)}
${field('minAge','Minimum age (completed years)',input('minAge',g.minAge,`type="number" min="${GENERAL_POPULATION_MIN_AGE}" max="120" step="1"`))}
${field('maxAge','Maximum age (completed years)',input('maxAge',g.maxAge,`type="number" min="${GENERAL_POPULATION_MIN_AGE}" max="120" step="1"`))}
${field('sex','Sex',select('sex',[['M','Male'],['F','Female'],['mixed','Mixed / unspecified']],g.sex))}
${field('overlapPregnancy','গর্ভাবস্থার ত্রৈমাসিক / Trimester',select('overlapPregnancy',stageOptions(PREGNANCY_STAGES),g.overlapPregnancy||'pregUnknown'))}
${field('overlapLactation','স্তন্যদানের ধাপ / Lactation stage',select('overlapLactation',stageOptions(LACTATION_STAGES),g.overlapLactation||'lacUnknown'))}
${field('menarche','প্রথম মাসিকের অবস্থা / First period status',select('menarche',[['unknown','জানা নেই বা মিশ্র / Unknown or mixed'],['pre','শুরু হয়নি / Before first period'],['post','শুরু হয়েছে / After first period']],g.menarche))}
${field('menopause','Menopause status (optional metadata)',select('menopause',[['unknown','Unknown / not applicable'],['pre','Premenopause'],['peri','Perimenopause'],['post','Postmenopause']],g.menopause))}
${field('energyMode','ক্যালোরি নির্ধারণ / Energy',select('energyMode',[['reference','ফিক্সড kcal হিসাব / Estimate fixed kcal'],['custom','জনপ্রতি দৈনিক kcal দিন / Enter kcal per person per day']],g.energyMode),true)}
${field('energy','একজনের দৈনিক ক্যালোরি / kcal per person per day',input('energy',g.energy,'type="number" min="0.01" max="10000" step="any"'))}
<div data-manual-daily class="wide muted" aria-live="polite" hidden></div><p data-maternal-scope class="wide muted" hidden></p>
${field('energySource','উৎস বা নোট (ঐচ্ছিক) / Source or note (optional)',input('energySource',g.energySource===manualBasis?'':g.energySource,'maxlength="300" placeholder="পরিকল্পনার উৎস / Planning source"'),true)}
<div data-energy-reference hidden class="wide energy-reference-panel"><p class="muted" data-energy-intro>কার্যকলাপ বেছে নিন। মিশ্র বয়স বা লিঙ্গের দলে প্রকৃত উপদল ব্যবহার করুন। প্রাপ্তবয়স্কদের জন্য প্রতিনিধিত্বমূলক গড় ওজন লাগে।</p><div class="actions" data-energy-band-options hidden><button type="button" class="secondary" data-energy-band="19-29">বয়স ১৯–২৯</button><button type="button" class="secondary" data-energy-band="30-50">বয়স ৩০–৫০</button></div><div data-energy-rows></div><button type="button" class="secondary" data-energy-add>উপদল যোগ করুন / Add subgroup</button><div class="actions"><button type="button" class="primary" data-energy-calc>ক্যালোরি হিসাব করুন / Calculate calories</button></div><div data-energy-reference-rows class="muted"></div><p data-energy-reference-result tabindex="-1" aria-live="polite" class="muted"></p><button type="button" class="secondary" hidden data-energy-split>আলাদা পরিকল্পনার দল বানান / Split into planning groups</button><label class="energy-approval"><input type="checkbox" data-energy-approval> হিসাব ও উপদল পর্যালোচনা করেছি; পরিকল্পনায় ব্যবহার করুন / Approve for planning</label></div><div class="wide muted" data-energy-preview aria-live="polite"></div>
<details class="wide"><summary>Advanced bioavailability settings</summary><div class="pop-grid">${field('iron','Iron bioavailability',select('iron',[['','Automatic reference range'],...['15','12','10','5'].map(x=>[x,x+'%'])],g.iron))}${field('zinc','Zinc bioavailability',select('zinc',[['','Automatic reference range'],['high','High'],['moderate','Moderate'],['low','Low']],g.zinc))}</div><p class="muted">Bioavailability depends on diet, not age alone. Automatic uses guideline scenario ranges.</p></details></div>`;$('popGroups').append(div);for(const r of (Array.isArray(g.energyStrata)?g.energyStrata:[]))appendEnergyRow(div,r);const approval=div.querySelector('[data-energy-approval]');approval.checked=g.energyReferenceApproved===true;approval.dataset.approvalKey=g.energyReferenceApprovalKey||'';updateBranch(div);}

function readEnergyRows(el){return [...el.querySelectorAll('[data-energy-row]')].map(row=>Object.fromEntries([...row.querySelectorAll('[data-energy-key]')].map(i=>[i.dataset.energyKey,i.value])));}
function normalizeEnergyRows(rows){
 if(typeof rows==='string')rows=rows.trim()?JSON.parse(rows):[];
 return Array.isArray(rows)?rows.map(r=>({age:parseNum(r.age),sex:r.sex,count:parseNum(r.count),activity:r.activity||'',weight:r.weight==null||String(r.weight).trim()===''?null:parseNum(r.weight),pal:r.pal==null||String(r.pal).trim()===''?null:parseNum(r.pal)})):[];
}
function groupObject(el){
 const x=Object.fromEntries([...el.querySelectorAll('[data-g]')].map(i=>[i.dataset.g,i.value]));
 if(x.energyMode==='reference'){
   x.energyStrata=readEnergyRows(el);
   const approval=el.querySelector('[data-energy-approval]');
   x.energyReferenceApproved=approval.checked;
   x.energyReferenceApprovalKey=approval.checked?approval.dataset.approvalKey:'';
 }
 return x;
}
function appendEnergyRow(el,r={}){
 const target=el.querySelector('[data-energy-rows]');
 if(target.children.length>=60)throw Error('Maximum 60 energy subgroups.');
 const row=document.createElement('div');row.dataset.energyRow='';row.className='energy-stratum';
 const input=(k,label,min,max,step)=>'<label><span>'+label+'</span><input data-energy-key="'+k+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(r[k]??'')+'"></label>';
 const select=(k,label,choices)=>'<label><span>'+label+'</span><select data-energy-key="'+k+'">'+choices.map(([v,t])=>option(v,t,r[k]||'')).join('')+'</select></label>';
 row.innerHTML=input('age','বয়স / Age',GENERAL_POPULATION_MIN_AGE,120,1)+select('sex','লিঙ্গ / Sex',[['','বাছুন / Select'],['F','মেয়ে / Female'],['M','ছেলে / Male']])+input('count','জন / People',1,10000000,1)+select('activity','দৈহিক কাজ / Activity',[['','বাছুন / Select'],['light','হালকা / Light'],['moderate','মধ্যম / Moderate'],['vigorous','বেশি / Vigorous']])+input('weight','গড় ওজন kg (১৮+) / Mean weight',30,200,'any')+'<details data-energy-pal><summary>উন্নত: PAL (ঐচ্ছিক)</summary>'+input('pal','PAL (১৮+, জানা থাকলে)',1.4,2.4,'any')+'</details>'+'<button type="button" class="secondary" data-energy-remove>বাদ দিন / Remove</button>';
 target.append(row);
}
function updateEnergyRows(el,g){
 const body=el.querySelector('[data-energy-rows]'),approval=el.querySelector('[data-energy-approval]'),message=el.querySelector('[data-energy-reference-result]');
 const anchor=referenceAgeAnchor(g),maternal=g.stage!=='base',countText=el.querySelector('[data-g="count"]').value;
 if(!body.children.length)appendEnergyRow(el,{age:anchor??'',sex:g.sex!=='mixed'?g.sex:'',count:anchor!==null&&g.sex!=='mixed'?countText:''});
 const exactEntry=body.children.length===1&&anchor!==null&&['M','F'].includes(g.sex);
 const simpleMother=maternal&&exactEntry;
 el.querySelector('[data-energy-band-options]').hidden=!(maternal&&g.minAge<30&&g.maxAge>=30);
 el.querySelector('[data-energy-intro]').textContent=simpleMother?
  stageNames[g.stage]+' · '+(g.minAge===g.maxAge?g.minAge:g.minAge+'–'+g.maxAge)+' বছর · নারী · '+(countText||'—')+' জন। শুধু স্বাভাবিক অবস্থার গড় ওজন এবং সাধারণ কার্যকলাপ দিন। ধাপের বাড়তি ক্যালোরি নিজে থেকেই যোগ হবে।':
  maternal&&g.minAge<30&&g.maxAge>=30?'এই দলে FAO-এর দুইটি বয়সের সূত্র পড়ে। ১৯–২৯ বা ৩০–৫০ বাছুন, অথবা আলাদা বয়সভিত্তিক উপদল দিন।':
  'কার্যকলাপ বেছে নিন। মিশ্র বয়স বা লিঙ্গের দলে প্রকৃত উপদল ব্যবহার করুন। প্রাপ্তবয়স্কদের জন্য প্রতিনিধিত্বমূলক গড় ওজন লাগে।';
 for(const row of body.children){
  for(const key of ['age','sex','count']){
   const field=row.querySelector('[data-energy-key="'+key+'"]');
   field.disabled=exactEntry;field.closest('label').hidden=simpleMother;
   if(exactEntry)field.value=key==='age'?anchor:key==='sex'?g.sex:countText;
  }
  const weightLabel=row.querySelector('[data-energy-key="weight"]').closest('label').querySelector('span');
  weightLabel.textContent=maternal?'মাতৃত্বের আগের স্বাভাবিক গড় ওজন (kg) / Baseline mean weight':'গড় ওজন kg (১৮+) / Mean weight';
  row.querySelector('[data-energy-remove]').hidden=simpleMother;
 }
 el.querySelector('[data-energy-add]').hidden=simpleMother;
 const state={...g,count:parseNum(el.querySelector('[data-g="count"]').value),energyStrata:normalizeEnergyRows(readEnergyRows(el))};
 for(const row of body.children){
    const age=Number(row.querySelector('[data-energy-key="age"]').value),adult=age>=18;
    for(const k of ['weight','pal'])row.querySelector('[data-energy-key="'+k+'"]').closest('label').hidden=!adult;
    row.querySelector('[data-energy-pal]').hidden=!adult;
 }
 const value=energyReferencePreview(state);
 approval.dataset.pendingKey=value.ok?value.approvalKey:'';
 if(approval.checked&&approval.dataset.approvalKey!==approval.dataset.pendingKey)approval.checked=false;

 message.textContent=value.ok?
   rr([value.kcal,value.kcal])+' kcal/জন/দিন · '+state.count+' জন'+' · '+(approval.checked?'অনুমোদিত / Approved':'যাচাই বাকি / Review before approval')+(value.baseline!==value.kcal?' · ভিত্তি '+value.baseline+' kcal':''):
   value.reason||'Target unresolved / লক্ষ্যমাত্রা অনির্ধারিত।';
 const exact=canUseReferenceGroup(state);
 const split=el.querySelector('[data-energy-split]');split.hidden=!value.ok||exact;
 const rowSummary=el.querySelector('[data-energy-reference-rows]');
 const fmtCell=n=>Number.isFinite(n)?fmt(n):'—';
 rowSummary.textContent=!simpleMother&&value.ok&&Array.isArray(value.rows)?value.rows.map((r,i)=>{const s=state.energyStrata[i];return s.count+' × '+s.age+' '+s.sex+': '+fmtCell(r.kcal+(value.kcal-value.baseline))+' kcal/জন';}).join(' · '):'';
 if(value.ok&&!exact)message.textContent+=' · মোট '+fmtCell(value.kcal*state.count)+' kcal/day · weighted preview only; split before sizing portions.';
 approval.closest('label').hidden=!exact;
 approval.disabled=!value.ok||!exact;
 if(!value.ok||!exact)approval.checked=false;
}

function splitEnergyGroups(el){
 const o=groupObject(el);
 const g={...o,minAge:parseNum(o.minAge),maxAge:parseNum(o.maxAge),count:parseNum(o.count),energyStrata:normalizeEnergyRows(o.energyStrata)};
 assertGeneralPopulationScope([g]);
 const reference=energyReferencePreview(g);
 if(!reference.ok)throw Error(reference.reason||'Complete the subgroup inputs.');
 if(canUseReferenceGroup(g))throw Error('This is already an exact subgroup.');
 if(!o.label?.trim())throw Error('দলের নাম দিন। / Enter a group name.');
 const container=$('popGroups'),resultCount=container.children.length-1+g.energyStrata.length;
 if(resultCount>30)throw Error('ক্যালেন্ডারের জন্য সর্বোচ্চ ৩০টি দল। / Calendar supports no more than 30 groups.');
 const norm=s=>s.trim().normalize('NFC').toLowerCase(),used=new Set([...container.children].filter(x=>x!==el).map(x=>norm(x.querySelector('[data-g="label"]').value)));
 const rows=g.energyStrata.map((r,i)=>{
  const label=o.label.trim().slice(0,90)+' · '+r.age+' '+r.sex+' · '+(i+1);
  if(used.has(norm(label)))throw Error('Subgroup name exists; rename the parent group.');
  used.add(norm(label));
  return {...o,label,minAge:r.age,maxAge:r.age,count:r.count,sex:r.sex,energy:null,energySource:'',energyStrata:[r],energyReferenceApproved:false,energyAverageAccepted:false};
 });
 const marker=document.createComment('insert subgroup here');el.before(marker);el.remove();
 for(const r of rows){appendGroup(r);marker.before(container.lastElementChild);}
 marker.remove();
 invalidate();
 message('উপদলগুলো তৈরি হয়েছে। প্রতিটির ক্যালরি দেখে অনুমোদন করুন। / Review and approve each new subgroup.');
}

function updateBranch(el){
 const get=k=>el.querySelector(`[data-g="${k}"]`),show=(k,v)=>{const label=el.querySelector(`[data-pop-field="${k}"]`);label.hidden=!v;label.style.display=v?'':'none';};
 const cat=el.querySelector('[data-pop-category]').value,age=authoringAges.find(x=>x[0]===cat);
 if(age){get('minAge').value=age[1];get('maxAge').value=age[2];}
 show('minAge',!age);show('maxAge',!age);
 const maternal=get('stage').value!=='base';
 if(maternal)get('sex').value='F';
 get('sex').disabled=maternal;
 const g={...groupObject(el),minAge:parseNum(get('minAge').value),maxAge:parseNum(get('maxAge').value)};
 if(hasOutOfScopeGeneralGroups([g])){
  el.querySelector('[data-energy-preview]').textContent=GENERAL_POPULATION_SCOPE_ERROR;
  const approval=el.querySelector('[data-energy-approval]');approval.checked=false;approval.dataset.approvalKey='';
  el.querySelector('[data-energy-reference-result]').textContent=GENERAL_POPULATION_SCOPE_ERROR;
  el.querySelector('[data-energy-split]').hidden=true;
  return;
 }
 const overlap=g.stage==='overlap';
 show('overlapPregnancy',overlap);show('overlapLactation',overlap);
 if(!menarcheApplicable(g))get('menarche').value='unknown';
 if(!menopauseApplicable(g))get('menopause').value='unknown';
 show('menarche',menarcheApplicable(g));show('menopause',menopauseApplicable(g));
 const supported=supportsReferencePlan(g),modeSelect=get('energyMode');
 if(!supported&&modeSelect.value==='reference'){modeSelect.value='custom';el.dataset.viaUnsupported='1';}
 if(supported&&el.dataset.viaUnsupported==='1'&&modeSelect.value==='custom'&&!get('energy').value){modeSelect.value='reference';delete el.dataset.viaUnsupported;}
 const mode=get('energyMode').value,manual=mode==='custom',refMode=mode==='reference';
 get('energyMode').querySelector('[value="reference"]').disabled=!supported;
 const scope=el.querySelector('[data-maternal-scope]');scope.hidden=supported||!maternal;
 scope.textContent=!supported&&maternal?(overlap?'একই ব্যক্তির গর্ভাবস্থা ও স্তন্যদান একসঙ্গে হলে দুই ধাপের বাড়তি ক্যালোরি অটো-যোগ হয় না। পর্যালোচিত জনপ্রতি দৈনিক kcal দিন।':'স্বয়ংক্রিয় হিসাবের জন্য ১৯–৫০ বছর এবং নির্দিষ্ট ত্রৈমাসিক বা স্তন্যদানের ধাপ লাগবে। অন্য ক্ষেত্রে পর্যালোচিত জনপ্রতি দৈনিক kcal দিন।'):'';

 el.querySelector('[data-energy-reference]').hidden=!refMode;
 if(refMode)updateEnergyRows(el,g);
 show('energy',manual);show('energySource',manual);
 const total=el.querySelector('[data-manual-daily]'),kcal=parseNum(get('energy').value),count=parseNum(get('count').value);
 total.hidden=!manual;
 total.textContent=manual&&kcal>0&&kcal<=10000&&Number.isSafeInteger(count)&&count>0&&count<=10000000?fmt(kcal)+' kcal/জন/দিন × '+fmt(count)+' জন = '+fmt(kcal*count)+' kcal/দিন (পুরো দল)':'পুরো দলের দৈনিক ক্যালোরি = একজনের দৈনিক kcal × দলের লোকসংখ্যা।';
 if(!manual){get('energy').value='';get('energySource').value='';}
 const preview=el.querySelector('[data-energy-preview]');
 if(refMode&&!el.querySelector('[data-energy-approval]').checked){preview.textContent='';return;}
 if(!data){preview.textContent='Loading guideline references…';return;}
 try{const values=groupRequirements(data,groupFrom(groupObject(el))),v=values.energy_kcal,iron=values.iron_mg;preview.textContent=(v.range?rr(v.range)+' kcal/person/day':'শক্তির চাহিদা অনির্ধারিত / Energy unresolved')+(menarcheApplicable(g)?' | আয়রন / Iron: '+(iron.range?rr(iron.range)+' mg: ':'অনির্ধারিত: ')+iron.notes.join(' · '):maternal?' | মাতৃত্বকালীন আয়রনের লক্ষ্যমাত্রা স্বয়ংক্রিয় নয় / Review maternal iron.':'');}catch(e){preview.textContent=e.message;}
}
function parseNum(v){return String(v).trim()===''?NaN:Number(v);}
function groupFrom(o){assertGeneralPopulationScope([{minAge:parseNum(o.minAge),maxAge:parseNum(o.maxAge),energyStrata:normalizeEnergyRows(o.energyStrata)}]);const g=validateGroup({label:o.label,minAge:parseNum(o.minAge),maxAge:parseNum(o.maxAge),sex:o.sex,count:parseNum(o.count),stage:o.stage,iron:o.iron,zinc:o.zinc,menarche:o.menarche,energy:o.energy==null||String(o.energy).trim()===''?null:parseNum(o.energy),energySource:String(o.energySource??'').trim()||(o.energyMode==='custom'?manualBasis:''),energyMode:o.energyMode||(o.energy==null||String(o.energy).trim()===''?'auto':'custom'),menopause:o.menopause||'unknown',energyAverageAccepted:o.energyAverageAccepted===true||o.energyAverageAccepted==='true',overlapPregnancy:o.overlapPregnancy||undefined,overlapLactation:o.overlapLactation||undefined,energyStrata:o.energyMode==='reference'?normalizeEnergyRows(o.energyStrata):undefined,energyReferenceApproved:o.energyReferenceApproved===true||o.energyReferenceApproved==='true',energyReferenceApprovalKey:o.energyReferenceApprovalKey||''});assertGeneralPopulationScope([g]);return g;}
function readGroups(){const gs=[...$('popGroups').querySelectorAll('.pop-group')].map(el=>groupFrom(groupObject(el)));if(!gs.length||gs.length>200)throw Error('Enter 1–200 groups.');return gs;}
const today=dhakaDateISO;
let slots=PLANNING_PRESETS.three.map(([id,share])=>({id,share}));
function readSchedule(){const preset=$('popPreset').value;return {name:$('popMeal').value.trim(),start:$('popStart').value,days:parseNum($('popDays').value),coverageMode:$('popMode').value,distribution:preset==='four'?'custom':preset,referenceAccepted:$('popReference').checked,slots:structuredClone(slots),weekdays:[...$('popWeekdays').querySelectorAll('input:checked')].map(x=>Number(x.value)).sort()};}
function syncSchedule(){const sum=slots.reduce((n,s)=>n+s.share,0);$('popCoverage').value=Number.isFinite(sum)?sum:'';const ref=$('popPreset').value==='reference';$('popReferenceBox').hidden=!ref;$('popAddSlot').disabled=ref||slots.length>=6||$('popMode').value==='single';$('popScheduleSummary').textContent=`${slots.length} meal slots/day · ${Number($('popDays').value)||0} calendar days · ${Number.isFinite(sum)?sum.toFixed(2):'Invalid'}% daily energy. Planning presets are editable, not universal NDG targets.`;}
function renderSlots(){const ref=$('popPreset').value==='reference';$('popSlots').innerHTML=slots.map((s,i)=>`<div class="um-slot-edit"><label>Meal / বেলা<select data-pop-slot="${i}" ${ref?'disabled':''}>${Object.entries(MEALS).map(([id,n])=>option(id,n,s.id)).join('')}</select></label><label>Daily energy %<input data-pop-share="${i}" type="number" min="0.001" max="100" step="any" value="${esc(s.share)}" ${ref?'disabled':''}/></label><button class="secondary" data-pop-slot-remove="${i}" ${ref||slots.length===1?'disabled':''}>Remove</button></div>`).join('');syncSchedule();}
function applyPreset(preset){if(preset==='custom'){syncSchedule();return;}slots=PLANNING_PRESETS[preset].map(([id,share])=>({id,share}));$('popMode').value=preset==='single'?'single':'full';$('popReference').checked=false;renderSlots();}
function readConfig(){ensurePopulationAuthoring();const groups=readGroups(),overrides={};for(const x of $('popOverrides').querySelectorAll('input'))if(x.value.trim()!=='')overrides[x.dataset.component]=parseNum(x.value);const schedule=readSchedule(),{coverage}=validateSchedule(schedule,overrides);return {generalScope:GENERAL_PRESCHOOL_SCOPE,groups,coverage:Math.min(100,coverage),overrides,meal:schedule.name,schedule};}
function setConfig(c,notify=true){assertGeneralPopulationScope(c.groups);$('popGroups').replaceChildren();c.groups.forEach(appendGroup);const sc=c.schedule||scheduleFromLegacy(c,today());$('popMeal').value=sc.name;$('popStart').value=sc.start;$('popDays').value=sc.days;for(const x of $('popWeekdays').querySelectorAll('input'))x.checked=(sc.weekdays||ALL_WEEKDAYS).includes(Number(x.value));$('popMode').value=sc.coverageMode;$('popPreset').value=sc.distribution;$('popReference').checked=!!sc.referenceAccepted;slots=structuredClone(sc.slots);for(const x of $('popOverrides').querySelectorAll('input'))x.value=c.overrides?.[x.dataset.component]??'';renderSlots();invalidate(notify);}
function message(t,error=false){$('popStatus').textContent=t;$('popStatus').className=error?'error':'muted';}
function invalidate(notify=true){report=null;$('popOutput').hidden=true;if(notify)document.dispatchEvent(new Event('nutriplan:population-dirty'));}
const fmt=v=>new Intl.NumberFormat('en',{maximumFractionDigits:6}).format(v);const rr=r=>!r?'—':r[0]===r[1]?fmt(r[0]):fmt(r[0])+' – '+fmt(r[1]);
function table(h,rows){return `<table><thead><tr>${h.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>`<td>${esc(x)}</td>`).join('')+'</tr>').join('')}</tbody></table>`;}
let populationExternalChange=false;window.addEventListener('storage',e=>{if(e.key===STORAGE||e.key===null){populationExternalChange=true;invalidate();message('Population changed in another tab. Reload before saving.',true);}});
let historicalPopulation=null;
const archiveScope='This saved younger-child population is historical and remains unchanged. Start a separate 3+ draft or open Child Nutrition. / ছোট শিশুদের এই সেভ করা দল পুরোনো রেকর্ড। এগুলো বদলাবে না। নতুন ৩+ খসড়া বা শিশু পুষ্টি খুলুন।';
function ensurePopulationAuthoring(){if(historicalPopulation!==null)throw Error(archiveScope);}
function archivePanel(){
 const root=$('population');let panel=root.querySelector('[data-general-population-archive]');
 if(panel)return panel;
 panel=document.createElement('section');panel.className='panel';panel.dataset.generalPopulationArchive='';
 const header=root.querySelector('.heading')??root.firstElementChild;
 header?.after(panel);if(!panel.isConnected)root.prepend(panel);return panel;
}
function arcNode(tag,value){const el=document.createElement(tag);if(value)el.textContent=value;return el;}
function arcButton(text,fn){const b=arcNode('button',text);b.type='button';b.className='secondary';b.addEventListener('click',fn);return b;}
function downloadHistoricalPopulation(raw){
 const objectURL=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
 const link=document.createElement('a');link.href=objectURL;link.download='nutriplan-historical-population.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(objectURL),1000);
}
function archiveEntry(raw,title){
 const c=JSON.parse(raw),entry=arcNode('div'),subtitle=arcNode('h3',title);
 const section=arcNode('div');section.innerHTML=table(['Group / দল','Min age / ন্যূনতম বয়স','Max age / সর্বোচ্চ বয়স','People / জন'],
  c.groups.map(g=>[g.label,g.minAge,g.maxAge,g.count]));
 entry.append(subtitle,section,arcButton('Download original JSON / আসল JSON ডাউনলোড',()=>downloadHistoricalPopulation(raw)));return entry;
}
function renderPopulationArchive(){
 const panel=archivePanel(),note=arcNode('p','Meal Planner: ages 3+. For child-specific texture and feeding guidance, use Child Nutrition. / মিল প্ল্যানার: ৩ বছর বা তার বেশি। শিশুদের খাবারের গঠন ও খাওয়ানোর নির্দেশনার জন্য শিশু পুষ্টি ব্যবহার করুন।');
 const child=arcButton('Open Child Nutrition / শিশু পুষ্টি খুলুন',()=>{});
 child.dataset.go='childGroup';
 panel.replaceChildren(note);
 if(historicalPopulation!==null){
  panel.append(child);
  panel.append(arcNode('p',archiveScope),
   arcButton('Start a separate 3+ draft / আলাদা ৩+ খসড়া শুরু করুন',()=>{
    if(!confirm('Keep the complete historical population in the local archive and start a blank, separate 3+ draft? No ages or counts will be carried over. / পুরোনো সব রেকর্ড রেখে আলাদা খালি ৩+ খসড়া শুরু করবেন? কোনো বয়স বা সংখ্যা নেওয়া হবে না।'))return;
    try{
     if(populationExternalChange||localStorage.getItem(STORAGE)!==historicalPopulation)throw Error('Population changed in another tab. Reload before continuing.');
     preserveHistoricalPopulation(localStorage,historicalPopulation);
     historicalPopulation=null;
     const root=$('population');
     for(const el of root.querySelectorAll('[data-pop-archived-hidden]')){el.hidden=false;delete el.dataset.popArchivedHidden;}
     invalidate();renderPopulationArchive();message('Separate 3+ draft ready. Historical population preserved. / আলাদা ৩+ খসড়া প্রস্তুত। পুরোনো রেকর্ড রাখা হয়েছে।');
    }catch(err){panel.append(arcNode('p',err.message));}
   }));
 }
 try{
  const saved=readHistoricalPopulationArchive(localStorage).filter(raw=>raw!==historicalPopulation);
  if(saved.length){
   if(!child.isConnected)panel.append(child);
   panel.append(arcNode('p','Original historical files are in Child Nutrition → Group-based → Child programme records. / পুরোনো মূল ফাইল দলভিত্তিক শিশু কর্মসূচির নথিতে আছে।'));
  }
 }catch(err){panel.append(arcNode('p',err.message));}
}
function holdHistoricalPopulation(raw){
 historicalPopulation=raw;
 const panel=archivePanel(),root=$('population');
 for(const el of root.children)if(el!==panel&&!el.classList.contains('heading')&&!el.hidden){
  el.hidden=true;el.dataset.popArchivedHidden='1';
 }
 invalidate(false);renderPopulationArchive();
}
function autoCalendar(c){ensurePopulationAuthoring();assertGeneralPopulationScope(c.groups);if(populationExternalChange)throw Error('Population changed in another tab. Reload before saving.');localStorage.setItem('np-population-sync-pending','1');localStorage.setItem(STORAGE,JSON.stringify(c));document.dispatchEvent(new CustomEvent('nutriplan:population-to-calendar',{detail:{config:c,automatic:true,onSuccess:()=>message('Calculated and saved. Programme calendar updated automatically.'),onError:e=>message(e,true)}}));}
function showServiceTotals(result){
 const metrics=programmeMetrics(result);
 const band=document.createElement('section');
 band.className='np-service-totals';
 band.setAttribute('data-no-translate','');
 function line(en,bn,value,unit=''){
  const box=document.createElement('div');
  for(const [key,caption,locale] of [['en',en,'en'],['bn',bn,'bn-BD']]){
   const label=document.createElement('span');
   label.className='ux-'+key;
   label.textContent=caption+' ';
   const amount=document.createElement('strong');
   amount.textContent=value===null?'—':new Intl.NumberFormat(locale).format(value)+unit;
   label.append(amount);box.append(label);
  }
  band.append(box);
 }
 line('Servings per feeding day','প্রতি খাবার দিনে পরিবেশন সংখ্যা',metrics.daily);
 line('Planned servings · all feeding days','সব খাবার দিনে মোট পরিবেশন',metrics.total);
 if(metrics.incomplete)line('Incomplete reference rows','অসম্পূর্ণ রেফারেন্সের সারি',metrics.incomplete);
 if(metrics.unallocated)line('Rows without allocations','বরাদ্দ না দেওয়া সারি',metrics.unallocated);
 $('popSummary').after(band);
}
function renderReport(c,result){report={c,result};$('popOutput').hidden=false;$('popOutput').querySelector('.np-service-totals')?.remove();showServiceTotals(result);$('popSummary').innerHTML=[['Beneficiaries',result.count],['Calendar days',result.calendarDays],['Feeding days',result.days],['Meals/day',result.slots],['Daily energy coverage',fmt(result.coverage)+'%']].map(([k,v])=>`<div class="stat"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');$('popTotals').innerHTML=table(['Component','Unit','Full daily population reference','Programme allocation %','Programme daily total','Entire programme total','Known people'],result.totals.map(t=>[FIELDS[t.key][0],t.unit,rr(t.dailyGroup),t.allocation==null?'Not allocated':fmt(t.allocation),rr(t.programmeDailyGroup),rr(t.programmeTotal),t.knownPeople+'/'+result.count]));$('popMealTargets').innerHTML=table(['Meal','Group','People','Energy share %','kcal/person','Group kcal/day','Group kcal / programme','Printed page'],result.mealRows.map(r=>[MEALS[r.slot],r.group,r.count,fmt(r.share),rr(r.person),rr(r.groupDaily),rr(r.total),r.pages.join(', ')]));$('popDetails').innerHTML='<p class="muted">Ranges are planning bounds, not safe upper limits. Missing or unallocated totals are not zero. Stage is fixed for this reporting period; split programmes at stage transitions. Non-energy targets are daily allocations, not individual meal quotas.</p>'+c.groups.map(g=>`<details class="pop-detail"><summary>${esc(g.label)} · ${g.count} people</summary><div class="table-wrap">${table(['Component','Unit','Daily/person','Daily/group','Programme daily/person','Programme total/group','Printed page','Notes'],result.rows.filter(r=>r.group===g.label).map(r=>[FIELDS[r.key][0],r.unit,rr(r.dailyPerson),rr(r.dailyGroup),rr(r.programmeDailyPerson),rr(r.programmeTotal),r.pages.join(', '),r.notes.join(' · ')]))}</div></details>`).join('');message('Calculated. Review missing and unallocated targets before use.');}
function download(name,rows){const safe=rows.map(r=>r.map(v=>typeof v==='string'&&/^[\s]*[=+@-]/.test(v)?"'"+v:v));const u=URL.createObjectURL(new Blob([csvText(safe)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function exportReport(){if(!report)throw Error('Calculate first.');const {c,result}=report;const rows=[['programme','start','end','days','scope','group','meal','component','unit','people','coverage_pct','full_daily_person_min','full_daily_person_max','full_daily_group_min','full_daily_group_max','programme_daily_person_min','programme_daily_person_max','programme_daily_group_min','programme_daily_group_max','programme_total_min','programme_total_max','source_pages_printed','notes']];const pair=r=>r??['',''];for(const t of result.totals)rows.push([c.meal,c.schedule.start,result.end,result.days,'population','ALL','',t.key,t.unit,result.count,t.allocation,'','',...pair(t.dailyGroup),'','',...pair(t.programmeDailyGroup),...pair(t.programmeTotal),'','Known people '+t.knownPeople+'/'+result.count]);for(const r of result.rows)rows.push([c.meal,c.schedule.start,result.end,result.days,'group',r.group,'',r.key,r.unit,r.count,r.allocation,...pair(r.dailyPerson),...pair(r.dailyGroup),...pair(r.programmeDailyPerson),...pair(r.programmeDailyGroup),...pair(r.programmeTotal),r.pages.join(';'),r.notes.join('; ')]);for(const r of result.mealRows)rows.push([c.meal,c.schedule.start,result.end,result.days,'meal_energy',r.group,r.slot,'energy_kcal','kcal',r.count,r.share,'','','','',...pair(r.person),...pair(r.groupDaily),...pair(r.total),r.pages.join(';'),r.notes.join('; ')]);download('nutriplan-population-report.csv',rows);}
function renderSources(){if(!data)return;const page=$('guidePage').value,q=$('guideSearch').value.toLowerCase().trim();const rows=data.rows.filter(r=>(!page||String(r.page)===page)&&(!q||[r.age,r.sex,r.stage,r.key,r.raw,r.note].join(' ').toLowerCase().includes(q)));$('guideRows').innerHTML=`<p class="muted">${rows.length} source cells</p>`+table(['Printed / PDF page','Age band','Sex','Stage','Component','Printed value','Status / note'],rows.map(r=>[`${r.page} / ${r.pdf_page}`,r.age,r.sex,r.stage,r.key,r.raw??'—',r.blocked?'Review required · '+r.note:r.raw===null?'Missing in source':r.note||'Source value']));$('guideRules').innerHTML=table(['Dietary factor','Target','Unit'],data.population_rules);$('guideDDP').innerHTML=table(['Food group','g/person/day'],data.ddp_2015_2430_kcal);$('guideAge').innerHTML=table(['Age (years)','Fruit + vegetables g/day','Food-based fibre g/day','Printed page'],data.age_food_rules.map(r=>[r.age,r.fruit_veg_g,r.fibre_g,r.page]));}
async function start(){$('popStart').value=today();renderSlots();for(const [k,[label]] of Object.entries(FIELDS)){$('popOverrides').insertAdjacentHTML('beforeend',`<label>${esc(label)} (%)<input type="number" min="0" max="100" step="any" placeholder="Default" data-component="${esc(k)}"></label>`);}appendGroup(def());$('popGroups').firstElementChild.dataset.initialExample='1';renderPopulationArchive();try{const prior=localStorage.getItem(STORAGE);if(prior&&isHistoricalPopulation(JSON.parse(prior)))holdHistoricalPopulation(prior);}catch{}try{const r=await fetch('./data/guidelines-2025.json');if(!r.ok)throw Error('HTTP '+r.status);data=validateGuideline(await r.json());renderSources();for(const el of $('popGroups').children)updateBranch(el);try{const saved=localStorage.getItem(STORAGE);if(saved){const c=JSON.parse(saved);if(isHistoricalPopulation(c))holdHistoricalPopulation(saved);else{calculate(data,c.groups,c.coverage,c.overrides);setConfig(c,false);}}}catch(e){message('Saved population configuration not restored: '+e.message,true);}document.dispatchEvent(new Event('nutriplan:population-ready'));}catch(e){message('Guideline load failed: '+e.message,true);$('guideRows').textContent='Guideline source could not be loaded.';}}
function populationChanged(e){
 if(e.target.closest('#popCohortBuilder'))return;
 const el=e.target.closest('.pop-group');
 if(el){
   delete el.dataset.initialExample;
   const key=e.target.dataset.g,category=e.target.hasAttribute('data-pop-category');
   if(key==='energyMode'||(key==='energy'&&e.target.value))delete el.dataset.viaUnsupported;
   const profileChanged=category||['minAge','maxAge','sex','energyMode','stage','overlapPregnancy','overlapLactation'].includes(key);
   const approval=el.querySelector('[data-energy-approval]');
   if(e.target===approval)approval.dataset.approvalKey=approval.checked?(approval.dataset.pendingKey||''):'';
   if(profileChanged||e.target.hasAttribute('data-energy-key')){approval.checked=false;approval.dataset.approvalKey='';}
   if(profileChanged){
      el.querySelector('[data-g="energy"]').value='';
      el.querySelector('[data-g="energySource"]').value='';
   }
   updateBranch(el);
 }
 invalidate();
}
$('population').addEventListener('input',populationChanged);$('population').addEventListener('change',populationChanged);$('guidePage').addEventListener('change',renderSources);$('guideSearch').addEventListener('input',renderSources);
$('popMode').addEventListener('change',()=>{const v=$('popMode').value;if(v==='single'){$('popPreset').value='single';applyPreset('single');}else if(v==='partial'){$('popPreset').value='custom';$('popReference').checked=false;slots=[{id:'breakfast',share:25},{id:'lunch',share:40}];renderSlots();}else{$('popPreset').value='three';applyPreset('three');}invalidate();});
$('popPreset').addEventListener('change',()=>{applyPreset($('popPreset').value);invalidate();});
$('popDays').addEventListener('input',syncSchedule);
$('popSlots').addEventListener('input',e=>{if(e.target.dataset.popShare!==undefined){slots[Number(e.target.dataset.popShare)].share=parseNum(e.target.value);$('popPreset').value='custom';$('popReference').checked=false;syncSchedule();invalidate();}});
$('popSlots').addEventListener('change',e=>{if(e.target.dataset.popSlot!==undefined){slots[Number(e.target.dataset.popSlot)].id=e.target.value;$('popPreset').value='custom';$('popReference').checked=false;syncSchedule();invalidate();}});
$('popSlots').addEventListener('click',e=>{const b=e.target.closest('[data-pop-slot-remove]');if(b&&slots.length>1){slots.splice(Number(b.dataset.popSlotRemove),1);$('popPreset').value='custom';renderSlots();invalidate();}});
$('popAddSlot').addEventListener('click',()=>{const id=Object.keys(MEALS).find(k=>!slots.some(s=>s.id===k));if(id&&slots.length<6&&$('popMode').value!=='single'){slots.push({id,share:10});$('popPreset').value='custom';renderSlots();invalidate();}});
$('population').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.closest('[data-general-population-archive]'))return;ensurePopulationAuthoring();if(b.matches('[data-energy-add],[data-energy-remove],[data-energy-split],[data-energy-calc],[data-energy-band]')){
 if(b.hasAttribute('data-energy-band')){
   const el=b.closest('.pop-group'),key=b.dataset.energyBand;
   if(!['19-29','30-50'].includes(key))return;
   el.querySelector('[data-pop-category]').value=key;
   el.querySelector('[data-pop-category]').dispatchEvent(new Event('change',{bubbles:true}));
   return;
 }
 if(b.hasAttribute('data-energy-calc')){
   const el=b.closest('.pop-group');
   updateBranch(el);
   el.querySelector('[data-energy-reference-result]').focus();
   return;
 }
 const el=b.closest('.pop-group');
 if(b.hasAttribute('data-energy-split'))splitEnergyGroups(el);
 else {if(b.hasAttribute('data-energy-add'))appendEnergyRow(el);else b.closest('[data-energy-row]').remove();
 el.querySelector('[data-energy-approval]').checked=false;updateBranch(el);invalidate();}
 return;
 }if(b.hasAttribute('data-pop-remove')){if($('popGroups').children.length<=1)throw Error('Keep at least one group.');b.closest('.pop-group').remove();invalidate();return;}switch(b.id){case 'popCohortAdd':try{addCohorts();}catch(e){$('popCohortStatus').className='error';$('popCohortStatus').textContent=e.message;}break;case 'popAdd':if($('popGroups').children.length>=200)throw Error('Maximum 200 groups.');appendGroup({...def(),label:'Group '+($('popGroups').children.length+1)});invalidate();break;case 'popTemplate':download('nutriplan-population-template.csv',[GROUP_KEYS,GROUP_KEYS.map(k=>k==='energyMode'?'custom':k==='energy'?1800:k==='energySource'?'Example only':def()[k])]);break;case 'popExport':download('nutriplan-population.csv',[GROUP_KEYS,...readGroups().map(g=>GROUP_KEYS.map(k=>k==='energyStrata'&&g[k]?JSON.stringify(g[k]):g[k]))]);break;case 'popImport':{const f=$('popFile').files[0];if(!f||f.size>2*1024*1024)throw Error('Choose a CSV of at most 2 MB.');const parsed=parseCSV(await f.text());if(GROUP_KEYS.filter(k=>!['energyMode','menopause','energyAverageAccepted','overlapPregnancy','overlapLactation','energyStrata','energyReferenceApproved','energyReferenceApprovalKey'].includes(k)).some(k=>!parsed.headers.includes(k))||parsed.headers.some(k=>!GROUP_KEYS.includes(k)))throw Error('Use the population CSV template headers.');if(parsed.rows.length>200)throw Error('Maximum 200 groups.');const groups=parsed.rows.map(r=>groupFrom(Object.fromEntries(parsed.headers.map((k,i)=>[k,r[i]]))));calculate(data,groups,100,{});if(!confirm('Replace current population groups with '+groups.length+' imported groups?'))return;$('popGroups').replaceChildren();groups.forEach(appendGroup);invalidate();message('Population imported. Calculate and save when ready.');break;}case 'popCalc':{if(!data)throw Error('Guideline not loaded.');const c=readConfig();renderReport(c,programmeRequirements(data,c.groups,c.schedule,c.overrides));autoCalendar(c);break;}case 'popSave':{if(!data)throw Error('Guideline not loaded.');const c=readConfig();programmeRequirements(data,c.groups,c.schedule,c.overrides);autoCalendar(c);break;}case 'popToCalendar':{if(!data)throw Error('Guideline not loaded');const c=readConfig();programmeRequirements(data,c.groups,c.schedule,c.overrides);document.dispatchEvent(new CustomEvent('nutriplan:population-to-calendar',{detail:{config:c,onSuccess:()=>message('Programme transferred to Calendar.'),onError:e=>message(e,true)}}));break;}case 'popReport':exportReport();break;}}catch(err){message(err.message,true);}});$('popCohortType').addEventListener('change',renderCohortBuilder);$('popCohortCounts').addEventListener('input',refreshCohortTotal);renderCohortBuilder();start();
export function getPopulationConfig(){return readConfig();}
// Do not size a batch from a population still being edited or from another
// tab's snapshot while the local controls are stale.
export function fixedPopulationForRecipe(){
 if(populationExternalChange)throw Error('অন্য ট্যাবে Population বদলেছে। Reload করে দেখুন।');
 if(!data)throw Error('Population guideline references are loading.');
 const saved=JSON.parse(localStorage.getItem(STORAGE)||'null');
 if(!saved?.schedule||!Array.isArray(saved.groups)||!saved.groups.length)throw Error('আগে Population-এ Calculate বা Save করুন। / Save Population first.');
 const current=readConfig(),canonical=o=>JSON.stringify(o,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const comparable={...saved,groups:saved.groups.map(g=>{const mapped=editableEnergyGroup(g);return mapped.energyMode==='custom'?validateGroup(mapped):g;})};
 if(canonical(comparable)!==canonical(current))throw Error('Population-এ নতুন পরিবর্তন আছে। আগে Calculate বা Save করুন।');
 return {config:structuredClone(current),guide:data};
}


export function restorePopulationDraft(c){ensurePopulationAuthoring();setConfig(c);invalidate();}
export function rawPopulationDraft(){ensurePopulationAuthoring();return {groups:[...$('popGroups').querySelectorAll('.pop-group')].map(groupObject),coverage:$('popCoverage').value,meal:$('popMeal').value,schedule:readSchedule(),overrides:Object.fromEntries([...$('popOverrides').querySelectorAll('input')].map(i=>[i.dataset.component,i.value]))};}

export function commitCalendarSchedule(c){ensurePopulationAuthoring();assertGeneralPopulationScope(c.groups);if(populationExternalChange)throw Error('Population changed in another tab. Reload before saving.');if(!data)throw Error('Population references loading');const r=programmeRequirements(data,c.groups,c.schedule,c.overrides);localStorage.setItem(STORAGE,JSON.stringify({...c,generalScope:GENERAL_PRESCHOOL_SCOPE}));setConfig(c,false);renderReport(c,r);return r;}
