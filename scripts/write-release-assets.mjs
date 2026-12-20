import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=(name)=>readFileSync(new URL(name,root));
const sum=bytes=>createHash('sha256').update(bytes).digest('hex');
const sw=read('sw.js').toString();
const pinned=JSON.parse(sw.match(/^const PINNED=(\{[^\n]+\});$/m)[1]);
const mutable=JSON.parse(sw.match(/^const MUTABLE=(\[[^\n]+\]);$/m)[1]);
const version=JSON.parse(read('version.json')).version;
const assets=Object.fromEntries([...new Set(['sw.js',...Object.keys(pinned),...mutable])].sort().map(name=>{
 const bytes=read(name),sha256=sum(bytes);
 if(pinned[name]&&pinned[name]!==sha256)throw Error('Cache does not pin the packaged bytes for '+name);
 return [name,{bytes:bytes.length,sha256,cache:pinned[name]?'pinned':mutable.includes(name)?'mutable':'worker'}];
}));
const output=JSON.stringify({schema:1,version,baseline:'2dd803960ad4bfc2f1d2da5f6f654e8c59e98449',workerCache:sw.match(/^const CACHE='([^']+)';$/m)[1],assets},null,2)+'\n';
const target=new URL('RELEASE-ASSET-MANIFEST.json',root);
if(process.argv.includes('--check')){
 if(readFileSync(target,'utf8')!==output)throw Error('Release asset manifest is stale');
}else writeFileSync(target,output);
