// Workshop rev34956, Workshop/Costs rev34964, C01 Workshop B19:H21,
// B46:H48, Jason AR136:AY136 and AR145:AY145. Price via pinned wiki
// floor recurrence. Purchase-only scenarios hold output effects fixed.
import {wikiCostAt} from './wiki-mechanics.js';
import {ledgerDebit} from './economy-ledger.js';
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const int=(x,k)=>{if(!Number.isSafeInteger(x)||x<0)throw Error('Missing/invalid '+k);return x};
const n=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
import catalog from './workshop-catalog.js'
export const workshopProductionCatalog=freeze(catalog)
// Independent linear pools from C01 Workshop and Statmath M2/M24/M30.
// Pickaxe factors also appear in C04 Sheet1 H21:H24. Ratios preserve the
// imported aggregate, including bonuses that are outside the scenario.
export const workshopEffects=freeze({
 w2Bomb:{bombDamage:.35,cell:'F50'},
 w3Bomb:{bombDamage:.15,cell:'F60'},
 w3Pickaxe:{pickaxeDamage:.08,cell:'F66'},
 pickaxeBomb:{pickaxeDamage:.10,bombDamage:.10,cell:'F85'},
 recharge:{recharge:.0025,cell:'F94'}
})
const profiles={
 plenty:{effect:'Bomb of Plenty ore multiplier',source:'C01 Workshop B19:H21, Jason AR136:AY136'},
 transmuter:{effect:'Transmuter direct bar multiplier',source:'C01 Workshop B46:H48, Jason AR145:AY145'}
}
export function workshopPath(id,levels){
 if(!id)throw Error('Missing Workshop target')
 const path=[]
 while(id){
  if(!Object.hasOwn(catalog,id)||id==='pickaxe'||path.includes(id))throw Error('Unsupported Workshop target '+id)
  if(catalog[id].blocked)throw Error('Unsupported Workshop target '+id+': '+catalog[id].blocked)
  path.unshift(id)
  if(levels[id]===1&&catalog[id].maxCap===1)break
  id=catalog[id].needs
 }
 return path
}
const effectiveCap=(d,bonus)=>d.maxCap===1?1:d.baseCap+bonus
function price(d,level,cap){
 return Object.fromEntries(Object.entries(d.prices).map(([k,base])=>[k,wikiCostAt({base,scaling:d.scale,kind:'exponential',cap,rounding:'floor'},level)]))
}
export function workshopBill(id,target,levels,bonus){
 const totals={},steps=[]
 if(!int(target,'Workshop target'))throw Error('Choose a positive target level')
 for(const key of workshopPath(id,levels)){
  const item=catalog[key],current=int(levels[key],item.name+' level')
  const cap=item.maxCap===1?1:effectiveCap(item,int(bonus,'Workshop cap bonus'))
  const end=key===id?target:1
  if(cap>item.maxCap||end>cap||current>cap)throw Error(item.name+' exceeds supported cap '+Math.min(cap,item.maxCap))
  for(let level=current+1;level<=end;level++){
   const costs=price(item,level,cap)
   for(const [bar,n] of Object.entries(costs))totals[bar]=(totals[bar]??0)+n
   steps.push({id:key,level,costs})
  }
 }
 return {totals,steps}
}
export function createWorkshopProductionEngine(input){
 const c=structuredClone(input);if(c.allowCandidate!==true||c.priceVariant!=='wiki-floor'||!['profile-dependent','purchase-only','calculator-ratios'].includes(c.effectVariant)||!c.upgrades||!Object.keys(c.upgrades).length)throw Error('Explicit Workshop production price and effect convention required');
 const capBonus=int(c.capBonus,'Workshop cap bonus'),through=int(c.confirmedObeliskUnlockThrough,'confirmed Obelisk unlock through'),seconds=n(c.buySeconds,'Workshop purchase seconds'),levels={};
 const fixed=c.effectVariant==='purchase-only'
 const dynamic=c.effectVariant==='calculator-ratios'
 const path=fixed?workshopPath(c.targetId,c.upgrades):Object.keys(c.upgrades)
 for(const id of path){
  const l=c.upgrades[id]
  if(!fixed&&!Object.hasOwn(dynamic?workshopEffects:profiles,id))throw Error('Unsupported Workshop production upgrade '+id)
  const d=Object.hasOwn(workshopProductionCatalog,id)?workshopProductionCatalog[id]:null;if(!d)throw Error('Unsupported Workshop production upgrade '+id);
  if(d.world>1&&int(c.worldsUnlocked,'world count')<d.world)throw Error('Workshop world locked '+id)
  if(d.world>=3&&c.allowApproximatePrices!==true)throw Error('Large Workshop costs require approximate price consent')
  if(effectiveCap(d,capBonus)>d.maxCap||through<d.obelisk)throw Error('Workshop production locked or cap outside source table '+id);
  levels[id]=int(l,'Workshop level '+id);if(l>effectiveCap(d,capBonus))throw Error('Workshop level above cap');
 }
 const owned=new WeakSet(),state=x=>{const s=freeze({levels:{...x}});owned.add(s);return s},check=s=>{if(!owned.has(s))throw Error('Foreign Workshop production state')};
 const initial=state(levels);
 const affects=stat=>dynamic&&path.some(id=>Object.hasOwn(workshopEffects[id],stat))
 function ratio(s,stat){
  check(s)
  if(!dynamic)return 1
  let factor=1
  for(const id of path){
   const coefficient=workshopEffects[id][stat]
   if(coefficient)factor*=(1+coefficient*s.levels[id])/(1+coefficient*levels[id])
  }
  return factor
 }
 function quotes(s){check(s);return Object.entries(levels).flatMap(([id])=>{
  const d=workshopProductionCatalog[id],level=s.levels[id]+1,cap=effectiveCap(d,capBonus);if(level>cap||(d.needs&&s.levels[d.needs]!==1))return [];
  if(dynamic)return [{id,level,costs:price(d,level,cap),seconds,effect:d.name,
   source:d.source+'; C01 Workshop '+workshopEffects[id].cell,status:'candidate calculator ratios'}]
  return [{id,level,costs:price(d,level,cap),seconds,effect:fixed?d.name:profiles[id].effect,rawContribution:fixed?null:level,source:fixed?d.source:d.source+'; '+profiles[id].source,status:fixed?'purchase only; effects held fixed':'source price and raw effect; joint production required'}]
 })}
 function buy(s,wallet,id){const q=quotes(s).find(x=>x.id===id);if(!q)throw Error('Workshop production locked or capped');return {state:state({...s.levels,[id]:q.level}),wallet:ledgerDebit(wallet,q.costs),seconds:q.seconds}}
 // Search revisits equivalent upgrade levels with different inventories.
 const bills=new Map()
 function remainingBill(s,target){
  check(s)
  if(!fixed)return null
  const key=JSON.stringify([s.levels,target])
  if(!bills.has(key))bills.set(key,freeze(workshopBill(c.targetId,target,s.levels,capBonus).totals))
  return bills.get(key)
 }
 return Object.freeze({initial,quotes,buy,fixed,dynamic,affects,ratio,remainingBill,targetId:fixed?c.targetId:null});
}
