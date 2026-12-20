import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {
  CHILD_ANTHRO_ASSETS, WHO_CHILD_2006, WHO_CHILD_2007, parseChildAnthroReferences,
  assessChildAnthro, childAnthroReferenceCurves, classifyChildDeficit, measureAtChildZ,
} from '../child-anthro-core.js';

const root=new URL('../',import.meta.url);
const read=asset=>readFileSync(new URL(asset,root));
const assets=Object.fromEntries(CHILD_ANTHRO_ASSETS.map(file=>[file.split('/').at(-1),read(file).toString('utf8')]));
const references=parseChildAnthroReferences(assets);
const basic={ageDays:550,ageMonths:18,sex:'m',position:'length',oedema:'no',lengthHeightCm:81.62,weightKg:11,muacMm:145};
const assess=(override={})=>assessChildAnthro({...basic,...override},references);
const n=v=> v===''?null:Number(v);

const oracle=read('scripts/child-anthro-oracle-fixtures.tsv').toString().trimEnd().split('\n');
const header=oracle.shift().split('\t');
const fixtures=oracle.map(line=>Object.fromEntries(line.split('\t').map((v,i)=>[header[i],v])));
const counts={};let verified=0;
for(const base of fixtures){
  const flag=(z)=>z==='1';
  const x=assess({ageDays:n(base.ageDays),ageMonths:n(base.ageMonths),sex:base.sex,
    oedema:base.rOedema==='y'?'yes':'no',position:base.rPosition==='l'?'length':'height',
    weightKg:n(base.weightKg),lengthHeightCm:n(base.lengthHeightCm)});
  const keys=['haz','waz','wflz','baz'];
  const fixtureIndex=++verified;
  // Standalone comparison per observation, exact WHO display precision/flags.
  test('official WHO oracle '+base.mode+' fixture #'+fixtureIndex,()=>{
    assert.equal(x.referenceId,n(base.ageDays)/30.4375>=229?null:base.mode);
    for(const key of keys){
      assert.equal(x.scores[key].displayZ,n(base[key]),'score '+key+' at day '+base.ageDays);
      assert.equal(x.scores[key].quality==='implausible', flag(base['f'+key]),'BIV '+key);
    }
    if(x.referenceId) assert.ok(x.adjusted.lengthHeightCm===n(base.adjustedCm) || Math.abs(x.adjusted.lengthHeightCm-n(base.adjustedCm))<1e-11);
    else assert.equal(x.adjusted.lengthHeightCm,null);
    // WHO computes raw BMI even when it is not interpretable due to oedema; the
    // workspace intentionally excludes it from decision output in that event.
    if(x.referenceId && base.rOedema==='n' && n(base.bmiKgM2)!==null) assert.ok(Math.abs(x.adjusted.bmiKgM2-n(base.bmiKgM2))<1e-11);
  });
  counts[base.mode]=(counts[base.mode]??0)+1;
}

test('oracle covers 120 under-five and 96 school-age synthetic fixtures',()=>{
  assert.deepEqual(counts,{[WHO_CHILD_2006]:120,[WHO_CHILD_2007]:96});
});
test('under-five and older official engines both tested at the 60-month transition anchor',()=>{
  assert.ok(fixtures.some(row=>n(row.ageDays)===1826 && row.mode===WHO_CHILD_2007));
  assert.ok(fixtures.some(row=>n(row.ageDays)===1826 && row.mode===WHO_CHILD_2006));
});
test('exact clinical boundaries: neither exactly -2 nor exactly -3 crosses the stricter cutoff',()=>{
  assert.equal(classifyChildDeficit(-2),'not-below-cutoff');
  assert.equal(classifyChildDeficit(-2.0001),'moderate');
  assert.equal(classifyChildDeficit(-3),'moderate');
  assert.equal(classifyChildDeficit(-3.0001),'severe');
  const [l,m,s]=references['wflanthro.txt'].sex[1][800-450];
  const x=assess({lengthHeightCm:80,weightKg:measureAtChildZ([l,m,s],-3)});
  assert.equal(x.findings.wasting,'moderate');
  const below=assess({lengthHeightCm:80,weightKg:measureAtChildZ([l,m,s],-3.001)});
  assert.equal(below.findings.wasting,'severe');
  assert.equal(below.scores.wflz.displayZ,-3);
  assert.equal(below.population.wasting.category,'moderate');
  assert.equal(below.referral.level,'urgent');
});
test('female and male LMS data produce distinct eligible z-scores',()=>{
  const m=assess({sex:'m'}), f=assess({sex:'f'});
  assert.notEqual(m.scores.waz.z,f.scores.waz.z);
  assert.notEqual(m.scores.wflz.z,f.scores.wflz.z);
  assert.notEqual(m.scores.baz.z,f.scores.baz.z);
});
test('exact MUAC limits, under-six separate 42 days min and 110 mm threshold, and age 60 retirement',()=>{
  assert.equal(assess({muacMm:114.99}).muacStatus,'severe');
  assert.equal(assess({muacMm:115}).muacStatus,'moderate');
  assert.equal(assess({muacMm:124.99}).muacStatus,'moderate');
  assert.equal(assess({muacMm:125}).muacStatus,'not-below-cutoff');
  assert.equal(assess({ageDays:41,ageMonths:1,muacMm:109}).muacStatus,'not-applicable');
  assert.equal(assess({ageDays:42,ageMonths:1,muacMm:109}).muacStatus,'infant-risk');
  assert.equal(assess({ageDays:42,ageMonths:1,muacMm:110}).muacStatus,'not-below-cutoff');
  assert.equal(assess({ageDays:183,ageMonths:6,muacMm:114}).muacStatus,'severe');
  assert.equal(assess({ageDays:1826,ageMonths:60,position:'height',muacMm:110}).muacStatus,'not-applicable');
});
test('both valid position conversions, and below-nine-month standing fails closed',()=>{
  assert.equal(assess({ageDays:730,ageMonths:23,position:'height'}).adjusted.changeCm,0.7);
  assert.equal(assess({ageDays:731,ageMonths:24,position:'length'}).adjusted.changeCm,-0.7);
  const x=assess({ageDays:240,ageMonths:7,position:'height'});
  assert.equal(x.scores.haz.quality,'excluded');
  assert.equal(x.scores.wflz.quality,'excluded');
  assert.equal(x.scores.baz.quality,'excluded');
  assert.equal(x.raw.position,'height');
  assert.ok(x.flags.includes('remeasure-recumbent-height-under-nine-months'));
});
test('oedema suppresses individual numeric weight indices, not height; population records separate oedema contribution',()=>{
  const x=assess({oedema:'yes',weightKg:null});
  assert.ok(x.scores.haz.z !== null);
  for(const name of ['waz','wflz','baz']){
    assert.equal(x.scores[name].quality,'excluded');
    assert.equal(x.scores[name].z,null);
  }
  assert.deepEqual(x.population.wasting,{eligible:true,category:'severe',reason:'survey-oedema-rule-not-measured-z'});
  assert.deepEqual(x.population.underweight,{eligible:true,category:'severe',reason:'survey-oedema-rule-not-measured-z'});
  assert.equal(x.findings.wasting,'not-evaluable');
  assert.equal(x.referral.level,'urgent');
  assert.equal(x.referral.preventivePlanBlocked,true);
});
test('unknown oedema, invalid measurements, and missing reference cannot yield false reassurance',()=>{
  const x=assess({oedema:'unknown',weightKg:0,muacMm:'122'});
  assert.equal(x.scores.waz.z,null);
  assert.equal(x.population.wasting.eligible,false);
  assert.equal(x.referral.level,'assessment-incomplete');
  assert.ok(x.referral.preventivePlanBlocked);
  assert.ok(x.flags.includes('invalid-weightKg'));
  assert.ok(x.flags.includes('invalid-muacMm'));
  const noRefs=assessChildAnthro(basic,{});
  assert.equal(noRefs.scores.haz.reason,'reference-not-available');
  assert.equal(noRefs.referral.level,'assessment-incomplete');
  assert.throws(()=>parseChildAnthroReferences({...assets,'lenanthro.txt':assets['lenanthro.txt'].slice(0,100)}),/reference-row-count/);
});
test('relevant age and reference domain boundaries, with no adult fallback or denominator contamination',()=>{
  assert.equal(assess({ageDays:NaN}).scores.haz.z,null);
  assert.equal(assess({ageDays:-1}).referenceId,null);
  assert.equal(assess({ageDays:1826,ageMonths:59,position:'height'}).referenceId,WHO_CHILD_2006);
  const x=assess({ageDays:1826,ageMonths:60,position:'height',lengthHeightCm:110,weightKg:18});
  assert.equal(x.referenceId,WHO_CHILD_2007);
  assert.equal(x.adjusted.referenceAgeMonths,60);
  assert.equal(x.scores.wflz.z,null);
  assert.equal(x.population.stunting.eligible,false);
  assert.ok(assess({ageDays:3652,ageMonths:120,position:'height',lengthHeightCm:145,weightKg:29}).scores.waz.z!==null);
  assert.equal(assess({ageDays:3694,ageMonths:121,position:'height',lengthHeightCm:145,weightKg:29}).scores.waz.quality,'outside-domain');
  assert.equal(assess({ageDays:7000,ageMonths:230}).referenceId,null);
});
test('WLZ/WHZ exact domain boundaries fall outside rather than extrapolating',()=>{
  assert.ok(assess({lengthHeightCm:45,weightKg:2}).scores.wflz.z!==null);
  assert.equal(assess({lengthHeightCm:44.99,weightKg:2}).scores.wflz.quality,'outside-domain');
  assert.ok(assess({lengthHeightCm:110,weightKg:20}).scores.wflz.z!==null);
  assert.equal(assess({lengthHeightCm:110.01,weightKg:20}).scores.wflz.quality,'outside-domain');
  assert.ok(assess({ageDays:890,ageMonths:29,position:'height',lengthHeightCm:120,weightKg:24}).scores.wflz.z!==null);
  assert.equal(assess({ageDays:890,ageMonths:29,position:'height',lengthHeightCm:120.01,weightKg:24}).scores.wflz.quality,'outside-domain');
});
test('extreme scores are retained as observations and excluded when WHO flags them',()=>{
  const x=assess({weightKg:35});
  assert.ok(x.scores.wflz.z>5);
  assert.equal(x.scores.wflz.quality,'implausible');
  assert.equal(x.findings.wasting,'not-evaluable');
  assert.equal(x.population.wasting.eligible,false);
});
test('stunting, wasting and underweight are not mutually exclusive',()=>{
  const x=assess({ageDays:900,ageMonths:29,position:'height',lengthHeightCm:80.0,weightKg:7.2});
  assert.deepEqual(x.concurrent,['stunting','wasting','underweight']);
  assert.equal(x.population.stunting.eligible,true);
  assert.equal(x.population.wasting.eligible,true);
});
test('infant observational pathway requires in-depth assessment or urgent referral as applicable',()=>{
  const i={ageDays:120,ageMonths:3,lengthHeightCm:60,weightKg:5.75,muacMm:110};
  assert.equal(assess(i).referral.preventivePlanBlocked,true);
  assert.equal(assess({...i,muacMm:109}).referral.level,'professional-assessment');
  assert.equal(assess({...i,clinical:{recentWeightLoss:true}}).referral.level,'urgent');
  assert.equal(assess({...i,clinical:{feedingDifficulty:true}}).referral.level,'professional-assessment');
  assert.equal(assess({...i,oedema:'yes'}).referral.level,'urgent');
  const bdInfantWeight=measureAtChildZ(references['wflanthro.txt'].sex[1][600-450],-3.5);
  assert.equal(assess({...i,weightKg:bdInfantWeight}).referral.level,'urgent');
  assert.ok(assess({...i,weightKg:bdInfantWeight}).referral.reasons.includes('infant-severe-low-weight-for-length-bd'));
});
test('planned meals and claimed dietary adequacy cannot override urgent signs',()=>{
  const x=assess({muacMm:100,plannedEnergyCoverage:125,minimumDietDiversity:true,dietReviewPassed:true});
  assert.equal(x.referral.level,'urgent');
  assert.equal(x.referral.preventivePlanBlocked,true);
  assert.ok(x.referral.reasons.includes('muac-below-115-mm'));
  assert.equal(assess({clinical:{dangerSigns:true}}).referral.level,'urgent');
});
test('curves use actual WHO official table median and inverse LMS at measured SD values',()=>{
  const r=childAnthroReferenceCurves(references,{sex:'m',indicator:'haz',standard:WHO_CHILD_2006});
  assert.equal(r.xUnit,'day');
  assert.equal(r.rows.length,1827);
  assert.equal(r.rows[0].values[3],49.8842);
  assert.equal(r.zLevels.length,7);
  const w=childAnthroReferenceCurves(references,{sex:'f',indicator:'whz',standard:WHO_CHILD_2006});
  assert.equal(w.xUnit,'cm');
  assert.equal(w.yUnit,'kg');
  const h=childAnthroReferenceCurves(references,{sex:'f',indicator:'haz',standard:WHO_CHILD_2007});
  assert.equal(h.xUnit,'month');
  assert.equal(h.rows[0].x,60);
  assert.equal(h.rows[0].values[3],109.0725);
  assert.equal(childAnthroReferenceCurves(references,{sex:'f',indicator:'whz',standard:WHO_CHILD_2007}),null);
});
test('all offline WHO dataset assets preserve pin checksums',()=>{
  const manifest=JSON.parse(read('data/child-anthro-reference-manifest.json'));
  assert.equal(manifest.files.length,CHILD_ANTHRO_ASSETS.length);
  for(const {path,sha256} of manifest.files) assert.equal(createHash('sha256').update(read(path)).digest('hex'),sha256,path);
});
