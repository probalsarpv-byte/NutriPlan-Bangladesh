import './energy-reference.js';
// National Dietary Guidelines for Bangladesh 2025, printed pages (PDF +22).
// Sample menus are NOT individual requirements; increments are NOT total energy.
export const ENERGY_REFERENCES=Object.freeze([
 {kind:'range',minAge:10,maxAge:17,sex:'M',range:[1900,3100],page:47,note:'Adolescent range; varies by activity'},
 {kind:'range',minAge:10,maxAge:17,sex:'F',range:[1800,2400],page:47,note:'Adolescent range; varies by activity'},
 {kind:'average',minAge:60,maxAge:120,sex:'M',range:[2000,2000],page:56,note:'Older adult average; varies by activity, BMR and weight'},
 {kind:'average',minAge:60,maxAge:120,sex:'F',range:[1600,1600],page:56,note:'Older adult average; varies by activity, BMR and weight'},
 {kind:'increment',stage:'preg1',kcal:85,page:50},{kind:'increment',stage:'preg2',kcal:285,page:50},{kind:'increment',stage:'preg3',kcal:475,page:50},
 {kind:'increment',stage:'lac1',kcal:675,page:53},{kind:'increment',stage:'lac2',kcal:460,page:53},
 {kind:'sample_menu',minAge:2,maxAge:3,kcal:1250,page:43},{kind:'sample_menu',minAge:7,maxAge:7,kcal:1650,page:45},
 {kind:'sample_menu',sex:'M',kcal:2430,page:105,note:'Moderately active adult male sample plan'}
]);
export const stageIncrement=stage=>ENERGY_REFERENCES.find(x=>x.kind==='increment'&&x.stage===stage);
export const maternalReferenceSupported=g=>maternalApplicable(g)&&!!stageIncrement(g.stage);

export const supportsReferencePlan=g=>g.stage==='base'||maternalReferenceSupported(g);
const planningFailure=reason=>({ok:false,reason});
export function energyReferencePreview(g){
 if(!supportsReferencePlan(g))return planningFailure('এই জীবনপর্যায়/বয়সের স্বয়ংক্রিয় মোট নেই। / No calculated target for this stage/age; use a documented total only.');
 const lib=globalThis.NutriEnergyReference;
 const rows=g.energyStrata;
 if(!lib||!Array.isArray(rows)||!rows.length||rows.length>60)return planningFailure('বাস্তব উপদল যোগ করুন (সর্বোচ্চ ৬০)। / Enter actual subgroup rows (maximum 60).');
 if(!Number.isSafeInteger(g.count)||g.count<1||!Number.isSafeInteger(g.minAge)||!Number.isSafeInteger(g.maxAge))return planningFailure('প্রধান দলের বয়স ও লোকসংখ্যা দিন। / Set the group age and count.');
 if(rows.some(r=>!r||!Number.isSafeInteger(r.age)||r.age<g.minAge||r.age>g.maxAge||!['M','F'].includes(r.sex)||(g.sex!=='mixed'&&r.sex!==g.sex)))return planningFailure('উপদলের বয়স ও লিঙ্গ প্রধান দলের সঙ্গে মিলতে হবে। / Subgroup age and sex must match the group.');
 if(rows.some(r=>r.age<18&&!r.activity))return planningFailure('শিশু-কিশোরের কার্যকলাপের প্রকাশিত স্তর বাছুন। / Choose a published activity level.');
 const raw=lib.forGroup(rows,g.count);
 if(!raw.ok)return raw;
 const inc=stageIncrement(g.stage),kcal=raw.kcal+(inc?.kcal??0);
 if(!(kcal>0&&kcal<=10000))return planningFailure('Calculated target is outside the planning input limits.');
 const notes=[raw.details,raw.citation||'FAO/WHO/UNU Energy Requirements (2004)', raw.url||'https://www.fao.org/4/y5686e/y5686e00.htm', 'Reviewed group mean for planning, not a personal prescription. Subgroup targets are weighted by actual headcount.'];
 if(inc)notes.push('Non-maternal group baseline '+raw.kcal+' + NDG p. '+inc.page+' increment '+inc.kcal+' kcal/day; use non-maternal baseline weight.');
 const approvalKey=JSON.stringify([raw.release,g.stage,g.minAge,g.maxAge,g.sex,raw.rows.map(r=>[r.age,r.sex,r.method,r.activity,r.weight??null,r.pal??null,r.kcal]),inc?.kcal??0]);
 return {...raw,kcal,total:kcal*g.count,baseline:raw.kcal,pages:inc?[inc.page]:[],notes,approvalKey};
}

// An adult maternal age band can share a row only when the whole band
// uses the same FAO BMR equation. This is not a representative exact age.
export const referenceAgeAnchor=g=>g.minAge===g.maxAge?g.minAge:
 maternalReferenceSupported(g)&&(g.maxAge<30||g.minAge>=30)?g.minAge:null;
export const canUseReferenceGroup=g=>g.energyStrata?.length===1&&g.sex===g.energyStrata[0].sex&&referenceAgeAnchor(g)===g.energyStrata[0].age;
export function energyFor(g,age,sex){
 const mode=g.energyMode??(g.energy==null?'auto':'custom');
 if(mode==='reference'){
    const r=energyReferencePreview(g);
    if(!r.ok||g.energyReferenceApproved!==true||g.energyReferenceApprovalKey!==r.approvalKey||!canUseReferenceGroup(g))return {range:null,pages:r.pages||[],notes:[r.reason||'Review and approve each exact subgroup.']};
    return {range:[r.kcal,r.kcal],pages:r.pages,notes:r.notes};
 }
 if(mode==='custom')return {range:[g.energy,g.energy],pages:[],notes:['Documented TOTAL daily energy (no increment added): '+g.energySource]};
 const inc=stageIncrement(g.stage);
 if(g.stage!=='base'){
   if(!maternalReferenceSupported(g))return {range:null,pages:[50,53],notes:[g.stage==='overlap'?'No combined pregnancy + lactation reference; count people once and use a documented final target if available.':'No applicable automatic age/stage target; use a documented final target if available.']};
   if(mode==='baseline'){const total=g.energy+inc.kcal;return {range:[total,total],pages:[inc.page],notes:[`Documented non-maternal baseline ${g.energy} + NDG ${inc.kcal} = ${total} kcal/person/day. Baseline reference: ${g.energySource}`]};}
   return {range:null,pages:[inc.page],notes:[`NDG adds +${inc.kcal} kcal/day; enter a documented baseline or an already-final total. The increment alone is not a target.`]};
 }
 const base=ENERGY_REFERENCES.find(x=>['range','average'].includes(x.kind)&&age>=x.minAge&&age<=x.maxAge&&sex===x.sex);
 if(base)return {range:[...base.range],pages:[base.page],notes:[base.note]};
 const sample=ENERGY_REFERENCES.find(x=>x.kind==='sample_menu'&&age>=x.minAge&&age<=x.maxAge);
 return {range:null,pages:sample?[sample.page]:[],notes:[sample?`Sample menu ${sample.kcal} kcal/day is not an energy requirement; custom approved total needed`:'No direct age/sex energy reference; custom approved total needed']};
}
export const AGE_CATEGORIES=[['1-3',1,3],['4-6',4,6],['7-9',7,9],['10',10,10],['11-14',11,14],['15-17',15,17],['18',18,18],['19-29',19,29],['30-50',30,50],['51-59',51,59],['60-64',60,64],['65',65,65],['66+',66,120]];
export const maternalApplicable=g=>g.sex==='F'&&g.minAge>=19&&g.maxAge<=50;
export const menarcheApplicable=g=>g.sex==='F'&&g.stage==='base'&&g.minAge>=10&&g.maxAge<=19;
export const menopauseApplicable=g=>g.sex==='F'&&g.minAge>=19&&g.stage==='base';
export const averageAcceptanceRequired=(group,energy)=>(group.energyMode??(group.energy==null?'auto':'custom'))==='auto'&&energy?.notes?.some(n=>n.includes('Older adult average'))&&!group.energyAverageAccepted;
export function normalizeGroup(g){const x={...g};if(x.stage!=='overlap'){delete x.overlapPregnancy;delete x.overlapLactation;}if(!menarcheApplicable(x))x.menarche='unknown';if(!menopauseApplicable(x))x.menopause='unknown';if(x.energyMode==='auto'||x.energyMode==='reference'){x.energy=null;x.energySource='';}if(x.energyMode!=='reference'){delete x.energyStrata;delete x.energyReferenceApproved;delete x.energyReferenceApprovalKey;}if(x.energyMode!=='auto'||x.minAge<60||x.sex==='mixed')x.energyAverageAccepted=false;return x;}
