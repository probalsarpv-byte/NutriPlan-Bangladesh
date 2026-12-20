import {listChildRecipeSources} from './child-recipe-library.js';

// The same source objects are rendered in Recipe Studio, the individual care
// workflow and Meal Planner. A source card is never promoted into a recipe.
export function mountChildGuidelineLibrary(host,{lang='en'}={}){
 const doc=host.ownerDocument,bn=lang==='bn',t=(en,b)=>bn?b:en;
 const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const details=el('details');details.className='cn-box';details.setAttribute('data-no-translate','');
 details.append(el('summary',t('Child guideline recipe sources','শিশুর রেসিপির নির্দেশিকা ও উৎস')),
  el('p',t('Published sources are linked for review. A source link is not a calculated recipe or permission to reproduce its content.','প্রকাশিত উৎস পর্যালোচনার জন্য লিঙ্ক দেওয়া হয়েছে। উৎসের লিঙ্ক থেকে রেসিপির হিসাব বা পুনঃপ্রকাশের অনুমতি পাওয়া যায় না।')));
 const rows=el('ul');
 for(const r of listChildRecipeSources()){
  const title=r.title?.[lang]??r.title?.en??r.id;
  const li=el('li');
  if(/^https:\/\//.test(r.source?.url??'')){
   const a=el('a',title);a.href=r.source.url+(Number.isSafeInteger(r.source.page)&&!r.source.url.includes('#')?'#page='+r.source.page:'');a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';li.append(a);
  }else li.append(el('span',title));
  const info=String(r.status).includes('link')?t('Source only; not an executable recipe','শুধু উৎস; হিসাবযোগ্য রেসিপি নয়'):t('Check source and publication status','উৎস ও প্রকাশনার অবস্থা যাচাই করুন');
  li.append(el('small',' · '+info));rows.append(li);
 }
 details.append(rows);host.replaceChildren(details);
}
