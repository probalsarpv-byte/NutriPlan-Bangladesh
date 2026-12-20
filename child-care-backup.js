// Sensitive local transfer. Older registry merge-backup/import remains unchanged.
import {CHILD_DATABASE,emptyChildRegistry,validateChildRegistry,validateChildAssessment} from './child-storage.js';
import {parseChildDate,childToday} from './child-age-core.js';
import {careDraftKey,careProfileKey,careAnalysesKey,validateCareDraftEnvelope,validateCareProfileEnvelope,validateCareAnalyses} from './child-care-core.js';
import {MATERNAL_LINK_KEY,validateMaternalLinks} from './child-maternal-link.js';

export const CARE_TRANSFER_FORMAT='nutriplan-sensitive-child-care-transfer-v1';
export const CARE_TRANSFER_LIMIT=12_000_000;
const COMPONENT='registry',REGISTRY='current';
const arrays=['children','assessments','assessmentRevisions','referrals','referralRevisions'];
const equalKeys=(v,keys)=>v&&[Object.prototype,null].includes(Object.getPrototypeOf(v))&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const bytes=s=>new TextEncoder().encode(s).byteLength;
function dateAllowed(d,today){return d===null||(parseChildDate(d)!==null&&d<=today);}

export function validateCareTransfer(v,{today=childToday()}={}){
 if(!parseChildDate(today)||!equalKeys(v,['format','exportedOn','registry','metadata','maternal'])||
    v.format!==CARE_TRANSFER_FORMAT||v.exportedOn===null||!dateAllowed(v.exportedOn,today)||
    !Array.isArray(v.metadata)||v.metadata.length>10_000)throw Error('Unrecognized local child care transfer');
 const registry=validateChildRegistry(v.registry);
 const children=new Map(registry.children.map(c=>[c.id,c]));
 const visits=new Map(registry.children.map(c=>[c.id,[]]));
 for(const r of [...registry.assessments,...registry.assessmentRevisions])visits.get(r.childId).push(r);
 for(const k of arrays)for(const r of registry[k]){
  for(const f of ['dateOfBirth','assessmentDate','referralDate','completionDate'])
   if(r[f]!=null&&!dateAllowed(r[f],today))throw Error('Future date in child care transfer');
 }
 const seen=new Set(), usedVisitIds=new Set(registry.assessments.map(r=>r.id));
 const metadata=v.metadata.map(x=>{
  if(!equalKeys(x,['childId','profile','draft','analyses'])||seen.has(x.childId)||!children.has(x.childId)||
     !Array.isArray(x.analyses)||!x.profile&&!x.draft&&!x.analyses.length)throw Error('Unlinked or empty care metadata');
  seen.add(x.childId);
  const profile=x.profile===null?null:validateCareProfileEnvelope(x.profile,x.childId);
  if(profile&&(!dateAllowed(profile.registeredOn,today)||!dateAllowed(profile.profileStartedOn,today)||
      profile.history.some(y=>!dateAllowed(y.changedOn,today))))throw Error('Invalid profile transfer date');
  const draft=x.draft===null?null:validateCareDraftEnvelope(x.draft,x.childId,row=>validateChildAssessment(row,children.get(x.childId)));
  if(draft&&(!dateAllowed(draft.savedOn,today)||!dateAllowed(draft.row.assessmentDate,today)||
     usedVisitIds.has(draft.id)))throw Error('Invalid draft transfer date or visit linkage');
  if(draft)usedVisitIds.add(draft.id);
  const analyses=validateCareAnalyses(x.analyses,visits.get(x.childId));
  if(analyses.some(y=>!dateAllowed(y.savedOn,today)))throw Error('Invalid analysis transfer date');
  return {childId:x.childId,profile,draft,analyses};
 });
 const maternal=v.maternal===null?null:validateMaternalLinks(v.maternal);
 if(maternal&&(maternal.links.some(x=>!children.has(x.childId))||maternal.profileIds.some(id=>children.has(id))))
  throw Error('Invalid mother-child transfer linkage');
 return {format:CARE_TRANSFER_FORMAT,exportedOn:v.exportedOn,registry,metadata,maternal};
}
export function encodeCareTransfer(input,{consent=false,today=childToday()}={}){
 if(consent!==true)throw Error('Confirm sensitive local transfer export');
 const serialized=JSON.stringify(validateCareTransfer(input,{today}));
 if(bytes(serialized)>CARE_TRANSFER_LIMIT)throw Error('Local transfer exceeds 12 MB');
 return serialized;
}
export function decodeCareTransfer(text,{today=childToday()}={}){
 if(typeof text!=='string'||text.length>CARE_TRANSFER_LIMIT||bytes(text)>CARE_TRANSFER_LIMIT)throw Error('Choose a local transfer under 12 MB');
 let value;try{value=JSON.parse(text);}catch{throw Error('Not a valid local child care JSON transfer');}
 return validateCareTransfer(value,{today});
}
export async function openChildCareTransfer({indexedDB=globalThis.indexedDB,name=CHILD_DATABASE,today=childToday}={}){
 if(!indexedDB?.open)throw Error('Local storage unavailable');
 const db=await new Promise((resolve,reject)=>{
  const q=indexedDB.open(name,1);let blocked=false;
  q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains(COMPONENT))q.result.createObjectStore(COMPONENT);};
  q.onblocked=()=>{blocked=true;reject(Error('Close other tabs and retry local backup'));};
  q.onerror=()=>reject(q.error??Error('Local transfer storage unavailable'));
  q.onsuccess=()=>blocked?q.result.close():resolve(q.result);
 });
 db.onversionchange=()=>db.close();
 const previews=new WeakMap(), recovery=new WeakSet();
 function txn(mode,callback){
  return new Promise((resolve,reject)=>{
   let t,result,error;
   try{t=db.transaction(COMPONENT,mode);}catch(e){reject(e);return;}
   const st=t.objectStore(COMPONENT);
   const handle=fn=>()=>{try{fn();}catch(e){error=e;t.abort();}};
   try{callback(st,handle,v=>result=v);}catch(e){error=e;t.abort();}
   t.oncomplete=()=>resolve(result);
   t.onerror=()=>reject(error??t.error??Error('Local transfer transaction failed'));
   t.onabort=()=>reject(error??t.error??Error('Local transfer transaction aborted'));
  });
 }
 function confirmEmpty(st,handle,done){
  const k=st.getAllKeys();
  k.onsuccess=handle(()=>{
   // Unknown keys can carry additional care/clinical data. Never overwrite or merge them.
   if(k.result.some(x=>x!==REGISTRY))throw Error('Restore requires a verified empty child care database');
   const q=st.get(REGISTRY);
   q.onsuccess=handle(()=>{
    const registry=validateChildRegistry(q.result??emptyChildRegistry());
    if(registry.revision!==0||arrays.some(key=>registry[key].length))throw Error('Restore requires a fresh empty child care database');
    done();
   });
  });
 }
 function checkMaternalOnly(st,handle,resolve){
  const r=st.get(REGISTRY),m=st.get(MATERNAL_LINK_KEY);
  m.onsuccess=handle(()=>{
   const registry=validateChildRegistry(r.result??emptyChildRegistry());
   if(m.result===undefined){resolve('absent');return;}
   let state='valid';
   try{
    const v=validateMaternalLinks(m.result),ids=new Set(registry.children.map(c=>c.id));
    if(v.links.some(x=>!ids.has(x.childId))||v.profileIds.some(x=>ids.has(x)))throw Error('Invalid link attribution');
   }catch{state='invalid';}
   resolve(state);
  });
 }
 return {
  close:()=>db.close(),
  previewMaternalRecovery:async()=>{
   const state=await txn('readonly',checkMaternalOnly), token=Object.freeze({state});
   if(state==='invalid')recovery.add(token);
   return token;
  },
  recoverInvalidMaternalLinks:async(preview,{consent=false}={})=>{
   if(consent!==true||!recovery.has(preview))throw Error('Preview then confirm the optional local link recovery');
   await txn('readwrite',(st,handle,resolve)=>checkMaternalOnly(st,handle,state=>{
    if(state!=='invalid')throw Error('Optional link state changed. No records were removed.');
    st.delete(MATERNAL_LINK_KEY);resolve(true);
   }));
   recovery.delete(preview);return {removedOptionalLinks:true};
  },
  exportTransfer:async({consent=false}={})=>{
   if(consent!==true)throw Error('Confirm sensitive local transfer export');
   const value=await txn('readonly',(st,handle,resolve)=>{
    const r=st.get(REGISTRY),m=st.get(MATERNAL_LINK_KEY);
    m.onsuccess=handle(()=>{
     const registry=validateChildRegistry(r.result??emptyChildRegistry()),metadata=[];
     const v={format:CARE_TRANSFER_FORMAT,exportedOn:today(),registry,metadata,maternal:m.result??null};
     let left=registry.children.length;
     if(!left){resolve(v);return;}
     for(const c of registry.children){
      const p=st.get(careProfileKey(c.id)),d=st.get(careDraftKey(c.id)),a=st.get(careAnalysesKey(c.id));
      a.onsuccess=handle(()=>{
       const profile=p.result??null,draft=d.result??null,analyses=a.result??[];
       if(profile||draft||analyses.length)metadata.push({childId:c.id,profile,draft,analyses});
       if(!--left)resolve(v);
      });
     }
    });
   });
   return encodeCareTransfer(value,{consent,today:today()});
  },
  previewRestore:async text=>{
   const b=decodeCareTransfer(text,{today:today()});
   await txn('readonly',(st,handle,resolve)=>confirmEmpty(st,handle,()=>resolve(true)));
   const preview=Object.freeze({children:b.registry.children.length,visits:b.registry.assessments.length,visitRevisions:b.registry.assessmentRevisions.length,
    referrals:b.registry.referrals.length,profiles:b.metadata.filter(v=>v.profile).length,drafts:b.metadata.filter(v=>v.draft).length,
    analyses:b.metadata.reduce((s,v)=>s+v.analyses.length,0),maternalLinks:b.maternal?.links.length??0});
   previews.set(preview,b);return preview;
  },
  applyRestore:async(preview,{consent=false}={})=>{
   if(consent!==true||!previews.has(preview))throw Error('Preview and explicitly confirm the sensitive local restore');
   const v=validateCareTransfer(previews.get(preview),{today:today()});
   await txn('readwrite',(st,handle,resolve)=>confirmEmpty(st,handle,()=>{
    st.put(v.registry,REGISTRY);
    for(const x of v.metadata){
     if(x.profile)st.put(x.profile,careProfileKey(x.childId));
     if(x.draft)st.put(x.draft,careDraftKey(x.childId));
     if(x.analyses.length)st.put(x.analyses,careAnalysesKey(x.childId));
    }
    if(v.maternal)st.put(v.maternal,MATERNAL_LINK_KEY);
    resolve(true);
   }));
   previews.delete(preview);return preview;
  }
 };
}
