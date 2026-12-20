import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const pw=process.env.PLAYWRIGHT_MODULE,executablePath=process.env.CHROMIUM;
const src=pathToFileURL(process.env.NP_APP?process.env.NP_APP.replace(/\/$/,'')+'/':new URL('../',import.meta.url).pathname);
test('only the deleted child loses saved diet rows in the original IndexedDB transaction',{skip:!pw||!executablePath,timeout:85000},async()=>{
 const {chromium}=await import(pathToFileURL(pw));
 const server=createServer(async(req,res)=>{
  if(req.url==='/'){res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Synthetic dietary deletion</title>');return;}
  if(!/^\/[a-z][a-z0-9-]*\.js$/.test(req.url)){res.writeHead(404).end();return;}
  try{const b=await readFile(new URL('.'+req.url,src));res.writeHead(200,{'content-type':'text/javascript'}).end(b);}
  catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({executablePath,args:['--no-sandbox']});
  const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const result=await page.evaluate(async()=>{
   const {openChildStore}=await import('/child-storage.js');
   const {openChildDietStore,CHILD_DIET_KEY}=await import('/child-diet-store.js');
   const name='fixture-v0102-atomic-diet-cleanup';
   const day='2026-12-20',reg=await openChildStore({name,today:()=>day});
   const diet=await openChildDietStore({name,now:()=>new Date(day+'T12:00:00Z')});
   const details={kind:'child-diet-observed',actualConfirmed:true,completeRecall:true,atypical:'no',breastfeeding:'yes',supplements:'no',
    entries:[{sourceType:'food',sourceId:'01_0037',occasion:'lunch',time:'11:30',offered:120,consumed:100,leftover:20,
     unit:'g',method:'measured',preparation:'boiled',additions:'none',matchConfirmed:true}],context:{},ffq:{},adherence:[]};
   try{
    let revision=0;const children=[];
    for(const sex of ['m','f']){
     const a=await reg.register({sex,dateOfBirth:'2025-05-10'},revision);
     const b=await reg.recordAssessment({childId:a.createdId,assessmentDate:day,weightKg:10,heightCm:81,position:'length',oedema:'no',breastFeeding:'yes'},a.revision);
     const visit=b.assessments.find(r=>r.id===b.createdId);
     await diet.saveRecall(visit,details,(await diet.read(visit)).revision);
     children.push({id:a.createdId,visit});revision=b.revision;
    }
    const first=await reg.deleteChild(children[0].id,revision,{confirm:true});
    const db=await new Promise((ok,no)=>{const r=indexedDB.open(name);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
    try{
     const raw=await new Promise((ok,no)=>{const r=db.transaction('registry','readonly').objectStore('registry').get(CHILD_DIET_KEY);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
     return {remaining:first.children.map(c=>c.id),wanted:children[1].id,dietIds:raw.records.map(r=>r.childId),retained:(await diet.read(children[1].visit)).records.length};
    }finally{db.close();}
   }finally{reg.close();diet.close();}
  });
  assert.deepEqual(result.remaining,[result.wanted]);assert.deepEqual(result.dietIds,[result.wanted]);assert.equal(result.retained,1);
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
});
