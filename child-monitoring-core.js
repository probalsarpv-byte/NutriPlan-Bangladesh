function childMonitoringCore(){
  const IND = Object.freeze(['stunting','wasting','underweight']);
  const WHO = 'https://cdn.who.int/media/docs/default-source/malnutrition/technical-note-administrative-data-child-malnutrition.pdf?download=true';
  const BBS = 'https://www.unicef.org/bangladesh/media/13106/file/Bangladesh%202025%20MICS%20Survey%20Findings%20Report.pdf.pdf#page=188';
  const SURVEY = 'https://www.who.int/publications/i/item/9789241515559';
  const classifications = Object.freeze({
    stunting: 'https://www.who.int/data/gho/indicator-metadata-registry/imr-details/72',
    wasting: 'https://www.who.int/data/gho/indicator-metadata-registry/imr-details/302',
    underweight: 'https://www.who.int/data/gho/indicator-metadata-registry/imr-details/27'
  });
  const REASONS = Object.freeze(['missing','implausible','oedema','invalid','referenceUnavailable','ambiguousEncounter','ageUnknown']);
  const MONITORING_SOURCES = Object.freeze({
    method:Object.freeze({id:'who-admin-2025-4.4',publication:'The use of nutrition administrative data to generate population-level child malnutrition estimates',year:2025,edition:'WHO/HEP/NFS/25.1',section:'§4.4 (printed pp. 18–19)',url:WHO,population:'Children 0–59 months',datasetVersion:'WHO/HEP/NFS/25.1',reviewStatus:'original-source-read',definition:'One most recent encounter per child within each local reporting window, not selected for favorable measurements.',limitations:'Latest visit is an operational choice; random selection is generally safer for population estimation. Not a survey estimator.'}),
    survey:Object.freeze({id:'who-unicef-survey-2019',publication:'Recommendations for data collection, analysis and reporting on anthropometric indicators in children under 5 years old',year:2019,edition:'WHO/UNICEF 2019',section:'Data processing, quality assessment, analysis and reporting',url:SURVEY,population:'Children 0–59 months in nationally representative surveys',datasetVersion:'9789241515559',reviewStatus:'original-source-read',limitations:'These local unweighted summaries do not implement the survey methodology.'}),
    indicatorUrls:classifications
  });
  const NATIONAL_CONTEXT = Object.freeze({
    observed: Object.freeze({
      id:'bbs-unicef-mics-2025-final-tc8.1',publication:'Bangladesh MICS 2025 Survey Findings Report',surveyYear:2025,publicationYear:2026,edition:'Final',section:'Table TC.8.1',url:BBS,population:'Bangladesh, children under 5 years',units:'percent (survey estimate)',reviewStatus:'original-table-read',datasetVersion:'MICS7 Final TC.8.1',
      indicators:Object.freeze({stunting:Object.freeze({percent:24,n:22274}),wasting:Object.freeze({percent:12.9,n:22247}),underweight:Object.freeze({percent:23,n:22530})})
    }),
    summit: Object.freeze({
      id:'user-supplied-summit-2027',publication:'National Nutrition Summit 2027 notice (as described by requester)',publicationYear:null,publicationDate:null,url:null,population:'Not independently verified',reviewStatus:'unverified-user-supplied-context',datasetVersion:'user-supplied-v1',targetYear:2030,operator:'<',units:'percent',nationallyAdopted:null,
      indicators:Object.freeze({stunting:Object.freeze({reported:24,target:12}),wasting:Object.freeze({reported:13,target:7}),underweight:Object.freeze({reported:24,target:15})})
    })
  });
  const REPORT_DEFINITIONS = Object.freeze({
    monitoring:Object.freeze({id:'child-programme-monitoring',name:{bn:'কর্মসূচি পর্যবেক্ষণ ও মূল্যায়ন',en:'Programme monitoring and evaluation'},sections:['process','intermediate','outcome','dataQuality'],limits:['unweightedLocalObservations','notCausalEffect','latestVisitPerChild','missingNotZero']}),
    targets:Object.freeze({id:'child-national-target-alignment',name:{bn:'জাতীয় পুষ্টি লক্ষ্যের সঙ্গে তুলনা',en:'National nutrition target alignment'},sections:['publishedNationalSurvey','unverifiedSummitContext','localBaseline','localCurrent','changePercentagePoints','followUpCoverage'],limits:['unverifiedTargetIsNotGovernmentAdoption','notNationalEstimate']})
  });
  const validId=x=>typeof x==='string' && x.length>0 && x.length<=128 && x.trim()===x;
  function validDate(s) {
    if(typeof s!=='string' || !/^\d{4}-\d\d-\d\d$/.test(s) || s<'1900-01-01')return false;
    const d=new Date(s+'T00:00:00Z');
    return Number.isFinite(+d) && d.toISOString().slice(0,10)===s;
  }
  function percentage(n,d){return d>0?100*n/d:null;}
  function requireWindow(from,asOf){
    if(!validDate(from)||!validDate(asOf)||from>asOf)throw new RangeError('Invalid reporting window');
  }
  function normalizedScope(childIds){
    if(childIds==null)return null;
    if(!Array.isArray(childIds)||!childIds.every(validId))throw new TypeError('Invalid cohort selection');
    return new Set(childIds);
  }
  function metric(){
    return {valid:0,affected:0,severe:0,excluded:0,excludedReasons:Object.fromEntries(REASONS.map(k=>[k,0])),observedPercent:null,severePercent:null};
  }
  function exclude(m,reason){m.excluded++;m.excludedReasons[REASONS.includes(reason)?reason:'invalid']++;}
  function applyMetric(ind, m, entry, oedema){
    // Weight-based metrics must not re-enter the denominator via a clinical MUAC/referral flag.
    if(ind!=='stunting'&&oedema===true){exclude(m,'oedema');return null;}
    if(entry?.status!=='valid'){exclude(m,entry?.status??'missing');return null;}
    if(typeof entry.z!=='number'||!Number.isFinite(entry.z)){exclude(m,'invalid');return null;}
    m.valid++;
    const isAffected=entry.z<-2;
    if(isAffected)m.affected++;
    if(entry.z<-3)m.severe++;
    return isAffected;
  }
  function summarizeChildOutcomes({
    assessments,from,asOf,childIds=null,scopeId='all-registered',
    referenceVersion,getAge,getIndicators
  }={}){
    requireWindow(from,asOf);
    if(!Array.isArray(assessments)||typeof getAge!=='function'||typeof getIndicators!=='function'||!validId(scopeId)||!validId(referenceVersion))throw new TypeError('Assessment and reference adapters required');
    const scope=normalizedScope(childIds);
    if(scope&&scopeId==='all-registered')throw new TypeError('Give the selected cohort an explicit scope ID');
    const encounterIds=new Set(), latest=new Map();
    let encounters=0,invalidRecords=0;
    for(const a of assessments){
      if(a?.deleted===true||a?.synthetic===true)continue;
      if(scope&&!scope.has(a?.childId))continue;
      if(!validId(a?.id)||!validId(a?.childId)||!validDate(a?.assessmentDate)){
        invalidRecords++;continue;
      }
      if(a.assessmentDate<from||a.assessmentDate>asOf)continue;
      if(encounterIds.has(a.id))throw new TypeError('Duplicate assessment encounter ID; resolve revisions before aggregation');
      encounterIds.add(a.id);
      encounters++;
      const p=latest.get(a.childId);
      if(!p||a.assessmentDate>p.row.assessmentDate)latest.set(a.childId,{row:a,tied:false});
      else if(a.assessmentDate===p.row.assessmentDate)p.tied=true; // never select by result or arbitrary ID
    }
    const indicators=Object.fromEntries(IND.map(id=>[id,metric()]));
    let inAgeBand=0,outsideAgeBand=0,ageUnknown=0,ambiguousEncounter=0,knownAffectedAtLeastOne=0,validForAllThree=0;
    let concurrentStuntingWasting=0,fullyObservedWithAnyDeficit=0;
    const concurrentPatternCounts=Object.fromEntries(
      ['none','stunting','wasting','underweight','stunting+wasting','stunting+underweight','wasting+underweight','stunting+wasting+underweight'].map(k=>[k,0]));
    for(const {row,tied} of latest.values()){
      if(tied){
        ambiguousEncounter++;
        for(const m of Object.values(indicators))exclude(m,'ambiguousEncounter');
        continue;
      }
      const age=getAge(row);
      if(!Number.isInteger(age?.completedMonths)||age.completedMonths<0||age.reliable!==true){
        ageUnknown++;
        for(const m of Object.values(indicators))exclude(m,'ageUnknown');
        continue;
      }
      if(age.completedMonths>=60){outsideAgeBand++;continue;}
      inAgeBand++;
      const result=getIndicators(row,age);
      const compatible=result?.referenceVersion===referenceVersion;
      const flags=IND.map(ind=>applyMetric(ind,indicators[ind],compatible?result.indicators?.[ind]:{status:'referenceUnavailable'},row.oedema===true||row.oedema==='present'));
      if(flags.some(v=>v===true))knownAffectedAtLeastOne++;
      if(flags[0]===true&&flags[1]===true)concurrentStuntingWasting++;
      if(flags.every(v=>v!==null)){
        validForAllThree++;
        const key=IND.filter((_,i)=>flags[i]).join('+')||'none';
        concurrentPatternCounts[key]++;
        if(key!=='none')fullyObservedWithAnyDeficit++;
      }
    }
    for(const m of Object.values(indicators)){
      m.observedPercent=percentage(m.affected,m.valid);
      m.severePercent=percentage(m.severe,m.valid);
    }
    return {kind:'local-unweighted-observed',method:'latest-encounter-per-child-in-window',scopeId,referenceVersion,from,asOf,
      uniqueChildrenAssessed:latest.size,encounters,invalidRecords,inAgeBand,outsideAgeBand,ageUnknown,ambiguousEncounter,
      registeredInSelection:scope?.size??null,indicators,
      concurrent:{knownAffectedAtLeastOne,concurrentStuntingWasting,validForAllThree,fullyObservedWithAnyDeficit,patternsAmongFullyObserved:concurrentPatternCounts},
      representativeEstimate:false,causalEffect:false,sourceIds:[MONITORING_SOURCES.method.id,MONITORING_SOURCES.survey.id]};
  }
  function compareChildOutcomes(baseline,current){
    const available=baseline?.kind==='local-unweighted-observed'&&current?.kind==='local-unweighted-observed'&&baseline.asOf<current.from&&baseline.scopeId===current.scopeId&&baseline.method===current.method&&baseline.referenceVersion===current.referenceVersion;
    return {comparable:!!available,kind:'descriptive-percentage-point-change',causalEffect:false,
      deltas:Object.fromEntries(IND.map(k=>{
        const prev=baseline?.indicators?.[k]?.observedPercent, now=current?.indicators?.[k]?.observedPercent;
        return [k,available&&Number.isFinite(prev)&&Number.isFinite(now)?now-prev:null];
      }))};
  }
  function summarizeChildFollowUp({referrals,from,asOf,childIds=null}={}){
    requireWindow(from,asOf);
    if(!Array.isArray(referrals))throw new TypeError('Referrals must be an array');
    const scope=normalizedScope(childIds);
    const ids=new Set(), children=new Set();
    let generated=0,completed=0,followUpsDue=0,followUpsCompleted=0,followUpDateMissing=0,invalidRecords=0;
    for(const r of referrals){
      if(r?.deleted===true||r?.synthetic===true)continue;
      if(scope&&!scope.has(r?.childId))continue;
      if(!validId(r?.id)||!validId(r?.childId)||!validDate(r?.referralDate)){invalidRecords++;continue;}
      if(r.referralDate>asOf)continue;
      if(ids.has(r.id))throw new TypeError('Duplicate referral ID');
      ids.add(r.id);
      const generatedHere=r.referralDate>=from;
      if(generatedHere){
        generated++;children.add(r.childId);
        if(r.status==='completed'&&validDate(r.completedOn)&&r.completedOn>=r.referralDate&&r.completedOn<=asOf)completed++;
      }
      if(!validDate(r.followUpDate)||r.followUpDate<r.referralDate){if(generatedHere)followUpDateMissing++;continue;}
      if(r.followUpDate<from||r.followUpDate>asOf)continue;
      followUpsDue++;
      if(r.followUpStatus==='completed'&&validDate(r.followedUpOn)&&r.followedUpOn>=r.referralDate&&r.followedUpOn<=asOf)followUpsCompleted++;
    }
    return {kind:'local-process-indicators',from,asOf,generated,completed,childrenReferred:children.size,followUpsDue,followUpsCompleted,followUpDateMissing,invalidRecords,
      completionPercent:percentage(completed,generated),followUpCoveragePercent:percentage(followUpsCompleted,followUpsDue)};
  }
  return Object.freeze({MONITORING_SOURCES,NATIONAL_CONTEXT,REPORT_DEFINITIONS,summarizeChildOutcomes,compareChildOutcomes,summarizeChildFollowUp});
}

export const {MONITORING_SOURCES,NATIONAL_CONTEXT,REPORT_DEFINITIONS,summarizeChildOutcomes,compareChildOutcomes,summarizeChildFollowUp}=childMonitoringCore();
