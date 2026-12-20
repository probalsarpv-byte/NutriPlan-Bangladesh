// WHO–UNICEF 2021 IYCF, Part 2 pp. 31–39, Annexes 6–8.
// Exact method at https://data.unicef.org/wp-content/uploads/2021/04/Indicators-for-assessing-infant-and-young-child-feeding-practices.pdf
const version = 'WHO-UNICEF-IYCF-2021';
const range = (q,n) => Array.from({length:n}, (_,i)=>q+String.fromCharCode(65+i));
const food = range('7',18), liquid = range('6',10);
const milk = ['6B','6C','6D'];
const produce = ['7C','7E','7F','7G','7H'];
const flesh = ['7I','7J','7K','7M'];
export const IYCF_GROUPS = Object.freeze({
 breastMilk: ['4'], starchyStaples: ['7B','7D'], pulsesNutsSeeds: ['7N'],
 dairy: [...milk,'7A','7O'], fleshFoods: flesh, eggs: ['7L'],
 vitaminARichProduce: ['7C','7E','7G'], otherProduce: ['7F','7H']
});
Object.values(IYCF_GROUPS).forEach(Object.freeze);
export const IYCF_RULES = Object.freeze(Object.fromEntries(Object.entries({
 EBF: [4,34,'exclusive breastfeeding','একমাত্র বুকের দুধ খাওয়ানো',0,183],
 ISSSF: [7,35,'solid, semi-solid or soft food consumption','শক্ত, আধা-শক্ত বা নরম খাবার গ্রহণ',183,274],
 MDD: [8,35,'minimum dietary diversity','ন্যূনতম খাদ্যবৈচিত্র্য',183,730],
 MMF: [9,36,'minimum meal frequency','ন্যূনতম খাবার দেওয়ার সংখ্যা',183,730],
 MMFF: [10,37,'minimum milk-feed frequency (not breastfed)','ন্যূনতম দুধ খাওয়ানোর সংখ্যা (বুকের দুধ না খেলে)',183,730],
 MAD: [11,38,'minimum acceptable diet','ন্যূনতম গ্রহণযোগ্য খাদ্যাভ্যাস',183,730],
 EFF: [12,38,'egg or flesh food consumption','ডিম বা মাছ-মাংস খাওয়া',183,730],
 SWB: [13,39,'sweet beverage consumption','মিষ্টি পানীয় গ্রহণ',183,730],
 UFC: [14,39,'selected unhealthy food consumption','নির্বাচিত অস্বাস্থ্যকর খাবার গ্রহণ',183,730],
 ZVF: [15,39,'zero vegetable or fruit consumption','ফল ও সবজি কোনোটিই না খাওয়া',183,730],
 CBF: [6,35,'continued breastfeeding','বুকের দুধ খাওয়ানো অব্যাহত',365,730],
 MixMF: [5,34,'mixed milk feeding','মিশ্র দুধ খাওয়ানো',0,183]
}).map(([key,[n,p,en,bn,minAgeDays,maxAgeDaysExclusive]])=>[key,Object.freeze({
 id: version+'-'+n, title:'Indicators for assessing infant and young child feeding practices: definitions and measurement methods',
 publicationYear:2021, edition:'2021 revision', url:'https://www.who.int/publications/i/item/9789240018389',
 section:'Part 2, indicator '+n+', printed p. '+p+'; Box 3; Annex 7',
 minAgeDays,maxAgeDaysExclusive,population:'children in indicator-specific age range with previous-day daytime and night-time feeding recall',
 units:'boolean observation; percentage of eligible children only when aggregating',
 label:{en,bn}, limitations:'One previous-day recall is not a measure of usual diet or clinical adequacy. Survey age-days conventions are not clinical feeding-stage boundaries.',
 reviewStatus:'source cross-checked; independent scientific review pending',datasetVersion:version
})])));
const validIycfAge = ageDays=>Number.isSafeInteger(ageDays)&&ageDays>=0;
const inIycfAgeRange = (ageDays,rule)=>validIycfAge(ageDays)&&ageDays>=rule.minAgeDays&&ageDays<rule.maxAgeDaysExclusive;

/** Individual applicability only. Input age is the exact age in days on the
 * assessment date; Annex 7 age conventions do not define clinical feeding stages.
 * For MMFF only, a missing breastfeeding answer does not establish eligibility.
 * Use calculateIycf ratings for actual observation and survey denominators. */
export function getIycfApplicability({ageDays,breastfeedingObserved}={}){
 return Object.fromEntries(Object.entries(IYCF_RULES).map(([k,rule])=>[k,
  !validIycfAge(ageDays)?'age_unknown':!inIycfAgeRange(ageDays,rule)?'not_applicable':
   k!=='MMFF'||breastfeedingObserved===false?'applicable':
    breastfeedingObserved===true?'not_applicable':'breastfeeding_status_unknown']));
}
const answer = v=>v===1?true:v===2?false:null;
const count = v=>Number.isInteger(v)&&v>=0&&v<=7?v:null;
const positiveCount = v=>v===0?null:v;
const not = v=>v===null?null:!v;
const any = values=>values.includes(true)?true:values.every(x=>x===false)?false:null;
const all = values=>values.includes(false)?false:values.every(x=>x===true)?true:null;
const atLeast = (values,n)=> {
 const min = values.reduce((a,b)=>a+(b??0),0);
 return min>=n?true:values.includes(null)?null:false;
};
const whenUnknown = (first,second)=>first===second?first:null;

/**
 * Official questionnaire keys, without leading Q (e.g. "4", "6Bnum", "7L", "8").
 * Binary codes 1=yes, 2=no, 9=unknown; counts 0..7 (7 means 7+) or 9=unknown.
 * No names required. Caller supplies validated ageDays from recall assessment date.
 * Type discriminator is mandatory; never derive actual intake from a menu.
 */
export function calculateIycf({ageDays, recall}={}) {
 const validAge=validIycfAge(ageDays);
 const hasRecall=recall?.kind==='observed_previous_day_night'&&recall.responses!=null&&typeof recall.responses==='object'&&!Array.isArray(recall.responses);
 const responses=hasRecall?recall.responses:{};
 const q=(key)=>answer(Object.hasOwn(responses,key)?responses[key]:null);
 const c=(key)=>count(Object.hasOwn(responses,key)?responses[key]:null);
 const yes=(keys)=>any(keys.map(q));
 const bf=q('4');
 const groups=Object.fromEntries(Object.entries(IYCF_GROUPS).map(([key,fields])=>[key,yes(fields)]));
 const mdd=atLeast(Object.values(groups).map(v=>v===null?null:Number(v)),5);
 const surveyMdd=Object.values(groups).filter(v=>v===true).length>=5;
 const portionCounts=milk.map(k=>q(k)===false?0:q(k)===true?positiveCount(c(k+'num')):null);
 const yogurt=q('7A')===false?0:q('7A')===true?positiveCount(c('7Anum')):null;
 const solids=c('8');
 const nonBfMmf=all([atLeast([solids],1),atLeast([solids,...portionCounts],4)]);
 const bfMmf=atLeast([solids],ageDays<274?2:3);
 const bothMmf=bf===true?bfMmf:bf===false?nonBfMmf:whenUnknown(bfMmf,nonBfMmf);
 const mmff=atLeast([...portionCounts,yogurt],2);
 const mad=all([mdd,bf===true?bfMmf:bf===false?all([nonBfMmf,mmff]):whenUnknown(bfMmf,all([nonBfMmf,mmff]))]);
 const missingDayFeed = ['6B','6C','6D','7A'].some(k=>q(k)===true&&positiveCount(c(k+'num'))===null);
 const observation={
  EBF:all([bf,...[...liquid,...food].map(k=>not(q(k)))]),
  ISSSF:yes(food), MDD:mdd, MMF:bothMmf, MMFF:bf===false?mmff:null, MAD:mad,
  EFF:yes([...flesh,'7L']), SWB:any(['6C','6D','6H','6J'].map(k=>q(k)===false?false:q(k+'swt')).concat(['6E','6F','6G'].map(q))),
  UFC:yes(['7P','7Q']), ZVF:all(produce.map(k=>not(q(k)))),
  CBF:bf, MixMF:all([bf,yes(['6B','6C'])])
 };
 const surveyMMF=bf===true?bfMmf===true:(solids??0)>=1&&[solids,...portionCounts].reduce((a,b)=>a+(b??0),0)>=4;
 const surveyMMFF=mmff===true;
 const survey={...observation,MDD:surveyMdd,MMF:surveyMMF,MMFF:surveyMMFF,MAD:surveyMdd&&surveyMMF&&(bf===true||surveyMMFF)};
 const inScope=(rule)=>inIycfAgeRange(ageDays,rule);
 const ratings=Object.fromEntries(Object.entries(IYCF_RULES).map(([k,rule])=>{
   const ageEligible = inScope(rule);
   const individualEligible=ageEligible&&(k!=='MMFF'||bf!==true);
   const surveyEligible=ageEligible&&(k!=='MMFF'||bf!==true);
   const value=individualEligible&&hasRecall?observation[k]:null;
   const status=!validAge?'age_unknown':!individualEligible?'not_applicable':value===null?'insufficient_recall':value?'criterion_present':'criterion_absent';
   return [k,{status, observed:value, surveyEligible, surveyNumerator:surveyEligible&&hasRecall&&survey[k]===true,
    source:rule.id}];
 }));
 return {method:version,ageDays:validAge?ageDays:null,inputKind:hasRecall?'observed_previous_day_night':'no_valid_recall',
   breastfeedingObserved:bf, foodGroupsObserved:hasRecall&&inScope(IYCF_RULES.MDD)?groups:null, ratings,
   review:{missingMilkFeedCount:missingDayFeed, surveyRecodesBreastfeedingAsAbsent:bf===null&&validAge&&ageDays>=183&&ageDays<730}};
}
/** Separate menu summary. Groups need professional review; it is never an observed indicator. */
export function summarizePlannedDiversity(groups=[]){
 const keys=Object.keys(IYCF_GROUPS).filter(k=>k!=='breastMilk').filter(k=>groups.includes(k));
 return {kind:'planned_menu_only',plannedFoodGroups:keys,count:keys.length,observedIycf:false};
}
// Independently phrased field labels; a locally adapted/validated questionnaire is required for surveys.
const rq=(key,en,bn,kind='answer',showIf=null)=>Object.freeze({key,kind,showIf,label:{en,bn}});
export const IYCF_ANSWER_OPTIONS=Object.freeze([
 {value:1,label:{en:'Yes',bn:'হ্যাঁ'}},{value:2,label:{en:'No',bn:'না'}},{value:9,label:{en:'Don’t know',bn:'জানি না'}}
]);
export const IYCF_COUNT_OPTIONS=Object.freeze([...Array.from({length:8},(_,value)=>({
 value,label:{en:value===7?'7 or more':String(value),bn:value===7?'৭ বা বেশি':new Intl.NumberFormat('bn').format(value)}
})), IYCF_ANSWER_OPTIONS[2]]);
export const IYCF_RECALL_LABEL=Object.freeze({
 en:'In the previous day or night (from waking yesterday to waking today), what did the child actually eat or drink? Include food given away from home. For mixed dishes, record main ingredients rather than a small amount used only for flavour. Do not copy the planned menu.',
 bn:'গতকাল ঘুম থেকে ওঠার পর থেকে আজ ঘুম থেকে ওঠার আগ পর্যন্ত (দিনে ও রাতে) শিশু আসলে কী খেয়েছে বা পান করেছে? বাড়ির বাইরের খাবারও ধরুন। মিশ্র খাবারের মূল উপকরণ ধরুন, শুধু স্বাদের জন্য সামান্য দেওয়া উপকরণ নয়। পরিকল্পিত মেনু কপি করবেন না।'
});
export const IYCF_QUESTIONS=Object.freeze([
 rq('4','Human milk (direct breastfeeding, expressed or donated)','মানুষের বুকের দুধ (সরাসরি, দোহন করা বা দান করা)'),
 rq('6A','Plain water','সাধারণ পানি'),
 rq('6B','Infant formula','শিশুর ফর্মুলা দুধ'),
 rq('6Bnum','Times formula was drunk','কতবার ফর্মুলা পান করেছে','count','6B'),
 rq('6C','Animal milk (fresh, tinned or powdered)','প্রাণিজ দুধ (তাজা, টিনজাত বা গুঁড়া)'),
 rq('6Cnum','Times animal milk was drunk','কতবার প্রাণিজ দুধ পান করেছে','count','6C'),
 rq('6Cswt','Any sweet or flavoured animal milk','কোনো মিষ্টি বা স্বাদযুক্ত প্রাণিজ দুধ','answer','6C'),
 rq('6D','Drinkable yogurt','পান করার মতো দই'),
 rq('6Dnum','Times drinkable yogurt was consumed','কতবার পান করার মতো দই খেয়েছে','count','6D'),
 rq('6Dswt','Any sweet or flavoured yogurt drink','কোনো মিষ্টি বা স্বাদযুক্ত দইয়ের পানীয়','answer','6D'),
 rq('6E','Chocolate-flavoured drinks','চকলেটের স্বাদযুক্ত পানীয়'),
 rq('6F','Fruit juice or fruit-flavoured drink','ফলের রস বা ফলের স্বাদযুক্ত পানীয়'),
 rq('6G','Soda, malt, sports or energy drink','সোডা, মাল্ট, স্পোর্টস বা এনার্জি ড্রিংক'),
 rq('6H','Tea, coffee or herbal drink','চা, কফি বা ভেষজ পানীয়'),
 rq('6Hswt','Any sweetened tea, coffee or herbal drink','কোনো মিষ্টি করা চা, কফি বা ভেষজ পানীয়','answer','6H'),
 rq('6I','Clear broth or soup','স্বচ্ছ ঝোল বা স্যুপ'),
 rq('6J','Other liquids (exclude prescribed medicines, vitamin/mineral drops and ORS; include herbal fluids)','অন্যান্য পানীয় (নির্ধারিত ওষুধ, ভিটামিন বা খনিজের ড্রপ ও খাবার স্যালাইন নয়; ভেষজ পানীয় ধরুন)'),
 rq('6Jswt','Any sweetened other liquid','অন্য কোনো মিষ্টি করা পানীয়','answer','6J'),
 rq('7A','Spoonable yogurt (not a yogurt drink)','চামচে খাওয়ার দই (দইয়ের পানীয় নয়)'),
 rq('7Anum','Times spoonable yogurt was eaten','কতবার চামচে খাওয়ার দই খেয়েছে','count','7A'),
 rq('7B','Grain foods, such as rice, bread or porridge','ভাত, রুটি বা জাউয়ের মতো শস্যজাত খাবার'),
 rq('7C','Vitamin A-rich yellow or orange vegetables, such as pumpkin or carrots','ভিটামিন এ-সমৃদ্ধ হলুদ বা কমলা সবজি, যেমন কুমড়া বা গাজর'),
 rq('7D','Pale starchy roots, tubers or plantains','আলুর মতো হালকা রঙের শ্বেতসারসমৃদ্ধ কন্দ বা কাঁচকলা'),
 rq('7E','Dark-green leafy vegetables','গাঢ় সবুজ পাতাযুক্ত শাক'),
 rq('7F','Other vegetables','অন্যান্য সবজি'),
 rq('7G','Vitamin A-rich fruit, such as ripe mango or papaya','ভিটামিন এ-সমৃদ্ধ ফল, যেমন পাকা আম বা পেঁপে'),
 rq('7H','Other fruit','অন্যান্য ফল'),
 rq('7I','Organ meat, such as liver','অঙ্গের মাংস, যেমন কলিজা'),
 rq('7J','Processed meat','প্রক্রিয়াজাত মাংস'),
 rq('7K','Other meat or poultry','অন্যান্য মাংস বা হাঁস-মুরগি'),
 rq('7L','Eggs','ডিম'),
 rq('7M','Fish, dried fish or shellfish','মাছ, শুঁটকি বা চিংড়ি-জাতীয় খাবার'),
 rq('7N','Beans, peas, lentils, nuts or seeds','শিমের বিচি, মটর, ডাল, বাদাম বা বীজ'),
 rq('7O','Soft or hard cheese','নরম বা শক্ত চিজ'),
 rq('7P','Selected sweet snacks (e.g. candy, cake or biscuits)','নির্বাচিত মিষ্টি নাশতা (যেমন ক্যান্ডি, কেক বা বিস্কুট)'),
 rq('7Q','Selected fried or salty snacks (e.g. chips or instant noodles)','নির্বাচিত ভাজা বা লবণাক্ত নাশতা (যেমন চিপস বা ইনস্ট্যান্ট নুডলস)'),
 rq('7R','Other solid, semi-solid or soft food','অন্যান্য শক্ত, আধা-শক্ত বা নরম খাবার'),
 rq('8','Number of solid, semi-solid or soft food occasions, including snacks and spoonable yogurt','নাশতা ও চামচে খাওয়ার দইসহ শক্ত, আধা-শক্ত বা নরম খাবার কতবার খেয়েছে','count')
]);
