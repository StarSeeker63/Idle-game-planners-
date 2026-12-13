// Source candidates: Game Utilities glossary and ore/bar income; recovered F02/F03.
// Craft proc independence and free craft EV corroborated by wiki Craft revision 29052.
// Existing candidate gate, cost rounding, exported percent clamp and bar-output multiplier remain unchanged.
import {wikiCraftProcYield} from './wiki-mechanics.js';
import {validateSchedule,accumulateResources,purchaseAfterWait} from './optimizer-core.js';
export const recipes={
 'Runite':{base:9,floors:'7–10'},'Amethyst':{base:11,floors:'11–14'},
 'Topaz':{base:12,floors:'13–16'},'Obsidian':{base:13,floors:'15–18'},
 'Demonite':{base:14,floors:'17–18'},'Earth-C-137':{base:28,floors:'25–28'},
 'Blasphemite':{base:42,floors:'31–34'}
};
const modes=['active','unattended','offline'];
function n(v,label){if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing or invalid '+label);return v;}
export function craftYield(stats,baseCost,card,{allowCandidate=false,rounding='floor'}={}){
 if(!allowCandidate)throw Error('Confirm calculator assumptions');
 if(n(baseCost,'base recipe cost')===0||!Number.isInteger(baseCost))throw Error('Base recipe cost must be a positive integer');
 if(!['floor','nearest'].includes(rounding))throw Error('Unknown craft rounding rule');
 const cost=Math.max(1,(rounding==='nearest'?Math.round:Math.floor)(baseCost*n(stats.bar_craft_cost_multi,'craft cost multiplier')));
 const free=n(stats.free_craft_chance,'free craft chance')/100;
 if(free>=1)throw Error('Free craft chance must be below 100%');
 const chances={};
 for(const [field,m] of [['double_craft_chance',2],['triple_craft_chance',3],['craft_5x_chance',5],['craft_10x_chance',10],['craft_20x_chance',20],['craft_100x_chance',100]]){
  chances[m]=Math.min(1,n(stats[field],field)/100);
 }
 const barsPerPaidCraft=wikiCraftProcYield(chances,free)*n(stats.bar_output_multi,'bar output multiplier')*n(card,'bar card multiplier');
 if(!Number.isFinite(barsPerPaidCraft)||barsPerPaidCraft<=0)throw Error('Invalid expected craft output');
 return {cost,barsPerPaidCraft,barsPerOre:barsPerPaidCraft/cost};
}
// Real-minute clears and average target ore per clear (already includes relevant
// floor/ore/rock/card/bomb effects). No duplicate multiplication of exported stats.
export function projectFloor({stats,baseCost,card,profile,schedule,horizon,stock,goal,allowCandidate=false}){
 const d=validateSchedule(schedule),craft=craftYield(stats,baseCost,card,{allowCandidate});
 n(horizon,'horizon');n(stock,'bar balance');n(goal,'bar target');
 const rates={},oreRates={};
 for(const m of modes){
  const p=profile[m];
  if(d[m]===0){oreRates[m]=0;rates[m]={bars:0};continue;}
  if(!p)throw Error('Missing '+m+' profile');
  const ore=60*n(p.clears,'real clears/min ('+m+')')*n(p.orePerClear,'net target ore/clear ('+m+')')+n(p.voidOre,'extra Void ore/hour ('+m+')');
  oreRates[m]=n(ore,'ore/hour');
  rates[m]={bars:n(ore*craft.barsPerOre+n(p.directBars,'direct Transmuter bars/hour ('+m+')'),'bar-equivalent/hour')};
 }
 const state={elapsedHours:0,resources:{bars:stock},rates};
 const final=accumulateResources(state,horizon,schedule);
 const action={activeOnly:true,costs:{bars:goal},apply:s=>s};
 const purchase=purchaseAfterWait(state,action,schedule);
 const totalOre=modes.reduce((sum,m)=>sum+oreRates[m]*d[m],0);
 return {craft,oreRates,barRates:Object.fromEntries(modes.map(m=>[m,rates[m].bars])),dailyOre:totalOre,expectedBars:final.resources.bars-stock,eta:stock>=goal?0:purchase?.elapsedHours??Infinity};
}
