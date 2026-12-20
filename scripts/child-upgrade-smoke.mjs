import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,extname} from 'node:path';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const oldDir=resolve(process.env.NP_BASELINE_DIR??'../nutriplan-v0920');
const newDir=resolve(process.env.NP_CANDIDATE_DIR??'.');
const from=path=>pathToFileURL(resolve(oldDir,path.replace(/^old\//,'')));
const {demoProgramme}=await import(from('old/ux-core.js'));
const {calculateProgramme}=await import(from('old/unified-menu-core.js'));
const {newOperationsBook,captureOperationsDay,addSnapshot,postTransaction}=await import(from('old/calendar-operations-core.js'));
const {populationFromProgramme}=await import(from('old/workflow-core.js'));
const parse=async f=>JSON.parse(await readFile(from('old/data/'+f),'utf8'));
const state=await parse('fct-2013.json'),guide=await parse('guidelines-2025.json'),profiles=await parse('retention-factors.json');
const p=demoProgramme('2026-12-20');p.name='Synthetic migration calendar';
const result=calculateProgramme(state,guide,profiles,p);
const date=result.feedingDays[0], code=result.purchase[0].code;
let b=addSnapshot(newOperationsBook(p.id,p.name),captureOperationsDay(result,p,date));
b=postTransaction(b,{id:'fixture-opening',date:'2026-12-19',code,name:'Synthetic food',kind:'opening',kg:17,price:null,note:'fixture'});
b=postTransaction(b,{id:'fixture-issue',date,code,name:'Synthetic food',kind:'issue',kg:3,price:null,note:'fixture'});
const seed={
 'np-language':'en',
 'nutriplan-recipes-v3':JSON.stringify(p.recipes),
 'nutriplan-population-v2':JSON.stringify(populationFromProgramme(p)),
 'nutriplan-programmes-v083':JSON.stringify([p]),
 'nutriplan-calendar-draft-v083':JSON.stringify(p),
 'nutriplan-calendar-operations-v085':JSON.stringify([b])
};
let phase='old',builds={old:JSON.parse(await readFile(resolve(oldDir,'version.json'),'utf8')).version,new:JSON.parse(await readFile(resolve(newDir,'version.json'),'utf8')).version};const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain','.webmanifest':'application/manifest+json'};
const srv=createServer(async(req,res)=>{
 try{
  if(req.url==='/upgrade-harness-health'){res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Upgrade harness probe</title>');return;}
  const rel=new URL(req.url,'http://localhost').pathname.replace(/^\/NutriPlan-Bangladesh\//,'')||'index.html';
  const based=phase==='old'?oldDir:newDir,path=resolve(based,rel);
  if(!path.startsWith(based+'/'))throw Error('bad path');
  const bytes=await readFile(path);res.writeHead(200,{'content-type':types[extname(path)]||'application/octet-stream','cache-control':'no-store'}).end(bytes);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+srv.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
const onlineOnly=process.argv.includes('--online-only');
const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:onlineOnly?'block':'allow'});
// In some Playwright builds an async predicate resolves to a JS handle even
// when it evaluates to false. Poll a real awaited boolean from the browser.
async function poll(page,check,arg=null,timeout=45000){
 const deadline=Date.now()+timeout;
 while(Date.now()<deadline){
  if(await page.evaluate(check,arg)===true)return;
  await new Promise(resolve=>setTimeout(resolve,160));
 }
 throw Error('Expected worker state not reached within '+timeout+' ms');
}
const ready=page=>poll(page,async()=>(await navigator.serviceWorker.getRegistration())?.active?.state==='activated');
const controlled=page=>page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:15000,polling:200});
const waiting=page=>poll(page,async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting);
const keys=Object.keys(seed);
const snapshot=page=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),keys);
const label=async(page,v)=>assert.equal(await page.locator('.version').textContent(),'v'+v);
const scope=url+'/NutriPlan-Bangladesh/';
const oldURL=scope+'#recipe-studio';
let neutral;
const activeBuild=async version=>{
 await poll(neutral,async({scope,version})=>{
  const reg=await navigator.serviceWorker.getRegistration(scope);
  const cachesForApp=(await caches.keys()).filter(k=>k.startsWith('nutriplan-'));
  return reg?.active?.state==='activated'&&!reg.waiting&&!reg.installing&&
   cachesForApp.length===1&&cachesForApp[0].startsWith('nutriplan-v'+version+'-');
 },{scope,version});
};
let navigationNonce=0;
const navigateBuild=async (tab,version)=>{
 let last;
 for(let i=0;i<(onlineOnly?1:8);i++){
  const path=scope+'?harnessBuild='+builds[version]+'&navigation='+ (++navigationNonce)+'#recipe-studio';
  const response=await tab.goto(path,{waitUntil:'domcontentloaded'});
  last={label:await tab.locator('.version').textContent(),controller:await tab.evaluate(()=>!!navigator.serviceWorker.controller),fromServiceWorker:response?.fromServiceWorker()??false};
  if(last.label==='v'+builds[version]&&(onlineOnly||(last.controller&&last.fromServiceWorker)))return;
  await new Promise(resolve=>setTimeout(resolve,500));
 }
 throw Error('No controlling expected navigation for '+version+': '+JSON.stringify(last));
};
async function open(version){const tab=await ctx.newPage();await navigateBuild(tab,version);return tab;}
async function verifyLegacy(tab,saved){
 await tab.waitForFunction(()=>!document.querySelector('#umControls')?.disabled && document.querySelector('#recipeLibrary option'),null,{timeout:12000});
 await tab.waitForFunction(()=>document.querySelector('#stats')?.innerText?.includes('381'),null,{timeout:12000});
 assert.deepEqual(await snapshot(tab),saved);
 const x=await tab.evaluate(async({p,date,code})=>{
  const [{getFoodState},{calculateProgramme},{ledgerStockFor},{getRecipeLibrary},{getUnifiedProgramme}]=await Promise.all([import('./app.js'),import('./unified-menu-core.js'),import('./calendar-operations-store.js'),import('./recipe-ui.js'),import('./unified-menu-ui.js')]);
  const json=async f=>(await fetch('./data/'+f)).json();const [guide,profiles]=await Promise.all([json('guidelines-2025.json'),json('retention-factors.json')]);
  const calculated=calculateProgramme(getFoodState(),guide,profiles,p);
  return {names:getRecipeLibrary().map(x=>x.recipe.name),programme:getUnifiedProgramme().id,calculated:calculated.dishes.map(d=>[d.date,d.slot,d.count,d.grams,d.energy]),stock:ledgerStockFor(p.id,'2026-12-21',[code])[code].available};
 },{p,date,code});
 assert.equal(x.programme,p.id);assert.deepEqual(x.names,p.recipes.map(x=>x.recipe.name));
 assert.deepEqual(x.calculated,result.dishes.map(d=>[d.date,d.slot,d.count,d.grams,d.energy]));assert.equal(x.stock,14);
}
try{
 if(!onlineOnly){
  neutral=await ctx.newPage();await neutral.goto(url+'/upgrade-harness-health');
  await neutral.evaluate(async scope=>{await navigator.serviceWorker.register(scope+'sw.js',{scope});},scope);
  await activeBuild(builds.old);
 }
 let first=await open('old');
 await first.evaluate(seed=>Object.entries(seed).forEach(([k,v])=>localStorage.setItem(k,v)),seed);
 if(onlineOnly){
  await first.reload({waitUntil:'load'});
  const before=await snapshot(first);await verifyLegacy(first,before);
  phase='new';await first.reload({waitUntil:'load'});await label(first,builds.new);await verifyLegacy(first,before);
  await first.evaluate(async()=>{const {openChildStore}=await import('./child-storage.js');const store=await openChildStore();await store.register({sex:'m',dateOfBirth:'2020-01-02'},0);store.close();});
  phase='old';await first.reload({waitUntil:'load'});await label(first,builds.old);await verifyLegacy(first,before);
  assert.ok((await first.evaluate(()=>indexedDB.databases())).some(d=>d.name==='nutriplan-child-registry'));
  console.log('PASS online migration and rollback: saved legacy bytes and results unchanged; child database preserved.');
 } else {
 first.on('console',m=>{if(m.type()==='error') console.log('page console:',m.text());});
 await ready(first);await navigateBuild(first,'old');await controlled(first);
 console.log('baseline controlled',await first.evaluate(async()=>[location.href,(await navigator.serviceWorker.getRegistration())?.scope,navigator.serviceWorker.controller?.state]));
 let second=await open('old');await controlled(second);const before=await snapshot(first);await verifyLegacy(first,before);
 phase='new';
 await first.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).update());
 await waiting(first);await label(first,builds.old);await label(second,builds.old);
 assert.equal((await first.evaluate(()=>caches.keys())).filter(k=>k.startsWith('nutriplan-')).length,2);
 console.log('PASS old controlling worker serves both tabs while verified candidate waits');
 await first.close();await second.close();await activeBuild(builds.new);
 const up=await open('new');await ready(up);await controlled(up);await verifyLegacy(up,before);
 await up.evaluate(async()=>{const {openChildStore}=await import('./child-storage.js');const store=await openChildStore();await store.register({sex:'m',dateOfBirth:'2020-01-02'},0);store.close();});
 await ctx.setOffline(true);await up.reload({waitUntil:'domcontentloaded'});await label(up,builds.new);await verifyLegacy(up,before);
 const candidateKeys=await up.evaluate(()=>caches.keys());assert.equal(candidateKeys.filter(k=>k.startsWith('nutriplan-')).length,1);
 console.log('PASS candidate activation, exact legacy values/totals and offline reload');
 await ctx.setOffline(false);phase='old';
 await up.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).update());await waiting(up);await label(up,builds.new);await up.close();await activeBuild(builds.old);
 const back=await open('old');await ready(back);await controlled(back);await verifyLegacy(back,before);
 assert.ok((await back.evaluate(()=>indexedDB.databases())).some(d=>d.name==='nutriplan-child-registry'));
 await ctx.setOffline(true);await back.reload({waitUntil:'domcontentloaded'});await label(back,builds.old);await verifyLegacy(back,before);
 console.log('PASS rollback keeps exact legacy values and leaves child database installed; old version offline works');
 }
}finally{srv.closeAllConnections();await browser.close();srv.close();}
