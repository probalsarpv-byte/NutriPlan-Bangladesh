import {calculateIycf,IYCF_RULES,IYCF_QUESTIONS} from './child-iycf-core.js';
const indicators=Object.keys(IYCF_RULES);
const allowed=new Map(IYCF_QUESTIONS.map(q=>[q.key,q.kind==='count'?[0,1,2,3,4,5,6,7,9]:[1,2,9]]));
const id=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&x>='1900-01-01'&&x<='2199-12-31'&&new Date(x+'T00:00:00Z').toJSON()?.slice(0,10)===x;
const plain=x=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const percent=(n,d)=>d?100*n/d:null;
function recallStatus(recall){
 if(recall==null)return 'missing';
 if(!plain(recall)||Object.keys(recall).some(k=>k!=='kind'&&k!=='responses')||recall.kind!=='observed_previous_day_night'||!plain(recall.responses))return 'invalid';
 const values=Object.entries(recall.responses);
 if(!values.every(([k,v])=>allowed.has(k)&&(v===null||allowed.get(k).includes(v))))return 'invalid';
 return values.some(([,v])=>v!==null)?'actual':'missing';
}
function choose(previous,next) {
 if(!previous||previous.row.assessmentDate<next.row.assessmentDate)return {...next,tied:false};
 if(previous.row.assessmentDate===next.row.assessmentDate)return {...previous,tied:true};
 return previous;
}
/**
 * Local descriptive results only. Each indicator selects the latest age-eligible encounter
 * per child in this window. Known-case view instead selects latest age-eligible actual valid
 * recall; only known criterion responses enter its denominator, and MMFF requires known non-BF.
 * A same-day tie at either selection level is excluded, not settled using the result or an ID.
 * Box-3-style results include the latest age-eligible encounter with a missing recall, but
 * do not denote an official estimate, survey, catchment rate, or representative prevalence.
 * Pass a trusted age adapter returning {ageDays, status} from child-age-core, or ageDays and
 * reliable:true. Normalized documented-days only are accepted when documentedAgeSource is
 * explicitly documented (never estimated here). No records, IDs, or adjusted data are emitted.
 */
export function summarizeIycfCohort({assessments,from,asOf,childIds=null,getAge}={}) {
 if(!date(from)||!date(asOf)||from>asOf)throw new RangeError('Invalid IYCF reporting window');
 if(!Array.isArray(assessments)||typeof getAge!=='function'||(childIds!==null&&(!Array.isArray(childIds)||!childIds.every(id))))throw new TypeError('Invalid IYCF assessments, age adapter or cohort');
 const scope=childIds===null?null:new Set(childIds),byChild=new Map(),ids=new Set();
 let encounters=0,invalidRecords=0,excludedDemoOrDeleted=0,invalidRecallEncounters=0;
 for(const row of assessments){
   if(scope&&!scope.has(row?.childId))continue;
   if(row?.deleted===true||row?.synthetic===true){excludedDemoOrDeleted++;continue;}
   if(!id(row?.id)||!id(row?.childId)||!date(row?.assessmentDate)){invalidRecords++;continue;}
   if(row.assessmentDate<from||row.assessmentDate>asOf)continue;
   if(ids.has(row.id))throw new TypeError('Duplicate encounter ID; resolve revisions before aggregation');
   ids.add(row.id);encounters++;
   const age=getAge(row);
   const reliable=age?.status==='exact'||age?.reliable===true||(age?.status==='documented-days-only'&&row.documentedAgeSource==='documented');
   const ageDays=reliable&&Number.isSafeInteger(age.ageDays)&&age.ageDays>=0?age.ageDays:null;
   const kind=recallStatus(row.recall);
   if(kind==='invalid')invalidRecallEncounters++;
   const result=kind==='actual'&&ageDays!==null?calculateIycf({ageDays,recall:row.recall}):null;
   const list=byChild.get(row.childId)??[];list.push({row,ageDays,kind,result});byChild.set(row.childId,list);
 }
 const n={};
 for(const key of indicators){
   const rule=IYCF_RULES[key];
   let childrenAgeEligible=0,excludedUnknownAge=0,outsideAgeBand=0;
   const local={denominator:0,criterionPresent:0,criterionAbsent:0,missingActualRecall:0,insufficientRecall:0,unknownBreastfeedingEligibility:0,notApplicableBreastfed:0,ambiguousLatestRecall:0};
   const officialStyle={denominator:0,numerator:0,missingOrInvalidRecall:0,unknownBreastfeedingRecoded:0,ambiguousLatestEncounter:0,notApplicableBreastfed:0,missingCriterionResponse:0};
   for(const list of byChild.values()){
     let latestEligible,latestActual;
     for(const record of list){
       if(record.ageDays===null||record.ageDays<rule.minAgeDays||record.ageDays>=rule.maxAgeDaysExclusive)continue;
       latestEligible=choose(latestEligible,record);
       if(record.kind==='actual')latestActual=choose(latestActual,record);
     }
     if(!latestEligible) {
       if(list.some(r=>r.ageDays===null))excludedUnknownAge++;else outsideAgeBand++;
       continue;
     }
     childrenAgeEligible++;
     if(!latestActual)local.missingActualRecall++;
     else if(latestActual.tied)local.ambiguousLatestRecall++;
     else if(key==='MMFF'&&latestActual.result.breastfeedingObserved===null)local.unknownBreastfeedingEligibility++;
     else if(key==='MMFF'&&latestActual.result.breastfeedingObserved===true)local.notApplicableBreastfed++;
     else {
       const score=latestActual.result.ratings[key].observed;
       if(score===null)local.insufficientRecall++;
       else {
         local.denominator++;
         if(score)local.criterionPresent++;else local.criterionAbsent++;
       }
     }
     if(latestEligible.tied)officialStyle.ambiguousLatestEncounter++;
     else if(key==='MMFF'&&latestEligible.result?.breastfeedingObserved===true)officialStyle.notApplicableBreastfed++;
     else {
       officialStyle.denominator++;
       const bf=latestEligible.result?.breastfeedingObserved??null;
       if(bf===null&&key==='MMFF')officialStyle.unknownBreastfeedingRecoded++;
       if(!latestEligible.result)officialStyle.missingOrInvalidRecall++;
       else {
         const rating=latestEligible.result.ratings[key];
         if(rating.surveyNumerator)officialStyle.numerator++;
         if(rating.observed===null)officialStyle.missingCriterionResponse++;
       }
     }
   }
   n[key]={source:rule.id,childrenAgeEligible,excludedUnknownAge,outsideAgeBand,
     local:{...local,percent:percent(local.criterionPresent,local.denominator)},
     officialStyle:{...officialStyle,percent:percent(officialStyle.numerator,officialStyle.denominator)}};
 }
 return {kind:'local-iycf-descriptive',from,asOf,uniqueChildrenAssessed:byChild.size,encounters,
   selectedChildren:scope?.size??null,invalidRecords,invalidRecallEncounters,excludedDemoOrDeleted,
   representativeEstimate:false,indicators:n};
}
