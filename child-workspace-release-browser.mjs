import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {test} from 'node:test';
const runner=process.env.PLAYWRIGHT_MODULE,bin=process.env.CHROMIUM;
const root=fileURLToPath(new URL('.',import.meta.url)).replace(/\/$/,'');
const type={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'};
test('workspace separation and saved age-eligible IYCF through the real app', {skip:!runner||!bin,timeout:125000},async()=>{
 const {chromium}=await import(pathToFileURL(runner));
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://127.0.0.1').pathname;
   const f=resolve(root,'.'+(path==='/'?'/index.html':path));
   if(!f.startsWith(root+sep))throw Error('Unexpected URL');
   const body=await readFile(f);res.writeHead(200,{'Content-Type':type[extname(f)]??'text/plain'}).end(body);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:870}});
  page.setDefaultTimeout(18000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url='http://127.0.0.1:'+server.address().port;
  await page.goto(url);
  assert.equal(await page.locator('#home .workspace-choices button').count(),2);
  assert.equal(await page.locator('#workspaceSidebar').isVisible(),false);
  await page.locator('#home [data-go="mealPlanner"]').click();
  await page.locator('#mealWorkspaceNav').waitFor();
  assert.equal(await page.locator('#childWorkspaceNav').isVisible(),false);
  await page.locator('#workspaceHome').click();
  const ids=await page.evaluate(async()=>{
   const {openChildStore}=await import('./child-storage.js'),{childToday}=await import('./child-age-core.js');
   const db=await openChildStore(),list=[];
   let store=await db.read();
   for(const [days,w,h] of [[100,6,59],[415,9.2,76],[1090,13,95]]){
    const birth=new Date();birth.setDate(birth.getDate()-days);const dateOfBirth=childToday(birth);
    store=await db.register({sex:'f',dateOfBirth},store.revision);
    const childId=store.createdId,assessmentDate=childToday();
    store=await db.recordAssessment({childId,assessmentDate,dateOfBirth,sex:'f',oedema:'no',breastFeeding:days===1090?'no':'yes',weightKg:w,heightCm:h,position:days>730?'height':'length',muacMm:days>182?144:null,context:{dangerSigns:'no',medicalComplication:'no'}},store.revision);
    list.push({childId,visitId:store.createdId});
   }
   db.close();return list;
  });
  const child=page.locator('#childNutritionApp'),nav=page.locator('#childWorkspaceSections');
  const button=(name)=>nav.getByRole('button',{name,exact:true});
  await page.locator('#home [data-go="childNutrition"]').click();
  await child.getByRole('button',{name:/Add new child|নতুন শিশু যোগ করুন/}).waitFor();
  assert.equal(await page.locator('#mealWorkspaceNav').isVisible(),false);
  assert.equal(await child.locator('nav[aria-label="Local child care steps"]').count(),0);
  const enter=async(id)=>{
   await button(/Growth assessment|বৃদ্ধির মূল্যায়ন/).click();
   await child.locator('select[name=picker]').selectOption(id);
  };
  const feeding=()=>button(/IYCF & feeding|আইওয়াইসিএফ ও খাওয়ানো/);
  await enter(ids[0].childId);await feeding().click();
  assert.equal(await child.locator('select[name="8"]').count(),0);
  assert.equal(await child.locator('select[name="4"]').count(),1);
  await enter(ids[1].childId);await feeding().click();
  await child.locator('select[name="4"]').selectOption('1');
  await child.locator('select[name="8"]').selectOption('3');
  await child.locator('select[name="7L"]').selectOption('1');
  await child.locator('input[name=recallConfirmed]').check();
  await child.getByRole('button',{name:/Analyse feeding|খাওয়ানোর তথ্য বিশ্লেষণ/}).click();
  await child.getByRole('heading',{name:/Feeding assessment result|খাওয়ানোর মূল্যায়নের ফল/}).waitFor();
  const afterAnalyse=await page.evaluate(async id=>{const {openChildStore}=await import('./child-storage.js');const db=await openChildStore();const result=(await db.read()).assessments.find(x=>x.id===id).recall;db.close();return result;},ids[1].visitId);
  assert.equal(afterAnalyse,null);
  assert.equal(await child.locator('a[href*="who.int"]').count(),0);
  await child.getByRole('button',{name:/Save feeding assessment|খাওয়ানোর মূল্যায়ন সেভ করুন/}).click();
  await child.getByText(/Feeding assessment saved to this visit|এই সাক্ষাতে খাওয়ানোর মূল্যায়ন সেভ হয়েছে/).waitFor();
  const saved=await page.evaluate(async id=>{const {openChildStore}=await import('./child-storage.js');const db=await openChildStore();const result=(await db.read()).assessments.find(x=>x.id===id).recall;db.close();return result;},ids[1].visitId);
  assert.equal(saved.responses['7L'],1);
  await enter(ids[2].childId);
  assert.equal(await feeding().count(),0);
  await button(/Dietary analysis|খাদ্য বিশ্লেষণ/).click();
  await child.locator('[data-child-diet-workspace]').waitFor();
  assert.equal(await child.locator('select[name="recallConfirmed"]').count(),0);
  await button(/Individual reports|শিশুর রিপোর্ট/).click();
  await child.getByRole('heading',{name:/Integrated child nutrition report|শিশুর সমন্বিত পুষ্টি রিপোর্ট/}).first().waitFor();
  await page.evaluate(()=>{window.print=()=>{document.body.dataset.childReportPrinted='yes';};});
  page.once('dialog',d=>d.accept());
  await child.getByRole('button',{name:/Print integrated report|সমন্বিত রিপোর্ট প্রিন্ট করুন/}).click();
  await page.locator('body[data-child-report-printed=yes]').waitFor();
  await button(/Nutrient references|পুষ্টি রেফারেন্স/).click();
  await child.locator('a[href*="9789240018389"]').first().waitFor();
  await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active,null,{timeout:25000});
  await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.context().setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
  await child.getByRole('button',{name:/Add new child|নতুন শিশু যোগ করুন/}).waitFor();
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
