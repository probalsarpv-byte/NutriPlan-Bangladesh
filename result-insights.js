// Pure presentation metrics. Never infer intake from targets or compare partial data.
export function programmeMetrics({count,days,slots,totals}) {
  const product = (...values) => {
    if (!values.every(v => Number.isSafeInteger(v) && v > 0)) return null;
    const n = values.reduce((a,b)=>a*b,1);
    return Number.isSafeInteger(n) ? n : null;
  };
  return {
    daily:product(count,slots), total:product(count,slots,days),
    incomplete:totals.filter(x=>x.knownPeople!==count || x.dailyGroup==null).length,
    unallocated:totals.filter(x=>x.allocation==null).length
  };
}

export function recallMetrics({rows,summary,findings,comparison}) {
  const keys = ['energy_kcal','protein_g','fat_g','carb_g'].filter(k=>summary[k]);
  const cards = keys.map(key=>{
    const s=summary[key];
    const known=Number.isFinite(s.subtotal) && s.known>0;
    return {key,unit:s.unit,value:known?s.subtotal:null,
      partial:!known || s.missing>0 || s.known!==rows.length || findings.missing.incompleteRecall};
  });
  // A measured zero can be valid even when the source is not identified.
  const review=[];
  rows.forEach((row,i)=>{
    if(row.grams===0)return;
    if(!row.label)review.push({i,reason:'source'});
    else if(!Number.isFinite(row.grams))review.push({i,reason:'amount'});
    else if(keys.some(k=>!Number.isFinite(row.nutrients[k]?.amount)))review.push({i,reason:'values'});
  });
  return {cards,review,withheld:Object.values(comparison).filter(x=>x.status==='comparison-withheld').length};
}
