import assert from 'node:assert/strict';
import {renderBatchProgramEditor,renderBatchProgramReport} from './batch-program-view.js';
const dish=id=>({id,recipeId:'fk',share:50,buffer:5});
const block={id:'block-a',start:'2026-12-21',end:'',meals:[
 {id:'meal-a',meal:'breakfast',dishes:[dish('dish-1'),{...dish('dish-2'),share:'50'}]},
 {id:'meal-b',meal:'lunch',dishes:[{...dish('dish-3'),share:100}]},
 {id:'meal-c',meal:'dinner',dishes:[{...dish('dish-4'),share:100}]},
 {id:'meal-d',meal:'afternoon_snack',dishes:[{...dish('dish-5'),share:100}]}
]};
const editor=renderBatchProgramEditor({blocks:[block],recipes:[{id:'fk',name:'Save <food> & test'}],slots:['breakfast','lunch','dinner','afternoon_snack'].map(id=>({id,share:25})),language:'en',openBlocks:new Set(['block-a']),openPickers:new Set(['meal-a'])});
assert.equal(editor.match(/data-bp-action="toggle-recipe"/g).length,1);
assert.ok(editor.includes('data-bp-block="block-a" data-bp-meal="meal-a" data-bp-action="toggle-recipe"'));
assert.ok(editor.includes('Save &lt;food&gt; &amp; test')&&!editor.includes('<food>'));
assert.ok(editor.includes('<details><summary>Repeat this menu on more dates (optional)'));
assert.ok(editor.includes('data-bp-action="add-block"'));
assert.ok(!renderBatchProgramEditor({blocks:[block]}).includes('data-bp-field="start"'));
assert.ok(editor.includes('Total energy shares for this meal: 100%'));
assert.ok(renderBatchProgramEditor().includes('পদ যোগ করতে'));
const dates=Array.from({length:8},(_,i)=>'2026-12-'+String(21+i));
const rows=dates.map(date=>({date,events:[],nutrition:[]}));
rows[0].events=[{id:'one',meal:'lunch',recipeName:'Safe <dish>',report:{plan:{groupResults:[{group:{label:'Adults',count:3},grams:136,served_g:408}]}}}];
rows[1].events=[{id:'two'}];
rows[0].nutrition=[
 {groupIndex:0,group:'Adults',count:3,key:'protein_g',label:'Protein',unit:'g',amount:4,knownSubtotal:4,dailyReference:[8,10],dailyProgress:{percent:[40,50],remaining:[4,6]},scope:'planned_meals_only'},
 {groupIndex:1,group:'Children <cohort>',count:2,key:'iron_mg',label:'Iron',unit:'mg',amount:null,knownSubtotal:1,dailyReference:null,dailyProgress:{percent:null,remaining:null}},
];
rows[0].blockedEvents=[{date:dates[0],meal:'dinner',recipeName:'Dish & invalid',error:'Unknown cooked energy'}];
rows[0].events.push(...rows[0].blockedEvents);
rows[0].partialMeals=['dinner'];
const input={days:rows,shopping:[{code:'BD01',name:'Rice',quantity:null,knownSubtotal:1200,unknownCount:1,dates:{[dates[0]]:{quantity:0,used:false},[dates[1]]:{quantity:122.5,used:true},[dates[7]]:{quantity:null,knownSubtotal:1200,unknownCount:1}}}]};
const report=renderBatchProgramReport(input,{language:'en'});
assert.ok(report.includes('Not used by selected dishes: zero'));
assert.ok(report.includes('0.1225'));
assert.ok(report.includes('Known subtotal: 1.2'));
assert.ok(report.includes('Period total'));
assert.ok(!report.includes('purchaseState')&&!report.includes('Gross purchase'));
assert.ok(report.includes('Safe &lt;dish&gt;')&&report.includes('0.408'));
assert.ok(report.includes('Children &lt;cohort&gt;')&&report.includes('Known subtotal: 1 mg'));
assert.ok(report.includes('40–50%')&&report.includes('4–6 g'));
assert.ok(report.includes('Unknown cooked energy')&&!report.includes('What still needs attention'));
assert.ok(report.includes('only the planned meals')&&report.includes('Nutrition across dates'));
const next=renderBatchProgramReport(input,{language:'en',shoppingPage:1,nutritionDate:dates[7]});
const nextTable=next.match(/class="bp-shopping-table">([\s\S]*?)<\/table>/)[1];
assert.ok(nextTable.includes('28 Dec 2026')&&!nextTable.includes('21 Dec 2026'));
assert.ok(next.includes('data-bp-action="report-date"')&&next.includes('value="2026-12-28" selected'));
assert.ok(next.includes('Serving has not been determined for this date.'));
assert.ok(renderBatchProgramReport(input).includes('লক্ষ্যের কতটা'));
assert.equal(renderBatchProgramReport({days:[]}), '');
console.log('PASS multi-day editor, exact day/period storage display, report paging, per-group coverage, unknown and blocked values, bilingual formatting and escaped HTML.');

