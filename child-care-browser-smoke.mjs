import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const pw=process.env.PLAYWRIGHT_MODULE, chromiumPath=process.env.CHROMIUM;
const home=new URL('./',import.meta.url);
const html=(p)=>`<!doctype html><html lang="${p==='bn'?'bn':'en'}"><head><meta charset="utf-8"></head><body><main id="root"></main><script type="module">
 import {mountChildCareWorkspace} from './child-care-ui.js';
 import {openChildStore} from './child-storage.js';
 import {loadChildAnthroReferences,assessChildAnthro} from './child-anthro-core.js';
 import {childAge} from './child-age-core.js';
 const tables=await loadChildAnthroReferences();
 window.openChildStore=openChildStore;
 window.mount=mountChildCareWorkspace(document.querySelector('main'),{language:document.documentElement.lang,embeddedInWorkspace:true,demo:location.search.includes('demo=true'),
 getAnthro:r=>{const a=childAge(r);return assessChildAnthro({sex:r.sex,ageDays:a.ageDays,ageMonths:a.completedMonths,weightKg:r.weightKg,lengthHeightCm:r.heightCm,position:r.position,muacMm:r.muacMm,oedema:r.oedema},tables);}});
 </script></body></html>`;
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.setHeader('Content-Type','text/html');res.end(html(url.searchParams.get('lang')));return;}
  if(!/^\/[a-zA-Z0-9_/.\-]+$/.test(url.pathname))throw Error('bad path');
  const path=new URL('.'+url.pathname,home);
  if(!path.href.startsWith(home.href))throw Error('bad path');
  res.setHeader('Content-Type',url.pathname.endsWith('.js')?'text/javascript':'text/plain');
  res.end(await readFile(path));
 }catch{res.statusCode=404;res.end();}
});
test('real browser guided visit, offline-style persisted draft and immutable history', {timeout:90000,skip:!pw||!chromiumPath},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:chromiumPath,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844}});
 const p=await ctx.newPage(),errors=[],requests=[];p.setDefaultTimeout(8000);
 const origin='http://127.0.0.1:'+server.address().port;
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));p.on('dialog',d=>d.accept());
 try{
  console.log('care smoke: open'); await p.goto(origin); await p.getByRole('heading',{name:'Individual child care workspace'}).waitFor();
  await p.getByRole('button',{name:'Add new child',exact:true}).click();
  await p.getByLabel('Optional local name',{exact:true}).fill('Synthetic Example');
  await p.getByLabel('Sex for growth reference',{exact:true}).selectOption('f');
  await p.getByLabel('Date of birth',{exact:true}).fill('2024-12-02');
  await p.getByLabel('I have permission to keep these details').check();
  await p.getByRole('button',{name:'Save profile and start first visit'}).click();
  await p.getByText('Local profile saved. Start this child’s first visit below.').waitFor();
  const childId=await p.evaluate(async()=>{const d=await openChildStore();try{return (await d.read()).children[0].id;}finally{d.close();}});
  await p.getByLabel('Assessment date',{exact:true}).fill('2026-12-02');
  await p.getByRole('button',{name:'Next',exact:true}).click();
  await p.getByLabel('Weight (kg)',{exact:true}).fill('10.5');
  await p.getByLabel('Length/height (cm)',{exact:true}).fill('81');
  await p.getByLabel('Measurement position').selectOption('height');
  await p.getByRole('button',{name:'Save draft on this browser'}).click();
  await p.getByText('Local draft saved. No visit has been finalized.').waitFor();console.log('care smoke: draft');
  const check=await p.evaluate(async(id)=>{
   const d=await openChildStore();try{return {count:(await d.read()).assessments.length,backup:await d.exportBackup({consent:true}),draft:await d.readVisitDraft(id)};}
   finally{d.close();}
  },childId);
  assert.equal(check.count,0);assert.ok(!JSON.stringify(check.backup).includes('Synthetic Example'));assert.ok(!JSON.stringify(check.backup).includes(check.draft.id));
  await p.reload();
  await p.getByText('1 active children',{exact:true}).waitFor();
  assert.equal(await p.getByRole('heading',{name:'Saved visit drafts'}).count(),1);
  await p.getByRole('button',{name:'Resume draft: '+childId.slice(0,12)}).click();
  assert.equal(await p.getByLabel('Weight (kg)',{exact:true}).inputValue(),'10.5');
  await p.getByRole('button',{name:'Next',exact:true}).click();
  await p.getByRole('button',{name:'Next',exact:true}).click();
  await p.getByLabel('Bilateral pitting oedema observed').selectOption('no');
  await p.getByRole('button',{name:'Next',exact:true}).click();
  await p.getByRole('heading',{name:'Screening preview, not yet saved'}).waitFor();
  assert.match(await p.getByRole('row',{name:/WAZ/}).innerText(),/WAZ\s+[-+]?\d/);
  await p.getByRole('button',{name:'Finalize new visit'}).click();
  await p.getByText('Visit finalized with a separate ID. Earlier records are unchanged.').waitFor();console.log('care smoke: finalized');
  await p.getByRole('heading',{name:'Saved analysis vs current calculation'}).waitFor();
  const after=await p.evaluate(async(id)=>{
   const d=await openChildStore();try{
    const s=await d.read();const a=s.assessments[0];const h=await d.readCareAnalyses(id),draft=await d.readVisitDraft(id);
    await d.reviseAssessment(a.id,{weightKg:10.6},s.revision);
    const r=await d.read();return {id:a.id,count:s.assessments.length,h,draft,history:r.assessmentRevisions};
   }finally{d.close();}
  },childId);
  assert.equal(after.id,check.draft.id);assert.equal(after.count,1);assert.equal(after.draft,null);assert.equal(after.history[0].weightKg,10.5);
  assert.equal(after.h[0].mode,'original');assert.equal(after.h[0].visitRevision,1);
  await p.getByRole('button',{name:'Back to dashboard',exact:true}).click();
  await p.getByRole('heading',{name:'Recent assessments'}).waitFor();
  await p.getByRole('button',{name:childId.slice(0,12),exact:true}).click();
  await p.getByRole('heading',{name:'Saved analysis vs current calculation'}).waitFor();
  const transfer=await p.evaluate(async(id)=>{
   const {openChildCareTransfer}=await import('./child-care-backup.js');
   const {openMaternalLinkStore}=await import('./child-maternal-link.js');
   const d=await openChildStore(),m=await openMaternalLinkStore(),source=await openChildCareTransfer();
   const destName='synthetic-care-restore',otherName='synthetic-care-dirty';
   const dest=await openChildCareTransfer({name:destName}),dirty=await openChildCareTransfer({name:otherName});
   const check=await openChildStore({name:destName}),other=await openChildStore({name:otherName});
   try{
    const old=await m.read();await m.save({type:'createAndLink',childId:id,consent:true},old.revision);
    const draft=await d.saveVisitDraft(id,{assessmentDate:'2026-12-03',weightKg:11},null,{consent:true});
    const payload=await source.exportTransfer({consent:true});
    await d.discardVisitDraft(id,draft,{confirm:true});
    const preview=await dest.previewRestore(payload);let consentBlocked=false;
    try{await dest.applyRestore(preview);}catch{consentBlocked=true;}
    const emptyBefore=(await check.read()).children.length===0;
    await dest.applyRestore(preview,{consent:true});
    const profile=await check.readCareProfile(id),rehydrated=await check.readVisitDraft(id),history=await check.readCareAnalyses(id);
    const prior=await dirty.previewRestore(payload);
    let dirtyBlocked=false;await other.register({sex:'f',dateOfBirth:null},0);
    try{await dirty.applyRestore(prior,{consent:true});}catch{dirtyBlocked=true;}
    return {preview,consentBlocked,emptyBefore,profile:profile.profile.displayName,draft:rehydrated.stage,analysis:history[0].visitRevision,
     busyWithoutOverwriting:dirtyBlocked&&(await other.read()).children.length===1};
   }finally{for(const x of [d,m,source,dest,dirty,check,other])x.close();}
  },childId);
  assert.equal(transfer.preview.profiles,1);assert.equal(transfer.preview.drafts,1);assert.equal(transfer.preview.maternalLinks,1);
  assert.equal(transfer.profile,'Synthetic Example');assert.equal(transfer.analysis,1);assert.ok(transfer.consentBlocked&&transfer.emptyBefore&&transfer.busyWithoutOverwriting);
  const recovery=await p.evaluate(async(id)=>{
   const {openChildCareTransfer}=await import('./child-care-backup.js');
   const {openMaternalLinkStore}=await import('./child-maternal-link.js');
   const optional=await openChildCareTransfer(),legacy=await openChildStore(),mother=await openMaternalLinkStore();
   const write=async value=>{
    const db=await new Promise((res,rej)=>{const q=indexedDB.open('nutriplan-child-registry',1);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
    await new Promise((res,rej)=>{const tx=db.transaction('registry','readwrite');tx.objectStore('registry').put(value,'maternal-links-v1');tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});db.close();
   };
   try{
    const good=await mother.read();await write({broken:true});
    const invalid=await optional.previewMaternalRecovery(),backupStillAvailable=Boolean(await legacy.exportBackup({consent:true}));
    await write(good);let changedBlocked=false;try{await optional.recoverInvalidMaternalLinks(invalid,{consent:true});}catch{changedBlocked=true;}
    const kept=await mother.read();await write({broken:true});
    const confirmed=await optional.previewMaternalRecovery();await optional.recoverInvalidMaternalLinks(confirmed,{consent:true});
    return {invalid:invalid.state,backupStillAvailable,changedBlocked,kept:kept.links.length,remaining:(await mother.read()).links.length,child:(await legacy.read()).children[0].id===id};
   }finally{optional.close();legacy.close();mother.close();}
  },childId);
  assert.deepEqual(recovery,{invalid:'invalid',backupStillAvailable:true,changedBlocked:true,kept:1,remaining:0,child:true});
  await p.getByRole('button',{name:'Start a subsequent visit'}).click();
  await p.getByLabel('Assessment date',{exact:true}).fill('2026-12-04');
  await p.getByRole('button',{name:'Next',exact:true}).click();
  await p.getByLabel('Weight (kg)',{exact:true}).fill('10.8');
  for(let i=0;i<3;i++)await p.getByRole('button',{name:'Next',exact:true}).click();
  await p.getByRole('button',{name:'Finalize new visit'}).click();
  await p.getByText('Visit finalized with a separate ID. Earlier records are unchanged.').waitFor();
  const visits=await p.evaluate(async()=>{const d=await openChildStore();try{return (await d.read()).assessments;}finally{d.close();}});
  assert.equal(visits.length,2);assert.equal(visits.find(v=>v.id===after.id).weightKg,10.6);
  assert.equal(visits.find(v=>v.id!==after.id).weightKg,10.8);
  const race=await p.evaluate(async(id)=>{
   const d=await openChildStore(),e=await openChildStore();
   try{
    const row={assessmentDate:'2026-12-03',weightKg:11};
    const saved=await d.saveVisitDraft(id,row,null,{consent:true});
    let stale=false;try{await e.saveVisitDraft(id,row,null,{consent:true});}catch{stale=true;}
    const old=await d.read();
    let blocked=false;try{await d.finalizeVisitDraft(id,saved,old.revision-1,{confirm:true});}catch{blocked=true;}
    const previous=await d.readVisitDraft(id);
    await d.deleteChild(id,old.revision,{confirm:true});
    let gone=false;try{await e.readVisitDraft(id);}catch{gone=true;}
    return {stale,blocked,unchanged:previous.id===saved.id,gone,remaining:(await e.read()).children.length};
   }finally{d.close();e.close();}
  },childId);
  assert.deepEqual(race,{stale:true,blocked:true,unchanged:true,gone:true,remaining:0});
  await p.goto(origin+'/?lang=bn&demo=true');
  await p.getByText('নমুনা মোডে ব্যক্তিগত রেজিস্ট্রি খোলা হয় না।').waitFor();
  assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.startsWith(origin)));
 }catch(e){console.error('Smoke page errors',errors);console.error('Smoke page',await p.locator('body').innerText().catch(()=>''));throw e;}finally{await ctx.close();await browser.close();await new Promise(r=>server.close(r));}
});
