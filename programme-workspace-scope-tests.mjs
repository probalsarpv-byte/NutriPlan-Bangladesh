import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessGeneralProgrammeGroup as scope,requireGeneralProgrammeGroups,getUnderFiveLegacyProgrammes,ORIGINAL_DRAFT_KEY,ORIGINAL_PROGRAMMES_KEY} from './programme-workspace-scope.js';
import {operationsWorkspaceScope} from './child-operations-scope.js';
test('General boundary includes 5 and 60, holds crossing bands and unknown profiles',()=>{
 assert.equal(scope({minAge:5,maxAge:5}),'general');
 assert.equal(scope({age:{unit:'months',min:60,max:60}}),'general');
 assert.equal(scope({age:{unit:'months',min:59,max:60}}),'child-or-crossing');
 assert.equal(scope({minAge:4,maxAge:6}),'child-or-crossing');
 assert.equal(scope({minAge:5,maxAge:6,energyStrata:[{age:4}]}),'child-or-crossing');
 assert.equal(scope({minAge:null,maxAge:6}),'unknown');
 assert.throws(()=>requireGeneralProgrammeGroups([{profile:{minAge:4,maxAge:6}}]),/five|5/i);
});
test('Prior mixed or younger calendar JSON is surfaced unchanged and never written',()=>{
 const child={schema:1,id:'historic',name:'Fixture',groups:[{profile:{minAge:4,maxAge:6,count:40}}],entries:[{test:'untouched'}]};
 const safe={schema:1,id:'general',name:'General',groups:[{profile:{minAge:7,maxAge:9,count:10}}]};
 const byKey={[ORIGINAL_DRAFT_KEY]:JSON.stringify(child),[ORIGINAL_PROGRAMMES_KEY]:JSON.stringify([safe,child])};
 const storage={getItem:k=>byKey[k],setItem(){assert.fail('must not write legacy preview');}};
 const rows=getUnderFiveLegacyProgrammes(storage);
 assert.deepEqual(rows.map(x=>x.kind),['saved','draft']);
 assert.deepEqual(rows[0].programme,child);
 assert.equal(JSON.stringify(rows[1].programme),byKey[ORIGINAL_DRAFT_KEY]);
});
test('Institutional scope spans every review; unclassified history not active in either planner',()=>{
 const group=(min,max,unit='months',type='child')=>({type,age:{min,max,unit}});
 const stored=(...reviews)=>({institutional:{kind:'mixed',reviews:reviews.map(cohorts=>({plan:{cohorts}}))}});
 assert.equal(operationsWorkspaceScope(stored([group(6,8),group(24,35)])),'child');
 assert.equal(operationsWorkspaceScope(stored([group(60,60,'months','general')])),'general');
 assert.equal(operationsWorkspaceScope(stored([group(59,61)])),'quarantine');
 assert.equal(operationsWorkspaceScope(stored([group(11,11)],[group(61,65,'months','general')])),'quarantine');
 assert.equal(operationsWorkspaceScope({institutional:{kind:'migrated-child'}}),'child');
 assert.equal(operationsWorkspaceScope({schema:1,transactions:[]}),'quarantine');
 assert.equal(operationsWorkspaceScope({generalScope:{kind:'general-5plus-v1',minAgeYears:5,maxAgeYears:75}}),'general');
});
