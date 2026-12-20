// Planning references for healthy, comparable groups; confirmed blank NDG cells only.
export const RIBO_RDA='https://www.nationalacademies.org/read/6015/chapter/7';
export const POTASSIUM_AI='https://www.ncbi.nlm.nih.gov/books/NBK545428/?report=printable';
export function withNutrientFallback(ndg,rows,{key,age,sex,stage}={}){
 if(!ndg||ndg.range!==null||!Array.isArray(rows)||!rows.length||!rows.every(r=>r?.raw===null&&!r.blocked)||!Number.isInteger(age)||age<1||age>120||!['M','F'].includes(sex))return ndg;
 let value,kind,authority,year,url,section;
 if(key==='riboflavin_mg'&&sex==='M'&&age>=19&&stage==='base'){
  value=1.3;kind='RDA';authority='IOM';year=1998;url=RIBO_RDA;section='Chapter 5: Riboflavin RDA summaries';
 }else if(key==='potassium_mg'){
  kind='AI';authority='NASEM';year=2019;url=POTASSIUM_AI;
  if(stage==='base'&&age>=7&&age<=18){value=age<=8||sex==='F'?2300:age<=13?2500:3000;section='Table 4-3';}
  else if(sex==='F'&&age>=19&&age<=50&&['preg1','preg2','preg3'].includes(stage)){value=2900;section='Table 4-5';}
  else if(sex==='F'&&age>=19&&age<=50&&['lac1','lac2'].includes(stage)){value=2800;section='Table 4-6';}
 }
 if(value===undefined)return ndg;
 return {...ndg,range:[value,value],reference:{authority,kind,year,url,section,unit:'mg/day'},
  notes:[...(ndg.notes||[]),`${authority} ${year} ${kind}, ${section}: US/Canada fallback for a blank Bangladesh NDG cell; for healthy groups, not a safety limit${kind==='AI'?'; intake below AI does not establish inadequacy':''}.`]};
}
