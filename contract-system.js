// Known contract offers and W1 upgrade transitions; never invent future offers.
// Contracts rev30728, Stats/Contracts rev30955, C01 Contracts D7:D16, A3.
import {wikiCostAt,wikiCostExamples} from './wiki-mechanics.js';
import {contractBarCostMultiplier} from './game-model.js';
import {ledgerDebit,ledgerCredit} from './economy-ledger.js';
const n=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
const int=(x,k)=>{n(x,k);if(!Number.isSafeInteger(x))throw Error('Integer required '+k);return x};
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const rows=[
 ['completedDamage',1,'contractCompletedDamage','damage pool per completion',.01],
 ['damage',3,'contractDamage','damage pool',.15],
 ['tripleCraft',5,'contractTripleCraft','triple_craft_chance',1],
 ['tenCraft',1,'contractTenCraft','craft_10x_chance',1],
 ['recharge',5,'contractRecharge','bomb recharge rate pool',.03],
 ['worldBarCost',3,'contractWorldBar','World upgrade bar cost pool',.05]
];
export const contractCatalog=freeze(Object.fromEntries(rows.map(([id,baseCap,priceKey,effect,increment])=>[id,{id,baseCap,priceKey,effect,increment,unlockObelisk:12,sources:['Contracts rev30728','Stats/Contracts rev30955','C01 Contracts D7:D16'],status:'source-corroborated; current-game validation pending'}])));
export function discountedContractDemand(base,reduction,rounding){
 if(!['ceil','floor','round'].includes(rounding))throw Error('Explicit contract demand rounding required');
 return Object.fromEntries(Object.entries(base).map(([k,v])=>{if(!k.endsWith('.bar'))throw Error('Contract demands bars');return [k,Math[rounding](n(v,'base demand')*contractBarCostMultiplier(reduction,{allowCandidate:true}))]}));
}
export function createContractEngine(input){
 const c=structuredClone(input);if(c.allowCandidate!==true||c.unlocked!==true||c.offerModel!=='known-sequence-only')throw Error('Confirmed contract unlock and known-offer scenario required');
 const capBonus=int(c.capBonus,'contract cap bonus'),discount=n(c.upgradePriceMultiplier,'CP price multiplier');
 if(discount>1)throw Error('CP price multiplier above one');
 if(!['raw-then-round','table-then-round'].includes(c.priceVariant))throw Error('Explicit CP rounding order required');
 const completed=int(c.completed,'completed contracts');
 const rechargeEnabled=c.rechargeModel!==undefined;
 if(rechargeEnabled&&c.rechargeModel!=='C01-multiplicative-pool')throw Error('Explicit contract recharge pool model required');
 const worldBarEnabled=c.worldBarModel!==undefined;
 if(worldBarEnabled&&(c.worldBarModel!=='C01-world-upgrade-only'||!(n(c.startingWorldBarMultiplier,'World bar multiplier')>0)||c.startingWorldBarMultiplier>1))throw Error('Explicit World upgrade bar discount required');
 const definitions=Object.values(contractCatalog).filter(d=>(d.id!=='recharge'||rechargeEnabled)&&(d.id!=='worldBarCost'||worldBarEnabled));
 const levels={};for(const d of definitions){const id=d.id;
  const cap=d.baseCap+capBonus,spec=wikiCostExamples[d.priceKey];if(cap>spec.cap)throw Error('Contract cap outside source table '+id);
  const level=int(c.levels?.[id],'contract level '+id);if(level>cap)throw Error('Contract level above cap '+id);levels[id]=level;
 }
 if(!Array.isArray(c.offers)||new Set(c.offers.map(o=>o.id)).size!==c.offers.length)throw Error('Unique known contract offers required');
 for(const o of c.offers){if(typeof o.id!=='string'||!o.id||o.requirementStatus!=='observed-already-discounted'||!o.costs||!Object.keys(o.costs).length||o.rewardStatus!=='explicit-expected')throw Error('Explicit known contract costs and reward required');
  for(const [k,v] of Object.entries(o.costs)){if(!k.endsWith('.bar'))throw Error('Contract demands bars');n(v,'known contract demand');}
  n(o.expectedPoints,'expected CP reward');
 }
 const completeSeconds=n(c.completeSeconds,'contract completion seconds'),buySeconds=n(c.buySeconds,'CP purchase seconds');
 const owned=new WeakSet();function state(x){const s=freeze(x);owned.add(s);return s}const check=s=>{if(!owned.has(s))throw Error('Foreign contract state')};
 const initial=state({completed,levels,offerIndex:0});
 function damageFactor(s){check(s);return 1+.15*s.levels.damage+.01*s.completed*s.levels.completedDamage;}
 function craftStats(s,base){check(s);const out={...base};for(const [id,k] of [['tripleCraft','triple_craft_chance'],['tenCraft','craft_10x_chance']]){
  const delta=s.levels[id]-initial.levels[id];if(delta){out[k]=n(base[k],k)+delta;if(out[k]>100)throw Error('Contract craft overcap unresolved');}
 }return out;}
 function offer(s){check(s);const o=c.offers[s.offerIndex];return o?{id:o.id,costs:{...o.costs},expectedPoints:o.expectedPoints,seconds:completeSeconds,status:'observed demand; explicit expected reward'}:null}
 function worldBarMultiplier(s){check(s);if(!worldBarEnabled)return null;return c.startingWorldBarMultiplier*(1-.05*s.levels.worldBarCost)/(1-.05*initial.levels.worldBarCost)}
 function rechargeRatio(s){check(s);return rechargeEnabled?(1+.03*s.levels.recharge)/(1+.03*initial.levels.recharge):1}
 function quotes(s){check(s);return definitions.filter(d=>s.levels[d.id]<d.baseCap+capBonus).map(d=>{
  const spec=wikiCostExamples[d.priceKey],level=s.levels[d.id]+1;
  const raw=wikiCostAt(c.priceVariant==='raw-then-round'?{...spec,rounding:'none'}:spec,level);
  return {id:d.id,level,costs:{'Contract points':Math.round(raw*discount)},seconds:buySeconds,effect:d.effect,status:'explicit CP price rounding order; candidate'};
 })}
 function complete(s,wallet,id){const o=offer(s);if(!o||id!==o.id)throw Error('Unknown or exhausted contract offer');
  const nextWallet=ledgerCredit(ledgerDebit(wallet,o.costs),{'Contract points':o.expectedPoints});
  return {state:state({...s,completed:s.completed+1,offerIndex:s.offerIndex+1}),wallet:nextWallet,seconds:o.seconds};
 }
 function buy(s,wallet,id){const q=quotes(s).find(x=>x.id===id);if(!q)throw Error('Contract upgrade locked or capped');
  return {state:state({...s,levels:{...s.levels,[id]:q.level}}),wallet:ledgerDebit(wallet,q.costs),seconds:q.seconds};
 }
 return Object.freeze({initial,offer,quotes,complete,buy,damageFactor,craftStats,rechargeRatio,rechargeEnabled,worldBarMultiplier,worldBarEnabled,status:'known sequence only; no contract generation or prestige reset'});
}
