import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=dirname(fileURLToPath(import.meta.url));
const chromium=process.env.CHROMIUM,pw=process.env.PLAYWRIGHT_MODULE;
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><main id="app"></main><script type="module">
import {mountChildGroupMenu} from '/child-group-menu-ui.js';
const state=await fetch('/data/fct-2013.json').then(r=>r.json());
const profiles=await fetch('/data/retention-factors.json').then(r=>r.json());
const saved=[{id:'manual-rice',recipe:{name:'Manual rice',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'unadjusted'}],yieldMode:'measured',cookedWeight:200}}];
const menu=mountChildGroupMenu(document.querySelector('#app'),{language:new URLSearchParams(location.search).get('lang')??'en',
 getFoodState:()=>state,getRecipeProfiles:()=>profiles,getRecipeLibrary:()=>saved});
window.groupMenuForTest=menu;
</script>`;
test('mobile child group menu actual module uses local exact food choices without redirect or data writes',{skip:!pw||!chromium,timeout:90000},async()=>{
 const {chromium:launcher}=await import(pathToFileURL(pw).href);
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   if(path==='/'){
    res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);
   }
   const file=resolve(root,'.'+path);
   if(!file.startsWith(root+sep)){res.writeHead(403);return res.end();}
   res.setHeader('Content-Type',extname(file)==='.js'?'text/javascript':'application/json');res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
 }).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 let browser;
 try{
  browser=await launcher.launch({executablePath:chromium,args:['--no-sandbox']});
  const ctx=await browser.newContext({viewport:{width:390,height:840}});
  const p=await ctx.newPage(),external=[],errors=[];
  const url='http://127.0.0.1:'+server.address().port;
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(url))external.push(r.url());});
  await p.goto(url+'/');
  await p.getByRole('heading',{name:'Child group meal planner'}).waitFor();
  async function addGroup(band,count,bf=null){
   await p.getByLabel('Age band',{exact:true}).selectOption(band);
   await p.getByLabel('Number of children',{exact:true}).fill(String(count));
   if(bf)await p.getByLabel('Shared breastfeeding status',{exact:true}).selectOption(bf);
   await p.getByRole('button',{name:'Add group',exact:true}).click();
  }
  await addGroup('6-8',3,'yes');await addGroup('24-35',2);
  await p.getByRole('button',{name:'Show example menus by age group',exact:true}).click();
  const examples=p.locator('[data-child-group-protocol-examples]');
  assert.equal(await examples.locator('table').count(),2);
  await examples.getByText('Preparation for this age',{exact:true}).first().waitFor();
  assert.equal(await p.getByLabel('Start date',{exact:true}).isVisible(),false);
  assert.equal(await p.evaluate(()=>window.groupMenuForTest.hasDraft()),true);
  await p.getByRole('button',{name:'Use a recipe in the group menu',exact:true}).click();
  await p.getByLabel('Start date',{exact:true}).fill('2026-12-26');
  async function addDish(group,grams,texture,day=1,src='food:01_0037'){
   await p.getByLabel('Group',{exact:true}).selectOption(group);
   await p.getByLabel('Plan day',{exact:true}).selectOption(String(day));
   await p.getByLabel('Food or saved recipe',{exact:true}).selectOption(src);
   await p.getByLabel('Edible final grams per child',{exact:true}).fill(String(grams));
   await p.getByLabel('Reviewed texture',{exact:true}).selectOption(texture);
   await p.getByRole('checkbox',{name:/^I checked this exact portion/}).check();
   await p.getByRole('button',{name:'Add food to menu',exact:true}).click();
  }
  await p.getByLabel('Group',{exact:true}).selectOption('group_1');
  assert.equal(await p.getByLabel('Food or saved recipe',{exact:true}).locator('option[value="guideline:egg-suji"]').count(),0);
  await p.getByLabel('Group',{exact:true}).selectOption('group_2');
  assert.equal(await p.getByLabel('Food or saved recipe',{exact:true}).locator('option[value="guideline:egg-suji"]').count(),1);
  assert.equal(await p.getByLabel('Food or saved recipe',{exact:true}).locator('option[value="recipe:manual-rice"]').count(),1);
  await addDish('group_1',50,'mashed');await addDish('group_2',80,'reviewed-family');await addDish('group_2',20,'mashed',7,'recipe:manual-rice');
  await p.getByRole('button',{name:'Calculate group meal plan',exact:true}).click();
  await p.getByRole('status').getByText(/^Confirm the group counts/).waitFor();
  await p.getByRole('checkbox',{name:/^I checked distinct counts/}).check();
  await p.getByRole('button',{name:'Calculate group meal plan',exact:true}).click();
  await p.getByRole('heading',{name:'Batch & Serving',exact:true}).waitFor();
  await p.getByRole('heading',{name:'2027-01-01',exact:true}).waitFor();
  await p.getByRole('cell',{name:'150',exact:true}).waitFor();await p.getByRole('cell',{name:'160',exact:true}).waitFor();
  await p.getByRole('button',{name:'Next: Cooking & Serving',exact:true}).click();
  await p.getByRole('heading',{name:'Planned production by dish',exact:true}).waitFor();
  await p.getByRole('cell',{name:'0.31',exact:true}).first().waitFor();
  assert.equal(await p.getByRole('button',{name:'Open child programme operations',exact:true}).isDisabled(),true);
  await p.getByRole('button',{name:'Next: Calendar procurement & budget',exact:true}).click();
  await p.getByRole('heading',{name:'Calendar procurement and budget',exact:true}).waitFor();
  await p.getByRole('cell',{name:'01_0037',exact:true}).waitFor();
  assert.equal(await p.getByRole('button',{name:'Review and open shared child operations',exact:true}).count(),0);
  await p.getByLabel('Procurement start',{exact:true}).fill('2027-01-01');
  await p.getByLabel(/rice.*BDT\/kg/i).fill('100');
  await p.getByLabel('Optional period budget (BDT)',{exact:true}).fill('10');
  await p.getByRole('button',{name:'Calculate cost and budget',exact:true}).click();
  await p.getByText('Full planned cost (BDT): 2',{exact:true}).waitFor();
  await p.getByText('Budget balance (BDT): 8',{exact:true}).waitFor();
  await p.evaluate(()=>window.groupMenuForTest.showStep('menu'));
  await p.getByLabel('Start date',{exact:true}).fill('2026-12-27');
  await p.evaluate(()=>window.groupMenuForTest.showStep('batch'));
  await p.getByText(/modified plans must be recalculated/).waitFor();
  await p.evaluate(()=>window.groupMenuForTest.showStep('menu'));
  assert.equal(await p.getByRole('checkbox',{name:/^I checked distinct counts/}).isChecked(),false);
  assert.equal(p.url(),url+'/');
  const storage=await p.evaluate(async()=>[localStorage.length,sessionStorage.length,(await indexedDB.databases()).length]);
  assert.deepEqual(storage,[0,0,0]);
  await p.goto(url+'/?lang=bn');
  await p.getByRole('heading',{name:'শিশুদের দলভিত্তিক খাবার পরিকল্পনা',exact:true}).waitFor();
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 }finally{
  if(browser)await browser.close();
  server.closeAllConnections();
  await new Promise(r=>server.close(r));
 }
});
