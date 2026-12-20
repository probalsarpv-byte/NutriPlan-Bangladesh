import {openChildCareTransfer,CARE_TRANSFER_LIMIT} from './child-care-backup.js';

export function mountCareTransferPanel(host,{language='en',demo=false,onRestored}={}){
 if(demo)return null;
 const t=(en,bn)=>language==='bn'?bn:en;
 const n=(tag,text)=>{const x=document.createElement(tag);if(text!=null)x.textContent=text;return x;};
 const box=n('details');box.className='cn-box cn-no-print';box.append(n('summary',t('Sensitive local care transfer (not ordinary backup)','সংবেদনশীল স্থানীয় সেবা স্থানান্তর (সাধারণ ব্যাকআপ নয়)')));
 box.append(n('p',t('This readable file can contain optional names, dates, health records, incomplete drafts and local mother–child links. Store it privately, never upload it publicly, and only transfer to a fresh browser profile. Child-diet, calendar and stock records are not included.','এই পড়া যায় এমন ফাইলে ঐচ্ছিক নাম, তারিখ, স্বাস্থ্যতথ্য, অসম্পূর্ণ খসড়া ও স্থানীয় মা–শিশু সংযোগ থাকতে পারে। ব্যক্তিগতভাবে রাখুন, প্রকাশ্যে আপলোড করবেন না, এবং শুধু নতুন ব্রাউজার প্রোফাইলে স্থানান্তর করুন। শিশু খাদ্য পরিকল্পনা, ক্যালেন্ডার ও মজুতের রেকর্ড এতে নেই।')));
 const info=n('div'), status=n('p','');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const label=n('label',t('Choose a private local transfer JSON file','ব্যক্তিগত স্থানীয় স্থানান্তর JSON ফাইল বাছুন'));
 const file=n('input');file.type='file';file.accept='.json,application/json';label.append(file);
 let db,token,busy=false;
 function clear(){token=null;db?.close();db=null;info.replaceChildren();}
 file.addEventListener('change',clear);
 const act=fn=>async()=>{
  if(busy)return;busy=true;
  try{await fn();}
  catch{status.textContent=t('Transfer not completed. Check the file and use a fresh browser profile with no existing child records for restore.','স্থানান্তর সম্পন্ন হয়নি। ফাইল যাচাই করুন; ফিরিয়ে আনতে আগের শিশু রেকর্ড নেই এমন নতুন ব্রাউজার প্রোফাইল ব্যবহার করুন।');clear();}
  finally{busy=false;}
 };
 const button=(text,fn)=>{const b=n('button',text);b.type='button';b.addEventListener('click',act(fn));return b;};
 const getDB=async()=>db??(db=await openChildCareTransfer());
 box.append(button(t('Export sensitive local care transfer','সংবেদনশীল স্থানীয় সেবা স্থানান্তর ফাইল নিন'),async()=>{
  if(!globalThis.confirm(t('Download an unencrypted local transfer containing names or health data if present?','নাম বা স্বাস্থ্যতথ্য থাকলে তা-সহ এনক্রিপশনবিহীন স্থানান্তর ফাইল ডাউনলোড করবেন?')))return;
  const local=await openChildCareTransfer();let text;
  try{text=await local.exportTransfer({consent:true});}finally{local.close();}
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  const a=n('a');a.href=url;a.download='nutriplan-sensitive-child-care-transfer.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  status.textContent=t('Sensitive transfer prepared for local download only.','শুধু স্থানীয় ডাউনলোডের জন্য সংবেদনশীল স্থানান্তর ফাইল তৈরি হয়েছে।');
 }),label,button(t('Preview restore counts','ফিরিয়ে আনার আগে রেকর্ডের সংখ্যা দেখুন'),async()=>{
  clear();const selected=file.files?.[0];
  if(!selected||selected.size>CARE_TRANSFER_LIMIT)throw Error('Invalid local transfer size');
  const connection=await getDB();
  token=await connection.previewRestore(await selected.text());
  if(file.files?.[0]!==selected){clear();return;}
  const nf=new Intl.NumberFormat(language==='bn'?'bn-BD':'en');
  const labels={children:t('Children','শিশু'),visits:t('Visits','মূল্যায়ন'),visitRevisions:t('Visit revisions','মূল্যায়ন সংস্করণ'),referrals:t('Referrals','রেফারাল'),
   profiles:t('Profiles','প্রোফাইল'),drafts:t('Drafts','খসড়া'),analyses:t('Analysis records','বিশ্লেষণ রেকর্ড'),maternalLinks:t('Mother–child links','মা–শিশু সংযোগ')};
  const list=n('ul');for(const [key,val] of Object.entries(token))list.append(n('li',labels[key]+': '+nf.format(val)));
  info.append(list,button(t('Restore into empty local child care','খালি স্থানীয় শিশু সেবা ডেটাবেসে ফিরিয়ে আনুন'),async()=>{
   if(!token||!globalThis.confirm(t('Restore this sensitive transfer into this empty local child care database? Nothing will merge or overwrite existing records.','এই সংবেদনশীল ফাইল খালি স্থানীয় শিশু সেবা ডেটাবেসে ফিরিয়ে আনবেন? বিদ্যমান রেকর্ড একত্র বা বদলানো হবে না।')))return;
   await connection.applyRestore(token,{consent:true});clear();file.value='';
   status.textContent=t('Local care transfer restored.','স্থানীয় সেবা রেকর্ড ফিরিয়ে আনা হয়েছে।');await onRestored?.();
  }));
  status.textContent=t('Counts preview only. Nothing has been written.','শুধু সংখ্যা দেখানো হয়েছে। কোনো তথ্য লেখা হয়নি।');
 }),status,info);
 box.append(button(t('Check damaged optional mother–child links','ক্ষতিগ্রস্ত ঐচ্ছিক মা–শিশু সংযোগ যাচাই করুন'),async()=>{
  const local=await openChildCareTransfer();
  try{
   const check=await local.previewMaternalRecovery();
   if(check.state!=='invalid'){
    status.textContent=t('No damaged optional mother–child link data found. Nothing removed.','ক্ষতিগ্রস্ত ঐচ্ছিক মা–শিশু সংযোগ পাওয়া যায়নি। কিছু মুছিনি।');return;
   }
   if(!globalThis.confirm(t('The optional mother–child link data is malformed. Remove only the damaged local link collection and its profiles? Children, visits, referrals and clinical observations are not removed.','ঐচ্ছিক মা–শিশু সংযোগের তথ্য ক্ষতিগ্রস্ত। শুধু ক্ষতিগ্রস্ত সংযোগের তালিকা ও তার প্রোফাইল মুছবেন? শিশু, মূল্যায়ন, রেফারাল ও স্বাস্থ্যতথ্য মুছবে না।')))return;
   await local.recoverInvalidMaternalLinks(check,{consent:true});
   status.textContent=t('Only the damaged optional link collection was removed.','শুধু ক্ষতিগ্রস্ত ঐচ্ছিক সংযোগের তালিকা মুছে ফেলা হয়েছে।');
  }finally{local.close();}
 }));
 host.append(box);
 return {dispose:()=>{clear();box.remove();}};
}
