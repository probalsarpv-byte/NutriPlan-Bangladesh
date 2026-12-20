import {childProgrammeOperations,previewChildProgramme,reviewChildProgramme} from './child-programme-adapter.js';
import {captureOperationsDay,newOperationsBook,validateOperationsBook} from './calendar-operations-core.js';
import {validateChildProgrammeArchive} from './child-persistence-core.js';
import {listOperationsBooks,commitOperationsBook,OPS_KEY} from './calendar-operations-store.js';

const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const check=(ok,m)=>{if(!ok)throw Error(m);};
const clone=structuredClone;
const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const timestamp=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const fields=(o,names)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===names.length&&names.every(x=>Object.hasOwn(o,x));
const text=(s,max)=>typeof s==='string'&&s.length>0&&s.length<=max;
const revision=x=>Number.isSafeInteger(x)&&x>=0;
const id=/^[A-Za-z0-9_-]{1,100}$/;
const modes=['child','mixed'];
const sourceFields=['registryRevision','screeningFrom','screeningTo','foodVersion','referenceVersion'];
export function validateInstitutionalSource(s,{allowDirect=false}={}){
 const screening=revision(s?.registryRevision)&&date(s?.screeningFrom)&&date(s?.screeningTo)&&s.screeningFrom<=s.screeningTo;
 const direct=allowDirect&&s?.registryRevision===null&&s?.screeningFrom===null&&s?.screeningTo===null;
 check(fields(s,sourceFields)&&(screening||direct)&&text(s.foodVersion,250)&&text(s.referenceVersion,250),'Exact screening revision, date range, food version and reference version are required');
 return clone(s);
}
const digestShape=(x,max)=>JSON.stringify(x).length<max;

function sanitiseChildPlan(p){
 // Exact source snapshots are saved for authorised re-review. No child data
 // from registry, cohort member arrays, external contact data or age/DOB tuples.
 check(p?.kind==='child-programme'&&p.schema===1&&id.test(p.id)&&Array.isArray(p.groups)&&Array.isArray(p.dates)&&Array.isArray(p.meals)&&Array.isArray(p.recipes),'Expected canonical child planning inputs');
 const required=['kind','schema','id','name','groups','dates','meals','recipes'];
 check(fields(p,required),'Unexpected child plan fields');
 for(const g of p.groups){
  const allowed=['kind','id','label','count','minAgeMonths','maxAgeMonths','sex','breastfeeding','eligibility','eligibilityRecordRef','ironBioavailabilityPct','zincBioavailability'];
  check(g&&Object.keys(g).every(k=>allowed.includes(k))&&g.eligibilityRecordRef==='selected-reviewed-assessments','No individual child or referral references may be saved');
 }
 // Do not duplicate underlying registry measurements. Raw recipe JSON is the
 // same pre-existing saved recipe snapshot already used in Population Calendar.
 check(digestShape(p,2_000_000),'Reviewed plan too large for local operations storage');
 return clone(p);
}

const drafts=new WeakMap(), authorisations=new WeakMap(), previews=new WeakMap();
function guardedDraft(plan,summary,source,kind,reviewedAt){
 check(modes.includes(kind)&&timestamp(reviewedAt)&&plan.id===summary.programmeId&&text(plan.name,120)&&Array.isArray(summary.feedingDays)&&summary.feedingDays.length>0&&summary.completeCalendar===true,'A complete, explicitly reviewed canonical programme is required');
 const dateSet=new Set(summary.feedingDays);
 check([...dateSet].every(date)&&dateSet.size===summary.feedingDays.length,'Invalid institutional feeding dates');
 const snapshots=summary.feedingDays.map(d=>({...captureOperationsDay(summary,plan,d),source:'institutional'}));
 const receipt={warnings:summary.warnings,unserved:summary.unresolved??[],
  preparations:summary.preparations??[],
  allocations:summary.dishes.map(r=>({date:r.date,slot:r.slot,recipeId:r.recipeId,groupId:r.groupId,count:r.count,grams:r.grams,texture:r.texture??null,buffer:r.buffer})),
  purchaseAttribution:summary.purchase.map(r=>({date:r.date,slot:r.slot,recipeId:r.recipeId,code:r.code,name:r.name,edible_g:r.edible_g,purchase_g:r.purchase_g,ep:r.ep,source:r.source,purchaseState:r.purchaseState}))};
 const baked=clone({kind,programmeId:plan.id,reviewedAt,source:validateInstitutionalSource(source,{allowDirect:kind==='mixed'&&plan.cohorts.every(g=>g.source!=='screened-registry')}),plan,snapshots,receipt});
 check(digestShape(baked,2_500_000),'Reviewed plan too large for local operations storage');
 const ref={programmeId:plan.id,kind,dishCount:snapshots.reduce((n,s)=>n+s.dishes.length,0),dates:snapshots.map(s=>s.date)};
 drafts.set(ref,baked);
 return ref;
}
// Guard exact provenance by re-running the canonical programme against current inputs,
// not just accepting a caller-constructed reviewed envelope.
export function prepareChildInstitutionalReview({foodState,profiles,plan,reviewed,source,reviewedAt=new Date().toISOString()}){
 childProgrammeOperations(reviewed);
 const safe=sanitiseChildPlan(plan);
 const fresh=reviewChildProgramme(foodState,profiles,safe,previewChildProgramme(foodState,profiles,safe),{confirmed:true});
 check(equal(fresh,reviewed),'Reviewed child inputs changed; calculate and review again');
 return guardedDraft(safe,fresh,source,'child',reviewedAt);
}
export function prepareMixedInstitutionalReview({plan,reviewed,readReviewed,readReviewedPlan,source,reviewedAt=new Date().toISOString()}){
 check(typeof readReviewed==='function'&&typeof readReviewedPlan==='function','Mixed programme and exact reviewed input reader are required');
 const summary=readReviewed(reviewed),boundPlan=readReviewedPlan(reviewed);
 check(boundPlan?.id&&(!plan||equal(boundPlan,plan))&&Array.isArray(boundPlan.cohorts)&&Array.isArray(boundPlan.recipes)&&digestShape(boundPlan,2_000_000),'Mismatch or missing exact aggregate mixed-planning inputs');
 check(summary.kind==='mixed-programme-reviewed'&&Array.isArray(summary.missing)&&!summary.missing.length,'Only complete reviewed meal placements may be captured');
 return guardedDraft(clone(boundPlan),{...summary,completeCalendar:true},source,'mixed',reviewedAt);
}

const storageBook=(id,storage)=>listOperationsBooks(storage).find(x=>x.programmeId===id)??null;
const commit=commitOperationsBook;
function session(book,draft,verifyCurrent){
 check(typeof verifyCurrent==='function','Current-input verifier is required');
 const ref={programmeId:book.programmeId,kind:book.institutional.kind,reviewRevision:book.institutional.reviews.length};
 authorisations.set(ref,{id:book.programmeId, expected:clone(book.institutional),draft,verifyCurrent});
 return ref;
}
export async function saveInstitutionalReview(ref,{confirmed=false,storage=globalThis.localStorage,verifyCurrent}={}){
 const draft=drafts.get(ref);
 check(confirmed===true&&draft&&ref.programmeId===draft.programmeId,'Explicit confirmation of this exact review is required');
 check(typeof verifyCurrent==='function','Current-input verifier is required');
 check(await verifyCurrent()===true,'Current review invalidated; calculate and review again');
 const prior=storageBook(draft.programmeId,storage);
 check(!prior||prior.institutional?.kind===draft.kind,'Programme ID already has a different or migrated inventory account; nothing was merged');
 if(prior){
  check(equal(prior.snapshots,draft.snapshots),'Existing calendar snapshots differ. Create a separate reviewed programme; no history was overwritten');
  const last=prior.institutional.reviews.at(-1);
  if(equal(last.source,draft.source)&&equal(last.plan,draft.plan)&&equal(last.receipt,draft.receipt))return {book:prior,attachment:session(prior,draft,verifyCurrent)};
 }
 const record={reviewedAt:draft.reviewedAt,source:draft.source,plan:draft.plan,receipt:draft.receipt};
 const base=prior??newOperationsBook(draft.programmeId,draft.plan.name);
 const next={...base,snapshots:draft.snapshots,institutional:{kind:draft.kind,reviews:[...(prior?.institutional.reviews??[]),record]},serviceHistory:base.serviceHistory??[],dayHistory:base.dayHistory??[]};
 validateOperationsBook(next);
 await commit(next,prior,storage);
 return {book:next,attachment:session(next,draft,verifyCurrent)};
}
// No refresh or write permission based solely on a durable approval. A caller
// must provide a fresh reviewed value rebuilt from currently verified inputs.
export async function reattachInstitutionalReview(ref,{confirmed=false,storage=globalThis.localStorage,verifyCurrent}={}){
 const draft=drafts.get(ref);
 check(confirmed===true&&draft&&ref.programmeId===draft.programmeId,'Confirm a fresh review before reattaching this saved programme');
 check(typeof verifyCurrent==='function'&&await verifyCurrent()===true,'Current review invalidated; calculate and review again');
 const book=storageBook(draft.programmeId,storage),last=book?.institutional?.reviews?.at(-1);
 check(last&&book.institutional.kind===draft.kind&&equal(last.plan,draft.plan)&&equal(last.source,draft.source)&&equal(last.receipt,draft.receipt)&&equal(book.snapshots,draft.snapshots),'Saved plan, reference, screening or inventory account changed; review again');
 return {book,attachment:session(book,draft,verifyCurrent)};
}
export async function assertInstitutionalCanWrite(ref,expectedBook,{storage=globalThis.localStorage}={}){
 const s=authorisations.get(ref);
 check(s&&ref.programmeId===s.id,'Reopen and freshly review this institutional programme before posting');
 const current=storageBook(s.id,storage);
 check(current&&equal(current,expectedBook)&&equal(current.institutional,s.expected),'Operations or review changed; reopen before posting');
 const verifier=await s.verifyCurrent();
 check(verifier===true,'Current review invalidated; recalculate before posting');
 check(equal(storageBook(s.id,storage),expectedBook),'Operations changed while checking review; reopen before posting');
 return true;
}
export function getInstitutionalReviewPlan(programmeId,storage=globalThis.localStorage){
 const book=storageBook(programmeId,storage),review=book?.institutional?.reviews?.at(-1);
 return review?clone({programmeId,kind:book.institutional.kind,reviewRevision:book.institutional.reviews.length,...review}):null;
}

function migratedArchive(archive){
 const a=validateChildProgrammeArchive(archive);
 const book=newOperationsBook(a.programmeId,'Child programme archive · '+a.programmeId.slice(-10));
 book.institutional={kind:'migrated-child',archiveRevision:a.revision,archiveCapturedAt:a.capturedAt,reviews:[]};
 book.snapshots=a.calendar.map(d=>({date:d.date,programmeId:a.programmeId,name:book.name,source:'legacy-child',
  foods:d.foods.map(f=>({code:f.code,name:f.name,edibleKg:f.edibleKg,plannedKg:f.plannedKg,knownKg:f.knownKg,sources:[]})),
  warnings:['Historical snapshot from child programme archive. Cohort allocations and source details were not stored. No renewed review.'],missing:[],
  dishes:d.dishes.map(x=>({slot:x.slot,recipeId:x.recipeId,recipe:x.recipe,plannedServedKg:x.plannedServedG/1000,plannedCookedKg:x.plannedCookedG/1000,groups:[],assumptions:[]}))}));
 book.transactions=clone(a.stock.transactions);
 const latest=new Map();
 book.serviceHistory=a.actuals.map(x=>{
  const g=x.measured,f=v=>v===null?null:v/1000;
  const s={date:x.date,slot:x.slot,recipeId:x.recipeId,cooked:f(g.producedG),served:f(g.servedG),consumed:f(g.consumedG),unservedWaste:null,plateWaste:null,note:'',
   recordedDate:x.recordedDate,legacyRevision:x.revision};
  latest.set(JSON.stringify([s.date,s.slot,s.recipeId]),s);
  return s;
 });
 book.services=[...latest.values()];
 book.migrationStockBatches=clone(a.stockBatches);
 return validateOperationsBook(book);
}
export function previewChildArchiveMigration(archive,{storage=globalThis.localStorage}={}){
 const candidate=migratedArchive(archive),existing=storageBook(candidate.programmeId,storage);
 const same=!!existing&&equal(candidate,existing);
 const preview={source:'child-archive',programmeId:candidate.programmeId,sourceRevision:archive.revision,sourceDates:candidate.snapshots.map(d=>d.date),
  actualRevisions:candidate.serviceHistory.length,stockEntries:candidate.transactions.length,canMigrate:!existing||same,alreadyMigrated:same,
  blockers:existing&&!same?['Programme ID exists; inventory and history must not be merged or replaced.']:[]};
 previews.set(preview,{archive:clone(archive),candidate,report:JSON.stringify(preview)});
 return preview;
}
export async function confirmChildArchiveMigration(preview,{confirmed=false,readOriginal,storage=globalThis.localStorage}={}){
 const source=previews.get(preview);
 check(confirmed===true&&source&&source.report===JSON.stringify(preview)&&typeof readOriginal==='function','Confirm this exact migration preview');
 check(preview.canMigrate,'Migration conflict; existing programme was not changed');
 const original=await readOriginal(preview.programmeId);
 check(equal(original,source.archive),'Legacy archive changed; prepare a new migration preview');
 const existing=storageBook(preview.programmeId,storage);
 if(existing&&equal(existing,source.candidate))return existing;
 check(!existing,'Programme ID was taken; no inventory or history merged');
 await commit(source.candidate,null,storage);
 return clone(source.candidate);
}
export {OPS_KEY};
