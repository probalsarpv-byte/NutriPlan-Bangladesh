import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url));
const sw=read('sw.js').toString(), manifest=JSON.parse(read('RELEASE-ASSET-MANIFEST.json'));
test('version, index, release inventory and service worker agree',()=>{
 const version=JSON.parse(read('version.json')).version;
 assert.equal(manifest.version,version);
 assert.ok(sw.includes("const CACHE='"+manifest.workerCache+"'"));
 assert.ok(read('index.html').toString().includes('class="version">v'+version+'<'));
 for(const [path,expected] of Object.entries(manifest.assets)){
  assert.equal(read(path).length,expected.bytes,path);
  assert.equal(createHash('sha256').update(read(path)).digest('hex'),expected.sha256,path);
 }
});
function run(failure){
 const root='https://example.invalid/NutriPlan-Bangladesh/',handlers={},written=new Set(),deleted=[];
 let concurrent=0,peak=0;
 const store={put:async url=>written.add(url.slice(root.length))};
 const ctx={URL,crypto:webcrypto,self:{registration:{scope:root},addEventListener:(n,f)=>handlers[n]=f},
 caches:{open:async name=>{assert.equal(name,manifest.workerCache);return store},delete:async name=>deleted.push(name)},
 fetch:async url=>{
  const path=url.slice(root.length);
  peak=Math.max(peak,++concurrent);
  await new Promise(resolve=>setImmediate(resolve)); concurrent--;
  const body=path===failure?'incorrect file':read(path);
  return new Response(body,{status:failure===path&&manifest.assets[path].cache==='mutable'?404:200});
 }};
 vm.runInNewContext(sw,ctx);let done;
 handlers.install({waitUntil:p=>{done=p}});
 return {done,deleted,written,peak:()=>peak};
}
test('install collects all pinned and mutable assets within the parallel limit',async()=>{
 const job=run();await job.done;
 assert.ok(job.peak()>1&&job.peak()<=4);
 assert.deepEqual([...job.written].sort(),Object.keys(manifest.assets).filter(x=>x!=='sw.js').sort());
 assert.deepEqual(job.deleted,[]);
});
for(const name of ['result-insights.js','data/fct-2013.json'])test('failed install removes only candidate cache: '+name,async()=>{
 const job=run(name);await assert.rejects(job.done,/Release asset/);assert.deepEqual(job.deleted,[manifest.workerCache]);
});
test('guided navigation cancels on failed save unless the operator elects to continue',()=>{
 const source=read('programme.js').toString();
 const code=source.slice(source.indexOf('function save(){'),source.indexOf("$('wizSave').onclick"));
 let allow=false,fail=true;
 const status={},ctx={clearTimeout(){},draftTimer:null,mobileGuided:true,mobileStep:'population',mobileSteps:[['population'],['recipe']],draft:()=>({}),localStorage:{setItem(){if(fail)throw new Error('quota')}},key:'draft',resumeKey:'step',document:{querySelector:()=>status},$:()=>status,bt:en=>en,confirm:()=>allow,refreshMobileResume(){}};
 vm.runInNewContext(code,ctx);
 assert.equal(ctx.checkpoint('recipe'),false);assert.equal(ctx.mobileStep,'population');assert.match(status.textContent,/not saved/);
 allow=true;assert.equal(ctx.checkpoint('recipe'),true);assert.equal(ctx.mobileStep,'recipe');
 fail=false;allow=false;assert.equal(ctx.checkpoint('population'),true);assert.equal(ctx.mobileStep,'population');
});
test('update instructions say ready only after a worker is waiting',async()=>{
 const src=read('workspace.js').toString().split('const releaseButton=')[1].split('releaseButton.addEventListener')[0];
 const btn={},worker={state:'installing',addEventListener(t,fn){this.onState=fn}};
 const reg={active:{},installing:worker,waiting:null};
 const ctx={$:()=>Object.assign(btn,{setAttribute(){}}),lang:'en',navigator:{serviceWorker:{getRegistration:async()=>reg}},document:{querySelector:()=>({textContent:'v0.10.13'})},fetch:async()=>({ok:true,json:async()=>({version:'0.10.14'})})};
 vm.runInNewContext('const releaseButton='+src,ctx);await ctx.checkUpdate();
 assert.equal(btn.disabled,true);assert.match(btn.textContent,/Updating/);
 worker.state='installed';reg.waiting=worker;worker.onState();
 assert.equal(btn.disabled,false);assert.equal(btn.textContent,'Update ready');
});
