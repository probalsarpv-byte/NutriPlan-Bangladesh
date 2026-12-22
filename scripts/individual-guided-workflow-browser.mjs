import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const runner=process.env.PLAYWRIGHT_MODULE,bin=process.env.CHROMIUM;
const root=fileURLToPath(new URL('../',import.meta.url)).replace(/\/$/,'');
test('guided Individual child flow, routine follow-up and infant print on desktop and mobile', {skip:!runner||!bin,timeout:145000},async()=>{
const {chromium}=await import(pathToFileURL(runner).href);
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+'/'))throw Error();res.setHeader('Content-Type',mime[extname(f)]??'text/plain');res.end(await readFile(f));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const [width,months,urgent] of [[390,4,false],[1200,4,false],[390,14,true]]){
 const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
 await c.addInitScript(()=>localStorage.setItem('np-language','en'));
 const p=await c.newPage();p.on('dialog',d=>d.accept());p.setDefaultTimeout(14000);
 p.on('pageerror',e=>console.log('BROWSER ERROR',e.message));
 await p.goto(url+'#child-nutrition');const app=p.locator('#childNutritionApp');
 const b=(name)=>app.getByRole('button',{name,exact:true});
 const input=k=>app.locator('input[name='+k+']'), select=k=>app.locator('select[name='+k+']');
 const h=(name)=>app.getByRole('heading',{name,exact:true});
 await b('Add new child').click();await select('sex').selectOption('f');
 const dob=await p.evaluate(m=>{const now=new Date();return new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-m,15)).toISOString().slice(0,10);},months);
 await input('dateOfBirth').fill(dob);await select('initialAllergens').selectOption('none-reported');await input('consent').check();
 await b('Save profile and start first visit').click();await app.getByText(/Local profile saved/).waitFor();
 await b('Next').click();await input('weightKg').fill(months===4?'6.8':'9.7');await input('heightCm').fill(months===4?'63':'76');
 await select('position').selectOption('length');await input('muacMm').fill(months===4?'124':'132');
 await b('Save draft on this browser').click();await app.getByText(/Local draft saved/).waitFor();
 if(width===390){await p.goto(url);await p.locator('#npMobileChildResume').click();assert.match(await p.locator('#npMobileChildResume').textContent(),/^Resume a saved child visit draft$/);await h('Saved visit drafts').waitFor();}
 else await b('Back to dashboard').click();
 await app.getByRole('button',{name:/Resume draft:/}).click();assert.equal(await input('weightKg').inputValue(),months===4?'6.8':'9.7');
 await b('Next').click();await select('breastFeeding').selectOption('yes');await select('complementaryFeeding').selectOption(months===4?'no':'yes');
 await b('Next').click();await select('oedema').selectOption(urgent?'yes':'no');await select('dangerSigns').selectOption('no');await select('medicalComplication').selectOption('no');
 await b('Next').click();await b('Finalize new visit').click();
 if(urgent){
  await h('Referral and follow-up').waitFor();assert.equal(await b('Approve report and open diet chart').count(),0);
  console.log('PASS 390px new urgent case goes directly to Referral; no chart action');await c.close();continue;
 }
 await h('Growth monitoring').waitFor();await app.getByText(/No earlier visit is available/).waitFor();
 await b('Next: IYCF & feeding').click();await h('IYCF and feeding assessment').waitFor();
 await b('Next: Dietary analysis').click();await app.getByText(/Save the feeding assessment for this visit first/).waitFor();
 await app.locator('select[name="4"]').selectOption('1');await input('recallConfirmed').check();await b('Analyse feeding').click();await b('Save feeding assessment').click();
 await app.getByText(/Feeding assessment saved to this visit/).waitFor();
 await b('Next: Dietary analysis').click();await h('Infant feeding observations').waitFor();assert.equal(await app.locator('[data-child-infant-guidance]').count(),0);
 await b('Next: Integrated report').click();await h('Integrated child nutrition report').first().waitFor();
 await b('Approve report and open infant guidance').click();await app.locator('[data-child-infant-guidance]').waitFor();
 await app.getByText(/No complementary food chart is generated/).waitFor();assert.equal(await b('Generate age-based diet chart').count(),0);
 const print=p.waitForEvent('popup');await b('Print infant guidance').click();const leaflet=await print;await leaflet.getByRole('button',{name:'Print',exact:true}).waitFor();
 assert.match(await leaflet.locator('body').innerText(),/No complementary food chart/);assert.equal(await leaflet.locator('#picker').count(),0);await leaflet.close();
 await b('Next: Referral & follow-up').click();await h('Referral and follow-up').waitFor();
 const nextDate=await p.evaluate(()=>{const now=new Date();now.setDate(now.getDate()+10);return now.toISOString().slice(0,10);});
 await input('routineFollowUpDate').fill(nextDate);await b('Save routine follow-up').click();await app.getByText(/Routine follow-up saved for this child and visit/).waitFor();
 const record=await p.evaluate(async()=>{const {openChildStore}=await import('./child-storage.js'),db=await openChildStore();try{const x=await db.read(),routine=await db.listRoutineChildFollowUps();
  return {profiles:x.children.length,visits:x.assessments.length,revision:x.assessments[0].revision,recall:!!x.assessments[0].recall,referrals:x.referrals.length,routineCount:routine.length,sameChild:routine[0]?.childId===x.children[0].id,date:routine[0]?.followUpDate};}finally{db.close();}});
 assert.deepEqual(record,{profiles:1,visits:1,revision:2,recall:true,referrals:0,routineCount:1,sameChild:true,date:nextDate});
 await b('Open next visit for this child').click();await app.getByText(/Subsequent visit/).waitFor();
 console.log('PASS '+width+'px: saved draft + visit, first-visit baseline, required IYCF save, under-6 observation, explicit report approval, guidance only, referral step');
 await c.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

});
