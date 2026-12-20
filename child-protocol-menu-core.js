import {CARE_ALLERGENS} from './child-care-core.js';
const ndg='https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf';
const L=(en,bn)=>({en,bn});
const refs={cf:{title:'Bangladesh National Dietary Guidelines (2025)',url:ndg+'#page=60',section:'Table 5 and pp. 40–41 (food groups and FAO/BBF examples)'},older:{title:'Bangladesh National Dietary Guidelines (2025)',url:ndg+'#page=64',section:'Children aged 2–5 years, pp. 42–44; Table 7 applies to its younger sample only'}};
const foods={
 rice:L('Rice','চাল'),lentil:L('Lentils','ডাল'),pumpkin:L('Pumpkin','মিষ্টিকুমড়া'),potato:L('Potato','আলু'),
 gourd:L('Bottle gourd','লাউ'),chicken:L('Thoroughly cooked boneless chicken','ভালোভাবে রান্না করা হাড়ছাড়া মুরগি'),
 egg:L('Fully cooked egg','পুরোপুরি সেদ্ধ ডিম'),banana:L('Ripe banana','পাকা কলা'),papaya:L('Ripe papaya, peeled and deseeded','খোসা ও বীজ ছাড়ানো পাকা পেঁপে'),
 mango:L('Ripe mango flesh only','পাকা আমের শাঁস'),wheat:L('Whole wheat flour','গমের আটা')
};
const allergy={egg:'egg',wheat:'wheat'};
const meal=(id,en,bn,...items)=>({id,label:L(en,bn),items});
const a=meal('rice-lentil-pumpkin','Rice, lentil and pumpkin khichuri','চাল, ডাল ও মিষ্টিকুমড়ার খিচুড়ি','rice','lentil','pumpkin');
const b=meal('rice-chicken-gourd','Rice with soft chicken and bottle gourd','নরম মুরগি ও লাউ দিয়ে ভাত','rice','chicken','gourd');
const c=meal('chicken-khichuri','Chicken and pumpkin khichuri','মুরগি ও মিষ্টিকুমড়ার খিচুড়ি','rice','chicken','pumpkin');
const d=meal('rice-lentil-gourd','Rice with soft lentils and bottle gourd','নরম ডাল ও লাউ দিয়ে ভাত','rice','lentil','gourd');
const e=meal('egg-khichuri','Egg and pumpkin khichuri','ডিম ও মিষ্টিকুমড়ার খিচুড়ি','rice','egg','pumpkin');
const f=meal('pumpkin-potato','Thick pumpkin and potato mash','মিষ্টিকুমড়া আর আলুর ঘন ভর্তা','pumpkin','potato');
const g=meal('soft-banana','Soft ripe banana','নরম পাকা কলা','banana');
const h=meal('soft-papaya','Soft ripe papaya','নরম পাকা পেঁপে','papaya');
const j=meal('soft-mango','Soft ripe mango flesh','নরম পাকা আমের শাঁস','mango');
const k=meal('soft-roti','Soft whole-wheat roti with lentils and pumpkin','ডাল ও মিষ্টিকুমড়ার সঙ্গে নরম আটার রুটি','wheat','lentil','pumpkin');
const slot=(id,en,bn,optional,...choices)=>({id,label:L(en,bn),optional,choices});
const snacks=[
 slot('snack-1','Mid-morning snack','মধ্যসকালের নাশতা',true,g,h),
 slot('snack-2','Afternoon snack','বিকেলের নাশতা',true,h,j)
];
const schedule={
 '6–8':[slot('meal-1','Breakfast','সকালের খাবার',false,a,c),snacks[0],slot('meal-2','Lunch','দুপুরের খাবার',false,b,d,e),
    snacks[1],slot('meal-3','Dinner','রাতের খাবার',true,c,f)],
 '9–11':null,'12–23':null,'24–35':null,'36–59':null
};
schedule['9–11']=schedule['12–23']=[
 slot('meal-1','Breakfast','সকালের খাবার',false,a,c,e),snacks[0],slot('meal-2','Lunch','দুপুরের খাবার',false,b,c),
 snacks[1],slot('meal-3','Dinner','রাতের খাবার',false,d,c),slot('meal-4','Optional fourth meal','ঐচ্ছিক চতুর্থ বেলা',true,c,f)
];
schedule['24–35']=schedule['36–59']=[
 slot('breakfast','Breakfast','সকালের খাবার',false,a,f,k,e),snacks[0],slot('lunch','Lunch','দুপুরের খাবার',false,b,d),
 snacks[1],slot('dinner','Dinner','রাতের খাবার',false,c,a)
];
const rawReference=[['rice',75],['potato',50],['lentil',30],['pumpkin',50],['gourd',50],['chicken',50]];
const known=x=>Array.isArray(x)&&new Set(x).size===x.length&&x.every(v=>CARE_ALLERGENS.includes(v));
export function buildChildProtocolMenu({ageMonths,breastfeeding,knownAllergens,toleratedAllergens=[]}={}){
 const held=reason=>({status:'withheld',reason,ageBand:null,source:null,scope:null,slots:[],notes:[],rawReferenceFoods:[]});
 if(!Number.isSafeInteger(ageMonths)||ageMonths<6||ageMonths>59)return held('age-outside-protocol');
 if(!known(knownAllergens)||!known(toleratedAllergens)||knownAllergens.includes('other-review-needed')||
    toleratedAllergens.includes('other-review-needed')||toleratedAllergens.some(x=>knownAllergens.includes(x)))return held('allergy-review-required');
 if(ageMonths<24&&breastfeeding!=='yes')return held('breastfeeding-scope-not-supported');
 const ageBand=ageMonths<9?'6–8':ageMonths<12?'9–11':ageMonths<24?'12–23':ageMonths<36?'24–35':'36–59';
 const source=ageMonths<24?refs.cf:refs.older;
 const texture=ageMonths<9?L('Mash thoroughly to a soft, thick texture.','ভালো করে চটকে নরম ও ঘন করুন।'):
   ageMonths<12?L('Mash or finely chop soft foods according to feeding ability.','শিশুর খাওয়ার সক্ষমতা অনুযায়ী নরম খাবার চটকে বা মিহি কুচি করুন।'):
   L('Use soft, appropriately cut foods; adapt family foods to feeding ability.','নরম, উপযুক্ত আকারে কাটা খাবার দিন; শিশুর খাওয়ার সক্ষমতা অনুযায়ী পারিবারিক খাবার বদলান।');
 const slots=schedule[ageBand].map(({choices,...slotData})=>({
  ...slotData,options:choices.filter(o=>o.items.every(x=>!allergy[x]||toleratedAllergens.includes(allergy[x]))).map(({id,label,items})=>({
   id,label,texture:{...texture},ingredients:items.map(x=>({label:{...foods[x]},grams:null,basis:'none'})),
   allergens:[...new Set(items.map(x=>allergy[x]).filter(Boolean))]
  }))
 }));
 const notes=[
  ...(ageMonths<24?[ageMonths<12?L('Bangladesh Table 5 uses 125 mL as a meal reference volume for this band, not a prescribed amount or gram conversion.','এই বয়সে বাংলাদেশের সারণি ৫-এ প্রতি বেলার উদাহরণ ১২৫ মিলিলিটার। এটি নির্ধারিত পরিমাণ বা গ্রামের রূপান্তর নয়।'):L('Bangladesh Table 5 uses 250 mL as a meal reference volume for this band, not a prescribed amount or gram conversion.','এই বয়সে বাংলাদেশের সারণি ৫-এ প্রতি বেলার উদাহরণ ২৫০ মিলিলিটার। এটি নির্ধারিত পরিমাণ বা গ্রামের রূপান্তর নয়।')]:[]),
  L('Illustrative preventive food choices, not a complete diet, recorded intake, nutrient assessment, or treatment. No portions or nutrient totals are calculated.','এগুলো প্রতিরোধমূলক খাবারের উদাহরণ; পূর্ণ খাদ্যতালিকা, খাওয়ার রেকর্ড, পুষ্টি মূল্যায়ন বা চিকিৎসা নয়। পরিবেশন বা মোট পুষ্টি হিসাব করা হয়নি।'),
  L('Use only familiar, tolerated ingredients; review all ingredients and cross-contact. Keep the child supervised and seated; remove bones, seeds and pits. No honey under 12 months, whole nuts, added sugar, or hard choking-risk pieces.','শুধু পরিচিত ও সহ্য হওয়া উপকরণ ব্যবহার করুন; সব উপকরণ ও অ্যালার্জেনের সংস্পর্শ যাচাই করুন। বসিয়ে নজর রেখে খাওয়ান; হাড়, বীজ ও আঁটি সরান। ১২ মাসের আগে মধু নয়; আস্ত বাদাম, বাড়তি চিনি ও গলায় আটকে যেতে পারে এমন শক্ত টুকরা পরিহার করুন।'),
  ageMonths<24?L('Complementary foods alongside continued breastfeeding; this does not replace breastfeeding or measure milk intake. Optional slots are illustrative, not mandatory.','বুকের দুধের পাশাপাশি পরিপূরক খাবার; এটি বুকের দুধের বিকল্প বা দুধের পরিমাণের হিসাব নয়। ঐচ্ছিক বেলাগুলো উদাহরণ, বাধ্যতামূলক নয়।'):
    L('Three main meals with one or two healthy snacks according to the reviewed routine; no 24–35-month raw amounts are used at 36–59 months.','পর্যালোচিত রুটিন অনুযায়ী তিন বেলা ও এক বা দুইটি স্বাস্থ্যকর খাবার; ২৪–৩৫ মাসের কাঁচা পরিমাণ ৩৬–৫৯ মাসে ব্যবহার করা হয়নি।')
 ];
 if(ageBand==='24–35')notes.push(L('Table 7 quantities below are selected examples of raw daily amounts from the publication, not this menu’s meal portions or a complete target.','নিচের সারণি ৭-এর পরিমাণ উৎসে দেওয়া দৈনিক কাঁচা খাবারের নির্বাচিত উদাহরণ; এই মেনুর প্রতি বেলার পরিমাণ বা পূর্ণ লক্ষ্য নয়।'));
 const rawReferenceFoods=ageBand==='24–35'?rawReference.map(([key,grams])=>({id:key,label:key==='chicken'?L('Deshi chicken','দেশি মুরগি'):{...foods[key]},grams,
   basis:'source_raw_daily_example',source:{...source,url:ndg+'#page=65',section:'Table 7, printed p. 43'}})):[];
 return {status:'illustrative',reason:null,ageBand,source:{...source},scope:ageMonths<24?'complementary_food':'sample_menu',slots,notes,rawReferenceFoods};
}
