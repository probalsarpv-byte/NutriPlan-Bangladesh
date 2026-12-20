// Preventive kitchen guidance; neither a clinical assessment nor a safety certification.
const NDG='https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf';
const WHO='https://www.who.int/health-topics/complementary-feeding';
const MASHED='well_mashed', CHOPPED='soft_mashed_or_finely_chopped', FAMILY='soft_family_adapted';
const bands=[
 ['under6',0,5,[],null,{en:'No complementary meal planning in this workspace.',bn:'এই বয়সে পরিপূরক খাবারের পরিকল্পনা নয়।'}],
 ['6-8',6,8,[MASHED],38,{en:'Start well mashed, then use mashed family foods if suitable.',bn:'ভালোভাবে চটকানো খাবার দিয়ে শুরু করুন; উপযোগী হলে পারিবারিক খাবার চটকে দিন।'}],
 ['9-11',9,11,[MASHED,CHOPPED],38,{en:'Serve mashed or soft, finely chopped foods suited to the child’s ability.',bn:'শিশুর খাওয়ার সক্ষমতা অনুযায়ী নরম, মিহি করে কাটা বা চটকানো খাবার দিন।'}],
 ['12-23',12,23,[MASHED,CHOPPED,FAMILY],38,{en:'Adapt family foods; chop or mash when needed.',bn:'পরিবারের খাবার উপযোগী করে দিন; প্রয়োজন হলে কেটে বা চটকে দিন।'}],
 ['24-35',24,35,[MASHED,CHOPPED,FAMILY],42,{en:'Use age-suitable family foods; soften or cut as needed.',bn:'বয়স-উপযোগী পারিবারিক খাবার দিন; প্রয়োজনে নরম বা ছোট করে কাটুন।'}],
 ['36-59',36,59,[MASHED,CHOPPED,FAMILY],42,{en:'Use age-suitable family foods; soften or cut as needed.',bn:'বয়স-উপযোগী পারিবারিক খাবার দিন; প্রয়োজনে নরম বা ছোট করে কাটুন।'}],
].map(([id,minAgeMonths,maxAgeMonths,textures,page,guidance])=>Object.freeze({
 id,minAgeMonths,maxAgeMonths,textures:Object.freeze(textures),guidance:Object.freeze(guidance),
 evidenceScope:page===42?'family-food-context; no age-specific texture cutoff':page===38?'Bangladesh NDG Table 5':'no complementary meal planning before six months',
 sources:Object.freeze(page===null?[WHO]:[NDG+'#page='+(page+22),WHO]),
}));
export function getChildGroupPreparation(ageMonths){
 return Number.isSafeInteger(ageMonths)?bands.find(b=>ageMonths>=b.minAgeMonths&&ageMonths<=b.maxAgeMonths)??null:null;
}
function prepared(item,band){
 return item!=null && band.textures.includes(item.texture) &&
   item.ingredientsReviewed===true && item.hazardsRemoved===true && item.ageSuitabilityReviewed===true;
}
export function reviewChildGroupPreparation({minAgeMonths,maxAgeMonths,assessment,base,variant}={}){
 const lo=getChildGroupPreparation(minAgeMonths),hi=getChildGroupPreparation(maxAgeMonths);
 const result=(status,reason,subgroup=null)=>({status,reason,subgroup});
 if(!lo||!hi||minAgeMonths>maxAgeMonths) return result('blocked','age_missing_invalid_or_outside_scope');
 if(lo.id==='under6') return result('blocked','under_six_months',lo);
 if(assessment!=='routine_reviewed') return result('blocked','assessment_not_reviewed');
 if(lo!==hi) return result('review_required','split_age_bands');
 if(prepared(base,lo)) return result('same_base','verified_prepared_child_portion',lo);
 if(prepared(variant,lo)) return result('separate_variant','verified_separate_child_variant',lo);
 return result('review_required','suitable_preparation_not_verified',lo);
}
