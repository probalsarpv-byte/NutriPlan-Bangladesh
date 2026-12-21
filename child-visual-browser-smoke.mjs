import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const pw=process.env.PLAYWRIGHT_MODULE,bin=process.env.CHROMIUM;
test('Premium child screens and data tables: mobile, keyboard, themes and print', {skip:!pw||!bin,timeout:85000}, async()=>{
 const {chromium}=await import(pathToFileURL(pw).href);
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   const file=resolve(root,'.'+(path==='/'?'/index.html':path));
   if(!file.startsWith(root.replace(/\/$/,'')+sep))throw Error('outside root');
   const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(body);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:900},serviceWorkers:'block'});
  await page.addInitScript(()=>{if(!localStorage.getItem('np-language'))localStorage.setItem('np-language','en');});
  const url='http://127.0.0.1:'+server.address().port+'/';
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const snap=async name=>{
   const dir=process.env.NP_VISUAL_OUTPUT;
   if(dir){await mkdir(dir,{recursive:true});await page.screenshot({path:resolve(dir,name+'.png'),animations:'disabled'});}
  };
  const noPageOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'document overflow');
  const styles=(selector,prop)=>page.locator(selector).first().evaluate((el,p)=>getComputedStyle(el)[p],prop);
  await page.goto(url+'#child-nutrition-dashboard');
  const dashboard=page.locator('#cnDashboardTitle');
  const choices=page.locator('#childNutritionModeTabs');
  await dashboard.waitFor();await page.waitForFunction(()=>document.querySelector('.cn-metric strong')?.textContent==='0');
  assert.equal(await choices.getByRole('button').count(),2);
  assert.match(await styles('.cn-dash-hero','backgroundImage'),/gradient/);
  assert.match(await styles('.cn-dash-card','boxShadow'),/rgb/);
  await choices.getByRole('button',{name:'Individual',exact:true}).focus();
  assert.equal(await page.locator('.cn-dash-link:focus-visible').evaluate(el=>getComputedStyle(el,'::after').outlineStyle),'solid');
  await snap('dashboard-desktop');
  await page.locator('#language').click();await page.locator('html[lang=bn]').waitFor();
  await page.setViewportSize({width:320,height:800});await noPageOverflow();await snap('dashboard-bn-mobile');
  await page.locator('#theme').click();await page.locator('html[data-theme=dark]').waitFor();
  assert.equal(await styles('.cn-metric','backgroundColor'),'rgb(27, 45, 43)');
  await snap('dashboard-bn-dark');
  await choices.locator('[data-view=childNutrition]').click();
  await page.locator('[data-child-care]').waitFor();await noPageOverflow();await snap('individual-mobile');
  await page.goto(url+'#child-nutrition-group');
  await page.locator('[data-child-group-step=groups]').waitFor();await noPageOverflow();await snap('group-mobile');
  await page.locator('#workspaceMenuToggle').click();
  await page.locator('#childWorkspaceSections').getByRole('button',{name:/শিশুর রেসিপি/}).click();
  await page.locator('#childRecipeCalculator #recipeStudioPanel').waitFor();
  assert.equal(await page.locator('#recipeStudioPanel').count(),1);
  await noPageOverflow();
  await page.emulateMedia({media:'print'});
  assert.equal(await styles('#childNutritionApp .cn-section','boxShadow'),'none');
  await page.emulateMedia({media:'screen'});
  await page.goto(url+'#view=foods');
  const food=page.locator('#foodList .food-row').first();
  await food.waitFor();await noPageOverflow();
  await food.click();await page.locator('#detail[open] table tbody tr').first().waitFor();
  assert.equal(await styles('#detail[open] table th','display'),'table-cell');
  await page.locator('#detail[open]').press('Escape');
  await page.setViewportSize({width:1280,height:900});await page.goto(url+'#view=registry');
  await page.locator('#registryTable table th').first().waitFor();
  assert.equal(await styles('#registryTable table th','color'),'rgb(241, 249, 246)');
  assert.notEqual(await styles('#registryTable table tbody tr:nth-child(1)','backgroundColor'),await styles('#registryTable table tbody tr:nth-child(2)','backgroundColor'));
  await snap('data-tables-dark');
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
