const ensure=(value,message)=>{if(!value)throw Error(message);};
const id=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,90}$/.test(value);
const text=(value,max=160)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;

function months(age){
 return age.unit==='months'?[age.min,age.max]:[age.min*12,age.max*12+11];
}

function sexesOverlap(a,b){
 return a==='mixed'||b==='mixed'||a==='unknown'||b==='unknown'||a===b;
}

export function reconcileProgrammeCohorts(cohorts,{programmeId,confirmed=false}={}){
 ensure(id(programmeId),'A valid programme ID is required for cohort reconciliation');
 ensure(Array.isArray(cohorts)&&cohorts.length>0&&cohorts.length<=30,'Use 1–30 population cohorts');
 const ids=cohorts.map(cohort=>cohort?.id);
 ensure(ids.every(id)&&new Set(ids).size===ids.length,'The same known cohort ID is repeated; count that cohort only once');
 ensure(confirmed===true,'Explicitly reconcile cohort membership before planning');

 const records=cohorts.map(cohort=>{
  const age=cohort.age;
  ensure(text(cohort.label)&&Number.isSafeInteger(cohort.count)&&cohort.count>0&&
   age&&['months','years'].includes(age.unit)&&Number.isSafeInteger(age.min)&&Number.isSafeInteger(age.max)&&age.min>=0&&age.max>=age.min,
   'Cohort membership and age scope are incomplete');
  const sourceWorkspace=text(cohort.sourceWorkspace)?cohort.sourceWorkspace:'legacy-unspecified';
  const populationSource=text(cohort.populationSource)?cohort.populationSource:(cohort.source||'legacy-unspecified');
  const sourceRevision=text(cohort.sourceRevision,200)?cohort.sourceRevision.trim():null;
  const originalScope=cohort.membershipScope;
  const membershipScope=typeof originalScope==='string'
   ?{kind:originalScope,key:null}
   :{kind:text(originalScope?.kind)?originalScope.kind:'unknown',
     key:text(originalScope?.key,100)?originalScope.key.trim():null};
  return {
   ...cohort,
   programmeId,
   sourceWorkspace,
   populationSource,
   ageUnit:age.unit,
   ageRange:{min:age.min,max:age.max},
   referenceSex:cohort.sex,
   beneficiaryCount:cohort.count,
   feedingStage:cohort.feedingStage??null,
   sourceRevision,
   sourceRevisionStatus:sourceRevision?'recorded':'not-recorded',
   membershipScope,
   overlapReviewStatus:'operator-reviewed-uncertainty'
  };
 });

 const possibleOverlaps=[];
 for(let i=0;i<records.length;i++){
  for(let j=i+1;j<records.length;j++){
   const a=records[i],b=records[j],[aMin,aMax]=months(a.age),[bMin,bMax]=months(b.age);
   const sourceMatch=a.sourceWorkspace===b.sourceWorkspace&&a.populationSource===b.populationSource&&
    a.sourceRevision!==null&&a.sourceRevision===b.sourceRevision;
   const scopeMatch=a.membershipScope.key!==null&&a.membershipScope.key===b.membershipScope.key;
   if((sourceMatch||scopeMatch)&&aMin<=bMax&&bMin<=aMax&&sexesOverlap(a.sex,b.sex)){
    possibleOverlaps.push({cohortIds:[a.id,b.id],reason:sourceMatch?'same-source-revision-and-overlapping-age':'shared-membership-scope-and-overlapping-age'});
   }
  }
 }

 return {
  cohorts:records,
  status:'operator-reviewed-uncertainty',
  possibleOverlaps,
  uncertainty:'Operator review is not person-level verification. Different cohort IDs do not prove disjoint membership.'
 };
}
