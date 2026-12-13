// Community-source candidate: https://gameutils.app/idle-obelisk-miner/glossary
// Use on the exported floor only unless target-floor stats are normalized by caller.
// No measured farming rates required for an assumed capped clear scenario.
import {craftYield} from './production-model.js';
const nonnegative=(v,label)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing or invalid '+label);return v;};
const fraction=(v,label)=>{nonnegative(v,label);if(v>1)throw Error(label+' must be a fraction 0–1');return v;};
const chance=(stats,k)=>Math.min(1,nonnegative(stats[k],k)/100);
const multi=(stats,k)=>nonnegative(stats[k],k);
const roll=(p,m)=>1+p*(m-1);
export function inferOreRate(stats,{oreShare,oreCardMultiplier,clearEfficiency,allowCandidate=false}={}){
 if(allowCandidate!==true)throw Error('Confirm source-candidate assumptions');
 if(!stats||typeof stats!=='object')throw Error('Missing export stats');
 const share=fraction(oreShare,'ore share'),card=nonnegative(oreCardMultiplier,'ore card multiplier');
 // 1 = screen clears at the reported game-time cap. A lower fraction is
 // a scenario assumption, not a physics-derived clear-rate prediction.
 const efficiency=fraction(clearEfficiency,'clear efficiency');
 const speed=multi(stats,'game_speed_multi'),nodes=multi(stats,'ores_per_screen');
 const clearsPerRealHour=60*48*speed*efficiency;
 const triple=roll(chance(stats,'multi_rock_chance'),3);
 const goldenFloor=roll(chance(stats,'golden_floor_chance'),multi(stats,'golden_floor_multi'));
 const prismatic=roll(chance(stats,'prismatic_floor_chance'),multi(stats,'prismatic_floor_multi'));
 const galactic=roll(chance(stats,'galactic_floor_chance'),multi(stats,'galactic_floor_multi')*prismatic);
 const rainbow=roll(chance(stats,'rainbow_floor_chance'),multi(stats,'rainbow_floor_multi')*galactic);
 const goldenOre=roll(chance(stats,'golden_ore_chance'),multi(stats,'golden_ore_multi'));
 const rainbowOre=roll(chance(stats,'rainbow_ore_chance'),multi(stats,'rainbow_ore_multi'));
 const expectedOrePerClear=nodes*share*multi(stats,'ore_income_multi')*triple*goldenFloor*rainbow*goldenOre*rainbowOre*card;
 // The export can contain temporary buffs and floor-specific modifiers.
 // Do not multiply game speed or all_floor_multipliers a second time.
 const orePerRealHour=clearsPerRealHour*expectedOrePerClear;
 nonnegative(orePerRealHour,'ore/hour');
 return {clearsPerRealHour,expectedOrePerClear,orePerRealHour,
  factors:{triple,goldenFloor,rainbow,galactic,prismatic,goldenOre,rainbowOre},
  status:'community-candidate; fixed exported-floor stats and buff state; ordinary mining only'};
}
export function inferBarEquivalentRate(stats,{baseCost,barCardMultiplier,...oreOptions}={}){
 const mining=inferOreRate(stats,oreOptions);
 const craft=craftYield(stats,baseCost,barCardMultiplier,{allowCandidate:oreOptions.allowCandidate});
 return {...mining,craft,barEquivalentPerRealHour:nonnegative(mining.orePerRealHour*craft.barsPerOre,'bar-equivalent/hour')};
}
// Multiple resources from ONE activity are simultaneous, but alternative floor
// strategies cannot run concurrently. This is the constant-rate lower bound
// for one activity, before schedule/active-only purchase constraints.
export function simultaneousAcquisitionHours(costs,balances,rates){
 let hours=0;
 for(const [key,cost] of Object.entries(costs)){
  const deficit=Math.max(0,nonnegative(cost,'cost '+key)-nonnegative(balances[key],'balance '+key));
  if(deficit===0)continue;
  const rate=nonnegative(rates[key],'rate '+key);
  if(rate===0)return Infinity;
  hours=Math.max(hours,deficit/rate);
 }
 return hours;
}
