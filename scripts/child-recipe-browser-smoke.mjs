import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const executablePath=process.env.CHROMIUM;
const pw=process.env.PLAYWRIGHT_MODULE;
const app=resolve(fileURLToPath(new URL('..',import.meta.url)));
const mimes={'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css'};
test('browser loads shared frozen recipe metadata, compatibility and non-exposed review engine', {skip:!pw,timeout:20000},async()=>{
 const {chromium}=await import(pathToFileURL(pw).href);
 const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(path==='/__recipes_test__'){res.writeHead(200,{'content-type':'text/html'});return res.end('<!DOCTYPE html><meta charset="utf-8"><title>Child preventive planning test</title>');}
  const file=resolve(app,'.'+path);
  if(!file.startsWith(app+sep)||!Object.hasOwn(mimes,extname(file))){res.writeHead(404);return res.end();}
  try{const data=await fs.readFile(file);res.writeHead(200,{'content-type':mimes[extname(file)]});res.end(data);}
  catch{res.writeHead(404);res.end();}
 }).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const page=await browser.newPage();const external=[];
  page.on('request',req=>{if(!req.url().startsWith(origin+'/'))external.push(req.url());});
  await page.goto(origin+'/__recipes_test__');
  const actual=await page.evaluate(async()=>{
   const [l,c,s]=await Promise.all([import('/child-recipe-library.js'),import('/child-recipe-compatibility.js'),import('/child-recipe-search.js')]);
   const links=l.listChildRecipeSources();
   let withheld=false;try{s.createChildRecipeSearch();}catch(e){withheld=e.message==='trusted-reviewer-required';}
   return {links:links.length,allLinkOnly:links.every(x=>x.status==='link-only'&&x.title.bn&&x.recipe===null&&Object.isFrozen(x.source)),
    withheld,unknown:c.evaluateChildRecipeCompatibility().level,stores:[localStorage.length,sessionStorage.length]};
  });
  assert.deepEqual(actual,{links:7,allLinkOnly:true,withheld:true,unknown:'unresolved',stores:[0,0]});
  assert.deepEqual(external,[]);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});
