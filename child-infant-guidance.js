// WHO breastfeeding Q&A and Bangladesh National Dietary Guidelines 2025 (printed pp. 35, 38).
export const INFANT_FEEDING_SOURCES=Object.freeze([
 Object.freeze({id:'who-breastfeeding-caregiver-2024',title:'WHO: Breastfeeding',url:'https://www.who.int/news-room/questions-and-answers/item/breastfeeding'}),
 Object.freeze({id:'bd-ndg-2025-infant-feeding',title:'National Dietary Guidelines for Bangladesh 2025: infant feeding',url:'https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf#page=57'}),
 Object.freeze({id:'bd-ndg-2025-complementary-transition',title:'National Dietary Guidelines for Bangladesh 2025: complementary feeding',url:'https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf#page=60'}),
 Object.freeze({id:'who-wasting-infant-support-2023',title:'WHO: wasting and nutritional oedema guideline, Recommendation A2',url:'https://www.who.int/publications/i/item/9789240082830'})
]);
const lang=(en,bn)=>({en,bn});
const title=lang('Feeding support before six months','ছয় মাসের আগের খাওয়ানোর সহায়তা');
const noSolids=lang('No complementary food chart is generated before six completed months.','ছয় মাস পূর্ণ হওয়ার আগে পরিপূরক খাবারের চার্ট তৈরি হয় না।');
const assessment=lang('Get an individual feeding assessment from a trained health worker. Do not use this screen to start, stop or change the baby’s current feeds.','প্রশিক্ষিত স্বাস্থ্যকর্মীর কাছে শিশুর খাওয়ানো নিয়ে আলাদা মূল্যায়ন নিন। এই স্ক্রিন দেখে শিশুর বর্তমান খাওয়ানো শুরু, বন্ধ বা বদলাবেন না।');
const latch=lang('If attachment is difficult, feeds are painful or you worry the baby is not getting enough milk, ask a trained breastfeeding counsellor or health worker to observe a feed.','শিশুর স্তন ধরতে অসুবিধা হলে, খাওয়াতে ব্যথা হলে বা শিশু পর্যাপ্ত দুধ পাচ্ছে কি না নিয়ে চিন্তা থাকলে, প্রশিক্ষিত স্তন্যদান পরামর্শক বা স্বাস্থ্যকর্মীকে খাওয়ানোর সময় দেখতে বলুন।');
export function getInfantFeedingGuidance({ageMonths,breastfeedingStatus,referralStatus,latchConcern=false}={}){
 const result=(status,...items)=>({status,title,items:[...items,noSolids],sourceIds:INFANT_FEEDING_SOURCES.map(x=>x.id)});
 const ageKnown=Number.isSafeInteger(ageMonths)&&ageMonths>=0;
 if(ageKnown&&ageMonths>=6)return null; // Existing reviewed 6+ pathway remains authoritative.
 if(referralStatus==='urgent')return result('urgent',lang('Get urgent medical assessment now. Do not wait for a food or feeding plan.','এখনই জরুরি চিকিৎসা মূল্যায়ন নিন। খাবার বা খাওয়ানোর পরিকল্পনার জন্য অপেক্ষা করবেন না।'));
 if(!ageKnown)return {status:'age_unknown',title,items:[lang('Confirm the baby’s age before showing age-specific feeding guidance.','বয়সভিত্তিক খাওয়ানোর নির্দেশনা দেখার আগে শিশুর বয়স নিশ্চিত করুন।')],sourceIds:[]};
 if(referralStatus!=='none-identified')return result('assessment_required',assessment,...(latchConcern?[latch]:[]));
 if(breastfeedingStatus!=='breastfed')return result('feeding_support',assessment);
 return result('routine',
  lang('The general recommendation is exclusive breastfeeding for the first six months: no water or other food or drinks, even on hot days. Follow health-worker directions for ORS, prescribed medicines or recommended vitamin and mineral drops.','সাধারণ পরামর্শ হলো প্রথম ছয় মাস শুধু বুকের দুধ দেওয়া। গরমের দিনেও আলাদা পানি, অন্য পানীয় বা খাবার নয়। খাবার স্যালাইন, নির্ধারিত ওষুধ বা সুপারিশ করা ভিটামিন ও খনিজের ড্রপের ক্ষেত্রে স্বাস্থ্যকর্মীর নির্দেশ মানুন।'),
  lang('Offer breastfeeds in response to the baby’s signs of hunger, day and night. Allow the baby to finish the feed without imposing a fixed timetable.','দিনে ও রাতে শিশুর ক্ষুধার সংকেত বুঝে বুকের দুধ দিন। নির্দিষ্ট সময়সূচি চাপিয়ে না দিয়ে শিশুকে নিজের মতো দুধ খাওয়া শেষ করতে দিন।'),
  latch,
  lang('When six months are complete, start with small amounts of safely prepared soft or well-mashed complementary foods while continuing breastfeeding. Prepare now, but do not start complementary foods earlier based on this screen.','ছয় মাস পূর্ণ হলে বুকের দুধ চালিয়ে নিরাপদে প্রস্তুত করা নরম বা ভালোভাবে চটকানো পরিপূরক খাবার অল্প করে শুরু করুন। এখন প্রস্তুতি নিতে পারেন, তবে এই স্ক্রিন দেখে ছয় মাসের আগে সে খাবার শুরু করবেন না।'));
}
