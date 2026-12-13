// Floor pair and recipe data: IOM - Bar Calc.xlsx, Floors A:J and Ore Stats A:E.
// Verify against current version. No cached account-specific output is used.
import {inferOreRate} from './rate-inference.js';
import {craftYield} from './production-model.js';
const names='Tin|Copper|Mithril|Adamant|Runite|Citrine|Amethyst|Topaz|Obsidian|Demonite|Vr-Tin|Vr-Amethyst|Vr-Demonite|Vr-Error|Lunarium|Earth-C-137|Meteorite|Singularity|Halium|Blasphemite|Angelite|Elysium|Enemite|Beepboopium|Radion-73|Cranium|Lapis|Quartz|Glacialite|Twinklestone|Sandcasium|Clamite|Thunderstone|Crabrock|Hailstone|Frostbite|Icebloom|Pinguinus|Macawrock|Cocore|Rafflenium|Carnivorian|Infernite|Blood-Onyx|Cryogem|Pinnaclite|Omeletite|Resinite|Impactium|Tricerastone|Duelysium|Arcusite|Phalanxite|Guardium|Cognite|Telophite|Steamstone|Equinine|Dynamite|Genevium|Manhattite|Rationium|Vaporium|Palmite|Ransomite|MVPD-1988|Chronite|Hattium|Pishalvite|Teatimium|Rumium|Anchorium|Mateyum|Hookite|Carpetite|Djinnium|Sinbadium|Turbanite|Carriagum|Crystal-Rose|Frogstone|Slipperite|Jellystone|Lollipopite|Mintium|Neopolium'.split('|');
const costs=[5,6,7,8,9,10,11,12,13,14,16,18,20,22,25,28,31,34,38,42,46,50,60,70,80,90,100,110,120,130,140,150,160,170,180,190,200,210,238,266,294,322,350,378,406,434,502,570,638,706,774,842,910,978,1050,1110,1180,1250,1460,1670,1870,2080,2290,2500,2710,2910,4100,5300,6500,7700,8900,10100,11300,12500,13700,14900,16100,17300,18500,19700,20900,22100,23300,24500,25700,26900];
export const oreCatalog=names.map((name,i)=>({id:i+1,name,baseCost:costs[i]}));
const pairStarts=[1,2,3,4,5,6,7,8,9,11,12,13,15,16,17,19,20,21,23,24,25,27,28,29,31,32,33,35,36,37,39,40,41,43,44,45,47,48,49,51,52,53,55,56,57,59,60,61,63,64,65,67,68,69,71,72,73,75,76,77,79,80,81,83,84,85];
export const floorCatalog=pairStarts.flatMap((a,i)=>[0,1].map(j=>{const floor=2*i+j+1;return {floor,world:floor<=42?1:floor<=72?2:floor<=102?3:4,ores:[{id:a,share:j?.5:.8},{id:a+1,share:j?.5:.2}]};}));
export const worldMax=[0,42,72,102,132];
const modes=['active','unattended','offline'];
const within=(x,a,b)=>x>=a&&x<=b;
const check=(v,name)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing or invalid '+name);return v;};
const prob=(s,k)=>Math.min(1,check(s[k],k)/100);
const ev=(p,m)=>1+p*(m-1);
function modifiers(f,world3,world4){
 let speed=f>=103?world4:f>=73?world3:1, gold=100,rainbow=1,goldOre=1,prism=0,portal=1;
 for(const [a,b,v] of [[71,72,.75],[89,90,.75],[91,92,.75],[97,98,.75],[119,120,.7],[121,124,.6]])if(within(f,a,b))speed*=v;
 for(const [a,b,v] of [[69,72,50],[75,78,50],[81,84,45],[87,90,40],[91,94,45],[99,102,40],[105,108,40],[111,114,35],[117,120,30],[127,130,30]])if(within(f,a,b))gold=v;
 for(const [a,b,v] of [[65,66,.5],[85,86,.3],[101,102,.4],[109,110,.4]])if(within(f,a,b))rainbow=v;
 if(within(f,115,116))goldOre=.5;if(within(f,123,126))prism=-15;
 if(within(f,103,106)||within(f,129,132))portal=.4;
 return {speed,gold,rainbow,goldOre,prism,portal};
}
// World factors supplied or inferred only from source candidate. A capped
// exported chance cannot be inverted, so don't claim precise cross-floor rates.
function normalize(stats,opts){
 const f=check(stats.current_floor,'export floor');
 if(!Number.isInteger(f)||f<1||f>132)throw Error('Export floor outside database');
 const w3=opts.world3Factor??.7,w4=opts.world4Factor;
 if(f>=103||opts.highestFloor>102){if(!(w4>0&&w4<=1))throw Error('World 4 speed factor required');}
 const mod=modifiers(f,w3,w4??1);
 if(mod.gold<100&&stats.golden_floor_chance>=mod.gold&&opts.uncappedGoldenChance===undefined)throw Error('Exported floor caps Golden Floor chance; enter uncapped chance or export from an uncapped floor');
 // Floors AP uses a multiplicative portal chance modifier, not a cap.
 return {...stats,game_speed_multi:check(stats.game_speed_multi,'game speed')/mod.speed,
  golden_floor_chance:opts.uncappedGoldenChance??stats.golden_floor_chance,
  rainbow_floor_multi:check(stats.rainbow_floor_multi,'rainbow floor multiplier')/mod.rainbow,
  golden_ore_multi:check(stats.golden_ore_multi,'golden ore multiplier')/mod.goldOre,
  prismatic_floor_chance:check(stats.prismatic_floor_chance,'prismatic floor chance')-mod.prism,
  void_portal_chance:opts.uncappedPortalChance??(typeof stats.void_portal_chance==='number'?stats.void_portal_chance/mod.portal:undefined),
  golden_floor_multi:opts.goldenFloorMultiplier??stats.golden_floor_multi};
}
function floorStats(base,f,opts){
 const m=modifiers(f,opts.world3Factor??.7,opts.world4Factor??1);
 return {...base,game_speed_multi:base.game_speed_multi*m.speed,golden_floor_chance:Math.min(base.golden_floor_chance,m.gold),
 rainbow_floor_multi:base.rainbow_floor_multi*m.rainbow,golden_ore_multi:base.golden_ore_multi*m.goldOre,
 prismatic_floor_chance:Math.max(0,base.prismatic_floor_chance+m.prism),void_portal_chance:base.void_portal_chance*m.portal};
}
export function portalShares(ores,s,enabled){
 const out={};const add=(id,v)=>out[id]=(out[id]??0)+v;
 if(!enabled){for(const o of ores)add(o.id,o.share);return out;}
 const p=prob(s,'void_portal_chance');
 // C05 Floors K:M and named EMBIN: rare tier rolls nested inside
 // the preceding tier, not independent unconditional multipliers.
 const nested=ev(prob(s,'golden_void_portal_chance'),check(s.golden_void_portal_multi,'golden portal multiplier')*
 ev(prob(s,'rainbow_void_portal_chance'),check(s.rainbow_void_portal_multi,'rainbow portal multiplier')*
 ev(prob(s,'galactic_void_portal_chance'),check(s.galactic_void_portal_multi,'galactic portal multiplier'))));
 const multi=check(s.void_portal_base_multi,'portal base')*check(s.void_portal_multi,'portal multiplier')*nested;
 for(const o of ores){add(o.id,o.share*(1-p));for(let i=1;i<=o.id;i++)add(i,o.share*p*multi/o.id);}
 return out;
}
export function buildFloorScenarios(stats,opts){
 if(!opts?.allowCandidate)throw Error('Confirm scenario assumptions');
 const max=worldMax[stats.worlds_unlocked];if(!max)throw Error('Unknown unlocked world');
 const high=check(opts.highestFloor,'highest unlocked floor');if(!Number.isInteger(high)||high<stats.current_floor||high>max)throw Error('Highest floor must be within unlocked world and at least export floor');
 const limit=opts.includePotential?max:high,base=normalize(stats,{...opts,highestFloor:limit}),out=[];
 for(const f of floorCatalog.filter(f=>f.floor<=limit)){
  const s=floorStats(base,f.floor,opts);
  const efficiency=opts.efficiencies?.[f.floor]??opts.defaultEfficiency;
  if(efficiency===undefined)throw Error('Choose a clearing assumption');
  const enabled=opts.voidMode===true;
  const shares=portalShares(f.ores,s,enabled);
  const total=inferOreRate(s,{oreShare:1,oreCardMultiplier:1,clearEfficiency:efficiency,allowCandidate:true}).orePerRealHour;
  const oreRates={},barRates={};
  for(const [id,share] of Object.entries(shares)){
   const ore=oreCatalog[Number(id)-1],card=opts.cards?.[ore.name];
   const oreCard=card?.ore??(opts.ignoreUnknownCards?1:undefined),barCard=card?.bar??(opts.ignoreUnknownCards?1:undefined);
   const rate=total*share*check(oreCard,ore.name+' ore card multiplier');
   oreRates[ore.name]=rate;
   barRates[ore.name+' bars']=rate*craftYield(s,ore.baseCost,barCard,{allowCandidate:true,rounding:opts.rounding??'floor'}).barsPerOre;
  }
  const rates=Object.fromEntries(modes.map(m=>[m,Object.fromEntries(Object.entries(barRates).map(([k,v])=>[k,v*(m==='offline'?(opts.offlineFactor??.92):1)]))]));
  out.push({id:'floor-'+f.floor,floor:f.floor,world:f.world,oreRates,barRates,rates,efficiency,voidEnabled:enabled});
 }
 return {scenarios:out.filter(f=>f.floor<=high),potentialScenarios:out.filter(f=>f.floor>high),highestFloor:high,potentialFloorMax:max,unreached:floorCatalog.filter(f=>f.floor>high&&f.floor<=max).map(f=>f.floor)};
}
