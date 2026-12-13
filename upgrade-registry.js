// Safely quote a normalized local price record. This does NOT establish an
// executable game purchase, unlock predicate, or downstream effect.
import {wikiCostAt} from './wiki-mechanics.js';
import {economyCatalog} from './economy-ledger.js';
const ids=new Set(economyCatalog.resources.map(x=>x.id));
const n=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
export function quoteNormalizedPrice(record,level,{currencyMap,workshopCapBonus,discounts,discountOrder}={}){
 if(record.status!=='normalized-price-only'||!Array.isArray(record.costs)||record.costs.length<1||record.costs.length>5)throw Error('Unsupported normalized record');
 const cap=typeof record.cap==='number'?record.cap:record.cap?.operator==='explicitWorkshopCapBonus'?n(record.cap.base,'base cap')+n(workshopCapBonus,'Workshop cap bonus'):null;
 if(cap===null)throw Error('Unresolved cap');
 if(discounts!==undefined&&!['raw-then-round','table-then-round'].includes(discountOrder))throw Error('Explicit discount order required');
 if(record.costs.length>1&&Object.keys(record.overrideCostType??{}).length)throw Error('Ambiguous currency override');
 const prices={};
 for(const c of record.costs){
  // The Lua table changes currency on that displayed level only.
  const label=record.overrideCostType?.[level]??c.sourceCurrency;
  const id=currencyMap&&Object.hasOwn(currencyMap,label)?currencyMap[label]:null;
  if(!ids.has(id))throw Error('Unmapped source currency '+label);
  const spec={base:c.base,kind:record.kind,scaling:record.scaling,cap,offset:record.offset,rounding:record.rounding,maxCost:record.maxCost??Infinity,overrideLevel:c.overrideLevel??{},overrideScaling:record.overrideScaling??{}};
  let price;
  if(discounts!==undefined){
   const factor=n(discounts[id],'discount factor '+id);if(factor>1)throw Error('Discount factor above one');
   const raw=wikiCostAt(discountOrder==='raw-then-round'?{...spec,rounding:'none'}:spec,level)*factor;
   price=spec.rounding==='none'?raw:Math[spec.rounding](raw);
  }else price=wikiCostAt(spec,level);
  prices[id]=n((prices[id]??0)+price,'price vector overflow');
 }
 return {costs:prices,level,status:'normalized price quote; purchase effects and prerequisites not established',source:{title:record.title,revision:record.revision,line:record.line}};
}
