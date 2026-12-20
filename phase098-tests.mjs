import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dhakaDateISO,dates} from './completion-core.js';
import {validateProgramme} from './unified-menu-core.js';
import {validateSchedule} from './programme-requirements-core.js';
import {foodStateSignature,writeFoodState} from './food-storage-core.js';

const d='2026-12-20';
assert.equal(dhakaDateISO(new Date('2026-12-19T17:59:59Z')),'2026-12-19');
assert.equal(dhakaDateISO(new Date('2026-12-19T18:00:00Z')),d);
assert.deepEqual(dates('2024-02-28',3),['2024-02-28','2024-02-29','2024-03-01']);
assert.throws(()=>dates('9999-12-31',2),/Invalid date/);
assert.throws(()=>dates(['2026-12-20'],1),/Invalid date/);
const guide=JSON.parse(readFileSync('data/guidelines-2025.json','utf8'));
const one=[{id:'lunch',share:40}];
const p={schema:1,id:'p',name:'P',start:d,end:d,coverageMode:'partial',distribution:'custom',referenceAccepted:false,slots:one,groups:[{id:'g',profile:{label:'A',count:1,minAge:25,maxAge:25,sex:'M',stage:'base',iron:'10',zinc:'moderate',menarche:'unknown',energy:2000,energySource:'Fixture',energyMode:'custom'}}],componentCoverage:{},recipes:[],entries:[]};
assert.throws(()=>validateSchedule({...p,days:1}),/partial/);
assert.throws(()=>validateProgramme(guide,p),/partial/);
assert.doesNotThrow(()=>validateProgramme(guide,p,{draft:true}));
assert.equal(validateProgramme(guide,{...p,coverageMode:'single'}).coverage,40);
assert.equal(validateProgramme(guide,{...p,slots:[...one,{id:'dinner',share:20}]}).coverage,60);

// Model the atomic read/write transaction, including rollback on abort.
function fakeDb() {
 let records=new Map(), rejectWrites=false;
 const db={transaction(){
  const staged=new Map(records);let aborted=false;
  const tx={abort(){aborted=true;queueMicrotask(()=>tx.onabort());},objectStore(){return {
   get(key){const r={result:staged.get(key)};queueMicrotask(()=>{r.onsuccess();if(!aborted){records=staged;tx.oncomplete();}});return r;},
   put(value,key){if(rejectWrites&&key==='state')throw new Error('Storage write failed');staged.set(key,structuredClone(value));}
  };}};return tx;
 }};
 return {db,get:key=>records.get(key),fail:()=>{rejectWrites=true;}};
}
const x=fakeDb(),a={revision:1,foods:[{code:'test-A'}]},b={revision:2,foods:[{code:'test-B'}]};
await writeFoodState(x.db,a,foodStateSignature(null));
await writeFoodState(x.db,b,foodStateSignature(a),'prior');
assert.deepEqual(x.get('state'),b);assert.deepEqual(x.get('prior'),a);
await assert.rejects(writeFoodState(x.db,a,foodStateSignature(a),'prior'),/another tab/);
assert.deepEqual(x.get('state'),b);assert.deepEqual(x.get('prior'),a);
x.fail();await assert.rejects(writeFoodState(x.db,a,foodStateSignature(b),'prior'),/Storage write failed/);
assert.deepEqual(x.get('state'),b);assert.deepEqual(x.get('prior'),a);
console.log('PASS v0.9.8: Dhaka ISO date boundaries, schedule-mode parity, stale write rejection and atomic rollback copy.');
