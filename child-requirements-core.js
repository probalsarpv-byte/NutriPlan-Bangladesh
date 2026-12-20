import {CHILD_EXPANDED_DATA_VERSION, CHILD_EXPANDED_WHOLE_DIET, CHILD_EXPANDED_UPPER_LIMITS} from './child-reference-expansion.js';
// Bangladesh National Dietary Guidelines, checked against original WHO-hosted 2025 PDF.
const DOC='https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf';
export const CHILD_TARGET_DATA_VERSION=CHILD_EXPANDED_DATA_VERSION;
const reference=(id,section,page,age,population,definition,limitations)=>Object.freeze({
  id,title:'National Dietary Guidelines for Bangladesh 2025',year:2025,edition:'2025',section,page,url:DOC+'#page='+(page+22),
  ageMonths:Object.freeze(age),population,definition,limitations,
  reviewStatus:'source verified; independent clinical review pending',datasetVersion:CHILD_TARGET_DATA_VERSION
});
const cfLimitation='Healthy breastfed-child planning estimate; excludes breastmilk energy; not total intake, an individual assessment, or a clinical prescription.';
const adequacyLimitation='Daily whole-diet reference; not a deficiency determination, actual intake, upper limit or therapeutic target.';
const mk=(id,section,page,min,max,sex,nutrientKey,nutrientUnit,kind,range,extra={})=>Object.freeze({
  ...reference(id,section,page,[min,max],sex==='both'?'Healthy children, both sexes':'Healthy children, sex as indicated',kind,adequacyLimitation),
  sex,key:nutrientKey,unit:nutrientUnit,kind,referenceType:kind,basis:'daily_total_diet',range:Object.freeze(range),...extra
});
const ranges=(prefix,section,page,key,unit,kind,rows)=>rows.flatMap(([min,max,m,f=m])=>m===f?[mk(prefix+'-'+min,section,page,min,max,'both',key,unit,kind,Array.isArray(m)?m:[m,m])]:
  [['M',m],['F',f]].map(([sex,v])=>mk(prefix+'-'+min+'-'+sex,section,page,min,max,sex,key,unit,kind,Array.isArray(v)?v:[v,v])));
const cf=Object.freeze([[6,8,200],[9,11,300],[12,23,550]].map(([min,max,kcal])=>Object.freeze({
  ...reference('BD-NDG2025-CF-ENERGY-'+min,'Guideline 1, Table 5',38,[min,max],'Healthy breastfed children','Complementary-food energy estimate',cfLimitation),
  sex:'both',key:'energy_kcal',unit:'kcal/day',kind:'reference_estimate',referenceType:'reference_estimate',basis:'daily_complementary_food',range:Object.freeze([kcal,kcal])
})));
const targets=Object.freeze([
  ...ranges('BD-NDG2025-PROTEIN','Annex 8.1',107,'protein_g','g/day','published_daily_requirement',[[12,23,11.6,10.8],[24,35,11.9,11.4],[36,47,13.1,12.7],[48,83,17.1,16.2],[84,107,25.9,26.2],[108,131,25.9,26.2]]),
  ...ranges('BD-NDG2025-FAT','Annex 8.1',107,'fat_pct_energy','% total energy','published_daily_range',[[12,35,35],[36,131,[25,35]]]),
  ...ranges('BD-NDG2025-FIBRE','Annex 8.1',107,'fibre_g','g/day','published_daily_requirement',[[12,47,14],[48,107,18],[108,131,24,20]]),
  ...ranges('BD-NDG2025-VITA','Annex 8.2',108,'vitamin_a_req_mcg','µg REq/day','published_daily_requirement',[[12,47,400],[48,83,450],[84,119,500],[120,227,600]]),
  ...ranges('BD-NDG2025-B12','Annex 8.2',108,'vitamin_b12_mcg','µg/day','published_daily_requirement',[[12,47,.9],[48,83,1.2],[84,119,1.8],[120,227,2.4]]),
  ...ranges('BD-NDG2025-FOLATE','Annex 8.2',108,'folate_dfe_mcg','µg DFE/day','published_daily_requirement',[[12,47,150],[48,83,200],[84,119,300],[120,227,400]]),
  ...ranges('BD-NDG2025-B1','Annex 8.2',108,'thiamin_mg','mg/day','published_daily_requirement',[[12,47,.5],[48,83,.6],[84,119,.9],[120,227,1.2,1.1]]),
  ...ranges('BD-NDG2025-B2','Annex 8.2',108,'riboflavin_mg','mg/day','published_daily_requirement',[[12,47,.5],[48,83,.6],[84,119,.9],[120,227,1.3,1]]),
  ...ranges('BD-NDG2025-B3NE','Annex 8.2',108,'niacin_ne_mg','mg NE/day','published_daily_requirement',[[12,47,6],[48,83,8],[84,119,12],[120,227,16]]),
  ...ranges('BD-NDG2025-VITC','Annex 8.2; values 30 and 35 marked arbitrary in footnote b',108,'vitamin_c_mg','mg/day','published_arbitrary_reference',[[12,83,30],[84,119,35]]),
  ...ranges('BD-NDG2025-VITC-RNI','Annex 8.2, without footnote b',108,'vitamin_c_mg','mg/day','RNI',[[120,227,40]]),
  ...ranges('BD-NDG2025-P','Annex 8.3',109,'phosphorus_mg','mg/day','published_daily_requirement',[[12,47,460],[48,119,500],[120,227,1250]]),
  ...ranges('BD-NDG2025-MG','Annex 8.3',109,'magnesium_mg','mg/day','published_daily_requirement',[[12,47,60],[48,83,76],[84,119,100],[120,227,230,220]]),
  ...ranges('BD-NDG2025-NA','Annex 8.3; recommended intake, not a limit',109,'sodium_mg','mg/day','published_recommended_intake',[[12,47,589],[48,83,1005]]),
  ...ranges('BD-NDG2025-K','Annex 8.3; recommended intake',109,'potassium_mg','mg/day','published_recommended_intake',[[12,47,1100],[48,83,1550]]),
  ...ranges('BD-NDG2025-I','Annex 8.4',110,'iodine_mcg','µg/day','published_daily_requirement',[[12,83,90],[84,155,120]]),
  ...ranges('BD-NDG2025-CA','Annex 8.3',109,'calcium_mg','mg/day','published_daily_requirement',[[12,47,500],[48,83,600],[84,119,700],[120,227,1300]]),
  ...[[12,47,[2.4,4.1,8.3]],[48,83,[2.9,4.8,9.6]],[84,119,[3.3,5.6,11.2]]].flatMap(([min,max,a])=>
    ['high','moderate','low'].map((zincBioavailability,i)=>mk('BD-NDG2025-ZINC-'+min+'-'+zincBioavailability,'Annex 8.4',110,min,max,'both','zinc_mg','mg/day','published_daily_requirement',[a[i],a[i]],{zincBioavailability}))),
  ...[[12,47,[3.9,4.8,5.8,11.6]],[48,83,[4.2,5.3,6.3,12.6]],[84,131,[5.9,7.4,8.9,17.8]]].flatMap(([min,max,a])=>
    [15,12,10,5].map((ironBioavailabilityPct,i)=>mk('BD-NDG2025-IRON-'+min+'-'+ironBioavailabilityPct,'Annex 8.3',109,min,max,'both','iron_mg','mg/day','RNI',[a[i],a[i]],{ironBioavailabilityPct}))),
]);
export const CHILD_REQUIREMENT_LABELS=Object.freeze(Object.fromEntries(Object.entries({
 energy_kcal:['Energy','শক্তি'],protein_g:['Protein','প্রোটিন'],fat_g:['Total fat','মোট ফ্যাট'],fat_pct_energy:['Fat share of energy','শক্তির মধ্যে ফ্যাটের ভাগ'],fibre_g:['Fibre','খাদ্য আঁশ'],carb_g:['Digestible carbohydrate','পরিপাকযোগ্য কার্বোহাইড্রেট'],linoleic_acid_g:['Linoleic acid (n-6)','লিনোলেইক অ্যাসিড (এন-৬)'],alpha_linolenic_acid_g:['Alpha-linolenic acid (n-3)','আলফা-লিনোলেনিক অ্যাসিড (এন-৩)'],
 iron_mg:['Iron','আয়রন'],zinc_mg:['Zinc','জিঙ্ক'],calcium_mg:['Calcium','ক্যালসিয়াম'],phosphorus_mg:['Phosphorus','ফসফরাস'],magnesium_mg:['Magnesium','ম্যাগনেসিয়াম'],sodium_mg:['Sodium','সোডিয়াম'],potassium_mg:['Potassium','পটাশিয়াম'],iodine_mcg:['Iodine','আয়োডিন'],
 vitamin_a_req_mcg:['Vitamin A (RE)','ভিটামিন এ (আরই)'],vitamin_d_mcg:['Vitamin D','ভিটামিন ডি'],vitamin_b12_mcg:['Vitamin B12','ভিটামিন বি১২'],folate_dfe_mcg:['Folate (DFE)','ফোলেট (ডিএফই)'],thiamin_mg:['Thiamin (B1)','থায়ামিন (বি১)'],riboflavin_mg:['Riboflavin (B2)','রাইবোফ্লাভিন (বি২)'],niacin_ne_mg:['Niacin equivalents (B3)','নায়াসিন সমতুল্য (বি৩)'],vitamin_c_mg:['Vitamin C','ভিটামিন সি'],
 vitamin_b6_mg:['Vitamin B6','ভিটামিন বি৬'],vitamin_e_mg:['Vitamin E','ভিটামিন ই'],vitamin_k_mcg:['Vitamin K','ভিটামিন কে']
}).map(([key,v])=>[key,Object.freeze(v)])));
const keys=Object.freeze(Object.keys(CHILD_REQUIREMENT_LABELS));
const eligible=(r,m,sex,iron,zinc)=>m>=r.ageMonths[0]&&m<=r.ageMonths[1]&&(r.sex==='both'||r.sex===sex)&&(!Object.hasOwn(r,'ironBioavailabilityPct')||r.ironBioavailabilityPct===iron)&&(!Object.hasOwn(r,'zincBioavailability')||r.zincBioavailability===zinc);
const empty=()=>Object.fromEntries(keys.map(k=>[k,null]));
export const CHILD_REQUIREMENT_CONFLICTS=Object.freeze([
 {key:'energy_kcal',scope:'whole vs complementary',status:'separate',reason:'NDG 2025 Table 5 excludes breastmilk; FAO Tables 3.2/4.5/4.6 give population total estimates. No subtraction, summation, or formula assumption.',url:DOC+'#page=60'},
 {key:'energy_kcal',scope:'nonbreastfed complementary',status:'withheld',reason:'WHO 2005 rounded 600/700/900 inclusive estimates are from superseded guidance, not current non-milk targets; WHO 2023 does not set directly substitutable individual/day calorie targets.',url:'https://www.who.int/publications/i/item/9789240081864'},
 {key:'vitamin_d_mcg',scope:'whole diet',status:'WHO reference selected; alternate not merged',reason:'WHO/FAO 2004 RNI and IOM 2011 AI/RDA are different systems; only the IOM total-intake UL is taken from the latter, in its own scope.',url:'https://www.nationalacademies.org/read/13050/chapter/9'},
 {key:'calcium_mg',scope:'6–11 completed months whole diet',status:'WHO Table 4.2 selected; alternatives not merged',reason:'NDG lists an undifferentiated <1 row with milk-type notes. WHO Table 4.2 400 is distinct from modelled Table 4.4 450 and NASEM AI 260; the table chosen is exposed.',url:'https://iris.who.int/bitstream/handle/10665/42716/9241546123.pdf#page=91'},
 {key:'zinc_mg',scope:'different source systems',status:'do not compare directly',reason:'Low-bioavailability WHO/NDG RNI and NASEM zinc UL address different populations and can overlap numerically. Display independently; do not generate an automated target or excess flag by combining them.',url:'https://www.nationalacademies.org/read/10026/chapter/14'},
 {key:'carb_g',scope:'different source systems',status:'do not combine into allocation',reason:'Published macronutrient AI/RDA and FAO population energy are separately scoped references, not a single internally balanced diet or mechanistic split.',url:'https://www.nationalacademies.org/read/13050/chapter/24'},
 {key:'vitamin_a_req_mcg',scope:'chemical form',status:'review before comparison',reason:'RE cannot be relabelled as US RAE or taken from an ambiguous FCT vitamin A column without a verified form-specific adapter.',url:DOC+'#page=130'},
 {key:'iodine_mcg',scope:'13–18 years',status:'withheld',reason:'NDG Annex 8.4 prints 50 male/150 female. Do not silently repair a possible discrepancy or substitute a lower-priority value until verified.',url:DOC+'#page=132'},
 {key:'iron_mg',scope:'adolescent life stage',status:'withheld',reason:'Do not infer menarche, pregnancy, clinical needs or absorption tier from sex or age.',url:DOC+'#page=131'}
].map(Object.freeze));
export const CHILD_REQUIREMENT_MANIFEST=Object.freeze([...cf,...targets,...CHILD_EXPANDED_WHOLE_DIET,...CHILD_EXPANDED_UPPER_LIMITS]);
export function childRequirements({ageMonths,sex=null,breastfeeding='unknown',ironBioavailabilityPct=null,zincBioavailability=null}={}){
  if(!Number.isSafeInteger(ageMonths)||ageMonths<0||ageMonths>228)throw Error('A valid completed-month age is required');
  if(sex!==null&&!['M','F'].includes(sex))throw Error('Invalid reference sex');
  if(!['yes','no','unknown'].includes(breastfeeding))throw Error('Invalid breastfeeding status');
  if(ironBioavailabilityPct!==null&&![15,12,10,5].includes(ironBioavailabilityPct))throw Error('Invalid dietary iron bioavailability assumption');
  if(zincBioavailability!==null&&!['high','moderate','low'].includes(zincBioavailability))throw Error('Invalid dietary zinc bioavailability assumption');
  const total=empty(),upperLimitsDaily=empty(),complementaryDaily=empty(),breastmilkContributionDaily=empty();
  // Fallbacks never displace a matched national rule. No fallback supplies an unreviewed iron/zinc tier.
  for(const r of [...CHILD_EXPANDED_WHOLE_DIET,...targets])if(eligible(r,ageMonths,sex,ironBioavailabilityPct,zincBioavailability))total[r.key]=r;
  for(const r of CHILD_EXPANDED_UPPER_LIMITS)if(eligible(r,ageMonths,sex,ironBioavailabilityPct,zincBioavailability))upperLimitsDaily[r.key]=r;
  const complementary=breastfeeding==='yes'?cf.find(r=>ageMonths>=r.ageMonths[0]&&ageMonths<=r.ageMonths[1])??null:null;
  complementaryDaily.energy_kcal=complementary;
  const notes=[];
  if(ageMonths<6)notes.push('No routine complementary-food target or planning.');
  if(ageMonths>=6&&ageMonths<24&&!complementary)notes.push('No applicable verified complementary-energy value for this breastfeeding status; do not reuse the breastfed estimate.');
  if(ageMonths>=6&&ageMonths<24)notes.push('Whole-diet references include all food and milk; do not compare a complementary menu alone to those targets or estimate breastmilk by subtraction.');
  if(total.energy_kcal)notes.push('Whole-diet energy is an age/sex reference-population estimate. It is not an exact personal target or a supplement or milk quantity.');
  else notes.push('No exact total energy reference resolved for these inputs; sex is required for the published age-specific rows.');
  if(ironBioavailabilityPct===null||zincBioavailability===null)notes.push('Iron and zinc require separate reviewed bioavailability assumptions; these are not inferred from age or ethnicity.');
  const scopeCoverage=Object.freeze({
    wholeDietDaily:Object.keys(total).filter(k=>total[k]!==null),
    complementaryDaily:Object.keys(complementaryDaily).filter(k=>complementaryDaily[k]!==null),
    upperLimitsDaily:Object.keys(upperLimitsDaily).filter(k=>upperLimitsDaily[k]!==null),
    breastmilkContributionDaily:[],
    measuredIntake:'not-a-reference',institutionalProvision:'separate-approved-allocation',
    individualRequirement:'unsupported-automatic-inference',therapeutic:'outside-scope'
  });
  return {ageMonths,sex,breastfeeding,scopeCoverage,datasetVersion:CHILD_TARGET_DATA_VERSION,wholeDietDaily:total,complementaryDaily,breastmilkContributionDaily,upperLimitsDaily,therapeutic:null,notes};
}
