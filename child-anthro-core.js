/* Implements the published WHO growth-standard methodology independently.
 * Tables are unmodified WHO upstream assets with their original attribution/license.
 * See data/child-anthro-reference-manifest.json and CHILD-ANTHRO-VALIDATION.md.
 */
export const WHO_CHILD_2006 = 'who-2006';
export const WHO_CHILD_2007 = 'who-2007';
export const WHO_WASTING_2023 = 'who-wasting-2023';
export const WHO_UNDER5_SURVEY = 'who-anthro-survey-1.1.0';
export const BD_FACILITY_SAM_2017 = 'bd-dghs-facility-sam-2017';

const TABLES = Object.freeze({
  'lenanthro.txt': [0, 1826, 1, 'age'],
  'weianthro.txt': [0, 1826, 1, 'age'],
  'bmianthro.txt': [0, 1826, 1, 'age'],
  'wflanthro.txt': [450, 1100, 10, 'length'],
  'wfhanthro.txt': [650, 1200, 10, 'height'],
  'hfawho2007.txt': [60, 229, 1, 'age'],
  'wfawho2007.txt': [60, 121, 1, 'age'],
  'bfawho2007.txt': [60, 229, 1, 'age'],
});
export const CHILD_ANTHRO_ASSETS = Object.freeze(Object.keys(TABLES).map(file => 'data/who-child-growth/' + file));
const old = {haz:'hfawho2007.txt', waz:'wfawho2007.txt', baz:'bfawho2007.txt'};
const young = {haz:'lenanthro.txt', waz:'weianthro.txt', baz:'bmianthro.txt', wlz:'wflanthro.txt', whz:'wfhanthro.txt'};
const unit = {haz:'cm', waz:'kg', baz:'kg/m2', wlz:'kg', whz:'kg'};
const biv = {haz:[-6,6], waz:[-6,5], wflz:[-5,5], baz:[-5,5]};
const numeric = value => typeof value === 'number' && Number.isFinite(value);
const positive = value => numeric(value) && value > 0 ? value : null;
const isProvided = value => value !== null && value !== undefined && value !== '';
const whoReferenceDaysPerMonth = 30.4375; // Reference month length, not feeding-age arithmetic.
const fromSex = sex => sex === 'm' ? 1 : sex === 'f' ? 2 : null;
const freezeArray = a => Object.freeze(a);

/** Parse and validate every reference cell. Runtime calculation never fills gaps. */
export function parseChildAnthroReferences(contents) {
  const tables = {};
  for (const [file, [start,end,scale,xName]] of Object.entries(TABLES)) {
    const source = contents?.[file];
    if (typeof source !== 'string') throw new Error('missing-reference:' + file);
    const lines = source.trim().split(/\r?\n/);
    const header = lines.shift().toLowerCase().split('\t');
    if (header.slice(0,5).join('\t') !== ['sex',xName,'l','m','s'].join('\t')) throw new Error('reference-header:' + file);
    const n = end - start + 1;
    const perSex = {1:Array(n),2:Array(n)};
    if (lines.length !== n * 2) throw new Error('reference-row-count:' + file + ':' + lines.length);
    for (const line of lines) {
      const cols = line.split('\t');
      const [sex,x,l,m,s] = cols.slice(0,5).map(Number);
      const key = Math.round(x*scale);
      const block = perSex[sex];
      const index = key - start;
      if (cols.length !== header.length || cols.slice(0,5).some(v=>v.trim()==='') ||
          !block || !numeric(x) || Math.abs(x*scale-key)>1e-8 || index<0 || index>=n || block[index] ||
          !numeric(l) || !positive(m) || !positive(s)) throw new Error('reference-row-invalid:' + file);
      block[index] = freezeArray([l,m,s]);
    }
    tables[file] = Object.freeze({start,end,scale,sex:Object.freeze({1:freezeArray(perSex[1]),2:freezeArray(perSex[2])})});
  }
  return Object.freeze(tables);
}

let pending;
export async function loadChildAnthroReferences() {
  if (!pending) pending=Promise.all(CHILD_ANTHRO_ASSETS.map(async asset=>{
    const response=await fetch(new URL('./'+asset, import.meta.url));
    if (!response.ok) throw new Error('reference-load-error:' + asset);
    return [asset.split('/').at(-1),await response.text()];
  })).then(rows=>parseChildAnthroReferences(Object.fromEntries(rows))).catch(error=>{pending=undefined;throw error;});
  return pending;
}

function row(tables,file,sex,x){
  const t=tables?.[file];
  if (!t || !numeric(x) || !sex) return null;
  let scaled=x*t.scale;
  const nearInt=Math.round(scaled);
  if (Math.abs(scaled-nearInt) < 1e-9) scaled=nearInt;
  const i=Math.floor(scaled),fraction=scaled-i;
  const lower=t.sex[sex]?.[i-t.start];
  if (!lower) return null;
  if (fraction===0) return lower;
  const upper=t.sex[sex]?.[i+1-t.start];
  return upper ? lower.map((a,j)=>a+(upper[j]-a)*fraction) : null;
}

export function measureAtChildZ(lms,z){
  const [l,m,s]=lms;
  if (l===0) return m*Math.exp(z*s);
  const base=1+l*s*z;
  return base<=0 ? null : m*base**(1/l);
}

/** WHO uses fixed SD distances for the tails on skewed weight/BMI indicators. */
export function childAnthroZ(measure,lms,adjustTails=true){
  if (!positive(measure)) return null;
  const [l,m,s]=lms;
  const ratio=measure/m;
  const z=l===0 ? Math.log(ratio)/s : Math.expm1(l*Math.log(ratio))/(l*s);
  if (!numeric(z)) return null;
  if (!adjustTails || (z>=-3 && z<=3)) return z;
  const side=z>3 ? 1 : -1;
  const outer=measureAtChildZ(lms,3*side), inner=measureAtChildZ(lms,2*side);
  if (!(outer>0) || !(inner>0) || inner===outer) return null;
  return 3*side+(measure-outer)/Math.abs(outer-inner);
}

/** Export actual WHO LMS-defined curves, not interpolated synthetic percentiles. */
export function childAnthroReferenceCurves(tables,{sex,indicator,standard}){
  const si=fromSex(sex);
  const files=standard===WHO_CHILD_2006 ? young : standard===WHO_CHILD_2007 ? old : null;
  const file=files && Object.hasOwn(files,indicator) ? files[indicator] : null;
  const t=file && tables?.[file];
  if (!si || !t) return null;
  const zLevels=[-3,-2,-1,0,1,2,3];
  const lastDisplayIndex=standard===WHO_CHILD_2007?t.end-t.start-1:t.end-t.start;
  const rows=t.sex[si].slice(0,lastDisplayIndex+1).map((lms,j)=>({x:(j+t.start)/t.scale, values:zLevels.map(z=>measureAtChildZ(lms,z))}));
  return {referenceId:standard, xUnit:t.scale===10 ? 'cm' : standard===WHO_CHILD_2006 ? 'day':'month',yUnit:unit[indicator],zLevels,rows};
}

// WHO oracle rounds ties to even. Clinical threshold comparisons use unrounded z and a
// floating-point boundary snap only, never the rounded display or survey classification.
function whoRound2(n){
  const v=Math.abs(n)*100, base=Math.floor(v), part=v-base;
  const positiveRound=Math.abs(part-0.5)<1e-10 ? base + base%2 : Math.round(v);
  return positiveRound===0 ? 0 : Math.sign(n)*positiveRound/100;
}

export function classifyChildDeficit(z) {
  if (!numeric(z)) return 'not-evaluable';
  if (Math.abs(z+3)<1e-12) z=-3;
  if (Math.abs(z+2)<1e-12) z=-2;
  return z < -3 ? 'severe' : z < -2 ? 'moderate' : 'not-below-cutoff';
}
const missing = (referenceId,indicator,quality,reason) => ({referenceId,indicator,quality,reason,z:null,displayZ:null});
const flagOf = (name,z)=> z<biv[name][0] || z>biv[name][1];
function getScore(tables,name,indicator,file,x,measure,sex,referenceId) {
  if (measure === null) return missing(referenceId,indicator,'missing','measurement-required');
  if (!file || !numeric(x)) return missing(referenceId,indicator,'outside-domain','reference-not-applicable');
  if (!tables?.[file]) return missing(referenceId,indicator,'missing','reference-not-available');
  if (!sex) return missing(referenceId,indicator,'missing','reference-sex-required');
  const lms=row(tables,file,sex,x);
  if (!lms) return missing(referenceId,indicator,'outside-domain','measurement-outside-reference');
  const z=childAnthroZ(measure,lms,name!=='haz');
  if (z===null) return missing(referenceId,indicator,'outside-domain','calculation-outside-reference');
  const displayZ=whoRound2(z), implausible=flagOf(name,displayZ);
  return {referenceId,indicator,z,displayZ,quality:implausible?'implausible':'valid',
    reason:implausible?'who-biological-plausibility-flag':null};
}

const available = s=> s?.quality==='valid';
const rawClassification=s=>available(s)?classifyChildDeficit(s.z):'not-evaluable';
const positiveDeficit=value=>value==='moderate' || value==='severe';
function reportContribution(s, eligible, policyReason) {
  if (!eligible || !available(s)) return {eligible:false,category:null,reason:policyReason ?? s.reason ?? s.quality};
  return {eligible:true,category:classifyChildDeficit(s.displayZ),reason:null};
}

function isolatedSurvey({ageDays,sex,scores,oedema}){
  const inScope=Number.isInteger(ageDays) && ageDays>=0 && ageDays<=1826 && sex!==null && scores.haz.referenceId===WHO_CHILD_2006;
  const reason=inScope?null:'outside-under-five-survey-scope';
  const contribution=(score,weightBased)=>{
    if (!weightBased) return reportContribution(score,inScope,reason);
    if (inScope && oedema==='yes') return {eligible:true,category:'severe',reason:'survey-oedema-rule-not-measured-z'};
    if (inScope && oedema!=='no') return reportContribution(score,false,'oedema-status-required');
    return reportContribution(score,inScope,reason);
  };
  return {
    method:WHO_UNDER5_SURVEY, scope:'descriptive-local-programme-not-representative',
    stunting:contribution(scores.haz,false), wasting:contribution(scores.wflz,true), underweight:contribution(scores.waz,true),
  };
}

/** Standalone observational screening; does not diagnose, prescribe, or dispatch care. */
export function assessChildAnthro(input={},tables) {
  const {ageDays, ageMonths, sex, position} = input;
  const validAge = Number.isInteger(ageDays) && ageDays>=0 && Number.isInteger(ageMonths) &&
    ageMonths>=0 && Math.abs(ageDays/whoReferenceDaysPerMonth-ageMonths)<=1.1;
  const exactAgeMonths=validAge?ageDays/whoReferenceDaysPerMonth:null;
  const si=fromSex(sex);
  const weight=positive(input.weightKg), stature=positive(input.lengthHeightCm), muac=positive(input.muacMm);
  const oedema=input.oedema==='yes'?'yes':input.oedema==='no'?'no':'unknown';
  const raw={ageDays,ageMonths,sex,weightKg:input.weightKg??null,lengthHeightCm:input.lengthHeightCm??null,
    position:position??null,muacMm:input.muacMm??null,oedema};
  const under5=validAge&&ageMonths<60;
  const infant=under5&&ageMonths<6;
  const older=validAge&&ageMonths>=60&&exactAgeMonths<229;
  const referenceId=under5?WHO_CHILD_2006:older?WHO_CHILD_2007:null;
  const flags=[];
  for (const [key,value,parsed] of [['weightKg',input.weightKg,weight],['lengthHeightCm',input.lengthHeightCm,stature],['muacMm',input.muacMm,muac]]) {
    if (parsed===null && isProvided(value)) flags.push('invalid-'+key);
  }
  if(!validAge) flags.push('exact-age-required');
  if(!si) flags.push('reference-sex-required');
  if(oedema==='unknown') flags.push('oedema-status-required');

  const desiredPosition=under5&&ageDays<731?'length':'height';
  let adjustedCm=null, changeCm=null, statureReason=null;
  if(stature!==null && referenceId) {
    if(position!=='length' && position!=='height') statureReason='measurement-position-required';
    // WHO Anthro flags standing height below 9 WHO reference months as noncredible.
    // Individual decisions and local report fail closed rather than impute this measurement.
    else if(under5 && position==='height' && exactAgeMonths<9) statureReason='remeasure-recumbent-height-under-nine-months';
    else if(older && position!=='height') statureReason='standing-height-required';
    else {
      changeCm=position===desiredPosition?0:desiredPosition==='length'?0.7:-0.7;
      adjustedCm=positive(stature+changeCm);
      if(adjustedCm===null) statureReason='measurement-outside-reference';
    }
  }
  if(statureReason) flags.push(statureReason);
  const bmiKgM2=weight&&adjustedCm&&oedema==='no' ? weight/(adjustedCm/100)**2 : null;
  const adjusted={lengthHeightCm:adjustedCm,position:adjustedCm===null?null:desiredPosition,changeCm,
    bmiKgM2:numeric(bmiKgM2)?bmiKgM2:null, referenceAgeDays:under5?ageDays:null,
    referenceAgeMonths:older?Math.max(60,exactAgeMonths):null};
  const x=under5 ? ageDays : adjusted.referenceAgeMonths;
  const wflType=under5 && desiredPosition==='length'?'wlz':'whz';
  const values={haz:adjustedCm,waz:weight,wflz:weight,baz:adjusted.bmiKgM2};
  const indicatorName=name=>name!=='wflz'?name:under5?wflType:'wflz';
  const scores=Object.fromEntries(Object.keys(values).map(name=>{
    const indicator=indicatorName(name);
    if(!referenceId) return [name,missing(null,indicator,validAge?'outside-domain':'missing',validAge?'reference-not-applicable':'exact-age-required')];
    if(name==='wflz'&&!under5) return [name,missing(referenceId,indicator,'outside-domain','weight-for-length-height-under-five-only')];
    if(name==='waz'&&older&&x>=121) return [name,missing(referenceId,indicator,'outside-domain','weight-for-age-reference-ends-after-120-month-anchor')];
    if(name!=='haz'&&oedema!=='no') return [name,missing(referenceId,indicator,'excluded',oedema==='yes'?'oedema-invalidates-weight-based-z':'oedema-status-required')];
    if(name!=='waz'&&adjustedCm===null) return [name,missing(referenceId,indicator,statureReason?'excluded':'missing',statureReason??'measurement-required')];
    const source=under5?young:old, lookupX=name==='wflz'?adjustedCm:x;
    return [name,getScore(tables,name,indicator,source[indicator],lookupX,values[name],si,referenceId)];
  }));
  const findings={stunting:rawClassification(scores.haz), wasting:rawClassification(scores.wflz), underweight:rawClassification(scores.waz)};
  const concurrent=Object.entries(findings).filter(([,classification])=>positiveDeficit(classification)).map(([condition])=>condition);
  const muacStatus=!validAge||!under5||infant&&ageDays<42?'not-applicable':muac===null?'not-evaluable':
    infant?(muac<110?'infant-risk':'not-below-cutoff'):muac<115?'severe':muac<125?'moderate':'not-below-cutoff';

  const clinical=input.clinical??{};
  const urgent=[], professional=[], incomplete=[];
  if(oedema==='yes') urgent.push('bilateral-pitting-oedema');
  if(clinical.dangerSigns===true) urgent.push('observed-danger-signs');
  if(clinical.acuteMedicalComplication===true) urgent.push('observed-acute-medical-complication');
  if(infant){
    if(clinical.recentWeightLoss===true) urgent.push('infant-recent-weight-loss');
    // Bangladesh DGHS facility guidance is more conservative for severe infant WLZ.
    if(findings.wasting==='severe') urgent.push('infant-severe-low-weight-for-length-bd');
    if(clinical.visibleWasting===true) urgent.push('infant-visible-wasting-observed-bd');
    if(positiveDeficit(findings.underweight) || positiveDeficit(findings.wasting)) professional.push('infant-low-weight-indicator');
    if(muacStatus==='infant-risk') professional.push('infant-muac-below-110-mm');
    if(clinical.failureToGain===true) professional.push('infant-observed-failure-to-gain');
    if(clinical.feedingDifficulty===true) professional.push('infant-feeding-difficulty-observed');
  } else if(under5){
    if(findings.wasting==='severe') urgent.push('severe-low-weight-for-length-height');
    if(muacStatus==='severe') urgent.push('muac-below-115-mm');
    if(findings.wasting==='moderate') professional.push('moderate-low-weight-for-length-height');
    if(muacStatus==='moderate') professional.push('muac-115-to-below-125-mm');
  }
  if(positiveDeficit(findings.stunting)) professional.push('low-length-height-for-age');
  if(!infant&&positiveDeficit(findings.underweight)) professional.push('low-weight-for-age');
  if(older&&available(scores.baz)&&positiveDeficit(classifyChildDeficit(scores.baz.z))) professional.push('low-bmi-for-age-separate-older-child-reference');
  if(flags.some(flag=>flag.startsWith('invalid-'))) incomplete.push('invalid-measurement');
  if(!validAge || !referenceId) incomplete.push('age-or-reference-unavailable');
  if(!si) incomplete.push('reference-sex-required');
  if(oedema==='unknown') incomplete.push('oedema-status-required');
  if(statureReason) incomplete.push(statureReason);
  if(!available(scores.haz) || under5&&(!available(scores.waz)||!available(scores.wflz)) || older&&!available(scores.baz)) incomplete.push('required-indicator-unavailable-or-needs-recheck');
  if(under5&&!infant&&muac===null) incomplete.push('muac-not-recorded');
  const level=urgent.length?'urgent':professional.length?'professional-assessment':incomplete.length?'assessment-incomplete':'none-identified';
  const referral={level,reasons:[...new Set([...urgent,...professional,...incomplete])],
    referenceId:WHO_WASTING_2023, referenceIds:infant?[WHO_WASTING_2023,BD_FACILITY_SAM_2017]:[WHO_WASTING_2023],pathway:infant?'under-six-months':under5?'6–59-months':older?'older-child':'age-unknown',
    preventivePlanBlocked:infant||level!=='none-identified'};
  return {referenceId,raw,adjusted,flags,scores,findings,concurrent,muacStatus,referral,
    population:isolatedSurvey({ageDays,sex:si,scores,oedema})};
}
