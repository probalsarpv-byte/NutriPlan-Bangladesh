// Descriptive comparison with a day's reference, not a meal requirement or safety limit.
export function dailyTargetProgress(amount,target){
 const empty={percent:null,remaining:null,remainingPercent:null,above:null,status:'unavailable'};
 if(!Number.isFinite(amount)||amount<0||!Array.isArray(target)||target.length!==2)return empty;
 const [lo,hi]=target;
 if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo<=0||hi<lo)return empty;
 const percent=[100*(amount/hi),100*(amount/lo)];
 if(percent.some(x=>!Number.isFinite(x)))return empty;
 return {percent,remaining:[Math.max(0,lo-amount),Math.max(0,hi-amount)],
   remainingPercent:[Math.max(0,100-percent[1]),Math.max(0,100-percent[0])],
   above:Math.max(0,amount-hi),status:amount<lo?'below':amount>hi?'above':'met_reference'};
}
