import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const app=fileURLToPath(new URL('.',import.meta.url)), chromiumPath=process.env.CHROMIUM,pw=process.env.PLAYWRIGHT_MODULE;
const fixture=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><main id="app"></main><script type="module">
import {mountChildDietWorkspace} from '/child-diet-ui.js';
import {openChildStore} from '/child-storage.js';
import {assessChildAnthro,loadChildAnthroReferences} from '/child-anthro-core.js';
import {childAge,childToday} from '/child-age-core.js';
const state=await fetch('/data/fct-2013.json').then(x=>x.json()),tables=await loadChildAnthroReferences(),db=await openChildStore();
const now=new Date();now.setDate(1);now.setMonth(now.getMonth()-18); const birth=childToday(now),today=childToday();
let r=await db.read();
if(!r.children.length){r=await db.register({sex:'m',dateOfBirth:birth},r.revision);
r=await db.recordAssessment({childId:r.createdId,assessmentDate:today,sex:'m',oedema:'no',breastFeeding:'yes',weightKg:11,heightCm:82,position:'length',muacMm:142,
 context:{dangerSigns:'no',medicalComplication:'no'}},r.revision);}
const a=r.assessments[0],age=childAge(a),anthro=assessChildAnthro({sex:a.sex,ageDays:age.ageDays,ageMonths:age.completedMonths,weightKg:a.weightKg,lengthHeightCm:a.heightCm,
 position:a.position,muacMm:a.muacMm,oedema:a.oedema,clinical:{dangerSigns:false,acuteMedicalComplication:false}},tables);
const syntheticCareProfile=()=>new Promise((res,rej)=>{
 const request=indexedDB.open('nutriplan-child-registry',1);
 request.onsuccess=()=>{
  const conn=request.result,txn=conn.transaction('registry','readwrite'),store=txn.objectStore('registry'),key='child-care-profile-v1:'+a.childId,existing=store.get(key);
  existing.onsuccess=()=>{if(!existing.result)store.put({version:1,childId:a.childId,revision:1,registeredOn:today,profileStartedOn:today,history:[],profile:{status:'active',allergenStatus:'none-reported',allergens:[]}},key);};
  txn.oncomplete=()=>{conn.close();res();};txn.onerror=()=>rej(txn.error);
 };
 request.onerror=()=>rej(request.error);
});
await syntheticCareProfile();
const o={assessment:a,assessmentResult:{age,anthro},state,recipes:[],profiles:[],hasOpenReferral:false,knownAllergens:[],careProfileRevision:1,authorizeDietItem:()=>({eligible:true,foodSafetyCertified:false,clinicalDecision:false,ruleRefs:{synthetic:'https://www.who.int/publications/i/item/9789240081864'}})};
const params=new URLSearchParams(location.search);
if(params.has('public'))delete o.authorizeDietItem;
if(params.has('referral'))o.hasOpenReferral=true;
await mountChildDietWorkspace(document.querySelector('#app'),{...o,initialMode:params.get('mode'),lang:params.get('lang')??'en',getFreshAssessment:async()=>o});
</script>`;
test('diet workspace actual mounted UI, recall, immutable draft, separate print and Bengali reload', {skip:!pw||!chromiumPath,timeout:200000},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href);
 const server=createServer(async(req,res)=>{
  try{
   const p=new URL(req.url,'http://localhost').pathname;
   if(p==='/'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(fixture);return;}
   const f=resolve(app,'.'+p);
   if(!f.startsWith(resolve(app)+sep)){res.writeHead(403).end();return;}
   const text=await readFile(f);
   res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.html':'text/html;charset=utf-8','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'})[extname(f)]??'text/plain'}).end(text);
  }catch{res.writeHead(404).end();}
 }).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 const url='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({executablePath:chromiumPath,args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:390,height:840}});
  const errors=[],external=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(!r.url().startsWith(url+'/'))external.push(r.url());});
  p.setDefaultTimeout(16000);
  await p.goto(url);
  await p.getByRole('heading',{name:'Quantitative previous day and night'}).waitFor();
  await p.getByText('Enter quantitative recall, feeding context and adherence',{exact:true}).waitFor();
  console.log('Mounted real diet module');
  await p.getByLabel('Breastfed during recalled day/night',{exact:true}).selectOption('yes');
  await p.getByLabel('Supplements reported (not included in totals)').selectOption('no');
  const recalled=p.getByRole('group',{name:'Actual food, drink or unmatched item',exact:true});
  await recalled.getByLabel('Food or recipe',{exact:true}).selectOption('food|01_0037');
  await p.getByLabel('Offered amount').fill('120');
  await p.getByLabel('Consumed amount').fill('100');
  await p.getByLabel('Leftover amount').fill('20');
  await p.getByLabel('Weight origin').selectOption('measured');
  await recalled.getByLabel('Preparation',{exact:true}).selectOption('boiled');
  await p.getByLabel('Additions',{exact:true}).selectOption('none');
  await p.getByLabel('Selected source matches').check();
  await p.getByLabel('All known foods/drinks').check();
  await p.getByLabel('Unusual day or illness affected normal intake', {exact:true}).selectOption('no');
  await p.getByText('Feeding difficulties, illness, caregiver and WASH observations (reported)',{exact:true}).click();
  for(const label of ['Chewing difficulty','Swallowing concern','Texture concern','Reported allergy','Reported intolerance','vomiting','diarrhoea','illness'])
   await p.getByLabel(label,{exact:true}).selectOption('no');
  await p.getByLabel('I confirm this is reported intake').check();
  await p.getByRole('button',{name:'Save actual dietary assessment'}).click();
  await p.getByText('Actual recall saved as a new immutable record.',{exact:true}).waitFor();
  console.log('IndexedDB recall saved');
  await p.getByRole('cell',{name:'109 kcal',exact:true}).waitFor();
  assert.equal(await p.getByRole('heading',{name:'professional dietary assessment',exact:false}).count(),1);
  const popupPromise=p.waitForEvent('popup');
  await p.getByRole('button',{name:'Print professional dietary assessment'}).click();
  const professional=await popupPromise;
  await professional.getByRole('heading',{name:'professional dietary assessment',exact:false}).waitFor();
  assert.equal(await professional.getByRole('heading',{name:'caregiver feeding draft',exact:false}).count(),0);
  await professional.close();
  await p.getByText(/Build a one-day or seven-day/).click();
  const form=p.getByText(/Build a one-day or seven-day/).locator('..');
  await form.getByRole('heading',{name:'caregiver feeding draft',exact:false}).waitFor({state:'hidden'});
  await form.getByLabel('Food or recipe',{exact:true}).selectOption('food|01_0037');
  await form.getByLabel('Planned edible/cooked grams').fill('100');
  await form.getByLabel('Preparation',{exact:true}).selectOption('boiled');
  await form.getByLabel('Texture',{exact:true}).selectOption('modified-family');
  await form.getByLabel('Checked age, safety').check();
  await form.getByLabel('document portions',{exact:true}).check();
  await form.getByLabel('I reviewed exact foods').check();
  await form.getByRole('button',{name:'Review preventive draft'}).click();
  await form.getByRole('heading',{name:'caregiver feeding draft',exact:false}).waitFor();
  await form.getByRole('button',{name:'Save reviewed intervention as a new record'}).click();
  await p.getByText('Intervention saved as a new immutable visit record.',{exact:true}).waitFor();
  console.log('IndexedDB plan saved');
  await p.goto(url+'/?mode=analysis&lang=bn');
  await p.getByRole('heading',{name:'আগের দিন ও রাতের খাওয়ার পরিমাণ',exact:true}).waitFor({timeout:35000});
  const languageAudit=()=>p.locator('main').evaluate(x=>({headings:[...x.querySelectorAll('h1,h2,h3')].map(z=>z.textContent),text:x.innerText.slice(0,1800)}));
  await p.getByRole('heading',{name:'পেশাজীবীর খাওয়ার মূল্যায়ন',exact:true}).waitFor({timeout:35000}).catch(async e=>{console.log(await languageAudit());throw e;});
  console.log('Bengali stored-analysis report mounted');
  await p.getByRole('cell',{name:'১০৯ kcal',exact:true}).waitFor();
  await p.getByText('খাওয়ার মূল্যায়ন ও পরিকল্পনার ইতিহাস',{exact:true}).click();
  await p.getByRole('button',{name:'সেভ করা খসড়া দেখুন',exact:true}).waitFor();
  await p.goto(url+'/?mode=plan&public=1');
  await p.getByRole('button',{name:'Generate diet chart',exact:true}).waitFor();
  await p.getByLabel('Texture already tolerated', {exact:true}).selectOption('mashed');
  await p.getByRole('button',{name:'Generate diet chart',exact:true}).click();
  await p.getByRole('heading',{name:'Automatic meal chart · draft',exact:true}).waitFor();
  await p.getByRole('cell',{name:'100',exact:true}).waitFor();
  assert.equal(await p.getByRole('button',{name:'Save reviewed intervention as a new record'}).isVisible(),false);
  await p.getByLabel('Automatic chart length',{exact:true}).selectOption('7');
  await p.getByRole('button',{name:'Generate diet chart',exact:true}).click();
  await p.getByRole('heading',{name:/^Day 7/}).waitFor();
  const autoPopup=p.waitForEvent('popup');
  await p.getByRole('button',{name:'Print draft chart',exact:true}).click();
  const printable=await autoPopup;await printable.getByRole('heading',{name:'Automatic meal chart · draft',exact:true}).waitFor();await printable.close();
  await p.goto(url+'/?mode=plan&public=1&referral=1');
  await p.getByText('A current screening and confirmed referral status are required.',{exact:true}).waitFor();
  assert.equal(await p.getByRole('button',{name:'Generate diet chart',exact:true}).isVisible(),false);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  const direct=await b.newPage({viewport:{width:390,height:844}});
  await direct.goto(url+'/index.html#child-nutrition',{waitUntil:'domcontentloaded'});
  await direct.getByRole('button',{name:/Child recipe library|শিশুর রেসিপি/,exact:true}).click({timeout:30000});
  const lib=direct.locator('#childNutrition').locator('details').first();
  assert.equal(await lib.locator('select option').count(),11);
  await lib.getByRole('spinbutton',{name:/Cooked quantity to look up|রান্না-করা খাবারের যে পরিমাণ/}).fill('25');
  await lib.getByText(/Estimated amount in selected weight|বাছা ওজনে জানা উপকরণের আনুমানিক হিসাব/).waitFor();
  assert.equal(await lib.getByRole('button',{name:/Open a copy|কপি খুলুন/}).count(),0);
  assert.match(direct.url(),/#child-nutrition$/);

 }catch(e){console.log('Diet browser failure:',e.message);throw e;}finally{await b.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
