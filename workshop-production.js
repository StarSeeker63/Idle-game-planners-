// Workshop rev34956, Workshop/Costs rev34964, C01 Workshop B19:H21,
// B46:H48, Jason AR136:AY136 and AR145:AY145. Price via pinned wiki
// floor recurrence; effects require matching joint production profiles.
import {wikiCostAt} from './wiki-mechanics.js';
import {ledgerDebit} from './economy-ledger.js';
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const int=(x,k)=>{if(!Number.isSafeInteger(x)||x<0)throw Error('Missing/invalid '+k);return x};
const n=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
export const workshopProductionCatalog=freeze({
 plenty:{slot:5,bomb:'plenty',obelisk:3,baseCap:3,maxCap:25,scale:1.3,prices:{'Citrine.bar':300,'Amethyst.bar':250,'Topaz.bar':200},effect:'Bomb of Plenty ore multiplier',increment:1,unit:'raw multiplier contribution',source:'Workshop rev34956; Workshop/Costs rev34964; C01 Workshop B19:H21, Jason AR136:AY136'},
 transmuter:{slot:14,bomb:'transmuter',obelisk:18,baseCap:5,maxCap:27,scale:1.35,prices:{'Beepboopium.bar':450000,'Radion-73.bar':350000,'Cranium.bar':250000},effect:'Transmuter direct bar multiplier',increment:1,unit:'raw multiplier contribution',source:'Workshop rev34956; Workshop/Costs rev34964; C01 Workshop B46:H48, Jason AR145:AY145'}
});
export function createWorkshopProductionEngine(input){
 const c=structuredClone(input);if(c.allowCandidate!==true||c.priceVariant!=='wiki-floor'||c.effectVariant!=='profile-dependent'||!c.upgrades||!Object.keys(c.upgrades).length)throw Error('Explicit Workshop production price and effect convention required');
 const capBonus=int(c.capBonus,'Workshop cap bonus'),through=int(c.confirmedObeliskUnlockThrough,'confirmed Obelisk unlock through'),seconds=n(c.buySeconds,'Workshop purchase seconds'),levels={};
 for(const [id,l] of Object.entries(c.upgrades)){
  const d=Object.hasOwn(workshopProductionCatalog,id)?workshopProductionCatalog[id]:null;if(!d)throw Error('Unsupported Workshop production upgrade '+id);
  if(d.baseCap+capBonus>d.maxCap||through<d.obelisk)throw Error('Workshop production locked or cap outside source table '+id);
  levels[id]=int(l,'Workshop level '+id);if(l>d.baseCap+capBonus)throw Error('Workshop level above cap');
 }
 const owned=new WeakSet(),state=x=>{const s=freeze({levels:{...x}});owned.add(s);return s},check=s=>{if(!owned.has(s))throw Error('Foreign Workshop production state')};
 const initial=state(levels);
 function quotes(s){check(s);return Object.entries(levels).flatMap(([id])=>{
  const d=workshopProductionCatalog[id],level=s.levels[id]+1,cap=d.baseCap+capBonus;if(level>cap)return [];
  return [{id,level,costs:Object.fromEntries(Object.entries(d.prices).map(([k,base])=>[k,wikiCostAt({base,scaling:d.scale,kind:'exponential',cap,rounding:'floor'},level)])),seconds,effect:d.effect,rawContribution:level*d.increment,source:d.source,status:'source price and raw effect; joint production required'}]
 })}
 function buy(s,wallet,id){const q=quotes(s).find(x=>x.id===id);if(!q)throw Error('Workshop production locked or capped');return {state:state({...s.levels,[id]:q.level}),wallet:ledgerDebit(wallet,q.costs),seconds:q.seconds}}
 return Object.freeze({initial,quotes,buy});
}
