// Presentation only: dates, amounts, references and coverage come from batch-program-core.
const text = (l, bn, en) => l === 'bn' ? bn : en;
const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const arr = value => Array.isArray(value) ? value : [];
const has = (obj, prop) => Object.prototype.hasOwnProperty.call(obj ?? {}, prop);
const mealNames = {
 breakfast:['সকালের খাবার','Breakfast'], morning_snack:['সকালের নাশতা','Morning snack'], lunch:['দুপুরের খাবার','Lunch'],
 afternoon_snack:['বিকেলের নাশতা','Afternoon snack'], dinner:['রাতের খাবার','Dinner'], bedtime:['ঘুমের আগের নাশতা','Bedtime snack'],
 breakfast_morning_snack:['সকালের খাবার + নাশতা','Breakfast + morning snack'], lunch_evening_snack:['দুপুরের খাবার + বিকেলের নাশতা','Lunch + evening snack'],
 dinner_bedtime:['রাতের খাবার + ঘুমের আগের নাশতা','Dinner + bedtime snack']
};
const nutrientNames = {
 energy_kcal:'শক্তি', protein_g:'প্রোটিন', fat_g:'চর্বি', fibre_g:'আঁশ', carb_g:'শর্করা', calcium_mg:'ক্যালসিয়াম', iron_mg:'আয়রন', zinc_mg:'জিঙ্ক',
 magnesium_mg:'ম্যাগনেশিয়াম', potassium_mg:'পটাশিয়াম', sodium_mg:'সোডিয়াম', phosphorus_mg:'ফসফরাস', iodine_mcg:'আয়োডিন',
 thiamin_mg:'থায়ামিন', riboflavin_mg:'রিবোফ্লাভিন', vitamin_a_req_mcg:'ভিটামিন এ (REq)', folate_dfe_mcg:'ফোলেট (DFE)', niacin_ne_mg:'নিয়াসিন (NE)', fruit_veg_g:'ফল ও সবজি', vitamin_c_mg:'ভিটামিন সি', vitamin_b12_mcg:'ভিটামিন বি১২'
};
function mealName(id, l) {
 return has(mealNames,id) ? mealNames[id][l === 'bn' ? 0 : 1] : id;
}
function format(n, l, decimals=2) {
 if (!Number.isFinite(n)) return '—';
 const formatter = new Intl.NumberFormat(l === 'bn' ? 'bn-BD' : 'en', {maximumFractionDigits:decimals});
 if(n>0&&n<10**-decimals) return '< '+formatter.format(10**-decimals);
 return formatter.format(n);
}
function formatDate(value, l) {
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value ?? '';
 try {return new Intl.DateTimeFormat(l==='bn'?'bn-BD':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));}
 catch {return value;}
}
function data(tags) {return Object.entries(tags).filter(([,v])=>v!=null).map(([k,v])=>' data-bp-'+k+'="'+e(v)+'"').join('');}
function opt(id,label,selected) {return '<option value="'+e(id)+'"'+(id===selected?' selected':'')+'>'+e(label)+'</option>';}
function button(action,label,ids={},disabled=false) {return '<button type="button"'+data({...ids,action})+(disabled?' disabled':'')+'>'+e(label)+'</button>';}
function selectOptions(options, current, placeholder, unlisted) {
 return opt('',placeholder,current==null?'':current)+(current && !options.some(o=>o.id===current) ? opt(current,unlisted,current):'')+options.map(o=>opt(o.id,o.name,current)).join('');
}
function fieldHtml(l,label,body) {return '<label><span>'+e(text(l,...label))+'</span>'+body+'</label>';}
function numberField(l,labels,id,n,range,ids,max=100) {
 const attrs=data({...ids,field:id});
 const unit=fieldHtml(l,labels,'<input type="number" inputmode="decimal" min="'+range+'" max="'+max+'" step="any" value="'+e(n)+'"'+attrs+'>');
 return unit;
}
function dateField(l,id,n,labels,ids){return fieldHtml(l,labels,'<input type="date" value="'+e(n)+'"'+data({...ids,field:id})+'>');}
function renderDish(l, dish, recipes, ids) {
 const d = {...ids,dish:dish.id};
 return '<div class="bp-dish">'+fieldHtml(l,['সংরক্ষিত রেসিপি','Saved recipe'],'<select'+data({...d,field:'recipeId'})+'>'+
  selectOptions(recipes,dish.recipeId,text(l,'রেসিপি বাছুন','Choose a recipe'),text(l,'আগের রেসিপি আর তালিকায় নেই','Previous recipe is unavailable'))+'</select>')+
  '<details class="bp-dish-options"'+(dish.share!==100||dish.buffer?' open':'')+'><summary>'+e(text(l,'পদের ভাগ ও বাড়তি পরিমাণ','Share and buffer'))+'</summary>'+
  (dish.portions?'<small>'+e(text(l,'ক্যালেন্ডারে নির্ধারিত গ্রাম/জন। ভাগ বদলালে ক্যালরি দিয়ে হিসাব হবে।','Uses Calendar gram portions. Editing share switches to energy scaling.'))+'</small>':'')+
  numberField(l,['এই বেলার শক্তির ভাগ (%)','Share of this meal’s energy (%)'],'share',dish.share,.001,d)+
  numberField(l,['রান্নার বাড়তি উপকরণ (%)','Preparation buffer (%)'],'buffer',dish.buffer??0,0,d)+'</details>'+
  button('remove-dish',text(l,'পদ সরান','Remove dish'),d)+'</div>';
}
function renderMeal(l, row, recipes, slots, block, i) {
 const ids={block,meal:row.id}, shares=arr(row.dishes).filter(x=>x.recipeId&&!x.portions).map(x=>x.share===''?NaN:Number(x.share));
 const total=shares.length&&shares.every(x=>typeof x==='number'&&Number.isFinite(x))?shares.reduce((s,x)=>s+x,0):null;
 return '<fieldset class="bp-meal"><legend>'+e(text(l,'বেলা ','Meal ')+format(i+1,l,0))+'</legend><div class="bp-meal-head">'+
  fieldHtml(l,['নির্ধারিত বেলা','Scheduled meal'],'<select'+data({...ids,field:'meal'})+'>'+
     selectOptions(slots,row.meal,text(l,'বেলা বাছুন','Choose a meal'),text(l,'এই বেলা নির্ধারিত নেই','Meal is not scheduled'))+'</select>')+
  button('remove-meal',text(l,'বেলা সরান','Remove meal'),ids)+'</div>'+
  arr(row.dishes).map(d=>renderDish(l,d,recipes,ids)).join('')+
  '<div class="bp-actions">'+button('add-dish',text(l,'পদ যোগ করুন','Add dish'),ids,!recipes.length)+'</div>'+
  (total===null||arr(row.dishes).length<2?'':'<p class="muted">'+e(text(l,'এই বেলায় পদগুলোর ভাগ: ','Total energy shares for this meal: ')+format(total,l)+'% · '+text(l,'সব পদ মিলে ১০০% দিন।','Use 100% across all dishes.'))+'</p>')+'</fieldset>';
}
function renderBlock(l, block, recipes, slots, i) {
 const ids={block:block.id};
 return '<fieldset class="bp-block"><legend>'+e(text(l,'দিনের মেনু ','Day menu ')+format(i+1,l,0))+'</legend><div class="bp-day-fields">'+
   dateField(l,'start',block.start,['শুরুর তারিখ','Start date'],ids)+
   '<details'+(block.end&&block.end!==block.start?' open':'')+'><summary>'+e(text(l,'একই মেনু আরও দিনে দিন (ঐচ্ছিক)','Repeat this menu on more dates (optional)'))+'</summary>'+
   dateField(l,'end',block.end,['শেষ তারিখ, এই দিনসহ','End date, inclusive'],ids)+'</details>'+
   button('remove-block',text(l,'দিনের মেনু সরান','Remove day menu'),ids)+'</div>'+
   arr(block.meals).map((m,j)=>renderMeal(l,m,recipes,slots,block.id,j)).join('')+
   '<div class="bp-actions">'+button('add-meal',text(l,'বেলা যোগ করুন','Add meal'),ids,!slots.length)+'</div></fieldset>';
}
export function renderBatchProgramEditor({blocks=[], recipes=[],slots=[],language='bn',offset=0,hideAdd=false}={}) {
 const l=language;
 const safeRecipes=arr(recipes).map(o=>({id:o.id,name:o.name??o.recipe?.name??o.id}));
 const safeSlots=arr(slots).map(o=>({id:o.id,name:mealName(o.id,l)+(Number.isFinite(o.share)?' · '+format(o.share,l)+'%':'')}));
 return '<div class="bp-editor">'+(!safeRecipes.length?'<p class="muted">'+e(text(l,'পদ যোগ করতে আগে Recipe Studio-তে রেসিপি সংরক্ষণ করুন।','Save a recipe in Recipe Studio before adding dishes.'))+'</p>':'')+
 (!safeSlots.length?'<p class="muted">'+e(text(l,'Population Planner-এ বেলা ঠিক করে সংরক্ষণ করুন।','Choose and save meal slots in Population Planner.'))+'</p>':'')+
 arr(blocks).map((b,i)=>renderBlock(l,b,safeRecipes,safeSlots,i+offset)).join('')+
 '<div class="bp-actions">'+button('add-block',text(l,'দিনের মেনু যোগ করুন','Add day menu'),{},hideAdd)+'</div></div>';
}
function table(l, title, headings, rows, cls='') {
 return '<div class="table-wrap bp-table-wrap" tabindex="0" role="region" aria-label="'+e(title)+'"><table class="'+e(cls)+'"><caption>'+e(title)+'</caption><thead><tr>'+
 headings.map(value=>'<th scope="col">'+e(value)+'</th>').join('')+'</tr></thead><tbody>'+
 rows.map(([head,...cells])=>'<tr><th scope="row">'+e(head)+'</th>'+cells.map(content=>'<td>'+content+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const kg=(grams,l)=>format(Number.isFinite(grams)?grams/1000:null,l,6);
const rawCell=(value,l)=>e(format(value,l));
const units=(l,u)=>l==='bn'?({'g':'গ্রাম','kg':'কেজি','mg':'মিগ্রা','kcal':'কিলোক্যালরি','µg':'মাইক্রোগ্রাম','mcg':'মাইক্রোগ্রাম'}[u]??u):u;
function range(values,l,unit='') {
 if(!Array.isArray(values)||values.length!==2||!values.every(Number.isFinite))return '—';
 const [lo,hi]=values;
 return (lo===hi?format(lo,l):format(lo,l)+'–'+format(hi,l))+(unit?(unit==='%'?'':' ')+unit:'');
}
function knownCell(record,l) {
 if(record==null)return '<span aria-label="'+e(text(l,'এই তারিখে তথ্য নেই','No quantity record for this date'))+'">—</span>';
 if(Number.isFinite(record.quantity)){
  if(record.used===false&&record.quantity===0)return '<span aria-label="'+e(text(l,'নির্বাচিত পদগুলোয় লাগেনি: শূন্য','Not used by selected dishes: zero'))+'">'+e(kg(0,l))+'</span>';
  return e(kg(record.quantity,l));
 }
 const s=record.knownSubtotal;
 return '<span aria-label="'+e(text(l,'মোট পরিমাণ অনির্ধারিত','Total quantity unresolved'))+'">—</span>'+ (Number.isFinite(s)?'<small>'+e(text(l,'জানা অংশ: ','Known subtotal: ')+kg(s,l))+'</small>':'');
}
function renderShopping(result,l,page,dates,cooking=false) {
 const lines=cooking?result.cooking:result.shopping;
 if(!arr(lines).length)return '';
 const size=7,pages=Math.ceil(dates.length/size)||1;
 const current=Math.min(pages-1,Math.max(0,Number.isInteger(page)?page:0));
 const visible=dates.slice(current*size,(current+1)*size);
 const headings=[text(l,'উপকরণ','Ingredient'),...visible.map(d=>formatDate(d,l)),text(l,'সব দিনের মোট','Period total')];
 const codeCounts=new Map();
 for(const r of arr(lines))codeCounts.set(r.code,(codeCounts.get(r.code)??0)+1);
 const rows=arr(lines).map(r=>[
  (r.name??r.code??'—')+(r.code&&r.code!==r.name?' ('+r.code+')':'')+
   ((codeCounts.get(r.code)??0)>1&&r.purchaseState==='prepared'?text(l,' · রান্না করা কিনবেন',' · buy prepared'):
    (codeCounts.get(r.code)??0)>1&&r.purchaseState==='prepared_unconfirmed'?text(l,' · ক্রয় অনিশ্চিত',' · purchase unconfirmed'):''),
  ...visible.map(date=>knownCell(result.days.find(d=>d.date===date)?.events.length&&has(r.dates,date)?r.dates[date]:null,l)),knownCell(r,l)
 ]);
 return '<section class="bp-result-set"><h3>'+e(cooking?text(l,'তারিখভিত্তিক রান্নার উপকরণ','Cooking ingredients by date'):text(l,'তারিখভিত্তিক কেনাকাটা','Shopping by date'))+'</h3><p class="muted">'+
 e(text(l,'নির্বাচিত পদগুলোর পরিমাণ কেজিতে। জানা অংশ পুরো মোট নয়।','Quantities for the selected dishes are in kg. A known subtotal is not a complete quantity.'))+'</p>'+
 table(l,cooking?text(l,'রান্নায় দেবেন (কেজি)','Edible for cooking (kg)'):text(l,'কিনবেন (কেজি)','Buy (kg)'),headings,rows,cooking?'bp-cooking-table':'bp-shopping-table')+
 (!cooking&&pages>1?'<div class="bp-actions" aria-label="'+e(text(l,'কেনাকাটার তারিখের পাতা','Shopping date pages'))+'">'+
 button('shopping-prev',text(l,'আগের তারিখ','Earlier dates'),{page:current-1},current===0)+
 '<span>'+e(format(current+1,l,0)+' / '+format(pages,l,0))+'</span>'+
 button('shopping-next',text(l,'পরের তারিখ','Later dates'),{page:current+1},current===pages-1)+'</div>':'')+'</section>';
}
function refCell(row,l,unit){
 const ref=row.reference;
 return e(range(row.dailyReference,l,unit))+(ref?'<small>'+e(ref.authority+' '+ref.kind)+'</small>':'');
}
function difference(p,l,unit){
 if(!p?.percent)return '—';
 if(p.above>0)return e('+'+format(p.above,l)+' '+unit+' · '+text(l,'লক্ষ্যের ওপরে','above reference'));
 return e(range(p.remaining,l,unit)+(p.remainingPercent?' ('+range(p.remainingPercent,l,'%')+')':''));
}
function nutrientLabel(row,l){
 return l==='bn'&&has(nutrientNames,row.key)?nutrientNames[row.key]:(row.reference?.kind==='AI'&&row.key==='potassium_mg'?'Potassium':row.label??row.key??'—');
}
function renderDailyMatrix(days,l,page){
 const cols=days.slice(Math.max(0,page)*7,Math.max(0,page)*7+7);
 const rows=arr(days[0]?.nutrition);
 if(!cols.length||!rows.length)return '';
 const groupIds=[...new Set(rows.map(row=>row.groupIndex))];
 const title=text(l,'দিনে দিনে পুষ্টির তুলনা','Nutrition across dates');
 return '<section class="bp-result-set"><h3>'+e(title)+'</h3><p class="muted">'+e(text(l,'প্রতি ঘরে দৈনিক লক্ষ্যের কত শতাংশ পরিকল্পনায় আছে। অসম্পূর্ণ দিনে শুধু বাছাই করা খাবারের অবদান। AI লক্ষ্যকে RDA বা নিরাপত্তার সীমা ধরা হয়নি।','Cells show each date’s share of the daily reference; incomplete dates use only selected dishes. AI is distinct from RDA and is not a safety limit.'))+'</p>'+
 groupIds.map((id,i)=>{
  const group=rows.filter(r=>r.groupIndex===id), name=group[0].group;
  const matrix=group.map(r=>[nutrientLabel(r,l),refCell(r,l,units(l,r.unit)),...cols.map(d=>{
   const n=d.nutrition.find(x=>x.groupIndex===id&&x.key===r.key);
   const pc=n?.dailyProgress?.percent;
   return e(range(pc,l,'%'))+(pc&&n.scope!=='full_day_plan'?'<small>'+e(text(l,'আংশিক পরিকল্পনা','Partial plan'))+'</small>':'');
  })]);
  return '<details class="bp-matrix-group bp-group"'+(i===0?' open':'')+'><summary>'+e(name)+'</summary>'+table(l,name,[text(l,'পুষ্টি','Nutrient'),text(l,'দৈনিক লক্ষ্য / জন','Daily reference / person'),...cols.map(d=>formatDate(d.date,l))],matrix,'bp-nutrition-matrix')+'</details>';
 }).join('')+'</section>';
}
function renderNutrition(day,l) {
 const groups=new Map();
 for(const row of arr(day?.nutrition)) {
  const key=row.groupIndex??row.groupId??row.group;
  if(!groups.has(key))groups.set(key,{group:row.group??'—',count:row.count,rows:[]});
  const progress=row.dailyProgress??{};
  const unit=units(l,row.unit);
  const amount=Number.isFinite(row.amount)?format(row.amount,l)+(unit?' '+unit:''):'—';
  const known=row.amount==null&&Number.isFinite(row.knownSubtotal)?'<small>'+e(text(l,'জানা অংশ: ','Known subtotal: ')+format(row.knownSubtotal,l)+(unit?' '+unit:''))+'</small>':'';
  groups.get(key).rows.push([
   nutrientLabel(row,l),
   e(amount)+known,refCell(row,l,unit),e(range(progress.percent,l,'%')),difference(progress,l,unit)
  ]);
 }
 const headings=[text(l,'পুষ্টি উপাদান','Nutrient'),text(l,'পরিকল্পনায় / জন','Planned / person'),text(l,'পুরো দিনের লক্ষ্য / জন','Daily reference / person'),
  text(l,'লক্ষ্যের কতটা (%)','Reference coverage (%)'),text(l,'বাকি / বেশি','Remaining / above')];
 let i=0;
 return '<section class="bp-result-set bp-nutrition-detail"><h3>'+e(text(l,'দলভিত্তিক দৈনিক পুষ্টি','Daily nutrition by group'))+'</h3>'+
 '<p class="muted">'+e(text(l,'এটি নির্বাচিত দিনের পরিকল্পিত পরিবেশন, বাস্তবে খাওয়া নয়। বাকি মানে পুরো দিনের লক্ষ্য থেকে ব্যবধান; এটি পুষ্টির ঘাটতি নির্ণয় নয়।','Planned servings for the selected date, not measured intake. Remaining means the gap to a whole-day reference, not a diagnosis of deficiency.'))+'</p>'+
 (arr(day?.nutrition).some(x=>x.scope!=='full_day_plan')?'<p class="muted">'+e(text(l,'তুলনা শুধু পরিকল্পিত বেলাগুলোর জন্য; এটি পূর্ণ দিনের খাবারের হিসাব নয়।','The comparison covers only the planned meals, not all food eaten that day.'))+'</p>':'')+
 (groups.size?[...groups.values()].map(g=>{
  const name=g.group+(Number.isFinite(g.count)?' · '+format(g.count,l,0)+text(l,' জন',' people'):'');
  return '<details class="bp-group"'+(i++===0?' open':'')+'><summary>'+e(name)+'</summary>'+
    table(l,name,headings,g.rows,'bp-nutrition-table')+'</details>';
 }).join(''):'<p class="muted">'+e(text(l,'এই দিনের দলভিত্তিক পুষ্টি হিসাব পাওয়া যায়নি।','No group nutrition calculation is available for this date.'))+'</p>')+'</section>';
}
function renderServing(day,l) {
 const rows=[],batches=[];
 for(const event of arr(day?.events)) {
  if(event.report) batches.push([event.recipeName,e(mealName(event.meal,l)),e(kg(event.report.plan.production,l))]);
  for(const line of arr(event.report?.plan?.groupResults)) {
   const recipe=event.recipeName??event.report?.recipeName??'—';
   const group=line.group?.label??line.group??'—';
   rows.push([recipe,e(mealName(event.meal?.id??event.meal??event.options?.meal,l)),e(group),
    rawCell(line.group?.count??line.count,l),rawCell(line.grams,l),e(kg(line.served_g,l))]);
  }
 }
 const name=text(l,'তারিখ ও দল অনুযায়ী পরিবেশন','Serving by meal and group');
 const headers=[text(l,'পদ','Dish'),text(l,'বেলা','Meal'),text(l,'দল','Group'),text(l,'জন','People'),text(l,'গ্রাম / জন','g / person'),text(l,'দলের মোট (কেজি)','Group total (kg)')];
 return '<section class="bp-result-set"><h3>'+e(name)+'</h3>'+
 (batches.length?'<details class="bp-small-result"><summary>'+e(text(l,'রান্না শেষে আনুমানিক ওজন','Estimated cooked batch weight'))+'</summary>'+table(l,text(l,'প্রস্তুতির বাড়তি পরিমাণসহ','Includes preparation buffer'),[text(l,'পদ','Dish'),text(l,'বেলা','Meal'),text(l,'রান্না শেষে কেজি','Cooked kg')],batches,'bp-batch-cooked-table')+'</details>':'')+
 (rows.length?'<p class="muted">'+e(text(l,'গ্রাম বা কেজি অনির্ধারিত থাকলে রান্না-শেষের ওজন মাপুন।','When portion weight is unresolved, measure the finished cooked batch.'))+'</p>'+table(l,name,headers,rows,'bp-serving-table'):'<p class="muted">'+e(text(l,'এই দিনের পরিবেশন নির্ধারিত হয়নি।','Serving has not been determined for this date.'))+'</p>')+'</section>';
}
function eventIssue(item, l, fallbackDate) {
 if(typeof item==='string')return item;
 const slot=item?.meal?.id??item?.meal??item?.slot;
 return [formatDate(item?.date??fallbackDate,l),slot?mealName(slot,l):null,item?.recipeName,item?.error?.message??item?.error??item?.message??item?.reason].filter(Boolean).join(' · ');
}
function renderIssues(result,l,day){
 const items=[...arr(result.issues).map(r=>eventIssue(r,l)),...arr(day?.blockedEvents??day?.blocked).map(r=>eventIssue(r,l,day?.date)),
  ...arr(day?.events).filter(o=>o?.error||o?.blocked).map(r=>eventIssue(r,l,day?.date)),
  ...arr(day?.missingMeals).map(m=>mealName(m?.id??m?.meal??m?.slot??m,l)).map(label=>text(l,'বেলা বাদ আছে: ','Meal missing: ')+label),
  ...arr(day?.partialMeals).map(m=>mealName(m?.id??m?.meal??m?.slot??m,l)).map(label=>text(l,'বেলার হিসাব অসম্পূর্ণ: ','Meal incomplete: ')+label)
 ].filter(Boolean);
 return items.length?'<section class="bp-issues"><h3>'+e(text(l,'যা এখনও ঠিক করতে হবে','What still needs attention'))+'</h3><ul>'+
 [...new Set(items)].map(x=>'<li>'+e(x)+'</li>').join('')+'</ul></section>':'';
}
export function renderBatchProgramReport(result,{language='bn',shoppingPage=0,nutritionDate}={}){
 const l=language,days=arr(result?.days);
 if(!days.length)return '';
 const dates=days.map(d=>d.date);
 const day=days.find(d=>d.date===nutritionDate)??days[0];
 return '<div class="bp-report">'+renderShopping(result,l,shoppingPage,dates)+
  (arr(result.cooking).length?'<details class="bp-group"><summary>'+e(text(l,'রান্নায় দেবেন কতটুকু','How much to put in the recipe'))+'</summary>'+renderShopping(result,l,shoppingPage,dates,true)+'</details>':'')+renderDailyMatrix(days,l,shoppingPage)+
  '<div class="bp-report-date">'+fieldHtml(l,['পরিবেশন ও পুষ্টির তারিখ','Serving and nutrition date'],'<select'+data({action:'report-date'})+'>'+
  dates.map(d=>opt(d,formatDate(d,l),day.date)).join('')+'</select>')+'</div>'+
  renderIssues(result,l,day)+renderServing(day,l)+renderNutrition(day,l)+'</div>';
}

