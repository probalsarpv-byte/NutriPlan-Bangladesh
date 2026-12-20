// Bangladesh National Dietary Guidelines, checked against original WHO-hosted 2025 PDF.
const DOC='https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf';
export const CHILD_TARGET_DATA_VERSION='bd-ndg-2025-child-v1';
const reference=(id,section,page,age,population,definition,limitations)=>Object.freeze({
  id,title:'National Dietary Guidelines for Bangladesh 2025',year:2025,edition:'2025',section,page,url:DOC+'#page='+(page+22),
  ageMonths:Object.freeze(age),population,definition,limitations,
  reviewStatus:'source verified; independent clinical review pending',datasetVersion:CHILD_TARGET_DATA_VERSION
});
const cfLimitation='Healthy breastfed-child planning estimate; excludes breastmilk energy; not total intake, an individual assessment, or a clinical prescription.';
const adequacyLimitation='Daily whole-diet reference; not a deficiency determination, actual intake, upper limit or therapeutic target.';
const mk=(id,section,page,min,max,sex,nutrientKey,nutrientUnit,kind,range,extra={})=>Object.freeze({
  ...reference(id,section,page,[min,max],sex==='both'?'Healthy children, both sexes':'Healthy children, sex as indicated',kind,adequacyLimitation),
  sex,key:nutrientKey,unit:nutrientUnit,kind,basis:'daily_total_diet',range:Object.freeze(range),...extra
});
const ranges=(prefix,section,page,key,unit,kind,rows)=>rows.flatMap(([min,max,m,f=m])=>m===f?[mk(prefix+'-'+min,section,page,min,max,'both',key,unit,kind,Array.isArray(m)?m:[m,m])]:
  [['M',m],['F',f]].map(([sex,v])=>mk(prefix+'-'+min+'-'+sex,section,page,min,max,sex,key,unit,kind,Array.isArray(v)?v:[v,v])));
const cf=Object.freeze([[6,8,200],[9,11,300],[12,23,550]].map(([min,max,kcal])=>Object.freeze({
  ...reference('BD-NDG2025-CF-ENERGY-'+min,'Guideline 1, Table 5',38,[min,max],'Healthy breastfed children','Complementary-food energy estimate',cfLimitation),
  sex:'both',key:'energy_kcal',unit:'kcal/day',kind:'reference_estimate',basis:'daily_complementary_food',range:Object.freeze([kcal,kcal])
})));
const targets=Object.freeze([
  ...ranges('BD-NDG2025-PROTEIN','Annex 8.1',107,'protein_g','g/day','published_daily_requirement',[[12,23,11.6,10.8],[24,35,11.9,11.4],[36,47,13.1,12.7],[48,83,17.1,16.2],[84,107,25.9,26.2],[108,131,25.9,26.2]]),
  ...ranges('BD-NDG2025-FAT','Annex 8.1',107,'fat_pct_energy','% total energy','published_daily_range',[[12,35,35],[36,131,[25,35]]]),
  ...ranges('BD-NDG2025-FIBRE','Annex 8.1',107,'fibre_g','g/day','published_daily_requirement',[[12,47,14],[48,107,18]]),
  ...ranges('BD-NDG2025-VITA','Annex 8.2',108,'vitamin_a_req_mcg','µg REq/day','published_daily_requirement',[[12,47,400],[48,83,450],[84,119,500]]),
  ...ranges('BD-NDG2025-B12','Annex 8.2',108,'vitamin_b12_mcg','µg/day','published_daily_requirement',[[12,47,.9],[48,83,1.2],[84,119,1.8]]),
  ...ranges('BD-NDG2025-FOLATE','Annex 8.2',108,'folate_dfe_mcg','µg DFE/day','published_daily_requirement',[[12,47,150],[48,83,200],[84,119,300]]),
  ...ranges('BD-NDG2025-CA','Annex 8.3',109,'calcium_mg','mg/day','published_daily_requirement',[[12,47,500],[48,83,600],[84,119,700],[120,131,1300]]),
  ...[[12,47,[2.4,4.1,8.3]],[48,83,[2.9,4.8,9.6]],[84,119,[3.3,5.6,11.2]]].flatMap(([min,max,a])=>
    ['high','moderate','low'].map((zincBioavailability,i)=>mk('BD-NDG2025-ZINC-'+min+'-'+zincBioavailability,'Annex 8.4',110,min,max,'both','zinc_mg','mg/day','published_daily_requirement',[a[i],a[i]],{zincBioavailability}))),
  ...[[12,47,[3.9,4.8,5.8,11.6]],[48,83,[4.2,5.3,6.3,12.6]],[84,131,[5.9,7.4,8.9,17.8]]].flatMap(([min,max,a])=>
    [15,12,10,5].map((ironBioavailabilityPct,i)=>mk('BD-NDG2025-IRON-'+min+'-'+ironBioavailabilityPct,'Annex 8.3',109,min,max,'both','iron_mg','mg/day','RNI',[a[i],a[i]],{ironBioavailabilityPct}))),
]);
const keys=Object.freeze(['energy_kcal','protein_g','fat_pct_energy','fibre_g','carb_g','iron_mg','zinc_mg','calcium_mg','vitamin_a_req_mcg','vitamin_d_mcg','vitamin_b12_mcg','folate_dfe_mcg']);
export const CHILD_REQUIREMENT_MANIFEST=Object.freeze([...cf,...targets]);
export function childRequirements({ageMonths,sex=null,breastfeeding='unknown',ironBioavailabilityPct=null,zincBioavailability=null}={}){
  if(!Number.isSafeInteger(ageMonths)||ageMonths<0||ageMonths>228)throw Error('A valid completed-month age is required');
  if(sex!==null&&!['M','F'].includes(sex))throw Error('Invalid reference sex');
  if(!['yes','no','unknown'].includes(breastfeeding))throw Error('Invalid breastfeeding status');
  if(ironBioavailabilityPct!==null&&![15,12,10,5].includes(ironBioavailabilityPct))throw Error('Invalid dietary iron bioavailability assumption');
  if(zincBioavailability!==null&&!['high','moderate','low'].includes(zincBioavailability))throw Error('Invalid dietary zinc bioavailability assumption');
  const total=Object.fromEntries(keys.map(k=>[k,null]));
  for(const r of targets)if(ageMonths>=r.ageMonths[0]&&ageMonths<=r.ageMonths[1]&&(r.sex==='both'||r.sex===sex)&&(!Object.hasOwn(r,'ironBioavailabilityPct')||r.ironBioavailabilityPct===ironBioavailabilityPct)&&(!Object.hasOwn(r,'zincBioavailability')||r.zincBioavailability===zincBioavailability))total[r.key]=r;
  const complementary=breastfeeding==='yes'?cf.find(r=>ageMonths>=r.ageMonths[0]&&ageMonths<=r.ageMonths[1])??null:null;
  const notes=[];
  if(ageMonths<6)notes.push('No routine complementary-food target or planning.');
  if(ageMonths>=6&&ageMonths<24&&!complementary)notes.push('No applicable verified complementary-energy value for this breastfeeding status; do not reuse the breastfed estimate.');
  if(ageMonths>=12&&ageMonths<24)notes.push('Whole-diet references include all intake; do not compare a complementary menu alone to those targets.');
  if(ageMonths<12)notes.push('Coarse Annex 8 infant rows are not dispatched as month-specific total or complementary nutrient targets.');
  if(ageMonths>=24)notes.push('No daily energy target from the 1250 kcal sample menu; it is an example, not a normative target.');
  return {ageMonths,sex,breastfeeding,wholeDietDaily:total,complementaryDaily:{energy_kcal:complementary},therapeutic:null,notes};
}
