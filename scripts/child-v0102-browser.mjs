import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const APP=resolve(process.env.NP_APP??fileURLToPath(new URL('../',import.meta.url)));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain','.webmanifest':'application/manifest+json'};
const pw=process.env.PLAYWRIGHT_MODULE,bin=process.env.CHROMIUM;
test('Public app routes, individual safety/recall/visits, separated operations, old planner and cold offline', {skip:!pw||!bin,timeout:140000},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href);
 const srv=createServer(async(req,res)=>{try{
  const u=new URL(req.url,'http://127.0.0.1').pathname;
  const f=resolve(APP,'.'+(u==='/'?'/index.html':u));
  if(!f.startsWith(APP+sep)){res.writeHead(403).end();return;}
  const bytes=await readFile(f);res.writeHead(200,{'content-type':types[extname(f)]??'application/octet-stream','cache-control':'no-store'}).end(bytes);
 }catch{res.writeHead(404).end();}});
 await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+srv.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:bin,args:['--no-sandbox']});
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  await ctx.addInitScript(()=>{if(!localStorage.getItem('np-language'))localStorage.setItem('np-language','en');});
  const p=await ctx.newPage(),errors=[],network=[];
  p.setDefaultTimeout(22000);p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(url+'/'))network.push(r.url());});
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.locator('.version').waitFor({state:'attached'});
  assert.equal((await p.locator('.version').textContent()).trim(),'v'+JSON.parse(await readFile(resolve(APP,'version.json'),'utf8')).version);
  const seeded=await p.evaluate(async()=>{
   const {openChildStore}=await import('/child-storage.js');
   const {childToday}=await import('/child-age-core.js');
   const db=await openChildStore();
   try{
    const today=childToday(), prior=(m,days=0)=>{
      const [y,month,d]=today.split('-').map(Number);
      const s=new Date(Date.UTC(y,month-1-m,1));
      const last=new Date(Date.UTC(s.getUTCFullYear(),s.getUTCMonth()+1,0)).getUTCDate();
      s.setUTCDate(Math.min(d,last)-days);return s.toISOString().slice(0,10);
    };
    const labels=[['Synthetic infant',8,'m',8.6,69,'length','no'],['Synthetic preschooler',36,'f',14.2,96,'height','no'],['Synthetic urgent',20,'m',9.2,84,'length','yes']];
    let rev=(await db.read()).revision, rows=[];
    for(const [displayName,age,sex,weightKg,heightCm,position,oedema] of labels){
     const c=await db.register({sex,dateOfBirth:prior(age,1)},rev);
     const date=displayName==='Synthetic infant'?prior(0,1):today;
     const a=await db.recordAssessment({childId:c.createdId,assessmentDate:date,weightKg,heightCm,position,oedema,muacMm:age>24?155:139,breastFeeding:'yes',complementaryFeeding:'yes',context:{dangerSigns:'no',medicalComplication:'no'}},c.revision);
     rows.push({childId:c.createdId,visitId:a.createdId,today});
     rev=a.revision;
    }
    return rows;
   }finally{db.close();}
  });
  const route=async x=>{
   if(x==='mealPlanner'||x==='childNutrition'){
    if(!await p.locator('#home').isVisible())await p.locator('#workspaceHome').click();
    await p.locator('#home [data-go="'+(x==='childNutrition'?'childDashboard':x)+'"]').click();
    if(x==='childNutrition')await p.locator('#childNutritionModeTabs [data-view=childNutrition]').click();
   }else{
    const toggle=p.locator('#workspaceMenuToggle');
    if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
    await p.locator('#mealWorkspaceNav [data-view="'+x+'"]').click();
   }
   await p.locator('#'+x).waitFor();
  };
  await route('childNutrition');
  const child=p.locator('#childNutritionApp');
  const childNav=p.locator('#childWorkspaceSections');
  const tab=async name=>{const toggle=p.locator('#workspaceMenuToggle');if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')==='false')await toggle.click();await childNav.getByRole('button',{name,exact:true}).click();};
  const pick=(id)=>child.locator('select[name=picker]').selectOption(id);
  await tab('Growth assessment');await pick(seeded[0].childId);
  await tab('Nutrient references');
  await child.getByRole('heading',{name:'Nutrient reference and data coverage'}).waitFor();
  assert.match(await child.innerText(),/FAO2004-INFANT-ENERGY-8-M/);
  await tab('Dietary analysis');
  await child.getByRole('heading',{name:'Quantitative previous day and night'}).waitFor();
  await tab('Growth assessment');
  // Verify a second real visit can be appended through the same action.
  await child.locator('input[name=weightKg]').fill('8.7');
  await child.locator('input[name=heightCm]').fill('69');
  await child.locator('select[name=position]').selectOption('length');
  await child.locator('input[name=muacMm]').fill('140');
  await child.locator('select[name=oedema]').selectOption('no');
  await child.locator('select[name=breastFeeding]').selectOption('yes');
  await child.locator('select[name=complementaryFeeding]').selectOption('yes');
  const danger=child.locator('select[name=dangerSigns]');
  if(!await danger.isVisible())await danger.locator('xpath=ancestor::details[1]/summary').click();
  await danger.selectOption('no');await child.locator('select[name=medicalComplication]').selectOption('no');
  await child.getByRole('button',{name:'Save new assessment',exact:true}).click();
  await child.getByText('Assessment saved without replacing earlier records.',{exact:true}).waitFor();
  const ids=await p.evaluate(async childId=>{
   const {openChildStore}=await import('/child-storage.js');const db=await openChildStore();
   try{return (await db.read()).assessments.filter(x=>x.childId===childId).map(x=>x.id);}finally{db.close();}
  },seeded[0].childId);
  assert.equal(ids.length,2);assert.ok(ids.includes(seeded[0].visitId));
  await tab('Individual reports');
  await child.getByRole('heading',{name:'Integrated child nutrition report'}).waitFor();
  p.once('dialog',d=>d.accept());
  const printable=p.waitForEvent('popup');
  await child.getByRole('button',{name:'Print integrated report'}).click();
  const reportPage=await printable;await reportPage.getByRole('button',{name:/^Print$|^প্রিন্ট$/}).waitFor();
  assert.equal(await reportPage.locator('select[name=picker]').count(),0);await reportPage.close();
  await pick(seeded[1].childId);
  assert.equal(await childNav.getByRole('button',{name:'IYCF & feeding',exact:true,includeHidden:true}).count(),0);
  await tab('Dietary analysis');await child.getByRole('heading',{name:'Quantitative previous day and night'}).waitFor();
  await pick(seeded[2].childId);await tab('Growth assessment');
  await child.getByText('Urgent: seek in-person assessment now.',{exact:false}).waitFor();
  await tab('Age-based diet chart');
  await child.getByText(/Do not use an automatic chart/).waitFor();
  assert.equal(await child.getByRole('button',{name:/print caregiver/i}).count(),0);
  assert.equal(await child.getByText('Child cohort menu, serving and procurement',{exact:true}).count(),0);
  assert.equal(await child.locator('[aria-label="Saved child operations"]').count(),0);
  await route('mealPlanner');
  assert.equal(await p.locator('#mixedPopulationWorkspace').count(),0);
  assert.equal(await p.locator('#mealPlanner').getByRole('heading',{name:/Mixed-cohort meal planning|Adult-cohort meal planning|মিশ্র দলের খাবার পরিকল্পনা|প্রাপ্তবয়স্ক দলের খাবার পরিকল্পনা/}).count(),0);
  await route('recipe');assert.equal(await p.locator('#canonicalChildRecipeSources').count(),0);
  await route('population');
  await p.locator('#popCohortType').locator('xpath=ancestor::details[1]/summary').click();
  assert.deepEqual(await p.locator('#popCohortType option[value="pregnancy"],#popCohortType option[value="lactation"]').evaluateAll(o=>o.map(x=>x.value)),['pregnancy','lactation']);
  await route('calendarOperations');assert.equal(await p.locator('#calendarOperations #legacyChildArchiveMigration').count(),0);
  await route('childNutrition');await tab('Group Child Nutrition');await tab('Child programme records');
  await p.locator('#legacyChildArchiveMigration').getByRole('heading',{name:'Old child programme archives'}).waitFor();
  await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active,{},{timeout:35000});
  // This worker intentionally does not claim an existing client on first
  // install. Reload once online before requiring an offline controlled reload.
  await p.reload({waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:35000});
  await ctx.setOffline(true);
  await p.reload({waitUntil:'domcontentloaded',timeout:45000});
  await tab('Individual');await tab('Growth assessment');await pick(seeded[1].childId);
  await tab('Nutrient references');
  await child.getByRole('heading',{name:'Nutrient reference and data coverage'}).waitFor();
  await p.locator('#language').click();
  const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  assert.equal(overflow,false);
  assert.deepEqual(errors,[]);
  assert.deepEqual(network,[]);
 }finally{await browser?.close();await new Promise(ok=>srv.close(ok));}
});
