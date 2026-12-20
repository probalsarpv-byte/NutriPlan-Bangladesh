import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE));
const baseline=process.env.MATERNAL_CHILD_BASE?pathToFileURL(process.env.MATERNAL_CHILD_BASE+'/'):new URL('../../nutriplan-child-v100/',import.meta.url);
const server=createServer(async(req,res)=>{
 try{
  if(req.url==='/'){res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><title>Local maternal link fixture</title><main></main>');return;}
  const local=['/child-maternal-link.js','/child-maternal-link-ui.js'];
  const core=['/child-storage.js','/child-iycf-core.js'];
  if(![...local,...core].includes(req.url)){res.writeHead(404).end();return;}
  const file=await readFile(new URL('.'+req.url,local.includes(req.url)?import.meta.url:baseline));
  res.writeHead(200,{'content-type':'text/javascript'}).end(file);
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']});
 const context=await browser.newContext(), a=await context.newPage(), b=await context.newPage();
 const url='http://127.0.0.1:'+server.address().port;
 await Promise.all([a.goto(url),b.goto(url)]);
 const child=await a.evaluate(async()=>{
  const {openChildStore}=await import('/child-storage.js');
  const db=await openChildStore();
  try{return (await db.register({sex:'m'},0)).createdId;}finally{db.close();}
 });
 async function mount(tab,language){
  await tab.evaluate(async({child,language})=>{
   const {maternalLinkPanel}=await import('/child-maternal-link-ui.js');
   if(maternalLinkPanel({childId:child,demo:true})!==null)throw Error('Demo unexpectedly enabled');
   document.querySelector('main').replaceChildren(maternalLinkPanel({childId:child,language}));
  },{child,language});
 }
 await Promise.all([mount(a,'bn'),mount(b,'en')]);
 const create=a.getByRole('button',{name:'স্থানীয় প্রোফাইল তৈরি করে সংযোগ করুন'});
 await create.waitFor();
 assert.equal(await create.isDisabled(),true);
 await a.getByRole('checkbox').check();
 await create.click();
 await a.getByText('স্থানীয় সংযোগ সেভ হয়েছে।').waitFor();
 await b.getByRole('checkbox').check();
 await b.getByRole('button',{name:'Create local profile and link'}).click();
 await b.getByText('The action could not be confirmed.',{exact:false}).waitFor();
 await b.getByRole('button',{name:'Reload links'}).click();
 await b.getByText('Linked to:',{exact:false}).waitFor();
 await a.reload();await mount(a,'bn');
 await a.getByText('সংযুক্ত:',{exact:false}).waitFor();
 a.once('dialog',d=>d.dismiss());
 await a.getByRole('button',{name:'এই শিশুর সংযোগ সরান'}).click();
 assert.equal(await a.getByText('সংযুক্ত:',{exact:false}).count(),1);
 a.once('dialog',d=>d.accept());
 await a.getByRole('button',{name:'এই শিশুর সংযোগ সরান'}).click();
 await a.getByText('শিশুর সংযোগ সরানো হয়েছে।').waitFor();
 const unchanged=await a.evaluate(async()=>{
  const {openChildStore}=await import('/child-storage.js');
  const db=await openChildStore();
  try{return await db.read();}finally{db.close();}
 });
 assert.equal(unchanged.revision,1);
 assert.equal(unchanged.children[0].id,child);
 if(process.env.MATERNAL_TEST_CASCADE){
  const cascade=await a.evaluate(async child=>{
   const {openChildStore}=await import('/child-storage.js');
   const {openMaternalLinkStore,MATERNAL_LINK_KEY}=await import('/child-maternal-link.js');
   const book=await openChildStore(), links=await openMaternalLinkStore();
   const raw=(mode,change)=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('nutriplan-child-registry',1);
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
     const db=open.result,tx=db.transaction('registry',mode), store=tx.objectStore('registry');
     const request=change?store.put(change,MATERNAL_LINK_KEY):store.get(MATERNAL_LINK_KEY);
     tx.onerror=()=>{db.close();reject(tx.error);};
     tx.oncomplete=()=>{db.close();resolve(request.result);};
    };
   });
   try{
    let r=await book.read();
    r=await book.register({sex:'f'},r.revision);const sibling=r.createdId;
    let l=await links.read(), profileId=l.profileIds[0];
    l=await links.save({type:'link',childId:child,profileId,consent:true},l.revision);
    l=await links.save({type:'link',childId:sibling,profileId,consent:true},l.revision);
    let noConsent=false,aborted=false;
    try{await book.deleteChild(child,r.revision);}catch{noConsent=true;}
    const before=await raw('readonly');
    await raw('readwrite',{version:99});
    try{await book.deleteChild(child,r.revision,{confirm:true});}catch{aborted=true;}
    const afterAbort=await book.read();
    const rawCorrupt=await raw('readonly');
    await raw('readwrite',before);
    const after=await book.deleteChild(child,r.revision,{confirm:true}), saved=await raw('readonly');
    return {noConsent,aborted,afterAbort,rawCorrupt,after,saved,child,sibling,profileId,revision:l.revision};
   }finally{book.close();links.close();}
  },child);
  assert.equal(cascade.noConsent,true);
  assert.equal(cascade.aborted,true);
  assert.equal(cascade.afterAbort.children.length,2);
  assert.deepEqual(cascade.rawCorrupt,{version:99});
  assert.equal(cascade.after.children.length,1);
  assert.equal(cascade.after.children[0].id,cascade.sibling);
  assert.equal(cascade.saved.revision,cascade.revision+1);
  assert.equal(cascade.saved.links.length,1);
  assert.equal(cascade.saved.links[0].childId,cascade.sibling);
  assert.equal(cascade.saved.links[0].profileId,cascade.profileId);
  console.log('Chromium: integrated atomic physical maternal cascade, retained sibling, unconfirmed denial, corrupt-snapshot rollback');
 }
 console.log('Chromium: Bengali/English links, opt-in, no demo persistence, two-tab stale write, reload, cancellation, unlink, registry unchanged');
}finally{await browser?.close();server.close();}
