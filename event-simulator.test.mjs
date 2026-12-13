import assert from 'node:assert/strict';
import {compareEventPlans} from './event-search.js';
import {sliceCatalog,validateCatalog,workshopPrices} from './simulation-catalog.js';
import {createSliceSimulator} from './event-simulator.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),a+' != '+b);
const keys=sliceCatalog.resources.map(x=>x.id),wallet=Object.fromEntries(keys.map(k=>[k,0]));
const craftStats={bar_craft_cost_multi:1,free_craft_chance:0,bar_output_multi:1,double_craft_chance:0,triple_craft_chance:0,craft_5x_chance:0,craft_10x_chance:0,craft_20x_chance:0,craft_100x_chance:0};
const rates=(n)=>({minDamage:0,status:'synthetic',active:{orePerGameHour:n},unattended:{orePerGameHour:n/2},offline:{orePerGameHour:n}});
const profiles=Object.fromEntries([15,16,17,18].map(f=>[f,[rates(1000),{...rates(1200),minDamage:103}]]));
const config={allowCandidate:true,schedule:{active:24,unattended:0},gameSpeed:1,founder:false,transmuterEnabled:false,mineWhileCrafting:false,secondsPerPaidCraft:0,floorSwitchSeconds:0,purchaseSeconds:0,workshopCap:20,workshopLevel:0,workshopUnlocked:true,pickaxeDamage:100,priceVariant:'wiki-floor',craftRounding:'floor',accessibleFloors:[15,16,17,18],floor:16,balances:wallet,craftStats,barCards:{'Topaz.bar':1,'Obsidian.bar':1,'Demonite.bar':1},equalExpectedOreYield:true,profiles,rawExport:{unknown:42}};
assert.equal(validateCatalog(sliceCatalog),true);
assert.throws(()=>validateCatalog({...sliceCatalog,rules:[{id:'cycle',inputs:['pickaxeDamage'],output:'pickaxeDamage'}]}));
assert.deepEqual(workshopPrices(0,20,'wiki-floor'),{'Topaz.bar':60,'Obsidian.bar':50,'Demonite.bar':40});
assert.deepEqual(workshopPrices(1,20,'wiki-floor'),{'Topaz.bar':78,'Obsidian.bar':65,'Demonite.bar':52});
assert.ok(JSON.stringify(workshopPrices(3,20,'wiki-floor'))!==JSON.stringify(workshopPrices(3,20,'workbook-cumulative-round')));
const e=createSliceSimulator(config),s=e.initial;
assert.equal(e.evidence.rawExport.unknown,42);
const actions=[{type:'wait',hours:1.44},{type:'craft',recipe:'craft.Topaz',paidCrafts:60},{type:'craft',recipe:'craft.Obsidian',paidCrafts:50},{type:'switch',floor:18},{type:'wait',hours:1.12},{type:'craft',recipe:'craft.Demonite',paidCrafts:40},{type:'purchase'}];
const r=e.replay(actions),a=r.state;
close(r.trace[0].balances['Topaz.ore'],720);close(r.trace[0].balances['Obsidian.ore'],720);assert.equal(r.trace[0].balances['Topaz.bar'],0);
close(r.trace[1].balances['Topaz.ore'],0);close(r.trace[1].balances['Topaz.bar'],60);close(r.trace[2].balances['Obsidian.ore'],70);
close(a.elapsedHours,2.56);close(a.balances['Obsidian.ore'],630);close(a.balances['Demonite.ore'],0);for(const k of keys.filter(k=>k.endsWith('.bar')))close(a.balances[k],0);
close(a.pickaxeDamage,103);assert.equal(a.workshopLevel,1);close(e.production(a).rates['Demonite.ore'],600);assert.equal(e.production(s).rates['Topaz.ore'],500);
assert.deepEqual(e.replay(actions).state,a);assert.deepEqual(s.balances,wallet);assert.ok(Object.isFrozen(a.balances));
assert.throws(()=>e.purchase(s));assert.throws(()=>e.craft(s,'craft.Topaz',1));assert.throws(()=>e.switchFloor(s,19));assert.throws(()=>e.craft(s,'craft.Topaz',.5));
const b=e.replay([{type:'switch',floor:16},{type:'wait',hours:1.56},{type:'craft',recipe:'craft.Topaz',paidCrafts:78},{type:'craft',recipe:'craft.Obsidian',paidCrafts:65},{type:'switch',floor:18},{type:'wait',hours:52*14/600},{type:'craft',recipe:'craft.Demonite',paidCrafts:52},{type:'purchase'}],a).state;
close(b.pickaxeDamage,106);assert.equal(b.workshopLevel,2);for(const v of Object.values(b.balances))assert.ok(v>=0);
const daily=createSliceSimulator({...config,schedule:{active:2,unattended:2},gameSpeed:2});
const d=daily.advance(daily.initial,24);close(d.balances['Topaz.ore'],8520);close(d.balances['Topaz.bar'],0);close(d.offlineUsed,0);
const split=daily.advance(daily.advance(daily.initial,8),16);close(split.balances['Topaz.ore'],d.balances['Topaz.ore']);
const o=daily.advance(daily.initial,4);assert.equal(daily.production(o).mode,'offline');assert.throws(()=>daily.switchFloor(o,18));assert.throws(()=>daily.craft(o,'craft.Topaz',1));
const capEvent=daily.step(o,20);assert.equal(capEvent.event,'offline-cap');close(capEvent.state.elapsedHours,10);close(daily.production(capEvent.state).rates['Topaz.ore'],0);
const day2=daily.advance(d,24);close(day2.balances['Topaz.ore'],2*d.balances['Topaz.ore']);
const started=createSliceSimulator({...config,schedule:{active:2,unattended:2,startHour:6},gameSpeed:2,initialOfflineGameHours:4});
close(started.advance(started.initial,4).balances['Topaz.ore'],3680);
assert.throws(()=>createSliceSimulator({...config,schedule:{active:2,unattended:2,startHour:6}}));
const allOff=createSliceSimulator({...config,schedule:{active:0,unattended:0},initialOfflineGameHours:0});
close(allOff.advance(allOff.initial,48).balances['Topaz.ore'],5520);
const withTime=createSliceSimulator({...config,secondsPerPaidCraft:36,balances:{...wallet,'Topaz.ore':120},schedule:{active:1,unattended:1}});
const timed=withTime.craft(withTime.initial,'craft.Topaz',10);close(timed.elapsedHours,.1);close(timed.balances['Topaz.bar'],10);close(timed.balances['Topaz.ore'],0);
assert.throws(()=>withTime.craft(withTime.advance(withTime.initial,.95),'craft.Topaz',10));
const target=e.step(s,3,{target:{'Topaz.ore':100}});assert.equal(target.event,'target');close(target.state.elapsedHours,.2);
assert.throws(()=>createSliceSimulator({...config,balances:{}}));assert.throws(()=>createSliceSimulator({...config,priceVariant:undefined}));assert.throws(()=>createSliceSimulator({...config,profiles:{}}));assert.throws(()=>createSliceSimulator({...config,founder:undefined}));
const locked=createSliceSimulator({...config,workshopUnlocked:false});assert.equal(locked.quote(locked.initial),null);

// Direct bars are not a second conversion of ore; offline penalties stack.
const directRows=Object.fromEntries([15,16,17,18].map(f=>[f,profiles[f].map(r=>({...r,...Object.fromEntries(['active','unattended','offline'].map(m=>[m,{...r[m],transmuterBars:{'Topaz.bar':10,'Obsidian.bar':0,'Demonite.bar':0}}]))}))]));
const direct=createSliceSimulator({...config,profiles:directRows,transmuterEnabled:true,schedule:{active:2,unattended:2},gameSpeed:2});
const dr=direct.advance(direct.initial,24);
close(dr.balances['Topaz.bar'],80+12*10*.92**2);
close(dr.balances['Topaz.ore'],8520);
assert.throws(()=>createSliceSimulator({...config,transmuterEnabled:true}));
const founder=createSliceSimulator({...config,schedule:{active:2,unattended:2},gameSpeed:2,founder:true});
close(founder.advance(founder.initial,24).balances['Topaz.ore'],14040);
const fractional=createSliceSimulator({...config,schedule:{active:1.1,unattended:2.2,startHour:.3}});
const boundary=fractional.step(fractional.initial,5);
assert.equal(boundary.event,'schedule-boundary');assert.equal(fractional.production(boundary.state).mode,'unattended');
const boundary2=fractional.step(boundary.state,5);
assert.equal(fractional.production(boundary2.state).mode,'offline');
const f1=fractional.advance(fractional.initial,48.4),f2=fractional.advance(fractional.advance(fractional.initial,12.35),36.05);
close(f1.balances['Topaz.ore'],f2.balances['Topaz.ore']);
assert.ok(Object.isFrozen(sliceCatalog.floors[0].shares));
const capped=createSliceSimulator({...config,workshopLevel:20});assert.equal(capped.quote(capped.initial),null);

const p2proc={chance:0,multiplier:1};
const calculated={allowCandidate:true,targeting:'serial-single-node',otherDamageSources:'disabled',healthVariant:'displayed-includes-modifiers',bound:'upper-time',nodes:10,attacksPerGameSecond:10,clearOverheadSeconds:0,clearCapPerGameMinute:60,tripleChance:0,floorProcs:{golden:p2proc,rainbow:p2proc,galactic:p2proc,prismatic:p2proc},goldenOre:p2proc,rainbowOre:p2proc,oreIncomeMultiplier:2,oreCards:{Topaz:1,Obsidian:1},armorByOre:{Topaz:0,Obsidian:0},tiers:[p2proc,p2proc,p2proc,p2proc]};
const calcSim=createSliceSimulator({...config,pickaxeDamage:5700,accessibleFloors:[16],profiles:undefined,calculatedMining:{16:calculated},equalExpectedOreYield:false,balances:{...wallet,'Topaz.bar':60,'Obsidian.bar':50,'Demonite.bar':40}});
const before=calcSim.production(calcSim.initial).rates['Topaz.ore'];
const after=calcSim.purchase(calcSim.initial);
assert.ok(calcSim.production(after).rates['Topaz.ore']>before);
assert.equal(calcSim.production(after).profileStatus,'provisional-calculated-serial');
close(after.pickaxeDamage,5871);
const mixedSim=createSliceSimulator({...config,pickaxeDamage:5700,accessibleFloors:[16],calculatedMining:{16:calculated},schedule:{active:1,unattended:1}});
assert.equal(mixedSim.production(mixedSim.advance(mixedSim.initial,1)).profileStatus,'synthetic');
const almost=createSliceSimulator({...config,gameSpeed:1.17,schedule:{active:1,unattended:0}});
const capExact=almost.step(almost.advance(almost.initial,1),23);
assert.equal(capExact.event,'offline-cap');assert.equal(capExact.state.offlineUsed,12);


assert.throws(()=>createSliceSimulator({...config,calculatedMining:{16:calculated},transmuterEnabled:true}));
const longStart=Date.now();
const long=mixedSim.advance(mixedSim.initial,24*365);
assert.equal(long.elapsedHours,24*365);assert.ok(Number.isFinite(long.balances['Topaz.ore']));
console.log('365-day event advance (ms):',Date.now()-longStart);
console.log('Event simulator P1/P2 fixture passed');

const supportModes=['active','unattended','offline'],sv=v=>Object.fromEntries(supportModes.map(m=>[m,v]));
const supportConfig={allowCandidate:true,chargeModel:'fluid-expected',fixedGrades:true,rechargeMultiplier:1,autoUnlocked:true,droneSlots:1,fuelDurationMultiplier:1,fuelBurnFactorByFloor:{16:1},cherryCharges:0,
 bombs:{transmuter:{unlocked:true,charges:2.4,capacity:20,freeChance:0,rechargeEnabled:sv(true),autoPerGameHour:sv(28.8)}},
 drones:{midas:{unlocked:true,equipped:true,grade:0,fuelSeconds:600}},
 generator:{enabled:false,capacity:100,coal:100,gems:10,fuelItems:1,coalPerGameHour:0,runs:sv(false),hephaestusDiscount:false}};
const jointRows=[];
for(const mode of supportModes)for(const powered of [[],['midas']])for(const fire of [14.4,28.8]){
 const ore=(fire===28.8?240:120)+(powered.length?60:0);
 jointRows.push({mode,equipped:['midas'],powered,fireRates:{transmuter:fire},minDamage:0,status:'synthetic',prePenaltyRates:{...wallet,'Topaz.ore':ore,'Topaz.bar':fire===28.8?24:12}});
}
const jointSim=createSliceSimulator({...config,accessibleFloors:[16],profiles:undefined,equalExpectedOreYield:false,transmuterEnabled:true,support:supportConfig,jointProfiles:{16:jointRows},supportActionSeconds:0});
const js0=jointSim.initial;
const je=jointSim.step(js0,1);assert.equal(je.event,'support-boundary');close(je.state.elapsedHours,1/6);close(je.state.support.charges.transmuter,0);close(je.state.support.drones.midas.fuelSeconds,0);
const js1=jointSim.advance(js0,1);close(js1.balances['Topaz.ore'],150);close(js1.balances['Topaz.bar'],14);close(js1.support.charges.transmuter,0);
const js2=jointSim.replay([{type:'wait',hours:1},{type:'makeFuel',count:1},{type:'refuel',id:'midas',count:1}]).state;
assert.equal(js2.support.coal,50);assert.equal(js2.support.gems,5);assert.equal(js2.support.fuelItems,1);assert.equal(js2.support.drones.midas.fuelSeconds,200);
assert.deepEqual(jointSim.replay([{type:'wait',hours:1}]).state,js1);
const joff=createSliceSimulator({...config,accessibleFloors:[16],profiles:undefined,schedule:{active:0,unattended:0},initialOfflineGameHours:0,gameSpeed:2,transmuterEnabled:true,support:supportConfig,jointProfiles:{16:jointRows},supportActionSeconds:0});
const jo=joff.advance(joff.initial,24);
close(jo.balances['Topaz.ore'],(.16666666666666666*300+(12-1/6)*120)*.92);
close(jo.balances['Topaz.bar'],(1/6*24+(12-1/6)*12)*.92**2);
assert.equal(jo.support.drones.midas.fuelSeconds,0);assert.throws(()=>joff.supportAction(jo,'makeFuel',{count:1}));
assert.throws(()=>createSliceSimulator({...config,accessibleFloors:[16],calculatedMining:{16:calculated},transmuterEnabled:true,support:supportConfig,jointProfiles:{16:jointRows},supportActionSeconds:0}));

console.log('P3 joint simulator integration passed');

const investConfig={...supportConfig,bombs:{},drones:{midas:{unlocked:true,equipped:true,grade:0,fuelSeconds:0}},fuelDurationMultiplier:36};
const investRows=[{mode:'active',equipped:['midas'],powered:[],fireRates:{},minDamage:0,status:'synthetic',prePenaltyRates:{...wallet,'Topaz.ore':100}},{mode:'active',equipped:['midas'],powered:['midas'],fireRates:{},minDamage:0,status:'synthetic',prePenaltyRates:{...wallet,'Topaz.ore':200}}];
const investSim=createSliceSimulator({...config,accessibleFloors:[16],profiles:undefined,support:investConfig,jointProfiles:{16:investRows},supportActionSeconds:0});
const goal=s=>s.balances['Topaz.ore']>=100,remaining=s=>Math.max(0,100-s.balances['Topaz.ore']);
const macro=[{id:'wait-hour',events:[{type:'wait',hours:1}]},{id:'wait-half',events:[{type:'wait',hours:.5}]},{id:'invest',events:[{type:'refuel',id:'midas',count:1}]}];
const compared=compareEventPlans({sim:investSim,macros:macro,goal,remaining,depth:2,beamWidth:10});
close(compared.greedy.elapsedHours,1);close(compared.beam.elapsedHours,.5);assert.equal(compared.best.commands[0].type,'refuel');assert.equal(investSim.replay(compared.best.commands).state.balances['Topaz.ore'],100);
const savingSim=createSliceSimulator({...config,balances:{...wallet,'Topaz.bar':60,'Obsidian.bar':50,'Demonite.bar':40,'Topaz.ore':480}});
const saving=compareEventPlans({sim:savingSim,macros:[{id:'buy',events:[{type:'purchase'}]},{id:'craft',events:[{type:'craft',recipe:'craft.Topaz',paidCrafts:40}]}],goal:s=>s.balances['Topaz.bar']>=100,remaining:s=>Math.max(0,100-s.balances['Topaz.bar']),depth:2});
assert.equal(saving.best.commands.length,1);assert.equal(saving.best.commands[0].type,'craft');assert.equal(savingSim.replay(saving.best.commands).state.workshopLevel,0);
const limited=compareEventPlans({sim:investSim,macros:macro,goal,remaining,depth:2,maxTransitions:1});
assert.equal(limited.beam.truncated,true);
console.log('P3 bounded replay search passed');
