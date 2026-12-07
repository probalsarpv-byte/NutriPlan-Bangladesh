import {comparisonIssue,DIRECT_TAGS} from './compatibility-core.js';
import {calculate,FIELDS} from './guideline-core.js';
import {analyzeRecipe} from './recipe-core.js';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function number(x,min,max,label,integer=false){if(!finite(x)||x<min||x>max||(integer&&!Number.isSafeInteger(x)))throw Error(label+' out of range');return x;}
const DIRECT=new Set(['energy_kcal','protein_g','fat_g','fibre_g','thiamin_mg','riboflavin_mg','vitamin_b12_mcg','vitamin_c_mg','calcium_mg','phosphorus_mg','iron_mg','sodium_mg','potassium_mg','magnesium_mg','iodine_mcg','zinc_mg']);
export function planProcurement(state,guideline,config,recipe,profiles,options){
 const pop=calculate(guideline,config.groups,config.coverage,config.overrides||{});
 const days=number(options.days,1,366,'Feeding days',true),buffer=number(options.buffer,0,100,'Preparation buffer');
 const a=analyzeRecipe(state,recipe,profiles);if(!(a.finalWeight>0))throw Error('Recipe needs a known final cooked batch weight.');if(recipe.yieldMode==='factor'&&!recipe.yieldSource?.trim())throw Error('Yield factor requires source / rationale.');
 const energy=a.rows.find(r=>r.key==='energy_kcal');
 if(!Array.isArray(options.portions)||options.portions.length!==pop.details.length)throw Error('Set a portion for each group.');
 const groupResults=pop.details.map(({group,values},i)=>{const p=options.portions[i];let grams;
 if(p.mode==='energy'){const t=values.energy_kcal.range,coverage=pop.totals.energy_kcal.coverage;if(!t||t[0]!==t[1]||coverage<=0||comparisonIssue('energy_kcal',energy,FIELDS.energy_kcal[1])||!(energy.per100Cooked>0))throw Error(group.label+': energy scaling needs a single positive meal energy target and complete cooked recipe energy.');grams=t[0]*coverage/100*100/energy.per100Cooked;}
 else if(p.mode==='manual')grams=number(p.grams,.001,10000,group.label+' portion');else throw Error('Invalid portion mode.');
 number(grams,.001,10000,group.label+' portion');
 const checks=Object.entries(FIELDS).map(([key,[label,unit]])=>{const target=values[key].range?.map(v=>v*pop.totals[key].coverage/100)??null;const r=a.rows.find(r=>r.key===key);const issue=comparisonIssue(key,r,unit);const amount=!issue?r.per100Cooked*grams/100:null;
 let status='not comparable',ratio=null;const bracket=r?.contributions.some(c=>c.source_quality==='bracketed');
 if(issue)status=issue;else if(DIRECT.has(key)){if(!target)status='target unavailable';else if(amount===null)status='composition incomplete';else if(target[1]===0)status='zero allocated target';else {ratio=[target[1]>0?100*amount/target[1]:null,target[0]>0?100*amount/target[0]:null];status=amount<target[0]?'below target':amount<target[1]?'within target range':'at / above target';if(key==='sodium_mg'||key==='potassium_mg')status+=' (RI, not safety limit)';}}
 return {key,label,unit,target,amount:DIRECT.has(key)?amount:null,status,ratio,pages:values[key].pages,notes:values[key].notes};});
 return {group,mode:p.mode,grams,served_g:grams*group.count,checks};});
 const served=groupResults.reduce((s,g)=>s+g.served_g,0),production=served*(1+buffer/100),dailyScale=production/a.finalWeight,scale=dailyScale*days;
 const foodMap=new Map(state.foods.map(f=>[f.code,f])),byCode=new Map();
 for(const l of a.lines){const row=byCode.get(l.code)||{code:l.code,name:l.name,baseEdible:0};row.baseEdible+=l.edible;byCode.set(l.code,row);}
 const procurement=[...byCode.values()].map(l=>{const ep=foodMap.get(l.code).edible_portion,override=options.ep&&Object.hasOwn(options.ep,l.code)?options.ep[l.code]:null;let factor=finite(ep)&&ep>0&&ep<=1?ep:null,source=factor===null?'Unavailable':'Active food database';if(override){factor=number(override.factor,.0001,1,l.name+' edible factor');if(!override.source?.trim())throw Error(l.name+': edible factor override requires source');source=override.source;}
 const dailyEdible=l.baseEdible*dailyScale,programmeEdible=l.baseEdible*scale;return {...l,ep:factor,source,dailyEdible,programmeEdible,dailyPurchase:factor===null?null:dailyEdible/factor,programmePurchase:factor===null?null:programmeEdible/factor};});
 const nutrients=a.rows.map(r=>({key:r.key,label:r.label,unit:r.unit,status:r.cooked.status==='complete'&&r.contributions.some(c=>c.source_quality==='bracketed'||!c.source_quality)?'complete amount / source review required':r.cooked.status,coverage:r.cooked.coverage,sourceQuality:r.contributions.some(c=>c.source_quality==='bracketed'||!c.source_quality)?'review required':'source recorded',per100:r.per100Cooked,dailyServed:r.per100Cooked===null?null:r.per100Cooked*served/100,programmeServed:r.per100Cooked===null?null:r.per100Cooked*served*days/100,dailyProduction:r.per100Cooked===null?null:r.per100Cooked*production/100}));
 return {count:pop.count,days,buffer,served,production,programmeProduction:production*days,scale,dailyScale,groupResults,procurement,nutrients,warnings:[...a.warnings,'Portions assume homogeneous recipe and proportional scaling. Buffer is production only, not consumed nutrients.','Target comparison is planning support, not assessment of individual deficiency or a safe upper limit. Vitamin A REq, folate DFE, niacin NE and fruit/vegetable targets are not automatically compared.']};
}
export function planBasket(guideline,{count,days,coverage,buffer,rows,source}){number(count,1,2000000000,'Population',true);number(days,1,366,'Days',true);number(coverage,0,100,'Basket coverage');number(buffer,0,100,'Buffer');if(!source?.trim())throw Error('Provide basket reference / approval rationale.');if(!Array.isArray(rows)||rows.length!==guideline.ddp_2015_2430_kcal.length)throw Error('Invalid food basket');return guideline.ddp_2015_2430_kcal.map(([group,reference],i)=>{const grams=number(rows[i],0,10000,group+' grams');const allocated=grams*coverage/100*count;return {group,reference,grams,allocated,daily:allocated*(1+buffer/100)/1000,total:allocated*(1+buffer/100)*days/1000};});}
