import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyChildRegistry,validateChildRegistry,encodeChildBackup,decodeChildBackup} from './child-storage.js';
const uid=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0');
const child={id:uid(1),sex:'f',dateOfBirth:'2024-02-29'};
const visit={id:uid(2),childId:child.id,assessmentDate:'2024-09-03'};
const follow={id:uid(3),childId:child.id,visitId:visit.id,visitRevision:1,revision:1,plannedOn:'2024-09-03',followUpDate:'2024-09-10'};
const legacy={version:1,revision:0,children:[child],assessments:[visit],assessmentRevisions:[],referrals:[],referralRevisions:[]};
test('legacy backups and linked routine histories; no fabricated referral',()=>{
 const old=decodeChildBackup(JSON.stringify({format:'nutriplan-child-registry-backup',snapshot:legacy}));
 assert.deepEqual(old.routineFollowUps,[]);
 assert.equal(Object.hasOwn(JSON.parse(encodeChildBackup(old,{consent:true})).snapshot,'routineFollowUps'),false);
 const current={...legacy,assessments:[{...visit,revision:2}],assessmentRevisions:[visit],routineFollowUps:[follow,{...follow,visitRevision:2,revision:2,followUpDate:'2024-09-12'}]};
 const restored=decodeChildBackup(encodeChildBackup(current,{consent:true}));
 assert.equal(restored.routineFollowUps.length,2);assert.equal(restored.referrals.length,0);
});
test('malformed dates, IDs, missing exact revisions, duplicates and sensitive text are rejected',()=>{
 for(const f of [{followUpDate:'2024-09-03'},{followUpDate:'2024-02-30'},{plannedOn:'2024-09-02'},{childId:uid(99)},{visitRevision:2},{id:child.id},{revision:2},{name:'not allowed'}])assert.throws(()=>validateChildRegistry({...legacy,routineFollowUps:[{...follow,...f}]}));
 assert.throws(()=>validateChildRegistry({...legacy,routineFollowUps:[follow,follow]}));
});
test('browser: atomic schedule, registry/visit stale guards, reload, reschedule, backup and deletion',{skip:!process.env.PLAYWRIGHT_MODULE||!process.env.CHROMIUM},async()=>{
 const server=createServer(async(req,res)=>{
  try{if(req.url==='/')return res.writeHead(200,{'content-type':'text/html'}).end('<title>Routine synthetic</title>');
   if(!/^\/[a-z][a-z0-9-]*\.js$/.test(req.url))return res.writeHead(404).end();
   return res.writeHead(200,{'content-type':'text/javascript'}).end(await readFile(new URL('.'+req.url,import.meta.url)));
  }catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage(),url='http://127.0.0.1:'+server.address().port;
  await page.goto(url);
  const setup=await page.evaluate(async()=>{
   const {openChildStore}=await import('/child-storage.js');
   const store=await openChildStore({today:()=> '2026-12-22'});
   const c=await store.register({sex:'f',dateOfBirth:'2026-01-01'},0);
   const v=await store.recordAssessment({childId:c.createdId,assessmentDate:'2026-12-20'},c.revision);
   const legacyShape=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('nutriplan-child-registry',1);
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{const db=req.result,read=db.transaction('registry').objectStore('registry').get('current');read.onsuccess=()=>{resolve(!Object.hasOwn(read.result,'routineFollowUps'));db.close();};read.onerror=()=>reject(read.error);};
   });
   const row={childId:c.createdId,visitId:v.createdId,visitRevision:1,followUpDate:'2027-01-02'};
   const f=await store.saveRoutineChildFollowUp(row,v.revision);
   const stale=await store.saveRoutineChildFollowUp(row,v.revision).then(()=>false,()=>true);
   const revised=await store.reviseAssessment(v.createdId,{weightKg:8},f.revision);
   const mismatch=await store.saveRoutineChildFollowUp(row,revised.revision).then(()=>false,()=>true);
   const rescheduled=await store.saveRoutineChildFollowUp({...row,visitRevision:2,followUpDate:'2027-01-04'},revised.revision);
   return {childId:c.createdId,id:f.createdId,stale,mismatch,legacyShape,revision:rescheduled.revision};
  });
  assert.ok(setup.stale&&setup.mismatch&&setup.legacyShape);
  await page.reload();
  const after=await page.evaluate(async params=>{
   const {openChildStore,decodeChildBackup}=await import('/child-storage.js');
   const store=await openChildStore({today:()=> '2026-12-22'});
   const latest=await store.listRoutineChildFollowUps(),raw=decodeChildBackup(await store.exportBackup({consent:true}));
   const copy=await openChildStore({name:'routine-restore',today:()=> '2026-12-22'});
   const preview=await copy.previewImport(await store.exportBackup({consent:true}));
   const restored=await copy.applyImport(preview,{consent:true});
   const deleted=await store.deleteChild(params.childId,params.revision,{confirm:true});
   return {latest,raw,restored,deleted};
  },setup);
  assert.equal(after.latest.length,1);assert.equal(after.latest[0].id,setup.id);
  assert.equal(after.latest[0].followUpDate,'2027-01-04');assert.equal(after.raw.routineFollowUps.length,2);
  assert.equal(after.raw.referrals.length,0);assert.equal(after.restored.routineFollowUps.length,2);
  assert.deepEqual(after.deleted.routineFollowUps,[]);
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
