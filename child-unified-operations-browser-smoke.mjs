import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=dirname(fileURLToPath(import.meta.url)),pw=process.env.PLAYWRIGHT_MODULE,chromium=process.env.CHROMIUM;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
test('canonical operations real entry, exact review after reload, and non-destructive child archive migration',{skip:!pw,timeout:90000},async()=>{
 const {chromium:launcher}=await import(pathToFileURL(pw).href);
 const server=createServer(async(req,res)=>{
  try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,'.'+(path==='/'?'/index.html':path));
   if(!file.startsWith(root+sep)){res.writeHead(403);return res.end();}
   res.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream');res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
 }).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 let browser;
 try{
  browser=await launcher.launch({executablePath:chromium,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:820},timezoneId:'Asia/Dhaka'});
  await context.addInitScript(()=>{localStorage.setItem('np-language','en');});
  const page=await context.newPage(),errors=[],downloads=[];
  let declineSensitive=true,sensitivePrompts=0;
  page.on('pageerror',e=>errors.push(e.message));page.on('download',d=>downloads.push(d));
  page.on('dialog',d=>{
   if(d.message().includes('sensitive, unencrypted local JSON')){sensitivePrompts++;return declineSensitive?d.dismiss():d.accept();}
   return d.accept();
  });
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.getByRole('heading',{name:'Home',exact:true}).waitFor();
  const procure=async(mode)=>{
   const [
    {dhakaDateISO},{childRecipeReviewSignature,previewChildProgramme,reviewChildProgramme},
    {mountLegacyChildArchiveMigration,transferReviewedInstitutionalOperations,reopenReviewedInstitutionalOperations,getInstitutionalReviewPlan},
    {captureChildProgrammeArchive},{newOperationsBook},{storeOperationsBook}, {mountChildProgrammeOperationsPortal}
   ]=await Promise.all(['completion-core.js','child-programme-adapter.js','child-unified-operations-ui.js','child-persistence-core.js',
    'calendar-operations-core.js','calendar-operations-store.js','calendar-operations-ui.js'].map(f=>import('./'+f)));
   const [foodState,profiles]=await Promise.all(['fct-2013.json','retention-factors.json'].map(f=>fetch('./data/'+f).then(r=>r.json())));
   const date=dhakaDateISO(),id=mode==='migrate'?'child_old_demo':'child_canonical_demo';
   const r={name:'Synthetic rice dish',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'as_is'}],yieldMode:'measured',yieldSource:'Synthetic input',cookedWeight:200};
   const g={kind:'child-cohort',id:'a',label:'Synthetic cohort',count:4,minAgeMonths:6,maxAgeMonths:8,sex:'F',breastfeeding:'yes',eligibility:'preventive_eligible',eligibilityRecordRef:'selected-reviewed-assessments'};
   const details={date,recipeId:'r',recipeSignature:childRecipeReviewSignature(r),cohortId:'a',userConfirmed:true,chokingChecked:true,texture:'mashed',allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true};
   const source={registryRevision:4,foodVersion:'browser_fixture_fct',referenceVersion:'browser_fixture_refs',screeningFrom:date,screeningTo:date};
   const plan=getInstitutionalReviewPlan(id)?.plan??{id,name:'Synthetic programme',kind:'child-programme',schema:1,groups:[g],recipes:[{id:'r',recipe:r}],dates:[date],
    meals:[{date,slot:'snack',dishes:[{recipeId:'r',allocations:[{cohortId:'a',mode:'reviewed-grams',grams:50,review:details}],buffer:0}]}]};
   const reviewed=reviewChildProgramme(foodState,profiles,plan,previewChildProgramme(foodState,profiles,plan),{confirmed:true});
   const input={foodState,profiles,plan,reviewed,source},opts={confirmed:true,verifyCurrent:()=>window.reviewIsFresh!==false};
   if(location.hash!=='#child-nutrition-group'){
    location.hash='#child-nutrition-group';
    await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error('Child Group route did not activate')),5000);document.addEventListener('nutriplan:view-changed',()=>{clearTimeout(timer);res();},{once:true});});
   }
   let portal=document.getElementById('ops-fixture-child-portal');
   if(!portal){portal=document.createElement('div');portal.id='ops-fixture-child-portal';document.getElementById('childNutrition').append(portal);}
   if(mode==='migrate'){
    const archive=captureChildProgrammeArchive(reviewed,{confirmed:true});window.originalFixture=JSON.stringify(archive);
    const host=document.createElement('div');host.id='legacy-fixture';document.querySelector('#childNutrition').append(host);
    await mountLegacyChildArchiveMigration(host,{onOpen:programmeId=>mountChildProgrammeOperationsPortal(portal,{programmeId}),ledger:{list:async()=>[{programmeId:id,dates:[date],capturedAt:archive.capturedAt}],get:async()=>archive}});
    return;
   }
   if(mode==='history'){mountChildProgrammeOperationsPortal(portal,{programmeId:id});return;}
   if(mode==='reattach'){const attached=await reopenReviewedInstitutionalOperations(input,{...opts,open:false});mountChildProgrammeOperationsPortal(portal,{programmeId:id,reviewAttachment:attached.attachment});return;}
   storeOperationsBook({...newOperationsBook('adult_unrelated','Unrelated adult programme'),generalScope:{kind:'general-5plus-v1',minAgeYears:19,maxAgeYears:70}});
   const attached=await transferReviewedInstitutionalOperations(input,{...opts,open:false});mountChildProgrammeOperationsPortal(portal,{programmeId:id,reviewAttachment:attached.attachment});
  };
  await page.evaluate(procure,'start');
  const panel=page.locator('#calendarOperations');
  await panel.getByText('Institutional programme opened in canonical Calendar Operations.',{exact:true}).waitFor();
  assert.equal(await panel.locator('#coSource').innerText().then(s=>s.includes('child_canonical_demo')),true);
  assert.match(page.url(),/#child-nutrition-group$/);
  assert.equal(await page.locator('#ops-fixture-child-portal #calendarOperations').count(),1);
  assert.equal(await panel.locator('#coBooks').isVisible(),false);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nutriplan-calendar-operations-v085')).find(x=>x.programmeId==='child_canonical_demo').transactions.length),0);
  await panel.locator('[data-reg-field=opening]').first().waitFor().catch(async e=>{console.log('register',await panel.locator('#coRegisterNotice').innerText(),await panel.locator('#coSource').innerText(),await panel.locator('#coDate').inputValue());throw e;});
  await panel.locator('[data-reg-field=opening]').first().fill('0');
  await panel.locator('[data-reg-field=purchase]').first().fill('1');
  await panel.locator('#coRegisterSave').click();
  await panel.getByText('New movements posted.',{exact:false}).waitFor();
  let records=await page.evaluate(()=>JSON.parse(localStorage.getItem('nutriplan-calendar-operations-v085')));
  assert.equal(records.find(b=>b.programmeId==='adult_unrelated').transactions.length,0);
  assert.equal(records.find(b=>b.programmeId==='child_canonical_demo').transactions.length,2);
  await page.evaluate(()=>document.querySelector('[data-view="calendarOperations"]').click());
  await panel.waitFor({state:'visible'});
  assert.match(page.url(),/#view=calendarOperations$/);
  assert.equal(await page.locator('#ops-fixture-child-portal #calendarOperations').count(),0);
  assert.equal(await panel.locator('#coBooks option[value="child_canonical_demo"]').count(),0);
  assert.equal(await panel.locator('#coBooks option[value="adult_unrelated"]').count(),1);
  assert.doesNotMatch(await panel.innerText(),/child_canonical_demo/);
  await page.reload();await panel.locator('#coBooks').waitFor({state:'attached'});
  await page.evaluate(procure,'history');
  assert.equal(await panel.locator('#coRegisterSave').isDisabled(),true);
  await page.evaluate(procure,'reattach');
  assert.equal(await panel.locator('#coRegisterSave').isEnabled(),true);
  await panel.locator('[data-reg-field=issue]').first().fill('0.1');
  await page.evaluate(()=>{window.reviewIsFresh=false;});
  await panel.locator('#coRegisterSave').click();
  await panel.getByText('Current review invalidated',{exact:false}).waitFor();
  records=await page.evaluate(()=>JSON.parse(localStorage.getItem('nutriplan-calendar-operations-v085')));
  assert.equal(records.find(b=>b.programmeId==='child_canonical_demo').transactions.length,2);
  await panel.locator('#coRegisterClear').click();
  await page.evaluate(procure,'migrate');
  const legacy=page.locator('#legacy-fixture');await legacy.getByLabel('Saved programme').selectOption('child_old_demo');
  await legacy.getByRole('button',{name:'Preview archive migration'}).click();
  await legacy.getByRole('button',{name:'Confirm historical migration'}).click();
  await legacy.getByText('Historical copy ready. Source unchanged.',{exact:true}).waitFor();
  await legacy.getByRole('button',{name:'Open historical ledger'}).click();
  await panel.getByText('Historical archive opened. Original child records unchanged.',{exact:true}).waitFor();
  assert.equal(await panel.locator('#coRegisterSave').isDisabled(),true);
  records=await page.evaluate(()=>JSON.parse(localStorage.getItem('nutriplan-calendar-operations-v085')));
  assert.equal(records.length,3);
  assert.equal(records.find(b=>b.programmeId==='child_old_demo').institutional.kind,'migrated-child');
  // Canonical standard CSV strips free text regardless of ledger history.
  await page.evaluate(()=>{window.reviewIsFresh=true;});
  await page.evaluate(procure,'reattach');
  await panel.locator('details:has(#coKind) > summary').click();
  await panel.locator('#coKind').selectOption('correction-in');
  await panel.locator('#coFood').selectOption('01_0012');
  await panel.locator('#coKg').fill('0.03');
  await panel.locator('#coNote').fill('PRIVATE-TRANSFER-NOTE synthetic test');
  await panel.locator('#coPost').click();
  await panel.getByText('Transaction posted.',{exact:false}).waitFor();
  await panel.locator('[data-co-tab=kitchen]').click();
  await panel.locator('#coDish').selectOption({index:1});
  await panel.locator('#coCooked').fill('0.22');
  await panel.locator('#coKitchenNote').fill('PRIVATE-KITCHEN-NOTE synthetic test');
  await panel.locator('#coKitchenSave').click();
  await panel.getByText('Kitchen log saved.',{exact:false}).waitFor();
  await panel.locator('[data-co-tab=summary]').click();
  async function readDownload(selector){
   const pending=page.waitForEvent('download');await panel.locator(selector).click();
   return readFile(await (await pending).path(),'utf8');
  }
  const stockCSV=await readDownload('#coTransactionsCSV'),kitchenCSV=await readDownload('#coKitchenCSV');
  assert.doesNotMatch(stockCSV,/PRIVATE/);
  assert.doesNotMatch(kitchenCSV,/PRIVATE|scientific_assumptions/);
  assert.ok(!stockCSV.trim().split(String.fromCharCode(10))[0].split(',').some(x=>x.trim().replaceAll('"','')==='note'));
  assert.ok(!kitchenCSV.trim().split(String.fromCharCode(10))[0].split(',').some(x=>x.trim().replaceAll('"','')==='note'));
  const n=downloads.length;
  await panel.locator('#coBackup').click();
  await panel.getByText('Full backup not downloaded.',{exact:false}).waitFor();
  assert.equal(downloads.length,n);
  assert.equal(sensitivePrompts,1);
  declineSensitive=false;
  const backup=JSON.parse(await readDownload('#coBackup'));
  assert.equal(sensitivePrompts,2);
  assert.match(backup.transactions.at(-1).note,/PRIVATE-TRANSFER-NOTE/);
  assert.match(backup.services.at(-1).note,/PRIVATE-KITCHEN-NOTE/);
  assert.ok(backup.institutional.reviews[0].plan.groups.length>0);
  assert.deepEqual(errors,[]);
 }finally{
  if(browser)await browser.close();
  server.closeAllConnections();
  await new Promise(r=>server.close(r));
 }
});
