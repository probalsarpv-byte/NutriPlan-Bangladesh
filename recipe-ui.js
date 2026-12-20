import {enforceGuidelineYield} from './guideline-recipe-core.js';
import {CATEGORIES,categoryOf} from './workflow-core.js';
import {formulationNutrition,defaultIngredientWeight} from './formulation-core.js';
import {QUICK,METHODS,foodState,suggestedProfile,ingredientWeights,autoYield,templateDraft,templateMatches,templateFoodMatches,templateProcessSignature} from './smart-recipe-core.js';
import {getPopulationConfig,fixedPopulationForRecipe} from './guideline-ui.js';
import {recipeBatchPlan,batchServingAtActual,MEAL_NUTRIENT_KEYS} from './recipe-batch-core.js';
import {FIELDS,groupRequirements} from './guideline-core.js';
import {MEALS} from './unified-menu-core.js';
import {getFoodState} from './app.js';
import {nameOf,bnOf,csvText} from './core.js';
import {analyzeRecipe,createYieldCalibration} from './recipe-core.js';
import {initBatchProgram} from './batch-program-ui.js';
import {EDITORIAL_RECIPES} from './recipe-library-additions.js';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v==null||v===''?null:Number(v),fmt=v=>v==null?'—':Number(v.toPrecision(6)).toLocaleString('en',{maximumFractionDigits:8});
const STORE='nutriplan-recipes-v3';let profiles=[],cookingReady=false,yields=[],templates=[],library=[],items=[],report=null,activeId=null,nextGrams=null,nextMeasurement=null,templateCode=null,templateApproval=null,yieldCalibration=null;
const option=(v,t,sel)=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(t)}</option>`;
const table=(headers,rows)=>`<table><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
function message(s,error=false){$('recipeNotice').textContent=s;$('recipeNotice').className=error?'error':'muted';}
function download(name,text,type='text/csv'){const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function safeCSV(rows){return csvText(rows.map(r=>r.map(v=>typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:v)));}
function invalidate(){report=null;document.dispatchEvent(new Event('nutriplan:recipe-batch-dirty'));updateLive();$('recipeOutput').hidden=true;$('recipeExport').disabled=true;$('recipeContributions').disabled=true;}
let live=null,liveTimer,editorSavedSignature=null,batchRecipeOpened=false,guidelineReference=null,childCandidate=false;
let childEditor=null;
const childRecipeCandidate=r=>r?.childRecipeCandidate===true;
const studioPanel=$('recipeStudioPanel'),studioNotice=$('recipeNotice'),studioAnchor=document.createComment('Canonical Recipe Studio home');
studioNotice.before(studioAnchor);
const adultEditorControls=[studioPanel.querySelector('.flow-actions [data-go=home]'),studioPanel.querySelector('.flow-actions [data-go=unifiedMenu]'),$('recipeBackup'),$('recipeRestore'),$('recipeRestoreFile').closest('label')];
function populateChildEditorLabel(){
 const bn=document.documentElement.lang==='bn';
 $('recipePopulationLink').textContent=bn?'শিশুর জন্য খসড়া রেসিপি। বয়স, টেক্সচার ও পরিবেশনের পরিমাণ দলগত পরিকল্পনায় যাচাই করুন।':'Child recipe candidate. Review age, texture and portions in group planning.';
 $('recipeSave').textContent=bn?'শিশুর রেসিপি খসড়া সেভ করুন':'Save child recipe candidate';
}
export function mountChildRecipeCalculator(host,{onBatch=null,onSaved=null}={}){
 if(!host?.isConnected||host.contains(studioAnchor)||studioPanel.contains(host))throw Error('A connected Child Nutrition recipe host is required.');
 childEditor={host,onBatch,onSaved};
 host.append(studioNotice,studioPanel);
 studioPanel.hidden=false;
 studioPanel.removeAttribute('aria-labelledby');
 studioPanel.setAttribute('role','region');
 studioPanel.setAttribute('aria-label',document.documentElement.lang==='bn'?'রেসিপি ক্যালকুলেটর':'Recipe calculator');
 adultEditorControls.forEach(el=>{if(el)el.hidden=true;});
 populateChildEditorLabel();
 renderLibrary();preview();
}
export function unmountChildRecipeCalculator(){
 if(!childEditor)return;
 childEditor=null;
 studioAnchor.after(studioNotice,studioPanel);
 studioPanel.setAttribute('role','tabpanel');
 studioPanel.setAttribute('aria-labelledby','recipeStudioTab');
 studioPanel.removeAttribute('aria-label');
 studioPanel.hidden=$('recipeStudioTab').getAttribute('aria-selected')!=='true';
 adultEditorControls.forEach(el=>{if(el)el.hidden=false;});
 $('recipeSave').textContent='Save recipe / রেসিপি সেভ';
 renderLibrary();preview();
}
document.addEventListener('nutriplan:child-workspace-mode',e=>{if(e.detail!=='group')unmountChildRecipeCalculator();});
document.addEventListener('nutriplan:view-changed',e=>{if(e.detail!=='childNutrition')unmountChildRecipeCalculator();});
function updateLive(){
 clearTimeout(liveTimer);live=null;
 const cooked=$('recipeLiveMode').value==='cooked';
 $('recipeCookAutomation').hidden=!cooked;
 $('recipeLiveBasis').textContent=cooked?'রান্নার পরে · ব্যাচের হিসাব / After cooking: batch estimate':'রান্নার আগে · উপকরণের মোট / Before cooking: ingredient totals';
 $('recipeLiveSummary').replaceChildren();$('recipeLiveTable').replaceChildren();$('recipeLiveContrib').replaceChildren();$('recipeLiveComponent').replaceChildren();
 $('recipeCookYieldBadge').textContent=cooked?(items.length?'ফলন হিসাব করা হচ্ছে… / Checking yield…':'উপকরণ যোগ করুন / Add ingredients'):'';
 $('recipeLiveStatus').textContent=items.length?'পুষ্টিমান হিসাব করা হচ্ছে… / Calculating nutrition…':'উপকরণ যোগ করলে পুষ্টিমান দেখাবে। / Add ingredients to see nutrition.';
 if(!items.length)return;
 liveTimer=setTimeout(()=>{try{
  live=cooked?analyzeRecipe(getFoodState(),config(),profiles):formulationNutrition(getFoodState(),items);
  if(cooked)renderCookYield(live);
  renderLive();
 }catch(e){if(cooked)$('recipeCookYieldBadge').textContent='ফলন অনির্ধারিত / Yield unresolved';$('recipeLiveStatus').textContent='হিসাব পাওয়া যায়নি / Nutrition unavailable: '+e.message;}},130);
}
function renderLive(){if(!live)return;const r=live,field=$('recipeLiveMode').value==='cooked'?'cooked':'raw';$('recipeLiveBasis').textContent=field==='cooked'?'রান্নার পরে · ব্যাচের হিসাব / After cooking: batch estimate':'রান্নার আগে · উপকরণের মোট / Before cooking: ingredient totals';$('recipeLiveSummary').innerHTML=[field==='cooked'?['Final batch / শেষ ওজন',r.finalWeight===null?'অনির্ধারিত / Unresolved':fmt(r.finalWeight)+' g']:['Edible input',fmt(r.inputWeight)+' g'],...['energy_kcal','protein_g','carb_g','fat_g'].map(k=>{const x=r.rows.find(n=>n.key===k);return [x?.label||k,x?.[field].total==null?'—':fmt(x[field].total)+' '+x.unit+(x[field].status==='complete'?'':' *')];})].map(([k,v])=>`<div class="stat"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');$('recipeLiveStatus').textContent=(field==='cooked'&&r.rows.some(n=>n.contributions.some(x=>x.assumed&&x.cooked!==null))?'ম্যাক্রো অনুমান অন্তর্ভুক্ত / Includes optional macro assumption. ':'')+'* আংশিক বা অজানা মান শূন্য নয়। / Partial or unknown values are not zero.';const q=$('recipeLiveSearch').value.toLowerCase();$('recipeLiveTable').innerHTML=table(field==='cooked'?['Nutrient','Batch total','Per 100 g cooked','Unit','Status']:['Nutrient','Batch total','Unit','Status'],r.rows.filter(x=>[x.key,x.label,x.category].join(' ').toLowerCase().includes(q)).map(x=>[x.key==='energy_kcal'?'শক্তি / Energy':x.label,fmt(x[field].total),...(field==='cooked'?[fmt(x.per100Cooked)]:[]),x.unit,x[field].status]));const prev=$('recipeLiveComponent').value||'energy_kcal';$('recipeLiveComponent').innerHTML=r.rows.filter(x=>x.aggregation==='sum_amount').map(x=>option(x.key,x.label,prev)).join('');renderLiveContrib();}
function renderLiveContrib(){if(!live)return;const field=$('recipeLiveMode').value==='cooked'?'cooked':'raw',row=live.rows.find(x=>x.key===$('recipeLiveComponent').value);if(!row)return;$('recipeLiveContrib').innerHTML=table(['Ingredient','Edible g','Source /100 g','Batch contribution ('+row.unit+')','Source status'],(field==='raw'&&row.rawContributions?row.rawContributions:row.contributions).map(c=>[c.name,fmt(c.edible_g),c.source_value??'—',fmt(c[field]),c.source_quality||'unknown']));}
$('recipeLiveMode').addEventListener('change',updateLive);$('recipeLiveSearch').addEventListener('input',renderLive);$('recipeLiveComponent').addEventListener('change',renderLiveContrib);
const searchKey=v=>String(v??'').normalize('NFC').toLowerCase().trim();
const prepLabel={raw:'কাঁচা / Raw',prepared:'রান্না করা / Prepared',processed:'প্রক্রিয়াজাত / Processed',unspecified:'উৎসের বর্ণনা দেখুন / See source name'};
function search(){
  const q=searchKey($('recipeSearch').value),foods=getFoodState().foods;
  const results=q?foods.filter(f=>searchKey([f.code,nameOf(f),bnOf(f),f.bengali_roman,f.category].join(' ')).includes(q)):[];
  const shown=results.slice(0,30), exact=$('recipeMatches').value;
  $('recipeMatches').innerHTML=option('','সঠিক খাবার বাছুন / Select exact food')+shown.map(f=>option(f.code,`${nameOf(f)} · ${bnOf(f)} · ${f.code}`,exact)).join('');
  $('recipeSearchClear').hidden=!$('recipeSearch').value;
  $('recipeSearchCount').textContent=!q?'বাংলা, English, Roman Bangla বা Food ID লিখুন।':!results.length?'কোনো খাবার মেলেনি। অন্য নাম বা Food ID দিয়ে খুঁজুন।':`${results.length}টি ফল / matches${results.length>shown.length?` · প্রথম ${shown.length}টি / first ${shown.length}`:''}`;
  const list=$('recipeSearchResults');list.hidden=!shown.length;
  list.innerHTML=shown.map(f=>{
    const bn=bnOf(f),en=nameOf(f),name=bn||en,meta=[bn&&bn!==en?en:'',prepLabel[foodState(f)],f.code].filter(Boolean).join(' · ');
    return `<li><div><strong>${esc(name)}</strong><small>${esc(meta)}</small></div><button class="primary" type="button" data-recipe-add="${esc(f.code)}" aria-label="${esc('যোগ করুন / Add: '+name+' · '+f.code)}"><span class="ux-bn">যোগ করুন</span><span class="ux-en">Add</span></button></li>`;
  }).join('');
}
const methodNames={as_is:'As-is / সরাসরি ব্যবহার',boil:'Boil / সিদ্ধ',steam:'Steam / ভাপ',fry:'Fry / ভাজা',bake:'Bake or roast / বেক',stew:'Stew / ঝোল',mixed:'Mixed or unknown / মিশ্র',manual:'Professional / নিজস্ব RF'};
function selectMethod(i){const f=getFoodState().foods.find(f=>f.code===i.code);if(i.cookingMethod==='manual')return;const id=suggestedProfile(f,i.cookingMethod);i.mode=i.cookingMethod==='as_is'?'as_is':id?'retention':'unadjusted';i.profile=id||'';}
function renderItems(){const count=$('recipeIngredientCount');count.textContent='উপকরণ / Ingredients ('+items.length+')';const opened=new Set([...$('recipeItems').querySelectorAll('[data-line] details[open]')].map(el=>Number(el.closest('[data-line]').dataset.line)));const foods=getFoodState().foods;const opts=foods.map(f=>[f.code,`${nameOf(f)} · ${bnOf(f)} · ${f.code}`]);$('recipeItems').innerHTML=items.map((i,j)=>{const f=foods.find(f=>f.code===i.code),method=i.cookingMethod||'manual';return `<div class="recipe-line" data-line="${j}"><div class="pop-group-head"><strong>${esc(i.sourceName||f&&bnOf(f)||f&&nameOf(f)||`Ingredient ${j+1}`)}</strong><button data-recipe-remove="${j}" class="secondary">Remove</button></div><div class="recipe-grid"><label class="wide">Food ID / ingredient<select data-r="code">${option('','Select / map food',i.code)}${i.code&&!f?option(i.code,'Missing ID: '+i.code,i.code):''}${opts.map(([v,t])=>option(v,t,i.code)).join('')}</select></label><label>Weight (g)<input data-r="grams" type="number" min="0.001" step="any" value="${esc(i.grams??'')}"></label><label>Weight basis<select data-r="basis">${option('edible','Edible portion',i.basis)}${option('purchase','As purchased',i.basis)}</select></label>${f&&foodState(f)==='prepared'?`<label class="wide">Prepared food purchase / প্রস্তুত খাবার ক্রয়<select data-r="purchaseState">${option('','Not confirmed — purchase unresolved',i.purchaseState||'')}${option('prepared','Buy ready-cooked food as listed',i.purchaseState)}${option('raw_required','Need raw ingredients — use a raw recipe',i.purchaseState)}</select></label>`:''}<p class="wide muted" data-weights></p><p class="wide muted">${esc(f?foodState(f):'Unmapped')} · ${i.measurement?esc(i.measurement.quantity+' '+i.measurement.unit+' (weight conversion)')+' · ':''} ${esc(profiles.find(p=>p.id===i.profile)?.description|| (i.mode==='as_is'?'No further cooking': 'Retention unresolved'))}</p></div><details ${opened.has(j)?'open':''}><summary>Cooking &amp; ingredient settings / রান্না ও বিস্তারিত</summary><div class="recipe-grid"><label class="wide">Cooking method / রান্নার পদ্ধতি<select data-r="cookingMethod">${METHODS.map(m=>option(m,methodNames[m],method)).join('')}</select></label><label>Cooking treatment<select data-r="mode" ${method!=='manual'?'disabled':''}>${option('as_is','As-is / no further cooking',i.mode)}${option('retention','Apply selected retention',i.mode)}${option('unadjusted','Cooked / factor unavailable',i.mode)}</select></label><label>Retention profile<select data-r="profile" ${method==='manual'&&i.mode==='retention'?'':'disabled'}>${option('','Select profile',i.profile)}${profiles.map(p=>option(p.id,p.description,i.profile)).join('')}</select></label><label>Custom EP (0–1)<input data-r="epOverride" type="number" min="0.0001" max="1" step="any" value="${esc(i.epOverride??'')}"></label><label>EP measurement / source<input data-r="epSource" maxlength="300" value="${esc(i.epSource||'')}"></label></div></details></div>`}).join('')||'<p class="muted">No ingredients yet. Search and add a food above.</p>';invalidate();preview();}
function sync(){for(const el of $('recipeItems').querySelectorAll('[data-line]')){const i=items[Number(el.dataset.line)];if(!i)continue;for(const x of el.querySelectorAll('[data-r]')){if(x.disabled)continue;i[x.dataset.r]=['grams','epOverride'].includes(x.dataset.r)?num(x.value):x.value;}}}
function cookingProtocol(){const method=$('recipeCookProtocol').value;return method?{method,liquid:$('recipeCookLiquid').value,setup:$('recipeCookSetup').value.trim()}:null;}
function config(){sync();const value={name:$('recipeName').value.trim()||'Untitled recipe',mealCategory:categoryOf({mealCategory:$('recipeMealCategory').value}),ingredients:structuredClone(items),yieldMode:$('recipeYieldMode').value,cookedWeight:num($('recipeCookedWeight').value),yieldFactor:num($('recipeYieldFactor').value),yieldSource:$('recipeYieldSource').value.trim(),templateCode,templateApproval,cookingProtocol:cookingProtocol(),yieldCalibration:yieldCalibration&&structuredClone(yieldCalibration),usePublishedTemplate:$('recipePublishedWhole').checked,servings:num($('recipeServings').value),portion:num($('recipePortion').value),assumeStableMacros:false,macroPolicy:'automatic_kept'};
 if(childCandidate)value.childRecipeCandidate=true;
 if(!guidelineReference)return value;
 return enforceGuidelineYield({...value,guidelineReference:structuredClone(guidelineReference)},guidelineReference);
}
function setConfig(r){childCandidate=childRecipeCandidate(r);guidelineReference=r.guidelineReference?structuredClone(r.guidelineReference):null;items=structuredClone(r.ingredients||[]);templateCode=r.templateCode||null;templateApproval=r.templateApproval||null;yieldCalibration=r.yieldCalibration?structuredClone(r.yieldCalibration):null;$('recipePublishedWhole').checked=!!r.usePublishedTemplate;const waterLines=items.filter(i=>i.code==='14_0010');$('recipeCookWater').value=waterLines.length===1&&waterLines[0].basis==='edible'?waterLines[0].grams:'';$('recipeCookProtocol').value=r.cookingProtocol?.method||'';$('recipeCookLiquid').value=r.cookingProtocol?.liquid||'unknown';$('recipeCookSetup').value=r.cookingProtocol?.setup||'';$('recipeCookObserved').value=yieldCalibration?.cookedWeight??'';$('recipeCookSource').value=yieldCalibration?.source||'';$('recipeCookStatus').textContent='';$('recipeName').value=r.name||'';$('recipeMealCategory').value=categoryOf(r);$('recipeYieldMode').value=r.yieldMode||'auto';$('recipeCookedWeight').value=r.cookedWeight??'';$('recipeYieldFactor').value=r.yieldFactor??'';$('recipeYieldSource').value=r.yieldSource||'';$('recipeServings').value=r.servings??'';$('recipePortion').value=r.portion??'';$('recipeMacroAssume').checked=false;renderItems();yieldControls();document.dispatchEvent(new Event('nutriplan:batch-sources-ready'));}
function yieldControls(){const mode=$('recipeYieldMode').value;for(const [id,show] of [['recipeCookedWeight',mode==='measured'],['recipeYieldFactor',mode==='factor'],['recipeYieldSource',mode==='factor'||mode==='measured']]){$(id).disabled=!show;$(id).closest('label').hidden=!show;}preview();}
function preview(){const foods=getFoodState().foods;const lines=items.map((i,j)=>{const f=foods.find(f=>f.code===i.code);let w={edible:null,purchase:null};let note='Map food';try{if(f){w=ingredientWeights(f,i);note='EP '+(w.ep.factor==null?'unknown':fmt(w.ep.factor*100)+'%')+' · '+w.ep.source;}}catch(e){note=e.message;}const el=$('recipeItems').querySelector(`[data-line="${j}"] [data-weights]`);if(el)el.textContent=`${note} · Edible ${fmt(w.edible)} g · Purchase ${f&&foodState(f)==='prepared'&&i.purchaseState!=='prepared'?'unconfirmed — choose purchase state':fmt(w.purchase)+' g'}`;return {i,f,edible:w.edible};});const mode=$('recipeYieldMode').value;let t='';if(guidelineReference&&mode==='factor'&&config().yieldMode==='none')t='উপকরণ বা রান্নার ধরন বদলেছে; উৎসের ফলন আর প্রযোজ্য নয়। / Enter a new measured batch weight.';else if(mode==='auto'){const y=autoYield(lines,{ingredients:items,templateCode,templateApproval,cookingProtocol:cookingProtocol(),yieldCalibration},getFoodState().source??null);t=(y.weight===null?'Unresolved / অনির্ধারিত':fmt(y.weight)+' g')+' · '+y.source;}else if(mode==='measured')t='Measured / মাপা: '+fmt(num($('recipeCookedWeight').value))+' g';else if(mode==='factor'){const k=num($('recipeYieldFactor').value);t=lines.length&&lines.every(l=>l.edible!==null)&&k>0&&k<=20?fmt(lines.reduce((a,l)=>a+l.edible,0)*k)+' g · Custom estimate':'Enter valid factor and source';}else t='Unknown / অজানা';$('recipeYieldPreview').textContent=t;$('recipeApproveTemplate').hidden=!templateCode;if(childEditor){populateChildEditorLabel();return;}try{const g=getPopulationConfig().groups;$('recipePopulationLink').textContent=`Population / জনগোষ্ঠী: ${g.length} groups · ${g.reduce((a,x)=>a+Number(x.count||0),0)} people. Set group-specific portions in Programme Calendar or standalone Procurement.`;}catch{$('recipePopulationLink').textContent='Population not ready';}}
function calculate(){const r=config();if(r.yieldMode==='factor'&&!r.yieldSource)throw Error('Enter a yield factor reference or rationale.');const state=getFoodState();report=analyzeRecipe(state,r,profiles);const a=report;$('recipeOutput').hidden=false;$('recipeExport').disabled=false;$('recipeContributions').disabled=false;$('recipeSummary').innerHTML=[['Input edible weight',fmt(a.inputWeight)+' g'],['Final weight',a.finalWeight==null?'Unresolved':fmt(a.finalWeight)+' g'],['Fields',a.rows.length],['Ingredients',a.lines.length]].map(([k,v])=>`<div class="stat"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');$('recipeWarnings').textContent=a.warnings.join(' ');$('recipeWeights').innerHTML=table(['Ingredient','Edible g','Purchase g (estimate)','EP / source','Treatment'],a.lines.map(l=>[l.name,fmt(l.edible),fmt(l.purchase),fmt(l.ep)+' · '+l.epSource,l.profile||l.mode]));renderReport();if($('recipeLiveMode').value==='cooked'){clearTimeout(liveTimer);live=report;renderCookYield(live);renderLive();}$('recipeOutput').scrollIntoView({block:'start'});message('Analysis complete. Partial values are known contributions only, not complete totals.');}
function display(s){return s.total==null?'—':fmt(s.total)+(s.status==='partial'?' (partial)':'');}
function renderReport(){if(!report)return;const q=$('recipeNutrientSearch').value.toLowerCase();const rows=report.rows.filter(r=>[r.key,r.label,r.category].join(' ').toLowerCase().includes(q));$('recipeNutrients').innerHTML=table(['Component / ID','Unit','Input batch','Input /100 g','Final batch','Final /100 g','Per serving','Per portion','Input / final status','Final coverage¹'],rows.map(r=>[r.label+' · '+r.key,r.unit,display(r.raw),fmt(r.per100Raw),display(r.cooked),fmt(r.per100Cooked),fmt(r.perServing),fmt(r.perPortion),r.raw.status+' / '+r.cooked.status+(r.contributions.some(c=>c.source_quality==='bracketed')?' · bracketed source':''),r.aggregation==='reference_only'?'—':fmt(r.cooked.coverage)+'%']));$('recipeDetailSelect').innerHTML=report.rows.map(r=>option(r.key,r.label+' · '+r.key,$('recipeDetailSelect').value)).join('');renderDetail();}
function renderDetail(){const r=report?.rows.find(r=>r.key===$('recipeDetailSelect').value);if(!r)return;$('recipeDetail').innerHTML=table(['Food ID / ingredient','Source /100 g','Input amount','Final amount','RF','PDF page / quality'],r.contributions.map(c=>[c.code+' · '+c.name,c.source_value??'Missing',fmt(c.raw),r.aggregation==='reference_only'?'Not aggregated':fmt(c.cooked),c.factor??'—',(c.source_page??'—')+' / '+(c.source_quality??'unverified')]));}
function renderLibrary(){const filter=$('recipeCategoryFilter').value;const filtered=library.filter(x=>(!childEditor||childRecipeCandidate(x.recipe))&&(filter==='all'||categoryOf(x.recipe)===filter));$('recipeLibrary').innerHTML=filtered.map(r=>option(r.id,CATEGORIES[categoryOf(r.recipe)]+' · '+r.recipe.name,activeId)).join('');$('recipeLoad').disabled=!filtered.length;$('recipeDelete').disabled=!filtered.length;}
function persist(next){localStorage.setItem(STORE,JSON.stringify(next));library=next;renderLibrary();document.dispatchEvent(new Event('nutriplan:batch-sources-ready'));}
function save(){
 const r=config();
 if(childEditor)r.childRecipeCandidate=true;
 analyzeRecipe(getFoodState(),r,profiles);
 if(r.yieldMode==='factor'&&!r.yieldSource)throw Error('Enter yield reference.');
 // Saving in Child Nutrition never rewrites a recipe created in the general workspace.
 const old=library.find(x=>x.id===activeId);
 const id=activeId&&(!childEditor||childRecipeCandidate(old?.recipe))?activeId:crypto.randomUUID();
 const next=library.filter(x=>x.id!==id);
 next.push({id,recipe:r});
 const mounted=childEditor;
 activeId=id;childCandidate=childRecipeCandidate(r);
 $('recipeCategoryFilter').value='all';persist(next);editorSavedSignature=JSON.stringify(r);
 message(mounted?'শিশুর রেসিপি খসড়া সেভ হয়েছে। পরের ধাপে বয়স ও টেক্সচার যাচাই করুন। / Child recipe candidate saved. Review age and texture in group planning.':'রেসিপি এই ডিভাইসে সেভ হয়েছে / Recipe saved locally.');
 if(mounted?.onSaved)mounted.onSaved({id,recipe:structuredClone(r)});
}
function exportReport(){if(!report)throw Error('Analyze first.');const r=config();download('recipe-analysis.csv',safeCSV([['Recipe',r.name],['Input edible g',report.inputWeight],['Final g',report.finalWeight],['Yield reference',report.yieldInfo?.source||r.yieldSource],['Yield factor',report.yieldInfo?.factor??r.yieldFactor],['Warnings',report.warnings.join(' ')],['key','label','unit','input_known','input_status','input_per_100g','final_known','final_status','final_per_100g','per_serving','per_portion','input_mass_coverage_pct','final_mass_coverage_pct'],...report.rows.map(x=>[x.key,x.label,x.unit,x.raw.total,x.raw.status,x.per100Raw,x.cooked.total,x.cooked.status,x.per100Cooked,x.perServing,x.perPortion,x.raw.coverage,x.cooked.coverage]) ]));}
function exportContrib(){if(!report)throw Error('Analyze first.');download('recipe-ingredient-contributions.csv',safeCSV([['nutrient','unit','food_code','food_name','edible_g','source_per_100g','input_amount','final_amount','factor','source_pdf_page','source_quality','source_provenance','aggregation'],...report.rows.flatMap(r=>r.contributions.map(c=>[r.key,r.unit,c.code,c.name,c.edible_g,c.source_value,c.raw,r.aggregation==='reference_only'?null:c.cooked,c.factor,c.source_page,c.source_quality,c.source_provenance,r.aggregation]))]));}
async function init(){try{const fetchJSON=async f=>{const r=await fetch('./data/'+f);if(!r.ok)throw Error(f+' HTTP '+r.status);return r.json();};[profiles,yields,templates]=await Promise.all(['retention-factors.json','yield-factors.json','standard-recipes.json'].map(fetchJSON));cookingReady=true;templates=[...templates,...EDITORIAL_RECIPES];$('recipeTemplate').innerHTML=option('','Select standard recipe')+templates.map((r,i)=>option(String(i),r.name+(r.referenceOnly?' · Reference draft':''))).join('');$('recipeYieldRef').innerHTML=option('','Select reference (optional)')+yields.map((r,i)=>option(String(i),r.description+' · '+r.yield_factor)).join('');}catch(e){message('Cooking reference load failed: '+e.message,true);}try{const a=JSON.parse(localStorage.getItem(STORE)||'[]');if(Array.isArray(a))library=a.filter(x=>typeof x.id==='string'&&Array.isArray(x.recipe?.ingredients));}catch(e){message('Saved recipe library unavailable: '+e.message,true);}renderLibrary();search();$('recipeQuick').innerHTML=QUICK.map(([n,c])=>`<button type="button" class="secondary" data-quick="${c}">${esc(n)}</button>`).join('');renderItems();yieldControls();}
$('recipeMeasureUnit').addEventListener('change',()=>{$('recipeMeasureGrams').disabled=['g','kg'].includes($('recipeMeasureUnit').value);});$('recipeSearch').addEventListener('input',search);$('recipeNutrientSearch').addEventListener('input',renderReport);$('recipeDetailSelect').addEventListener('change',renderDetail);
studioPanel.addEventListener('input',e=>{if(e.target.closest('#recipeCookAutomation,#recipeBatchPlanner,#recipeOutput')||e.target.closest('.formulation-nutrition')||e.target.id==='recipeSearch'||e.target.id==='recipeMatches'||e.target.id==='recipeLibrary'||e.target.id==='recipeTemplate'||e.target.id==='recipeYieldRef'||e.target.id==='recipeMeasureQty'||e.target.id==='recipeMeasureGrams'||e.target.id==='recipeMeasureUnit')return;sync();if(['grams','basis','code'].includes(e.target.dataset.r)){const i=items[Number(e.target.closest('[data-line]').dataset.line)];delete i.measurement;}invalidate();preview();});
studioPanel.addEventListener('change',e=>{const key=e.target.dataset.r;if(['mode','code','cookingMethod'].includes(key)){sync();const i=items[Number(e.target.closest('[data-line]').dataset.line)];if(key==='code'||key==='cookingMethod')delete i.protocolAssigned;if(key==='code'){i.profile='';i.purchaseState='';if(!i.cookingMethod||i.cookingMethod==='manual'){i.cookingMethod='mixed';} }if(key==='code'||key==='cookingMethod')selectMethod(i);renderItems();}if(e.target.id==='recipeYieldMode')yieldControls();if(key&&!['mode','code','cookingMethod'].includes(key)){sync();invalidate();preview();}if(e.target.id==='recipeYieldRef'&&e.target.value!==''){const x=yields[Number(e.target.value)];message(x.description+' · '+x.yield_factor+' · FCT PDF p. '+x.pdf_page+' · reference only; use Automatic for matched food or verified Custom.');} });
function addFood(code){
  sync();if(items.length>=200)throw Error('সর্বোচ্চ ২০০টি উপকরণ / Maximum 200 ingredients.');
  const f=getFoodState().foods.find(f=>f.code===code);if(!f)throw Error('Food ID not available.');
  const other=nextMeasurement?.foodCode&&nextMeasurement.foodCode!==code;
  const method=foodState(f)==='prepared'?'as_is':'mixed', grams=defaultIngredientWeight(other?null:nextGrams);
  const i={code,grams,measurement:other?null:nextMeasurement,basis:'edible',mode:method==='as_is'?'as_is':'unadjusted',profile:'',cookingMethod:method};
  items.push(i);
  if(!other){nextGrams=null;nextMeasurement=null;$('recipeConverted').textContent='';}
  renderItems();
  const name=bnOf(f)||nameOf(f), note=other?` · মাপটি ${nextMeasurement.foodCode}-এর জন্য রাখা আছে`:'';
  $('recipeAddStatus').textContent=`${name} · ${fmt(grams)} g যোগ হয়েছে / Added · মোট ${items.length}${note}`;
}
studioPanel.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.quick||b.dataset.recipeAdd){try{addFood(b.dataset.quick||b.dataset.recipeAdd);}catch(err){$('recipeAddStatus').textContent=err.message;}return;}if(b.dataset.recipeRemove!==undefined){sync();items.splice(Number(b.dataset.recipeRemove),1);renderItems();return;}switch(b.id){case 'recipeSearchClear':$('recipeSearch').value='';search();$('recipeSearch').focus();break;case 'recipeConvert':{const q=num($('recipeMeasureQty').value),unit=$('recipeMeasureUnit').value,g=unit==='g'?1:unit==='kg'?1000:num($('recipeMeasureGrams').value),w=q*g;if(!(q>0&&g>0&&Number.isFinite(w)&&w<=1e9))throw Error('Enter positive measured quantities.');if(!['g','kg'].includes(unit)&&!$('recipeMatches').value)throw Error('Select the exact food before measuring a household unit.');nextGrams=w;nextMeasurement={unit,quantity:q,gramsPerUnit:g,foodCode:['g','kg'].includes(unit)?null:$('recipeMatches').value,source:unit==='g'||unit==='kg'?'Metric conversion':'User measured grams per exact food unit'};$('recipeConverted').textContent=fmt(w)+' g · '+(nextMeasurement.foodCode||'metric')+' · '+(nextMeasurement.foodCode?'শুধু এই খাবারে লাগবে / Only for this food ID.':'পরের উপকরণে লাগবে / For the next ingredient.')+' Confirm edible/purchase basis.';break;}case 'recipeResetMeasure':nextGrams=null;nextMeasurement=null;$('recipeConverted').textContent='';break;case 'recipeAnalyze':calculate();break;case 'recipeNew':if(items.length&&!confirm('Clear current editor? Save first if needed.'))return;activeId=null;setConfig({ingredients:[],yieldMode:'auto'});message('New recipe.');break;case 'recipeSave':save();break;case 'recipeLoad':{const x=library.find(x=>x.id===$('recipeLibrary').value);if(!x)return;if(items.length&&!confirm('Replace editor contents?'))return;activeId=x.id;setConfig(x.recipe);editorSavedSignature=JSON.stringify(config());message('Loaded recipe. Recalculate using current food database.');break;}case 'recipeDelete':if(confirm('Delete selected saved recipe?')){const id=$('recipeLibrary').value;if(childEditor&&!childRecipeCandidate(library.find(x=>x.id===id)?.recipe))return;persist(library.filter(x=>x.id!==id));if(activeId===id)activeId=null;message('Saved recipe removed.');}break;case 'recipeUseTemplate':{if($('recipeTemplate').value==='')throw Error('Select a reference recipe.');if(items.length&&!confirm('Replace current recipe?'))return;const t=templates[Number($('recipeTemplate').value)];activeId=null;setConfig({name:t.name,ingredients:templateDraft(t,getFoodState()),yieldMode:'auto',templateCode:t.referenceOnly?null:t.food_code,servings:null,cookingProtocol:t.referenceOnly?(t.cookingProtocol||null):t.food_code==='01_0035'?{method:'mixed',liquid:'kept',setup:'Annex 6: sauté then simmer/absorb; original water included'}:null});message(t.referenceOnly?'উৎসের রেসিপি খসড়া হিসেবে এসেছে। উপকরণের সঠিক ID ও পদ্ধতি যাচাই করুন। উৎসের ফলন বা রান্না-পরের পুষ্টি নিজে থেকে বসেনি। / Reference draft loaded, no yield or cooked values carried over.':'Reference draft loaded. Review suggested IDs, map unresolved ingredients, choose methods, and approve the original recipe basis. Printed servings: '+t.servings_as_printed);break;}case 'recipeApproveTemplate':{sync();const t=templates.find(x=>x.food_code===templateCode);if(!templateMatches(t,items)||!templateFoodMatches(t,items.map(i=>({i,f:getFoodState().foods.find(f=>f.code===i.code)}))))throw Error('Map to compatible foods and retain original ingredient proportions, including water and oil, before approval.');if(!confirm('Confirm the mapped ingredients, edible weight basis and preparation match the FCT original recipe (including water and oil)?'))return;yieldCalibration=null;templateApproval=templateProcessSignature(items,cookingProtocol());$('recipeYieldMode').value='auto';yieldControls();invalidate();message('Reference yield approved for this exact recipe. Editing ingredients or cooking invalidates approval.');break;}case 'recipeExport':exportReport();break;case 'recipeContributions':exportContrib();break;case 'recipeBackup':download('nutriplan-recipe-library.json',JSON.stringify({schema:1,recipes:library},null,2),'application/json');break;case 'recipeRestore':{if(childEditor)return;const f=$('recipeRestoreFile').files[0];if(!f||f.size>5e6)throw Error('Choose a JSON backup (max 5 MB).');const x=JSON.parse(await f.text());if(x.schema!==1||!Array.isArray(x.recipes)||x.recipes.length>500||new Set(x.recipes.map(r=>r.id)).size!==x.recipes.length)throw Error('Invalid library.');for(const a of x.recipes){if(typeof a.id!=='string'||typeof a.recipe?.name!=='string')throw Error('Invalid saved recipe.');analyzeRecipe(getFoodState(),a.recipe,profiles);}if(!confirm('Replace saved recipe library? Export a backup first.'))return;persist(x.recipes);activeId=null;message('Recipe library restored.');break;}}}catch(err){message(err.message,true);}});
$('population').addEventListener('change',preview);document.addEventListener('nutriplan:foods-changed',()=>{sync();search();renderItems();});init();
export function getRecipeConfig(){return config();}

export function restoreRecipeDraft(r){activeId=null;setConfig(r);invalidate();}
function loadGuidelineDraft(r){
 if(items.length&&JSON.stringify(config())!==editorSavedSignature&&!confirm(document.documentElement.lang==='bn'?'সম্পাদকের অসেভ করা রেসিপি বদলে উৎসের খসড়া খুলবেন?':'Replace the unsaved editor recipe with the guideline draft?'))return false;
 restoreRecipeDraft(r);editorSavedSignature=null;
 return true;
}
export function openChildGuidelineRecipeDraft(r){
 if(!childEditor?.host?.isConnected)return false;
 if(!loadGuidelineDraft(r))return false;
 $('recipeName').focus();
 return true;
}
export function openGuidelineRecipeDraft(r){
 if(!loadGuidelineDraft(r))return false;
 if($('recipe')?.hidden)document.querySelector('[data-view="recipe"]')?.click();
 $('recipeName')?.focus();
 return true;
}
export function rawRecipeDraft(){return config();}
// Immutable snapshots for the calendar planner; editing library entries does not change saved programmes.
export function getRecipeLibrary(){return structuredClone(library);}

$('recipeCategoryFilter').onchange=renderLibrary;

// Population-first one-event batch calculator. All previews are read-only.
const batchPanel=$('recipeBatchPlanner');
let batchPopulation=null,batch=null;
function batchRecipe(){
 const id=$('recipeBatchRecipe').value;
 if(id==='current')return getRecipeConfig();
 const selected=getRecipeLibrary().find(x=>x.id===id);
 if(!selected)throw Error('সংরক্ষিত রেসিপি আর পাওয়া যাচ্ছে না / Saved recipe unavailable.');
 return selected.recipe;
}
function batchRecipeChoices(preferActive=false){
 const picker=$('recipeBatchRecipe'), entries=getRecipeLibrary(), old=picker.value;
 const current=getRecipeConfig(), saved=activeId&&JSON.stringify(current)===editorSavedSignature;
 const selected=(preferActive&&old==='current'&&saved&&entries.some(x=>x.id===activeId))?activeId:(entries.some(x=>x.id===old)?old:'current');
 picker.innerHTML=option('current','বর্তমান রেসিপি / Current editor',selected)+entries.map(x=>option(x.id,x.recipe.name,selected)).join('');
 $('recipeBatchRecipeStatus').textContent=selected!=='current'?'সংরক্ষিত কপি থেকে হিসাব হবে; সম্পাদক বদলাবে না। / Uses a saved copy without changing the editor.':!current.ingredients.length?'বর্তমান রেসিপিতে উপকরণ নেই। / The current editor has no ingredients.':saved?'বর্তমান রেসিপির সেভ করা সংস্করণ। / Current recipe is saved.':'বর্তমান রেসিপির সেভ না করা পরিবর্তনও হিসাব হবে। / Uses unsaved editor changes.';
}
const batchMessage=(s,error=false)=>{$('recipeBatchStatus').textContent=s;$('recipeBatchStatus').className=error?'error':'muted';$('recipeBatchFixCooking').hidden=true;};
function openBatchRecipeCooking(){
 const selected=$('recipeBatchRecipe').value;
 if(selected!=='current'){
  const entry=getRecipeLibrary().find(r=>r.id===selected);
  if(!entry)throw Error('Saved recipe unavailable.');
  const current=getRecipeConfig(), same=JSON.stringify(current)===JSON.stringify(entry.recipe);
  if(!same&&current.ingredients.length&&!confirm('এডিটরের বর্তমান কাজের বদলে নির্বাচিত সেভ করা রেসিপি খুলবেন? / Open the selected recipe instead of the current editor?'))return;
  if(!same){activeId=entry.id;setConfig(entry.recipe);editorSavedSignature=JSON.stringify(getRecipeConfig());}
 }
 setRecipeSection('studio');$('recipeLiveMode').value='cooked';updateLive();
 $('recipeCookProtocol').focus();
 message('রান্নার সেটিংস যাচাই করে রেসিপি সেভ করুন। / Check cooking settings and save the recipe.');
}
const kg=n=>n==null?'—':n>0&&n<1?'<0.001':fmt(n/1000);
const rangeText=r=>!r?'—':Math.abs(r[0]-r[1])<1e-8?fmt(r[0]):fmt(r[0])+'–'+fmt(r[1]);
const batchMealLabel=key=>({breakfast:'সকালের নাশতা',mid_morning:'মধ্যসকাল',morning_snack:'মধ্যসকাল',lunch:'দুপুর',afternoon_snack:'বিকেল',dinner:'রাত',bedtime:'শোবার আগে'}[key]||MEALS[key]||key);
function batchInvalidate(reason){
 const had=!!batch;
 batch=null;$('recipeBatchOutput').hidden=true;$('recipeBatchExport').disabled=true;
 $('recipeBatchComparison').replaceChildren();
 if(had&&reason)batchMessage(reason);
}
function batchDailyEnergy(guide,g){
 const v=groupRequirements(guide,g).energy_kcal;
 if(!v.range)return 'দৈনিক kcal অনির্ধারিত / Daily target unresolved';
 const amount=v.range[0]===v.range[1]?fmt(v.range[0]):v.range.map(fmt).join('–');
 return amount+' kcal/জন/দিন'+(g.energyMode==='reference'?' · অনুমোদিত FAO estimate'+(v.pages.length?' + BD NDG':''):'');
}
function batchPopulate(){
 const fixed=fixedPopulationForRecipe(),c=fixed.config;
 batchPopulation=fixed;
 const current=$('recipeBatchMeal').value||c.schedule.slots.find(s=>s.id==='lunch')?.id||c.schedule.slots[0].id;
 $('recipeBatchMeal').innerHTML=c.schedule.slots.map(s=>option(s.id,batchMealLabel(s.id)+' · '+s.share+'% daily kcal',current)).join('');
 $('recipeBatchPopulation').textContent=c.schedule.name+' · '+c.groups.length+' দল / groups · '+fmt(c.groups.reduce((n,g)=>n+g.count,0))+' জন / people';
 $('recipeBatchPortions').innerHTML=c.groups.map((g,i)=>`<div class="batch-portion-row"><strong>${esc(g.label)} · ${fmt(g.count)} জন</strong><p class="muted">${esc(batchDailyEnergy(fixed.guide,g))}</p><label>পদ্ধতি / Portion method<select data-batch-mode="${i}"><option value="energy">ক্যালরি লক্ষ্য অনুযায়ী / Energy</option><option value="manual">নিজস্ব গ্রাম / Enter grams</option></select></label><label hidden>রান্না করা গ্রাম/জন / Served g/person<input inputmode="decimal" type="number" min="0.001" max="10000" step="any" data-batch-grams="${i}"></label></div>`).join('');
 $('recipeBatchControls').hidden=false;
 batchInvalidate();batchMessage('রেসিপি ও রান্না-শেষের ওজন দেখে হিসাব করুন।');
}
const FIELD_BN={energy_kcal:'শক্তি / Energy',protein_g:'প্রোটিন / Protein',fat_g:'ফ্যাট / Fat',iron_mg:'আয়রন / Iron',calcium_mg:'ক্যালসিয়াম / Calcium',zinc_mg:'জিঙ্ক / Zinc',fibre_g:'আঁশ / Fibre'};
const batchField=k=>FIELD_BN[k]||FIELDS[k]?.[0]||k;
const dailyFormat=(value,unit)=>value?rangeText(value)+' '+unit:'—';
const dailyDiff=(diff,unit)=>!diff?.percent?'—':diff.above>0?fmt(diff.above)+' '+unit+' রেফারেন্সের বেশি':dailyFormat(diff.remaining,unit)+' ('+dailyFormat(diff.remainingPercent,'%')+') বাকি';
const dailyDescription=r=>r.amount===null?'পরিমাণ অনির্ধারিত / Amount unavailable':!r.dailyReference?'দৈনিক রেফারেন্স নেই / No daily reference':!r.dailyProgress.percent?'তুলনা অনির্ধারিত / Comparison unavailable':r.dailyProgress.status==='above'?'দৈনিক রেফারেন্সের ওপর':r.dailyProgress.percent[0]>=100?'দৈনিক রেফারেন্স পূরণ':'দৈনিক রেফারেন্সে অবদান';
function batchOptions(){
 const nutrientCoverage=Object.fromEntries([...$('recipeBatchNutrients').querySelectorAll('input')].filter(x=>x.value.trim()!=='').map(x=>[x.dataset.batchNutrient,num(x.value)]));
 const portions=[...$('recipeBatchPortions').querySelectorAll('[data-batch-mode]')].map(el=>el.value==='energy'?{mode:'energy'}:{mode:'manual',grams:num($('recipeBatchPortions').querySelector(`[data-batch-grams="${el.dataset.batchMode}"]`).value)});
 return {meal:$('recipeBatchMeal').value,dishShare:num($('recipeBatchDishShare').value),buffer:num($('recipeBatchBuffer').value),portions,nutrientCoverage};
}
function batchCheck(status){
 if(status==='not allocated to this dish')return 'এই পদের লক্ষ্য দেওয়া হয়নি';
 if(status.startsWith('below target'))return 'ধরা লক্ষ্যের চেয়ে কম';
 if(status.startsWith('within target range'))return 'রেফারেন্স সীমার মধ্যে';
 if(status.startsWith('at / above target'))return 'লক্ষ্যে বা তার বেশি (নিরাপদ ঊর্ধ্বসীমা নয়)';
 if(status==='target unavailable')return 'লক্ষ্য অনির্ধারিত';
 return 'তুলনা করা যায়নি · '+status;
}
function batchActual(){
 const el=$('recipeBatchActualNote'),tableEl=$('recipeBatchActualServing');
 el.textContent='';tableEl.replaceChildren();$('recipeBatchShortfall').hidden=true;
 if(!batch||$('recipeBatchActual').value==='')return;
 let out;
 try{out=batchServingAtActual(batch.report,num($('recipeBatchActual').value)*1000,$('recipeBatchProportional').checked);}
 catch{el.textContent='বাস্তব রান্না-শেষের ওজন কেজিতে দিন।';return;}
 if(out.shortage>1e-6){
   $('recipeBatchShortfall').hidden=false;
   el.textContent=`পরিকল্পনা থেকে ${kg(out.shortage)} kg কম। ${out.requiresDecision?'মূল পরিবেশন বদলানো হয়নি। আরও রান্না করুন, অথবা নিচে অনুপাতের পূর্বরূপ দেখুন।':'এটি অনুপাতে কম পরিবেশনের পূর্বরূপ। ক্যালরি লক্ষ্য আর নাও মিলতে পারে; সিদ্ধান্তের আগে যাচাই করুন।'}`;
 }else{
   $('recipeBatchProportional').checked=false;
   el.textContent=`পরিকল্পিত পরিবেশনের জন্য যথেষ্ট। পরিবেশনের পরে ${kg(out.remaining)} kg অবশিষ্ট।`;
 }
 if(!out.requiresDecision)tableEl.innerHTML=table(['দল','জন','পরিকল্পিত গ্রাম/জন','এখন গ্রাম/জন','দলের মোট kg','আনুমানিক kcal/জন'],out.rows.map(x=>[x.group,x.count,fmt(x.plannedGrams),fmt(x.grams),kg(x.totalGrams),fmt(x.energy)]));
}
function batchVariants(){
 const old=$('recipeBatchVariant').value;
 $('recipeBatchVariant').innerHTML=option('','সেভ করা একটি বিকল্প বাছুন / Select saved alternative',old)+getRecipeLibrary().map(r=>option(r.id,r.recipe.name,old)).join('');
}
function batchRender(r){
 $('recipeBatchStats').innerHTML=[
 ['লোকসংখ্যা / People',fmt(r.plan.count)],
 ['পরিবেশন / Cooked to serve',r.plan.served===null?'অনির্ধারিত':kg(r.plan.served)+' kg'],
 ['প্রস্তুতির লক্ষ্য / Cook including buffer',r.plan.production===null?'অনির্ধারিত':kg(r.plan.production)+' kg'],
 ['স্ট্যান্ডার্ড ব্যাচ / Standard batch',r.baseCooked===null?'অনির্ধারিত':kg(r.baseCooked)+' kg'],
 ['রেসিপির গুণক / Batch multiplier',fmt(r.plan.dailyScale)+'×']
 ].map(([k,v])=>`<div class="stat"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');
 $('recipeBatchServing').innerHTML=table(['দল / Group','জন','গ্রাম/জন','দলের মোট kg','kcal/জন'],r.plan.groupResults.map(g=>[g.group.label,g.group.count,fmt(g.grams),kg(g.served_g),fmt(g.checks.find(x=>x.key==='energy_kcal')?.amount)]));
 $('recipeBatchKitchen').innerHTML=table(['Food ID','উপকরণ','রান্নায় দেবেন kg'],r.kitchen.map(x=>[x.code,x.name,kg(x.grams)]));
 $('recipeBatchPurchase').innerHTML=table(['Food ID','উপকরণ','কিনবেন kg'],r.plan.procurement.map(x=>[x.code,x.name,x.dailyPurchase===null?'অনির্ধারিত / Not resolved':kg(x.dailyPurchase)]));
 const short=r.nutrients.filter(x=>x.confirmedShortfall);
 const ideas=short.length?`<p class="muted">${esc('লক্ষ্যের নিচে: '+[...new Set(short.map(x=>batchField(x.key)))].join(', '))}। ${short.some(x=>x.key==='protein_g')?'প্রোটিনের জন্য ডাল বাড়ানো সংস্করণ বা আলাদা প্রোটিনসমৃদ্ধ পদ পরীক্ষা করতে পারেন। ':''}${short.some(x=>x.key==='iron_mg')?'আয়রনের জন্য আয়রন-উৎস যুক্ত বিকল্পটি তুলনায় দেখুন; শোষণের হার এখানে নতুন করে অনুমান করা হয়নি। ':''}বিকল্প সেভ করে তুলনা করুন; মূল রেসিপি অক্ষত থাকবে।</p>`:'';
 $('recipeBatchGaps').innerHTML='<p class="muted">এই পদের জনপ্রতি অবদান পূর্ণ দিনের রেফারেন্সের সঙ্গে তুলনা করা হয়েছে। বাকি মানে দিনের অন্য খাবার থেকেও আসতে পারে; এটি ঘাটতি বা নিরাপত্তার সীমা নয়। আয়রন ও জিঙ্কের রেঞ্জ উৎসের ভিন্ন পরিস্থিতি বোঝাতে পারে।</p><div class="table-wrap">'+table(['দল','পুষ্টি','দৈনিক রেফারেন্স / জন','এই পদে / জন','দৈনিক লক্ষ্যের কত %','দৈনিক রেফারেন্সে বাকি / বেশি'],r.nutrients.map(c=>[c.group,batchField(c.key),dailyFormat(c.dailyReference,c.unit)+(c.reference?' · '+c.reference.authority+' '+c.reference.kind:''),c.amount===null?'—':fmt(c.amount)+' '+c.unit,dailyFormat(c.dailyProgress.percent,'%'),c.dailyProgress.percent?dailyDiff(c.dailyProgress,c.unit):dailyDescription(c)]))+'</div>'+ideas;
 $('recipeBatchWarnings').textContent=[r.yieldSource,...r.plan.warnings].filter(Boolean).join(' · ');
 $('recipeBatchOutput').hidden=false;$('recipeBatchExport').disabled=false;
 $('recipeBatchActualLabel').hidden=r.plan.served===null;$('recipeBatchYieldNote').textContent=r.plan.served===null?'শুধু শক্তি ধরে উপকরণের পরিমাণ দেওয়া হয়েছে। রান্না-শেষের ওজন ও গ্রাম/জন এখনও অনির্ধারিত।':(yieldLabels[r.yieldKind]||'রান্না-শেষের ওজন')+' · '+r.yieldSource;$('recipeBatchActual').value='';$('recipeBatchProportional').checked=false;batchActual();batchVariants();
}
function batchCompute(){
 if(!batchPopulation)throw Error('আগে ফিক্সড Population নিন। / Load saved population first.');
 const fixed=fixedPopulationForRecipe();
 if(JSON.stringify(fixed.config)!==JSON.stringify(batchPopulation.config))throw Error('Population বদলেছে। আবার ফিক্সড Population নিন।');
 const recipe=batchRecipe(),options=batchOptions();
 const report=recipeBatchPlan(getFoodState(),fixed.guide,fixed.config,recipe,profiles,options);
 batch={recipe,options,report};
 batchRender(report);
 batchMessage(`${fixed.config.schedule.name} · ${batchMealLabel(report.meal.id)} · ${recipe.name} · হিসাব প্রস্তুত / Batch ready`);
}
function batchCompare(){
 if(!batch||!batchPopulation)throw Error('আগে মূল ব্যাচ হিসাব করুন।');
 const fixed=fixedPopulationForRecipe();
 if(JSON.stringify(fixed.config)!==JSON.stringify(batchPopulation.config))throw Error('Population বদলেছে। নতুন করে হিসাব করুন।');
 if(JSON.stringify(batchRecipe())!==JSON.stringify(batch.recipe))throw Error('রেসিপি বদলেছে। নতুন করে হিসাব করুন।');
 const variant=getRecipeLibrary().find(x=>x.id===$('recipeBatchVariant').value);
 if(!variant)throw Error('সেভ করা একটি বিকল্প রেসিপি বাছুন।');
 const r=recipeBatchPlan(getFoodState(),fixed.guide,fixed.config,variant.recipe,profiles,batch.options),original=batch.report;
 const before=new Map(original.nutrients.map(x=>[JSON.stringify([x.group,x.key]),x]));
 const rows=r.nutrients.filter(x=>x.target!==null||x.key==='energy_kcal'||x.key==='protein_g'||x.key==='iron_mg').map(x=>{
   const a=before.get(JSON.stringify([x.group,x.key]));
   return [x.group,batchField(x.key),x.unit,fmt(a?.amount),fmt(x.amount),rangeText(x.target),batchCheck(x.status)];
 });
 $('recipeBatchComparison').innerHTML=`<p>${esc(batch.recipe.name)}: ${kg(original.plan.production)} kg → ${esc(variant.recipe.name)}: ${kg(r.plan.production)} kg (রান্না-শেষের প্রস্তুতি ওজন)</p>`+table(['দল','পুষ্টি','একক','মূল/জন','বিকল্প/জন','লক্ষ্য/জন','বিকল্প ফল'],rows);
 batchMessage('তুলনা প্রস্তুত। কোন রেসিপিই পরিবর্তিত হয়নি।');
}
function batchExport(){
 if(!batch||!batchPopulation)throw Error('আগে ব্যাচ হিসাব করুন।');
 if(JSON.stringify(fixedPopulationForRecipe().config)!==JSON.stringify(batchPopulation.config)||JSON.stringify(batchRecipe())!==JSON.stringify(batch.recipe))throw Error('Population বা রেসিপি বদলেছে। নতুন করে হিসাব করুন।');
 const r=batch.report,q=r.plan;
 const rows=[['section','reference','description','people','grams_per_person','amount','unit','note'],
 ['summary',r.meal.id,r.recipeName,q.count,'',q.served===null?'':q.served/1000,'kg','Cooked food to serve'],
 ['summary',r.meal.id,r.recipeName,q.count,'',q.production===null?'':q.production/1000,'kg','Target cooked batch including buffer'],
 ...q.groupResults.map(g=>['serving','',g.group.label,g.group.count,g.grams,g.served_g===null?'':g.served_g/1000,'kg',g.mode]),
 ...r.kitchen.map(x=>['kitchen',x.code,x.name,'','',x.grams/1000,'kg',x.kind]),
 ...q.procurement.map(x=>['purchase',x.code,x.name,'','',x.dailyPurchase===null?'':x.dailyPurchase/1000,'kg',x.source]),
 ...r.nutrients.map(x=>['nutrient',x.key,x.group,x.count,'',x.amount??'',x.unit,'Per person; whole-day reference '+(x.dailyReference?.join('–')??'unavailable')]),
 ...r.nutrients.map(x=>['nutrient_daily_percent',x.key,x.group,x.count,'',x.dailyProgress.percent?.join('–')??'','%','This dish contribution toward the full-day reference']),
 ...r.nutrients.map(x=>['nutrient_daily_remaining_percent',x.key,x.group,x.count,'',x.dailyProgress.remainingPercent?.join('–')??'','%','Reference balance after this dish, not deficiency']),
 ...r.nutrients.map(x=>['nutrient_daily_above_reference',x.key,x.group,x.count,'',x.dailyProgress.above??'',x.unit,'Amount above the daily reference, not a safety limit']),
 ];
 if($('recipeBatchActual').value!==''){
   const actual=batchServingAtActual(r,num($('recipeBatchActual').value)*1000,$('recipeBatchProportional').checked);
   rows.push(['observed_cooked_weight',r.meal.id,r.recipeName,q.count,'',actual.actual/1000,'kg','User-entered actual cooked weight, not posted to Operations']);
   if(actual.shortage>0&&!actual.requiresDecision)rows.push(...actual.rows.map(g=>['proportional_preview','',g.group,g.count,g.grams,g.totalGrams/1000,'kg','Preview only; does not meet the original portion target']));
 }
 download('nutriplan-recipe-batch.csv',safeCSV(rows));
}
$('recipeBatchNutrients').innerHTML=MEAL_NUTRIENT_KEYS.map(k=>`<label>${esc(batchField(k))}<input type="number" min=".001" max="100" step="any" placeholder="—" data-batch-nutrient="${k}"></label>`).join('');
batchPanel.addEventListener('click',e=>{
 const id=e.target.closest('button')?.id;
 try{if(id==='recipeBatchCapture'){batchPopulation=null;$('recipeBatchControls').hidden=true;batchInvalidate();batchPopulate();}
 if(id==='recipeBatchRun'){batchInvalidate();batchCompute();}
 if(id==='recipeBatchCompare')batchCompare();
 if(id==='recipeBatchExport')batchExport();
  if(id==='recipeBatchFixCooking')openBatchRecipeCooking();}
 catch(err){batchMessage(err.message,true);if(err.code==='RECIPE_COOKED_ENERGY')$('recipeBatchFixCooking').hidden=false;}
});
batchPanel.addEventListener('input',e=>{
 if(e.target.id==='recipeBatchActual'){ $('recipeBatchProportional').checked=false;batchActual();return;}
 if(e.target.id==='recipeBatchProportional'){batchActual();return;}
 if(e.target.id==='recipeBatchRecipe')batchRecipeChoices();
 if(e.target.id==='recipeBatchVariant'){$('recipeBatchComparison').replaceChildren();return;}
 if(e.target.matches('[data-batch-mode]')){
  const el=$('recipeBatchPortions').querySelector(`[data-batch-grams="${e.target.dataset.batchMode}"]`);
  el.closest('label').hidden=e.target.value!=='manual';
 }
 batchInvalidate('পরিবর্তিত মান দিয়ে আবার হিসাব করুন।');
});
document.addEventListener('nutriplan:recipe-batch-dirty',()=>batchInvalidate('রেসিপি বদলেছে। নতুন করে রান্নার পরিমাণ হিসাব করুন।'));
document.addEventListener('nutriplan:population-dirty',()=>{batchPopulation=null;$('recipeBatchControls').hidden=true;$('recipeBatchPopulation').textContent='';batchInvalidate('Population বদলেছে। আবার Calculate বা Save করে এখানে নিন।');});
window.addEventListener('storage',e=>{if(e.key==='nutriplan-population-v2'||e.key===null){batchPopulation=null;$('recipeBatchControls').hidden=true;$('recipeBatchPopulation').textContent='';batchInvalidate('অন্য ট্যাবে Population বদলেছে। Reload করে দেখুন।');}});
document.addEventListener('nutriplan:view-changed',e=>{
 if(e.detail!=='recipe'||!batchPopulation)return;
 try{if(JSON.stringify(fixedPopulationForRecipe().config)!==JSON.stringify(batchPopulation.config))throw Error('Population changed.');}
 catch{batchPopulation=null;$('recipeBatchControls').hidden=true;$('recipeBatchPopulation').textContent='';batchInvalidate('Population বদলেছে। আবার ফিক্সড Population নিন।');}
});

const yieldLabels={fct_template:'বাংলাদেশ FCT আনুমানিক ফলন',fct_single:'বাংলাদেশ FCT একক খাবারের ফলন',kitchen_estimate:'একই রান্নাঘরের পর্যবেক্ষণ থেকে আনুমানিক',measured:'মাপা রান্না-শেষের ওজন',documented_factor:'নথিভুক্ত ফ্যাক্টর থেকে আনুমানিক',no_cooking:'রান্না বা ওজনের পরিবর্তন নেই',unresolved:'রান্না-শেষের ওজন অনির্ধারিত'};
const cookPanel=$('recipeCookAutomation');
const cookMessage=(s,error=false)=>{$('recipeCookStatus').textContent=s;$('recipeCookStatus').className=error?'error':'muted';};
function selectedProtocol(){
 const p=cookingProtocol();
 if(!p)throw Error('আগে রান্নার ধরন বাছুন।');
 return p;
}
function applyCookMethod(){
 const p=selectedProtocol();
 if(!items.length)throw Error('আগে উপকরণ যোগ করুন।');
 sync();
 const foods=new Map(getFoodState().foods.map(f=>[f.code,f]));
 let found=0,unresolved=0;
 for(const i of items){
  const f=foods.get(i.code);
  if(!f||foodState(f)==='prepared'||!i.protocolAssigned&&(i.mode!=='unadjusted'||!['mixed','',null,undefined].includes(i.cookingMethod)))continue;
  if(p.method==='mixed'){if(i.protocolAssigned){i.cookingMethod='mixed';i.mode='unadjusted';i.profile='';delete i.protocolAssigned;}unresolved++;continue;}
  const profile=suggestedProfile(f,p.method);
  i.cookingMethod=p.method;
  i.mode=profile?'retention':'unadjusted';i.profile=profile||'';i.protocolAssigned=true;
  if(profile)found++;else unresolved++;
 }
 renderItems();cookMessage(`উৎস মিলে ফ্যাক্টর বসেছে: ${found} · সরাসরি ফ্যাক্টর পাওয়া যায়নি: ${unresolved}। আগে যাচাই করা আলাদা পদ্ধতি অপরিবর্তিত।`);
}
function setAddedWater(){
 const grams=num($('recipeCookWater').value);
 if(!(Number.isFinite(grams)&&grams>0&&grams<=1e9))throw Error('যোগ করা পানির ওজন gram-এ দিন।');
 const f=getFoodState().foods.find(f=>f.code==='14_0010');
 if(!f||!/water, drinking/i.test(nameOf(f)))throw Error('মেলা খাবারের ডেটাবেজে পানির রেকর্ড নেই।');
 sync();
 const current=items.filter(i=>i.code===f.code);
 if(current.length>1)throw Error('একাধিক পানির লাইন আছে। সেগুলো আলাদা করে সংশোধন করুন।');
 if(!current.length&&items.length>=200)throw Error('Maximum 200 ingredients.');
 const p=cookingProtocol(),method=p?.method||'mixed';
 if(current.length){current[0].grams=grams;current[0].basis='edible';delete current[0].measurement;}
 else items.push({code:f.code,grams,basis:'edible',mode:'unadjusted',profile:'',cookingMethod:method,protocolAssigned:!!p});
 renderItems();cookMessage(`পানি: ${fmt(grams)} g। পুরো ব্যাচের ইনপুটে একবারই গণনা হবে।`);
}
function renderCookYield(a){
 const y=a.yieldInfo;
 const label=(yieldLabels[y?.kind]||'ফলন অনির্ধারিত')+(a.cookedBasis==='published_fct_dish'?' · প্রকাশিত খিচুড়ির পুষ্টিমান':'');
 $('recipeCookYieldBadge').textContent=label+(a.finalWeight===null?'':': '+fmt(a.finalWeight)+' g');
 $('recipeCookClearObservation').disabled=!yieldCalibration;
}
cookPanel.addEventListener('click',e=>{
 const id=e.target.closest('button')?.id;
 try{
  if(id==='recipeCookReference'){const p=$('recipeRefLibrary');p.open=true;p.scrollIntoView({block:'start'});return;}
  if(id==='recipeCookAdvanced'){const p=$('recipeCookingDetails');p.open=true;p.scrollIntoView({block:'start'});return;}
  if(id==='recipeCookApplyMethod'){applyCookMethod();return;}
  if(id==='recipeCookSetWater'){setAddedWater();return;}
  if(id==='recipeCookSaveObservation'){
   const observation=createYieldCalibration(getFoodState(),config(),num($('recipeCookObserved').value),$('recipeCookSource').value);
   yieldCalibration=observation;$('recipeYieldMode').value='auto';yieldControls();invalidate();
   cookMessage('ফলন এই রেসিপিতে রাখা হয়েছে। পরের বারের জন্য Save recipe করুন। পুষ্টিমান আলাদাভাবে হিসাব হবে।');return;
  }
  if(id==='recipeCookClearObservation'){yieldCalibration=null;$('recipeCookObserved').value='';$('recipeCookSource').value='';invalidate();preview();cookMessage('আগের রান্নাঘরের ফলন সরানো হয়েছে।');}
 }catch(err){cookMessage(err.message,true);}
});
cookPanel.addEventListener('change',e=>{
 if(e.target.id==='recipeYieldMode'){yieldControls();invalidate();return;}
 if(e.target.id==='recipeMacroAssume'){invalidate();preview();return;}
 if(!['recipeCookProtocol','recipeCookLiquid','recipeCookSetup'].includes(e.target.id))return;
 if(e.target.id==='recipeCookProtocol'||e.target.id==='recipeCookLiquid'){
  let refresh=false;sync();
  for(const i of items)if(i.protocolAssigned){i.mode='unadjusted';i.cookingMethod='mixed';i.profile='';delete i.protocolAssigned;refresh=true;}
  if(refresh){renderItems();cookMessage('পদ্ধতি বদলেছে। নতুন পদ্ধতির মিল পাওয়া ফ্যাক্টর আবার বসান।');return;}
 }
 invalidate();preview();
});
cookPanel.addEventListener('input',e=>{
 if(!e.target.closest('#recipeCookingDetails')||['recipeYieldMode','recipeYieldRef'].includes(e.target.id))return;
 invalidate();preview();
});
function setRecipeSection(section,focus=false,fromRoute=false){
 if(section!=='studio'&&section!=='batch')return;
 const batch=section==='batch',previous=$('recipeBatchRecipe').value;
 if(batch){batchRecipeChoices(!batchRecipeOpened);batchRecipeOpened=true;if(previous!==$('recipeBatchRecipe').value)batchInvalidate();}
 for(const [id,isSelected] of [['recipeStudioTab',!batch],['recipeBatchTab',batch]]){const b=$(id);b.setAttribute('aria-selected',String(isSelected));b.tabIndex=isSelected?0:-1;}
 if(!childEditor)studioPanel.hidden=batch;$('recipeBatchPlanner').hidden=!batch;
 if(focus)$(batch?'recipeBatchTab':'recipeStudioTab').focus();
 if(!fromRoute)document.dispatchEvent(new CustomEvent('nutriplan:recipe-section-changed',{detail:section}));
}
$('recipeStudioTab').addEventListener('click',()=>setRecipeSection('studio'));
$('recipeBatchTab').addEventListener('click',()=>setRecipeSection('batch'));
$('recipeSectionTabs').addEventListener('keydown',e=>{
 if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
 const current=e.target.closest('[role=tab]');if(!current)return;
 e.preventDefault();setRecipeSection(e.key==='Home'?'studio':e.key==='End'?'batch':current.id==='recipeStudioTab'?'batch':'studio',true);
});
studioPanel.addEventListener('click',e=>{
 if(!e.target.closest('[data-recipe-section=batch]'))return;
 if(childEditor){childEditor.onBatch?.();return;}
 setRecipeSection('batch',true);
});
document.addEventListener('nutriplan:recipe-tab',e=>setRecipeSection(e.detail,false,true));
updateLive();

initBatchProgram({getRecipeLibrary,getProfiles:()=>cookingReady?profiles:null});
// Never use a stale in-memory recipe for durable derived operations.
export function areSavedChildRecipesCurrent(snapshots){
 try{
  const persisted=JSON.parse(localStorage.getItem(STORE)??'null');
  return Array.isArray(persisted)&&snapshots.every(x=>{
   const matches=persisted.filter(row=>row?.id===x.id);
   return matches.length===1&&JSON.stringify(matches[0].recipe)===JSON.stringify(x.recipe);
  });
 }catch{return false;}
}
export const getRecipeProfiles=()=>cookingReady?structuredClone(profiles):null;
