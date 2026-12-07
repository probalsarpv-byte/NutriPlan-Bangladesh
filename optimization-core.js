import {averageAcceptanceRequired} from './energy-core.js';
import {comparisonIssue} from './compatibility-core.js';
import {calculate,FIELDS} from './guideline-core.js';
import {analyzeRecipe} from './recipe-core.js';
import {planProcurement} from './procurement-core.js';
// All groups share ONE vector of ingredient weights and ONE cooked batch weight.
// Search is bounded deterministic pairwise mass transfer, not a global LP solver.
export const TARGET_KEYS=['energy_kcal','protein_g','fibre_g','thiamin_mg','riboflavin_mg','vitamin_b12_mcg','vitamin_c_mg','calcium_mg','phosphorus_mg','iron_mg','magnesium_mg','iodine_mcg','zinc_mg'];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function number(x,min,max,label){if(!finite(x)||x<min||x>max)throw Error(label+' must be '+min+'–'+max);return x;}
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const EPS=1e-8;
export function optimizeCommonRecipe(state,guide,config,recipe,profiles,opt){
 const pop=calculate(guide,config.groups,config.coverage,config.overrides||{}),base=analyzeRecipe(state,recipe,profiles);
 if(!(base.finalWeight>0))throw Error('Supply a known final cooked weight in Recipe Studio.');
 if(recipe.yieldMode==='factor'&&!recipe.yieldSource?.trim())throw Error('Yield factor needs a source.');
 const selected=[...new Set(opt.targets||[])];if(!selected.includes('energy_kcal')||selected.some(k=>!TARGET_KEYS.includes(k)))throw Error('Select energy and only supported comparable nutrients.');
 const tol=number(opt.energyTolerance,0,20,'Energy tolerance (%)')/100;
 if(!['lower','upper'].includes(opt.rangePolicy))throw Error('Choose a target range policy.');
 if(!Array.isArray(opt.portionBounds)||opt.portionBounds.length!==pop.details.length)throw Error('Set bounds for each group.');
 const blockers=[];
 const groups=pop.details.map(({group,values},i)=>{const b=opt.portionBounds[i];const min=number(b.min,.001,10000,'Minimum portion'),max=number(b.max,min,10000,'Maximum portion');const target={};if(averageAcceptanceRequired(group,values.energy_kcal))blockers.push(group.label+': accept the older-adult average as a planning target or enter custom energy');for(const k of selected){const range=values[k].range,pct=pop.totals[k].coverage; if(!range||pct<=0||range[1]<=0){blockers.push(`${group.label}: ${FIELDS[k][0]} target unavailable or zero coverage`);continue;}const v=range[opt.rangePolicy==='upper'?1:0]*pct/100;if(k==='energy_kcal'&&range[0]!==range[1]){blockers.push(`${group.label}: energy target must be a single documented value`);continue;}if(!(v>0)){blockers.push(`${group.label}: ${FIELDS[k][0]} target is not positive`);continue;}target[k]=v;}return {group,min,max,target};});
 // A bracketed source may use a different analytical definition. Do not auto-optimize it.
 const rows=new Map(base.rows.map(r=>[r.key,r]));
 for(const k of selected){const r=rows.get(k);if(comparisonIssue(k,r,FIELDS[k][1]))blockers.push(`${FIELDS[k][0]}: incomplete, trace, incompatible or bracketed cooked composition`);}
 if(blockers.length)return {status:'blocked',blockers:[...new Set(blockers)],selected};
 const search=opt.adjust===true;const weights=base.lines.map(x=>x.edible),mass=base.inputWeight;
 let yieldFactor=base.finalWeight/mass;
 if(search){if(weights.length>30)throw Error('Ingredient adjustment supports at most 30 lines; portion-only supports 200.');yieldFactor=number(opt.yieldFactor,.01,20,'Candidate yield factor');if(!opt.yieldSource?.trim())throw Error('Confirm candidate yield factor and source/rationale.');}
 const bounds=weights.map((w,i)=>{if(!search||!opt.ingredientBounds?.[i]?.unlocked)return {min:w,max:w};const b=opt.ingredientBounds[i],min=number(b.min,.001,w,'Ingredient minimum'),max=number(b.max,w,1e9,'Ingredient maximum');return {min,max};});
 const coeff=Object.fromEntries(selected.map(k=>[k,rows.get(k).contributions.map((c,i)=>c.cooked/weights[i])]));
 function evaluate(w,finalWeight){const density=Object.fromEntries(selected.map(k=>[k,w.reduce((s,x,i)=>s+x*coeff[k][i],0)/finalWeight]));const result=groups.map(g=>{const e=density.energy_kcal,t=g.target.energy_kcal;const low=t*(1-tol),high=t*(1+tol);let lo=g.min,hi=g.max; if(e>0){lo=Math.max(lo,low/e);hi=Math.min(hi,high/e);}else lo=Infinity;
 for(const k of selected.filter(k=>k!=='energy_kcal'))lo=Math.max(lo,density[k]>0?g.target[k]/density[k]:Infinity);
 // Never exceed the energy ceiling voluntarily. If bounds conflict, report failure.
 const p=lo<=hi?clamp(t/e,lo,hi):clamp(Math.min(hi,Number.isFinite(lo)?lo:g.max),g.min,g.max);
 const checks=selected.map(k=>{const amount=density[k]*p,target=g.target[k],min=k==='energy_kcal'?low:target,max=k==='energy_kcal'?high:null;const deficit=Math.max(0,(min-amount)/target),excess=max===null?0:Math.max(0,(amount-max)/target);return {key:k,label:FIELDS[k][0],unit:FIELDS[k][1],amount,target,min,max,deficit,excess,met:deficit<=EPS&&excess<=EPS};});return {...g,grams:p,checks};});
 const violations=result.flatMap(g=>g.checks.map(c=>Math.max(c.deficit,c.excess)));const worst=Math.max(...violations),mean=violations.reduce((s,x)=>s+x,0)/violations.length;const distance=w.reduce((s,x,i)=>s+Math.abs(x-weights[i]),0)/mass;return {groups:result,density,worst,mean,distance,score:worst*10+mean+distance*.00001,feasible:worst<=EPS};}
 const baseline=evaluate(weights,base.finalWeight);let w=weights.slice(),best=baseline,iterations=0;
 if(search&& !best.feasible){const free=bounds.map((b,i)=>b.min!==b.max?i:-1).filter(i=>i>=0);searchLoop: for(const fraction of [.10,.05,.025,.0125,.00625]){const step=mass*fraction;for(let pass=0;pass<4&&!best.feasible;pass++){let next=best,nw=w;for(const i of free)for(const j of free){if(iterations>=1000)break searchLoop;if(i===j)continue;const delta=Math.min(step,w[i]-bounds[i].min,bounds[j].max-w[j]);if(delta<=EPS)continue;const v=w.slice();v[i]-=delta;v[j]+=delta;const c=evaluate(v,mass*yieldFactor);iterations++;if(c.score<next.score-1e-10){next=c;nw=v;}}if(nw===w)break;w=nw;best=next;}}}
 // Do not replace a measured baseline with an inferior estimate. No search implies exact original recipe.
 if(search&&baseline.score<best.score-1e-10){w=weights.slice();best=baseline;}
 const changed=w.some((x,i)=>Math.abs(x-weights[i])>EPS);
 const revised=changed?{...recipe,name:recipe.name+' — shared recipe proposal',ingredients:recipe.ingredients.map((i,j)=>({...i,basis:'edible',grams:w[j],measurement:null})),yieldMode:'factor',yieldFactor,yieldSource:opt.yieldSource.trim(),cookedWeight:null,servings:null,portion:null}:structuredClone(recipe);
 // If no ingredient change, use original yield and verify every result with canonical engine.
 if(!changed)best=baseline;
 const options={days:opt.days,buffer:opt.buffer,portions:best.groups.map(g=>({mode:'manual',grams:g.grams})),ep:{}};
 const procurement=planProcurement(state,guide,config,revised,profiles,options);
 // Independently verify candidate against full recipe analysis, including all registry fields.
 for(let i=0;i<best.groups.length;i++)for(const c of best.groups[i].checks){const row=procurement.nutrients.find(r=>r.key===c.key);if(row?.status!=='complete'||Math.abs(row.per100*best.groups[i].grams/100-c.amount)>1e-6*Math.max(1,c.amount))throw Error('Candidate failed canonical recipe verification: '+c.key);}
 return {status:best.feasible?'meets_selected_targets':'no_feasible_candidate_found',selected,baseline,best,changed,iterations,ingredients:base.lines.map((l,i)=>({code:l.code,name:l.name,before:weights[i],after:w[i],...bounds[i]})),recipe:revised,config:structuredClone(config),options,procurement,warnings:['One homogeneous recipe; only cooked serving grams differ by population group.','Selected targets only; not a complete diet, safety upper limits or individual adequacy.','No global optimum or proof of infeasibility; bounded search (up to 1,000 candidates) over existing ingredients only.','Ingredient adjustments assume the explicitly approved candidate yield and unchanged cooking factors; remeasure actual cooked yield before production.','Requirement ranges use the selected lower/upper endpoint, not a population average.']};
}

// Reference screening, not proof of daily guideline compliance. Do not confuse total/free sugar.
export function referenceScreen(state,guide,report){
 if(!report?.procurement)return [];
 const p=report.procurement,foodByCode=new Map(state.foods.map(f=>[f.code,f])),rules=new Map(guide.population_rules.map(x=>[x[0],x[1]+' '+x[2]]));
 const specs=[['Total fat','fat_g',9],['Protein','protein_g',4],['Total carbohydrate','carb_g',4],['SFA','sfa_g',9],['PUFA','pufa_g',9]];
 return report.best.groups.map((g,i)=>{const amt=k=>{const r=p.nutrients.find(x=>x.key===k);return r?.status==='complete'&&r.sourceQuality==='source recorded'&&r.per100!==null?r.per100*g.grams/100:null;};const kcal=amt('energy_kcal');const entries=specs.map(([label,k,factor])=>({label,amount:amt(k)===null||!(kcal>0)?null:100*amt(k)*factor/kcal,unit:'% meal energy',reference:rules.get(label),note:k==='carb_g'?'Available carbohydrate, not necessarily total carbohydrate; reference only':'General population daily dietary pattern; meal observation only'}));
 entries.push({label:'Sodium',amount:amt('sodium_mg')===null?null:amt('sodium_mg')/1000,unit:'g/meal',reference:rules.get('Sodium'),note:'Daily reference, not age-specific meal safety limit'});
 entries.push({label:'Cholesterol',amount:amt('cholesterol_mg'),unit:'mg/meal',reference:rules.get('Cholesterol'),note:'Daily population reference only'});
 entries.push({label:'Free sugars',amount:null,unit:'% energy',reference:rules.get('Free sugars'),note:'Total sugar cannot substitute for free sugar.'},{label:'Trans fat',amount:null,unit:'% energy',reference:rules.get('TFA'),note:'No validated trans fat field mapping.'});
 const categories=new Map();
 for(const x of p.procurement){const name=foodByCode.get(x.code)?.category||'Unclassified';const servedEdible=x.dailyEdible/(1+p.buffer/100);const perPerson=servedEdible*g.grams/p.served;categories.set(name,(categories.get(name)||0)+perPerson);}
 return {label:g.group.label,entries,categories:[...categories].map(([category,grams])=>({category,grams})),fruitVegReference:p.groupResults[i].checks.find(x=>x.key==='fruit_veg_g')?.target??null};});
}
