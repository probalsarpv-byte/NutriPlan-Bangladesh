import {isChildMenuCorrectionPreview} from './child-menu-correction-core.js';

const content={
  en:{title:'Reviewed menu comparison',withheld:'Comparison withheld: no current, independently reviewed alternatives are available for this cohort and day.',
    caveat:'This compares planned food only. It does not estimate what children ate, establish adequacy, or treat malnutrition. Nothing is applied or posted.',
    cf:'Full-day complementary food only; breastmilk not included.',whole:'Full-day whole-diet planning, not one meal or complementary food alone.',
    noProposal:'None of the reviewed substitutions improved the selected gaps within the approved limits.',
    rejected:'Alternatives withheld',notScored:'Not assessed',base:'Baseline',proposals:'Possible reviewed substitutions',
    perChild:'g per child, cooked and planned',remaining:'remaining gap',reference:'reference',energy:'Energy in the planned menu',
    keys:{energy_kcal:'Energy',protein_g:'Protein',fibre_g:'Fibre',iron_mg:'Iron',zinc_mg:'Zinc',calcium_mg:'Calcium',fat_pct_energy:'Energy from fat',vitamin_a_req_mcg:'Vitamin A',vitamin_b12_mcg:'Vitamin B12',folate_dfe_mcg:'Folate'}},
  bn:{title:'পর্যালোচিত মেনুর তুলনা',withheld:'তুলনা দেখানো হয়নি: এই দল ও দিনের জন্য আলাদাভাবে পর্যালোচিত, বর্তমান কোনো বিকল্প নেই।',
    caveat:'এখানে শুধু পরিকল্পিত খাবার তুলনা করা হয়েছে। শিশুর খাওয়া, পুষ্টির পর্যাপ্ততা বা চিকিৎসা এর মাধ্যমে নির্ধারণ করা হয় না। কোনো পরিবর্তন সেভ বা প্রয়োগ হয়নি।',
    cf:'পুরো দিনের শুধু পরিপূরক খাবার; বুকের দুধ অন্তর্ভুক্ত নয়।',whole:'পুরো দিনের সম্পূর্ণ খাদ্য পরিকল্পনা; এক বেলা বা শুধু পরিপূরক খাবার নয়।',
    noProposal:'অনুমোদিত সীমার মধ্যে কোনো পর্যালোচিত বদলই নির্বাচিত ঘাটতি কমায়নি।',
    rejected:'বিকল্প দেখানো হয়নি',notScored:'মূল্যায়নের বাইরে',base:'আগের মেনু',proposals:'পর্যালোচিত সম্ভাব্য বদল',
    perChild:'গ্রাম রান্না করা খাবার/শিশু (পরিকল্পিত)',remaining:'লক্ষ্য থেকে বাকি',reference:'রেফারেন্স',energy:'পরিকল্পিত মেনুর শক্তি',
    keys:{energy_kcal:'শক্তি',protein_g:'প্রোটিন',fibre_g:'আঁশ',iron_mg:'আয়রন',zinc_mg:'জিঙ্ক',calcium_mg:'ক্যালসিয়াম',
      fat_pct_energy:'ফ্যাট থেকে শক্তি',vitamin_a_req_mcg:'ভিটামিন এ',vitamin_b12_mcg:'ভিটামিন বি১২',folate_dfe_mcg:'ফোলেট'}}
};

/** Read-only display. Never passes a reviewer flag or registers any approval/apply handler. */
export function renderChildMenuCorrection(container,{locale='en',result=null}={}){
  if(!container?.ownerDocument)throw new TypeError('A DOM container is required');
  const doc=container.ownerDocument, lang=String(locale).startsWith('bn')?'bn':'en',l=content[lang];
  const nf=new Intl.NumberFormat(lang==='bn'?'bn-BD':'en',{maximumFractionDigits:2});
  const add=(root,tag,label)=>{
    const n=doc.createElement(tag);n.textContent=label;root.append(n);return n;
  };
  const name=k=>l.keys[k]??k;
  const panel=doc.createElement('section');
  panel.lang=lang;
  add(panel,'h3',l.title);
  if(!isChildMenuCorrectionPreview(result)){
    add(panel,'p',l.withheld);
    container.replaceChildren(panel);
    return panel;
  }
  add(panel,'p',result.scope==='complementary_food'?l.cf:l.whole);
  add(panel,'p',l.caveat);
  const values=(parent,rows)=>{
    const ul=add(parent,'ul','');
    for(const r of rows){
      const item=add(ul,'li',name(r.key)+': '+(r.before===undefined?'':nf.format(r.before)+' → ')+nf.format(r.amount)+' '+r.unit+
        '; '+l.reference+' '+nf.format(r.target)+' '+r.unit+'; '+l.remaining+' '+nf.format(r.shortfall)+' '+r.unit+' ');
      // Only manifest source links from the verified snapshot are rendered, never a candidate field as HTML.
      const link=add(item,'a',r.source.title+' · '+r.source.section);
      link.href=r.source.url;
    }
  };
  add(panel,'h4',l.base);
  add(panel,'p',l.energy+': '+nf.format(result.baselineEnergyKcal)+' kcal');
  values(panel,result.baseline);
  if(result.proposals.length){
    add(panel,'h4',l.proposals);
    for(const p of result.proposals){
      const part=add(panel,'article','');
      add(part,'h5',p.change.fromRecipe+' → '+p.change.toRecipe);
      add(part,'p',nf.format(p.change.gramsPerChild)+' '+l.perChild+'; '+l.energy+': '+nf.format(p.energyKcal)+' kcal');
      values(part,p.rows);
    }
  }else add(panel,'p',l.noProposal);
  if(result.rejected.length)add(panel,'p',l.rejected+': '+nf.format(result.rejected.length));
  if(result.unscored.length)add(panel,'p',l.notScored+': '+result.unscored.map(name).join(', '));
  container.replaceChildren(panel);
  return panel;
}
