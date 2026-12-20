import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const root=new URL('./',import.meta.url), pw=process.env.PLAYWRIGHT_MODULE;
test('Restricted planner workspaces and inert historical child programme reopen', {skip:!pw||!process.env.CHROMIUM,timeout:40000},async()=>{
 const srv=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   if(path==='/'){
    res.setHeader('Content-Type','text/html');
    res.end(await readFile(new URL('index.html',root)));return;
   }
   const file=new URL('.'+path,root);if(!file.href.startsWith(root.href))throw Error();
   res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(await readFile(file));
  }catch{res.statusCode=404;res.end();}
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 let browser;
 try{
  const {chromium}=await import(pathToFileURL(pw).href);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(8000);page.on("pageerror",e=>console.error(e.message));
  await page.goto('http://127.0.0.1:'+srv.address().port);
  await page.evaluate(async()=>{
   const {mountMixedProgramme}=await import('./mixed-programme-ui.js');
   const cohorts=[{id:'example',type:'child',label:'Historical child cohort',count:4,age:{min:12,max:12,unit:'months'}}];
   const providers={getRecipeLibrary:()=>[],getInstitutionalReviewPlan:async id=>({kind:'mixed',plan:{id,cohorts,meals:[],recipes:[]}}),
    openChildStore:async()=>{window.childStoreOpened=true;throw Error('Must not open registry for historical archive');}};
   for(const [id,cohortPolicy] of [['qaAdultPolicy','adult-only'],['qaChildPolicy','under-five-only']]){
    const el=document.createElement('main');el.id=id;document.body.prepend(el);mountMixedProgramme(el,{cohortPolicy,providers,lang:'en'});
   }
  });
  const adult=page.locator('#qaAdultPolicy'),child=page.locator('#qaChildPolicy');
  await adult.getByRole('button',{name:'Add direct cohort'}).waitFor();
  assert.equal(await adult.locator('select[name=type] option[value=child]').count(),0);
  assert.equal(await adult.getByRole('button',{name:'Read screened cohort totals'}).count(),0);
  assert.deepEqual(await child.locator('select[name=type] option').evaluateAll(xs=>xs.map(x=>x.value)),['child']);
  assert.equal(await child.getByRole('button',{name:'Use saved adult/maternal Population groups'}).count(),0);
  const inject=async(panel,age)=>{
   const f=panel.locator('form').filter({has:page.getByRole('button',{name:'Add direct cohort'})});
   await f.evaluate((el,age)=>{
    el.elements.name.value='Disallowed test';
    el.elements.count.value='1';el.elements.minAge.value=String(age);el.elements.maxAge.value=String(age);
    el.dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true}));
   },age);
  };
  await inject(adult,4);
  await adult.getByRole('status').filter({hasText:'Child cohorts belong in Child Nutrition'}).waitFor();
  await inject(child,60);
  await child.getByRole('status').filter({hasText:'Select a child cohort under five years'}).waitFor();
  await adult.locator('[name=programmeId]').fill('mixed_archived');
  await adult.getByRole('button',{name:'Open saved aggregate draft'}).click();
  await adult.getByText(/outside General Meal Planner/).waitFor();
  assert.equal(await adult.getByText('Historical child cohort',{exact:true}).count(),0);
  assert.equal(await adult.locator('[name^=facts_renew_]').count(),0);
  assert.equal(await adult.getByRole('button',{name:'Use this aggregate draft as a new programme'}).count(),0);
  assert.equal(await page.evaluate(()=>Boolean(window.childStoreOpened)),false);
 }finally{await browser?.close();srv.closeAllConnections();srv.close();}
});
