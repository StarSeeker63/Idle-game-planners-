// Store rev34981; C01 Store D10:E10, D12:E12, D15:E15.
// Fixed per-level gem prices; explicit effective caps and damage pool.
import {ledgerDebit} from './economy-ledger.js';
const integer=(v,k)=>{if(!Number.isSafeInteger(v)||v<0)throw Error('Missing/invalid '+k);return v};
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing/invalid '+k);return v};
export const gemCatalog=Object.freeze({
 pickaxe:Object.freeze({slot:0,baseCap:10,price:200,source:'Store rev34981; C01 Store D10:E10',effect:'pickaxe damage'}),
 freebieCap:Object.freeze({slot:5,baseCap:2,price:250,source:'Store rev34981; C01 Store D12:E12',effect:'freebie bank capacity'}),
 oreSell:Object.freeze({slot:3,baseCap:2,price:850,source:'Store rev34981; C01 Store D15:E15',effect:'ore sell price'}),
 bombDamageCapacity:Object.freeze({slot:4,baseCap:10,price:225,source:'Store rev34981; Stats/Bombs rev30608; C01 Store D11:E11; Statmath J24,J34,C34',effect:'bomb damage and capacity'})
});
export function createGemEngine(input){
 const c=structuredClone(input);
 if(c.allowCandidate!==true||c.unlocked!==true||!c.upgrades||!Object.keys(c.upgrades).length)throw Error('Explicit gem upgrade availability required');
 const seconds=n(c.buySeconds,'gem purchase seconds'),levels={};
 for(const [id,x] of Object.entries(c.upgrades)){
  const d=Object.hasOwn(gemCatalog,id)?gemCatalog[id]:null;
  if(!d)throw Error('Unsupported gem upgrade '+id);
  const cap=integer(x.cap,'gem cap'),level=integer(x.level,'gem level');
  if(cap<d.baseCap||cap>d.baseCap+12||level>cap)throw Error('Invalid gem level or cap');
  if(id==='pickaxe'&&x.variant!=='C01-linear-pool')throw Error('Explicit conflicting gem damage pool alternative required');
  if(id==='oreSell'&&x.variant!=='C01-multiplicative-pool')throw Error('Explicit ore sell pool alternative required');
  if(id==='bombDamageCapacity'&&(x.variant!=='C01-linear-pool'||x.capacityVariant!=='C01-additive-effective'||x.chargePolicy!=='preserve-existing'))throw Error('Explicit bomb damage, effective capacity and charge policy required');
  levels[id]=level;
 }
 const owned=new WeakSet(),state=x=>{const s=Object.freeze({levels:Object.freeze({...x})});owned.add(s);return s};
 const check=s=>{if(!owned.has(s))throw Error('Foreign gem state')};
 const initial=state(levels);
 function ratio(s,id){check(s);if(!Object.hasOwn(levels,id))return 1;
  const k=id==='pickaxe'||id==='bombDamageCapacity'?.2:id==='oreSell'?1:0;return (1+k*s.levels[id])/(1+k*levels[id])}
 function capIncrease(s){check(s);return Object.hasOwn(levels,'freebieCap')?s.levels.freebieCap-levels.freebieCap:0}
 function quotes(s){check(s);return Object.entries(c.upgrades).flatMap(([id,x])=>s.levels[id]>=x.cap?[]:[{id,level:s.levels[id]+1,costs:{Gems:gemCatalog[id].price},seconds,effect:gemCatalog[id].effect,source:gemCatalog[id].source,status:'source-corroborated price; explicit candidate pool'}])}
 function buy(s,wallet,id){const q=quotes(s).find(x=>x.id===id);if(!q)throw Error('Gem upgrade locked or capped');return {state:state({...s.levels,[id]:q.level}),wallet:ledgerDebit(wallet,q.costs),seconds:q.seconds}}
 return Object.freeze({initial,ratio,capIncrease,quotes,buy});
}
