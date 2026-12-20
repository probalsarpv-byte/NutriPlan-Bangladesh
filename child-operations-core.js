import {childProgrammeOperations} from './child-programme-adapter.js';
const fields=['producedG','servedG','consumedG'];
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const mass=x=>x===null||(typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e15);
const check=(ok,message)=>{if(!ok)throw Error(message);};
const keyOf=({date,slot,recipeId})=>JSON.stringify([date,slot,recipeId]);
const own=(o,k)=>Object.hasOwn(o,k);
function planRows(reviewed){
  // Invokes the canonical adapter's reviewed-object identity and mutation guards.
  childProgrammeOperations(reviewed);
  const rows=new Map();
  for(const day of reviewed.dishes){
    const {date,slot,recipeId,recipe}=day, key=keyOf(day);
    const current=rows.get(key)??{date,slot,recipeId,recipe,plannedServedG:0,buffer:day.buffer};
    check(current.buffer===day.buffer&&mass(day.served_g),'Invalid approved operational snapshot');
    current.plannedServedG=(current.plannedServedG===null||day.served_g===null)?null:current.plannedServedG+day.served_g;
    rows.set(key,current);
  }
  return [...rows.values()].map(r=>({...r,plannedProducedG:r.plannedServedG===null?null:r.plannedServedG*(1+r.buffer/100)}));
}
const signature=(reviewed,rows)=>JSON.stringify([reviewed.programmeId, reviewed.feedingDays, rows, reviewed.purchase.map(({date,slot,recipeId,code,edible_g,purchase_g,ep,source})=>[date,slot,recipeId,code,edible_g,purchase_g,ep,source])]);
export function newChildOperationsBook(reviewed){
  const planned=planRows(reviewed);
  return {schema:1,kind:'child-operations',programmeId:reviewed.programmeId,planSignature:signature(reviewed,planned),revision:0,records:[]};
}
function validateRecord(amounts){
  check(amounts&&Object.keys(amounts).length===fields.length&&fields.every(k=>own(amounts,k)&&mass(amounts[k])),
    'Enter only measured numeric grams or null separately for produced, served and consumed');
  const {producedG,servedG,consumedG}=amounts;
  const pairs=[[producedG,servedG],[servedG,consumedG],[producedG,consumedG]];
  check(pairs.every(([a,b])=>a===null||b===null||a>=b),'Measured mass is inconsistent: produced ≥ served ≥ consumed');
  return {producedG,servedG,consumedG};
}
function currentBook(book,reviewed){
  const planned=planRows(reviewed),lookup=new Map(planned.map(r=>[keyOf(r),r]));
  check(book&&Object.keys(book).length===6&&book.schema===1&&book.kind==='child-operations'&&book.programmeId===reviewed.programmeId&&book.planSignature===signature(reviewed,planned),
    'Approved operational snapshot changed; retain existing book and review a new plan separately');
  check(Array.isArray(book.records)&&book.records.length<=20000&&book.revision===book.records.length,'Invalid operations book revision');
  const latest=new Map();
  for(const [i,r] of book.records.entries()){
    check(r&&Object.keys(r).length===4&&lookup.has(r.key)&&r.revision===i+1&&date(r.recordedDate)&&r.recordedDate>=lookup.get(r.key).date,
      'Invalid operations revision or unplanned dish');
    validateRecord(r.measured); latest.set(r.key,r);
  }
  return {planned,lookup,latest};
}
export function recordChildDishActuals(book,reviewed,{date:assessmentDate,slot,recipeId,expectedRevision,recordedDate,measured}={}){
  const {lookup}=currentBook(book,reviewed),key=keyOf({date:assessmentDate,slot,recipeId});
  check(expectedRevision===book.revision,'Operations changed; reload and review before recording');
  check(lookup.has(key),'Cannot record a dish outside the approved plan');
  check(date(recordedDate)&&recordedDate>=assessmentDate,'Record date cannot precede service date');
  const values=validateRecord(measured);
  check(book.records.length<20000,'Operations revision limit reached');
  return {...book,revision:book.revision+1,records:[...book.records,{key,revision:book.revision+1,recordedDate,measured:values}]};
}
function summarize(rows,measure){
  const found=rows.map(measure).filter(x=>x!==null);
  return {total:rows.length&&found.length===rows.length?found.reduce((s,x)=>s+x,0):null,
    knownSubtotal:found.length?found.reduce((s,x)=>s+x,0):null,measuredRows:found.length,unknownRows:rows.length-found.length};
}
export function reportChildOperations(book,reviewed,{from=null,to=null}={}){
  const {planned,latest}=currentBook(book,reviewed);
  check((from===null||date(from))&&(to===null||date(to))&&(!from||!to||from<=to),'Invalid report date range');
  const rows=planned.filter(r=>(!from||r.date>=from)&&(!to||r.date<=to)).map(r=>{
    const actual=latest.get(keyOf(r)),measured=actual?validateRecord(actual.measured):{producedG:null,servedG:null,consumedG:null};
    return {...r,measured,recordedDate:actual?.recordedDate??null,
      massReconciled:fields.every(k=>measured[k]!==null),
      servedMinusConsumedG:measured.servedG===null||measured.consumedG===null?null:Math.max(0,measured.servedG-measured.consumedG)};
  });
  const meals=new Map();
  for(const row of rows){
    const k=JSON.stringify([row.date,row.slot]),x=meals.get(k)??[];x.push(row);meals.set(k,x);
  }
  return {kind:'child-operations-aggregate',programmeId:reviewed.programmeId,rows,
    counts:{plannedDishPlacements:rows.length,scheduledMeals:meals.size,
      dishPlacementsWithAnyMeasurement:rows.filter(r=>fields.some(k=>r.measured[k]!==null)).length,
      mealsWithSomeFoodServed:[...meals.values()].filter(ds=>ds.some(r=>r.measured.servedG>0)).length,
      mealsWithAllServingsRecorded:[...meals.values()].filter(ds=>ds.every(r=>r.measured.servedG!==null)).length},
    grams:{plannedProduced:summarize(rows,r=>r.plannedProducedG),plannedServed:summarize(rows,r=>r.plannedServedG),
      produced:summarize(rows,r=>r.measured.producedG),served:summarize(rows,r=>r.measured.servedG),consumed:summarize(rows,r=>r.measured.consumedG)},
    limitations:['Aggregate dish weights per meal; no child identifiers or inferred unique child reach.',
      'Consumed grams are independently recorded, never inferred from serving or nutrient targets.',
      'Counts and weights describe programme process, not nutrition outcomes or causal impact.',
      'Carry-over across dishes or days is not represented; no transactions posted to stock.']};
}
