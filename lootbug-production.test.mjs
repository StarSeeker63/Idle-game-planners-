import assert from 'node:assert/strict';
import {test} from 'node:test';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {planAutomatically} from './autonomous-planner.js';
const near=(a,b)=>assert.ok(typeof a==='number'&&Math.abs(a-b)<1e-10*Math.max(1,Math.abs(b)),a+' != '+b);
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
const all=v=>({active:v,unattended:v,offline:v});
const curr={Gems:0,'Item chests':0,'Relic chests':0};
const rewards={cherryUnlocked:false,cherryWeight:0,stoneResearch:false,telescopeUnlocked:false,permanentAutoCatch:0,obeliskLevel:1,fishingUnlocked:false,archaeologyUnlocked:false};
const lootbugs={model:'discrete-expected-bank',bankPolicy:'stop-at-cap-reset',temporaryEffects:'excluded',purchasePolicy:'free-and-golden-only',bankCap:3,banked:0,progress:0,spawnMultiplierByFloor:{16:1},tripleChance:0,goldenChance:0,lootMultiplier:1,bankingEnabled:all(true),claimSeconds:0,rewards};
const base={...cfg,accessibleFloors:[16],resourceScope:[...cfg.resourceScope,...Object.keys(curr)],balances:{...cfg.balances,...curr},currencyRates:all(curr),workshopUnlocked:false,lootbugs};
test('lootbugs bank on 20 game minute cycles and are credited only on active claim',()=>{
 const sim=createSliceSimulator(base);
 const half=sim.advance(sim.initial,1/6);near(half.lootbugs.banked,0);near(half.lootbugs.progress,.5);
 const one=sim.advance(half,1/6);near(one.lootbugs.banked,1);near(one.balances.Gems,0);
 const capped=sim.advance(one,10);near(capped.lootbugs.banked,4);near(capped.lootbugs.progress,0);
 const claimed=sim.claimLootbugs(capped);near(claimed.lootbugs.banked,0);
 near(claimed.balances.Gems,2.4);near(claimed.balances['Item chests'],1.4);near(claimed.balances['Relic chests'],.2);
 near(sim.initial.balances.Gems,0);
});
test('triple cap, weighted golden rewards and fractional loot do not turn discarded buffs into gems',()=>{
 const sim=createSliceSimulator({...base,lootbugs:{...lootbugs,banked:3,tripleChance:1.5,goldenChance:.5,lootMultiplier:2}});
 const result=sim.claimLootbugs(sim.initial);
 // Free pool=100. Golden additional pool=79 (18+10+24+24+3).
 near(result.balances.Gems,3.6);
 near(result.balances['Item chests'],2.1+3*3*18/79);
 near(result.balances['Relic chests'],.3+3*10/79);
 const next=sim.advance(result,1/3);near(next.lootbugs.banked,3);
});
test('late-game gates and 75% permanent auto-catch change the reward denominators',()=>{
 const c={...lootbugs,banked:1,goldenChance:1,rewards:{cherryUnlocked:true,cherryWeight:0,stoneResearch:true,telescopeUnlocked:true,permanentAutoCatch:.75,obeliskLevel:37,fishingUnlocked:true,archaeologyUnlocked:true}};
 const sim=createSliceSimulator({...base,lootbugs:c});const w=sim.claimLootbugs(sim.initial).balances;
 // free total=146; paid total=140.
 near(w.Gems,60/146);near(w['Item chests'],35/146+42/140);near(w['Relic chests'],5/146+10/140);
});
test('offline cap and schedule preserve banking without silently claiming rewards',()=>{
 const sim=createSliceSimulator({...base,schedule:{active:0,unattended:0},gameSpeed:2,initialOfflineGameHours:11.5,lootbugs:{...lootbugs,bankCap:100}});
 const end=sim.advance(sim.initial,24);near(end.lootbugs.banked,1);near(end.lootbugs.progress,.5);near(end.balances.Gems,0);
 assert.throws(()=>sim.claimLootbugs(end),/active/i);
 const no= createSliceSimulator({...base,lootbugs:{...lootbugs,bankingEnabled:{active:false,unattended:false,offline:false}}});
 near(no.advance(no.initial,2).lootbugs.banked,0);
});
test('automatic goal discovery waits and claims the bank, replay preserves wallet',()=>{
 const sim=createSliceSimulator({...base,lootbugs:{...lootbugs,claimSeconds:36}});
 const plan=planAutomatically({sim,goal:{kind:'resource',resource:'Gems',target:.6},depth:4,beamWidth:10,horizonHours:2});
 assert.equal(plan.status,'goal-reached');near(plan.best.elapsedHours,1/3+.01);assert.equal(plan.best.commands.at(-1).type,'claimLootbugs');
 near(sim.replay(plan.best.commands).state.balances.Gems,.6);
});
test('reject unknown or overlapping lootbug assumptions',()=>{
 assert.throws(()=>createSliceSimulator({...base,lootbugs:{...lootbugs,spawnMultiplierByFloor:{}}}),/spawn multiplier/i);
 assert.throws(()=>createSliceSimulator({...base,lootbugs:{...lootbugs,rewards:{...rewards,cherryWeight:20}}}),/cherry/i);
 assert.throws(()=>createSliceSimulator({...base,currencyRates:all({...curr,Gems:1})}),/exclude.*lootbug/i);
});
test('support-owned gems receive lootbug rewards only once alongside freebie bank',()=>{
 const other={'Item chests':0,'Relic chests':0,'Skill bits':0};
 const support={allowCandidate:true,chargeModel:'fluid-expected',fixedGrades:true,rechargeMultiplier:1,autoUnlocked:false,droneSlots:0,fuelDurationMultiplier:1,fuelBurnFactorByFloor:{16:1},cherryCharges:0,bombs:{},drones:{},generator:{enabled:false,capacity:50,coal:50,gems:0,fuelItems:0,coalPerGameHour:0,runs:all(false),hephaestusDiscount:false}};
 const passive={allowCandidate:true,bankPolicy:'stop-at-cap-reset',extraRewardProcs:'disabled',jointRewardPolicy:'passive-exclusive',bankCap:2,banked:1,cooldownGameSeconds:600,progressGameSeconds:0,bankingEnabled:all(false),gemsPerClaim:4,relicChance:0,bonusRelicChance:0,skillBitChance:0,offlineChests:false,chronokeeper:false,claimSeconds:0};
 const row={mode:'active',equipped:[],powered:[],fireRates:{},minDamage:0,status:'synthetic',prePenaltyRates:{...cfg.balances,...other}};
 const sim=createSliceSimulator({...base,resourceScope:[...cfg.resourceScope,...Object.keys(other)],balances:{...cfg.balances,...other},support,passive,profiles:undefined,jointProfiles:{16:[row]},supportActionSeconds:0,lootbugs:{...lootbugs,banked:2}});
 const end=sim.replay([{type:'claimFreebies'},{type:'claimLootbugs'},{type:'makeFuel',count:1}]).state;
 near(sim.wallet(end).Gems,.2);near(sim.wallet(end).Fuel,1);near(end.balances['Item chests'],1.7);assert.equal(Object.hasOwn(end.balances,'Gems'),false);
});
