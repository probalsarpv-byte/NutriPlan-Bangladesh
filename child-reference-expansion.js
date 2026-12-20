import './energy-reference.js';
const FAO=Object.freeze({title:'Human energy requirements: joint FAO/WHO/UNU expert consultation',year:2004,edition:'FAO Food and Nutrition Technical Report Series 1'});
const WHO=Object.freeze({title:'Vitamin and mineral requirements in human nutrition',year:2004,edition:'2nd edition',url:'https://iris.who.int/bitstream/handle/10665/42716/9241546123.pdf'});
const IOM=Object.freeze({title:'Dietary Reference Intakes for Calcium and Vitamin D',year:2011,edition:'2011',url:'https://www.nationalacademies.org/read/13050/chapter/9'});
const ELEMENT=Object.freeze({title:'Dietary Reference Intakes: Tolerable Upper Intake Levels, Elements',year:2001,edition:'2001 IOM mineral DRIs reproduced in NASEM 2019 Appendix J',url:'https://www.nationalacademies.org/cdn/materials/9fb9faeb-1faf-41d1-b2f7-381c9b8bdbef#page=3'});
const MACRO=Object.freeze({title:'Dietary Reference Intakes: Total Water and Macronutrients summary',year:2005,edition:'2002/2005 macronutrient DRIs, reproduced 2019',url:'https://www.nationalacademies.org/cdn/materials/9fb9fae6-337c-4b7c-9821-2c81d1f65ad0#page=1'});
const total='daily_total_diet', upper='daily_total_intake_upper_limit';
const whole='Healthy reference populations only. Not measured intake, an individual prescription, a diagnosis, or a therapeutic target.';
const warning='A chronic upper limit for total intake; not a goal, not a single-day safety test, and not a prescription or clinical threshold.';
export const CHILD_EXPANDED_DATA_VERSION='child-references-2026-v2';
const item=(source,id,section,page,min,max,sex,key,unit,kind,val,meta={})=>Object.freeze({
 ...source,id,section,page,ageMonths:Object.freeze([min,max]),sex,key,unit,kind,referenceType:kind,
 basis:total,range:Object.freeze(Array.isArray(val)?val:[val,val]),population:'Healthy children of the indicated age and reference sex',
 definition:kind,limitations:whole,reviewStatus:'source verified; independent clinical review pending',datasetVersion:CHILD_EXPANDED_DATA_VERSION,
 ...meta
});
const batch=(src,prefix,section,page,key,unit,kind,values,extra)=>values.map(([min,max,v])=>item(src,prefix+'-'+min,section,page,min,max,'both',key,unit,kind,v,extra));
const energyPopulation='Published age/sex reference-population energy estimate using reference body sizes; includes all dietary energy and growth allowance. Do not use as exact individual need, milk volume, or therapeutic target.';
const infantEnergy=[[6,653,604],[7,680,629],[8,702,652],[9,731,676],[10,752,694],[11,775,712]]
 .flatMap(([m,a,b])=>[['M',a],['F',b]].map(([sex,kcal])=>item({...FAO,url:'https://www.fao.org/4/y5686e/y5686e05.htm'},'FAO2004-INFANT-ENERGY-'+m+'-'+sex,'Table 3.2 (PDF p. 21)',14,m,m,sex,'energy_kcal','kcal/day','population_reference_estimate',kcal,
 {definition:'Average requirement of combined breastfed/formula-fed reference infants; published total kcal/day, not a subgroup-specific estimate',limitations:energyPopulation,includesMilk:true,feedingPopulation:'combined breastfed and formula-fed'})));
const selectedEnergyEngine=globalThis.NutriEnergyReference;
const youthEnergy=Array.from({length:17},(_,i)=>i+1).flatMap(age=>['M','F'].map(sex=>{
 const entry=selectedEnergyEngine.forStratum({age,sex,activity:'moderate'});
 if(!entry.ok)throw Error('Published youth energy reference is unavailable');
 return item({...FAO,url:entry.url},'FAO2004-YOUTH-ENERGY-'+age+'-'+sex,sex==='M'?'§4.4.2, Table 4.5 (PDF p. 36)':'§4.4.2, Table 4.6 (PDF p. 37)',sex==='M'?29:30,age*12,(age+1)*12-1,sex,'energy_kcal','kcal/day','population_reference_estimate',entry.kcal,
  {definition:'Published average-activity, rounded, whole-diet age/sex group estimate',limitations:energyPopulation,includesMilk:true,engineRelease:entry.release});
}));
const fatMacro=Object.freeze([
 ...batch(MACRO,'IOM-CARB-AI','2019 NASEM Appendix J, Water and Macronutrients (standalone table)',1,'carb_g','g/day','AI',[[6,11,95]],{definition:'Total digestible carbohydrate; not any carbohydrate-by-difference column'}),
 ...batch(MACRO,'IOM-CARB-RDA','2019 NASEM Appendix J, Water and Macronutrients (standalone table)',1,'carb_g','g/day','RDA',[[12,227,130]],{definition:'Total digestible carbohydrate; not any carbohydrate-by-difference column'}),
 ...batch(MACRO,'IOM-INF-FAT','2019 NASEM Appendix J, Water and Macronutrients (standalone table)',1,'fat_g','g/day','AI',[[6,11,30]],{definition:'Total fat, mass per day; not percent energy'}),
 ...batch(MACRO,'IOM-INF-PROT','2019 NASEM Appendix J, Water and Macronutrients (standalone table)',1,'protein_g','g/day','RDA',[[6,11,11]],{definition:'Published infant protein reference; not a per-kilogram dose'}),
 ...batch(MACRO,'IOM-LA','2019 NASEM Appendix J, Water and Macronutrients (standalone table)',1,'linoleic_acid_g','g/day','AI',[[6,11,4.6],[12,47,7],[48,107,10]],{definition:'Linoleic acid (18:2 n-6), not total omega-6 or pooled 18:2'}),
 ...batch(MACRO,'IOM-ALA','2019 NASEM Appendix J, Water and Macronutrients (standalone table)',1,'alpha_linolenic_acid_g','g/day','AI',[[6,11,.5],[12,47,.7],[48,107,.9]],{definition:'Alpha-linolenic acid (18:3 n-3), not total omega-3 or pooled 18:3'})
]);
const dValues=[[0,5,5],[6,11,5],[12,47,5],[48,83,5],[84,119,5],[120,227,5]];
const vitaminD=batch({...WHO,url:WHO.url+'#page=74'},'WHO2004-VITD','Table 3.3 (PDF p. 74)',54,'vitamin_d_mcg','µg/day','RNI',dValues,{
 definition:'Whole-diet vitamin D RNI for reference conditions of insufficient cutaneous synthesis',
 limitations:whole+' The separate NASEM 2011 system uses different assumptions and values. No sunlight or supplementation advice is generated.'
});
const ul=(src,prefix,section,page,key,unit,values)=>batch(src,prefix,section,page,key,unit,'UL',values,{basis:upper,limitations:warning,definition:'Tolerable Upper Intake Level for habitual total food, beverage and supplemental intake'});
export const CHILD_EXPANDED_UPPER_LIMITS=Object.freeze([
 ...ul(IOM,'IOM2011-CA-UL','Chapter 7, Table 7-1','online table','calcium_mg','mg/day',[[0,5,1000],[6,11,1500],[12,47,2500],[48,107,2500],[108,227,3000]]),
 ...ul(IOM,'IOM2011-VD-UL','Chapter 7, Table 7-2','online table','vitamin_d_mcg','µg/day',[[0,5,25],[6,11,38],[12,47,63],[48,107,75],[108,227,100]]),
 ...ul(ELEMENT,'IOM2001-FE-UL','2019 Appendix J, Elements, original IOM 2001',3,'iron_mg','mg/day',[[0,5,40],[6,11,40],[12,47,40],[48,107,40],[108,167,40],[168,227,45]]),
 ...ul(ELEMENT,'IOM2001-ZN-UL','2019 Appendix J, Elements, original IOM 2001',3,'zinc_mg','mg/day',[[0,5,4],[6,11,5],[12,47,7],[48,107,12],[108,167,23],[168,227,34]])
]);
const whoLowAge={...WHO,url:'https://iris.who.int/bitstream/handle/10665/43403/9241593989_eng.pdf#page=61'};
const mineralInf=[
 ...[15,12,10,5].map((tier,i)=>item(whoLowAge,'WHO2004-INF-IRON-'+tier,'Table 1, WHO compilation of FAO/WHO RNIs; infant row 0.5–<1 years',52,6,11,'both','iron_mg','mg/day','RNI',[6.2,7.7,9.3,18.6][i],{ironBioavailabilityPct:tier})),
 ...['high','moderate','low'].map((tier,i)=>item(whoLowAge,'WHO2004-INF-ZINC-'+tier,'Table 1, WHO compilation of FAO/WHO RNIs; infant row 0.5–<1 years',52,6,11,'both','zinc_mg','mg/day','RNI',[2.5,4.1,8.4][i],{zincBioavailability:tier}))
];
const vitamins=[
 ...batch({...WHO,url:WHO.url+'#page=199'},'WHO2004-B6','Table 9.5 (PDF p. 199)',179,'vitamin_b6_mg','mg/day','RNI',[[6,11,.3],[12,47,.5],[48,83,.6],[84,119,1]]),
 ...batch({...WHO,url:WHO.url+'#page=143'},'WHO2004-VITK','Table 6.4 (PDF p. 143)',123,'vitamin_k_mcg','µg/day','RNI',[[6,11,10],[12,47,15],[48,83,20],[84,119,25],[120,227,[35,55]]],{definition:'Dietary vitamin K; not newborn prophylaxis or a treatment dose'})
];
const infantOther=[
 ...batch({...WHO,url:WHO.url+'#page=91'},'WHO2004-INF-CA','Table 4.2 (PDF p. 91)',71,'calcium_mg','mg/day','published_recommended_intake',[[6,11,400]],{definition:'Recommended calcium allowance from Table 4.2; distinct from theoretical Table 4.4 and IOM AI'}),
 ...batch({...WHO,url:WHO.url+'?sequence=1#page=55'},'WHO2004-INF-VITA','Table 2.4 (PDF p. 55)',35,'vitamin_a_req_mcg','µg RE/day','recommended_safe_intake',[[6,11,400]],{definition:'Recommended safe intake in retinol equivalents (RE), not a UL, not a US RAE value'}),
 ...batch({...WHO,url:'https://www.fao.org/4/Y2809E/y2809e0b.htm'},'WHO2004-INF-B12','Vitamin B12 age table; FAO-hosted underlying consultation', 'online table','vitamin_b12_mcg','µg/day','RNI',[[6,11,.5]]),
 ...batch({...WHO,url:'https://www.fao.org/4/Y2809E/y2809e0a.htm'},'WHO2004-INF-FOLATE','Folate age table; FAO-hosted underlying consultation','online table','folate_dfe_mcg','µg DFE/day','RNI',[[6,11,80]],{definition:'Dietary folate equivalents, not an amount of folic acid'}),
 ...batch({...WHO,url:WHO.url+'#page=158'},'WHO2004-INF-C','Table 7.1, footnote b (PDF p. 158)',138,'vitamin_c_mg','mg/day','published_arbitrary_reference',[[6,11,30]])
];
export const CHILD_EXPANDED_WHOLE_DIET=Object.freeze([
 ...infantEnergy,...youthEnergy,...fatMacro,...vitaminD,...mineralInf,...infantOther,...vitamins
]);
