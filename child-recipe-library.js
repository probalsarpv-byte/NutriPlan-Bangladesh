// Shared read-only provenance, never an intake prescription or a second food database.
const FAO='https://www.fao.org/fileadmin/user_upload/nutrition/docs/education/resources/by_country/Bangladesh/EN-Recipe_booklet_complementary_feeding_English.pdf';
const NDG='https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf';
const FCT='https://www.fao.org/fileadmin/templates/food_composition/documents/FCT_10_2_14_final_version.pdf';
export function freezeChildRecipeValue(value){
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const x of Object.values(value))freezeChildRecipeValue(x);Object.freeze(value);}
 return value;
}
const source=(id,kind,en,bn,url,page,rights,reason,parentId=null,extra={})=>({
 id,version:1,kind,title:{en,bn},source:{url,page,rights},status:'link-only',reason,parentId,recipe:null,
 feeding:null,texture:null,particleSize:null,cookingSequence:null,cookedYield:null,portion:null,density:null,allergens:null,choking:null,...extra
});
const manifest=freezeChildRecipeValue([
 source('bbf-complementary-recipe-research','published','Bangladesh complementary feeding recipe research','বাংলাদেশে পরিপূরক খাবারের রেসিপি গবেষণা','https://bbf.org.bd/improved-recipes-provide-better-complementary-feeding-in-young-children-findings-of-community-based-trials-in-bangladesh/',null,'primary-publication-link-only','Exact recipes and rights not granted by this webpage.'),
 source('fao-bbf-complementary-booklet','adapted','FAO/BBF complementary feeding recipe booklet','এফএও/বিবিএফ পরিপূরক খাবারের রেসিপি বই',FAO,4,'adaptation-and-deployment-rights-not-verified','Scope 6–23 months in booklet; not exact age/texture clearance for each recipe.','bbf-complementary-recipe-research',{feeding:{minAgeMonths:6,maxAgeMonths:23,breastfeeding:null},sourceBytesSha256:'1009198cff35b553c75011ad26d7dd7cb914faff4628324d52451749f0ce1aea'}),
 source('fao-bbf-vegetable-khichuri','published','Vegetable Khichuri reference','সবজি খিচুড়ির উৎস',FAO,9,'adaptation-and-deployment-rights-not-verified','Recipe, texture, canonical mappings, yields and rights not cleared for import.','fao-bbf-complementary-booklet'),
 source('fao-bbf-egg-suji','published','Egg Suji reference','ডিম সুজির উৎস',FAO,11,'adaptation-and-deployment-rights-not-verified','Referenced only; cannot infer egg allergy compatibility.','fao-bbf-complementary-booklet'),
 source('fao-bbf-pumpkin-soup','published','Pumpkin soup reference','মিষ্টিকুমড়ার স্যুপের উৎস',FAO,21,'adaptation-and-deployment-rights-not-verified','Referenced only; not counted as a verified yield or particle size.','fao-bbf-complementary-booklet'),
 source('bd-ndg-2025-tables5-6','official','Bangladesh feeding guidance, Tables 5–6','বাংলাদেশের খাওয়ানোর নির্দেশিকা, সারণি ৫–৬',NDG,60,'all-rights-reserved-see-copyright-page','Feeding guidance, not a recipe or total diet target.',null,{feeding:{minAgeMonths:6,maxAgeMonths:23,breastfeeding:null},sourceBytesSha256:'c5aaf2faf0ea82cae2e29d733adccdefca6a2faf4acee040e2e8b020bbb8b98e'}),
 source('bd-fct-annex6','published','Bangladesh FCT Annex 6 recipe context','বাংলাদেশ FCT পরিশিষ্ট ৬ রেসিপির উৎস',FCT,184,'not-independently-cleared-for-new-republication','Existing general templates are not child-ready recipes or a licence.',null,{sourceBytesSha256:'9728be753c4675e0673d02624297d81d1da41fea8a78fa36dee586aa9224cb93'}),
]);
export function listChildRecipeSources(){return manifest;}
export function getChildRecipeSource(id){return manifest.find(r=>r.id===id)??null;}
const localIds=/^[A-Za-z0-9_-]{1,90}$/;
const issued=new WeakSet();
export const isLocalChildRecipeRecord=r=>issued.has(r);
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=200;
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
export const isCanonicalChildRecipe=x=>!!x&&text(x.name)&&Array.isArray(x.ingredients)&&x.ingredients.length>0&&x.ingredients.length<=150&&x.ingredients.every(r=>r&&localIds.test(r.code??'')&&positive(r.grams)&&['edible','purchase'].includes(r.basis)&&typeof r.mode==='string');
/** Fact snapshot for private, local use by every workspace; neither clearance nor clinical sign-off.
 * No public export/persistence is granted by this record. External link-only content cannot be imported.
 */
export function createLocalChildRecipeRecord({id,kind,recipe,parent=null,rights,metadata={}}={}){
 if(typeof id!=='string'||!localIds.test(id)||getChildRecipeSource(id)||!['user','generated','adapted'].includes(kind)||!isCanonicalChildRecipe(recipe))throw Error('invalid-local-child-recipe');
 if(rights!=='locally-authored-no-third-party-copy')throw Error('local-recipe-rights-unresolved');
 if(kind==='adapted'&&!issued.has(parent)||parent!==null&&(!issued.has(parent)||id===parent.id||parent.lineage.includes(id)||parent.lineage.length>=10))throw Error('invalid-local-recipe-parent');
 const next=structuredClone({id,version:1,kind,recipe,parentId:parent?.id??null,lineage:parent?[...parent.lineage,parent.id]:[],status:'local-draft',source:{url:null,page:null,rights},
   feeding:metadata.feeding??null,texture:metadata.texture??null,particleSize:metadata.particleSize??null,cookingSequence:metadata.cookingSequence??null,
   cookedYield:metadata.cookedYield??null,portion:metadata.portion??null,density:null,allergens:metadata.allergens??null,choking:metadata.choking??null});
 const f=next.feeding;
 if(f!==null&&(!integer(f.minAgeMonths)||!integer(f.maxAgeMonths)||f.minAgeMonths<6||f.maxAgeMonths>228||f.maxAgeMonths<f.minAgeMonths||!['yes','no','any-reviewed'].includes(f.breastfeeding)))throw Error('invalid-local-feeding-metadata');
 if([next.texture,next.particleSize,next.choking].some(x=>x!==null&&!text(x))||next.cookingSequence!==null&&(!Array.isArray(next.cookingSequence)||next.cookingSequence.length>40||!next.cookingSequence.every(text))||
   [next.cookedYield,next.portion].some(x=>x!==null&&!positive(x))||next.allergens!==null&&(!Array.isArray(next.allergens)||next.allergens.length>40||!next.allergens.every(x=>typeof x==='string'&&localIds.test(x))))throw Error('invalid-local-preparation-metadata');
 freezeChildRecipeValue(next);issued.add(next);return next;
}
