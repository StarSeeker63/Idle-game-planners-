// Ores rev32641, Floors rev35180, Stats/Pickaxe rev29802, Stats/Ore rev34923,
// Stats/Ore-Unlisted rev32986, Options/Notation rev22722. Display health, not exact game integers.
import {oreCatalog,floorCatalog} from './floor-economy.js';
import {wikiFloorMultiplier} from './wiki-mechanics.js';
const num=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
const pos=(x,k)=>{num(x,k);if(!x)throw Error('Positive '+k+' required');return x};
const prob=(x,k)=>{num(x,k);if(x>1)throw Error('Fractional probability required: '+k);return x};
const ev=(p,m)=>1+prob(p,'chance')*(num(m,'multiplier')-1);
const labels='10|25|60|150|375|935|2335|5835|14.59k|36.6k|91.15k|227.88k|569.68k|1.42m|3.56m|8.90m|22.3m|55.63m|139.08m|347.71m|869.27m|2.17b|5.43b|13.58b|33.96b|84.89b|424.45b|1.06t|2.65t|19.90t|16.58t|41.45t|103.62t|1.04q|647.66t|1.62q|16.19q|50.60q|50.60q|126.50q|1.90qi|790.60q|1.98qi|4.94qi|12.35qi|30.88qi|1.08sx|386.03qi|965.08qi|21.71sx|6.03sx|15.08sx|37.70sx|94.25sx|235.62sx|589.04sx|1.47sp|3.68sp|27.61sp|69.03sp|172.57sp|3.88oc|1.08oc|24.27oc|6.74oc|16.85oc|1.05dc|2.63dc|6.58dc|16.5dc|41.1dc|103dc|257dc|643dc|1.61udc|4.02udc|10.0udc|25.1udc|5.64ddc|1.56ddc|3.92ddc|9.8ddc|220ddc|61.3ddc|153ddc|383ddc'.split('|');
const ex={'':0,k:3,m:6,b:9,t:12,q:15,qi:18,sx:21,sp:24,oc:27,no:30,dc:33,udc:36,ddc:39};
const health=s=>{const m=/^([0-9.]+)([a-z]*)$/.exec(s);if(!m||!Object.hasOwn(ex,m[2]))throw Error('Invalid health');return Number(m[1])*10**ex[m[2]]};
const minTier={27:2,32:2,35:3,36:3,40:3,48:3,51:3,56:4,61:4};
const damageFactor={28:.5,33:.4,44:.3,54:.15};
const boosts={30:3,34:4,37:4,38:5,41:6,47:7,50:9,62:9,64:9,79:9,83:9};
if(labels.length!==oreCatalog.length)throw Error('Health coverage mismatch');
export const rockCatalog=Object.freeze(oreCatalog.map((o,i)=>Object.freeze({id:o.id,name:o.name,displayHealth:labels[i],health:health(labels[i]),minimumCritTier:minTier[o.id]??0,documentedDamageFactor:damageFactor[o.id]??1,listedHealthModifier:boosts[o.id]??1,sourceRevision:32641,status:'source-extracted-display-precision'})));
export function floorClearRequirement(floor,multiplier,rounding){
 const f=floorCatalog.find(x=>x.floor===floor);if(!f||floor===132)throw Error('No supported next floor');
 num(multiplier,'floor clear multiplier');if(!['floor','ceil','round','none'].includes(rounding))throw Error('Explicit rounding required');
 const base=floor*[0,5,15,35,105][f.world],raw=base*multiplier;
 return {base,raw,required:rounding==='none'?raw:Math[rounding](raw),status:'candidate rounding; unlock gates separate'};
}
export function criticalDistribution(tiers){
 if(!Array.isArray(tiers)||tiers.length!==4)throw Error('Four explicit crit tiers required');
 let p=1,m=1;const out=[];
 for(let i=0;i<4;i++){const t=tiers[i],q=prob(t.chance,'crit '+i),multi=num(t.multiplier,'crit multiplier');if(multi<1)throw Error('Crit multiplier below one');out.push({tier:i,probability:p*(1-q),multiplier:m});p*=q;m*=multi;num(m,'crit product')}
 out.push({tier:4,probability:p,multiplier:m});return out;
}
export function damageDistribution({damage,armor,tiers,minimumCritTier,damageFactor}){
 num(damage,'damage');num(armor,'armor');num(damageFactor,'damage factor');if(!Number.isInteger(minimumCritTier)||minimumCritTier<0||minimumCritTier>4)throw Error('Invalid crit requirement');
 const base=Math.max(0,damage-armor)*damageFactor;
 return criticalDistribution(tiers).filter(x=>x.probability>0).map(x=>({...x,damage:x.tier<minimumCritTier?0:num(base*x.multiplier,'hit damage')}));
}
export function expectedHits(hp,dist){
 num(hp,'health');if(hp===0)return {lower:0,upper:0,exact:true};
 let sum=0,mean=0,max=0,p=0;const positive=new Set();
 for(const d of dist){const q=prob(d.probability,'hit probability'),x=num(d.damage,'hit damage');sum+=q;mean+=q*x;if(q>0&&x>0){max=Math.max(max,x);p+=q;positive.add(x)}}
 if(Math.abs(sum-1)>1e-12)throw Error('Invalid distribution mass');num(mean,'mean hit');
 if(!mean)return {lower:Infinity,upper:Infinity,exact:true};
 if(positive.size===1){const hits=Math.ceil(hp/max)/p;return {lower:hits,upper:hits,exact:true}}
 if([...positive].every(x=>x>=hp))return {lower:1/p,upper:1/p,exact:true};
 // Wald bounds for independent repeated hits; final overshoot < max hit.
 return {lower:Math.max(1/p,Math.ceil(hp/max)/p,hp/mean),upper:(hp+max)/mean,exact:false};
}
export function nestedOreMultiplier(golden,rainbow){return ev(golden.chance,num(golden.multiplier,'golden ore')*ev(rainbow.chance,rainbow.multiplier))}
export function calculateMining(floor,damage,c){
 if(c?.allowCandidate!==true||c.targeting!=='serial-single-node'||c.otherDamageSources!=='disabled')throw Error('Explicit serial pickaxe-only scenario required');
 const f=floorCatalog.find(x=>x.floor===floor);if(!f)throw Error('Unknown floor');
 if(c.healthVariant!=='displayed-includes-modifiers')throw Error('Explicit health variant required');
 if(!['lower-time','upper-time'].includes(c.bound))throw Error('Choose a clear-time bound');
 if(!Number.isInteger(c.nodes)||c.nodes<=0)throw Error('Positive integer node count required');
 const attack=pos(c.attacksPerGameSecond,'attack frequency'),overhead=num(c.clearOverheadSeconds,'screen overhead'),cap=pos(c.clearCapPerGameMinute,'clear cap');if(cap>60)throw Error('Clear cap exceeds documented theoretical limit');
 const triple=ev(c.tripleChance,3),floorMulti=wikiFloorMultiplier(c.floorProcs),oreMulti=nestedOreMultiplier(c.goldenOre,c.rainbowOre),income=num(c.oreIncomeMultiplier,'ore income');
 let lo=0,hi=0;const perNode={},hitBounds={};
 for(const {id,share} of f.ores){
  const rock=rockCatalog[id-1],key=rock.name+'.ore',armor=num(c.armorByOre?.[rock.name],'armor '+rock.name);
  const hp=c.healthOverrides&&Object.hasOwn(c.healthOverrides,rock.name)?pos(c.healthOverrides[rock.name],'health override'):rock.health;
  const hits=expectedHits(hp,damageDistribution({damage,armor,tiers:c.tiers,minimumCritTier:rock.minimumCritTier,damageFactor:rock.documentedDamageFactor}));hitBounds[key]=hits;
  lo+=share*c.nodes*hits.lower;hi+=share*c.nodes*hits.upper;
  perNode[key]=share*c.nodes*triple*floorMulti*oreMulti*income*num(c.oreCards?.[rock.name],'ore card '+rock.name);
 }
 const lowerSeconds=Math.max(60/cap,lo/attack+overhead),upperSeconds=Math.max(60/cap,hi/attack+overhead),seconds=c.bound==='upper-time'?upperSeconds:lowerSeconds,clearsPerGameHour=3600/seconds;
 const oreRates=Object.fromEntries(Object.entries(perNode).map(([k,v])=>[k,num(v*clearsPerGameHour,'ore rate '+k)]));
 return {floor,seconds,lowerSeconds,upperSeconds,clearsPerGameHour,oreRates,hitBounds,status:'provisional-serial-targeting; no game-observed clear time'};
}
export function worldSpeedFactor(floor,{world3,world4}={}){
 if(!Number.isInteger(floor)||floor<1||floor>132)throw Error('Invalid floor');
 let v=floor>=103?prob(world4,'effective world 4 factor'):floor>=73?prob(world3,'effective world 3 factor'):1;
 for(const [a,b,m] of [[71,72,.75],[89,90,.75],[91,92,.75],[97,98,.75],[119,120,.7],[121,124,.6]])if(floor>=a&&floor<=b)v*=m;
 return v;
}

// Compare a caller-confirmed floor set. Potential floors are reported separately;
// explicit effective speed and floor-local proc settings avoid double modifiers.
export function compareMiningFloors({damage,highestFloor,scenarios}){
 num(damage,'damage');if(!Number.isInteger(highestFloor)||highestFloor<1||highestFloor>132)throw Error('Confirmed highest floor required');
 if(!Array.isArray(scenarios)||new Set(scenarios.map(s=>s.floor)).size!==scenarios.length)throw Error('Unique floor scenarios required');
 const accessible=[],potential=[],unresolved=[];
 for(const scenario of scenarios){
  try{
   const result=calculateMining(scenario.floor,damage,scenario.options),speed=pos(scenario.effectiveGameSpeed,'effective floor game speed');
   const realOreRates=Object.fromEntries(Object.entries(result.oreRates).map(([k,v])=>[k,num(v*speed,'real-hour ore rate')]));
   (scenario.floor<=highestFloor?accessible:potential).push({...result,realOreRates,accessible:scenario.floor<=highestFloor});
  }catch(e){unresolved.push({floor:scenario.floor,reason:e.message})}
 }
 return {accessible,potential,unresolved};
}
// Fixed-condition pushing estimate only; no world gate bypass or actual unlock.
export function estimateFloorPush({floor,clearMultiplier,rounding,completedClears,clearsPerGameHour,effectiveGameSpeed}){
 const {required}=floorClearRequirement(floor,clearMultiplier,rounding);
 if(!Number.isInteger(required)||required<0||!Number.isInteger(completedClears)||completedClears<0)throw Error('Explicit integer clear counts required');
 const rate=num(clearsPerGameHour,'clear rate')*pos(effectiveGameSpeed,'effective speed');num(rate,'real clear rate');
 const remaining=Math.max(0,required-completedClears);
 return {remaining,realHours:remaining===0?0:rate>0?remaining/rate:Infinity,status:'fixed-condition estimate; other unlock gates unmodeled'};
}
