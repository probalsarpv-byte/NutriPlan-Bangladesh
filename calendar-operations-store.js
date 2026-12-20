import {validateOperationsBook,stockBefore} from './calendar-operations-core.js';
export const OPS_KEY='nutriplan-calendar-operations-v085';
export function listOperationsBooks(storage=localStorage){const x=JSON.parse(storage.getItem(OPS_KEY)||'[]');if(!Array.isArray(x)||x.length>20)throw Error('Invalid operations library');const ids=new Set();for(const b of x){validateOperationsBook(b);if(ids.has(b.programmeId))throw Error('Duplicate programme ledger');ids.add(b.programmeId);}return x;}
export function storeOperationsBook(book,storage=localStorage,options={}){validateOperationsBook(book);const all=listOperationsBooks(storage);const old=all.find(x=>x.programmeId===book.programmeId)??null;if(Object.hasOwn(options,'expected')&&JSON.stringify(old)!==JSON.stringify(options.expected))throw Error('Ledger changed; reopen it before writing');const list=all.filter(x=>x.programmeId!==book.programmeId);if(list.length>=20)throw Error('Maximum 20 programme ledgers');storage.setItem(OPS_KEY,JSON.stringify([...list,book]));return book;}
export function ledgerStockFor(programmeId,date,codes,storage=localStorage){const b=listOperationsBooks(storage).find(x=>x.programmeId===programmeId);if(!b)throw Error('No operations ledger for this programme');return stockBefore(b,date,codes);}
// One same-origin write lock for every canonical UI mutation. The compare
// still protects against an already-stale view and pre-upgrade tabs.
export async function commitOperationsBook(book,expected,storage=globalThis.localStorage){
 const write=()=>storeOperationsBook(book,storage,{expected});
 return globalThis.navigator?.locks?.request
   ? navigator.locks.request(OPS_KEY,{mode:'exclusive'},write)
   : write();
}
