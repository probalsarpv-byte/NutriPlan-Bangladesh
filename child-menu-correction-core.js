import {childProgrammeOperations} from './child-programme-adapter.js';
import {CHILD_REQUIREMENT_MANIFEST} from './child-requirements-core.js';

// Engineering limits, not clinical or nutrient safety limits.
const MAX_ALTERNATIVES=12;
const UNITS=Object.freeze({energy_kcal:'kcal',protein_g:'g',fibre_g:'g',iron_mg:'mg',zinc_mg:'mg',calcium_mg:'mg'});
const correctionSnapshots=new WeakSet();
const immutable=value=>{
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    for(const item of Object.values(value))immutable(item);
    Object.freeze(value);
  }
  return value;
};
export const isChildMenuCorrectionPreview=value=>correctionSnapshots.has(value);
const REFS=new Map(CHILD_REQUIREMENT_MANIFEST.map(row=>[row.id,row]));
const dateValue=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const id=x=>typeof x==='string'&&/^[0-9a-zA-Z_-]{1,90}$/.test(x);
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const mass=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fingerprint=x=>[x.date,x.slot,x.recipeId].join('|');
const err=(code)=>{throw Object.assign(new Error(code),{code});};
const dateScope=(ref,scope)=>scope==='complementary_food'?ref?.basis==='daily_complementary_food':ref?.basis==='daily_total_diet';
const notes=Object.freeze([
  'Reviewed preventive programme planning only. Planned provision is not observed intake, diagnosis or treatment.',
  'Not scored nutrients are unknown or out of scope, not adequate by default.',
  'Each alternative replaces one previously reviewed dish at equal planned cooked serving grams for one cohort. No substitution is applied here.',
  'Programme energy bounds are reviewer-supplied operational constraints, not estimated requirements, ULs or catch-up targets.'
]);
const assertReviewed=overview=>{
  try{childProgrammeOperations(overview);}catch{err('programme-not-currently-reviewed');}
};
const publishedReference=(portion,scope,key)=>{
  const r=scope==='complementary_food'?portion.complementaryEnergyReference:portion.wholeDietReferences?.[key];
  const ref=REFS.get(r?.id);
  if(!ref||!dateScope(ref,scope)||ref.key!==key||!Array.isArray(ref.range)||!positive(ref.range[0])||ref.range[0]!==ref.range[1])return null;
  return ref;
};
function cohortMenu(overview,cohortId,date,scope,keys){
  if(!overview.feedingDays.includes(date))err('day-not-in-reviewed-menu');
  const day=overview.details.filter(d=>d.date===date);
  const parts=day.flatMap(d=>d.rows.filter(p=>p.groupId===cohortId).map(p=>({d,p})));
  if(!parts.length)err('cohort-not-in-reviewed-menu');
  // A menu planned for this cohort only at some of the selected time slots is not a full daily plan.
  if(new Set(day.map(d=>d.slot)).size!==new Set(parts.map(({d})=>d.slot)).size)err('incomplete-cohort-day');
  const count=parts[0].p.count;
  if(!parts.every(({p})=>p.count===count&&p.plannedOnly===true))err('inconsistent-cohort');
  const references={},amounts={};
  for(const key of [...new Set(['energy_kcal',...keys])]){
    const applicable=parts.map(({p})=>publishedReference(p,scope,key));
    if(keys.includes(key)){
      if(!applicable[0]||!applicable.every(r=>r?.id===applicable[0].id))err('unsupported-or-mixed-reference');
      references[key]=applicable[0];
    }
    const totals=parts.map(({d,p})=>{
      const r=d.density.find(r=>r.key===key);
      if(!r||r.unit!==UNITS[key]||r.status!=='complete'||r.estimated||!r.provenance?.length)return null;
      const v=r.portions.find(a=>a.groupId===p.groupId)?.amount;
      return mass(v)?v:null;
    });
    if(totals.some(v=>v===null))err('unknown-cooked-nutrient-composition');
    amounts[key]=totals.reduce((a,b)=>a+b,0);
    if(!mass(amounts[key]))err('invalid-composition-total');
  }
  return {parts,amounts,references,count};
}
function singleChange(base,option,cohortId,date){
  if(base.programmeId!==option.programmeId||base.name!==option.name||
     !same(base.feedingDays,option.feedingDays)||!same(base.days,option.days))err('programme-scope-changed');
  const old=new Map(base.details.map(d=>[fingerprint(d),d]));
  const next=new Map(option.details.map(d=>[fingerprint(d),d]));
  const removed=[],added=[];
  for(const [k,v] of old)if(!next.has(k))removed.push(v);else if(!same(v,next.get(k)))err('another-dish-or-serving-changed');
  for(const [k,v] of next)if(!old.has(k))added.push(v);
  if(removed.length!==1||added.length!==1)err('not-exactly-one-dish-substitution');
  const [from]=removed,[to]=added;
  if(from.date!==date||to.date!==date||from.slot!==to.slot||from.buffer!==to.buffer||
     from.rows.length!==1||to.rows.length!==1)err('substitution-scope-changed');
  const a=from.rows[0],b=to.rows[0];
  if(a.groupId!==cohortId||b.groupId!==cohortId||a.group!==b.group||a.count!==b.count||a.grams!==b.grams||
     !same(a.complementaryEnergyReference,b.complementaryEnergyReference)||!same(a.wholeDietReferences,b.wholeDietReferences))err('cohort-or-serving-changed');
  return {slot:from.slot,fromRecipeId:from.recipeId,toRecipeId:to.recipeId,fromRecipe:from.recipe,toRecipe:to.recipe,gramsPerChild:a.grams};
}
const resultsFor=(menu,keys)=>keys.map(key=>{
  const reference=menu.references[key],target=reference.range[0],amount=menu.amounts[key];
  return {key,amount,target,shortfall:Math.max(0,target-amount),referenceId:reference.id,unit:reference.unit,source:reference};
});

function validateReceipt(authorize,subject){
  let r;
  try{r=authorize(Object.freeze(subject));}catch{err('reviewer-authorization-unavailable');}
  if(!r||r instanceof Promise||r.permitted!==true||r.screeningCurrent!==true||r.preventiveEligible!==true||
     r.referralClear!==true||r.fullDayScopeConfirmed!==true||r.allFoodsAndPortionsReviewed!==true||
     r.notScoredLimitationsAcknowledged!==true||!id(r.reviewRef)||!mass(r.minimumPlannedEnergyKcal)||
     !positive(r.maximumPlannedEnergyKcal)||r.maximumPlannedEnergyKcal<r.minimumPlannedEnergyKcal)err('independent-review-not-authorized');
  return {ref:r.reviewRef,min:r.minimumPlannedEnergyKcal,max:r.maximumPlannedEnergyKcal};
}
/**
 * Inject the trusted programme reviewer/authorization boundary once. There is deliberately no default
 * authorizer. A caller-side checkbox, self-asserted reviewer ID, or direct UI invocation is not a
 * trusted boundary. Without an approved integration, do not expose this factory as a user feature.
 * Permit only a currently reviewed full-day scope and exact in-memory programme snapshots.
 */
export function createChildMenuCorrection({authorize}={}){
  if(typeof authorize!=='function')err('trusted-reviewer-required');
  return function compareChildMenu({baseline,alternatives,cohortId,date,scope,targetKeys}={}){
    if(!dateValue(date)||!id(cohortId)||!['complementary_food','whole_diet'].includes(scope)||
      !Array.isArray(targetKeys)||!targetKeys.length||targetKeys.length>Object.keys(UNITS).length||
      new Set(targetKeys).size!==targetKeys.length||targetKeys.some(k=>!Object.hasOwn(UNITS,k))||
      (scope==='complementary_food'&&(targetKeys.length!==1||targetKeys[0]!=='energy_kcal'))||
      (scope==='whole_diet'&&targetKeys.includes('energy_kcal')))err('unsupported-correction-scope');
    if(!Array.isArray(alternatives)||!alternatives.length||alternatives.length>MAX_ALTERNATIVES||
      new Set(alternatives.map(a=>a?.id)).size!==alternatives.length||!alternatives.every(a=>id(a?.id)))err('invalid-candidate-list');
    assertReviewed(baseline);
    const keys=[...targetKeys].sort(cmp);
    const subject={date,cohortId,scope,targetKeys:Object.freeze(keys),baseline};
    const baseAuth=validateReceipt(authorize,{...subject,kind:'baseline'});
    assertReviewed(baseline); // fail closed even if an injected callback edited the reviewed object
    const menu=cohortMenu(baseline,cohortId,date,scope,keys);
    const baseResults=resultsFor(menu,keys);
    const baselineEnergyKcal=menu.amounts.energy_kcal;
    const proposals=[],rejected=[],seenPlans=new Set();
    for(const {id,reviewed} of [...alternatives].sort((a,b)=>cmp(a.id,b.id))){
      try{
        assertReviewed(reviewed);
        const planSignature=JSON.stringify(reviewed);
        if(seenPlans.has(planSignature))err('duplicate-reviewed-alternative');
        seenPlans.add(planSignature);
        const change=singleChange(baseline,reviewed,cohortId,date);
        const auth=validateReceipt(authorize,{...subject,kind:'candidate',candidateId:id,candidate:reviewed,change:Object.freeze(change)});
        assertReviewed(baseline);
        assertReviewed(reviewed);
        if(auth.ref!==baseAuth.ref||auth.min!==baseAuth.min||auth.max!==baseAuth.max)err('constraint-review-changed');
        const variant=cohortMenu(reviewed,cohortId,date,scope,keys);
        if(variant.amounts.energy_kcal<auth.min||variant.amounts.energy_kcal>auth.max)err('outside-reviewed-energy-bounds');
        const rows=resultsFor(variant,keys).map((r,i)=>{
          const old=baseResults[i];
          if(old.referenceId!==r.referenceId)err('target-reference-changed');
          const gapReduction=old.shortfall-r.shortfall;
          if(gapReduction< -1e-9)err('another-selected-gap-worsened');
          return {...r,before:old.amount,previousShortfall:old.shortfall,gapReduction};
        });
        const score=rows.reduce((a,r)=>a+Math.max(0,r.gapReduction)/r.target,0)/keys.length;
        if(!(score>1e-9))err('no-selected-gap-improvement');
        proposals.push({id,change,energyKcal:variant.amounts.energy_kcal,rows,score});
      }catch(e){
        // Programming/runtime faults are not permission to rank or skip quietly.
        if(!e?.code)throw e;
        rejected.push({id,reason:e.code});
      }
    }
    // Reject the entire call if a callback mutated the accepted baseline, even on a rejected candidate.
    assertReviewed(baseline);
    proposals.sort((a,b)=>b.score-a.score||cmp(a.id,b.id));
    const result={kind:'child-menu-correction-preview',scope,date,cohortId,plannedOnly:true,reviewRef:baseAuth.ref,
      count:menu.count,baselineEnergyKcal,baseline:baseResults,proposals,rejected,
      unscored:CHILD_REQUIREMENT_MANIFEST.map(r=>r.key).filter((k,i,a)=>a.indexOf(k)===i&&!keys.includes(k)),notes:[...notes]};
    correctionSnapshots.add(immutable(result));
    return result;
  };
}
