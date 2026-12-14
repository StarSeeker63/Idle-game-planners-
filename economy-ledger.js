// Canonical catalog and atomic ledger operations. Missing is null, never zero.
import {oreCatalog,floorCatalog} from './floor-economy.js';
import {veinCatalog} from './vein-production.js';
import {starResourceIds} from './star-production.js';
const deepFreeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(deepFreeze);Object.freeze(x)}return x};
export const currencyIds=Object.freeze(['Gems','Contract points','Drone points','Prestige points','Coal','Fuel','Gold','Item chests','Relic chests','Skill bits','Skill points']);
export const supportCurrencyIds=Object.freeze(['Gems','Coal','Fuel']);
export const economyCatalog=deepFreeze({
 resources:[...oreCatalog.flatMap(o=>['ore','bar'].map(kind=>({id:o.name+'.'+kind,oreId:o.id,kind,unit:'items',source:'C05 Ore Stats; Ores rev32641'}))),...currencyIds.map(id=>({id,kind:'currency',unit:'items'})),...veinCatalog.map(z=>({id:z.id,kind:'currency',unit:'items',source:z.source})),...starResourceIds.map(id=>({id,kind:'currency',unit:'items',source:'Stargazing rev35115'}))],
 recipes:oreCatalog.map(o=>({id:'craft.'+o.name,ore:o.name+'.ore',bar:o.name+'.bar',baseCost:o.baseCost,status:'source-corroborated at displayed precision',source:'C05 Ore Stats; Craft rev29052'})),
 floors:floorCatalog.map(f=>({id:f.floor,world:f.world,shares:Object.fromEntries(f.ores.map(o=>[oreCatalog[o.id-1].name+'.ore',o.share])),source:'C05 Floors A2:J133; Floors rev35180'}))
});
const ids=new Set(economyCatalog.resources.map(r=>r.id));
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const epsilon=(a,b)=>8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
export function normalizeWallet(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid wallet');
 for(const [k,v] of Object.entries(input))if(!ids.has(k)||!(v===null||valid(v)))throw Error('Unknown resource or invalid balance '+k);
 return Object.freeze(Object.fromEntries([...ids].map(k=>[k,Object.hasOwn(input,k)?input[k]:null])));
}
export function ledgerDebit(wallet,costs){
 const result={...wallet};for(const [id,cost] of Object.entries(costs)){
  if(!ids.has(id)||!valid(cost))throw Error('Unknown/invalid cost '+id);
  const v=result[id];if(!valid(v))throw Error('Unknown balance '+id);
  if(cost-v>epsilon(v,cost))throw Error('Unaffordable '+id);
  result[id]=Math.max(0,v-cost);
 }return result;
}
export function ledgerCredit(wallet,income){
 const result={...wallet};for(const [id,amount] of Object.entries(income)){
  if(!ids.has(id)||!valid(amount)||!valid(result[id]))throw Error('Unknown balance or income '+id);
  const v=result[id]+amount;if(!valid(v))throw Error('Resource overflow '+id);result[id]=v;
 }return result;
}
// Support clock owns these balances when enabled. Derive the common view,
// never maintain a second mutable copy.
export function walletView(s){
 const out={...s.balances};
 if(s.support){for(const [id,key] of [['Gems','gems'],['Coal','coal'],['Fuel','fuelItems']]){
  if(Object.hasOwn(out,id))throw Error('Duplicate support currency '+id);
  out[id]=s.support[key];
 }}return Object.freeze(out);
}

// Skill Tree rev34987, line 3. Conversion is a whole batch, even when
// expected-value production has left a fractional remainder.
export function combineSkillBits(wallet,count){
 if(!Number.isSafeInteger(count)||count<=0||!Number.isSafeInteger(count*10))throw Error('Invalid skill point count')
 if(!Number.isSafeInteger(wallet['Skill points'])||!Number.isSafeInteger(wallet['Skill points']+count))throw Error('Invalid skill point balance')
 return ledgerCredit(ledgerDebit(wallet,{'Skill bits':count*10}),{'Skill points':count})
}

// Store rev34981 lines 866–869, Skill Tree rev34987 line 3.
export const skillPointPack=Object.freeze({cost:125,reward:1})
export function purchaseSkillPacks(wallet,count){
 if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(count*skillPointPack.cost))throw Error('Invalid pack quantity')
 const points=wallet['Skill points']
 if(!Number.isSafeInteger(points)||points<0||!Number.isSafeInteger(points+count))throw Error('Invalid skill point balance')
 return ledgerCredit(ledgerDebit(wallet,{Gems:count*skillPointPack.cost}),{'Skill points':count*skillPointPack.reward})
}
