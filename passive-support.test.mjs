import assert from 'node:assert/strict';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {planAutomatically} from './autonomous-planner.js';
import {accountReadiness} from './account-prototype.js';
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario);
const all=v=>({active:v,unattended:v,offline:v}),curr={'Item chests':0,'Relic chests':0,'Skill bits':0};
const support={allowCandidate:true,chargeModel:'fluid-expected',fixedGrades:true,rechargeMultiplier:1,autoUnlocked:false,droneSlots:1,fuelDurationMultiplier:1,fuelBurnFactorByFloor:{16:1},cherryCharges:0,bombs:{},drones:{midas:{unlocked:true,equipped:true,grade:0,fuelSeconds:0}},generator:{enabled:false,capacity:100,coal:50,gems:0,fuelItems:0,coalPerGameHour:0,runs:all(false),hephaestusDiscount:false}};
const passive={allowCandidate:true,bankPolicy:'stop-at-cap-reset',extraRewardProcs:'disabled',jointRewardPolicy:'passive-exclusive',bankCap:2,banked:1,cooldownGameSeconds:600,progressGameSeconds:0,bankingEnabled:all(false),gemsPerClaim:5,relicChance:.1,bonusRelicChance:0,skillBitChance:.1,offlineChests:true,chronokeeper:false,offlineChestClock:'game-hour',claimSeconds:0};
const rows=['active','offline'].flatMap(mode=>[[],['midas']].map(powered=>({mode,equipped:['midas'],powered,fireRates:{},minDamage:0,status:'synthetic',prePenaltyRates:{...cfg.balances,...curr,'Topaz.ore':powered.length?200:100}})));
const base={...cfg,resourceScope:[...cfg.resourceScope,...Object.keys(curr)],balances:{...cfg.balances,...curr},accessibleFloors:[16],profiles:undefined,support,jointProfiles:{16:rows},supportActionSeconds:0,workshopUnlocked:false,passive};
const sim=createSliceSimulator(base);
assert.equal(sim.wallet(sim.initial).Gems,0);assert.equal(sim.initial.support.coal,50);
const claimed=sim.claimFreebies(sim.initial);assert.equal(sim.wallet(claimed).Gems,5);assert.equal(claimed.balances['Item chests'],1);assert.equal(claimed.balances['Relic chests'],.1);
assert.equal(Object.hasOwn(claimed.balances,'Gems'),false);assert.equal(sim.wallet(sim.initial).Gems,0);
const fueled=sim.replay([{type:'claimFreebies'},{type:'makeFuel',count:1},{type:'refuel',id:'midas',count:1}]).state;
assert.equal(sim.wallet(fueled).Gems,0);assert.equal(sim.wallet(fueled).Coal,0);assert.equal(sim.wallet(fueled).Fuel,0);assert.ok(fueled.support.drones.midas.fuelSeconds>0);assert.equal(sim.production(fueled).rates['Topaz.ore'],200);
const plan=planAutomatically({sim,goal:{kind:'resource',resource:'Fuel',target:1},depth:4,beamWidth:30,horizonHours:1});assert.equal(plan.status,'goal-reached');assert.equal(plan.best.elapsedHours,0);assert.deepEqual(plan.best.commands.map(e=>e.type),['claimFreebies','makeFuel']);
const reserved=planAutomatically({sim,goal:{kind:'resource',resource:'Fuel',target:1},depth:4,beamWidth:30,horizonHours:1,reserves:{Coal:1}});assert.notEqual(reserved.status,'goal-reached');
const gemSim=createSliceSimulator({...base,support:{...support,generator:{...support.generator,gems:245}},gemUpgrades:{allowCandidate:true,unlocked:true,buySeconds:0,upgrades:{freebieCap:{level:0,cap:2}}}});
const cap=gemSim.replay([{type:'claimFreebies'},{type:'buyGem',id:'freebieCap'}]).state;assert.equal(cap.passive.capacity,3);assert.equal(gemSim.wallet(cap).Gems,0);assert.equal(cap.balances['Item chests'],1);
const off=createSliceSimulator({...base,schedule:{active:0,unattended:0},initialOfflineGameHours:0,gameSpeed:2});
const ended=off.advance(off.initial,24);assert.ok(Math.abs(ended.balances['Item chests']-3.6)<1e-10);assert.ok(Math.abs(ended.balances['Relic chests']-1.2)<1e-10);assert.equal(off.wallet(ended).Gems,0);assert.throws(()=>off.claimFreebies(ended));
assert.throws(()=>createSliceSimulator({...base,passive:{...passive,jointRewardPolicy:undefined}}),/passive-exclusive/);
assert.throws(()=>createSliceSimulator({...base,jointProfiles:{16:rows.map(r=>({...r,prePenaltyRates:{...r.prePenaltyRates,'Item chests':1}}))}}),/exclude passive/);
assert.throws(()=>createSliceSimulator({...base,jointProfiles:{16:rows.map(r=>({...r,prePenaltyRates:{...r.prePenaltyRates,Gems:0}}))}}),/Duplicate support currency/);
const a=importAccount(f.exportData,{...f.accountOptions,balances:{...f.accountOptions.balances,...curr}});
assert.ok(accountReadiness(a,{...f.scenario,support},{kind:'resource',resource:'Gold',target:10}).missing.includes('Goal resource must be tracked'));
console.log('P5 shared passive/support Gem ownership, fuel, bank upgrades and offline accounting passed');
const packConfig={...base,resourceScope:[...base.resourceScope,'Skill points'],balances:{...base.balances,'Skill points':0},
 support:{...support,generator:{...support.generator,gems:120}},
 jointProfiles:{16:rows.map(r=>({...r,prePenaltyRates:{...r.prePenaltyRates,'Skill points':0}}))},
 skillPointPack:{available:true,seconds:1,maxPurchases:1}}
const shop=createSliceSimulator(packConfig)
const packGoal={kind:'resource',resource:'Skill points',target:1}
const packPlan=planAutomatically({sim:shop,goal:packGoal,depth:5,beamWidth:20,horizonHours:1})
assert.equal(packPlan.status,'goal-reached')
const paid=shop.replay(packPlan.best.commands).state
assert.equal(shop.wallet(paid).Gems,0)
assert.equal(paid.balances['Skill points'],1)
assert.equal(Object.hasOwn(paid.balances,'Gems'),false)
assert.throws(()=>shop.replay([{type:'buySkillPack'}],paid),/unavailable/)
assert.throws(()=>shop.replay([{type:'buySkillPack'}]),/Unaffordable/)
assert.throws(()=>createSliceSimulator({...packConfig,skillPointPack:{available:true,seconds:0}}),/purchase limit/)
const bomb=capacity=>({unlocked:true,capacity,charges:capacity,freeChance:0,rechargeEnabled:all(true),autoPerGameHour:all(0)})
const chronoSupport={...packConfig,balances:{...packConfig.balances,'Skill points':5},
 support:{...packConfig.support,bombs:{basic:bomb(10),founder:bomb(5)}},
 jointProfiles:{16:packConfig.jointProfiles[16].flatMap(row=>[10,20].map(basic=>({...row,fireRates:{basic:0,founder:0},
  conditions:{bombCapacities:{basic,founder:5}},prePenaltyRates:{...row.prePenaltyRates,'Topaz.ore':basic}})))},
 skillRoute:{id:'skill:15',target:1,obelisk:4,levels:{'skill:13':1,'skill:15':0},purchaseSeconds:0,fixedEffects:true,chronokeeperEffects:true,chargePolicy:'preserve-existing'}}
const dynamic=createSliceSimulator(chronoSupport)
const upgraded=dynamic.replay([{type:'buySkill',id:'skill:15',level:1}]).state
assert.deepEqual(upgraded.support.charges,dynamic.initial.support.charges)
assert.equal(dynamic.production(dynamic.initial).rates['Topaz.ore'],10)
assert.equal(dynamic.production(upgraded).rates['Topaz.ore'],20)
assert.throws(()=>createSliceSimulator({...chronoSupport,skillRoute:{...chronoSupport.skillRoute,chargePolicy:null}}),/charge policy/)
