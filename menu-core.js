import {planProcurement} from './procurement-core.js';
export function planMenu(state,guide,config,profiles,entries,prices={},budget=null){
 if(!Array.isArray(entries)||!entries.length||entries.length>366)throw Error('Add 1–366 menu entries');
 if(budget!==null&&(!Number.isFinite(budget)||budget<0))throw Error('Invalid budget');
 const rows=new Map(), meals=[];let production=0,served=0;
 for(const e of entries){if(!e.label?.trim())throw Error('Menu label required');const r=planProcurement(state,guide,e.config||config,e.recipe,profiles,e.options);meals.push({label:e.label,recipe:e.recipe.name,days:r.days,count:r.count,groups:r.groupResults,nutrients:r.nutrients,production:r.programmeProduction,warnings:r.warnings});production+=r.programmeProduction;served+=r.served*r.days;for(const p of r.procurement){const x=rows.get(p.code)||{code:p.code,name:p.name,edible:0,purchase:0};x.edible+=p.programmeEdible/1000;x.purchase=x.purchase===null||p.programmePurchase===null?null:x.purchase+p.programmePurchase/1000;rows.set(p.code,x)}}
 let knownCost=0,missing=0;const purchase=[...rows.values()].map(x=>{const price=Object.hasOwn(prices,x.code)?prices[x.code]:null;if(price!==null&&(!Number.isFinite(price)||price<0))throw Error('Invalid price: '+x.code);const cost=price===null||x.purchase===null?null:price*x.purchase;if(cost===null)missing++;else knownCost+=cost;return {...x,price,cost}});const total=missing?null:knownCost;return {meals,purchase,production,served,knownCost,missing,total,budget,balance:total===null||budget===null?null:budget-total};
}
