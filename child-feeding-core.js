// Educational feeding support; not a therapeutic or clinically validated prescribing engine.
const WHO='https://www.who.int/publications/i/item/9789240081864';
const BD='https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf';
const WHO_BF='https://www.who.int/news-room/fact-sheets/detail/infant-and-young-child-feeding';
const make=(id,title,year,edition,url,section,minMonths,maxMonths,definition,units,limitations)=>Object.freeze({
 id,title,publicationYear:year,edition,url,section,minMonths,maxMonths,population:'infants and young children',
 definition,units,limitations,reviewStatus:'source cross-checked; independent scientific review pending',datasetVersion:id
});
export const CHILD_FEEDING_REFERENCES=Object.freeze({
 breastfeed:make('WHO-IYCF-BF','Infant and young child feeding',2026,'WHO fact sheet, 4 August 2026',WHO_BF,'Breastfeeding; complementary feeding',0,23,
  'Exclusive breastfeeding in early infancy and continued breastfeeding with complementary foods.','qualitative','Not a substitute for individual feeding assessment.'),
 cf:make('WHO-CF-2023','WHO Guideline for complementary feeding of infants and young children 6–23 months of age',2023,'2023 guideline',WHO,'Recommendations 1–5 and 7',6,23,
  'Evidence-based food variety, feeding behaviours and continued breastfeeding.','qualitative','Conditional milk recommendations are not prescriptions; country and child context matter.'),
 bdTable5:make('BD-NDG-2025-T5','National Dietary Guidelines for Bangladesh 2025',2025,'2025',BD,'pp. 37–39, Table 5 (printed p. 38) and footnote 29',6,23,
  'Complementary-food energy excludes breastfeeding energy; adapted from material on feeding breastfed children.','kcal/day; meals/day; mL/bowl','Population planning estimate, not individual need; do not apply as total energy or to non-breastfed children. Amounts are volume, not cooked grams. See Table 5 and 6 conflict before using any national dietary diversity threshold.'),
 bdTable6:make('BD-NDG-2025-T6','National Dietary Guidelines for Bangladesh 2025',2025,'2025',BD,'pp. 39–40, Table 6',6,23,
  'Bangladesh complementary-food counseling lists eight food groups.','food groups','Table 5 says at least four, not equivalent to the later WHO–UNICEF 2021 minimum dietary diversity survey criterion (five of eight).')
});
const pair=(en,bn)=>Object.freeze({en,bn});
const under6=pair('Support breastfeeding and seek trained help with feeding difficulties. Do not use this tool to introduce complementary food or change milk feeding before six completed months.',
 'বুকের দুধ খাওয়াতে সহায়তা করুন। খাওয়াতে অসুবিধা হলে প্রশিক্ষিত স্বাস্থ্যকর্মীর সাহায্য নিন। পূর্ণ ছয় মাসের আগে এই টুল থেকে পরিপূরক খাবার বা দুধ বদলানোর পরামর্শ দেওয়া হয় না।');
const responsive=pair('Feed slowly, respond to hunger and fullness, and do not force-feed. Stay with the child while they eat.',
 'ধীরে খাওয়ান, ক্ষুধা বা পেট ভরার সংকেত খেয়াল করুন এবং জোর করবেন না। খাওয়ার সময় শিশুর পাশে থাকুন।');
const safe=pair('With clean hands and utensils, prepare fresh food hygienically. Remove bones and hard pieces; use age- and skill-appropriate texture and avoid forms that can choke.',
 'হাত ও পাত্র পরিষ্কার রেখে খাবার তৈরি করুন। কাঁটা, হাড় ও শক্ত টুকরা সরান। বয়স ও খাওয়ার দক্ষতা অনুযায়ী নরম করে দিন যাতে খাবার গলায় না আটকে যায়।');
const variety=pair('Offer varied family foods prepared appropriately: fruits and vegetables as well as foods such as eggs, deboned fish or meat, and pulses. Avoid sweet drinks. Do not serve nuts or seeds in a form that could cause choking.',
 'বয়সোপযোগী করে নানা ধরনের পারিবারিক খাবার দিন: ফল, সবজি ও ডাল, সঙ্গে ডিম, কাঁটা বেছে দেওয়া মাছ বা মাংসের মতো খাবার। মিষ্টি পানীয় এড়িয়ে চলুন। গলায় আটকে যেতে পারে এমন আকারে বাদাম বা বীজ দেবেন না।');
const breastfed=pair('Continue breastfeeding while offering complementary foods. Breast-milk intake is not measured by this tool.',
 'পরিপূরক খাবারের পাশাপাশি বুকের দুধ চালিয়ে যান। এই টুল বুকের দুধের পরিমাণ মাপে না।');
const notBreastfed=pair('Ask a trained health professional to review age-appropriate milk feeding and food choices. This tool does not prescribe a milk substitute or volume.',
 'বয়স অনুযায়ী দুধ ও খাবার বাছাই প্রশিক্ষিত স্বাস্থ্যকর্মীর সঙ্গে মিলিয়ে নিন। এই টুল বিকল্প দুধ বা তার পরিমাণ নির্ধারণ করে না।');
const unknown=pair('Confirm breastfeeding status before using breastfeeding-specific food planning references.',
 'বুকের দুধের ওপর নির্ভরশীল কোনো পরিকল্পনার রেফারেন্স ব্যবহারের আগে শিশুর দুধ খাওয়ার তথ্য নিশ্চিত করুন।');
const referral=pair('If an assessment identifies a referral need or if screening is incomplete, do not use an ordinary meal suggestion as treatment. Follow the assessment and referral workflow.',
 'মূল্যায়নে রেফারাল প্রয়োজন হলে বা স্ক্রিনিং অসম্পূর্ণ থাকলে সাধারণ খাবারের পরামর্শকে চিকিৎসা হিসেবে ব্যবহার করবেন না। মূল্যায়ন ও রেফারাল ধাপ অনুসরণ করুন।');
const STAGES=Object.freeze([
 {min:6,max:8,id:'6-8',kcal:200,minMeals:2,maxMeals:3,bowlMl:125,texture:pair('Start with well-mashed foods and gradually adapt suitable family foods.','ভালোভাবে চটকানো খাবার দিয়ে শুরু করুন, পরে উপযুক্ত পারিবারিক খাবার একইভাবে নরম করে দিন।')},
 {min:9,max:11,id:'9-11',kcal:300,minMeals:3,maxMeals:4,bowlMl:125,texture:pair('Offer finely chopped or mashed foods suited to the child’s skills.','শিশুর খাওয়ার দক্ষতা অনুযায়ী মিহি করে কাটা বা চটকানো খাবার দিন।')},
 {min:12,max:23,id:'12-23',kcal:550,minMeals:3,maxMeals:4,bowlMl:250,texture:pair('Offer suitable family foods; chop or mash as needed.','উপযুক্ত পারিবারিক খাবার দিন; প্রয়োজন অনুযায়ী কেটে বা চটকে দিন।')}
]);
/**
 * Clinical/counseling stage uses validated completed calendar months, not survey age-day cutoffs.
 * breastfeeding: 'breastfed'|'not_breastfed'|null; referralStatus 'clear' only after validated screening.
 */
export function childFeedingGuidance({completedMonths,breastfeeding=null,referralStatus=null}={}){
 const base={kind:'preventive_guidance',automaticPlanAllowed:false,milkPrescription:null,referenceEstimate:null};
 if(!Number.isSafeInteger(completedMonths)||completedMonths<0)return {...base,status:'age_missing',stage:null,guidance:[]};
 if(completedMonths<6)return {...base,status:'under_six_months',stage:'0-5',guidance:[{text:under6,ref:'WHO-IYCF-BF'}]};
 const band=STAGES.find(x=>completedMonths>=x.min&&completedMonths<=x.max);
 if(!band)return {...base,status:'not_applicable',stage:null,guidance:[]};
 const isBF=breastfeeding==='breastfed';
 const validFeeding= isBF||breastfeeding==='not_breastfed';
 const clear=referralStatus==='clear';
 const guidance=[
  {text:band.texture,ref:'BD-NDG-2025-T5'},
  {text:validFeeding?(isBF?breastfed:notBreastfed):unknown,ref:'WHO-CF-2023'},
  {text:responsive,ref:'WHO-CF-2023'},{text:variety,ref:'WHO-CF-2023'},{text:safe,ref:'BD-NDG-2025-T5'}
 ];
 if(!clear)guidance.unshift({text:referral,ref:'WHO-CF-2023'});
 return {...base,status:clear?'preventive_guidance':'review_required',stage:band.id,guidance,
  canReviewRecipeCandidates:clear&&validFeeding,
  referenceEstimate:clear&&isBF?{
   ref:'BD-NDG-2025-T5',kind:'complementary_food_population_estimate',
   breastMilkIncluded:false,individualPrescription:false,kcalPerDay:band.kcal,
   mealsPerDay:[band.minMeals,band.maxMeals], optionalSnacksPerDay:[1,2], referenceBowlMl:band.bowlMl
  }:null
 };
}
