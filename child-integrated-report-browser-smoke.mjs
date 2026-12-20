import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const path=process.env.PLAYWRIGHT_MODULE;
const app=resolve(fileURLToPath(new URL('.',import.meta.url)));
const content={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain'};
test('Printable integrated report on Child Nutrition: coverage, privacy, responsive bilingual output', {skip:!path,timeout:60000},async()=>{
 const srv=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1'),f=resolve(app,'.'+(url.pathname==='/'?'/index.html':url.pathname));
   if(!f.startsWith(app+sep))return res.writeHead(403).end();
   const bytes=await readFile(f);res.writeHead(200,{'Content-Type':content[extname(f)]??'application/octet-stream'}).end(bytes);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 let browser;
 try{
  const {chromium}=await import(pathToFileURL(path).href);
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:390,height:850},serviceWorkers:'block'});
  await p.addInitScript(()=>localStorage.setItem('np-language','en'));
  await p.goto('http://127.0.0.1:'+srv.address().port);
  await p.locator('#home [data-go=childDashboard]').click();await p.locator('#childNutritionModeTabs [data-view=childNutrition]').click();
  await p.locator('#childNutritionApp').waitFor({state:'visible'});
  await p.evaluate(async()=>{
   const {buildIntegratedChildReport,renderIntegratedChildReport}=await import('/child-integrated-report.js');
   const workspace=document.querySelector('#childNutritionApp'),host=document.createElement('section');host.id='synthetic-integrated-report-mount';
   const now='2026-12-20',childId='ID_DO_NOT_PRINT',id='VISIT_ID_DO_NOT_PRINT';
   const assessment={id,childId,revision:1,assessmentDate:now,dateOfBirth:'2025-07-19',oedema:'no',weightKg:9,heightCm:73,muacMm:131,
    context:{dangerSigns:'no',medicalComplication:'no'},recall:{kind:'observed_previous_day_night',responses:{4:1}}};
   const earlier={...assessment,id:'EARLIER_PRIVATE_ID',assessmentDate:'2026-11-20',weightKg:8.5};
   const getAnthro=()=>({referenceId:'who-2006',referral:{level:'none-identified'},scores:{waz:{quality:'valid',displayZ:-1.2}}});
   const chart={status:'preview',stage:'12-23',days:[{day:1,date:now,rows:[{sourceId:'01_0012',grams:30,occasion:'lunch',label:'NAME_DO_NOT_PRINT'}]}]};
   const used=buildIntegratedChildReport({assessment,assessments:[assessment,earlier],assessmentResult:getAnthro(),getAnthro,draft:{childId,visitId:id,visitRevision:1,chart},
    today:now,referrals:[{childId,assessmentId:id,referralDate:now,urgency:'routine-review',status:'scheduled',followUpDate:'2026-12-22',facilityCode:'CODE_DO_NOT_PRINT'}],
    dietHistory:{records:[{childId,visitId:id,visitRevision:1,sequence:1,kind:'recall',data:{kind:'child-diet-observed',actualConfirmed:true,completeRecall:true,atypical:'no',
     breastfeeding:'yes',supplements:'unknown',context:{},ffq:{},adherence:[],entries:[{sourceType:'food',sourceId:'01_0012',occasion:'lunch',unit:'g',method:'measured',offered:12,consumed:0,leftover:12,preparation:'boiled',additions:'none'}]}}]}});
   window.testReport=lang=>host.replaceChildren(renderIntegratedChildReport(used,{language:lang}));
   window.testReport('en');workspace.replaceChildren(host);
  });
  const report=p.locator('[data-integrated-child-report]');
  await report.getByRole('heading',{name:'Integrated child visit report'}).waitFor();
  assert.equal(await report.locator('[data-report-part]').count(),5);
  assert.equal(await report.getByRole('img').count(),1);
  assert.match(await report.locator('[data-report-part=intervention]').innerText(),/not approved or saved/);
  assert.match(await report.locator('[data-report-part=referrals]').innerText(),/2026-12-22/);
  assert.doesNotMatch(await report.innerText(),/DO_NOT_PRINT|2025-07-19/);
  await p.evaluate(()=>{window.testReport('bn');document.body.classList.add('cn-print');});
  await p.emulateMedia({media:'print'});
  await report.getByRole('heading',{name:'শিশুর সাক্ষাতের সমন্বিত রিপোর্ট'}).waitFor();
  assert.match(await report.locator('[data-report-part=intervention]').innerText(),/অনুমোদিত বা সেভ করা নয়/);
  assert.equal(await p.locator('.top').isVisible(),false);
  assert.equal(await report.isVisible(),true);
 }finally{await browser?.close();srv.closeAllConnections();srv.close();}
});
