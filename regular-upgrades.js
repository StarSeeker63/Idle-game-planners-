// Upgrades rev34919; C01 Upgrades B12:E12/B16:E16; C04 Sheet1 G65:H81.
// Actual regular price curves absent in recovered sources. Known level quotes
// only; never infer a missing next price from the preceding price.
import {ledgerDebit} from './economy-ledger.js';
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing/invalid '+k);return v};
const int=(v,k)=>{n(v,k);if(!Number.isSafeInteger(v))throw Error('Integer required '+k);return v};
const defs=Object.freeze([
 Object.freeze({id:'regular.damage.1',slot:8,baseCap:10,xp:32,coefficient:.1,resource:'Runite.bar',source:'Upgrades rev34919; C01 D12; C04 H67'}),
 Object.freeze({id:'regular.damage.2',slot:12,baseCap:10,xp:48,coefficient:.15,resource:'Amethyst.bar',source:'Upgrades rev34919; C01 D16; C04 H68'})
]);
export const regularDamageDefinitions=defs;
export function createRegularEngine(input){
 const c=structuredClone(input);
 if(c.allowCandidate!==true||!['known-level-quotes','known-undiscounted-quotes'].includes(c.priceModel)||c.poolModel!=='C04-additive')throw Error('Explicit regular cost and pool model required');
 const dynamic=c.priceModel==='known-undiscounted-quotes';
 if(dynamic&&(!['ceil','floor','round'].includes(c.discountRounding)||![0,1].includes(c.minimumBarCost)))throw Error('Explicit World bar cost rounding and minimum required');
 const xp=int(c.xpLevel,'XP level'),capBonus=int(c.capBonus,'regular cap bonus');if(capBonus>6)throw Error('Regular cap bonus outside source');
 const fixed=n(c.otherAdditiveBonus,'other regular additive contributions'),seconds=n(c.buySeconds,'purchase duration');
 const levels={},prices={};
 for(const d of defs){
  const l=int(c.levels?.[d.id],'level '+d.id);if(l>d.baseCap+capBonus)throw Error('Regular level exceeds cap');levels[d.id]=l;
  const entries=c.prices?.[d.id]??{};prices[d.id]={};
  for(const [key,q] of Object.entries(entries)){
   const level=Number(key);if(String(level)!==key||!Number.isSafeInteger(level)||level<1||level>d.baseCap+capBonus||q.status!==(dynamic?'known-undiscounted-price':'observed-price'))throw Error('Invalid known price level '+d.id);
   if(Object.keys(q.costs??{}).length!==1||!Object.hasOwn(q.costs,d.resource)||!(n(q.costs[d.resource],'observed price')>0))throw Error('Invalid known price vector '+d.id);
   prices[d.id][level]={...q.costs};
  }
 }
 const owned=new WeakSet();const state=levels=>{const s=Object.freeze({levels:Object.freeze({...levels})});owned.add(s);return s};
 const check=s=>{if(!owned.has(s))throw Error('Foreign regular state')};
 const initial=state(levels);
 function pool(s){check(s);return 1+fixed+defs.reduce((a,d)=>a+s.levels[d.id]*d.coefficient,0)}
 function quotes(s,multiplier){check(s);if(dynamic&&(!(n(multiplier,'World bar multiplier')>0)||multiplier>1))throw Error('Invalid World bar multiplier');return defs.flatMap(d=>{const level=s.levels[d.id]+1;if(xp<d.xp||level>d.baseCap+capBonus||!prices[d.id][level])return [];return [{id:d.id,level,costs:dynamic?{[d.resource]:Math.max(c.minimumBarCost,Math[c.discountRounding](prices[d.id][level][d.resource]*multiplier))}:{...prices[d.id][level]},seconds,effect:'add '+d.coefficient+' to regular damage pool',status:dynamic?'known undiscounted quote; explicit World upgrade discount rounding':'observed quote; source-corroborated effect',source:d.source}]})}
 function blockers(s){check(s);return defs.flatMap(d=>{const l=s.levels[d.id]+1;return xp>=d.xp&&l<=d.baseCap+capBonus&&!prices[d.id][l]?['Missing regular price '+d.id+' level '+l]:[]})}
 function buy(s,wallet,id,multiplier){const q=quotes(s,multiplier).find(x=>x.id===id);if(!q)throw Error('Regular upgrade locked or capped or missing observed price');return {state:state({...s.levels,[id]:q.level}),wallet:ledgerDebit(wallet,q.costs),seconds:q.seconds}}
 return Object.freeze({initial,pool,quotes,blockers,buy,dynamic});
}
