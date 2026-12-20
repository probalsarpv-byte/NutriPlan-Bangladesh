import test from 'node:test';
import assert from 'node:assert/strict';
import {applyMaternalCommand,emptyMaternalLinks,removeMaternalChild,validateMaternalLinks,viewMaternalLinks} from './child-maternal-link.js';
const key=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const [a,b,p,q]=[1,2,3,4].map(key);
const empty=emptyMaternalLinks();
const cmd={type:'createAndLink',childId:a,consent:true};
const apply=(state,command=cmd,options={})=>applyMaternalCommand(state,command,{currentChildIds:[a,b],expectedRevision:state.revision,idFactory:()=>p,...options});
const linked=apply(empty);
test('record only opaque IDs, versioned permission and revision; original unchanged',()=>{
 assert.deepEqual(empty,emptyMaternalLinks());
 assert.deepEqual(linked,{version:1,revision:1,profileIds:[p],links:[{childId:a,profileId:p,consentScope:'browser-local-link-only-v1'}]});
});
test('strict opt-in and no personal/clinical fields or arbitrary payloads',()=>{
 for(const value of [false,'yes',1,undefined])assert.throws(()=>apply(empty,{...cmd,consent:value}),/permission/);
 for(const field of ['name','email','dob','populationId','dailyKcal','program'])assert.throws(()=>apply(empty,{...cmd,[field]:'test'}),/fields/);
 assert.throws(()=>validateMaternalLinks({...linked,links:[{...linked.links[0],name:'test'}]}),/fields/);
});
test('requires a live saved child and prevents ID collision',()=>{
 assert.throws(()=>apply(empty,{...cmd,childId:q}),/saved child/);
 assert.throws(()=>apply(empty,cmd,{idFactory:()=>a}),/Duplicate/);
 assert.throws(()=>apply(empty,cmd,{idFactory:()=>null}),/Invalid/);
});
test('siblings may share a pseudoprofile but a child has only one active link',()=>{
 const sibling=apply(linked,{type:'link',childId:b,profileId:p,consent:true});
 assert.equal(sibling.links.length,2);
 assert.throws(()=>apply(sibling,{type:'link',childId:b,profileId:p,consent:true}),/already linked/);
 assert.throws(()=>apply(linked,{type:'link',childId:b,profileId:q,consent:true}),/existing/);
});
test('stale writes rejected including stale destructive commands',()=>{
 assert.throws(()=>apply(linked,cmd,{expectedRevision:0}),/changed/);
 assert.throws(()=>apply(linked,{type:'clear',confirm:true},{expectedRevision:0}),/changed/);
});
test('unlink, delete profile or clear with confirmation only; unlink keeps profile',()=>{
 const unlink={type:'unlink',childId:a,confirm:true};
 assert.throws(()=>apply(linked,{...unlink,confirm:false}),/Confirm/);
 assert.deepEqual(apply(linked,unlink),{...linked,revision:2,links:[]});
 assert.deepEqual(apply(linked,{type:'deleteProfile',profileId:p,confirm:true}),{...empty,revision:2});
 assert.deepEqual(apply(linked,{type:'clear',confirm:true}),{...empty,revision:2});
});
test('child deletion removes only its association, suppresses orphan reads',()=>{
 const siblings=apply(linked,{type:'link',childId:b,profileId:p,consent:true});
 const result=removeMaternalChild(siblings,a);
 assert.deepEqual(result,{...siblings,revision:3,links:[siblings.links[1]]});
 assert.deepEqual(viewMaternalLinks(siblings,[b]),{...siblings,links:[siblings.links[1]]});
 assert.deepEqual(removeMaternalChild(result,a),result);
});
