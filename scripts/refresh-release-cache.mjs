import fs from 'node:fs';
import {createHash} from 'node:crypto';

const root = new URL('../', import.meta.url);
const sw = new URL('sw.js', root);
const source = fs.readFileSync(sw, 'utf8');
const manifest = /^const PINNED=(\{[^\n]+\});$/m;
const previous = JSON.parse(source.match(manifest)[1]);
const version = JSON.parse(fs.readFileSync(new URL('version.json', root), 'utf8')).version;
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Expected a numeric release version');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const pinned = Object.fromEntries(Object.keys(previous).map(path => [path, digest(fs.readFileSync(new URL(path, root)))]));
const serialized = JSON.stringify(pinned);
const cacheName = 'nutriplan-v' + version + '-' + digest(serialized).slice(0, 12);
const changed = source.replace(/^const CACHE='[^']+';$/m, "const CACHE='" + cacheName + "';").replace(manifest, () => 'const PINNED=' + serialized + ';');
if (process.argv.includes('--check')) {
 if (changed !== source) throw new Error('Offline manifest is stale. Run node scripts/refresh-release-cache.mjs.');
} else fs.writeFileSync(sw, changed);
