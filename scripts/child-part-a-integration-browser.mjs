import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const app=resolve(process.env.NP_APP??fileURLToPath(new URL('../',import.meta.url)));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain','.webmanifest':'application/manifest+json'};
const chromiumPath=process.env.CHROMIUM;
const pw=process.env.PLAYWRIGHT_MODULE;
function serve(){
 return createServer(async(req,res)=>{
  try {
   const p=new URL(req.url,'http://127.0.0.1').pathname;
   const f=resolve(app,'.'+(p==='/'?'/index.html':p));
   if(!f.startsWith(app+sep)){res.writeHead(403).end();return;}
   const bytes=await readFile(f);
   res.writeHead(200,{'Content-Type':types[extname(f)]??'application/octet-stream','Cache-Control':'no-store'});
   res.end(bytes);
  } catch {res.writeHead(404).end();}
 });
}
test('Part A: Calendar persistence, measured vs planned, stock approval, cohort report, legacy, mobile and offline', {timeout:90000,skip:!pw||!chromiumPath},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href);
 const server=serve().listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:chromiumPath,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  await ctx.addInitScript(()=>{
   if(!localStorage.getItem('np-language'))localStorage.setItem('np-language','en');
   if(!localStorage.getItem('nutriplan-recipes-v3'))localStorage.setItem('nutriplan-recipes-v3',JSON.stringify([{
    id:'test-ci-rice',recipe:{name:'Synthetic QA Rice',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'as_is'}],yieldMode:'measured',yieldSource:'Synthetic QA fixture',cookedWeight:200}
   }]));
  });
  const p=await ctx.newPage(),errors=[],unexpectedRequests=[];
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(!r.url().startsWith(url+'/'))unexpectedRequests.push(r.url());});
  const legacy=()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/^nutriplan-(?:population|calendar|recipes|stock|menu)/.test(k)).sort().map(k=>[k,localStorage.getItem(k)])));
  await p.goto(url);
  await p.getByRole('heading',{name:'Home',exact:true}).waitFor();
  await p.locator('#home [data-go=mealPlanner]').click();
  await p.getByRole('heading',{name:'One recipe. Different portions.'}).waitFor();
  await p.locator('#workspaceMenuToggle').click();
  await p.locator('#mealWorkspaceNav [data-view=recipe]').click();
  assert.match(p.url(),/#recipe-studio$/);
  await p.goBack(); await p.locator('#mealPlanner').waitFor({state:'visible'});
  const baseline=await legacy();
  assert.match(baseline['nutriplan-recipes-v3'],/Synthetic QA Rice/);
  await p.locator('#workspaceHome').click();
  await p.locator('#home [data-go=childDashboard]').click();await p.locator('#childNutritionModeTabs [data-view=childNutrition]').click();
  const child=p.locator('#childNutritionApp');
  await child.getByText('Register a child with a local ID',{exact:true}).click();
  await child.locator('select[name=sex]').selectOption('m');
  const dob=await p.evaluate(()=>{const x=new Date();x.setDate(1);x.setMonth(x.getMonth()-18);return [x.getFullYear(),x.getMonth()+1,x.getDate()].map((v,i)=>String(v).padStart(i?2:4,'0')).join('-');});
  await child.locator('input[name=dateOfBirth]').fill(dob);
  await child.getByRole('button',{name:'Register',exact:true}).click();
  await child.locator('input[name=weightKg]').fill('10.9');
  await child.locator('input[name=heightCm]').fill('82');
  await child.locator('select[name=position]').selectOption('length');
  await child.locator('input[name=muacMm]').fill('142');
  await child.locator('select[name=oedema]').selectOption('no');
  await child.locator('select[name=breastFeeding]').selectOption('yes');
  await child.locator('select[name=complementaryFeeding]').selectOption('yes');
  const danger=child.locator('select[name=dangerSigns]');
  await danger.waitFor({state:'attached'});
  if(!await danger.isVisible())await danger.locator('xpath=ancestor::details[1]/summary').click();
  await danger.selectOption('no');
  await child.locator('select[name=medicalComplication]').selectOption('no');
  await child.getByRole('button',{name:'Save new assessment'}).click();
  await child.getByText('No referral flag identified on the data entered',{exact:true}).waitFor();
  await child.getByRole('button',{name:'Population / programme',exact:true}).click();
  await child.getByText('No saved child programme yet.',{exact:true}).waitFor();
  await child.getByRole('button',{name:'Build cohorts from local assessments'}).click();
  await child.getByText('held from planning: 0',{exact:false}).waitFor();
  await child.locator('input[name=grams]').fill('80');
  await child.locator('input[name=reviewed]').check();
  await child.getByRole('button',{name:'Preview / add dish'}).click();
  await child.getByRole('heading',{name:'Planned dishes and servings'}).waitFor();
  assert.equal(await child.getByRole('button',{name:'Save reviewed calendar locally'}).count(),0);
  p.once('dialog',d=>d.accept());
  await child.getByRole('button',{name:'Review and calculate production & shopping'}).click();
  await child.getByRole('heading',{name:'Procurement total',exact:true}).waitFor();
  assert.equal(await child.locator('[data-child-report]:is([data-child-report=menu],[data-child-report=production],[data-child-report=procurement],[data-child-report=operations])').count(),4);
  await child.getByText('No saved child programme yet.',{exact:true}).waitFor();
  await child.getByRole('button',{name:'Save reviewed calendar locally'}).click();
  await child.getByText('Reviewed calendar saved. No stock movements were made.',{exact:true}).waitFor();
  const actual=child.getByRole('group',{name:'Record separate measured weights (g)'});
  const stock=child.getByRole('group',{name:'Record actual stock movement'});
  const operations=child.getByRole('heading',{name:'Saved child calendar & stock'}).locator('..');
  await actual.locator('input[name=producedG]').fill('85');
  await actual.locator('input[name=servedG]').fill('80');
  await actual.locator('input[name=consumedG]').fill('63');
  await actual.getByRole('button',{name:'Save measured weights'}).click();
  await operations.getByRole('cell',{name:'63',exact:true}).waitFor();
  const measuredReport=child.locator('[data-child-report=operations]');
  await measuredReport.locator('summary').click();
  await measuredReport.getByRole('cell',{name:'63',exact:true}).waitFor();
  await stock.locator('input[name=opening]').fill('0');
  await stock.locator('input[name=purchase]').fill('1');
  await stock.locator('input[name=issue]').fill('0.1');
  await stock.locator('input[name=waste]').fill('0.05');
  await stock.getByRole('button',{name:'Review stock movement'}).click();
  await stock.getByRole('cell',{name:'0.85',exact:true}).waitFor();
  const posted=operations.getByRole('table').nth(1);
  assert.equal(await posted.getByRole('cell',{name:'0.85',exact:true}).count(),0);
  await stock.getByRole('button',{name:'Confirm and post actual stock'}).click();
  await operations.getByText('Confirmed stock movement posted to child stock only.',{exact:true}).waitFor();
  await posted.getByRole('cell',{name:'0.85',exact:true}).waitFor();
  assert.deepEqual(await legacy(),baseline);
  await child.getByRole('button',{name:'Cohort outcomes',exact:true}).click();
  await child.getByRole('button',{name:'Compare local outcomes'}).click();
  await child.locator('[data-child-report=growth]').waitFor();
  assert.deepEqual((await child.locator('[data-child-report]').evaluateAll(rows=>rows.map(x=>x.dataset.childReport))).sort(),['change','concurrent','feeding','growth','national','quality','referral']);
  assert.equal(await child.getByRole('button',{name:'Export aggregate totals (no individual IDs)'}).count(),0);
  // Another tab changes the registry revision. The old review must not write a new actual.
  await child.getByRole('button',{name:'Menu & serving',exact:true}).click();
  const p2=await ctx.newPage();
  try{
   await p2.goto(url);
   await p2.evaluate(async()=>{
    const {openChildStore}=await import('/child-storage.js');
    const st=await openChildStore();
    try{await st.register({sex:'m',dateOfBirth:null},(await st.read()).revision);}finally{st.close();}
   });
  }finally{await p2.close();}
  await actual.locator('input[name=consumedG]').fill('62');
  await actual.getByRole('button',{name:'Save measured weights'}).click();
  await operations.getByText('Source records changed.',{exact:false}).waitFor();
  await operations.getByRole('cell',{name:'63',exact:true}).waitFor();
  assert.equal(await operations.getByRole('cell',{name:'62',exact:true}).count(),0);
  await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active,null,{timeout:20000});
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:18000});
  await child.getByRole('button',{name:'Population / programme',exact:true}).click();
  await operations.getByText('Saved snapshot is read-only',{exact:false}).waitFor();
  await operations.getByRole('cell',{name:'63',exact:true}).waitFor();
  await operations.getByRole('cell',{name:'0.85',exact:true}).waitFor();
  assert.equal(await operations.getByRole('button',{name:'Save measured weights'}).count(),0);
  await p.locator('#language').click();
  await p.getByRole('heading',{name:'শিশু পুষ্টি',exact:true}).waitFor();
  let bangla=child.getByRole('heading',{name:'শিশু কর্মসূচির সেভ করা ক্যালেন্ডার ও মজুত'}).locator('..');
  await bangla.getByRole('cell',{name:'০.৮৫',exact:true}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Bengali 390px page-wide overflow');
  await p.setViewportSize({width:320,height:800});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Bengali 320px page-wide overflow');
  await ctx.setOffline(true);
  await p.reload({waitUntil:'domcontentloaded'});
  await child.getByRole('button',{name:'জনগোষ্ঠী ও কর্মসূচি',exact:true}).click();
  await bangla.getByRole('cell',{name:'৬৩',exact:true}).waitFor();
  await bangla.getByRole('cell',{name:'০.৮৫',exact:true}).waitFor();
  assert.deepEqual(await legacy(),baseline);
  assert.deepEqual(errors,[]);
  assert.deepEqual(unexpectedRequests,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
