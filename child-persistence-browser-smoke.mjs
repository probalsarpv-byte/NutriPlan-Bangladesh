import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=dirname(fileURLToPath(import.meta.url));
const pw=process.env.PLAYWRIGHT_MODULE;
const chromium=process.env.CHROMIUM;
const html=`<!doctype html><meta charset="utf-8"><main id="ops"></main><script type="module">
import {previewChildProgramme,reviewChildProgramme,childRecipeReviewSignature} from './child-programme-adapter.js';
import {mountChildProgrammeOperations} from './child-persistence-ui.js';
const ids=new URLSearchParams(location.search);
const [food,profiles]=await Promise.all(['fct-2013.json','retention-factors.json'].map(path=>fetch('./data/'+path).then(r=>r.json())));
const now=new Date(),date=[now.getFullYear(),now.getMonth()+1,now.getDate()].map((v,i)=>String(v).padStart(i?2:4,'0')).join('-');
const recipe={name:'Synthetic rice',ingredients:[{code:'01_0012',grams:100,basis:'edible',mode:'as_is'}],yieldMode:'measured',yieldSource:'Synthetic fixture',cookedWeight:200};
const group={kind:'child-cohort',id:'sample_private',label:'Non-persisted synthetic label',count:4,minAgeMonths:6,maxAgeMonths:8,sex:'F',breastfeeding:'yes',eligibility:'preventive_eligible',eligibilityRecordRef:'synthetic-assessment-ref'};
const review={date,recipeId:'r',recipeSignature:childRecipeReviewSignature(recipe),cohortId:group.id,userConfirmed:true,chokingChecked:true,texture:'mashed',allergenChecked:true,ageRestrictionsChecked:true,preparationChecked:true,noContraindication:true};
const plan={id:'child_browser_ops_test',name:'Child ops test',kind:'child-programme',schema:1,groups:[group],recipes:[{id:'r',recipe}],dates:[date],meals:[{date,slot:'snack',dishes:[{recipeId:'r',allocations:[{cohortId:group.id,mode:'reviewed-grams',grams:50,review}],buffer:10}]}]};
const approved=ids.has('current')?reviewChildProgramme(food,profiles,plan,previewChildProgramme(food,profiles,plan),{confirmed:true}):null;
let current=approved;window.expireReview=()=>{current=null;};
await mountChildProgrammeOperations(document.querySelector('#ops'),{lang:ids.get('lang')??'en',reviewed:approved,getFreshReview:()=>current,onArchiveChange:x=>window.lastArchive=x});
</script>`;
test('real browser: reviewed child calendar, output quantities, explicit stock post, and historical reload',{skip:!pw,timeout:90000},async()=>{
 const {chromium:launcher}=await import(pathToFileURL(pw).href);
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://127.0.0.1').pathname;
   if(path==='/ops-fixture'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end(html);
   }
   const file=resolve(root,'.'+path);
   if(!file.startsWith(root+sep)){res.writeHead(403);return res.end();}
   res.setHeader('Content-Type',extname(file)==='.js'?'text/javascript':'application/json');
   return res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
 }).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 let browser;
 try{
  browser=await launcher.launch({executablePath:chromium,args:['--no-sandbox']});
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  const url=`http://127.0.0.1:${server.address().port}/ops-fixture`;
  await p.goto(url+'?current=1');
  await p.evaluate(()=>localStorage.setItem('nutriplan-calendar-operations-v085','sentinel-preserve'));
  await p.getByRole('button',{name:'Save reviewed calendar locally'}).click();
  await p.getByRole('status').getByText('Reviewed calendar saved.',{exact:false}).waitFor();
  const assertNoMovements=async()=>assert.equal(await p.evaluate(()=>window.lastArchive.stock.transactions.length),0);
  await assertNoMovements();
  await p.locator('input[name=producedG]').fill('220');
  await p.locator('input[name=servedG]').fill('0');
  await p.getByRole('button',{name:'Save measured weights'}).click();
  await p.getByRole('status').getByText('Measured weights saved.',{exact:false}).waitFor();
  assert.deepEqual(await p.evaluate(()=>window.lastArchive.actuals[0].measured),{producedG:220,servedG:0,consumedG:null});
  await assertNoMovements();
  await p.locator('input[name=opening]').fill('0');
  await p.locator('input[name=purchase]').fill('1');
  await p.locator('input[name=issue]').fill('0.2');
  await p.getByRole('button',{name:'Review stock movement'}).click();
  await p.getByRole('button',{name:'Confirm and post actual stock'}).waitFor();
  await assertNoMovements();
  await p.getByRole('button',{name:'Confirm and post actual stock'}).click();
  await p.getByRole('status').getByText('Confirmed stock movement posted to child stock only.',{exact:false}).waitFor();
  assert.equal(await p.evaluate(()=>window.lastArchive.stock.transactions.length),3);
  assert.equal(await p.evaluate(()=>localStorage.getItem('nutriplan-calendar-operations-v085')),'sentinel-preserve');
  await p.locator('input[name=issue]').fill('0.1');
  await p.getByRole('button',{name:'Review stock movement'}).click();
  await p.getByRole('button',{name:'Confirm and post actual stock'}).waitFor();
  await p.evaluate(()=>window.expireReview());
  await p.getByRole('button',{name:'Confirm and post actual stock'}).click();
  await p.getByRole('status').getByText('The active plan changed', {exact:false}).waitFor();
  assert.equal(await p.evaluate(()=>window.lastArchive.stock.transactions.length),3);
  await p.goto(url+'?lang=bn');
  await p.getByRole('heading',{name:'মেনু ও মাপা ওজন'}).waitFor();
  assert.equal(await p.getByRole('button',{name:'পর্যালোচিত ক্যালেন্ডার এই ব্রাউজারে সেভ করুন'}).count(),0);
  assert.equal(await p.getByRole('button',{name:'মাপা ওজন সেভ করুন'}).count(),0);
  assert.equal(await p.evaluate(()=>window.lastArchive.actuals.length),1);
  assert.equal(await p.evaluate(()=>window.lastArchive.stock.transactions.length),3);
  assert.deepEqual(errors,[]);
 }finally{
  if(browser)await browser.close();
  server.closeAllConnections();
  await new Promise(r=>server.close(r));
 }
});
