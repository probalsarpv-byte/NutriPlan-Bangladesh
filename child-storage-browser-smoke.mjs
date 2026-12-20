/**
 * Optional real Chromium IndexedDB smoke on a fresh localhost browser context.
 * Usage: PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs CHROMIUM=/path/to/chromium node child-storage-browser-smoke.mjs
 * Does not visit live deployments, read their IndexedDB, or require a runtime dependency.
 */
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const imp=process.env.PLAYWRIGHT_MODULE;
if(!imp) throw Error('Set PLAYWRIGHT_MODULE to the installed Playwright index.mjs');
const {chromium}=await import(pathToFileURL(imp));
const server=createServer(async(req,res)=>{
 try {
  if(req.url==='/'){res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Isolated child registry integration</title>');return;}
  // The fixture uses unbundled browser modules; keep the full top-level
  // runtime dependency closure available on this isolated localhost origin.
  if(!/^\/[a-z][a-z0-9-]*\.js$/.test(req.url)){res.writeHead(404).end();return;}
  const data=await readFile(new URL('.'+req.url,import.meta.url));
  res.writeHead(200,{'content-type':'text/javascript'}).end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let b;
try {
 b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 const context=await b.newContext(), tab1=await context.newPage(),tab2=await context.newPage();
 const open='http://127.0.0.1:'+server.address().port;
 await Promise.all([tab1.goto(open),tab2.goto(open)]);
 for(const t of [tab1,tab2])await t.evaluate(async()=>{
  const {openChildStore}=await import('/child-storage.js');
  window.book=await openChildStore({name:'synthetic-test',today:()=> '2026-12-20'});
 });
 const re=await tab1.evaluate(async()=>{
  const s=await book.read(), a=await book.register({sex:'m',dateOfBirth:'2024-02-29'},s.revision);
  const r=await book.recordAssessment({childId:a.createdId,assessmentDate:'2024-11-28',weightKg:6.7,heightCm:64.5,position:'length',oedema:'no'},a.revision);
  const v=await book.reviseAssessment(r.createdId,{weightKg:6.6},r.revision);
  const r1=await book.recordReferral({childId:a.createdId,assessmentId:r.createdId,referralDate:'2024-11-28',urgency:'urgent',reasons:['muac-below-115-mm']},v.revision);
  const r2=await book.updateReferral(r1.createdId,{destination:'community-clinic',status:'attended',completionDate:'2024-12-01'},r1.revision);
  return {child:a.createdId,assessment:r.createdId,r2};
 });
 assert.equal(re.r2.assessmentRevisions[0].weightKg,6.7);
 assert.equal(re.r2.assessments[0].weightKg,6.6);
 assert.equal(re.r2.referralRevisions[0].status,'pending');
 assert.equal(re.r2.referrals[0].status,'attended');
 const visibility=await tab2.evaluate(async()=>await book.read());
 assert.equal(visibility.revision,5);
 const race = await Promise.all([tab1,tab2].map(t=>t.evaluate(async()=>{try{await book.register({sex:'f'},5);return 'pass';}catch(e){return e.message;}})));
 assert.equal(race.filter(r=>r==='pass').length,1);
 assert.equal(race.filter(r=>r.includes('changed in another tab')).length,1);
 const restore=await tab1.evaluate(async()=>{
  const {openChildStore}=await import('/child-storage.js');
  const target=await openChildStore({name:'synthetic-import-target',today:()=> '2026-12-20'});
  const out={};
  try{await book.exportBackup();out.exportConsent=false;}catch{out.exportConsent=true;}
  const json=await book.exportBackup({consent:true});
  const p=await target.previewImport(json);
  try{await target.applyImport(p);out.importConsent=false;}catch{out.importConsent=true;}
  await target.register({sex:'f'},0);
  try{await target.applyImport(p,{consent:true});out.stale=false;}catch{out.stale=true;}
  const p2=await target.previewImport(json);
  const restored=await target.applyImport(p2,{consent:true});
  out.restored=restored.children.length===3&&restored.assessments.length===1&&restored.assessmentRevisions.length===1&&restored.referralRevisions.length===1;
  try{await target.previewImport(json);out.duplicate=false;}catch{out.duplicate=true;}
  out.deleted=await target.deleteChild(restored.assessments[0].childId,restored.revision,{confirm:true});
  target.close();return out;
 });
 assert.deepEqual(Object.fromEntries(Object.entries(restore).filter(([k])=>k!=='deleted')),{exportConsent:true,importConsent:true,stale:true,restored:true,duplicate:true});
 for(const k of ['assessments','assessmentRevisions','referrals','referralRevisions'])assert.deepEqual(restore.deleted[k],[]);
 console.log('PASS Chromium: separate IndexedDB, two-tab optimistic conflict, revision history, import/restore/duplicate block, consent and full child deletion.');
} finally {if(b)await b.close();await new Promise(resolve=>server.close(resolve));}
