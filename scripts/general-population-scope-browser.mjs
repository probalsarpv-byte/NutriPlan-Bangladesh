import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {test} from 'node:test';
import {GROUP_KEYS} from '../guideline-core.js';

const pw=process.env.PLAYWRIGHT_MODULE,bin=process.env.CHROMIUM,root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain'};
const heritage={groups:[{label:'Original spanning group',count:7,minAge:4,maxAge:6,sex:'mixed',stage:'base',energy:1200,energyMode:'custom'},
 {label:'Original 5+ group',count:9,minAge:7,maxAge:9,sex:'mixed',stage:'base',energy:1600,energyMode:'custom'}],coverage:100,overrides:{},meal:'Old day plan'};
const storedKey='nutriplan-population-v2', archiveKey='nutriplan-population-historical-under-five-v1';
const csv=age=>Buffer.from(GROUP_KEYS.join(',')+'\n'+GROUP_KEYS.map(k=>({label:'CSV group '+age,minAge:age,maxAge:age,sex:'mixed',count:7,stage:'base',menarche:'unknown',energy:1200,energyMode:'custom'}[k]??'')).join(',')+'\n');

test('real Meal Planner population permits preschool cohorts, blocks under-three authoring/CSV, and preserves all historical rows', {skip:!pw||!bin,timeout:120000},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href);
 const server=createServer(async(req,res)=>{try{
   const pathname=new URL(req.url,'http://127.0.0.1').pathname,path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
   if(!path.startsWith(root+sep))throw Error('Invalid path');
   res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 let b;
 try{
  b=await chromium.launch({executablePath:bin,args:['--no-sandbox']});
  const ctx=await b.newContext({viewport:{width:1250,height:850},serviceWorkers:'block'});
  await ctx.addInitScript(({legacy,key})=>{localStorage.setItem('np-language','en');if(!localStorage.getItem(key))localStorage.setItem(key,legacy);},{key:storedKey,legacy:JSON.stringify(heritage)});
  const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  const enter=async()=>{await p.goto(base);await p.locator('button[data-go=mealPlanner]').first().click();await p.locator('button[data-view=population]').first().click();};
  await enter();
  const panel=p.locator('[data-general-population-archive]');
  await panel.getByText(/This saved younger-child population is historical/).waitFor();
  assert.equal(await panel.getByText('Original spanning group',{exact:true}).count(),0);
  assert.equal(await p.locator('#popCalc').isVisible(),false);
  assert.ok(await p.evaluate(key=>localStorage.getItem(key),storedKey));
  assert.match(await p.evaluate(async()=>{try{(await import('/guideline-ui.js')).getPopulationConfig();return '';}catch(e){return e.message;}}),/historical/);
  await panel.getByRole('button',{name:/Start a separate 3\+ draft/}).click();
  await p.locator('#popCalc').waitFor();
  const age=p.locator('[data-pop-category]').first();
  assert.deepEqual(await age.locator('option').evaluateAll(es=>es.slice(0,2).map(e=>e.value)),['3-5','5-6']);
  assert.equal(await p.locator('[data-g=minAge]').first().getAttribute('min'),'3');
  await age.selectOption('3-5');
  assert.equal(await p.locator('[data-g=minAge]').first().inputValue(),'3');
  assert.equal(await p.locator('[data-g=maxAge]').first().inputValue(),'5');
  await age.selectOption('custom');
  await p.locator('[data-g=minAge]').first().fill('2');
  await p.locator('#popCalc').click();
  assert.match(await p.locator('#popStatus').textContent(),/Use Child Nutrition/);
  const sections=p.locator('#population details').filter({has:p.locator('#popFile')});
  if(!await p.locator('#popImport').isVisible())await sections.first().locator('summary').first().click();
  await p.locator('#popFile').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:csv(2)});
  await p.locator('#popImport').click();
  await p.waitForFunction(()=>document.querySelector('#popStatus').textContent.includes('Use Child Nutrition'));
  await p.locator('#popFile').setInputFiles({name:'age3.csv',mimeType:'text/csv',buffer:csv(3)});
  await p.locator('#popImport').click();
  await p.waitForFunction(()=>document.querySelector('#popGroups [data-g="label"]').value==='CSV group 3');
  assert.equal(await p.locator('[data-g=minAge]').first().inputValue(),'3');
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),archiveKey),[JSON.stringify(heritage)]);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),storedKey),JSON.stringify(heritage));
  await p.locator('#popCalc').click();
  await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).groups[0].minAge===3,storedKey);
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),archiveKey),[JSON.stringify(heritage)]);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.querySelector('#popGroups [data-g=minAge]')?.value==='3');
  assert.equal(await p.locator('#popCalc').isVisible(),true);
  await p.goto(base+'/#view=unifiedMenu');
  await p.locator('#umGroups').getByText('CSV group 3',{exact:true}).waitFor({state:'attached'});
  assert.match(await p.locator('#umGroups').textContent(),/3–3/);

  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).generalScope,storedKey),'general-3plus-v2');
  await p.goto(base+'/#child-nutrition-dashboard');
  await p.locator('.cn-dash-card[data-dash-card=group] button').click();
  await p.locator('#childNutritionApp[data-child-mode=group]').waitFor();
  assert.match(await p.locator('#childNutritionApp').innerText(),/36[–-]59|36 to 59|৩৬[–-]৫৯/);
  assert.deepEqual(errors,[]);await ctx.close();
 }finally{await b?.close();await new Promise(r=>server.close(r));}
});
