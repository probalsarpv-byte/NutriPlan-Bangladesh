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
export function energyFor(g,age,sex){
 const mode=g.energyMode??(g.energy==null?'auto':'custom');
 if(mode==='custom')return {range:[g.energy,g.energy],pages:[],notes:['Custom TOTAL daily energy: '+g.energySource]};
 const base=ENERGY_REFERENCES.find(x=>['range','average'].includes(x.kind)&&age>=x.minAge&&age<=x.maxAge&&sex===x.sex);
 const inc=ENERGY_REFERENCES.find(x=>x.kind==='increment'&&x.stage===g.stage);
 if(inc)return {range:base?base.range.map(v=>v+inc.kcal):null,pages:[...(base?[base.page]:[]),inc.page],notes:[`Guideline additional energy +${inc.kcal} kcal/day; ${base?'added to reference baseline':'baseline unavailable; enter custom total energy'}`]};
 if(base)return {range:[...base.range],pages:[base.page],notes:[base.note]};
 const sample=ENERGY_REFERENCES.find(x=>x.kind==='sample_menu'&&age>=x.minAge&&age<=x.maxAge);
 return {range:null,pages:sample?[sample.page]:[],notes:[sample?`Sample menu ${sample.kcal} kcal/day is not an energy requirement; custom approved total needed`:'No direct age/sex energy reference; custom approved total needed']};
}
export const AGE_CATEGORIES=[['1-3',1,3],['4-6',4,6],['7-9',7,9],['10',10,10],['11-14',11,14],['15-17',15,17],['18',18,18],['19-50',19,50],['51-59',51,59],['60-64',60,64],['65',65,65],['66+',66,120]];
export const maternalApplicable=g=>g.sex==='F'&&g.minAge>=19&&g.maxAge<=50;
export const menarcheApplicable=g=>g.sex==='F'&&g.minAge>=11&&g.maxAge<=14;
export const menopauseApplicable=g=>g.sex==='F'&&g.minAge>=19&&g.stage==='base';
export const averageAcceptanceRequired=(group,energy)=>(group.energyMode??(group.energy==null?'auto':'custom'))==='auto'&&energy?.notes?.some(n=>n.includes('Older adult average'))&&!group.energyAverageAccepted;
export function normalizeGroup(g){const x={...g};if(!menarcheApplicable(x))x.menarche='unknown';if(!menopauseApplicable(x))x.menopause='unknown';if(x.energyMode==='auto'){x.energy=null;x.energySource='';}if(x.energyMode!=='auto'||x.minAge<60||x.sex==='mixed')x.energyAverageAccepted=false;return x;}
