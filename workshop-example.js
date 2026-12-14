// Synthetic inputs for software testing only.
import {sliceCatalog} from './simulation-catalog.js';
const keys=sliceCatalog.resources.map(x=>x.id),wallet=Object.fromEntries(keys.map(k=>[k,0]));
const craftStats={bar_craft_cost_multi:1,free_craft_chance:0,bar_output_multi:1,double_craft_chance:0,triple_craft_chance:0,craft_5x_chance:0,craft_10x_chance:0,craft_20x_chance:0,craft_100x_chance:0};
const rates=(n)=>({minDamage:0,status:'synthetic',active:{orePerGameHour:n},unattended:{orePerGameHour:n/2},offline:{orePerGameHour:n}});
const profiles=Object.fromEntries([15,16,17,18].map(f=>[f,[rates(1000),{...rates(1200),minDamage:103}]]));
const config={allowCandidate:true,schedule:{active:24,unattended:0},gameSpeed:1,founder:false,transmuterEnabled:false,mineWhileCrafting:false,secondsPerPaidCraft:0,floorSwitchSeconds:0,purchaseSeconds:0,workshopCap:20,workshopLevel:0,workshopUnlocked:true,pickaxeDamage:100,priceVariant:'wiki-floor',craftRounding:'floor',accessibleFloors:[15,16,17,18],floor:16,balances:wallet,craftStats,barCards:{'Topaz.bar':1,'Obsidian.bar':1,'Demonite.bar':1},equalExpectedOreYield:true,profiles,rawExport:{unknown:42}};
const actions=[{type:'wait',hours:1.44},{type:'craft',recipe:'craft.Topaz',paidCrafts:60},{type:'craft',recipe:'craft.Obsidian',paidCrafts:50},{type:'switch',floor:18},{type:'wait',hours:1.12},{type:'craft',recipe:'craft.Demonite',paidCrafts:40},{type:'purchase'}];
export {config,actions};
