import { readFileSync, existsSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { createHash } from 'node:crypto';
const root = resolve(process.argv[2] ?? '.');
const read = file => readFileSync(resolve(root,file));
const sw = read('sw.js').toString();
const manifest = JSON.parse(sw.match(/^const PINNED=(\{[^\n]+\});$/m)?.[1] ?? '{}');
const mutable = JSON.parse(sw.match(/^const MUTABLE=(\[[^\n]+\]);$/m)?.[1] ?? '[]');
if (!manifest['index.html']) throw new Error('Missing entrypoint in offline manifest');
const webAssets = new Set([...Object.keys(manifest),...mutable]);
const errs = [];
for (const name of webAssets) {
 if (!existsSync(resolve(root,name))) { errs.push('missing: '+name); continue; }
 if (Object.hasOwn(manifest,name) && createHash('sha256').update(read(name)).digest('hex')!==manifest[name]) errs.push('stale hash: '+name);
}
function local(entry,x) {
 if (!x.startsWith('./')&&!x.startsWith('../')) return;
 const name=posix.normalize(posix.join(posix.dirname(entry),x.split(/[?#]/,1)[0]));
 if (name.endsWith('.js')&&!webAssets.has(name)) errs.push('unpinned JS dependency: '+entry+' => '+name);
}
for (const entry of webAssets) {
 if (!entry.endsWith('.js')||!existsSync(resolve(root,entry))) continue;
 const source=read(entry).toString();
 for(const m of source.matchAll(/\b(?:import|export)\s*(?:[^;'"`\n]+?\s+from\s*)?['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]/g)){
  local(entry,m[1]??m[2]);
 }
}
const index=read('index.html').toString();
for(const m of index.matchAll(/<script\b[^>]*\bsrc=['"]([^'"]+)['"]/gi)){
 const name=m[1].replace(/^\.\//,'').split(/[?#]/,1)[0];
 if(name.endsWith('.js')&&!webAssets.has(name)&&!(/^https?:/.test(name))) errs.push('unpinned script entrypoint: '+name);
}
if(errs.length) {
 console.error([...new Set(errs)].join('\n'));
 process.exitCode=1;
}else{
 console.log('Offline static JS dependency and asset integrity check passed ('+webAssets.size+' listed assets).');
}
