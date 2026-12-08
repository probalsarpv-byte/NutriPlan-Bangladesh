import {analyzeRecipe} from './recipe-core.js';
// Raw / as-listed nutrient analysis only. Never infer cooking retention or final weight.
export function formulationNutrition(state,ingredients){return analyzeRecipe(state,{ingredients:ingredients.map(i=>({...i,mode:'unadjusted',profile:'',cookingMethod:'mixed'})),yieldMode:'none',servings:null,portion:null,assumeStableMacros:false},[]);}
export function defaultIngredientWeight(measured){if(measured==null)return 100;if(typeof measured!=='number'||!Number.isFinite(measured)||measured<=0||measured>1e9)throw Error('Invalid ingredient weight');return measured;}
