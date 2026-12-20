import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const root=resolve(process.env.NP_APP_DIR??'.');
const server=createServer(async(req,res)=>{
 try{const rel=new URL(req.url,'http://127.0.0.1').pathname.replace(/^\//,'')||'index.html',file=resolve(root,rel);
 if(!file.startsWith(root+'/'))throw Error('bad path');
 const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.txt':'text/plain'};
 const content=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(content);}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.setDefaultTimeout(10000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/#recipe-studio',{waitUntil:'domcontentloaded',timeout:15000});
 const deadline=Date.now()+15000;
 for(;;){const ready=await page.evaluate(async()=>{const [{getFoodState},{getRecipeProfiles}]=await Promise.all([import('./app.js'),import('./recipe-ui.js')]);return getFoodState().foods.length===381&&!!getRecipeProfiles();});
 if(ready)break;if(Date.now()>deadline)throw Error('FCT / cooking references never initialized: '+errors.join('; '));await new Promise(r=>setTimeout(r,200));}
 console.log('FCT and retention references loaded');
 const library=page.locator('#canonicalChildRecipeSources');
 await library.locator('details').first().locator('summary').first().click();
 console.log('Recipe library opened');
 await library.getByRole('heading',{name:/ডিম খিচুড়ি|Egg khichuri/i}).waitFor();
 assert.match(await library.innerText(),/576|৫৭৬/);
 assert.match(await library.innerText(),/11_0001/);
 await library.locator('select').selectOption('egg-suji');
 assert.match(await library.innerText(),/180|১৮০/);
 await library.getByRole('button',{name:/Open a copy|কপি খুলুন/i}).click();
 assert.match(await page.locator('#recipeName').inputValue(),/Egg suji|ডিম সুজি/i);
 let cfg=await page.evaluate(async()=>{const {getRecipeConfig}=await import('./recipe-ui.js');return getRecipeConfig();});
 assert.equal(cfg.yieldMode,'factor');assert.equal(cfg.ingredients.length,7);
 await page.locator('[data-line="0"] [data-r="grams"]').fill('45');
 cfg=await page.evaluate(async()=>{const {getRecipeConfig}=await import('./recipe-ui.js');return getRecipeConfig();});
 assert.equal(cfg.yieldMode,'none');
 assert.equal(await library.locator('select option').count(),11);
 await library.locator('select').selectOption('sago-potato-fritters');
 assert.match(await library.innerText(),/245|২৪৫/);
 await library.locator('select').selectOption('ready-to-eat-mix');
 assert.match(await library.innerText(),/80\/20\/20|৮০\/২০\/২০/);
 await library.locator('select').selectOption('pumpkin-soup');
 assert.match(await library.innerText(),/398|৩৯৮/);
 assert.match(await library.innerText(),/চাল|chicken/i);
 assert.equal(await library.getByRole('button',{name:/Open a copy|কপি খুলুন/i}).count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS Mobile guideline calculation, Food IDs, editable copy, stale yield blocked and conflict formula stays non-importable.');
}finally{await browser.close();server.closeAllConnections();server.close();}
