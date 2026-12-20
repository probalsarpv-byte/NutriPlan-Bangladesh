/* Ingredient references from the FAO Bangladesh recipe booklet.
   Not Bangladesh FCT whole-dish references. Never infer yield or the cooked nutrient row. */
const BOOK='https://www.fao.org/fileadmin/user_upload/nutrition/docs/education/resources/by_country/Bangladesh/EN-Recipe_booklet_complementary_feeding_English.pdf';
const ingredient=([source_name,weight_g,mapped_food_code=null])=>Object.freeze({source_name,weight_g,mapped_food_code});
const recipe=(id,name,page,ingredients,sourceNotes)=>Object.freeze({
 food_code:'ref-bd-'+id,name,pdf_pages:[page],source_url:BOOK+'#page='+page,
 source_title:'FAO Bangladesh · Recipe booklet on complementary feeding',
 referenceOnly:true,yield_factor:null,servings_as_printed:null,sourceNotes,
 ingredients:Object.freeze(ingredients.map(ingredient))
});
export const EDITORIAL_RECIPES=Object.freeze([
 recipe('chira-polao','চিড়ার পোলাও / Chirar Polao',7,[
  ['Chira (dry rice flakes)',60,'01_0010'],['Egg (select actual type)',50],['Carrot',25,'03_0008'],
  ['Cowpea pods',20,'03_0011'],['Spinach',10,'04_0025'],['Onion',20,'03_0024'],
  ['Ginger–garlic paste (select actual blend)',5],['Oil (select actual oil)',10],
 ],'The booklet lists 70 g soaking water, drained before cooking; this is not counted as an edible ingredient. Actual retained water is not measured. Confirm actual oil, egg, blend and edible input; no automatic whole-dish yield or nutrient values.')
,
 recipe('vegetable-khichuri','সবজি খিচুড়ি / Vegetable Khichuri',9,[
  ['Rice (select actual variety)',40],['Lentils, dried',20,'02_0008'],['Nut paste (select actual ingredient)',5],
  ['Carrot',15,'03_0008'],['Cowpea pods',15,'03_0011'],['Spinach',15,'04_0025'],
  ['Oil (select actual oil)',10],['Onion',20,'03_0024'],
  ['Ginger–garlic–turmeric blend (select actual blend)',5],['Added cooking water',300,'14_0010'],
 ],'The source lists 370 g water, of which 70 mL is used for soaking and poured off. Listed ingredient sum and printed raw weight disagree, so no automatic cooked yield or nutrient value is carried over.'),
 recipe('egg-suji','ডিম সুজি / Egg Suji',11,[
  ['Wheat semolina',30,'01_0026'],['Egg (select actual type)',50],['Ash gourd',15,'03_0015'],
  ['Carrot',10,'03_0008'],['Molasses (select actual product)',15],['Oil (select actual oil)',5],
  ['Added water',165,'14_0010'],
 ],'Booklet ingredient reference only. Imported quantities do not set a feeding portion, automatic cooked weight or a cooked nutrient row.')
]);
