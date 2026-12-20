// Local pseudonymous links only. No nutrition input or health assessment is copied.
export const MATERNAL_LINK_KEY='maternal-links-v1';
export const MATERNAL_CONSENT_SCOPE='browser-local-link-only-v1';
const DB='nutriplan-child-registry', STORE='registry', CHILD_KEY='current';
const MAX=10000, uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const own=(v,k)=>Object.hasOwn(v,k);
function shape(v,keys){
 if(!v||![Object.prototype,null].includes(Object.getPrototypeOf(v))||Object.keys(v).length!==keys.length||!keys.every(k=>own(v,k)))throw Error('Unexpected maternal link fields');
 return v;
}
function id(v){if(typeof v!=='string'||!uuid.test(v))throw Error('Invalid local maternal link identifier');return v;}
function childIds(rows){
 if(!Array.isArray(rows)||rows.length>MAX)throw Error('Current child registry required');
 return new Set(rows.map(id));
}
const safeRev=v=>Number.isSafeInteger(v)&&v>=0;
function next(v){if(!safeRev(v)||v===Number.MAX_SAFE_INTEGER)throw Error('Invalid or exhausted maternal link revision');return v+1;}
export function emptyMaternalLinks(){return {version:1,revision:0,profileIds:[],links:[]};}
export function validateMaternalLinks(input){
 const s=shape(input,['version','revision','profileIds','links']);
 if(s.version!==1||!safeRev(s.revision)||!Array.isArray(s.profileIds)||!Array.isArray(s.links)||s.profileIds.length>MAX||s.links.length>MAX)throw Error('Invalid maternal link snapshot');
 const profileIds=s.profileIds.map(id),ids=new Set(profileIds),seen=new Set();
 if(ids.size!==profileIds.length)throw Error('Duplicate maternal profile');
 const links=s.links.map(row=>{
  const r=shape(row,['childId','profileId','consentScope']), childId=id(r.childId), profileId=id(r.profileId);
  if(seen.has(childId)||!ids.has(profileId)||childId===profileId||r.consentScope!==MATERNAL_CONSENT_SCOPE)throw Error('Invalid maternal relationship');
  seen.add(childId);
  return {childId,profileId,consentScope:MATERNAL_CONSENT_SCOPE};
 });
 return {version:1,revision:s.revision,profileIds,links};
}
export function removeMaternalChild(input,childId){
 const s=validateMaternalLinks(input), k=id(childId), links=s.links.filter(x=>x.childId!==k);
 if(links.length!==s.links.length){s.links=links;s.revision=next(s.revision);}
 return s;
}
export function viewMaternalLinks(input,currentChildIds){
 const s=validateMaternalLinks(input), allowed=childIds(currentChildIds);
 return {...s,links:s.links.filter(x=>allowed.has(x.childId))};
}
const commands={
 createAndLink:['type','childId','consent'],
 link:['type','childId','profileId','consent'],
 unlink:['type','childId','confirm'],
 deleteProfile:['type','profileId','confirm'],
 clear:['type','confirm'],
};
export function applyMaternalCommand(input,command,{expectedRevision,currentChildIds,idFactory=()=>globalThis.crypto.randomUUID()}={}){
 const s=viewMaternalLinks(input,currentChildIds), allowed=childIds(currentChildIds);
 const type=command?.type;
 if(typeof type!=='string'||!own(commands,type))throw Error('Unknown maternal link action');
 shape(command,commands[type]);
 if(expectedRevision!==s.revision)throw Error('Maternal links changed. Reopen and review before saving.');
 const child=own(command,'childId')?id(command.childId):null;
 if(child!==null&&!allowed.has(child))throw Error('Choose a saved child from the current registry');
 if(type==='createAndLink'||type==='link'){
  if(command.consent!==true)throw Error('Confirm local linking permission first');
  if(s.links.some(x=>x.childId===child))throw Error('Child already linked; unlink before changing the relationship');
  let profile;
  if(type==='createAndLink'){
   profile=id(idFactory());
   if(allowed.has(profile)||s.profileIds.includes(profile))throw Error('Duplicate local identifier');
   s.profileIds.push(profile);
  }else{
   profile=id(command.profileId);
   if(!s.profileIds.includes(profile))throw Error('Choose an existing maternal profile');
  }
  s.links.push({childId:child,profileId:profile,consentScope:MATERNAL_CONSENT_SCOPE});
 }else{
  if(command.confirm!==true)throw Error('Confirm the requested deletion first');
  if(type==='unlink'){
   if(!s.links.some(x=>x.childId===child))throw Error('Child is not linked');
   s.links=s.links.filter(x=>x.childId!==child);
  }else if(type==='deleteProfile'){
   const profile=id(command.profileId);
   if(!s.profileIds.includes(profile))throw Error('Choose an existing maternal profile');
   s.profileIds=s.profileIds.filter(x=>x!==profile);
   s.links=s.links.filter(x=>x.profileId!==profile);
  }else{s.profileIds=[];s.links=[];}
 }
 s.revision=next(s.revision);
 return validateMaternalLinks(s);
}
export async function openMaternalLinkStore({indexedDB=globalThis.indexedDB,name=DB,idFactory}={}){
 if(!indexedDB?.open)throw Error('Local maternal link storage is unavailable');
 const db=await new Promise((resolve,reject)=>{
  const q=indexedDB.open(name,1);let blocked=false;
  q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(STORE))q.result.createObjectStore(STORE);};
  q.onsuccess=()=>blocked?q.result.close():resolve(q.result);
  q.onerror=()=>reject(q.error??Error('Could not open local maternal links'));
  q.onblocked=()=>{blocked=true;reject(Error('Local records are busy; close other tabs and retry'));};
 });
 db.onversionchange=()=>db.close();
 function run(command,expectedRevision){
  return new Promise((resolve,reject)=>{
   let tx;
   try{tx=db.transaction(STORE,command?'readwrite':'readonly');}catch(e){reject(e);return;}
   const store=tx.objectStore(STORE);
   const a=store.get(CHILD_KEY),b=store.get(MATERNAL_LINK_KEY);
   let result,cause;
   b.onsuccess=()=>{
    try{
     if(!Array.isArray(a.result?.children??[]))throw Error('Child registry unavailable');
     const currentChildIds=(a.result?.children??[]).map(x=>x.id);
     const state=b.result??emptyMaternalLinks();
     result=command?applyMaternalCommand(state,command,{currentChildIds,expectedRevision,idFactory}):viewMaternalLinks(state,currentChildIds);
     if(command)store.put(result,MATERNAL_LINK_KEY);
    }catch(e){cause=e;tx.abort();}
   };
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(cause??tx.error??Error('Local maternal link transaction aborted'));
   tx.onerror=()=>reject(cause??tx.error??Error('Local maternal link transaction failed'));
  });
 }
 return {read:()=>run(),save:(command,expectedRevision)=>run(command,expectedRevision),close:()=>db.close()};
}
