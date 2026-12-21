import {listChildRecipeSources} from './child-recipe-library.js';
import {GUIDELINE_RECIPE_FACTS,GUIDELINE_DOCUMENT,RECIPE_BOOK} from './guideline-recipe-data.js';
import {prepareGuidelineRecipe} from './guideline-recipe-core.js';
import {getFoodState} from './app.js';
import {bnOf,nameOf} from './core.js';
import {getRecipeProfiles,openGuidelineRecipeDraft} from './recipe-ui.js';

export function mountChildGuidelineLibrary(host,{lang='en',stayInChild=false,onOpenDraft=null}={}){
 const doc=host.ownerDocument,bn=lang==='bn',t=(en,b)=>bn?b:en;
 const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const link=(text,url)=>{const a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;};
 const fmt=x=>x==null?'—':new Intl.NumberFormat(bn?'bn-BD':'en',{maximumFractionDigits:2}).format(x);
 const makeTable=(head,rows)=>{const sc=el('div');sc.className='cn-scroll';const tab=el('table'),thead=el('thead'),tr=el('tr'),body=el('tbody');
 for(const h of head){const c=el('th',h);c.scope='col';tr.append(c);}
 for(const row of rows){const r=el('tr');for(const item of row)r.append(el('td',item));body.append(r);}
 thead.append(tr);tab.append(thead,body);sc.append(tab);return sc;};
 const details=el('details');details.className=stayInChild?'cn-box cn-guideline-recipe':'cn-box';details.setAttribute('data-no-translate','');
 details.append(el('summary',t('Guideline recipe calculator and sources','নির্দেশিকাভিত্তিক রেসিপি হিসাব ও উৎস')),
  el('p',t('Source ingredient weights and batch yields, mapped to the Bangladesh Food Composition Table. Reported yields are not a measurement of your batch or a recommended portion.','উৎসে দেওয়া উপকরণের ওজন ও রান্নার ফলন বাংলাদেশ খাদ্য উপাদান সারণির সঙ্গে মিলিয়ে হিসাব করা হয়েছে। প্রকাশিত ফলন আপনার রান্নার মাপ বা শিশুর জন্য নির্ধারিত পরিবেশন নয়।')));
 if(!stayInChild)details.append(link(t('Bangladesh National Dietary Guidelines 2025 · printed p. 41','বাংলাদেশের জাতীয় খাদ্য নির্দেশিকা ২০২৫ · মুদ্রিত পৃষ্ঠা ৪১'),GUIDELINE_DOCUMENT));
 const label=el('label',t('Recipe','রেসিপি')),select=el('select');
 for(const r of GUIDELINE_RECIPE_FACTS){const option=el('option',bn?r.bn:r.en);option.value=r.id;select.append(option);}
 select.value='egg-khichuri';label.append(select);details.append(label);
 details.append(el('p',t('All 11 recipes from the booklet. These calculations are not child feeding recommendations.','বুকলেটের ১১টি রেসিপিই এখানে আছে। এই হিসাব শিশুর জন্য খাবারের সুপারিশ নয়।')));
 const body=el('div');if(stayInChild)body.className='cn-guideline-recipe__body';body.setAttribute('aria-live','polite');details.append(body);
 function render(){
  const f=GUIDELINE_RECIPE_FACTS.find(r=>r.id===select.value);if(!f)return;
  body.replaceChildren(el('h3',bn?f.bn:f.en),
   stayInChild?el('p',t('Booklet page ','বুকলেটের পৃষ্ঠা ')+fmt(f.page)+t(' · See Nutrient references.',' · উৎস পুষ্টি রেফারেন্সে।')):link(t('FAO Bangladesh / BBF booklet · PDF page ','FAO বাংলাদেশ / BBF বুকলেট · PDF পৃষ্ঠা ')+fmt(f.page),RECIPE_BOOK+'#page='+f.page));
  body.append(el('p',f.guideline?t('Named in the 2025 national guideline; gram values are from the linked booklet.','২০২৫ জাতীয় নির্দেশিকায় নাম উল্লেখ আছে; গ্রামের তথ্য সংযুক্ত বুকলেট থেকে।'):t('Additional recipe example from the FAO Bangladesh / BBF booklet.','FAO বাংলাদেশ / BBF বুকলেটের অতিরিক্ত উদাহরণ।')));
  if(f.addedSugar){const p=el('p',t('Historical source contains added sugar. This calculation is for reference, not a feeding recommendation. ','পুরোনো উৎসের রেসিপিতে যোগ করা চিনি বা গুড় আছে। এটি তথ্যের হিসাব, শিশুকে খাওয়ানোর সুপারিশ নয়। '));if(!stayInChild)p.append(link(t('Current WHO guidance','বর্তমান WHO নির্দেশনা'),'https://www.who.int/news-room/fact-sheets/detail/healthy-diet'));body.append(p);}
  if(f.note)body.append(el('p',bn?f.noteBn:f.note));
  if(f.issue){body.append(el('p',bn?f.issueBn:f.issue));}
  if(f.issue&&!stayInChild)body.append(link(t('Bangla booklet: same conflicting page','বাংলা বুকলেট: একই পাতার অসঙ্গতি'),'https://www.fao.org/fileadmin/user_upload/nutrition/docs/education/resources/by_country/Bangladesh/BA-Recipe_booklet_complementary_feeding_Bangla.pdf#page=21'));
  const byId=new Map((getFoodState()?.foods??[]).map(food=>[food.code,food]));
  body.append(makeTable([t('Source ingredient','উৎসের উপকরণ'),(f.estimatedWeights?t('Example g','উদাহরণের গ্রাম'):t('Source g','উৎসের গ্রাম')),t('FCT Food ID','FCT Food ID'),t('Mapping','মিলের ধরন')],
   f.rows.map(x=>[bn?x.bn:x.en,fmt(x.g),x.usage==='discard'?'—':x.code?(byId.has(x.code)?x.code+' · '+(bn?bnOf(byId.get(x.code))||nameOf(byId.get(x.code)):nameOf(byId.get(x.code))):x.code):'—',x.usage==='discard'?t('Soak and discard; not included','ভিজিয়ে ফেলে দেওয়া; হিসাবে নেই'):!x.code?t('Not mapped','মেলেনি'):x.choice?t('Suggested variant; verify actual food','প্রস্তাবিত ধরন; আসল উপকরণ যাচাই করুন'):t('Mapped','মিলেছে')])));
  let p;try{p=prepareGuidelineRecipe(f.id,getFoodState(),getRecipeProfiles()??[],{lang});}catch{body.append(el('p',t('The food and cooking databases are loading. Open this section again or try the refresh button.','খাবার ও রান্নার ডেটাবেজ লোড হচ্ছে। একটু পরে এই অংশ খুলুন, অথবা নিচের বোতাম চাপুন।')));return;}
  if(!f.dryBasis)body.append(el('p',t('Published cooked batch: ','উৎসে রান্নার পর মোট: ')+fmt(f.cookedG)+t(' g; counted food and water input: ',' গ্রাম; হিসাবে ধরা খাবার ও পানি: ')+fmt(p.inputG)+t(' g; batch yield: ',' গ্রাম; ফলন: ')+fmt(100*f.cookedG/p.inputG)+'%'));
  if(f.printedRawG!=null&&p.ingredientSumG!==f.printedRawG)body.append(el('p',t('Listed weights add to ','তালিকার ওজন যোগ করলে ')+fmt(p.ingredientSumG)+t(' g; booklet printed total: ',' গ্রাম; বইয়ে মোট লেখা ')+fmt(f.printedRawG)+t(' g. Calculated from the ingredient lines, not the printed total.',' গ্রাম। হিসাবের জন্য তালিকার উপকরণগুলোর ওজন ব্যবহার হয়েছে।')));
  if(!p.result)return;
  const keys=['energy_kcal','protein_g','carb_g','fat_g','fibre_g','iron_mg','calcium_mg'], names={energy_kcal:['Energy','শক্তি'],protein_g:['Protein','প্রোটিন'],carb_g:['Carbohydrate','শর্করা'],fat_g:['Fat','চর্বি'],fibre_g:['Fibre','আঁশ'],iron_mg:['Iron','আয়রন'],calcium_mg:['Calcium','ক্যালসিয়াম']};
  body.append(makeTable([t('Nutrient','পুষ্টি'),t('Before cooking: batch','রান্নার আগে মোট'),f.dryBasis?t('Dry ingredients: per 100 g estimated','শুকনা উপকরণ: প্রতি ১০০ গ্রামে আনুমানিক'):t('After cooking: per 100 g estimated','রান্নার পর প্রতি ১০০ গ্রাম: আনুমানিক'),t('Data coverage','তথ্যের পূর্ণতা')],keys.map(key=>{
   const r=p.result.rows.find(x=>x.key===key);if(!r)return [t(...names[key]),'—','—','—'];
   const amount=x=>x==null?'—':fmt(x)+' '+r.unit;
   return [t(...names[key]),amount(r.raw.total),amount(r.per100Cooked),r.cooked.total==null?t('Unknown','অজানা'):p.missing.length||r.cooked.known!==p.result.lines.length?t('Partial, not the whole dish','আংশিক, পুরো খাবারের নয়'):t('Model estimate','মডেলের অনুমান')];
  })));
  if(p.missing.length)body.append(el('p',t('The values exclude unmapped ingredients: ','মিল না পাওয়া উপকরণ বাদে হিসাব: ')+p.missing.join(', ')));
  if(stayInChild){
   const portionLabel=el('label',t('Cooked quantity to look up (g)','রান্না-করা খাবারের যে পরিমাণের হিসাব দেখতে চান (গ্রাম)'));
   const portion=el('input');portion.type='number';portion.min='0';portion.max=String(p.result.finalWeight);portion.step='any';
   portionLabel.append(portion);
   const value=el('p');value.setAttribute('role','status');
   if(!f.dryBasis){
    portion.addEventListener('input',()=>{const g=portion.valueAsNumber;
     if(!Number.isFinite(g)||g<=0||g>p.result.finalWeight){value.textContent='';return;}
     const energy=p.result.rows.find(r=>r.key==='energy_kcal')?.per100Cooked;
     const protein=p.result.rows.find(r=>r.key==='protein_g')?.per100Cooked;
     value.textContent=t('Estimated amount in selected weight (known ingredients): ','বাছা ওজনে জানা উপকরণের আনুমানিক হিসাব: ')+
      (energy==null?'—':fmt(energy*g/100)+' kcal')+' · '+(protein==null?'—':fmt(protein*g/100)+' '+t('g protein','গ্রাম প্রোটিন'));
    });
    body.append(portionLabel,value,el('p',t('This is a weight lookup, not a suggested child portion.','এটি ওজন ধরে হিসাব, শিশুর জন্য প্রস্তাবিত পরিমাণ নয়।')));
   }
   if(typeof onOpenDraft==='function'&&p.draft){
    const use=el('button',p.missing.length?t('Open draft and map missing ingredients','খসড়া খুলে অমিল উপকরণ মেলান'):t('Use this recipe in the child calculator','শিশু রেসিপি ক্যালকুলেটরে ব্যবহার করুন'));
    use.type='button';use.className='secondary';use.addEventListener('click',()=>onOpenDraft(p.draft));body.append(use);
   }
   return;
  }
  if(!p.draft)return;
  const edit=el('button',t('Open a copy in Recipe Studio','Recipe Studio-তে কপি খুলুন'));edit.type='button';edit.className='secondary';
  edit.addEventListener('click',()=>{openGuidelineRecipeDraft(p.draft);});body.append(edit);
 }
 const refresh=el('button',t('Refresh calculation','হিসাব আবার দেখুন'));refresh.type='button';refresh.className='secondary';refresh.addEventListener('click',render);details.append(refresh);
 const references=el('details');references.append(el('summary',t('Sources and reuse notes','উৎস ও পুনর্ব্যবহারের তথ্য')),
   el('p',t('Independent data entry and FCT mapping. No source text, photographs, instructions or logos republished. No endorsement implied.','ওজন ও ফলনের তথ্য আলাদাভাবে নথিভুক্ত করে FCT Food ID মেলানো হয়েছে। উৎসের লেখা, ছবি, নির্দেশনা বা লোগো পুনঃপ্রকাশ করা হয়নি; কোনো প্রতিষ্ঠানের অনুমোদন দাবি করা হয়নি।')));
 const list=el('ul');
 for(const r of listChildRecipeSources()){const li=el('li');li.append(link(r.title[lang]??r.title.en,r.source.url+(r.source.page?'#page='+r.source.page:'')));list.append(li);}
 references.append(list,link(t('FAO reuse conditions','FAO-এর পুনর্ব্যবহারের শর্ত'),'https://www.fao.org/contact-us/terms/en/'));if(!stayInChild)details.append(references);
 const unavailable=el('p',t('Other examples listed by the 2025 guideline: chicken khichuri, fish cutlet, vegetable omelet and mango payesh. Verified gram tables and batch weights were not located for these examples.','২০২৫ নির্দেশিকায় আরও আছে মুরগির খিচুড়ি, মাছের কাটলেট, সবজি অমলেট ও আমের পায়েস। এগুলোর গ্রামের সারণি ও রান্নার মোট ওজনের যাচাই করা উৎস পাওয়া যায়নি।'));
 details.append(unavailable);
 select.addEventListener('change',render);details.addEventListener('toggle',()=>{if(details.open)render();});host.replaceChildren(details);
}
