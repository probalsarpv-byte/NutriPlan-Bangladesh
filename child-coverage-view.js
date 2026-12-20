import {CHILD_REQUIREMENT_LABELS,childRequirements} from './child-requirements-core.js';
import {val} from './core.js';

const scopeFields = {whole:'wholeDietDaily',complementary:'complementaryDaily',upper:'upperLimitsDaily',milk:'breastmilkContributionDaily'};
const incompatible = new Set(['vitamin_a_req_mcg','folate_dfe_mcg','fat_pct_energy','vitamin_a_rae_mcg']);
const rawKeyFor = key => ({vitamin_a_req_mcg:'vitamin_a_mcg',vitamin_a_rae_mcg:'vitamin_a_mcg',folate_dfe_mcg:'folate_mcg',fat_pct_energy:'fat_g'})[key] ?? key;
export function catalogueCoverage(foods, key) {
 const rawKey=rawKeyFor(key), safe=Array.isArray(foods)?foods:[];
 let numeric=0, trace=0;
 for(const food of safe){if(val(food?.[rawKey])!==null)numeric++;else if(food?.[rawKey]==='Tr')trace++;}
 return {numeric,trace,missing:safe.length-numeric-trace,total:safe.length,rawKey,comparable:!incompatible.has(key)};
}
export function childReferenceCoverage({profile, state, scope='whole'}={}) {
 if(!Object.hasOwn(scopeFields,scope))throw new Error('Unknown reference scope');
 const result=childRequirements(profile), refs=result[scopeFields[scope]]??{};
 const keys=scope==='whole'?[...new Set([...Object.keys(refs),...Object.keys(result.upperLimitsDaily??{})])]:Object.keys(refs);
 return {datasetVersion:result.datasetVersion??null, rows:keys.map(key=>({key, reference:refs[key]??null, coverage:catalogueCoverage(state?.foods,key), label:state?.registry?.[key]?.label??key})), notes:result.notes??[]};
}
export function mountChildCoverage(host,{ageMonths,sex,breastfeeding='unknown',state,lang='en'}={}) {
 const doc=host.ownerDocument,t=(en,bn)=>lang==='bn'?bn:en;
 const h=(tag,text,attrs={})=>{const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;for(const[k,v]of Object.entries(attrs))el.setAttribute(k,v);return el;};
 const selector=(label,name,opts)=>{const wrap=h('label',label),s=h('select',undefined,{name});for(const [v,a,b]of opts)s.append(h('option',t(a,b),{value:v}));wrap.append(s);return {wrap,s};};
 const fmt = new Intl.NumberFormat(lang==='bn'?'bn-BD':'en',{maximumFractionDigits:4});
 const header=h('h2',t('Nutrient reference and data coverage','পুষ্টি রেফারেন্স ও তথ্যের প্রাপ্যতা'));
 if(!Number.isInteger(ageMonths)){host.append(header,h('p',t('Choose an assessment with exact age first.','প্রথমে সঠিক বয়সসহ একটি মূল্যায়ন বাছুন।')));return;}
 const scope=selector(t('Reference scope','রেফারেন্সের পরিসর'),'reference-scope',[
  ['whole','Total daily diet','পুরো দিনের খাদ্য'],['complementary','Complementary foods only','শুধু পরিপূরক খাবার'],
  ['upper','Upper limits','ঊর্ধ্বসীমা'],['milk','Breast milk contribution','বুকের দুধের অবদান']]);
 const iron=selector(t('Reviewed iron bioavailability assumption','আয়রন শোষণের পর্যালোচিত অনুমান'),'iron-bioavailability',
  [['','Not established','প্রতিষ্ঠিত নয়'],...[5,10,12,15].map(x=>[x+'',x+'%',x+'%'])]);
 const zinc=selector(t('Reviewed zinc bioavailability assumption','জিঙ্ক শোষণের পর্যালোচিত অনুমান'),'zinc-bioavailability',
  [['','Not established','প্রতিষ্ঠিত নয়'],['low','Low','কম'],['moderate','Moderate','মাঝারি'],['high','High','বেশি']]);
 const controls=h('div',undefined,{class:'cn-fields cn-no-print'}),out=h('div',undefined,{class:'cn-scroll',tabindex:'0'});
 controls.append(scope.wrap,iron.wrap,zinc.wrap);
 host.append(header,h('p',t('Catalogue coverage counts food records, not the foods this child ate. References are not a diagnosis or automatic portion target.','ক্যাটালগে কত খাবারের তথ্য আছে তা এখানে দেখায়; শিশু কী খেয়েছে তা নয়। রেফারেন্স রোগনির্ণয় বা খাবারের পরিমাণ ঠিক করে না।')),controls,out);
 function draw(){
  out.replaceChildren();
  try{
   const result=childReferenceCoverage({profile:{ageMonths,sex,breastfeeding,ironBioavailabilityPct:iron.s.value?Number(iron.s.value):null,zincBioavailability:zinc.s.value||null},state,scope:scope.s.value});
   if(!result.rows.length){out.append(h('p',t('No applicable estimate has been established for this scope.','এই পরিসরে প্রযোজ্য অনুমান পাওয়া যায়নি।')));return;}
   const tbl=h('table',undefined,{class:'cn-table'}), head=h('thead'), hr=h('tr'),body=h('tbody');
   for(const label of [t('Nutrient','পুষ্টি উপাদান'),t('Reference and type','রেফারেন্স ও ধরন'),t('Food composition coverage','খাদ্যের পুষ্টিমান তথ্য'),t('Source and review','উৎস ও পর্যালোচনা')])hr.append(h('th',label,{scope:'col'}));
   head.append(hr);tbl.append(head,body);
   if(result.datasetVersion)out.append(h('p',t('Dataset version: ','ডেটাসেট সংস্করণ: ')+result.datasetVersion));
   for(const {key,reference:r,coverage:c,label} of result.rows){
    const tr=h('tr'), source=h('td');
    tr.append(h('td',CHILD_REQUIREMENT_LABELS[key]?.[lang==='bn'?1:0]??label.replaceAll('_',' ')));
    const amount=r&&Array.isArray(r.range)?(r.range[0]===r.range.at(-1)?fmt.format(r.range[0]):r.range.map(x=>fmt.format(x)).join('–'))+' '+r.unit+' · '+(r.kind??r.type??''):t('Unavailable / not applicable','অনুপলব্ধ / প্রযোজ্য নয়');
    tr.append(h('td',amount));
    const counts=fmt.format(c.numeric)+'/'+fmt.format(c.total)+' '+t('numeric','সংখ্যায় প্রকাশিত')+' · '+fmt.format(c.trace)+' '+t('trace','অতি সামান্য');
    tr.append(h('td',counts+(c.comparable?'':' · '+t('different definition; do not compare directly','সংজ্ঞা ভিন্ন; সরাসরি তুলনা নয়'))));
    if(r){
     if(typeof r.url==='string'&&/^https:\/\//.test(r.url))source.append(h('a',r.id,{href:r.url,target:'_blank',rel:'noopener noreferrer',referrerpolicy:'no-referrer'}));
     source.append(h('div',r.reviewStatus??t('External review pending','স্বতন্ত্র পর্যালোচনা বাকি')),h('small',r.limitations??''));
    }else source.append(h('small',t('Additional evidence or confirmed inputs required','বাড়তি প্রমাণ বা নিশ্চিত ইনপুট দরকার')));
    tr.append(source);body.append(tr);
   }
   out.append(tbl);
  }catch(e){out.append(h('p',t('Reference unavailable: ','রেফারেন্স পাওয়া যায়নি: ')+e.message,{role:'status'}));}
 }
 controls.addEventListener('change',draw);draw();
}
