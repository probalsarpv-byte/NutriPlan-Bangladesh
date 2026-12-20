import {openMaternalLinkStore} from './child-maternal-link.js';

// Mount only for a current saved child. Do not call with a synthetic demo ID.
export function maternalLinkPanel({childId,demo=false,language='en',openStore=openMaternalLinkStore}={}){
 if(!childId||demo)return null;
 const en=language!=='bn',t=(a,b)=>en?a:b;
 const el=(tag,word)=>{const x=document.createElement(tag);if(word)x.textContent=word;return x;};
 const button=word=>{const x=el('button',word);x.type='button';return x;};
 const title=t('Optional mother–child link','ঐচ্ছিক মা–শিশু সংযোগ');
 const pane=el('section');pane.className='cn-box cn-no-print';pane.setAttribute('aria-label',title);
 const out=el('div');out.setAttribute('role','status');out.setAttribute('aria-live','polite');
 const controls=el('div');
 pane.append(el('h3',title),el('p',t(
  'Optional coordination on this browser only. The profile has no name or clinical information and is not a Meal Planner group. Linking changes no assessment, referral or nutrition targets. Local records are not encrypted.',
  'শুধু এই ব্রাউজারে সমন্বয়ের জন্য। প্রোফাইলে নাম বা চিকিৎসার তথ্য নেই; এটি মিল প্ল্যানারের কোনো দল নয়। সংযোগে মূল্যায়ন, রেফারাল বা পুষ্টির লক্ষ্য বদলায় না। স্থানীয় তথ্য এনক্রিপ্ট করা নেই।'
 )),out,controls);
 const code=id=>t('Maternal profile ','মায়ের প্রোফাইল ')+id.slice(-12).toUpperCase();
 let pending=false;
 function announce(text){out.textContent=text;}
 async function run(command,revision,text=''){
  if(pending)return;
  pending=true;controls.replaceChildren();let db;
  announce(t('Loading local links…','স্থানীয় সংযোগ লোড হচ্ছে…'));
  try{
   db=await openStore();
   const state=command?await db.save(command,revision):await db.read();
   announce(text);
   paint(state);
  }catch(e){
   // Avoid echoing implementation errors or unexpected data in a sensitive panel.
   announce(t('The action could not be confirmed. Reload the links before trying again.','কাজটি নিশ্চিত করা যায়নি। আবার চেষ্টা করার আগে সংযোগগুলো রিলোড করুন।'));
   const reload=button(t('Reload links','সংযোগ রিলোড করুন'));reload.addEventListener('click',()=>run());controls.append(reload);
  }finally{db?.close();pending=false;}
 }
 function paint(state){
  const link=state.links.find(x=>x.childId===childId);
  const revision=state.revision;
  if(link){
   controls.append(el('p',t('Linked to: ','সংযুক্ত: ')+code(link.profileId)));
   const remove=button(t('Unlink this child','এই শিশুর সংযোগ সরান'));
   remove.addEventListener('click',()=>{
    if(!window.confirm(t('Remove only this link? The child record and maternal profile stay.','শুধু এই সংযোগটি সরাবেন? শিশুর রেকর্ড ও মায়ের প্রোফাইল থাকবে।')))return;
    run({type:'unlink',childId,confirm:true},revision,t('Child unlinked.','শিশুর সংযোগ সরানো হয়েছে।'));
   });
   controls.append(remove);
  }else{
   const label=el('label'), yes=el('input');yes.type='checkbox';
   label.append(yes,document.createTextNode(t(
      ' I confirm I have permission to keep this link in this browser.',
      ' এই ব্রাউজারে সংযোগটি রাখার অনুমতি আছে বলে নিশ্চিত করছি।'
   )));
   const actions=el('div');actions.className='cn-actions';
   const create=button(t('Create local profile and link','স্থানীয় প্রোফাইল তৈরি করে সংযোগ করুন'));create.disabled=true;
   create.addEventListener('click',()=>run({type:'createAndLink',childId,consent:yes.checked},revision,t('Local link saved.','স্থানীয় সংযোগ সেভ হয়েছে।')));
   actions.append(create);
   let select, existing;
   if(state.profileIds.length){
    const choose=el('label',t('Existing profile code ','বিদ্যমান প্রোফাইল কোড '));select=el('select');
    const prompt=el('option',t('Choose a profile','প্রোফাইল বেছে নিন'));prompt.value='';select.append(prompt);
    state.profileIds.forEach(id=>{const o=el('option',code(id));o.value=id;select.append(o);});
    choose.append(select);
    existing=button(t('Link to selected local profile','বেছে নেওয়া স্থানীয় প্রোফাইলে সংযোগ করুন'));existing.disabled=true;
    existing.addEventListener('click',()=>run({type:'link',childId,profileId:select.value,consent:yes.checked},revision,t('Local link saved.','স্থানীয় সংযোগ সেভ হয়েছে।')));
    select.addEventListener('change',()=>{existing.disabled=!yes.checked||!select.value;});
    actions.append(choose,existing);
   }
   yes.addEventListener('change',()=>{create.disabled=!yes.checked;if(existing)existing.disabled=!yes.checked||!select.value;});
   controls.append(label,actions);
  }
  if(state.profileIds.length){
   const manage=el('details');
   manage.append(el('summary',t('Manage local maternal profiles','স্থানীয় মায়ের প্রোফাইল পরিচালনা')));
   const list=el('ul');
   state.profileIds.forEach(profileId=>{
    const li=el('li'), count=state.links.filter(x=>x.profileId===profileId).length;
    const drop=button(t('Delete profile','প্রোফাইল মুছুন'));drop.setAttribute('aria-label',t('Delete ','মুছুন: ')+code(profileId));
    li.append(el('span',code(profileId)+t(' · Links: ',' · সংযোগ: ')+count+' '),drop);
    drop.addEventListener('click',()=>{
     if(!window.confirm(t('Delete this local profile and all its links? No child records will be deleted.','এই স্থানীয় প্রোফাইল এবং এর সব সংযোগ মুছবেন? কোনো শিশুর রেকর্ড মুছবে না।')))return;
     run({type:'deleteProfile',profileId,confirm:true},revision,t('Local profile deleted.','স্থানীয় প্রোফাইল মুছে ফেলা হয়েছে।'));
    });
    list.append(li);
   });
   manage.append(list);
   const clear=button(t('Delete all local maternal profiles and links','সব স্থানীয় মায়ের প্রোফাইল ও সংযোগ মুছুন'));
   clear.addEventListener('click',()=>{
    if(!window.confirm(t('Delete every local maternal profile and link in this browser? Child records stay.','এই ব্রাউজারের সব স্থানীয় মায়ের প্রোফাইল ও সংযোগ মুছবেন? শিশুর রেকর্ড থাকবে।')))return;
    run({type:'clear',confirm:true},revision,t('All local maternal links and profiles deleted.','সব স্থানীয় মায়ের সংযোগ ও প্রোফাইল মুছে ফেলা হয়েছে।'));
   });
   manage.append(clear);controls.append(manage);
  }
 }
 run();return pane;
}
