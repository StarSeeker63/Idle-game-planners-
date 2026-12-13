// Veins rev31648; Drones rev35036; Offline rev31039. Portal routing
// over source-backed ore order. Effective Veinseeker stats supplied by an
// exact joint profile, never inferred from unverified stacking or grades.
import {veinCatalog} from './vein-production.js';
import {floorCatalog} from './floor-economy.js';
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing/invalid '+k);return v};
const p=(v,k)=>{n(v,k);if(v>1)throw Error('Fractional probability required '+k);return v};
const multi=(v,k)=>{n(v,k);if(v<1)throw Error('Multiplier below one '+k);return v};
const ev=(chance,mult)=>1+chance*(mult-1);
const zone=f=>veinCatalog.find(z=>f>=z.first&&f<=z.last);
const firstZone=new Map();
for(const f of floorCatalog)for(const o of f.ores)if(!firstZone.has(o.id))firstZone.set(o.id,zone(f.floor));
export function createJointVeinModel(input,floors){
 const c=structuredClone(input);
 if(c.model!=='joint-full-clears-expected'||c.temporaryEffects!=='excluded'||c.portalPolicy!=='uniform-earlier-ore'||c.saturationPolicy!=='reject')throw Error('Explicit joint vein model and exclusions required');
 const base=n(c.baseVeinsPerNode,'base vein yield'),income=n(c.incomeMultiplier,'vein income multiplier');
 if(!base)throw Error('Positive base vein yield required');
 const g=p(c.goldenChance,'golden vein chance'),r=p(c.rainbowChance,'conditional rainbow chance'),l=p(c.gleamingChance,'gleaming chance');
 const rm=multi(c.rainbowMultiplier,'rainbow vein multiplier'),lm=multi(c.gleamingMultiplier,'gleaming vein multiplier');
 const ids=veinCatalog.filter(z=>z.first<=Math.max(...floors));
 if(!c.zones||Object.keys(c.zones).some(k=>!ids.some(z=>z.id===k)))throw Error('Unknown vein zone configuration');
 for(const z of ids){const d=c.zones[z.id];if(typeof d?.unlocked!=='boolean'||typeof d.doubleSpawn!=='boolean')throw Error('Explicit vein research and double spawn required '+z.id);if(!d.unlocked&&d.doubleSpawn)throw Error('Locked vein cannot have double spawn');}
 const resourceIds=Object.freeze(ids.filter(z=>c.zones[z.id].unlocked).map(z=>z.id));
 function rates({floor,mode,speed,clearsPerGameHour,supportPlan,veinEffects:e}){
  const f=floorCatalog.find(x=>x.floor===floor),home=zone(floor);
  if(!floors.includes(floor)||!f||!home)throw Error('Unsupported vein floor');
  if(!supportPlan||!Array.isArray(supportPlan.powered))throw Error('Joint vein model requires support plan');
  if(supportPlan.equipped.includes('elixir'))throw Error('Unsupported Elixir effects in joint vein model');
  if(!e||typeof e!=='object'||!Object.hasOwn(e,'morph'))throw Error('Missing vein effect profile or explicit morph state');
  const nodes=n(e.nodesPerScreen,'nodes per screen'),spawn=n(e.spawnMultiplier,'effective vein spawn multiplier'),gm=multi(e.goldenMultiplier,'effective golden vein multiplier');
  if(!Number.isSafeInteger(nodes)||!nodes)throw Error('Explicit integer node count required');
  const powered=supportPlan.powered.includes('void');
  if(powered?(!e.portal||typeof e.portal!=='object'):e.portal!==null)throw Error('Portal configuration must match powered Void');
  let chance=0,portalIncome=1;
  if(powered){const a=e.portal;chance=p(a.chance,'effective portal chance');
   portalIncome=multi(a.baseMultiplier,'effective combined portal base multiplier')*ev(p(a.goldenChance,'golden portal chance'),multi(a.goldenMultiplier,'golden portal multiplier')*ev(p(a.rainbowChance,'conditional rainbow portal chance'),multi(a.rainbowMultiplier,'rainbow portal multiplier')*ev(p(a.galacticChance,'conditional galactic portal chance'),multi(a.galacticMultiplier,'galactic portal multiplier'))));
  }
  const out=Object.fromEntries(resourceIds.map(k=>[k,0])),clears=n(clearsPerGameHour,'vein full clears per game hour'),s=n(speed,'game speed');
  if(!s||!['active','unattended','offline'].includes(mode))throw Error('Invalid vein time context');
  const quality=ev(g,gm*ev(r,rm))*ev(l,lm)*base*income;
  const fire=n(supportPlan.fireRates.veinmorpher??0,'Veinmorpher fire rate');
  const morph=e.morph;
  if(fire>0){
   if(powered||mode!=='active'||!morph||typeof morph!=='object')throw Error('Unsupported combined portal/morph or non-active morph');
   const casts=n(morph.castsPerScreen,'morph casts per screen');
   if(!Number.isSafeInteger(casts)||casts<1||casts>10000)throw Error('Explicit bounded integer morph casts per screen required');
   const required=casts*clears;
   if(!Number.isFinite(required)||Math.abs(fire-required)>1e-10*Math.max(fire,required))throw Error('Morph cast coverage must match feasible fire rate and clears');
   if(!['morph-then-gold','gold-then-morph'].includes(morph.order))throw Error('Explicit morph roll order required');
   p(morph.morphChance,'morph chance');p(morph.forceGoldChance,'morph forced gold chance');
  }else if(morph!==null)throw Error('Morph configuration requires feasible manual firing');
  function morphYield(naturalProbability){
   // Split original non-golden nodes into unconverted, regular and forced-gold
   // masses. Pre-rolled golden/rainbow is preserved independently of conversion.
   let unconverted=1-naturalProbability,regular=naturalProbability;
   for(let i=0;i<morph.castsPerScreen;i++){
    const converted=unconverted*morph.morphChance;
    unconverted-=converted;
    regular=morph.order==='morph-then-gold'?(regular+converted)*(1-morph.forceGoldChance):regular*(1-morph.forceGoldChance)+converted;
   }
   const present=1-unconverted,forced=Math.max(0,present-regular);
   return (g*present*gm*ev(r,rm)+(1-g)*(regular+forced*gm))*ev(l,lm)*base*income;
  }
  function add(z,share,multiplier){
   if(!share||!c.zones[z.id].unlocked)return;
   const expectedNodes=spawn/z.rarity*(c.zones[z.id].doubleSpawn?2:1);
   if(expectedNodes>nodes)throw Error('Vein saturation needs a verified rule');
   const yieldPerScreen=morph===null?expectedNodes*quality:nodes*morphYield(expectedNodes/nodes);
   out[z.id]+=n(share*yieldPerScreen*multiplier*clears*s*(mode==='offline'?.85:1),'joint vein rate');
  }
  add(home,1-chance,1);
  for(const ore of f.ores)if(chance>0)for(let id=1;id<=ore.id;id++)add(firstZone.get(id),ore.share*chance/ore.id,portalIncome);
  for(const v of Object.values(out))n(v,'joint vein rate');
  return out;
 }
 return Object.freeze({resourceIds,rates,status:'source-backed joint expected veins; explicit matched effective stats; no targeting or stochastic validation'});
}
