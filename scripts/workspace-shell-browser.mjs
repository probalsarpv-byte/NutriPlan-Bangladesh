import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const app=resolve(process.env.NP_APP??fileURLToPath(new URL('..',import.meta.url)));
const pw=process.env.PLAYWRIGHT_MODULE,chrome=process.env.CHROMIUM;
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain'};
function testServer(){
 return createServer(async(req,res)=>{
  try{
   const part=new URL(req.url,'http://127.0.0.1').pathname;
   const f=resolve(app,'.'+(part==='/'?'/index.html':part));
   if(!f.startsWith(app+sep)){res.writeHead(403).end();return;}
   const body=await readFile(f);res.writeHead(200,{'Content-Type':mime[extname(f)]??'application/octet-stream','Cache-Control':'no-store'}).end(body);
  }catch{res.writeHead(404).end();}
 }).listen(0,'127.0.0.1');
}

test('real workspace entry: two cards, isolated route navigation, direct legacy links, Bengali mobile', {skip:!pw||!chrome,timeout:135000},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href),server=testServer();
 await new Promise(r=>server.once('listening',r));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox']});
 try{
  // This test intentionally serves source before release cache hashes are refreshed.
  const context=await browser.newContext({viewport:{width:1200,height:900},serviceWorkers:'block'});
  await context.addInitScript(()=>{if(!localStorage.getItem('np-language'))localStorage.setItem('np-language','en');});
  const page=await context.newPage();page.setDefaultTimeout(16000);
  const crashes=[],outside=[];
  page.on('pageerror',e=>crashes.push(String(e)));
  page.on('request',r=>{if(!r.url().startsWith(url+'/'))outside.push(r.url());});
  const home=page.locator('#home'),sidebar=page.locator('#workspaceSidebar'),meal=page.locator('#mealWorkspaceNav'),child=page.locator('#childWorkspaceNav');
  const homeReturn=sidebar.locator('[data-view=home]');
  const chooseMeal=home.locator('[data-go=mealPlanner]'),chooseChild=home.locator('[data-go=childDashboard]');
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await home.getByRole('heading',{name:'Home',exact:true}).waitFor();
  assert.deepEqual(await home.locator('button[data-go]').evaluateAll(x=>x.map(b=>b.dataset.go)),['mealPlanner','childDashboard']);
  await sidebar.waitFor({state:'hidden'});
  assert.equal(await home.locator('#sourcePanel').count(),0);
  const refTab=home.getByRole('button',{name:'References',exact:true});
  await refTab.click();
  const refs=page.locator('#guideline');
  await refs.getByRole('heading',{name:'Nutrition references',exact:true}).waitFor();
  assert.match(page.url(),/#references$/);
  await sidebar.waitFor({state:'hidden'});
  assert.equal(await refs.locator('#energyReferenceSources a').count(),3);
  assert.ok(await refs.locator('#childReferenceSources a').count()>10);
  assert.ok(await refs.locator('#recipeSourceReferences a').count()>5);
  await refs.getByRole('button',{name:'Home',exact:true}).click();
  await chooseMeal.click();
  await meal.waitFor();
  await page.locator('#mealPlanner h1').waitFor();
  assert.match(page.url(),/#meal-planner$/);
  await child.waitFor({state:'hidden'});
  assert.equal(await page.locator('#mealPlanner').getByText(/Adult.cohort meal planning|প্রাপ্তবয়স্ক দলের খাবার পরিকল্পনা|Mixed population meal planning/).count(),0);
  assert.equal(await page.locator('#mealPlanner [data-go=population]').count(),2);
  await page.locator('#mealPlanner [data-go=population]').first().click();
  const pop=page.locator('#population');
  await pop.waitFor();
  const g=pop.locator('.pop-group').first();
  await g.locator('[data-g=energyMode]').selectOption('reference');
  assert.equal(await g.locator('[data-energy-reference] a').count(),0);
  assert.equal(await g.locator('[data-energy-details]').count(),0);
  await g.locator('[data-pop-category]').selectOption('19-29');
  await g.locator('[data-g=sex]').selectOption('M');
  await g.locator('[data-g=count]').fill('10');
  for(const [key,value] of [['age','25'],['count','10']]){
   const control=g.locator('[data-energy-key='+key+']').first();
   if(await control.isEnabled())await control.fill(value);
  }
  const subgroupSex=g.locator('[data-energy-key=sex]').first();
  if(await subgroupSex.isEnabled())await subgroupSex.selectOption('M');
  await g.locator('[data-energy-key=activity]').first().selectOption('moderate');
  await g.locator('[data-energy-key=weight]').first().fill('65');
  await g.locator('[data-energy-calc]').click();
  assert.match(await g.locator('[data-energy-reference-result]').innerText(),/\b[1-9][\d,]+ kcal/);
  const approve=g.locator('[data-energy-approval]');
  if(await approve.isVisible())await approve.check();
  await page.goBack();
  await page.locator('#mealPlanner').waitFor();

  assert.equal(await meal.locator('[data-view=mealPlanner]').getAttribute('aria-current'),'page');
  assert.deepEqual(await meal.locator('#mealRoutes [data-view]').evaluateAll(items=>items.map(x=>x.dataset.view)),[
   'population','recipe','recipeBatch','production','calendarProcurement','calendarOperations','reports','help','contact','unifiedMenu','wizard','procurement','optimization','menu','operations','completion','foods','import','registry','audit'
  ]);
  await meal.locator('[data-view=recipe]').click();
  await page.locator('#recipe').waitFor();
  assert.match(page.url(),/#recipe-studio$/);
  assert.equal(await meal.locator('[data-view=recipe]').getAttribute('aria-current'),'page');
  await page.goBack();await page.locator('#mealPlanner').waitFor();
  await homeReturn.click();await home.waitFor();
  await chooseChild.click();
  await page.locator('#childNutrition').waitFor();
  assert.match(page.url(),/#child-nutrition-dashboard$/);
  await child.waitFor();await meal.waitFor({state:'hidden'});
  assert.equal(await child.locator('#childWorkspaceSections').count(),1);
  assert.equal(await child.locator('[data-view=population]').count(),0);
  assert.equal(await page.locator('#uxMode').isVisible(),false);
  assert.equal(await page.locator('#uxHelpTop').isVisible(),false);
  await page.goBack();await home.waitFor();await sidebar.waitFor({state:'hidden'});
  await page.goForward();await child.waitFor();await meal.waitFor({state:'hidden'});

  await page.goto(url+'/#batch-serving',{waitUntil:'domcontentloaded'});
  await meal.locator('[data-view=recipeBatch][aria-current=page]').waitFor();
  await page.locator('#recipeBatchPlanner').waitFor();
  await page.goto(url+'/#view=foods',{waitUntil:'domcontentloaded'});
  await meal.locator('#dataMenu[open] [data-view=foods][aria-current=page]').waitFor();
  await page.locator('#foods #sourcePanel > summary').waitFor();
  await page.goto(url+'/#sourcePanel',{waitUntil:'domcontentloaded'});
  await page.locator('#foods #sourcePanel[open]').waitFor();
  await page.goto(url+'/#recipeSourceReferences',{waitUntil:'domcontentloaded'});
  await page.locator('#guideline #recipeSourceReferences').waitFor();
  await page.goto(url+'/#view=guideline',{waitUntil:'domcontentloaded'});
  await page.locator('#guideline #guideRows').waitFor();
  await page.goto(url+'/#view=unifiedMenu',{waitUntil:'domcontentloaded'});
  await meal.locator('#uxAdvanced[open] [data-view=unifiedMenu][aria-current=page]').waitFor();

  await page.setViewportSize({width:320,height:800});
  await page.locator('#language').click();
  await page.locator('html[lang=bn]').waitFor();
  const toggle=page.locator('#npMobileMore');
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await meal.waitFor({state:'hidden'});
  await toggle.click();await meal.waitFor();
  await page.getByRole('navigation',{name:'মিল প্ল্যানার',exact:true}).waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'meal/mobile viewport overflow');
  await page.keyboard.press('Escape');await meal.waitFor({state:'hidden'});
  assert.equal(await toggle.evaluate(b=>document.activeElement===b),true);
  await toggle.click();await homeReturn.click();await home.getByRole('heading',{name:'হোম',exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'home/mobile viewport overflow');
  await chooseChild.click();
  await page.locator('#childNutrition').getByRole('heading',{name:'শিশু পুষ্টি',exact:true}).waitFor();
  await toggle.click();
  await page.getByRole('navigation',{name:'শিশু পুষ্টি',exact:true}).waitFor();
  await meal.waitFor({state:'hidden'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'child/mobile viewport overflow');
  assert.deepEqual(crashes,[]);assert.deepEqual(outside,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});

test('Premium Green: desktop and Bengali phone layout, keyboard routes, dark mode', {skip:!pw||!chrome,timeout:110000},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href),server=testServer();
 await new Promise(r=>server.once('listening',r));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:1200,height:900},serviceWorkers:'block'});
  await context.addInitScript(()=>{localStorage.setItem('np-language','en');localStorage.setItem('nutriplan-theme','light');});
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(22000);
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.locator('#home [data-go=childDashboard]').click();
  const dash=p.locator('.cn-dashboard'),hero=dash.locator('.cn-dash-hero'),cards=dash.locator('.cn-dash-card');
  await hero.getByRole('heading',{name:'Child dashboard',exact:true}).waitFor();
  assert.equal(await cards.count(),2);
  assert.deepEqual(await dash.locator(':scope > *').evaluateAll(el=>el.map(e=>e.classList[0])),['cn-dash-hero','cn-dash-choices','cn-metrics']);
  assert.equal(await hero.evaluate(e=>getComputedStyle(e).getPropertyValue('--cn-canvas').trim()),'#f7f5ec');
  assert.ok((await hero.evaluate(e=>getComputedStyle(e).backgroundImage)).includes('rgb(255, 253, 247)'));
  await p.locator('#mealWorkspaceNav').waitFor({state:'hidden'});
  if(process.env.NP_SHOTS)await dash.screenshot({path:process.env.NP_SHOTS+'/desktop.png'});
  await p.locator('#theme').click();
  assert.equal(await hero.evaluate(e=>getComputedStyle(e).getPropertyValue('--cn-canvas').trim()),'#14271f');
  if(process.env.NP_SHOTS)await dash.screenshot({path:process.env.NP_SHOTS+'/desktop-dark.png'});
  await p.locator('#theme').click();
  await p.setViewportSize({width:320,height:800});
  await p.locator('#language').click();
  await hero.getByRole('heading',{name:'শিশু ড্যাশবোর্ড',exact:true}).waitFor();
  const bounds=await cards.evaluateAll(cc=>cc.map(x=>({x:x.offsetLeft,y:x.offsetTop})));
  assert.equal(bounds[0].x,bounds[1].x);
  assert.ok(bounds[1].y>bounds[0].y,'mobile child routes must stack');
  const fits=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  assert.ok(await fits(),'child dashboard horizontally overflows');
  if(process.env.NP_SHOTS)await dash.screenshot({path:process.env.NP_SHOTS+'/mobile-bn.png'});
  const individual=dash.locator('[data-view=childNutrition]');
  await p.keyboard.press('Tab');
  await individual.focus();
  assert.equal(await individual.evaluate(el=>getComputedStyle(el,'::after').outlineStyle),'solid');
  await p.keyboard.press('Enter');
  const app=p.locator('#childNutritionApp');
  await p.locator('#childNutritionApp[data-child-mode=individual]').waitFor();
  assert.match(p.url(),/#child-nutrition$/);
  assert.ok(await fits(),'individual route horizontally overflows');
  assert.ok((await app.evaluate(e=>getComputedStyle(e).getPropertyValue('--ci-surface'))).includes('#fffdf7'));
  await p.goto(url+'/#child-nutrition-dashboard',{waitUntil:'domcontentloaded'});
  await dash.locator('[data-dash-card=group] button').click();
  await p.locator('#childNutritionApp[data-child-mode=group]').waitFor();
  assert.ok(await fits(),'group route horizontally overflows');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});

test('Mobile hybrid: isolated tabs, new meal workflow and persisted resume', {skip:!pw||!chrome,timeout:65000},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href),server=testServer();
 await new Promise(r=>server.once('listening',r));
 const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:chrome,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await context.addInitScript(()=>{if(!localStorage.getItem('np-language'))localStorage.setItem('np-language','en');});
  const p=await context.newPage();p.setDefaultTimeout(10000);
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());
  await p.goto(url);const nav=p.locator('#npMobileTabs');
  await p.locator('#home [data-go=mealPlanner]').click();
  assert.deepEqual(await nav.locator('button > span:nth-child(2)').allTextContents(),['Overview','Population','Recipes','More']);
  await nav.getByRole('button',{name:'More'}).click();
  await p.locator('#mealWorkspaceNav').waitFor({state:'visible'});
  await p.locator('#childWorkspaceNav').waitFor({state:'hidden'});
  await p.keyboard.press('Escape');
  await p.locator('#workspaceSidebar').waitFor({state:'hidden'});
  await p.getByRole('button',{name:'New plan',exact:true}).click();
  assert.match(await p.locator('.np-mobile-meal-step strong').innerText(),/Step 1\/7/);
  await p.locator('#wizName').fill('Synthetic school meal');
  await p.locator('#wizDays').fill('3');
  await p.locator('#wizStart').click();
  assert.match(await p.locator('.np-mobile-meal-step strong').innerText(),/Step 2\/7/);
  await p.locator('.np-mobile-meal-step').getByRole('button',{name:'Save draft'}).click();
  await nav.getByRole('button',{name:'More'}).click();
  await p.locator('#workspaceHome').click();
  await p.locator('#npMobileResume').waitFor();
  await p.reload();
  await p.locator('#npMobileResume').click();
  await p.locator('#population').waitFor();
  assert.match(await p.locator('.np-mobile-meal-step strong').innerText(),/Step 2\/7/);
  assert.equal(await p.locator('#wizName').inputValue(),'Synthetic school meal');
  await nav.getByRole('button',{name:'More'}).click();await p.locator('#workspaceHome').click();
  await p.locator('#home [data-go=childDashboard]').click();
  assert.deepEqual(await nav.locator('button > span:nth-child(2)').allTextContents(),['Dashboard','Individual','Group','More']);
  await nav.getByRole('button',{name:'Group',exact:true}).click();
  await p.locator('#childNutrition [data-child-mode="group"], #childNutrition[data-child-mode="group"]').waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
