import {RIBO_RDA,POTASSIUM_AI} from './nutrient-fallback.js';
import {EDITORIAL_RECIPES} from './recipe-library-additions.js';
import {foodStateSignature,writeFoodState} from './food-storage-core.js';
import {UPSTREAM,verifyUpstream,normalizeFct,diffFct,syncFiles} from './food-sync-core.js';
import {zipStore} from './zip-core.js';
import {SOURCE,BASE,META,emptyState,parseSeed,gitBlobHash,parseCSV,csvText,guessHeader,planImport,validateState,audit,exportFoodCSV,nameOf,bnOf,status,val,cellSource,cellStatus} from './core.js';
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let state=emptyState(),db=null,parsed=null,plan=null,page=1,busy=false,syncPlan=null,rejectedState=null,persistedSignature=foodStateSignature(null);const SIZE=18;
function notice(msg,kind='info'){const n=$('notice');n.hidden=!msg;n.textContent=msg;n.dataset.kind=kind;}
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('nutriplan-bd-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(Error('Database blocked by another tab'));});}
function readDB(){return new Promise((res,rej)=>{const r=db.transaction('data').objectStore('data').get('state');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function save(next,backupKey=null){validateState(next);if(db){await writeFoodState(db,next,persistedSignature,backupKey);persistedSignature=foodStateSignature(next);}state=next;syncPlan=null;syncControls();page=1;renderAll();if(!db)notice('Storage unavailable; changes are session-only. Export a backup before leaving.','error');}
function download(name,contents,type='text/csv;charset=utf-8'){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([contents],{type}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const routeHash={home:'',mealPlanner:'#meal-planner',childDashboard:'#child-nutrition-dashboard',childNutrition:'#child-nutrition',childGroup:'#child-nutrition-group',population:'#population',guideline:'#references',recipe:'#recipe-studio',recipeBatch:'#batch-serving'};
function routeHashFor(id){return Object.hasOwn(routeHash,id)?routeHash[id]:'#view='+id;}
function currentRoute(){
 const hash=window.location.hash;
 if(!hash)return 'home';
 const named=Object.keys(routeHash).find(id=>routeHash[id]===hash);
 if(named)return named;
 const match=hash.match(/^#view=([A-Za-z][A-Za-z0-9]*)$/);
 return match&&(['recipeBatch','childDashboard','childGroup'].includes(match[1])||$(match[1])?.classList.contains('view'))?match[1]:null;
}
function setRouteHash(route){
 const hash=routeHashFor(route);
 if(window.location.hash===hash)return;
 try{window.history.pushState(null,'',hash||window.location.pathname+window.location.search);}catch{/* Navigation still works without URL history. */}
}
function setActiveRoute(route){
 document.querySelectorAll('[data-view]').forEach(el=>{
  const active=el.dataset.view===route;
  el.classList.toggle('active',active);
  if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
 });
}

const workspaceMedia=matchMedia('(max-width: 800px)');
let workspaceMenuOpen=false;
function showWorkspaceMenu(){
 const narrow=workspaceMedia.matches;
 $('workspaceMenuToggle').hidden=!narrow;
 $('workspaceMenuToggle').setAttribute('aria-expanded',String(narrow&&workspaceMenuOpen));
 $('npMobileMore')?.setAttribute('aria-expanded',String(narrow&&workspaceMenuOpen));
 $('workspaceSidebar').toggleAttribute('data-mobile-open',narrow&&workspaceMenuOpen);
 $('workspaceMenus').hidden=narrow&&!workspaceMenuOpen;
}
function hideWorkspaceMenu(){
 if(workspaceMenuOpen){workspaceMenuOpen=false;showWorkspaceMenu();}
}
function updateWorkspace(route){
 const group=['home','guideline'].includes(route)?'home':['childDashboard','childNutrition','childGroup'].includes(route)?'child':'meal';
 $('workspaceShell').dataset.workspace=group;
 $('workspaceSidebar').hidden=group==='home';
 $('mealWorkspaceNav').hidden=group!=='meal';
 $('childWorkspaceNav').hidden=group!=='child';
 $('uxMode').hidden=group!=='meal';
 $('uxHelpTop').hidden=group!=='meal';
 workspaceMenuOpen=false;showWorkspaceMenu();
 if(group==='meal'){
  // Unhide a nested legacy/data tool when loaded directly or via history.
  const active=$('mealWorkspaceNav').querySelector('[data-view].active');
  let enclosing=active?.closest('details');
  while(enclosing&&$('mealWorkspaceNav').contains(enclosing)){
   enclosing.open=true;enclosing=enclosing.parentElement?.closest('details');
  }
 }
}
const tabRoot=$('npMobileTabs');
const tabs={
 child:[['childDashboard','Dashboard','ড্যাশবোর্ড','▦'],['childNutrition','Individual','একক শিশু','♙'],['childGroup','Group','দলগত','▤']],
 meal:[['mealPlanner','Overview','ড্যাশবোর্ড','▦'],['population','Population','জনগোষ্ঠী','♙'],['recipe','Recipes','রেসিপি','▤']]
};
const mobileText=(en,bn)=>document.documentElement.lang==='bn'?bn:en;
function paintMobileTabs(){
 const group=$('workspaceShell').dataset.workspace;
 tabRoot.hidden=!workspaceMedia.matches||!tabs[group];
 if(tabRoot.hidden){tabRoot.replaceChildren();return;}
 tabRoot.setAttribute('aria-label',mobileText('Workspace tabs','কর্মক্ষেত্রের ট্যাব'));
 const groupTabs=tabs[group];
 const isPrimary=groupTabs.some(([route])=>route===activeRoute)||(group==='meal'&&activeRoute==='recipeBatch');
 const button=(label,glyph,id)=>{
  const b=document.createElement('button'), icon=document.createElement('span'),name=document.createElement('span');
  b.type='button';if(id)b.id=id;icon.className='np-tab-icon';icon.setAttribute('aria-hidden','true');icon.textContent=glyph;name.textContent=label;b.append(icon,name);return b;
 };
 const nodes=groupTabs.map(([route,en,bn,glyph])=>{
  const b=button(mobileText(en,bn),glyph);
  b.dataset.view=route;
  if(route===activeRoute||(route==='recipe'&&activeRoute==='recipeBatch'))b.setAttribute('aria-current','page');
  return b;
 });
 const more=button(mobileText('More','আরও'),'•••','npMobileMore');
 more.setAttribute('aria-controls','workspaceMenus');more.setAttribute('aria-expanded',String(workspaceMenuOpen));
 if(!isPrimary)more.dataset.active='true';
 more.onclick=()=>{
  workspaceMenuOpen=!workspaceMenuOpen;showWorkspaceMenu();
  if(workspaceMenuOpen)$('workspaceHome').focus();
 };
 nodes.push(more);
 tabRoot.replaceChildren(...nodes);
}
const workspaceToggle=$('workspaceMenuToggle');
workspaceToggle.addEventListener('click',()=>{workspaceMenuOpen=!workspaceMenuOpen;showWorkspaceMenu();});
workspaceMedia.addEventListener('change',()=>{workspaceMenuOpen=false;showWorkspaceMenu();paintMobileTabs();});
document.addEventListener('nutriplan:language-changed',paintMobileTabs);
document.addEventListener('nutriplan:workspace-section-changed',hideWorkspaceMenu);
document.addEventListener('pointerdown',e=>{
 if(workspaceMedia.matches&&workspaceMenuOpen&&!e.target.closest('#workspaceSidebar,#npMobileTabs'))hideWorkspaceMenu();
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!workspaceMedia.matches||!workspaceMenuOpen)return;
 hideWorkspaceMenu();($('npMobileMore')||workspaceToggle).focus();
});
showWorkspaceMenu();
let activeRoute='home';
function go(route,recipeTab,writeHistory=true){
 if(route==='recipe'&&recipeTab==='batch')route='recipeBatch';
 const id=route==='recipeBatch'?'recipe':['childDashboard','childGroup'].includes(route)?'childNutrition':route;
 if(!$(id)?.classList.contains('view'))return;
 const from=document.querySelector('.view:not([hidden])')?.id??null;
 if(from===id&&id==='childNutrition'&&route===activeRoute)return;
 if(from&&(from!==id||route!==activeRoute&&id==='childNutrition')&&!document.dispatchEvent(new CustomEvent('nutriplan:before-view-change',{cancelable:true,detail:{from,to:id,fromRoute:activeRoute,toRoute:route}}))){
  if(!writeHistory)setRouteHash(activeRoute);
  return;
 }
 document.querySelectorAll('.view').forEach(el=>el.hidden=el.id!==id);
 activeRoute=route;
 setActiveRoute(route);
 updateWorkspace(route);
 paintMobileTabs();
 if(writeHistory)setRouteHash(route);
 if(id==='foods')renderFoods();if(id==='registry'||id==='audit')renderAudit();
 $('main').focus({preventScroll:true});window.scrollTo(0,0);$('main').scrollTop=0;
 if(id==='recipe')document.dispatchEvent(new CustomEvent('nutriplan:recipe-tab',{detail:route==='recipeBatch'?'batch':'studio'}));
 if(id==='childNutrition')document.dispatchEvent(new CustomEvent('nutriplan:child-workspace-mode',{detail:route==='childGroup'?'group':route==='childDashboard'?'dashboard':'individual'}));
 document.dispatchEvent(new CustomEvent('nutriplan:view-changed',{detail:id}));
}
document.addEventListener('nutriplan:recipe-section-changed',e=>{
 if($('recipe').hidden||!['batch','studio'].includes(e.detail))return;
 const route=e.detail==='batch'?'recipeBatch':'recipe';
 activeRoute=route;setActiveRoute(route);setRouteHash(route);paintMobileTabs();
});
function goToLocation(){
 const hash=window.location.hash,sourceAnchor=hash==='#sourcePanel'||hash==='#recipeSourceReferences';
 const route=hash==='#recipeSourceReferences'?'guideline':sourceAnchor?'foods':currentRoute();
 if(!route)return;
 go(route,undefined,false);
 if(sourceAnchor){
  if(route==='foods')$('sourcePanel').open=true;
  // The dynamic citation list can be appended later during startup.
  requestAnimationFrame(()=>$(hash.slice(1))?.scrollIntoView({block:'start'}));
 }
}
window.addEventListener('hashchange',goToLocation);
document.addEventListener('DOMContentLoaded',goToLocation,{once:true});
const stat=(n,v)=>`<div class="stat"><small>${esc(n)}</small><strong>${esc(v)}</strong></div>`;
const fmt=v=>status(v)==='numeric'?new Intl.NumberFormat('en',{maximumFractionDigits:8}).format(v):v==='Tr'?'Trace':'—';
export const getFoodState=()=>state;
// Read-only check for durable derived operations. Another tab may have
// replaced the database while this tab still holds the previous snapshot.
export async function isFoodStatePersistedCurrent(expected){
 if(!db||busy||state!==expected)return false;
 try{return foodStateSignature(await readDB())===persistedSignature&&state===expected&&!busy;}catch{return false;}
}
function renderAll(){const count=state.foods.length,groups=[...new Set(state.foods.map(f=>f.category))].sort();$('stats').innerHTML=stat('Food records',count)+stat('Categories',groups.length)+stat('Composition fields',Object.keys(state.registry).length)+stat('Duplicate IDs',count-new Set(state.foods.map(f=>f.code)).size);const src=state.source;$('sourceInfo').innerHTML=`<p><strong>${count?esc(src?.name||'Imported dataset'):'Database not loaded'}</strong></p><p class="muted">${src?.commit?'Source revision: '+esc(src.commit.slice(0,12))+' · ':''}${src?.version?'Version: '+esc(src.version)+' · ':''}${src?.modified?'Locally modified · ':''}${db?'IndexedDB storage':'Session only'}. Original reference: Food Composition Table for Bangladesh (2013), INFS/CARS, University of Dhaka.</p><p><a href="https://probalsarpv-byte.github.io/bangladesh-food-composition-blogger/" target="_blank" rel="noopener noreferrer">Original food database</a></p>`;const prev=$('category').value;$('category').innerHTML='<option value="">All categories</option>'+groups.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('');$('category').value=groups.includes(prev)?prev:'';renderFoods();renderAudit();document.dispatchEvent(new Event('nutriplan:foods-changed'));}
function renderFoods(){const q=$('search').value.trim().toLocaleLowerCase(),g=$('category').value,sort=$('sort').value;let rows=state.foods.filter(f=>(!g||f.category===g)&&(!q||[f.code,nameOf(f),bnOf(f),f.english,f.bengali,f.bengali_roman,f.category,f.scientific].join(' ').toLocaleLowerCase().includes(q)));rows.sort((a,b)=>sort==='name'?nameOf(a).localeCompare(nameOf(b)):sort==='code'?a.code.localeCompare(b.code):(val(b[sort])??-Infinity)-(val(a[sort])??-Infinity)||a.code.localeCompare(b.code));const max=Math.max(1,Math.ceil(rows.length/SIZE));page=Math.min(max,Math.max(1,page));$('results').textContent=`${rows.length} food records · per 100 g edible portion`;$('foodList').innerHTML=rows.slice((page-1)*SIZE,page*SIZE).map(f=>`<button class="food-row" data-food="${esc(f.code)}"><span><strong>${esc(nameOf(f))}</strong><small>${esc(bnOf(f))} · ${esc(f.code)} · ${esc(f.category)}</small></span><span class="metrics">${fmt(f.energy_kcal)} kcal<br>${fmt(f.protein_g)} g protein</span></button>`).join('')||'<p class="muted">No foods found. Load the source or import CSV.</p>';$('page').textContent=`Page ${page} / ${max}`;$('prev').disabled=page<=1;$('next').disabled=page>=max;}
function table(head,rows){return `<table><thead><tr>${head.map(v=>`<th scope="col">${esc(v)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;}
function detail(id){const f=state.foods.find(f=>f.code===id);if(!f)return;const ep=f.edible_portion;$('detailContent').innerHTML=`<div class="eyebrow">${esc(f.code)} · ${esc(f.category)}</div><h2>${esc(nameOf(f))}</h2><p>${esc(bnOf(f))}</p><p class="muted">Scientific/source notes: ${esc(f.scientific||'Not recorded')} · Source pages: ${esc(f.source_pages?.join(', ')||'Not recorded')} · Edible portion: ${esc(ep??'Missing')}${val(ep)===null||ep<=0||ep>1||ep<.2?' (review required)':''}</p>${f.notes?`<details><summary>Source metadata</summary><p class="muted">${esc(f.notes)}</p></details>`:''}<h3>Complete composition · per 100 g edible portion</h3><div class="table-wrap">${table(['Component / TAGNAME','Value','Unit','Status','PDF page'],Object.entries(state.registry).map(([k,r])=>[r.label+(r.tagname?' · '+r.tagname:''),fmt(f[k]),r.unit,cellStatus(f,k),cellSource(f,k)?.[2]??'—']))}</div><p class="muted">Missing and trace values are not treated as zero. Bracketed values are retained with the source qualification. Antioxidant assays are reference-only; individual fatty acids and their totals overlap. PDF page = viewer page (printed page = PDF page − 25 for composition tables).</p>`;$('detail').showModal();}
function renderAudit(){const a=audit(state),n=state.foods.length;$('registryTable').innerHTML=table(['Field / component','Unit','Numeric','Trace','Missing'],a.coverage.map(r=>[r.label+' · '+r.key,r.unit,r.numeric,r.trace,r.missing]));$('auditStats').innerHTML=stat('Records',n)+stat('Issue entries',a.issues.length)+stat('Missing cells',a.coverage.reduce((x,r)=>x+r.missing,0))+stat('Trace cells',a.coverage.reduce((x,r)=>x+r.trace,0));$('issues').innerHTML=table(['Food ID','Food','Field','Value','Issue'],a.issues);}
async function loadSeed(force=false){if(busy)return;if(force&&state.foods.length&&!confirm('Replace local food data with the reconstructed FCT 2013 database? Export a JSON backup first.'))return;busy=true;$('loadSeed').disabled=true;notice('Loading bundled reconstructed database…');try{const response=await fetch('./data/fct-2013.json');if(!response.ok)throw Error('HTTP '+response.status);const next=await response.json();validateState(next);if(next.foods.length!==381||!(next.source?.version==='2.0.0'&&Object.keys(next.registry).length===94||next.source?.version===UPSTREAM.version&&next.source?.blob===UPSTREAM.blob))throw Error('Unexpected bundled database version or coverage');next.revision=(state.revision||0)+1;await save(next,force?'pre011-backup':null);invalidate();notice('Reconstructed FCT loaded: '+next.foods.length+' foods, '+Object.keys(next.registry).length+' fields.' +(db?'':' Session-only storage; export a backup.'),db&&!force?'dataset-ready':'info');}catch(e){notice('Bundled source could not be loaded: '+e.message+'. Existing data is unchanged. Check that all data files are uploaded.','error');}finally{busy=false;$('loadSeed').disabled=false;}}
function syncControls(){for(const id of ['fctSyncApply','fctSyncExport'])if($(id))$(id).disabled=!syncPlan;if($('fctSyncApply')&&syncPlan)$('fctSyncApply').disabled=!!state.source?.modified||!['2.0.0','2.1.0'].includes(state.source?.version)||state.foods.length!==381;}
async function previewFctSync(){if(busy)return;busy=true;syncPlan=null;syncControls();$('fctSyncPreview').disabled=true;try{const local=$('fctSyncFile').files[0];let bytes;if(local){if(local.size>4e6)throw Error('Source file too large');bytes=new Uint8Array(await local.arrayBuffer());}else{const r=await fetch(UPSTREAM.url,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);bytes=new Uint8Array(await r.arrayBuffer());}const raw=await verifyUpstream(bytes);const res=await fetch('./data/fct-2013.json',{cache:'no-store'});if(!res.ok)throw Error('Bundled FCT unavailable');const bundled=await res.json();const next=normalizeFct(raw,bundled);const delta=diffFct(state,next);syncPlan={next,delta,revision:state.revision};$('fctSyncStatus').textContent=`Verified source ${UPSTREAM.commit.slice(0,12)} · ${next.foods.length} foods · ${Object.keys(next.registry).length} fields · ${delta.added} new numeric cells · ${delta.removed} numeric cells removed/reclassified · ${delta.changed} other value changes · ${delta.quality} quality-only changes. ${state.source?.modified?'Custom data detected: local replacement blocked. Export offline package or backup and review manually.':''}`;syncControls();notice('FCT update preview ready. Review the cell diff before applying.');}catch(e){$('fctSyncStatus').textContent='Update blocked: '+e.message+' You may download the exact source file and select it here.';notice(e.message,'error');}finally{busy=false;$('fctSyncPreview').disabled=false;}}
async function applyFctSync(){if(busy||!syncPlan||syncPlan.revision!==state.revision||state.source?.modified||!['2.0.0','2.1.0'].includes(state.source?.version)||state.foods.length!==381)throw Error('Preview stale or custom database: replacement blocked');if(!db)throw Error('Local storage unavailable. Export offline package instead.');if(!confirm('Replace official local FCT with verified upstream snapshot? Saved recipes will be retained; calculated results need recalculation. A backup will be saved.'))return;busy=true;try{const next=structuredClone(syncPlan.next);next.revision=(state.revision||0)+1;await save(next,'pre-fct-sync-backup');invalidate();$('fctSyncStatus').textContent='Updated local FCT. Backup available. Recalculate all saved plans before use.';notice('Updated FCT loaded. Saved recipes and population configurations retained.');}finally{busy=false;}}
async function exportFctSync(){if(!syncPlan||syncPlan.revision!==state.revision)throw Error('Preview again before exporting');const files=syncFiles(syncPlan.next,syncPlan.delta),enc=new TextEncoder();download('NutriPlan-FCT-2.1-offline-data.zip',zipStore(Object.entries(files).map(([name,v])=>({name,bytes:enc.encode(v)}))),'application/zip');}
async function backupFctSync(){if(!db)throw Error('Local storage unavailable');const old=await new Promise((resolve,reject)=>{const r=db.transaction('data').objectStore('data').get('pre-fct-sync-backup');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});if(!old)throw Error('No FCT sync backup saved yet');download('nutriplan-pre-fct-sync.json',JSON.stringify(old,null,2),'application/json');}
function invalidate(){plan=null;$('preview').hidden=true;$('apply').disabled=true;}
function mappingUI(){invalidate();const known=[...META,...Object.keys(state.registry)];$('mapping').innerHTML='<h3>Map CSV columns</h3><p class="muted">Blank = ignore (shown in preview). New numeric fields require a unit suffix, e.g. selenium_mcg. Do not map GI or categorical indicators as nutrients.</p>'+parsed.headers.map((h,i)=>`<label>${esc(h)}<input list="fieldChoices" data-map="${i}" value="${esc(guessHeader(h,state.registry))}" placeholder="Ignore or enter field key"></label>`).join('')+`<datalist id="fieldChoices">${known.map(k=>`<option value="${esc(k)}"></option>`).join('')}</datalist><label><span><input type="checkbox" id="basis" style="width:auto;min-height:auto"> I confirm all mapped composition values are per 100 g edible portion in their indicated units.</span></label><button id="review" class="primary">Validate & preview</button>`;}
function preview(){try{invalidate();if(!$('basis')?.checked)throw Error('Confirm the composition basis first');const mapping=[...document.querySelectorAll('[data-map]')].map(el=>el.value.trim());const mode=$('mode').value;plan=planImport(state,parsed,mapping,mode);plan.mode=mode;plan.revision=state.revision;const issues=audit(plan.next).issues.filter(r=>r[2]==='edible_portion').length;$('preview').hidden=false;$('previewBody').innerHTML=`<p>${plan.added} new · ${plan.updated} updated · ${plan.next.foods.length} total · ${issues} edible-portion warnings in resulting data.</p><p>New fields: ${esc(plan.newFields.join(', ')||'None')}<br>Ignored columns: ${esc(plan.ignored.join(', ')||'None')}</p>${plan.errors.length?`<p class="error">${plan.errors.length} errors — commit blocked.</p>${table(['Error'],plan.errors.slice(0,100).map(e=>[e]))}`:'<p>Validation passed. Review preview before committing. This does not verify scientific accuracy.</p>'}`;$('apply').disabled=!!plan.errors.length;}catch(e){notice(e.message,'error');}}
function theme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('nutriplan-theme',t);}catch{}}
async function init(){try{theme(localStorage.getItem('nutriplan-theme')|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));}catch{}try{db=await openDB();const saved=await readDB();if(saved){try{validateState(saved);state=saved;persistedSignature=foodStateSignature(saved);}catch(e){rejectedState=saved;throw e;}}}catch(e){db=null;notice('Local storage unavailable or saved data invalid. Session-only mode: '+e.message,'error');}renderAll();if(!state.foods.length&&!state.updated){await loadSeed();if(rejectedState){$('recoverInvalid').hidden=false;notice('Previous database failed new validation; it was NOT overwritten. Download its recovery JSON before making changes. Current fallback is session-only.','error');}}else if(state.source?.version!==UPSTREAM.version){notice('A previous or custom database is saved locally. Use Preview updated FCT under Data & Settings to review the update. No data has been overwritten.');}if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline shell not installed',e));}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.view||b.dataset.go){go(b.dataset.view||b.dataset.go,b.dataset.recipeTab);return;}if(b.dataset.food){detail(b.dataset.food);return;}switch(b.id){case 'theme':theme(document.documentElement.dataset.theme==='dark'?'light':'dark');break;case 'loadSeed':await loadSeed(true);break;case 'fctSyncPreview':await previewFctSync();break;case 'fctSyncApply':await applyFctSync();break;case 'fctSyncExport':await exportFctSync();break;case 'fctSyncBackup':await backupFctSync();break;case 'prev':page--;renderFoods();break;case 'next':page++;renderFoods();break;case 'closeDetail':$('detail').close();break;case 'parse':{const f=$('csvFile').files[0];if(!f)throw Error('Select a CSV file first');if(f.size>20*1024*1024)throw Error('CSV limit: 20 MB');invalidate();const csv=parseCSV(await f.text());if($('csvFile').files[0]!==f)throw Error('CSV selection changed; read the newly selected file again');parsed=csv;mappingUI();notice('CSV parsed. Review column mappings.');break;}case 'review':preview();break;case 'apply':{if(busy||!plan||plan.errors.length||plan.revision!==state.revision||plan.mode!==$('mode').value||!$('basis')?.checked)throw Error('Preview is stale or invalid; validate again');if($('mode').value==='replace'&&!confirm('Replace all foods? Export a backup first.'))return;busy=true;b.disabled=true;try{await save(plan.next,plan.mode==='replace'?'pre011-backup':null);invalidate();$('mapping').innerHTML='';parsed=null;notice('CSV import committed.'+(db?'':' Session only; export a backup.'));}finally{busy=false;}break;}case 'template':download('nutriplan-template.csv',csvText([[...META,...Object.keys(state.registry)],[...['CUSTOM_001','Example name','উদাহরণ','Custom'],...Array(META.length+Object.keys(state.registry).length-4).fill('')]]));break;case 'exportCSV':download('nutriplan-foods.csv',exportFoodCSV(state));break;case 'oldBackup':{if(!db)throw Error('Local backup unavailable');const old=await new Promise((res,rej)=>{const r=db.transaction('data').objectStore('data').get('pre011-backup');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});if(!old)throw Error('No previous replacement backup saved');download('nutriplan-pre011-backup.json',JSON.stringify(old,null,2),'application/json');break;}case 'recoverInvalid':if(rejectedState)download('nutriplan-invalid-previous-recovery.json',JSON.stringify(rejectedState,null,2),'application/json');break;case 'backup':download('nutriplan-backup.json',JSON.stringify(state,null,2),'application/json');break;case 'restore':{if(busy)throw Error('Another database operation is in progress');const f=$('restoreFile').files[0];if(!f)throw Error('Choose a JSON backup');if(f.size>50*1024*1024)throw Error('Backup limit: 50 MB');busy=true;try{const next=JSON.parse(await f.text());if($('restoreFile').files[0]!==f)throw Error('Backup selection changed; choose Validate & restore again');validateState(next);if(!confirm(`Restore ${next.foods.length} foods and replace local data?`))return;next.revision=(state.revision||0)+1;next.updated=new Date().toISOString();await save(next,'pre011-backup');invalidate();notice('Backup restored.'+(db?'':' Session only; export a backup.'));}finally{busy=false;}break;}case 'auditExport':download('nutriplan-audit.csv',csvText([['code','name','field','value','issue'],...audit(state).issues]));break;}}catch(err){notice(err.message,'error');}});
['search','category','sort'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',()=>{page=1;renderFoods();}));$('mode').addEventListener('change',invalidate);$('csvFile').addEventListener('change',()=>{parsed=null;invalidate();$('mapping').innerHTML='';});$('mapping').addEventListener('input',invalidate);init();

// The home References tab owns recipe and food composition source links.
const referenceOverview=$('recipeReferenceSources');
if(referenceOverview){
 const block=document.createElement('section');block.className='panel';block.id='recipeSourceReferences';
 const heading=document.createElement('h2');heading.textContent='রেসিপির উৎস / Recipe sources';block.append(heading);
 const ul=document.createElement('ul');
 const links=[
 ['Bangladesh FCT, Tables 5–7 (cooking factors)','https://www.fao.org/fileadmin/templates/food_composition/documents/FCT_10_2_14_final_version.pdf#page=19'],
 ['Bangladesh FCT, Annex 6 (reference recipes)','https://www.fao.org/fileadmin/templates/food_composition/documents/FCT_10_2_14_final_version.pdf#page=184'],
 ['National Nutrition Services: Plain Khichuri','https://www.nnsop.gov.bd/storage/files/file-2023-08-29-64edb938b6b57.pdf#page=47'],
 ['FAO/INFOODS recipe calculation','https://www.fao.org/fileadmin/templates/food_composition/documents/Guidelines_data_checking_02.pdf#page=14'],
 ['National Dietary Guidelines for Bangladesh','https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf'],
 ['IOM 1998: riboflavin RDA (verified NDG gaps only)',RIBO_RDA],
 ['NASEM 2019: potassium AI (verified NDG gaps only)',POTASSIUM_AI],
 ...EDITORIAL_RECIPES.map(r=>[r.name,r.source_url,r.sourceNotes])];
 for(const [label,url,note] of links){const li=document.createElement('li'),a=document.createElement('a');a.href=url;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';li.append(a);if(note){const p=document.createElement('small');p.className='muted';p.textContent=' · '+note;li.append(p);}ul.append(li);}
 block.append(ul);referenceOverview.append(block);
}
