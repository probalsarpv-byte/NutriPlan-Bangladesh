import {
 DIET_OCCASIONS,DIET_PREPARATIONS,DIET_ADDITIONS,DIET_TEXTURES,DIET_FFQ_GROUPS,DIET_FFQ_FREQUENCIES,DIET_ADHERENCE,DIET_DIFFICULTIES,
 DIET_CONTEXT,DIET_ACTIONS,DIET_GOALS,buildChildDietAssessment,buildChildDietPlan,buildObservedDietChart,childDietEligibility,dietPlanDate
} from './child-diet-core.js';
import {openChildDietStore} from './child-diet-store.js';
import {childAge,childToday} from './child-age-core.js';
import {bnOf,nameOf} from './core.js';

const C={
 breakfast:'সকাল',lunch:'দুপুর',dinner:'রাত',snack:'নাশতা',drink:'পানীয়',night:'রাতের মাঝখানে',other:'অন্য',
 yes:'হ্যাঁ',no:'না',unknown:'অজানা',measured:'মাপা',estimated:'আনুমানিক',household:'ঘরোয়া একক',
 'as-listed':'উৎসের প্রস্তুতির সঙ্গে হুবহু মেলে',boiled:'সিদ্ধ',steamed:'ভাপে',stewed:'ঝোল / স্টু',fried:'ভাজা',baked:'বেক করা',mixed:'মেশানো',
 none:'কিছু নেই','included-in-recipe':'রেসিপির মধ্যে আছে','separately-recorded':'আলাদা সারিতে লেখা হয়েছে',unrecorded:'লেখা হয়নি',
 'weighed-household-unit':'ঘরোয়া একক ওজন করা হয়েছে','documented-recipe-unit':'রেসিপিতে নথিভুক্ত ওজন','labelled-user-estimate':'ব্যবহারকারীর চিহ্নিত অনুমান',
 mashed:'চটকানো','finely-chopped':'মিহি কুচি','reviewed-soft-finger-food':'যাচাই করা নরম হাতে খাওয়ার খাবার',
 'modified-family':'শিশুর উপযোগী করে বদলানো পারিবারিক খাবার','reviewed-family':'যাচাই করা পারিবারিক খাবার',
 poorAppetite:'খাবারে অরুচি',refusal:'খাবার প্রত্যাখ্যান',lowVariety:'খাবারে বৈচিত্র্য কম',chewingDifficulty:'চিবাতে অসুবিধা',swallowingConcern:'গিলতে অসুবিধার আশঙ্কা',
 feedingAssistance:'খাওয়াতে সহায়তা দরকার',textureConcern:'খাবারের গঠন নিয়ে উদ্বেগ',allergy:'অ্যালার্জি জানানো হয়েছে',intolerance:'খাবার সহ্য না হওয়ার তথ্য',
 vomiting:'বমি',constipation:'কোষ্ঠকাঠিন্য',diarrhoea:'ডায়রিয়া',illness:'অসুস্থতা',foodAccess:'খাবার জোগাড়ে অসুবিধা',pressureToEat:'খেতে চাপ দেওয়া হয়',
 preparationConcern:'খাবার প্রস্তুতি নিয়ে উদ্বেগ',safeWaterConcern:'নিরাপদ পানি নিয়ে উদ্বেগ',handwashingConcern:'হাত ধোয়া নিয়ে উদ্বেগ',sanitationConcern:'পয়োনিষ্কাশন নিয়ে উদ্বেগ',hygieneConcern:'পরিচ্ছন্নতা নিয়ে উদ্বেগ',
 grains:'শস্য',pulses:'ডাল ও শিমজাতীয়',eggs:'ডিম','flesh-food':'মাছ / মাংস',dairy:'দুধজাত খাবার','fruit-vegetables':'ফল ও সবজি','sweetened-beverages':'চিনিযুক্ত পানীয়','packaged-snacks':'প্যাকেটজাত নাশতা',
 never:'খাওয়া হয়নি',once:'একবার','two-to-four-times':'২–৪ বার','five-to-seven-times':'৫–৭ বার',
 'eaten-as-planned':'পরিকল্পনা মতো খেয়েছে','partly-eaten':'কিছুটা খেয়েছে',missed:'খায়নি',substituted:'বিকল্প খেয়েছে',
 'none-reported':'কোনো অসুবিধা জানানো হয়নি',availability:'প্রাপ্যতা',cost:'খরচ',preparation:'প্রস্তুতি',schedule:'সময়',appetite:'অরুচি',texture:'খাবারের গঠন',
 'document-observed-intake':'প্রকৃত খাওয়ার তথ্য নথিভুক্ত','support-feeding-routine':'খাওয়ানোর রুটিনে সহায়তা','review-food-variety':'খাবারের বৈচিত্র্য পর্যালোচনা','review-feeding-difficulties':'খাওয়ানোর অসুবিধা পর্যালোচনা','review-safe-preparation':'নিরাপদ প্রস্তুতি পর্যালোচনা',
 'responsive-feeding':'শিশুর ক্ষুধা ও তৃপ্তির সংকেত অনুযায়ী খাওয়ানো','review-texture':'খাবারের গঠন পর্যালোচনা','review-variety':'খাবারের বৈচিত্র্য পর্যালোচনা',
 'document-portions':'খাবারের পরিমাণ নথিভুক্ত','review-food-access':'খাবার পাওয়ার সুযোগ পর্যালোচনা','safe-water-and-handwashing':'নিরাপদ পানি ও হাত ধোয়া','review-food-preparation':'খাবার প্রস্তুতি ও পরিচ্ছন্নতা পর্যালোচনা','follow-up-with-health-worker':'স্বাস্থ্যকর্মীর সঙ্গে ফলোআপ',
 'below-reference':'রেফারেন্সের নিচে','above-reference':'রেফারেন্সের ওপরে','at-or-within-reference':'রেফারেন্সের সমান বা ভেতরে','reference-unavailable':'প্রযোজ্য রেফারেন্স নেই','comparison-withheld':'তুলনা দেখানো হয়নি',
 'urgent-referral':'জরুরি: এখনই সরাসরি স্বাস্থ্যসেবা নিন। খাবারের পরিকল্পনা করবেন না।',
 'review-needed':'হালনাগাদ স্ক্রিনিং ও রেফারাল অবস্থা যাচাই প্রয়োজন।',
 'feeding-status-unknown':'বর্তমান বুকের দুধ খাওয়ানোর অবস্থা অজানা।','feeding-safety-review':'পরিকল্পনার আগে অ্যালার্জির তথ্য ও খাওয়ানোর নিরাপত্তার সব প্রশ্ন যাচাই করুন। উদ্বেগ থাকলে স্বাস্থ্যকর্মীর সঙ্গে কথা বলুন।',
 'unknown-or-outside-age':'সঠিক বয়স ৬–৫৯ পূর্ণ মাসের বাইরে বা বয়স জানা নেই।',
 'observed-report':'পেশাজীবীর খাওয়ার মূল্যায়ন', 'caregiver-report':'অভিভাবকের খাবার পরিকল্পনা',
 energy_kcal:'শক্তি',protein_g:'প্রোটিন',fat_g:'চর্বি',carb_g:'কার্বোহাইড্রেট',fibre_g:'খাদ্য আঁশ',calcium_mg:'ক্যালসিয়াম',iron_mg:'আয়রন',zinc_mg:'জিঙ্ক',sodium_mg:'সোডিয়াম',
 vitamin_c_mg:'ভিটামিন সি',vitamin_a_mcg:'ভিটামিন এ',vitamin_b12_mcg:'ভিটামিন বি১২',vitamin_d_mcg:'ভিটামিন ডি',folate_mcg:'ফোলেট'
};
const english={poorAppetite:'Poor appetite',lowVariety:'Low variety',chewingDifficulty:'Chewing difficulty',swallowingConcern:'Swallowing concern',feedingAssistance:'Feeding assistance',
 textureConcern:'Texture concern',allergy:'Reported allergy',intolerance:'Reported intolerance',foodAccess:'Food access difficulty',pressureToEat:'Pressure to eat',preparationConcern:'Preparation concern',
 safeWaterConcern:'Safe water concern',handwashingConcern:'Handwashing concern',sanitationConcern:'Sanitation concern',hygieneConcern:'Food hygiene concern',
 'urgent-referral':'Urgent: seek in-person care now. Do not use this planner.', 'review-needed':'A current screening and confirmed referral status are required.',
 'feeding-status-unknown':'Current breastfeeding status is unresolved.', 'feeding-safety-review':'Verify the allergy profile and every feeding safety question before planning. Ask a health worker about any concern.',
 'unknown-or-outside-age':'Exact age 6–59 completed months is required.', 'observed-report':'Professional dietary assessment','caregiver-report':'Caregiver feeding draft'};
const rowKey=x=>[x.day,x.occasion].join('|');
const sourceValue=x=>x?.sourceId?x.sourceType+'|'+x.sourceId:'';
const parseSource=x=>{const [type,id]=String(x??'').split('|');return type&&id?{sourceType:type,sourceId:id}:{sourceType:'unmapped',sourceId:null};};
const number=x=>x===''||x==null?null:Number(x);
const has=(a,v)=>a.includes(v);
const refs={recall:'https://www.fao.org/4/y5825e/y5825e00.pdf#page=25',iycf:'https://www.who.int/publications/i/item/9789240018389',feeding:'https://www.who.int/publications/i/item/9789240081864'};
function openPrint(section,pending=null){
 const view=section.ownerDocument.defaultView;
 const pop=pending??view.open('','_blank','popup,width=800,height=700');
 if(!pop)return false;
 try{
  pop.opener=null;
  pop.document.documentElement.lang=section.lang;
  pop.document.title=section.querySelector('h1')?.textContent??'NutriPlan';
  const style=pop.document.createElement('style');style.textContent='body{font:16px/1.5 sans-serif;margin:1.2cm;color:#111}table{border-collapse:collapse;width:100%;margin:1em 0}th,td{border:1px solid #666;padding:5px;text-align:left;vertical-align:top}h1,h2,h3{break-after:avoid}tr{break-inside:avoid}@media print{button{display:none}}';
  pop.document.head.append(style);
  pop.document.body.append(pop.document.importNode(section,true));
  const b=pop.document.createElement('button');b.textContent=section.lang==='bn'?'প্রিন্ট':'Print';b.addEventListener('click',()=>pop.print());pop.document.body.append(b);
  return true;
 }catch{pop.close();return false;}
}
export async function mountChildDietWorkspace(host,options={}){
 const {assessment,assessmentResult,state,recipes=[],profiles=[],lang='en',demo=false,getFreshAssessment,hasOpenReferral,knownAllergens,careProfileRevision,authorizeDietItem,onDirty,initialMode='recall'}=options;
 const t=(a,b)=>lang==='bn'?b:a,l=k=>lang==='bn'?C[k]??k:english[k]??String(k).replaceAll('-',' ');
 const d=host.ownerDocument,n=(tag,txt)=>{const x=d.createElement(tag);if(txt!==undefined)x.textContent=txt;return x;};
 const add=(p,...kids)=>{p.append(...kids);return p;};
 const ref=(title,url)=>{const a=n('a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
 const field=(name,x)=>{x.setAttribute('aria-label',name);return add(n('label'),n('span',name+' '),x);};
 const input=(type,v='')=>Object.assign(n('input'),{type,value:v??''});
 const quant=v=>Object.assign(input('number',v),{min:'0',max:'5000',step:'any',inputMode:'decimal'});
 const sel=(values,current,empty)=>{const x=n('select');if(empty)x.append(Object.assign(n('option',empty),{value:''}));x.append(...values.map(s=>Object.assign(n('option',l(s)),{value:s})));if(current!=null)x.value=current;return x;};
 const selectItem=(list,value,placeholder)=>{const x=n('select');x.append(Object.assign(n('option',placeholder),{value:''}));x.append(...list.map(([v,label])=>Object.assign(n('option',label),{value:v})));x.value=value||'';return x;};
 const choice=(label,value=false)=>{const x=input('checkbox');x.checked=value;return [field(label,x),x];};
 const button=(name,fn)=>{const b=n('button',name);b.type='button';b.addEventListener('click',fn);return b;};
 const group=(title)=>add(n('fieldset'),n('legend',title));
 const details=(title)=>add(n('details'),n('summary',title));
 const grid=()=>{const g=n('div');g.className='cn-fields';return g;};
 const fmt=x=>typeof x==='number'&&Number.isFinite(x)?new Intl.NumberFormat(lang==='bn'?'bn-BD':'en',{maximumFractionDigits:2}).format(x):'—';
 const table=(columns,rows)=>{const wrap=n('div'),tb=n('table'),h=n('tr'),body=n('tbody');wrap.className='cn-scroll';wrap.style.overflowX='auto';
  h.append(...columns.map(s=>Object.assign(n('th',s),{scope:'col'})));tb.append(add(n('thead'),h),body);
  body.append(...rows.map(row=>add(n('tr'),...row.map(x=>x&&typeof x==='object'&&x.nodeType?add(n('td'),x):n('td',String(x??'—'))))));return add(wrap,tb);};
 const panel=n('section');panel.className='cn-box cn-no-print';panel.setAttribute('data-child-diet-workspace','');
 panel.append(n('h3',t('Quantitative previous day and night','আগের দিন ও রাতের খাওয়ার পরিমাণ')));
 const printGuard=n('style','[data-child-diet-workspace]{display:none!important}');printGuard.media='print';
 host.replaceChildren(printGuard,panel);
 const age=childAge(assessment);
 if(age.status!=='exact'||age.completedMonths<6||age.completedMonths>59){panel.append(n('p',l('unknown-or-outside-age')));return;}
 const status=n('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 panel.append(n('p',t('Only record what was reported for the previous day and night. Separately record salt, oil, sugar and drinks if not in the selected recipe. Do not guess breastmilk or supplement amounts.','আগের দিন ও রাতে যা খাওয়া হয়েছে বলে জানা গেছে, শুধু তা লিখুন। রেসিপিতে না থাকলে লবণ, তেল, চিনি ও পানীয় আলাদা লিখুন। বুকের দুধ বা সাপ্লিমেন্টের পরিমাণ অনুমান করবেন না।')),
  add(n('p'),ref(t('FAO: quantitative recall method','FAO: পরিমাণভিত্তিক খাওয়ার তথ্য'),refs.recall),n('span',' · '),ref(t('WHO/UNICEF feeding indicators are separate','WHO/UNICEF খাওয়ানোর সূচক আলাদা'),refs.iycf)),status);
 const sourceItems=[...(state?.foods??[]).map(x=>['food|'+x.code,(lang==='bn'&&bnOf(x)||nameOf(x))+' · '+x.code]),...recipes.map(x=>['recipe|'+x.id,t('Recipe: ','রেসিপি: ')+x.recipe.name+' · '+x.id])].sort((a,b)=>a[1].localeCompare(b[1],lang));
 const lookup=new Map(sourceItems);
 let book={revision:0,records:[],previousPlans:[]};
 let observed=null,planDraft=null,planInputSnapshot=null;
 const withStore=async fn=>{if(demo||typeof getFreshAssessment!=='function')throw Error(t('Sample or local storage unavailable; nothing was saved.','নমুনা বা স্থানীয় সেভ সম্ভব নয়; কিছু সেভ হয়নি।'));const db=await openChildDietStore();try{return await fn(db);}finally{db.close();}};
 const fresh=async()=>{if(typeof getFreshAssessment!=='function')return options;const x=await getFreshAssessment();if(x?.assessment?.id!==assessment.id||x?.assessment?.revision!==assessment.revision||!host.isConnected)throw Error(t('Visit changed; reopen the workspace.','মূল্যায়ন বদলেছে; আবার খুলুন।'));return {...options,...x};};
 const busy=fn=>async e=>{
  const b=e?.currentTarget;if(b?.disabled)return;
  if(b)b.disabled=true;
  try{await fn();}catch(e){status.textContent=(lang==='bn'?'কাজটি হয়নি। তথ্য বা পর্যালোচনা যাচাই করুন। ':'Not completed: ')+e.message;}
  finally{if(b)b.disabled=false;}
 };
 try{if(!demo&&typeof getFreshAssessment==='function')book=await withStore(db=>db.read(assessment));}catch{status.textContent=t('Existing local dietary records are unavailable.','স্থানীয় খাওয়ার তথ্য পাওয়া যায়নি।');}
 await Promise.resolve();
 if(!host.isConnected)return;
 const savedRecall=book.records.findLast(x=>x.kind==='recall'&&x.visitRevision===assessment.revision)??null;
 const previous=savedRecall?.data??null;
 const previousPlanRecord=book.previousPlans.at(-1)??null,previousPlan=previousPlanRecord?.data??null;
 const observe=details(t('Enter quantitative recall, feeding context and adherence','খাওয়ার পরিমাণ, খাওয়ানোর তথ্য ও পরিকল্পনা অনুসরণের তথ্য দিন'));
 const inputs=[],controls=grid(),obsRows=n('div'),report=n('div');
 const bf=sel(['unknown','yes','no'],previous?.breastfeeding),sup=sel(['unknown','yes','no'],previous?.supplements),atypical=sel(['unknown','yes','no'],previous?.atypical);
 const [completeLabel,complete]=choice(t('All known foods/drinks from the recall are listed','জানা সব খাবার ও পানীয় লেখা হয়েছে'),previous?.completeRecall);
 const [actualLabel,actual]=choice(t('I confirm this is reported intake, not a plan','নিশ্চিত করছি, এটি প্রকৃত খাওয়ার তথ্য, পরিকল্পনা নয়'),false);
 controls.append(field(t('Breastfed during recalled day/night','ওই দিন ও রাতে বুকের দুধ খেয়েছে'),bf),field(t('Supplements reported (not included in totals)','সাপ্লিমেন্টের তথ্য (মোট হিসাবে নেই)'),sup),
  field(t('Unusual day or illness affected normal intake','দিনটি অস্বাভাবিক ছিল বা অসুস্থতায় খাবার বদলেছিল'),atypical),completeLabel,actualLabel);
 function rowEditor(value={}){
  const wrap=group(t('Actual food, drink or unmatched item','প্রকৃত খাবার, পানীয় বা উৎস না মেলা খাবার'));
  const pick=selectItem(sourceItems,sourceValue(value),t('Choose exact food/recipe or leave unmapped','সঠিক খাবার/রেসিপি বাছুন, না মিললে ফাঁকা রাখুন'));
  const occasion=sel(DIET_OCCASIONS,value.occasion??'breakfast'),time=input('time',value.time),offered=quant(value.offered),consumed=quant(value.consumed),leftover=quant(value.leftover),method=sel(['unknown','measured','estimated'],value.method??'unknown'),unit=sel(['g','household'],value.unit??'g'),
    weight=quant(value.convertedGramPerUnit),conv=sel(['weighed-household-unit','documented-recipe-unit','labelled-user-estimate'],value.conversionSource,t('Unknown conversion','এককের ওজন অজানা')),
    prep=sel(DIET_PREPARATIONS,value.preparation??'unknown'),additions=sel(DIET_ADDITIONS,value.additions??'unknown');
  const [matchLabel,match]=choice(t('Selected source matches the food as eaten, including its preparation','বেছে নেওয়া উৎস ও প্রস্তুতি খাওয়া খাবারের সঙ্গে মেলে'),value.matchConfirmed);
  const id={read:()=>({...parseSource(pick.value),occasion:occasion.value,time:time.value||null,offered:number(offered.value),consumed:number(consumed.value),leftover:number(leftover.value),method:method.value,unit:unit.value,
   convertedGramPerUnit:unit.value==='household'?number(weight.value):null,conversionSource:unit.value==='household'?conv.value||null:null,preparation:prep.value,additions:additions.value,matchConfirmed:match.checked})};
  const conversions=add(grid(),field(t('Grams per household unit','প্রতি ঘরোয়া এককের ওজন (গ্রাম)'),weight),field(t('Conversion source','রূপান্তরের ভিত্তি'),conv));
  const toggle=()=>conversions.hidden=unit.value!=='household';
  unit.addEventListener('change',toggle);toggle();
  for(const fieldChanged of [pick,prep,additions])fieldChanged.addEventListener('change',()=>{match.checked=false;});
  wrap.append(add(grid(),field(t('Food or recipe','খাবার বা রেসিপি'),pick),field(t('Occasion','বেলা'),occasion),field(t('Approximate time','আনুমানিক সময়'),time),
   field(t('Offered amount','দেওয়া পরিমাণ'),offered),field(t('Consumed amount','খাওয়া পরিমাণ'),consumed),field(t('Leftover amount','অবশিষ্ট পরিমাণ'),leftover),
   field(t('Amount unit','পরিমাণের একক'),unit),field(t('Weight origin','ওজনের ধরন'),method),field(t('Preparation','প্রস্তুতি'),prep),field(t('Additions','অতিরিক্ত উপকরণ'),additions),matchLabel),conversions,
   button(t('Remove item','খাবার সরান'),()=>{const i=inputs.indexOf(id);if(i>=0)inputs.splice(i,1);wrap.remove();observe.dispatchEvent(new Event('input'));}));
  obsRows.append(wrap);inputs.push(id);
 }
 (previous?.entries?.length?previous.entries:[{}]).forEach(rowEditor);
 const ctx=details(t('Feeding difficulties, illness, caregiver and WASH observations (reported)','খাওয়ানোর অসুবিধা, অসুস্থতা, পরিচর্যা ও পানি-স্যানিটেশনের তথ্য'));
 const contextFields=Object.fromEntries(DIET_CONTEXT.map(k=>[k,sel(['unknown','yes','no'],previous?.context?.[k])]));
 ctx.append(add(grid(),...Object.entries(contextFields).map(([k,v])=>field(l(k),v))));
 const ffq=details(t('Food frequency in the past week (context only, not quantity)','গত সপ্তাহে খাবার খাওয়ার হার (শুধু তথ্য, পরিমাণ নয়)'));
 const ffqFields=Object.fromEntries(DIET_FFQ_GROUPS.map(k=>[k,sel(DIET_FFQ_FREQUENCIES,previous?.ffq?.[k]??'unknown')]));
 ffq.append(add(grid(),...Object.entries(ffqFields).map(([k,v])=>field(l(k),v))));
 const ad=details(t('Previous plan adherence (separate from recall)','আগের পরিকল্পনা অনুসরণ (প্রকৃত খাওয়া থেকে আলাদা)'));
 const planOccasions=[...new Map((previousPlan?.offeredRows??[]).filter(x=>x.date<assessment.assessmentDate).map(x=>[rowKey(x),x])).values()];
 const adherence=planOccasions.map(x=>{
  const prior=previous?.adherence?.find(a=>a.planRecordId===previousPlanRecord?.id&&rowKey({...a,day:a.planDay})===rowKey(x));
  const outcome=sel(DIET_ADHERENCE,prior?.outcome??'unknown'),difficulty=sel(DIET_DIFFICULTIES,prior?.difficulty??'unknown');
  const sub=selectItem(sourceItems,prior?.substituteId?prior.substituteType+'|'+prior.substituteId:'',t('No linked substitute','বিকল্প সংযুক্ত নেই'));
  const names=(previousPlan?.input.items??[]).filter(a=>a.day===x.day&&a.occasion===x.occasion).map(a=>(lookup.get(sourceValue(a))??a.sourceId)+' ('+fmt(a.grams)+' g)').join(', ');
  const box=group(t('Day ','দিন ')+fmt(x.day)+' · '+l(x.occasion)+' · '+x.date);
  box.append(n('p',t('Planned: ','পরিকল্পনা: ')+names),add(grid(),field(t('What happened','বাস্তবে কী হয়েছে'),outcome),field(t('Reported difficulty','জানানো অসুবিধা'),difficulty),field(t('Substitute, if linked','বিকল্প খাবার, যদি জানা থাকে'),sub)));
  ad.append(box);
  return {read:()=>{const s=parseSource(sub.value);return {planRecordId:previousPlanRecord.id,planDay:x.day,occasion:x.occasion,outcome:outcome.value,difficulty:difficulty.value,substituteType:s.sourceType,substituteId:s.sourceId};}};
 });
 if(!adherence.length)ad.append(n('p',t('No past scheduled occasion in the latest saved draft. Use the actual recall independent of any plan.','সর্বশেষ সেভ করা খসড়ার কোনো বেলার তারিখ এখনও পেরোয়নি বা খসড়া নেই। পরিকল্পনা ছাড়াই প্রকৃত খাওয়ার তথ্য লিখুন।')));
 function observedInput(){
  const selectValues=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,v.value]));
  const a=adherence.map(x=>x.read()).filter(x=>x.outcome!=='unknown'||x.difficulty!=='unknown');
  return {kind:'child-diet-observed',actualConfirmed:actual.checked,completeRecall:complete.checked,atypical:atypical.value,breastfeeding:bf.value,supplements:sup.value,
   entries:inputs.map(x=>x.read()),context:selectValues(contextFields),ffq:selectValues(ffqFields),adherence:a};
 }
 const print=function(article){if(!openPrint(article))status.textContent=t('Allow the print window to open, or use the browser print controls.','প্রিন্ট উইন্ডো খোলার অনুমতি দিন অথবা ব্রাউজারের প্রিন্ট ব্যবহার করুন।');};
 function article(name){
  const p=n('article');p.lang=lang;return add(p,n('h1',l(name)),n('p',t('Local health information; share only with permission.','স্থানীয় স্বাস্থ্যতথ্য, শুধু অনুমতি নিয়ে শেয়ার করুন।')));
 }
 function renderObserved(r){
  const p=article('observed-report');
  const scene=r.scope==='complementary'?t('Complementary food; breastmilk not estimated.','পরিপূরক খাবার; বুকের দুধের পরিমাণ ধরা হয়নি।'):t('Recorded food/drink; a whole-diet comparison is allowed only when scope matches.','লেখা খাবার ও পানীয়; পূর্ণ খাদ্যের তুলনা শুধু পরিধি মিললে দেখানো হয়।');
  p.append(n('p',t('Assessment: ','মূল্যায়ন: ')+assessment.assessmentDate+' · '+fmt(r.age.completedMonths)+t(' completed months',' পূর্ণ মাস')),n('p',scene),
   n('p',t('One recalled day does not establish usual intake or deficiency. Being above a reference does not establish that a safety limit was exceeded. Subtotals can omit unknown foods or nutrients, and no breast milk or supplement nutrients are inferred.','এক দিনের খাওয়া থেকে স্বাভাবিক খাদ্যাভ্যাস বা পুষ্টির ঘাটতি নির্ধারণ করা যায় না। রেফারেন্সের চেয়ে বেশি হলেই নিরাপদ সীমা ছাড়িয়েছে বোঝায় না। অজানা খাবার বা পুষ্টিমান মোটে নেই। বুকের দুধ ও সাপ্লিমেন্টের পুষ্টিমান অনুমান করা হয়নি।')),
   n('p',t('Population dietary references are guide values, not the child’s exact requirement.','জনগোষ্ঠীর পুষ্টি রেফারেন্স নির্দেশক মান, এই শিশুর ব্যক্তিগত প্রয়োজন নয়।')),
   n('p',t('Reference version: ','রেফারেন্স সংস্করণ: ')+r.referenceVersion+t(' · Food data: ',' · খাদ্য ডাটা: ')+(r.sourceVersion??'—')),
   n('p',r.safety.allowed?t('No preventive planning block identified in the available inputs. This is not clinical clearance.','দেওয়া তথ্যে প্রতিরোধমূলক পরিকল্পনা আটকে দেওয়ার কারণ পাওয়া যায়নি। এটি ক্লিনিক্যাল ছাড়পত্র নয়।'):l(r.safety.reason)));
  const gr=r.findings.growth;
  p.append(n('h2',t('Growth screening and missing data','বৃদ্ধি স্ক্রিনিং ও অনুপস্থিত তথ্য')),table(['HAZ','WHZ/WLZ','WAZ','BAZ'],[[fmt(gr.haz.z),fmt(gr.wflz.z),fmt(gr.waz.z),fmt(gr.baz.z)]]),
   n('p',t('Unresolved amounts / unmapped items: ','অজানা পরিমাণ / উৎস না মেলা খাবার: ')+fmt(r.findings.missing.unknownAmounts)+' / '+fmt(r.findings.missing.unmappedFoods)+(r.findings.missing.incompleteRecall?t(' · Recall incomplete',' · তথ্য অসম্পূর্ণ'):'')));
  if(r.findings.iycf)p.append(n('p',t('Separate observed WHO/UNICEF feeding indicators are available in the IYCF panel.','প্রকৃত WHO/UNICEF খাওয়ানোর সূচক আলাদা IYCF অংশে আছে।')));
  p.append(n('h2',t('Reported feeding and household context','খাওয়ানো ও পরিবারের জানানো তথ্য')),
    n('p',Object.entries(r.findings.context).filter(([,v])=>v==='yes').map(([k])=>l(k)).join(', ')||t('No positive observation entered; this does not mean all risks are absent.','ইতিবাচক পর্যবেক্ষণ লেখা হয়নি; তাই বলে সব ঝুঁকি নেই বলা যায় না।')),
    n('h2',t('Recorded portions','লেখা পরিমাণ')),table([t('Meal/time','বেলা/সময়'),t('Food or drink','খাবার বা পানীয়'),t('Offered / consumed / leftover','দেওয়া / খাওয়া / অবশিষ্ট'),t('Usable consumed g','ব্যবহারযোগ্য খাওয়ার ওজন (গ্রাম)'),t('Amount basis','পরিমাণের ভিত্তি')],r.rows.map(x=>[
     l(x.occasion)+(x.time?' '+x.time:''),lang==='bn'&&x.bn||x.label||t('Unmapped food','উৎস না মেলা খাবার'),
     [x.offered,x.consumed,x.leftover].map(fmt).join(' / ')+' '+x.unit,fmt(x.grams),x.grams===null?t('Unknown','অজানা'):(x.estimated?t('Estimated','আনুমানিক'):t('Measured','মাপা'))+(x.derived?t(' (offered − leftover)',' (দেওয়া − অবশিষ্ট)'):'')
    ])),n('h2',t('Estimated amounts and reference comparison','আনুমানিক পরিমাণ ও রেফারেন্স তুলনা')),
    table([t('Nutrient','পুষ্টি উপাদান'),t('Known subtotal','জানা উপমোট'),t('Unresolved rows','অনির্ধারিত সারি'),t('Reference','রেফারেন্স'),t('Status','অবস্থা'),t('Difference / %','পার্থক্য / %')],Object.entries(r.summary).map(([k,v])=>{
     const c=r.comparison[k],reference=c?.reference;
     return [l(k),fmt(v.subtotal)+' '+v.unit,fmt(v.missing),reference?ref(reference.range.join('–')+' '+reference.unit,reference.url):'—',c?l(c.status):'—',
      c&&'difference'in c?fmt(c.difference)+' '+v.unit+(c.percent!==null?' / '+fmt(c.percent)+'%':''):'—'];
    })));
  report.replaceChildren(p,button(t('Print professional dietary assessment','পেশাজীবীর খাওয়ার মূল্যায়ন প্রিন্ট'),()=>print(p)));
 }
 async function runObserved({save=false,fromSaved=false}={}){
  const data=fromSaved?previous:observedInput();
  const current=await fresh();
  observed=buildChildDietAssessment({...current,recall:data});
  if(save){
   book=await withStore(db=>db.saveRecall(current.assessment,data,book.revision));
   status.textContent=t('Actual recall saved as a new immutable record.','প্রকৃত খাওয়ার তথ্য নতুন অপরিবর্তনীয় রেকর্ড হিসেবে সেভ হয়েছে।');onDirty?.(false);
  }
  renderObserved(observed);updateEligibility();
 }
 observe.append(controls,obsRows,button(t('Add food or drink','খাবার বা পানীয় যোগ করুন'),()=>{if(inputs.length<80){rowEditor();observe.dispatchEvent(new Event('input'));}}),ctx,ffq,ad,
  button(t('Calculate actual recall preview','প্রকৃত খাওয়ার হিসাব দেখুন'),busy(()=>runObserved())),
  button(t('Save actual dietary assessment','প্রকৃত খাওয়ার মূল্যায়ন সেভ করুন'),busy(()=>runObserved({save:true}))));
 observe.addEventListener('input',()=>onDirty?.(true));
 if(demo)observe.querySelectorAll('button').forEach(b=>{if(b.textContent===t('Save actual dietary assessment','প্রকৃত খাওয়ার মূল্যায়ন সেভ করুন'))b.disabled=true;});
 panel.append(observe,report);
 const planner=details(t('Build a one-day or seven-day preventive draft','এক দিনের বা সাত দিনের প্রতিরোধমূলক খসড়া তৈরি করুন'));
 const planStatus=n('p'),planContent=n('div'),planOutput=n('div');
 planner.append(planStatus,n('p',t('General caregiver guidance: notice hunger and fullness cues and do not pressure the child. Talk with a health worker if feeding is difficult; this screen does not give treatment instructions.','অভিভাবকের জন্য সাধারণ পরামর্শ: ক্ষুধা ও তৃপ্তির সংকেত দেখুন, খেতে চাপ দেবেন না। খাওয়াতে অসুবিধা হলে স্বাস্থ্যকর্মীর সঙ্গে কথা বলুন। এখানে চিকিৎসার নির্দেশ দেওয়া হয় না।')),planContent,planOutput);
 const autoControls=n('div'),autoOutput=n('div');
 const autoDays=sel(['1','7'],'1');
 const textureChoices=age.completedMonths<9?['mashed']:age.completedMonths<24?['mashed','finely-chopped']:['mashed','finely-chopped','reviewed-family'];
 const autoTexture=sel(textureChoices,null,t('Choose texture already tolerated with these foods','খাবারগুলো যে টেক্সচারে আগে খেয়েছে তা বাছুন'));
 const chartStatus=n('p');chartStatus.setAttribute('role','status');
 const savedChartInput=previous?.actualConfirmed===true?JSON.stringify(observedInput()):null;
 const getChart=async()=>{
  const current=await fresh(),input=observedInput();
  if(!input.actualConfirmed&&savedChartInput===JSON.stringify(input))input.actualConfirmed=true;
  return buildObservedDietChart({...current,recall:input,days:Number(autoDays.value),texture:autoTexture.value});
 };
 const chartReasons={
  'need-texture':t('Select an age-appropriate texture that the child already tolerates with these foods.','এই খাবারগুলো শিশু যে বয়স-উপযোগী গঠনে আগে খেয়েছে, তা বাছুন।'),
  'need-usual-recall':t('Enter the previous day’s usual foods and quantities, and confirm the recall above.','ওপরে আগের দিনের স্বাভাবিক খাবার ও পরিমাণ লিখে নিশ্চিত করুন।'),
  'need-matching-foods':t('No matching food with a known consumed amount was found. Check the food, weight, preparation and added ingredients in the recall.','মেলে এমন খাবারের খাওয়ার পরিমাণ পাওয়া যায়নি। খাবার, ওজন, প্রস্তুতি ও যোগ করা উপকরণ যাচাই করুন।'),
  'feeding-stage-changes':t('The child changes age band this week. Use the one-day chart instead.','এই সপ্তাহে শিশুর বয়স-ধাপ বদলাবে। এক দিনের চার্ট বাছুন।')
 };
 function showChart(chart){
  const a=n('article');a.lang=lang;
  a.append(n('h3',t('Automatic meal chart · draft','স্বয়ংক্রিয় ডায়েট চার্ট · খসড়া')),
   n('p',t('Based only on the foods and amounts already eaten. This is not a complete diet, nutrition target or treatment. It does not replace milk feeding or fluids. Follow hunger and fullness cues.','শুধু আগে খাওয়া খাবার ও পরিমাণ থেকে তৈরি। এটি পূর্ণ খাদ্যতালিকা, পুষ্টির লক্ষ্য বা চিকিৎসা নয়। দুধ বা পানীয়ের বিকল্প নয়। শিশুর ক্ষুধা ও তৃপ্তির সংকেত মানুন।')),
   n('p',t('Previously tolerated texture: ','আগে যে গঠনে খেয়েছে: ')+l(chart.texture)),
   n('p',t('Foods included: ','খাবারের ধরন: ')+fmt(chart.distinctFoods)+t(' · Recall entries not used: ',' · আগের দিনের বাদ পড়া সারি: ')+fmt(chart.omitted)));
  if(chart.repeatBaseline)a.append(n('p',t('The week repeats one recorded day. Review food variety before using it as a weekly routine.','সাত দিনেই নথিভুক্ত এক দিনের খাবার বসেছে। সাপ্তাহিক রুটিন বানানোর আগে খাবারের বৈচিত্র্য দেখুন।')));
  a.append(ref(age.completedMonths<24?t('WHO feeding guidance','WHO খাওয়ানোর নির্দেশিকা'):t('Bangladesh dietary guidelines (ages 2–5)','বাংলাদেশের খাদ্য নির্দেশিকা (২–৫ বছর)'),
   age.completedMonths<24?refs.feeding:'https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf#page=64'));
  for(const day of chart.days){
   a.append(n('h4',t('Day ','দিন ')+fmt(day.day)+' · '+day.date),table([t('Meal/time','বেলা/সময়'),t('Food','খাবার'),t('Grams','গ্রাম'),t('Preparation','প্রস্তুতি')],day.rows.map(r=>[
    l(r.occasion)+(r.time?' '+r.time:''),lang==='bn'&&r.bn||r.label,fmt(r.grams)+(r.estimated?t(' (estimated)',' (আনুমানিক)'):''),l(r.preparation)
   ])));
   const energy=day.summary.energy_kcal?.subtotal;
   if(Number.isFinite(energy))a.append(n('p',t('Energy in listed foods: ','তালিকায় থাকা খাবারের শক্তি: ')+fmt(energy)+' kcal'));
  }
  autoOutput.replaceChildren(a,button(t('Print draft chart','খসড়া চার্ট প্রিন্ট করুন'),busy(async()=>{
   const popup=d.defaultView.open('','_blank','popup,width=800,height=700');
   if(!popup)throw Error(t('Allow the print window to open.','প্রিন্ট উইন্ডো খোলার অনুমতি দিন।'));
   try{const current=await getChart();if(!a.isConnected||JSON.stringify(current)!==JSON.stringify(chart))throw Error(t('The inputs changed. Generate a fresh chart.','তথ্য বদলেছে। নতুন চার্ট বানান।'));
    if(!openPrint(a,popup))throw Error(t('Could not open the print view.','প্রিন্ট ভিউ খোলা যায়নি।'));
   }catch(e){popup.close();throw e;}
  })));
 }
 autoControls.append(n('p',t('Reuse matched foods and consumed weights from the previous-day recall. No new portion size is guessed.','আগের দিনের খাওয়ার তথ্য থেকে মিলে যাওয়া খাবার ও খাওয়া গ্রাম ব্যবহার হবে। নতুন পরিমাণ অনুমান করা হবে না।')),
  add(grid(),field(t('Automatic chart length','স্বয়ংক্রিয় চার্টের দিনের সংখ্যা'),autoDays),field(t('Texture already tolerated','আগে খাওয়া খাবারের গঠন'),autoTexture)),
  button(t('Generate diet chart','ডায়েট চার্ট তৈরি করুন'),busy(async()=>{
   const snap=JSON.stringify([observedInput(),autoDays.value,autoTexture.value]);
   autoOutput.replaceChildren();chartStatus.textContent='';
   const result=await getChart();
   if(snap!==JSON.stringify([observedInput(),autoDays.value,autoTexture.value]))return;
   if(result.status==='preview')showChart(result);
   else chartStatus.textContent=chartReasons[result.status]??l(result.status);
  })),chartStatus,autoOutput);
 autoControls.addEventListener('input',()=>{autoOutput.replaceChildren();chartStatus.textContent='';});
 const openChartRecall=button(t('Open previous-day food record','আগের দিনের খাবারের তথ্য খুলুন'),()=>{observe.open=true;observe.querySelector('summary').focus();});
 planner.insertBefore(openChartRecall,planContent);
 planner.insertBefore(autoControls,planContent);
 const planRows=n('div'),planInputs=[];
 const days=sel(['1','7'],previousPlan?.input.days?.toString()??'1'),goal=sel(DIET_GOALS,previousPlan?.input.goal),followUp=input('date',previousPlan?.input.followUpDate??dietPlanDate(childToday(),7));
 const [reviewLabel,review]=choice(t('I reviewed exact foods, deliberate portions, texture, preparation, allergy and choking risks; this is a preventive draft, not treatment.','সঠিক খাবার, পরিমাণ, গঠন, প্রস্তুতি, অ্যালার্জি ও গলায় আটকে যাওয়ার ঝুঁকি পর্যালোচনা করেছি। এটি প্রতিরোধমূলক খসড়া, চিকিৎসা নয়।'));
 const actionInput=Object.fromEntries(DIET_ACTIONS.map(k=>[k,choice(l(k),previousPlan?.input.actions?.includes(k))]));
 function pRow(value={}){
  const g=group(t('Planned item / alternative','পরিকল্পিত খাবার / বিকল্প'));
  const day=sel(['1','2','3','4','5','6','7'],String(value.day??1)),occasion=sel(DIET_OCCASIONS,value.occasion),time=input('time',value.time),
    source=selectItem(sourceItems,sourceValue(value),t('Choose exact food or recipe','সঠিক খাবার বা রেসিপি বাছুন')),grams=quant(value.grams),texture=sel(DIET_TEXTURES,value.texture),
    prep=sel(DIET_PREPARATIONS.filter(x=>x!=='unknown'),value.preparation),
    alt=selectItem(sourceItems,sourceValue(value.alternative),t('No alternative entered','বিকল্প লেখা হয়নি'));
  const [checkedLabel,checked]=choice(t('Checked age, safety and kitchen preparation for this item and any named alternative','এই খাবার ও বিকল্পের বয়স উপযোগিতা, নিরাপত্তা ও প্রস্তুতি যাচাই করেছি'),false);
  const x={read:()=>({...parseSource(source.value),day:Number(day.value),occasion:occasion.value,time:time.value||null,grams:number(grams.value),texture:texture.value,preparation:prep.value,alternative:alt.value?parseSource(alt.value):null,reviewed:checked.checked})};
  g.append(add(grid(),field(t('Day','দিন'),day),field(t('Occasion','বেলা'),occasion),field(t('Approximate time','আনুমানিক সময়'),time),
   field(t('Food or recipe','খাবার বা রেসিপি'),source),field(t('Planned edible/cooked grams','পরিকল্পিত খাওয়ার উপযোগী বা রান্না-করা ওজন (গ্রাম)'),grams),field(t('Texture','খাবারের গঠন'),texture),
   field(t('Preparation','প্রস্তুতি'),prep),field(t('Discussed alternative (no automatic portion)','আলোচিত বিকল্প (পরিমাণ স্বয়ংক্রিয় নয়)'),alt),checkedLabel),
   button(t('Remove planned item','পরিকল্পিত খাবার সরান'),()=>{planInputs.splice(planInputs.indexOf(x),1);g.remove();planDraft=null;planOutput.replaceChildren();onDirty?.(true);}));
  for(const z of [source,grams,texture,prep,alt])z.addEventListener('input',()=>{checked.checked=false;review.checked=false;});
  planInputs.push(x);planRows.append(g);
 }
 function currentContext(){return observedInput().context;}
 function renderPlan(p,saved=false,historical=false){
  const a=article('caregiver-report');
  a.append(n('p',(historical?t('Historical draft, not current feeding instructions','পুরোনো খসড়া, বর্তমান খাওয়ানোর নির্দেশ নয়'):saved?t('Saved preventive draft','সেভ করা প্রতিরোধমূলক খসড়া'):t('Preventive draft for review','পর্যালোচনার জন্য প্রতিরোধমূলক খসড়া'))+' · '+p.reviewDate+' · '+p.stage+t(' completed months',' পূর্ণ মাস')),
   n('p',t('Follow the child’s hunger and fullness cues; never force eating. Discuss the listed texture, allergies and safe preparation with your health worker. A planned amount is not a target the child must finish. A named alternative does not have an approved quantity.','শিশুর ক্ষুধা ও তৃপ্তির সংকেত দেখুন। খেতে জোর করবেন না। খাবারের গঠন, অ্যালার্জি ও নিরাপদ প্রস্তুতি নিয়ে স্বাস্থ্যকর্মীর সঙ্গে কথা বলুন। পরিকল্পিত পরিমাণ শেষ করতেই হবে এমন নয়। নাম লেখা বিকল্পের পরিমাণ অনুমোদিত নয়।')),
   n('p',t('Goal: ','লক্ষ্য: ')+l(p.goal)),add(n('ul'),...p.actions.map(x=>n('li',l(x)))),n('p',t('Follow-up: ','ফলোআপ: ')+p.followUpDate),
   ref(t('WHO complementary feeding guidance (6–23 months)','WHO পরিপূরক খাবারের নির্দেশিকা (৬–২৩ মাস)'),refs.feeding));
  for(const dy of p.days)a.append(n('h2',t('Day ','দিন ')+fmt(dy.day)+' · '+dy.date),table([t('Meal/time','বেলা/সময়'),t('Food','খাবার'),t('Planned grams','পরিকল্পিত গ্রাম'),t('Preparation / texture','প্রস্তুতি / গঠন'),t('Alternative to discuss','আলোচনার বিকল্প')],
   dy.rows.map(r=>[l(r.occasion)+(r.time?' '+r.time:''),lang==='bn'&&r.bn||r.label,fmt(r.grams),l(r.preparation)+' / '+l(r.texture),lang==='bn'&&r.alternative?.bn||r.alternative?.label||'—'])));
  const breakdown=n('div');
  for(const dy of p.days)if(dy.summary)breakdown.append(n('h4',t('Day ','দিন ')+fmt(dy.day)+' · '+dy.date),
   table([t('Nutrient','পুষ্টি উপাদান'),t('Planned known subtotal, not consumption','পরিকল্পিত জানা উপমোট, প্রকৃত খাওয়া নয়'),t('Rows unresolved','অনির্ধারিত সারি')],
   Object.entries(dy.summary).map(([k,v])=>[l(k),fmt(v.subtotal)+' '+v.unit,fmt(v.missing)])));
  planOutput.replaceChildren(a,breakdown);
  if(!historical)planOutput.insertBefore(button(t('Open print view for the current caregiver draft','বর্তমান খসড়ার প্রিন্ট ভিউ খুলুন'),busy(async()=>{
   const captured=planDraft,input=planInputSnapshot;
   if(captured!==p||!input)throw Error(t('Current draft review is required.','বর্তমান খসড়ার পর্যালোচনা দরকার।'));
   const popup=d.defaultView.open('','_blank','popup,width=800,height=700');
   if(!popup)throw Error(t('Allow the print window to open.','প্রিন্ট উইন্ডো খোলার অনুমতি দিন।'));
   try{
    const latest=buildChildDietPlan({...await fresh(),recall:{context:currentContext()},plan:input});
    if(planDraft!==captured||JSON.stringify(latest)!==JSON.stringify(captured))throw Error(t('Inputs changed; review before printing.','তথ্য বদলেছে, প্রিন্টের আগে পর্যালোচনা করুন।'));
    if(!openPrint(a,popup))throw Error(t('Could not open the print view.','প্রিন্ট ভিউ খোলা যায়নি।'));
   }catch(e){popup.close();throw e;}
  })),breakdown);
 }
 function renderHistorical(p){
  const input=p.input;
  const days=Array.from({length:input.days},(_,i)=>({day:i+1,date:p.offeredRows.find(x=>x.day===i+1)?.date,rows:input.items.filter(x=>x.day===i+1).map(x=>({...x,label:x.sourceId,bn:'',alternative:x.alternative?{...x.alternative,label:x.alternative.sourceId}:null}))}));
  renderPlan({reviewDate:input.reviewDate,followUpDate:input.followUpDate,goal:input.goal,actions:input.actions,stage:p.stage,days},true,true);
 }
 function updateEligibility(){
  const e=childDietEligibility({assessment,assessmentResult,hasOpenReferral,knownAllergens,careProfileRevision,context:currentContext()});
  planStatus.textContent=e.allowed?t('Available as a reviewed preventive draft; no formula, dose, target prescription or treatment recommendation.','পর্যালোচিত প্রতিরোধমূলক খসড়া করা যাবে। ফর্মুলা, সাপ্লিমেন্টের ডোজ বা চিকিৎসার পরামর্শ দেওয়া হয় না।'):l(e.reason);
  autoControls.hidden=!e.allowed||demo;
  openChartRecall.hidden=e.reason==='urgent-referral'||demo;
  if(e.allowed&&typeof authorizeDietItem!=='function')planStatus.textContent=t('You can generate a chart draft from recorded food. Professionally reviewed interventions remain separate.','লেখা খাবার থেকে চার্টের খসড়া করা যাবে। পেশাজীবীর অনুমোদিত পরিকল্পনা আলাদা।');
  planContent.hidden=!e.allowed||typeof authorizeDietItem!=='function'||demo;
 }
 const preview=busy(async()=>{
  const o=await fresh();
  const input={
   days:Number(days.value),reviewDate:childToday(),followUpDate:followUp.value,goal:goal.value,actions:Object.keys(actionInput).filter(k=>actionInput[k][1].checked),
   items:planInputs.map(x=>x.read()),reviewConfirmed:review.checked
  };
  planDraft=buildChildDietPlan({...o,recall:{context:currentContext()},plan:input});planInputSnapshot=input;renderPlan(planDraft);
 });
 planContent.append(add(grid(),field(t('Draft length in days','খসড়ার দিনের সংখ্যা'),days),field(t('Shared goal','সম্মত লক্ষ্য'),goal),field(t('Planned follow-up date','ফলোআপের তারিখ'),followUp),reviewLabel),
  add(group(t('Caregiver, preparation, WASH or follow-up actions','পরিচর্যা, খাবার প্রস্তুতি, পানি-স্যানিটেশন বা ফলোআপের কাজ')),...Object.values(actionInput).map(v=>v[0])),
  planRows,button(t('Add planned item','পরিকল্পিত খাবার যোগ করুন'),()=>{if(planInputs.length<84){planDraft=null;planOutput.replaceChildren();pRow();onDirty?.(true);}}),
  button(t('Review preventive draft','প্রতিরোধমূলক খসড়া পর্যালোচনা'),preview),button(t('Save reviewed intervention as a new record','পর্যালোচিত খসড়া নতুন রেকর্ড হিসেবে সেভ করুন'),busy(async()=>{
   if(!planDraft)throw Error(t('Preview and review the current draft first.','বর্তমান খসড়া আগে পর্যালোচনা করুন।'));
   const old=planDraft,input=planInputSnapshot,o=await fresh();
   if(old!==planDraft||!input)throw Error(t('Draft changed; open a fresh review.','খসড়া বদলেছে, নতুন করে পর্যালোচনা করুন।'));
   const latest=buildChildDietPlan({...o,recall:{context:currentContext()},plan:input});
   if(old!==planDraft||JSON.stringify(old)!==JSON.stringify(latest))throw Error(t('Sources or assessment changed; review again.','উৎস বা মূল্যায়ন বদলেছে, আবার পর্যালোচনা করুন।'));
   book=await withStore(db=>db.savePlan(o.assessment,latest,book.revision));onDirty?.(false);
   status.textContent=t('Intervention saved as a new immutable visit record.','পরিকল্পনা নতুন অপরিবর্তনীয় মূল্যায়ন-রেকর্ড হিসেবে সেভ হয়েছে।');renderPlan(planDraft,true);renderHistory();
  })));
 (previousPlan?.input.items??[{}]).forEach(pRow);
 planContent.addEventListener('input',()=>{planDraft=null;planOutput.replaceChildren();onDirty?.(true);});
 observe.addEventListener('input',()=>{planDraft=null;planOutput.replaceChildren();autoOutput.replaceChildren();chartStatus.textContent='';updateEligibility();});
 const history=details(t('Saved dietary and intervention history','খাওয়ার মূল্যায়ন ও পরিকল্পনার ইতিহাস'));
 function renderHistory(){
  while(history.children.length>1)history.lastChild.remove();
  if(!book.records.length){history.append(n('p',t('No local record yet.','এখনও স্থানীয় রেকর্ড নেই।')));return;}
  history.append(add(n('ul'),...book.records.slice().reverse().map(r=>add(n('li'),
   n('span',r.recordedAt.slice(0,10)+' · '+t('Visit revision ','মূল্যায়ন সংস্করণ ')+fmt(r.visitRevision)+' · #'+fmt(r.sequence)+' '),
   button(r.kind==='plan'?t('View saved draft, read-only','সেভ করা খসড়া দেখুন'):t('View saved recall (recalculate from current sources)','সেভ করা খাওয়ার তথ্য দেখুন (বর্তমান উৎসে পুনর্হিসাব)'),busy(async()=>{
    if(r.kind==='plan'){renderHistorical(r.data);planner.open=true;}
    else if(r.visitRevision===assessment.revision)renderObserved(buildChildDietAssessment({...await fresh(),recall:r.data}));
    else throw Error(t('This recall belongs to an older visit revision. It is retained but not reinterpreted using a newer visit.','এই খাওয়ার তথ্য পুরোনো মূল্যায়ন সংস্করণের। রেকর্ড রাখা আছে, নতুন সংস্করণ দিয়ে আবার বিচার করা হয়নি।'));
   }))))));
 }
 renderHistory();panel.append(planner,history);updateEligibility();
 if(initialMode==='plan')planner.open=true;
 else if(initialMode==='analysis'){
  if(previous)await runObserved({fromSaved:true}).catch(()=>{status.textContent=t('Saved assessment could not be recalculated from the current source.','বর্তমান উৎস থেকে সেভ করা মূল্যায়নের হিসাব করা যায়নি।');});
  else report.append(n('p',t('Enter and save an actual recall to display the integrated dietary analysis.','সমন্বিত খাদ্য মূল্যায়ন দেখতে প্রকৃত খাওয়ার তথ্য দিন ও সেভ করুন।')));
 }else observe.open=true;
}
