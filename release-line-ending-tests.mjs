import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';

const root = new URL('.', import.meta.url);
const read = name => readFileSync(new URL(name, root));
const sw = read('sw.js').toString('utf8');
const pinned = JSON.parse(sw.match(/^const PINNED=(\{[^\n]+\});$/m)[1]);
const mutable = JSON.parse(sw.match(/^const MUTABLE=(\[[^\n]+\]);$/m)[1]);
const releaseManifest = JSON.parse(read('RELEASE-ASSET-MANIFEST.json'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const gitAttributes = names => {
  const fields = execFileSync('git', ['check-attr', '-z', 'text', 'eol', '--', ...names], {cwd: root, encoding: 'utf8'}).split('\0');
  const attributes = new Map(names.map(name => [name, new Map()]));
  for (let i = 0; i + 2 < fields.length; i += 3) attributes.get(fields[i]).set(fields[i + 1], fields[i + 2]);
  return attributes;
};

test('all pinned assets have explicit LF checkout attributes and canonical bytes', () => {
  const attributesByPath = gitAttributes([...Object.keys(pinned), ...mutable]);
  for (const [name, expected] of Object.entries(pinned)) {
    const bytes = read(name);
    assert.equal(sha256(bytes), expected, `${name} does not match sw.js`);

    const values = attributesByPath.get(name);
    if (name.startsWith('data/who-child-growth/')) {
      assert.equal(values.get('text'), 'unset', `${name} upstream data must remain byte-preserved`);
      continue;
    }
    assert.equal(values.get('text'), 'set', `${name} text attribute`);
    assert.equal(values.get('eol'), 'lf', `${name} eol attribute`);
    assert.equal(bytes.includes(Buffer.from('\r\n')), false, `${name} contains CRLF`);
  }
  for (const name of mutable) {
    const bytes = read(name);
    const values = attributesByPath.get(name);
    assert.equal(values.get('text'), 'set', `${name} text attribute`);
    assert.equal(values.get('eol'), 'lf', `${name} eol attribute`);
    assert.equal(bytes.includes(Buffer.from('\r\n')), false, `${name} contains CRLF`);
    assert.equal(releaseManifest.assets[name].bytes, bytes.length, `${name} manifest byte count`);
    assert.equal(releaseManifest.assets[name].sha256, sha256(bytes), `${name} manifest hash`);
  }
});

test('LF canonical bytes and CRLF-transformed bytes cannot share a release hash', () => {
  const lf = Buffer.from('first\nsecond\n');
  const crlf = Buffer.from('first\r\nsecond\r\n');
  assert.notEqual(sha256(lf), sha256(crlf));
});

test('fresh Windows-style and LF Git checkouts produce identical release bytes', () => {
  const temp = mkdtempSync(join(tmpdir(), 'nutriplan-eol-'));
  try {
    const repository = join(temp, 'source');
    execFileSync('git', ['init', '--quiet', repository]);
    writeFileSync(join(repository, '.gitattributes'), '*.js text eol=lf\n');
    writeFileSync(join(repository, 'probe.js'), 'first\nsecond\n');
    execFileSync('git', ['-C', repository, '-c', 'user.name=EOL test', '-c', 'user.email=eol@example.invalid', 'add', '.']);
    execFileSync('git', ['-C', repository, '-c', 'user.name=EOL test', '-c', 'user.email=eol@example.invalid', 'commit', '--quiet', '-m', 'fixture']);

    const windows = join(temp, 'windows');
    const lf = join(temp, 'lf');
    execFileSync('git', ['-c', 'core.autocrlf=true', 'clone', '--quiet', repository, windows]);
    execFileSync('git', ['-c', 'core.autocrlf=false', 'clone', '--quiet', repository, lf]);
    const windowsBytes = readFileSync(join(windows, 'probe.js'));
    const lfBytes = readFileSync(join(lf, 'probe.js'));
    assert.deepEqual(windowsBytes, lfBytes);
    assert.equal(windowsBytes.includes(Buffer.from('\r\n')), false);
    assert.equal(sha256(windowsBytes), sha256(Buffer.from('first\nsecond\n')));
  } finally {
    rmSync(temp, {recursive: true, force: true});
  }
});

test('release cache and asset manifests validate without rewriting pinned hashes', () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, ['scripts/refresh-release-cache.mjs', '--check'], {cwd: root, stdio: 'pipe'}));
  assert.doesNotThrow(() => execFileSync(process.execPath, ['scripts/check-offline-closure.mjs'], {cwd: root, stdio: 'pipe'}));
  assert.doesNotThrow(() => execFileSync(process.execPath, ['scripts/write-release-assets.mjs', '--check'], {cwd: root, stdio: 'pipe'}));
});
