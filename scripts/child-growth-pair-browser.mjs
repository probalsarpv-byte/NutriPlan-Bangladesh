import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {test} from 'node:test';

const pw=process.env.PLAYWRIGHT_MODULE,bin=process.env.CHROMIUM;
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain'};
test('child growth compares the exact saved current/prior pair and withholds oedema-excluded weight', {skip:!pw||!bin,timeout:120000},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href);
 const server=createServer(async(req,res)=>{
  try{
   const pathname=new URL(req.url,'http://127.0.0.1').pathname;
   const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
   if(!path.startsWith(root+sep))throw Error('Invalid path');
   res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const base='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
  // The integration release updates the verified offline manifest separately.
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.addInitScript(()=>{if(!localStorage.getItem('np-language'))localStorage.setItem('np-language','en');});
  const p=await ctx.newPage();p.setDefaultTimeout(14000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base);await p.getByRole('heading',{name:'Home',exact:true}).waitFor();
  const seeded=await p.evaluate(async()=>{
   const {openChildStore}=await import('./child-storage.js');
   const db=await openChildStore();
   try{
    let revision=(await db.read()).revision;
    const cases=[];
    for(const oedema of ['no','yes']){
     const created=await db.register({sex:'f',dateOfBirth:'2024-01-05'},revision),childId=created.createdId;
     revision=created.revision;
     for(const [i,phase] of [[0,'01'],[1,'04'],[2,'07']]){
      revision=(await db.recordAssessment({childId,assessmentDate:'2025-'+phase+'-10',weightKg:8.5+i,heightCm:76+i*3.5,position:'length',oedema:i===2?oedema:'no'},revision)).revision;
     }
     cases.push(childId);
    }
    return cases;
   }finally{db.close();}
  });
  await p.locator('#home [data-go=childDashboard]').click();await p.locator('#childNutritionModeTabs [data-view=childNutrition]').click();
  const app=p.locator('#childNutritionApp'),sidebar=p.locator('#childWorkspaceSections');
  const side=async name=>{const toggle=p.locator('#workspaceMenuToggle');if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='false')await toggle.click();await sidebar.getByRole('button',{name,exact:true}).click();};
  await side('Growth trends');
  const picker=app.locator('select[name=picker]');
  await picker.selectOption(seeded[0]);
  const weight=app.locator('[data-child-growth-pair-chart=weight]');
  await weight.waitFor();
  const text=await weight.locator('svg').getAttribute('aria-label');
  assert.match(text,/Earlier 2025-04-10 9.5, Latest 2025-07-10 10.5/);
  assert.doesNotMatch(text,/2025-01-10/);
  assert.equal(await weight.locator('rect[data-observation=earlier]').count(),1);
  assert.equal(await weight.locator('rect[data-observation=latest]').count(),1);
  assert.ok(await app.locator('svg.cn-chart circle').count()>=3,'existing WHO plot still contains all three saved visits');
  await side('Individual records');
  const care=app.locator('[data-child-care]');
  await care.getByRole('button',{name:'Growth and trends',exact:true}).click();
  const careWeight=care.locator('[data-child-growth-pair-chart=weight]');
  await careWeight.waitFor();
  await care.locator('select[name=mode]').selectOption('first');
  assert.match(await careWeight.locator('svg').getAttribute('aria-label'),/Earlier 2025-01-10 8.5, Latest 2025-07-10 10.5/);
  await side('Growth trends');
  await weight.waitFor();

  await picker.selectOption(seeded[1]);
  await app.locator('[data-child-growth-pair-chart=linear]').waitFor();
  assert.equal(await weight.count(),0);
  assert.match(await app.locator('[data-child-growth-comparison]').innerText(),/Oedema present or not recorded/);
  await p.locator('#language').click();
  await app.getByText('মূল্যায়নভিত্তিক নথিভুক্ত মাপ',{exact:true}).waitFor();
  assert.equal(await app.locator('[data-child-growth-pair-chart=weight]').count(),0);
  assert.deepEqual(errors,[]);
  await ctx.close();
 }finally{await browser?.close();await new Promise(ok=>server.close(ok));}
});
