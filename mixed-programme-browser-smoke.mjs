import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const fallback=process.env.NP_MIXED_DEPS;
const path=process.env.PLAYWRIGHT_MODULE;
const MIME={'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.txt':'text/plain'};
const sourceRecipe={name:'Synthetic cooked rice',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'as_is'}],yieldMode:'measured',
 yieldSource:'Synthetic test weighed output',cookedWeight:200};
const proof=JSON.stringify([{code:'01_0012',sourceRef:'Synthetic reviewed single ingredient',status:'reviewed',allergens:[],honey:false,addedSugar:false,ageRestricted:false,hardRoundStickyOrBones:false}]);
test('Chromium mixed Meal Planner: ages/counts, scopes, C07 evidence, reviewed transfer and restored review', {skip:!path,timeout:100000},async()=>{
 const srv=createServer(async(req,res)=>{
  try{
   const name=new URL(req.url,'http://localhost/').pathname.slice(1)||'index.html';
   const x=resolve(root,name);if(!x.startsWith(root.endsWith(sep)?root:root+sep)){res.writeHead(403).end();return;}
   const data=await readFile(x).catch(e=>fallback&&['child-recipe-library.js','child-recipe-compatibility.js'].includes(name)
    ?readFile(resolve(fallback,name)):Promise.reject(e));
   res.writeHead(200,{'content-type':MIME[extname(x)]??'application/octet-stream'}).end(data);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await (await import(pathToFileURL(path).href)).chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
  const ctx=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  await ctx.addInitScript(input=>{
   if(!localStorage.getItem('nutriplan-recipes-v3'))localStorage.setItem('nutriplan-recipes-v3',JSON.stringify([{id:'smoke-rice',recipe:input}]));
   localStorage.setItem('np-language','en');
  },sourceRecipe);
  const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.goto('http://127.0.0.1:'+srv.address().port);
  await page.locator('#home [data-go=mealPlanner]').click();
  await page.getByRole('heading',{name:'One recipe. Different portions.'}).waitFor();
  await page.waitForFunction(async()=>{const m=await import('/recipe-ui.js');return m.getRecipeProfiles()!==null&&m.getRecipeLibrary().length>0;});
  // If root has mounted this at its primary entry, exercise that exact workspace.
  // For isolated branch smoke, mount the same exported component under actual Meal Planner.
  await page.evaluate(async fixture=>{
   const h=document.querySelector('#mealPlanner');
   let el=h.querySelector('[data-qa-mixed],#mixedProgrammeWorkspace,#mixedProgrammeMount,#mixedProgramme');
   if(!el){el=document.createElement('div');el.dataset.qaMixed='';h.append(el);}
   const {mountMixedProgramme}=await import('/mixed-programme-ui.js');
   mountMixedProgramme(el,{
    onReviewedTransfer:(reviewed,options)=>{window.verifiedMixedReceipt={reviewed,plan:options.plan,source:options.source};window.verifyMixedCurrent=options.verifyCurrent;},
    providers:{vettedIngredientEvidence:(x,{reviewDate})=>({status:'vetted-for-programme',scopeSignature:x.signature,reviewDate,facts:fixture}),getInstitutionalReviewPlan:id=>window.verifiedMixedReceipt?.reviewed.programmeId===id?
     {kind:'mixed',plan:window.verifiedMixedReceipt.plan,source:window.verifiedMixedReceipt.source}:null}
   });
  },JSON.parse(proof));
  const panel=page.locator('#mealPlanner'), status=panel.getByRole('status').filter({hasText:/Cohort added|Not applied|Calculated/});
  const add=async({label,count,min,max,type='child',sex='F',breastfeeding='yes',stage='base'})=>{
   const f=panel.locator('form').filter({has:page.getByRole('button',{name:'Add direct cohort'})}).first();
   const l=k=>f.locator('[name="'+k+'"]');
   await l('type').selectOption(type);await l('name').fill(label);await l('count').fill(String(count));await l('minAge').fill(String(min));await l('maxAge').fill(String(max));
   await l('unit').selectOption(type==='child'?'months':'years');await l('sex').selectOption(sex);await l('breastfeeding').selectOption(breastfeeding);
   await l('maternal').selectOption(stage);await f.getByRole('button',{name:'Add direct cohort'}).click();
   await panel.getByRole('cell',{name:label,exact:true}).waitFor();
  };
  for(const [label,min,max,count] of [['Baby A',6,8,10],['Baby B',9,11,15],['Child C',12,23,25],['Child D',24,35,20],['Child E',36,59,30]])
   await add({label,min,max,count,breastfeeding:min>=24?'unknown':'yes'});
  await add({label:'Adult F',type:'adult',min:30,max:37,count:5});
  await add({label:'Maternal P',type:'maternal',min:27,max:32,count:2,stage:'preg2'});
  await add({label:'Maternal L',type:'maternal',min:27,max:32,count:3,stage:'lac1'});
  const cook=panel.locator('form').filter({has:page.getByRole('button',{name:'Add meal draft'})}).first();
  await cook.locator('[name=reason]').fill('Synthetic reviewed shared recipe scenario');
  await cook.locator('[name=oneRecipe]').selectOption('smoke-rice');
  for(const field of await cook.locator('fieldset').all()){
   await field.locator('[name^=grams_]').fill('20');
   if(await field.locator('[name^=facts_]').count()){
    await field.locator('[name^=facts_]').fill(proof);await field.locator('[name^=reviewSource_]').fill('Synthetic documented review');
    for(const check of await field.locator('[type=checkbox]').all())await check.check();
   }
  }
  await cook.getByRole('button',{name:'Add meal draft'}).click();
  await panel.getByRole('cell',{name:/Synthetic reviewed shared recipe scenario/}).waitFor();
  const calculate=panel.locator('form').filter({has:page.getByRole('button',{name:'Calculate mixed plan'})}).first();
  await calculate.locator('[name=pname]').fill('Synthetic mixed browser preview');await calculate.locator('[name=distinct]').check();
  await calculate.getByRole('button',{name:'Calculate mixed plan'}).click();
  await panel.getByRole('heading',{name:'Mixed plan preview'}).waitFor();
  await panel.locator('[name=approveMixed]').check();
  await panel.getByRole('button',{name:'Confirm and transfer reviewed plan'}).click();
  await page.waitForFunction(()=>window.verifiedMixedReceipt);
  const result=await page.evaluate(async()=>({receipt:window.verifiedMixedReceipt,current:await window.verifyMixedCurrent()}));
  assert.equal(result.current,true);
  assert.deepEqual(result.receipt.reviewed.groups.map(x=>x.count),[10,15,25,20,30,5,2,3]);
  assert.equal(result.receipt.source.registryRevision,null);
  const snapshot=result.receipt.plan;
  await panel.locator('[name=programmeId]').fill(snapshot.id);
  page.once('dialog',d=>d.accept());
  await panel.getByRole('button',{name:'Open saved aggregate draft'}).click();
  await panel.getByRole('heading',{name:'Re-review exact stored child portions'}).waitFor();
  assert.equal(await panel.locator('[name^=facts_renew_]').count(),5);
  assert.equal(await panel.getByRole('heading',{name:'Mixed plan preview'}).count(),0);
  assert.equal(await page.evaluate(async()=>await window.verifyMixedCurrent()),false);
  assert.deepEqual(errs,[]);
 }finally{await browser?.close();srv.closeAllConnections();srv.close();}
});
