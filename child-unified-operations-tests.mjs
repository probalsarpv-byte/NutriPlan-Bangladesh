import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {newOperationsBook,operationsDay,postTransaction,saveService,setDayClosed,stockBefore,transactionHistory,undoTransaction} from './calendar-operations-core.js';
import {listOperationsBooks,storeOperationsBook,commitOperationsBook,OPS_KEY} from './calendar-operations-store.js';
import {childRecipeReviewSignature,previewChildProgramme,reviewChildProgramme} from './child-programme-adapter.js';
import {addChildProgrammeActuals,captureChildProgrammeArchive,confirmChildStock,prepareChildStock} from './child-persistence-core.js';
import {
 assertInstitutionalCanWrite,confirmChildArchiveMigration,getInstitutionalReviewPlan,prepareChildInstitutionalReview,
 previewChildArchiveMigration,reattachInstitutionalReview,saveInstitutionalReview,validateInstitutionalSource
} from './child-unified-operations-core.js';

const read=n=>JSON.parse(readFileSync(new URL('./data/'+n,import.meta.url),'utf8'));
const foodState=read('fct-2013.json'),profiles=read('retention-factors.json');
const date='2026-12-20',d2='2026-12-21',cap='2026-12-20T12:00:00.000Z';
const recipe={name:'Synthetic rice dish',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'as_is'}],yieldMode:'measured',yieldSource:'Synthetic measured',cookedWeight:200};
const code=recipe.ingredients[0].code;
const group={kind:'child-cohort',id:'a',label:'Synthetic cohort',count:4,minAgeMonths:6,maxAgeMonths:8,sex:'F',breastfeeding:'yes',eligibility:'preventive_eligible',eligibilityRecordRef:'selected-reviewed-assessments'};
const review={date,recipeId:'r',recipeSignature:childRecipeReviewSignature(recipe),cohortId:'a',userConfirmed:true,chokingChecked:true,texture:'mashed',allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true};
const alloc={cohortId:'a',mode:'reviewed-grams',grams:50,review};
const plan={id:'child_synthops',name:'Synthetic child programme',kind:'child-programme',schema:1,groups:[group],recipes:[{id:'r',recipe}],dates:[date,d2],
 meals:[{date,slot:'snack',dishes:[{recipeId:'r',allocations:[alloc],buffer:10}]},{date:d2,slot:'lunch',dishes:[{recipeId:'r',allocations:[alloc],buffer:10}]}]};
const source={registryRevision:3,screeningFrom:'2026-12-01',screeningTo:date,foodVersion:'fct-baseline-1',referenceVersion:'pinned-ref-baseline'};
const approve=(p=plan)=>reviewChildProgramme(foodState,profiles,p,previewChildProgramme(foodState,profiles,p),{confirmed:true});
const ref=(p=plan,s=source)=>prepareChildInstitutionalReview({foodState,profiles,plan:p,reviewed:approve(p),source:s,reviewedAt:cap});
const fresh=()=>true;
function local(){
 const slots=new Map();return {getItem:k=>slots.get(k)??null,setItem:(k,v)=>slots.set(k,v)};
}
const syntax=(id,kind,kg,d=date,note='synthetic receipt')=>({id,kind,date:d,code,name:'Rice',kg,price:null,note});

test('new child review enters canonical Population calendar, procurement, service and inventory with no automatic actuals',async()=>{
 const storage=local();storeOperationsBook(newOperationsBook('adult_a','Adult'),storage);
 const other=listOperationsBooks(storage).find(x=>x.programmeId==='adult_a');
 const current=ref();
 const opts={confirmed:true,verifyCurrent:fresh,storage};
 const {book,attachment}=await saveInstitutionalReview(current,opts);
 assert.equal(book.programmeId,plan.id);
 assert.deepEqual(book.snapshots.map(x=>[x.date,x.dishes[0].slot]),[[date,'snack'],[d2,'lunch']]);
 assert.equal(book.snapshots[0].dishes[0].groups[0].count,4);
 assert.equal(book.snapshots[0].dishes[0].plannedServedKg,.2);
 assert.equal(book.transactions.length,0);
 assert.equal(book.services.length,0);
 assert.equal(book.institutional.reviews[0].source.referenceVersion,'pinned-ref-baseline');
 assert.deepEqual(book.institutional.reviews[0].plan,plan);
 assert.deepEqual(listOperationsBooks(storage).find(x=>x.programmeId==='adult_a'),other);
 const selected=operationsDay(book,date);
 const item=selected.rows[0];
 assert.equal(item.code,code);
 assert.equal(item.openingKg,null);
 const updated=saveService(book,{date,slot:'snack',recipeId:'r',cooked:.2,served:.1,consumed:0,note:'',unservedWaste:null,plateWaste:null});
 await assertInstitutionalCanWrite(attachment,book,{storage});
 await commitOperationsBook(updated,book,storage);
 assert.equal(operationsDay(updated,date).services[0].consumed,0);
 assert.equal(operationsDay(updated,date).services[0].plateWaste,null);
 assert.equal(updated.serviceHistory.length,1);
 assert.equal(updated.transactions.length,0);
 const closed=setDayClosed(updated,date,true),open=setDayClosed(closed,date,false);
 assert.deepEqual(open.dayHistory.map(x=>[x.date,x.closed,x.reviewRevision]),[[date,true,1],[date,false,1]]);
 assert.deepEqual(open.closedDays,[]);
 await assert.rejects(()=>assertInstitutionalCanWrite(attachment,book,{storage}),/changed/);
 assert.equal(getInstitutionalReviewPlan(book.programmeId,storage).plan.id,plan.id);
});

test('wrong account, changed review versions, expired verification and historical snapshot rewrite are blocked',async()=>{
 const storage=local(),current=ref();
 let verified=true;const config={confirmed:true,storage,verifyCurrent:()=>verified};
 await assert.rejects(()=>saveInstitutionalReview({},config),/confirmation/);
 await assert.rejects(()=>saveInstitutionalReview(current,{...config,confirmed:false}),/confirmation/);
 verified=false;await assert.rejects(()=>saveInstitutionalReview(current,config),/invalidated/);
 verified=true;const {book,attachment}=await saveInstitutionalReview(current,config);
 storeOperationsBook(newOperationsBook('child_other','Other'),storage);
 await assert.rejects(()=>assertInstitutionalCanWrite(attachment,newOperationsBook('child_other','Other'),{storage}),/changed/);
 await assert.rejects(()=>reattachInstitutionalReview(ref(plan,{...source,foodVersion:'fct-2'}),config),/changed/);
 const reattached=await reattachInstitutionalReview(ref(),config);
 await assertInstitutionalCanWrite(reattached.attachment,reattached.book,{storage});
 const changed=structuredClone(plan);changed.meals[0].dishes[0].buffer=15;
 await assert.rejects(()=>saveInstitutionalReview(ref(changed),config),/snapshots differ/);
 verified=false;
 await assert.rejects(()=>assertInstitutionalCanWrite(attachment,book,{storage}),/invalidated/);
 assert.equal(JSON.parse(storage.getItem(OPS_KEY)).length,2);
});

function oldArchive(){
 const granted=approve(),original=captureChildProgrammeArchive(granted,{confirmed:true,capturedAt:cap});
 let a=addChildProgrammeActuals(original,{date,slot:'snack',recipeId:'r',expectedRevision:0,recordedDate:date,measured:{producedG:200,servedG:0,consumedG:null}});
 a=addChildProgrammeActuals(a,{date,slot:'snack',recipeId:'r',expectedRevision:1,recordedDate:d2,measured:{producedG:200,servedG:120,consumedG:90}});
 a=confirmChildStock(a,prepareChildStock(a,{date,entries:[{code,opening:.8,purchase:.5,issue:.15}],requestId:'a0000000-0000-4000-8000-000000000000'}),{confirmed:true});
 return a;
}
test('historic migration copies exact IDs and audit, keeps original, no merge or inferred waste/beneficiaries',async()=>{
 const storage=local(),original=oldArchive(),raw=JSON.stringify(original),readOriginal=()=>structuredClone(original);
 const before=previewChildArchiveMigration(original,{storage});
 assert.equal(before.canMigrate,true);
 assert.equal(before.actualRevisions,2);
 assert.equal(before.stockEntries,3);
 assert.equal(storage.getItem(OPS_KEY),null);
 await assert.rejects(()=>confirmChildArchiveMigration(before,{readOriginal,storage}),/Confirm/);
 await assert.rejects(()=>confirmChildArchiveMigration({...before},{readOriginal,storage,confirmed:true}),/Confirm/);
 const book=await confirmChildArchiveMigration(before,{readOriginal,storage,confirmed:true});
 assert.equal(JSON.stringify(original),raw);
 assert.equal(book.programmeId,original.programmeId);
 assert.deepEqual(book.transactions,original.stock.transactions);
 assert.deepEqual(book.migrationStockBatches,original.stockBatches);
 assert.deepEqual(book.snapshots[0].dishes[0].groups,[]);
 assert.equal(book.serviceHistory[0].served,0);
 assert.equal(book.serviceHistory[0].consumed,null);
 assert.equal(operationsDay(book,date).services[0].consumed,.09);
 assert.equal(operationsDay(book,date).services[0].plateWaste,null);
 assert.equal(book.snapshots[0].dishes[0].slot,'snack');
 assert.equal(book.snapshots[0].dishes[0].recipeId,'r');
 assert.equal(previewChildArchiveMigration(original,{storage}).alreadyMigrated,true);
 assert.deepEqual(await confirmChildArchiveMigration(before,{readOriginal,storage,confirmed:true}),book);
 assert.throws(()=>postTransaction(book,syntax('blocked','issue',.1)),/historical/);
 assert.throws(()=>undoTransaction(book),/append-only/);
});

test('stale archive preview and destination ID collision never write source/destination',async()=>{
 const storage=local(),original=oldArchive(),preview=previewChildArchiveMigration(original,{storage});
 await assert.rejects(()=>confirmChildArchiveMigration(preview,{confirmed:true,storage,readOriginal:()=>({...original,revision:99})}),/changed/);
 const existing=newOperationsBook(plan.id,'Separate existing inventory');
 storeOperationsBook(existing,storage);
 const fingerprint=storage.getItem(OPS_KEY);
 await assert.rejects(()=>confirmChildArchiveMigration(preview,{confirmed:true,storage,readOriginal:()=>original}),/ID was taken/);
 assert.equal(previewChildArchiveMigration(original,{storage}).canMigrate,false);
 assert.equal(storage.getItem(OPS_KEY),fingerprint);
});

test('returns, transfers and documented corrections are distinct from purchases; stock remains book scoped',()=>{
 const a=newOperationsBook('ops_a','A');
 let b=postTransaction(a,syntax('open','opening',2));
 b=postTransaction(b,syntax('receipt','transfer-in',1));
 b=postTransaction(b,syntax('issue','issue',.7));
 b=postTransaction(b,syntax('return','return',.2));
 b=postTransaction(b,syntax('send','transfer-out',.6));
 b=postTransaction(b,syntax('adjust','correction-out',.1));
 assert.equal(operationsDay(b,date).rows[0].purchasedKg,null);
 assert.equal(operationsDay(b,date).rows[0]['transfer-in'],1);
 assert.equal(operationsDay(b,date).rows[0].return,.2);
 assert.ok(Math.abs(operationsDay(b,date).rows[0].closingKg-1.8)<1e-9);
 assert.equal(stockBefore(newOperationsBook('ops_b','B'),d2,[code])[code].available,null);
 assert.equal(transactionHistory(b).at(-1).note,'synthetic receipt');
 assert.throws(()=>postTransaction(b,syntax('no-audit','correction-in',1,date,'')),/audit reference/);
 assert.throws(()=>postTransaction(b,syntax('negative','transfer-out',100)),/Negative stock/);
});

test('direct mixed source allows explicitly absent registry context, not partially specified context',()=>{
 const direct={registryRevision:null,screeningFrom:null,screeningTo:null,foodVersion:'fct-source',referenceVersion:'references'};
 assert.deepEqual(validateInstitutionalSource(direct,{allowDirect:true}),direct);
 assert.throws(()=>validateInstitutionalSource(direct),/screening revision/);
 assert.throws(()=>validateInstitutionalSource({...direct,screeningTo:date},{allowDirect:true}),/screening revision/);
});
