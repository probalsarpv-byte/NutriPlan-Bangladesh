import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('.',import.meta.url)).replace(/\/$/,'');
const runner=process.env.PLAYWRIGHT_MODULE,bin=process.env.CHROMIUM;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};

test('Child recipes use the original calculator and feed group planning without overwriting a general recipe', {skip:!runner||!bin,timeout:90000},async()=>{
 const {chromium}=await import(pathToFileURL(runner));
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost'),path=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
   if(!path.startsWith(root+sep))throw Error('Invalid static-file path');
   res.writeHead(200,{'Content-Type':types[extname(path)]??'text/plain'}).end(await readFile(path));
  }catch{res.writeHead(404).end();}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 let browser;
 try{
  browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1200,height:860}});
  await page.addInitScript(()=>localStorage.setItem('np-language','en'));
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  const jump=hash=>page.goto('http://127.0.0.1:'+server.address().port+'/'+hash);
  await jump('#recipe-studio');
  await page.locator('#recipeStudioPanel').waitFor();
  await page.waitForFunction(async()=>!!(await import('./recipe-ui.js')).getRecipeProfiles()&&
   (await import('./app.js')).getFoodState().foods.some(f=>f.code==='01_0037'));
  const editor=page.locator('#recipeStudioPanel');
  await editor.locator('#recipeName').fill('Regression general rice');
  await editor.locator('#recipeSearch').fill('01_0037');
  await editor.locator('[data-recipe-add="01_0037"]').click();
  await editor.locator('[data-r=grams]').fill('87');
  await editor.locator('#recipeSave').click();
  const rows=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nutriplan-recipes-v3')??'[]'));
  const [old]=await rows();
  assert.equal(old.recipe.ingredients[0].grams,87);
  assert.equal(old.recipe.childRecipeCandidate,undefined);
  await page.locator('#workspaceHome').click();
  await page.locator('#home [data-go=childDashboard],#home [data-go=childNutrition]').first().click();
  await page.locator('#childNutritionModeTabs').getByRole('button',{name:/group/i}).click();
  await page.locator('#childWorkspaceSections').getByRole('button',{name:/child recipes/i}).click();
  await page.locator('#childRecipeCalculator #recipeStudioPanel').waitFor();
  assert.equal(await page.locator('#recipeStudioPanel').count(),1);
  assert.equal(await page.locator('#recipe #recipeStudioPanel').count(),0);
  assert.equal(await editor.locator('#recipeName').inputValue(),'Regression general rice');
  await editor.locator('#recipeName').fill('Regression child rice');
  await editor.locator('[data-r=grams]').fill('95');
  await editor.locator('#recipeSave').click();
  let saved=await rows();
  assert.deepEqual(saved.find(x=>x.id===old.id),old);
  const candidate=saved.find(x=>x.recipe.name==='Regression child rice');
  assert.ok(candidate?.recipe.childRecipeCandidate);
  assert.equal(candidate.recipe.ingredients[0].grams,95);
  const guideline=page.locator('#childNutritionApp details').filter({has:page.locator('option[value=egg-suji]')});
  if(!await guideline.evaluate(el=>el.open))await guideline.locator('summary').click();
  await page.getByRole('button',{name:'Open draft and map missing ingredients'}).click();
  await editor.locator('#recipeSave').click();
  assert.equal((await rows()).some(x=>x.recipe.guidelineReference?.id==='egg-khichuri'),false);
  await guideline.locator('select').first().selectOption('egg-suji');
  await page.getByRole('button',{name:'Use this recipe in the child calculator'}).click();
  assert.equal(await editor.locator('[data-r=code]').count()>1,true);
  await editor.locator('#recipeSave').click();
  saved=await rows();
  const source=saved.find(x=>x.recipe.guidelineReference?.id==='egg-suji');
  assert.ok(source?.recipe.childRecipeCandidate);
  assert.ok(source.recipe.guidelineReference.sourceURL.startsWith('https://'));
  await page.getByRole('button',{name:'Continue to group meals'}).click();
  assert.equal(await page.locator('#childRecipeCalculator').count(),0);
  await page.locator('#childGroupMenuWorkspace').waitFor();
  const ids=await page.locator('#childGroupMenuWorkspace [name=recipe] option,#childGroupMenuWorkspace option[value^="recipe:"]').evaluateAll(xs=>xs.map(x=>x.value));
  assert.ok(ids.includes('recipe:'+candidate.id));
  assert.ok(ids.includes('recipe:'+source.id));
  await jump('#recipe-studio');
  await page.locator('#recipe #recipeStudioPanel').waitFor();
  assert.equal(await page.locator('#recipeStudioPanel').count(),1);
  assert.deepEqual(errors,[]);
 }finally{
  await browser?.close();
  await new Promise(ok=>server.close(ok));
 }
});
