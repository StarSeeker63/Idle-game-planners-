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
const profiles={
 plenty:{effect:'Bomb of Plenty ore multiplier',source:'C01 Workshop B19:H21, Jason AR136:AY136'},
 transmuter:{effect:'Transmuter direct bar multiplier',source:'C01 Workshop B46:H48, Jason AR145:AY145'}
}
export function workshopPath(id,levels){
 if(!id)throw Error('Missing Workshop target')
 const path=[]
 while(id){
  if(!Object.hasOwn(catalog,id)||id==='pickaxe'||path.includes(id))throw Error('Unsupported Workshop target '+id)
  path.unshift(id)
  if(levels[id]===1&&catalog[id].maxCap===1)break
  id=catalog[id].needs
 }
 return path
}
const effectiveCap=(d,bonus)=>d.maxCap===1?1:d.baseCap+bonus
export function createWorkshopProductionEngine(input){
 const c=structuredClone(input);if(c.allowCandidate!==true||c.priceVariant!=='wiki-floor'||!['profile-dependent','purchase-only'].includes(c.effectVariant)||!c.upgrades||!Object.keys(c.upgrades).length)throw Error('Explicit Workshop production price and effect convention required');
 const capBonus=int(c.capBonus,'Workshop cap bonus'),through=int(c.confirmedObeliskUnlockThrough,'confirmed Obelisk unlock through'),seconds=n(c.buySeconds,'Workshop purchase seconds'),levels={};
 const fixed=c.effectVariant==='purchase-only'
 const path=fixed?workshopPath(c.targetId,c.upgrades):Object.keys(c.upgrades)
 for(const id of path){
  const l=c.upgrades[id]
  if(!fixed&&!Object.hasOwn(profiles,id))throw Error('Unsupported Workshop production upgrade '+id)
  const d=Object.hasOwn(workshopProductionCatalog,id)?workshopProductionCatalog[id]:null;if(!d)throw Error('Unsupported Workshop production upgrade '+id);
  if(effectiveCap(d,capBonus)>d.maxCap||through<d.obelisk)throw Error('Workshop production locked or cap outside source table '+id);
  levels[id]=int(l,'Workshop level '+id);if(l>effectiveCap(d,capBonus))throw Error('Workshop level above cap');
 }
 const owned=new WeakSet(),state=x=>{const s=freeze({levels:{...x}});owned.add(s);return s},check=s=>{if(!owned.has(s))throw Error('Foreign Workshop production state')};
 const initial=state(levels);
 function quotes(s){check(s);return Object.entries(levels).flatMap(([id])=>{
  const d=workshopProductionCatalog[id],level=s.levels[id]+1,cap=effectiveCap(d,capBonus);if(level>cap||(d.needs&&s.levels[d.needs]!==1))return [];
  return [{id,level,costs:Object.fromEntries(Object.entries(d.prices).map(([k,base])=>[k,wikiCostAt({base,scaling:d.scale,kind:'exponential',cap,rounding:'floor'},level)])),seconds,effect:fixed?d.name:profiles[id].effect,rawContribution:fixed?null:level,source:fixed?d.source:d.source+'; '+profiles[id].source,status:fixed?'purchase only; effects held fixed':'source price and raw effect; joint production required'}]
 })}
 function buy(s,wallet,id){const q=quotes(s).find(x=>x.id===id);if(!q)throw Error('Workshop production locked or capped');return {state:state({...s.levels,[id]:q.level}),wallet:ledgerDebit(wallet,q.costs),seconds:q.seconds}}
 return Object.freeze({initial,quotes,buy,fixed,targetId:fixed?c.targetId:null});
}
