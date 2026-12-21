import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=resolve(process.env.NP_APP??fileURLToPath(new URL('..',import.meta.url)));
const pw=process.env.PLAYWRIGHT_MODULE, bin=process.env.CHROMIUM;
const type={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain'};
const adultId='scope_audit_general',childId='child_scope_audit_current',historicId='child_scope_audit_historical';

async function seedBooks(page){
 return page.evaluate(async ids=>{
  const [{childToday},{newOperationsBook},{storeOperationsBook,OPS_KEY},{childRecipeReviewSignature,previewChildProgramme,reviewChildProgramme},
   {prepareChildInstitutionalReview,saveInstitutionalReview,previewChildArchiveMigration,confirmChildArchiveMigration},
   {openChildProgrammeLedger}]=await Promise.all(['child-age-core.js','calendar-operations-core.js','calendar-operations-store.js',
   'child-programme-adapter.js','child-unified-operations-core.js','child-persistence-core.js'].map(x=>import('/'+x)));
  const [foodState,profiles]=await Promise.all(['fct-2013.json','retention-factors.json'].map(f=>fetch('/data/'+f).then(x=>x.json())));
  const date=childToday();
  const recipe={name:'Synthetic rice portion',ingredients:[{code:'01_0037',grams:180,basis:'edible',mode:'as_is'}],yieldMode:'measured',cookedWeight:180};
  const group={kind:'child-cohort',id:'cohort_audit',label:'Synthetic child group',count:4,minAgeMonths:6,maxAgeMonths:8,sex:'F',
   breastfeeding:'yes',eligibility:'preventive_eligible',eligibilityRecordRef:'selected-reviewed-assessments'};
  const review={date,recipeId:'r',recipeSignature:childRecipeReviewSignature(recipe),cohortId:group.id,userConfirmed:true,chokingChecked:true,
   texture:'mashed',allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true};
  const plan=id=>({id,name:id,kind:'child-programme',schema:1,groups:[group],recipes:[{id:'r',recipe}],dates:[date],
   meals:[{date,slot:'snack',dishes:[{recipeId:'r',allocations:[{cohortId:group.id,mode:'reviewed-grams',grams:35,review}],buffer:0}]}]});
  const approved=p=>reviewChildProgramme(foodState,profiles,p,previewChildProgramme(foodState,profiles,p),{confirmed:true});
  storeOperationsBook({...newOperationsBook(ids.adult,'Synthetic general ledger'),generalScope:{kind:'general-5plus-v1',minAgeYears:5,maxAgeYears:65}});
  const p=plan(ids.child),source={registryRevision:4,foodVersion:'synthetic_fct',referenceVersion:'synthetic_refs',screeningFrom:date,screeningTo:date};
  await saveInstitutionalReview(prepareChildInstitutionalReview({foodState,profiles,plan:p,reviewed:approved(p),source}),{confirmed:true,verifyCurrent:()=>true});
  const b=await openChildProgrammeLedger();
  try{
   await b.saveReviewed(approved(plan(ids.history)),{confirmed:true});
   const a=await b.get(ids.history);
   await confirmChildArchiveMigration(previewChildArchiveMigration(a),{confirmed:true,readOriginal:id=>b.get(id)});
  }finally {b.close();}
  return localStorage.getItem(OPS_KEY);
 },{adult:adultId,child:childId,history:historicId});
}
async function runApp(work,viewport={width:1200,height:850}){
 const {chromium}=await import(pathToFileURL(pw).href);
 const srv=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname,f=resolve(root,'.'+(path==='/'?'/index.html':path));
   if(!f.startsWith(root+sep)){res.writeHead(403).end();return;}
   const bytes=await readFile(f);res.writeHead(200,{'Content-Type':type[extname(f)]??'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
  }catch{res.writeHead(404).end();}
 }).listen(0,'127.0.0.1');
 await new Promise(r=>srv.once('listening',r));
 const url='http://127.0.0.1:'+srv.address().port;
 const browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const ctx=await browser.newContext({viewport,timezoneId:'Asia/Dhaka',serviceWorkers:'block'});
  await ctx.addInitScript(()=>localStorage.setItem('np-language','en'));
  const p=await ctx.newPage(),errors=[],outside=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(url+'/'))outside.push(r.url());});
  p.setDefaultTimeout(15000);
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#home').waitFor();
  await work(p,url);
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 }finally{await browser.close();srv.closeAllConnections();await new Promise(r=>srv.close(r));}
}
test('Child individual and group are separate primary modes with deep links and no individual controls in group', {skip:!pw||!bin,timeout:90000},()=>runApp(async(p,url)=>{
 await p.locator('#home [data-go=childDashboard]').click();
 assert.match(p.url(),/#child-nutrition-dashboard$/);
 const side=p.locator('#childWorkspaceSections'),switches=p.locator('#childNutritionModeTabs');
 const goGroup=side.locator('[data-view=childGroup]'),goIndividual=side.locator('[data-view=childNutrition]');
 assert.deepEqual(await switches.locator('button').allTextContents(),['Individual','Group Child Nutrition']);
 assert.equal(await side.getByRole('button',{name:'Growth assessment',exact:true}).count(),0);
 assert.equal(await side.getByRole('button',{name:/Create age groups/}).count(),0);
 await switches.locator('[data-view=childNutrition]').click();
 await p.locator('#childNutritionApp').getByRole('button',{name:'Add new child',exact:true}).waitFor();
 assert.equal(await p.locator('#childGroupMenuWorkspace').isVisible(),false);
 assert.equal(await side.getByRole('button',{name:'Growth assessment',exact:true}).count(),1);
 await goGroup.click();assert.match(p.url(),/#child-nutrition-group$/);
 await p.locator('#childGroupMenuWorkspace [data-child-group-menu]').waitFor();
 assert.equal(await side.getByRole('button',{name:'Growth assessment',exact:true}).count(),0);
 await side.getByRole('button',{name:/Child recipes/}).click();
 await p.locator('#childRecipeCalculator #recipeStudioPanel').waitFor();
 assert.equal(await p.locator('#recipeStudioPanel').count(),1);
 await side.getByRole('button',{name:/Plan group meals/}).click();
 await p.locator('[data-child-group-step=menu]').waitFor();
 assert.equal(await p.locator('#recipe #recipeStudioPanel').count(),1);
 await p.locator('#childWorkspaceSections').getByRole('button',{name:'Reviewed group programmes',exact:true}).click();
 await p.locator('#childOnlyProgrammeWorkspace').waitFor({state:'attached'});
 await p.locator('#childWorkspaceSections').getByRole('button',{name:'Child programme records',exact:true}).click();
 assert.equal(await p.locator('#childNutritionApp [data-child-care]').isVisible(),false);
 assert.equal(await p.locator('#childNutritionApp select[name=picker]').isVisible(),false);
 assert.equal(await p.locator('#mealWorkspaceNav').isVisible(),false);
 assert.equal(await p.locator('#childNutrition #observedPopulationReports').count(),1);
 assert.equal(await p.locator('#childNutrition #legacyChildArchiveMigration').count(),1);
 await goIndividual.click();assert.match(p.url(),/#child-nutrition$/);
 await p.locator('#childNutritionApp [data-child-care]').waitFor();
 assert.equal(await p.locator('#childGroupMenuWorkspace').isVisible(),false);
 await p.goBack();await p.locator('#childGroupMenuWorkspace [data-child-group-menu]').waitFor();
 await p.goto(url+'/#child-nutrition-group',{waitUntil:'domcontentloaded'});await p.locator('#childGroupMenuWorkspace [data-child-group-menu]').waitFor();
 await p.setViewportSize({width:320,height:780});await p.locator('#language').click();await p.locator('html[lang=bn]').waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Group-based workspace overflows on 320px Bengali mobile');
}));

test('General Meal Planner can create preschool cohorts without younger-child authoring or expose child recipe and archive surfaces', {skip:!pw||!bin,timeout:90000},()=>runApp(async(p,url)=>{
 const errors=[];
 const expect=(v,m)=>{if(!v)errors.push(m);};
 await p.locator('#home [data-go=mealPlanner]').click();await p.locator('#mealPlanner').waitFor();
 const general=p.locator('#mixedPopulationWorkspace');
 const workbench=p.locator('#mealPlanner').getByRole('heading',{name:/Mixed-cohort meal planning|Adult-cohort meal planning|মিশ্র দলের খাবার পরিকল্পনা|প্রাপ্তবয়স্ক দলের খাবার পরিকল্পনা/});
 expect(await general.count()===0&&await workbench.count()===0,'A separate cohort workbench is mounted on the overview');
 await p.locator('#language').click();
 await p.locator('html[lang=bn]').waitFor();
 expect(await general.count()===0&&await workbench.count()===0,'Switching to Bengali mounts the old workbench');
 await p.locator('#language').click();
 await p.locator('html[lang=en]').waitFor();
 await p.reload({waitUntil:'domcontentloaded'});
 await p.locator('#mealPlanner').waitFor();
 expect(await general.count()===0&&await workbench.count()===0,'Direct Meal Planner overview reload mounts the old workbench');
 expect(await p.locator('#mealPlanner [data-go=population]').first().isVisible(),'Existing population planning shortcut was removed');
 expect(!await p.locator('#mealPlanner #observedPopulationReports').isVisible(),'Observed child outcomes visible in general Meal Planner');
 await p.goto(url+'/#recipe-studio',{waitUntil:'domcontentloaded'});await p.locator('#recipe').waitFor();
 expect(!await p.locator('#recipe #canonicalChildRecipeSources').isVisible(),'Child guideline recipe book visible in general Recipe Studio');
 await p.goto(url+'/#population',{waitUntil:'domcontentloaded'});
 const category=p.locator('#population select[data-pop-category]').first();
 await category.waitFor();
 expect(await category.locator('option[value="1-3"]').count()===0,'1–3 quick population category incorrectly admits under-three children');
 expect(await category.locator('option[value="3-5"]').count()===1,'Preschool 3–5 planning category is missing');
 expect(await category.locator('option[value="7-9"]').count()===1,'Existing non-under-five category is missing');
 await category.selectOption('custom');
 const min=p.locator('#population input[data-g=minAge]').first();
 expect(Number(await min.getAttribute('min'))===3,'Minimum custom population age is not three');
 await p.goto(url+'/#view=calendarOperations',{waitUntil:'domcontentloaded'});await p.locator('#calendarOperations').waitFor();
 expect(!await p.locator('#calendarOperations #legacyChildArchiveMigration').isVisible(),'Legacy child archive is visible under general Calendar Operations');
 assert.deepEqual(errors,[]);
}));

test('the shared calendar keeps child history and general ledgers in separate visible scopes without rewriting storage', {skip:!pw||!bin,timeout:90000},()=>runApp(async(p,url)=>{
 const before=await seedBooks(p);
 await p.goto(url+'/#view=calendarOperations',{waitUntil:'domcontentloaded'});
 await p.reload({waitUntil:'domcontentloaded'});
 const list=p.locator('#coBooks');await list.waitFor({state:'attached'});
 const revealBookList=async()=>{
  await p.locator('#calendarOperations').waitFor();
  if(!await list.isVisible()){
   const summary=list.locator('xpath=ancestor::details[1]/summary');
   if(await summary.count())await summary.click();
  }
  await list.waitFor();
 };
 await revealBookList();
 await list.locator('option[value='+adultId+']').waitFor({state:'attached'});
 const ids=()=>list.locator('option').evaluateAll(x=>x.map(o=>o.value));
 const adultMenu=await ids();assert.ok(adultMenu.includes(adultId),'General ledger must remain available');
 assert.ok(!adultMenu.includes(childId)&&!adultMenu.includes(historicId),'General calendar exposes saved child ledger options');
 try{await p.evaluate(async id=>(await import('/calendar-operations-ui.js')).openInstitutionalOperations(id),childId);}catch{}
 // A canonical helper may redirect to the child route or deny itself; it must not display child data in general.
 if(new URL(p.url()).hash==='#view=calendarOperations')assert.doesNotMatch(await p.locator('#calendarOperations').innerText(),/child_scope_audit_current/);
 await p.goto(url+'/#child-nutrition-group',{waitUntil:'domcontentloaded'});
 await p.locator('#childWorkspaceSections').getByRole('button',{name:/Cooking & Serving/}).click();
 const portal=p.locator('[data-child-group-canonical-portal],#childProgrammeOperationsPortal').first();await portal.waitFor({state:'attached'});
 if(!await portal.locator('#calendarOperations').isVisible()){
  const open=p.locator('#childNutrition').getByRole('button',{name:'Open child programme operations',exact:true});
  const chooser=p.locator('#childNutrition').getByLabel('Saved child programme',{exact:true});
  if(await chooser.count()){
   await chooser.locator('option[value='+childId+']').waitFor({state:'attached'});
   await chooser.selectOption(childId);
  }
  await open.click();
 }
 await portal.locator('#calendarOperations').waitFor();
 const groupMenu=await p.locator('#childNutrition').getByLabel('Saved child programme',{exact:true}).locator('option').evaluateAll(x=>x.map(o=>o.value));
 assert.ok(groupMenu.includes(childId)&&groupMenu.includes(historicId),'Child workspace must still expose both original operations and migrated history');
 assert.ok(!groupMenu.includes(adultId),'Child group calendar exposes a general ledger');
 assert.equal(await p.locator('#calendarOperations').count(),1,'Canonical Calendar Operations cannot be cloned');
 await p.locator('#workspaceHome').click();await p.locator('#home [data-go=mealPlanner]').click();
 await p.locator('#mealPlanner [data-go=calendarOperations]').click();await revealBookList();
 const roundTrip=await ids();
 assert.ok(roundTrip.includes(adultId)&&!roundTrip.includes(childId)&&!roundTrip.includes(historicId),'Returning from the child portal must restore the general-only catalogue');
 assert.doesNotMatch(await p.locator('#calendarOperations #coSource').innerText(),/child_scope_audit/);
 assert.equal(await p.evaluate(()=>localStorage.getItem('nutriplan-calendar-operations-v085')),before,'Switching scopes must not write a ledger');
}));
